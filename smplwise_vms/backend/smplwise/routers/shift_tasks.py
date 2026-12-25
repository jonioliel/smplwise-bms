"""SHIFT-MAINTENANCE-2820 (docs/changes/SHIFT-MAINTENANCE-2820.md): the person of the running shift does the tasks of the own team.

Four writes and nothing to read: the list is `planned` of GET /shift/now. Who may is judged on every call by services/shifts/tasks.py, inside the call's
own transaction; a refusal is the uniform 404. Nothing here operates a device."""
from __future__ import annotations

import sqlite3
from typing import Annotated, Any

from fastapi import APIRouter, Depends, Path, Request
from pydantic import BaseModel, ConfigDict, Field, StrictInt

from ..auth import current_principal, get_conn
from ..rbac import Principal
from ..services.maintenance import model
from ..services.shifts import tasks
from ..wire import shift_tasks as W
from ..wire import wire
from ._common import rid as _rid
from .shift_roster import Ctx

router = APIRouter()
Id = Annotated[str, Path(pattern=r"^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$")]


class _In(BaseModel):
    model_config = ConfigDict(extra="forbid")


class AnswersIn(_In):
    answers: dict[str, dict[str, Any]] = Field(max_length=model.CHECKLIST_MAX)
    revision: StrictInt


class FinishIn(_In):
    note: str | None = Field(default=None, max_length=model.NOTE_MAX)


class DoneIn(_In):
    due_day: str | None = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")


@router.post("/shift/tasks/{task_id}/run", **wire(W.ShiftTaskRun))
def begin(request: Request, task_id: Id, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """SHIFT-MAINTENANCE-2820: start the round of the team, or go on with the one that is open."""
    return tasks.begin(Ctx(conn, principal), task_id, _rid(request))


@router.post("/shift/tasks/{task_id}/done", **wire(W.ShiftTaskDone))
def done(request: Request, task_id: Id, body: DoneIn | None = None, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """SHIFT-MAINTENANCE-2820: a preventive task of the team is done."""
    return tasks.done(Ctx(conn, principal), task_id, body.due_day if body else None, _rid(request))


@router.put("/shift/runs/{run_id}/answers", **wire(W.ShiftTaskRun))
def answers(body: AnswersIn, request: Request, run_id: Id, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """SHIFT-MAINTENANCE-2820: mark points of the round."""
    return tasks.answer(Ctx(conn, principal), run_id, body.model_dump(), _rid(request))


@router.post("/shift/runs/{run_id}/finish", **wire(W.ShiftTaskRun))
def finish(body: FinishIn, request: Request, run_id: Id, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """SHIFT-MAINTENANCE-2820: every required point is marked; the round is done."""
    return tasks.finish(Ctx(conn, principal), run_id, body.model_dump(exclude_none=True), _rid(request))
