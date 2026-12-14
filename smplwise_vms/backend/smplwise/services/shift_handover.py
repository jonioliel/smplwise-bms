"""SHIFT-HANDOVER-2640 (docs/changes/SHIFT-HANDOVER-2640.md, idea 6 of the ideas page of 12.12): the shift handover.

The outgoing operator ends the shift with a handover: the window it covers ([from, now), by default since the previous handover), two lines
of free text for the next shift (`notes`) and the open items handed on (`items`; the previous handover's items are carried and the ones
this shift finished are named in `closed`). The next shift reads it and acknowledges ("read"); the history keeps every handover with who
read it and when.

Rules:
- The summary of the covered window is NOT stored: every reader gets it from services/shift_summary.py by their own rights (CR-SHIFT114
  section 8 - a count never shows a row the reader may not see), in their language. A window older than the notifications' retention can
  no longer be summarised truthfully (the rows are gone): `summary_available` is then false and the screen does not show counts.
- A handover is a record: never edited, never deleted by a person; rows older than `keep_days` are deleted when a new one is written.
- One shift at a time: a handover names the latest handover it followed (`previous_id`); when another one was written meanwhile the write
  is refused (409 `shift_handover_moved`) so open items are never carried from the wrong one.
- Notes and items are free text about the whole site, so reading or writing a handover needs `reports.shift` at the installation
  (review M1); a holder bound to floors still gets their own summary tiles and the period windows, never the text.
- The author never acknowledges their own handover. Pending is per reader (the dot on the tab): the latest handover waits, for at most
  72 hours, for every site-wide holder who did not write it and has not read it yet; one reader's acknowledgement never clears it for another.
- The shift's start is the server's: the client names a choice (since the last handover, or 8 / 12 / 24 hours back) and the server
  computes `from` (review L7). A last handover older than 72 hours gives the 72-hour window (`source: clamped`), never a refusal.
- One author writes at most one handover a minute (review L12): a second one inside MIN_GAP_S is refused (409 `shift_handover_too_soon`).
- Instants are UTC ISO text; the screen shows them in the installation's zone (`zone`).

Nothing here talks to a device, Home Assistant or the network; nothing is sent to anyone (a scheduled delivery is a later slice)."""
from __future__ import annotations

import json
import re
import sqlite3
import unicodedata
from typing import Any

from ..db import get_setting, new_id, set_setting
from ..rbac import INSTALLATION, Principal, authorize
from . import shift_summary
from .timeutil import iso_from_epoch, parse_utc, site_zone_name

SETTING_KEY = "shift.handover.settings"
SWITCH = "reports.shift.enabled"  # the one switch of the shift summary and handover (CR-SHIFT114)
SWITCH_DEFAULT = "false"  # OFF by default (owner 13.12); the same value as settings_store.DEFAULTS[SWITCH] (a test holds them equal)
HOURS_CHOICES = (8, 12, 24)
DEFAULTS: dict[str, int] = {"default_hours": 12, "keep_days": 365}
KEEP_RANGE = (30, 1095)
NOTES_MAX = 2000
ITEM_MAX = 200
ITEMS_MAX = 10
PENDING_HOURS = 72  # the summary's own longest window: an older handover no longer waits for anyone
PAGE_MAX = 20
PERMISSION = "reports.shift"
MIN_GAP_S = 60  # one author, one handover a minute (review L12)
MIN_SHIFT_S = 60  # the summary's shortest window
START_CHOICES = ("since_last", "8h", "12h", "24h")
# Review L8: what is not text. Line and paragraph separators read as a line break (VT, FF, the C0 information separators, NEL, U+2028,
# U+2029); the rest is dropped: the other C0 and C1 controls, DEL, the bidi marks, embeddings, overrides and isolates (LRM, RLM, ALM,
# U+202A-U+202E, U+2066-U+2069) and the invisible format characters (zero-width space, word joiner, BOM, invisible operators, deprecated
# format characters, interlinear annotation, the Mongolian vowel separator). ZWNJ (U+200C) and ZWJ (U+200D) stay: text in some scripts
# needs them.
_BREAKS = re.compile(r"[\u000b\u000c\u001c-\u001e\u0085\u2028\u2029]")
_DROP = re.compile(r"[\u0000-\u0008\u000e-\u001b\u001f\u007f-\u0084\u0086-\u009f\u061c\u180e\u200b\u200e\u200f\u202a-\u202e"
                   r"\u2060-\u2064\u2066-\u206f\ufeff\ufff9-\ufffb]")


