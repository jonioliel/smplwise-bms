"""HA-CONNECT-HANG-2850: the platform takes the connection and answers every ping, and never says its first word, or never answers the sign-in.
The sync asks again, the health summary says that there is no connection, and after 15 minutes the managers hear it, also at night."""
from __future__ import annotations

import asyncio
import datetime as dt
import json
import threading
import time
from dataclasses import replace
from typing import Any, Iterator

import pytest
import websockets
from notify_src_world import World, clock, fake_push, iso  # noqa: F401 - fixtures
from test_notify_sources import NO_BACKUP_ISSUE

from smplwise.services import ha_client, ha_sync, health_report, notify_channels, notify_sources

NIGHT = {"enabled": True, "from": "22:00", "to": "07:00", "days": ["sun", "mon", "tue", "wed", "thu", "fri", "sat"]}
WAIT_S = 0.4  # the limit of one wait in these tests
PING_S = 0.1  # the ping of the client: a peer that does not answer it is dropped after two of them
SMOKE = "binary_sensor.k_smoke"


class Platform:
    """A WebSocket server on this machine. `silent` is the step it does not take: "hello", "auth", or None = it answers everything after `delay`."""

    def __init__(self, silent: str | None, sessions: int = 0, delay: float = 0.0) -> None:
        self.silent, self.sessions, self.delay = silent, sessions, delay  # the first `sessions` connections are answered in full
        self.attempts: list[float] = []
        self.port = 0
        self._up, self.drop = threading.Event(), threading.Event()
        self._thread = threading.Thread(target=lambda: asyncio.run(self._run()), daemon=True)
        self._thread.start()
        assert self._up.wait(10)

    async def _run(self) -> None:
        self._loop, self._end = asyncio.get_running_loop(), asyncio.Event()
        async with websockets.serve(self._handle, "127.0.0.1", 0, ping_interval=None, close_timeout=0.2) as server:
            self.port = server.sockets[0].getsockname()[1]
            self._up.set()
            await self._end.wait()

    async def _handle(self, ws: Any) -> None:
        self.attempts.append(time.monotonic())
        silent = None if len(self.attempts) <= self.sessions else self.silent
        try:
            if silent == "hello":
                return await ws.wait_closed()
            await asyncio.sleep(self.delay)
            await ws.send(json.dumps({"type": "auth_required"}))
            await ws.recv()
            if silent == "auth":
                return await ws.wait_closed()
            await asyncio.sleep(self.delay)
            await ws.send(json.dumps({"type": "auth_ok"}))
            while not self.drop.is_set():
                try:
                    msg = json.loads(await asyncio.wait_for(ws.recv(), 0.05))
                except TimeoutError:
                    continue
                result: Any = {"version": "2026.12.0"} if msg["type"] == "get_config" else []
                await ws.send(json.dumps({"id": msg["id"], "type": "result", "success": True, "result": result}))
        except websockets.ConnectionClosed:
            pass

    def close(self) -> None:
        self._loop.call_soon_threadsafe(self._end.set)
        self._thread.join(5)


def _until(what: Any, seconds: float) -> bool:
    end = time.monotonic() + seconds
    while not what() and time.monotonic() < end:
        time.sleep(0.02)
    return bool(what())


@pytest.fixture()
def w(settings, clock, monkeypatch) -> World:  # noqa: F811
    monkeypatch.setattr(notify_channels, "SENT_STALE_S", 10**9)
    monkeypatch.setattr(notify_channels, "now_iso", lambda: iso(clock.now))
    return World(settings, clock)


