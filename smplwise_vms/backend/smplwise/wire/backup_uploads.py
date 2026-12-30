"""Response models of routers/backup_uploads.py (BACKUP-UPLOAD-PARTS-2820)."""
from __future__ import annotations

from . import ExactModel, Num

NO_JSON: frozenset[str] = frozenset({'DELETE /backups/uploads/{upload_id}'})
UNMODELLED: frozenset[str] = frozenset()


class BackupUpload(ExactModel):
    id: str
    name: str
    bytes: Num
    received: Num
    chunk_bytes: Num
    checking: bool
    backup: str | None
