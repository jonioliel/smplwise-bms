"""CUSTOMER-CARD-2780 (docs/changes/CUSTOMER-CARD-2780.md): one customer behind the bills, the units he holds and the people in them.

Negative first: the switch is off, a manager of another building, a caller without the bills permission, a unit somebody else holds,
the same customer typed twice. Then the periods (a new tenant and the one before him), one place for the details, the first matching
(nothing is linked without an answer), the erasure of a resident, and the backup. Every name and number is invented."""
from __future__ import annotations

import pytest
from conftest import as_user
from tenants_gate_world import API, PHONE_A, build_gate, set_switch

URL = f"{API}/customers"


@pytest.fixture()
def g(settings, monkeypatch):
    """The gate world (Dana in A-5, Eli in A-9, Bina in B-1) with the customers switched on, and A-6 on Dana's floor."""
    from smplwise.services.tenants import store
    from smplwise.services.tenants.activity import SYSTEM

    world = build_gate(settings, monkeypatch)
    set_switch(world.db, "customers.enabled", True)
    with world.db.connection() as conn:
        world.ids["a6"] = store.create_unit(conn, floor_id=world.ids["floor2"], label="6", actor=SYSTEM)["id"]
    return world


def ask(g, method: str, path: str = "", body: dict | None = None, user: str | None = None, expect: int = 200):
    r = g.c.request(method, URL + path, json=body, headers=as_user(user) if user else {})
    assert r.status_code == expect, r.text
    return r.json() if r.content else None


def unit(g, name: str, starts_on: str | None = "2026-01-01", ends_on: str | None = None) -> dict:
    return {"unit_id": g.ids[name], "starts_on": starts_on, "ends_on": ends_on}


def floor(g, name: str, starts_on: str | None = "2026-01-01") -> dict:
    return {"floor_id": g.ids[name], "starts_on": starts_on}


def create(g, name: str, user: str | None = None, expect: int = 201, **body) -> dict:
    return ask(g, "POST", "", {"name": name, **body}, user=user, expect=expect)


def before_the_switch(g, do):
    """What an installation has from before the customers were switched on: a billing customer or a resident of no customer. Since then
    each of them is made together with his customer (tests/test_customer_doors_2780.py)."""
    set_switch(g.db, "customers.enabled", False)
    try:
        return do()
    finally:
        set_switch(g.db, "customers.enabled", True)


def energy_customer(g, number: str, name: str, **contact) -> dict:
    r = before_the_switch(g, lambda: g.c.post(f"{API}/energy/customers", json={"customer_number": number, "name": name, **contact}))
    assert r.status_code == 201, r.text
    return r.json()


# ---------------------------------------------------------------- negative first

def test_while_the_switch_is_off_there_is_nothing_here(g):
    made = create(g, "ענבר דפוס")
    set_switch(g.db, "customers.enabled", False)
    for method, path, body in (("GET", "", None), ("POST", "", {"name": "x"}), ("POST", "", {"bad": 1}), ("GET", f"/{made['id']}", None),
                               ("PATCH", f"/{made['id']}", {"revision": 1, "name": "x"}), ("GET", "/suggestions", None)):
        assert ask(g, method, path, body, expect=404)["code"] == "not_found"


def test_a_new_installation_starts_with_the_switch_off(settings):
    from conftest import create_app
    from fastapi.testclient import TestClient

    c = TestClient(create_app(settings))
    c.get(f"{API}/me")
    assert c.get(URL).status_code == 404


def test_a_manager_sees_only_the_customers_of_his_buildings(g):
    here = create(g, "ענבר דפוס", holdings=[unit(g, "a5")], contacts=[g.cards["דנה לוי"]["id"]])
    there = create(g, "בינה כץ", holdings=[unit(g, "b1")])
    g.bind("bob", "tenants_manager", "building", g.ids["building_b"])
    assert [c["id"] for c in ask(g, "GET", user="bob")["items"]] == [there["id"]]
    ask(g, "GET", f"/{here['id']}", user="bob", expect=404)
    ask(g, "PATCH", f"/{here['id']}", {"revision": here["revision"], "name": "x"}, user="bob", expect=404)
    ask(g, "POST", f"/{here['id']}/holdings", unit(g, "b1"), user="bob", expect=404)
    create(g, "חדש", user="bob", expect=404, holdings=[unit(g, "a6")])


