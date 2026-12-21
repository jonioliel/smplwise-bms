"""TENANTS-COMMITTEE-ITEMS-PICKED-BUILDING-2760 (docs/changes/TENANTS-COMMITTEE-ITEMS-PICKED-BUILDING-2760.md; security document
docs/security/TENANTS_RESIDENT_GATE.md section 15, "The picked building"): the committee's schedule values in the residents' gate
(`/api/c/items...`) act in the building the phone picked (`X-Gate-Committee`), like every other committee route.

What is pinned here:
* the list, a request for a value, an undo and a withdrawal read the seat in the picked building only, through committee mode's own
  function (gate_committee) - the list carries that building's values and nothing of another building of the same number;
* the powers are that seat's: a member of two buildings who may change schedules in one of them only is the uniform not-found in the
  other on every route, whatever item is named - never the union of the seats;
* an item of another building is the uniform not-found, byte for byte like an item that does not exist, and nothing is recorded;
* a building without a seat (no membership, an ended or suspended one, no approval of the phone there, a made-up id, a malformed id, two
  values) is the uniform not-found whatever the body holds; no header (an older page) is the first seat in the gate's order;
* a request's write-once key names the building: the same request id under another building is `request_reused`, never a replay;
* what is recorded is the picked building's membership and card.

Against the FAKE scheduler world only (tests/committee_items_world.py): no network, no Home Assistant, no device. Every name and number
is invented (the 050-000-0xxx block)."""
from __future__ import annotations

import json

import pytest
from committee_items_world import DANA, OFFICE, SHUTTER, build_world, teardown_world
from tenants_gate_world import API, PHONE_A, PREFIX, crid

DANA_B = "דנה לוי-כהן"  # one person, one number: a card in each building
FAKE = "0123456789abcdef"
HEADER = "x-gate-committee"


@pytest.fixture()
def w(settings, monkeypatch):
    world = build_world(settings, monkeypatch)
    yield world
    teardown_world()


# ---------------------------------------------------------------- the world's steps

def _member(w, building: str, who: str, capacity: str, *, approve: bool = True) -> dict:
    r = w.c.post(f"{API}/tenants/committee/members", json={"building_id": w.g.ids[building], "card_id": w.g.cards[who]["id"], "capacity": capacity})
    assert r.status_code == 201, r.text
    m = r.json()["member"]
    if approve:
        _approve(w, m)
    return m


def _approve(w, member: dict) -> None:
    r = w.c.post(f"{API}/tenants/committee/devices/{w.dana['device_id']}/approve", json={"member_id": member["id"]})
    assert r.status_code == 200, r.text


def _row(w, member_id: str) -> dict:
    return w.g.rows("SELECT * FROM tenant_committee_members WHERE id = ?", member_id)[0]


def _patch(w, member_id: str, **change) -> None:
    r = w.c.patch(f"{API}/tenants/committee/members/{member_id}", json={"revision": _row(w, member_id)["revision"], **change})
    assert r.status_code == 200, r.text


def _end(w, member_id: str) -> None:
    r = w.c.delete(f"{API}/tenants/committee/members/{member_id}", params={"revision": _row(w, member_id)["revision"]})
    assert r.status_code == 200, r.text


def _two(w, *, capacity_b: str = "chair", member_b: bool = True, approve_b: bool = True) -> tuple[dict, dict, dict | None]:
    """Dana's number holds a card in each building. She is the chair of building A (the world's own membership) and `capacity_b` in
    building B; committee mode and immediate schedule changes are on in both; building A exposes the office light's start (08:00),
    building B the shutter's start (07:00). Returns the two items and building B's membership."""
    from smplwise.services.tenants import store
    from smplwise.services.tenants.activity import SYSTEM

    b = w.g.ids["building_b"]
    with w.g.db.connection() as conn:
        w.g.ids["b7"] = store.create_unit(conn, floor_id=w.g.ids["floor_b1"], label="7", actor=SYSTEM)["id"]
    w.g.card("b7", DANA_B, PHONE_A)
    w.g.put_settings(buildings={b: {"committee.app": True, "committee.schedules": "immediate"}})
    mb = _member(w, "building_b", DANA_B, capacity_b, approve=approve_b) if member_b else None
    ia = w.expose()["item"]
    ib = w.expose(SHUTTER, building_id=b, name="תריס חדר הכושר", name_en="Gym shutter", lo=360, hi=480, step=30)["item"]
    w.g.session(w.dana)
    return ia, ib, mb


