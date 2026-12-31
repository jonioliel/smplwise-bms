"""SCHEDULE-AREA-CLIMATE (owner answer 30.12): a schedule on a place turns air conditioners on, with a mode, a temperature and a fan speed. World: the house of
test_schedule_area_target_2850.py with units that are not alike; the home platform applies what it is asked."""
from __future__ import annotations

import json
from typing import Any

import pytest
from test_devices import _now_z, bulk_app, dev_app  # noqa: F401 - fixtures
from test_schedule_area_target_2850 import START, House, house, person, service  # noqa: F401 - fixture
from test_schedule_area_target_parts_2850 import notices, press, row

from smplwise.errors import ApiError
from smplwise.services import device_bulk, ha_actions, ha_sync, schedule_target_send
from smplwise.services import schedule_target_climate as air

FULL = {"hvac_modes": ["off", "heat", "cool", "dry", "fan_only"], "min_temp": 16, "max_temp": 30, "target_temp_step": 1, "temperature": 26, "fan_modes": ["auto", "low", "high"], "fan_mode": "auto", "supported_features": 9}
SMALL = {"hvac_modes": ["off", "cool"], "min_temp": 20, "max_temp": 28, "target_temp_step": 0.5, "temperature": 25, "supported_features": 1}
HEATER = {"hvac_modes": ["off", "heat"], "min_temp": 5, "max_temp": 30, "temperature": 19, "supported_features": 1}
COOL = {"hvac_mode": "cool", "temperature": 18, "fan_mode": "High"}


@pytest.fixture()
def rooms(house, monkeypatch):  # noqa: F811
    """climate.full takes everything; climate.small only cools, from 20 degrees, without speeds."""
    monkeypatch.setattr(schedule_target_send, "SETTLE_S", 0.5)
    house.add("r1", "climate.full", state="off", **FULL)
    house.add("r2", "climate.small", state="off", **SMALL)

    def apply(p: dict[str, Any]) -> None:
        eid, data, now = p["data"]["entity_id"], p["data"], _now_z(0)
        if eid not in house.state or eid in house.fake.stuck or eid in house.fake.refuse or p["service"] not in ("set_hvac_mode", "set_temperature", "set_fan_mode"):
            return
        state, attrs = house.state[eid]
        house.state[eid] = (data.get("hvac_mode", state), {**attrs, **{k: v for k, v in data.items() if k in ("temperature", "fan_mode")}})
        with house.app.state.db.write_aside() as w:
            ha_sync.upsert_state(w, {"entity_id": eid, "state": house.state[eid][0], "attributes": house.state[eid][1], "last_changed": now, "last_updated": now})

    house.fake.on_call = apply
    yield house
    schedule_target_send.wait()


def save(house: House, climate: Any = COOL, kinds: tuple[str, ...] = ("climate",), slots: tuple[str, ...] = ("on", "off"), places: tuple[tuple[str, str], ...] = (("floor", "f2"),), user: str = "joni") -> str:  # noqa: F811
    spec = {"places": [{"kind": k, "id": i} for k, i in places], "kinds": list(kinds), "excluded": [], "slots": list(slots), "climate": [climate if s == "on" else None for s in slots]}
    with house.app.state.db.connection() as conn:
        return service().save_target(conn, person(user), "s-1", spec)


def go(house: House, target: str, slot: int = 0, at: str = START) -> str:  # noqa: F811
    result = service().attempt(house.app.state.db, house.s, target, slot, at).result
    schedule_target_send.wait()
    return result


def calls(house: House, eid: str) -> list[tuple[str, dict[str, Any]]]:  # noqa: F811
    return [(p["service"], {k: v for k, v in p["data"].items() if k != "entity_id"}) for p in house.fake.calls if p["data"]["entity_id"] == eid]


def test_each_unit_is_turned_on_with_what_it_takes(rooms):
    assert go(rooms, save(rooms)) == "sent"
    assert calls(rooms, "climate.full") == [("set_hvac_mode", {"hvac_mode": "cool"}), ("set_temperature", {"temperature": 18}), ("set_fan_mode", {"fan_mode": "high"})]
    assert calls(rooms, "climate.small") == [("set_hvac_mode", {"hvac_mode": "cool"}), ("set_temperature", {"temperature": 20})], "the nearest one of its own range, and no speed"
    result, d = row(rooms)
    assert (result, sorted(d["sent"]), d["unsent"], d["climate"]) == ("sent", ["climate.full", "climate.small"], {}, {"climate.small": {"temperature": 20.0, "fan": False}})
    assert notices(rooms, "schedule.not_confirmed") == [] and notices(rooms, "bulk.partial") == []


