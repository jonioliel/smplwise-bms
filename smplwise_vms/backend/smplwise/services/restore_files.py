"""RESTORE-SAFE-2820: what a restore changes outside its database transaction - stored files and the measurement databases - changes with that
transaction or not at all (docs/changes/RESTORE-SAFE-2820.md).

A restore works in `restore_work/<id>/` of the data directory:
  new/      every file of the archive that differs, whole and synced, before the first one is touched
  old/      what stood there: a second name (hard link) of a file that is replaced, and what the restore removes
  stores/   a copy of each measurement database, taken before the archive is read into it
  journal.json   what is being changed; without it nothing was
The restore's last row names its id (`MARK_KEY`), so whoever finds a journal - the end of the transaction, the next start after a cut, the next
restore - asks the database: the id is there, so everything stays and the folder goes; it is not, so everything is put back. What could not be put
back keeps its folder, and the journal then lists that alone, with what stood in its place at that moment. A later try touches a file only while that
is still there: a newer restore, an upload or a deletion since then is not undone. A measurement database is put back in the first try or never by
itself, because it goes on receiving readings; its copy stays. `last_outcome` says so until a restore succeeds."""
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
TRIED = "tried.json"  # the journal of a restore that was tried, when the disk had no room to write down what is left: nothing of it is touched again by itself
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


def _up(folder: Path, root: Path) -> set[Path]:
    """The folder and those above it up to `root`: any of them may be new."""
    return {folder, *(p for p in folder.parents if p == root or root in p.parents)}


def _identity(path: Path) -> list[int] | str | None:
    """Which file stands there: a rename and a second name keep it. None: none; "?": it cannot be told."""
    try:
        st = os.lstat(path)
    except FileNotFoundError:
        return None
    except OSError:
        return "?"
    return [st.st_ino, st.st_size, st.st_mtime_ns]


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
        self.journal: dict[str, Any] = {"id": self.dir.name, "db": db, "archive": archive, "mode": mode, "safety": safety, "at": now_iso(), "n": time.time_ns(),
                                        "files": [], "stores": []}
        self.staged: list[str] = []
        self.applied = False
        self._watch: dict[str, tuple[sqlite3.Connection, int]] = {}

    # ---- before anything is touched

    def differing(self, z: zipfile.ZipFile, rels: list[str]) -> set[str]:
        """Which of these files are not already here. Asks for their room first (NoSpace): the old ones stay until the restore is
        committed, and a measurement database is copied and may have to be written whole once more. A file that an earlier restore still
        wants to put back is written again even when it is the same: from now on it is this restore's, and the earlier one leaves it alone."""
        wanted = _wanted(self.data / WORK)
        out = {rel for rel in rels if rel in wanted or not same(self.data / rel, z.getinfo(f"files/{rel}"))}
        stores = sum(backup_space.size_of(self.data / n) for n in stores_of(set(z.namelist())))
        backup_space.require(self.data, 2 * stores + sum(z.getinfo(f"files/{rel}").file_size for rel in out))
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
        _sync_dirs({x for p in _files(self.dir / "new") for x in _up(p.parent, self.data)})
        _write_json(self.dir / JOURNAL, self.journal)
        self.applied = True
        on_transaction_end(conn, lambda: settle(self.settings))  # False outside a lease: the next start or restore settles it
        kept: set[Path] = set()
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
                kept |= _up(old.parent, self.dir)
        _sync_dirs(kept)
        there: set[Path] = set()
        for f in self.journal["files"]:
            dest = self.data / f["rel"]
            dest.parent.mkdir(parents=True, exist_ok=True)
            os.replace(self.dir / "new" / f["rel"], dest)
            there |= _up(dest.parent, self.data)
        _sync_dirs(there)

    def keep_stores(self, names: set[str]) -> None:
        for name in stores_of(names):
            copy = self.dir / "stores" / name
            copy.parent.mkdir(parents=True, exist_ok=True)
            _store(self.settings, name).copy_to(copy)  # makes an empty one where there was none
            _sync(copy)
            self.journal["stores"].append(name)
            c = sqlite3.connect(self.data / name, timeout=30)
            self._watch[name] = (c, c.execute("PRAGMA data_version").fetchone()[0])
        if self.journal["stores"]:
            _sync_dirs({self.dir / "stores"})
            _write_json(self.dir / JOURNAL, self.journal)

    def unchanged(self) -> set[str]:
        """The measurement databases nobody wrote to since they were copied: reading the archive into them failed, or was not reached."""
        out = set()
        for name, (c, version) in self._watch.items():
            with contextlib.suppress(sqlite3.Error):
                if c.execute("PRAGMA data_version").fetchone()[0] == version:
                    out.add(name)
        return out

    def close(self) -> None:
        for c, _version in self._watch.values():
            c.close()
        self._watch.clear()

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


