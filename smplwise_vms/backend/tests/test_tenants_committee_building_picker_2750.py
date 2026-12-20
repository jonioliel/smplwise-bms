"""TENANTS-COMMITTEE-BUILDING-PICKER-2750 (docs/changes/TENANTS-COMMITTEE-BUILDING-PICKER-2750.md; security document
docs/security/TENANTS_RESIDENT_GATE.md section 15, "The picked building"): a phone whose number is a committee member in two or more
buildings picks the building in committee mode, and every committee request names it (`X-Gate-Committee`).

What is pinned here:
* `/api/me` `committee.buildings` lists every building where the phone has a place now - each with its own state, capacity and powers,
  in the gate's order; one building, one entry (the page shows no picker); the top-level keys stay those of a request that names none;
* the seat is read in the picked building only, on every request: its inquiries, its writes (recorded as that building's member), its
  powers; another building's item is the uniform not-found;
* a building without a live membership of the session's cards (a card there without a membership, a made-up id, a malformed id, two
  values) is the uniform not-found on every committee route - byte for byte, like every other "no" of committee mode; never a fallback
  to another building's seat;
* a membership that ends (or is suspended, or the building's committee mode goes off) drops its building at the next request, and the
  other building's seat stays; each building needs its own approval of the phone;
* a request that names no building (an older page) is served as before: the first seat in the gate's order;
* security review P2: a write's request id is kept per building - the same id under another building is `request_reused`, never a
  replay of the other building's answer (also after that membership ended), never an approval request skipped for the second building;
* security review P3: the item routes with a real item of the other building (a demand's rows, a photo), the day's-cap row of the
  picked building's member, and the inner app never seeing the header.

Every name and number is invented (the 050-000-0xxx block)."""
from __future__ import annotations

import io
import json

import pytest
from PIL import Image
from tenants_gate_world import API, PHONE_A, PHONE_B, PHONE_C, PREFIX, build_gate, crid, net

DANA, DANA_B = "דנה לוי", "דנה לוי-כהן"  # one person, one number: a card in each building
FAKE = "0123456789abcdef"
HEADER = "x-gate-committee"


@pytest.fixture()
def g(settings, monkeypatch):
    return build_gate(settings, monkeypatch)


# ---------------------------------------------------------------- the world's steps

def _unit(g, key: str, floor: str, label: str) -> None:
    from smplwise.services.tenants import store
    from smplwise.services.tenants.activity import SYSTEM

    with g.db.connection() as conn:
        g.ids[key] = store.create_unit(conn, floor_id=g.ids[floor], label=label, actor=SYSTEM)["id"]


def _add(g, who: str, capacity: str, building: str) -> dict:
    r = g.c.post(f"{API}/tenants/committee/members", json={"building_id": g.ids[building], "card_id": g.cards[who]["id"], "capacity": capacity})
    assert r.status_code == 201, r.text
    return r.json()["member"]


def _device(g, member: dict, device_id: str, verb: str = "approve") -> dict:
    r = g.c.post(f"{API}/tenants/committee/devices/{device_id}/{verb}", json={"member_id": member["id"]})
    assert r.status_code == 200, r.text
    return r.json()["member"]


def _app(g, on: bool, building: str) -> None:
    g.put_settings(buildings={g.ids[building]: {"committee.app": on}})


def _phone(g, phone: str, peer: int, building: str = "building") -> dict:
    p = g.pair(phone, client=g.public(net(peer)), building=building)
    g.session(p)
    return p


def _two(g, *, member_b: bool = True, approve_b: bool = True, capacity_b: str = "member") -> tuple[dict, dict, dict | None]:
    """Dana's number holds a card in each building (A-5 and B-7) and - unless told otherwise - a membership in each (chair in A, member
    in B), committee mode on in both, one phone approved for both."""
    _unit(g, "b7", "floor_b1", "7")
    g.card("b7", DANA_B, PHONE_A)
    _app(g, True, "building")
    _app(g, True, "building_b")
    ma = _add(g, DANA, "chair", "building")
    mb = _add(g, DANA_B, capacity_b, "building_b") if member_b else None
    p = _phone(g, PHONE_A, 60)
    ma = _device(g, ma, p["device_id"])
    if mb is not None and approve_b:
        mb = _device(g, mb, p["device_id"])
    return p, ma, mb


