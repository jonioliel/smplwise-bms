"""Response models of routers/shift_roster.py and routers/shift_events.py (SHIFT-ROSTER-2820, docs/changes/SHIFT-AREA-2820.md)."""
from __future__ import annotations

from typing import Literal

from pydantic import Field

from . import ExactModel, Num
from .shift_handover import ShiftHandover

# routes without a JSON body
NO_JSON: frozenset[str] = frozenset()
# JSON routes without a model yet (counted by scripts/wire_ratchet.py)
UNMODELLED: frozenset[str] = frozenset()

Reach = Literal["app_whatsapp", "app", "whatsapp", "none"]


class ShiftAccess(ExactModel):
    """What the shell shows. `show` is false for a person who neither holds a right nor is in a team. `enabled` false with `show` true: only the summary and the
    handover that existed before the area."""
    enabled: bool
    show: bool
    tabs: list[Literal["now", "board", "team"]]
    can_create_team: bool
    can_configure: bool
    teams: int
    on_shift: bool
    open_alerts: int
    waiting_swaps: int
    whatsapp_waiting: bool


class ShiftPerson(ExactModel):
    """`unlinked`: came with a restored backup and has no account here; `name` is the one they had. Nobody else is ever put in their place by itself."""
    user_id: str
    name: str
    me: bool
    active: bool
    unlinked: bool


class ShiftSlotPerson(ShiftPerson):
    """`via`: why the person is in the slot. `rest_hours`: real hours to the person's nearest other slot in any team; null when there is none within a week."""
    via: Literal["rotation", "change", "swap", "absence"]
    rest_hours: Num | None
    rest_short: bool


class ShiftSlotHead(ExactModel):
    """`day` is the local date the slot starts on; `start` and `end` are local; `from` and `to` are UTC."""
    team_id: str
    day: str
    part: str
    part_name: str
    start: str
    end: str
    from_: str = Field(alias="from")
    to: str


class ShiftNextSlot(ShiftSlotHead):
    now: bool


class ShiftSlot(ShiftSlotHead):
    """`version` goes back with a change: 409 `shift_slot_changed` when the slot is another one meanwhile."""
    state: Literal["past", "now", "future"]
    need: int
    need_changed: bool
    have: int
    missing: int
    version: str
    people: list[ShiftSlotPerson]


class ShiftTeamHead(ExactModel):
    id: str
    name: str
    kinds: list[str]
    manage: bool


class ShiftWarning(ExactModel):
    """Never a refusal. The fields that do not apply are null."""
    code: Literal["missing", "rest", "overlap", "not_reached", "no_backup", "far_ahead"]
    user_id: str | None
    name: str | None
    team_id: str | None
    day: str | None
    part: str | None
    hours: Num | None
    count: int | None


class ShiftOpenEvent(ExactModel):
    id: str
    title: str
    state: Literal["open", "done"]


class ShiftTeamHandover(ExactModel):
    """What the people of a shift left for the next shift of their team. `open_events`: open when it was written; `state` is of now."""
    id: str
    team_id: str
    day: str
    part: str
    part_name: str
    by: ShiftPerson | None
    at: str
    notes: str
    open_events: list[ShiftOpenEvent]


class ShiftNowTeam(ExactModel):
    """`also`: with overlapping hours, the other parts that run at this moment; their people are on the shift too. `handovers`: of the last two
    slots of the team that were ended, newest first, up to 72 hours back."""
    team: ShiftTeamHead
    slot: ShiftSlot | None
    also: list[ShiftSlot]
    next: ShiftSlot | None
    backup: ShiftPerson | None
    can_record: bool
    can_end: bool
    handovers: list[ShiftTeamHandover]


class ShiftMine(ExactModel):
    team_id: str
    role: Literal["shift", "backup"]
    part_name: str
    start: str
    end: str
    from_: str = Field(alias="from")
    to: str
    remaining_min: int
    next_people: list[str]


class ShiftPlace(ExactModel):
    type: Literal["building", "floor"]
    id: str
    name: str | None


