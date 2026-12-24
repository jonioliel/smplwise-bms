"""TENANTS-PRIVACY-2690: the management's privacy routes of Tenant Relations (design docs/changes/CR-TENANTS-2690.md sections 5.7-5.9 and
13 "Privacy"; docs/security/TENANTS_RESIDENT_GATE.md sections 10, 11 and T19). Logic: services/tenants/privacy.py; the allow-list and
the copy: services/tenants/gate_privacy_data.py; the retention pass: services/tenants/retention.py.

* GET  /tenants/privacy/requests                   the requests of the cards in the buildings the caller manages (`tenants.manage`)
* POST /tenants/privacy/requests                   record a resident's request on their behalf {card_id, kind, attested: true, channel}
                                                    (`tenants.manage` on the card's building; TENANTS-PRIVACY-ON-BEHALF). Also for a former
                                                    resident - a removed card, or one of a deleted place - without the wait and the
                                                    notice; after the purge an erasure only (TENANTS-FORMER-RESIDENT-REQUESTS-2730);
                                                    one that left within the wait keeps both (TENANTS-PRIVACY-DEPARTED-FOLLOWUPS-2730)
* POST /tenants/privacy/requests/{id}/fulfil       a copy becomes ready for the resident's app; an erasure is carried out ({confirm: ERASE},
                                                    the step-up hook). A request recorded in the management: another manager than the one
                                                    who recorded it (409 `tenants_privacy_second_manager`)
* POST /tenants/privacy/requests/{id}/decline      decline with a closed reason
* POST /tenants/privacy/requests/{id}/copy         hand the ready copy over (an attachment; + `tenants.file.export`, the step-up hook,
                                                    logged and audited before it leaves; built on the read connection). The parts the
                                                    caller may not see on the card's building are left out and named in the file
                                                    (`omitted`); a full number in the file also writes a `reveal.phone` row
* GET  /tenants/privacy/retention                  the retention values, what is due now in the caller's buildings, the opt-out counts
* POST /tenants/cards/{card_id}/same-person        TENANTS-PRIVACY-PHONE-SWAP-2730: inside the watch week after the management wrote a new
                                                    number on the card, another manager than the one who wrote it confirms it is the same
                                                    person {revision} (`tenants.manage` on the card's building) - the new number's phone
                                                    sees the card's earlier inquiries again; the requests keep their wait

There is no "erase now" route: an erasure is always a request (the resident's in the app, or one the management recorded and another
manager carries out). Every route decides by the card's building NOW (a card that moved goes with its request). The module's uniform
404 while it is off comes first (ModuleFirstRoute: before the body is read). A request of a building the caller does not manage answers
404, never "forbidden"; a caller who manages no building gets the audited 403."""
from __future__ import annotations

import sqlite3
from typing import Any

from fastapi import APIRouter, Depends, Query, Request
from fastapi.responses import Response
from pydantic import BaseModel, ConfigDict, StrictBool, StrictInt, StrictStr

from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn
from ..errors import ApiError, field_error
from ..rbac import INSTALLATION, Principal, require
from ..services import customers, step_up
from ..services.tenants import activity, new_number, retention, store
from ..services.tenants import gate_privacy_data as pd
from ..services.tenants import privacy as P
from ..services.tenants import settings_doc as sd
from ..services.tenants.access import Viewer
from ..services.tenants.inquiries import INBOX, INBOX_COMMITTEE
from ..services.tenants.model import MANAGE, FieldInvalid
from ..wire import tenants_privacy as W
from ..wire import wire
from ._common import rid as _rid
from .tenants import ModuleFirstRoute, _nf, _readable_card
from .tenants import _refusal as _card_refusal
from .tenants_file import take_window

router = APIRouter(route_class=ModuleFirstRoute)

EXPORT = "tenants.file.export"
RECEIPTS = "tenants.receipts"
COPY_HEADERS = {"Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
                "Content-Disposition": 'attachment; filename="resident-data.json"'}
