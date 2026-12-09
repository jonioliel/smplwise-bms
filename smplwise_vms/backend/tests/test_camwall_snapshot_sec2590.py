"""SEC-2590-FIXES (security review 2.59 finding 4): a picture request never queues for a recorder slot (or a Home Assistant camera
proxy turn) inside the request thread. It waits ~0.2 s at most, then serves the stored picture (X-Snapshot-Stale) or a retryable 503
with Retry-After - so an area of 48-128 camera cards cannot hold the shared worker pool and stall every other route.

The review's probe, kept: 128 cameras, every fetch taking 1 s, 128 parallel snapshot requests; `GET /me` must still answer in about
a second (it took 11.8 s before)."""
from __future__ import annotations

import dataclasses
import os
import threading
import time

import pytest
from conftest import as_user
from fastapi.testclient import TestClient

from smplwise.main import create_app
from smplwise.routers import cameras as cameras_router
from smplwise.routers import device_cameras
from smplwise.services import camera_cards, ha_client

JPEG = b"\xff\xd8\xff\xe0" + b"0" * 64


def _client(settings) -> TestClient:
    s = dataclasses.replace(settings, nvr_host="nvr.example.invalid", nvr_user="viewer", nvr_password="x")
    return TestClient(create_app(s)), s


def _cams(c: TestClient, n: int) -> list[str]:
    return [c.post("/api/v1/cameras", json={"channel": i + 1, "alias": f"מצלמה {i + 1}"}).json()["id"] for i in range(n)]


@pytest.mark.timing_lane  # wall-clock: the gate's timing lane (a loaded host makes /me slow for reasons of its own)
def test_128_parallel_snapshots_of_a_slow_recorder_do_not_stall_the_api(settings, monkeypatch):
    cameras_router._reset_for_tests()
    c, s = _client(settings)
    with c:
        c.headers.update(as_user("joni"))
        assert c.get("/api/v1/me").status_code == 200
        cams = _cams(c, 128)

        def slow(*_a):
            time.sleep(1.0)
            return JPEG

        monkeypatch.setattr(cameras_router, "_fetch_snapshot", slow)
        codes: list[int] = []
        retry: list[str | None] = []

        def one(cam_id: str) -> None:
            r = c.get(f"/api/v1/cameras/{cam_id}/snapshot.jpg")
            codes.append(r.status_code)
            retry.append(r.headers.get("Retry-After"))

        threads = [threading.Thread(target=one, args=(x,)) for x in cams]
        for t in threads:
            t.start()
        time.sleep(0.3)  # the requests are in flight
        t0 = time.monotonic()
        me = c.get("/api/v1/me")
        took = time.monotonic() - t0
        for t in threads:
            t.join(60)
        assert me.status_code == 200
        assert took < 1.0, f"/me took {took:.2f}s while 128 snapshots were asked"
        assert len(codes) == 128 and set(codes) <= {200, 503}
        assert codes.count(200) >= cameras_router.SNAP_PER_RECORDER  # the slots that were free fetched
        assert all(r == str(cameras_router.SNAP_RETRY_AFTER_S) for code, r in zip(codes, retry) if code == 503)
    cameras_router._reset_for_tests()


def test_128_requests_to_a_recorder_whose_slots_are_all_taken_all_answer_without_waiting_for_them(settings, monkeypatch):
    """The same probe without a clock: while every slot of the recorder is held, all 128 requests answer (503: no stored picture)
    and none waits for a slot to come free (before the fix they all queued until the slots were released)."""
    cameras_router._reset_for_tests()
    c, s = _client(settings)
    with c:
        c.headers.update(as_user("joni"))
        c.get("/api/v1/me")
        cams = _cams(c, 128)
        monkeypatch.setattr(cameras_router, "_fetch_snapshot", lambda *_a: JPEG)
        rid = c.get("/api/v1/cameras").json()["cameras"][0]["recorder_id"]
        sem = cameras_router._recorder_slot(rid)
        for _ in range(cameras_router.SNAP_PER_RECORDER):
            assert sem.acquire(timeout=1)
        codes: list[int] = []

        def one(cam_id: str) -> None:
            codes.append(c.get(f"/api/v1/cameras/{cam_id}/snapshot.jpg").status_code)

        threads = [threading.Thread(target=one, args=(x,)) for x in cams]
        try:
            for t in threads:
                t.start()
            until = time.monotonic() + 20  # one deadline for all (before the fix they would wait for ever)
            for t in threads:
                t.join(max(0.0, until - time.monotonic()))
            assert len(codes) == 128 and set(codes) == {503}, "every request answered while the slots were still held"
            assert not cameras_router._SNAP_WAITING, "no request is left waiting"
        finally:
            for _ in range(cameras_router.SNAP_PER_RECORDER):
                sem.release()
            for t in threads:
                t.join(60)
    cameras_router._reset_for_tests()


