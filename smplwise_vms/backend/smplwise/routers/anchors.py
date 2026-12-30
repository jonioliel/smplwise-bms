"""Map anchors (placements) with optimistic revisions and tombstones; the floor map bundle used by the
viewer and the editor (ch. 12, 13)."""
from __future__ import annotations

import json
import sqlite3
from typing import Any

from fastapi import APIRouter, Depends, Query, Request
from pydantic import BaseModel, Field

from ..audit import audit
from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn, settings_of
from ..db import bump_permission_revision, new_id, now_iso
from ..errors import ApiError, conflict, not_found
from ..i18n import localize_for
from ..rbac import Principal, authorize, require
from ..services import anchors_store as store
from ..services import door_authority, floor_images, place_guard, plan_anchor_scope, plan_bakes
from ..services.access import camera_reach_for_placement, camera_scope, floor_reach, require_camera_placement, require_floor_read
from ._common import rid as _rid
from .catalog import building_row, floor_row, get_building, get_floor, get_site, site_row
from ..services.timeutil import parse_utc
from .plans import needs_alignment, version_at, version_row
from .settings import read_settings
from ..services.settings_store import setting_value
from ..wire import anchors as W
from ..wire import wire
from ..error_text import tpl

router = APIRouter()


def anchor_row(r: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": r["id"], "floor_id": r["floor_id"], "plan_version_id": r["plan_version_id"], "resource_type": r["resource_type"],
        "resource_id": r["resource_id"], "position": {"x": r["x"], "y": r["y"]}, "rotation_degrees": r["rotation_degrees"],
        "field_of_view_degrees": r["field_of_view_degrees"], "layer_id": r["layer_id"], "label": r["label"], "revision": r["revision"],
        "effective_from": r["effective_from"], "effective_to": r["effective_to"], "updated_at": r["updated_at"],
        "coverage_radius": r["coverage_radius"], "coverage_polygon": _polygon(r["coverage_polygon"]),
        "label_pos": r["label_pos"] or "auto",
        "level_id": r["level_id"] if "level_id" in r.keys() else None,
        "mount_height_m": r["mount_height_m"] if "mount_height_m" in r.keys() else None,
        "tilt_deg": r["tilt_deg"] if "tilt_deg" in r.keys() else None,
    }


def _polygon(raw: str | None) -> list[list[float]] | None:
    if not raw:
        return None
    try:
        pts = json.loads(raw)
    except ValueError:
        return None
    return pts if isinstance(pts, list) and len(pts) >= 3 else None


COVERAGE_KEYS = ("coverage_radius", "coverage_polygon")
# Fields an explicit null clears in a PATCH (absent = unchanged): the coverage pair, the 3D pair (T087), the label and
# the field of view (null = no cone; ruling R-P4-T3-1).
NULLABLE_KEYS = COVERAGE_KEYS + ("mount_height_m", "tilt_deg", "label", "field_of_view_degrees")


def _check_polygon(pts: list[list[float]] | None) -> str | None:
    """JSON text of a valid polygon (3..40 points, each [x, y] within the plan) or None; raises 422 otherwise."""
    if pts is None:
        return None
    if not 3 <= len(pts) <= 40 or any(len(p) != 2 or not all(isinstance(v, (int, float)) and 0 <= v <= 1 for v in p) for p in pts):
        raise ApiError(422, "validation", "מצולע הכיסוי צריך 3 עד 40 נקודות בתוך התוכנית.")
    return json.dumps([[round(float(p[0]), 4), round(float(p[1]), 4)] for p in pts])


def camera_row(r: sqlite3.Row) -> dict[str, Any]:
    try:
        caps = json.loads(r["capabilities_json"] or "{}")
    except ValueError:
        caps = {}
    return {
        "id": r["id"], "recorder_id": r["recorder_id"], "channel": r["channel"], "name": r["alias"] or r["name_source"] or f"ערוץ {r['channel']}",
        "name_source": r["name_source"], "alias": r["alias"], "enabled": bool(r["enabled"]), "sort_order": r["sort_order"],
        "main_track": r["main_track"], "sub_track": r["sub_track"], "status": r["status"], "last_seen_at": r["last_seen_at"],
        "stream": caps.get("stream"),
        # CR-008 D7: the main / sub stream encodings from the NVR and whether each plays over WebRTC (services/stream_codecs)
        "encoding": caps.get("encoding") if isinstance(caps.get("encoding"), dict) else None,
        # N1 review note: `r["grid_col_span"]` alone is NOT safe here even after migration 0023 ships - this
        # exact defensive fallback pattern already exists for the anchor 3D fields two lines up, precisely
        # because test_anchor_3d.py's own "populated database from before 0021" test runs this CURRENT router
        # code against a database deliberately kept at an older migration set (an earlier, unrelated migration
        # is what that test is about) - camera_row() is called from that same code path. Removing the fallback
        # broke that pre-existing test; keeping it costs nothing once every row genuinely has the column.
        "grid_col_span": r["grid_col_span"] if "grid_col_span" in r.keys() else 1,
        # wall arrangement: hidden in the all-cameras wall (same old-database fallback as grid_col_span above)
        "wall_hidden": bool(r["wall_hidden"]) if "wall_hidden" in r.keys() else False,
    }


def removed_recorder_cameras(conn: sqlite3.Connection) -> set[str]:
    """CR-024: the cameras of recorders an administrator removed (disabled and invisible; their rows and history are kept)."""
    try:
        return {r[0] for r in store.removed_recorder_camera_rows(conn)}
    except sqlite3.OperationalError:  # a database before 0055
        return set()


def get_anchor(conn: sqlite3.Connection, anchor_id: str) -> sqlite3.Row:
    row = store.live_anchor(conn, anchor_id)
    if not row:
        raise not_found("העוגן לא נמצא.")
    return row


def _current_version(conn: sqlite3.Connection, floor_id: str) -> sqlite3.Row | None:
    return store.published_version(conn, floor_id)


def _zones_for(conn: sqlite3.Connection, floor_id: str) -> list[dict[str, Any]]:
    from .zones import floor_zones  # local import: zones depends on this module

    return floor_zones(conn, floor_id)


