"""SCHEDULE-AREA-TARGET-2850 with FLOOR-SUBAREAS-2850: a schedule on a sub-area. The ground floor of the schedules tests has a living room, a gym and a yard."""
from __future__ import annotations

from typing import Any

import pytest
from schedules_fixture import *  # noqa: F401,F403
from schedules_fixture import as_user, grant, place, seed_tree
from test_schedule_area_target_api_2850 import API, ask, spec
from test_schedule_area_target_events_2850 import notices, runs, world  # noqa: F401 - fixture
from test_schedule_area_target_order_2850 import HOUR, LIGHT, away, home, late, light, ran  # noqa: F401 - fixture
from test_schedule_area_target_writes_2850 import aim, info, made, on_place, one, sent

from smplwise.services import floor_sub_areas

PUMP = ("switch.garden_pump", "turn_on")


def divide(app, floor: str, name: str, *rooms: str) -> str:
    with app.state.db.connection() as conn:
        sid = floor_sub_areas.create(conn, floor, name, None)
        if rooms:
            floor_sub_areas.move(conn, sid, list(rooms), None)
        return sid


def offered(c, user: str | None = None) -> dict[str, dict[str, Any]]:
    r = c.get(f"{API}/schedules/targets/places", headers=as_user(user) if user else {})
    assert r.status_code == 200, r.text
    return {p["id"]: p for p in r.json()["places"]}


def test_a_sub_area_is_offered_between_its_floor_and_its_rooms(sched_app):  # noqa: F811
    app, _s, c, _fake, _tr = sched_app
    west, empty = divide(app, "sch_ground", "West wing", "sch_living", "sch_gym"), divide(app, "sch_ground", "Empty")
    places = offered(c)
    assert {k: places[west][k] for k in ("kind", "name", "parent_id", "counts")} == {"kind": "sub_area", "name": "West wing", "parent_id": "sch_ground", "counts": {}}
    assert [places[r]["parent_id"] for r in ("sch_living", "sch_gym", "sch_yard", "sch_bedrooms")] == [west, west, "sch_ground", "sch_upper"]
    assert empty not in places
    r = ask(c, spec(("sub_area", west), kinds=("lighting",)))
    assert r.status_code == 200, r.text
    assert [p["name"] for p in r.json()["places"]] == ["West wing"] and LIGHT in {m["entity_id"] for m in r.json()["members"]}


def test_whoever_manages_one_floor_is_offered_its_sub_areas_only(sched_app):  # noqa: F811
    app, _s, c, _fake, _tr = sched_app
    floor = seed_tree(c)["floor2"]
    place(c, floor, "climate.bedroom_1")
    grant(c, "dana", "Floor schedules", ["schedule.view", "devices.read", "devices.control"], ["schedule.manage"], "floor", floor)
    west, east = divide(app, "sch_ground", "West wing", "sch_living"), divide(app, "sch_upper", "East wing", "sch_bedrooms")
    places = offered(c, "dana")
    assert west not in places and places["sch_bedrooms"]["parent_id"] == east and places[east]["parent_id"] == "sch_upper"
    assert ask(c, spec(("sub_area", west), kinds=("lighting",)), "dana").status_code == 403


def test_it_is_saved_shown_by_its_name_and_acts_on_the_rooms_it_has_at_the_hour(world, home):  # noqa: F811
    app, _s, c, fake, _tr = world
    west = divide(app, "sch_ground", "West wing", "sch_living")
    sid = made(c, on_place("West", aim(("sub_area", west), kinds=("lighting", "switches"), slots=("on",)), ("13:05:00",)))["id"]
    shown = one(c, sid)["target"]["places"][0]
    assert (shown["kind"], shown["name"], shown["floor_id"], shown["area_ids"]) == ("sub_area", "West wing", "sch_ground", ["sch_living"])
    fake.tick(240)
    with app.state.db.connection() as conn:
        floor_sub_areas.move(conn, west, ["sch_yard"], None)  # joins before the hour
        floor_sub_areas.change(conn, west, None, name="South wing")
    fake.tick(61)
    sent()
    assert (LIGHT, "turn_on") in home and PUMP in home
    assert runs(c, sid) == [(HOUR, "sent")] and one(c, sid)["target"]["places"][0]["name"] == "South wing"


def test_one_that_was_deleted_does_nothing_and_is_said_by_its_name(world, home):  # noqa: F811
    app, _s, c, fake, _tr = world
    west = divide(app, "sch_ground", "West wing", "sch_living")
    sid = made(c, on_place("West", aim(("sub_area", west), kinds=("lighting",), slots=("on",)), ("13:05:00",)))["id"]
    with app.state.db.connection() as conn:
        floor_sub_areas.remove(conn, west)
    fake.tick(301)
    sent()
    assert home == [] and runs(c, sid) == [(HOUR, "gone")] and len(notices(app, "schedule.not_confirmed")) == 1
    assert [(p["name"], p["state"]) for p in info(c, sid)["places"]] == [("West wing", "gone")]


def test_a_later_off_of_a_sub_area_comes_before_a_missed_on_of_its_floor(world, home):  # noqa: F811
    app, s, c, fake, _tr = world
    west = divide(app, "sch_ground", "West wing", "sch_living")
    made(c, on_place("floor", aim(("floor", "sch_ground"), kinds=("lighting", "switches"), slots=("on",)), ("13:05:00",)))
    made(c, on_place("west", aim(("sub_area", west), kinds=("lighting",)), ("13:07:00",)))
    away(app, fake, 600)
    fake.tick(61)
    late(app, s)
    assert light(app) == "off" and (LIGHT, "turn_on") not in home and PUMP in home
    assert [r for _at, r in ran(app)] == ["sent", "nothing"]


@pytest.mark.parametrize("bad", ["gone", "nowhere"])
def test_one_that_is_not_there_is_refused_when_saving(sched_app, bad):  # noqa: F811
    app, _s, c, _fake, _tr = sched_app
    west = divide(app, "sch_ground", "West wing", "sch_living")
    with app.state.db.connection() as conn:
        floor_sub_areas.remove(conn, west)
    assert ask(c, spec(("sub_area", west if bad == "gone" else "nowhere"))).status_code == 422
