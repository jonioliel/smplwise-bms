"""CR-027: the phone app's presence endpoints (docs/api/mobile-presence-contract.md).

Two credentials meet here. A SESSION (the Arx cookie on the remote channel, the Ingress identity locally) registers a device,
lists the caller's own devices and may rename / remove them. A DEVICE TOKEN (`Authorization: Bearer arxd_...`, shown once
at registration, stored hashed) is the app's credential afterwards: config, the notice acknowledgement, event batches,
its own state, rename and unregister. A device token is never an HA token: the routes below resolve it themselves (one
indexed read of the hash) and never hand it to the remote channel's bearer path. Administrators (presence.sensors.view)
see everyone's devices; the settings are system.configure.

Every route opens its own connection, so a device-token call never takes the write gate before it is authenticated
(the same rule the remote channel applies to sessions: refuse from memory first)."""
from __future__ import annotations

import logging
import sqlite3
import threading
import time
from dataclasses import dataclass
from typing import Any, Callable

from fastapi import APIRouter, Body, Depends, Request, Response
from pydantic import BaseModel, ConfigDict, Field

from ..audit import audit
from ..auth import conn_label, resolve_principal, resolve_remote_first, settings_of, touch_user
from ..db import get_setting, is_busy
from ..errors import ApiError, forbidden, not_found
from ..rbac import INSTALLATION, Principal, audited_refusal, authorize, note_grant, permissions_anywhere, require
from ..remote_channel import is_remote
from ..services import mobile_push
from ..services import presence as svc
from ..services import presence_people as people_svc
from ..services import shared_rows
from ..services import ha_user_auth as hua
from ..services.ha_user_auth import bearer_of
from ._common import db_of as _db, rid as _rid
from ..wire import presence as W
from ..wire import wire
from ._form_change import FormChange

router = APIRouter()
log = logging.getLogger("smplwise.presence")

REPORT = "presence.report"
VIEW = "presence.sensors.view"
PEOPLE_VIEW = people_svc.VIEW  # WHOIN034-295: "who is in the building" (sensitive, system_admin by default)
CONFIGURE = "system.configure"
REGISTER_NEEDS_SIGN_IN_HE = "רישום המכשיר דורש כניסה מלאה באפליקציה."


@dataclass
class Caller:
    principal: Principal
    device: dict[str, Any] | None = None  # set when the credential was a device token

    @property
    def via(self) -> str:
        return "device" if self.device else "session"


def _client_key(request: Request) -> str:
    """XSECFIX-297 (review M3): the failure bucket is the caller's ADDRESS (Cloudflare's CF-Connecting-IP behind the tunnel, an IPv6
    /64 as one bucket - ha_user_auth.client_ip / limit_ip), never the presented token: a fresh random token per request no longer
    earns a fresh bucket."""
    return "ip:" + (hua.limit_ip(hua.client_ip(request)) or "?")


RATE_LIMITED_HE = "יותר מדי ניסיונות. נסו שוב בעוד דקה."

# CR-W2-FOLLOWUPS-2441: a GET here answers from its read connection whatever the write lock is doing. The side rows such a read
# records (a phone's last-seen stamp, the throttled "who is in the building" view row) wait this long for the lock at most; when it
# stays busy the row is left for the next poll instead of failing the read with 500 `database_busy` after BUSY_TIMEOUT_S.
SIDE_WAIT_S = 0.5


def _side_write(request: Request, label: str, write: Callable[[sqlite3.Connection], Any]) -> bool:
    """`write(w)` in a short side transaction that gives up after SIDE_WAIT_S. False when the write lock stayed busy (nothing was
    written); every other failure is raised as before."""
    try:
        with _db(request).write_aside(label=label, wait_s=SIDE_WAIT_S) as w:
            write(w)
    except sqlite3.OperationalError as exc:
        if not is_busy(exc):
            raise
        return False
    return True


