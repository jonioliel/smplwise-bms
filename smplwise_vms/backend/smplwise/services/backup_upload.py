"""BACKUP-UPLOAD-PARTS-2820: a backup file uploaded in parts, so that an archive of any size returns to a new computer (docs/changes/BACKUP-UPLOAD-PARTS-2850.md).

An upload is a folder `backup_uploads/<id>/` in the data directory: `meta.json` (who started it, the announced size, the name) and `archive.part`.
What was received is the size of the part file and nothing else, so it is right after a restart too. A part is written whole or cut back; `finish`
reads the whole file once (every member against its checksum: a restore writes files before it could notice), moves it into the backups folder, and
is safe to repeat. The reading takes minutes for a large file, so it is outside the lock: the upload is marked in memory meanwhile (a new process
has no marks), and nobody else changes or removes it. Whatever did not move for TTL_S is gone."""
from __future__ import annotations

import datetime as dt
import json
import os
import re
import secrets
import shutil
import sqlite3
import threading
import time
import zipfile
from pathlib import Path
from typing import Any

from ..config import Settings
from ..test_reset import register_reset
from . import backup as backup_svc
from . import backup_space

FOLDER = "backup_uploads"
MAX_BYTES = 64 * 1024 * 1024 * 1024
CHUNK_BYTES = 8 * 1024 * 1024
TTL_S = 24 * 3600
UNPACKED_MAX_BYTES = MAX_BYTES  # all the members together: what a small file may unpack to is the sender's to say
ID_RE = re.compile(r"[0-9a-f]{32}")
_LOCK = threading.Lock()  # one writer at a time: two requests for one upload never write over each other. Held for moments only
_CHECKING: set[str] = set()  # the folders whose file is being read by `finish`
register_reset(__name__, ("_CHECKING",), _CHECKING.clear)  # tests/test_singletons_registered.py


class Unknown(Exception):
    """No such upload of this person."""


class Checking(Exception):
    """Its file is being read now; `state` tells when that is over."""


class TooLarge(ValueError):
    def __init__(self, size: int | None, limit: int) -> None:
        super().__init__("backup file too large")
        self.size, self.limit = size, limit


class Offset(Exception):
    def __init__(self, received: int) -> None:
        super().__init__("the part does not start where the last one ended")
        self.received = received


class Incomplete(Exception):
    def __init__(self, received: int, size: int) -> None:
        super().__init__("the upload is not complete")
        self.received, self.size = received, size


def _root(settings: Settings) -> Path:
    return Path(settings.data_dir) / FOLDER


def _part(d: Path) -> Path:
    return d / "archive.part"


