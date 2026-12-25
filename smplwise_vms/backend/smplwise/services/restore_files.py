"""RESTORE-SAFE-2820: what a restore changes outside its database transaction - stored files and the measurement databases - changes with that
transaction or not at all (docs/changes/RESTORE-SAFE-2820.md).

A restore works in `restore_work/<id>/` of the data directory:
  new/      every file of the archive that differs, whole and synced, before the first one is touched
  old/      what stood there: a second name (hard link) of a file that is replaced, and what the restore removes
  stores/   a copy of each measurement database, taken before the archive is read into it
  journal.json   what is being changed; without it nothing was
The restore's last row names its id (`MARK_KEY`), so whoever finds a journal - the end of the transaction, the next start after a cut, the next
restore - asks the database: the id is there, so everything stays and the folder goes; it is not, so everything is put back. What could not be put
back keeps its folder and is tried again, and `outcome.json` says so until a restore succeeds."""
from __future__ import annotations

import contextlib
import json
import logging
import os
import secrets
import shutil
import sqlite3
import threading
import time
import zipfile
import zlib
from collections.abc import Iterator
from pathlib import Path
from typing import Any, BinaryIO

from ..config import Settings
from ..db import get_setting, now_iso, on_transaction_end, set_setting
from . import backup_space

log = logging.getLogger("smplwise.backup")

WORK = "restore_work"
JOURNAL, OUTCOME = "journal.json", "outcome.json"
MARK_KEY = "backup.restore.done"  # the ids of the last restores that were committed; backup.SETTINGS_KEEP
MARKS = 5
TOLD_S = 7 * 24 * 3600  # an interrupted restore whose every file was put back is told for a week
CHUNK = 1024 * 1024
_LOCK = threading.RLock()


class RestoreFailed(Exception):
    """A restore that failed after it had begun to unpack. `outcome`: what was put back and what was not."""

    def __init__(self, outcome: dict[str, Any]) -> None:
        super().__init__(f"the restore failed ({outcome['reason']}); {len(outcome['left'])} left")
        self.outcome = outcome


def _sync(path: Path) -> None:
    fd = os.open(path, os.O_RDWR)
    try:
        os.fsync(fd)
    finally:
        os.close(fd)


def _sync_dirs(dirs: set[Path]) -> None:
    """The names inside a folder reach the disk with the folder (POSIX; elsewhere a folder cannot be opened)."""
    for d in dirs:
        with contextlib.suppress(OSError):
            fd = os.open(d, os.O_RDONLY)
            try:
                os.fsync(fd)
            finally:
                os.close(fd)


def _write_json(path: Path, value: Any) -> None:
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_text(json.dumps(value, ensure_ascii=False), encoding="utf-8")
    _sync(tmp)
    os.replace(tmp, path)
    _sync_dirs({path.parent})


def _read_json(path: Path) -> dict[str, Any] | None:
    try:
        v = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None
    return v if isinstance(v, dict) else None


def _files(root: Path) -> list[Path]:
    return [p for p in root.rglob("*") if p.is_symlink() or p.is_file()] if root.is_dir() else []


def _reason(exc: BaseException) -> str:
    return "no_space" if backup_space.is_full(exc) else "denied" if isinstance(exc, (PermissionError, IsADirectoryError, NotADirectoryError, FileExistsError)) else "failed"


def same(path: Path, info: zipfile.ZipInfo) -> bool:
    """The file that is there is the archive's: the same size and checksum. It is then neither written nor counted."""
    try:
        if not path.is_file() or path.stat().st_size != info.file_size:
            return False
        crc = 0
        with open(path, "rb") as f:
            while part := f.read(CHUNK):
                crc = zlib.crc32(part, crc)
        return crc == info.CRC
    except OSError:
        return False