class ShiftEvent(ExactModel):
    """An event stays open over the shifts until it is closed; `from_earlier_shift`: it is open and its own shift has ended.
    `updated_by`: the last person who changed what it says. A closed event changes only after it is opened again, or by a team manager: `can_edit` says so."""
    id: str
    title: str
    place: ShiftPlace | None
    at: str
    team_id: str
    day: str | None
    part: str | None
    handler: ShiftPerson | None
    state: Literal["open", "done"]
    from_earlier_shift: bool
    photo: bool
    ticket_id: str | None
    revision: int
    created_by: ShiftPerson
    created_at: str
    closed_by: ShiftPerson | None
    closed_at: str | None
    updated_by: ShiftPerson | None
    updated_at: str | None
    can_edit: bool
    can_close: bool


class ShiftNowEvents(ExactModel):
    open: int
    can_record: bool
    items: list[ShiftEvent]


class ShiftPlannedTeam(ExactModel):
    """`name` null: a team the reader may not know (`known`), or one that does not exist here."""
    id: str
    name: str | None
    known: bool


class ShiftPlanned(ExactModel):
    """A round or a preventive task of the maintenance module. `at`: when it was done or began, with `by_name`; null while it waits. `time`: the local hour
    it is planned for, null = by the day. `team`: whoever of it is on shift is responsible; `unassigned`: nobody is. `link` null: the reader sees it as a
    person of the team and not by a right to the maintenance, with the points in `steps`. `by_shift`: the reader does it through /shift/tasks, because of being
    on that shift now. `no_reminder`: said to whoever runs the team - somebody in it may not see the maintenance, so no reminder of the task reaches that person."""
    id: str
    kind: Literal["round", "preventive"]
    title: str
    place_name: str | None
    due_day: str | None
    time: str | None
    overdue: bool
    team: ShiftPlannedTeam | None
    unassigned: bool
    points: int
    steps: list[str]
    state: Literal["planned", "started", "done"]
    by_name: str | None
    at: str | None
    can_do: bool
    by_shift: bool
    link: str | None
    no_reminder: bool


class ShiftNowPlanned(ExactModel):
    """`available` false: the maintenance module is off, or the reader has no right to it and no task of a team: no card."""
    available: bool
    can_add: bool
    items: list[ShiftPlanned]
    more: int


class ShiftNow(ExactModel):
    zone: str
    at: str
    teams: list[ShiftNowTeam]
    mine: ShiftMine | None
    can_end: bool
    events: ShiftNowEvents
    planned: ShiftNowPlanned


class ShiftPart(ExactModel):
    key: str
    name: str
    start: str
    end: str
    need: int


class ShiftBoardTeam(ExactModel):
    team: ShiftTeamHead
    revision: int
    parts: list[ShiftPart]
    backup: ShiftPerson | None
    slots: list[ShiftSlot]


class ShiftMissing(ExactModel):
    team_id: str
    team_name: str
    day: str
    part: str
    part_name: str
    start: str
    have: int
    need: int


class ShiftSwap(ExactModel):
    """`note` is for the two people and the managers; null for others. `warnings`: for the person who was asked, their own short rest or overlapping shift; never a refusal."""
    id: str
    team_id: str
    team_name: str
    day: str
    part: str
    part_name: str
    start: str
    from_user: ShiftPerson
    to_user: ShiftPerson
    asked_by: ShiftPerson
    state: Literal["waiting", "agreed", "declined", "cancelled", "expired"]
    note: str | None
    can_answer: bool
    can_cancel: bool
    created_at: str
    answered_at: str | None
    warnings: list[ShiftWarning]


class ShiftBoard(ExactModel):
    zone: str
    from_: str = Field(alias="from")
    days: int
    at: str
    teams: list[ShiftBoardTeam]
    missing: list[ShiftMissing]
    swaps: list[ShiftSwap]


class ShiftPlanCount(ExactModel):
    user_id: str
    name: str
    shifts: int
    reach: Reach


class ShiftPlan(ExactModel):
    slots: list[ShiftSlot]
    counts: list[ShiftPlanCount]
    total: int
    full: int
    min_rest_hours: Num | None
    warnings: list[ShiftWarning]


class ShiftTeamPlace(ExactModel):
    type: Literal["installation", "building"]
    id: str
    name: str | None


