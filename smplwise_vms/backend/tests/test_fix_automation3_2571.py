"""FIX-AUTOMATION3-2571 (docs/changes/FIX-AUTOMATION3-2571.md): the third deep review's automation findings
(docs/review/DEEP-REVIEW-2571-CORE-DATA-RELEASE.md on review/DEEP3-2571-CORE-DATA-RELEASE).

- CD3-19: a service step is judged for EVERY entity Home Assistant may act on - `target`, a top-level `entity_id` and `data.entity_id`
  together; a step naming both `target` and a top-level `entity_id` is never typed (add-on model and bridge policy alike); a target
  that names areas / devices / floors / labels is not known statically (fail closed).
- CD3-20: a sensitive step the builder cannot type (a disarm with a stored code, `lock.open`, a sensitive service with a target that is
  not a literal list) needs the same grant as the manual action, not only a confirmation; `lock.open` asks the door step-up.
- CD3-21: saving and enabling an automation, and scheduling a script, are judged for what the items it calls reach (scripts / scenes /
  triggered automations, transitively) - as a human-started run already was (FIX-AUTOMATION2-2570).
- CD3-22: arming with the bypass set needs `alarm.bypass` (scene members, typed steps, schedules), as manual control does."""
from __future__ import annotations

import pytest

from automations_fixture import *  # noqa: F401,F403
from automations_fixture import autos_app  # noqa: F401
from automations_fixture import API, OMER, create_item, directory, item_by_name, place, rid, seed_mirror, seed_tree, svc_block, typed_state_trigger
from automations_fixture import draft_of
from automations_fixture import grant as _raw_grant
from smplwise.errors import ApiError
from smplwise.rbac import Principal
from smplwise.routers.access import SENSITIVE as _SENSITIVE
from smplwise.services import automation_model as am
from smplwise.services import automations, schedule_view, step_up
from smplwise.services.automation_text import ModelContext

PANEL = "alarm_control_panel.home_panel"
LOCK = "lock.front_door"
OTHER_LOCK = "lock.side_door"
OMER_P = Principal(user_id="dev-omer", username="omer", display_name="omer", source="dev")


def grant(c, user, name, permissions, scope_type, scope_id):
    both = list(dict.fromkeys(permissions))
    return _raw_grant(c, user, name, [p for p in both if p not in _SENSITIVE], [p for p in both if p in _SENSITIVE], scope_type, scope_id)


def _pull(app, fake):
    seed_mirror(app.state.db, fake)
    automations.MIRROR.pull(None, "test")


def _scene(app, fake, name, entities, cid):
    cfg = {"id": cid, "name": name, "entities": entities}
    fake.scenes.append(cfg)
    eid = fake._unique_entity("scene", name.lower().replace(" ", "_"))
    fake._seed_scene_entity(eid, cid, cfg)
    _pull(app, fake)
    return eid


def _script(app, fake, key, sequence):
    cfg = {"alias": key.replace("_", " ").title(), "mode": "single", "sequence": sequence}
    fake.scripts[key] = cfg
    fake._seed_script_entity(key, cfg)
    _pull(app, fake)
    return f"script.{key}"


def _automation(app, fake, eid, cid, actions, alias, enabled=True):
    cfg = {"id": cid, "alias": alias, "description": "", "triggers": [{"trigger": "state", "entity_id": ["binary_sensor.motion_hall"], "to": "on"}],
           "conditions": [], "actions": actions, "mode": "single"}
    fake._seed_automation(eid, cid, cfg, enabled)
    _pull(app, fake)
    return cid


def _call(action, eid):
    return {"action": action, "target": {"entity_id": [eid]}}


def _run_script(c, key, headers=None, **body):
    return c.post(f"{API}/automations/script/{key}/run", json={"client_request_id": rid(), "fields": {}, **body}, headers=headers or {})


def _run_auto(c, item_id, headers=None, **body):
    return c.post(f"{API}/automations/automation/{item_id}/run", json={"client_request_id": rid(), **body}, headers=headers or {})


def _enable(c, item_id, headers=None, **body):
    return c.post(f"{API}/automations/automation/{item_id}/enable", json={"client_request_id": rid(), **body}, headers=headers or {})


def _apply(c, item_id, headers=None, **body):
    return c.post(f"{API}/automations/scene/{item_id}/apply", json={"client_request_id": rid(), **body}, headers=headers or {})


def _sent(tr, op):
    return [x for x in tr.bridge_calls if x.get("op") == op]


BASE = ["devices.read", "entity.state.read", "devices.control", "ha.entity.control", "alarm.view", "alarm.arm"]


def _omer(c, ids, *extra, scope=("floor", None)):
    grant(c, "omer", "בן בית", [*BASE, "script.run", "automation.manage", *extra], scope[0], scope[1] or ids["floor2"])


def _delegate(c, tr):
    tr.delegated = True
    directory(c, tr.secret, delegated=True, changed_at="2026-10-01T09:00:00Z")


@pytest.fixture()
def asked(monkeypatch):
    out: list[str] = []

    def guard_action(conn, request, principal, action):
        out.append(action)
        raise ApiError(403, "step_up_required", "x", details={"action": action})

    monkeypatch.setattr(step_up, "guard_action", guard_action)
    return out


# ================================================================ CD3-19 - every entity a step can touch

