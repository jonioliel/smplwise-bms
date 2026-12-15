"""EVIDENCE-LINK-2680 (docs/changes/EVIDENCE-LINK-2680.md): an investigation file handed to somebody outside by a temporary, protected link.

    table      evidence_links / _files / _transfers / _events (migration 0240); the package is one ZIP on disk (services/evidence_package.py)
    link       `<public base>/<prefix>/#e.<token>`: links.derive_token under the module key with its own domain `evi`; the token rides in the
               fragment and in the X-Ticket-Token header, only sha256(token) is stored
    code       8 digits, shown to the sender once, stored as an HMAC under the module key. WRONG_MAX wrong codes in total and the code is dead
               (no timer). It works ONCE: the device that enters it gets a session value (256 random bits, only its sha256 is stored) in
               X-Ticket-Session; a new code ends that session
    live       the switch is on, the link has not ended and not expired, its key is known, its case exists and its creator is an active user who
               still holds `cases.share` - read from the database by EVERY request, so a withdrawal holds from the next request on
    download   `start_transfer` counts one download of a file (compare-and-set) and gives a transfer; every part of at most PART_BYTES spends the
               transfer's byte budget and checks the link again before a byte leaves
    end        withdrawn by a person / expired / the case deleted / the creator may no longer share / the module key replaced / the switch turned off.
               Never undone. The package file goes right away, the log stays until `audit.retention_days`

Off by default (`evidence_links.enabled`). Nothing here logs, audits or returns a token, a code or a session value, except the one answer that
gives them to the person they are for; a network address and a full User-Agent are never stored."""
from __future__ import annotations

import datetime as dt
import hashlib
import hmac
import json
import logging
import secrets
import sqlite3
import threading
import time
import unicodedata
from pathlib import Path
from typing import Any, Mapping

from ..audit import audit
from ..config import Settings
from ..db import Database, get_setting, set_setting, unlocked
from ..rbac import INSTALLATION, Evaluator
from . import evidence_package as pkg
from .notify_visibility import principal_of
from .shift_handover import _BREAKS, _DROP  # what is not text (controls, bidi controls, invisible format characters)
from .tickets import handler_links, links
from .timeutil import iso_utc, parse_utc

log = logging.getLogger("smplwise.evidence_links")
UTC = dt.timezone.utc
SWITCH = "evidence_links.enabled"
SETTING_KEY = "evidence_links.settings"
PERMISSION = "cases.share"
ALL_CAMERAS = "*"
TOKEN_DOMAIN = "evi"
URL_MARK = "e."  # `#e.<token>`; '.' is not a base64url character, so it is never a service-request token
HOURS_CHOICES = (24, 72, 168)
HOURS_CEILING = 168
DOWNLOADS_RANGE = (1, 20)
MAX_MB_RANGE = (50, 1000)  # 1000: the bundle verifier refuses an archive that expands to more than 1 GiB
DEFAULTS: dict[str, int] = {"hours": 72, "downloads": 5, "max_mb": 500}
WRONG_MAX = 5
CODE_LEN = 8
PART_BYTES = 4 * 1024 * 1024
TRANSFER_HOURS = 6
LIVE_MAX = 30  # links open at the same time on one installation
FILES_MAX = 200
NAME_MAX = 80
# What needs no code - a page opened, a refusal after the code was used or blocked - has a budget per link and per kind (one kind never
# crowds out the other); every other row is always written: each is bounded by the code rule, the download counters or the transfers.
KNOCKS = ("opened", "refused")
KNOCKS_MAX = 100
KNOCKS_SHOWN = 40  # the sender's view: every other row, and the newest of these
DEDUPE = dt.timedelta(hours=1)  # the same device opening the page / knocking again: one row an hour
ENDED_REASONS = ("manual", "expired", "case_deleted", "user_inactive", "rights_changed", "module_key", "switched_off")
_SWEEP_EVERY_S = 60.0
_ORPHAN_AGE_S = 6 * 3600.0
MB = 1024 * 1024
BUILD_LOCK = threading.Lock()  # one package at a time: building reads and writes up to max_mb


def now_utc() -> dt.datetime:
    """The clock of the signed-in routes (tests replace it); the public routes get the listener's own."""
    return dt.datetime.now(UTC)


# ---------------------------------------------------------------- settings

