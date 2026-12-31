"""Bulk actions of the devices area (CR-007 slice 3): "turn off the lights / close the covers / turn off the climate /
turn off the screens / turn everything off" for the building, one HA floor or one HA area.

Many physical devices change from one click, so this module is deliberately narrow:

- **The entity set is resolved here, on the server**, from the same projection the tree uses (services/devices.py
  `load_entities` + `load_structure`: no disabled, hidden, removed or config / diagnostic entity), narrowed to the
  entities the caller holds `devices.control_bulk` for (the entity's own placement, as every devices permission), and
  then to the domains of the requested kind - see KINDS. Only the everyday domains ever appear
  (ha_scope.DEVICES_CONTROL_DOMAINS); NEVER a lock, an alarm panel, a siren, a script, a scene or a button, never a
  door / garage / gate cover, never a cover or switch placed on the map's door layer, never an alarm zone's bypass
  control. CR-019 (supersedes the opt-in of CR-007 section 7.10): a SWITCH enters unless it is PROTECTED
  (device_bulk_protected: ONLY an administrator's explicit protection, system.configure - owner decision 2026-10-02: every
  other switch, new or not yet judged, is included; the conservative classifier of services/switch_protection.py can only
  SUGGEST protection, a suggestion is not enforced until the administrator approves it). A Plan Studio lighting circuit has no effect either way. Every
  excluded switch is listed as "not included" with the reason. input_booleans (HA flags, not devices) never enter.
  The import-time check below fails the add-on's start if KINDS ever names anything else.
- An entity already in the target state (HA's last report) or unavailable is not sent: an "off" to a light that is
  already off could never be confirmed, and would only turn an honest result into noise. Both are counted.
- **Each entity is one ordinary ha_actions record** (via 'bulk', linked by bulk_id) - the same allow-list entry,
  argument validation, signed bridge call, per-user HA context and confirmation rules as a single action
  (services/ha_actions.py). Nothing goes through the WisKey feed.
- **Bounded**: at most BULK_MAX_IN_FLIGHT bridge calls in flight across ALL running bulks (a 200-light floor never
  storms Home Assistant, and single-entity actions, which never take these slots, are never starved); one bulk per
  scope at a time, and never two running bulks that share an entity (409 `bulk_in_progress`).
- **Honest outcome** per entity: queued (not sent yet), accepted (HA took the call, effect not reported yet),
  confirmed (HA reported the state), not_confirmed (the window passed and HA reports another state), refused (HA / the
  bridge said no, or it was never sent - the request expired, or the add-on restarted before its call), unknown (the call
  may have reached HA but its answer was lost - including a call in flight when the add-on restarted - or the entity
  reports nothing usable). A record is marked `sending` (committed) before its bridge call, so a restart can tell the
  two apart. "Done" only when nothing is queued, sending or accepted any more; unfinished bulks are settled at start-up.
"""
from __future__ import annotations

import datetime as dt
import hashlib
import json
import logging
import queue
import threading
import time
import uuid
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from types import SimpleNamespace
from typing import Any, NamedTuple

from ..audit import audit
from ..config import Settings
from ..db import Database, now_iso, retry_locked
from ..errors import ApiError
from ..rbac import Principal
from . import devices as dsvc
from . import building_scope, device_activity, ha_actions, ha_bridge, ha_client, ha_scope, service_identity
from .timeutil import iso_utc
from ..error_text import tpl

log = logging.getLogger(__name__)

PERMISSION = "devices.control_bulk"
AUDIT_ACTION = "devices.bulk"
MEDIA_AUDIT_ACTION = "media.bulk"  # CR-015: the screens page's floor / area "כבה מסכים" (origin 'media')
MEDIA_KINDS = frozenset({"screens_off", "all_off", "screens_on"})  # the kinds that reach media_player entities: through the media resolver only
# CR-016: the group operations of the players page run on this same engine (origin 'media', the media resolver of services/media_groups.py and
# `resolve_players_pause` below); `players_pause` is the floor / area "עצור מוזיקה"
GROUP_KINDS = frozenset({"group_join", "group_leave", "group_volume"})
PLAYER_KINDS = GROUP_KINDS | {"players_pause"}
GROUP_AUDIT_ACTION = "media.group"
SCOPES = ("building", "floor", "area")
BUILDING_ID = "*"
BULK_MAX_IN_FLIGHT = 8  # bridge calls in flight across every running bulk
SEND_WITHIN_S = 30.0  # nothing of a bulk is sent later than this after the request arrived (or after its expiry)
EXPIRY_MAX_S = 60.0  # an expires_at further ahead than this is refused (it would make the expiry meaningless)
POLL_S = 1.0  # the worker re-reads the confirmations this often while it waits
FLUSH_EVERY = 8  # per-entity answers are written in batches of this many (or every FLUSH_S)
FLUSH_S = 0.3

KIND_LABELS = {
    "lights_off": "כיבוי תאורה",
    "covers_close": "סגירת תריסים",
    "covers_open": "פתיחת תריסים",
    "covers_stop": "עצירת תריסים",
    "covers_position": "מיקום תריסים",
    "climate_off": "כיבוי מיזוג",
    "heating_off": "כיבוי חימום",
    "screens_off": "כיבוי מסכים",
    "all_off": "כיבוי הכל",
    # owner 2026-09-29 (the tiles' panel master control): turn a kind's shown devices on / off together
    "switches_off": "כיבוי מתגים",
    "switches_on": "הדלקת מתגים",
    "lights_on": "הדלקת תאורה",
    "screens_on": "הדלקת מסכים",
    # CR-016 (players, speakers, groups)
    "group_join": "צירוף רמקולים לקבוצה",
    "group_leave": "הוצאת רמקולים מקבוצה",
    "group_volume": "עוצמה לקבוצה",
    "players_pause": "עצירת מוזיקה",
    # SCHEDULE-AREA-TARGET-2850: a schedule on a place - every kind it names, in one run
    "schedule_off": "כיבוי לפי תזמון",
    "schedule_on": "הדלקה לפי תזמון",
}
SCOPE_LABELS = {"building": "המבנה", "floor": "קומה", "area": "אזור"}

_LIGHTS = (("light", "light.turn_off"),)
_SWITCHES = (("switch", "switch.turn_off"),)  # every switch SwitchPolicy includes (not protected, judged, not hard-excluded); never input_boolean
_COVERS_CLOSE = (("cover", "cover.close_cover"),)
# CR-007 slice 4: the area's "כל התריסים" group control - open all / stop all / close all / position all, the same
# resolve/record/run path as every other bulk kind (never a fan-out path of its own); the same exclusions apply
# (never a door/garage/gate cover, never the map's door layer).
_COVERS_OPEN = (("cover", "cover.open_cover"),)
_COVERS_STOP = (("cover", "cover.stop_cover"),)
_COVERS_POSITION = (("cover", "cover.set_cover_position"),)
_CLIMATE = (("climate", "climate.turn_off"), ("fan", "fan.turn_off"))  # fans live on the climate card (מיזוג ואקלים)
# owner 2026-09-30: heating (a climate entity that cannot cool - services/devices.py climate_kind_auto, or an administrator's
# override) is its own group with its own off action; "כיבוי מיזוג" never reaches it, "כיבוי הכל" does (it is everything).
_HEATING = (("climate", "climate.turn_off"),)
_SCREENS = (("media_player", "media_player.turn_off"),)
# owner 2026-09-29: the tiles' panel master control. Switches only through the same SwitchPolicy (CR-019: a protected or
# not yet judged switch never; never input_boolean, never the door layer) - turning ON is guarded exactly like off.
_SWITCHES_ON = (("switch", "switch.turn_on"),)
_LIGHTS_ON = (("light", "light.turn_on"),)
_SCREENS_ON = (("media_player", "media_player.turn_on"),)
# kind -> (domain, allow-listed action) in the order they are sent
# SWITCH-AS-LIGHT (owner 2026-10-31): a switch an administrator typed as a light (services/devices.is_light) is lighting - "כבה תאורה" /
# "הדלק תאורה" reach it with its own domain's service, through the same SwitchPolicy as every switch (protected / door layer / alarm
# managed stay out, named in the preview); switches_off / switches_on leave it out (neither sent nor described). Never an input_boolean.
_LIGHT_SWITCHES_OFF = (("switch", "switch.turn_off"),)
_LIGHT_SWITCHES_ON = (("switch", "switch.turn_on"),)
LIGHT_KINDS = frozenset({"lights_off", "lights_on"})
SWITCH_KINDS = frozenset({"switches_off", "switches_on"})
KINDS: dict[str, tuple[tuple[str, str], ...]] = {
    "lights_off": _LIGHTS + _LIGHT_SWITCHES_OFF,
    "covers_close": _COVERS_CLOSE,
    "covers_open": _COVERS_OPEN,
    "covers_stop": _COVERS_STOP,
    "covers_position": _COVERS_POSITION,
    "climate_off": _CLIMATE,
    "heating_off": _HEATING,
    "screens_off": _SCREENS,
    "all_off": _LIGHTS + _SWITCHES + _COVERS_CLOSE + _CLIMATE + _SCREENS,
    "switches_off": _SWITCHES,
    "switches_on": _SWITCHES_ON,
    "lights_on": _LIGHTS_ON + _LIGHT_SWITCHES_ON,
    "screens_on": _SCREENS_ON,
}


