"""Wall display (CR-030 v2, WDM S1): per-user wall profiles, the display's own reads and its websocket.

A wall tablet is an ordinary user bound to the existing `kiosk` role (live video and map only) plus `wall.view`, the one
read-only permission of these routes. The camera allow list is the user's camera-scope `kiosk` bindings, written here
through the same validated binding path as the access screen; the profile stores order and layout. The client's device
classification is presentation only - nothing in this module looks at it."""
from __future__ import annotations

import asyncio
import json
import sqlite3
import time
from typing import Any, Literal

from fastapi import APIRouter, Depends, File, Query, Request, Response, UploadFile, WebSocket
from fastapi.responses import FileResponse
from pydantic import BaseModel, ConfigDict, Field, StrictBool, ValidationError
from starlette.concurrency import run_in_threadpool

from .. import inside_only
from ..audit import audit
from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn, settings_of
from ..db import Database, get_setting, now_iso, set_setting
from ..errors import ApiError, conflict, field_error, forbidden, not_found, validation_payload
from ..rbac import INSTALLATION, Principal, permissions_anywhere, require
from ..services import ha_scope, revocation, wall, wall_alarm, wall_alerts, wall_photos
from ..services import wall_store as store
from ..services.access import visible_camera_ids
from ._common import rid as _rid
from .access import BindingBody, insert_binding, revoke_one, user_known, validate_binding
from ..wire import wall as W
from ..wire import wire

router = APIRouter()

WALL_VIEW = "wall.view"
WS_POLL_S = 1.0
WS_HEARTBEAT_STORE_S = 30.0


def _names(conn: sqlite3.Connection) -> dict[str, str]:
    rows = store.camera_name_rows(conn)
    return {r["id"]: (r["alias"] or r["name_source"] or f"ערוץ {r['channel']}") for r in rows}


def _wall_user(conn: sqlite3.Connection, principal: Principal) -> sqlite3.Row:
    """403 for a caller without `wall.view` or without an enabled profile: a user without a profile gets nothing from wall/*."""
    if WALL_VIEW not in permissions_anywhere(conn, principal):
        from ..rbac import audited_refusal  # SA2-04: the audited refusal (imported here: the import block is another row's edit)

        raise audited_refusal(conn, principal, forbidden("אין הרשאה למסך קיר.", permission=WALL_VIEW), action=WALL_VIEW)
    row = wall.enabled_profile(conn, principal.user_id)
    if row is None:
        raise ApiError(403, "wall_not_configured", "למשתמש הזה אין מסך קיר פעיל.")
    return row


def _scope_of(conn: sqlite3.Connection, principal: Principal, row: sqlite3.Row, cfg: dict[str, Any]) -> list[dict[str, str]]:
    """The cameras the display shows: its configured order, limited to what the user's bindings really allow."""
    visible = visible_camera_ids(conn, principal, "video.live")
    names = _names(conn)
    order = [c for c in cfg["cameras"] if c in names and (visible is None or c in visible)]
    if not order and cfg["scope"] == "floor":
        pool = sorted(names, key=lambda c: names[c].casefold()) if visible is None else sorted(visible & set(names), key=lambda c: names[c].casefold())
        order = pool[: wall.MAX_CAMERAS]
    return [{"id": c, "name": names[c]} for c in order]


def _alerts_now(conn: sqlite3.Connection, principal: Principal, row: sqlite3.Row, cfg: dict[str, Any]) -> list[dict[str, Any]]:
    cams = {c["id"] for c in _scope_of(conn, principal, row, cfg)}
    return wall_alerts.alerts_for(conn, cfg, cams, row["area_id"], lambda panel: wall_alarm.may_view(conn, principal, panel))


