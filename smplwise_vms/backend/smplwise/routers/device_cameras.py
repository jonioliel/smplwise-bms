"""The camera card of the area screens (owner 2026-09-30): what a card's source resolves to and which cameras may be offered.

- `GET /devices/camera-card/sources` - the cameras the caller may offer in a card: NVR channels they may watch (video.live
  with the camera scope of services/access.py, grouped by recorder) and the Home Assistant cameras they may see
  (devices.read scope), each with how it will play (`live` through the existing relay, or `still_only`).
- `GET /devices/camera-card/resolve?kind=nvr&recorder_id=&channel=` / `?kind=ha&entity_id=` - one card's source for THIS
  caller: `live` (with the catalogue camera to stream), `still_only`, `forbidden`, `missing` or `disabled`. A Home
  Assistant camera that is one of the NVR's own channels resolves to that catalogue camera (services/camera_cards.py).
- `GET /devices/camera-card/still?entity_id=` - a picture of a Home Assistant camera that is NOT an NVR channel (the
  card's `still_only` state), through HA's camera proxy, cached for max(10 s, snapshots.max_age_s). SEC-2590-FIXES (security
  review 2.59 finding 4): one fetch per entity at a time and at most STILL_FETCHES in flight in all; a request that cannot get
  either within STILL_WAIT_S serves the stored picture (X-Snapshot-Stale) or a retryable 503 (Retry-After) instead of holding
  a worker thread for up to 15 s on HA's camera proxy.

- `PUT|DELETE /devices/camera-card/ha-live/{entity_id}` - show ONE standalone Home Assistant camera as live video / stop
  (`sources.configure`; owner-triggered per camera, off by default; services/ha_camera_streams.py). Such a camera resolves to
  `ha_live` and plays through `WS /media/live-ha/{entity_id}/ws`.

The stream itself is never served here: it stays behind `WS /media/live/{camera_id}/ws` (NVR channels) or
`WS /media/live-ha/{entity_id}/ws` (enabled standalone cameras) - authorized, capped, audited. The only go2rtc write here is
the enable / disable of one `smplwise_ha_<slug>` stream; no answer exposes a token, a source URL or a host."""
from __future__ import annotations

import hashlib
import sqlite3
import threading
import time
from typing import Any, Literal

from fastapi import APIRouter, Depends, Path, Query, Request
from fastapi.responses import Response

from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn, settings_of
from ..db import unlocked
from ..errors import ApiError, not_found
from ..rbac import INSTALLATION, Principal, require
from ..services import camera_cards as cc
from ..services import ha_camera_streams as hls
from ..services import ha_client, ha_scope
from ..services.page_sources import require_recorder
from ..services.settings_store import setting_value
from ._common import rid as _rid
from ..test_reset import register_reset

router = APIRouter()
STILL_MIN_AGE_S = 10
# SEC-2590-FIXES finding 4: HA camera-proxy fetches in flight (all entities together) and how long a request waits for its turn
STILL_FETCHES = 4
STILL_WAIT_S = 0.2
_STILL_LOCKS: dict[str, threading.Lock] = {}  # entity id -> its single flight
_STILL_GUARD = threading.Lock()
_STILL_SLOTS = threading.BoundedSemaphore(STILL_FETCHES)


def _still_lock(entity_id: str) -> threading.Lock:
    with _STILL_GUARD:
        lock = _STILL_LOCKS.get(entity_id)
        if lock is None:
            lock = _STILL_LOCKS[entity_id] = threading.Lock()
        return lock


