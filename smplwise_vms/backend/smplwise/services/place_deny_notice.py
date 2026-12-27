"""PLACE-DENY-NOTICE-2830: the one notice to the administrators after the upgrade - how many people a denied floor, building or site takes devices from
by their area too (services/ha_scope), where that is new to them."""
from __future__ import annotations

import sqlite3
from copy import copy

from ..db import get_setting, set_setting
from . import building_scope, ha_scope
from .place_guard import Reach

TOLD = "access.place_deny_told"  # settings: the administrators were told after the upgrade, or there was nothing to tell
SOURCE = "access.place_deny"
FIRST_OF_2820 = 270  # the first migration of 2.82: applied at this start = the installation comes from an earlier release


def people(conn: sqlite3.Connection, older: bool = False) -> set[str]:
    """Those from whom the upgrade takes a device or a group of devices. From 2.82: what belongs to a denied place by its area alone, and a group with
    such a member, unless the mapping counted (then it was so before). From an earlier release (`older`), where a deny on a place took nothing from
    a holder of the whole installation and no group followed its members: every device of the place and every such group."""
    from .notify_visibility import active_principals

    if building_scope.mapping_reach_on(conn) and not older:
        return set()
    live = {r[0] for r in conn.execute("SELECT entity_id FROM ha_entities WHERE removed_at IS NULL AND disabled = 0")}
    out: set[str] = set()
    for who in active_principals(conn):
        reach = Reach(conn, who)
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


def tell_after_upgrade(conn: sqlite3.Connection, older: bool = False) -> int:
    """Once in an installation. It says how many, never who."""
    from . import notify

    if get_setting(conn, TOLD):
        return 0
    n = len(people(conn, older))
    if n:
        notify.emit(conn, notify.Signal(SOURCE, "system", "place_deny", params={"number": n}, link="#/system/access"))
    set_setting(conn, TOLD, "1")
    return n
