"""AREA-RULE-2830: a device that is marked on the map of a floor a person may use, while its area belongs to a floor or a building that is
denied to him. The mark decides, whichever way he holds the permission; an installation setting lets the area decide instead.
Fakes only: nothing leaves the process."""
from __future__ import annotations

import json

import pytest
from conftest import as_user, bind
from test_building_scope_control_2351 import _site
from test_building_scope_single_2351 import _multi_on
from test_devices import bulk_app, dev_app  # noqa: F401 - fixtures
from test_place_deny_2830 import _deny, _do, _get, _group, _place, _role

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
    _place(c, ids["fB"], "light.lobby", "lock.front")
    for user, scope in (("whole", ("installation", "*")), ("site", ("site", site)), ("floor", ("floor", ids["fB"])), ("both", ("building", ids["B"]))):
        bind(c, s, user, "site_admin", *scope)
        _deny(app, user, "site_admin", ("building", ids["A"]))
    bind(c, s, "free", "site_admin", "floor", ids["fB"])
    return {"app": app, "s": s, "c": c, "fake": fake, "ids": ids, "site": site}


PEOPLE = ("whole", "site", "floor", "both")


def _seen(w, user: str, eid: str) -> dict[str, bool]:
    """Everywhere the rule is asked: the map, the device's own page, the list, the action."""
    c = w["c"]
    listed = c.get(f"{API}/devices/items", params={"kind": "lights"}, headers=as_user(user))
    assert listed.status_code == 200, listed.text
    return {"map": f'"{eid}"' in _get(c, user, f"floors/{w['ids']['fB']}/map").text,
            "page": c.get(f"{API}/ha/entities/{eid}", headers=as_user(user)).status_code == 200,
            "list": f'"{eid}"' in listed.text,
            "action": _do(c, user, eid).status_code == 202}


@pytest.mark.parametrize("user", PEOPLE)
def test_the_mark_on_an_allowed_floor_decides_for_every_kind_of_holder(two, user):
    assert _seen(two, user, "light.lobby") == dict.fromkeys(("map", "page", "list", "action"), True)


@pytest.mark.parametrize("user", PEOPLE)
def test_with_the_setting_the_area_decides_for_every_kind_of_holder(two, user):
    assert _rule(two["c"], "area").status_code == 200
    assert _seen(two, user, "light.lobby") == dict.fromkeys(("map", "page", "list", "action"), False)
    assert "light.lobby" not in [p["data"]["entity_id"] for p in two["fake"].calls]
    assert _seen(two, "free", "light.lobby") == dict.fromkeys(("map", "page", "list", "action"), True), "nothing is denied to this one"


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


def test_a_group_follows_the_rule_of_its_members(two):
    c = two["c"]
    _group(two["app"], "light.office", "light.lobby")
    assert _do(c, "whole", "light.office").status_code == 202
    assert _rule(c, "area").status_code == 200
    assert _do(c, "whole", "light.office").status_code == 403


def test_opening_a_lock_follows_the_same_rule(two):
    app, c, s = two["app"], two["c"], two["s"]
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


def test_the_setting_never_travels_in_a_backup():
    from smplwise.services import backup

    assert building_scope.AREA_RULE_KEY in backup.SETTINGS_KEEP