def test_cd3_19_target_and_a_top_level_entity_id_together_are_not_typed_and_count_both():
    ctx = ModelContext()
    b = am.parse_action({"action": "light.turn_on", "target": {"entity_id": ["light.office"]}, "entity_id": "light.hall"}, ctx)
    assert b["kind"] == "locked", "HA acts on the top-level entity_id: the builder never shows the step as if it drove the target only"
    assert sorted(b["effects"]) == ["light.hall", "light.office"]


def test_cd3_19_the_static_effects_are_the_union_and_an_area_or_device_target_is_unknown():
    ctx = ModelContext()
    b = am.parse_action({"action": "lock.unlock", "target": {"entity_id": [LOCK]}, "data": {"entity_id": OTHER_LOCK}}, ctx)
    assert b["kind"] == "locked" and sorted(b["effects"]) == [LOCK, OTHER_LOCK]
    for tgt in ({"entity_id": [LOCK], "area_id": "living"}, {"device_id": "d1"}, {"entity_id": [LOCK], "floor_id": "f1"}, {"entity_id": [LOCK], "label_id": "l1"}):
        b = am.parse_action({"action": "lock.unlock", "target": tgt}, ctx)
        assert b["kind"] == "locked" and b["effects"] == "unknown", tgt
    b = am.parse_action({"action": "lock.unlock", "target": {"entity_id": [LOCK]}, "device_id": "d1"}, ctx)
    assert b["kind"] == "locked" and b["effects"] == "unknown"
    b = am.parse_action({"action": "lock.unlock", "entity_id": "all"}, ctx)
    assert b["kind"] == "locked" and b["effects"] == "unknown"


def test_cd3_19_a_run_is_judged_on_the_top_level_entity_id_too(autos_app):
    app, s, c, fake, tr = autos_app
    cid = _automation(app, fake, "automation.unlock_both", "1790000000401",
                      [{"action": "lock.unlock", "target": {"entity_id": [LOCK]}, "entity_id": OTHER_LOCK}], "Unlock both")
    ids = seed_tree(c)
    place(c, ids["floor2"], LOCK, "binary_sensor.motion_hall", "automation.unlock_both")  # the other lock is not on omer's floor
    _omer(c, ids, "door.unlock")
    r = _run_auto(c, cid, OMER, confirm=True)
    assert r.status_code in (403, 404), r.text  # the other lock is outside omer's reach: the item is not his to run (or even to see)
    assert _sent(tr, "trigger") == [], "nothing was sent"
    grant(c, "joni", "Unlock", ["door.unlock"], "installation", "*")  # door.unlock is granted by name, never implied by the admin roles
    assert _run_auto(c, cid, confirm=True).status_code == 202  # the administrator (every right everywhere)


def test_cd3_19_a_run_is_judged_on_data_entity_id_too(autos_app):
    app, s, c, fake, tr = autos_app
    _script(app, fake, "unlock_data", [{"action": "lock.unlock", "target": {"entity_id": [LOCK]}, "data": {"entity_id": OTHER_LOCK}}])
    ids = seed_tree(c)
    place(c, ids["floor2"], LOCK, "script.unlock_data")
    _omer(c, ids, "door.unlock")
    r = _run_script(c, "unlock_data", OMER, confirm=True)
    assert r.status_code in (403, 404), r.text
    assert _sent(tr, "run_script") == []


# ================================================================ CD3-20 - a sensitive step the builder cannot type needs the grant

def test_cd3_20_a_disarm_with_a_stored_code_needs_the_disarm_grant(autos_app):
    app, s, c, fake, tr = autos_app
    _script(app, fake, "disarm_coded", [{"action": "alarm_control_panel.alarm_disarm", "target": {"entity_id": [PANEL]}, "data": {"code": "1234"}}])
    ids = seed_tree(c)
    place(c, ids["floor2"], PANEL, "script.disarm_coded")
    _omer(c, ids)
    r = _run_script(c, "disarm_coded", OMER, confirm=True)
    assert r.status_code == 403 and r.json()["code"] == "grant_required", r.text
    assert r.json()["details"]["grant"] == "alarm.disarm" and r.json()["details"]["entity_id"] == PANEL
    assert _sent(tr, "run_script") == []
    with app.state.db.connection(mode="read") as conn:
        n = conn.execute("SELECT COUNT(*) FROM audit_log WHERE action = 'automation.run' AND decision = 'denied' AND reason = 'grant_required' "
                         "AND resource_id = 'script:disarm_coded'").fetchone()[0]
    assert n == 1, "the refusal is audited"
    grant(c, "omer", "נטרול", ["alarm.disarm"], "floor", ids["floor2"])
    assert _run_script(c, "disarm_coded", OMER, confirm=True).status_code == 202


def test_cd3_20_lock_open_needs_the_unlock_grant_and_asks_the_door_step_up(autos_app, asked):
    app, s, c, fake, tr = autos_app
    _script(app, fake, "open_latch", [_call("lock.open", LOCK)])
    ids = seed_tree(c)
    place(c, ids["floor2"], LOCK, "script.open_latch")
    _omer(c, ids, scope=("installation", "*"))  # every right installation-wide except door.unlock
    r = _run_script(c, "open_latch", OMER, confirm=True)
    assert r.status_code == 403 and r.json()["code"] == "grant_required" and r.json()["details"]["grant"] == "door.unlock", r.text
    assert asked == [] and _sent(tr, "run_script") == []
    grant(c, "joni", "Unlock", ["door.unlock"], "installation", "*")  # door.unlock is granted by name, never implied by the admin roles
    r = _run_script(c, "open_latch", confirm=True)  # the administrator: the door opening's step-up, before anything is sent
    assert r.status_code == 403 and r.json()["code"] == "step_up_required" and asked == ["door.open"], r.text
    assert _sent(tr, "run_script") == []


