"""SHIFT-HANDOVER-2640 (docs/changes/SHIFT-HANDOVER-2640.md): the shift handover - write one at the end of a shift, read and acknowledge the
latest one, the history. services/shift_handover.py is the model.

Every route below except the settings answers the uniform 404 while the shift summary is switched off (`reports.shift.enabled`, the one
switch of CR-SHIFT114), before any permission check - like GET /reports/shift. Then `reports.shift` (at any scope, the summary's own rule)
is required, refused with the audited 403. The summary counts of a handover's window are never in these answers: the screen asks
GET /reports/shift for that window, so every reader sees counts by their own rights.

* `GET  /shift-handovers/pending`          navigation only (the tab's dot): `{enabled, pending, latest_id}`; answers while off; no audit
* `GET  /shift-handovers/current`          the latest handover, whether it waits for this reader, the draft of the next one
* `GET  /shift-handovers?page=&size=`      the history, newest first (at most 20 a page)
* `GET  /shift-handovers/settings`         the switch, the default shift length, the history kept (system.configure, installation)
* `PUT  /shift-handovers/settings`         change them (system.configure, installation; audited `shift.handover.settings`)
* `GET  /shift-handovers/{id}`             one handover
* `POST /shift-handovers`                  end the shift: write a handover (audited `shift.handover.create`)
* `POST /shift-handovers/{id}/read`        acknowledge it (never the author; audited `shift.handover.read` the first time)

Read-only towards the building: nothing here operates a device, sends a message or changes Home Assistant."""
from __future__ import annotations

import math
import sqlite3
import time
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, Query, Request
from pydantic import BaseModel, ConfigDict, Field, StrictBool, StrictInt, StringConstraints

from ..audit import audit
from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn
from ..errors import ApiError, field_error, not_found
from ..rbac import INSTALLATION, Principal, permissions_anywhere, require
from ..services import shift_handover as svc
from ..wire import shift_handover as W
from ..wire import wire
from ._common import rid as _rid

router = APIRouter()

PERMISSION = "reports.shift"
CONFIGURE = "system.configure"
NOT_FOUND = "הפריט לא נמצא."
HANDOVER_NOT_FOUND = "המסירה לא נמצאה."
ERRORS = {
    "shift_handover_moved": (409, "בינתיים נכתבה מסירה חדשה. יש לרענן ולנסות שוב."),
    "shift_handover_own": (409, "אי אפשר לאשר מסירה שכתבת בעצמך."),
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
    last = svc.latest(conn)
    return {"enabled": True, "pending": svc.is_pending(conn, last, principal, now_ts()), "latest_id": last["id"] if last is not None else None}


@router.get("/shift-handovers/current", **wire(W.ShiftHandoverCurrent))
def current(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """SHIFT-HANDOVER-2640: the latest handover (null before the first), whether it waits for this reader, and the draft of the next one."""
    _gate(conn, principal)
    now = now_ts()
    last = svc.latest(conn)
    return {"zone": svc.zone(conn), "latest": svc.view(conn, last, principal, now) if last is not None else None,
            "pending": svc.is_pending(conn, last, principal, now), "draft": svc.draft(conn, now)}


@router.get("/shift-handovers", **wire(W.ShiftHandoverPage))
def history(page: int = Query(1, ge=1, le=10_000), size: int = Query(8, ge=1, le=svc.PAGE_MAX), principal: Principal = Depends(current_principal_ro),
            conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """SHIFT-HANDOVER-2640: one page of the history, newest first."""
    _gate(conn, principal)
    rows, total = svc.page(conn, page, size)
    now = now_ts()
    keep = svc.retention_days(conn)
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


@router.get("/shift-handovers/{hid}", **wire(W.ShiftHandoverDetail))
def one(hid: str, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """SHIFT-HANDOVER-2640: one handover."""
    _gate(conn, principal)
    return _detail(conn, _one(conn, hid), principal)


Item = Annotated[str, StringConstraints(max_length=svc.ITEM_MAX)]


class HandoverIn(BaseModel):
    """The end of a shift: the shift's start (an ISO instant with its zone; the end is the server's now), the notes, the open items handed
    on, the previous handover's items this shift closed, and the latest handover the form was drawn from (null before the first)."""
    model_config = ConfigDict(extra="forbid", populate_by_name=True)
    from_: str = Field(alias="from", min_length=1, max_length=40)
    notes: str = Field("", max_length=svc.NOTES_MAX)
    items: list[Item] = Field(default_factory=list, max_length=svc.ITEMS_MAX)
    closed: list[Item] = Field(default_factory=list, max_length=svc.ITEMS_MAX)
    previous_id: str | None = Field(None, max_length=64)


@router.post("/shift-handovers", status_code=201, **wire(W.ShiftHandoverDetail))
def create(request: Request, body: HandoverIn, principal: Principal = Depends(current_principal),
           conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """SHIFT-HANDOVER-2640: end the shift - write a handover for [from, now) (reports.shift; audited)."""
    _gate(conn, principal)
    try:
        row = svc.create(conn, principal, start=body.from_, notes=body.notes, items=body.items, closed=body.closed, previous_id=body.previous_id,
                         now_ts=now_ts())
    except svc.HandoverError as e:
        raise _refusal(e) from None
    items, closed = svc.texts(row["items_json"]), svc.texts(row["closed_json"])
    audit(conn, actor=principal, action="shift.handover.create", decision="allowed", resource_type="shift_handover", resource_id=row["id"],
          request_id=_rid(request), details={"minutes": int(svc.epoch(row["window_to"]) - svc.epoch(row["window_from"])) // 60, "notes_chars": len(row["notes"]),
                                             "items": len(items), "closed": len(closed), "sections": svc.audit_summary(conn, principal, row)})
    return _detail(conn, row, principal)


@router.post("/shift-handovers/{hid}/read", **wire(W.ShiftHandoverDetail))
def mark_read(hid: str, request: Request, principal: Principal = Depends(current_principal),
              conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """SHIFT-HANDOVER-2640: acknowledge a handover (never the author's own; a second press is a no-op)."""
    _gate(conn, principal)
    row = _one(conn, hid)
    try:
        first = svc.mark_read(conn, row, principal, now_ts())
    except svc.HandoverError as e:
        raise _refusal(e) from None
    if first:
        audit(conn, actor=principal, action="shift.handover.read", decision="allowed", resource_type="shift_handover", resource_id=row["id"],
              request_id=_rid(request), details={"late": svc.latest(conn)["id"] != row["id"]})
    return _detail(conn, row, principal)
