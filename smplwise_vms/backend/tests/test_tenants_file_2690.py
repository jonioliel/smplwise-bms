"""TENANTS-FILE-2690 (docs/changes/TENANTS-FILE-2690.md; design docs/changes/CR-TENANTS-2690.md sections 2.1, 5.1, 6, 7, 8.1 and 13
"Resident file"): the resident file and the apartment file of Tenant Relations.

The file opens from the card (GET /tenants/cards/{id}/file) and from the unit (GET /tenants/units/{id}/file) and has six parts: details
with the change history (who, when, from -> to), inquiries and tickets (tickets read from the tickets module; without it, inquiries
only and nothing of a ticket), access (the empty state until the door phase, and the logged "show" of a hidden value), payments,
messages (delivery and read per the setting) and the activity log in both directions with filters. Every part pages; the apartment
file shows all the unit's residents. Every reveal and every export is ONE row of the activity log and ONE row of the audit log.

Negative first: module off = the uniform 404; a caller without a Tenant Relations permission or of another building sees nothing; the
committee sees exactly what the settings allow (`committee.file`, `committee.payments`, `committee.phones`, `messages.receipts`).
Fakes only: no device, phone, network or site. Every name and number is invented."""
from __future__ import annotations

import csv
import datetime as dt
import io
import json
from zoneinfo import ZoneInfo

import pytest
from tenants_gate_world import API, PHONE_A, PHONE_B, build_gate, crid, net, set_switch

PARTS = ["details", "inquiries", "access", "payments", "messages", "activity"]
ZONE = ZoneInfo("Asia/Jerusalem")
FULL_A = ("0500000101", "972500000101", "050-000-0101")


# ---------------------------------------------------------------- the world

@pytest.fixture()
def g(settings, monkeypatch):
    """The gate world (tests/tenants_gate_world.py: Dana in A-5, Eli in A-9, Bina in B-1) plus Noam (A-5, no phone, owner) and:
    olga = the management (tenants_manager, installation); kobi = a committee member of building A; tami = the treasurer of building
    A; bina = a committee member of building B; vera = an operator with no Tenant Relations permission."""
    from smplwise.services.tenants import gate_payments

    world = build_gate(settings, monkeypatch)
    world.card("a5", "נועם לוי", None, role="owner")
    world.bind("olga", "tenants_manager")
    world.bind("kobi", "tenants_committee", "building", world.ids["building"])
    world.bind("tami", "tenants_treasurer", "building", world.ids["building"])
    world.bind("bina", "tenants_committee", "building", world.ids["building_b"])
    world.bind("vera", "operator")
    noon = dt.datetime.fromisoformat("2027-03-01").replace(hour=12, tzinfo=ZONE).timestamp()
    monkeypatch.setattr(gate_payments, "_now", lambda: noon)
    return world


def h(user: str | None) -> dict[str, str]:
    from conftest import as_user

    return as_user(user) if user else {}


def cid(g, name: str = "דנה לוי") -> str:
    return g.cards[name]["id"]


def file_of(g, card: str | None = None, user: str | None = None, expect: int = 200) -> dict:
    r = g.c.get(f"{API}/tenants/cards/{card or cid(g)}/file", headers=h(user))
    assert r.status_code == expect, r.text
    return r.json()


def part(g, name: str, card: str | None = None, user: str | None = None, expect: int = 200, **params) -> dict:
    r = g.c.get(f"{API}/tenants/cards/{card or cid(g)}/file/{name}", headers=h(user), params=params)
    assert r.status_code == expect, r.text
    return r.json()


def unit_file(g, unit: str = "a5", user: str | None = None, expect: int = 200) -> dict:
    r = g.c.get(f"{API}/tenants/units/{g.ids[unit]}/file", headers=h(user))
    assert r.status_code == expect, r.text
    return r.json()


def unit_part(g, name: str, unit: str = "a5", user: str | None = None, expect: int = 200, **params) -> dict:
    r = g.c.get(f"{API}/tenants/units/{g.ids[unit]}/file/{name}", headers=h(user), params=params)
    assert r.status_code == expect, r.text
    return r.json()


def acts(g, action: str) -> list[dict]:
    return g.rows("SELECT * FROM tenant_activity WHERE action = ? ORDER BY id", action)


def audits(g, action: str) -> list[dict]:
    return g.rows("SELECT actor_user_id, decision, resource_id, details_json FROM audit_log WHERE action = ? ORDER BY rowid", action)