# every domain some group action reaches; what is not here is operated one at a time (scenes, scripts, helpers, numbers, selects ...)
GROUP_DOMAINS = frozenset(domain for parts in KINDS.values() for domain, _action in parts)
SWITCHES_CHOICES = ("typed", "all")


def _kind_reaches(kind: str, e: dict[str, Any], switches: str = "typed") -> bool:
    """SWITCH-AS-LIGHT: the lights kinds reach a switch only when it is typed as a light, the switches kinds only when it is not.
    SWITCH-LIGHT-DIMMER-2331: `switches="all"` (the synoptic's floor lights popup under "מפסקים בעמודת התאורה = כל המפסקים") lets the
    lights kinds reach every switch.* entity - still through the same SwitchPolicy (protected / door layer / alarm managed stay out)."""
    if e["domain"] != "switch":
        return True
    if kind in LIGHT_KINDS:
        return switches == "all" or dsvc.is_light(e)
    if kind in SWITCH_KINDS:
        return not dsvc.is_light(e)
    return True
# the kinds that reach only one of the two climate groups (air conditioning / heating); every other kind that names climate takes both
CLIMATE_SPLIT_KINDS = frozenset({"climate_off", "heating_off"})
# kinds that turn something ON: an entity is sent when it is off (the reverse of _needs' "off" rule)
ON_KINDS = frozenset({"switches_on", "lights_on", "screens_on", "schedule_on"})
# SEC246 L2 (owner 2026-10-11): the kinds that leave out a switch the administrator typed as a valve / water heater (and did not include)
SENSITIVE_ON_KINDS = frozenset({"switches_on"})
# kinds whose targets carry a request argument (validated the same way as the single-entity action, ha_bridge.ACTIONS)
KINDS_WITH_POSITION = frozenset({"covers_position"})
# CR-007 slice 4 review (MEDIUM 4): the area's own "כל התריסים" group control - open all / stop all / position all -
# is the area's control, not the building's or a floor's (the spec never describes building-wide opening); unlike
# covers_close (a slice-3 kind, approved at every scope as part of the classic five-kind menu), these three are new
# in slice 4 and exist only for that one control, so they are refused outside scope "area".
# Owner decision 2026-09-29 (the tiles' panel: "open all / close all" for the covers of the building, a floor or an
# area): covers_open is no longer area-only; stop and position stay the area's own group control.
AREA_ONLY_KINDS = frozenset({"covers_stop", "covers_position"})
ONLY_MAX = 500  # `only`: the entity ids a request may be narrowed to (the panel's filter / search)
# never part of a bulk action, whatever the kind; the ones present in the scope are named in the preview
NEVER_BULK_DOMAINS = frozenset({"lock", "alarm_control_panel", "siren", "script", "scene", "button"})
# review MEDIUM 9: one definition of each, in services/devices.py (also used server-side under devices.control,
# services/ha_scope.py) - not a second copy here.
DOOR_COVER_CLASSES = dsvc.DOOR_COVER_CLASSES  # a cover that is a passage, not a shutter
DOOR_LAYER = dsvc.DOOR_LAYER  # a cover or switch placed on this map layer is a door / gate: never in a bulk action

DOMAIN_LABELS = {
    "light": "תאורה",
    "switch": "מתגים",
    "input_boolean": "מתגים (דגלים)",
    "cover": "תריסים",
    "climate": "מיזוג",
    "fan": "מאווררים",
    "media_player": "מסכים ונגנים",
    "lock": "מנעולים",
    "alarm_control_panel": "אזעקה",
    "siren": "צופרים",
    "script": "סקריפטים",
    "scene": "סצנות",
    "button": "כפתורים",
    "camera": "מצלמות",
}


def _check_kinds() -> None:
    """The safety invariant, checked when the module loads (not an assert: it must hold under -O too)."""
    for kind, parts in KINDS.items():
        for domain, action_id in parts:
            spec = ha_bridge.ACTIONS.get(action_id)
            if (
                not spec
                or spec["domain"] != domain
                or spec.get("grant")
                or spec["risk"] == "sensitive"
                or domain not in ha_scope.DEVICES_CONTROL_DOMAINS
                or domain in NEVER_BULK_DOMAINS
            ):
                raise RuntimeError(f"device_bulk: {kind} names {action_id}, which a bulk action may never send")


_check_kinds()


# ---------------------------------------------------------------- the target set

UNAVAILABLE_STATES = {"unavailable", "unknown", None, ""}


def _needs(kind: str, domain: str, state: str | None) -> bool:
    """Whether the kind's action would change this entity (HA's last report): an entity already off / closed /
    open - or, for covers_stop, not moving at all - is not sent (`covers_position` is decided separately in
    `resolve()`, against the requested position, not the state)."""
    if kind in ON_KINDS:
        if domain == "media_player":
            return state in ("off", "standby")
        return state == "off"
    if domain in ("light", "switch", "input_boolean", "fan"):
        return state == "on"
    if domain == "cover":
        if kind == "covers_open":
            return state in ("closed", "closing")
        if kind == "covers_stop":
            return state in ("opening", "closing")
        return state in ("open", "opening", "closing")  # covers_close / all_off
    if domain == "climate":
        return state not in dsvc.OFF_STATES
    if domain == "media_player":
        return state not in dsvc.MEDIA_OFF_STATES
    return False


def _door_layer_entities(conn: Any) -> set[str]:
    return {
        r["resource_id"]
        for r in conn.execute("SELECT DISTINCT resource_id FROM map_anchors WHERE resource_type = 'ha_entity' AND layer_id = ? AND effective_to IS NULL", (DOOR_LAYER,)).fetchall()
    }


class SwitchPolicy:
    """Which covers / switches a bulk action may reach: the map's door layer, the alarm-managed controls and (CR-019) the
    switch protection - the switches an administrator protected (a classifier suggestion that nobody approved is not
    one of them) - read once per request."""

    def __init__(self, conn: Any, managed: set[str] | None = None) -> None:
        """`managed`: the request's alarm_svc.managed_controls(conn), when the caller already read it (PERF-HOME-DEVICES-2342:
        the area / items routes need it three times) - the same set, read once."""
        self._conn = conn
        self._reached: set[str] | None = None
        self.door_layer = _door_layer_entities(conn)
        # a protection row always applies, also while its entity is away from HA (gone_at): keeping it is the safe side.
        # Only an administrator's protection counts: a manual row, or an automatic suggestion the administrator approved.
        self.protected = {r[0] for r in conn.execute("SELECT entity_id FROM device_bulk_protected WHERE source = 'manual' OR reviewed = 1").fetchall()}
        from . import alarm as alarm_svc

        self.alarm_managed = alarm_svc.managed_controls(conn) if managed is None else managed  # CR-010 review B1: a zone's bypass control, never in bulk
        from . import device_types

        # SEC246 L2 (owner 2026-10-11): fixed valves / water heaters an administrator has not included - out of `switches_on` only
        self.sensitive_on = device_types.bulk_on_excluded(conn)
        from . import door_path

        # SEC-WXD M3: where a WisKey door exists, a template / universal entity's action may open it - never in bulk
        self.door_possible = door_path.possible_door_entities(conn)

    def switch_reason(self, entity_id: str) -> tuple[bool, str]:
        """(included, reason) for a switch, first hit wins (CR-019 section 4.1; the scheduler / media-managed switches never
        get here - bulk_scope.permitted): alarm_managed (never - it bypasses an alarm zone), doors_layer (never),
        switch_protected (an administrator protected it), else allowed - including a new switch nobody has looked at."""
        if entity_id in self.alarm_managed:
            return False, "alarm_managed"
        if entity_id in self.door_layer:
            return False, "doors_layer"
        if entity_id in self.protected:
            return False, "switch_protected"
        return True, "allowed"

    def switch_row(self, entity_id: str) -> tuple[bool, str]:
        """(bulk_protected, bulk_reason) of a switch row in the area / items replies (API section 7.2): the mark itself, and
        allowed | protected | doors_layer | alarm_managed."""
        _ok, reason = self.switch_reason(entity_id)
        return entity_id in self.protected, ROW_REASONS.get(reason, reason)

    def excluded_reason(self, e: dict[str, Any]) -> str | None:
        # CR-010: an alarm zone's bypass control (computed once per request), or a row that says so itself
        if e["entity_id"] in self.alarm_managed or e.get("alarm_managed"):
            return "alarm_managed"
        if e["entity_id"] in self.door_possible:
            return "door_possible"
        if e["domain"] in ("cover", "switch") and e["entity_id"] in self.door_layer:
            return "doors_layer"
        if e["domain"] == "cover" and (e.get("device_class") or "") in DOOR_COVER_CLASSES:
            return "door_cover"
        if e["domain"] == "switch":
            ok, reason = self.switch_reason(e["entity_id"])
            return None if ok else reason
        return None

    def reached(self) -> set[str]:
        """What a group action starts from, before the caller's scope and the reasons above: the entities of the devices area without the scheduler's
        switches, without what an approved media device is operated by, and of the players only the screens a screens kind switches. Read once, when asked."""
        if self._reached is None:
            ids = {r[0] for r in self._conn.execute("SELECT entity_id FROM ha_entities WHERE " + dsvc.LISTED_SQL).fetchall()} - _media_managed(self._conn)
            screens = {e for e, verdict in _media_verdicts(self._conn, "screens_off").items() if verdict not in ("skip", "unclassified", "unapproved", "no_power")}
            self._reached = {e for e in ids if not e.startswith("media_player.") or e in screens}
        return self._reached

    def one_by_one(self, e: dict[str, Any]) -> bool:
        """PICK-WHOLE-ROOM-2850: a press on a whole room or floor leaves it out: what no group action reaches, and what one leaves out, on or off."""
        return e["domain"] not in GROUP_DOMAINS or e["entity_id"] not in self.reached() or self.excluded_reason(e) is not None or e["entity_id"] in self.sensitive_on


