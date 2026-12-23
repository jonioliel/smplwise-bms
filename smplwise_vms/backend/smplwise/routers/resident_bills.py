"""RESIDENT-BILLS-2790 (docs/changes/RESIDENT-BILLS-2790.md): what residents reported as paid, for whoever keeps the bills. A report is approved by
the bill's own "paid" mark (routers/energy_billing.py, routers/water_billing.py) - there is no second way to mark a bill paid - and
declined here. Electricity asks for `energy.bills`, water for `water.bills` (while its module is on). While the installation keeps
residents' bills off, both routes answer the uniform 404."""
from __future__ import annotations

import sqlite3
from typing import Any, Literal

from fastapi import APIRouter, Depends, Request

from ..auth import get_conn, get_read_conn, read_gate
from ..errors import not_found
from ..i18n import t
from ..rbac import INSTALLATION, Principal, authorize, require
from ..services import resident_bills as svc
from ..services.tenants import activity
from ..services.tenants import gate_bills as _gate_bills  # noqa: F401 - its card hook works also while the residents' gate is not built
from ..wire import resident_bills as W
from ..wire import wire
from ._common import rid as _rid

router = APIRouter()
PERMISSION = {"electricity": "energy.bills", "water": "water.bills"}


def _kinds(conn: sqlite3.Connection, principal: Principal) -> list[svc.Kind]:
    """The kinds of bills this caller keeps."""
    return [k for k in svc.kinds_on(conn) if authorize(conn, principal, PERMISSION[k.name], INSTALLATION).allowed]


def _check(conn: sqlite3.Connection, principal: Principal) -> None:
    if not svc.enabled(conn):
        raise not_found(t("resident_bills.not_found"))
    if not _kinds(conn, principal):
        require(conn, principal, PERMISSION["electricity"], INSTALLATION)  # the audited 403


_gate = read_gate(_check)


@router.get("/resident-bills/reports", **wire(W.BillReports))
def list_reports(principal: Principal = Depends(_gate), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    return {"items": svc.waiting(conn, _kinds(conn, principal))}


@router.post("/resident-bills/{kind}/{bill_id}/decline", **wire(W.BillReports))
def decline_report(kind: Literal["electricity", "water"], bill_id: str, request: Request, principal: Principal = Depends(_gate),
                   conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """The payment did not arrive. The bill stays unpaid and the resident may report it again. Answers with what still waits."""
    require(conn, principal, PERMISSION[kind], INSTALLATION)
    found = next((k for k in _kinds(conn, principal) if k.name == kind), None)
    if found is None:
        raise not_found(t("resident_bills.not_found"))
    card_id = svc.decline(conn, found, bill_id, principal, _rid(request))
    activity.record(conn, action="bill.report_declined", actor=activity.user(principal, _rid(request)), card_id=card_id or None,
                    detail={"kind": kind, "bill": bill_id})
    return {"items": svc.waiting(conn, _kinds(conn, principal))}
