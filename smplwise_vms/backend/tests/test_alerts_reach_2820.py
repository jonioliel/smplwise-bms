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
    assert w.rows("sensor.offline", "open") == []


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
    assert w.one("alarm.offline")["state"] == "resolved"


def test_the_old_notice_of_a_dead_detector_ends_without_saying_that_it_is_back(w, clock):  # noqa: F811
    e = w.entity("binary_sensor.k_gas", "gas", state="unavailable", floor=w.ids["floor2"])
    w.emit("device.unavailable", "entity", e, params={"name": "גלאי גז"})  # opened by the version before
    clock.advance(minutes=16)
    w.scan()
    assert (w.one("device.unavailable")["state"], w.one("device.unavailable")["resolution"]) == ("resolved", "superseded")
    assert w.one("sensor.offline")["state"] == "open"
