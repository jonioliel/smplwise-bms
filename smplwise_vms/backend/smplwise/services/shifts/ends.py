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
GRACE = dt.timedelta(minutes=60)  # after the end of a slot: only to hand it over, by who was in it, while nobody did


def of_site(conn: sqlite3.Connection, rights: Rights) -> bool:
    """May they write the handover of the whole site, as before the area."""
    return site.switch_on(conn) and site.site_wide(conn, rights.principal)


def slots_of(board: Board, rights: Rights, team: dict[str, Any], whole_site: bool) -> list[Slot]:
    """The slots of the team this person may end now, the likely one first: one of theirs that just ended and was not handed over, the one they are in, and for the
    manager and who is authorised every one that runs."""
    if not rights.alive:
        return []
    running, manages = board.running(team["id"]), rights.manages(team)
    mine: list[Slot] = []
    if manages or board.settings["end_by"] == "on_shift" or whole_site:
        near = [s for s in board.slots(team["id"], board.today - dt.timedelta(days=2), board.today) if rights.me in s.people]
        mine = [s for s in near if s.b <= board.now < s.b + GRACE and not handed_over(board.conn, s)] + sorted((s for s in near if s in running), key=lambda s: s.b)
    return mine + sorted((s for s in running if s not in mine), key=lambda s: s.a, reverse=True) if manages else mine


def handed_over(conn: sqlite3.Connection, slot: Slot) -> bool:
    return conn.execute("SELECT 1 FROM shift_team_handovers WHERE team_id = ? AND day = ? AND part = ? LIMIT 1", slot.key).fetchone() is not None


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
