"""Response models of the electricity billing API (routers/energy_billing.py, `/api/v1/energy/...`; contract
docs/architecture/ELECTRICITY_BILLING_API.md). Money, kWh and prices are decimal strings; dates are local `YYYY-MM-DD`.

Money keys (`total`, a tariff's `price` / `price_mode`, `amount_so_far`) and the customers' contact fields are LEFT OUT for a caller
without the permission - those fields carry a default and are absent from the answer then (`exclude_unset`), never null.
The bill snapshot is the sealed bill document (ELECTRICITY_BILL_SNAPSHOT.md, versioned by its own `schema` key); it is passed through
as stored. Field order is the order the services build their dicts in."""
from __future__ import annotations

from typing import Any, Literal

from pydantic import Field

from . import WireModel
from .customers import CustomerDone

PriceMode = Literal["ex_vat", "inc_vat"]
BillState = Literal["draft", "issued", "sent", "paid", "void"]
AutoMode = Literal["off", "draft", "issue"]
TariffKind = Literal["fixed", "tou"]


class EnergyPeriod(WireModel):
    """A billing period: local dates, `to` inclusive."""
    from_: str = Field(alias="from")
    to: str


class EnergyBillingGap(EnergyPeriod):
    """BILL-DRAFT-CLEANUP-2800: days on no bill. `cancelled`: a bill of them was cancelled; without it they are between two issued bills,
    or `why` says how they were lost (BILL-DAYS-NOT-BILLED-2820)."""
    cancelled: bool = False
    why: Literal["part", "ahead", "before", "deleted"] = Field(default=None, description="No bill will be made of them by itself: a bill has only a part of their period "
                                                                                         "(`ahead`: which still runs), it ended before the group was made, or its draft was deleted.")


class EnergyDaysGivenUp(EnergyPeriod):
    """Days that get no bill because somebody decided so, and why."""
    reason: str
    at: str
    by: str | None


class EnergyMissingDays(WireModel):
    """The days of an account on no bill, after one of the decisions about them (electricity and water)."""
    billing_gaps: list[EnergyBillingGap]
    days_given_up: list[EnergyDaysGivenUp]


# ---------------------------------------------------------------- time-of-use definition (ELECTRICITY_TOU.md section 2)

class EnergyTouNamed(WireModel):
    id: str
    name_he: str
    name_en: str = None


class EnergyTouSeason(WireModel):
    id: str
    name_he: str
    name_en: str = None
    ranges: list[tuple[str, str]]


class EnergyTouDefinition(WireModel):
    """Seasons, day types, the week, the bands, the schedule and the prices per season and band (null = not typed yet)."""
    seasons: list[EnergyTouSeason]
    day_types: list[EnergyTouNamed]
    week: dict[str, str]
    holiday: str | None
    holiday_eve: str | None
    bands: list[EnergyTouNamed]
    default_band: str
    schedule: dict[str, dict[str, list[tuple[str, str, str]]]]
    prices: dict[str, dict[str, str | None]]


class EnergyTouNamesEn(WireModel):
    """The English names by list and id (an entry without one is absent)."""
    seasons: dict[str, str]
    day_types: dict[str, str]
    bands: dict[str, str]


# ---------------------------------------------------------------- customers

class EnergyCustomerRef(WireModel):
    id: str
    customer_number: str
    name: str


class EnergyAccountRef(WireModel):
    id: str
    name: str
    status: Literal["active", "paused"]


class EnergyBillSummary(WireModel):
    """A bill in a list; `total` only for energy.bills holders."""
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
    kwh: str
    replaces_bill_id: str | None
    replaced_by_bill_id: str | None
    row_version: int
    created_at: str
    updated_at: str
    total: str = None
    waits_for: Literal["billed_days", "meter_reading", "meter_limit", "meter_silent", "meter_climb", "part_measured", "previous_bill", "payment_marked", "auto_failed"] | None = None
    """BILL-SAME-DAYS-WARN-2800: why a draft waits; only for energy.bills holders, null for any other bill."""
    waits_for_period: EnergyPeriod | None = None
    """BILL-JUMP-REMOVE-2800: previous_bill only, the days of the bill that has to be issued first."""
    after_payment: bool = None
    """BILL-PAID-DIFFERENCE-2820: true on a bill that waits and corrects one that was marked as paid, so it is not to pay by its day; else absent."""


