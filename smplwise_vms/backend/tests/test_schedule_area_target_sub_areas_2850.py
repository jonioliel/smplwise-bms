"""SCHEDULE-AREA-TARGET-2850 with FLOOR-SUBAREAS-2850: a schedule on a sub-area. The ground floor of the schedules tests has a living room, a gym and a yard."""
from __future__ import annotations

from typing import Any

import pytest
from schedules_fixture import *  # noqa: F401,F403
from schedules_fixture import as_user, grant, place, post_json, rid, seed_tree
from test_schedule_area_target_api_2850 import API, ask, spec
from test_schedule_area_target_events_2850 import notices, runs, world  # noqa: F401 - fixture
from test_schedule_area_target_order_2850 import HOUR, LIGHT, away, home, late, light, ran  # noqa: F401 - fixture
from test_schedule_area_target_writes_2850 import aim, edit, floor_manager, info, made, on_place, one, sent

from smplwise.services import backup, floor_sub_areas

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


@pytest.mark.parametrize("kind", ["floor", "sub_area"])
def test_a_floor_that_is_gone_is_said_for_its_sub_area_too(world, home, kind):  # noqa: F811
    app, _s, c, fake, _tr = world
    west = divide(app, "sch_ground", "West wing", "sch_living")
    sid = made(c, on_place("West", aim((kind, "sch_ground" if kind == "floor" else west), kinds=("lighting",), slots=("on",)), ("13:05:00",)))["id"]
    with app.state.db.connection() as conn:
        conn.execute("UPDATE ha_areas SET floor_id = NULL WHERE floor_id = 'sch_ground'")
        conn.execute("UPDATE ha_entities SET ha_floor_id = NULL, ha_floor_name = NULL WHERE ha_floor_id = 'sch_ground'")
        conn.execute("DELETE FROM ha_floors WHERE floor_id = 'sch_ground'")
    fake.tick(301)
    sent()
    assert home == [] and runs(c, sid) == [(HOUR, "gone")] and len(notices(app, "schedule.not_confirmed")) == 1
    assert [(p["name"], p["state"]) for p in info(c, sid)["places"]] == [("Ground floor" if kind == "floor" else "West wing", "gone")]
    item = next(i for i in c.get(f"{API}/schedules/review").json()["items"] if i["schedule"]["id"] == sid)
    assert "place_gone" in item["issues"]


def test_one_that_has_no_rooms_now_is_empty_and_stays_on_its_floor(world, home):  # noqa: F811
    app, _s, c, fake, _tr = world
    west = divide(app, "sch_ground", "West wing", "sch_living")
    sid = made(c, on_place("West", aim(("sub_area", west), kinds=("lighting",), slots=("on",)), ("13:05:00",)))["id"]
    with app.state.db.connection() as conn:
        floor_sub_areas.move(conn, None, ["sch_living"], None)
    shown = one(c, sid)["target"]["places"][0]
    assert (shown["state"], shown["floor_id"], shown["floor_name"], shown["area_ids"]) == ("empty", "sch_ground", "Ground floor", [])
    listed = c.get(f"{API}/schedules", params={"floor": "sch_ground", "limit": 500}).json()["items"]
    assert sid in {x["id"] for x in listed}
    fake.tick(301)
    sent()
    assert home == [] and runs(c, sid) == [(HOUR, "nothing")] and notices(app, "schedule.not_confirmed") == []


@pytest.mark.parametrize("known", [False, True])
def test_a_merge_of_a_backup_points_at_the_sub_area_that_is_here(world, home, settings, known):  # noqa: F811
    """The sub-area was deleted and made again under its name. `known`: the target is still here, and a merge adds nothing to what is here."""
    app, _s, c, _fake, _tr = world
    west = divide(app, "sch_ground", "West wing", "sch_living")
    sid = made(c, on_place("West", aim(("sub_area", west), kinds=("lighting",), slots=("on",)), ("13:05:00",)))["id"]
    with app.state.db.connection() as conn:
        archive = backup.backups_dir(settings) / backup.create(settings, conn)["name"]
    with app.state.db.connection() as conn:
        floor_sub_areas.remove(conn, west)
        if not known:
            conn.execute("DELETE FROM schedule_targets")
    new = divide(app, "sch_ground", "West wing", "sch_living")
    with app.state.db.connection() as conn:
        backup.restore(settings, conn, archive, "merge", "project")
        rows = [r[0] for r in conn.execute("SELECT place_id FROM schedule_target_places").fetchall()]
    assert rows == [west if known else new]
    assert one(c, sid)["target"]["places"][0]["state"] == ("gone" if known else "ready")


