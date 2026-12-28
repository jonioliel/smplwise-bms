"""SHIFT-MAINTENANCE-2820: an hour and a team for the tasks of the maintenance module.

What did not change is first: a task without an hour, a person as the owner, an old archive. Then the hour (late, repeated, over midnight, the nights the
clock moves), then the team (who is responsible at the moment of asking, nobody, the manager), then what a person of the shift sees without a right to the
maintenance - and what not."""
from __future__ import annotations

import datetime as dt
import json

import pytest
from conftest import bind
from shift_world_2820 import UTC, World

from smplwise.services.maintenance import access, reminders

MORNING = [{"key": "morning", "name": "", "start": "07:00", "end": "15:00", "need": 1}]


def utc(*a) -> dt.datetime:
    return dt.datetime(*a, tzinfo=UTC)


@pytest.fixture()
def w(settings, monkeypatch):
    x = World(settings, monkeypatch)
    access.set_clock(lambda: x.at)
    x.run("INSERT INTO settings(key, value) VALUES ('maintenance.enabled', 'true') ON CONFLICT(key) DO UPDATE SET value = 'true'")
    yield x
    access.set_clock(None)


def new(w, status=201, user=None, **kw):
    body = {"kind": "round", "title": "סיור חניון", "anchor_date": "2026-12-29", "interval": {"unit": "day", "count": 1},
            "checklist": [{"key": "a", "label": "שער"}, {"key": "b", "label": "תאורה"}], **kw}
    return w.ok("POST", "/maintenance/tasks", user, status, json=body)


def get(w, t, user=None):
    return w.ok("GET", f"/maintenance/tasks/{t['id']}", user)


def patch(w, t, status=200, **kw):
    return w.ok("PATCH", f"/maintenance/tasks/{t['id']}", None, status, json=kw)


def walk(w, t):
    run = w.ok("POST", f"/maintenance/tasks/{t['id']}/runs", None, 201)
    w.ok("PUT", f"/maintenance/runs/{run['id']}/answers", None, json={"answers": {"a": {"ok": True}, "b": {"ok": True}}})
    w.ok("POST", f"/maintenance/runs/{run['id']}/finish", None, json={})
    return get(w, t)


def planned(w, user=None):
    return w.ok("GET", "/shift/now", user)["planned"]


def ids(w, user=None):
    return [i["id"] for i in planned(w, user)["items"]]


def on_now(w):
    return w.who(w.ok("GET", "/shift/now")["teams"][0]["slot"])[0]


# ---------------------------------------------------------------- without an hour and a team

def test_a_task_without_an_hour_is_judged_by_its_day(w):
    t = new(w, owner_user_id=w.ids["noa"])
    assert (t["due_time"], t["owner_team_id"], t["owner_team"], t["on_shift"], t["unassigned"]) == (None, None, None, [], False)
    assert (t["due_date"], t["state"], t["days_left"], t["owner_name"]) == ("2026-12-29", "due_soon", 0, "noa")
    w.at = utc(2026, 12, 29, 21, 59)
    assert get(w, t)["state"] == "due_soon"
    w.at = utc(2026, 12, 29, 22, 1)  # past midnight here
    assert (get(w, t)["state"], get(w, t)["days_left"]) == ("overdue", -1)
    assert walk(w, t)["due_date"] == "2026-12-31"  # done late: the next one after the day it was done


def test_an_hour_and_a_team_are_for_rounds_and_plans_only(w):
    team = w.team()
    for extra in ({"due_time": "08:00"}, {"owner_team_id": team["id"]}):
        w.refused("POST", "/maintenance/tasks", None, 422, json={"kind": "certificate", "title": "אישור", "due_date": "2027-01-29", **extra})


@pytest.mark.parametrize("bad", ["24:00", "7:30", "07:60", "0730", "07:30\n", "ab:cd"])
def test_an_hour_that_is_none(w, bad):
    w.refused("POST", "/maintenance/tasks", None, 422, json={"kind": "round", "title": "x", "anchor_date": "2026-12-29", "interval": {"unit": "day", "count": 1},
                                                            "checklist": [], "due_time": bad})


# ---------------------------------------------------------------- the hour

