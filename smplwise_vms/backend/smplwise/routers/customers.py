"""CUSTOMER-CARD-2780: the customer behind the bills, the units and the residents (docs/changes/CUSTOMER-CARD-2780.md; the rules and the
permissions: services/customers.py). While `customers.enabled` is off every route answers the uniform 404, a malformed body included."""
from __future__ import annotations

import sqlite3
from datetime import date
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, Query, Request, Response
from fastapi.routing import APIRoute
from pydantic import AfterValidator, BaseModel, ConfigDict, Field, StrictBool, StrictInt, StrictStr, StringConstraints, model_validator
from starlette.concurrency import run_in_threadpool

from ..audit import audit
from ..auth import conn_label, current_principal, current_principal_ro, get_conn, get_read_conn, principal_light, settings_of
from ..errors import not_found
from ..rbac import Principal
from ..services import customer_corrections as corrections
from ..services import customers as svc
from ..wire import customers as W
from ..wire import wire
from ._common import rid as _rid


def _switch_first(request: Request) -> None:
    with request.app.state.db.connection(mode="read", label=conn_label(request)) as conn:
        if svc.enabled(conn):
            return
    principal_light(request)
    raise not_found(svc.msg("not_found"))


class SwitchFirstRoute(APIRoute):
    """The switch is judged before the body (the pattern of routers/tenants.ModuleFirstRoute)."""

    def get_route_handler(self):  # type: ignore[no-untyped-def]
        inner = super().get_route_handler()

        async def switch_first_handler(request: Request) -> Response:
            await run_in_threadpool(_switch_first, request)
            return await inner(request)

        return switch_first_handler


router = APIRouter(route_class=SwitchFirstRoute)


def _day(value: str) -> str:
    """A day of the calendar, written YYYY-MM-DD (periods are compared as texts)."""
    if date.fromisoformat(value).isoformat() != value:
        raise ValueError("date")
    return value


Name = Annotated[StrictStr, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
Day = Annotated[StrictStr, AfterValidator(_day)]
Id = Annotated[StrictStr, StringConstraints(min_length=1, max_length=64)]


class _Body(BaseModel):
    model_config = ConfigDict(extra="forbid")


class HoldingIn(_Body):
    """One unit or one whole floor. `together`: another customer holds it in the same period, and somebody confirmed that."""
    unit_id: Id | None = None
    floor_id: Id | None = None
    starts_on: Day | None = None
    ends_on: Day | None = None
    together: StrictBool = False

    @model_validator(mode="after")
    def _one_place(self) -> HoldingIn:
        if (self.unit_id is None) == (self.floor_id is None):
            raise ValueError("unit_id or floor_id")
        return self


class _Details(_Body):
    kind: Literal["person", "company"] | None = None
    phone: StrictStr | None = Field(None, max_length=40)
    email: StrictStr | None = Field(None, max_length=200)
    tax_id: StrictStr | None = Field(None, max_length=20)
    address: StrictStr | None = Field(None, max_length=300)


class CustomerCreate(_Details):
    name: Name
    energy_customer_id: Id | None = None
    holdings: list[HoldingIn] = Field(default_factory=list, max_length=200)
    contacts: list[Id] = Field(default_factory=list, max_length=50)
    not_same: list[Id] = Field(default_factory=list, max_length=50)


class CustomerPatch(_Details):
    revision: StrictInt
    name: Name | None = None


class AccountRef(_Body):
    medium: Literal["energy", "water"]
    id: Id


class HoldingPatch(_Body):
    """`accounts`: which of the accounts that the refusal `customer_accounts_needed` named belong to this place."""
    revision: StrictInt
    starts_on: Day | None = None
    ends_on: Day | None = None
    accounts: list[AccountRef] | None = Field(None, max_length=50)


class ContactIn(_Body):
    card_id: Id
    sees_bills: StrictBool | None = None


class BillingOpen(_Body):
    revision: StrictInt


class Separation(_Body):
    """`name`: the customer who stays with the places and the people. The billing customer keeps the name on its bills."""
    revision: StrictInt
    name: Name
    kind: Literal["person", "company"] | None = None


class Answer(_Body):
    energy_customer_id: Id
    unit_id: Id
    card_ids: list[Id] = Field(default_factory=list, max_length=50)
    same: StrictBool


class Answers(_Body):
    items: list[Answer] = Field(min_length=1, max_length=500)


def _log(reach: svc.Reach, request: Request, action: str, customer_id: str | None, **details: Any) -> None:
    """What was done, on which customer and to which fields - never a name, a number or an address."""
    audit(reach.conn, actor=reach.principal, action=f"customers.{action}", decision="allowed", resource_type="customer", resource_id=customer_id,
          request_id=_rid(request), details=details or None)


@router.get("/customers", **wire(W.CustomerList))
def list_customers(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn),
                   q: str | None = Query(None, max_length=80)) -> dict[str, Any]:
    return {"items": svc.listing(svc.Reach(conn, principal), q)}


