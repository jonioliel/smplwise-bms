"""Who may see which Home Assistant entity (chapters 14/15, CR-007): one rule for the catalogue, the push socket, the
map bundle and the devices area. An installation-wide holder of the permission sees everything but what stands in a place a
deny takes away from him (PLACE-DENY-2830); a holder bound to
floors sees only entities placed on those floors - anchored on their map or wired to a circuit of their published
structure (T085). HA areas and floors are the owner's naming, not a scope - with ONE exception (owner decision 02.11, round 14, answer B):
on a multi-building site, under the installation setting "הרשאת בניין לפי" = "מפה + מיפוי אזורים" (the default), a holder bound to a
BUILDING (or above it) also reaches the entities whose area the home mapping puts in that building (services/building_scope) - a union
with the placement rule, decided here only (`FloorSet.mapped`, `mapping_decision`), so every caller of this module follows it. A floor
binding never gains anything from the mapping, an unmapped area adds nothing, and an explicit deny on the floor the area maps to wins,
whether the mapping gives anything or not (a single building, or "מיקום במפה": what is denied stays denied) -
except over a mark on the map of a floor the caller may use, where the setting `security.area_rule` says which of the two decides (AREA-RULE-2830;
by default the mark)."""
from __future__ import annotations

import json
import sqlite3
from dataclasses import replace
from typing import Any, Callable

from ..errors import ApiError
from ..rbac import INSTALLATION, Decision, Evaluator, Principal, authorize, dead_places, require
from .access import RowScope, event_entity, row_scope

Placements = dict[str, list[dict[str, str]]]

# The two permissions that let a caller run a single-entity action (CR-007 slice 2): the older, broader
# ha.entity.control (every allow-listed action, every screen that used it before this slice keeps working unchanged)
# and the new devices.control, which reaches ONLY the everyday domains of the devices area below - never a lock, the
# alarm panel, a siren, a script, a scene or a button (coordinator ruling on the slice-2 review, 2026-09-28: those
# stay behind ha.entity.control, and a sensitive action's extra grant - door.unlock, alarm.disarm - on top).
# Either grant is checked at the entity's own floor scope.
CONTROL_PERMISSIONS = ("ha.entity.control", "devices.control")
# CR-007 slice 4: humidifier joins fan/climate on the climate card (target humidity, mode) - still never a lock,
# alarm panel, siren, script, scene or button.
DEVICES_CONTROL_DOMAINS = frozenset({"light", "switch", "input_boolean", "cover", "climate", "fan", "humidifier", "media_player"})


def devices_control_reaches(conn: sqlite3.Connection, entity_id: str) -> bool:
    """Whether devices.control can ever cover `entity_id`: the domain must be one of DEVICES_CONTROL_DOMAINS
    (validate_action already refuses an action whose domain differs from the entity's, so the entity's domain is the
    action's domain), and it must not be a door / garage / gate cover or anything placed on the map's door layer -
    CR-007 slice-4 review MEDIUM 2: `POST /ha/entities/{id}/actions` reached `ha_scope.control_allowed` with only a
    domain check, so a devices.control-only caller could open a gate cover the bulk path already refuses to touch.
    ha.entity.control keeps its old, broader rights on these entities - this refusal is devices.control's own."""
    domain = entity_id.split(".", 1)[0]
    if domain not in DEVICES_CONTROL_DOMAINS:
        return False
    from . import devices as dsvc

    if domain == "cover":
        row = conn.execute("SELECT device_class FROM ha_entities WHERE entity_id = ?", (entity_id,)).fetchone()
        if row and (row["device_class"] or "") in dsvc.DOOR_COVER_CLASSES:
            return False
    on_door_layer = conn.execute(
        "SELECT 1 FROM map_anchors WHERE resource_type = 'ha_entity' AND resource_id = ? AND layer_id = ? AND effective_to IS NULL",
        (entity_id, dsvc.DOOR_LAYER),
    ).fetchone()
    return on_door_layer is None


