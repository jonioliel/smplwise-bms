"""SHIFT-ALERT-2820: the steps of an alert as they are set, who they reach now, and the people who change in the middle of a shift."""
from __future__ import annotations

import datetime as dt

import pytest
from conftest import bind
from notify_world import fake_push  # noqa: F401 - the fixture
from test_shift_alerts_2820 import Alerts, w  # noqa: F401 - the fixture
from test_shift_review_2820 import EIGHT, door, rings, two_shifts

PATH = "/shift/alerts/steps"


def step(after: int, to: str, *users: str) -> dict:
    return {"after": after, "to": to, "users": list(users)}


DEFAULT = [step(0, "shift"), step(5, "backup"), step(10, "managers")]


def put(w: Alerts, **body) -> dict:  # noqa: F811
    return w.ok("PUT", PATH, json={"revision": w.ok("GET", PATH)["revision"], **body})


def seen(team: dict) -> list[tuple]:
    return [(s["to"], s["after"], [p["name"] for p in s["people"]], s["skipped"]) for s in team["steps"]]


# ---------------------------------------------------------------- the setting

def test_an_installation_that_nobody_touched_has_the_steps_it_had(w):  # noqa: F811
    s = w.ok("GET", PATH)
    assert s["steps"] == DEFAULT and s["escalate"] and s["severities"] == "critical" and s["now"] == [] and s["ranges"] == {"second": [1, 60], "third": [2, 120]}
    assert w.rows("SELECT 1 FROM settings WHERE key = 'shift.settings'") == []


@pytest.mark.parametrize(("steps", "field"), [
    ([step(0, "shift"), step(10, "backup"), step(5, "managers")], "steps.after"), ([step(0, "shift"), step(5, "backup"), step(5, "managers")], "steps.after"),
    ([step(1, "shift"), step(5, "backup"), step(10, "managers")], "steps.after"), ([step(0, "shift"), step(0, "backup"), step(10, "managers")], "steps.after"),
    ([step(0, "shift"), step(61, "backup"), step(90, "managers")], "steps.after"), ([step(0, "shift"), step(5, "backup"), step(121, "managers")], "steps.after"),
    ([step(0, "shift"), step(5, "shift"), step(10, "managers")], "steps.to"), ([step(0, "shift"), step(5, "users"), step(10, "managers")], "steps.users"),
    ([step(0, "shift"), step(5, "users", "ghost"), step(10, "managers")], "steps.users"), ([step(0, "shift", "ghost"), step(5, "backup"), step(10, "managers")], "steps.users"),
    (DEFAULT[:2], None), ([*DEFAULT[:2], step(10, "everyone")], None)])
def test_a_wrong_order_and_a_wrong_recipient_are_refused(w, steps, field):  # noqa: F811
    r = w.call("PUT", PATH, json={"revision": 0, "steps": steps})
    assert r.status_code == 422 and (field is None or field in r.text), r.text
    assert w.call("POST", f"{PATH}/now", json={"steps": steps}).status_code == 422
    assert w.ok("GET", PATH)["steps"] == DEFAULT


def test_only_an_alert_manager_reads_and_changes_them_and_it_is_written(w):  # noqa: F811
    w.refused("GET", PATH, "shay", 403)
    w.refused("PUT", PATH, "shay", 403, json={"revision": 0, "escalate": False})
    w.refused("POST", f"{PATH}/now", "shay", 403, json={"steps": DEFAULT})
    s = put(w, steps=[step(0, "shift"), step(3, "backup"), step(10, "managers")])
    w.refused("PUT", PATH, None, 412, "settings_conflict", json={"revision": s["revision"] - 1, "escalate": False})
    d = w.audit("shift.settings.update")[-1]["details"]
    assert d["changed"] == ["alerts.steps"] and d["after"]["alerts.steps"][1]["after"] == 3


