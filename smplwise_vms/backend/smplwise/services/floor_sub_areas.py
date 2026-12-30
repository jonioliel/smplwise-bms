"""FLOOR-SUBAREAS-2850 (owner request 28.12): a level of our own between a floor of the home platform and its rooms.

A sub-area belongs to one floor and a room to one sub-area at most (migration 0283). The platform's floors and rooms are deleted and written again
on every sync, so a room counts in its sub-area only while it stands on that floor now: one that moved away keeps its assignment, which is worked
out of every read here, and counts again when the room is back. Nothing is removed by itself. That it left is told until somebody read it (`seen`).

Every read goes through this module:
* `areas_of_sub_area`  the rooms now; [] for an empty one, None for a deleted one (a target that is gone never becomes the whole floor);
* `Names`              what one person is told, for the tree and for a row that says in which room a thing is;
* `overview`           everything, for the screen that edits it.
"""
from __future__ import annotations

import json
import re
import sqlite3
from collections.abc import Callable, Iterable
from typing import Any

from ..db import new_id, now_iso
from ..errors import ApiError, conflict, not_found
from ..rbac import Evaluator, Principal

NAME_MAX = 60
_PARTS = re.compile(r"\d+|\D+")
May = Callable[[str, str], bool]  # ("floor" | "area", id): whether a person is told of the place


def everything(kind: str, place_id: str) -> bool:
    return True


def by_number(name: str) -> tuple[Any, ...]:
    """The order of the names, with a number inside one read as a number: 9 before 12 (as `byRoomNumber` of the screens)."""
    return tuple((0, int(p), "") if p.isdecimal() else (1, 0, p) for p in _PARTS.findall(name))


def _order(row: dict[str, Any]) -> tuple[Any, ...]:
    return (row["position"] is None, row["position"] or 0, by_number(row["name"]))


def _rooms(conn: sqlite3.Connection) -> dict[str, dict[str, Any]]:
    """room -> {area_id, name, floor_id} as the platform has them now, with the rooms that only a device names (as services/devices.load_structure)."""
    out = {r[0]: {"area_id": r[0], "name": r[1], "floor_id": r[2]} for r in conn.execute("SELECT area_id, name, floor_id FROM ha_areas ORDER BY position, name")}
    for r in conn.execute("SELECT area_id, area_name, ha_floor_id FROM ha_entities WHERE area_id IS NOT NULL AND area_id != '' AND removed_at IS NULL ORDER BY entity_id"):
        out.setdefault(r[0], {"area_id": r[0], "name": r[1] or r[0], "floor_id": r[2]})
    return out


def _floors(conn: sqlite3.Connection) -> dict[str, str]:
    out = {r[0]: r[1] for r in conn.execute("SELECT floor_id, name FROM ha_floors ORDER BY level IS NULL, level, position, name")}
    for r in conn.execute("SELECT ha_floor_id, MAX(ha_floor_name) FROM ha_entities WHERE ha_floor_id IS NOT NULL AND ha_floor_id != '' AND removed_at IS NULL GROUP BY 1"):
        out.setdefault(r[0], r[1] or r[0])
    return out


def _subs(conn: sqlite3.Connection) -> list[dict[str, Any]]:
    rows = [dict(r) for r in conn.execute("SELECT id AS sub_area_id, ha_floor_id AS floor_id, name, position FROM floor_sub_areas")]
    return sorted(rows, key=_order)


def _members(conn: sqlite3.Connection, subs: list[dict[str, Any]], rooms: dict[str, dict[str, Any]]) -> tuple[dict[str, list[str]], list[dict[str, Any]]]:
    """(sub-area -> its rooms now in their order, the assignments that do not count now; `seen`: somebody read that already)."""
    floor_of = {s["sub_area_id"]: s["floor_id"] for s in subs}
    inside: dict[str, list[dict[str, Any]]] = {s: [] for s in floor_of}
    away = []
    for r in conn.execute("SELECT area_id, sub_area_id, area_name, position, detached_seen_at FROM area_sub_areas ORDER BY area_id"):
        if r[1] not in floor_of:
            continue
        room = rooms.get(r[0])
        if room is not None and room["floor_id"] == floor_of[r[1]]:
            inside[r[1]].append({"area_id": r[0], "name": room["name"], "position": r[3]})
        else:
            away.append({"area_id": r[0], "area_name": room["name"] if room else r[2], "sub_area_id": r[1], "reason": "other_floor" if room else "gone", "seen": r[4] is not None})
    return {s: [m["area_id"] for m in sorted(ms, key=_order)] for s, ms in inside.items()}, away