class EnergyCustomer(WireModel):
    """A customer (the card shared with water). Contact fields only with energy.bills or energy.manage; `accounts` and `bills` only on
    GET /customers/{id} (`bills` with energy.bills)."""
    id: str
    customer_number: str
    name: str
    revision: int
    created_at: str
    updated_at: str
    account_count: int
    address: str = None
    phone: str = None
    email: str = None
    tax_id: str = None
    notes: str = None
    notes_hidden: bool = None  # CUSTOMER-ROLE-BUILDING-2810: there are notes, and only whoever keeps all of his buildings gets them
    can_edit: bool  # his details may be changed by this caller
    accounts: list[EnergyAccountRef] = None
    bills: list[EnergyBillSummary] = None
    customer: CustomerDone = None  # CUSTOMER-TWO-DOORS-2780: on the creation only, while the customers are on


class EnergyCustomerList(WireModel):
    """`next`: what `after` of the next answer is, for a reading of all of them; null when there are no more."""
    items: list[EnergyCustomer]
    total: int
    next: str | None


class EnergyNextNumber(WireModel):
    customer_number: str


# ---------------------------------------------------------------- accounts

class EnergyFormula(WireModel):
    """The account formula: its AST (meter ids, numbers, + - *), the text and the Hebrew sentence with meter names."""
    ast: dict[str, Any]
    text: str
    sentence_he: str
    meter_ids: list[str]


class EnergyAccountTariff(WireModel):
    """The account's tariff; `price` / `price_mode` (the version in force; price null for time of use) only with energy.bills."""
    id: str
    name: str
    kind: TariffKind
    price: str | None = None
    price_mode: PriceMode | None = None


class EnergyAccount(WireModel):
    id: str
    name: str
    customer: EnergyCustomerRef | None
    formula: EnergyFormula
    tariff: EnergyAccountTariff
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
    last_bill: EnergyBillSummary | None


class EnergyAccountList(WireModel):
    items: list[EnergyAccount]


class EnergyAccountPeriod(WireModel):
    from_: str = Field(alias="from")
    to: str
    end_exclusive: str
    state: Literal["future", "open", "billed", "draft"]
    bill: EnergyBillSummary | None


class EnergyAccountPeriods(WireModel):
    periods: list[EnergyAccountPeriod]


class EnergyHistoryPoint(WireModel):
    """kWh of one period: from an issued bill, else from the readings; null = no data (never invented)."""
    from_: str = Field(alias="from")
    to: str
    kwh: str | None
    status: Literal["measured", "partial", "missing"]
    source: Literal["bill", "readings"] | None


class EnergyHistoryPeriod(EnergyHistoryPoint):
    bill: EnergyBillSummary | None


class EnergyCurrentPeriod(WireModel):
    from_: str = Field(alias="from")
    to: str
    kwh: str | None


class EnergyComparison(WireModel):
    """The chart comparison of a period: the previous periods and the same period last year (absent data stays absent)."""
    current: EnergyCurrentPeriod
    previous: list[EnergyHistoryPoint]
    same_period_last_year: EnergyHistoryPoint | None


class EnergyAccountHistory(WireModel):
    """The ended periods, oldest first, and the comparison of the latest one."""
    periods: list[EnergyHistoryPeriod]
    comparison: EnergyComparison | None


class EnergyNote(WireModel):
    """A note of a computation (a meter that did not report, an opening reading ...): `text_he` as the snapshot stores it (the bill
    paper and the PDF print it) and - I18N-SYSNOTES-2631 (services/energy_billing.note_texts) - `text`, the note in the reader's language
    (a Hebrew reader: the same text). `meter_id` / `at` when the note has them. `staff_only`: it is not on what the customer receives."""
    code: str
    text_he: str
    text: str = None
    meter_id: str = None
    at: str = None
    staff_only: bool = None


class EnergyStatusMeter(WireModel):
    meter_id: str
    name: str
    kwh: str
    last_report_at: str | None
    reporting: bool


