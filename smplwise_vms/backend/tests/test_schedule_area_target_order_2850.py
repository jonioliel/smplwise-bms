"""SCHEDULE-AREA-TARGET-2850: the order of time. A slot that was missed is made up for only while nothing later was asked of the same devices, an hour is
the hour that is written in the schedule now, and a run that broke is over and said. World: tests/schedules_fixture.py (13:00 in Israel, the fake's clock)."""
from __future__ import annotations

import json
import sqlite3
from typing import Any

import pytest
from schedules_fixture import *  # noqa: F401,F403
from schedules_fixture import act, draft_of, post_json, put_draft, rid, slot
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


# ---------------------------------------------------------------- a later start on the same devices

def test_a_missed_on_is_not_made_up_for_after_the_off(world, home):  # noqa: F811
    app, s, c, fake, _tr = world
    sid = on_off(c)
    away(app, fake, 450)  # back at 13:07:30
    late(app, s)
    fake.tick(35)
    sent()
    fake.tick(30)
    late(app, s)
    assert light(app) == "off" and (LIGHT, "turn_on") not in home
    assert runs(c, sid) == [("2026-09-30T10:08:00Z", "nothing"), (HOUR, "later")]
    assert notices(app, "schedule.not_confirmed") == []


@pytest.mark.parametrize("first", ["on", "off"])
def test_two_missed_schedules_of_one_place_leave_what_the_later_one_asks(world, home, first):  # noqa: F811
    app, s, c, fake, _tr = world
    make = {"on": lambda: made(c, on_place("on", aim(LIVING, kinds=L, slots=("on",)), ("13:05:00",))), "off": lambda: made(c, on_place("off", aim(LIVING, kinds=L), ("13:07:00",)))}
    for which in (first, "off" if first == "on" else "on"):
        make[which]()
    away(app, fake, 600)
    fake.tick(61)
    assert late(app, s) == 2
    assert light(app) == "off" and home == []
    assert ran(app) == [(HOUR, "later"), ("2026-09-30T10:07:00Z", "nothing")]


def test_only_the_devices_of_the_later_one_are_left_out(world, home):  # noqa: F811
    """The room is turned off at 13:07, the whole floor was to be turned on at 13:05: the rest of the floor still is."""
    app, s, c, fake, _tr = world
    floor = made(c, on_place("floor", aim(GROUND, kinds=("lighting", "switches"), slots=("on",)), ("13:05:00",)))["id"]
    made(c, on_place("room", aim(LIVING, kinds=L), ("13:07:00",)))
    away(app, fake, 600)
    fake.tick(61)
    late(app, s)
    assert (LIGHT, "turn_on") not in home and ("switch.garden_pump", "turn_on") in home
    d = info(c, floor)["runs"][0]
    assert d["result"] == "sent" and d["detail"]["by_later"] >= 1 and d["detail"]["not_sent"] == 0


def test_a_later_schedule_of_the_device_itself_counts_too(world, home):  # noqa: F811
    app, s, c, fake, _tr = world
    made(c, on_place("place", aim(LIVING, kinds=L, slots=("on",)), ("13:05:00",)))
    r = post_json(c, "/schedules", {"draft": draft_of("device", [slot("13:07:00", None, act("light.turn_off", LIGHT))]), "enabled": True, "client_request_id": rid()})
    assert r.status_code == 201, r.text
    away(app, fake, 600)
    fake.tick(61)
    late(app, s)
    assert home == [] and ran(app) == [(HOUR, "later")]


def test_a_later_schedule_that_its_conditions_held_back_does_not_count(world, home):  # noqa: F811
    from schedules_fixture import cond

    app, s, c, fake, _tr = world
    made(c, on_place("place", aim(LIVING, kinds=L, slots=("on",)), ("13:05:00",)))
    made(c, on_place("later", aim(LIVING, kinds=L), ("13:07:00",), conditions=[cond("on")]))
    away(app, fake, 600)
    fake.tick(61)
    late(app, s)
    assert home == [(LIGHT, "turn_on")] and ran(app) == [(HOUR, "sent")]


