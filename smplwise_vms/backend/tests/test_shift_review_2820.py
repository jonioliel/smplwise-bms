"""SHIFT-ALERT-2820: the findings of the security review of the shift area, one test or more for each (docs/changes/SHIFT-AREA-2820.md, sections 7, 8 and 11).

The push service is a fake and nothing leaves the machine."""
from __future__ import annotations

import datetime as dt

import pytest
from notify_world import fake_push  # noqa: F401 - the fixture
from test_shift_alerts_2820 import Alerts, w  # noqa: F401 - the fixture

from smplwise.services.shifts import alerts

LATE = dt.datetime(2026, 12, 29, 22, 5, tzinfo=dt.timezone.utc)  # 00:05: the quiet hours of the default settings
EIGHT = [{"key": "morning", "name": "", "start": "07:00", "end": "15:00", "need": 1}, {"key": "evening", "name": "", "start": "15:00", "end": "23:00", "need": 1}]


def rings(w: Alerts, nid: str, user: str) -> int:  # noqa: F811
    return len(w.rows("SELECT 1 FROM notification_deliveries WHERE notification_id = ? AND user_id = ? AND channel = 'webpush' AND status != 'skipped'", nid, w.ids[user]))


def door(w: Alerts, severity: str | None = None) -> str:  # noqa: F811
    nid = w.emit(severity=severity) if severity else w.emit()
    w.flush()
    return nid


def give(w: Alerts, nid: str, to: str, by: str = "shay") -> dict:  # noqa: F811
    a = w.ok("POST", f"/shift/alerts/{nid}/pass", by, json={"to_user_id": w.ids[to]})
    w.flush()
    return a


# ---------------------------------------------------------------- 1: passed to a person who does not hear it

def test_whoever_it_is_passed_to_is_woken_at_night_too(w):  # noqa: F811
    w.subscribe("shay", "tamar")
    w.crew("shay")
    w.at = LATE
    nid = door(w)
    w.take(nid, "shay")
    a = give(w, nid, "tamar")
    assert rings(w, nid, "tamar") == 1 and a["open_by"] is not None
    assert w.take(nid, "tamar")["outcome"] == "already_mine"
    assert w.alert(nid, "tamar")["open_by"] is None
    w.tick(60)
    assert w.alert(nid)["state"] == "taken" and rings(w, nid, "shay") == 1


def test_a_person_whom_nothing_reaches_is_not_offered_and_not_accepted(w):  # noqa: F811
    w.subscribe("shay")
    w.crew("shay")
    nid = door(w)
    assert w.take(nid, "shay")["alert"]["pass_to"] == []
    w.refused("POST", f"/shift/alerts/{nid}/pass", "shay", 422, json={"to_user_id": w.ids["tamar"]})


@pytest.mark.parametrize("how", ["not_opened", "failed"])
def test_who_did_not_open_it_loses_it_and_the_steps_begin_again(w, how):  # noqa: F811
    w.subscribe("shay", "tamar", "joni")
    w.crew("shay")
    nid = door(w)
    w.take(nid, "shay")
    give(w, nid, "tamar")
    if how == "failed":
        w.run("UPDATE notification_deliveries SET status = 'gone' WHERE notification_id = ? AND user_id = ?", nid, w.ids["tamar"])
        w.tick(0.2)
    else:
        w.tick(4)
        assert w.alert(nid)["state"] == "taken"
        w.tick(1)
    assert w.alert(nid)["state"] == "waiting" and rings(w, nid, "shay") == 2
    w.tick(5)
    w.tick(5)
    assert "joni" in w.told(nid)  # and on to the managers, as from the beginning
    assert [r["details"]["reason"] for r in w.audit("shift.alert.release")] == ["not_opened"]


def test_opening_it_in_the_inbox_is_enough(w):  # noqa: F811
    w.subscribe("shay", "tamar")
    w.crew("shay")
    nid = door(w)
    w.take(nid, "shay")
    give(w, nid, "tamar")
    w.run("UPDATE notification_recipients SET read_at = '2026-12-29T12:06:00Z' WHERE notification_id = ? AND user_id = ?", nid, w.ids["tamar"])
    w.tick(30)
    assert w.alert(nid)["taken_by"]["user_id"] == w.ids["tamar"] and w.alert(nid)["open_by"] is None


# ---------------------------------------------------------------- 2: the severity rose while somebody held it