def switch_on(conn: sqlite3.Connection) -> bool:
    """On only when the row says exactly "true"; missing, unreadable or anything else is off."""
    try:
        return get_setting(conn, SWITCH, "false") == "true"
    except sqlite3.Error:
        return False


def _int(value: Any, low: int, high: int, default: int) -> int:
    return value if isinstance(value, int) and not isinstance(value, bool) and low <= value <= high else default


def load(conn: sqlite3.Connection) -> dict[str, Any]:
    """The settings; a stored value out of range reads as its default."""
    try:
        raw = json.loads(get_setting(conn, SETTING_KEY, "{}") or "{}")
    except (ValueError, sqlite3.Error):
        raw = {}
    raw = raw if isinstance(raw, dict) else {}
    return {"enabled": switch_on(conn), "hours": raw.get("hours") if raw.get("hours") in HOURS_CHOICES else DEFAULTS["hours"],
            "downloads": _int(raw.get("downloads"), *DOWNLOADS_RANGE, DEFAULTS["downloads"]), "max_mb": _int(raw.get("max_mb"), *MAX_MB_RANGE, DEFAULTS["max_mb"])}


def save(conn: sqlite3.Connection, changes: Mapping[str, Any]) -> dict[str, Any]:
    cur = load(conn)
    if "enabled" in changes:
        set_setting(conn, SWITCH, "true" if changes["enabled"] else "false")
    set_setting(conn, SETTING_KEY, json.dumps({k: changes.get(k, cur[k]) for k in DEFAULTS}, sort_keys=True))
    return load(conn)


def ranges() -> dict[str, Any]:
    return {"hours": list(HOURS_CHOICES), "downloads": {"min": DOWNLOADS_RANGE[0], "max": DOWNLOADS_RANGE[1], "default": DEFAULTS["downloads"]},
            "max_mb": {"min": MAX_MB_RANGE[0], "max": MAX_MB_RANGE[1], "default": DEFAULTS["max_mb"]}}


def missing(conn: sqlite3.Connection) -> list[str]:
    """What keeps a link from opening outside, in the order an installer fixes it: module | option | listener | address | key. Empty = ready."""
    from .tickets.public_runtime import RUNTIME

    out = [] if (get_setting(conn, "tickets.enabled", "false") or "false") == "true" else ["module"]
    return out + RUNTIME.missing(conn)


# ---------------------------------------------------------------- text

def clean(text: Any, limit: int, *, lines: bool = False) -> str:
    """Text as typed, minus what is not text; one line unless `lines`. Longer than `limit` is the caller's 422, never cut here."""
    s = str(text or "").replace("\r\n", "\n").replace("\r", "\n").replace("\t", " ")
    s = _DROP.sub("", _BREAKS.sub("\n", s))
    if not lines:
        s = " ".join(s.split())
    return unicodedata.normalize("NFC", s).strip()[: limit + 1]


# ---------------------------------------------------------------- code and session

def new_code() -> str:
    return f"{secrets.randbelow(10 ** CODE_LEN):0{CODE_LEN}d}"


def parse_code(raw: Any) -> str | None:
    """Exactly eight ASCII digits, else None (then nothing is counted: a slip of the hand does not burn the link)."""
    return raw if isinstance(raw, str) and len(raw) == CODE_LEN and raw.isascii() and raw.isdigit() else None


def code_hash(key: bytes, link_id: str, code_id: str, code: str) -> str:
    """Keyed: eight digits have too little in them for a plain hash - a copy of the database alone must not give the code away."""
    return hmac.new(bytes(key), f"evi-code|{link_id}|{code_id}|{code}".encode("ascii"), hashlib.sha256).hexdigest()


# ---------------------------------------------------------------- rows

def row(conn: sqlite3.Connection, link_id: str) -> dict[str, Any] | None:
    r = conn.execute("SELECT * FROM evidence_links WHERE id = ?", (link_id,)).fetchone()
    return dict(r) if r else None


def of_case(conn: sqlite3.Connection, case_id: str) -> list[dict[str, Any]]:
    return [dict(r) for r in conn.execute("SELECT * FROM evidence_links WHERE case_id = ? ORDER BY created_at DESC, id LIMIT 200", (case_id,)).fetchall()]


def files(conn: sqlite3.Connection, link_id: str) -> list[dict[str, Any]]:
    return [dict(r) for r in conn.execute("SELECT * FROM evidence_link_files WHERE link_id = ? ORDER BY position", (link_id,)).fetchall()]


