"""SHIFT-MAINTENANCE-2820: a person of the running shift does the tasks of the own team without a right to the maintenance (owner, 2026-12-24).

First that it works and what goes out. Then the attacks: after the shift, from another team, another task, a disabled user, a replacement in the middle,
the backup, the manager, a task that is not offered now - always the same 404, nothing changed, and a line in the audit log."""
from __future__ import annotations

import datetime as dt
import json

import pytest
from conftest import bind
from shift_world_2820 import UTC, World

from smplwise.rbac import permission_revision
from smplwise.services.maintenance import access

NOON = dt.datetime(2026, 12, 29, 12, 5, tzinfo=UTC)  # 14:05, the morning shift ends at 15:00
AFTER = dt.datetime(2026, 12, 29, 13, 0, tzinfo=UTC)
YES = {"a": {"ok": True}}


@pytest.fixture()
def w(settings, monkeypatch):
    x = World(settings, monkeypatch)
    access.set_clock(lambda: x.at)
    x.at = NOON
    x.run("INSERT INTO settings(key, value) VALUES ('maintenance.enabled', 'true') ON CONFLICT(key) DO UPDATE SET value = 'true'")
    yield x
    access.set_clock(None)


def new(w, **kw):
    points = [{"key": "a", "label": "שער"}, {"key": "b", "label": "לחץ", "kind": "number", "min": 2, "max": 6, "required": False}]
    return w.ok("POST", "/maintenance/tasks", None, 201, json={"kind": "round", "title": "סיור חניון", "anchor_date": "2026-12-29", "interval": {"unit": "day", "count": 1}, "notes": "קוד 1234",
                                                             "checklist": points, **kw})


def on_now(w, team=0):
    return w.who(w.ok("GET", "/shift/now")["teams"][team]["slot"])[0]


def item(w, user, tid):
    return next((i for i in w.ok("GET", "/shift/now", user)["planned"]["items"] if i["id"] == tid), None)


def begin(w, tid, user, status=200):
    r = w.call("POST", f"/shift/tasks/{tid}/run", user)
    assert r.status_code == status, r.text
    return r.json()


def answer(w, run, user, status=200, answers=None, **kw):
    r = w.call("PUT", f"/shift/runs/{run['id']}/answers", user, json={"answers": answers or YES, "revision": run["revision"], **kw})
    assert r.status_code == status, r.text
    return r.json()


def finish(w, run, user, status=200):
    r = w.call("POST", f"/shift/runs/{run['id']}/finish", user, json={})
    assert r.status_code == status, r.text
    return r.json()


def log(w, decision="allowed"):
    return [(r["action"], json.loads(r["details_json"] or "{}")) for r in w.rows("SELECT action, details_json FROM audit_log WHERE decision = ? AND action LIKE 'maintenance.%' ORDER BY id", decision)]


def done(w, tid, user, day="2026-12-29"):
    return w.call("POST", f"/shift/tasks/{tid}/done", user, json={"due_day": day})


def state(w):
    return [tuple(r.values()) for r in w.rows("SELECT id, due_date, revision, last_done_at FROM maint_tasks ORDER BY id")], [tuple(r.values()) for r in w.rows("SELECT id, status, answers_json, revision FROM maint_records ORDER BY id")]


def refused(w, user, tid, run=None):
    """Every way in answers the one 404, changes nothing and is written down."""
    before, lines = state(w), len(log(w, "denied"))
    calls = [("POST", f"/shift/tasks/{tid}/run", None), ("POST", f"/shift/tasks/{tid}/done", {"due_day": "2026-12-29"})]
    if run:
        calls += [("PUT", f"/shift/runs/{run['id']}/answers", {"answers": YES, "revision": run["revision"]}), ("POST", f"/shift/runs/{run['id']}/finish", {})]
    unknown = w.call("POST", "/shift/tasks/no-such-task/run", user)
    for method, path, body in calls:
        r = w.call(method, path, user, **({"json": body} if body is not None else {}))
        assert (r.status_code, r.json()["code"], r.json()["user_message"]) == (404, unknown.json()["code"], unknown.json()["user_message"]), path
    assert state(w) == before
    assert len(log(w, "denied")) == lines + len(calls)


# ---------------------------------------------------------------- it works, and what goes out

