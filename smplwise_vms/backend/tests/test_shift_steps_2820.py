"""SHIFT-ALERT-2820: the steps of an alert as they are set, who they reach now, and the people who change in the middle of a shift."""
from __future__ import annotations

import datetime as dt

import pytest
from conftest import bind
from notify_world import fake_push  # noqa: F401 - the fixture
from test_shift_alerts_2820 import Alerts, w  # noqa: F401 - the fixture
from test_shift_review_2820 import EIGHT, door, phones, rings, two_shifts  # noqa: F401 - `phones` is a fixture

from smplwise.services import notify, notify_settings
from smplwise.services.shifts import alerts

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


@pytest.mark.parametrize("second, third, take, out", [
    (5, 10, None, [("shift", 0), ("backup", 5), ("managers", 10)]),
    (5, 10, 2, [("shift", 0), ("backup", 2), ("managers", 4)]),  # shorter: the same proportion
    (5, 6, 1, [("shift", 0), ("backup", 1), ("managers", 2)]),
    (2, 20, 10, [("shift", 0), ("backup", 10), ("managers", 20)]),  # longer: the third step keeps its own time
    (1, 30, 5, [("shift", 0), ("backup", 5), ("managers", 30)]),
    (1, 120, 60, [("shift", 0), ("backup", 60), ("managers", 120)]),
    (2, 20, 20, [("shift", 0), ("backup", 20), ("managers", 20)]),
    (2, 20, 30, [("shift", 0), ("managers", 20), ("backup", 30)]),  # longer than the third too: the third comes first
])
def test_a_long_time_of_a_team_never_puts_the_third_step_off(second, third, take, out):
    st = {"alerts": {"escalate": True, "steps": [step(0, "shift"), step(second, "backup"), step(third, "managers")]}}
    assert [(s["to"], s["after"]) for s in alerts.plan_of(st, take)["steps"]] == out
    st["alerts"]["escalate"] = False  # only the first who can be reached: the backup stays before the managers
    assert [s["to"] for s in alerts.plan_of(st, take)["steps"]] == ["shift", "backup", "managers"]


def test_the_managers_come_before_the_backup_of_a_team_with_a_very_long_time(w):  # noqa: F811
    w.subscribe("shay", "tamar", "joni")
    t = w.crew("shay")
    put(w, steps=[step(0, "shift"), step(2, "backup"), step(20, "managers")])
    w.run("UPDATE shift_teams SET take_minutes = 30 WHERE id = ?", t)
    assert [x[:2] for x in seen(w.ok("GET", PATH)["now"][0])] == [("shift", 0), ("managers", 20), ("backup", 30)]
    nid = door(w)
    w.tick(19)
    assert w.told(nid) == {"shay"} and w.alert(nid)["next_step"]["step"] == "managers"
    w.tick(1)
    assert w.told(nid) == {"shay", "joni"} and w.alert(nid)["backup_told_at"] is None and rings(w, nid, "joni") == 1
    w.tick(5)
    assert rings(w, nid, "joni") == 2  # the reminder of the installation (two steps, five minutes) is theirs also before the backup
    w.tick(4)
    assert w.told(nid) == {"shay", "joni"}
    w.tick(1)
    assert w.told(nid) == {"shay", "joni", "tamar"} and w.alert(nid)["backup_told_at"]
    w.tick(30)
    assert rings(w, nid, "joni") == 2 and rings(w, nid, "tamar") == 1


@pytest.mark.parametrize("how", ["nobody", "failed"])
def test_with_nobody_on_the_shift_the_backup_of_such_a_team_is_called_with_the_managers(w, how):  # noqa: F811
    w.subscribe("tamar", "joni", "dana")
    t = w.crew("shay")
    put(w, steps=[step(0, "shift"), step(2, "backup"), step(20, "managers")])
    w.run("UPDATE shift_teams SET take_minutes = 30 WHERE id = ?", t)
    if how == "failed":
        w.subscribe("shay")
    else:
        now = w.ok("GET", PATH)["now"][0]
        assert [x[:2] for x in seen(now)] == [("shift", 0), ("managers", 0), ("backup", 0)] and not now["everyone"]
    nid = w.emit()
    if how == "failed":
        w.flush()
        w.run("UPDATE notification_deliveries SET status = 'failed' WHERE notification_id = ? AND status != 'skipped'", nid)
        w.tick(0.2)
    w.flush()
    assert {"tamar", "joni"} <= w.told(nid) and "dana" not in w.told(nid) and w.alert(nid)["next_step"] is None
    w.tick(5)
    assert rings(w, nid, "joni") == 2 and rings(w, nid, "tamar") == 1


