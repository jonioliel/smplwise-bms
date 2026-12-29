"""Recorders as first-class entities (CR-024, docs/changes/CR-024-MULTI-NVR.md section 2.2): the list, add, edit, enable /
disable, remove and a read-only health check of every NVR the installation manages, and each recorder's connection.

- Management (add, edit, remove, the connection and its test) = `system.configure` at installation scope (CR-022 decision D5),
  checked FIRST: the 401 / 403 and its audit row come before the body is parsed and before any device I/O. The connection
  routes reuse routers/nvr_connection.py (the same validation, source policy, GET-only probe, rate limit, encrypted password,
  typed confirmations, `if_revision`). The password is write-only.
- Reading the list or one recorder's health = whoever may read the NVR configuration (`system.configure` or any NVR
  permission); the connection detail (host, ports, user) only for `system.configure`. Never a password, a serial or a MAC.
- Every change waits for a restart (owner decision; `restart_required`, per-recorder `pending_restart`).
- Removal (owner decision): the recorder row stays, marked removed; its connection secrets are cleared; its cameras are
  disabled and left out of every camera list; events, cases, anchors, bindings and the change log are kept. Ids are never
  reused (`nvr-<n>` above every id ever used), except that the first recorder (`nvr-1`, the installation's process-wide
  connection) is filled again when an NVR is added to an installation that has none.
- Local channel only (remote_channel.BLOCKED_ON_REMOTE)."""
from __future__ import annotations

import json
import sqlite3
import time
from typing import Any
from zoneinfo import ZoneInfo

from fastapi import APIRouter, BackgroundTasks, Depends, Request, Response
from pydantic import BaseModel, ConfigDict, Field

from .. import inside_only
from ..audit import audit
from ..auth import current_principal_ro, get_conn, get_read_conn, read_gate, settings_of
from ..config import DEV_NVR_PLACEHOLDER
from ..db import now_iso, unlocked
from ..errors import ApiError, field_error
from ..rbac import INSTALLATION, Principal, authorize, require, require_system_admin
from ..recorder_scope import PRIMARY, next_id, settings_for, valid_id
from ..services import autosync, confirm_words, connection_store, events_ingest, nvr, nvr_write_switch, recorder_live
from ..services import default_names as dn
from ..services import recorders_store as store
from ..services.page_sources import Sources, require_recorder
from ..services.recorders import registry
from ..wire import recorders as W
from ..wire import wire
from ._common import rid as _rid
from . import nvr_connection as nc
from ..error_text import tpl

router = APIRouter()

PERMISSION = nc.PERMISSION  # system.configure
PUSH_SETUP_READ = "recorder.push_setup.read"  # SEC-2590-FIXES finding 6: the audit action of a push-setup read (allowed or refused)
PUSH_SETUP_APPLY = "recorder.push_setup.apply"  # NVR-PUSH-AUTOCONF-2620: the attempt, its refusal and its outcome
NAME_MAX = 60
READ_PERMISSIONS = ("system.configure", "nvr.configure", "nvr.config.write", "nvr.config.events", "nvr.config.detection", "nvr.config.privacy",
                    "nvr.config.smart", "nvr.config.schedule", "nvr.config.osd", "nvr.config.time", "nvr.record.manual", "nvr.record.lock",
                    "nvr.alarm_output", "nvr.storage.test", "nvr.system.reboot", "nvr.camera.reboot")


class AddIn(nc.SaveIn):
    model_config = ConfigDict(extra="forbid", populate_by_name=True)
    name: str = Field(min_length=1, max_length=NAME_MAX)


class PatchIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str | None = Field(default=None, min_length=1, max_length=NAME_MAX)
    enabled: bool | None = None
    sort_order: int | None = Field(default=None, ge=0, le=10_000)
    time_zone: str | None = Field(default=None, max_length=64)  # "" = back to the installation's zone


def _may_read(conn: sqlite3.Connection, principal: Principal, recorder_id: str | None = None) -> None:
    """Who may read the recorders; `recorder_id`: and this one (PAGE-ACCESS-2770-SWEEP: open in the caller's recorder choice)."""
    if any(authorize(conn, principal, p, INSTALLATION).allowed for p in READ_PERMISSIONS):
        if recorder_id is not None:
            require_recorder(conn, principal, recorder_id, *READ_PERMISSIONS)
        return
    require(conn, principal, PERMISSION, INSTALLATION)  # the audited 403


