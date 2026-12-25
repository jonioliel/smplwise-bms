"""MAP-LIVE-STATE-2820: an open floor map hears that a camera went down or came back, and that a plan was published.

The same column the map draws at load decides (`cameras.status`); a flickering camera is told at once and then at most once per
`HOLD_S`; each socket hears only of the cameras and floors its person sees. Fakes only: no recorder, no Home Assistant, no media relay."""
from __future__ import annotations

import json
import time

import pytest
from conftest import as_user, png_bytes, seed_tree
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect
from test_ha import bind

from smplwise.main import create_app
from smplwise.routers import ha as ha_router
from smplwise.services import ha_sync, map_live

API = "/api/v1"
MAP_WS = f"{API}/ha/ws?for=map"


class World:
    def __init__(self, settings):
        self.settings = settings
        self.app = create_app(settings)
        self.c = TestClient(self.app)
        self.db = self.app.state.db
        self.floors = seed_tree(self.c)
        self.watch = map_live.Watch()
        self.heard: list[dict] = []

    def ok(self, r, status=200):
        assert r.status_code == status, r.text
        return r.json() if r.content else None

    def camera(self, n, floor=None):
        cid = self.ok(self.c.post(f"{API}/cameras", json={"channel": n, "alias": f"camera {n}"}), 201)["id"]
        self.status(cid, "online")
        if floor:
            self.ok(self.c.post(f"{API}/floors/{floor}/anchors", json={"resource_type": "camera", "resource_id": cid, "x": 0.2, "y": 0.2}), 201)
        return cid

    def status(self, cid, status):
        with self.db.connection() as conn:
            conn.execute("UPDATE cameras SET status = ? WHERE id = ?", (status, cid))

    def version(self, floor):
        asset = self.ok(self.c.post(f"{API}/floors/{floor}/plan-assets", files={"file": ("p.png", png_bytes(), "image/png")}), 201)
        return self.ok(self.c.post(f"{API}/floors/{floor}/plan-versions", json={"asset_id": asset["id"]}), 201)["id"]

    def publish(self, version):
        self.ok(self.c.post(f"{API}/plan-versions/{version}/publish"))

    def look(self, at):
        """One look of the watcher; what it told every socket."""
        q = ha_sync.subscribe()
        try:
            self.watch.look(self.db, at)
            out = []
            while not q.empty():
                out.append(q.get_nowait())
            return out
        finally:
            ha_sync.unsubscribe(q)


@pytest.fixture()
def w(settings):
    return World(settings)


def cams(*pairs):
    return {"type": "camera_health_changed", "cameras": [{"id": c, "status": s} for c, s in pairs]}


# ---------------------------------------------------------------- cameras

def test_down_and_back(w):
    a, b = w.camera(1), w.camera(2)
    assert [c["status"] for c in w.look(0)[0]["cameras"]] == ["online", "online"]  # the first look says how things stand
    w.status(a, "offline")
    assert w.look(5) == [cams((a, "offline"))]
    assert w.look(10) == []
    w.status(a, "online")
    w.status(b, "unknown")  # the recorder went silent: the map draws it as not known, never green
    assert w.look(100) == [{"type": "camera_health_changed", "cameras": sorted([{"id": a, "status": "online"}, {"id": b, "status": "unknown"}], key=lambda x: x["id"])}]


def test_the_message_says_what_the_map_says_at_load(w):
    floor = w.floors["floor2"]
    w.publish(w.version(floor))
    cid = w.camera(1, floor)
    w.look(0)
    for at, status in ((100, "offline"), (200, "online"), (300, "unknown")):
        w.status(cid, status)
        told = w.look(at)[0]["cameras"][0]["status"]
        drawn = next(c["status"] for c in w.ok(w.c.get(f"{API}/floors/{floor}/map"))["cameras"] if c["id"] == cid)
        assert told == drawn == status


