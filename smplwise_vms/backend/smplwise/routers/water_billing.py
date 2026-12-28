"""CR-WATER78 slice 3 (section 16, mockup v4 APPROVED 24.10): the water billing API (`/api/v1/infra/water/...`): customers (the shared card),
water + sewage tariffs, accounts (signed meter formula), bills and tenant chargeback, and a read of the SHARED billing settings.

Module switch: every route answers `module_off` (404) while `water.enabled` is off - before any permission check.
Permissions (installation scope, as the electricity billing): `water.view` - accounts and consumption WITHOUT money; `water.manage` - accounts,
tariffs and customers (create / edit); `water.bills` (sensitive, never implied; site / system administrators) - money (prices, amounts, open
balances), the bills and every bill action, the customers' contact fields. Money and contact fields are dropped server-side without it.
VAT, the business details, the payment terms, the numbering and the retention are the electricity billing settings: read here, edited only
in the electricity settings (owner correction 24.10). The permission is decided on a read connection before the body (auth.read_gate)."""
from __future__ import annotations

import datetime as dt
import json
import sqlite3
from typing import Any, Literal

from fastapi import APIRouter, BackgroundTasks, Depends, Query, Request, Response
from fastapi.responses import JSONResponse
from pydantic import Field

from ..audit import audit
from ..auth import current_principal_ro, get_conn, get_read_conn, read_gate, settings_of
from ..errors import ApiError
from ..i18n import lang_of
from ..rbac import INSTALLATION, Principal, authorize, require
from ..services import bill_gaps, customer_names, customers
from ..services import before_issue
from ..services import bill_ledger as bl
from ..services import bill_credit, bill_message, bill_neighbours, bill_payments, bill_removed, bill_unbilled
from ..services import energy_billing as eb
from ..services import customer_rights as rights
from ..services import energy_billing_pdf as pdfseam
from ..services import customer_span
from ..services import energy_formula as fx
from ..services import energy_limits as limits
from ..services import energy_periods as per
from ..services import energy_pricing as px
from ..services import energy_billing_store as estore
from ..services import water_billing as wb
from ..services import water_billing_store as store
from ..services import water_settings as ws
from ..services import bills_not_made as not_made
from ..services.customer_span import Span
from ..wire import energy_billing as EW, water_billing as W, wire
from ._common import db_of as _db, raw_body as _raw_body, rid as _rid
from .customer_doors import save_bills
from .energy_billing import (CancelPaymentIn, CustomerCreate, CustomerDoor, CustomerPatch, DaysIn, FormulaIn, JumpIn, PaidIn, PeriodIn, PresetIn, RowVersionIn, SentIn, VoidIn, _Body, _parse,
                             _user_key, BillLang, pdf_answer, pdf_refusal)
from .water import module_off

router = APIRouter()
API = "/infra/water"
VIEW, MANAGE, BILLS = wb.VIEW, wb.MANAGE, wb.BILLS
RID = Field(min_length=8, max_length=80)


# ---------------------------------------------------------------- bodies (the electricity bodies where they are the same)

class AccountCreate(_Body):
    name: str = Field(min_length=1, max_length=200)
    customer_id: str = Field(min_length=1, max_length=64)
    formula: FormulaIn
    tariff_id: str = Field(min_length=1, max_length=64)
    period_months: Literal[1, 2] = 1
    period_anchor_day: int = Field(default=1, ge=1, le=31)
    period_anchor_month: int = Field(default=1, ge=1, le=12)
    first_period_start: dt.date
    timezone: str | None = Field(default=None, max_length=64)
    auto_mode: Literal["off", "draft", "issue"] = "draft"


class AccountPatch(_Body):
    base_revision: int
    name: str | None = Field(default=None, min_length=1, max_length=200)
    customer_id: str | None = Field(default=None, max_length=64)
    formula: FormulaIn | None = None
    tariff_id: str | None = Field(default=None, max_length=64)
    period_months: Literal[1, 2] | None = None
    period_anchor_day: int | None = Field(default=None, ge=1, le=31)
    period_anchor_month: int | None = Field(default=None, ge=1, le=12)
    first_period_start: dt.date | None = None
    timezone: str | None = Field(default=None, max_length=64)
    auto_mode: Literal["off", "draft", "issue"] | None = None
    status: Literal["active", "paused"] | None = None


class TariffCreate(_Body):
    name: str = Field(min_length=1, max_length=120)
    water_price: str | int | float
    sewage_price: str | int | float = "0"
    price_mode: Literal["ex_vat", "inc_vat"] | None = None
    effective_from: dt.date


class TariffPatch(_Body):
    name: str = Field(min_length=1, max_length=120)


class VersionBase(_Body):
    """FIX-UTIL-A-2570 (CU2-24, additive): the version as the editor saw it - a correction against changed values is a revision conflict."""
    effective_from: dt.date
    water_price: str | int | float
    sewage_price: str | int | float = "0"
    price_mode: Literal["ex_vat", "inc_vat"]


class VersionIn(_Body):
    effective_from: dt.date
    water_price: str | int | float
    sewage_price: str | int | float = "0"
    price_mode: Literal["ex_vat", "inc_vat"] | None = None
    base: VersionBase | None = None  # PATCH only (a correction); ignored on a new version


class BillCreate(_Body):
    period: PeriodIn | None = None
    client_request_id: str = RID


class IssueIn(_Body):
    row_version: int
    client_request_id: str = RID
    issue_date: dt.date | None = None
    seen: str | None = Field(default=None, max_length=64)  # BILL-SAME-DAYS-WARN-2800: the `revision` of what the person was told (before-issue)
    reason: str | None = Field(default=None, max_length=300)  # BILL-JUMP-HOLD-2800: why, when a reading of the meter is unusual (`reason_required`)