def _put_back(data: Path, d: Path, rel: str, remove: bool) -> None:
    dest, old = data / rel, d / "old" / rel
    if remove:
        dest.unlink(missing_ok=True)
        return
    dest.parent.mkdir(parents=True, exist_ok=True)
    os.replace(old, dest)
    old.unlink(missing_ok=True)  # two names of one file: the replace leaves both


def _wanted(work: Path) -> set[str]:
    """The files that restores which did not finish still want to put back."""
    journals = [_read_json(d / JOURNAL) for d in work.iterdir() if d.is_dir()] if work.is_dir() else []
    return {f["rel"] for j in journals if j is not None and "left" in j for f in j["left"]["files"]}


def _undo(settings: Settings, d: Path, journal: dict[str, Any], unchanged: set[str] | frozenset[str] = frozenset()) -> dict[str, list[Any]]:
    """Put back everything of `d`. Returns what could not be: {"files": [{"rel", "was"}], "stores": [name]}. The first try may be cut and begin
    again. A later one goes over what the journal says is left, and leaves alone a file that is not the one that stood there then (`was`).
    A file that the restore added is removed in the first try only: later somebody may use it as it is, and one too many harms nobody."""
    data, before = Path(settings.data_dir), journal.get("left")
    if before is None:
        # without an old one and not in new/: the restore put it there
        todo = [{"rel": f["rel"], "remove": True} for f in journal.get("files", []) if not f["had"] and not os.path.lexists(d / "new" / f["rel"])]
        todo += [{"rel": p.relative_to(d / "old").as_posix(), "remove": False} for p in _files(d / "old")]
    else:
        todo = [{**f, "remove": False} for f in before["files"]]
    files: list[dict[str, Any]] = []
    touched: set[Path] = set()
    for f in todo:
        rel, dest = f["rel"], data / f["rel"]
        if before is not None:
            if f["was"] == "?" or (now := _identity(dest)) == "?":
                files.append({"rel": rel, "was": f["was"]})
                continue
            if now != f["was"]:
                log.warning("restore undo: %s was changed since, and stays as it is now", rel)
                with contextlib.suppress(OSError):
                    (d / "old" / rel).unlink(missing_ok=True)
                continue
        try:
            _put_back(data, d, rel, f["remove"])
            touched |= _up(dest.parent, data)
        except OSError as exc:
            log.error("restore undo: %s could not be %s: %s", rel, "removed" if f["remove"] else "put back", exc)
            if not f["remove"]:
                files.append({"rel": rel, "was": _identity(dest)})
    _sync_dirs({p for p in touched if p.is_dir()})
    return {"files": files, "stores": list(before["stores"]) if before is not None else _undo_stores(settings, d, journal, unchanged)}


def _undo_stores(settings: Settings, d: Path, journal: dict[str, Any], unchanged: set[str] | frozenset[str]) -> list[str]:
    left = []
    for name in journal.get("stores", []):
        copy = d / "stores" / name
        if name in unchanged or not copy.is_file():
            continue
        try:
            store = _store(settings, name)
            with contextlib.closing(sqlite3.connect(copy)) as src, contextlib.closing(sqlite3.connect(Path(settings.data_dir) / name, timeout=30)) as dst:
                src.backup(dst)
            store.forget_ids()
        except (OSError, sqlite3.Error) as exc:
            log.error("restore undo: %s could not be put back: %s", name, exc)
            left.append(name)
    return left


def _drop(d: Path) -> None:
    """The journal first: a folder without one is only a folder."""
    for name in (JOURNAL, TRIED):
        (d / name).unlink(missing_ok=True)
    shutil.rmtree(d, ignore_errors=True)


def settle(settings: Settings, reason: str = "interrupted") -> dict[str, Any] | None:
    """Finish or undo every restore that has a journal: those that were committed first, then the others from the newest back, so none undoes what came
    after it. Returns the outcome of the last one in which something changed now. Never raises."""
    work = Path(settings.data_dir) / WORK
    told, open_, finished = None, [], False
    with _LOCK:
        for d in sorted(p for p in work.iterdir() if p.is_dir()) if work.is_dir() else ():
            try:
                journal = _read_json(d / JOURNAL)
                if journal is not None:
                    open_.append((not _committed(journal), -int(journal.get("n") or 0), d.name, d, journal))
                elif (d / JOURNAL).exists():
                    raise ValueError("the journal cannot be read")
                elif not (d / TRIED).exists():
                    _drop(d)
            except Exception:  # noqa: BLE001 - the folder stays, and is looked at again
                log.exception("a restore that was interrupted could not be settled (%s)", d.name)
        for undo, _n, _name, d, journal in sorted(open_, key=lambda x: x[:3]):
            try:
                if not d.is_dir():
                    continue  # it went with a newer one that succeeded
                if not undo:
                    _finish(work, d, journal)
                    finished = True
                elif "left" not in journal or journal["left"]["files"]:
                    out = _undone(settings, d, journal, reason)
                    if "left" not in journal or out["left_count"] < len(journal["left"]["files"]) + len(journal["left"]["stores"]):
                        told = out
            except Exception:  # noqa: BLE001
                log.exception("a restore that was interrupted could not be settled (%s)", d.name)
        if finished:
            with contextlib.suppress(OSError):
                (work / OUTCOME).unlink(missing_ok=True)  # an older one that ended here is no news after a restore that succeeded
    return told