class HandoverError(ValueError):
    """A refused write: `code` is the error code, `field` the request field it is about (None for the whole request)."""

    def __init__(self, code: str, field: str | None = None):
        super().__init__(code)
        self.code = code
        self.field = field


# ---------------------------------------------------------------- settings

def switch_on(conn: sqlite3.Connection) -> bool:
    """On only when the row says exactly "true" (the CR-SHIFT114 switch); missing, unreadable or anything else is OFF - the
    registry's default (settings_store.DEFAULTS["reports.shift.enabled"] = "false"; owner 13.12: off until an administrator turns it on)."""
    try:
        return (get_setting(conn, SWITCH, SWITCH_DEFAULT) or SWITCH_DEFAULT) == "true"
    except sqlite3.Error:
        return False


def load(conn: sqlite3.Connection) -> dict[str, Any]:
    """The settings: the switch plus the stored values, each one checked (a stored value out of range reads as its default)."""
    try:
        raw = json.loads(get_setting(conn, SETTING_KEY, "{}") or "{}")
    except (ValueError, sqlite3.Error):
        raw = {}
    raw = raw if isinstance(raw, dict) else {}
    hours = raw.get("default_hours")
    keep = raw.get("keep_days")
    return {
        "enabled": switch_on(conn),
        "default_hours": hours if hours in HOURS_CHOICES and not isinstance(hours, bool) else DEFAULTS["default_hours"],
        "keep_days": keep if isinstance(keep, int) and not isinstance(keep, bool) and KEEP_RANGE[0] <= keep <= KEEP_RANGE[1] else DEFAULTS["keep_days"],
    }


def ranges() -> dict[str, Any]:
    return {"hours": list(HOURS_CHOICES), "keep_days": {"default": DEFAULTS["keep_days"], "min": KEEP_RANGE[0], "max": KEEP_RANGE[1]}}


def save(conn: sqlite3.Connection, changes: dict[str, Any]) -> dict[str, Any]:
    """Store the changed values (the request model has checked them); `enabled` writes the CR-SHIFT114 switch row."""
    cur = load(conn)
    if "enabled" in changes:
        set_setting(conn, SWITCH, "true" if changes["enabled"] else "false")
    stored = {k: changes.get(k, cur[k]) for k in DEFAULTS}
    set_setting(conn, SETTING_KEY, json.dumps(stored, sort_keys=True))
    return load(conn)


# ---------------------------------------------------------------- text hygiene

def clean_notes(text: str) -> str:
    """Free text as typed, minus what is not text: CR LF, CR and every other line or paragraph separator -> LF, a tab reads as a space,
    controls, bidi controls and invisible format characters dropped (_DROP), Unicode NFC, ends trimmed."""
    s = text.replace("\r\n", "\n").replace("\r", "\n").replace("\t", " ")
    s = _DROP.sub("", _BREAKS.sub("\n", s))
    return unicodedata.normalize("NFC", s).strip()


def clean_items(items: list[str]) -> list[str]:
    """One line each (a line break reads as a space), cleaned as notes, empty ones dropped, each text once (the first keeps its place)."""
    out: list[str] = []
    for raw in items:
        s = " ".join(clean_notes(raw).split())
        if s and s not in out:
            out.append(s)
    return out


