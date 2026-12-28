"""SHIFT-REMIND-WORKER-2830: a worker on the shift hears the reminders of the tasks of the own team, also without a right to the maintenance; nothing is opened by it."""
from __future__ import annotations

import datetime as dt

import pytest
from conftest import bind
from shift_world_2820 import UTC, World

from smplwise.rbac import permission_revision
from smplwise.services import notify
from smplwise.services.maintenance import access, reminders

SOON, LATE = "shift.task_soon", "shift.task_late"
MORNING = [{"key": "morning", "name": "", "start": "07:00", "end": "15:00", "need": 1}]


def utc(*a) -> dt.datetime:
    return dt.datetime(*a, tzinfo=UTC)


@pytest.fixture()
def w(settings, monkeypatch):
    x = World(settings, monkeypatch)
    access.set_clock(lambda: x.at)
    monkeypatch.setattr(notify, "now_utc", lambda: x.at)
    x.at = utc(2026, 12, 29, 6, 0)  # 08:00, the morning works
    for key in ("maintenance.enabled", "maintenance.reminders_enabled"):
        x.run("INSERT INTO settings(key, value) VALUES (?, 'true') ON CONFLICT(key) DO UPDATE SET value = 'true'", key)
    yield x
    access.set_clock(None)


def new(w, team, **kw):
    return w.ok("POST", "/maintenance/tasks", None, 201, json={"kind": "round", "title": "סיור חניון", "anchor_date": "2026-12-29", "interval": {"unit": "month", "count": 1},
                                                              "checklist": [{"key": "a", "label": "שער"}], "notes": "קוד 1234", "owner_team_id": team["id"], **kw})


def tick(w) -> None:
    with w.db.connection() as conn:
        reminders.tick(conn)


def notes(w, source=SOON, *states):
    back, marks = {v: k for k, v in w.ids.items()}, states or ("open", "acknowledged")
    return [(back[r["user_id"]], r["title"], r["body"], r["link"]) for r in w.rows(
        "SELECT r.user_id, n.title, n.body, n.link FROM notifications n JOIN notification_recipients r ON r.notification_id = n.id "
        f"WHERE n.source = ? AND n.state IN ({','.join('?' * len(marks))}) ORDER BY n.rowid", source, *marks)]


def crew(w, team, day="2026-12-29", part="morning") -> list[str]:
    return w.who(w.slot(team["id"], day, part)["slot"])


def switch(w, on: bool) -> None:
    s = w.ok("GET", "/shift/settings")
    w.ok("PUT", "/shift/settings", json={"revision": s["revision"], "tasks": {"remind_workers": on}})


# ---------------------------------------------------------------- it comes

def test_the_shift_of_the_task_hears_it_once_and_nothing_is_opened(w):
    team = w.team()
    new(w, team, due_time="16:00")
    [worker] = crew(w, team, part="evening")
    tick(w)
    tick(w)
    [(who, title, body, link)] = notes(w)
    assert who == worker and title == "משימה למשמרת שלך"
    assert "סיור חניון" in body and "29.12 16:00" in body and "אבטחה" in body and "1234" not in body
    assert link == "#/shift/now"
    assert w.rows("SELECT count FROM notifications WHERE source = ?", SOON)[0]["count"] == 1
    w.refused("GET", "/maintenance/tasks", worker, 403)
    assert worker not in [n[0] for n in notes(w, "maintenance.due_soon")]


def test_late_goes_to_whoever_works_now_and_ends_the_first(w):
    team = w.team()
    new(w, team, due_time="14:30")
    tick(w)
    assert [n[0] for n in notes(w)] == crew(w, team)
    w.at = utc(2026, 12, 29, 13, 30)  # 15:30, the evening works
    tick(w)
    [(who, title, body, link)] = notes(w, LATE)
    assert [who] == crew(w, team, part="evening") and title == "משימה של המשמרת באיחור"
    assert "29.12 14:30" in body and link == "#/shift/now"
    assert notes(w) == [] and len(notes(w, SOON, "resolved")) == 1


def test_a_task_without_an_hour_names_the_day_only(w):
    team = w.team()
    new(w, team)
    tick(w)
    [(_who, _title, body, _link)] = notes(w)
    assert "29.12." in body


