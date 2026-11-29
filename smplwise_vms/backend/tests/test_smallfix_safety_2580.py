"""SMALLFIX-SAFETY-2580 - six small safety fixes for 2.58 (owner answers = the recommendation, 29.11).

1. Cast: a screen's approval withdrawn, or the multimedia module switched off, ends the running casts in the same request (ONE stop),
   not at the janitor's next round (FIX-SA5-2573 Q2).
2. Emergency: a release whose command reached no door (every door UNKNOWN, nothing sent) leaves the incident in effect and raises the
   "release failed" alert, audited; never retried (FIX-SA5-2573 Q3).
3. Emergency: the dead automatic retry of a release is gone - no second release is ever sent on its own (FIX-WA3-2572 Q3).
4. Automations: a floor-scoped schedule grant counts in `automation_ext._require_any` like an installation-wide one (FIX-CD5-2573 Q1).
5. Cast: the view of a cast on a screen whose approval was withdrawn keeps the response contract (FIX-SA5-2573 Q4).
6. Step-up: an action-bound proof passes its own action only - a proof for the alarm disarm never passes a door opening in the same
   request (review DEEP6-2574-R258A R6RA-07).

Each test fails on the train head before this row and passes after it. Nothing reaches WisKey, Home Assistant, a door or a TV: the door
engines are the scripted fakes of fake_doorwin_adapters, the cast bridge is a recorded fake."""
# ruff: noqa: F811
from __future__ import annotations

import datetime as dt
from types import SimpleNamespace

import pytest
from automations_fixture import OMER, autos_app, grant, seed_tree  # noqa: F401 - the shared fixtures
from fake_doorwin_adapters import ProductWorld

from smplwise.errors import ApiError
from smplwise.routers.access import SENSITIVE
from smplwise.services import door_emergency as de
from smplwise.services import door_windows_engine as dwe
from smplwise.services import step_up

API = "/api/v1"
CAST = "/api/v1/multimedia/cast"


# ====================================================================================================== 1 + 5: cast

@pytest.fixture()
def cw(settings, monkeypatch):
    from conftest import bind
    from test_cast_sessions import World

    from smplwise.services import cast_relay as cr

    world = World(settings, monkeypatch)
    world.ready()
    world.allow(world.living, permanent=True)
    bind(world.c, world.settings, "olga", "operator", "installation", "*")  # media.cast at the screen
    yield world
    cr.SERVER.stop()
    cr.INDEX.clear()


def _olga_casts(cw) -> str:
    from conftest import as_user

    r = cw.start(cw.living, headers=as_user("olga"), duration="permanent")
    assert r.status_code == 202, r.text
    return r.json()["session"]["session_id"]


def _stopped_now(cw, sid: str, lost: str) -> None:
    """The cast ended in the request itself: stopped (reason admin), ONE stop to the TV, the switch named in the audit row."""
    with cw.app.state.db.connection(mode="read") as conn:
        row = conn.execute("SELECT stopped_at, stop_reason FROM cast_sessions WHERE session_id = ?", (sid,)).fetchone()
    assert row["stopped_at"] is not None and row["stop_reason"] == "admin", dict(row)
    assert [p["op"] for p in cw.calls] == ["play", "stop"], "ONE stop, never retried"
    stop = [a for a in cw.audit("media.cast.stop") if a["details"]["session_id"] == sid]
    assert len(stop) == 1 and stop[0]["details"]["lost"] == lost


def test_1_withdrawing_a_screens_approval_ends_its_cast_in_the_same_request(cw):
    sid = _olga_casts(cw)
    r = cw.c.put(f"{API}/multimedia/admin/devices/{cw.living}", json={"approved": False})
    assert r.status_code == 200, r.text
    _stopped_now(cw, sid, "not_approved")


