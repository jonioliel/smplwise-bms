"""ALERTS-REACH-2820: a danger or a serious fault must reach somebody, or say that it did not.

A dead safety detector and an alarm panel that dropped off; a critical notification nobody can be told of; an escalation to people who were disabled; the
disk of the server; a reminder that is really sent; and a notification that becomes critical after somebody put it aside."""
from __future__ import annotations

import pytest
from conftest import as_user
from notify_src_world import API, World, clock, fake_push, iso  # noqa: F401 - fixtures
from test_notify_sources import NO_BACKUP_ISSUE, healthy

from smplwise.services import health_report, notify, notify_channels, notify_sensors, notify_sources
from smplwise.services import notify_settings as nsettings


@pytest.fixture()
def w(settings, clock, monkeypatch) -> World:  # noqa: F811
    monkeypatch.setattr(notify_channels, "SENT_STALE_S", 10**9)  # the outbox item carries the test clock, the dispatch reads the real one
    monkeypatch.setattr(nsettings, "in_quiet_hours", lambda *a, **k: False)
    return World(settings, clock)


def _sent(fake_push, w: World, user: str) -> int:  # noqa: F811
    return len(fake_push.to(w.browsers[user]))


def _escalate(w: World) -> int:
    with w.db.connection() as conn:
        return notify.escalation_tick(conn, w.clock.now)


# ---------------------------------------------------------------- a detector that cannot warn

def test_a_safety_detector_that_cannot_be_reached_is_its_own_condition():
    c = notify_sensors.conditions
    for cls in ("moisture", "smoke", "gas", "carbon_monoxide"):
        assert [(x.source, x.active) for x in c("binary_sensor", cls, "unavailable")][1:] == [("sensor.offline", True)]
        assert c("binary_sensor", cls, "unknown")[1].keep, "an unknown state is neither a loss nor a return"
        assert not c("binary_sensor", cls, "off")[1].active
    assert c("alarm_control_panel", None, "unavailable")[1] == notify_sensors.Cond("alarm.offline", True)
    assert [x.source for x in c("binary_sensor", "motion", "unavailable")] == ["device.unavailable"], "any other device as before"


def test_a_dead_smoke_detector_is_pushed_and_told_again_until_it_is_back(w, clock, fake_push):  # noqa: F811
    w.subscribe("ops2")
    e = w.entity("binary_sensor.k_smoke", "smoke", state="unavailable", floor=w.ids["floor2"], name="גלאי עשן")
    clock.advance(minutes=14)
    w.scan()
    assert w.rows("sensor.offline") == []
    clock.advance(minutes=2)
    w.scan(ha_connected=False)
    assert w.rows("sensor.offline") == [], "without the platform every device looks lost"
    w.scan()
    n = w.one("sensor.offline")
    assert (n["severity"], n["category"], n["subject_kind"], n["subject_id"]) == ("alert", "safety", "entity", e)
    assert w.rows("device.unavailable") == [], "one notification for one fault"
    w.flush()
    assert _sent(fake_push, w, "ops2") == 1
    clock.advance(hours=11)
    w.scan()
    assert len(w.rows("sensor.offline")) == 1
    clock.advance(hours=2)
    w.scan()  # one that quiet hours held back is told by the next one: twelve hours later is outside a night
    assert len(w.rows("sensor.offline")) == 2 and len(w.rows("sensor.offline", "open")) == 1
    w.flush()
    assert _sent(fake_push, w, "ops2") == 2
    w.push(e, "unavailable", "unknown", "smoke")
    w.scan()
    assert len(w.rows("sensor.offline", "open")) == 1, "unknown is not back"
    w.push(e, "unknown", "off", "smoke")
    clock.advance(minutes=29)
    w.scan()
    assert len(w.rows("sensor.offline", "open")) == 1, "it is back when it has reported for half an hour"
    clock.advance(minutes=2)
    w.scan()
    assert w.rows("sensor.offline", "open") == [] and w.rows("sensor.offline")[-1]["resolution"] == "condition_ended"


