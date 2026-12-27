"""Door–camera–sensor correlation (T053). Security-relevant Home Assistant state transitions (door and window
contacts, motion sensors, locks, gates) are kept as VMS events with source 'ha', and an event's neighbourhood in
time and space is assembled with the certainty of every link: a contact sensor transition is measured, a camera
event is measured or inferred as the NVR said, and a pulse unlock is a command that was sent — never proof that
a door opened. Nothing here triggers an action; delayed clocks and missing states are named, not guessed."""
from __future__ import annotations

import datetime as dt
import json
import re
import math
import sqlite3
import uuid
from typing import Any

from ..db import now_iso
from ..i18n import cat
from ..sysnote import note
from .events_ingest import DEDUP_WINDOW_S, row_to_event
from .timeutil import iso_utc, parse_utc

DOOR_CLASSES = {"door", "opening", "garage_door", "window", "gate"}
MOTION_CLASSES = {"motion", "occupancy", "moving", "presence", "vibration"}
DOOR_WORDS = ("door", "gate", "דלת", "שער", "כניסה")
NEAR_RADIUS = 0.12  # normalized plan units: a room-scale neighbourhood on a typical floor plan
DELAYED_CLOCK_S = 30
OPEN_STATES = {"on", "open", "opening", "unlocked", "unlocking", "triggered", "detected"}
# I18N-FOLLOWUP-2632: a note (its value is the Hebrew as before); GET /events/{id}/correlation renders it in the reader's language
POLICY = note("correlation.policy")


# EVENTS-NONHIK-2600 (HA 2026.12 plan item 5): an `event.*` entity - a camera's line crossing, intrusion, person, ... from any maker.
# Its state is the time of its last event and `event_type` says which one. The rules below map an event type to a VMS event type;
# the first rule that matches wins (tampering before anything else: a "scene change" is a tamper). A word matches when it is in the
# rule's set or starts with one of its prefixes. A type no rule knows (a button press, a doorbell ring - the ring has its own
# notification, services/notify_sensors.py) is not a timeline event.
EVENT_TYPE_RULES: tuple[tuple[str, frozenset[str], tuple[str, ...]], ...] = (
    ("tamper", frozenset({"tamper", "tampering", "sabotage", "occlusion", "defocus", "scenechange"}), ("tamper",)),
    ("line", frozenset({"line", "tripwire", "linecrossing"}), ("cross",)),
    ("field", frozenset({"intrusion", "field", "region", "perimeter", "loitering", "loiter", "entrance", "exiting"}), ("intru",)),
    ("person", frozenset({"person", "people", "human", "face", "pedestrian"}), ()),
    ("vehicle", frozenset({"vehicle", "car", "truck", "bus", "motorcycle", "bicycle", "plate", "lpr"}), ()),
    ("motion", frozenset({"motion", "movement", "animal", "pet"}), ()),
)
EVENT_SEVERITY = {"line": "alert", "field": "alert", "tamper": "alert"}  # the alert-stream's severities for the same types (events_ingest.TYPE_MAP)
CAMERA_EVENT_KINDS = frozenset({"motion", "person", "vehicle", "line", "field", "tamper"})
INDETERMINATE = frozenset({"unavailable", "unknown", ""})
_CAMEL = re.compile(r"(?<=[a-z0-9])(?=[A-Z])")


def _event_words(event_type: str) -> list[str]:
    """`tns1:RuleEngine/LineDetector/Crossed` -> [tns1, rule, engine, line, detector, crossed]; `line_crossed` -> [line, crossed]."""
    return [w for w in re.split(r"[^a-z0-9]+", _CAMEL.sub(" ", event_type).lower()) if w]


def event_type_kind(event_type: Any) -> str | None:
    """The VMS event type one Home Assistant event type is recorded as, or None (not a camera event)."""
    if not isinstance(event_type, str) or not event_type.strip():
        return None
    words = _event_words(event_type)
    joined = "".join(words)
    for kind, exact, prefixes in EVENT_TYPE_RULES:
        if any(w in exact or (prefixes and w.startswith(prefixes)) for w in words):
            return kind
        if kind == "tamper" and "scenechange" in joined:
            return kind
    return None


def event_entity_kind(device_class: str | None, event_types: Any = None) -> str | None:
    """Whether an `event.*` entity is tracked at all: one of its event types is a camera event, or it is a motion event entity.
    The kind returned is the entity's first camera kind; each occurrence is typed by its own event type (record_transition)."""
    for et in event_types if isinstance(event_types, (list, tuple)) else []:
        kind = event_type_kind(et)
        if kind:
            return kind
    return "motion" if (device_class or "").lower() == "motion" else None


def tracked_kind(entity_id: str, domain: str, device_class: str | None, name: str = "", event_types: Any = None) -> str | None:
    """The VMS event type this entity's transitions are recorded as, or None when the entity is not security-relevant.
    `event_types`: an `event.*` entity's list of event types (from its attributes) - the only way to tell a camera's event entity
    from a remote's buttons (EVENTS-NONHIK-2600)."""
    dc = (device_class or "").lower()
    if domain == "event":
        return event_entity_kind(dc, event_types)
    if domain == "binary_sensor":
        if dc in DOOR_CLASSES:
            return "door"
        if dc in MOTION_CLASSES:
            return "motion"
        hay = f"{entity_id} {name}".lower()
        return "door" if any(w in hay for w in DOOR_WORDS) else None
    if domain == "lock":
        return "door"
    if domain == "cover":
        return "door" if dc in ("door", "garage", "gate") else None
    if domain == "alarm_control_panel":
        return "other"
    return None