class ShiftPattern(ExactModel):
    from_day: str
    days: list[int]
    rotate_days: int
    parts: list[ShiftPart]
    order: list[ShiftPerson | None]


class ShiftTeam(ExactModel):
    """`administer`: the place, the kinds, the manager and the removal may change. `next_pattern`: a version that starts later.
    `covers` false: no member is an active user here, so the alerts of its kinds go to whoever receives them without a team.
    `told`: after a change, how many people a message went to."""
    id: str
    name: str
    place: ShiftTeamPlace
    kinds: list[str]
    manager: ShiftPerson
    backup: ShiftPerson | None
    take_minutes: int | None
    take_minutes_effective: int
    revision: int
    manage: bool
    administer: bool
    pattern: ShiftPattern | None
    next_pattern: ShiftPattern | None
    members: list[ShiftPerson]
    covers: bool
    told: int = 0


class ShiftTeams(ExactModel):
    teams: list[ShiftTeam]


class ShiftCandidate(ExactModel):
    user_id: str
    name: str
    state: Literal["free", "no_rest", "busy", "absent"]
    rest_hours: Num | None
    backup: bool
    reach: Reach | None


class ShiftSlotDetail(ExactModel):
    """`can_join`: for a manager, who can be placed. For a worker, only on an own slot that did not start and has no request waiting: whom they can ask to swap, with less
    (an absence reads as `busy`, `rest_hours` of a busy person and `reach` are null, `backup` is false). For everybody else it is empty. `warnings` follow a change; `tells`: who is added or taken out is told (setting `tell_changes`)."""
    slot: ShiftSlot
    manage: bool
    can_join: list[ShiftCandidate]
    warnings: list[ShiftWarning] = []
    tells: bool


class ShiftAbsence(ExactModel):
    """`reason` is for the managers and the person; null for others."""
    id: str
    from_day: str
    to_day: str
    reason: Literal["vacation", "sick", "reserve", "other"] | None


class ShiftPersonRow(ShiftPerson):
    """`app`, `whatsapp` and `reach` are for the managers and the person; null for others."""
    teams: list[str]
    roles: list[Literal["member", "backup", "manager"]]
    app: bool | None
    whatsapp: Literal["connected", "waiting", "none", "off", "not_chosen"] | None
    whatsapp_masked: str | None
    reach: Reach | None
    shifts_14_days: int
    next: ShiftNextSlot | None
    absence: ShiftAbsence | None
    manage: bool
    can_call: bool


class ShiftPersonDetail(ShiftPersonRow):
    next_shifts: list[ShiftNextSlot]
    absences: list[ShiftAbsence]


class ShiftTeamName(ExactModel):
    id: str
    name: str


class ShiftPeople(ExactModel):
    """`whatsapp_connected` is null when the reader does not see it of everybody in the list."""
    total: int
    whatsapp_connected: int | None
    teams: list[ShiftTeamName]
    people: list[ShiftPersonRow]


class ShiftTel(ExactModel):
    tel: str


class ShiftUser(ShiftPerson):
    reach: Reach


class ShiftUsers(ExactModel):
    """`total` counts everybody the search fits; the list holds the first 50."""
    total: int
    users: list[ShiftUser]


class ShiftPlaceRow(ExactModel):
    """`team`: the reader may put a team there. The installation itself cannot be the place of an event."""
    type: Literal["installation", "building", "floor"]
    id: str
    name: str | None
    team: bool


class ShiftPlaces(ExactModel):
    places: list[ShiftPlaceRow]


class ShiftFreedSlot(ExactModel):
    team_id: str
    team_name: str
    day: str
    part: str
    part_name: str
    start: str
    version: str
    suggested_user_id: str | None
    options: list[ShiftCandidate]


class ShiftSlotRef(ExactModel):
    team_id: str
    day: str
    part: str


class ShiftRunning(ExactModel):
    """A slot that runs now and the person who leaves the team works in; `alone`: no other active person is in it."""
    slot: ShiftSlotRef
    to: str
    alone: bool


