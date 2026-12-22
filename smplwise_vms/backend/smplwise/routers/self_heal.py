"""SELF-HEAL-2660: self-healing cameras - the installation's policy, the history "what the system tried by itself", one camera's view.

- GET /self-heal                      the policy (off by default), what each recorder allows, the cameras the reader sees with their live
                                      state, the counts (readers of the recorders; nothing is sent)
- PUT /self-heal                      change the policy (system.configure AND the sensitive nvr.camera.reboot; turning it on needs
                                      `confirm: true`; audited)
- GET /self-heal/history              newest first, paged (`before`, `limit` <= 100), the reader's cameras only
- GET /cameras/{camera_id}/self-heal  one camera: its opt-out, the limits and the live state
- PUT /cameras/{camera_id}/self-heal  opt one camera out / back in (the same two permissions, and the camera in the restart scope)

services/self_heal.py holds the rules, the engine and the views; docs/changes/SELF-HEAL-2660.md the safety limits."""
from __future__ import annotations

import sqlite3
from typing import Annotated, Any

from fastapi import APIRouter, Depends, Query, Request
from pydantic import BaseModel, ConfigDict, Field, StrictBool, StrictInt, StringConstraints

from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn, settings_of
from ..errors import ApiError
from ..rbac import INSTALLATION, Principal, authorize, require
from ..services import self_heal as sh
from ..services.access import camera_scope, require_camera
from ..wire import self_heal as W, wire
from ._common import rid as _rid
from ..services.page_sources import Sources
from .recorders import READ_PERMISSIONS, _may_read

router = APIRouter()

READ_SCOPE = "video.live"  # the cameras a reader sees in the lists and the history (as the camera reboot state)
CameraId = Annotated[str, StringConstraints(min_length=1, max_length=64)]


class _Body(BaseModel):
    """ADR-019 D2: an unknown key is refused (422 `extra_forbidden`); strict types (`"yes"`, `1` are not `true`)."""

    model_config = ConfigDict(extra="forbid")


def _num(key: str) -> Any:
    d, lo, hi = sh.NUMS[key]
    return Field(default=d, ge=lo, le=hi)


class SelfHealIn(_Body):
    """A partial update: only the keys sent change."""
    enabled: StrictBool = False
    confirm: StrictBool = False
    """Turning the feature on needs `true` (the screen's sensitive dialog); turning it off never does."""
    offline_min: StrictInt = _num("offline_min")
    verify_min: StrictInt = _num("verify_min")
    attempts_per_day: StrictInt = _num("attempts_per_day")
    site_per_hour: StrictInt = _num("site_per_hour")
    quiet_enabled: StrictBool = False
    quiet_start: str = Field(default="22:00", pattern=sh.TIME_RE)
    quiet_end: str = Field(default="07:00", pattern=sh.TIME_RE)
    exclude_add: list[CameraId] = Field(default_factory=list, max_length=sh.EXCLUDED_MAX)
    """Cameras to leave out of the automatic restart (added to the stored list - never a replacement of it)."""
    exclude_remove: list[CameraId] = Field(default_factory=list, max_length=sh.EXCLUDED_MAX)
    """Cameras to put back (removed from the stored list)."""
    ticket_department_id: Annotated[str, StringConstraints(min_length=1, max_length=64)] | None = None


class SelfHealCameraIn(_Body):
    excluded: StrictBool


def _can_edit(conn: sqlite3.Connection, principal: Principal) -> bool:
    return all(authorize(conn, principal, p, INSTALLATION).allowed for p in sh.EDIT_PERMISSIONS)


def _show_actor(conn: sqlite3.Connection, principal: Principal) -> bool:
    return authorize(conn, principal, "system.configure", INSTALLATION).allowed


def _require_edit(conn: sqlite3.Connection, principal: Principal) -> None:
    for p in sh.EDIT_PERMISSIONS:  # each refusal is the audited 403; the sensitive one also asks for the owner's step-up when he turned it on
        require(conn, principal, p, INSTALLATION)


def _camera(conn: sqlite3.Connection, camera_id: str) -> sqlite3.Row:
    row = sh.camera_row(conn, camera_id)
    if row is None:
        raise ApiError(404, "not_found", "המצלמה לא נמצאה.")
    return row


def _state(request: Request, conn: sqlite3.Connection, principal: Principal, *, can_edit: bool, show_actor: bool) -> dict[str, Any]:
    sources = Sources(conn, principal)
    return sh.state_view(conn, settings_of(request), visible=camera_scope(conn, principal, READ_SCOPE).allows, can_edit=can_edit, show_actor=show_actor,
                         recorder_ok=lambda rid: sources.recorder(rid, *READ_PERMISSIONS), closed=sources.closed_cameras(READ_SCOPE))


@router.get("/self-heal", **wire(W.SelfHealState))
def get_state(request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The policy, what each recorder allows, the cameras the reader sees and the counts. Nothing is sent to a device."""
    _may_read(conn, principal)
    return _state(request, conn, principal, can_edit=_can_edit(conn, principal), show_actor=_show_actor(conn, principal))


@router.put("/self-heal", **wire(W.SelfHealState))
def put_state(body: SelfHealIn, request: Request, principal: Principal = Depends(current_principal),
              conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Change the policy (only the keys sent). Turning it on lets the SYSTEM restart cameras: both permissions and `confirm: true`."""
    _require_edit(conn, principal)
    changes = {k: getattr(body, k) for k in body.model_fields_set if k != "confirm"}
    sh.save_settings(conn, principal, changes, confirm=body.confirm, request_id=_rid(request))
    return _state(request, conn, principal, can_edit=True, show_actor=True)


@router.get("/self-heal/history", **wire(W.SelfHealHistory))
def get_history(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn),
                camera_id: str | None = Query(default=None, min_length=1, max_length=64), before: str | None = Query(default=None, max_length=120),
                limit: int = Query(default=20, ge=1, le=sh.HISTORY_MAX)) -> dict[str, Any]:
    """What the system tried by itself, newest first (the reader's cameras only)."""
    _may_read(conn, principal)
    if camera_id:
        require_camera(conn, principal, camera_id, READ_SCOPE)
    return sh.history(conn, scope=camera_scope(conn, principal, READ_SCOPE), camera_id=camera_id, before=before, limit=limit)


@router.get("/cameras/{camera_id}/self-heal", **wire(W.SelfHealCamera))
def get_camera(camera_id: str, request: Request, principal: Principal = Depends(current_principal_ro),
               conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """One camera: its opt-out, the limits and the live state (nothing is sent)."""
    _may_read(conn, principal)
    require_camera(conn, principal, camera_id, READ_SCOPE)  # T055: 403 before 404
    cam = _camera(conn, camera_id)
    can_edit = _can_edit(conn, principal) and authorize(conn, principal, "nvr.camera.reboot", ("camera", camera_id)).allowed
    return sh.camera_view(conn, settings_of(request), cam, can_edit=can_edit)


@router.put("/cameras/{camera_id}/self-heal", **wire(W.SelfHealCamera))
def put_camera(camera_id: str, body: SelfHealCameraIn, request: Request, principal: Principal = Depends(current_principal),
               conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Opt this camera out of the automatic restart (or back in)."""
    _require_edit(conn, principal)
    require_camera(conn, principal, camera_id, "nvr.camera.reboot")  # T055: a camera outside the restart scope is refused (403 before 404)
    cam = _camera(conn, camera_id)
    sh.set_camera_excluded(conn, principal, camera_id, body.excluded, request_id=_rid(request))
    return sh.camera_view(conn, settings_of(request), cam, can_edit=True)
