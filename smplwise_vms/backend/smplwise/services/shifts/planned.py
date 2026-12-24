"""SHIFT-ROSTER-2820: "planned for the shift" - the rounds and the preventive work of the maintenance module that fall on the running shift, as the reader sees them there.

Reads only, and only what `maintenance.view` opens. The module plans by date: a task has no hour and no team, so none is told here."""
from __future__ import annotations

import datetime as dt
import json
import sqlite3
from typing import Any

from ...rbac import Principal
from ..maintenance import access, service
from ..timeutil import iso_utc
from .board import Board, Slot

KINDS = ("round", "preventive")  # a certificate or a supplier's document is no work of a shift
LIMIT = 50


def window(board: Board, mine: Slot | None, running: list[Slot]) -> dt.datetime:
    """Since when: the own shift; for a person who is not on, the earliest that runs, one day back at most; none runs = since midnight."""
    if mine is not None:
        return mine.a
    if running:
        return max(min(s.a for s in running), board.now - dt.timedelta(days=1))
    return board.now.astimezone(board.tz).replace(hour=0, minute=0, second=0, microsecond=0)


def _row(viewer: access.Viewer, task: sqlite3.Row, state: str, by: str | None, at: str | None) -> dict[str, Any]:
    place = service._place_out(viewer.conn, task)
    can = service.can(viewer, task) if state != "done" else {}
    return {"id": task["id"], "kind": task["kind"], "title": task["title"], "place_name": place["name"] if place else None, "due_day": task["due_date"] if state != "done" else None,
            "points": len(json.loads(task["checklist_json"] or "[]")), "state": state, "by_name": by, "at": at,
            "can_do": bool(can.get("start_round") or can.get("complete")), "link": service.task_route(task["id"])}


def view(conn: sqlite3.Connection, principal: Principal, board: Board, since: dt.datetime) -> dict[str, Any]:
    viewer = access.Viewer(conn, principal)
    if not access.module_on(conn) or access.VIEW not in viewer.anywhere:
        return {"available": False, "can_add": False, "items": [], "more": 0}
    first, today, marks = since.astimezone(board.tz).date().isoformat(), board.today.isoformat(), ",".join("?" * len(KINDS))
    done = [_row(viewer, r, "done", r["by"], r["at"]) for r in conn.execute(
        f"SELECT t.*, r.started_by_name AS by, r.finished_at AS at FROM maint_records r JOIN maint_tasks t ON t.id = r.task_id "
        f"WHERE r.status = 'done' AND r.finished_at >= ? AND t.kind IN ({marks}) ORDER BY r.finished_at, r.id", (iso_utc(since), *KINDS)).fetchall() if access.visible(viewer, r)]
    todo = [_row(viewer, r, "started" if r["at"] else "planned", r["by"], r["at"]) for r in conn.execute(
        f"SELECT t.*, r.started_by_name AS by, r.started_at AS at FROM maint_tasks t LEFT JOIN maint_records r ON r.task_id = t.id AND r.status = 'open' "
        f"WHERE t.deleted_at IS NULL AND t.active = 1 AND t.kind IN ({marks}) AND (t.due_date BETWEEN ? AND ? OR r.id IS NOT NULL) ORDER BY t.due_date, t.title, t.id",
        (*KINDS, first, today)).fetchall() if access.visible(viewer, r)]
    items = done + todo
    return {"available": True, "can_add": access.MANAGE in viewer.anywhere, "items": items[-LIMIT:], "more": max(0, len(items) - LIMIT)}