class EnergyAccountStatus(WireModel):
    """The open period so far; `error_code` when the computation was refused, `amount_so_far` only with energy.bills."""
    period: EnergyPeriod | None
    kwh_so_far: str | None
    meters: list[EnergyStatusMeter]
    notes: list[EnergyNote]
    error_code: str = None
    amount_so_far: str = None
    billing_gaps: list[EnergyBillingGap] = []
    """DATA-RULES-2-2550 (additive): the days that should be on a bill and are on none (`to` inclusive), oldest first."""
    days_given_up: list[EnergyDaysGivenUp] = None
    """BILL-DRAFT-CLEANUP-2800 (additive): the days that get no bill by decision; only for a reader of the bills."""


class EnergyBillList(WireModel):
    items: list[EnergyBillSummary]


# ---------------------------------------------------------------- formula

class EnergyFormulaMessage(WireModel):
    """An error or a warning of the formula check (`pos` = the place in the text, `meter_id` = the meter it names)."""
    code: str
    message: str
    pos: int | None = None
    meter_id: str = None


class EnergyPreviewMeter(WireModel):
    meter_id: str
    name: str
    kwh: str


class EnergyFormulaPreview(WireModel):
    period: EnergyPeriod
    meters: list[EnergyPreviewMeter]
    result_kwh: str
    negative: bool


class EnergyFormulaCheck(WireModel):
    ok: bool
    ast: dict[str, Any] | None
    text: str | None
    sentence_he: str | None
    meter_ids: list[str]
    coefficients: dict[str, str]
    errors: list[EnergyFormulaMessage]
    warnings: list[EnergyFormulaMessage]
    preview: EnergyFormulaPreview | None


class EnergyFormulaPreset(WireModel):
    ast: dict[str, Any]
    text: str
    sentence_he: str


# ---------------------------------------------------------------- tariffs and VAT

class EnergyTariffVersion(WireModel):
    """A price version; a time-of-use version has no flat price and carries its definition."""
    id: str
    effective_from: str
    price: str | None
    price_mode: PriceMode
    created_at: str
    definition: EnergyTouDefinition = None
    definition_sha256: str = None
    names_en: EnergyTouNamesEn = None


class EnergyTariff(WireModel):
    id: str
    name: str
    currency: str
    kind: TariffKind
    versions: list[EnergyTariffVersion]
    current: EnergyTariffVersion | None
    used_by: int


class EnergyTariffList(WireModel):
    items: list[EnergyTariff]


class EnergyPlanSide(WireModel):
    effective_from: str
    price: str | None
    price_mode: PriceMode
    definition: EnergyTouDefinition = None
    definition_sha256: str = None


class EnergyVersionPlan(WireModel):
    """What saving a corrected price does: `later_only` = sealed bills keep the old price, the new one starts at `applies_from`."""
    kind: Literal["in_place", "later_only"]
    applies_from: str
    old: EnergyPlanSide
    new: EnergyPlanSide
    drafts: int
    range_to: str | None
    message_he: str


class EnergyPlanPreview(WireModel):
    """A correction not confirmed yet: the plan only (nothing saved)."""
    applied: Literal[False]
    plan: EnergyVersionPlan


class EnergyDraftFailure(WireModel):
    bill_id: str
    reason: str


class EnergyDraftsRecomputed(WireModel):
    recomputed: int
    failed: list[EnergyDraftFailure]


class EnergyTariffCorrected(EnergyTariff):
    """A confirmed correction: the tariff, the plan that was applied and the drafts recalculated."""
    applied: Literal[True]
    plan: EnergyVersionPlan
    drafts: EnergyDraftsRecomputed


class EnergyTouTemplate(WireModel):
    id: str
    name_he: str
    name_en: str
    source_he: str
    source_en: str
    definition: EnergyTouDefinition


class EnergyTouTemplates(WireModel):
    items: list[EnergyTouTemplate]


class EnergyTouError(WireModel):
    code: str
    path: str
    message: str


class EnergyTouGridCell(WireModel):
    from_: str = Field(alias="from")
    to: str
    band: str


class EnergyTouCheck(WireModel):
    """A checked definition (normalised) with the day grid per season and day type, or the first error; the grid also when only prices
    are missing. `names_en` only when the definition is valid."""
    ok: bool
    errors: list[EnergyTouError]
    definition: EnergyTouDefinition | None
    definition_sha256: str | None
    grid: dict[str, dict[str, list[EnergyTouGridCell]]] | None
    names_en: EnergyTouNamesEn = None