# FIX-SA3-2571 (third deep review SA3-04): the remote refusal of a VALID device token is audited at most once per (device, reason)
# per REMOTE_REFUSAL_AUDIT_S, in a short side transaction (SIDE_WAIT_S) - a phone that keeps retrying its event batch neither opens a
# write transaction per try (a 403 that turned into a 5xx under write load) nor writes a durable row per try. Memory only: a restart
# audits the next refusal again. The answer is the same 403 every time.
REMOTE_REFUSAL_AUDIT_S = 3600.0
_REMOTE_REFUSALS_MAX = 5000
_REMOTE_REFUSALS: dict[tuple[str, str], float] = {}
_REMOTE_REFUSALS_LOCK = threading.Lock()


def _remote_refusal_due(device_id: str, reason: str) -> bool:
    """True when this (device, reason) has no audit row within REMOTE_REFUSAL_AUDIT_S (the caller then writes one and notes it)."""
    now = time.monotonic()
    with _REMOTE_REFUSALS_LOCK:
        at = _REMOTE_REFUSALS.get((device_id, reason))
        return at is None or now - at >= REMOTE_REFUSAL_AUDIT_S


def _remote_refusal_noted(device_id: str, reason: str) -> None:
    with _REMOTE_REFUSALS_LOCK:
        if len(_REMOTE_REFUSALS) >= _REMOTE_REFUSALS_MAX:
            for k in list(_REMOTE_REFUSALS)[: _REMOTE_REFUSALS_MAX // 10]:
                _REMOTE_REFUSALS.pop(k, None)
        _REMOTE_REFUSALS.pop((device_id, reason), None)
        _REMOTE_REFUSALS[(device_id, reason)] = time.monotonic()


def _reset_remote_refusals() -> None:
    with _REMOTE_REFUSALS_LOCK:
        _REMOTE_REFUSALS.clear()


def device_caller(request: Request) -> Caller:
    """Device token only. 401 `device_token_invalid` for anything else (the app then forgets its registration).
    XSECFIX-297 (review M3): the token is looked up FIRST - a valid token is never refused by the failure limiter, whatever anonymous
    callers do; only a failed lookup counts, per source address, and a source over its limit gets 429 for its failures. There is no
    installation-wide refusal any more (it let anyone lock every phone out); the global count only logs.
    XSECFIX-297 (review M2 b): on the remote channel the device token obeys the same remote-access policy as a session of its user (a
    wall user never travels; under remote.policy = flag an HA user needs the flag or the administrator default) - 403 otherwise."""
    token = bearer_of(request)
    row = None
    refusal = None
    if token and svc.is_device_token(token):
        with _db(request).connection(mode="read", label="presence.device") as conn:
            row = svc.by_token(conn, token)
            principal = svc.principal_of(conn, row) if row is not None else None
            if row is not None and is_remote(request):
                from ..services import app_refresh

                refusal = app_refresh._remote_refusal(conn, row["user_id"])
    if row is None:
        key = _client_key(request)
        blocked = svc.TOKEN_FAILURES.blocked(key)
        svc.token_failure_seen(key)
        if blocked:
            raise ApiError(429, "rate_limited", RATE_LIMITED_HE, retryable=True, details={"retry_after_s": 60})
        raise ApiError(401, "device_token_invalid", "רישום המכשיר אינו תקף. יש לרשום את המכשיר מחדש.")
    if refusal is not None:
        # SA2-04 (RELEASE-2570-TRAIN): audited; the lookup above was a read connection. FIX-SA3-2571 (SA3-04): the denied row of THIS
        # refusal is written by `audit_it` in a short side transaction (SIDE_WAIT_S; busy = no row this time, the next try writes it),
        # once per (device, reason) per REMOTE_REFUSAL_AUDIT_S. Same answer as before.
        device_id, why = str(row["id"]), str(refusal)

        def audit_it(w: sqlite3.Connection) -> None:
            audited_refusal(w, principal, err, action="remote.access", resource_type="user", resource_id=str(row["user_id"]), reason=why,
                            request_id=_rid(request), details={"channel": "device_token", "device_id": device_id})
        err = ApiError(403, "remote_not_allowed", "אין לך הרשאה להתחבר למערכת מרחוק.", details={"reason": refusal})
        if _remote_refusal_due(device_id, why) and _side_write(request, "presence.device.remote_refused", audit_it):
            _remote_refusal_noted(device_id, why)
        raise err
    return Caller(principal, dict(row))


def session_caller(request: Request) -> Caller:
    """A signed-in user (never a device token): the Arx session on the remote channel, the Ingress identity locally."""
    token = bearer_of(request)
    if token and svc.is_device_token(token):
        raise ApiError(401, "session_required", "הפעולה הזו דורשת כניסה למערכת, לא רישום מכשיר.")
    principal = resolve_remote_first(request) if is_remote(request) else resolve_principal(request, settings_of(request))
    # PAGE-ACCESS-2770-SWEEP: this router resolves its caller by itself (no auth.shared_steps), so the page gate runs here: the people in the
    # building and every phone of the installation are parts of pages. A device token is not a person at a screen and is not asked.
    from ..services import page_access

    with request.app.state.db.connection(mode="read", label=conn_label(request)) as conn:
        page_access.enforce(conn, principal, request.scope.get("path") or "", _rid(request), root_path=request.scope.get("root_path") or "",
                            method=request.scope.get("method") or "GET")
    return Caller(principal)


def any_caller(request: Request) -> Caller:
    """Device token when one is presented, else a session."""
    token = bearer_of(request)
    if token and svc.is_device_token(token):
        return device_caller(request)
    return session_caller(request)


def _require_anywhere(conn: sqlite3.Connection, principal: Principal, permission: str, request: Request) -> None:
    """A permission held at ANY scope (a floor-scoped viewer registers a phone too)."""
    if permission in permissions_anywhere(conn, principal):
        d = authorize(conn, principal, permission, INSTALLATION)
        note_grant(d if d.allowed else None, permission)
        return
    audit(conn, actor=principal, action=permission, decision="denied", resource_type="installation", resource_id="*", reason="no_binding", request_id=_rid(request))
    raise forbidden(permission=permission)


def _device_or_404(conn: sqlite3.Connection, device_id: str) -> sqlite3.Row:
    row = svc.get_device(conn, device_id)
    if row is None or row["revoked_at"]:
        raise not_found("המכשיר לא נמצא.")
    return row


def _own_device(conn: sqlite3.Connection, caller: Caller, device_id: str, request: Request, *, admin_permission: str | None = None) -> sqlite3.Row:
    """The device the caller may act on: the device of their token (and only that one), one of the session user's own, or -
    with `admin_permission` - anyone's. Another user's device answers like a missing one; the attempt is audited."""
    if caller.device is not None:
        if caller.device["id"] != device_id:
            audit(conn, actor=caller.principal, action="presence.device.access", decision="denied", resource_type="mobile_device", resource_id=device_id, reason="not_own_token",
                  request_id=_rid(request), details={"channel": "app"})
            raise not_found("המכשיר לא נמצא.")
        return _device_or_404(conn, device_id)
    row = _device_or_404(conn, device_id)
    if row["user_id"] == caller.principal.user_id:
        return row
    if admin_permission and authorize(conn, caller.principal, admin_permission, INSTALLATION).allowed:
        note_grant(authorize(conn, caller.principal, admin_permission, INSTALLATION), admin_permission)
        return row
    audit(conn, actor=caller.principal, action="presence.device.access", decision="denied", resource_type="mobile_device", resource_id=device_id, reason="not_owner", request_id=_rid(request))
    raise not_found("המכשיר לא נמצא.")


# ---------------------------------------------------------------- models

class RegisterIn(BaseModel):
    model_config = ConfigDict(extra="ignore")

    name: str = Field(min_length=1, max_length=200)
    platform: str = Field(min_length=2, max_length=16)
    install_id: str = Field(min_length=1, max_length=128)
    app_version: str | None = Field(default=None, max_length=80)
    os_version: str | None = Field(default=None, max_length=80)
    model: str | None = Field(default=None, max_length=80)


class AckIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    notice_version: int


class EventsIn(BaseModel):
    model_config = ConfigDict(extra="ignore")

    events: list[dict[str, Any]] = Field(default_factory=list, max_length=svc.BATCH_MAX)
    status: dict[str, Any] | None = None


class RenameIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=200)


class BreakGlassIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    hours: int = Field(ge=0, le=24 * 14)
    reason: str = Field(default="", max_length=200)


# ---------------------------------------------------------------- registration and the caller's own devices

@router.post("/presence/devices")
def register_device(body: RegisterIn, request: Request, response: Response, caller: Caller = Depends(session_caller)) -> dict[str, Any]:
    """Register this phone for the signed-in user (presence.report, any scope): 201 with the device token shown ONCE; 200 when the
    same install registers again (the token is rotated). The name is unique among the user's devices (409 `device_name_taken`
    with a suggestion). X4 F-2: never from an app WebView session made by the session exchange - a device token would outlive that
    session and its saved sign-in; the app registers after a full sign-in (SX-07)."""
    from ..services import app_session as xs
    from ..services import ha_user_auth as hua

    if xs.is_app_session(hua.session_of(request)):
        with _db(request).connection(label="presence.register") as conn:
            audit(conn, actor=caller.principal, action="presence.device.register", decision="denied", resource_type="mobile_device",
                  reason="sign_in_not_anchorable", request_id=_rid(request), details={"anchor": "web_session"})
        raise ApiError(403, "sign_in_not_anchorable", REGISTER_NEEDS_SIGN_IN_HE)
    with _db(request).connection(label="presence.register") as conn:
        touch_user(conn, caller.principal)
        _require_anywhere(conn, caller.principal, REPORT, request)
        try:
            device, token, created = svc.register(conn, caller.principal, body.model_dump(), caller.principal.source)
        except svc.PresenceError as exc:
            audit(conn, actor=caller.principal, action="presence.device.register", decision="denied", resource_type="mobile_device", reason=exc.code, request_id=_rid(request))
            raise
        audit(conn, actor=caller.principal, action="presence.device.register", decision="allowed", resource_type="mobile_device", resource_id=device["device_id"], request_id=_rid(request),
              details={"platform": device["platform"], "created": created, "app_version": device["app_version"]})
        sid = mobile_push.server_id(conn)
    response.status_code = 201 if created else 200
    return {"device_id": device["device_id"], "device_token": token, "name": device["name"], "registered_at": device["registered_at"], "created": created, "server_id": sid, "relay_url": mobile_push.relay_url()}


