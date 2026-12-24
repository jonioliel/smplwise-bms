"""CUSTOMER-CARD-2780: the reads that join a customer to what other modules keep about him (services/customer_parts.py) - his card's parts, the
customer of a unit, the customers list. While `customers.enabled` is off every route answers the uniform 404 (routers/customers.py)."""
from __future__ import annotations

import sqlite3
from typing import Any, Literal

from fastapi import APIRouter, Depends, Request

from ..auth import current_principal_ro, get_read_conn, settings_of
from ..rbac import Principal
from ..services import customer_parts as svc
from ..services.customers import Reach
from ..wire import customer_parts as W
from ..wire import wire
from .customers import SwitchFirstRoute

router = APIRouter(route_class=SwitchFirstRoute)


@router.get("/customers/overview", **wire(W.CustomerRows))
def customers_overview(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    return {"items": svc.overview(Reach(conn, principal))}


@router.get("/customers/account-choices", **wire(W.AccountChoices))
def account_choices(request: Request, medium: Literal["electricity", "water"] = "electricity", principal: Principal = Depends(current_principal_ro),
                    conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    return svc.account_choices(Reach(conn, principal), settings_of(request), medium)


@router.get("/customers/units/{unit_id}", **wire(W.UnitCustomer))
def unit_customer(unit_id: str, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    return svc.unit(Reach(conn, principal), unit_id)


@router.get("/customers/{customer_id}/parts", **wire(W.CustomerParts))
def customer_parts(customer_id: str, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    return svc.parts(Reach(conn, principal), customer_id)