def areas_of_sub_area(conn: sqlite3.Connection, sub_area_id: str) -> list[str] | None:
    """The rooms that are in the sub-area now, in their order. [] when it holds none, None when there is no such sub-area."""
    subs = [s for s in _subs(conn) if s["sub_area_id"] == sub_area_id]
    return _members(conn, subs, _rooms(conn))[0][sub_area_id] if subs else None


class Names:
    """What one person is told about the division. Ask only about a room of a row he is given anyway. A sub-area is named to whoever may see the room
    itself: where the home mapping puts the room is a place he holds `permission` on; a room that it puts nowhere goes with its row. An installation
    without sub-areas costs one short query."""

    def __init__(self, conn: sqlite3.Connection, principal: Principal, permission: str) -> None:
        self.conn, self.who, self.permission = conn, Evaluator(conn, principal), permission
        self.subs = _subs(conn)
        self.inside = _members(conn, self.subs, _rooms(conn))[0] if self.subs else {}
        self._of = {a: s for s in self.subs for a in self.inside[s["sub_area_id"]]}
        self._places: dict[str, tuple[str, str | None]] | None = None
        self._held: dict[tuple[str, str], bool] = {}

    def _may_see(self, area_id: str) -> bool:
        from . import building_scope

        if self._places is None:
            self._places = building_scope.area_places(self.conn)
        place = self._places.get(area_id)
        if place is None:
            return True
        scope = ("floor", place[1]) if place[1] else ("building", place[0])
        if scope not in self._held:
            self._held[scope] = self.who.authorize(self.permission, scope).allowed
        return self._held[scope]

    def beside(self, area_id: str | None) -> dict[str, dict[str, Any]]:
        """The field to put beside the room of a row: `{**row, **names.beside(area_id)}`. Nothing at all without one. Its `position` is there only
        when somebody set the order of that floor."""
        s = self._of.get(area_id) if area_id else None
        if s is None or not self._may_see(area_id):
            return {}
        return {"sub_area": {"sub_area_id": s["sub_area_id"], "name": s["name"], **({} if s["position"] is None else {"position": s["position"]})}}

    def on_floor(self, floor_id: str, shown: Iterable[str]) -> dict[str, list[dict[str, Any]]]:
        """The field of a floor of the tree, out of the rooms that are `shown` on it. An empty sub-area is for the screen that edits it only."""
        here = set(shown)
        out = []
        for s in self.subs:
            ids = [a for a in self.inside[s["sub_area_id"]] if a in here and self._may_see(a)] if s["floor_id"] == floor_id else []
            if ids:
                out.append({"sub_area_id": s["sub_area_id"], "name": s["name"], "area_ids": ids})
        return {"sub_areas": out} if out else {}


def _left(subs: list[dict[str, Any]], away: list[dict[str, Any]], floors: dict[str, str]) -> list[dict[str, Any]]:
    """The assignments that wait for a room which left its floor. The rooms of a floor that is gone are none: the message of that floor says it."""
    kept = {s["sub_area_id"] for s in subs if s["floor_id"] in floors}
    return [a for a in away if a["sub_area_id"] in kept]


def seen(conn: sqlite3.Connection, area_ids: Iterable[str]) -> int:
    """Somebody read that these rooms left: it is not told again. Their assignments stay, and count again once a room is back."""
    subs, asked = _subs(conn), set(area_ids)
    ids = [a["area_id"] for a in _left(subs, _members(conn, subs, _rooms(conn))[1], _floors(conn)) if a["area_id"] in asked]
    now = now_iso()
    conn.executemany("UPDATE area_sub_areas SET detached_seen_at = COALESCE(detached_seen_at, ?) WHERE area_id = ?", [(now, a) for a in ids])
    return len(ids)


def settle(conn: sqlite3.Connection) -> None:
    """After the floors or the rooms changed: a room that is back in its sub-area is told again the next time it leaves."""
    if conn.execute("SELECT 1 FROM area_sub_areas WHERE detached_seen_at IS NOT NULL LIMIT 1").fetchone() is None:
        return
    inside = _members(conn, _subs(conn), _rooms(conn))[0]
    conn.executemany("UPDATE area_sub_areas SET detached_seen_at = NULL WHERE area_id = ? AND detached_seen_at IS NOT NULL", [(a,) for ids in inside.values() for a in ids])


def _held(conn: sqlite3.Connection) -> dict[str, list[str]]:
    """{sub-area: every room it keeps}: also one that left its floor or is gone, which counts again when it is back."""
    out: dict[str, list[str]] = {}
    for r in conn.execute("SELECT sub_area_id, area_id FROM area_sub_areas ORDER BY area_id"):
        out.setdefault(r[0], []).append(r[1])
    return out


