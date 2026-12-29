"""SCHEDULE-AREA-TARGET-2850: the hour of a schedule on a place comes. The fake component calls the bridge's `run_target` as the real one does, the event
reaches Arx (or does not), and Arx acts at most once for each planned start. World: tests/schedules_fixture.py; the clock is the fake's (13:00 in Israel)."""
from __future__ import annotations

from typing import Any

import pytest
from schedules_fixture import *  # noqa: F401,F403
from schedules_fixture import as_user, cond, post_json, rid, slot
from test_schedule_area_target_writes_2850 import API, BEDROOMS, RUN, aim, bridge, edit, floor_manager, info, made, on_place, target_of

from smplwise.services import device_bulk, ha_sync, schedule_target_events, schedules

LIVING = ("area", "sch_living")


@pytest.fixture()
def world(sched_app, monkeypatch):
    app, s, c, fake, tr = sched_app
    bridge(c, fake, tr, "0.11.0")
    monkeypatch.setattr(schedule_target_events, "DISPATCH", lambda run: run())
    fake.on_target = lambda data: send(app, s, data)
    sent()  # another test's
    yield sched_app
    sent()


def sent() -> None:
    """Wait for the group actions on their way: they hold their devices."""
    for t in list(device_bulk.RUNNER._threads.values()):
        t.join(30)


def send(app, s, data: Any) -> None:
    schedule_target_events.on_event(app.state.db, s, {"event": {"event_type": "smplwise_arx_schedule_target", "data": data}})


def at(minutes: int, **kw: Any) -> dict[str, Any]:
    """The living room's air conditioner off, `minutes` from now."""
    hour, minute = divmod(13 * 60 + minutes, 60)
    return on_place("Living off", aim(LIVING), (f"{hour:02d}:{minute:02d}:00",), **kw)


def runs(c, sid: str) -> list[tuple[str, str]]:
    return [(r["started_at"], r["result"]) for r in info(c, sid)["runs"]]


def mirror_switch(app, fake, sid: str) -> None:
    """The switch of the schedule as the home platform reports it now, through the product's own state path."""
    st, now = fake.states[sid], fake.now().isoformat()
    with app.state.db.connection() as conn:
        old = conn.execute("SELECT state FROM ha_entities WHERE entity_id = ?", (st["entity_id"],)).fetchone()
        new = {"entity_id": st["entity_id"], "state": st["state"], "attributes": dict(st["attributes"]), "last_changed": now, "last_updated": now}
        ha_sync.upsert_state(conn, new)
        schedules.MIRROR.on_entity_state(conn, {**new, "platform": "scheduler", "unique_id": sid}, {"state": old["state"] if old else "on", "attributes": {}})


def late(app, s) -> int:
    return schedule_target_events.janitor(app.state.db, s)


def notices(app, source: str) -> list[Any]:
    with app.state.db.connection(mode="read") as conn:
        return conn.execute("SELECT * FROM notifications WHERE source = ? ORDER BY rowid", (source,)).fetchall()


def test_the_hour_comes_and_the_place_is_turned_off_once(world):
    app, s, c, fake, _tr = world
    sid = made(c, at(5))["id"]
    fake.tick(301)
    assert [f["service"] for f in fake.actions_fired] == [RUN]
    assert runs(c, sid) == [("2026-09-30T10:05:00Z", "sent")] and info(c, sid)["runs"][0]["detail"]["manual"] is False
    send(app, s, {"target_id": target_of(fake, sid)})  # the component starts a slot again after a restart
    assert len(runs(c, sid)) == 1
    with app.state.db.connection(mode="read") as conn:
        assert [tuple(r) for r in conn.execute("SELECT principal_username, entity_count FROM device_bulk_actions").fetchall()] == [("joni", 1)]


def test_the_next_day_is_another_run(world):
    _app, _s, c, fake, _tr = world
    sid = made(c, at(5))["id"]
    fake.tick(301)
    fake.tick(86400)
    assert [r[0] for r in runs(c, sid)] == ["2026-10-01T10:05:00Z", "2026-09-30T10:05:00Z"]


def test_a_run_by_hand_does_not_take_the_place_of_the_hour(world):
    _app, _s, c, fake, _tr = world
    sid = made(c, at(5))["id"]
    assert post_json(c, f"/schedules/{sid}/run", {"slot_index": 0, "client_request_id": rid()}).status_code == 202
    sent()
    fake.tick(301)
    assert [m["detail"]["manual"] for m in info(c, sid)["runs"]] == [False, True]


