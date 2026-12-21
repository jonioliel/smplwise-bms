"""Response models of routers/tenants_committee_items.py (TENANTS-COMMITTEE-SCHEDULES-2740; design docs/changes/CR-TENANTS-1B-2740.md
section 5.5). An item names a schedule, one slot and one value (minutes: a time after midnight, or a duration), the bound and the step;
a change names the seat that asked by its membership id only (never a person's name, number or phone), the values, the state and the
closed words of why it waits, failed or was declined."""
from __future__ import annotations

from typing import Literal

from pydantic import Field

from . import ExactModel

# routes without a JSON body
NO_JSON: frozenset[str] = frozenset()
# JSON routes without a model yet (counted by scripts/wire_ratchet.py)
UNMODELLED: frozenset[str] = frozenset()

Field_ = Literal["start", "stop", "duration"]
ValueKind = Literal["time", "duration"]
ItemState = Literal["active", "paused", "needs_exposure", "withdrawn"]
ChangeState = Literal["queued", "waiting_approval", "applying", "applied", "declined", "failed", "undone", "expired", "withdrawn", "unknown"]


class TenantCommitteeChange(ExactModel):
    """One request: a change or an undo, by a committee seat (`member_id`) or a manager (`by_user`); `from` / `to` in minutes."""
    id: str
    item_id: str
    building_id: str
    kind: Literal["change", "undo"]
    by_kind: Literal["member", "user"]
    from_: int = Field(alias="from")
    to: int
    state: ChangeState
    requested_at: str
    member_id: str | None = None
    by_user: str | None = None
    wait_reason: str | None = None
    reason: str | None = None
    decided_by: str | None = None
    decided_at: str | None = None
    applied_at: str | None = None
    undo_of: str | None = None


class TenantCommitteeItem(ExactModel):
    """One exposed value: the schedule, the slot, the field and its kind, the value now, the bound and the step (minutes), the names the
    committee sees, whether every change waits for a manager (`sensitive`), the state and the last request."""
    id: str
    building_id: str
    schedule_id: str
    schedule_name: str
    slot_index: int
    field: Field_
    kind: ValueKind
    value: int
    min: int
    max: int
    step: int
    name_he: str
    name_en: str
    sensitive: bool
    lowering: bool
    state: ItemState
    exposed_by: str
    exposed_at: str
    updated_at: str
    revision: int
    change: TenantCommitteeChange | None = None
    broken_reason: str | None = None


class TenantCommitteeItems(ExactModel):
    building_id: str
    items: list[TenantCommitteeItem]
    can: dict[str, bool]


class TenantCommitteeItemAnswer(ExactModel):
    item: TenantCommitteeItem


class TenantCommitteeCandidateSlot(ExactModel):
    """A slot of a candidate schedule and the values it offers (minutes), by field."""
    index: int
    values: dict[str, int]


class TenantCommitteeCandidate(ExactModel):
    schedule_id: str
    name: str
    revision: str
    enabled: bool
    sensitive: bool
    slots: list[TenantCommitteeCandidateSlot]
    taken: bool


class TenantCommitteeCandidates(ExactModel):
    candidates: list[TenantCommitteeCandidate]


PreviewWarning = Literal["relay", "protected", "door", "lowering", "disabled", "other_building"]


class TenantCommitteePreview(ExactModel):
    """What an exposure would be: the current value and whether every change would wait for a manager. `warnings`
    (TENANTS-COMMITTEE-SCHEDULES-UI-2750): what the panel says in words before exposing, in order - a plain relay (the system cannot see
    what it drives), a protected device, a door / gate / garage, a change that may lower security, a schedule that is off, a device placed
    in another building (services/committee_schedules.preview_warnings). Information only."""
    schedule_id: str
    name: str
    kind: ValueKind
    current: int
    sensitive: bool
    lowering: bool
    enabled: bool
    revision: str
    warnings: list[PreviewWarning]


class TenantCommitteeChanges(ExactModel):
    changes: list[TenantCommitteeChange]
    next: str | None = None


class TenantCommitteeChangeAnswer(ExactModel):
    change: TenantCommitteeChange
