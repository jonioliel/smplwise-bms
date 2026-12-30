"""Home Assistant catalogue + state sync (MASTER_SPEC ch. 14/15, T023/T024).

A background thread keeps one WebSocket session to HA Core: registries (entities, devices, areas, labels,
floors) and a full state snapshot at connect, with the `state_changed` subscription made before the snapshot and the
events of that window applied after it (CORE-03). The socket reader only hands each state frame to one worker thread
(services/ha_state_worker.py, CORE-10): the mirror write, its hooks and the rule delivery never block the feed's event loop. Rows carry occurred
(HA `last_changed`/`last_updated`) and received (`state_seen_at`) times; while disconnected the API
reports `fresh: false` and nothing is invented. Attributes are trimmed to an allow-list.

Structure (CR-007 HA refresh): the session also subscribes to HA's `*_registry_updated` events (entity, device,
area, floor - all on HA's non-admin subscribe allow-list). Any of them schedules ONE debounced registry refresh
(REGISTRY_DEBOUNCE_S after the last event, never later than REGISTRY_MAX_WAIT_S after the first of a burst); when the
refresh changed the mirror, a `structure_changed` notice goes out on /ha/ws so open screens refetch. The periodic
refresh stays as a safety net, and `HaSync.refresh_now` lets a user force one. A refresh whose entity or device
listing fails writes nothing (a partial listing would move every device-area entity to "no area" and tombstone
entities); a failed area / floor listing keeps that mirror table and resolves names from it.

State reconcile (HA-STATE-RECONCILE-2550): every `ha.state_reconcile_min` minutes (10 by default, 0 = off) the session reads all
states once more (one read-only `get_states`) and writes only the entities whose state HA reports as strictly newer than the
stored one - a state update lost to a busy database (or to anything else) is repaired within one interval. An older snapshot never
replaces a newer stored state, a state a live event touched during the cycle is left to that event, and nothing is invented."""
from __future__ import annotations

import asyncio
import concurrent.futures
import json
import logging
import queue
import sqlite3
import threading
import time
from typing import Any, Callable

from ..config import Settings
from ..db import Database, is_storage_full, log_storage_full, now_iso, retry_locked
from ..errors import ApiError
from ..test_reset import register_reset
from . import floor_sub_areas, ha_client, ha_state_worker, loop_thread_stop, place_names, site_location

log = logging.getLogger("smplwise.ha")

REGISTRY_REFRESH_S = 600  # safety net only: registry events trigger a refresh within seconds
# HA-LABELS-SYNC-2351: `label_registry_updated` (a label renamed / recoloured / deleted) is on HA's non-admin subscribe allow-list
# too; an area's label assignment changing fires `area_registry_updated`
REGISTRY_EVENTS = ("entity_registry_updated", "device_registry_updated", "area_registry_updated", "floor_registry_updated", "label_registry_updated")
REGISTRY_DEBOUNCE_S = 1.5  # one refresh for a burst (an integration reload fires one event per entity)
REGISTRY_MAX_WAIT_S = 10.0  # ...but a burst that never pauses still refreshes this often
MANUAL_REFRESH_TIMEOUT_S = 30.0
MANUAL_COALESCE_S = 3.0  # a manual refresh right after another refresh returns that one's result (no second listing)
ATTR_ALLOW = {
    "friendly_name", "unit_of_measurement", "device_class", "state_class", "icon", "supported_features", "brightness", "color_mode",
    "current_position", "current_tilt_position", "temperature", "current_temperature", "target_temp_high", "target_temp_low", "hvac_modes",
    "hvac_action", "fan_mode", "preset_mode", "percentage", "battery_level", "battery", "occupancy", "motion", "contact", "door", "window",
    "locked", "code_format", "options", "min", "max", "step", "mode", "media_title", "volume_level", "is_volume_muted", "source", "last_triggered",
    "restored", "assumed_state", "editable", "power", "voltage", "current", "energy",
    # SWITCH-LIGHT-DIMMER-2331: the colour modes a light supports - "onoff" alone = no brightness slider (services/devices.is_dimmable)
    "supported_color_modes",
    # CR-023: a `state_class: total` energy counter restarts when `last_reset` changes (services/energy_counter.py)
    "last_reset",
    # METERS-EASY-CONNECT-2780: what the reading sensor of a meter says - the state of the link and when the power and the rest were
    # last read. A constant value of a fresh reading is a reading; only these tell it from an old one (services/meter_discovery.link_of)
    "poll_status", "last_priority_read", "last_detail_read", "energy_export_enabled",
    # CR-007 slice 2: what the devices-area controls offer (the modes an entity really has, its target range) and
    # the step an attribute confirmation must tolerate (a 3-speed fan lands on 33/67/100)
    "fan_modes", "min_temp", "max_temp", "target_temp_step", "percentage_step",
    # CR-007 slice 4: climate/covers in full - preset, swing, target humidity (climate and humidifier alike) and a
    # humidifier's own mode list
    "preset_modes", "swing_mode", "swing_modes", "humidity", "current_humidity", "min_humidity", "max_humidity", "available_modes",
    # CR-010 (the alarm section): what an alarm panel reports about itself (whether arming needs the code, who changed
    # it last, Alarmo's open / bypassed sensors and arm mode, the exit / entry delay) and what zone sensors report about
    # their zone (its number - the bypass pairing's last strategy - bypass, tamper, trouble, last trip). Never a code:
    # Home Assistant does not put one in any state attribute.
    "code_arm_required", "changed_by", "open_sensors", "bypassed_sensors", "arm_mode", "next_state", "delay",
    "zone_id", "zone", "zone_number", "zone_name", "bypassed", "bypass", "tamper", "device_tamper", "zone_tamper", "zone_trouble",
    "zone_open", "last_tripped_time", "battery_low",
    # owner 2026-09-30 (the home screen's weather widget): a weather entity's temperature unit (its temperature and
    # humidity are allowed above)
    "temperature_unit", "wind_speed", "wind_speed_unit", "forecast",
    # home redesign (owner 2026-09-30, decision 5): what else a weather entity can offer - the widget lists exactly the fields
    # the chosen entity reports (pressure, visibility, UV, precipitation, wind bearing / gust, feels-like) with their units
    "pressure", "pressure_unit", "visibility", "visibility_unit", "uv_index", "wind_bearing", "wind_gust_speed", "apparent_temperature",
    "dew_point", "cloud_coverage", "precipitation", "precipitation_unit",
    # CR-014 (schedules): a schedule switch's next trigger / current and next slot, and the sun's next rising / setting
    # (the preview of a schedule that starts at sunrise or sunset). The switch's `actions` / `timeslots` are not kept:
    # the definitions come from the scheduler component itself (services/schedules.py).
    "next_trigger", "current_slot", "next_slot", "next_rising", "next_setting",
    # CR-015 (multimedia, MEDIA_API.md 11): what a screen card and the remote draw - the TV's sources and apps, what is playing, the
    # sound output, Samsung Frame's art mode, an Android remote's activities - and, for 0.1.150, MA's grouping facts. Never
    # `ip_address`, never `entity_picture` / `entity_picture_local` (a tokenised HA proxy URL `/api/media_player_proxy/...?token=`: kept
    # server-side in memory for the artwork proxy only, services/media_store.note_picture - CR-015 review M2).
    "source_list", "app_id", "app_name", "media_content_type", "media_channel", "media_duration", "media_position", "media_position_updated_at",
    "sound_output", "sound_mode", "art_mode_status", "activity_list", "current_activity", "group_members", "mass_player_type", "active_queue",
    # CR-016 (players, speakers, groups): the artist / album of what plays, shuffle / repeat, a Sonos queue's position and size, a receiver's
    # sound modes (a list, protected like the source list). `media_content_id` (a URL), `entity_picture` and every media URL stay out.
    "media_artist", "media_album_name", "shuffle", "repeat", "queue_position", "queue_size", "sound_mode_list",
    # CR-017 (automations, scenes, scripts): an automation's / scene's config id (`id`), a script's / automation's running count (`current`) and
    # parallel-run limit (`max`); a scene's member list (`entity_id`, kept for the scene domain only - see trim_attributes). `last_triggered` and `mode` are above.
    "id", "current", "max",
    # schedules follow-up (2026-10-04, owner decision 3): a siren's own tones - the only tones a schedule may offer it (a list, or id -> name)
    "available_tones",
    # BV1 (2026-10-05, the home screen's agenda tile): the next event a `calendar.*` entity carries - its title, times, the all-day
    # flag and the location. Never `description` (free text of a private calendar; the tile does not show it).
    "message", "start_time", "end_time", "all_day", "location",
    # CARD1 (2026-10-07, the robot vacuum card of the activity window): the suction level and the vendor's status word
    "fan_speed", "status",
    # EVENTS-NONHIK-2600 (HA 2026.12 plan item 5): an `event.*` entity's last event type and the types it can report - how the
    # correlation view tells a camera's event entity (line crossing, intrusion, ...) from a remote's buttons (services/correlation.py)
    "event_type", "event_types",
}
AUTOMATION_PREFIXES = ("automation.", "script.", "scene.")  # CR-017
AUTOMATION_EVENTS = ("automation_reloaded", "scene_reloaded", "automation_triggered", "script_started")
# CR-038 S5b (9.6): ha-whatsapp's reply events - subscribed only while the tickets module is on, its WhatsApp switch is on and a ticket
# use has an account; handed to services/tickets/messaging.submit_inbound (a bounded queue). The event is never logged or stored here
# (it holds a phone number and a message text) and its media_url is never fetched.
TICKET_EVENTS = ("whatsapp_message_received", "whatsapp_button_pressed")


def inbound_wanted(db: Any) -> bool:
    """Subscribe TICKET_EVENTS while the tickets module wants the replies (services/tickets/messaging.wants_inbound) or Tenant Relations is
    on (TENANTS-PRIVACY-2690: the residents' WhatsApp opt-out word - services/tenants/privacy.on_ha_event; withdraw only). Each consumer
    takes an event only while it wants it (tickets: `submit_inbound` drops it; Tenant Relations: its worker reads the module switch)."""
    from .tenants import privacy as tenants_privacy
    from .tickets import messaging as tickets_messaging

    if tickets_messaging.RUNTIME.wants_inbound(db):
        return True
    with db.connection(mode="read", label="tenants.inbound.wanted") as conn:
        return tenants_privacy.wanted(conn)
# DOORWIN2-295 (CR-039 9.1 / 9.5): the ONE custom event an Home Assistant automation fires to start an event-triggered door window
# ({rule_id, token}); handed to services/door_window_triggers.on_door_window_event (shape-checked, judged on a worker thread, never logged or stored).
DOOR_WINDOW_EVENTS = ("smplwise_arx_door_window",)
# SCHEDULE-AREA-TARGET-2850: the bridge's `run_target` service was called: a slot of a schedule on a place acts ({target_id}); handed to
# services/schedule_target_events.on_event
SCHEDULE_TARGET_EVENTS = ("smplwise_arx_schedule_target",)
MEDIA_LIST_KEYS = {"source_list": 80, "activity_list": 200, "sound_mode_list": 80}  # attribute -> the longest item kept; 100 items at most (MAX_MEDIA_LIST)
HELPER_GROUP_MEMBERS_MAX = 120  # a `group` helper player's `entity_id` attribute (its member list): kept for media_player entities only
MAX_MEDIA_LIST = 100
MEMBERS_KEY = "_members"  # in the stored attributes of a group of devices: all its members, for services/ha_scope; in no answer and no push (entity_row)
STATE_DOMAINS_SKIP = {"update", "image", "conversation", "zone", "person", "device_tracker", "notify", "tts", "stt", "wake_word", "assist_satellite"}


class SyncState:
    def __init__(self) -> None:
        self.connected = False
        self.last_snapshot_at: str | None = None
        self.last_event_at: str | None = None
        self.last_registry_at: str | None = None
        self.last_error: str | None = None
        self.reconnects = 0
        self.sequence = 0
        self.entities = 0
        self.started_at: str | None = None
        self.ha_version: str | None = None
        self.last_registry_error: str | None = None  # the listing that failed on the last refresh (mirror kept)
        self.last_structure_at: str | None = None  # the last refresh that actually changed floors / areas / entities
        self.registry_events = 0  # registry-updated events seen since start
        # FOLLOWUPS-2406: the platform refused the add-on's token - how many times in a row, and when the next (slow,
        # rate-limited) attempt is due; 0 / None while the token is accepted
        self.auth_refusals = 0
        self.next_attempt_at: str | None = None
        self.dropped_frames = 0  # LOWS-BACKEND-2550 (CORE-06): frames a full /ha/ws subscriber queue could not take (since start)
        # CORE10-EVENTLOOP-2560 (CORE-10): state frames the full state worker queue refused, and the full re-reads that made up for them
        self.state_overflows = 0
        self.state_resyncs = 0
        # FIX-CORE3-2571 (CD3-11): the connect snapshot is stored by a job behind an earlier session's frames; True from the hand-over
        # until it is stored, and left True (with the exception class in `snapshot_error`) when it failed twice - never a silent "fresh"
        self.snapshot_pending = False
        self.snapshot_error: str | None = None

    def __setattr__(self, name: str, value: Any) -> None:
        # when the connection was lost (monotonic): the NVR-less health reports an HA outage past a grace period
        if name == "connected":
            prev = self.__dict__.get("connected")
            if value and not prev:
                self.__dict__["disconnected_since"] = None
            elif not value and prev is not False:
                self.__dict__["disconnected_since"] = time.monotonic()
        super().__setattr__(name, value)

    def down_for(self) -> float:
        since = self.__dict__.get("disconnected_since")
        return 0.0 if self.connected or since is None else time.monotonic() - since

    def as_dict(self) -> dict[str, Any]:
        return {k: getattr(self, k) for k in ("connected", "last_snapshot_at", "last_event_at", "last_registry_at", "last_error", "reconnects", "sequence", "entities", "started_at", "ha_version",
                                              "last_registry_error", "last_structure_at", "registry_events", "auth_refusals", "next_attempt_at")}