def test_without_a_later_one_what_was_missed_is_done_by_the_hour(world, home):  # noqa: F811
    app, s, c, fake, _tr = world
    made(c, on_place("second", aim(("area", "sch_yard"), kinds=("switches",), slots=("on",)), ("13:06:00",)))
    made(c, on_place("first", aim(LIVING, kinds=L, slots=("on",)), ("13:05:00",)))
    away(app, fake, 600)
    fake.tick(61)
    late(app, s)
    assert home[0] == (LIGHT, "turn_on") and set(home[1:]) == {("switch.garden_pump", "turn_on")}


# ---------------------------------------------------------------- the hour is the one that is written now

@pytest.mark.parametrize("move", [1, 5, 14, 20])
def test_an_hour_that_was_moved_after_it_ran_runs_again(world, home, move):  # noqa: F811
    app, s, c, fake, _tr = world
    light(app, "on")
    sid = made(c, on_place("Off", aim(LIVING, kinds=L), ("13:05:00",)))["id"]
    fake.tick(301)
    sent()
    assert light(app) == "off"
    light(app, "on")
    r = edit(c, sid, slots=[slot(f"13:{5 + move:02d}:00", None)])
    assert r.status_code == 200, r.text
    fake.tick(move * 60)
    for _twice in range(2):  # (the fake starts a slot once a day, so its message is sent here; the second one is what a restart in the middle sends)
        send(app, s, {"target_id": target_of(fake, sid)})
        sent()
    assert light(app) == "off" and runs(c, sid) == [(f"2026-09-30T10:{5 + move:02d}:00Z", "sent"), (HOUR, "sent")]


def test_a_sun_hour_that_moves_by_a_minute_is_the_same_start(world):  # noqa: F811
    app, s, c, fake, _tr = world
    sid = made(c, on_place("Sun", aim(LIVING, kinds=L), ("sunset+00:00:00",)))["id"]
    tid = target_of(fake, sid)
    fake.tick(5 * 3600 + 15 * 60 + 1)
    first = runs(c, sid)
    assert len(first) == 1
    fake.sun["sunset"] += 90  # today's sunset, as it is computed after the sun set
    with app.state.db.connection() as conn:
        conn.execute("UPDATE ha_entities SET attributes_json = json_set(attributes_json, '$.next_setting', ?) WHERE entity_id = 'sun.sun'", ("2026-10-01T15:16:30+00:00",))
    fake.tick(30)
    send(app, s, {"target_id": tid})
    sent()
    assert runs(c, sid) == first


def test_the_runs_of_a_moved_hour_are_told_apart_in_the_log(world, home):  # noqa: F811
    """The new hour is five minutes after the old one, and its message never comes: the log does not show the old run for it."""
    app, s, c, fake, _tr = world
    light(app, "on")
    sid = made(c, on_place("Off", aim(LIVING, kinds=L), ("13:05:00",)))["id"]
    fake.tick(301)
    sent()
    mirror_switch(app, fake, sid)
    fake.tick(100)
    assert edit(c, sid, slots=[slot("13:09:00", None)]).status_code == 200
    with app.state.db.connection() as conn:
        schedules.settle_runs(conn, fake.now())
        conn.execute("INSERT INTO schedule_runs(id, schedule_id, slot_index, started_at, result, via) VALUES ('r-new', ?, 0, '2026-09-30T10:09:00Z', 'pending', 'component')", (sid,))
    fake.tick(200)
    with app.state.db.connection() as conn:
        schedules.settle_runs(conn, fake.now())
        assert conn.execute("SELECT result FROM schedule_runs WHERE id = 'r-new'").fetchone()[0] == "pending"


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


# ---------------------------------------------------------------- a person, from the hour on