EXCLUDED_LABELS = {
    "alarm_managed": "נשלט ממסך האזעקה - מתג עקיפה של חיישן אזעקה לעולם לא בפעולה מרוכזת",
    "door_cover": "דלת / שער / חניה - תנועה של מעבר אינה נכללת בפעולה מרוכזת",
    "doors_layer": "הוצב במפה בשכבת הדלתות - לעולם לא בפעולה מרוכזת",
    "door_possible": "התקן וירטואלי שעשוי לפתוח דלת אינטרקום - לא בפעולה מרוכזת",
    # CR-019 section 7.4 (the same words for the "on" kinds)
    "switch_protected": "מתג מוגן - לא נכלל בפעולה קבוצתית",
    # SEC246 L2: an ON kind only (switches_on)
    "sensitive_type": "ברז או דוד מים - לא נכלל בהדלקה קבוצתית (אפשר לכלול אותו בהגדרות › סוגי התקנים)",
    "no_position": "התריס אינו מדווח מיקום ואינו תומך בקביעת מיקום",
    # CR-015 (decision 8a): what the devices area's screens kinds leave out of a player list
    "not_a_screen": "לא מוגדר כמסך",
    "screen_not_approved": "מסך שטרם אושר בהגדרות המולטימדיה",
    "no_power": "אין למסך בקרת הפעלה",
}
# re-review: the same reasons in words that fit a kind that turns something ON (the "off" wording would be false); CR-019's
# switch reason reads the same for both
EXCLUDED_LABELS_ON = {
    **EXCLUDED_LABELS,
}
# CR-019 section 7.2: a switch row's `bulk_reason` (area / items replies) in the row vocabulary
ROW_REASONS = {"switch_protected": "protected"}


def excluded_label(reason: str, kind: str) -> str:
    return (EXCLUDED_LABELS_ON if kind in ON_KINDS else EXCLUDED_LABELS)[reason]
COVER_SUPPORT_SET_POSITION = 4  # HA cover.CoverEntityFeature.SET_POSITION


def _held_scope(conn: Any, principal: Principal) -> tuple[bool, Any]:
    """(installation-wide, in_scope) for devices.control_bulk - the scope half of bulk_scope, without the per-entity
    exclusions `permitted` needs (scope_flags asks only where the caller may act: PERF-HOME-DEVICES-2342)."""
    wide, floors = ha_scope.visible_floors(conn, principal, PERMISSION)
    placed = ha_scope.placements(conn) if floors and not wide else {}

    def in_scope(entity_id: str) -> bool:
        return ha_scope.entity_visible(wide, floors, placed, entity_id)

    return wide, in_scope


def _media_managed(conn: Any) -> set[str]:
    """CR-016 review M4: the switches, numbers, selects and buttons of an approved screen / speaker / player / receiver are operated from "מולטימדיה" only - the
    media_player endpoints themselves stay with the screens kinds' own resolver (`_media_verdicts`)."""
    from . import media_store as _ms

    return {e for e in _ms.managed_entities(conn) if not e.startswith("media_player.")}


def reachable(conn: Any, managed: set[str] | None = None) -> Any:
    """`reachable(entity_id)`: the entity's domain is one a bulk action may ever reach and nothing else owns it, whoever asks. Not the caller's scope."""
    from . import alarm as alarm_svc

    if managed is None:
        managed = alarm_svc.managed_controls(conn)  # CR-010 review B1
    media_managed = _media_managed(conn)
    # CR-014: the Scheduler component's switches are not devices - never reached by a bulk action, whatever a request names
    schedulers = {r[0] for r in conn.execute("SELECT entity_id FROM ha_entities WHERE " + dsvc.IS_SCHEDULER_SQL).fetchall()}

    def ok(entity_id: str) -> bool:
        # domain only here (not ha_scope.devices_control_reaches's door-class/door-layer refusal, added for the
        # single-entity route in the slice-4 review): a bulk request's own SwitchPolicy.excluded_reason already
        # excludes those, honestly, with a reason the dialog states - a second, silent exclusion here would hide them
        # from "excluded" instead.
        # CR-010 review B1: what the alarm section owns (a zone's bypass switch) is never reached from here either
        if entity_id in schedulers or dsvc.is_scheduler_entity(entity_id, None):
            return False
        return entity_id.split(".", 1)[0] in ha_scope.DEVICES_CONTROL_DOMAINS and entity_id not in managed and entity_id not in media_managed

    return ok


def bulk_scope(conn: Any, principal: Principal, managed: set[str] | None = None) -> tuple[bool, Any, Any]:
    """(installation-wide, in_scope, permitted) for devices.control_bulk: `in_scope(entity_id)` - the entity lies
    within the caller's grant (installation-wide, or placed on one of their floors); `permitted(entity_id)` - it
    does AND its domain is one a bulk action may ever reach. `managed`: the request's alarm-managed set when already read."""
    wide, in_scope = _held_scope(conn, principal)
    may = reachable(conn, managed)

    def permitted(entity_id: str) -> bool:
        return may(entity_id) and in_scope(entity_id)

    return wide, in_scope, permitted


def _structure(conn: Any, entities: list[dict[str, Any]]) -> tuple[dict[str, dict[str, Any]], dict[str, dict[str, Any]], dict[str, str]]:
    """(floors by id, areas by id, area id -> the tree's floor id - NO_FLOOR for an area on no known floor)."""
    floors, areas = dsvc.load_structure(conn, entities)
    fl = {f["floor_id"]: f for f in floors}
    ar = {a["area_id"]: a for a in areas}
    area_floor = {aid: (a.get("floor_id") if a.get("floor_id") in fl else dsvc.NO_FLOOR) for aid, a in ar.items()}
    return fl, ar, area_floor


def scope_flags(conn: Any, principal: Principal, entities: list[dict[str, Any]]) -> dict[str, Any]:
    """Where the caller may start a bulk action, for the tree / area screens: {building, floors: set, areas: set,
    all}. A floor-scoped holder may act on the HA floors / areas that hold at least one entity placed on their floors;
    only an installation-wide holder may act on the building."""
    wide, in_scope = _held_scope(conn, principal)  # PERF-HOME-DEVICES-2342: `permitted` (alarm / media / scheduler sets) is not used here
    if wide:
        return {"building": True, "all": True, "floors": set(), "areas": set()}
    areas = {e["area_id"] for e in entities if e.get("area_id") and in_scope(e["entity_id"])}
    if not areas:
        return {"building": False, "all": False, "floors": set(), "areas": set()}
    _fl, _ar, area_floor = _structure(conn, entities)
    return {"building": False, "all": False, "areas": areas, "floors": {area_floor.get(a, dsvc.NO_FLOOR) for a in areas}}


