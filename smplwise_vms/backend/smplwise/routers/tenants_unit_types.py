"""UNIT-TYPES-2780 (docs/changes/UNIT-TYPES-2780.md): what a unit is called - the types the administrator adds, renames and removes, the
type a new unit gets in a building or on a floor, and the change of many units at once. The rules are in services/tenants/unit_types.py.

* GET    /tenants/unit-types                             the types to choose from (every reader of the module's screens)
* POST   /tenants/unit-types                             a new type
* PATCH  /tenants/unit-types/{key}                       its names, icon and - an added type - what it behaves like
* DELETE /tenants/unit-types/{key}?revision=&replace_with=   an added type; its units take `replace_with`
* PUT    /tenants/buildings/{id}/unit-type-defaults      the type of a new unit, per building and per floor
* POST   /tenants/units/type                             the type and / or the vacant state of many units of one building

The types belong to the installation: writing one needs `tenants.configure` there. The defaults and the change of many units are the
building's structure (`tenants.structure` on it; 404 for a building the caller does not see). Module off: the uniform 404 before anything
is read (ModuleFirstRoute)."""
from __future__ import annotations

import sqlite3
from typing import Any

from fastapi import APIRouter, Depends, Query, Request
from pydantic import BaseModel, ConfigDict, Field, StrictBool, StrictInt, StrictStr

from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn
from ..rbac import Principal, require
from ..services.tenants import store, structure, unit_types
from ..services.tenants.access import Viewer
from ..services.tenants.model import CONFIGURE, SYSTEM_CONFIGURE, VIEW, FieldInvalid
from ..wire import tenants_structure as S
from ..wire import tenants_unit_types as W
from ..wire import wire
from .tenants import INSTALLATION, ModuleFirstRoute
from .tenants_structure import _actor, _building, _editor, _invalid, _may_edit, _nf, _readable_unit, _refusal

router = APIRouter(route_class=ModuleFirstRoute)


def _saved(conn: sqlite3.Connection, key: str, moved: int = 0) -> dict[str, Any]:
    """The list after a write: its caller manages the types (the route's require() decided it), so every building's units are counted."""
    return {**unit_types.view(conn, building_ids=None, can_manage=True), "key": key, "moved": moved}