def may_record(old: dict[str, Any] | None, new: dict[str, Any]) -> bool:
    """False when record_transition surely records nothing (an untracked entity, a first state, no change) - decided
    without the database, so the caller can pick the transaction's durability before it begins (db.py)."""
    if old is None:
        return False
    eid = new.get("entity_id", "")
    attrs = new.get("attributes") or {}
    if not tracked_kind(eid, eid.split(".", 1)[0], attrs.get("device_class"), attrs.get("friendly_name") or eid, _event_types(attrs)):
        return False
    return new.get("state") is not None and old.get("state") != new.get("state")


def _event_types(attrs: dict[str, Any]) -> list[Any]:
    """An event entity's current event type and the list of types it can report (both attributes of its state)."""
    listed = attrs.get("event_types")
    return [attrs.get("event_type"), *(listed if isinstance(listed, (list, tuple)) else [])]


def record_transition(conn: sqlite3.Connection, old: dict[str, Any] | None, new: dict[str, Any]) -> dict[str, Any] | None:
    """Keep one HA state transition as an event (source 'ha'); None when the entity is not tracked or nothing changed.
    Availability changes are kept too (severity alert when the sensor is lost) — a missing state is a fact to show.
    An `event.*` entity is an occurrence, not a transition (record_event_occurrence)."""
    eid = new.get("entity_id", "")
    domain = eid.split(".", 1)[0]
    attrs = new.get("attributes") or {}
    name = attrs.get("friendly_name") or eid
    kind = tracked_kind(eid, domain, attrs.get("device_class"), name, _event_types(attrs))
    if not kind:
        return None
    if old is None:
        # the entity just appeared (HA start-up, integration reload): there is no previous state, so nothing moved.
        # Without this every HA restart wrote one "None → state" door event per lock and sensor (live review F11).
        return None
    old_state = old.get("state")
    state = new.get("state")
    if state is None or old_state == state:
        return None
    if domain == "event":
        return record_event_occurrence(conn, old, new, name)
    try:
        occurred = iso_utc(parse_utc(new.get("last_changed") or ""))
    except (ValueError, TypeError):
        occurred = now_iso()
    key = f"ha:{eid}:{occurred}"
    if conn.execute("SELECT 1 FROM events WHERE dedup_key = ?", (key,)).fetchone():
        return None
    availability = "lost" if state in ("unavailable", "unknown") else ("restored" if old_state in ("unavailable", "unknown") else None)
    severity = "alert" if availability == "lost" or (availability is None and str(state).lower() in OPEN_STATES) else "info"
    details = {"entity_id": eid, "name": name, "domain": domain, "device_class": attrs.get("device_class"), "from": old_state, "to": state, "availability": availability, "area": attrs.get("area_id")}
    return _insert_ha_event(conn, eid, domain, kind, f"{domain}.{attrs.get('device_class') or ''}".rstrip("."), occurred, severity, details, key)


def _insert_ha_event(conn: sqlite3.Connection, eid: str, domain: str, kind: str, raw_type: str, occurred: str, severity: str, details: dict[str, Any], key: str) -> dict[str, Any]:
    now = now_iso()
    event_id = uuid.uuid4().hex[:12]
    camera_id, channel, link = entity_camera(conn, eid, domain, kind)
    if link:
        details = {**details, "camera_link": link}  # EVENTS-NONHIK-2600: why this camera (the device's own camera, or the area's only camera)
    conn.execute(
        "INSERT INTO events(id, source, raw_type, type, camera_id, channel, occurred_at, ended_at, received_at, state, count, severity, confidence, details_json, dedup_key, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        (event_id, "ha", raw_type, kind, camera_id, channel, occurred, None, now, "none", 1, severity, "measured", json.dumps(details, ensure_ascii=False), key, now),
    )
    return row_to_event(conn.execute("SELECT * FROM events WHERE id = ?", (event_id,)).fetchone())


def record_event_occurrence(conn: sqlite3.Connection, old: dict[str, Any], new: dict[str, Any], name: str) -> dict[str, Any] | None:
    """EVENTS-NONHIK-2600: one occurrence of an `event.*` entity (a camera's line crossing, intrusion, person, ...) as a timeline
    event. The entity's state is the time of its last event, so a new state is a new occurrence - with three exceptions:
    - the state is not a time (unavailable / unknown): an event entity's availability is not a timeline event;
    - the entity comes back (unavailable / unknown -> a time) with a time no later than when it went away: Home Assistant restored
      the last event it already had, nothing happened now;
    - the occurrence's own event type is not a camera event (a doorbell camera's ring, a button press on a camera's device).
    The occurrence time is the time in the state (the device's event), not when the add-on heard it."""
    eid = new.get("entity_id", "")
    attrs = new.get("attributes") or {}
    state = new.get("state")
    if not isinstance(state, str) or state in INDETERMINATE:
        return None
    try:
        at = parse_utc(state)
    except (ValueError, TypeError):
        try:
            at = parse_utc(new.get("last_changed") or "")
        except (ValueError, TypeError):
            at = parse_utc(now_iso())
    if old.get("state") in INDETERMINATE or old.get("state") is None:
        try:
            if at <= parse_utc(old.get("last_changed") or ""):
                return None  # a restored last event (integration reload, entity back online)
        except (ValueError, TypeError):
            pass
    event_type = attrs.get("event_type")
    kind = event_type_kind(event_type) or ("motion" if str(attrs.get("device_class") or "").lower() == "motion" else None)  # a motion event entity's every type is motion
    if not kind:
        return None
    occurred = iso_utc(at)
    key = f"ha:{eid}:{occurred}"
    if conn.execute("SELECT 1 FROM events WHERE dedup_key = ?", (key,)).fetchone():
        return None
    burst = _open_burst(conn, eid, kind, at)
    if burst is not None:
        last = parse_utc(burst["ended_at"] or burst["occurred_at"])
        if at <= last:
            return None  # already counted in this burst (the same occurrence heard again)
        conn.execute("UPDATE events SET count = count + 1, ended_at = ? WHERE id = ?", (occurred, burst["id"]))
        return row_to_event(conn.execute("SELECT * FROM events WHERE id = ?", (burst["id"],)).fetchone())
    et = str(event_type)[:120] if event_type else None
    details = {"entity_id": eid, "name": name, "domain": "event", "device_class": attrs.get("device_class"), "event_type": et, "from": None, "to": et,
               "availability": None, "area": attrs.get("area_id")}
    return _insert_ha_event(conn, eid, "event", kind, f"event.{et or attrs.get('device_class') or ''}".rstrip(".")[:160], occurred, EVENT_SEVERITY.get(kind, "info"), details, key)


