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
