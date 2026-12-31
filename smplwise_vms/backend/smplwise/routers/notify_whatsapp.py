"""NOTIFWA: the WhatsApp notification channel's routes (docs/changes/NOTIFWA-WHATSAPP-CHANNEL.md, services/notify_whatsapp.py).

| Method | Path | Who | What |
|---|---|---|---|
| GET  | /notify/whatsapp       | notify.manage | the master switch, the per-user hourly cap, the de-duplication window, the mapped account (label with the last four digits, state), the users by name with whether their number is confirmed (never a digit of it), whether the caller has a number of their own for the test |
| PUT  | /notify/whatsapp       | notify.manage | change the switch / cap / window (revisioned; audited `notify.whatsapp.update` with the changed field names) |
| POST | /notify/whatsapp/test  | notify.manage | one fixed test text to the CALLER's own number only (no number is ever typed); 3 / hour per user + the account's 5 / hour; audited `notify.whatsapp.test` |
| GET  | /me/notify-whatsapp    | any signed-in user | the caller's own masked number (`····NN`), its source, the own opt-in and `number_changed` |
| PUT  | /me/notify-whatsapp    | any signed-in user | `{opted_in}`: the caller's own consent, bound to the HMAC of the number they confirm (review F1); audited `notify.whatsapp.optin` |

No route accepts a phone number and no answer carries one (masked to the last two digits, the caller's own only).
"""
from __future__ import annotations

import re
import sqlite3
from typing import Any

from fastapi import APIRouter, Body, Depends, Header, Request
from fastapi.responses import JSONResponse

from ..audit import audit
from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn
from ..errors import ApiError, field_error, named_field_error
from ..rbac import INSTALLATION, Principal, require
from ..services import notify_whatsapp as wa
from ..services.notify_visibility import MANAGE
from ._common import rid as _rid
from .notifications import _expected_revision

router = APIRouter()
_TOKEN = re.compile(r"[0-9a-f]{16}")


def _err(exc: wa.ConfigInvalid) -> ApiError:
    return named_field_error(exc.status, exc.code, exc.message, exc.details, retryable=exc.status == 429)  # ADR-019: + `fields`