BURST_WINDOW_S = DEDUP_WINDOW_S  # review 2600 #14: the alert stream's merge window (events_ingest.store_alert)
BURST_MAX_S = 600  # the lookup reads the rows of the last 10 minutes only (idx_events_time); a longer burst starts a new row


def _open_burst(conn: sqlite3.Connection, eid: str, kind: str, at: dt.datetime) -> sqlite3.Row | None:
    """Review 2600 #14: the stored occurrence of the same event entity and VMS type last seen within BURST_WINDOW_S of this one -
    the alert stream's fold (events_ingest.store_alert: `count` + 1, `ended_at` = the newest occurrence) for an `event.*` entity,
    so a camera that reports a line crossing every few seconds writes one row per burst, not one per occurrence."""
    since_seen = iso_utc(at - dt.timedelta(seconds=BURST_WINDOW_S))
    since_start = iso_utc(at - dt.timedelta(seconds=BURST_MAX_S))
    return conn.execute(
        "SELECT id, occurred_at, ended_at FROM events WHERE source = 'ha' AND type = ? AND occurred_at >= ? AND occurred_at <= ? "
        "AND COALESCE(ended_at, occurred_at) >= ? AND json_extract(details_json, '$.entity_id') = ? AND json_extract(details_json, '$.domain') = 'event' "
        "ORDER BY occurred_at DESC LIMIT 1",
        (kind, since_start, iso_utc(at), since_seen, eid),
    ).fetchone()


NVR_ENTITY_RE = re.compile(r"_(\d{1,2})_(motiondetection|linedetection|fielddetection|regionentrance|regionexiting|scenechangedetection|shelteralarm|videoloss)$")


def nvr_entity_camera(conn: sqlite3.Connection, entity_id: str) -> tuple[str | None, int | None]:
    """0.1.74: the Home Assistant Hikvision integration names its sensors `<device>_<channel>_<event>`; such an event
    belongs to the camera on that channel (pictures, hover frames, playback). Anything else has no camera."""
    m = NVR_ENTITY_RE.search(entity_id or "")
    if not m:
        return None, None
    ch = int(m.group(1))
    row = conn.execute("SELECT id FROM cameras WHERE channel = ? AND enabled = 1 ORDER BY sort_order LIMIT 1", (ch,)).fetchone()
    return (row["id"], ch) if row else (None, None)


STANDALONE_RECORDER = "standalone"  # services/camera_sources.STANDALONE (not imported: that module pulls go2rtc and the source sealing)


def _camera_rows(conn: sqlite3.Connection) -> dict[str, int | None]:
    return {r["id"]: r["channel"] for r in conn.execute("SELECT id, channel FROM cameras WHERE enabled = 1").fetchall()}


def _linked(links: dict[str, dict[str, Any]], entity_ids: list[str]) -> set[str]:
    return {str(links[e]["camera_id"]) for e in entity_ids if e in links and links[e].get("camera_id")}


def _area_camera(conn: sqlite3.Connection, area_id: str, links: dict[str, dict[str, Any]]) -> str | None:
    """The one catalogue camera of a home-platform area, or None. Counted in the area: the cameras without a recorder placed there
    (camera_stream_sources.area_id) and the catalogue cameras whose Home Assistant camera entity is there (camera_cards.link_ha_cameras).
    None when that is not exactly one camera, and also when the area holds the cameras of more than one Home Assistant device - an
    unlinked camera of another make there could be the one that saw it, and a wrong camera is worse than none."""
    ha_cams = conn.execute("SELECT entity_id, device_id FROM ha_entities WHERE domain = 'camera' AND removed_at IS NULL AND area_id = ?", (area_id,)).fetchall()
    if len({r["device_id"] or r["entity_id"] for r in ha_cams}) > 1:
        return None
    found = _linked(links, [r["entity_id"] for r in ha_cams])
    try:
        found |= {r["id"] for r in conn.execute(
            "SELECT c.id FROM camera_stream_sources s JOIN cameras c ON c.id = s.camera_id WHERE c.recorder_id = ? AND c.enabled = 1 AND s.area_id = ?",
            (STANDALONE_RECORDER, area_id)).fetchall()}
    except sqlite3.OperationalError:
        pass  # a database before CAMERA-STREAM-SOURCES-2410
    return next(iter(found)) if len(found) == 1 else None