def test_a_person_after_the_hour_comes_before_a_late_run(world, home):  # noqa: F811
    app, s, c, fake, _tr = world
    sid = made(c, on_place("Off", aim(LIVING, kinds=L), ("13:05:00",)))["id"]
    away(app, fake, 420)
    light(app, "on")
    with app.state.db.connection() as conn:
        conn.execute("INSERT INTO ha_actions(id, entity_id, action_id, arguments_json, principal_user_id, principal_username, client_request_id, status, requested_at, via) "
                     "VALUES ('p1', ?, 'light.turn_on', '{}', 'dev-joni', 'joni', 'p1', 'done', '2026-09-30T10:06:00Z', 'devices')", (LIGHT,))
    fake.tick(61)
    late(app, s)
    assert light(app) == "on" and (LIGHT, "turn_off") not in home
    assert info(c, sid)["runs"][0]["detail"]["by_person"] == 1


# ---------------------------------------------------------------- a schedule that runs once

def switch_as_reported(app, fake, sid: str, changed: str) -> None:
    st = fake.states[sid]
    with app.state.db.connection() as conn:
        ha_sync.upsert_state(conn, {"entity_id": st["entity_id"], "state": st["state"], "attributes": dict(st["attributes"]), "last_changed": changed, "last_updated": changed})


def once(c, repeat: str, **kw: Any) -> str:
    return made(c, on_place("Once", aim(LIVING, kinds=L), ("13:05:00",), repeat=repeat, **kw))["id"]


def test_once_turned_off_by_the_component_at_its_minute_is_made_up_for(world, home):  # noqa: F811
    app, s, c, fake, _tr = world
    light(app, "on")
    sid = once(c, "pause")
    away(app, fake, 480)
    fake.tick(1)
    assert fake.items[sid]["enabled"] is False
    switch_as_reported(app, fake, sid, "2026-09-30T10:06:00+00:00")
    fake.tick(61)
    late(app, s)
    assert light(app) == "off" and ran(app) == [(HOUR, "sent")] and notices(app, "schedule.not_confirmed") == []


@pytest.mark.parametrize("minutes,result", [(3, "sent"), (9, "sent"), (11, "late")])
def test_once_that_is_gone_when_arx_is_back_is_done_within_ten_minutes_and_said_after_them(world, home, minutes, result):  # noqa: F811
    app, s, c, fake, _tr = world
    light(app, "on")
    sid = once(c, "single")
    away(app, fake, 300 + minutes * 60, 180)
    fake.tick(1)
    with app.state.db.connection() as conn:
        schedules.MIRROR.apply_items(conn, [dict(i) for i in fake.items.values()], full=True)
    assert sid not in fake.items
    fake.tick(61)
    late(app, s)
    late(app, s)
    assert ran(app) == [(HOUR, result)]
    said = notices(app, "schedule.not_confirmed")
    if result == "sent":
        assert home == [(LIGHT, "turn_off")] and light(app) == "off" and said == []
    else:
        assert home == [] and light(app) == "on" and len(said) == 1 and "Once" in said[0]["body"]


@pytest.mark.parametrize("repeat", ["single", "pause"])
def test_once_that_is_gone_is_done_once_and_not_after_every_disconnection(world, home, repeat):  # noqa: F811
    """The next day Arx is disconnected at the same hour: what was gone before the hour could not start in it."""
    app, s, c, fake, _tr = world
    light(app, "on")
    sid = once(c, repeat)
    for day in range(3):
        away(app, fake, 480)
        fake.tick(1)
        with app.state.db.connection() as conn:
            schedules.MIRROR.apply_items(conn, [dict(i) for i in fake.items.values()], full=True)
        if repeat == "pause" and not day:
            switch_as_reported(app, fake, sid, fake.now().isoformat())
        fake.tick(61)
        late(app, s)
        assert ran(app) == [(HOUR, "sent")] and home == [(LIGHT, "turn_off")], day
        light(app, "on")
        fake.tick(86400 - 542)
    assert notices(app, "schedule.not_confirmed") == []


