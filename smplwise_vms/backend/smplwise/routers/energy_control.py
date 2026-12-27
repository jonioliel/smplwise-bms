"""METER-CONTROL-SERVER-2780 - the meter control page (docs/changes/METER-CONTROL-SERVER-2780.md, docs/architecture/ELECTRICITY_INTERFACES.md
section 3.7).

Routes: `GET / PUT /energy/meter-tree` (which meter feeds which), `GET /energy/control` (the building and its meters now), `GET
/energy/control/lines` (the last 24 or 48 hours of every meter), `GET /energy/control/history` (one measurement of up to four meters), `GET
/energy/control/alerts`, `GET /energy/totals` (the sums every screen shows). The limits of the alerts and the times the history is kept are settings (`GET / PATCH /energy/settings`), the
messages of each kind of alert are notification policies (`/notify/policies/meters.<kind>`).

Permissions: every read needs `energy.view`, the save of the tree `energy.manage`. While the setting `energy.viewer_names`
limits them, whoever has neither `energy.bills` nor `energy.manage` gets the number of a customer instead of the name (services/customer_names.py).
What the diagram of all the meters needs (`below`) is in the answer only while the page of meter control is open to the person. Nothing here calls the infrastructure: everything is read from the state mirror and from what was stored."""
from __future__ import annotations

import sqlite3
import time
from typing import Any, Literal

from fastapi import APIRouter, Depends, Query, Request
from pydantic import Field

from ..auth import get_conn, get_read_conn, read_gate, settings_of
from ..errors import ApiError
from ..rbac import INSTALLATION, Principal, authorize, require
from ..services import energy_settings as es
from ..services import meter_control as mc
from ..services import meter_history as mh
from ..services import meter_totals, meter_tree
from ..wire import energy_control as W, energy_totals as WT, wire
from ._common import raw_body as _raw_body, rid as _rid
from .energy_meters import _Body, _instant, _parse, _provider

router = APIRouter()
MAX_METERS = 500

_viewer = read_gate(lambda conn, principal: require(conn, principal, es.VIEW, INSTALLATION))
_manager = read_gate(lambda conn, principal: require(conn, principal, es.MANAGE, INSTALLATION))


class FeedItem(_Body):
    meter_id: str = Field(min_length=1, max_length=80)
    parent_id: str | None = Field(None, min_length=1, max_length=80)


class TreeBody(_Body):
    revision: int = Field(ge=0)
    # a meter that is not named here keeps what it has
    items: list[FeedItem] = Field(min_length=1, max_length=MAX_METERS)


def _tree(request: Request, conn: sqlite3.Connection, principal: Principal, editable: bool) -> dict[str, Any]:
    # the energy file is opened only when a proposal rests on what was measured, and inside the call that may fail
    return meter_tree.view(conn, principal, editable=editable, hours=lambda ids, start, end: _provider(request, conn).hours(ids, start, end), now=time.time())


@router.get("/energy/meter-tree", **wire(W.MeterTree))
def get_tree(request: Request, principal: Principal = Depends(_viewer), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """Which meter feeds which, with a proposal for the meters nobody placed yet (energy.view)."""
    return _tree(request, conn, principal, authorize(conn, principal, es.MANAGE, INSTALLATION).allowed)


@router.put("/energy/meter-tree", **wire(W.MeterTree))
def put_tree(request: Request, principal: Principal = Depends(_manager), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Save the whole tree at once: refused when somebody saved it since (`revision`), when a meter would feed itself, directly or through others,
    and when a meter is not there (energy.manage)."""
    body: TreeBody = _parse(request, raw, TreeBody)
    require(conn, principal, es.MANAGE, INSTALLATION)
    meter_tree.save(conn, principal, body.revision, [(i.meter_id, i.parent_id) for i in body.items], _rid(request))
    return _tree(request, conn, principal, True)


@router.get("/energy/control", **wire(W.MeterControl))
def get_control(request: Request, building: str | None = Query(None, max_length=120), principal: Principal = Depends(_viewer),
                conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The building now, what each meter feeds and whose it is, and the alerts that stand (energy.view)."""
    p = _provider(request, conn)
    return mh.asked(settings_of(request), lambda store: mc.page(conn, principal, p, store, building))


@router.get("/energy/totals", **wire(WT.EnergyTotalsPage))
def get_totals(request: Request, building: str | None = Query(None, max_length=120), area: str | None = Query(None, min_length=1, max_length=200),
               frm: str | None = Query(None, alias="from", max_length=40), to: str | None = Query(None, max_length=40), by: Literal["hour", "day"] | None = Query(None),
               as_set: bool = Query(False), principal: Principal = Depends(_viewer), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """What the meters of the site, of one building or of a chosen place measured together: the load now, today, yesterday until this hour,
    this month, and a time that is asked for, by the hour (at most 10 days) or the day (at most 400) (energy.view). The same numbers as on
    every screen (services/meter_totals). `as_set`: the meters page, whose numbers stay of the whole building when the setting says so."""
    if frm is None and (to is not None or by is not None):
        raise ApiError(422, "validation", "טווח הזמן אינו תקין.", details={"fields": ["from", "to"]})
    start, end = (None if v is None else int(_instant(v, name).timestamp()) for v, name in ((frm, "from"), (to, "to")))
    return meter_totals.page(conn, principal, _provider(request, conn), building=building, area=area, start=start, end=end, by=by, as_set=as_set)


@router.get("/energy/control/lines", **wire(W.PowerLines))
def get_lines(request: Request, hours: int = Query(24, ge=24, le=48, multiple_of=24), building: str | None = Query(None, max_length=120), principal: Principal = Depends(_viewer),
              conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The load of every meter by quarter hour; 48 hours = yesterday's line as well (energy.view)."""
    now = time.time()
    return mh.asked(settings_of(request), lambda store: mc.lines(conn, principal, store, building, hours, now))


@router.get("/energy/control/history", **wire(W.MeterHistory))
def get_history(request: Request, meter_ids: str = Query(min_length=1, max_length=400), key: Literal["power", "voltage", "current", "power_factor"] = Query("power"),
                slots: str | None = Query(None, max_length=20), span: Literal["hour", "day", "week", "month"] = Query("day", alias="range"),
                frm: str | None = Query(None, alias="from", max_length=40), to: str | None = Query(None, max_length=40), principal: Principal = Depends(_viewer),
                conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """One measurement of up to four meters over an hour, a day, a week or a month, or between two instants (energy.view)."""
    tz, now = _provider(request, conn).tz, time.time()
    return mh.asked(settings_of(request), lambda store: mc.history(conn, store, tz, meter_ids=meter_ids, key=key, slots=slots, span=span, frm=frm, to=to, now=now))


@router.get("/energy/control/alerts", **wire(W.MeterAlertList))
def get_alerts(request: Request, state: Literal["open", "ended", "all"] = Query("open"), kind: Literal["silent", "voltage", "spread", "pf", "gap", "never", "limit"] | None = Query(None),
               meter_id: str | None = Query(None, max_length=80), building: str | None = Query(None, max_length=120), limit: int = Query(100, ge=1, le=500),
               before: str | None = Query(None, max_length=80), principal: Principal = Depends(_viewer), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The alerts with their beginning and their end, the newest first (energy.view)."""
    return mc.alerts(conn, principal, building, state=state, kind=kind, meter_id=meter_id, limit=limit, before=before)
