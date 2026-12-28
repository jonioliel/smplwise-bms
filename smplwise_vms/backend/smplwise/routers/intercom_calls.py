"""WISKEY-INBOUND-CALLS-2382: incoming door-station calls - the banner's read, the call log and the banner setting
(services/intercom_calls.py). Its own router and its own line in main.py, like the other access-control slices.

  GET  intercom/calls/active     access.call somewhere a station can be; the ringing calls this caller may answer (per station:
                                 access.read + access.call on the station's chain, the setting's role / station filter), the
                                 calls this caller answered from Arx, and whether the ring may sound now.
  GET  intercom/calls            the call log, newest first (per row: access.read + access.events.read or access.call on the station).
  GET  intercom/calls/settings   system.configure; the setting + the roles and stations it can name.
  PUT  intercom/calls/settings   system.configure; audited. A field that is not sent stays as it is stored.
  PATCH intercom/calls/settings  the same for one form among several: `{changes, was}` (services/shared_edit.py).
  GET / PUT intercom/calls/screens   system.configure; which wall displays and kiosks show a call (CALL-ON-WALL-KIOSK-2830).
  GET  intercom/calls/screen     any signed-in account: the calls its own screen shows; nothing unless it was switched on for it.
  GET  intercom/calls/screen/{call_id}/picture.jpg   the visitor's picture, where it was switched on, while the call rings.

Nothing here sends anything to WisKey: answer / reject / hang up stay on POST intercom/stations/{id}/call, the door on
POST intercom/stations/{id}/release, talk on POST access-control/stations/{id}/talk - each with its own checks and audit."""
from __future__ import annotations

import sqlite3
import time
from typing import Any

from fastapi import APIRouter, Depends, Path, Query, Request
from fastapi.responses import Response
from pydantic import BaseModel, ConfigDict

from ..audit import audit
from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn, read_gate, settings_of
from ..errors import ApiError, field_error, not_found
from ..i18n import localize_for
from ..rbac import INSTALLATION, Principal, ROLES, custom_roles, require, role_name
from ..services import door_authority, intercom_call_screens as screens, intercom_calls, intercom_sync, shared_edit, wiskey_camera
from ..services import intercom_authority as ia
from ._common import rid as _rid
from ..wire import intercom_calls as W
from ..wire import wire

router = APIRouter()
CONFIGURE = "system.configure"
MAX_STATION_ID = 128

_caller_ro = read_gate(lambda conn, principal: ia.require_anywhere(conn, principal, ia.CALL))
_history_ro = read_gate(lambda conn, principal: ia.require_anywhere(conn, principal, ia.READ))
_admin_ro = read_gate(lambda conn, principal: require(conn, principal, CONFIGURE, INSTALLATION))


def _stations(request: Request) -> tuple[str, dict[str, Any] | None]:
    """The feed state and the served copy - without counting as someone looking (a banner polling on every screen must not keep
    WisKey's overview polling alive; the ring itself arrives through the station entities the feed subscribes to)."""
    return intercom_sync.SYNC.served(settings_of(request))


