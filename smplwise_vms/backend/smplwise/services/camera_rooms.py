"""WALL-ROOMS-2630 (owner approval of CAMWALL-REDESIGN-2630 open question 1): the room of each catalogue camera, for the camera wall's
area tree (floors -> rooms) and the camera list. A room is a home-platform area (`ha_areas`) - the same ids as the device screens, the
home mapping (0187), the plan rooms' links (0056) and the cameras without a recorder (0209).

Which room a camera is in, in this order:
1. `manual` - an administrator's choice (`camera_rooms`, migration 0232): a row with an area = that room; a row with NULL = "no room"
   by hand. A row whose area is no longer known (the home platform deleted it) is ignored and the next rules answer, as the home
   mapping ignores a dangling row.
2. `standalone` - a camera without a recorder: the area chosen when it was added (`camera_stream_sources.area_id`).
3. `home` - the area of the camera's own home-platform camera entity (`camera_cards.link_ha_cameras`: the entities of an NVR channel;
   the main stream's entity first, then the sub stream's). The mirror holds the entity's EFFECTIVE area (its own, else its device's,
   services/ha_client.registry_maps). On a device that carries ONE catalogue camera (an IP camera) the device's area is the camera's
   room. On a device that carries several (a recorder) only an area set on the entity itself counts: an area equal to the device's own
   area (`ha_devices.area_id`) is where the recorder stands, not where the camera looks, and names no room. Without a device row, an
   area every linked camera entity of that device shares is taken as the device's.
None of them: no room. An area counts only when it is known (in `ha_areas`, or named by a live entity the area mirror has not got yet):
a room without a name cannot be shown.

Every reader is read-only, never raises for a missing table (a database before 0232 has no manual choice; an installation without the
home platform has no area) and costs a handful of small queries per call - the wall reads the camera list often."""
from __future__ import annotations

import sqlite3
from collections.abc import Iterable
from typing import TYPE_CHECKING, Any

from ..db import now_iso
from ..errors import ApiError

if TYPE_CHECKING:
    from .floor_sub_areas import Names

STANDALONE = "standalone"  # services/camera_sources.STANDALONE (not imported: that module pulls go2rtc and the source sealing)


def _rows(conn: sqlite3.Connection, sql: str, args: tuple[Any, ...] = ()) -> list[sqlite3.Row]:
    try:
        return conn.execute(sql, args).fetchall()
    except sqlite3.OperationalError:  # a database before the table (0232, the home-platform mirror)
        return []


# ---------------------------------------------------------------- the known areas

def known_areas(conn: sqlite3.Connection) -> dict[str, dict[str, Any]]:
    """area id -> {name, ha_floor_id, position} for every area a room may be: the area registry's mirror in its order, then any area a
    live entity names that the registry mirror has not got yet (services/building_scope._light does the same), after them by name."""
    out: dict[str, dict[str, Any]] = {}
    for r in _rows(conn, "SELECT area_id, name, floor_id, position FROM ha_areas ORDER BY position, name"):
        if r["area_id"]:
            out[r["area_id"]] = {"name": r["name"] or r["area_id"], "ha_floor_id": r["floor_id"], "position": r["position"] or 0}
    extra = len(out) + 1_000_000
    for r in _rows(conn, "SELECT DISTINCT area_id, area_name, ha_floor_id FROM ha_entities WHERE removed_at IS NULL AND area_id IS NOT NULL AND area_id != '' "
                         "ORDER BY area_name, area_id"):
        if r["area_id"] not in out:
            out[r["area_id"]] = {"name": r["area_name"] or r["area_id"], "ha_floor_id": r["ha_floor_id"], "position": extra}
            extra += 1
    return out


# ---------------------------------------------------------------- the three rules

def manual_rows(conn: sqlite3.Connection) -> dict[str, str | None]:
    """camera id -> the area chosen by hand (None = "no room" by hand); a camera without a row is absent."""
    return {r["camera_id"]: r["area_id"] for r in _rows(conn, "SELECT camera_id, area_id FROM camera_rooms")}