def devices_control_reaches_checker(conn: sqlite3.Connection) -> Callable[[str], bool]:
    """`devices_control_reaches` precomputed as a per-entity predicate (one query for the door layer, one for the
    door-class covers) instead of up to two queries per entity - for callers that check many entities at once
    (services/device_bulk.py bulk_scope, control_checker below)."""
    from . import devices as dsvc

    door_layer = {
        r[0]
        for r in conn.execute(
            "SELECT resource_id FROM map_anchors WHERE resource_type = 'ha_entity' AND layer_id = ? AND effective_to IS NULL", (dsvc.DOOR_LAYER,)
        ).fetchall()
    }
    door_covers = {
        r[0]
        for r in conn.execute(
            f"SELECT entity_id FROM ha_entities WHERE domain = 'cover' AND device_class IN ({','.join('?' * len(dsvc.DOOR_COVER_CLASSES))})",
            list(dsvc.DOOR_COVER_CLASSES),
        ).fetchall()
    }

    def check(entity_id: str) -> bool:
        domain = entity_id.split(".", 1)[0]
        return domain in DEVICES_CONTROL_DOMAINS and entity_id not in door_layer and entity_id not in door_covers

    return check


class FloorSet(set):
    """The floors a caller holds a permission on (a plain set to every existing caller) that also remembers the floors
    an explicit deny takes it away on: a placement through a shared room (CR-009) counts only when the room's home floor
    is not denied - deny wins (entity_visible)."""

    denied: frozenset[str] = frozenset()
    # round 14: the entities this caller reaches through the home mapping (a building binding, the setting on); empty = the rule before
    mapped: frozenset[str] = frozenset()
    # PLACE-DENY-2830: held on the whole installation except the places a deny takes away: an entity is in reach unless it stands in one of
    # them (`denied`), or its area belongs to one through the home mapping (`mapped_out`) and it is marked on no floor of his. An entity that
    # stands nowhere stays in reach.
    everywhere: bool = False
    mapped_out: frozenset[str] = frozenset()
    # AREA-RULE-2830: `mapped_out` again while the setting says that the area decides also over a mark on a floor of his, for every kind of
    # holder; empty = the mark decides
    area_out: frozenset[str] = frozenset()
    # for an operating permission, held in any way: a group that is out because of a member that stands in a denied place -> that member
    through: dict[str, str] = {}

    def __bool__(self) -> bool:  # "holds it somewhere": a floor, or an entity through the mapping (a building without floors of ours)
        return self.everywhere or set.__len__(self) > 0 or bool(self.mapped)


# PLACE-DENY-2830: the permissions that operate a device; for these a group is judged by its members too (`_groups_out`)
OPERATE = frozenset({"ha.entity.control", "devices.control", "devices.control_bulk", "door.unlock", "alarm.arm", "alarm.disarm", "alarm.bypass",
                     "media.control", "media.power", "media.public", "media.bulk", "media.group", "media.queue", "media.cast"})
_PLACES = ("floor", "building", "site")
# the permissions that open a door, and whether everything they reach is one: a lock always, a cover when it is a door, a gate or a garage door
_OPENS = {"door.unlock": True, "ha.entity.control": False, "devices.control": False, "devices.control_bulk": False}


def visible_floors(conn: sqlite3.Connection, principal: Principal, permission: str) -> tuple[bool, FloorSet]:
    """(installation-wide, floor ids): wide callers get an empty set, everyone else the floors where they hold it
    (a FloorSet carrying the explicitly denied floors too). A holder of the whole installation with a deny on a place is not wide: his
    FloorSet is `everywhere` but there."""
    who = Evaluator(conn, principal)
    everywhere = who.authorize(permission, INSTALLATION).allowed
    if everywhere and not _denied_somewhere(who, permission):
        return True, FloorSet()
    floors = FloorSet()
    denied: set[str] = set()
    for f in conn.execute("SELECT id FROM floors WHERE deleted_at IS NULL").fetchall():
        d = who.authorize(permission, ("floor", f["id"]))
        if d.allowed:
            floors.add(f["id"])
        elif d.reason == "explicit_deny":
            denied.add(f["id"])
    floors.denied = frozenset(denied)
    floors.everywhere = everywhere
    if not everywhere:
        floors.mapped = mapped_entities(conn, principal, permission, floors.denied)
    if everywhere or _denied_somewhere(who, permission):
        floors.mapped_out = _mapped_out(conn, who, permission, floors.denied)
        floors.area_out = _area_out(conn, permission, floors.mapped_out, everywhere)
        if permission in OPERATE:
            floors.through = _groups_out(conn, floors)
    if everywhere:
        if not floors.denied and not floors.mapped_out and not floors.through and not _denied_somewhere(who, permission, live=True):
            return True, FloorSet()  # every place of the deny was deleted: nothing stands there
    return False, floors


