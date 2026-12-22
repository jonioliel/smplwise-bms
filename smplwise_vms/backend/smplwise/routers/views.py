"""Saved views (live review F3): a named set of cameras with a layout that opens the live wall or the kiosk.
Personal views belong to their owner; shared views are visible to every signed-in user and need `rbac.assign`
(site administrators and up) to create, edit or delete. Every camera in a view must be one the caller may watch live;
a reader who may not see one of a shared view's cameras gets the view with that camera left out and counted."""
from __future__ import annotations

import json
import sqlite3
from typing import Any

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, Field

from ..audit import audit
from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn, settings_of
from ..db import new_id, now_iso
from ..errors import ApiError, field_error, forbidden, not_found
from ..i18n import t as _t
from ..rbac import INSTALLATION, Principal, audited_refusal, authorize, require
from ..services import page_access, page_access_admin
from ..services import video_text  # noqa: F401 - `views.*` texts (FIX-VIDEO2-2570)
from ..services import views_store as store
from ..services.access import camera_allowed, visible_camera_ids
from ..wire import wire
from ..wire.views import SavedViewDeleted, SavedViewList, SavedViewRow
from ._common import rid as _rid

router = APIRouter()
# CAMWALL-SCALE-2590 (owner 08.12, a site of 120+ cameras): a view holds up to 200 cameras - the wall and the kiosk page through them, and
# the view opens by its id (`#/kiosk/all?view=<id>`), never by a list of 200 ids in the address; a kiosk page up to 8 x 6
MAX_CAMERAS = 200
MAX_COLS = 8
MAX_ROWS = 6


class ViewBody(BaseModel):
    name: str = Field(min_length=1, max_length=60)
    cameras: list[str] = Field(min_length=1, max_length=MAX_CAMERAS)
    cols: int = Field(default=2, ge=1, le=MAX_COLS)
    rows: int = Field(default=2, ge=1, le=MAX_ROWS)
    shared: bool = False
    kiosk: bool = False


def _can_manage_shared(conn: sqlite3.Connection, principal: Principal) -> bool:
    """Shared views are an administration act: rbac.assign at the installation or at any site (a site administrator)."""
    if authorize(conn, principal, "rbac.assign", INSTALLATION).allowed:
        return True
    for r in store.live_site_ids(conn):
        if authorize(conn, principal, "rbac.assign", ("site", r["id"])).allowed:
            return True
    return False


def _can_edit(conn: sqlite3.Connection, principal: Principal, row: sqlite3.Row) -> bool:
    if row["owner_user_id"] == principal.user_id:
        return True
    return authorize(conn, principal, "system.configure", INSTALLATION).allowed


def _view_dict(row: sqlite3.Row, visible: set[str] | None, names: dict[str, str]) -> dict[str, Any]:
    cams = [c for c in json.loads(row["cameras_json"] or "[]") if isinstance(c, str)]
    shown = cams if visible is None else [c for c in cams if c in visible]
    return {
        "id": row["id"], "name": row["name"], "cameras": shown, "camera_names": [names.get(c, c) for c in shown],
        "hidden_cameras": len(cams) - len(shown), "cols": row["cols"], "rows": row["rows"], "shared": bool(row["shared"]),
        "kiosk": bool(row["kiosk"]), "owner_user_id": row["owner_user_id"], "owner_username": row["owner_username"],
        "created_at": row["created_at"], "updated_at": row["updated_at"],
    }


def _names(conn: sqlite3.Connection) -> dict[str, str]:
    """Display names as the camera list shows them: two channels with the same name carry their channel number."""
    rows = store.camera_names(conn)
    base = {r["id"]: (r["alias"] or r["name_source"] or f"ערוץ {r['channel']}") for r in rows}
    seen: dict[str, int] = {}
    for n in base.values():
        seen[n] = seen.get(n, 0) + 1
    return {r["id"]: (f"{base[r['id']]} · ערוץ {r['channel']}" if seen[base[r["id"]]] > 1 else base[r["id"]]) for r in rows}


def _check_cameras(conn: sqlite3.Connection, principal: Principal, cameras: list[str]) -> list[str]:
    seen: list[str] = []
    for cid in cameras:
        if cid in seen:
            continue
        if not store.camera_exists(conn, cid):
            raise ApiError(422, "validation", "מצלמה בתצוגה לא נמצאה.", details={"camera_id": cid})
        if not camera_allowed(conn, principal, cid, "video.live"):
            raise audited_refusal(conn, principal, forbidden("אין הרשאת צפייה חיה במצלמה שבתצוגה.", permission="video.live", target_type="camera", target_id=cid),  # SA2-04 (RELEASE-2570-TRAIN)
                                  action="video.live", resource_type="camera", resource_id=cid)
        seen.append(cid)
    return seen