@pytest.mark.parametrize("minutes,result", [(3, "sent"), (11, "late")])
def test_once_that_was_turned_off_at_another_time_is_done_within_ten_minutes(world, home, minutes, result):  # noqa: F811
    app, s, c, fake, _tr = world
    light(app, "on")
    sid = once(c, "pause")
    away(app, fake, 300 + minutes * 60)
    fake.tick(1)
    with app.state.db.connection() as conn:
        schedules.MIRROR.apply_items(conn, [dict(i) for i in fake.items.values()], full=True)
    switch_as_reported(app, fake, sid, fake.now().isoformat())
    fake.tick(61)
    late(app, s)
    assert ran(app) == [(HOUR, result)] and len(home) == (result == "sent") and len(notices(app, "schedule.not_confirmed")) == (result == "late")


def test_once_whose_message_was_lost_is_made_up_for_after_it_removed_itself(world, home):  # noqa: F811
    """Arx was connected: it saw the slot start, and the schedule go a minute later."""
    app, s, c, fake, _tr = world
    light(app, "on")
    sid = once(c, "single")
    fake.on_target = None
    fake.tick(301)
    mirror_switch(app, fake, sid)
    fake.tick(60)
    assert sid not in fake.items
    schedules.MIRROR.on_component_event({"event": {"event": "scheduler_item_removed", "schedule_id": sid}})
    fake.tick(90)
    late(app, s)
    assert light(app) == "off" and ran(app) == [(HOUR, "sent")]


@pytest.mark.parametrize("repeat", ["single", "pause"])
@pytest.mark.parametrize("how", ["delete", "disable"])
def test_once_that_a_person_stopped_through_arx_says_nothing(world, home, repeat, how):  # noqa: F811
    app, s, c, fake, _tr = world
    light(app, "on")
    schedule = made(c, on_place("Once", aim(LIVING, kinds=L), ("13:05:00",), repeat=repeat))
    fake.tick(120)
    body = {"client_request_id": rid(), **({"base_revision": one(c, schedule["id"])["revision"], "confirm": True} if how == "delete" else {})}
    r = post_json(c, f"/schedules/{schedule['id']}/{how}", body)
    assert r.status_code == 200, r.text
    away(app, fake, 420, 180 - 120)
    fake.tick(61)
    late(app, s)
    assert home == [] and ran(app) == [] and notices(app, "schedule.not_confirmed") == []


def read_again(app, fake) -> None:
    with app.state.db.connection() as conn:
        schedules.MIRROR.apply_items(conn, [dict(i) for i in fake.items.values()], full=True)


def test_once_is_not_done_twice_when_its_message_comes_after_all(world, home):  # noqa: F811
    app, s, c, fake, _tr = world
    light(app, "on")
    target = target_of(fake, once(c, "single"))
    away(app, fake, 480)
    fake.tick(1)
    read_again(app, fake)
    fake.tick(61)
    late(app, s)
    light(app, "on")  # a person turned it on again since
    send(app, s, {"target_id": target})
    late(app, s)
    assert home == [(LIGHT, "turn_off")] and light(app) == "on" and ran(app) == [(HOUR, "sent")]


@pytest.mark.parametrize("status", ["pending", "unknown", "ok", "failed"])
@pytest.mark.parametrize("op", ["delete", "disable"])
def test_once_that_a_person_asked_arx_to_stop_after_its_hour_is_never_done(world, home, op, status):  # noqa: F811
    """Whatever came of the request: the component may have been the one that was first."""
    app, s, c, fake, _tr = world
    light(app, "on")
    sid = once(c, "single" if op == "delete" else "pause")
    away(app, fake, 420)
    with app.state.db.connection() as conn:
        user = conn.execute("SELECT saved_by FROM schedule_targets WHERE schedule_id = ?", (sid,)).fetchone()[0]
        op_id, _ = schedules.begin_op(conn, type("P", (), {"user_id": user, "username": "joni"})(), rid(), op, sid)
        schedules.finish_op(conn, op_id, status) if status != "pending" else None
    fake.tick(1)
    read_again(app, fake)
    fake.tick(61)
    late(app, s)
    assert home == [] and ran(app) == [] and notices(app, "schedule.not_confirmed") == []


