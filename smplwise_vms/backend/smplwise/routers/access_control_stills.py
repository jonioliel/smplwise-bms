"""WisKey tab: a station camera's still, grabbed through go2rtc and cached on disk (`access.read`).

CR-SPLIT-ACCESS-CONTROL-2440 (review 05:P2-08): moved unchanged out of routers/access_control.py, which still exports every name."""
from __future__ import annotations

import hashlib
import os
import sqlite3
import time
import uuid
from pathlib import Path as FilePath
from typing import Any

from fastapi import APIRouter, Depends, Path, Request
from fastapi.responses import Response

from ..auth import get_read_conn, settings_of
from ..db import unlocked
from ..errors import ApiError
from ..rbac import Principal
from ..services import go2rtc as g2, intercom_authority as ia, intercom_sync
from ..services import station_camera_source as scs
from ..services.page_sources import require_recorder
from .access_control_base import MAX_STATION_ID, READ, _reader_ro, log
from ..services.settings_store import setting_value
from ..error_text import tpl

router = APIRouter()


# ---------------------------------------------------------------- station camera stills (access.read), through go2rtc

def _still_path(settings: Any, station_id: str) -> FilePath:
    folder = settings.data_dir / "snapshots" / "intercom"
    folder.mkdir(parents=True, exist_ok=True)
    return folder / f"{hashlib.sha256(station_id.encode()).hexdigest()[:32]}.jpg"


@router.get("/intercom/stations/{station_id}/camera-snapshot.jpg")
def camera_snapshot(
    request: Request,
    principal: Principal = Depends(_reader_ro),
    conn: sqlite3.Connection = Depends(get_read_conn),
    station_id: str = Path(min_length=1, max_length=MAX_STATION_ID),
) -> Response:
    """A still of the station's camera for the entry center's door cards (WisKey's own overview shows one per station,
    `.live=${false}`). Read-only, `access.read` like the rest of the overview. The owner's rule is that all video goes
    through go2rtc: the frame comes from go2rtc's /api/frame.jpeg, which pulls the station's own RTSP stream (host from
    the served WisKey copy, credentials from SMPLWISE - wiskey_camera.credentials). Home Assistant is never asked for
    the picture. Cached in /data for `snapshots.max_age_s` and served like the NVR snapshot (routers/cameras.py): a
    stale copy with X-Snapshot-Stale / X-Snapshot-Error when no new frame can be had, else the error itself.
    AKUVOX-MEDIA-2700 (services/station_camera_source.py): the station's own stream follows the RTSP route WisKey publishes
    (`media.rtsp`), else the path of its maker (Akuvox `/live/ch00_0`) - a published still route is not used - after the
    camera-source policy and the foreign-stream rule (`422 source_not_allowed` / `source_not_supported` otherwise, a code only);
    a station WisKey sent no host for is pulled by go2rtc from its Home Assistant camera's stream source, read through the
    bridge - the picture itself still comes from go2rtc, never from Home Assistant.
    STATION-AKUVOX-NO-ACCOUNT-2780: so is a station WisKey sent a host for while no Arx account applies to it.

    Errors: 404 `intercom_station_not_found` / `intercom_no_camera`; 503 `ha_not_configured` / `intercom_unavailable`
    (no served copy), `intercom_camera_host_unknown`, `source_not_configured` (a host, but no account and no Home Assistant path), `media_not_configured`
    (no go2rtc), `intercom_camera_bridge_too_old`, `intercom_camera_needs_admin` (the Home Assistant path),
    `intercom_camera_no_media_route` (AKUVOX-MEDIA-NOMEDIA-2700: WisKey publishes no media route for the station now) - these
    configuration gaps are answered before any cached copy is looked at - and, with no cached copy,
    `intercom_station_offline`, `media_unavailable` / `media_error` / `snapshot_unavailable` from go2rtc, and on the Home
    Assistant path the bridge's refusal codes (`ha_admin_required`, `source_not_allowed`, ...) and
    `intercom_camera_source_unavailable` (the station's delay after a read or failures in a row - `details.retry_after_s` - or the
    reads' budget - `details.reason` `budget`; retry later)."""
    settings = settings_of(request)
    state, overview = intercom_sync.SYNC.served(settings)
    if overview is None:
        if state == "ha_not_configured":
            raise ApiError(503, "ha_not_configured", "אין גישה לתשתית המערכת, ולכן אין נתוני WisKey ואין תמונת מצלמה.")
        raise ApiError(503, "intercom_unavailable", "נתוני WisKey אינם זמינים כרגע, ולכן אין תמונת מצלמה.", retryable=True, details={"state": state})
    station = next((s for s in overview.get("stations", []) if s["id"] == station_id), None)
    if station is None or not ia.Authority(conn, principal).station(READ, station_id):  # CR-036 S3: off the chain = not found
        raise ApiError(404, "intercom_station_not_found", "העמדה לא נמצאה ב־WisKey.")
    require_recorder(conn, principal, None, "video.live")  # PAGE-ACCESS-2770-SWEEP: the line of the cameras without a recorder
    return station_still(settings, conn, principal, station)