def _told(conn: sqlite3.Connection, subs: list[dict[str, Any]], may: May) -> list[dict[str, Any]]:
    """A sub-area is told with its floor, unless it keeps rooms and none of them is told."""
    held = _held(conn)
    return [s for s in subs if may("floor", s["floor_id"]) and (s["sub_area_id"] not in held or any(may("area", a) for a in held[s["sub_area_id"]]))]


def whole(conn: sqlite3.Connection, may: May) -> set[str]:
    """The sub-areas that may be changed: their floor and every room they keep."""
    held = _held(conn)
    return {s["sub_area_id"] for s in _subs(conn) if may("floor", s["floor_id"]) and all(may("area", a) for a in held.get(s["sub_area_id"], ()))}


def other_rooms(conn: sqlite3.Connection, sub_area_id: str, may: May) -> bool:
    """Whether a sub-area that is told keeps a room that may not be changed as well."""
    of = _told(conn, [s for s in _subs(conn) if s["sub_area_id"] == sub_area_id], may)
    return bool(of) and sub_area_id not in whole(conn, may)


def hidden_name(conn: sqlite3.Connection, floor_id: str, name: str, may: May) -> bool:
    """Whether the name is of a sub-area of that floor that is not told."""
    of_name = [s for s in _subs(conn) if (s["floor_id"], s["name"]) == (floor_id, name)]
    return len(_told(conn, of_name, may)) < len(of_name)


def places_of(conn: sqlite3.Connection, sub_area_id: str) -> list[tuple[str, str]]:
    """("floor" | "area", id) of every place a sub-area stands on, the rooms it only keeps too; [] when there is no such sub-area."""
    floor = [("floor", s["floor_id"]) for s in _subs(conn) if s["sub_area_id"] == sub_area_id]
    return floor + [("area", a) for a in _held(conn).get(sub_area_id, ()) if floor]


def places_of_rooms(conn: sqlite3.Connection, area_ids: Iterable[str], sub_area_id: str | None = None) -> list[tuple[str, str]]:
    """The rooms, the floors of the sub-areas that keep them, and the floor of the one they go to."""
    asked = set(area_ids)
    into = {r[0] for r in conn.execute("SELECT sub_area_id FROM area_sub_areas WHERE area_id IN (SELECT value FROM json_each(?))", (json.dumps(sorted(asked)),))} | {sub_area_id}
    return [("floor", s["floor_id"]) for s in _subs(conn) if s["sub_area_id"] in into] + [("area", a) for a in sorted(asked)]


def overview(conn: sqlite3.Connection, may: May = everything) -> dict[str, Any]:
    """Every floor with its rooms and sub-areas, the rooms that left theirs and nobody read it yet, and the sub-areas whose floor is gone: of the floors
    and the rooms that `may` says."""
    floors, rooms, subs = _floors(conn), _rooms(conn), _subs(conn)
    inside, away = _members(conn, subs, rooms)
    subs = _told(conn, subs, may)
    lost: dict[str, list[dict[str, str]]] = {}
    for s in subs:
        if s["floor_id"] not in floors:
            lost.setdefault(s["floor_id"], []).append({"sub_area_id": s["sub_area_id"], "name": s["name"]})
    return {
        "floors": [{"floor_id": f, "name": name,
                    "rooms": [{"area_id": r["area_id"], "name": r["name"]} for r in rooms.values() if r["floor_id"] == f and may("area", r["area_id"])],
                    "sub_areas": [{"sub_area_id": s["sub_area_id"], "name": s["name"], "area_ids": [a for a in inside[s["sub_area_id"]] if may("area", a)]} for s in subs if s["floor_id"] == f]}
                   for f, name in floors.items() if may("floor", f)],
        "detached": [{k: v for k, v in a.items() if k != "seen"} for a in _left(subs, away, floors) if not a["seen"] and may("area", a["area_id"])],
        "lost_floors": [{"floor_id": f, "sub_areas": rows} for f, rows in lost.items()],
    }


def _get(conn: sqlite3.Connection, sub_area_id: str) -> dict[str, Any]:
    r = conn.execute("SELECT id AS sub_area_id, ha_floor_id AS floor_id, name FROM floor_sub_areas WHERE id = ?", (sub_area_id,)).fetchone()
    if r is None:
        raise not_found("תת האזור לא נמצא.")
    return dict(r)


def named(conn: sqlite3.Connection, sub_area_id: str) -> tuple[str, str]:
    """(its floor, its name); not found when there is no such sub-area."""
    s = _get(conn, sub_area_id)
    return s["floor_id"], s["name"]


