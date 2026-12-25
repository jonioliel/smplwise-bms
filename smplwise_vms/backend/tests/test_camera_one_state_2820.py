"""MAP-LIVE-STATE-2820, second part: a camera has one state everywhere.

The minute check that raises `camera.offline` (services/notify_sources.cameras_tick) also writes `cameras.status`, by the same condition and
the same hold (at most two minutes of it), so a reloaded map, the camera list and the readiness checks say what the alert says. The discovery of every ten minutes no
longer overrules it. Fakes only: the recorder's readings are recorded by hand, no device is asked."""
from __future__ import annotations

import datetime as dt

import pytest
from conftest import as_user, png_bytes, seed_tree
from fastapi.testclient import TestClient

from smplwise.main import create_app
from smplwise.services import autosync, map_live, notify, notify_sources, nvr, readiness, recorder_health
from smplwise.services.recorders.base import ChannelReading, HealthReading

API = "/api/v1"
HOLD = 120  # the policy's default `after_s`


class World:
    def __init__(self, settings, monkeypatch):
        self.settings = settings
        self.now = dt.datetime(2026, 12, 24, 10, 0, tzinfo=dt.timezone.utc)
        monkeypatch.setattr(notify, "now_utc", lambda: self.now)
        self.app = create_app(settings)
        self.c = TestClient(self.app)
        self.c.headers.update(as_user("joni"))
        self.db = self.app.state.db
        self.floor = seed_tree(self.c)["floor2"]
        self.cid = self.ok(self.c.post(f"{API}/cameras", json={"channel": 1, "alias": "camera 1"}), 201)["id"]
        asset = self.ok(self.c.post(f"{API}/floors/{self.floor}/plan-assets", files={"file": ("p.png", png_bytes(), "image/png")}), 201)
        version = self.ok(self.c.post(f"{API}/floors/{self.floor}/plan-versions", json={"asset_id": asset["id"]}), 201)["id"]
        self.ok(self.c.post(f"{API}/floors/{self.floor}/anchors", json={"resource_type": "camera", "resource_id": self.cid, "x": 0.2, "y": 0.2}), 201)
        self.ok(self.c.post(f"{API}/plan-versions/{version}/publish"))
        self.sql("UPDATE cameras SET status = 'online', last_seen_at = ? WHERE id = ?", notify.iso_utc(self.now), self.cid)
        self.asked = 0
        self.word: bool | None = True
        monkeypatch.setattr(nvr, "device_info", self._info)
        monkeypatch.setattr(nvr, "discover_channels", lambda _s: [nvr.DiscoveredChannel(channel=1, name="camera 1", online=self.word, main_track=101, sub_track=102)])
        monkeypatch.setattr(nvr, "fetch_stream_encodings", lambda _s: {})

    def _info(self, _settings):
        self.asked += 1
        return {"model": "FAKE", "firmware": "1"}

    def ok(self, r, status=200):
        assert r.status_code == status, r.text
        return r.json() if r.content else None

    def sql(self, q, *args):
        with self.db.connection() as conn:
            conn.execute(q, args)

    def read(self, connected: bool | None, reachable: bool = True):
        """One read of the recorder's health (the poller makes it every minute)."""
        reading = HealthReading(channels=(ChannelReading(1, connected, "recording"),)) if reachable else None
        recorder_health.record(recorder_health.state_of("nvr-1"), reachable=reachable, error=None if reachable else "source_unavailable", latency_ms=5 if reachable else None,
                               reading=reading, now_ts=self.now.timestamp())

    def tick(self):
        with self.db.connection() as conn:
            notify_sources.cameras_tick(conn, self.now, self.settings)

    def go(self, seconds: int, connected: bool | None, reachable: bool = True):
        """`seconds` pass: a reading every minute, a check every half a minute. The states seen after each check."""
        seen = []
        for i in range(seconds // 30):
            self.now += dt.timedelta(seconds=30)
            if i % 2 == 0:
                self.read(connected, reachable)
            self.tick()
            seen.append(self.stored())
        return seen

    def discover(self, online: bool | None):
        self.word = online
        with self.db.connection() as conn:
            autosync.sync_cameras(self.settings, conn, reason="periodic")
        return self.stored()

    def stored(self) -> str:
        with self.db.connection(mode="read") as conn:
            return conn.execute("SELECT status FROM cameras WHERE id = ?", (self.cid,)).fetchone()[0]

    def everywhere(self) -> set[str]:
        """The state every screen reads: the map at load, the list of cameras, the readiness check."""
        on_map = next(c["status"] for c in self.ok(self.c.get(f"{API}/floors/{self.floor}/map"))["cameras"] if c["id"] == self.cid)
        listed = self.ok(self.c.get(f"{API}/cameras"))
        listed = next(c["status"] for c in (listed["cameras"] if isinstance(listed, dict) else listed) if c["id"] == self.cid)
        with self.db.connection(mode="read") as conn:
            counted = "online" if all(r["status"] == "online" for r in readiness._enabled_cameras(conn)) else "offline"
        return {on_map, listed, counted, self.stored()}

    def alerts(self) -> list[str]:
        with self.db.connection(mode="read") as conn:
            return [r[0] for r in conn.execute("SELECT state FROM notifications WHERE source = 'camera.offline' AND subject_id = ? ORDER BY rowid", (self.cid,)).fetchall()]


@pytest.fixture()
def w(settings, monkeypatch, daytime_clock):
    return World(settings, monkeypatch)


def test_a_camera_that_fell_is_offline_everywhere_when_the_alert_comes(w):
    w.go(60, True)
    assert w.everywhere() == {"online"}
    seen = w.go(HOLD, False)
    assert set(seen) == {"online"} and w.alerts() == []  # the hold of the alert is the hold of the state
    w.go(30, False)
    assert w.alerts() == ["open"]
    assert w.everywhere() == {"offline"}
    assert w.asked == 0  # no discovery ran


def test_one_momentary_failure_changes_nothing(w):
    w.go(60, True)
    assert set(w.go(60, False) + w.go(120, True)) == {"online"}
    assert w.alerts() == []


def test_the_return_follows_the_alert_too(w):
    w.go(180, False)
    assert w.everywhere() == {"offline"}
    w.go(30, True)
    assert w.everywhere() == {"online"}
    assert w.alerts() == ["resolved"]


def test_the_discovery_does_not_overrule_the_minute_check(w):
    w.go(180, False)
    assert w.discover(True) == "offline"  # its own list is behind: no blink to green, and the alert stays one
    assert set(w.go(120, False)) == {"offline"}
    assert w.alerts() == ["open"]
    w.go(60, True)
    assert w.discover(False) == "online"  # one bad answer of the discovery is a momentary failure
    assert w.discover(None) == "online"
    assert set(w.go(120, True)) == {"online"}
    assert w.alerts() == ["resolved"]


def test_without_a_fresh_reading_the_discovery_decides_as_before(w):
    assert w.discover(False) == "offline"
    assert w.discover(None) == "unknown"
    assert w.discover(True) == "online"
    w.go(180, False)
    w.now += dt.timedelta(minutes=30)  # the check stopped: nobody holds the state
    assert w.discover(True) == "online"


def test_a_camera_the_check_does_not_judge_belongs_to_the_discovery(w):
    w.go(60, True)
    w.sql("UPDATE cameras SET enabled = 0 WHERE id = ?", w.cid)
    w.go(30, True)
    assert w.discover(False) == "offline"


def test_the_state_follows_also_when_the_alert_is_switched_off(w):
    w.go(30, True)  # the first check stores the policies
    w.sql("UPDATE notify_policies SET enabled = 0 WHERE source = 'camera.offline'")
    w.go(180, False)
    assert w.alerts() == [] and w.everywhere() == {"offline"}
    w.go(30, True)
    assert w.everywhere() == {"online"}


def _hold(w, seconds: int) -> None:
    w.go(30, True)  # the first check stores the policies
    w.sql("UPDATE notify_policies SET after_s = ? WHERE source = 'camera.offline'", seconds)


def test_a_long_hold_of_the_alert_does_not_keep_the_camera_green(w):
    _hold(w, 3600)
    w.go(180, False)
    assert w.everywhere() == {"offline"} and w.alerts() == []
    assert w.discover(True) == "offline"
    w.go(3600 - 180, False)
    assert w.alerts() == []  # the state that was stored early does not shorten the alert's hold
    w.go(60, False)
    assert w.alerts() == ["open"]
    w.go(600, False)
    assert w.alerts() == ["open"]


def test_a_return_before_a_long_hold_ends_starts_it_again(w):
    _hold(w, 3600)
    w.go(3000, False)
    w.go(30, True)
    assert w.everywhere() == {"online"} and w.alerts() == []
    w.go(3000, False)
    assert w.everywhere() == {"offline"} and w.alerts() == []


def test_a_short_hold_shortens_the_state_too(w):
    _hold(w, 30)
    assert w.go(30, False) == ["online"]
    assert w.go(30, False) == ["offline"]
    assert w.alerts() == ["open"]


def test_a_camera_that_is_being_rebooted_is_not_offline_yet(w, monkeypatch):
    from smplwise.services import reboot_window

    class Window:
        def camera(self, _cid):
            return w.now + dt.timedelta(minutes=5)

    real = reboot_window.expected
    monkeypatch.setattr(reboot_window, "expected", lambda conn, now: Window())
    assert set(w.go(240, False)) == {"online"}
    assert w.alerts() == []
    monkeypatch.setattr(reboot_window, "expected", real)
    w.go(30, False)
    assert w.everywhere() == {"offline"}


def test_a_silent_recorder_says_nothing_of_its_cameras(w):
    w.go(60, True)
    assert set(w.go(240, None, reachable=False)) == {"online"}  # recorder_health._follow_cameras makes them `unknown`, not this check
    w.go(180, False)
    assert w.stored() == "offline"
    assert set(w.go(240, None, reachable=False)) == {"offline"}  # known to be off before the silence
    w.go(30, True)
    assert w.stored() == "online"


def test_a_restart_keeps_the_state_and_the_one_alert(w):
    w.go(180, False)
    notify_sources.reset()
    assert set(w.go(60, False)) == {"offline"}
    assert w.alerts() == ["open"]


def test_a_flapping_camera_changes_state_rarely(w):
    seen = ["online"]
    for i in range(60):  # an hour: a minute off, a minute on
        seen += w.go(60, bool(i % 2))
    assert set(seen) == {"online"} and w.alerts() == []


def test_an_open_map_hears_it(w):
    from smplwise.services import ha_sync

    watch, q = map_live.Watch(), ha_sync.subscribe()
    try:
        watch.look(w.db, 0)
        q.get_nowait()  # how things stand
        w.go(180, False)
        watch.look(w.db, 5)
        assert q.get_nowait() == {"type": "camera_health_changed", "cameras": [{"id": w.cid, "status": "offline"}]}
    finally:
        ha_sync.unsubscribe(q)