@router.get("/devices/camera-card/sources")
def sources(request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    ha_scope.scoped_rows(conn, principal, cc.READ, [])  # the audited 403 without devices.read anywhere
    return cc.eligible(conn, principal, ha_live_ready=bool(settings_of(request).go2rtc_url))


@router.get("/devices/camera-card/resolve")
def resolve(
    request: Request,
    kind: Literal["nvr", "ha"],
    recorder_id: str | None = Query(None, pattern=cc.RECORDER_ID_RE.pattern),
    channel: int | None = Query(None, ge=1, le=256),
    entity_id: str | None = Query(None, pattern=cc.HA_CAMERA_RE.pattern),
    principal: Principal = Depends(current_principal_ro),
    conn: sqlite3.Connection = Depends(get_read_conn),
) -> dict[str, Any]:
    ha_scope.scoped_rows(conn, principal, cc.READ, [])
    if kind == "nvr" and (recorder_id is None or channel is None):
        raise ApiError(422, "validation", "מקור מצלמה חסר.", details={"fields": ["recorder_id", "channel"]})
    if kind == "ha" and entity_id is None:
        raise ApiError(422, "validation", "מקור מצלמה חסר.", details={"fields": ["entity_id"]})
    source = {"kind": kind, "recorder_id": recorder_id, "channel": channel} if kind == "nvr" else {"kind": kind, "entity_id": entity_id}
    return cc.resolve(conn, principal, source, ha_live=bool(settings_of(request).go2rtc_url))


@router.put("/devices/camera-card/ha-live/{entity_id}")
def enable_ha_live(request: Request, entity_id: str = Path(..., pattern=cc.HA_CAMERA_RE.pattern), principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Show ONE standalone Home Assistant camera as live video (owner-triggered, per camera; nothing is enabled by default).
    Least privilege: `sources.configure` - the permission that already governs writing go2rtc streams (`POST /media/streams/sync`);
    the layout permission (`system.configure`) is not enough, so someone who only arranges screens cannot turn a camera's
    credentials into a stream. The source is read through the bridge and written to go2rtc; the answer never carries it."""
    require(conn, principal, "sources.configure", INSTALLATION)
    require_recorder(conn, principal, None, "sources.configure")
    if not cc.entity_visible(conn, principal, entity_id):
        raise not_found("המצלמה לא נמצאה.")
    return hls.enable(conn, settings_of(request), principal, entity_id, _rid(request))


@router.delete("/devices/camera-card/ha-live/{entity_id}")
def disable_ha_live(request: Request, entity_id: str = Path(..., pattern=cc.HA_CAMERA_RE.pattern), principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Stop showing the camera live: the opt-in is removed and its go2rtc stream deleted (`sources.configure`, like enabling)."""
    require(conn, principal, "sources.configure", INSTALLATION)
    require_recorder(conn, principal, None, "sources.configure")
    return hls.disable(conn, settings_of(request), principal, entity_id, _rid(request))


@router.get("/devices/camera-card/still")
def still(request: Request, entity_id: str = Query(..., pattern=cc.HA_CAMERA_RE.pattern), principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> Response:
    """The picture of a Home Assistant camera that is not an NVR channel. Needs video.live installation-wide (no camera
    scope exists for it) and devices.read on the entity; a camera that IS an NVR channel is served by
    `GET /cameras/{id}/snapshot.jpg` under its own camera scope, never here (409)."""
    require(conn, principal, cc.LIVE, INSTALLATION)
    require_recorder(conn, principal, None, cc.LIVE)  # PAGE-ACCESS-2770-SWEEP: the line of the cameras without a recorder
    if not cc.entity_visible(conn, principal, entity_id) or cc._entity(conn, entity_id) is None:
        raise not_found("המצלמה לא נמצאה.")
    if entity_id in cc.link_ha_cameras(conn):
        raise ApiError(409, "camera_is_nvr_channel", "המצלמה הזו היא ערוץ של ה־NVR: התמונה שלה מגיעה משם.")
    settings = settings_of(request)
    max_age = max(STILL_MIN_AGE_S, int(setting_value(conn, "snapshots.max_age_s")))
    folder = settings.data_dir / "snapshots"
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / f"ha-{hashlib.sha256(entity_id.encode()).hexdigest()[:16]}.img"
    have = path.exists()
    if not have or time.time() - path.stat().st_mtime >= max_age:
        from .cameras import _write_atomic, busy_answer, snapshot_busy

        try:
            with unlocked(conn):
                lock = _still_lock(entity_id)
                if not lock.acquire(timeout=STILL_WAIT_S):  # another request of this camera is fetching
                    raise snapshot_busy()
                try:
                    if not (path.exists() and time.time() - path.stat().st_mtime < max_age):  # not refreshed while this one waited
                        if not _STILL_SLOTS.acquire(timeout=STILL_WAIT_S):
                            raise snapshot_busy()
                        try:
                            data, _media = ha_client.camera_image(settings, entity_id)
                        finally:
                            _STILL_SLOTS.release()
                        _write_atomic(path, data)  # replaced whole: a reader never gets a cut file
                finally:
                    lock.release()
        except ApiError as exc:
            if not have or not path.exists():
                if exc.code == "snapshot_busy":
                    return busy_answer(request, conn, principal, exc)
                raise
            return _image(path.read_bytes(), {"Cache-Control": "private, max-age=10", "X-Snapshot-Stale": "true", "X-Snapshot-Error": exc.code})
    age = int(time.time() - path.stat().st_mtime)
    return _image(path.read_bytes(), {"Cache-Control": f"private, max-age={max(1, max_age - age)}", "X-Snapshot-Age": str(age)})


def _image(data: bytes, headers: dict[str, str]) -> Response:
    return Response(data, media_type="image/jpeg" if data.startswith(ha_client.JPEG_MAGIC) else "image/png", headers=headers)


def _reset_for_tests() -> None:
    """Test seam: puts the module-level tables back to what a freshly started process has (smplwise.test_reset; product code never calls it)."""
    global _STILL_SLOTS
    _STILL_LOCKS.clear()
    _STILL_SLOTS = threading.BoundedSemaphore(STILL_FETCHES)


register_reset(__name__, ("_STILL_LOCKS", "_STILL_SLOTS"), _reset_for_tests)  # SEC-2590-FIXES: module-level tables (tests/test_singletons_registered.py)