_CODES = {"tenants_privacy_moved": "moved", "tenants_privacy_not_open": "not_open", "tenants_privacy_not_ready": "not_ready",
          "tenants_privacy_card_purged": "card_purged", "tenants_privacy_files": "files", "tenants_privacy_second_manager": "second_manager",
          "tenants_privacy_no_actor": "no_actor", "tenants_privacy_on_hold": "on_hold",
          "tenants_privacy_behalf_limit": "behalf_limit", "tenants_privacy_resident_cancelled": "resident_cancelled",
          "tenants_same_person_changer": "same_person_changer", "tenants_same_person_none": "same_person_none",
          "tenants_same_person_not_confirmed": "same_person_not_confirmed", "tenants_same_person_bills_office": "same_person_bills_office"}
# TENANTS-PRIVACY-PHONE-SWAP-2730: a refusal because of the watch week after a number change (`why: number_changed`) says so
_NUMBER_TEXTS = {"second_manager": "number_changer", "on_hold": "number_hold"}
_FIELD_TEXTS = {"confirm": "confirm", "revision": "moved", "attested": "attested", "channel": "channel"}


def _refusal(e: P.PrivacyError) -> ApiError:
    if e.status == 404:
        return _nf()
    name = _CODES.get(e.code, "not_open")
    if e.details.get("why") == "number_changed":
        name = _NUMBER_TEXTS.get(name, name)
    return ApiError(e.status, e.code, P.text(name), details=e.details or None)


def _invalid(e: FieldInvalid) -> ApiError:
    message = P.text(_FIELD_TEXTS.get(e.field, "not_open"))
    return field_error(message, [e.field], problems=[{"field": e.field, "code": e.code}])


def _actor(request: Request, principal: Principal) -> activity.Actor:
    return activity.user(principal, _rid(request))


def _managed(v: Viewer, conn: sqlite3.Connection, principal: Principal) -> set[str] | None:
    """The buildings the caller manages (None = the whole installation: also the cards of a deleted floor or building); none = the
    audited 403 (a caller with nothing to manage)."""
    if v.holds_installation(MANAGE):
        return None
    ids = {b["id"] for b in v.buildings_with(MANAGE)}
    if not ids:
        require(conn, principal, MANAGE, INSTALLATION)
    return ids


def _request_of(v: Viewer, request_id: str) -> tuple[dict[str, Any], str]:
    """The request and the building that decides it: the card's building now (review P6); 404 outside the caller's buildings."""
    r = P.get_request(v.conn, request_id)
    building = (r or {}).get("card_building_id") or (r or {}).get("building_id") or ""
    if r is None or not v.holds(MANAGE, building):
        raise _nf()
    return r, building


def _withheld(v: Viewer, building: str) -> set[str]:
    """The parts of a copy the caller may not see on the building (review P1): each part needs the permission that shows it elsewhere."""
    out: set[str] = set()
    if not v.sees_phones(building):
        out.add("phone")
    if not v.holds(INBOX, building):
        out.add("inquiries_management")
    if not v.holds(INBOX_COMMITTEE, building):
        out.add("inquiries_committee")
    if not v.sees_payments(building):
        out.add("payments")
    if not v.holds(RECEIPTS, building):
        out.add("messages")
    return out


# ---------------------------------------------------------------- the requests