def downloads_of_case(conn: sqlite3.Connection, case_id: str) -> dict[str, int]:
    """How many downloads each link of a case has used, over all its files."""
    return {x[0]: int(x[1]) for x in conn.execute("SELECT f.link_id, SUM(f.downloads) FROM evidence_link_files f JOIN evidence_links l ON l.id = f.link_id "
                                                 "WHERE l.case_id = ? GROUP BY f.link_id", (case_id,)).fetchall()}


def events(conn: sqlite3.Connection, link_id: str) -> list[dict[str, Any]]:
    """The link's log for the sender, newest first: every row that tells what happened, and only the newest KNOCKS_SHOWN page opens and
    refusals - a flood of those never pushes the rest out of sight."""
    marks = ",".join("?" * len(KNOCKS))
    sql = (f"SELECT * FROM evidence_link_events WHERE link_id = ? AND (kind NOT IN ({marks}) OR id IN "
           f"(SELECT id FROM evidence_link_events WHERE link_id = ? AND kind IN ({marks}) ORDER BY id DESC LIMIT ?)) ORDER BY id DESC")
    return [dict(r) for r in conn.execute(sql, (link_id, *KNOCKS, link_id, *KNOCKS, KNOCKS_SHOWN)).fetchall()]


def open_count(conn: sqlite3.Connection, now: dt.datetime) -> int:
    return int(conn.execute("SELECT COUNT(*) FROM evidence_links WHERE ended_at IS NULL AND expires_at > ?", (iso_utc(now),)).fetchone()[0])


def _key(key_id: str) -> bytes | None:
    from .tickets.keyring import KEYS

    try:
        return KEYS.get(key_id)
    except Exception:  # noqa: BLE001 - a replaced or lost key: the link derives nothing any more
        return None


def _creator_lost(conn: sqlite3.Connection, r: Mapping[str, Any]) -> str | None:
    """None while the sender may still make this link: an active account (on both sides: the one rule of services/active_users, which the
    evaluator asks) that still holds `cases.share` and may still export the footage of every camera in the package
    (routers/evidence_links._require_footage, the rule of a new link and of a new code) - a link never outlives the right to make it.
    Asked on every request, inside the write lock: one evaluator reads the bindings once for all of it.
    Otherwise why not: `user_inactive` (deleted or disabled) or `rights_changed` (still active, but a right is gone - a binding taken away,
    a camera denied, or a camera that left the floor or site the export right came from)."""
    user_id = r["created_by"]
    if conn.execute("SELECT 1 FROM users WHERE id = ? AND deleted_at IS NULL", (user_id,)).fetchone() is None:
        return "user_inactive"
    who = principal_of(conn, user_id)
    if who is None:
        return "user_inactive"
    ev = Evaluator(conn, who)
    asks = [(PERMISSION, INSTALLATION)] + [("video.export", INSTALLATION if cam == ALL_CAMERAS else ("camera", cam)) for cam in sorted(set(cameras(r)))]
    for permission, target in asks:
        decision = ev.authorize(permission, target)
        if not decision.allowed:
            return "user_inactive" if decision.reason == "user_inactive" else "rights_changed"
    return None


def cameras(r: Mapping[str, Any]) -> list[str]:
    """Whose footage is in the package (ALL_CAMERAS = an imported file, which belongs to no camera here)."""
    try:
        got = json.loads(r["camera_ids"])
    except (ValueError, TypeError, KeyError):
        got = None
    return [x for x in got if isinstance(x, str)] if isinstance(got, list) else [ALL_CAMERAS]


def expired(r: Mapping[str, Any], now: dt.datetime) -> bool:
    try:
        return parse_utc(r["expires_at"]) <= now
    except (ValueError, TypeError):
        return True


def _live(conn: sqlite3.Connection, r: Mapping[str, Any] | None, now: dt.datetime) -> bool:
    if r is None or r["ended_at"] or r["purged_at"] or expired(r, now):
        return False
    return (switch_on(conn) and _creator_lost(conn, r) is None
            and conn.execute("SELECT 1 FROM cases WHERE id = ?", (r["case_id"],)).fetchone() is not None and _key(r["key_id"]) is not None)