def resident(g, phone: str = PHONE_A, peer: int = 41) -> dict:
    p = g.pair(phone, client=g.public(net(peer)))
    g.session(p)
    return p


def ask(g, p: dict, *, to: str = "committee", subject: str = "נזילה בחדר המדרגות") -> dict:
    r = g.post(p, "/api/inquiries", {"client_request_id": crid(), "to": to, "subject": subject, "text": "מים בקומה 2"})
    assert r.status_code == 201, r.text
    return r.json()["inquiry"]


def tickets_on(g, on: bool = True) -> None:
    assert g.c.patch(f"{API}/settings", json={"tickets.enabled": "true" if on else "false"}).status_code == 200


def charge(g, title: str = "ועד בית מרץ") -> dict:
    body = {"building_id": g.ids["building"], "title": title, "amount_minor": 25000, "currency": "ILS", "due_date": "2027-03-10",
            "recurrence": "once", "payee": "גזבר הוועד"}
    r = g.c.post(f"{API}/tenants/charges", json=body)
    assert r.status_code == 201, r.text
    return r.json()["charge"]


def message(g, title: str = "הפסקת מים מחר") -> dict:
    body = {"building_id": g.ids["building"], "audience": {"rule": "all"}, "title": title, "body": "בין 09:00 ל-12:00 לא יהיו מים.",
            "urgent": False, "board": False, "whatsapp": False}
    p = g.c.post(f"{API}/tenants/messages/preview", json=body)
    assert p.status_code == 200, p.text
    r = g.c.post(f"{API}/tenants/messages", json={**body, "token": p.json()["token"], "confirm": True})
    assert r.status_code == 201, r.text
    return r.json()


def edit(g, who_card: str, user: str | None = None, **fields) -> dict:
    card = g.card_now(who_card)
    r = g.c.patch(f"{API}/tenants/cards/{card['id']}", json={"revision": card["revision"], **fields}, headers=h(user))
    assert r.status_code == 200, r.text
    return r.json()["card"]


def blob(obj) -> str:
    return json.dumps(obj, ensure_ascii=False)


def no_full_number(obj) -> None:
    text = blob(obj) if not isinstance(obj, str) else obj
    for n in FULL_A:
        assert n not in text, n


def committee_file(g, level: str, **more) -> None:
    g.put_settings(values={"committee.file": level, **more})


# ================================================================ negative first: the switch, the scope, the permissions

def file_routes(g) -> list[tuple[str, str]]:
    card, unit = cid(g), g.ids["a5"]
    return [("GET", f"/tenants/cards/{card}/file"), ("GET", f"/tenants/cards/{card}/file/details"), ("GET", f"/tenants/cards/{card}/file/activity"),
            ("GET", f"/tenants/cards/{card}/file/export"), ("POST", f"/tenants/cards/{card}/file/reveal"), ("GET", f"/tenants/units/{unit}/file"),
            ("GET", f"/tenants/units/{unit}/file/inquiries"), ("GET", f"/tenants/units/{unit}/file/export")]


def test_module_off_every_file_route_is_the_uniform_404(g):
    set_switch(g.db, "tenants.enabled", False)
    for method, path in file_routes(g):
        r = g.c.request(method, f"{API}{path}", json={"value": "code"} if method == "POST" else None)
        assert r.status_code == 404, (method, path, r.text)
        assert r.json()["code"] == "not_found", (method, path)
    assert acts(g, "file.exported") == [] and acts(g, "reveal.code") == []


def test_who_may_not_sees_nothing(g):
    """An operator without a Tenant Relations permission, a committee member of another building and an id that does not exist: the
    uniform 404 on every file route, and nothing logged."""
    for user in ("vera", "bina"):
        for method, path in file_routes(g):
            r = g.c.request(method, f"{API}{path}", json={"value": "code"} if method == "POST" else None, headers=h(user))
            assert r.status_code == 404, (user, method, path, r.text)
    for path in ("/tenants/cards/zz-nope/file", "/tenants/cards/zz-nope/file/details", "/tenants/units/zz-nope/file"):
        assert g.c.get(f"{API}{path}").status_code == 404, path
    assert g.c.get(f"{API}/tenants/cards/{cid(g)}/file/nope").status_code in (404, 422)
    assert acts(g, "file.exported") == [] and acts(g, "reveal.code") == []