class CorrectIn(_Body):
    client_request_id: str = RID


# ---------------------------------------------------------------- plumbing

def _has(conn: sqlite3.Connection, principal: Principal, perm: str) -> bool:
    return authorize(conn, principal, perm, INSTALLATION).allowed


def _gate(*perms: str):
    def check(conn: sqlite3.Connection, principal: Principal) -> None:
        if not ws.enabled(conn):
            raise module_off()
        if not any(_has(conn, principal, p) for p in perms):
            require(conn, principal, perms[0], INSTALLATION)  # the audited 403

    return read_gate(check)


_manage = _gate(MANAGE)
_money_read = _gate(MANAGE, BILLS)
_bills = _gate(BILLS)


def _part(*permissions: str, alone: tuple[str, ...] = ()):
    """As `_part` of routers/energy_billing.py, while the water is on."""
    def gate(request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> Principal:
        if not ws.enabled(conn):
            raise module_off()
        customer_span.let_in(conn, principal, "water", request.path_params, permissions, alone)
        return principal

    return gate


# CUSTOMER-ROLE-2800: the same, also for whoever keeps the customers (services/customer_rights.py; as in routers/energy_billing.py)
_accounts_read = _part(VIEW, MANAGE, BILLS)
_customers_read = _part(BILLS, MANAGE)
_form = _part(MANAGE, alone=(VIEW, BILLS))
_keep = _part(MANAGE)
_issuing = _part(BILLS)


def _money(conn: sqlite3.Connection, principal: Principal, aid: str) -> bool:
    """Whether this caller sees the amounts of an account."""
    return Span(conn, principal).account("water", aid, BILLS)


def _accounts(conn: sqlite3.Connection, principal: Principal, provider: Any, rows: list[sqlite3.Row], span: Span | None = None) -> list[dict[str, Any]]:
    """The accounts, each with its amounts where this caller may see them."""
    span = span or Span(conn, principal)
    paid = span.accounts("water", BILLS)
    shown = {a["id"]: a for money in (True, False) for a in wb.account_dicts(conn, provider, [r for r in rows if (paid is None or r["id"] in paid) is money], money)}
    return rights.by_name(conn, principal, BILLS, customer_names.accounts(conn, span, [shown[r["id"]] for r in rows]))


def _bill(conn: sqlite3.Connection, principal: Principal, bill: sqlite3.Row) -> dict[str, Any]:
    """A bill as this caller gets it, with the actions that are open to them."""
    return bill_message.with_people(wb.KIND, conn, rights.own_actions(conn, principal, BILLS, bill, wb.bill_dict(conn, bill, lang_of(conn, principal))))


def _tz(conn: sqlite3.Connection) -> str:
    from ..services.settings_store import setting_value

    return setting_value(conn, "time.zone")


def _today(tz: str) -> dt.date:
    return per.local_date(wb.now_utc(), tz)


def _provider(conn: sqlite3.Connection, request: Request) -> wb.WaterReadings:
    return wb.provider_for(conn, settings_of(request))


def _a(conn: sqlite3.Connection, principal: Principal, action: str, rtype: str, rid: str, request: Request, details: dict[str, Any] | None = None) -> None:
    audit(conn, actor=principal, action=f"infra.water.{action}", decision="allowed", resource_type=rtype, resource_id=rid, request_id=_rid(request), details=details)


# ====================================================================== the shared billing settings (read only here)

@router.get(f"{API}/billing/shared", **wire(W.WaterSharedSettings))
def shared_settings(principal: Principal = Depends(_money_read), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """What water billing takes from the electricity billing settings as it is (no copy): the VAT in force and its history, the payment
    terms, the numbering, the business name, the default price entry mode, the retention keys, and where they are edited."""
    s = eb.read_settings(conn)
    today = _today(_tz(conn))
    rates = eb.vat_rates(conn)
    cur = px.in_force(rates, today)
    return {"vat": {"current": {"effective_from": cur.effective_from.isoformat(), "rate_percent": px.pct_str(cur.rate)} if cur else None,
                    "items": [{"effective_from": r.effective_from.isoformat(), "rate_percent": px.pct_str(r.rate)} for r in rates]},
            "payment_terms": s["payment_terms"], "numbering": s["numbering"], "default_price_mode": s["default_price_mode"], "auto": s["auto"],
            "business": {"name": s["business"]["name"], "registration_no": s["business"]["registration_no"]},
            "retention": {"draft_days": eb._int_setting(conn, "energy.draft_retention_days", 30, 7, 365),
                          "bill_years": eb._int_setting(conn, "energy.bill_retention_years", 7, 1, 15)},
            "edit_link": "#/system/infra", "can_edit": _has(conn, principal, "energy.manage")}


# ====================================================================== customers (the shared card)

@router.get(f"{API}/customers", **wire(W.WaterCustomerList))
def list_customers(principal: Principal = Depends(_customers_read), conn: sqlite3.Connection = Depends(get_read_conn),
                   q: str | None = Query(None, max_length=80), limit: int = Query(200, ge=1, le=500), offset: int = Query(0, ge=0),
                   after: str | None = Query(None, max_length=40)) -> dict[str, Any]:
    span = Span(conn, principal)
    total, rows, more = estore.customers_page(conn, q, limit, offset, span.billing_customers(BILLS, MANAGE), after)
    return {"items": [_customer(conn, span, r) for r in rows], "total": total, "next": more, "shared_with": "electricity"}


def _customer(conn: sqlite3.Connection, span: Span, row: sqlite3.Row) -> dict[str, Any]:
    money = span.sees(None, row["id"], BILLS)  # FIX-UTIL-A-2570 (CU2-23): contact fields and money - water.bills only (section 16)
    out = wb.customer_dict(conn, row, money, money, span.accounts("water", BILLS if money else MANAGE), span.accounts("energy", BILLS if money else MANAGE))
    return customer_span.as_form(span, out, MANAGE, BILLS, MANAGE)


@router.get(f"{API}/customers/next-number", **wire(EW.EnergyNextNumber))
def next_number(principal: Principal = Depends(_keep), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    return {"customer_number": eb.next_customer_number(conn)}


@router.post(f"{API}/customers", status_code=201, **wire(W.WaterCustomer))
def create_customer(request: Request, principal: Principal = Depends(_keep), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    if customers.enabled(conn):
        saved = save_bills(request, conn, principal, "water", _parse(request, raw, CustomerDoor))
        return {**_customer(conn, Span(conn, principal), eb.get_customer(conn, str(saved.billing_id))), "customer": saved.customer}
    body = _parse(request, raw, CustomerCreate)
    cid = eb.create_customer(conn, principal.user_id, body.model_dump())
    _a(conn, principal, "customer.create", "energy_customer", cid, request)
    return _customer(conn, Span(conn, principal), eb.get_customer(conn, cid))


@router.get(f"{API}/customers/{{cid}}", **wire(W.WaterCustomer))
def get_customer(cid: str, principal: Principal = Depends(_customers_read), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    span = Span(conn, principal)
    out = _customer(conn, span, eb.get_customer(conn, cid))
    out["accounts"] = [{"id": a["id"], "name": a["name"], "status": a["status"]} for a in wb.water_accounts_of(conn, cid, span.accounts("water", BILLS, MANAGE))]
    if span.anywhere(BILLS):
        out["bills"] = [wb.bill_summary(conn, b) for b in store.customer_bills(conn, cid, span.accounts("water", BILLS))]
    return out


@router.patch(f"{API}/customers/{{cid}}", **wire(W.WaterCustomer))
def patch_customer(cid: str, request: Request, principal: Principal = Depends(_keep), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    body = _parse(request, raw, CustomerPatch)
    customer_span.refuse_shared(conn, principal, Span(conn, principal), cid, MANAGE)
    changed = eb.update_customer(conn, cid, body.model_dump(exclude_unset=True))
    _a(conn, principal, "customer.update", "energy_customer", cid, request, {"fields": changed})
    return _customer(conn, Span(conn, principal), eb.get_customer(conn, cid))


@router.delete(f"{API}/customers/{{cid}}", status_code=204)
def delete_customer(cid: str, request: Request, base_revision: int = Query(...), principal: Principal = Depends(_manage), conn: sqlite3.Connection = Depends(get_conn)) -> Response:
    also = wb.delete_customer(conn, cid, base_revision)
    _a(conn, principal, "customer.delete", "energy_customer", cid, request, also or None)
    return Response(status_code=204)


# ====================================================================== tariffs (water + sewage per m3)

def _prices(water: Any, sewage: Any) -> tuple[px.Decimal, px.Decimal]:
    return wb.parse_component(water, "water_price", allow_zero=False), wb.parse_component(sewage, "sewage_price", allow_zero=True)


@router.get(f"{API}/tariffs", **wire(W.WaterTariffList))
def list_tariffs(principal: Principal = Depends(_money_read), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    today = _today(_tz(conn))
    sealed = wb.sealed_version_ids(conn)
    return {"items": [wb.tariff_dict(conn, r, today, sealed) for r in store.tariffs(conn)]}


@router.post(f"{API}/tariffs", status_code=201, **wire(W.WaterTariff))
def create_tariff(request: Request, principal: Principal = Depends(_manage), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    body = _parse(request, raw, TariffCreate)
    water, sewage = _prices(body.water_price, body.sewage_price)
    mode = body.price_mode or eb.read_settings(conn)["default_price_mode"]  # the SHARED default price entry mode
    tid = wb.create_tariff(conn, principal.user_id, body.name, body.effective_from, water, sewage, mode)
    _a(conn, principal, "tariff.create", "water_tariff", tid, request)
    return wb.tariff_dict(conn, wb.get_tariff(conn, tid), _today(_tz(conn)))


@router.patch(f"{API}/tariffs/{{tid}}", **wire(W.WaterTariff))
def patch_tariff(tid: str, request: Request, principal: Principal = Depends(_manage), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    body = _parse(request, raw, TariffPatch)
    wb.get_tariff(conn, tid)
    store.rename_tariff(conn, tid, body.name.strip(), wb.now_iso())
    _a(conn, principal, "tariff.update", "water_tariff", tid, request)
    return wb.tariff_dict(conn, wb.get_tariff(conn, tid), _today(_tz(conn)))


@router.delete(f"{API}/tariffs/{{tid}}", status_code=204)
def delete_tariff(tid: str, request: Request, principal: Principal = Depends(_manage), conn: sqlite3.Connection = Depends(get_conn)) -> Response:
    wb.delete_tariff(conn, tid)
    _a(conn, principal, "tariff.delete", "water_tariff", tid, request)
    return Response(status_code=204)


@router.post(f"{API}/tariffs/{{tid}}/versions", status_code=201, **wire(W.WaterTariff))
def add_version(tid: str, request: Request, principal: Principal = Depends(_manage), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    body = _parse(request, raw, VersionIn)
    wb.get_tariff(conn, tid)
    water, sewage = _prices(body.water_price, body.sewage_price)
    vid = wb.add_version(conn, tid, principal.user_id, body.effective_from, water, sewage, body.price_mode or eb.read_settings(conn)["default_price_mode"])
    _a(conn, principal, "tariff.version.create", "water_tariff", tid, request, {"version_id": vid, "effective_from": body.effective_from.isoformat()})
    out = wb.tariff_dict(conn, wb.get_tariff(conn, tid), _today(_tz(conn)))
    out["drafts"] = wb.recompute_drafts(conn, _provider(conn, request), tid, principal, _rid(request))
    return out


@router.patch(f"{API}/tariffs/{{tid}}/versions/{{vid}}", **wire(W.WaterTariff))
def patch_version(tid: str, vid: str, request: Request, principal: Principal = Depends(_manage), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Correct a price version that no issued bill used (a used one is locked: add a later version). The drafts on the tariff are recalculated."""
    body = _parse(request, raw, VersionIn)
    wb.get_tariff(conn, tid)
    water, sewage = _prices(body.water_price, body.sewage_price)
    base = None if body.base is None else {**body.base.model_dump(), "effective_from": body.base.effective_from.isoformat()}
    wb.update_version(conn, tid, vid, body.effective_from, water, sewage, body.price_mode or eb.read_settings(conn)["default_price_mode"], base)
    _a(conn, principal, "tariff.version.correct", "water_tariff", tid, request, {"version_id": vid})
    out = wb.tariff_dict(conn, wb.get_tariff(conn, tid), _today(_tz(conn)))
    out["drafts"] = wb.recompute_drafts(conn, _provider(conn, request), tid, principal, _rid(request))
    return out


@router.delete(f"{API}/tariffs/{{tid}}/versions/{{vid}}", status_code=204)
def delete_version(tid: str, vid: str, request: Request, principal: Principal = Depends(_manage), conn: sqlite3.Connection = Depends(get_conn)) -> Response:
    wb.delete_version(conn, tid, vid)
    _a(conn, principal, "tariff.version.delete", "water_tariff", tid, request, {"version_id": vid})
    return Response(status_code=204)


# ====================================================================== accounts

@router.get(f"{API}/accounts", **wire(W.WaterAccountList))
def list_accounts(request: Request, principal: Principal = Depends(_accounts_read), conn: sqlite3.Connection = Depends(get_read_conn), customer_id: str | None = Query(None, max_length=64),
                  q: str | None = Query(None, max_length=80), status: Literal["active", "paused"] | None = None) -> dict[str, Any]:
    span = Span(conn, principal)
    items = _accounts(conn, principal, _provider(conn, request), store.accounts(conn, customer_id, q, status, span.read_accounts("water"), named=customer_names.may_search(conn, span)), span)
    drafts = store.draft_count(conn, span.accounts("water", BILLS)) if span.anywhere(BILLS) else None
    return {"items": items, "summary": {"active": sum(1 for a in items if a["status"] == "active"), "drafts": drafts}}


@router.post(f"{API}/accounts", status_code=201, **wire(W.WaterAccount))
def create_account(request: Request, principal: Principal = Depends(_keep), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    body = _parse(request, raw, AccountCreate)
    rights.automatic_issue(conn, principal, MANAGE, {"auto_mode": body.auto_mode})
    provider, span = _provider(conn, request), Span(conn, principal)
    data = body.model_dump()
    data["formula"] = body.formula.model_dump()
    customer_span.account_body(conn, span, data, MANAGE)
    with customer_span.unnamed(span, "water"):
        aid = wb.create_account(conn, span.readings(provider, "water", MANAGE), principal.user_id, data, _tz(conn))
    _a(conn, principal, "account.create", "water_account", aid, request, {"meters": fx.meter_ids(json.loads(wb.get_account(conn, aid)["formula_json"]))})
    return _accounts(conn, principal, provider, [wb.get_account(conn, aid)])[0]


@router.get(f"{API}/accounts/{{aid}}", **wire(W.WaterAccount))
def get_account(aid: str, request: Request, principal: Principal = Depends(_accounts_read), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    return _accounts(conn, principal, _provider(conn, request), [wb.get_account(conn, aid)])[0]


@router.patch(f"{API}/accounts/{{aid}}", **wire(W.WaterAccount))
def patch_account(aid: str, request: Request, principal: Principal = Depends(_keep), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    body = _parse(request, raw, AccountPatch)
    data = body.model_dump(exclude_unset=True)
    if body.formula is not None:
        data["formula"] = body.formula.model_dump()
    before, provider, span = wb.get_account(conn, aid), _provider(conn, request), Span(conn, principal)
    rights.automatic_issue(conn, principal, MANAGE, data, before)
    customer_span.account_body(conn, span, data, MANAGE)
    with customer_span.unnamed(span, "water"):
        changed = wb.update_account(conn, span.readings(provider, "water", MANAGE, also=fx.meter_ids(json.loads(before["formula_json"]))), aid, data, _tz(conn))
    _a(conn, principal, "account.update", "water_account", aid, request, {"fields": changed})
    return _accounts(conn, principal, provider, [wb.get_account(conn, aid)])[0]


@router.delete(f"{API}/accounts/{{aid}}", status_code=204)
def delete_account(aid: str, request: Request, base_revision: int = Query(...), principal: Principal = Depends(_manage), conn: sqlite3.Connection = Depends(get_conn)) -> Response:
    drafts = wb.delete_account(conn, aid, base_revision)
    _a(conn, principal, "account.delete", "water_account", aid, request, {"drafts_deleted": drafts})
    return Response(status_code=204)


@router.get(f"{API}/accounts/{{aid}}/status", **wire(W.WaterAccountStatus))
def account_status(aid: str, request: Request, principal: Principal = Depends(_accounts_read), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The open period so far: the meters of the formula with opening / current reading and consumption; stale meters named."""
    return wb.account_status(conn, _provider(conn, request), wb.get_account(conn, aid), _money(conn, principal, aid))


@router.post(f"{API}/accounts/{{aid}}/days-without-bill", **wire(EW.EnergyMissingDays))
def give_days_up(aid: str, request: Request, principal: Principal = Depends(_bills), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """BILL-DRAFT-CLEANUP-2800: there will be no bill for these days, and why. The account stops naming them."""
    body = _parse(request, raw, DaysIn)
    acc = wb.get_account(conn, aid)
    provider, now = _provider(conn, request), wb.now_utc()
    bill_gaps.give_up(wb.KIND, conn, acc, body.from_, body.to, body.reason, principal, _rid(request), provider, now)
    return bill_gaps.status(wb.KIND, conn, acc, True, provider, now)


@router.delete(f"{API}/accounts/{{aid}}/days-without-bill", **wire(EW.EnergyMissingDays))
def take_days_back(aid: str, request: Request, from_: dt.date = Query(..., alias="from"), to: dt.date = Query(...), principal: Principal = Depends(_bills),
                   conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    acc = wb.get_account(conn, aid)
    bill_gaps.take_back(wb.KIND, conn, acc, from_, to, principal, _rid(request))
    return bill_gaps.status(wb.KIND, conn, acc, True, _provider(conn, request), wb.now_utc())


@router.get(f"{API}/accounts/{{aid}}/history", **wire(W.WaterAccountHistory))
def account_history(aid: str, request: Request, principal: Principal = Depends(_accounts_read), conn: sqlite3.Connection = Depends(get_read_conn),
                    past: int = Query(12, ge=1, le=24)) -> dict[str, Any]:
    return customer_names.periods(conn, Span(conn, principal), wb.account_history(conn, _provider(conn, request), wb.get_account(conn, aid), past, _money(conn, principal, aid)))


@router.get(f"{API}/accounts/{{aid}}/bills", **wire(W.WaterBillList))
def account_bills(aid: str, principal: Principal = Depends(_issuing), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    wb.get_account(conn, aid)
    return {"items": [wb.bill_summary(conn, r) for r in store.account_bills(conn, aid)]}


@router.post(f"{API}/formula/preset", **wire(EW.EnergyFormulaPreset))
def formula_preset(request: Request, principal: Principal = Depends(_form), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The formula presets of electricity over water meters: sum, main minus the sub-meters (the losses account), share."""
    body = _parse(request, raw, PresetIn)
    try:
        ast = fx.preset(body.preset, body.meter_ids, body.main_meter_id, body.percent)
    except fx.FormulaError as e:
        raise eb.formula_error(e, "preset") from None
    provider = _provider(conn, request)
    api = eb.formula_api(provider if any(_has(conn, principal, p) for p in (VIEW, BILLS)) else Span(conn, principal).readings(provider, "water", MANAGE), ast)
    return {"ast": ast, "text": api["text"], "sentence_he": api["sentence_he"]}


# ====================================================================== bills

@router.get(f"{API}/bills", **wire(W.WaterBillsPage))
def list_bills(principal: Principal = Depends(_issuing), conn: sqlite3.Connection = Depends(get_read_conn), account_id: str | None = Query(None, max_length=64),
               customer_id: str | None = Query(None, max_length=64), state: Literal["draft", "issued", "sent", "paid", "void"] | None = None,
               q: str | None = Query(None, max_length=80), limit: int = Query(200, ge=1, le=500), offset: int = Query(0, ge=0),
               after: str | None = Query(None, max_length=160, pattern=customer_span.AFTER_BILL)) -> dict[str, Any]:
    rows, more, total, counts, sums, late = store.bills_page(wb.KIND, conn, account_id=account_id, customer_id=customer_id, state=state, q=q, limit=limit, offset=offset,
                                                       today=_today(_tz(conn)), only=Span(conn, principal).accounts("water", BILLS), after=after)
    fixed = bl.after_payment(wb.KIND, conn, rows)
    return {"items": [wb.bill_summary(conn, r, fixed=fixed) for r in rows], "total": total, "next": more, "counts": counts, "sums": sums, "late": late}


@router.get(f"{API}/bills/not-made", **wire(EW.BillsNotMade))
def bills_not_made(request: Request, principal: Principal = Depends(_issuing), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """As the one of the electricity (routers/energy_billing.bills_not_made)."""
    only = Span(conn, principal).accounts("water", BILLS)
    return {"items": not_made.of(wb.KIND, conn, only), "unbilled": not_made.unbilled(wb.KIND, conn, _provider(conn, request), wb.now_utc(), only)}


def _same_request(conn: sqlite3.Connection, row: sqlite3.Row, aid: str, principal: Principal) -> JSONResponse:
    if row["account_id"] != aid:
        raise ApiError(409, "request_reused", "מזהה הבקשה כבר שימש לקבוצת מונים אחרת.")
    return JSONResponse(status_code=200, content=_bill(conn, principal, row))


@router.post(f"{API}/accounts/{{aid}}/bills", status_code=201, **wire(W.WaterBill))
def create_bill(aid: str, request: Request, principal: Principal = Depends(_issuing), raw: bytes = Depends(_raw_body), rconn: sqlite3.Connection = Depends(get_read_conn)) -> JSONResponse:
    body = _parse(request, raw, BillCreate)
    existing = wb.by_create_request(rconn, body.client_request_id)
    if existing is not None:
        return _same_request(rconn, existing, aid, principal)
    acc = wb.get_account(rconn, aid)
    p = wb.resolve_period(acc, {"from": body.period.from_, "to": body.period.to} if body.period else None, wb.now_utc())
    hit = wb.overlapping(rconn, aid, p)
    if hit is not None:
        raise wb.overlap_error(hit)
    comp = wb.compute(rconn, _provider(rconn, request), acc, p)
    with _db(request).connection(label="water.bill.create") as w:
        again = wb.by_create_request(w, body.client_request_id)
        if again is not None:
            return _same_request(w, again, aid, principal)
        cur = wb.get_account(w, aid)
        if cur["revision"] != acc["revision"]:
            raise ApiError(409, "revision_conflict", "קבוצת המונים השתנתה בזמן החישוב. יש לנסות שוב.", details={"current_revision": cur["revision"]})
        bid = wb.insert_draft(w, cur, p, comp, actor=principal, origin="manual", request_id=_rid(request), client_request_id=body.client_request_id)
        return JSONResponse(status_code=201, content=_bill(w, principal, wb.get_bill(w, bid)))


@router.get(f"{API}/bills/{{bid}}", **wire(W.WaterBill))
def get_bill(bid: str, principal: Principal = Depends(_issuing), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    return _bill(conn, principal, wb.get_bill(conn, bid))


def _named(conn: sqlite3.Connection, principal: Principal) -> frozenset[str] | None:
    """The accounts whose bills this caller reads (services/before_issue.py); None: every one."""
    return Span(conn, principal).accounts("water", BILLS)


@router.get(f"{API}/bills/{{bid}}/events", **wire(W.WaterBillEvents))
def bill_events(bid: str, principal: Principal = Depends(_issuing), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    wb.get_bill(conn, bid)
    named = _named(conn, principal)
    return {"items": [{"at": r["at"], "action": r["action"], "actor": {"kind": r["actor_kind"], "display_name": r["actor_name"]},
                       "details": before_issue.as_read(wb.KIND, conn, r["action"], json.loads(r["details_json"]) if r["details_json"] else None, named)} for r in store.bill_events(conn, bid)]}


def _replaces(conn: sqlite3.Connection, bill: sqlite3.Row) -> sqlite3.Row | None:
    return wb.get_bill(conn, bill["replaces_bill_id"]) if bill["replaces_bill_id"] else None


def _period(bill: sqlite3.Row) -> per.Period:
    return per.Period(wb._date(bill["period_start"]), wb._date(bill["period_end"]))


@router.post(f"{API}/bills/{{bid}}/recalculate", **wire(W.WaterBill))
def recalculate(bid: str, request: Request, principal: Principal = Depends(_issuing), raw: bytes = Depends(_raw_body), rconn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    body = _parse(request, raw, RowVersionIn)
    bill = wb.get_bill(rconn, bid)
    if bill["state"] != "draft":
        raise ApiError(409, "bill_not_draft", "החשבון אינו טיוטה.", details={"state": bill["state"]})
    rights.on_draft(rconn, principal, BILLS, bill)
    acc = bl.owned(wb.get_account_any(rconn, bill["account_id"]), bill)
    comp = wb.compute(rconn, _provider(rconn, request), acc, _period(bill), origin=bill["origin"], replaces=_replaces(rconn, bill), bill_id=bid)
    with _db(request).connection(label="water.bill.recalculate") as w:
        wb.store_recalculated(w, bill, comp, principal, _rid(request), body.row_version)
        return _bill(w, principal, wb.get_bill(w, bid))


@router.delete(f"{API}/bills/{{bid}}", status_code=204)
def delete_bill(bid: str, request: Request, row_version: int = Query(...), principal: Principal = Depends(_issuing), conn: sqlite3.Connection = Depends(get_conn)) -> Response:
    rights.on_draft(conn, principal, BILLS, wb.get_bill(conn, bid))
    wb.delete_draft(conn, bid, row_version, principal, _rid(request))
    return Response(status_code=204)


def _correction(conn: sqlite3.Connection, provider: Any) -> bill_neighbours.Compute:
    """What the correction of an issued bill comes to. Writes nothing."""
    def compute(row: sqlite3.Row, off: list[bill_removed.Removal]) -> wb.Computed:
        return wb.compute(conn, provider, bl.owned(wb.get_account_any(conn, row["account_id"]), row), _period(row), replaces=row, removals=off)
    return compute


@router.get(f"{API}/bills/{{bid}}/before-issue", **wire(EW.EnergyBeforeIssue))
def bill_before_issue(bid: str, request: Request, principal: Principal = Depends(_issuing), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """As the one of the electricity (routers/energy_billing.bill_before_issue)."""
    provider = _provider(conn, request)
    return before_issue.preview(wb.KIND, conn, wb.get_bill(conn, bid), provider, _correction(conn, provider), rights.itself(conn, principal, BILLS),
                                named=_named(conn, principal)).api()


def _jump(request: Request, conn: sqlite3.Connection, principal: Principal, bid: str, body: JumpIn, preview: bool = False) -> tuple[sqlite3.Row, bill_removed.Change]:
    bill = wb.get_bill(conn, bid)
    if bill["state"] != "draft":
        raise ApiError(409, "bill_not_draft", "החשבון אינו טיוטה.", details={"state": bill["state"]})
    rights.on_draft(conn, principal, BILLS, bill)
    bl.check_version(bill, body.row_version)
    acc, provider = bl.owned(wb.get_account_any(conn, bill["account_id"]), bill), _provider(conn, request)
    return bill, bill_removed.change(wb.KIND, conn, bill, provider, body.meter_id, body.at, body.amount, None if preview else body.reason, lambda off: wb.compute(
        conn, provider, acc, _period(bill), origin=bill["origin"], replaces=_replaces(conn, bill), bill_id=bid, removals=off))


@router.post(f"{API}/bills/{{bid}}/jumps", **wire(W.WaterBill))
def change_jump(bid: str, request: Request, principal: Principal = Depends(_issuing), raw: bytes = Depends(_raw_body), rconn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """Takes a false jump of a meter off a draft, or puts it back; with a reason, and only for whoever issues bills. The reading itself stays."""
    body = _parse(request, raw, JumpIn)
    with limits.recompute(request.app, _user_key(principal), bid):
        bill, change = _jump(request, rconn, principal, bid, body)
        with _db(request).connection(label="water.bill.jump") as w:
            bill_removed.store(wb.KIND, w, bill, change, principal, _rid(request), body.row_version)
            return _bill(w, principal, wb.get_bill(w, bid))


@router.post(f"{API}/bills/{{bid}}/jumps/preview", **wire(EW.EnergyJumpPreview))
def preview_jump(bid: str, request: Request, principal: Principal = Depends(_issuing), raw: bytes = Depends(_raw_body), rconn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """What the bill would come to after it. Writes nothing."""
    body = _parse(request, raw, JumpIn)
    with limits.recompute(request.app, _user_key(principal), bid):
        comp = _jump(request, rconn, principal, bid, body, preview=True)[1].comp
        return {"amount": comp.m3, "total": comp.total}


@router.post(f"{API}/bills/{{bid}}/issue", **wire(W.WaterBill))
def issue(bid: str, request: Request, principal: Principal = Depends(_issuing), raw: bytes = Depends(_raw_body), rconn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    body = _parse(request, raw, IssueIn)
    bill = wb.get_bill(rconn, bid)
    if bill["state"] != "draft":
        if bill["issue_request_id"] and bill["issue_request_id"] == body.client_request_id:
            return _bill(rconn, principal, bill)
        raise ApiError(409, "bill_not_draft", "החשבון כבר הונפק.", details={"state": bill["state"], "number": bill["number"]})
    rights.on_draft(rconn, principal, BILLS, bill)
    if bill["row_version"] != body.row_version:
        raise ApiError(409, "revision_conflict", "החשבון שונה בינתיים. יש לרענן ולנסות שוב.", details={"current_revision": bill["row_version"]})
    acc = bl.owned(wb.get_account_any(rconn, bill["account_id"]), bill)
    p = _period(bill)
    today, provider = _today(acc["timezone"]), _provider(rconn, request)
    earliest = bl.first_issue_day(wb.KIND, rconn, provider, acc, json.loads(bill["snapshot_json"]), p, wb.now_utc())
    issue_date = body.issue_date or today
    if issue_date > today or issue_date < earliest:
        raise ApiError(422, "validation", "תאריך ההנפקה חייב להיות אחרי סוף התקופה ולא בעתיד.", details={"fields": ["issue_date"]})
    comp = wb.compute(rconn, provider, acc, p, origin=bill["origin"], replaces=_replaces(rconn, bill), bill_id=bid)
    named = _named(rconn, principal)
    hours = bill_unbilled.read(wb.KIND, rconn, provider, bill, comp.snapshot, named=named, compute=_correction(rconn, provider))
    stale = bl.to_look_at_again(wb.KIND, bill, comp)
    with _db(request).connection(label="water.bill.issue") as w:
        cur = wb.get_bill(w, bid)
        if cur["state"] != "draft":
            if cur["issue_request_id"] and cur["issue_request_id"] == body.client_request_id:
                return _bill(w, principal, cur)
            raise ApiError(409, "bill_not_draft", "החשבון כבר הונפק.", details={"state": cur["state"], "number": cur["number"]})
        if cur["row_version"] != body.row_version:
            raise ApiError(409, "revision_conflict", "החשבון שונה בינתיים. יש לרענן ולנסות שוב.", details={"current_revision": cur["row_version"]})
        if bill_credit.refresh(wb.KIND, w, cur, comp.snapshot) or stale:
            wb.store_recalculated(w, cur, comp, principal, _rid(request), body.row_version)
            fresh = wb.get_bill(w, bid)
            raise ApiError(409, "draft_stale", "הנתונים התעדכנו מאז שהטיוטה הוצגה. יש לעיין בטיוטה המעודכנת ולהנפיק שוב.",
                           details={"old_total": bill["total"], "new_total": comp.total, "old_m3": bill["m3"], "new_m3": comp.m3, "row_version": fresh["row_version"]})
        wb.seal(w, cur, comp, actor=principal, issue_date=issue_date, request_id=_rid(request), client_request_id=body.client_request_id,
                found=before_issue.look(wb.KIND, w, cur, comp.snapshot, comp.readings, hours, named), seen=body.seen, reason=body.reason)
        return _bill(w, principal, wb.get_bill(w, bid))


@router.post(f"{API}/bills/{{bid}}/sent", **wire(W.WaterBill))
def mark_sent(bid: str, request: Request, principal: Principal = Depends(_issuing), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    body = _parse(request, raw, SentIn)
    bill = wb.get_bill(conn, bid)
    at = bl.mark_day(bill, body.at, _today(wb.get_account_any(conn, bill["account_id"])["timezone"]), body.before_issue)
    wb.mark_sent(conn, bid, at, body.how, body.note, principal, _rid(request), body.row_version)
    return _bill(conn, principal, wb.get_bill(conn, bid))


@router.post(f"{API}/bills/{{bid}}/paid", **wire(W.WaterBill))
def mark_paid(bid: str, request: Request, principal: Principal = Depends(_bills), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    body = _parse(request, raw, PaidIn)
    bill = wb.get_bill(conn, bid)
    at = bl.mark_day(bill, body.at, _today(wb.get_account_any(conn, bill["account_id"])["timezone"]), body.before_issue)
    wb.mark_paid(conn, bid, at, body.reference, principal, _rid(request), body.row_version, body.amount, body.client_request_id)
    return _bill(conn, principal, wb.get_bill(conn, bid))


@router.post(f"{API}/bills/{{bid}}/paid/cancel", **wire(W.WaterBill))
def cancel_paid(bid: str, request: Request, background: BackgroundTasks, principal: Principal = Depends(_bills), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Take back a mark that has no sum."""
    body = _parse(request, raw, CancelPaymentIn)
    bill_payments.cancel_mark(wb.KIND, conn, bid, body.reason, principal, _rid(request), body.row_version)
    if body.tell:
        background.add_task(bill_message.dispatch, request.app.state.db, bill_message.payment_cancelled(wb.KIND, conn, bid, principal, _rid(request)))
    return _bill(conn, principal, wb.get_bill(conn, bid))


@router.post(f"{API}/bills/{{bid}}/payments/{{pid}}/cancel", **wire(W.WaterBill))
def cancel_payment(bid: str, pid: str, request: Request, background: BackgroundTasks, principal: Principal = Depends(_bills), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    body = _parse(request, raw, CancelPaymentIn)
    bill_payments.cancel(wb.KIND, conn, bid, pid, body.reason, principal, _rid(request), body.row_version)
    if body.tell and bill_message.is_told(conn, pid):
        background.add_task(bill_message.dispatch, request.app.state.db, bill_message.payment_cancelled(wb.KIND, conn, bid, principal, _rid(request)))
    return _bill(conn, principal, wb.get_bill(conn, bid))


@router.post(f"{API}/bills/{{bid}}/void", **wire(W.WaterBill))
def void(bid: str, request: Request, principal: Principal = Depends(_bills), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    body = _parse(request, raw, VoidIn)
    wb.void_bill(conn, bid, body.reason, principal, _rid(request), body.row_version)
    return _bill(conn, principal, wb.get_bill(conn, bid))


@router.post(f"{API}/bills/{{bid}}/correct", status_code=201, **wire(W.WaterBill))
def correct(bid: str, request: Request, principal: Principal = Depends(_bills), raw: bytes = Depends(_raw_body), rconn: sqlite3.Connection = Depends(get_read_conn)) -> JSONResponse:
    body = _parse(request, raw, CorrectIn)
    existing = wb.by_create_request(rconn, body.client_request_id)
    if existing is not None and existing["replaces_bill_id"] == bid:
        return JSONResponse(status_code=200, content=_bill(rconn, principal, existing))
    orig = wb.get_bill(rconn, bid)
    wb.check_correctable(rconn, orig)
    acc = bl.owned(wb.get_account_any(rconn, orig["account_id"]), orig)
    p = _period(orig)
    comp = wb.compute(rconn, _provider(rconn, request), acc, p, origin="manual", replaces=orig)
    with _db(request).connection(label="water.bill.correct") as w:
        again = wb.by_create_request(w, body.client_request_id)
        if again is not None and again["replaces_bill_id"] == bid:
            return JSONResponse(status_code=200, content=_bill(w, principal, again))
        cur = wb.get_bill(w, bid)
        wb.check_correctable(w, cur)
        nid = wb.insert_draft(w, acc, p, comp, actor=principal, origin="manual", request_id=_rid(request), client_request_id=body.client_request_id, replaces=cur)
        return JSONResponse(status_code=201, content=_bill(w, principal, wb.get_bill(w, nid)))


@router.get(f"{API}/bills/{{bid}}/pdf")
def bill_pdf(bid: str, request: Request, copy: bool = False, lang: BillLang = "he", principal: Principal = Depends(_issuing), conn: sqlite3.Connection = Depends(get_read_conn)) -> Response:
    """The water bill on the paper of the electricity bill, drawn from its sealed snapshot at every request: a draft and a cancelled bill say so
    across the page. No file is kept. `lang=en`: the English translation, for whoever may have the bill itself."""
    bill = wb.get_bill(conn, bid)
    snap = json.loads(bill["snapshot_json"])
    watermark = bill["state"] if bill["state"] in ("draft", "void") else "copy" if copy else None
    limits.take_pdf(request.app, _user_key(principal))
    logo = eb.logo_bytes(conn, settings_of(request).data_dir, ((snap.get("business") or {}).get("logo") or {}).get("sha256"))
    try:
        content = pdfseam.render(snap, logo=logo, watermark=watermark, lang=lang)
    except pdfseam.PdfUnavailable:
        raise ApiError(503, "pdf_unavailable", "הפקת PDF אינה זמינה בגרסה זו.") from None
    except pdfseam.PdfFailed as exc:
        raise pdf_refusal(exc) from None
    audit(conn, actor=principal, action="water.bill.pdf", decision="allowed", resource_type="water_bill", resource_id=bid, request_id=_rid(request), details={"watermark": watermark, **({} if lang == "he" else {"lang": lang})})
    return pdf_answer(content, bill, lang)
