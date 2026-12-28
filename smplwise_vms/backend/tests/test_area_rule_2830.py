"""AREA-RULE-2830: a device that is marked on the map of a floor a person may use, while its area belongs to a floor or a building that is
denied to him. The mark decides, whichever way he holds the permission; an installation setting lets the area decide instead.
Fakes only: nothing leaves the process."""
from __future__ import annotations

import json

import pytest
from conftest import as_user, bind, enable_search
from insight215_fixtures import entity
from test_building_scope_control_2351 import _site
from test_building_scope_single_2351 import _multi_on
from test_devices import bulk_app, dev_app  # noqa: F401 - fixtures
from test_place_deny_2830 import _deny, _do, _get, _group, _place, _role
from test_plan_geometry_binding import OBJ

from smplwise.services import building_scope, door_authority, ha_scope, revocation
from smplwise.services.access_grants import principal_of

API = "/api/v1"


def _rule(c, mode: str, headers: dict | None = None):
    return c.put(f"{API}/home/area-rule", json={"mode": mode}, headers=headers or {})


@pytest.fixture()
def two(bulk_app):
    """The lobby light and the front lock belong to building A by their area and are marked on the floor of building B; the garden light
    belongs to A and is marked nowhere; the office light belongs to B. Each person holds the permission in another way, with A denied."""
    app, s, c, fake = bulk_app
    ids = _site(c, app)
    _multi_on(c)
    with app.state.db.connection() as conn:
        site = conn.execute("SELECT site_id FROM buildings WHERE id = ?", (ids["A"],)).fetchone()[0]
        at = "2026-11-02T10:00:00Z"
        conn.execute("INSERT INTO events(id, source, raw_type, type, camera_id, channel, occurred_at, received_at, state, count, severity, confidence, details_json, dedup_key, "
                     "created_at) VALUES ('e-light.lobby','ha','x','other',NULL,1,?,?,'none',1,'info','measured',?,'t:lobby',?)",
                     (at, at, json.dumps({"entity_id": "light.lobby", "name": "light.lobby", "from": "off", "to": "on"}), at))
    enable_search(c)
    _place(c, ids["fB"], "light.lobby", "lock.front")
    for user, scope in (("whole", ("installation", "*")), ("site", ("site", site)), ("floor", ("floor", ids["fB"])), ("both", ("building", ids["B"]))):
        bind(c, s, user, "site_admin", *scope)
        _deny(app, user, "site_admin", ("building", ids["A"]))
    bind(c, s, "free", "site_admin", "floor", ids["fB"])
    return {"app": app, "s": s, "c": c, "fake": fake, "ids": ids, "site": site}


def _doors(c) -> None:
    """The doors follow the mark as every other device (AREA-RULE-DOORS-2830: by default they do not)."""
    assert c.put(f"{API}/home/area-rule-doors", json={"mode": "map"}).status_code == 200


WHERE = ("map", "search", "page", "list", "action")
PEOPLE = ("whole", "site", "floor", "both")


def _seen(w, user: str, eid: str) -> dict[str, bool]:
    """Everywhere the rule is asked: the map, the search, the device's own page, the list, the action."""
    c = w["c"]
    listed = c.get(f"{API}/devices/items", params={"kind": "lights"}, headers=as_user(user))
    assert listed.status_code == 200, listed.text
    found = c.get(f"{API}/search", params={"q": eid}, headers=as_user(user))
    assert found.status_code == 200, found.text
    return {"map": f'"{eid}"' in _get(c, user, f"floors/{w['ids']['fB']}/map").text,
            "search": f'"{eid}"' in json.dumps(found.json()["results"]),  # the answer repeats the question
            "page": c.get(f"{API}/ha/entities/{eid}", headers=as_user(user)).status_code == 200,
            "list": f'"{eid}"' in listed.text,
            "action": _do(c, user, eid).status_code == 202}


@pytest.mark.parametrize("user", PEOPLE)
def test_the_mark_on_an_allowed_floor_decides_for_every_kind_of_holder(two, user):
    assert _seen(two, user, "light.lobby") == dict.fromkeys(WHERE, True)


@pytest.mark.parametrize("user", PEOPLE)
def test_with_the_setting_the_area_decides_for_every_kind_of_holder(two, user):
    assert _rule(two["c"], "area").status_code == 200
    assert _seen(two, user, "light.lobby") == dict.fromkeys(WHERE, False)
    assert "light.lobby" not in [p["data"]["entity_id"] for p in two["fake"].calls]
    assert _seen(two, "free", "light.lobby") == dict.fromkeys(WHERE, True), "nothing is denied to this one"