class EnergyCalendarEntry(WireModel):
    date: str
    kind: Literal["holiday", "holiday_eve", "regular"]
    kind_he: str
    name_he: str
    source: Literal["generated", "manual"]


class EnergyCalendarDay(EnergyCalendarEntry):
    """A special day; `generated` = the computed entry a manual one replaces."""
    generated: EnergyCalendarEntry | None


class EnergyCalendarYear(WireModel):
    """The special days of a year; `drafts_to_recalculate` after a day change (time-of-use drafts whose period holds the day)."""
    year: int
    revision: int
    generator: Literal["israel", "none"]
    days: list[EnergyCalendarDay]
    note_he: str
    drafts_to_recalculate: int = None


class EnergyVatRate(WireModel):
    id: str
    effective_from: str
    rate_percent: str
    used: bool = False
    """UTIL-FOLLOWUPS-2580 (additive): a numbered bill used this rate - it can no longer be deleted."""


class EnergyVatRates(WireModel):
    items: list[EnergyVatRate]
    current: EnergyVatRate | None


# ---------------------------------------------------------------- billing settings and logo

class EnergyPaymentTerms(WireModel):
    mode: Literal["net_days", "day_of_month"]
    days: int
    day_of_month: int


class EnergyBusiness(WireModel):
    name: str
    registration_no: str
    address: str
    phone: str
    email: str
    accent_color: str
    footer_note: str


class EnergyNumbering(WireModel):
    customer_digits: int
    format: str


class EnergyAutoSettings(WireModel):
    delay_hours: int
    hold_climb: bool
    """ELEC-CLIMB-WARN-2810: an automatic electricity bill whose doubtful climbs are more than a tenth of it stays a draft (false: it is issued)."""


class EnergyCatchUpSettings(WireModel):
    """METER-CATCH-UP-HOLD-2820, electricity bills (water has its own two): a bill in which the number of a meter did not move for days and then came with all
    their use waits for a person (`hold`); the note about it is on the customer's bill (`tell`), or only the office has it."""
    hold: bool
    tell: bool


class EnergyPartMeasuredSettings(WireModel):
    """ELEC-PART-MEASURED-HOLD-2830, electricity bills (water has its own): an automatic bill stays a draft when a meter was measured for only a part of the period or
    did not report (false: it is issued)."""
    hold: bool


class EnergySilentSettings(WireModel):
    """BILL-SUBTRACTED-SILENT-2820, electricity bills (water has its own): a meter that the bill subtracts did not report, so the bill may be too high. Whether the note, and
    when the meter last reported, are on the customer's bill (`tell`), or only the office has them. The bill waits for a person in any case."""
    tell: bool


class EnergyLogo(WireModel):
    sha256: str
    mime: str
    width: int
    height: int


class EnergyPdfEngine(WireModel):
    """The PDF engine this installation renders with (start-up self-check; a silent fallback is visible)."""
    configured: str
    active: str | None
    checked: bool
    detail: str
    last_render_engine: str | None
    slow_fallbacks: int
    crash_fallbacks: int
    fallback_after_s: int | float


class EnergyHowToPay(WireModel):
    """How a customer pays a bill (RESIDENT-BILLS-2790): sealed into a bill on the day it is issued and printed on it, unless `pay_on_paper` is off
    (`snapshot.how_to_pay`, the seven texts). The residents' app shows, beside a bill that is to pay, what was printed on it, or these when nothing was.
    An empty field is `""`. `updated_at`, `updated_by`: the last save that changed one of them; null while nobody wrote any."""
    text: str
    payee: str
    bank: str
    branch: str
    account: str
    link: str
    phone: str
    updated_at: str | None
    updated_by: str | None