@router.get("/presence/devices/me")
def my_devices(request: Request, caller: Caller = Depends(session_caller)) -> dict[str, Any]:
    """The caller's own registered devices (session)."""
    with _db(request).connection(mode="read", label="presence.devices.me") as conn:
        touch_user(conn, caller.principal)
        return {"devices": svc.list_own(conn, caller.principal.user_id)}


@router.get("/presence/devices")
def all_devices(request: Request, caller: Caller = Depends(session_caller), user_id: str | None = None) -> dict[str, Any]:
    """Everyone's registered devices, what each shares and its current presence state (presence.sensors.view)."""
    with _db(request).connection(mode="read", label="presence.devices") as conn:
        touch_user(conn, caller.principal)
        require(conn, caller.principal, VIEW, INSTALLATION)
        return {"devices": svc.list_all(conn, user_id[:128] if user_id else None), "sensors": [{"key": k, **v} for k, v in svc.SENSORS.items()]}


# ---------------------------------------------------------------- the app's config, the notice, the events

@router.get("/presence/config")
def get_config(request: Request, caller: Caller = Depends(any_caller)) -> dict[str, Any]:
    """What the app must know: the master switch, cadence, the notice (text + version), the allowed sensors, geofences; empty
    allow-lists while the installation is off (device token or session)."""
    with _db(request).connection(mode="read", label="presence.config") as conn:
        if caller.device is not None:
            device_id = caller.device["id"]
            _side_write(request, "presence.config touch", lambda w: svc.touch(w, device_id))  # a last-seen stamp: the next poll writes it
        cfg = svc.config_for(conn)
        # The opaque installation id the relay push payload carries as `server` (the app stores it with the origin it registered at).
        sid = get_setting(conn, "push.server_id")
        if not sid:  # only on a database the start-up step could not complete (startup_steps.ensure_push_server_id creates it once)
            with _db(request).write_aside() as w:
                sid = mobile_push.server_id(w)
        cfg["server_id"] = sid
        cfg["relay_url"] = mobile_push.relay_url()  # never the relay key
        cfg["unifiedpush"] = mobile_push.unifiedpush_config(conn, _db(request).write_aside)  # ANDROID-PUSH-2550: a phone without Google services
        if caller.device is not None:
            cfg["device"] = {"device_id": caller.device["id"], "name": caller.device["name"], "notice_ack_version": caller.device["notice_ack_version"]}
        return cfg