def test_a_held_alert_that_rises_rings_at_the_holder_and_the_shift(w):  # noqa: F811
    w.set(alerts={"severities": "alert"})
    w.subscribe("shay", "noa", "dana")
    w.crew("shay", "noa")
    nid = door(w, "alert")
    w.take(nid, "shay")
    assert door(w, "critical") == nid
    assert (rings(w, nid, "shay"), rings(w, nid, "noa")) == (2, 2) and "dana" not in w.told(nid)
    assert w.alert(nid)["taken_by"]["user_id"] == w.ids["shay"]


@pytest.mark.parametrize("why", ["disabled", "done"])
def test_a_rise_that_nobody_holds_any_more_begins_again(w, why):  # noqa: F811
    w.set(alerts={"severities": "alert"})
    w.subscribe("shay", "noa")
    w.crew("shay", "noa")
    nid = door(w, "alert")
    w.take(nid, "shay")
    if why == "disabled":
        w.run("UPDATE users SET active = 0 WHERE id = ?", w.ids["shay"])
    else:
        w.ok("POST", f"/shift/alerts/{nid}/done", "shay")
    if w.rows("SELECT 1 FROM notifications WHERE id = ? AND state = 'resolved'", nid):
        pytest.skip("a source that never ends opens a new alert instead")
    assert door(w, "critical") == nid
    assert w.alert(nid, "noa")["state"] == "waiting" and rings(w, nid, "noa") == 2


# ---------------------------------------------------------------- 3: who may stop the steps

def test_an_acknowledge_of_somebody_who_was_not_woken_stops_nothing(w):  # noqa: F811
    w.subscribe("shay", "tamar", "joni")
    w.crew("shay")
    nid = door(w)
    assert w.call("POST", f"/notifications/{nid}/ack", "dana").status_code == 200
    assert w.alert(nid)["state"] == "waiting"
    assert w.rows("SELECT read_at FROM notification_recipients WHERE notification_id = ? AND user_id = ?", nid, w.ids["dana"])[0]["read_at"]
    w.tick(5)
    w.tick(5)
    assert {"tamar", "joni"} <= w.told(nid)


def test_an_alert_manager_and_whoever_was_woken_may_stop_them(w):  # noqa: F811
    w.set(alerts={"ring_everyone": ["door.relock_unconfirmed"]})
    w.subscribe("shay", "dana")
    w.crew("shay")
    nid = door(w)
    assert w.call("POST", f"/notifications/{nid}/ack", "dana").status_code == 200  # the mark: they were woken
    assert w.alert(nid)["taken_by"]["user_id"] == w.ids["dana"]
    w.set(alerts={"ring_everyone": []})
    two = w.emit(subject="other")
    w.flush()
    assert w.call("POST", f"/notifications/{two}/ack").status_code == 200  # joni manages the alerts
    assert w.alert(two)["state"] == "taken"


# ---------------------------------------------------------------- 4: a holder who is not there any more

def test_a_disabled_holder_gives_it_back(w):  # noqa: F811
    w.subscribe("shay", "noa")
    w.crew("shay", "noa")
    nid = door(w)
    w.take(nid, "shay")
    w.run("UPDATE users SET active = 0 WHERE id = ?", w.ids["shay"])
    w.tick(0.2)
    assert w.alert(nid, "noa")["state"] == "waiting" and rings(w, nid, "noa") == 2


def test_the_next_shift_hears_of_what_was_left_and_takes_it_over(w):  # noqa: F811
    w.subscribe("shay", "noa", "tamar")
    w.team(order=("shay", "noa"), parts=EIGHT, backup="tamar")
    first, second = ("shay", "noa") if w.ok("GET", "/shift/now")["teams"][0]["slot"]["people"][0]["user_id"] == w.ids["shay"] else ("noa", "shay")
    nid = door(w)
    w.take(nid, first)
    w.tick(54)
    assert rings(w, nid, second) == 0
    w.tick(2)  # 15:01
    w.tick(1)
    assert rings(w, nid, second) == 1 and rings(w, nid, "tamar") == 0
    a = w.alert(nid, second)
    assert a["state"] == "taken" and a["taken_by"]["user_id"] == w.ids[first] and a["can_take"]
    assert w.take(nid, second)["outcome"] == "taken"
    assert w.alert(nid, second)["taken_by"]["user_id"] == w.ids[second] and w.take(nid, first)["outcome"] == "taken_by_other"
    assert w.audit("shift.alert.take_over")[0]["details"]["from_user_id"] == w.ids[first]


def test_an_empty_next_shift_leaves_it_to_the_backup(w):  # noqa: F811
    w.subscribe("shay", "tamar")
    w.team(order=("shay",), parts=EIGHT[:1], backup="tamar")
    nid = door(w)
    w.take(nid, "shay")
    w.tick(57)
    w.tick(1)
    w.tick(1)
    assert rings(w, nid, "tamar") == 1