def _c(w, method: str, path: str, building: str | None, body: dict | None = None):
    headers = {"x-gate-session": w.dana["session"], **({HEADER: building} if building is not None else {})}
    return w.dana["client"].request(method, f"/{PREFIX}{path}", headers=headers, json=(body if body is not None else {}) if method == "POST" else None)


def _shape(r) -> tuple:
    return r.status_code, r.content, sorted((k, v) for k, v in r.headers.items() if k not in ("date", "connection"))


def _uniform(w) -> tuple:
    return _shape(w.dana["client"].get("/no-such-family/at-all"))


def _listed(w, building: str | None) -> list[str]:
    r = _c(w, "GET", "/api/c/items", building)
    assert r.status_code == 200, r.text
    return [i["id"] for i in r.json()["items"]]


def _ask(w, item_id: str, building: str | None, frm: int, to: int, rid: str | None = None):
    return _c(w, "POST", f"/api/c/items/{item_id}/value", building, {"client_request_id": rid or crid(), "from": frm, "to": to})


def _writes(item_id: str) -> list[tuple[str, dict]]:
    return [(f"/api/c/items/{item_id}/value", {"client_request_id": crid(), "from": 480, "to": 450}),
            (f"/api/c/items/{item_id}/undo", {"client_request_id": crid()}),
            (f"/api/c/items/{item_id}/withdraw", {"client_request_id": crid()})]


def _hour_on(w) -> None:
    """The gate's write window is per device and hour, a refused write included: an hour on, with a fresh session, so the answers that
    follow are the seat's and never the limiter's."""
    w.g.clock.advance(3601)
    w.g.session(w.dana)


def _closed(w, building: str | None, why: str, *item_ids: str) -> None:
    """Every route naming `building` is the uniform not-found, whatever item it names and whatever its body holds; nothing is recorded."""
    _hour_on(w)
    uniform = _uniform(w)
    before = _recorded(w)
    r = _c(w, "GET", "/api/c/items", building)
    assert _shape(r) == uniform, (why, "the list", r.status_code, r.text[:200])
    for item_id in (*item_ids, FAKE):
        _hour_on(w)
        for path, body in _writes(item_id):
            for sent in (body, {}, {"client_request_id": "x", "more": 1}):
                r = _c(w, "POST", path, building, sent)
                assert _shape(r) == uniform, (why, path, sent, r.status_code, r.text[:200])
    assert _recorded(w) == before, (why, "nothing is recorded")


def _recorded(w) -> tuple[int, int, int]:
    return tuple(w.g.rows(q)[0]["n"] for q in (  # type: ignore[return-value]
        "SELECT COUNT(*) AS n FROM tenant_committee_changes",
        "SELECT COUNT(*) AS n FROM tenant_activity WHERE action LIKE 'committee.change%' OR action = 'committee.limited'",
        "SELECT COUNT(*) AS n FROM tenant_gate_requests"))


# ================================================================ the list and the writes are the picked building's

def test_the_list_is_the_picked_buildings_values_only(w):
    ia, ib, _mb = _two(w)
    a, b = w.building, w.g.ids["building_b"]
    assert _listed(w, a) == [ia["id"]], "building A's values only"
    assert _listed(w, b) == [ib["id"]], "building B's values only"
    text = _c(w, "GET", "/api/c/items", b).text
    assert ia["id"] not in text and "תאורת הלובי" not in text, "nothing of the other building"
    assert _c(w, "GET", "/api/c/items", a).json() == _c(w, "GET", "/api/c/items", None).json(), "no header: the first seat in the gate's order"


