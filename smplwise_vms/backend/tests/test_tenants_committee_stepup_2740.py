"""TENANTS-COMMITTEE-STEPUP-2740 (docs/changes/TENANTS-COMMITTEE-STEPUP-2740.md; the option of security review F5 F6 in
docs/changes/TENANTS-COMMITTEE-SCREEN-2740.md): while the administrator has step-up on, the three committee actions that open or widen a
committee seat ask a fresh proof, exactly as the approval of a phone already did - adding a member, resuming a suspended member, and
making a member the chair. With step-up off (the default since the owner's answer Q2 = b) nothing changes.

Everything here goes through the real gate (services/step_up.py), never a stand-in for it: the operator enrols the authenticator code on
the local channel, `security.step_up_local` is on, and the step-up clock is moved past the 5-minute window so the enrolment's own proof
is stale. Pinned:
* each of the three answers 403 `step_up_required` (action `tenants.committee.manage`, the caller's methods, the verify path), writes
  nothing (no membership row, no change, no activity row) and leaves the audited `auth.step_up.required` row with its route; with
  `committee.app_devices` = `any` a refused add opens no seat (the case review F6 named);
* a current code at `auth/step-up/verify` lets the same request through; one proof covers the window, and after the window the next
  such action asks again;
* what lowers or keeps authority asks nothing: suspending, a capacity other than chair, a change that changes nothing, ending, revoking a
  phone;
* one request that resumes AND promotes asks once;
* a building's manager (scoped `tenants_manager`) is asked the same;
* step-up off (the default): the three actions ask nothing, also with a code enrolled and the local channel covered.

Every name and number is invented (the 050-000-0xxx block)."""
from __future__ import annotations

import json
import types

import pytest
from tenants_gate_world import API, PHONE_A, build_gate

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

def test_suspending_another_capacity_a_no_op_ending_and_revoking_ask_nothing(g, clock):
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
    eli = _ok(_patch(g, eli, capacity="treasurer"))  # a capacity other than chair
    chair = _ok(_patch(g, chair, capacity="member"))  # the chair steps down
    eli = _ok(_patch(g, eli, state="suspended"))
    r = g.c.post(f"{API}/tenants/committee/devices/{p['device_id']}/revoke", json={"member_id": chair["id"]})
    assert r.status_code == 200, r.text
    r = g.c.delete(f"{API}/tenants/committee/members/{eli['id']}", params={"revision": eli["revision"]})
    assert r.status_code == 200, r.text
    assert len(_audit(g, "auth.step_up.required")) == before, "none of these asked"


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