def test_the_round_from_the_beginning_to_the_end(w):
    team = w.team()
    t, on = new(w, owner_team_id=team["id"], due_time="14:30"), on_now(w)
    i = item(w, on, t["id"])
    assert (i["can_do"], i["by_shift"], i["link"], i["steps"]) == (True, True, None, ["שער", "לחץ"])
    run = begin(w, t["id"], on)
    assert set(run) == {"id", "task_id", "title", "status", "started_by_name", "started_at", "revision", "checklist", "answers"}
    assert run["started_by_name"] == on and "1234" not in json.dumps(run)
    assert item(w, on, t["id"])["state"] == "started"
    assert begin(w, t["id"], on)["id"] == run["id"]  # again = the same round
    assert w.call("POST", f"/shift/runs/{run['id']}/finish", on, json={}).status_code == 409  # a required point is missing
    run = answer(w, run, on, answers={"a": {"ok": False, "note": "נעול"}, "b": {"value": 9}})
    assert run["answers"]["a"]["note"] == "נעול" and run["answers"]["b"]["ok"] is False
    assert finish(w, run, on)["status"] == "done"
    assert w.rows("SELECT due_date FROM maint_tasks")[0]["due_date"] == "2026-12-30"
    i = item(w, on, t["id"])
    assert (i["state"], i["by_name"], i["can_do"], i["by_shift"]) == ("done", on, False, False)
    assert [(a, d["by_shift_of_team"]) for a, d in log(w) if "by_shift_of_team" in d] == [(f"maintenance.run.{x}", team["id"]) for x in ("start", "continue", "answer", "finish")]


def test_a_preventive_task_is_done_once(w):
    team = w.team()
    t, on = new(w, kind="preventive", owner_team_id=team["id"]), on_now(w)
    assert w.call("POST", f"/shift/tasks/{t['id']}/done", on).status_code == 422  # which day is always said
    assert done(w, t["id"], on).json() == {"ok": True}
    assert w.rows("SELECT due_date FROM maint_tasks")[0]["due_date"] == "2026-12-30"
    assert log(w)[-1][0] == "maintenance.task.complete" and log(w)[-1][1]["by_shift_of_team"] == team["id"]
    refused(w, on, t["id"])  # it is not offered any more
    r = new(w, owner_team_id=team["id"])
    assert done(w, r["id"], on).status_code == 409  # a round is walked


def test_the_right_to_look_does_not_take_the_shift_away(w):
    team = w.team()
    t, on = new(w, owner_team_id=team["id"]), on_now(w)
    bind(w.c, w.settings, on, "viewer", "installation", "*")
    i = item(w, on, t["id"])
    assert i["can_do"]
    if i["by_shift"]:
        begin(w, t["id"], on)


def test_the_body_takes_nothing_else(w):
    team = w.team()
    t, on = new(w, owner_team_id=team["id"]), on_now(w)
    run = begin(w, t["id"], on)
    answer(w, run, on, 422, note="x")
    answer(w, run, on, 422, answers={"zz": {"ok": True}})
    answer(w, run, on, 422, answers={"a": {"ok": True, "ticket_id": "t"}})
    assert w.call("PUT", f"/shift/runs/{run['id']}/answers", on, json={"answers": YES}).status_code == 422
    answer(w, run, on)
    answer(w, run, on, 409)  # drawn from an older state


# ---------------------------------------------------------------- the attacks

def test_after_the_shift_also_in_the_middle_and_the_next_one_goes_on(w):
    team = w.team()
    t, on = new(w, owner_team_id=team["id"]), on_now(w)
    run = answer(w, begin(w, t["id"], on), on)
    w.at = AFTER
    refused(w, on, t["id"], run)
    follow = on_now(w)
    assert follow != on
    i = item(w, follow, t["id"])
    assert (i["state"], i["by_name"], i["by_shift"]) == ("started", on, True)
    again = begin(w, t["id"], follow)
    assert again["id"] == run["id"] and again["answers"]["a"]["ok"] is True
    finish(w, again, follow)
    r = w.rows("SELECT started_by_name, finished_by, finished_by_name FROM maint_records")[0]
    assert (r["started_by_name"], r["finished_by"], r["finished_by_name"]) == (on, w.ids[follow], follow)
    assert item(w, follow, t["id"])["by_name"] == follow
    refused(w, follow, t["id"], again)  # finished: nothing to go on with


def test_before_the_shift(w):
    team = w.team()
    t = new(w, owner_team_id=team["id"])
    w.at = AFTER
    follow = on_now(w)
    w.at = NOON
    refused(w, follow, t["id"])


def test_another_team(w):
    guards = w.team()
    w.team(name="אחזקה", order=("tamar",), manager="viki", backup=None)
    t = new(w, owner_team_id=guards["id"])
    on = on_now(w)
    run = begin(w, t["id"], on)
    other = "tamar" if on != "tamar" else "viki"
    refused(w, other, t["id"], run)