def test_a_flickering_camera_does_not_flood(w):
    cid = w.camera(1)
    w.look(0)
    told = []
    for i in range(1, 61):  # five minutes, a change at every look
        w.status(cid, "offline" if i % 2 else "online")
        told += w.look(i * 5)
    assert told[0] == cams((cid, "offline"))  # the first fall is told at once
    assert len(told) <= 1 + 300 // map_live.HOLD_S
    w.status(cid, "offline")
    last = told + w.look(300 + map_live.HOLD_S)
    assert last[-1]["cameras"][0]["status"] == "offline"  # the last word is the true one


def test_a_blink_inside_the_hold_is_told_at_its_end(w):
    """Whoever opened the map while the camera was up for a moment read "online": the word at the end of the hold puts his map right,
    though it is the word the others heard already."""
    cid = w.camera(1)
    w.look(0)
    w.status(cid, "offline")
    w.look(5)
    w.status(cid, "online")
    assert w.look(10) == []  # a map opened now reads "online"
    w.status(cid, "offline")
    assert w.look(20) == []
    assert w.look(5 + map_live.HOLD_S) == [cams((cid, "offline"))]
    assert w.look(10 + 2 * map_live.HOLD_S) == []  # and that is the end of it


def test_the_first_look_after_silence_tells_every_camera(w):
    """Nobody listened; the camera was off at the last look, a map opened and read "online", and it fell again before the next look."""
    a, b = w.camera(1), w.camera(2)
    w.look(0)
    w.status(a, "offline")
    w.look(5)
    w.watch.look(w.db, 10)  # the last map was closed
    assert w.look(60) == [{"type": "camera_health_changed", "cameras": sorted([{"id": a, "status": "offline"}, {"id": b, "status": "online"}], key=lambda x: x["id"])}]
    assert w.look(65) == []


def test_many_cameras_are_one_message(w):
    ids = [w.camera(n) for n in range(1, 9)]
    w.look(0)
    for cid in ids:
        w.status(cid, "unknown")
    told = w.look(5)
    assert len(told) == 1 and [c["id"] for c in told[0]["cameras"]] == sorted(ids)


def test_a_change_while_nobody_listens_is_told_to_the_next(w):
    cid = w.camera(1)
    w.look(0)
    w.status(cid, "offline")
    w.watch.look(w.db, 5)  # no socket: nothing is read and nothing is taken as told
    assert w.look(10) == [cams((cid, "offline"))]


# ---------------------------------------------------------------- plans

def test_a_published_plan_is_told(w):
    floor = w.floors["floor2"]
    first = w.version(floor)
    w.publish(first)
    w.look(0)
    draft = w.version(floor)
    assert w.look(5) == []  # a draft is nobody's news
    w.publish(draft)
    assert w.look(10) == [{"type": "plan_published", "floor_ids": [floor]}]
    assert w.look(15) == []
    row = next(v for v in w.ok(w.c.get(f"{API}/floors/{floor}/plan-versions"))["versions"] if v["id"] == first)
    w.ok(w.c.post(f"{API}/plan-versions/{first}/rollback", json={"revision": row["revision"]}), 201)
    assert w.look(20) == [{"type": "plan_published", "floor_ids": [floor]}]  # a restored version as well


def test_the_first_plan_of_a_floor_is_told(w):
    w.look(0)
    w.publish(w.version(w.floors["floor3"]))
    assert w.look(5) == [{"type": "plan_published", "floor_ids": [w.floors["floor3"]]}]


def test_published_structure_is_told_also_to_the_floor_that_shows_the_room(w, monkeypatch):
    home, other = w.floors["floor2"], w.floors["floor3"]
    v = w.version(home)
    w.publish(v)
    w.look(0)
    with w.db.connection() as conn:
        conn.execute("INSERT INTO plan_geometry(id, plan_version_id, floor_id, status, revision, doc_json, doc_hash, created_at, updated_at, published_at) "
                     "VALUES ('g1', ?, ?, 'published', 1, '{}', 'h', 't', 't', 't')", (v, home))
    monkeypatch.setattr(map_live, "_shares", lambda conn: [(home, other)])
    assert w.look(5) == [{"type": "plan_published", "floor_ids": sorted([home, other])}]


# ---------------------------------------------------------------- who hears