@router.post("/customers", status_code=201, **wire(W.CustomerCard))
def create_customer(body: CustomerCreate, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    reach = svc.Reach(conn, principal)
    cid = svc.create(reach, body.model_dump())
    _log(reach, request, "create", cid, holdings=len(body.holdings), contacts=len(body.contacts), billing=body.energy_customer_id is not None)
    return svc.view(reach, cid)


@router.get("/customers/suggestions", **wire(W.CustomerSuggestions))
def list_suggestions(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    return {"items": svc.suggestions(svc.Reach(conn, principal))}


@router.post("/customers/suggestions", **wire(W.CustomerAnswers))
def answer_suggestions(body: Answers, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """The answers a manager pressed, one or several together: all of them are saved, or none."""
    reach = svc.Reach(conn, principal)
    for a, cid in zip(body.items, svc.answers(reach, [a.model_dump() for a in body.items]), strict=True):
        _log(reach, request, "match", cid, same=a.same, unit=a.unit_id)
    linked = sum(a.same for a in body.items)
    return {"linked": linked, "refused": len(body.items) - linked}


@router.get("/customers/{customer_id}", **wire(W.CustomerCard))
def get_customer(customer_id: str, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    return svc.view(svc.Reach(conn, principal), customer_id)


@router.patch("/customers/{customer_id}", **wire(W.CustomerCard))
def patch_customer(customer_id: str, body: CustomerPatch, request: Request, principal: Principal = Depends(current_principal),
                   conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    reach = svc.Reach(conn, principal)
    fields = svc.update(reach, reach.customer(customer_id), body.revision, body.model_dump(exclude={"revision"}, exclude_unset=True))
    _log(reach, request, "update", customer_id, fields=fields)
    return svc.view(reach, customer_id)


@router.post("/customers/{customer_id}/billing", **wire(W.CustomerCard))
def open_billing(customer_id: str, body: BillingOpen, request: Request, principal: Principal = Depends(current_principal),
                 conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    reach = svc.Reach(conn, principal)
    svc.open_billing(reach, reach.customer(customer_id), body.revision)
    _log(reach, request, "billing", customer_id)
    return svc.view(reach, customer_id)


@router.post("/customers/{customer_id}/holdings", **wire(W.CustomerCard))
def add_holding(customer_id: str, body: HoldingIn, request: Request, principal: Principal = Depends(current_principal),
                conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    reach = svc.Reach(conn, principal)
    reach.customer(customer_id)
    hid = svc.add_holding(reach, customer_id, **body.model_dump())
    _log(reach, request, "holding.add", customer_id, holding=hid)
    return svc.view(reach, customer_id)


@router.patch("/customers/{customer_id}/holdings/{holding_id}", **wire(W.CustomerCard))
def patch_holding(customer_id: str, holding_id: str, body: HoldingPatch, request: Request, principal: Principal = Depends(current_principal),
                  conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """The days of a stay that were typed wrong (services/customer_corrections.py)."""
    reach = svc.Reach(conn, principal)
    patch = body.model_dump(exclude={"revision"}, exclude_unset=True)
    moved = corrections.change_stay(reach, settings_of(request), reach.customer(customer_id), holding_id, body.revision, patch)
    _log(reach, request, "holding.change", customer_id, holding=holding_id, fields=sorted(patch.keys() - {"accounts"}), accounts=moved)
    return svc.view(reach, customer_id)


@router.post("/customers/{customer_id}/separate", **wire(W.CustomerSeparated))
def separate_customer(customer_id: str, body: Separation, request: Request, principal: Principal = Depends(current_principal),
                      conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """It was not the same customer after all."""
    reach = svc.Reach(conn, principal)
    billing, phone_on_card = corrections.separate(reach, reach.customer(customer_id), body.revision, body.name, body.kind)
    _log(reach, request, "separate", customer_id, billing=billing["id"])
    return {"customer": svc.view(reach, customer_id), "billing": billing, "phone_on_card": phone_on_card}


@router.post("/customers/{customer_id}/contacts", **wire(W.CustomerCard))
def set_contact(customer_id: str, body: ContactIn, request: Request, principal: Principal = Depends(current_principal),
                conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    reach = svc.Reach(conn, principal)
    reach.customer(customer_id)
    svc.set_contact(reach, customer_id, body.card_id, body.sees_bills)
    _log(reach, request, "contact.set", customer_id, card=body.card_id, sees_bills=body.sees_bills)
    return svc.view(reach, customer_id)


@router.delete("/customers/{customer_id}/contacts/{card_id}", **wire(W.CustomerCard))
def remove_contact(customer_id: str, card_id: str, request: Request, principal: Principal = Depends(current_principal),
                   conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    reach = svc.Reach(conn, principal)
    reach.customer(customer_id)
    svc.remove_contact(reach, customer_id, card_id)
    _log(reach, request, "contact.remove", customer_id, card=card_id)
    return svc.view(reach, customer_id)
