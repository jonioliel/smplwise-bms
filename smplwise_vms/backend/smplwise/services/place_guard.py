"""PLACE-GUARD-2830: nobody moves a device, an area or a floor out of a place that is denied to him into his own reach.

One comparison for every write that changes where something stands: what a deny on a place keeps from the person who writes, before the
write and after it (`Reach`, judged by services/ha_scope like every request). A write that would hand him something of it is rolled back
and refused with an audited 403; every other write goes on as it was, and a person without such a deny is never asked anything.

Usage: `guard = PlaceGuard(conn, principal)` after the route's own checks and before its first write, `guard.check()` after the last one and
before the audit row (building_scope.RemapGuard does both for the mapping writes). `would_free` asks the same about a write that is made
outside the database, `mark_frees` about a mark that is only drawn (a circuit in a draft)."""
from __future__ import annotations

import sqlite3
from copy import copy
from typing import Any, Callable

from ..errors import ApiError
from ..rbac import INSTALLATION, Evaluator, Principal, authorize
from . import ha_scope

TEXT_HE = "השינוי הזה היה פותח לך משהו שהגישה אליו חסומה לך, ולכן לא נשמר. מי שיש לו גישה לשם יכול לעשות אותו."
REASON = "place_kept"

# the permissions that are judged by where a device stands (the callers of ha_scope.visible_floors)
SEEN = frozenset({"entity.state.read", "devices.read", "events.read", "events.ack", "alarm.view", "media.read", "water.view", "water.ack",
                  "schedule.view", "schedule.manage", "automation.manage", "scene.manage", "script.run", "script.manage"})
JUDGED = tuple(sorted(SEEN | ha_scope.OPERATE))
_ROWS = {"alarm": "SELECT entity_id FROM ha_entities WHERE domain = 'alarm_control_panel'",
         "media": "SELECT entity_id FROM ha_entities WHERE domain IN ('media_player', 'remote')",
         "door": "SELECT entity_id FROM ha_entities WHERE domain = 'lock' UNION SELECT entity_id FROM intercom_door_map",
         "water": "SELECT source_ref FROM water_meters"}


class Reach:
    """For every permission that a deny on a place takes from this person: what he reaches with it now, and what the deny keeps from him."""

    def __init__(self, conn: sqlite3.Connection, principal: Principal) -> None:
        self.conn = conn
        who = Evaluator(conn, principal)
        self.floors: dict[str, tuple[bool, ha_scope.FloorSet]] = {}
        for permission in JUDGED:
            who.authorize(permission, INSTALLATION)
            if ha_scope._denied_somewhere(who, permission):
                self.floors[permission] = ha_scope.visible_floors(conn, principal, permission)
        self._placed: ha_scope.Placements = ha_scope.placements(conn) if self.floors else {}
        self._own: ha_scope.Placements | None = None
        self._of: dict[str, frozenset[str]] = {}

    def placed(self, permission: str) -> ha_scope.Placements:
        """The alarm goes by an entity's own places; a shared room widens nobody's alarm permission."""
        if not permission.startswith("alarm."):
            return self._placed
        if self._own is None:
            self._own = ha_scope.own_placements(self.conn)
        return self._own

    def concerns(self, permission: str, entity_id: str) -> bool:
        """Whether the permission is about this device at all: the alarm's of the alarm's own rows, the media's of players, unlocking of doors and
        the water's of its meters. Everything else is about every device."""
        kind = permission.split(".", 1)[0]
        if kind not in _ROWS:
            return True
        if kind not in self._of:
            rows = {r[0] for r in self.conn.execute(_ROWS[kind])}
            if kind == "alarm":
                from . import alarm

                rows |= alarm.managed_controls(self.conn)
            self._of[kind] = frozenset(rows)
        return entity_id in self._of[kind]

    def kept(self) -> dict[str, frozenset[str]]:
        out: dict[str, frozenset[str]] = {}
        for permission, (_wide, floors) in self.floors.items():
            placed = self.placed(permission)
            hit = frozenset(e for e in {*placed, *floors.mapped_out, *floors.through} if self.concerns(permission, e) and ha_scope.barred(floors, placed, e))
            if hit:
                out[permission] = hit
        return out

    def sees(self, permission: str, entity_id: str) -> bool:
        wide, floors = self.floors.get(permission, (False, ha_scope.FloorSet()))
        return ha_scope.entity_visible(wide, floors, self.placed(permission), entity_id)


