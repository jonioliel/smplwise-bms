"""RENAME-PLACES-2860 (owner request 29.12): a name of our own for a floor or a room of the home platform. Nothing is written to the platform.

The names are kept by id (migration 0285) and decided here only: `settle` puts them on the mirror of the platform (`ha_floors`, `ha_areas`, and the
names beside the devices in `ha_entities`), at the end of every write of its lists and when a name is given. So everything that reads the mirror
shows our name with no change of its own. Whatever is worked out from a name (the protection of switches, the mapping assistant, the floor of a
meter) reads the platform's own: `COALESCE(source_name, name)`."""
from __future__ import annotations

import re
import sqlite3
import unicodedata
from typing import Any, Literal

from ..db import now_iso
from ..errors import conflict, not_found

Kind = Literal["floor", "area"]
NAME_MAX = 60
# Signs with nothing to see that are not control or direction signs: joiners, letters that fill a place, the empty braille cell, the choice of a form.
_BLANK = " \u034f\u115f\u1160\u17b4\u17b5\u2800\u3164\uffa0" + "".join(map(chr, range(0xFE00, 0xFE10)))
_TABLES: dict[str, tuple[str, str]] = {"floor": ("ha_floors", "floor_id"), "area": ("ha_areas", "area_id")}
_BESIDE = (("ha_areas", "area_id", "area_id", "area_name"), ("ha_floors", "floor_id", "ha_floor_id", "ha_floor_name"))


def clean(name: str) -> str:
    """One space between words, and no sign that nobody can see (control and direction signs). Empty when nothing of the name is seen."""
    out = " ".join("".join(ch for ch in " ".join(name.split()) if unicodedata.category(ch) not in ("Cc", "Cf")).split())
    return out if out.strip(_BLANK) else ""


