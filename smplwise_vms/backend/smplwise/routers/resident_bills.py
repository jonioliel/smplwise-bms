"""RESIDENT-BILLS-2790 (docs/changes/RESIDENT-BILLS-2790.md): what residents reported as paid, and which bills nobody is shown because their unit
is not known, for whoever keeps the bills. A report is approved by
the bill's own "paid" mark (routers/energy_billing.py, routers/water_billing.py) - there is no second way to mark a bill paid - and
declined here. Electricity asks for `energy.bills`, water for `water.bills` (while its module is on). While the installation keeps
residents' bills off, every route answers the uniform 404."""
from __future__ import annotations

import sqlite3
from typing import Any, Literal

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, ConfigDict, StrictInt

from ..auth import get_conn, get_read_conn, read_gate
from ..errors import not_found
from ..i18n import t
from ..rbac import INSTALLATION, Principal, authorize, require
from ..services import resident_bills as svc
from ..services.tenants import activity
from ..services.tenants import gate_bills  # its card hook works also while the residents' gate is not built
from ..services.tenants.file import BILL_KEEPERS
from ..wire import resident_bills as W
from ..wire import wire
from ._common import rid as _rid

router = APIRouter()


def _kinds(conn: sqlite3.Connection, principal: Principal) -> list[svc.Kind]:
    """The kinds of bills this caller keeps."""
    return [k for k in svc.kinds_on(conn) if authorize(conn, principal, BILL_KEEPERS[k.name], INSTALLATION).allowed]


def _check(conn: sqlite3.Connection, principal: Principal) -> None:
    if not svc.enabled(conn):
        raise not_found(t("resident_bills.not_found"))
    if not _kinds(conn, principal):
        require(conn, principal, BILL_KEEPERS["electricity"], INSTALLATION)  # the audited 403


_gate = read_gate(_check)


@router.get("/resident-bills/reports", **wire(W.BillReports))
def list_reports(principal: Principal = Depends(_gate), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    return {"items": svc.waiting(conn, _kinds(conn, principal))}


@router.get("/resident-bills/hidden", **wire(W.BillsHiddenList))
def list_hidden(principal: Principal = Depends(_gate), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The bills a resident who receives bills is not shown, because a meter has no unit or stands in a unit that was not his."""
    return {"items": svc.hidden(conn, _kinds(conn, principal), gate_bills.people(conn))}


@router.post("/resident-bills/{kind}/{bill_id}/decline", **wire(W.BillReports))
def decline_report(kind: Literal["electricity", "water"], bill_id: str, request: Request, principal: Principal = Depends(_gate),
                   conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """The payment did not arrive. The bill stays unpaid and the resident may report it again. Answers with what still waits."""
    require(conn, principal, BILL_KEEPERS[kind], INSTALLATION)
    found = next((k for k in _kinds(conn, principal) if k.name == kind), None)
    if found is None:
        raise not_found(t("resident_bills.not_found"))
    card_id = svc.decline(conn, found, bill_id, principal, _rid(request))
    activity.record(conn, action="bill.report_declined", actor=activity.user(principal, _rid(request)), card_id=card_id or None,
                    detail={"kind": kind, "bill": bill_id})
    return {"items": svc.waiting(conn, _kinds(conn, principal))}


# ---------------------------------------------------------------- the days before a new number (RESIDENT-BILLS-PHONE-OK-2800)

class NewNumberIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    revision: StrictInt


@router.get("/resident-bills/new-number/{card_id}", **wire(W.BillsNewNumber))
def new_number(card_id: str, principal: Principal = Depends(_gate), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """Whether the bills of the days before a new number on this card are shown to that number, and who may say so."""
    raise not_found(t("resident_bills.not_found"))


@router.post("/resident-bills/new-number/{card_id}/confirm", **wire(W.BillsNewNumber))
def confirm_new_number(card_id: str, body: NewNumberIn, request: Request, principal: Principal = Depends(_gate),
                       conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """The new number is the same resident's, at any time; not by whoever wrote it."""
    raise not_found(t("resident_bills.not_found"))


@router.post("/resident-bills/new-number/{card_id}/withdraw", **wire(W.BillsNewNumber))
def withdraw_new_number(card_id: str, body: NewNumberIn, request: Request, principal: Principal = Depends(_gate),
                        conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """The confirmation is taken back: the days before the number are closed until it is confirmed again."""
    raise not_found(t("resident_bills.not_found"))
