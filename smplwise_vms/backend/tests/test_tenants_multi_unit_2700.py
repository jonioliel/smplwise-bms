"""TENANTS-MULTI-UNIT (docs/changes/TENANTS-MULTI-UNIT.md): one person, several units. A card keeps its home unit and gains a list of
extra units in the same building. A message counts and reaches the person once; a demand charges and takes a report once per unit;
the structure and the residents list show the person in every unit ("extra unit"); the file and privacy stay one card; the gate and the
residents' page know every unit.

Negative first: the module off, a caller of another building, the committee (never adds a unit), the rules of a link (same building,
not the home unit, not vacant, not twice, the apartment's number rules count the linked cards), a stale revision. Fakes only: no
device, phone or network (the gate world's fake WhatsApp)."""
from __future__ import annotations

import json

import pytest
from conftest import as_user
from tenants_gate_world import API, PHONE_A, PHONE_B, build_gate, crid, net, set_switch

PHONE_E = "050-000-0105"  # invented


# ---------------------------------------------------------------- the world

@pytest.fixture()
def g(settings, monkeypatch):
    """The gate world (Dana in A-5 with PHONE_A, Eli in A-9, Bina in B-1) plus A-6 (floor 2) and a vacant A-10 (floor 3)."""
    from smplwise.services.tenants import store
    from smplwise.services.tenants.activity import SYSTEM

    world = build_gate(settings, monkeypatch)
    with world.db.connection() as conn:
        world.ids["a6"] = store.create_unit(conn, floor_id=world.ids["floor2"], label="6", actor=SYSTEM)["id"]
        world.ids["v10"] = store.create_unit(conn, floor_id=world.ids["floor3"], label="10", kind="vacant", actor=SYSTEM)["id"]
    return world


def link(g, name: str, unit: str, user: str | None = None, expect: int = 200, revision: int | None = None, **extra) -> dict:
    card = g.card_now(name)
    body = {"revision": card["revision"] if revision is None else revision, "unit_id": g.ids.get(unit, unit), **extra}
    r = g.c.post(f"{API}/tenants/cards/{card['id']}/units", json=body, headers=as_user(user) if user else {})
    assert r.status_code == expect, r.text
    return r.json()


def unlink(g, name: str, unit: str, user: str | None = None, expect: int = 200) -> dict:
    card = g.card_now(name)
    r = g.c.delete(f"{API}/tenants/cards/{card['id']}/units/{g.ids.get(unit, unit)}?revision={card['revision']}",
                   headers=as_user(user) if user else {})
    assert r.status_code == expect, r.text
    return r.json()


def labels(card: dict) -> list[str]:
    return [u["label"] for u in card["extra_units"]]


def acts(g, action: str) -> list[dict]:
    return g.rows("SELECT * FROM tenant_activity WHERE action = ? ORDER BY id", action)


def resident(g, phone: str = PHONE_A, peer: int = 41) -> dict:
    p = g.pair(phone, client=g.public(net(peer)))
    g.session(p)
    return p


# ---------------------------------------------------------------- negative first

def test_module_off_answers_the_uniform_404(g):
    card = g.cards["דנה לוי"]
    set_switch(g.db, "tenants.enabled", False)
    r = g.c.post(f"{API}/tenants/cards/{card['id']}/units", json={"revision": card["revision"], "unit_id": g.ids["a6"]})
    assert r.status_code == 404 and r.json()["code"] == "not_found", r.text
    r = g.c.delete(f"{API}/tenants/cards/{card['id']}/units/{g.ids['a6']}?revision=1")
    assert r.status_code == 404 and r.json()["code"] == "not_found", r.text