def test_cd3_20_a_sensitive_step_whose_target_is_not_a_literal_list_fails_closed(autos_app):
    app, s, c, fake, tr = autos_app
    _script(app, fake, "unlock_area", [{"action": "lock.unlock", "target": {"area_id": "living_room"}}])
    ids = seed_tree(c)
    grant(c, "omer", "מפעיל סקריפטים", [*BASE, "script.run"], "installation", "*")
    grant(c, "omer", "דלתות", ["door.unlock"], "floor", ids["floor2"])  # door.unlock on one floor only
    r = _run_script(c, "unlock_area", OMER, confirm=True)
    assert r.status_code == 403 and r.json()["code"] == "forbidden" and r.json()["details"]["reason"] == "sensitive_target_unknown", r.text
    assert _sent(tr, "run_script") == []
    grant(c, "joni", "Unlock", ["door.unlock"], "installation", "*")  # door.unlock is granted by name, never implied by the admin roles
    assert _run_script(c, "unlock_area", confirm=True).status_code == 202  # the administrator holds every right installation-wide


# ================================================================ CD3-21 - save / enable / schedule judge the closure

def test_cd3_21_saving_an_automation_that_runs_a_disarming_script_needs_the_disarm_grant(autos_app):
    app, s, c, fake, tr = autos_app
    _script(app, fake, "disarm_now", [_call("alarm_control_panel.alarm_disarm", PANEL)])
    ids = seed_tree(c)
    place(c, ids["floor2"], "light.office", PANEL, "script.disarm_now", "binary_sensor.motion_hall")
    _omer(c, ids)
    _delegate(c, tr)
    draft = draft_of("Light disarms", triggers=[typed_state_trigger("light.office", "on")],
                     actions=[svc_block("script.turn_on", ["script.disarm_now"], role_="script")])
    r = create_item(c, "automation", draft, OMER)
    assert r.status_code == 403 and r.json()["code"] == "grant_required", r.text
    assert r.json()["details"]["grant"] == "alarm.disarm" and r.json()["details"]["entity_id"] == PANEL
    assert _sent(tr, "upsert") == [], "nothing was written"
    grant(c, "omer", "נטרול", ["alarm.disarm"], "floor", ids["floor2"])
    assert create_item(c, "automation", draft, OMER).status_code == 201


def test_cd3_21_saving_an_automation_that_applies_a_disarming_scene_needs_the_disarm_grant(autos_app):
    app, s, c, fake, tr = autos_app
    scene = _scene(app, fake, "Night lobby", {"light.office": "on", PANEL: "disarmed"}, "1790000000411")
    ids = seed_tree(c)
    place(c, ids["floor2"], "light.office", PANEL, scene, "binary_sensor.motion_hall")
    _omer(c, ids)
    _delegate(c, tr)
    draft = draft_of("Light night", triggers=[typed_state_trigger("light.office", "on")], actions=[svc_block("scene.turn_on", [scene], role_="scene")])
    r = create_item(c, "automation", draft, OMER)
    assert r.status_code == 403 and r.json()["code"] == "grant_required" and r.json()["details"]["grant"] == "alarm.disarm", r.text
    assert _sent(tr, "upsert") == []


def test_cd3_21_enabling_an_automation_that_runs_a_disarming_script_needs_the_disarm_grant(autos_app):
    app, s, c, fake, tr = autos_app
    _script(app, fake, "disarm_now", [_call("alarm_control_panel.alarm_disarm", PANEL)])
    cid = _automation(app, fake, "automation.motion_disarms", "1790000000412", [_call("script.turn_on", "script.disarm_now")], "Motion disarms",
                      enabled=False)
    ids = seed_tree(c)
    place(c, ids["floor2"], PANEL, "script.disarm_now", "binary_sensor.motion_hall", "automation.motion_disarms")
    _omer(c, ids)
    r = _enable(c, cid, OMER, confirm=True)
    assert r.status_code == 403 and r.json()["code"] == "grant_required" and r.json()["details"]["grant"] == "alarm.disarm", r.text
    assert _sent(tr, "enable") == []
    grant(c, "omer", "נטרול", ["alarm.disarm"], "floor", ids["floor2"])
    r = _enable(c, cid, OMER)
    assert r.status_code == 409 and r.json()["code"] == "confirmation_required", r.text  # what it reaches makes the enabling sensitive
    assert _enable(c, cid, OMER, confirm=True).status_code == 200