def test_an_item_of_another_building_is_the_same_not_found_as_no_item(w):
    ia, ib, _mb = _two(w)
    a, b = w.building, w.g.ids["building_b"]
    w.settings(**{"committee.schedules": "approval"})
    waiting = _ask(w, ia["id"], a, 480, 450)  # a request of building A that waits: a withdrawal has something to find
    assert waiting.status_code == 202 and waiting.json()["change"]["state"] == "waiting_approval", waiting.text
    applied = _ask(w, ib["id"], b, 420, 450)  # and a change of building B that was made: an undo has something to find
    assert applied.status_code == 202, applied.text
    assert _c(w, "GET", "/api/c/items", b).json()["items"][0]["undo"] is not None
    uniform = _uniform(w)
    before, edits = _recorded(w), len(w.edits())
    for named, foreign in ((b, ia["id"]), (a, ib["id"]), (None, ib["id"])):
        _hour_on(w)
        for item_id in (foreign, FAKE, "not-an-id"):
            for path, body in _writes(item_id):
                r = _c(w, "POST", path, named, body)
                assert _shape(r) == uniform, (named, path, r.status_code, r.text[:200])
    assert _recorded(w) == before and len(w.edits()) == edits, "nothing recorded, nothing sent to a schedule"
    assert w.change_row(waiting.json()["change"]["id"])["state"] == "waiting_approval"
    _hour_on(w)
    # the item's own building still acts on it
    assert _c(w, "POST", f"/api/c/items/{ia['id']}/withdraw", a, {"client_request_id": crid()}).status_code == 200
    assert _c(w, "POST", f"/api/c/items/{ib['id']}/undo", b, {"client_request_id": crid()}).status_code == 202


def test_a_request_is_recorded_as_the_picked_buildings_membership(w):
    ia, ib, mb = _two(w)
    assert mb is not None
    r = _ask(w, ib["id"], w.g.ids["building_b"], 420, 450)
    assert r.status_code == 202, r.text
    row = w.change_row(r.json()["change"]["id"])
    assert (row["item_id"], row["member_id"], row["state"]) == (ib["id"], mb["id"], "applied")
    asked = w.g.rows("SELECT card_id, building_id, detail_json FROM tenant_activity WHERE action = 'committee.change_requested'")
    assert [(x["card_id"], x["building_id"], json.loads(x["detail_json"])["member"]) for x in asked] == [
        (w.g.cards[DANA_B]["id"], w.g.ids["building_b"], mb["id"])]
    assert w.item_row(ia["id"])["value"] == 480 and w.slot(OFFICE, 0)["start"] == "08:00:00", "building A's value stays"


# ================================================================ the powers of the seat in that building, never the union

def test_a_member_of_two_buildings_changes_schedules_only_where_the_seat_may(w):
    """The negative case: the chair of building A is a plain member of building B, where only the chair changes schedules."""
    ia, ib, mb = _two(w, capacity_b="member")
    assert mb is not None
    a, b = w.building, w.g.ids["building_b"]
    me = {x["id"]: x["can"]["schedules"] for x in w.g.get(w.dana, "/api/me").json()["committee"]["buildings"]}
    assert me == {a: True, b: False}, "the phone is told the same per building"
    _closed(w, b, "building B's seat may not change schedules", ib["id"], ia["id"])
    assert w.slot(SHUTTER, 0)["start"] == "07:00:00" and w.edits() == []
    _hour_on(w)
    # naming the building where she may never opens the other one's value
    assert _shape(_ask(w, ib["id"], a, 420, 450)) == _uniform(w)
    assert _listed(w, a) == [ia["id"]]
    assert _ask(w, ia["id"], a, 480, 450).status_code == 202, "her own chair's building still works"
    # building B lets its whole committee change schedules: the same seat opens there at the next request
    w.g.put_settings(buildings={b: {"committee.schedules_by": "committee"}})
    assert _listed(w, b) == [ib["id"]]
    r = _ask(w, ib["id"], b, 420, 450)
    assert r.status_code == 202 and w.change_row(r.json()["change"]["id"])["member_id"] == mb["id"], r.text


def test_the_right_only_in_the_second_building(w):
    """The mirror: a plain member of building A, the chair of building B. The first seat is not widened by the second one."""
    ia, ib, mb = _two(w)
    assert mb is not None
    a, b = w.building, w.g.ids["building_b"]
    _patch(w, w.member["id"], capacity="member")
    _closed(w, a, "building A's seat may not change schedules", ia["id"], ib["id"])
    _closed(w, None, "no header: the first seat, which may not", ia["id"], ib["id"])
    _hour_on(w)
    assert _listed(w, b) == [ib["id"]]
    assert _shape(_ask(w, ia["id"], b, 480, 450)) == _uniform(w)
    r = _ask(w, ib["id"], b, 420, 450)
    assert r.status_code == 202 and w.change_row(r.json()["change"]["id"])["member_id"] == mb["id"], r.text


