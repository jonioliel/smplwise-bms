"""TENANTS-PAY-2690: the operator routes of payment tracking (design docs/changes/CR-TENANTS-2690.md sections 6, 7, 8.1, 13 "Payments").

* GET  /tenants/charges                              the buildings whose payments the caller sees, one page of their demands
* POST /tenants/charges                              a new demand (one row per unit of its audience, each with its own amount)
* POST /tenants/charges/preview                      what that demand would open: every unit and its amount; writes nothing
* GET  /tenants/charges/{id}?period=                 the demand, its periods, the period's rows, the building picture, the counts
* POST /tenants/charges/{id}/units/{unit}/mark       the treasurer's mark: paid (means + reference) / exempt / unpaid
* POST /tenants/charges/{id}/close                   close the demand (no new period; it leaves the residents' page)
* DELETE /tenants/charges/{id}?revision=             delete a demand made by mistake: only while no row was paid, exempted or reported
* GET  /tenants/charges/{id}/export?period=&lang=    the period as CSV: the screen's rows, order and words (audited)

The core's rules hold: the uniform 404 while the module is off, before any permission or body check (the core's router dependency).
Then the building of the demand decides, and a building that does not exist, that the caller may not see, or whose payments tab is off
(`payments.enabled`, per building) answers 404 - never "forbidden":
* see = `Viewer.sees_payments(building)` - `tenants.payments.view`, with the committee setting as a second condition for a committee
  holder (`committee.payments`: chairperson and treasurer / the whole committee / nobody);
* manage (create, mark, close, delete) = see AND `tenants.payments.manage` on the building (an audited 403 for a holder who sees but
  may not).
Every write is audited and leaves its activity row (services/tenants/payments.py). Who reported a row is served only to a holder of
`tenants.payments.manage`. The newest period of a monthly demand opens on the way (a short write of its own) when it is due."""
from __future__ import annotations

import csv
import io
import json
import sqlite3
from typing import Any, Callable, Literal

from fastapi import APIRouter, Depends, Query, Request
from fastapi.responses import Response
from pydantic import BaseModel, ConfigDict, Field, StrictInt, StrictStr

from ..audit import audit
from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn
from ..errors import ApiError, field_error, not_found
from ..rbac import Principal, require
from ..services.tenants import activity
from ..services.tenants import gate_payments as gp
from ..services.tenants import payments as P
from ..services.tenants.access import Viewer, live_buildings
from ..services.tenants.model import FieldInvalid
from ..services.tenants import export_cells
from ..services.tenants.text import msg
from ..wire import tenants_payments as W
from ..wire import wire
from ._common import rid as _rid
from .tenants import module_gate

router = APIRouter(dependencies=[Depends(module_gate)])

PAYMENTS_MANAGE = "tenants.payments.manage"
CSV_HEADERS = {"Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff"}
ERRORS: dict[str, tuple[int, str]] = {
    "tenants_charge_moved": (409, "charge_moved"), "tenants_charge_closed": (409, "charge_closed"),
    "tenants_charge_already_opened": (409, "charge_already_opened"), "tenants_charge_same_now": (409, "charge_same_now"),
    "tenants_means_reference": (422, "means_reference"), "tenants_charge_has_payments": (409, "charge_has_payments"),
    "tenants_split_units": (422, "split_units"),
}


def _nf() -> ApiError:
    return not_found(msg("not_found"))


def _invalid(e: FieldInvalid) -> ApiError:
    message = P.text("card_like") if e.code == "card_like" else msg("invalid")
    return field_error(message, [e.field], problems=[{"field": e.field, "code": e.code}])


def _refusal(e: P.PaymentsError) -> ApiError:
    if e.status == 404:
        return _nf()
    if e.code == "tenants_split_units":  # TENANTS-PAY-BY-SIZE-2730: the units the demand's way cannot price, named
        return field_error(P.text("split_units"), ["split"], problems=[{"field": "split", "code": c} for c in e.details.get("codes") or []],
                           code=e.code, extra={"units": e.details.get("units") or []})
    if e.code in ERRORS:
        status, name = ERRORS[e.code]
        fields = e.details.get("fields") or []
        if status == 422:
            return field_error(P.text(name), fields, problems=[{"field": f, "code": "required"} for f in fields], code=e.code)
        return ApiError(status, e.code, P.text(name))
    return field_error(msg("invalid"), e.details.get("fields") or [])


