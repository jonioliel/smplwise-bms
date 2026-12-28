"""BACKUP-UPLOAD-PARTS-2820: a backup file of any size, uploaded in parts (docs/changes/BACKUP-UPLOAD-PARTS-2850.md). `backup.manage` on the
installation, like every route of routers/backup.py; an upload belongs to whoever started it."""
from __future__ import annotations

import contextlib
from collections.abc import Iterator
from typing import Any

import sqlite3

from fastapi import APIRouter, Depends, Query, Request
from pydantic import BaseModel, ConfigDict, Field

from ..audit import audit
from ..auth import current_principal_ro, get_read_conn, settings_of
from ..db import release
from ..errors import ApiError, not_found
from ..rbac import INSTALLATION, Principal, require
from ..services import backup_upload
from ..wire import backup as WB
from ..wire import backup_uploads as W
from ..wire import wire
from ._common import db_of as _db
from ._common import rid as _rid
from .backup import too_large, upload_errors

router = APIRouter()


class UploadStartIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    bytes: int = Field(ge=1)
    name: str = Field(min_length=1, max_length=200)


@contextlib.contextmanager
def _errors() -> Iterator[None]:
    with upload_errors():
        try:
            yield
        except backup_upload.Unknown:
            raise not_found("ההעלאה לא נמצאה.") from None
        except backup_upload.TooLarge as exc:
            raise too_large(exc.size, exc.limit) from None
        except backup_upload.Checking:
            raise ApiError(409, "backup_upload_checking", "הקובץ נבדק עכשיו. בקובץ גדול זה נמשך כמה דקות.", retryable=True) from None
        except backup_upload.Offset as exc:
            raise ApiError(409, "backup_upload_offset", "החלק הזה לא ממשיך מהמקום שבו ההעלאה עומדת.", details={"received": exc.received}) from None
        except backup_upload.Incomplete as exc:
            raise ApiError(409, "backup_upload_incomplete", "ההעלאה עוד לא הושלמה.", details={"received": exc.received, "bytes": exc.size}) from None


def _uploader(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> Principal:
    require(conn, principal, "backup.manage", INSTALLATION)
    release(conn)  # REVIEW-FIXES-2850: no snapshot of the database is held while a part arrives or a large file is read
    return principal


async def _part(request: Request, _gate: Principal = Depends(_uploader)) -> bytes:
    """One part, read only after the permission (body_limit.py stops a larger one while it streams)."""
    return await request.body()


@router.post("/backups/uploads", status_code=201, **wire(W.BackupUpload))
def upload_start(body: UploadStartIn, request: Request, principal: Principal = Depends(_uploader)) -> dict[str, Any]:
    with _errors():
        return backup_upload.start(settings_of(request), principal.user_id, body.bytes, body.name)


@router.get("/backups/uploads/{upload_id}", **wire(W.BackupUpload))
def upload_state(upload_id: str, request: Request, principal: Principal = Depends(_uploader)) -> dict[str, Any]:
    with _errors():
        return backup_upload.state(settings_of(request), principal.user_id, upload_id)


@router.put("/backups/uploads/{upload_id}", **wire(W.BackupUpload))
def upload_part(upload_id: str, request: Request, offset: int = Query(ge=0), principal: Principal = Depends(_uploader), data: bytes = Depends(_part)) -> dict[str, Any]:
    with _errors():
        return backup_upload.add(settings_of(request), principal.user_id, upload_id, offset, data)


@router.post("/backups/uploads/{upload_id}/finish", status_code=201, **wire(WB.BackupBackupsApiBackup))
def upload_finish(upload_id: str, request: Request, principal: Principal = Depends(_uploader)) -> dict[str, Any]:
    """The whole file is read once here, so no write lock is held meanwhile: the audit row has a connection of its own. Asked for again while it
    is read: 409 at once, and the upload itself says `checking` until it is over."""
    st = settings_of(request)
    with _errors():
        name = backup_upload.state(st, principal.user_id, upload_id)["name"]
        e, _made = backup_upload.finish(st, principal.user_id, upload_id)
    with _db(request).connection(label="backup.upload_finish") as conn:
        # REVIEW-FIXES-2850: one record of one file, also when the first call ended before it was written
        if conn.execute("SELECT 1 FROM audit_log WHERE resource_type = 'backup' AND resource_id = ? AND action = 'backup.upload' LIMIT 1", (e["name"],)).fetchone() is None:
            audit(conn, actor=principal, action="backup.upload", decision="allowed", resource_type="backup", resource_id=e["name"], request_id=_rid(request),
                  details={"bytes": e["bytes"], "original_name": name, "parts": True})
    return e


@router.delete("/backups/uploads/{upload_id}", status_code=204)
def upload_cancel(upload_id: str, request: Request, principal: Principal = Depends(_uploader)) -> None:
    with _errors():
        backup_upload.cancel(settings_of(request), principal.user_id, upload_id)