def test_an_alarm_panel_that_dropped_off_is_told_and_a_disabled_one_is_not(w, clock):  # noqa: F811
    p = w.entity("alarm_control_panel.home", None, state="unavailable", floor=w.ids["floor2"], name="לוח אזעקה")
    off = w.entity("alarm_control_panel.old", None, state="unavailable", floor=w.ids["floor2"])
    with w.db.connection() as conn:
        conn.execute("UPDATE ha_entities SET disabled = 1 WHERE entity_id = ?", (off,))
    clock.advance(minutes=16)
    w.scan()
    n = w.one("alarm.offline")
    assert (n["severity"], n["category"], n["subject_kind"], n["subject_id"]) == ("alert", "safety", "alarm_panel", p)
    assert "joni" in w.recipients(n["id"])
    w.push(p, "unavailable", "disarmed")
    clock.advance(minutes=31)
    w.scan()
    assert w.one("alarm.offline")["resolution"] == "condition_ended"


@pytest.mark.parametrize("how", ["removed_at = '2026-10-01T09:00:00Z'", "disabled = 1"])
def test_a_panel_that_was_removed_or_disabled_is_not_back(w, clock, fake_push, how):  # noqa: F811
    w.subscribe("joni")
    p = w.entity("alarm_control_panel.home", None, state="unavailable", floor=w.ids["floor2"])
    clock.advance(minutes=16)
    w.scan()
    w.flush()
    with w.db.connection() as conn:
        conn.execute(f"UPDATE ha_entities SET {how} WHERE entity_id = ?", (p,))
    w.scan()
    w.flush()
    assert w.one("alarm.offline")["resolution"] == "superseded" and _sent(fake_push, w, "joni") == 1


def test_a_detector_that_comes_and_goes_is_one_notification(w, clock, fake_push):  # noqa: F811
    w.subscribe("ops2")
    e = w.entity("binary_sensor.k_smoke", "smoke", state="unavailable", floor=w.ids["floor2"])
    for _ in range(4):
        clock.advance(minutes=16)
        w.scan()
        w.push(e, "unavailable", "off", "smoke")
        w.scan()
        clock.advance(minutes=1)
        w.push(e, "off", "unavailable", "smoke")
        w.scan()
        w.flush()
    assert w.one("sensor.offline")["state"] == "open" and _sent(fake_push, w, "ops2") == 1


def _hub(w: World, first: int = 0, n: int = 6, floor: str = "floor2") -> list[str]:
    return [w.entity(f"binary_sensor.smoke_{i}", "smoke", state="unavailable", floor=w.ids[floor], name=f"גלאי {i}") for i in range(first, first + n)]


def _lost(w: World, clock, *a, **kw) -> list[str]:  # noqa: F811
    e = _hub(w, *a, **kw)
    clock.advance(minutes=16)
    w.scan()
    w.scan()
    w.flush()
    return e


def test_a_hub_that_dropped_off_is_one_notification_with_the_number(w, clock, fake_push):  # noqa: F811
    w.subscribe("ops2", "joni")
    e = _lost(w, clock)
    n = w.one("sensor.offline_many")
    assert n["body"].startswith("6 ") and {r["subject_id"] for r in w.rows("sensor.offline", "open")} == set(e), "each has its own row in the inbox"
    assert {"joni", "ops2"} <= w.recipients(n["id"]) and "ops3" not in w.recipients(n["id"]), "whoever may see one of them"
    assert (_sent(fake_push, w, "ops2"), _sent(fake_push, w, "joni")) == (1, 1)
    for x in e[:4]:
        w.push(x, "unavailable", "off", "smoke")
    clock.advance(minutes=31)
    w.scan()
    w.flush()
    assert {r["subject_id"] for r in w.rows("sensor.offline", "open")} == set(e[4:]) and w.one("sensor.offline_many")["state"] == "open"
    for x in e[4:]:
        w.push(x, "unavailable", "off", "smoke")
    clock.advance(minutes=31)
    w.scan()
    w.flush()
    assert w.one("sensor.offline_many")["resolution"] == "condition_ended" and w.rows("sensor.offline", "open") == []
    assert _sent(fake_push, w, "ops2") == 2, "one that they are lost, one that all are back"