# ---------------------------------------------------------------- reads

def _row(conn: sqlite3.Connection, hid: str) -> sqlite3.Row | None:
    return conn.execute("SELECT * FROM shift_handovers WHERE id = ?", (hid,)).fetchone()


def get(conn: sqlite3.Connection, hid: str) -> sqlite3.Row | None:
    return _row(conn, hid)


def latest(conn: sqlite3.Connection) -> sqlite3.Row | None:
    return conn.execute("SELECT * FROM shift_handovers ORDER BY created_at DESC, rowid DESC LIMIT 1").fetchone()


def texts(raw: str | None) -> list[str]:
    """A stored JSON list of texts (anything else reads as empty)."""
    try:
        v = json.loads(raw or "[]")
    except ValueError:
        return []
    return [x for x in v if isinstance(x, str)] if isinstance(v, list) else []


def epoch(iso: str) -> float:
    """A stored UTC ISO instant as Unix seconds."""
    return parse_utc(iso).timestamp()


def reads_of(conn: sqlite3.Connection, hid: str) -> list[sqlite3.Row]:
    return conn.execute("SELECT user_id, user_name, read_at FROM shift_handover_reads WHERE handover_id = ? ORDER BY read_at, user_id", (hid,)).fetchall()


def retention_days(conn: sqlite3.Connection) -> int:
    from . import notify_settings

    try:
        return int(notify_settings.load(conn)["retention_days"])
    except Exception:  # noqa: BLE001 - an unreadable notification setting: assume the shortest retention the product offers
        return 7


def site_wide(conn: sqlite3.Connection, principal: Principal) -> bool:
    """`reports.shift` at the installation: the right to read and write the handovers' free text (review M1)."""
    return authorize(conn, principal, PERMISSION, INSTALLATION).allowed


def read_by(conn: sqlite3.Connection, hid: str, user_id: str) -> bool:
    return conn.execute("SELECT 1 FROM shift_handover_reads WHERE handover_id = ? AND user_id = ?", (hid, user_id)).fetchone() is not None


def is_pending(conn: sqlite3.Connection, row: sqlite3.Row | None, principal: Principal, now_ts: float) -> bool:
    """The latest handover waits for THIS reader: someone else wrote it, this reader has not acknowledged it (per reader - another
    reader's acknowledgement never clears it) and it is at most PENDING_HOURS old. The caller checks that the reader is site-wide."""
    if row is None or row["author_user_id"] == principal.user_id:
        return False
    if now_ts - epoch(row["created_at"]) > PENDING_HOURS * 3600:
        return False
    return not read_by(conn, row["id"], principal.user_id)


