"""SUPPORT-WINDOW-2670: a time-limited support window for the installer (services/support_windows.py, docs/changes/SUPPORT-WINDOW-2670.md).

- `/support-windows...` (the manager): the permission that makes and ends the product's own users, `identity.local.manage` - system
  administrators only, with the step-up question when the owner turned it on. No route extends a window.
- `/support-window/...` (the installer): no permission at all - the caller must BE the user of the window that is open now
  (support_windows.own_row); an administrator gets a refusal here like everybody else."""
from __future__ import annotations

import datetime as dt
import json
import sqlite3
from typing import Any, Literal

from fastapi import APIRouter, Depends, Query, Request, Response
from pydantic import BaseModel, ConfigDict, Field

from ..audit import audit
from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn, settings_of
from ..db import unlocked
from ..errors import ApiError
from ..i18n import t
from ..rbac import INSTALLATION, Principal, audited_refusal, require
from ..remote_channel import is_remote
from ..services import health_report, support_technical
from ..services import local_identity as li
from ..services import local_reset as lr
from ..services import support_windows as sw
from ..wire import support_window as W
from ..wire import wire
from ._common import rid as _rid

router = APIRouter()

Lang = Literal["he", "en"]


def _manage(conn: sqlite3.Connection, principal: Principal) -> None:
    require(conn, principal, "identity.local.manage", INSTALLATION)


def _link(conn: sqlite3.Connection, request: Request, token: str, expires: float) -> dict[str, Any]:
    path = li.link_path(settings_of(request), token)
    if is_remote(request):
        host = request.headers.get("host") or ""
        origin = f"https://{host}" if host else None
    else:
        origin = lr.public_origin(conn, request)
    return {"path": path, "url": origin + path if origin else None, "expires_at": li.iso(expires)}


# ---------------------------------------------------------------- the manager's card

