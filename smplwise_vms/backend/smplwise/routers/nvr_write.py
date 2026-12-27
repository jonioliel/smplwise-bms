"""Owner-approved NVR writes: the "Notify Surveillance Center" linkage per channel (B1) and the change log with
rollback. Reading the state needs system.configure; writing needs the sensitive permission of the capability.

CR-024 (multi-NVR): a camera route acts on the camera's own recorder (recorder_scope.camera_settings); an installation-level
NVR route (`/nvr/notify`, `/nvr/system`, `/nvr/time`, `/nvr/ntp`, outputs, disk test, reboot) takes `?recorder_id=` (default
`nvr-1`, the single-recorder behaviour), checked after the permission (an unknown recorder = 404)."""
from __future__ import annotations

import json
import sqlite3
from collections.abc import Callable
from typing import Any

from fastapi import APIRouter, Depends, Query, Request
from pydantic import BaseModel, ConfigDict, Field, field_validator

from ..audit import audit
from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn, settings_of
from ..db import unlocked
from ..errors import ApiError, forbidden
from ..i18n import Lit, localize_for
from ..i18n import t as _t
from ..sysnote import note as sysnote, notes_join
from ..mode import ensure_nvr  # NVR-less mode: 409 nvr_not_configured
from ..rbac import INSTALLATION, Principal, authorize, require
from ..recorder_scope import PRIMARY, camera_settings, settings_for
from ._common import raw_body as _raw_body, rid as _rid
from .recorders import recorder_settings
from ..services import camera_reboot, nvr, nvr_schedule, nvr_settings, nvr_system, nvr_write, nvr_write_guard
from ..services import default_names as dn
from ..services import video_text  # noqa: F401 - `nvr_smart.*` texts (FIX-VIDEO2-2570)
from ..services import nvr_write_store as store
from ..services.access import require_camera
from ..services.page_sources import Sources, require_recorder
from ..services.timeutil import zone
from ..services.settings_store import setting_value

router = APIRouter()
NOTIFY_PERMISSION = "nvr.config.events"


def _type_word(code: str, fallback: str) -> Any:
    """I18N-SYSNOTES-2630: an event type's word in a change note (nvr_write.TYPE_LABEL as a system note; another code as it is)."""
    return sysnote(f"nvr.type.{code}") if code in nvr_write.TYPE_LABEL else fallback


class _Body(BaseModel):
    """ADR-019 D2 (ADR019-L14-STRICT-F123-2520): a web-UI body refuses an unknown key (422 `extra_forbidden`, the D1 envelope
    `details.fields` / `problems`) instead of dropping it silently; every screen that sends it builds the body from named keys."""

    model_config = ConfigDict(extra="forbid")


def _guard(settings: Any, conn: sqlite3.Connection, principal: Principal, kind: str, request: Request, target: str | None = None) -> None:
    """CR-NVR-GUARD-2438 (owner O2 = b): a settings change is refused while the target recorder's switch is off - after the
    permission checks, before anything (a probe included) is sent. services/nvr_write_guard.py holds the kind table."""
    nvr_write_guard.guard(settings, conn, principal, kind, request_id=_rid(request), target=target)


NVR_PERMISSIONS = ("nvr.config.events", "nvr.config.detection", "nvr.config.privacy", "nvr.config.smart", "nvr.config.schedule",
                   "nvr.config.osd", "nvr.config.time", "nvr.record.manual", "nvr.record.lock", "nvr.alarm_output", "nvr.storage.test", "nvr.system.reboot", "nvr.camera.reboot")


def _require_read(conn: sqlite3.Connection, principal: Principal) -> None:
    """The state and the log are readable by system administrators and by whoever may write anything to the NVR."""
    if authorize(conn, principal, "system.configure", INSTALLATION).allowed:
        return
    if any(authorize(conn, principal, perm, INSTALLATION).allowed for perm in NVR_PERMISSIONS):
        return
    require(conn, principal, NOTIFY_PERMISSION, INSTALLATION)


def _cameras(conn: sqlite3.Connection, principal: Principal | None = None, permission: str | None = None, recorder_id: str = PRIMARY) -> list[sqlite3.Row]:
    """The recorder's enabled channels; with a principal, only the cameras in their camera scope (T055) for `permission`
    (or, for a read, for any permission _require_read accepts) - a camera deny takes its channel out of the list."""
    rows = store.enabled_channel_rows(conn, recorder_id)
    if principal is None:
        return rows
    from ..services.access import camera_scope

    scopes = [camera_scope(conn, principal, p) for p in ((permission,) if permission else ("system.configure", NOTIFY_PERMISSION, *NVR_PERMISSIONS))]
    return [r for r in rows if any(s.allows(r["id"]) for s in scopes)]


@router.get("/nvr/notify")
def notify_status(request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn),
                  recorder_id: str = Query(PRIMARY, max_length=40)) -> dict[str, Any]:
    """Which channels notify the surveillance centre for motion and for the smart events (read-only probe)."""
    _require_read(conn, principal)
    settings = recorder_settings(request, conn, recorder_id, principal, *READ_PERMISSIONS)
    cams = _cameras(conn, principal, recorder_id=recorder_id)
    with unlocked(conn):
        status = nvr_write.notify_status(settings, [int(c["channel"]) for c in cams])
    channels = []
    for c in cams:
        types = status.get(int(c["channel"]), {})
        smart = {t: types[t] for t in nvr_write.SMART_TYPES if t in types}
        channels.append({
            "camera_id": c["id"], "channel": int(c["channel"]), "name": c["alias"] or c["name_source"] or f"ערוץ {c['channel']}",
            "motion": types.get("VMD", {"supported": False, "center": None}),
            "smart": smart,
            "smart_supported": sum(1 for v in smart.values() if v["supported"]),
            "smart_center": sum(1 for v in smart.values() if v["supported"] and v["center"]),
        })
    return {
        "channels": channels,
        "permission": NOTIFY_PERMISSION,
        "can_write": authorize(conn, principal, NOTIFY_PERMISSION, INSTALLATION).allowed and nvr_write_guard.writes_on(settings),
        "writes_enabled": nvr_write_guard.writes_on(settings),  # CR-NVR-GUARD-2438: the screen says why the buttons are gone
        "labels": nvr_write.TYPE_LABEL,
        "recorder_id": recorder_id,
    }


class NotifyIn(_Body):
    channels: list[int] | None = Field(default=None, max_length=64)  # None = every enabled camera
    smart: bool = False  # also the smart event types (line crossing, intrusion, region entrance / exiting)
    enabled: bool = True