def view(conn: sqlite3.Connection, row: sqlite3.Row, principal: Principal, now_ts: float, *, retention: int | None = None) -> dict[str, Any]:
    """One handover as the screen shows it, for this reader: the window, the author, the notes, the open and closed items, who read it and
    when, and what this reader may do with it. No summary counts: those are the reader's own (GET /reports/shift over `window`)."""
    reads = reads_of(conn, row["id"])
    mine = row["author_user_id"] == principal.user_id
    read_by_me = any(r["user_id"] == principal.user_id for r in reads)
    keep = retention_days(conn) if retention is None else retention
    lo, hi = epoch(row["window_from"]), epoch(row["window_to"])
    return {
        "id": row["id"],
        "created_at": row["created_at"],
        "window": {"from": row["window_from"], "to": row["window_to"], "minutes": int(hi - lo) // 60},
        "author": {"name": row["author_name"], "me": mine},
        "notes": row["notes"],
        "items": texts(row["items_json"]),
        "closed": texts(row["closed_json"]),
        "previous_id": row["previous_id"],
        "reads": [{"name": r["user_name"], "at": r["read_at"], "me": r["user_id"] == principal.user_id} for r in reads],
        # per reader: the author sees "read" once anyone read it; everyone else once they themselves did
        "state": ("read" if reads else "waiting") if mine else ("read" if read_by_me else "waiting"),
        "read_by_me": read_by_me,
        "can_read": not mine and not read_by_me,
        "summary_available": hi >= now_ts - keep * 86400,
    }


def since_last(last: sqlite3.Row | None, now_ts: float, default_hours: int) -> tuple[int, str]:
    """The start of the current shift: the latest handover (even one written seconds ago - review L4: the new shift is then simply still
    empty), at most MAX_HOURS back (`clamped` - review L7), else `default_hours` back before the first handover."""
    now = int(now_ts)
    longest = shift_summary.MAX_HOURS * 3600
    if last is None:
        return now - default_hours * 3600, "default"
    at = int(epoch(last["created_at"]))
    return (at, "last_handover") if now - at <= longest else (now - longest, "clamped")


def draft(conn: sqlite3.Connection, now_ts: float, *, site: bool = True) -> dict[str, Any]:
    """Where the current shift and the end-of-shift form start (since_last) and the latest handover's open items, carried. A reader who is
    not site-wide gets the start only (no item text, no handover id)."""
    cfg = load(conn)
    last = latest(conn)
    start, source = since_last(last, now_ts, cfg["default_hours"])
    return {"from": iso_from_epoch(start), "source": source, "default_hours": cfg["default_hours"],
            "items": texts(last["items_json"]) if last is not None and site else [], "previous_id": last["id"] if last is not None and site else None}


def window_of(conn: sqlite3.Connection, row: sqlite3.Row | None, now_ts: float) -> dict[str, Any] | None:
    """The window a handover covered (the "previous shift" period) - times only, no text - and whether its summary can still be read."""
    if row is None:
        return None
    lo, hi = epoch(row["window_from"]), epoch(row["window_to"])
    return {"from": row["window_from"], "to": row["window_to"], "minutes": int(hi - lo) // 60,
            "summary_available": hi >= now_ts - retention_days(conn) * 86400}


def page(conn: sqlite3.Connection, number: int, size: int) -> tuple[list[sqlite3.Row], int]:
    """One page of the history, newest first, and the total."""
    total = int(conn.execute("SELECT COUNT(*) FROM shift_handovers").fetchone()[0])
    rows = conn.execute("SELECT * FROM shift_handovers ORDER BY created_at DESC, rowid DESC LIMIT ? OFFSET ?", (size, (number - 1) * size)).fetchall()
    return rows, total


# ---------------------------------------------------------------- writes

def _who(principal: Principal) -> str:
    return (principal.display_name or principal.username or principal.user_id)[:120]


def start_of(conn: sqlite3.Connection, choice: str, now_ts: float) -> tuple[int, str]:
    """The shift's start for the client's choice (review L7): since the last handover (clamped to MAX_HOURS), or N hours back."""
    if choice == "since_last":
        return since_last(latest(conn), now_ts, load(conn)["default_hours"])
    return int(now_ts) - shift_summary.PRESETS[choice], "hours"


def create(conn: sqlite3.Connection, principal: Principal, *, start: str, notes: str, items: list[str], closed: list[str],
           previous_id: str | None, now_ts: float) -> sqlite3.Row:
    """Write a handover for the window [start, now) - `start` is a START_CHOICES choice, the server computes the instant. HandoverError:
    `shift_handover_moved` (another handover is the latest now), `shift_handover_too_soon` (this author wrote one less than MIN_GAP_S ago),
    `items` (a previous item neither handed on in `items` nor named in `closed` - review L5), `closed` (a closed item that the previous
    handover did not hand on), `shift_handover_too_short` (the shift began less than a minute ago)."""
    last = latest(conn)
    if (last["id"] if last is not None else None) != (previous_id or None):
        raise HandoverError("shift_handover_moved")
    mine = conn.execute("SELECT created_at FROM shift_handovers WHERE author_user_id = ? ORDER BY created_at DESC LIMIT 1", (principal.user_id,)).fetchone()
    if mine is not None and now_ts - epoch(mine["created_at"]) < MIN_GAP_S:
        raise HandoverError("shift_handover_too_soon")
    carried = texts(last["items_json"]) if last is not None else []
    closed_clean = clean_items(closed)
    items_clean = clean_items(items)
    if any(c not in carried for c in closed_clean):
        raise HandoverError("validation", "closed")
    if any(c not in items_clean and c not in closed_clean for c in carried):
        raise HandoverError("validation", "items")
    lo, _source = start_of(conn, start, now_ts)
    hi = int(now_ts)
    if hi - lo < MIN_SHIFT_S:
        raise HandoverError("shift_handover_too_short")
    open_items = [i for i in items_clean if i not in closed_clean]  # an item named closed is not handed on as well
    hid = new_id()
    conn.execute(
        """INSERT INTO shift_handovers (id, created_at, window_from, window_to, author_user_id, author_name, notes, items_json, closed_json, previous_id)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        (hid, iso_from_epoch(hi), iso_from_epoch(lo), iso_from_epoch(hi), principal.user_id, _who(principal), clean_notes(notes)[:NOTES_MAX],
         json.dumps(open_items[:ITEMS_MAX], ensure_ascii=False), json.dumps(closed_clean[:ITEMS_MAX], ensure_ascii=False), previous_id or None))
    prune(conn, now_ts)
    row = _row(conn, hid)
    assert row is not None
    return row


def mark_read(conn: sqlite3.Connection, row: sqlite3.Row, principal: Principal, now_ts: float) -> bool:
    """Acknowledge for this reader; True the first time, False when they had already. HandoverError `shift_handover_own` for the author."""
    if row["author_user_id"] == principal.user_id:
        raise HandoverError("shift_handover_own")
    cur = conn.execute("INSERT OR IGNORE INTO shift_handover_reads (handover_id, user_id, user_name, read_at) VALUES (?, ?, ?, ?)",
                       (row["id"], principal.user_id, _who(principal), iso_from_epoch(now_ts)))
    return cur.rowcount == 1


def prune(conn: sqlite3.Connection, now_ts: float) -> int:
    """Delete the handovers (and their reads) older than `keep_days`; the number of handovers deleted."""
    cutoff = iso_from_epoch(now_ts - load(conn)["keep_days"] * 86400)
    conn.execute("DELETE FROM shift_handover_reads WHERE handover_id IN (SELECT id FROM shift_handovers WHERE created_at < ?)", (cutoff,))
    return conn.execute("DELETE FROM shift_handovers WHERE created_at < ?", (cutoff,)).rowcount


def zone(conn: sqlite3.Connection) -> str:
    return site_zone_name(conn)


def audit_summary(conn: sqlite3.Connection, principal: Principal, lo: int, hi: int) -> dict[str, int]:
    """The author's own summary of the window as the audit row keeps it: section key -> attention count (never a sentence or an entity;
    the counts are the author's, by the author's rights). Computed on the read connection, before the write gate (review L12)."""
    model = shift_summary.build(conn, principal, lo, hi)
    return {s["key"]: s["attention"] for s in model["sections"]}


VIEW_ACTION = "shift.handover.view"


def unseen(conn: sqlite3.Connection, principal: Principal, ids: list[str]) -> list[str]:
    """The handovers whose free text this reader has not been audited reading yet (review M2: once per user and handover)."""
    out: list[str] = []
    for hid in ids:
        hit = conn.execute("SELECT 1 FROM audit_log WHERE resource_type = 'shift_handover' AND resource_id = ? AND action = ? AND actor_user_id = ? LIMIT 1",
                           (hid, VIEW_ACTION, principal.user_id)).fetchone()
        if hit is None and hid not in out:
            out.append(hid)
    return out