@router.get("/support-windows", **wire(W.SupportWindows))
def support_windows(request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The window that is open now (or none) and the last few, each with a short summary of what was done in it."""
    _manage(conn, principal)
    sign_in, remote = li.enabled(conn), bool(settings_of(request).remote_access)
    row = sw.open_row(conn)
    return {"sign_in_enabled": sign_in, "remote_enabled": remote, "can_open": sign_in and remote and row is None, "public_url": lr.public_origin(conn, request),
            "open": sw.view(conn, row) if row is not None else None, "recent": sw.recent(conn)}


class OpenBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(min_length=1, max_length=sw.NAME_MAX)
    duration: Literal["2h", "1d", "1w"]
    live: bool = False  # the live picture of the cameras - only when the manager ticks it
    diagnostics: bool = False  # the redacted diagnostics file - only when the manager ticks it


@router.post("/support-windows", status_code=201, **wire(W.SupportWindowOpened))
def open_support_window(body: OpenBody, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Open a window: a temporary user, its one-time link (answered once, never kept) and the end time. 409 while another one is open,
    while the product's own sign-in is off (never turned on from here) or without remote access."""
    _manage(conn, principal)
    if not settings_of(request).remote_access:
        raise ApiError(409, "remote_access_off", t("support.remote_off"))
    if not li.enabled(conn):
        raise ApiError(409, "local_identity_off", li.OFF_HE)
    row, token, expires = sw.open_window(conn, request, principal, name=body.name, duration=body.duration, live=body.live, diagnostics=body.diagnostics,
                                         channel="remote" if is_remote(request) else "local", request_id=_rid(request))
    return {"window": sw.view(conn, row), "link": _link(conn, request, token, expires)}


@router.post("/support-windows/{window_id}/link", **wire(W.SupportWindowOpened))
def support_window_link(window_id: str, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """A new one-time link for the open window (the earlier one dies; the end time does not move)."""
    _manage(conn, principal)
    row, token, expires = sw.new_link(conn, principal, window_id, channel="remote" if is_remote(request) else "local", request_id=_rid(request))
    return {"window": sw.view(conn, row), "link": _link(conn, request, token, expires)}


@router.post("/support-windows/{window_id}/end", **wire(W.SupportWindow))
def end_support_window(window_id: str, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """End the window now: the user, its sessions, links and sockets go at once."""
    _manage(conn, principal)
    row = sw.end_by(conn, principal, window_id, "manager", _rid(request))
    li.close_sockets_from_thread()
    return sw.view(conn, row)


# ---------------------------------------------------------------- the installer's own page

@router.get("/support-window/session", **wire(W.SupportSession))
def support_session(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The time left and what the window holds."""
    return sw.session_view(sw.own_row(conn, principal))


@router.get("/support-window/technical", **wire(W.SupportTechnical))
def support_technical_view(request: Request, lang: Lang = Query("he"), principal: Principal = Depends(current_principal_ro),
                           conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The technical state of the system (services/support_technical.py), from the last known answers of the devices - this asks nobody."""
    row = sw.own_row(conn, principal)
    doc = support_technical.build(settings_of(request), conn, health_report.build(settings_of(request), conn, probe=False), lang)
    if sw.is_due(principal.user_id, "view", sw.VIEW_AUDIT_EVERY_S):
        # a read that records one row on success (as GET /reports/viewing): the row waits for the write lock and the data is not handed out
        # without it (500 database_busy). SUPPORT-WINDOW-READCONN-2670 (review F8): the 10-minute pause starts once the row is written, so
        # neither a view that failed for the lock nor a second view at the same moment is handed out without a row
        audit(conn, actor=principal, action="support.technical.viewed", decision="allowed", resource_type="support_window", resource_id=row["id"],
              request_id=_rid(request))
        sw.noted(principal.user_id, "view")
    return doc


@router.post("/support-window/technical/check", **wire(W.SupportTechnical))
def support_technical_check(request: Request, lang: Lang = Query("he"), principal: Principal = Depends(current_principal),
                            conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """The same, after asking the devices again (the health screen's own probes, read only); once every few seconds."""
    row = sw.own_row(conn, principal)
    if not sw.due(principal.user_id, "check", sw.CHECK_EVERY_S):
        raise ApiError(429, "rate_limited", t("support.check_wait"), retryable=True, details={"retry_after_s": int(sw.CHECK_EVERY_S)})
    audit(conn, actor=principal, action="support.technical.checked", decision="allowed", resource_type="support_window", resource_id=row["id"], request_id=_rid(request))
    health_report.invalidate()
    with unlocked(conn):  # the probes are network calls
        report = health_report.build(settings_of(request), conn, probe=True)
    return support_technical.build(settings_of(request), conn, report, lang)


@router.post("/support-window/diagnostics")
def support_diagnostics(request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> Response:
    """The diagnostics file: the redacted log export administrators send to support (services/log_export.py), the last 24 hours, with the
    allowed health checks only and host, user and people's names removed on top (services/support_technical.diagnostics). Only when the
    manager ticked it (the gate refuses otherwise; asked here once more); one file a minute."""
    row = sw.own_row(conn, principal)
    if not row["diagnostics"]:  # unreachable through the gate (it refuses this route first); audited like the gate's own refusal
        raise audited_refusal(conn, principal, ApiError(403, "support_window_scope", t("support.scope")), action="support.window.refused",
                              resource_type="support_window", resource_id=row["id"], reason="scope", request_id=_rid(request),
                              details={"area": "support-window", "method": "POST"})
    if not sw.diagnostics_start(principal.user_id):  # one at a time, a minute after the last one ended (it asks the devices, reads the log)
        too_soon = ApiError(429, "rate_limited", t("support.diagnostics_wait"), retryable=True, details={"retry_after_s": int(sw.DIAGNOSTICS_EVERY_S)})
        if sw.due(principal.user_id, "diagnostics_refused", sw.DIAGNOSTICS_EVERY_S):  # one refusal row a minute, so the refusal cannot flood the log
            raise audited_refusal(conn, principal, too_soon, action="support.diagnostics.downloaded", resource_type="support_window",
                                  resource_id=row["id"], reason="rate_limited", request_id=_rid(request))
        raise too_soon
    try:
        with unlocked(conn):  # the probes are network calls, and the file is made from the log in memory: nobody waits for the write lock
            report = health_report.build(settings_of(request), conn, probe=True)
            doc = support_technical.diagnostics(conn, report, _rid(request))
    finally:
        sw.diagnostics_end(principal.user_id)
    audit(conn, actor=principal, action="support.diagnostics.downloaded", decision="allowed", resource_type="support_window", resource_id=row["id"],
          request_id=_rid(request), details={"records": len(doc["records"]), "redactions": doc["redaction"]["total"]})
    stamp = dt.datetime.now(dt.timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    return Response(content=json.dumps(doc, ensure_ascii=False, indent=1), media_type="application/json",
                    headers={"Content-Disposition": f'attachment; filename="arx-diagnostics-{stamp}.json"', "Cache-Control": "no-store"})


@router.post("/support-window/finish", **wire(W.SupportFinished))
def support_finish(request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """The installer is done: the window closes now, for good (the only change of a window its installer can make)."""
    row = sw.own_row(conn, principal)
    sw.close(conn, row, "installer", actor=principal, request_id=_rid(request))
    li.close_sockets_from_thread()
    return {"ended": True}