def hear(w, user, msgs, path=MAP_WS):
    """What this person's socket gets of the messages; a last frame everyone hears ends the wait."""
    got = []
    with w.c.websocket_connect(path, headers=as_user(user) if user else None) as ws:
        for m in (*msgs, {"type": "ha_sync_state", "connected": True}):
            ha_sync.publish(m)
        while True:
            m = json.loads(ws.receive_text())
            if m["type"] == "ha_sync_state":
                return got
            if m["type"] != "heartbeat":
                got.append((m["type"], m["payload"]))


def test_each_hears_of_what_he_sees(w):
    f2, f3 = w.floors["floor2"], w.floors["floor3"]
    a, b = w.camera(1, None), w.camera(2, None)
    for floor, cid in ((f2, a), (f3, b)):
        w.publish(w.version(floor))
        w.ok(w.c.post(f"{API}/floors/{floor}/anchors", json={"resource_type": "camera", "resource_id": cid, "x": 0.2, "y": 0.2}), 201)
    bind(w.c, w.settings, "ron", "viewer", "floor", f2)
    msgs = [cams((a, "offline"), (b, "offline")), cams((b, "online")), {"type": "plan_published", "floor_ids": [f3]}, {"type": "plan_published", "floor_ids": [f2, f3]}]
    assert hear(w, "ron", msgs) == [("camera_health_changed", {"cameras": [{"id": a, "status": "offline"}]}), ("plan_published", {"floor_ids": [f2]})]
    assert len(hear(w, None, msgs)) == 4  # the administrator hears it all


def test_a_wall_account_without_the_devices_hears_the_map_only(w):
    """The wall role reads the map and not the states of the devices: the plain channel stays closed to it, the map's is open and
    carries the map's own messages alone."""
    f2 = w.floors["floor2"]
    cid = w.camera(1)
    w.publish(w.version(f2))
    w.ok(w.c.post(f"{API}/floors/{f2}/anchors", json={"resource_type": "camera", "resource_id": cid, "x": 0.2, "y": 0.2}), 201)
    bind(w.c, w.settings, "wall", "kiosk", "floor", f2)
    with pytest.raises(WebSocketDisconnect) as shut:
        with w.c.websocket_connect(f"{API}/ha/ws", headers=as_user("wall")) as ws:
            ws.receive_text()
    assert shut.value.code == 4403
    with w.c.websocket_connect(MAP_WS, headers=as_user("wall")) as ws:
        for m in ({"type": "schedules_changed"}, {"type": "structure_changed", "reason": "x"}, {"type": "ha_sync_state", "connected": False}, cams((cid, "offline"))):
            ha_sync.publish(m)
        m = json.loads(ws.receive_text())
        assert m["type"] == "camera_health_changed" and m["payload"] == {"cameras": [{"id": cid, "status": "offline"}]}


def test_a_busy_site_does_not_silence_the_heartbeat(w, monkeypatch):
    """The wall account hears nothing of the devices. Their messages must not put its heartbeat off: a browser that hears nothing takes the
    line for dead, opens another and reads the whole floor again."""
    f2 = w.floors["floor2"]
    cid = w.camera(1)
    w.publish(w.version(f2))
    w.ok(w.c.post(f"{API}/floors/{f2}/anchors", json={"resource_type": "camera", "resource_id": cid, "x": 0.2, "y": 0.2}), 201)
    bind(w.c, w.settings, "wall", "kiosk", "floor", f2)
    monkeypatch.setattr(ha_router, "HEARTBEAT_S", 1)
    with w.c.websocket_connect(MAP_WS, headers=as_user("wall")) as ws:
        for _ in range(15):
            ha_sync.publish({"type": "schedules_changed"})
            time.sleep(0.2)
        ha_sync.publish(cams((cid, "offline")))
        heard = []
        while "camera_health_changed" not in heard:
            heard.append(json.loads(ws.receive_text())["type"])
    assert "heartbeat" in heard


def test_who_has_no_map_is_not_let_in(w):
    w.c.get(f"{API}/me", headers=as_user("nobody"))
    with pytest.raises(WebSocketDisconnect) as shut:
        with w.c.websocket_connect(MAP_WS, headers=as_user("nobody")) as ws:
            ws.receive_text()
    assert shut.value.code == 4403