@router.get("/views", **wire(SavedViewList))
def list_views(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The caller's own views plus every shared view; cameras the caller may not watch are left out and counted. PAGE-ACCESS-2770: a person
    limited to saved views gets those views (shared or not) and his own, and no other shared one."""
    visible = visible_camera_ids(conn, principal, "video.live")
    names = _names(conn)
    rows = store.visible_views(conn, principal.user_id, page_access.assigned_views(conn, principal))
    return {
        "views": [_view_dict(r, visible, names) for r in rows],
        "can_share": _can_manage_shared(conn, principal),
        "can_manage_all": authorize(conn, principal, "system.configure", INSTALLATION).allowed,
    }


@router.post("/views", status_code=201, **wire(SavedViewRow))
def create_view(body: ViewBody, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    if body.shared and not _can_manage_shared(conn, principal):
        require(conn, principal, "rbac.assign", INSTALLATION)  # audited refusal
    cameras = _check_cameras(conn, principal, body.cameras)
    vid = new_id()
    now = now_iso()
    store.insert_view(conn, vid, body.name.strip(), json.dumps(cameras), body.cols, body.rows, int(body.shared), int(body.kiosk), principal.user_id, principal.username, now, now)
    audit(conn, actor=principal, action="views.create", decision="allowed", resource_type="view", resource_id=vid,
          request_id=_rid(request), details={"name": body.name.strip(), "cameras": len(cameras), "shared": body.shared, "kiosk": body.kiosk})
    return _view_dict(store.view(conn, vid), None, _names(conn))


def _load(conn: sqlite3.Connection, view_id: str) -> sqlite3.Row:
    row = store.live_view(conn, view_id)
    if not row:
        raise not_found("התצוגה לא נמצאה.")
    return row


@router.put("/views/{view_id}", **wire(SavedViewRow))
def update_view(view_id: str, body: ViewBody, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    row = _load(conn, view_id)
    if not _can_edit(conn, principal, row):
        raise audited_refusal(conn, principal, forbidden("רק בעל התצוגה או מנהל מערכת יכולים לערוך אותה.", permission="views.edit", target_type="view", target_id=view_id),  # SA2-04 (RELEASE-2570-TRAIN)
                              action="views.edit", resource_type="view", resource_id=view_id, reason="not_owner", request_id=_rid(request))
    # FIX-VIDEO2-2570 (VD2-10): a shared view is what every user sees - editing it (not only making it shared) needs the right to
    # manage shared views, so an owner who lost `rbac.assign` no longer changes it for everybody
    if (body.shared or bool(row["shared"])) and not _can_manage_shared(conn, principal):
        require(conn, principal, "rbac.assign", INSTALLATION)  # audited refusal
    visible = visible_camera_ids(conn, principal, "video.live")
    stored = [c for c in json.loads(row["cameras_json"] or "[]") if isinstance(c, str)]
    hidden = [] if visible is None else [c for c in stored if c not in visible and store.camera_exists(conn, c)]
    cameras = _keep_hidden(stored, hidden, _check_cameras(conn, principal, body.cameras))
    if len(cameras) > MAX_CAMERAS:
        raise field_error(_t("views.too_many_with_hidden", hidden=len(hidden), max=MAX_CAMERAS), ["cameras"],
                          extra={"hidden_cameras": len(hidden), "max": MAX_CAMERAS})
    limits = page_access_admin.limited_by_view(conn, view_id)
    if limits and set(cameras) - set(stored) and not page_access_admin.may_set(conn, principal):  # PAGE-ACCESS-2770: its cameras are somebody's limit
        raise audited_refusal(conn, principal, ApiError(403, "view_limits", str(_t("page_access.view_limits"))), action="views.edit", resource_type="view",
                              resource_id=view_id, reason="view_limits", request_id=_rid(request))
    store.update_view(conn, view_id, body.name.strip(), json.dumps(cameras), body.cols, body.rows, int(body.shared), int(body.kiosk), now_iso())
    audit(conn, actor=principal, action="views.update", decision="allowed", resource_type="view", resource_id=view_id,
          request_id=_rid(request), details={"name": body.name.strip(), "cameras": len(cameras), "shared": body.shared, "kiosk": body.kiosk,
                                             **({"kept_hidden": len(hidden)} if hidden else {}),
                                             **({"limits": [f"{k}:{i}" for k, i in limits], "added": sorted(set(cameras) - set(stored)),
                                                 "removed": sorted(set(stored) - set(cameras))} if limits else {})})
    page_access_admin.view_changed(conn, settings_of(request), limits)
    return _view_dict(store.view(conn, view_id), visible, _names(conn))  # the editor sees what he may watch, the hidden ones counted


def _keep_hidden(stored: list[str], hidden: list[str], chosen: list[str]) -> list[str]:
    """FIX-VIDEO2-2570 (VD2-10): the editor saw (and sent) only the cameras he may watch; the ones he may not stay in the view at their
    own places, and his cameras fill the other places in the order he sent them (extra ones at the end, fewer = places dropped)."""
    hide = set(hidden)
    out: list[str] = []
    mine = iter(chosen)
    for cid in stored:
        if cid in hide:
            out.append(cid)
        else:
            nxt = next(mine, None)
            if nxt is not None:
                out.append(nxt)
    out.extend(mine)
    return out


@router.delete("/views/{view_id}", **wire(SavedViewDeleted))
def delete_view(view_id: str, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    row = _load(conn, view_id)
    if not _can_edit(conn, principal, row):
        raise audited_refusal(conn, principal, forbidden("רק בעל התצוגה או מנהל מערכת יכולים למחוק אותה.", permission="views.edit", target_type="view", target_id=view_id),  # SA2-04 (RELEASE-2570-TRAIN)
                              action="views.edit", resource_type="view", resource_id=view_id, reason="not_owner", request_id=_rid(request))
    # PLAYBACK-DST-2580: deleting a shared view takes it away from every user - like editing it (VD2-10), it needs the right to manage
    # shared views, so an owner who lost `rbac.assign` no longer removes it for everybody
    if bool(row["shared"]) and not _can_manage_shared(conn, principal):
        require(conn, principal, "rbac.assign", INSTALLATION)  # audited refusal
    store.delete_view(conn, view_id, now_iso(), now_iso())
    audit(conn, actor=principal, action="views.delete", decision="allowed", resource_type="view", resource_id=view_id,
          request_id=_rid(request), details={"name": row["name"]})
    page_access_admin.view_changed(conn, settings_of(request), page_access_admin.limited_by_view(conn, view_id))
    return {"id": view_id, "deleted": True}