def resolve(conn: Any, principal: Principal, scope: str, scope_id: str, kind: str, position: int | None = None, only: set[str] | None = None, switches: str = "typed",
            building: str | None = None) -> dict[str, Any]:
    """The exact set a bulk request would send, or an ApiError (404 unknown scope, 403 outside the caller's scope).
    The same function answers the preview (the confirmation dialog) and the request itself. `position` (CR-007 slice
    4): the one argument a bulk kind ever carries (covers_position, 0-100) - required exactly for that kind. `only`
    (owner 2026-09-29, the tiles' panel filter / search): narrows the scope to these entity ids - it can only remove
    entities from the set the rules resolve, never add one. `building` (BUILDING-SCOPE-CONTROL-2351, a multi-building site): the scope
    is cut to that building's areas as the server resolves them (services/building_scope) - an area / floor of another building, or an
    `only` id outside it, is refused (403 `outside_building`), never silently sent; absent = exactly as before."""
    if scope not in SCOPES:
        raise ApiError(422, "validation", "היקף לא מוכר.", details={"fields": ["scope"]})
    if kind not in KINDS:
        raise ApiError(422, "validation", "סוג פעולה לא מוכר.", details={"fields": ["kind"]})
    if switches not in SWITCHES_CHOICES:
        raise ApiError(422, "validation", "בחירת מפסקים לא מוכרת.", details={"fields": ["switches"]})
    if switches == "all" and kind not in LIGHT_KINDS:
        raise ApiError(422, "validation", "\"כל המפסקים\" חל רק על הדלקת תאורה וכיבוי תאורה.", details={"fields": ["switches"]})
    if kind in KINDS_WITH_POSITION and position is None:
        raise ApiError(422, "validation", "יש לציין מיקום (0–100) לפעולת מיקום תריסים.", details={"fields": ["position"]})
    if kind in AREA_ONLY_KINDS and scope != "area":
        raise ApiError(422, "validation", "פעולה זו זמינה רק ברמת האזור (השליטה בקבוצת התריסים של האזור).", details={"fields": ["scope"]})
    entities = dsvc.load_entities(conn)
    floors, areas, area_floor = _structure(conn, entities)
    if scope == "building":
        if scope_id != BUILDING_ID:
            raise ApiError(422, "validation", "פעולה על המבנה כולו מזוהה ב־\"*\".", details={"fields": ["id"]})
        in_scope, name, floor_name = entities, "המבנה", None
    elif scope == "floor":
        if scope_id != dsvc.NO_FLOOR and scope_id not in floors:
            raise ApiError(404, "not_found", "הקומה לא נמצאה.")
        ids = {aid for aid, fid in area_floor.items() if fid == scope_id}
        in_scope = [e for e in entities if e.get("area_id") in ids]
        name = dsvc.NO_FLOOR_NAME if scope_id == dsvc.NO_FLOOR else floors[scope_id]["name"]
        floor_name = None
    else:
        if scope_id not in areas:
            raise ApiError(404, "not_found", "האזור לא נמצא.")
        in_scope = [e for e in entities if e.get("area_id") == scope_id]
        name = areas[scope_id]["name"]
        fid = area_floor.get(scope_id)
        floor_name = (floors[fid]["name"] if fid in floors else dsvc.NO_FLOOR_NAME) if fid else None
    if building is not None:
        bcut = building_scope.cut(conn, building, list(areas.values()))
        if (scope == "area" and not bcut.area_in(scope_id)) or (scope == "floor" and not bcut.floor_in(scope_id, area_floor)):
            raise bcut.refuse(scope=scope, id=scope_id)
        if only is not None:
            stray = bcut.strays(e for e in in_scope if e["entity_id"] in only)
            if stray:
                raise bcut.refuse(scope=scope, id=scope_id, entity_count=len(stray))
        in_scope = bcut.keep(in_scope)
        if scope == "building":
            name = bcut.name(conn) or name
    if only is not None:
        if len(only) > ONLY_MAX:
            raise ApiError(422, "validation", tpl("ניתן לצמצם לכל היותר {only_max} התקנים.", only_max=ONLY_MAX), details={"fields": ["only"]})
        in_scope = [e for e in in_scope if e["entity_id"] in only]
    wide, held, permitted = bulk_scope(conn, principal)
    if scope == "building" and not wide:
        raise ApiError(403, "forbidden", "פעולה מרוכזת על המבנה כולו דורשת הרשאה לכל ההתקנה; ההרשאה שלך מוגבלת לקומות.", details={"permission": PERMISSION})
    if not wide and not any(held(e["entity_id"]) for e in in_scope):
        raise ApiError(403, "forbidden", "אין לך הרשאה לפעולות מרוכזות בהיקף הזה: אף התקן בו אינו מוצב בקומות שבהרשאתך.", details={"permission": PERMISSION})
    policy = SwitchPolicy(conn)
    mv = _media_verdicts(conn, kind) if kind in MEDIA_KINDS else None  # CR-015 decision 8a: a screens kind reaches approved screens only
    done = sort_entities(kind, in_scope, held, permitted, policy, mv, position, switches)
    targets, excluded, never = done.targets, done.excluded, done.never
    order = {d: i for i, (d, _a) in enumerate(KINDS[kind])}
    targets.sort(key=lambda t: (order[t["domain"]], t["area_name"] or "", t["name"], t["entity_id"]))
    by_domain: dict[str, int] = {}
    for t in targets:
        by_domain[t["domain"]] = by_domain.get(t["domain"], 0) + 1
    return {
        "scope": scope,
        "id": scope_id,
        "name": name,
        "floor_name": floor_name,
        "kind": kind,
        "kind_label": KIND_LABELS[kind],
        "count": len(targets),
        "targets": targets,
        "by_domain": by_domain,
        "domain_labels": {d: ("חימום" if (d == "climate" and kind == "heating_off") else DOMAIN_LABELS.get(d, d)) for d in set(by_domain) | set(never)},
        "skipped": {"already": len(done.already), "unavailable": len(done.unavailable), **({"not_confirmed": len(done.not_confirmed)} if done.not_confirmed else {}),
                    **({"sensitive_type": done.sensitive_type} if done.sensitive_type else {})},
        "excluded": excluded,
        "never_included": never,
        "digest": digest([t["entity_id"] for t in targets], kind, position),
        "narrowed": only is not None,
        **({"building_id": building} if building is not None else {}),
        "server_time_ms": int(time.time() * 1000),  # the client computes expires_at on the server's time line
        "position": position,  # covers_position only - echoed back so the confirmation dialog can restate it
        "note": "מנעולים, מערכת האזעקה, צופרים, סקריפטים, סצנות, כפתורים ושחרור דלתות אינם נכללים לעולם בפעולה מרוכזת.",
    }


class Sorted(NamedTuple):
    """What one kind does with a list of entities: the calls to send, what is left out with its reason, and who needs no call now."""
    targets: list[dict[str, Any]]
    excluded: list[dict[str, Any]]
    never: dict[str, int]
    already: list[str]
    unavailable: list[str]
    not_confirmed: list[str]
    sensitive_type: int


def sort_entities(kind: str, entities: list[dict[str, Any]], held: Any, permitted: Any, policy: SwitchPolicy, mv: dict[str, str] | None,
                  position: int | None = None, switches: str = "typed") -> Sorted:
    """The one place that says what a group action does with each entity. The rights are the caller's: `held(entity_id)` and `permitted(entity_id)`
    are `bulk_scope`'s for a group action, and the schedule's own for a schedule on a place (services/schedule_targets.py)."""
    actions = dict(KINDS[kind])
    targets: list[dict[str, Any]] = []
    excluded: list[dict[str, Any]] = []
    never: dict[str, int] = {}
    already: list[str] = []
    unavailable: list[str] = []
    not_confirmed: list[str] = []
    sensitive_type = 0
    for e in entities:
        domain = e["domain"]
        if not held(e["entity_id"]):
            continue  # outside the caller's floors: not sent, and not described either
        if domain in NEVER_BULK_DOMAINS:
            # present here, never part of a bulk action - said in the dialog of "כבה הכל" only (re-review: a lights
            # action listing the alarm and the locks as "not included" reads as if they could have been)
            if kind == "all_off":
                never[domain] = never.get(domain, 0) + 1
            continue
        if not _kind_reaches(kind, e, switches):
            continue  # SWITCH-AS-LIGHT: the other group's switch - neither sent nor described
        if e["entity_id"] in policy.alarm_managed and domain in actions:
            # CR-010 review B1: named in the dialog as excluded (permitted() also refuses it, for every other caller)
            excluded.append({"entity_id": e["entity_id"], "name": _name(e), "domain": domain, "reason": "alarm_managed", "reason_label": EXCLUDED_LABELS["alarm_managed"]})
            continue
        if not permitted(e["entity_id"]):
            continue
        if domain not in actions:
            continue
        if domain == "climate" and kind in CLIMATE_SPLIT_KINDS and (e.get("climate_kind") == "heating") != (kind == "heating_off"):
            continue  # the other group's entity: neither sent nor described
        if domain == "media_player" and mv is not None:
            verdict = mv.get(e["entity_id"], "unclassified")
            if verdict == "skip":  # a receiver / speaker, or another endpoint of a screen: never reached, never described
                continue
            if verdict in ("unclassified", "unapproved", "no_power"):
                why = {"unclassified": "not_a_screen", "unapproved": "screen_not_approved", "no_power": "no_power"}[verdict]
                excluded.append({"entity_id": e["entity_id"], "name": _name(e), "domain": domain, "reason": why, "reason_label": excluded_label(why, kind)})
                continue
            if verdict == "unavailable":
                unavailable.append(e["entity_id"])
            elif verdict == "already":
                already.append(e["entity_id"])
            elif verdict == "not_confirmed":
                not_confirmed.append(e["entity_id"])
            else:
                targets.append({"entity_id": e["entity_id"], "name": _name(e), "domain": domain, "action_id": actions[domain], "state": e.get("state"), "area_id": e.get("area_id"), "area_name": e.get("area_name"), "args": {}})
            continue
        reason = policy.excluded_reason(e)
        if not reason and kind in SENSITIVE_ON_KINDS and domain == "switch" and e["entity_id"] in policy.sensitive_on:
            reason = "sensitive_type"  # SEC246 L2: counted and listed, whatever its state
            sensitive_type += 1
        if reason:
            excluded.append({"entity_id": e["entity_id"], "name": _name(e), "domain": domain, "reason": reason, "reason_label": excluded_label(reason, kind)})
            continue
        state = e.get("state")
        if state in UNAVAILABLE_STATES or not e.get("available"):
            unavailable.append(e["entity_id"])
            continue
        args: dict[str, Any] = {}
        if kind in KINDS_WITH_POSITION:
            # review NIT 6: a cover that neither reports current_position nor advertises SET_POSITION cannot be
            # positioned at all - excluded (with the reason), not sent and never counted as "already"
            cur = dsvc._num((e.get("attributes") or {}).get("current_position"))
            supports_position = bool((e.get("supported_features") or 0) & COVER_SUPPORT_SET_POSITION)
            if cur is None and not supports_position:
                excluded.append({"entity_id": e["entity_id"], "name": _name(e), "domain": domain, "reason": "no_position", "reason_label": EXCLUDED_LABELS["no_position"]})
                continue
            if cur is not None and position is not None and abs(cur - position) < 1:  # already at (near enough) the requested position
                already.append(e["entity_id"])
                continue
            args = {"position": position}
        elif not _needs(kind, domain, state):
            already.append(e["entity_id"])
            continue
        targets.append({"entity_id": e["entity_id"], "name": _name(e), "domain": domain, "action_id": actions[domain], "state": state, "area_id": e.get("area_id"), "area_name": e.get("area_name"), "args": args})
    return Sorted(targets, excluded, never, already, unavailable, not_confirmed, sensitive_type)


