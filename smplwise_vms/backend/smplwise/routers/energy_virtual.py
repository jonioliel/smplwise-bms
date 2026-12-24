"""VIRTUAL-METER-2810 - virtual meters: a sum of electricity meters with a name and a place (docs/changes/VIRTUAL-METER-2810.md,
docs/architecture/ELECTRICITY_INTERFACES.md section 3.9).

Routes: `GET / POST /energy/virtual-meters`, `GET /energy/virtual-meters/offers` (the sums the building offers by itself), `POST
/energy/virtual-meters/check` (what one would show, nothing is saved), `GET /energy/virtual-meters/lines` (the last 24 or 48 hours of each), `GET / PATCH /
DELETE /energy/virtual-meters/{id}`, `GET /energy/virtual-meters/{id}/history`.

Permissions: the reads need `energy.view`; the offers, the check and every change `energy.manage`. A virtual meter that holds a meter of a floor this
person was denied is not there for them (services/virtual_meters.Site): a sum never tells of a meter its reader may not see."""
from __future__ import annotations

import sqlite3
import time
from typing import Any, Literal

from fastapi import APIRouter, Depends, Query, Request, Response
from pydantic import Field

from ..auth import get_conn, get_read_conn, read_gate, settings_of
from ..rbac import INSTALLATION, Principal, authorize, require
from ..services import energy_formula as fx
from ..services import energy_settings as es
from ..services import meter_history as mh
from ..services import virtual_meter_sums as sums
from ..services import virtual_meters as vm
from ..wire import energy_virtual as W, wire
from ._common import raw_body as _raw_body, rid as _rid
from .energy_meters import _Body, _parse, _provider

router = APIRouter()
MAX_METERS = 500

_viewer = read_gate(lambda conn, principal: require(conn, principal, es.VIEW, INSTALLATION))
_manager = read_gate(lambda conn, principal: require(conn, principal, es.MANAGE, INSTALLATION))
MeterIds = list[str]


class PlaceIn(_Body):
    building_id: str = Field(min_length=1, max_length=80)
    floor_id: str | None = Field(None, min_length=1, max_length=80)  # none = the whole building


class FormulaIn(_Body):
    text: str | None = Field(None, max_length=fx.MAX_TEXT)
    ast: dict[str, Any] | None = None


class SourceIn(_Body):
    kind: Literal["unit_type", "floor", "main_minus_units"]
    ref: str = Field(min_length=1, max_length=120)


class _Meters(_Body):
    """The meters: either `add` with `subtract`, or a formula as an account has it."""
    add: MeterIds | None = Field(None, max_length=MAX_METERS)
    subtract: MeterIds | None = Field(None, max_length=MAX_METERS)
    formula: FormulaIn | None = None

    def wanted(self) -> vm.Wanted:
        return vm.Wanted(self.add, self.subtract, None if self.formula is None else self.formula.model_dump())


class VirtualCreate(_Meters):
    name: str = Field(min_length=1, max_length=120)
    place: PlaceIn | None = None
    source: SourceIn | None = None


class VirtualPatch(_Meters):
    revision: int = Field(ge=1)
    name: str | None = Field(None, min_length=1, max_length=120)
    place: PlaceIn | None = None
    leave_out: MeterIds | None = Field(None, max_length=MAX_METERS)  # "no" to the question about these new meters


class VirtualCheckIn(_Meters):
    id: str | None = Field(None, min_length=1, max_length=80)  # the virtual meter that is being changed


def _manages(conn: sqlite3.Connection, principal: Principal) -> bool:
    return authorize(conn, principal, es.MANAGE, INSTALLATION).allowed


def _card(request: Request, conn: sqlite3.Connection, principal: Principal, virtual_id: str, manages: bool) -> dict[str, Any]:
    site = vm.Site(conn, principal)
    return sums.card(site, _provider(request, conn), site.one(virtual_id), manages)


def _place(place: PlaceIn | None) -> dict[str, Any] | None:
    return None if place is None else place.model_dump()