def test_a_customer_in_two_buildings_shows_each_manager_his_own_part(g):
    made = create(g, "ענבר דפוס", holdings=[unit(g, "a5"), unit(g, "b1")], contacts=[g.cards["דנה לוי"]["id"], g.cards["בינה כץ"]["id"]])
    g.bind("bob", "tenants_manager", "building", g.ids["building_b"])
    seen = ask(g, "GET", f"/{made['id']}", user="bob")
    assert [h["unit_id"] for h in seen["holdings"]] == [g.ids["b1"]] and [c["name"] for c in seen["contacts"]] == ["בינה כץ"]
    assert seen["elsewhere"] is True and made["elsewhere"] is False


def test_the_bills_side_needs_its_own_permission(g):
    e = energy_customer(g, "0042", "ענבר דפוס", phone="050-555-0142", tax_id="510000142")
    made = create(g, "ענבר דפוס", energy_customer_id=e["id"], holdings=[unit(g, "a5")])
    assert made["billing"]["customer_number"] == "0042" and made["phone"] == "050-555-0142"
    g.bind("alona", "tenants_manager", "building", g.ids["building"])
    seen = ask(g, "GET", f"/{made['id']}", user="alona")
    assert seen["name"] == "ענבר דפוס" and seen["billing"] is None and seen["phone"] == "050-555-0142" and "tax_id" not in seen
    # what is on the bills is changed with the permission of the bills (the telephone and the mail: tests/test_customer_corrections_2790.py)
    ask(g, "PATCH", f"/{made['id']}", {"revision": made["revision"], "name": "אחר"}, user="alona", expect=403)
    create(g, "עוד", user="alona", expect=403, energy_customer_id=e["id"], holdings=[unit(g, "a6")])


def test_a_private_identity_number_is_only_for_whoever_keeps_the_bills(g):
    e = energy_customer(g, "0067", "נועה ברקת", phone="050-555-0171", tax_id="000000067")
    private = create(g, "נועה ברקת", energy_customer_id=e["id"], holdings=[unit(g, "a5")])
    firm = create(g, "ענבר דפוס", kind="company", tax_id="510000142", holdings=[unit(g, "a6")])
    plain = create(g, "דוד שרון", phone="050-555-0119", tax_id="000000019", holdings=[unit(g, "a9")])
    assert (private["tax_id"], plain["tax_id"]) == ("000000067", "000000019"), "the administrator edits, so he reads it"
    r = g.c.post(f"{API}/access/roles", json={"name": "bills reader", "permissions": ["energy.view"], "sensitive": ["energy.bills"]})
    assert r.status_code == 201, r.text
    g.bind("reader", r.json()["id"])
    g.bind("vera", "tenants_committee", "building", g.ids["building"])
    g.bind("alona", "tenants_manager", "building", g.ids["building"])
    seen = ask(g, "GET", f"/{private['id']}", user="reader")
    assert seen["phone"] == "050-555-0171" and "tax_id" not in seen
    assert ask(g, "GET", f"/{firm['id']}", user="reader")["tax_id"] == "510000142", "the number of a business is on its bills"
    assert [c["name"] for c in ask(g, "GET", user="reader")["items"] if "tax_id" in c] == ["ענבר דפוס"]
    assert "tax_id" not in ask(g, "GET", f"/{plain['id']}", user="vera")
    assert "tax_id" not in ask(g, "GET", f"/{plain['id']}", user="alona"), "nor does the residents' manager, of anybody"


def test_a_reader_changes_nothing(g):
    made = create(g, "דנה לוי", holdings=[unit(g, "a5")])
    g.bind("kobi", "tenants_committee", "building", g.ids["building"])
    assert ask(g, "GET", f"/{made['id']}", user="kobi")["name"] == "דנה לוי"
    ask(g, "PATCH", f"/{made['id']}", {"revision": 1, "name": "x"}, user="kobi", expect=403)
    ask(g, "POST", f"/{made['id']}/holdings", unit(g, "a6"), user="kobi", expect=403)
    ask(g, "POST", f"/{made['id']}/contacts", {"card_id": g.cards["דנה לוי"]["id"]}, user="kobi", expect=403)
    ask(g, "GET", "/suggestions", user="kobi", expect=403)


@pytest.mark.parametrize("body", [
    {}, {"name": ""}, {"name": "  "}, {"name": "x" * 201}, {"name": "x", "kind": "robot"}, {"name": "x", "zzz": 1}, {"name": 5},
])
def test_a_bad_body_is_refused(g, body):
    ask(g, "POST", "", body, expect=422)


