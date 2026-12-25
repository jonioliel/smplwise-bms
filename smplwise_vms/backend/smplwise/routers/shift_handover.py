"""SHIFT-HANDOVER-2640 (docs/changes/SHIFT-HANDOVER-2640.md): the shift handover - write one at the end of a shift, read and acknowledge the
latest one, the history. services/shift_handover.py is the model.

While the shift summary is switched off (`reports.shift.enabled`, the one switch of CR-SHIFT114) five routes answer the uniform 404 before
any permission check - like GET /reports/shift; `/pending` answers `{enabled: false}` (the shell asks it to hide the tab) and the two
settings routes are not behind the switch (they turn it on). Then `reports.shift` is required, refused with the audited 403: at any scope
for `/pending` and `/current` (a holder bound to floors gets the period windows only, `access: scoped`), at the INSTALLATION for every
route that reads or writes a handover's free text (history, one handover, end of shift, acknowledge - review M1). The summary counts of
a handover's window are never in these answers: the screen asks GET /reports/shift for that window, so every reader sees counts by their
own rights. Reading a handover's free text is audited once per user and handover (`shift.handover.view` - review M2).

* `GET  /shift-handovers/pending`          navigation only (the tab's dot, per reader): `{enabled, pending, latest_id}`; no audit
* `GET  /shift-handovers/current`          the latest handover (site-wide), whether it waits for this reader, the periods, the draft
* `GET  /shift-handovers?page=&size=`      the history, newest first (at most 20 a page; site-wide)
* `GET  /shift-handovers/settings`         the switch, the default shift length, the history kept (system.configure, installation)
* `PUT  /shift-handovers/settings`         change them (system.configure, installation; audited `shift.handover.settings`)
* `GET  /shift-handovers/delivery`         SHIFT-AUTO-2670: the summary that sends itself - setup, last result (system.configure, installation)
* `PUT  /shift-handovers/delivery`         change it, turn it on or off (system.configure, installation; audited `shift.delivery.update`)
* `POST /shift-handovers/delivery/test`    "send me a test now" to the caller only (system.configure + reports.shift; audited `shift.delivery.test`)
* `GET  /shift-handovers/{id}`             one handover (site-wide)
* `POST /shift-handovers`                  end the shift: write a handover (site-wide; audited `shift.handover.create`)
* `POST /shift-handovers/{id}/read`        acknowledge it (site-wide, never the author; audited `shift.handover.read` the first time)

Read-only towards the building: nothing here operates a device or changes Home Assistant. The only message a route sends is the test, to the
person who asked for it; the shifts' own messages leave from the housekeeping pass (services/shift_delivery.py)."""
from __future__ import annotations

import math
import sqlite3
import time
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, Query, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field, StrictBool, StrictInt, StringConstraints

from ..audit import audit
from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn
from ..errors import ApiError, field_error, not_found
from ..rbac import INSTALLATION, Principal, permissions_anywhere, require
from ..services import shift_delivery as auto
from ..services import shared_edit
from ..services import shift_handover as svc
from ..wire import shift_handover as W
from ..wire import wire
from ._common import rid as _rid
from ._form_change import FormChange

router = APIRouter()

PERMISSION = "reports.shift"
CONFIGURE = "system.configure"
NOT_FOUND = "הפריט לא נמצא."
HANDOVER_NOT_FOUND = "המסירה לא נמצאה."
ERRORS = {
    "shift_handover_moved": (409, "בינתיים נכתבה מסירה חדשה. יש לרענן ולנסות שוב."),
    "shift_handover_own": (409, "אי אפשר לאשר מסירה שכתבת בעצמך."),
    "shift_handover_too_soon": (409, "כתבת מסירה לפני פחות מדקה. אפשר לכתוב מסירה נוספת בעוד רגע."),
    "shift_handover_too_short": (409, "המשמרת התחילה לפני פחות מדקה. אפשר למסור אותה בעוד רגע."),
}