def _denied_somewhere(who: Evaluator, permission: str, *, live: bool = False) -> bool:
    """Whether a deny binding in force takes `permission` away on a place (`live`: on one that still exists). Asked after `who.authorize`,
    which read the bindings."""
    places = {(b["scope_type"], b["scope_id"]) for b in who._bindings or ()
              if b["effect"] == "deny" and b["scope_type"] in _PLACES and permission in who._role(b["role_id"])}
    return bool(places - dead_places(who.conn, places) if live and places else places)


def _mapped_out(conn: sqlite3.Connection, who: Evaluator, permission: str, denied: frozenset[str]) -> frozenset[str]:
    """The entities whose area the home mapping puts on a denied floor or in a denied building. The two settings of the mapping say what an area
    gives; they never say what a deny takes. Asked only about a person with a deny."""
    from . import building_scope

    gone = {r[0] for r in conn.execute("SELECT id FROM buildings WHERE deleted_at IS NULL").fetchall()
            if who.authorize(permission, ("building", r[0])).reason == "explicit_deny"}
    if not gone and not denied:
        return frozenset()
    return frozenset(eid for eid, (b, f) in building_scope.entity_targets(conn).items() if b in gone or f in denied)


def _area_out(conn: sqlite3.Connection, permission: str, mapped_out: frozenset[str], everywhere: bool) -> frozenset[str]:
    """What the area decides over a mark. While the mark decides (`area_rule`), only opening a door is left to the area (AREA-RULE-DOORS-2830), and only
    for a holder of the whole installation: whoever holds single places opens what is marked there, as before."""
    from . import building_scope

    if not mapped_out or building_scope.area_rule(conn) == "area":
        return mapped_out
    if not everywhere or permission not in _OPENS or not building_scope.doors_by_area(conn):
        return frozenset()
    if _OPENS[permission]:
        return mapped_out
    return mapped_out & _passages(conn)


def _passages(conn: sqlite3.Connection) -> set[str]:
    """What opens a way in with the general permission to operate: a cover of a door class, and whatever is marked on the door layer of the map (a gate that
    does not say what it is, a relay, a button), except a cover that says it is a shutter. Not a lock: opening it asks for `door.unlock`."""
    from . import devices as dsvc

    classes = {r[0]: r[1] or "" for r in conn.execute("SELECT entity_id, device_class FROM ha_entities WHERE domain = 'cover'")}
    layer = {r[0] for r in conn.execute("SELECT resource_id FROM map_anchors WHERE resource_type = 'ha_entity' AND layer_id = ? AND effective_to IS NULL", (dsvc.DOOR_LAYER,))}
    return {e for e, c in classes.items() if c in dsvc.DOOR_COVER_CLASSES} | {e for e in layer if not e.startswith("lock.") and classes.get(e) not in dsvc.SHUTTER_CLASSES}


def _groups_out(conn: sqlite3.Connection, floors: FloorSet) -> dict[str, str]:
    """The groups of devices (an entity whose state lists its members; ha_sync keeps them all) with a member that a deny on its place keeps
    from this caller (`barred`), directly or through another group: operating the group operates that member. {group: the member}. A scene, a
    script and an automation are judged by all they drive (`automation_scope.denied_place_reasons`)."""
    from .ha_sync import MEMBERS_KEY

    members: dict[str, list[str]] = {}
    for r in conn.execute("SELECT entity_id, attributes_json FROM ha_entities WHERE removed_at IS NULL AND domain NOT IN ('scene', 'script', 'automation') "
                          "AND attributes_json LIKE '%\"_members\"%'").fetchall():
        try:
            listed = json.loads(r["attributes_json"]).get(MEMBERS_KEY)
        except (ValueError, AttributeError):
            continue
        if isinstance(listed, list):
            members[r["entity_id"]] = [m for m in listed if isinstance(m, str) and m != r["entity_id"]]
    if not members:
        return {}
    placed = placements(conn)
    out: dict[str, str] = {}
    more = True
    while more:
        more = False
        for group, listed in members.items():
            if group in out or barred(floors, placed, group):
                continue
            hit = next((m for m in listed if m in out or barred(floors, placed, m)), None)
            if hit is not None:
                out[group] = hit
                more = True
    return out


