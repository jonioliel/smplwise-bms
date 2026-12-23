"""CUSTOMER-TWO-DOORS-2780: one creation form, two doors (docs/changes/CUSTOMER-TWO-DOORS-2780.md; the rules: services/customer_doors.py).

This module has the `customer` key that the three creation routes of today take while `customers.enabled` is on - `POST /energy/customers`,
`POST /infra/water/customers` (`BillsSaid`) and `POST /tenants/cards` (`ResidentSaid`) - and the preview of the same choices, which saves
nothing. While the switch is off the three routes do not know the key and the preview answers the uniform 404."""
from __future__ import annotations

import sqlite3
from collections.abc import Iterator
from contextlib import contextmanager
from typing import Any, Literal, TypeVar

from fastapi import APIRouter, Depends, Request
from fastapi.exceptions import RequestValidationError
from pydantic import BaseModel, Field, StrictBool, StrictStr, TypeAdapter, ValidationError, model_validator

from ..auth import current_principal_ro, get_read_conn, settings_of
from ..rbac import Principal
from ..services import customer_doors as svc
from ..services.energy_formula import MAX_METERS
from ..services.tenants import activity
from ..services.tenants.model import FieldInvalid
from ..services.tenants.store import TenantsError
from ..wire import customer_doors as W
from ..wire import wire
from ._common import rid as _rid
from .customers import Day, Id, Name, SwitchFirstRoute, _Body

router = APIRouter(route_class=SwitchFirstRoute)

UNITS_MAX = 200


class PlaceIn(_Body):
    """Where the customer is: units (one or several) or a whole floor. `starts_on`: his first day, null when nobody knows. `together`:
    somebody else holds it in the same period, and the person at the screen confirmed that they share it."""
    unit_ids: list[Id] = Field(default_factory=list, max_length=UNITS_MAX)
    floor_id: Id | None = None
    starts_on: Day | None = None
    together: StrictBool = False

    @model_validator(mode="after")
    def _one_kind(self) -> PlaceIn:
        if bool(self.unit_ids) == (self.floor_id is not None):
            raise ValueError("unit_ids or floor_id")
        return self


class ContactNew(_Body):
    """A new resident card for the customer, in the chosen place. What is left out is the customer's own name and number."""
    name: Name | None = None
    phone: StrictStr | None = Field(None, max_length=40)
    role: Literal["owner", "tenant", "business", "other"] | None = None


class AccountNew(_Body):
    """One account that sums the meters of the place (`accounts[].meters` of the preview). Without `tariff_id`: the only tariff there is.
    Without `name`: the customer's name."""
    medium: Literal["electricity", "water"]
    meter_ids: list[Id] = Field(min_length=1, max_length=MAX_METERS)
    tariff_id: Id | None = None
    name: Name | None = None


class _Said(_Body):
    """What both doors say. `contacts`: resident cards that are registered already and are this customer ("this is the customer").
    `same_as` / `not_same`: the answers to "is it the same customer?"."""
    kind: Literal["person", "company"] | None = None
    contacts: list[Id] = Field(default_factory=list, max_length=50)
    accounts: list[AccountNew] = Field(default_factory=list, max_length=20)
    same_as: Id | None = None
    not_same: list[Id] = Field(default_factory=list, max_length=50)


class BillsSaid(_Said):
    """`customer` of the electricity's and the water's creation. No `place`: a customer without a unit."""
    place: PlaceIn | None = None
    contact: ContactNew | None = None


class ResidentSaid(_Said):
    """`customer` of a new resident card. The place is the card's unit and the first day is its `lives_from`. In a unit with one customer
    the person joins him; `join` names one of several. `replace`: "a new customer instead of this one", which is always refused with the stay the
    turnover needs. `name`, `tax_id`: a new customer's, when he is not the person himself (a business)."""
    name: Name | None = None
    tax_id: StrictStr | None = Field(None, max_length=20)
    join: Id | None = None
    replace: Id | None = None

    @model_validator(mode="after")
    def _one_answer(self) -> ResidentSaid:
        if (self.join and (self.replace or self.same_as)) or (self.replace and self.replace == self.same_as):
            raise ValueError("join, replace or same_as")
        return self


class PreviewIn(_Body):
    """The form as it is filled in now. `door`: `electricity`, `water` (then `customer` is `BillsSaid`) or `residents` (`unit_id`,
    `lives_from`, and `customer` is `ResidentSaid`)."""
    door: Literal["electricity", "water", "residents"]
    name: StrictStr = Field("", max_length=200)
    phone: StrictStr = Field("", max_length=40)
    tax_id: StrictStr = Field("", max_length=20)
    unit_id: Id | None = None
    lives_from: Day | None = None
    customer: dict[str, Any] = Field(default_factory=dict)


M = TypeVar("M", bound=BaseModel)


def checked(model: type[M], value: Any, *at: str) -> M:
    """`value` as this model, with FastAPI's own answer when it is not: the model of a body can depend on the switch."""
    try:
        return TypeAdapter(model).validate_python(value, from_attributes=True)
    except ValidationError as e:
        raise RequestValidationError([{**err, "loc": (*at, *err["loc"])} for err in e.errors(include_url=False)]) from None


@contextmanager
def card_refusals(*at: str) -> Iterator[None]:
    """The refusals of a resident card, as the residents' own routes answer them; `at`: where its fields are in this body."""
    from . import tenants

    try:
        yield
    except FieldInvalid as e:
        raise tenants._invalid(FieldInvalid(".".join((*at, e.field)), e.code)) from e
    except TenantsError as e:
        raise tenants._refusal(e) from e


def save_bills(request: Request, conn: sqlite3.Connection, principal: Principal, door: str, body: Any) -> svc.Saved:
    """The electricity's and the water's creation while the customers are on (`body`: the route's own fields and `customer`)."""
    with card_refusals("customer", "contact"):
        return svc.save_bills(svc.Door(conn, principal), settings_of(request), door, body.model_dump(exclude={"customer"}), body.customer.model_dump(),
                              activity.user(principal, _rid(request)))


@router.post("/customers/preview", **wire(W.CustomerPreview))
def preview(body: PreviewIn, request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """What this form would make, who may already be the same customer, and the accounts that can be opened. Saves nothing."""
    said = checked(ResidentSaid if body.door == "residents" else BillsSaid, body.customer, "body", "customer").model_dump()
    typed = {"name": said.get("name") or body.name, "phone": body.phone, "tax_id": said.get("tax_id") or body.tax_id}
    return svc.preview(svc.Door(conn, principal), settings_of(request), body.door, typed, said, unit_id=body.unit_id, starts_on=body.lives_from)
