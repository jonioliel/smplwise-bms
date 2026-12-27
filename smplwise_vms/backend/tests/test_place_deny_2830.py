"""PLACE-DENY-2830: a deny on a floor, a building or a site holds for a person whose permission covers the whole installation too: the
devices that stand there are not his to operate or to see, and no alert about them reaches him. Everything else he
holds, and everybody without such a deny, stay as they were.
Fakes only: nothing leaves the process."""
from __future__ import annotations

import datetime as dt
import itertools
import json
import re
from pathlib import Path
from typing import Any

import media_seed
import pytest
from automations_fixture import autos_app, grant, rid  # noqa: F401 - autos_app is a fixture
from automations_transport import seed_mirror
from conftest import as_user, bind, enable_search, seed_tree
from test_alarm import BOSS, _bypass, _fresh_limits, _panels, alarm_app  # noqa: F401 - fixtures
from test_alarm import _act as _alarm
from test_building_scope_control_2351 import _site
from test_building_scope_single_2351 import _multi_on
from test_cast_sessions import w as cast_world  # noqa: F401 - fixture
from test_devices import _bulk, _finish, _now_z, _publish_plan, bulk_app, dev_app  # noqa: F401 - fixtures
from test_fix_automation2_2570 import _automation, _call, _run_script, _scene, _script, _tile, executed  # noqa: F401 - executed is a fixture
from test_media_commands import m  # noqa: F401 - fixture

from smplwise.db import now_iso
from smplwise.rbac import INSTALLATION, ROLES, authorize
from smplwise.services import door_automation, ha_scope, ha_sync, media_store, schedule_view
from smplwise.services.access_grants import principal_of
from smplwise.services.notify_visibility import Reach

API = "/api/v1"
_n = itertools.count(1)


def _deny(app, user: str, role: str, scope: tuple[str, str], *, kind: str = "user", **more: Any) -> None:
    row = {"id": f"deny-{next(_n)}", "subject_kind": kind, "subject_id": user if kind == "group" else f"dev-{user}", "role_id": role, "scope_type": scope[0],
           "scope_id": scope[1], "effect": "deny", "permission_revision": 1, "assigned_by": "test", "created_at": now_iso(), **more}
    with app.state.db.connection() as conn:
        conn.execute(f"INSERT INTO bindings({', '.join(row)}) VALUES ({', '.join('?' * len(row))})", list(row.values()))


def _place(c, floor: str, *entities: str) -> None:
    """On the map of the floor, which gets a plan first when it has none."""
    if c.get(f"{API}/floors/{floor}/map").json()["plan"] is None:
        _publish_plan(c, floor)
    for eid in entities:
        r = c.post(f"{API}/floors/{floor}/anchors", json={"resource_type": "ha_entity", "resource_id": eid, "x": 0.2, "y": 0.2})
        assert r.status_code == 201, r.text


def _role(c, name: str, *permissions: str, sensitive: tuple[str, ...] = ()) -> str:
    r = c.post(f"{API}/access/roles", json={"name": name, "permissions": list(permissions), "sensitive": list(sensitive)})
    assert r.status_code in (200, 201), r.text
    return r.json()["id"]


def _do(c, user: str, eid: str, action: str = "light.turn_off"):
    body = {"allowed_action_id": action, "arguments": {}, "expected_state_version": None, "confirmation_grant": "confirmed", "client_request_id": f"pd-{next(_n)}",
            "expires_at": _now_z()}
    return c.post(f"{API}/ha/entities/{eid}/actions", json=body, headers=as_user(user))


def _json(r) -> dict:
    assert r.status_code == 200, r.text
    return r.json()


def _sent(calls: list[dict]) -> list[str]:
    return [p["data"]["entity_id"] for p in calls]


def _denied_rows(app, user: str) -> list[tuple]:
    with app.state.db.connection() as conn:
        return [tuple(r) for r in conn.execute("SELECT action, resource_type, resource_id, reason FROM audit_log WHERE decision = 'denied' AND actor_user_id = ? "
                                               "ORDER BY rowid", (f"dev-{user}",)).fetchall()]


@pytest.fixture()
def house(bulk_app):
    """The lobby light and the lock stand on floor 2, the spot on floor 3, the garden light nowhere. Both hold the whole installation:
    whole is a site administrator, but2 is one with a deny on floor 2."""
    app, s, c, fake = bulk_app
    ids = seed_tree(c)
    _place(c, ids["floor2"], "light.lobby", "lock.front")
    _place(c, ids["floor3"], "light.lobby_spot")
    for user in ("whole", "but2"):
        bind(c, s, user, "site_admin", "installation", "*")
    _deny(app, "but2", "site_admin", ("floor", ids["floor2"]))
    return {"app": app, "s": s, "c": c, "fake": fake, "ids": ids}


# ---------------------------------------------------------------- one device

def test_one_device_is_operated_everywhere_but_in_the_denied_place(house):
    w, c = house, house["c"]
    r = _do(c, "but2", "light.lobby")
    assert (r.status_code, r.json()["code"]) == (403, "forbidden"), r.text
    assert r.json()["details"]["target_type"] == "installation", "the answer names no place"
    assert _do(c, "but2", "lock.front", "lock.lock").status_code == 403
    assert w["fake"].calls == [], "nothing was sent"
    assert _denied_rows(w["app"], "but2") == [("ha.entity.control", "floor", w["ids"]["floor2"], "explicit_deny")] * 2
    assert _do(c, "but2", "light.lobby_spot").status_code == 202
    assert _do(c, "but2", "light.garden").status_code == 202, "a device that stands nowhere"
    for eid, action in (("light.lobby", "light.turn_off"), ("lock.front", "lock.lock"), ("light.lobby_spot", "light.turn_off"), ("light.garden", "light.turn_off")):
        assert _do(c, "whole", eid, action).status_code == 202, eid
    assert _sent(w["fake"].calls) == ["light.lobby_spot", "light.garden", "light.lobby", "lock.front", "light.lobby_spot", "light.garden"]


def test_a_lock_follows_a_deny_of_its_own_permission(house):
    """The unlock permission alone is denied on the floor: he still locks the lock there, and does not unlock it."""
    w, c = house, house["c"]
    keys = _role(c, "פתיחת מנעולים", "devices.read", sensitive=("door.unlock",))
    bind(c, w["s"], "keys2", "site_admin", "installation", "*")
    for user in ("whole", "keys2"):
        bind(c, w["s"], user, keys, "installation", "*")
    _deny(w["app"], "keys2", keys, ("floor", w["ids"]["floor2"]))
    r = _do(c, "keys2", "lock.front", "lock.unlock")
    assert (r.status_code, r.json()["code"]) == (403, "grant_required"), r.text
    assert w["fake"].calls == []
    assert _do(c, "keys2", "lock.front", "lock.lock").status_code == 202
    assert _do(c, "whole", "lock.front", "lock.unlock").status_code == 202