@router.post("/presence/devices/{device_id}/ack")
def ack_notice(device_id: str, body: AckIn, request: Request, caller: Caller = Depends(device_caller)) -> dict[str, Any]:
    """The employee read the notice at `notice_version` (device token). 409 `notice_version_stale` when a newer one exists."""
    with _db(request).connection(label="presence.ack") as conn:
        row = _own_device(conn, caller, device_id, request)
        out = svc.ack_notice(conn, row, body.notice_version)
        audit(conn, actor=caller.principal, action="presence.notice.ack", decision="allowed", resource_type="mobile_device", resource_id=device_id, request_id=_rid(request),
              details={"notice_version": body.notice_version, "channel": "app"})
        return out


@router.post("/presence/devices/{device_id}/events")
def post_events(device_id: str, body: EventsIn, request: Request, caller: Caller = Depends(device_caller)) -> dict[str, Any]:
    """A batch of presence / sensor events (device token; <= 50 events, body <= 64 KiB, idempotent per client_event_id) with the
    phone's status. 400 `sensor_not_allowed` names the sensor the app must switch off; 409 `presence_disabled` /
    `notice_ack_required` say why nothing was stored."""
    with _db(request).connection(label="presence.events") as conn:
        row = _own_device(conn, caller, device_id, request)
        return svc.ingest(conn, row, body.events, body.status)


@router.get("/presence/devices/{device_id}/state")
def device_state(device_id: str, request: Request, caller: Caller = Depends(any_caller)) -> dict[str, Any]:
    """The current presence state and reported status of one device: its own token, its owner's session, or presence.sensors.view."""
    with _db(request).connection(mode="read", label="presence.state") as conn:
        row = _own_device(conn, caller, device_id, request, admin_permission=VIEW)
        return svc.state_of(conn, row["id"])


# ---------------------------------------------------------------- manage

@router.patch("/presence/devices/{device_id}")
def rename_device(device_id: str, body: RenameIn, request: Request, caller: Caller = Depends(any_caller)) -> dict[str, Any]:
    """Rename (its own token or the owner's session)."""
    with _db(request).connection(label="presence.rename") as conn:
        row = _own_device(conn, caller, device_id, request)
        out = svc.rename(conn, row, body.name)
        audit(conn, actor=caller.principal, action="presence.device.rename", decision="allowed", resource_type="mobile_device", resource_id=device_id, request_id=_rid(request),
              details={"via": caller.via})
        return out


@router.delete("/presence/devices/{device_id}", status_code=204)
def unregister_device(device_id: str, request: Request, caller: Caller = Depends(any_caller)) -> Response:
    """Unregister: its own token, the owner's session, or an administrator (system.configure). The token stops working at once
    and the device's event log is dropped."""
    with _db(request).connection(label="presence.unregister") as conn:
        row = _own_device(conn, caller, device_id, request, admin_permission=CONFIGURE)
        svc.unregister(conn, row)
        audit(conn, actor=caller.principal, action="presence.device.unregister", decision="allowed", resource_type="mobile_device", resource_id=device_id, request_id=_rid(request),
              details={"via": caller.via, "owner": row["user_id"], "by_admin": row["user_id"] != caller.principal.user_id})
    return Response(status_code=204)


# ---------------------------------------------------------------- the caller's gate