def _c(g, p: dict, method: str, path: str, building: str | None, body: dict | None = None):
    headers = {"x-gate-session": p["session"], **({HEADER: building} if building is not None else {})}
    return p["client"].request(method, f"/{PREFIX}{path}", headers=headers, json=(body if body is not None else {}) if method == "POST" else None)


def _uniform(p: dict) -> tuple:
    return _shape(p["client"].get("/no-such-family/at-all"))


def _shape(r) -> tuple:
    return r.status_code, r.content, sorted((k, v) for k, v in r.headers.items() if k not in ("date", "connection"))


def _inquiry(g, p: dict, subject: str) -> dict:
    r = g.post(p, "/api/inquiries", {"client_request_id": crid(), "to": "committee", "subject": subject, "text": "יש מים ליד המעלית"})
    assert r.status_code == 201, r.text
    return r.json()["inquiry"]


def _routes(iid: str = FAKE) -> list[tuple[str, str]]:
    """Every committee route (the 13 of the seat and the phone's request)."""
    return [("GET", "/api/c/home"), ("GET", "/api/c/inquiries"), ("GET", "/api/c/inquiries/page/1"), ("GET", f"/api/c/inquiries/{iid}"),
            ("POST", f"/api/c/inquiries/{iid}/reply"), ("POST", f"/api/c/inquiries/{iid}/close"), ("GET", f"/api/c/inquiries/{iid}/photos/{FAKE}"),
            ("GET", "/api/c/charges"), ("GET", f"/api/c/charges/{FAKE}/page/0"), ("POST", f"/api/c/charges/rows/{FAKE}"),
            ("POST", "/api/c/message/preview"), ("POST", "/api/c/message"), ("GET", "/api/c/messages"), ("POST", "/api/c/device")]


def _sweep(g, p: dict, building: str, why: str, iid: str = FAKE) -> None:
    # a sweep writes many times from one phone: an hour on (the gate's write window is per device and hour) and a fresh session, so the
    # answers below are the seat's and never the limiter's
    g.clock.advance(3601)
    g.session(p)
    uniform = _uniform(p)
    for method, path in _routes(iid):
        for body in ({}, {"client_request_id": crid(), "revision": 1, "text": "x", "title": "x", "action": "reset", "token": "t", "confirm": True}):
            if method == "GET" and body:
                continue
            r = _c(g, p, method, path, building, body)
            assert _shape(r) == uniform, (why, method, path, r.status_code, r.text[:200])


def _buildings(g, p: dict) -> list[tuple[str, str]]:
    return [(b["id"], b["state"]) for b in g.get(p, "/api/me").json()["committee"]["buildings"]]


def _member_row(g, member_id: str) -> dict:
    return g.rows("SELECT * FROM tenant_committee_members WHERE id = ?", member_id)[0]


def _end(g, member: dict) -> None:
    r = g.c.delete(f"{API}/tenants/committee/members/{member['id']}", params={"revision": _member_row(g, member["id"])["revision"]})
    assert r.status_code == 200, r.text


def _photo(p: dict) -> str:
    """A resident's photo through the gate's own image intake (the residents' inquiry form); its id."""
    buf = io.BytesIO()
    Image.new("RGB", (320, 240), (90, 140, 200)).save(buf, "JPEG", quality=85)
    r = p["client"].post(f"/{PREFIX}/api/inquiries/photo", files={"file": ("a.jpg", buf.getvalue(), "image/jpeg")},
                         data={"client_request_id": crid()}, headers={"x-gate-session": p["session"]})
    assert r.status_code == 201, r.text
    return r.json()["photo"]["id"]


