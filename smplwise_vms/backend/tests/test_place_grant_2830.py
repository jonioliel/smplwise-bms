"""PLACE-DENY-2830: a permission that is given on a site, a building or floors, with a deny on one of the floors: what stands there is not operated,
also through a scene, a script or a group. A permission on the other floors alone, without a deny, is as it was. Fakes only: nothing leaves the process."""
from __future__ import annotations

from typing import Any

import media_seed
import pytest
from automations_fixture import autos_app, rid  # noqa: F401 - autos_app is a fixture
from automations_transport import seed_mirror
from conftest import as_user, bind, seed_tree
from test_alarm import BOSS, _bypass, _fresh_limits, alarm_app  # noqa: F401 - fixtures
from test_alarm import _act as _alarm
from test_building_scope_control_2351 import _site
from test_building_scope_single_2351 import _multi_on
from test_devices import bulk_app, dev_app  # noqa: F401 - fixtures
from test_fix_automation2_2570 import _automation, _call, _scene, _script, _tile, executed  # noqa: F401 - executed is a fixture
from test_media_commands import m  # noqa: F401 - fixture
from test_place_deny_2830 import API, _denied_rows, _deny, _do, _group, _place, _salon, guarded, house, items  # noqa: F401 - fixtures

from smplwise.services import ha_scope
from smplwise.services.access_grants import principal_of

BLOCKED = ("site", "building", "floors")
WAYS = (*BLOCKED, "other floors alone")


def _grants(w: dict[str, Any], role: str = "site_admin") -> list[str]:
    """One person for each way to give the permission by place; the first three have a deny on floor 2."""
    app, c, ids = w["app"], w["c"], w["ids"]
    with app.state.db.connection(mode="read") as conn:
        building, site = conn.execute("SELECT b.id, b.site_id FROM floors f JOIN buildings b ON b.id = f.building_id WHERE f.id = ?", (ids["floor2"],)).fetchone()
    given = {"site": [("site", site)], "building": [("building", building)], "floors": [("floor", ids["floor2"]), ("floor", ids["floor3"])],
             "other floors alone": [("floor", ids["floor3"])]}
    out = []
    for n, way in enumerate(WAYS):
        user = f"by{n}"
        for scope in given[way]:
            bind(c, w["s"], user, role, *scope)
        if way != "other floors alone":
            _deny(app, user, role, ("floor", ids["floor2"]))
        out.append(user)
    return out


def test_devices_and_a_bulk_action(house):
    w, c = house, house["c"]
    ask = {"scope": "area", "id": "lobby", "kind": "lights_on"}
    with w["app"].state.db.connection() as conn:
        conn.execute("UPDATE ha_entities SET state = 'off' WHERE entity_id IN ('light.lobby', 'light.lobby_spot')")
    for way, user in zip(WAYS, _grants(w)):
        sent = len(w["fake"].calls)
        got = {"light": _do(c, user, "light.lobby").status_code, "lock": _do(c, user, "lock.front", "lock.lock").status_code}
        r = c.get(f"{API}/devices/actions/preview", params=ask, headers=as_user(user))
        got["bulk"] = sorted(t["entity_id"] for t in r.json()["targets"])
        assert len(w["fake"].calls) == sent, way
        got["his floor"] = _do(c, user, "light.lobby_spot").status_code
        got["no place"] = _do(c, user, "light.garden").status_code
        assert got == {"light": 403, "lock": 403, "bulk": ["light.lobby_spot"], "his floor": 202, "no place": 403}, (way, got)


def test_scenes_scripts_and_automations_that_reach_the_floor(items):
    """The item itself stands on his floor; one of its devices stands on the denied one."""
    w = items
    app, c, fake = w["app"], w["c"], w["fake"]
    scene = _scene(app, fake, "Both lights", {"light.hall": "off", "light.office": "off"}, "1790000000501")
    script = _script(app, fake, "both_off", [_call("light.turn_off", "light.hall"), _call("light.turn_off", "light.office")])
    auto = _automation(app, fake, "automation.both_dark", "1790000000502", [_call("light.turn_off", "light.office")], "Both dark")
    _place(c, w["ids"]["floor3"], scene, script, "automation.both_dark")
    got: dict[str, dict[str, int]] = {}
    for way, user in zip(WAYS, _grants(w)):
        head = as_user(user)
        before = len(w["sent"])
        got[way] = {"light": _tile(c, "light.office", head, allowed_action_id="light.turn_off").status_code,
                    "scene": _tile(c, scene, head, allowed_action_id="scene.turn_on").status_code,
                    "script": _tile(c, script, head).status_code,
                    "automation": c.post(f"{API}/automations/automation/{auto}/run", json={"client_request_id": rid(), "confirm": True}, headers=head).status_code,
                    "sent": len(w["sent"]) - before}
    assert all(v["light"] == 403 and v["automation"] in (403, 404) for v in got.values()), got
    assert {way: (v["scene"], v["script"], v["sent"]) for way, v in got.items()} == {**dict.fromkeys(BLOCKED, (403, 403, 0)), "other floors alone": (202, 202, 2)}, got


