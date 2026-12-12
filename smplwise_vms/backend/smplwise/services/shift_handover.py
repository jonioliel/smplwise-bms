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
- The author never acknowledges their own handover. A handover is `waiting` until someone else read it, then `read`. It is pending (the
  dot on the tab) for every other holder of the right while it is the latest, nobody read it yet and it is at most 72 hours old.
- Instants are UTC ISO text; the screen shows them in the installation's zone (`zone`).

Nothing here talks to a device, Home Assistant or the network; nothing is sent to anyone (a scheduled delivery is a later slice)."""
from __future__ import annotations

import json
import re
import sqlite3
import unicodedata
from typing import Any

from ..db import get_setting, new_id, set_setting
from ..rbac import Principal
from . import shift_summary
from .timeutil import iso_from_epoch, parse_utc, site_zone_name

SETTING_KEY = "shift.handover.settings"
SWITCH = "reports.shift.enabled"  # the one switch of the shift summary and handover (CR-SHIFT114)
HOURS_CHOICES = (8, 12, 24)
DEFAULTS: dict[str, int] = {"default_hours": 12, "keep_days": 365}
KEEP_RANGE = (30, 1095)
NOTES_MAX = 2000
ITEM_MAX = 200
ITEMS_MAX = 10
PENDING_HOURS = 72  # the summary's own longest window: an older handover no longer waits for anyone
PAGE_MAX = 20
_CONTROL = re.compile(r"[\u0000-\u0008\u000b-\u001f\u007f]")


class HandoverError(ValueError):
    """A refused write: `code` is the error code, `field` the request field it is about (None for the whole request)."""

    def __init__(self, code: str, field: str | None = None):
        super().__init__(code)
        self.code = code
        self.field = field


# ---------------------------------------------------------------- settings

def switch_on(conn: sqlite3.Connection) -> bool:
    """On only when the row says exactly "true" (the CR-SHIFT114 switch); missing, unreadable or anything else is OFF."""
    try:
        return (get_setting(conn, SWITCH, "false") or "false") == "true"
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
    """Free text as typed, minus what is not text: CR LF -> LF, control characters dropped (a tab reads as a space), Unicode NFC, ends trimmed."""
    s = unicodedata.normalize("NFC", text.replace("\r\n", "\n").replace("\r", "\n").replace("\t", " "))
    return _CONTROL.sub("", s).strip()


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


def is_pending(conn: sqlite3.Connection, row: sqlite3.Row | None, principal: Principal, now_ts: float) -> bool:
    """The latest handover waits for this reader: someone else wrote it, nobody read it yet, and it is at most PENDING_HOURS old."""
    if row is None or row["author_user_id"] == principal.user_id:
        return False
    if now_ts - epoch(row["created_at"]) > PENDING_HOURS * 3600:
        return False
    return not reads_of(conn, row["id"])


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
        "state": "read" if reads else "waiting",
        "read_by_me": read_by_me,
        "can_read": not mine and not read_by_me,
        "summary_available": hi >= now_ts - keep * 86400,
    }


def draft(conn: sqlite3.Connection, now_ts: float) -> dict[str, Any]:
    """Where the end-of-shift form starts: the shift began at the latest handover when that is between one minute and 72 hours ago, else
    `default_hours` back; the latest handover's open items are carried."""
    cfg = load(conn)
    last = latest(conn)
    now = int(now_ts)
    if last is not None and 60 <= now - epoch(last["created_at"]) <= shift_summary.MAX_HOURS * 3600:
        start, source = last["created_at"], "last_handover"
    else:
        start, source = iso_from_epoch(now - cfg["default_hours"] * 3600), "default"
    return {"from": start, "source": source, "default_hours": cfg["default_hours"], "items": texts(last["items_json"]) if last is not None else [],
            "previous_id": last["id"] if last is not None else None}


def page(conn: sqlite3.Connection, number: int, size: int) -> tuple[list[sqlite3.Row], int]:
    """One page of the history, newest first, and the total."""
    total = int(conn.execute("SELECT COUNT(*) FROM shift_handovers").fetchone()[0])
    rows = conn.execute("SELECT * FROM shift_handovers ORDER BY created_at DESC, rowid DESC LIMIT ? OFFSET ?", (size, (number - 1) * size)).fetchall()
    return rows, total


# ---------------------------------------------------------------- writes

def _who(principal: Principal) -> str:
    return (principal.display_name or principal.username or principal.user_id)[:120]


def create(conn: sqlite3.Connection, principal: Principal, *, start: str, notes: str, items: list[str], closed: list[str],
           previous_id: str | None, now_ts: float) -> sqlite3.Row:
    """Write a handover for the window [start, now). HandoverError: `moved` (another handover is the latest now), `closed` (a closed item
    that the previous handover did not hand on), `from` (a bad window: shift_summary.parse_window's rules - an instant with a zone, at
    least one minute, at most 72 hours)."""
    last = latest(conn)
    if (last["id"] if last is not None else None) != (previous_id or None):
        raise HandoverError("shift_handover_moved")
    carried = texts(last["items_json"]) if last is not None else []
    closed_clean = clean_items(closed)
    if any(c not in carried for c in closed_clean):
        raise HandoverError("validation", "closed")
    try:
        lo, hi = shift_summary.parse_window("custom", start, None, now_ts)
    except shift_summary.WindowError:
        raise HandoverError("validation", "from") from None
    open_items = [i for i in clean_items(items) if i not in closed_clean]  # an item named closed is not handed on as well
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


def audit_summary(conn: sqlite3.Connection, principal: Principal, row: sqlite3.Row) -> dict[str, int]:
    """The author's own summary of the handed-over window as the audit row keeps it: section key -> attention count (never a sentence or
    an entity; the counts are the author's, by the author's rights)."""
    lo, hi = int(epoch(row["window_from"])), int(epoch(row["window_to"]))
    model = shift_summary.build(conn, principal, lo, hi)
    return {s["key"]: s["attention"] for s in model["sections"]}