def denied_place(conn: sqlite3.Connection, principal: Principal, permission: str, entity_id: str, placed: Placements | None = None) -> tuple[str, str] | None:
    """The place whose deny keeps a holder of the whole installation from `entity_id`, and every other holder from a group of devices or from a
    device whose area decides (AREA-RULE-2830); None = nothing does (or he is not such a holder)."""
    _wide, floors = visible_floors(conn, principal, permission)
    if not getattr(floors, "everywhere", False) and entity_id not in getattr(floors, "through", ()) and entity_id not in getattr(floors, "area_out", ()):
        return None
    placed = placements(conn) if placed is None else placed
    if entity_visible(False, floors, placed, entity_id):
        return None
    if entity_id in floors.through:  # a group: the place of the member that keeps him from it, by the placements it was judged by
        placed = placements(conn)
        while entity_id in floors.through:
            entity_id = floors.through[entity_id]
    for p in placed.get(entity_id, []):
        for f in (p["floor_id"], *(p.get("share_floors") or ())):
            if f in floors.denied:
                return "floor", f
    from . import building_scope

    building_id, floor_id = building_scope.entity_targets(conn)[entity_id]
    return ("floor", floor_id) if floor_id is not None and floor_id in floors.denied else ("building", building_id)


def refuse(conn: sqlite3.Connection, principal: Principal, permission: str, entity_id: str, placed: Placements | None = None) -> None:
    """The audited 403 of an action the reach rule refused. The audit row names the place that decided; the answer names the installation,
    as for every other caller. Returns only for a holder of the whole installation whom nothing keeps from the entity."""
    place = denied_place(conn, principal, permission, entity_id, placed)
    try:
        require(conn, principal, permission, place or INSTALLATION)
    except ApiError as exc:
        if place is not None:
            exc.details.update(target_type=INSTALLATION[0], target_id=INSTALLATION[1])
        raise


def mapped_entities(conn: sqlite3.Connection, principal: Principal, permission: str, denied: frozenset[str] = frozenset()) -> frozenset[str]:
    """Round 14: the entities `principal` reaches with `permission` through the home mapping - those whose area resolves to a building
    where the permission holds at the BUILDING scope (a building, site or installation binding; a floor binding is not enough), unless the
    floor the area maps to, or one the entity itself stands on (PLACE-DENY-2830), carries an explicit deny. Empty while the multi-building switch is off or the setting is "מיקום במפה"."""
    from . import building_scope

    if not building_scope.mapping_reach_on(conn):
        return frozenset()
    held = {r[0] for r in conn.execute("SELECT id FROM buildings WHERE deleted_at IS NULL").fetchall()
            if authorize(conn, principal, permission, ("building", r[0])).allowed}
    if not held:
        return frozenset()
    stands = {eid for eid, places in placements(conn).items() if denied & _floors_of(places)} if denied else set()
    return frozenset(eid for eid, (b, f) in building_scope.entity_targets(conn).items() if b in held and (f is None or f not in denied) and eid not in stands)


def mapping_decision(conn: sqlite3.Connection, principal: Principal, permission: str, entity_id: str) -> Decision | None:
    """The allowing decision behind a reach through the home mapping (the building binding), for the audit rows that name the scope an
    action ran under - the same rule as `mapped_entities`, for one entity. None = no such reach."""
    from . import building_scope

    if not building_scope.mapping_reach_on(conn):
        return None
    target = building_scope.entity_targets(conn).get(entity_id)
    if target is None:
        return None
    building_id, floor_id = target
    if any(authorize(conn, principal, permission, ("floor", f)).reason == "explicit_deny"
           for f in {floor_id, *_floors_of(placements(conn).get(entity_id, []))} - {None}):
        return None
    d = authorize(conn, principal, permission, ("building", building_id))
    return d if d.allowed else None


