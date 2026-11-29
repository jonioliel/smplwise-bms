"""SCHED-NESTED-2580 (docs/changes/SCHED-NESTED-2580.md): a schedule's "run now" of a slot that runs a script or a scene is judged for what that
item reaches, exactly as running the script directly (FIX-AUTOMATION2-2570, services/automation_scope.run_closure / closure_reasons) and as
the device route's `scene.turn_on` (CD2-02 / VD2-01): the manual grant of every sensitive step a called scene / script reaches (403
`grant_required`), a scene's members known only by its member list, the fail-closed rule for a call whose content cannot be read (403
`forbidden`, `details.reason = "scene_members_unknown"`), the confirmation, and the step-up of a disarm / an unlock (itself or nested).
Refusals are audited (`schedule.run` denied, naming what the calls reach) and nothing reaches the bridge. Fakes only (tests/fake_scheduler.py)."""
from __future__ import annotations

import json
from typing import Any

import pytest

import fake_scheduler
from schedules_fixture import sched_app  # noqa: F401
from schedules_fixture import act, draft_of, rid, slot
from schedules_fixture import grant as _raw_grant
from smplwise.errors import ApiError
from smplwise.routers.access import SENSITIVE as _SENSITIVE
from smplwise.services import ha_bridge, ha_client, ha_sync, step_up

API = "/api/v1"
NOA = {"X-SW-Dev-User": "noa"}
PANEL = "alarm_control_panel.shed_panel"
LOCK = "lock.front_door"

EXTRA: dict[str, tuple[str, str | None, str, dict[str, Any]]] = {
    "script.lobby_night": ("Lobby night", "sch_living", "off", {}),
    "script.calls_ghost": ("Calls a ghost", "sch_living", "off", {}),
    "script.plain_lights": ("Plain lights", "sch_living", "off", {}),
    "script.via_unlocker": ("Via unlocker", "sch_living", "off", {}),
    "script.unlocker": ("Unlocker", "sch_living", "off", {}),
    "scene.lobby_night": ("Lobby night scene", "sch_living", "2026-09-30T09:00:00+00:00", {"id": "1790000000901", "entity_id": ["light.office", PANEL]}),
    "scene.door_members": ("Door members", "sch_living", "2026-09-30T09:00:00+00:00", {"entity_id": [LOCK]}),
}

SCRIPTS = {
    "script.lobby_night": {"alias": "Lobby night", "sequence": [{"action": "scene.turn_on", "target": {"entity_id": "scene.lobby_night"}}]},
    "script.calls_ghost": {"alias": "Calls a ghost", "sequence": [{"action": "script.turn_on", "target": {"entity_id": "script.ghost"}}]},
    "script.plain_lights": {"alias": "Plain lights", "sequence": [{"action": "light.turn_on", "target": {"entity_id": "light.office"}}]},
    "script.via_unlocker": {"alias": "Via unlocker", "sequence": [{"action": "script.turn_on", "target": {"entity_id": "script.unlocker"}}]},
    "script.unlocker": {"alias": "Unlocker", "sequence": [{"action": "lock.unlock", "target": {"entity_id": LOCK}}]},
}
SCENE_CFG = {"id": "1790000000901", "name": "Lobby night scene", "entities": {"light.office": "on", PANEL: "disarmed"}}


def grant(c, user, name, permissions):
    both = list(dict.fromkeys(permissions))
    return _raw_grant(c, user, name, [p for p in both if p not in _SENSITIVE], [p for p in both if p in _SENSITIVE], "installation", "*")