def test_the_end_of_a_row_that_was_not_sent_is_not_sent(w, clock):  # noqa: F811
    """An e-mail address gets every end that is dispatched: six ends without a beginning."""
    for x in _lost(w, clock):
        w.push(x, "unavailable", "off", "smoke")
    clock.advance(minutes=31)
    w.scan()
    with w.db.connection(mode="read") as conn:
        ends = [r[0] for r in conn.execute("SELECT n.source FROM notify_outbox o JOIN notifications n ON n.id = o.notification_id WHERE o.kind = 'dispatch' AND o.payload_json LIKE '%resolved%'")]
    assert ends == ["sensor.offline_many"]


@pytest.mark.parametrize("how", ["unknown", "disabled", "removed"])
def test_a_hub_whose_detectors_do_not_report_is_not_back(w, clock, fake_push, how):  # noqa: F811
    w.subscribe("ops2")
    for x in _lost(w, clock):
        if how == "unknown":
            w.push(x, "unavailable", "unknown", "smoke")
    if how != "unknown":
        with w.db.connection() as conn:
            conn.execute("UPDATE ha_entities SET " + ("disabled = 1" if how == "disabled" else "removed_at = '2026-10-01T09:00:00Z'"))
    clock.advance(minutes=31)
    w.scan()
    w.flush()
    assert w.one("sensor.offline_many")["resolution"] == (None if how == "unknown" else "superseded") and _sent(fake_push, w, "ops2") == 1


@pytest.mark.parametrize("more", [2, 6])
def test_detectors_lost_later_are_told_to_whoever_may_see_them(w, clock, fake_push, more):  # noqa: F811
    w.subscribe("joni", "ops3")
    _lost(w, clock)
    assert w.c.post(f"{API}/notifications/{w.one('sensor.offline_many')['id']}/ack", headers=as_user("joni")).status_code == 200
    clock.advance(hours=1)
    _lost(w, clock, 20, more, floor="floor3")
    told = 1 if more == 6 else 2
    assert (_sent(fake_push, w, "joni"), _sent(fake_push, w, "ops3")) == (1 + told, told)


def test_detectors_that_drop_off_one_after_the_other_are_one_notification(w, clock, fake_push):  # noqa: F811
    w.subscribe("ops2")
    _hub(w, 0, 2)
    clock.advance(minutes=4)
    _hub(w, 2, 6)
    for _ in range(24):
        clock.advance(minutes=1)
        w.scan()
    w.flush()
    assert w.one("sensor.offline_many")["body"].startswith("8 ") and _sent(fake_push, w, "ops2") == 1


def test_without_the_common_notification_each_one_is_told(w, clock, fake_push):  # noqa: F811
    w.subscribe("ops2")
    w.set_policy("sensor.offline_many", enabled=False)
    _lost(w, clock)
    assert w.rows("sensor.offline_many") == [] and _sent(fake_push, w, "ops2") == 6


def test_a_hub_that_stays_lost_is_one_reminder_after_twelve_hours(w, clock, fake_push):  # noqa: F811
    w.subscribe("ops2")
    _lost(w, clock)
    clock.advance(hours=13)
    w.scan()
    w.scan()
    w.flush()
    assert len(w.rows("sensor.offline_many", "open")) == 1 and len(w.rows("sensor.offline", "open")) == 6 and _sent(fake_push, w, "ops2") == 2


# ---------------------------------------------------------------- nobody to tell

def _reach_check(w: World):
    r = w.c.get(f"{API}/health/report")
    assert r.status_code == 200, r.text
    return next((c for c in r.json()["checks"] if c["id"] == "critical_reach"), None)


def _nobody(w: World, nid: str) -> list[tuple]:
    return [(d["user_id"], d["status"], d["reason"]) for d in w.deliveries(nid) if d["channel"] == "inbox"]


