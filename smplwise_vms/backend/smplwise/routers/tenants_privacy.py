"""TENANTS-PRIVACY-2690: the management's privacy routes of Tenant Relations (design docs/changes/CR-TENANTS-2690.md sections 5.7-5.9 and
13 "Privacy"; docs/security/TENANTS_RESIDENT_GATE.md sections 10, 11 and T19). Logic: services/tenants/privacy.py; the allow-list and
the copy: services/tenants/gate_privacy_data.py; the retention pass: services/tenants/retention.py.

* GET  /tenants/privacy/requests                   the requests of the buildings the caller manages (`tenants.manage`)
* POST /tenants/privacy/requests                   record a resident's request {card_id, kind} (`tenants.manage` on the card's building)
* POST /tenants/privacy/requests/{id}/fulfil       a copy becomes ready for the resident's app; an erasure is carried out ({confirm: ERASE})
* POST /tenants/privacy/requests/{id}/decline      decline with a closed reason
* POST /tenants/privacy/requests/{id}/copy         hand the ready copy over (an attachment; + `tenants.file.export`, the step-up hook,
                                                    logged and audited before it leaves; built on the read connection)
* POST /tenants/cards/{id}/erase                   erase a resident now {revision, confirm: ERASE} (`tenants.manage`, the step-up hook)
* GET  /tenants/privacy/retention                  the retention values and what is due now (`tenants.manage` somewhere)

The module's uniform 404 while it is off comes first (ModuleFirstRoute: before the body is read). A request or card of a building the
caller does not manage answers 404, never "forbidden"; a caller who manages no building gets the audited 403."""
from __future__ import annotations

import sqlite3
from typing import Any

from fastapi import APIRouter, Depends, Query, Request
from fastapi.responses import Response
from pydantic import BaseModel, ConfigDict, StrictInt, StrictStr

from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn
from ..db import now_iso
from ..errors import ApiError, field_error
from ..rbac import INSTALLATION, Principal, require
from ..services import step_up
from ..services.tenants import activity, retention
from ..services.tenants import gate_privacy_data as pd
from ..services.tenants import privacy as P
from ..services.tenants import settings_doc as sd
from ..services.tenants.access import Viewer
from ..services.tenants.model import MANAGE, FieldInvalid
from ..wire import tenants_privacy as W
from ..wire import wire
from ._common import rid as _rid
from .tenants import ModuleFirstRoute, _nf, _readable_card

router = APIRouter(route_class=ModuleFirstRoute)

EXPORT = "tenants.file.export"
COPY_HEADERS = {"Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
                "Content-Disposition": 'attachment; filename="resident-data.json"'}
_CODES = {"tenants_privacy_moved": "moved", "tenants_privacy_not_open": "not_open", "tenants_privacy_not_ready": "not_ready",
          "tenants_privacy_card_purged": "card_purged", "tenants_privacy_files": "files"}


def _refusal(e: P.PrivacyError) -> ApiError:
    if e.status == 404:
        return _nf()
    return ApiError(e.status, e.code, P.text(_CODES.get(e.code, "not_open")))


def _invalid(e: FieldInvalid) -> ApiError:
    message = P.text("confirm") if e.field == "confirm" else P.text("moved") if e.field == "revision" else P.text("not_open")
    return field_error(message, [e.field], problems=[{"field": e.field, "code": e.code}])


def _actor(request: Request, principal: Principal) -> activity.Actor:
    return activity.user(principal, _rid(request))


def _managed(v: Viewer, conn: sqlite3.Connection, principal: Principal) -> set[str]:
    """The buildings the caller manages; none = the audited 403 (a caller with nothing to manage)."""
    ids = {b["id"] for b in v.buildings_with(MANAGE)}
    if not ids:
        require(conn, principal, MANAGE, INSTALLATION)
    return ids


def _request_of(v: Viewer, request_id: str) -> dict[str, Any]:
    r = P.get_request(v.conn, request_id)
    if r is None or not v.holds(MANAGE, r["building_id"]):
        raise _nf()
    return r


# ---------------------------------------------------------------- the requests