def test_the_committee_never_adds_a_unit_and_another_building_sees_nothing(g):
    bid = g.ids["building"]
    g.bind("kobi", "tenants_committee", "building", bid)
    g.bind("tali", "tenants_treasurer", "building", bid)
    g.bind("bob", "tenants_manager", "building", g.ids["building_b"])
    for user in ("kobi", "tali"):
        r = link(g, "דנה לוי", "a6", user=user, expect=403)
        assert r["code"] == "forbidden", r
    link(g, "דנה לוי", "a6", user="bob", expect=404)
    link(g, "דנה לוי", "a6")
    for user in ("kobi", "tali"):
        unlink(g, "דנה לוי", "a6", user=user, expect=403)
    unlink(g, "דנה לוי", "a6", user="bob", expect=404)
    assert labels(g.card_now("דנה לוי")) == ["6"]
    denied = g.rows("SELECT * FROM audit_log WHERE decision = 'denied' AND action = 'tenants.manage'")
    assert len(denied) >= 4, denied


def test_the_rules_of_a_link(g):
    with g.db.connection() as conn:
        from smplwise.services.tenants import store
        from smplwise.services.tenants.activity import SYSTEM

        a7 = store.create_unit(conn, floor_id=g.ids["floor2"], label="7", actor=SYSTEM)["id"]
    assert link(g, "דנה לוי", "a5", expect=409)["code"] == "tenants_unit_is_home"
    assert link(g, "דנה לוי", "b1", expect=409)["code"] == "tenants_unit_other_building"
    assert link(g, "דנה לוי", "v10", expect=409)["code"] == "tenants_unit_vacant"
    assert link(g, "דנה לוי", "nope", expect=404)["code"] == "not_found"
    assert link(g, "דנה לוי", "a6", revision=99, expect=409)["code"] == "tenants_card_moved"
    for bad in ({"lives_from": "2027-13-01"}, {"lives_from": 5}, {"zzz": 1}):
        link(g, "דנה לוי", "a6", expect=422, **bad)
    link(g, "דנה לוי", "a6", lives_from="2027-02-01")
    assert link(g, "דנה לוי", "a6", expect=409)["code"] == "tenants_unit_linked"
    # the apartment's number rules count the linked person: Eli's number in A-7 refuses Eli there twice, and X = 1 refuses a second number
    g.ids["a7"] = a7
    g.card("a7", "ענת שמש", PHONE_B)
    assert link(g, "אלי מזרחי", "a7", expect=409)["code"] == "tenants_phone_taken"
    g.put_settings(values={"pairing.phones_per_unit": 1})
    assert link(g, "דנה לוי", "a7", expect=409)["code"] == "tenants_phone_limit"


def test_the_apartment_number_rules_count_a_linked_card(g):
    link(g, "דנה לוי", "a6")
    r = g.c.post(f"{API}/tenants/cards", json={"unit_id": g.ids["a6"], "name": "כפול", "role": "tenant", "phone": PHONE_A})
    assert r.status_code == 409 and r.json()["code"] == "tenants_phone_taken", r.text
    g.card("a6", "שכן", PHONE_E)
    eli = g.card_now("אלי מזרחי")
    r = g.c.patch(f"{API}/tenants/cards/{eli['id']}", json={"revision": eli["revision"], "phone": PHONE_A})
    assert r.status_code == 200, r.text  # A-9 does not hold Dana's number
    dana = g.card_now("דנה לוי")
    r = g.c.patch(f"{API}/tenants/cards/{dana['id']}", json={"revision": dana["revision"], "phone": PHONE_E})
    assert r.status_code == 409 and r.json()["code"] == "tenants_phone_taken", r.text  # the neighbour in her extra unit holds it