def _marked_zones(conn: sqlite3.Connection, floor_id: str, can_name: Any = None) -> list[dict[str, Any]]:
    """The floor's rooms; one that other floors show too carries `shared` (role "home"; CR-009: the floor chip is drawn
    on the home map as well)."""
    from ..services import shared_spaces

    marks = shared_spaces.home_zone_marks(conn, floor_id, can_name)
    return [dict(z, shared=marks[z["id"]]) if z["id"] in marks else z for z in _zones_for(conn, floor_id)]


def _editor_version(conn: sqlite3.Connection, floor_id: str) -> sqlite3.Row | None:
    draft = store.newest_draft(conn, floor_id)
    return draft or _current_version(conn, floor_id)


@router.get("/floors/{floor_id}/map", **wire(W.FloorMap))
def floor_map(floor_id: str, request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn), draft: bool = False, at: str | None = None) -> dict[str, Any]:
    """Everything the map needs in one call. `draft=true` (editors) prefers the latest draft background; `at=<UTC>`
    returns the version that was published at that instant and the anchors effective then (historical map, T038)."""
    f = get_floor(conn, floor_id)
    # T055: "floor" = a binding on the floor or above; "cameras" = only camera-scoped bindings for cameras anchored
    # here - the drawing and those cameras' anchors, nothing else of the floor (no entities, zones, circuit states)
    reach = require_floor_read(conn, principal, floor_id)
    cam_scope = camera_scope(conn, principal, "map.read")
    camera_only = reach == "cameras"
    can_edit = authorize(conn, principal, "placement.edit", ("floor", floor_id)).allowed
    can_structure = authorize(conn, principal, "map.edit", ("floor", floor_id)).allowed  # loading a structure draft needs map.edit
    can_publish = authorize(conn, principal, "map.publish", ("floor", floor_id)).allowed
    at_iso: str | None = None
    history: str | None = None
    history_from = store.first_published_at(conn, floor_id)
    if at:
        try:
            at_iso = parse_utc(at).strftime("%Y-%m-%dT%H:%M:%SZ")
        except ValueError:
            raise ApiError(422, "validation", "זמן חייב להיות UTC (Z).")
    if at_iso and history_from and at_iso >= history_from:
        # the floor's map history begins with its first publish; from then on the version and the anchors of that instant
        history = "exact"
        version = version_at(conn, floor_id, at_iso)
        anchors = store.floor_anchors_at(conn, floor_id, at_iso)
    else:
        # before the history begins (or without `at`): the current map, so older events still get a map
        history = "current" if at_iso else None
        version = _editor_version(conn, floor_id) if (draft and can_edit and not at_iso) else _current_version(conn, floor_id)
        anchors = store.floor_anchors(conn, floor_id)
    # T055: a camera the caller cannot see is not in the bundle - not as an anchor, not in the camera list; a
    # camera-only reader gets camera anchors alone
    anchors = [a for a in anchors if (cam_scope.allows(a["resource_id"]) if a["resource_type"] == "camera" else not camera_only)]
    if not at_iso:  # CR-024: the cameras of a removed recorder leave the current map (their anchors stay for the history view)
        gone = removed_recorder_cameras(conn)
        anchors = [a for a in anchors if not (a["resource_type"] == "camera" and a["resource_id"] in gone)]
    from ..services import geometry_store, ha_scope, plan_catalog, shared_spaces

    # SCOPE-LISTS-2820: the alarm's own rows need alarm.view on the map too, for whoever places devices as well: nothing of them is in the
    # answer. With alarm.view it is the state alone - `actions` of an alarm-managed row is always empty (below)
    # PLACE-DENY-2830: nor what stands in a denied place as well, or belongs to one
    map_hidden = frozenset() if camera_only else ha_scope.map_hidden(conn, principal)
    if map_hidden:
        anchors = [a for a in anchors if not (a["resource_type"] == "ha_entity" and a["resource_id"] in map_hidden)]

    geometry_row = None
    if version is not None:
        if at_iso and history == "exact":
            geometry_row = geometry_store.at_row(conn, version["id"], at_iso)
        elif draft and can_edit and can_structure and not at_iso:
            geometry_row = geometry_store.draft_row(conn, version["id"]) or geometry_store.published_row(conn, version["id"])
        else:
            geometry_row = geometry_store.published_row(conn, version["id"])
    geometry = geometry_store.ref(geometry_row)
    if geometry is not None and geometry_row is not None:
        # security review 2.4.2 L1: the hash the geometry read hands this reader (a withheld reference changes it), never
        # the stored one - the map keys its cached structure by it and asks the geometry read on a miss
        _row = geometry_row
        geometry = {**geometry, "doc_hash": plan_anchor_scope.served_hash(_row["doc_hash"], lambda: geometry_store.load_doc(_row),
                                                                          plan_anchor_scope.visibility(conn, principal, floor_id))}
    levels = geometry_store.levels_of(geometry_row)
    circuits = [] if camera_only else geometry_store.circuits_of(geometry_row)
    # CR-009: the rooms other floors share with this one - their zones, anchors and circuits in this plan's coordinates
    # (the structure itself comes with the geometry document); a reader denied on the home floor gets none (deny wins)
    share_mode = "at" if (at_iso and history == "exact") else ("draft" if geometry_row is not None and geometry_row["status"] == "draft" else "published")
    share_at = at_iso if share_mode == "at" else None
    can_attach = lambda hf: authorize(conn, principal, "map.read", ("floor", hf)).reason != "explicit_deny"  # noqa: E731
    can_name = lambda fid: floor_reach(conn, principal, fid) is not None  # noqa: E731 - review L1: names of readable floors only
    mirrored_zones, mirrored = shared_spaces.bundle_parts(conn, floor_id, version, share_at, can_attach=can_attach, can_name=can_name)
    # owner 2026-09-30: a member shows through the shared space only as far as the reader's OWN permissions allow that
    # member - a camera through camera_scope, a device through its entity's visibility (a deny on it hides it)
    from .ha import _entity_allowed as _member_entity_ok

    mirrored = [(a, o) for a, o in mirrored if (cam_scope.allows(a["resource_id"]) if a["resource_type"] == "camera"
                                                else (not camera_only and _member_entity_ok(conn, principal, a["resource_id"], "entity.state.read")))]
    if not camera_only:
        from ..services import plan_geometry as _pg

        from .ha import _entity_allowed as _readable_entity

        # a circuit of a room another floor owns reads its switch only for a reader who may see that entity (a member of
        # the room, or placed on a floor of theirs) - naming a switch in the room's content grants nothing (review B1)
        circuits = circuits + [k for k in shared_spaces.mirrored_circuits(conn, floor_id, share_mode, share_at, can_attach=can_attach)
                               if isinstance(k.get("switch_entity_id"), str) and _pg.SWITCH_RE.match(k["switch_entity_id"])
                               and _readable_entity(conn, principal, k["switch_entity_id"], "entity.state.read")]
    # the editor's hint (review B1): an anchor inside a shared room that is not a member stays on its floor; whoever holds
    # the share rights is offered "הוסף לחלל המשותף"; members show where they belong
    candidates = shared_spaces.room_candidates(conn, floor_id) if can_edit and not at_iso else {}
    members_here = shared_spaces.members_on_floor(conn, floor_id) if not camera_only else {}
    tag = shared_spaces.shared_tag(conn, floor_id, share_mode, share_at)
    if geometry is not None and tag:
        geometry = {**geometry, "view_hash": f"{geometry['doc_hash']}-s{tag}"}
    # the placement editor lists the cameras it may place (security review T055 B1: cameras it already reaches, or
    # every camera but its denied ones for an installation-wide placement.edit holder) plus the ones it sees here; a
    # viewer's list is the visible cameras on this map (below)
    placeable = camera_reach_for_placement(conn, principal) if can_edit else None
    hidden = removed_recorder_cameras(conn) if not at_iso else set()  # CR-024: a removed recorder's cameras are not offered or listed
    from ..recorder_scope import is_disabled

    # CR-024 section 7.2: a disabled recorder's cameras keep their place on the map but are marked `recorder_enabled: false`
    # (no live picture, no snapshot, not offered for a saved view) - the same flag `GET /cameras` carries
    cameras = {r["id"]: dict(camera_row(r), recorder_enabled=not is_disabled(r["recorder_id"]))
               for r in store.cameras_in_order(conn)
               if r["id"] not in hidden and (cam_scope.allows(r["id"]) or (placeable is not None and placeable.allows(r["id"])))}
    from ..services import ha_bridge, ha_history, ha_sync, intercom_doors

    # CR-009: the members of a shared room anchored on another floor are read like the floor's own
    entity_ids = sorted({a["resource_id"] for a in [*anchors, *(m[0] for m in mirrored)] if a["resource_type"] == "ha_entity"} - map_hidden)
    from ..services import alarm as alarm_svc

    # CR-010 review B1 / re-review L-c: what the alarm owns is read-only here - computed ONCE per request (a shared
    # room's alarm-managed members stay read-only on every floor that shows them)
    managed = alarm_svc.managed_controls(conn) if (entity_ids or circuits) else set()
    entities: dict[str, Any] = {}
    ha_hist = None
    if entity_ids:
        can_control = authorize(conn, principal, "ha.entity.control", ("floor", floor_id)).allowed
        refused = ha_scope.out_of_reach(conn, principal, "ha.entity.control") if can_control else frozenset()  # PLACE-DENY-2830: no control that the server refuses
        states_at = ha_history.state_at(conn, entity_ids, at_iso) if at_iso else {}
        if at_iso and str(setting_value(conn, "history.ha_secondary")) == "true":
            # S2: the Home Assistant recorder fills what the local history does not know (marked as a secondary source)
            missing = [e for e in entity_ids if not states_at.get(e, {}).get("known")]
            if missing:
                states_at.update(ha_history.recorder_state_at(missing, at_iso))
        if at_iso and str(setting_value(conn, "history.ha_secondary")) == "true":
            # S2: the Home Assistant recorder fills what the local history does not know (marked as a secondary source)
            missing = [e for e in entity_ids if not states_at.get(e, {}).get("known")]
            if missing:
                states_at.update(ha_history.recorder_state_at(missing, at_iso))
        hide_past_presence = False
        if at_iso:
            from ..services import timescrub

            # CR-TIMESCRUB101 section 6: with the time scrub on, the past of presence sensors needs history.presence - the bundle
            # at an instant must not hand out what the snapshot locks (flag off: exactly today's bundle)
            hide_past_presence = timescrub.enabled(read_settings(conn)) and not authorize(conn, principal, "history.presence", ("floor", floor_id)).allowed
        station_doors = intercom_doors.wiskey_lock_ids(conn)
        for r in store.entities(conn, entity_ids):
            e = ha_sync.entity_row(r)
            if hide_past_presence and timescrub.layer_of(r["domain"], r["device_class"], r["entity_id"], None) == "presence":
                states_at[r["entity_id"]] = {"state": None, "changed_at": None, "known": False, "reason": "לא מורשה", "source": "vms"}
            e["alarm_managed"] = e["entity_id"] in managed
            if e["entity_id"] in station_doors:
                e["wiskey_door"] = True  # MAP-STATION-DOOR-2850: as in the devices list - display only, the map waits longer for its answer
            e["actions"] = ha_bridge.actions_for(e["domain"]) if (can_control and not at_iso and not e["alarm_managed"] and e["entity_id"] not in refused) else []
            if at_iso:
                # historical bundle: the live state is not the answer; state_at is (known only when the history covers t)
                e["state_at"] = states_at.get(e["entity_id"], {"state": None, "changed_at": None, "known": False, "reason": "אין היסטוריה"})
                e["state"] = None
            entities[e["entity_id"]] = e
    if at_iso:
        ha_hist = ha_history.coverage(conn)
    circuit_states: dict[str, Any] = {}
    if circuits:
        # The switch of a circuit is the live state of its lamps (design 2a, rule 2). Control mirrors the entity
        # action route's own scope check exactly (_entity_allowed - placement or installation-wide), never a bare
        # floor-scoped permission: a draft circuit is not yet validated against Home Assistant's catalogue (the
        # switch/light shape check is an error-severity but non-structural issue, so it blocks publish but not saving
        # the draft) and may name any entity id, so its state is shown only once the switch is placed (an anchor, or a
        # published circuit) or the caller already holds entity.state.read on it directly - a published document's
        # circuits are always already placed, so reading one needs nothing beyond the floor's map.read (review R1).
        from .ha import _entity_allowed

        is_draft_geometry = geometry_row is not None and geometry_row["status"] == "draft"
        switch_ids = sorted({c["switch_entity_id"] for c in circuits})
        rows = {r["entity_id"]: ha_sync.entity_row(r) for r in store.entities(conn, switch_ids)}
        hist = ha_history.state_at(conn, switch_ids, at_iso) if at_iso else {}
        for c in circuits:
            eid = c["switch_entity_id"]
            e = rows.get(eid)
            control = bool(not at_iso and e is not None and not e["removed_at"] and not e["disabled"] and _entity_allowed(conn, principal, eid, "ha.entity.control"))
            if control:
                control = eid not in managed and eid not in map_hidden  # CR-010 review B1; PLACE-DENY-2830
            readable = eid not in map_hidden and ((not is_draft_geometry) or control or _entity_allowed(conn, principal, eid, "entity.state.read"))
            past = hist.get(eid, {})
            state = (past.get("state") if at_iso else (e["state"] if e else None)) if readable else None
            known = (bool(past.get("known")) if at_iso else e is not None) if readable else False
            circuit_states[c["id"]] = {
                "entity_id": eid, "name": c.get("name"), "color_token": c.get("color_token"), "member_ids": list(c.get("member_ids") or []), "power_w": c.get("power_w"),
                "state": state, "known": known, "fresh": bool(e and e["fresh"]) and not at_iso and readable, "available": bool(e and e["available"]) and readable,
                "can_control": control,
                "actions": [a for a in ha_bridge.actions_for(e["domain"]) if a["id"].endswith(("turn_on", "turn_off"))] if control else [],
            }
    b = get_building(conn, f["building_id"])
    s = get_site(conn, b["site_id"])
    return {
        "floor": floor_row(conn, f),
        "building": building_row(b),
        "site": site_row(s),
        "plan": localize_for(conn, principal, version_row(version)) if version else None,  # I18N-SYSNOTES-2630: a restored version's note
        "geometry": geometry,
        "catalog_revision": plan_catalog.revision(conn),
        "levels": levels,
        "circuit_states": circuit_states,
        "anchors": [dict(anchor_row(a), camera=cameras.get(a["resource_id"]) if a["resource_type"] == "camera" else None, entity=entities.get(a["resource_id"]) if a["resource_type"] == "ha_entity" else None,
                        **({"room_candidate": candidates[a["id"]]} if a["id"] in candidates else {}), **({"shared_member": members_here[(a["resource_type"], a["resource_id"])]} if (a["resource_type"], a["resource_id"]) in members_here else {})) for a in anchors]
                   + [dict(anchor_row(a), **over, camera=cameras.get(a["resource_id"]) if a["resource_type"] == "camera" else None, entity=entities.get(a["resource_id"]) if a["resource_type"] == "ha_entity" else None)
                      for a, over in mirrored],
        "ha_sync": ha_sync.STATE.as_dict(),
        "zones": [] if camera_only else _marked_zones(conn, floor_id, can_name) + mirrored_zones,
        "floor_images": None if camera_only else floor_images.bundle_part(conn, floor_id),  # K88: the floor's own picture(s) and alignment
        # CR-029 S3: the current stills / masks / lightmaps per level - security review 2.4.7 M1 / L1: the served bake key and
        # each mask's `?v=` of the copy this reader's camera scope lets them have
        "bakes": None if camera_only else plan_bakes.bundle_part(conn, floor_id, settings=settings_of(request),
                                                                visible=plan_anchor_scope.visibility(conn, principal, floor_id)),
        "reach": reach,
        "needs_alignment": needs_alignment(conn, version, anchors),
        "at": at_iso,
        "history": history,
        "history_from": history_from,
        "ha_history": ha_hist,
        "permissions": {"edit": can_edit, "publish": can_publish, "import": authorize(conn, principal, "map.import", ("floor", floor_id)).allowed,
                        "structure": can_structure},
        # the placement editor's list: exactly the cameras it may place (placement.edit on their chain, T055 re-review)
        "cameras": [c for c in cameras.values() if placeable.allows(c["id"])] if placeable is not None else [c for c in cameras.values() if any(a["resource_id"] == c["id"] for a in [*anchors, *(m[0] for m in mirrored)])],
    }


