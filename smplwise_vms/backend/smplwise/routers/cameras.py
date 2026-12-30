"""Camera registry: stable local ids per (recorder, channel), aliases and order kept locally (T013),
discovery by a read-only ISAPI sync that never renames anything on the device.

CR-024 (multi-NVR): every camera carries its `recorder_id`; device calls use the camera's own recorder
(recorder_scope.camera_settings). `GET /cameras` takes `?recorder_id=` and lists the recorders that have visible cameras
(`recorders`, id + name only - for the operator screens' recorder filter); cameras of a REMOVED recorder are never listed
(owner decision: disabled and invisible, history kept). `POST /cameras/sync` and `POST /cameras` take `recorder_id`
(default: every active recorder / the first recorder)."""
from __future__ import annotations

import contextlib
import datetime as dt
import sqlite3
import threading
import time
from typing import Any

from fastapi import APIRouter, Depends, Query, Request
from pydantic import BaseModel, ConfigDict, Field

from fastapi.responses import Response

from ..audit import audit
from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn, settings_of
from ..db import unlocked, new_id, now_iso
from ..errors import ApiError, not_found
from ..i18n import lang_of, localize
from ..mode import ensure_nvr  # NVR-less mode: 409 nvr_not_configured
from ..rbac import INSTALLATION, Principal, authorize, require
from ..recorder_scope import PRIMARY, camera_settings, ready_ids, settings_for
from ..services import autosync, nvr, stream_codecs
from ..services import cameras_store as store
from ..services import default_names as dn
from ..services.ttl_cache import TtlCache
from ..services.access import camera_scope, require_camera, visible_camera_ids
from ..services.page_sources import Sources
from ._common import rid as _rid
from .anchors import camera_row
from .settings import read_settings
from ..services.settings_store import setting_value
from ..wire import cameras as W
from ..wire import wire
from ..test_reset import register_reset

router = APIRouter()

DEFAULT_RECORDER = PRIMARY


def _ensure_recorder(conn: sqlite3.Connection, name: str | None = None, model: str | None = None, firmware: str | None = None, lang: str = "he") -> None:
    """The first recorder's row. I18N-DEFAULT-NAMES-2490 (owner N53): without a name its default is made in `lang`, the interface
    language of the person registering the camera; an existing row keeps its name (cameras_store.ensure_recorder never renames)."""
    store.ensure_recorder(conn, DEFAULT_RECORDER, name or dn.name("recorder.primary", lang), model, firmware, now_iso(), now_iso())


def disambiguate(cameras: list[dict[str, Any]], recorder_names: dict[str, str] | None = None) -> list[dict[str, Any]]:
    """Two channels with the same NVR name (the lab has "כניסה M1" twice) are told apart by their channel number in
    every list, wall and selector; an alias set in the VMS wins as before (live review F24). CR-024: when the same name
    sits on two recorders, the recorder's name is added too ("שער · NVR מחסן · ערוץ 1")."""
    seen: dict[str, int] = {}
    recorders_of: dict[str, set[str]] = {}
    for c in cameras:
        seen[c["name"]] = seen.get(c["name"], 0) + 1
        recorders_of.setdefault(c["name"], set()).add(str(c.get("recorder_id") or PRIMARY))
    for c in cameras:
        if seen[c["name"]] > 1:
            if len(recorders_of[c["name"]]) > 1 and recorder_names:
                rec = recorder_names.get(str(c.get("recorder_id") or PRIMARY)) or str(c.get("recorder_id"))
                c["name"] = f"{c['name']} · {rec} · ערוץ {c['channel']}"
            else:
                c["name"] = f"{c['name']} · ערוץ {c['channel']}"
    return cameras


def removed_recorders(conn: sqlite3.Connection) -> set[str]:
    """CR-024: recorders removed by an administrator - their cameras are left out of every camera list (history kept)."""
    try:
        return {r[0] for r in store.removed_recorder_rows(conn)}
    except sqlite3.OperationalError:  # a database before 0055
        return set()


def recorder_names(conn: sqlite3.Connection) -> dict[str, str]:
    return {r["id"]: r["name"] for r in store.recorder_name_rows(conn)}


def recorder_vendors(conn: sqlite3.Connection) -> dict[str, str]:
    try:
        return {r["id"]: r["vendor"] or "" for r in store.recorder_vendor_rows(conn)}
    except sqlite3.OperationalError:  # a database without the column
        return {}


