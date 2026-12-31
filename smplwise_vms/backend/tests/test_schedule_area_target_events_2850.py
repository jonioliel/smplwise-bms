"""SCHEDULE-AREA-TARGET-2850: the hour of a schedule on a place comes. The fake component calls the bridge's `run_target` as the real one does, the event
reaches Arx (or does not), and Arx acts at most once for each planned start. World: tests/schedules_fixture.py; the clock is the fake's (13:00 in Israel)."""
from __future__ import annotations

import json
import threading
from typing import Any

import pytest
from schedules_fixture import *  # noqa: F401,F403
from schedules_fixture import as_user, cond, post_json, rid, slot
from test_schedule_area_target_writes_2850 import API, BEDROOMS, RUN, aim, bridge, edit, floor_manager, info, made, on_place, one, sent, target_of

from smplwise.db import now_iso
from smplwise.services import device_bulk, ha_client, ha_history, ha_sync, schedule_target_events, schedules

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


@pytest.fixture()
def answers(world, monkeypatch) -> threading.Event:
    """The home platform turns off what it is asked to, and reports it. Clear the event to hold its answers."""
    app, go = world[0], threading.Event()
    go.set()

    def execute(_settings: Any, payload: dict[str, Any], **_kw: Any) -> dict[str, Any]:
        go.wait(20)
        now = now_iso()
        with app.state.db.write_aside() as conn:
            ha_sync.upsert_state(conn, {"entity_id": payload["data"]["entity_id"], "state": "off", "attributes": {}, "last_changed": now, "last_updated": now})
        return {"ok": True, "context_id": "ctx"}

    monkeypatch.setattr(ha_client, "call_bridge_execute", execute)
    monkeypatch.setattr(device_bulk, "POLL_S", 0.1)
    yield go
    go.set()
    sent()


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


def test_nine_minutes_late_it_still_acts(world, answers):
    app, s, c, _fake, _tr = world
    sid = silent(world, 9)
    assert runs(c, sid) == [("2026-09-30T10:05:00Z", "sent")]
    assert late(app, s) == 0 and len(runs(c, sid)) == 1
    sent()  # with the answers of the home platform, not before them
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


def off_for_the_slot(world, minutes: float, draft: dict[str, Any] | None = None) -> str:
    """Arx is off from two minutes before the hour until `minutes` after it. It hears nothing, and no sign of the slot is left on the schedule's switch."""
    app, s, c, fake, _tr = world
    sid = made(c, draft or at(5))["id"]
    fake.on_target = None
    fake.tick(180)
    left = fake.now().isoformat()
    fake.tick(120 + minutes * 60)
    assert ha_history.note_connect_gap(app.state.db, left, fake.now().isoformat())  # what the connection writes when it is back
    fake.tick(61)
    late(app, s)
    return sid


@pytest.mark.parametrize("minutes", [3, 9, 9.9])
def test_off_for_the_whole_slot_and_back_within_ten_minutes_it_acts(world, answers, minutes):
    app, s, c, _fake, _tr = world
    sid = off_for_the_slot(world, minutes)
    assert runs(c, sid) == [("2026-09-30T10:05:00Z", "sent")]
    assert late(app, s) == 0 and len(runs(c, sid)) == 1
    sent()  # with the answers of the home platform, not before them
    assert notices(app, "schedule.not_confirmed") == []


@pytest.mark.parametrize("minutes", [10.1, 11, 300])
def test_off_for_the_whole_slot_and_back_later_it_is_skipped_and_said(world, minutes):
    app, s, c, _fake, _tr = world
    sid = off_for_the_slot(world, minutes)
    assert runs(c, sid) == [("2026-09-30T10:05:00Z", "late")]
    assert late(app, s) == 0 and len(notices(app, "schedule.not_confirmed")) == 1
    with app.state.db.connection(mode="read") as conn:
        assert conn.execute("SELECT COUNT(*) FROM ha_actions").fetchone()[0] == 0