def test_a_second_grant_still_reaches_what_it_covers(house):
    """The broad control is denied on the floor and the everyday control is not: the light is his, the lock is not."""
    w, c = house, house["c"]
    broad, daily = _role(c, "שליטה רחבה", "devices.read", sensitive=("ha.entity.control",)), _role(c, "שליטה יומית", "map.read", "devices.control")
    for role in (broad, daily):
        bind(c, w["s"], "two", role, "installation", "*")
    _deny(w["app"], "two", broad, ("floor", w["ids"]["floor2"]))
    assert _do(c, "two", "light.lobby").status_code == 202
    assert _do(c, "two", "lock.front", "lock.lock").status_code == 403
    with w["app"].state.db.connection(mode="read") as conn:
        d = ha_scope.control_decision(conn, principal_of("dev-two"), "light.lobby")
        assert d is not None and d.role_id == daily
        assert ha_scope.control_decision(conn, principal_of("dev-two"), "lock.front") is None


@pytest.mark.parametrize("scope", ["floor", "building", "site"])
def test_the_deny_of_a_floor_a_building_and_a_site(house, scope):
    w, c = house, house["c"]
    with w["app"].state.db.connection(mode="read") as conn:
        building, site = conn.execute("SELECT b.id, b.site_id FROM floors f JOIN buildings b ON b.id = f.building_id WHERE f.id = ?", (w["ids"]["floor2"],)).fetchone()
        same = conn.execute("SELECT building_id FROM floors WHERE id = ?", (w["ids"]["floor3"],)).fetchone()[0] == building
    assert same, "both floors are of one building"
    bind(c, w["s"], "ruth", "operator", "installation", "*")
    _deny(w["app"], "ruth", "operator", (scope, {"floor": w["ids"]["floor2"], "building": building, "site": site}[scope]))
    assert _do(c, "ruth", "light.lobby").status_code == 403
    assert _do(c, "ruth", "light.lobby_spot").status_code == (202 if scope == "floor" else 403)
    assert _do(c, "ruth", "light.garden").status_code == 202


def test_a_deny_that_is_over_or_of_another_permission_takes_nothing(house):
    w, c = house, house["c"]
    floor = ("floor", w["ids"]["floor2"])
    for user, role, more in (("past", "operator", {"expires_at": "2026-01-01T00:00:00Z"}), ("back", "operator", {"revoked_at": "2026-01-01T00:00:00Z"}),
                             ("view", "viewer", {})):
        bind(c, w["s"], user, "operator", "installation", "*")
        _deny(w["app"], user, role, floor, **more)
        assert _do(c, user, "light.lobby").status_code == 202, user


def test_the_deny_of_a_group(house):
    w, c = house, house["c"]
    bind(c, w["s"], "gila", "operator", "installation", "*")
    assert _do(c, "gila", "light.lobby").status_code == 202
    with w["app"].state.db.connection() as conn:
        conn.execute("INSERT INTO groups(id, name, created_at) VALUES ('g-lobby', 'לובי', ?)", (now_iso(),))
        conn.execute("INSERT INTO group_members(group_id, user_id) VALUES ('g-lobby', 'dev-gila')")
    _deny(w["app"], "g-lobby", "operator", ("floor", w["ids"]["floor2"]), kind="group")
    assert _do(c, "gila", "light.lobby").status_code == 403


def test_a_device_that_belongs_to_the_denied_place_through_its_area(bulk_app):
    """Nothing is on a map: the home mapping says where the devices are, whether it gives anything to a building's people or not."""
    app, s, c, fake = bulk_app
    ids = _site(c, app)
    bind(c, s, "opa", "operator", "installation", "*")
    _deny(app, "opa", "operator", ("building", ids["A"]))
    bind(c, s, "opb", "operator", "installation", "*")
    assert _do(c, "opa", "light.lobby").status_code == 403, "the switch is off: the area gives nothing, and what is denied stays denied"
    assert _do(c, "opb", "light.lobby").status_code == 202, "nothing is denied to this one"
    _multi_on(c)
    assert _do(c, "opa", "light.lobby").status_code == 403
    assert _do(c, "opa", "light.garden").status_code == 403
    assert _do(c, "opa", "light.office").status_code == 202
    bind(c, s, "opf", "operator", "installation", "*")
    _deny(app, "opf", "operator", ("floor", ids["fA"]))
    assert _do(c, "opf", "light.lobby").status_code == 403
    assert _do(c, "opf", "light.garden").status_code == 202, "of the building, on no floor of it"
    assert _sent(fake.calls) == ["light.lobby", "light.office", "light.garden"]


# ---------------------------------------------------------------- many devices

def test_a_bulk_action_leaves_out_the_denied_place(house):
    w, c = house, house["c"]
    ask = {"scope": "area", "id": "lobby", "kind": "lights_on"}
    with w["app"].state.db.connection() as conn:
        conn.execute("UPDATE ha_entities SET state = 'off' WHERE entity_id IN ('light.lobby', 'light.lobby_spot')")

    def targets(user: str) -> set[str]:
        r = c.get(f"{API}/devices/actions/preview", params=ask, headers=as_user(user))
        assert r.status_code == 200, r.text
        return {t["entity_id"] for t in r.json()["targets"]}

    assert targets("whole") == {"light.lobby", "light.lobby_spot"}
    assert targets("but2") == {"light.lobby_spot"}
    r = c.post(f"{API}/devices/actions", json=_bulk(**ask), headers=as_user("but2"))
    assert r.status_code == 202, r.text
    _finish(c, r.json()["id"], as_user("but2"))
    assert _sent(w["fake"].calls) == ["light.lobby_spot"]
    whole = {"scope": "building", "id": "*", "kind": "lights_off"}
    assert c.get(f"{API}/devices/actions/preview", params=whole, headers=as_user("whole")).status_code == 200
    assert c.get(f"{API}/devices/actions/preview", params=whole, headers=as_user("but2")).status_code == 403, "the building as a whole is not his"


def test_the_place_of_a_group_is_read_as_the_group_was_judged(monkeypatch):
    """A member of a room that two floors share; the caller of the alarm passes the placements without the shared rooms."""
    floors = ha_scope.FloorSet({"f3"})
    floors.everywhere, floors.denied, floors.mapped_out, floors.through = True, frozenset({"f2"}), frozenset({"light.group"}), {"light.group": "light.one"}
    monkeypatch.setattr(ha_scope, "visible_floors", lambda conn, who, permission: (False, floors))
    monkeypatch.setattr(ha_scope, "placements", lambda conn: {"light.one": [{"floor_id": "f3", "share_floors": ["f2", "f3"]}]})
    assert ha_scope.denied_place(None, None, "alarm.arm", "light.group", {}) == ("floor", "f2")


def _group(app, eid: str, *members: str) -> dict[str, Any]:
    """The home system says that `eid` is a group of `members`: the same write as a state that it sent."""
    with app.state.db.connection() as conn:
        row = conn.execute("SELECT state, attributes_json FROM ha_entities WHERE entity_id = ?", (eid,)).fetchone()
        attrs = {**json.loads(row["attributes_json"] or "{}"), "entity_id": list(members)}
        return ha_sync.upsert_state(conn, {"entity_id": eid, "state": row["state"], "attributes": attrs, "last_changed": now_iso(), "last_updated": now_iso()})