def test_a_critical_notification_that_no_device_gets_says_so(w, clock, fake_push):  # noqa: F811
    e = w.entity("binary_sensor.k_smoke", "smoke", floor=w.ids["floor2"])
    nid = w.emit("sensor.smoke", "entity", e, params={"name": "גלאי"}).id
    w.flush()
    assert _nobody(w, nid) == [(None, "skipped", "no_reach")]
    assert _reach_check(w) is None, "somebody may still be told in the next minutes"
    clock.advance(minutes=11)
    c = _reach_check(w)
    assert c is not None and (c["status"], c["meta"]["unreached"]) == ("warn", 1)
    summary = w.c.get(f"{API}/health/summary")
    assert "critical_reach" not in summary.text, "a line of the report, never the banner"
    assert w.c.post(f"{API}/notifications/{nid}/ack", headers=as_user("joni")).status_code == 200
    assert _reach_check(w) is None, "somebody has seen it"


def test_one_that_reached_somebody_or_was_held_by_a_choice_is_not_counted(w, clock, fake_push):  # noqa: F811
    w.subscribe("ops2")
    e = w.entity("binary_sensor.k_smoke", "smoke", floor=w.ids["floor2"])
    told = w.emit("sensor.smoke", "entity", e, params={"name": "גלאי"}).id
    alert = w.emit("camera.offline", "camera", w.cam, params={"name": "לובי"}).id
    w.set_policy("sensor.gas", channels={"webpush": False})
    inbox_only = w.emit("sensor.gas", "entity", e, params={"name": "גלאי"}).id
    w.flush()
    clock.advance(minutes=11)
    assert _nobody(w, told) == [] and _nobody(w, alert) == [] and _nobody(w, inbox_only) == []
    assert _reach_check(w) is None


def test_an_escalation_to_people_who_were_disabled_goes_to_the_managers(w, clock, fake_push):  # noqa: F811
    w.subscribe("joni", "ops2")
    e = w.entity("binary_sensor.k_leak", "moisture", floor=w.ids["floor2"])
    w.set_settings(escalation={"to": ["dev-ops2"]})
    nid = w.emit("sensor.leak", "entity", e, params={"name": "חיישן"}).id
    with w.db.connection() as conn:
        n = notify._row_note(conn.execute("SELECT * FROM notifications WHERE id = ?", (nid,)).fetchone())
        esc = nsettings.load(conn)["escalation"]
        assert notify.escalation_targets(conn, esc, n) == ["dev-ops2"], "the people who were chosen, while one of them is there"
        conn.execute("UPDATE users SET active = 0 WHERE id = 'dev-ops2'")
        assert notify.escalation_targets(conn, esc, n) == notify.managers(conn) != []
    w.flush()
    before = _sent(fake_push, w, "joni")
    clock.advance(minutes=6)
    assert _escalate(w) == 1
    w.flush()
    assert _sent(fake_push, w, "joni") == before + 1


# ---------------------------------------------------------------- the disk of the server

def _health(w: World, clock, **items) -> None:  # noqa: F811
    with w.db.connection() as conn:
        notify_sources.health_tick(conn, healthy(**items), NO_BACKUP_ISSUE, clock.now)


def test_a_disk_that_fills_up_is_told_and_told_again_when_it_is_full(w, clock, fake_push):  # noqa: F811
    w.subscribe("joni")
    _health(w, clock, storage="warn")
    clock.advance(minutes=6)
    _health(w, clock, storage="warn")
    n = w.one("system.health")
    assert (n["subject_id"], n["severity"]) == ("storage", "info") and w.recipients(n["id"]) == {"joni"}
    w.flush()
    before = _sent(fake_push, w, "joni")
    _health(w, clock, storage="error")
    n = w.one("system.health")
    assert (n["severity"], n["count"]) == ("alert", 2)
    w.flush()
    assert _sent(fake_push, w, "joni") == before + 1
    _health(w, clock, storage="error")
    _health(w, clock, storage="warn")
    assert (w.one("system.health")["severity"], w.one("system.health")["count"]) == ("alert", 2), "once, and never back down while it is open"
    _health(w, clock)
    assert w.one("system.health")["state"] == "resolved"