@router.get("/tenants/privacy/requests", **wire(W.TenantPrivacyRequests))
def list_requests(state: str | None = Query(None, pattern="^(open|ready|done|declined|withdrawn)$"),
                  principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The privacy requests (a copy, an erasure) of the residents of the buildings the caller manages; `open` = open or ready."""
    v = Viewer(conn, principal)
    return {"requests": P.list_requests(conn, _managed(v, conn, principal), state=state)}


class RequestIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    card_id: StrictStr
    kind: StrictStr


@router.post("/tenants/privacy/requests", status_code=200, **wire(W.TenantPrivacyRequestOne))
def record_request(request: Request, body: RequestIn, principal: Principal = Depends(current_principal),
                   conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Record a request a resident made to the management (at the office, by phone); one open request per kind and card."""
    v = Viewer(conn, principal)
    c = _readable_card(v, body.card_id)
    require(conn, principal, MANAGE, ("building", c["building_id"]))
    try:
        return {"request": P.record(conn, c, body.kind, _actor(request, principal))}
    except FieldInvalid as e:
        raise _invalid(e) from None


class FulfilIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    revision: StrictInt
    confirm: StrictStr | None = None


@router.post("/tenants/privacy/requests/{request_id}/fulfil", **wire(W.TenantPrivacyRequestOne))
def fulfil(request: Request, request_id: str, body: FulfilIn, principal: Principal = Depends(current_principal),
           conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Carry a request out: a copy becomes ready for the resident's app; an erasure (with `confirm` ERASE) purges the person."""
    v = Viewer(conn, principal)
    r = _request_of(v, request_id)
    require(conn, principal, MANAGE, ("building", r["building_id"]))
    if r["kind"] == "erase":
        step_up.guard(conn, request, principal, MANAGE)
    try:
        return {"request": P.fulfil(conn, request.app.state.settings.data_dir, r, body.revision, _actor(request, principal), confirm=body.confirm)}
    except P.PrivacyError as e:
        raise _refusal(e) from None
    except FieldInvalid as e:
        raise _invalid(e) from None


class DeclineIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    revision: StrictInt
    reason: StrictStr


@router.post("/tenants/privacy/requests/{request_id}/decline", **wire(W.TenantPrivacyRequestOne))
def decline(request: Request, request_id: str, body: DeclineIn, principal: Principal = Depends(current_principal),
            conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Close an open request without carrying it out, with one of the fixed reasons (the resident's app shows it)."""
    v = Viewer(conn, principal)
    r = _request_of(v, request_id)
    require(conn, principal, MANAGE, ("building", r["building_id"]))
    try:
        return {"request": P.decline(conn, r, body.revision, body.reason, _actor(request, principal))}
    except P.PrivacyError as e:
        raise _refusal(e) from None
    except FieldInvalid as e:
        raise _invalid(e) from None


@router.post("/tenants/privacy/requests/{request_id}/copy")
def hand_over_copy(request: Request, request_id: str, principal: Principal = Depends(current_principal_ro),
                   conn: sqlite3.Connection = Depends(get_read_conn)) -> Response:
    """The ready copy of a request, handed over by the management (logged and audited, sensitive class, before it leaves)."""
    v = Viewer(conn, principal)
    r = _request_of(v, request_id)
    require(conn, principal, MANAGE, ("building", r["building_id"]))
    require(conn, principal, EXPORT, ("building", r["building_id"]))
    try:
        copy = P.copy_of_request(conn, r)
    except P.PrivacyError as e:
        raise _refusal(e) from None
    except pd.ExportLeak:
        raise ApiError(500, "tenants_privacy_copy_failed", P.text("copy_failed")) from None
    body = pd.copy_bytes(copy)
    step_up.guard(conn, request, principal, EXPORT)
    with request.app.state.db.write_aside(label="tenants.privacy.export") as w:
        activity.record(w, action="privacy.export", actor=_actor(request, principal), card_id=r["card_id"], building_id=r["building_id"],
                        detail={"via": "management", "request": r["id"]})
    return Response(body, status_code=200, media_type="application/json", headers=COPY_HEADERS)


# ---------------------------------------------------------------- erasure without a request

class EraseIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    revision: StrictInt
    confirm: StrictStr


@router.post("/tenants/cards/{card_id}/erase", **wire(W.TenantErased))
def erase(request: Request, card_id: str, body: EraseIn, principal: Principal = Depends(current_principal),
          conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Erase a resident now (the management, e.g. a request made at the office): the card is removed and purged, and the person's own
    inquiries, delivery rows and app-link sends are deleted. The building's records stay without the person."""
    v = Viewer(conn, principal)
    c = _readable_card(v, card_id)
    require(conn, principal, MANAGE, ("building", c["building_id"]))
    if body.confirm != P.ERASE_CONFIRM:
        raise _invalid(FieldInvalid("confirm", "required"))
    if body.revision != int(c["revision"]):
        raise ApiError(409, "tenants_card_moved", P.text("moved"))
    step_up.guard(conn, request, principal, MANAGE)
    actor = _actor(request, principal)
    asked = pd.ask(conn, cards=[c], kind="erase", via="management", actor=actor, asked_by=actor.ref)  # an open one is reused
    try:
        out = P.erase_card(conn, request.app.state.settings.data_dir, card_id, actor, request_id=asked[0]["id"])
    except P.PrivacyError as e:
        raise _refusal(e) from None
    conn.execute("UPDATE tenant_privacy_requests SET state = 'done', handled_at = ?, handled_by = ?, revision = revision + 1 WHERE id = ?",
                 (now_iso(), actor.ref, asked[0]["id"]))
    return {"ok": True, "id": card_id, **out}


# ---------------------------------------------------------------- retention

@router.get("/tenants/privacy/retention", **wire(W.TenantRetention))
def retention_view(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The retention periods the hourly pass applies and how many rows are due now (counts only)."""
    v = Viewer(conn, principal)
    _managed(v, conn, principal)
    doc = sd.read(conn)
    keys = ("messages_months", "inquiries_months", "payments_months", "activity_months", "activity_sensitive_months", "link_sends_months",
            "former_resident_days")
    return {"values": {k: int(sd.effective(conn, f"retention.{k}", doc=doc)) for k in keys}, "due": retention.due(conn)}