# ---------------------------------------------------------------- who sees what

def _sees(v: Viewer, building_id: str) -> bool:
    return gp.payments_on(v.conn, building_id, v.doc) and v.sees_payments(building_id)


def _visible_buildings(v: Viewer, conn: sqlite3.Connection) -> list[sqlite3.Row]:
    return [b for b in live_buildings(conn) if _sees(v, b["id"])]


def _building(v: Viewer, conn: sqlite3.Connection, building_id: str) -> None:
    if building_id not in {b["id"] for b in live_buildings(conn)} or not _sees(v, building_id):
        raise _nf()


def _charge(v: Viewer, conn: sqlite3.Connection, charge_id: str) -> dict[str, Any]:
    c = P.get_charge(conn, charge_id)
    if c is None or not _sees(v, c["building_id"]):
        raise _nf()
    return c


def _manage(conn: sqlite3.Connection, principal: Principal, building_id: str) -> None:
    require(conn, principal, PAYMENTS_MANAGE, ("building", building_id))  # the audited 403


# ---------------------------------------------------------------- views

def _audience(c: dict[str, Any]) -> dict[str, list[str]]:
    try:
        rule = json.loads(c["audience_json"] or "{}")
    except ValueError:
        rule = {}
    return {k: list(rule.get(k) or []) for k in ("floors", "units", "kinds")}


def _charge_view(conn: sqlite3.Connection, c: dict[str, Any], on: str) -> dict[str, Any]:
    period = P.latest_period(conn, c)
    return {"id": c["id"], "building_id": c["building_id"], "building_name": c["building_name"], "title": c["title"], "amount_minor": int(c["amount_minor"]),
            "currency": c["currency"], "due_date": c["due_date"], "recurrence": c["recurrence"], "audience": _audience(c), "payee": c["payee"],
            "pay_link": c["pay_link"], "state": c["state"], "created_at": c["created_at"], "closed_at": c["closed_at"], "revision": int(c["revision"]),
            "period": period, "counts": P.counts(P.unit_rows(conn, c["id"], period), c["amount_minor"], on),
            # TENANTS-PAY-BY-SIZE-2730: how the demand sets each unit's amount
            "split": c.get("split") or "same", "kind_amounts": gp.kind_amounts_of(c), "area_rate_minor": c.get("area_rate_minor")}


def _row_view(r: dict[str, Any], on: str, who: list[dict[str, Any]] | None, charge_amount: int) -> dict[str, Any]:
    out = {"id": r["id"], "unit_id": r["unit_id"], "unit_label": r["unit_label"], "unit_kind": r["unit_kind"], "unit_type": r.get("unit_type"), "unit_name": r.get("unit_name"), "floor_id": r["floor_id"],
           "floor_name": r["floor_name"], "period": r["period"], "due_date": r["due_date"], "state": gp.shown_state(r["state"], r["due_date"], on),
           "paid_via": r["paid_via"], "means": r["means"], "reference": r["reference"] or "", "reported_at": r["reported_at"],
           "decided_at": r["decided_at"], "revision": int(r["revision"]),
           "amount_minor": P.row_amount(r, charge_amount), "area_centi": r.get("area_centi")}  # TENANTS-PAY-BY-SIZE-2730
    if who is not None:
        out["reporters"] = who
    return out


def _fresh(request: Request, conn: sqlite3.Connection, on: str, build: Callable[[sqlite3.Connection], Any]) -> Any:
    """Build the answer on `conn`, or - when a monthly period is due to open - open it in a short write of its own and build there."""
    if not gp.missing_periods(conn, on):
        return build(conn)
    with request.app.state.db.write_aside(label="tenants.payments.periods") as w:
        gp.ensure_periods(w, on)
        return build(w)


# ---------------------------------------------------------------- the list and a new demand