@pytest.mark.parametrize("free,status", [(3 * 1024**3, None), (1024**3, "warn"), (100 * 1024**2, "error")])
def test_the_summary_warns_before_the_disk_is_full(w, monkeypatch, free, status):
    real = health_report.shutil.disk_usage("/")
    monkeypatch.setattr(health_report.shutil, "disk_usage", lambda p: real._replace(free=free))
    with w.db.connection(mode="read") as conn:
        items = [i for i in health_report.summary(w.settings, conn)["items"] if i["id"] == "storage"]
    assert [i["status"] for i in items] == ([status] if status else [])


# ---------------------------------------------------------------- a reminder is sent; becoming critical ends an acknowledge and a snooze

def _snooze(w: World, nid: str, user: str) -> None:
    r = w.c.post(f"{API}/notifications/{nid}/snooze", json={"minutes": 60}, headers=as_user(user))
    assert r.status_code == 200, r.text


def _row(w: World, nid: str):
    with w.db.connection(mode="read") as conn:
        return conn.execute("SELECT * FROM notifications WHERE id = ?", (nid,)).fetchone()


def test_a_reminder_is_sent_and_an_ordinary_repeat_is_not(w, fake_push):  # noqa: F811
    w.subscribe("joni")
    kw = {"dedupe_key": "door.relock_unconfirmed:x", "params": {"name": "כניסה"}}
    nid = w.emit("door.relock_unconfirmed", "door", "s:1", **kw).id
    w.flush()
    first = _sent(fake_push, w, "joni")
    assert w.emit("door.relock_unconfirmed", "door", "s:1", **kw).action == "folded"
    w.flush()
    assert _sent(fake_push, w, "joni") == first
    assert w.emit("door.relock_unconfirmed", "door", "s:1", remind=True, **kw).action == "renotified"
    w.flush()
    assert _sent(fake_push, w, "joni") == first + 1
    assert w.c.post(f"{API}/notifications/{nid}/ack").status_code == 200
    w.emit("door.relock_unconfirmed", "door", "s:1", remind=True, **kw)
    w.flush()
    assert _sent(fake_push, w, "joni") == first + 1, "somebody handles it"


def test_becoming_critical_ends_an_acknowledge_and_a_snooze(w, clock, fake_push):  # noqa: F811
    w.subscribe("ops2", "joni")
    e = w.entity("binary_sensor.k_leak", "moisture", floor=w.ids["floor2"])
    kw = {"dedupe_key": "water:1", "params": {"name": "מונה"}}
    nid = w.emit("sensor.leak", "entity", e, severity="alert", **kw).id
    w.flush()
    _snooze(w, nid, "ops2")
    assert w.c.post(f"{API}/notifications/{nid}/ack", headers=as_user("joni")).status_code == 200
    before = {u: _sent(fake_push, w, u) for u in ("ops2", "joni")}
    assert w.emit("sensor.leak", "entity", e, severity="critical", **kw).action == "renotified"
    n = _row(w, nid)
    assert (n["state"], n["severity"], n["acked_by"]) == ("open", "critical", None) and n["escalate_at"]
    w.flush()
    assert _sent(fake_push, w, "ops2") == before["ops2"] + 1, "who snoozed the warning is told of the danger"
    assert _sent(fake_push, w, "joni") == before["joni"] + 1, "everybody else is told of the danger"
    clock.advance(minutes=6)
    assert _escalate(w) == 1