def test_1_withdrawing_approval_through_the_approve_route_ends_the_cast_too(cw):
    sid = _olga_casts(cw)
    r = cw.c.post(f"{API}/multimedia/admin/approve", json={"device_keys": [cw.living], "approved": False})
    assert r.status_code == 200, r.text
    _stopped_now(cw, sid, "not_approved")


def test_1_an_approval_given_does_not_end_anything(cw):
    sid = _olga_casts(cw)
    r = cw.c.post(f"{API}/multimedia/admin/approve", json={"device_keys": [cw.living], "approved": True})
    assert r.status_code == 200, r.text
    with cw.app.state.db.connection(mode="read") as conn:
        assert conn.execute("SELECT stopped_at FROM cast_sessions WHERE session_id = ?", (sid,)).fetchone()[0] is None
    assert [p["op"] for p in cw.calls] == ["play"]


def test_1_switching_the_multimedia_module_off_ends_the_casts_in_the_same_request(cw):
    sid = _olga_casts(cw)
    r = cw.c.patch(f"{API}/settings", json={"multimedia.enabled": "false"})
    assert r.status_code == 200, r.text
    _stopped_now(cw, sid, "module_off")


def test_5_the_view_of_a_cast_on_a_withdrawn_screen_keeps_the_contract(cw):
    sid = _olga_casts(cw)
    before = cw.c.get(f"{CAST}/sessions/{sid}").json()
    with cw.app.state.db.connection() as conn:  # behind the routes: the screen is no longer a cast target
        conn.execute("UPDATE media_devices SET approved = 0 WHERE device_key = ?", (cw.living,))
    r = cw.c.get(f"{CAST}/sessions/{sid}")  # SW_WIRE_STRICT=1: a value outside the contract fails the request
    assert r.status_code == 200, r.text
    s = r.json()
    assert isinstance(s["screen_name"], str) and s["screen_name"] == before["screen_name"], s
    assert (s["floor_name"], s["area_name"]) == (before["floor_name"], before["area_name"])
    listed = cw.c.get(f"{CAST}/sessions").json()["sessions"]
    assert [x["session_id"] for x in listed] == [sid] and listed[0]["screen_name"] == before["screen_name"]


# ====================================================================================================== 2 + 3: the door emergency

@pytest.fixture()
def pw(settings, monkeypatch):
    w = ProductWorld(settings, monkeypatch, go_live=True)
    w.emergency_on()
    return w


def _release_calls(pw) -> list[dict]:
    return [c for c in pw.emergency.calls if c["phase"] == "release"]


def test_2_a_release_that_reached_no_door_keeps_the_incident_in_effect_and_alerts(pw, monkeypatch):
    inc = pw.press().json()["incident"]
    assert inc["state"] == "in_effect"
    pw.t[0] += dt.timedelta(seconds=11)
    blocked = [True]
    real_claim = de._claim
    # the dispatch dies before any release is claimed (nothing is sent): the rows stay pending until they age
    monkeypatch.setattr(de, "_claim", lambda db, iid, phase, st, rl: False if (phase == "release" and blocked[0]) else real_claim(db, iid, phase, st, rl))
    r = pw.release(inc["id"])
    assert r.status_code == 200, r.text
    assert _release_calls(pw) == []
    de.age_pending(pw.db, pw.t[0] + dt.timedelta(seconds=de.PENDING_MAX_S + 5))
    row = pw.rows("SELECT state FROM door_emergency_incidents WHERE id = ?", inc["id"])[0]
    assert row["state"] == "in_effect", "nothing was released: the incident is still in effect"
    doors = pw.rows("SELECT state, code, next_at FROM door_emergency_doors WHERE incident_id = ? AND phase = 'release'", inc["id"])
    assert doors and all(d == {"state": "unknown", "code": "not_sent:deadline", "next_at": None} for d in doors), doors
    failed = pw.rows("SELECT decision, reason FROM audit_log WHERE action = 'door.emergency.release_failed'")
    assert failed == [{"decision": "failed", "reason": "not_sent"}], "audited"
    assert pw.rows("SELECT state FROM notifications WHERE source = 'door.emergency.release_failed'"), "the managers' alert"
    assert not pw.rows("SELECT 1 FROM notifications WHERE source = 'door.emergency.released'"), "never 'ended'"
    assert pw.rows("SELECT state FROM notifications WHERE source = 'door.emergency.started'")[0]["state"] != "resolved"
    assert pw.get("/doors/emergency/state").json()["active"]["id"] == inc["id"]
    blocked[0] = False
    for _ in range(5):  # never retried: nothing goes out on its own
        pw.t[0] += dt.timedelta(seconds=11)
        de.retry_tick(pw.db, pw.settings, pw.t[0])
    assert _release_calls(pw) == []
    r = pw.release(inc["id"])  # a person releases again: every door gets ONE release
    assert r.status_code == 200, r.text
    assert len(_release_calls(pw)) == len(doors)
    assert pw.rows("SELECT state FROM door_emergency_incidents WHERE id = ?", inc["id"])[0]["state"] == "released"
    assert pw.rows("SELECT state FROM notifications WHERE source = 'door.emergency.release_failed'")[0]["state"] == "resolved"


