"""SCHEDULE-AREA-TARGET-2850: the answers about a schedule on a place - the places to choose from and the list before saving. The world is the
schedules tests' (tests/schedules_fixture.py): a living room and a yard on the ground floor, bedrooms on the first."""
from __future__ import annotations

from typing import Any

import pytest
from schedules_fixture import *  # noqa: F401,F403
from schedules_fixture import as_user, grant, place, post_json, seed_tree

API = "/api/v1"


def spec(*places: tuple[str, str], kinds: tuple[str, ...] = ("lighting",), slots: tuple[str, ...] = ("off",), excluded: tuple[str, ...] = ()) -> dict[str, Any]:
    return {"places": [{"kind": k, "id": i} for k, i in places], "kinds": list(kinds), "slots": list(slots), "excluded": list(excluded)}


def ask(c, target: dict[str, Any], user: str | None = None):
    return post_json(c, "/schedules/targets/preview", {"target": target}, as_user(user) if user else None)


def names(body: dict[str, Any]) -> dict[str, bool]:
    return {m["entity_id"]: m["excluded"] for m in body["members"]}


def test_the_places_come_with_a_number_for_each_kind(sched_app):
    _app, _s, c, _fake, _tr = sched_app
    r = c.get(f"{API}/schedules/targets/places")
    assert r.status_code == 200, r.text
    body = r.json()
    rooms = {p["id"]: p for p in body["places"] if p["kind"] == "area"}
    assert {p["id"] for p in body["places"] if p["kind"] == "floor"} == {"sch_ground", "sch_upper"}
    assert rooms["sch_living"]["parent_id"] == "sch_ground" and rooms["sch_bedrooms"]["counts"] == {"climate": 3}
    assert {k["value"]: k["off_only"] for k in body["kinds"]} == {"lighting": False, "climate": False, "heating": True, "outlets": False, "switches": False, "screens": True}


def test_the_list_before_saving_has_the_whole_floor_and_says_how_many_are_on(sched_app):
    _app, _s, c, _fake, _tr = sched_app
    r = ask(c, spec(("floor", "sch_upper"), ("area", "sch_living"), kinds=("climate", "lighting")))
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["state"] == "ready" and [p["name"] for p in body["places"]] == ["First floor", "Living room"]
    assert {"climate.living_room", "climate.bedroom_1", "climate.bedroom_2", "climate.study", "light.office"} <= set(names(body))
    assert [(x["action"], x["climate"], x["count"], x["send"]) for x in body["slots"]] == [("off", None, len(body["members"]), 1)]  # only the living room's air conditioner is on
    assert {m["entity_id"] for m in body["members"] if m["on"]} == {"climate.living_room"}


def test_one_that_was_taken_out_stays_in_the_list_and_is_not_counted(sched_app):
    _app, _s, c, _fake, _tr = sched_app
    body = ask(c, spec(("floor", "sch_upper"), kinds=("climate",), excluded=("reg-climate.study",))).json()
    assert names(body) == {"climate.bedroom_1": False, "climate.bedroom_2": False, "climate.study": True}
    assert body["slots"][0]["count"] == 2


def test_a_slot_that_turns_on_counts_only_what_may_be_turned_on(sched_app):
    _app, _s, c, _fake, _tr = sched_app
    body = ask(c, spec(("area", "sch_living"), kinds=("climate", "lighting"), slots=("on", "off"))).json()
    on, off = body["slots"]
    assert on["count"] == off["count"] - 1
    r = ask(c, spec(("area", "sch_living"), kinds=("climate",), slots=("on", "off")))
    assert r.status_code == 422, "air conditioners are turned on only with a mode"


