"""Response models of routers/customers.py (CUSTOMER-CARD-2780): one customer behind the bills, his places and his people."""
from __future__ import annotations

from . import ExactModel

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
    """One place he holds or held: a unit, or a whole floor (`unit_id` null). Local calendar days, both ends included."""
    id: str
    unit_id: str | None
    floor_id: str | None
    label: str | None
    kind: str | None
    floor_name: str | None
    building_id: str | None
    building_name: str | None
    starts_on: str | None
    ends_on: str | None
    running: bool
    together: bool


class CustomerContact(ExactModel):
    card_id: str
    name: str
    role: str
    unit_id: str
    left: bool
    sees_bills: bool


class CustomerCard(CustomerHead):
    """`elsewhere`: he also has places or people this caller may not see."""
    holdings: list[CustomerHolding]
    contacts: list[CustomerContact]
    elsewhere: bool


class CustomerList(ExactModel):
    items: list[CustomerHead]


class CustomerSuggestion(ExactModel):
    """A billing customer that looks like the people of a unit. `reasons`: phone / name / unit; `sure`: two of them agree."""
    energy_customer_id: str
    customer_number: str
    name: str
    unit_id: str
    label: str
    kind: str
    floor_name: str
    building_id: str
    building_name: str
    card_ids: list[str]
    people: list[str]
    reasons: list[str]
    sure: bool


class CustomerSuggestions(ExactModel):
    items: list[CustomerSuggestion]


class CustomerAnswers(ExactModel):
    linked: int
    refused: int