def test_another_task(w):
    team = w.team()
    on = on_now(w)
    begin(w, new(w, owner_team_id=team["id"])["id"], on)
    late = new(w, owner_team_id=team["id"], due_time="15:30")  # of the next shift
    coming = new(w, owner_team_id=team["id"], anchor_date="2027-01-10")
    personal, plain = new(w, owner_user_id=w.ids["dana"]), new(w)
    paused, gone = new(w, owner_team_id=team["id"]), new(w, owner_team_id=team["id"])
    w.ok("PATCH", f"/maintenance/tasks/{paused['id']}", None, json={"active": False})
    w.ok("DELETE", f"/maintenance/tasks/{gone['id']}")
    paper = w.ok("POST", "/maintenance/tasks", None, 201, json={"kind": "certificate", "title": "אישור", "due_date": "2026-12-29"})
    w.run("UPDATE maint_tasks SET owner_team_id = ? WHERE id = ?", team["id"], paper["id"])
    for t in (late, coming, personal, plain, paused, gone, paper):
        refused(w, on, t["id"])


def test_a_run_of_another_task_cannot_be_reached_by_its_number(w):
    team = w.team()
    on = on_now(w)
    other = new(w)
    run = w.ok("POST", f"/maintenance/tasks/{other['id']}/runs", None, 201)
    begin(w, new(w, owner_team_id=team["id"])["id"], on)
    refused(w, on, other["id"], run)


def test_a_disabled_user(w):
    team = w.team(order=("shay", "noa"))
    t, on = new(w, owner_team_id=team["id"]), on_now(w)
    run = begin(w, t["id"], on)
    w.run("UPDATE users SET active = 0 WHERE id = ?", w.ids[on])
    before = state(w)
    for method, path, body in (("POST", f"/shift/tasks/{t['id']}/run", None), ("PUT", f"/shift/runs/{run['id']}/answers", {"answers": YES, "revision": 1}), ("POST", f"/shift/runs/{run['id']}/finish", {})):
        r = w.call(method, path, on, **({"json": body} if body is not None else {}))
        assert r.status_code in (401, 403, 404), r.text
    assert state(w) == before


def test_replaced_in_the_middle(w):
    team = w.team()
    t, on = new(w, owner_team_id=team["id"]), on_now(w)
    run = begin(w, t["id"], on)
    other = next(u for u in ("shay", "noa", "yael", "omer") if u != on and u not in w.who(w.slot(team["id"], "2026-12-29", "morning")["slot"]))
    w.put_slot(team["id"], [other], day="2026-12-29", part="morning")
    refused(w, on, t["id"], run)
    assert begin(w, t["id"], other)["id"] == run["id"]
    finish(w, answer(w, run, other), other)


@pytest.mark.parametrize("off", [False, True], ids=["stays to the end", "taken off now"])
def test_who_leaves_the_team_in_the_middle(w, off):
    team = w.team()
    t, on = new(w, owner_team_id=team["id"]), on_now(w)
    run = begin(w, t["id"], on)
    path = f"/shift/teams/{team['id']}"
    body = {"revision": w.ok("GET", path)["revision"], "from_day": "2026-12-29", "mode": "empty", **({"from_running": True} if off else {})}
    seen = w.ok("POST", f"{path}/members/{w.ids[on]}/leave", json={**body, "dry_run": True})
    nobody = [{**{k: s[k] for k in ("team_id", "day", "part", "version")}, "user_id": None} for s in seen["slots"]]
    left = w.ok("POST", f"{path}/members/{w.ids[on]}/leave", json={**body, "replacements": nobody})
    assert len(left["running"]) == (0 if off else 1)
    if not off:
        run = answer(w, run, on)
        w.at = AFTER  # the end of the shift is the end of the tasks
    refused(w, on, t["id"], run)


def test_the_backup_and_the_manager_are_not_on_the_shift(w):
    team = w.team(manager="lior", backup="dana")
    t, on = new(w, owner_team_id=team["id"]), on_now(w)
    run = begin(w, t["id"], on)
    for u in ("lior", "dana"):
        refused(w, u, t["id"], run)
    assert item(w, "lior", t["id"])["by_shift"] is False


def test_the_task_is_taken_from_the_team_in_the_middle(w):
    team = w.team()
    t, on = new(w, owner_team_id=team["id"]), on_now(w)
    run = begin(w, t["id"], on)
    w.ok("PATCH", f"/maintenance/tasks/{t['id']}", None, json={"owner_user_id": w.ids["dana"]})
    refused(w, on, t["id"], run)


