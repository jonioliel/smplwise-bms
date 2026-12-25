"""SHIFT-MAINTENANCE-2820: the wire of /shift/tasks and /shift/runs - a person of the running shift does the maintenance tasks of the own team
(routers/shift_tasks.py). Nothing here carries notes of the task, a supplier, files, history or a ticket."""
from __future__ import annotations

from typing import Literal

from . import ExactModel

NO_JSON: frozenset[str] = frozenset()
UNMODELLED: frozenset[str] = frozenset()


class ShiftTaskPoint(ExactModel):
    key: str
    label: str
    kind: Literal["check", "number", "text"]
    required: bool
    min: float | None
    max: float | None


class ShiftTaskAnswer(ExactModel):
    ok: bool | None
    value: float | str | None
    note: str
    at: str | None


class ShiftTaskRun(ExactModel):
    """A round of the team while a person of the shift does it: its points and what was marked."""
    id: str
    task_id: str
    title: str
    status: Literal["open", "done", "cancelled"]
    started_by_name: str
    started_at: str
    revision: int
    checklist: list[ShiftTaskPoint]
    answers: dict[str, ShiftTaskAnswer]


class ShiftTaskDone(ExactModel):
    ok: bool
