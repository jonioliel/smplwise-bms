"""HOME-ONCE-2850: what the server does with a press that arrives twice. The same `client_request_id` is sent on once; two ids are two presses, and only a scene has a gap of
its own between two runs - so a screen that gives every request a new id has to send a press once by itself."""
from __future__ import annotations

import pytest
from automations_fixture import *  # noqa: F401,F403
from automations_fixture import API, autos_app, item_by_name, rid  # noqa: F401
from support.waiting import soon
from test_alarm import _act, _fresh_limits, _no_code, _set_code, alarm_app  # noqa: F401
from test_ha_authority import _body, paired  # noqa: F401

HOUSE = "alarm_control_panel.risco_house"


@pytest.mark.parametrize("action", ["lock.unlock", "lock.lock"])
def test_a_lock(paired, action):  # noqa: F811
    c, calls, floor = paired[2], paired[3], paired[5]["floor2"]
    role = c.post("/api/v1/access/roles", json={"name": "opens locks", "permissions": ["map.read"], "sensitive": ["door.unlock"]}).json()
    assert c.post("/api/v1/access/bindings", json={"subject_kind": "user", "subject_id": "dev-joni", "role_id": role["id"], "scope_type": "floor", "scope_id": floor}).status_code == 201
    send = lambda key: c.post("/api/v1/ha/entities/lock.front/actions", json=_body(allowed_action_id=action, confirmation_grant="confirmed", client_request_id=key, expires_at=soon()))  # noqa: E731
    first, again = send("press-1"), send("press-1")
    assert first.status_code == again.status_code == 202 and first.json()["id"] == again.json()["id"] and len(calls) == 1
    assert send("press-2").status_code == 202 and len(calls) == 2


@pytest.mark.parametrize("action", ["arm_away", "disarm"])
def test_the_alarm(alarm_app, action):  # noqa: F811
    c, calls = alarm_app[2], alarm_app[3]
    _no_code(c)
    _set_code(c)
    first, again = (_act(c, HOUSE, action, confirmed=True, client_request_id="press-1") for _ in range(2))
    assert first.status_code == again.status_code == 202 and first.json()["id"] == again.json()["id"] and len(calls) == 1
    assert _act(c, HOUSE, action, confirmed=True, client_request_id="press-2").status_code == 202 and len(calls) == 2


def test_a_scene_has_a_gap_of_its_own(autos_app):  # noqa: F811
    c, fake = autos_app[2], autos_app[3]
    path = f"{API}/automations/scene/{item_by_name(c, 'wall scene 03', 'scene')['id']}/apply"
    ran = lambda: sum(x["service"] == "turn_on" and x["domain"] == "scene" for x in fake.calls)  # noqa: E731
    key = rid()
    assert [c.post(path, json={"client_request_id": key}).status_code for _ in range(2)] == [202, 202] and ran() == 1
    r = c.post(path, json={"client_request_id": rid()})
    assert r.status_code == 429 and r.json()["code"] == "run_too_soon" and ran() == 1