def in_the_log(app, c, fake, sid: str) -> list[tuple[str, str]]:
    sent()
    fake.tick(30)
    with app.state.db.connection() as conn:
        schedules.settle_runs(conn, fake.now())
    return [(r["started_at"], r["result"]) for r in c.get(f"{API}/schedules/runs", params={"schedule_id": sid}).json()["items"]]


@pytest.mark.parametrize("minutes,result", [(9, "confirmed"), (11, "not_confirmed")])
def test_a_slot_it_was_off_for_is_in_the_runs_of_all_the_schedules(world, answers, minutes, result):
    app, _s, c, fake, _tr = world
    sid = off_for_the_slot(world, minutes)
    assert in_the_log(app, c, fake, sid) == [("2026-09-30T10:05:00Z", result)]


@pytest.mark.parametrize("minutes,result", [(9, "confirmed"), (11, "not_confirmed")])
def test_back_in_the_middle_of_a_long_slot_there_is_one_row_at_its_hour(world, answers, minutes, result):
    app, s, c, fake, _tr = world
    draft = {**at(5), "slots": [slot("13:05:00", "15:00:00")]}
    sid = made(c, draft)["id"]
    fake.on_target = None
    fake.tick(180)
    left = fake.now().isoformat()
    fake.tick(120 + minutes * 60)
    ha_history.note_connect_gap(app.state.db, left, fake.now().isoformat())
    mirror_switch(app, fake, sid)
    fake.tick(61)
    late(app, s)
    assert in_the_log(app, c, fake, sid) == [("2026-09-30T10:05:00Z", result)]


def test_every_slot_of_the_time_it_was_off_is_written(world):
    _app, _s, c, _fake, _tr = world
    sid = off_for_the_slot(world, 60, on_place("Twice", aim(LIVING, slots=("off", "off")), ("13:05:00", "13:35:00")))
    assert sorted(runs(c, sid)) == [("2026-09-30T10:05:00Z", "late"), ("2026-09-30T10:35:00Z", "late")]


def test_off_for_a_slot_whose_conditions_did_not_hold_says_nothing(world):
    app, _s, c, _fake, _tr = world
    sid = off_for_the_slot(world, 11, at(5, conditions=[cond("on")]))
    assert runs(c, sid) == [] and notices(app, "schedule.not_confirmed") == []


@pytest.mark.parametrize("sign", [False, True])
def test_a_day_that_only_the_component_knows_needs_its_sign(world, monkeypatch, sign):
    """Arx does not write `workday`, and a schedule that was made outside can hold it."""
    monkeypatch.setattr(schedule_target_events.model, "resolve_days", lambda tokens: None)
    _app, _s, c, _fake, _tr = world
    sid = (silent if sign else off_for_the_slot)(world, 11)
    assert [r for _at, r in runs(c, sid)] == (["late"] if sign else [])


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

def long_ago(app) -> None:
    """What was said is older than the window in which the same is folded."""
    with app.state.db.connection() as conn:
        conn.execute("UPDATE notifications SET last_at = '2020-01-01T00:00:00Z'")


def cooling(app) -> None:
    with app.state.db.connection() as conn:
        conn.execute("UPDATE ha_entities SET state = 'cool' WHERE entity_id IN ('climate.bedroom_1', 'climate.bedroom_2')")


def test_what_was_never_theirs_is_not_a_loss(world):
    """The study is in the place, and whoever chose it could not operate it on that day either."""
    app, _s, c, fake, _tr = world
    floor_manager(c, "dana", "climate.bedroom_1", "climate.bedroom_2")
    sid = made(c, on_place(times=("13:05:00",)), "dana")["id"]
    cooling(app)
    fake.tick(301)
    assert runs(c, sid)[0][1] == "sent" and info(c, sid)["runs"][0]["detail"]["lost"] == 0
    assert notices(app, "schedule.partial") == []
    assert "owner_lost_rights" not in next((x["issues"] for x in c.get(f"{API}/schedules/review").json()["items"] if x["schedule"]["id"] == sid), [])