def test_late_from_its_minute_on(w):
    t = new(w, due_time="14:30")  # now 14:05
    assert (t["due_date"], t["due_time"], t["state"]) == ("2026-12-29", "14:30", "due_soon")
    w.at = utc(2026, 12, 29, 12, 30)
    assert get(w, t)["state"] == "due_soon"
    w.at = utc(2026, 12, 29, 12, 31)
    assert (get(w, t)["state"], get(w, t)["days_left"]) == ("overdue", 0)
    listed = w.ok("GET", "/maintenance/tasks")
    assert listed["counts"]["overdue"] == 1 and listed["items"][0]["state"] == "overdue"


def test_a_new_round_whose_hour_has_passed_begins_at_the_next_one(w):
    assert new(w, due_time="08:00")["due_date"] == "2026-12-30"
    assert new(w, due_time="08:00", anchor_date="2026-12-01", interval={"unit": "week", "count": 1})["due_date"] == "2027-01-05"  # today is one of its days


def test_done_after_midnight_does_not_skip_the_next_evening(w):
    t = new(w, due_time="23:30")
    w.at = utc(2026, 12, 29, 22, 30)  # 00:30 on the 30th
    assert walk(w, t)["due_date"] == "2026-12-30"


def test_done_early_and_done_late(w):
    t = new(w, due_time="14:30")
    assert walk(w, t)["due_date"] == "2026-12-30"  # 25 minutes early: not again today
    w.at = utc(2027, 1, 2, 13, 0)
    assert walk(w, t)["due_date"] == "2027-01-03"  # late: the missed ones are not asked for


def test_the_nights_the_clock_moves(w):
    w.at = utc(2027, 3, 25, 20, 0)
    t = new(w, due_time="02:30", anchor_date="2027-03-26")  # 02:30 does not exist that night: 03:30 = 00:30Z
    w.at = utc(2027, 3, 26, 0, 30)
    assert get(w, t)["state"] == "due_soon"
    w.at = utc(2027, 3, 26, 0, 31)
    assert get(w, t)["state"] == "overdue"
    assert walk(w, t)["due_date"] == "2027-03-27"
    w.at = utc(2027, 10, 30, 20, 0)
    t = new(w, due_time="01:30", anchor_date="2027-10-31")  # exists twice: the first, 22:30Z
    w.at = utc(2027, 10, 30, 22, 31)
    assert get(w, t)["state"] == "overdue"
    assert walk(w, t)["due_date"] == "2027-11-01"  # and not a second time in the hour that repeats


def test_another_hour_judges_again_and_the_reminder_says_it(w):
    w.run("INSERT INTO settings(key, value) VALUES ('maintenance.reminders_enabled', 'true')")
    t = new(w, due_time="14:30")
    w.at = utc(2026, 12, 29, 12, 31)
    with w.db.connection() as conn:
        assert reminders.tick(conn, w.at)["overdue"] == 1
        assert reminders.tick(conn, w.at)["overdue"] == 0
    row = w.rows("SELECT params_json FROM notifications WHERE source = 'maintenance.overdue'")[0]
    assert "29.12.2026 14:30" in row["params_json"]
    patch(w, t, due_time="18:00")
    assert get(w, t)["state"] == "due_soon"
    with w.db.connection() as conn:
        assert reminders.tick(conn, w.at)["overdue"] == 0
        assert reminders.tick(conn, utc(2026, 12, 29, 16, 1))["overdue"] == 1


def test_a_round_that_is_being_walked_gets_no_late_reminder(w):
    w.run("INSERT INTO settings(key, value) VALUES ('maintenance.reminders_enabled', 'true') ON CONFLICT(key) DO UPDATE SET value = 'true'")
    t = new(w, due_time="14:30")
    w.at = utc(2026, 12, 29, 12, 25)
    w.ok("POST", f"/maintenance/tasks/{t['id']}/runs", None, 201)

    def late(at):
        with w.db.connection() as conn:
            return reminders.tick(conn, at)["overdue"]
    assert late(utc(2026, 12, 29, 12, 45)) == 0
    assert late(utc(2026, 12, 30, 6, 0)) == 1  # a round that was left open does not hide it on the next day


# ---------------------------------------------------------------- the team

