"""CUSTOMER-CARD-RESIDENT-VIEW-2810: what the residents' app shows each person of a customer (services/customer_resident_view.py). One request for the
whole card, and one for the person that somebody opens. While `customers.enabled` or `bills.enabled` is off both answer the uniform 404."""
from __future__ import annotations

import sqlite3
from typing import Any

from fastapi import APIRouter, Depends, Request

from ..auth import current_principal_ro, get_read_conn, settings_of
from ..rbac import Principal
from ..services import customer_resident_view as svc
from ..services.customers import Reach
from ..wire import customer_resident_view as W
from ..wire import wire
from .customers import SwitchFirstRoute

router = APIRouter(route_class=SwitchFirstRoute)


@router.get("/customers/{customer_id}/resident-view", **wire(W.CustomerResidentView))
def resident_view(customer_id: str, request: Request, principal: Principal = Depends(current_principal_ro),
                  conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    return svc.card(Reach(conn, principal), settings_of(request).data_dir, customer_id)


@router.get("/customers/{customer_id}/resident-view/{card_id}", **wire(W.ResidentViewOne))
def resident_view_one(customer_id: str, card_id: str, request: Request, principal: Principal = Depends(current_principal_ro),
                      conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    return svc.one(Reach(conn, principal), settings_of(request).data_dir, customer_id, card_id)
