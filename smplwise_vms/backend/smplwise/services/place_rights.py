"""RENAME-PLACES-2860: whether a person may configure what a floor or a room of the home platform is called and how it is divided. The floors of the
platform belong to no site of ours, so it takes the permission on every site, and on every floor of the map the place stands on. The routes that
write ask through this (routers/place_names.py, routers/floor_sub_areas.py) and so do the answers that say where a new name is offered."""
from __future__ import annotations

import sqlite3
from typing import Any

from ..rbac import INSTALLATION, Evaluator, Principal
from . import building_scope, floor_sub_areas, page_access, place_names
from .home_mapping_store import live_site_ids


def every_site(conn: sqlite3.Connection) -> list[tuple[str, str]]:
    return [("site", s) for s in live_site_ids(conn)] or [INSTALLATION]


class PlaceRights:
    """`rights("floor" | "area", id)`: the permission on every floor of the map the place stands on. One answer per scope in one request."""

    def __init__(self, conn: sqlite3.Connection, principal: Principal, permission: str) -> None:
        self.conn, self.who, self.permission = conn, Evaluator(conn, principal), permission
        self._scopes: building_scope.PlaceScopes | None = None
        self._held: dict[tuple[str, str], bool] = {}

    def holds(self, scope: tuple[str, str]) -> bool:
        if scope not in self._held:
            self._held[scope] = self.who.authorize(self.permission, scope).allowed
        return self._held[scope]

    def _of(self) -> building_scope.PlaceScopes:
        if self._scopes is None:
            self._scopes = building_scope.PlaceScopes(self.conn)
        return self._scopes

    def __call__(self, kind: str, place_id: str) -> bool:
        return all(self.holds(s) for s in self._of().of(kind, place_id))

    def names(self, kind: str, place_id: str) -> bool:
        """May he name it: the question of routers/place_names.py."""
        return all(self.holds(s) for s in self._of().of_name(kind, place_id))

    def everywhere(self) -> bool:
        return all(self.holds(s) for s in every_site(self.conn))


def offer_names(conn: sqlite3.Connection, principal: Principal, permission: str, floors: list[dict[str, Any]]) -> None:
    """`can_rename` on the floors, the sub-areas and the rooms of an answer, where this person may give a new name; nothing at all elsewhere."""
    may = PlaceRights(conn, principal, permission)
    if not may.everywhere() or not page_access.routes_open(conn, principal, ["/place-names"]):  # the pages that give a name; a sub-area's too
        return
    known, whole = place_names.known(conn), floor_sub_areas.whole(conn, may)
    for f in floors:
        rows = [("floor", f["floor_id"], f)] if "floor_id" in f else []
        for kind, pid, row in rows + [("area", a["area_id"], a) for a in f["areas"]]:
            if (kind, pid) in known and may.names(kind, pid):
                row["can_rename"] = True
        for s in f.get("sub_areas", ()):
            if s["sub_area_id"] in whole:
                s["can_rename"] = True
