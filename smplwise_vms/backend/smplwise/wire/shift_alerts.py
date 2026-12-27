"""Response models of routers/shift_alerts.py (SHIFT-ALERT-2820, docs/changes/SHIFT-AREA-2820.md, section 8)."""
from __future__ import annotations

from typing import Literal

from . import ExactModel
from .shift_roster import Reach, ShiftPerson

NO_JSON: frozenset[str] = frozenset()
UNMODELLED: frozenset[str] = frozenset()


class ShiftAlertTeam(ExactModel):
    id: str
    name: str


class ShiftAlertPerson(ShiftPerson):
    """`not_reached`: no channel reaches the person, or every sending failed."""
    step: Literal["shift", "backup", "managers", "users"]
    status: Literal["sent", "read", "taken", "not_reached"]
    at: str


class ShiftAlertStep(ExactModel):
    step: Literal["shift", "backup", "managers", "users"]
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


class ShiftStepReader(ShiftPerson):
    reach: Reach


class ShiftNowStep(ExactModel):
    """`after` and `at`: when it really comes, now. `skipped`: nobody new can be reached, so the next one does not wait. `off`: it does not come, the steps are switched off."""
    to: Literal["shift", "backup", "managers", "users"]
    after: int
    at: str
    people: list[ShiftStepReader]
    skipped: bool
    off: bool


class ShiftStepsTeam(ExactModel):
    """`everyone`: nobody of the first two steps can be reached, so whoever is woken without a team is woken at once. `covers` false: the team takes no alerts now."""
    team: ShiftAlertTeam
    covers: bool
    steps: list[ShiftNowStep]
    everyone: bool


class ShiftStepSet(ExactModel):
    after: int
    to: Literal["shift", "backup", "managers", "users"]
    users: list[ShiftPerson]


class ShiftStepRanges(ExactModel):
    """`second`: the minutes of the second step; `third`: of the third, always more than the second."""
    second: list[int]
    third: list[int]


class ShiftSteps(ExactModel):
    zone: str
    at: str
    escalate: bool
    severities: Literal["critical", "alert"]
    steps: list[ShiftStepSet]
    revision: int
    ranges: ShiftStepRanges
    now: list[ShiftStepsTeam]


class ShiftStepsNow(ExactModel):
    zone: str
    at: str
    now: list[ShiftStepsTeam]