STATE = SyncState()
_LINK_AT_IMPORT = {k: STATE.__dict__.get(k) for k in ("connected", "disconnected_since")}


def reset_link_for_tests() -> None:
    """The link flag and its `disconnected_since` stamp back to their import-time values (bypassing `__setattr__`, which would
    stamp a fresh "just lost" instant). Only the link: the counters and stamps of STATE are left to the tests that set them."""
    STATE.__dict__.update(_LINK_AT_IMPORT)


register_reset(__name__, ("STATE",), reset_link_for_tests)

# HA1: a failed connect is classified into a stable code the UI turns into plain Hebrew. While it looks like a platform
# restart (the core answers the websocket handshake with an HTTP error, refuses the port, or times out) the retry
# back-off is capped low for the first RESTART_WINDOW_S, then goes back to the normal doubling up to 60 s.
ERR_RESTARTING = "ha_restarting"
ERR_UNREACHABLE = "ha_unreachable"
BACKOFF_START_S = 5.0
BACKOFF_MAX_S = 60.0
RESTART_BACKOFF_CAP_S = 15.0
RESTART_WINDOW_S = 300.0


def classify_failure(exc: BaseException) -> str:
    """A stable code for a failed session: ha_restarting (handshake rejected / refused / timed out), ha_unreachable
    (host not found or no route), an ApiError's own code, else the exception class name."""
    if isinstance(exc, ApiError):
        return exc.code
    name = type(exc).__name__
    if name in ("InvalidStatus", "InvalidStatusCode", "InvalidHandshake", "ConnectionClosed", "ConnectionClosedError", "ConnectionClosedOK", "EOFError", "IncompleteReadError"):
        return ERR_RESTARTING
    if isinstance(exc, (ConnectionRefusedError, ConnectionResetError, ConnectionAbortedError, TimeoutError, asyncio.TimeoutError)):
        return ERR_RESTARTING
    if isinstance(exc, OSError):
        return ERR_UNREACHABLE
    return name


def next_backoff(code: str, backoff: float, down_since: float | None, now: float) -> float:
    """The delay AFTER this failure (the caller sleeps the current `backoff`, then stores this value)."""
    nxt = min(BACKOFF_MAX_S, backoff * 2)
    if code == ERR_RESTARTING and down_since is not None and now - down_since < RESTART_WINDOW_S:
        nxt = min(nxt, RESTART_BACKOFF_CAP_S)
    return nxt


_reset_backoff = threading.Event()


def note_restart_initiated() -> None:
    """The add-on itself restarted the platform: the next wait ends now and the back-off starts over (a refused token is tried
    again at once too - FOLLOWUPS-2406)."""
    ha_client.reset_refusals()
    _reset_backoff.set()
_subscribers: list[queue.Queue] = []
_sub_lock = threading.Lock()


def subscribe() -> queue.Queue:
    from .push_queue import PushQueue  # FOLLOWUPS-2406: the /ha/ws handler waits on it without a thread

    q: queue.Queue = PushQueue(maxsize=500)
    with _sub_lock:
        _subscribers.append(q)
    return q


def unsubscribe(q: queue.Queue) -> None:
    with _sub_lock:
        if q in _subscribers:
            _subscribers.remove(q)


def listened() -> bool:
    """Whether any socket listens now."""
    with _sub_lock:
        return bool(_subscribers)


def publish(msg: dict[str, Any]) -> None:
    with _sub_lock:
        subs = list(_subscribers)
    for q in subs:
        try:
            q.put_nowait(msg)
        except queue.Full:
            # LOWS-BACKEND-2550 (CORE-06): never silently - the socket's handler sees the mark and tells its client to refetch
            q.overflowed = True  # type: ignore[attr-defined]
            STATE.dropped_frames += 1


def take_overflow(q: queue.Queue) -> bool:
    """LOWS-BACKEND-2550 (CORE-06): True once after `publish` dropped a frame for this subscriber. The frames still queued are older
    than the refetch the client is about to make, so they are discarded (a stale frame landing after the refetch would undo it)."""
    if not getattr(q, "overflowed", False):
        return False
    q.overflowed = False  # type: ignore[attr-defined]
    while True:
        try:
            q.get_nowait()
        except queue.Empty:
            return True


FORECAST_KEEP = 14  # a weather entity's own `forecast` attribute: the first entries only (a week of days, or half a day of hours)
FORECAST_FIELDS = ("datetime", "condition", "temperature", "templow", "precipitation_probability", "precipitation")


def trim_forecast(raw: Any) -> list[dict[str, Any]]:
    """The compact form of a `forecast` attribute: the fields the home widget reads, the first FORECAST_KEEP entries. A
    48-hour hourly forecast used to blow the 4000-character attribute budget and cut the stored JSON in half."""
    if not isinstance(raw, list):
        return []
    return [{k: item[k] for k in FORECAST_FIELDS if k in item} for item in raw[:FORECAST_KEEP] if isinstance(item, dict)]


def _media_list(raw: Any, longest: int) -> list[str]:
    """A TV's own source / activity strings: text only, at most MAX_MEDIA_LIST of them, none longer than `longest` (an item is dropped,
    never cut - a cut string would no longer be the TV's own)."""
    if not isinstance(raw, list):
        return []
    out: list[str] = []
    for item in raw:
        if isinstance(item, str) and 0 < len(item) <= longest and item not in out:
            out.append(item)
        if len(out) >= MAX_MEDIA_LIST:
            break
    return out


SECRET_ATTRS = ("entity_picture", "entity_picture_local")


def _tokenised(value: Any) -> bool:
    """A string that carries a tokenised Home Assistant URL (`...?token=...`): never stored, never sent to a browser."""
    return isinstance(value, str) and "token=" in value.lower()


def scrub_attributes(attrs: dict[str, Any]) -> dict[str, Any]:
    """The attributes without a picture URL or any value carrying an access token (rows stored before CR-015 review M2 may hold one)."""
    return {k: v for k, v in attrs.items() if k not in SECRET_ATTRS and not _tokenised(v)}


ATTR_BUDGET = 4000  # characters of the stored attribute document (the TV lists above are outside it)