@pytest.mark.parametrize("repeat,how", [("single", "delete"), ("single", "disable"), ("pause", "disable"), ("pause", "delete")])
def test_once_that_a_person_stops_through_arx_when_it_is_gone_already_is_never_done(world, home, repeat, how):  # noqa: F811
    """The screen still shows it, the component is done with it, and Arx did not make up for its hour yet."""
    app, s, c, fake, _tr = world
    light(app, "on")
    schedule = made(c, on_place("Once", aim(LIVING, kinds=L), ("13:05:00",), repeat=repeat))
    seen = one(c, schedule["id"])["revision"]
    away(app, fake, 420)
    fake.tick(1)
    read_again(app, fake)
    r = post_json(c, f"/schedules/{schedule['id']}/{how}", {"client_request_id": rid(), **({"base_revision": seen, "confirm": True} if how == "delete" else {})})
    if repeat == "single":
        assert r.status_code == 404, r.text
    fake.tick(61)
    late(app, s)
    assert home == [] and ran(app) == [] and notices(app, "schedule.not_confirmed") == []


def test_once_that_is_stopped_through_arx_between_the_look_and_the_act_is_not_done(world, home, monkeypatch):  # noqa: F811
    app, s, c, fake, _tr = world
    light(app, "on")
    schedule = made(c, on_place("Once", aim(LIVING, kinds=L), ("13:05:00",), repeat="single"))
    away(app, fake, 420)
    fake.tick(1)
    read_again(app, fake)
    fake.tick(61)
    waiting: list[Any] = []
    monkeypatch.setattr(schedule_target_events, "DISPATCH", waiting.append)
    late(app, s)
    assert post_json(c, f"/schedules/{schedule['id']}/delete", {"client_request_id": rid(), "base_revision": schedule["revision"], "confirm": True}).status_code == 404
    for run in waiting:
        run()
    sent()
    assert waiting and home == [] and ran(app) == []


NEXT = "2026-10-01T10:05:00Z"  # 13:05 of the next day


def ran_and_turned_itself_off(world, home, start: str = "13:05:00", after: int = 300) -> str:  # noqa: F811
    """A schedule that runs once ran at its hour and is off since. Arx read that, and a person turned the light on again."""
    app, s, c, fake, _tr = world
    light(app, "on")
    sid = made(c, on_place("Once", aim(LIVING, kinds=L), (start,), repeat="pause"))["id"]
    fake.tick(after + 1)
    sent()
    fake.tick(120)
    assert fake.items[sid]["enabled"] is False
    read_again(app, fake)
    switch_as_reported(app, fake, sid, fake.now().isoformat())
    late(app, s)
    assert home == [(LIGHT, "turn_off")] and [r for _at, r in ran(app)] == ["sent"]
    light(app, "on")
    home.clear()
    return sid


def platform_restarts(app, fake, sid: str) -> None:
    """The state machine of the home platform is new: every `last_changed` is the time of its start."""
    switch_as_reported(app, fake, sid, fake.now().isoformat())


@pytest.mark.parametrize("deaf", [False, True])
@pytest.mark.parametrize("start,after", [("13:05:00", 300), ("sunset+00:00:00", 5 * 3600 + 15 * 60)])
def test_once_that_ran_yesterday_is_not_done_again_when_the_platform_restarts_at_its_hour(world, home, start, after, deaf):  # noqa: F811
    app, s, _c, fake, _tr = world
    sid = ran_and_turned_itself_off(world, home, start, after)
    with app.state.db.connection() as conn:
        conn.execute("UPDATE ha_entities SET attributes_json = json_set(attributes_json, '$.next_setting', ?) WHERE entity_id = 'sun.sun'", ("2026-10-01T15:15:00+00:00",))
    fake.tick(86400 - 121)  # its hour, a day later
    left = fake.now().isoformat()
    fake.tick(80)
    platform_restarts(app, fake, sid)
    if deaf:
        ha_history.note_connect_gap(app.state.db, left, fake.now().isoformat())
        read_again(app, fake)
    fake.tick(90)
    late(app, s)
    assert home == [] and light(app) == "on" and len(ran(app)) == 1 and notices(app, "schedule.not_confirmed") == []