@router.get("/wall/alerts", **wire(W.WallAlerts))
def wall_alerts_list(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    row = _wall_user(conn, principal)
    return {"alerts": _alerts_now(conn, principal, row, wall.config_of(row))}


@router.get("/wall/announcement", **wire(W.WallAnnouncement))
def wall_announcement(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """ANNOUNCEB-295: the voice announcement this wall display shows right now (text only), or null; polled every `poll_s` seconds. Needs the display's
    own profile and the screen allowed in Settings (voice announcements > screens); nothing about who sent it or where else it goes."""
    row = _wall_user(conn, principal)
    from ..services import announce_screens as scr
    from ..services import announcements as ann

    cfg = scr.config(conn)
    key = f"wall:{row['user_id']}"
    shown = scr.active_for(conn, key, ann._now())
    return {"poll_s": cfg["poll_s"] if scr.feature_on(conn) and any(t["key"] == key for t in cfg["targets"]) else 0,
            "critical_close_s": cfg["critical_close_s"],  # ANNOUNCE-297: an emergency one cannot be closed on the display before this
            "announcement": None if shown is None else {"id": shown["id"], "critical": shown["critical"], "until": shown["until"], "texts": shown["texts"]}}


@router.get("/wall/alarm", **wire(W.WallAlarm))
def wall_alarm_state(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """WALL-ALARM-STATE-2870: the alarm this display shows (its name and one of five words), or null; asked every `poll_s` seconds. Needs the
    display's own setting and `alarm.view` of its user where the panel stands."""
    shown = wall_alarm.for_display(conn, principal, _wall_user(conn, principal))
    return {"poll_s": wall_alarm.POLL_S if shown else 0, "alarm": shown}


@router.post("/wall/alerts/{alert_id}/ack", **wire(W.WallAcknowledged))
def wall_alert_ack(alert_id: str, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Acknowledge in the core like a person's acknowledge, with the wall user as the actor. Only when the profile allows it
    (an owner-level choice, not a role permission); the server enforces it - the press-and-hold is the client's."""
    row = _wall_user(conn, principal)
    cfg = wall.config_of(row)
    if not cfg["alerts"]["ack_allowed"]:
        raise ApiError(403, "wall_ack_not_allowed", "אישור התראה לא מופעל במסך הזה.")
    cams = {c["id"] for c in _scope_of(conn, principal, row, cfg)}
    if wall_alerts.ack(conn, principal.user_id, alert_id, cfg, cams, row["area_id"], lambda panel: wall_alarm.may_view(conn, principal, panel)) != "ok":
        raise not_found("ההתראה לא נמצאה.")
    audit(conn, actor=principal, action="wall.alert.ack", decision="allowed", resource_type="notification", resource_id=alert_id, request_id=_rid(request),
          details={"notification_id": alert_id, "via": "wall", "title": row["title"]})
    return {"acknowledged": True}


@router.post("/wall/alerts/{alert_id}/seen", **wire(W.WallSeen))
def wall_alert_seen(alert_id: str, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """'Seen' is local to the display (it collapses the tile); the server only confirms the item is one this display may see."""
    row = _wall_user(conn, principal)
    if not any(a["id"] == alert_id for a in _alerts_now(conn, principal, row, wall.config_of(row))):
        raise not_found("ההתראה לא נמצאה.")
    return {"seen": True}


# ---- picture frame (display side): the list and the renditions of the profile's own set
@router.get("/wall/frame/list", **wire(W.WallPhotos))
def frame_list(request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    row = _wall_user(conn, principal)
    fr = wall.config_of(row)["frame"]
    if not fr["enabled"] or not fr["folder"]:
        return {"photos": []}
    return {"photos": wall_photos.list_photos(settings_of(request), fr["folder"])}


@router.get("/wall/frame/{photo_id}")
def frame_photo(photo_id: str, request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> FileResponse:
    row = _wall_user(conn, principal)
    fr = wall.config_of(row)["frame"]
    path = wall_photos.photo_path(settings_of(request), fr["folder"], photo_id) if fr["enabled"] and fr["folder"] else None
    if path is None:
        raise not_found("התמונה לא נמצאה.")
    return FileResponse(path, media_type="image/jpeg", headers={"Cache-Control": "private, max-age=86400"})


@router.get("/wall/config", **wire(W.WallConfig))
def wall_config(request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    row = _wall_user(conn, principal)
    cfg = wall.config_of(row)
    from ..remote_channel import channel_of

    channel = channel_of(request)
    wall.touch_seen(conn, principal.user_id, channel)
    return {
        "title": row["title"], "area_id": row["area_id"], "floor_id": row["floor_id"], "version": int(row["version"]),
        "config": cfg, "cameras": _scope_of(conn, principal, row, cfg),
        "server_time": now_iso(), "zone": get_setting(conn, "time.zone", "Asia/Jerusalem"),
        "alerts": _alerts_now(conn, principal, row, cfg),
    }


@router.get("/wall/states", **wire(W.WallStates))
def wall_states(ids: str = Query("", max_length=1000), principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """Only the state chips the profile lists: the role does not hold entity.state.read, the server filters."""
    row = _wall_user(conn, principal)
    allowed = set(wall.config_of(row)["state_entities"])
    wanted = [i for i in (s.strip() for s in ids.split(",")) if i and i in allowed]
    out = []
    if any(e.split(".", 1)[0] in ha_scope.ALARM_DOMAINS for e in wanted):  # the alarm's own rows need alarm.view here as in every list
        hidden = ha_scope.alarm_hidden(conn, principal)
        wanted = [e for e in wanted if e not in hidden]
    for eid in wanted:
        r = store.entity_state(conn, eid)
        if r is not None:
            out.append({"id": r["entity_id"], "state": r["state"] if r["available"] else "unavailable", "unit": r["unit"], "name": r["original_name"] or r["entity_id"]})
    return {"states": out}


# ---- administration (Settings > wall displays)
class ProfileCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    user_id: str = Field(min_length=1, max_length=200)
    title: str = Field(min_length=1, max_length=40)
    floor_id: str | None = Field(default=None, max_length=200)  # "everything on this floor"
    area_id: str | None = Field(default=None, max_length=200)
    cameras: list[str] = Field(default_factory=list, max_length=wall.MAX_CAMERAS)


class ProfilePatch(BaseModel):
    model_config = ConfigDict(extra="forbid")
    title: str | None = Field(default=None, min_length=1, max_length=40)
    area_id: str | None = Field(default=None, max_length=200)
    enabled: bool | None = None
    remote_allowed: bool | None = None
    # "מסך קיר גם במחשב" (WALL-FOLLOWUPS-2390), a column of its own since WALL-ANSWERS-2400 (migration 0204), next to `enabled` and
    # `remote_allowed`. Strict: "yes" or 1 is a 422, never a silent true. Presentation only: the role and its bindings are the same on
    # every device.
    desktop: StrictBool | None = None
    # WALL-ALARM-STATE-2870 (migration 0286): how this display shows the state of the alarm, and which alarm
    alarm_show: Literal["off", "chip", "bar"] | None = None
    alarm_panel_id: str | None = Field(default=None, min_length=1, max_length=255)
    config: dict[str, Any] | None = None  # a partial WallConfig, merged and validated in full
    # FIX-MAPS2-2570 (deep review 2.57 MH2-05): the profile version the dialog loaded. Sent -> a profile saved meanwhile is a 409
    # `stale_version` and nothing is written; absent -> exactly as before (additive).
    version: int | None = Field(default=None, ge=1)


class WallSettingsPatch(BaseModel):
    """WALL-ANSWERS-2400 (owner 04.11, round 18 question 18): installation-wide wall settings."""
    model_config = ConfigDict(extra="forbid")
    foldable_open: Literal["tablet", "phone"]  # an unfolded foldable: the wall display like a tablet (default), or the application like a phone


def _need_admin(conn: sqlite3.Connection, principal: Principal) -> None:
    require(conn, principal, "system.configure", INSTALLATION)


def _kiosk_bindings(conn: sqlite3.Connection, user_id: str) -> list[sqlite3.Row]:
    return store.kiosk_bindings(conn, user_id, wall.KIOSK_ROLE)


def _sync_bindings(conn: sqlite3.Connection, principal: Principal, request: Request, user_id: str, *, floor_id: str | None, cameras: list[str]) -> None:
    """Make the user's kiosk bindings equal the wanted set: one floor binding, or one camera binding per listed camera."""
    want = {("floor", floor_id)} if floor_id else {("camera", c) for c in cameras}
    have = {(b["scope_type"], b["scope_id"]): b for b in _kiosk_bindings(conn, user_id)}
    for key, b in have.items():
        if key not in want:
            revoke_one(conn, principal, request, b)
    for scope_type, scope_id in sorted(want):
        if (scope_type, scope_id) in have:
            continue
        body = BindingBody(subject_kind="user", subject_id=user_id, role_id=wall.KIOSK_ROLE, scope_type=scope_type, scope_id=scope_id)
        validate_binding(conn, principal, body, request)
        insert_binding(conn, principal, request, body, extra_audit={"via": "wall"})


def _check_cameras(conn: sqlite3.Connection, cameras: list[str]) -> list[str]:
    seen: list[str] = []
    for cid in cameras:
        if cid in seen:
            continue
        if not store.camera_exists(conn, cid):
            raise ApiError(422, "validation", "מצלמה לא נמצאה.", details={"camera_id": cid})
        seen.append(cid)
    return seen


def _check_entities(conn: sqlite3.Connection, ids: list[str]) -> None:
    for eid in ids:
        if not store.entity_exists(conn, eid):
            raise ApiError(422, "validation", "ישות לא נמצאה.", details={"entity_id": eid})


@router.get("/wall/profiles", **wire(W.WallProfiles))
def list_profiles(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    _need_admin(conn, principal)
    names = _names(conn)
    rows = store.profiles_by_title(conn)
    return {"profiles": [wall.profile_dict(conn, r, names) for r in rows], "max_profiles": wall.max_profiles(conn), "foldable_open": wall.foldable_open(conn)}


@router.get("/wall/settings", **wire(W.WallSettings))
def wall_settings(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The installation-wide wall settings (administrators only): how an unfolded foldable is classified."""
    _need_admin(conn, principal)
    return {"foldable_open": wall.foldable_open(conn)}


@router.patch("/wall/settings", **wire(W.WallSettings))
def patch_wall_settings(body: WallSettingsPatch, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """WALL-ANSWERS-2400: an unfolded foldable is a tablet (the wall display; default) or a phone (the application). Administrators
    only, audited. Presentation only: it reaches a wall user's browser in GET /me (`wall.foldable_open`) and decides where the wall
    mounts; it never changes a role, a binding or a permission."""
    _need_admin(conn, principal)
    before = wall.foldable_open(conn)
    if body.foldable_open != before:
        set_setting(conn, wall.FOLDABLE_OPEN_KEY, body.foldable_open)
        audit(conn, actor=principal, action="wall.settings.update", decision="allowed", resource_type="setting", resource_id=wall.FOLDABLE_OPEN_KEY, request_id=_rid(request),
              details={"foldable_open": {"from": before, "to": body.foldable_open}})
    return {"foldable_open": wall.foldable_open(conn)}


@router.get("/wall/candidates", **wire(W.WallCandidates))
def candidates(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """Existing users that are not wall users yet - the add dialog's picker. The product never creates accounts (CR-001)."""
    _need_admin(conn, principal)
    rows = store.candidate_users(conn)
    return {"users": [{"id": r["id"], "username": r["username"] or "", "display_name": r["name"] or r["username"] or ""} for r in rows]}


@router.get("/wall/profiles/{user_id}", **wire(W.WallProfile))
def get_profile(user_id: str, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    _need_admin(conn, principal)
    row = wall.profile_row(conn, user_id)
    if row is None:
        raise not_found("מסך הקיר לא נמצא.")
    return wall.profile_dict(conn, row, _names(conn))


@router.get("/wall/profiles/{user_id}/alarm", **wire(W.WallAlarmChoices))
def alarm_choices(user_id: str, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The alarms the administrator may choose for this display, and whether the display's own user may see each of them."""
    _need_admin(conn, principal)
    if wall.profile_row(conn, user_id) is None:
        raise not_found("מסך הקיר לא נמצא.")
    display = wall_alarm.principal_of(user_id)
    return {"panels": [{**p, "display_may_view": wall_alarm.may_view(conn, display, p["id"])} for p in wall_alarm.panels(conn, principal)]}


@router.post("/wall/profiles", status_code=201, **wire(W.WallProfile))
def create_profile(body: ProfileCreate, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """One transaction: the kiosk binding(s), the profile with defaults, the audit row. A failure rolls all of it back."""
    _need_admin(conn, principal)
    require(conn, principal, "rbac.assign", INSTALLATION)
    if not user_known(conn, body.user_id):
        raise ApiError(404, "user_unknown", "המשתמש לא נמצא בספריית המשתמשים.")
    inside_only.refuse_about(conn, principal, request, body.user_id, "wall.profile.create")
    if wall.profile_row(conn, body.user_id) is not None:
        raise ApiError(409, "wall_profile_exists", "למשתמש הזה כבר יש מסך קיר.")
    count = store.profile_count(conn)
    if count >= wall.max_profiles(conn):
        raise ApiError(409, "wall_profile_limit", "הגעת למספר המסכים המרבי.", details={"max": wall.max_profiles(conn)})
    cameras = _check_cameras(conn, body.cameras)
    cfg = wall.default_config()
    cfg["cameras"] = cameras
    cfg["scope"] = "floor" if body.floor_id else "cameras"
    now, actor = now_iso(), principal.user_id
    other = [b for b in store.live_binding_roles(conn, body.user_id) if b["role_id"] != wall.KIOSK_ROLE]
    store.savepoint(conn, "wall_create")
    try:
        store.insert_profile(conn, body.user_id, body.title.strip(), body.area_id, body.floor_id, wall.dumps(cfg), now, actor)
        _sync_bindings(conn, principal, request, body.user_id, floor_id=body.floor_id, cameras=cameras)
        audit(conn, actor=principal, action="wall.profile.create", decision="allowed", resource_type="wall_profile", resource_id=body.user_id, request_id=_rid(request),
              details={"title": body.title.strip(), "scope": cfg["scope"], "cameras": len(cameras)})
        store.release_savepoint(conn, "wall_create")
    except BaseException:
        store.rollback_savepoint(conn, "wall_create")
        raise
    out = wall.profile_dict(conn, wall.profile_row(conn, body.user_id), _names(conn))
    out["has_other_roles"] = bool(other)
    return out


def _diff(old: dict[str, Any], new: dict[str, Any], prefix: str = "") -> list[str]:
    keys = []
    for k in sorted(set(old) | set(new)):
        a, b = old.get(k), new.get(k)
        if isinstance(a, dict) and isinstance(b, dict):
            keys += _diff(a, b, f"{prefix}{k}.")
        elif a != b:
            keys.append(f"{prefix}{k}")
    return keys


def _alarm_choice(conn: sqlite3.Connection, principal: Principal, row: sqlite3.Row, body: ProfilePatch) -> tuple[str, str | None]:
    """(how, which alarm) after this change. A new choice must be an alarm the administrator may see; with one alarm nobody has to name it."""
    old = (wall_alarm.show_of(row), row["alarm_panel_id"])
    show = body.alarm_show or old[0]
    panel = body.alarm_panel_id if "alarm_panel_id" in body.model_fields_set else old[1]
    if (show, panel) == old or (show == "off" and panel in (None, old[1])):
        return show, panel
    known = [p["id"] for p in wall_alarm.panels(conn, principal)]
    if panel is None and len(known) == 1:
        panel = known[0]
    if panel not in known:
        message = "יש לבחור איזו אזעקה המסך יציג." if panel is None else "האזעקה לא נמצאה."
        raise field_error(message, problems=[{"field": "alarm_panel_id", "code": "required" if panel is None else "not_found", "message": message}])
    return show, panel


def _alarm_audit(conn: sqlite3.Connection, principal: Principal, request: Request, user_id: str, title: str, old: tuple[str, str | None], new: tuple[str, str | None]) -> None:
    """Turning it on or off, and another alarm, have a row of their own: whoever stands in front of the display learns whether the place is armed."""
    on = new[0] != "off"
    if not on and old[0] == "off" or (on and old[0] != "off" and old[1] == new[1]):
        return
    panel = store.alarm_panel(conn, new[1]) if new[1] else None
    audit(conn, actor=principal, action="wall.alarm_state.on" if on else "wall.alarm_state.off", decision="allowed", resource_type="wall_profile", resource_id=user_id,
          request_id=_rid(request), details={"title": title, "alarm": (panel["name"] or panel["original_name"]) if panel is not None else None, "show": new[0]})


def _merge(base: dict[str, Any], patch: dict[str, Any]) -> dict[str, Any]:
    out = dict(base)
    for k, v in patch.items():
        out[k] = _merge(out[k], v) if isinstance(v, dict) and isinstance(out.get(k), dict) else v
    return out


def _config_error(exc: ValidationError) -> ApiError:
    """A refused wall configuration (ADR-019 D1, ADR019-FAMILY3-2510): `details.fields` / `problems` name each field under the body's
    `config` (`config.tiles`), with the pydantic type as the code and the Hebrew constraint text of the global handler; the legacy
    `errors` list (`[{loc, msg}]`, relative to the configuration) is still sent until its readers moved (ADR-019 Step 1 (d))."""
    errs = exc.errors()[:6]
    problems = [{**p, "field": "config" if p["field"] == "body" else f"config.{p['field']}"}
                for p in validation_payload(list(errs), "")["details"]["problems"]]
    return field_error("הגדרות מסך הקיר אינן תקינות.", problems=problems,
                       legacy={"errors": [{"loc": list(e["loc"]), "msg": e["msg"]} for e in errs]})


@router.patch("/wall/profiles/{user_id}", **wire(W.WallProfile))
def patch_profile(user_id: str, body: ProfilePatch, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    _need_admin(conn, principal)
    row = wall.profile_row(conn, user_id)
    if row is None:
        raise not_found("מסך הקיר לא נמצא.")
    inside_only.refuse_about(conn, principal, request, user_id, "wall.profile.update")
    if body.version is not None and body.version != int(row["version"]):
        audit(conn, actor=principal, action="wall.profile.update", decision="denied", resource_type="wall_profile", resource_id=user_id, request_id=_rid(request),
              reason="stale_version", details={"sent_version": body.version, "current_version": int(row["version"])})
        raise conflict("stale_version", "מסך הקיר נשמר בינתיים על ידי מנהל אחר. טענו מחדש והחילו שוב את השינוי.",
                       current_version=int(row["version"]), sent_version=body.version)
    old_cfg = wall.config_of(row)
    cfg = old_cfg
    if body.config is not None:
        try:
            cfg = wall.WallConfig.model_validate(_merge(old_cfg, body.config)).model_dump(by_alias=True)
        except ValidationError as exc:
            raise _config_error(exc) from exc
    cfg["cameras"] = _check_cameras(conn, cfg["cameras"])
    _check_entities(conn, cfg["state_entities"])
    folder = cfg["frame"]["folder"]
    if folder != old_cfg["frame"]["folder"] and folder is not None and not wall_photos.set_exists(settings_of(request), folder):
        raise ApiError(403, "frame_source_not_allowed", "תיקיית התמונות חייבת להיות אחת מהתיקיות של המערכת.")
    if cfg["frame"]["enabled"] and not cfg["frame"]["folder"]:
        raise ApiError(422, "validation", "מצב מסגרת תמונות דורש בחירת תיקייה.")
    title = body.title.strip() if body.title is not None else row["title"]
    area_id = body.area_id if "area_id" in body.model_fields_set else row["area_id"]
    enabled = int(body.enabled) if body.enabled is not None else int(row["enabled"])
    remote = int(body.remote_allowed) if body.remote_allowed is not None else int(row["remote_allowed"])
    old_desktop = wall.desktop_of(row)
    desktop = body.desktop if body.desktop is not None else old_desktop
    old_alarm, alarm = (row["alarm_show"], row["alarm_panel_id"]), _alarm_choice(conn, principal, row, body)
    floor_id = row["floor_id"]
    if cfg["scope"] == "cameras":
        floor_id = None
    elif floor_id is None:
        raise ApiError(422, "validation", "בחירת 'כל הקומה' דורשת קומה שנבחרה בהוספה.")
    changed = _diff({"title": row["title"], "area_id": row["area_id"], "enabled": bool(row["enabled"]), "remote_allowed": bool(row["remote_allowed"]), "desktop": old_desktop, "alarm_show": old_alarm[0],
                     "alarm_panel_id": old_alarm[1], "config": old_cfg},
                    {"title": title, "area_id": area_id, "enabled": bool(enabled), "remote_allowed": bool(remote), "desktop": desktop, "alarm_show": alarm[0],
                     "alarm_panel_id": alarm[1], "config": cfg})
    if not changed:
        return wall.profile_dict(conn, row, _names(conn))
    store.savepoint(conn, "wall_patch")
    try:
        if "config.cameras" in changed or "config.scope" in changed:
            _sync_bindings(conn, principal, request, user_id, floor_id=floor_id, cameras=cfg["cameras"])
        store.update_profile(conn, user_id, title, area_id, floor_id, enabled, remote, int(desktop), wall.dumps(cfg), now_iso(), principal.user_id)
        if alarm != old_alarm:
            store.set_alarm(conn, user_id, *alarm)
            _alarm_audit(conn, principal, request, user_id, title, old_alarm, alarm)
        if "enabled" in changed:
            audit(conn, actor=principal, action="wall.profile.enable" if enabled else "wall.profile.disable", decision="allowed", resource_type="wall_profile", resource_id=user_id, request_id=_rid(request),
                  details={"title": title})
        if "config.frame.folder" in changed:
            audit(conn, actor=principal, action="wall.frame.folder_set", decision="allowed", resource_type="wall_profile", resource_id=user_id, request_id=_rid(request),
                  details={"title": title, "folder": cfg["frame"]["folder"]})
        audit(conn, actor=principal, action="wall.profile.update", decision="allowed", resource_type="wall_profile", resource_id=user_id, request_id=_rid(request),
              details={"title": title, "changed": changed})
        store.release_savepoint(conn, "wall_patch")
    except BaseException:
        store.rollback_savepoint(conn, "wall_patch")
        raise
    revocation.mark({user_id})  # a dropped camera must close its relay; a grant is picked up by the same signal
    return wall.profile_dict(conn, wall.profile_row(conn, user_id), _names(conn))


@router.delete("/wall/profiles/{user_id}", **wire(W.WallProfileRemoved))
def remove_profile(user_id: str, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Immediate on our side: the profile and the kiosk bindings go, the user's Arx sessions are dropped, the display's
    websocket closes with 4401 (it notices within a second) and the next request is a 401."""
    _need_admin(conn, principal)
    require(conn, principal, "rbac.assign", INSTALLATION)
    row = wall.profile_row(conn, user_id)
    if row is None:
        raise not_found("מסך הקיר לא נמצא.")
    inside_only.refuse_about(conn, principal, request, user_id, "wall.profile.remove")
    store.savepoint(conn, "wall_remove")
    try:
        for b in _kiosk_bindings(conn, user_id):
            revoke_one(conn, principal, request, b)
        store.delete_profile(conn, user_id)
        audit(conn, actor=principal, action="wall.profile.remove", decision="allowed", resource_type="wall_profile", resource_id=user_id, request_id=_rid(request), details={"title": row["title"]})
        store.release_savepoint(conn, "wall_remove")
    except BaseException:
        store.rollback_savepoint(conn, "wall_remove")
        raise
    dropped = 0
    try:
        from ..services import ha_user_auth as hua

        dropped = len({s.sign_in() for s in hua.STORE.drop_user(user_id)})
    except Exception:  # noqa: BLE001 - the local channel has no Arx session to drop
        pass
    revocation.mark({user_id})
    return {"removed": True, "sessions_dropped": dropped}


# ---- photo sets (Settings > wall displays), administrators only
def _photo_error(exc: wall_photos.PhotoError) -> ApiError:
    return ApiError(exc.status, exc.code, exc.message, details=exc.details or None)


class PhotoSetCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(min_length=1, max_length=40)


def _used_by(conn: sqlite3.Connection, set_id: str) -> list[sqlite3.Row]:
    return [r for r in store.profiles(conn) if wall.config_of(r)["frame"]["folder"] == set_id]


@router.get("/wall/photo-sets", **wire(W.WallPhotoSets))
def photo_sets(request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    _need_admin(conn, principal)
    sets = wall_photos.list_sets(settings_of(request))
    for s in sets:
        s["used_by"] = [r["title"] for r in _used_by(conn, s["id"])]
    return {"sets": sets, "limits": {"max_files": wall_photos.MAX_FILES, "max_bytes": wall_photos.MAX_BYTES, "formats": ["image/jpeg", "image/png", "image/webp"]}}


@router.post("/wall/photo-sets", status_code=201, **wire(W.WallPhotoSet))
def photo_set_create(body: PhotoSetCreate, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    _need_admin(conn, principal)
    try:
        out = wall_photos.create_set(settings_of(request), body.name)
    except wall_photos.PhotoError as exc:
        raise _photo_error(exc) from exc
    audit(conn, actor=principal, action="wall.photo_set.create", decision="allowed", resource_type="wall_photo_set", resource_id=out["id"], request_id=_rid(request), details={"name": out["name"]})
    return out


@router.post("/wall/photo-sets/{set_id}/upload", status_code=201, **wire(W.WallPhotoUploaded))
def photo_upload(set_id: str, request: Request, file: UploadFile = File(...), principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    _need_admin(conn, principal)
    data = file.file.read(wall_photos.MAX_BYTES + 1)
    try:
        out = wall_photos.add_photo(settings_of(request), set_id, data)
    except wall_photos.PhotoError as exc:
        raise _photo_error(exc) from exc
    audit(conn, actor=principal, action="wall.photo_set.upload", decision="allowed", resource_type="wall_photo_set", resource_id=set_id, request_id=_rid(request), details={"photo": out["id"], "bytes": out["bytes"]})
    return out


@router.get("/wall/photo-sets/{set_id}/photos", **wire(W.WallPhotos))
def photo_set_photos(set_id: str, request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    _need_admin(conn, principal)
    try:
        return {"photos": wall_photos.list_photos(settings_of(request), set_id)}
    except wall_photos.PhotoError as exc:
        raise _photo_error(exc) from exc


@router.get("/wall/photo-sets/{set_id}/photos/{photo_id}")
def photo_preview(set_id: str, photo_id: str, request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> FileResponse:
    _need_admin(conn, principal)
    try:
        path = wall_photos.photo_path(settings_of(request), set_id, photo_id)
    except wall_photos.PhotoError as exc:
        raise _photo_error(exc) from exc
    if path is None:
        raise not_found("התמונה לא נמצאה.")
    return FileResponse(path, media_type="image/jpeg", headers={"Cache-Control": "private, max-age=3600"})


@router.delete("/wall/photo-sets/{set_id}/photos/{photo_id}", status_code=204)
def photo_delete(set_id: str, photo_id: str, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> Response:
    _need_admin(conn, principal)
    try:
        ok = wall_photos.delete_photo(settings_of(request), set_id, photo_id)
    except wall_photos.PhotoError as exc:
        raise _photo_error(exc) from exc
    if not ok:
        raise not_found("התמונה לא נמצאה.")
    audit(conn, actor=principal, action="wall.photo_set.photo_delete", decision="allowed", resource_type="wall_photo_set", resource_id=set_id, request_id=_rid(request), details={"photo": photo_id})
    return Response(status_code=204)


@router.delete("/wall/photo-sets/{set_id}", **wire(W.WallPhotoSetDeleted))
def photo_set_delete(set_id: str, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Deleting a set a profile uses turns that profile's frame off; the version moves so the display follows."""
    _need_admin(conn, principal)
    try:
        used = _used_by(conn, set_id)
        if not wall_photos.delete_set(settings_of(request), set_id):
            raise not_found("תיקיית התמונות לא נמצאה.")
    except wall_photos.PhotoError as exc:
        raise _photo_error(exc) from exc
    for r in used:
        cfg = wall.config_of(r)
        cfg["frame"]["enabled"], cfg["frame"]["folder"] = False, None
        store.set_profile_config(conn, r["user_id"], wall.dumps(cfg), now_iso(), principal.user_id)
    audit(conn, actor=principal, action="wall.photo_set.delete", decision="allowed", resource_type="wall_photo_set", resource_id=set_id, request_id=_rid(request), details={"profiles_turned_off": len(used)})
    return {"deleted": True, "profiles_turned_off": len(used)}


# ---- the display's websocket
@router.websocket("/wall/ws")
async def wall_ws(websocket: WebSocket) -> None:
    """Server -> display: `hello`, `config` (version moved), `disabled`, `revoked`, `heartbeat`. Display -> server:
    `hello {class, screen}` and `heartbeat {state}`, which feed `last_seen_at` and the Settings list."""
    from .media import _principal_for_ws

    db: Database = websocket.app.state.db
    principal = await _principal_for_ws(websocket)
    if principal is None:
        await websocket.close(code=4401)
        return

    def _state() -> tuple[str, int | None]:
        with db.connection(mode="read", label="wall/ws") as conn:
            if WALL_VIEW not in permissions_anywhere(conn, principal):
                return "revoked", None
            row = wall.profile_row(conn, principal.user_id)
            if row is None:
                return "revoked", None
            return ("ok" if row["enabled"] else "disabled"), int(row["version"])

    def _alerts() -> list[dict[str, Any]]:
        with db.connection(mode="read", label="wall/ws alerts") as conn:
            row = wall.enabled_profile(conn, principal.user_id)
            return _alerts_now(conn, principal, row, wall.config_of(row)) if row is not None else []

    def _touch(channel: str) -> None:
        with db.connection(label="wall/ws seen") as conn:
            wall.touch_seen(conn, principal.user_id, channel)

    state, version = await run_in_threadpool(_state)
    if state == "revoked":
        await websocket.close(code=4401)
        return
    from ..remote_channel import channel_of

    channel = channel_of(websocket)
    await websocket.accept()
    wall.socket_opened(principal.user_id)
    seq = 0

    async def send(kind: str, payload: dict[str, Any]) -> None:
        nonlocal seq
        seq += 1
        await websocket.send_text(json.dumps({"version": 1, "type": kind, "sequence": seq, "occurred_at": now_iso(), "payload": payload}))

    async def reader() -> None:
        while True:
            raw = await websocket.receive_text()
            try:
                msg = json.loads(raw)
            except ValueError:
                continue
            if isinstance(msg, dict) and msg.get("type") == "hello" and isinstance(msg.get("payload"), dict):
                wall.remember_hello(principal.user_id, msg["payload"])

    from ..services.page_sources import SocketGate

    gate = SocketGate(db, principal, websocket)  # PAGE-ACCESS-2770-SWEEP: the display's pages closed = its socket closes (4403, not a sign-out)
    listen = asyncio.create_task(reader())
    sent_sig = ""
    tick = 0
    last_store = 0.0
    try:
        await send("hello", {"version": version, "state": state})
        await run_in_threadpool(_touch, channel)
        last_store = time.time()
        while not listen.done():
            await asyncio.sleep(WS_POLL_S)
            if await gate.closed():
                await websocket.close(code=4403)
                return
            fresh, fresh_version = await run_in_threadpool(_state)
            if fresh == "revoked":
                await send("revoked", {})
                await websocket.close(code=4401)
                return
            if fresh != state:
                state = fresh
                await send("disabled" if fresh == "disabled" else "config", {"version": fresh_version})
            elif fresh_version != version:
                await send("config", {"version": fresh_version})
            version = fresh_version
            tick += 1
            if fresh == "ok" and tick % 2 == 0:  # alerts every 2 s: a leak is on the wall within seconds, the read is one indexed query
                fresh_alerts = await run_in_threadpool(_alerts)
                sig = wall_alerts.signature(fresh_alerts)
                if sig != sent_sig:
                    sent_sig = sig
                    await send("alerts", {"alerts": fresh_alerts})
            if time.time() - last_store >= WS_HEARTBEAT_STORE_S:
                last_store = time.time()
                await run_in_threadpool(_touch, channel)
                await send("heartbeat", {})
    except Exception:  # noqa: BLE001 - a dropped socket ends the loop
        pass
    finally:
        listen.cancel()
        wall.socket_closed(principal.user_id)


