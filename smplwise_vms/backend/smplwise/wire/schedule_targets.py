"""Response models of routers/schedule_targets.py (SCHEDULE-AREA-TARGET-2850: a schedule on a whole floor, sub-area or room)."""
from __future__ import annotations

from typing import Literal

from . import ExactModel

# routes without a JSON body
NO_JSON: frozenset[str] = frozenset()
# JSON routes without a model yet (scripts/wire_ratchet.py): none
UNMODELLED: frozenset[str] = frozenset()

PlaceKind = Literal["floor", "sub_area", "area"]
Kind = Literal["lighting", "climate", "heating", "outlets", "switches", "screens"]
Action = Literal["on", "off"]
State = Literal["ready", "empty", "gone", "refused", "unread", "too_many"]
PlaceState = Literal["ready", "empty", "gone", "unread"]


class ScheduleTargetKind(ExactModel):
    """`off_only`: through a place this kind is only turned off."""
    value: Kind
    label: str
    off_only: bool


class ScheduleTargetMember(ExactModel):
    """`on`: null when the device does not answer. `joined_at`: when it joined by itself; null when it was there from the start.
    `excluded`: taken out by hand (it is listed so that it can be put back)."""
    entity_id: str
    registry_id: str
    name: str
    kind: Kind
    area_id: str | None
    area_name: str | None
    floor_name: str | None
    on: bool | None
    joined_at: str | None
    excluded: bool


class ScheduleTargetLeftOut(ExactModel):
    """A device of the place that no schedule on a place drives, and why."""
    entity_id: str
    name: str
    area_name: str | None
    reason: str
    reason_label: str


class ScheduleTargetPlace(ExactModel):
    kind: PlaceKind
    id: str
    name: str | None
    state: PlaceState


class ScheduleTargetClimate(ExactModel):
    """What a slot that turns on asks of the air conditioners."""
    hvac_mode: str
    temperature: float | None
    fan_mode: str | None


class ScheduleTargetSlot(ExactModel):
    """`count`: the devices the slot acts for. `send`: those not in the asked state now. `no_answer`: those that do not answer now; the rest are as asked already.
    Air conditioners: `no_mode` do not have the mode and are not turned on (they are not in `count`); `other_temperature` get the nearest one they take; `no_temperature`
    and `no_fan` are turned on without it."""
    action: Action
    climate: ScheduleTargetClimate | None
    count: int
    send: int
    no_answer: int
    no_mode: int
    other_temperature: int
    no_temperature: int
    no_fan: int


class ScheduleTargetClimateChoice(ExactModel):
    value: str
    count: int


class ScheduleTargetClimateOptions(ExactModel):
    """What can be asked of the `count` air conditioners that are in, and how many of them take it."""
    count: int
    modes: list[ScheduleTargetClimateChoice]
    fan_modes: list[ScheduleTargetClimateChoice]
    temperature_count: int
    min_temp: float | None
    max_temp: float | None
    step: float


class ScheduleTargetPreview(ExactModel):
    state: State
    members: list[ScheduleTargetMember]
    left_out: list[ScheduleTargetLeftOut]
    places: list[ScheduleTargetPlace]
    slots: list[ScheduleTargetSlot]
    climate: ScheduleTargetClimateOptions | None


class ScheduleTargetExcluded(ExactModel):
    registry_id: str
    name: str | None


class ScheduleTargetRunClimate(ExactModel):
    """An air conditioner that did not get all that was asked. `other_temperature`: the nearest one, that it got instead."""
    entity_id: str
    name: str
    area_name: str | None
    no_mode: bool
    other_temperature: float | None
    no_temperature: bool
    no_fan: bool


class ScheduleTargetRunDetail(ExactModel):
    """The numbers are of the devices the reader may see. `manual`: somebody pressed "run now". `open`: it is still being sent. `by_person`: somebody operated
    them since the hour of the run, so it left them alone. `by_later`: a later start acts for them, so it left them too. `not_sent`: the time was over, another action held them, the home
    platform was not reached, Arx stopped, or the run broke. `away_from`, `away_to`: when
    Arx was not connected, for a run that was skipped for it."""
    manual: bool = False
    members: int = 0
    sent: int = 0
    left_out: int = 0
    lost: int = 0
    gone: list[str] = []
    code: str = ""
    open: bool = False
    by_person: int = 0
    by_later: int = 0
    not_sent: int = 0
    climate: list[ScheduleTargetRunClimate] = []
    away_from: str | None = None
    away_to: str | None = None


class ScheduleTargetRun(ExactModel):
    """`result`: sent, nothing (all in the asked state, or no device), gone, refused, too_many, busy, late (more than ten minutes), later (a later start acts for
    all of its devices), before_save (its hour was before the schedule was saved), unsure (a schedule that runs once was deleted or turned off while Arx was not connected)."""
    started_at: str
    slot: int
    result: str
    detail: ScheduleTargetRunDetail


class ScheduleTargetSaved(ScheduleTargetPreview):
    kinds: list[ScheduleTargetKind]
    excluded: list[ScheduleTargetExcluded]
    saved_by: str | None
    saved_at: str
    runs: list[ScheduleTargetRun]


class ScheduleTargetChoice(ExactModel):
    """A place to choose. `parent_id`: the sub-area of a room, or its floor when it is in none; the floor of a sub-area. `counts`: of a room, the devices of each kind that would join."""
    kind: PlaceKind
    id: str
    name: str
    parent_id: str | None
    counts: dict[str, int]


class ScheduleTargetPlaces(ExactModel):
    places: list[ScheduleTargetChoice]
    kinds: list[ScheduleTargetKind]