def test_part_of_the_place_was_lost_the_rest_goes_on_and_the_managers_hear_once(world):
    app, _s, c, fake, _tr = world
    floor_manager(c, "dana", "climate.bedroom_1", "climate.bedroom_2")
    sid = made(c, on_place(times=("13:05:00",)), "dana")["id"]
    cooling(app)
    with app.state.db.connection() as conn:
        assert conn.execute("DELETE FROM map_anchors WHERE resource_id = 'climate.bedroom_2'").rowcount == 1
    fake.tick(301)
    assert runs(c, sid)[0][1] == "sent" and info(c, sid)["runs"][0]["detail"]["lost"] == 1
    said = notices(app, "schedule.partial")
    assert len(said) == 1 and json.loads(said[0]["origin_json"])["entity_ids"] == ["climate.bedroom_2"]
    assert "owner_lost_rights" in next(x["issues"] for x in c.get(f"{API}/schedules/review").json()["items"] if x["schedule"]["id"] == sid)
    long_ago(app)
    fake.tick(86400)
    assert len(runs(c, sid)) == 2 and len(notices(app, "schedule.partial")) == 1


def test_some_of_the_places_were_deleted_and_each_is_said_once(world, answers):
    app, _s, c, fake, _tr = world
    three = aim(("area", "sch_bedrooms"), ("area", "sch_gym"), ("area", "sch_yard"))
    sid = made(c, on_place(target=three, times=("13:05:00",)))["id"]
    cooling(app)
    rooms = {r["id"]: r["name"] for r in one(c, sid)["target"]["places"]}

    def leave(room: str) -> None:
        with app.state.db.connection() as conn:
            conn.execute("UPDATE ha_entities SET area_id = NULL, area_name = NULL WHERE area_id = ?", (room,))
            assert conn.execute("DELETE FROM ha_areas WHERE area_id = ?", (room,)).rowcount == 1

    leave("sch_gym")
    fake.tick(301)
    assert runs(c, sid)[0][1] == "sent" and info(c, sid)["runs"][0]["detail"]["gone"] == [rooms["sch_gym"]]
    assert [rooms["sch_gym"] in n["body"] for n in notices(app, "schedule.partial")] == [True]
    long_ago(app)
    leave("sch_yard")
    fake.tick(86400)
    said = notices(app, "schedule.partial")
    assert [[rooms[r] in n["body"] for r in ("sch_gym", "sch_yard")] for n in said] == [[True, False], [False, True]]
    long_ago(app)
    fake.tick(86400)
    sent()  # with the answers of the home platform, not before them
    assert len(runs(c, sid)) == 3 and len(notices(app, "schedule.partial")) == 2 and notices(app, "schedule.not_confirmed") == []
    assert edit(c, sid, target=aim(("area", "sch_bedrooms"))).status_code == 200
    fake.tick(86400)
    assert {n["state"] for n in notices(app, "schedule.partial")} == {"resolved"}


def end_words(app) -> list[str | None]:
    """What each end notice of part of a place says, in Hebrew; None: the source's own words."""
    with app.state.db.connection() as conn:
        jobs = [json.loads(r["payload_json"]) for r in conn.execute(
            "SELECT o.payload_json FROM notify_outbox o JOIN notifications n ON n.id = o.notification_id WHERE n.source = 'schedule.partial' AND o.kind = 'dispatch' ORDER BY o.id").fetchall()]
    return [j.get("text") for j in jobs if j.get("mode") == "resolved"]