def test_add_and_remove_are_logged_and_bump_the_revision(g):
    before = g.card_now("דנה לוי")["revision"]
    out = link(g, "דנה לוי", "a6", lives_from="2027-02-01")["card"]
    assert labels(out) == ["6"] and out["revision"] == before + 1
    assert out["extra_units"][0]["unit_id"] == g.ids["a6"] and out["extra_units"][0]["lives_from"] == "2027-02-01"
    row = acts(g, "card.unit_added")[-1]
    assert row["card_id"] == out["id"] and row["unit_id"] == g.ids["a6"] and row["actor_kind"] == "user", row
    assert g.rows("SELECT * FROM audit_log WHERE action = 'tenants.card.unit_added'"), "the add is audited"
    out = unlink(g, "דנה לוי", "a6")["card"]
    assert out["extra_units"] == [] and out["revision"] == before + 2
    assert acts(g, "card.unit_removed")[-1]["unit_id"] == g.ids["a6"]
    assert g.rows("SELECT * FROM audit_log WHERE action = 'tenants.card.unit_removed'")
    assert unlink(g, "דנה לוי", "a6", expect=404)["code"] == "not_found"
    assert not g.rows("SELECT * FROM tenant_card_units")


def test_the_committee_sees_the_list_of_units_and_no_more(g):
    link(g, "דנה לוי", "a6", lives_from="2027-02-01")
    g.put_settings(buildings={g.ids["building"]: {"committee.phones": False}})
    h = g.bind("kobi", "tenants_committee", "building", g.ids["building"])
    r = g.c.get(f"{API}/tenants/cards/{g.cards['דנה לוי']['id']}", headers=h)
    assert r.status_code == 200, r.text
    card = r.json()["card"]
    assert labels(card) == ["6"] and card["extra_units"][0]["lives_from"] is None
    assert card["phone_masked"] is None and "0000101" not in r.text and card.get("note") is None


# ---------------------------------------------------------------- structure, lists and search

def test_the_unit_list_and_the_structure_show_the_linked_person(g):
    link(g, "דנה לוי", "a6")
    r = g.c.get(f"{API}/tenants/units/{g.ids['a6']}/cards")
    assert r.status_code == 200, r.text
    rows = r.json()["cards"]
    assert [(c["name"], c["extra_unit"]) for c in rows] == [("דנה לוי", True)]
    assert r.json()["unit"]["state"] == "occupied"
    home = g.c.get(f"{API}/tenants/units/{g.ids['a5']}/cards").json()["cards"]
    assert [(c["name"], c["extra_unit"]) for c in home] == [("דנה לוי", False)]
    s = g.c.get(f"{API}/tenants/buildings/{g.ids['building']}/structure").json()
    a6 = next(u for f in s["floors"] for u in f["units"] if u["id"] == g.ids["a6"])
    assert a6["cards"] == 1 and a6["state"] == "occupied"


def test_the_residents_list_shows_the_person_in_every_unit(g):
    link(g, "דנה לוי", "a6")
    page = g.c.post(f"{API}/tenants/buildings/{g.ids['building']}/cards/search", json={}).json()
    dana = [(r["unit_label"], r["extra_unit"]) for r in page["rows"] if r["name"] == "דנה לוי"]
    assert sorted(dana) == [("5", False), ("6", True)], page
    by_unit = g.c.post(f"{API}/tenants/buildings/{g.ids['building']}/cards/search", json={"q": "6"}).json()
    assert [(r["name"], r["extra_unit"], r["unit_id"]) for r in by_unit["rows"]] == [("דנה לוי", True, g.ids["a6"])]
    by_filter = g.c.post(f"{API}/tenants/buildings/{g.ids['building']}/cards/search", json={"unit_id": g.ids["a6"]}).json()
    assert [r["name"] for r in by_filter["rows"]] == ["דנה לוי"]
    o = g.c.get(f"{API}/tenants/buildings/{g.ids['building']}/residents").json()
    a6 = next(u for u in o["units"] if u["id"] == g.ids["a6"])
    assert a6["cards"] == 1 and a6["reach"] != "empty" and a6["phones"] == 1
    assert o["counts"]["cards"] == 2, "a person is counted once in the building's residents"


# ---------------------------------------------------------------- messages: once per person

def _preview(g, audience: dict) -> dict:
    body = {"building_id": g.ids["building"], "audience": audience, "title": "הודעה", "body": "גוף", "urgent": False, "board": False,
            "whatsapp": False}
    r = g.c.post(f"{API}/tenants/messages/preview", json=body)
    assert r.status_code == 200, r.text
    return r.json()