def test_the_management_opens_the_file_from_the_card_with_its_six_parts(g):
    f = file_of(g, user="olga")
    assert [p["id"] for p in f["parts"]] == PARTS
    assert f["level"] == "full"
    card = f["card"]
    assert card["id"] == cid(g) and card["name"] == "דנה לוי" and card["unit_label"] == "5"
    assert card["building_id"] == g.ids["building"] and card["building_name"] and card["floor_name"]
    assert card["phone_masked"] and card["phone_masked"].endswith("01")
    assert f["unit"]["id"] == g.ids["a5"] and f["unit"]["residents"] == 2
    assert f["can"]["export"] is True and f["can"]["reveal_phone"] is True
    no_full_number(f)


# ================================================================ details: the change history

def test_details_history_says_who_when_and_from_to(g):
    edit(g, "דנה לוי", user="olga", name="דנה לוי-כהן", phone="050-000-0177")
    d = part(g, "details", user="olga")
    assert d["part"] == "details" and d["total"] >= 2
    upd = [r for r in d["rows"] if r["action"] == "card.updated"]
    assert len(upd) == 1, d["rows"]
    row = upd[0]
    assert row["actor_kind"] == "user" and row["actor_name"] == "olga" and row["at"]
    assert row["detail"]["name"] == {"from": "דנה לוי", "to": "דנה לוי-כהן"}
    assert row["detail"]["phone"] == {"from": "··01", "to": "··77"}
    assert any(r["action"] == "card.created" for r in d["rows"])
    assert all(r["action"].startswith(("card.", "consent.")) for r in d["rows"]), d["rows"]
    no_full_number(d)


# ================================================================ inquiries and tickets

def test_inquiries_show_their_ticket_from_the_tickets_module_and_nothing_of_a_ticket_while_it_is_off(g):
    p = resident(g)
    inq = ask(g, p, to="management", subject="מעלית תקועה")
    ask(g, p, to="committee", subject="לוועד הבית")
    tickets_on(g)
    rev = g.c.get(f"{API}/tenants/inquiries/{inq['id']}").json()["inquiry"]["revision"]
    r = g.c.post(f"{API}/tenants/inquiries/{inq['id']}/ticket", json={"revision": rev, "department_id": "dept-maintenance", "title": "מעלית תקועה"})
    assert r.status_code == 200, r.text
    number = r.json()["inquiry"]["ticket"]["number"]
    f = file_of(g, user="olga")
    assert f["tickets_on"] is True
    rows = {x["subject"]: x for x in part(g, "inquiries", user="olga")["rows"]}
    assert set(rows) == {"מעלית תקועה", "לוועד הבית"}
    assert rows["מעלית תקועה"]["ticket"]["number"] == number and rows["מעלית תקועה"]["ticket"]["status"]
    assert rows["לוועד הבית"]["ticket"] is None
    tickets_on(g, False)
    assert file_of(g, user="olga")["tickets_on"] is False
    rows = {x["subject"]: x for x in part(g, "inquiries", user="olga")["rows"]}
    assert all(x["ticket"] is None for x in rows.values()), rows


# ================================================================ access: the empty state and the logged "show"

def test_access_is_the_empty_state_until_the_door_phase_and_there_is_nothing_to_show(g):
    a = part(g, "access", user="olga")
    assert a["rows"] == [] and a["total"] == 0
    assert a["access"]["phase"] == "door_phase"
    assert a["access"]["hidden"] == [{"value": "code", "state": "none"}]
    r = g.c.post(f"{API}/tenants/cards/{cid(g)}/file/reveal", json={"value": "code"}, headers=h("olga"))
    assert r.status_code == 409 and r.json()["code"] == "tenants_no_value", r.text
    assert acts(g, "reveal.code") == [] and audits(g, "tenants.reveal.code") == []


