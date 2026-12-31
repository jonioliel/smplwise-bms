"""Decisions of the owner, 25.12: detectors that lost their platform ring at night too; one message in the morning; the managers hear that the system did not run."""
from __future__ import annotations

import datetime as dt

import pytest
from conftest import as_user
from notify_src_world import API, World, clock, fake_push, iso  # noqa: F401 - fixtures
from test_notify_sources import NO_BACKUP_ISSUE, healthy

from smplwise.services import notify, notify_channels, notify_morning, notify_sources, was_down

NIGHT = {"enabled": True, "from": "22:00", "to": "07:00", "days": ["sun", "mon", "tue", "wed", "thu", "fri", "sat"]}


@pytest.fixture()
def w(settings, clock, monkeypatch) -> World:  # noqa: F811
    monkeypatch.setattr(notify_channels, "SENT_STALE_S", 10**9)
    monkeypatch.setattr(notify_channels, "now_iso", lambda: iso(clock.now))  # the delivery log
    notify_morning.reset()
    was_down.reset()
    monkeypatch.setattr(was_down, "monotonic", lambda: clock.now.timestamp())
    return World(settings, clock)


def _at(clock, hour: int, minute: int = 0, day: int = 2) -> None:  # noqa: F811
    """A local time of the site (Israel, +03:00 in October)."""
    clock.now = dt.datetime(2026, 10, day, hour, minute, tzinfo=dt.timezone(dt.timedelta(hours=3))).astimezone(dt.timezone.utc)


def _sent(fake_push, w: World, user: str) -> int:  # noqa: F811
    return len(fake_push.to(w.browsers[user]))


# ---------------------------------------------------------------- without the platform no detector can warn

def _health(w: World, clock, **items) -> None:  # noqa: F811
    with w.db.connection() as conn:
        notify_sources.health_tick(conn, healthy(**items), NO_BACKUP_ISSUE, clock.now)


@pytest.mark.parametrize("entity,cls,severity", [("binary_sensor.k_smoke", "smoke", "critical"), ("binary_sensor.k_leak", "moisture", "critical"),
                                                 ("alarm_control_panel.home", None, "info"), ("light.hall", None, "info")])
def test_a_platform_that_is_away_rings_only_where_detectors_report_through_it(w, clock, fake_push, entity, cls, severity):  # noqa: F811
    w.set_settings(quiet=NIGHT)
    w.subscribe("joni")
    w.entity(entity, cls, floor=w.ids["floor2"])
    _at(clock, 2)
    _health(w, clock, ha="warn")
    clock.advance(minutes=6)
    _health(w, clock, ha="warn")
    clock.advance(minutes=8)
    _health(w, clock, ha="warn")
    w.flush()
    assert w.one("system.health")["severity"] == "info" and _sent(fake_push, w, "joni") == 0, "a short outage is a normal notice, and silent at night"
    clock.advance(minutes=2)
    _health(w, clock, ha="warn")
    _health(w, clock, ha="warn")
    w.flush()
    n = w.one("sensor.link_lost" if severity == "critical" else "system.health")  # an alert of its own since SAFETY-LINK-SHIFT-2870
    assert n["severity"] == severity and ("גלאי" in n["title"]) == (severity == "critical")
    assert _sent(fake_push, w, "joni") == (severity == "critical")
    _health(w, clock)
    clock.advance(minutes=6)
    _health(w, clock)
    w.flush()
    assert w.one(n["source"])["state"] == "resolved"
    assert _sent(fake_push, w, "joni") == 2 * (severity == "critical"), "whom it woke hears that they are connected again"


@pytest.mark.parametrize("restart", [False, True])
def test_a_critical_one_ends_only_when_the_platform_stays(w, clock, fake_push, restart):  # noqa: F811
    """A connection of a minute, or a restart of the system before the first attempt to connect, is not "they are back", and does not ring once more."""
    w.set_settings(quiet=NIGHT)
    w.subscribe("joni")
    w.entity("binary_sensor.k_smoke", "smoke", floor=w.ids["floor2"])
    _at(clock, 1)
    for _ in range(3):
        _health(w, clock, ha="warn")
        clock.advance(minutes=20)
        _health(w, clock, ha="warn")
        if restart:
            notify_sources.reset()
        _health(w, clock)
        clock.advance(minutes=1)
        _health(w, clock)
    w.flush()
    assert w.one("sensor.link_lost")["state"] == "open" and _sent(fake_push, w, "joni") == 1


def _minutes(w: World, clock, *parts: int) -> None:  # noqa: F811
    """A pass every minute: so many minutes away, so many connected, and so on."""
    for i, n in enumerate(parts):
        for _ in range(n):
            _health(w, clock, **({} if i % 2 else {"ha": "warn"}))
            clock.advance(minutes=1)