def _seed(app, fake) -> None:
    states, reg = [], []
    for eid, (name, area, st, attrs) in EXTRA.items():
        state = {"entity_id": eid, "state": st, "attributes": {"friendly_name": name, **attrs}, "last_changed": "2026-09-30T10:00:00+00:00", "last_updated": "2026-09-30T10:00:00+00:00"}
        states.append(state)
        fake.world[eid] = state
        reg.append({"id": f"reg-{eid}", "entity_id": eid, "unique_id": f"u-{eid}", "platform": "generic", "config_entry_id": "ce-generic", "device_id": None, "area_id": area,
                    "entity_category": None, "original_name": name, "name": None, "disabled_by": None, "hidden_by": None})
    stamp = "2026-09-30T10:00:00Z"
    with app.state.db.connection() as conn:
        for st in states:
            ha_sync.upsert_state(conn, st)
        ha_sync.apply_registry(conn, ha_client.registry_maps(reg, [], fake_scheduler.AREAS, fake_scheduler.FLOORS))
        for eid, cfg in SCRIPTS.items():
            key = eid.split(".", 1)[1]
            conn.execute("INSERT INTO ha_config_items(kind, item_id, config_id, entity_id, source, revision, config_json, masked, reason, seen_at, changed_at) "
                         "VALUES ('script', ?, ?, ?, 'ui', 'r1', ?, 0, NULL, ?, ?)", (key, key, eid, json.dumps(cfg), stamp, stamp))
        conn.execute("INSERT INTO ha_config_items(kind, item_id, config_id, entity_id, source, revision, config_json, masked, reason, seen_at, changed_at) "
                     "VALUES ('scene', ?, ?, 'scene.lobby_night', 'ui', 'r1', ?, 0, NULL, ?, ?)", (SCENE_CFG["id"], SCENE_CFG["id"], json.dumps(SCENE_CFG), stamp, stamp))


@pytest.fixture()
def nested(sched_app):  # noqa: F811 - the shared fixture
    app, s, c, fake, tr = sched_app
    _seed(app, fake)
    assert c.post(f"{API}/ha/bridge/ping", json=ha_bridge.sign(tr.secret, {"version": "0.6.1"})).status_code == 200
    # FIX-AUTOMATION3-2571: CREATING a schedule of these items is judged for what they reach too (CD3-21 / VD3-04) - the administrator who
    # creates them holds door.unlock (granted by name, never implied by a role) and marks the scripts (owner decision 2)
    grant(c, "joni", "Administrator unlock", ["door.unlock"])
    return app, s, c, fake, tr


@pytest.fixture()
def asked(monkeypatch):
    out: list[str] = []

    def guard_action(conn, request, principal, action):
        if request is not None and not str(request.url.path).endswith("/run"):
            return  # FIX-AUTOMATION3-2571: saving the schedule asks the step-up too (R6RA-02) - given here; these tests judge the run-now
        out.append(action)
        raise ApiError(403, "step_up_required", "x", details={"action": action})

    monkeypatch.setattr(step_up, "guard_action", guard_action)
    return out


@pytest.fixture()
def asked_all(monkeypatch):
    """Every step-up refused (the save of a schedule included)."""
    out: list[str] = []

    def guard_action(conn, request, principal, action):
        out.append(action)
        raise ApiError(403, "step_up_required", "x", details={"action": action})

    monkeypatch.setattr(step_up, "guard_action", guard_action)
    return out


def _schedule(c, service: str, entity: str, name: str, **extra: Any) -> str:
    if entity.startswith("script."):  # FIX-AUTOMATION3-2571: a script that reaches a disarm / unlock through a call needs the mark too
        assert c.post(f"{API}/schedules/scripts/{entity}/mark", json={"undo": False}).status_code in (200, 409)  # 409 = a plain script needs none
    d = draft_of(name, [slot("06:15:00", None, act(service, entity))])
    extra.setdefault("confirm_lowering", True)  # FIX-AUTOMATION3-2571: what the item reaches makes the schedule a lowering one
    r = c.post(f"{API}/schedules", json={"draft": d, "enabled": True, "client_request_id": rid(), **extra})
    assert r.status_code == 201, r.text
    return r.json()["schedule"]["id"]


def _run(c, sid: str, headers: dict[str, str] | None = None, **body: Any):
    return c.post(f"{API}/schedules/{sid}/run", json={"slot_index": 0, "client_request_id": rid(), **body}, headers=headers or {})


def _runs_sent(tr) -> list[dict[str, Any]]:
    return [b for b in tr.fake.bridge_calls if b["op"] == "run"]


def _noa(c, *extra: str) -> None:
    """A schedules manager with the sensitive permission, script.run and control everywhere - without the disarm / unlock grants."""
    grant(c, "noa", "Sensitive manager", ["schedule.view", "devices.read", "entity.state.read", "script.run", "alarm.view", "alarm.arm",
                                          "schedule.manage", "schedule.sensitive", "ha.entity.control", "devices.control", *extra])