def _name(e: dict[str, Any]) -> str:
    return e.get("name") or e.get("original_name") or e["entity_id"]


def _media_verdicts(conn: Any, kind: str, kinds: frozenset[str] = frozenset({"screen"})) -> dict[str, str]:
    """CR-015 decision 8a: how the devices area's screens kinds treat every media_player endpoint. Only the POWER endpoint of an APPROVED
    screen is ever sent to, and only a screen CONFIRMED on (or in art mode) for an "off" kind, one that is off for `screens_on`:
    target | already | unavailable | not_confirmed | no_power (a screen that cannot be switched) | unapproved (a detected screen not
    approved yet) | unclassified (not a media device we know as a screen) | skip (a receiver / speaker, or another endpoint of a screen).
    A receiver may feed other rooms and is never included. `kinds`: the device kinds that are switched. A schedule on a place names every approved
    kind (owner 29.12: it turns a public screen and an amplifier off too); a device of those that has no power control is then `no_power`."""
    from . import media_store as ms

    cat = ms.load_catalog(conn, approved_only=False, kind=None)
    out: dict[str, str] = {}
    for item in cat.items.values():
        live = caps = None
        for ep in item.model.endpoints:
            if ep.domain != "media_player":
                continue
            if item.row["kind"] not in kinds:
                out[ep.ref] = "skip" if item.row["kind"] in ("receiver", "speaker") else "unclassified"
            elif ep.ref != item.view.prim.get("power"):
                # another endpoint of the same screen: never reached, never described
                out[ep.ref] = "no_power" if len(kinds) > 1 and not item.view.prim.get("power") and ep.ref == item.row["anchor_entity_id"] else "skip"
            elif not item.row["approved"]:
                out[ep.ref] = "unapproved"
            else:
                live = live or ms.live_of(cat, item, key_url=False)
                caps = caps or ms.caps_of(cat, item)
                out[ep.ref] = screen_verdict(live, caps, kind in ON_KINDS)
    return out


def screen_verdict(live: dict[str, Any], caps: dict[str, Any], turning_on: bool) -> str:
    """One approved screen's verdict for a bulk "off" (or "on") of its power endpoint - shared by both bulk entry points."""
    power = live["power"]
    if power in ("unavailable", "unknown"):
        return "unavailable"
    if turning_on:
        if power in ("on", "art"):
            return "already"
        return "target" if caps["power_on"] else "no_power"
    if power in ("off", "standby"):
        return "already"
    if power == "on" and not live["confirmed"]:
        return "not_confirmed"
    return "target" if caps["power_off"] else "no_power"


def resolve_media(conn: Any, principal: Principal, scope: str, scope_id: str) -> dict[str, Any]:
    """CR-015 (MEDIA_API.md 3.9): the screens page's floor / area "כבה מסכים" - approved screens of one HA floor or area the caller may
    read, `media.bulk` at each screen's anchor, their POWER endpoint only, only screens confirmed on (or in art mode). Same plan shape
    as `resolve` (so `record` / `run` / `load` and the poll route are shared) plus `devices`, the per-screen preview rows. 422 for the
    building (7b was not taken), 404 when the caller sees no screen there, 403 when none of them may be switched off in bulk by them."""
    from . import media_store as ms

    if scope not in ("floor", "area"):
        raise ApiError(422, "validation", "כיבוי מסכים מרוכז זמין לקומה או לאזור בלבד.", details={"fields": ["scope"]})
    cat = ms.load_catalog(conn)
    access = ms.Access(conn, principal, (ms.PERM_READ, ms.PERM_BULK))
    if not access.anywhere(ms.PERM_BULK):
        from ..rbac import INSTALLATION, require

        require(conn, principal, ms.PERM_BULK, INSTALLATION)
    field = "floor_id" if scope == "floor" else "area_id"
    inside = [i for i in ms.visible_items(cat, access) if ms.floor_area(i)[field] == scope_id]
    if not inside:
        raise ApiError(404, "not_found", "הקומה או האזור לא נמצאו.")
    inside.sort(key=lambda i: (i.name, i.key))
    label = ms.floor_area(inside[0])["floor_name" if scope == "floor" else "area_name"] or scope_id
    devices: list[dict[str, Any]] = []
    targets: list[dict[str, Any]] = []
    counts = {"send": 0, "already_off": 0, "not_confirmed": 0, "unavailable": 0, "not_allowed": 0}
    for item in inside:
        anchor = item.row.get("anchor_entity_id")
        power = item.view.prim.get("power")
        reason: str | None
        if not access.has(ms.PERM_BULK, anchor) or not power:
            reason = "not_allowed"
        else:
            verdict = screen_verdict(ms.live_of(cat, item, key_url=False), ms.caps_of(cat, item), False)
            reason = {"target": None, "already": "already_off", "unavailable": "unavailable", "not_confirmed": "not_confirmed", "no_power": "not_allowed"}[verdict]
        devices.append({"key": item.key, "name": item.name, "will": "skip" if reason else "off", "reason": reason})
        if reason is None:
            counts["send"] += 1
            e = cat.ents.get(power or "") or {}
            targets.append({"entity_id": power, "name": item.name, "domain": "media_player", "action_id": "media_player.turn_off", "state": e.get("state"),
                            "area_id": e.get("area_id"), "area_name": e.get("area_name"), "args": {}, "device_key": item.key})
        else:
            counts[reason] += 1
    if not counts["send"] and counts["not_allowed"] == len(devices):
        raise ApiError(403, "forbidden", "אין לך הרשאה לכיבוי מרוכז של מסכים בהיקף הזה.", details={"permission": ms.PERM_BULK})
    return {
        "scope": scope, "id": scope_id, "name": label, "floor_name": None, "kind": "screens_off", "kind_label": KIND_LABELS["screens_off"], "count": len(targets), "targets": targets,
        "by_domain": {"media_player": len(targets)} if targets else {}, "domain_labels": {"media_player": DOMAIN_LABELS["media_player"]},
        "skipped": {"already": counts["already_off"], "unavailable": counts["unavailable"]}, "excluded": [], "never_included": {},
        "digest": digest([t["entity_id"] for t in targets], "screens_off"), "narrowed": False, "server_time_ms": int(time.time() * 1000), "position": None, "note": "",
        "origin": "media", "devices": devices, "counts": counts,
    }