def test_cd3_21_scheduling_a_script_judges_what_it_calls(autos_app):
    app, s, c, fake, tr = autos_app
    scene = _scene(app, fake, "Night lobby", {"light.office": "on", PANEL: "disarmed"}, "1790000000413")
    _script(app, fake, "night_mode", [_call("scene.turn_on", scene)])
    ids = seed_tree(c)
    place(c, ids["floor2"], "light.office", PANEL, scene, "script.night_mode")
    _omer(c, ids, "schedule.manage", "schedule.view")
    with app.state.db.connection(mode="read") as conn:
        sctx = schedule_view.Ctx(conn, OMER_P)
        info = sctx.entity("script.night_mode")
        reasons = schedule_view.item_run_reasons(sctx, "script", "script.night_mode", info)
    assert info["lowering"] is True and info["approval_required"] is True, "a script that disarms through a call needs the administrator's mark"
    assert [r["code"] for r in reasons] == ["grant_required"], reasons


# ================================================================ CD3-22 - bypass arming needs alarm.bypass

def test_cd3_22_a_scene_that_arms_with_the_bypass_set_needs_the_bypass_grant(autos_app):
    app, s, c, fake, tr = autos_app
    scene = _scene(app, fake, "Bypass arm", {PANEL: "armed_custom_bypass"}, "1790000000421")
    ids = seed_tree(c)
    place(c, ids["floor2"], PANEL, scene)
    _omer(c, ids, "scene.manage")
    item = item_by_name(c, "Bypass arm", "scene")
    r = _apply(c, item["id"], OMER, confirm=True)
    assert r.status_code == 403 and r.json()["code"] == "grant_required" and r.json()["details"]["grant"] == "alarm.bypass", r.text
    assert _sent(tr, "apply_scene") == []
    grant(c, "omer", "עקיפה", ["alarm.bypass"], "floor", ids["floor2"])
    assert _apply(c, item["id"], OMER, confirm=True).status_code == 202


def test_cd3_22_a_schedule_that_arms_with_the_bypass_set_needs_the_bypass_grant(autos_app):
    app, s, c, fake, tr = autos_app
    ids = seed_tree(c)
    place(c, ids["floor2"], PANEL)
    _omer(c, ids, "schedule.manage", "schedule.view", "schedule.sensitive")
    with app.state.db.connection(mode="read") as conn:
        sctx = schedule_view.Ctx(conn, OMER_P)
        arm = schedule_view.action_reasons(sctx, "alarm_control_panel.alarm_arm_home", PANEL, "alarm", strict=False)
        bypass = schedule_view.action_reasons(sctx, "alarm_control_panel.alarm_arm_custom_bypass", PANEL, "alarm", strict=False)
    assert [r["code"] for r in arm] == []
    assert [r["code"] for r in bypass] == ["grant_required"], bypass


# ================================================================ VD3-01 (VIDEO-DEVICES third review) - more locked shapes

def test_vd3_01_a_generic_homeassistant_turn_on_of_a_disarming_scene_is_a_call(autos_app):
    app, s, c, fake, tr = autos_app
    scene = _scene(app, fake, "Night lobby", {"light.office": "on", PANEL: "disarmed"}, "1790000000431")
    _script(app, fake, "wrap_scene", [{"action": "homeassistant.turn_on", "target": {"entity_id": [scene]}}])
    ids = seed_tree(c)
    place(c, ids["floor2"], "light.office", PANEL, scene, "script.wrap_scene")
    grant(c, "omer", "מפעיל סקריפטים", [*BASE, "script.run"], "installation", "*")
    r = _run_script(c, "wrap_scene", OMER, confirm=True)
    assert r.status_code == 403 and r.json()["code"] == "grant_required" and r.json()["details"]["grant"] == "alarm.disarm", r.text
    r = _run_script(c, "wrap_scene")  # the administrator: the wrapper asks the confirmation its scene asks
    assert r.status_code == 409 and r.json()["code"] == "confirmation_required", r.text
    assert _sent(tr, "run_script") == []


def test_vd3_01_a_device_action_unlock_fails_closed(autos_app):
    app, s, c, fake, tr = autos_app
    _script(app, fake, "device_unlock", [{"device_id": "dev-lock-1", "domain": "lock", "entity_id": "reg-lock-1", "type": "unlock"}])
    ids = seed_tree(c)
    grant(c, "omer", "מפעיל סקריפטים", [*BASE, "script.run"], "installation", "*")
    grant(c, "omer", "דלתות", ["door.unlock"], "floor", ids["floor2"])
    r = _run_script(c, "device_unlock", OMER, confirm=True)
    assert r.status_code == 403 and r.json()["details"].get("reason") == "sensitive_target_unknown", r.text
    assert _sent(tr, "run_script") == []


def test_vd3_01_a_disarm_inside_a_parallel_container_needs_the_disarm_grant(autos_app):
    app, s, c, fake, tr = autos_app
    _script(app, fake, "par_disarm", [{"parallel": [_call("light.turn_on", "light.office"), _call("alarm_control_panel.alarm_disarm", PANEL)]}])
    ids = seed_tree(c)
    place(c, ids["floor2"], "light.office", PANEL, "script.par_disarm")
    grant(c, "omer", "מפעיל סקריפטים", [*BASE, "script.run"], "installation", "*")  # no alarm.disarm
    r = _run_script(c, "par_disarm", OMER, confirm=True)
    assert r.status_code == 403 and r.json()["code"] == "grant_required" and r.json()["details"]["grant"] == "alarm.disarm", r.text
    assert _sent(tr, "run_script") == []


# ================================================================ VD3-03 - the alarm's own controls

