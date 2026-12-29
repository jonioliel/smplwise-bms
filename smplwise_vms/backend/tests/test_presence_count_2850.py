"""PRESENCE-COUNT-2850: "who is in the building" for a viewer to whom a part of the building is closed.

The people there are in the total and in a count of their own (`totals.closed`), without a name, a floor or an area; the area line of a room
there says nothing about people. Everyone else reads the same answer as before. Synthetic data only (the helpers of the WHOIN034 tests)."""
from __future__ import annotations

import json

import pytest
from conftest import as_user, bind
from test_area_presence_line_2351 import AREA, dana_in_the_lobby, line, switch_on
from test_area_presence_line_2351 import world as area_world  # noqa: F401 - a fixture
from test_place_deny_2830 import _deny, _role
from test_whoin034_295 import _limits, people, populated, world  # noqa: F401 - fixtures and helpers

API = "/api/v1"


@pytest.fixture()
def house(world, settings):  # noqa: F811
    """dana on floor 2 (a beacon in the lobby), vera on floor 3 (its network), ruth on the site only; `gil` views it all but what a case closes."""
    app, c, ids = world
    populated(c, ids)
    role = _role(c, "נוכחות", "devices.read", sensitive=("presence.view",))
    bind(c, settings, "gil", role, "installation", "*")
    return {"app": app, "c": c, "ids": ids, "role": role, "settings": settings}


def _names(out: dict) -> list[str]:
    return sorted(p["name"] for p in out["people"])


def _adds_up(out: dict) -> bool:
    t = out["totals"]
    return t["inside"] == t["on_floors"] + t["site_only"] + t["hidden"] + t.get("closed", 0)


def test_a_closed_floor_is_counted_without_names_and_without_the_floor(house):
    c, ids = house["c"], house["ids"]
    _deny(house["app"], "gil", house["role"], ("floor", ids["floor2"]))
    out = people(c, "gil")
    assert out["totals"] == {"inside": 3, "named": 2, "hidden": 0, "on_floors": 1, "site_only": 1, "closed": 1} and _adds_up(out)
    assert _names(out) == ["ruth", "vera"] and [f["floor_id"] for f in out["floors"]] == [ids["floor3"]]
    text = json.dumps(out, ensure_ascii=False)
    assert all(word not in text for word in ("dana", "לובי", ids["floor2"], ids["lobby"]))


def test_a_closed_building_takes_all_its_floors_and_the_site_only_person_stays(house):
    _deny(house["app"], "gil", house["role"], ("building", house["ids"]["building"]))
    out = people(house["c"], "gil")
    assert out["totals"] == {"inside": 3, "named": 1, "hidden": 0, "on_floors": 0, "site_only": 1, "closed": 2} and _adds_up(out)
    assert _names(out) == ["ruth"] and out["floors"] == []


def test_a_person_who_asked_not_to_appear_is_counted_once_as_before(house):
    c = house["c"]
    _deny(house["app"], "gil", house["role"], ("floor", house["ids"]["floor2"]))
    assert c.put(f"{API}/presence/people/me", json={"opted_out": True}, headers=as_user("dana")).status_code == 200
    out = people(c, "gil")
    assert out["totals"] == {"inside": 3, "named": 2, "hidden": 1, "on_floors": 1, "site_only": 1} and _adds_up(out)


def test_counts_only_mode_keeps_the_same_numbers(house):
    c = house["c"]
    _deny(house["app"], "gil", house["role"], ("floor", house["ids"]["floor2"]))
    assert c.put(f"{API}/presence/settings", json={"people": {"show_names": False}}).status_code == 200
    out = people(c, "gil")
    assert out["people"] == [] and out["totals"] == {"inside": 3, "named": 0, "hidden": 0, "on_floors": 1, "site_only": 1, "closed": 1}


def test_a_holder_of_the_building_reads_the_count_and_a_holder_of_another_floor_does_not(house):
    app, c, ids, role = house["app"], house["c"], house["ids"], house["role"]
    bind(c, house["settings"], "bea", role, "building", ids["building"])
    bind(c, house["settings"], "flo", role, "floor", ids["floor3"])
    for user in ("bea", "flo"):
        _deny(app, user, role, ("floor", ids["floor2"]))
    bea, flo = people(c, "bea"), people(c, "flo")
    assert bea["totals"] == {"inside": 2, "named": 1, "hidden": 0, "on_floors": 1, "site_only": 0, "closed": 1} and _names(bea) == ["vera"]
    assert flo["totals"] == {"inside": 1, "named": 1, "hidden": 0, "on_floors": 1, "site_only": 0} and _names(flo) == ["vera"]


def test_a_viewer_with_nothing_closed_reads_the_answer_as_before(house):
    out = people(house["c"], "gil")
    assert out["totals"] == {"inside": 3, "named": 3, "hidden": 0, "on_floors": 2, "site_only": 1} and _names(out) == ["dana", "ruth", "vera"]
    assert out["totals"] == people(house["c"])["totals"]


def test_the_audit_row_has_the_count_and_no_name(house):
    _deny(house["app"], "gil", house["role"], ("floor", house["ids"]["floor2"]))
    people(house["c"], "gil")
    with house["app"].state.db.connection(mode="read") as conn:
        rows = [r[0] for r in conn.execute("SELECT details_json FROM audit_log WHERE action = 'presence.people.view'")]
    assert [json.loads(r).get("closed") for r in rows] == [1] and "dana" not in rows[0]


def test_the_line_of_a_room_on_a_closed_floor_says_nothing_about_people(area_world, settings):  # noqa: F811
    app, c, ids = area_world
    dana_in_the_lobby(c, ids)
    switch_on(c)
    role = _role(c, "נוכחות", "devices.read", sensitive=("presence.view",))
    bind(c, settings, "gil", role, "installation", "*")
    assert line(c, "gil").json()["people"]["count"] == 1 and line(c, "sam").json()["people"]["count"] == 1  # sam: a count without names
    _deny(app, "gil", role, ("floor", ids["floor2"]))
    _deny(app, "sam", "site_admin", ("floor", ids["floor2"]))
    for user in ("gil", "sam"):
        r = line(c, user, AREA)
        assert r.status_code == 200 and r.json()["people"] is None, user