def stores_of(names: set[str]) -> list[str]:
    """The measurement databases the members of an archive are read into."""
    from . import energy_backup as eb
    from . import energy_store, meter_history, water_backup, water_meters

    out = [energy_store.FILE_NAME] if {eb.DB_MEMBER, eb.DAILY_MEMBER, eb.SPLIT_MEMBER} & names else []
    out += [meter_history.FILE_NAME] if meter_history.DB_MEMBER in names else []
    return out + ([water_meters.FILE_NAME] if {water_backup.DB_MEMBER, water_backup.DAILY_MEMBER, water_backup.SPLIT_MEMBER} & names else [])


def _store(settings: Settings, name: str) -> Any:
    from . import energy_store, meter_history, water_meters

    return {energy_store.FILE_NAME: energy_store, meter_history.FILE_NAME: meter_history, water_meters.FILE_NAME: water_meters}[name].store_for(settings)


class Swap:
    """The files and the stores of one restore."""

    def __init__(self, settings: Settings, conn: sqlite3.Connection, archive: str, mode: str, safety: str | None) -> None:
        self.settings, self.data = settings, Path(settings.data_dir)
        self.dir = self.data / WORK / secrets.token_hex(8)
        db = next((r[2] for r in conn.execute("PRAGMA database_list").fetchall() if r[1] == "main"), "")
        self.journal: dict[str, Any] = {"id": self.dir.name, "db": db, "archive": archive, "mode": mode, "safety": safety, "at": now_iso(), "files": [], "stores": []}
        self.staged: list[str] = []
        self.applied = False

    # ---- before anything is touched

    def differing(self, z: zipfile.ZipFile, rels: list[str]) -> set[str]:
        """Which of these files are not already here. Asks for their room first (NoSpace): the old ones stay until the restore is committed."""
        out = {rel for rel in rels if not same(self.data / rel, z.getinfo(f"files/{rel}"))}
        stores = sum(backup_space.size_of(self.data / n) for n in stores_of(set(z.namelist())))
        backup_space.require(self.data, stores + sum(z.getinfo(f"files/{rel}").file_size for rel in out))
        return out

    def stage(self, rel: str, src: BinaryIO) -> None:
        out = self.dir / "new" / rel
        out.parent.mkdir(parents=True, exist_ok=True)
        with open(out, "wb") as dst:
            shutil.copyfileobj(src, dst, CHUNK)
            dst.flush()
            os.fsync(dst.fileno())
        self.staged.append(rel)

    # ---- the change

    def apply(self, conn: sqlite3.Connection) -> None:
        """Every old file gets its second name, then every new one takes the place of the old in one step."""
        self.dir.mkdir(parents=True, exist_ok=True)
        self.journal["files"] = [{"rel": rel, "had": os.path.lexists(self.data / rel)} for rel in self.staged]
        _sync_dirs({p.parent for p in _files(self.dir / "new")})
        _write_json(self.dir / JOURNAL, self.journal)
        self.applied = True
        on_transaction_end(conn, lambda: settle(self.settings))  # False outside a lease: the next start or restore settles it
        kept: set[Path] = {self.dir}
        for f in self.journal["files"]:
            if f["had"]:
                dest, old = self.data / f["rel"], self.dir / "old" / f["rel"]
                if dest.is_dir():
                    raise IsADirectoryError(str(dest))
                old.parent.mkdir(parents=True, exist_ok=True)
                try:
                    os.link(dest, old)
                except OSError:  # a disk without hard links: the file is away for a moment
                    os.replace(dest, old)
                kept.add(old.parent)
        _sync_dirs(kept)
        there: set[Path] = set()
        for f in self.journal["files"]:
            dest = self.data / f["rel"]
            dest.parent.mkdir(parents=True, exist_ok=True)
            os.replace(self.dir / "new" / f["rel"], dest)
            there.add(dest.parent)
        _sync_dirs(there)

    def keep_stores(self, names: set[str]) -> None:
        for name in stores_of(names):
            copy = self.dir / "stores" / name
            copy.parent.mkdir(parents=True, exist_ok=True)
            _store(self.settings, name).copy_to(copy)  # makes an empty one where there was none
            _sync(copy)
            self.journal["stores"].append(name)
        if self.journal["stores"]:
            _sync_dirs({self.dir / "stores"})
            _write_json(self.dir / JOURNAL, self.journal)

    def remove(self, path: Path) -> None:
        """Take a file or a folder away so that it can come back."""
        path = Path(path)
        fresh = {f["rel"] for f in self.journal["files"] if not f["had"]}
        for p in [path] if path.is_symlink() or path.is_file() else _files(path):
            root = self.data if p.is_relative_to(self.data) else self.data.resolve()
            rel = p.relative_to(root)
            old = self.dir / "old" / rel
            if rel.as_posix() in fresh or os.path.lexists(old):
                p.unlink(missing_ok=True)
                continue
            old.parent.mkdir(parents=True, exist_ok=True)
            os.replace(p, old)
        if path.is_dir() and not path.is_symlink():
            shutil.rmtree(path, ignore_errors=True)

    def done(self, conn: sqlite3.Connection) -> None:
        """The last write of the restore's transaction: from here on it is the commit that decides."""
        set_setting(conn, MARK_KEY, json.dumps([self.journal["id"], *_marks(get_setting(conn, MARK_KEY))][:MARKS]))