def now_ts() -> float:
    """The clock of the routes (tests replace it)."""
    return time.time()


def _gate(conn: sqlite3.Connection, principal: Principal) -> None:
    """Off = the uniform 404 for everyone (before any permission check); on = `reports.shift` at any scope, else the audited 403."""
    if not svc.switch_on(conn):
        raise not_found(NOT_FOUND)
    if PERMISSION not in set(permissions_anywhere(conn, principal)):
        require(conn, principal, PERMISSION, INSTALLATION)  # the audited 403


def _site_gate(conn: sqlite3.Connection, principal: Principal) -> None:
    """The handovers' free text: off = 404; then `reports.shift` at the INSTALLATION, else the audited 403 (review M1)."""
    if not svc.switch_on(conn):
        raise not_found(NOT_FOUND)
    require(conn, principal, PERMISSION, INSTALLATION)


def _audit_views(request: Request, conn: sqlite3.Connection, principal: Principal, ids: list[str]) -> None:
    """`shift.handover.view` once per user and handover (review M2): the first read of a handover's free text by this user."""
    fresh = svc.unseen(conn, principal, ids)
    if not fresh:
        return
    with request.app.state.db.write_aside(label="shift.handover.view") as w:
        for hid in fresh:
            audit(w, actor=principal, action=svc.VIEW_ACTION, decision="allowed", resource_type="shift_handover", resource_id=hid, request_id=_rid(request))


def _refusal(e: svc.HandoverError) -> ApiError:
    if e.code in ERRORS:
        status, text = ERRORS[e.code]
        return ApiError(status, e.code, text)
    return field_error("ערך לא תקין.", [e.field] if e.field else [])


def _one(conn: sqlite3.Connection, hid: str) -> sqlite3.Row:
    row = svc.get(conn, hid)
    if row is None:
        raise not_found(HANDOVER_NOT_FOUND)
    return row


def _detail(conn: sqlite3.Connection, row: sqlite3.Row, principal: Principal) -> dict[str, Any]:
    return {"zone": svc.zone(conn), "handover": svc.view(conn, row, principal, now_ts())}