_admin_ro = read_gate(lambda conn, principal: require(conn, principal, PERMISSION, INSTALLATION))


def _admin_of(recorder_id: str, principal: Principal = Depends(_admin_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> Principal:
    """`_admin_ro` for a route of ONE recorder (PAGE-ACCESS-2770-SWEEP): a recorder closed to the caller is refused like the permission -
    before the body is parsed and before any device I/O."""
    require_recorder(conn, principal, recorder_id, PERMISSION)
    return principal


def _row(conn: sqlite3.Connection, rid: str) -> sqlite3.Row | None:
    return store.recorder(conn, rid)


def _known(conn: sqlite3.Connection, rid: str, *, include_removed: bool = False) -> sqlite3.Row | None:
    """The recorder row, 404 when the id is malformed or unknown (the first recorder exists before its first discovery)."""
    if not valid_id(rid):
        raise ApiError(404, "not_found", "ה־NVR לא נמצא.")
    row = _row(conn, rid)
    if row is None and rid == PRIMARY:
        return None
    if row is None or (row["removed_at"] and not include_removed):
        raise ApiError(404, "not_found", "ה־NVR לא נמצא.")
    return row


def recorder_settings(request: Request, conn: sqlite3.Connection, recorder_id: str | None, principal: Principal, *permissions: str) -> Any:
    """For an installation-level NVR route (`?recorder_id=`): the recorder's effective settings, 404 for an unknown or removed
    recorder. Called AFTER the route's permission check (an unauthorised caller learns nothing about recorder ids).
    PAGE-ACCESS-2770-SWEEP: `permissions` = what the route asked for; 403 `recorder_closed` when the caller's recorder choice closes this
    recorder for all of them. Without an id the route is about the first recorder, and that one is judged."""
    rid = recorder_id or PRIMARY
    require_recorder(conn, principal, rid, *permissions)
    if rid != PRIMARY:
        _known(conn, rid)
    return settings_for(settings_of(request), rid)


# ---------------------------------------------------------------- the view (never a secret)

def _pending(conn: sqlite3.Connection, settings: Any, rid: str, row: sqlite3.Row | None) -> bool:
    """A restart is still needed for this recorder: its connection changed, it was added after the start, or it was removed while
    loaded (stopped at once; its connection leaves memory with the restart). Enable / disable never needs one (CR-024 owner
    decision 2026-10-04)."""
    if rid == PRIMARY:
        return connection_store.pending_restart(conn, settings, rid)
    loaded = rid in (settings.recorder_settings or {})
    if row is not None and row["removed_at"]:
        return loaded
    if not loaded:
        conn_row = connection_store.get_row(conn, rid)
        return bool(row is None or row["enabled"]) and conn_row is not None and conn_row["vendor"] != registry.NO_NVR
    return connection_store.pending_restart(conn, settings_for(settings, rid), rid)


def _state(conn: sqlite3.Connection, settings: Any, rid: str, row: sqlite3.Row | None, pending: bool) -> tuple[str, str | None]:
    """(state, error code): removed | disabled | pending_restart | unreadable | refused | not_configured | error | online | unknown."""
    if row is not None and row["removed_at"]:
        return "removed", None
    if row is not None and not row["enabled"]:
        return "disabled", None
    if pending:
        return "pending_restart", None
    rs = settings_for(settings, rid)
    if rs.nvr_connection_state in ("unreadable", "refused"):
        return rs.nvr_connection_state, None
    if not (rs.nvr_host and rs.nvr_host != DEV_NVR_PLACEHOLDER and rs.nvr_user and rs.nvr_password) and not (rid == PRIMARY and rs.nvr_host == DEV_NVR_PLACEHOLDER):
        return "not_configured", None
    st = autosync.recorder_state(rid)
    if st.get("cameras_last_error"):
        return "error", st["cameras_last_error"]
    if st.get("cameras_last_ok"):
        return "online", None
    return "unknown", None


def _caps(row: sqlite3.Row | None) -> dict[str, Any]:
    try:
        caps = json.loads((row["capabilities_json"] if row is not None else None) or "{}")
    except ValueError:
        caps = {}
    return caps if isinstance(caps, dict) else {}


def recorder_view(conn: sqlite3.Connection, request: Request, rid: str, row: sqlite3.Row | None, *, admin: bool) -> dict[str, Any]:
    settings = settings_of(request)
    counts = store.camera_counts(conn, rid)
    pending = _pending(conn, settings, rid, row)
    state, error = _state(conn, settings, rid, row, pending)
    conn_row = connection_store.get_row(conn, rid)
    vendor = (conn_row["vendor"] if conn_row is not None and conn_row["vendor"] != registry.NO_NVR else None) or (row["vendor"] if row is not None else registry.DEFAULT_VENDOR)
    events = events_ingest.recorder_states().get(rid) or {}
    out: dict[str, Any] = {
        "id": rid, "primary": rid == PRIMARY, "name": row["name"] if row is not None else "NVR ראשי", "vendor": vendor,
        "vendor_label": (registry.SPEC_BY_ID.get(vendor).label if registry.SPEC_BY_ID.get(vendor) else vendor),
        "enabled": bool(row["enabled"]) if row is not None else True, "removed": bool(row is not None and row["removed_at"]),
        "removed_at": row["removed_at"] if row is not None else None, "sort_order": row["sort_order"] if row is not None else 0,
        "time_zone": row["time_zone"] if row is not None else None, "model": row["model"] if row is not None else None,
        "firmware": row["firmware"] if row is not None else None, "last_seen_at": row["last_seen_at"] if row is not None else None,
        "cameras": int(counts["n"] or 0), "cameras_enabled": int(counts["on_"] or 0),
        "status": {"state": state, "error": error, "events_connected": bool(events.get("connected")),
                   "discovery_last_ok": autosync.recorder_state(rid).get("cameras_last_ok")},
        "pending_restart": pending, "capabilities": _caps(row),
    }
    if admin:
        out["connection"] = {k: v for k, v in nc.connection_view(conn, request, rid).items()
                             if k in ("vendor", "host", "http_port", "rtsp_port", "username", "has_password", "state", "revision", "updated_at", "vendor_locked")}
    return out


def _ids(conn: sqlite3.Connection, include_removed: bool) -> list[tuple[str, sqlite3.Row | None]]:
    rows = [r for r in store.recorders(conn, include_removed) if r["id"] != registry.STANDALONE]  # CAMERA-STREAM-SOURCES-2410: not a recorder
    out: list[tuple[str, sqlite3.Row | None]] = [(r["id"], r) for r in rows]
    if not any(rid == PRIMARY for rid, _ in out) and _primary_present(conn):
        out.insert(0, (PRIMARY, None))
    return out


def _primary_present(conn: sqlite3.Connection) -> bool:
    """The first recorder shows before its first discovery when it has a stored connection (not "no NVR")."""
    row = connection_store.get_row(conn, PRIMARY)
    return row is not None and row["vendor"] != registry.NO_NVR


# ---------------------------------------------------------------- routes

@router.get("/recorders", **wire(W.RecorderList))
def list_recorders(request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn),
                   include_removed: bool = False) -> dict[str, Any]:
    """Every recorder of the installation with its status, camera counts and declared capabilities (removed ones on request)."""
    _may_read(conn, principal)
    admin = authorize(conn, principal, PERMISSION, INSTALLATION).allowed
    sources = Sources(conn, principal)  # PAGE-ACCESS-2770-SWEEP: a recorder closed to the caller is not listed and not counted
    items = [recorder_view(conn, request, rid, row, admin=admin) for rid, row in _ids(conn, include_removed and admin)
             if sources.recorder(rid, *READ_PERMISSIONS)]
    settings = settings_of(request)
    return {"recorders": items, "count": sum(1 for r in items if not r["removed"]), "can_manage": admin,
            # CR-024: with no recorder left and history under the first id, the settings card adds a NEW recorder (never reuses it)
            "primary_has_history": admin and primary_has_history(conn) and _primary_free(conn, settings),
            "restart": nc._restart_mode(settings), "pending_restart": any(r["pending_restart"] for r in items)}


@router.get("/recorders/{recorder_id}", **wire(W.Recorder))
def get_recorder(recorder_id: str, request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """One recorder (status, cameras, capabilities; the connection detail for system.configure only)."""
    _may_read(conn, principal, recorder_id)
    admin = authorize(conn, principal, PERMISSION, INSTALLATION).allowed
    row = _known(conn, recorder_id, include_removed=admin)
    return recorder_view(conn, request, recorder_id, row, admin=admin)


def destination_taken(conn: sqlite3.Connection, settings: Any, fields: dict[str, Any], rid: str) -> bool:
    return _destination_taken(conn, settings, fields, rid)


def _destination_taken(conn: sqlite3.Connection, settings: Any, fields: dict[str, Any], rid: str) -> bool:
    """Another active recorder already names this device (host + HTTP port): two rows on one device would register its
    cameras twice and let two write batches run on it at once."""
    host = nc._norm_host(fields.get("host"))
    for r in store.other_active_destinations(conn, rid):
        if nc._norm_host(r["host"]) == host and int(r["http_port"] or 0) == int(fields.get("http_port") or 0):
            return True
    if rid != PRIMARY and connection_store.get_row(conn, PRIMARY) is None and settings.nvr_host and settings.nvr_host != DEV_NVR_PLACEHOLDER:
        return nc._norm_host(settings.nvr_host) == host and int(settings.nvr_http_port) == int(fields.get("http_port") or 0)
    return False


def _primary_free(conn: sqlite3.Connection, settings: Any) -> bool:
    return connection_store.primary_free(conn, settings)


def _other_recorders(conn: sqlite3.Connection) -> bool:
    """Another recorder is in use (not removed, with a connection that is not "no NVR")."""
    return store.other_recorder_in_use(conn, PRIMARY)


def primary_has_history(conn: sqlite3.Connection) -> bool:
    return connection_store.primary_has_history(conn)


def create_recorder_row(conn: sqlite3.Connection, rid: str, name: str, vendor: str) -> None:
    """The recorders row of a recorder being added (or revived); the connection row is written by the caller."""
    order = store.next_sort_order(conn)
    store.upsert_recorder(conn, rid, name, now_iso(), vendor, order)


@router.post("/recorders", status_code=201, **wire(W.RecorderAdded))
def add_recorder(request: Request, principal: Principal = Depends(_admin_ro), raw: bytes = Depends(nc._raw_body),
                 conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Add a recorder: vendor, connection, name. Tested server-side first (CR-022 section 6.4: an unreachable NVR only with
    `save_untested` + the typed word "שמור"; bad credentials and refused hosts never). Restart required."""
    require(conn, principal, PERMISSION, INSTALLATION)
    body: AddIn = nc._parse(request, raw, AddIn)
    settings = settings_of(request)
    name = " ".join(body.name.split())
    if not name or any(ord(ch) < 32 for ch in name):
        raise field_error("שם ה־NVR אינו תקין.", ["name"], code="name_invalid", legacy={"field": "name"})
    if _primary_free(conn, settings) and not _other_recorders(conn) and not primary_has_history(conn):
        rid = PRIMARY  # an installation without any recorder and without history of the first one: it becomes the first recorder
    else:
        used = [r["id"] for r in store.recorder_ids(conn)]
        used += [r["recorder_id"] for r in store.connection_recorder_ids(conn)]
        rid = next_id(used)
    body = body.model_copy(update={"if_revision": connection_store.revision_of(conn, rid) or 0})

    def create(c: sqlite3.Connection, fields: dict[str, Any]) -> None:
        if _destination_taken(c, settings, fields, rid):
            nc._deny(request, c, principal, "nvr.recorder.add", "recorder_duplicate", fields["vendor"], rid)  # security review Low: audited
            raise field_error("ה־NVR הזה כבר מחובר למערכת.", ["host"], code="recorder_duplicate", status=409, legacy={"field": "host"})
        create_recorder_row(c, rid, name, fields["vendor"])

    out = nc.do_save(request, principal, body, conn, rid, before_write=create, allow_none=False)
    audit(conn, actor=principal, action="nvr.recorder.add", decision="allowed", resource_type="recorder", resource_id=rid, request_id=_rid(request),
          details={"vendor": out.get("vendor"), "name": name, "untested": out.get("untested"), "revision": out.get("revision")})
    return {"saved": True, "restart_required": True, "recorder_id": rid, "untested": out.get("untested"), "device": out.get("device"),
            "recorder": recorder_view(conn, request, rid, _row(conn, rid), admin=True)}


@router.patch("/recorders/{recorder_id}", **wire(W.RecorderUpdated))
def update_recorder(recorder_id: str, request: Request, background: BackgroundTasks, principal: Principal = Depends(_admin_of),
                    raw: bytes = Depends(nc._raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Rename, reorder, set the recorder's time zone, enable / disable. Disable / enable apply AT ONCE (owner 2026-10-04): a
    disabled recorder is never contacted from this request on (no discovery, alert stream, live, playback or device call), its
    streams leave go2rtc and its cameras leave the operator screens; enabling starts it again without a restart."""
    require(conn, principal, PERMISSION, INSTALLATION)
    body: PatchIn = nc._parse(request, raw, PatchIn)
    row = _known(conn, recorder_id)
    if row is None:  # the first recorder before its first discovery: create its row so the change has somewhere to live
        autosync.ensure_recorder(conn, recorder_id=PRIMARY, lang=dn.lang_of(conn, principal))  # I18N-DEFAULT-NAMES-2490
        row = _row(conn, PRIMARY)
    changes: dict[str, Any] = {}
    if body.name is not None:
        name = " ".join(body.name.split())
        if not name or any(ord(ch) < 32 for ch in name):
            raise field_error("שם ה־NVR אינו תקין.", ["name"], code="name_invalid", legacy={"field": "name"})
        changes["name"] = name
    if body.enabled is not None:
        changes["enabled"] = 1 if body.enabled else 0
    if body.sort_order is not None:
        changes["sort_order"] = body.sort_order
    if body.time_zone is not None:
        tz = body.time_zone.strip()
        if tz:
            try:
                ZoneInfo(tz)
            except Exception:  # noqa: BLE001 - any unknown or malformed zone name
                raise field_error("אזור הזמן אינו מוכר.", ["time_zone"], code="time_zone_invalid", legacy={"field": "time_zone"}) from None
        changes["time_zone"] = tz or None
    if not changes:
        raise ApiError(422, "validation", "אין מה לשנות.")
    store.update_recorder(conn, recorder_id, changes)
    audit(conn, actor=principal, action="nvr.recorder.update", decision="allowed", resource_type="recorder", resource_id=recorder_id, request_id=_rid(request),
          details={k: (bool(v) if k == "enabled" else v) for k, v in changes.items()})
    if "enabled" in changes:
        recorder_live.flip(recorder_id, bool(changes["enabled"]))  # the switch every device boundary reads - from now on
        background.add_task(recorder_live.apply, request.app.state.db, settings_of(request), recorder_id, bool(changes["enabled"]),
                            getattr(request.app.state, "tz_of", None))
    view = recorder_view(conn, request, recorder_id, _row(conn, recorder_id), admin=True)
    return {"saved": True, "restart_required": view["pending_restart"], "recorder": view}


@router.delete("/recorders/{recorder_id}", **wire(W.RecorderRemoved))
def remove_recorder(recorder_id: str, request: Request, background: BackgroundTasks, principal: Principal = Depends(_admin_of),
                    raw: bytes = Depends(nc._raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Remove (typed "הסר" + `if_revision` of the connection): secrets cleared, the recorder marked removed, its cameras disabled
    and hidden; every history row kept. Restart required."""
    require(conn, principal, PERMISSION, INSTALLATION)
    body: nc.RemoveIn = nc._parse(request, raw, nc.RemoveIn)
    _known(conn, recorder_id)
    confirm_word = confirm_words.typed_lang("nvr_remove", body.confirm_text)
    if confirm_word is None:
        raise field_error(tpl("כדי להסיר את ה־NVR יש להקליד \"{remove_word}\".", remove_word=nc.REMOVE_WORD), ["confirm_text"], code="confirm_required", legacy={"field": "confirm_text"})
    nc._require_revision(body.if_revision, conn, recorder_id)
    if _row(conn, recorder_id) is None:
        autosync.ensure_recorder(conn, recorder_id=recorder_id, lang=dn.lang_of(conn, principal))
    revision, disabled = connection_store.remove(conn, settings_of(request), principal.user_id, recorder_id)
    audit(conn, actor=principal, action="nvr.recorder.remove", decision="allowed", resource_type="recorder", resource_id=recorder_id, request_id=_rid(request),
          details={"revision": revision, "cameras_disabled": disabled, "confirm_word": confirm_word})
    background.add_task(recorder_live.stop, request.app.state.db, settings_of(request), recorder_id)  # stopped at once (CR-024)
    return {"removed": True, "restart_required": True, "recorder_id": recorder_id, "revision": revision, "cameras_disabled": disabled}


@router.get("/recorders/{recorder_id}/connection", **wire(W.RecorderConnection))
def get_recorder_connection(recorder_id: str, request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The recorder's stored connection (the shape of GET /nvr/connection; never the password)."""
    require(conn, principal, PERMISSION, INSTALLATION)
    require_recorder(conn, principal, recorder_id, PERMISSION)
    _known(conn, recorder_id)
    return nc.connection_view(conn, request, recorder_id)


@router.post("/recorders/{recorder_id}/connection/test", **wire(W.RecorderProbe))
def test_recorder_connection(recorder_id: str, request: Request, principal: Principal = Depends(_admin_of), raw: bytes = Depends(nc._raw_body),
                             conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """A read-only test of a candidate connection for this recorder (CR-022 section 6.3 rules); one audit row, no other write."""
    require(conn, principal, PERMISSION, INSTALLATION)
    _known(conn, recorder_id)
    return nc.do_test(request, principal, raw, conn, recorder_id)


@router.get("/recorders/{recorder_id}/push-setup", **wire(W.RecorderPushSetup))
def recorder_push_setup(recorder_id: str, request: Request, response: Response, principal: Principal = Depends(_admin_of),
                        conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """PROVISION-V2-2590: what to type into a Provision-ISR NVR's alarm-server page (address, port, the url path with this
    recorder's push token, heartbeat), whether it fits that form, and whether the add-on's push port is mapped. Read-only - nothing
    is sent to the device. 409 for another vendor.
    SEC-2590-FIXES (security review 2.59 finding 6): the path carries the recorder's push token, a secret that lets its holder inject or
    suppress that recorder's alarms from the LAN - so system administrators only (`require_system_admin`; a delegated
    `system.configure` holder is refused and audited), every read leaves an audit row `recorder.push_setup.read` with the recorder id
    only (never the token, the path or an address), and the answer is `no-store`. A GET: step-up does not apply (as for every read)."""
    require(conn, principal, PERMISSION, INSTALLATION)
    require_system_admin(conn, principal, action=PUSH_SETUP_READ, text="רק מנהל מערכת יכול לצפות ביעד דחיפת ההתראות של המקליט.",
                         request_id=_rid(request), resource_type="recorder", resource_id=recorder_id, configure_checked=True)
    if inside_only.refuses(request, conn, principal, "recorder_push_key"):  # ARX-SYSTEM-ADMIN-2860: a stored password, like the others
        audit(conn, actor=principal, action=PUSH_SETUP_READ, decision="denied", resource_type="recorder", resource_id=recorder_id,
              reason="local_only", request_id=_rid(request))
        raise ApiError(403, "local_only", "הערכים לדחיפת ההתראות מוצגים רק מתוך הרשת של הבניין.")
    settings = recorder_settings(request, conn, recorder_id, principal, PERMISSION)
    if settings.nvr_vendor != "provision_isr":
        raise ApiError(409, "nvr_not_supported", "הגדרת דחיפת התראות קיימת רק ל־NVR של Provision-ISR.", details={"op": "push_setup"})
    from ..services.recorders import provision_events as pe
    from ..services.recorders.provision_isr import ProvisionIsrAdapter

    response.headers["Cache-Control"] = "private, no-store"
    adapter = ProvisionIsrAdapter(recorder_id, settings)
    answer = pe.push_setup(settings, recorder_id, push_only=adapter.push_only_known(), writes_enabled=adapter.writes_enabled)
    audit(conn, actor=principal, action=PUSH_SETUP_READ, decision="allowed", resource_type="recorder", resource_id=recorder_id,
          request_id=_rid(request))  # the recorder id only: never the token, the path or an address
    return answer


class PushApplyIn(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)  # only the JSON literal true confirms ("yes", 1 are refused)
    confirm: bool = False


@router.post("/recorders/{recorder_id}/push-setup/apply", **wire(W.RecorderPushApplied))
def apply_recorder_push_setup(recorder_id: str, request: Request, response: Response, principal: Principal = Depends(_admin_of),
                              raw: bytes = Depends(nc._raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """NVR-PUSH-AUTOCONF-2620 (owner 10.12): "הגדר את המקליט אוטומטית" - Arx sets the Provision-ISR recorder's alarm server (address,
    port, the url path with the recorder's push token, a 30 s heartbeat) itself, instead of the installer typing the values
    (services/recorders/provision_push_apply.py).
    The house pattern of a device write: system administrators only (`require_system_admin`, like the push-setup read: the path is a
    secret), `confirm: true` (the screen's dialog), the recorder's writes switch on (409 `nvr_writes_off`), Provision-ISR only (409
    `nvr_not_supported`), the target known and fitting the recorder's form (409 with `details.reason`), and audited: every refusal, the
    attempt (before anything is sent) and the outcome are rows `recorder.push_setup.apply` carrying the recorder id, the stage and
    booleans only - never the address, the port or the token. A v1 firmware is refused before anything is sent. The events mode is not
    changed here (`event_mode_action` says whether it still has to be set). `no-store`."""
    require(conn, principal, PERMISSION, INSTALLATION)
    require_system_admin(conn, principal, action=PUSH_SETUP_APPLY, text="רק מנהל מערכת יכול להגדיר את המקליט אוטומטית.",
                         request_id=_rid(request), resource_type="recorder", resource_id=recorder_id, configure_checked=True)
    response.headers["Cache-Control"] = "private, no-store"

    def deny(exc: ApiError, reason: str) -> ApiError:
        audit(conn, actor=principal, action=PUSH_SETUP_APPLY, decision="denied", resource_type="recorder", resource_id=recorder_id,
              reason=reason, request_id=_rid(request))
        return exc

    body: PushApplyIn = nc._parse(request, raw, PushApplyIn)
    if body.confirm is not True:
        raise deny(ApiError(422, "confirm_required", "יש לאשר את הגדרת המקליט."), "confirm_required")
    settings = recorder_settings(request, conn, recorder_id, principal, PERMISSION)
    if settings.nvr_vendor != "provision_isr":
        raise deny(ApiError(409, "nvr_not_supported", "הגדרת דחיפת התראות קיימת רק ל־NVR של Provision-ISR.", details={"op": "push_setup"}),
                   "nvr_not_supported")
    from ..services.recorders import provision_push_apply as ppa
    from ..services.recorders.provision_isr import ProvisionIsrAdapter

    adapter = ProvisionIsrAdapter(recorder_id, settings)
    reason, target = ppa.blocker(settings, recorder_id, adapter)
    if reason is not None:
        exc = ppa.refusal(reason)
        raise deny(exc, exc.code)
    audit(conn, actor=principal, action=PUSH_SETUP_APPLY, decision="allowed", resource_type="recorder", resource_id=recorder_id,
          request_id=_rid(request), details={"stage": "attempt", "host_source": target["advertise_source"], "port_source": target["port_source"],
                                             "heartbeat_s": ppa.HEARTBEAT_S})
    try:
        with unlocked(conn), nvr.deadline(20.0):
            out = ppa.apply(settings, recorder_id, adapter, target)
    except ApiError as exc:
        outcome = "unknown" if (exc.details or {}).get("outcome") == "unknown" else "refused"
        audit(conn, actor=principal, action=PUSH_SETUP_APPLY, decision="denied", resource_type="recorder", resource_id=recorder_id, reason=exc.code,
              request_id=_rid(request), details={"stage": "outcome", "outcome": outcome, "cause": (exc.details or {}).get("reason")})
        raise
    rb = out["readback"]
    audit(conn, actor=principal, action=PUSH_SETUP_APPLY, decision="allowed", resource_type="recorder", resource_id=recorder_id,
          request_id=_rid(request), details={"stage": "outcome", "outcome": "applied" if out["applied"] else "mismatch", "applied": out["applied"],
                                             "address_matches": rb["address_matches"], "port_matches": rb["port_matches"],
                                             "path_supported": rb["path_supported"], "path_matches": rb["path_matches"],
                                             "previous_configured": out["previous"]["configured"], "event_mode": out["event_mode"]})
    return out


@router.put("/recorders/{recorder_id}/connection", **wire(W.RecorderConnectionSaved))
def save_recorder_connection(recorder_id: str, request: Request, principal: Principal = Depends(_admin_of), raw: bytes = Depends(nc._raw_body),
                             conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Test, then store this recorder's connection (if_revision required; a destination another recorder uses = 409 recorder_duplicate)."""
    require(conn, principal, PERMISSION, INSTALLATION)
    body: nc.SaveIn = nc._parse(request, raw, nc.SaveIn)
    _known(conn, recorder_id)
    settings = settings_of(request)

    def unique(c: sqlite3.Connection, fields: dict[str, Any]) -> None:
        if _destination_taken(c, settings, fields, recorder_id):
            raise field_error("ה־NVR הזה כבר מחובר למערכת.", ["host"], code="recorder_duplicate", status=409, legacy={"field": "host"})

    return nc.do_save(request, principal, body, conn, recorder_id, before_write=unique, allow_none=recorder_id == PRIMARY)


# ---------------------------------------------------------------- NVR-H264-BULK-2341: "אפשר שינויי הגדרות ב־NVR"

class WritesIn(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)  # only the JSON literals true / false ("yes", 1 are refused)
    enabled: bool
    confirm: bool = False


def _running(conn: sqlite3.Connection, request: Request, rid: str) -> tuple[str | None, dict[str, Any]]:
    """The vendor and the extras the RUNNING adapter of this recorder uses (registry.adapter_for's rule)."""
    rs = settings_for(settings_of(request), rid)
    vendor = rs.nvr_vendor
    if vendor in (None, "", registry.NO_NVR):
        row = _row(conn, rid)
        conn_row = connection_store.get_row(conn, rid)
        vendor = (conn_row["vendor"] if conn_row is not None else None) or (row["vendor"] if row is not None and "vendor" in row.keys() else None) or vendor
    return vendor, dict(rs.nvr_extra or {})


def _writes_admin(conn: sqlite3.Connection, principal: Principal) -> None:
    for perm in nvr_write_switch.PERMISSIONS:  # both, each refusal audited by `require`
        require(conn, principal, perm, INSTALLATION)


@router.get("/recorders/{recorder_id}/writes", **wire(W.RecorderWrites))
def get_recorder_writes(recorder_id: str, request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The switch "אפשר שינויי הגדרות ב־NVR" of one recorder (on / off, the vendor default, who changed it last and when)."""
    require(conn, principal, PERMISSION, INSTALLATION)
    require_recorder(conn, principal, recorder_id, PERMISSION)
    _known(conn, recorder_id)
    vendor, extra = _running(conn, request, recorder_id)
    return {**nvr_write_switch.state(conn, recorder_id, vendor, extra), "can_change": authorize(conn, principal, "nvr.configure", INSTALLATION).allowed}


@router.patch("/recorders/{recorder_id}/writes", **wire(W.RecorderWrites))
def set_recorder_writes(recorder_id: str, request: Request, principal: Principal = Depends(_admin_of), raw: bytes = Depends(nc._raw_body),
                        conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Turn the switch on (`confirm: true` required - the screen's dialog) or off (never confirmed: a safety action). Needs
    `system.configure` AND `nvr.configure`; applies at once, no restart; audited `nvr.writes.switch`. Local channel only."""
    _writes_admin(conn, principal)
    body: WritesIn = nc._parse(request, raw, WritesIn)
    _known(conn, recorder_id)
    vendor, extra = _running(conn, request, recorder_id)
    out = nvr_write_switch.set_switch(conn, principal, recorder_id, vendor, extra, enabled=body.enabled, confirm=body.confirm, request_id=_rid(request))
    return {**out, "can_change": True}


@router.get("/recorders/{recorder_id}/health", **wire(W.RecorderHealth))
def recorder_health(recorder_id: str, request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """A live, read-only check of one recorder (one deviceInfo GET, at most 4 s). Model, firmware and the outcome code only."""
    _may_read(conn, principal, recorder_id)
    _known(conn, recorder_id)
    # security review L3: at most one device check per recorder every HEALTH_CACHE_S (a burst of requests is answered from cache)
    cache = _health_cache(request)
    hit = cache.get(recorder_id)
    if hit and time.monotonic() - hit[0] < HEALTH_CACHE_S:
        return {**hit[1], "cached": True}
    # CR-HEALTH-POLLERS (03:F14): the health poller's own check of this recorder, when it answered within HEALTH_CACHE_S,
    # is the same device call - served like a cache hit. Unreachable or older: the device is asked, as before.
    from ..services import recorder_health as recorder_health_svc

    recent = recorder_health_svc.recent_online(recorder_id, HEALTH_CACHE_S)
    if recent is not None:
        return {"recorder_id": recorder_id, "online": True, "model": recent["model"], "firmware": recent["firmware"], "error": None, "cached": True}
    adapter = registry.adapter_for(conn, settings_of(request), recorder_id)
    with unlocked(conn), nvr.deadline(4.0):
        try:
            h = adapter.health()
            out = {"recorder_id": recorder_id, "online": h.online, "model": h.model, "firmware": h.firmware, "error": h.error}
        except ApiError as exc:
            out = {"recorder_id": recorder_id, "online": False, "model": None, "firmware": None, "error": exc.code}
    cache[recorder_id] = (time.monotonic(), out)
    return out


HEALTH_CACHE_S = 10.0


def _health_cache(request: Request) -> dict[str, tuple[float, dict[str, Any]]]:
    """Per app (not per process), so a recorder id reused by another app instance never reads a stale answer."""
    cache = getattr(request.app.state, "recorder_health_cache", None)
    if cache is None:
        cache = request.app.state.recorder_health_cache = {}
    return cache