def test_once_at_a_sunset_that_is_computed_later_than_it_was_is_still_made_up_for(world, home):  # noqa: F811
    """The component turned it off a minute after the sunset, and the sunset of today is computed 90 seconds later since: that is not "off before its hour"."""
    app, s, c, fake, _tr = world
    light(app, "on")
    sid = made(c, on_place("Once", aim(LIVING, kinds=L), ("sunset+00:00:00",), repeat="pause"))["id"]
    fake.on_target = None  # its message was lost
    fake.tick(5 * 3600 + 15 * 60 + 1)
    fake.tick(60)
    assert fake.items[sid]["enabled"] is False
    read_again(app, fake)
    switch_as_reported(app, fake, sid, fake.now().isoformat())
    with app.state.db.connection() as conn:
        conn.execute("UPDATE ha_entities SET attributes_json = json_set(attributes_json, '$.next_setting', ?) WHERE entity_id = 'sun.sun'", ("2026-10-01T15:16:30+00:00",))
    fake.tick(180)
    late(app, s)
    assert home == [(LIGHT, "turn_off")] and [r for _at, r in ran(app)] == ["sent"]


@pytest.mark.parametrize("minutes,result", [(0, "sent"), (3, "sent"), (11, "late")])
def test_once_that_a_person_turned_off_and_on_again_before_its_hour_acts_and_is_made_up_for(world, home, minutes, result):  # noqa: F811
    """`minutes`: how late Arx is back after a restart that covered the hour; 0: it heard the hour."""
    app, s, _c, fake, _tr = world
    sid = ran_and_turned_itself_off(world, home)
    fake.tick(86400 - 421)  # 13:00 of the next day
    for on in (True, False, True):  # on the home platform, not through Arx
        fake.items[sid]["enabled"] = on
        fake.states[sid]["state"] = "on" if on else "off"
        fake.tick(20)
        read_again(app, fake)
    if minutes:
        away(app, fake, 240 + minutes * 60, 90)
        platform_restarts(app, fake, sid)
        read_again(app, fake)
        fake.tick(61)
    else:
        fake.tick(241)
        sent()
    late(app, s)
    late(app, s)
    assert ran(app) == [(HOUR, "sent"), (NEXT, result)] and len(home) == (result == "sent")


def test_a_schedule_that_was_turned_on_again_outside_arx_is_still_made_up_for(world, home):  # noqa: F811
    """The last thing Arx was asked is to turn it off, days ago; it is on now, so its missed hour counts."""
    app, s, c, fake, _tr = world
    light(app, "on")
    sid = made(c, on_place("Every day", aim(LIVING, kinds=L), ("13:05:00",)))["id"]
    assert post_json(c, f"/schedules/{sid}/disable", {"client_request_id": rid()}).status_code == 200
    fake.items[sid]["enabled"] = True
    fake.states[sid]["state"] = "on"
    fake.tick(30)
    read_again(app, fake)
    away(app, fake, 420, 150)
    fake.tick(61)
    late(app, s)
    assert home == [(LIGHT, "turn_off")] and ran(app) == [(HOUR, "sent")]


def test_once_that_ran_is_not_looked_for_again(world, home):  # noqa: F811
    app, s, c, fake, _tr = world
    light(app, "on")
    sid = once(c, "single")
    fake.tick(301)
    sent()
    fake.tick(61)
    schedules.MIRROR.on_component_event({"event": {"event": "scheduler_item_removed", "schedule_id": sid}})
    fake.tick(300)
    late(app, s)
    assert ran(app) == [(HOUR, "sent")] and notices(app, "schedule.not_confirmed") == []


# ---------------------------------------------------------------- a place that Arx does not know