def _denied(app, reason: str) -> list[dict[str, Any]]:
    with app.state.db.connection(mode="read") as conn:
        return [json.loads(r[0]) for r in conn.execute("SELECT details_json FROM audit_log WHERE action = 'schedule.run' AND decision = 'denied' AND reason = ?",
                                                        (reason,)).fetchall()]


# ---------------------------------------------------------------- 1. a scheduled script that runs a disarming scene

def test_run_now_of_a_script_calling_a_disarming_scene_needs_the_disarm_grant(nested):
    app, s, c, fake, tr = nested
    sid = _schedule(c, "script.turn_on", "script.lobby_night", "Lobby night")
    _noa(c)
    r = _run(c, sid, NOA, confirm=True)
    assert r.status_code == 403 and r.json()["code"] == "grant_required", r.text
    assert r.json()["details"]["entity_id"] == PANEL and r.json()["details"]["grant"] == "alarm.disarm"
    assert _runs_sent(tr) == [], "nothing reached the bridge"
    rows = _denied(app, "grant_required")
    assert rows and rows[-1]["nested_entities"] == [PANEL], "the refusal is audited and names what the call reaches"
    grant(c, "noa", "Disarm", ["alarm.disarm"])
    assert _run(c, sid, NOA, confirm=True).status_code == 202
    assert len(_runs_sent(tr)) == 1


def test_run_now_of_a_script_calling_a_disarming_scene_asks_the_confirmation(nested):
    app, s, c, fake, tr = nested
    sid = _schedule(c, "script.turn_on", "script.lobby_night", "Lobby night")
    r = _run(c, sid)
    assert r.status_code == 409 and r.json()["code"] == "confirmation_required", r.text
    assert _runs_sent(tr) == []


# ---------------------------------------------------------------- 2. a call whose content cannot be read fails closed (VD2-01)

def test_run_now_of_a_script_calling_an_unknown_script_fails_closed(nested):
    app, s, c, fake, tr = nested
    assert c.post(f"{API}/schedules/scripts/script.calls_ghost/mark", json={"undo": False}).status_code == 200  # owner decision 2: effects not known
    sid = _schedule(c, "script.turn_on", "script.calls_ghost", "Calls a ghost")
    _noa(c)
    r = _run(c, sid, NOA, confirm=True)
    assert r.status_code == 403 and r.json()["code"] == "forbidden" and r.json()["details"]["reason"] == "scene_members_unknown", r.text
    assert _runs_sent(tr) == []
    rows = _denied(app, "forbidden")
    assert rows and rows[-1]["nested_unknown"] == ["script.ghost"]
    grant(c, "noa", "Everything", ["alarm.disarm", "door.unlock"])
    assert _run(c, sid, NOA, confirm=True).status_code == 202


# ---------------------------------------------------------------- 3. a scene known only by its member list

def test_run_now_of_a_scene_known_by_its_members_needs_the_unlock_grant(nested):
    app, s, c, fake, tr = nested
    sid = _schedule(c, "scene.turn_on", "scene.door_members", "Door scene")
    _noa(c)
    r = _run(c, sid, NOA, confirm=True)
    assert r.status_code == 403 and r.json()["code"] == "grant_required" and r.json()["details"]["grant"] == "door.unlock", r.text
    assert _runs_sent(tr) == []
    grant(c, "noa", "Unlock", ["door.unlock"])
    assert _run(c, sid, NOA, confirm=True).status_code == 202


# ---------------------------------------------------------------- 4. the step-up

def test_run_now_of_a_script_that_disarms_through_a_scene_asks_the_step_up(nested, asked):
    app, s, c, fake, tr = nested
    sid = _schedule(c, "script.turn_on", "script.lobby_night", "Lobby night")
    r = _run(c, sid, confirm=True)
    assert r.status_code == 403 and r.json()["code"] == "step_up_required", r.text
    assert asked == ["alarm.disarm"] and _runs_sent(tr) == [], "asked before anything is sent; nothing queued"