def _closed(conn: sqlite3.Connection, principal: Principal, floor_id: str) -> frozenset[str]:
    """The permissions a deny takes from him on this floor, of every kind: a floor carries its cameras, plans and rooms along."""
    who = Evaluator(conn, principal)
    who.authorize(JUDGED[0], INSTALLATION)
    named = {p for b in who._bindings or () if b["effect"] == "deny" for p in who._role(b["role_id"])}
    return frozenset(p for p in named if who.authorize(p, ("floor", floor_id)).reason == "explicit_deny")


class PlaceGuard:
    """`floor_id`: a floor that this write moves as a whole."""

    def __init__(self, conn: sqlite3.Connection, principal: Principal, floor_id: str | None = None) -> None:
        self.conn, self.principal, self.floor_id = conn, principal, floor_id
        self.kept = Reach(conn, principal).kept()
        self.closed = _closed(conn, principal, floor_id) if floor_id else frozenset()
        self.on = bool(self.kept or self.closed)
        if self.on:
            conn.execute("SAVEPOINT place_guard")

    def freed(self) -> tuple[str, str | None] | None:
        """(permission, the device or None for the floor itself) of the first thing the write hands him; None = nothing."""
        for permission in sorted(self.closed):
            if authorize(self.conn, self.principal, permission, ("floor", self.floor_id)).allowed:
                return permission, None
        if self.kept:
            now = Reach(self.conn, self.principal)
            for permission, entities in sorted(self.kept.items()):
                for entity_id in sorted(entities):
                    if now.sees(permission, entity_id):
                        return permission, entity_id
        return None

    def undo(self) -> None:
        if self.on:
            self.conn.execute("ROLLBACK TO place_guard")
            self.conn.execute("RELEASE place_guard")

    def check(self) -> None:
        if not self.on:
            return
        hit = self.freed()
        if hit is None:
            self.conn.execute("RELEASE place_guard")
            return
        self.undo()
        refuse(self.conn, self.principal, *hit, floor_id=self.floor_id)


def refuse(conn: sqlite3.Connection, principal: Principal, permission: str, entity_id: str | None, *, floor_id: str | None = None) -> None:
    """The audited 403. The audit row names the place and the device; the answer names neither."""
    from ..audit import audit

    place = ha_scope.denied_place(conn, principal, permission, entity_id) if entity_id else ("floor", floor_id or "*")
    kind, place_id = place or INSTALLATION
    audit(conn, actor=principal, action=permission, decision="denied", resource_type=kind, resource_id=place_id, reason=REASON,
          details={"entity_id": entity_id} if entity_id else {"floor_id": floor_id})
    raise ApiError(403, "forbidden", TEXT_HE, details={"reason": REASON})


def would_free(conn: sqlite3.Connection, principal: Principal, write: Callable[[], Any]) -> None:
    """Before a write outside the database (an area of the home system): `write` makes the same change in the mirror, which is taken back here
    whatever the answer. Refuses like `PlaceGuard.check`."""
    guard = PlaceGuard(conn, principal)
    if not guard.on:
        return
    try:
        write()
        hit = guard.freed()
    finally:
        guard.undo()
    if hit is not None:
        refuse(conn, principal, *hit)


def mark_frees(conn: sqlite3.Connection, principal: Principal, entity_id: str, floor_id: str | None, reach: Reach | None = None) -> bool:
    """Whether a mark of the device on this floor would hand it to him, wherever the setting says that the area decides (AREA-RULE-2830): the
    setting may change later, and the mark stays. `floor_id` None = any floor. `reach`: for a caller that asks about many."""
    reach = reach or Reach(conn, principal)
    for permission, (_wide, floors) in reach.floors.items():
        placed = reach.placed(permission)
        by_mark = copy(floors)
        by_mark.area_out = frozenset()
        if not reach.concerns(permission, entity_id) or not ha_scope.barred(by_mark, placed, entity_id):
            continue
        for here in (floors if floor_id is None else {floor_id} & floors):
            if ha_scope.entity_visible(False, by_mark, {entity_id: [*placed.get(entity_id, []), {"floor_id": here}]}, entity_id):
                return True
    return False