@router.get("/tenants/charges", **wire(W.TenantChargeList))
def list_charges(request: Request, building_id: str | None = Query(None, max_length=64),
                 state: Literal["open", "closed", "all"] = Query("open"), offset: int = Query(0, ge=0, le=100000),
                 limit: int = Query(50, ge=1, le=100), principal: Principal = Depends(current_principal_ro),
                 conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """TENANTS-PAY-2690: the buildings whose payments this caller sees, and one page of their demands (empty, never a refusal)."""
    v = Viewer(conn, principal)
    buildings = _visible_buildings(v, conn)
    ids = [b["id"] for b in buildings]
    if building_id is not None:
        if building_id not in ids:
            raise _nf()
        ids = [building_id]
    on = gp.today(conn)

    def build(c: sqlite3.Connection) -> dict[str, Any]:
        total, rows = P.list_charges(c, ids, state, on, offset, limit)
        return {"buildings": [{"id": b["id"], "name": b["name"], "site_name": b["site_name"], "can_manage": v.holds(PAYMENTS_MANAGE, b["id"])}
                              for b in buildings],
                "total": total, "offset": offset, "limit": limit, "charges": [_charge_view(c, r, on) for r in rows]}

    return _fresh(request, conn, on, build)


class AudienceIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    floors: list[StrictStr] | None = None
    units: list[StrictStr] | None = None
    kinds: list[StrictStr] | None = None


class ChargeIn(BaseModel):
    """A new demand. There is no card, bank or standing-order field: any other key is refused (422). TENANTS-PAY-BY-SIZE-2730: `split`
    says how each unit's amount is set - `same` (`amount_minor`, the default), `kind` (`kind_amounts`: {unit kind: minor units}) or
    `area` (`area_rate_minor`: minor units per square metre, the unit's area rounded to a whole currency unit); a field of another way
    is refused. PAYMENT-ASK-ONCE-2820: `client_request_id` is one id for as long as the form is open; sent again it opens no second demand.
    `same_seen`: the demands of the preview's `same` that whoever sends this saw; one that was opened since is said first (409). Without it: nothing is asked."""
    model_config = ConfigDict(extra="forbid")
    client_request_id: StrictStr | None = Field(None, min_length=8, max_length=80, pattern=r"^[A-Za-z0-9_-]+$")
    same_seen: list[StrictStr] | None = Field(None, max_length=50)
    building_id: StrictStr
    title: StrictStr
    amount_minor: StrictInt | None = None
    split: StrictStr = "same"
    kind_amounts: dict[StrictStr, StrictInt] | None = None
    area_rate_minor: StrictInt | None = None
    currency: StrictStr = "ILS"
    due_date: StrictStr
    recurrence: StrictStr = "once"
    audience: AudienceIn | None = None
    payee: StrictStr = ""
    pay_link: StrictStr = ""


def _fields(body: ChargeIn) -> dict[str, Any]:
    fields = body.model_dump(exclude={"client_request_id", "same_seen"})
    fields["audience"] = body.audience.model_dump(exclude_none=True) if body.audience else None
    return fields


@router.post("/tenants/charges/preview", **wire(W.TenantChargePreview))
def preview_charge(request: Request, body: ChargeIn, principal: Principal = Depends(current_principal),
                   conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """TENANTS-PAY-BY-SIZE-2730: what this new demand would open - every unit of its audience with its amount, or why the demand's way
    cannot price it - before it is sent. The checks of POST /tenants/charges (and its right); nothing is written."""
    v = Viewer(conn, principal)
    _building(v, conn, body.building_id)
    _manage(conn, principal, body.building_id)
    try:
        return P.preview(conn, body.building_id, _fields(body), gp.today(conn), body.client_request_id)
    except FieldInvalid as e:
        raise _invalid(e) from e


@router.post("/tenants/charges", status_code=201, **wire(W.TenantChargeAnswer))
def create_charge(request: Request, response: Response, body: ChargeIn, principal: Principal = Depends(current_principal),
                  conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """TENANTS-PAY-2690: open a demand in one building (`tenants.payments.manage` there); one row per unit of its audience, each with
    the amount the demand's way gives it (TENANTS-PAY-BY-SIZE-2730: refused while a unit of it cannot be priced). 200 and the demand that is there: this
    `client_request_id` opened it already (PAYMENT-ASK-ONCE-2820); 409: it was sent with something else in it."""
    v = Viewer(conn, principal)
    _building(v, conn, body.building_id)
    _manage(conn, principal, body.building_id)
    on = gp.today(conn)
    fields = _fields(body)
    try:
        if body.client_request_id and (there := P.opened_by(conn, body.client_request_id, fields)):
            response.status_code = 200
            return {"charge": _charge_view(conn, there, on)}
        c = P.create_charge(conn, body.building_id, fields, activity.user(principal, _rid(request)), on, body.client_request_id, body.same_seen)
    except FieldInvalid as e:
        raise _invalid(e) from e
    except P.PaymentsError as e:
        raise _refusal(e) from e
    audit(conn, actor=principal, action="tenants.payments.create", decision="allowed", resource_type="tenant_charge", resource_id=c["id"],
          request_id=_rid(request), details={"building": c["building_id"], "recurrence": c["recurrence"], "amount_minor": int(c["amount_minor"]),
                                             "currency": c["currency"], "split": c["split"]})
    return {"charge": _charge_view(conn, c, on)}


# ---------------------------------------------------------------- one demand

@router.get("/tenants/charges/{charge_id}", **wire(W.TenantChargeDetail))
def charge_detail(request: Request, charge_id: str, period: str | None = Query(None, pattern=r"^\d{4}-\d{2}$"),
                  principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """TENANTS-PAY-2690: the demand, its periods, one period's rows (the newest by default) and its building picture."""
    v = Viewer(conn, principal)
    c0 = _charge(v, conn, charge_id)
    on = gp.today(conn)
    manager = v.holds(PAYMENTS_MANAGE, c0["building_id"])

    def build(cn: sqlite3.Connection) -> dict[str, Any]:
        c = P.get_charge(cn, charge_id) or c0
        found = P.periods(cn, charge_id)
        chosen = period or (found[0] if found else gp.period_of(c["due_date"]))
        if period is not None and period not in found:
            raise _nf()
        rows = P.unit_rows(cn, charge_id, chosen)
        who = P.reporters(cn, [r["id"] for r in rows]) if manager else None
        return {"charge": _charge_view(cn, c, on), "periods": found, "period": chosen,
                "rows": [_row_view(r, on, (who or {}).get(r["id"], []) if manager else None, c["amount_minor"]) for r in P.with_names(cn, rows)],
                "floors": P.picture(cn, c["building_id"], rows, on), "counts": P.counts(rows, c["amount_minor"], on), "mode": gp.paid_mark(cn),
                "can_manage": manager, "can_delete": manager and P.deletable(cn, charge_id)}

    return _fresh(request, conn, on, build)


class MarkIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    period: StrictStr
    action: Literal["paid", "exempt", "unpaid"]
    revision: StrictInt
    means: StrictStr | None = None
    reference: StrictStr | None = None


@router.post("/tenants/charges/{charge_id}/units/{unit_id}/mark", **wire(W.TenantChargeUnitAnswer))
def mark_unit(request: Request, charge_id: str, unit_id: str, body: MarkIn, principal: Principal = Depends(current_principal),
              conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """TENANTS-PAY-2690: the treasurer's mark of one unit's row - paid needs a means and a reference; exempt; back to unpaid."""
    v = Viewer(conn, principal)
    c = _charge(v, conn, charge_id)
    _manage(conn, principal, c["building_id"])
    on = gp.today(conn)
    try:
        row = P.mark(conn, c, unit_id, body.period, body.action, revision=body.revision, means=body.means, reference=body.reference,
                     actor=activity.user(principal, _rid(request)), on=on)
    except FieldInvalid as e:
        raise _invalid(e) from e
    except P.PaymentsError as e:
        raise _refusal(e) from e
    audit(conn, actor=principal, action="tenants.payments.mark", decision="allowed", resource_type="tenant_charge", resource_id=c["id"],
          request_id=_rid(request), details={"unit": unit_id, "period": body.period, "action": body.action, **({"means": body.means} if body.action == "paid" else {})})
    return {"row": _row_view(P.with_names(conn, [row])[0], on, P.reporters(conn, [row["id"]]).get(row["id"], []), c["amount_minor"])}


class CloseIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    revision: StrictInt


@router.post("/tenants/charges/{charge_id}/close", **wire(W.TenantChargeAnswer))
def close_charge(request: Request, charge_id: str, body: CloseIn, principal: Principal = Depends(current_principal),
                 conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """TENANTS-PAY-2690: close a demand - it opens no new period and leaves the residents' page; its rows stay for the records."""
    v = Viewer(conn, principal)
    c = _charge(v, conn, charge_id)
    _manage(conn, principal, c["building_id"])
    try:
        after = P.close_charge(conn, c, body.revision, activity.user(principal, _rid(request)))
    except P.PaymentsError as e:
        raise _refusal(e) from e
    audit(conn, actor=principal, action="tenants.payments.close", decision="allowed", resource_type="tenant_charge", resource_id=c["id"],
          request_id=_rid(request), details={"building": c["building_id"]})
    return {"charge": _charge_view(conn, after, gp.today(conn))}


@router.delete("/tenants/charges/{charge_id}", **wire(W.TenantChargeDeleted))
def delete_charge(request: Request, charge_id: str, revision: int = Query(..., ge=0), principal: Principal = Depends(current_principal),
                  conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """TENANTS-PAY-2690: delete a demand made by mistake - only while none of its rows was paid, exempted or reported (409 otherwise:
    then it can only be closed); its rows go with it. Audited, and an activity row of the building."""
    v = Viewer(conn, principal)
    c = _charge(v, conn, charge_id)
    _manage(conn, principal, c["building_id"])
    try:
        n = P.delete_charge(conn, c, revision, activity.user(principal, _rid(request)))
    except P.PaymentsError as e:
        raise _refusal(e) from e
    audit(conn, actor=principal, action="tenants.payments.delete", decision="allowed", resource_type="tenant_charge", resource_id=c["id"],
          request_id=_rid(request), details={"building": c["building_id"], "recurrence": c["recurrence"], "units": n})
    return {"ok": True, "id": c["id"]}


# ---------------------------------------------------------------- the export

@router.get("/tenants/charges/{charge_id}/export")
def export_charge(request: Request, charge_id: str, period: str | None = Query(None, pattern=r"^\d{4}-\d{2}$"),
                  lang: Literal["he", "en"] = Query("he"), principal: Principal = Depends(current_principal_ro),
                  conn: sqlite3.Connection = Depends(get_read_conn)) -> Response:
    """TENANTS-PAY-2690: one period of the demand as CSV - the screen's rows, order and words; the audit row is written first."""
    v = Viewer(conn, principal)
    c = _charge(v, conn, charge_id)
    found = P.periods(conn, charge_id)
    chosen = period or (found[0] if found else gp.period_of(c["due_date"]))
    if chosen not in found:
        raise _nf()
    on = gp.today(conn)
    rows = P.unit_rows(conn, charge_id, chosen)
    table = P.export_table(conn, c, rows, on, lang)
    with request.app.state.db.write_aside(label="tenants.payments.export") as w:
        audit(w, actor=principal, action="tenants.payments.export", decision="allowed", resource_type="tenant_charge", resource_id=c["id"],
              request_id=_rid(request), details={"building": c["building_id"], "period": chosen, "rows": len(rows), "lang": lang})
    buf = io.StringIO()
    writer = csv.writer(buf, lineterminator="\r\n")
    for line in table:
        writer.writerow(export_cells.row(line))  # the module's cell guard (row CORE; RELEASE-2690-TRAIN)
    data = ("﻿" + buf.getvalue()).encode("utf-8")
    return Response(content=data, media_type="text/csv; charset=utf-8",
                    headers={**CSV_HEADERS, "Content-Disposition": f'attachment; filename="payments-{chosen}.csv"', "X-Export-Rows": str(len(rows))})