@router.get("/tenants/privacy/requests", **wire(W.TenantPrivacyRequests))
def list_requests(state: str | None = Query(None, pattern="^(open|ready|done|declined|withdrawn)$"),
                  principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The privacy requests (a copy, an erasure) of the residents of the buildings the caller manages; `open` = open or ready."""
    v = Viewer(conn, principal)
    return {"requests": P.list_requests(conn, _managed(v, conn, principal), state=state, me=principal.user_id)}


class RequestIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    card_id: StrictStr
    kind: StrictStr
    attested: StrictBool  # TENANTS-PRIVACY-ON-BEHALF (review M2): the manager's word that the resident asked - must be true
    channel: StrictStr  # how the request reached the management: in_person / phone / written (gate_privacy_data.CHANNELS)


def _card_for_record(v: Viewer, card_id: str) -> tuple[dict[str, Any], bool]:
    """The card a request is recorded for, and whether it is a former resident's: a live card the caller reads (a viewer then meets the
    audited 403), or - TENANTS-FORMER-RESIDENT-REQUESTS-2730 - a former resident's card (removed, purged, or of a deleted apartment,
    floor or building) of a building the caller manages: former residents are the management's, so anyone else gets the uniform 404,
    the same as a card that does not exist."""
    try:
        return _readable_card(v, card_id), False
    except ApiError:
        pass
    c = P.former_card(v.conn, card_id)
    if c is None or not v.holds(MANAGE, c["building_id"]):
        raise _nf()
    return c, True


@router.post("/tenants/privacy/requests", status_code=200, **wire(W.TenantPrivacyRecorded))
def record_request(request: Request, body: RequestIn, principal: Principal = Depends(current_principal_ro)) -> dict[str, Any]:
    """Record a request a resident made to the management (in person, by phone, in writing) on the resident's behalf
    (TENANTS-PRIVACY-ON-BEHALF: the manager's word `attested: true` and the `channel` are required; logged and audited with who, for
    whom, when and the word; the resident's page says it was recorded on their behalf); one open request per kind and card -
    `existing` says the answer is the open one. The owner's M1 decision: a new erasure waits (`hold_until`), and the resident's notice
    leaves AFTER this transaction committed (the request exists before anything is sent). TENANTS-FORMER-RESIDENT-REQUESTS-2730: also
    for a former resident, without the wait and the notice; after the purge only an erasure of what is left.
    TENANTS-PRIVACY-DEPARTED-FOLLOWUPS-2730: a card that left within the wait keeps both (privacy.record)."""
    db = request.app.state.db
    with db.connection(label="tenants.privacy.record") as conn:
        v = Viewer(conn, principal)
        c, former = _card_for_record(v, body.card_id)
        require(conn, principal, MANAGE, ("building", c["building_id"]))  # the audited 403 (an ApiError commits its audit row)
        try:
            one, existing, job = P.record(conn, c, body.kind, _actor(request, principal), attested=body.attested, channel=body.channel,
                                          former=former)
        except FieldInvalid as e:
            raise _invalid(e) from None
        except P.PrivacyError as e:
            raise _refusal(e) from None
    P.dispatch_notice(db, job)
    return {"request": one, "existing": existing}


class FulfilIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    revision: StrictInt
    confirm: StrictStr | None = None


@router.post("/tenants/privacy/requests/{request_id}/fulfil", **wire(W.TenantPrivacyFulfilled))
def fulfil(request: Request, request_id: str, body: FulfilIn, principal: Principal = Depends(current_principal),
           conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Carry a request out: a copy becomes ready for the resident's app; an erasure (with `confirm` ERASE) purges the person. A request
    recorded in the management is carried out by another manager than the one who recorded it."""
    v = Viewer(conn, principal)
    r, building = _request_of(v, request_id)
    require(conn, principal, MANAGE, ("building", building))
    if r["kind"] == "erase":
        step_up.guard(conn, request, principal, MANAGE)
    try:
        done = P.fulfil(conn, request.app.state.settings.data_dir, r, body.revision, _actor(request, principal), confirm=body.confirm)
        return {"request": done, **({"left_over": customers.asked_after(customers.Reach(conn, principal), r["card_id"])} if r["kind"] == "erase" else {})}
    except P.PrivacyError as e:
        raise _refusal(e) from None
    except FieldInvalid as e:
        raise _invalid(e) from None


class DeclineIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    revision: StrictInt
    reason: StrictStr


@router.post("/tenants/privacy/requests/{request_id}/decline", **wire(W.TenantPrivacyRequestOne))
def decline(request: Request, request_id: str, body: DeclineIn, principal: Principal = Depends(current_principal),
            conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Close an open request without carrying it out, with one of the fixed reasons (the resident's app shows it)."""
    v = Viewer(conn, principal)
    r, building = _request_of(v, request_id)
    require(conn, principal, MANAGE, ("building", building))
    try:
        return {"request": P.decline(conn, r, body.revision, body.reason, _actor(request, principal))}
    except P.PrivacyError as e:
        raise _refusal(e) from None
    except FieldInvalid as e:
        raise _invalid(e) from None


@router.post("/tenants/privacy/requests/{request_id}/copy")
def hand_over_copy(request: Request, request_id: str, principal: Principal = Depends(current_principal_ro),
                   conn: sqlite3.Connection = Depends(get_read_conn)) -> Response:
    """The ready copy of a request, handed over by the management (logged and audited, sensitive class, before it leaves). The parts the
    caller may not see on the card's building are left out and named in the file; a full number in it is logged as a number shown."""
    v = Viewer(conn, principal)
    r, building = _request_of(v, request_id)
    require(conn, principal, MANAGE, ("building", building))
    require(conn, principal, EXPORT, ("building", building))
    try:
        copy = P.copy_of_request(conn, r, withheld=_withheld(v, building))
    except P.PrivacyError as e:
        raise _refusal(e) from None
    except pd.ExportLeak:
        raise ApiError(500, "tenants_privacy_copy_failed", P.text("copy_failed")) from None
    body = pd.copy_bytes(copy)
    shown = any(c.get("phone") for c in copy["sections"].get("cards", []))
    step_up.guard(conn, request, principal, EXPORT)
    # RELEASE-2690-TRAIN (FILE's merge note M3, review N5): the management's copy shares the per-user window of exports, right before
    # its log rows - past the window a 429 with the wait, and nothing is logged or handed over
    take_window(request, v, building, "export")
    actor = _actor(request, principal)
    with request.app.state.db.write_aside(label="tenants.privacy.export") as w:
        activity.record(w, action="privacy.export", actor=actor, card_id=r["card_id"], building_id=building,
                        detail={"via": "management", "request": r["id"], "omitted": copy["omitted"],
                                # TENANTS-NUMBER-CHANGE-HISTORY-2730: only what came since the card's number change
                                **({"limited": True} if copy.get("limited_from") else {})})
        if shown:
            activity.record(w, action="reveal.phone", actor=actor, card_id=r["card_id"], building_id=building, detail={"via": "privacy_copy"})
    return Response(body, status_code=200, media_type="application/json", headers=COPY_HEADERS)


# ---------------------------------------------------------------- the watch week after a number change (TENANTS-PRIVACY-PHONE-SWAP-2730)

class SamePersonIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    revision: StrictInt


@router.post("/tenants/cards/{card_id}/same-person", **wire(W.TenantNumberWatchAnswer))
def same_person(request: Request, card_id: str, body: SamePersonIn, principal: Principal = Depends(current_principal),
                conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Inside the watch week after the management wrote a new number on the card, another manager than the one who wrote it (or the
    system administrator) confirms the new number is the same person: the new number's phone sees the card's earlier inquiries again.
    The privacy requests keep their wait. Logged and audited. RESIDENT-BILLS-PHONE-OK-2800: after it was taken back, only who keeps the bills."""
    v = Viewer(conn, principal)
    c = _readable_card(v, card_id)
    require(conn, principal, MANAGE, ("building", c["building_id"]))
    try:
        return P.confirm_same_person(conn, c, body.revision, _actor(request, principal), may_say=new_number.may_say_on_card(conn, c, principal))
    except P.PrivacyError as e:
        raise _refusal(e) from None
    except store.TenantsError as e:
        raise _card_refusal(e) from None


# ---------------------------------------------------------------- retention

@router.get("/tenants/privacy/retention", **wire(W.TenantRetention))
def retention_view(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The retention periods the hourly pass applies, how many rows are due now in the caller's buildings (counts only), and the
    opt-out word's counts since the server started (numbers only)."""
    v = Viewer(conn, principal)
    buildings = _managed(v, conn, principal)
    doc = sd.read(conn)
    keys = ("messages_months", "inquiries_months", "payments_months", "activity_months", "activity_sensitive_months", "link_sends_months",
            "former_resident_days")
    return {"values": {k: int(sd.effective(conn, f"retention.{k}", doc=doc)) for k in keys}, "due": retention.due(conn, buildings=buildings),
            "opt_out": P.opt_out_counts()}
