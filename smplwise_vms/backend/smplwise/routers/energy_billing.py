"""CR-023 P2: the electricity billing API (/api/v1/energy/...): customers, accounts, the formula, tariffs and VAT, billing
settings and the logo, bills and their PDF, the automatic-generation runs. docs/architecture/ELECTRICITY_BILLING_API.md is the
contract.

The permission comes before the body (auth.read_gate: the audited 403 is decided on the read connection, the write lock is
opened only after the body has arrived); JSON only; closed bodies. Money (prices, amounts, totals) and customer contact
fields are dropped server-side for a caller without energy.bills. The bill computation reads the readings store on a read
connection, then a short write transaction re-checks the row version and stores the result."""
from __future__ import annotations

import datetime as dt
import hashlib
import json
import sqlite3
from typing import Any, Literal

from fastapi import APIRouter, BackgroundTasks, Depends, Query, Request, Response
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field, StrictBool, ValidationError, model_validator

from ..auth import current_principal_ro, get_conn, get_read_conn, read_gate, settings_of
from ..audit import audit
from ..errors import ApiError
from ..i18n import lang_of
from ..rbac import INSTALLATION, Principal, authorize, require
from ..services import account_span, bill_gaps, customer_names, customers
from ..services import before_issue
from ..services import bill_ledger as bl
from ..services import bill_credit, bill_message, bill_neighbours, bill_payments, bill_removed, bill_unbilled
from ..services import energy_billing as eb
from ..services import energy_billing_store as store
from ..services import energy_billing_pdf as pdfseam
from ..services import customer_rights as rights
from ..services import customer_span
from ..services import energy_calendar as ecal
from ..services import energy_formula as fx
from ..services import energy_limits as limits
from ..services import energy_notify as enotify
from ..services import energy_periods as per
from ..services import energy_pricing as px
from ..services import energy_tou as tou
from ..services import safe_paths
from ..services import bills_not_made as not_made
from ..services.customer_span import Span
from ..services.energy_billing_provider import get_provider
from ..services.energy_consumption import meter_window
from ..wire import energy_billing as W, wire
from ._common import db_of as _db, is_json as _is_json, raw_body as _raw_body, rid as _rid
from .customer_doors import BillsSaid, save_bills

router = APIRouter()

VIEW, MANAGE, BILLS = "energy.view", "energy.manage", "energy.bills"
RID = Field(min_length=8, max_length=80)


# ---------------------------------------------------------------- bodies

class _Body(BaseModel):
    model_config = ConfigDict(extra="forbid", populate_by_name=True)


class PeriodIn(_Body):
    from_: dt.date = Field(alias="from")
    to: dt.date


class FormulaIn(_Body):
    text: str | None = Field(default=None, max_length=fx.MAX_TEXT)
    ast: dict[str, Any] | None = None


class CustomerCreate(_Body):
    name: str = Field(min_length=1, max_length=200)
    customer_number: str | None = Field(default=None, max_length=12)
    address: str | None = Field(default=None, max_length=300)
    phone: str | None = Field(default=None, max_length=40)
    email: str | None = Field(default=None, max_length=200)
    tax_id: str | None = Field(default=None, max_length=20)
    notes: str | None = Field(default=None, max_length=1000)


class CustomerDoor(CustomerCreate):
    """CUSTOMER-TWO-DOORS-2780: the body while the customers are on (also the water's)."""
    customer: BillsSaid = Field(default_factory=BillsSaid)


class CustomerPatch(CustomerCreate):
    name: str | None = Field(default=None, min_length=1, max_length=200)  # type: ignore[assignment]
    base_revision: int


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


class FormulaCheck(_Body):
    formula: FormulaIn
    period: PeriodIn | None = None
    timezone: str | None = Field(default=None, max_length=64)


class PresetIn(_Body):
    preset: Literal["sum", "main_minus_subs", "share"]
    meter_ids: list[str] = Field(min_length=1, max_length=fx.MAX_METERS)
    main_meter_id: str | None = Field(default=None, max_length=64)
    percent: str | None = Field(default=None, max_length=12)


class TariffCreate(_Body):
    name: str = Field(min_length=1, max_length=120)
    kind: Literal["fixed", "tou"] = "fixed"
    price: str | int | float | None = None  # required for kind 'fixed'
    definition: dict[str, Any] | None = None  # required for kind 'tou' (docs/architecture/ELECTRICITY_TOU.md section 2)
    price_mode: Literal["ex_vat", "inc_vat"] | None = None
    effective_from: dt.date


class TariffPatch(_Body):
    name: str = Field(min_length=1, max_length=120)


class VersionBase(_Body):
    effective_from: dt.date
    price: str | int | float | None = None
    definition_sha256: str | None = Field(default=None, max_length=64)  # a time-of-use version: the hash the editor saw
    price_mode: Literal["ex_vat", "inc_vat"]


class VersionCreate(_Body):
    effective_from: dt.date
    price: str | int | float | None = None
    definition: dict[str, Any] | None = None
    price_mode: Literal["ex_vat", "inc_vat"] | None = None
    replace_version_id: str | None = Field(default=None, max_length=64)  # a correction of this version (the date may change)
    base: VersionBase | None = None  # the values the editor saw; a mismatch means someone changed them meanwhile
    confirm: bool = False
    # FIX-UTIL-A-2570 (review CU2-08, additive): a rename that travels WITH the price change - written in the same transaction, and only
    # when the change is written (never by a preview, never before a refusal)
    name: str | None = Field(default=None, min_length=1, max_length=120)


class TouCheck(_Body):
    definition: dict[str, Any]


class CalendarDayIn(_Body):
    kind: Literal["holiday", "holiday_eve", "regular"]
    name_he: str | None = Field(default=None, max_length=60)
    base_revision: int | None = None


class CalendarSettingsIn(_Body):
    generator: Literal["israel", "none"]
    base_revision: int | None = None


class VatCreate(_Body):
    effective_from: dt.date
    rate_percent: str | int | float


class TermsIn(_Body):
    mode: Literal["net_days", "day_of_month"] | None = None
    days: int | None = Field(default=None, ge=0, le=120)
    day_of_month: int | None = Field(default=None, ge=1, le=31)


class BusinessIn(_Body):
    name: str | None = Field(default=None, max_length=200)
    registration_no: str | None = Field(default=None, max_length=30)
    address: str | None = Field(default=None, max_length=300)
    phone: str | None = Field(default=None, max_length=40)
    email: str | None = Field(default=None, max_length=200)
    accent_color: str | None = Field(default=None, max_length=7)
    footer_note: str | None = Field(default=None, max_length=500)


class NumberingIn(_Body):
    customer_digits: int = Field(ge=4, le=9)


class AutoIn(_Body):
    delay_hours: int | None = Field(default=None, ge=0, le=72)
    hold_climb: StrictBool | None = None

    @model_validator(mode="after")
    def _says_something(self) -> AutoIn:
        """METERS-DIRTY-DATA-2820: without a value there is nothing to save, and no new revision and no line in the audit log for it."""
        if self.delay_hours is None and self.hold_climb is None:
            raise ValueError("nothing to save")
        return self


class CatchUpIn(_Body):
    """METER-CATCH-UP-HOLD-2820: each of them alone, saved from its own row of the card."""
    hold: StrictBool | None = None
    tell: StrictBool | None = None

    @model_validator(mode="after")
    def _says_something(self) -> CatchUpIn:
        if self.hold is None and self.tell is None:
            raise ValueError("nothing to save")
        return self


class PartMeasuredIn(_Body):
    """ELEC-PART-MEASURED-HOLD-2830: an automatic bill with a meter that was measured for only a part of the period, or did not report, stays a draft."""
    hold: StrictBool


class SilentIn(_Body):
    """BILL-SUBTRACTED-SILENT-2820: the customer reads that a meter which his bill subtracts did not report."""
    tell: StrictBool


class HowToPayIn(_Body):
    """The limits of each field are services/how_to_pay.LIMITS: its refusal names the field and says why."""
    text: str | None = None
    payee: str | None = None
    bank: str | None = None
    branch: str | None = None
    account: str | None = None
    link: str | None = None
    phone: str | None = None


class SettingsPut(_Body):
    base_revision: int | None = None
    default_price_mode: Literal["ex_vat", "inc_vat"] | None = None
    payment_terms: TermsIn | None = None
    business: BusinessIn | None = None
    numbering: NumberingIn | None = None
    auto: AutoIn | None = None
    catch_up: CatchUpIn | None = None
    part_measured: PartMeasuredIn | None = None
    silent: SilentIn | None = None
    how_to_pay: HowToPayIn | None = None
    pay_confirm: Literal["ask", "ask_and_tell", "log"] | None = None
    pay_on_paper: StrictBool | None = None
    paid_correction_to_pay: StrictBool | None = None
    overpaid: Literal["next_bill", "show"] | None = None
    explain_unused_reading: StrictBool | None = None
    pay_confirmed: str | None = Field(default=None, max_length=64)  # `details.confirm` of the 409 that asked


class BillCreate(_Body):
    period: PeriodIn | None = None
    client_request_id: str = RID


class RowVersionIn(_Body):
    row_version: int


class IssueIn(_Body):
    row_version: int
    client_request_id: str = RID
    issue_date: dt.date | None = None
    seen: str | None = Field(default=None, max_length=64)  # BILL-SAME-DAYS-WARN-2800: the `revision` of what the person was told (before-issue)
    reason: str | None = Field(default=None, max_length=300)  # BILL-JUMP-HOLD-2800: why, when a reading of the meter is unusual (`reason_required`)