def test_the_members_of_a_group_are_kept_whole_and_stay_inside(house):
    """Every member counts, however many there are; no answer and no push carries the list."""
    w, c = house, house["c"]
    many = [f"light.far_{i}" for i in range(300)]
    pushed = _group(w["app"], "light.lobby_spot", *many, "light.lobby")
    assert "light.far_7" not in json.dumps(pushed) and "_members" not in json.dumps(pushed), "what a push carries"
    r = c.get(f"{API}/ha/entities/light.lobby_spot", headers=as_user("whole"))
    assert r.status_code == 200 and "light.far_7" not in r.text and "_members" not in r.text, r.text
    r = _do(c, "but2", "light.lobby_spot")
    assert (r.status_code, r.json()["code"]) == (403, "forbidden"), "the last of them stands on floor 2"
    assert _do(c, "whole", "light.lobby_spot").status_code == 202


def test_a_group_with_a_device_of_the_denied_place_is_refused_whole(house):
    """The spot is a group. It stands on floor 3; what decides is where its members stand, also through another group."""
    w, c = house, house["c"]
    whole = {"scope": "area", "id": "lobby", "kind": "lights_off"}
    _group(w["app"], "light.lobby_spot", "light.garden")
    assert _do(c, "but2", "light.lobby_spot").status_code == 202, "every member is his"
    _group(w["app"], "light.lobby_spot", "light.garden", "light.lobby")
    _group(w["app"], "light.garden", "light.lobby_spot")  # and back: a cycle ends
    sent = len(w["fake"].calls)
    for eid in ("light.lobby_spot", "light.garden"):
        r = _do(c, "but2", eid)
        assert (r.status_code, r.json()["code"]) == (403, "forbidden") and r.json()["details"]["target_type"] == "installation", r.text
        assert _denied_rows(w["app"], "but2")[-1] == ("ha.entity.control", "floor", w["ids"]["floor2"], "explicit_deny"), "the place of the member"
    r = c.get(f"{API}/devices/actions/preview", params=whole, headers=as_user("but2"))
    assert "light.lobby_spot" not in {t["entity_id"] for t in r.json().get("targets", [])}, "a bulk action leaves it out"
    assert len(w["fake"].calls) == sent
    for eid in ("light.lobby_spot", "light.garden"):
        assert _do(c, "whole", eid).status_code == 202, "a person without a deny"


# ---------------------------------------------------------------- the alarm

@pytest.fixture()
def guarded(alarm_app):
    """One panel stands on floor 2, the other nowhere. All are site administrators of the installation, but2 with a deny of all of it on
    floor 2, sees with a deny of the operating alone; nobody needs a code."""
    app, s, c, calls, _answer = alarm_app
    ids = seed_tree(c)
    panels = _panels(c)["panels"]
    here = next(p for p in panels if any(z.get("bypass") for z in p["zones"]))
    other = next(p["entity_id"] for p in panels if p["entity_id"] != here["entity_id"] and "arm_away" in p["arm_modes"])
    _place(c, ids["floor2"], here["entity_id"])
    for user in ("whole", "but2", "sees"):
        bind(c, s, user, "site_admin", "installation", "*")
        r = c.put(f"{API}/alarm/users/dev-{user}/policy", json={"arm_policy": "no_code", "disarm_policy": "no_code"}, headers=BOSS)
        assert r.status_code == 200, r.text
    _deny(app, "but2", "site_admin", ("floor", ids["floor2"]))
    _deny(app, "sees", _role(c, "הפעלת אזעקה", "alarm.arm", sensitive=("alarm.disarm", "alarm.bypass")), ("floor", ids["floor2"]))
    zone = next(z["entity_id"] for z in here["zones"] if z.get("bypass"))
    return {"app": app, "s": s, "c": c, "calls": calls, "ids": ids, "here": here["entity_id"], "other": other, "zone": zone}


@pytest.mark.parametrize("action", ["arm_away", "disarm"])
def test_a_panel_is_armed_and_disarmed_everywhere_but_in_the_denied_place(guarded, action):
    w, c = guarded, guarded["c"]
    assert _alarm(c, w["here"], action, as_user("but2"), confirmed=True).status_code == 404, "he does not see it"
    r = _alarm(c, w["here"], action, as_user("sees"), confirmed=True)
    assert (r.status_code, r.json()["code"]) == (403, "forbidden"), r.text
    assert w["calls"] == [], "nothing was sent"
    assert _denied_rows(w["app"], "sees")[-1] == ("alarm.disarm" if action == "disarm" else "alarm.arm", "floor", w["ids"]["floor2"], "explicit_deny")
    for user, panel in (("but2", w["other"]), ("sees", w["other"]), ("whole", w["here"])):
        r = _alarm(c, panel, action, as_user(user), confirmed=True)
        assert r.status_code != 403, (user, r.text)


def test_a_zone_is_bypassed_everywhere_but_in_the_denied_place(guarded):
    w, c = guarded, guarded["c"]
    assert _bypass(c, w["zone"], True, as_user("but2"), confirmed=True).status_code == 404
    r = _bypass(c, w["zone"], True, as_user("sees"), confirmed=True)
    assert (r.status_code, r.json()["code"]) == (403, "forbidden"), r.text
    assert w["calls"] == []
    r = _bypass(c, w["zone"], True, as_user("whole"), confirmed=True)
    assert r.status_code == 202, r.text


def test_arming_with_a_bypass_follows_the_deny_of_the_bypass(guarded):
    w, c = guarded, guarded["c"]
    skip, arm = _role(c, "עקיפה", "map.read", sensitive=("alarm.bypass",)), _role(c, "דריכה", "alarm.view", "alarm.arm")
    for role in (skip, arm):
        bind(c, w["s"], "dana", role, "installation", "*")
    c.put(f"{API}/alarm/users/dev-dana/policy", json={"arm_policy": "no_code", "disarm_policy": "no_code"}, headers=BOSS)
    _deny(w["app"], "dana", skip, ("floor", w["ids"]["floor2"]))
    r = _alarm(c, w["here"], "arm_custom_bypass", as_user("dana"), confirmed=True)
    assert (r.status_code, r.json()["code"]) == (403, "forbidden"), r.text
    assert w["calls"] == [] and _denied_rows(w["app"], "dana")[-1][0] == "alarm.bypass"
    assert _alarm(c, w["here"], "arm_away", as_user("dana"), confirmed=True).status_code != 403


# ---------------------------------------------------------------- screens and speakers

def test_a_screen_is_operated_everywhere_but_in_the_denied_place(m):
    app, c, calls, keys, s = m
    ids = seed_tree(c)
    _place(c, ids["floor2"], "media_player.tv_living")
    for user in ("whole", "but2"):
        bind(c, s, user, "site_admin", "installation", "*")
    _deny(app, "but2", "site_admin", ("floor", ids["floor2"]))
    bind(c, s, "sees", "site_admin", "installation", "*")
    _deny(app, "sees", _role(c, "הפעלת מסכים", "media.control", "media.power"), ("floor", ids["floor2"]))
    assert media_seed.send(c, keys["samsung"], "power_off", as_user("but2")).status_code == 404, "he does not see it"
    assert media_seed.send(c, keys["samsung"], "power_off", as_user("sees")).status_code == 403
    assert calls == []
    assert media_seed.send(c, keys["kitchen"], "power_on", as_user("but2")).status_code == 202
    assert media_seed.send(c, keys["samsung"], "power_off", as_user("whole")).status_code == 202