def test_the_end_words_of_part_of_a_place_in_english():
    from smplwise.services.notify_delivery_lang import resolve_text_in

    assert resolve_text_in("schedule.partial", "הסתיים", "en") == "Ended"
    assert resolve_text_in("schedule.partial", None, "en") == resolve_text_in("schedule.partial", "התזמון שוב מפעיל את כל המקום", "en") != "Ended"
    assert resolve_text_in("schedule.partial", "הסתיים", "he") == "הסתיים"


@pytest.mark.parametrize("first", ["place", "right"])
def test_a_deleted_place_and_a_lost_right_are_over_each_by_itself(world, first):
    app, _s, c, fake, _tr = world
    floor_manager(c, "dana", "climate.bedroom_1", "climate.bedroom_2", "climate.living_room")
    sid = made(c, on_place(target=aim(("area", "sch_bedrooms"), ("area", "sch_living")), times=("13:05:00",)), "dana")["id"]
    cooling(app)

    def right(on: bool) -> None:
        with app.state.db.connection() as conn:
            conn.execute("UPDATE map_anchors SET resource_id = ? WHERE resource_id = ?", ("climate.bedroom_2", "x") if on else ("x", "climate.bedroom_2"))

    def room(on: bool) -> None:
        with app.state.db.connection() as conn:
            if on:
                conn.execute("INSERT INTO ha_areas SELECT * FROM kept_areas")
            else:
                conn.execute("CREATE TABLE kept_areas AS SELECT * FROM ha_areas WHERE area_id = 'sch_living'")
                conn.execute("DELETE FROM ha_areas WHERE area_id = 'sch_living'")
                conn.execute("UPDATE ha_entities SET area_id = NULL, area_name = NULL WHERE area_id = 'sch_living'")

    def still() -> list[bool]:
        """Of each notice that is open: whether it is of the place."""
        return ["Living room" in n["body"] for n in notices(app, "schedule.partial") if n["state"] != "resolved"]

    assert c.put("/api/v1/notify/policies/schedule.partial", json={"resolve_notice": True}).status_code == 200
    right(False)
    room(False)
    fake.tick(301)
    assert sorted(still()) == [False, True], runs(c, sid)
    (room if first == "place" else right)(True)
    fake.tick(86400)
    assert still() == [first == "right"]
    assert end_words(app) == ["הסתיים"], "the other one still holds, so the schedule does not act on the whole place"
    if first == "right":  # lost again: that is new
        right(False)
        fake.tick(86400)
        assert sorted(still()) == [False, True] and len(notices(app, "schedule.partial")) == 3
        right(True)
        room(True)
    else:
        right(True)
    fake.tick(86400)
    ended = end_words(app)[1:]
    assert still() == [] and ended and set(ended) == {None}, "nothing holds any more: the source's own words, that it acts on the whole place again"


def test_the_whole_place_was_deleted_and_it_is_said_once(world):
    app, _s, c, fake, _tr = world
    sid = made(c, on_place(target=aim(("area", "sch_bedrooms")), times=("13:05:00",)))["id"]
    with app.state.db.connection() as conn:
        conn.execute("UPDATE ha_entities SET area_id = NULL, area_name = NULL WHERE area_id = 'sch_bedrooms'")
        conn.execute("DELETE FROM ha_areas WHERE area_id = 'sch_bedrooms'")
    fake.tick(301)
    long_ago(app)
    fake.tick(86400)
    assert [r[1] for r in runs(c, sid)] == ["gone", "gone"] and len(notices(app, "schedule.not_confirmed")) == 1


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

def test_the_run_is_settled_by_what_the_group_action_reported(world, answers):
    answers.clear()
    app, _s, c, fake, _tr = world
    sid = made(c, at(5))["id"]
    fake.tick(301)
    mirror_switch(app, fake, sid)
    for want in ("pending", "confirmed"):
        fake.tick(30)
        with app.state.db.connection() as conn:
            schedules.settle_runs(conn)
        run = c.get(f"{API}/schedules/runs", params={"schedule_id": sid}).json()["items"][0]
        assert run["result"] == want, run
        answers.set()
        sent()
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