class EnergyBillingSettings(WireModel):
    """The billing settings (shared with water). `pay_confirm` (PAY-DETAILS-CONFIRM-2800): a change of the bank account, the payment link or the
    free words in `how_to_pay`, and of the fixed note `business.footer_note` (BILL-NOTE-OK-2810), is asked about (a PUT without `pay_confirmed` is answered 409 `pay_details_need_confirm` with `details.changes` = {field, from,
    to} and `details.confirm`, the `pay_confirmed` of exactly these changes), asked and told to the main administrator, or only logged.
    `pay_on_paper`: how to pay is printed on the bills that are issued from now on.
    `paid_correction_to_pay`: a bill that corrects one that was marked as paid is issued as an ordinary bill to pay, with its day; off: without one.
    `overpaid` (BILL-CREDIT-NEXT-2830): what was paid above a bill comes off the next bill of the customer, or is only shown.
    `explain_unused_reading`: a typed reading of a meter that does not change the bill says why.
    `pdf_engine` on GET only (null while a test renderer is registered)."""
    revision: int
    default_price_mode: PriceMode
    payment_terms: EnergyPaymentTerms
    business: EnergyBusiness
    numbering: EnergyNumbering
    auto: EnergyAutoSettings
    catch_up: EnergyCatchUpSettings
    part_measured: EnergyPartMeasuredSettings
    silent: EnergySilentSettings
    logo: EnergyLogo | None
    how_to_pay: EnergyHowToPay
    pay_confirm: Literal["ask", "ask_and_tell", "log"]
    pay_on_paper: bool
    paid_correction_to_pay: bool
    overpaid: Literal["next_bill", "show"]
    explain_unused_reading: bool
    pdf_engine: EnergyPdfEngine | None = None


class EnergyLogoSaved(WireModel):
    logo: EnergyLogo


# ---------------------------------------------------------------- bills

class EnergyBillSent(WireModel):
    at: str
    how: Literal["email", "hand", "other"]
    note: str | None


class EnergyBillPaid(WireModel):
    at: str
    reference: str | None


class EnergyBillVoid(WireModel):
    at: str | None
    reason: str | None


class EnergyBillPdf(WireModel):
    """stored = the issued bill's PDF is saved; ready = produced on request; failed = the last attempt failed; unavailable = no engine."""
    state: Literal["stored", "ready", "failed", "unavailable"]
    error_code: str | None
    failed_at: str | None
    engine: str | None


class EnergyChangedDetail(WireModel):
    field: Literal["name", "address", "phone", "email", "tax_id"]
    was: str
    now: str


class EnergyAccountCustomerNow(WireModel):
    id: str
    name: str


class BillPaymentCancelled(WireModel):
    at: str
    by: str
    reason: str


class BillCreditOther(WireModel):
    bill_id: str
    number: str


class BillCreditReturn(WireModel):
    """A bill that will ask for `amount` again when this payment is taken back; `reopens`: it is marked as paid now."""
    bill_id: str
    number: str
    amount: str
    reopens: bool


class BillPayment(WireModel):
    """BILL-PAID-AMOUNT-2830: money that was received for a bill (`in`) or went back to the customer (`out`). `bill_id`, `number`: the bill it was written on,
    this one or one that it corrected. A payment is never deleted, only cancelled. `credit` (BILL-CREDIT-NEXT-2830): no money moved, a credit of the other bill came off
    this one (`in`), or the credit of this one came off the other (`out`). `returns`: what taking it back does to other bills."""
    id: str
    bill_id: str
    number: str | None
    direction: Literal["in", "out"]
    amount: str
    on: str
    reference: str
    by: str
    at: str
    cancelled: BillPaymentCancelled | None
    credit: BillCreditOther | None
    returns: list[BillCreditReturn]


class BillPayments(WireModel):
    """`recorded`: every payment that counts has a sum. Without that (a bill that was marked as paid without one) `received` and `over` are null, and so is `left` of a paid bill.
    `left`: what the bill still asks for; `over`: received above its sum, to the customer's credit. `next`: which way the next payment goes; `to_refund`: how much, when it is
    back to the customer. `received` is money alone: `credit_in` came off this bill from other bills, and `credit_out` of what was received here came off others.
    `over_goes_on`: what is paid above this bill will come off the next one.
    `tell_to` (BILL-PAYMENT-TELL-2830): how many residents a message about a cancelled payment reaches; 0 also where no payment can be cancelled."""
    items: list[BillPayment]
    recorded: bool
    received: str | None
    credit_in: str | None
    credit_out: str | None
    over_goes_on: bool
    tell_to: int
    left: str | None
    over: str | None
    next: Literal["in", "out"]
    to_refund: str | None


class BillCreditItem(WireModel):
    bill_id: str
    number: str
    amount: str