def test_a_camera_is_cast_everywhere_but_to_a_screen_in_the_denied_place(cast_world):
    w = cast_world
    w.ready()
    ids = seed_tree(w.c)
    _place(w.c, ids["floor2"], "media_player.tv_living")
    for key in (w.living, w.bedroom):
        w.allow(key)
    for user in ("whole", "but2", "sees"):
        bind(w.c, w.settings, user, "operator", "installation", "*")
    _deny(w.app, "but2", "operator", ("floor", ids["floor2"]))
    _deny(w.app, "sees", _role(w.c, "הקרנה", "media.cast"), ("floor", ids["floor2"]))
    assert w.start(w.living, headers=as_user("but2")).status_code == 404, "he does not see it"
    r = w.start(w.living, headers=as_user("sees"))
    assert (r.status_code, r.json()["code"]) == (403, "forbidden"), r.text
    assert w.calls == [], "nothing was sent"
    assert w.start(w.bedroom, camera="cam1", headers=as_user("but2")).status_code == 202
    assert w.start(w.living, headers=as_user("whole")).status_code == 202


def test_a_media_device_that_stands_nowhere_stays_open(house):
    w, c = house, house["c"]
    bind(c, w["s"], "tom", "operator", "floor", w["ids"]["floor3"])
    with w["app"].state.db.connection(mode="read") as conn:
        got = {u: media_store.Access(conn, principal_of(f"dev-{u}")).has("media.control", None) for u in ("whole", "but2", "tom")}
    assert got == {"whole": True, "but2": True, "tom": False}


# ---------------------------------------------------------------- scenes, scripts and automations

@pytest.fixture()
def items(autos_app, executed):
    """The office light stands on floor 2, the hall light on floor 3, the scenes and the scripts nowhere."""
    app, s, c, fake, _tr = autos_app
    for eid, name in (("light.hall", "מסדרון"), ("light.kitchen", "מטבח"), ("light.salon", "סלון")):
        fake.states[eid] = {**fake.states["light.office"], "entity_id": eid, "attributes": {"friendly_name": f"תאורת {name}"}}
    for eid in ("light.office", "light.hall"):
        fake.states[eid]["state"] = "on"
    seed_mirror(app.state.db, fake)
    ids = seed_tree(c)
    _place(c, ids["floor2"], "light.office")
    _place(c, ids["floor3"], "light.hall")
    for user in ("whole", "but2"):
        bind(c, s, user, "site_admin", "installation", "*")
    _deny(app, "but2", "site_admin", ("floor", ids["floor2"]))
    return {"app": app, "s": s, "c": c, "fake": fake, "ids": ids, "sent": executed}


def _salon(w) -> None:
    """The salon light is a group of the kitchen and the office, in the home system itself: a later sync keeps it."""
    w["fake"].states["light.salon"]["attributes"]["entity_id"] = ["light.kitchen", "light.office"]
    seed_mirror(w["app"].state.db, w["fake"])


def _start(c, eid: str, user: str):
    return _tile(c, eid, as_user(user), allowed_action_id=f"{eid.split('.', 1)[0]}.turn_on")


def _refused_whole(w, eid: str) -> None:
    before = len(w["sent"])
    r = _start(w["c"], eid, "but2")
    assert (r.status_code, r.json()["code"]) == (403, "entity_not_controllable"), r.text
    assert r.json()["details"] == {"entity_id": eid} and "light." not in r.json()["user_message"], "the answer names no device"
    assert len(w["sent"]) == before, "no part of it was sent"
    assert _start(w["c"], eid, "whole").status_code == 202, "a person without a deny"
    assert len(w["sent"]) == before + 1


def test_a_scene_with_a_device_of_the_denied_place_is_refused_whole(items):
    w = items
    mixed = _scene(w["app"], w["fake"], "Both lights", {"light.hall": "off", "light.office": "off"}, "1790000000401")
    other = _scene(w["app"], w["fake"], "Hall only", {"light.hall": "off"}, "1790000000402")
    _refused_whole(w, mixed)
    with w["app"].state.db.connection(mode="read") as conn:
        row = conn.execute("SELECT json_extract(details_json, '$.member') FROM audit_log WHERE action = 'ha.action' AND decision = 'denied' AND resource_id = ?", (mixed,)).fetchone()
    assert row[0] == "light.office", "the audit row names the device"
    assert _start(w["c"], other, "but2").status_code == 202


def test_a_script_with_a_device_of_the_denied_place_is_refused_whole(items):
    w = items
    mixed = _script(w["app"], w["fake"], "both_off", [_call("light.turn_off", "light.hall"), _call("light.turn_off", "light.office")])
    other = _script(w["app"], w["fake"], "hall_off", [_call("light.turn_off", "light.hall")])
    _refused_whole(w, mixed)
    assert _start(w["c"], other, "but2").status_code == 202
    assert _run_script(w["c"], "both_off", as_user("but2")).status_code == 404, "the scripts screen does not show it to him"
    bind(w["c"], w["s"], "sees", "site_admin", "installation", "*")
    _deny(w["app"], "sees", _role(w["c"], "הפעלה", "devices.control", sensitive=("ha.entity.control",)), ("floor", w["ids"]["floor2"]))
    r = _run_script(w["c"], "both_off", as_user("sees"))
    assert (r.status_code, r.json()["code"]) == (403, "entity_not_controllable"), r.text


@pytest.mark.parametrize("through", ["scene", "script", "automation", "group", "a script in a group"])
def test_what_an_item_reaches_through_another_counts(items, through):
    w = items
    app, fake = w["app"], w["fake"]
    if through == "scene":
        call = _call("scene.turn_on", _scene(app, fake, "Office dark", {"light.office": "off"}, "1790000000403"))
    elif through == "script":
        call = _call("script.turn_on", _script(app, fake, "office_off", [_call("light.turn_off", "light.office")]))
    elif through == "automation":
        _automation(app, fake, "automation.office_dark", "1790000000404", [_call("light.turn_off", "light.office")], "Office dark")
        call = _call("automation.trigger", "automation.office_dark")
    elif through == "group":
        call = _call("light.turn_off", "light.salon")
    else:
        inner = _script(app, fake, "office_off", [_call("light.turn_off", "light.office")])
        call = _call("light.turn_off", "group.pd_all")
    eid = _script(app, fake, "outer", [_call("light.turn_off", "light.hall"), call])
    if through == "group":
        _salon(w)
    elif through == "a script in a group":
        state = {"entity_id": "group.pd_all", "state": "on", "attributes": {"entity_id": ["light.kitchen", inner]}}
        assert w["c"].post(f"{API}/ha/dev/states", json={"states": [state]}).status_code == 200
    _refused_whole(w, eid)