def test_run_now_of_a_script_that_unlocks_through_another_script_asks_the_door_step_up(nested, asked):
    app, s, c, fake, tr = nested
    sid = _schedule(c, "script.turn_on", "script.via_unlocker", "Via unlocker")
    _noa(c)
    assert _run(c, sid, NOA, confirm=True).json()["code"] == "grant_required"  # the nested unlock needs door.unlock (noa has none)
    assert asked == [], "the grant is judged before the step-up"
    r = _run(c, sid, confirm=True)  # the administrator holds door.unlock (the fixture)
    assert r.status_code == 403 and r.json()["code"] == "step_up_required", r.text
    assert asked == ["door.open"] and _runs_sent(tr) == []


def test_run_now_of_a_plain_script_asks_no_step_up(nested, asked):
    """Unchanged behaviour pinned: nothing sensitive reached - no step-up, the run goes out."""
    app, s, c, fake, tr = nested
    sid = _schedule(c, "script.turn_on", "script.plain_lights", "Plain")
    r = _run(c, sid, confirm=True)
    assert r.status_code == 202, r.text
    assert asked == [] and len(_runs_sent(tr)) == 1


def test_the_step_up_refusal_is_audited(nested, asked):
    app, s, c, fake, tr = nested
    sid = _schedule(c, "script.turn_on", "script.lobby_night", "Lobby night")
    assert _run(c, sid, confirm=True).status_code == 403
    rows = _denied(app, "step_up_required")
    assert rows and rows[-1]["nested_entities"] == [PANEL]


# ================================================================ FIX-AUTOMATION3-2571 (VD3-04 item 4): a run-now that timed out keeps the gap

def test_fix_automation3_a_run_now_that_timed_out_is_unknown_and_keeps_the_gap(sched_app):  # noqa: F811
    from schedules_fixture import post_json

    app, s, c, fake, tr = sched_app
    lights = next(x for x in c.get(f"{API}/schedules", params={"limit": 500}).json()["items"] if x["name"] == "Office light on weekdays")["id"]
    fake.timeout_next.add("run")
    r = post_json(c, f"/schedules/{lights}/run", {"slot_index": 0, "client_request_id": rid()})
    assert r.status_code == 504 and r.json()["code"] == "scheduler_timeout", r.text
    r = post_json(c, f"/schedules/{lights}/run", {"slot_index": 0, "client_request_id": rid()})
    assert r.status_code == 429 and r.json()["code"] == "run_too_soon", r.text  # may have run: no immediate second press
    with app.state.db.connection(mode="read") as conn:
        row = conn.execute("SELECT decision, details_json FROM audit_log WHERE action = 'schedule.run' AND reason = 'scheduler_timeout'").fetchone()
    assert row is not None and row[0] == "allowed" and json.loads(row[1])["outcome"] == "unknown"


# ================================================================ FIX-AUTOMATION3-2571 (R6AD-04): a dropped link / a 5xx after the send is unknown too

@pytest.mark.parametrize("lost", [{"code": "ha_unavailable", "details": {"error": "ReadError"}}, {"code": "bridge_error", "details": {"status": 502}}])
def test_fix_automation3_a_run_now_whose_answer_was_lost_is_unknown_and_asks_a_fresh_confirmation(sched_app, monkeypatch, lost):  # noqa: F811
    from schedules_fixture import post_json
    from smplwise.services import schedule_ops

    app, s, c, fake, tr = sched_app
    lights = next(x for x in c.get(f"{API}/schedules", params={"limit": 500}).json()["items"] if x["name"] == "Office light on weekdays")["id"]
    orig = tr.bridge

    def bridge(signed):
        if signed.get("op") == "run":
            raise ApiError(503, lost["code"], "x", retryable=True, details=lost["details"])
        return orig(signed)

    monkeypatch.setattr(tr, "bridge", bridge)
    r = post_json(c, f"/schedules/{lights}/run", {"slot_index": 0, "client_request_id": rid()})
    assert r.status_code == 504 and r.json()["details"]["outcome"] == "unknown" and r.json()["retryable"] is False, r.text
    r = post_json(c, f"/schedules/{lights}/run", {"slot_index": 0, "client_request_id": rid()})
    assert r.status_code == 429 and r.json()["code"] == "run_too_soon", r.text  # no immediate second press
    with app.state.db.connection(mode="read") as conn:
        row = conn.execute("SELECT decision, details_json FROM audit_log WHERE action = 'schedule.run' AND reason = 'scheduler_timeout' ORDER BY rowid DESC").fetchone()
    assert row is not None and row[0] == "allowed" and json.loads(row[1])["outcome"] == "unknown"
    monkeypatch.setattr(tr, "bridge", orig)
    schedule_ops._LAST_RUN.clear()  # the gap is over
    r = post_json(c, f"/schedules/{lights}/run", {"slot_index": 0, "client_request_id": rid()})
    assert r.status_code == 409 and r.json()["code"] == "confirmation_required" and r.json()["details"]["previous_outcome"] == "unknown", r.text
    assert post_json(c, f"/schedules/{lights}/run", {"slot_index": 0, "confirm": True, "client_request_id": rid()}).status_code == 202


