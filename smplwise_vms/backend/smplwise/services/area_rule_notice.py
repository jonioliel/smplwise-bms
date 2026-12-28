"""AREA-RULE-NOTICE-2830: the one notice to the administrators after the upgrade - to how many people the mark on the map opens a device whose area
belongs to a place that is denied to them (services/building_scope.area_rule), and how many devices these are."""
from __future__ import annotations

import sqlite3
from copy import copy
from dataclasses import replace

from ..db import get_setting, set_setting
from ..rbac import Principal, authorize
from . import building_scope, door_authority, ha_scope, intercom_doors
from .place_guard import Reach

TOLD = "access.area_rule_told"  # settings: the administrators were told after the upgrade, or there was nothing to tell
SOURCE = "access.area_rule"


Opened = set[tuple[str, str, str]]  # (person, permission, device)


def opened(conn: sqlite3.Connection, older: bool = False, *, dev_mode: bool = False) -> Opened:
    """What the upgrade adds. Only while the mapping counts and the mark decides: before, the area of a marked device kept it from a holder of the
    whole installation, and an intercom door from every kind of holder. An earlier release than 2.82 (`older`) judged the doors alone by the area."""
    from .notify_visibility import active_principals

    out: Opened = set()
    if not building_scope.mapping_reach_on(conn) or building_scope.area_rule(conn) != "map":
        return out
    live = {r[0] for r in conn.execute("SELECT entity_id FROM ha_entities WHERE removed_at IS NULL AND disabled = 0")}
    source = {r["id"]: r["source"] for r in conn.execute("SELECT id, source FROM users")}
    for who in active_principals(conn):
        reach = Reach(conn, who)
        hit = set() if older else _devices(conn, reach)
        if door_authority.UNLOCK in reach.floors:
            hit |= {(door_authority.UNLOCK, e) for e in _doors(conn, replace(who, source=source.get(who.user_id) or "ingress"), dev_mode)}
        out |= {(who.user_id, permission, e) for permission, e in hit if e in live}
    return out


def kept(conn: sqlite3.Connection, now: Opened, older: bool = False, *, dev_mode: bool = False) -> Opened:
    """AREA-RULE-DOORS-2830: what the mark would open too, had the setting about the doors said so. Asked inside a savepoint: nothing of it stays."""
    if not building_scope.doors_by_area(conn):
        return set()
    conn.execute("SAVEPOINT area_rule_doors")
    try:
        set_setting(conn, building_scope.DOORS_RULE_KEY, "map")
        return opened(conn, older, dev_mode=dev_mode) - now
    finally:
        conn.execute("ROLLBACK TO area_rule_doors")
        conn.execute("RELEASE area_rule_doors")


def _devices(conn: sqlite3.Connection, reach: Reach) -> set[tuple[str, str]]:
    out: set[tuple[str, str]] = set()
    for permission, (_wide, floors) in reach.floors.items():
        if not floors.everywhere or not floors.mapped_out:
            continue  # whoever holds single places had these devices by the mark before
        was = copy(floors)
        was.area_out = floors.mapped_out
        was.through = {}  # empty first: a group that is out is not asked about its members
        if permission in ha_scope.OPERATE:
            was.through = ha_scope._groups_out(conn, was)
        placed = reach.placed(permission)
        out |= {(permission, e) for e in {*was.mapped_out, *was.through} if reach.concerns(permission, e)
                and ha_scope.entity_visible(False, floors, placed, e) and not ha_scope.entity_visible(False, was, placed, e)}
    return out


def _doors(conn: sqlite3.Connection, who: Principal, dev_mode: bool) -> set[str]:
    """The intercom doors he may open now although their area belongs to a denied place."""
    out: set[str] = set()
    for row in intercom_doors.map_rows(conn):
        eid = row["entity_id"]
        _targets, _shared, by_area = door_authority._entity_targets(conn, eid, True)
        if any(authorize(conn, who, door_authority.UNLOCK, t).reason == "explicit_deny" for t in by_area) and door_authority.check(
                conn, who, row["config_entry_id"], int(row["physical_index"]), entity_id=eid, dev_mode=dev_mode).allowed:
            out.add(eid)
    return out


def tell_after_upgrade(conn: sqlite3.Connection, older: bool = False, *, dev_mode: bool = False) -> int:
    """Once in an installation, and only when somebody got something. It says how many, never who or which. A door he may see now and still not open
    counts as a device he sees; whoever only had a door kept closed is not counted."""
    from . import notify

    if get_setting(conn, TOLD):
        return 0
    now = opened(conn, older, dev_mode=dev_mode)
    people = {who for who, _permission, _device in now}
    if people:
        doors = kept(conn, now, older, dev_mode=dev_mode)
        params = {"number": len(people), "devices": len({e for _who, _permission, e in now}), "doors": len({e for _who, _permission, e in doors})}
        notify.emit(conn, notify.Signal(SOURCE, "system", "area_rule", params=params, link="#/system/diagnostics?tab=buildings"))
    set_setting(conn, TOLD, "1")
    return len(people)
