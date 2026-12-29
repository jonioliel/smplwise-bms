"""SCHEDULE-AREA-TARGET-2850: what a schedule on a place does when the rooms were not read, when the place holds too much, when Arx stops in the middle of
sending, and after a restore at a site that has other rooms. World: tests/schedules_fixture.py."""
from __future__ import annotations

import pytest
from schedules_fixture import *  # noqa: F401,F403
from schedules_fixture import post_json, rid
from test_schedule_area_target_events_2850 import at, late, mirror_switch, notices, runs, send, world  # noqa: F401 - fixture
from test_schedule_area_target_writes_2850 import API, info, made, make, on_place, sent, target_of

from smplwise.services import backup, device_bulk, schedule_target_send, schedule_targets, schedules


def _no_rooms(app) -> dict[str, list[tuple]]:
    """The home platform did not say its rooms yet. Returns them."""
    kept = {}
    with app.state.db.connection() as conn:
        for t in ("ha_floors", "ha_areas"):
            kept[t] = [tuple(r) for r in conn.execute(f"SELECT * FROM {t}").fetchall()]
            conn.execute(f"DELETE FROM {t}")
        kept["ha_entities"] = [tuple(r) for r in conn.execute("SELECT entity_id, area_id, area_name, ha_floor_id, ha_floor_name FROM ha_entities").fetchall()]
        conn.execute("UPDATE ha_entities SET area_id = NULL, area_name = NULL, ha_floor_id = NULL, ha_floor_name = NULL")
    return kept


def _rooms(app, kept: dict[str, list[tuple]]) -> None:
    with app.state.db.connection() as conn:
        conn.executemany("UPDATE ha_entities SET area_id = ?, area_name = ?, ha_floor_id = ?, ha_floor_name = ? WHERE entity_id = ?", [(*r[1:], r[0]) for r in kept.pop("ha_entities")])
        for t, rows in kept.items():
            conn.executemany(f"INSERT INTO {t} VALUES ({','.join('?' * len(rows[0]))})", rows)


def _sends(app) -> int:
    with app.state.db.connection(mode="read") as conn:
        return conn.execute("SELECT COUNT(*) FROM ha_actions").fetchone()[0]


def test_rooms_that_were_not_read_are_not_an_empty_place(world):  # noqa: F811
    app, s, c, fake, _tr = world
    sid = made(c, at(5))["id"]
    kept = _no_rooms(app)
    r = make(c)
    assert (r.status_code, r.json()["code"]) == (503, "ha_unavailable")
    fake.tick(301)
    mirror_switch(app, fake, sid)
    assert runs(c, sid) == [] and _sends(app) == 0
    _rooms(app, kept)
    fake.tick(180)
    assert late(app, s) == 1
    sent()
    assert runs(c, sid) == [("2026-09-30T10:05:00Z", "sent")] and _sends(app) == 1


def test_a_place_with_too_many_devices_is_refused_and_does_not_run(world, monkeypatch):  # noqa: F811
    app, _s, c, fake, _tr = world
    sid = made(c, on_place(times=("13:05:00",)))["id"]
    monkeypatch.setattr(schedule_targets, "MAX_DEVICES", 1)
    r = make(c)
    assert r.status_code == 422 and "התקן אחד" in r.json()["user_message"], r.text
    r = post_json(c, f"/schedules/{sid}/run", {"slot_index": 0, "skip_conditions": True, "client_request_id": rid()})
    assert (r.status_code, r.json()["code"]) == (409, "too_many_devices")
    fake.tick(301)
    assert ("2026-09-30T10:05:00Z", "too_many") in runs(c, sid) and _sends(app) == 0
    assert len(notices(app, "schedule.not_confirmed")) == 1


def test_arx_that_stopped_in_the_middle_does_not_send_again(world, monkeypatch):  # noqa: F811
    app, s, c, fake, _tr = world
    sid = made(c, at(5))["id"]
    monkeypatch.setattr(device_bulk.RUNNER, "start", lambda bulk_id, go: device_bulk.RUNNER.release(bulk_id))  # recorded, and nobody sends
    monkeypatch.setattr(schedule_target_send, "_rest", lambda run, parts: None)
    fake.tick(301)
    mirror_switch(app, fake, sid)
    before = _sends(app)
    assert before > 0 and runs(c, sid) == [("2026-09-30T10:05:00Z", "sent")]
    monkeypatch.undo()
    schedule_target_send._reset()
    device_bulk.sweep_unfinished(app.state.db)  # the start-up
    send(app, s, {"target_id": target_of(fake, sid)})
    fake.tick(180)
    assert late(app, s) == 0
    assert _sends(app) == before and runs(c, sid) == [("2026-09-30T10:05:00Z", "sent")]
    with app.state.db.connection() as conn:
        schedules.settle_runs(conn)
    assert c.get(f"{API}/schedules/runs", params={"schedule_id": sid}).json()["items"][0]["result"] == "not_confirmed"  # what was not sent is not told as done


def test_after_a_restore_where_the_place_is_not_there_nothing_else_is_switched(world):  # noqa: F811
    app, s, c, fake, _tr = world
    sid = made(c, on_place(times=("13:05:00",)))["id"]
    with app.state.db.connection() as conn:
        archive = backup.backups_dir(s) / backup.create(s, conn)["name"]
        for t in ("members", "excluded", "kinds", "places", "runs"):
            conn.execute(f"DELETE FROM schedule_target_{t}")
        conn.execute("DELETE FROM schedule_targets")
        conn.execute("UPDATE ha_areas SET floor_id = 'other_floor' WHERE floor_id = 'sch_upper'")
        conn.execute("UPDATE ha_entities SET ha_floor_id = 'other_floor' WHERE ha_floor_id = 'sch_upper'")
        conn.execute("UPDATE ha_floors SET floor_id = 'other_floor' WHERE floor_id = 'sch_upper'")
    with app.state.db.connection() as conn:
        backup.restore(s, conn, archive, "replace", "project")
    assert [p["state"] for p in info(c, sid)["places"]] == ["gone"]
    fake.tick(301)
    assert runs(c, sid) == [("2026-09-30T10:05:00Z", "gone")] and _sends(app) == 0
