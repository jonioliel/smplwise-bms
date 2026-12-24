"""TENANTS-COMMITTEE-MODE-2740 (docs/changes/TENANTS-COMMITTEE-MODE-2740.md; design docs/changes/CR-TENANTS-1B-2740.md sections 4.3, 5.1,
5.2 and 7; security document docs/security/TENANTS_RESIDENT_GATE.md "Committee mode"): committee mode on the residents' gate - inquiries
addressed to the committee, approving "I paid" reports, a message to the whole building.

What is pinned here:
* the seat on every request: the module, the gate, `committee.app` for the building, an active membership and an approved phone (unless
  `committee.app_devices` is `any`); any of them missing and EVERY committee route answers the uniform not-found - the same bytes as a
  path that does not exist, whatever the request carries; no session -> 401;
* `/api/me` carries `committee` only for a member's phone (`ask` -> `pending` -> `on`); the phone's request is written once, logged and
  audited, and shows on the management's screen;
* the powers follow the capacity and the building's settings (the payment matrix of CR 4.3; `committee.messages`; `payments.enabled`);
* a member handles only the committee inquiries of their own building and never an item of their own unit (409 `own_item`); writes are
  written once (a replay answers the first answer) and a stale revision is 409;
* the phone's message goes to the whole building only, is never urgent, never on the board, needs the preview's token and a confirmation,
  and stays within the day's cap (409 `message_limit`, one `committee.limited` row a day);
* `committee.app_links` (the owner's answer to question 8: on by default, the building's own): off, a web address in the phone's
  message is refused (422 `links_not_allowed`) at the preview and the send, after the cleaning and before the day's cap; each rule of
  the check is held on its own (a scheme, `www.`, any ending of letters, an IPv4 address, the folds of dots and invisible marks);
* no answer carries a phone number or a number key; the resident sees "the committee", never the member.

Every name and number is invented (the 050-000-0xxx block)."""
from __future__ import annotations

import ast
import datetime as dt
import io
import json
from pathlib import Path
from zoneinfo import ZoneInfo

import pytest
from PIL import Image
from tenants_gate_world import API, PHONE_A, PHONE_B, PHONE_C, PREFIX, build_gate, crid, net, set_switch

DANA, ELI, BINA = "דנה לוי", "אלי מזרחי", "בינה כץ"
PKG = Path(__file__).resolve().parents[1] / "smplwise"
ZONE = ZoneInfo("Asia/Jerusalem")
FAKE = "0123456789abcdef"


def set_today(monkeypatch, day: str) -> None:
    from smplwise.services.tenants import gate_payments

    noon = dt.datetime.fromisoformat(day).replace(hour=12, tzinfo=ZONE).timestamp()
    monkeypatch.setattr(gate_payments, "_now", lambda: noon)


@pytest.fixture()
def g(settings, monkeypatch):
    world = build_gate(settings, monkeypatch)
    set_today(monkeypatch, "2027-03-01")
    return world


# ---------------------------------------------------------------- the world's steps

def _add(g, who: str = DANA, capacity: str = "member", building: str = "building") -> dict:
    r = g.c.post(f"{API}/tenants/committee/members", json={"building_id": g.ids[building], "card_id": g.cards[who]["id"], "capacity": capacity})
    assert r.status_code == 201, r.text
    return r.json()["member"]


def _patch(g, member: dict, **fields) -> dict:
    r = g.c.patch(f"{API}/tenants/committee/members/{member['id']}", json={"revision": member["revision"], **fields})
    assert r.status_code == 200, r.text
    return r.json()["member"]


def _device(g, member: dict, device_id: str, verb: str = "approve") -> dict:
    r = g.c.post(f"{API}/tenants/committee/devices/{device_id}/{verb}", json={"member_id": member["id"]})
    assert r.status_code == 200, r.text
    return r.json()["member"]


def _app(g, on: bool = True, building: str = "building", **more) -> None:
    g.put_settings(buildings={g.ids[building]: {"committee.app": on, **more}})


def _phone(g, phone: str, peer: int, building: str = "building") -> dict:
    p = g.pair(phone, client=g.public(net(peer)), building=building)
    g.session(p)
    return p


def _member_phone(g, who: str = DANA, phone: str = PHONE_A, capacity: str = "member", peer: int = 60) -> tuple[dict, dict]:
    """A member's phone with the seat open: the membership, committee mode on for the building, the phone paired and approved."""
    m = _add(g, who, capacity)
    _app(g)
    p = _phone(g, phone, peer)
    m = _device(g, m, p["device_id"])
    return p, m


def _uniform(g, p: dict) -> tuple:
    return _shape(p["client"].get("/no-such-family/at-all"))


def _shape(r) -> tuple:
    return r.status_code, r.content, sorted((k, v) for k, v in r.headers.items() if k not in ("date", "connection"))


def _inquiry(g, p: dict, to: str = "committee", subject: str = "נזילה בחדר המדרגות", text: str = "יש מים ליד המעלית",
             photo_id: str | None = None) -> dict:
    body = {"client_request_id": crid(), "to": to, "subject": subject, "text": text, **({"photo_id": photo_id} if photo_id else {})}
    r = g.post(p, "/api/inquiries", body)
    assert r.status_code == 201, r.text
    return r.json()["inquiry"]


def _photo(g, p: dict) -> str:
    """A resident's photo through the gate's own image intake (the residents' inquiry form); its id."""
    buf = io.BytesIO()
    Image.new("RGB", (320, 240), (90, 140, 200)).save(buf, "JPEG", quality=85)
    r = p["client"].post(f"/{PREFIX}/api/inquiries/photo", files={"file": ("a.jpg", buf.getvalue(), "image/jpeg")},
                         data={"client_request_id": crid()}, headers={"x-gate-session": p["session"]})
    assert r.status_code == 201, r.text
    return r.json()["photo"]["id"]


def _charge(g, title: str = "ועד בית מרץ") -> dict:
    body = {"building_id": g.ids["building"], "title": title, "amount_minor": 25000, "currency": "ILS", "due_date": "2027-03-10",
            "recurrence": "once", "payee": "גזבר הוועד"}
    r = g.c.post(f"{API}/tenants/charges", json=body)
    assert r.status_code == 201, r.text
    return r.json()["charge"]


def _my_row(g, p: dict, charge_id: str) -> dict:
    rows = g.get(p, "/api/charges").json()["charges"]
    found = [r for r in rows if g.rows("SELECT charge_id FROM tenant_charge_units WHERE id = ?", r["id"])[0]["charge_id"] == charge_id]
    assert len(found) == 1, rows
    return found[0]


def _report(g, p: dict, row_id: str, means: str = "transfer") -> None:
    r = g.post(p, f"/api/charges/{row_id}/report", {"client_request_id": crid(), "means": means})
    assert r.status_code == 200, r.text


def _routes(iid: str = FAKE, cid: str = FAKE, rid: str = FAKE) -> list[tuple[str, str]]:
    """Every committee route of the seat (13; the 14th - the phone's request - is checked on its own)."""
    return [("GET", "/api/c/home"), ("GET", "/api/c/inquiries"), ("GET", "/api/c/inquiries/page/1"), ("GET", f"/api/c/inquiries/{iid}"),
            ("POST", f"/api/c/inquiries/{iid}/reply"), ("POST", f"/api/c/inquiries/{iid}/close"), ("GET", f"/api/c/inquiries/{iid}/photos/{FAKE}"),
            ("GET", "/api/c/charges"), ("GET", f"/api/c/charges/{cid}/page/0"), ("POST", f"/api/c/charges/rows/{rid}"),
            ("POST", "/api/c/message/preview"), ("POST", "/api/c/message"), ("GET", "/api/c/messages")]