def _reasons(w, user: str, eid: str) -> list[dict]:
    """What a schedule of a device, a scene or a script asks this person."""
    with w["app"].state.db.connection(mode="read") as conn:
        ctx = schedule_view.Ctx(conn, principal_of(f"dev-{user}"))
        kind = eid.split(".", 1)[0]
        if kind in ("scene", "script"):
            return schedule_view.item_run_reasons(ctx, kind, eid, ctx.entity(eid))
        return schedule_view.action_reasons(ctx, "light.turn_off", eid, "light")


def test_every_way_to_operate_a_device_keeps_the_rule(items):
    """One device of the denied place, reached in every way the product has. sees holds everything everywhere and sees it all; only the
    control is denied to him on floor 2. The alarm, the screens and casting have their own tests here."""
    w = items
    app, c, fake = w["app"], w["c"], w["fake"]
    bind(c, w["s"], "sees", "site_admin", "installation", "*")
    _deny(app, "sees", _role(c, "הפעלה", "devices.control", sensitive=("ha.entity.control", "devices.control_bulk")), ("floor", w["ids"]["floor2"]))
    scene = _scene(app, fake, "PD dark", {"light.hall": "off", "light.office": "off"}, "1790000000411")
    script = _script(app, fake, "pd_dark", [_call("light.turn_off", "light.office")])
    auto = _automation(app, fake, "automation.pd_dark", "1790000000412", [_call("light.turn_off", "light.office")], "PD dark")
    _salon(w)
    light = {"allowed_action_id": "light.turn_off"}
    run = {"client_request_id": None, "confirm": True}

    def post(user: str, path: str, **more: Any):
        return c.post(f"{API}/automations/{path}", json={**run, "client_request_id": rid(), **more}, headers=as_user(user))

    ways = {
        "a tile": lambda u: _tile(c, "light.office", as_user(u), **light),
        "a tile of a group": lambda u: _tile(c, "light.salon", as_user(u), **light),
        "a tile of a scene": lambda u: _start(c, scene, u),
        "a tile of a script": lambda u: _start(c, script, u),
        "the scenes screen": lambda u: post(u, "scene/1790000000411/apply"),
        "the scripts screen": lambda u: post(u, "script/pd_dark/run", fields={}),
        "the automations screen": lambda u: post(u, f"automation/{auto}/run"),
        "turning an automation on": lambda u: post(u, f"automation/{auto}/enable"),
    }
    for way, act in ways.items():
        sent = len(w["sent"])
        r = act("sees")
        assert r.status_code == 403, (way, r.status_code, r.text[:300])
        assert len(w["sent"]) == sent, (way, "nothing was sent")
        r = act("whole")
        assert r.status_code in (200, 202), (way, r.status_code, r.text[:300])
    for eid in ("light.office", "light.salon", scene, script):
        assert "entity_not_controllable" in {r["code"] for r in _reasons(w, "sees", eid)}, ("a schedule", eid)
        assert "entity_not_controllable" not in {r["code"] for r in _reasons(w, "whole", eid)}, ("a schedule", eid)
    for eid in (scene, script):
        assert len(_reasons(w, "sees", eid)) == 1 and not re.search("תאורת|Office light", json.dumps(_reasons(w, "sees", eid), ensure_ascii=False)), "it names no device"
    # the scene and the script that "whole" was allowed to run turned the light off in the home system: a bulk action asks for a light that is on
    w["fake"].states["light.office"]["state"] = "on"
    seed_mirror(app.state.db, w["fake"])
    ask = {"scope": "area", "id": "sch_living", "kind": "lights_off"}
    offered = {u: {t["entity_id"] for t in _json(c.get(f"{API}/devices/actions/preview", params=ask, headers=as_user(u)))["targets"]} for u in ("whole", "sees")}
    assert "light.office" in offered["whole"] and "light.office" not in offered["sees"], ("a bulk action", offered)


def test_a_new_way_to_send_an_action_has_to_join_the_rule():
    """The places that send something to a device. A new one fails here: it has to ask `ha_scope` and join the test above."""
    root = Path(ha_scope.__file__).resolve().parents[1]
    sends = re.compile(r"ha_client\.(call_bridge_execute|call_bridge_schedule|call_bridge_config_item|call_bridge_cast_stream)\b")
    found = {p.relative_to(root).as_posix(): sum(1 for line in p.read_text(encoding="utf-8").splitlines() if sends.search(line) and "`" not in line)
             for p in root.rglob("*.py")}
    assert {k: n for k, n in found.items() if n} == {
        "routers/ha.py": 1, "routers/alarm.py": 1, "services/device_bulk.py": 1, "services/media_commands.py": 1, "services/cast_sessions.py": 1,
        "services/automation_transport.py": 1, "services/schedules.py": 1}


def test_a_schedule_of_a_scene_known_by_its_members_alone_keeps_the_rule(items):
    w = items
    for name, light, refused in (("PD office", "light.office", True), ("PD hall", "light.hall", False)):
        eid = _scene(w["app"], w["fake"], name, {light: "off"}, f"17900000004{'21' if refused else '22'}")
        with w["app"].state.db.connection() as conn:
            conn.execute("DELETE FROM ha_config_items WHERE entity_id = ?", (eid,))
        _group(w["app"], eid, light)
        with w["app"].state.db.connection(mode="read") as conn:
            ctx = {u: schedule_view.Ctx(conn, principal_of(f"dev-{u}")) for u in ("whole", "but2")}
            assert bool(schedule_view.item_run_reasons(ctx["but2"], "scene", eid, None)) is refused, name
            assert schedule_view.item_run_reasons(ctx["whole"], "scene", eid, None) == [], name


def test_turning_an_automation_off_still_asks_the_manage_permission(items):
    """tami operates everywhere but on floor 2 and manages automations on floor 3 alone; sees manages them everywhere."""
    w, c = items, items["c"]
    grant(c, "tami", "צפייה ושליטה", ["devices.read", "entity.state.read", "devices.control", "script.run"], ["ha.entity.control"], "installation", "*")
    grant(c, "tami", "אוטומציות בקומה", ["devices.read"], ["automation.manage"], "floor", w["ids"]["floor3"])
    bind(c, w["s"], "sees", "site_admin", "installation", "*")
    control = _role(c, "הפעלה", "devices.control", sensitive=("ha.entity.control",))
    for user in ("tami", "sees"):
        _deny(w["app"], user, control, ("floor", w["ids"]["floor2"]))
    auto = _automation(w["app"], w["fake"], "automation.pd_office", "1790000000413", [_call("light.turn_off", "light.office")], "PD office")
    off = {u: c.post(f"{API}/automations/automation/{auto}/disable", json={"client_request_id": rid()}, headers=as_user(u)).status_code for u in ("tami", "sees")}
    assert off["tami"] in (403, 404) and off["sees"] == 200, off