def test_a_task_that_moved_out_of_the_teams_building(w):
    tree = w.tree()
    team = w.team(place={"type": "building", "id": tree["building"]})
    t, on = new(w, owner_team_id=team["id"], place={"kind": "building", "id": tree["building"]}), on_now(w)
    begin(w, t["id"], on)
    w.run("UPDATE maint_tasks SET building_id = NULL, site_id = NULL WHERE id = ?", t["id"])
    refused(w, on, t["id"])


def test_a_closed_team_and_the_modules_that_are_off(w):
    team = w.team()
    t, on = new(w, owner_team_id=team["id"]), on_now(w)
    run = begin(w, t["id"], on)
    w.run("UPDATE settings SET value = 'false' WHERE key = 'maintenance.enabled'")
    refused(w, on, t["id"], run)
    w.run("UPDATE settings SET value = 'true' WHERE key = 'maintenance.enabled'")
    w.run("UPDATE shift_teams SET closed_at = '2026-12-29T12:00:00Z'")
    refused(w, on, t["id"], run)


def test_the_maintenance_itself_stays_closed(w):
    team = w.team()
    t, on = new(w, owner_team_id=team["id"]), on_now(w)
    run = begin(w, t["id"], on)
    for method, path, body in (("GET", f"/maintenance/tasks/{t['id']}", None), ("GET", f"/maintenance/tasks/{t['id']}/records", None), ("PATCH", f"/maintenance/tasks/{t['id']}", {"title": "x"}),
                               ("DELETE", f"/maintenance/tasks/{t['id']}", None), ("GET", f"/maintenance/runs/{run['id']}", None), ("PUT", f"/maintenance/runs/{run['id']}/answers", {"answers": YES}),
                               ("POST", f"/maintenance/runs/{run['id']}/cancel", None), ("POST", f"/maintenance/runs/{run['id']}/items/a/request", {}), ("GET", "/maintenance/options", None)):
        assert w.call(method, path, on, **({"json": body} if body is not None else {})).status_code in (403, 404), path


def test_a_right_to_perform_still_finishes_only_the_own_round(w):
    """The rule of the maintenance did not move: a second holder of perform cannot write, finish or cancel a round that somebody else walks."""
    team = w.team(order=("shay", "noa", "yael", "omer"))
    t, on = new(w, owner_team_id=team["id"]), on_now(w)
    bind(w.c, w.settings, "dana", "operator", "installation", "*")
    begin(w, new(w)["id"], "dana", 404)  # a right to the maintenance is no shift
    mine = w.ok("POST", f"/maintenance/tasks/{new(w)['id']}/runs", "dana", 201)
    assert mine["can"]["write"] and w.call("PUT", f"/maintenance/runs/{mine['id']}/answers", "dana", json={"answers": YES}).status_code == 200  # dana does hold perform
    run = begin(w, t["id"], on)
    before = state(w)
    assert w.ok("GET", f"/maintenance/runs/{run['id']}", "dana")["can"]["write"] is False
    for method, path, body in (("PUT", "answers", {"answers": YES}), ("POST", "finish", {}), ("POST", "cancel", None)):
        r = w.call(method, f"/maintenance/runs/{run['id']}/{path}", "dana", **({"json": body} if body is not None else {}))
        assert r.status_code == 403, (path, r.text)
    assert state(w) == before


@pytest.mark.parametrize("role", ["operator", "site_admin"])
def test_a_person_the_maintenance_was_denied_to_does_not_get_it_from_the_shift(w, role):
    """Owner's limit: a denial on purpose is stronger than the shift. The person sees no task and no button."""
    team = w.team()
    t, on = new(w, owner_team_id=team["id"]), on_now(w)
    run = begin(w, t["id"], on)
    with w.db.connection() as conn:
        conn.execute("INSERT INTO bindings(id, subject_kind, subject_id, role_id, scope_type, scope_id, effect, permission_revision, assigned_by, created_at) "
                     "VALUES ('deny', 'user', ?, ?, 'installation', '*', 'deny', ?, 'test', '2026-12-01T00:00:00Z')", (w.ids[on], role, permission_revision(conn)))
    i = item(w, on, t["id"])
    assert i is None
    refused(w, on, t["id"], run)


# ---------------------------------------------------------------- overlapping hours: everybody of the parts that run is on the shift

