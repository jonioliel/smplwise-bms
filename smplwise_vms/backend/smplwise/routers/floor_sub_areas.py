"""FLOOR-SUBAREAS-2850: the screen that divides a floor of the home platform into sub-areas (services/floor_sub_areas.py; docs/changes/
FLOOR-SUBAREAS-2850.md). The floors of the platform belong to no site of ours, so whoever may configure the content of every site divides them - the
rule of the multi-building switch (routers/home_mapping.py) - and of every floor of the map that the places stand on (building_scope.PlaceScopes). Nothing is written to the platform itself. Everybody else reads a sub-area only beside a
room of an answer he gets anyway."""
from __future__ import annotations

import sqlite3
from collections.abc import Iterable
from typing import Annotated, Any

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from ..audit import audit
from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn
from ..errors import forbidden
from ..rbac import Principal, audited_refusal, require
from ..services import building_scope, page_access, page_routes
from ..services import floor_sub_areas as svc
from ..services.place_rights import PlaceRights, every_site
from ..wire import floor_sub_areas as W
from ..wire import wire
from ._common import rid as _rid
from .catalog import P_CONTENT

router = APIRouter()

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=svc.NAME_MAX)]
Id = Annotated[str, StringConstraints(min_length=1, max_length=120)]


class SubAreaIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    floor_id: Id
    name: Name


class SubAreaChangeIn(BaseModel):
    """`position`: its new place in the order of the floor, from 0. `floor_id`: only for a sub-area whose floor is gone."""
    model_config = ConfigDict(extra="forbid")
    name: Name | None = None
    position: int | None = Field(default=None, ge=0, le=10_000)
    floor_id: Id | None = None


class RoomsIn(BaseModel):
    """`sub_area_id` null: out of any sub-area."""
    model_config = ConfigDict(extra="forbid")
    sub_area_id: Id | None
    area_ids: list[Id] = Field(min_length=1, max_length=1000)


class RoomsSeenIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    area_ids: list[Id] = Field(min_length=1, max_length=1000)


def _require_edit(conn: sqlite3.Connection, principal: Principal) -> None:
    for scope in every_site(conn):
        require(conn, principal, P_CONTENT, scope)


def _require_places(conn: sqlite3.Connection, principal: Principal, places: Iterable[tuple[str, str]]) -> None:
    """Asked after `_require_edit` and before anything of the places is read or written."""
    of = building_scope.PlaceScopes(conn).of
    for scope in sorted({s for place in places for s in of(*place)}):
        require(conn, principal, P_CONTENT, scope)


def _may(conn: sqlite3.Connection, principal: Principal) -> svc.May:
    """The same question without a refusal: what the person is told of."""
    return PlaceRights(conn, principal, P_CONTENT)


def _require_sub_area(conn: sqlite3.Connection, principal: Principal, sub_area_id: str) -> None:
    """Its floor and every room it keeps. One that he sees in part is refused in words that say so, and name nothing."""
    if svc.other_rooms(conn, sub_area_id, _may(conn, principal)):
        raise audited_refusal(conn, principal, forbidden("בתת האזור הזה יש גם חדרים שאין לך הרשאה לנהל. מי שמנהל את כל הקומות יכול לשנות אותו."), action=P_CONTENT, resource_type="sub_area", resource_id=sub_area_id)
    _require_places(conn, principal, svc.places_of(conn, sub_area_id))


def _require_rooms(conn: sqlite3.Connection, principal: Principal, area_ids: list[str], sub_area_id: str | None) -> None:
    """The rooms, the floor they go to, and the floors of the sub-areas that keep them: a room that he sees may still be kept by one that he does not."""
    _require_places(conn, principal, [("area", a) for a in sorted(set(area_ids))] + (svc.places_of(conn, sub_area_id)[:1] if sub_area_id else []))
    may = _may(conn, principal)
    if not all(may(*p) for p in svc.places_of_rooms(conn, area_ids, sub_area_id)):
        raise audited_refusal(conn, principal, forbidden("אחד החדרים שסימנת עדיין רשום בקומה שאין לך הרשאה לנהל. שום חדר לא הועבר."), action=P_CONTENT, resource_type="sub_area", resource_id=sub_area_id or "*")


