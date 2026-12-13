"""CR-SHIFT114 (r114, docs/changes/CR-SHIFT114.md) slice 1: the shift / 24-hour summary of the building, read-only.

* `GET /reports/shift` - the summary of a window as structured data plus the rendered Hebrew text. Needs `reports.shift`; every section inside
  also needs its own module's right and every counted row is filtered by the reader's own visibility (services/shift_summary.py). The part
  ships OFF: while `reports.shift.enabled` is not "true" the route answers the uniform 404 to everyone, before any permission check.
* `GET /reports/shift/status` - whether the part is on and the caller may open it (drives navigation only; computes nothing, no audit row).
* `PUT /reports/shift/status` - turn the part on or off (`system.configure`; audited).

Nothing here sends anything anywhere: delivery (a scheduled push or WhatsApp text) is a later slice.

SHIFT-HANDOVER-2640: the answers are wire-modelled (smplwise/wire/shift_summary.py) and the summary is written in the reader's interface
language (`ui.lang`; Hebrew without one). The shift handover (routers/shift_handover.py) rides on the same switch and permission."""
from __future__ import annotations

import datetime as dt
import sqlite3
import time
from typing import Any, Literal

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, ConfigDict

from ..audit import audit
from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn
from ..db import get_setting, set_setting
from ..errors import ApiError, not_found
from ..i18n import lang_of
from ..rbac import INSTALLATION, Principal, authorize, permissions_anywhere, require
from ..services import shift_summary as svc
from ..wire import shift_summary as W
from ..wire import wire

router = APIRouter()

PERMISSION = "reports.shift"
CONFIGURE = "system.configure"
SWITCH = "reports.shift.enabled"
SWITCH_DEFAULT = "false"  # OFF by default (owner 13.12); settings_store.DEFAULTS[SWITCH] holds the same value (a test holds them equal)
MESSAGE = {"he": "טווח לא תקין.", "en": "Invalid range."}


def now_ts() -> float:
    """The clock of the routes (tests replace it)."""
    return time.time()


def switch_on(conn: sqlite3.Connection) -> bool:
    """On only when the row says exactly "true"; missing, unreadable or anything else is OFF (the registry's default, owner 13.12)."""
    try:
        return (get_setting(conn, SWITCH, SWITCH_DEFAULT) or SWITCH_DEFAULT) == "true"
    except sqlite3.Error:
        return False


@router.get("/reports/shift/status", **wire(W.ShiftSummaryStatus))
def status(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    on = switch_on(conn)
    return {"enabled": on, "available": on and PERMISSION in set(permissions_anywhere(conn, principal)),
            "can_switch": authorize(conn, principal, CONFIGURE, INSTALLATION).allowed}


class StatusIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    enabled: bool


@router.put("/reports/shift/status", **wire(W.ShiftSummarySwitch))
def put_status(body: StatusIn, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Turn the shift summary on or off (system.configure, installation)."""
    require(conn, principal, CONFIGURE, INSTALLATION)
    before = switch_on(conn)
    set_setting(conn, SWITCH, "true" if body.enabled else "false")
    audit(conn, actor=principal, action="reports.shift.switch", decision="allowed", resource_type="shift_summary", resource_id="switch",
          details={"from": before, "to": body.enabled})
    return {"enabled": body.enabled}


@router.get("/reports/shift", **wire(W.ShiftSummary))
def shift(range: Literal["8h", "12h", "24h", "custom"] = "24h", start: str | None = Query(None, alias="from", max_length=40),  # noqa: A002
          end: str | None = Query(None, alias="to", max_length=40), principal: Principal = Depends(current_principal_ro),
          conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """What happened in the building in the window (reports.shift; sections by the reader's rights; counts only)."""
    if not switch_on(conn):
        raise not_found("הפריט לא נמצא.")
    if PERMISSION not in set(permissions_anywhere(conn, principal)):
        require(conn, principal, PERMISSION, INSTALLATION)  # the audited 403
    try:
        lo, hi = svc.parse_window(range, start, end, now_ts())
    except svc.WindowError as e:
        raise ApiError(422, "validation", MESSAGE["he"], details={"fields": [str(e)], "message_en": MESSAGE["en"]}) from None
    model = svc.build(conn, principal, lo, hi, lang_of(conn, principal), now_ts())
    key = range if range != "custom" else f"custom|{start or ''}|{end or 'now'}"
    if not _read_audited(conn, principal, key):  # SHIFT-HANDOVER-2640 review M2: once per user and window, not on every refresh
        audit(conn, actor=principal, action="reports.shift.read", decision="allowed", resource_type="shift_summary", resource_id=key,
              details=svc.audit_details(model))
    return model


READ_AUDIT_TTL_S = 12 * 3600


def _read_audited(conn: sqlite3.Connection, principal: Principal, key: str) -> bool:
    """SHIFT-HANDOVER-2640 (review M2): this user's read of this window (`range`, or `custom|from|to`) is already in the audit log from the
    last READ_AUDIT_TTL_S - the screen's refreshes then add no row (a screen left open all day wrote one row a minute before)."""
    cutoff = dt.datetime.fromtimestamp(time.time() - READ_AUDIT_TTL_S, dt.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")
    return conn.execute("SELECT 1 FROM audit_log WHERE resource_type = 'shift_summary' AND resource_id = ? AND action = 'reports.shift.read' "
                        "AND actor_user_id = ? AND at >= ? LIMIT 1", (key, principal.user_id, cutoff)).fetchone() is not None
