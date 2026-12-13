"""Response models of routers/incident_procedures.py (ALARM-PROCEDURE-2660): the procedure templates, and the procedure / assignee of one
incident."""
from __future__ import annotations

from . import ExactModel

# routes without a JSON body
NO_JSON: frozenset[str] = frozenset()
# JSON routes without a model yet (counted by scripts/wire_ratchet.py): none, every route of the module is modelled
UNMODELLED: frozenset[str] = frozenset()


class ProcedureContact(ExactModel):
    name: str
    phone: str
    ref: str | None


class ProcedureStep(ExactModel):
    id: str
    kind: str
    required: bool
    text: str
    hint: str
    contact: ProcedureContact | None


class Procedure(ExactModel):
    id: str
    name: str
    incident_type: str | None
    builtin: bool
    customized: bool
    active: bool
    note: str
    steps: list[ProcedureStep]
    revision: int
    updated_at: str | None
    updated_by: str | None


class ProcedureType(ExactModel):
    key: str
    label: str


class ProcedureLimits(ExactModel):
    max_steps: int
    max_custom: int
    name_max: int
    text_max: int
    hint_max: int
    note_max: int
    contact_name_max: int
    phone_max: int


class ProcedureList(ExactModel):
    procedures: list[Procedure]
    types: list[ProcedureType]
    can_edit: bool
    enabled: bool
    limits: ProcedureLimits


class ProcedureOne(ExactModel):
    procedure: Procedure


class ProcedureRemoved(ExactModel):
    procedure: Procedure | None
    deleted: bool
    reset: bool


class IncidentContact(ExactModel):
    name: str
    phone: str


class IncidentStepState(ExactModel):
    id: str
    kind: str
    required: bool
    text: str
    hint: str
    contact: IncidentContact | None
    done: bool
    done_at: str | None
    done_by: str | None


class IncidentProcedure(ExactModel):
    id: str
    name: str
    builtin: bool
    note: str
    steps: list[IncidentStepState]
    done: int
    total: int
    required_open: int


class IncidentAssignee(ExactModel):
    user_id: str
    name: str
    at: str | None
    is_me: bool
    available: bool | None = None  # review L2: still an active user with events.ack at the floor (None = not checked: the list)


class IncidentHandling(ExactModel):
    id: str
    status: str
    incident_type: str | None
    type_label: str | None
    procedure: IncidentProcedure | None
    assignee: IncidentAssignee | None
    changed: bool


class AssigneeOption(ExactModel):
    user_id: str
    name: str
    is_me: bool


class IncidentAssignees(ExactModel):
    assignees: list[AssigneeOption]
    current: str | None
    can_assign: bool