def test_overlapping_parts_both_do_it_and_each_until_the_own_end(w):
    parts = [{"key": "morning", "name": "", "start": "07:00", "end": "15:00", "need": 1}, {"key": "evening", "name": "", "start": "13:00", "end": "21:00", "need": 1}]
    team = w.team(order=("shay", "noa"), parts=parts, backup="tamar")
    slots = w.ok("GET", "/shift/now")["teams"][0]
    [early], [late] = (w.who(s) for s in sorted((slots["slot"], *slots["also"]), key=lambda s: s["start"]))
    t, evening = new(w, owner_team_id=team["id"]), new(w, title="סיור ערב", owner_team_id=team["id"], due_time="17:00")
    assert sorted(w.ok("GET", f"/maintenance/tasks/{t['id']}")["on_shift"]) == sorted([early, late])
    assert item(w, early, t["id"])["by_shift"] and item(w, late, t["id"])["by_shift"]
    assert item(w, early, evening["id"]) is None and item(w, late, evening["id"])["by_shift"]  # 17:00 is after the first one's shift
    refused(w, early, evening["id"])
    run = begin(w, t["id"], early)
    w.at = AFTER
    refused(w, early, t["id"], run)
    assert finish(w, answer(w, run, late), late)["status"] == "done"


def test_an_empty_part_beside_a_full_one_is_not_nobody(w):
    parts = [{"key": "morning", "name": "", "start": "07:00", "end": "15:00", "need": 1}, {"key": "evening", "name": "", "start": "13:00", "end": "21:00", "need": 1}]
    team = w.team(order=("shay",), parts=parts, backup="tamar")
    t = new(w, owner_team_id=team["id"])
    got = w.ok("GET", f"/maintenance/tasks/{t['id']}")
    assert got["on_shift"] == ["shay"] and not got["unassigned"] and item(w, "shay", t["id"])["by_shift"]


# ---------------------------------------------------------------- a shift that ends after midnight: its work belongs to the day it began on

LATE = [{"key": "morning", "name": "", "start": "07:00", "end": "15:00", "need": 1}, {"key": "evening", "name": "", "start": "15:00", "end": "00:45", "need": 1}]
HALF_PAST_MIDNIGHT = dt.datetime(2026, 12, 29, 22, 30, tzinfo=UTC)  # 00:30 on the 30th


@pytest.mark.parametrize("kind", ["round", "preventive"])
def test_done_after_midnight_leaves_the_task_of_the_new_day(w, kind):
    team = w.team(parts=LATE)
    t = new(w, kind=kind, owner_team_id=team["id"])
    w.at = HALF_PAST_MIDNIGHT
    on = on_now(w)
    if kind == "round":
        finish(w, answer(w, begin(w, t["id"], on), on), on)
    else:
        assert done(w, t["id"], on).status_code == 200
    assert w.rows("SELECT due_date FROM maint_tasks")[0]["due_date"] == "2026-12-30"  # the 29th was done; the 30th is still to do
    refused(w, on, t["id"])  # and not by the shift that began on the 29th
    w.at = dt.datetime(2026, 12, 30, 5, 5, tzinfo=UTC)  # 07:05
    assert item(w, on_now(w), t["id"])["by_shift"]


def test_a_night_shift_is_not_offered_the_task_of_the_day_that_begins_in_it(w):
    team = w.team()
    t = new(w, owner_team_id=team["id"], anchor_date="2026-12-30")
    w.at = HALF_PAST_MIDNIGHT
    on = on_now(w)
    assert item(w, on, t["id"]) is None
    refused(w, on, t["id"])
    w.at = dt.datetime(2026, 12, 30, 5, 5, tzinfo=UTC)
    assert item(w, on_now(w), t["id"])["by_shift"]


def test_a_second_mark_does_not_close_the_next_occurrence(w):
    team = w.team()
    t = new(w, kind="preventive", owner_team_id=team["id"], due_time="06:00")
    w.run("UPDATE maint_tasks SET due_date = '2026-12-29' WHERE id = ?", t["id"])
    w.at = dt.datetime(2026, 12, 29, 21, 30, tzinfo=UTC)  # 23:30: late from the morning, and 06:00 of the 30th is in this shift too
    on = on_now(w)
    assert item(w, on, t["id"])["due_day"] == "2026-12-29"
    assert done(w, t["id"], on).status_code == 200
    again = done(w, t["id"], on)
    assert (again.status_code, again.json()["code"]) == (409, "task_moved")
    assert w.rows("SELECT due_date FROM maint_tasks")[0]["due_date"] == "2026-12-30" and len(w.rows("SELECT id FROM maint_records")) == 1
    assert done(w, t["id"], on, "30.12.2026").status_code == 422
    assert done(w, t["id"], on, "2026-12-30").status_code == 200