def _meta(d: Path) -> dict[str, Any] | None:
    try:
        m = json.loads((d / "meta.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None
    if not isinstance(m, dict) or not isinstance(m.get("bytes"), int):
        return None
    if m.get("backup") and _part(d).exists():
        m["backup"] = None  # the name was written down and the file was not moved: `finish` did not get to its end
    return m


def _write_meta(d: Path, m: dict[str, Any]) -> None:
    tmp = d / "meta.tmp"
    tmp.write_text(json.dumps(m, ensure_ascii=False), encoding="utf-8")
    tmp.replace(d / "meta.json")


def _stale(d: Path, now: float) -> bool:
    times = []
    for p in (d / "meta.json", _part(d)):
        try:
            times.append(p.stat().st_mtime)
        except OSError:
            continue
    return now - max(times, default=0.0) > TTL_S


def _open(settings: Settings, upload_id: str, user_id: str) -> tuple[Path, dict[str, Any]]:
    d = _root(settings) / upload_id
    m = _meta(d) if ID_RE.fullmatch(upload_id) else None
    if m is None or m.get("user_id") != user_id or (str(d) not in _CHECKING and _stale(d, time.time())):
        raise Unknown()
    return d, m


def _change(settings: Settings, upload_id: str, user_id: str) -> tuple[Path, dict[str, Any]]:
    d, m = _open(settings, upload_id, user_id)
    if str(d) in _CHECKING:
        raise Checking()
    return d, m


def _state(d: Path, m: dict[str, Any]) -> dict[str, Any]:
    done = m.get("backup")
    return {"id": d.name, "name": m["name"], "bytes": m["bytes"], "received": m["bytes"] if done else backup_space.size_of(_part(d)), "chunk_bytes": CHUNK_BYTES,
            "checking": str(d) in _CHECKING, "backup": done}


def _promised(root: Path) -> int:
    """What the uploads under way still have to write: two of them together must fit as well."""
    return sum(max(0, m["bytes"] - backup_space.size_of(_part(d))) for d in root.iterdir() if (m := _meta(d)) is not None and not m.get("backup"))


def _check_whole(path: Path) -> None:
    """ValueError for anything the reading stumbles on: such a file is worth nothing, and is sent again."""
    try:
        backup_svc.check_upload(path)
        with zipfile.ZipFile(path) as z:
            if sum(i.file_size for i in z.infolist()) > UNPACKED_MAX_BYTES:
                raise ValueError("the archive unpacks to more than a backup may hold")
            bad = z.testzip()
        with open(path, "r+b") as f:  # on the disk, not in its cache: the folder of the backups gets a name for it next
            os.fsync(f.fileno())
    except ValueError:
        raise
    except Exception as exc:  # noqa: BLE001
        raise ValueError(f"the archive is damaged ({type(exc).__name__})") from None
    if bad:
        raise ValueError("a member of the archive is damaged")


def purge(settings: Settings) -> int:
    """Remove the uploads that did not move for TTL_S. Returns how many."""
    n = 0
    with _LOCK:
        for d in _root(settings).iterdir() if _root(settings).is_dir() else ():
            if d.is_dir() and str(d) not in _CHECKING and _stale(d, time.time()):
                shutil.rmtree(d, ignore_errors=True)
                n += 1
    return n


def start(settings: Settings, user_id: str, size: int, name: str) -> dict[str, Any]:
    if size > MAX_BYTES:
        raise TooLarge(size, MAX_BYTES)
    purge(settings)
    with _LOCK:
        root = _root(settings)
        root.mkdir(parents=True, exist_ok=True)
        for old in root.iterdir():
            m = _meta(old)
            if m is not None and m.get("user_id") == user_id and not m.get("backup") and str(old) not in _CHECKING:
                shutil.rmtree(old, ignore_errors=True)
        backup_space.require(root, size + _promised(root))
        d = root / secrets.token_hex(16)
        d.mkdir()
        _part(d).touch()
        m = {"user_id": user_id, "bytes": size, "name": name, "backup": None}
        _write_meta(d, m)
        return _state(d, m)


def state(settings: Settings, user_id: str, upload_id: str) -> dict[str, Any]:
    return _state(*_open(settings, upload_id, user_id))


def add(settings: Settings, user_id: str, upload_id: str, offset: int, data: bytes) -> dict[str, Any]:
    with _LOCK:
        d, m = _change(settings, upload_id, user_id)
        now = _state(d, m)
        if m.get("backup") or offset != now["received"]:
            raise Offset(now["received"])
        if offset + len(data) > m["bytes"]:
            raise TooLarge(offset + len(data), m["bytes"])
        backup_space.require(d, m["bytes"] - offset)  # the disk may have filled since the start
        with open(_part(d), "r+b") as f:
            f.seek(offset)
            try:
                f.write(data)
                f.flush()
            except BaseException:
                f.truncate(offset)
                raise
        return _state(d, m)


def finish(settings: Settings, user_id: str, upload_id: str) -> tuple[dict[str, Any], bool]:
    """The backup of the list, and whether this call made it (the answer may be lost and asked for again). ValueError: it is no backup, and gone."""
    with _LOCK:
        d, m = _change(settings, upload_id, user_id)
        if m.get("backup"):
            p = backup_svc.backups_dir(settings) / m["backup"]
            if not p.is_file():
                raise Unknown()
            return backup_svc.entry(p), False
        got = backup_space.size_of(_part(d))
        if got != m["bytes"]:
            raise Incomplete(got, m["bytes"])
        _CHECKING.add(str(d))
    try:
        try:
            _check_whole(_part(d))
        except ValueError:
            shutil.rmtree(d, ignore_errors=True)
            raise
        stamp = dt.datetime.now(dt.timezone.utc).strftime("%Y%m%d-%H%M%S")
        with _LOCK, backup_svc._named(settings, "upload", stamp, 0, 0) as out:  # a name no other archive takes meanwhile; the file is on the disk already
            _write_meta(d, {**m, "backup": out.name})  # before the move (`_meta`): a stop between the two loses neither the file nor its name
            _part(d).replace(out)
        return backup_svc.entry(out), True
    finally:
        with _LOCK:
            _CHECKING.discard(str(d))


def recorded(conn: sqlite3.Connection, name: str) -> bool:
    """Whether the audit log has the upload of this backup: `finish` may have ended before the record was written."""
    return conn.execute("SELECT 1 FROM audit_log WHERE resource_type = 'backup' AND resource_id = ? AND action = 'backup.upload' LIMIT 1", (name,)).fetchone() is not None


def cancel(settings: Settings, user_id: str, upload_id: str) -> None:
    with _LOCK:
        shutil.rmtree(_change(settings, upload_id, user_id)[0], ignore_errors=True)