def test_the_stored_events_follow_the_same_rule(two):
    app, c = two["app"], two["c"]

    def hidden(user: str) -> bool:
        with app.state.db.connection(mode="read") as conn:
            return "light.lobby" in ha_scope.events_hidden(conn, principal_of(f"dev-{user}"), "events.read")

    listed = lambda: "e-light.lobby" in {e["id"] for e in _get(c, "whole", "events?date=2026-11-02").json()["events"]}  # noqa: E731
    assert listed() and not any(hidden(u) for u in (*PEOPLE, "free"))
    assert _rule(c, "area").status_code == 200
    assert not listed() and all(hidden(u) for u in PEOPLE) and not hidden("free")


@pytest.mark.parametrize("mode", ["map", "area"])
def test_a_device_that_is_marked_nowhere_follows_its_area_as_before(two, mode):
    assert _rule(two["c"], mode).status_code == 200
    for user in PEOPLE:
        assert _do(two["c"], user, "light.garden").status_code == 403, user


@pytest.mark.parametrize("mode", ["map", "area"])
def test_a_mark_on_a_denied_floor_too_is_still_refused(two, mode):
    """A second mark, in the denied building: the deny of the place wins for a holder of the whole installation."""
    c = two["c"]
    assert _rule(c, mode).status_code == 200
    _place(c, two["ids"]["fA"], "light.lobby")
    assert _do(c, "whole", "light.lobby").status_code == 403


def _switch(two, eid: str) -> None:
    """A switch in the lobby, which belongs to building A by its area; marked nowhere."""
    with two["app"].state.db.connection() as conn:
        entity(conn, eid, eid, area="lobby", state="on")


def _wire(c, two, eid: str, user: str | None):
    """The switch as the one of a lighting circuit on the plan of building B: save and publish."""
    h = as_user(user) if user else {}
    vid = c.get(f"{API}/floors/{two['ids']['fB']}/map").json()["plan"]["id"]
    g = c.get(f"{API}/plan-versions/{vid}/geometry?draft=true").json()
    lamp = OBJ("o-lamp", item="light.ceiling", z_m=2.5, size={"w_m": 0.4, "d_m": 0.4, "h_m": 0.1})  # a structure of circuits alone is not published
    circuit = {"id": "k1", "name": "אולם", "switch_entity_id": eid, "member_ids": [], "color_token": "circuit-1", "power_w": 0}
    r = c.put(f"{API}/plan-versions/{vid}/geometry", json={"doc": dict(g["doc"], objects=[lamp], circuits=[circuit]), "base_revision": g["geometry"]["revision"]}, headers=h)
    return r if r.status_code != 200 else c.post(f"{API}/plan-versions/{vid}/geometry/publish", headers=h)


@pytest.mark.parametrize("mode", ["map", "area"])
def test_a_circuit_is_wired_by_who_reaches_the_switch(two, mode):
    c = two["c"]
    assert _rule(c, mode).status_code == 200
    _switch(two, "switch.hall")
    r = _wire(c, two, "switch.hall", "whole")
    assert r.status_code == 403, r.text
    assert [x["reason"] for x in r.json()["details"]["circuits"]] == ["entity_placement_required"]
    assert _do(c, "whole", "switch.hall", "switch.turn_off").status_code == 403
    # wired by the administrator it is a mark as any other: the rule decides
    assert _wire(c, two, "switch.hall", None).status_code == 200
    assert _do(c, "whole", "switch.hall", "switch.turn_off").status_code == (202 if mode == "map" else 403)


def test_a_mark_is_made_by_who_operates_the_device(two):
    """The deny takes the operation alone: he sees the device, and does not put it on a floor of his."""
    app, c, s = two["app"], two["c"], two["s"]
    operate = _role(c, "הפעלה", "devices.control", sensitive=("ha.entity.control",))
    bind(c, s, "hand", "site_admin", "installation", "*")
    _deny(app, "hand", operate, ("building", two["ids"]["A"]))
    put = lambda user: c.post(f"{API}/floors/{two['ids']['fB']}/anchors", json={"resource_type": "ha_entity", "resource_id": "light.garden", "x": 0.4, "y": 0.4},  # noqa: E731
                              headers=as_user(user) if user else {})
    assert c.get(f"{API}/ha/entities/light.garden", headers=as_user("hand")).status_code == 200
    r = put("hand")
    assert r.status_code == 403 and r.json()["details"]["reason"] == "entity_placement_required", r.text
    assert _do(c, "hand", "light.garden").status_code == 403
    assert put(None).status_code == 201
    assert _do(c, "hand", "light.garden").status_code == 202, "marked by the administrator: the mark decides"