def standalone_areas(conn: sqlite3.Connection) -> dict[str, str]:
    """camera id -> the area chosen when a camera without a recorder was added (only cameras that have one)."""
    return {r["camera_id"]: r["area_id"] for r in _rows(
        conn, "SELECT s.camera_id, s.area_id FROM camera_stream_sources s JOIN cameras c ON c.id = s.camera_id "
              "WHERE c.recorder_id = ? AND s.area_id IS NOT NULL AND s.area_id != ''", (STANDALONE,))}


def home_areas(conn: sqlite3.Connection, links: dict[str, dict[str, Any]] | None = None) -> dict[str, str]:
    """camera id -> the area of its home-platform camera entity (rule 3 of the module docstring). `links`: camera_cards.link_ha_cameras,
    when the caller already has it."""
    if links is None:
        from .camera_cards import link_ha_cameras

        try:
            links = link_ha_cameras(conn)
        except sqlite3.OperationalError:
            return {}
    if not links:
        return {}
    ents = {r["entity_id"]: r for r in _rows(
        conn, "SELECT entity_id, device_id, area_id FROM ha_entities WHERE domain = 'camera' AND removed_at IS NULL")}
    linked = [(eid, link, ents[eid]) for eid, link in sorted(links.items()) if eid in ents and link.get("camera_id")]
    cams_of: dict[str, set[str]] = {}
    areas_of: dict[str, set[str | None]] = {}
    for eid, link, e in linked:
        dev = e["device_id"] or eid
        cams_of.setdefault(dev, set()).add(str(link["camera_id"]))
        areas_of.setdefault(dev, set()).add(e["area_id"] or None)
    shared = [d for d, cams in cams_of.items() if len(cams) > 1]
    own: dict[str, str | None] = {}
    if shared:
        rows = _rows(conn, f"SELECT device_id, area_id FROM ha_devices WHERE device_id IN ({','.join('?' * len(shared))})", tuple(shared))
        own = {r["device_id"]: r["area_id"] or None for r in rows}
    best: dict[str, tuple[int, str]] = {}
    for eid, link, e in linked:
        area = e["area_id"]
        if not area:
            continue
        dev = e["device_id"] or eid
        if len(cams_of[dev]) > 1:
            if dev in own:
                device_area = own[dev]
            else:  # no device row: an area every linked camera entity of the device shares is the device's
                device_area = next(iter(areas_of[dev])) if len(areas_of[dev]) == 1 else None
            if area == device_area:
                continue  # the recorder's own area - not the camera's room
        rank = 0 if link.get("profile") == "main" else 1
        cid = str(link["camera_id"])
        if cid not in best or rank < best[cid][0]:
            best[cid] = (rank, area)
    return {cid: area for cid, (_rank, area) in best.items()}


def automatic(conn: sqlite3.Connection, known: dict[str, dict[str, Any]], *, standalone: dict[str, str | None] | None = None,
              home: dict[str, str] | None = None) -> dict[str, tuple[str, str]]:
    """camera id -> (area id, `standalone` | `home`): the room the rules 2 and 3 give (known areas only)."""
    stand = standalone_areas(conn) if standalone is None else {k: v for k, v in standalone.items() if v}
    home = home_areas(conn) if home is None else home
    out: dict[str, tuple[str, str]] = {cid: (a, "home") for cid, a in home.items() if a in known}
    out.update({cid: (a, "standalone") for cid, a in stand.items() if a in known})  # a camera without a recorder has no NVR entity
    return out


def resolve(conn: sqlite3.Connection, camera_ids: Iterable[str] | None = None, *, standalone: dict[str, str | None] | None = None,
            known: dict[str, dict[str, Any]] | None = None) -> dict[str, tuple[str, str]]:
    """camera id -> (area id, source) of every camera (of `camera_ids`, when given) that is in a room. `standalone`: the
    camera_sources.areas answer when the caller already has it."""
    known = known_areas(conn) if known is None else known
    if not known:
        return {}
    out = automatic(conn, known, standalone=standalone)
    for cid, area in manual_rows(conn).items():
        if area is None:
            out.pop(cid, None)  # "no room" by hand
        elif area in known:
            out[cid] = (area, "manual")
        # a manual area that is no longer known: ignored, the automatic room stands
    if camera_ids is not None:
        wanted = set(camera_ids)
        out = {cid: v for cid, v in out.items() if cid in wanted}
    return out


