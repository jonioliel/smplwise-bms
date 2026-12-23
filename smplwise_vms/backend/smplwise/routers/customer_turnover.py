"""CUSTOMER-TURNOVER-2780: one action when a unit or a floor passes from one customer to the next (docs/changes/CUSTOMER-TURNOVER-2780.md;
the rules: services/customer_turnover.py). `customer_id` in the path is who leaves. While `customers.enabled` is off every route answers
the uniform 404 of routers/customers.py."""
from __future__ import annotations

import sqlite3
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, Request
from pydantic import Field, StrictBool, StrictStr, model_validator

from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn, settings_of
from ..i18n import lang_of, localize
from ..rbac import Principal
from ..services import customer_turnover as svc
from ..services import customers
from ..wire import customer_turnover as W
from ..wire import wire
from ._common import rid as _rid
from .customers import Day, Id, Name, SwitchFirstRoute, _Body, _Details

router = APIRouter(route_class=SwitchFirstRoute)

Clock = Annotated[StrictStr, Field(pattern=r"^([01]\d|2[0-3]):[0-5]\d$")]


class ResidentIn(_Body):
    """TURNOVER-HOUR-AND-CARD-2800: the resident card of who enters. Empty: the server proposes one - a new card for a person, and a question
    when there is one already. `make` false: none. `card_id`: this card of the building is the same person, and it gets the place as well.
    `name`: who is registered, for a business."""
    make: StrictBool = True
    card_id: Id | None = None
    name: Name | None = None


class NextIn(_Details):
    """Who enters: a customer that exists (`customer_id`), or a new one (`name` and the details of POST /customers). Without `resident` no word
    is said about a resident card, and none is made."""
    customer_id: Id | None = None
    name: Name | None = None
    energy_customer_id: Id | None = None
    not_same: list[Id] = Field(default_factory=list, max_length=50)
    contacts: list[Id] = Field(default_factory=list, max_length=50)
    resident: ResidentIn | None = None

    @model_validator(mode="after")
    def _one_way(self) -> NextIn:
        if (self.customer_id is None) == (self.name is None):
            raise ValueError("customer_id or name")
        if self.customer_id is not None and self.model_fields_set - {"customer_id", "contacts", "resident"}:
            raise ValueError("the details of a customer that exists are changed on the customer card")
        return self


class TypedIn(_Body):
    """What a person read on a meter: where the last bill ends (`closing`) or where the next account begins (`opening`), when the two are not the
    same instant. In the unit of the bill (kWh, m3)."""
    medium: Literal["energy", "water"]
    meter_id: Id
    side: Literal["closing", "opening"] = "closing"
    value: StrictStr = Field(pattern=r"^\d{1,12}(\.\d{1,3})?$")


class AccountRef(_Body):
    medium: Literal["energy", "water"]
    id: Id


class TurnoverIn(_Body):
    """`starts_on`: the first day of who enters (required with `next`). `ends_on`: the last day of who leaves; without it, the day before
    `starts_on`. `accounts`: which accounts pass on; without it, all of them when this is the only place he holds. `leaving`: the residents
    who leave with him; without it, all of his people in this place.
    TURNOVER-HOUR-AND-CARD-2800: `ends_time` / `starts_time`, HH:MM of the installation's clock, when the place passes inside a day; without
    `ends_on` he leaves in the instant the next one enters. `ends_later` / `starts_later`: the second of an hour that came twice."""
    holding_id: Id
    starts_on: Day | None = None
    starts_time: Clock | None = None
    starts_later: StrictBool = False
    ends_on: Day | None = None
    ends_time: Clock | None = None
    ends_later: StrictBool = False
    next: NextIn | None = None
    accounts: list[AccountRef] | None = Field(None, max_length=50)
    leaving: list[Id] | None = Field(None, max_length=200)
    typed: list[TypedIn] = Field(default_factory=list, max_length=200)

    @model_validator(mode="after")
    def _days(self) -> TurnoverIn:
        if (self.next is None) != (self.starts_on is None):
            raise ValueError("starts_on goes with next")
        if self.starts_on is None and self.ends_on is None:
            raise ValueError("ends_on")
        if (self.starts_time and self.starts_on is None) or (self.ends_time and self.ends_on is None):
            raise ValueError("an hour goes with its day")
        if self.starts_on is not None and self.ends_on is not None and self.ends_on >= self.starts_on and not (self.starts_time or self.ends_time):
            raise ValueError("ends_on is before starts_on")
        if len({(x.medium, x.meter_id, x.side) for x in self.typed}) < len(self.typed):
            raise ValueError("a meter is typed twice")
        return self


class TurnoverSave(TurnoverIn):
    """The same body, with the `plan` of the preview the person approved. `reason`: needed when a typed reading is far from the measured one."""
    plan: StrictStr = Field(min_length=16, max_length=80)
    accept_missing: StrictBool = False
    reason: StrictStr | None = Field(None, max_length=300)
    client_request_id: StrictStr = Field(min_length=8, max_length=80)


def _out(conn: sqlite3.Connection, principal: Principal, value: dict[str, Any]) -> dict[str, Any]:
    return localize(value, lang_of(conn, principal))


@router.post("/customers/{customer_id}/turnovers/preview", **wire(W.TurnoverPreview))
def preview_turnover(customer_id: str, body: TurnoverIn, request: Request, principal: Principal = Depends(current_principal_ro),
                     conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """What the action would do and what is missing. Read only."""
    return _out(conn, principal, svc.preview(customers.Reach(conn, principal), settings_of(request), customer_id, body.model_dump()))


@router.post("/customers/{customer_id}/turnovers", status_code=201, **wire(W.Turnover))
def save_turnover(customer_id: str, body: TurnoverSave, request: Request, principal: Principal = Depends(current_principal),
                  conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """All of it, or nothing. The same `client_request_id` again answers with what the first one did."""
    return _out(conn, principal, svc.save(customers.Reach(conn, principal), settings_of(request), customer_id, body.model_dump(), _rid(request)))


@router.get("/customers/{customer_id}/turnovers", **wire(W.TurnoverList))
def list_turnovers(customer_id: str, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The turnovers this customer left or entered by, the newest first, and whether each can still be undone."""
    return _out(conn, principal, {"items": svc.listing(customers.Reach(conn, principal), customer_id)})


@router.post("/customers/{customer_id}/turnovers/{turnover_id}/undo", **wire(W.TurnoverUndone))
def undo_turnover(customer_id: str, turnover_id: str, request: Request, principal: Principal = Depends(current_principal),
                  conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Back to how it was before, as long as nobody issued a bill of it."""
    return _out(conn, principal, svc.undo(customers.Reach(conn, principal), settings_of(request), customer_id, turnover_id, _rid(request)))