def entity_camera(conn: sqlite3.Connection, entity_id: str, domain: str, kind: str | None, links: dict[str, dict[str, Any]] | None = None) -> tuple[str | None, int | None, str | None]:
    """(camera id, channel, how) of a Home Assistant entity's event; (None, None, None) when no camera can be named for sure.
    1. the Hikvision integration's names (`<device>_<channel>_<event>`, nvr_entity_camera) - how None, as before 2.60. When the
       name matches, its answer is final, also when it is none (review 2600 #1: a channel that is not in the catalogue, or is
       disabled, must not fall through to the device rule and land on another channel of the same recorder);
    2. EVENTS-NONHIK-2600, "device": EVERY camera entity of the entity's registry device resolves to the same ONE catalogue camera
       (review 2600 #1). A recorder's device (several cameras), or a device with one camera entity that is not that camera, names none;
    3. EVENTS-NONHIK-2600, "area": the entity's own device has camera entities, none of them in the catalogue (an ONVIF / other
       make camera added to Home Assistant and, separately, to Arx), and its area holds exactly one catalogue camera (_area_camera).
    Only an entity whose own device has a camera entity gets a camera by rule 2 or 3 (review 2600 #7): a door contact, a lock, a
    motion sensor or a PIR / alarm `event.*` entity on a device without a camera keeps its own name, whatever its event type.
    `kind` is kept for the callers; no rule reads it any more. `links`: camera_cards.link_ha_cameras, when the caller already has it."""
    if NVR_ENTITY_RE.search(entity_id or ""):
        cam, ch = nvr_entity_camera(conn, entity_id)
        return cam, ch, None
    row = conn.execute("SELECT device_id, area_id FROM ha_entities WHERE entity_id = ?", (entity_id,)).fetchone()
    if row is None or not row["device_id"]:
        return None, None, None
    device_cams = [r["entity_id"] for r in conn.execute(
        "SELECT entity_id FROM ha_entities WHERE domain = 'camera' AND removed_at IS NULL AND device_id = ? ORDER BY entity_id", (row["device_id"],)).fetchall()]
    if not device_cams:
        return None, None, None  # review 2600 #7: not a camera's entity
    if links is None:
        from .camera_cards import link_ha_cameras

        links = link_ha_cameras(conn)
    resolved = [str(links[e]["camera_id"]) if e in links and links[e].get("camera_id") else None for e in device_cams]
    named = {c for c in resolved if c}
    channels = _camera_rows(conn)
    if named:
        if len(named) == 1 and None not in resolved:
            cid = next(iter(named))
            return (cid, channels[cid], "device") if cid in channels else (None, None, None)
        return None, None, None  # a recorder's device, or a camera entity of the device that is not that camera: no way to tell
    cid = _area_camera(conn, row["area_id"], links) if row["area_id"] else None
    return (cid, channels[cid], "area") if cid and cid in channels else (None, None, None)


def backfill_ha_event_cameras(conn: sqlite3.Connection) -> int:
    """One pass over stored HA events without a camera: the name rule, and (EVENTS-NONHIK-2600) the device and area rules of
    entity_camera, resolved once per entity (the camera links once per pass). The device and area rules name a camera only for
    an event that occurred at or after the camera's `created_at` (review 2600 #14); the name rule is not limited (as before 2.60)."""
    n = 0
    links: dict[str, dict[str, Any]] | None = None
    seen: dict[tuple[str, str], tuple[str | None, int | None, str | None]] = {}
    created: dict[str, dt.datetime | None] | None = None
    for r in conn.execute("SELECT id, type, occurred_at, details_json FROM events WHERE source = 'ha' AND camera_id IS NULL").fetchall():
        try:
            details = json.loads(r["details_json"] or "{}")
        except ValueError:
            continue
        eid = str(details.get("entity_id") or "")
        if not eid:
            continue
        domain = eid.split(".", 1)[0]
        cache_key = (eid, str(r["type"]))
        if cache_key not in seen:
            if links is None and not NVR_ENTITY_RE.search(eid):
                from .camera_cards import link_ha_cameras

                links = link_ha_cameras(conn)
            seen[cache_key] = entity_camera(conn, eid, domain, r["type"], links)
        cam, ch, how = seen[cache_key]
        if cam and how:
            # review 2600 #14: the device and area rules read today's registry and areas; an event from before the camera
            # joined the catalogue (cameras.created_at) was not that camera's, so it keeps no camera
            if created is None:
                created = {c["id"]: _parse_or_none(c["created_at"]) for c in conn.execute("SELECT id, created_at FROM cameras").fetchall()}
            since, at = created.get(cam), _parse_or_none(r["occurred_at"])
            if since is None or at is None or at < since:
                continue
        if cam:
            if how:
                conn.execute("UPDATE events SET camera_id = ?, channel = ?, details_json = json_set(details_json, '$.camera_link', ?) WHERE id = ?", (cam, ch, how, r["id"]))
            else:
                conn.execute("UPDATE events SET camera_id = ?, channel = ? WHERE id = ?", (cam, ch, r["id"]))
            n += 1
    return n

def _parse_or_none(value: Any) -> dt.datetime | None:
    try:
        return parse_utc(str(value or ""))
    except (ValueError, TypeError):
        return None


def _stored_event_types(row: sqlite3.Row) -> list[Any]:
    """The event types an `event.*` entity's mirrored attributes carry (ha_sync.ATTR_ALLOW keeps `event_type` / `event_types`)."""
    try:
        attrs = json.loads(row["attributes_json"] or "{}")
    except (ValueError, TypeError, IndexError, KeyError):
        return []
    return _event_types(attrs) if isinstance(attrs, dict) else []


def _inside(x: float, y: float, poly: list[dict[str, float]]) -> bool:
    inside = False
    j = len(poly) - 1
    for i in range(len(poly)):
        a, b = poly[i], poly[j]
        if (a["y"] > y) != (b["y"] > y) and x < (b["x"] - a["x"]) * (y - a["y"]) / (b["y"] - a["y"]) + a["x"]:
            inside = not inside
        j = i
    return inside


