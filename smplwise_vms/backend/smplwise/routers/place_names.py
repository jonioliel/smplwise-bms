"""RENAME-PLACES-2860: a name of our own for a floor or a room of the home platform (services/place_names.py; docs/changes/RENAME-PLACES-2860.md). The
floors of the platform belong to no site of ours, so whoever may configure the content of every site names them - the rule of the sub-areas. Nothing is
written to the platform itself."""
from __future__ import annotations

import sqlite3
from typing import Annotated, Any

from fastapi import APIRouter, BackgroundTasks, Depends, Request
from fastapi.exceptions import RequestValidationError
from pydantic import AfterValidator, BaseModel, BeforeValidator, ConfigDict, StringConstraints, model_validator

from ..audit import audit
from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn
from ..db import now_iso
from ..errors import conflict
from ..rbac import Principal, authorize, require
from ..services import building_scope, catalog_store, ha_sync, page_access, page_routes, place_guard, zones_store
from ..services import place_names as svc
from ..wire import place_names as W
from ..wire import wire
from ._common import rid as _rid
from .catalog import P_CONTENT
from .floor_sub_areas import _require_edit

router = APIRouter()


Name = Annotated[str, StringConstraints(min_length=1, max_length=svc.NAME_MAX), BeforeValidator(lambda v: svc.clean(v) if isinstance(v, str) else v)]
# The name the map had stays as it was written, with its direction signs; one with nothing to see is no name.
MapName = Annotated[str, StringConstraints(strip_whitespace=True), AfterValidator(lambda v: v if svc.clean(v) else "")]
# The editor of the map (routers/catalog.py FloorPatch, routers/zones.py ZonePatch): its route, and the shortest and longest name it takes. A room may have none.
EDITOR = {"floor": ("/floors", 1, 120), "area": ("/zones", 0, 80)}


class PlaceNameIn(BaseModel):
    """`name` null: the platform's own name again. `with_map`: the linked floor or room of the map takes the name too, or `map_name`: the one it had,
    when a change is taken back."""
    model_config = ConfigDict(extra="forbid")
    name: Name | None
    with_map: bool = False
    map_name: MapName | None = None

    @model_validator(mode="after")
    def _of_the_map(self) -> PlaceNameIn:
        if self.map_name is not None and not self.with_map:
            raise ValueError("map_name goes with with_map")
        return self


def _require_place(conn: sqlite3.Connection, principal: Principal, kind: svc.Kind, place_id: str) -> None:
    """Every site, and every floor of ours the place, or a room of an unlinked floor, stands on. Asked before anything of the place is read."""
    _require_edit(conn, principal)
    for scope in building_scope.name_scopes(conn, kind, place_id):
        require(conn, principal, P_CONTENT, scope)


def _doc(conn: sqlite3.Connection, principal: Principal, kind: svc.Kind, place_id: str) -> dict[str, Any]:
    p, m = svc.read(conn, kind, place_id), svc.on_map(conn, kind, place_id)
    if m is not None and not page_access.routes_open(conn, principal, [EDITOR[kind][0]]):
        m = None
    if m is not None and kind == "area" and not authorize(conn, principal, "placement.edit", ("floor", m["floor_id"])).allowed:
        m = None
    return {**p, "map": {"name": m["name"], "place": m["place"], "together": bool(m["alone"]) and m["name"] == p["name"]} if m else None}


@router.get("/place-names/{kind}/{place_id}", **wire(W.PlaceName))
def read_place_name(kind: svc.Kind, place_id: str, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    _require_place(conn, principal, kind, place_id)
    return _doc(conn, principal, kind, place_id)


@router.put("/place-names/{kind}/{place_id}", **wire(W.PlaceName))
def give_place_name(kind: svc.Kind, place_id: str, body: PlaceNameIn, request: Request, background: BackgroundTasks, principal: Principal = Depends(current_principal),
                    conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """The place and the map: both or none."""
    _require_place(conn, principal, kind, place_id)
    route, shortest, longest = EDITOR[kind]
    if body.map_name is not None and not shortest <= len(body.map_name) <= longest:
        raise RequestValidationError([{"type": "value_error", "loc": ("body", "map_name"), "msg": f"{shortest} to {longest} characters", "input": body.map_name}])
    if body.with_map:
        page_access.enforce(conn, principal, page_routes.API_PREFIX + route, _rid(request), method="PATCH")
    svc.read(conn, kind, place_id)
    linked = _linked(conn, principal, kind, place_id) if body.with_map else None  # before anything is written: a refusal commits what was
    guard = place_guard.PlaceGuard(conn, principal)
    before, after, source = svc.give(conn, kind, place_id, body.name, principal.user_id)
    there = after if body.map_name is None else body.map_name
    if linked is not None and kind == "floor":
        catalog_store.patch_row(conn, "floors", linked["id"], {"name": there}, now_iso())
    elif linked is not None:
        zones_store.patch_zone(conn, linked["id"], {"name": there, "revision": linked["revision"] + 1, "updated_at": now_iso()})
    guard.check()
    if linked is not None:
        on = "floor" if kind == "floor" else "zone"
        audit(conn, actor=principal, action=f"{on}.update", decision="allowed", resource_type=on, resource_id=linked["id"], request_id=_rid(request),
              details={"name": there, "before": linked["name"], "via": "home.place"})
    audit(conn, actor=principal, action="home.place.rename" if after != source else "home.place.rename_reset", decision="allowed", resource_type=f"ha_{kind}", resource_id=place_id,
          request_id=_rid(request), details={"before": before, "after": after, "source": source, "with_map": body.with_map})
    background.add_task(_told)
    return _doc(conn, principal, kind, place_id)


def _linked(conn: sqlite3.Connection, principal: Principal, kind: svc.Kind, place_id: str) -> dict[str, Any]:
    m = svc.on_map(conn, kind, place_id)
    if m is None:
        raise conflict("place_not_on_map", "המקום לא מקושר למקום אחד במפה. השם לא שונה.")
    if kind == "area":
        require(conn, principal, "placement.edit", ("floor", m["floor_id"]))
    return m


def _told() -> None:
    """The open screens read the places again, as after a refresh that changed them."""
    ha_sync.STATE.last_structure_at = now_iso()
    ha_sync.publish({"type": "structure_changed", "reason": "names", "changed": True, "last_registry_at": ha_sync.STATE.last_registry_at})