def test_a_floor_without_devices_or_rooms_is_found_by_its_floor(world, home):  # noqa: F811
    app, _s, c, _fake, _tr = world
    sid = made(c, on_place("Ground", aim(("floor", "sch_ground"), kinds=("lighting",), slots=("on",)), ("13:05:00",)))["id"]
    with app.state.db.connection() as conn:
        conn.execute("UPDATE ha_entities SET area_id = NULL, area_name = NULL, ha_floor_id = NULL, ha_floor_name = NULL WHERE ha_floor_id = 'sch_ground'")
        conn.execute("UPDATE ha_areas SET floor_id = NULL WHERE floor_id = 'sch_ground'")
    shown = one(c, sid)["target"]["places"][0]
    assert (shown["state"], shown["floor_id"]) == ("empty", "sch_ground")
    assert sid in {x["id"] for x in c.get(f"{API}/schedules", params={"floor": "sch_ground", "limit": 500}).json()["items"]}


def test_only_the_places_that_are_offered_can_be_chosen(world):  # noqa: F811
    app, _s, c, _fake, _tr = world
    floor_manager(c, "dana", "climate.bedroom_1")
    east, west = divide(app, "sch_upper", "East wing", "sch_bedrooms"), divide(app, "sch_ground", "West wing", "sch_living")
    mine = ("sub_area", east)
    for other in (("sub_area", west), ("floor", "sch_ground"), ("area", "sch_living")):
        for kinds in (("heating",), ("climate",), ("lighting",)):
            for places in ((other,), (mine, other)):
                assert ask(c, spec(*places, kinds=kinds), "dana").status_code == 403, (places, kinds)
                draft = on_place("x", aim(*places, kinds=kinds))
                r = post_json(c, "/schedules/preview", {"draft": draft}, as_user("dana"))
                assert not r.json()["valid"] and not any(u["summary"] for u in r.json()["upcoming"])
                assert post_json(c, "/schedules", {"draft": draft, "client_request_id": rid()}, as_user("dana")).status_code == 403
    for kind in ("floor", "sub_area", "area"):
        assert ask(c, spec((kind, "nowhere")), "dana").status_code == 403 and ask(c, spec((kind, "nowhere"))).status_code == 422
    for kinds in (("heating",), ("climate",)):
        assert [p["name"] for p in ask(c, spec(mine, kinds=kinds), "dana").json()["places"]] == ["East wing"]
    r = post_json(c, "/schedules/preview", {"draft": on_place("x", aim(mine))}, as_user("dana"))
    assert r.json()["upcoming"][0]["summary"] == "East wing"
    assert [p["name"] for p in ask(c, spec(("sub_area", west), kinds=("heating",))).json()["places"]] == ["West wing"]


def test_a_place_that_is_in_the_schedule_already_can_stay_when_it_is_edited(world):  # noqa: F811
    app, _s, c, _fake, _tr = world
    floor_manager(c, "dana", "climate.bedroom_1", "climate.bedroom_2")
    sid = made(c, on_place(target=aim(("area", "sch_bedrooms"))), "dana")["id"]
    with app.state.db.connection() as conn:  # its devices moved to another room
        conn.execute("UPDATE ha_entities SET area_id = 'sch_gym', area_name = 'Gym' WHERE area_id = 'sch_bedrooms'")
    more = spec(("area", "sch_bedrooms"), kinds=("climate", "heating"))
    assert ask(c, more, "dana").status_code == 403
    r = post_json(c, "/schedules/targets/preview", {"target": more, "schedule_id": sid}, as_user("dana"))
    assert r.status_code == 200 and r.json()["state"] == "empty", r.text
    assert edit(c, sid, "dana", target=aim(("area", "sch_bedrooms"), kinds=("climate", "heating"))).status_code == 200


def test_the_places_of_a_manager_of_all_but_one_floor(world):  # noqa: F811
    app, _s, c, _fake, _tr = world
    floor = seed_tree(c)["floor2"]
    place(c, floor, "cover.gym_shutter")
    grant(c, "dana", "Schedules", ["schedule.view", "devices.read", "devices.control"], ["schedule.manage"], "installation", "*")
    wing = divide(app, "sch_ground", "Gym wing", "sch_gym")
    assert {"sch_ground", "sch_living", "sch_yard", "sch_gym", wing} <= set(offered(c, "dana"))
    with app.state.db.connection() as conn:
        conn.execute("INSERT INTO bindings(id, subject_kind, subject_id, role_id, scope_type, scope_id, effect, permission_revision, assigned_by, created_at) "
                     "VALUES ('close-1', 'user', 'dev-dana', 'site_admin', 'floor', ?, 'deny', 1, 'test', '2026-01-01T00:00:00Z')", (floor,))
    now = set(offered(c, "dana"))
    assert {"sch_ground", "sch_living", "sch_yard", "sch_upper", "sch_bedrooms"} <= now and not now & {"sch_gym", wing}
    for place_ in (("area", "sch_gym"), ("sub_area", wing)):
        assert ask(c, spec(place_), "dana").status_code == 403
    assert ask(c, spec(("area", "sch_yard")), "dana").status_code == 200