def _zone_at(conn: sqlite3.Connection, floor_id: str, x: float, y: float) -> tuple[str | None, list[dict[str, float]] | None]:
    best: tuple[float, str, list[dict[str, float]]] | None = None
    for z in conn.execute("SELECT name, polygon_json FROM spatial_zones WHERE floor_id = ? AND deleted_at IS NULL", (floor_id,)).fetchall():
        poly = json.loads(z["polygon_json"])
        if len(poly) >= 3 and _inside(x, y, poly):
            area = abs(sum(poly[i]["x"] * poly[(i + 1) % len(poly)]["y"] - poly[(i + 1) % len(poly)]["x"] * poly[i]["y"] for i in range(len(poly)))) / 2
            if best is None or area < best[0]:
                best = (area, z["name"], poly)
    return (best[1], best[2]) if best else (None, None)


def _anchor(conn: sqlite3.Connection, resource_type: str, resource_id: str) -> sqlite3.Row | None:
    return conn.execute(
        "SELECT a.*, f.name AS floor_name, b.name AS building_name FROM map_anchors a JOIN floors f ON f.id = a.floor_id JOIN buildings b ON b.id = f.building_id "
        "WHERE a.resource_type = ? AND a.resource_id = ? AND a.effective_to IS NULL ORDER BY a.updated_at DESC LIMIT 1",
        (resource_type, resource_id),
    ).fetchone()


def _delta(at: str, t: dt.datetime) -> float:
    return round((parse_utc(at) - t).total_seconds(), 1)


def correlate(conn: sqlite3.Connection, ev: dict[str, Any], window_s: int = 120, camera_ids_allowed: set[str] | None = None, include_entities: bool = True,
              hidden_entities: frozenset[str] = frozenset()) -> dict[str, Any]:
    """What nearby sensors, locks, commands and cameras reported within ±window_s of the event, each with its certainty.
    `hidden_entities`: entities this reader is not shown (ha_scope.alarm_hidden) - no neighbour, no state and no link names them."""
    t = parse_utc(ev["occurred_at"])
    lo, hi = iso_utc(t - dt.timedelta(seconds=window_s)), iso_utc(t + dt.timedelta(seconds=window_s))
    notes: list[dict[str, str]] = []
    if ev.get("received_at"):
        try:
            lag = (parse_utc(ev["received_at"]) - t).total_seconds()
        except ValueError:
            lag = 0.0
        if abs(lag) > DELAYED_CLOCK_S:
            notes.append({"code": "delayed_clock", "text": note("correlation.delayed_clock", seconds=int(lag))})
    details = ev.get("details") or {}
    if ev.get("camera_id"):
        subject = {"kind": "camera", "id": ev["camera_id"]}
        anchor = _anchor(conn, "camera", ev["camera_id"])
    elif ev.get("source") == "ha" and details.get("entity_id"):
        subject = {"kind": "entity", "id": details["entity_id"]}
        anchor = _anchor(conn, "ha_entity", details["entity_id"])
    else:
        subject = {"kind": "system", "id": None}
        anchor = None
    location = None
    neighbours: list[dict[str, Any]] = []
    if anchor is not None:
        zone_name, poly = _zone_at(conn, anchor["floor_id"], anchor["x"], anchor["y"])
        location = {"floor_id": anchor["floor_id"], "floor_name": anchor["floor_name"], "building_name": anchor["building_name"], "x": anchor["x"], "y": anchor["y"], "zone": zone_name, "radius": NEAR_RADIUS}
        for a in conn.execute("SELECT * FROM map_anchors WHERE floor_id = ? AND effective_to IS NULL AND id != ?", (anchor["floor_id"], anchor["id"])).fetchall():
            if a["resource_type"] == "ha_entity" and a["resource_id"] in hidden_entities:
                continue
            dist = math.hypot(a["x"] - anchor["x"], a["y"] - anchor["y"])
            same_zone = bool(poly) and _inside(a["x"], a["y"], poly)
            if dist <= NEAR_RADIUS or same_zone:
                neighbours.append({"resource_type": a["resource_type"], "resource_id": a["resource_id"], "distance": round(dist, 3), "same_zone": same_zone})
    else:
        notes.append({"code": "unplaced", "text": note("correlation.unplaced")})
    entity_ids = [n["resource_id"] for n in neighbours if n["resource_type"] == "ha_entity"]
    if subject["kind"] == "entity":
        entity_ids.insert(0, subject["id"])
    camera_ids = [n["resource_id"] for n in neighbours if n["resource_type"] == "camera"]
    if subject["kind"] == "camera":
        camera_ids.insert(0, subject["id"])
    if camera_ids_allowed is not None:
        camera_ids = [c for c in camera_ids if c in camera_ids_allowed]
    dist_of = {n["resource_id"]: n for n in neighbours}
    entities: list[dict[str, Any]] = []
    if include_entities and (entity_ids or anchor is None):
        q = "SELECT * FROM ha_entities WHERE removed_at IS NULL" + (f" AND entity_id IN ({','.join('?' * len(entity_ids))})" if entity_ids else "")
        for r in conn.execute(q, entity_ids).fetchall():
            if r["entity_id"] in hidden_entities:
                continue
            kind = tracked_kind(r["entity_id"], r["domain"], r["device_class"], r["name"], _stored_event_types(r) if r["domain"] == "event" else None)
            if anchor is None and not kind:
                continue  # time-only mode lists tracked sensors only
            missing = not r["available"] or r["state"] in (None, "unknown", "unavailable")
            entities.append({
                "entity_id": r["entity_id"], "name": r["name"] or r["entity_id"], "domain": r["domain"], "device_class": r["device_class"], "tracked_as": kind,
                "state": r["state"], "last_changed": r["last_changed"], "state_missing": missing,
                "distance": dist_of.get(r["entity_id"], {}).get("distance"), "same_zone": dist_of.get(r["entity_id"], {}).get("same_zone", False),
            })
            if missing:
                notes.append({"code": "missing_state", "text": note("correlation.missing_state", name=r["name"] or r["entity_id"], state=r["state"] or note("correlation.no_state"))})
        if anchor is None:
            entity_ids = [e["entity_id"] for e in entities]
    elif not include_entities:
        notes.append({"code": "entities_hidden", "text": note("correlation.entities_hidden")})
        entity_ids = []
    links: list[dict[str, Any]] = []
    if entity_ids:
        for r in conn.execute("SELECT * FROM events WHERE source = 'ha' AND occurred_at >= ? AND occurred_at <= ? AND id != ? ORDER BY occurred_at", (lo, hi, ev["id"])).fetchall():
            e = row_to_event(r)
            d = e["details"]
            if d.get("entity_id") not in entity_ids:
                continue
            avail = d.get("availability")
            # I18N-FOLLOWUP-2632: the label's words and the note are notes (the Hebrew as before); a name, an event type and a state are data
            sensor = d.get("name") or d["entity_id"]
            links.append({
                "kind": "sensor", "event_id": e["id"], "entity_id": d["entity_id"], "name": d.get("name") or d["entity_id"], "type": e["type"], "at": e["occurred_at"], "delta_s": _delta(e["occurred_at"], t),
                "label": cat(sensor, ": ", d.get("event_type") or note("correlation.event")) if d.get("domain") == "event"
                else cat(sensor, ": ", d.get("from") or note("correlation.unknown"), " → ", d.get("to")),
                "certainty": "measured" if not avail else "availability",
                "note": note("correlation.sensor_lost") if avail == "lost" else note("correlation.sensor_restored") if avail == "restored" else note("correlation.sensor_measured"),
            })
        q = f"SELECT * FROM ha_actions WHERE entity_id IN ({','.join('?' * len(entity_ids))}) AND requested_at >= ? AND requested_at <= ? ORDER BY requested_at"
        for a in conn.execute(q, (*entity_ids, lo, hi)).fetchall():
            confirmed = a["status"] == "confirmed"
            links.append({
                "kind": "command", "action_id": a["id"], "entity_id": a["entity_id"], "name": a["entity_id"], "action": a["action_id"], "status": a["status"], "by": a["principal_username"],
                "at": a["requested_at"], "delta_s": _delta(a["requested_at"], t), "certainty": "command",
                "label": note("correlation.command", action=a["action_id"], status=a["status"], entity=a["entity_id"]),
                "note": cat(note("correlation.command_confirmed") if confirmed else note("correlation.command_not_confirmed"), " · ", note("correlation.open_not_proof")),
            })
    if camera_ids:
        q = f"SELECT * FROM events WHERE camera_id IN ({','.join('?' * len(camera_ids))}) AND occurred_at >= ? AND occurred_at <= ? AND id != ? ORDER BY occurred_at"
        names = {r["id"]: (r["alias"] or r["name_source"] or f"ערוץ {r['channel']}") for r in conn.execute("SELECT id, alias, name_source, channel FROM cameras").fetchall()}
        for r in conn.execute(q, (*camera_ids, lo, hi, ev["id"])).fetchall():
            e = row_to_event(r)
            links.append({
                "kind": "camera", "event_id": e["id"], "camera_id": e["camera_id"], "name": names.get(e["camera_id"], e["camera_id"]), "type": e["type"], "at": e["occurred_at"], "delta_s": _delta(e["occurred_at"], t),
                "label": f"{names.get(e['camera_id'], e['camera_id'])}: {e['type']}", "certainty": e["confidence"],
                "note": note("correlation.camera_inferred") if e["confidence"] == "inferred" else note("correlation.camera_nvr"),
            })
    links.sort(key=lambda l: abs(l["delta_s"]))
    return {
        "event_id": ev["id"], "window_s": window_s, "subject": subject, "spatial": anchor is not None, "location": location,
        "entities": entities, "cameras": [{"camera_id": c, "distance": dist_of.get(c, {}).get("distance"), "same_zone": dist_of.get(c, {}).get("same_zone", False)} for c in camera_ids],
        "links": links, "notes": notes, "policy": POLICY,
    }