@router.put("/nvr/notify")
def set_notify(body: NotifyIn, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn),
               recorder_id: str = Query(PRIMARY, max_length=40)) -> dict[str, Any]:
    """Add (or remove) "Notify Surveillance Center" on the motion trigger - and the smart triggers when asked - of the
    chosen channels. Each trigger is one recorded, reversible change; types a channel does not have are skipped."""
    require(conn, principal, NOTIFY_PERMISSION, INSTALLATION)
    settings = recorder_settings(request, conn, recorder_id, principal, NOTIFY_PERMISSION)
    every = _cameras(conn, recorder_id=recorder_id)
    cams = _cameras(conn, principal, NOTIFY_PERMISSION, recorder_id=recorder_id)
    wanted = set(body.channels) if body.channels else {int(c["channel"]) for c in cams}
    known = {int(c["channel"]) for c in every}
    if not wanted <= known:
        raise ApiError(422, "validation", "ערוץ לא מוכר.", details={"unknown": sorted(wanted - known)})
    held = {int(c["channel"]) for c in cams}
    for c in every:
        if int(c["channel"]) in wanted - held:  # T055: a denied camera's channel is refused (audited), not silently skipped
            from ..services.access import require_camera

            require_camera(conn, principal, c["id"], NOTIFY_PERMISSION)
    _guard(settings, conn, principal, "notify_center", request, "notify")
    types = list(nvr_write.NOTIFY_TYPES) if body.smart else ["VMD"]
    results: list[dict[str, Any]] = []
    client = nvr_write._client(settings)
    try:
        for ch in sorted(wanted):
            cam_of_ch = next((str(c["id"]) for c in every if int(c["channel"]) == ch), None)  # VIDEO-SECFIX-2520: the row keeps its camera
            for t in types:
                path = nvr_write.trigger_path(t, ch)
                with unlocked(conn):
                    status, _text = nvr_write._probe(client, path)
                if status != 200:
                    results.append({"channel": ch, "type": t, "status": "skipped", "reason": "not_configured"})
                    continue
                try:
                    with unlocked(conn):
                        rec = nvr_write.apply_change(settings, conn, principal, kind="notify_center", permission=NOTIFY_PERMISSION, target=f"{t}-{ch}", path=path,
                                                     mutate=lambda x, on=body.enabled: nvr_write.with_center(x, on), note=sysnote("nvr.notify_on" if body.enabled else "nvr.notify_off"),
                                                     request_id=_rid(request), client=client, camera_id=cam_of_ch)
                    results.append({"channel": ch, "type": t, "status": rec["status"], "change_id": rec["id"]})
                except ApiError as exc:
                    # FIX-VIDEO-2570 (VD-02): a document sent with no good answer is "unknown" (with its change record), never "failed"
                    if (exc.details or {}).get("outcome") == "unknown":
                        results.append({"channel": ch, "type": t, "status": "unknown", "reason": (exc.details or {}).get("cause") or exc.code, "change_id": (exc.details or {}).get("change_id")})
                    else:
                        results.append({"channel": ch, "type": t, "status": "failed", "reason": exc.code})
    finally:
        client.close()
    return {"results": results, "applied": sum(1 for r in results if r["status"] == "applied"), "unchanged": sum(1 for r in results if r["status"] == "unchanged"),
            "skipped": sum(1 for r in results if r["status"] == "skipped"), "failed": sum(1 for r in results if r["status"] == "failed"),
            "unknown": sum(1 for r in results if r["status"] == "unknown")}


class MotionIn(_Body):
    cells: list[list[bool]] | None = Field(default=None, max_length=64)
    sensitivity: int | None = Field(default=None, ge=0, le=100)
    enabled: bool | None = None