def test_an_item_that_drives_what_is_not_known_is_refused_to_him(items):
    w = items
    eid = _script(w["app"], w["fake"], "by_template", [{"action": "light.turn_off", "target": {"entity_id": "{{ states('input_text.which') }}"}}])
    _refused_whole(w, eid)


def test_an_everyday_operator_is_refused_only_what_the_deny_takes(items):
    """He holds the everyday control alone: a scene is his as before, unless it drives a device of the denied place."""
    w, c = items, items["c"]
    daily = _role(c, "שליטה יומית", "map.read", "devices.read", "devices.control", "entity.state.read", "script.run")
    for user in ("dan", "dan2"):
        bind(c, w["s"], user, daily, "installation", "*")
    _deny(w["app"], "dan2", daily, ("floor", w["ids"]["floor2"]))
    office = _scene(w["app"], w["fake"], "Office dark", {"light.office": "off"}, "1790000000405")
    hall = _scene(w["app"], w["fake"], "Hall dark", {"light.hall": "off"}, "1790000000406")
    before = {eid: _start(c, eid, "dan").status_code for eid in (office, hall)}
    assert _start(c, hall, "dan2").status_code == before[hall]
    assert _start(c, office, "dan2").status_code == 403


# ---------------------------------------------------------------- what he sees

HOUSE = {"light.lobby", "lock.front", "light.lobby_spot", "light.garden"}
THERE = {"light.lobby", "lock.front"}


def _get(c, user: str, path: str, status: int = 200, **params):
    r = c.get(f"{API}/{path}", params=params, headers=as_user(user))
    assert r.status_code == status, (user, path, r.status_code, r.text[:300])
    return r


def _ids(text: str) -> set[str]:
    return set(re.findall(r'"((?:light|lock)\.[a-z0-9_]+)"', text)) & HOUSE


def test_the_lists_the_page_of_a_device_and_the_search(house):
    w, c = house, house["c"]
    enable_search(c)
    for path, params in (("ha/entities", {"limit": 500}), ("devices/areas/lobby", {}), ("search", {"q": "light."}), ("search", {"q": "lock."})):
        whole, seen = _ids(_get(c, "whole", path, **params).text), _ids(_get(c, "but2", path, **params).text)
        assert whole & THERE, (path, params, "the check is of a list that shows them")
        assert seen == whole - THERE, (path, params)
    assert _get(c, "but2", "ha/entities/light.lobby", 403).json()["details"]["target_type"] == "installation"
    assert _denied_rows(w["app"], "but2")[-1] == ("entity.state.read", "floor", w["ids"]["floor2"], "explicit_deny")
    for eid in ("light.lobby_spot", "light.garden"):
        _get(c, "but2", f"ha/entities/{eid}")
    _get(c, "whole", "ha/entities/light.lobby")
    _get(c, "but2", "devices/light.lobby/activity", 404)
    _get(c, "whole", "devices/light.lobby/activity")


def test_the_search_does_not_name_a_denied_floor(house):
    w, c = house, house["c"]
    enable_search(c)
    with w["app"].state.db.connection(mode="read") as conn:
        names = {k: conn.execute("SELECT name FROM floors WHERE id = ?", (w["ids"][k],)).fetchone()[0] for k in ("floor2", "floor3")}

    def floors(user: str, k: str) -> set[str]:
        return {r["id"] for r in _get(c, user, "search", q=names[k]).json()["results"] if r["kind"] == "floor"}

    assert w["ids"]["floor2"] in floors("whole", "floor2") and w["ids"]["floor2"] not in floors("but2", "floor2")
    assert w["ids"]["floor3"] in floors("but2", "floor3")


def _on_the_plan(w, user: str, floor: str) -> dict[str, set[str]]:
    """What each answer about one floor names to this person: the map, its past, its marks and the time scrub."""
    now = dt.datetime.now(dt.timezone.utc)
    at, before = now.strftime("%Y-%m-%dT%H:%M:%SZ"), (now - dt.timedelta(hours=1)).strftime("%Y-%m-%dT%H:%M:%SZ")
    asks = {"the map": ("map", {}), "the past map": ("map", {"at": at}), "the marks": ("anchors", {}), "the scrub": ("history/snapshot", {"at": at}),
            "a scrubbed range": ("history/range", {"from": before, "to": at})}
    return {name: _ids(_get(w["c"], user, f"floors/{floor}/{path}", **params).text) for name, (path, params) in asks.items()}


@pytest.fixture()
def plans(house):
    """The time scrub is on. part holds everything, and a role that sees devices and holds no map is denied to him on floor 2."""
    w, c = house, house["c"]
    assert c.patch(f"{API}/settings", json={"history.timescrub": "true"}).status_code == 200
    bind(c, w["s"], "part", "site_admin", "installation", "*")
    _deny(w["app"], "part", _role(c, "צפייה בהתקנים", "devices.read", "entity.state.read"), ("floor", w["ids"]["floor2"]))
    return w


def test_the_map_of_a_denied_place_that_is_still_open_shows_no_device_of_it(plans):
    w = plans
    whole, part = (_on_the_plan(w, user, w["ids"]["floor2"]) for user in ("whole", "part"))
    assert all(ids == THERE for ids in whole.values()), whole
    assert not any(part.values()), part
    assert _on_the_plan(w, "part", w["ids"]["floor3"]) == _on_the_plan(w, "whole", w["ids"]["floor3"]), "another floor is as it was"


def test_a_device_that_stands_in_a_denied_place_too_is_on_no_other_map(plans):
    from test_plan_geometry_binding import OBJ

    w, c, floor = plans, plans["c"], plans["ids"]["floor3"]
    _place(c, floor, "light.lobby")
    whole = _on_the_plan(w, "whole", floor)
    assert all(ids == {"light.lobby", "light.lobby_spot"} for ids in whole.values()), whole
    for user in ("but2", "part"):
        seen = _on_the_plan(w, user, floor)
        assert all(ids == {"light.lobby_spot"} for ids in seen.values()), (user, seen)
    # moving and removing its mark answer as for a mark that is not there, and it is not offered again
    mark = next(a for a in _get(c, "whole", f"floors/{floor}/anchors").json()["anchors"] if a["resource_id"] == "light.lobby")
    h = as_user("but2")
    assert c.patch(f"{API}/map-anchors/{mark['id']}", json={"revision": mark["revision"], "x": 0.6}, headers=h).status_code == 404
    assert c.delete(f"{API}/map-anchors/{mark['id']}", headers=h).status_code == 404
    assert c.post(f"{API}/floors/{floor}/anchors", json={"resource_type": "ha_entity", "resource_id": "light.lobby", "x": 0.3, "y": 0.3}, headers=h).status_code == 422
    # a circuit of the published structure and a body that is bound to it
    vid = _get(c, "whole", f"floors/{floor}/map").json()["plan"]["id"]
    g = c.get(f"{API}/plan-versions/{vid}/geometry?draft=true").json()
    lamp = OBJ("o-lamp", item="light.ceiling", z_m=2.5, size={"w_m": 0.4, "d_m": 0.4, "h_m": 0.1}, anchor_ref={"resource_type": "ha_entity", "resource_id": "light.lobby"})
    circuit = {"id": "k1", "name": "אולם", "switch_entity_id": "light.lobby", "member_ids": ["o-lamp"], "color_token": "circuit-1", "power_w": 0}
    r = c.put(f"{API}/plan-versions/{vid}/geometry", json={"doc": dict(g["doc"], objects=[lamp], circuits=[circuit]), "base_revision": g["geometry"]["revision"]})
    assert r.status_code == 200, r.text
    r = c.post(f"{API}/plan-versions/{vid}/geometry/publish")
    assert r.status_code == 200, r.text
    for user, shown in (("whole", True), ("but2", False), ("part", False)):
        k = _get(c, user, f"floors/{floor}/map").json()["circuit_states"]["k1"]
        assert (k["state"] is not None, k["known"], k["can_control"], bool(k["actions"])) == (shown,) * 4, user
        (body,) = _get(c, user, f"plan-versions/{vid}/geometry").json()["doc"]["objects"]
        assert (body["anchor_ref"] is not None) is shown and body["position"] == lamp["position"], user


