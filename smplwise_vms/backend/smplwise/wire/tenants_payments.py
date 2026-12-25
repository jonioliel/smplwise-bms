"""Response models of routers/tenants_payments.py (TENANTS-PAY-2690; design docs/changes/CR-TENANTS-2690.md sections 5.5, 8.1, 12, 13
"Payments"). Money is an integer of minor units (`amount_minor`, `expected_minor`, `collected_minor`); there is no card, bank or
standing-order field in any answer. `reporters` (who reported a row) is served to a holder of `tenants.payments.manage` only and never
to the residents' gate."""
from __future__ import annotations

from typing import Literal

from . import ExactModel
from .tenants import UnitName

# routes without a JSON body
NO_JSON: frozenset[str] = frozenset({"GET /tenants/charges/{charge_id}/export"})
# JSON routes without a model yet (counted by scripts/wire_ratchet.py)
UNMODELLED: frozenset[str] = frozenset()

ShownState = Literal["unpaid", "late", "reported", "paid", "exempt"]
Means = Literal["cash", "cheque", "transfer", "app", "other"]
Split = Literal["same", "kind", "area"]  # TENANTS-PAY-BY-SIZE-2730: how a demand sets each unit's amount
PriceProblem = Literal["no_amount", "no_area", "zero", "too_high"]


class TenantChargeAudience(ExactModel):
    """The audience rule as given: exactly these `units`, else these `floors` (all when absent) x these unit `kinds` (apartments, shops
    and offices when absent)."""
    floors: list[str] = []
    units: list[str] = []
    kinds: list[str] = []


class TenantChargeCounts(ExactModel):
    """The rows of one period by state, their total, the money expected (every row but the exempt ones) and the money marked paid."""
    unpaid: int
    late: int
    reported: int
    paid: int
    exempt: int
    total: int
    expected_minor: int
    collected_minor: int


class TenantCharge(ExactModel):
    """A demand of one building; `period` / `counts` are its newest period's. TENANTS-PAY-BY-SIZE-2730: `split` - the same amount for
    every unit (`amount_minor`), an amount per unit kind (`kind_amounts`), or a rate per square metre (`area_rate_minor`, the unit's area
    rounded to a whole currency unit); for `kind` / `area`, `amount_minor` is the lowest unit amount of its first period."""
    id: str
    building_id: str
    building_name: str
    title: str
    amount_minor: int
    currency: Literal["ILS", "USD", "EUR"]
    due_date: str
    recurrence: Literal["once", "monthly"]
    audience: TenantChargeAudience
    payee: str
    pay_link: str
    state: Literal["open", "closed"]
    created_at: str
    closed_at: str | None
    revision: int
    period: str
    counts: TenantChargeCounts
    split: Split
    kind_amounts: dict[str, int]
    area_rate_minor: int | None


class TenantChargeBuilding(ExactModel):
    """A building whose payments this caller sees (its tab on), and whether he may open demands and mark rows there."""
    id: str
    name: str
    site_name: str
    can_manage: bool


class TenantChargeList(ExactModel):
    """GET /tenants/charges: the buildings and one page of their demands (`state` open by default)."""
    buildings: list[TenantChargeBuilding]
    total: int
    offset: int
    limit: int
    charges: list[TenantCharge]


class TenantChargeReporter(ExactModel):
    """A card that pressed "I paid" for the row (management only; a purged card has an empty name). `note`: the resident's short text
    of "I paid" ('' = none; TENANTS-ANSWERS-B-2690 Q14) - the treasurer and the management only, never another resident."""
    card_id: str
    name: str
    at: str
    note: str = ""


class TenantChargeUnit(ExactModel):
    """One unit's row of one period: the state as shown (`late` = unpaid after the due date), the treasurer's means and reference, when
    the last report and the last decision were made; what this unit owes (`amount_minor`) and the area it was priced by (`area_centi`,
    hundredths of a square metre - a demand by area only; TENANTS-PAY-BY-SIZE-2730)."""
    id: str
    unit_id: str
    unit_label: str
    unit_kind: str
    unit_type: str | None = None  # UNIT-TYPES-2780
    unit_name: UnitName | None = None  # UNIT-TYPES-2780
    floor_id: str
    floor_name: str
    period: str
    due_date: str
    state: ShownState
    paid_via: Literal["approval", "report"] | None
    means: Means | None
    reference: str
    reported_at: str | None
    decided_at: str | None
    revision: int
    amount_minor: int
    area_centi: int | None
    reporters: list[TenantChargeReporter] = []


class TenantChargeCell(ExactModel):
    """One unit on the building picture: its row's state, `none` when the unit is not in the demand's audience."""
    id: str
    label: str
    kind: str
    type: str | None = None  # UNIT-TYPES-2780
    unit_name: UnitName | None = None  # UNIT-TYPES-2780
    row_id: str | None
    state: Literal["unpaid", "late", "reported", "paid", "exempt", "none"]


class TenantChargeFloor(ExactModel):
    id: str
    name: str
    level: int
    units: list[TenantChargeCell]


class TenantChargeDetail(ExactModel):
    """GET /tenants/charges/{id}: the demand, its periods (newest first), the chosen period's rows in the screen's order, the building
    picture of that period, its counts, the paid-mark setting and what this caller may do."""
    charge: TenantCharge
    periods: list[str]
    period: str
    rows: list[TenantChargeUnit]
    floors: list[TenantChargeFloor]
    counts: TenantChargeCounts
    mode: Literal["report_then_approve", "treasurer_only", "report_enough"]
    can_manage: bool
    can_delete: bool  # no row paid, exempted or reported yet, and this caller manages the building's payments


class TenantChargeDeleted(ExactModel):
    """DELETE /tenants/charges/{id}: the demand and its rows are gone."""
    ok: bool
    id: str


class TenantChargeAnswer(ExactModel):
    """A demand after a write (create, close)."""
    charge: TenantCharge


class TenantChargeUnitAnswer(ExactModel):
    """A row after the treasurer's mark."""
    row: TenantChargeUnit


class TenantChargePreviewUnit(ExactModel):
    """One unit of a new demand's audience: its amount, or - `problem` - why the demand's way cannot price it (`no_amount`: no amount for
    its kind; `no_area`: the unit has no area; `zero`: the area at the rate rounds to nothing; `too_high`: above one row's cap)."""
    unit_id: str
    unit_label: str
    unit_kind: str
    unit_type: str | None = None  # UNIT-TYPES-2780
    unit_name: UnitName | None = None  # UNIT-TYPES-2780
    floor_id: str
    floor_name: str
    area_centi: int | None
    amount_minor: int | None
    problem: PriceProblem | None


class TenantChargeSame(ExactModel):
    """PAYMENT-ASK-ONCE-2820: a demand of the building that is there already and asks some of the same units for the same: title, prices and
    due date, or a monthly one that is open."""
    id: str
    title: str
    state: Literal["open", "closed"]
    recurrence: Literal["once", "monthly"]
    created_at: str


class TenantChargePreview(ExactModel):
    """POST /tenants/charges/preview (TENANTS-PAY-BY-SIZE-2730): every unit a new demand would charge, in the screen's order, how many it
    charges and the total; `problems` units cannot be priced (the demand is refused until they can). Nothing was written."""
    split: Split
    currency: Literal["ILS", "USD", "EUR"]
    count: int
    total_minor: int
    problems: int
    same: list[TenantChargeSame]
    """The newest first; it is said, and the demand can be opened all the same."""
    units: list[TenantChargePreviewUnit]