def test_a_message_counts_and_reaches_a_person_once(g):
    link(g, "דנה לוי", "a6")
    assert _preview(g, {"rule": "all"})["people"] == 2  # Dana and Eli, Dana once
    assert _preview(g, {"rule": "all", "units": [g.ids["a5"], g.ids["a6"]]})["people"] == 1
    assert _preview(g, {"rule": "all", "units": [g.ids["a6"]]})["people"] == 1  # reached through her extra unit
    assert _preview(g, {"rule": "all", "floors": [g.ids["floor2"]]})["people"] == 1
    body = {"building_id": g.ids["building"], "audience": {"rule": "all", "units": [g.ids["a6"]]}, "title": "הודעה", "body": "גוף",
            "urgent": False, "board": False, "whatsapp": False}
    p = g.c.post(f"{API}/tenants/messages/preview", json=body).json()
    r = g.c.post(f"{API}/tenants/messages", json={**body, "token": p["token"], "confirm": True})
    assert r.status_code == 201, r.text
    rows = g.rows("SELECT * FROM tenant_message_recipients WHERE card_id = ?", g.cards["דנה לוי"]["id"])
    assert len(rows) == 1 and rows[0]["unit_id"] == g.ids["a6"], rows


# ---------------------------------------------------------------- payments: once per unit

def test_a_demand_charges_every_unit_and_the_person_sees_and_reports_each(g, monkeypatch):
    import datetime as dt
    from zoneinfo import ZoneInfo

    from smplwise.services.tenants import gate_payments

    noon = dt.datetime(2027, 3, 1, 12, tzinfo=ZoneInfo("Asia/Jerusalem")).timestamp()
    monkeypatch.setattr(gate_payments, "_now", lambda: noon)
    link(g, "דנה לוי", "a6")
    r = g.c.post(f"{API}/tenants/charges", json={"building_id": g.ids["building"], "title": "ועד מרץ", "amount_minor": 25000, "currency": "ILS",
                                                 "due_date": "2027-03-10", "recurrence": "once", "payee": "הגזבר"})
    assert r.status_code == 201, r.text
    charge = r.json()["charge"] if "charge" in r.json() else r.json()
    units = {row["unit_id"] for row in g.rows("SELECT unit_id FROM tenant_charge_units WHERE charge_id = ?", charge["id"])}
    assert {g.ids["a5"], g.ids["a6"], g.ids["a9"]} <= units
    p = resident(g)
    mine = g.get(p, "/api/charges").json()["charges"]
    assert sorted(c["unit"] for c in mine) == ["5", "6"], mine
    row6 = next(c for c in mine if c["unit"] == "6")
    r = g.post(p, f"/api/charges/{row6['id']}/report", {"client_request_id": crid()})
    assert r.status_code == 200 and r.json()["charge"]["state"] == "reported", r.text
    reports = g.rows("SELECT * FROM tenant_payment_reports WHERE card_id = ?", g.cards["דנה לוי"]["id"])
    assert len(reports) == 1


def test_the_treasurers_reminders_reach_the_linked_person(g):
    from smplwise.services.tenants import payments

    link(g, "דנה לוי", "a6")
    r = g.c.post(f"{API}/tenants/charges", json={"building_id": g.ids["building"], "title": "ועד מרץ", "amount_minor": 100, "currency": "ILS",
                                                 "due_date": "2027-03-10", "recurrence": "once", "payee": "הגזבר"})
    assert r.status_code == 201, r.text
    with g.db.connection() as conn:
        due = payments.due_reminders(conn, "2027-03-10")
    a6 = [d for d in due if d["unit_id"] == g.ids["a6"]]
    assert a6 and g.cards["דנה לוי"]["id"] in a6[0]["card_ids"], due


# ---------------------------------------------------------------- the gate and the residents' page

