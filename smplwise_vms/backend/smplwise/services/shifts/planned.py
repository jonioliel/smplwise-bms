"""SHIFT-ROSTER-2820, SHIFT-MAINTENANCE-2820: "planned for the shift" - the rounds and the preventive work of the maintenance module that fall on the running
shift, as the reader sees them there. Reads only.

Who sees a task here (the first that holds):
  * `maintenance.view` on its place: the task as before, with the link to the maintenance;
  * the person is on the running shift of the team that has to do it: its name, place, hour and checklist, and only until the shift ends;
  * the person runs the team it was given to: the same, so a task that found nobody on shift is seen by whoever can put somebody there - a day ahead.
Nobody else, and nothing more: no notes, supplier, files, history or other tasks. A person on that shift also does the task (`by_shift`,
services/shifts/tasks.py); `Reader.offers` is the one rule for both."""
from __future__ import annotations

import datetime as dt
import json
import sqlite3
from typing import Any

from ...rbac import Principal, authorize
from ..maintenance import access, service
from ..maintenance.duty import KINDS, Duty, covers, moment
from ..notify_visibility import principals_of
from ..timeutil import iso_utc, parse_utc
from .board import Board, Slot
from .reminded import lent
from .rights import Rights

LIMIT = 50
AHEAD = dt.timedelta(days=1)  # how early whoever runs a team is shown that nobody will be there
Window = tuple[dt.datetime, dt.datetime]


def window(board: Board, mine: Slot | None, running: list[Slot]) -> Window:
    """[since, until): the own shift; for a person who is not on, the shifts that run, one day back at most; none runs = the local day."""
    if mine is not None:
        return mine.a, mine.b
    if running:
        return max(min(s.a for s in running), board.now - dt.timedelta(days=1)), max(s.b for s in running)
    midnight = board.now.astimezone(board.tz).replace(hour=0, minute=0, second=0, microsecond=0)
    return midnight, midnight + dt.timedelta(days=1)


class Reader:
    def __init__(self, conn: sqlite3.Connection, principal: Principal, board: Board, rights: Rights, whole: Window | None = None):
        self.principal, self.board, self.whole = principal, board, whole or window(board, None, [])
        self.viewer = access.Viewer(conn, principal)
        self.duty = Duty(conn, board, principal, rights)
        self.shift: dict[str, Window] = {}
        self.began: dict[str, tuple[dt.date, dt.date]] = {}  # the first and the last day the own parts that run began on
        for tid in board.teams:
            own = [s for s in board.running(tid) if rights.me in s.people] if rights.alive else []  # with overlapping hours, every part the person is in
            if own:
                self.shift[tid] = (min(s.a for s in own), max(s.b for s in own))
                self.began[tid] = (min(s.day for s in own), max(s.day for s in own))
        self.runs = {t["id"] for t in board.teams.values() if rights.manages(t)}
        self.untold: dict[tuple[Any, ...], bool] = {}

    def sees(self, task: sqlite3.Row) -> tuple[bool, Window] | None:
        """(by the rights of the maintenance, the time that counts) or None."""
        if task["deleted_at"]:
            return None
        team = task["owner_team_id"]
        if access.visible(self.viewer, task):
            return True, self.whole
        if (team not in self.shift and team not in self.runs) or not self.lends(task, access.VIEW):
            return None
        return False, self.shift.get(team, self.whole)

    def lends(self, task: sqlite3.Row, *permissions: str) -> bool:
        """May being in the team stand in for a right that is missing? Only for a task the team does at its place, and only for a right nobody gave: a right
        that was denied to the person on purpose, or that a demo closed, stays closed."""
        return covers(self.board.teams[task["owner_team_id"]], task) and all(
            (d := authorize(self.viewer.conn, self.principal, p, access.target_of(task))).allowed or d.reason == "no_binding" for p in permissions)

    def day(self, at: dt.datetime) -> str:
        return at.astimezone(self.board.tz).date().isoformat()

    def falls(self, task: sqlite3.Row, w: Window, own: bool = False) -> bool:
        """Is it for these hours? What is late from before them stays with the team it was given to; other late work is in the maintenance, as before.
        `own`: asked for the shift the person is on. Without an hour it is then of the shift that began on its day or later: at 00:30 the task of the new day
        is not of the shift that began the evening before."""
        when = moment(self.board.tz, task["due_date"], task["due_time"])
        return bool(task["due_date"]) and (bool(task["owner_team_id"]) or task["due_date"] >= self.day(w[0])) and (
            when < w[1] if when else task["due_date"] <= (self.began[task["owner_team_id"]][1] if own else self.board.today).isoformat())

    def nobody(self, task: sqlite3.Row) -> bool:
        """The hour is within a day, nobody will be on shift then, and the reader can put somebody there."""
        when = moment(self.board.tz, task["due_date"], task["due_time"])
        return task["owner_team_id"] in self.runs and when is not None and when < self.board.now + AHEAD and self.duty.on(task) == []

    def offers(self, task: sqlite3.Row) -> bool:
        """May the person do it because of being on shift now? A round that began is offered until it is finished."""
        w = self.shift.get(task["owner_team_id"]) if task["owner_team_id"] else None
        if w is None or task["deleted_at"] or not task["active"] or task["kind"] not in KINDS or not self.lends(task, access.VIEW, access.PERFORM):
            return False
        return self.falls(task, w, own=True) or self.viewer.conn.execute("SELECT 1 FROM maint_records WHERE task_id = ? AND kind = 'run' AND status = 'open'", (task["id"],)).fetchone() is not None

    def no_reminder(self, task: sqlite3.Row) -> bool:
        """Is there somebody in the team whom the notification centre does not let a reminder of this task through to? For whoever runs the team."""
        team = task["owner_team_id"]
        if team not in self.runs or not access.reminders_enabled(self.viewer.conn):
            return False
        key = (team, access.target_of(task))
        if key not in self.untold:
            conn, people = self.viewer.conn, principals_of(self.viewer.conn, self.board.members[team])
            told = self.board.settings["tasks"]["remind_workers"] and covers(self.board.teams[team], task)
            self.untold[key] = any(not access.visible(access.Viewer(conn, p), task) and not (told and lent(conn, p, task)) for p in people.values())
        return self.untold[key]

    def row(self, task: sqlite3.Row, state: str, full: bool, first: str) -> dict[str, Any]:
        place, done = service._place_out(self.viewer.conn, task), state == "done"
        steps = [i["label"] for i in json.loads(task["checklist_json"] or "[]")]
        when = moment(self.board.tz, task["due_date"], task["due_time"])
        can = service.can(self.viewer, task) if full and not done else {}
        own = bool(can.get("start_round") or can.get("complete"))
        by_shift = not done and not own and (task["kind"] != "round" or bool(steps)) and self.offers(task)
        late = not done and bool(task["due_date"]) and (when < self.board.now if when else task["due_date"] < first)
        return {"id": task["id"], "kind": task["kind"], "title": task["title"], "place_name": place["name"] if place else None, "due_day": None if done else task["due_date"],
                "time": task["due_time"], "overdue": late, "team": self.duty.head(task["owner_team_id"]) if task["owner_team_id"] else None,
                "unassigned": not done and self.duty.out(task)["unassigned"], "points": len(steps), "steps": steps if by_shift or not full else [], "state": state, "by_name": task["by"], "at": task["at"],
                "can_do": own or by_shift, "by_shift": by_shift, "link": service.task_route(task["id"]) if full else None,
                "no_reminder": not done and self.no_reminder(task)}