def test_a_backup_who_holds_it_is_not_a_shift_that_ended(w):  # noqa: F811
    w.subscribe("shay", "tamar")
    w.crew("shay")
    nid = door(w)
    w.tick(5)
    w.take(nid, "tamar")
    w.tick(1)
    assert rings(w, nid, "shay") == 1 and not w.alert(nid)["can_take"]
    assert w.take(nid, "shay")["outcome"] == "taken_by_other"


# ---------------------------------------------------------------- 5: a step that fails again and again

def test_a_step_that_keeps_failing_gives_the_alert_back_to_the_ordinary_way(w, monkeypatch):  # noqa: F811
    w.subscribe("shay", "dana", "joni")
    w.crew("shay")
    nid = door(w)
    monkeypatch.setattr(alerts, "_advance", lambda *a, **k: 1 / 0)
    for _ in range(4):
        w.tick(0.2)
    assert {"dana", "joni"} <= w.told(nid) and rings(w, nid, "shay") == 1
    assert w.rows("SELECT escalation_step FROM notifications WHERE id = ?", nid)[0]["escalation_step"] == 1


def test_a_broken_rule_never_stops_a_sending(w, monkeypatch):  # noqa: F811
    w.subscribe("shay", "dana")
    w.crew("shay")
    nid = w.emit()
    monkeypatch.setattr(alerts, "_route", lambda *a, **k: 1 / 0)
    w.flush()
    assert {"shay", "dana"} <= w.told(nid)


# ---------------------------------------------------------------- 6: overlapping hours

def test_everybody_who_works_now_is_on_the_shift(w):  # noqa: F811
    parts = [{**EIGHT[0]}, {**EIGHT[1], "start": "13:00", "end": "21:00"}]
    w.subscribe("shay", "noa")
    w.team(order=("shay", "noa"), parts=parts, backup="tamar")
    nid = door(w)
    assert w.told(nid) == {"shay", "noa"}
    now = w.ok("GET", "/shift/now", "shay")
    assert now["mine"]["role"] == "shift" and len(now["teams"][0]["also"]) == 1
    for u in ("shay", "noa"):
        w.ok("POST", "/shift/events", u, status=201, json={"title": "סיור"})


def test_an_empty_part_beside_a_full_one_does_not_wake_the_backup(w):  # noqa: F811
    w.subscribe("shay", "tamar")
    w.team(order=("shay",), parts=[{**EIGHT[0]}, {**EIGHT[1], "start": "13:00", "end": "21:00"}], backup="tamar")
    day = w.ok("GET", "/shift/now")["teams"][0]
    full = [s for s in (day["slot"], *day["also"]) if s["people"]]
    assert len(full) == 1 and w.told(door(w)) == {"shay"}


# ---------------------------------------------------------------- 7: a longer wait

def test_a_team_manager_does_not_make_the_alert_wait_longer_than_the_installation(w):  # noqa: F811
    w.run("DELETE FROM bindings WHERE subject_id = ?", w.ids["lior"])
    t = w.crew("shay", manager="lior")
    rev = w.ok("GET", f"/shift/teams/{t}")["revision"]
    w.refused("PUT", f"/shift/teams/{t}", "lior", 403, json={"revision": rev, "take_minutes": 60})
    a = w.ok("PUT", f"/shift/teams/{t}", "lior", json={"revision": rev, "take_minutes": 3, "backup_user_id": w.ids["dana"]})
    w.ok("PUT", f"/shift/teams/{t}", json={"revision": a["revision"], "take_minutes": 60})
    assert [(r["details"]["before"], r["details"]["after"]) for r in w.audit("shift.team.update")] == [
        ({"backup_user_id": w.ids["tamar"], "take_minutes": None}, {"backup_user_id": w.ids["dana"], "take_minutes": 3}), ({"take_minutes": 3}, {"take_minutes": 60})]


# ---------------------------------------------------------------- 8 and 9: what was sent decides

def test_a_mark_that_came_later_does_not_count_as_a_ring(w):  # noqa: F811
    w.subscribe("shay", "dana")
    w.crew("shay")
    nid = door(w)
    w.set(alerts={"ring_everyone": ["door.relock_unconfirmed"]})
    w.run("UPDATE notification_deliveries SET status = 'failed' WHERE notification_id = ?", nid)
    w.tick(0.2)
    w.tick(0.2)
    assert rings(w, nid, "dana") == 1