def long_team(w: Alerts) -> str:  # noqa: F811
    t = w.crew("shay")
    put(w, steps=[step(0, "shift"), step(2, "backup"), step(20, "managers")])
    w.run("UPDATE shift_teams SET take_minutes = 30 WHERE id = ?", t)
    return t


def test_such_a_team_whose_backup_alone_can_be_reached_does_not_wake_everybody(w):  # noqa: F811
    w.subscribe("tamar", "dana")
    long_team(w)
    assert w.ok("GET", PATH)["now"][0]["everyone"] is False
    assert w.told(door(w)) == {"tamar"}


def test_such_a_team_with_the_later_steps_off_calls_the_backup_alone(w):  # noqa: F811
    w.subscribe("tamar", "joni")
    long_team(w)
    put(w, escalate=False)
    nid = door(w)
    w.tick(30)
    assert w.told(nid) == {"tamar"}


def test_the_area_switched_off_in_the_middle_leaves_the_managers_their_call(w):  # noqa: F811
    w.subscribe("shay", "tamar", "joni")
    long_team(w)
    with w.db.connection() as conn:  # the managers are called once, not twice
        notify_settings.update(conn, {"escalation": {"steps": 1}}, "test")
    nid = door(w)
    w.tick(1)
    w.set(enabled=False)
    w.tick(0.2)
    was = rings(w, nid, "joni")  # as without a team, everybody who is woken today hears of it now
    w.tick(6)
    assert rings(w, nid, "joni") == was + 1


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


def test_a_warning_whose_holder_went_home_and_that_becomes_critical_says_who_had_it(w):  # noqa: F811
    """ALERTS-REACH-2820: the shift opens it again, not `notify._fold`; the timeline says it all the same."""
    w.set(alerts={"severities": "alert"})
    w.subscribe("shay", "noa", "tamar")
    first, second = two_shifts(w, backup="tamar")
    nid = door(w, "alert")
    w.take(nid, first)
    w.at += dt.timedelta(minutes=56)  # 15:01, no tick between
    assert door(w, "critical") == nid
    assert w.alert(nid, second)["state"] == "waiting" and rings(w, nid, second) == 1
    marks = [r["by_user_id"] for r in w.rows("SELECT by_user_id FROM notification_events WHERE notification_id = ? AND kind = 'reopened'", nid)]
    assert marks == [w.ids[first]]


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


def many(w: Alerts, count: int, severity: str | None = None) -> list[str]:  # noqa: F811
    out = [w.emit(subject=f"gate-{i}", **({"severity": severity} if severity else {})) for i in range(count)]
    w.flush()
    return out


def summaries(w: Alerts, user: str, source: str = "shift.alerts_waiting") -> list[tuple[str, int]]:  # noqa: F811
    """(the text, how many times it rang) of the messages that speak of several alerts."""
    return [(n["title"] + ": " + n["body"], rings(w, n["id"], user)) for n in
            w.rows("SELECT n.id, n.title, n.body FROM notifications n JOIN notification_recipients r ON r.notification_id = n.id WHERE n.source = ? AND r.user_id = ?", source, w.ids[user])]


def before_the_change(w: Alerts, **kw) -> tuple[str, str]:  # noqa: F811
    w.subscribe("shay", "noa", "tamar", "joni")
    pair = two_shifts(w, backup="tamar", **kw)
    w.at = dt.datetime(2026, 12, 29, 12, 40, tzinfo=dt.timezone.utc)  # 14:40, the shift changes at 15:00
    return pair


def test_a_shift_that_comes_on_to_thirty_alerts_hears_three_and_one_message(w):  # noqa: F811
    first, second = before_the_change(w)
    ids = many(w, 30)
    w.tick(5)
    w.tick(5)
    w.tick(5)  # 14:55, the managers' own reminder: it comes with or without a change of the shift
    was = {u: sum(rings(w, i, u) for i in ids) for u in (first, "tamar", "joni")}
    assert was["joni"] == 60
    w.tick(6)  # 15:01
    assert sum(rings(w, i, second) for i in ids) == 3
    assert [rings(w, i, second) for i in ids[:3]] == [1, 1, 1]  # those that wait longest
    assert [r for _b, r in summaries(w, second)] == [1] and summaries(w, second)[0][0].startswith("30 התראות פתוחות מהמשמרת הקודמת: 30 מהן קריטיות")
    assert {next(p["status"] for p in w.alert(i, second)["people"] if p["user_id"] == w.ids[second]) for i in ids} == {"sent"}  # the one message counts for each
    w.tick(1)
    w.tick(30)
    assert sum(rings(w, i, second) for i in ids) == 3 and len(summaries(w, second)) == 1
    assert {u: sum(rings(w, i, u) for i in ids) for u in was} == was and not summaries(w, "tamar")  # nobody else is woken again
    assert all(w.alert(i, second)["can_take"] for i in ids)
    assert not w.rows("SELECT 1 FROM shift_alert_people WHERE via = 'gather'")