def _call(g, p: dict, method: str, path: str, body: dict | None = None):
    headers = {"x-gate-session": p["session"]}
    return p["client"].request(method, f"/{PREFIX}{path}", headers=headers, json=(body if body is not None else {}) if method == "POST" else None)


def _sweep(g, p: dict, routes: list[tuple[str, str]], why: str) -> None:
    # a sweep writes ten times from one phone: an hour on (the gate's write window is 20 an hour per device) and a fresh session, so
    # the answers below are the seat's and never the limiter's
    g.clock.advance(3601)
    g.session(p)
    uniform = _uniform(g, p)
    for method, path in routes:
        for body in ({}, {"client_request_id": crid(), "revision": 1, "text": "x", "title": "x", "action": "reset", "token": "t", "confirm": True}):
            if method == "GET" and body:
                continue
            r = _call(g, p, method, path, body)
            assert _shape(r) == uniform, (why, method, path, r.status_code, r.text[:200])


def _member_row(g, member_id: str) -> dict:
    return g.rows("SELECT * FROM tenant_committee_members WHERE id = ?", member_id)[0]


# ================================================================ the seat on every request

def test_every_committee_route_is_the_uniform_not_found_until_every_condition_holds(g):
    eli = _phone(g, PHONE_B, 61)
    iid = _inquiry(g, eli)["id"]
    c = _charge(g)
    p, m = _member_phone(g)
    rid = _my_row(g, eli, c["id"])["id"]
    routes = _routes(iid, c["id"], rid)
    assert g.get(p, "/api/c/home").status_code == 200, "the seat is open"

    _sweep(g, eli, routes, "a resident who is not a member")
    _app(g, False)
    _sweep(g, p, routes, "committee.app off for the building")
    _app(g, True)
    assert g.get(p, "/api/c/home").status_code == 200
    m = _patch(g, m, state="suspended")
    _sweep(g, p, routes, "a suspended membership")
    m = _patch(g, m, state="active")
    assert g.get(p, "/api/c/home").status_code == 200
    m = _device(g, m, p["device_id"], "revoke")
    _sweep(g, p, routes, "the phone's approval revoked")
    m = _device(g, m, p["device_id"])
    assert g.get(p, "/api/c/home").status_code == 200
    second = _phone(g, PHONE_A, 62)  # the same member's second phone, never approved
    _sweep(g, second, routes, "a phone of the member that was not approved")
    g.session(p)  # the sweep moved the clock an hour on: a new session of the same approved phone
    assert g.get(p, "/api/c/home").status_code == 200, "the approved phone keeps its seat"
    g.put_settings(values={"committee.app_devices": "any"})
    assert g.get(second, "/api/c/home").status_code == 200, "`any`: every paired phone of the member's number"
    g.put_settings(values={"committee.app_devices": "approved"})
    r = g.c.delete(f"{API}/tenants/committee/members/{m['id']}", params={"revision": _member_row(g, m["id"])["revision"]})
    assert r.status_code == 200, r.text
    _sweep(g, p, routes, "an ended membership")
    _sweep(g, p, [("POST", "/api/c/device")], "an ended membership asks for nothing")


@pytest.mark.parametrize("switch", ["tenants.enabled", "tenants.gate.enabled"])
def test_the_module_or_the_gate_off_closes_every_committee_route(g, switch):
    p, _m = _member_phone(g)
    assert g.get(p, "/api/c/home").status_code == 200
    set_switch(g.db, switch, False)
    g.refresh()
    uniform = _uniform(g, p)
    for method, path in _routes() + [("POST", "/api/c/device")]:
        r = _call(g, p, method, path)
        assert _shape(r) == uniform, (switch, method, path, r.status_code)
    with g.db.connection(mode="read") as conn:
        from smplwise.services.tenants import gate_committee_store as cst

        device = g.device_row(p["device_id"])
        cards = [{"id": g.cards[DANA]["id"], "building_id": g.ids["building"], "unit_id": g.ids["a5"], "unit_label": "5"}]
        assert cst.place(conn, device, cards) is None, "the seat itself is closed, not only the edge"


def test_without_a_session_every_committee_route_answers_401(g):
    p, _m = _member_phone(g)
    for method, path in _routes() + [("POST", "/api/c/device")]:
        r = p["client"].request(method, f"/{PREFIX}{path}", json={} if method == "POST" else None)
        assert r.status_code == 401 and r.json()["code"] == "session_required", (method, path, r.status_code)
        r = p["client"].request(method, f"/{PREFIX}{path}", headers={"x-gate-session": "x" * 43}, json={} if method == "POST" else None)
        assert r.status_code == 401, (method, path)


def test_a_query_string_an_oversized_body_and_unknown_keys(g):
    p, _m = _member_phone(g)
    uniform = _uniform(g, p)
    for method, path in (("GET", "/api/c/home?x=1"), ("GET", "/api/c/inquiries?page=2"), ("POST", "/api/c/message?urgent=1")):
        r = p["client"].request(method, f"/{PREFIX}{path}", headers={"x-gate-session": p["session"]}, json={} if method == "POST" else None)
        assert _shape(r) == uniform, path
    big = {"client_request_id": crid(), "pad": "x" * 2000}
    r = g.post(p, "/api/c/device", big)
    assert r.status_code == 413, r.text
    r = g.post(p, "/api/c/message", {"client_request_id": crid(), "title": "t", "token": "a" * 32 + "." + "b" * 16, "confirm": True, "x": "y" * 9000})
    assert r.status_code == 413
    for path, body in (("/api/c/device", {"client_request_id": crid(), "member_id": FAKE}),
                       ("/api/c/message/preview", {"title": "t", "urgent": True}),
                       ("/api/c/message/preview", {"title": "t", "audience": {"rule": "floors", "floors": [g.ids["floor2"]]}}),
                       ("/api/c/message/preview", {"title": "t", "board": True}),
                       ("/api/c/message", {"client_request_id": crid(), "title": "t", "token": "x", "confirm": True, "publishing": True})):
        r = g.post(p, path, body)
        assert r.status_code == 422 and r.json()["code"] == "invalid_body", (path, r.text)
    assert g.rows("SELECT * FROM tenant_committee_devices WHERE state = 'pending'") == []
    assert g.rows("SELECT * FROM tenant_messages") == []


# ================================================================ /api/me and the phone's request