def test_who_manages_alerts_chooses_people_without_a_right_to_teams(w):  # noqa: F811
    w.crew("shay")
    w.refused("GET", "/shift/users?q=", "omer", 403)
    role = w.ok("POST", "/access/roles", status=201, json={"name": "מנהל התראות", "permissions": ["map.read"], "sensitive": ["notify.manage"]})["id"]
    bind(w.c, w.settings, "omer", role, "installation", "*")
    assert w.ok("GET", "/shift/users?q=", "omer")["total"] > 1
    w.refused("GET", "/shift/users?q=", "noa", 403)
    assert w.ok("GET", PATH, "omer")["steps"] == DEFAULT


def test_marking_an_alert_leaves_the_steps_and_the_severities(w):  # noqa: F811
    steps = [step(0, "shift"), step(3, "backup"), step(9, "users", w.ids["dana"])]
    put(w, steps=steps, severities="alert", escalate=False)
    w.set(alerts={"ring_everyone": ["door.relock_unconfirmed"]})
    a = w.ok("GET", "/shift/settings")["alerts"]
    assert a == {"escalate": False, "severities": "alert", "ring_everyone": ["door.relock_unconfirmed"], "steps": steps}


# ---------------------------------------------------------------- what they do

def test_each_step_has_its_own_minutes_and_its_own_people(w):  # noqa: F811
    w.subscribe("shay", "tamar", "joni", "omer", "dana")
    w.crew("shay")
    put(w, steps=[step(0, "backup"), step(3, "users", w.ids["omer"], w.ids["dana"]), step(20, "shift")])
    nid = door(w)
    assert w.told(nid) == {"tamar"} and w.alert(nid, "tamar")["next_step"]["step"] == "users"
    w.tick(2.9)
    assert w.told(nid) == {"tamar"}
    w.tick(0.2)
    assert w.told(nid) == {"tamar", "omer", "dana"} and w.alert(nid, "omer")["can_take"]
    assert w.alert(nid, "tamar")["next_step"]["at"] == "2026-12-29T12:25:00Z"
    w.tick(16)
    assert "shay" not in w.told(nid)
    w.tick(1)
    assert w.told(nid) == {"tamar", "omer", "dana", "shay"}  # and joni, a manager, is no step here
    w.tick(60)
    assert "joni" not in w.told(nid) and rings(w, nid, "tamar") == 1


def test_an_alert_goes_on_with_the_steps_it_began_with(w):  # noqa: F811
    w.subscribe("shay", "tamar")
    w.crew("shay")
    nid = door(w)
    put(w, steps=[step(0, "shift"), step(30, "backup"), step(40, "managers")])
    w.tick(5)
    assert w.told(nid) == {"shay", "tamar"}


def test_a_step_that_reaches_nobody_goes_straight_to_the_next(w):  # noqa: F811
    w.subscribe("shay", "joni")  # the chosen person has no channel
    w.crew("shay")
    put(w, steps=[step(0, "shift"), step(4, "users", w.ids["omer"]), step(30, "managers")])
    nid = door(w)
    w.tick(4)
    assert w.told(nid) == {"shay", "joni"}


def test_switched_off_only_the_first_who_can_be_reached_are_told(w):  # noqa: F811
    w.subscribe("shay", "tamar", "joni")
    t = w.crew("shay")
    put(w, escalate=False)
    nid = door(w)
    w.tick(30)
    assert w.told(nid) == {"shay"} and w.alert(nid)["next_step"] is None
    assert [s["off"] for s in w.ok("GET", PATH)["now"][0]["steps"]] == [False, True, True]
    w.run("DELETE FROM push_subscriptions WHERE user_id = ?", w.ids["shay"])
    with w.db.connection() as conn:
        from smplwise.services import notify

        other = notify.emit_full(conn, notify.Signal("door.relock_unconfirmed", "door", "second", params={"name": "דלת"})).id
    w.flush()
    assert w.told(other) == {"tamar"} and t  # an alert is never left without a recipient
    w.tick(30)
    assert w.told(other) == {"tamar"}