@pytest.mark.parametrize("data", [None, {}, {"target_id": 7}, {"target_id": "x" * 24}, {"target_id": "0" * 24}, {"target_id": "0" * 24, "entity_id": "climate.living_room"}])
def test_a_message_that_names_no_target_does_nothing(world, data):
    app, s, c, _fake, _tr = world
    made(c, at(5))
    send(app, s, data)
    with app.state.db.connection(mode="read") as conn:
        assert conn.execute("SELECT COUNT(*) FROM schedule_target_runs").fetchone()[0] == 0


@pytest.mark.parametrize("why", ["no_slot", "disabled", "not_in_use", "no_schedule"])
def test_a_message_outside_the_schedule_does_nothing_and_is_written_down(world, why):
    app, s, c, fake, _tr = world
    schedule = made(c, at(5))
    sid = schedule["id"]
    tid = target_of(fake, sid)
    if why == "disabled":
        assert post_json(c, f"/schedules/{sid}/disable", {"client_request_id": rid()}).status_code == 200
    if why == "not_in_use":
        assert edit(c, sid, target=aim(LIVING, kinds=("lighting",))).status_code == 200
    if why == "no_schedule":
        assert post_json(c, f"/schedules/{sid}/delete", {"base_revision": schedule["revision"], "confirm": True, "client_request_id": rid()}).status_code == 200
    if why != "no_slot":
        fake.on_target = None
        fake.tick(301)
    send(app, s, {"target_id": tid})
    with app.state.db.connection(mode="read") as conn:
        assert conn.execute("SELECT COUNT(*) FROM schedule_target_runs").fetchone()[0] == 0
        assert [r["reason"] for r in conn.execute("SELECT reason FROM audit_log WHERE action = 'schedule.target_run'").fetchall()] == [why]


# ---------------------------------------------------------------- the message did not come

def silent(world, minutes_after: float, draft: dict[str, Any] | None = None) -> str:
    """The component starts the slot, nobody hears it, and Arx looks `minutes_after` the hour."""
    app, s, c, fake, _tr = world
    sid = made(c, draft or at(5))["id"]
    fake.on_target = None
    fake.tick(300)
    fake.tick(61)
    mirror_switch(app, fake, sid)
    fake.tick(minutes_after * 60 - 61)
    late(app, s)
    return sid


def test_nine_minutes_late_it_still_acts(world):
    app, s, c, _fake, _tr = world
    sid = silent(world, 9)
    assert runs(c, sid) == [("2026-09-30T10:05:00Z", "sent")]
    assert late(app, s) == 0 and len(runs(c, sid)) == 1
    assert notices(app, "schedule.not_confirmed") == []


def test_eleven_minutes_late_it_is_skipped_and_said(world):
    app, s, c, _fake, _tr = world
    sid = silent(world, 11)
    assert runs(c, sid) == [("2026-09-30T10:05:00Z", "late")]
    assert late(app, s) == 0 and len(notices(app, "schedule.not_confirmed")) == 1


def test_a_message_that_may_still_be_on_its_way_is_waited_for(world):
    _app, _s, c, _fake, _tr = world
    sid = silent(world, 1.5)
    assert runs(c, sid) == []


def test_without_a_sign_that_the_slot_started_nothing_is_done(world):
    app, s, c, fake, _tr = world
    sid = made(c, at(5))["id"]
    fake.on_target = None
    fake.tick(300 + 240)
    assert late(app, s) == 0 and runs(c, sid) == []


def test_a_slot_whose_conditions_did_not_hold_is_not_made_up_for(world):
    app, s, c, _fake, _tr = world
    sid = silent(world, 5, at(5, conditions=[cond("on")]))
    assert runs(c, sid) == [] and notices(app, "schedule.not_confirmed") == []


def test_a_message_in_the_middle_of_a_long_slot_is_too_late_unless_it_waits_for_a_condition(world):
    app, s, c, fake, _tr = world
    out = {}
    for name, track in (("plain", False), ("track", True)):
        draft = at(5, conditions=[cond("off")], track=track)
        draft["slots"] = [slot("13:05:00", "15:00:00")]
        out[name] = made(c, {**draft, "name": name})["id"]
    fake.on_target = None
    fake.tick(3600)
    for sid in out.values():
        send(app, s, {"target_id": target_of(fake, sid)})
        sent()
    assert runs(c, out["plain"]) == [("2026-09-30T10:05:00Z", "late")] and runs(c, out["track"])[0][1] in ("sent", "nothing")


# ---------------------------------------------------------------- the rights of whoever chose the place