def test_me_carries_committee_only_for_a_members_phone_and_the_request_is_written_once(g):
    from smplwise.wire.tenants_resident import ResidentMe

    eli = _phone(g, PHONE_B, 63)
    p = _phone(g, PHONE_A, 64)
    me = g.get(p, "/api/me").json()
    assert "committee" not in me and "committee" in me["features"], "no membership: no committee key"
    m = _add(g, DANA, "treasurer")
    assert "committee" not in g.get(p, "/api/me").json(), "committee mode off for the building"
    _app(g)
    me = g.get(p, "/api/me").json()
    ResidentMe.model_validate(me)
    assert me["committee"]["state"] == "ask" and me["committee"]["capacity"] == "treasurer"
    assert "committee" not in g.get(eli, "/api/me").json(), "another resident of the building"
    assert g.get(p, "/api/c/home").status_code == 404, "asking is not a seat"

    r = g.post(p, "/api/c/device", {"client_request_id": (rid := crid())})
    assert r.status_code == 200 and r.json() == {"state": "pending"}, r.text
    again = g.post(p, "/api/c/device", {"client_request_id": rid})
    assert again.json() == {"state": "pending"} and again.headers.get("x-idempotent-replay") == "1"
    assert g.post(p, "/api/c/device", {"client_request_id": crid()}).json() == {"state": "pending"}, "twice = once"
    rows = g.rows("SELECT member_id, device_id, state, asked_at FROM tenant_committee_devices")
    assert len(rows) == 1 and rows[0]["state"] == "pending" and rows[0]["asked_at"] and rows[0]["device_id"] == p["device_id"]
    assert g.get(p, "/api/me").json()["committee"]["state"] == "pending"
    asked = g.rows("SELECT actor_kind, actor_ref, card_id, detail_json FROM tenant_activity WHERE action = 'committee.device_asked'")
    assert len(asked) == 1 and asked[0]["actor_kind"] == "resident" and asked[0]["actor_ref"] == p["device_id"]
    assert json.loads(asked[0]["detail_json"]) == {"member": m["id"], "device": p["device_id"]}
    assert len(g.rows("SELECT * FROM audit_log WHERE action = 'tenants.committee.device_asked'")) == 1
    screen = g.c.get(f"{API}/tenants/committee", params={"building_id": g.ids["building"]}).json()
    assert screen["counts"]["pending"] == 1
    assert g.post(eli, "/api/c/device", {"client_request_id": crid()}).status_code == 404, "a non-member asks for nothing"

    _device(g, m, p["device_id"])
    me = g.get(p, "/api/me").json()
    ResidentMe.model_validate(me)
    can = {"inquiries": True, "messages": True, "payments": True, "schedules": False}
    # TENANTS-COMMITTEE-BUILDING-PICKER-2750: and the one building with a place (the page's picker lists two or more)
    assert me["committee"] == {"state": "on", "capacity": "treasurer", "can": can,
                               "buildings": [{"id": g.ids["building"], "name": "מבנה א", "state": "on", "capacity": "treasurer", "can": can}]}
    assert g.post(p, "/api/c/device", {"client_request_id": crid()}).json() == {"state": "on"}
    _app(g, False)
    assert "committee" not in g.get(p, "/api/me").json()


# ================================================================ powers by capacity and settings

@pytest.mark.parametrize("mode, allowed", [("chair_treasurer", {"chair", "treasurer"}), ("committee", {"chair", "treasurer", "member"}),
                                           ("nobody", set())])
def test_the_payment_matrix_by_capacity_and_setting(g, mode, allowed):
    eli = _phone(g, PHONE_B, 70)
    c = _charge(g)
    p, m = _member_phone(g, capacity="member")
    row = _my_row(g, eli, c["id"])
    _report(g, eli, row["id"])  # a real report of another unit: the one thing a payments power could change
    _app(g, True, **{"committee.payments": mode})
    uniform = _uniform(g, p)
    rows_page, decide = f"/api/c/charges/{c['id']}/page/0", f"/api/c/charges/rows/{row['id']}"

    def stored() -> dict:
        return g.rows("SELECT state, revision FROM tenant_charge_units WHERE id = ?", row["id"])[0]

    for capacity in ("member", "treasurer", "chair"):
        m = _patch(g, m, capacity=capacity)
        home = g.get(p, "/api/c/home").json()
        assert home["can"]["payments"] is (capacity in allowed), (mode, capacity)
        r = g.get(p, "/api/c/charges")
        assert r.status_code == (200 if capacity in allowed else 404), (mode, capacity, r.status_code)
        assert (home["payments"] is not None) is (capacity in allowed)
        rev = int(stored()["revision"])
        approve = {"client_request_id": crid(), "action": "approve", "revision": rev, "means": "cash", "reference": "קבלה 7"}
        reset = {"client_request_id": crid(), "action": "reset", "revision": rev}
        page = g.get(p, rows_page)
        if capacity in allowed:
            assert page.status_code == 200 and row["id"] in {x["id"] for x in page.json()["rows"]}, (mode, capacity)
            stale = g.post(p, decide, {**approve, "revision": rev + 9})
            assert stale.status_code == 409 and stale.json()["code"] == "row_moved", "the decision route is open to this capacity"
        else:
            # the rows page and both decisions are the uniform not-found for a capacity without the payments power - checked on the
            # server, whatever the phone sends (review T1: these two checks had no test)
            assert _shape(page) == uniform, (mode, capacity, page.status_code)
            assert _shape(g.post(p, decide, approve)) == uniform, (mode, capacity, "approve")
            assert _shape(g.post(p, decide, reset)) == uniform, (mode, capacity, "reset")
        assert stored()["state"] == "reported", (mode, capacity)
    g.put_settings(buildings={g.ids["building"]: {"payments.enabled": False}})
    assert g.get(p, "/api/c/charges").status_code == 404, "the building's payments off: no payments in committee mode"
    assert _shape(g.get(p, rows_page)) == uniform
    rev = int(stored()["revision"])
    assert _shape(g.post(p, decide, {"client_request_id": crid(), "action": "reset", "revision": rev})) == uniform
    assert stored()["state"] == "reported"


def test_messages_off_closes_the_message_routes_only(g):
    p, _m = _member_phone(g)
    _app(g, True, **{"committee.messages": False})
    assert g.get(p, "/api/c/home").json()["messages"] is None
    for method, path in (("POST", "/api/c/message/preview"), ("POST", "/api/c/message"), ("GET", "/api/c/messages")):
        assert _shape(_call(g, p, method, path, {"title": "t"})) == _uniform(g, p), path
    assert g.get(p, "/api/c/inquiries").status_code == 200


# ================================================================ inquiries to the committee

