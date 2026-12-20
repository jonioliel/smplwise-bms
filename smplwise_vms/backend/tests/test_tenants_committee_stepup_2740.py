"""TENANTS-COMMITTEE-STEPUP-2740 (docs/changes/TENANTS-COMMITTEE-STEPUP-2740.md; the option of security review F5 F6 in
docs/changes/TENANTS-COMMITTEE-SCREEN-2740.md): while the administrator has step-up on, the three committee actions that open or widen a
committee seat ask a fresh proof, exactly as the approval of a phone already did - adding a member, resuming a suspended member, and
raising a member's rank (member < treasurer < chair; review of F6, S1: the treasurer approves payments too). With step-up off (the
default since the owner's answer Q2 = b) nothing changes.

Everything here goes through the real gate (services/step_up.py), never a stand-in for it: the operator enrols the authenticator code on
the local channel, `security.step_up_local` is on, and the step-up clock is moved past the 5-minute window so the enrolment's own proof
is stale. Pinned:
* each of the three answers 403 `step_up_required` (action `tenants.committee.manage`, the caller's methods, the verify path), writes
  nothing (no membership row, no change, no activity row) and leaves the audited `auth.step_up.required` row with its route; with
  `committee.app_devices` = `any` a refused add opens no seat (the case review F6 named);
* a current code at `auth/step-up/verify` lets the same request through; one proof covers the window, and after the window the next
  such action asks again;
* what lowers or keeps authority asks nothing: suspending, a step down in rank, the same rank, a change that changes nothing, ending,
  revoking a phone;
* one request that resumes AND promotes asks once;
* a building's manager (scoped `tenants_manager`) is asked the same;
* the cheap refusals come before the gate (review of F6, S2; the phone approval since the re-check, RS1): a card that already has a
  membership, a card of another building, a stale revision, an ended membership, a phone that does not exist and a phone of another
  number answer 404 / 409 without asking, and with a 0-minute window they do not spend the one-request proof; approving a phone that is
  approved already writes nothing and asks nothing;
* every write route of the committee screen is either in the "asks" list or in the "never asks, because ..." list, and each route that
  asks reaches the gate (review of F6, S3: a new route fails until it is put in one);
* step-up off (the default): the three actions ask nothing, also with a code enrolled and the local channel covered.

Every name and number is invented (the 050-000-0xxx block)."""
from __future__ import annotations

import json
import types

import pytest
from tenants_gate_world import API, PHONE_A, PHONE_B, build_gate

from smplwise.db import set_setting
from smplwise.services import second_factor as sf
from smplwise.services import step_up

DANA, ELI = "דנה לוי", "אלי מזרחי"
ACTION = "tenants.committee.manage"
MEMBERS = "/tenants/committee/members"
MEMBER = "/tenants/committee/members/{member_id}"


class StepUpClock:
    """The step-up gate's monotonic clock, moved by the test (as tests/test_mfa_stepup_2490.py does)."""

    def __init__(self, monkeypatch) -> None:
        self.t = step_up._now()
        monkeypatch.setattr(step_up, "_now", lambda: self.t)

    def advance(self, minutes: float) -> None:
        self.t += minutes * 60


@pytest.fixture()
def g(settings, monkeypatch):
    step_up.reset_for_tests()
    world = build_gate(settings, monkeypatch)
    yield world
    step_up.reset_for_tests()