@pytest.mark.parametrize("parts,rings", [
    ((14, 1, 14, 1, 14), 1),        # away almost all the time
    ((4, 1) * 8, 1),                # also when no single time is long
    ((4, 2, 4, 10), 0),             # an update with two restarts
    ((14, 7, 14, 7), 0),            # it was back in between
])
def test_a_connection_of_a_moment_does_not_begin_the_count_again(w, clock, fake_push, parts, rings):  # noqa: F811
    w.set_settings(quiet=NIGHT)
    w.subscribe("joni")
    w.entity("binary_sensor.k_smoke", "smoke", floor=w.ids["floor2"])
    _at(clock, 1)
    _minutes(w, clock, *parts)
    w.flush()
    assert len(w.rows("sensor.link_lost")) == rings and _sent(fake_push, w, "joni") == rings


def test_a_restart_of_the_system_does_not_begin_the_count(w, clock):  # noqa: F811
    """After a restart nobody knows yet whether the platform is connected: that alone is not "away"."""
    w.entity("binary_sensor.k_smoke", "smoke", floor=w.ids["floor2"])
    _minutes(w, clock, 0, 4)
    clock.advance(minutes=20)
    _health(w, clock, ha="warn")
    assert w.rows("system.health") == []


# ---------------------------------------------------------------- one message in the morning

def _morning(w: World) -> int:
    with w.db.connection() as conn:
        n = notify_morning.tick(conn, w.clock.now)
    w.flush()
    return n


def _night(w: World, clock) -> list[str]:  # noqa: F811
    """Three alerts at 02:00 that nobody's phone said."""
    w.set_settings(quiet=NIGHT)
    _at(clock, 2)
    ids = [w.emit("camera.offline", "camera", w.cam, dedupe_key=f"c{i}", params={"name": f"מצלמה {i}"}).id for i in (1, 2)]
    ids.append(w.emit("system.health", "system", "nvr_api", params={"name": "x"}).id)  # for the managers alone
    w.flush()
    return ids


def test_what_the_night_held_and_is_still_open_is_one_message(w, clock, fake_push):  # noqa: F811
    w.subscribe("joni", "ops2")
    ids = _night(w, clock)
    assert (_sent(fake_push, w, "joni"), _sent(fake_push, w, "ops2")) == (0, 0)
    _at(clock, 6, 59)
    assert _morning(w) == 0, "not in the quiet hours"
    _at(clock, 7, 2)
    assert _morning(w) == 2
    rows = {next(iter(w.recipients(r["id"]))): r for r in w.rows("notify.morning")}
    assert set(rows) == {"joni", "ops2"} and all(len(w.recipients(r["id"])) == 1 for r in rows.values())
    assert rows["joni"]["body"].startswith("3 ") and rows["ops2"]["body"].startswith("2 "), "each person hears of what that person may see"
    assert "מצלמה לא זמינה (2)" in rows["ops2"]["body"]
    assert (_sent(fake_push, w, "joni"), _sent(fake_push, w, "ops2")) == (1, 1)
    notify_morning.reset()  # a restart
    clock.advance(minutes=5)
    assert _morning(w) == 0 and _sent(fake_push, w, "joni") == 1, "once"
    assert ids and all(r["state"] == "open" for r in w.rows("camera.offline"))


def test_what_ended_was_taken_or_was_snoozed_is_not_in_it(w, clock, fake_push):  # noqa: F811
    w.subscribe("joni")
    one, two, three = _night(w, clock)
    w.emit("camera.offline", "camera", w.cam, dedupe_key="c1", resolve=True)
    assert w.c.post(f"{API}/notifications/{two}/ack", headers=as_user("joni")).status_code == 200
    with w.db.connection() as conn:
        conn.execute("UPDATE notification_recipients SET snoozed_until = '2026-10-02T09:00:00Z' WHERE notification_id = ?", (three,))
    _at(clock, 7, 2)
    assert _morning(w) == 0 and w.rows("notify.morning") == []


def test_the_message_is_never_critical(w, clock, fake_push):  # noqa: F811
    w.subscribe("joni")
    w.set_settings(quiet=NIGHT, pass_through={"critical": {"webpush": False}})
    _at(clock, 2)
    w.emit("sensor.smoke", "entity", w.entity("binary_sensor.k_smoke", "smoke", floor=w.ids["floor2"]), params={"name": "x"})
    w.flush()
    _at(clock, 7, 2)
    assert _morning(w) >= 1
    assert {(r["severity"], r["escalate_at"]) for r in w.rows("notify.morning")} == {("alert", None)}


def test_what_was_held_in_the_last_second_is_told_the_day_after(w, clock, fake_push):  # noqa: F811
    w.subscribe("joni")
    w.set_settings(quiet=NIGHT)
    _at(clock, 7, 0)
    assert _morning(w) == 0
    with w.db.connection() as conn:  # the pass of 07:00 was over when the log had it
        nid = notify.emit_full(conn, notify.Signal("camera.offline", "camera", w.cam, dedupe_key="c1", params={"name": "x"})).id
        uid = conn.execute("SELECT user_id FROM notification_recipients WHERE notification_id = ? LIMIT 1", (nid,)).fetchone()[0]
        conn.execute("DELETE FROM notify_outbox")
        conn.execute("INSERT INTO notification_deliveries(id, notification_id, user_id, channel, mode, status, reason, created_at) VALUES ('d1', ?, ?, 'webpush', 'new', 'skipped', 'quiet_hours', ?)", (nid, uid, iso(clock.now)))
    clock.advance(hours=12)
    clock.advance(hours=4)
    assert _morning(w) == 0, "the quiet hours"
    clock.advance(hours=8, minutes=1)
    assert _morning(w) == 1


