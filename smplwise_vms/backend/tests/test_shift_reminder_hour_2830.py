"""SHIFT-REMINDER-HOUR-2830: "due soon" goes to the shift that will do the task, and not to whoever works when it is sent; "late" goes to whoever works now."""
from __future__ import annotations

import datetime as dt

import pytest
from conftest import bind
from shift_world_2820 import UTC, World

from smplwise.services import notify
from smplwise.services.maintenance import access, reminders

SOON, LATE = "maintenance.due_soon", "maintenance.overdue"
MORNING = [{"key": "morning", "name": "", "start": "07:00", "end": "15:00", "need": 1}]


def utc(*a) -> dt.datetime:
    return dt.datetime(*a, tzinfo=UTC)


@pytest.fixture()
def w(settings, monkeypatch):
    x = World(settings, monkeypatch)
    access.set_clock(lambda: x.at)
    for key in ("maintenance.enabled", "maintenance.reminders_enabled"):
        x.run("INSERT INTO settings(key, value) VALUES (?, 'true') ON CONFLICT(key) DO UPDATE SET value = 'true'", key)
    yield x
    access.set_clock(None)


def new(w, team, day="2026-12-29", **kw):
    return w.ok("POST", "/maintenance/tasks", None, 201, json={"kind": "round", "title": "סיור חניון", "anchor_date": day, "interval": {"unit": "month", "count": 1},
                                                              "checklist": [{"key": "a", "label": "שער"}], "owner_team_id": team["id"], **kw})


def told(w, t, source=SOON) -> list[str]:
    """Who hears it because of the team; joni manages the maintenance and hears every reminder."""
    back = {v: k for k, v in w.ids.items()}
    with w.db.connection() as conn:
        return [back[u] for u in reminders.recipient_users(conn, {"subject_id": t["id"], "source": source}) if back[u] != "joni"]


def crew(w, team, day, part) -> list[str]:
    return w.who(w.slot(team["id"], day, part)["slot"])


@pytest.mark.parametrize("hour, part", [("14:59", "morning"), ("15:00", "evening"), ("22:59", "evening"), ("23:00", "night")])
def test_before_the_shifts_change_the_one_of_the_hour_is_told(w, hour, part):
    team = w.team()  # it is 14:05, the morning works
    assert told(w, new(w, team, due_time=hour)) == crew(w, team, "2026-12-29", part)


@pytest.mark.parametrize("hour, day, part", [("00:30", "2026-12-29", "night"), ("06:59", "2026-12-29", "night"), ("07:00", "2026-12-30", "morning"), (None, "2026-12-30", "morning")])
def test_after_midnight_the_new_day_is_not_all_of_the_night_shift(w, hour, day, part):
    team = w.team()
    t = new(w, team, "2026-12-30", due_time=hour)
    for w.at in (utc(2026, 12, 29, 21, 55), utc(2026, 12, 29, 22, 5)):  # 23:55 and 00:05: the same answer on both sides of midnight
        assert told(w, t) == crew(w, team, day, part)


def test_days_ahead_with_and_without_an_hour(w):
    team = w.team()
    assert told(w, new(w, team, "2027-01-01", due_time="16:00")) == crew(w, team, "2027-01-01", "evening")
    assert told(w, new(w, team, "2027-01-01")) == crew(w, team, "2027-01-01", "morning")


def test_a_change_of_the_plan_weeks_ahead_counts(w):
    team = w.team()
    t = new(w, team, "2027-01-20", due_time="08:00")
    [planned] = crew(w, team, "2027-01-20", "morning")
    other = next(u for u in ("shay", "noa") if u != planned)
    w.put_slot(team["id"], [other], "2027-01-20", "morning")
    assert told(w, t) == [other]


def test_nobody_at_its_hour_is_the_manager_and_not_whoever_works_now(w):
    team = w.team(parts=MORNING)
    assert told(w, new(w, team, due_time="20:00")) == ["lior"]
    assert told(w, new(w, team, "2026-12-31", due_time="20:00")) == ["lior"]


def test_late_goes_to_whoever_works_now(w):
    team = w.team()
    w.at = utc(2026, 12, 29, 11, 0)  # 13:00: a new task whose hour has passed would begin at the next one
    t = new(w, team, due_time="14:00")
    w.at = utc(2026, 12, 29, 12, 5)
    assert told(w, t, LATE) == crew(w, team, "2026-12-29", "morning")
    w.at = utc(2026, 12, 29, 13, 30)  # 15:30
    assert told(w, t, LATE) == crew(w, team, "2026-12-29", "evening") == told(w, t)  # also a "soon" that was held back until its hour passed


def test_a_team_that_does_not_cover_the_place_hears_nothing_of_the_shift(w):
    tree = w.tree()
    team = w.team(place={"type": "building", "id": tree["building"]})
    t = new(w, team, due_time="16:00", place={"kind": "building", "id": tree["building"]})
    w.run("UPDATE maint_tasks SET building_id = NULL WHERE id = ?", t["id"])
    assert told(w, t) == ["lior"]


def test_the_whole_way_from_the_worker_to_the_person(w):
    team = w.team()
    [now], [then] = crew(w, team, "2026-12-29", "morning"), crew(w, team, "2026-12-29", "evening")
    for u in (now, then):
        bind(w.c, w.settings, u, "operator", "installation", "*")
    new(w, team, due_time="16:00")
    with w.db.connection() as conn:
        assert reminders.tick(conn, w.at)["soon"] == 1
        n = notify._row_note(conn.execute("SELECT * FROM notifications WHERE source = ?", (SOON,)).fetchone())
        got = notify.recipients_for(conn, {"recipients": {"rule": "maintenance"}}, n)
    assert w.ids[then] in got and w.ids[now] not in got