def smoke(w: Alerts, floor: str, name: str) -> str:  # noqa: F811
    nid = w.emit("sensor.smoke", "door", name, origin={"floor_id": floor})
    w.flush()
    return nid


def test_a_safety_alert_rings_by_itself_beside_the_three(w):  # noqa: F811
    t = w.tree()
    _first, second = before_the_change(w, kinds=("doors", "smoke_gas"))
    old = smoke(w, t["floor2"], "s0")
    w.tick(1)
    doors = many(w, 5)
    more = [smoke(w, t["floor3"], f"s{i}") for i in (1, 2)]
    w.tick(20)
    assert [rings(w, i, second) for i in [old, *more]] == [1, 1, 1] and [rings(w, i, second) for i in doors] == [1, 1, 1, 0, 0]
    assert summaries(w, second)[0][0].startswith("8 התראות פתוחות") and summaries(w, second, "shift.safety_waiting") == []


def test_many_safety_alerts_of_one_kind_in_one_building_are_one_message_with_the_place(w):  # noqa: F811
    t = w.tree()
    other = w.ok("POST", f"/sites/{t['site']}/buildings", status=201, json={"name": "מבנה ב"})["id"]
    f = w.ok("POST", f"/buildings/{other}/floors", status=201, json={"name": "קומה 1", "level": 1})["id"]
    _first, second = before_the_change(w, kinds=("doors", "smoke_gas"))
    here, there, door_ = [smoke(w, t["floor2"], f"a{i}") for i in range(4)], [smoke(w, f, f"b{i}") for i in range(2)], many(w, 1)
    w.tick(21)
    assert [rings(w, i, second) for i in here] == [0] * 4 and [rings(w, i, second) for i in there + door_] == [1] * 3
    (body, rang), = summaries(w, second, "shift.safety_waiting")
    assert rang == 1 and body.startswith("בטיחות: עשן, 4 התראות: 4 התראות פתוחות") and "מבנה א" in body and summaries(w, second) == []


def test_many_places_without_a_building_are_a_few_names(w):  # noqa: F811
    _first, second = before_the_change(w, kinds=("doors", "smoke_gas"))
    for i in range(5):
        w.emit("sensor.smoke", "door", f"s{i}", place=f"חדר {i}")
    w.flush()
    w.tick(21)
    assert "מקום: חדר 0, חדר 1, חדר 2 (+2)." in summaries(w, second, "shift.safety_waiting")[0][0]


def test_a_live_event_rings_by_itself(w):  # noqa: F811
    t = w.tree()
    _first, second = before_the_change(w, kinds=("doors", "break_in"))
    doors = many(w, 5)
    event = w.emit("incident.opened", "incident", "i1", origin={"floor_id": t["floor2"]})
    w.flush()
    w.tick(21)
    assert rings(w, event, second) == 1 and [rings(w, i, second) for i in doors] == [1, 1, 1, 0, 0]


@pytest.mark.parametrize("how", ["automatic", "by_hand", "alert_ended"])
def test_an_alert_and_the_live_event_it_opened_ring_once(w, how):  # noqa: F811
    t = w.tree()
    _first, second = before_the_change(w, kinds=("break_in",))
    with w.db.connection() as conn:
        by = {} if how != "by_hand" else {"opened_by_user_id": w.ids["dana"]}
        conn.execute("INSERT INTO incidents(id, status, source, source_ref, title, floor_id, opened_at, opened_by, opened_by_user_id, last_trigger_at) VALUES ('i1', 'open', ?, ?, 'פריצה בלובי', ?, ?, ?, ?, ?)",
                     ("manual" if by else "alarm", None if by else "alarm_control_panel.a", t["floor2"], "2026-12-29T12:40:00Z", "dana" if by else "system", by.get("opened_by_user_id"), "2026-12-29T12:40:00Z"))
        alarm = notify.emit_full(conn, notify.Signal("alarm.triggered", "door", "alarm_control_panel.a", params={"name": "לוח ראשי"}, place="לובי")).id
        event = notify.emit_full(conn, notify.Signal("incident.opened", "incident", "i1", params={"name": "פריצה בלובי"}, origin={"incident_id": "i1", "floor_id": t["floor2"]})).id
    w.flush()
    if how == "alert_ended":
        w.run("UPDATE notifications SET state = 'resolved' WHERE id = ?", alarm)
    w.tick(21)
    one = summaries(w, second, "shift.event_waiting")
    if how == "automatic":
        assert (rings(w, alarm, second), rings(w, event, second)) == (0, 0)
        assert one == [("אזעקה הופעלה, ונפתח אירוע חי: לוח ראשי. בעקבות ההתראה נפתח אירוע חי: פריצה בלובי. איש לא לקח אותם. הרשימה במסך המשמרת.", 1)]
        assert next(p["status"] for p in w.alert(event, second)["people"] if p["user_id"] == w.ids[second]) == "sent"
    else:
        assert (rings(w, alarm, second), rings(w, event, second)) == (int(how == "by_hand"), 1) and one == []