def test_a_group_follows_the_rule_of_its_members(two):
    c = two["c"]
    _group(two["app"], "light.office", "light.lobby")
    assert _do(c, "whole", "light.office").status_code == 202
    _group(two["app"], "light.office", "light.lobby")  # the fake answered the action with a state that lists no members
    assert _rule(c, "area").status_code == 200
    assert _do(c, "whole", "light.office").status_code == 403


def test_opening_a_lock_follows_the_same_rule(two):
    app, c, s = two["app"], two["c"], two["s"]
    _doors(c)
    keys = _role(c, "פתיחה", "devices.read", sensitive=("door.unlock",))
    for user, scope in (("whole", ("installation", "*")), ("site", ("site", two["site"])), ("floor", ("floor", two["ids"]["fB"]))):
        bind(c, s, user, keys, *scope)
        _deny(app, user, keys, ("building", two["ids"]["A"]))

    def may(user: str) -> tuple[bool, bool]:
        with app.state.db.connection() as conn:
            who = principal_of(f"dev-{user}")
            allow, _deny_row = door_authority._unlock_decisions(conn, who, ["lock.front"])
            return allow is not None, ha_scope.entity_allowed(conn, who, "lock.front", "door.unlock")

    assert {u: may(u) for u in ("whole", "site", "floor")} == dict.fromkeys(("whole", "site", "floor"), (True, True))
    assert _rule(c, "area").status_code == 200
    assert {u: may(u) for u in ("whole", "site", "floor")} == dict.fromkeys(("whole", "site", "floor"), (False, False))


def test_the_setting_is_an_administrators_and_audited_and_open_screens_follow(two):
    app, c = two["app"], two["c"]
    assert _rule(c, "area", headers=as_user("whole")).status_code == 403
    m = c.get(f"{API}/sites/{two['site']}/mapping").json()
    assert (m["area_rule"], m["can_set_reach"]) == ("map", True)
    gen = revocation.generation("dev-whole")
    assert _rule(c, "area").json() == {"mode": "area"}
    assert revocation.generation("dev-whole") > gen
    with app.state.db.connection() as conn:
        row = conn.execute("SELECT details_json FROM audit_log WHERE action = 'security.area_rule' ORDER BY rowid DESC LIMIT 1").fetchone()
        assert json.loads(row[0]) == {"mode": "area", "was": "map", "multi_building": True}
        assert building_scope.area_rule(conn) == "area"
    assert _rule(c, "anything").status_code == 422
    assert c.get(f"{API}/sites/{two['site']}/mapping").json()["area_rule"] == "area"


# ---- what an area gives is a matter of two settings; what a deny takes is not

STATES = {"on": (), "off": (("multi-building", {"enabled": False}),), "on again": (("multi-building", {"enabled": False}), ("multi-building", {"enabled": True})),
          "map only": (("building-reach", {"mode": "map"}),), "area": (("area-rule", {"mode": "area"}),),
          "off, area": (("area-rule", {"mode": "area"}), ("multi-building", {"enabled": False})),
          "map only, area": (("area-rule", {"mode": "area"}), ("building-reach", {"mode": "map"}))}


@pytest.fixture()
def table(two):
    """`two`, with a device that is only marked in A, a lock that belongs to A by its area alone, a system administrator with the same deny, and four people
    without any; everybody also holds the keys the way he holds the rest."""
    app, s, c, ids = two["app"], two["s"], two["c"], two["ids"]
    _doors(c)
    with app.state.db.connection() as conn:
        entity(conn, "light.marked", "light.marked", state="on")
        entity(conn, "lock.back", "lock.back", area="lobby", state="locked")
    _place(c, ids["fA"], "light.marked")
    keys = _role(c, "פתיחה", "devices.read", sensitive=("door.unlock",))
    bind(c, s, "root", "system_admin", "installation", "*")
    _deny(app, "root", "system_admin", ("building", ids["A"]))
    where = {"whole": ("installation", "*"), "root": ("installation", "*"), "site": ("site", two["site"]), "floor": ("floor", ids["fB"]), "both": ("building", ids["B"])}
    free = {"free-whole": ("installation", "*"), "free-site": ("site", two["site"]), "free-a": ("building", ids["A"]), "free-b": ("floor", ids["fB"])}
    for user, scope in free.items():
        bind(c, s, user, "site_admin", *scope)
    for user, scope in {**where, **free}.items():
        bind(c, s, user, keys, *scope)
        if user in where:
            _deny(app, user, keys, ("building", ids["A"]))
    return two