def test_the_gate_lists_every_unit_of_the_person(g):
    link(g, "דנה לוי", "a6")
    p = resident(g)
    me = g.get(p, "/api/me").json()
    assert me["cards"][0]["unit"] == "5"
    units = me["cards"][0]["units"]
    assert [(u["id"], u["label"], u["extra"]) for u in units] == [(g.ids["a5"], "5", False), (g.ids["a6"], "6", True)]
    assert [u["name"]["he"] for u in units] == ["דירה 5", "דירה 6"], "each by its own name (UNIT-TYPES-2780)"


def test_a_new_inquiry_may_name_an_extra_unit_and_only_the_persons_own(g):
    link(g, "דנה לוי", "a6")
    p = resident(g)
    listing = g.get(p, "/api/inquiries").json()
    opts = [(o["card_id"], o["unit_id"], o["unit"]) for o in listing["options"]]
    dana = g.cards["דנה לוי"]["id"]
    assert opts == [(dana, g.ids["a5"], "5"), (dana, g.ids["a6"], "6")], listing["options"]
    base = {"to": "management", "subject": "נזילה במחסן", "card_id": dana}
    r = g.post(p, "/api/inquiries", {"client_request_id": crid(), **base, "unit_id": g.ids["b1"]})
    assert r.status_code == 422, r.text
    r = g.post(p, "/api/inquiries", {"client_request_id": crid(), **base, "unit_id": g.ids["a6"]})
    assert r.status_code in (200, 201), r.text
    rows = g.rows("SELECT unit_id FROM tenant_inquiries WHERE card_id = ?", dana)
    assert [x["unit_id"] for x in rows] == [g.ids["a6"]]


# ---------------------------------------------------------------- merge, remove, move

def _unit(g, unit: str) -> dict:
    s = g.c.get(f"{API}/tenants/buildings/{g.ids['building']}/structure").json()
    return next(u for f in s["floors"] for u in f["units"] if u["id"] == g.ids[unit])


def test_a_merge_carries_the_link_with_the_unit(g):
    link(g, "דנה לוי", "a6")
    a6, a9 = _unit(g, "a6"), _unit(g, "a9")
    r = g.c.post(f"{API}/tenants/units/{a6['id']}/merge", json={"revision": a6["revision"], "into": a9["id"], "into_revision": a9["revision"]})
    assert r.status_code == 200, r.text
    assert [u["unit_id"] for u in g.card_now("דנה לוי")["extra_units"]] == [g.ids["a9"]]
    a9, a5 = _unit(g, "a9"), _unit(g, "a5")
    r = g.c.post(f"{API}/tenants/units/{a9['id']}/merge", json={"revision": a9["revision"], "into": a5["id"], "into_revision": a5["revision"]})
    assert r.status_code == 200, r.text
    assert g.card_now("דנה לוי")["extra_units"] == []  # the target is her home unit: the link is dropped
    assert not g.rows("SELECT * FROM tenant_card_units")


def test_a_unit_held_only_as_an_extra_unit_is_removed_only_with_a_target(g):
    link(g, "דנה לוי", "a6")
    a6 = _unit(g, "a6")
    r = g.c.delete(f"{API}/tenants/units/{a6['id']}?revision={a6['revision']}")
    assert r.status_code == 409 and r.json()["code"] == "tenants_unit_has_cards", r.text
    r = g.c.delete(f"{API}/tenants/units/{a6['id']}?revision={a6['revision']}&move_to={g.ids['a9']}")
    assert r.status_code == 200, r.text
    assert [u["unit_id"] for u in g.card_now("דנה לוי")["extra_units"]] == [g.ids["a9"]]


def test_moving_a_card(g):
    link(g, "דנה לוי", "a6")
    dana = g.card_now("דנה לוי")
    r = g.c.post(f"{API}/tenants/cards/{dana['id']}/move", json={"revision": dana["revision"], "unit_id": g.ids["b1"]})
    assert r.status_code == 409 and r.json()["code"] == "tenants_card_has_units", r.text
    r = g.c.post(f"{API}/tenants/cards/{dana['id']}/move", json={"revision": dana["revision"], "unit_id": g.ids["a6"]})
    assert r.status_code == 200, r.text
    after = r.json()["card"]
    assert after["unit_id"] == g.ids["a6"] and after["extra_units"] == []


