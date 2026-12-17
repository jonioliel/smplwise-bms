"""TENANTS-INBOX-2690: the operator routes of residents' inquiries (design docs/changes/CR-TENANTS-2690.md sections 7, 8.1, 13).

* GET  /tenants/inquiries                       - the inbox: the inquiries the caller may see (by addressee and building), paged
* GET  /tenants/inquiries/{id}                  - one inquiry with its conversation; the first addressee who opens a new one makes it `open`
* POST /tenants/inquiries/{id}/reply            - an answer (free text, or started from a canned reply) {revision, text, canned_id?}
* POST /tenants/inquiries/{id}/close            - {revision}
* POST /tenants/inquiries/{id}/ticket           - "open a service ticket" through the tickets module's single creation path
                                                  {revision, department_id, title, description?, category_id?, priority_id?, place_text?}
* GET  /tenants/inquiries/{id}/photos/{photo}   - a photo of the conversation (image/jpeg)
* GET/POST /tenants/inquiry-replies, PATCH/DELETE /tenants/inquiry-replies/{id} - the installation's canned replies
* GET  /tenants/inquiry-photos                  - the photo storage: used of the cap, the warning level, refusals of the week, what a
                                                  purge would free (every inbox holder)
* POST /tenants/inquiry-photos/purge            - free space: photos of inquiries closed more than {closed_days} ago (30/90/180/365);
                                                  `tenants.inbox` at the installation, audited

All answer the module's uniform 404 while Tenant Relations is off, before the body is read (CORE's `ModuleFirstRoute`). An inquiry the caller may not see - no
`tenants.inbox` (management) / `tenants.inbox.committee` (committee) on its building - answers the same 404 as an unknown id. The
ticket route also answers 404 while the tickets module is off (the action does not exist); `tickets.create` is checked, and audited,
by the tickets module itself. Every write is optimistic (`revision`, 409 on a stale one)."""
from __future__ import annotations

import sqlite3
from typing import Any

from fastapi import APIRouter, Depends, Query, Request
from fastapi.responses import Response
from pydantic import BaseModel, ConfigDict, StrictInt, StrictStr

from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn
from ..errors import ApiError, field_error, not_found
from ..rbac import INSTALLATION, Principal, require
from ..services.tenants import activity
from ..services.tenants import inquiries as inq
from ..services.tenants.access import Viewer
from ..wire import tenants_inquiries as W
from ..wire import wire
from ._common import rid as _rid
from .tenants import ModuleFirstRoute

router = APIRouter(route_class=ModuleFirstRoute)  # the module's uniform 404 before the body is read (CORE)


def _refusal(e: inq.InboxError) -> ApiError:
    if e.status == 404:
        return not_found(inq.msg("not_found"))
    if e.status == 422:
        return field_error(inq.msg("invalid"), e.fields)
    return ApiError(e.status, e.code, inq.msg(e.text))


def _forbidden(conn: sqlite3.Connection, principal: Principal, request: Request) -> ApiError:
    from ..audit import audit

    audit(conn, actor=principal, action="tenants.inbox", decision="denied", resource_type="tenant_inquiries", resource_id="*",
          reason="no_inbox_permission", request_id=_rid(request))
    return ApiError(403, "forbidden", inq.msg("no_inbox"), details={"permission": inq.INBOX})


def _actor(request: Request, principal: Principal) -> activity.Actor:
    return activity.user(principal, _rid(request))


def _readable(v: Viewer, inquiry_id: str) -> dict[str, Any]:
    try:
        return inq.readable(v, inquiry_id)
    except inq.InboxError as e:
        raise _refusal(e) from None


# ---------------------------------------------------------------- the inbox