def test_inquiries_of_the_building_only_never_the_members_own_and_written_once(g):
    eli = _phone(g, PHONE_B, 65)
    bina = _phone(g, PHONE_C, 66, "building_b")  # Bina lives in the other building (B-1)
    theirs = _inquiry(g, eli)
    to_management = _inquiry(g, eli, to="management", subject="חניה")
    other_building = _inquiry(g, bina, subject="דלת הכניסה")
    p, m = _member_phone(g)
    mine = _inquiry(g, p, subject="הפנייה שלי")  # the member's own inquiry, from the same phone (as a resident)

    first = g.get(p, "/api/c/inquiries").json()
    assert first["open"] == 2 and first["new"] == 2 and first["page"] == 0 and first["pages"] == 1
    listed = {i["id"]: i for i in first["items"]}
    assert set(listed) == {theirs["id"], mine["id"]}, "the building's committee inquiries only"
    assert listed[mine["id"]]["own"] is True and listed[theirs["id"]]["own"] is False
    assert listed[theirs["id"]]["unit"] == "9" and listed[theirs["id"]]["name"] == ELI
    uniform = _uniform(g, p)
    for foreign in (to_management["id"], other_building["id"], FAKE):
        assert _shape(g.get(p, f"/api/c/inquiries/{foreign}")) == uniform
        assert _shape(g.post(p, f"/api/c/inquiries/{foreign}/reply", {"client_request_id": crid(), "text": "x", "revision": 1})) == uniform

    conv = g.get(p, f"/api/c/inquiries/{theirs['id']}").json()
    assert conv["inquiry"]["state"] == "open"
    row = g.rows("SELECT state, opened_by, revision FROM tenant_inquiries WHERE id = ?", theirs["id"])[0]
    assert row["state"] == "open" and row["opened_by"] == f"member:{m['id']}"
    g.get(p, f"/api/c/inquiries/{mine['id']}")
    assert g.rows("SELECT state FROM tenant_inquiries WHERE id = ?", mine["id"])[0]["state"] == "new", "reading their own opens nothing"

    rev = conv["inquiry"]["revision"]
    r = g.post(p, f"/api/c/inquiries/{theirs['id']}/reply", {"client_request_id": crid(), "text": "נטפל בזה מחר", "revision": rev + 5})
    assert r.status_code == 409 and r.json()["code"] == "inquiry_moved"
    body = {"client_request_id": crid(), "text": "נטפל בזה מחר", "revision": rev}
    r = g.post(p, f"/api/c/inquiries/{theirs['id']}/reply", body)
    assert r.status_code == 200, r.text
    answer = r.json()
    assert [(x["author"], x["mine"]) for x in answer["messages"]] == [("resident", False), ("committee", True)]
    assert answer["inquiry"]["state"] == "answered" and answer["inquiry"]["revision"] == rev + 1
    replay = g.post(p, f"/api/c/inquiries/{theirs['id']}/reply", body)
    assert replay.status_code == 200 and replay.headers.get("x-idempotent-replay") == "1" and replay.json() == answer
    assert len(g.rows("SELECT * FROM tenant_inquiry_messages WHERE inquiry_id = ?", theirs["id"])) == 2, "written once"
    stored = g.rows("SELECT author_kind, author_ref, author_name FROM tenant_inquiry_messages WHERE inquiry_id = ? AND author_kind != 'resident'",
                    theirs["id"])[0]
    assert stored == {"author_kind": "user", "author_ref": f"member:{m['id']}", "author_name": ""}

    seen = g.get(eli, f"/api/inquiries/{theirs['id']}")
    assert [x["author"] for x in seen.json()["messages"]] == ["resident", "committee"], "the resident sees the committee"
    assert DANA not in seen.text and "member:" not in seen.text and m["id"] not in seen.text

    for verb, extra in (("reply", {"text": "x"}), ("close", {})):
        r = g.post(p, f"/api/c/inquiries/{mine['id']}/{verb}", {"client_request_id": crid(), "revision": 1, **extra})
        assert r.status_code == 409 and r.json()["code"] == "own_item", verb
    r = g.post(p, f"/api/c/inquiries/{theirs['id']}/close", {"client_request_id": crid(), "revision": rev})
    assert r.status_code == 409 and r.json()["code"] == "inquiry_moved", "the revision moved with the answer"
    r = g.post(p, f"/api/c/inquiries/{theirs['id']}/close", {"client_request_id": crid(), "revision": rev + 1})
    assert r.status_code == 200 and r.json()["inquiry"]["state"] == "closed"
    closed = g.rows("SELECT closed_by FROM tenant_inquiries WHERE id = ?", theirs["id"])[0]
    assert closed["closed_by"] == f"member:{m['id']}"
    r = g.post(p, f"/api/c/inquiries/{theirs['id']}/reply", {"client_request_id": crid(), "text": "x", "revision": rev + 2})
    assert r.status_code == 409 and r.json()["code"] == "inquiry_closed"
    assert [i["id"] for i in g.get(p, "/api/c/inquiries").json()["items"]] == [mine["id"]], "a closed inquiry leaves the list"

    acts = g.rows("SELECT action, actor_kind, actor_ref, detail_json FROM tenant_activity WHERE action IN ('inquiry.replied', 'inquiry.closed') "
                  "AND actor_kind = 'resident' AND actor_ref = ? ORDER BY id", p["device_id"])
    assert [(a["action"], json.loads(a["detail_json"])) for a in acts] == [
        ("inquiry.replied", {"inquiry": theirs["id"], "by": "member", "member": m["id"]}),
        ("inquiry.closed", {"inquiry": theirs["id"], "by": "member", "member": m["id"]})]


def test_inquiries_page_in_fives(g):
    eli = _phone(g, PHONE_B, 67)
    for i in range(7):
        _inquiry(g, eli, subject=f"נושא {i}")
    p, _m = _member_phone(g)
    first = g.get(p, "/api/c/inquiries").json()
    second = g.get(p, "/api/c/inquiries/page/1").json()
    assert (len(first["items"]), len(second["items"]), first["pages"]) == (5, 2, 2)
    assert not {i["id"] for i in first["items"]} & {i["id"] for i in second["items"]}
    assert g.get(p, "/api/c/inquiries/page/999").status_code == 404
    assert g.get(p, "/api/c/inquiries/page/x1").status_code == 404



def test_a_photo_only_of_a_committee_inquiry_of_the_members_building(g):
    """Review T2: a photo is served only through a committee inquiry of the seat's building - another building's inquiry, an inquiry
    addressed to the management and a real photo id under another inquiry's id are the uniform not-found."""
    eli = _phone(g, PHONE_B, 76)
    bina = _phone(g, PHONE_C, 77, "building_b")
    theirs = _inquiry(g, eli, photo_id=_photo(g, eli))
    to_management = _inquiry(g, eli, to="management", subject="חניה", photo_id=_photo(g, eli))
    other_building = _inquiry(g, bina, subject="דלת הכניסה", photo_id=_photo(g, bina))
    plain = _inquiry(g, eli, subject="בלי תמונה")
    p, _m = _member_phone(g)

    def photo_of(who: dict, inquiry: dict) -> str:
        return g.get(who, f"/api/inquiries/{inquiry['id']}").json()["messages"][0]["photo"]["id"]

    ph = photo_of(eli, theirs)
    r = g.get(p, f"/api/c/inquiries/{theirs['id']}/photos/{ph}")
    assert r.status_code == 200 and r.headers["content-type"] == "image/jpeg", r.text[:200]
    assert r.content == g.get(eli, f"/api/inquiries/{theirs['id']}/photos/{ph}").content, "the same stored file the resident sees"
    uniform = _uniform(g, p)
    for who, inquiry, why in ((eli, to_management, "addressed to the management"), (bina, other_building, "another building")):
        r = g.get(p, f"/api/c/inquiries/{inquiry['id']}/photos/{photo_of(who, inquiry)}")
        assert _shape(r) == uniform, (why, r.status_code)
    r = g.get(p, f"/api/c/inquiries/{plain['id']}/photos/{ph}")
    assert _shape(r) == uniform, ("a real photo under another inquiry of the building", r.status_code)

# ================================================================ "I paid" reports

