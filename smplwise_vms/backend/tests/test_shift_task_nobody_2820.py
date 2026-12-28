"""SHIFT-TASK-NOBODY-2820: the manager of a team hears that nobody will be on shift at the hour of a maintenance task of that team.

First that it comes: once, a day ahead at most, without a right to the maintenance. Then when it ends, then when it does not come at all, and that it opens
nothing. At last the setting."""
from __future__ import annotations

import datetime as dt

import pytest
from conftest import bind
from shift_world_2820 import UTC, World

from smplwise.rbac import permission_revision
from smplwise.services import notify
from smplwise.services.maintenance import access, reminders
from smplwise.services.shifts import unmanned

MORNING = [{"key": "morning", "name": "", "start": "07:00", "end": "15:00", "need": 1}]
SOURCE = "shift.task_nobody"


def utc(*a) -> dt.datetime:
    return dt.datetime(*a, tzinfo=UTC)


@pytest.fixture()
def w(settings, monkeypatch):
    x = World(settings, monkeypatch)
    access.set_clock(lambda: x.at)
    monkeypatch.setattr(notify, "now_utc", lambda: x.at)
    x.at = utc(2026, 12, 29, 6, 0)  # 08:00, the morning shift runs
    x.run("INSERT INTO settings(key, value) VALUES ('maintenance.enabled', 'true') ON CONFLICT(key) DO UPDATE SET value = 'true'")
    yield x
    access.set_clock(None)


def new(w, **kw):
    return w.ok("POST", "/maintenance/tasks", None, 201, json={"kind": "round", "title": "סיור חניון", "anchor_date": "2026-12-29", "interval": {"unit": "day", "count": 1},
                                                             "checklist": [{"key": "a", "label": "שער"}], "notes": "קוד 1234", **kw})


def look(w) -> None:
    unmanned._PASS.reset()
    unmanned.janitor(w.db)


def notes(w, *states):
    """(who, title, body, link) of the notices, oldest first; `states` empty = those that are not over."""
    back = {v: k for k, v in w.ids.items()}
    marks = states or ("open", "acknowledged")
    return [(back[r["user_id"]], r["title"], r["body"], r["link"]) for r in w.rows(
        "SELECT r.user_id, n.title, n.body, n.link FROM notifications n JOIN notification_recipients r ON r.notification_id = n.id "
        f"WHERE n.source = ? AND n.state IN ({','.join('?' * len(marks))}) ORDER BY n.rowid", SOURCE, *marks)]


def deny(w, user, role="operator"):
    with w.db.connection() as conn:
        conn.execute("INSERT INTO bindings(id, subject_kind, subject_id, role_id, scope_type, scope_id, effect, permission_revision, assigned_by, created_at) "
                     "VALUES ('deny', 'user', ?, ?, 'installation', '*', 'deny', ?, 'test', '2026-12-01T00:00:00Z')", (w.ids[user], role, permission_revision(conn)))


# ---------------------------------------------------------------- it comes

def test_the_manager_without_the_maintenance_hears_it_once(w):
    team = w.team(parts=MORNING)
    new(w, owner_team_id=team["id"], due_time="20:00")
    look(w)
    [(who, title, body, link)] = notes(w)
    assert who == "lior" and title == "אין איש במשמרת בזמן של משימת תחזוקה"
    assert "סיור חניון" in body and "29.12 20:00" in body and "אבטחה" in body and "1234" not in body
    assert link == "#/shift/board?from=2026-12-27"  # the week of the task, from its Sunday; not the maintenance
    look(w)
    w.at += dt.timedelta(hours=1)
    look(w)
    assert len(notes(w, "open", "acknowledged", "resolved")) == 1
    assert w.rows("SELECT count FROM notifications WHERE source = ?", SOURCE)[0]["count"] == 1
    w.refused("GET", "/maintenance/tasks", "lior", 403)  # it opens nothing


