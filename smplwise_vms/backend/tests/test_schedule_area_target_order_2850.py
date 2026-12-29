"""SCHEDULE-AREA-TARGET-2850: the order of time. A slot that was missed is made up for only while nothing later was asked of the same devices, an hour is
the hour that is written in the schedule now, and a run that broke is over and said. World: tests/schedules_fixture.py (13:00 in Israel, the fake's clock)."""
from __future__ import annotations

import json
import sqlite3
from typing import Any

import pytest
from schedules_fixture import *  # noqa: F401,F403
from schedules_fixture import act, draft_of, post_json, rid, slot
from test_schedule_area_target_events_2850 import LIVING, late, mirror_switch, notices, runs, send, world  # noqa: F401 - fixture
from test_schedule_area_target_writes_2850 import aim, edit, info, made, on_place, one, sent, target_of

from smplwise.db import now_iso
from smplwise.services import device_bulk, ha_client, ha_history, ha_sync, schedule_target_events, schedule_target_send, schedules

LIGHT = "light.office"
L = ("lighting",)
GROUND = ("floor", "sch_ground")
HOUR = "2026-09-30T10:05:00Z"  # 13:05


@pytest.fixture()
def home(world, monkeypatch):  # noqa: F811
    """The home platform does what it is asked to. The value: every call, in order."""
    app, calls = world[0], []

    def execute(_settings: Any, payload: dict[str, Any], **_kw: Any) -> dict[str, Any]:
        eid, service = payload["data"]["entity_id"], payload["service"]
        calls.append((eid, service))
        now = now_iso()
        with app.state.db.write_aside() as conn:
            ha_sync.upsert_state(conn, {"entity_id": eid, "state": "on" if service == "turn_on" else "off", "attributes": {}, "last_changed": now, "last_updated": now})
        return {"ok": True, "context_id": "ctx"}

    def in_turn(run: Any) -> None:
        run()
        sent()

    monkeypatch.setattr(ha_client, "call_bridge_execute", execute)
    monkeypatch.setattr(device_bulk, "POLL_S", 0.1)
    monkeypatch.setattr(schedule_target_events, "DISPATCH", in_turn)
    yield calls
    sent()


def light(app, state: str | None = None) -> str:
    with app.state.db.connection() as conn:
        if state:
            conn.execute("UPDATE ha_entities SET state = ? WHERE entity_id = ?", (state, LIGHT))
        return conn.execute("SELECT state FROM ha_entities WHERE entity_id = ?", (LIGHT,)).fetchone()[0]


def ran(app) -> list[tuple[str, str]]:
    """(start, result) of every run in the table, whatever its schedule."""
    with app.state.db.connection(mode="read") as conn:
        return [tuple(r) for r in conn.execute("SELECT started_at, result FROM schedule_target_runs WHERE slot >= 0 ORDER BY started_at").fetchall()]


def away(app, fake, until: float, since: float = 180) -> None:
    """Arx hears nothing from `since` seconds after 13:00 until `until`; the home platform goes on by itself."""
    hook, fake.on_target = fake.on_target, None
    fake.tick(since)
    left = fake.now().isoformat()
    for _ in range(int(until - since) // 30):  # in steps: the component turns a slot off, and a run-once schedule with it, a minute after its start
        fake.tick(30)
    ha_history.note_connect_gap(app.state.db, left, fake.now().isoformat())
    with app.state.db.connection() as conn:  # the list is read again when the connection is back
        schedules.MIRROR.apply_items(conn, [dict(i) for i in fake.items.values()], full=True)
    fake.on_target = hook


def on_off(c, on: str = "13:05:00", off: str = "13:08:00") -> str:
    return made(c, on_place("Evening", aim(LIVING, kinds=L, slots=("on", "off")), (on, off)))["id"]


# ---------------------------------------------------------------- a run that broke

def broken(app) -> tuple[str, dict[str, Any]]:
    with app.state.db.connection(mode="read") as conn:
        r = conn.execute("SELECT result, detail_json FROM schedule_target_runs").fetchall()
    assert len(r) == 1
    return r[0][0], json.loads(r[0][1])


def test_a_first_part_that_breaks_ends_the_run_and_is_said(world, home, monkeypatch):  # noqa: F811
    app, _s, c, fake, _tr = world
    light(app, "on")
    made(c, on_place("Off", aim(LIVING, kinds=L), ("13:05:00",)))

    def part(run: Any, ids: list[str]) -> str:
        raise sqlite3.OperationalError("database is locked")

    monkeypatch.setattr(schedule_target_send, "_part", part)
    fake.tick(301)
    _result, d = broken(app)
    assert d["open"] is False and d["sent"] == [] and set(d["unsent"].values()) == {"error"} and LIGHT in d["unsent"]
    assert not schedule_target_send._LIVE and len(notices(app, "schedule.not_confirmed")) == 1


def test_when_it_cannot_be_written_either_the_janitor_ends_it(world, home, monkeypatch):  # noqa: F811
    app, s, c, fake, _tr = world
    light(app, "on")
    made(c, on_place("Off", aim(LIVING, kinds=L), ("13:05:00",)))
    down = [True]
    real_part, real_close = schedule_target_send._part, schedule_target_send.close

    def locked(real: Any) -> Any:
        def call(*a: Any, **k: Any) -> Any:
            if down[0]:
                raise sqlite3.OperationalError("database is locked")
            return real(*a, **k)
        return call

    monkeypatch.setattr(schedule_target_send, "_part", locked(real_part))
    monkeypatch.setattr(schedule_target_send, "close", locked(real_close))
    fake.tick(301)
    assert broken(app)[1]["open"] is True and not schedule_target_send._LIVE
    down[0] = False
    late(app, s)
    assert broken(app)[1]["open"] is False and len(notices(app, "schedule.not_confirmed")) == 1 and home == []