def frigate_live_kinds(settings: Any, rows: list[sqlite3.Row]) -> dict[str, str]:
    """TKFRIGLIVE: camera id -> `stream` | `still` for the cameras of a Frigate recorder, from the cached discovery only (no I/O):
    `stream` when the camera has a Frigate restream Arx may pull (frigate_restream), else `still`. A recorder never discovered
    since start-up is left out, so the screens ask the recorder's status as before."""
    from ..services.recorders import frigate_io
    from ..services.recorders import frigate_restream as frs
    from ..services.recorders.frigate import FrigateAdapter

    out: dict[str, str] = {}
    for rid in sorted({r["recorder_id"] for r in rows}):
        try:
            rs = settings_for(settings, rid)
            if not frigate_io.handles(rs):
                continue
            doc = FrigateAdapter(rid, rs).cached_discovery()
        except Exception:  # noqa: BLE001 - the list never fails for this hint
            continue
        if doc is None:
            continue
        plan = frs.live_plan(rs, doc)
        for r in rows:
            if r["recorder_id"] == rid:
                out[r["id"]] = "stream" if (r["source_ref"] if "source_ref" in r.keys() else None) in plan else "still"
    return out


def _camera_floors(conn: sqlite3.Connection, principal: Principal, cam_ids: set[str], everything: bool) -> tuple[dict[str, list[str]], list[dict[str, str]]]:
    """CAMWALL-SCALE-2590 (owner 08.12): the wall's area filter - camera id -> the floors it is placed on (its own map anchors), and those
    floors in building / level order. A caller who does not read every camera gets only the floors he reads (a binding on the floor, or
    through his cameras): the name of another floor is not his. Never fails the list."""
    from ..services.access import floor_reach

    try:
        rows = store.camera_floor_anchors(conn)  # CR-ROUTER-SQL-2450: the statement lives in the store module
    except sqlite3.OperationalError:
        return {}, []
    rows = [r for r in rows if r["resource_id"] in cam_ids]
    ok: dict[str, bool] = {}
    for r in rows:
        fid = r["floor_id"]
        if fid not in ok:
            ok[fid] = everything or floor_reach(conn, principal, fid) is not None
    by_cam: dict[str, list[str]] = {}
    floors: dict[str, Any] = {}
    for r in rows:
        if not ok[r["floor_id"]]:
            continue
        ids = by_cam.setdefault(r["resource_id"], [])
        if r["floor_id"] not in ids:
            ids.append(r["floor_id"])
        floors[r["floor_id"]] = r
    multi = len({r["building_id"] for r in floors.values()}) > 1
    order = sorted(floors.values(), key=lambda r: (r["b_order"] or 0, r["building_name"] or "", -(r["level"] or 0), r["sort_order"] or 0, r["floor_name"]))
    return by_cam, [{"id": r["floor_id"], "name": f"{r['building_name']} · {r['floor_name']}" if multi and r["building_name"] else r["floor_name"]} for r in order]


def _camera_rooms(conn: sqlite3.Connection, principal: Principal, cam_ids: list[str], standalone: dict[str, str | None], floor_ids: list[str]) -> tuple[dict[str, str], list[dict[str, Any]]]:
    """WALL-ROOMS-2630: the wall's rooms - camera id -> its room (services/camera_rooms: the manual choice, the area of a camera without a
    recorder, the area of its home-platform camera entity), and those rooms in the area registry's order, each with our floor when the
    caller was given that floor. Never fails the list."""
    from ..services import camera_rooms, floor_sub_areas

    known = camera_rooms.known_areas(conn)
    room_of = {cid: area for cid, (area, _source) in camera_rooms.resolve(conn, cam_ids, standalone=standalone, known=known).items()}
    return room_of, camera_rooms.room_refs(conn, room_of.values(), floor_ids, known=known, names=floor_sub_areas.Names(conn, principal, "map.read"))


