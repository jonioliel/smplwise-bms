"""Response models of routers/tenants_committee.py (TENANTS-COMMITTEE-SCREEN-2740; design docs/changes/CR-TENANTS-1B-2740.md sections 5.4,
7 and 9). A member is named by the card's name and apartment only; a phone by its kind, label and dates (never a number, a key or a
token). "Recently done" carries the closed detail words of the activity row (content-free, services/tenants/activity.content_free)."""
from __future__ import annotations

from typing import Any, Literal

from . import ExactModel
from .tenants import UnitName

# routes without a JSON body
NO_JSON: frozenset[str] = frozenset()
# JSON routes without a model yet (counted by scripts/wire_ratchet.py)
UNMODELLED: frozenset[str] = frozenset()

Capacity = Literal["chair", "treasurer", "member"]
MemberState = Literal["active", "suspended", "ended"]
EndReason = Literal["management", "card_removed", "moved"]
PhoneCommittee = Literal["none", "pending", "approved"]


class TenantCommitteePhone(ExactModel):
    """A live paired phone of the member card's number: `kind` the rules it lives by (android / browser), `state` its pairing state,
    `committee` its approval for committee mode."""
    id: str
    kind: Literal["android", "browser"]
    label: str
    state: Literal["active", "pending_approval"]
    paired_at: str | None = None
    last_seen_at: str | None = None
    committee: PhoneCommittee


class TenantCommitteeMember(ExactModel):
    """One membership: the card it is for (`role` is the card's label - it grants nothing), the capacity, the state and the row's
    revision (PATCH and DELETE send it back)."""
    id: str
    card_id: str
    building_id: str
    name: str
    role: str
    unit_label: str
    unit_name: UnitName | None = None  # UNIT-TYPES-2780
    capacity: Capacity
    state: MemberState
    started_at: str
    ended_at: str | None = None
    ended_reason: EndReason | None = None
    revision: int
    devices: list[TenantCommitteePhone]


class TenantCommitteeCan(ExactModel):
    """The caller's committee permissions on the shown building."""
    manage: bool
    expose: bool
    approve: bool


class TenantCommitteeBuilding(ExactModel):
    """A building whose committee screen the caller may open, with the site kind (the screen's words) and the caller's permissions."""
    id: str
    name: str
    site_name: str
    kind: Literal["residential", "commercial", "mixed"]
    can: TenantCommitteeCan


class TenantCommitteeSetting(ExactModel):
    """One key of "what the committee may do" for the shown building: the value that applies, its type and range, the owner (`mgmt` /
    `sys`), whether it is the building's own value, and whether this caller may change it (through PUT /tenants/settings). `locked`:
    never changed from this screen (door access)."""
    key: str
    value: Any
    default: Any
    type: Literal["int", "bool", "choice", "text"]
    who: Literal["mgmt", "sys"]
    per_building: bool
    overridden: bool
    may_change: bool
    locked: bool
    choices: list[str] | None = None
    min: int | None = None
    max: int | None = None


class TenantCommitteeCounts(ExactModel):
    members: int
    suspended: int
    approved: int
    pending: int


class TenantCommitteeView(ExactModel):
    """GET /tenants/committee: the buildings, the shown building (`building_id`, null when there is none), the caller's permissions
    there, its live memberships (active first), the counts, the committee settings and the settings document's revision."""
    buildings: list[TenantCommitteeBuilding]
    building_id: str | None = None
    kind: Literal["residential", "commercial", "mixed"]
    can: TenantCommitteeCan
    members: list[TenantCommitteeMember]
    counts: TenantCommitteeCounts
    settings: list[TenantCommitteeSetting]
    settings_revision: int


class TenantCommitteeMemberAnswer(ExactModel):
    member: TenantCommitteeMember


class TenantCommitteeActor(ExactModel):
    kind: Literal["user", "resident", "system"]
    name: str


class TenantCommitteeCardRef(ExactModel):
    id: str
    name: str


class TenantCommitteeActivityRow(ExactModel):
    """One row of "recently done": the closed word, when, who acted, the card (its name empty once purged) and the closed detail words."""
    id: int
    at: str
    action: str
    actor: TenantCommitteeActor
    card: TenantCommitteeCardRef | None = None
    detail: dict[str, Any]


class TenantCommitteeActivity(ExactModel):
    total: int
    offset: int
    limit: int
    rows: list[TenantCommitteeActivityRow]