def test_whoever_is_on_shift_is_responsible_and_nobody_stays(w):
    team = w.team()
    t = new(w, owner_team_id=team["id"])
    first = on_now(w)
    assert t["owner_team"] == {"id": team["id"], "name": "אבטחה", "known": True} and t["on_shift"] == [first] and not t["unassigned"]
    w.at = utc(2026, 12, 29, 13, 0)  # 15:00: the next shift
    second = on_now(w)
    assert second != first and get(w, t)["on_shift"] == [second]
    assert w.rows("SELECT owner_user_id FROM maint_tasks")[0]["owner_user_id"] is None  # nothing about a person is kept


def test_the_shift_of_its_hour_and_not_the_one_that_runs(w):
    team = w.team()
    night = w.who(w.slot(team["id"], "2026-12-29", "night")["slot"])
    t = new(w, owner_team_id=team["id"], due_time="02:00", anchor_date="2026-12-30")
    assert t["on_shift"] == night  # 02:00 on the 30th belongs to the night that began on the 29th
    assert new(w, owner_team_id=team["id"], anchor_date="2027-02-01")["on_shift"] == []  # too early to say is not "nobody"


def test_nobody_on_shift_marks_the_task_and_keeps_it(w):
    team = w.team(parts=MORNING)
    t = new(w, owner_team_id=team["id"], due_time="20:00")
    assert t["unassigned"] and t["on_shift"] == [] and t["state"] == "due_soon"
    w.at = utc(2026, 12, 29, 19, 0)  # 21:00, no shift runs
    assert get(w, t)["state"] == "overdue" and get(w, t)["unassigned"]
    [item] = planned(w, "lior")["items"]  # the manager of the team, without a right to the maintenance
    assert (item["id"], item["unassigned"], item["overdue"], item["can_do"], item["link"]) == (t["id"], True, True, False, None)
    for u in ("shay", "noa", "dana"):
        assert ids(w, u) == [] if u != "dana" else w.call("GET", "/shift/now", u).status_code in (200, 403, 404)


def test_the_manager_sees_in_the_morning_that_nobody_is_there_in_the_evening(w):
    team = w.team(parts=MORNING)
    w.at = utc(2026, 12, 29, 6, 0)  # 08:00
    t = new(w, owner_team_id=team["id"], due_time="20:00")
    new(w, title="מחר בערב", owner_team_id=team["id"], due_time="20:00", anchor_date="2026-12-30")  # more than a day ahead
    [item] = planned(w, "lior")["items"]
    assert (item["id"], item["unassigned"], item["overdue"], item["can_do"]) == (t["id"], True, False, False)
    assert ids(w, on_now(w)) == []  # the person on the morning shift has nothing to do with it


def test_a_manager_who_is_on_the_shift_sees_it_too(w):
    team = w.team(parts=MORNING, order=("lior",), backup="noa")
    w.at = utc(2026, 12, 29, 6, 0)
    t = new(w, owner_team_id=team["id"], due_time="20:00")
    assert on_now(w) == "lior" and [(i["id"], i["unassigned"], i["can_do"]) for i in planned(w, "lior")["items"]] == [(t["id"], True, False)]


def test_what_a_later_shift_will_do_is_not_shown_ahead(w):
    team = w.team()
    w.at = utc(2026, 12, 29, 6, 0)
    new(w, owner_team_id=team["id"], due_time="20:00")
    assert ids(w, "lior") == []


def test_a_task_of_today_waits_for_the_shift_of_the_evening(w):
    team = w.team(parts=[{"key": "evening", "name": "", "start": "15:00", "end": "23:00", "need": 1}])
    w.at = utc(2026, 12, 29, 6, 0)  # 08:00, nobody works yet
    t = new(w, owner_team_id=team["id"])
    evening = w.who(w.slot(team["id"], "2026-12-29", "evening")["slot"])
    assert t["on_shift"] == evening and not t["unassigned"]
    w.at = utc(2026, 12, 29, 21, 30)  # 23:30: today nobody comes any more
    assert get(w, t)["unassigned"] and get(w, t)["on_shift"] == []