@router.get("/cameras", **wire(W.CameraList))
def list_cameras(request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn),
                 recorder_id: str | None = Query(None, max_length=40)) -> dict[str, Any]:
    """Cameras the caller may see: everything for installation-wide readers, otherwise only cameras
    anchored on floors the caller can read. CR-024: `recorder_id` filters by recorder; cameras of a removed recorder are
    never listed; `recorders` names the recorders of the visible cameras (for a recorder filter, shown when there are 2+)."""
    gone = removed_recorders(conn)
    rows = [r for r in store.cameras_in_order(conn) if r["recorder_id"] not in gone]
    ids = visible_camera_ids(conn, principal, "map.read")
    visible = rows if ids is None else [r for r in rows if r["id"] in ids]
    names = recorder_names(conn)
    present = sorted({r["recorder_id"] for r in visible}, key=lambda rid: (rid != PRIMARY, rid))
    if recorder_id:
        visible = [r for r in visible if r["recorder_id"] == recorder_id]
    recorder = store.recorder(conn, DEFAULT_RECORDER) if Sources(conn, principal).reaches_recorder(DEFAULT_RECORDER) else None
    live = camera_scope(conn, principal, "video.live")  # one decision for the whole list, not one per camera
    live_ok = {r["id"]: live.allows(r["id"]) for r in visible}
    multi = len(present) > 1
    from ..recorder_scope import is_disabled

    off = {rid for rid in present if is_disabled(rid)}  # CR-024: a disabled recorder's cameras are not offered for live / snapshots
    vendors = recorder_vendors(conn)
    kinds = frigate_live_kinds(settings_of(request), [r for r in visible if vendors.get(r["recorder_id"]) == "frigate"])
    from ..services import camera_sources

    manual = camera_sources.manual_ids(conn)  # CAMERA-STREAM-SOURCES-2410: `video_source` and `standalone` are added, nothing renamed
    areas = camera_sources.areas(conn)
    floor_of, floors = _camera_floors(conn, principal, {r["id"] for r in visible}, ids is None)
    room_of, rooms = _camera_rooms(conn, principal, [r["id"] for r in visible], areas, [f["id"] for f in floors])
    return {
        "cameras": disambiguate([dict(camera_row(r), can_view_live=live_ok[r["id"]] and r["recorder_id"] not in off, recorder_enabled=r["recorder_id"] not in off,
                                      recorder_name=names.get(r["recorder_id"]) if multi else None, **({"live_kind": kinds[r["id"]] if r["id"] not in manual else "stream"} if r["id"] in kinds else {}),
                                      video_source="manual" if r["id"] in manual else "nvr", standalone=r["recorder_id"] == camera_sources.STANDALONE,
                                      **({"area_id": areas.get(r["id"])} if r["recorder_id"] == camera_sources.STANDALONE else {}),
                                      **({"floor_ids": floor_of[r["id"]]} if r["id"] in floor_of else {}),
                                      **({"room_id": room_of[r["id"]]} if r["id"] in room_of else {}))
                                 for r in visible], names),
        # TKFRIGLIVE: `vendor` lets a screen skip what a recorder cannot answer (the NVR system card never asks a Frigate recorder)
        "recorders": [{"id": rid, "name": names.get(rid) or rid, "vendor": vendors.get(rid) or None} for rid in present],
        "recorder": {"id": recorder["id"], "name": recorder["name"], "model": recorder["model"], "firmware": recorder["firmware"], "last_seen_at": recorder["last_seen_at"]} if recorder else None,
        **({"floors": floors} if floors else {}),
        **({"rooms": rooms} if rooms else {}),
        "can_sync": authorize(conn, principal, "sources.configure", INSTALLATION).allowed,
        "media": read_settings(conn),
    }