def test_approve_and_reset_a_report_never_the_members_own_unit(g):
    eli = _phone(g, PHONE_B, 68)
    c = _charge(g)
    second = _charge(g, "קרן שיפוצים")
    p, m = _member_phone(g, capacity="treasurer")
    eli_row = _my_row(g, eli, c["id"])
    own_row = _my_row(g, p, c["id"])
    _report(g, eli, eli_row["id"], "cash")
    _report(g, p, own_row["id"])  # the member reports their own apartment as a resident

    listing = g.get(p, "/api/c/charges").json()
    one = next(x for x in listing["charges"] if x["id"] == c["id"])
    assert one["counts"]["reported"] == 2 and one["counts"]["total"] == 2 and listing["mode"] == "report_then_approve"
    page = g.get(p, f"/api/c/charges/{c['id']}/page/0").json()
    rows = {r["id"]: r for r in page["rows"]}
    assert rows[eli_row["id"]]["state"] == "reported" and rows[eli_row["id"]]["means"] == "cash" and rows[eli_row["id"]]["own"] is False
    assert rows[own_row["id"]]["own"] is True and rows[own_row["id"]]["unit"] == "5"
    assert set(rows[eli_row["id"]]) == {"id", "unit", "unit_name", "state", "means", "reported_at", "own", "revision"}, "no reporter, no note"
    rev = rows[eli_row["id"]]["revision"]

    path = f"/api/c/charges/rows/{eli_row['id']}"
    r = g.post(p, path, {"client_request_id": crid(), "action": "approve", "revision": rev, "means": "cash"})
    assert r.status_code == 422 and r.json()["code"] == "means_reference"
    r = g.post(p, path, {"client_request_id": crid(), "action": "approve", "revision": rev, "means": "cash", "reference": "4111 1111 1111 1111"})
    assert r.status_code == 422, "a card number is never stored as a reference"
    r = g.post(p, path, {"client_request_id": crid(), "action": "approve", "revision": rev + 3, "means": "cash", "reference": "קבלה 12"})
    assert r.status_code == 409 and r.json()["code"] == "row_moved"
    body = {"client_request_id": crid(), "action": "approve", "revision": rev, "means": "cash", "reference": "קבלה 12"}
    r = g.post(p, path, body)
    assert r.status_code == 200 and r.json()["row"]["state"] == "paid", r.text
    replay = g.post(p, path, body)
    assert replay.headers.get("x-idempotent-replay") == "1" and replay.json() == r.json()
    r = g.post(p, path, {**body, "client_request_id": crid(), "revision": rev + 1})
    assert r.status_code == 409 and r.json()["code"] == "not_reported"
    stored = g.rows("SELECT state, paid_via, means, reference, decided_by FROM tenant_charge_units WHERE id = ?", eli_row["id"])[0]
    assert stored == {"state": "paid", "paid_via": "approval", "means": "cash", "reference": "קבלה 12", "decided_by": f"member:{m['id']}"}

    r = g.post(p, f"/api/c/charges/rows/{own_row['id']}", {"client_request_id": crid(), "action": "approve", "revision": rows[own_row["id"]]["revision"],
                                                          "means": "transfer", "reference": "x"})
    assert r.status_code == 409 and r.json()["code"] == "own_item"

    other = _my_row(g, eli, second["id"])
    _report(g, eli, other["id"])
    rev2 = next(x for x in g.get(p, f"/api/c/charges/{second['id']}/page/0").json()["rows"] if x["id"] == other["id"])["revision"]
    r = g.post(p, f"/api/c/charges/rows/{other['id']}", {"client_request_id": crid(), "action": "reset", "revision": rev2})
    assert r.status_code == 200 and r.json()["row"]["state"] == "unpaid", r.text
    assert g.rows("SELECT state, reported_at FROM tenant_charge_units WHERE id = ?", other["id"])[0] == {"state": "unpaid", "reported_at": None}

    acts = g.rows("SELECT action, detail_json FROM tenant_activity WHERE action IN ('payment.approved', 'payment.reset') ORDER BY id")
    assert [(a["action"], json.loads(a["detail_json"])["via"], json.loads(a["detail_json"])["member"]) for a in acts] == [
        ("payment.approved", "app", m["id"]), ("payment.reset", "app", m["id"])]
    audits = g.rows("SELECT details_json FROM audit_log WHERE action = 'tenants.payments.mark' ORDER BY rowid")
    assert [json.loads(a["details_json"])["action"] for a in audits] == ["paid", "unpaid"]
    assert all(json.loads(a["details_json"])["via"] == "app" for a in audits)
    uniform = _uniform(g, p)
    assert _shape(g.post(p, f"/api/c/charges/rows/{FAKE}", {"client_request_id": crid(), "action": "reset", "revision": 1})) == uniform
    assert _shape(g.get(p, f"/api/c/charges/{FAKE}/page/0")) == uniform


def test_a_row_of_another_building_is_unknown(g):
    bina = _phone(g, PHONE_C, 69, "building_b")
    body = {"building_id": g.ids["building_b"], "title": "ועד מגדל", "amount_minor": 1000, "currency": "ILS", "due_date": "2027-03-10",
            "recurrence": "once", "payee": "הוועד"}
    r = g.c.post(f"{API}/tenants/charges", json=body)
    assert r.status_code == 201, r.text
    b_charge = r.json()["charge"]
    b_row = _my_row(g, bina, b_charge["id"])
    _report(g, bina, b_row["id"])
    p, _m = _member_phone(g, capacity="chair")
    uniform = _uniform(g, p)
    assert _shape(g.post(p, f"/api/c/charges/rows/{b_row['id']}", {"client_request_id": crid(), "action": "reset", "revision": 2})) == uniform
    assert _shape(g.get(p, f"/api/c/charges/{b_charge['id']}/page/0")) == uniform
    assert b_charge["id"] not in g.get(p, "/api/c/charges").text


# ================================================================ a message to the whole building

def _preview(g, p: dict, title: str, body: str = "") -> dict:
    r = g.post(p, "/api/c/message/preview", {"title": title, "body": body})
    assert r.status_code == 200, r.text
    return r.json()


def _send(g, p: dict, title: str, token: str, body: str = "", confirm: bool = True, rid: str | None = None):
    return g.post(p, "/api/c/message", {"client_request_id": rid or crid(), "title": title, "body": body, "token": token, "confirm": confirm})