def _marks(raw: Any) -> list[str]:
    try:
        v = json.loads(raw or "[]")
    except (TypeError, ValueError):
        return []
    return [x for x in v if isinstance(x, str)] if isinstance(v, list) else []


def _committed(journal: dict[str, Any]) -> bool:
    """Whether the restore of this journal is in its database. sqlite3.Error: it cannot be told now."""
    db = Path(str(journal.get("db") or ""))
    if not db.is_file():
        return False
    with contextlib.closing(sqlite3.connect(db, timeout=30)) as conn:
        if conn.execute("SELECT 1 FROM sqlite_master WHERE name = 'settings'").fetchone() is None:
            return False
        row = conn.execute("SELECT value FROM settings WHERE key = ?", (MARK_KEY,)).fetchone()
    return journal["id"] in _marks(row[0] if row else None)


def _undo(settings: Settings, d: Path, journal: dict[str, Any]) -> list[str]:
    """Put back everything of `d`. Returns what could not be; it may be asked again, and goes on from there."""
    data, left = Path(settings.data_dir), []
    touched: set[Path] = set()
    for f in journal.get("files", []):
        dest = data / f["rel"]
        if f["had"] or os.path.lexists(d / "new" / f["rel"]):
            continue  # its old one is in old/, or it was never put in place
        try:
            dest.unlink(missing_ok=True)
            touched.add(dest.parent)
        except OSError as exc:
            log.error("restore undo: %s could not be removed: %s", f["rel"], exc)
            left.append(f["rel"])
    for old in _files(d / "old"):
        rel = old.relative_to(d / "old")
        dest = data / rel
        try:
            dest.parent.mkdir(parents=True, exist_ok=True)
            os.replace(old, dest)
            old.unlink(missing_ok=True)  # two names of one file: the replace leaves both
            touched.add(dest.parent)
        except OSError as exc:
            log.error("restore undo: %s could not be put back: %s", rel.as_posix(), exc)
            left.append(rel.as_posix())
    _sync_dirs({p for p in touched if p.is_dir()})
    for name in journal.get("stores", []):
        copy = d / "stores" / name
        if not copy.is_file():
            continue  # already back
        try:
            store = _store(settings, name)
            with contextlib.closing(sqlite3.connect(copy)) as src, contextlib.closing(sqlite3.connect(data / name, timeout=30)) as dst:
                src.backup(dst)
            if hasattr(store, "forget_ids"):
                store.forget_ids()
            copy.unlink()
        except (OSError, sqlite3.Error) as exc:
            log.error("restore undo: %s could not be put back: %s", name, exc)
            left.append(name)
    return left


def _drop(d: Path) -> None:
    """The journal first: a folder without one is only a folder."""
    (d / JOURNAL).unlink(missing_ok=True)
    shutil.rmtree(d, ignore_errors=True)