@router.get("/shift-handovers/pending", **wire(W.ShiftHandoverPending))
def pending(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """SHIFT-HANDOVER-2640: navigation only - is the part on, and does the latest handover wait for this reader (the tab's dot)."""
    if not svc.switch_on(conn):
        return {"enabled": False, "pending": False, "latest_id": None}
    _gate(conn, principal)
    if not svc.site_wide(conn, principal):
        return {"enabled": True, "pending": False, "latest_id": None}
    last = svc.latest(conn)
    return {"enabled": True, "pending": svc.is_pending(conn, last, principal, now_ts()), "latest_id": last["id"] if last is not None else None}


@router.get("/shift-handovers/current", **wire(W.ShiftHandoverCurrent))
def current(request: Request, principal: Principal = Depends(current_principal_ro),
            conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """SHIFT-HANDOVER-2640: the periods, the latest handover, whether it waits for this reader, the draft of the next one.

    The periods: the previous shift's window and the current shift's start. A holder bound to floors gets the periods only (`access:
    scoped`; review M1)."""
    _gate(conn, principal)
    now = now_ts()
    site = svc.site_wide(conn, principal)
    last = svc.latest(conn)
    if site and last is not None:
        _audit_views(request, conn, principal, [last["id"]])
    return {"zone": svc.zone(conn), "access": "site" if site else "scoped", "previous": svc.window_of(conn, last, now),
            "latest": svc.view(conn, last, principal, now) if site and last is not None else None,
            "pending": site and svc.is_pending(conn, last, principal, now), "draft": svc.draft(conn, now, site=site)}


@router.get("/shift-handovers", **wire(W.ShiftHandoverPage))
def history(request: Request, page: int = Query(1, ge=1, le=10_000), size: int = Query(8, ge=1, le=svc.PAGE_MAX),
            principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """SHIFT-HANDOVER-2640: one page of the history, newest first (site-wide)."""
    _site_gate(conn, principal)
    rows, total = svc.page(conn, page, size)
    now = now_ts()
    keep = svc.retention_days(conn)
    _audit_views(request, conn, principal, [r["id"] for r in rows])
    return {"zone": svc.zone(conn), "handovers": [svc.view(conn, r, principal, now, retention=keep) for r in rows], "total": total,
            "page": page, "pages": max(1, math.ceil(total / size)), "size": size}


def _settings_answer(conn: sqlite3.Connection) -> dict[str, Any]:
    return {"values": svc.load(conn), "ranges": svc.ranges()}


@router.get("/shift-handovers/settings", **wire(W.ShiftHandoverSettings))
def get_settings(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """SHIFT-HANDOVER-2640: the switch of the shift summary and handover, the default shift length and how long the history is kept."""
    require(conn, principal, CONFIGURE, INSTALLATION)
    return _settings_answer(conn)


class SettingsIn(BaseModel):
    """A partial change; an unknown key is a 422."""
    model_config = ConfigDict(extra="forbid")
    enabled: StrictBool | None = None
    default_hours: Literal[8, 12, 24] | None = None
    keep_days: StrictInt | None = Field(None, ge=svc.KEEP_RANGE[0], le=svc.KEEP_RANGE[1])


@router.put("/shift-handovers/settings", **wire(W.ShiftHandoverSettings))
def put_settings(request: Request, body: SettingsIn, principal: Principal = Depends(current_principal),
                 conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """SHIFT-HANDOVER-2640: change the settings (system.configure, installation; audited)."""
    require(conn, principal, CONFIGURE, INSTALLATION)
    changes = body.model_dump(exclude_none=True)
    before = svc.load(conn)
    after = svc.save(conn, changes)
    audit(conn, actor=principal, action="shift.handover.settings", decision="allowed", resource_type="settings", resource_id=svc.SETTING_KEY,
          request_id=_rid(request), details={"changed": sorted(k for k in changes if before[k] != after[k]),
                                             **({"enabled": after["enabled"]} if "enabled" in changes else {})})
    return _settings_answer(conn)


# ---------------------------------------------------------------- SHIFT-AUTO-2670: the summary sends itself

@router.get("/shift-handovers/delivery", **wire(W.ShiftDeliveryView))
def get_delivery(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """SHIFT-AUTO-2670: the automatic sending - its setup, what is missing, who may be chosen, the last shift's result and the last test."""
    require(conn, principal, CONFIGURE, INSTALLATION)
    return auto.view(conn, principal, now_ts())


class DeliveryIn(BaseModel):
    """A partial change of the setup (services/shift_delivery.EDITABLE; each value is checked there) and / or the switch."""
    model_config = ConfigDict(extra="forbid")
    config: dict[str, Any] | None = None
    enabled: StrictBool | None = None


@router.put("/shift-handovers/delivery", **wire(W.ShiftDeliveryView))
def put_delivery(request: Request, body: DeliveryIn, principal: Principal = Depends(current_principal),
                 conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """SHIFT-AUTO-2670: save the setup and / or turn the automatic sending on or off. Turning it on needs the shift part on, somebody chosen and,
    for e-mail, outgoing mail (422 `setup_incomplete` naming what is missing). A person who may not read the summary cannot be chosen.
    Audited with counts only."""
    require(conn, principal, CONFIGURE, INSTALLATION)
    before = auto.load(conn)
    try:
        cfg = auto.save(conn, auto.validate(conn, body.config or {}), body.enabled, principal.user_id, now_ts())
    except auto.Invalid as e:
        if e.code == "setup_incomplete":
            raise field_error("ההגדרה לא הושלמה.", e.fields, code="setup_incomplete") from None
        raise field_error("ערך לא תקין.", e.fields) from None
    audit(conn, actor=principal, action="shift.delivery.update", decision="allowed", resource_type="settings", resource_id=auto.CONFIG_KEY, request_id=_rid(request),
          details={"enabled": cfg["enabled"], "was_enabled": before["enabled"], "when": cfg["when"], "at": cfg["at"], "unattended": cfg["unattended"],
                   "email_users": len(cfg["email_users"]), "whatsapp_users": len(cfg["whatsapp_users"])})
    return auto.view(conn, principal, now_ts())


@router.patch("/shift-handovers/delivery", **wire(W.ShiftDeliveryView))
def change_delivery(request: Request, body: FormChange, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """LOST-EDITS-REST-2830: only what the card changed, the switch (`enabled`) included; the two lists keep what both managers added and took off.
    409 `changed_meanwhile` when another field moved since the card was read. The same checks as the PUT."""
    require(conn, principal, CONFIGURE, INSTALLATION)
    saved = auto.load(conn)
    merged = shared_edit.merge({k: saved[k] for k in ("enabled", *auto.EDITABLE)}, body.was, body.changes, lists=("email_users", "whatsapp_users"))
    enabled = merged.pop("enabled", None)
    if "enabled" in body.changes and not isinstance(enabled, bool):
        raise field_error("ערך לא תקין.", ["enabled"])
    return put_delivery(request, DeliveryIn(config=merged, enabled=enabled), principal, conn)


class DeliveryTestIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    channel: Literal["email", "whatsapp"]


TEST_REFUSED = {
    "shift_off": (409, "סיכום המשמרת כבוי."),
    "not_permitted": (403, "אין הרשאה לסיכום המשמרת."),
    "email_not_configured": (409, "הדואר היוצא עדיין לא הוגדר."),
    "no_address": (422, "אין כתובת או מספר לשליחת הבדיקה."),
    "no_consent": (422, "אין אישור לקבלת הודעות למספר הזה."),
}


@router.post("/shift-handovers/delivery/test", **wire(W.ShiftDeliveryTestAnswer))
def test_delivery(request: Request, body: DeliveryTestIn, principal: Principal = Depends(current_principal_ro),
                  conn: sqlite3.Connection = Depends(get_read_conn)) -> Any:
    """SHIFT-AUTO-2670: the last shift's summary NOW, to the caller's own e-mail or number, with the caller's rights and language. system.configure
    and reports.shift; 3 a minute per user (429 + Retry-After), WhatsApp also 3 an hour. Never counts as a shift's message; kept as the
    last test. Audited without the address."""
    require(conn, principal, CONFIGURE, INSTALLATION)
    wait = auto.test_wait(principal.user_id, body.channel)
    if wait is not None:
        err = ApiError(429, "rate_limited", "יותר מדי בדיקות. אפשר לנסות שוב מאוחר יותר.", retryable=True, details={"retry_after_s": wait})
        return JSONResponse(status_code=429, content=err.payload(_rid(request) or ""), headers={"Retry-After": str(wait)})
    trail = {"actor": principal, "action": "shift.delivery.test", "resource_type": "settings", "resource_id": auto.CONFIG_KEY, "request_id": _rid(request)}
    try:
        out = auto.send_test(request.app.state.db, principal, body.channel, now_ts())
    except auto.Refused as e:
        status, text = TEST_REFUSED[e.code]
        with request.app.state.db.write_aside(label="shift.delivery.test") as w:
            audit(w, **trail, decision="denied" if status == 403 else "allowed", reason=e.code, details={"channel": body.channel})
        raise ApiError(status, e.code, text) from None
    with request.app.state.db.write_aside(label="shift.delivery.test") as w:
        audit(w, **trail, decision="allowed", details={"channel": body.channel, "status": out["status"], "reason": out["reason"]})
    return {k: out[k] for k in ("status", "reason", "channel", "to", "at")}


@router.get("/shift-handovers/{hid}", **wire(W.ShiftHandoverDetail))
def one(hid: str, request: Request, principal: Principal = Depends(current_principal_ro),
        conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """SHIFT-HANDOVER-2640: one handover (site-wide)."""
    _site_gate(conn, principal)
    row = _one(conn, hid)
    _audit_views(request, conn, principal, [row["id"]])
    return _detail(conn, row, principal)


Item = Annotated[str, StringConstraints(max_length=svc.ITEM_MAX)]


class HandoverIn(BaseModel):
    """The end of a shift: when the shift began as a choice (since the last handover, or 8 / 12 / 24 hours back - the server computes the
    instant, review L7; the end is the server's now), the notes, the open items handed on, the previous handover's items this shift
    closed (every previous item is in one of the two - review L5), and the latest handover the form was drawn from (null before the first)."""
    model_config = ConfigDict(extra="forbid")
    start: Literal["since_last", "8h", "12h", "24h"]
    notes: str = Field("", max_length=svc.NOTES_MAX)
    items: list[Item] = Field(default_factory=list, max_length=svc.ITEMS_MAX)
    closed: list[Item] = Field(default_factory=list, max_length=svc.ITEMS_MAX)
    previous_id: str | None = Field(None, max_length=64)


def write(w: sqlite3.Connection, principal: Principal, body: HandoverIn, now: float, request_id: str | None, sections: dict[str, int] | None = None) -> sqlite3.Row:
    """Write the handover and its audit row on the write connection (POST /shift-handovers, and POST /shift/end of SHIFT-ROSTER-2820)."""
    try:
        row = svc.create(w, principal, start=body.start, notes=body.notes, items=body.items, closed=body.closed, previous_id=body.previous_id, now_ts=now)
    except svc.HandoverError as e:
        raise _refusal(e) from None
    items, closed = svc.texts(row["items_json"]), svc.texts(row["closed_json"])
    audit(w, actor=principal, action="shift.handover.create", decision="allowed", resource_type="shift_handover", resource_id=row["id"],
          request_id=request_id, details={"minutes": int(svc.epoch(row["window_to"]) - svc.epoch(row["window_from"])) // 60,
                                          "notes_chars": len(row["notes"]), "items": len(items), "closed": len(closed), "sections": sections or {}})
    return row


@router.post("/shift-handovers", status_code=201, **wire(W.ShiftHandoverDetail))
def create(request: Request, body: HandoverIn, principal: Principal = Depends(current_principal_ro),
           conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """SHIFT-HANDOVER-2640: end the shift - write a handover for [start, now) (reports.shift at the installation; audited).

    The author's summary counts for the audit row are computed on the read connection first; only the checks, the insert and the audit
    row hold the write gate (review L12)."""
    _site_gate(conn, principal)
    now = now_ts()
    lo, _source = svc.start_of(conn, body.start, now)
    sections = svc.audit_summary(conn, principal, lo, int(now)) if int(now) - lo >= svc.MIN_SHIFT_S else {}
    with request.app.state.db.write_aside(label="shift.handover.create") as w:
        row = write(w, principal, body, now, _rid(request), sections)
        answer = _detail(w, row, principal)
    return answer


@router.post("/shift-handovers/{hid}/read", **wire(W.ShiftHandoverDetail))
def mark_read(hid: str, request: Request, principal: Principal = Depends(current_principal),
              conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """SHIFT-HANDOVER-2640: acknowledge a handover (site-wide; never the author's own; a second press is a no-op)."""
    _site_gate(conn, principal)
    row = _one(conn, hid)
    try:
        first = svc.mark_read(conn, row, principal, now_ts())
    except svc.HandoverError as e:
        raise _refusal(e) from None
    if first:
        audit(conn, actor=principal, action="shift.handover.read", decision="allowed", resource_type="shift_handover", resource_id=row["id"],
              request_id=_rid(request), details={"late": svc.latest(conn)["id"] != row["id"]})
    return _detail(conn, row, principal)