def test_a_hidden_value_is_shown_after_exactly_one_activity_row_and_one_audit_row(g, monkeypatch):
    from smplwise.services.tenants import file as F

    monkeypatch.setitem(F.HIDDEN_VALUES, "code", lambda conn, card: "8642" if card["id"] == cid(g) else None)
    a = part(g, "access", user="olga")
    assert a["access"]["hidden"] == [{"value": "code", "state": "hidden"}] and "8642" not in blob(a)
    r = g.c.post(f"{API}/tenants/cards/{cid(g)}/file/reveal", json={"value": "code"}, headers=h("olga"))
    assert r.status_code == 200, r.text
    assert r.json() == {"value": "code", "shown": "8642", "hide_after_s": 20}
    rows = acts(g, "reveal.code")
    assert len(rows) == 1 and rows[0]["class"] == "sensitive" and rows[0]["card_id"] == cid(g) and "8642" not in blob(rows)
    au = audits(g, "tenants.reveal.code")
    assert len(au) == 1 and "8642" not in blob(au)
    # the committee never reaches it; codes switched to "never" show nothing and log nothing
    assert g.c.post(f"{API}/tenants/cards/{cid(g)}/file/reveal", json={"value": "code"}, headers=h("kobi")).status_code == 404
    g.put_settings(values={"privacy.codes": "never"})
    assert part(g, "access", user="olga")["access"]["hidden"] == [{"value": "code", "state": "never"}]
    r = g.c.post(f"{API}/tenants/cards/{cid(g)}/file/reveal", json={"value": "code"}, headers=h("olga"))
    assert r.status_code == 409 and r.json()["code"] == "tenants_reveal_off"
    assert len(acts(g, "reveal.code")) == 1 and len(audits(g, "tenants.reveal.code")) == 1


def test_a_reveal_whose_log_fails_hands_out_nothing(g, monkeypatch):
    from smplwise.services.tenants import activity
    from smplwise.services.tenants import file as F

    monkeypatch.setitem(F.HIDDEN_VALUES, "code", lambda conn, card: "8642")

    def broken(*a, **k):
        raise RuntimeError("log down")

    monkeypatch.setattr(activity, "record", broken)
    c = g.c.__class__(g.c.app, raise_server_exceptions=False)
    r = c.post(f"{API}/tenants/cards/{cid(g)}/file/reveal", json={"value": "code"}, headers=h("olga"))
    assert r.status_code == 500 and "8642" not in r.text


def test_the_phone_shown_from_the_file_is_logged_exactly_once(g):
    r = g.c.post(f"{API}/tenants/cards/{cid(g)}/phone/reveal", headers=h("olga"))
    assert r.status_code == 200, r.text
    assert len(acts(g, "reveal.phone")) == 1 and len(audits(g, "tenants.reveal.phone")) == 1
    events = part(g, "activity", user="olga")["rows"]
    assert [e["action"] for e in events].count("reveal.phone") == 1


# ================================================================ payments and messages

def test_payments_and_messages_parts_show_the_facts_of_their_screens(g):
    charge(g, "ועד בית מרץ")
    message(g, "הפסקת מים מחר")
    pay = part(g, "payments", user="olga")
    assert pay["total"] == 1 and pay["rows"][0]["title"] == "ועד בית מרץ" and pay["rows"][0]["amount_minor"] == 25000
    assert pay["rows"][0]["state"] == "unpaid" and pay["rows"][0]["period"] == "2027-03"
    msgs = part(g, "messages", user="olga")
    assert msgs["total"] == 1 and msgs["rows"][0]["title"] == "הפסקת מים מחר"
    assert "delivered_at" in msgs["rows"][0] and "read_at" in msgs["rows"][0]
    counts = {p["id"]: p["count"] for p in file_of(g, user="olga")["parts"]}
    assert counts["payments"] == 1 and counts["messages"] == 1


# ================================================================ the activity log: both directions, filters, paging

def test_activity_log_both_directions_with_filters_and_paging(g):
    resident(g)                                   # the resident's side: pairing rows
    edit(g, "דנה לוי", user="olga", lang="en")    # the management's side
    edit(g, "דנה לוי", user="olga", lang="he")
    every = part(g, "activity", user="olga")
    kinds = {r["actor_kind"] for r in every["rows"]}
    assert {"resident", "user"} <= kinds, every["rows"]
    mine = part(g, "activity", user="olga", who="resident")
    assert mine["rows"] and all(r["actor_kind"] == "resident" for r in mine["rows"])
    mgmt = part(g, "activity", user="olga", who="management")
    assert mgmt["rows"] and all(r["actor_kind"] == "user" for r in mgmt["rows"])
    app = part(g, "activity", user="olga", topic="app")
    assert app["rows"] and all(r["action"].startswith(("pair.", "device.", "link.")) for r in app["rows"])
    one = part(g, "activity", user="olga", limit=2)
    assert len(one["rows"]) == 2 and one["total"] == every["total"] and one["offset"] == 0 and one["limit"] == 2
    two = part(g, "activity", user="olga", limit=2, offset=2)
    assert {r["id"] for r in two["rows"]}.isdisjoint({r["id"] for r in one["rows"]})
    assert part(g, "activity", user="olga", offset=10_000)["rows"] == []
    part(g, "activity", user="olga", limit=51, expect=422)
    part(g, "activity", user="olga", who="nobody", expect=422)
    no_full_number(every)