class BillCredit(WireModel):
    """What was paid above other bills and comes off this one, `to_pay` after it. Of a draft: what is expected; it is taken when the bill is issued."""
    items: list[BillCreditItem]
    total: str
    to_pay: str


class EnergyBill(EnergyBillSummary):
    """A bill with its sealed document (`snapshot`, ELECTRICITY_BILL_SNAPSHOT.md), the life-cycle marks, the allowed actions and the PDF."""
    snapshot: dict[str, Any]
    snapshot_sha256: str | None
    sent: EnergyBillSent | None
    paid: EnergyBillPaid | None
    payments: BillPayments
    credit: BillCredit | None
    credit_moved: bool = None
    """What comes off it now is not what the bill says (the payment it came from was cancelled)."""
    paid_before_moved: bool = None
    """Of a bill that waits: what it says was paid before it is not what is known now (a payment was cancelled)."""
    void: EnergyBillVoid | None
    actions: list[Literal["recalculate", "delete", "issue", "pdf", "sent", "paid", "correct", "void"]]
    pdf: EnergyBillPdf
    notes: list[EnergyNote]
    """I18N-SYSNOTES-2631: the snapshot's notes for the screens, in the reader's language (outside the sealed snapshot, whose bytes
    and hash do not change)."""
    changed_details: list[EnergyChangedDetail] = None
    """BILL-CORRECT-CUSTOMER-2800 (additive, a draft of a correction): the customer's details that differ from the bill it corrects."""
    account_customer: EnergyAccountCustomerNow = None
    """BILL-CORRECT-CUSTOMER-2800 (additive, a draft): whose the account is today, when that is not the customer of the draft."""


class EnergyBillCounts(WireModel):
    draft: int
    issued: int
    sent: int
    paid: int
    void: int


class EnergyBillsPage(WireModel):
    """A page of bills, the total of the filter, the counts by state and the months that bills end in, newest first (both before the state filter), and the
    live-state revision. `next` as in the list of the customers."""
    items: list[EnergyBillSummary]
    total: int
    next: str | None
    counts: EnergyBillCounts
    months: list[str]
    revision: str


class BillNotMade(WireModel):
    """BILL-FAIL-SHOWN-2820: a group of meters whose automatic bill was not made (electricity and water)."""
    account_id: str
    account_name: str
    customer_name: str | None
    period: EnergyPeriod
    """The oldest days that are missing; `periods`: how many such."""
    periods: int
    reason: str
    """The error code of the last try."""
    attempts: int
    next_try_at: str | None


class DaysNotBilled(WireModel):
    """BILL-DAYS-NOT-BILLED-2820: a group of meters with days on no bill, which nothing will bill by itself (electricity and water)."""
    account_id: str
    account_name: str
    customer_name: str | None
    period: EnergyPeriod
    """The oldest days that are missing; `periods`: how many such."""
    periods: int
    why: Literal["part", "before", "deleted", "cancelled", "between"]


class BillsNotMade(WireModel):
    items: list[BillNotMade]
    unbilled: list[DaysNotBilled]


class EnergyAutoRunCounts(WireModel):
    created: int
    issued: int
    skipped: int
    failed: int


class EnergyAutoState(WireModel):
    runs: EnergyAutoRunCounts
    last_run_at: str | None
    failed_waiting_retry: int


class EnergyBillsState(WireModel):
    """The bills screen's live state for polling (also the ETag); money-free."""
    counts: EnergyBillCounts
    bills_changed_at: str | None
    auto: EnergyAutoState
    revision: str


class EnergyBillActor(WireModel):
    kind: Literal["user", "system"]
    display_name: str | None


class EnergyBillEvent(WireModel):
    at: str
    action: str
    actor: EnergyBillActor
    details: dict[str, Any] | None


class EnergyBillEvents(WireModel):
    items: list[EnergyBillEvent]


class EnergyMeterRef(WireModel):
    id: str
    name: str


class EnergyBilledDays(WireModel):
    """An issued bill that already charges `meters` for the days `from`..`to` (both included)."""
    bill_id: str
    account_id: str
    account_name: str
    customer: EnergyCustomerRef
    number: str
    meters: list[EnergyMeterRef]
    from_: str = Field(alias="from")
    to: str
    multiplied: bool
    """The formulas multiply the meter, so a share cannot be told from a whole."""


