"""PLACE-DENY-NOTICE-2830: the one notice to the administrators after the upgrade - how many people a denied floor, building or site takes devices from
by their area too (services/ha_scope), where that is new to them."""
from __future__ import annotations

import sqlite3
from copy import copy
from dataclasses import replace

from ..db import get_setting, set_setting
from ..rbac import Principal, authorize
from . import building_scope, door_authority, ha_scope, intercom_doors
from .place_guard import Reach

TOLD = "access.place_deny_told"  # settings: the administrators were told after the upgrade, or there was nothing to tell
SOURCE = "access.place_deny"
FIRST_OF_2820 = 270  # the first migration of 2.82: applied at this start = the installation comes from an earlier release


def people(conn: sqlite3.Connection, older: bool = False, *, dev_mode: bool = False) -> set[str]:
    """Those from whom the upgrade takes a device or a group of devices. From 2.82: what belongs to a denied place by its area alone, and a group with
    such a member, unless the mapping counted (then it was so before). From an earlier release (`older`), where a deny on a place took nothing from
    a holder of the whole installation and no group followed its members: every device of the place and every such group. A door that he opened by the permission on
    its station counts as well."""
    from .notify_visibility import active_principals

    if building_scope.mapping_reach_on(conn) and not older:
        return set()
    live = {r[0] for r in conn.execute("SELECT entity_id FROM ha_entities WHERE removed_at IS NULL AND disabled = 0")}
    source = {r["id"]: r["source"] for r in conn.execute("SELECT id, source FROM users")}
    out: set[str] = set()
    for who in active_principals(conn):
        reach = Reach(conn, who)
        if door_authority.UNLOCK in reach.floors and _doors(conn, replace(who, source=source.get(who.user_id) or "ingress"), dev_mode) & live:
            out.add(who.user_id)
            continue
        for permission, (_wide, floors) in reach.floors.items():
            was = copy(floors)
            was.mapped_out = was.area_out = frozenset()
            if older and floors.everywhere:
                was.denied = frozenset()
            was.through = {}  # empty first: a group that is out is not asked about its members
            if floors.through and not older:
                was.through = ha_scope._groups_out(conn, was)
            placed = reach.placed(permission)
            if any(reach.concerns(permission, e) and ha_scope.entity_visible(False, was, placed, e) and not ha_scope.entity_visible(False, floors, placed, e)
                   for e in {*floors.mapped_out, *floors.through, *(placed if older else ())} & live):
                out.add(who.user_id)
                break
    return out


def _doors(conn: sqlite3.Connection, who: Principal, dev_mode: bool) -> set[str]:
    """The intercom doors that he opened by the permission on their station, and that a denied place keeps from him now by their area alone. While the
    mapping counts it kept them from him before too."""
    if building_scope.mapping_reach_on(conn):
        return set()

    def denied(targets: list[tuple[str, str]]) -> bool:
        return any(authorize(conn, who, door_authority.UNLOCK, t).reason == "explicit_deny" for t in targets)

    out: set[str] = set()
    for row in intercom_doors.map_rows(conn):
        eid, station = row["entity_id"], row["config_entry_id"]
        targets, shared, by_area = door_authority._entity_targets(conn, eid, True)
        if not denied(by_area) or denied(targets + shared) or not authorize(conn, who, door_authority.DOOR_OPEN, (door_authority.STATION, station)).allowed:
            continue
        if door_authority.check(conn, who, station, int(row["physical_index"]), entity_id=eid, dev_mode=dev_mode).reason == "explicit_deny":
            out.add(eid)
    return out


def tell_after_upgrade(conn: sqlite3.Connection, older: bool = False, *, dev_mode: bool = False) -> int:
    """Once in an installation. It says how many, never who."""
    from . import notify

    if get_setting(conn, TOLD):
        return 0
    n = len(people(conn, older, dev_mode=dev_mode))
    if n:
        notify.emit(conn, notify.Signal(SOURCE, "system", "place_deny", params={"number": n}, link="#/system/access"))
    set_setting(conn, TOLD, "1")
    return n