def test_the_time_of_a_team_keeps_the_proportion_of_the_third_step(w):  # noqa: F811
    w.subscribe("shay", "tamar", "joni")
    t = w.crew("shay")
    w.run("UPDATE shift_teams SET take_minutes = 2 WHERE id = ?", t)
    assert [s["after"] for s in w.ok("GET", PATH)["now"][0]["steps"]] == [0, 2, 4]
    nid = door(w)
    w.tick(2)
    assert w.told(nid) == {"shay", "tamar"}
    w.tick(2)
    assert w.told(nid) == {"shay", "tamar", "joni"}


# ---------------------------------------------------------------- "this is how it comes out now"

def test_now_says_by_name_what_really_happens(w):  # noqa: F811
    """The answer and an alert that begins at the same moment agree, also when steps are skipped."""
    w.subscribe("shay", "tamar", "joni")
    w.crew("shay", name="אבטחה")
    w.crew("noa", name="ניקיון", backup="tamar", kinds=("leaks",))
    w.crew("yael", name="אחזקה", backup=None, kinds=("elevators",))
    s = w.ok("GET", PATH)
    a, b, c = s["now"]
    assert s["at"] == "2026-12-29T12:05:00Z" and [x["team"]["name"] for x in s["now"]] == ["אבטחה", "ניקיון", "אחזקה"]
    assert [(x[0], x[1], x[3]) for x in seen(a)] == [("shift", 0, False), ("backup", 5, False), ("managers", 10, False)]
    assert [p["user_id"] for p in a["steps"][0]["people"]] == [w.ids["shay"]] and a["steps"][1]["at"] == "2026-12-29T12:10:00Z"
    assert [(x[1], x[3]) for x in seen(b)] == [(0, True), (0, False), (10, False)] and not b["everyone"]
    assert [(x[1], x[3]) for x in seen(c)] == [(0, True), (0, True), (10, False)] and c["everyone"]
    draft = w.ok("POST", f"{PATH}/now", json={"steps": [step(0, "shift"), step(7, "users", w.ids["joni"]), step(9, "backup")]})["now"][0]
    assert [(x[0], x[1]) for x in seen(draft)] == [("shift", 0), ("users", 7), ("backup", 9)]
    assert w.ok("GET", PATH)["steps"] == DEFAULT  # nothing was saved


# ---------------------------------------------------------------- people change in the middle

def test_a_holder_who_was_replaced_in_the_middle_gives_it_back(w):  # noqa: F811
    """They stay in the team; the one who came instead hears of it and can take it."""
    w.subscribe("shay", "noa", "tamar")
    t = w.crew("shay")
    w.join(t, "noa")
    nid = door(w)
    w.take(nid, "shay")
    w.tick(1)
    w.put_slot(t, ["noa"], day="2026-12-29", part="day")
    w.tick(0.2)
    a = w.alert(nid, "noa")
    assert a["state"] == "waiting" and a["can_take"] and rings(w, nid, "noa") == 1
    assert w.audit("shift.alert.release")[-1]["details"]["reason"] == "holder_left"
    w.take(nid, "noa")
    w.tick(1)
    assert w.alert(nid, "noa")["taken_by"]["user_id"] == w.ids["noa"]


@pytest.mark.parametrize("who", ["tamar", "joni"])
def test_the_backup_and_a_manager_hold_it_without_a_shift(w, who):  # noqa: F811
    w.subscribe("shay", "tamar", "joni")
    w.crew("shay")
    nid = door(w)
    w.tick(5)
    w.tick(5)
    w.take(nid, who)
    w.tick(30)
    assert w.alert(nid, who)["taken_by"]["user_id"] == w.ids[who]


def test_who_took_it_at_the_end_of_their_shift_keeps_it(w):  # noqa: F811
    w.subscribe("shay", "noa", "tamar")
    first, _second = two_shifts(w, backup="tamar")
    nid = door(w)
    w.at += dt.timedelta(minutes=56)  # 15:01, no tick between
    w.take(nid, first)
    w.tick(0.2)
    assert w.alert(nid, first)["taken_by"]["user_id"] == w.ids[first] and w.audit("shift.alert.release") == []