def _fit_attributes(kept: dict[str, Any], budget: int) -> dict[str, Any]:
    """LOWS-BACKEND-2550 (CORE-07): bring the attribute document under `budget` without ever cutting the JSON text (a cut document
    does not parse, and every reader then sees no attributes at all). The largest attribute goes first: a list loses its tail items
    (halved, never a cut string), anything else is dropped whole - the small ones (unit, device class, name, icon) stay."""
    out = dict(kept)

    def size(v: Any) -> int:
        return len(json.dumps(v, ensure_ascii=False, default=str))

    while out and len(json.dumps(out, ensure_ascii=False, default=str)) > budget:
        key = max(out, key=lambda k: size(out[k]) + len(k))
        value = out[key]
        if isinstance(value, list) and len(value) > 1:
            out[key] = value[: len(value) // 2]
        else:
            del out[key]
    return out


def trim_attributes(attrs: dict[str, Any], domain: str | None = None) -> str:
    kept = scrub_attributes({k: v for k, v in (attrs or {}).items() if k in ATTR_ALLOW})
    if "forecast" in kept:
        kept["forecast"] = trim_forecast(kept["forecast"])
    # CR-015: a TV's source / activity lists are far larger than the 4000-character budget of the other attributes and must reach
    # the model whole (they are bounded above instead): taken out first, put back after the budget rule ran on the rest
    media_lists = {k: _media_list(kept.pop(k), n) for k, n in MEDIA_LIST_KEYS.items() if k in kept}
    if domain in ("media_player", "scene") and isinstance((attrs or {}).get("entity_id"), list):  # CR-017: a scene's members (a native scene lists what it sets)
        media_lists["entity_id"] = _media_list(attrs["entity_id"], HELPER_GROUP_MEMBERS_MAX)  # CR-016: the members of a helper group (a shortcut, never joinable)
    if domain != "scene" and isinstance((attrs or {}).get("entity_id"), list):
        media_lists[MEMBERS_KEY] = list(dict.fromkeys(m for m in attrs["entity_id"] if isinstance(m, str) and 0 < len(m) <= 255))
    text = json.dumps(kept, ensure_ascii=False, default=str)
    if len(text) > ATTR_BUDGET:
        kept = _fit_attributes(kept, ATTR_BUDGET)
        text = json.dumps(kept, ensure_ascii=False, default=str)
    if media_lists:
        try:
            merged = json.loads(text)
        except ValueError:
            merged = {}
        merged.update(media_lists)
        text = json.dumps(merged, ensure_ascii=False, default=str)
    return text


def feature_bits(value: Any) -> int:
    """HA's `supported_features` is an int bit-mask, but an integration may put anything there (one installation's switches
    carry a list of feature names). A number is kept; anything else carries no bits: 0, never an exception - one odd
    attribute must not cost the whole snapshot (the owner's 2026-09-30 report: 130 switches "not available")."""
    if isinstance(value, bool):
        return 0
    if isinstance(value, (int, float)):
        return int(value)
    if isinstance(value, str):
        try:
            return int(value.strip())
        except ValueError:
            return 0
    return 0


def scalar_text(value: Any) -> str | None:
    """A catalogue text column (name, device class, unit, icon) out of an attribute: text as is, other scalars as text,
    a list / dict (which SQLite cannot bind) as None."""
    if value is None or isinstance(value, (list, dict, tuple, set)):
        return None
    return value if isinstance(value, str) else str(value)


def upsert_state(conn: sqlite3.Connection, st: dict[str, Any], seen: str | None = None) -> dict[str, Any]:
    """Insert or update one HA state object. Returns the stored row as a dict."""
    seen = seen or now_iso()
    eid = st["entity_id"]
    domain = eid.split(".", 1)[0]
    attrs = st.get("attributes") or {}
    state = st.get("state")
    if state is not None and not isinstance(state, str):
        state = str(state)
    available = 0 if state in ("unavailable", None) else 1
    if domain == "media_player":
        from . import media_store  # CR-015: the picture URL stays in memory for the artwork proxy, never in the attributes

        media_store.note_picture(eid, attrs)
        media_store.note_features(conn, eid, state, feature_bits(attrs.get("supported_features")))  # CR-016 5.4: the last good mask of an endpoint that was available
    row = conn.execute("SELECT entity_id FROM ha_entities WHERE entity_id = ?", (eid,)).fetchone()
    common = (
        scalar_text(attrs.get("friendly_name")) or "",
        domain,
        scalar_text(attrs.get("device_class")),
        scalar_text(attrs.get("unit_of_measurement")),
        scalar_text(attrs.get("icon")),
        feature_bits(attrs.get("supported_features")),
        state,
        trim_attributes(attrs, domain),
        st.get("last_changed"),
        st.get("last_updated"),
        seen,
        available,
        seen,
    )
    if row:
        conn.execute(
            """UPDATE ha_entities SET name = CASE WHEN name = '' THEN ? ELSE name END, domain = ?, device_class = COALESCE(?, device_class), unit = COALESCE(?, unit), icon = COALESCE(?, icon),
               supported_features = ?, state = ?, attributes_json = ?, last_changed = ?, last_updated = ?, state_seen_at = ?, available = ?, removed_at = NULL, updated_at = ? WHERE entity_id = ?""",
            (*common, eid),
        )
    else:
        conn.execute(
            """INSERT INTO ha_entities(entity_id, name, domain, device_class, unit, icon, supported_features, state, attributes_json, last_changed, last_updated, state_seen_at, available, updated_at, first_seen_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (eid, *common, seen),
        )
    from . import ha_history  # local import: the history depends on db only

    # T041: every state the VMS learns of is history from now on. Durability: a pure state update commits on a
    # synchronous=NORMAL connection (db.py, durability classes), so these ha_state_history rows - which HA does NOT send
    # again - can lose roughly the last 30 s (until the next WAL fsync / checkpoint) on a power cut; an add-on crash
    # or restart loses nothing. The current state itself is corrected by the next push / snapshot.
    ha_history.record(conn, st)
    return entity_row(conn.execute("SELECT * FROM ha_entities WHERE entity_id = ?", (eid,)).fetchone())


def _reach_snapshot(conn: sqlite3.Connection) -> dict[str, tuple[str, str | None]] | None:
    """services/building_scope.reach_snapshot, never costing the refresh (a mirror before the mapping tables answers None)."""
    from . import building_scope

    try:
        return building_scope.reach_snapshot(conn)
    except sqlite3.Error:
        return None


def apply_registry(conn: sqlite3.Connection, maps: dict[str, dict[str, Any]]) -> int:
    n = 0
    now = now_iso()
    for eid, m in maps.items():
        row = conn.execute("SELECT entity_id, name FROM ha_entities WHERE entity_id = ?", (eid,)).fetchone()
        if row:
            conn.execute(
                """UPDATE ha_entities SET registry_id = ?, unique_id = ?, platform = ?, device_id = ?, area_id = ?, area_name = ?, ha_floor_id = ?, ha_floor_name = ?,
                   name = CASE WHEN ? != '' THEN ? ELSE name END, original_name = ?, icon = COALESCE(icon, ?), entity_category = ?, disabled = ?, hidden = ?, updated_at = ? WHERE entity_id = ?""",
                (m["registry_id"], m["unique_id"], m["platform"], m["device_id"], m["area_id"], m["area_name"], m["ha_floor_id"], m["ha_floor_name"], m["name"], m["name"], m["original_name"], m["icon"], m["entity_category"], m["disabled"], m["hidden"], now, eid),
            )
        else:
            domain = eid.split(".", 1)[0]
            conn.execute(
                """INSERT INTO ha_entities(entity_id, registry_id, unique_id, platform, device_id, area_id, area_name, ha_floor_id, ha_floor_name, name, original_name, domain, icon, entity_category, disabled, hidden, available, first_seen_at, updated_at)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)""",
                (eid, m["registry_id"], m["unique_id"], m["platform"], m["device_id"], m["area_id"], m["area_name"], m["ha_floor_id"], m["ha_floor_name"], m["name"], m["original_name"], domain, m["icon"], m["entity_category"], m["disabled"], m["hidden"], now, now),
            )
        # CR-010: the config entry (a separate statement so a database before migration 0036 - the upgrade tests -
        # still takes the registry above)
        try:
            conn.execute("UPDATE ha_entities SET config_entry_id = ? WHERE entity_id = ?", (m.get("config_entry_id"), eid))
        except sqlite3.OperationalError as exc:
            if "config_entry_id" not in str(exc):
                raise
        # HA-2026-11-COMPAT-2404: the entity's own name part and the main-entity mark (migration 0206; a separate statement
        # for the same reason). A map without them (an older caller) leaves the stored values as they are.
        if "short_name" in m:
            try:
                conn.execute("UPDATE ha_entities SET short_name = ?, main_entity = ? WHERE entity_id = ?", (m.get("short_name") or None, 1 if m.get("main_entity") else 0, eid))
            except sqlite3.OperationalError as exc:
                if "short_name" not in str(exc) and "main_entity" not in str(exc):
                    raise
        n += 1
    return n


def _text(v: Any, n: int = 200) -> str | None:
    return v[:n] if isinstance(v, str) and v else None


def apply_structure(conn: sqlite3.Connection, areas: list[dict[str, Any]] | None, floors: list[dict[str, Any]] | None,
                    labels: list[dict[str, Any]] | None = None) -> None:
    """Mirror HA's area, floor and label registries (CR-007, HA-LABELS-SYNC-2351): a table is rewritten whole, in the
    listing's order, so a renamed / moved / deleted area or label never lingers. `None` for a listing means "that call did
    not succeed" (or, for labels, "not asked"): its table is left exactly as it was rather than emptied (review finding:
    one failed floor_registry call must not wipe the tree until the next refresh). An area's labels come with the area
    listing, so they follow it: rewritten with the areas, kept with them. Only the fields the screens show are kept.
    Database only - the caller lists HA before its transaction (no network I/O under the write lock)."""
    now = now_iso()
    if labels is not None:
        conn.execute("DELETE FROM ha_labels")
        for i, lb in enumerate(labels):
            lid = lb.get("label_id") if isinstance(lb, dict) else None
            if not isinstance(lid, str) or not lid:
                continue
            conn.execute(
                "INSERT OR REPLACE INTO ha_labels(label_id, name, color, icon, description, position, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
                (lid, _text(lb.get("name")) or lid, _text(lb.get("color"), 40), _text(lb.get("icon"), 80), _text(lb.get("description"), 500), i, now),
            )
        conn.execute("UPDATE ha_label_sync SET synced_at = ? WHERE id = 1", (now,))
    if floors is not None:
        conn.execute("DELETE FROM ha_floors")
        for i, f in enumerate(floors):
            if not f.get("floor_id"):
                continue
            level = f.get("level")
            conn.execute(
                "INSERT OR REPLACE INTO ha_floors(floor_id, name, level, icon, position, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
                (f["floor_id"], f.get("name") or f["floor_id"], int(level) if isinstance(level, (int, float)) and not isinstance(level, bool) else None, f.get("icon"), i, now),
            )
    if areas is not None:
        conn.execute("DELETE FROM ha_areas")
        conn.execute("DELETE FROM ha_area_labels")
        for i, a in enumerate(areas):
            if not a.get("area_id"):
                continue
            conn.execute(
                "INSERT OR REPLACE INTO ha_areas(area_id, name, floor_id, icon, position, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
                (a["area_id"], a.get("name") or a["area_id"], a.get("floor_id"), a.get("icon"), i, now),
            )
            raw = a.get("labels")
            for j, lid in enumerate(raw if isinstance(raw, list) else []):
                if isinstance(lid, str) and lid:
                    conn.execute("INSERT OR IGNORE INTO ha_area_labels(area_id, label_id, position) VALUES (?, ?, ?)", (a["area_id"], lid, j))
    if floors is not None or areas is not None:
        place_names.settle(conn)  # RENAME-PLACES-2860: the lists hold the platform's names
        floor_sub_areas.settle(conn)  # FLOOR-SUBAREAS-2850


def _listing(reply: dict[str, Any] | None) -> list[dict[str, Any]] | None:
    """A registry listing out of a WebSocket reply: the list on success, None when HA refused or answered oddly."""
    if not isinstance(reply, dict) or not reply.get("success", True):
        return None
    result = reply.get("result")
    return result if isinstance(result, list) else None


def mirror_fingerprint(conn: sqlite3.Connection) -> str:
    """What the structure screens read from the mirror (live entities with their area / floor / name / visibility,
    the area and floor tables): equal before and after a refresh means nothing a screen shows moved."""
    import hashlib

    h = hashlib.sha1()
    for sql in (
        "SELECT entity_id, area_id, area_name, ha_floor_id, ha_floor_name, name, device_id, disabled, hidden, entity_category FROM ha_entities WHERE removed_at IS NULL ORDER BY entity_id",
        "SELECT area_id, name, floor_id, icon, position FROM ha_areas ORDER BY area_id",
        "SELECT floor_id, name, level, icon, position FROM ha_floors ORDER BY floor_id",
        "SELECT label_id, name, color, icon, position FROM ha_labels ORDER BY label_id",
        "SELECT area_id, label_id, position FROM ha_area_labels ORDER BY area_id, label_id",
    ):
        for r in conn.execute(sql):
            h.update(json.dumps(list(r), ensure_ascii=False, default=str).encode("utf-8"))
        h.update(b"|")
    return h.hexdigest()


def state_removed(conn: sqlite3.Connection, entity_id: str) -> bool:
    """HA removed the entity's state (`state_changed` with no new state: the entity was deleted, or its integration is
    reloading / unloaded). An entity HA's registry knows is only marked unavailable - the registry refresh this
    schedules decides whether it is gone (an integration reload keeps it, and must not cost it its switch protection). An
    entity without a registry entry has nothing else to tell us, so it is tombstoned now (placement kept; a later
    state brings it back - upsert_state clears removed_at) instead of lingering in the tree. True when a row changed."""
    row = conn.execute("SELECT registry_id FROM ha_entities WHERE entity_id = ? AND removed_at IS NULL", (entity_id,)).fetchone()
    if not row:
        return False
    now = now_iso()
    if row["registry_id"]:
        conn.execute("UPDATE ha_entities SET available = 0, updated_at = ? WHERE entity_id = ?", (now, entity_id))
    else:
        conn.execute("UPDATE ha_entities SET removed_at = ?, available = 0, updated_at = ? WHERE entity_id = ?", (now, now, entity_id))
    return True


class Debouncer:
    """Trailing debounce with a ceiling, on one asyncio loop: `poke(reason)` (re)arms the timer for `delay` seconds,
    but never past `max_wait` after the first poke of the burst; `fire(reasons)` then runs once with every reason seen."""

    def __init__(self, loop: asyncio.AbstractEventLoop, fire, delay: float, max_wait: float) -> None:
        self.loop, self.fire, self.delay, self.max_wait = loop, fire, delay, max_wait
        self.handle: asyncio.TimerHandle | None = None
        self.first: float | None = None
        self.reasons: set[str] = set()

    def poke(self, reason: str) -> None:
        now = self.loop.time()
        if self.first is None:
            self.first = now
        self.reasons.add(reason)
        if self.handle is not None:
            self.handle.cancel()
        wait = max(0.0, min(self.delay, self.first + self.max_wait - now))
        self.handle = self.loop.call_later(wait, self._run)

    def _run(self) -> None:
        reasons, self.reasons, self.first, self.handle = self.reasons, set(), None, None
        self.fire(reasons)

    def cancel(self) -> None:
        if self.handle is not None:
            self.handle.cancel()
        self.handle, self.first, self.reasons = None, None, set()


def tombstone_missing(conn: sqlite3.Connection, present: set[str]) -> int:
    """Entities that vanished from both the state snapshot and the registry are tombstoned (placement kept)."""
    now = now_iso()
    rows = conn.execute("SELECT entity_id FROM ha_entities WHERE removed_at IS NULL").fetchall()
    n = 0
    for r in rows:
        if r["entity_id"] not in present:
            conn.execute("UPDATE ha_entities SET removed_at = ?, available = 0, updated_at = ? WHERE entity_id = ?", (now, now, r["entity_id"]))
            n += 1
    return n


def entity_row(r: sqlite3.Row) -> dict[str, Any]:
    d = dict(r)
    try:
        d["attributes"] = json.loads(d.pop("attributes_json") or "{}")
    except ValueError:
        d["attributes"] = {}
    if isinstance(d["attributes"], dict):
        d["attributes"].pop(MEMBERS_KEY, None)
        d["attributes"] = scrub_attributes(d["attributes"])  # a row stored before CR-015 review M2 may still hold a tokenised picture URL
    d["disabled"] = bool(d["disabled"])
    d["hidden"] = bool(d["hidden"])
    d["available"] = bool(d["available"])
    if "main_entity" in d:  # HA-2026-11-COMPAT-2404 (migration 0206): HA's "main entity of the device"
        d["main_entity"] = bool(d["main_entity"])
    d["fresh"] = STATE.connected and d.get("state_seen_at") is not None
    return d


CHUNK = 150  # rows per transaction: keeps the SQLite write lock short while other workers run


def _chunks(items: list[Any], n: int = CHUNK):
    for i in range(0, len(items), n):
        yield items[i : i + n]


def _busy_retry(fn, attempts: int = 3, wait_s: float = 2.0):
    """Run a write phase; a busy database (another worker holding the lock past busy_timeout) is retried, not fatal."""
    return retry_locked(fn, what="HA sync", attempts=attempts, base_s=wait_s / 2)


def handle_state_event(db: Database, data: dict[str, Any], attempts: int = 1, deliver=None) -> dict[str, Any]:
    """One state_changed push: the mirror row, the correlation event (T053: door / motion / lock transitions) and the
    rule alerts in one short transaction. Rule notifications to HA are sent after the commit - under the write lock a
    slow HA answer stalled every other writer (round-10 lock storm).
    One attempt by default (bounded by BUSY_TIMEOUT_S). The live feed runs this on the state worker
    (services/ha_state_worker.py, CORE10-EVENTLOOP-2560), never on the socket reader, with STATE_WRITE_ATTEMPTS and
    `deliver=ha_state_worker.deliver_later` (a rule's Home Assistant notify / announce on its own thread). `deliver`
    None = `rules.deliver_pending` inline (direct callers and tests). A state lost to a busy database is corrected by the
    next push of that entity or the next snapshot."""
    from . import rules as rules_svc
    from .correlation import may_record, record_transition

    new = data["new_state"]
    fired: list[dict[str, Any]] = []
    # a pure mirror update commits without fsync; one that may record a correlation event (and rule alerts) - rows HA
    # never sends again - is fsynced (db.py, durability classes)
    from . import device_activity, notify_sensors  # CR-018: leak / smoke / gas / CO, the alarm, a doorbell ring - and every condition that just ended

    durable = may_record(data.get("old_state"), new) or notify_sensors.may_notify(data.get("old_state"), new)  # a notification row is a fact HA never sends again

    def _write() -> dict[str, Any]:
        fired.clear()
        with db.connection(durable=durable) as conn:
            row = upsert_state(conn, new)
            if str(new.get("entity_id") or "").startswith(AUTOMATION_PREFIXES):
                device_activity.note_source(conn, new)  # DEVHIST: the item whose run caused device changes (never raises)
                from . import automations as automations_svc  # CR-017: an automation / script / scene state feeds the item cache, the runs and the clients

                try:
                    automations_svc.MIRROR.on_entity_state(conn, row, data.get("old_state"))
                except Exception:  # noqa: BLE001 - never lose the state update itself
                    log.exception("automation state hook failed for %s", new.get("entity_id"))
            if str(new.get("entity_id") or "").startswith("switch.schedule_"):
                from . import schedules as schedules_svc  # CR-014: a schedule switch's state feeds the mirror and the derived runs

                try:
                    schedules_svc.MIRROR.on_entity_state(conn, row, data.get("old_state"))
                except Exception:  # noqa: BLE001 - never lose the state update itself
                    log.exception("schedule state hook failed for %s", new.get("entity_id"))
            device_activity.record_change(conn, data.get("old_state"), new)  # DEVHIST S1: who changed an electrical device (same transaction, no extra HA call; never raises)
            notify_sensors.on_state(conn, data.get("old_state"), new, STATE.connected)  # inside this transaction, in its own savepoint; never raises
            if str(new.get("entity_id") or "").startswith("alarm_control_panel."):
                from . import frigate_auto_profile  # NN5 F2b: an alarm-state change may queue a Frigate profile suggestion / switch (database only; the recorder's loop acts)

                conn.execute("SAVEPOINT frigate_auto")
                try:
                    frigate_auto_profile.note_alarm_change(conn, data.get("old_state"), new)
                    conn.execute("RELEASE frigate_auto")
                except Exception:  # noqa: BLE001 - never lose the state update itself
                    conn.execute("ROLLBACK TO frigate_auto")
                    conn.execute("RELEASE frigate_auto")
                    log.exception("frigate auto-profile hook failed for %s", new.get("entity_id"))
                from . import incidents as incidents_svc  # CR-LIVEEVENT100 T1: a burglary alarm may open a live event (module + auto-open both OFF by default)

                incidents_svc.on_ha_state(conn, data.get("old_state"), new)  # its own savepoint; never raises
            transition = record_transition(conn, data.get("old_state"), new)
            if transition:
                try:
                    fired.extend(rules_svc.evaluate_event(conn, transition, deliver=False))
                except Exception:  # noqa: BLE001
                    log.exception("rule evaluation failed for %s", transition.get("id"))
            return row

    row = retry_locked(_write, what="HA state update", attempts=attempts, base_s=0.25)
    (deliver or rules_svc.deliver_pending)(fired)
    if str(new.get("entity_id") or "").startswith(AUTOMATION_PREFIXES):
        from . import automations as automations_svc

        automations_svc.MIRROR.flush()  # CR-017: after the commit - deferred pulls (a no-op while the debounce timer runs them)
    if str(new.get("entity_id") or "").startswith("switch.schedule_"):
        from . import schedules as schedules_svc

        schedules_svc.MIRROR.flush()  # CR-014: after the commit - deferred item fetches (a no-op while the debounce timer runs them)
    return row


def on_state_changed(db: Database, data: dict[str, Any], attempts: int = 1, deliver=None) -> dict[str, Any]:
    """One `state_changed` frame with a new state, as the state worker runs it: the stored row first (a screen that
    refetches - or a command poll the push wakes - must read the new state), then the push to every /ha/ws subscriber.
    Event-driven end to end: no polling interval anywhere between Home Assistant and the screens (LAT1)."""
    row = handle_state_event(db, data, attempts, deliver)
    STATE.sequence += 1
    STATE.last_event_at = now_iso()
    publish({"type": "entity_state_changed", "sequence": STATE.sequence, "entity": row})
    eid = str(data.get("entity_id") or "")
    if eid.startswith(("media_player.", "remote.")):
        from . import media_store  # CR-015: a screen's own `media_state` frame (throttled, scoped by media.read in /ha/ws)

        media_store.on_state_event(db, eid)
    return row


def connected() -> bool:
    """Is the Home Assistant feed connected right now? The one answer behind `elevators.mirror_connected`, `temperature.mirror_connected`,
    `messaging_runtime.ws_connected` and the samplers' `_connected` (CR-BE-TWINS-2440, review 04:F20): those names stay in their
    modules (tests replace them there) and all read this."""
    return bool(STATE.connected)


def _note_connect_gap(db: Database) -> None:
    """DEVHIST: the activity log was not fed between the last state the mirror had seen and this connection."""
    from . import device_activity

    try:
        with db.connection(mode="read") as conn:
            last = conn.execute("SELECT MAX(state_seen_at) FROM ha_entities").fetchone()[0]
    except Exception:  # noqa: BLE001
        log.debug("connect gap: the last seen state could not be read", exc_info=True)  # review 04:F27: the one broad handler here that left no trace
        last = None
    device_activity.note_connect(db, last)
    from . import ha_history

    ha_history.note_connect_gap(db, last)  # CR-TIMESCRUB101: the state history was not fed either - a gap row (never raises)


def _note_platform_back(db: Database, lost_at: str) -> None:
    """A ready session was lost at `lost_at` and a new one is ready: Home Assistant was restarted in between (the add-on kept running), by
    hand or otherwise. Stored 'restart needed' reasons added before the drop are cleared; the bridge reason is computed against the
    version the bridge reports and is not touched."""
    from . import platform_restart

    try:
        with db.connection(label="platform_restart.back") as conn:
            platform_restart.clear_after_restart(conn, lost_at)
    except Exception:  # noqa: BLE001 - never fails the session
        log.warning("platform restart reasons not cleared", exc_info=False)


def _note_location(db: Database, cfg: Any) -> None:
    """CR-029 S2: keep the site location of a core config reply (services/site_location.py). Never fails the session: a
    reply without a position or a busy database keeps the last known value."""
    try:
        with db.connection() as conn:
            site_location.note_ha_config(conn, cfg)
    except Exception:  # noqa: BLE001
        log.warning("site location not stored", exc_info=False)


def count_entities(conn: sqlite3.Connection) -> int:
    return conn.execute("SELECT COUNT(*) FROM ha_entities WHERE removed_at IS NULL AND disabled = 0").fetchone()[0]


DATA_ERRORS = (TypeError, ValueError, sqlite3.InterfaceError, sqlite3.DataError)  # a state's own shape, never a busy database


def store_states(db: Database, states: list[dict[str, Any]], seen: str) -> set[str]:
    """Write a full state snapshot in chunks. One state that cannot be stored (a shape the catalogue does not know) is
    skipped and logged, never the chunk or the snapshot with it: a failed snapshot kept the session from ever
    connecting ("not synced") and left every entity the registry had created marked unavailable."""
    present: set[str] = set()
    rows = [st for st in states if st["entity_id"].split(".", 1)[0] not in STATE_DOMAINS_SKIP]
    for chunk in _chunks(rows):
        def _write(chunk=chunk) -> None:
            with db.connection(durable=False) as conn:
                for st in chunk:
                    conn.execute("SAVEPOINT state_row")
                    try:
                        upsert_state(conn, st, seen)
                    except DATA_ERRORS as exc:
                        conn.execute("ROLLBACK TO state_row")
                        log.warning("state of %s not stored: %s", st.get("entity_id"), type(exc).__name__)
                    finally:
                        conn.execute("RELEASE state_row")
        _busy_retry(_write)
        present.update(st["entity_id"] for st in chunk)
    with db.connection(mode="read") as conn:
        STATE.entities = count_entities(conn)
    return present


# CORE-RELIABILITY-2540 (deep review CORE-03): `state_changed` is subscribed BEFORE the connect snapshot is asked for, and the
# events that arrive while the snapshot is fetched and stored are held here, then applied once it is stored - a state that
# changed in between used to be in neither and stayed wrong until that entity's next change. Bounded: past this many held
# events only the newest event of each entity is kept (the older ones are superseded by it).
HELD_STATES_MAX = 20000

# CORE10-EVENTLOOP-2560 (deep review CORE-10): the socket reader only hands a state frame to this worker (one consumer thread, FIFO:
# the order of every frame is kept, per entity and across entities); the mirror write, its hooks and the rule delivery never run on
# the feed's event loop again. A frame the full queue refuses is counted and the session re-reads every state (never silently).
STATE_WORKER = ha_state_worker.StateWorker()
STATE_WRITE_ATTEMPTS = 3  # off the reader a busy database is retried (bounded): the socket's keepalive no longer waits for it
SNAPSHOT_REPAIR_DELAY_S = 60.0  # FIX-CD4-2572 (CD4-06): the one repair reconcile runs this long after the snapshot job failed twice
SNAPSHOT_ATTEMPTS = 2  # FIX-CORE3-2571: the connect snapshot job is tried this many times in all (one retry)
DRAIN_S = 30.0  # a new session waits this long at most for an earlier session's frames before its snapshot is stored
END_DRAIN_S = 10.0  # a session that ends waits this long at most for its frames (STOP_DRAIN_S when the add-on stops)
STOP_DRAIN_S = 2.0
RESYNC_LOW_WATER = 0.5  # the re-read after an overflow is asked for once the queue holds at most this share of its frames


async def _run_on_state_worker(fn: Callable[..., Any], *args: Any) -> Any:
    """Run `fn(*args)` as a control job on STATE_WORKER (never refused, FIFO behind the queued frames) and await its result."""
    loop = asyncio.get_running_loop()
    fut: asyncio.Future[Any] = loop.create_future()

    def _settle(setter: Callable[[Any], None], value: Any) -> None:
        if not fut.done():  # the awaiting task was cancelled (the session ended): the result is dropped
            setter(value)

    def job() -> None:
        try:
            result = fn(*args)
        except BaseException as exc:  # noqa: BLE001 - handed to the awaiting task
            loop.call_soon_threadsafe(_settle, fut.set_exception, exc)
            return
        loop.call_soon_threadsafe(_settle, fut.set_result, result)

    STATE_WORKER.submit(job, bounded=False)
    return await fut


def apply_resync(db: Database, listing: list[dict[str, Any]], seen: str, touched: set[str] | None = None) -> None:
    """CORE-10: the full re-read after the state worker's queue refused frames - run ON the worker, so every frame queued before the
    re-read was asked for is stored first and every frame after it is applied on top. Open screens refetch on the `resync` notice
    (the CORE-06 signal of a full /ha/ws queue).
    CD-02: the listing is applied through the reconcile rule (reconcile_states), never as a blind overwrite: a state HA reports as
    older than the stored one is kept, and an entity in `touched` (a state frame that arrived from the moment the re-read was asked
    for until now) is left to that frame - the socket reader may hand newer frames to the worker before this job is submitted."""
    _rows, counts = reconcile_states(db, listing, seen, set(touched or ()))
    # FIX-CORE-DATA-2570: STATE.last_snapshot_at moves to `seen` below, and the registry refresh keeps an entity HA never registered
    # only while its `state_seen_at` is at least that stamp (_tombstone). A listed state the reconcile left as stored (older / same /
    # live / no readable time) was not written, so it is stamped here as seen - else the next refresh tombstoned it.
    _stamp_seen(db, listing, seen)
    log.info("HA sync: re-read applied: %d repaired, %d older kept, %d unchanged, %d updated live, %d not written",
             counts["repaired"], counts["older"], counts["same"], counts["live"], counts["failed"])
    STATE.last_snapshot_at = seen
    STATE.state_resyncs += 1
    log.warning("HA sync: every state re-read after %d state change(s) did not fit the queue (%d entities)", STATE.state_overflows, len(listing))
    publish({"type": "structure_changed", "reason": "resync", "changed": True, "last_registry_at": STATE.last_registry_at})


def _listed_ids(listing: list[Any]) -> list[str]:
    return [st["entity_id"] for st in listing if isinstance(st, dict) and isinstance(st.get("entity_id"), str) and "." in st["entity_id"]
            and st["entity_id"].split(".", 1)[0] not in STATE_DOMAINS_SKIP]


def _stamp_seen(db: Database, listing: list[Any], seen: str) -> None:
    """Every entity of a full listing that is not tombstoned and holds a state is "seen" at `seen` (never moved back: a frame
    applied after the listing may have stamped a later instant). Only `state_seen_at`; the state itself is not touched."""
    for chunk in _chunks(_listed_ids(listing)):
        def _write(chunk=chunk) -> None:
            with db.connection(durable=False) as conn:
                conn.executemany("UPDATE ha_entities SET state_seen_at = ? WHERE entity_id = ? AND removed_at IS NULL AND state_seen_at < ?",
                                 [(seen, eid, seen) for eid in chunk])
        try:
            _busy_retry(_write)
        except Exception as exc:  # noqa: BLE001 - the next snapshot / reconcile stamps again; never costs the re-read
            log.warning("HA sync: the seen stamp of a re-read was not written: %s", type(exc).__name__)
            return


def store_states_newest(db: Database, states: list[dict[str, Any]], seen: str) -> dict[str, int]:
    """CD-02, second path (FIX-CORE-DATA-2570): the connect snapshot when an earlier session's frames were still being stored after
    DRAIN_S. It runs as a control job on the state worker, behind those frames, and is written like store_states (a tombstoned entity
    HA lists again comes back, every listed entity is seen at `seen`) with the reconcile rule's time compare: a stored state whose
    `last_updated` is strictly NEWER than the listing's is kept (only its seen stamp moves). Returns {"written", "older", "failed"}."""
    counts = {"written": 0, "older": 0, "failed": 0}
    rows = [st for st in states if isinstance(st, dict) and isinstance(st.get("entity_id"), str) and "." in st["entity_id"]
            and st["entity_id"].split(".", 1)[0] not in STATE_DOMAINS_SKIP]
    for chunk in _chunks(rows):
        def _write(chunk=chunk) -> dict[str, int]:
            local = {"written": 0, "older": 0, "failed": 0}  # fresh on every retry of the chunk
            with db.connection(durable=False) as conn:
                for st in chunk:
                    eid = st["entity_id"]
                    stored = conn.execute("SELECT last_updated, removed_at FROM ha_entities WHERE entity_id = ?", (eid,)).fetchone()
                    if stored is not None and stored["removed_at"] is None:
                        snap_t, stored_t = _ha_time(st.get("last_updated")), _ha_time(stored["last_updated"])
                        if snap_t is not None and stored_t is not None and snap_t < stored_t:
                            conn.execute("UPDATE ha_entities SET state_seen_at = ? WHERE entity_id = ? AND (state_seen_at IS NULL OR state_seen_at < ?)",
                                         (seen, eid, seen))
                            local["older"] += 1
                            continue
                    conn.execute("SAVEPOINT state_row")
                    try:
                        upsert_state(conn, st, seen)
                        local["written"] += 1
                    except DATA_ERRORS as exc:
                        conn.execute("ROLLBACK TO state_row")
                        local["failed"] += 1
                        log.warning("state of %s not stored: %s", eid, type(exc).__name__)
                    finally:
                        conn.execute("RELEASE state_row")
            return local
        for k, v in _busy_retry(_write).items():
            counts[k] += v
    with db.connection(mode="read") as conn:
        STATE.entities = count_entities(conn)
    return counts


def apply_connect_snapshot(db: Database, listing: list[dict[str, Any]], seen: str, attempt: int = 1, repair: Any = None) -> None:
    """CD-02, second path: on the state worker, behind the earlier session's frames (FIFO) and ahead of this session's held ones.
    FIX-CORE3-2571 (CD3-11): a store that fails (the database was contended - the very reason for this path) is submitted ONCE more
    (behind whatever was queued meanwhile; the time compare keeps a newer stored state), never in a loop. When the second try fails too
    `STATE.snapshot_pending` stays True and `snapshot_error` names the failure: the health report says so instead of "up to date"."""
    try:
        counts = store_states_newest(db, listing, seen)
    except Exception as exc:  # noqa: BLE001 - noted, retried once, then reported; the worker also counts it
        if STATE.snapshot_pending:  # FIX-CD5-2573 (CD5-06 side note): a reconcile that repaired it meanwhile leaves no stale error behind
            STATE.snapshot_error = type(exc).__name__
        if attempt < SNAPSHOT_ATTEMPTS and STATE_WORKER.submit(apply_connect_snapshot, db, listing, seen, attempt + 1, repair, bounded=False):
            log.warning("HA sync: the connect snapshot was not stored (%s); one more try is queued", type(exc).__name__)
            return
        log.error("HA sync: the connect snapshot was not stored (%s); entity states stay as they were until the next re-read", type(exc).__name__)
        try:  # FIX-CD4-2572 (CD4-06): ONE bounded repair later (a state reconcile on the live session), never a loop
            (repair or SYNC.schedule_snapshot_repair)()
        except Exception:  # noqa: BLE001 - the repair is a bonus; the failure is already reported
            log.debug("HA sync: the snapshot repair could not be scheduled", exc_info=True)
        raise
    STATE.snapshot_pending, STATE.snapshot_error = False, None
    STATE.last_snapshot_at = seen
    log.info("HA sync: the connect snapshot was stored behind the earlier session's frames: %d written, %d newer stored states kept, %d not written",
             counts["written"], counts["older"], counts["failed"])
    publish({"type": "structure_changed", "reason": "resync", "changed": True, "last_registry_at": STATE.last_registry_at})


def _ha_time(value: Any) -> Any:
    """An HA timestamp (`last_updated`) as an aware datetime, or None when it is missing or not readable."""
    import datetime as dt

    if not isinstance(value, str) or not value:
        return None
    try:
        t = dt.datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None
    return t if t.tzinfo is not None else t.replace(tzinfo=dt.timezone.utc)


def held_event_is_stale(data: dict[str, Any], snapshot_updated: dict[str, Any]) -> bool:
    """CORE-03: is a held `state_changed` event older than what the snapshot already stored for its entity? Only a state the
    snapshot shows as strictly newer makes it stale; an unknown or unreadable time applies the event (events arrive in order,
    so applying is never worse than the snapshot it follows). A removal (no new state) always applies."""
    new = data.get("new_state")
    if not isinstance(new, dict):
        return False
    snap = _ha_time(snapshot_updated.get(str(data.get("entity_id") or new.get("entity_id") or "")))
    event = _ha_time(new.get("last_updated"))
    if snap is None or event is None:
        return False
    return event < snap


def compact_held(held: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """CORE-03: the newest held event of each entity, in arrival order (used only past HELD_STATES_MAX)."""
    last: dict[str, int] = {}
    for i, data in enumerate(held):
        last[str(data.get("entity_id") or "")] = i
    return [held[i] for i in sorted(last.values())]


# HA-STATE-RECONCILE-2550 (deep review CORE-03, its second suggestion; CORE-RELIABILITY-2540 open question 1 = a): the periodic full
# state reconcile. The setting is in minutes; 0 = off, any other value is held to RECONCILE_MIN_MIN..RECONCILE_MAX_MIN (a damaged
# row reads as the default). The loop looks at the setting once per RECONCILE_TICK_S, so a change applies within a minute.
RECONCILE_SETTING = "ha.state_reconcile_min"
RECONCILE_DEFAULT_MIN = 10
RECONCILE_MIN_MIN = 5
RECONCILE_MAX_MIN = 1440
RECONCILE_TICK_S = 60.0
RECONCILE_OUTCOMES = ("repaired", "older", "same", "live", "removed", "unknown_time", "failed")


def reconcile_interval_min(raw: Any) -> int:
    """The interval in minutes the loop uses for a stored setting value: 0 = off; 1..4 -> RECONCILE_MIN_MIN; above the maximum ->
    RECONCILE_MAX_MIN; unreadable or negative -> the default."""
    try:
        n = int(raw)
    except (TypeError, ValueError):
        return RECONCILE_DEFAULT_MIN
    if n == 0:
        return 0
    if n < 0:
        return RECONCILE_DEFAULT_MIN
    return max(RECONCILE_MIN_MIN, min(RECONCILE_MAX_MIN, n))


def reconcile_interval_s(db: Database) -> float:
    """The reconcile interval in seconds (0.0 = off), read from the settings; a read that fails uses the default."""
    from .settings_store import setting_value  # local import: settings_store imports many services

    try:
        with db.connection(mode="read") as conn:
            raw = setting_value(conn, RECONCILE_SETTING)
    except Exception:  # noqa: BLE001 - a busy or damaged settings read never stops the reconcile
        log.debug("state reconcile: the interval setting could not be read", exc_info=True)
        raw = RECONCILE_DEFAULT_MIN
    return reconcile_interval_min(raw) * 60.0


def reconcile_decision(snap: dict[str, Any], stored: Any, touched: set[str] | frozenset[str]) -> str:
    """What the reconcile does with one state of the listing against the stored row (`state`, `last_updated`, `removed_at`; None =
    no row): "repaired" = write it; otherwise the reason it is left as stored:
    - "live": a `state_changed` event (or a removal) for the entity arrived while the cycle ran - the event is the newer word;
    - "removed": the entity is tombstoned (the registry refresh and the next state event decide about it, not a snapshot);
    - "unknown_time": either time is missing or unreadable - nothing is guessed, the stored state stays;
    - "older" / "same": HA's state is older than / as old as the stored one (never replaces a newer event).
    A row that never had a state (a registry-only row) takes the listing's state; so does an entity the mirror does not know.
    `unknown` / `unavailable` are states like any other: written as they are when newer, kept as they are otherwise."""
    eid = str(snap.get("entity_id") or "")
    if eid in touched:
        return "live"
    if stored is None:
        return "repaired"
    if stored["removed_at"] is not None:
        return "removed"
    if stored["state"] is None and stored["last_updated"] is None:
        return "repaired"
    snap_t = _ha_time(snap.get("last_updated"))
    stored_t = _ha_time(stored["last_updated"])
    if snap_t is None or stored_t is None:
        return "unknown_time"
    if snap_t > stored_t:
        return "repaired"
    return "older" if snap_t < stored_t else "same"


def _reconcile_row(conn: sqlite3.Connection, entity_id: str) -> Any:
    return conn.execute("SELECT state, last_updated, removed_at FROM ha_entities WHERE entity_id = ?", (entity_id,)).fetchone()


def reconcile_states(db: Database, listing: list[Any], seen: str, touched: set[str]) -> tuple[list[dict[str, Any]], dict[str, int]]:
    """Compare a full `get_states` listing with the mirror and write only the states HA reports as newer (reconcile_decision).
    One read transaction finds the candidates; each candidate is decided again inside the chunk's write transaction (a live event
    may have written it meanwhile) and written through upsert_state (the mirror row and its history row - never the correlation,
    notification or rule hooks: a reconciled state is not an event that just happened). Entities missing from the listing are left
    as they are (the registry refresh decides about them). A chunk the database refuses after its retries stops the cycle: the
    rest is counted as failed and the next cycle tries again. Returns (the written rows, a count per outcome)."""
    counts = {k: 0 for k in RECONCILE_OUTCOMES}
    states = [st for st in listing if isinstance(st, dict) and isinstance(st.get("entity_id"), str) and "." in st["entity_id"]
              and st["entity_id"].split(".", 1)[0] not in STATE_DOMAINS_SKIP]
    with db.connection(mode="read") as conn:
        stored = {r["entity_id"]: r for r in conn.execute("SELECT entity_id, state, last_updated, removed_at FROM ha_entities").fetchall()}
    candidates: list[dict[str, Any]] = []
    for st in states:
        decision = reconcile_decision(st, stored.get(st["entity_id"]), touched)
        if decision == "repaired":
            candidates.append(st)
        else:
            counts[decision] += 1
    rows: list[dict[str, Any]] = []
    chunks = list(_chunks(candidates))
    for i, chunk in enumerate(chunks):
        def _write(chunk=chunk) -> tuple[list[dict[str, Any]], dict[str, int]]:
            out: list[dict[str, Any]] = []
            local = {k: 0 for k in RECONCILE_OUTCOMES}  # fresh on every retry of the chunk
            with db.connection(durable=False) as conn:
                for st in chunk:
                    decision = reconcile_decision(st, _reconcile_row(conn, st["entity_id"]), touched)
                    if decision != "repaired":
                        local[decision] += 1
                        continue
                    conn.execute("SAVEPOINT reconcile_row")
                    try:
                        out.append(upsert_state(conn, st, seen))
                        local["repaired"] += 1
                    except DATA_ERRORS as exc:
                        conn.execute("ROLLBACK TO reconcile_row")
                        local["failed"] += 1
                        log.debug("state reconcile: a state not stored: %s", type(exc).__name__)
                    finally:
                        conn.execute("RELEASE reconcile_row")
            return out, local
        try:
            written, local = _busy_retry(_write)
        except Exception as exc:  # noqa: BLE001 - a busy / full database: the next cycle repairs what this one could not
            if is_storage_full(exc):
                log_storage_full(log, "HA state reconcile")
            else:
                log.warning("HA state reconcile: write stopped: %s", type(exc).__name__)
            counts["failed"] += sum(len(c) for c in chunks[i:])
            break
        rows.extend(written)
        for k, v in local.items():
            counts[k] += v
    counts["read"] = len(states)
    return rows, counts


def snapshot(db: Database, settings: Settings) -> int:
    """REST snapshot (also usable without the WebSocket, e.g. in tests)."""
    states = ha_client.get_states(settings)
    seen = now_iso()
    store_states(db, states, seen)
    STATE.last_snapshot_at = seen
    return len(states)


async def subscribe_registry_events(call) -> int:
    """Subscribe the session to HA's registry-updated events; returns how many HA accepted. A refusal is logged, never
    fatal: the state feed matters more, and the periodic refresh still catches structure changes."""
    ok = 0
    for et in REGISTRY_EVENTS:
        try:
            reply = await call("subscribe_events", event_type=et)
        except Exception as exc:  # noqa: BLE001
            log.warning("subscribing to %s failed: %s", et, type(exc).__name__)
            continue
        if reply.get("success"):
            ok += 1
        else:
            log.warning("HA refused the %s subscription (%s); structure changes wait for the periodic refresh", et, (reply.get("error") or {}).get("code"))
    return ok


class HaSync:
    def __init__(self) -> None:
        self.thread: threading.Thread | None = None
        self.stop = threading.Event()
        self.db: Database | None = None
        self.settings: Settings | None = None
        # the live session's loop and `call` (None between sessions) and its one-refresh-at-a-time lock
        self._session_loop: asyncio.AbstractEventLoop | None = None
        self._session_call: Any = None
        self._refresh_lock: asyncio.Lock | None = None
        # every mirror write (the sync's refresh, the dev registry seed) holds this thread lock for its whole duration
        self.mirror_lock = threading.Lock()
        # (monotonic time, changed) of the last refresh that completed, for MANUAL_COALESCE_S
        self._last_done: tuple[float, bool] | None = None
        # CR-014: the id of this session's `scheduler_updated` subscription (its event frames carry it), None = not subscribed
        self._sched_sub_id: int | None = None
        self._ha_lost_at: str | None = None  # the moment a ready session was lost: the next ready session means the platform restarted since
        # CR-038 S5b: the ids of this session's TICKET_EVENTS subscriptions ([] = not subscribed)
        self._ticket_sub_ids: list[int] = []
        # HA-STATE-RECONCILE-2550: while a reconcile runs, the entity ids a live state event touched (None = no reconcile running)
        self._reconcile_touched: set[str] | None = None
        self._repair_wanted = False
        self._repair_scheduled = False  # FIX-CD4-2572 (CD4-06): the one snapshot repair of this connect is scheduled / done
        self.last_reconcile: dict[str, Any] | None = None  # the counts of the last finished (or skipped) reconcile, for diagnostics

    def start(self, db: Database, settings: Settings) -> None:
        self.db, self.settings = db, settings
        if not ha_client.configured(settings):
            STATE.last_error = "ha_not_configured"
            return
        STATE.started_at = now_iso()
        self.stop.clear()
        self.thread = threading.Thread(target=self._run, name="ha-sync", daemon=True)
        self.thread.start()

    def shutdown(self) -> None:
        self.stop.set()
        loop_thread_stop.stop_and_join(self)  # CR-WAVE2-COMBINED-2439: wake the loop now and wait for the thread (bounded)

    def _run(self) -> None:
        asyncio.run(self._loop())

    async def _loop(self) -> None:
        assert self.db and self.settings
        backoff = BACKOFF_START_S
        down_since: float | None = None
        stop_evt = asyncio.Event()
        loop_thread_stop.remember(self, stop_evt)  # shutdown() sets stop_evt at once; the poll below stays as the fallback

        async def watch_stop() -> None:
            while not self.stop.is_set():
                await asyncio.sleep(1)
            stop_evt.set()

        # code review 2026-11-13 04:F07: the watcher is kept in this frame - the event loop holds tasks only weakly, so an unreferenced
        # one could be collected and stop_evt would then never be set - and cancelled when the loop ends (asyncio.run cancels it too if
        # the loop itself is cancelled)
        watcher = asyncio.create_task(watch_stop(), name="ha-sync-watch-stop")
        while not self.stop.is_set():
            try:
                await self._session(stop_evt)
                backoff = BACKOFF_START_S
                down_since = None
            except Exception as exc:
                if self.stop.is_set():
                    break
                STATE.last_error = classify_failure(exc)
                if down_since is None:
                    down_since = time.monotonic()
                held = isinstance(exc, ApiError) and bool((exc.details or {}).get("held"))
                if STATE.last_error == "ha_forbidden":
                    # FOLLOWUPS-2406: a refused token waits on ha_client's slow shared ladder (up to 15 minutes), not on the
                    # 60 s cap - every refused `auth` can count toward the platform's IP ban
                    backoff = max(backoff, ha_client.refused_wait(self.settings.ha_token))
                refusal = ha_client.refusal_state(self.settings.ha_token)
                STATE.auth_refusals = refusal["refusals"] if refusal else 0
                STATE.next_attempt_at = refusal["next_attempt_at"] if refusal else None
                if not held:  # a held attempt never reached the platform: nothing new to log
                    log.warning("HA sync disconnected: %s (%s; retry in %.0fs)", STATE.last_error, type(exc).__name__, backoff)
            if STATE.connected:
                STATE.reconnects += 1
            STATE.connected = False
            publish({"type": "ha_sync_state", "connected": False})
            # a restart started by the add-on itself cuts the wait short (polled: the loop has no cross-thread wake-up)
            waited = 0.0
            generation = ha_client.refusals_generation()
            while waited < backoff and not _reset_backoff.is_set() and not stop_evt.is_set() and ha_client.refusals_generation() == generation:
                try:
                    await asyncio.wait_for(stop_evt.wait(), timeout=min(1.0, backoff - waited))
                except asyncio.TimeoutError:
                    pass
                waited += 1.0
            if _reset_backoff.is_set() or ha_client.refusals_generation() != generation:
                _reset_backoff.clear()
                backoff, down_since = BACKOFF_START_S, time.monotonic()
                continue
            backoff = next_backoff(STATE.last_error or "", backoff, down_since, time.monotonic())
        watcher.cancel()
        STATE.connected = False

    async def _session(self, stop_evt: asyncio.Event) -> None:
        assert self.db and self.settings
        db, settings = self.db, self.settings
        loop = asyncio.get_event_loop()

        debouncer: Debouncer | None = None
        tasks: set[asyncio.Task[Any]] = set()
        # CORE-03: while not None, the connect snapshot is being fetched / stored and state events are held here (on_ready applies them)
        held: list[dict[str, Any]] | None = None
        held_compacted = [False]
        # CORE-10: this session's `call` once on_ready has it (the re-read after an overflow), and the re-read's own state
        session_call: list[Any] = [None]
        resync: dict[str, Any] = {"task": None, "again": False, "warned": False, "touched": None}  # CD-02: ids of frames seen since the re-read was asked for

        def on_event(data: dict[str, Any]) -> None:
            nonlocal held
            eid = data.get("entity_id", "")
            if eid.split(".", 1)[0] in STATE_DOMAINS_SKIP:
                return
            touched = self._reconcile_touched
            if touched is not None and "new_state" in data:  # HA-STATE-RECONCILE-2550: the live event wins over the cycle's listing
                touched.add(str(eid))
            if resync["touched"] is not None and "new_state" in data:  # CD-02: the same for the re-read after an overflow
                resync["touched"].add(str(eid))
            if held is not None and "new_state" in data:  # a registry_updated frame (no new_state key) is not a state event
                held.append(data)
                if len(held) > HELD_STATES_MAX:
                    held = compact_held(held)
                    if not held_compacted[0]:
                        held_compacted[0] = True
                        log.warning("HA sync: more than %d state changes during the connect snapshot; only the newest per entity kept", HELD_STATES_MAX)
                return
            queue_event(data)

        def queue_event(data: dict[str, Any]) -> None:
            """CORE-10: the reader only hands the frame on (it runs on the socket's event loop). A full queue refuses it: counted, and
            every state is re-read from Home Assistant."""
            if "new_state" not in data:  # a registry_updated frame carries entity_id too: on_message handles it, nothing to store
                return
            if STATE_WORKER.submit(apply_event, data):
                return
            STATE.state_overflows += 1
            if not resync["warned"]:
                resync["warned"] = True
                log.warning("HA sync: the state queue is full (%d waiting); the states are re-read from Home Assistant", STATE_WORKER.maxsize)
            schedule_resync()

        def schedule_resync() -> None:
            resync["again"] = True
            task = resync["task"]
            if (task is not None and not task.done()) or session_call[0] is None:
                return  # one re-read at a time (it repeats while frames keep being refused); before on_ready the connect snapshot follows
            task = asyncio.create_task(resync_states(session_call[0]), name="ha-state-resync")
            resync["task"] = task
            tasks.add(task)
            task.add_done_callback(tasks.discard)

        def poke_soon(reason: str) -> None:
            """The debouncer lives on the session loop; apply_event runs on the state worker."""
            d = debouncer
            if d is None:
                return
            try:
                loop.call_soon_threadsafe(d.poke, reason)
            except RuntimeError:  # the session's loop has ended: the next session's connect refresh covers it
                pass

        def apply_event(data: dict[str, Any]) -> None:
            """On the state worker (CORE-10), never on the socket reader."""
            new = data.get("new_state")
            eid = data.get("entity_id", "")
            if not new:
                # a registry_updated frame carries entity_id too, but never the old_state / new_state keys
                if "new_state" in data and data.get("old_state") is not None:
                    try:
                        with db.connection(durable=False) as conn:
                            removed = state_removed(conn, eid)
                    except Exception:
                        log.exception("state removal failed for %s", eid)
                        return
                    if removed:
                        poke_soon("state_removed")
                return
            try:
                on_state_changed(db, data, STATE_WRITE_ATTEMPTS, ha_state_worker.deliver_later)
            except Exception as exc:
                if is_storage_full(exc):  # T068-EDGE-2450: one line a minute on a full disk, not a traceback per state change
                    log_storage_full(log, "HA state updates")
                else:
                    log.exception("state update failed for %s", eid)

        def on_message(msg: dict[str, Any]) -> None:
            from . import automation_ext  # KAV079-295: a frame of a "detect by pressing" subscription (time-limited, its own ids)

            if automation_ext.LISTENERS.dispatch(msg):
                return
            if self._sched_sub_id is not None and msg.get("id") == self._sched_sub_id:
                from . import schedules as schedules_svc  # CR-014: a frame of the scheduler component's own subscription

                try:
                    schedules_svc.MIRROR.on_component_event(msg)
                except Exception:  # noqa: BLE001
                    log.exception("scheduler event hook failed")
                return
            event = msg.get("event")
            if isinstance(event, dict) and event.get("event_type") in TICKET_EVENTS:
                from .tickets import messaging as tickets_messaging  # CR-038 S5b: a bounded hand-off; nothing written or logged here

                try:
                    tickets_messaging.submit_inbound(msg)
                except Exception:  # noqa: BLE001 - never the event in a log line
                    log.warning("ticket reply hand-off failed")
                from .tenants import privacy as tenants_privacy  # TENANTS-PRIVACY-2690: the residents' opt-out word (withdraw only)

                try:
                    tenants_privacy.on_ha_event(db, msg)
                except Exception:  # noqa: BLE001 - never the event in a log line
                    log.warning("tenants opt-out hand-off failed")
                return
            if isinstance(event, dict) and event.get("event_type") in DOOR_WINDOW_EVENTS:
                from . import door_window_triggers

                try:
                    door_window_triggers.on_door_window_event(db, settings, msg)
                except Exception:  # noqa: BLE001 - never the event in a log line
                    log.warning("door window event hand-off failed")
                return
            if isinstance(event, dict) and event.get("event_type") in SCHEDULE_TARGET_EVENTS:
                from . import schedule_target_events

                try:
                    schedule_target_events.on_event(db, settings, msg)
                except Exception:  # noqa: BLE001 - never the event in a log line
                    log.warning("schedule target event hand-off failed")
                return
            if isinstance(event, dict) and event.get("event_type") in AUTOMATION_EVENTS:
                from . import automations as automations_svc  # CR-017: reloads, automation runs, script starts

                try:
                    automations_svc.MIRROR.on_ha_event(msg)
                except Exception:  # noqa: BLE001
                    log.exception("automations event hook failed")
                return
            if not isinstance(event, dict) or event.get("event_type") not in REGISTRY_EVENTS:
                return
            STATE.registry_events += 1
            if debouncer is not None:
                debouncer.poke(event["event_type"])

        refresher_task: asyncio.Task[None] | None = None
        ready_seen = [False]

        async def on_ready(call) -> None:
            nonlocal refresher_task, debouncer, held
            session_call[0] = call
            cfg = await call("get_config")
            STATE.ha_version = (cfg.get("result") or {}).get("version")
            # CR-029 S2 (owner 2026-10-11): the site location for the sun comes from this same core config reply
            await loop.run_in_executor(None, _note_location, db, cfg.get("result"))
            location_read_at = time.monotonic()

            def fire(reasons: set[str]) -> None:
                task = asyncio.create_task(self._refresh_and_notify(call, ",".join(sorted(reasons)), force_notice="state_removed" in reasons))
                tasks.add(task)
                task.add_done_callback(tasks.discard)

            debouncer = Debouncer(loop, fire, REGISTRY_DEBOUNCE_S, REGISTRY_MAX_WAIT_S)
            self._refresh_lock = asyncio.Lock()
            # subscribed BEFORE the first listing, so a change made while it runs is not lost between the two
            await subscribe_registry_events(call)
            await self._subscribe_door_window_events(call)
            await self._refresh_and_notify(call, "connect", notify=False)
            # CORE-03: the state events are subscribed BEFORE the snapshot (like the registry events above) and held until it is
            # stored; a change made while the snapshot runs is then applied instead of lost
            held = []
            sub = await call("subscribe_events", event_type="state_changed")
            if not sub.get("success"):
                raise RuntimeError("subscribe_events refused")
            states = await call("get_states")
            listing = states.get("result") or []
            seen = now_iso()
            # CORE-10: a frame of an earlier session still queued would be applied after this snapshot and overwrite it
            drained = await loop.run_in_executor(None, STATE_WORKER.wait_idle, DRAIN_S)
            await loop.run_in_executor(None, _note_connect_gap, db)  # DEVHIST: before the snapshot overwrites "the last state seen"
            if drained:
                await loop.run_in_executor(None, store_states, db, listing, seen)
                STATE.last_snapshot_at = seen
                STATE.snapshot_pending, STATE.snapshot_error = False, None
            else:
                # CD-02, second path (FIX-CORE-DATA-2570): stored concurrently, the snapshot was overwritten by the older frames still
                # being applied. Now it is a control job behind them (FIFO) with the time compare, and the held frames of this session
                # are queued behind it below; the session does not wait for it (a stuck worker must not keep the session from connecting)
                log.warning("HA sync: earlier state changes still being stored after %.0f s; the snapshot is stored behind them", DRAIN_S)
                STATE.snapshot_pending, STATE.snapshot_error = True, None  # FIX-CORE3-2571 (CD3-11): until the job stored it
                STATE_WORKER.submit(apply_connect_snapshot, db, listing, seen, 1, self.schedule_snapshot_repair, bounded=False)
            STATE.connected = True
            STATE.last_error = None
            STATE.auth_refusals, STATE.next_attempt_at = 0, None
            # no await between here and the end of the loop: a new event is queued directly from now on, never before a held one
            pending_events, held = held or [], None
            if pending_events:
                snapshot_updated = {str(st.get("entity_id") or ""): st.get("last_updated") for st in listing if isinstance(st, dict)}
                applied = 0
                for data in pending_events:
                    if held_event_is_stale(data, snapshot_updated):
                        continue
                    queue_event(data)  # CORE-10: in order, on the state worker
                    applied += 1
                log.info("HA sync: %d state change(s) during the connect snapshot applied (%d older than the snapshot skipped)",
                         applied, len(pending_events) - applied)
            ready_seen[0] = True
            lost, self._ha_lost_at = self._ha_lost_at, None
            if lost:  # the platform came back after a drop: a "restart needed" reason that was added before the drop is satisfied
                await loop.run_in_executor(None, _note_platform_back, db, lost)
            log.info("HA sync connected: %d entities, HA %s", STATE.entities, STATE.ha_version)
            publish({"type": "ha_sync_state", "connected": True})
            self._repair_scheduled, wanted, self._repair_wanted = False, self._repair_wanted, False  # CD4-06: a new session gets its own one repair
            self._session_loop, self._session_call = loop, call  # refresh_now (the manual button) runs on this session from here on
            if wanted:
                self.schedule_snapshot_repair()
            self._sched_sub_id = None
            task = asyncio.create_task(self._schedules_start(call, "connect"))  # CR-014: subscribe + full pull when the feature is on
            tasks.add(task)
            task.add_done_callback(tasks.discard)
            task = asyncio.create_task(self._automations_start(call, "connect"))  # CR-017: subscribe + full pull when the feature is on
            tasks.add(task)
            task.add_done_callback(tasks.discard)
            self._ticket_sub_ids = []
            task = asyncio.create_task(self._tickets_inbound(call, None))  # CR-038 S5b: ticket replies, only when wanted
            tasks.add(task)
            task.add_done_callback(tasks.discard)

            # periodic registry refresh inside the session: the safety net under the registry events
            async def refresher() -> None:
                nonlocal location_read_at
                while not stop_evt.is_set():
                    await asyncio.sleep(REGISTRY_REFRESH_S)
                    await self._refresh_and_notify(call, "periodic")
                    if time.monotonic() - location_read_at >= site_location.REFRESH_S:  # rarely: a home does not move
                        location_read_at = time.monotonic()
                        try:
                            again = await call("get_config")
                            await loop.run_in_executor(None, _note_location, db, again.get("result"))
                        except Exception as exc:  # noqa: BLE001 - the last known location stays
                            log.warning("site location refresh failed: %s", type(exc).__name__)
                    try:  # one failing step must never end the loop: the schedules mirror would go stale for good
                        await self._schedules_pull("periodic")  # CR-014: the third refresh layer (§6.2)
                        await self._automations_pull("periodic")  # CR-017: the full pull of every 10 minutes (§12)
                    except Exception as exc:  # noqa: BLE001
                        log.warning("periodic pulls failed: %s", type(exc).__name__)

            refresher_task = asyncio.create_task(refresher(), name="ha-registry-refresher")

            # HA-STATE-RECONCILE-2550: the periodic full state reconcile (the setting is read once a tick; 0 = off)
            async def reconciler() -> None:
                last = loop.time()  # the connect snapshot was just stored: the first cycle is one interval from now
                while not stop_evt.is_set():
                    await asyncio.sleep(RECONCILE_TICK_S)
                    interval = await loop.run_in_executor(None, reconcile_interval_s, db)
                    if interval <= 0 or loop.time() - last < interval:
                        continue
                    last = loop.time()
                    try:
                        await self.reconcile_now(call, "periodic")
                    except asyncio.CancelledError:
                        raise
                    except Exception as exc:  # noqa: BLE001 - one failed cycle never ends the loop
                        log.warning("HA state reconcile failed: %s", type(exc).__name__)

            reconciler_task = asyncio.create_task(reconciler(), name="ha-state-reconciler")
            tasks.add(reconciler_task)
            reconciler_task.add_done_callback(tasks.discard)

        async def resync_states(call) -> None:
            """CORE-10: the full re-read after the state queue refused frames (scheduled by queue_event; one at a time)."""
            try:
                while resync["again"]:
                    resync["again"] = False
                    while STATE_WORKER.frames() > STATE_WORKER.maxsize * RESYNC_LOW_WATER:
                        await asyncio.sleep(0.2)
                    resync["touched"] = touched = set()  # from before the listing is asked for: a frame that races it is never undone
                    try:
                        reply = await call("get_states")
                    except Exception as exc:  # noqa: BLE001 - a dropped socket: the reconnect's snapshot re-reads everything
                        log.warning("HA sync: the state re-read after a full queue failed: %s", type(exc).__name__)
                        return
                    if not reply.get("success", True):
                        log.warning("HA sync: the state re-read after a full queue was refused (%s); the next overflow or connect re-reads",
                                    (reply.get("error") or {}).get("code"))
                        return
                    # a control job: never refused, and placed behind every frame queued so far (they are older than this listing)
                    # frames queued after this job are applied on top of it (FIFO); frames read before it are in `touched`
                    STATE_WORKER.submit(apply_resync, db, reply.get("result") or [], now_iso(), touched, bounded=False)
            finally:
                resync["warned"] = False
                resync["touched"] = None

        try:
            await ha_client.ws_session(settings, on_ready, on_event, stop_evt, on_message=on_message)
        finally:
            if ready_seen[0] and not stop_evt.is_set():
                self._ha_lost_at = now_iso()
            self._session_loop = self._session_call = None
            self._sched_sub_id = None
            self._ticket_sub_ids = []
            if debouncer is not None:
                debouncer.cancel()
            for task in list(tasks):
                task.cancel()
            # the refresher belongs to this session: without this every reconnect leaked one more task that kept
            # calling the closed socket ("registry refresh failed: ConnectionClosedOK" every 10 minutes, F13)
            if refresher_task is not None:
                refresher_task.cancel()
            # CORE-10: the session ends with its frames stored (bounded; the next session's snapshot waits for the rest)
            try:
                await loop.run_in_executor(None, STATE_WORKER.wait_idle, STOP_DRAIN_S if stop_evt.is_set() else END_DRAIN_S)
            except Exception:  # noqa: BLE001 - the loop is closing
                pass

    async def _refresh_and_notify(self, call, reason: str, *, notify: bool = True, force_notice: bool = False) -> bool | None:
        """One registry refresh at a time; a `structure_changed` notice when it moved anything a screen shows (or when
        `force_notice`: an entity's state was removed). Returns changed, or None when the refresh wrote nothing
        (a listing failed, or the call itself raised - logged, the mirror kept)."""
        if self._refresh_lock is None:
            self._refresh_lock = asyncio.Lock()
        async with self._refresh_lock:
            started = time.monotonic()
            try:
                changed = await self._refresh_registry(call)
            except Exception as exc:  # noqa: BLE001 - a dropped socket; the session's own loop reconnects
                log.warning("registry refresh (%s) failed: %s", reason, type(exc).__name__)
                STATE.last_registry_error = type(exc).__name__
                return None
            if changed is None:
                return None
            self._last_done = (time.monotonic(), changed)
            log.info("registry refresh (%s) in %.0f ms: %s", reason, (time.monotonic() - started) * 1000, "changed" if changed else "no change")
            if changed:
                STATE.last_structure_at = STATE.last_registry_at
                # MAPPING-IMPROVE-2351: auto-insert of new home-system names (setting 3A on) - its own short transactions, off the loop
                from . import mapping_auto

                asyncio.get_running_loop().run_in_executor(None, mapping_auto.run_safe, self.db, "registry")
            if notify and (changed or force_notice):
                publish({"type": "structure_changed", "reason": reason, "changed": changed, "last_registry_at": STATE.last_registry_at})
            return changed

    def schedule_snapshot_repair(self, delay: float | None = None) -> bool:
        """FIX-CD4-2572 (CD4-06): after the connect snapshot failed twice, run ONE state reconcile on the live session later (the reconcile
        reads every state again and clears `snapshot_pending` when it stores them). One attempt per connect: when it fails the flag stays and
        the next reconnect re-reads, as before. False when there is no live session or the repair was already scheduled."""
        loop, call = self._session_loop, self._session_call
        if loop is None or call is None:
            self._repair_wanted = True  # the job failed before the session published its loop: scheduled as soon as it does
            return False
        if self._repair_scheduled or not STATE.snapshot_pending:
            return False
        self._repair_scheduled = True

        async def repair() -> None:
            try:
                await asyncio.sleep(SNAPSHOT_REPAIR_DELAY_S if delay is None else delay)
                if STATE.connected and STATE.snapshot_pending:
                    await self.reconcile_now(call, "snapshot_repair")
            except Exception as exc:  # noqa: BLE001 - one attempt, reported by the flag that stays
                log.warning("HA sync: the snapshot repair failed (%s)", type(exc).__name__)

        loop.call_soon_threadsafe(lambda: asyncio.ensure_future(repair()))
        return True

    async def reconcile_now(self, call, reason: str = "periodic") -> dict[str, Any]:
        """HA-STATE-RECONCILE-2550: one state reconcile on this session - one read-only `get_states`, then reconcile_states off the
        loop, then an `entity_state_changed` push per repaired row. Skipped (nothing asked, nothing written) while Home Assistant is
        not connected or while another reconcile still runs. Logs ONE summary line of counts (never an entity id at info level).
        Returns the counts, or {"skipped": reason}."""
        if self.db is None or not STATE.connected:
            return self._reconcile_done({"skipped": "disconnected"}, reason)
        if self._reconcile_touched is not None:
            return self._reconcile_done({"skipped": "busy"}, reason)
        db = self.db
        touched: set[str] = set()
        self._reconcile_touched = touched  # from before the listing is asked for: an event that races it is never undone
        started = time.monotonic()
        try:
            reply = await call("get_states")
            if not isinstance(reply, dict) or reply.get("success") is False:
                code = ((reply or {}).get("error") or {}).get("code") if isinstance(reply, dict) else None
                log.warning("HA state reconcile (%s): the state listing was refused (%s); nothing changed", reason, code)
                return self._reconcile_done({"skipped": "refused"}, reason)
            listing = reply.get("result")
            if not isinstance(listing, list):
                log.warning("HA state reconcile (%s): no state listing in the answer; nothing changed", reason)
                return self._reconcile_done({"skipped": "refused"}, reason)
            if not STATE.connected:  # the session dropped while the listing came in
                return self._reconcile_done({"skipped": "disconnected"}, reason)
            # CORE-10 + HA-STATE-RECONCILE-2550: the repair is a control job on the state worker, behind every frame queued before it:
            # a frame that arrived before the listing was asked for (so it is not in `touched`) is stored first and cannot be applied
            # on top of the newer repaired row afterwards; a frame that arrives later is in `touched` and the repair leaves it alone.
            seen = now_iso()
            rows, counts = await _run_on_state_worker(reconcile_states, db, listing, seen, touched)
        finally:
            self._reconcile_touched = None
        for row in rows:
            STATE.sequence += 1
            publish({"type": "entity_state_changed", "sequence": STATE.sequence, "entity": row})
        counts["ms"] = int((time.monotonic() - started) * 1000)
        if counts.get("failed", 0) == 0 and STATE.snapshot_pending:
            # FIX-CD4-2572 (CD4-06): a full listing stored without a failed row repairs the lost snapshot - FIX-CD5-2573 (CD5-06): only
            # when the reconcile left nothing the snapshot would have written (a tombstoned entity HA lists, a row without a readable
            # time). Otherwise the one repair after a lost snapshot stores the same fresh listing the snapshot's way (store_states_newest,
            # on the state worker: a newer stored state is kept); any other reconcile leaves the flag as it is.
            if counts.get("removed", 0) == 0 and counts.get("unknown_time", 0) == 0:
                STATE.snapshot_pending, STATE.snapshot_error = False, None
            elif reason == "snapshot_repair" and STATE.connected:
                try:
                    snap = await _run_on_state_worker(store_states_newest, db, listing, seen)
                except Exception as exc:  # noqa: BLE001 - one attempt; the flag stays and says so
                    log.warning("HA sync: the snapshot repair did not store the listing (%s)", type(exc).__name__)
                    snap = {"failed": 1}
                if snap.get("failed", 0) == 0:
                    STATE.snapshot_pending, STATE.snapshot_error = False, None
                    STATE.last_snapshot_at = seen
                    publish({"type": "structure_changed", "reason": "resync", "changed": True, "last_registry_at": STATE.last_registry_at})
        log.info("HA state reconcile (%s) in %d ms: %d states read, %d repaired, %d older kept, %d unchanged, %d updated live during the cycle, "
                 "%d removed kept, %d without a readable time kept, %d not written",
                 reason, counts["ms"], counts["read"], counts["repaired"], counts["older"], counts["same"], counts["live"], counts["removed"],
                 counts["unknown_time"], counts["failed"])
        return self._reconcile_done(counts, reason)

    def _reconcile_done(self, result: dict[str, Any], reason: str) -> dict[str, Any]:
        if "skipped" in result:
            log.debug("HA state reconcile (%s) skipped: %s", reason, result["skipped"])
        self.last_reconcile = {**result, "reason": reason, "at": now_iso()}
        return result

    # ------------------------------------------------------------------ CR-014: the scheduler component (read-only WS calls)

    def ws_call(self, msg_type: str, timeout: float = 10.0, **kw: Any) -> dict[str, Any]:
        """Run one WebSocket command on the live session from a request thread (the refresh_now pattern) and return HA's
        reply (`{"success": bool, "result" | "error": ...}`). 503 `ha_unavailable` while HA is not connected; an answer
        that does not come within `timeout` is 503 `scheduler_unavailable` (the call is cancelled, never retried)."""
        loop, call = self._session_loop, self._session_call
        if not STATE.connected or loop is None or call is None:
            raise ApiError(503, "ha_unavailable", "תשתית המערכת אינה זמינה כרגע.", retryable=True)
        fut = asyncio.run_coroutine_threadsafe(call(msg_type, **kw), loop)
        try:
            return fut.result(timeout=timeout)
        except concurrent.futures.TimeoutError:
            fut.cancel()
            raise ApiError(503, "scheduler_unavailable", "התזמונים אינם זמינים כרגע.", retryable=True) from None
        except (concurrent.futures.CancelledError, asyncio.CancelledError):
            raise ApiError(503, "ha_unavailable", "החיבור לתשתית המערכת נותק.", retryable=True) from None

    async def _schedules_start(self, call, reason: str) -> None:
        """When the feature is on: subscribe to `scheduler_updated` (a refusal is logged - the state and periodic layers
        remain) and do the full pull."""
        from . import schedules as schedules_svc

        if self.db is None or not schedules_svc.MIRROR.feature_on(self.db):
            return
        try:
            reply = await call("scheduler_updated")
            if isinstance(reply, dict) and reply.get("success"):
                self._sched_sub_id = reply.get("id")
            else:
                log.info("the scheduler component did not accept the scheduler_updated subscription (%s)", ((reply or {}).get("error") or {}).get("code"))
        except Exception as exc:  # noqa: BLE001
            log.warning("scheduler_updated subscription failed: %s", type(exc).__name__)
        await self._schedules_pull(reason)

    async def _schedules_pull(self, reason: str) -> None:
        from . import schedules as schedules_svc

        if self.db is None or not schedules_svc.MIRROR.feature_on(self.db):
            return
        try:
            await asyncio.get_event_loop().run_in_executor(None, schedules_svc.MIRROR.pull, None, reason)
        except Exception as exc:  # noqa: BLE001 - a failed pull keeps the cache (services/schedules.py records why)
            log.warning("schedules pull (%s) failed: %s", reason, type(exc).__name__)

    def schedules_switched_on(self) -> None:
        """The feature was just switched on in the settings: subscribe and pull on the live session (thread-safe)."""
        loop, call = self._session_loop, self._session_call
        if loop is None or call is None or not STATE.connected:
            return
        asyncio.run_coroutine_threadsafe(self._schedules_start(call, "enabled"), loop)

    # ------------------------------------------------------------------ DOORWIN2-295: the event that starts an event-triggered door window

    async def _subscribe_door_window_events(self, call) -> None:
        """One allow-listed event type, subscribed at every connect (a refusal is logged; the feature needs it only when an event rule exists). SCHEDULE-AREA-TARGET-2850: and the one of a schedule on a place."""
        for et in (*DOOR_WINDOW_EVENTS, *SCHEDULE_TARGET_EVENTS):
            try:
                reply = await call("subscribe_events", event_type=et)
                if not (isinstance(reply, dict) and reply.get("success")):
                    log.info("HA did not accept the %s subscription", et)
            except Exception as exc:  # noqa: BLE001
                log.warning("%s subscription failed: %s", et, type(exc).__name__)

    # ------------------------------------------------------------------ CR-017: automations, scripts, scenes (reads + events only)

    async def _automations_start(self, call, reason: str) -> None:
        """When the feature is on: subscribe to the reload / run events (a refusal is logged - the state and periodic layers remain) and do the full pull."""
        from . import automations as automations_svc

        if self.db is None or not automations_svc.MIRROR.feature_on(self.db):
            return
        for et in AUTOMATION_EVENTS:
            try:
                reply = await call("subscribe_events", event_type=et)
                if not (isinstance(reply, dict) and reply.get("success")):
                    log.info("HA did not accept the %s subscription", et)
            except Exception as exc:  # noqa: BLE001
                log.warning("%s subscription failed: %s", et, type(exc).__name__)
        await self._automations_pull(reason)

    async def _automations_pull(self, reason: str) -> None:
        from . import automations as automations_svc

        if self.db is None or not automations_svc.MIRROR.feature_on(self.db):
            return
        try:
            await asyncio.get_event_loop().run_in_executor(None, automations_svc.MIRROR.pull, None, reason)
        except Exception as exc:  # noqa: BLE001 - a failed pull keeps the cache (services/automations.py records why)
            log.warning("automations pull (%s) failed: %s", reason, type(exc).__name__)

    def automations_switched_on(self) -> None:
        """The feature was just switched on in the settings: subscribe and pull on the live session (thread-safe)."""
        loop, call = self._session_loop, self._session_call
        if loop is None or call is None or not STATE.connected:
            return
        asyncio.run_coroutine_threadsafe(self._automations_start(call, "enabled"), loop)

    # ------------------------------------------------------------------ CR-038 S5b: ha-whatsapp reply events (events only, no call)

    async def _tickets_inbound(self, call, want: bool | None) -> None:
        """Subscribe TICKET_EVENTS when the tickets module wants them (module on, WhatsApp switch on, a ticket use mapped -
        `want` None = read it now), unsubscribe when it no longer does. A refusal is logged; replies then wait for the next session."""
        if self.db is None:
            return
        if want is None:
            try:
                want = await asyncio.get_event_loop().run_in_executor(None, inbound_wanted, self.db)
            except Exception as exc:  # noqa: BLE001
                log.warning("ticket reply subscription check failed: %s", type(exc).__name__)
                return
        if want and not self._ticket_sub_ids:
            ids: list[int] = []
            for et in TICKET_EVENTS:
                try:
                    reply = await call("subscribe_events", event_type=et)
                    if isinstance(reply, dict) and reply.get("success") and isinstance(reply.get("id"), int):
                        ids.append(reply["id"])
                    else:
                        log.info("HA did not accept the %s subscription", et)
                except Exception as exc:  # noqa: BLE001
                    log.warning("%s subscription failed: %s", et, type(exc).__name__)
            self._ticket_sub_ids = ids
        elif not want and self._ticket_sub_ids:
            ids, self._ticket_sub_ids = self._ticket_sub_ids, []
            for sid in ids:
                try:
                    await call("unsubscribe_events", subscription=sid)
                except Exception as exc:  # noqa: BLE001
                    log.warning("ticket reply unsubscribe failed: %s", type(exc).__name__)

    def tickets_inbound_switched(self, want: bool) -> None:
        """The tickets channel settings changed (thread-safe): follow them on the live session. TENANTS-PRIVACY-2690: "no longer
        wanted" by tickets is judged again with Tenant Relations (`inbound_wanted`) - the residents' opt-out word may still need it."""
        loop, call = self._session_loop, self._session_call
        if loop is None or call is None or not STATE.connected:
            return
        asyncio.run_coroutine_threadsafe(self._tickets_inbound(call, True if want else None), loop)

    def inbound_rejudge(self) -> None:
        """TENANTS-PRIVACY-2690: Tenant Relations was switched on or off (its janitor tick): judge the subscription again."""
        loop, call = self._session_loop, self._session_call
        if loop is None or call is None or not STATE.connected:
            return
        asyncio.run_coroutine_threadsafe(self._tickets_inbound(call, None), loop)

    def refresh_now(self) -> dict[str, Any]:
        """Force a registry refresh from a request thread (the "רענן מ-Home Assistant" button): runs on the live
        session's loop, waits for it, and says whether anything changed. 503 while HA is not connected."""
        loop, call = self._session_loop, self._session_call
        if not STATE.connected or loop is None or call is None:
            raise ApiError(503, "ha_unavailable", "אין כרגע חיבור לתשתית המערכת; המבנה יתעדכן מעצמו כשהחיבור יחזור.", retryable=True)
        done = self._last_done
        if done is not None and time.monotonic() - done[0] < MANUAL_COALESCE_S:
            # a refresh finished a moment ago (another user's button, a registry event): its answer is this one's
            return {"changed": done[1], "last_registry_at": STATE.last_registry_at, "coalesced": True}
        fut = asyncio.run_coroutine_threadsafe(self._refresh_and_notify(call, "manual"), loop)
        try:
            changed = fut.result(timeout=MANUAL_REFRESH_TIMEOUT_S)
        except concurrent.futures.TimeoutError:
            # NOT cancelled: the refresh keeps the lock until its mirror write is done, so no other refresh can write
            # beside it (a cancelled one released the lock while its executor write went on)
            raise ApiError(504, "ha_timeout", "תשתית המערכת לא ענתה בזמן; הרענון ממשיך ברקע - נסו שוב בעוד רגע.", retryable=True) from None
        except concurrent.futures.CancelledError:
            # the HA socket dropped mid-refresh (the session cancels its pending calls): nothing was written
            raise ApiError(503, "ha_unavailable", "החיבור לתשתית המערכת נותק במהלך הרענון; המבנה יתעדכן מעצמו כשהחיבור יחזור.", retryable=True) from None
        if changed is None:
            raise ApiError(502, "ha_registry_incomplete", "תשתית המערכת לא החזירה את הרישום המלא; המבנה הקודם נשמר. נסו שוב בעוד רגע.", retryable=True,
                           details={"failed": STATE.last_registry_error})
        return {"changed": changed, "last_registry_at": STATE.last_registry_at}

    async def _refresh_registry(self, call) -> bool | None:
        """Fetch the four registries and rewrite the mirror. Returns whether the mirror changed, or None when the entity
        or device listing failed - then NOTHING is written: an empty device list would move every entity whose area
        comes from its device to "ללא שיוך", an empty entity list would tombstone entities and mark every switch protection
        as gone (CR-019)."""
        assert self.db
        ents = _listing(await call("config/entity_registry/list"))
        devs = _listing(await call("config/device_registry/list"))
        if ents is None or devs is None:
            STATE.last_registry_error = "entity_registry" if ents is None else "device_registry"
            log.warning("%s listing failed; keeping the previous mirror", STATE.last_registry_error)
            return None
        areas_listing = _listing(await call("config/area_registry/list"))
        try:
            floors_listing = _listing(await call("config/floor_registry/list"))
        except Exception as exc:  # noqa: BLE001 - an HA without floors (old core) or a dropped call: keep what we have
            log.warning("floor registry unavailable: %s", type(exc).__name__)
            floors_listing = None
        try:
            labels_listing = _listing(await call("config/label_registry/list"))  # HA-LABELS-SYNC-2351
        except Exception as exc:  # noqa: BLE001 - an HA without labels (old core) or a dropped call: keep what we have
            log.warning("label registry unavailable: %s", type(exc).__name__)
            labels_listing = None
        if labels_listing is None:
            log.warning("label registry listing failed; keeping the previous label mirror")
        if areas_listing is None:
            log.warning("area registry listing failed; keeping the previous area mirror")
        if floors_listing is None:
            log.warning("floor registry listing failed; keeping the previous floor mirror")
        db = self.db
        loop = asyncio.get_event_loop()
        result: dict[str, Any] = {}

        def _apply() -> None:
            with self.mirror_lock:
                _apply_locked()

        def _apply_locked() -> None:
            with db.connection(mode="read") as conn:
                if not ents and conn.execute("SELECT 1 FROM ha_entities WHERE registry_id IS NOT NULL AND removed_at IS NULL LIMIT 1").fetchone():
                    # an empty entity registry while the mirror knows registry entities is a bad answer, not a wipe
                    result["incomplete"] = True
                    return
                before = mirror_fingerprint(conn)
                reach_before = _reach_snapshot(conn)  # MULTI-BUILDING-NEXT-2500: building reach that moves with an area change
                # a listing that failed resolves names from the mirror it keeps, not from nothing (an entity's area
                # name and floor would otherwise be blanked until the next refresh)
                areas = areas_listing if areas_listing is not None else [dict(r) for r in conn.execute("SELECT area_id, name, floor_id, icon FROM ha_areas")]
                areas = place_names.shown(conn, "area", areas)  # RENAME-PLACES-2860
                floors = floors_listing if floors_listing is not None else [dict(r) for r in conn.execute("SELECT floor_id, name, level, icon FROM ha_floors")]
                floors = place_names.shown(conn, "floor", floors)
            maps = ha_client.registry_maps(ents, devs, areas, floors)
            items = [(k, v) for k, v in maps.items() if k.split(".", 1)[0] not in STATE_DOMAINS_SKIP]
            for chunk in _chunks(items):
                def _write(chunk=chunk) -> None:
                    with db.connection(durable=False) as conn:
                        apply_registry(conn, dict(chunk))
                _busy_retry(_write)

            def _structure() -> None:
                with db.connection(durable=False) as conn:
                    apply_structure(conn, areas_listing, floors_listing, labels_listing)
            _busy_retry(_structure)

            def _tombstone() -> None:
                with db.connection(durable=False) as conn:
                    # an entity that had a registry entry and no longer has one is gone, however recent its last state
                    # (HA deleted it, or renamed its id); one HA never registered stays while it keeps reporting states
                    present = set(maps) | {r["entity_id"] for r in conn.execute("SELECT entity_id FROM ha_entities WHERE state_seen_at >= ? AND registry_id IS NULL", (STATE.last_snapshot_at or "",)).fetchall()}
                    if STATE.last_snapshot_at:
                        tombstone_missing(conn, present)
                    STATE.entities = count_entities(conn)
            _busy_retry(_tombstone)

            def _protection() -> None:
                from . import switch_protection  # CR-019: rename follow, gone / purge, classify every switch seen for the first time

                with db.connection(label="switch_protection.reconcile") as conn:  # durable: safety state and its audit rows
                    switch_protection.reconcile(conn, set(maps), devices=devs)
            try:
                _busy_retry(_protection)
            except Exception:  # noqa: BLE001 - never costs the refresh; an unjudged switch stays out of group actions (fail-safe)
                log.exception("switch protection reconcile failed")

            def _media() -> None:
                from . import media_store  # CR-015: the device mirror and the media device model follow every registry refresh

                with db.connection(durable=False) as conn:
                    media_store.apply_devices(conn, devs)
                    result["media_changed"] = media_store.rebuild(conn)
            try:
                _busy_retry(_media)
            except Exception:  # noqa: BLE001 - a media-model failure never costs the registry refresh itself
                log.exception("media device model rebuild failed")
            if result.get("media_changed"):
                publish({"type": "media_devices_changed", "reason": "registry"})
            with db.connection(mode="read") as conn:
                result["changed"] = mirror_fingerprint(conn) != before
            if reach_before is not None and result["changed"]:
                def _reach() -> None:
                    from . import building_scope

                    with db.connection(label="building_scope.registry_moved") as conn:  # durable: the audit row
                        building_scope.registry_moved(conn, reach_before)
                try:
                    _busy_retry(_reach)
                except Exception:  # noqa: BLE001 - never costs the refresh; the 60 s sweep re-scopes the sockets as before
                    log.exception("building reach signal after the registry refresh failed")

        write = loop.run_in_executor(None, _apply)
        try:
            await asyncio.shield(write)
        except asyncio.CancelledError:
            # cancelled (the session ended) while the executor still writes: hold the refresh lock until the write is
            # done - releasing it now would let the next refresh write beside this one
            while not write.done():
                try:
                    await asyncio.wait({write})
                except asyncio.CancelledError:
                    continue
            raise
        if result.get("incomplete"):
            STATE.last_registry_error = "entity_registry"
            log.warning("entity registry listing came back empty; keeping the previous mirror")
            return None
        STATE.last_registry_at = now_iso()
        STATE.last_registry_error = None
        return bool(result.get("changed"))


SYNC = HaSync()


def feed_view() -> dict[str, Any]:
    """FIX-CORE-DATA-2570: the state feed's counters for the HA sync health (additive; since start): frames the full state queue
    refused and the full re-reads that made up for them (CORE-10), frames a full /ha/ws subscriber queue lost (CORE-06), the state
    worker's numbers, and the last periodic state reconcile (its count per outcome; None until one ran)."""
    w = STATE_WORKER
    last = SYNC.last_reconcile
    return {"snapshot_pending": STATE.snapshot_pending, "snapshot_error": STATE.snapshot_error,
            "state_overflows": STATE.state_overflows, "state_resyncs": STATE.state_resyncs, "dropped_frames": STATE.dropped_frames,
            "worker": {"depth": w.depth(), "max_depth": w.max_depth, "refused": w.refused, "done": w.done, "failed": w.failed,
                       "max_wait_ms": int(w.max_wait_s * 1000)},
            "last_reconcile": dict(last) if isinstance(last, dict) else None}