def shown(conn: sqlite3.Connection, kind: Kind, listing: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """The platform's list as we show it: what the devices are written by, so none of them says the other name for a moment during a refresh."""
    ours = dict(conn.execute("SELECT place_id, name FROM place_names WHERE kind = ?", (kind,)).fetchall())
    key = _TABLES[kind][1]
    return [{**x, "name": ours[x[key]]} if x.get(key) in ours else x for x in listing] if ours else listing


def settle(conn: sqlite3.Connection) -> None:
    """The names as they are to be shown now. The devices are compared too: a refresh may have written them by a name that was given back since."""
    for kind, (table, key) in _TABLES.items():
        conn.execute(f"UPDATE {table} SET name = source_name, source_name = NULL WHERE source_name IS NOT NULL")
        conn.execute(f"UPDATE {table} SET source_name = name, name = (SELECT p.name FROM place_names p WHERE p.kind = ? AND p.place_id = {table}.{key}) "
                     f"WHERE {key} IN (SELECT place_id FROM place_names WHERE kind = ?)", (kind, kind))
    for table, key, ref, col in _BESIDE:
        conn.execute(f"UPDATE ha_entities SET {col} = t.name FROM {table} t WHERE t.{key} = ha_entities.{ref} AND ha_entities.{col} IS NOT t.name")


def known(conn: sqlite3.Connection) -> set[tuple[str, str]]:
    """Every place that can take a name: a room that only a device names is none."""
    return {("floor", r[0]) for r in conn.execute("SELECT floor_id FROM ha_floors")} | {("area", r[0]) for r in conn.execute("SELECT area_id FROM ha_areas")}


def _get(conn: sqlite3.Connection, kind: Kind, place_id: str) -> dict[str, Any]:
    if kind == "floor":
        r = conn.execute("SELECT name, COALESCE(source_name, name) AS source, NULL AS floor_id, NULL AS floor_name FROM ha_floors WHERE floor_id = ?", (place_id,)).fetchone()
    else:
        r = conn.execute("SELECT a.name, COALESCE(a.source_name, a.name) AS source, a.floor_id, f.name AS floor_name FROM ha_areas a LEFT JOIN ha_floors f ON f.floor_id = a.floor_id "
                         "WHERE a.area_id = ?", (place_id,)).fetchone()
    if r is None:
        raise not_found("הקומה לא נמצאה." if kind == "floor" else "החדר לא נמצא.")
    ours = conn.execute("SELECT source_name FROM place_names WHERE kind = ? AND place_id = ?", (kind, place_id)).fetchone()
    return {**dict(r), "renamed": ours is not None, "source_was": ours[0] if ours and ours[0] != r["source"] else None}


def on_map(conn: sqlite3.Connection, kind: Kind, place_id: str) -> dict[str, Any] | None:
    """The floor or the room of the map that is linked to the place, when there is exactly one. `alone`: no other place is linked to it."""
    if kind == "floor":
        rows = conn.execute("SELECT f.id, f.name, f.id AS floor_id, b.name AS place, (SELECT COUNT(*) FROM home_floor_links o WHERE o.floor_id = f.id) = 1 AS alone FROM home_floor_links l "
                            "JOIN floors f ON f.id = l.floor_id JOIN buildings b ON b.id = f.building_id WHERE l.ha_floor_id = ? AND f.deleted_at IS NULL AND b.deleted_at IS NULL", (place_id,)).fetchall()
    else:
        rows = conn.execute("SELECT z.id, z.name, z.floor_id, z.revision, f.name AS place, 1 AS alone FROM spatial_zones z JOIN floors f ON f.id = z.floor_id "
                            "WHERE z.ha_area_id = ? AND z.deleted_at IS NULL AND f.deleted_at IS NULL", (place_id,)).fetchall()
    return dict(rows[0]) if len(rows) == 1 else None


def _plain(name: str) -> str:
    """As the browser compares two names of floors (xsection/xs-model.ts norm)."""
    return re.sub(r"[\s_\-\u05be]+", " ", re.sub("[\u200e\u200f\u202a-\u202e\u2066-\u2069]", "", name)).strip().lower()


def map_floors(conn: sqlite3.Connection) -> dict[str, list[str]]:
    """{a floor under a name of ours: the floors of the map that have the platform's name}. The section of the building puts a floor that nobody linked
    on the floor of the map of the same name; this keeps it there, and tells the ids alone."""
    renamed = conn.execute("SELECT floor_id, source_name FROM ha_floors WHERE source_name IS NOT NULL").fetchall()
    if not renamed:
        return {}
    ours = [(r[0], _plain(r[1])) for r in conn.execute("SELECT id, name FROM floors WHERE deleted_at IS NULL ORDER BY id").fetchall()]
    found = {r[0]: [i for i, name in ours if name == _plain(r[1])] for r in renamed}
    return {k: v for k, v in found.items() if v}


def read(conn: sqlite3.Connection, kind: Kind, place_id: str) -> dict[str, Any]:
    p = _get(conn, kind, place_id)
    return {"kind": kind, "place_id": place_id, **{k: p[k] for k in ("name", "source", "source_was", "renamed", "floor_name")}}


def _same(a: str, b: str) -> bool:
    return clean(a).casefold() == clean(b).casefold()


def give(conn: sqlite3.Connection, kind: Kind, place_id: str, name: str | None, by: str | None) -> tuple[str, str, str]:
    """Our name for the place, or None: the platform's again (its own name typed is the same). The answer: the name before, the name now, the platform's.
    A name that another room of the floor has is refused. The platform's own is not, so what it calls the same stays as it is there."""
    p = _get(conn, kind, place_id)
    name = p["source"] if name is None or clean(name) == clean(p["source"]) else clean(name)
    if name == p["source"]:
        conn.execute("DELETE FROM place_names WHERE kind = ? AND place_id = ?", (kind, place_id))
    else:
        others = conn.execute("SELECT name FROM ha_floors WHERE floor_id != ?", (place_id,)) if kind == "floor" else conn.execute(
            "SELECT name FROM ha_areas WHERE area_id != ? AND floor_id IS ?", (place_id, p["floor_id"]))
        if name != p["name"] and any(_same(name, r[0]) for r in others.fetchall()):
            raise conflict("place_name_taken", "כבר יש קומה בשם הזה." if kind == "floor" else "כבר יש בקומה הזאת חדר בשם הזה." if p["floor_id"] else "כבר יש חדר בשם הזה.")
        conn.execute("INSERT INTO place_names(kind, place_id, name, source_name, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(kind, place_id) DO UPDATE SET "
                     "name = excluded.name, source_name = excluded.source_name, updated_at = excluded.updated_at, updated_by = excluded.updated_by",
                     (kind, place_id, name, p["source"], now_iso(), by))
    settle(conn)
    return p["name"], name, p["source"]