def station_still(settings: Any, conn: sqlite3.Connection, principal: Principal, station: dict[str, Any], since: float | None = None) -> Response:
    """The still itself, for a caller whose right to it the route has already decided. `since` (epoch seconds): a kept copy that is older
    than this is not served, neither as fresh nor as the last one known (CALL-ON-WALL-KIOSK-2830: the visitor before this one)."""
    station_id = station["id"]
    if not station.get("camera_entity"):
        raise ApiError(404, "intercom_no_camera", tpl("לעמדה {name} אין מצלמה ב־WisKey.", name=station['name']))
    from ..services import wiskey_auto_install as wai

    if station.get("online") and wai.switch_on(conn):
        # WISKEY-R3-2272: with the installation switch on the door cards get the installed WisKey still first (the frontend keeps
        # this URL; `GET /access-control/stations/{id}/thumbnail.jpg` serves the same still) - never cached, never stale
        with unlocked(conn):
            installed = wai.route_snapshot(settings, station_id)
        if installed is not None:
            return Response(installed[0], media_type=installed[1], headers={"Cache-Control": "private, no-store", "X-Snapshot-Stale": "false"})
    # AKUVOX-MEDIA-2700 review N2: a station id that would not give a plain station stream name is a 422 code on both paths, never a 500
    name = scs.stream_name(station)
    if scs.direct(conn, settings, station_id):  # a host of its own (not a contract row without a media route) and an account for it
        # AKUVOX-MEDIA-2700: the station's own source - WisKey's published RTSP route first, else the path of the station's maker on
        # port 554 (Akuvox /live/ch00_0, else Hikvision's); refused here when the camera-source policy refuses it (a 422 code, never the value)
        source = scs.host_still_source(conn, settings, station_id)  # built from one copy of WisKey's reply, the rule checked again there

        def grab(client: g2.Go2rtc) -> bytes:
            scs.admit(client, name, source)  # the foreign-stream rule, right before go2rtc may be given the source
            return client.frame_jpeg(name, source)
    else:
        # AKUVOX-MEDIA-2700: no host from WisKey - the station's Home Assistant camera through the bridge (no Arx credential needed);
        # these gaps (no way through Home Assistant, a bridge too old, nobody who may read the source) come before any cached copy.
        # AKUVOX-MEDIA-NOMEDIA-2700: the same for a contract row without a media route (`intercom_camera_no_media_route` without one);
        # STATION-AKUVOX-NO-ACCOUNT-2780: and for a host without an Arx account (`source_not_configured` without one)
        scs.require_ha(conn, settings, station)
        scs.require_reader(conn, settings, station, principal)

        def grab(client: g2.Go2rtc) -> bytes:
            return scs.frame(conn, settings, station, principal)
    client = g2.Go2rtc(settings)
    max_age = setting_value(conn, "snapshots.max_age_s")
    path = _still_path(settings, station_id)
    cached = _read_still(path)
    if cached is not None and since is not None and cached[1] < since:
        cached = None
    if cached is not None and time.time() - cached[1] < max_age:
        age = int(time.time() - cached[1])
        return Response(cached[0], media_type="image/jpeg", headers={"Cache-Control": f"private, max-age={max(1, max_age - age)}", "X-Snapshot-Age": str(age)})
    try:
        if not station["online"]:
            raise ApiError(503, "intercom_station_offline", tpl("העמדה {name} אינה מחוברת, ולכן אין ממנה תמונה עדכנית.", name=station['name']))
        with unlocked(conn):
            data = grab(client)
    except ApiError as exc:
        if cached is None:
            raise
        return Response(cached[0], media_type="image/jpeg", headers={"Cache-Control": "private, max-age=10", "X-Snapshot-Stale": "true", "X-Snapshot-Error": exc.code})
    _store_still(path, data)
    return Response(data, media_type="image/jpeg", headers={"Cache-Control": f"private, max-age={max_age}", "X-Snapshot-Age": "0"})


def _read_still(path: FilePath) -> tuple[bytes, float] | None:
    """The cached still and its time, read once; None when there is none (an override change may drop it any time)."""
    try:
        mtime = path.stat().st_mtime
        return path.read_bytes(), mtime
    except OSError:
        return None


def _store_still(path: FilePath, data: bytes) -> None:
    """Best effort: a temp file of this request's own (two cache misses for one station never share one - security
    review S2), then an atomic replace. The frame is served from memory either way; a replace that fails (Windows
    refuses to replace a file another request is reading at that moment) only skips caching this one."""
    tmp = path.with_name(f"{path.stem}.{uuid.uuid4().hex}.tmp")
    try:
        tmp.write_bytes(data)
        os.replace(tmp, path)
    except OSError as exc:
        log.debug("camera still not cached (%s)", type(exc).__name__)
    finally:
        tmp.unlink(missing_ok=True)