def test_part_of_the_place_was_lost_the_rest_goes_on_and_the_managers_hear_once(world):
    app, _s, c, fake, _tr = world
    floor_manager(c, "dana", "climate.bedroom_1", "climate.bedroom_2")
    sid = made(c, on_place(times=("13:05:00",)), "dana")["id"]
    with app.state.db.connection() as conn:
        conn.execute("UPDATE ha_entities SET state = 'cool' WHERE entity_id IN ('climate.bedroom_1', 'climate.bedroom_2')")
    fake.tick(301)
    assert runs(c, sid)[0][1] == "sent"
    assert len(notices(app, "schedule.partial")) == 1  # the study is in the place and was never theirs
    fake.tick(86400)
    assert len(notices(app, "schedule.partial")) == 1


def test_whoever_chose_the_place_is_not_active_any_more(world):
    app, _s, c, fake, _tr = world
    floor_manager(c, "dana", "climate.bedroom_1")
    sid = made(c, on_place(times=("13:05:00",)), "dana")["id"]
    with app.state.db.connection() as conn:
        conn.execute("UPDATE users SET active = 0 WHERE id = 'dev-dana'")
    fake.tick(301)
    assert runs(c, sid) == [("2026-09-30T10:05:00Z", "refused")]
    assert len(notices(app, "schedule.not_confirmed")) == 1
    with app.state.db.connection(mode="read") as conn:
        assert conn.execute("SELECT COUNT(*) FROM device_bulk_actions").fetchone()[0] == 0


# ---------------------------------------------------------------- what the runs list says, and what is cleared

def test_the_run_is_settled_by_what_the_group_action_reported(world):
    app, _s, c, fake, _tr = world
    sid = made(c, at(5))["id"]
    fake.tick(301)
    mirror_switch(app, fake, sid)
    sent()
    for outcome, want in (("sending", "pending"), ("done", None)):
        with app.state.db.connection() as conn:
            conn.execute("UPDATE device_bulk_actions SET status = ?", (outcome,))
            if want is None:
                conn.execute("UPDATE ha_actions SET status = 'confirmed', observed_state = 'off', confirmed_at = '2026-09-30T10:05:03Z', error = NULL")
            fake.tick(30)
            schedules.settle_runs(conn)
        run = c.get(f"{API}/schedules/runs", params={"schedule_id": sid}).json()["items"][0]
        assert run["result"] == (want or "confirmed"), run
    assert [e["entity_id"] for e in run["detail"]["entities"]] == ["climate.living_room"]


def test_an_hour_that_was_not_acted_on_is_not_confirmed(world):
    app, _s, c, fake, _tr = world
    floor_manager(c, "dana", "climate.bedroom_1")
    sid = made(c, on_place(times=("13:05:00",)), "dana")["id"]
    with app.state.db.connection() as conn:
        conn.execute("UPDATE users SET active = 0 WHERE id = 'dev-dana'")
    fake.tick(301)
    mirror_switch(app, fake, sid)
    fake.tick(30)
    with app.state.db.connection() as conn:
        schedules.settle_runs(conn)
    assert c.get(f"{API}/schedules/runs", params={"schedule_id": sid}).json()["items"][0]["result"] == "not_confirmed"


def test_only_targets_nobody_can_come_back_to_are_cleared(world):
    app, _s, c, fake, _tr = world
    kept, edited, trashed = made(c, at(5)), made(c, at(6)), made(c, at(7))
    first = target_of(fake, edited["id"])
    assert edit(c, edited["id"], target=aim(BEDROOMS)).status_code == 200
    assert post_json(c, f"/schedules/{trashed['id']}/delete", {"base_revision": trashed["revision"], "confirm": True, "client_request_id": rid()}).status_code == 200
    ids = lambda: {r[0] for r in conn.execute("SELECT id FROM schedule_targets").fetchall()}  # noqa: E731
    with app.state.db.connection() as conn:
        from smplwise.services import schedule_targets

        before = ids()
        assert schedule_targets.prune(conn, fake.now(), 90) == 0
        conn.execute("UPDATE schedule_targets SET saved_at = '2026-07-01T00:00:00Z'")
        assert schedule_targets.prune(conn, fake.now(), 90) == 1
        assert before - ids() == {first} and target_of(fake, kept["id"]) in ids()
        conn.execute("UPDATE schedule_trash SET expires_at = '2026-08-01T00:00:00Z'")
        conn.execute("UPDATE schedule_meta SET gone_at = '2026-08-01T00:00:00Z' WHERE schedule_id = ?", (trashed["id"],))
        assert schedule_targets.prune(conn, fake.now(), 90) == 1