@pytest.mark.parametrize("how", ["done", "deleted", "paused", "moved", "given"])
def test_it_is_over_when_the_task_is(w, how):
    team = w.team()
    t = new(w, team, due_time="14:30", kind="preventive", checklist=[])
    tick(w)
    assert len(notes(w)) == 1
    if how == "done":
        w.ok("POST", f"/maintenance/tasks/{t['id']}/complete", None, json={"performed_on": "2026-12-29"})
    elif how == "deleted":
        w.ok("DELETE", f"/maintenance/tasks/{t['id']}")
    else:
        change = {"paused": {"active": False}, "moved": {"due_time": "20:00"}, "given": {"owner_team_id": None, "owner_user_id": w.ids["dana"]}}[how]
        w.ok("PATCH", f"/maintenance/tasks/{t['id']}", None, json=change)
    assert notes(w) == []


# ---------------------------------------------------------------- it does not come

def test_whoever_sees_the_task_hears_the_reminder_of_the_maintenance_only(w):
    team = w.team()
    [worker] = crew(w, team)
    bind(w.c, w.settings, worker, "operator", "installation", "*")
    new(w, team, due_time="14:30")
    tick(w)
    assert notes(w) == [] and worker in [n[0] for n in notes(w, "maintenance.due_soon")]


def test_whoever_was_denied_on_purpose_hears_nothing(w):
    team = w.team()
    [worker] = crew(w, team)
    with w.db.connection() as conn:
        conn.execute("INSERT INTO bindings(id, subject_kind, subject_id, role_id, scope_type, scope_id, effect, permission_revision, assigned_by, created_at) "
                     "VALUES ('deny', 'user', ?, 'operator', 'installation', '*', 'deny', ?, 'test', '2026-12-01T00:00:00Z')", (w.ids[worker], permission_revision(conn)))
    new(w, team, due_time="14:30")
    tick(w)
    assert notes(w) == []


def test_only_the_own_team_and_not_the_manager_of_an_empty_shift(w):
    team, other = w.team(parts=MORNING, order=("shay",)), w.team(name="ניקיון", order=("noa",))
    new(w, team, due_time="14:30")
    new(w, team, due_time="20:00", title="ערב")  # nobody works then
    tick(w)
    assert [n[0] for n in notes(w)] == ["shay"] and other["id"] != team["id"]


@pytest.mark.parametrize("off", ["setting", "reminders", "maintenance", "area"])
def test_each_switch_stops_it(w, off):
    team = w.team()
    new(w, team, due_time="14:30")
    if off == "setting":
        switch(w, False)
    elif off == "area":
        s = w.ok("GET", "/shift/settings")
        w.ok("PUT", "/shift/settings", json={"revision": s["revision"], "enabled": False})
    else:
        w.run("UPDATE settings SET value = 'false' WHERE key = ?", "maintenance.enabled" if off == "maintenance" else "maintenance.reminders_enabled")
    tick(w)
    assert notes(w) == []


def test_a_failure_here_does_not_stop_the_maintenance(w, monkeypatch):
    from smplwise.services.shifts import reminded

    def broken(*_a):
        raise RuntimeError("broken")

    monkeypatch.setattr(reminded, "people", broken)
    team = w.team()
    new(w, team, due_time="14:30")
    tick(w)
    assert notes(w) == [] and len(notes(w, "maintenance.due_soon")) == 1


# ---------------------------------------------------------------- the setting, and what the manager sees

def test_the_setting_is_on_from_the_beginning(w):
    assert w.ok("GET", "/shift/settings")["tasks"] == {"tell_nobody": True, "remind_workers": True}
    switch(w, False)
    assert w.ok("GET", "/shift/settings")["tasks"] == {"tell_nobody": True, "remind_workers": False}


def test_the_manager_reads_no_reminder_only_when_somebody_really_gets_none(w):
    team = w.team()
    new(w, team, due_time="14:30")

    def mark() -> list[bool]:
        return [i["no_reminder"] for i in w.ok("GET", "/shift/now", "lior")["planned"]["items"]]

    assert mark() == [False]
    switch(w, False)
    assert mark() == [True]