def test_no_message_when_it_is_off(w, clock, fake_push):  # noqa: F811
    w.subscribe("joni")
    _night(w, clock)
    w.set_policy("notify.morning", enabled=False)
    _at(clock, 7, 2)
    assert _morning(w) == 0


@pytest.mark.parametrize("quiet", [{**NIGHT, "to": "06:00"}, {**NIGHT, "enabled": False}])
def test_quiet_hours_that_end_early_lose_nothing(w, clock, fake_push, quiet):  # noqa: F811
    w.subscribe("joni")
    _night(w, clock)
    _at(clock, 6, 30)
    assert _morning(w) == 0
    w.set_settings(quiet=quiet)
    assert _morning(w) == 1 and _sent(fake_push, w, "joni") == 1


def test_quiet_hours_that_go_on_say_nothing_twice(w, clock, fake_push):  # noqa: F811
    w.subscribe("joni")
    _night(w, clock)
    _at(clock, 7, 2)
    assert _morning(w) == 1
    w.set_settings(quiet={**NIGHT, "to": "08:00"})
    _at(clock, 7, 10)
    assert _morning(w) == 0
    w.emit("camera.offline", "camera", w.cam, dedupe_key="c9", params={"name": "מצלמה 9"})
    w.flush()
    _at(clock, 8, 1)
    assert _morning(w) == 1 and w.rows("notify.morning", "open")[0]["body"].startswith("1 ")


def test_the_next_morning_takes_the_place_of_the_last(w, clock, fake_push):  # noqa: F811
    w.subscribe("joni")
    _night(w, clock)
    _at(clock, 7, 2)
    assert _morning(w) == 1
    _at(clock, 3, 0, day=3)
    w.emit("camera.offline", "camera", w.cam, dedupe_key="c9", params={"name": "מצלמה 9"})
    w.flush()
    assert _morning(w) == 0, "the passes of the night"
    _at(clock, 7, 2, day=3)
    assert _morning(w) == 1
    assert len(w.rows("notify.morning", "open")) == 1 and w.rows("notify.morning", "open")[0]["body"].startswith("1 "), "only what this night held"


# ---------------------------------------------------------------- the system did not run

def _pass(w: World, tmp_path, started: dt.datetime | None = None) -> bool:
    with w.db.connection() as conn:
        r = was_down.tick(conn, tmp_path, started or w.clock.now, w.clock.now)
    w.flush()
    return r


def test_after_an_outage_the_managers_hear_from_when_until_when(w, clock, fake_push, tmp_path):  # noqa: F811
    w.subscribe("joni", "ops2")
    _at(clock, 14, 38)
    assert not _pass(w, tmp_path), "the first start of all"
    was_down.reset()
    _at(clock, 19, 50)
    started = clock.now
    clock.advance(minutes=1)
    assert _pass(w, tmp_path, started)
    n = w.one("system.was_down")
    assert "02.10 14:38" in n["body"] and "19:50" in n["body"]
    assert w.recipients(n["id"]) == {"joni"} and (_sent(fake_push, w, "joni"), _sent(fake_push, w, "ops2")) == (1, 0)
    clock.advance(minutes=1)
    assert not _pass(w, tmp_path, started), "once"


def test_an_update_is_not_an_outage_and_a_running_system_never_is(w, clock, tmp_path):  # noqa: F811
    _at(clock, 10)
    for _ in range(3):
        _pass(w, tmp_path)
        clock.advance(hours=2)  # the same process: a pass that waited is not an outage
    was_down.reset()
    with w.db.connection() as conn:
        assert not was_down.tick(conn, tmp_path, clock.now - dt.timedelta(hours=1, minutes=51), clock.now), "nine minutes from the last pass to the start"
    assert w.rows("system.was_down") == []


@pytest.mark.parametrize("hour,minute", [(1, 0), (12, 1)])
def test_a_machine_that_starts_with_an_old_clock_waits_for_the_time(w, clock, monkeypatch, tmp_path, hour, minute):  # noqa: F811
    _at(clock, 12)
    _pass(w, tmp_path)
    was_down.reset()
    ran = [0.0]
    monkeypatch.setattr(was_down, "monotonic", lambda: ran[0])
    _at(clock, hour, minute)
    assert not _pass(w, tmp_path)
    ran[0] = 120.0
    _at(clock, 18, 2)
    assert _pass(w, tmp_path)
    assert "12:0" in w.one("system.was_down")["body"] and "18:00" in w.one("system.was_down")["body"]
    ran[0] = 180.0
    _at(clock, 18, 3)
    assert not _pass(w, tmp_path)