def test_a_day_ahead_and_not_before(w):
    team = w.team(parts=MORNING)
    new(w, owner_team_id=team["id"], due_time="20:00", anchor_date="2026-12-30")
    look(w)
    assert notes(w) == []
    w.at = utc(2026, 12, 29, 18, 1)
    look(w)
    assert len(notes(w)) == 1 and "30.12 20:00" in notes(w)[0][2]


def test_a_task_without_an_hour_when_nobody_works_on_its_day(w):
    """2026-12-31 is a Thursday, on which this team does not work. The board of tomorrow is known today."""
    team = w.team(parts=MORNING, days=[0, 1, 2, 3])
    new(w, owner_team_id=team["id"], anchor_date="2026-12-31", interval={"unit": "week", "count": 1})
    w.at = utc(2026, 12, 29, 21, 59)
    look(w)
    assert notes(w) == []
    w.at = utc(2026, 12, 29, 22, 1)
    look(w)
    assert len(notes(w)) == 1 and "31.12" in notes(w)[0][2] and ":" not in notes(w)[0][2].split("31.12")[1][:3]


def test_a_task_without_an_hour_that_the_shift_did_not_do_is_not_nobody(w):
    team = w.team(parts=MORNING)
    new(w, owner_team_id=team["id"])
    w.at = utc(2026, 12, 29, 19, 0)  # 21:00: the shift of today is over, but there was one
    look(w)
    assert notes(w) == []


def test_somebody_who_goes_away_at_the_last_moment(w):
    team = w.team(parts=MORNING, order=("shay",))
    new(w, owner_team_id=team["id"], due_time="14:30")
    look(w)
    assert notes(w) == []
    w.run("UPDATE users SET active = 0 WHERE id = ?", w.ids["shay"])
    w.at = utc(2026, 12, 29, 12, 35)  # 14:35, five minutes after the hour
    look(w)
    assert [n[0] for n in notes(w)] == ["lior"]


def test_a_shift_that_was_there_and_did_not_do_it_is_not_nobody(w):
    """The shift ends at 15:00 and nobody comes after it; the task of 14:30 was not done. Somebody was there at its hour."""
    team = w.team(parts=MORNING, order=("shay",))
    new(w, owner_team_id=team["id"], due_time="14:30")
    for at in (utc(2026, 12, 29, 12, 35), utc(2026, 12, 29, 13, 5), utc(2026, 12, 29, 13, 29)):  # 14:35, 15:05, 15:29
        w.at = at
        look(w)
        assert notes(w, "open", "acknowledged", "resolved") == []


# ---------------------------------------------------------------- it ends

def test_it_stays_after_the_hour_and_ends_when_somebody_is_there(w):
    team = w.team(parts=MORNING)
    new(w, owner_team_id=team["id"], due_time="20:00")
    look(w)
    w.at = utc(2026, 12, 29, 21, 0)  # 23:00, late and still nobody
    look(w)
    assert len(notes(w)) == 1
    w.at = utc(2026, 12, 30, 5, 30)  # 07:30, the shift of the morning is there
    look(w)
    assert notes(w) == [] and len(notes(w, "resolved")) == 1


@pytest.mark.parametrize("how", ["done", "deleted", "paused", "other_hour", "person", "began"])
def test_it_ends_with_its_reason(w, how):
    team = w.team(parts=MORNING)
    t = new(w, owner_team_id=team["id"], due_time="20:00")
    look(w)
    assert len(notes(w)) == 1
    if how in ("done", "began"):
        run = w.ok("POST", f"/maintenance/tasks/{t['id']}/runs", None, 201)
        if how == "done":
            w.ok("PUT", f"/maintenance/runs/{run['id']}/answers", None, json={"answers": {"a": {"ok": True}}})
            w.ok("POST", f"/maintenance/runs/{run['id']}/finish", None, json={})
    elif how == "deleted":
        w.run("UPDATE maint_tasks SET deleted_at = '2026-12-29T06:00:00Z' WHERE id = ?", t["id"])
    elif how == "paused":
        w.run("UPDATE maint_tasks SET active = 0 WHERE id = ?", t["id"])
    else:
        w.ok("PATCH", f"/maintenance/tasks/{t['id']}", None, json={"due_time": "10:00"} if how == "other_hour" else {"owner_user_id": w.ids["noa"]})
    look(w)
    assert notes(w) == []