def test_a_busy_recorder_serves_the_stored_picture_or_a_retryable_503(settings, monkeypatch):
    cameras_router._reset_for_tests()
    c, s = _client(settings)
    with c:
        c.headers.update(as_user("joni"))
        c.get("/api/v1/me")
        stored, empty = _cams(c, 2)
        folder = s.data_dir / "snapshots"
        folder.mkdir(parents=True, exist_ok=True)
        (folder / f"{stored}.jpg").write_bytes(b"old-picture")
        old = time.time() - 3600
        os.utime(folder / f"{stored}.jpg", (old, old))
        calls: list[int] = []
        monkeypatch.setattr(cameras_router, "_fetch_snapshot", lambda *_a: calls.append(1) or JPEG)
        rid = c.get("/api/v1/cameras").json()["cameras"][0]["recorder_id"]
        sem = cameras_router._recorder_slot(rid)
        for _ in range(cameras_router.SNAP_PER_RECORDER):  # every slot of the recorder is taken
            assert sem.acquire(timeout=1)
        try:
            t0 = time.monotonic()
            r = c.get(f"/api/v1/cameras/{stored}/snapshot.jpg")
            assert r.status_code == 200 and r.content == b"old-picture"
            assert r.headers["X-Snapshot-Stale"] == "true" and r.headers["X-Snapshot-Error"] == "snapshot_busy"
            r = c.get(f"/api/v1/cameras/{empty}/snapshot.jpg")
            assert r.status_code == 503 and r.headers["Retry-After"] == "2" and "no-store" in r.headers["Cache-Control"]
            body = r.json()
            assert body["code"] == "snapshot_busy" and body["retryable"] is True and body["details"]["retry_after_s"] == 2
            assert time.monotonic() - t0 < 2.0 and calls == []
        finally:
            for _ in range(cameras_router.SNAP_PER_RECORDER):
                sem.release()
        # free again: the next request fetches (a busy miss is not remembered as a refusal)
        r = c.get(f"/api/v1/cameras/{empty}/snapshot.jpg")
        assert r.status_code == 200 and r.content == JPEG and calls == [1]
    cameras_router._reset_for_tests()


def test_ha_camera_card_stills_are_single_flight_per_camera_and_capped(settings, monkeypatch):
    device_cameras._reset_for_tests()
    c, s = _client(settings)
    with c:
        c.headers.update(as_user("joni"))
        c.get("/api/v1/me")
        monkeypatch.setattr(camera_cards, "entity_visible", lambda *_a: True)
        monkeypatch.setattr(camera_cards, "_entity", lambda *_a: {"entity_id": "camera.x"})
        monkeypatch.setattr(camera_cards, "link_ha_cameras", lambda *_a: {})
        active = peak = 0
        per_entity: dict[str, int] = {}
        guard = threading.Lock()
        gate = threading.Event()

        def slow(_settings, entity_id):
            nonlocal active, peak
            with guard:
                active += 1
                peak = max(peak, active)
                per_entity[entity_id] = per_entity.get(entity_id, 0) + 1
            gate.wait(5)
            with guard:
                active -= 1
            return JPEG, "image/jpeg"

        monkeypatch.setattr(ha_client, "camera_image", slow)
        codes: list[int] = []
        ids = [f"camera.door_{i}" for i in range(12)] + ["camera.door_0"] * 4  # 12 cameras, one of them asked 5 times

        def one(eid: str) -> None:
            codes.append(c.get("/api/v1/devices/camera-card/still", params={"entity_id": eid}).status_code)

        threads = [threading.Thread(target=one, args=(e,)) for e in ids]
        for t in threads:
            t.start()
        deadline = time.monotonic() + 10
        while len(codes) < len(ids) - device_cameras.STILL_FETCHES and time.monotonic() < deadline:
            time.sleep(0.05)
        # every request past the cap answered while the four fetches still hang on the camera proxy (none waits for them)
        assert len(codes) >= len(ids) - device_cameras.STILL_FETCHES and set(codes) == {503}
        gate.set()
        for t in threads:
            t.join(20)
        assert peak <= device_cameras.STILL_FETCHES == 4, peak
        assert per_entity.get("camera.door_0", 0) <= 1, "one fetch per camera at a time"
        assert len(codes) == len(ids) and set(codes) <= {200, 503} and codes.count(503) >= len(ids) - 4
    device_cameras._reset_for_tests()