@pytest.fixture()
def bypass_switch(monkeypatch):
    """`switch.hall_lights` stands for a zone's bypass switch the alarm section owns (services/alarm.managed_controls)."""
    from smplwise.services import alarm as alarm_svc

    monkeypatch.setattr(alarm_svc, "managed_controls", lambda conn, disc=None: {"switch.hall_lights", PANEL})
    return "switch.hall_lights"


def test_vd3_03_new_content_may_not_drive_an_alarm_control(autos_app, bypass_switch):
    app, s, c, fake, tr = autos_app
    draft = draft_of("Bypass at night", actions=[svc_block("switch.turn_on", [bypass_switch])])
    r = create_item(c, "automation", draft)
    assert r.status_code == 422 and r.json()["code"] == "alarm_managed_control", r.text
    assert _sent(tr, "upsert") == []


def test_vd3_03_running_an_item_that_drives_an_alarm_control_needs_the_bypass_grant(autos_app, bypass_switch, asked):
    app, s, c, fake, tr = autos_app
    _script(app, fake, "bypass_zone", [_call("switch.turn_on", bypass_switch)])
    ids = seed_tree(c)
    place(c, ids["floor2"], bypass_switch, "script.bypass_zone")
    _omer(c, ids)
    r = _run_script(c, "bypass_zone", OMER, confirm=True)
    assert r.status_code == 403 and r.json()["code"] == "grant_required" and r.json()["details"]["grant"] == "alarm.bypass", r.text
    assert asked == []
    r = _run_script(c, "bypass_zone")
    assert r.status_code == 409 and r.json()["code"] == "confirmation_required", r.text
    r = _run_script(c, "bypass_zone", confirm=True)  # the administrator: the bypass step-up
    assert r.status_code == 403 and r.json()["code"] == "step_up_required" and asked == ["alarm.bypass"], r.text
    assert _sent(tr, "run_script") == []


# ================================================================ VD3-04 item 2 - a scene Arx cannot read, scheduled

def test_vd3_04_scheduling_a_scene_whose_members_are_unknown_fails_closed(autos_app):
    app, s, c, fake, tr = autos_app
    eid = "scene.mystery_yaml"
    fake.states[eid] = {"entity_id": eid, "state": "unknown", "last_changed": fake.iso(), "attributes": {"friendly_name": "Mystery"}}
    fake.registry.append(fake._reg_row(eid, platform="homeassistant", unique_id="mystery1"))
    _pull(app, fake)
    ids = seed_tree(c)
    place(c, ids["floor2"], eid)
    _omer(c, ids, "schedule.manage", "schedule.view")
    with app.state.db.connection(mode="read") as conn:
        sctx = schedule_view.Ctx(conn, OMER_P)
        info = sctx.entity(eid)
        reasons = schedule_view.item_run_reasons(sctx, "scene", eid, info)
    assert info["sensitive"] is True
    assert reasons and reasons[0]["code"] == "forbidden" and reasons[0]["_unknown_reason"] == "scene_members_unknown", reasons


# ================================================================ VD3-07 - a 5xx status after the request left is unknown

def test_vd3_07_a_5xx_status_on_a_run_is_unknown_and_keeps_the_gap(autos_app, monkeypatch):
    app, s, c, fake, tr = autos_app
    _script(app, fake, "lights_502", [_call("light.turn_on", "light.office")])
    orig = tr.bridge

    def bridge(payload):
        if payload.get("op") == "run_script":
            tr.bridge_calls.append({k: v for k, v in payload.items() if k not in ("sig", "nonce", "ts")})
            raise ApiError(503, "bridge_error", "x", retryable=False, details={"status": 502})
        return orig(payload)

    monkeypatch.setattr(tr, "bridge", bridge)
    r = _run_script(c, "lights_502")
    assert r.status_code == 504 and r.json()["code"] == "config_timeout" and r.json()["details"]["outcome"] == "unknown", r.text
    r = _run_script(c, "lights_502")
    assert r.status_code == 429, r.text  # the run gap stays: no immediate second press of something that may have run
    assert len(_sent(tr, "run_script")) == 1


def test_vd3_07_a_5xx_status_on_a_tile_action_is_unknown(autos_app, monkeypatch):
    from smplwise.services import ha_client
    from support.waiting import soon

    app, s, c, fake, tr = autos_app

    def execute(_settings, payload, timeout=15.0):
        raise ApiError(503, "bridge_error", "x", retryable=False, details={"status": 502})

    monkeypatch.setattr(ha_client, "call_bridge_execute", execute)
    body = {"allowed_action_id": "light.turn_on", "arguments": {}, "expected_state_version": None, "confirmation_grant": None, "client_request_id": rid(), "expires_at": soon()}
    r = c.post(f"{API}/ha/entities/light.office/actions", json=body)
    assert r.status_code == 504 and r.json()["code"] == "action_outcome_unknown", r.text


# ================================================================ VD3-10 - a scene member that runs a script

def test_vd3_10_a_scene_member_script_is_judged_by_what_it_runs(autos_app):
    app, s, c, fake, tr = autos_app
    _script(app, fake, "disarm_now", [_call("alarm_control_panel.alarm_disarm", PANEL)])
    scene = _scene(app, fake, "Runs a script", {"light.office": "on", "script.disarm_now": "on"}, "1790000000441")
    ids = seed_tree(c)
    place(c, ids["floor2"], "light.office", PANEL, "script.disarm_now", scene)
    _omer(c, ids, "scene.manage")
    item = item_by_name(c, "Runs a script", "scene")
    r = _apply(c, item["id"], OMER, confirm=True)
    assert r.status_code == 403 and r.json()["code"] == "grant_required" and r.json()["details"]["grant"] == "alarm.disarm", r.text
    assert _sent(tr, "apply_scene") == []


