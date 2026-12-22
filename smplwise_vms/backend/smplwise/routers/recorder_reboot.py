"""BULK-REBOOT-2631 (owner request 11.12): reboot every camera of one recorder, and reboot the recorder itself (Hikvision and Provision-ISR).

- GET  /recorders/{id}/reboot                         what the caller may reboot now and why not; the latest bulk job (nothing is sent)
- POST /recorders/{id}/reboot-cameras                 start the bulk camera job (nvr.camera.reboot, writes switch, confirm; 202)
- GET  /recorders/{id}/reboot-cameras/{job_id}        the job's progress and per-camera results
- POST /recorders/{id}/reboot-cameras/{job_id}/stop   send nothing more (a command in flight finishes)
- POST /recorders/{id}/reboot                         reboot the recorder (nvr.system.reboot, writes switch, the typed word RESTART)

services/bulk_reboot.py holds the rules, the vendor table and the job runner; docs/changes/BULK-REBOOT-2631.md the evidence. Under
/recorders/{id}/ like the recorder's other routes; the permission is checked before the recorder id is looked up (an unauthorised caller
learns nothing about recorder ids)."""
from __future__ import annotations

import sqlite3
from typing import Any

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, ConfigDict, Field, StrictBool

from ..audit import audit
from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn
from ..db import unlocked
from ..errors import ApiError
from ..mode import ensure_nvr, ensure_recorder_enabled
from ..rbac import INSTALLATION, Principal, require
from ..services import bulk_reboot as br
from ..services.access import camera_scope
from ..wire import recorder_reboot as W, wire
from ._common import db_of, rid as _rid
from .recorders import READ_PERMISSIONS, _may_read, recorder_settings

router = APIRouter()


class _Body(BaseModel):
    """ADR-019 D2: an unknown key is refused (422 `extra_forbidden`)."""

    model_config = ConfigDict(extra="forbid")


class BulkRebootIn(_Body):
    confirm: StrictBool = False
    camera_ids: list[str] | None = Field(default=None, max_length=256)
    """None = every enabled camera of the recorder that the caller may reboot; a list = exactly those (each must be one of them)."""
    expected_count: int | None = Field(default=None, ge=0, le=1024)
    """The count the confirmation showed; a different count now = 409 `count_changed`, nothing sent."""
    concurrency: int = Field(default=br.CONCURRENCY_DEFAULT, ge=1, le=br.CONCURRENCY_MAX)
    stagger_s: float = Field(default=br.STAGGER_DEFAULT_S, ge=br.STAGGER_MIN_S, le=br.STAGGER_MAX_S)


class RecorderRebootIn(_Body):
    confirm: str = Field(max_length=20)


def _visible(conn: sqlite3.Connection, principal: Principal) -> Any:
    """The reader's cameras in a job view: the camera scope of the reboot permission (a reader without it sees counts, no cameras)."""
    scope = camera_scope(conn, principal, br.PERMISSION)
    return scope.allows


@router.get("/recorders/{recorder_id}/reboot", **wire(W.RecorderRebootState))
def reboot_state(recorder_id: str, request: Request, principal: Principal = Depends(current_principal_ro),
                 conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """What the caller may reboot on this recorder now and why not, and the latest bulk job (nothing is sent)."""
    _may_read(conn, principal, recorder_id)
    settings = recorder_settings(request, conn, recorder_id, principal, *READ_PERMISSIONS)
    return br.state(conn, settings, principal, recorder_id, visible=_visible(conn, principal))


@router.post("/recorders/{recorder_id}/reboot-cameras", status_code=202, **wire(W.BulkRebootJob))
def start_cameras(recorder_id: str, body: BulkRebootIn, request: Request, principal: Principal = Depends(current_principal),
                  conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Start rebooting every camera of the recorder (staggered, on the server); answers the job at once (202)."""
    require(conn, principal, br.PERMISSION, INSTALLATION)  # sensitive, system_admin only (as the single camera reboot); step-up via require
    settings = recorder_settings(request, conn, recorder_id, principal, br.PERMISSION)
    return br.start_job(db_of(request), conn, settings, principal, recorder_id, confirm=body.confirm, camera_ids=body.camera_ids,
                        expected_count=body.expected_count, concurrency=body.concurrency, stagger_s=body.stagger_s, request_id=_rid(request))


def _job(recorder_id: str, job_id: str) -> br.Job:
    job = br.get_job(job_id)
    if job is None or job.recorder_id != recorder_id:
        raise ApiError(404, "not_found", "משימת האתחול לא נמצאה.")
    return job


@router.get("/recorders/{recorder_id}/reboot-cameras/{job_id}", **wire(W.BulkRebootJob))
def job_status(recorder_id: str, job_id: str, request: Request, principal: Principal = Depends(current_principal_ro),
               conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """A bulk job's progress and each camera's result (sent / refused / not sent / timeout / unknown)."""
    _may_read(conn, principal, recorder_id)
    recorder_settings(request, conn, recorder_id, principal, *READ_PERMISSIONS)
    return br.job_view(_job(recorder_id, job_id), _visible(conn, principal))


@router.post("/recorders/{recorder_id}/reboot-cameras/{job_id}/stop", **wire(W.BulkRebootJob))
def stop_cameras(recorder_id: str, job_id: str, request: Request, principal: Principal = Depends(current_principal),
                 conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Stop a running bulk job: nothing more is sent (a command in flight finishes)."""
    require(conn, principal, br.PERMISSION, INSTALLATION)
    recorder_settings(request, conn, recorder_id, principal, br.PERMISSION)
    return br.stop_job(conn, principal, _job(recorder_id, job_id), _rid(request))


@router.post("/recorders/{recorder_id}/reboot", status_code=201, **wire(W.RecorderRebootDone))
def reboot_recorder(recorder_id: str, body: RecorderRebootIn, request: Request, principal: Principal = Depends(current_principal),
                    conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """The typed word is the second confirmation the owner asked for (no live video and no recording for several minutes)."""
    require(conn, principal, br.NVR_PERMISSION, INSTALLATION)
    settings = recorder_settings(request, conn, recorder_id, principal, br.NVR_PERMISSION)
    ensure_nvr(settings)
    ensure_recorder_enabled(settings)  # a disabled recorder: 409 recorder_unavailable, nothing sent
    vendor = br.vendor_of(settings)
    cap = br.capabilities(vendor)["recorder"]

    def deny(code: str, status: int, message: str, **details: Any) -> ApiError:
        audit(conn, actor=principal, action="nvr.write", decision="denied", resource_type="nvr", resource_id="system", reason=code, request_id=_rid(request),
              details={"kind": "reboot", "recorder_id": recorder_id, **details})
        return ApiError(status, code, message, details={"recorder_id": recorder_id, **details})

    if not cap["supported"]:
        raise deny("vendor_unsupported", 409, "הפעלה מחדש של המקליט אינה נתמכת עבור סוג המקליט הזה.", vendor=vendor or "hikvision")
    if not br.writes_on(settings):
        raise deny("nvr_writes_off", 409, "שינויים ב־NVR כבויים. אפשר להפעיל אותם בהגדרות החיבור של ה־NVR.")
    if body.confirm.strip().upper() != "RESTART":
        raise ApiError(422, "confirm_required", "יש להקליד RESTART כדי להפעיל מחדש.")
    with br.recorder_reboot_slot(conn, principal, recorder_id, _rid(request)), unlocked(conn):
        return br.reboot_recorder(conn, settings, principal, recorder_id, request_id=_rid(request))