def test_after_midnight_the_task_of_the_new_day_is_of_the_morning(w):
    team = w.team()
    t = new(w, owner_team_id=team["id"], anchor_date="2026-12-30")
    w.at = utc(2026, 12, 29, 22, 30)  # 00:30 on the 30th; the night shift began on the 29th
    assert get(w, t)["on_shift"] == w.who(w.slot(team["id"], "2026-12-30", "morning")["slot"]) != [on_now(w)]


def test_a_disabled_person_is_nobody(w):
    team = w.team(order=("shay",))
    t = new(w, owner_team_id=team["id"])
    who = on_now(w)
    w.run("UPDATE users SET active = 0 WHERE id = ?", w.ids[who])
    assert get(w, t)["unassigned"]


def test_a_closed_team_and_a_switched_off_area(w):
    team = w.team()
    t = new(w, owner_team_id=team["id"])
    w.run("INSERT INTO settings(key, value) VALUES ('shift.settings', '{\"enabled\": false}') ON CONFLICT(key) DO UPDATE SET value = excluded.value")
    assert get(w, t)["unassigned"] and w.ok("GET", "/maintenance/options")["teams"] == []
    w.run("DELETE FROM settings WHERE key = 'shift.settings'")
    w.run("UPDATE shift_teams SET closed_at = '2026-12-29T12:00:00Z'")
    got = get(w, t)
    assert got["unassigned"] and got["owner_team"]["name"] == "אבטחה"
    assert patch(w, t, title="סיור חדש")["owner_team_id"] == team["id"]  # another change does not stumble over it
    w.refused("POST", "/maintenance/tasks", None, 422, json={"kind": "round", "title": "x", "anchor_date": "2026-12-29", "interval": {"unit": "day", "count": 1}, "owner_team_id": team["id"]})


def test_a_person_or_a_team_and_never_both(w):
    team = w.team()
    t = new(w, owner_user_id=w.ids["noa"])
    w.refused("PATCH", f"/maintenance/tasks/{t['id']}", None, 422, json={"owner_user_id": w.ids["noa"], "owner_team_id": team["id"]})
    t = patch(w, t, owner_team_id=team["id"])
    assert t["owner_user_id"] is None and t["owner_team_id"] == team["id"]
    assert patch(w, t, notes="הערה")["owner_team_id"] == team["id"]
    t = patch(w, t, owner_user_id=w.ids["noa"])
    assert t["owner_user_id"] == w.ids["noa"] and t["owner_team_id"] is None


def test_a_team_of_a_building_does_the_tasks_of_that_building(w):
    tree = w.tree()
    other = w.ok("POST", f"/sites/{tree['site']}/buildings", status=201, json={"name": "בניין ב"})["id"]
    team = w.team(place={"type": "building", "id": tree["building"]})
    assert w.ok("GET", "/maintenance/options")["teams"] == [{"id": team["id"], "name": "אבטחה", "building_id": tree["building"]}]
    t = new(w, owner_team_id=team["id"], place={"kind": "building", "id": tree["building"]})
    for place in (None, {"kind": "building", "id": other}):
        w.refused("PATCH", f"/maintenance/tasks/{t['id']}", None, 422, json={"place": place})
    # a manager of the other building only: the team is neither offered nor known
    bind(w.c, w.settings, "dana", "site_admin", "building", other)
    assert w.ok("GET", "/maintenance/options", "dana")["teams"] == []
    r = w.refused("POST", "/maintenance/tasks", "dana", 422, json={"kind": "round", "title": "x", "anchor_date": "2026-12-29", "interval": {"unit": "day", "count": 1},
                                                                  "place": {"kind": "building", "id": other}, "owner_team_id": team["id"]})
    assert "owner_team_id" in json.dumps(r["details"])


def test_the_reminder_goes_to_the_shift_or_to_the_manager(w):
    team = w.team(parts=MORNING)
    t = new(w, owner_team_id=team["id"])
    on = on_now(w)
    with w.db.connection() as conn:
        assert reminders.recipient_users(conn, {"subject_id": t["id"]})[0] == w.ids[on]
        w.at = utc(2026, 12, 29, 19, 0)
        assert reminders.recipient_users(conn, {"subject_id": t["id"]})[0] == w.ids["lior"]


