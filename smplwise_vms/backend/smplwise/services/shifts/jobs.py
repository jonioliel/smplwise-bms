"""SHIFT-ROSTER-2820: what the housekeeping forgets - closed events, handovers of teams, answered swaps and one-slot changes older than the handovers' history (`keep_days`)."""
from __future__ import annotations

import datetime as dt
import sqlite3
from pathlib import Path

from ...db import Database
from ...test_reset import register_reset
from .. import shift_handover
from ..janitors import Every
from ..timeutil import iso_utc
from . import clock, ends
from .events import photo_path

_PASS = Every(3600.0)


def prune(conn: sqlite3.Connection, data_dir: Path) -> int:
    """The number of events forgotten. A version of a pattern goes only when a later one was already in force at the limit, so every kept day still has its hours."""
    limit = clock.now_utc() - dt.timedelta(days=shift_handover.load(conn)["keep_days"])
    stamp, day = iso_utc(limit), limit.date().isoformat()
    old = [r[0] for r in conn.execute("SELECT id FROM shift_events WHERE state = 'done' AND closed_at < ?", (stamp,)).fetchall()]
    conn.executemany("DELETE FROM shift_handover_events WHERE event_id = ?", [(i,) for i in old])
    conn.executemany("DELETE FROM shift_events WHERE id = ?", [(i,) for i in old])
    ends.prune(conn, stamp)
    for table in ("shift_slots", "shift_slot_people", "shift_swaps"):
        conn.execute(f"DELETE FROM {table} WHERE day < ?", (day,))
    conn.execute("DELETE FROM shift_absences WHERE to_day < ?", (day,))
    conn.execute("DELETE FROM shift_patterns WHERE EXISTS (SELECT 1 FROM shift_patterns n WHERE n.team_id = shift_patterns.team_id AND n.from_day > shift_patterns.from_day AND n.from_day <= ?)", (day,))
    for i in old:
        photo_path(data_dir, i).unlink(missing_ok=True)
    return len(old)


def janitor(db: Database, settings) -> int | None:
    if not _PASS.due():
        return None
    with db.connection(mode="read", label="shift.peek") as conn:
        if conn.execute("SELECT 1 FROM shift_teams LIMIT 1").fetchone() is None:
            return None  # never used: no write lock is taken
    with db.connection(label="shift.prune") as conn:
        return prune(conn, settings.data_dir)


register_reset(__name__, ("_PASS",), _PASS.reset)