def test_who_snoozed_a_warning_is_told_once_of_the_danger_and_may_snooze_it_again(w, clock, fake_push):  # noqa: F811
    """One push at the rise, none at a repeat; a snooze of the critical one holds, and the escalation passes it (CR-018, 8.3)."""
    w.subscribe("joni")
    kw = {"dedupe_key": "camera:1", "params": {"name": "לובי"}}
    nid = w.emit("camera.offline", "camera", w.cam, **kw).id
    w.flush()
    _snooze(w, nid, "joni")
    before = _sent(fake_push, w, "joni")
    w.emit("camera.offline", "camera", w.cam, severity="critical", **kw)
    w.flush()
    assert _sent(fake_push, w, "joni") == before + 1, "the rise"
    for severity in ("critical", "alert", "critical"):
        w.emit("camera.offline", "camera", w.cam, severity=severity, **kw)
    w.flush()
    assert _sent(fake_push, w, "joni") == before + 1, "once"
    _snooze(w, nid, "joni")
    before += 1
    clock.advance(minutes=4)
    assert _escalate(w) == 0
    clock.advance(minutes=2)
    assert _escalate(w) == 1
    w.flush()
    assert _sent(fake_push, w, "joni") == before + 1
    me = w.c.get(f"{API}/notifications/{nid}", headers=as_user("joni")).json()["me"]
    assert me["snoozed_until"] > notify.iso_utc(w.clock.now), "it was still snoozed"


def test_an_acknowledged_one_opens_again_once_and_says_who_had_taken_it(w, fake_push):  # noqa: F811
    kw = {"dedupe_key": "camera:1", "params": {"name": "לובי"}}

    def ack():
        assert w.c.post(f"{API}/notifications/{nid}/ack", headers=as_user("joni")).status_code == 200

    def timeline():
        return w.c.get(f"{API}/notifications/{nid}", headers=as_user("joni")).json()["timeline"]

    nid = w.emit("camera.offline", "camera", w.cam, severity="info", **kw).id
    ack()
    for severity in ("info", "alert", "alert"):  # a repeat, and a rise that is not to critical
        w.emit("camera.offline", "camera", w.cam, severity=severity, **kw)
        assert _row(w, nid)["state"] == "acknowledged"
    w.emit("camera.offline", "camera", w.cam, severity="critical", **kw)
    assert _row(w, nid)["state"] == "open"
    [took] = [e for e in timeline() if e["kind"] == "acknowledged"]
    assert took["by_display"] and timeline()[-1]["kind"] == "reopened" and timeline()[-1]["by_display"] == took["by_display"]
    ack()
    for severity in ("alert", "critical", "info", "critical"):  # it jumps there and back: the danger was taken by a person
        w.emit("camera.offline", "camera", w.cam, severity=severity, **kw)
        assert (_row(w, nid)["state"], _row(w, nid)["severity"]) == ("acknowledged", "critical")
    assert [e["kind"] for e in timeline()].count("reopened") == 1


def test_a_rise_below_critical_leaves_the_snooze_and_the_acknowledge(w, fake_push):  # noqa: F811
    w.subscribe("ops2")
    kw = {"dedupe_key": "camera:1", "params": {"name": "לובי"}}
    nid = w.emit("camera.offline", "camera", w.cam, severity="info", **kw).id
    w.flush()
    _snooze(w, nid, "ops2")
    assert w.c.post(f"{API}/notifications/{nid}/ack", headers=as_user("joni")).status_code == 200
    w.emit("camera.offline", "camera", w.cam, severity="alert", **kw)
    before = _sent(fake_push, w, "ops2")
    w.flush()
    assert _sent(fake_push, w, "ops2") == before and _row(w, nid)["state"] == "acknowledged"


def test_steps_that_ended_as_a_warning_begin_again_with_the_danger(w, clock):  # noqa: F811
    nid = w.emit("rule.alert", "system", "fire", params={"name": "x"}, severity="alert").id
    with w.db.connection() as conn:
        conn.execute("UPDATE notifications SET escalation_step = 9 WHERE id = ?", (nid,))
    w.emit("rule.alert", "system", "fire", params={"name": "x"}, severity="critical")
    clock.advance(minutes=20)
    assert _escalate(w) == 1 and _row(w, nid)["escalation_step"] == 1