def test_the_reminder_reaches_a_person_of_the_shift_only_with_a_right_to_the_maintenance(w):
    """The whole way to the last recipient: the rule names the shift, the centre lets through who may see the maintenance. The others have the page of the shift."""
    from smplwise.services import notify

    w.run("INSERT INTO settings(key, value) VALUES ('maintenance.reminders_enabled', 'true') ON CONFLICT(key) DO UPDATE SET value = 'true'")
    new(w, owner_team_id=w.team()["id"])
    on = on_now(w)
    rule = {"recipients": {"rule": "maintenance"}}
    with w.db.connection() as conn:
        assert reminders.tick(conn, utc(2026, 12, 30, 6, 0))["overdue"] == 1
        n = notify._row_note(conn.execute("SELECT * FROM notifications WHERE source = 'maintenance.overdue'").fetchone())
        assert w.ids[on] in reminders.recipient_users(conn, n) and w.ids[on] not in notify.recipients_for(conn, rule, n)
    bind(w.c, w.settings, on, "operator", "installation", "*")
    with w.db.connection() as conn:
        assert w.ids[on] in notify.recipients_for(conn, rule, n)


def test_the_manager_is_told_that_somebody_gets_no_reminder(w):
    team = w.team()
    new(w, owner_team_id=team["id"])
    mine = new(w, title="בלי צוות")

    def said(user=None):
        return {i["title"]: i["no_reminder"] for i in planned(w, user)["items"]}
    assert said("lior") == {"סיור חניון": False}  # reminders are off here, as in a new installation: nobody gets one
    w.run("INSERT INTO settings(key, value) VALUES ('maintenance.reminders_enabled', 'true') ON CONFLICT(key) DO UPDATE SET value = 'true'")
    assert said("lior") == {"סיור חניון": False}  # SHIFT-REMIND-WORKER-2830: they hear it, also without a right to the maintenance
    w.run("INSERT INTO settings(key, value) VALUES ('shift.settings', '{\"tasks\": {\"remind_workers\": false}}') ON CONFLICT(key) DO UPDATE SET value = excluded.value")
    assert said("lior") == {"סיור חניון": True}
    assert said() == {"סיור חניון": True, "בלי צוות": False} and mine["owner_team_id"] is None  # joni runs every team
    on = on_now(w)
    assert said(on) == {"סיור חניון": False}  # it is for whoever runs the team, not for the person it is about
    for u in ("shay", "noa", "yael", "omer"):
        bind(w.c, w.settings, u, "operator", "installation", "*")
    assert said("lior") == {"סיור חניון": True}  # tamar is left
    w.run("UPDATE users SET active = 0 WHERE id = ?", w.ids["tamar"])
    assert said("lior") == {"סיור חניון": False}


# ---------------------------------------------------------------- "planned for the shift"

def test_the_order_late_then_by_the_hour_then_without(w):
    team = w.team()
    late = new(w, title="ד", owner_team_id=team["id"])
    w.run("UPDATE maint_tasks SET due_date = '2026-12-27' WHERE id = ?", late["id"])
    at1430, at1410, none = new(w, title="א", due_time="14:30"), new(w, title="ב", due_time="14:10"), new(w, title="ג")
    evening = new(w, title="ה", due_time="15:00")  # belongs to the next shift
    foreign = new(w, title="ו")
    w.run("UPDATE maint_tasks SET due_date = '2026-12-27' WHERE id = ?", foreign["id"])  # late and of no team: in the maintenance, as before
    on = on_now(w)
    bind(w.c, w.settings, on, "site_admin", "installation", "*")
    got = planned(w, on)["items"]
    assert [i["id"] for i in got] == [late["id"], at1410["id"], at1430["id"], none["id"]] and evening["id"] not in ids(w, on)
    assert [(i["time"], i["overdue"]) for i in got] == [(None, True), ("14:10", False), ("14:30", False), (None, False)]
    assert got[0]["team"] == {"id": team["id"], "name": "אבטחה", "known": True} and all(i["link"] and i["can_do"] and i["steps"] == [] for i in got)
    w.at = utc(2026, 12, 29, 12, 20)
    assert [i["id"] for i in planned(w, on)["items"] if i["overdue"]] == [late["id"], at1410["id"]]


