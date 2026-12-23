"""METERS-EASY-CONNECT-2780 - finding meters among the synchronised devices, connecting several at once, and every measurement of a meter
(docs/changes/METERS-EASY-CONNECT-2780.md, docs/architecture/ELECTRICITY_INTERFACES.md section 3.6).

Routes: `GET /energy/connect` (the meters found, the floors and units), `GET /energy/connect/places` (the floors and units alone), `POST /energy/connect/check` (what saving would do, nothing is
written), `POST /energy/connect` (save, each meter whole or not at all), `POST /energy/connect/clocks` (the reading clock of meters connected
earlier), `GET /energy/measurements`.

Permissions: the connect routes need `energy.manage`, checked on a read connection before the body is read; a water meter also needs its
module and `water.manage`, a unit is offered and taken only from who may see units (`tenants.view`). The measurements need `energy.view`.
Nothing here calls the infrastructure: everything is read from the state mirror."""
from __future__ import annotations

import sqlite3
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, Query, Request
from pydantic import Field

from ..auth import get_conn, get_read_conn, read_gate
from ..errors import ApiError
from ..rbac import INSTALLATION, Principal, require
from ..services import energy_meters as meters
from ..services import energy_settings as es
from ..services import ha_sync
from ..services import meter_connect as mc
from ..services import meter_discovery as md
from ..services import meter_measurements as mm
from ..services import meter_places as mp
from ..wire import energy_connect as W, wire
from ._common import raw_body as _raw_body, rid as _rid
from .energy_meters import _Body, _parse, _provider

router = APIRouter()
MAX_ITEMS = 200
REF = r"^[a-z_][a-z0-9_]*\.[A-Za-z0-9_]+$"

_viewer = read_gate(lambda conn, principal: require(conn, principal, es.VIEW, INSTALLATION))
_manager = read_gate(lambda conn, principal: require(conn, principal, es.MANAGE, INSTALLATION))


class ConnectSensor(_Body):
    role: Literal["power", "reactive_power", "apparent_power", "power_factor", "voltage", "current", "frequency", "energy_import", "energy_export", "tariff"]
    slot: str | None = Field(None, min_length=1, max_length=12)
    ref: str = Field(min_length=3, max_length=255, pattern=REF)


class ConnectItem(_Body):
    ref: str = Field(min_length=3, max_length=255, pattern=REF)
    medium: Literal["electricity", "water"]
    name: str = Field(min_length=1, max_length=mc.NAME_MAX, pattern=r"\S")
    floor_id: str | None = Field(None, max_length=80)
    unit_id: str | None = Field(None, max_length=80)
    ratio: float = Field(1, gt=0, le=10000)
    main: bool = False
    # None = the measurements found on the meter's device
    sensors: list[ConnectSensor] | None = Field(None, max_length=60)
    accept_no_reading: bool = False
    # the reading of the check the person approved; a counter that went back since is not saved
    seen: str | None = Field(None, max_length=80)


class ConnectBody(_Body):
    items: list[ConnectItem] = Field(min_length=1, max_length=MAX_ITEMS)


class ClocksBody(_Body):
    meter_ids: list[Annotated[str, Field(min_length=1, max_length=80)]] = Field(min_length=1, max_length=md.MAX_ITEMS)


def _items(request: Request, raw: bytes) -> list[mc.Item]:
    body: ConnectBody = _parse(request, raw, ConnectBody)
    return [mc.Item(**i.model_dump()) for i in body.items]


@router.get("/energy/connect", **wire(W.FoundMeters))
def list_found(request: Request, principal: Principal = Depends(_manager), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The electricity and water meters found among the synchronised devices, what is proposed for each, and where it can be put; and the
    meters connected earlier that can get their reading clock (energy.manage)."""
    p = _provider(request, conn)
    clocks = mc.clocks(conn, lambda ids: {i: s.state for i, s in p.statuses(ids).items()}, 60 * es.stale_after_minutes(conn), p.now())
    return {**mc.offer(conn, principal), "clocks": clocks}


@router.get("/energy/connect/places", **wire(W.ConnectPlaces))
def list_places(principal: Principal = Depends(_manager), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The floors and the units a meter can be put on, for changing the place of a connected one (energy.manage)."""
    return mp.Reader(conn, principal).offer()


@router.post("/energy/connect/check", **wire(W.ConnectChecks))
def check_meters(request: Request, principal: Principal = Depends(_manager), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """What connecting these meters would do, with the reading each gives now; nothing is saved (energy.manage)."""
    return {"items": mc.check(conn, principal, _items(request, raw))}


@router.post("/energy/connect", **wire(W.ConnectResults))
def connect_meters(request: Request, principal: Principal = Depends(_manager), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Connect several meters: each is saved whole or not at all, the others whatever happens to it; a counter that is a meter already is
    answered `exists` and never becomes a second one (energy.manage)."""
    items = _items(request, raw)
    require(conn, principal, es.MANAGE, INSTALLATION)
    return mc.connect(conn, principal, items, _rid(request))


@router.post("/energy/connect/clocks", **wire(W.ClockResults))
def add_clocks(request: Request, principal: Principal = Depends(_manager), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Let meters connected earlier report as of their last real reading: they get the reading sensor of their own device. Only the meters
    named, audited each; the readings, the consumption and the bills are not touched (energy.manage)."""
    body: ClocksBody = _parse(request, raw, ClocksBody)
    require(conn, principal, es.MANAGE, INSTALLATION)
    return mc.add_clocks(conn, principal, body.meter_ids, _rid(request))


@router.get("/energy/measurements", **wire(W.MeasurementList))
def list_measurements(request: Request, meter_ids: str | None = Query(None, max_length=20000), principal: Principal = Depends(_viewer),
                      conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """Every measurement of the meters with its reading time; what is missing or old is null with a reason, never 0 (energy.view)."""
    rows = meters.list_rows(conn)
    if meter_ids is not None:
        wanted = {i for i in meter_ids.split(",") if i}
        if len(wanted) > md.MAX_ITEMS:
            raise ApiError(422, "validation", "יותר מדי מונים בבקשה אחת.", details={"fields": ["meter_ids"]})
        rows = [r for r in rows if r["id"] in wanted]
    stale_s = 60 * es.stale_after_minutes(conn)
    states = {i: s.state for i, s in _provider(request, conn).statuses([r["id"] for r in rows]).items()}
    return {"connected": ha_sync.connected(), "fresh_for_seconds": md.FRESH_S, "not_reporting_after_seconds": stale_s,
            "items": mm.of_meters(conn, rows, mp.Reader(conn, principal), states=states, stale_s=stale_s)}