# ---------------------------------------------------------------- CR-TIMESCRUB101 slice 1: the building at an instant / over a period

def _scrub_guard(conn: sqlite3.Connection) -> dict[str, Any]:
    """The module flag (default off, section 8): off = the routes do not exist (404 feature_off)."""
    from ..services import timescrub

    s = read_settings(conn)
    if not timescrub.enabled(s):
        raise ApiError(404, "feature_off", "ציר הזמן של הבניין כבוי.")
    return s


def _scrub_instant(value: str | None, name: str) -> str:
    try:
        return parse_utc(value or "").strftime("%Y-%m-%dT%H:%M:%SZ")
    except (ValueError, TypeError):
        raise ApiError(422, "validation", tpl("{name}: זמן חייב להיות UTC (Z).", name=name))


def _note_presence_view(conn: sqlite3.Connection, principal: Principal, floor_id: str, request: Request) -> None:
    """Section 6: one audit row per (user, floor, UTC day) whenever the presence layer was served - never one per cursor move."""
    day = now_iso()[:10]
    seen = store.presence_view_noted(conn, principal.user_id, floor_id, day)
    if seen is None:
        audit(conn, actor=principal, action="history.presence.view", decision="allowed", resource_type="floor", resource_id=floor_id, request_id=_rid(request))