@router.get("/cameras/{camera_id}/snapshot.jpg")
def snapshot(camera_id: str, request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> Response:
    """Fresh JPEG from the NVR (read-only), cached in /data for `snapshots.max_age_s`; a stale copy is
    served with X-Snapshot-Stale when the NVR is unreachable. Same permission as live video."""
    settings = settings_of(request)
    require_camera(conn, principal, camera_id, "video.live")  # T055: 403 before 404 - an unknown id tells a scoped user nothing
    from ..services import camera_sources

    # CAMERA-STREAM-SOURCES-2410: a camera with its own RTSP address (or without a recorder) is pictured from that address, NVR or not
    cam = camera_sources.with_source(conn, store.camera(conn, camera_id))
    manual = camera_sources.manual_of(cam) is not None
    if not manual:
        ensure_nvr(settings_of(request))  # NVR-less mode: 409 after the permission check
    if not cam:
        raise not_found("המצלמה לא נמצאה.")
    from ..mode import recorder_unavailable
    from ..recorder_scope import is_disabled

    if is_disabled(cam["recorder_id"]):  # CR-024: disabled now - not even a cached picture
        raise recorder_unavailable(cam["recorder_id"])
    max_age = setting_value(conn, "snapshots.max_age_s")
    folder = settings.data_dir / "snapshots"
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / f"{camera_id}.jpg"
    stale_ok = path.exists()
    from ..services.recorders import frigate_io

    rs = camera_settings(settings, cam)
    is_frigate = frigate_io.handles(rs) and not manual
    if is_frigate:  # 2.27.3: a Frigate still is not held for the whole configured age (the screens refresh every ~10 s), and an old copy has a cap
        max_age = frigate_io.file_max_age(max_age)
        stale_ok = stale_ok and frigate_io.stale_servable(now_ts() - path.stat().st_mtime)
    fresh = stale_ok and (now_ts() - path.stat().st_mtime) < max_age
    if not fresh:
        try:
            with unlocked(conn):
                # LOWS-BACKEND-2550 (V-09): one fetch per camera at a time - a wall of tiles opened by several people asks the recorder once,
                # the others wait and serve that answer (or that refusal); the file is replaced whole, never rewritten in place
                asked = time.monotonic()
                with _snapshot_lock(camera_id):
                    done = _SNAP_LAST.get(camera_id)
                    if path.exists() and (now_ts() - path.stat().st_mtime) < max_age:
                        pass  # another request refreshed it while this one waited
                    elif done is not None and done[0] >= asked and done[1] is not None:
                        raise done[1]  # the fetch this request waited for was refused: never ask again in a row
                    else:
                        # CAMWALL-SCALE-2590 review 08.12: at most SNAP_PER_RECORDER fetches from one recorder at a time - a page of 48
                        # stills (or several walls) is a queue of a few, not 48 requests to one NVR at once. SEC-2590-FIXES (security
                        # review 2.59 finding 4): the request thread never queues for that slot - it waits SNAP_SLOT_WAIT_S at most, then
                        # serves the stored picture (X-Snapshot-Stale) or a retryable 503 (Retry-After). Queued requests held the shared
                        # worker pool (40 threads), and with an area of 128 cards every other route (sign-in, alarms, doors) waited.
                        slot = _recorder_slot(None if manual else cam["recorder_id"])
                        if not _take_slot(slot, cam["recorder_id"]):
                            raise snapshot_busy()  # not remembered in _SNAP_LAST: the next request asks the recorder again
                        try:
                            data = _fetch_snapshot(settings, cam, rs, manual)
                        except ApiError as exc:
                            _SNAP_LAST[camera_id] = (time.monotonic(), exc)
                            raise
                        finally:
                            _give_slot(slot)
                        _write_atomic(path, data)
                        _SNAP_LAST[camera_id] = (time.monotonic(), None)
        except ApiError as exc:
            if not stale_ok or not path.exists():
                if exc.code == SNAP_BUSY:
                    return busy_answer(request, conn, principal, exc)
                raise
            return Response(path.read_bytes(), media_type="image/jpeg", headers={"Cache-Control": "private, max-age=10", "X-Snapshot-Stale": "true", "X-Snapshot-Error": exc.code,
                                                                                 "X-Snapshot-Age": str(int(now_ts() - path.stat().st_mtime))})
    age = int(now_ts() - path.stat().st_mtime)
    return Response(path.read_bytes(), media_type="image/jpeg", headers={"Cache-Control": f"private, max-age={max(1, int(max_age) - age)}", "X-Snapshot-Age": str(age)})


# LOWS-BACKEND-2550 (V-09): the per-camera single flight of the snapshot fetch, and when the last fetch of each camera ended (and how)
_SNAP_LOCKS: dict[str, threading.Lock] = {}
_SNAP_LAST: dict[str, tuple[float, ApiError | None]] = {}
_SNAP_GUARD = threading.Lock()


def _snapshot_lock(camera_id: str) -> threading.Lock:
    with _SNAP_GUARD:
        lock = _SNAP_LOCKS.get(camera_id)
        if lock is None:
            lock = _SNAP_LOCKS[camera_id] = threading.Lock()
        return lock


# CAMWALL-SCALE-2590 review 08.12: snapshot fetches in flight per recorder (a camera with its own address has no recorder to protect)
SNAP_PER_RECORDER = 4
_SNAP_RECORDER: dict[str, threading.BoundedSemaphore] = {}


# SEC-2590-FIXES (security review 2.59 finding 4): how long a request waits for a recorder's slot before it answers without a new picture,
# and the Retry-After of that answer when no stored picture exists
SNAP_SLOT_WAIT_S = 0.2
SNAP_RETRY_AFTER_S = 2
SNAP_BUSY = "snapshot_busy"


def snapshot_busy() -> ApiError:
    return ApiError(503, SNAP_BUSY, "המקליט עסוק בתמונות אחרות. התמונה תיטען שוב בעוד רגע.", retryable=True,
                    details={"retry_after_s": SNAP_RETRY_AFTER_S})


def busy_answer(request: Request, conn: sqlite3.Connection, principal: Principal, exc: ApiError) -> Response:
    """The retryable 503 of a snapshot that could not get a slot in time and has no stored picture: the error envelope (in the reader's
    language) with `Retry-After`. Never cached."""
    from fastapi.responses import JSONResponse

    return JSONResponse(status_code=503, content=exc.payload(_rid(request) or "", lang_of(conn, principal)),
                        headers={"Retry-After": str(SNAP_RETRY_AFTER_S), "Cache-Control": "no-store"})


SNAP_WAITERS = 4  # requests that may wait for one recorder's slot at the same time; past them a request does not wait at all
_SNAP_WAITING: dict[str, int] = {}


def _take_slot(slot: Any, recorder_id: str | None = None) -> bool:
    """A recorder slot within SNAP_SLOT_WAIT_S (a camera with its own address has none to take). Only SNAP_WAITERS requests wait for
    one recorder at a time; any further one answers at once, so 128 cards cost the worker pool 4 x 0.2 s, not 124 x 0.2 s."""
    if isinstance(slot, contextlib.nullcontext):
        return True
    if slot.acquire(blocking=False):
        return True
    key = recorder_id or ""
    with _SNAP_GUARD:
        if _SNAP_WAITING.get(key, 0) >= SNAP_WAITERS:
            return False
        _SNAP_WAITING[key] = _SNAP_WAITING.get(key, 0) + 1
    try:
        return bool(slot.acquire(timeout=SNAP_SLOT_WAIT_S))
    finally:
        with _SNAP_GUARD:
            left = _SNAP_WAITING.get(key, 1) - 1
            if left > 0:
                _SNAP_WAITING[key] = left
            else:
                _SNAP_WAITING.pop(key, None)


def _give_slot(slot: Any) -> None:
    if not isinstance(slot, contextlib.nullcontext):
        slot.release()


def _recorder_slot(recorder_id: str | None) -> Any:
    if not recorder_id:
        return contextlib.nullcontext()
    with _SNAP_GUARD:
        sem = _SNAP_RECORDER.get(recorder_id)
        if sem is None:
            sem = _SNAP_RECORDER[recorder_id] = threading.BoundedSemaphore(SNAP_PER_RECORDER)
        return sem


def _fetch_snapshot(settings: Any, cam: Any, rs: Any, manual: bool) -> bytes:
    from ..services import camera_sources
    from ..services.recorders import frigate_io, vendor_io

    if manual:  # CAMERA-STREAM-SOURCES-2410: one frame of the manual source's own stream (by name; the health records it)
        return camera_sources.snapshot(settings, cam)
    if frigate_io.handles(rs):  # NN5 F1: the latest frame of a Frigate camera through its adapter (credentials stay server-side)
        return frigate_io.snapshot(rs, cam["recorder_id"], cam["source_ref"] or str(cam["channel"]))
    return vendor_io.snapshot(rs, cam["recorder_id"], cam["channel"]) if vendor_io.handles(rs) else nvr.fetch_snapshot(rs, cam["channel"])


def refresh_still(settings: Any, conn: sqlite3.Connection, camera_id: str) -> bool:
    """SITE-HANDOVER-2640: ONE new picture of a camera into the snapshot cache (`<data>/snapshots/<camera>.jpg`) for a report, through
    this route's own path: the camera's source rule, the disabled-recorder rule, the per-camera single flight and the per-recorder slot
    (never more than SNAP_PER_RECORDER fetches from one recorder, never a queue). True = a new picture was written; False = not asked
    (NVR-less, disabled, busy, nothing to ask) or the recorder gave none. Never raises for a device problem. The CALLER checks the
    caller's permission on the camera first (video.live), exactly as the route does."""
    from ..recorder_scope import is_disabled
    from ..services import camera_sources

    cam = camera_sources.with_source(conn, store.camera(conn, camera_id))
    if not cam or is_disabled(cam["recorder_id"]):
        return False
    manual = camera_sources.manual_of(cam) is not None
    try:
        if not manual:
            ensure_nvr(settings)
        folder = settings.data_dir / "snapshots"
        folder.mkdir(parents=True, exist_ok=True)
        rs = camera_settings(settings, cam)
        with unlocked(conn), _snapshot_lock(camera_id):
            slot = _recorder_slot(None if manual else cam["recorder_id"])
            if not _take_slot(slot, cam["recorder_id"]):
                return False
            try:
                data = _fetch_snapshot(settings, cam, rs, manual)
            finally:
                _give_slot(slot)
            _write_atomic(folder / f"{camera_id}.jpg", data)
            _SNAP_LAST[camera_id] = (time.monotonic(), None)
        return True
    except ApiError:
        return False
    except Exception as e:  # noqa: BLE001 - a report never fails because one camera did not answer
        import logging

        # the error's kind only: a device error text can carry an address (docs/security: no address in the log)
        logging.getLogger("smplwise.cameras").info("report snapshot of %s failed (%s)", camera_id, type(e).__name__)
        return False


def _write_atomic(path: Any, data: bytes) -> None:
    """The new picture under a temporary name, then one rename over the old one: a reader gets the old file or the new one, never a cut one."""
    import os

    tmp = path.with_name(f".{path.name}.{threading.get_ident()}.tmp")
    try:
        tmp.write_bytes(data)
        os.replace(tmp, path)
    finally:
        if tmp.exists():
            tmp.unlink(missing_ok=True)


def now_ts() -> float:
    import time

    return time.time()


@router.post("/cameras/sync", **wire(W.CameraSync))
def sync_cameras(request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn),
                 recorder_id: str | None = Query(None, max_length=40)) -> dict[str, Any]:
    """Read-only discovery from the NVR: channels, online flag and track ids. Existing aliases/order survive.
    The same discovery also runs automatically at start-up and every few minutes (services/autosync).
    CR-024: `recorder_id` syncs one recorder; without it the first recorder answers as before and every further recorder
    this process runs is synced too (`recorders`: each one's outcome; one failing recorder never fails another)."""
    require(conn, principal, "sources.configure", INSTALLATION)
    settings = settings_of(request)
    ensure_nvr(settings)  # NVR-less mode: 409 after the permission check
    if recorder_id:
        from .recorders import recorder_settings

        recorder_settings(request, conn, recorder_id, principal, "sources.configure")  # 404 for an unknown / removed recorder
        return autosync.sync_cameras(settings, conn, actor=principal, request_id=_rid(request), reason="manual", recorder_id=recorder_id)
    sources = Sources(conn, principal)  # PAGE-ACCESS-2770-SWEEP: "every recorder" = the ones open to the caller
    others = [rid for rid in ready_ids(settings) if rid != PRIMARY and sources.recorder(rid, "sources.configure")]
    if not others:
        sources.require_recorder(PRIMARY, "sources.configure")
        return autosync.sync_cameras(settings, conn, actor=principal, request_id=_rid(request), reason="manual")
    results: dict[str, Any] = {}
    first: dict[str, Any] | None = None
    for rid in ([PRIMARY] if settings_for(settings, PRIMARY).nvr_host and sources.recorder(PRIMARY, "sources.configure") else []) + others:
        try:
            out = autosync.sync_cameras(settings, conn, actor=principal, request_id=_rid(request), reason="manual", recorder_id=rid)
            results[rid] = {"ok": True, **out}
            first = first or out
        except ApiError as exc:
            results[rid] = {"ok": False, "error": exc.code}
    base = first or {"channels": 0, "created": 0, "updated": 0, "recorder": None}
    return {**base, "channels": sum(r.get("channels", 0) for r in results.values()), "created": sum(r.get("created", 0) for r in results.values()),
            "updated": sum(r.get("updated", 0) for r in results.values()), "recorders": results}