def placements(conn: sqlite3.Connection) -> Placements:
    """Where an entity is on the maps: its anchors, the floors whose published structure has a circuit switched by it
    (T085) - a floor viewer reads such a switch, a floor operator controls it, the push socket forwards it - and the
    other floors of a shared room it is placed in (CR-009; `shared_from` = the room's home floor)."""
    out: Placements = {}
    for r in conn.execute(
        "SELECT a.resource_id, a.floor_id, f.name AS floor_name FROM map_anchors a JOIN floors f ON f.id = a.floor_id WHERE a.resource_type = 'ha_entity' AND a.effective_to IS NULL"
    ).fetchall():
        out.setdefault(r["resource_id"], []).append({"floor_id": r["floor_id"], "floor_name": r["floor_name"]})
    from . import geometry_store, shared_spaces

    switches = geometry_store.circuit_switches(conn)
    names: dict[str, str] | None = None
    if switches:
        names = {r["id"]: r["name"] for r in conn.execute("SELECT id, name FROM floors WHERE deleted_at IS NULL").fetchall()}
        for eid, floors in switches.items():
            have = {p["floor_id"] for p in out.get(eid, [])}
            for fid in floors:
                if fid in names and fid not in have:
                    out.setdefault(eid, []).append({"floor_id": fid, "floor_name": names[fid]})
                    have.add(fid)
    if shared_spaces.any_active(conn):
        # CR-009 (security review B1): a MEMBER of a shared room is placed on every floor that shows the room - by the
        # explicit member list, never by where its anchor or the room's polygon lie
        names = names or {r["id"]: r["name"] for r in conn.execute("SELECT id, name FROM floors WHERE deleted_at IS NULL").fetchall()}
        share_floors = shared_spaces.member_share_floors(conn)
        for (rtype, eid), pairs in shared_spaces.mirrored_anchor_floors(conn).items():
            if rtype != "ha_entity":
                continue
            have = {p["floor_id"] for p in out.get(eid, [])}
            for fid, origin in pairs:
                if fid in names and fid not in have:
                    out.setdefault(eid, []).append({"floor_id": fid, "floor_name": names[fid], "shared_from": origin,
                                                    "share_floors": sorted(share_floors.get(("ha_entity", eid), set()))})
                    have.add(fid)
    return out


def own_placements(conn: sqlite3.Connection) -> Placements:
    """`placements` without a shared room's mirrors (`shared_from`): the entity's own anchors and circuits only. The
    alarm's reach rule (review M1) - a shared room widens nobody's alarm permission to another floor."""
    return {eid: own for eid, ps in placements(conn).items() if (own := [p for p in ps if not p.get("shared_from")])}


def entity_visible(wide: bool, floors: set[str], placed: Placements, entity_id: str) -> bool:
    """The one placement rule: wide callers see it; a floor-scoped caller only when it is placed on one of their floors.
    A member of a shared room (CR-009) follows the camera chain rule: an explicit deny on ANY floor of the room takes it
    away (security review L3: cameras and entities behave the same)."""
    places = placed.get(entity_id, [])
    denied = getattr(floors, "denied", frozenset())
    if not wide and getattr(floors, "everywhere", False):  # PLACE-DENY-2830: everything but what stands in a denied place
        return not _in_denied_place(floors, places, entity_id)
    if not wide and entity_id in getattr(floors, "through", ()):  # a group with a member there, wherever the group itself stands
        return False
    if not wide and entity_id in getattr(floors, "area_out", ()):  # AREA-RULE-2830: the area decides, whatever the map says
        return False
    if not wide and denied and any(denied & set(p.get("share_floors") or ()) for p in places):
        return False
    return wide or any(p["floor_id"] in floors for p in places) or entity_id in getattr(floors, "mapped", ())


def _floors_of(places: list[dict[str, Any]]) -> set[str]:
    """Every floor an entity stands on; of a shared room, every floor of the room."""
    return {f for p in places for f in (p["floor_id"], *(p.get("share_floors") or ()))}


def _in_denied_place(floors: FloorSet, places: list[dict[str, Any]], entity_id: str) -> bool:
    """A deny on a place keeps the entity from him: it stands there, or its area belongs there and no mark puts it on a floor of his."""
    if entity_id in floors.area_out or entity_id in floors.through or floors.denied & _floors_of(places):
        return True
    return entity_id in floors.mapped_out and not any(p["floor_id"] in floors for p in places)


def barred(floors: set[str], placed: Placements, entity_id: str) -> bool:
    """PLACE-DENY-2830: a deny on a place keeps this caller from the entity: it stands there (a group: one of its members does), and nothing
    else puts it in his reach. A device that is merely outside what he was given, or that stands nowhere, is not barred."""
    if not isinstance(floors, FloorSet):
        return False
    return _in_denied_place(floors, placed.get(entity_id, []), entity_id) and not entity_visible(False, floors, placed, entity_id)