# ================================================================ CD4-11 (fourth review) - the dry run never tells a state outside the reach

def test_cd4_11_a_dry_run_condition_on_an_entity_outside_the_reach_cannot_be_checked(autos_app):
    import copy

    from automations_fixture import get_item

    app, s, c, fake, tr = autos_app
    ids = seed_tree(c)
    place(c, ids["floor2"], "climate.living_room")
    _omer(c, ids)  # the other lock and the panel are not on omer's floor
    it = item_by_name(c, "מזגן סלון בבוקר", headers=OMER)
    d = get_item(c, "automation", it["id"], OMER).json()
    draft = copy.deepcopy(d["draft"])
    draft["conditions"] = [
        {"uid": "c1", "kind": "typed", "type": "state", "entity_ids": [OTHER_LOCK], "state": "locked", "raw": None, "sentence": ""},
        {"uid": "c2", "kind": "typed", "type": "state", "entity_ids": ["climate.living_room"], "state": "cool", "raw": None, "sentence": ""},
    ]
    r = c.post(f"{API}/automations/automation/{it['id']}/dry-run", json={"draft": draft}, headers=OMER)
    assert r.status_code == 200, r.text
    passed = [x["passed"] for x in r.json()["conditions"]]
    assert passed == [None, True], passed  # outside the reach: "cannot check", no value; inside: evaluated as before
    out = c.post(f"{API}/automations/automation/{it['id']}/dry-run", json={"draft": draft}).json()  # the administrator reads both
    assert [x["passed"] for x in out["conditions"]] == [True, True]


# ================================================================ VD4 (fourth review, VIDEO-DEVICES) - the remaining paths

def _raw_script(app, fake, key, cfg):
    fake.scripts[key] = cfg
    fake._seed_script_entity(key, cfg)
    _pull(app, fake)
    return f"script.{key}"


def _wide_runner(c, *extra):
    grant(c, "omer", "מפעיל סקריפטים", [*BASE, "script.run", *extra], "installation", "*")  # no door.unlock, no alarm.disarm


@pytest.fixture()
def executed(autos_app, monkeypatch):
    from smplwise.services import ha_client

    calls: list[dict] = []

    def fake_execute(_settings, payload, timeout=15.0):
        calls.append(payload)
        return {"ok": True, "context_id": "ctx"}

    monkeypatch.setattr(ha_client, "call_bridge_execute", fake_execute)
    return calls


def _tile(c, eid, headers=None):
    from support.waiting import soon

    body = {"allowed_action_id": "script.turn_on", "arguments": {}, "expected_state_version": None, "confirmation_grant": "confirmed", "client_request_id": rid(),
            "expires_at": soon()}
    return c.post(f"{API}/ha/entities/{eid}/actions", json=body, headers=headers or {})


def test_vd4_01_a_blueprint_script_is_judged_as_unreadable(autos_app):
    app, s, c, fake, tr = autos_app
    _raw_script(app, fake, "bp_arrival", {"alias": "Arrival (blueprint)", "use_blueprint": {"path": "community/unlock_on_arrival.yaml", "input": {"lock": LOCK}}})
    _wide_runner(c)
    r = _run_script(c, "bp_arrival", OMER, confirm=True)
    assert r.status_code == 403 and r.json()["details"].get("reason") == "sensitive_target_unknown", r.text
    assert _sent(tr, "run_script") == []


def test_vd4_01_a_blueprint_automation_asks_the_confirmation(autos_app):
    app, s, c, fake, tr = autos_app
    cfg = {"id": "1790000000501", "alias": "Disarm on arrival (blueprint)", "use_blueprint": {"path": "community/disarm.yaml", "input": {"panel": PANEL}}}
    fake._seed_automation("automation.bp_disarm", "1790000000501", cfg, True)
    _pull(app, fake)
    grant(c, "joni", "Unlock", ["door.unlock"], "installation", "*")
    r = _run_auto(c, "1790000000501")
    assert r.status_code == 409 and r.json()["code"] == "confirmation_required", r.text
    assert _sent(tr, "trigger") == []


def test_vd4_02_a_scene_call_with_a_template_target_fails_closed(autos_app):
    app, s, c, fake, tr = autos_app
    _raw_script(app, fake, "activate_mode", {"alias": "Activate mode", "mode": "single",
                                             "sequence": [{"action": "scene.turn_on", "target": {"entity_id": "scene.{{ states('input_select.house_mode') }}"}}]})
    _wide_runner(c)
    r = _run_script(c, "activate_mode", OMER, confirm=True)
    assert r.status_code == 403 and r.json()["details"].get("reason") == "sensitive_target_unknown", r.text
    assert _sent(tr, "run_script") == []


