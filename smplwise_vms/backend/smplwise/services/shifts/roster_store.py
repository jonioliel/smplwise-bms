"""The statements of routers/shift_roster.py and routers/shift_events.py (CR-ROUTER-SQL-2450: a router holds no SQL). Nothing is judged here."""
from __future__ import annotations

import datetime as dt
import json
import sqlite3
from collections.abc import Iterable, Sequence
from typing import Any

SAVE = "shift_save"


def _marks(ids: Sequence[str]) -> str:
    return ",".join("?" * len(ids))


def save_begin(conn: sqlite3.Connection) -> None:
    conn.execute(f"SAVEPOINT {SAVE}")


def save_end(conn: sqlite3.Connection, undo: bool) -> None:
    if undo:
        conn.execute(f"ROLLBACK TO {SAVE}")
    conn.execute(f"RELEASE {SAVE}")


def building_name(conn: sqlite3.Connection, building_id: str) -> str | None:
    r = conn.execute("SELECT name FROM buildings WHERE id = ?", (building_id,)).fetchone()
    return r[0] if r else None


def building_there(conn: sqlite3.Connection, building_id: str) -> bool:
    return conn.execute("SELECT 1 FROM buildings WHERE id = ? AND deleted_at IS NULL", (building_id,)).fetchone() is not None


def open_events(conn: sqlite3.Connection, team_ids: Sequence[str]) -> int:
    return int(conn.execute(f"SELECT COUNT(*) FROM shift_events WHERE state = 'open' AND team_id IN ({_marks(team_ids)})", list(team_ids)).fetchone()[0])


def swaps_asked_of(conn: sqlite3.Connection, user_id: str, since: dt.date, team_ids: Sequence[str]) -> list[dict[str, Any]]:
    return [dict(r) for r in conn.execute(f"SELECT * FROM shift_swaps WHERE state = 'waiting' AND to_user_id = ? AND day >= ? AND team_id IN ({_marks(team_ids)}) ORDER BY day, created_at, id LIMIT 50",
                                          (user_id, since.isoformat(), *team_ids)).fetchall()]


def swaps_between(conn: sqlite3.Connection, team_ids: Sequence[str], days: tuple[str, str]) -> list[dict[str, Any]]:
    return [dict(r) for r in conn.execute(f"SELECT * FROM shift_swaps WHERE team_id IN ({_marks(team_ids)}) AND day BETWEEN ? AND ? ORDER BY created_at DESC, id LIMIT 200",
                                          (*team_ids, *days)).fetchall()]


def swap(conn: sqlite3.Connection, swap_id: str) -> dict[str, Any] | None:
    r = conn.execute("SELECT * FROM shift_swaps WHERE id = ?", (swap_id,)).fetchone()
    return dict(r) if r else None


def cancel_swap(conn: sqlite3.Connection, swap_id: str, stamp: str) -> bool:
    """False: somebody answered or withdrew it first."""
    return conn.execute("UPDATE shift_swaps SET state = 'cancelled', answered_at = ? WHERE id = ? AND state = 'waiting'", (stamp, swap_id)).rowcount == 1


def absence(conn: sqlite3.Connection, absence_id: str) -> sqlite3.Row | None:
    return conn.execute("SELECT * FROM shift_absences WHERE id = ? AND cancelled_at IS NULL", (absence_id,)).fetchone()


def add_team(conn: sqlite3.Connection, team_id: str, *, name: str, scope: tuple[str, str], kinds: Iterable[str], manager: str | None, backup: str | None, take_minutes: int | None, stamp: str, by: str) -> None:
    conn.execute("INSERT INTO shift_teams(id, name, scope_type, scope_id, kinds_json, manager_user_id, backup_user_id, take_minutes, created_at, created_by, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                 (team_id, name, *scope, json.dumps(kinds), manager, backup, take_minutes, stamp, by, stamp))


def set_team(conn: sqlite3.Connection, team_id: str, sets: dict[str, Any]) -> None:
    """`sets`: column -> value; the columns are the router's own words, never the request's."""
    conn.execute(f"UPDATE shift_teams SET {', '.join(f'{k} = ?' for k in sets)} WHERE id = ?", (*sets.values(), team_id))


def close_team(conn: sqlite3.Connection, team_id: str, stamp: str) -> None:
    conn.execute("UPDATE shift_teams SET closed_at = ? WHERE id = ?", (stamp, team_id))
    conn.execute("UPDATE shift_swaps SET state = 'cancelled', answered_at = ? WHERE team_id = ? AND state = 'waiting'", (stamp, team_id))


def event_has_photo(conn: sqlite3.Connection, event_id: str) -> None:
    conn.execute("UPDATE shift_events SET photo = 1, revision = revision + 1 WHERE id = ?", (event_id,))


def handed_over(conn: sqlite3.Connection, team_id: str, day: Any, part: Any) -> bool:
    return conn.execute("SELECT 1 FROM shift_team_handovers WHERE team_id = ? AND day = ? AND part = ?", (team_id, day, part)).fetchone() is not None


def link_events(conn: sqlite3.Connection, handover_id: Any, event_ids: Iterable[str]) -> None:
    conn.executemany("INSERT INTO shift_handover_events(handover_id, event_id) VALUES (?,?)", [(handover_id, e) for e in event_ids])