class ShiftFreed(ExactModel):
    """The slots a person leaves, by an absence or by leaving the team. `saved` false = a preview. `running`: where they stay to the end of the shift (leaving today, or a
    night that began before the first day of an absence). `tells`: the setting `tell_changes`; `told`: how many people a message went to."""
    id: str | None
    saved: bool
    slots: list[ShiftFreedSlot]
    warnings: list[ShiftWarning]
    running: list[ShiftRunning]
    tells: bool
    told: int


class ShiftDone(ExactModel):
    ok: bool


class ShiftEvents(ExactModel):
    items: list[ShiftEvent]


class ShiftEndEvent(ExactModel):
    id: str
    title: str
    place_name: str | None
    at: str
    revision: int
    ticket_id: str | None
    from_earlier_shift: bool
    can_close: bool


class ShiftEndTeam(ExactModel):
    id: str
    name: str


class ShiftEndSlot(ExactModel):
    """`over`: its hour has passed; it can still be handed over for 60 minutes, by who was in it, until somebody did."""
    day: str
    part: str
    part_name: str
    start: str
    end: str
    over: bool


class ShiftEndForm(ExactModel):
    """`team`: whose shift ends, null = the handover of the whole site only. `site`: the handover of the site is written too; false = `items` is empty and `source` is `shift`."""
    zone: str
    from_: str = Field(alias="from")
    source: Literal["last_handover", "clamped", "default", "shift"]
    default_hours: int
    previous_id: str | None
    items: list[str]
    events: list[ShiftEndEvent]
    next_people: list[str]
    site: bool
    team: ShiftEndTeam | None
    slot: ShiftEndSlot | None
    teams: list[ShiftEndTeam]


class ShiftEnded(ExactModel):
    """`handover`: of the whole site, by who may write it. `team_handover`: for the next shift of the team. With the events that stay open."""
    zone: str
    handover: ShiftHandover | None
    team_handover: ShiftTeamHandover | None
    events: list[ShiftEndEvent]


class ShiftWho(ExactModel):
    on_shift: bool
    manager: bool
    backup: bool
    members: bool


class ShiftEventRules(ExactModel):
    record: ShiftWho
    close: ShiftWho


class ShiftRest(ExactModel):
    warn: bool
    hours: int


class ShiftStep(ExactModel):
    """`after`: minutes from the beginning of the alert. `users`: only with `to` users."""
    after: int
    to: Literal["shift", "backup", "managers", "users"]
    users: list[str]


class ShiftAlertRules(ExactModel):
    """`escalate`, `steps`: read here, changed through `/shift/alerts/steps`."""
    escalate: bool
    steps: list[ShiftStep]
    severities: Literal["critical", "alert"]
    ring_everyone: list[str]


class ShiftAlertChoice(ExactModel):
    """An alert, or one alert rule (`rule`), that can be marked to go on waking everybody. `severity` is null for a rule: it is its event's."""
    key: str
    name: str
    kind: str
    severity: str | None
    rule: bool
    on: bool


class ShiftSettingsRanges(ExactModel):
    rest_hours: list[int]
    take_minutes: list[int]
    step_minutes: list[int]
    swaps_open: list[int]


class ShiftTaskRules(ExactModel):
    """SHIFT-TASK-NOBODY-2820. `tell_nobody`: the team manager hears that nobody will be on shift at the hour of a maintenance task of the team.
    `remind_workers` (SHIFT-REMIND-WORKER-2830): a worker on the shift without a right to the maintenance hears the reminders of the tasks of the own team."""
    tell_nobody: bool
    remind_workers: bool


class ShiftSwapRules(ExactModel):
    """SHIFT-FOLLOWUPS-2830. `max_open`: so many requests to swap that a worker asked for can wait for an answer at the same time, in all their teams."""
    max_open: int


class ShiftSettings(ExactModel):
    enabled: bool
    events: ShiftEventRules
    end_by: Literal["on_shift", "manager"]
    rest: ShiftRest
    alerts: ShiftAlertRules
    tell_changes: bool
    tasks: ShiftTaskRules
    swaps: ShiftSwapRules
    revision: int
    ranges: ShiftSettingsRanges
    short_rest_next_14_days: int
    alert_choices: list[ShiftAlertChoice]