@router.put("/cameras/{camera_id}/motion")
def set_motion(camera_id: str, body: MotionIn, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """B2: write the camera's motion-detection grid, sensitivity and/or enabled flag to the NVR (one recorded,
    reversible change). Needs `nvr.config.detection` and the camera in the caller's live scope."""
    from ..services.access import require_camera
    from .cameras import _ZONES_CACHE

    if body.cells is None and body.sensitivity is None and body.enabled is None:
        raise ApiError(422, "validation", "אין מה לשנות.")
    require(conn, principal, "nvr.config.detection", INSTALLATION)
    require_camera(conn, principal, camera_id, "video.live")  # T055: 403 before 404
    cam = store.camera(conn, camera_id)
    if not cam or cam["channel"] is None:
        raise ApiError(404, "not_found", "המצלמה לא נמצאה.")
    ch = int(cam["channel"])
    _guard(camera_settings(settings_of(request), cam), conn, principal, "detection", request, f"motion-{ch}")
    sensitivity = body.sensitivity
    if sensitivity is not None:
        with unlocked(conn):
            sensitivity = nvr_write.snap_sensitivity(sensitivity, nvr_write.motion_capabilities(camera_settings(settings_of(request), cam), ch))
    parts = [p for p, v in ((sysnote("nvr.part.grid"), body.cells), (sysnote("nvr.part.sensitivity", value=sensitivity), sensitivity),
                            (sysnote("nvr.part.enabled"), body.enabled)) if v is not None]
    with unlocked(conn):
        rec = nvr_write.apply_change(camera_settings(settings_of(request), cam), conn, principal, kind="detection", permission="nvr.config.detection", target=f"motion-{ch}",
                                     path=nvr_write.motion_path(ch), mutate=lambda x: nvr_write.motion_document(x, cells=body.cells, sensitivity=sensitivity, enabled=body.enabled),
                                     note=sysnote("nvr.motion", parts=notes_join(" + ", parts)), request_id=_rid(request), camera_id=camera_id)
    _ZONES_CACHE.pop(camera_id, None)
    rec["sensitivity_written"] = sensitivity
    return rec


class RecordIn(_Body):
    minutes: int = Field(default=10, ge=1, le=nvr_write.MANUAL_MAX_MIN)


def _camera_for_record(conn: sqlite3.Connection, principal: Principal, camera_id: str) -> sqlite3.Row:
    from ..services.access import require_camera

    require(conn, principal, "nvr.record.manual", INSTALLATION)
    require_camera(conn, principal, camera_id, "video.live")  # T055: 403 before 404
    cam = store.camera(conn, camera_id)
    if not cam:
        raise ApiError(404, "not_found", "המצלמה לא נמצאה.")
    return cam


@router.get("/cameras/{camera_id}/record")
def record_status(camera_id: str, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """A1: the manual recording the VMS started for this camera (if any) and whether the caller may start one."""
    from ..services.access import require_camera

    require_camera(conn, principal, camera_id, "video.live")  # T055: the camera's recording state follows its live scope (403 before 404)
    cam = store.camera(conn, camera_id)
    if not cam:
        raise ApiError(404, "not_found", "המצלמה לא נמצאה.")
    can = authorize(conn, principal, "nvr.record.manual", INSTALLATION).allowed
    return {"camera_id": camera_id, "active": nvr_write.manual_row(nvr_write.manual_active(conn, camera_id)), "can_write": can, "max_minutes": nvr_write.MANUAL_MAX_MIN, "track_id": cam["main_track"]}


@router.post("/cameras/{camera_id}/record/start", status_code=201)
def record_start(camera_id: str, body: RecordIn, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Start a manual recording on the camera's main track; the VMS stops it after `minutes` (default 10)."""
    cam = _camera_for_record(conn, principal, camera_id)
    if not cam["main_track"]:
        raise ApiError(409, "no_track", "למצלמה אין track ראשי ידוע (גילוי מה־NVR עדיין לא רץ).")
    return nvr_write.start_manual(camera_settings(settings_of(request), cam), conn, principal, camera_id, int(cam["main_track"]), body.minutes, request_id=_rid(request))


@router.post("/cameras/{camera_id}/record/stop")
def record_stop(camera_id: str, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    cam = _camera_for_record(conn, principal, camera_id)
    r = nvr_write.stop_manual(camera_settings(settings_of(request), cam), conn, principal, camera_id, request_id=_rid(request))
    if not r:
        raise ApiError(409, "not_recording", "אין הקלטה ידנית פעילה למצלמה הזו.")
    return r


# ---------------------------------------------------------------- 0.1.71: system (clock, storage, outputs, reboot, connection)

def _can(conn: sqlite3.Connection, principal: Principal) -> dict[str, bool]:
    return {key: authorize(conn, principal, perm, INSTALLATION).allowed for key, perm in
            (("time", "nvr.config.time"), ("storage", "nvr.storage.test"), ("alarm", "nvr.alarm_output"), ("reboot", "nvr.system.reboot"), ("osd", "nvr.config.osd"), ("connection", "system.configure"))}


@router.get("/nvr/system")
def system_status(request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn),
                  recorder_id: str = Query(PRIMARY, max_length=40)) -> dict[str, Any]:
    """Clock + NTP, disks with S.M.A.R.T., alarm outputs - read-only, with what this user may write."""
    _require_read(conn, principal)
    settings = recorder_settings(request, conn, recorder_id, principal, *READ_PERMISSIONS)
    vendor = str(settings.nvr_vendor or "").strip().lower()
    if vendor not in nvr.ISAPI_VENDORS:
        # TKFRIGLIVE: the clock / disks / outputs card speaks Hikvision ISAPI only. A recorder of another vendor (Frigate,
        # Provision-ISR) is answered 200 `supported: false` so the screen shows that recorder's own health card instead of a 409
        # on every load; nothing is sent to the device and no write is offered
        from ..mode import ensure_recorder_enabled

        ensure_recorder_enabled(settings)  # a disabled recorder keeps its 409 recorder_unavailable
        return {"time": None, "disks": [], "outputs": [], "errors": {}, "can": {k: False for k in _can(conn, principal)}, "recorder_id": recorder_id,
                "supported": False, "reason": "not_supported_for_recorder", "vendor": vendor}
    out: dict[str, Any] = {"time": None, "disks": [], "outputs": [], "errors": {}, "can": _can(conn, principal), "recorder_id": recorder_id, "supported": True}
    out["writes_enabled"] = camera_reboot.writes_on(settings)  # owner 07.11 (2א): the NVR reboot also needs the writes switch
    out["can"]["reboot"] = out["can"]["reboot"] and out["writes_enabled"]
    # CR-NVR-GUARD-2438 (owner O2 = b): so do the clock / NTP and OSD settings; disk test and output pulse are operational
    out["can"]["time"] = out["can"]["time"] and out["writes_enabled"]
    out["can"]["osd"] = out["can"]["osd"] and out["writes_enabled"]
    tz = zone(setting_value(conn, "time.zone"))
    with unlocked(conn):
        client = nvr_write._client(settings)
        try:
            for key, fn in (("time", lambda: nvr_system.time_status(settings, client=client, tz=tz)), ("disks", lambda: nvr_system.hdd_list(settings, client=client)), ("outputs", lambda: nvr_system.alarm_outputs(settings, client=client))):
                try:
                    out[key] = fn()
                except ApiError as exc:
                    out["errors"][key] = exc.code
        finally:
            client.close()
    return out


class TimeIn(_Body):
    sync_now: bool = False
    mode: str | None = Field(default=None, pattern="^(NTP|manual)$")


@router.put("/nvr/time")
def set_time(body: TimeIn, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn),
             recorder_id: str = Query(PRIMARY, max_length=40)) -> dict[str, Any]:
    require(conn, principal, "nvr.config.time", INSTALLATION)
    settings = recorder_settings(request, conn, recorder_id, principal, "nvr.config.time")
    if not body.sync_now and not body.mode:
        raise ApiError(422, "validation", "אין מה לכתוב: סנכרון או מצב.")
    _guard(settings, conn, principal, "time", request, "clock")
    tz = zone(setting_value(conn, "time.zone"))
    with unlocked(conn):
        if body.sync_now:
            return nvr_system.sync_clock(settings, conn, principal, mode=body.mode, request_id=_rid(request), tz=tz)
        return nvr_system.set_time_mode(settings, conn, principal, mode=body.mode or "NTP", request_id=_rid(request))


class NtpIn(_Body):
    host: str = Field(min_length=1, max_length=120, pattern=r"^[A-Za-z0-9.\-]+$")
    port: int = Field(default=123, ge=1, le=65535)
    interval_min: int | None = Field(default=None, ge=1, le=10080)


@router.put("/nvr/ntp")
def set_ntp(body: NtpIn, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn),
            recorder_id: str = Query(PRIMARY, max_length=40)) -> dict[str, Any]:
    require(conn, principal, "nvr.config.time", INSTALLATION)
    settings = recorder_settings(request, conn, recorder_id, principal, "nvr.config.time")
    _guard(settings, conn, principal, "time", request, "ntp")
    with unlocked(conn):
        return nvr_system.set_ntp(settings, conn, principal, host=body.host, port=body.port, interval_min=body.interval_min, request_id=_rid(request))


class PulseIn(_Body):
    """FIX-NVR-PULSE-2560 (deep review VD-04): a physical command carries its own confirmation and request id, like every other one."""
    confirm: bool
    client_request_id: str = Field(min_length=1, max_length=80)

    @field_validator("confirm")
    @classmethod
    def _must_confirm(cls, v: bool) -> bool:
        if v is not True:
            raise ValueError("confirm must be true")
        return v


@router.post("/nvr/outputs/{output_id}/pulse", status_code=201)
def pulse_output(output_id: int, body: PulseIn, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn),
                 recorder_id: str = Query(PRIMARY, max_length=40)) -> dict[str, Any]:
    require(conn, principal, "nvr.alarm_output", INSTALLATION)
    settings = recorder_settings(request, conn, recorder_id, principal, "nvr.alarm_output")
    with unlocked(conn):
        return nvr_system.pulse_output(settings, conn, principal, output_id, request_id=_rid(request), client_request_id=body.client_request_id)


class SmartIn(_Body):
    kind: str = Field(default="short", pattern="^(short|extended)$")