def test_the_rules_of_the_installation_stay_within_the_three_and_are_named(w):  # noqa: F811
    _first, second = before_the_change(w, kinds=("doors", "cameras"))
    names = ["כניסה אסורה", "שער פתוח", "חדר שרתים", "חניון ריק", "גג"]
    with w.db.connection() as conn:
        ids = [notify.emit_full(conn, notify.Signal("rule.alert", "door", f"r{i}", severity="critical", category="safety", dedupe_key=f"rule.alert:r{i}",
                                                    params={"name": x, "message": "זוהתה תנועה"}, origin={"rule_id": f"r{i}"})).id for i, x in enumerate([*names[:3], *names])]
    w.flush()
    w.tick(21)
    heard = [rings(w, i, second) for i in ids]
    assert heard == [1, 1, 1, 0, 0, 0, 0, 0]
    (body, rang), = summaries(w, second)
    assert rang == 1 and "8 מהן קריטיות. לפי הכללים: כניסה אסורה, שער פתוח, חדר שרתים (+2)." in body and "הרשימה במסך המשמרת" in body


def test_a_safety_alert_in_somebodys_care_is_in_the_message(w):  # noqa: F811
    t = w.tree()
    first, second = before_the_change(w, kinds=("doors", "smoke_gas"))
    ids = [smoke(w, t["floor2"], f"a{i}") for i in range(2)]
    for i in ids:
        w.take(i, first)
    w.tick(21)
    assert [rings(w, i, second) for i in ids] == [0, 0] and len(summaries(w, second)) == 1


def test_alerts_that_are_not_critical_are_one_message(w):  # noqa: F811
    put(w, severities="alert")
    _first, second = before_the_change(w)
    ids = many(w, 2, "alert")
    w.tick(21)
    assert [rings(w, i, second) for i in ids] == [0, 0] and [r for _b, r in summaries(w, second)] == [1]
    assert "0 מהן קריטיות" in summaries(w, second)[0][0]


def test_alerts_in_the_care_of_the_shift_that_ended_are_one_message_to_the_next(w):  # noqa: F811
    first, second = before_the_change(w)
    ids = many(w, 5)
    for i in ids:
        w.take(i, first)
    w.tick(21)
    w.tick(1)
    w.tick(10)
    assert [rings(w, i, second) for i in ids] == [0] * 5 and [r for _b, r in summaries(w, second)] == [1]
    assert not any({"tamar", "joni"} & w.told(i) for i in ids)  # the one message counts for each of them: nobody further is called


def test_when_the_message_is_switched_off_every_alert_rings(w):  # noqa: F811
    _first, second = before_the_change(w)
    w.run("UPDATE notify_policies SET enabled = 0 WHERE source = 'shift.alerts_waiting'")
    ids = many(w, 5)
    w.tick(21)
    assert [rings(w, i, second) for i in ids] == [1] * 5 and summaries(w, second) == []


def test_the_message_reaches_a_confirmed_whatsapp(w, phones):  # noqa: F811
    put(w, severities="alert")  # one message and nothing beside it: several to one phone are spaced by the account's own pace
    first, second = two_shifts(w, backup="tamar")
    w.subscribe(first, "tamar", "joni")
    w.at = dt.datetime(2026, 12, 29, 12, 40, tzinfo=dt.timezone.utc)
    phones.connect(second)
    many(w, 6, "alert")
    w.at += dt.timedelta(minutes=21)
    phones.tick()
    note = w.rows("SELECT id FROM notifications WHERE source = 'shift.alerts_waiting'")
    assert len(note) == 1
    assert [(r["status"], r["reason"]) for r in w.rows("SELECT status, reason FROM notification_deliveries WHERE notification_id = ? AND channel = 'whatsapp'", note[0]["id"])] == [("sent", None)]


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
    assert t["told"] == 2 and "told" not in w.ok("GET", f"/shift/teams/{t['id']}")
    more = w.ok("POST", f"/shift/teams/{t['id']}/members", json={"revision": t["revision"], "user_ids": [w.ids["yael"]], "in_order": False})
    assert more["told"] == 1
    w.set(tell_changes=False)
    assert w.ok("PUT", f"/shift/teams/{t['id']}/pattern", json={"revision": more["revision"], "pattern": {**w.pattern(("noa", "shay"), EIGHT), "from_day": "2027-01-01"}})["told"] == 0