def _require_name(conn: sqlite3.Connection, principal: Principal, floor_id: str, name: str, may: svc.May) -> None:
    if svc.hidden_name(conn, floor_id, name, may):
        raise audited_refusal(conn, principal, forbidden(permission=P_CONTENT), action=P_CONTENT, resource_type="ha_floor", resource_id=floor_id)


def _wrote(conn: sqlite3.Connection, principal: Principal, request: Request, action: str, sub_area_id: str | None, details: dict[str, Any]) -> None:
    audit(conn, actor=principal, action=f"home.sub_area.{action}", decision="allowed", resource_type="sub_area", resource_id=sub_area_id or "*", request_id=_rid(request), details=details)


@router.get("/sub-areas", **wire(W.SubAreas))
def list_sub_areas(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    _require_edit(conn, principal)
    return svc.overview(conn, _may(conn, principal))


@router.post("/sub-areas", status_code=201, **wire(W.SubAreaRef))
def create_sub_area(body: SubAreaIn, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    _require_edit(conn, principal)
    _require_places(conn, principal, [("floor", body.floor_id)])
    _require_name(conn, principal, body.floor_id, body.name, _may(conn, principal))
    sid = svc.create(conn, body.floor_id, body.name, principal.user_id)
    _wrote(conn, principal, request, "create", sid, {"name": body.name, "floor_id": body.floor_id})
    return {"sub_area_id": sid, "name": body.name}


@router.put("/sub-areas/rooms", **wire(W.SubAreaRoomsMoved))
def move_rooms(body: RoomsIn, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """All of them or none."""
    _require_edit(conn, principal)
    _require_rooms(conn, principal, body.area_ids, body.sub_area_id)
    moved = svc.move(conn, body.sub_area_id, body.area_ids, principal.user_id)
    _wrote(conn, principal, request, "rooms", body.sub_area_id, {"rooms": moved, "area_ids": body.area_ids[:50]})
    return {"moved": moved}


@router.post("/sub-areas/detached/seen", **wire(W.SubAreaRoomsSeen))
def detached_seen(body: RoomsSeenIn, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """The message about rooms that left their floor was read. Nothing is taken out of a sub-area; a room that comes back and leaves again is told again."""
    _require_edit(conn, principal)
    _require_places(conn, principal, svc.places_of_rooms(conn, body.area_ids))
    n = svc.seen(conn, body.area_ids)
    _wrote(conn, principal, request, "detached_seen", None, {"rooms": n, "area_ids": body.area_ids[:50]})
    return {"seen": n}


@router.patch("/sub-areas/{sub_area_id}", **wire(W.SubAreaRef))
def change_sub_area(sub_area_id: str, body: SubAreaChangeIn, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """The home gives it a name; where it stands is the settings' own, as the rest of the division."""
    _require_edit(conn, principal)
    if body.floor_id is not None or body.position is not None:
        page_access.enforce(conn, principal, page_routes.API_PREFIX + "/sub-areas", _rid(request))
    _require_sub_area(conn, principal, sub_area_id)
    _require_places(conn, principal, [("floor", body.floor_id)] if body.floor_id else [])
    to, may = body.model_dump(exclude_none=True), _may(conn, principal)
    if body.name or body.floor_id:
        floor_id, name = svc.named(conn, sub_area_id)
        _require_name(conn, principal, body.floor_id or floor_id, body.name or name, may)
    before = svc.change(conn, sub_area_id, principal.user_id, **to, may=may)
    _wrote(conn, principal, request, "change", sub_area_id, {"before": {"name": before["name"], "floor_id": before["floor_id"]}, "after": to})
    return {"sub_area_id": sub_area_id, "name": body.name or before["name"]}


@router.delete("/sub-areas/{sub_area_id}", **wire(W.SubAreaOk))
def delete_sub_area(sub_area_id: str, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Its rooms stay, in no sub-area."""
    _require_edit(conn, principal)
    _require_sub_area(conn, principal, sub_area_id)
    before = svc.remove(conn, sub_area_id)
    _wrote(conn, principal, request, "delete", sub_area_id, {"name": before["name"], "floor_id": before["floor_id"]})
    return {"ok": True}