@router.get("/presence/gate")
def my_gate(request: Request, caller: Caller = Depends(session_caller)) -> dict[str, Any]:
    """What the required-sensors policy says about the caller on THIS channel (the app's user agent counts as the app)."""
    with _db(request).connection(mode="read", label="presence.gate") as conn:
        touch_user(conn, caller.principal)
        gate = svc.gate_for(conn, caller.principal.user_id, app=svc.is_app_user_agent(request.headers.get("user-agent")))
        return {"gate": gate, "sensors": {k: v["name_he"] for k, v in svc.SENSORS.items()}}


# ---------------------------------------------------------------- who is in the building (WHOIN034-295)

class OptOutIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    opted_out: bool


@router.get("/presence/people")
def people_in_building(request: Request, caller: Caller = Depends(session_caller)) -> dict[str, Any]:
    """Who the phone app currently places inside, by floor and area (presence.view at any scope; each person is shown only where the
    caller holds it). Empty while the master switch is off; opted-out people are only counted; audited once per viewer per 10 minutes."""
    with _db(request).connection(mode="read", label="presence.people") as conn:
        touch_user(conn, caller.principal)
        if PEOPLE_VIEW not in permissions_anywhere(conn, caller.principal):
            with _db(request).write_aside() as w:
                audit(w, actor=caller.principal, action=PEOPLE_VIEW, decision="denied", resource_type="installation", resource_id="*", reason="no_binding", request_id=_rid(request))
            raise forbidden(permission=PEOPLE_VIEW)
        out = people_svc.people_view(conn, caller.principal)
        if people_svc.should_audit(caller.principal.user_id):
            details = {"inside": out["totals"]["inside"], "named": out["totals"]["named"], "hidden": out["totals"]["hidden"], "enabled": out["enabled"],
                       **{k: n for k, n in out["totals"].items() if k == "closed"}}
            written = _side_write(request, "presence.people audit", lambda w: audit(  # counts only, never a name
                w, actor=caller.principal, action="presence.people.view", decision="allowed", resource_type="installation", resource_id="*", request_id=_rid(request),
                details=details))
            if not written:  # the write lock stayed busy: the viewer's next poll records the row (the 10-minute throttle is not started)
                people_svc.audit_missed(caller.principal.user_id)
                log.warning("the presence.people.view audit row waits for the next poll (the database write lock is busy)")
        return out


@router.get("/presence/people/me")
def my_people_visibility(request: Request, caller: Caller = Depends(session_caller)) -> dict[str, Any]:
    """Whether the caller asked not to appear on the "who is in the building" screen."""
    with _db(request).connection(mode="read", label="presence.people.me") as conn:
        touch_user(conn, caller.principal)
        return {"opted_out": caller.principal.user_id in svc.opt_out_users(conn), "enabled": svc.load_settings(conn)["enabled"]}


@router.put("/presence/people/me")
def set_my_people_visibility(body: OptOutIn, request: Request, caller: Caller = Depends(session_caller)) -> dict[str, Any]:
    """Opt out of (or back into) the "who is in the building" screen (presence.report at any scope: whoever may report a phone). Audited
    `presence.people.opt_out`. An administrator cannot set it for someone else."""
    with _db(request).connection(label="presence.people.opt_out") as conn:
        touch_user(conn, caller.principal)
        _require_anywhere(conn, caller.principal, REPORT, request)
        state = svc.set_opt_out(conn, caller.principal.user_id, body.opted_out)
        audit(conn, actor=caller.principal, action="presence.people.opt_out", decision="allowed", resource_type="user", resource_id=caller.principal.user_id, request_id=_rid(request),
              details={"opted_out": state})
        return {"opted_out": state}


# ---------------------------------------------------------------- settings (system.configure)

@router.get("/presence/settings")
def get_settings(request: Request, caller: Caller = Depends(session_caller)) -> dict[str, Any]:
    with _db(request).connection(mode="read", label="presence.settings") as conn:
        touch_user(conn, caller.principal)
        require(conn, caller.principal, CONFIGURE, INSTALLATION)
        return {"settings": svc.load_settings(conn), "sensors": [{"key": k, **v} for k, v in svc.SENSORS.items()], "devices": len(svc.list_all(conn))}