def test_every_part_pages_and_never_answers_more_than_its_limit(g):
    p = resident(g)
    for i in range(7):
        ask(g, p, to="management", subject=f"פנייה {i + 1}")
    first = part(g, "inquiries", user="olga", limit=3)
    assert first["total"] == 7 and len(first["rows"]) == 3
    rest = part(g, "inquiries", user="olga", limit=3, offset=6)
    assert len(rest["rows"]) == 1
    seen = [r["id"] for off in (0, 3, 6) for r in part(g, "inquiries", user="olga", limit=3, offset=off)["rows"]]
    assert len(seen) == len(set(seen)) == 7


# ================================================================ the apartment file

def test_the_apartment_file_shows_all_the_units_residents_and_their_parts(g):
    p = resident(g)
    ask(g, p, to="management", subject="מהדירה")
    edit(g, "נועם לוי", user="olga", lang="en")
    u = unit_file(g, user="olga")
    assert u["unit"]["id"] == g.ids["a5"] and u["unit"]["label"] == "5"
    assert sorted(r["name"] for r in u["residents"]) == ["דנה לוי", "נועם לוי"]
    assert [x["id"] for x in u["parts"]] == PARTS
    counts = {x["id"]: x["count"] for x in u["parts"]}
    assert counts["inquiries"] == 1
    inq = unit_part(g, "inquiries", user="olga")["rows"]
    assert inq[0]["card_name"] == "דנה לוי"
    act = unit_part(g, "activity", user="olga")["rows"]
    names = {r["card_name"] for r in act if r.get("card_name")}
    assert {"דנה לוי", "נועם לוי"} <= names
    det = unit_part(g, "details", user="olga")["rows"]
    assert any(r["action"] == "unit.created" for r in det)
    no_full_number(u)
    assert unit_file(g, unit="b1", user="kobi", expect=404)


# ================================================================ the committee sees exactly what the settings allow

def test_the_committee_sees_exactly_what_the_settings_allow(g):
    p = resident(g)
    ask(g, p, to="committee", subject="לוועד")
    ask(g, p, to="management", subject="להנהלה")
    charge(g)
    message(g)
    edit(g, "דנה לוי", user="olga", lang="en")
    g.c.post(f"{API}/tenants/cards/{cid(g)}/phone/reveal", headers=h("olga"))
    # the default: basic - the name, the apartment, the inquiries addressed to the committee
    f = file_of(g, user="kobi")
    assert f["level"] == "basic" and [x["id"] for x in f["parts"]] == ["details", "inquiries"]
    assert f["can"]["export"] is False and f["card"]["wa_consent"] is None
    assert part(g, "details", user="kobi")["rows"] == []
    assert [r["subject"] for r in part(g, "inquiries", user="kobi")["rows"]] == ["לוועד"]
    for name in ("access", "payments", "messages", "activity"):
        part(g, name, user="kobi", expect=404)
    # with payments: shown only while the committee also sees who paid
    committee_file(g, "with_payments", **{"committee.payments": "committee"})
    assert [x["id"] for x in file_of(g, user="kobi")["parts"]] == ["details", "inquiries", "payments"]
    assert part(g, "payments", user="kobi")["total"] == 1
    committee_file(g, "with_payments", **{"committee.payments": "nobody"})
    assert [x["id"] for x in file_of(g, user="kobi")["parts"]] == ["details", "inquiries"]
    part(g, "payments", user="kobi", expect=404)
    part(g, "payments", user="tami", expect=404)  # "nobody" takes it from the treasurer too
    # the full file of its building: six parts; the reveals and exports stay the management's; receipts by name stay the management's
    committee_file(g, "full", **{"committee.payments": "committee"})
    f = file_of(g, user="kobi")
    assert [x["id"] for x in f["parts"]] == PARTS and f["can"]["export"] is False
    act = part(g, "activity", user="kobi")["rows"]
    assert act and not any(r["action"].startswith(("reveal.", "file.", "search.")) for r in act)
    assert part(g, "details", user="kobi")["rows"]
    m = part(g, "messages", user="kobi")["rows"][0]
    assert m["delivered_at"] is None and m["read_at"] is None
    # phone numbers follow "committee sees phone numbers"
    assert f["card"]["phone_masked"]
    g.put_settings(buildings={g.ids["building"]: {"committee.phones": False}})
    assert file_of(g, user="kobi")["card"]["phone_masked"] is None
    # turning the file back to basic takes it away on the next request
    committee_file(g, "basic")
    part(g, "activity", user="kobi", expect=404)


