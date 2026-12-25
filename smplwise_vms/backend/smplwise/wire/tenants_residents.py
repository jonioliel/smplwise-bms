"""Response models of routers/tenants_residents.py (TENANTS-RESIDENTS-2690; design docs/changes/CR-TENANTS-2690.md sections 8.1, 12).
A row of the list is the core's card (`wire/tenants.py` TenantCard: `phone_masked` or null, never a full number) plus its place in the
building, its status and how it is reached; a former card carries no number at all."""
from __future__ import annotations

from typing import Literal

from . import ExactModel
from .tenants import TenantCard, UnitName

# routes without a JSON body
NO_JSON: frozenset[str] = frozenset()
# JSON routes without a model yet (counted by scripts/wire_ratchet.py)
UNMODELLED: frozenset[str] = frozenset()


class TenantsResidentsLimits(ExactModel):
    """The building's effective limits: X phone numbers per apartment (the core refuses the card over it) and Y devices per number."""
    phones_per_unit: int
    devices_per_phone: int


class TenantsResidentsCounts(ExactModel):
    """The building's counts: units, current residents (`cards`) by channel (`app` paired, `wa` WhatsApp only, `none`), current
    residents whose app link was sent but who paired no phone (`link_sent`), and former residents."""
    units: int
    cards: int
    app: int
    wa: int
    none: int
    link_sent: int
    former: int


class TenantsResidentsFloor(ExactModel):
    """One floor of the picture: its current residents, each once however many of its units he holds (TENANT-COUNT-2800)."""
    id: str
    cards: int


class TenantsResidentsUnit(ExactModel):
    """One unit of the picture: how its current residents are reached (`empty` without one), their count, the distinct numbers its live
    cards hold (what the per-apartment limit counts) and its former residents."""
    id: str
    reach: Literal["app", "wa", "none", "empty"]
    cards: int
    phones: int
    former: int


class TenantsResidentsOverview(ExactModel):
    """GET /tenants/buildings/{id}/residents: the residents picture of one building and what this caller may do there."""
    building_id: str
    limits: TenantsResidentsLimits
    sees_phones: bool
    can_manage: bool
    committee: bool
    counts: TenantsResidentsCounts
    floors: list[TenantsResidentsFloor]
    units: list[TenantsResidentsUnit]


class TenantResidentRow(TenantCard):
    """One row of the residents list: the core's card view plus its unit and floor, its status (`former` = removed, purged or moved
    out; a purged card has an empty name), how it is reached, and whether it was removed (a tombstone: no number, no app state). For a
    caller without `tenants.manage` on the building: no former rows, `incoming` / `leaving` read `current`, `wa` reads `none`.
    TENANTS-MULTI-UNIT: a person with extra units has one row per unit; on the row of an extra unit `extra_unit` is true and `unit_id`,
    `unit_label` and the floor are that unit's."""
    unit_label: str
    unit_name: UnitName | None = None  # UNIT-TYPES-2780
    floor_id: str
    floor_name: str
    floor_level: int
    status: Literal["current", "incoming", "leaving", "former"]
    channel: Literal["app", "wa", "none"]
    removed: bool
    removed_at: str | None


class TenantsResidentsPage(ExactModel):
    """POST /tenants/buildings/{id}/cards/search: one page of the building's cards that match the filters, and how many match in all: `total` rows
    (a person has one for each of his units), `people` cards, `businesses` of them in a shop, an office and the like."""
    total: int
    people: int
    businesses: int
    offset: int
    limit: int
    rows: list[TenantResidentRow]