def test_a_message_goes_to_the_whole_building_never_urgent_within_the_days_cap(g):
    _phone(g, PHONE_B, 72)
    p, m = _member_phone(g)
    pre = _preview(g, p, "אסיפת דיירים", "ביום שלישי בשמונה")
    assert (pre["people"], pre["left"], pre["per_day"]) == (2, 2, 2)
    assert set(pre) == {"people", "units", "in_app", "by_whatsapp", "not_reached", "token", "left", "per_day"}, "counts only, no name"
    r = _send(g, p, "אסיפת דיירים", pre["token"], "ביום שלישי בשמונה", confirm=False)
    assert r.status_code == 409 and r.json()["code"] == "confirm_needed"
    r = _send(g, p, "אסיפה אחרת", pre["token"], "ביום שלישי בשמונה")
    assert r.status_code == 409 and r.json()["code"] == "preview_changed" and r.json()["preview"]["token"]
    rid = crid()
    r = _send(g, p, "אסיפת דיירים", pre["token"], "ביום שלישי בשמונה", rid=rid)
    assert r.status_code == 201, r.text
    sent = r.json()
    assert sent["left"] == 1 and sent["message"]["mine"] is True and sent["message"]["people"] == 2
    again = _send(g, p, "אסיפת דיירים", pre["token"], "ביום שלישי בשמונה")  # a second press with the same token
    assert again.status_code == 201 and again.json()["message"]["id"] == sent["message"]["id"]
    assert _send(g, p, "אסיפת דיירים", pre["token"], "ביום שלישי בשמונה", rid=rid).headers.get("x-idempotent-replay") == "1"
    rows = g.rows("SELECT * FROM tenant_messages")
    assert len(rows) == 1, "sent once"
    msg = rows[0]
    assert msg["urgency"] == "normal" and msg["author_kind"] == "committee" and msg["author_id"] == f"member:{m['id']}"
    assert json.loads(msg["audience_json"]) == {"rule": "all", "floors": [], "units": [], "roles": []}
    assert json.loads(msg["channels_json"])["board"] is False and msg["on_board"] == 0 and msg["publishing"] == 0
    assert len(g.rows("SELECT * FROM tenant_message_recipients WHERE message_id = ?", msg["id"])) == 2
    acts = g.rows("SELECT card_id, detail_json FROM tenant_activity WHERE action = 'committee.message_sent'")
    assert len(acts) == 1 and json.loads(acts[0]["detail_json"])["msg"] == msg["id"] and acts[0]["card_id"] == g.cards[DANA]["id"]
    assert len(g.rows("SELECT * FROM audit_log WHERE action = 'tenants.committee.message_sent'")) == 1

    second = _preview(g, p, "ניקיון הלובי")
    third = _preview(g, p, "גינון")
    assert _send(g, p, "ניקיון הלובי", second["token"]).status_code == 201
    for _ in range(2):
        r = _send(g, p, "גינון", third["token"])
        assert r.status_code == 409 and r.json()["code"] == "message_limit", r.text
    r = g.post(p, "/api/c/message/preview", {"title": "עוד אחת"})
    assert r.status_code == 409 and r.json()["code"] == "message_limit"
    assert len(g.rows("SELECT * FROM tenant_activity WHERE action = 'committee.limited'")) == 1, "one row a day, not one per try"
    listed = g.get(p, "/api/c/messages").json()
    assert listed["left"] == 0 and [x["title"] for x in listed["messages"]] == ["ניקיון הלובי", "אסיפת דיירים"]
    _app(g, True, **{"committee.app_messages_per_day": 3})
    assert _send(g, p, "גינון", third["token"]).status_code == 201, "the building's own cap"


def test_another_members_token_is_not_this_members_message(g):
    _phone(g, PHONE_B, 73)
    p, _m = _member_phone(g)
    pre = _preview(g, p, "הודעה")
    assert _send(g, p, "הודעה", pre["token"]).status_code == 201
    eli_member = _add(g, ELI, "chair")
    eli = _phone(g, PHONE_B, 74)
    _device(g, eli_member, eli["device_id"])
    r = _send(g, eli, "הודעה", pre["token"])
    assert r.status_code == 409 and r.json()["code"] == "request_reused"
    assert len(g.rows("SELECT * FROM tenant_messages")) == 1


def test_a_send_needs_a_token_this_members_preview_handed_out(g):
    """Review P1: the token's nonce is signed by the gate for this member and this plan, so every message needs a preview of its own -
    a nonce nobody handed out, another member's preview of the same text, or the same text again with another nonce after a send is
    refused (422 `token`) and sends nothing; a new preview of the same text may go again."""
    _phone(g, PHONE_B, 78)
    p, _m = _member_phone(g)
    eli_member = _add(g, ELI, "chair")
    eli = _phone(g, PHONE_B, 79)
    _device(g, eli_member, eli["device_id"])
    pre = _preview(g, p, "הודעה")
    plan, nonce = pre["token"].split(".")
    other_nonce = ("0" if nonce[0] != "0" else "1") + nonce[1:]

    def refused(token: str, why: str) -> None:
        r = _send(g, p, "הודעה", token)
        assert r.status_code == 422 and r.json()["code"] == "invalid" and r.json()["fields"] == ["token"], (why, r.status_code, r.text[:200])

    refused(f"{plan}.{'0' * 16}", "a nonce nobody handed out")
    theirs = _preview(g, eli, "הודעה")
    assert theirs["token"].split(".")[0] == plan, "the same text and audience: the same plan part"
    refused(theirs["token"], "another member's preview")
    assert len(g.rows("SELECT * FROM tenant_messages")) == 0
    assert _send(g, p, "הודעה", pre["token"]).status_code == 201
    refused(f"{plan}.{other_nonce}", "the same text again with another nonce, without a preview")
    assert len(g.rows("SELECT * FROM tenant_messages")) == 1, "one preview, one message"
    again = _preview(g, p, "הודעה")
    assert again["token"] != pre["token"]
    assert _send(g, p, "הודעה", again["token"]).status_code == 201, "a new preview: the same text may go again"
    assert len(g.rows("SELECT * FROM tenant_messages")) == 2


def test_a_token_is_bound_to_its_plan_and_signed_under_the_gates_module_key(g):
    """Re-check RM1 (mutations N6 and N7 survived the row's file): the two bindings of the token no test held. The plan: the nonce of
    one text's preview under the plan part of another text's preview is refused (422 `token`) - a preview of this message, not "a
    preview happened once" - while the first preview's whole token with the second text is a changed plan (409 `preview_changed`). The
    key: a nonce signed for this member and this plan under any key but the gate's module key is refused and sends nothing; the same
    nonce signed under the module key is the gate's own (so the module key, not a constant, is what signs)."""
    import os

    from smplwise.services.tenants import gate_committee as gc

    _phone(g, PHONE_B, 86)
    p, m = _member_phone(g, peer=87)
    first = _preview(g, p, "אסיפת דיירים")
    second = _preview(g, p, "ניקיון הלובי")
    plan_a, nonce_a = first["token"].split(".")
    plan_b, _nonce_b = second["token"].split(".")
    assert plan_a != plan_b, "two texts, two plans"

    def refused(token: str, why: str) -> None:
        r = _send(g, p, "ניקיון הלובי", token)
        assert r.status_code == 422 and r.json()["code"] == "invalid" and r.json()["fields"] == ["token"], (why, r.status_code, r.text[:200])

    refused(f"{plan_b}.{nonce_a}", "the first preview's nonce under the second plan")
    r = _send(g, p, "ניקיון הלובי", first["token"])
    assert r.status_code == 409 and r.json()["code"] == "preview_changed", r.text
    rand = "0a1b2c3d"
    refused(gc._signed(os.urandom(32), plan_b, m["id"], rand), "signed under another key")
    refused(gc._signed(b"0" * 32, plan_b, m["id"], rand), "signed under a constant key")
    assert g.rows("SELECT * FROM tenant_messages") == [], "nothing sent"
    own = gc._signed(g.app.gate_family.key(), plan_b, m["id"], rand)
    r = _send(g, p, "ניקיון הלובי", own)
    assert r.status_code == 201, r.text
    assert [x["title"] for x in g.rows("SELECT title FROM tenant_messages")] == ["ניקיון הלובי"]


# ---------------------------------------------------------------- links in a phone message (owner answer to question 8, 19.12)

