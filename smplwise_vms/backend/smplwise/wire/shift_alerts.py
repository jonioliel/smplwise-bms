"""Response models of routers/shift_alerts.py (SHIFT-ALERT-2820, docs/changes/SHIFT-AREA-2820.md, section 8)."""
from __future__ import annotations

from typing import Literal

from . import ExactModel
from .shift_roster import ShiftPerson

NO_JSON: frozenset[str] = frozenset()
UNMODELLED: frozenset[str] = frozenset()


class ShiftAlertTeam(ExactModel):
    id: str
    name: str


class ShiftAlertPerson(ShiftPerson):
    """`not_reached`: no channel reaches the person, or every sending failed."""
    step: Literal["shift", "backup", "managers"]
    status: Literal["sent", "read", "taken", "not_reached"]
    at: str


class ShiftAlertStep(ExactModel):
    step: Literal["backup", "managers"]
    at: str
    names: list[str]


class ShiftAlert(ExactModel):
    """`ended`: the condition ended by itself. `open_by`: it was passed to `taken_by`, who has not opened it; after this time the steps begin again. `can_take` is also
    true for that person (taking it says "I have it"), and for the running shift when the shift of the holder has ended."""
    notification_id: str
    title: str
    place_name: str | None
    severity: str
    kind: str
    first_at: str
    link: str | None
    state: Literal["waiting", "taken", "done", "ended"]
    teams: list[ShiftAlertTeam]
    people: list[ShiftAlertPerson]
    taken_by: ShiftPerson | None
    taken_at: str | None
    next_step: ShiftAlertStep | None
    backup_told_at: str | None
    done_by: ShiftPerson | None
    done_at: str | None
    can_take: bool
    open_by: str | None
    can_pass: bool
    can_done: bool
    pass_to: list[ShiftPerson]


class ShiftAlerts(ExactModel):
    items: list[ShiftAlert]


class ShiftAlertTake(ExactModel):
    """Only `taken` and `already_mine` mean that the caller holds it; the alert says who does."""
    outcome: Literal["taken", "already_mine", "taken_by_other", "closed"]
    alert: ShiftAlert


class ShiftImpactPerson(ShiftPerson):
    kinds: list[str]


class ShiftImpactMarked(ExactModel):
    """`key` is the notification source, or `rule:<id>` when `rule`."""
    key: str
    name: str
    kind: str
    rule: bool


class ShiftAlertImpact(ExactModel):
    """`marked`: the alerts of the asked kinds that go on waking everybody. `total` counts `stop`."""
    severities: Literal["critical", "alert"]
    marked: list[ShiftImpactMarked]
    total: int
    stop: list[ShiftImpactPerson]
    start: list[ShiftImpactPerson]
    unseen: list[ShiftImpactPerson]