def _charge_b(g, bina: dict) -> tuple[dict, dict]:
    """A demand of building B and Bina's row of it, reported as paid."""
    body = {"building_id": g.ids["building_b"], "title": "ועד מגדל", "amount_minor": 1000, "currency": "ILS", "due_date": "2027-03-10",
            "recurrence": "once", "payee": "הוועד"}
    r = g.c.post(f"{API}/tenants/charges", json=body)
    assert r.status_code == 201, r.text
    charge = r.json()["charge"]
    rows = g.get(bina, "/api/charges").json()["charges"]
    row = next(x for x in rows if g.rows("SELECT charge_id FROM tenant_charge_units WHERE id = ?", x["id"])[0]["charge_id"] == charge["id"])
    r = g.post(bina, f"/api/charges/{row['id']}/report", {"client_request_id": crid(), "means": "transfer"})
    assert r.status_code == 200, r.text
    return charge, row


def _token(g, p: dict, building: str, title: str) -> str:
    pre = _c(g, p, "POST", "/api/c/message/preview", building, {"title": title, "body": ""})
    assert pre.status_code == 200, pre.text
    return pre.json()["token"]


def _send(g, p: dict, building: str, title: str, token: str, rid: str | None = None):
    return _c(g, p, "POST", "/api/c/message", building, {"client_request_id": rid or crid(), "title": title, "body": "", "token": token,
                                                         "confirm": True})


# ================================================================ /api/me

def test_me_lists_each_building_with_a_place_in_the_gates_order(g):
    from smplwise.wire.tenants_resident import ResidentMe

    p, _ma, _mb = _two(g)
    a, b = g.ids["building"], g.ids["building_b"]
    me = g.get(p, "/api/me").json()
    ResidentMe.model_validate(me)
    c = me["committee"]
    assert [(x["id"], x["name"], x["state"], x["capacity"]) for x in c["buildings"]] == [(a, "מבנה א", "on", "chair"),
                                                                                       (b, "מגדל הדקל", "on", "member")]
    assert all(set(x) == {"id", "name", "state", "capacity", "can"} for x in c["buildings"]), "a building, its name and the place there"
    assert c["buildings"][0]["can"]["payments"] is True and c["buildings"][1]["can"]["payments"] is False, "each building's own powers"
    assert (c["state"], c["capacity"], c["can"]) == ("on", "chair", c["buildings"][0]["can"]), "the top level: a request that names none"
    text = json.dumps(me["committee"])
    digits = PHONE_A.replace("-", "")
    assert all(n not in text for n in (PHONE_A, digits, "972" + digits[1:])), "no phone number"


def test_one_building_is_one_entry(g):
    p, _ma, _mb = _two(g, member_b=False)  # a card in building B, no membership there
    assert _buildings(g, p) == [(g.ids["building"], "on")], "one building: one entry - the page shows no picker"


# ================================================================ the picked building on every request

