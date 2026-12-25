"""SHIFT-ROSTER-2820: the end of a team's shift, by whoever is on it (docs/changes/SHIFT-AREA-2820.md, "The end of a shift").

The handover of the site (`services/shift_handover.py`) is one chain with free text about everything, behind `reports.shift`. A worker of a team needs none of
it: they leave words for the next shift of their own team, with the events that stay open. This row is read by whoever reads the team, and by nobody else."""
from __future__ import annotations

import datetime as dt
import sqlite3
from typing import Any

from ...db import new_id
from .. import shift_handover as site
from ..timeutil import iso_utc, parse_utc
from .board import Board, Slot
from .rights import Rights

SLOTS_SHOWN, ROWS_SHOWN = 2, 50


def of_site(conn: sqlite3.Connection, rights: Rights) -> bool:
    """May they write the handover of the whole site, as before the area."""
    return site.switch_on(conn) and site.site_wide(conn, rights.principal)


def slot_of(board: Board, rights: Rights, team: dict[str, Any], whole_site: bool) -> Slot | None:
    """The slot of the team this person may end now: their own while they are in it, and for the manager and who is authorised the one that runs."""
    if not rights.alive:
        return None
    running = board.running(team["id"])
    mine = min((s for s in running if rights.me in s.people), key=lambda s: s.b, default=None)
    if rights.manages(team):
        return mine or max(running, key=lambda s: s.a, default=None)
    return mine if board.settings["end_by"] == "on_shift" or whole_site else None


def write(conn: sqlite3.Connection, board: Board, team: dict[str, Any], slot: Slot, me: str, notes: str, left: list[str], handover_id: str | None) -> dict[str, Any]:
    last = conn.execute("SELECT MAX(at) FROM shift_team_handovers WHERE by_user_id = ?", (me,)).fetchone()[0]
    if last is not None and (board.now - parse_utc(last)).total_seconds() < site.MIN_GAP_S:
        raise site.HandoverError("shift_handover_too_soon")
    hid, head = new_id(), board.slot_head(slot)
    conn.execute("INSERT INTO shift_team_handovers(id, team_id, day, part, part_name, by_user_id, at, notes, handover_id) VALUES (?,?,?,?,?,?,?,?,?)",
                 (hid, team["id"], head["day"], head["part"], head["part_name"], me, iso_utc(board.now), site.clean_notes(notes)[:site.NOTES_MAX], handover_id))
    conn.executemany("INSERT INTO shift_handover_events(handover_id, event_id) VALUES (?,?)", [(hid, e) for e in left])
    return dict(conn.execute("SELECT * FROM shift_team_handovers WHERE id = ?", (hid,)).fetchone())


def recent(conn: sqlite3.Connection, board: Board, team_id: str) -> list[dict[str, Any]]:
    """What was left for the people of now, newest first, as long as a handover of the site waits: every handover of the last two slots that were ended.
    Of both people who end one shift, and also of the shift before: somebody who ends early, with no words, hides nothing."""
    rows = [dict(r) for r in conn.execute("SELECT * FROM shift_team_handovers WHERE team_id = ? AND at >= ? ORDER BY at DESC, rowid DESC",
                                          (team_id, iso_utc(board.now - dt.timedelta(hours=site.PENDING_HOURS)))).fetchall()]
    slots = list(dict.fromkeys((r["day"], r["part"]) for r in rows))[:SLOTS_SHOWN]
    return [r for r in rows if (r["day"], r["part"]) in slots][:ROWS_SHOWN]


def view(conn: sqlite3.Connection, board: Board, row: dict[str, Any], me: str) -> dict[str, Any]:
    """For a reader of the team; the caller has checked that."""
    left = conn.execute("SELECT e.id, e.title, e.state FROM shift_handover_events h JOIN shift_events e ON e.id = h.event_id WHERE h.handover_id = ? AND e.team_id = ? ORDER BY e.at DESC, e.id",
                        (row["id"], row["team_id"])).fetchall()
    return {**{k: row[k] for k in ("id", "team_id", "day", "part", "part_name", "at", "notes")}, "by": board.person(row["by_user_id"], me), "open_events": [dict(e) for e in left]}


def prune(conn: sqlite3.Connection, stamp: str) -> None:
    conn.execute("DELETE FROM shift_handover_events WHERE handover_id IN (SELECT id FROM shift_team_handovers WHERE at < ?)", (stamp,))
    conn.execute("DELETE FROM shift_team_handovers WHERE at < ?", (stamp,))