def lookup(conn: sqlite3.Connection, token_hash: str, now: dt.datetime) -> dict[str, Any] | None:
    """The live link of a presented token (one indexed read), or None - one answer for every other case."""
    r = conn.execute("SELECT * FROM evidence_links WHERE token_hash = ?", (token_hash,)).fetchone()
    found = dict(r) if r else None
    return found if _live(conn, found, now) else None


def session_ok(r: Mapping[str, Any], value: Any) -> bool:
    """The presented session value is the one this link handed out last. Constant time; a malformed value never matches."""
    parsed = links.parse_session(value)
    stored = r["session_hash"]
    return bool(parsed and stored) and hmac.compare_digest(links.session_hash(parsed), str(stored))


def state_of(r: Mapping[str, Any], now: dt.datetime) -> str:
    """For the sender: ended | expired | blocked (the code is dead) | opened (a device entered the code) | waiting."""
    if r["ended_at"]:
        return "expired" if r["ended_reason"] == "expired" else "ended"
    if expired(r, now):
        return "expired"
    return {"blocked": "blocked", "used": "opened"}.get(r["code_state"], "waiting")


# ---------------------------------------------------------------- the log

def event(conn: sqlite3.Connection, link_id: str, kind: str, now: dt.datetime, *, position: int | None = None, device: str | None = None,
          device_key: str | None = None, name: str | None = None, detail: str | None = None, once: bool = False) -> bool:
    """One row of the link's own log. `once`: the same device doing the same within an hour is one row. False = nothing written.
    A page opened or a refusal at its budget (KNOCKS_MAX per link and kind) makes room by dropping the OLDEST row of that kind, so the
    newest - a later stranger, a second device - is always there; no other kind is ever dropped."""
    if once and conn.execute("SELECT 1 FROM evidence_link_events WHERE link_id = ? AND kind = ? AND device_key IS ? AND at > ? LIMIT 1",
                             (link_id, kind, device_key, iso_utc(now - DEDUPE))).fetchone():
        return False
    if kind in KNOCKS:
        over = conn.execute("SELECT COUNT(*) FROM evidence_link_events WHERE link_id = ? AND kind = ?", (link_id, kind)).fetchone()[0] - KNOCKS_MAX + 1
        if over > 0:
            conn.execute("DELETE FROM evidence_link_events WHERE id IN (SELECT id FROM evidence_link_events WHERE link_id = ? AND kind = ? ORDER BY id LIMIT ?)",
                         (link_id, kind, over))
    conn.execute("INSERT INTO evidence_link_events(link_id, at, kind, position, device, device_key, name, detail) VALUES (?,?,?,?,?,?,?,?)",
                 (link_id, iso_utc(now), kind, position, (device or None), device_key, name, detail))
    return True


def _audit(conn: sqlite3.Connection, r: Mapping[str, Any], action: str, decision: str = "allowed", *, actor: Any = None, reason: str | None = None,
           request_id: str | None = None, **details: Any) -> None:
    audit(conn, actor=actor, action=action, decision=decision, resource_type="evidence_link", resource_id=r["id"], reason=reason, request_id=request_id,
          details={"case_id": r["case_id"], **details})


# ---------------------------------------------------------------- the sender

class LinkRefused(ValueError):
    """`code` is a stable word; the message never carries a value."""

    def __init__(self, code: str) -> None:
        super().__init__(code)
        self.code = code


