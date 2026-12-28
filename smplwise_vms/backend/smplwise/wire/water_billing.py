"""Response models of the water billing API (routers/water_billing.py, `/api/v1/infra/water/...`; CR-WATER78 section 16). Money and m3
are decimal strings; dates are local `YYYY-MM-DD`. Money (prices, amounts, open balances) and the customers' contact fields need
water.bills: those fields carry a default and are absent without it (`exclude_unset`), never null. The customer card, the formula, the
periods and the shared settings are the electricity billing's (smplwise/wire/energy_billing.py). Field order is the services' order."""
from __future__ import annotations

from typing import Any, Literal

from pydantic import Field

from . import WireModel
from .customers import CustomerDone
from .energy_billing import (AutoMode, BillCredit, BillPayments, BillState, EnergyAccountCustomerNow, EnergyAccountRef, EnergyAutoSettings, EnergyBillActor,
                             EnergyBillCounts, EnergyBillingGap, EnergyChangedDetail, EnergyCustomerRef, EnergyDaysGivenUp,
                             EnergyDraftsRecomputed, EnergyFormula, EnergyNote, EnergyNumbering, EnergyPaymentTerms, EnergyPeriod,
                             PriceMode)


class WaterVatRate(WireModel):
    effective_from: str
    rate_percent: str


class WaterVat(WireModel):
    current: WaterVatRate | None
    items: list[WaterVatRate]


class WaterBusinessRef(WireModel):
    name: str
    registration_no: str


class WaterRetention(WireModel):
    draft_days: int
    bill_years: int


class WaterSharedSettings(WireModel):
    """What water billing reads from the electricity billing settings (edited there only)."""
    vat: WaterVat
    payment_terms: EnergyPaymentTerms
    numbering: EnergyNumbering
    default_price_mode: PriceMode
    auto: EnergyAutoSettings
    business: WaterBusinessRef
    retention: WaterRetention
    edit_link: str
    can_edit: bool


class WaterBillSummary(WireModel):
    """A water bill in a list; `total` only for water.bills holders."""
    id: str
    account_id: str
    account_name: str
    customer: EnergyCustomerRef
    number: str | None
    revision: int
    state: BillState
    origin: Literal["manual", "auto"]
    period: EnergyPeriod
    issue_date: str | None
    due_date: str | None
    m3: str
    replaces_bill_id: str | None
    replaced_by_bill_id: str | None
    row_version: int
    created_at: str
    updated_at: str
    total: str = None
    waits_for: Literal["billed_days", "meter_reading", "meter_limit", "meter_silent", "meter_climb", "part_measured", "previous_bill", "payment_marked", "auto_failed"] | None = None
    waits_for_period: EnergyPeriod | None = None
    after_payment: bool = None
    """BILL-PAID-DIFFERENCE-2820: true on a bill that waits and corrects one that was marked as paid, so it is not to pay by its day; else absent."""


class WaterCustomer(WireModel):
    """The shared customer card as the water screens show it: contact fields and the open water balance with water.bills only;
    `accounts` (the WATER accounts) and `bills` only on GET /customers/{id}."""
    id: str
    customer_number: str
    name: str
    revision: int
    created_at: str
    updated_at: str
    address: str = None
    phone: str = None
    email: str = None
    tax_id: str = None
    notes: str = None
    notes_hidden: bool = None  # as in EnergyCustomer
    can_edit: bool
    energy_account_count: int
    account_count: int
    open_balance: str = None
    to_refund: str = None  # of bills that correct a paid one; each side only when there is something to say (BILL-CORRECTED-LIST-2820)
    to_add: str = None  # a part of open_balance
    refund_marked: str = None  # what was to refund when a correction was marked as paid
    paid_voided: str = None  # marked as paid, and the bill that corrected it was voided
    accounts: list[EnergyAccountRef] = None
    bills: list[WaterBillSummary] = None
    customer: CustomerDone = None  # CUSTOMER-TWO-DOORS-2780: on the creation only, while the customers are on


class WaterCustomerList(WireModel):
    items: list[WaterCustomer]
    total: int
    next: str | None
    shared_with: Literal["electricity"]


# ---------------------------------------------------------------- tariffs

class WaterTariffVersion(WireModel):
    """A price version (water + sewage per m3); `locked` = an issued bill used it (correct it by adding a later version)."""
    id: str
    effective_from: str
    water_price: str
    sewage_price: str
    price_mode: PriceMode
    price_inc_vat: str | None
    locked: bool


class WaterTariff(WireModel):
    """A tariff; `drafts` after a version is added or corrected (the drafts on the tariff were recalculated)."""
    id: str
    name: str
    currency: str
    versions: list[WaterTariffVersion]
    current: WaterTariffVersion | None
    used_by: int
    vat_rate_percent: str | None
    drafts: EnergyDraftsRecomputed = None


class WaterTariffList(WireModel):
    items: list[WaterTariff]


# ---------------------------------------------------------------- accounts

class WaterAccountCustomer(EnergyCustomerRef):
    address: str


class WaterAccountTariff(WireModel):
    """The account's tariff; the prices in force only with water.bills."""
    id: str
    name: str
    water_price: str | None = None
    sewage_price: str | None = None
    price_mode: PriceMode | None = None
    vat_rate_percent: str | None = None
    price_inc_vat: str | None = None


class WaterMeterRef(WireModel):
    meter_id: str
    name: str