class EnergyStoodBefore(WireModel):
    """The part of these days that was before the first bill of the account."""
    first_day: str
    last_day: str
    days: int
    amount: str
    """Their part of the jump, divided evenly."""
    customer: bool
    """Another customer had the place then."""


class EnergyStood(WireModel):
    """METER-CATCH-UP-HOLD-2820: the days in which the number of a meter was read and did not move, until it moved again with this jump."""
    first_day: str
    last_day: str
    days: int
    usual: str | None
    """The most that the meter ordinarily uses in so many days; null: too few days are known to compare with."""
    fits: bool
    """The jump is no more than that, so it is the use of these days and nothing is proposed (`take_off` null)."""
    can_take_off: bool
    """It can be taken off all the same."""
    before: EnergyStoodBefore | None


class EnergyOddReading(WireModel):
    """Steps of a meter that were not an ordinary reading, those of one kind (on one day, when they wait for a person) together; `amount` in kWh
    or m3, null when the reading was lower than the one before it."""
    meter: EnergyMeterRef
    kind: Literal["jump", "uncounted", "reset", "held", "low_limit", "level_down", "maybe_reset", "overcounted", "old_numbers", "offset", "taken_twice", "final_above_limit", "final_unclear", "climbed", "subtracted_silent", "subtracted_opening"]
    """jump: counted; uncounted: a jump that was not; reset: `amount` was counted since; held: waits for the next reading; low_limit: the meter is far
    above its limit every day, so the limit is probably too low (asked about once); level_down: it fell by `amount` and stayed there: up to
    that much was counted too much if the numbers before it were the false ones, otherwise some of what it measured is missing; maybe_reset: a low number
    was dropped, and `amount` is missing if the counter began again there; overcounted: false numbers added up to `amount` before the counter was back at
    its level; old_numbers: it showed lower numbers that were probably old ones sent again, or false ones after the end of the bill: none of them is in the bill (`amount` null); offset: a jump that was counted, and the counter took it into account itself when it was back at its level after the end of the bill;
    subtracted_silent: the formula takes the meter off, and it did not report from `at` to the end of the bill, so the bill may be too high by an amount that
    is not known (`amount` null); `count` 0: it never reported, and `at` is the start of the bill;
    subtracted_opening: the formula takes the meter off, and its first reading, at `at`, is after the beginning of the bill: what it measured before that is not known
    (`amount` null), so the bill may be too high;
    taken_twice: an earlier bill took such a jump off as well, so `amount` is missing here;
    final_above_limit, final_unclear: the meter was replaced, and this part of its final reading was not counted (only told; `amount` null: not known any more); climbed (only in `small`): it rose by `amount` at once, below its
    limit, and also fell shortly before or after the bill, so up to that much may be counted too much. All of it is said of the meter: of a meter that is `subtracted` the bill has it the other way round."""
    at: str
    day: str
    last_day: str
    amount: str | None
    count: int
    pace: int | None
    """low_limit only: the ordinary pace of the meter, Wh or ml an hour."""
    take_off: str | None
    """BILL-JUMP-REMOVE-2800: what is offered to be taken off, when the line can be (POST .../bills/{bid}/jumps); null when it cannot."""
    partly: bool
    """Such a line reaches over the first or the last midnight of the bill: the bill beside it has the other part."""
    subtracted: bool
    """The formula of the bill takes the meter off, so more of the meter is less of the bill."""
    stood: EnergyStood = Field(default=None)  # type: ignore[assignment]
    """Of a jump only, when the number did not move for a day or more before it."""


class EnergyOtherBill(WireModel):
    """Another issued bill, by its number and its days."""
    id: str
    number: str
    period: EnergyPeriod


class EnergyDecidedBill(EnergyOtherBill):
    correction_id: str | None
    """The draft that corrects it, when there is one."""


class EnergyRemovedJump(WireModel):
    """BILL-JUMP-REMOVE-2800: a false jump that was taken off this bill. `amount`: off this bill; `jump`: how large the whole jump was."""
    meter: EnergyMeterRef
    at: str
    day: str
    amount: str
    jump: str
    bill: str | None
    """The number of the earlier bill it was decided in; null when it was decided here, and then it can be put back."""
    decided: EnergyDecidedBill | None
    """BILL-JUMP-MIDNIGHT-2810: that earlier bill, where the jump is put back; null for whoever may not correct bills."""