def test_the_picked_building_is_the_seat_of_every_request(g):
    p, ma, mb = _two(g)
    assert mb is not None
    a, b = g.ids["building"], g.ids["building_b"]
    eli = _phone(g, PHONE_B, 61)
    bina = _phone(g, PHONE_C, 62, "building_b")
    qa, qb = _inquiry(g, eli, "נזילה בבניין א"), _inquiry(g, bina, "המעלית בבניין ב")
    uniform = _uniform(p)

    home_a, home_b = _c(g, p, "GET", "/api/c/home", a).json(), _c(g, p, "GET", "/api/c/home", b).json()
    assert (home_a["building"], home_a["capacity"], home_a["payments"] is not None) == ("מבנה א", "chair", True)
    assert (home_b["building"], home_b["capacity"], home_b["payments"]) == ("מגדל הדקל", "member", None), "the picked building's powers"
    assert [i["id"] for i in _c(g, p, "GET", "/api/c/inquiries", a).json()["items"]] == [qa["id"]]
    assert [i["id"] for i in _c(g, p, "GET", "/api/c/inquiries", b).json()["items"]] == [qb["id"]]
    assert _shape(_c(g, p, "GET", f"/api/c/inquiries/{qb['id']}", a)) == uniform, "another building's inquiry is not in this seat"
    assert _shape(_c(g, p, "GET", f"/api/c/inquiries/{qa['id']}", b)) == uniform
    assert _shape(_c(g, p, "GET", "/api/c/charges", b)) == uniform, "no payments power in building B"
    assert _c(g, p, "GET", "/api/c/charges", a).status_code == 200

    conv = _c(g, p, "GET", f"/api/c/inquiries/{qb['id']}", b).json()
    rev = conv["inquiry"]["revision"]
    body = {"client_request_id": crid(), "text": "נטפל בזה מחר", "revision": rev}
    assert _shape(_c(g, p, "POST", f"/api/c/inquiries/{qb['id']}/reply", a, body)) == uniform, "a write naming the other building"
    r = _c(g, p, "POST", f"/api/c/inquiries/{qb['id']}/reply", b, {**body, "client_request_id": crid()})
    assert r.status_code == 200, r.text
    row = g.rows("SELECT opened_by FROM tenant_inquiries WHERE id = ?", qb["id"])[0]
    assert row["opened_by"] == f"member:{mb['id']}", "the building's own membership acted"
    stored = g.rows("SELECT author_ref FROM tenant_inquiry_messages WHERE inquiry_id = ? AND author_kind != 'resident'", qb["id"])
    assert [s["author_ref"] for s in stored] == [f"member:{mb['id']}"]
    acts = g.rows("SELECT building_id, detail_json FROM tenant_activity WHERE action = 'inquiry.replied' AND actor_ref = ?", p["device_id"])
    assert [(x["building_id"], json.loads(x["detail_json"])["member"]) for x in acts] == [(b, mb["id"])]
    assert g.rows("SELECT state FROM tenant_inquiries WHERE id = ?", qa["id"])[0]["state"] == "new", "building A's inquiry untouched"
    assert ma["id"] != mb["id"]


def test_a_building_without_a_membership_is_the_uniform_not_found(g):
    p, _ma, _mb = _two(g, member_b=False)  # Dana has a card in building B but no membership there
    a, b = g.ids["building"], g.ids["building_b"]
    bina = _phone(g, PHONE_C, 62, "building_b")
    qb = _inquiry(g, bina, "המעלית בבניין ב")
    _sweep(g, p, b, "a building of a card without a membership", qb["id"])
    _sweep(g, p, FAKE, "a made-up building")
    uniform = _uniform(p)
    for bad in ("", "../x", "a b", "a.b", "a/b", "x" * 65, f"{a},{a}"):
        r = _c(g, p, "GET", "/api/c/home", bad)
        assert _shape(r) == uniform, ("a malformed building", bad, r.status_code)
    two = [("x-gate-session", p["session"]), (HEADER, a), (HEADER, a)]
    assert _shape(p["client"].get(f"/{PREFIX}/api/c/home", headers=two)) == uniform, "two values name no building, even the same twice"
    assert _c(g, p, "GET", "/api/c/home", a).status_code == 200, "the member's own building still opens"
    eli = _phone(g, PHONE_B, 63)
    assert _shape(_c(g, eli, "GET", "/api/c/home", a)) == _uniform(eli), "a resident who is not a member, naming a member's building"


def test_a_request_that_names_no_building_is_the_first_seat_as_before(g):
    p, ma, _mb = _two(g)
    a, b = g.ids["building"], g.ids["building_b"]
    assert g.get(p, "/api/c/home").json() == _c(g, p, "GET", "/api/c/home", a).json(), "no header: the first seat in the gate's order"
    _device(g, ma, p["device_id"], "revoke")  # building A waits for an approval again: the first OPEN seat is building B's
    assert g.get(p, "/api/c/home").json()["building"] == "מגדל הדקל"
    assert _buildings(g, p) == [(a, "ask"), (b, "on")]
    assert g.get(p, "/api/me").json()["committee"]["state"] == "on", "the top level: the place a request without a building gets"