@router.post("/nvr/storage/{hdd_id}/smart-test", status_code=201)
def smart_test(hdd_id: int, body: SmartIn, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn),
               recorder_id: str = Query(PRIMARY, max_length=40)) -> dict[str, Any]:
    require(conn, principal, "nvr.storage.test", INSTALLATION)
    settings = recorder_settings(request, conn, recorder_id, principal, "nvr.storage.test")
    with unlocked(conn):
        return nvr_system.start_smart_test(settings, conn, principal, hdd_id, body.kind, request_id=_rid(request))


class RebootIn(_Body):
    confirm: str = Field(max_length=20)


@router.post("/nvr/reboot", status_code=201)
def reboot_nvr(body: RebootIn, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn),
               recorder_id: str = Query(PRIMARY, max_length=40)) -> dict[str, Any]:
    """The typed word is the second confirmation the owner asked for (no live video / recording for 1-2 minutes)."""
    require(conn, principal, "nvr.system.reboot", INSTALLATION)
    settings = recorder_settings(request, conn, recorder_id, principal, "nvr.system.reboot")
    if str(settings.nvr_vendor or "").strip().lower() in nvr.ISAPI_VENDORS and not camera_reboot.writes_on(settings):
        # another vendor keeps its own 409 vendor_unsupported from the device layer (nothing built, nothing sent).
        # Owner 07.11 (2א): one rule for every change to the recorder - the NVR reboot also needs the writes switch, like the
        # camera reboot. Refused before the typed word is checked and before anything is sent.
        audit(conn, actor=principal, action="nvr.write", decision="denied", resource_type="nvr", resource_id="system", reason="nvr_writes_off",
              request_id=_rid(request), details={"kind": "reboot", "recorder_id": recorder_id})
        raise ApiError(409, "nvr_writes_off", "שינויים ב־NVR כבויים. אפשר להפעיל אותם בהגדרות החיבור של ה־NVR.", details={"recorder_id": recorder_id})
    if body.confirm.strip().upper() != "RESTART":
        raise ApiError(422, "confirm_required", "יש להקליד RESTART כדי להפעיל מחדש.")
    from ..services import bulk_reboot  # BULK-REBOOT-2631: refused (409 bulk_reboot_running) while a camera job of this recorder runs

    with bulk_reboot.recorder_reboot_slot(conn, principal, settings.nvr_recorder_id or PRIMARY, _rid(request)), unlocked(conn):
        return nvr_system.reboot(settings, conn, principal, request_id=_rid(request))


# ---------------------------------------------------------------- CAMERA-REBOOT-2407: reboot one camera through its NVR

def _camera_row(conn: sqlite3.Connection, camera_id: str) -> sqlite3.Row:
    cam = store.camera(conn, camera_id)
    if not cam:
        raise ApiError(404, "not_found", "המצלמה לא נמצאה.")
    return cam