def settle(settings: Settings, reason: str = "interrupted") -> dict[str, Any] | None:
    """Finish or undo every restore that has a journal. Returns the outcome of the last one that was undone. Never raises."""
    work = Path(settings.data_dir) / WORK
    told = None
    with _LOCK:
        for d in sorted(p for p in work.iterdir() if p.is_dir()) if work.is_dir() else ():
            try:
                journal = _read_json(d / JOURNAL)
                if journal is None:
                    if (d / JOURNAL).exists():
                        raise ValueError("the journal cannot be read")
                    _drop(d)
                elif _committed(journal):
                    _finish(work, d, journal)
                else:
                    told = _undone(settings, d, journal, reason)
            except Exception:  # noqa: BLE001 - the folder stays, and is looked at again
                log.exception("a restore that was interrupted could not be settled (%s)", d.name)
    return told


def _finish(work: Path, d: Path, journal: dict[str, Any]) -> None:
    (work / OUTCOME).unlink(missing_ok=True)
    _drop(d)
    if journal.get("mode") == "replace":  # what an earlier one could not put back was replaced now
        for other in [p for p in work.iterdir() if p.is_dir()]:
            _drop(other)


def _undone(settings: Settings, d: Path, journal: dict[str, Any], reason: str) -> dict[str, Any]:
    left = _undo(settings, d, journal)
    before = _read_json(d.parent / OUTCOME) or {}
    if before.get("id") == journal["id"]:
        reason = before.get("reason", reason)
    out = {"id": journal["id"], "at": now_iso(), "archive": journal["archive"], "safety": journal["safety"], "reason": reason, "undone": not left, "left": left[:50],
           "left_count": len(left)}
    _write_json(d.parent / OUTCOME, out)
    log.warning("the restore of %s did not finish (%s): %s", journal["archive"], reason, f"{len(left)} not put back" if left else "everything was put back")
    if not left:
        _drop(d)
    return out


def last_outcome(settings: Settings) -> dict[str, Any] | None:
    """The restore that did not finish, for the backups page and the health page: a week when all of it was put back, else until one succeeds."""
    path = Path(settings.data_dir) / WORK / OUTCOME
    out = _read_json(path)
    if out is None or not {"at", "archive", "safety", "reason", "undone", "left", "left_count"} <= out.keys():
        return None
    if out["undone"] and time.time() - path.stat().st_mtime > TOLD_S:
        return None
    return {k: out[k] for k in ("at", "archive", "safety", "reason", "undone", "left", "left_count")}


def record(db: Any, outcome: dict[str, Any]) -> None:
    """The audit row of a restore that a start found cut and put back. Never blocks the start."""
    from ..audit import audit

    try:
        with db.connection(label="restore.undone") as conn:
            audit(conn, actor=None, action="backup.restore.undone", decision="allowed", resource_type="backup", resource_id=outcome["archive"], reason="interrupted",
                  details={k: outcome[k] for k in ("undone", "left_count", "safety")})
    except Exception:  # noqa: BLE001 - the outcome is on the backups page and on the health page as well
        log.exception("the undone restore was not audited")


@contextlib.contextmanager
def swap(settings: Settings, conn: sqlite3.Connection, archive: str, mode: str, safety: str | None = None) -> Iterator[Swap]:
    """One restore. What fails before the first file is unpacked is raised as it is; after that it is `RestoreFailed`, with everything put back
    as far as possible. The rows are the caller's to roll back."""
    settle(settings)
    s = Swap(settings, conn, archive, mode, safety)
    try:
        yield s
    except BaseException as exc:
        if s.applied:
            with _LOCK:
                out = _undone(settings, s.dir, s.journal, _reason(exc))
        else:
            begun = s.dir.exists()
            shutil.rmtree(s.dir, ignore_errors=True)
            if not begun:
                raise
            out = {"reason": _reason(exc), "undone": True, "left": [], "left_count": 0, "archive": archive, "safety": safety, "at": now_iso()}
        if not isinstance(exc, Exception):
            raise
        log.warning("restore failed", exc_info=True)
        raise RestoreFailed(out) from exc