class JumpIn(_Body):
    """BILL-JUMP-REMOVE-2800: a false jump of a meter, named by its meter and time as `before-issue` says it. `amount`: taken off; null: put back."""
    row_version: int
    meter_id: str = Field(max_length=64)
    at: str = Field(max_length=32)
    amount: str | None = Field(default=None, max_length=24)
    reason: str = Field(default="", max_length=300)


class SentIn(_Body):
    at: dt.date | None = None
    how: Literal["email", "hand", "other"]
    note: str = Field(default="", max_length=300)
    before_issue: StrictBool = False  # BILL-DATES-CHECK-2830: the worker confirmed a day before the bill was issued
    row_version: int | None = None


class PaidIn(_Body):
    """`amount`: how much, above 0 (BILL-PAID-AMOUNT-2830); without it the bill is marked as paid and no sum is written."""
    at: dt.date | None = None
    amount: str | None = Field(default=None, max_length=24)
    client_request_id: str | None = Field(default=None, min_length=8, max_length=80, pattern=r"^[A-Za-z0-9_-]+$")
    reference: str = Field(default="", max_length=100)
    before_issue: StrictBool = False
    row_version: int | None = None


class CorrectIn(_Body):
    client_request_id: str = RID


class DaysIn(_Body):
    """The days of one gap, `to` inclusive, as the account status names them."""
    from_: dt.date = Field(alias="from")
    to: dt.date
    reason: str = Field(default="", max_length=300)


class VoidIn(_Body):
    reason: str = Field(default="", max_length=300)
    row_version: int | None = None


class CancelPaymentIn(VoidIn):
    """`tell`: also send the residents of the bill a message that it was cancelled (services/bill_message.py)."""
    tell: StrictBool = False


# ---------------------------------------------------------------- plumbing

def _parse(request: Request, raw: bytes, model: type[BaseModel]) -> Any:
    if not _is_json(request.headers.get("content-type")):
        raise ApiError(415, "unsupported_media_type", "הבקשה חייבת להישלח כ־JSON (Content-Type: application/json).")
    try:
        data = json.loads(raw) if raw.strip() else {}
    except (ValueError, RecursionError):
        raise ApiError(422, "validation", "גוף הבקשה אינו JSON תקין.", details={"fields": ["body"]}) from None
    if not isinstance(data, dict):
        raise ApiError(422, "validation", "גוף הבקשה חייב להיות אובייקט JSON.", details={"fields": ["body"]})
    try:
        return model.model_validate(data)
    except ValidationError as exc:
        fields = sorted({".".join(str(p) for p in err["loc"]) or "body" for err in exc.errors()})
        raise ApiError(422, "validation", "הבקשה אינה תקינה: " + ", ".join(fields), details={"fields": fields}) from None


def _has(conn: sqlite3.Connection, principal: Principal, perm: str) -> bool:
    return authorize(conn, principal, perm, INSTALLATION).allowed


def _need_any(*perms: str):
    def check(conn: sqlite3.Connection, principal: Principal) -> None:
        if not any(_has(conn, principal, p) for p in perms):
            require(conn, principal, perms[0], INSTALLATION)  # the audited 403 (names the first permission)

    return check


_view = read_gate(_need_any(VIEW, MANAGE, BILLS))
_manage = read_gate(_need_any(MANAGE))
_money_read = read_gate(_need_any(MANAGE, BILLS))
_bills = read_gate(_need_any(BILLS))