# SCOPE-LISTS-2820: the alarm's own rows - each panel and each zone's bypass control (alarm.managed_controls) - are of these domains
ALARM_VIEW = "alarm.view"
ALARM_DOMAINS = frozenset({"alarm_control_panel", "switch", "select"})


def alarm_hidden(conn: sqlite3.Connection, principal: Principal, managed: set[str] | None = None) -> frozenset[str]:
    """SCOPE-LISTS-2820: the alarm's own rows this person is not shown. They need `alarm.view` where the entity itself is placed (its own
    placements: a shared room widens no alarm permission), in every list, on the map, in the search and on the push socket alike; a zone's
    sensor is a device like any other. Empty for a holder of the whole installation. `managed`: the alarm-managed set when it was read already."""
    wide, floors = visible_floors(conn, principal, ALARM_VIEW)
    if wide:
        return frozenset()
    if managed is None:
        from . import alarm

        managed = alarm.managed_controls(conn)
    owned = {e for e in managed if e.split(".", 1)[0] in ALARM_DOMAINS}
    # a panel that was removed or disabled is no longer managed; its mark and its past events are still the alarm's
    owned |= {r[0] for r in conn.execute("SELECT entity_id FROM ha_entities WHERE domain = 'alarm_control_panel'").fetchall()}
    placed = own_placements(conn) if owned else {}
    return frozenset(e for e in owned if not entity_visible(False, floors, placed, e))


def out_of_reach(conn: sqlite3.Connection, principal: Principal, permission: str) -> frozenset[str]:
    """PLACE-DENY-2830: the entities a deny on their place keeps from a holder of the whole installation; for everybody else those whose area
    decides (AREA-RULE-2830) and, for an operating permission, the groups with a member there; as a rule empty."""
    _wide, floors = visible_floors(conn, principal, permission)
    if not getattr(floors, "everywhere", False):
        return getattr(floors, "area_out", frozenset()) | frozenset(getattr(floors, "through", ()))
    placed = placements(conn)
    return frozenset(e for e in {*placed, *floors.mapped_out, *floors.through} if not entity_visible(False, floors, placed, e))


def keeps_from(conn: sqlite3.Connection, principal: Principal, *permissions: str) -> frozenset[str]:
    """RULES-DEVICES-2830: the entities a list that names devices leaves out for this person: those a deny on their place keeps from him for one
    of the permissions (`barred`), however he holds it. A device that merely stands outside what he was given stays named."""
    out: frozenset[str] = frozenset()
    for permission in permissions:
        wide, floors = visible_floors(conn, principal, permission)
        if wide or not (floors.denied or floors.mapped_out or floors.through):
            continue
        placed = placements(conn)
        out |= frozenset(e for e in {*placed, *floors.mapped_out, *floors.through} if barred(floors, placed, e))
    return out


def map_hidden(conn: sqlite3.Connection, principal: Principal) -> frozenset[str]:
    """What a plan does not show this person, now or in the past, whichever floor it is read on: the alarm's own rows, and what stands in a
    denied place. One rule for the map, its editor, the time scrub, the structure and a request that was opened on the map."""
    return alarm_hidden(conn, principal) | out_of_reach(conn, principal, "entity.state.read")


def map_item_hidden(conn: sqlite3.Connection, principal: Principal, resource_type: str, resource_id: str | None) -> bool:
    """`map_hidden` for one item of a plan; a camera follows its own scope."""
    if resource_type != "ha_entity" or not resource_id:
        return False
    if str(resource_id).split(".", 1)[0] in ALARM_DOMAINS and resource_id in alarm_hidden(conn, principal):
        return True
    return resource_id in out_of_reach(conn, principal, "entity.state.read")


def events_hidden(conn: sqlite3.Connection, principal: Principal, permission: str = "events.read") -> frozenset[str]:
    """The entities whose stored events and alerts this person is not shown: the alarm's own rows, and what stands in a denied place."""
    return alarm_hidden(conn, principal) | out_of_reach(conn, principal, permission)


def event_scope(conn: sqlite3.Connection, principal: Principal, permission: str) -> RowScope:
    """access.row_scope for whoever shows stored events: the events about an entity follow `events_hidden` as well."""
    return replace(row_scope(conn, principal, permission), entities_hidden=events_hidden(conn, principal, permission))