def test_nobody_again_is_told_again(w):
    team = w.team(parts=MORNING, order=("shay",))
    new(w, owner_team_id=team["id"], due_time="14:30")
    for active, count in ((0, 1), (1, 0), (0, 1)):
        w.run("UPDATE users SET active = ? WHERE id = ?", active, w.ids["shay"])
        look(w)
        assert len(notes(w)) == count
    assert len(notes(w, "open", "resolved")) == 2


def test_an_acknowledged_one_does_not_come_again(w):
    team = w.team(parts=MORNING)
    new(w, owner_team_id=team["id"], due_time="20:00")
    look(w)
    nid = w.rows("SELECT id FROM notifications WHERE source = ?", SOURCE)[0]["id"]
    with w.db.connection() as conn:
        conn.execute("UPDATE notifications SET state = 'acknowledged' WHERE id = ?", (nid,))
    look(w)
    assert len(notes(w, "open")) == 0 and len(notes(w, "open", "acknowledged", "resolved")) == 1


def test_another_manager_takes_it_over(w):
    team = w.team(parts=MORNING)
    new(w, owner_team_id=team["id"], due_time="20:00")
    look(w)
    w.run("UPDATE shift_teams SET manager_user_id = ? WHERE id = ?", w.ids["dana"], team["id"])
    look(w)
    assert [n[0] for n in notes(w)] == ["dana"] and [n[0] for n in notes(w, "resolved")] == ["lior"]


# ---------------------------------------------------------------- it does not come

def test_only_the_manager_of_that_team(w):
    a, b = w.team(parts=MORNING), w.team(name="ניקיון", manager="viki", parts=MORNING)
    new(w, owner_team_id=a["id"], due_time="20:00")
    new(w, title="שטיפה", owner_team_id=b["id"], due_time="21:00")
    new(w, title="של אדם", owner_user_id=w.ids["noa"], due_time="21:00")
    look(w)
    assert [(n[0], "שטיפה" in n[2]) for n in notes(w)] == [("lior", False), ("viki", True)]


def test_somebody_is_there(w):
    team = w.team()
    new(w, owner_team_id=team["id"], due_time="20:00")
    new(w, title="לילה", owner_team_id=team["id"], due_time="02:00", anchor_date="2026-12-30")  # the night shift, over midnight
    new(w, title="בלי שעה", owner_team_id=team["id"])
    look(w)
    assert notes(w) == []


def test_old_tasks_say_nothing_when_the_version_comes(w):
    team = w.team(parts=MORNING)
    t = new(w, owner_team_id=team["id"], due_time="20:00")
    w.run("UPDATE maint_tasks SET due_date = '2026-11-01' WHERE id = ?", t["id"])
    w.at = utc(2026, 12, 29, 19, 0)
    look(w)
    assert notes(w) == []


def test_a_task_that_is_not_at_the_place_of_the_team_is_not_nobody_on_shift(w):
    tree = w.tree()
    team = w.team(parts=MORNING)
    new(w, owner_team_id=team["id"], due_time="20:00")
    w.run("UPDATE shift_teams SET scope_type = 'building', scope_id = ? WHERE id = ?", tree["building"], team["id"])
    look(w)
    assert notes(w) == []


@pytest.mark.parametrize("off", ["team", "area", "maintenance", "manager"])
def test_what_is_closed_says_nothing_and_ends_what_was_said(w, off):
    team = w.team(parts=MORNING)
    new(w, owner_team_id=team["id"], due_time="20:00")
    look(w)
    assert len(notes(w)) == 1
    w.run(*{"team": ("UPDATE shift_teams SET closed_at = '2026-12-29T06:00:00Z'",),
            "area": ("INSERT INTO settings(key, value) VALUES ('shift.settings', '{\"enabled\": false}') ON CONFLICT(key) DO UPDATE SET value = excluded.value",),
            "maintenance": ("UPDATE settings SET value = 'false' WHERE key = 'maintenance.enabled'",),
            "manager": ("UPDATE users SET active = 0 WHERE id = ?", w.ids["lior"])}[off])
    look(w)
    assert notes(w) == []


