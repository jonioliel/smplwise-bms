"""Response models of routers/customer_doors.py (CUSTOMER-TWO-DOORS-2780): what the creation form shows before it saves. What a save answers is
`customers.CustomerDone`, inside the answers of the electricity's, the water's and the residents' own routes."""
from __future__ import annotations

from typing import Literal

from pydantic import Field

from . import ExactModel
from .customers import Made
from .unit_name import UnitName

NO_JSON: frozenset[str] = frozenset()
UNMODELLED: frozenset[str] = frozenset()


class CustomerSamePlace(ExactModel):
    """A place a known customer holds now or later: a unit, or a whole floor (`unit_id` null)."""
    unit_id: str | None
    floor_id: str | None
    label: str | None
    kind: str | None
    unit_name: UnitName | None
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
    """Who holds the chosen place, or a part of it, on the first day or later. `holding_id`: the stay (for a turnover of the unit); `turns`: it is
    the only stay there, and this caller may turn it over."""
    id: str
    kind: str
    name: str
    customer_number: str | None
    holding_id: str
    unit_id: str | None
    floor_id: str | None
    starts_on: str | None
    ends_on: str | None
    together: bool
    turns: bool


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


class FirstDays(ExactModel):
    """Both ends included."""
    from_: str = Field(alias="from")
    to: str


class AccountOffer(ExactModel):
    """One account over all the meters of the place, for one medium. Only for a caller who may open it. `tariffs` empty: a tariff has to be
    made first. `tariff_id`: the only one, else the one most accounts use, else null. `by_hand`: the customer's first days that are over
    already - the automatic run makes no bill of them, so somebody does it by hand."""
    medium: Literal["electricity", "water"]
    meters: list[OfferedMeter]
    left_out: list[LeftOutMeter]
    tariffs: list[AccountRef]
    tariff_id: str | None
    by_hand: FirstDays | None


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