# ================================================================ a membership that ends, per building

@pytest.mark.parametrize("how", ["ended", "suspended", "committee mode off"])
def test_a_membership_that_ends_drops_its_building_at_the_next_request(g, how):
    p, _ma, mb = _two(g)
    assert mb is not None
    a, b = g.ids["building"], g.ids["building_b"]
    assert _c(g, p, "GET", "/api/c/home", b).status_code == 200
    if how == "ended":
        r = g.c.delete(f"{API}/tenants/committee/members/{mb['id']}", params={"revision": _member_row(g, mb["id"])["revision"]})
        assert r.status_code == 200, r.text
    elif how == "suspended":
        r = g.c.patch(f"{API}/tenants/committee/members/{mb['id']}", json={"revision": _member_row(g, mb["id"])["revision"], "state": "suspended"})
        assert r.status_code == 200, r.text
    else:
        _app(g, False, "building_b")
    _sweep(g, p, b, how)
    assert _buildings(g, p) == [(a, "on")], "the building is gone from the list at the next request"
    assert _c(g, p, "GET", "/api/c/home", a).status_code == 200, "the other building's seat stays"


def test_each_building_needs_its_own_approval_of_the_phone(g):
    p, ma, mb = _two(g, approve_b=False)
    assert mb is not None
    a, b = g.ids["building"], g.ids["building_b"]
    assert _buildings(g, p) == [(a, "on"), (b, "ask")]
    assert _shape(_c(g, p, "GET", "/api/c/home", b)) == _uniform(p), "asking is not a seat"
    r = _c(g, p, "POST", "/api/c/device", b, {"client_request_id": crid()})
    assert r.status_code == 200 and r.json() == {"state": "pending"}, r.text
    rows = g.rows("SELECT member_id, state FROM tenant_committee_devices WHERE device_id = ?", p["device_id"])
    assert {(x["member_id"], x["state"]) for x in rows} == {(ma["id"], "approved"), (mb["id"], "pending")}, "the request is building B's"
    assert _buildings(g, p) == [(a, "on"), (b, "pending")]
    asked = g.rows("SELECT building_id, detail_json FROM tenant_activity WHERE action = 'committee.device_asked'")
    assert [(x["building_id"], json.loads(x["detail_json"])["member"]) for x in asked] == [(b, mb["id"])]
    _device(g, mb, p["device_id"])
    assert _c(g, p, "GET", "/api/c/home", b).status_code == 200
    assert _buildings(g, p) == [(a, "on"), (b, "on")]


# ================================================================ security review P2: the write-once key names the building

