"""SCHEDULE-AREA-TARGET-2850: a place is sent in parts, and a person comes before a schedule. World: the house of test_schedule_area_target_2850.py, whose
home platform can hold a call until it is let go."""
from __future__ import annotations

import json
import sqlite3
import time
import uuid
from typing import Any

import pytest
from test_devices import _bulk, _now_z, bulk_app, dev_app  # noqa: F401 - fixtures
from test_schedule_area_target_2850 import START, House, house, lights  # noqa: F401 - fixture

from smplwise.errors import ApiError
from smplwise.services import device_bulk, ha_client, schedule_target_send, schedule_targets


@pytest.fixture()
def floor(house, monkeypatch):  # noqa: F811
    """light.a01 .. light.a06 in one room, two in a part."""
    monkeypatch.setattr(schedule_target_send, "PART", 2)
    house.add("r1", "light.one", "light.two", state="off")
    house.add("r2", "light.three", state="off")
    house.add("r3", *lights(6))
    yield house
    house.fake.release.set()
    schedule_target_send.wait()


def go(house: House, target: str, at: str = START, **kw: Any) -> schedule_targets.Attempt:  # noqa: F811
    return schedule_targets.attempt(house.app.state.db, house.s, target, 0, at, **kw)


def until(true: Any, seconds: float = 10.0) -> None:
    end = time.monotonic() + seconds
    while not true():
        assert time.monotonic() < end, "it did not happen in time"
        time.sleep(0.02)


def row(house: House, at: str = START) -> tuple[str, dict[str, Any]]:  # noqa: F811
    with house.app.state.db.connection(mode="read") as conn:
        r = conn.execute("SELECT result, detail_json FROM schedule_target_runs WHERE started_at = ?", (at,)).fetchall()
    assert len(r) == 1, "one row for a run, whatever its parts"
    return r[0]["result"], json.loads(r[0]["detail_json"])


def notices(house: House, source: str) -> list[str]:  # noqa: F811
    with house.app.state.db.connection(mode="read") as conn:
        return [r["body"] for r in conn.execute("SELECT * FROM notifications WHERE source = ? ORDER BY rowid", (source,)).fetchall()]


def press(house: House, light: str, action: str = "light.turn_on") -> int:  # noqa: F811
    return house.c.post(f"/api/v1/ha/entities/{light}/actions",
                        json={"allowed_action_id": action, "arguments": {}, "client_request_id": uuid.uuid4().hex, "expires_at": _now_z(20)}).status_code


def test_every_part_is_a_group_action_of_its_own_devices(floor):
    t = floor.save(("floor", "f2"))
    assert go(floor, t).result == "sent"
    schedule_target_send.wait()
    result, d = row(floor)
    assert (result, d["open"], d["unsent"], sorted(d["sent"])) == ("sent", False, {}, lights(6))
    with floor.app.state.db.connection(mode="read") as conn:
        parts = [{i["entity_id"] for i in device_bulk.load(conn, b)["items"]} for b in d["bulks"]]
    assert [len(p) for p in parts] == [2, 2, 2] and floor.sent() == lights(6)
    assert go(floor, t).result == "again" and len(floor.fake.calls) == 6
    assert notices(floor, "bulk.partial") == [] and notices(floor, "schedule.not_confirmed") == []


def test_the_next_part_does_not_wait_for_confirmations(floor):
    floor.fake.stuck = set(lights(6))
    t0 = time.monotonic()
    go(floor, floor.save(("floor", "f2")))
    until(lambda: len(floor.fake.calls) == 6, 1.4)  # the confirmation window here is 1.5 s for each part
    assert time.monotonic() - t0 < 1.5
    schedule_target_send.wait()
    assert len(notices(floor, "bulk.partial")) == 1, "once for the run, not for every part"