def event_hidden(conn: sqlite3.Connection, principal: Principal, ev: dict[str, Any]) -> bool:
    """Whether one stored event is about an entity this person is not shown; an event about no entity asks nothing."""
    return entity_events_hidden(conn, principal, event_entity(ev))


def entity_events_hidden(conn: sqlite3.Connection, principal: Principal, entity_id: str | None) -> bool:
    """`events_hidden` for one entity."""
    if not entity_id:
        return False
    if str(entity_id).split(".", 1)[0] in ALARM_DOMAINS and entity_id in alarm_hidden(conn, principal):
        return True
    return entity_id in out_of_reach(conn, principal, "events.read")


def entity_allowed(conn: sqlite3.Connection, principal: Principal, entity_id: str, permission: str) -> bool:
    """The placement rule for one entity; reading the state of the alarm's own rows needs `alarm.view` too (`alarm_hidden`)."""
    wide, floors = visible_floors(conn, principal, permission)
    if not wide and not entity_visible(False, floors, placements(conn), entity_id):
        return False
    return permission != "entity.state.read" or entity_id.split(".", 1)[0] not in ALARM_DOMAINS or entity_id not in alarm_hidden(conn, principal)


def control_allowed(conn: sqlite3.Connection, principal: Principal, entity_id: str) -> bool:
    """Whether the caller may run a single-entity action on `entity_id`: ha.entity.control at that entity's floor
    scope (any allow-listed domain), or devices.control at that scope for the DEVICES_CONTROL_DOMAINS only. Used by
    the shared /ha/entities/{id}/actions route (routers/ha.py); neither grant implies the other."""
    if entity_allowed(conn, principal, entity_id, "ha.entity.control"):
        return True
    return devices_control_reaches(conn, entity_id) and entity_allowed(conn, principal, entity_id, "devices.control")


def control_decision(conn: sqlite3.Connection, principal: Principal, entity_id: str) -> Decision | None:
    """The allowing decision behind control_allowed (installation-wide, else the first floor the entity is placed on) -
    what the action's audit rows record as the scope it was authorised under (T055). None = not allowed."""
    placed = placements(conn).get(entity_id, [])
    for perm in CONTROL_PERMISSIONS:
        if perm == "devices.control" and not devices_control_reaches(conn, entity_id):
            continue
        if denied_place(conn, principal, perm, entity_id) is not None:  # PLACE-DENY-2830: this grant does not reach it, the other one may
            continue
        share_floors = {f for p in placed for f in p.get("share_floors") or ()}
        denied_on_room = any(authorize(conn, principal, perm, ("floor", f)).reason == "explicit_deny" for f in share_floors)
        for target in [INSTALLATION] + [("floor", p["floor_id"]) for p in placed]:
            d = authorize(conn, principal, perm, target)
            if d.allowed and (target == INSTALLATION or not denied_on_room):  # CR-009: a deny on any floor of the room wins
                return d
        d = mapping_decision(conn, principal, perm, entity_id)  # round 14: the building binding through the home mapping
        if d is not None and not denied_on_room:
            return d
    return None


def control_checker(conn: sqlite3.Connection, principal: Principal) -> Callable[[str], bool]:
    """control_allowed as a per-entity predicate built once per request (the devices area's cards: one scope lookup
    per area instead of one per row)."""
    ha_wide, ha_floors = visible_floors(conn, principal, "ha.entity.control")
    dc_wide, dc_floors = visible_floors(conn, principal, "devices.control")
    placed = placements(conn) if (ha_floors or dc_floors) and not ha_wide else {}
    reaches = devices_control_reaches_checker(conn)

    def check(entity_id: str) -> bool:
        if entity_visible(ha_wide, ha_floors, placed, entity_id):
            return True
        return reaches(entity_id) and entity_visible(dc_wide, dc_floors, placed, entity_id)

    return check


def scoped_rows(conn: sqlite3.Connection, principal: Principal, permission: str, rows: list[dict[str, Any]]) -> tuple[list[dict[str, Any]], bool]:
    """`rows` (each with an `entity_id`) narrowed to what the caller may see, and whether it was narrowed at all.
    Raises the audited 403 when the caller holds the permission nowhere."""
    wide, floors = visible_floors(conn, principal, permission)
    if not wide and not floors:
        require(conn, principal, permission, INSTALLATION)
    if wide:
        return rows, False
    placed = placements(conn)
    return [r for r in rows if entity_visible(False, floors, placed, r["entity_id"])], True