def test_a_device_whose_area_belongs_to_a_denied_building_is_on_no_other_map(bulk_app):
    """Its mark is on a floor he may see, and the home mapping says that it belongs to the denied building, while the area decides (AREA-RULE-2830)."""
    app, s, c, _fake = bulk_app
    ids = _site(c, app)
    _place(c, ids["fB"], "light.office")
    _multi_on(c)  # before the mark: the check of the switch refuses a device that the map and the mapping put in two buildings
    _place(c, ids["fB"], "light.lobby")
    for user in ("whole", "outa"):
        bind(c, s, user, "site_admin", "installation", "*")
    _deny(app, "outa", "site_admin", ("building", ids["A"]))

    def seen(user: str) -> tuple[bool, bool]:
        text = _get(c, user, f"floors/{ids['fB']}/map").text
        return '"light.lobby"' in text, '"light.office"' in text

    assert seen("outa") == (True, True), "the mark decides, unless the setting says otherwise"
    assert c.put(f"{API}/home/area-rule", json={"mode": "area"}).status_code == 200
    assert seen("outa") == (False, True)
    assert seen("whole") == (True, True)
    assert c.put(f"{API}/home/multi-building", json={"enabled": False}).status_code == 200
    assert seen("outa") == (False, True), "the switch is off: the area decides about what is denied as before"
    assert seen("whole") == (True, True)


def test_the_map_offers_no_control_that_is_refused(plans):
    """The operating alone is denied on floor 2: he sees the device on the map of floor 3 as well, without its controls."""
    w, c, floor = plans, plans["c"], plans["ids"]["floor3"]
    _place(c, floor, "light.lobby")
    bind(c, w["s"], "sees", "site_admin", "installation", "*")
    _deny(w["app"], "sees", _role(c, "הפעלה בלבד", "map.read", sensitive=("ha.entity.control",)), ("floor", w["ids"]["floor2"]))
    acts = {user: {a["resource_id"]: bool(a["entity"]["actions"]) for a in _get(c, user, f"floors/{floor}/map").json()["anchors"] if a["resource_type"] == "ha_entity"}
            for user in ("whole", "sees")}
    assert acts == {"whole": {"light.lobby": True, "light.lobby_spot": True}, "sees": {"light.lobby": False, "light.lobby_spot": True}}


def test_the_push_socket_sends_nothing_of_the_denied_place(house):
    c = house["c"]

    def pushed(user: str) -> set[str]:
        out: list[str] = []
        with c.websocket_connect(f"{API}/ha/ws", headers=as_user(user)) as ws:
            for eid in ("light.lobby", "light.lobby_spot", "light.garden"):
                for state in ("on", "off"):
                    assert c.post(f"{API}/ha/dev/states", json={"states": [{"entity_id": eid, "state": state}]}).status_code == 200
            while out.count("light.garden") < 2:
                msg = json.loads(ws.receive_text())
                if msg["type"] == "entity_state_changed":
                    out.append(msg["payload"]["entity"]["entity_id"])
        return set(out)

    assert pushed("whole") == {"light.lobby", "light.lobby_spot", "light.garden"}
    assert pushed("but2") == {"light.lobby_spot", "light.garden"}


# ---------------------------------------------------------------- events and alerts

@pytest.fixture()
def told(house):
    """One event and one alert of a rule about each light."""
    w, c = house, house["c"]
    now = dt.datetime.now(dt.timezone.utc) - dt.timedelta(seconds=60)
    r = c.post(f"{API}/rules", json={"name": "כל האירועים", "trigger": {"types": ["other"]}, "scope": {}, "window": {}, "cooldown_s": 0, "actions": []})
    assert r.status_code == 201, r.text
    with w["app"].state.db.connection() as conn:
        for n, eid in enumerate(("light.lobby", "light.lobby_spot", "light.garden")):
            at = (now + dt.timedelta(seconds=n)).strftime("%Y-%m-%dT%H:%M:%SZ")
            conn.execute("INSERT INTO events(id, source, raw_type, type, camera_id, channel, occurred_at, received_at, state, count, severity, confidence, details_json, "
                         "dedup_key, created_at) VALUES (?,'ha','x','other',NULL,1,?,?,'none',1,'info','measured',?,?,?)",
                         (f"e-{eid}", at, at, json.dumps({"entity_id": eid, "name": eid, "from": "off", "to": "on"}), f"t:{eid}", at))
            conn.execute("INSERT INTO rule_alerts(id, rule_id, event_id, camera_id, entity_id, fired_at, occurred_at, reasons_json, message) "
                         "VALUES (?,?,?,NULL,?,?,?,'[]','x')", (f"a-{eid}", r.json()["id"], f"e-{eid}", eid, at, at))
    return w


def test_the_events_of_the_denied_place_are_not_shown(told):
    w, c = told, told["c"]
    _place(c, w["ids"]["floor3"], "light.lobby")  # beside the spot as well: near enough to be told with it
    for user, shown in (("whole", {"light.lobby", "light.lobby_spot", "light.garden"}), ("but2", {"light.lobby_spot", "light.garden"})):
        assert {e["id"] for e in _get(c, user, "events").json()["events"]} == {f"e-{e}" for e in shown}, user
        around = _get(c, user, "events/e-light.lobby_spot/correlation").text
        assert ("light.lobby" in _ids(around)) is ("light.lobby" in shown), user
    _get(c, "but2", "events/e-light.lobby/correlation", 404)
    _get(c, "but2", "events/e-light.garden/correlation")