@router.get("/tenants/unit-types", **wire(W.TenantUnitTypes))
def list_types(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """UNIT-TYPES-2780: the unit types, their words in every language and the live units of the caller's buildings that have each."""
    v = Viewer(conn, principal)
    if not (any(p.startswith("tenants.") for p in v.anywhere()) or v.holds_installation(SYSTEM_CONFIGURE)):
        require(conn, principal, VIEW, INSTALLATION)  # the audited 403
    everywhere = v.holds_installation(CONFIGURE)
    return unit_types.view(conn, building_ids=None if everywhere else [b["id"] for b in v.buildings_with(VIEW)], can_manage=everywhere)


class WordIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    one: StrictStr = Field(default="", max_length=200)
    many: StrictStr = Field(default="", max_length=200)


class TypeIn(BaseModel):
    """`name` / `plural`: the Hebrew words (the plural may stay empty: the same word); `base`: the kind the type behaves like; `names`:
    the other languages ({"en": {"one", "many"}}), each optional."""
    model_config = ConfigDict(extra="forbid")
    name: StrictStr = Field(max_length=200)
    plural: StrictStr = Field(default="", max_length=200)
    base: StrictStr = Field(max_length=40)
    icon: StrictStr = Field(default="", max_length=40)
    names: dict[str, WordIn] | None = None


class TypePatch(BaseModel):
    """Any of the fields of a type, and the `revision` it was read at. An empty `name` on a built-in type gives it the product's words back."""
    model_config = ConfigDict(extra="forbid")
    revision: StrictInt
    name: StrictStr | None = Field(default=None, max_length=200)
    plural: StrictStr | None = Field(default=None, max_length=200)
    base: StrictStr | None = Field(default=None, max_length=40)
    icon: StrictStr | None = Field(default=None, max_length=40)
    names: dict[str, WordIn] | None = None


@router.post("/tenants/unit-types", status_code=201, **wire(W.TenantUnitTypeSaved))
def add_type(request: Request, body: TypeIn, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """UNIT-TYPES-2780: add a unit type."""
    require(conn, principal, CONFIGURE, INSTALLATION)
    try:
        key = unit_types.create(conn, body.model_dump(), actor=_actor(request, principal))
    except FieldInvalid as e:
        raise _invalid(e) from e
    except store.TenantsError as e:
        raise _refusal(e) from e
    return _saved(conn, key)


@router.patch("/tenants/unit-types/{key}", **wire(W.TenantUnitTypeSaved))
def change_type(request: Request, key: str, body: TypePatch, principal: Principal = Depends(current_principal),
                conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """UNIT-TYPES-2780: rename a type, translate it, change its icon or - an added type - what it behaves like (its units follow)."""
    require(conn, principal, CONFIGURE, INSTALLATION)
    patch = {k: val for k, val in body.model_dump(exclude_unset=True).items() if k != "revision" and val is not None}
    try:
        with structure.atomic(conn):
            unit_types.update(conn, key, body.revision, patch, actor=_actor(request, principal))
    except FieldInvalid as e:
        raise _invalid(e) from e
    except store.TenantsError as e:
        raise _refusal(e) from e
    return _saved(conn, key)


@router.delete("/tenants/unit-types/{key}", **wire(W.TenantUnitTypeSaved))
def remove_type(request: Request, key: str, revision: int = Query(..., ge=0), replace_with: str | None = Query(None, max_length=40),
                principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """UNIT-TYPES-2780: remove an added type. While units have it, only with the type they take instead (409 names how many)."""
    require(conn, principal, CONFIGURE, INSTALLATION)
    try:
        moved = unit_types.remove(conn, key, revision, replace_with=replace_with, actor=_actor(request, principal))
    except FieldInvalid as e:
        raise _invalid(e) from e
    except store.TenantsError as e:
        raise _refusal(e) from e
    return _saved(conn, key, moved)


class DefaultsIn(BaseModel):
    """`building`: a type, or null for none; `floors`: {floor id: a type or null}. What is not named stays as it is."""
    model_config = ConfigDict(extra="forbid")
    building: StrictStr | None = Field(default=None, max_length=40)
    floors: dict[str, StrictStr | None] | None = Field(default=None, max_length=structure.FLOORS_MAX + 1)


@router.put("/tenants/buildings/{building_id}/unit-type-defaults", **wire(S.TenantsStructureEditor))
def set_defaults(request: Request, building_id: str, body: DefaultsIn, principal: Principal = Depends(current_principal),
                 conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """UNIT-TYPES-2780: the type a new unit gets - in the building and on each floor. Units that exist do not change."""
    v = Viewer(conn, principal)
    b = _building(v, building_id)
    _may_edit(v, principal, building_id)
    try:
        with structure.atomic(conn):
            unit_types.set_defaults(conn, building_id, body.model_dump(exclude_unset=True), actor=_actor(request, principal))
    except FieldInvalid as e:
        raise _invalid(e) from e
    return _editor(conn, v, b)


class UnitsTypeIn(BaseModel):
    """`type` and / or `vacant` for every unit of `unit_ids` (one building); `revision`: the structure's, as the editor read it."""
    model_config = ConfigDict(extra="forbid")
    unit_ids: list[StrictStr] = Field(max_length=unit_types.UNITS_MAX + 1)
    type: StrictStr | None = Field(default=None, max_length=40)
    vacant: StrictBool | None = None
    revision: StrictStr = Field(max_length=64)


@router.post("/tenants/units/type", **wire(W.TenantUnitsTyped))
def set_units_type(request: Request, body: UnitsTypeIn, principal: Principal = Depends(current_principal),
                   conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """UNIT-TYPES-2780: give many units of one building a type and / or the vacant state - all of them, or none."""
    v = Viewer(conn, principal)
    if not body.unit_ids:
        raise _invalid(FieldInvalid("unit_ids", "count"))
    units = [_readable_unit(v, uid) for uid in dict.fromkeys(body.unit_ids)]
    if len({u["building_id"] for u in units}) != 1:
        raise _nf()
    b = _building(v, units[0]["building_id"])
    _may_edit(v, principal, b["id"])
    try:
        changed = unit_types.set_many(conn, b["id"], [u["id"] for u in units], key=body.type, vacant=body.vacant, revision=body.revision,
                                      actor=_actor(request, principal))
    except FieldInvalid as e:
        raise _invalid(e) from e
    except store.TenantsError as e:
        raise _refusal(e) from e
    return {"changed": changed, "structure": _editor(conn, v, b)}