def test_a_manager_the_maintenance_was_denied_to_is_not_told(w):
    team = w.team(parts=MORNING)
    new(w, owner_team_id=team["id"], due_time="20:00")
    deny(w, "lior")
    look(w)
    assert notes(w) == []


def test_beside_the_reminder_of_the_maintenance(w):
    """A manager who may see the maintenance hears both: the reminder says what is due, this one that nobody is there to do it. Each comes once."""
    w.run("INSERT INTO settings(key, value) VALUES ('maintenance.reminders_enabled', 'true') ON CONFLICT(key) DO UPDATE SET value = 'true'")
    bind(w.c, w.settings, "lior", "operator", "installation", "*")
    team = w.team(parts=MORNING)
    new(w, owner_team_id=team["id"], due_time="20:00")
    w.at = utc(2026, 12, 29, 14, 0)  # 16:00, nobody on shift
    for _ in range(2):
        with w.db.connection() as conn:
            reminders.tick(conn, w.at)
        look(w)
    got = [r["source"] for r in w.rows("SELECT n.source FROM notifications n JOIN notification_recipients r ON r.notification_id = n.id WHERE r.user_id = ? ORDER BY n.source", w.ids["lior"])]
    assert got == ["maintenance.due_soon", SOURCE]


def test_nothing_is_written_when_there_is_nothing_to_say(w, monkeypatch):
    new(w, owner_team_id=w.team()["id"], due_time="20:00")
    modes = []
    real = w.db.connection
    monkeypatch.setattr(w.db, "connection", lambda *a, **k: modes.append(k.get("mode")) or real(*a, **k))
    look(w)
    assert modes == ["read"]


def test_the_board_is_loaded_only_for_a_task_of_these_days(w, monkeypatch):
    team = w.team(parts=MORNING)
    new(w, owner_team_id=team["id"], due_time="20:00", anchor_date="2027-02-01")
    old = new(w, title="ישנה", owner_team_id=team["id"], due_time="20:00")
    w.run("UPDATE maint_tasks SET due_date = '2026-11-01' WHERE id = ?", old["id"])
    loads = []
    real = unmanned.Board
    monkeypatch.setattr(unmanned, "Board", lambda conn: loads.append(1) or real(conn))
    look(w)
    assert loads == [] and notes(w) == []
    new(w, title="קרובה", owner_team_id=team["id"], due_time="20:00")
    look(w)
    assert loads and [n[0] for n in notes(w)] == ["lior"]


# ---------------------------------------------------------------- the setting

def test_the_setting_is_on_and_can_be_switched_off(w):
    team = w.team(parts=MORNING)
    new(w, owner_team_id=team["id"], due_time="20:00")
    s = w.ok("GET", "/shift/settings")
    assert s["tasks"]["tell_nobody"] is True
    look(w)
    assert len(notes(w)) == 1
    s = w.ok("PUT", "/shift/settings", json={"revision": s["revision"], "tasks": {"tell_nobody": False}})
    assert s["tasks"] == {"tell_nobody": False, "remind_workers": True} and w.audit("shift.settings.update")[-1]["details"]["changed"] == ["tasks.tell_nobody"]
    look(w)
    assert notes(w) == []
    s = w.ok("PUT", "/shift/settings", json={"revision": s["revision"], "tell_changes": False})
    assert s["tasks"] == {"tell_nobody": False, "remind_workers": True}  # a change of something else leaves it
    w.refused("PUT", "/shift/settings", None, 422, json={"revision": s["revision"], "tasks": {"tell_nobody": "yes"}})
    w.refused("PUT", "/shift/settings", "lior", 403, json={"revision": s["revision"], "tasks": {"tell_nobody": True}})