def view(conn: sqlite3.Connection, principal: Principal, board: Board, rights: Rights, whole: Window) -> dict[str, Any]:
    if not access.module_on(conn):
        return {"available": False, "can_add": False, "items": [], "more": 0}
    me = Reader(conn, principal, board, rights, whole)
    windows, marks = [whole, *me.shift.values()], ",".join("?" * len(KINDS))
    found: list[tuple[tuple[Any, ...], dict[str, Any]]] = []
    since = iso_utc(min(w[0] for w in windows))
    for r in conn.execute(f"SELECT t.*, COALESCE(r.finished_by_name, r.started_by_name) AS by, r.finished_at AS at, r.due_before AS was_due FROM maint_records r JOIN maint_tasks t ON t.id = r.task_id "
                          f"WHERE r.status = 'done' AND r.finished_at >= ? AND t.kind IN ({marks})", (since, *KINDS)).fetchall():
        seen = me.sees(r)
        if seen and r["at"] >= iso_utc(seen[1][0]):
            found.append(((1, moment(board.tz, r["was_due"], r["due_time"]) or parse_utc(r["at"]), r["id"]), me.row(r, "done", seen[0], "")))
    last = max(me.day(t) for t in [*(w[1] for w in windows), *([board.now + AHEAD] if me.runs else [])])
    for r in conn.execute(f"SELECT t.*, r.started_by_name AS by, r.started_at AS at FROM maint_tasks t LEFT JOIN maint_records r ON r.task_id = t.id AND r.status = 'open' "
                          f"WHERE t.deleted_at IS NULL AND t.active = 1 AND t.kind IN ({marks}) AND (t.due_date <= ? OR r.id IS NOT NULL)", (*KINDS, last)).fetchall():
        seen = me.sees(r)
        if not seen:
            continue
        full, w = seen
        when = moment(board.tz, r["due_date"], r["due_time"])
        if not (me.falls(r, w, own=not full and r["owner_team_id"] in me.shift) or r["at"] or me.nobody(r)):
            continue
        x = me.row(r, "started" if r["at"] else "planned", full, me.day(w[0]))
        hour = when or (parse_utc(r["at"]) if r["at"] else None)
        found.append(((0, r["due_date"], r["due_time"] or "", r["title"], r["id"]) if x["overdue"] else (1, hour, r["id"]) if hour else (2, r["due_date"], r["title"], r["id"]), x))
    items = [x for _key, x in sorted(found, key=lambda f: f[0])]
    more = max(0, len(items) - LIMIT)
    for x in [x for x in items if x["state"] == "done"][:more]:  # what waits comes before what is behind us
        items.remove(x)
    return {"available": access.VIEW in me.viewer.anywhere or bool(items), "can_add": access.MANAGE in me.viewer.anywhere, "items": items[:LIMIT], "more": more}