class WaterAccount(WireModel):
    id: str
    name: str
    customer: WaterAccountCustomer | None
    formula: EnergyFormula
    tariff: WaterAccountTariff
    period_months: Literal[1, 2]
    period_anchor_day: int
    period_anchor_month: int
    first_period_start: str
    timezone: str
    auto_mode: AutoMode
    status: Literal["active", "paused"]
    revision: int
    created_at: str
    updated_at: str
    next_period: EnergyPeriod | None
    last_bill: WaterBillSummary | None
    stale_meters: list[WaterMeterRef]


class WaterAccountsSummary(WireModel):
    active: int
    drafts: int | None


class WaterAccountList(WireModel):
    """The accounts and the summary row (`drafts` null without water.bills)."""
    items: list[WaterAccount]
    summary: WaterAccountsSummary


class WaterStatusMeter(WireModel):
    meter_id: str
    name: str
    coefficient: str
    start_m3: str | None
    current_m3: str | None
    consumption_m3: str
    contribution_m3: str
    reporting: bool
    last_report_at: str | None


class WaterStaleMeter(WireModel):
    meter_id: str
    name: str
    since: str | None


class WaterAccountStatus(WireModel):
    """The open period so far; `m3_forecast` once the period has started, `amount_so_far` with water.bills and a price and VAT in force."""
    period: EnergyPeriod | None
    day_of_period: int | None
    days: int | None
    m3_so_far: str | None
    meters: list[WaterStatusMeter]
    stale: list[WaterStaleMeter]
    m3_forecast: str = None
    amount_so_far: str = None
    amount_estimate: bool = None
    """UTIL-FOLLOWUPS-2580 (additive, with `amount_so_far`): true - the running amount is an estimate (the open period is not billed yet;
    the bill computes per line with the VAT of each part)."""
    billing_gaps: list[EnergyBillingGap] = []
    """DATA-RULES-2-2550 (additive): the days that should be on a bill and are on none (`to` inclusive), oldest first."""
    days_given_up: list[EnergyDaysGivenUp] = None
    """BILL-DRAFT-CLEANUP-2800 (additive): the days that get no bill by decision; only for a reader of the bills."""


class WaterHistoryPeriod(WireModel):
    """m3 of one period (null = no data), from an issued bill or the readings; the open period is `open`."""
    from_: str = Field(alias="from")
    to: str
    m3: str | None
    status: Literal["measured", "partial", "missing", "open"]
    source: Literal["bill", "readings"] | None
    bill: WaterBillSummary | None


class WaterAccountHistory(WireModel):
    periods: list[WaterHistoryPeriod]


class WaterBillList(WireModel):
    items: list[WaterBillSummary]


# ---------------------------------------------------------------- bills

class WaterBillsCorrected(WireModel):
    """`paid`: the paid sum once the bills that correct a paid one take its place; `to_refund`, `to_add`: the way between the two, each side by itself."""
    paid: str
    to_refund: str = None
    to_add: str = None


class WaterBillSums(WireModel):
    """`paid`: the money that was marked as paid, also when its bill was corrected since. `corrected`: only while such a correction waits.
    `refund_marked`: what was to refund by corrections that were marked as paid themselves; whether it was refunded is not known here.
    `paid_voided`: marked as paid, and the bill that corrected it was voided, so no bill in force remembers it and `paid` is without it."""
    open: str
    paid: str
    corrected: WaterBillsCorrected = None
    refund_marked: str = None
    paid_voided: str = None


class WaterBillsPage(WireModel):
    """A page of bills, the total of the filter, the counts by state, the open / paid sums and how many are late (these three before the state filter).
    `next`: what `after` of the next answer is, for a reading of all of them; null when there are no more."""
    items: list[WaterBillSummary]
    total: int
    next: str | None
    counts: EnergyBillCounts
    sums: WaterBillSums
    late: int


class WaterBillSent(WireModel):
    at: str
    how: Literal["email", "hand", "other"]
    note: str | None


class WaterBillPaid(WireModel):
    at: str
    reference: str | None


class WaterBillVoid(WireModel):
    at: str | None
    reason: str | None


class WaterBillPdf(WireModel):
    """Drawn at every request, never kept: `ready`, or `unavailable` when this installation has no engine for it."""
    state: Literal["ready", "unavailable"]
    error_code: Literal["pdf_unavailable"] | None


class WaterBill(WaterBillSummary):
    """A water bill with its sealed document (`snapshot`, passed through as stored), the life-cycle marks and the allowed actions."""
    snapshot: dict[str, Any]
    snapshot_sha256: str | None
    sent: WaterBillSent | None
    paid: WaterBillPaid | None
    payments: BillPayments
    credit: BillCredit | None
    credit_moved: bool = None  # as in EnergyBill
    paid_before_moved: bool = None  # as in EnergyBill
    void: WaterBillVoid | None
    actions: list[Literal["recalculate", "delete", "issue", "sent", "paid", "correct", "void"]]
    pdf: WaterBillPdf
    notes: list[EnergyNote]
    """I18N-SYSNOTES-2631: the snapshot's notes for the screens, in the reader's language (outside the sealed snapshot)."""
    changed_details: list[EnergyChangedDetail] = None
    """BILL-CORRECT-CUSTOMER-2800 (additive, a draft of a correction): the customer's details that differ from the bill it corrects."""
    account_customer: EnergyAccountCustomerNow = None
    """BILL-CORRECT-CUSTOMER-2800 (additive, a draft): whose the account is today, when that is not the customer of the draft."""


class WaterBillEvent(WireModel):
    at: str
    action: str
    actor: EnergyBillActor
    details: dict[str, Any] | None


class WaterBillEvents(WireModel):
    items: list[WaterBillEvent]