def _scrub_cameras(conn: sqlite3.Connection, principal: Principal, floor_id: str) -> tuple[list[str], bool, bool]:
    """The floor's current camera anchors the caller may play back (video.playback per camera), and whether any event of them is readable."""
    play = camera_scope(conn, principal, "video.playback")
    ev = camera_scope(conn, principal, "events.read")
    ids = sorted({r[0] for r in store.floor_camera_ids(conn, floor_id)})
    gone = removed_recorder_cameras(conn)
    allowed = [c for c in ids if c not in gone and play.allows(c)]
    cameras_ok = bool(allowed) or authorize(conn, principal, "video.playback", ("floor", floor_id)).allowed
    events_ok = any(ev.allows(c) for c in ids) or authorize(conn, principal, "events.read", ("floor", floor_id)).allowed
    return allowed, cameras_ok, events_ok


@router.get("/floors/{floor_id}/history/snapshot", **wire(W.FloorHistorySnapshot))
def floor_history_snapshot(floor_id: str, request: Request, at: str | None = None, principal: Principal = Depends(current_principal_ro),
                           conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The floor at one instant, layer by layer, each authorised on its own (a layer the caller may not see: `not_permitted`, no data)."""
    from ..services import timescrub

    settings = _scrub_guard(conn)
    get_floor(conn, floor_id)
    reach = require_floor_read(conn, principal, floor_id)
    at_iso = _scrub_instant(at, "at")
    cams, cams_ok, events_ok = _scrub_cameras(conn, principal, floor_id)
    if reach != "floor":  # T055: a camera-only reader sees the cameras it reaches, nothing else of the floor
        events_ok = False
    out = timescrub.snapshot(conn, principal, floor_id, at_iso, reach, settings, cams, cams_ok, events_ok)
    if out["layers"]["presence"]["status"] not in ("not_permitted", "empty"):
        _note_presence_view(conn, principal, floor_id, request)
    return out


@router.get("/floors/{floor_id}/history/range", **wire(W.FloorHistoryRange))
def floor_history_range(floor_id: str, request: Request, frm: str | None = Query(default=None, alias="from"), to: str | None = None,
                        layers: str | None = None, step: int | None = Query(default=None, ge=1, le=86400),
                        principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """Change-points per entity over a period (section 4.2): exact, or bucketed above MAX_POINTS (`bucket_s`); at most
    `history.range_max_days` days (422 range_too_long) and ROW_SCAN_CAP native rows (413 range_too_large)."""
    from ..services import timescrub

    settings = _scrub_guard(conn)
    get_floor(conn, floor_id)
    reach = require_floor_read(conn, principal, floor_id)
    lo, hi = _scrub_instant(frm, "from"), _scrub_instant(to, "to")
    if hi <= lo:
        raise ApiError(422, "validation", "סוף התקופה חייב להיות אחרי תחילתה.")
    max_days = timescrub.range_max_days(settings)
    if (parse_utc(hi) - parse_utc(lo)).total_seconds() > max_days * 86400:
        raise ApiError(422, "range_too_long", tpl("תקופה ארוכה מדי: עד {max_days} ימים בבקשה אחת.", max_days=max_days), details={"max_days": max_days})
    wanted = [x for x in (layers.split(",") if layers else timescrub.RANGE_LAYERS) if x]
    unknown = [x for x in wanted if x not in timescrub.RANGE_LAYERS]
    if unknown:
        raise ApiError(422, "validation", "שכבה לא מוכרת.", details={"layers": unknown})
    try:
        out = timescrub.history_range(conn, principal, floor_id, lo, hi, reach, wanted, step)
    except timescrub.RangeTooLarge as exc:
        raise ApiError(413, "range_too_large", "יותר מדי שינויים בתקופה הזאת; קצרו את החלון.", details={"limit": "range_too_large", "rows": exc.rows, "cap": timescrub.ROW_SCAN_CAP})
    if "presence" in out["layers"] and out["layers"]["presence"]["status"] not in ("not_permitted", "empty"):
        _note_presence_view(conn, principal, floor_id, request)
    return out


class AnchorIn(BaseModel):
    resource_type: str = Field(pattern="^(camera|ha_entity)$")
    resource_id: str = Field(min_length=1, max_length=120)
    x: float = Field(ge=0, le=1)
    y: float = Field(ge=0, le=1)
    rotation_degrees: float = Field(default=0, ge=0, lt=360)
    field_of_view_degrees: float | None = Field(default=None, gt=0, le=360)
    layer_id: str = Field(default="cameras", max_length=40)
    level_id: str | None = Field(default=None, max_length=64)  # free text: not checked against the document's levels
    label: str | None = Field(default=None, max_length=120)
    coverage_radius: float | None = Field(default=None, gt=0, le=1)  # fraction of the plan width
    coverage_polygon: list[list[float]] | None = None  # [[x, y], ...] normalized
    mount_height_m: float | None = Field(default=None, ge=0, le=30)  # metres above the level's floor (T087); null = the kind's default
    tilt_deg: float | None = Field(default=None, ge=-90, le=90)  # positive = down
    label_pos: str | None = Field(default=None, pattern="^(auto|top|bottom|left|right)$")
    label_pos: str | None = Field(default=None, pattern="^(auto|top|bottom|left|right)$")


class AnchorPatch(BaseModel):
    revision: int = Field(ge=1)
    x: float | None = Field(default=None, ge=0, le=1)
    y: float | None = Field(default=None, ge=0, le=1)
    rotation_degrees: float | None = Field(default=None, ge=0, lt=360)
    field_of_view_degrees: float | None = Field(default=None, gt=0, le=360)
    layer_id: str | None = Field(default=None, max_length=40)
    level_id: str | None = Field(default=None, max_length=64)  # free text: not checked against the document's levels
    label: str | None = Field(default=None, max_length=120)
    # coverage: an explicit null clears it (back to the default cone); absent = unchanged
    coverage_radius: float | None = Field(default=None, gt=0, le=1)
    coverage_polygon: list[list[float]] | None = None
    mount_height_m: float | None = Field(default=None, ge=0, le=30)  # metres above the level's floor (T087); null = the kind's default
    tilt_deg: float | None = Field(default=None, ge=-90, le=90)  # positive = down
    label_pos: str | None = Field(default=None, pattern="^(auto|top|bottom|left|right)$")
    label_pos: str | None = Field(default=None, pattern="^(auto|top|bottom|left|right)$")


@router.get("/floors/{floor_id}/anchors", **wire(W.AnchorList))
def list_anchors(floor_id: str, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    get_floor(conn, floor_id)
    require(conn, principal, "map.read", ("floor", floor_id))
    rows = store.floor_anchors(conn, floor_id)
    scope = camera_scope(conn, principal, "map.read")  # T055: a denied camera's anchor is not listed
    gone = removed_recorder_cameras(conn)  # CR-024: a removed recorder's cameras are not on the current map
    from ..services import ha_scope

    map_hidden = ha_scope.map_hidden(conn, principal)  # SCOPE-LISTS-2820: as on the map
    return {"anchors": [anchor_row(r) for r in rows if (r["resource_id"] not in map_hidden if r["resource_type"] != "camera"
                                                        else scope.allows(r["resource_id"]) and r["resource_id"] not in gone)]}


def _not_shown(conn: sqlite3.Connection, principal: Principal, request: Request, action: str, floor_id: str, resource_type: str, resource_id: str) -> bool:
    """SCOPE-LISTS-2820, PLACE-DENY-2830: a device this person is not shown on the map - placing, moving or removing it answers as for an item that is not there.
    The action log keeps the refusal (PERMISSION-CHECKS-2820)."""
    from ..services import ha_scope

    if not ha_scope.map_item_hidden(conn, principal, resource_type, resource_id):
        return False
    audit(conn, actor=principal, action=action, decision="denied", resource_type="floor", resource_id=floor_id, reason="entity_not_shown", request_id=_rid(request),
          details={"resource": f"{resource_type}:{resource_id}"})
    return True


def _shared_error(exc: Exception) -> ApiError:
    return ApiError(exc.status, exc.code, exc.message, details=exc.details)  # type: ignore[attr-defined]


@router.post("/floors/{floor_id}/anchors", status_code=201, **wire(W.Anchor))
def create_anchor(floor_id: str, body: AnchorIn, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    get_floor(conn, floor_id)
    require(conn, principal, "placement.edit", ("floor", floor_id))
    version = _editor_version(conn, floor_id)
    if not version:
        raise conflict("no_plan", "לקומה אין תוכנית; העלה תוכנית לפני הצבת פריטים.")
    if body.resource_type == "camera" and not store.camera_exists(conn, body.resource_id):
        raise ApiError(422, "validation", "המצלמה אינה רשומה במערכת.")
    if body.resource_type == "camera":
        # T055 B1: placing a camera widens who reaches it - only an editor who already reaches it on its current chain
        # (or holds placement.edit installation-wide, minus its denied cameras) may put it on this floor
        require_camera_placement(conn, principal, body.resource_id)
    if body.resource_type == "ha_entity":
        ent = store.live_entity_domain(conn, body.resource_id)
        if not ent or _not_shown(conn, principal, request, "anchor.create", floor_id, body.resource_type, body.resource_id):
            raise ApiError(422, "validation", "ההתקן אינו בקטלוג המערכת.")
        from ..services import devices as _dsvc  # CR-014: a schedule is not a placeable device

        if _dsvc.is_scheduler(conn, body.resource_id):
            raise ApiError(422, "not_placeable", "תזמון אינו התקן ואי אפשר למקם אותו על המפה.")
        if body.layer_id == "cameras":  # default layer by domain unless the editor chose one
            body.layer_id = "doors" if ent["domain"] in ("lock", "cover") else "lights" if ent["domain"] in ("light", "switch", "fan") else "sensors"
        if door_authority.is_door_entity(conn, body.resource_id):
            _require_door_placement(conn, principal, request, body.resource_id, floor_id)  # a WisKey door: its own source check (SEC-WXD M2)
        else:
            _require_entity_placement(conn, principal, request, body.resource_id, floor_id)  # FIX-SA4-2572 (SA4-01): every other entity
    dup = store.placed_anchor(conn, floor_id, body.resource_type, body.resource_id)
    if dup:
        raise conflict("already_placed", "הפריט כבר מוצב על הקומה הזו.", anchor_id=dup["id"])
    aid, now = new_id(), now_iso()
    guard = place_guard.PlaceGuard(conn, principal)
    store.insert_anchor(conn, (aid, floor_id, version["id"], body.resource_type, body.resource_id, body.x, body.y, body.rotation_degrees, body.field_of_view_degrees, body.layer_id, body.label, now,
                               principal.user_id, principal.user_id, now, body.coverage_radius, _check_polygon(body.coverage_polygon), body.label_pos, body.level_id or None, body.mount_height_m,
                               body.tilt_deg))
    guard.check()
    door = body.resource_type == "ha_entity" and door_authority.is_door_entity(conn, body.resource_id)
    audit(conn, actor=principal, action="anchor.create", decision="allowed", resource_type="floor", resource_id=floor_id, request_id=_rid(request),
          details={"anchor_id": aid, "resource": f"{body.resource_type}:{body.resource_id}", "x": body.x, "y": body.y, **({"door": True} if door else {})})
    if door:
        bump_permission_revision(conn)  # SEC-WXD M2: who holds door.unlock for this door may have changed
    return anchor_row(get_anchor(conn, aid))


def _require_door_placement(conn: sqlite3.Connection, principal: Principal, request: Request, entity_id: str, floor_id: str, action: str = "anchor.create") -> None:
    """SEC-WXD M2: a WisKey door's lock entity is placed on (or taken off) a floor only by someone who already holds
    door.unlock for it on its current chain (or a role administrator) - placing it otherwise would hand every door.unlock
    holder of that floor the door. Refused with an audited 403."""
    if not door_authority.is_door_entity(conn, entity_id) or door_authority.placement_allowed(conn, principal, entity_id):
        return
    audit(conn, actor=principal, action=action, decision="denied", resource_type="floor", resource_id=floor_id, reason="door_unlock_required",
          request_id=_rid(request), details={"resource": f"ha_entity:{entity_id}"})
    raise ApiError(403, "forbidden", "מיקום מנעול של דלת אינטרקום דורש הרשאת פתיחה לדלת זו.", details={"permission": door_authority.UNLOCK, "reason": "door_unlock_required"})


ENTITY_PLACEMENT_TEXT = "מיקום התקן שמוצב בבניין אחר, או שעוד לא מוצב בשום מקום, דורש הרשאת עריכת מיקום במקום שבו הוא נמצא עכשיו או בכל המערכת."


def _require_entity_placement(conn: sqlite3.Connection, principal: Principal, request: Request, entity_id: str, floor_id: str) -> None:
    """FIX-SA4-2572 (fourth deep review SA4-01, owner decision a): an HA entity is put on a floor only by an editor who already
    holds placement.edit where it is now (services/access.entity_placement_allowed) - placing it otherwise hands the floor's
    device-control and alarm holders a device of another building, or one nobody placed yet. Refused with an audited 403.
    PLACE-GUARD-2830: nor by an editor whom a deny on a place keeps from the device, when this mark would hand it to him."""
    from ..services.access import entity_anchor_floors, entity_placement_allowed

    if entity_placement_allowed(conn, principal, entity_id) and not place_guard.mark_frees(conn, principal, entity_id, floor_id):
        return
    placed = bool(entity_anchor_floors(conn, entity_id))
    audit(conn, actor=principal, action="anchor.create", decision="denied", resource_type="floor", resource_id=floor_id, reason="entity_placement_required",
          request_id=_rid(request), details={"resource": f"ha_entity:{entity_id}", "placed_elsewhere": placed})
    raise ApiError(403, "forbidden", ENTITY_PLACEMENT_TEXT,
                   details={"permission": "placement.edit", "reason": "entity_placement_required", "scope": "current_floors" if placed else "installation"})


def _anchor_edit_scope(conn: sqlite3.Connection, principal: Principal, a: sqlite3.Row, from_floor_id: str | None):
    """The floor whose placement.edit authorizes an edit of this anchor and, for an edit made on another floor's map
    (CR-009 decision 1: a shared room is edited from either floor), the share and placement it goes through."""
    if not from_floor_id or from_floor_id == a["floor_id"]:
        require(conn, principal, "placement.edit", ("floor", a["floor_id"]))
        return None
    from ..services import shared_spaces

    get_floor(conn, from_floor_id)
    try:
        via = shared_spaces.anchor_via(conn, a, from_floor_id)
    except shared_spaces.SharedEditError as exc:
        raise _shared_error(exc)
    # security review M1: a deny on the anchor's own floor wins over decision 1's "edit from either floor"
    for perm in ("placement.edit", "map.read"):
        d = authorize(conn, principal, perm, ("floor", a["floor_id"]))
        if d.reason == "explicit_deny":
            require(conn, principal, perm, ("floor", a["floor_id"]))  # the audited 403
    require(conn, principal, "placement.edit", ("floor", from_floor_id))
    return via


class RealignIn(BaseModel):
    mode: str = Field(pattern="^(crop|accept)$")


@router.post("/floors/{floor_id}/anchors/realign", **wire(W.AnchorRealigned))
def realign_anchors(floor_id: str, body: RealignIn, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """S4: items placed on an earlier plan version. `crop` maps them through the two crops when both versions come from
    the same asset / page / rotation (a re-crop keeps the drawing, so the maths is exact); `accept` re-stamps them on the
    current version after the editor checked them by eye. Anything else is left for the editor."""
    get_floor(conn, floor_id)
    require(conn, principal, "placement.edit", ("floor", floor_id))
    version = _editor_version(conn, floor_id) or _current_version(conn, floor_id)
    if not version:
        raise conflict("no_plan", "לקומה אין תוכנית.")
    versions = {r["id"]: r for r in store.floor_versions(conn, floor_id)}
    anchors = store.floor_anchors_off_version(conn, floor_id, version["id"])
    moved: list[str] = []
    skipped: list[str] = []
    now = now_iso()
    nc = json.loads(version["crop_json"]) if version["crop_json"] else {"x": 0, "y": 0, "w": 1, "h": 1}
    for a in anchors:
        old = versions.get(a["plan_version_id"])
        if body.mode == "crop":
            same_drawing = old is not None and old["asset_id"] == version["asset_id"] and old["page"] == version["page"] and old["rotation"] == version["rotation"]
            if not same_drawing:
                skipped.append(a["id"])
                continue
            oc = json.loads(old["crop_json"]) if old["crop_json"] else {"x": 0, "y": 0, "w": 1, "h": 1}
            sx, sy = oc["x"] + a["x"] * oc["w"], oc["y"] + a["y"] * oc["h"]
            nx, ny = (sx - nc["x"]) / nc["w"], (sy - nc["y"]) / nc["h"]
            nx, ny = round(max(0.0, min(1.0, nx)), 4), round(max(0.0, min(1.0, ny)), 4)
            store.move_anchor(conn, a["id"], nx, ny, version["id"], principal.user_id, now)
        else:
            store.rebase_anchor(conn, a["id"], version["id"], principal.user_id, now)
        moved.append(a["id"])
    audit(conn, actor=principal, action="anchor.realign", decision="allowed", resource_type="floor", resource_id=floor_id, request_id=_rid(request),
          details={"mode": body.mode, "version_id": version["id"], "moved": len(moved), "skipped": len(skipped)})
    return {"mode": body.mode, "version_id": version["id"], "moved": len(moved), "skipped": len(skipped), "needs_alignment": bool(skipped)}


@router.patch("/map-anchors/{anchor_id}", **wire(W.Anchor))
def update_anchor(anchor_id: str, body: AnchorPatch, request: Request, from_floor_id: str | None = None, principal: Principal = Depends(current_principal),
                  conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    a = get_anchor(conn, anchor_id)
    via = _anchor_edit_scope(conn, principal, a, from_floor_id)
    if _not_shown(conn, principal, request, "anchor.update", a["floor_id"], a["resource_type"], a["resource_id"]):
        raise not_found("העוגן לא נמצא.")
    if a["resource_type"] == "camera":
        require_camera_placement(conn, principal, a["resource_id"])  # T055 B1: moves only a camera the editor reaches
    if body.revision != a["revision"]:
        raise conflict("stale_revision", "העוגן השתנה בינתיים; טען מחדש ובחר איך למזג.", current_revision=a["revision"], sent_revision=body.revision)
    if via is not None:
        # the other floor's map coordinates back to the anchor's own plan (CR-009); moving never changes membership
        from ..services import shared_spaces

        g, back, back_angle, k = via
        if body.x is not None or body.y is not None:
            here, _a, _k = shared_spaces.transfer(conn, g, a["floor_id"], from_floor_id)
            cx, cy = here(a["x"], a["y"])
            hx, hy = back(body.x if body.x is not None else cx, body.y if body.y is not None else cy)
            if not (0 <= hx <= 1 and 0 <= hy <= 1):
                raise ApiError(422, "shared_outside", "המיקום יוצא מגבולות התוכנית של הקומה שבה העוגן מוצב.")
            if not shared_spaces.inside_outline(conn, g, a["floor_id"], hx, hy):  # CR-009 re-review: never out of the room from here
                raise ApiError(422, "shared_outside", "מהקומה הזו אפשר להזיז את העוגן רק בתוך החלל המשותף; את השאר עושים בקומה שלו.")
            body.x, body.y = round(hx, 6), round(hy, 6)
        if body.rotation_degrees is not None:
            body.rotation_degrees = round(back_angle(body.rotation_degrees) % 360, 3) % 360
        if body.coverage_polygon is not None:
            body.coverage_polygon = [[round(q[0], 6), round(q[1], 6)] for q in (back(float(p[0]), float(p[1])) for p in body.coverage_polygon)]
        if body.coverage_radius is not None:
            body.coverage_radius = min(1.0, body.coverage_radius * k)
        if body.level_id is not None:
            body.level_id = shared_spaces.un_ns(a["floor_id"], body.level_id) if str(body.level_id).startswith(f"{a['floor_id']}:") else ""
    fields = {k: v for k, v in body.model_dump().items() if k != "revision" and (v is not None or (k in NULLABLE_KEYS and k in body.model_fields_set))}
    if "coverage_polygon" in fields:
        fields["coverage_polygon"] = _check_polygon(fields["coverage_polygon"])
    if "level_id" in fields:
        fields["level_id"] = fields["level_id"] or None  # "" clears: back to the floor's default level
    fields = {k: v for k, v in fields.items() if a[k] != v}  # an unchanged value is no change
    if not fields:
        return anchor_row(a)  # nothing changed: no revision bump, no audit row (ruling R-P4-T3-1)
    before = {k: a[k] for k in fields}
    store.patch_anchor(conn, anchor_id, fields, principal.user_id, now_iso())
    audit(conn, actor=principal, action="anchor.update", decision="allowed", resource_type="floor", resource_id=a["floor_id"], request_id=_rid(request),
          details={"anchor_id": anchor_id, "before": before, "after": fields, **({"via_floor_id": from_floor_id} if via is not None else {})})
    return anchor_row(get_anchor(conn, anchor_id))


@router.delete("/map-anchors/{anchor_id}", status_code=204)
def delete_anchor(anchor_id: str, request: Request, from_floor_id: str | None = None, principal: Principal = Depends(current_principal),
                  conn: sqlite3.Connection = Depends(get_conn)) -> None:
    a = get_anchor(conn, anchor_id)
    via = _anchor_edit_scope(conn, principal, a, from_floor_id)
    if _not_shown(conn, principal, request, "anchor.delete", a["floor_id"], a["resource_type"], a["resource_id"]):
        raise not_found("העוגן לא נמצא.")
    if a["resource_type"] == "camera":
        # T055 B1: taking a camera off a floor can lift a deny that sat on that floor - the same reach as placing it
        require_camera_placement(conn, principal, a["resource_id"])
    door = a["resource_type"] == "ha_entity" and door_authority.is_door_entity(conn, a["resource_id"])
    if door:
        _require_door_placement(conn, principal, request, a["resource_id"], a["floor_id"], "anchor.delete")  # SEC-WXD M2: the same reach as placing it
    now = now_iso()
    guard = place_guard.PlaceGuard(conn, principal)
    store.end_anchor(conn, anchor_id, principal.user_id, now)
    from ..services import geometry_store

    unbound = geometry_store.unbind_anchor(conn, a["floor_id"], a["resource_type"], a["resource_id"], principal.user_id, now,
                                           last={"x": a["x"], "y": a["y"], "rotation": a["rotation_degrees"] or 0})  # its bodies stay where the anchor was, unbound
    audit(conn, actor=principal, action="anchor.delete", decision="allowed", resource_type="floor", resource_id=a["floor_id"], request_id=_rid(request),
          details={"anchor_id": anchor_id, "resource": f"{a['resource_type']}:{a['resource_id']}", "unbound_bodies": unbound, **({"via_floor_id": from_floor_id} if via is not None else {})})
    # CR-009 re-review N1: a member no longer anchored on any floor of its shared room leaves the room - its reach through
    # the room ends now (audited, open streams re-checked)
    from ..services import shared_spaces

    ended = shared_spaces.end_unplaced_memberships(conn, a["resource_type"], a["resource_id"], principal.user_id, now)
    guard.check()  # takes the audit row above back as well
    for zid in ended:
        audit(conn, actor=principal, action="zone.share.member_remove", decision="allowed", resource_type="zone", resource_id=zid, request_id=_rid(request),
              details={"resource": f"{a['resource_type']}:{a['resource_id']}", "reason": "anchor_removed", "anchor_id": anchor_id})
    if door:
        bump_permission_revision(conn)  # SEC-WXD M2: who holds door.unlock for this door may have changed
    if ended:
        from ..services import revocation

        revocation.mark(store.user_ids(conn))