def test_one_that_does_not_answer_is_counted_by_itself(sched_app):
    app, _s, c, _fake, _tr = sched_app
    with app.state.db.connection() as conn:
        conn.execute("UPDATE ha_entities SET state = 'unavailable' WHERE entity_id = 'climate.bedroom_1'")
        conn.execute("UPDATE ha_entities SET state = 'unknown' WHERE entity_id = 'climate.study'")
    asked = {**spec(("floor", "sch_upper"), ("area", "sch_living"), kinds=("climate",), slots=("on", "off")), "climate": [{"hvac_mode": "cool", "temperature": None, "fan_mode": None}, None]}
    body = ask(c, asked).json()
    assert {m["entity_id"] for m in body["members"] if m["on"] is None} == {"climate.bedroom_1", "climate.study"}
    assert [(x["count"], x["send"], x["no_answer"]) for x in body["slots"]] == [(4, 1, 2), (4, 1, 2)], "one is as asked already, not three"
    out = ask(c, {**asked, "excluded": ["reg-climate.study"]}).json()["slots"][1]
    assert (out["count"], out["send"], out["no_answer"]) == (3, 1, 1), "one that was taken out is not counted"


@pytest.mark.parametrize("bad", [spec(("area", "nowhere")), spec(("floor", "nowhere")), spec(("sub_area", "nowhere")), spec(kinds=("lighting",)), spec(("area", "sch_living"), kinds=("locks",)),
                                 spec(("area", "sch_living"), kinds=()), spec(("area", "sch_living"), slots=("toggle",))])
def test_what_cannot_be_saved_is_refused_already_here(sched_app, bad):
    _app, _s, c, _fake, _tr = sched_app
    assert ask(c, bad).status_code == 422


def test_a_kind_that_is_closed_in_the_settings_is_not_offered(sched_app):
    _app, _s, c, _fake, _tr = sched_app
    now = c.get(f"{API}/settings").json()
    classes = (now.get("settings") or now)["schedules.classes"]
    assert c.patch(f"{API}/settings", json={"schedules.classes": [x for x in classes if x != "climate"]}).status_code == 200
    assert {"climate", "heating"}.isdisjoint(k["value"] for k in c.get(f"{API}/schedules/targets/places").json()["kinds"])
    assert ask(c, spec(("floor", "sch_upper"), kinds=("climate",))).status_code == 422


def test_a_manager_of_one_floor_is_told_only_about_their_devices(sched_app):
    _app, _s, c, _fake, _tr = sched_app
    floor = seed_tree(c)["floor2"]
    place(c, floor, "climate.bedroom_1")
    grant(c, "dana", "Floor schedules", ["schedule.view", "devices.read", "devices.control"], ["schedule.manage"], "floor", floor)
    places = c.get(f"{API}/schedules/targets/places", headers=as_user("dana")).json()["places"]
    assert {p["id"]: p["counts"] for p in places if p["kind"] == "area"} == {"sch_bedrooms": {"climate": 1}}
    body = ask(c, spec(("floor", "sch_upper"), kinds=("climate",)), "dana").json()
    assert names(body) == {"climate.bedroom_1": False} and body["left_out"] == []
    assert ask(c, spec(("area", "sch_living"), kinds=("climate",)), "dana").status_code == 403


def test_without_the_right_to_schedule_there_is_no_answer(sched_app):
    _app, _s, c, _fake, _tr = sched_app
    c.get(f"{API}/me", headers=as_user("guest"))
    assert c.get(f"{API}/schedules/targets/places", headers=as_user("guest")).status_code == 403
    assert ask(c, spec(("area", "sch_living")), "guest").status_code == 403


def test_a_schedule_of_devices_has_no_place(sched_app):
    _app, _s, c, _fake, _tr = sched_app
    first = c.get(f"{API}/schedules").json()["items"][0]["id"]
    assert c.get(f"{API}/schedules/{first}/target").status_code == 404


def test_a_database_that_recorded_the_number_for_another_file_gets_the_tables(sched_app):
    from smplwise.main import create_app

    app, s, _c, _fake, _tr = sched_app
    names = lambda conn: {r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE name LIKE '%schedule_target%' AND name NOT LIKE 'sqlite_%'").fetchall()}  # noqa: E731
    with app.state.db.connection() as conn:
        before = names(conn)
        for t in ("members", "excluded", "kinds", "places", "runs"):
            conn.execute(f"DROP TABLE schedule_target_{t}")
        conn.execute("DROP TABLE schedule_targets")
        assert names(conn) == set() and len(before) == 8
    with create_app(s).state.db.connection(mode="read") as conn:
        assert names(conn) == before