ADDRESSES = (  # (title, body, the fields named): every form of a web address the check knows, also hidden or disguised ones
    ("פרטים באתר", "https://example.com/vaad", ["body"]),
    ("פרטים באתר", "HTTP://EXAMPLE.COM", ["body"]),
    ("היכנסו לwww.example.com", "", ["title"]),
    ("טופס הרשמה", "מלאו בbit.ly/abc123 עד מחר", ["body"]),
    ("פרטים ב-example.co.il", "ftp://example.com", ["title", "body"]),
    ("פרטים", "ht\u200btps://example.com", ["body"]),  # a zero-width space inside the scheme: cleaned first, then checked
    ("פרטים", "w\u200eww.example\u200f.com", ["body"]),  # the direction marks the cleaning keeps are no hiding place either
    ("\u202ewww.example.com", "", ["title"]),  # a direction override before the address
    ("פרטים", "\uff57\uff57\uff57\uff0e\uff45\uff58\uff41\uff4d\uff50\uff4c\uff45\uff0e\uff43\uff4f\uff4d", ["body"]),  # full-width
    ("כתבו לוועד", "vaad@mail.example.com", ["body"]),  # an e-mail address: a phone shows it as a link too
)
NO_ADDRESS = ("בשעה 9.30 בלובי, סעיף 3.5 בתקנון", "הטופס בלוח המודעות, ליד המעלית.")  # a time, a clause, plain text: not an address


def _links_refused(r, fields: list[str], why: object) -> None:
    assert r.status_code == 422 and r.json()["code"] == "links_not_allowed" and r.json()["fields"] == fields, (why, r.status_code, r.text[:200])


def test_links_off_a_web_address_is_refused_at_the_preview_and_the_send_and_nothing_is_sent_or_counted(g):
    """Owner answer to question 8 (19.12): `committee.app_links` off for the building - a phone message whose title or body holds a web
    address (a scheme, `www.`, a bare domain name, an e-mail address; also hidden by control, format or direction characters, or in
    full-width letters) is refused (422 `links_not_allowed`, the fields named) at the preview, before the send, and at the send itself:
    nothing is sent, the day's cap is not counted, no `committee.limited` row. Text without a web address goes as before."""
    _phone(g, PHONE_B, 80)
    p, _m = _member_phone(g, peer=81)
    _app(g, True, **{"committee.app_links": False})
    clean = _preview(g, p, "אסיפת דיירים", "ביום שלישי בשמונה")
    assert clean["left"] == 2
    for title, body, fields in ADDRESSES:
        _links_refused(g.post(p, "/api/c/message/preview", {"title": title, "body": body}), fields, (title, body))
    for title, body, fields in (ADDRESSES[0], ADDRESSES[5]):  # at the send too, with a token of this member's own preview
        _links_refused(_send(g, p, title, clean["token"], body), fields, ("send", title, body))
    assert g.rows("SELECT * FROM tenant_messages") == [], "nothing sent"
    assert g.rows("SELECT * FROM tenant_activity WHERE action IN ('committee.message_sent', 'committee.limited')") == []
    assert g.get(p, "/api/c/messages").json()["left"] == 2, "nothing counted"
    assert _preview(g, p, NO_ADDRESS[0], NO_ADDRESS[1])["left"] == 2, "no web address: the preview as before"
    r = _send(g, p, "אסיפת דיירים", clean["token"], "ביום שלישי בשמונה")
    assert r.status_code == 201 and r.json()["left"] == 1, r.text


def test_links_off_the_refusal_comes_before_the_days_cap_and_writes_no_limit_row(g):
    """The link's refusal is checked before the cap: at the cap a message with a web address is still `links_not_allowed` (at the
    preview and at the send) and writes no `committee.limited` row; only a message the cap holds back writes it."""
    _phone(g, PHONE_B, 82)
    p, _m = _member_phone(g, peer=83)
    _app(g, True, **{"committee.app_links": False, "committee.app_messages_per_day": 1})
    first = _preview(g, p, "אסיפת דיירים")
    spare = _preview(g, p, "גינון")
    assert _send(g, p, "אסיפת דיירים", first["token"]).status_code == 201
    _links_refused(g.post(p, "/api/c/message/preview", {"title": "פרטים", "body": "https://example.com"}), ["body"], "preview at the cap")
    _links_refused(_send(g, p, "פרטים", spare["token"], "https://example.com"), ["body"], "send at the cap")
    assert g.rows("SELECT * FROM tenant_activity WHERE action = 'committee.limited'") == []
    r = _send(g, p, "גינון", spare["token"])
    assert r.status_code == 409 and r.json()["code"] == "message_limit", r.text
    assert len(g.rows("SELECT * FROM tenant_activity WHERE action = 'committee.limited'")) == 1
    assert len(g.rows("SELECT * FROM tenant_messages")) == 1


def test_links_on_by_default_and_per_building_a_web_address_goes_as_today(g):
    """The default keeps links (the owner: as today): the message goes with its address as written. The setting is the building's own
    - another building's off changes nothing here; the building's on wins over the installation's off; without it the installation's
    off holds."""
    _phone(g, PHONE_B, 84)
    p, _m = _member_phone(g, peer=85)
    g.put_settings(buildings={g.ids["building_b"]: {"committee.app_links": False}})
    pre = _preview(g, p, "פרטים באתר", "https://example.com/vaad")
    r = _send(g, p, "פרטים באתר", pre["token"], "https://example.com/vaad")
    assert r.status_code == 201, r.text
    assert g.rows("SELECT body FROM tenant_messages") == [{"body": "https://example.com/vaad"}]
    g.put_settings(values={"committee.app_links": False}, buildings={g.ids["building"]: {"committee.app_links": True}})
    pre = _preview(g, p, "עוד פרטים", "www.example.com")
    assert _send(g, p, "עוד פרטים", pre["token"], "www.example.com").status_code == 201
    g.put_settings(buildings={g.ids["building"]: {"committee.app_links": None}})  # the building's own value removed
    _links_refused(g.post(p, "/api/c/message/preview", {"title": "פרטים", "body": "www.example.com"}), ["body"], "the installation's off")


# Re-check of the links setting (2026-12-20): each rule of the check on its own, on an address that is not `.com` (LK6), and the
# re-check's bypasses (LK1-LK4). (id, the body): removing the rule the id names lets that body through.
LINK_RULES = (
    ("scheme", "https://localhost/vaad"),  # no dot at all: only `://` holds it
    ("www", "www.ועד-הבית"),  # a Hebrew name after `www.`: only `www.` holds it
    ("ideographic-dot", "vaad。org。il"),  # no ASCII dot: only the fold of the ideographic full stop holds it
    ("two-letter-ending", "vaad-habait.il"),  # the shortest endings (il, co, ly)
    ("end-at-hyphen", "example.org-לפרטים"),  # LK2: a phone ends the link at the hyphen
    ("any-ending-gle", "forms.gle/abc"),  # LK1: any ending of 2 to 24 letters, not a list
    ("any-ending-be", "youtu.be/abc"),
    ("any-ending-li", "did.li/abc"),
    ("any-ending-icu", "example.icu/login"),
    ("punycode-ending", "xn--e1afmkfd.xn--p1ai"),
    ("file-name-js", "node.js"),  # the price of LK1: a file name reads as an address (accepted; section 15)
    ("file-name-pdf", "report.pdf"),
    ("variation-selector", "example️.org"),  # LK3: an invisible mark (category Mn) the cleaning keeps
    ("grapheme-joiner", "example.o͏rg"),
    ("direction-marks", "example‎.‏org"),  # the marks the cleaning keeps (category Cf)
    ("ipv4", "192.0.2.10"),  # LK4: an IPv4 address without a scheme
    ("ipv4-port", "192.0.2.10:8080"),
    ("ipv4-path", "פרטים ב-192.0.2.10/login"),
)
LINK_FREE = (  # not an address: the boundaries of the rules
    ("numbers", "בשעה 9.30 בלובי, סעיף 3.5 בתקנון, 12.50 ש\"ח"),
    ("short-words", "e.g. a.m. U.S י.כהן"),
    ("versions", "גרסה v2.74.0, סעיף 1.2.3.4.5"),
    ("ending-then-digit", "example.org1"),  # an ending followed by a digit is not an ending
    ("three-numbers", "192.0.2"),
)