LIGHTS, LOCKS = ("light.garden", "light.marked", "light.lobby", "light.office"), ("lock.back", "lock.front")


def _reached(w, user: str) -> set[str]:
    """What this person sees and operates, and the locks he may open; every way of asking gives one answer."""
    c, out = w["c"], set()
    for eid in LIGHTS:
        assert c.post(f"{API}/ha/dev/states", json={"states": [{"entity_id": eid, "state": "on", "attributes": {}}]}).status_code == 200
        seen, done = c.get(f"{API}/ha/entities/{eid}", headers=as_user(user)).status_code == 200, _do(c, user, eid).status_code == 202
        assert seen == done, (user, eid)
        out |= {eid} if done else set()
    with w["app"].state.db.connection() as conn:
        who = principal_of(f"dev-{user}")
        for eid in LOCKS:
            opens = door_authority._unlock_decisions(conn, who, [eid])[0] is not None
            assert opens == ha_scope.entity_allowed(conn, who, eid, "door.unlock"), (user, eid)
            out |= {eid} if opens else set()
    return out


@pytest.mark.parametrize("state", STATES)
def test_a_deny_takes_by_the_area_whatever_the_settings_say(table, state):
    c = table["c"]
    assert c.put(f"{API}/home/multi-building/review", json={"mode": "skip"}).status_code == 200
    for path, body in STATES[state]:
        r = c.put(f"{API}/home/{path}", json=body)
        assert r.status_code == 200, r.text
    gives = {"light.office"} if state in ("on", "on again", "area") else set()  # by its area alone, in B
    marked = set() if "area" in state else {"light.lobby", "lock.front"}  # the mark in B decides, or the area in A
    assert {u: _reached(table, u) for u in ("whole", "root", "site", "both", "floor")} == {
        "whole": {"light.office"} | marked, "root": {"light.office"} | marked, "site": gives | marked, "both": gives | marked, "floor": marked}
    # nobody without a deny loses anything: the whole installation always, a place by its marks, and by the areas while the mapping gives them
    in_a = {"light.garden", "light.lobby", "lock.back", "lock.front"} if gives else set()
    assert {u: _reached(table, u) for u in ("free-whole", "free-site", "free-a", "free-b")} == {
        "free-whole": {*LIGHTS, *LOCKS}, "free-site": {"light.marked", "light.lobby", "lock.front"} | in_a | gives, "free-a": {"light.marked"} | in_a,
        "free-b": {"light.lobby", "lock.front"}}


def test_with_the_mapping_off_an_area_that_moves_still_reaches_the_open_screens(two):
    app, c, ids = two["app"], two["c"], two["ids"]
    assert c.put(f"{API}/home/multi-building", json={"enabled": False}).status_code == 200
    gen = revocation.generation("dev-whole")
    assert c.put(f"{API}/floors/{ids['fB']}/home-link", json={"areas": {"garden": "include"}}).status_code == 200
    assert revocation.generation("dev-whole") > gen
    assert _do(c, "whole", "light.garden").status_code == 202, "its area belongs to B now"
    gen = revocation.generation("dev-whole")
    assert _rule(c, "area").status_code == 200
    assert revocation.generation("dev-whole") > gen
    with app.state.db.connection() as conn:
        before = building_scope.reach_snapshot(conn)
        conn.execute("UPDATE ha_entities SET area_id = 'lobby' WHERE entity_id = 'light.office'")
        gen = revocation.generation("dev-whole")
        assert building_scope.registry_moved(conn, before) == ["light.office"]
    assert revocation.generation("dev-whole") > gen
    assert _do(c, "whole", "light.office").status_code == 403


def test_the_setting_never_travels_in_a_backup():
    from smplwise.services import backup

    assert building_scope.AREA_RULE_KEY in backup.SETTINGS_KEEP