def test_after_a_long_stop_the_shift_is_told_at_the_next_step(w):  # noqa: F811
    w.subscribe("shay", "tamar", "joni")
    w.crew("shay")
    nid = w.emit()
    w.run("UPDATE notify_outbox SET created_at = '2026-12-29T10:00:00Z' WHERE notification_id = ?", nid)
    w.flush()
    assert w.told(nid) == set() and w.alert(nid)["people"][0]["status"] == "not_reached"
    w.tick(5)
    assert "shay" in w.told(nid)


# ---------------------------------------------------------------- 10: a phone number

def test_adding_a_stranger_opens_no_number_and_they_are_told(w):  # noqa: F811
    w.numbers()
    t = w.crew("shay", manager="lior")
    w.join(t, "omer")
    assert [r["subject_id"] for r in w.rows("SELECT subject_id FROM notifications WHERE source = 'shift.team_joined'")] == [w.ids["omer"]]
    w.run("DELETE FROM bindings WHERE subject_id = ?", w.ids["lior"])
    w.refused("POST", f"/shift/people/{w.ids['omer']}/call", "lior", 403)
    w.refused("POST", f"/shift/people/{w.ids['shay']}/call", "lior", 409, "no_address")  # in the plan: allowed, and has no number
    w.refused("POST", f"/shift/people/{w.ids['omer']}/call", None, 409, "no_address")  # administers the teams


# ---------------------------------------------------------------- 11 and 12: what is written down

def test_a_closed_event_changes_only_when_it_is_open_again(w):  # noqa: F811
    t = w.crew("shay", "noa", manager="lior")
    e = w.ok("POST", "/shift/events", "noa", status=201, json={"title": "דלת", "team_id": t, "handler_user_id": w.ids["noa"]})
    e = w.ok("PUT", f"/shift/events/{e['id']}", "noa", json={"revision": e["revision"], "state": "done"})
    path = f"/shift/events/{e['id']}"
    assert not w.ok("GET", path, "shay")["can_edit"] and e["updated_by"] is None
    w.refused("PUT", path, "shay", 409, "shift_event_closed", json={"revision": e["revision"], "title": "אחר"})
    e = w.ok("PUT", path, "shay", json={"revision": e["revision"], "state": "open"})
    e = w.ok("PUT", path, "shay", json={"revision": e["revision"], "handler_user_id": w.ids["shay"]})
    assert e["updated_by"]["user_id"] == w.ids["shay"] and e["created_by"]["user_id"] == w.ids["noa"]
    d = w.audit("shift.event.update")[-1]["details"]
    assert (d["handler_before"], d["handler_after"]) == (w.ids["noa"], w.ids["shay"])
    e = w.ok("PUT", path, "shay", json={"revision": e["revision"], "state": "done"})
    assert w.ok("PUT", path, "lior", json={"revision": e["revision"], "title": "תיקון"})["updated_by"]["user_id"] == w.ids["lior"]


def test_the_log_says_what_changed_in_the_settings(w):  # noqa: F811
    w.set(alerts={"ring_everyone": ["sensor.smoke", "sensor.gas"]})
    w.set(alerts={"ring_everyone": ["sensor.gas"], "take_minutes": 7})
    a, b = [r["details"] for r in w.audit("shift.settings.update")]
    assert a["ring_added"] == ["sensor.gas", "sensor.smoke"] and a["ring_removed"] == []
    assert b["ring_removed"] == ["sensor.smoke"] and b["before"] == {"alerts.take_minutes": 5} and b["after"] == {"alerts.take_minutes": 7}


def test_a_swap_that_a_manager_asks_for_a_worker_is_told_and_written(w):  # noqa: F811
    t = w.team(manager="lior")
    s = w.slot(t["id"], "2026-12-31", "evening")["slot"]
    giver = w.who(s)[0]
    taker = next(u for u in ("shay", "noa", "yael") if u != giver)
    x = w.ok("POST", "/shift/swaps", "lior", status=201, json={"team_id": t["id"], "day": "2026-12-31", "part": "evening", "from_user_id": w.ids[giver], "to_user_id": w.ids[taker]})
    assert x["asked_by"]["user_id"] == w.ids["lior"]
    assert [r["subject_id"] for r in w.rows("SELECT subject_id FROM notifications WHERE source = 'shift.swap_for_you'")] == [w.ids[giver]]
    d = w.audit("shift.swap.request")[0]["details"]
    assert (d["from_user_id"], d["to_user_id"]) == (w.ids[giver], w.ids[taker])