def test_a_replay_names_its_building_another_building_is_request_reused(g):
    """Measured by the review (`replay_of_a_reply_after_the_membership_ended`): an answer, a decision and a message sent in building B
    with request ids X, Y, Z; the membership in B ends. The same requests naming B are the uniform not-found; naming A - or none, the
    first seat - they are `request_reused`, never a replay of building B's stored answer."""
    p, _ma, mb = _two(g, capacity_b="treasurer")
    assert mb is not None
    a, b = g.ids["building"], g.ids["building_b"]
    bina = _phone(g, PHONE_C, 62, "building_b")
    qb = _inquiry(g, bina, "המעלית בבניין ב")
    _charge, row = _charge_b(g, bina)
    rev = _c(g, p, "GET", f"/api/c/inquiries/{qb['id']}", b).json()["inquiry"]["revision"]
    reply = (f"/api/c/inquiries/{qb['id']}/reply", {"client_request_id": crid(), "text": "נטפל בזה מחר", "revision": rev})
    rrev = next(x for x in _c(g, p, "GET", f"/api/c/charges/{_charge['id']}/page/0", b).json()["rows"] if x["id"] == row["id"])["revision"]
    decide = (f"/api/c/charges/rows/{row['id']}", {"client_request_id": crid(), "action": "approve", "revision": rrev, "means": "transfer",
                                                   "reference": "קבלה 7"})
    message = ("/api/c/message", {"client_request_id": crid(), "title": "אסיפה", "body": "", "token": _token(g, p, b, "אסיפה"), "confirm": True})
    first = {}
    for path, body in (reply, decide, message):
        r = _c(g, p, "POST", path, b, body)
        assert r.status_code in (200, 201), (path, r.text)
        first[path] = r
        again = _c(g, p, "POST", path, b, body)
        assert again.headers.get("x-idempotent-replay") == "1" and again.json() == r.json(), ("the same building replays", path)
    _end(g, mb)
    uniform = _uniform(p)
    for path, body in (reply, decide, message):
        assert _shape(_c(g, p, "POST", path, b, body)) == uniform, ("the ended building", path)
        for named in (a, None):
            r = _c(g, p, "POST", path, named, body)
            assert r.status_code == 409 and r.json()["code"] == "request_reused", ("another building", path, named, r.status_code, r.text[:200])
            assert "x-idempotent-replay" not in r.headers
            assert "המעלית" not in r.text and "אסיפה" not in r.text and row["id"] not in r.text, "nothing of building B's answer"


def test_the_same_request_id_under_another_building_is_not_a_replay(g):
    """Measured by the review (`replay_across_buildings`): both buildings wait for an approval of the phone; the request for building
    A with id X, then for building B with the same id, is `request_reused` - never A's answer replayed, never B's request skipped."""
    p, ma, mb = _two(g, approve_b=False)
    assert mb is not None
    a, b = g.ids["building"], g.ids["building_b"]
    _device(g, ma, p["device_id"], "revoke")
    assert _buildings(g, p) == [(a, "ask"), (b, "ask")]
    rid = crid()
    r = _c(g, p, "POST", "/api/c/device", a, {"client_request_id": rid})
    assert r.status_code == 200 and r.json() == {"state": "pending"}, r.text
    r = _c(g, p, "POST", "/api/c/device", b, {"client_request_id": rid})
    assert r.status_code == 409 and r.json()["code"] == "request_reused", r.text
    rows = g.rows("SELECT member_id, state FROM tenant_committee_devices WHERE device_id = ? AND state != 'revoked'", p["device_id"])
    assert {(x["member_id"], x["state"]) for x in rows} == {(ma["id"], "pending")}, "no request was written for building B"
    r = _c(g, p, "POST", "/api/c/device", b, {"client_request_id": crid()})
    assert r.status_code == 200 and r.json() == {"state": "pending"}, r.text
    assert _buildings(g, p) == [(a, "pending"), (b, "pending")]


# ================================================================ security review P3: an item of the other building, the cap row, the header

def test_a_demands_rows_and_a_decision_are_the_picked_buildings(g):
    """Review mutation R9 (the rows of a demand read the first seat): a real demand of building B, read and decided naming B, is the
    uniform not-found naming A or none."""
    p, _ma, mb = _two(g, capacity_b="treasurer")
    assert mb is not None
    a, b = g.ids["building"], g.ids["building_b"]
    bina = _phone(g, PHONE_C, 62, "building_b")
    charge, row = _charge_b(g, bina)
    uniform = _uniform(p)
    page = _c(g, p, "GET", f"/api/c/charges/{charge['id']}/page/0", b)
    assert page.status_code == 200 and row["id"] in [x["id"] for x in page.json()["rows"]], page.text
    assert charge["id"] in _c(g, p, "GET", "/api/c/charges", b).text
    assert charge["id"] not in _c(g, p, "GET", "/api/c/charges", a).text
    for named in (a, None):
        assert _shape(_c(g, p, "GET", f"/api/c/charges/{charge['id']}/page/0", named)) == uniform, ("rows naming", named)
    rev = next(x for x in page.json()["rows"] if x["id"] == row["id"])["revision"]
    body = {"action": "approve", "revision": rev, "means": "transfer", "reference": "קבלה 7"}
    for named in (a, None):
        r = _c(g, p, "POST", f"/api/c/charges/rows/{row['id']}", named, {**body, "client_request_id": crid()})
        assert _shape(r) == uniform, ("a decision naming", named)
    r = _c(g, p, "POST", f"/api/c/charges/rows/{row['id']}", b, {**body, "client_request_id": crid()})
    assert r.status_code == 200 and r.json()["row"]["state"] == "paid", r.text
    assert g.rows("SELECT decided_by FROM tenant_charge_units WHERE id = ?", row["id"])[0]["decided_by"] == f"member:{mb['id']}"