def test_a_unit_without_the_mode_is_not_turned_on_and_it_is_written(rooms):
    t = save(rooms, {"hvac_mode": "dry", "temperature": None, "fan_mode": None})
    assert go(rooms, t) == "sent"
    assert calls(rooms, "climate.full") == [("set_hvac_mode", {"hvac_mode": "dry"})] and calls(rooms, "climate.small") == []
    _result, d = row(rooms)
    assert d["climate"] == {"climate.small": {"mode": False}} and "climate.small" in d["members"] and d["sent"] == ["climate.full"]
    assert go(rooms, t, 1, "2026-12-29T22:00:00Z") == "sent"
    assert calls(rooms, "climate.full")[-1] == ("turn_off", {}) and calls(rooms, "climate.small") == [], "one that is off gets nothing"


def test_when_no_unit_has_the_mode_nothing_is_sent(rooms):
    assert go(rooms, save(rooms, {"hvac_mode": "dry", "temperature": None, "fan_mode": None}, places=(("area", "r2"),))) == "nothing"
    assert rooms.fake.calls == [] and row(rooms)[1]["climate"] == {"climate.small": {"mode": False}}


def test_a_unit_that_is_already_so_gets_only_what_is_missing(rooms):
    rooms.add("r1", "climate.full", state="cool", **{**FULL, "temperature": 18})
    rooms.add("r2", "climate.small", state="cool", **{**SMALL, "temperature": 20})
    assert go(rooms, save(rooms)) == "sent"
    assert calls(rooms, "climate.full") == [("set_fan_mode", {"fan_mode": "high"})] and calls(rooms, "climate.small") == []


def test_a_unit_that_refuses_the_mode_gets_nothing_more(rooms):
    rooms.fake.refuse = {"climate.full"}
    go(rooms, save(rooms))
    assert [s for s, _d in calls(rooms, "climate.full")] == ["set_hvac_mode"] and len(calls(rooms, "climate.small")) == 2
    assert len(notices(rooms, "schedule.not_confirmed")) + len(notices(rooms, "bulk.partial")) == 1, "one failed unit, said once"


def test_a_person_who_operates_the_unit_between_the_calls_comes_first(rooms):
    apply, done = rooms.fake.on_call, []

    def and_a_person(p: dict[str, Any]) -> None:
        apply(p)
        if p["data"]["entity_id"] == "climate.full" and p["service"] == "set_hvac_mode" and not done:
            done.append(press(rooms, "climate.full", "climate.turn_off"))

    rooms.fake.on_call = and_a_person
    go(rooms, save(rooms))
    assert done == [202] and [s for s, _d in calls(rooms, "climate.full")] == ["set_hvac_mode", "turn_off"]
    assert len(calls(rooms, "climate.small")) == 2


@pytest.mark.parametrize("silent,waits", [("light.one", False), ("climate.full", True)])
def test_the_next_call_waits_only_for_the_units_that_have_one(rooms, monkeypatch, silent, waits):
    """A device that never answers does not hold the temperature of the units beside it, unless it is a unit that gets one too."""
    monkeypatch.setattr(schedule_target_send, "SETTLE_S", 30.0)
    monkeypatch.setattr(ha_actions, "CONFIRM_WINDOW_S", 3.0)
    rooms.add("r1", "light.one", "light.two", state="off")
    rooms.fake.stuck = {silent}
    apply, waiting = rooms.fake.on_call, []

    def look(p: dict[str, Any]) -> None:
        if (p["service"], p["data"]["entity_id"]) == ("set_temperature", "climate.small"):
            with rooms.app.state.db.connection(mode="read") as conn:
                waiting.extend(r["status"] for r in conn.execute("SELECT status FROM ha_actions WHERE entity_id = ? ORDER BY rowid LIMIT 1", (silent,)))
        apply(p)

    rooms.fake.on_call = look
    assert go(rooms, save(rooms, kinds=("climate", "lighting"))) == "sent"
    assert waiting == (["unknown"] if waits else ["pending"])
    assert [s for s, _d in calls(rooms, "climate.small")] == ["set_hvac_mode", "set_temperature"] and len(calls(rooms, "climate.full")) == 3