@pytest.fixture()
def clock(monkeypatch):
    import time

    # the middle of a 30 s step: no step boundary can fall inside a test (tests/test_second_factor.py's `arx` fixture does the same)
    frozen = (int(time.time() // sf.PERIOD_S)) * sf.PERIOD_S + 15
    monkeypatch.setattr(sf, "time", types.SimpleNamespace(time=lambda: float(frozen)))
    return StepUpClock(monkeypatch)


# ---------------------------------------------------------------- the step-up world

def _uid(g, headers: dict | None = None) -> str:
    return g.c.get(f"{API}/me", headers=headers).json()["user"]["id"]


def _code(g, user_id: str) -> str:
    with g.db.connection(mode="read") as conn:
        row = conn.execute("SELECT * FROM auth_totp WHERE user_id = ?", (user_id,)).fetchone()
    return sf.hotp(sf._secret_of(g.settings, row), sf.step_of())


def _enrol(g, clock, headers: dict | None = None) -> str:
    """The caller enrols the authenticator code on the local channel; its enrolment proof is then made stale (6 minutes, past the
    5-minute window). Returns the user id."""
    uid = _uid(g, headers)
    r = g.c.post(f"{API}/auth/second-factor/enroll", headers=headers)
    assert r.status_code == 200, r.text
    r = g.c.post(f"{API}/auth/second-factor/confirm", json={"code": _code(g, uid)}, headers=headers)
    assert r.status_code == 200, r.text
    clock.advance(6)
    return uid


def _switch(g, *, step_up_on: bool | None) -> None:
    """The local channel is covered; `security.step_up` on, off, or (None) left at its default."""
    with g.db.connection() as conn:
        set_setting(conn, "security.step_up_local", "on")
        if step_up_on is not None:
            set_setting(conn, "security.step_up", "on" if step_up_on else "off")


def _prove(g, user_id: str, headers: dict | None = None) -> None:
    """A current code at auth/step-up/verify with the refused action, as the shell's dialog sends it (the step used at the enrolment is
    forgotten first: one 30 s step per test)."""
    with g.db.connection() as conn:
        conn.execute("UPDATE auth_totp SET last_step = last_step - 100 WHERE user_id = ?", (user_id,))
    r = g.c.post(f"{API}/auth/step-up/verify", json={"method": "totp", "code": _code(g, user_id), "action": ACTION}, headers=headers)
    assert r.status_code == 200, r.text


def _refused(g, r, method: str, route: str) -> None:
    assert r.status_code == 403, r.text
    body = r.json()
    assert body["code"] == "step_up_required", body
    assert body["details"]["action"] == ACTION and body["details"]["methods"] == ["totp"], body
    assert body["details"]["verify_path"] == "auth/step-up/verify", body
    rows = [json.loads(a["details_json"]) for a in _audit(g, "auth.step_up.required")]
    assert {"permission": ACTION, "method": method, "route": route} in [{k: d.get(k) for k in ("permission", "method", "route")} for d in rows], rows


# ---------------------------------------------------------------- the committee calls

def _add(g, who: str, capacity: str = "member", headers: dict | None = None):
    return g.c.post(f"{API}/tenants/committee/members", json={"building_id": g.ids["building"], "card_id": g.cards[who]["id"], "capacity": capacity},
                    headers=headers)


def _patch(g, member: dict, headers: dict | None = None, **fields):
    return g.c.patch(f"{API}/tenants/committee/members/{member['id']}", json={"revision": member["revision"], **fields}, headers=headers)


def _ok(r, status: int = 200) -> dict:
    assert r.status_code == status, r.text
    return r.json()["member"]


def _row(g, member: dict) -> dict:
    return g.rows("SELECT state, capacity, revision FROM tenant_committee_members WHERE id = ?", member["id"])[0]


def _actions(g) -> list[str]:
    return [a["action"] for a in g.rows("SELECT action FROM tenant_activity WHERE action LIKE 'committee.%' ORDER BY id")]


def _audit(g, action: str) -> list[dict]:
    return g.rows("SELECT action, decision, details_json FROM audit_log WHERE action = ? ORDER BY rowid", action)


def _seat(g, who: str, device_id: str):
    from smplwise.services.tenants import committee

    with g.db.connection(mode="read") as conn:
        return committee.seat(conn, g.cards[who]["id"], device_id)


# ================================================================ the three actions ask a fresh proof while step-up is on

def test_adding_a_member_asks_a_fresh_step_up_and_a_refused_add_opens_no_seat(g, clock):
    """Review F6's case: with `committee.app_devices` = `any` adding a member alone opens a seat - so the add asks the proof."""
    g.put_settings(values={"committee.app_devices": "any"}, buildings={g.ids["building"]: {"committee.app": True}})
    p = g.pair(PHONE_A)
    uid = _enrol(g, clock)
    _switch(g, step_up_on=True)
    r = _add(g, DANA, "chair")
    _refused(g, r, "POST", MEMBERS)
    assert g.rows("SELECT * FROM tenant_committee_members") == [], "nothing written"
    assert "committee.member_added" not in _actions(g)
    assert _seat(g, DANA, p["device_id"]) is None, "a refused add opens no seat"
    _prove(g, uid)
    ok = [json.loads(a["details_json"]) for a in _audit(g, "auth.step_up.ok")]
    assert ok and ok[-1]["action"] == ACTION and ok[-1]["method"] == "totp", ok
    m = _ok(_add(g, DANA, "chair"), 201)
    assert (m["state"], m["capacity"]) == ("active", "chair")
    assert _seat(g, DANA, p["device_id"]) is not None


def test_resuming_a_suspended_member_asks_a_fresh_step_up(g, clock):
    m = _ok(_add(g, ELI), 201)
    s = _ok(_patch(g, m, state="suspended"))
    uid = _enrol(g, clock)
    _switch(g, step_up_on=True)
    r = _patch(g, s, state="active")
    _refused(g, r, "PATCH", MEMBER)
    assert _row(g, s) == {"state": "suspended", "capacity": "member", "revision": s["revision"]}, "nothing changed"
    assert _actions(g).count("committee.member_changed") == 1, "only the suspension's row"
    _prove(g, uid)
    assert _ok(_patch(g, s, state="active"))["state"] == "active"


def test_making_a_member_the_chair_asks_a_fresh_step_up(g, clock):
    m = _ok(_add(g, DANA), 201)
    uid = _enrol(g, clock)
    _switch(g, step_up_on=True)
    r = _patch(g, m, capacity="chair")
    _refused(g, r, "PATCH", MEMBER)
    assert _row(g, m) == {"state": "active", "capacity": "member", "revision": m["revision"]}, "nothing changed"
    # a suspended member made the chair is asked too (the capacity is the authority a later resume would open)
    s = _ok(_patch(g, m, state="suspended"))
    _refused(g, _patch(g, s, capacity="chair"), "PATCH", MEMBER)
    assert _row(g, s)["capacity"] == "member"
    _prove(g, uid)
    assert _ok(_patch(g, s, capacity="chair"))["capacity"] == "chair"


def test_making_a_member_the_treasurer_asks_a_fresh_step_up(g, clock):
    """Review of F6, S1: the treasurer approves payments (`committee.payments` = `chair_treasurer`, the default) - with the schedules off
    (the default) a treasurer may do what a chair may. Every rise in rank asks (member < treasurer < chair), not the word "chair"."""
    from smplwise.routers import tenants_committee as R
    from smplwise.services.tenants import committee

    g.put_settings(buildings={g.ids["building"]: {"committee.app": True}})
    m = _ok(_add(g, DANA), 201)
    p = g.pair(PHONE_A)
    r = g.c.post(f"{API}/tenants/committee/devices/{p['device_id']}/approve", json={"member_id": m["id"]})
    assert r.status_code == 200, r.text
    m = r.json()["member"]
    assert _seat(g, DANA, p["device_id"]).can["payments"] is False
    s = _ok(_patch(g, _ok(_add(g, ELI), 201), state="suspended"))
    uid = _enrol(g, clock)
    _switch(g, step_up_on=True)
    _refused(g, _patch(g, m, capacity="treasurer"), "PATCH", MEMBER)
    assert _row(g, m) == {"state": "active", "capacity": "member", "revision": m["revision"]}, "nothing changed"
    assert _seat(g, DANA, p["device_id"]).can["payments"] is False, "a refused promotion opens no payment approvals"
    # a suspended membership raised to treasurer is asked too (re-check of F6, RS2: the rank a later resume would open)
    _refused(g, _patch(g, s, capacity="treasurer"), "PATCH", MEMBER)
    assert _row(g, s) == {"state": "suspended", "capacity": "member", "revision": s["revision"]}, "nothing changed"
    _prove(g, uid)
    t = _ok(_patch(g, m, capacity="treasurer"))
    assert t["capacity"] == "treasurer" and _seat(g, DANA, p["device_id"]).can["payments"] is True
    # treasurer to chair is a rise too: asked again once the window is over
    clock.advance(6)
    _refused(g, _patch(g, t, capacity="chair"), "PATCH", MEMBER)
    assert list(R.RANK) == list(reversed(committee.CAPACITIES)), "member < treasurer < chair, every capacity ranked"


def test_one_request_that_resumes_and_promotes_asks_once(g, clock):
    m = _ok(_add(g, DANA, "treasurer"), 201)
    s = _ok(_patch(g, m, state="suspended"))
    uid = _enrol(g, clock)
    _switch(g, step_up_on=True)
    before = len(_audit(g, "auth.step_up.required"))
    _refused(g, _patch(g, s, state="active", capacity="chair"), "PATCH", MEMBER)
    assert len(_audit(g, "auth.step_up.required")) == before + 1, "one refusal for the one request"
    _prove(g, uid)
    back = _ok(_patch(g, s, state="active", capacity="chair"))
    assert (back["state"], back["capacity"]) == ("active", "chair")


def test_one_proof_covers_the_window_and_after_it_the_next_action_asks_again(g, clock):
    m = _ok(_add(g, ELI), 201)
    s = _ok(_patch(g, m, state="suspended"))
    uid = _enrol(g, clock)
    _switch(g, step_up_on=True)
    _prove(g, uid)
    back = _ok(_patch(g, s, state="active"))  # within the window: the add, the resume and the promotion pass on one proof
    dana = _ok(_add(g, DANA), 201)
    _ok(_patch(g, dana, capacity="chair"))
    clock.advance(6)  # past the 5-minute window
    _refused(g, _patch(g, back, capacity="chair"), "PATCH", MEMBER)


def test_a_buildings_manager_is_asked_the_same(g, clock):
    h = g.bind("noa", "tenants_manager", "building", g.ids["building"])
    m = _ok(_add(g, DANA, headers=h), 201)
    uid = _enrol(g, clock, headers=h)
    _switch(g, step_up_on=True)
    _refused(g, _add(g, ELI, headers=h), "POST", MEMBERS)
    _refused(g, _patch(g, m, headers=h, capacity="chair"), "PATCH", MEMBER)
    assert len(g.rows("SELECT * FROM tenant_committee_members")) == 1
    _prove(g, uid, headers=h)
    assert _ok(_add(g, ELI, headers=h), 201)["state"] == "active"


# ================================================================ what lowers or keeps authority asks nothing

def test_suspending_a_step_down_a_no_op_ending_and_revoking_ask_nothing(g, clock):
    chair = _ok(_add(g, DANA, "chair"), 201)
    eli = _ok(_add(g, ELI), 201)
    p = g.pair(PHONE_A)
    r = g.c.post(f"{API}/tenants/committee/devices/{p['device_id']}/approve", json={"member_id": chair["id"]})
    assert r.status_code == 200, r.text
    _enrol(g, clock)
    _switch(g, step_up_on=True)
    before = len(_audit(g, "auth.step_up.required"))
    chair = _ok(_patch(g, chair, state="active"))  # already active: a change that changes nothing
    chair = _ok(_patch(g, chair, capacity="chair"))  # already the chair: nothing changes
    eli = _ok(_patch(g, eli, capacity="member"))  # the same rank: nothing changes
    chair = _ok(_patch(g, chair, capacity="treasurer"))  # the chair steps down one rank
    chair = _ok(_patch(g, chair, capacity="member"))  # and down again
    eli = _ok(_patch(g, eli, state="suspended"))
    r = g.c.post(f"{API}/tenants/committee/devices/{p['device_id']}/revoke", json={"member_id": chair["id"]})
    assert r.status_code == 200, r.text
    r = g.c.delete(f"{API}/tenants/committee/members/{eli['id']}", params={"revision": eli["revision"]})
    assert r.status_code == 200, r.text
    assert len(_audit(g, "auth.step_up.required")) == before, "none of these asked"


# ================================================================ the cheap refusals come before the gate (review of F6, S2)

def test_the_cheap_refusals_answer_before_the_gate_and_keep_a_one_request_proof(g, clock):
    """`security.step_up_minutes` = 0: a proof is good for ONE gated request. A card that already has a membership, a card of another
    building, a stale revision and an ended membership are refused (404 / 409) before the gate - nothing is asked, and the proof stays
    for the request that needs it. The same for the approval of a phone (re-check of F6, RS1): a phone that does not exist, a phone of
    another number and an ended membership answer 404 first, and a phone approved already is approved again without a question (it
    writes nothing, as a change that changes nothing). (The caller holds `tenants.committee.manage` on the building already: answering
    first discloses nothing.)"""
    bina = "בינה כץ"
    dana = _ok(_add(g, DANA), 201)
    eli = _ok(_add(g, ELI), 201)
    eli_now = _ok(_patch(g, eli, state="suspended"))
    mine, elis = g.pair(PHONE_A), g.pair(PHONE_B)
    assert _approve(g, dana, mine["device_id"]).status_code == 200  # step-up not on yet
    uid = _enrol(g, clock)
    _switch(g, step_up_on=True)
    with g.db.connection() as conn:
        set_setting(conn, "security.step_up_minutes", "0")

    def cheap_refusals() -> None:
        r = _add(g, DANA)
        assert r.status_code == 409 and r.json()["code"] == "tenants_committee_member_exists", r.text
        assert _add_to_a(g, bina).status_code == 404  # a card of another building
        r = _patch(g, eli, state="active")  # the revision from before the suspension
        assert r.status_code == 409 and r.json()["code"] == "tenants_committee_member_moved", r.text
        assert _approve(g, dana, "no-such-phone").status_code == 404
        assert _approve(g, dana, elis["device_id"]).status_code == 404  # an active phone, of another number
        r = _approve(g, dana, mine["device_id"])  # approved already: twice = once, nothing written
        assert r.status_code == 200 and r.json()["member"]["devices"][0]["committee"] == "approved", r.text

    cheap_refusals()
    assert _audit(g, "auth.step_up.required") == [], "nothing was asked"
    _prove(g, uid)
    cheap_refusals()  # the one-request proof is not spent on a request that was refused anyway
    assert _ok(_patch(g, eli_now, state="active"))["state"] == "active", "the proof served the request that needed it"
    _refused(g, _patch(g, dana, capacity="chair"), "PATCH", MEMBER)  # one proof, one request
    # an ended membership never changes: 409, never a question
    r = g.c.delete(f"{API}/tenants/committee/members/{dana['id']}", params={"revision": dana["revision"]})
    assert r.status_code == 200, r.text
    before = len(_audit(g, "auth.step_up.required"))
    r = _patch(g, r.json()["member"], state="active", capacity="chair")
    assert r.status_code == 409 and r.json()["code"] == "tenants_committee_member_ended", r.text
    assert _approve(g, dana, mine["device_id"]).status_code == 404  # an ended membership approves no phone: 404, never a question
    assert len(_audit(g, "auth.step_up.required")) == before


def _approve(g, member: dict, device_id: str):
    return g.c.post(f"{API}/tenants/committee/devices/{device_id}/approve", json={"member_id": member["id"]})


def _add_to_a(g, who: str):
    """`who`'s card named with building A (the card is of another building)."""
    return g.c.post(f"{API}/tenants/committee/members", json={"building_id": g.ids["building"], "card_id": g.cards[who]["id"], "capacity": "member"})


# ================================================================ every committee write route is listed (review of F6, S3)

ASKS: dict[tuple[str, str], str] = {
    ("POST", "/tenants/committee/members"): "adds a member - with `committee.app_devices` = `any` that alone opens a seat",
    ("PATCH", "/tenants/committee/members/{member_id}"): "a resume or a rise in rank (`_widens`); a suspension, a step down or a no-op asks nothing",
    ("POST", "/tenants/committee/devices/{device_id}/approve"): "approves a phone for committee mode (one approved already asks nothing)",
    # RELEASE-2740-TRAIN (re-check RS3): TENANTS-COMMITTEE-SCHEDULES-2740's write routes (routers/tenants_committee_items.py). Each one
    # below goes through its `_exposer` (`tenants.committee.expose`) or `_approver` (`tenants.committee.approve`), which call the gate;
    # their behaviour tests are in tests/test_tenants_committee_schedules_2740.py (`test_exposing_asks_...`, `test_approving_asks_...`,
    # `test_changing_withdrawing_and_undoing_ask_...`)
    ("POST", "/tenants/committee/items"): "exposes a schedule value to the committee (`_exposer`)",
    ("PATCH", "/tenants/committee/items/{item_id}"): "changes an exposed value's bounds, names or pause (`_exposer`)",
    ("DELETE", "/tenants/committee/items/{item_id}"): "withdraws an exposed value - the row's choice: the same `_exposer` check, so it asks too",
    ("POST", "/tenants/committee/changes/{change_id}/approve"): "approves a committee request, carried out on the approver's rights (`_approver`)",
    ("POST", "/tenants/committee/changes/{change_id}/decline"): "declines a request - the row's choice: the same `_approver` check, so it asks too",
    ("POST", "/tenants/committee/changes/{change_id}/undo"): "a manager reverses an applied change on his own schedule rights (`_approver`)",
}
NEVER_ASKS: dict[tuple[str, str], str] = {
    ("DELETE", "/tenants/committee/members/{member_id}"): "ends a membership (and revokes its phones): only takes authority away",
    ("POST", "/tenants/committee/devices/{device_id}/revoke"): "revokes a phone's approval: only takes authority away",
    # RELEASE-2740-TRAIN (RS3): SCHEDULES' one write route that does not ask
    ("POST", "/tenants/committee/items/preview"): "a dry run of an exposure: checks it and answers the current value, writes nothing "
                                                  "(the exposing itself asks)",
}


def test_every_committee_write_route_asks_or_says_why_not(g):
    """A ratchet: `tenants.committee.manage` is not one of step_up.GATED_PERMISSIONS (suspending, ending and revoking must not ask), so
    the central route-table ratchet (tests/test_mfa_stepup_gates_2490.py) does not see these routes. Every write route under
    `/tenants/committee` is in ASKS (and its code reaches `step_up.guard`) or in NEVER_ASKS with a reason; a new route fails here until
    it is put in one, and an entry that names no route fails too. The ASKS half is a static scan: it proves the route's code holds a
    reachable call of the gate, not that the call runs for the cases that widen - a route put in ASKS needs its own behaviour test (as
    the three of today have, here and in tests/test_tenants_committee_2740.py)."""
    from step_up_route_scan import Scanner, write_routes

    routes = {(m, p): r for m, p, r in write_routes(g.c.app) if p == "/tenants/committee" or p.startswith("/tenants/committee/")}
    assert not set(ASKS) & set(NEVER_ASKS)
    listed = set(ASKS) | set(NEVER_ASKS)
    assert set(routes) == listed, f"not listed: {sorted(set(routes) - listed)}; listed but gone: {sorted(listed - set(routes))}"
    scanner = Scanner({ACTION})
    missing = sorted(f"{m} {p}" for (m, p) in ASKS if not scanner.route_summary(routes[(m, p)]).guards)
    assert not missing, f"these routes must reach step_up.guard: {missing}"


# ================================================================ step-up off (the default): nothing changes

def test_with_step_up_off_by_default_the_three_actions_ask_nothing(g, clock):
    """The default (`security.step_up` never written): a code enrolled, the local channel covered, the enrolment's proof stale - and
    adding, resuming and promoting still ask nothing (owner answer Q2 = b: never a re-confirmation unless he switched it on)."""
    _enrol(g, clock)
    _switch(g, step_up_on=None)
    with g.db.connection(mode="read") as conn:
        assert step_up.enabled(conn) is False
    m = _ok(_add(g, DANA), 201)
    s = _ok(_patch(g, m, state="suspended"))
    back = _ok(_patch(g, s, state="active"))
    assert _ok(_patch(g, back, capacity="chair"))["capacity"] == "chair"
    assert _audit(g, "auth.step_up.required") == []


def test_with_step_up_switched_off_the_three_actions_ask_nothing(g, clock):
    _enrol(g, clock)
    _switch(g, step_up_on=False)
    m = _ok(_add(g, ELI), 201)
    s = _ok(_patch(g, m, state="suspended"))
    assert _ok(_patch(g, s, state="active", capacity="chair"))["capacity"] == "chair"
    assert _audit(g, "auth.step_up.required") == []