def test_the_alerts_of_the_denied_place_do_not_reach_him(told):
    w, c = told, told["c"]
    for user, shown in (("whole", {"light.lobby", "light.lobby_spot", "light.garden"}), ("but2", {"light.lobby_spot", "light.garden"})):
        got = _get(c, user, "rules/alerts").json()
        assert {a["entity_id"] for a in got["alerts"]} == shown and got["unacked"] == len(shown), user
        with w["app"].state.db.connection(mode="read") as conn:
            reach = Reach(conn, principal_of(f"dev-{user}"))
            for eid in ("light.lobby", "light.lobby_spot", "light.garden"):
                rule = {"subject_kind": "entity", "subject_id": eid, "category": "general", "origin": {"events_scope": True, "alert_id": f"a-{eid}", "entity_id": eid}}
                assert reach.can_see(rule) is (eid in shown), (user, eid, "a rule's alert")
                assert reach.can_see({"subject_kind": "entity", "subject_id": eid, "category": "general", "origin": {}}) is (eid in shown), (user, eid, "the device's own")
                plan = {"subject_kind": "schedule", "subject_id": "s1", "category": "general", "origin": {"entity_ids": [eid]}}
                assert reach.can_see(plan) is (eid in shown), (user, eid, "a schedule's")
            assert reach.can_see({"subject_kind": "schedule", "subject_id": "s1", "category": "general", "origin": {}}), "a schedule that names no device"
    assert c.post(f"{API}/rules/alerts/a-light.lobby/ack", headers=as_user("but2")).status_code == 404
    assert c.post(f"{API}/rules/alerts/a-light.garden/ack", headers=as_user("but2")).status_code == 200
    assert c.post(f"{API}/rules/alerts/a-light.lobby/ack", headers=as_user("whole")).status_code == 200


# ---------------------------------------------------------------- the lists of automations and schedules

def test_the_automations_of_the_denied_place_are_not_listed(items):
    w, c = items, items["c"]
    _automation(w["app"], w["fake"], "automation.pd_office", "1790000000407", [_call("light.turn_off", "light.office")], "PD office")
    _automation(w["app"], w["fake"], "automation.pd_hall", "1790000000408", [_call("light.turn_off", "light.hall")], "PD hall")
    _script(w["app"], w["fake"], "pd_wait", [{"delay": {"seconds": 1}}], alias="PD wait")

    def named(user: str) -> dict[str, dict]:
        return {i["name"]: i for i in _get(c, user, "automations", limit=500).json()["items"]}

    whole, seen = named("whole"), named("but2")
    assert {"PD office", "PD hall", "PD wait"} <= set(whole)
    assert "PD office" not in seen and {"PD hall", "PD wait"} <= set(seen), "an item that names no device stays"
    with w["app"].state.db.connection(mode="read") as conn:
        configs = dict(conn.execute("SELECT entity_id, config_json FROM ha_config_items").fetchall())
        for name in set(whole) - set(seen):
            assert "light.office" in (configs.get(whole[name]["entity_id"]) or ""), (name, "nothing else is lost")
        reach = {i: [door_automation.manage_reach(conn, principal_of(f"dev-{u}"), i) for u in ("whole", "but2")] for i in ("1790000000407", "1790000000408")}
    assert reach == {"1790000000407": ["installation", None], "1790000000408": ["installation", "installation"]}


def test_a_schedule_follows_the_place_of_its_devices(items, monkeypatch):
    w = items
    monkeypatch.setattr(schedule_view, "item_entities", lambda core: core["ids"])
    with w["app"].state.db.connection(mode="read") as conn:
        for user, office in (("whole", True), ("but2", False)):
            ctx = schedule_view.Ctx(conn, principal_of(f"dev-{user}"))
            got = [schedule_view.is_visible(ctx, {"ids": ids}) for ids in (["light.office"], ["light.hall"], ["light.hall", "light.office"], [])]
            assert got == [office, True, office, True], user
            trashed = [ctx.access.holds_trashed("schedule.manage", json.dumps([{"entity_id": e}])) for e in ("light.office", "light.hall")]
            assert trashed == [office, True], user


# ---------------------------------------------------------------- nobody else loses anything

def test_the_deny_of_a_deleted_floor_takes_nothing(house):
    """Nothing stands on a floor that was deleted: the building as a whole is his again."""
    w, c = house, house["c"]
    whole = {"scope": "building", "id": "*", "kind": "lights_off"}
    assert c.get(f"{API}/devices/actions/preview", params=whole, headers=as_user("but2")).status_code == 403
    with w["app"].state.db.connection() as conn:
        conn.execute("UPDATE map_anchors SET effective_to = ? WHERE floor_id = ?", (now_iso(), w["ids"]["floor2"]))
        conn.execute("UPDATE floors SET deleted_at = ? WHERE id = ?", (now_iso(), w["ids"]["floor2"]))
        assert ha_scope.visible_floors(conn, principal_of("dev-but2"), "ha.entity.control") == (True, set())
    assert c.get(f"{API}/devices/actions/preview", params=whole, headers=as_user("but2")).status_code == 200


def test_without_a_deny_every_holder_keeps_everything(house):
    """Every permission of the built-in roles: a holder of the whole installation without a deny is not narrowed, and a person of one floor
    holds that floor."""
    w, c = house, house["c"]
    roles = ("viewer", "operator", "editor", "site_admin", "system_admin")
    for n, role in enumerate(roles):
        bind(c, w["s"], f"all{n}", role, "installation", "*")
        bind(c, w["s"], f"one{n}", role, "floor", w["ids"]["floor2"])
    checked = 0
    with w["app"].state.db.connection(mode="read") as conn:
        for n, role in enumerate(roles):
            whole, one = principal_of(f"dev-all{n}"), principal_of(f"dev-one{n}")
            for permission in ROLES[role]:
                if authorize(conn, whole, permission, INSTALLATION).allowed:
                    assert ha_scope.visible_floors(conn, whole, permission) == (True, set()), (role, permission)
                    checked += 1
                wide, floors = ha_scope.visible_floors(conn, one, permission)
                assert not wide and not floors.everywhere and set(floors) <= {w["ids"]["floor2"]}, (role, permission)
    assert checked > 50
    with w["app"].state.db.connection(mode="read") as conn:
        for user in ("whole", "all0", "one0"):
            for permission in ("events.read", "entity.state.read", "devices.read"):
                assert ha_scope.out_of_reach(conn, principal_of(f"dev-{user}"), permission) == frozenset(), (user, permission)


def test_a_person_of_one_floor_is_refused_as_before(house):
    w, c = house, house["c"]
    bind(c, w["s"], "tom", "operator", "floor", w["ids"]["floor3"])
    assert _do(c, "tom", "light.lobby_spot").status_code == 202
    assert _do(c, "tom", "light.lobby").status_code == 403
    assert _denied_rows(w["app"], "tom") == [("ha.entity.control", "installation", "*", "no_binding")]


def test_a_room_that_two_floors_share_follows_a_deny_on_either():
    floors = ha_scope.FloorSet({"f3"})
    floors.everywhere, floors.denied, floors.mapped_out = True, frozenset({"f2"}), frozenset({"light.area"})
    placed = {"light.shared": [{"floor_id": "f3", "share_floors": ["f2", "f3"]}], "light.two": [{"floor_id": "f2"}, {"floor_id": "f3"}], "light.three": [{"floor_id": "f3"}]}
    seen = {e for e in (*placed, "light.none", "light.area") if ha_scope.entity_visible(False, floors, placed, e)}
    assert bool(floors) and seen == {"light.three", "light.none"}