@pytest.fixture()
def connect(w, monkeypatch) -> Iterator[Any]:
    """Starts the real sync against a `Platform`; its state is that of a system that was started a moment ago."""
    monkeypatch.setattr(ha_client, "HANDSHAKE_WAIT_S", WAIT_S, raising=False)
    monkeypatch.setattr(ha_sync, "BACKOFF_START_S", 0.05)
    monkeypatch.setattr(ha_sync, "BACKOFF_MAX_S", 0.1)
    real = websockets.connect
    monkeypatch.setattr(websockets, "connect", lambda url, **kw: real(url, **{**kw, "ping_interval": PING_S, "ping_timeout": PING_S, "close_timeout": 0.2}))
    st = ha_sync.STATE
    saved = dict(st.__dict__)
    st.__dict__.update({k: v for k, v in ha_sync.SyncState().__dict__.items()})
    running: list[tuple[Any, Platform]] = []

    def start(platform: Platform) -> Any:
        s = replace(w.settings, ha_url=f"http://127.0.0.1:{platform.port}", ha_token="t")
        sync = ha_sync.HaSync()
        running.append((sync, platform))
        sync.start(w.db, s)
        return s

    yield start
    for sync, platform in running:
        sync.stop.set()
        platform.close()
        sync.shutdown()
        sync.thread.join(5)
    st.__dict__.clear()
    st.__dict__.update(saved)


def _silent(connect: Any, step: str, worked: bool) -> tuple[Platform, Any, int]:
    """The platform, the settings and the number of the first connection that gets no answer."""
    platform = Platform(step, sessions=1 if worked else 0)
    s = connect(platform)
    if worked:
        assert _until(lambda: ha_sync.STATE.connected, 10), ha_sync.STATE.last_error
        platform.drop.set()
    first = 2 if worked else 1
    assert _until(lambda: len(platform.attempts) >= first, 10)
    return platform, s, first


STEPS = pytest.mark.parametrize("step", ["hello", "auth"])
BEFORE = pytest.mark.parametrize("worked", [False, True], ids=["first-attempt", "after-a-session"])


@STEPS
@BEFORE
def test_a_platform_that_says_nothing_is_asked_again(connect, step, worked):
    platform, _s, first = _silent(connect, step, worked)
    assert _until(lambda: len(platform.attempts) >= first + 2, 5), f"no attempt after connection {first}, which got no answer: {len(platform.attempts)} in all"
    assert platform.attempts[first] - platform.attempts[first - 1] >= WAIT_S * 0.9, "the wait has its whole time"
    assert not ha_sync.STATE.connected and ha_sync.STATE.last_error == "ha_restarting"
    platform.silent = None  # it answers again, and stays
    platform.drop.clear()
    assert _until(lambda: ha_sync.STATE.connected, 10), "connected by itself when the platform answers"


@STEPS
@BEFORE
def test_a_platform_that_says_nothing_is_said_and_rings_at_night(w, clock, fake_push, connect, step, worked):  # noqa: F811
    w.set_settings(quiet=NIGHT)
    w.subscribe("joni")
    platform, s, first = _silent(connect, step, worked)
    _until(lambda: len(platform.attempts) > first, 3)
    w.entity(SMOKE, "smoke", floor=w.ids["floor2"])
    clock.now = dt.datetime(2026, 10, 2, 2, 0, tzinfo=dt.timezone(dt.timedelta(hours=3))).astimezone(dt.timezone.utc)

    def health() -> dict[str, Any]:
        with w.db.connection() as conn:
            found = health_report.summary(s, conn)
            notify_sources.health_tick(conn, found, NO_BACKUP_ISSUE, clock.now)
        w.flush()
        return {i["id"]: i["status"] for i in found["items"]}

    assert health().get("ha") == "warn", "the summary says that there is no connection"
    clock.advance(minutes=14)
    health()
    assert len(fake_push.to(w.browsers["joni"])) == 0
    clock.advance(minutes=2)
    health()
    assert w.one("sensor.link_lost")["severity"] == "critical" and len(fake_push.to(w.browsers["joni"])) == 1


def test_a_platform_that_is_slow_to_answer_is_not_cut(connect):
    platform = Platform(None, delay=WAIT_S * 0.6)  # each answer within the limit, both together over it
    connect(platform)
    assert _until(lambda: ha_sync.STATE.connected, 10), ha_sync.STATE.last_error
    assert len(platform.attempts) == 1