def resolve_players_pause(conn: Any, principal: Principal, scope: str, scope_id: str) -> dict[str, Any]:
    """CR-016 (MEDIA_PLAYERS_API.md 3.9'): the floor / area "עצור מוזיקה" of the players page - the approved speakers, players and receivers of one HA floor
    or area that the caller may read, `media.bulk` at each one's anchor, only the ones CONFIRMED playing, through their transport endpoint. A device
    that has no area is never in a floor (unplaced devices are not reached); a device in a live group that reaches beyond the scope is skipped
    (`not_allowed`: pausing it would stop rooms outside the floor) and a group that lies wholly inside is paused once, through its leader. Same plan
    shape as `resolve_media` (so `record` / `run` / `load` and the poll route are shared); `devices[].will` is `pause` or `skip`."""
    from . import media_store as ms

    if scope not in ("floor", "area"):
        raise ApiError(422, "validation", "עצירת מוזיקה מרוכזת זמינה לקומה או לאזור בלבד.", details={"fields": ["scope"]})
    cat = ms.load_catalog(conn, approved_only=False, kind=tuple(ms.mm.AUDIO_KINDS))
    access = ms.Access(conn, principal, (ms.PERM_READ, ms.PERM_BULK))
    if not access.anywhere(ms.PERM_BULK):
        from ..rbac import INSTALLATION, require

        require(conn, principal, ms.PERM_BULK, INSTALLATION)
    field = "floor_id" if scope == "floor" else "area_id"
    inside = [i for i in ms.visible_items(cat, access, ("speaker", "player", "receiver")) if ms.floor_area(i)[field] == scope_id]
    if not inside:
        raise ApiError(404, "not_found", "הקומה או האזור לא נמצאו.")
    inside.sort(key=lambda i: (i.name, i.key))
    label = ms.floor_area(inside[0])["floor_name" if scope == "floor" else "area_name"] or scope_id
    inside_keys = {i.key for i in inside}
    devices: list[dict[str, Any]] = []
    targets: list[dict[str, Any]] = []
    members: list[dict[str, Any]] = []
    by_entity: dict[str, dict[str, Any]] = {}
    counts = {"send": 0, "not_playing": 0, "unavailable": 0, "not_allowed": 0}
    for item in inside:
        anchor = item.row.get("anchor_entity_id")
        prim = item.view.prim.get("now_playing")
        live, caps = ms.live_of(cat, item, key_url=False), ms.caps_of(cat, item)
        g = cat.group_info(item.key)
        reason: str | None = None
        if not access.has(ms.PERM_BULK, anchor) or not prim or not caps["transport"]["pause"]:
            reason = "not_allowed"
        elif not live["caps_known"] or live["power"] == "unavailable":
            reason = "unavailable"
        elif live["play"] != "playing" or not live["confirmed"]:
            reason = "not_playing"  # not (confirmed) playing: nothing to stop
        elif g["role"] != "none" and not set(g["member_keys"]) <= inside_keys:
            reason = "not_allowed"  # the group reaches rooms outside this floor / area
        entity = prim
        if reason is None and g["role"] == "member":
            leader = cat.items.get(g["leader_key"]) if g["leader_key"] in inside_keys else None
            entity = (leader.view.prim.get("now_playing") if leader is not None else None) or prim  # the group plays on its leader: one pause for all of it
        devices.append({"key": item.key, "name": item.name, "will": "skip" if reason else "pause", "reason": reason})
        if reason is not None:
            counts[reason] += 1
            members.append({"device_key": item.key, "role": "target", "will": "skip", "reason": reason, "target": None})
            continue
        counts["send"] += 1
        if entity not in by_entity:
            e = cat.ents.get(entity or "") or {}
            by_entity[entity] = {"entity_id": entity, "name": item.name, "domain": "media_player", "action_id": "media_player.media_pause", "state": e.get("state"),
                                 "area_id": e.get("area_id"), "area_name": e.get("area_name"), "args": {}, "device_key": item.key}
            targets.append(by_entity[entity])
        members.append({"device_key": item.key, "role": "target", "will": "pause", "reason": None, "target": by_entity[entity]})
    if not counts["send"] and counts["not_allowed"] == len(devices):
        raise ApiError(403, "forbidden", "אין לך הרשאה לעצירת מוזיקה מרוכזת בהיקף הזה.", details={"permission": ms.PERM_BULK})
    return {
        "scope": scope, "id": scope_id, "name": label, "floor_name": None, "kind": "players_pause", "kind_label": KIND_LABELS["players_pause"], "count": len(targets), "targets": targets,
        "by_domain": {"media_player": len(targets)} if targets else {}, "domain_labels": {"media_player": DOMAIN_LABELS["media_player"]},
        "skipped": {"already": counts["not_playing"], "unavailable": counts["unavailable"]}, "excluded": [], "never_included": {},
        "digest": digest([t["entity_id"] for t in targets], "players_pause"), "narrowed": False, "server_time_ms": int(time.time() * 1000), "position": None, "note": "",
        "origin": "media", "devices": devices, "counts": counts, "members": members,
    }


def digest(entity_ids: list[str], kind: str, position: int | None = None) -> str:
    """A short fingerprint of exactly what the dialog showed: the request is refused when the set - or, for
    covers_position, the requested position - changed since."""
    key = kind if position is None else f"{kind}:{position}"
    return hashlib.sha256((key + "\n" + "\n".join(sorted(entity_ids))).encode()).hexdigest()[:16]


# ---------------------------------------------------------------- in flight

class _Runner:
    """The running bulks: one per scope, never two sharing an entity, and the global send slots."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._scopes: dict[str, str] = {}
        self._entities: dict[str, set[str]] = {}
        self._threads: dict[str, threading.Thread] = {}
        self.slots = threading.BoundedSemaphore(BULK_MAX_IN_FLIGHT)

    def reserve(self, key: str, bulk_id: str, entity_ids: set[str]) -> str | None:
        """Reserve the scope and its entities for `bulk_id`; returns the id of the running bulk that blocks it."""
        with self._lock:
            if key in self._scopes:
                return self._scopes[key]
            for other, ids in self._entities.items():
                if ids & entity_ids:
                    return other
            self._scopes[key] = bulk_id
            self._entities[bulk_id] = set(entity_ids)
            return None

    def release(self, bulk_id: str) -> None:
        with self._lock:
            for k in [k for k, v in self._scopes.items() if v == bulk_id]:
                del self._scopes[k]
            self._entities.pop(bulk_id, None)
            self._threads.pop(bulk_id, None)

    def held(self, entity_ids: set[str]) -> set[str]:
        """Which of them a running bulk holds now."""
        with self._lock:
            return entity_ids.intersection(*[set().union(*self._entities.values())])

    def running(self, bulk_id: str) -> bool:
        with self._lock:
            return bulk_id in self._entities

    def start(self, bulk_id: str, target: Any) -> None:
        t = threading.Thread(target=target, name=f"device-bulk-{bulk_id}", daemon=True)
        with self._lock:
            self._threads[bulk_id] = t
        t.start()

    def wait(self, bulk_id: str, timeout: float = 30.0) -> bool:
        """Tests: block until the bulk's worker ended. True when it did."""
        with self._lock:
            t = self._threads.get(bulk_id)
        if t is None:
            return True
        t.join(timeout)
        return not t.is_alive()

    def clear(self) -> None:
        with self._lock:
            self._scopes.clear()
            self._entities.clear()
            self._threads.clear()


RUNNER = _Runner()


def scope_key(scope: str, scope_id: str) -> str:
    return f"{scope}:{scope_id}"


# ---------------------------------------------------------------- recording and sending

def record(conn: Any, principal: Principal, bulk_id: str, plan: dict[str, Any], client_request_id: str, not_after: dt.datetime) -> None:
    """The bulk row and one queued ha_actions record per entity, in the caller's transaction (committed, together
    with the attempt audit row, before anything is sent)."""
    now = now_iso()
    conn.execute(
        "INSERT INTO device_bulk_actions(id, scope, scope_id, scope_name, kind, principal_user_id, principal_username, client_request_id, entity_count, status, requested_at, not_after, origin) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
        (bulk_id, plan["scope"], plan["id"], plan["name"], plan["kind"], principal.user_id, principal.username, client_request_id, plan["count"], "sending", now, iso_utc(not_after), plan.get("origin", "devices")),
    )
    attrs = {r["entity_id"]: r["attributes_json"] for r in conn.execute("SELECT entity_id, attributes_json FROM ha_entities WHERE entity_id IN (%s)" % ",".join("?" * len(plan["targets"])), [t["entity_id"] for t in plan["targets"]]).fetchall()} if plan["targets"] else {}
    for n, t in enumerate(plan["targets"]):
        spec, data = ha_bridge.validate_action(t["action_id"], t["entity_id"], t.get("args") or {})  # the same allow-list and validation as a single action
        try:
            a = json.loads(attrs.get(t["entity_id"]) or "{}")
        except ValueError:
            a = {}
        t["id"] = f"{bulk_id}{n:04d}"
        t["data"] = data
        t["service"] = spec["service"]
        # USR2 P3: the identity fields of this call - a Home Assistant principal's own id, or (a local principal) the service identity under the
        # `devices.control` / `media` allow-list; one refused target refuses the whole bulk before anything is recorded or sent
        t["subject"] = service_identity.subject(conn, principal, service_identity.feature_for_pair(spec["domain"], spec["service"], media=plan.get("origin") == "media"),
                                                bridge_service="execute", item=(spec["domain"], spec["service"]), entity_id=t["entity_id"])
        # the arguments as validated (cleaned: entity_id dropped) - CR-007 slice 4: an attribute confirmation (e.g.
        # covers_position) compares the observed attribute to THESE, exactly as the single-entity route does
        # (routers/ha.py); every earlier bulk kind sends no arguments at all, so this was always "{}" for them.
        cleaned = {k: v for k, v in data.items() if k != "entity_id"}
        conn.execute(
            "INSERT INTO ha_actions(id, entity_id, action_id, arguments_json, principal_user_id, principal_username, client_request_id, status, requested_at, expected_state, via, bulk_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
            (t["id"], t["entity_id"], t["action_id"], json.dumps(cleaned, ensure_ascii=False), principal.user_id, principal.username, f"{client_request_id}:{n}", "queued", now, ha_bridge.expectation_for(spec, a), "bulk", bulk_id),
        )
        if plan.get("origin") == "media" and t.get("device_key") and plan["kind"] == "screens_off":
            # CR-015 review L9: the screens page's "turn off" is a power command of that screen like any other - the remote's power gate
            # (services/media_commands._power_gate: one in flight per screen, 2 s apart) and the "state not confirmed" window read this row
            from . import media_commands

            conn.execute(
                "INSERT INTO media_commands(id, device_key, principal_user_id, client_request_id, command, status, action_id, created_ms, created_at) VALUES (?,?,?,?,?,?,?,?,?)",
                (uuid.uuid4().hex, t["device_key"], principal.user_id, f"bulk:{client_request_id}:{n}", "power_off", "accepted", t["id"], media_commands.NOW_MS(), now),
            )


    # CR-016: one row per DEVICE a group operation names (a join is ONE call on the leader, acting for several members): what it should become, the
    # record that acts for it and, for a volume, the level asked - the per-device outcome is computed from these and the live state when the bulk is read
    for m in plan.get("members") or []:
        t = m.get("target")
        vt = m.get("volume_target")
        conn.execute("INSERT INTO device_bulk_members(bulk_id, device_key, action_id, volume_action_id, role, will, reason, leader_key, level) VALUES (?,?,?,?,?,?,?,?,?)",
                     (bulk_id, m["device_key"], t["id"] if t else None, vt["id"] if vt else None, m["role"], m["will"], m.get("volume_reason") or m.get("reason"), m.get("leader_key"), m.get("level")))


