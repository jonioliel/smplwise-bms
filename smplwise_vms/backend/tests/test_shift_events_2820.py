"""SHIFT-ROSTER-2820: the events of a shift, the end of a shift, the settings and the upgrade."""
from __future__ import annotations

import datetime as dt
import json
import re
from pathlib import Path

import pytest
from conftest import bind, png_bytes
from shift_world_2820 import CREW, World

DOC = Path(__file__).resolve().parents[3] / "docs/changes/SHIFT-AREA-2820.md"


@pytest.fixture()
def w(settings, monkeypatch) -> World:
    return World(settings, monkeypatch)


def on_shift(w, t) -> str:
    return w.who(w.slot(t["id"], "2026-12-29")["slot"])[0]


def record(w, user=None, status=201, **kw):
    r = w.call("POST", "/shift/events", user, json={"title": "נזילה ליד המעלית", **kw})
    assert r.status_code == status, r.text
    return r.json()


# ---------------------------------------------------------------- events

def test_the_shift_and_the_manager_record_and_close_and_nobody_else(w):
    t = w.team(backup="dana")
    me = on_shift(w, t)
    off = next(u for u in CREW if u != me)
    e = record(w, me)
    assert (e["state"], e["part"], e["team_id"], e["can_close"]) == ("open", "morning", t["id"], True)
    record(w, "lior", team_id=t["id"])
    for u in (off, "dana"):
        record(w, u, 403, team_id=t["id"])
        w.refused("PUT", f"/shift/events/{e['id']}", u, 403, json={"revision": 1, "state": "done"})
    record(w, "viki", 404, team_id=t["id"])
    done = w.ok("PUT", f"/shift/events/{e['id']}", me, json={"revision": 1, "state": "done"})
    assert done["state"] == "done" and done["closed_by"]["me"] is True
    w.refused("PUT", f"/shift/events/{e['id']}", "lior", 409, "shift_event_changed", json={"revision": 1, "title": "אחר"})


def test_recording_and_closing_are_two_settings(w):
    t = w.team()
    off = next(u for u in CREW if u != on_shift(w, t))
    s = w.ok("GET", "/shift/settings")
    assert s["events"] == {k: {"on_shift": True, "manager": True, "backup": False, "members": False} for k in ("record", "close")}
    w.ok("PUT", "/shift/settings", json={"revision": s["revision"], "events": {"record": {"members": True}}})
    e = record(w, off, team_id=t["id"])
    assert e["can_edit"] is True and e["can_close"] is False
    w.refused("PUT", f"/shift/events/{e['id']}", off, 403, json={"revision": 1, "state": "done"})
    record(w, off, 403, team_id=t["id"], state="done")


@pytest.mark.parametrize("bad", [{"title": " "}, {"title": "א" * 201}, {"at": "2026-12-29T12:30:00Z"}, {"at": "2026-12-25T12:00:00Z"}, {"at": "x"}, {"place": {"type": "floor", "id": "ghost"}},
                                 {"handler_user_id": "ghost"}, {"state": "later"}, {"extra": 1}])
def test_a_bad_event_is_refused(w, bad):
    record(w, on_shift(w, w.team()), 422, **bad)


def test_an_open_event_moves_to_the_next_shift_by_itself(w):
    t = w.team()
    e = record(w, on_shift(w, t))
    assert e["from_earlier_shift"] is False
    w.at += dt.timedelta(hours=3)
    got = w.ok("GET", "/shift/events?state=open", "lior")
    assert [(x["id"], x["from_earlier_shift"]) for x in got["items"]] == [(e["id"], True)]
    now = w.who(w.ok("GET", "/shift/now")["teams"][0]["slot"])[0]
    w.ok("PUT", f"/shift/events/{e['id']}", now, json={"revision": 1, "state": "done"})


def test_a_photo_is_cleaned_and_a_file_that_is_not_one_is_refused(w):
    e = record(w, on_shift(w, w.team()))
    path = f"/shift/events/{e['id']}/photo"
    w.refused("POST", path, "lior", 415, files={"file": ("x.png", b"not a picture at all", "image/png")})
    assert w.ok("POST", path, "lior", files={"file": ("x.png", png_bytes(64, 48), "image/png")})["photo"] is True
    r = w.call("GET", path, "lior")
    assert r.status_code == 200 and r.headers["content-type"] == "image/jpeg" and r.content[:2] == b"\xff\xd8"
    w.refused("GET", path, "viki", 404)


def test_a_ticket_is_linked_only_by_a_person_who_can_see_it(w):
    e = record(w, on_shift(w, w.team()))
    w.refused("PUT", f"/shift/events/{e['id']}", "lior", 422, json={"revision": 1, "ticket_id": "ghost"})


# ---------------------------------------------------------------- the end of a shift

def end_world(w):
    w.run("INSERT INTO settings(key, value) VALUES ('reports.shift.enabled', 'true') ON CONFLICT(key) DO UPDATE SET value = 'true'")
    t = w.team()
    me = on_shift(w, t)
    bind(w.c, w.settings, me, "operator", "installation", "*")
    return t, me