def test_what_does_not_reach_the_floor_stays_as_it_was(items):
    """Items on his floor with devices of his floor and with one that stands nowhere (the kitchen): a deny elsewhere takes nothing of them."""
    w = items
    app, c, fake = w["app"], w["c"], w["fake"]
    scene = _scene(app, fake, "Hall and kitchen", {"light.hall": "off", "light.kitchen": "off"}, "1790000000511")
    script = _script(app, fake, "hall_kitchen_off", [_call("light.turn_off", "light.hall"), _call("light.turn_off", "light.kitchen")])
    fake.states["light.salon"]["attributes"]["entity_id"] = ["light.kitchen", "light.hall"]
    seed_mirror(app.state.db, fake)
    _place(c, w["ids"]["floor3"], scene, script, "light.salon")
    for way, user in zip(WAYS, _grants(w)):
        head = as_user(user)
        got = [_tile(c, scene, head, allowed_action_id="scene.turn_on").status_code, _tile(c, script, head).status_code,
               _tile(c, "light.salon", head, allowed_action_id="light.turn_off").status_code]
        assert got == [202, 202, 202], (way, got)


def test_a_group_with_a_device_of_the_floor(items):
    w = items
    _salon(w)
    _place(w["c"], w["ids"]["floor3"], "light.salon")
    got = {way: _tile(w["c"], "light.salon", as_user(user), allowed_action_id="light.turn_off").status_code for way, user in zip(WAYS, _grants(w))}
    assert got == {**dict.fromkeys(BLOCKED, 403), "other floors alone": 202}, got
    for n, way in enumerate(BLOCKED):
        assert _denied_rows(w["app"], f"by{n}")[-1] == ("ha.entity.control", "floor", w["ids"]["floor2"], "explicit_deny"), way
    with w["app"].state.db.connection(mode="read") as conn:
        for n, way in enumerate(BLOCKED):
            who = principal_of(f"dev-by{n}")
            assert ha_scope.denied_place(conn, who, "ha.entity.control", "light.salon") == ("floor", w["ids"]["floor2"]), way
            assert ha_scope.control_decision(conn, who, "light.salon") is None and not ha_scope.control_checker(conn, who)("light.salon"), way


def test_a_group_inside_a_group(items):
    """The inner group stands nowhere; the outer one on his floor. An item that turns the outer one off is refused as well."""
    w = items
    _salon(w)
    w["fake"].states["light.kitchen"]["attributes"]["entity_id"] = ["light.salon", "light.hall"]
    seed_mirror(w["app"].state.db, w["fake"])
    script = _script(w["app"], w["fake"], "outer_off", [_call("light.turn_off", "light.kitchen")])
    _place(w["c"], w["ids"]["floor3"], "light.kitchen", script)
    for way, user in zip(WAYS, _grants(w)):
        want = 202 if way == "other floors alone" else 403
        got = [_tile(w["c"], "light.kitchen", as_user(user), allowed_action_id="light.turn_off").status_code, _tile(w["c"], script, as_user(user)).status_code]
        assert got == [want, want], (way, got)


def test_a_device_on_a_map_of_the_floor_whose_area_says_otherwise(bulk_app):
    """The home mapping puts the garden in the building on no floor, and the lobby on another floor of it; on the map both stand on the denied one."""
    app, s, c, fake = bulk_app
    ids = _site(c, app)
    floor = c.post(f"{API}/buildings/{ids['A']}/floors", json={"name": "קומה 1", "level": 1}).json()["id"]
    _place(c, floor, "light.garden", "light.lobby")
    _multi_on(c)
    for user in ("all", "but"):
        bind(c, s, user, "operator", "building", ids["A"])
    _deny(app, "but", "operator", ("floor", floor))
    assert _do(c, "but", "light.lobby_spot").status_code == 202, "a device of the building that stands on no map"
    assert [_do(c, "all", e).status_code for e in ("light.garden", "light.lobby")] == [202, 202], "without a deny"
    sent = len(fake.calls)
    assert [_do(c, "but", e).status_code for e in ("light.garden", "light.lobby")] == [403, 403]
    _group(app, "light.lobby_spot", "light.garden")
    assert _do(c, "but", "light.lobby_spot").status_code == 403, "a group of one of them"
    assert len(fake.calls) == sent
    with app.state.db.connection(mode="read") as conn:
        for eid in ("light.garden", "light.lobby"):
            assert ha_scope.mapping_decision(conn, principal_of("dev-but"), "devices.control", eid) is None
            assert ha_scope.mapping_decision(conn, principal_of("dev-all"), "devices.control", eid).allowed
    assert _do(c, "all", "light.lobby_spot").status_code == 202


def test_the_alarm(guarded):
    w, c = guarded, guarded["c"]
    got: dict[str, tuple[int, ...]] = {}
    for way, user in zip(WAYS, _grants(w)):
        r = c.put(f"{API}/alarm/users/dev-{user}/policy", json={"arm_policy": "no_code", "disarm_policy": "no_code"}, headers=BOSS)
        assert r.status_code == 200, r.text
        head = as_user(user)
        got[way] = (_alarm(c, w["here"], "arm_away", head, confirmed=True).status_code, _alarm(c, w["here"], "disarm", head, confirmed=True).status_code,
                    _bypass(c, w["zone"], True, head, confirmed=True).status_code)
    assert w["calls"] == [] and all(set(v) <= {403, 404} for v in got.values()), got


def test_a_screen(m):  # noqa: F811
    app, c, calls, keys, s = m
    w = {"app": app, "c": c, "s": s, "ids": seed_tree(c)}
    _place(c, w["ids"]["floor2"], "media_player.tv_living")
    got = {way: media_seed.send(c, keys["samsung"], "power_off", as_user(user)).status_code for way, user in zip(WAYS, _grants(w))}
    assert calls == [] and set(got.values()) <= {403, 404}, got