@router.get("/notify/whatsapp")
def get_whatsapp(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    require(conn, principal, MANAGE, INSTALLATION)
    return wa.admin_view(conn, principal.user_id)


@router.put("/notify/whatsapp")
def put_whatsapp(request: Request, body: dict[str, Any] = Body(...), if_match: str | None = Header(None), principal: Principal = Depends(current_principal),
                 conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """`{enabled?, per_user_hour? (1-30), dedupe_min? (0-1440), revision | base_revision}`; a stale revision is 412 `settings_conflict`.
    WHATSAPP-WHO-GETS-2870: `{people: null | [user id], people_was}` = who receives here. With `people_was` it is put over what is stored now: the additions
    and the removals of two administrators both hold; 409 `changed_meanwhile` when they cannot."""
    require(conn, principal, MANAGE, INSTALLATION)
    before = wa.receives(conn) if "people" in body else set()
    try:
        _cfg, changed = wa.update_config(conn, body, _expected_revision(if_match, body.get("base_revision", body.get("revision"))))
    except wa.ConfigInvalid as exc:
        raise _err(exc) from None
    audit(conn, actor=principal, action="notify.whatsapp.update", decision="allowed", resource_type="installation", resource_id="notify.whatsapp", request_id=_rid(request),
          details={"changed": changed, **({"people": "all" if _cfg["people"] is None else "chosen", "added": len((now := wa.receives(conn)) - before), "removed": len(before - now)}
                                          if "people" in changed else {})})
    return wa.admin_view(conn, principal.user_id)


@router.post("/notify/whatsapp/test")
def test_whatsapp(request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> Any:
    """One test message to the caller's own resolved number. `{ok, outcome, code}`; 409 `no_address` / `no_consent` / `channel_unavailable`;
    429 `rate_limited` with Retry-After. Works while the master switch is off (it is how an administrator checks the account first)."""
    require(conn, principal, MANAGE, INSTALLATION)
    allowed, wait = wa.take_test_slot(principal.user_id)
    if not allowed:
        err = ApiError(429, "rate_limited", "יותר מדי הודעות בדיקה. נסו שוב מאוחר יותר.", retryable=True, details={"retry_after_s": wait})
        return JSONResponse(status_code=429, content=err.payload(_rid(request) or ""), headers={"Retry-After": str(wait)})
    db = request.app.state.db
    try:
        out = wa.send_test(conn, db, principal.user_id)
    except wa.ConfigInvalid as exc:
        audit(conn, actor=principal, action="notify.whatsapp.test", decision="denied", resource_type="installation", resource_id="notify.whatsapp", request_id=_rid(request),
              reason=exc.code)
        # an answer, not a raise: the request's transaction (and the refusal's audit row) is committed
        headers = {"Retry-After": str(int(exc.details.get("retry_after_s") or 60))} if exc.status == 429 else None
        return JSONResponse(status_code=exc.status, content=_err(exc).payload(_rid(request) or ""), headers=headers)
    audit(conn, actor=principal, action="notify.whatsapp.test", decision="allowed", resource_type="installation", resource_id="notify.whatsapp", request_id=_rid(request),
          details={"outcome": out["outcome"], "code": out["code"], "account": out["account"]})
    return {"ok": out["ok"], "outcome": out["outcome"], "code": out["code"]}


@router.get("/me/notify-whatsapp")
def my_whatsapp(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    return wa.my_view(conn, principal.user_id)


@router.put("/me/notify-whatsapp")
def set_my_whatsapp(request: Request, body: dict[str, Any] = Body(...), principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> Any:
    """The caller's OWN consent (review F1): `{opted_in: true}` confirms the number currently resolved for them (its HMAC is stored, so any
    later change of the number reads as declined until they confirm again); `{opted_in: false}` (or `{opted_out: true}`) withdraws it.
    Only ever for the caller - there is no user id in the request. 409 `no_address` when no number is resolved for the caller."""
    keys = set(body) if isinstance(body, dict) else set()
    # second re-review B-1: the token is exactly 16 lowercase hex characters (anything else - non-ASCII included - is 422, never a 500)
    if keys == {"opted_in", "confirm"} and body["opted_in"] is True and isinstance(body["confirm"], str) and _TOKEN.fullmatch(body["confirm"]):
        want = True
    elif (keys == {"opted_in"} and body["opted_in"] is False) or (keys == {"opted_out"} and body["opted_out"] is True):
        want = False  # withdrawing never needs a token
    else:
        raise field_error("אישור דורש opted_in: true עם confirm מהקריאה האחרונה; ביטול: opted_in: false.", ["confirm"], legacy={"field": "confirm"})
    digits = None
    if want:
        found = wa.raw_number(conn, principal.user_id)
        if found is None:
            raise ApiError(409, "no_address", "לא נמצא מספר וואטסאפ עבורך.")
        # re-review R2: only the number the caller was shown (the GET's token) can be confirmed - a change in between is refused
        import hmac as _hmac

        if not _hmac.compare_digest(body["confirm"].encode("ascii"), wa.confirm_token(conn, found.digits).encode("ascii")):
            raise ApiError(409, "number_changed", "המספר השתנה מאז שהוצג. טענו מחדש ובדקו את המספר.")
        if not wa.number_verified(conn, principal.user_id, found.digits):  # TKNOTIFOTP: verification by code is on for this number
            raise ApiError(409, "verify_required", "יש לאמת את המספר בקוד שנשלח אליו (החשבון שלי › נייד) לפני ההצטרפות.")
        digits = found.digits
    wa.set_opt_in(conn, principal.user_id, digits)
    audit(conn, actor=principal, action="notify.whatsapp.optin", decision="allowed", resource_type="user", resource_id=principal.user_id, request_id=_rid(request),
          details={"opted_in": want})  # never the number
    return wa.my_view(conn, principal.user_id)
