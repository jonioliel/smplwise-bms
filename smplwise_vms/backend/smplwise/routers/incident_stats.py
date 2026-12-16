"""ALARM-STATS-2670: the statistics of the live incidents (services/incident_stats.py is the model).

    GET /incident-stats?from=&to=&area=    which detector needs a look, response times, by place and over time

`from` / `to`: local days YYYY-MM-DD of the installation's zone (both or neither: the last 30 days, at most 366); `area`: `site:<id>` |
`building:<id>` | `floor:<id>`.

404 `feature_disabled` while the module (`incident.enabled`) or the alarm procedure (`incident.procedures.enabled`) is off: both are off by
default. Otherwise events.read: the answer holds the incidents of the floors the reader reads (the list's rule), and the audited 403 when
they read nowhere. People are named (`handlers`) only to a reader who may manage them (`rbac.assign`), from the floors where they hold it;
such an answer is audited (`reports.incidents.read`: the period, the place and counts, never a name). Reads only.
429 `incident_stats_rate` (retryable, `retry_after_s`): one person asked for more than RATE_BUDGET units within RATE_WINDOW_S seconds - a
month or less is one unit, a year twelve (review L2)."""
from __future__ import annotations

import math
import sqlite3
import time
from typing import Any

from fastapi import APIRouter, Depends, Query, Request

from ..audit import audit
from ..auth import current_principal_ro, get_read_conn
from ..errors import ApiError, field_error
from ..i18n import t
from ..rbac import INSTALLATION, Principal, permissions_anywhere, require
from ..services import incident_procedures as procs
from ..services import incident_stats as stats
from ..services import incidents as svc
from ..services.viewing_report import MAX_DAYS
from ..wire import incident_stats as W
from ..wire import wire
from ._common import rid as _rid

router = APIRouter()


def now_ts() -> float:
    """The clock of the route (tests replace it)."""
    return time.time()


def _rate(request: Request) -> stats.Rate:
    """The application's one budget of questions (review L2)."""
    rate = getattr(request.app.state, "incident_stats_rate", None)
    if rate is None:
        rate = request.app.state.incident_stats_rate = stats.Rate()
    return rate


@router.get("/incident-stats", **wire(W.IncidentStats))
def incident_stats(request: Request, first: str | None = Query(None, alias="from", min_length=10, max_length=10), last: str | None = Query(None, alias="to", min_length=10, max_length=10),
                   area: str | None = Query(None, min_length=3, max_length=300), principal: Principal = Depends(current_principal_ro),
                   conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    if not svc.module_on(conn):
        raise ApiError(404, "feature_disabled", "מצב אירוע חי כבוי בהגדרות המערכת.")
    if not procs.procedures_on(conn):
        raise procs.off_error()
    if stats.READ not in set(permissions_anywhere(conn, principal)):
        require(conn, principal, stats.READ, INSTALLATION)  # the audited 403: no events.read anywhere
    try:
        p = stats.ask_period(conn, first, last, now_ts())
    except stats.PeriodError as e:
        raise field_error(t(f"viewing.period_{e.reason}", days=MAX_DAYS), [e.field], extra={"reason": e.reason}) from None
    wait = _rate(request).take(principal.user_id, stats.cost(p.days), now_ts())
    if wait:
        raise ApiError(429, "incident_stats_rate", t("incstats.rate", seconds=math.ceil(wait)), retryable=True, details={"retry_after_s": math.ceil(wait)})
    try:
        out = stats.build(conn, principal, p, area)
    except stats.UnknownArea:
        raise field_error(t("incstats.area_unknown"), ["area"]) from None
    except stats.BadArea:  # the place's format alone (review L3): any other fault surfaces
        raise field_error(t("incstats.area"), ["area"]) from None
    except stats.TooLarge:
        raise field_error(t("incstats.period_too_large"), ["from"], code="period_too_large", extra={"reason": "too_large"}) from None
    if out["handlers"] is not None:
        audit(conn, actor=principal, action="reports.incidents.read", decision="allowed", resource_type="incident_stats", resource_id=p.first.isoformat(), request_id=_rid(request),
              details={"from": p.first.isoformat(), "to": p.last.isoformat(), "zone": p.zone, "area": area, "incidents": (out["totals"] or {}).get("incidents", 0),
                       "people": len(out["handlers"])})
    return out