def test_vd4_03_turning_an_automation_on_is_judged_by_what_it_runs(autos_app):
    app, s, c, fake, tr = autos_app
    _automation(app, fake, "automation.unlock_on_arrival", "1790000000502", [_call("lock.unlock", LOCK)], "Unlock on arrival", enabled=False)
    _script(app, fake, "wake_up", [_call("light.turn_on", "light.office"), _call("automation.turn_on", "automation.unlock_on_arrival")])
    _wide_runner(c, "automation.manage")
    r = _run_script(c, "wake_up", OMER, confirm=True)
    assert r.status_code == 403 and r.json()["code"] == "grant_required" and r.json()["details"]["grant"] == "door.unlock", r.text
    assert _sent(tr, "run_script") == []


def test_vd4_04_a_script_without_readable_content_fails_closed_unless_marked(autos_app, executed):
    from smplwise.db import set_setting

    app, s, c, fake, tr = autos_app
    eid = "script.yaml_only"
    fake.states[eid] = {"entity_id": eid, "state": "off", "last_changed": fake.iso(), "attributes": {"friendly_name": "YAML only"}}
    fake.registry.append(fake._reg_row(eid, platform="script", unique_id="yaml_only"))
    _pull(app, fake)
    ids = seed_tree(c)
    place(c, ids["floor2"], eid)
    _omer(c, ids)
    r = _tile(c, eid, OMER)
    assert r.status_code == 403 and r.json()["details"].get("reason") == "script_content_unknown", r.text
    assert executed == []
    with app.state.db.connection() as conn:  # a system administrator's "allowed" mark, bound to the content (the schedules' mark)
        row = conn.execute("SELECT config_json FROM ha_config_items WHERE kind = 'script' AND entity_id = ?", (eid,)).fetchone()
        set_setting(conn, schedule_view.SCRIPT_MARKS_KEY, '{"%s": {"hash": "%s", "by": "dev-joni", "by_name": "joni", "at": "2026-11-29T00:00:00Z"}}'
                    % (eid, schedule_view.script_content_hash(eid, row)))
    r = _tile(c, eid, OMER)
    assert r.status_code in (200, 202), r.text


def test_vd4_05_the_tile_asks_the_bypass_step_up(autos_app, bypass_switch, asked, executed):
    app, s, c, fake, tr = autos_app
    _script(app, fake, "bypass_zone", [_call("switch.turn_on", bypass_switch)])
    r = _tile(c, "script.bypass_zone")
    assert r.status_code == 403 and r.json()["code"] == "step_up_required" and asked == ["alarm.bypass"], r.text
    assert executed == []


def test_vd4_06_a_step_nested_too_deep_is_unknown(autos_app):
    app, s, c, fake, tr = autos_app
    step: dict = _call("alarm_control_panel.alarm_disarm", PANEL)
    for _ in range(25):
        step = {"parallel": [step]}
    _raw_script(app, fake, "deep_disarm", {"alias": "Deep", "mode": "single", "sequence": [step]})
    _wide_runner(c)
    r = _run_script(c, "deep_disarm", OMER, confirm=True)
    assert r.status_code == 403, r.text
    assert _sent(tr, "run_script") == []


def test_vd4_07_a_group_target_is_judged_by_its_members(autos_app):
    app, s, c, fake, tr = autos_app
    fake.states["group.entrance_locks"] = {"entity_id": "group.entrance_locks", "state": "locked", "last_changed": fake.iso(),
                                           "attributes": {"friendly_name": "Entrance locks", "entity_id": [OTHER_LOCK]}}
    fake.registry.append(fake._reg_row("group.entrance_locks", platform="group", unique_id="entrance_locks"))
    _pull(app, fake)
    _script(app, fake, "open_group", [_call("lock.unlock", "group.entrance_locks")])
    ids = seed_tree(c)
    _wide_runner(c)
    grant(c, "omer", "דלתות", ["door.unlock"], "floor", ids["floor2"])
    place(c, ids["floor2"], "group.entrance_locks")  # the group is on omer's floor, its lock is not
    r = _run_script(c, "open_group", OMER, confirm=True)
    # the member lock is outside omer's door.unlock (grant_required at the member), or - where the mirror holds no member list for the
    # group - the group is unreadable and fails closed (403 forbidden): never the grant at the group's own placement
    assert r.status_code == 403 and (r.json()["details"].get("entity_id") == OTHER_LOCK or r.json()["details"].get("reason") == "sensitive_target_unknown"), r.text
    assert _sent(tr, "run_script") == []


def test_vd4_07_an_unreadable_alarm_discovery_fails_closed(autos_app, monkeypatch):
    from smplwise.services import alarm as alarm_svc

    def broken(conn, disc=None):
        raise RuntimeError("discovery cannot be read")

    monkeypatch.setattr(alarm_svc, "managed_controls", broken)
    app, s, c, fake, tr = autos_app
    _script(app, fake, "hall_switch", [_call("switch.turn_on", "switch.hall_lights")])
    _wide_runner(c)
    r = _run_script(c, "hall_switch", OMER, confirm=True)
    assert r.status_code == 403 and r.json()["details"].get("grant") == "alarm.bypass", r.text