def _part(*permissions: str, alone: tuple[str, ...] = ()):
    """The gate of a route that whoever keeps the customers is let through too, with the account, the bill or the customer its path names
    (services/customer_span.let_in)."""
    def gate(request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> Principal:
        customer_span.let_in(conn, principal, "energy", request.path_params, permissions, alone)
        return principal

    return gate


# CUSTOMER-ROLE-2800: the same, also for whoever keeps the customers (services/customer_rights.py). A route takes one of these only when it is decided;
# the prices, the settings, removing, and an issued bill's paid / void / correct stay with the gates above.
_accounts_read = _part(VIEW, MANAGE, BILLS)
_form = _part(MANAGE, alone=(VIEW,))
_keep = _part(MANAGE)
_logo = _part(BILLS, alone=(MANAGE,))
_issuing = _part(BILLS)


def _money(conn: sqlite3.Connection, principal: Principal, aid: str) -> bool:
    """Whether this caller sees the amounts of an account."""
    return Span(conn, principal).account("energy", aid, BILLS)


def _accounts(conn: sqlite3.Connection, principal: Principal, provider: Any, rows: list[sqlite3.Row], span: Span | None = None) -> list[dict[str, Any]]:
    """The accounts, each with its amounts where this caller may see them."""
    span = span or Span(conn, principal)
    paid = span.accounts("energy", BILLS)
    shown = {a["id"]: a for money in (True, False) for a in eb.account_dicts(conn, provider, [r for r in rows if (paid is None or r["id"] in paid) is money], money)}
    return rights.by_name(conn, principal, BILLS, customer_names.accounts(conn, span, [shown[r["id"]] for r in rows]))


def _bill(conn: sqlite3.Connection, principal: Principal, bill: sqlite3.Row) -> dict[str, Any]:
    """A bill as this caller gets it, with the actions that are open to them."""
    return bill_message.with_people(eb.KIND, conn, rights.own_actions(conn, principal, BILLS, bill, eb.bill_dict(conn, bill, lang_of(conn, principal))))


def _tz(conn: sqlite3.Connection) -> str:
    from ..services.settings_store import setting_value

    return setting_value(conn, "time.zone")


def _today(tz: str) -> dt.date:
    return per.local_date(eb.now_utc(), tz)


def _p(principal: Principal) -> Principal:
    return principal


def _user_key(principal: Principal) -> str:
    return principal.user_id or principal.username or "?"


# ====================================================================== customers

@router.get("/energy/customers", **wire(W.EnergyCustomerList))
def list_customers(principal: Principal = Depends(_accounts_read), conn: sqlite3.Connection = Depends(get_read_conn),
                   q: str | None = Query(None, max_length=80), limit: int = Query(200, ge=1, le=500), offset: int = Query(0, ge=0),
                   after: str | None = Query(None, max_length=40)) -> dict[str, Any]:
    span = Span(conn, principal)
    total, rows, more = store.customers_page(conn, q, limit, offset, span.read_customers(), after, named=customer_names.may_search(conn, span))
    return {"items": [_customer(conn, span, r) for r in rows], "total": total, "next": more}


def _customer(conn: sqlite3.Connection, span: Span, row: sqlite3.Row) -> dict[str, Any]:
    his = eb.customer_dict(conn, row, span.sees(None, row["id"], BILLS, MANAGE), span.read_accounts("energy"))
    return customer_span.as_form(span, customer_names.customer(conn, span, his), MANAGE, BILLS, MANAGE)


@router.get("/energy/customers/next-number", **wire(W.EnergyNextNumber))
def next_number(principal: Principal = Depends(_keep), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    return {"customer_number": eb.next_customer_number(conn)}


@router.post("/energy/customers", status_code=201, **wire(W.EnergyCustomer))
def create_customer(request: Request, principal: Principal = Depends(_keep), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    if customers.enabled(conn):
        saved = save_bills(request, conn, principal, "electricity", _parse(request, raw, CustomerDoor))
        return {**_customer(conn, Span(conn, principal), eb.get_customer(conn, str(saved.billing_id))), "customer": saved.customer}
    body = _parse(request, raw, CustomerCreate)
    cid = eb.create_customer(conn, principal.user_id, body.model_dump())
    audit(conn, actor=principal, action="energy.customer.create", decision="allowed", resource_type="energy_customer", resource_id=cid, request_id=_rid(request))
    return _customer(conn, Span(conn, principal), eb.get_customer(conn, cid))


@router.get("/energy/customers/{cid}", **wire(W.EnergyCustomer))
def get_customer(cid: str, principal: Principal = Depends(_accounts_read), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    span = Span(conn, principal)
    out = _customer(conn, span, eb.get_customer(conn, cid))
    out["accounts"] = [{"id": a["id"], "name": a["name"], "status": a["status"]} for a in store.customer_accounts(conn, cid, span.read_accounts("energy"))]
    if span.anywhere(BILLS):
        out["bills"] = [eb.bill_summary(conn, b) for b in store.customer_bills(conn, cid, span.accounts("energy", BILLS))]
    return out


@router.patch("/energy/customers/{cid}", **wire(W.EnergyCustomer))
def patch_customer(cid: str, request: Request, principal: Principal = Depends(_keep), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    body, span = _parse(request, raw, CustomerPatch), Span(conn, principal)
    customer_span.refuse_shared(conn, principal, span, cid, MANAGE)
    changed = eb.update_customer(conn, cid, body.model_dump(exclude_unset=True))
    audit(conn, actor=principal, action="energy.customer.update", decision="allowed", resource_type="energy_customer", resource_id=cid, request_id=_rid(request), details={"fields": changed})
    return _customer(conn, span, eb.get_customer(conn, cid))


@router.delete("/energy/customers/{cid}", status_code=204)
def delete_customer(cid: str, request: Request, base_revision: int = Query(...), principal: Principal = Depends(_manage), conn: sqlite3.Connection = Depends(get_conn)) -> Response:
    also = eb.delete_customer(conn, cid, base_revision)
    audit(conn, actor=principal, action="energy.customer.delete", decision="allowed", resource_type="energy_customer", resource_id=cid, request_id=_rid(request), details=also or None)
    return Response(status_code=204)


# ====================================================================== accounts

@router.get("/energy/accounts", **wire(W.EnergyAccountList))
def list_accounts(request: Request, principal: Principal = Depends(_accounts_read), conn: sqlite3.Connection = Depends(get_read_conn), customer_id: str | None = Query(None, max_length=64),
                  q: str | None = Query(None, max_length=80), status: Literal["active", "paused"] | None = None) -> dict[str, Any]:
    span = Span(conn, principal)
    rows = store.accounts(conn, customer_id, q, status, span.read_accounts("energy"))
    return {"items": _accounts(conn, principal, get_provider(conn, settings_of(request)), rows, span)}


@router.post("/energy/accounts", status_code=201, **wire(W.EnergyAccount))
def create_account(request: Request, principal: Principal = Depends(_keep), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    body = _parse(request, raw, AccountCreate)
    rights.automatic_issue(conn, principal, MANAGE, {"auto_mode": body.auto_mode})
    provider, span = get_provider(conn, settings_of(request)), Span(conn, principal)
    data = body.model_dump()
    data["formula"] = body.formula.model_dump()
    customer_span.account_body(conn, span, data, MANAGE)
    with customer_span.unnamed(span, "energy"):
        aid = eb.create_account(conn, span.readings(provider, "energy", MANAGE), principal.user_id, data, _tz(conn))
    audit(conn, actor=principal, action="energy.account.create", decision="allowed", resource_type="energy_account", resource_id=aid, request_id=_rid(request),
          details={"meters": eb.fx.meter_ids(json.loads(eb.get_account(conn, aid)["formula_json"]))})
    return _accounts(conn, principal, provider, [eb.get_account(conn, aid)])[0]


@router.get("/energy/accounts/{aid}", **wire(W.EnergyAccount))
def get_account(aid: str, request: Request, principal: Principal = Depends(_accounts_read), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    return _accounts(conn, principal, get_provider(conn, settings_of(request)), [eb.get_account(conn, aid)])[0]


@router.patch("/energy/accounts/{aid}", **wire(W.EnergyAccount))
def patch_account(aid: str, request: Request, principal: Principal = Depends(_keep), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    body = _parse(request, raw, AccountPatch)
    data = body.model_dump(exclude_unset=True)
    if body.formula is not None:
        data["formula"] = body.formula.model_dump()
    before = eb.get_account(conn, aid)
    rights.automatic_issue(conn, principal, MANAGE, data, before)
    provider, span = get_provider(conn, settings_of(request)), Span(conn, principal)
    customer_span.account_body(conn, span, data, MANAGE)
    with customer_span.unnamed(span, "energy"):
        changed = eb.update_account(conn, span.readings(provider, "energy", MANAGE, also=fx.meter_ids(json.loads(before["formula_json"]))), aid, data, _tz(conn))
    details: dict[str, Any] = {"fields": changed}
    if "formula_json" in changed:
        details["meters_before"] = fx.meter_ids(json.loads(before["formula_json"]))
        details["meters_after"] = fx.meter_ids(json.loads(eb.get_account(conn, aid)["formula_json"]))
    audit(conn, actor=principal, action="energy.account.update", decision="allowed", resource_type="energy_account", resource_id=aid, request_id=_rid(request), details=details)
    return _accounts(conn, principal, provider, [eb.get_account(conn, aid)])[0]


@router.delete("/energy/accounts/{aid}", status_code=204)
def delete_account(aid: str, request: Request, base_revision: int = Query(...), principal: Principal = Depends(_manage), conn: sqlite3.Connection = Depends(get_conn)) -> Response:
    drafts = eb.delete_account(conn, aid, base_revision)
    audit(conn, actor=principal, action="energy.account.delete", decision="allowed", resource_type="energy_account", resource_id=aid, request_id=_rid(request), details={"drafts_deleted": drafts})
    return Response(status_code=204)


@router.get("/energy/accounts/{aid}/periods", **wire(W.EnergyAccountPeriods))
def account_periods(aid: str, principal: Principal = Depends(_accounts_read), conn: sqlite3.Connection = Depends(get_read_conn),
                    past: int = Query(6, ge=0, le=24), future: int = Query(1, ge=0, le=6)) -> dict[str, Any]:
    acc = eb.get_account(conn, aid)
    money = _money(conn, principal, aid)
    today = _today(acc["timezone"])
    out = []
    for p in per.periods_between(eb.cycle_of(acc), today, past, future, today):
        b = store.period_bill(conn, aid, p.start, p.end)
        state = "future" if p.start > today else ("open" if p.end > today else ("billed" if b is not None and b["state"] != "draft" else ("draft" if b is not None else "open")))
        out.append({**p.as_api(), "end_exclusive": p.end.isoformat(), "state": state, "bill": eb.bill_summary(conn, b, money) if b is not None else None})
    return customer_names.periods(conn, Span(conn, principal), {"periods": out})


@router.get("/energy/accounts/{aid}/history", **wire(W.EnergyAccountHistory))
def account_history(aid: str, request: Request, principal: Principal = Depends(_accounts_read), conn: sqlite3.Connection = Depends(get_read_conn),
                    past: int = Query(12, ge=1, le=24)) -> dict[str, Any]:
    """Consumption per billing period, also for periods without a bill (from the readings with the account formula), and the
    chart comparison of the latest ended period (previous periods, same period last year). energy.view; money only with energy.bills."""
    acc = eb.get_account(conn, aid)
    return customer_names.periods(conn, Span(conn, principal), eb.account_history(conn, get_provider(conn, settings_of(request)), acc, past, _money(conn, principal, aid)))


@router.get("/energy/accounts/{aid}/status", **wire(W.EnergyAccountStatus))
def account_status(aid: str, request: Request, principal: Principal = Depends(_accounts_read), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    acc = eb.get_account(conn, aid)
    provider = get_provider(conn, settings_of(request))
    today = _today(acc["timezone"])
    p = per.period_containing(eb.cycle_of(acc), max(today, eb.cycle_of(acc).first_start))
    if account_span.of(conn, "energy", aid).over(eb.now_utc(), acc["timezone"]):  # CUSTOMER-TURNOVER-2780: the meter counts for the next customer now
        p = None
    out: dict[str, Any] = {"period": p.as_api() if p else None, "kwh_so_far": None, "meters": [], "notes": [],
                           **bill_gaps.status(eb.KIND, conn, acc, _money(conn, principal, aid), provider, eb.now_utc())}
    if p is None:
        return out
    try:
        comp = eb.compute(conn, provider, acc, p)
    except ApiError as e:
        out["error_code"] = e.code
        return out
    snap = comp.snapshot
    out["kwh_so_far"] = snap["totals"]["kwh"]
    out["meters"] = [{"meter_id": m["meter_id"], "name": m["name"], "kwh": m["consumption_kwh"], "last_report_at": m["last_report_at"],
                      "reporting": m["reported_to_end"] or (m["last_report_at"] is not None and m["last_report_at"] >= eb._iso(eb.now_utc() - eb.stale_after(conn, m["meter_id"])))} for m in snap["meters"]]
    shown = [n for n in snap["notes"] if n["code"] not in ("meter_not_reporting", "opening_first_reading", "reading_difference", "reading_false", "readings_pruned")]
    out["notes"] = eb.note_texts(shown, lang_of(conn, principal))  # I18N-SYSNOTES-2631: `text` in the reader's language
    if _money(conn, principal, aid):
        out["amount_so_far"] = snap["totals"]["total"]
    return out


@router.post("/energy/accounts/{aid}/days-without-bill", **wire(W.EnergyMissingDays))
def give_days_up(aid: str, request: Request, principal: Principal = Depends(_bills), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """BILL-DRAFT-CLEANUP-2800: there will be no bill for these days, and why. The account stops naming them."""
    body = _parse(request, raw, DaysIn)
    acc = eb.get_account(conn, aid)
    provider, now = get_provider(conn, settings_of(request)), eb.now_utc()
    bill_gaps.give_up(eb.KIND, conn, acc, body.from_, body.to, body.reason, principal, _rid(request), provider, now)
    return bill_gaps.status(eb.KIND, conn, acc, True, provider, now)


@router.delete("/energy/accounts/{aid}/days-without-bill", **wire(W.EnergyMissingDays))
def take_days_back(aid: str, request: Request, from_: dt.date = Query(..., alias="from"), to: dt.date = Query(...), principal: Principal = Depends(_bills),
                   conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    acc = eb.get_account(conn, aid)
    bill_gaps.take_back(eb.KIND, conn, acc, from_, to, principal, _rid(request))
    return bill_gaps.status(eb.KIND, conn, acc, True, get_provider(conn, settings_of(request)), eb.now_utc())


@router.get("/energy/accounts/{aid}/bills", **wire(W.EnergyBillList))
def account_bills(aid: str, principal: Principal = Depends(_issuing), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    eb.get_account(conn, aid)
    return {"items": [eb.bill_summary(conn, r) for r in store.account_bills(conn, aid)]}


# ====================================================================== formula

def _last_full_month(tz: str) -> per.Period:
    today = _today(tz)
    first = today.replace(day=1)
    prev = (first - dt.timedelta(days=1)).replace(day=1)
    return per.Period(prev, first)


def _formed_of(request: Request, conn: sqlite3.Connection, principal: Principal) -> Any:
    """The readings a formula is checked over: of the meters this caller may make an account of (services/customer_span.py)."""
    provider = get_provider(conn, settings_of(request))
    return provider if _has(conn, principal, VIEW) else Span(conn, principal).readings(provider, "energy", MANAGE)


@router.post("/energy/formula/check", **wire(W.EnergyFormulaCheck))
def formula_check(request: Request, principal: Principal = Depends(_form), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    body = _parse(request, raw, FormulaCheck)
    provider = _formed_of(request, conn, principal)
    out: dict[str, Any] = {"ok": False, "ast": None, "text": None, "sentence_he": None, "meter_ids": [], "coefficients": {}, "errors": [], "warnings": [], "preview": None}
    try:
        comp = eb.formula_from_input(provider, body.formula.model_dump())
    except fx.FormulaError as e:
        out["errors"] = [e.as_dict()]
        return out
    api = eb.formula_api(provider, comp.ast)
    out.update({"ok": True, **api, "coefficients": {m: fx._dec_str(c) for m, c in comp.coefficients.items()}, "warnings": comp.warnings})
    if not any(rights.itself(conn, principal, p) for p in (VIEW, MANAGE)):
        return out  # CUSTOMER-ROLE-2800: whether it can be computed, and not what the meters counted
    tz = body.timezone if body.timezone and per.valid_zone(body.timezone) else _tz(conn)
    p = per.Period(body.period.from_, body.period.to + dt.timedelta(days=1)) if body.period else _last_full_month(tz)
    if p.end <= p.start or p.days > per.MAX_PERIOD_DAYS:
        out["errors"].append({"code": "period", "message": "התקופה אינה תקינה.", "pos": None})
        out["ok"] = False
        return out
    a, b = per.utc_window(p, tz)
    names = eb.meter_names(provider, comp.meter_ids)
    values = {}
    meters = []
    for mid in fx.listed(comp, names):
        w = meter_window(provider, mid, [a, b])
        values[mid] = w.wh
        meters.append({"meter_id": mid, "name": names.get(mid, mid), "kwh": px.s2(w.wh / 1000)})
        last = provider.last_report_at(mid)
        if last is None or last < eb.now_utc() - eb.stale_after(conn, mid):
            out["warnings"].append({"code": "meter_not_reporting", "message": "המונה לא מדווח כרגע.", "meter_id": mid})
    result = px.r2(comp.evaluate(values) / 1000)
    out["preview"] = {"period": p.as_api(), "meters": meters, "result_kwh": str(result), "negative": result < 0}
    if result < 0:
        out["ok"] = False
        out["errors"].append({"code": "negative", "message": "התוצאה שלילית בתקופה שנבדקה. יש לבדוק את הנוסחה.", "pos": None})
    return out


@router.post("/energy/formula/preset", **wire(W.EnergyFormulaPreset))
def formula_preset(request: Request, principal: Principal = Depends(_form), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    body = _parse(request, raw, PresetIn)
    try:
        ast = fx.preset(body.preset, body.meter_ids, body.main_meter_id, body.percent)
    except fx.FormulaError as e:
        raise eb.formula_error(e, "preset") from None
    api = eb.formula_api(_formed_of(request, conn, principal), ast)
    return {"ast": ast, "text": api["text"], "sentence_he": api["sentence_he"]}


# ====================================================================== tariffs and VAT

def _price(v: Any) -> px.Decimal:
    try:
        return px.parse_price(v)
    except ValueError:
        raise ApiError(422, "validation", "המחיר חייב להיות מספר חיובי עם עד 4 ספרות אחרי הנקודה.", details={"fields": ["price"]}) from None


@router.get("/energy/tariffs", **wire(W.EnergyTariffList))
def list_tariffs(principal: Principal = Depends(_money_read), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    today = _today(_tz(conn))
    return {"items": [eb.tariff_dict(conn, r, today) for r in store.tariffs(conn)]}


def _version_value(kind: str, price: Any, definition: dict[str, Any] | None) -> tuple[px.Decimal | None, Any]:
    """(price, definition) of a new version of a tariff of `kind`: a fixed tariff takes a price and never a definition, a
    time-of-use tariff the opposite (one kind per tariff, so a period never mixes the two)."""
    if kind == "tou":
        if definition is None:
            raise ApiError(422, "validation", "לתעריף לפי שעות יש להגדיר עונות, שעות ומחירים.", details={"fields": ["definition"]})
        if price is not None:
            raise ApiError(422, "validation", "בתעריף לפי שעות המחירים נקבעים לכל עונה ופס, לא כמחיר אחד.", details={"fields": ["price"]})
        return None, eb.parse_definition_input(definition)
    if definition is not None:
        raise ApiError(422, "validation", "תעריף במחיר קבוע אינו מקבל הגדרת שעות. צרו תעריף לפי שעות.", details={"fields": ["definition"]})
    if price is None:
        raise ApiError(422, "validation", "יש להזין מחיר.", details={"fields": ["price"]})
    return _price(price), None


@router.post("/energy/tariffs", status_code=201, **wire(W.EnergyTariff))
def create_tariff(request: Request, principal: Principal = Depends(_manage), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    body = _parse(request, raw, TariffCreate)
    price, definition = _version_value(body.kind, body.price, body.definition)
    mode = body.price_mode or eb.read_settings(conn)["default_price_mode"]
    tid = eb.new_id()
    now = eb.now_iso()
    store.insert_tariff(conn, tid, body.name.strip(), body.kind, principal.user_id, now)
    eb.add_tariff_version(conn, tid, principal.user_id, body.effective_from, price, mode, definition)
    audit(conn, actor=principal, action="energy.tariff.create", decision="allowed", resource_type="energy_tariff", resource_id=tid, request_id=_rid(request),
          details={"kind": body.kind})
    return eb.tariff_dict(conn, eb.get_tariff(conn, tid), _today(_tz(conn)))


@router.patch("/energy/tariffs/{tid}", **wire(W.EnergyTariff))
def patch_tariff(tid: str, request: Request, principal: Principal = Depends(_manage), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    body = _parse(request, raw, TariffPatch)
    eb.get_tariff(conn, tid)
    store.rename_tariff(conn, tid, body.name.strip(), eb.now_iso())
    audit(conn, actor=principal, action="energy.tariff.update", decision="allowed", resource_type="energy_tariff", resource_id=tid, request_id=_rid(request))
    return eb.tariff_dict(conn, eb.get_tariff(conn, tid), _today(_tz(conn)))


@router.delete("/energy/tariffs/{tid}", status_code=204)
def delete_tariff(tid: str, request: Request, principal: Principal = Depends(_manage), conn: sqlite3.Connection = Depends(get_conn)) -> Response:
    eb.delete_tariff(conn, tid)
    audit(conn, actor=principal, action="energy.tariff.delete", decision="allowed", resource_type="energy_tariff", resource_id=tid, request_id=_rid(request))
    return Response(status_code=204)


def _rename_with(conn: sqlite3.Connection, principal: Principal, request: Request, tid: str, name: str | None) -> None:
    """FIX-UTIL-A-2570 (CU2-08): the rename of a version request, audited as the PATCH rename is; nothing when the name is unchanged."""
    if name is None or not name.strip() or name.strip() == eb.get_tariff(conn, tid)["name"]:
        return
    store.rename_tariff(conn, tid, name.strip(), eb.now_iso())
    audit(conn, actor=principal, action="energy.tariff.update", decision="allowed", resource_type="energy_tariff", resource_id=tid, request_id=_rid(request))


def _base_changed(base: VersionBase, target: sqlite3.Row) -> bool:
    if base.effective_from.isoformat() != target["effective_from"] or base.price_mode != target["price_mode"]:
        return True
    if target["definition_json"]:
        return base.definition_sha256 != tou.definition_sha256(json.loads(target["definition_json"]))
    try:
        return base.price is None or px.parse_price(base.price) != px.Decimal(target["price"])
    except ValueError:
        return True


@router.post("/energy/tariffs/{tid}/versions", status_code=201, **wire(W.EnergyTariff),
             responses={200: {"model": W.EnergyPlanPreview | W.EnergyTariffCorrected, "description": "A correction: the plan, or the applied correction"}})
def add_version(tid: str, request: Request, principal: Principal = Depends(_manage), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)):
    body = _parse(request, raw, VersionCreate)
    tariff = eb.get_tariff(conn, tid)
    price, definition = _version_value(tariff["kind"], body.price, body.definition)
    mode = body.price_mode or eb.read_settings(conn)["default_price_mode"]
    today = _today(_tz(conn))
    if body.replace_version_id:
        target = store.tariff_version(conn, tid, body.replace_version_id)
        if not target:
            raise ApiError(404, "not_found", "גרסת המחיר לא נמצאה.")
    else:
        target = store.tariff_version_from(conn, tid, body.effective_from)
    if not target:
        # FIX-UTIL-A-2570 (review CU2-08): the same price, mode (and hours) as the version already in force on that date is not a new
        # version - adding one would split every later bill period at that date with a "price change" note
        in_force = store.tariff_version_in_force(conn, tid, body.effective_from)
        if in_force is not None and mode == in_force["price_mode"]:
            old_def = json.loads(in_force["definition_json"]) if in_force["definition_json"] else None
            same = (old_def is not None and tou.definition_sha256(old_def) == definition.sha256()) if definition is not None else                 (old_def is None and in_force["price"] is not None and price == px.Decimal(in_force["price"]))
            if same:
                raise ApiError(409, "nothing_changed", "לא בוצע שינוי במחיר.")
        _rename_with(conn, principal, request, tid, body.name)
        vid = eb.add_tariff_version(conn, tid, principal.user_id, body.effective_from, price, mode, definition)
        audit(conn, actor=principal, action="energy.tariff.version.create", decision="allowed", resource_type="energy_tariff", resource_id=tid, request_id=_rid(request),
              details={"version_id": vid, "effective_from": body.effective_from.isoformat()})
        return eb.tariff_dict(conn, eb.get_tariff(conn, tid), today)
    if body.base and _base_changed(body.base, target):
        raise ApiError(409, "revision_conflict", "המחיר שונה בינתיים. יש לרענן ולנסות שוב.")
    plan = eb.plan_version_change(conn, tid, target, body.effective_from, price, mode, definition)
    if not body.confirm:
        return JSONResponse({"applied": False, "plan": plan}, status_code=200)
    _rename_with(conn, principal, request, tid, body.name)
    vid = eb.apply_version_change(conn, tid, principal.user_id, target, plan)
    audit(conn, actor=principal, action="energy.tariff.version.correct", decision="allowed", resource_type="energy_tariff", resource_id=tid, request_id=_rid(request),
          details={"version_id": vid, "corrected_version_id": target["id"], "kind": plan["kind"], "applies_from": plan["applies_from"], "old": plan["old"], "new": plan["new"]})
    drafts = eb.recompute_drafts(conn, get_provider(conn, settings_of(request)), tid, plan, principal, _rid(request))
    return JSONResponse({**eb.tariff_dict(conn, eb.get_tariff(conn, tid), today), "applied": True, "plan": plan, "drafts": drafts}, status_code=200)


@router.delete("/energy/tariffs/{tid}/versions/{vid}", status_code=204)
def delete_version(tid: str, vid: str, request: Request, principal: Principal = Depends(_manage), conn: sqlite3.Connection = Depends(get_conn)) -> Response:
    eb.delete_tariff_version(conn, tid, vid)
    audit(conn, actor=principal, action="energy.tariff.version.delete", decision="allowed", resource_type="energy_tariff", resource_id=tid, request_id=_rid(request), details={"version_id": vid})
    return Response(status_code=204)


# ---------------------------------------------------------------- EL5: time-of-use templates, check, special days

@router.get("/energy/tou/templates", **wire(W.EnergyTouTemplates))
def tou_templates(principal: Principal = Depends(_money_read)) -> dict[str, Any]:
    return {"items": [{"id": k, "name_he": t["name_he"], "name_en": t["name_en"], "source_he": t["source_he"], "source_en": t["source_en"],
                       "definition": t["build"]()} for k, t in tou.TEMPLATES.items()]}


def _structure_grid(definition: dict[str, Any]) -> dict[str, Any] | None:
    """The day grid of a definition whose only problem is missing prices (the editor previews the hours before the prices
    are typed): the same structure with every price set to 0."""
    try:
        bands = [b["id"] for b in definition.get("bands") or [] if isinstance(b, dict)]
        seasons = [s["id"] for s in definition.get("seasons") or [] if isinstance(s, dict)]
        probe = {**definition, "prices": {s: {b: "0" for b in bands} for s in seasons}}
        return tou.week_grid(tou.parse_definition(probe))
    except (tou.TouError, TypeError, KeyError, AttributeError):
        return None


@router.post("/energy/tou/check", **wire(W.EnergyTouCheck))
def tou_check(request: Request, principal: Principal = Depends(_money_read), raw: bytes = Depends(_raw_body)) -> dict[str, Any]:
    """Validate a time-of-use definition without saving: the normalised definition and the day grid per season and day type,
    or the first error (code, path, Hebrew message). The grid is also returned when only prices are missing."""
    body = _parse(request, raw, TouCheck)
    try:
        d = tou.parse_definition(body.definition)
    except tou.TouError as e:
        grid = _structure_grid(body.definition) if e.code in ("price", "price_missing", "required") and e.path.startswith("prices") else None
        return {"ok": False, "errors": [e.as_dict()], "definition": None, "definition_sha256": None, "grid": grid}
    return {"ok": True, "errors": [], "definition": d.raw, "definition_sha256": d.sha256(), "grid": tou.week_grid(d), "names_en": tou.names_en(d.raw)}


def _tou_drafts_on(conn: sqlite3.Connection, day: dt.date) -> int:
    """Draft bills of time-of-use accounts whose period contains `day` (they show the old day type until recalculated)."""
    return store.tou_drafts_on(conn, day)


@router.get("/energy/calendar", **wire(W.EnergyCalendarYear))
def calendar_year(principal: Principal = Depends(_view), conn: sqlite3.Connection = Depends(get_read_conn), year: int | None = Query(None)) -> dict[str, Any]:
    return ecal.year_view(conn, year or _today(_tz(conn)).year)


@router.put("/energy/calendar/days/{day}", **wire(W.EnergyCalendarYear))
def calendar_set_day(day: dt.date, request: Request, principal: Principal = Depends(_manage), raw: bytes = Depends(_raw_body),
                     conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    body = _parse(request, raw, CalendarDayIn)
    ecal.set_override(conn, day, body.kind, body.name_he, body.base_revision)
    audit(conn, actor=principal, action="energy.calendar.day.set", decision="allowed", resource_type="energy_calendar", resource_id=day.isoformat(),
          request_id=_rid(request), details={"kind": body.kind})
    return {**ecal.year_view(conn, day.year), "drafts_to_recalculate": _tou_drafts_on(conn, day)}


@router.delete("/energy/calendar/days/{day}", **wire(W.EnergyCalendarYear))
def calendar_remove_day(day: dt.date, request: Request, principal: Principal = Depends(_manage), conn: sqlite3.Connection = Depends(get_conn),
                        base_revision: int | None = Query(None)) -> dict[str, Any]:
    ecal.remove_override(conn, day, base_revision)
    audit(conn, actor=principal, action="energy.calendar.day.remove", decision="allowed", resource_type="energy_calendar", resource_id=day.isoformat(),
          request_id=_rid(request))
    return {**ecal.year_view(conn, day.year), "drafts_to_recalculate": _tou_drafts_on(conn, day)}


@router.put("/energy/calendar/settings", **wire(W.EnergyCalendarYear))
def calendar_settings(request: Request, principal: Principal = Depends(_manage), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn),
                      year: int | None = Query(None)) -> dict[str, Any]:
    body = _parse(request, raw, CalendarSettingsIn)
    ecal.set_generator(conn, body.generator, body.base_revision)
    audit(conn, actor=principal, action="energy.calendar.generator", decision="allowed", resource_type="energy_calendar", resource_id="generator",
          request_id=_rid(request), details={"generator": body.generator})
    return ecal.year_view(conn, year or _today(_tz(conn)).year)


def _vat_list(conn: sqlite3.Connection) -> dict[str, Any]:
    today = _today(_tz(conn)).isoformat()
    used = eb.vat_ids_used(conn)  # UTIL-FOLLOWUPS-2580 (additive): a rate no numbered bill used may be deleted
    items = [{"id": r["id"], "effective_from": r["effective_from"], "rate_percent": r["rate_percent"], "used": r["id"] in used} for r in store.vat_rate_rows(conn)]
    cur = None
    for it in items:
        if it["effective_from"] <= today:
            cur = it
    return {"items": items, "current": cur}


@router.get("/energy/vat-rates", **wire(W.EnergyVatRates))
def list_vat(principal: Principal = Depends(_money_read), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    return _vat_list(conn)


@router.post("/energy/vat-rates", status_code=201, **wire(W.EnergyVatRates))
def create_vat(request: Request, principal: Principal = Depends(_manage), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    body = _parse(request, raw, VatCreate)
    try:
        rate = px.parse_rate(body.rate_percent)
    except ValueError:
        raise ApiError(422, "validation", "שיעור המע״מ הוא 0 עד 50 עם עד 2 ספרות אחרי הנקודה.", details={"fields": ["rate_percent"]}) from None
    vid = eb.add_vat(conn, principal.user_id, body.effective_from, rate)
    audit(conn, actor=principal, action="energy.vat.create", decision="allowed", resource_type="energy_vat", resource_id=vid, request_id=_rid(request),
          details={"effective_from": body.effective_from.isoformat(), "rate_percent": px.pct_str(rate)})
    return _vat_list(conn)


@router.delete("/energy/vat-rates/{vid}", status_code=204)
def delete_vat(vid: str, request: Request, principal: Principal = Depends(_manage), conn: sqlite3.Connection = Depends(get_conn)) -> Response:
    """Delete a VAT rate that no numbered bill used (energy.manage); a used one is refused 409 `tariff_in_use`. Both are audited
    (UTIL-FOLLOWUPS-2580: the refusal too, and the rate and date of a deleted one)."""
    try:
        row = eb.delete_vat(conn, vid)
    except ApiError as exc:
        audit(conn, actor=principal, action="energy.vat.delete", decision="refused", resource_type="energy_vat", resource_id=vid, reason=exc.code, request_id=_rid(request))
        raise
    audit(conn, actor=principal, action="energy.vat.delete", decision="allowed", resource_type="energy_vat", resource_id=vid, request_id=_rid(request),
          details={"effective_from": row["effective_from"], "rate_percent": row["rate_percent"]})
    return Response(status_code=204)


# ====================================================================== billing settings and logo

@router.get("/energy/billing-settings", **wire(W.EnergyBillingSettings))
def get_settings(principal: Principal = Depends(_money_read), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    # pdf_engine: which PDF engine this installation really renders with (start-up self-check; a silent fallback is visible)
    return {**eb.read_settings(conn), "pdf_engine": pdfseam.engine_status()}


@router.put("/energy/billing-settings", **wire(W.EnergyBillingSettings))
def put_settings(request: Request, principal: Principal = Depends(_manage), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    body = _parse(request, raw, SettingsPut)
    patch = body.model_dump(exclude_unset=True, exclude_none=True)
    base = patch.pop("base_revision", None)
    confirmed = patch.pop("pay_confirmed", None)
    before = eb.read_settings(conn)
    by = principal.display_name or principal.username
    out, changed = eb.update_settings(conn, patch, base, by, confirmed)
    if changed:
        audit(conn, actor=principal, action="energy.billing_settings.update", decision="allowed", resource_type="energy_settings", resource_id="billing", request_id=_rid(request),
              # what each became, for the log; the words of the business and how to pay hold details that are not for it (the second has a row of its own)
              details={"sections": changed, "values": {k: out[k] for k in changed if k not in ("business", "how_to_pay")}})
    enotify.pay_details_saved(conn, before, out, by, principal, _rid(request))
    return out


@router.put("/energy/billing-settings/logo", **wire(W.EnergyLogoSaved))
def put_logo(request: Request, principal: Principal = Depends(_manage), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    media = (request.headers.get("content-type") or "").split(";", 1)[0].strip().lower()
    if media not in ("image/png", "image/jpeg"):
        raise ApiError(415, "unsupported_media_type", "הלוגו חייב להישלח כ-image/png או image/jpeg.")
    logo = eb.store_logo(conn, settings_of(request).data_dir, raw)
    audit(conn, actor=principal, action="energy.billing_settings.logo", decision="allowed", resource_type="energy_settings", resource_id="logo", request_id=_rid(request), details={"sha256": logo["sha256"][:12]})
    return {"logo": logo}


@router.delete("/energy/billing-settings/logo", status_code=204)
def delete_logo(request: Request, principal: Principal = Depends(_manage), conn: sqlite3.Connection = Depends(get_conn)) -> Response:
    eb.clear_logo(conn)
    audit(conn, actor=principal, action="energy.billing_settings.logo", decision="allowed", resource_type="energy_settings", resource_id="logo", request_id=_rid(request), details={"removed": True})
    return Response(status_code=204)


@router.get("/energy/billing-settings/logo")
def get_logo(request: Request, principal: Principal = Depends(_logo), conn: sqlite3.Connection = Depends(get_read_conn)) -> Response:
    s = eb.read_settings(conn)
    data = eb.logo_bytes(conn, settings_of(request).data_dir, (s.get("logo") or {}).get("sha256"))
    if data is None:
        raise ApiError(404, "not_found", "אין לוגו.")
    return Response(content=data, media_type="image/png", headers={"Cache-Control": "private, max-age=300"})


# ====================================================================== bills

@router.get("/energy/bills", **wire(W.EnergyBillsPage))
def list_bills(principal: Principal = Depends(_issuing), conn: sqlite3.Connection = Depends(get_read_conn), account_id: str | None = Query(None, max_length=64),
               customer_id: str | None = Query(None, max_length=64), state: Literal["draft", "issued", "sent", "paid", "void"] | None = None,
               from_: dt.date | None = Query(None, alias="from"), to: dt.date | None = None, q: str | None = Query(None, max_length=80),
               month: str | None = Query(None, pattern=r"^\d{4}-(0[1-9]|1[0-2])$"), limit: int = Query(200, ge=1, le=500), offset: int = Query(0, ge=0),
               after: str | None = Query(None, max_length=160, pattern=customer_span.AFTER_BILL)) -> dict[str, Any]:
    mine = Span(conn, principal).accounts("energy", BILLS)
    rows, more, total, counts, months = store.bills_page(conn, account_id=account_id, customer_id=customer_id, state=state, from_=from_, to=to, q=q, limit=limit, offset=offset, only=mine,
                                                month=month, after=after)
    fixed = bl.after_payment(eb.KIND, conn, rows)
    return {"items": [eb.bill_summary(conn, r, fixed=fixed) for r in rows], "total": total, "next": more, "counts": counts, "months": months, "revision": enotify.state(conn, mine)["revision"]}


@router.get("/energy/bills/not-made", **wire(W.BillsNotMade))
def bills_not_made(request: Request, principal: Principal = Depends(_issuing), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The groups of meters whose automatic bill was not made, and why, and those with days that no bill will have. Declared before /energy/bills/{bid}."""
    only = Span(conn, principal).accounts("energy", BILLS)
    return {"items": not_made.of(eb.KIND, conn, only), "unbilled": not_made.unbilled(eb.KIND, conn, get_provider(conn, settings_of(request)), eb.now_utc(), only)}


def _etag_matches(header: str | None, etag: str) -> bool:
    if not header:
        return False
    return any(t.strip() == "*" or t.strip().removeprefix("W/") == etag for t in header.split(","))


@router.get("/energy/bills/state", **wire(W.EnergyBillsState))
def bills_state(request: Request, principal: Principal = Depends(_issuing), conn: sqlite3.Connection = Depends(get_read_conn)) -> Response:
    """ELECBILL77: the bills screen's live state for cheap polling - counts by state, the automatic generation's runs and a `revision` that moves
    when any bill is created, edited, issued, paid, voided, deleted or gets its stored PDF. It is also the ETag (`"<revision>"`): a poll that sends
    it back in If-None-Match gets an empty 304 and nothing else is read. Money-free; energy.bills like the rest of the bills. Declared before
    /energy/bills/{bid}."""
    body = enotify.state(conn, Span(conn, principal).accounts("energy", BILLS))
    etag = f'"{body["revision"]}"'
    headers = {"ETag": etag, "Cache-Control": "private, no-cache"}
    if _etag_matches(request.headers.get("if-none-match"), etag):
        return Response(status_code=304, headers=headers)
    return JSONResponse(body, headers=headers)


@router.post("/energy/accounts/{aid}/bills", status_code=201, **wire(W.EnergyBill))
def create_bill(aid: str, request: Request, principal: Principal = Depends(_issuing), raw: bytes = Depends(_raw_body), rconn: sqlite3.Connection = Depends(get_read_conn)) -> JSONResponse:
    body = _parse(request, raw, BillCreate)
    existing = eb.by_create_request(rconn, body.client_request_id)
    if existing is not None:
        return _same_request(rconn, existing, aid, principal)
    acc = eb.get_account(rconn, aid)
    p = eb.resolve_period(acc, {"from": body.period.from_, "to": body.period.to} if body.period else None, eb.now_utc())
    hit = eb._overlapping(rconn, aid, p)
    if hit is not None:
        raise eb._overlap_error(hit)
    comp = eb.compute(rconn, get_provider(rconn, settings_of(request)), acc, p)
    with _db(request).connection(label="energy.bill.create") as w:
        again = eb.by_create_request(w, body.client_request_id)
        if again is not None:
            return _same_request(w, again, aid, principal)
        cur = eb.get_account(w, aid)
        if cur["revision"] != acc["revision"]:
            raise ApiError(409, "revision_conflict", "קבוצת המונים השתנתה בזמן החישוב. יש לנסות שוב.", details={"current_revision": cur["revision"]})
        bid = eb.insert_draft(w, cur, p, comp, actor=principal, origin="manual", request_id=_rid(request), client_request_id=body.client_request_id)
        return JSONResponse(status_code=201, content=_bill(w, principal, eb.get_bill(w, bid)))


def _same_request(conn: sqlite3.Connection, row: sqlite3.Row, aid: str, principal: Principal) -> JSONResponse:
    if row["account_id"] != aid:
        raise ApiError(409, "request_reused", "מזהה הבקשה כבר שימש לקבוצת מונים אחרת.")
    return JSONResponse(status_code=200, content=_bill(conn, principal, row))


@router.get("/energy/bills/{bid}", **wire(W.EnergyBill))
def get_bill(bid: str, principal: Principal = Depends(_issuing), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    return _bill(conn, principal, eb.get_bill(conn, bid))


def _named(conn: sqlite3.Connection, principal: Principal) -> frozenset[str] | None:
    """The accounts whose bills this caller reads (services/before_issue.py); None: every one."""
    return Span(conn, principal).accounts("energy", BILLS)


@router.get("/energy/bills/{bid}/events", **wire(W.EnergyBillEvents))
def bill_events(bid: str, principal: Principal = Depends(_issuing), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    eb.get_bill(conn, bid)
    named = _named(conn, principal)
    return {"items": [{"at": r["at"], "action": r["action"], "actor": {"kind": r["actor_kind"], "display_name": r["actor_name"]},
                       "details": before_issue.as_read(eb.KIND, conn, r["action"], json.loads(r["details_json"]) if r["details_json"] else None, named)} for r in store.bill_events(conn, bid)]}


def _replaces(conn: sqlite3.Connection, bill: sqlite3.Row) -> sqlite3.Row | None:
    return eb.get_bill(conn, bill["replaces_bill_id"]) if bill["replaces_bill_id"] else None


@router.post("/energy/bills/{bid}/recalculate", **wire(W.EnergyBill))
def recalculate(bid: str, request: Request, principal: Principal = Depends(_issuing), raw: bytes = Depends(_raw_body), rconn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    body = _parse(request, raw, RowVersionIn)
    bill = eb.get_bill(rconn, bid)
    if bill["state"] != "draft":
        raise ApiError(409, "bill_not_draft", "החשבון אינו טיוטה.", details={"state": bill["state"]})
    rights.on_draft(rconn, principal, BILLS, bill)
    acc = bl.owned(eb.get_account_any(rconn, bill["account_id"]), bill)
    p = per.Period(eb._date(bill["period_start"]), eb._date(bill["period_end"]))
    with limits.recompute(request.app, _user_key(principal), bid):  # ELECBILL77: per user + installation window, and one computation per bill at a time
        comp = eb.compute(rconn, get_provider(rconn, settings_of(request)), acc, p, origin=bill["origin"], replaces=_replaces(rconn, bill), bill_id=bid)
        with _db(request).connection(label="energy.bill.recalculate") as w:
            eb.store_recalculated(w, bill, comp, principal, _rid(request), body.row_version)
            return _bill(w, principal, eb.get_bill(w, bid))


@router.delete("/energy/bills/{bid}", status_code=204)
def delete_bill(bid: str, request: Request, row_version: int = Query(...), principal: Principal = Depends(_issuing), conn: sqlite3.Connection = Depends(get_conn)) -> Response:
    rights.on_draft(conn, principal, BILLS, eb.get_bill(conn, bid))
    eb.delete_draft(conn, bid, row_version, principal, _rid(request))
    return Response(status_code=204)


def _correction(conn: sqlite3.Connection, provider: Any) -> bill_neighbours.Compute:
    """What the correction of an issued bill comes to. Writes nothing."""
    def compute(row: sqlite3.Row, off: list[bill_removed.Removal]) -> eb.Computed:
        return eb.compute(conn, provider, bl.owned(eb.get_account_any(conn, row["account_id"]), row), per.Period(eb._date(row["period_start"]), eb._date(row["period_end"])), replaces=row, removals=off)
    return compute


@router.get("/energy/bills/{bid}/before-issue", **wire(W.EnergyBeforeIssue))
def bill_before_issue(bid: str, request: Request, principal: Principal = Depends(_issuing), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """What the issue dialog says: days of this draft that another issued bill already charges, unusual readings of its meters, and an issued bill with
    another decision about the same jump. An issued bill says only the last one."""
    provider = get_provider(conn, settings_of(request))
    return before_issue.preview(eb.KIND, conn, eb.get_bill(conn, bid), provider, _correction(conn, provider), rights.itself(conn, principal, BILLS),
                                named=_named(conn, principal)).api()


def _jump(request: Request, conn: sqlite3.Connection, principal: Principal, bid: str, body: JumpIn, preview: bool = False) -> tuple[sqlite3.Row, bill_removed.Change]:
    bill = eb.get_bill(conn, bid)
    if bill["state"] != "draft":
        raise ApiError(409, "bill_not_draft", "החשבון אינו טיוטה.", details={"state": bill["state"]})
    rights.on_draft(conn, principal, BILLS, bill)
    bl.check_version(bill, body.row_version)
    acc, provider = bl.owned(eb.get_account_any(conn, bill["account_id"]), bill), get_provider(conn, settings_of(request))
    p = per.Period(eb._date(bill["period_start"]), eb._date(bill["period_end"]))
    return bill, bill_removed.change(eb.KIND, conn, bill, provider, body.meter_id, body.at, body.amount, None if preview else body.reason, lambda off: eb.compute(
        conn, provider, acc, p, origin=bill["origin"], replaces=_replaces(conn, bill), bill_id=bid, removals=off))


@router.post("/energy/bills/{bid}/jumps", **wire(W.EnergyBill))
def change_jump(bid: str, request: Request, principal: Principal = Depends(_issuing), raw: bytes = Depends(_raw_body), rconn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """Takes a false jump of a meter off a draft, or puts it back; with a reason, and only for whoever issues bills. The reading itself stays."""
    body = _parse(request, raw, JumpIn)
    with limits.recompute(request.app, _user_key(principal), bid):
        bill, change = _jump(request, rconn, principal, bid, body)
        with _db(request).connection(label="energy.bill.jump") as w:
            bill_removed.store(eb.KIND, w, bill, change, principal, _rid(request), body.row_version)
            return _bill(w, principal, eb.get_bill(w, bid))


@router.post("/energy/bills/{bid}/jumps/preview", **wire(W.EnergyJumpPreview))
def preview_jump(bid: str, request: Request, principal: Principal = Depends(_issuing), raw: bytes = Depends(_raw_body), rconn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """What the bill would come to after it. Writes nothing."""
    body = _parse(request, raw, JumpIn)
    with limits.recompute(request.app, _user_key(principal), bid):
        comp = _jump(request, rconn, principal, bid, body, preview=True)[1].comp
        return {"amount": comp.kwh, "total": comp.total}


@router.post("/energy/bills/{bid}/issue", **wire(W.EnergyBill))
def issue(bid: str, request: Request, principal: Principal = Depends(_issuing), raw: bytes = Depends(_raw_body), rconn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    body = _parse(request, raw, IssueIn)
    bill = eb.get_bill(rconn, bid)
    if bill["state"] != "draft":
        if bill["issue_request_id"] and bill["issue_request_id"] == body.client_request_id:
            return _bill(rconn, principal, bill)  # a double click: the same issued bill
        raise ApiError(409, "bill_not_draft", "החשבון כבר הונפק.", details={"state": bill["state"], "number": bill["number"]})
    rights.on_draft(rconn, principal, BILLS, bill)
    if bill["row_version"] != body.row_version:
        raise ApiError(409, "revision_conflict", "החשבון שונה בינתיים. יש לרענן ולנסות שוב.", details={"current_revision": bill["row_version"]})
    acc = bl.owned(eb.get_account_any(rconn, bill["account_id"]), bill)
    p = per.Period(eb._date(bill["period_start"]), eb._date(bill["period_end"]))
    today, provider = _today(acc["timezone"]), get_provider(rconn, settings_of(request))
    earliest = bl.first_issue_day(eb.KIND, rconn, provider, acc, json.loads(bill["snapshot_json"]), p, eb.now_utc())
    issue_date = body.issue_date or today
    if issue_date > today or issue_date < earliest:
        raise ApiError(422, "validation", "תאריך ההנפקה חייב להיות אחרי סוף התקופה ולא בעתיד.", details={"fields": ["issue_date"]})
    comp = eb.compute(rconn, provider, acc, p, origin=bill["origin"], replaces=_replaces(rconn, bill), bill_id=bid)
    named = _named(rconn, principal)
    hours = bill_unbilled.read(eb.KIND, rconn, provider, bill, comp.snapshot, named=named, compute=_correction(rconn, provider))
    stale = bl.to_look_at_again(eb.KIND, bill, comp)
    with _db(request).connection(label="energy.bill.issue") as w:
        cur = eb.get_bill(w, bid)
        if cur["state"] != "draft":
            if cur["issue_request_id"] and cur["issue_request_id"] == body.client_request_id:
                return _bill(w, principal, cur)
            raise ApiError(409, "bill_not_draft", "החשבון כבר הונפק.", details={"state": cur["state"], "number": cur["number"]})
        if cur["row_version"] != body.row_version:
            raise ApiError(409, "revision_conflict", "החשבון שונה בינתיים. יש לרענן ולנסות שוב.", details={"current_revision": cur["row_version"]})
        if bill_credit.refresh(eb.KIND, w, cur, comp.snapshot) or stale:
            # the numbers moved since the draft was shown (a late reading): store the fresh draft and ask to review it
            eb.store_recalculated(w, cur, comp, principal, _rid(request), body.row_version)
            fresh = eb.get_bill(w, bid)
            raise ApiError(409, "draft_stale", "הנתונים התעדכנו מאז שהטיוטה הוצגה. יש לעיין בטיוטה המעודכנת ולהנפיק שוב.",
                           details={"old_total": bill["total"], "new_total": comp.total, "old_kwh": bill["kwh"], "new_kwh": comp.kwh, "row_version": fresh["row_version"]})
        eb.seal(w, cur, comp, actor=principal, issue_date=issue_date, request_id=_rid(request), client_request_id=body.client_request_id,
                found=before_issue.look(eb.KIND, w, cur, comp.snapshot, comp.readings, hours, named), seen=body.seen, reason=body.reason)
        return _bill(w, principal, eb.get_bill(w, bid))


@router.post("/energy/bills/{bid}/sent", **wire(W.EnergyBill))
def mark_sent(bid: str, request: Request, principal: Principal = Depends(_issuing), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    body = _parse(request, raw, SentIn)
    bill = eb.get_bill(conn, bid)
    at = bl.mark_day(bill, body.at, _today(eb.get_account_any(conn, bill["account_id"])["timezone"]), body.before_issue)
    eb.mark_sent(conn, bid, at, body.how, body.note, principal, _rid(request), body.row_version)
    return _bill(conn, principal, eb.get_bill(conn, bid))


@router.post("/energy/bills/{bid}/paid", **wire(W.EnergyBill))
def mark_paid(bid: str, request: Request, principal: Principal = Depends(_bills), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    body = _parse(request, raw, PaidIn)
    bill = eb.get_bill(conn, bid)
    at = bl.mark_day(bill, body.at, _today(eb.get_account_any(conn, bill["account_id"])["timezone"]), body.before_issue)
    eb.mark_paid(conn, bid, at, body.reference, principal, _rid(request), body.row_version, body.amount, body.client_request_id)
    return _bill(conn, principal, eb.get_bill(conn, bid))


@router.post("/energy/bills/{bid}/paid/cancel", **wire(W.EnergyBill))
def cancel_paid(bid: str, request: Request, background: BackgroundTasks, principal: Principal = Depends(_bills), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Take back a mark that has no sum."""
    body = _parse(request, raw, CancelPaymentIn)
    bill_payments.cancel_mark(eb.KIND, conn, bid, body.reason, principal, _rid(request), body.row_version)
    if body.tell:
        background.add_task(bill_message.dispatch, request.app.state.db, bill_message.payment_cancelled(eb.KIND, conn, bid, principal, _rid(request)))
    return _bill(conn, principal, eb.get_bill(conn, bid))


@router.post("/energy/bills/{bid}/payments/{pid}/cancel", **wire(W.EnergyBill))
def cancel_payment(bid: str, pid: str, request: Request, background: BackgroundTasks, principal: Principal = Depends(_bills), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    body = _parse(request, raw, CancelPaymentIn)
    bill_payments.cancel(eb.KIND, conn, bid, pid, body.reason, principal, _rid(request), body.row_version)
    if body.tell and bill_message.is_told(conn, pid):
        background.add_task(bill_message.dispatch, request.app.state.db, bill_message.payment_cancelled(eb.KIND, conn, bid, principal, _rid(request)))
    return _bill(conn, principal, eb.get_bill(conn, bid))


@router.post("/energy/bills/{bid}/void", **wire(W.EnergyBill))
def void(bid: str, request: Request, principal: Principal = Depends(_bills), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    body = _parse(request, raw, VoidIn)
    eb.void_bill(conn, bid, body.reason, principal, _rid(request), body.row_version)
    return _bill(conn, principal, eb.get_bill(conn, bid))


@router.post("/energy/bills/{bid}/correct", status_code=201, **wire(W.EnergyBill))
def correct(bid: str, request: Request, principal: Principal = Depends(_bills), raw: bytes = Depends(_raw_body), rconn: sqlite3.Connection = Depends(get_read_conn)) -> JSONResponse:
    body = _parse(request, raw, CorrectIn)
    existing = eb.by_create_request(rconn, body.client_request_id)
    if existing is not None and existing["replaces_bill_id"] == bid:
        return JSONResponse(status_code=200, content=_bill(rconn, principal, existing))
    orig = eb.get_bill(rconn, bid)
    eb.check_correctable(rconn, orig)
    acc = bl.owned(eb.get_account_any(rconn, orig["account_id"]), orig)
    p = per.Period(eb._date(orig["period_start"]), eb._date(orig["period_end"]))
    comp = eb.compute(rconn, get_provider(rconn, settings_of(request)), acc, p, origin="manual", replaces=orig)
    with _db(request).connection(label="energy.bill.correct") as w:
        again = eb.by_create_request(w, body.client_request_id)
        if again is not None and again["replaces_bill_id"] == bid:
            return JSONResponse(status_code=200, content=_bill(w, principal, again))
        cur = eb.get_bill(w, bid)
        eb.check_correctable(w, cur)
        nid = eb.insert_draft(w, acc, p, comp, actor=principal, origin="manual", request_id=_rid(request), client_request_id=body.client_request_id, replaces=cur)
        return JSONResponse(status_code=201, content=_bill(w, principal, eb.get_bill(w, nid)))


PDF_ERROR_HE = {
    "pdf_render_failed": "הפקת ה-PDF נכשלה. אפשר לנסות שוב.",
    "pdf_timeout": "הפקת ה-PDF ארכה זמן רב מדי. אפשר לנסות שוב.",
    "pdf_page_limit": "החשבון ארוך מדי לקובץ PDF (יותר מ-40 עמודים).",
    "pdf_too_large": "קובץ ה-PDF גדול מדי.",
    "pdf_no_lines": "אין שורות בחשבון הזה (המונים לא דיווחו בתקופה); אי אפשר להפיק PDF.",
    "pdf_invalid_snapshot": "אי אפשר להפיק PDF: נתוני החשבון אינם שלמים. יש לחשב את החשבון מחדש או לפנות לתמיכה.",
}


def pdf_refusal(exc: pdfseam.PdfFailed) -> ApiError:
    """Why the file of a bill could not be drawn (electricity and water)."""
    msg = PDF_ERROR_HE.get(exc.code, PDF_ERROR_HE["pdf_render_failed"])
    if exc.code == "pdf_invalid_snapshot" and exc.field:
        msg = msg[:-1] + f" (שדה: {exc.field})."
    return ApiError(exc.status, exc.code, msg, retryable=exc.retryable, details={"field": exc.field} if exc.field else None)


BillLang = Literal["he", "en"]  # BILL-PDF-ENGLISH-2810: the file of a bill is the bill ("he"), or its translation ("en")


def pdf_answer(content: bytes, bill: sqlite3.Row, lang: BillLang) -> Response:
    name = (bill["number"] or f"draft-{bill['id']}").replace("/", "_") + ("-en" if lang == "en" else "")
    return Response(content=content, media_type="application/pdf", headers={"Content-Disposition": f'attachment; filename="{name}.pdf"', "Cache-Control": "private, no-store"})


def _pdf_failed(request: Request, bid: str, code: str) -> None:
    """Owner round 6: a PDF failure is visible on the bill (Bill.pdf.state = failed) - recorded as a bill event."""
    try:
        with _db(request).write_aside(label="energy.bill.pdf.failed") as w:
            eb.pdf_event(w, bid, "pdf_failed", None, {"code": code, "engine": eb.pdf_engine_name()})
    except Exception:  # noqa: BLE001 - the failure answer itself must never be lost over the bookkeeping
        pass


@router.get("/energy/bills/{bid}/pdf")
def bill_pdf(bid: str, request: Request, copy: bool = False, lang: BillLang = "he", principal: Principal = Depends(_issuing), conn: sqlite3.Connection = Depends(get_read_conn)) -> Response:
    """The file of the bill. `lang=en`: its English translation, for whoever may have the bill itself. The translation is drawn at every request, it is
    never kept, and one that fails says nothing about the bill's own file."""
    bill = eb.get_bill(conn, bid)
    from ..services import home_interface as hi

    hi.home_bill_file_check(conn, principal, bill)  # HOME-V3-FOLLOWUP-A-2431: a home-only person gets an issued bill only
    data_dir = settings_of(request).data_dir
    snap = json.loads(bill["snapshot_json"])
    watermark = "draft" if bill["state"] == "draft" else ("void" if bill["state"] == "void" else ("copy" if copy else None))
    the_bill = lang == "he"
    content = eb.stored_pdf(data_dir, bill) if watermark is None and the_bill else None
    if content is None:
        limits.take_pdf(request.app, _user_key(principal))  # ELECBILL77: only a render is counted, never a stored file
        logo = eb.logo_bytes(conn, data_dir, ((snap.get("business") or {}).get("logo") or {}).get("sha256"))
        try:
            content = pdfseam.render(snap, logo=logo, watermark=watermark, lang=lang)
        except pdfseam.PdfUnavailable:
            if the_bill:
                _pdf_failed(request, bid, "pdf_unavailable")
            raise ApiError(503, "pdf_unavailable", "הפקת PDF אינה זמינה בגרסה זו.") from None
        except pdfseam.PdfFailed as exc:
            if the_bill:
                _pdf_failed(request, bid, exc.code)
            raise pdf_refusal(exc) from None
        rel = eb.pdf_rel_path(bill) if the_bill and watermark is None and bill["state"] in eb.ISSUED_STATES and not bill["pdf_path"] else None
        # CR-PATH-CONFINE-2438 (05:P3-06): the bill id names the file - an id that would leave energy/bills/ stores nothing
        path = safe_paths.column_file(data_dir, "energy_bills", "pdf_path", {"pdf_path": rel}) if rel else None
        if rel and path is not None:
            path.parent.mkdir(parents=True, exist_ok=True)
            tmp = path.with_suffix(".tmp")
            tmp.write_bytes(content)
            try:
                tmp.chmod(0o600)
            except OSError:
                pass
            tmp.replace(path)
            with _db(request).write_aside(label="energy.bill.pdf.store") as w:
                if store.mark_pdf_stored(w, bid, rel, hashlib.sha256(content).hexdigest()):
                    eb.pdf_event(w, bid, "pdf", None, {"engine": eb.pdf_engine_name()})
    audit(conn, actor=principal, action="energy.bill.pdf", decision="allowed", resource_type="energy_bill", resource_id=bid, request_id=_rid(request), details={"watermark": watermark, **({} if the_bill else {"lang": lang})})
    return pdf_answer(content, bill, lang)


@router.get("/energy/auto-runs", **wire(W.EnergyAutoRuns))
def auto_runs(principal: Principal = Depends(_bills), conn: sqlite3.Connection = Depends(get_read_conn), account_id: str | None = Query(None, max_length=64),
              limit: int = Query(100, ge=1, le=500)) -> dict[str, Any]:
    rows = store.auto_runs(conn, account_id, limit)
    return {"items": [{"account_id": r["account_id"], "period": {"from": r["period_start"], "to": (eb._date(r["period_end"]) - dt.timedelta(days=1)).isoformat()},
                       "status": r["status"], "bill_id": r["bill_id"], "error_code": r["error_code"], "attempts": r["attempts"], "updated_at": r["updated_at"]} for r in rows]}
