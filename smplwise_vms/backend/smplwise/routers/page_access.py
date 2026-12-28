"""PAGE-ACCESS-2770: the page and recorder choice of a user or a role (docs/changes/PAGE-ACCESS-2770-CONTRACT.md). Reading needs what the
permissions screen needs; writing needs full RBAC authority (`rbac.assign` and `rbac.roles.manage` over the whole installation), by somebody
who is not limited himself, never for himself and never for a system administrator. The rule: services/page_access.py; the document and the
writes: services/page_access_admin.py."""
from __future__ import annotations

import sqlite3
from typing import Any, Literal

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, ConfigDict, Field, StrictBool

from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn, settings_of
from ..errors import ApiError, not_found
from ..i18n import localize_for, t
from ..rbac import INSTALLATION, Principal, audited_refusal, effective_permissions, require
from ..services import page_access as pa
from ..services import page_access_admin as admin
from ..services import page_access_alarm
from ..wire import page_access as W
from ..wire import wire
from ._common import rid as _rid

router = APIRouter()
Kind = Literal["user", "role"]
PAGES_MAX = 500


class _Body(BaseModel):
    model_config = ConfigDict(extra="forbid")


class AccessBody(_Body):
    mode: Literal["perm", "only", "except"]
    open: list[str] = Field(default_factory=list, max_length=PAGES_MAX)
    closed: list[str] = Field(default_factory=list, max_length=PAGES_MAX)
    home: str = Field(default="", max_length=200)
    views: list[str] = Field(default_factory=list, max_length=admin.VIEWS_MAX)


class LineBody(_Body):
    live: StrictBool = False
    rec: StrictBool = False
    exp: StrictBool = False


class RecordersBody(_Body):
    mode: Literal["all", "list"]
    all: LineBody
    each: dict[str, LineBody] = Field(default_factory=dict, max_length=200)


class ChoiceBody(_Body):
    access: AccessBody
    recorders: RecordersBody
    revision: int = Field(ge=0)


class SettingsBody(_Body):
    alarm_pages: Literal["everywhere", "pages"]


class PagesBody(_Body):
    pages: list[str] = Field(min_length=1, max_length=PAGES_MAX)


def _subject(conn: sqlite3.Connection, kind: str, sid: str) -> None:
    if not admin.subject_exists(conn, kind, sid):
        raise not_found(t("page_access.subject_unknown"))


def _authority(conn: sqlite3.Connection, principal: Principal) -> None:
    require(conn, principal, "rbac.assign", INSTALLATION)
    require(conn, principal, "rbac.roles.manage", INSTALLATION)


def _writer(conn: sqlite3.Connection, principal: Principal, kind: str, sid: str, request: Request) -> None:
    """Who may change a choice. Both permissions go through require(): the refusal is audited and the step-up gate is asked."""
    mine = pa.limits(conn, principal)
    # a limited person holds neither permission (page_access.GRANTING): he is told why, once it is known that he would hold them otherwise
    if mine is None or not pa.GRANTING <= set(effective_permissions(conn, principal, INSTALLATION, limited=False)):
        _authority(conn, principal)
    _subject(conn, kind, sid)

    def refuse(status: int, code: str) -> ApiError:
        return audited_refusal(conn, principal, ApiError(status, f"page_access_{code}", t(f"page_access.{code}")), action="page_access.save", resource_type=kind,
                               resource_id=sid, reason=f"page_access_{code}", request_id=_rid(request))

    if mine is not None:
        raise refuse(403, "limited_actor")
    if kind == "user" and sid == principal.user_id:
        raise refuse(403, "own")
    if admin.is_admin_subject(conn, kind, sid):
        raise refuse(409, "admin")


def _document(conn: sqlite3.Connection, principal: Principal, kind: str, sid: str) -> dict[str, Any]:
    return localize_for(conn, principal, admin.document(conn, principal, kind, sid))


@router.get("/access/page-access", **wire(W.PageAccessList))
def list_choices(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    require(conn, principal, "identity.directory.read", INSTALLATION)
    return admin.summary(conn)


@router.put("/access/page-access/settings", **wire(W.PageAccessSettings))
def put_settings(body: SettingsBody, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """ALARM-PAGES-2830: what closing the two alarm pages to a person takes away, for everybody whose pages are chosen."""
    _authority(conn, principal)
    page_access_alarm.set_rule(conn, settings_of(request), principal, body.alarm_pages, _rid(request))
    return {"alarm_pages": body.alarm_pages}


@router.get("/access/page-access/{kind}/{subject_id}", **wire(W.PageAccessDocument))
def get_choice(kind: Kind, subject_id: str, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    require(conn, principal, "identity.directory.read", INSTALLATION)
    _subject(conn, kind, subject_id)
    return _document(conn, principal, kind, subject_id)


@router.put("/access/page-access/{kind}/{subject_id}", **wire(W.PageAccessDocument))
def put_choice(kind: Kind, subject_id: str, body: ChoiceBody, request: Request, principal: Principal = Depends(current_principal),
               conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    _writer(conn, principal, kind, subject_id, request)
    admin.save(conn, settings_of(request), principal, kind, subject_id, body.access.model_dump(), body.recorders.model_dump(), body.revision, _rid(request))
    return _document(conn, principal, kind, subject_id)


@router.delete("/access/page-access/{kind}/{subject_id}", **wire(W.PageAccessDocument))
def delete_choice(kind: Kind, subject_id: str, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    _writer(conn, principal, kind, subject_id, request)
    admin.clear(conn, settings_of(request), principal, kind, subject_id, request)
    return _document(conn, principal, kind, subject_id)


@router.post("/access/page-access/{kind}/{subject_id}/permissions", **wire(W.PageAccessAdded))
def add_permissions(kind: Kind, subject_id: str, body: PagesBody, request: Request, principal: Principal = Depends(current_principal),
                    conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    _writer(conn, principal, kind, subject_id, request)
    added = admin.add_permissions(conn, settings_of(request), principal, kind, subject_id, body.pages, request)
    return {"added": added, "document": _document(conn, principal, kind, subject_id)}