def test_what_a_person_operated_since_the_start_is_left_to_them(floor):
    floor.fake.hold_prefix = "light.a01"
    t = floor.save(("floor", "f2"))
    assert go(floor, t).result == "sent"
    until(lambda: len(floor.fake.calls) == 2)
    assert press(floor, "light.a05") == 202
    r = floor.c.post("/api/v1/devices/actions", json=_bulk(scope="area", id="r3", only=["light.a03"]))
    assert r.status_code == 202, r.text
    floor.fake.release.set()
    schedule_target_send.wait()
    result, d = row(floor)
    assert result == "sent" and d["unsent"] == {"light.a03": "person", "light.a05": "person"} and sorted(d["sent"]) == ["light.a01", "light.a02", "light.a04", "light.a06"]
    assert [p["service"] for p in floor.fake.calls if p["data"]["entity_id"] == "light.a05"] == ["turn_on"]
    assert notices(floor, "schedule.not_confirmed") == []


def test_a_person_is_kept_out_of_the_part_on_its_way_only(floor):
    floor.fake.hold_prefix = "light.a01"
    go(floor, floor.save(("floor", "f2")))
    until(lambda: len(floor.fake.calls) == 2)
    ask = lambda *ids: floor.c.post("/api/v1/devices/actions", json=_bulk(scope="area", id="r3", only=list(ids))).status_code  # noqa: E731
    assert (ask("light.a01", "light.a06"), ask("light.a06")) == (409, 202)


def test_a_part_that_another_action_holds_is_sent_after_the_others(floor):
    assert device_bulk.RUNNER.reserve("area:other", "other", {"light.a01"}) is None
    assert go(floor, floor.save(("floor", "f2"))).result == "sent"
    until(lambda: floor.sent() == lights(6)[2:])
    device_bulk.RUNNER.release("other")
    schedule_target_send.wait()
    assert floor.sent() == lights(6) and row(floor)[1]["unsent"] == {}


def test_a_part_that_stays_held_is_written_down_and_said_with_its_number(floor):
    device_bulk.RUNNER.reserve("area:other", "other", {"light.a01"})
    go(floor, floor.save(("floor", "f2")), wait_s=0.3)
    schedule_target_send.wait()
    result, d = row(floor)
    assert result == "sent" and d["unsent"] == {"light.a01": "busy", "light.a02": "busy"}
    said = notices(floor, "schedule.not_confirmed")
    assert len(said) == 1 and "2 מתוך 6" in said[0]


def test_when_everything_stays_held_the_run_is_busy(floor):
    device_bulk.RUNNER.reserve("area:other", "other", set(lights(6)))
    go(floor, floor.save(("floor", "f2")), wait_s=0.3)
    schedule_target_send.wait()
    assert row(floor)[0] == "busy" and floor.fake.calls == [] and len(notices(floor, "schedule.not_confirmed")) == 1


def test_by_hand_it_does_not_start_while_one_of_them_is_held(floor):
    from test_schedule_area_target_2850 import person

    device_bulk.RUNNER.reserve("area:other", "other", {"light.a06"})
    assert go(floor, floor.save(("floor", "f2")), wait_s=0, actor=person("joni")).result == "busy" and floor.fake.calls == []


def test_what_was_not_sent_in_its_time_is_written_down_and_said(floor, monkeypatch):
    monkeypatch.setattr(schedule_target_send, "RUN_S", 0.8)
    floor.fake.hold_prefix = "light.a01"
    go(floor, floor.save(("floor", "f2")))
    until(lambda: len(floor.fake.calls) == 2)
    time.sleep(1.0)
    floor.fake.release.set()
    schedule_target_send.wait()
    result, d = row(floor)
    assert result == "sent" and d["unsent"] == {e: "time" for e in lights(6)[2:]} and len(floor.fake.calls) == 2
    said = notices(floor, "schedule.not_confirmed")
    assert len(said) == 1 and "4 מתוך 6" in said[0]