def test_the_end_of_a_shift_closes_what_was_chosen_and_hands_over_the_rest(w):
    _t, me = end_world(w)
    a, b = record(w, me), record(w, me, title="שער תקוע")
    form = w.ok("GET", "/shift/end", me)
    assert {x["id"] for x in form["events"]} == {a["id"], b["id"]} and form["previous_id"] is None
    body = {"start": "8h", "notes": "שקט", "items": [], "closed": [], "previous_id": None, "closed_events": [{"id": a["id"], "revision": 1}]}
    w.refused("POST", "/shift/end", me, 409, "shift_event_changed", json={**body, "closed_events": [{"id": a["id"], "revision": 9}]})
    assert w.rows("SELECT * FROM shift_handovers") == []
    got = w.ok("POST", "/shift/end", me, 201, json=body)
    assert [x["id"] for x in got["events"]] == [b["id"]] and got["handover"]["notes"] == "שקט"
    assert w.ok("GET", f"/shift/events/{a['id']}", me)["state"] == "done"
    assert w.ok("GET", "/shift-handovers/current", me)["latest"]["id"] == got["handover"]["id"]  # the same handover everybody knows
    w.refused("POST", "/shift/end", "viki", 403, json=body)


def test_the_old_handover_route_works_as_before(w):
    _t, me = end_world(w)
    record(w, me)
    r = w.ok("POST", "/shift-handovers", me, 201, json={"start": "8h", "notes": "", "items": ["שער"], "closed": [], "previous_id": None})
    assert set(r) == {"zone", "handover"} and w.rows("SELECT state FROM shift_events") == [{"state": "open"}]


# ---------------------------------------------------------------- settings, upgrade, the document

def test_the_settings_are_checked_and_an_old_page_does_not_overwrite(w):
    s = w.ok("GET", "/shift/settings")
    assert s["alerts"] == {"escalate": True, "severities": "critical", "ring_everyone": [], "steps": [
        {"after": 0, "to": "shift", "users": []}, {"after": 5, "to": "backup", "users": []}, {"after": 10, "to": "managers", "users": []}]} and s["enabled"] is True
    for bad in ({"rest": {"hours": 0}}, {"rest": {"hours": 25}}, {"alerts": {"steps": []}}, {"alerts": {"severities": "info"}}, {"alerts": {"ring_everyone": ["no.such.alert"]}}, {"nope": 1}, {"events": {"record": {"x": True}}}):
        w.refused("PUT", "/shift/settings", None, 422, json={"revision": s["revision"], **bad})
    n = w.ok("PUT", "/shift/settings", json={"revision": s["revision"], "rest": {"hours": 9}})
    assert n["rest"] == {"warn": True, "hours": 9} and n["revision"] == s["revision"] + 1
    w.refused("PUT", "/shift/settings", None, 412, "settings_conflict", json={"revision": s["revision"], "tell_changes": False})
    assert w.audit("shift.settings.update")[0]["details"]["changed"] == ["rest.hours"]


def test_the_migration_adds_tables_only_and_runs_twice(w):
    sql = next((Path(__file__).resolve().parents[1] / "smplwise/migrations").glob("*_shift_roster.sql")).read_text(encoding="utf-8")  # the number may move when the version is put together
    code = re.sub(r"--.*", "", sql)
    assert set(re.findall(r"^\s*(\w+ \w+)", code, re.M)) >= {"CREATE TABLE"} and not re.search(r"\b(ALTER|DROP|UPDATE|DELETE|INSERT)\b", code)
    with w.db.connection() as conn:
        for stmt in filter(str.strip, code.split(";")):
            conn.execute(stmt)


def test_the_examples_of_the_contract_fit_the_models(w):
    from smplwise.routers import shift_alerts, shift_events, shift_roster
    from smplwise.wire import shift_alerts as A
    from smplwise.wire import shift_roster as W

    models = {"access": W.ShiftAccess, "slot": W.ShiftSlot, "now": W.ShiftNow, "board": W.ShiftBoard, "plan": W.ShiftPlan, "team": W.ShiftTeam, "slot-detail": W.ShiftSlotDetail, "people": W.ShiftPeople,
              "absence": W.ShiftFreed, "event": W.ShiftEvent, "end": W.ShiftEndForm, "settings": W.ShiftSettings, "team-body": shift_roster.TeamIn, "slot-body": shift_roster.SlotIn,
              "absence-body": shift_roster.AbsenceIn, "event-body": shift_events.EventIn, "alert": A.ShiftAlert, "steps": A.ShiftSteps, "steps-body": shift_alerts.StepsIn}
    found = dict(re.findall(r"```json (\S+)\n(.*?)```", DOC.read_text(encoding="utf-8"), re.S))
    assert set(models) <= set(found)
    for name, model in models.items():
        model.model_validate(json.loads(found[name]))