def test_a_schedule_whose_place_is_not_known_is_said_once_and_marked(world, home):  # noqa: F811
    """What the restore of a backup from before the last change of the place leaves: the component holds an id that Arx does not have."""
    app, s, c, fake, _tr = world
    sid = made(c, on_place("Off", aim(LIVING, kinds=L), ("13:05:00",)))["id"]
    with app.state.db.connection() as conn:
        conn.execute("DELETE FROM schedule_targets")
    late(app, s)
    fake.tick(301)
    late(app, s)
    with app.state.db.connection() as conn:
        conn.execute("UPDATE notifications SET last_at = '2026-01-01T00:00:00Z', first_at = '2026-01-01T00:00:00Z'")
    fake.tick(86400)
    late(app, s)
    said = notices(app, "schedule.not_confirmed")
    assert len(said) == 1 and "Off" in said[0]["body"] and home == []
    assert "place_unknown" in [w["code"] for w in one(c, sid)["warnings"]]
    listed = next(x for x in c.get("/api/v1/schedules", params={"limit": 500}).json()["items"] if x["id"] == sid)
    assert "place_unknown" in [w["code"] for w in listed["warnings"]] and listed["can"]["delete"] and listed["can"]["toggle"]
    review = c.get("/api/v1/schedules/review").json()
    assert "place_unknown" in json.dumps(review)


# ---------------------------------------------------------------- a message about an hour from before the save

@pytest.mark.parametrize("how", ["new", "moved"])
def test_a_message_in_the_middle_of_a_slot_that_was_just_saved_is_not_a_late_run(world, home, how):  # noqa: F811
    app, s, c, fake, _tr = world
    light(app, "on")
    if how == "new":
        sid = made(c, {**on_place("Long", aim(LIVING, kinds=L), ("12:00:00",)), "slots": [slot("12:00:00", "15:00:00")]})["id"]
    else:
        sid = made(c, {**on_place("Long", aim(LIVING, kinds=L), ("16:00:00",)), "slots": [slot("16:00:00", "17:00:00")]})["id"]
        fake.tick(60)
        r = edit(c, sid, slots=[slot("12:00:00", "15:00:00")])
        assert r.status_code == 200, r.text
    fake.tick(2)
    send(app, s, {"target_id": target_of(fake, sid)})
    sent()
    assert notices(app, "schedule.not_confirmed") == [] and home == []
    assert [r for _at, r in runs(c, sid)] == ["before_save"]


@pytest.mark.parametrize("change,acts", [("another place", False), ("devices", False), ("off outside", False), ("another name", True), ("ran and went", True)])
def test_a_missed_start_acts_only_for_the_place_that_its_schedule_still_holds(world, home, monkeypatch, change, acts):  # noqa: F811
    """What changed between the look and the act: the missed starts before it took their time."""
    app, s, c, fake, _tr = world
    light(app, "on")
    went = change == "ran and went"
    sid = made(c, on_place("Evening", aim(LIVING, kinds=L), ("13:05:00",), **({"repeat": "single"} if went else {})))["id"]
    fake.on_target = None  # its message was lost
    if went:
        fake.tick(301)
        mirror_switch(app, fake, sid)
        gone = {sid: dict(fake.items[sid])}
        fake.tick(60)
        with app.state.db.connection() as conn:
            schedules.MIRROR.apply_items(conn, list(gone.values()), full=True)
        fake.tick(90)
    else:
        away(app, fake, 420)
        fake.tick(1)
        read_again(app, fake)
        fake.tick(61)
    waiting: list[Any] = []
    monkeypatch.setattr(schedule_target_events, "DISPATCH", waiting.append)
    assert late(app, s) == 1 and len(waiting) == 1
    if change == "another place":
        assert edit(c, sid, target=aim(("area", "sch_bedrooms"))).status_code == 200
    elif change == "devices":
        r = put_draft(c, sid, draft_of("Evening", [slot("13:05:00", None, act("light.turn_off", LIGHT))]), one(c, sid)["revision"])
        assert r.status_code == 200, r.text
    elif change == "another name":
        assert edit(c, sid, name="Renamed").status_code == 200
    elif went:
        schedules.MIRROR.on_component_event({"event": {"event": "scheduler_item_removed", "schedule_id": sid}})
    else:
        fake.items[sid]["enabled"] = False
        read_again(app, fake)
    waiting[0]()
    sent()
    assert (home, ran(app)) == (([(LIGHT, "turn_off")], [(HOUR, "sent")]) if acts else ([], []))
    assert notices(app, "schedule.not_confirmed") == []