# ================================================================ a header the seat does not answer

def test_a_building_without_a_seat_is_the_uniform_not_found_whatever_is_sent(w):
    ia, ib, _mb = _two(w, member_b=False)  # Dana has a card in building B, no membership there
    a, b = w.building, w.g.ids["building_b"]
    _closed(w, b, "a building of a card without a membership", ib["id"], ia["id"])
    _closed(w, FAKE, "a made-up building", ia["id"])
    _hour_on(w)
    uniform = _uniform(w)
    for bad in ("", "../x", "a b", "a.b", "a/b", "x" * 65, f"{a},{a}"):
        for r in (_c(w, "GET", "/api/c/items", bad), _ask(w, ia["id"], bad, 480, 450)):
            assert _shape(r) == uniform, ("a malformed building", bad, r.status_code)
    two = [("x-gate-session", w.dana["session"]), (HEADER, a), (HEADER, a)]
    assert _shape(w.dana["client"].get(f"/{PREFIX}/api/c/items", headers=two)) == uniform, "two values name no building, even the same twice"
    assert _listed(w, a) == [ia["id"]], "the member's own building still opens"


@pytest.mark.parametrize("how", ["ended", "suspended", "no approval of this phone", "committee mode off", "schedule changes off"])
def test_a_seat_that_closed_closes_its_values_and_leaves_the_other_buildings(w, how):
    ia, ib, mb = _two(w, approve_b=how != "no approval of this phone")
    assert mb is not None
    a, b = w.building, w.g.ids["building_b"]
    if how != "no approval of this phone":
        assert _listed(w, b) == [ib["id"]]
    if how == "ended":
        _end(w, mb["id"])
    elif how == "suspended":
        _patch(w, mb["id"], state="suspended")
    elif how == "committee mode off":
        w.g.put_settings(buildings={b: {"committee.app": False}})
    elif how == "schedule changes off":
        w.g.put_settings(buildings={b: {"committee.schedules": "off"}})
    _closed(w, b, how, ib["id"], ia["id"])
    assert _listed(w, a) == [ia["id"]], "the other building's seat stays"


# ================================================================ the write-once key names the building (PICKER's review P2)

def test_a_request_id_under_another_building_is_request_reused_never_a_replay(w):
    ia, ib, mb = _two(w)
    assert mb is not None
    a, b = w.building, w.g.ids["building_b"]
    rid = crid()
    first = _ask(w, ib["id"], b, 420, 450, rid)
    assert first.status_code == 202, first.text
    again = _ask(w, ib["id"], b, 420, 450, rid)
    assert again.headers.get("x-idempotent-replay") == "1" and again.json() == first.json(), "the same building replays"
    for named in (a, None):
        r = _ask(w, ib["id"], named, 420, 450, rid)
        assert r.status_code == 409 and r.json()["code"] == "request_reused", (named, r.status_code, r.text[:200])
        assert "x-idempotent-replay" not in r.headers and first.json()["change"]["id"] not in r.text, "nothing of building B's answer"
    _end(w, mb["id"])
    assert _shape(_ask(w, ib["id"], b, 420, 450, rid)) == _uniform(w), "the ended seat replays nothing"
    assert len(w.g.rows("SELECT id FROM tenant_committee_changes")) == 1
    assert ia["id"] != ib["id"]


# ================================================================ one mechanism

def test_every_item_route_reads_the_seat_through_committee_modes_own_function(w, monkeypatch):
    """No second mechanism: the four routes ask gate_committee for the picked building, and the module keeps no seat walk of its own."""
    from smplwise.services.tenants import committee, gate_committee, gate_committee_items

    ia, _ib, _mb = _two(w)
    asked: list[str | None] = []
    real = gate_committee._picked

    def spy(request):
        asked.append(real(request))
        return asked[-1]

    monkeypatch.setattr(gate_committee, "_picked", spy)
    a = w.building
    assert _c(w, "GET", "/api/c/items", a).status_code == 200
    for path, body in _writes(ia["id"]):
        _c(w, "POST", path, a, body)
    assert asked == [a] * 4, "one read of the picked building a request"
    assert not hasattr(gate_committee_items, "_seats") and committee.seat is not None
    assert w.g.cards[DANA]["id"] != w.g.cards[DANA_B]["id"]