def test_a_removed_card_leaves_its_extra_units(g):
    link(g, "דנה לוי", "a6")
    dana = g.card_now("דנה לוי")
    r = g.c.delete(f"{API}/tenants/cards/{dana['id']}?revision={dana['revision']}")
    assert r.status_code == 200, r.text
    assert g.c.get(f"{API}/tenants/units/{g.ids['a6']}/cards").json()["cards"] == []
    assert _unit(g, "a6")["state"] == "empty"
    g.card("a6", "דיירת חדשה", PHONE_A)  # the number is free in A-6 again


# ---------------------------------------------------------------- with the train's rows: privacy, the file, the import

def _charge(g, title: str = "ועד מרץ") -> dict:
    r = g.c.post(f"{API}/tenants/charges", json={"building_id": g.ids["building"], "title": title, "amount_minor": 25000, "currency": "ILS",
                                                 "due_date": "2027-03-10", "recurrence": "once", "payee": "הגזבר"})
    assert r.status_code == 201, r.text
    return r.json()["charge"] if "charge" in r.json() else r.json()


def test_my_data_lists_the_extra_units_and_their_payments_without_an_id(g):
    from smplwise.services.tenants import gate_privacy_data as pd

    link(g, "דנה לוי", "a6", lives_from="2027-01-01")
    _charge(g)
    with g.db.connection(mode="read") as conn:
        copy = pd.build_copy(conn, [{"id": g.cards["דנה לוי"]["id"]}])
    units = copy["sections"]["extra_units"]
    assert [(u["lives_from"], u["apartment"]["label"]) for u in units] == [("2027-01-01", "6")]
    assert set(units[0]) <= set(pd.allowed_keys("tenant_card_units")) and "unit_id" not in units[0] and "card_id" not in units[0]
    assert len(copy["sections"]["payments"]) == 2, "the home unit's row and the extra unit's row"


def test_the_erasure_and_the_purge_delete_the_links(g):
    from pathlib import Path

    from smplwise.services.tenants import privacy
    from smplwise.services.tenants.activity import SYSTEM

    link(g, "דנה לוי", "a6")
    link(g, "אלי מזרחי", "a6")
    dana, eli = g.cards["דנה לוי"]["id"], g.cards["אלי מזרחי"]["id"]
    with g.db.connection() as conn:
        privacy.erase_card(conn, Path(g.settings.data_dir), dana, SYSTEM)
    assert g.rows("SELECT card_id FROM tenant_card_units") == [{"card_id": eli}]
    card = g.card_now("אלי מזרחי")
    r = g.c.delete(f"{API}/tenants/cards/{eli}?revision={card['revision']}")
    assert r.status_code == 200, r.text
    assert len(g.rows("SELECT id FROM tenant_card_units")) == 1, "a removed card's link stays until the purge (nothing reads it)"
    with g.db.connection() as conn:
        assert privacy.purge_card(conn, eli, why="test") == 1
    assert g.rows("SELECT id FROM tenant_card_units") == []
    assert acts(g, "card.unit_removed") == [], "the erasure and the purge delete the links without a link row"


def test_the_link_table_has_a_retention_rule_and_an_export_decision():
    from smplwise.services.tenants import gate_privacy_data as pd
    from smplwise.services.tenants import retention

    assert retention.RULES["tenant_card_units"].kind == "purge"
    assert pd.EXPORT_COLUMNS["tenant_card_units"] == ("lives_from", "created_at")
    assert set(pd.EXCLUDED_COLUMNS["tenant_card_units"]) == {"id", "card_id", "unit_id"}