def test_2_a_release_with_one_door_answered_unknown_is_still_partial(pw):
    """The rule is narrow: an UNKNOWN answer means a command was sent - the incident ends `released_partial` as before."""
    pw.emergency.release_script = {f"{pw.ENTRY}:1": ["unknown"]}
    inc = pw.press().json()["incident"]
    pw.t[0] += dt.timedelta(seconds=11)
    assert pw.release(inc["id"]).status_code == 200
    assert pw.rows("SELECT state FROM door_emergency_incidents WHERE id = ?", inc["id"])[0]["state"] == "released_partial"
    assert not pw.rows("SELECT 1 FROM audit_log WHERE action = 'door.emergency.release_failed'")


def test_3_no_automatic_second_release_is_ever_sent(pw, monkeypatch):
    monkeypatch.setattr(dwe.WiskeyEmergencyEngine, "open_supported", True)
    assert pw.post("/doors/emergency/attestation", version=de.ATTESTATION_VERSION, accepted=True, confirmed=True).status_code == 200
    assert pw.put("/doors/emergency/settings", changes={"doors.emergency.open_enabled": "on"}, confirmed=True).status_code == 200
    pw.emergency.release_script = {f"{pw.ENTRY}:1": ["unknown", "acknowledged"]}
    inc = pw.press("open").json()["incident"]
    pw.t[0] += dt.timedelta(seconds=11)
    assert pw.release(inc["id"], "open").status_code == 200
    row = pw.rows("SELECT state, next_at FROM door_emergency_doors WHERE incident_id = ? AND station_id = ? AND phase = 'release'", inc["id"], pw.ENTRY)[0]
    assert row == {"state": "unknown", "next_at": None}, "no retry is planned for an UNKNOWN release"
    planned = [r for r in pw.rows("SELECT details_json FROM audit_log WHERE action = 'door.emergency.door_result' AND resource_id LIKE ?", pw.ENTRY + "%")
               if '"phase": "release"' in r["details_json"]]
    assert planned and all('"retry_planned": false' in r["details_json"] for r in planned)
    assert de._retryable({"kind": "open"}, "release") is False and de._retryable({"kind": "lock_secure"}, "release") is False
    # even an incident held in `releasing` with a due row (what the removed retry waited for) gets nothing on its own
    with pw.db.connection() as conn:
        conn.execute("UPDATE door_emergency_incidents SET state = 'releasing' WHERE id = ?", (inc["id"],))
        conn.execute("UPDATE door_emergency_doors SET next_at = ? WHERE incident_id = ? AND station_id = ? AND phase = 'release'",
                     ((pw.t[0] - dt.timedelta(seconds=1)).isoformat().replace("+00:00", "Z"), inc["id"], pw.ENTRY))
    for _ in range(5):
        pw.t[0] += dt.timedelta(seconds=11)
        de.retry_tick(pw.db, pw.settings, pw.t[0])
    assert len([c for c in _release_calls(pw) if c["door"] == f"{pw.ENTRY}:1"]) == 1, "exactly the person's one release"