def test_a_home_that_is_not_reached_is_said(floor, monkeypatch):
    def execute(_settings, payload, **_kw):
        raise ApiError(503, "ha_unavailable", "-", details={"error": "ConnectError"})

    monkeypatch.setattr(ha_client, "call_bridge_execute", execute)
    go(floor, floor.save(("floor", "f2")))
    schedule_target_send.wait()
    d = row(floor)[1]
    assert d["sent"] == [] and set(d["unsent"].values()) == {"unreached"} and len(notices(floor, "schedule.not_confirmed")) == 1
    assert notices(floor, "bulk.partial") == []


def test_after_a_stop_in_the_middle_no_part_is_sent_again(floor, monkeypatch):
    monkeypatch.setattr(schedule_target_send, "_rest", lambda run, parts: None)  # the process ends after the first part
    t = floor.save(("floor", "f2"))
    go(floor, t)
    until(lambda: len(floor.fake.calls) == 2)
    schedule_target_send._reset()
    until(lambda: not device_bulk.RUNNER.running(row(floor)[1]["bulks"][0]))
    assert schedule_target_send.close_interrupted(floor.app.state.db) == 1 and schedule_target_send.close_interrupted(floor.app.state.db) == 0
    assert go(floor, t).result == "again" and len(floor.fake.calls) == 2
    assert row(floor)[1]["unsent"] == {e: "restart" for e in lights(6)[2:]}
    assert len(notices(floor, "schedule.not_confirmed")) == 1


def test_a_second_message_in_the_middle_does_not_end_the_run(floor):
    floor.fake.hold_prefix = "light.a01"
    t = floor.save(("floor", "f2"))
    go(floor, t)
    until(lambda: len(floor.fake.calls) == 2)
    assert go(floor, t).result == "again"
    until(lambda: not schedule_target_send.close_interrupted(floor.app.state.db), 0.5)
    assert row(floor)[1]["open"] is True
    with schedule_target_send._LOCK:
        assert len(schedule_target_send._LIVE) == 1
    floor.fake.release.set()
    schedule_target_send.wait()
    assert floor.sent() == lights(6) and row(floor)[1]["unsent"] == {}


def test_a_part_that_is_held_in_the_middle_of_a_run_by_hand_is_waited_for(floor):
    from test_schedule_area_target_2850 import person

    floor.fake.hold_prefix = "light.a01"
    go(floor, floor.save(("floor", "f2")), wait_s=0, actor=person("joni"))
    until(lambda: len(floor.fake.calls) == 2)
    assert device_bulk.RUNNER.reserve("area:other", "other", {"light.a03"}) is None
    floor.fake.release.set()
    until(lambda: "light.a05" in floor.sent())
    time.sleep(0.5)
    device_bulk.RUNNER.release("other")
    schedule_target_send.wait()
    assert floor.sent() == lights(6) and row(floor)[1]["unsent"] == {}


def test_a_right_that_was_taken_away_in_the_middle_holds_for_the_next_part(floor):
    floor.fake.hold_prefix = "light.a01"
    go(floor, floor.save(("floor", "f2")))
    until(lambda: len(floor.fake.calls) == 2)
    with floor.app.state.db.connection() as conn:
        conn.execute("UPDATE users SET active = 0 WHERE id = 'dev-joni'")
    floor.fake.release.set()
    schedule_target_send.wait()
    assert len(floor.fake.calls) == 2 and set(row(floor)[1]["unsent"]) == set(lights(6)[2:])


# ---------------------------------------------------------------- a run that breaks later, a refusal in the middle, and two runs at once

def test_a_later_part_that_breaks_ends_the_run_and_all_of_it_is_counted(floor, monkeypatch):
    real, n = schedule_target_send._part, []

    def part(run, ids):
        n.append(ids)
        if len(n) == 2:
            raise sqlite3.OperationalError("database is locked")
        return real(run, ids)

    monkeypatch.setattr(schedule_target_send, "_part", part)
    go(floor, floor.save(("floor", "f2")))
    schedule_target_send.wait()
    d = row(floor)[1]
    assert d["open"] is False and d["unsent"] == {e: "error" for e in lights(6)[2:]} and not schedule_target_send._LIVE
    said = notices(floor, "schedule.not_confirmed")
    assert len(said) == 1 and "4 מתוך 6" in said[0]