class EnergyJumpPreview(WireModel):
    """What the bill would be with a jump taken off or put back; nothing is written."""
    amount: str
    total: str


class EnergyBillRef(WireModel):
    id: str
    number: str | None


class EnergyUnbilledHours(WireModel):
    """Hours of a meter around a turnover that are on nobody's bill."""
    meter: EnergyMeterRef
    from_: str = Field(alias="from")
    to: str
    amount: str | None
    """In the unit of the bill; null while the meter is quiet and nobody knows."""
    bill: EnergyBillRef | None
    """The last bill of who left, that a correction would put right; null when it is the bill that is asked about."""
    change: str | None
    """What that correction adds to the bill, below zero when it takes off (kWh, m3). The same for all the meters of one bill; null when only the correction can say."""
    correction_id: str | None
    """The draft that corrects it, when there is one: another one is refused."""
    subtracted: bool
    """The formula of the bill that is asked about takes this meter off."""


class EnergyJumpApart(WireModel):
    """A jump that is in two bills: what this one takes off, and what the other one does, over the whole of it."""
    meter: EnergyMeterRef
    day: str
    here: str
    there: str | None


class EnergyAlsoCorrect(WireModel):
    """BILL-JUMP-MIDNIGHT-2810: another issued bill has a part of the same jump and was made with another decision about it. The later decision counts, so
    `needs` says which of the two is to be corrected. For whoever may not correct bills only `needs` and the jump: there is another bill, and nothing of it."""
    bill: EnergyOtherBill | None
    needs: Literal["other", "this"]
    correction_id: str | None
    """The draft that corrects the bill that needs it, when there is one."""
    change: str | None
    """What the correction adds to that bill, or takes off it (kWh, m3); null when only the correction can say."""
    total: str | None
    new_total: str | None
    jumps: list[EnergyJumpApart]


class EnergyMarkedPayment(WireModel):
    """BILL-VOID-AFTER-PAID-2820: a bill that was marked as paid. A mark without a sum: `total` is the one of the bill. `received`: it is what arrived until `on` (BILL-PAID-AMOUNT-2830), all of
    the bill or a part of it. `from` and `to` are its days."""
    number: str
    total: str
    on: str
    received: bool = None
    from_: str = Field(alias="from")
    to: str


class EnergyBeforeIssue(WireModel):
    """What is said before a bill is issued (electricity and water); `revision` names exactly this and goes back as `seen` of the issue."""
    billed: list[EnergyBilledDays]
    readings: list[EnergyOddReading]
    small: list[EnergyOddReading]
    """Jumps that are ordinary for the meter, or hardly change the bill, and a `climbed`: told, and asked about no more than `unchecked_until`."""
    removed: list[EnergyRemovedJump]
    unbilled_hours: list[EnergyUnbilledHours]
    unchecked_until: str | None
    """The last day of the bill whose readings were deleted already, so nothing can be said about them; it asks for no confirmation."""
    revision: str | None
    reason_required: bool
    """The issue needs a `reason`: a reading of a meter is unusual (409 `issue_needs_confirmation`, 422 `issue_reason_required`)."""
    also: list[EnergyAlsoCorrect]
    """Told, and not asked about. An issued bill says only this and `payments`."""
    payments: list[EnergyMarkedPayment] = None
    """Only when there are such: on the days of a draft, bills that were marked as paid and voided since, so its whole sum is asked again. Of an issued bill: the one
    that no bill in force remembers once this bill is voided."""
    also_unchecked: Literal[True] = None
    """Only of an issued bill, and only when the bills beside it could not be compared: `also` is empty because nobody knows. `payments` was checked."""
    pay_missing: bool
    """The draft asks for money and nobody wrote how to pay (`how_to_pay` of the billing settings), so the tenant will not see it. Told, and not asked about."""


class EnergyAutoRun(WireModel):
    account_id: str
    period: EnergyPeriod
    status: Literal["created", "issued", "skipped", "failed"]
    bill_id: str | None
    error_code: str | None
    attempts: int
    updated_at: str


class EnergyAutoRuns(WireModel):
    items: list[EnergyAutoRun]