def create(conn: sqlite3.Connection, *, link_id: str, case_id: str, package: pkg.Package, camera_ids: list[str], recipient: str, title: str, message: str,
           hours: int, downloads: int, actor: Any, now: dt.datetime, request_id: str | None = None) -> tuple[dict[str, Any], str]:
    """Register a built package as a live link; returns (row, access code). The caller holds the write transaction."""
    from .tickets.keyring import KEYS
    from .tickets.module_key import ModuleKeyError

    if not switch_on(conn):
        raise LinkRefused("evidence_links_off")
    if open_count(conn, now) >= LIVE_MAX:
        raise LinkRefused("evidence_links_full")
    try:
        key_id, key = KEYS.current(create=False)
    except ModuleKeyError:
        raise LinkRefused("evidence_links_unreachable") from None
    token = links.derive_token(key, link_id, 1, domain=TOKEN_DOMAIN)
    code, code_id = new_code(), secrets.token_hex(8)
    at = iso_utc(now)
    r = {"id": link_id, "case_id": case_id, "key_id": key_id, "token_hash": links.token_hash(token), "recipient": recipient, "title": title, "message": message,
         "created_by": actor.user_id, "created_by_name": getattr(actor, "display_name", None) or actor.username, "created_at": at,
         "expires_at": iso_utc(now + dt.timedelta(hours=max(1, min(int(hours), HOURS_CEILING)))), "max_downloads": max(1, min(int(downloads), DOWNLOADS_RANGE[1])),
         "file_count": len(package.files) - 1, "size_bytes": package.size, "sha256": package.sha256, "sign_kid": package.kid,
         "camera_ids": json.dumps(sorted(set(camera_ids))),
         "code_id": code_id, "code_hash": code_hash(key, link_id, code_id, code), "code_issued_at": at}
    conn.execute(f"INSERT INTO evidence_links({', '.join(r)}) VALUES ({', '.join('?' * len(r))})", tuple(r.values()))
    conn.executemany("INSERT INTO evidence_link_files(link_id, position, kind, name, media_type, camera_name, from_at, to_at, offset_bytes, size_bytes, sha256) "
                     "VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                     [(link_id, f.position, f.kind, f.name, f.media_type, f.camera_name, f.from_at, f.to_at, f.offset, f.size, f.sha256) for f in package.files])
    event(conn, link_id, "created", now, name=r["created_by_name"])
    _audit(conn, r, "case.link.create", actor=actor, request_id=request_id, files=r["file_count"], bytes=r["size_bytes"], sha256=r["sha256"],
           expires_at=r["expires_at"], max_downloads=r["max_downloads"])
    return row(conn, link_id) or r, code


def url(conn: sqlite3.Connection, r: Mapping[str, Any]) -> str:
    """`<base>/<prefix>/#e.<token>`. links.PublicUrlError without a public address, LinkRefused when the key is gone."""
    key = _key(r["key_id"])
    if key is None:
        raise LinkRefused("evidence_link_ended")
    token = links.derive_token(key, r["id"], 1, domain=TOKEN_DOMAIN)
    return links.public_url(handler_links.public_base_url(conn), f"#{URL_MARK}{token}", handler_links.public_prefix(conn))


def reissue_code(conn: sqlite3.Connection, link_id: str, *, actor: Any, now: dt.datetime, request_id: str | None = None) -> tuple[dict[str, Any], str]:
    """A new access code. The old one, the wrong guesses, the open device and its running downloads all end with it."""
    r = row(conn, link_id)
    if r is None or not _live(conn, r, now):
        raise LinkRefused("evidence_link_ended")
    key = _key(r["key_id"])
    if key is None:
        raise LinkRefused("evidence_link_ended")
    code, code_id = new_code(), secrets.token_hex(8)
    conn.execute("UPDATE evidence_links SET code_id = ?, code_hash = ?, code_issued_at = ?, code_state = 'active', code_failures = 0, session_hash = NULL, "
                 "session_at = NULL, session_name = NULL, session_device = NULL WHERE id = ?", (code_id, code_hash(key, link_id, code_id, code), iso_utc(now), link_id))
    event(conn, link_id, "code_issued", now, name=getattr(actor, "display_name", None) or actor.username)
    _audit(conn, r, "case.link.code", actor=actor, request_id=request_id, device_ended=bool(r["session_hash"]))
    return row(conn, link_id) or r, code


def end(conn: sqlite3.Connection, link_id: str, reason: str, now: dt.datetime, *, actor: Any = None, request_id: str | None = None) -> bool:
    """End a link for good; the next request already gets the uniform 404. False when it had ended before."""
    if reason not in ENDED_REASONS:
        raise ValueError("reason")
    name = (getattr(actor, "display_name", None) or getattr(actor, "username", None)) if actor is not None else None
    changed = conn.execute("UPDATE evidence_links SET ended_at = ?, ended_reason = ?, ended_by_name = ?, session_hash = NULL WHERE id = ? AND ended_at IS NULL",
                           (iso_utc(now), reason, name, link_id)).rowcount == 1
    if changed:
        event(conn, link_id, "ended", now, name=name, detail=reason)
        _audit(conn, row(conn, link_id) or {"id": link_id, "case_id": None}, "case.link.withdraw" if reason == "manual" else "case.link.end", actor=actor,
               request_id=request_id, reason=reason)
    return changed


def end_many(conn: sqlite3.Connection, reason: str, now: dt.datetime, *, case_id: str | None = None, actor: Any = None, request_id: str | None = None) -> list[str]:
    """Every link still open (of one case, or all of them): the case is deleted, the switch goes off, the module key is replaced."""
    rows = conn.execute("SELECT id FROM evidence_links WHERE ended_at IS NULL AND (? IS NULL OR case_id = ?)", (case_id, case_id)).fetchall()
    return [r[0] for r in rows if end(conn, r[0], reason, now, actor=actor, request_id=request_id)]


def drop_files(conn: sqlite3.Connection, data_dir: Path, ids: list[str], now: dt.datetime) -> int:
    """Delete the packages of ENDED links. Commits what the request wrote so far first (the link is dead before its file goes) and works on the
    disk without the database lock; what cannot be deleted now - somebody is reading a part - is tried again by the housekeeping."""
    if not ids:
        return 0
    with unlocked(conn):
        gone = [link_id for link_id in ids if pkg.remove(data_dir, link_id)]
    return sum(conn.execute("UPDATE evidence_links SET purged_at = ? WHERE id = ? AND ended_at IS NOT NULL AND purged_at IS NULL", (iso_utc(now), link_id)).rowcount
               for link_id in gone)


# ---------------------------------------------------------------- the recipient (the public routes; the caller holds a write transaction)

def unlock(conn: sqlite3.Connection, token_hash: str, code: str, name: str, *, device: str, device_key: str, now: dt.datetime) -> dict[str, Any] | None:
    """The access code and the name the recipient states. None = no live link; else {"result": "ok", "session": value} | {"result": "wrong",
    "left": n} | {"result": "blocked"} | {"result": "used"}. The answer is RETURNED, never raised: the count of a wrong code must be committed."""
    r = lookup(conn, token_hash, now)
    if r is None:
        return None
    if r["code_state"] != "active":
        if event(conn, r["id"], "refused", now, device=device, device_key=device_key, detail=r["code_state"], once=True):
            _audit(conn, r, "case.link.unlock", "denied", reason=f"code_{r['code_state']}", device=device)
        return {"result": r["code_state"], "link": r}
    key = _key(r["key_id"])
    if key is None:
        return None
    if not hmac.compare_digest(code_hash(key, r["id"], r["code_id"], code), r["code_hash"]):
        n = int(r["code_failures"]) + 1
        blocked = n >= WRONG_MAX
        conn.execute("UPDATE evidence_links SET code_failures = ?, code_state = ? WHERE id = ?", (n, "blocked" if blocked else "active", r["id"]))
        event(conn, r["id"], "code_wrong", now, device=device, device_key=device_key, detail=str(n))
        if blocked:
            event(conn, r["id"], "code_blocked", now, device=device, device_key=device_key)
        _audit(conn, r, "case.link.unlock", "denied", reason="code_blocked" if blocked else "code_wrong", device=device, attempts=n)
        return {"result": "blocked", "link": r} if blocked else {"result": "wrong", "left": WRONG_MAX - n, "link": r}
    value = links.new_session_value()
    conn.execute("UPDATE evidence_links SET code_state = 'used', session_hash = ?, session_at = ?, session_name = ?, session_device = ? WHERE id = ?",
                 (links.session_hash(value), iso_utc(now), name, device, r["id"]))
    event(conn, r["id"], "unlocked", now, device=device, device_key=device_key, name=name)
    _audit(conn, r, "case.link.unlock", stated_name=name, device=device)
    return {"result": "ok", "session": value, "link": row(conn, r["id"]) or r}


def leave(conn: sqlite3.Connection, token_hash: str, session: Any, *, device: str, device_key: str, now: dt.datetime) -> dict[str, Any] | None:
    """"Finish on this device": the session ends; the code stays used, so the link is closed until the sender issues a new one."""
    r = lookup(conn, token_hash, now)
    if r is None:
        return None
    if session_ok(r, session):
        conn.execute("UPDATE evidence_links SET session_hash = NULL WHERE id = ?", (r["id"],))
        event(conn, r["id"], "left", now, device=device, device_key=device_key)
    return r


def start_transfer(conn: sqlite3.Connection, r: Mapping[str, Any], position: int, *, device: str, now: dt.datetime) -> dict[str, Any] | None:
    """One download of one file: counted here, by compare-and-set. None = no such file in THIS package; {"result": "used_up"} when its downloads
    are spent. The caller has checked the link and the session in the same transaction."""
    f = conn.execute("SELECT * FROM evidence_link_files WHERE link_id = ? AND position = ?", (r["id"], position)).fetchone()
    if f is None:
        return None
    if conn.execute("UPDATE evidence_link_files SET downloads = downloads + 1 WHERE link_id = ? AND position = ? AND downloads < ?",
                    (r["id"], position, int(r["max_downloads"]))).rowcount != 1:
        return {"result": "used_up"}
    size = int(f["size_bytes"])
    tid = secrets.token_hex(16)
    until = min(now + dt.timedelta(hours=TRANSFER_HOURS), parse_utc(r["expires_at"]))
    # half as much again, and at least one part more: an interrupted part may be asked for again, a second copy may not
    budget = size + max(size // 2, min(size, PART_BYTES))
    conn.execute("INSERT INTO evidence_link_transfers(id, link_id, position, session_hash, started_at, expires_at, bytes_max) VALUES (?,?,?,?,?,?,?)",
                 (tid, r["id"], position, r["session_hash"], iso_utc(now), iso_utc(until), budget))
    event(conn, r["id"], "download", now, position=position, device=device)
    _audit(conn, r, "case.link.download", file=position, downloads=int(f["downloads"]) + 1, max_downloads=int(r["max_downloads"]), device=device)
    return {"result": "ok", "transfer": tid, "position": position, "name": f["name"], "media_type": f["media_type"], "size": size, "sha256": f["sha256"],
            "part_bytes": PART_BYTES, "parts": -(-size // PART_BYTES), "left": int(r["max_downloads"]) - int(f["downloads"]) - 1}


def _transfer(conn: sqlite3.Connection, r: Mapping[str, Any], transfer_id: str) -> dict[str, Any] | None:
    """The transfer when it belongs to THIS link and to the device session that is open now."""
    t = conn.execute("SELECT t.*, f.offset_bytes, f.size_bytes FROM evidence_link_transfers t JOIN evidence_link_files f ON f.link_id = t.link_id AND f.position = t.position "
                     "WHERE t.id = ? AND t.link_id = ?", (transfer_id, r["id"])).fetchone()
    return dict(t) if t is not None and r["session_hash"] and hmac.compare_digest(str(t["session_hash"]), str(r["session_hash"])) else None


def take_part(conn: sqlite3.Connection, r: Mapping[str, Any], transfer_id: str, part: int, now: dt.datetime) -> dict[str, Any] | None:
    """Where one part lies, its bytes spent from the transfer's budget. None = no such transfer or part here, or the transfer is over."""
    t = _transfer(conn, r, transfer_id)
    if t is None or expired(t, now):
        return None
    size = int(t["size_bytes"])
    start = part * PART_BYTES
    if part < 0 or start >= size:
        return None
    length = min(PART_BYTES, size - start)
    if conn.execute("UPDATE evidence_link_transfers SET bytes_sent = bytes_sent + ? WHERE id = ? AND bytes_sent + ? <= bytes_max",
                    (length, transfer_id, length)).rowcount != 1:
        return {"result": "spent"}
    # complete when every part NUMBER went out at least once (a part asked for again spends budget, never completes the file); the
    # caller's write transaction makes this read-modify-write safe against the parts that run at the same time
    parts = -(-size // PART_BYTES)
    done = bytearray(t["parts_done"] or b"")
    done.extend(b"\0" * max(0, -(-parts // 8) - len(done)))
    done[part // 8] |= 1 << (part % 8)
    conn.execute("UPDATE evidence_link_transfers SET parts_done = ? WHERE id = ?", (bytes(done), transfer_id))
    if t["sent_at"] is None and all(done[n // 8] >> (n % 8) & 1 for n in range(parts)):
        conn.execute("UPDATE evidence_link_transfers SET sent_at = ? WHERE id = ?", (iso_utc(now), transfer_id))
        event(conn, r["id"], "sent", now, position=int(t["position"]))
    return {"result": "ok", "offset": int(t["offset_bytes"]) + start, "length": length, "total": int(r["size_bytes"])}


def receipt(conn: sqlite3.Connection, r: Mapping[str, Any], transfer_id: str, match: bool, now: dt.datetime) -> bool | None:
    """What the recipient's PAGE reported when it compared the whole file with the registered value - its statement, never a check by the
    site. Once per transfer, and only after every part was handed out. None = no such transfer here."""
    t = _transfer(conn, r, transfer_id)
    if t is None:
        return None
    if t["result"] is not None or t["sent_at"] is None:
        return False
    conn.execute("UPDATE evidence_link_transfers SET result = ? WHERE id = ?", ("match" if match else "mismatch", transfer_id))
    event(conn, r["id"], "match_reported" if match else "mismatch_reported", now, position=int(t["position"]))
    _audit(conn, r, "case.link.receipt", file=int(t["position"]), match=match)
    return True


# ---------------------------------------------------------------- keys in use, housekeeping

def key_ids_in_use(conn: sqlite3.Connection) -> set[str]:
    return {x[0] for x in conn.execute("SELECT DISTINCT key_id FROM evidence_links WHERE ended_at IS NULL").fetchall() if x[0]}


_sweep = {"at": 0.0}


def _reset_for_tests() -> None:
    _sweep["at"] = 0.0


def janitor(db: Database, settings: Settings, *, now: dt.datetime | None = None, force: bool = False) -> int:
    """Every minute: links past their time, of a creator who may no longer share or of a case that is gone end; packages of ended links are deleted; rows
    past `audit.retention_days` go; a folder no link names (a build the process did not survive) is removed. Reads first: no write lock when
    there is nothing to do."""
    t = time.monotonic()
    if not force and _sweep["at"] and t - _sweep["at"] < _SWEEP_EVERY_S:
        return 0
    _sweep["at"] = t
    now = now or now_utc()
    at = iso_utc(now)
    from .settings_store import setting_value

    with db.connection(mode="read", label="evidence_links.sweep.read") as conn:
        todo = [dict(r) for r in conn.execute("SELECT id, case_id, created_by, camera_ids, ended_at, expires_at FROM evidence_links WHERE purged_at IS NULL").fetchall()]
        reasons: dict[str, str] = {}
        for r in todo:
            if r["ended_at"]:
                continue
            if expired(r, now):
                reasons[r["id"]] = "expired"
            elif conn.execute("SELECT 1 FROM cases WHERE id = ?", (r["case_id"],)).fetchone() is None:
                reasons[r["id"]] = "case_deleted"
            elif why := _creator_lost(conn, r):
                reasons[r["id"]] = why
        keep = int(setting_value(conn, "audit.retention_days") or 365)
        old = iso_utc(now - dt.timedelta(days=keep))
        prune = conn.execute("SELECT 1 FROM evidence_links WHERE purged_at IS NOT NULL AND ended_at < ? LIMIT 1", (old,)).fetchone() is not None
        known = {r["id"] for r in todo}
    dead = [r["id"] for r in todo if r["ended_at"] or r["id"] in reasons]
    n = 0
    if reasons:
        with db.connection(label="evidence_links.sweep.end") as conn:
            for link_id, reason in reasons.items():
                n += end(conn, link_id, reason, now)
    removed = [link_id for link_id in dead if pkg.remove(settings.data_dir, link_id)]
    if removed or prune:
        with db.connection(label="evidence_links.sweep.purge") as conn:
            for link_id in removed:
                n += conn.execute("UPDATE evidence_links SET purged_at = ? WHERE id = ? AND ended_at IS NOT NULL AND purged_at IS NULL", (at, link_id)).rowcount
            if prune:
                n += conn.execute("DELETE FROM evidence_links WHERE purged_at IS NOT NULL AND ended_at < ?", (old,)).rowcount
    return n + _orphans(settings.data_dir, known, now)


def _orphans(data_dir: Path, known: set[str], now: dt.datetime) -> int:
    """Folders without a live row: a build cut off by a restart. Never a young one (a build may be running), never anything of another shape."""
    root = Path(data_dir) / pkg.FOLDER
    if not root.is_dir():
        return 0
    n = 0
    for d in root.iterdir():
        try:
            if pkg.ID_RE.fullmatch(d.name) and d.name not in known and d.is_dir() and not d.is_symlink() and now.timestamp() - d.stat().st_mtime > _ORPHAN_AGE_S:
                n += pkg.remove(data_dir, d.name)
        except OSError:
            continue
    return n


from ..test_reset import register_reset  # noqa: E402 - imports nothing from the package

register_reset(__name__, ("_sweep",), _reset_for_tests)
