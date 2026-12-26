"""SHIFT-TASK-NOBODY-2820: the manager of a team hears that nobody will be on shift at the hour of a maintenance task of that team (owner, 2026-12-25; the
setting `tasks.tell_nobody`).

One notice for a task, its hour and the manager, from a day ahead. Which notices should stand is computed anew on every pass and compared with those that are
open, so nothing more is kept: a notice ends when somebody is put there, when the task is done, begun, moved, paused or given to somebody else, and when the
team, the area, the maintenance or the setting is closed. It stays open while the task is late and still nobody is there. A task whose hour was long behind
us before anybody was told says nothing, so an upgrade does not speak of old tasks.

The manager needs no right to the maintenance, and gets none: the notice has the name of the task, the hour and the team, as the page of the shift shows them
(services/shifts/planned.py), and leads to the board. Whoever was denied the maintenance on purpose is not told, by the same rule as there."""
from __future__ import annotations

import datetime as dt
import sqlite3
from typing import Any

from ...db import Database
from ...rbac import authorize
from ...test_reset import register_reset
from ..janitors import Every
from ..maintenance import access
from ..maintenance.duty import KINDS, Duty, covers, moment
from ..notify_visibility import principals_of
from ..values import clip
from . import clock
from .board import Board

SOURCE = "shift.task_nobody"
AHEAD = dt.timedelta(days=1)
GRACE = dt.timedelta(hours=1)  # somebody fell ill just before the hour: still worth a word
_PASS = Every(60.0)


def _hour(board: Board, row: sqlite3.Row) -> dt.datetime | None:
    return moment(board.tz, row["due_date"], row["due_time"])


def _near(board: Board, row: sqlite3.Row) -> bool:
    """Is it time to say it? A task without an hour: today or tomorrow."""
    when = _hour(board, row)
    if when is not None:
        return board.now - GRACE <= when < board.now + AHEAD
    return board.today.isoformat() <= row["due_date"] <= (board.today + AHEAD).isoformat()


def _was_there(board: Board, row: sqlite3.Row) -> bool:
    """The hour is behind us, and somebody was on shift then: the task was not done, but not for want of people."""
    when = _hour(board, row)
    return when is not None and when < board.now and any(u in board.active for s in board.running(row["owner_team_id"], when) for u in s.people)


def _nobody(board: Board, duty: Duty, row: sqlite3.Row) -> bool:
    """Without an hour, a day on which somebody works, or worked, is not "nobody": the shift had its chance."""
    if row["due_time"] or row["due_date"] < board.today.isoformat():
        return duty.on(row) == []
    day = dt.date.fromisoformat(row["due_date"])
    return not any(u in board.active for s in board.slots(row["owner_team_id"], day, day) for u in s.people)


def _may_know(conn: sqlite3.Connection, user_id: str, row: sqlite3.Row) -> bool:
    p = principals_of(conn, [user_id]).get(user_id)
    if p is None:
        return False
    d = authorize(conn, p, access.VIEW, access.target_of(row))
    return d.allowed or d.reason == "no_binding"


def _on(conn: sqlite3.Connection) -> bool:
    from ..notify_policy import get_policy
    from . import settings

    st, policy = settings.load(conn), get_policy(conn, SOURCE)
    return bool(st["enabled"] and st["tasks"]["tell_nobody"] and access.module_on(conn) and policy and policy["enabled"])


def _signal(board: Board, key: str, team: dict[str, Any], row: sqlite3.Row) -> Any:
    from ..notify import Signal

    day = dt.date.fromisoformat(row["due_date"])
    sunday = day - dt.timedelta(days=day.isoweekday() % 7)
    when = f"{day.day}.{day.month}" + (f" {row['due_time']}" if row["due_time"] else "")
    boss = team["manager_user_id"]
    return Signal(source=SOURCE, subject_kind="session", subject_id=boss, initiator_user_id=boss, dedupe_key=key, link=f"#/shift/board?from={sunday.isoformat()}",
                  params={"name": clip(row["title"], 80), "when": when, "team": team["name"]})


def changes(conn: sqlite3.Connection) -> tuple[list[Any], list[str]]:
    """(the notices to open, the keys of those that are over). Reads only."""
    told = {r[0] for r in conn.execute("SELECT dedupe_key FROM notifications WHERE source = ? AND state != 'resolved'", (SOURCE,)).fetchall()}
    marks = ",".join("?" * len(KINDS))
    rows = conn.execute(f"SELECT t.* FROM maint_tasks t WHERE t.owner_team_id IS NOT NULL AND t.due_date IS NOT NULL AND t.deleted_at IS NULL AND t.active = 1 AND t.kind IN ({marks}) "
                        "AND NOT EXISTS (SELECT 1 FROM maint_records r WHERE r.task_id = t.id AND r.status = 'open') AND t.due_date <= ? ORDER BY t.due_date, t.due_time, t.id",
                        (*KINDS, (clock.now_utc() + 2 * AHEAD).date().isoformat())).fetchall() if _on(conn) else []
    since, spoken = (clock.now_utc() - 2 * AHEAD).date().isoformat(), {k.split(":")[1] for k in told}
    rows = [r for r in rows if r["due_date"] >= since or r["id"] in spoken]  # the board is loaded only for a task of these days
    stand: dict[str, Any] = {}
    if rows:
        board = Board(conn)
        duty = Duty(conn, board)
        for row in rows:
            team = board.teams.get(row["owner_team_id"])
            if team is None or not covers(team, row):
                continue
            key = f"{SOURCE}:{row['id']}:{row['due_date']}:{row['due_time'] or ''}:{team['manager_user_id']}"
            if (key in told or (_near(board, row) and not _was_there(board, row))) and _nobody(board, duty, row) and _may_know(conn, team["manager_user_id"], row):
                stand[key] = _signal(board, key, team, row)
    return [s for k, s in stand.items() if k not in told], sorted(told - set(stand))


def janitor(db: Database) -> None:
    from .. import notify

    if not _PASS.due():
        return
    with db.connection(mode="read", label="shift.nobody.peek") as conn:
        if not any(changes(conn)):
            return
    with db.connection(label="shift.nobody") as conn:
        opened, over = changes(conn)
        for key in over:
            notify.emit(conn, notify.Signal(source=SOURCE, subject_kind="session", subject_id="", dedupe_key=key, resolve=True))
        for signal in opened:
            notify.emit(conn, signal)


register_reset(__name__, ("_PASS",), _PASS.reset)