UNKNOWN_ERRORS = frozenset({"ha_unavailable", "internal_error"})  # the call may have reached Home Assistant
NOT_SENT_ERRORS = frozenset({"expired", "interrupted", "ha_unreachable", "step_failed", "operated"})


def _call(settings: Settings, secret: str, principal: Principal, t: dict[str, Any]) -> tuple[dict[str, Any], str, str | None]:
    """One entity's bridge call (its record is already `sending`, committed). (item, status, error). The caller holds
    one of the global slots; it is released here, whatever happens."""
    try:
        payload = ha_bridge.sign(secret, {**(t.get("subject") or {"user_id": principal.user_id}), "domain": t["domain"], "service": t["service"], "data": t["data"], "request_id": t["id"]})
        try:
            result = ha_client.call_bridge_execute(settings, payload)
        except ApiError as exc:
            code = exc.code
            if code == "ha_unavailable" and (exc.details or {}).get("error") in ("ConnectError", "ConnectTimeout"):
                code = "ha_unreachable"  # the connection was never made: nothing reached Home Assistant
            return t, "failed", code
        except Exception:  # noqa: BLE001 - whatever it was, the call may have gone out
            log.exception("device bulk: bridge call for %s failed", t["entity_id"])
            return t, "failed", "internal_error"
        status, error = ha_actions.bridge_status(result)
        t["_context_id"] = result.get("context_id") if isinstance(result, dict) else None  # DEVHIST: HA's context of this call -> activity attribution
        return t, status, error
    finally:
        RUNNER.slots.release()


def _flush(db: Database, rows: list[tuple]) -> None:
    if not rows:
        return
    with db.write_aside() as w:
        now = now_iso()
        for status, error, aid, *rest in rows:
            w.execute("UPDATE ha_actions SET status = ?, error = ?, responded_at = ? WHERE id = ?", (status, error, now, aid))
            if rest and rest[0]:
                a = w.execute("SELECT principal_user_id, principal_username FROM ha_actions WHERE id = ?", (aid,)).fetchone()
                if a:
                    device_activity.note_context(w, aid, {"context_id": rest[0]}, a["principal_user_id"], a["principal_username"])  # DEVHIST
    rows.clear()


def _mark_sending(db: Database, aid: str) -> None:
    """Committed before the bridge call: after a restart, a `sending` record is a call that may have gone out
    (unknown), never "not sent". requested_at becomes the instant the call leaves - the confirmation window and the
    "reported after the request" check run from there, not from when the bulk was queued."""
    with db.write_aside() as w:
        w.execute("UPDATE ha_actions SET status = 'sending', requested_at = ? WHERE id = ? AND status = 'queued'", (now_iso(), aid))


def refresh_pending(conn: Any, bulk_id: str) -> int:
    """Advance the bulk's pending records (ha_actions.refresh). Returns how many are still pending or queued."""
    for r in conn.execute("SELECT * FROM ha_actions WHERE bulk_id = ? AND status = 'pending'", (bulk_id,)).fetchall():
        ha_actions.refresh(conn, ha_actions.as_dict(r))
    return conn.execute("SELECT COUNT(*) FROM ha_actions WHERE bulk_id = ? AND status IN ('pending', 'queued', 'sending')", (bulk_id,)).fetchone()[0]


def run(db: Database, settings: Settings, principal: Principal, bulk_id: str, targets: list[dict[str, Any]], secret: str, not_after: dt.datetime, request_id: str | None,
        phases: list[list[dict[str, Any]]] | None = None, settle_s: float | None = None, stop: Callable[[list[str]], set[str]] | None = None) -> None:
    """The worker: fan the calls out (bounded), record each answer, wait for the confirmations, write the outcome. `phases` (CR-016: a saved group is
    applied as "leave, then join, then volumes"): the batches are sent IN ORDER, each one settled (confirmed, or its window passed) before the next starts;
    without it every target is one batch, as before. `settle_s`: the longest wait between two phases. A target with `after` (another target of an earlier
    phase) is not sent when that one was refused, nor when `stop` names its device: asked before each of the later phases. A phase that holds only such
    targets waits for the ones they come after, and not for the rest of the batch: a device that has no further call holds nobody, and one that
    did not report after a call is not waited for again."""
    try:
        buffer: list[tuple] = []
        answers: queue.Queue = queue.Queue()
        last = time.monotonic()
        refused: set[str] = set()

        def drain(block: bool = False) -> None:
            nonlocal last
            while True:
                try:
                    t, status, error = answers.get(block=block, timeout=0.2) if block else answers.get_nowait()
                except queue.Empty:
                    break
                block = False
                if status == "failed":
                    refused.add(t["id"])
                buffer.append((status, error, t["id"], t.get("_context_id")))
            if buffer and (len(buffer) >= FLUSH_EVERY or time.monotonic() - last > FLUSH_S):
                _flush(db, buffer)
                last = time.monotonic()

        def send(batch: list[dict[str, Any]], stopped: set[str]) -> None:
            with ThreadPoolExecutor(max_workers=BULK_MAX_IN_FLIGHT, thread_name_prefix=f"bulk-{bulk_id}") as pool:
                futures = []
                for t in batch:
                    if t.get("after") and (t["after"]["id"] in refused or t["entity_id"] in stopped):
                        refused.add(t["id"])
                        buffer.append(("failed", "operated" if t["entity_id"] in stopped else "step_failed", t["id"], None))
                        continue
                    # one slot of the global bound per call in flight, taken HERE: this thread is the only writer, and a
                    # record is `sending` (committed) before its call can start
                    while not RUNNER.slots.acquire(timeout=0.2):
                        drain()
                    if dt.datetime.now(dt.timezone.utc) > not_after:
                        RUNNER.slots.release()
                        buffer.append(("failed", "expired", t["id"]))  # never sent: the request's own deadline passed
                        continue
                    try:
                        _mark_sending(db, t["id"])
                    except BaseException:
                        RUNNER.slots.release()
                        raise
                    fut = pool.submit(_call, settings, secret, principal, t)
                    fut.add_done_callback(lambda f, t=t: answers.put((t, "failed", "internal_error") if f.exception() else f.result()))
                    futures.append(fut)
                    drain()
                for fut in futures:
                    fut.exception()  # wait for every call to end
            drain()
            _flush(db, buffer)

        def settle(batch: list[dict[str, Any]]) -> set[str]:
            """Between two phases: wait until every record of these is confirmed or its window passed (its own window: 8 s for a membership). Returns the
            devices that did not confirm."""
            ids = [t["id"] for t in batch]
            deadline = time.monotonic() + (ha_actions.CONFIRM_WINDOW_S + 2.0 if settle_s is None else settle_s)

            def _poll_batch() -> int:
                with db.write_aside() as w:
                    for r in w.execute("SELECT * FROM ha_actions WHERE bulk_id = ? AND status = 'pending'", (bulk_id,)).fetchall():
                        if r["id"] in ids:
                            ha_actions.refresh(w, ha_actions.as_dict(r))
                    return sum(1 for r in w.execute("SELECT id FROM ha_actions WHERE bulk_id = ? AND status IN ('pending', 'sending')", (bulk_id,)).fetchall() if r["id"] in ids)

            while retry_locked(_poll_batch, what=f"device bulk {bulk_id} phase") and time.monotonic() < deadline:
                time.sleep(POLL_S)
            with db.connection(mode="read") as conn:
                return {r["entity_id"] for r in conn.execute("SELECT id, entity_id FROM ha_actions WHERE bulk_id = ? AND status != 'confirmed'", (bulk_id,)).fetchall() if r["id"] in ids}

        batches = phases if phases else [targets]
        silent: set[str] = set()
        for n, batch in enumerate(batches):
            send(batch, stop([t["entity_id"] for t in batch]) if stop and n else set())
            if n < len(batches) - 1:
                before = [t.get("after") for t in batches[n + 1]]
                if all(before):
                    silent |= settle([t for t in before if t["entity_id"] not in silent])
                else:
                    settle(batch)
        with db.write_aside() as w:
            w.execute("UPDATE device_bulk_actions SET status = 'waiting', sent_at = ? WHERE id = ?", (now_iso(), bulk_id))
        deadline = time.monotonic() + ha_actions.CONFIRM_WINDOW_S + 5.0
        def _poll() -> int:
            with db.write_aside() as w:
                return refresh_pending(w, bulk_id)

        while True:
            left = retry_locked(_poll, what=f"device bulk {bulk_id} poll")  # a busy database delays a poll, it does not end the bulk
            if not left or time.monotonic() > deadline:
                break
            time.sleep(POLL_S)
    except Exception:  # noqa: BLE001 - never leave a bulk hanging: whatever was not sent is recorded as such
        log.exception("device bulk %s: the worker failed", bulk_id)
        try:
            with db.write_aside() as w:
                interrupt(w, bulk_id)
        except Exception:  # noqa: BLE001
            log.exception("device bulk %s: could not record the unsent entities", bulk_id)
    finally:
        try:
            retry_locked(lambda: finish(db, bulk_id, request_id), what=f"device bulk {bulk_id} outcome")  # the outcome audit row is never lost to a busy database
        except Exception:  # noqa: BLE001 - the attempt row and the per-entity records stand
            log.exception("device bulk %s: the outcome could not be recorded", bulk_id)
        RUNNER.release(bulk_id)


