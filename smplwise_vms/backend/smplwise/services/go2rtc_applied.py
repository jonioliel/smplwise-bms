"""NMC-VIDEO-2632: the source each of OUR go2rtc streams was last written with, kept across restarts.

go2rtc 1.9.15 and later show a stream's source without its user and password, so "is this stream already right?" can only be answered
for the visible part of the source (services/go2rtc.compare_source). The hidden part used to be vouched for by an in-process memory of
what this process wrote (`go2rtc._SOURCE_DIGEST`); every restart of the add-on emptied it, and the next live open or stream sync
deleted and re-created each stream once more - which cuts off everyone watching that camera at that moment (NMC 12.12: 93 rewrites in
a day). This module keeps that memory in a file, so a stream whose source did not change is never written again.

What is kept, per stream name (only names in the `smplwise_` namespace: go2rtc.py never hands another name here): a keyed digest of
`name` + source and the time it was written. Never the source, never an address or a credential. The digest is HMAC-SHA256 with a
random 32-byte key in its own file `<data>/keys/go2rtc_applied.key` (mode 0600, created on the first write; `keys/` never enters an
Arx backup, services/backup._rel), so the digests in the state file cannot be tried against guessed passwords without that key.
Honest limit: the key lives beside the state file, like the connection key beside the database (services/connection_store.py) - a
reader of the whole data folder holds both.

The state file is `<data>/go2rtc/applied_sources.json` (mode 0600, replaced atomically). It is not a project table and no row
references it, so an Arx backup never carries it; a restored installation writes each stream once, as a fresh one does. A file that
cannot be read or written leaves the memory working for this process (one log line per failure kind), exactly as before this row.

Not attached (unit tests, scripts): memory only, with a key made for this process."""
from __future__ import annotations

import datetime as dt
import hashlib
import hmac
import json
import logging
import secrets
import threading
from pathlib import Path
from typing import Any

from ..test_reset import register_reset
from . import secret_files

log = logging.getLogger("smplwise.go2rtc")

KEY_NAME = "go2rtc_applied.key"
STATE_DIR = "go2rtc"
STATE_NAME = "applied_sources.json"
FORMAT = 1
MAX_STREAMS = 4096  # names kept at most (the oldest go first); an installation has a few hundred at most
DIGEST_LEN = 64  # hex characters of HMAC-SHA256

_LOCK = threading.RLock()
_KEY_LOCK = threading.Lock()
_DIGESTS: dict[str, str] = {}  # name -> keyed digest of the source last written (memory side of the state file)
_AT: dict[str, str] = {}  # name -> when it was written (UTC ISO)
_HOME: list[Path] = []  # the data folder this process keeps the state in (attach); empty = memory only
_KEY: list[bytes] = []  # the key of the digests (from the key file, or made for this process)
_LOGGED: set[str] = set()  # failure kinds already logged (one line each)


def _now_iso() -> str:
    return dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def _key_path(home: Path) -> Path:
    return home / "keys" / KEY_NAME


def _state_path(home: Path) -> Path:
    return home / STATE_DIR / STATE_NAME


def _log_once(kind: str, msg: str, *args: Any) -> None:
    if kind in _LOGGED:
        return
    _LOGGED.add(kind)
    log.warning(msg, *args)


def _damaged() -> Exception:
    return ValueError("the go2rtc applied-source key file is damaged")


def _key(create: bool) -> bytes | None:
    """The digest key: the key file's (created when `create`), or one made for this process when nothing is attached or the file cannot
    be used. None only when the file does not exist yet and `create` is False (then nothing written was ever kept)."""
    if _KEY:
        return _KEY[0]
    if not _HOME:
        _KEY.append(secrets.token_bytes(32))
        return _KEY[0]
    try:
        raw = secret_files.load_or_create_key(_key_path(_HOME[0]), _KEY_LOCK, 32, create=create, damaged=_damaged)
    except (OSError, ValueError) as exc:
        _log_once("key", "go2rtc applied sources: the key file cannot be used (%s); kept in memory for this process only", type(exc).__name__)
        _HOME.clear()  # memory only from here on: digests made with a process key must never be written beside the file's
        _KEY.append(secrets.token_bytes(32))
        return _KEY[0]
    if raw is None:
        return None
    _KEY.append(raw)
    return raw


def digest(name: str, src: str) -> str | None:
    """The keyed digest of `name` + `src`; None when no key exists yet (so nothing recorded can match)."""
    with _LOCK:
        key = _key(create=False)
    if key is None:
        return None
    return hmac.new(key, f"{name}\n{src}".encode("utf-8"), hashlib.sha256).hexdigest()


