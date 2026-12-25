"""Decisions of the owner, 25.12: detectors that lost their platform ring at night too; one message in the morning; the managers hear that the system did not run."""
from __future__ import annotations

import datetime as dt

import pytest
from conftest import as_user
from notify_src_world import API, World, clock, fake_push, iso  # noqa: F401 - fixtures
from test_notify_sources import NO_BACKUP_ISSUE, healthy

from smplwise.services import notify_channels, notify_morning, notify_sources, was_down

NIGHT = {"enabled": True, "from": "22:00", "to": "07:00", "days": ["sun", "mon", "tue", "wed", "thu", "fri", "sat"]}


@pytest.fixture()
def w(settings, clock, monkeypatch) -> World:  # noqa: F811
    monkeypatch.setattr(notify_channels, "SENT_STALE_S", 10**9)
    monkeypatch.setattr(notify_channels, "now_iso", lambda: iso(clock.now))  # the delivery log
    notify_morning.reset()
    was_down.reset()
    return World(settings, clock)


def _at(clock, hour: int, minute: int = 0, day: int = 2) -> None:  # noqa: F811
    """A local time of the site (Israel, +03:00 in October)."""
    clock.now = dt.datetime(2026, 10, day, hour, minute, tzinfo=dt.timezone(dt.timedelta(hours=3))).astimezone(dt.timezone.utc)


def _sent(fake_push, w: World, user: str) -> int:  # noqa: F811
    return len(fake_push.to(w.browsers[user]))


# ---------------------------------------------------------------- without the platform no detector can warn

def _health(w: World, clock, **items) -> None:  # noqa: F811
    with w.db.connection() as conn:
        notify_sources.health_tick(conn, healthy(**items), NO_BACKUP_ISSUE, clock.now)


@pytest.mark.parametrize("entity,cls,severity", [("binary_sensor.k_smoke", "smoke", "critical"), ("binary_sensor.k_leak", "moisture", "critical"),
                                                 ("alarm_control_panel.home", None, "info"), ("light.hall", None, "info")])
def test_a_platform_that_is_away_rings_only_where_detectors_report_through_it(w, clock, fake_push, entity, cls, severity):  # noqa: F811
    w.set_settings(quiet=NIGHT)
    w.subscribe("joni")
    w.entity(entity, cls, floor=w.ids["floor2"])
    _at(clock, 2)
    _health(w, clock, ha="warn")
    clock.advance(minutes=6)
    _health(w, clock, ha="warn")
    clock.advance(minutes=8)
    _health(w, clock, ha="warn")
    w.flush()
    assert w.one("system.health")["severity"] == "info" and _sent(fake_push, w, "joni") == 0, "a short outage is a normal notice, and silent at night"
    clock.advance(minutes=2)
    _health(w, clock, ha="warn")
    _health(w, clock, ha="warn")
    w.flush()
    n = w.one("system.health")
    assert n["severity"] == severity and ("גלאי" in n["body"]) == (severity == "critical")
    assert _sent(fake_push, w, "joni") == (severity == "critical")
    _health(w, clock)
    assert w.one("system.health")["state"] == "resolved"


def test_a_platform_that_comes_and_goes_does_not_ring(w, clock):  # noqa: F811
    w.entity("binary_sensor.k_smoke", "smoke", floor=w.ids["floor2"])
    for _ in range(4):
        _health(w, clock, ha="warn")
        clock.advance(minutes=14)
        _health(w, clock, ha="warn")
        _health(w, clock)
        clock.advance(minutes=1)
    assert {r["severity"] for r in w.rows("system.health")} == {"info"}