@router.get("/cameras/{camera_id}/reboot")
def camera_reboot_status(camera_id: str, request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """Whether the caller may reboot this camera now and, if not, why (`not_supported` / `no_permission` / `writes_off` /
    `cooldown`). Readable by whoever sees the camera live; nothing is sent to a device."""
    require_camera(conn, principal, camera_id, "video.live")  # T055: 403 before 404
    cam = _camera_row(conn, camera_id)
    permitted = (authorize(conn, principal, camera_reboot.PERMISSION, INSTALLATION).allowed
                 and authorize(conn, principal, camera_reboot.PERMISSION, ("camera", camera_id)).allowed)
    return camera_reboot.state(conn, camera_settings(settings_of(request), cam), camera_id, permitted=permitted)


class CameraRebootIn(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)  # only the JSON literal true confirms ("yes", 1 are refused)
    confirm: bool = False


@router.post("/cameras/{camera_id}/reboot", status_code=201)
def camera_reboot_run(camera_id: str, body: CameraRebootIn, request: Request, principal: Principal = Depends(current_principal),
                      conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Reboot the camera behind this NVR channel (legacy parity P09). Sensitive permission + camera scope, Hikvision only, the
    NVR-writes switch on, `confirm: true`, rate limited, audited and recorded (services/camera_reboot.py)."""
    require(conn, principal, camera_reboot.PERMISSION, INSTALLATION)
    require_camera(conn, principal, camera_id, camera_reboot.PERMISSION)  # T055: a denied camera is refused (403 before 404)
    cam = _camera_row(conn, camera_id)
    settings = camera_settings(settings_of(request), cam)
    ticket = camera_reboot.prepare(settings, conn, principal, cam, confirm=body.confirm, request_id=_rid(request))
    with unlocked(conn):  # the device call outside the write lock; the reserved row is already committed
        outcome = camera_reboot.send(settings, ticket["path"])
    return camera_reboot.finish(settings, conn, principal, ticket, outcome, request_id=_rid(request))


# CR-022: GET / PUT /nvr/connection moved to routers/nvr_connection.py (stored in Arx, encrypted password, restart to apply);
# the 0.1.71 handlers that wrote the add-on options through the Supervisor are gone.


class OsdIn(_Body):
    name_enabled: bool | None = None
    datetime_enabled: bool | None = None
    date_style: str | None = Field(default=None, pattern="^(MM-DD-YYYY|DD-MM-YYYY|YYYY-MM-DD|MM/DD/YYYY|DD/MM/YYYY|YYYY/MM/DD)$")
    time_style: str | None = Field(default=None, pattern="^(24hour|12hour)$")
    display_week: bool | None = None


def _camera_config_scope(conn: sqlite3.Connection, principal: Principal, camera_id: str, write: str | None) -> None:
    """T055: the camera's own NVR settings follow the camera scope. NVR configuration stays an installation-wide grant
    (checked by each route first); on top, the permission used must also hold on this camera's chain - so an explicit
    deny on the camera (or its floor / site) takes the camera's settings away even from an installation-wide holder.
    A read needs any of the permissions _require_read accepts, on the camera."""
    from ..services.access import camera_allowed, require_camera

    if write:
        require_camera(conn, principal, camera_id, write)
        return
    if not any(camera_allowed(conn, principal, camera_id, perm) for perm in ("system.configure", NOTIFY_PERMISSION, *NVR_PERMISSIONS)):
        require_camera(conn, principal, camera_id, "system.configure")  # the audited 403


def _channel_of(conn: sqlite3.Connection, camera_id: str, principal: Principal, write: str | None = None) -> tuple[sqlite3.Row, int]:
    _camera_config_scope(conn, principal, camera_id, write)  # T055: 403 before 404
    cam = store.channel_row(conn, camera_id)
    if not cam or cam["channel"] is None:
        raise ApiError(404, "not_found", "המצלמה לא נמצאה.")
    return cam, int(cam["channel"])


@router.get("/cameras/{camera_id}/osd")
def get_osd(camera_id: str, request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    _require_read(conn, principal)
    cam, ch = _channel_of(conn, camera_id, principal)
    with unlocked(conn):
        st = nvr_system.osd_status(camera_settings(settings_of(request), cam), ch)
    return {**st, "camera_id": camera_id, "channel": ch, "vms_name": cam["alias"] or cam["name_source"] or f"ערוץ {ch}",
            "can_write": authorize(conn, principal, "nvr.config.osd", INSTALLATION).allowed and nvr_write_guard.writes_on(camera_settings(settings_of(request), cam)),
            "writes_enabled": nvr_write_guard.writes_on(camera_settings(settings_of(request), cam)), "date_styles": list(nvr_system.DATE_STYLES)}


@router.put("/cameras/{camera_id}/osd")
def set_osd(camera_id: str, body: OsdIn, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    require(conn, principal, "nvr.config.osd", INSTALLATION)
    cam, ch = _channel_of(conn, camera_id, principal, "nvr.config.osd")
    parts = [sysnote(p) for p, v in (("nvr.part.name", body.name_enabled), ("nvr.part.datetime", body.datetime_enabled), ("nvr.part.date_style", body.date_style),
                                     ("nvr.part.time_style", body.time_style), ("nvr.part.weekday", body.display_week)) if v is not None]
    if not parts:
        raise ApiError(422, "validation", "אין מה לכתוב.")
    _guard(camera_settings(settings_of(request), cam), conn, principal, "osd", request, f"osd-{ch}")
    with unlocked(conn):
        return nvr_write.apply_change(camera_settings(settings_of(request), cam), conn, principal, kind="osd", permission="nvr.config.osd", target=f"osd-{ch}", path=nvr_system.overlays_path(ch),
                                      mutate=lambda x: nvr_system.osd_document(x, name_enabled=body.name_enabled, datetime_enabled=body.datetime_enabled, date_style=body.date_style, time_style=body.time_style, display_week=body.display_week),
                                      note=sysnote("nvr.osd", parts=notes_join(" + ", parts)), request_id=_rid(request), camera_id=camera_id)


class NameIn(_Body):
    name: str | None = Field(default=None, min_length=1, max_length=32)  # absent = the VMS name


@router.post("/cameras/{camera_id}/osd/name", status_code=201)
def write_channel_name(camera_id: str, body: NameIn, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    require(conn, principal, "nvr.config.osd", INSTALLATION)
    cam, ch = _channel_of(conn, camera_id, principal, "nvr.config.osd")
    name = (body.name or cam["alias"] or cam["name_source"] or dn.name("nvr.channel", dn.lang_of(conn, principal), n=ch))[:32]  # I18N-EN-2490 (owner N53)
    _guard(camera_settings(settings_of(request), cam), conn, principal, "osd", request, f"name-{ch}")
    with unlocked(conn):
        rec = nvr_system.set_channel_name(camera_settings(settings_of(request), cam), conn, principal, ch, name, request_id=_rid(request), camera_id=camera_id)
    return {**rec, "name": name}


# ---------------------------------------------------------------- 0.1.72: schedules (B5, C1) and smart rules (B4)

def _track_of(conn: sqlite3.Connection, camera_id: str, principal: Principal, write: str | None = None) -> tuple[sqlite3.Row, int, int]:
    _camera_config_scope(conn, principal, camera_id, write)  # T055: 403 before 404
    cam = store.track_row(conn, camera_id)
    if not cam or cam["channel"] is None:
        raise ApiError(404, "not_found", "המצלמה לא נמצאה.")
    ch = int(cam["channel"])
    return cam, ch, int(cam["main_track"] or f"{ch}01")


@router.get("/cameras/{camera_id}/schedules")
def get_schedules(camera_id: str, request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """Arming schedules of motion / line crossing / intrusion and the main track's recording schedule (read-only)."""
    _require_read(conn, principal)
    cam, ch, track = _track_of(conn, camera_id, principal)
    settings = camera_settings(settings_of(request), cam)
    writes = nvr_write_guard.writes_on(settings)  # CR-NVR-GUARD-2438: both schedules are settings changes
    out: dict[str, Any] = {"camera_id": camera_id, "channel": ch, "track_id": track, "arming": {}, "record": None, "unsupported": {},
                           "can": {"events": writes and authorize(conn, principal, "nvr.config.events", INSTALLATION).allowed,
                                   "schedule": writes and authorize(conn, principal, "nvr.config.schedule", INSTALLATION).allowed},
                           "writes_enabled": writes, "modes": list(nvr_schedule.RECORD_MODES)}
    with unlocked(conn):
        client = nvr_write._client(settings)
        try:
            for kind in nvr_schedule.SCHEDULE_KINDS:
                status, text = nvr_write._probe(client, nvr_schedule.schedule_path(kind, ch))
                if status == 200:
                    out["arming"][kind] = nvr_schedule.week_from_schedule(text)
                else:
                    out["unsupported"][kind] = nvr_write.response_status(text)[1] or str(status)
            status, text = nvr_write._probe(client, nvr_schedule.track_path(track))
            if status == 200:
                out["record"] = nvr_schedule.record_from_track(text)
            else:
                out["unsupported"]["record"] = nvr_write.response_status(text)[1] or str(status)
        finally:
            client.close()
    return out


class WeekIn(_Body):
    days: list[list[dict[str, Any]]] = Field(min_length=7, max_length=7)
    was: dict[str, Any] | None = Field(default=None, max_length=1)  # {days} as the form was opened with (LOST-EDITS-REST-C-2830)


@router.put("/cameras/{camera_id}/schedules/{kind}")
def set_arming(camera_id: str, kind: str, body: WeekIn, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    require(conn, principal, "nvr.config.events", INSTALLATION)
    if kind not in nvr_schedule.SCHEDULE_KINDS:
        raise ApiError(404, "not_found", "סוג לוח לא מוכר.")
    cam, ch, _track = _track_of(conn, camera_id, principal, "nvr.config.events")
    days = nvr_schedule.check_week(body.days)
    active = sum(len(d) for d in days)
    settings = camera_settings(settings_of(request), cam)
    path = nvr_schedule.schedule_path(kind, ch)

    def document(x: str) -> str:
        nvr_schedule.unmoved({"days": nvr_schedule.week_from_schedule(x)}, body.was, {"days": days})
        return nvr_schedule.schedule_document(x, days)

    _guard(settings, conn, principal, "schedule", request, f"{kind}-schedule-{ch}")
    with unlocked(conn):
        client = nvr_write._client(settings)
        try:
            status, _text = nvr_write._probe(client, path)
            if status != 200:
                raise ApiError(409, "nvr_not_supported", "לערוץ הזה אין לוח זימון מהסוג הזה ב־NVR.", details={"kind": kind, "status": status})
            return nvr_write.apply_change(settings, conn, principal, kind="schedule", permission="nvr.config.events", target=f"{kind}-schedule-{ch}", path=path,
                                          mutate=document, note=sysnote("nvr.arming", type=_type_word(nvr_schedule.SCHEDULE_KINDS[kind][1], kind), count=active), request_id=_rid(request), client=client, camera_id=camera_id)
        finally:
            client.close()


class RecordScheduleIn(_Body):
    days: list[list[dict[str, Any]]] | None = Field(default=None, min_length=7, max_length=7)
    enabled: bool | None = None
    schedule_enabled: bool | None = None
    was: dict[str, Any] | None = Field(default=None, max_length=3)  # what of these the form was opened with (LOST-EDITS-REST-C-2830)


@router.put("/cameras/{camera_id}/record-schedule")
def set_record_schedule(camera_id: str, body: RecordScheduleIn, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """C1: the weekly recording schedule of the main track; a mistake here means hours without recording, so the UI
    shows the difference first and the change log keeps the previous document for a one-click rollback."""
    require(conn, principal, "nvr.config.schedule", INSTALLATION)
    cam, ch, track = _track_of(conn, camera_id, principal, "nvr.config.schedule")
    days = nvr_schedule.check_week(body.days, modes=True) if body.days is not None else None
    if days is None and body.enabled is None and body.schedule_enabled is None:
        raise ApiError(422, "validation", "אין מה לכתוב.")
    parts = [sysnote(p) for p, v in (("nvr.part.week", days), ("nvr.part.recording", body.enabled), ("nvr.part.schedule_on", body.schedule_enabled)) if v is not None]

    def document(x: str) -> str:
        new = {k: v for k, v in (("days", days), ("enabled", body.enabled), ("schedule_enabled", body.schedule_enabled)) if v is not None}
        nvr_schedule.unmoved(nvr_schedule.record_from_track(x), body.was, new)
        return nvr_schedule.track_document(x, days, enabled=body.enabled, schedule_enabled=body.schedule_enabled)

    _guard(camera_settings(settings_of(request), cam), conn, principal, "record_schedule", request, f"track-{track}")
    with unlocked(conn):
        return nvr_write.apply_change(camera_settings(settings_of(request), cam), conn, principal, kind="record_schedule", permission="nvr.config.schedule", target=f"track-{track}", path=nvr_schedule.track_path(track),
                                      mutate=document, note=sysnote("nvr.record_schedule", parts=notes_join(" + ", parts)), request_id=_rid(request), camera_id=camera_id)


@router.get("/cameras/{camera_id}/smart")
def get_smart(camera_id: str, request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    _require_read(conn, principal)
    cam, ch, _track = _track_of(conn, camera_id, principal)
    settings = camera_settings(settings_of(request), cam)
    with unlocked(conn):
        client = nvr_write._client(settings)
        try:
            s1, line = nvr_write._probe(client, f"/ISAPI/Smart/LineDetection/{ch}")
            s2, field = nvr_write._probe(client, f"/ISAPI/Smart/FieldDetection/{ch}")
        finally:
            client.close()
    out = nvr_schedule.smart_from_docs(line if s1 == 200 else None, field if s2 == 200 else None)
    writes = nvr_write_guard.writes_on(settings)
    return {**out, "camera_id": camera_id, "channel": ch, "can_write": writes and authorize(conn, principal, "nvr.config.smart", INSTALLATION).allowed, "writes_enabled": writes}


class SmartRulesIn(_Body):
    line: dict[str, Any] | None = None
    field: dict[str, Any] | None = None
    was: dict[str, Any] | None = Field(default=None, max_length=2)  # {line, field} as the form was opened with (LOST-EDITS-REST-C-2830)


@router.put("/cameras/{camera_id}/smart")
def set_smart(camera_id: str, body: SmartRulesIn, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """B4: line crossing and intrusion rules - one recorded change per document; the zones cache is dropped so the
    camera screen shows the new shapes right away."""
    require(conn, principal, "nvr.config.smart", INSTALLATION)
    cam, ch, _track = _track_of(conn, camera_id, principal, "nvr.config.smart")
    if body.line is None and body.field is None:
        raise ApiError(422, "validation", "אין מה לכתוב.")
    from .cameras import _ZONES_CACHE

    settings = camera_settings(settings_of(request), cam)
    _guard(settings, conn, principal, "smart", request, f"smart-{ch}")
    results: dict[str, Any] = {}

    def write(key: str, spec: dict[str, Any], path: str, build: Any, note: Any) -> None:
        """The lab firmware writes shapes and parameters but answers invalidOperation when the document is enabled
        through the NVR (the camera's own VCA resource decides): retry without the enable flag and say so."""
        def document(x: str) -> str:  # the first try only: at the second the recorder may already hold the shapes of the first
            nvr_schedule.unmoved(nvr_schedule.smart_from_docs(x if key == "line" else None, x if key == "field" else None), body.was, {key: spec})
            return build(x, spec)

        try:
            results[key] = nvr_write.apply_change(settings, conn, principal, kind="smart", permission="nvr.config.smart", target=f"{key}-{ch}", path=path, mutate=document, note=note, request_id=_rid(request), camera_id=camera_id)
        except ApiError as exc:
            if exc.code != "source_forbidden" or not spec.get("enabled"):
                raise
            shapes = {k: v for k, v in spec.items() if k != "enabled"}
            results[key] = nvr_write.apply_change(settings, conn, principal, kind="smart", permission="nvr.config.smart", target=f"{key}-{ch}", path=path, mutate=lambda x: build(x, shapes), note=sysnote("nvr.enable_refused", note=note), request_id=_rid(request), camera_id=camera_id)
            results[key]["enable_refused"] = True

    with unlocked(conn):
        if body.line is not None:
            write("line", body.line, f"/ISAPI/Smart/LineDetection/{ch}", nvr_schedule.line_document, sysnote("nvr.smart_line", count=len((body.line or {}).get('lines') or [])))
        if body.field is not None:
            try:
                write("field", body.field, f"/ISAPI/Smart/FieldDetection/{ch}", nvr_schedule.field_document, sysnote("nvr.smart_field", count=len((body.field or {}).get('regions') or [])))
            except ApiError as exc:
                if (results.get("line") or {}).get("status") in (None, "unchanged"):
                    raise  # nothing was written before it: the refusal stands as it is
                _ZONES_CACHE.pop(camera_id, None)
                raise smart_partial_error(results, "line", "field", exc) from exc
    _ZONES_CACHE.pop(camera_id, None)
    return results


def smart_partial_error(results: dict[str, Any], applied: str, failed: str, exc: ApiError) -> ApiError:
    """FIX-VIDEO2-2570 (VD2-09): the first smart-rule document was written (and recorded) and the second one was not - say exactly that,
    never a bare "failed" that hides a rule the recorder now has. The second document's own outcome stays: its HTTP status, its code
    (`details.cause`) and an unknown outcome (`details.outcome`) when it may have been written after all; the written one's change record
    is in `details.applied` (one click to roll it back on the change log)."""
    reason = Lit({"he": str(exc.message_in("he")), "en": str(exc.message_in("en"))})
    msg = _t("nvr_smart.partial", applied=_t(f"nvr_smart.{applied}"), failed=_t(f"nvr_smart.{failed}"), reason=reason)
    inner = exc.details or {}
    details: dict[str, Any] = {"applied": {applied: results[applied]}, "failed": {failed: {"code": exc.code, **({"outcome": inner["outcome"]} if inner.get("outcome") else {})}},
                               "cause": exc.code, "partial": True}
    if inner.get("outcome"):
        details["outcome"] = inner["outcome"]
    return ApiError(exc.status, "smart_partial_write", msg, retryable=False, details=details)


def _stream_visible(conn: sqlite3.Connection, principal: Principal) -> Callable[[str | None], bool] | None:
    """CR-020 S2 review M1: which `stream_encoding` changes this caller may see - the documents of such a change carry the
    stream's whole element (transport ports, multicast address). Only holders of `nvr.configure` at installation scope,
    and of those only the changes of cameras in their nvr.configure camera scope (T055). None = no stream change at all."""
    if not authorize(conn, principal, nvr_settings.WRITE_PERMISSION, INSTALLATION).allowed:
        return None
    from ..services.access import camera_scope

    scope = camera_scope(conn, principal, nvr_settings.WRITE_PERMISSION)
    return lambda camera_id: scope.everything if not camera_id else scope.allows(camera_id)


def _require_stream_change(conn: sqlite3.Connection, principal: Principal, r: sqlite3.Row) -> None:
    """A `stream_encoding` change (its documents, its undo) needs nvr.configure at installation AND on its camera: 403, audited."""
    require(conn, principal, nvr_settings.WRITE_PERMISSION, INSTALLATION)
    if r["camera_id"]:
        require_camera(conn, principal, r["camera_id"], nvr_settings.WRITE_PERMISSION)


# VIDEO-SECFIX-2520 (deep review V-04): the permissions that open a camera's NVR settings for reading (_camera_config_scope)
READ_PERMISSIONS = ("system.configure", NOTIFY_PERMISSION, *NVR_PERMISSIONS)


def _require_change_cameras(conn: sqlite3.Connection, principal: Principal, r: sqlite3.Row, permissions: tuple[str, ...]) -> None:
    """VIDEO-SECFIX-2520 (deep review V-04): a change of a camera's setting keeps that camera's scope (T055) - its documents and
    its undo are refused (403, audited) unless one of `permissions` holds on every camera the row touches
    (nvr_write.change_cameras: the camera recorded with it, and the camera on the channel / track it writes to). A camera-level
    row whose camera cannot be determined (written before 2.52 for a channel no camera holds now) fails closed: only a caller
    holding one of `permissions` on every camera (no deny anywhere) passes. A recorder-level change (clock, NTP, ...) has no
    camera scope. The first permission is the one an audited refusal names."""
    from ..services.access import camera_allowed, camera_scope

    camera_level, cams = nvr_write.change_cameras(conn, r)
    if not camera_level:
        require_recorder(conn, principal, r["recorder_id"] or PRIMARY, *permissions)  # PAGE-ACCESS-2770-SWEEP: the recorder it changed
        return
    if not cams:
        if any(camera_scope(conn, principal, perm).everything for perm in permissions):
            return
        audit(conn, actor=principal, action=permissions[0], decision="denied", resource_type="nvr", resource_id=r["target"], reason="camera_unknown",
              details={"change_id": r["id"], "kind": r["kind"]})
        raise forbidden(permission=permissions[0], target_type="nvr", target_id=r["target"], reason="camera_unknown")
    for cid in sorted(cams):
        if not any(camera_allowed(conn, principal, cid, perm) for perm in permissions):
            require_camera(conn, principal, cid, permissions[0])  # the audited 403 naming the camera


def _change_visible(conn: sqlite3.Connection, principal: Principal) -> Callable[[sqlite3.Row], bool] | None:
    """VIDEO-SECFIX-2520 (deep review V-04): which non-stream rows of the change log this caller may see - the read rule of a
    camera's NVR settings over the row's cameras (fail closed as in _require_change_cameras). None = all of them (a caller
    holding a read permission on every camera)."""
    from ..services.access import camera_scope

    scopes = [camera_scope(conn, principal, perm) for perm in READ_PERMISSIONS]
    sources = Sources(conn, principal)
    if any(sc.everything for sc in scopes) and not sources.limited:
        return None

    def visible(r: sqlite3.Row) -> bool:
        camera_level, cams = nvr_write.change_cameras(conn, r)
        if not camera_level:
            return sources.recorder(r["recorder_id"] or PRIMARY, *READ_PERMISSIONS)  # PAGE-ACCESS-2770-SWEEP
        return bool(cams) and all(any(sc.allows(cid) for sc in scopes) for cid in cams)

    return visible


@router.get("/nvr/changes")
def list_changes(request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn), limit: int = Query(50, ge=1, le=500),
                 camera_id: str | None = Query(None, max_length=64), recorder_id: str | None = Query(None, max_length=40),
                 partially_restored: bool = Query(False)) -> dict[str, Any]:
    """The change log, newest first; stream_encoding rows only for nvr.configure + camera scope (CR-020 S2 M1); fields is an object.
    CR-NVR-GUARD-2438: each row says whether its recorder's settings switch is on now (`writes_enabled`: the undo needs it).
    PROVISION-H265-PROFILES-2640 (re-review R5, R9): every stream row carries `partially_restored` (derived on read);
    `?partially_restored=true` lists only those changes, whatever their age (the editor pins them above its last five)."""
    _require_read(conn, principal)
    if partially_restored:
        visible = _stream_visible(conn, principal)
        rows = [nvr_write._row(r) for r in nvr_settings.partial_changes(conn, camera_id=camera_id, recorder_id=recorder_id, limit=limit)
                if visible is not None and visible(r["camera_id"])]
    else:
        rows = nvr_write.list_changes(conn, limit, camera_id=camera_id, stream_visible=_stream_visible(conn, principal), recorder_id=recorder_id,
                                      row_visible=_change_visible(conn, principal))
    partial = nvr_settings.partial_ids(conn, [r["id"] for r in rows if r.get("kind") == nvr_settings.KIND and r.get("error") == nvr_settings.PARTIAL])
    for row in rows:
        if row.get("kind") == nvr_settings.KIND:
            row["partially_restored"] = row["id"] in partial
    on: dict[str, bool] = {}
    for row in rows:
        rid = row.get("recorder_id") or PRIMARY
        if rid not in on:
            on[rid] = nvr_write_guard.writes_on(settings_for(settings_of(request), rid))
        row["writes_enabled"] = on[rid]
    return localize_for(conn, principal, {"changes": rows})  # I18N-SYSNOTES-2630: each note in the reader's language


@router.get("/nvr/changes/{change_id}")
def get_change(change_id: str, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The change with both documents (for the "before / after" view). A stream change only for its installer (review M1).
    VIDEO-SECFIX-2520 (deep review V-04): any other change of a camera's setting only for a caller who may read that camera's
    NVR settings (the change's own permission first, then the other read permissions)."""
    _require_read(conn, principal)
    r = nvr_write.get_change(conn, change_id)
    if not r:
        raise ApiError(404, "not_found", "השינוי לא נמצא.")
    if r["kind"] == nvr_settings.KIND:
        _require_stream_change(conn, principal, r)
        return localize_for(conn, principal, nvr_write.change_detail(r) | {"partially_restored": nvr_settings.is_partial(conn, r)})
    _require_change_cameras(conn, principal, r, (r["permission"], *(p for p in READ_PERMISSIONS if p != r["permission"])))
    return localize_for(conn, principal, nvr_write.change_detail(r))  # I18N-SYSNOTES-2630: the note in the reader's language


def json_body(raw: bytes) -> Any:
    """The JSON value of a raw body; None when empty, `MALFORMED` when it is not JSON (the handler refuses it, audited).
    CR-020 S2C review finding 7: a deeply nested body (inside the 1 MB cap) raises RecursionError, not ValueError - it is
    MALFORMED too (a clean audited 422, never a bare 500); so is a body the parser runs out of memory on."""
    if not raw:
        return None
    try:
        return json.loads(raw)
    except (ValueError, RecursionError, MemoryError):
        return MALFORMED


MALFORMED = object()


def _rollback_gate(change_id: str, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> Principal:
    """The undo's permission, on the read connection before the body is read: a `stream_encoding` change needs nvr.configure
    at installation AND on its camera (CR-020 S2), any other change the sensitive permission it was made with."""
    r = nvr_write.get_change(conn, change_id)
    if not r:
        raise ApiError(404, "not_found", "השינוי לא נמצא.")
    if r["kind"] == nvr_settings.KIND:
        _require_stream_change(conn, principal, r)
    else:
        require(conn, principal, r["permission"], INSTALLATION)
        # NVRMASK-295 (a mask), VIDEO-SECFIX-2520 (deep review V-04, every camera setting): the undo needs the change's own
        # permission on its camera too - the rule of the write it undoes; a camera that cannot be determined fails closed
        _require_change_cameras(conn, principal, r, (r["permission"],))
    return principal


@router.post("/nvr/changes/{change_id}/rollback", status_code=201, openapi_extra={"requestBody": {"required": False, "content": {"application/json": {"schema": {
    "type": "object", "properties": {"confirm": {"type": "boolean", "enum": [True], "description": "required for a stream_encoding change (CR-020 S2)"},
                                     "restore_remaining": {"type": "boolean", "description": "stream_encoding: the operator's explicit 'restore the remaining "
                                                           "values' - writes exactly the recorded before-values still missing, unconfirmed ones included "
                                                           "(PROVISION-H265-PROFILES-2640); needs `if_match` and `fields`"},
                                     "if_match": {"type": "string", "description": "with restore_remaining: the etag of the stream reading the confirmation was built "
                                                  "from; another etag answers 409 stale and writes nothing"},
                                     "fields": {"type": "object", "description": "with restore_remaining: {field: value to write} exactly as the confirmation showed "
                                                "it; another set answers 409 stale and writes nothing"},
                                     "leave_as_is": {"type": "boolean", "description": "stream_encoding: 'leave as it is' - closes a partially restored change "
                                                     "(status closed_partial) without any device write, audited"},
                                     "force": {"type": "boolean", "description": "any other change: undo although the device no longer holds what the change left "
                                               "(409 changed_since) or the change was undone already (409 already_rolled_back) (CAST-RELAY-HARDEN-2540)"}}}}}}})
def rollback_change(change_id: str, request: Request, principal: Principal = Depends(_rollback_gate), raw: bytes = Depends(_raw_body),
                    conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Undo. stream_encoding: nvr.configure + camera, body {"confirm": true} (+ `"restore_remaining": true` with `if_match` and `fields`,
    the explicit action that also writes back values recorded as unconfirmed, bound to what its confirmation showed; or
    `"leave_as_is": true`, which closes a partially restored change without writing), 201 {change, stream, rollback_of, device_changed,
    not_restored, reboot_required} (`written: false` when the stream already showed every recorded value); 409 `nvr_partially_restored`
    {remaining, unconfirmed} while recorded before-values are still missing. Leave: 201 {change, left, written: false}."""
    r = nvr_write.get_change(conn, change_id)
    if not r:
        raise ApiError(404, "not_found", "השינוי לא נמצא.")
    if r["kind"] == nvr_settings.KIND:
        # CR-020 S2: an encoding undo is a guarded write of its own - nvr.configure at installation AND on the change's camera
        # (T055, checked by the gate), the literal `confirm: true` (owner Q3=A: the undo press is the confirmation), then the
        # two-phase service path with the etag-of-after check. Never the generic path below (which records inside `unlocked`).
        body = json_body(raw)
        if not isinstance(body, dict) or body.get("confirm") is not True:
            raise nvr_settings.refuse_attempt(conn, principal, r["camera_id"] or "*", r["stream_ref"] or "", ApiError(422, "confirm_required", "יש לאשר את הביטול."),
                                              _rid(request), action="nvr.rollback")
        settings = settings_of(request)
        if body.get("leave_as_is") is True:  # re-review R2: no device write, so neither the NVR connection nor the write switch is needed
            if body.get("restore_remaining") is True:
                raise nvr_settings.refuse_attempt(conn, principal, r["camera_id"] or "*", r["stream_ref"] or "",
                                                  ApiError(422, "validation", "בקשה לא תקינה."), _rid(request), action="nvr.rollback")
            return nvr_settings.leave_partial(conn, settings, principal, r, request_id=_rid(request))
        ensure_nvr(settings)
        remaining = body.get("restore_remaining") is True
        expect = None
        if remaining:  # re-review R1: bound to the confirmation - the etag it was built from and the exact values it showed
            expect = {"if_match": body.get("if_match"), "fields": body.get("fields")}
            fields = expect["fields"]
            if (not isinstance(expect["if_match"], str) or not expect["if_match"] or len(expect["if_match"]) > 64 or not isinstance(fields, dict) or not fields
                    or len(fields) > len(nvr_settings.WRITE_FIELDS) or any(k not in nvr_settings.WRITE_FIELDS or isinstance(v, (dict, list)) for k, v in fields.items())):
                raise nvr_settings.refuse_attempt(conn, principal, r["camera_id"] or "*", r["stream_ref"] or "",
                                                  ApiError(422, "validation", "בקשה לא תקינה."), _rid(request), action="nvr.rollback")
        return nvr_settings.rollback_stream(conn, settings, principal, r, request_id=_rid(request), remaining=remaining, expect=expect)
    body = json_body(raw)
    force = isinstance(body, dict) and body.get("force") is True  # CAST-RELAY-HARDEN-2540: only the literal true; any other body as before
    with unlocked(conn):
        return nvr_write.rollback(settings_of(request), conn, principal, change_id, request_id=_rid(request), force=force)