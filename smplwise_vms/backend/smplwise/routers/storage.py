"""NVR storage and recording plan, read-only (T051); the add-on's own data disk and the export queue's state (T068)."""
from __future__ import annotations

import sqlite3
from typing import Any

from fastapi import APIRouter, Depends, Query, Request

from ..audit import audit
from ..db import unlocked
from ..i18n import localize_for
from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn, settings_of
from ..rbac import INSTALLATION, Principal, require
from ..services import bundle_import, db_usage, events_ingest, recordings_usage, storage
from ..services import exports as ex
from ..services import storage_store as store
from ..services.page_sources import Sources
from ._common import rid as _rid
from ..wire import storage as W
from ..wire import wire

router = APIRouter()


@router.get("/storage", **wire(W.StorageStorageReport))
def storage_report(request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn), fresh: bool = False,
                   recorder_id: str | None = Query(None, max_length=40)) -> dict[str, Any]:
    """Disks, per-camera recording schedule, retention measured vs. estimated (with reasons) and the pilot's
    device limits. Cached ten minutes; `fresh=true` asks the NVR again. Nothing here writes to the device.
    `local` is the add-on's own disk, measured on every call (T050: imported evidence counts there per imported case).
    CR-024: `recorder_id` picks the recorder (default the first); an unknown or removed recorder is 404, one closed to the caller 403."""
    from .recorders import recorder_settings

    require(conn, principal, "system.configure", INSTALLATION)
    settings = settings_of(request)
    recorder_settings(request, conn, recorder_id, principal, "system.configure")
    out = {**storage.report(settings, conn, fresh=fresh, recorder_id=recorder_id), "local": bundle_import.local_usage(settings, conn)}
    return localize_for(conn, principal, out)  # I18N-SYSNOTES-2631: the limits' notes in the reader's language (the cached report is not changed)


def local_state(settings: Any, conn: sqlite3.Connection) -> dict[str, Any]:
    """The add-on's data disk (exports, thumbnails, backups live there) against storage.min_free_mb, the export queue by
    state with its backpressure counters, and the alert-ingest queue - what the storage screen and /health show."""
    from ..services.tickets import public_portal

    states = {r[0]: r[1] for r in store.export_job_counts(conn)}
    return {
        "data_disk": ex.disk_state(settings, ex.min_free_mb(conn)),
        "exports": {"by_state": states, "paused_disk_full": states.get(ex.PAUSED, 0), "waiting": states.get("queued", 0) + states.get(ex.PAUSED, 0),
                    "max_waiting": ex.MAX_QUEUED_TOTAL, "max_per_owner": ex.MAX_ACTIVE_JOBS, "counters": ex.stats()},
        "ingest_queue": events_ingest.QUEUE.stats(),
        # FABLEFIX-295 D-04: the vendor portal's start-request queue (the `vendor_portal.start_worker` switch, OFF by default) - a
        # dropped request still answered "sent", so the administrator must see the count
        "portal_start": public_portal.worker_stats(),
    }


@router.get("/storage/local", **wire(W.StorageStorageLocal))
def storage_local(request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """No device call: the local disk and the queues (T068)."""
    require(conn, principal, "system.configure", INSTALLATION)
    return local_state(settings_of(request), conn)


@router.post("/storage/exports/resume", **wire(W.StorageResumeExports))
def resume_exports(request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Resume the exports paused by a full disk now (they also resume on their own once there is room): 507 while free
    space is still under the minimum."""
    require(conn, principal, "system.configure", INSTALLATION)
    settings = settings_of(request)
    n = ex.resume_paused(conn, settings, manual=True)
    audit(conn, actor=principal, action="export.resume", decision="allowed", resource_type="installation", resource_id="*",
          request_id=_rid(request), details={"resumed": n})
    return {"resumed": n, **local_state(settings, conn)}


@router.get("/storage/database", **wire(W.StorageDatabase))
def storage_database(request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """RECDB-CARD-2600: the database file, its unused pages (live) and the breakdown by table and data folder (kept; computed on the
    first call, then only by `POST /storage/database/recompute`). No device call, no write."""
    require(conn, principal, "system.configure", INSTALLATION)
    return db_usage.summary(settings_of(request), conn)


@router.post("/storage/database/recompute", **wire(W.StorageDatabase))
def storage_database_recompute(request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """RECDB-CARD-2600: read every database page (or count the rows) and walk the data folders again. Audited; writes nothing else."""
    require(conn, principal, "system.configure", INSTALLATION)
    with unlocked(conn):  # reading every page must not hold the write lock (db.unlocked: reads only inside)
        out = db_usage.recompute(settings_of(request), conn)
    audit(conn, actor=principal, action="storage.database.recompute", decision="allowed", resource_type="installation", resource_id="*",
          request_id=_rid(request), details={"method": out["method"], "tables": out["tables_total"]})
    return out


@router.get("/storage/recordings-by-camera", **wire(W.StorageRecordingsByCamera))
def storage_recordings_by_camera(request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn),
                                 fresh: bool = False) -> dict[str, Any]:
    """RECDB-CARD-2600: yesterday's recording files per camera from each Hikvision recorder's own file list (bytes measured from the
    file sizes the recorder reports; held space an estimate from the measured retention). Read-only; cached an hour."""
    require(conn, principal, "system.configure", INSTALLATION)
    closed = Sources(conn, principal).closed_cameras("system.configure")
    return recordings_usage.without(recordings_usage.report(settings_of(request), conn, fresh=fresh), closed)