def test_a_bad_period_or_place_is_refused(g):
    for bad in ({"unit_id": g.ids["a5"], "starts_on": "2026-13-01"}, {"unit_id": g.ids["a5"], "starts_on": "2026-02-01", "ends_on": "2026-01-31"},
                {"unit_id": g.ids["a5"], "floor_id": g.ids["floor2"]}, {"starts_on": "2026-01-01"}):
        create(g, "x", expect=422, holdings=[bad])
    create(g, "x", expect=404, holdings=[{"unit_id": "nope"}])
    assert ask(g, "GET")["items"] == [], "a refused creation leaves nothing behind"


# ---------------------------------------------------------------- who holds what, and when

def test_one_unit_has_one_customer_at_a_time(g):
    create(g, "דנה לוי", holdings=[unit(g, "a5")])
    r = create(g, "רות אלמוג", expect=409, holdings=[unit(g, "a5", "2026-06-01")])
    assert r["code"] == "customer_unit_held" and r["details"]["held_by"] == "דנה לוי"
    both = create(g, "רות אלמוג", holdings=[{**unit(g, "a5", "2026-06-01"), "together": True}])
    assert both["holdings"][0]["unit_id"] == g.ids["a5"], "two customers in one unit only when somebody said so"


def test_a_whole_floor_covers_its_units_also_one_that_is_added_later(g):
    from smplwise.services.tenants import store
    from smplwise.services.tenants.activity import SYSTEM

    made = create(g, "ענבר דפוס", kind="company", holdings=[floor(g, "floor2")])
    assert made["holdings"][0]["floor_id"] == g.ids["floor2"] and made["holdings"][0]["unit_id"] is None
    with g.db.connection() as conn:
        later = store.create_unit(conn, floor_id=g.ids["floor2"], label="7", actor=SYSTEM)["id"]
    for uid in (g.ids["a5"], later):
        assert create(g, "אחר", expect=409, holdings=[{"unit_id": uid, "starts_on": "2026-02-01"}])["code"] == "customer_unit_held"
    create(g, "שכן", holdings=[unit(g, "a9")])
    assert create(g, "אחר", expect=409, holdings=[floor(g, "floor3")])["code"] == "customer_unit_held", "and a floor with a tenant in it is held"


def test_a_tenant_changes_the_day_after_the_one_before_left(g):
    old = create(g, "דנה לוי", holdings=[unit(g, "a5", "2024-01-01")])
    hid = old["holdings"][0]["id"]
    ended = ask(g, "PATCH", f"/{old['id']}/holdings/{hid}", {"revision": old["revision"], "ends_on": "2026-02-28"})
    assert ended["holdings"][0]["ends_on"] == "2026-02-28" and ended["holdings"][0]["running"] is False
    assert create(g, "נועה ברקת", expect=409, holdings=[unit(g, "a5", "2026-02-28")])["code"] == "customer_unit_held"
    new = create(g, "נועה ברקת", holdings=[unit(g, "a5", "2026-03-01")])
    assert new["holdings"][0]["starts_on"] == "2026-03-01"
    # nobody reopens the old stay over the new one
    r = ask(g, "PATCH", f"/{old['id']}/holdings/{hid}", {"revision": ended["revision"], "ends_on": None}, expect=409)
    assert r["code"] == "customer_unit_held"


def test_an_unknown_start_is_kept_as_unknown(g):
    made = create(g, "דנה לוי", holdings=[unit(g, "a5", None)])
    assert made["holdings"][0]["starts_on"] is None and made["holdings"][0]["running"] is True
    assert create(g, "אחר", expect=409, holdings=[unit(g, "a5", "2020-01-01")])["code"] == "customer_unit_held"


def test_a_stale_screen_does_not_overwrite(g):
    made = create(g, "דנה לוי")
    ask(g, "PATCH", f"/{made['id']}", {"revision": made["revision"], "phone": PHONE_A})
    assert ask(g, "PATCH", f"/{made['id']}", {"revision": made["revision"], "name": "x"}, expect=409)["code"] == "customer_moved"


# ---------------------------------------------------------------- one customer, one place for his details

def test_the_same_customer_is_asked_about_before_he_is_saved_twice(g):
    e = energy_customer(g, "0042", "ענבר-גלים דפוס בע״מ", phone="+972-50-555-0142", tax_id="51-0000142")
    r = create(g, "ענבר גלים דפוס", expect=409, phone="050 5550142", tax_id="510000142")
    assert r["code"] == "customer_same" and r["details"]["same"] == [
        {"id": None, "energy_customer_id": e["id"], "name": "ענבר-גלים דפוס בע״מ", "reasons": ["tax", "phone", "name"]}]
    made = create(g, "ענבר גלים דפוס", phone="050 5550142", not_same=[e["id"]])
    assert made["billing"] is None, "somebody answered that this is another customer"
    r = create(g, "ענבר גלים דפוס", expect=409)
    assert [s["id"] for s in r["details"]["same"]] == [None, made["id"]]