def test_a_unit_that_does_not_report_is_waited_for_once(rooms, monkeypatch):
    """Two waits for one silent unit in every part would take the time of the devices at the end of a large place."""
    monkeypatch.setattr(schedule_target_send, "SETTLE_S", 30.0)
    monkeypatch.setattr(ha_actions, "CONFIRM_WINDOW_S", 3.0)
    rooms.add("r1", "climate.other", state="off", **FULL)
    rooms.fake.stuck = {"climate.full"}
    apply, seen = rooms.fake.on_call, []

    def look(p: dict[str, Any]) -> None:
        if (p["service"], p["data"]["entity_id"]) == ("set_fan_mode", "climate.other"):
            with rooms.app.state.db.connection(mode="read") as conn:
                seen.extend(r["status"] for r in conn.execute("SELECT status FROM ha_actions WHERE entity_id = 'climate.full' AND action_id != 'climate.set_fan_mode' ORDER BY rowid"))
        apply(p)

    rooms.fake.on_call = look
    assert go(rooms, save(rooms)) == "sent"
    assert seen == ["unknown", "pending"], "the mode was waited for, the temperature was not"
    assert [s for s, _d in calls(rooms, "climate.full")] == ["set_hvac_mode", "set_temperature", "set_fan_mode"], "it still gets all of its calls"
    _result, d = row(rooms)
    with rooms.app.state.db.connection(mode="read") as conn:
        said = {(i["entity_id"], i["outcome"]) for b in d["bulks"] for i in device_bulk.load(conn, b)["items"]}
    assert said == {("climate.full", "not_confirmed"), ("climate.other", "confirmed"), ("climate.small", "confirmed")}
    assert ["1 מתוך 3" in n for n in notices(rooms, "bulk.partial")] == [True], "it is said as one that did not confirm"


def test_a_fan_heating_and_a_television_are_never_turned_on(rooms):
    rooms.add("r1", "fan.ceiling", state="off")
    rooms.add("r3", "climate.warm", state="off", **HEATER)
    with rooms.app.state.db.connection() as conn:
        kinds = {k: v.on for k, v in service().KINDS.items()}
        assert kinds["heating"] is None and kinds["screens"] is None
        for k in ("heating", "screens"):
            with pytest.raises(ApiError):
                service().save_target(conn, person("joni"), "s-1", {"places": [{"kind": "floor", "id": "f2"}], "kinds": [k], "excluded": [], "slots": ["on"], "climate": [COOL]})
    go(rooms, save(rooms))
    assert calls(rooms, "fan.ceiling") == [] and "fan.ceiling" not in row(rooms)[1]["members"]


def test_without_a_mode_only_the_other_kinds_are_turned_on(rooms):
    rooms.add("r1", "light.one", "light.two", state="off")
    go(rooms, save(rooms, None, kinds=("climate", "lighting")))
    assert rooms.sent() == ["light.one", "light.two"]


def test_a_new_unit_joins_by_itself(rooms):
    t = save(rooms)
    rooms.add("r3", "climate.new", state="off", **FULL)
    go(rooms, t)
    assert len(calls(rooms, "climate.new")) == 3


@pytest.mark.parametrize("bad", [None, {"hvac_mode": "off"}, {"hvac_mode": "turbo"}, {"hvac_mode": "cool", "temperature": 60}, {"hvac_mode": "dry", "temperature": 24}])
def test_what_no_unit_can_do_is_not_saved(rooms, bad):
    with pytest.raises(ApiError) as e:
        save(rooms, bad)
    assert e.value.status == 422


def test_what_is_kept_is_read_back_and_another_setting_is_another_choice(rooms):
    m = service()
    t = save(rooms)
    with rooms.app.state.db.connection() as conn:
        old = m.load(conn, t)
        spec = m.spec_of(old)
        assert spec["slots"] == ["on", "off"] and spec["climate"] == [{"hvac_mode": "cool", "temperature": 18.0, "fan_mode": "High"}, None]
        assert m.same(old, spec) and not m.same(old, {**spec, "climate": [{**spec["climate"][0], "temperature": 21}, None]})
        assert m.load(conn, m.copy_target(conn, old)).acts == old.acts
        assert json.loads(conn.execute("SELECT slots_json FROM schedule_targets WHERE id = ?", (t,)).fetchone()[0])[1] == "off", "a slot that turns off is kept as it was before"


@pytest.mark.parametrize("want,span,step,got", [(18, (20, 28), 0.5, 20), (31, (16, 30), 1, 30), (22.3, (16, 30), 0.5, 22.5), (22.5, (16, 30), 1, 23), (10, (15.5, 30), 1, 16), (24, (16, 30), None, 24)])
def test_the_nearest_temperature(want, span, step, got):
    assert air.nearest(want, *span, step) == got


def test_a_unit_in_fahrenheit_or_without_a_temperature_gets_none():
    cool = air.Climate("cool", 24.0)
    for attrs in ({"min_temp": 60, "max_temp": 86, "supported_features": 1}, {"supported_features": 8}, {}):
        f = air.fit({"attributes": {"hvac_modes": ["off", "cool"], **attrs}}, cool)
        assert f == (True, None, None) and air.short(cool, f) == {"temperature": None}
