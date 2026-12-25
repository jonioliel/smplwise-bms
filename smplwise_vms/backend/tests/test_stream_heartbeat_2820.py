"""STREAM-HEARTBEAT-2820: a busy push socket stays one connection, and every event is on it once.

The browser replaces a socket that was silent for 75 s (api/reconnecting-socket.ts); the server promises a heartbeat after 30. A person who sees
one camera of a busy site used to hear nothing: the events he may not see started the 30 seconds again. The heartbeat is scaled down here, and
the browser's patience with it. The real two minutes: SW_STREAM_REAL=1 (one test, 120 s)."""
from __future__ import annotations

import json
import os
import threading
import time

import pytest
from conftest import as_user, png_bytes, seed_tree
from fastapi.testclient import TestClient
from test_ha import bind

from smplwise.main import create_app
from smplwise.services import events_ingest, intercom_sync, page_sources

API = "/api/v1"
REAL = os.environ.get("SW_STREAM_REAL") == "1"
BEAT = 30.0 if REAL else 0.75
SILENT = BEAT * 75 / 30  # the browser's patience
LONG = BEAT * 4  # two minutes


@pytest.fixture()
def world(settings, monkeypatch):
    monkeypatch.setattr(page_sources, "HEARTBEAT_S", BEAT)
    app = create_app(settings)
    c = TestClient(app)
    c.headers.update(as_user("joni"))
    floors = seed_tree(c)
    mine, other = (c.post(f"{API}/cameras", json={"channel": n, "alias": f"camera {n}"}).json()["id"] for n in (1, 2))
    asset = c.post(f"{API}/floors/{floors['floor2']}/plan-assets", files={"file": ("p.png", png_bytes(), "image/png")}).json()
    v = c.post(f"{API}/floors/{floors['floor2']}/plan-versions", json={"asset_id": asset["id"]}).json()
    c.post(f"{API}/plan-versions/{v['id']}/publish")
    r = c.post(f"{API}/floors/{floors['floor2']}/anchors", json={"resource_type": "camera", "resource_id": mine, "x": 0.2, "y": 0.2})
    assert r.status_code == 201, r.text
    bind(c, settings, "ron", "operator", "floor", floors["floor2"])
    return c, mine, other


def listen(ws, until):
    """The frames up to `until`, and the longest silence between two of them."""
    frames, longest, last = [], 0.0, time.monotonic()
    while True:
        m = json.loads(ws.receive_text())
        now = time.monotonic()
        longest, last = max(longest, now - last), now
        frames.append(m)
        if until(m):
            return frames, longest


def busy(publish, stop):
    """Ten messages a second until `stop`."""
    n = 0
    while not stop.wait(0.1):
        n += 1
        publish(n)


def event(eid, camera):
    return {"id": eid, "camera_id": camera, "recorder_id": "nvr-1", "type": "motion", "source": "alertstream", "occurred_at": "2026-12-25T00:00:00Z", "details": {}}


def test_a_busy_site_and_a_person_of_one_camera(world):
    """Two minutes, ten events a second of cameras that are not his; his own two come at the start and at the end, 96 s apart."""
    c, mine, other = world
    stop = threading.Event()
    with c.websocket_connect(f"{API}/events/ws", headers=as_user("ron")) as ws:
        threads = [threading.Thread(target=busy, args=(lambda n: events_ingest.publish(event(f"other-{n}", other)), stop), daemon=True)]
        threads += [threading.Timer(LONG * at, lambda k=k: events_ingest.publish(event(k, mine))) for at, k in ((0.1, "first"), (0.9, "second"), (1.0, "end"))]
        for t in threads:
            t.start()
        try:
            frames, longest = listen(ws, lambda m: m["payload"].get("id") == "end")
        finally:
            stop.set()
    assert longest < SILENT, "the browser would have replaced the connection"
    assert [m["payload"]["id"] for m in frames if m["type"] == "event_added"] == ["first", "second", "end"]  # his own, each once; never another's
    assert [m["type"] for m in frames].count("heartbeat") >= 2
    assert [m["sequence"] for m in frames] == list(range(1, len(frames) + 1))


def test_every_event_of_a_busy_site_is_told_once(world):
    c, _mine, other = world
    with c.websocket_connect(f"{API}/events/ws") as ws:
        sent = [f"e{n}" for n in range(150)]  # a burst shorter than the socket's queue
        for eid in sent:
            events_ingest.publish(event(eid, other))
        frames, _ = listen(ws, lambda m: m["payload"].get("id") == sent[-1])
    assert [m["payload"]["id"] for m in frames if m["type"] == "event_added"] == sent


def test_the_intercom_line_hides_nothing_so_it_is_never_silent(world):
    c, _mine, _other = world
    stop = threading.Event()
    with c.websocket_connect(f"{API}/intercom/ws") as ws:
        t = threading.Thread(target=busy, args=(lambda n: intercom_sync.publish({"type": "intercom_refresh", "sequence": n}), stop), daemon=True)
        t.start()
        last = int(LONG / 0.1 * 0.5)
        try:
            frames, longest = listen(ws, lambda m: m["payload"].get("sequence") == last)
        finally:
            stop.set()
    assert longest < SILENT
    assert [m["payload"]["sequence"] for m in frames if m["type"] == "intercom_refresh"] == list(range(1, last + 1))