def test_a_customer_nobody_may_show_him_is_not_told_about(g):
    create(g, "ענבר דפוס", phone=PHONE_A, holdings=[unit(g, "a5")])
    g.bind("bob", "tenants_manager", "building", g.ids["building_b"])
    assert create(g, "ענבר דפוס", user="bob", phone=PHONE_A, holdings=[{**unit(g, "b1"), "together": True}])["name"] == "ענבר דפוס"


def test_the_number_is_given_with_the_first_account_and_the_details_move_there(g):
    made = create(g, "ענבר דפוס", kind="company", phone="050-555-0142", tax_id="510000142", holdings=[unit(g, "a5")])
    assert made["billing"] is None
    opened = ask(g, "POST", f"/{made['id']}/billing", {"revision": made["revision"]})
    assert opened["billing"]["customer_number"] and opened["name"] == "ענבר דפוס" and opened["phone"] == "050-555-0142"
    row = g.rows("SELECT name, phone, tax_id FROM customers WHERE id = ?", made["id"])[0]
    assert (row["name"], row["phone"], row["tax_id"]) == ("", "", ""), "one copy only: the bills' customer holds the details from now on"
    e = g.c.get(f"{API}/energy/customers/{opened['billing']['id']}").json()
    g.c.patch(f"{API}/energy/customers/{e['id']}", json={"base_revision": e["revision"], "name": "ענבר דפוס וכריכה"})
    now = ask(g, "GET", f"/{made['id']}")
    assert now["name"] == "ענבר דפוס וכריכה"
    assert ask(g, "PATCH", f"/{made['id']}", {"revision": opened["revision"], "phone": "x"}, expect=409)["code"] == "customer_moved", "a change on the other screen counts"
    after = ask(g, "PATCH", f"/{made['id']}", {"revision": now["revision"], "phone": "050-555-0199"})
    assert after["phone"] == "050-555-0199" and g.c.get(f"{API}/energy/customers/{e['id']}").json()["phone"] == "050-555-0199"
    assert ask(g, "POST", f"/{made['id']}/billing", {"revision": after["revision"]}, expect=409)["code"] == "customer_has_billing"


def test_one_billing_customer_belongs_to_one_customer(g):
    e = energy_customer(g, "0042", "ענבר דפוס")
    create(g, "ענבר דפוס", energy_customer_id=e["id"])
    assert create(g, "ענבר דפוס", expect=409, energy_customer_id=e["id"], not_same=[e["id"]])["code"] == "customer_billing_taken"
    create(g, "אחר", expect=404, energy_customer_id="nope")


def test_two_people_in_one_apartment_are_two_contacts_of_one_customer(g):
    second = before_the_switch(g, lambda: g.card("a5", "אורי לוי", "050-000-0177"))
    made = create(g, "דנה לוי", holdings=[unit(g, "a5")], contacts=[g.cards["דנה לוי"]["id"]])
    more = ask(g, "POST", f"/{made['id']}/contacts", {"card_id": second["id"]})
    assert [(c["name"], c["sees_bills"]) for c in more["contacts"]] == [("דנה לוי", False), ("אורי לוי", False)], "nobody sees bills until it is said"
    told = ask(g, "POST", f"/{made['id']}/contacts", {"card_id": second["id"], "sees_bills": True})
    assert [c["sees_bills"] for c in told["contacts"]] == [False, True] and len(told["contacts"]) == 2
    out = ask(g, "DELETE", f"/{made['id']}/contacts/{second['id']}")
    assert [c["name"] for c in out["contacts"]] == ["דנה לוי"]


# ---------------------------------------------------------------- the first matching

def test_the_matching_only_suggests(g):
    sure = energy_customer(g, "0042", "דנה לוי", phone=PHONE_A)
    look = energy_customer(g, "0043", "אלי מזרחי")
    energy_customer(g, "0044", "חברת אנטנות")
    out = {s["energy_customer_id"]: s for s in ask(g, "GET", "/suggestions")["items"]}
    assert (out[sure["id"]]["reasons"], out[sure["id"]]["sure"], out[sure["id"]]["unit_id"]) == (["phone", "name"], True, g.ids["a5"])
    assert (out[look["id"]]["reasons"], out[look["id"]]["sure"]) == (["name"], False)
    assert len(out) == 2 and ask(g, "GET")["items"] == [], "a suggestion links nobody"