def _finish(work: Path, d: Path, journal: dict[str, Any]) -> None:
    (work / OUTCOME).unlink(missing_ok=True)
    _drop(d)
    if journal.get("mode") == "replace":  # what an earlier one could not put back was replaced now
        for other in [p for p in work.iterdir() if p.is_dir()]:
            _drop(other)


def _undone(settings: Settings, d: Path, journal: dict[str, Any], reason: str, unchanged: set[str] | frozenset[str] = frozenset()) -> dict[str, Any]:
    """Undo, and write down how it ended. A disk that is still full keeps nothing from the caller: the outcome is returned in any case."""
    left = _undo(settings, d, journal, unchanged)
    journal = {**journal, "reason": journal.get("reason", reason)}
    names = [f["rel"] for f in left["files"]] + left["stores"]
    out = _outcome(journal, names, retry=bool(left["files"]))
    log.warning("the restore of %s did not finish (%s): %s", journal["archive"], journal["reason"], f"{len(names)} not put back" if names else "everything was put back")
    if names:
        try:
            _write_json(d / JOURNAL, {**journal, "left": left})
        except OSError:
            log.exception("what the restore could not put back was not written down; it is kept and not tried again")
            out["retry"] = False
            with contextlib.suppress(OSError):
                os.replace(d / JOURNAL, d / TRIED)
        return out
    try:
        _write_json(d.parent / OUTCOME, {k: v for k, v in out.items() if k != "retry"})
    except OSError:
        log.exception("the outcome of the restore was not written")
    _drop(d)
    return out


def _outcome(journal: dict[str, Any], left: list[str], *, retry: bool) -> dict[str, Any]:
    return {"at": now_iso(), "archive": journal["archive"], "safety": journal["safety"], "reason": journal["reason"], "undone": not left, "left": left[:50],
            "left_count": len(left), "retry": retry}


def _stuck(work: Path) -> dict[str, Any] | None:
    """All that is still not put back, of every restore, under the newest of them. Read from the folders themselves."""
    found, left, retry = [], [], False
    for d in (p for p in work.iterdir() if p.is_dir()) if work.is_dir() else ():
        journal, tried = _read_json(d / JOURNAL), _read_json(d / TRIED)
        if journal is not None and "left" in journal:
            names = [f["rel"] for f in journal["left"]["files"]] + journal["left"]["stores"]
            retry = retry or bool(journal["left"]["files"])
        elif tried is not None:
            names = [p.relative_to(d / sub).as_posix() for sub in ("old", "stores") for p in _files(d / sub)]
        else:
            continue  # a restore that runs now
        found.append({"reason": "failed", **(journal or tried or {})})
        left += names
    if not found:
        return None
    newest = max(found, key=lambda j: int(j.get("n") or 0))
    return {**_outcome(newest, sorted(set(left)), retry=retry), "at": newest["at"], "undone": False}


def last_outcome(settings: Settings) -> dict[str, Any] | None:
    """The restore that did not finish, for the backups page and the health page: until a restore succeeds while something is not back, else a week."""
    work = Path(settings.data_dir) / WORK
    try:
        stuck = _stuck(work)
    except OSError:
        stuck = None
    if stuck is not None:
        return stuck
    out = _read_json(work / OUTCOME)
    if out is None or not {"at", "archive", "safety", "reason", "undone", "left", "left_count"} <= out.keys():
        return None
    if time.time() - (work / OUTCOME).stat().st_mtime > TOLD_S:
        return None
    return {**{k: out[k] for k in ("at", "archive", "safety", "reason", "undone", "left", "left_count")}, "retry": False}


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
                out = _undone(settings, s.dir, s.journal, _reason(exc), s.unchanged())
        else:
            begun = s.dir.exists()
            shutil.rmtree(s.dir, ignore_errors=True)
            if not begun:
                raise
            out = {"reason": _reason(exc), "undone": True, "left": [], "left_count": 0, "retry": False, "archive": archive, "safety": safety, "at": now_iso()}
        if not isinstance(exc, Exception):
            raise
        log.warning("restore failed", exc_info=True)
        raise RestoreFailed(out) from exc
    finally:
        s.close()