# ---------------------------------------------------------------- reading back

def outcome_of(status: str, error: str | None, observed: str | None, confirmation: str = "state") -> str:
    """`confirmation` (ha_bridge.confirmation_kind: "state" / "attribute" / "none") - review MEDIUM 3: a record with
    nothing observable (cover.stop_cover and the like) is marked "confirmed" in the DB the moment HA is known to have
    accepted it (services/ha_actions.refresh: no expected_state to wait for), but that is honestly "sent", never
    "confirmed" - the same rule the single-entity route already applies (api/device-commands.ts settle()); a bulk
    "stop all" must never read "בוצע" for something nobody actually verified."""
    if status == "queued":
        return "queued"
    if status in ("pending", "sending"):
        return "accepted"
    if status == "confirmed":
        return "sent" if confirmation == "none" else "confirmed"
    if status == "unknown":
        # the window passed: HA reports the device in another state (we know it did not happen), or nothing usable
        return "not_confirmed" if observed not in UNAVAILABLE_STATES else "unknown"
    if status == "failed" and error in UNKNOWN_ERRORS:
        return "unknown"
    return "refused"  # denied by HA, refused by the bridge, or never sent


OUTCOMES = ("confirmed", "sent", "accepted", "queued", "not_confirmed", "refused", "unknown")


def load(conn: Any, bulk_id: str) -> dict[str, Any]:
    b = conn.execute("SELECT * FROM device_bulk_actions WHERE id = ?", (bulk_id,)).fetchone()
    if not b:
        raise ApiError(404, "not_found", "הפעולה המרוכזת לא נמצאה.")
    rows = conn.execute(
        "SELECT a.id, a.entity_id, a.action_id, a.status, a.error, a.observed_state, a.confirmed_at, a.expected_state, e.name, e.domain, e.area_name "
        "FROM ha_actions a LEFT JOIN ha_entities e ON e.entity_id = a.entity_id WHERE a.bulk_id = ? ORDER BY a.id",
        (bulk_id,),
    ).fetchall()
    items = []
    counts = {k: 0 for k in OUTCOMES}
    for r in rows:
        confirmation = ha_bridge.confirmation_kind(r["action_id"], r["expected_state"])
        out = outcome_of(r["status"], r["error"], r["observed_state"], confirmation)
        counts[out] += 1
        items.append({
            "entity_id": r["entity_id"], "name": r["name"] or r["entity_id"], "domain": r["domain"] or r["entity_id"].split(".", 1)[0], "area_name": r["area_name"],
            "action_id": r["action_id"], "outcome": out, "status": r["status"], "error": r["error"], "observed_state": r["observed_state"],
            "expected_state": r["expected_state"],
            "sent": r["status"] != "queued" and not (r["status"] == "failed" and r["error"] in NOT_SENT_ERRORS),
            "may_have_been_sent": r["status"] == "unknown" and r["error"] == "interrupted",
        })
    counts["total"] = len(rows)
    if b["origin"] == "media" and b["kind"] in PLAYER_KINDS:
        from . import media_groups  # CR-016: a group operation is reported per DEVICE (joined / not_joined / left / set / skipped_*), read back from the live state

        items, counts = media_groups.member_outcomes(conn, bulk_id, b["kind"])
    done = b["status"] == "done"
    return {
        "id": b["id"], "scope": b["scope"], "scope_id": b["scope_id"], "scope_name": b["scope_name"], "kind": b["kind"], "kind_label": KIND_LABELS.get(b["kind"], b["kind"]),
        "status": b["status"], "requested_at": b["requested_at"], "not_after": b["not_after"], "sent_at": b["sent_at"], "done_at": b["done_at"],
        "principal_user_id": b["principal_user_id"], "principal_username": b["principal_username"], "origin": b["origin"],
        "done": done, "all_confirmed": done and counts["total"] > 0 and counts["confirmed"] == counts["total"], "counts": counts, "items": items,
        "note": f"הצלחה נקבעת רק לפי מה שדווח לכל התקן; התקן שלא דיווח אינו נחשב {'דולק' if b['kind'] in ON_KINDS else 'כבוי'}.",
    }


def finish(db: Database, bulk_id: str, request_id: str | None = None) -> None:
    """Mark the bulk done and write its outcome audit row - exactly once, whoever gets here first (the worker, or a
    read after the add-on restarted mid-bulk)."""
    with db.write_aside() as w:
        body = load(w, bulk_id)
        w.execute("UPDATE device_bulk_actions SET status = 'done', done_at = COALESCE(done_at, ?), counts_json = ? WHERE id = ?", (now_iso(), json.dumps(body["counts"]), bulk_id))
        if w.execute("UPDATE device_bulk_actions SET outcome_at = ? WHERE id = ? AND outcome_at IS NULL", (now_iso(), bulk_id)).rowcount != 1:
            return
        c = body["counts"]
        actor = SimpleNamespace(user_id=body["principal_user_id"], username=body["principal_username"])

        def ids(outcome: str) -> list[str]:
            return [i.get("entity_id") or i.get("device_key") or "" for i in body["items"] if i["outcome"] == outcome][:100]

        action = (GROUP_AUDIT_ACTION if body["kind"] in GROUP_KINDS else MEDIA_AUDIT_ACTION) if body["origin"] == "media" else AUDIT_ACTION
        audit(w, actor=actor, action=action, decision="allowed", resource_type=f"devices_{body['scope']}", resource_id=body["scope_id"],
              reason=None if c["confirmed"] == c["total"] else ("partial" if c["confirmed"] else "none_confirmed"), request_id=request_id,
              details={"phase": "outcome", "bulk_id": bulk_id, "kind": body["kind"], "scope": body["scope"], "scope_name": body["scope_name"], "counts": c,
                       "not_confirmed": ids("not_confirmed"), "unknown": ids("unknown"), "refused": ids("refused")})
        from . import notify_sources  # CR-018: the initiator hears about a bulk / group result that was not fully confirmed

        notify_sources.on_bulk_finished(w, body)


def interrupt(conn: Any, bulk_id: str) -> None:
    """The bulk's worker is gone: a record never handed to a call (`queued`) was not sent - refused, "interrupted"; a
    record whose call had started (`sending`: committed before the call, its answer possibly never written) may have
    reached Home Assistant - unknown, never "not sent"."""
    now = now_iso()
    conn.execute("UPDATE ha_actions SET status = 'failed', error = 'interrupted', responded_at = ? WHERE bulk_id = ? AND status = 'queued'", (now, bulk_id))
    conn.execute("UPDATE ha_actions SET status = 'unknown', error = 'interrupted', observed_state = NULL, responded_at = ? WHERE bulk_id = ? AND status = 'sending'", (now, bulk_id))


def settle_orphan(db: Database, bulk_id: str, final: bool = False) -> None:
    """A bulk whose worker is gone (the add-on restarted mid-bulk): what was never sent is recorded so, what was in
    flight is unknown, what was accepted gets its confirmation read once more - and, `final` (the start-up sweep), what
    is still waiting for it is unknown too - then the outcome row is written."""
    with db.write_aside() as w:
        interrupt(w, bulk_id)
        refresh_pending(w, bulk_id)
        if final:
            w.execute("UPDATE ha_actions SET status = 'unknown', error = 'interrupted', observed_state = NULL WHERE bulk_id = ? AND status = 'pending'", (bulk_id,))
        left = w.execute("SELECT COUNT(*) FROM ha_actions WHERE bulk_id = ? AND status = 'pending'", (bulk_id,)).fetchone()[0]
    if not left:
        finish(db, bulk_id)


def sweep_unfinished(db: Database) -> int:
    """At start-up: every bulk that has no outcome yet (its worker died with the previous process) is settled and gets
    its outcome audit row now, not only when its requester opens it. Returns how many were settled."""
    with db.write_aside() as w:
        ids = [r[0] for r in w.execute("SELECT id FROM device_bulk_actions WHERE outcome_at IS NULL").fetchall()]
    n = 0
    for bid in ids:
        if RUNNER.running(bid):
            continue  # a worker of this very process (another app instance on the same database, in tests)
        settle_orphan(db, bid, final=True)
        n += 1
    return n


# CR-019: the CR-007 `clear_stale_marks` / `set_bulk_safe` are gone - `device_bulk_safe` is frozen (migration 0049) and the
# protection is kept by services/switch_protection.py (`reconcile`, `set_protected`, `approve`).