def test_a_night_shift_sees_what_is_planned_after_midnight(w):
    team = w.team()
    t = new(w, owner_team_id=team["id"], due_time="02:00", anchor_date="2026-12-30")
    w.at = utc(2026, 12, 29, 21, 30)  # 23:30
    assert ids(w, on_now(w)) == [t["id"]]
    w.at = utc(2026, 12, 29, 22, 30)  # 00:30
    assert [(i["id"], i["overdue"]) for i in planned(w, on_now(w))["items"]] == [(t["id"], False)]


def test_a_person_of_the_shift_without_the_maintenance_sees_only_this(w):
    guards, others = w.team(), w.team(name="אחזקה", order=("tamar",), manager="viki", backup=None, parts=MORNING)
    vendor = "v-secret"
    w.run("INSERT INTO ticket_contacts(id, kind, display_name, created_by, created_at, updated_at) VALUES (?, 'vendor', 'ספק סודי', 'x', 't', 't')", vendor)
    mine = new(w, owner_team_id=guards["id"], due_time="14:30", notes="קוד הכספת 1234", vendor_id=vendor)
    theirs, personal, plain = new(w, owner_team_id=others["id"]), new(w, owner_user_id=w.ids["dana"]), new(w)
    worker = next(u for u in w.who(w.ok("GET", "/shift/now")["teams"][0]["slot"]) if u != "tamar")
    p = planned(w, worker)
    assert p["available"] and not p["can_add"] and p["more"] == 0
    assert p["items"] == [{"id": mine["id"], "kind": "round", "title": "סיור חניון", "place_name": None, "due_day": "2026-12-29", "time": "14:30", "overdue": False,
                           "team": {"id": guards["id"], "name": "אבטחה", "known": True}, "unassigned": False, "points": 2, "steps": ["שער", "תאורה"], "state": "planned", "by_name": None,
                           "at": None, "can_do": True, "by_shift": True, "link": None, "no_reminder": False}]
    assert not {theirs["id"], personal["id"], plain["id"]} & set(ids(w, worker))
    # the maintenance itself stays closed
    for method, path in (("GET", "/maintenance/tasks"), ("GET", f"/maintenance/tasks/{mine['id']}"), ("GET", f"/maintenance/tasks/{mine['id']}/records"),
                         ("POST", f"/maintenance/tasks/{mine['id']}/runs"), ("GET", "/maintenance/options")):
        assert w.call(method, path, worker).status_code in (403, 404), path
    # and the task itself is gone with the end of the shift
    w.at = utc(2026, 12, 29, 13, 0)
    assert planned(w, worker) == {"available": False, "can_add": False, "items": [], "more": 0}
    assert ids(w, on_now(w)) == [mine["id"]]


def test_the_backup_and_a_member_at_home_see_nothing(w):
    team = w.team(manager="lior", backup="dana")
    new(w, owner_team_id=team["id"])
    on = on_now(w)
    for u in [x for x in ("shay", "noa", "yael", "omer", "tamar") if x != on] + ["dana"]:
        assert ids(w, u) == [], u


def test_done_in_the_shift_and_a_deleted_task(w):
    team = w.team()
    t = new(w, owner_team_id=team["id"], due_time="14:30")
    on = on_now(w)
    walk(w, t)
    assert [(i["state"], i["time"], i["due_day"], i["overdue"], i["unassigned"]) for i in planned(w, on)["items"]] == [("done", "14:30", None, False, False)]
    w.ok("DELETE", f"/maintenance/tasks/{t['id']}")
    assert ids(w, on) == []


# ---------------------------------------------------------------- old rows and the archive

def test_the_migration_only_adds(w):
    cols = {r["name"]: r for r in w.rows("PRAGMA table_info(maint_tasks)")}
    assert all(not cols[c]["notnull"] and cols[c]["dflt_value"] is None for c in ("due_time", "owner_team_id"))