def recorded(name: str) -> str | None:
    """The digest of the source `name` was last written with (by this process or an earlier one), None when unknown."""
    with _LOCK:
        return _DIGESTS.get(name)


def matches(name: str, src: str) -> bool | None:
    """True / False: `src` is / is not the source `name` was last written with; None: nothing is recorded for `name`."""
    with _LOCK:
        held = _DIGESTS.get(name)
        if held is None:
            return None
        return hmac.compare_digest(held, digest(name, src) or "")


def record(name: str, src: str) -> None:
    """`name` now holds `src` in go2rtc (written by this process, or shown whole by go2rtc). Kept in memory and, when attached, in the
    state file - written only when the record changed."""
    with _LOCK:
        key = _key(create=True)
        assert key is not None
        d = hmac.new(key, f"{name}\n{src}".encode("utf-8"), hashlib.sha256).hexdigest()
        if _DIGESTS.get(name) == d:
            return
        _DIGESTS.pop(name, None)  # re-inserted last: the oldest record is the first in the dict (MAX_STREAMS)
        _DIGESTS[name] = d
        _AT[name] = _now_iso()
        while len(_DIGESTS) > MAX_STREAMS:
            old = next(iter(_DIGESTS))
            _DIGESTS.pop(old, None)
            _AT.pop(old, None)
        _save()


def forget(name: str) -> None:
    """`name` was deleted from go2rtc (or a write of it failed): nothing is vouched for any more."""
    with _LOCK:
        if _DIGESTS.pop(name, None) is None:
            return
        _AT.pop(name, None)
        _save()


def view() -> dict[str, Any]:
    """Counts only, for diagnostics: how many streams have a recorded source and whether the record is kept in a file."""
    with _LOCK:
        return {"streams": len(_DIGESTS), "durable": bool(_HOME)}


def _save() -> None:
    if not _HOME:
        return
    body = {"format": FORMAT, "streams": {n: {"digest": d, "at": _AT.get(n)} for n, d in _DIGESTS.items()}}
    try:
        secret_files.write_private(_state_path(_HOME[0]), json.dumps(body, ensure_ascii=True, sort_keys=False).encode("ascii"))
    except OSError as exc:
        _log_once("write", "go2rtc applied sources: the state file cannot be written (%s); kept in memory for this process", type(exc).__name__)


def _load(home: Path) -> dict[str, tuple[str, str | None]]:
    p = _state_path(home)
    try:
        raw = p.read_text(encoding="ascii")
    except FileNotFoundError:
        return {}
    except (OSError, UnicodeDecodeError) as exc:
        _log_once("read", "go2rtc applied sources: the state file cannot be read (%s); every stream is checked as after a fresh start", type(exc).__name__)
        return {}
    try:
        data = json.loads(raw)
    except ValueError:
        _log_once("read", "go2rtc applied sources: the state file is not valid; every stream is checked as after a fresh start")
        return {}
    streams = data.get("streams") if isinstance(data, dict) and data.get("format") == FORMAT else None
    out: dict[str, tuple[str, str | None]] = {}
    for name, entry in (streams.items() if isinstance(streams, dict) else []):
        d = entry.get("digest") if isinstance(entry, dict) else None
        if isinstance(name, str) and name.startswith("smplwise_") and isinstance(d, str) and len(d) == DIGEST_LEN:
            at = entry.get("at")
            out[name] = (d, at if isinstance(at, str) else None)
    return out


def attach(data_dir: Path | str) -> None:
    """Called once per app (main.create_app): keep the record in `data_dir` and load what an earlier process wrote. Records made before
    (memory, a process key) are dropped - their key is not the file's."""
    home = Path(data_dir)
    with _LOCK:
        _HOME[:] = [home]
        _KEY.clear()
        _DIGESTS.clear()
        _AT.clear()
        loaded = _load(home)
        if loaded and _key(create=False) is None:
            loaded = {}  # digests without their key cannot match anything: start empty (the next write makes a new key)
        for name, (d, at) in list(loaded.items())[-MAX_STREAMS:]:
            _DIGESTS[name] = d
            _AT[name] = at or ""


def _reset_for_tests() -> None:
    """Test seam: memory only again, nothing recorded (smplwise.test_reset; product code never calls it)."""
    with _LOCK:
        _DIGESTS.clear()
        _AT.clear()
        _HOME.clear()
        _KEY.clear()
        _LOGGED.clear()


register_reset(__name__, ("_DIGESTS", "_AT", "_HOME", "_KEY", "_LOGGED"), _reset_for_tests)  # CR-SINGLETON-RESETS-2460