# ================================================================ FIX-AUTOMATION3-2571 (review 6 R258A: R6RA-02 / 06): saving / enabling, and unreadable scripts

def _mark(c, entity: str, undo: bool = False):
    return c.post(f"{API}/schedules/scripts/{entity}/mark", json={"undo": undo})


def _create_raw(c, service: str, entity: str, name: str, headers=None, **extra: Any):
    d = draft_of(name, [slot("06:15:00", None, act(service, entity))])
    return c.post(f"{API}/schedules", json={"draft": d, "enabled": True, "client_request_id": rid(), "confirm_lowering": True, **extra}, headers=headers or {})


def test_r6ra_02_saving_a_schedule_of_a_script_that_disarms_through_a_scene_needs_the_grant(nested):
    app, s, c, fake, tr = nested
    assert _mark(c, "script.lobby_night").status_code == 200
    _noa(c)
    r = _create_raw(c, "script.turn_on", "script.lobby_night", "Lobby night by noa", NOA)
    assert r.status_code == 403 and r.json()["code"] == "grant_required", r.text
    assert not [b for b in tr.fake.bridge_calls if b["op"] == "add"], "nothing was written"


def test_r6ra_02_saving_an_enabled_schedule_that_disarms_asks_the_step_up(nested, asked_all):
    app, s, c, fake, tr = nested
    assert _mark(c, "script.lobby_night").status_code == 200
    r = _create_raw(c, "script.turn_on", "script.lobby_night", "Lobby night")
    assert r.status_code == 403 and r.json()["code"] == "step_up_required" and asked_all == ["alarm.disarm"], r.text
    assert not [b for b in tr.fake.bridge_calls if b["op"] == "add"]


def test_r6ra_02_an_active_schedule_whose_script_lost_its_mark_is_listed_for_review(nested):
    app, s, c, fake, tr = nested
    sid = _schedule(c, "script.turn_on", "script.lobby_night", "Lobby night")
    assert _mark(c, "script.lobby_night", undo=True).status_code == 200
    items = c.get(f"{API}/schedules/review").json()["items"]
    mine = next(x for x in items if x["schedule"]["id"] == sid)
    assert "needs_admin_approval" in mine["issues"], mine["issues"]
    got = next(x for x in c.get(f"{API}/schedules", params={"limit": 500}).json()["items"] if x["id"] == sid)
    assert got["enabled"] is True, "listed, never disabled silently"


def test_r6ra_06_run_now_of_a_marked_script_without_readable_content_asks_both_step_ups(nested, monkeypatch):
    app, s, c, fake, tr = nested
    with app.state.db.connection() as conn:  # the script's mirror row holds no content (a YAML / package script)
        conn.execute("UPDATE ha_config_items SET config_json = NULL WHERE entity_id = 'script.plain_lights'")
    assert _mark(c, "script.plain_lights").status_code == 200
    sid = _schedule(c, "script.turn_on", "script.plain_lights", "Plain unreadable")
    out: list[str] = []

    def guard_action(conn, request, principal, action):
        out.append(action)  # the proof is given (recorded, not refused): which ones were asked

    monkeypatch.setattr(step_up, "guard_action", guard_action)
    r = _run(c, sid, confirm=True)
    assert r.status_code == 202, r.text
    assert out == ["alarm.disarm", "door.open"], out
