"""SHIFT-ROSTER-2820, SHIFT-MAINTENANCE-2820: "planned for the shift" - the rounds and the preventive work of the maintenance module that fall on the running
shift, as the reader sees them there. Reads only.

Who sees a task here (the first that holds):
  * `maintenance.view` on its place: the task as before, with the link to the maintenance;
  * the person is on the running shift of the team that has to do it: its name, place, hour and checklist, and only until the shift ends;
  * the person runs the team it was given to: the same, so a task that found nobody on shift is seen by whoever can put somebody there.
Nobody else, and nothing more: no notes, supplier, files, history or other tasks. `_doer` is the one place that says who may carry a task out."""
from __future__ import annotations

import datetime as dt
import json
import sqlite3
from typing import Any

from ...rbac import Principal
from ..maintenance import access, service
from ..maintenance.duty import KINDS, Duty, moment
from ..timeutil import iso_utc, parse_utc
from .board import Board, Slot
from .rights import Rights

LIMIT = 50
Window = tuple[dt.datetime, dt.datetime]


def window(board: Board, mine: Slot | None, running: list[Slot]) -> Window:
    """[since, until): the own shift; for a person who is not on, the shifts that run, one day back at most; none runs = the local day."""
    if mine is not None:
        return mine.a, mine.b
    if running:
        return max(min(s.a for s in running), board.now - dt.timedelta(days=1)), max(s.b for s in running)
    midnight = board.now.astimezone(board.tz).replace(hour=0, minute=0, second=0, microsecond=0)
    return midnight, midnight + dt.timedelta(days=1)


def _doer(viewer: access.Viewer, task: sqlite3.Row, full: bool) -> bool:
    """May the reader carry the task out? By the rights of the maintenance only: being on shift shows a task and does not open it."""
    can = service.can(viewer, task) if full else {}
    return bool(can.get("start_round") or can.get("complete"))


class _Reader:
    def __init__(self, conn: sqlite3.Connection, principal: Principal, board: Board, rights: Rights, whole: Window):
        self.board, self.whole = board, whole
        self.viewer = access.Viewer(conn, principal)
        self.duty = Duty(conn, board)
        self.shift: dict[str, Window] = {}
        for tid in board.teams:
            slot, _next = board.around(tid)
            if slot is not None and rights.alive and rights.me in slot.people:
                self.shift[tid] = (slot.a, slot.b)
        self.runs = {t["id"] for t in board.teams.values() if rights.manages(t)}

    def sees(self, task: sqlite3.Row) -> tuple[bool, Window] | None:
        """(by the rights of the maintenance, the time that counts) or None."""
        if task["deleted_at"]:
            return None
        team = task["owner_team_id"]
        if access.visible(self.viewer, task):
            return True, self.whole
        if team in self.shift:
            return False, self.shift[team]
        return (False, self.whole) if team in self.runs else None

    def row(self, task: sqlite3.Row, state: str, full: bool, first: str) -> dict[str, Any]:
        place, done = service._place_out(self.viewer.conn, task), state == "done"
        steps = [i["label"] for i in json.loads(task["checklist_json"] or "[]")]
        when = moment(self.board.tz, task["due_date"], task["due_time"])
        late = not done and bool(task["due_date"]) and (when < self.board.now if when else task["due_date"] < first)
        return {"id": task["id"], "kind": task["kind"], "title": task["title"], "place_name": place["name"] if place else None, "due_day": None if done else task["due_date"],
                "time": task["due_time"], "overdue": late, "team": self.duty.head(task["owner_team_id"]) if task["owner_team_id"] else None,
                "unassigned": not done and self.duty.out(task)["unassigned"], "points": len(steps), "steps": [] if full else steps, "state": state, "by_name": task["by"], "at": task["at"],
                "can_do": not done and _doer(self.viewer, task, full), "link": service.task_route(task["id"]) if full else None}


def view(conn: sqlite3.Connection, principal: Principal, board: Board, rights: Rights, whole: Window) -> dict[str, Any]:
    if not access.module_on(conn):
        return {"available": False, "can_add": False, "items": [], "more": 0}
    me = _Reader(conn, principal, board, rights, whole)

    def day(at: dt.datetime) -> str:
        return at.astimezone(board.tz).date().isoformat()

    windows, marks, today = [whole, *me.shift.values()], ",".join("?" * len(KINDS)), board.today.isoformat()
    found: list[tuple[tuple[Any, ...], dict[str, Any]]] = []
    since = iso_utc(min(w[0] for w in windows))
    for r in conn.execute(f"SELECT t.*, r.started_by_name AS by, r.finished_at AS at, r.due_before AS was_due FROM maint_records r JOIN maint_tasks t ON t.id = r.task_id "
                          f"WHERE r.status = 'done' AND r.finished_at >= ? AND t.kind IN ({marks})", (since, *KINDS)).fetchall():
        seen = me.sees(r)
        if seen and r["at"] >= iso_utc(seen[1][0]):
            found.append(((1, moment(board.tz, r["was_due"], r["due_time"]) or parse_utc(r["at"]), r["id"]), me.row(r, "done", seen[0], "")))
    last = max(day(w[1]) for w in windows)
    for r in conn.execute(f"SELECT t.*, r.started_by_name AS by, r.started_at AS at FROM maint_tasks t LEFT JOIN maint_records r ON r.task_id = t.id AND r.status = 'open' "
                          f"WHERE t.deleted_at IS NULL AND t.active = 1 AND t.kind IN ({marks}) AND (t.due_date <= ? OR r.id IS NOT NULL)", (*KINDS, last)).fetchall():
        seen = me.sees(r)
        if not seen:
            continue
        full, (a, b) = seen
        when = moment(board.tz, r["due_date"], r["due_time"])
        # what is late from before the shift stays with the team it was given to; other late work is in the maintenance, as before
        falls = bool(r["due_date"]) and (bool(r["owner_team_id"]) or r["due_date"] >= day(a)) and (when < b if when else r["due_date"] <= today)
        if not (falls or r["at"]):
            continue
        x = me.row(r, "started" if r["at"] else "planned", full, day(a))
        hour = when or (parse_utc(r["at"]) if r["at"] else None)
        found.append(((0, r["due_date"], r["due_time"] or "", r["title"], r["id"]) if x["overdue"] else (1, hour, r["id"]) if hour else (2, r["due_date"], r["title"], r["id"]), x))
    items = [x for _key, x in sorted(found, key=lambda f: f[0])]
    more = max(0, len(items) - LIMIT)
    for x in [x for x in items if x["state"] == "done"][:more]:  # what waits comes before what is behind us
        items.remove(x)
    return {"available": access.VIEW in me.viewer.anywhere or bool(items), "can_add": access.MANAGE in me.viewer.anywhere, "items": items[:LIMIT], "more": more}