def test_vd4_07_a_scene_member_that_turns_an_automation_on_is_judged(autos_app):
    app, s, c, fake, tr = autos_app
    _automation(app, fake, "automation.unlock_on_arrival", "1790000000503", [_call("lock.unlock", LOCK)], "Unlock on arrival", enabled=False)
    scene = _scene(app, fake, "Arm arrival", {"light.office": "on", "automation.unlock_on_arrival": "on"}, "1790000000504")
    ids = seed_tree(c)
    place(c, ids["floor2"], "light.office", LOCK, "automation.unlock_on_arrival", scene)
    _omer(c, ids, "scene.manage")
    item = item_by_name(c, "Arm arrival", "scene")
    r = _apply(c, item["id"], OMER, confirm=True)
    assert r.status_code == 403 and r.json()["code"] == "grant_required" and r.json()["details"]["grant"] == "door.unlock", r.text


def test_vd4_08_the_schedules_mark_is_bound_to_what_the_script_calls(autos_app):
    app, s, c, fake, tr = autos_app
    scene = _scene(app, fake, "Night lobby", {"light.office": "on", PANEL: "disarmed"}, "1790000000505")
    _script(app, fake, "night_mode", [_call("scene.turn_on", scene)])
    with app.state.db.connection(mode="read") as conn:
        before = schedule_view.Ctx(conn, None).entity("script.night_mode")["content_hash"]
    with app.state.db.connection() as conn:  # the called scene is edited (it now also unlocks the door); the script itself is unchanged
        conn.execute("UPDATE ha_config_items SET config_json = ? WHERE entity_id = ?",
                     ('{"id": "1790000000505", "name": "Night lobby", "entities": {"light.office": "on", "%s": "disarmed", "%s": "unlocked"}}' % (PANEL, LOCK), scene))
    with app.state.db.connection(mode="read") as conn:
        after = schedule_view.Ctx(conn, None).entity("script.night_mode")["content_hash"]
    assert before != after, "a change of a called item revokes the mark"


def test_vd4_09_a_save_that_makes_a_called_script_sensitive_names_its_callers(autos_app):
    from automations_fixture import get_item

    app, s, c, fake, tr = autos_app
    _script(app, fake, "evening", [_call("light.turn_on", "light.office")])
    _automation(app, fake, "automation.evening_caller", "1790000000506", [_call("script.turn_on", "script.evening")], "Evening caller")
    d = get_item(c, "script", "evening").json()
    cfg = {"alias": "Evening", "mode": "single", "sequence": [_call("light.turn_on", "light.office"), _call("alarm_control_panel.alarm_disarm", PANEL)]}
    r = c.put(f"{API}/automations/script/evening/code", json={"config": cfg, "base_revision": d["revision"], "confirm": True, "client_request_id": rid()})
    assert r.status_code in (200, 202), r.text
    warn = [w for w in r.json()["item"]["warnings"] if w.get("code") == "callers_reach_sensitive"]
    assert warn and warn[0]["entities"] == ["automation.evening_caller"], r.json()["item"]["warnings"]


# ================================================================ review 6 (DEEP-REVIEW-2574-AUTOMATION-DEVICES-FE) R6AD-03 / 08 / 09

def test_r6ad_03_turning_a_blueprint_automation_off_needs_only_the_manage_permission(autos_app):
    app, s, c, fake, tr = autos_app
    cfg = {"id": "1790000000601", "alias": "Motion lights (blueprint)", "use_blueprint": {"path": "community/motion_light.yaml", "input": {}}}
    fake._seed_automation("automation.bp_motion", "1790000000601", cfg, True)
    _pull(app, fake)
    grant(c, "omer", "מנהל אוטומציות", [*BASE, "automation.manage"], "installation", "*")  # no door.unlock / alarm.disarm
    r = c.post(f"{API}/automations/automation/1790000000601/disable", json={"client_request_id": rid()}, headers=OMER)
    assert r.status_code == 200, r.text  # the stop direction lowers nothing
    assert _sent(tr, "disable")
    r = _enable(c, "1790000000601", OMER, confirm=True)
    assert r.status_code == 403 and r.json()["details"].get("reason") == "sensitive_target_unknown", r.text  # turning it on stays strict


def test_r6ad_08_the_schedules_nested_gate_names_an_unknown_member_by_the_strongest_rights_rule(autos_app):
    from smplwise.services import schedule_ops

    app, s, c, fake, tr = autos_app
    scene = _scene(app, fake, "Runs a ghost", {"light.office": "on", "script.ghost_not_mirrored": "on"}, "1790000000602")
    ids = seed_tree(c)
    place(c, ids["floor2"], "light.office", scene)
    _omer(c, ids, "schedule.manage")
    with app.state.db.connection() as conn:
        w = schedule_ops.W(conn, OMER_P, s)
        with pytest.raises(ApiError) as e:
            schedule_ops.nested_run_gate(w, {"actions": [{"entity_id": scene, "class": "scene"}]})
    assert e.value.code == "forbidden" and (e.value.details or {}).get("reason") == "sensitive_target_unknown", (e.value.code, e.value.details)


def test_r6ad_09_a_generic_turn_on_of_a_gate_is_a_sensitive_step(autos_app):
    app, s, c, fake, tr = autos_app
    _script(app, fake, "open_gate_generic", [{"action": "homeassistant.turn_on", "target": {"entity_id": ["cover.driveway_gate"]}}])
    r = _run_script(c, "open_gate_generic")
    assert r.status_code == 409 and r.json()["code"] == "confirmation_required", r.text
    assert _sent(tr, "run_script") == []
    item = item_by_name(c, "Open Gate Generic", "script")
    assert "gate" in item["sensitive_classes"], item["sensitive_classes"]