def test_an_alert_nobody_took_rings_once_at_the_next_shift(w):  # noqa: F811
    w.subscribe("shay", "noa", "tamar", "joni")
    first, second = two_shifts(w, backup="tamar")
    w.at = dt.datetime(2026, 12, 29, 12, 40, tzinfo=dt.timezone.utc)  # 14:40: every step is done before the shift changes
    nid = door(w)
    w.tick(5)
    w.tick(5)
    assert w.told(nid) == {first, "tamar", "joni"} and rings(w, nid, second) == 0
    w.tick(11)  # 15:01
    w.tick(1)
    w.tick(30)
    assert rings(w, nid, second) == 1 and rings(w, nid, first) == 1 and w.alert(nid, second)["can_take"]


def test_an_absence_written_after_midnight_says_that_the_night_goes_on(w):  # noqa: F811
    w.subscribe("shay")
    night = [{"key": "night", "name": "", "start": "23:00", "end": "07:00", "need": 1}]
    t = w.team(order=("shay",), parts=night, backup="tamar")["id"]
    w.at = dt.datetime(2026, 12, 29, 23, 30, tzinfo=dt.timezone.utc)  # 01:30 of the 30th
    body = {"user_id": w.ids["shay"], "from_day": "2026-12-30", "to_day": "2026-12-30", "reason": "sick"}
    preview = w.ok("POST", "/shift/absences", json={**body, "dry_run": True})
    assert preview["running"] == [{"slot": {"team_id": t, "day": "2026-12-29", "part": "night"}, "to": "2026-12-30T05:00:00Z", "alone": True}] and preview["tells"]
    body["replacements"] = [{**{k: s[k] for k in ("team_id", "day", "part", "version")}, "user_id": None} for s in preview["slots"]]
    w.refused("POST", "/shift/absences", None, 422, json={**body, "from_day": "2026-12-31", "to_day": "2026-12-31", "replacements": [], "from_running": True})
    on = lambda: w.who(w.ok("GET", "/shift/now")["teams"][0]["slot"])  # noqa: E731
    saved = w.ok("POST", "/shift/absences", status=201, json={**body, "from_running": True})
    assert saved["running"] == [] and on() == [] and saved["told"] == 1


def test_an_absence_leaves_the_running_night_when_nobody_says_otherwise(w):  # noqa: F811
    night = [{"key": "night", "name": "", "start": "23:00", "end": "07:00", "need": 1}]
    w.team(order=("shay",), parts=night, backup="tamar")
    w.at = dt.datetime(2026, 12, 29, 23, 30, tzinfo=dt.timezone.utc)
    body = {"user_id": w.ids["shay"], "from_day": "2026-12-30", "to_day": "2026-12-30", "reason": "sick"}
    slots = w.ok("POST", "/shift/absences", json={**body, "dry_run": True})["slots"]
    body["replacements"] = [{**{k: s[k] for k in ("team_id", "day", "part", "version")}, "user_id": None} for s in slots]
    assert len(w.ok("POST", "/shift/absences", status=201, json=body)["running"]) == 1
    assert w.who(w.ok("GET", "/shift/now")["teams"][0]["slot"]) == ["shay"]


def test_how_many_people_were_told(w):  # noqa: F811
    t = w.ok("POST", "/shift/teams", status=201, json={"name": "אבטחה", "place": {"type": "installation", "id": "*"}, "kinds": ["doors"], "manager_user_id": w.ids["lior"],
                                                     "backup_user_id": None, "take_minutes": None, "pattern": w.pattern(("shay", "noa"), EIGHT)})
    assert t["told"] == 2 and w.ok("GET", f"/shift/teams/{t['id']}")["told"] == 0
    more = w.ok("POST", f"/shift/teams/{t['id']}/members", json={"revision": t["revision"], "user_ids": [w.ids["yael"]], "in_order": False})
    assert more["told"] == 1
    w.set(tell_changes=False)
    assert w.ok("PUT", f"/shift/teams/{t['id']}/pattern", json={"revision": more["revision"], "pattern": {**w.pattern(("noa", "shay"), EIGHT), "from_day": "2027-01-01"}})["told"] == 0