@pytest.mark.parametrize("text", [t for _, t in LINK_RULES], ids=[i for i, _ in LINK_RULES])
def test_links_each_rule_on_its_own_refuses_an_address_that_is_not_dot_com(text):
    """Re-check LK1-LK4 and LK6: the check, on the text the message would keep (the route's own cleaning), finds each of these; each
    row is held by the one rule its id names, so a later edit that drops a rule fails here."""
    from smplwise.services.tenants import gate_committee as gc

    content = gc._content({"title": "פרטים", "body": text})
    assert gc._has_link(content["body"]), (text, content["body"])


@pytest.mark.parametrize("text", [t for _, t in LINK_FREE], ids=[i for i, _ in LINK_FREE])
def test_links_text_that_is_not_an_address_goes(text):
    from smplwise.services.tenants import gate_committee as gc

    content = gc._content({"title": "פרטים", "body": text})
    assert not gc._has_link(content["body"]), (text, content["body"])


def test_links_off_after_a_send_the_same_press_again_is_the_first_message(g):
    """Re-check LK6 (L14): the send looks for the token's message before the links check, so a second press of a message already sent
    answers that message even after the building turned links off; a new message with the address is refused."""
    _phone(g, PHONE_B, 88)
    p, _m = _member_phone(g, peer=89)
    body = "vaad-habait.org.il/asefa"
    pre = _preview(g, p, "פרטים באתר", body)
    first = _send(g, p, "פרטים באתר", pre["token"], body)
    assert first.status_code == 201, first.text
    _app(g, True, **{"committee.app_links": False})
    again = _send(g, p, "פרטים באתר", pre["token"], body)
    assert again.status_code == 201 and again.json()["message"]["id"] == first.json()["message"]["id"], again.text
    assert len(g.rows("SELECT * FROM tenant_messages")) == 1
    _links_refused(g.post(p, "/api/c/message/preview", {"title": "פרטים באתר", "body": body}), ["body"], "a new message")


def _role(g, role_id: str, permissions: list[str]) -> None:
    from smplwise.db import bump_permission_revision, now_iso

    with g.db.connection() as conn:
        conn.execute("INSERT INTO custom_roles(id, name_he, permissions_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
                     (role_id, role_id, json.dumps(permissions), now_iso(), now_iso()))
        bump_permission_revision(conn)


def test_the_links_setting_is_a_building_setting_of_the_management_logged_and_changed_only_by_its_holder(g):
    """`committee.app_links`: a switch, on by default, the management's, per building, on the committee screen beside the other
    committee settings. A change is audited (`tenants.settings`, who and from -> to); only a holder of `tenants.configure` on the
    building changes it - a manager of another building gets the uniform not-found, a viewer an audited 403, and nothing changes."""
    from smplwise.services.tenants import settings_doc as sd

    spec = sd.SCHEMA["committee.app_links"]
    assert (spec.kind, spec.default, spec.who, spec.per_building) == ("bool", True, "mgmt", True)
    b, other = g.ids["building"], g.ids["building_b"]
    shown = {s["key"]: s for s in g.c.get(f"{API}/tenants/committee", params={"building_id": b}).json()["settings"]}
    assert (shown["committee.app_links"]["type"], shown["committee.app_links"]["value"]) == ("bool", True)

    def put(over: dict, headers: dict | None = None):
        rev = g.c.get(f"{API}/tenants/settings").json()["revision"]
        return g.c.put(f"{API}/tenants/settings", json={"revision": rev, "buildings": {b: over}}, headers=headers)

    for bad in ("no", 0, 1, "false"):
        assert put({"committee.app_links": bad}).status_code == 422, bad
    _role(g, "tenants_viewer_only", ["tenants.view"])
    vera = g.bind("vera", "tenants_viewer_only", "building", b)
    ben = g.bind("ben", "tenants_manager", "building", other)
    mara = g.bind("mara", "tenants_manager", "building", b)
    assert put({"committee.app_links": False}, ben).status_code == 404, "another building's manager"
    assert put({"committee.app_links": False}, vera).status_code == 403, "no tenants.configure"
    assert g.rows("SELECT * FROM audit_log WHERE actor_username = 'vera' AND decision = 'denied'"), "the refusal is audited"
    with g.db.connection(mode="read") as conn:
        assert sd.effective(conn, "committee.app_links", b) is True, "nothing changed"
    r = put({"committee.app_links": False}, mara)
    assert r.status_code == 200, r.text
    with g.db.connection(mode="read") as conn:
        assert sd.effective(conn, "committee.app_links", b) is False and sd.effective(conn, "committee.app_links", other) is True
    audit = g.rows("SELECT actor_username, details_json FROM audit_log WHERE action = 'tenants.settings' AND decision = 'allowed' ORDER BY rowid")
    assert audit[-1]["actor_username"] == "mara"
    assert json.loads(audit[-1]["details_json"])["changes"] == {f"buildings.{b}.committee.app_links": {"from": True, "to": False}}


# ================================================================ nothing of a phone number

def test_no_committee_answer_carries_a_phone_number(g):
    eli = _phone(g, PHONE_B, 75)
    iid = _inquiry(g, eli)["id"]
    c = _charge(g)
    _report(g, eli, _my_row(g, eli, c["id"])["id"])
    p, _m = _member_phone(g, capacity="chair")
    answers = [g.get(p, path) for path in ("/api/me", "/api/c/home", "/api/c/inquiries", f"/api/c/inquiries/{iid}", "/api/c/charges",
                                           f"/api/c/charges/{c['id']}/page/0", "/api/c/messages")]
    pre = g.post(p, "/api/c/message/preview", {"title": "בדיקה"})
    answers += [pre, _send(g, p, "בדיקה", pre.json()["token"])]
    keys = {g.phone_key(x) for x in (PHONE_A, PHONE_B, PHONE_C)}
    for r in answers:
        assert r.status_code in (200, 201), r.text
        text = r.text
        for phone in (PHONE_A, PHONE_B, PHONE_C):
            digits = phone.replace("-", "")
            assert phone not in text and digits not in text and digits[1:] not in text, r.url
        assert not any(k in text for k in keys), r.url
        assert '"phone' not in text, r.url


# ================================================================ the import boundary

def test_committee_gate_modules_reach_no_operator_code():
    banned = {"payments", "inquiries", "access", "file", "privacy", "card_units"}
    for name in ("gate_committee.py", "gate_committee_store.py"):
        tree = ast.parse((PKG / "services" / "tenants" / name).read_text(encoding="utf-8"))
        mods: set[str] = set()
        for node in ast.walk(tree):
            if isinstance(node, ast.ImportFrom):
                mods.add(node.module or "")
                mods.update(a.name for a in node.names)
            elif isinstance(node, ast.Import):
                mods.update(a.name for a in node.names)
        assert not mods & banned, (name, mods & banned)
        assert not any(m.startswith(("smplwise.routers", "smplwise.rbac", "smplwise.auth")) or "routers" in m or "rbac" in m for m in mods), name