# ================================================================ export

def test_export_matches_the_screen_and_is_logged_exactly_once(g):
    p = resident(g)
    ask(g, p, to="management", subject="=HYPERLINK(\"x\")")
    charge(g)
    r = g.c.get(f"{API}/tenants/cards/{cid(g)}/file/export", params={"lang": "he"}, headers=h("olga"))
    assert r.status_code == 200, r.text
    assert r.headers["content-type"].startswith("text/csv") and "no-store" in r.headers["cache-control"]
    assert "attachment" in r.headers["content-disposition"]
    text = r.content.decode("utf-8")
    assert text.startswith("﻿")
    rows = list(csv.reader(io.StringIO(text.lstrip("﻿"))))
    assert rows[0] == ["חלק", "מועד", "פריט", "מצב", "מי", "פרטים"]
    parts_in = {row[0] for row in rows[1:]}
    assert {"פרטים והיסטוריה", "פניות וקריאות", "תשלומים", "יומן פעילות"} <= parts_in, parts_in
    assert any(cell.startswith("'=HYPERLINK") for row in rows for cell in row), "a formula-like text is written as text"
    no_full_number(text)
    ex = acts(g, "file.exported")
    assert len(ex) == 1 and ex[0]["class"] == "sensitive" and ex[0]["card_id"] == cid(g)
    detail = json.loads(ex[0]["detail_json"])
    assert detail["scope"] == "card" and detail["rows"] == len(rows) - 1 and detail["lang"] == "he"
    assert len(audits(g, "tenants.file.exported")) == 1
    # the committee may not export (an audited refusal, nothing exported, nothing in the activity log)
    r = g.c.get(f"{API}/tenants/cards/{cid(g)}/file/export", headers=h("kobi"))
    assert r.status_code == 403, r.text
    assert len(acts(g, "file.exported")) == 1
    # the apartment's export: one more row, scope unit
    r = g.c.get(f"{API}/tenants/units/{g.ids['a5']}/file/export", params={"lang": "en"}, headers=h("olga"))
    assert r.status_code == 200, r.text
    assert list(csv.reader(io.StringIO(r.content.decode("utf-8").lstrip("﻿"))))[0] == ["part", "when", "item", "state", "who", "details"]
    ex = acts(g, "file.exported")
    assert len(ex) == 2 and json.loads(ex[1]["detail_json"])["scope"] == "unit" and ex[1]["unit_id"] == g.ids["a5"]
    assert len(audits(g, "tenants.file.exported")) == 2


# ================================================================ the read connection

def test_the_file_routes_read_on_the_read_connection_and_answer_under_a_held_write_lock(g):
    from fastapi.routing import APIRoute

    from smplwise import auth
    from smplwise.routers import tenants_file

    def reaches(dep, target) -> bool:
        return any(d.call is target or reaches(d, target) for d in dep.dependencies)

    routes = [r for r in tenants_file.router.routes if isinstance(r, APIRoute)]
    assert routes
    for r in routes:
        assert not reaches(r.dependant, auth.get_conn), r.path
        assert reaches(r.dependant, auth.get_read_conn), r.path
    holder = g.db.connection()
    conn = holder.__enter__()
    try:
        conn.execute("INSERT INTO settings(key, value) VALUES ('zz.file.lock', '1') ON CONFLICT(key) DO UPDATE SET value = '1'")
        assert [x["id"] for x in file_of(g, user="olga")["parts"]] == PARTS
        assert part(g, "activity", user="olga")["part"] == "activity"
        assert unit_file(g, user="olga")["unit"]["id"] == g.ids["a5"]
    finally:
        holder.__exit__(None, None, None)
