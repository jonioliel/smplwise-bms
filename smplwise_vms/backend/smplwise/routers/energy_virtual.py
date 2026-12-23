"""VIRTUAL-METER-2810 - virtual meters: a sum of electricity meters with a name and a place (docs/changes/VIRTUAL-METER-2810.md,
docs/architecture/ELECTRICITY_INTERFACES.md section 3.9).

Routes: `GET / POST /energy/virtual-meters`, `GET /energy/virtual-meters/offers` (the sums the building offers by itself), `POST
/energy/virtual-meters/check` (what one would show, nothing is saved), `GET /energy/virtual-meters/lines` (the last 24 or 48 hours of each), `GET / PATCH /
DELETE /energy/virtual-meters/{id}`, `GET /energy/virtual-meters/{id}/history`.

Permissions: the reads need `energy.view`; the offers, the check and every change `energy.manage`. A virtual meter that holds a meter of a floor this
person was denied is not there for them (services/virtual_meters.Sight): a sum never tells of a meter its reader may not see."""
from __future__ import annotations

import sqlite3
from typing import Any, Literal

from fastapi import APIRouter, Depends, Query, Request, Response
from pydantic import Field

from ..auth import get_conn, get_read_conn, read_gate
from ..errors import ApiError
from ..rbac import INSTALLATION, Principal, require
from ..services import energy_formula as fx
from ..services import energy_settings as es
from ..wire import energy_virtual as W, wire
from ._common import raw_body as _raw_body
from .energy_meters import _Body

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


def _not_ready() -> dict[str, Any]:
    raise ApiError(501, "not_ready", "VIRTUAL-METER-2810: contract only")


@router.get("/energy/virtual-meters", **wire(W.VirtualMeterList))
def list_virtual(request: Request, building: str | None = Query(None, max_length=120), meter_id: str | None = Query(None, min_length=1, max_length=80),
                 principal: Principal = Depends(_viewer), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The virtual meters with their load now, today, yesterday until this hour and this month, and who is missing from each; `meter_id` = only
    those that hold this meter (energy.view)."""
    return _not_ready()


@router.post("/energy/virtual-meters", status_code=201, **wire(W.VirtualMeter))
def create_virtual(request: Request, principal: Principal = Depends(_manager), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Make a virtual meter (energy.manage)."""
    return _not_ready()


@router.get("/energy/virtual-meters/offers", **wire(W.VirtualOffers))
def list_offers(request: Request, building: str | None = Query(None, max_length=120), principal: Principal = Depends(_manager),
                conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The sums the building offers by itself: every type of units, every floor, a main meter less the units behind it (energy.manage)."""
    return _not_ready()


@router.post("/energy/virtual-meters/check", **wire(W.VirtualCheck))
def check_virtual(request: Request, principal: Principal = Depends(_manager), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """What these meters show together and which of them would be counted twice; nothing is saved (energy.manage)."""
    return _not_ready()


@router.get("/energy/virtual-meters/lines", **wire(W.VirtualLines))
def get_virtual_lines(request: Request, hours: int = Query(24, ge=24, le=48, multiple_of=24), building: str | None = Query(None, max_length=120),
                      principal: Principal = Depends(_viewer), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The load of every virtual meter by quarter hour; 48 hours = yesterday's line as well (energy.view)."""
    return _not_ready()


@router.get("/energy/virtual-meters/{virtual_id}", **wire(W.VirtualMeter))
def get_virtual(virtual_id: str, request: Request, principal: Principal = Depends(_viewer), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """One virtual meter with every meter inside it, what is counted twice, and its formula as an account takes it (energy.view)."""
    return _not_ready()


@router.patch("/energy/virtual-meters/{virtual_id}", **wire(W.VirtualMeter))
def patch_virtual(virtual_id: str, request: Request, principal: Principal = Depends(_manager), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Rename, move, change its meters, or answer about new ones; refused when somebody changed it since (`revision`) (energy.manage)."""
    return _not_ready()


@router.delete("/energy/virtual-meters/{virtual_id}", status_code=204)
def delete_virtual(virtual_id: str, request: Request, revision: int = Query(ge=1), principal: Principal = Depends(_manager), conn: sqlite3.Connection = Depends(get_conn)) -> Response:
    """Delete a virtual meter; its meters, their readings and the accounts are not touched (energy.manage)."""
    _not_ready()
    return Response(status_code=204)


@router.get("/energy/virtual-meters/{virtual_id}/history", **wire(W.VirtualHistory))
def get_virtual_history(virtual_id: str, request: Request, key: Literal["power", "energy"] = Query("power"), span: Literal["hour", "day", "week", "month"] = Query("day", alias="range"),
                        frm: str | None = Query(None, alias="from", max_length=40), to: str | None = Query(None, max_length=40), by: Literal["hour", "day"] | None = Query(None),
                        principal: Principal = Depends(_viewer), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """Its load, or the energy of each hour or day, over a time, with the times in which a meter was missing and who (energy.view)."""
    return _not_ready()