# ---------------------------------------------------------------- suggested path (T064): topology only, always hypothetical

ROUTE_RADIUS = 0.2
# M064: a stair / elevator within this of the event camera (or in its room) is a way to another floor worth suggesting
CONNECTOR_REACH = 0.35
ROUTE_BEFORE_S = 15
# I18N-FOLLOWUP-2632: the policy and the relation / connector words are notes (their values are the Hebrew as before: אותו חדר, חדר
# סמוך, בקרבת מקום, דרך מעבר קומה; מדרגות, מעלית, רמפה, מעבר, סולם); GET /events/{id}/route renders them in the reader's language, and
# routers/cases.py stores a confirmed route's relation word with its key
ROUTE_POLICY = note("correlation.route_policy")
RELATION_LABEL = {k: note(f"case.relation.{k}") for k in ("same_zone", "adjacent_zone", "nearby", "via_connector")}
RELATION_RANK = {"same_zone": 0, "adjacent_zone": 1, "nearby": 2, "via_connector": 3}
CONNECTOR_KIND_LABEL = {k: note(f"case.connector.{k}") for k in ("stairs", "elevator", "ramp", "corridor", "ladder")}


def _polyline_middle(polyline: Any) -> tuple[float, float] | None:
    pts = [(float(p[0]), float(p[1])) for p in polyline if isinstance(p, (list, tuple)) and len(p) >= 2] if isinstance(polyline, list) else []
    if not pts:
        return None
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    return (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2


def floor_connectors(conn: sqlite3.Connection, floor_id: str) -> list[dict[str, Any]]:
    """The published stairs / elevators of a floor that lead to another floor (M064): id, kind, the middle of the
    walking line on this floor, the other floor and the middle of the twin there (the same position when the other
    floor has not published its twin yet - the floors are assumed to share a frame then, and the answer says so).
    Reads the published documents only: what the map shows, never a draft."""
    from . import geometry_store as store

    v = store._published_version(conn, floor_id)
    row = store.published_row(conn, v["id"]) if v is not None else None
    if row is None:
        return []
    out: list[dict[str, Any]] = []
    twins: dict[str, dict[str, Any]] = {}
    for c in store.load_doc(row).get("connectors") or []:
        other = store._cross_other(c, floor_id)
        mid = _polyline_middle(c.get("polyline")) if other else None
        if other is None or mid is None:
            continue
        if other not in twins:
            ov = store._published_version(conn, other)
            orow = store.published_row(conn, ov["id"]) if ov is not None else None
            twins[other] = {x["id"]: x for x in (store.load_doc(orow).get("connectors") or []) if isinstance(x, dict) and isinstance(x.get("id"), str)} if orow is not None else {}
        twin = twins[other].get(c["id"])
        far = _polyline_middle(twin.get("polyline")) if twin else None
        out.append({"id": c["id"], "kind": str(c.get("kind") or "stairs"), "label": c.get("label"), "x": mid[0], "y": mid[1],
                    "other_floor_id": other, "far_x": far[0] if far else mid[0], "far_y": far[1] if far else mid[1], "twin_published": far is not None})
    return out


def _seg_dist(px: float, py: float, a: dict[str, float], b: dict[str, float]) -> float:
    ax, ay, bx, by = a["x"], a["y"], b["x"], b["y"]
    dx, dy = bx - ax, by - ay
    if dx == 0 and dy == 0:
        return math.hypot(px - ax, py - ay)
    u = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
    return math.hypot(px - (ax + u * dx), py - (ay + u * dy))


def polygons_touch(pa: list[dict[str, float]], pb: list[dict[str, float]], eps: float = 0.01) -> bool:
    """Two rooms are adjacent when they share a border (a vertex of one lies on or inside the other, within eps)."""
    for poly, other in ((pa, pb), (pb, pa)):
        for p in poly:
            if _inside(p["x"], p["y"], other):
                return True
            for i in range(len(other)):
                if _seg_dist(p["x"], p["y"], other[i], other[(i + 1) % len(other)]) <= eps:
                    return True
    return False


def suggest_route(conn: sqlite3.Connection, ev: dict[str, Any], window_s: int = 90, camera_ids_allowed: set[str] | None = None) -> dict[str, Any]:
    """Cameras worth looking at next after `ev`, ranked same room → adjacent room → within reach, with the time window
    and the activity each camera reported in it. Every suggestion is hypothetical linkage, never an identification."""
    t = parse_utc(ev["occurred_at"])
    lo, hi = iso_utc(t - dt.timedelta(seconds=ROUTE_BEFORE_S)), iso_utc(t + dt.timedelta(seconds=window_s))
    out: dict[str, Any] = {"event_id": ev["id"], "hypothetical": True, "spatial": False, "subject": None, "location": None, "window": {"from": lo, "to": hi}, "suggestions": [], "notes": [], "policy": ROUTE_POLICY}
    names = {r["id"]: (r["alias"] or r["name_source"] or f"ערוץ {r['channel']}") for r in conn.execute("SELECT id, alias, name_source, channel FROM cameras").fetchall()}
    if not ev.get("camera_id"):
        out["notes"].append(note("correlation.route_no_camera"))
        return out
    out["subject"] = {"camera_id": ev["camera_id"], "name": names.get(ev["camera_id"], ev["camera_id"]), "zone": None}
    anchor = _anchor(conn, "camera", ev["camera_id"])
    if anchor is None:
        out["notes"].append(note("correlation.route_camera_unplaced"))
        return out
    out["spatial"] = True
    out["location"] = {"floor_id": anchor["floor_id"], "floor_name": anchor["floor_name"], "building_name": anchor["building_name"]}
    zones = [(z["name"], json.loads(z["polygon_json"])) for z in conn.execute("SELECT name, polygon_json FROM spatial_zones WHERE floor_id = ? AND deleted_at IS NULL", (anchor["floor_id"],)).fetchall()]
    zones = [(n, p) for n, p in zones if len(p) >= 3]

    def zone_of(x: float, y: float) -> tuple[str | None, list[dict[str, float]] | None]:
        best = None
        for name, poly in zones:
            if _inside(x, y, poly):
                area = abs(sum(poly[i]["x"] * poly[(i + 1) % len(poly)]["y"] - poly[(i + 1) % len(poly)]["x"] * poly[i]["y"] for i in range(len(poly)))) / 2
                if best is None or area < best[0]:
                    best = (area, name, poly)
        return (best[1], best[2]) if best else (None, None)

    zname, zpoly = zone_of(anchor["x"], anchor["y"])
    out["subject"]["zone"] = zname
    others = conn.execute("SELECT * FROM map_anchors WHERE floor_id = ? AND resource_type = 'camera' AND effective_to IS NULL AND id != ?", (anchor["floor_id"], anchor["id"])).fetchall()
    ids = [a["resource_id"] for a in others]
    activity: dict[str, int] = {}
    if ids:
        q = f"SELECT camera_id, COUNT(*) AS n FROM events WHERE camera_id IN ({','.join('?' * len(ids))}) AND occurred_at >= ? AND occurred_at <= ? AND id != ? GROUP BY camera_id"
        activity = {r["camera_id"]: r["n"] for r in conn.execute(q, (*ids, lo, hi, ev["id"])).fetchall()}
    for a in others:
        if camera_ids_allowed is not None and a["resource_id"] not in camera_ids_allowed:
            continue
        dist = math.hypot(a["x"] - anchor["x"], a["y"] - anchor["y"])
        cz, cpoly = zone_of(a["x"], a["y"])
        if zpoly is not None and cpoly is zpoly:
            relation = "same_zone"
        elif zpoly is not None and cpoly is not None and polygons_touch(zpoly, cpoly):
            relation = "adjacent_zone"
        elif dist <= ROUTE_RADIUS:
            relation = "nearby"
        else:
            continue
        out["suggestions"].append({
            "camera_id": a["resource_id"], "name": names.get(a["resource_id"], a["resource_id"]), "relation": relation, "relation_label": RELATION_LABEL[relation],
            "distance": round(dist, 3), "zone": cz, "floor_id": anchor["floor_id"], "floor_name": anchor["floor_name"], "via": None,
            "activity_events": activity.get(a["resource_id"], 0), "playback_at": ev["occurred_at"],
        })
    # M064: the other floors through the published stairs / elevators within reach of the event camera (or in its room):
    # the cameras next to the twin there, ranked after everything on this floor, the connector named on each
    connectors = floor_connectors(conn, anchor["floor_id"])
    reachable = []
    for cx in connectors:
        d1 = math.hypot(cx["x"] - anchor["x"], cx["y"] - anchor["y"])
        in_room = zpoly is not None and _inside(cx["x"], cx["y"], zpoly)
        if d1 <= CONNECTOR_REACH or in_room:
            reachable.append((cx, d1))
    out["connectors"] = [{"id": cx["id"], "kind": cx["kind"], "kind_label": CONNECTOR_KIND_LABEL.get(cx["kind"], cx["kind"]), "other_floor_id": cx["other_floor_id"],
                          "distance": round(d1, 3), "twin_published": cx["twin_published"]} for cx, d1 in reachable]
    floors_named: dict[str, tuple[str, int]] = {}
    for cx, d1 in reachable:
        fid = cx["other_floor_id"]
        if fid not in floors_named:
            fr = conn.execute("SELECT f.name, f.level FROM floors f WHERE f.id = ? AND f.deleted_at IS NULL", (fid,)).fetchone()
            if fr is None:
                continue
            floors_named[fid] = (fr["name"], int(fr["level"]))
        fname, flevel = floors_named[fid]
        here = conn.execute("SELECT level FROM floors WHERE id = ?", (anchor["floor_id"],)).fetchone()
        direction = None if here is None or flevel == int(here["level"]) else ("up" if flevel > int(here["level"]) else "down")
        far_zones = [(z["name"], json.loads(z["polygon_json"])) for z in conn.execute("SELECT name, polygon_json FROM spatial_zones WHERE floor_id = ? AND deleted_at IS NULL", (fid,)).fetchall()]
        far_zones = [(n, p) for n, p in far_zones if len(p) >= 3]
        twin_zone = next((p for _n, p in far_zones if _inside(cx["far_x"], cx["far_y"], p)), None)
        far_cams = conn.execute("SELECT resource_id, x, y FROM map_anchors WHERE floor_id = ? AND resource_type = 'camera' AND effective_to IS NULL", (fid,)).fetchall()
        far_ids = [r["resource_id"] for r in far_cams]
        far_activity: dict[str, int] = {}
        if far_ids:
            q = f"SELECT camera_id, COUNT(*) AS n FROM events WHERE camera_id IN ({','.join('?' * len(far_ids))}) AND occurred_at >= ? AND occurred_at <= ? AND id != ? GROUP BY camera_id"
            far_activity = {r["camera_id"]: r["n"] for r in conn.execute(q, (*far_ids, lo, hi, ev["id"])).fetchall()}
        for r in far_cams:
            if camera_ids_allowed is not None and r["resource_id"] not in camera_ids_allowed:
                continue
            d2 = math.hypot(r["x"] - cx["far_x"], r["y"] - cx["far_y"])
            same_room = twin_zone is not None and _inside(r["x"], r["y"], twin_zone)
            if d2 > ROUTE_RADIUS and not same_room:
                continue
            cz = next((n for n, p in far_zones if _inside(r["x"], r["y"], p)), None)
            via = {"connector_id": cx["id"], "kind": cx["kind"], "kind_label": CONNECTOR_KIND_LABEL.get(cx["kind"], cx["kind"]), "label": cx["label"],
                   "floor_id": fid, "floor_name": fname, "direction": direction, "twin_published": cx["twin_published"]}
            arrow = "↑" if direction == "up" else "↓" if direction == "down" else "↔"
            cand = {
                "camera_id": r["resource_id"], "name": names.get(r["resource_id"], r["resource_id"]), "relation": "via_connector",
                "relation_label": note("case.relation.via", kind=via["kind_label"], arrow=arrow, floor=fname), "distance": round(d1 + d2, 3), "zone": cz, "floor_id": fid, "floor_name": fname, "via": via,
                "activity_events": far_activity.get(r["resource_id"], 0), "playback_at": ev["occurred_at"],
            }
            prev = next((s_ for s_ in out["suggestions"] if s_["camera_id"] == cand["camera_id"]), None)
            if prev is None:
                out["suggestions"].append(cand)
            elif prev["relation"] == "via_connector" and cand["distance"] < prev["distance"]:
                out["suggestions"][out["suggestions"].index(prev)] = cand
    out["suggestions"].sort(key=lambda s_: (RELATION_RANK[s_["relation"]], s_["distance"]))
    if not zones:
        out["notes"].append(note("correlation.route_no_zones"))
    if not connectors:
        out["notes"].append(note("correlation.route_no_connectors"))
    elif not reachable:
        out["notes"].append(note("correlation.route_connectors_far"))
    elif any(not cx["twin_published"] for cx, _d in reachable):
        out["notes"].append(note("correlation.route_twin_unpublished"))
    if not out["suggestions"]:
        out["notes"].append(note("correlation.route_no_cameras"))
    return out
