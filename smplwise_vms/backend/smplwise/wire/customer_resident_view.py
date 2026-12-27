"""Response models of routers/customer_resident_view.py (CUSTOMER-CARD-RESIDENT-VIEW-2810): what the residents' app shows each person of one
customer of the electricity and water bills, and why somebody sees nothing. The bills and the consumption of one person are the app's own
models (wire/tenants_resident.py), so the two answers are the same."""
from __future__ import annotations

from typing import Literal

from . import ExactModel
from .resident_bills import BillsHidden, BillsNewNumber
from .tenants_resident import ResidentBills, ResidentUsageKind

NO_JSON: frozenset[str] = frozenset()
UNMODELLED: frozenset[str] = frozenset()


class ResidentViewBills(ExactModel):
    """Issued bills of this customer, of the kinds the caller may see. `first` and `last`: their first and last local calendar day, null when
    there are none. Never an amount."""
    count: int
    first: str | None
    last: str | None


class ResidentViewPerson(ExactModel):
    """One of the customer's people. `bills`: what the app answers his number now. `app`: a device of his number is connected, without which
    nobody looks at them. `since` and `until`: his own days at this customer (`until` null: they go on); both null when nothing is open to him.
    `starts_on`: his first day at this customer while it is still ahead and nothing here is open to him (`not_yet`), else null.

    `why`: what stands between him and the bills, in the order in which it is put right; empty when nothing does. More than one may hold at once,
    and two of them may be said beside bills that are shown (`no_app`, `new_number`):
    `left` - his days here are over; `not_yet` - his first day here has not come (`starts_on`); `not_marked` - he is not marked as receiving bills; `no_number` - his card has no telephone number;
    `no_app` - no device is connected; `new_number` - bills of the days before a new number wait until it is confirmed as his (`waiting`);
    `no_bills` - no bill was issued yet; `no_days` - nobody wrote since when the place is held, or the card is not of a place of this customer;
    `no_unit` - bills of his days are shown to nobody because their meter has no unit, or another one (`CustomerResidentView.hidden`);
    `other_days` - every bill is of days that are not his.

    `with_mark`: what the app would answer him if he were marked, for whoever is not (null for whoever is). `waiting`: the bills that the new
    number closes; `opens_on`: when they open by themselves (UTC), null when only the office opens them. `new_number`: the same in full, only for
    a caller who may ask it of this card (GET /resident-bills/new-number/{card_id}), and null when no number was replaced."""
    card_id: str
    app: bool
    starts_on: str | None
    since: str | None
    until: str | None
    bills: ResidentViewBills
    with_mark: ResidentViewBills | None
    waiting: ResidentViewBills
    opens_on: str | None
    why: list[Literal["left", "not_yet", "not_marked", "no_number", "no_app", "new_number", "no_bills", "no_days", "no_unit", "other_days"]]
    new_number: BillsNewNumber | None


class CustomerResidentView(ExactModel):
    """The whole card in one answer. `kinds`: the kinds of bills this caller may see, of every place
    of the customer; `without`: the other kinds that this installation has, of which nothing is said. With no kind at all there are no people either. `app_on`: the residents'
    app is open in this installation. `issued`: how many bills of these kinds were issued to the customer. `people`: those the caller may see,
    in the order of the card; `elsewhere`: there are more. `hidden`: the bills that nobody of his is shown because of a meter's unit."""
    customer_id: str
    kinds: list[Literal["electricity", "water"]]
    without: list[Literal["electricity", "water"]]
    app_on: bool
    issued: int
    people: list[ResidentViewPerson]
    elsewhere: bool
    hidden: list[BillsHidden]


class ResidentViewOne(ExactModel):
    """What the app answers one person about this customer: GET /<prefix>/api/bills (`bills`, null where the app answers that there is nothing)
    and GET /<prefix>/api/bills/usage (`usage`). `kinds` and `usage_kinds`: the kinds of bills, and of consumption, that this caller may see;
    `without`: as on the card. `other_customer`: his app shows bills of another customer too, on whose card this caller reads them."""
    card_id: str
    kinds: list[Literal["electricity", "water"]]
    without: list[Literal["electricity", "water"]]
    other_customer: bool
    usage_kinds: list[Literal["electricity", "water"]]
    bills: ResidentBills | None
    usage: list[ResidentUsageKind]