# ====================================================================================================== 4: schedule grants on a floor

def _perms(perms: list[str]) -> tuple[list[str], list[str]]:
    both = list(dict.fromkeys(perms))
    return [p for p in both if p not in SENSITIVE], [p for p in both if p in SENSITIVE]


def test_4_a_floor_scoped_schedule_grant_reads_the_conflicts(autos_app):
    app, s, c, fake, tr = autos_app
    ids = seed_tree(c)
    r = c.get(f"{API}/automations-ext/conflicts", headers=OMER)
    assert r.status_code == 403, "no right at all: refused (audited)"
    grant(c, "omer", "תזמונים בקומה", *_perms(["schedule.view", "schedule.manage"]), "floor", ids["floor2"])
    r = c.get(f"{API}/automations-ext/conflicts", headers=OMER)
    assert r.status_code == 200, r.text
    r = c.post(f"{API}/automations-ext/conflicts", headers=OMER, json={"source": "automation", "id": None, "draft": {}})
    assert r.status_code == 403, "an automation's conflicts still need automation.manage"


# ====================================================================================================== 6: step-up per action

@pytest.fixture()
def gate(monkeypatch):
    """The gate's own decisions with the session machinery replaced: step-up applies, no window proof, a refusal is an exception."""
    applies: dict[str, str | None] = {}
    monkeypatch.setattr(step_up, "not_applicable", lambda conn, request, principal, action=None: applies.get(action or ""))
    monkeypatch.setattr(step_up, "session_key", lambda request, principal: "remote:sf2580")
    monkeypatch.setattr(step_up, "_satisfied", lambda *a, **k: False)

    def refuse(conn, request, principal, permission, **_k):
        raise ApiError(403, "step_up_required", "x", details={"action": permission})

    monkeypatch.setattr(step_up, "_refuse", refuse)
    request = SimpleNamespace(state=SimpleNamespace(), scope={"type": "http", "method": "POST"})
    principal = SimpleNamespace(user_id="u-sf2580")
    yield SimpleNamespace(request=request, principal=principal, applies=applies)
    step_up.reset_for_tests()


def test_6_an_alarm_code_proof_for_the_disarm_never_opens_a_door_in_the_same_request(gate):
    step_up.mark_action(gate.request, gate.principal, "alarm.disarm", step_up.METHOD_ALARM_PIN)
    step_up.guard(None, gate.request, gate.principal, "alarm.disarm")  # the proof given for it
    step_up.guard(None, gate.request, gate.principal, "alarm.disarm")  # asked again in the same request: still passes
    with pytest.raises(ApiError) as exc:
        step_up.guard(None, gate.request, gate.principal, "door.open")
    assert exc.value.status == 403 and exc.value.code == "step_up_required"


def test_6_no_method_for_one_action_does_not_open_another(gate):
    """A person whose only method is the alarm code is not asked for the door (no method proves it) - and that pass must not let the
    disarm through without the code."""
    gate.applies["door.open"] = "no_method"
    step_up.guard(None, gate.request, gate.principal, "door.open")
    with pytest.raises(ApiError):
        step_up.guard(None, gate.request, gate.principal, "alarm.disarm")


def test_6_a_window_proof_still_covers_the_whole_request(gate, monkeypatch):
    monkeypatch.setattr(step_up, "_satisfied", lambda *a, **k: True)
    step_up.guard(None, gate.request, gate.principal, "alarm.disarm")
    monkeypatch.setattr(step_up, "_satisfied", lambda *a, **k: False)
    step_up.guard(None, gate.request, gate.principal, "door.open")  # the window covers every action, as before