def test_the_file_names_the_unit_of_each_payment_row_only_for_several_units(g):
    _charge(g)
    dana = g.cards["דנה לוי"]["id"]
    r = g.c.get(f"{API}/tenants/cards/{dana}/file/payments")
    assert r.status_code == 200, r.text
    rows_ = r.json()["rows"]
    assert rows_ and all(x.get("unit_label") is None for x in rows_), "one unit: no unit on the row"
    link(g, "דנה לוי", "a6")
    _charge(g, "ועד אפריל")
    rows_ = g.c.get(f"{API}/tenants/cards/{dana}/file/payments").json()["rows"]
    assert sorted(r["unit_label"] for r in rows_ if r["title"] == "ועד אפריל") == ["5", "6"]


def _level(g, floor: str) -> int:
    return g.rows("SELECT level FROM floors WHERE id = ?", g.ids[floor])[0]["level"]


def test_the_import_column_adds_extra_units_and_refuses_an_unknown_one(g):
    f2, f3 = _level(g, "floor2"), _level(g, "floor3")
    lines = ["קומה,דירה,שם,טלפון,יחידות נוספות",
             f"{f2},5,דנה לוי,{PHONE_A},6",            # an existing card gains A-6
             f"{f3},9,רון חדש,{PHONE_E},\"6, 5\"",     # a new card in A-9 with A-6 and A-5
             f"{f2},5,נועה,050-000-0107,77",          # no unit 77
             f"{f2},5,גל,050-000-0108,10",            # A-10 is vacant
             f"{f2},5,יוסי,{PHONE_B},9"]              # Eli's number is in A-9 already
    data = "\r\n".join(lines).encode("utf-8")
    r = g.c.post(f"{API}/tenants/import/preview", params={"building_id": g.ids["building"]}, content=data,
                 headers={"Content-Type": "application/octet-stream"})
    assert r.status_code == 200, r.text
    p = r.json()
    assert [c["field"] for c in p["columns"]] == ["floor", "unit", "name", "phone", "extra_units"]
    errors = {row["name"]: row["errors"] for row in p["rows"]}
    assert errors == {"דנה לוי": [], "רון חדש": [], "נועה": ["extra_unit_unknown"], "גל": ["extra_unit_vacant"],
                      "יוסי": ["extra_unit_phone_taken"]}, errors
    assert p["totals"]["links"] == 3 and p["needs"]["manage"] is True
    assert "extra_units" in next(row for row in p["rows"] if row["name"] == "דנה לוי")["sets"]
    r = g.c.post(f"{API}/tenants/import/apply", json={"plan_id": p["plan_id"]})
    assert r.status_code == 200, r.text
    assert labels(g.card_now("דנה לוי")) == ["6"]
    ron = g.rows("SELECT id FROM tenant_cards WHERE name = 'רון חדש'")[0]["id"]
    linked = g.rows("SELECT u.label FROM tenant_card_units l JOIN tenant_units u ON u.id = l.unit_id WHERE l.card_id = ? ORDER BY u.label", ron)
    assert [x["label"] for x in linked] == ["5", "6"]
    assert {json.loads(a["detail_json"])["via"] for a in acts(g, "card.unit_added")} == {"import"}
    assert len(acts(g, "card.unit_added")) == 3


def test_the_committee_may_not_import_extra_units(g):
    g.bind("kobi", "tenants_committee", "building", g.ids["building"])
    data = f"קומה,דירה,שם,יחידות נוספות\r\n{_level(g, 'floor2')},5,דנה לוי,6".encode("utf-8")
    r = g.c.post(f"{API}/tenants/import/preview", params={"building_id": g.ids["building"]}, content=data,
                 headers={**as_user("kobi"), "Content-Type": "application/octet-stream"})
    assert r.status_code in (200, 403), r.text
    if r.status_code == 200:
        assert r.json()["totals"]["links"] == 0, "a caller without card rights adds no extra unit"
        if r.json().get("plan_id") and r.json()["can_apply"]:
            g.c.post(f"{API}/tenants/import/apply", json={"plan_id": r.json()["plan_id"]}, headers=as_user("kobi"))
    assert g.rows("SELECT id FROM tenant_card_units") == []