def test_the_archive_carries_both_and_an_old_archive_restores(w):
    from smplwise.services import backup

    team = w.team()
    t = new(w, owner_team_id=team["id"], due_time="14:30")
    with w.db.connection() as conn:
        rows = [dict(r) for r in conn.execute("SELECT * FROM maint_tasks").fetchall()]
        assert rows[0]["due_time"] == "14:30" and "maint_tasks" in backup.PROJECT_TABLES
        conn.execute("DELETE FROM maint_tasks")
        assert backup._insert_rows(conn, "maint_tasks", rows, True) == 1
    assert get(w, t)["owner_team"]["name"] == "אבטחה"
    w.run("UPDATE maint_tasks SET owner_team_id = 'a-team-of-another-site'")
    got = get(w, t)
    assert got["unassigned"] and got["owner_team"] == {"id": "a-team-of-another-site", "name": None, "known": False}
    old = {k: v for k, v in rows[0].items() if k not in ("due_time", "owner_team_id")}
    with w.db.connection() as conn:
        conn.execute("DELETE FROM maint_tasks")
        assert backup._insert_rows(conn, "maint_tasks", [old], True) == 1
    got = get(w, t)
    assert (got["due_time"], got["owner_team_id"], got["unassigned"], got["state"]) == (None, None, False, "due_soon")


def test_the_project_archive_brings_the_task_back_with_its_team(w):
    """The shift plan travels too (SHIFT-ALERT-2820), so the same shift is responsible after a restore; an archive without the teams leaves nobody."""
    from test_shift_backup_2820 import edited, load, save

    team = w.team()
    t = new(w, owner_team_id=team["id"], due_time="14:30")
    on, path = on_now(w), save(w)
    w.run("DELETE FROM maint_tasks")
    w.run("DELETE FROM shift_slot_people")
    load(w, path)
    got = get(w, t)
    assert (got["due_time"], got["owner_team"]["name"], got["on_shift"], got["unassigned"]) == ("14:30", "אבטחה", [on], False)
    assert ids(w, on) == [t["id"]]
    load(w, edited(path, "no-teams.zip", shift_teams=[]))
    got = get(w, t)
    assert got["unassigned"] and got["owner_team"] == {"id": team["id"], "name": None, "known": False} and got["due_time"] == "14:30"
    assert ids(w, on) == []


# ---------------------------------------------------------------- the security review of 2026-12-24

def test_a_team_that_moved_to_one_building_does_not_cover_the_task(w):
    """Nobody can do it any more, so the maintenance says "nobody" and the shift does not see it."""
    tree = w.tree()
    team = w.team()
    t = new(w, owner_team_id=team["id"])
    on = on_now(w)
    assert ids(w, on) == [t["id"]] and get(w, t)["on_shift"] == [on]
    now = w.ok("GET", f"/shift/teams/{team['id']}")
    w.ok("PUT", f"/shift/teams/{team['id']}", None, json={"revision": now["revision"], "place": {"type": "building", "id": tree["building"]}})
    got = get(w, t)
    assert got["unassigned"] and got["on_shift"] == [] and got["owner_team"]["id"] == team["id"]
    assert ids(w, on) == [] and ids(w, "lior") == []
    assert w.call("POST", f"/shift/tasks/{t['id']}/run", on).status_code == 404
    [item] = planned(w)["items"]  # whoever runs the maintenance sees that nobody does it
    assert item["unassigned"]
    with w.db.connection() as conn:
        assert w.ids[on] not in reminders.recipient_users(conn, {"subject_id": t["id"]})


def test_a_closed_team_gives_no_names(w):
    """A holder of one building sees its task, and nothing about a team of the whole installation that the shift area closes to them."""
    tree = w.tree()
    team = w.team()
    t = new(w, owner_team_id=team["id"], place={"kind": "building", "id": tree["building"]})
    on = on_now(w)
    bind(w.c, w.settings, "dana", "operator", "building", tree["building"])
    assert w.call("GET", f"/shift/teams/{team['id']}", "dana").status_code == 404
    answers = [get(w, t, "dana"), w.ok("GET", "/maintenance/tasks", "dana")["items"][0]]
    for got in answers:
        assert got["owner_team"] == {"id": team["id"], "name": None, "known": True} and got["on_shift"] == [] and got["unassigned"] is False
        assert on not in json.dumps(got, ensure_ascii=False) and "אבטחה" not in json.dumps(got, ensure_ascii=False)
    r = w.call("GET", "/shift/now", "dana")
    assert "אבטחה" not in r.text
    w.run("UPDATE shift_teams SET closed_at = '2026-12-29T12:00:00Z'")
    assert get(w, t, "dana")["owner_team"]["name"] is None and get(w, t)["owner_team"]["name"] == "אבטחה"