def test_a_photo_is_read_in_the_picked_building_only(g):
    """Review mutation R6 (the photo route reads the first seat): a real photo of building B's committee inquiry, naming B, is its
    bytes; naming A or none it is the uniform not-found."""
    p, _ma, _mb = _two(g)
    a, b = g.ids["building"], g.ids["building_b"]
    bina = _phone(g, PHONE_C, 62, "building_b")
    r = g.post(bina, "/api/inquiries", {"client_request_id": crid(), "to": "committee", "subject": "דלת הכניסה", "text": "לא ננעלת",
                                        "photo_id": _photo(bina)})
    assert r.status_code == 201, r.text
    qb = r.json()["inquiry"]
    ph = g.get(bina, f"/api/inquiries/{qb['id']}").json()["messages"][0]["photo"]["id"]
    got = _c(g, p, "GET", f"/api/c/inquiries/{qb['id']}/photos/{ph}", b)
    assert got.status_code == 200 and got.headers["content-type"] == "image/jpeg", got.text[:200]
    uniform = _uniform(p)
    for named in (a, None):
        assert _shape(_c(g, p, "GET", f"/api/c/inquiries/{qb['id']}/photos/{ph}", named)) == uniform, ("naming", named)


def test_the_days_cap_row_is_the_picked_buildings_member(g):
    """Review mutation C4 (`_note_limited` reads the first seat): over building B's daily cap, the one `committee.limited` row names
    building B, Dana's card there and her membership there - never building A's."""
    p, ma, mb = _two(g)
    assert mb is not None
    b = g.ids["building_b"]
    _phone(g, PHONE_C, 62, "building_b")
    tokens = [(title, _token(g, p, b, title)) for title in ("אסיפה", "ניקיון", "גינון")]  # previews while the day still has room
    for title, token in tokens[:2]:
        r = _send(g, p, b, title, token)
        assert r.status_code == 201, r.text
    over = _send(g, p, b, *tokens[2])
    assert over.status_code == 409 and over.json()["code"] == "message_limit", over.text
    rows = g.rows("SELECT card_id, building_id, detail_json FROM tenant_activity WHERE action = 'committee.limited'")
    assert [(x["card_id"], x["building_id"], json.loads(x["detail_json"])["member"]) for x in rows] == [(g.cards[DANA_B]["id"], b, mb["id"])]
    assert ma["id"] != mb["id"]


def test_the_inner_app_never_sees_the_header(g, monkeypatch):
    """Review mutation E3 (the edge passes `x-gate-committee` on): the committee route reads the picked building from the edge's own
    context; the request the inner app gets carries neither that header nor the session header."""
    from smplwise.services.tenants import gate_committee

    p, _ma, _mb = _two(g)
    seen: list[set[str]] = []
    real = gate_committee._picked

    def spy(request):
        seen.append({k.lower() for k in request.headers.keys()})
        return real(request)

    monkeypatch.setattr(gate_committee, "_picked", spy)
    r = _c(g, p, "GET", "/api/c/home", g.ids["building_b"])
    assert r.status_code == 200 and r.json()["building"] == "מגדל הדקל", r.text
    assert seen, "the committee route read the picked building"
    for headers in seen:
        assert HEADER not in headers and "x-gate-session" not in headers, headers
