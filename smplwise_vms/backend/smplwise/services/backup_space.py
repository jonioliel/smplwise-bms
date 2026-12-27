"""BACKUP-SIZE-2820: the free space a backup, an upload or a restore needs, asked before anything is written.

A full data disk takes the database with it, so RESERVE stays free after every one of them. `NoSpace` is an OSError with ENOSPC: whoever already
tells a full disk from another failure (backup._why, the reason of a missing copy before an upgrade) sees it as what it is."""
from __future__ import annotations

import errno
import shutil
import sqlite3
from pathlib import Path
from typing import Any

RESERVE = 100 * 1024 * 1024
RESERVE_TABLES = 20 * 1024 * 1024  # for the copy of the tables alone before an upgrade: small, and the last way back there is


class NoSpace(OSError):
    def __init__(self, needed: int, free: int) -> None:
        super().__init__(errno.ENOSPC, f"not enough free disk space ({free} bytes free, {needed} needed)")
        self.needed, self.free = needed, free

    @property
    def details(self) -> dict[str, int]:
        return {"needed_bytes": self.needed, "free_bytes": self.free}


def free_bytes(path: Path) -> int | None:
    """The free space of the disk under `path`; None when the system does not say (nothing is refused then)."""
    try:
        return int(shutil.disk_usage(path).free)
    except OSError:
        return None


def require(path: Path, size: int, reserve: int = RESERVE) -> None:
    """Refuse (NoSpace) what would leave less than `reserve` on the disk of `path`."""
    free = free_bytes(path)
    if free is not None and free < size + reserve:
        raise NoSpace(size + reserve, free)


def size_of(path: Path) -> int:
    try:
        return path.stat().st_size
    except OSError:
        return 0


def is_full(exc: BaseException) -> bool:
    return getattr(exc, "errno", None) in (errno.ENOSPC, errno.EDQUOT) or getattr(exc, "sqlite_errorcode", None) == sqlite3.SQLITE_FULL


def numbers(exc: BaseException) -> dict[str, Any]:
    """`needed_bytes` and `free_bytes` of a failure, None where it does not know them (the disk filled up while the copy was written)."""
    return dict(exc.details) if isinstance(exc, NoSpace) else {"needed_bytes": None, "free_bytes": None}