@router.put("/presence/settings")
def put_settings(request: Request, body: dict[str, Any] = Body(...), caller: Caller = Depends(session_caller)) -> dict[str, Any]:
    """A partial update of the presence settings (system.configure): the master switch, the allowed sensors, the employee notice
    (its version rises by itself), cadence, geofences, retention, the required-sensors policy. Audited `presence.settings.update`."""
    return _save_settings(request, caller, lambda _conn: body, body)


_SETTINGS_GROUPS = ("required_sensors", "people")
_SETTINGS_FORM = ("enabled", "mode", "interval_s", "distance_filter_m", "notice_text", "sensors_allowed", "intervals_s", "sites", "beacons", "wifi_sites", "wifi_match_mode", "value_check",
                  "retention_days", *_SETTINGS_GROUPS)
_SETTINGS_LISTS = ("sensors_allowed", *(f"required_sensors.{k}" for k in ("sensors", "hardware_required", "roles", "users", "exempt_users")))


@router.patch("/presence/settings", **wire(W.PresenceSettingsAnswer))
def change_settings(request: Request, body: FormChange, caller: Caller = Depends(session_caller)) -> dict[str, Any]:
    """What one page of the form changed (LOST-EDITS-REST-B-2830): another administrator who has it open keeps what he saved. A field of the policy or of the
    thresholds is named with its group ("people.stale_minutes"); of the places, each one counts by its id."""
    def merged(conn: sqlite3.Connection) -> dict[str, Any]:
        now = {k: v for k, v in svc.load_settings(conn).items() if k in _SETTINGS_FORM}
        got = shared_rows.merge(shared_rows.dotted(now, _SETTINGS_GROUPS), body.was, body.changes, rows=("sites", "beacons", "wifi_sites"), lists=_SETTINGS_LISTS)
        return shared_rows.undotted(got, now, _SETTINGS_GROUPS)

    return _save_settings(request, caller, merged, body.changes)


def _save_settings(request: Request, caller: Caller, wanted: Callable[[sqlite3.Connection], dict[str, Any]], asked: dict[str, Any]) -> dict[str, Any]:
    with _db(request).connection(label="presence.settings.update") as conn:
        touch_user(conn, caller.principal)
        require(conn, caller.principal, CONFIGURE, INSTALLATION)
        if not svc.take("settings", "*", svc.RATE_SETTINGS):
            raise ApiError(429, "rate_limited", "יותר מדי שינויים. נסו שוב בעוד דקה.", retryable=True)
        try:
            st, changes = svc.update_settings(conn, wanted(conn), caller.principal.user_id)
        except ApiError as exc:  # CU2-10: all or nothing - the writes are already rolled back; the refusal itself is audited (an ApiError commits)
            audit(conn, actor=caller.principal, action="presence.settings.update", decision="denied", resource_type="installation", resource_id="*", request_id=_rid(request),
                  reason=getattr(exc, "code", None), details={"fields": sorted(str(k) for k in asked)[:20]})
            raise
        audit(conn, actor=caller.principal, action="presence.settings.update", decision="allowed", resource_type="installation", resource_id="*", request_id=_rid(request), details=changes)
        return {"settings": st, "sensors": [{"key": k, **v} for k, v in svc.SENSORS.items()], "devices": len(svc.list_all(conn))}


@router.post("/presence/settings/break-glass")
def break_glass(body: BreakGlassIn, request: Request, caller: Caller = Depends(session_caller)) -> dict[str, Any]:
    """Suspend the required-sensors policy for `hours` with a reason (0 ends a suspension). Audited `presence.break_glass`."""
    with _db(request).connection(label="presence.break_glass") as conn:
        touch_user(conn, caller.principal)
        require(conn, caller.principal, CONFIGURE, INSTALLATION)
        out = svc.break_glass(conn, caller.principal.user_id, body.hours, body.reason)
        audit(conn, actor=caller.principal, action="presence.break_glass", decision="allowed", resource_type="installation", resource_id="*", request_id=_rid(request),
              details={"hours": body.hours, "reason": body.reason[:200], "until": out["until"]})
        return {"break_glass": out}


from ..test_reset import register_reset  # noqa: E402 - imports nothing from the package

register_reset(__name__, ("_REMOTE_REFUSALS",), _reset_remote_refusals)