@router.get("/intercom/calls/active", **wire(W.IntercomCallsActiveCalls))
def active_calls(request: Request, principal: Principal = Depends(_caller_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """`{enabled, mode, feed, sound, sound_reason, server_time_ms, calls: [...]}`. `calls` is empty unless the feed is live: a ring
    on a last-known copy is never offered (the station may have stopped ringing long ago)."""
    state, overview = _stations(request)
    stations = {s["id"]: s for s in (overview or {}).get("stations") or [] if isinstance(s, dict) and s.get("id")}
    settings = settings_of(request)
    camera = wiskey_camera.camera_access(conn, settings, overview, principal) if overview else {}
    open_ids = [c.station_id for c in intercom_calls.BOOK.open_calls() if c.station_id in stations]
    doors = door_authority.door_access_map(conn, principal, open_ids, dev_mode=bool(settings.dev_user)) if open_ids else {}
    body = intercom_calls.active_for(conn, principal, stations=stations, camera=camera, doors=doors)
    if state != "ready":
        body["calls"] = []
    body["feed"] = state
    body["server_time_ms"] = int(time.time() * 1000)
    return body


@router.get("/intercom/calls", **wire(W.IntercomCallsCallLog))
def call_log(request: Request, station_id: str | None = Query(default=None, max_length=MAX_STATION_ID), limit: int = Query(default=20, ge=1, le=intercom_calls.MAX_LIST),
             before: str | None = Query(default=None, max_length=40), principal: Principal = Depends(_history_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The call log, newest first. `before` = the previous page's last `rang_at`. Rows of stations the caller may not read are left out.
    Calls still queued for the writer (a second or less) are included from memory."""
    rows = intercom_calls.history(conn, principal, station_id, limit, before)
    seen = {r["id"] for r in rows}
    live = [c for c in intercom_calls.BOOK.open_calls() + intercom_calls.BOOK.recent() if c.id not in seen and (not station_id or c.station_id == station_id) and (not before or c.rang_at < before)]
    if live:
        auth = ia.Authority(conn, principal)
        for c in live:
            if auth.station(ia.READ, c.station_id) and any(auth.station(p, c.station_id) for p in intercom_calls.HISTORY_PERMISSIONS):
                row = c.row()
                rows.append({k: v for k, v in row.items() if k not in ("answered_by", "ended_by", "door_opened_by")} | {"answered_by_me": row["answered_by"] == principal.user_id})
        rows.sort(key=lambda r: r["rang_at"], reverse=True)
        rows = rows[:limit]
    named = intercom_sync.SYNC.namer()  # STATION-SAME-NAME-2810: the log keeps the name of its time; two stations of one name say their building
    rows = [{**r, "station_name": named(r["station_id"], r["station_name"])} for r in rows]
    return {"calls": rows, "next": rows[-1]["rang_at"] if len(rows) >= limit else None, "retention_days": intercom_calls.RETENTION_DAYS}


def _settings_view(conn: sqlite3.Connection, request: Request) -> dict[str, Any]:
    _state, overview = _stations(request)
    roles = [{"id": rid, "name": role_name(conn, rid)} for rid in ROLES] + [{"id": rid, "name": role_name(conn, rid)} for rid in custom_roles(conn)]
    stations = [{"id": s["id"], "name": s.get("name") or ""} for s in (overview or {}).get("stations") or [] if isinstance(s, dict) and s.get("id")]
    return {"settings": intercom_calls.load_settings(conn), "roles": roles, "stations": stations, "defaults": dict(intercom_calls.DEFAULT_SETTINGS)}


@router.get("/intercom/calls/settings", **wire(W.IntercomCallsCallSettings))
def get_call_settings(request: Request, principal: Principal = Depends(_admin_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    return localize_for(conn, principal, _settings_view(conn, request))  # I18N-BACKEND-2490 (third pass): role / scope names in the reader's language


@router.put("/intercom/calls/settings", **wire(W.IntercomCallsCallSettings))
def put_call_settings(request: Request, body: dict[str, Any], principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """`{mode: off|everyone|roles, roles: [role id], stations: [station id] (empty = all), sound: bool}`; a field that is not sent stays as it is.
    Audited with the old and new value."""
    require(conn, principal, CONFIGURE, INSTALLATION)
    return _store_call_settings(conn, request, principal, {**intercom_calls.load_settings(conn), **body})


class CallSettingsChange(BaseModel):
    model_config = ConfigDict(extra="forbid")
    changes: dict[str, Any]
    was: dict[str, Any]


@router.patch("/intercom/calls/settings", **wire(W.IntercomCallsCallSettings))
def change_call_settings(request: Request, body: CallSettingsChange, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Only what the form changed, each field with the value it had when the form was opened. 409 `changed_meanwhile` when a field moved meanwhile."""
    require(conn, principal, CONFIGURE, INSTALLATION)
    stored = intercom_calls.load_settings(conn)
    changed = shared_edit.merge(stored, body.was, body.changes, lists=("roles", "stations"), empty_is_all=("stations",))
    return _store_call_settings(conn, request, principal, {**stored, **changed})


def _store_call_settings(conn: sqlite3.Connection, request: Request, principal: Principal, body: dict[str, Any]) -> dict[str, Any]:
    known = set(ROLES) | set(custom_roles(conn))
    try:
        value = intercom_calls.validate_settings(body, known)
    except intercom_calls.SettingsInvalid as exc:
        raise field_error(str(exc), [exc.field], legacy={"field": exc.field}) from None
    old = intercom_calls.load_settings(conn)
    intercom_calls.save_settings(conn, value)
    audit(conn, actor=principal, action="intercom.call_banner.settings", decision="allowed", resource_type="setting", resource_id=intercom_calls.SETTING_KEY,
          request_id=_rid(request), details={"old": old, "new": value})
    return localize_for(conn, principal, _settings_view(conn, request))  # I18N-BACKEND-2490 (third pass): role / scope names in the reader's language


# ---------------------------------------------------------------- CALL-ON-WALL-KIOSK-2830: wall displays and kiosks

def _screens_view(conn: sqlite3.Connection, request: Request) -> dict[str, Any]:
    _state, overview = _stations(request)
    stations = [{"id": s["id"], "name": s.get("name") or ""} for s in (overview or {}).get("stations") or [] if isinstance(s, dict) and s.get("id")]
    return {**screens.admin_view(conn), "stations": stations}


@router.get("/intercom/calls/screens", **wire(W.IntercomCallsScreens))
def get_call_screens(request: Request, principal: Principal = Depends(_admin_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    return _screens_view(conn, request)


@router.put("/intercom/calls/screens", **wire(W.IntercomCallsScreens))
def put_call_screens(request: Request, body: dict[str, Any], principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """`{screens: [{user_id, show, stations (empty = all), picture, sound}]}`, the whole list. Audited with the old and new value."""
    require(conn, principal, CONFIGURE, INSTALLATION)
    try:
        value = screens.validate(conn, body)
    except intercom_calls.SettingsInvalid as exc:
        raise field_error(str(exc), [exc.field], legacy={"field": exc.field}) from None
    old = screens.load(conn)
    screens.save(conn, value)
    audit(conn, actor=principal, action="intercom.call_screens.settings", decision="allowed", resource_type="setting", resource_id=screens.SETTING_KEY,
          request_id=_rid(request), details={"old": old, "new": value})
    return _screens_view(conn, request)


@router.get("/intercom/calls/screen", **wire(W.IntercomCallsScreen))
def screen_calls(request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The calls the screen of this account shows. An account that was not switched on gets `shown: false` and nothing else, not a refusal:
    every kiosk asks. A ring on a last-known copy is never shown, as on the staff card."""
    state, overview = _stations(request)
    body: dict[str, Any] = {"shown": False, "sound": "silent", "sound_reason": None, "feed": state, "server_time_ms": int(time.time() * 1000), "calls": []}
    row = screens.row_for(conn, principal)
    if row is None:
        return body
    body["shown"] = True
    body["sound"], body["sound_reason"] = intercom_calls.sound_for(conn, row)
    if state == "ready":
        stations = {s["id"]: s for s in (overview or {}).get("stations") or [] if isinstance(s, dict) and s.get("id")}
        camera = wiskey_camera.camera_access(conn, settings_of(request), overview, principal)
        body["calls"] = screens.calls_for(conn, principal, row, stations=stations, camera=camera)
    return body


@router.get("/intercom/calls/screen/{call_id}/picture.jpg")
def screen_picture(request: Request, call_id: str = Path(min_length=1, max_length=64), principal: Principal = Depends(current_principal_ro),
                   conn: sqlite3.Connection = Depends(get_read_conn)) -> Response:
    """Named by the call, so the screen never learns the station. 404 for every reason, a camera that does not
    answer included."""
    from .access_control_stills import station_still

    state, overview = _stations(request)
    row = screens.row_for(conn, principal)
    if row is not None and row["picture"] and state == "ready":
        stations = {s["id"]: s for s in (overview or {}).get("stations") or [] if isinstance(s, dict) and s.get("id")}
        call = next((c for c in screens.ringing(conn, principal, row, stations) if c.id == call_id), None)
        if call is not None and screens.has_picture(row, wiskey_camera.camera_access(conn, settings_of(request), overview, principal), call.station_id):
            try:
                still = station_still(settings_of(request), conn, principal, stations[call.station_id], since=intercom_calls.parse_utc(call.rang_at).timestamp())
            except ApiError:
                raise not_found("אין תמונה.") from None
            if all(c.id != call_id for c in screens.ringing(conn, principal, row, stations)):  # the camera took seconds: the call may be over
                raise not_found("אין תמונה.")
            if still.headers.get("X-Snapshot-Stale") != "true":
                return Response(still.body, media_type=still.media_type, headers={"Cache-Control": "private, no-store"})
    raise not_found("אין תמונה.")
