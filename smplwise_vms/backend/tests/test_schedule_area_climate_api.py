"""SCHEDULE-AREA-CLIMATE: what can be asked of the air conditioners of a place, how it is saved, and what a run says about a unit that did not get all of it. World: the
schedules tests' (tests/schedules_fixture.py): three bedrooms' air conditioners on the first floor, off; the living room's is cooling."""
from __future__ import annotations

import json
from typing import Any

import pytest
from schedules_fixture import *  # noqa: F401,F403
from schedules_fixture import as_user, post_json, put_draft
from test_schedule_area_target_api_2850 import ask
from test_schedule_area_target_writes_2850 import BEDROOMS, aim, floor_manager, info, made, make, on_place, one, rows, world  # noqa: F401 - fixture

COOL = {"hvac_mode": "cool", "temperature": 23.0, "fan_mode": None}


def on(climate: dict[str, Any] | None = COOL, *places: tuple[str, str], **kw: Any) -> dict[str, Any]:
    return {**aim(*(places or (BEDROOMS,)), slots=("on", "off"), **kw), "climate": [climate, None]}


def twice(target: dict[str, Any], name: str = "Bedrooms") -> dict[str, Any]:
    return on_place(name, target=target, times=("20:00:00", "23:00:00"))


def change(app, eid: str, **attrs: Any) -> None:
    with app.state.db.connection() as conn:
        a = json.loads(conn.execute("SELECT attributes_json FROM ha_entities WHERE entity_id = ?", (eid,)).fetchone()[0])
        conn.execute("UPDATE ha_entities SET attributes_json = ? WHERE entity_id = ?", (json.dumps({k: v for k, v in {**a, **attrs}.items() if v is not None}), eid))


def test_the_place_says_what_its_units_take(world):
    app, _s, c, _fake, _tr = world
    change(app, "climate.study", hvac_modes=["off", "cool", "dry"], min_temp=18, max_temp=32, fan_modes=["low", "High"])
    r = ask(c, on({**COOL, "temperature": 16, "fan_mode": "high"}))
    assert r.status_code == 200, r.text
    got = r.json()["climate"]
    assert {m["value"]: m["count"] for m in got["modes"]} == {"heat": 2, "cool": 3, "auto": 2, "dry": 1}
    assert got["fan_modes"] == [{"value": "low", "count": 1}, {"value": "High", "count": 1}]
    assert (got["count"], got["temperature_count"], got["min_temp"], got["max_temp"]) == (3, 3, 16, 32)
    first, last = r.json()["slots"]
    assert (first["count"], first["send"], first["no_mode"], first["other_temperature"], first["no_temperature"], first["no_fan"]) == (3, 3, 0, 1, 0, 2)
    assert first["climate"] == {"hvac_mode": "cool", "temperature": 16, "fan_mode": "high"} and last["climate"] is None


def test_a_unit_without_the_mode_is_not_counted(world):
    app, _s, c, _fake, _tr = world
    change(app, "climate.study", hvac_modes=["off", "cool", "dry"])
    slot = ask(c, on({"hvac_mode": "dry", "temperature": None, "fan_mode": None})).json()["slots"][0]
    assert (slot["count"], slot["send"], slot["no_mode"]) == (1, 1, 2)


def test_a_place_without_air_conditioners_has_nothing_to_ask(world):
    _app, _s, c, _fake, _tr = world
    assert ask(c, aim(("area", "sch_living"), kinds=("lighting",))).json()["climate"] is None


@pytest.mark.parametrize("climate", [[None, None], [COOL], [{**COOL, "hvac_mode": "off"}, None], [{**COOL, "temperature": 50}, None], [{**COOL, "swing": "on"}, None]])
def test_a_wrong_setting_is_refused(world, climate):
    _app, _s, c, _fake, _tr = world
    target = {**on(), "climate": climate}
    assert ask(c, target).status_code == 422 and make(c, twice(target)).status_code in (400, 422)


def test_it_is_saved_and_read_back(world):
    app, _s, c, _fake, _tr = world
    s = made(c, twice(on()))
    assert s["target"]["slots"] == ["on", "off"] and s["target"]["climate"] == [COOL, None]
    assert [x["climate"] for x in info(c, s["id"])["slots"]] == [COOL, None]
    again = put_draft(c, s["id"], twice({**on(), "excluded": s["target"]["excluded"]}, "Another name"), one(c, s["id"])["revision"])
    assert again.status_code == 200, again.text
    assert rows(app) == 1, "the same setting is the same choice"


def test_the_setting_of_another_person_is_changed_by_your_own_rights(world):
    _app, _s, c, _fake, _tr = world
    s = made(c, twice(on()))
    floor_manager(c, "dana", "climate.bedroom_1", "climate.bedroom_2", "climate.study")
    r = put_draft(c, s["id"], twice(on({**COOL, "temperature": 21.0})), one(c, s["id"], "dana")["revision"], as_user("dana"))
    assert r.status_code == 200, r.text
    assert info(c, s["id"], "dana")["saved_by"] == "dana"


def test_the_run_names_the_unit_only_to_those_who_may_see_it(world):
    from smplwise.services import schedule_target_send, schedule_targets

    app, settings, c, _fake, _tr = world
    change(app, "climate.study", hvac_modes=["off", "heat"], fan_modes=["low"])
    change(app, "climate.bedroom_1", min_temp=24, max_temp=30)
    s = made(c, twice(on()))
    floor_manager(c, "dana", "climate.bedroom_1", "climate.bedroom_2")
    with app.state.db.connection(mode="read") as conn:
        tid = conn.execute("SELECT id FROM schedule_targets").fetchone()[0]
    assert schedule_targets.attempt(app.state.db, settings, tid, 0, "2026-12-29T18:00:00Z").result == "sent"
    schedule_target_send.wait()
    of = lambda user=None: {x["entity_id"]: (x["name"], x["no_mode"], x["other_temperature"]) for x in info(c, s["id"], user)["runs"][0]["detail"]["climate"]}  # noqa: E731
    assert of()["climate.bedroom_1"] == ("Bedroom 1 AC", False, 24.0)
    assert set(of("dana")) == {"climate.bedroom_1"}
