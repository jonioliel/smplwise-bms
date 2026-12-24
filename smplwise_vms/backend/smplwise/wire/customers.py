"""Response models of routers/customers.py (CUSTOMER-CARD-2780): one customer behind the bills, his places and his people.

CUSTOMER-TWO-DOORS-2780 (docs/changes/CUSTOMER-TWO-DOORS-2780.md section 1): one creation form, three routes. `CustomerDone` is the
`customer` key of their answers (`POST /energy/customers`, `POST /infra/water/customers`, `POST /tenants/cards`), absent while the customers
are off. What the form shows before it saves: wire/customer_doors.py."""
from __future__ import annotations

from typing import Literal

from . import ExactModel
from .unit_name import UnitName

NO_JSON: frozenset[str] = frozenset()
UNMODELLED: frozenset[str] = frozenset()


class CustomerBilling(ExactModel):
    """The billing customer (electricity and water). None on a customer without an account yet, and for a caller without `energy.view`."""
    id: str
    customer_number: str
    closed: bool


class CustomerHead(ExactModel):
    """One customer. The contact details are absent for a caller who may not see them."""
    id: str
    kind: str
    name: str
    revision: int
    billing: CustomerBilling | None
    phone: str = ""
    email: str = ""
    tax_id: str = ""
    address: str = ""


class CustomerHolding(ExactModel):
    """One place he holds or held: a unit, or a whole floor (`unit_id` null). Local calendar days, both ends included. `starts_time` / `ends_time`
    (HH:MM): only of a stay that begins or ends inside a day."""
    id: str
    unit_id: str | None
    floor_id: str | None
    label: str | None
    kind: str | None
    unit_name: UnitName | None
    floor_name: str | None
    building_id: str | None
    building_name: str | None
    starts_on: str | None
    ends_on: str | None
    starts_time: str | None = None
    ends_time: str | None = None
    running: bool
    together: bool


class CustomerContact(ExactModel):
    """`sees_bills`: null for a caller who does not see whether the customer has bills. `bills_until`: the last day it is good for (a
    turnover wrote it); null: no end. `read_only` (absent otherwise): of a building whose residents the caller reads and does not manage."""
    card_id: str
    name: str
    role: str
    unit_id: str
    left: bool
    sees_bills: bool | None
    bills_until: str | None
    read_only: bool = False


class CustomerMay(ExactModel):
    """What this caller may put right on the card. `details`: the fields of his details; `water_details`: whether the form of
    the water changes them; `gives_bills`: say who receives the bills; `entry_day`: the first day of a stay; `separate`: the match with the bills was wrong; `turns`: the stays he may turn over to somebody else."""
    details: list[str]
    water_details: bool
    gives_bills: bool
    entry_day: bool
    separate: bool
    turns: list[str]


class CustomerCard(CustomerHead):
    """`elsewhere`: he also has places or people this caller may not see. `partial`: some parts are closed to this caller, about every
    customer alike. `left_over`: the details (of those this caller sees) that may be of a resident who was erased, until the office saves
    them again or empties them."""
    holdings: list[CustomerHolding]
    contacts: list[CustomerContact]
    elsewhere: bool
    may: CustomerMay | None = None
    partial: bool = False
    left_over: list[str] = []


class CustomerBillsSide(ExactModel):
    id: str
    customer_number: str
    name: str


class CustomerSeparated(ExactModel):
    """Two customers again: the one of the places and the people, and the one of the bills. `phone_on_card`: a telephone of his, if there is
    one, stays on his resident card alone, because this caller does not see the telephones of that building."""
    customer: CustomerCard
    billing: CustomerBillsSide
    phone_on_card: bool


class CustomerList(ExactModel):
    items: list[CustomerHead]


class CustomerDetailDiffers(ExactModel):
    """One detail that the two sides write differently. After the match the one of the bills stays."""
    field: str
    bills: str
    residents: str


class CustomerSuggestion(ExactModel):
    """A billing customer that looks like the people of a unit. `reasons`: phone / name / unit; `sure`: two of them agree and no detail differs.
    `adds`: the details only the customer of the unit has, which go over to the bills."""
    energy_customer_id: str
    customer_number: str
    name: str
    unit_id: str
    label: str
    kind: str
    unit_name: UnitName | None
    floor_name: str
    building_id: str
    building_name: str
    card_ids: list[str]
    people: list[str]
    reasons: list[str]
    adds: list[str]
    differs: list[CustomerDetailDiffers]
    sure: bool


class CustomerSuggestions(ExactModel):
    items: list[CustomerSuggestion]


class CustomerAnswers(ExactModel):
    linked: int
    refused: int


# ---------------------------------------------------------------- CUSTOMER-TWO-DOORS-2780: one creation form, two doors

# What one press makes, in the order the form names it: a customer, a place for a customer who is known already, a new contact (a resident
# card), a link to a resident who is registered already, an account of each medium.
Made = Literal["customer", "place", "contact", "resident", "electricity_account", "water_account"]


class CustomerDone(CustomerCard):
    """What one save did on the customer's side: the customer as this caller sees him. `did`: `created` (a new customer), `known` (somebody
    answered "the same customer") or `joined` (the person became a contact of the unit's customer)."""
    did: Literal["created", "known", "joined"]
    made: list[Made]