class _Body(BaseModel):
    """ADR-019 D2 (ADR019-L14-STRICT-F123-2520): a web-UI body refuses an unknown key (422 `extra_forbidden`, the D1 envelope
    `details.fields` / `problems`) instead of dropping it silently; every screen that sends it builds the body from named keys."""

    model_config = ConfigDict(extra="forbid")


class CameraPatch(_Body):
    alias: str | None = Field(default=None, max_length=120)
    sort_order: int | None = None
    enabled: bool | None = None
    # grid_col_span (T091): how many columns wide this camera's tile is on the all-cameras grid; a hard cap
    # of 4 is a deliberate, sane bound - not configurable.
    grid_col_span: int | None = Field(default=None, ge=1, le=4)
    # wall_hidden: "לא להציג" - the camera is left out of the all-cameras wall and the kiosk pages derived from it;
    # true and false are both real values (false shows it again), None leaves the field alone.
    wall_hidden: bool | None = None


@router.patch("/cameras/{camera_id}", **wire(W.CameraRow))
def update_camera(camera_id: str, body: CameraPatch, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    require(conn, principal, "sources.configure", INSTALLATION)
    Sources(conn, principal).require_camera(camera_id, "sources.configure")
    if not store.camera_exists(conn, camera_id):
        raise not_found("המצלמה לא נמצאה.")
    fields = {k: (int(v) if isinstance(v, bool) else v) for k, v in body.model_dump().items() if v is not None}
    if fields:
        store.patch_camera(conn, camera_id, fields, now_iso())
    audit(conn, actor=principal, action="camera.update", decision="allowed", resource_type="camera", resource_id=camera_id, request_id=_rid(request), details=fields)
    return camera_row(store.camera(conn, camera_id))


class CameraRoomIn(_Body):
    """WALL-ROOMS-2630: the room chosen by hand - a home-platform area id, or null for "no room". The key is required (an empty body is
    not "no room")."""
    area_id: str | None = Field(max_length=120)


@router.get("/cameras/{camera_id}/room", **wire(W.CameraRoom))
def camera_room(camera_id: str, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The camera's room for the editor (WALL-ROOMS-2630): the room shown and why, the automatic room, the stored manual choice, the rooms to choose from."""
    require(conn, principal, "sources.configure", INSTALLATION)  # as every camera edit; before the 404 (an unknown id tells nothing)
    Sources(conn, principal).require_camera(camera_id, "sources.configure")
    if not store.camera_exists(conn, camera_id):
        raise not_found("המצלמה לא נמצאה.")
    from ..services import camera_rooms

    return camera_rooms.detail(conn, camera_id)


@router.put("/cameras/{camera_id}/room", **wire(W.CameraRoom))
def set_camera_room(camera_id: str, body: CameraRoomIn, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Choose the camera's room by hand (a home-platform area, or null = no room); the choice wins over the automatic room."""
    require(conn, principal, "sources.configure", INSTALLATION)
    Sources(conn, principal).require_camera(camera_id, "sources.configure")
    if not store.camera_exists(conn, camera_id):
        raise not_found("המצלמה לא נמצאה.")
    from ..services import camera_rooms

    camera_rooms.set_manual(conn, camera_id, body.area_id, principal.user_id)
    audit(conn, actor=principal, action="camera.room", decision="allowed", resource_type="camera", resource_id=camera_id, request_id=_rid(request),
          details={"area_id": body.area_id, "manual": True})
    return camera_rooms.detail(conn, camera_id)


@router.delete("/cameras/{camera_id}/room", **wire(W.CameraRoom))
def clear_camera_room(camera_id: str, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Back to the automatic room: the manual choice is forgotten (nothing stored is not an error)."""
    require(conn, principal, "sources.configure", INSTALLATION)
    Sources(conn, principal).require_camera(camera_id, "sources.configure")
    if not store.camera_exists(conn, camera_id):
        raise not_found("המצלמה לא נמצאה.")
    from ..services import camera_rooms

    if camera_rooms.clear_manual(conn, camera_id):
        audit(conn, actor=principal, action="camera.room", decision="allowed", resource_type="camera", resource_id=camera_id, request_id=_rid(request),
              details={"area_id": None, "manual": False})
    return camera_rooms.detail(conn, camera_id)


class CameraIn(_Body):
    """Manual registration (no NVR reachable yet): channel number and a local alias. CR-024: `recorder_id` (default the first)."""
    channel: int = Field(ge=1, le=256)
    alias: str = Field(min_length=1, max_length=120)
    recorder_id: str | None = Field(default=None, max_length=40)


@router.post("/cameras", status_code=201, **wire(W.CameraRow))
def create_camera(body: CameraIn, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    require(conn, principal, "sources.configure", INSTALLATION)
    ensure_nvr(settings_of(request))  # NVR-less mode: no NVR channel to register (after the permission check)
    rec = body.recorder_id or DEFAULT_RECORDER
    if rec == DEFAULT_RECORDER:
        Sources(conn, principal).require_recorder(rec, "sources.configure")  # PAGE-ACCESS-2770-SWEEP
        _ensure_recorder(conn, lang=dn.lang_of(conn, principal))
    else:
        from .recorders import recorder_settings

        recorder_settings(request, conn, rec, principal, "sources.configure")  # 404 for an unknown / removed recorder
    existing = store.camera_on_channel(conn, rec, body.channel)
    if existing:
        store.set_alias(conn, existing["id"], body.alias, now_iso())
        cid = existing["id"]
    else:
        cid, now = new_id(), now_iso()
        store.insert_camera(conn, cid, rec, body.channel, body.alias, body.channel, now)
        try:  # CR-024: the vendor key (Hikvision: the channel number) so a later discovery matches this row
            store.set_source_ref(conn, cid, str(body.channel))
        except sqlite3.OperationalError:
            pass
    audit(conn, actor=principal, action="camera.register", decision="allowed", resource_type="camera", resource_id=cid, request_id=_rid(request),
          details={"channel": body.channel, "alias": body.alias, **({"recorder_id": rec} if rec != DEFAULT_RECORDER else {})})
    return camera_row(store.camera(conn, cid))


# ---------------------------------------------------------------- detection zones (T075, read-only)

ZONES = nvr.fetch_detection_zones  # seam for tests
ZONES_TTL_S = 60
_ZONES_CACHE: TtlCache[str, dict[str, Any]] = TtlCache(ZONES_TTL_S, maxsize=512)  # CR-HEALTH-POLLERS (03:F21): bounded, locked


def _motion_caps(request: Request, conn: sqlite3.Connection, channel: int, cam: Any = None) -> dict[str, int] | None:
    """The sensitivity min / max / step the device reports (only for editors; one cached GET per channel)."""
    from ..services import nvr_write

    try:
        with unlocked(conn):
            return nvr_write.motion_capabilities(camera_settings(settings_of(request), cam), channel)
    except ApiError:
        return None


@router.get("/cameras/{camera_id}/zones", **wire(W.CameraZones))
def detection_zones(camera_id: str, request: Request, refresh: bool = False, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The camera's detection configuration as the NVR holds it — motion grid, privacy mask, intrusion regions,
    line-crossing lines — a read (ISAPI GET), cached for a minute, same permission as live video. These are
    polygons in the camera image and have nothing to do with rooms on the floor plan; a browser overlay is not
    an NVR mask and protects no recording. This route never writes: the motion grid, the smart rules
    (`PUT /cameras/{id}/smart`) and the privacy mask have their own verified write routes, each behind the recorder's
    writes switch and the sensitive permission nvr.config.detection."""
    require_camera(conn, principal, camera_id, "video.live")  # T055: 403 before 404 - an unknown id tells a scoped user nothing
    ensure_nvr(settings_of(request))  # NVR-less mode: 409 after the permission check
    cam = store.camera(conn, camera_id)
    if not cam:
        raise not_found("המצלמה לא נמצאה.")
    now = time.time()
    hit = None if refresh else _ZONES_CACHE.entry(camera_id, ZONES_TTL_S)
    if hit:
        data, fetched_at = hit[1], hit[0]
    else:
        with unlocked(conn):
            data = ZONES(camera_settings(settings_of(request), cam), int(cam["channel"]))
        fetched_at = now
        _ZONES_CACHE.put(camera_id, data, at=fetched_at)
    from ..services import nvr_write_guard

    writes = nvr_write_guard.writes_on(camera_settings(settings_of(request), cam))  # CR-NVR-GUARD-2438: the motion grid is a settings change
    return {
        "camera_id": camera_id,
        "channel": int(cam["channel"]),
        "source": "nvr",
        "read_only": True,
        "write_reason": "editing the motion grid needs the sensitive permission nvr.config.detection (custom role); masks and smart rules are still read-only",
        "can_edit_motion": writes and authorize(conn, principal, "nvr.config.detection", INSTALLATION).allowed,
        "writes_enabled": writes,
        "sensitivity_caps": _motion_caps(request, conn, int(cam["channel"]), cam) if authorize(conn, principal, "nvr.config.detection", INSTALLATION).allowed else None,
        "fetched_at": dt.datetime.fromtimestamp(fetched_at, dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "cached": bool(hit),
        **data,
    }


# ---------------------------------------------------------------- capability facts (T045 / T012, read-only)

CAPS = nvr.fetch_capabilities  # seam for tests
CAPS_TTL_S = 300
_CAPS_CACHE: TtlCache[str, dict[str, Any]] = TtlCache(CAPS_TTL_S, maxsize=512)


@router.get("/cameras/{camera_id}/capabilities", **wire(W.CameraCapabilities))
def camera_capabilities(camera_id: str, request: Request, refresh: bool = False, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """What the NVR says this camera can do — PTZ (supported / unsupported / unknown, with the device's reason),
    its preset list, two-way audio (available / disabled / unsupported / unknown). Read-only, cached five minutes,
    same permission as live video. Moving the camera, recalling a preset or talking are device writes: not offered
    in the pilot, and never shown as a fake control. Digital zoom is a browser-side enlargement, not a camera move."""
    require_camera(conn, principal, camera_id, "video.live")  # T055: 403 before 404 - an unknown id tells a scoped user nothing
    ensure_nvr(settings_of(request))  # NVR-less mode: 409 after the permission check
    cam = store.camera(conn, camera_id)
    if not cam:
        raise not_found("המצלמה לא נמצאה.")
    now = time.time()
    hit = None if refresh else _CAPS_CACHE.entry(camera_id, CAPS_TTL_S)
    cached = bool(hit)
    if hit:
        data, fetched_at = hit[1], hit[0]
    else:
        with unlocked(conn):
            data = CAPS(camera_settings(settings_of(request), cam), int(cam["channel"]))
        fetched_at = now
        _CAPS_CACHE.put(camera_id, data, at=fetched_at)
    return {
        "camera_id": camera_id,
        "channel": int(cam["channel"]),
        "source": "nvr",
        "read_only": True,
        "writes": {"ptz_move": "not_offered", "preset_recall": "not_offered", "talk": "not_offered", "reason": "device writes need an explicit approval; nothing is simulated"},
        "digital_zoom": "browser_only",
        "fetched_at": dt.datetime.fromtimestamp(fetched_at, dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "cached": cached,
        **data,
        # CR-008 D7: from the capability registry (the last discovery), not from this request
        "video": localize(_video_facts(conn, cam), lang_of(conn, principal)),  # I18N-BACKEND-2490: the hint in the user's language
    }


def _video_facts(conn: sqlite3.Connection, cam: sqlite3.Row) -> dict[str, Any] | None:
    """The stream encodings the discovery stored for this camera, with the settings hint when the main stream will not
    play over WebRTC (Hebrew, the NVR menu path when deviceInfo names the model)."""
    enc = stream_codecs.encoding_of(cam)
    if not enc:
        return None
    hint = stream_codecs.main_hint(stream_codecs.camera_name(cam), int(cam["channel"]), enc.get("main"), stream_codecs.recorder_model(conn, cam["recorder_id"]))
    return {**enc, "hint": hint}


def _reset_for_tests() -> None:
    """Test seam: puts the module-level tables back to what a freshly started process has (smplwise.test_reset; product code never calls it)."""
    _CAPS_CACHE.clear()
    _ZONES_CACHE.clear()
    _SNAP_LOCKS.clear()
    _SNAP_LAST.clear()
    _SNAP_RECORDER.clear()
    _SNAP_WAITING.clear()


register_reset(__name__, ("_CAPS_CACHE", "_ZONES_CACHE", "_SNAP_LOCKS", "_SNAP_LAST", "_SNAP_RECORDER", "_SNAP_WAITING"), _reset_for_tests)  # CR-SINGLETONS-REST-2480: module-level tables (tests/test_singletons_registered.py)
