"""FIX-MH5-2573 (fifth deep review MH5-01): a lighting circuit's switch is the second way to place an HA entity on a floor.

A circuit of a published structure counts as a placement of its switch on the floor (geometry_store.circuit_switches ->
ha_scope.placements): every floor reader then sees the switch's state and every floor device-control holder switches it.
The rule FIX-SA4-2572 put on pins (services/access.entity_placement_allowed, owner decision a) therefore applies here too:
a switch that is not already on this floor (pinned here, or the switch of a circuit this floor has published) is placed only
when it exists in the device catalogue and the editor holds placement.edit on a floor it is on now (its anchors and the
floors whose published circuits it switches), with no explicit deny (placement.edit or map.read) on any of them; a switch
placed nowhere only by an installation-wide placement.edit holder. Checked at save (only switches the save adds or
changes), at publish, at a restore from the archive and at a package import; a refusal is an audited 403 naming the circuits.
AREA-RULE-2830: a switch whose area is denied to the editor and that stands on no floor of his is refused as well (ha_scope.area_kept).
Circuits that were already published stay (no silent removal of what the site runs today).
"""
from __future__ import annotations

import sqlite3
from typing import Any, Iterable, Mapping

from ..rbac import INSTALLATION, Principal, authorize
from . import geometry_store
from . import plan_geometry as pg

TEXT_HE = "מעגל תאורה יכול להפעיל רק מפסק שמוצב בקומה הזו, או מפסק שיש לך הרשאת עריכת מיקום במקום שבו הוא נמצא עכשיו (או בכל המערכת). המעגלים שסומנו לא נשמרו."


def circuit_switch_of(c: Any) -> str | None:
    sw = c.get("switch_entity_id") if isinstance(c, Mapping) else None
    return sw if isinstance(sw, str) and pg.SWITCH_RE.match(sw) else None


def _switches(doc: Mapping[str, Any] | None) -> dict[str, str]:
    """circuit id -> switch entity id, for the well-formed circuits of a document (a malformed one is the validator's)."""
    out: dict[str, str] = {}
    for c in (doc or {}).get("circuits") or []:
        sw = circuit_switch_of(c)
        if sw is not None and isinstance(c.get("id"), str):
            out[c["id"]] = sw
    return out


def _anchor_floors(conn: sqlite3.Connection, entity_id: str) -> set[str]:
    from .access import entity_anchor_floors

    return entity_anchor_floors(conn, entity_id)


def _area_kept(conn: sqlite3.Connection, principal: Principal) -> frozenset[str]:
    from .ha_scope import area_kept

    return area_kept(conn, principal)


def published_here(conn: sqlite3.Connection, floor_id: str) -> set[str]:
    """The switches the floor's published structure already places on it."""
    return {eid for eid, floors in geometry_store.circuit_switches(conn).items() if floor_id in floors}


def refusal(conn: sqlite3.Connection, principal: Principal, floor_id: str | None, entity_id: str,
            here: set[str] | None = None, circuits: Mapping[str, list[str]] | None = None, kept: frozenset[str] | None = None) -> str | None:
    """None = the switch may be placed on `floor_id` by this principal; else the reason (`unknown_entity`,
    `entity_placement_required`). `floor_id` None = a floor with nothing of its own to exempt (the shared-room route)."""
    if floor_id is not None:
        if entity_id in (here if here is not None else published_here(conn, floor_id)):
            return None
        if floor_id in _anchor_floors(conn, entity_id):
            return None
    if entity_id in (_area_kept(conn, principal) if kept is None else kept):
        return "entity_placement_required"
    sw_floors = (circuits if circuits is not None else geometry_store.circuit_switches(conn)).get(entity_id) or []
    floors = (_anchor_floors(conn, entity_id) | set(sw_floors)) - ({floor_id} if floor_id else set())
    for fid in floors:
        for perm in ("placement.edit", "map.read"):
            if authorize(conn, principal, perm, ("floor", fid)).reason == "explicit_deny":
                return "entity_placement_required"
    if authorize(conn, principal, "placement.edit", INSTALLATION).allowed:
        return None  # installation-wide: as an unanchored pin (an entity the catalogue does not list yet included)
    if conn.execute("SELECT 1 FROM ha_entities WHERE entity_id = ? AND removed_at IS NULL", (entity_id,)).fetchone() is None:
        return "unknown_entity"
    if floors and any(authorize(conn, principal, "placement.edit", ("floor", fid)).allowed for fid in sorted(floors)):
        return None
    return "entity_placement_required"


def refused_circuits(conn: sqlite3.Connection, principal: Principal, floor_id: str, doc: Mapping[str, Any] | None,
                     before: Iterable[Mapping[str, Any] | None] = ()) -> list[dict[str, str]]:
    """The circuits of `doc` whose switch this principal may not place on the floor. A circuit whose switch is the same as in
    one of the `before` documents (the stored draft at a save) is not judged again here - the publish judges it."""
    kept: set[tuple[str, str]] = set()
    for b in before:
        kept |= set(_switches(b).items())
    todo = [(cid, sw) for cid, sw in _switches(doc).items() if (cid, sw) not in kept]
    if not todo:
        return []
    here = published_here(conn, floor_id)
    circuits = geometry_store.circuit_switches(conn)
    area = _area_kept(conn, principal)
    out = []
    for cid, sw in todo:
        why = refusal(conn, principal, floor_id, sw, here, circuits, area)
        if why is not None:
            out.append({"circuit_id": cid, "switch_entity_id": sw, "reason": why})
    return out
