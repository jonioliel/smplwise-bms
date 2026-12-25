"""SHIFT-MAINTENANCE-2820: a person of the running shift carries out a task of the own team without a right to the maintenance (owner, 2026-12-24).

The grant is computed here for one task and one call and is never stored. All of it must hold at that moment, inside the transaction of the write:
the shift area and the maintenance are on, the user is active and is in a running slot of the team, the team is open and does this place, the maintenance was not denied to the user on purpose, and the task is one
that the page of the shift offers now (planned.Reader.falls). So it ends with the shift, with a replacement and with a disabled user, also in the middle of
a round; the next shift goes on with the same round. The backup and the manager get nothing here by being that.

Every refusal is the same 404, and it is written in the audit log when the task exists. The work itself is done by services/maintenance/service.py, by
its rules; what goes out is built here field by field, so notes, supplier, files, history, tickets and other tasks are never in an answer."""
from __future__ import annotations

import datetime as dt
import json
import sqlite3
from typing import Any

from ...audit import audit
from ...errors import ApiError
from ..maintenance import access, service
from . import planned
from .rights import not_found

RUN = "maintenance.run.answer"


class ByShift(access.Viewer):
    """The maintenance through one task: seeing and performing it, and no other permission and no other task."""

    def __init__(self, conn: sqlite3.Connection, principal: Any, task_id: str, team_id: str, began: dt.date):
        super().__init__(conn, principal)
        self.task_id, self.mark, self.began = task_id, {"by_shift_of_team": team_id}, began
        self._anywhere = frozenset()

    def holds(self, permission: str, target: tuple[str, str]) -> bool:
        return False

    def holds_on(self, permission: str, row: Any) -> bool:
        return row["id"] == self.task_id and permission in (access.VIEW, access.PERFORM)

    def work_day(self, task: Any, day: dt.date) -> dt.date:
        """A shift that ends after midnight did the work of the day it began on; the task of the new day stays for the next shift. An hour says it by itself."""
        return day if task["due_time"] else min(day, self.began)

    def writes(self, run: Any, task: Any) -> bool:
        return self.holds_on(access.PERFORM, task)  # the next shift goes on with the round of the one before


def grant(ctx: Any, task_id: str, action: str, rid: str | None) -> tuple[ByShift, sqlite3.Row]:
    row = ctx.conn.execute("SELECT * FROM maint_tasks WHERE id = ?", (task_id,)).fetchone()
    if row is None:
        raise not_found()
    team = ctx.board.teams.get(row["owner_team_id"]) if row["owner_team_id"] else None
    if team is not None and access.module_on(ctx.conn) and (reader := planned.Reader(ctx.conn, ctx.principal, ctx.board, ctx.rights)).offers(row):
        return ByShift(ctx.conn, ctx.principal, row["id"], team["id"], reader.began[team["id"]][0]), row
    audit(ctx.conn, actor=ctx.principal, action=action, decision="denied", resource_type="maint_task", resource_id=row["id"], reason="not_on_shift", request_id=rid)
    raise not_found()


def _of_run(ctx: Any, run_id: str, action: str, rid: str | None) -> ByShift:
    r = ctx.conn.execute("SELECT task_id FROM maint_records WHERE id = ? AND kind = 'run'", (run_id,)).fetchone()
    if r is None:
        raise not_found()
    return grant(ctx, r["task_id"], action, rid)[0]


def _out(conn: sqlite3.Connection, run_id: str) -> dict[str, Any]:
    r = conn.execute("SELECT r.*, t.title FROM maint_records r JOIN maint_tasks t ON t.id = r.task_id WHERE r.id = ?", (run_id,)).fetchone()
    return {"id": r["id"], "task_id": r["task_id"], "title": r["title"], "status": r["status"], "started_by_name": r["started_by_name"], "started_at": r["started_at"], "revision": r["revision"],
            "checklist": [{"key": i["key"], "label": i["label"], "kind": i.get("kind", "check"), "required": bool(i.get("required", True)), "min": i.get("min"), "max": i.get("max")}
                          for i in json.loads(r["checklist_json"] or "[]")],
            "answers": {k: {"ok": a.get("ok"), "value": a.get("value"), "note": a.get("note") or "", "at": a.get("at")} for k, a in json.loads(r["answers_json"] or "{}").items()}}


def begin(ctx: Any, task_id: str, rid: str | None) -> dict[str, Any]:
    """Start the round, or go on with the one that is open."""
    viewer, row = grant(ctx, task_id, "maintenance.run.start", rid)
    found = ctx.conn.execute("SELECT id FROM maint_records WHERE task_id = ? AND kind = 'run' AND status = 'open'", (row["id"],)).fetchone()
    if found is None:
        return _out(ctx.conn, service.start_run(viewer, row["id"], rid)["id"])
    audit(ctx.conn, actor=ctx.principal, action="maintenance.run.continue", decision="allowed", resource_type="maint_task", resource_id=row["id"], request_id=rid,
          details={"run_id": found["id"], **viewer.mark})
    return _out(ctx.conn, found["id"])


def answer(ctx: Any, run_id: str, body: dict[str, Any], rid: str | None) -> dict[str, Any]:
    service.save_answers(_of_run(ctx, run_id, RUN, rid), run_id, body, rid)
    return _out(ctx.conn, run_id)


def finish(ctx: Any, run_id: str, body: dict[str, Any], rid: str | None) -> dict[str, Any]:
    service.finish_run(_of_run(ctx, run_id, "maintenance.run.finish", rid), run_id, body, rid)
    return _out(ctx.conn, run_id)


def done(ctx: Any, task_id: str, due_day: str | None, rid: str | None) -> dict[str, Any]:
    """A preventive task is done, now; another day, a note or a next date are for the maintenance. `due_day`: the day the reader saw, so that a second mark
    does not close the next occurrence too."""
    viewer, row = grant(ctx, task_id, "maintenance.task.complete", rid)
    if row["kind"] != "preventive":
        raise ApiError(409, "use_round_run", "סבב מבוצע דרך התחלת סבב.")
    if due_day is not None and due_day != row["due_date"]:
        raise ApiError(409, "task_moved", "המשימה כבר סומנה כבוצעה, והמועד הבא שלה נקבע.")
    service.complete(viewer, row["id"], {}, rid)
    return {"ok": True}
