"""Response models of routers/resident_bills.py (RESIDENT-BILLS-2790): what residents reported as paid, and which bills no resident is shown,
for whoever keeps the bills. What the residents themselves are sent: wire/tenants_resident.py."""
from __future__ import annotations

from typing import Literal

from . import ExactModel

NO_JSON: frozenset[str] = frozenset()
UNMODELLED: frozenset[str] = frozenset()


class BillReportPeriod(ExactModel):
    """Local calendar days, both included."""
    start: str
    end: str


class BillReport(ExactModel):
    """One bill a resident says he paid, waiting for an answer. Approving it is the bill's own "paid" mark (POST /energy/bills/{id}/paid,
    POST /infra/water/bills/{id}/paid); declining it is here. `means`: what he said he paid with, null when he did not say."""
    kind: Literal["electricity", "water"]
    bill_id: str
    number: str
    customer_number: str
    customer_name: str
    period: BillReportPeriod
    total: str
    due_on: str | None
    means: Literal["cash", "cheque", "transfer", "app", "other"] | None
    reported_at: str
    row_version: int
    paid_total: str | None  # of the bill this one corrects, which was marked as paid already (BILL-CORRECTED-LIST-2820)
    left: str  # what the bill still asks for: less than its `total` when a part was paid (BILL-PAID-AMOUNT-2830)
    difference: str | None  # to the paid bill this one corrects, below 0 to refund (BILL-CORRECTED-LIST-2820)


class BillReports(ExactModel):
    """The oldest report first; only the kinds of bills the caller may keep."""
    items: list[BillReport]


class BillHiddenMeter(ExactModel):
    id: str
    name: str


class BillsHidden(ExactModel):
    """The bills of one customer and one kind that nobody of his is shown in the residents' app, although a person of his is marked to
    receive them, because nobody can say which of his units they are of. `reason`: `no_place` - a meter of the bill has no unit; `other_unit` - a
    meter stands in a unit that was not his on the days of the bill. `meters`: those meters, to be given their place."""
    kind: Literal["electricity", "water"]
    customer_id: str
    customer_number: str
    customer_name: str
    bills: int
    reason: Literal["no_place", "other_unit"]
    meters: list[BillHiddenMeter]


class BillsHiddenList(ExactModel):
    """By the customer's name; only the kinds of bills the caller may keep. Empty when every bill says its unit."""
    items: list[BillsHidden]


class BillsBeforeNumber(ExactModel):
    """The issued bills of the days before the new number, of the kinds the caller may keep: those that are closed because of it, or that a
    confirmation opened. `first` and `last`: their first and last local calendar day, null when there are none. Never an amount."""
    count: int
    first: str | None
    last: str | None


class BillsNewNumber(ExactModel):
    """RESIDENT-BILLS-PHONE-OK-2800: whether the bills of the days before a new number on a resident's card are shown to that number.

    `state`: `none` - no number was replaced, nothing is closed; `waiting` - closed until the office confirms it is the same resident;
    `confirmed`; `withdrawn` - closed until it is confirmed again: the confirmation was taken back, or a restore brought the number back
    (`said_by` null); `open` - nobody confirmed, and the installation lets them open by themselves (`rule`). `rule` is the setting
    `bills.new_number`: `office` or `after_week`. `opens_on`: when they open by themselves (UTC), only while `waiting` under `after_week`.
    `number` and `number_before`: two last digits, null for who may not see the residents' numbers; '' - none; `number_before` null - also when the
    log does not have it any more. `changed_by` and `said_by`:
    names of users, null when not known. `said_at`: when it was confirmed. `receives_bills`: the card has the mark; without it nothing opens.
    `may_confirm` / `may_withdraw`: this caller, now; `why_not`: he wrote the number himself, or it is not known who did."""
    card_id: str
    revision: int
    rule: Literal["office", "after_week"]
    state: Literal["none", "waiting", "confirmed", "withdrawn", "open"]
    opens_on: str | None
    changed_at: str | None
    changed_by: str | None
    number: str | None
    number_before: str | None
    said_at: str | None
    said_by: str | None
    receives_bills: bool
    bills: BillsBeforeNumber
    may_confirm: bool
    may_withdraw: bool
    why_not: Literal["wrote_the_number", "writer_unknown"] | None
