"""Response models of routers/customers.py (CUSTOMER-CARD-2780): one customer behind the bills, his places and his people.

CUSTOMER-TWO-DOORS-2780 (docs/changes/CUSTOMER-TWO-DOORS-2780.md section 1): one creation form, three routes. `CustomerDone` is the
`customer` key of their answers (`POST /energy/customers`, `POST /infra/water/customers`, `POST /tenants/cards`), absent while the customers
are off; `CustomerPreview` is what the form shows before it saves."""
from __future__ import annotations

from typing import Literal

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


# ---------------------------------------------------------------- CUSTOMER-TWO-DOORS-2780: one creation form, two doors

# What one press makes, in the order the form names it: a customer, a place for a customer who is known already, a new contact (a resident
# card), a link to a resident who is registered already, an account of each medium.
Made = Literal["customer", "place", "contact", "resident", "electricity_account", "water_account"]


class CustomerDone(CustomerCard):
    """What one save did on the customer's side: the customer as this caller sees him. `did`: `created` (a new customer), `known` (somebody
    answered "the same customer") or `joined` (the person became a contact of the unit's customer). `replaced`: the customer whose stay in
    the unit ended the day before, null when nobody left."""
    did: Literal["created", "known", "joined"]
    made: list[Made]
    replaced: str | None


class CustomerSamePlace(ExactModel):
    """A place a known customer holds now or later: a unit, or a whole floor (`unit_id` null)."""
    unit_id: str | None
    floor_id: str | None
    label: str | None
    kind: str | None
    floor_name: str | None
    building_name: str | None


class CustomerSame(ExactModel):
    """Somebody who may be the customer that was typed (also `details.same` of the 409 `customer_same`). The answer "yes" sends `same_as`,
    "no" adds to `not_same`: the first of `id` (a customer), `energy_customer_id` (a billing customer nobody linked yet) and `card_id` (a
    resident of no customer) that is not null. `reasons`, the strongest first: `tax`, `phone`, `name`, `unit` (holds the chosen place),
    `person` (a chosen resident is his contact). `can_link` false: "yes" needs a permission of the bills too. The details are absent for a
    caller who may not see them."""
    id: str | None
    energy_customer_id: str | None
    card_id: str | None
    name: str
    customer_number: str | None
    reasons: list[Literal["tax", "phone", "name", "unit", "person"]]
    sure: bool
    can_link: bool
    places: list[CustomerSamePlace]
    phone: str = ""
    email: str = ""
    tax_id: str = ""


class PlaceCustomer(ExactModel):
    """Who holds the chosen place, or a part of it, on the first day or later."""
    id: str
    kind: str
    name: str
    customer_number: str | None
    unit_id: str | None
    floor_id: str | None
    starts_on: str | None
    ends_on: str | None
    together: bool


class PlacePerson(ExactModel):
    """A resident registered in the chosen place. `customer_ids` empty: he belongs to no customer yet."""
    card_id: str
    name: str
    role: str
    unit_id: str
    customer_ids: list[str]


class AccountRef(ExactModel):
    id: str
    name: str


class OfferedMeter(ExactModel):
    """A meter of the place with its last reading (kWh, or cubic metres of water). `unit_id` null: a shared meter of the floor."""
    id: str
    name: str
    unit_id: str | None
    value: float | None
    read_at: str | None


class LeftOutMeter(OfferedMeter):
    """A meter of the place the account does not count. `shared`: the floor's own meter beside the meters of its units (it would be counted
    twice); `charged`: `account` counts it already; `paused`: it does not work now."""
    why: Literal["shared", "charged", "paused"]
    account: AccountRef | None


class AccountOffer(ExactModel):
    """One account over all the meters of the place, for one medium. Only for a caller who may open it. `tariffs` empty: a tariff has to be
    made first. `tariff_id`: the only one, else the one most accounts use, else null."""
    medium: Literal["electricity", "water"]
    meters: list[OfferedMeter]
    left_out: list[LeftOutMeter]
    tariffs: list[AccountRef]
    tariff_id: str | None


class CustomerPreview(ExactModel):
    """What the creation form shows before it saves. Nothing is saved. `more`: this caller may not see who is registered in the place, or in a
    part of it (whether somebody is there is not said). `can_contact`: this caller may register a new contact there."""
    makes: list[Made]
    customers: list[PlaceCustomer]
    people: list[PlacePerson]
    more: bool
    can_contact: bool
    accounts: list[AccountOffer]
    same: list[CustomerSame]