@router.get("/energy/virtual-meters", **wire(W.VirtualMeterList))
def list_virtual(request: Request, building: str | None = Query(None, max_length=120), meter_id: str | None = Query(None, min_length=1, max_length=80),
                 principal: Principal = Depends(_viewer), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The virtual meters with their load now, today, yesterday until this hour and this month, and who is missing from each; `meter_id` = only
    those that hold this meter (energy.view)."""
    return sums.page(vm.Site(conn, principal), _provider(request, conn), building=building, meter_id=meter_id, manages=_manages(conn, principal))


@router.post("/energy/virtual-meters", status_code=201, **wire(W.VirtualMeter))
def create_virtual(request: Request, principal: Principal = Depends(_manager), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Make a virtual meter (energy.manage)."""
    body = _parse(request, raw, VirtualCreate)
    require(conn, principal, es.MANAGE, INSTALLATION)
    vid = vm.create(vm.Site(conn, principal), name=body.name, place=_place(body.place), wanted=body.wanted(), source=(body.source.kind, body.source.ref) if body.source else None,
                    request_id=_rid(request))
    return _card(request, conn, principal, vid, True)


@router.get("/energy/virtual-meters/offers", **wire(W.VirtualOffers))
def list_offers(request: Request, building: str | None = Query(None, max_length=120), principal: Principal = Depends(_manager),
                conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The sums the building offers by itself: every type of units, every floor, a main meter less the units behind it (energy.manage)."""
    return vm.offers(vm.Site(conn, principal), building)


@router.post("/energy/virtual-meters/check", **wire(W.VirtualCheck))
def check_virtual(request: Request, principal: Principal = Depends(_manager), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """What these meters show together and which of them would be counted twice; nothing is saved (energy.manage)."""
    body = _parse(request, raw, VirtualCheckIn)
    return sums.check(vm.Site(conn, principal), _provider(request, conn), body.wanted(), body.id)


@router.get("/energy/virtual-meters/lines", **wire(W.VirtualLines))
def get_virtual_lines(request: Request, hours: int = Query(24, ge=24, le=48, multiple_of=24), building: str | None = Query(None, max_length=120),
                      principal: Principal = Depends(_viewer), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The load of every virtual meter by quarter hour; 48 hours = yesterday's line as well (energy.view)."""
    now = time.time()
    return mh.asked(settings_of(request), lambda store: sums.lines(vm.Site(conn, principal), store, building, hours, now))


@router.get("/energy/virtual-meters/{virtual_id}", **wire(W.VirtualMeter))
def get_virtual(virtual_id: str, request: Request, principal: Principal = Depends(_viewer), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """One virtual meter with every meter inside it, what is counted twice, and its formula as an account takes it (energy.view)."""
    return _card(request, conn, principal, virtual_id, _manages(conn, principal))


@router.patch("/energy/virtual-meters/{virtual_id}", **wire(W.VirtualMeter))
def patch_virtual(virtual_id: str, request: Request, principal: Principal = Depends(_manager), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Rename, move, change its meters, or answer about new ones; refused when somebody changed it since (`revision`) (energy.manage)."""
    body = _parse(request, raw, VirtualPatch)
    require(conn, principal, es.MANAGE, INSTALLATION)
    vm.update(vm.Site(conn, principal), virtual_id, vm.Change(body.revision, body.wanted(), body.model_fields_set, body.name, _place(body.place), body.leave_out), _rid(request))
    return _card(request, conn, principal, virtual_id, True)


@router.delete("/energy/virtual-meters/{virtual_id}", status_code=204)
def delete_virtual(virtual_id: str, request: Request, revision: int = Query(ge=1), principal: Principal = Depends(_manager), conn: sqlite3.Connection = Depends(get_conn)) -> Response:
    """Delete a virtual meter; its meters, their readings and the accounts are not touched (energy.manage)."""
    require(conn, principal, es.MANAGE, INSTALLATION)
    vm.delete(vm.Site(conn, principal), virtual_id, revision, _rid(request))
    return Response(status_code=204)


@router.get("/energy/virtual-meters/{virtual_id}/history", **wire(W.VirtualHistory))
def get_virtual_history(virtual_id: str, request: Request, key: Literal["power", "energy"] = Query("power"), span: Literal["hour", "day", "week", "month"] = Query("day", alias="range"),
                        frm: str | None = Query(None, alias="from", max_length=40), to: str | None = Query(None, max_length=40), by: Literal["hour", "day"] | None = Query(None),
                        principal: Principal = Depends(_viewer), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """Its load, or the energy of each hour or day, over a time, with the times in which a meter was missing and who (energy.view)."""
    site, p, now = vm.Site(conn, principal), _provider(request, conn), time.time()
    v = site.one(virtual_id)
    return mh.asked(settings_of(request), lambda store: sums.history(site, p, store, v, key=key, span=span, frm=frm, to=to, by=by, now=now))
