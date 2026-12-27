"""Response models of routers/customer_parts.py (CUSTOMER-CARD-2780): what other modules keep about a customer. A part is null when its module
is off or the caller may not open the screen it comes from."""
from __future__ import annotations

from . import ExactModel
from .customers import CustomerHead, CustomerHolding
from .unit_name import UnitName

NO_JSON: frozenset[str] = frozenset()
UNMODELLED: frozenset[str] = frozenset()


class CustomerOwed(ExactModel):
    """What waits for payment in electricity and water. `late`: how many of the open ones passed the due date stored on them. Of a bill that corrects
    a paid one only the difference waits, and never late. `to_refund`, `to_add` (a part of `to_pay`): the differences of such bills, each side by
    itself; `refund_marked`: what was to refund when a correction was marked as paid; `paid_voided`: marked as paid, and the bill that corrected it was voided. Each is absent when there is nothing to say."""
    to_pay: str
    open: int
    late: int
    to_refund: str = None
    to_add: str = None
    refund_marked: str = None
    paid_voided: str = None


class CustomerBill(ExactModel):
    """One bill of the bills screens. `utility`: power / water; `state`: open / late / paid / corrected; the last day is included. `to_pay`: only of a corrected one
    (it corrects a bill that was marked as paid): what is left of its `total`. `difference`
    to what was paid, below 0 to refund, also of one that is to pay as any bill (the setting `paid_correction_to_pay`)."""
    id: str
    utility: str
    account_id: str
    number: str
    starts_on: str
    ends_on: str
    due_date: str | None
    total: str
    state: str
    to_pay: str = None
    difference: str = None
    refund_marked: str = None  # it was marked as paid with this to refund (BILL-CORRECTED-LIST-2820)


class CustomerBillsOfAll(ExactModel):
    power: int = None
    water: int = None


class CustomerBills(CustomerOwed):
    """`of_all`: how many bills there are of a utility that has more than the ones in `items`."""
    items: list[CustomerBill]
    of_all: CustomerBillsOfAll = None


class CustomerUsed(ExactModel):
    """The consumption printed on his last bill (kWh or cubic metres)."""
    ends_on: str
    amount: str


class CustomerUse(ExactModel):
    power: CustomerUsed | None
    water: CustomerUsed | None


class CustomerMeter(ExactModel):
    """The days the meter counted for him, both included; `ends_on` null: it still does. The meter goes on counting for the next customer, so
    what it measured outside these days is not his. A meter that counted for him twice is there twice, with the same id."""
    id: str
    utility: str
    name: str
    starts_on: str
    ends_on: str | None


class CustomerDue(ExactModel):
    """A charge of the building (the house committee) on a unit he held on its due date. `state`: unpaid / late / reported / paid / exempt."""
    id: str
    charge_id: str
    title: str
    unit_id: str
    label: str
    unit_name: UnitName | None
    due_date: str
    amount_minor: int
    currency: str
    state: str


class CustomerInquiry(ExactModel):
    id: str
    subject: str
    state: str
    open: bool
    created_at: str


class CustomerReached(ExactModel):
    """How one of his people is reached: `app` / `wa` / `none`, as the residents screen says it to this caller."""
    card_id: str
    channel: str


class CustomerCan(ExactModel):
    """What this caller may change: his details; his units and his people (each change is checked again on its own)."""
    details: bool
    places: bool


class CustomerParts(ExactModel):
    can: CustomerCan
    people: list[CustomerReached]
    bills: CustomerBills | None
    bills_lost: bool
    use: CustomerUse
    meters: list[CustomerMeter]
    dues: list[CustomerDue] | None
    inquiries: list[CustomerInquiry] | None


class CustomerBefore(ExactModel):
    """Who held the unit before."""
    id: str
    name: str
    starts_on: str | None
    ends_on: str


class UnitCustomer(ExactModel):
    """The customer of a unit today, in short. `also`: the others who hold it at the same time (`others`: how many). `turns`: which of them this
    caller may turn over to somebody else."""
    customer: CustomerHead | None
    holding: CustomerHolding | None
    others: int
    also: list[CustomerHead]
    turns: list[str]
    bills: CustomerOwed | None
    use: CustomerUse
    meters: list[CustomerMeter]
    before: CustomerBefore | None


class CustomerPlace(ExactModel):
    unit_id: str | None
    floor_id: str | None
    label: str | None
    kind: str | None
    unit_name: UnitName | None
    floor_name: str | None
    building_name: str | None


class CustomerRow(ExactModel):
    """One line of the customers list. `id` null: a billing customer that was not matched to a unit yet."""
    id: str | None
    energy_customer_id: str | None
    kind: str | None
    name: str
    places: list[CustomerPlace]
    bills: CustomerOwed | None


class CustomerRows(ExactModel):
    items: list[CustomerRow]


class AccountChoice(ExactModel):
    id: str
    name: str


class AccountMeterChoice(AccountChoice):
    measured_from: str = None  # METER-OPENING-READING-2830: a water meter only; a new group begins there


class AccountChoices(ExactModel):
    """What an account of the electricity or of the water is made of, by name only (CUSTOMER-ROLE-2800)."""
    tariffs: list[AccountChoice]
    meters: list[AccountMeterChoice]