def test_a_later_part_that_is_refused_is_counted_in_the_notice(floor, monkeypatch):
    real, n = schedule_target_send._record, []

    def record(*a, **k):
        n.append(1)
        return "service_identity_missing" if len(n) == 2 else real(*a, **k)

    monkeypatch.setattr(schedule_target_send, "_record", record)
    go(floor, floor.save(("floor", "f2")))
    schedule_target_send.wait()
    assert row(floor)[1]["unsent"] == {e: "refused" for e in lights(6)[2:]}
    said = notices(floor, "schedule.not_confirmed")
    assert len(said) == 1 and "4 מתוך 6" in said[0]


LATER = "2026-12-29T18:01:00Z"


def both(house: House, *place: tuple[str, str]) -> str:  # noqa: F811
    spec = {"places": [{"kind": k, "id": i} for k, i in place], "kinds": ["lighting"], "excluded": [], "slots": ["on", "off"]}
    from test_schedule_area_target_2850 import person

    with house.app.state.db.connection() as conn:
        return schedule_targets.save_target(conn, person("joni"), "s-1", spec)


def states(house: House, ids: list[str]) -> set[str]:  # noqa: F811
    with house.app.state.db.connection(mode="read") as conn:
        return {r[0] for r in conn.execute(f"SELECT state FROM ha_entities WHERE entity_id IN ({','.join('?' * len(ids))})", ids).fetchall()}


@pytest.mark.parametrize("target_ids", ["one", "two"])
def test_the_off_comes_while_the_on_of_ninety_devices_is_still_sent(house, target_ids):  # noqa: F811
    """Three parts of 40: the first is on its way when the later start comes. What was sent is turned off after it, what was not is not turned on."""
    many = lights(90)
    house.add("r3", *many, state="off")
    house.fake.hold_prefix = "light.a01"
    t = both(house, ("area", "r3"))
    other = t if target_ids == "one" else both(house, ("area", "r3"))
    assert schedule_targets.attempt(house.app.state.db, house.s, t, 0, START).result == "sent"
    until(lambda: len(house.fake.calls) >= 30)
    assert schedule_targets.attempt(house.app.state.db, house.s, other, 1, LATER).result == "sent"
    house.fake.release.set()
    schedule_target_send.wait()
    assert states(house, many) == {"off"}
    on = {p["data"]["entity_id"] for p in house.fake.calls if p["service"] == "turn_on"}
    assert on == set(many[:40])
    d = json.loads(_runs(house)[START][1])
    assert set(d["unsent"]) == set(many[40:]) and set(d["unsent"].values()) == {"later"}
    assert notices(house, "schedule.not_confirmed") == [] and notices(house, "bulk.partial") == []


def test_an_earlier_start_that_comes_after_a_later_one_changes_nothing(house):  # noqa: F811
    many = lights(90)
    house.add("r3", *many)
    t = both(house, ("area", "r3"))
    schedule_targets.attempt(house.app.state.db, house.s, t, 1, LATER)
    assert schedule_targets.attempt(house.app.state.db, house.s, t, 0, START).result == "later"
    schedule_target_send.wait()
    assert states(house, many) == {"off"} and {p["service"] for p in house.fake.calls} == {"turn_off"}


def _runs(house: House) -> dict[str, tuple[str, str]]:  # noqa: F811
    with house.app.state.db.connection(mode="read") as conn:
        return {r[0]: (r[1], r[2]) for r in conn.execute("SELECT started_at, result, detail_json FROM schedule_target_runs").fetchall()}