@router.get("/tenants/inquiries", **wire(W.TenantInquiryPage))
def list_inquiries(request: Request, to: str | None = Query(None), state: str | None = Query(None), building_id: str | None = Query(None),
                   cursor: str | None = Query(None), limit: int = Query(inq.PAGE_DEFAULT, ge=1, le=inq.PAGE_MAX),
                   principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The inquiries the caller may see, newest activity first; `counts` by state over all of them."""
    v = Viewer(conn, principal)
    if not inq.any_inbox(v):
        with request.app.state.db.write_aside(label="tenants.inbox.denied") as w:
            err = _forbidden(w, principal, request)
        raise err
    try:
        return inq.page(v, to=to, state=state, building_id=building_id, cursor=cursor, limit=limit)
    except inq.InboxError as e:
        raise _refusal(e) from None


@router.get("/tenants/inquiries/{inquiry_id}", **wire(W.TenantInquiryDetail))
def get_inquiry(request: Request, inquiry_id: str, principal: Principal = Depends(current_principal_ro),
                conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """One inquiry and its conversation. Opening a new inquiry makes it `open` for every addressee (a side write)."""
    v = Viewer(conn, principal)
    row = _readable(v, inquiry_id)
    out = inq.detail(v, inquiry_id)
    if row["state"] == "new":
        with request.app.state.db.write_aside(label="tenants.inquiry.open") as w:
            if inq.mark_open(w, row, principal.user_id):
                out["inquiry"]["state"] = "open"
                out["inquiry"]["new"] = False
    return out


class ReplyIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    revision: StrictInt
    text: StrictStr
    canned_id: StrictStr | None = None


@router.post("/tenants/inquiries/{inquiry_id}/reply", **wire(W.TenantInquiryDetail))
def reply_inquiry(request: Request, inquiry_id: str, body: ReplyIn, principal: Principal = Depends(current_principal),
                  conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """An answer to the resident: it appears in the resident's app (the app reads its inquiries; the conversation marks it new)."""
    v = Viewer(conn, principal)
    row = _readable(v, inquiry_id)
    try:
        inq.reply(v, row, body.revision, body.text, body.canned_id, _actor(request, principal),
                  principal.display_name or principal.username)
    except inq.InboxError as e:
        raise _refusal(e) from None
    return inq.detail(v, inquiry_id)


class CloseIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    revision: StrictInt


@router.post("/tenants/inquiries/{inquiry_id}/close", **wire(W.TenantInquiryDetail))
def close_inquiry(request: Request, inquiry_id: str, body: CloseIn, principal: Principal = Depends(current_principal),
                  conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    v = Viewer(conn, principal)
    row = _readable(v, inquiry_id)
    try:
        inq.close(v, row, body.revision, _actor(request, principal))
    except inq.InboxError as e:
        raise _refusal(e) from None
    return inq.detail(v, inquiry_id)


class TicketIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    revision: StrictInt
    department_id: StrictStr
    title: StrictStr
    description: StrictStr = ""
    category_id: StrictStr | None = None
    priority_id: StrictStr | None = None
    place_text: StrictStr = ""


@router.post("/tenants/inquiries/{inquiry_id}/ticket", **wire(W.TenantInquiryDetail))
def inquiry_to_ticket(request: Request, inquiry_id: str, body: TicketIn, principal: Principal = Depends(current_principal),
                      conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """"Open a service ticket": one ticket through the tickets module's single creation path, as the caller (tickets.create in the
    department, checked and audited there). The ticket carries the title and description the caller chose; the resident sees "in
    handling" with its number. 404 while the tickets module is off."""
    v = Viewer(conn, principal)
    if not inq.tickets_ready(conn):
        raise not_found(inq.msg("not_found"))
    row = _readable(v, inquiry_id)
    try:
        inq.to_ticket(v, row, body.model_dump(), _actor(request, principal), _rid(request))
    except inq.InboxError as e:
        raise _refusal(e) from None
    return inq.detail(v, inquiry_id)


@router.get("/tenants/inquiries/{inquiry_id}/photos/{photo_id}")
def inquiry_photo(request: Request, inquiry_id: str, photo_id: str, principal: Principal = Depends(current_principal_ro),
                  conn: sqlite3.Connection = Depends(get_read_conn)) -> Response:
    """A photo of the conversation: the re-encoded JPEG the image intake wrote (no metadata)."""
    v = Viewer(conn, principal)
    row = _readable(v, inquiry_id)
    try:
        path = inq.photo_path(v, request.app.state.settings.data_dir, row, photo_id)
    except inq.InboxError as e:
        raise _refusal(e) from None
    return Response(path.read_bytes(), media_type="image/jpeg",
                    headers={"Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff"})


# ---------------------------------------------------------------- photo storage

@router.get("/tenants/inquiry-photos", **wire(W.TenantInquiryPhotoStorage))
def photo_storage(request: Request, principal: Principal = Depends(current_principal_ro),
                  conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """How full the photo storage of inquiries is (the inbox shows a warning when it is near full or photos were refused)."""
    v = Viewer(conn, principal)
    if not inq.any_inbox(v):
        with request.app.state.db.write_aside(label="tenants.inbox.denied") as w:
            err = _forbidden(w, principal, request)
        raise err
    return inq.storage_view(v)


class PurgeIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    closed_days: StrictInt


@router.post("/tenants/inquiry-photos/purge", **wire(W.TenantInquiryPhotosPurged))
def purge_photos(request: Request, body: PurgeIn, principal: Principal = Depends(current_principal),
                 conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Free space: the photos of inquiries closed long ago go (files and rows); their conversations stay."""
    require(conn, principal, inq.INBOX, INSTALLATION)
    try:
        return inq.purge_photos(conn, request.app.state.settings.data_dir, body.closed_days, principal, _rid(request))
    except inq.InboxError as e:
        raise _refusal(e) from None


# ---------------------------------------------------------------- canned replies

@router.get("/tenants/inquiry-replies", **wire(W.TenantInquiryReplies))
def list_replies(request: Request, principal: Principal = Depends(current_principal_ro),
                 conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    v = Viewer(conn, principal)
    if not inq.any_inbox(v):
        with request.app.state.db.write_aside(label="tenants.inbox.denied") as w:
            err = _forbidden(w, principal, request)
        raise err
    return {"replies": inq.canned_list(conn), "can_edit": v.holds_installation(inq.INBOX)}


class CannedIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    title: StrictStr
    body: StrictStr
    lang: StrictStr = "he"
    sort_order: StrictInt = 0


class CannedPatch(BaseModel):
    model_config = ConfigDict(extra="forbid")
    revision: StrictInt
    title: StrictStr | None = None
    body: StrictStr | None = None
    lang: StrictStr | None = None
    sort_order: StrictInt | None = None


@router.post("/tenants/inquiry-replies", status_code=201, **wire(W.TenantInquiryReplyAnswer))
def create_reply(request: Request, body: CannedIn, principal: Principal = Depends(current_principal),
                 conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    require(conn, principal, inq.INBOX, INSTALLATION)
    try:
        return {"reply": inq.canned_create(conn, body.model_dump(), principal, _rid(request))}
    except inq.InboxError as e:
        raise _refusal(e) from None


@router.patch("/tenants/inquiry-replies/{reply_id}", **wire(W.TenantInquiryReplyAnswer))
def update_reply(request: Request, reply_id: str, body: CannedPatch, principal: Principal = Depends(current_principal),
                 conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    require(conn, principal, inq.INBOX, INSTALLATION)
    try:
        return {"reply": inq.canned_update(conn, reply_id, body.model_dump(exclude_unset=True), principal, _rid(request))}
    except inq.InboxError as e:
        raise _refusal(e) from None


@router.delete("/tenants/inquiry-replies/{reply_id}", **wire(W.TenantInquiryReplyDeleted))
def delete_reply(request: Request, reply_id: str, revision: int = Query(...), principal: Principal = Depends(current_principal),
                 conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    require(conn, principal, inq.INBOX, INSTALLATION)
    try:
        inq.canned_delete(conn, reply_id, revision, principal, _rid(request))
    except inq.InboxError as e:
        raise _refusal(e) from None
    return {"ok": True, "id": reply_id}
