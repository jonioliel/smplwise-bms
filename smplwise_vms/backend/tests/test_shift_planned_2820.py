"""SHIFT-ROSTER-2820: "planned for the shift" on the page of now: the rounds and the preventive work of the maintenance module, only what the reader may see."""
from __future__ import annotations

import datetime as dt

import pytest
from conftest import bind
from shift_world_2820 import World

from smplwise.services.maintenance import access


@pytest.fixture()
def w(settings, monkeypatch):
    x = World(settings, monkeypatch)
    access.set_clock(lambda: x.at)
    x.run("INSERT INTO settings(key, value) VALUES ('maintenance.enabled', 'true') ON CONFLICT(key) DO UPDATE SET value = 'true'")
    yield x
    access.set_clock(None)


def task(w, tid, due, kind="round", building=None, points=0, active=1):
    checklist = "[" + ",".join(f'{{"key":"k{i}","label":"n","kind":"check","required":false}}' for i in range(points)) + "]"
    w.run("INSERT INTO maint_tasks(id, kind, title, building_id, due_date, active, checklist_json, vendor_id, created_by, created_at, updated_at) VALUES (?,?,?,?,?,?,?,'v','x','2026-12-01T00:00:00Z','2026-12-01T00:00:00Z')",
          tid, kind, f"משימה {tid}", building, due, active, checklist)


def record(w, tid, status, at):
    w.run("INSERT INTO maint_records(id, task_id, kind, status, started_by, started_by_name, started_at, finished_at) VALUES (?,?,'run',?,'x','שי כרמל',?,?)",
          f"r-{tid}-{status}", tid, status, at, at if status == "done" else None)


def planned(w, user=None):
    return w.ok("GET", "/shift/now", user)["planned"]


def test_what_falls_on_the_shift_and_what_was_done_in_it(w):
    w.team()
    task(w, "today", "2026-12-29", points=6)
    task(w, "old", "2026-12-20")
    task(w, "tomorrow", "2026-12-30")
    task(w, "paper", "2026-12-29", kind="certificate")
    task(w, "stopped", "2026-12-29", active=0)
    task(w, "ready", "2027-01-29", kind="preventive")
    record(w, "ready", "done", "2026-12-29T09:20:00Z")
    record(w, "old", "done", "2026-12-28T09:20:00Z")  # another shift
    got = planned(w)
    assert got["available"] and got["can_add"] and got["more"] == 0
    assert [(i["id"], i["state"]) for i in got["items"]] == [("ready", "done"), ("today", "planned")]
    first, last = got["items"]
    assert first["by_name"] == "שי כרמל" and first["at"] == "2026-12-29T09:20:00Z" and not first["can_do"]
    assert last["points"] == 6 and last["can_do"] and last["at"] is None and last["due_day"] == "2026-12-29" and last["link"].endswith("task=today")


def test_a_round_that_began_is_shown_with_who_began_it(w):
    w.team()
    task(w, "a", "2026-12-20")
    record(w, "a", "open", "2026-12-29T11:00:00Z")
    assert [(i["state"], i["by_name"]) for i in planned(w)["items"]] == [("started", "שי כרמל")]


def test_a_night_shift_keeps_the_day_it_began_on(w):
    w.team()
    task(w, "a", "2026-12-29")
    w.at = dt.datetime(2026, 12, 29, 23, 30, tzinfo=dt.timezone.utc)  # 01:30, the shift began at 23:00
    assert [i["id"] for i in planned(w)["items"]] == ["a"]


def test_only_what_the_reader_may_see(w):
    t = w.tree()
    w.team()
    task(w, "a", "2026-12-29", building=t["building"])
    worker = w.who(w.ok("GET", "/shift/now")["teams"][0]["slot"])[0]
    assert planned(w, worker) == {"available": False, "can_add": False, "items": [], "more": 0}  # on the shift, without a right to the maintenance
    other = w.ok("POST", f"/sites/{t['site']}/buildings", status=201, json={"name": "בניין ב"})["id"]
    bind(w.c, w.settings, worker, "site_admin", "building", other)
    assert planned(w, worker)["items"] == []
    bind(w.c, w.settings, worker, "site_admin", "building", t["building"])
    assert [i["id"] for i in planned(w, worker)["items"]] == ["a"]


def test_the_module_is_off(w):
    w.team()
    task(w, "a", "2026-12-29")
    w.run("UPDATE settings SET value = 'false' WHERE key = 'maintenance.enabled'")
    assert planned(w)["available"] is False