def _check(conn: sqlite3.Connection, floor_id: str, name: str, but: str | None = None) -> None:
    if floor_id not in _floors(conn):
        raise not_found("הקומה לא נמצאה.")
    if conn.execute("SELECT 1 FROM floor_sub_areas WHERE ha_floor_id = ? AND name = ? AND id IS NOT ?", (floor_id, name, but)).fetchone():
        raise conflict("sub_area_name_taken", "כבר יש בקומה תת אזור בשם הזה.")


def create(conn: sqlite3.Connection, floor_id: str, name: str, by: str | None) -> str:
    _check(conn, floor_id, name)
    sid, now = new_id(), now_iso()
    conn.execute("INSERT INTO floor_sub_areas(id, ha_floor_id, name, created_at, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?)", (sid, floor_id, name, now, now, by))
    return sid


def change(conn: sqlite3.Connection, sub_area_id: str, by: str | None, *, name: str | None = None, floor_id: str | None = None, position: int | None = None,
           may: May = everything) -> dict[str, Any]:
    """Another name, another place in the order of its floor (from 0, among the sub-areas that `may` tells), or another floor for one whose floor is gone. The answer: the row as it was."""
    before = _get(conn, sub_area_id)
    if floor_id is not None and floor_id != before["floor_id"] and before["floor_id"] in _floors(conn):
        raise conflict("sub_area_floor_exists", "הקומה של תת האזור קיימת, ולכן הוא נשאר בה.")
    to = (floor_id or before["floor_id"], name or before["name"])
    now = now_iso()
    if to != (before["floor_id"], before["name"]):
        _check(conn, *to, but=sub_area_id)
        conn.execute("UPDATE floor_sub_areas SET ha_floor_id = ?, name = ?, position = CASE WHEN ha_floor_id = ? THEN position END, updated_at = ?, updated_by = ? WHERE id = ?",
                     (*to, to[0], now, by, sub_area_id))
        settle(conn)
    if position is not None:
        others = [s for s in _subs(conn) if s["floor_id"] == to[0] and s["sub_area_id"] != sub_area_id]
        order, told = ([s["sub_area_id"] for s in some] for some in (others, _told(conn, others, may)))
        order.insert(order.index(told[position]) if position < len(told) else order.index(told[-1]) + 1 if told else len(order), sub_area_id)
        conn.executemany("UPDATE floor_sub_areas SET position = ?, updated_at = ?, updated_by = ? WHERE id = ? AND position IS NOT ?", [(i, now, by, s, i) for i, s in enumerate(order)])
    return before


def remove(conn: sqlite3.Connection, sub_area_id: str) -> dict[str, Any]:
    """Its rooms stay where they are, in no sub-area. The answer: the row as it was."""
    before = _get(conn, sub_area_id)
    conn.execute("DELETE FROM area_sub_areas WHERE sub_area_id = ?", (sub_area_id,))
    conn.execute("DELETE FROM floor_sub_areas WHERE id = ?", (sub_area_id,))
    return before


def move(conn: sqlite3.Connection, sub_area_id: str | None, area_ids: Iterable[str], by: str | None) -> int:
    """All the rooms go into the sub-area, or out of any (None); none of them when one may not."""
    ids = list(dict.fromkeys(area_ids))
    rooms = _rooms(conn)
    if sub_area_id is None:  # also a room that is gone: this is how its assignment is cleared
        if not (rooms.keys() | {r[0] for r in conn.execute("SELECT area_id FROM area_sub_areas")}) >= set(ids):
            raise _no_room()
        conn.executemany("DELETE FROM area_sub_areas WHERE area_id = ?", [(a,) for a in ids])
        return len(ids)
    floor_id = _get(conn, sub_area_id)["floor_id"]
    if not rooms.keys() >= set(ids):
        raise _no_room()
    if any(rooms[a]["floor_id"] != floor_id for a in ids):
        raise conflict("room_on_another_floor", "אחד החדרים כבר לא בקומה הזאת. שום חדר לא הועבר.")
    now = now_iso()
    conn.executemany("INSERT INTO area_sub_areas(area_id, sub_area_id, area_name, updated_at, updated_by) VALUES (?, ?, ?, ?, ?) ON CONFLICT(area_id) DO UPDATE SET "
                     "sub_area_id = excluded.sub_area_id, area_name = excluded.area_name, position = NULL, detached_seen_at = NULL, updated_at = excluded.updated_at, updated_by = excluded.updated_by",
                     [(a, sub_area_id, rooms[a]["name"], now, by) for a in ids])
    return len(ids)


def _no_room() -> ApiError:
    return not_found("אחד החדרים לא נמצא. שום חדר לא הועבר.")