def test_the_manager_answers_several_suggestions_at_once(g):
    a = energy_customer(g, "0042", "דנה לוי", phone=PHONE_A)
    b = energy_customer(g, "0043", "אלי מזרחי")
    items = ask(g, "GET", "/suggestions")["items"]
    by = {s["energy_customer_id"]: s for s in items}
    out = ask(g, "POST", "/suggestions", {"items": [
        {"energy_customer_id": a["id"], "unit_id": by[a["id"]]["unit_id"], "card_ids": by[a["id"]]["card_ids"], "same": True},
        {"energy_customer_id": b["id"], "unit_id": by[b["id"]]["unit_id"], "card_ids": by[b["id"]]["card_ids"], "same": False}]})
    assert (out["linked"], out["refused"]) == (1, 1)
    made = ask(g, "GET")["items"]
    assert [c["name"] for c in made] == ["דנה לוי"]
    card = ask(g, "GET", f"/{made[0]['id']}")
    assert card["billing"]["customer_number"] == "0042" and [c["name"] for c in card["contacts"]] == ["דנה לוי"]
    assert ask(g, "GET", "/suggestions")["items"] == [], "an answer is kept, also a no"


def test_several_answers_are_saved_together_or_not_at_all(g):
    a = energy_customer(g, "0042", "דנה לוי", phone=PHONE_A)
    s = ask(g, "GET", "/suggestions")["items"][0]
    good = {"energy_customer_id": a["id"], "unit_id": s["unit_id"], "card_ids": s["card_ids"], "same": True}
    ask(g, "POST", "/suggestions", {"items": [good, {**good, "energy_customer_id": "nope"}]}, expect=404)
    assert ask(g, "GET")["items"] == []


# ---------------------------------------------------------------- privacy, the log, the backup

def erase(g, card_id: str) -> None:
    from smplwise.services.tenants import privacy
    from smplwise.services.tenants.activity import SYSTEM

    with g.db.connection() as conn:
        privacy.erase_card(conn, g.settings.data_dir, card_id, SYSTEM)


def test_an_erased_resident_leaves_the_customer(g):
    made = create(g, "דנה לוי", phone=PHONE_A, holdings=[unit(g, "a5")], contacts=[g.cards["דנה לוי"]["id"]])
    erase(g, g.cards["דנה לוי"]["id"])
    ask(g, "GET", f"/{made['id']}", expect=404)
    for table in ("customers", "customer_holdings", "customer_contacts"):
        assert g.rows(f"SELECT * FROM {table}") == [], table


def test_an_erased_resident_does_not_take_the_other_one_with_him(g):
    second = before_the_switch(g, lambda: g.card("a5", "אורי לוי", "050-000-0177"))
    made = create(g, "דנה לוי", phone=PHONE_A, holdings=[unit(g, "a5")], contacts=[g.cards["דנה לוי"]["id"], second["id"]])
    erase(g, g.cards["דנה לוי"]["id"])
    left = ask(g, "GET", f"/{made['id']}")
    assert left["name"] == "אורי לוי" and not left["phone"] and [c["name"] for c in left["contacts"]] == ["אורי לוי"]


def test_the_bills_keep_their_customer_by_law(g):
    e = energy_customer(g, "0042", "דנה לוי", phone=PHONE_A)
    made = create(g, "דנה לוי", energy_customer_id=e["id"], holdings=[unit(g, "a5")], contacts=[g.cards["דנה לוי"]["id"]])
    erase(g, g.cards["דנה לוי"]["id"])
    left = ask(g, "GET", f"/{made['id']}")
    assert left["contacts"] == [] and left["billing"]["customer_number"] == "0042" and left["name"] == "דנה לוי"


def test_the_log_says_what_was_done_and_never_who(g):
    made = create(g, "דנה לוי", phone=PHONE_A, holdings=[unit(g, "a5")])
    ask(g, "PATCH", f"/{made['id']}", {"revision": made["revision"], "name": "דנה כהן"})
    rows = g.rows("SELECT * FROM audit_log WHERE action LIKE 'customers.%' ORDER BY id")
    assert [r["action"] for r in rows] == ["customers.create", "customers.update"] and all(r["resource_id"] == made["id"] for r in rows)
    text = " ".join(str(v) for r in rows for v in r.values())
    assert "דנה" not in text and PHONE_A not in text and "972500000101" not in text


def test_the_links_travel_with_the_backup(g):
    from smplwise.services import backup

    tables = ("customers", "customer_holdings", "customer_contacts", "customer_not_same")
    order = [t for t in backup.PROJECT_TABLES if t in tables]
    assert order == list(tables), "the parents first"
    assert set(tables) <= set(backup.KEEP_WHEN_ABSENT), "an older archive never empties them"