# ---------------------------------------------------------------- the list's rooms

def room_refs(conn: sqlite3.Connection, area_ids: Iterable[str], floor_ids: Iterable[str], known: dict[str, dict[str, Any]] | None = None, names: Names | None = None) -> list[dict[str, Any]]:
    """The rooms of the listed cameras in the area registry's order: {id, name, floor_id}. `floor_id` is our floor the home mapping puts
    the room on (services/building_scope.area_targets: a plan room linked to the area, the area's row, the platform floor's row) and
    only when it is one of `floor_ids` - the floors the caller was already given; otherwise null (never the name or id of a floor the
    caller does not read). `names`: the sub-areas this caller is told (FLOOR-SUBAREAS-2850)."""
    known = known_areas(conn) if known is None else known
    ids = sorted({a for a in area_ids if a in known}, key=lambda a: (known[a]["position"], known[a]["name"], a))
    if not ids:
        return []
    allowed = set(floor_ids)
    targets: dict[str, tuple[str, str | None]] = {}
    if allowed:
        from . import building_scope

        try:
            targets = building_scope.area_targets(conn, [{"area_id": a, "floor_id": known[a]["ha_floor_id"]} for a in ids])
        except sqlite3.OperationalError:
            targets = {}
    out = []
    for a in ids:
        floor = (targets.get(a) or (None, None))[1]
        out.append({"id": a, "name": known[a]["name"], "floor_id": floor if floor in allowed else None, **(names.beside(a) if names else {})})
    return out


# ---------------------------------------------------------------- the editor's answer and the manual choice

def detail(conn: sqlite3.Connection, camera_id: str) -> dict[str, Any]:
    """One camera's room for the editor: the room shown and why, the automatic room (what "automatic" would give), whether a manual
    choice is stored, and the rooms to choose from (every known area, with the home platform's floor name as a group)."""
    known = known_areas(conn)
    auto = automatic(conn, known).get(camera_id)
    manual = manual_rows(conn)
    stored = camera_id in manual
    room: tuple[str, str] | None = auto
    if stored:
        area = manual[camera_id]
        if area is None:
            room = None
        elif area in known:
            room = (area, "manual")
    floor_names = {r["floor_id"]: r["name"] for r in _rows(conn, "SELECT floor_id, name FROM ha_floors")}
    return {
        "camera_id": camera_id,
        "room": {"id": room[0], "name": known[room[0]]["name"]} if room else None,
        "source": room[1] if room else ("manual" if stored else None),
        "automatic": {"id": auto[0], "name": known[auto[0]]["name"], "source": auto[1]} if auto else None,
        "manual": stored,
        "choices": [{"id": a, "name": v["name"], "floor_name": floor_names.get(v["ha_floor_id"]) if v["ha_floor_id"] else None} for a, v in known.items()],
    }


def set_manual(conn: sqlite3.Connection, camera_id: str, area_id: str | None, actor_id: str | None) -> None:
    """Store the room chosen by hand (None = "no room"). An area that is not known is refused (422 `area_unknown`)."""
    if area_id is not None and area_id not in known_areas(conn):
        raise ApiError(422, "area_unknown", "האזור לא נמצא ברשימת האזורים.", details={"fields": ["area_id"]})
    conn.execute(
        "INSERT INTO camera_rooms(camera_id, area_id, updated_at, updated_by) VALUES (?, ?, ?, ?) "
        "ON CONFLICT(camera_id) DO UPDATE SET area_id = excluded.area_id, updated_at = excluded.updated_at, updated_by = excluded.updated_by",
        (camera_id, area_id, now_iso(), actor_id))


def clear_manual(conn: sqlite3.Connection, camera_id: str) -> bool:
    """Forget the manual choice (the automatic room answers again). True when there was one."""
    return conn.execute("DELETE FROM camera_rooms WHERE camera_id = ?", (camera_id,)).rowcount > 0
