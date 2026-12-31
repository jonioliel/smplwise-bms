"""Who may see (and acknowledge) a notification (CR-018 section 7): the ONE function behind every recipient decision.

A notification reaches only a user who may see its SUBJECT, evaluated per subject kind at creation, at every delivery
attempt and at every inbox read - never cached across requests, so a revoked binding hides old rows at once. The rules
are the product's existing ones, not new ones:

| subject            | visible when                                                                                     |
|--------------------|--------------------------------------------------------------------------------------------------|
| camera             | row_scope(events.read) allows the camera (services/access)                                       |
| entity / area      | devices.read on the entity's placement (services/ha_scope), catalogued entities only             |
| alarm_panel        | alarm.view on the panel's own placement (a shared room's mirror never widens it)                 |
| door (WisKey)      | access.read at installation scope (stations have no site or floor)                               |
| schedule           | the owner of record, or schedule.view (installation-wide, or on one of its action entities)      |
| automation         | whoever may SEE it = automation.manage + the entities of its action targets in their floors        |
|                    | (no view-only access, owner 2026-10-01); an item that is gone: installation-wide managers          |
| bulk_job           | the initiator only                                                                               |
| energy_bills       | energy.bills (ELECBILL77)                                                                        |
| access_denied      | access.external.grant on the refused attempt's station (DENYALERT133-295)                        |
| access_visitor     | the host who invited the visitor (origin.host_user_id; EXTERNALBUILD-297)                        |
| meter              | energy.view (METER-CONTROL-SERVER-2780)                                                         |
| system             | system.configure                                                                                |
| safety_link        | system.configure, or whoever is told or chosen by name (it names no detector and no place; services/safety_link) |
| water              | water.view on the meter (floor-scoped by its entity), only while the water module is on (CR-WATER78) |
| session / security | the account's own user; a code lockout ONLY to system.configure holders (not the locked-out user)  |

ALARM-PAGES-2830: what a person is told about the alarm follows his role and not the two alarm pages: closing them takes the alarm off his screens and
leaves him its alerts, without a link to what he cannot open. A screen that reads by this rule (`screens=True`) shows him no alarm.

A rule alert (`origin.events_scope`) keeps the rule it always had: a camera alert follows the camera scope for events.read, a
camera-less one needs installation-wide events.read (GET /rules/alerts, T055 M3), and one about an alarm panel alarm.view as well.
"""
from __future__ import annotations

import json
import sqlite3
from dataclasses import replace
from typing import Any

from ..rbac import INSTALLATION, STATION, Principal, authorize
from . import ha_scope, notify_shared
from .access import row_scope
from .page_sources import Sources

MANAGE = "notify.manage"


_IN_CHUNK = 500  # ids per `IN (...)` statement (well under SQLite's bound-parameter limit)


def _principal(u: sqlite3.Row) -> Principal:
    return Principal(user_id=u["id"], username=u["username"] or "", display_name=u["display_name"] or "", source="push")


def principal_of(conn: sqlite3.Connection, user_id: str) -> Principal | None:
    u = conn.execute("SELECT id, username, display_name, active FROM users WHERE id = ?", (user_id,)).fetchone()
    if u is None or not u["active"]:
        return None
    return _principal(u)


def principals_of(conn: sqlite3.Connection, user_ids: list[str]) -> dict[str, Principal]:
    """`principal_of` for many users in one statement per 500 ids (CR-NOTIFY-FANOUT-2436): {user_id: Principal} for the active ones;
    an inactive or unknown id is simply absent (principal_of would return None for it)."""
    ids = list(dict.fromkeys(u for u in user_ids if isinstance(u, str)))
    out: dict[str, Principal] = {}
    for i in range(0, len(ids), _IN_CHUNK):
        chunk = ids[i:i + _IN_CHUNK]
        for u in conn.execute(f"SELECT id, username, display_name, active FROM users WHERE id IN ({','.join('?' * len(chunk))})", chunk).fetchall():
            if u["active"]:
                out[u["id"]] = _principal(u)
    return out


def active_principals(conn: sqlite3.Connection) -> list[Principal]:
    """Every active user's principal, in id order, from one statement (CR-NOTIFY-FANOUT-2436) - the same users and order as
    notify._active_users followed by principal_of for each. CR-W2-FOLLOWUPS-2441: "active" is the one rule's Arx account
    (services/active_users.ACTIVE_ACCOUNT_SQL), no longer `users.active = 1` alone."""
    from .active_users import ACTIVE_ACCOUNT_SQL

    return [_principal(u) for u in conn.execute(f"SELECT id, username, display_name FROM users WHERE {ACTIVE_ACCOUNT_SQL} ORDER BY id").fetchall()]


def is_manager(conn: sqlite3.Connection, principal: Principal) -> bool:
    return authorize(conn, principal, MANAGE, INSTALLATION).allowed


def catalogued(conn: sqlite3.Connection, entity_id: str | None) -> bool:
    """The entity is in the authorised catalogue (the devices area's rows): mirrored, not removed, not disabled or hidden."""
    if not entity_id:
        return False
    r = conn.execute("SELECT 1 FROM ha_entities WHERE entity_id = ? AND removed_at IS NULL AND disabled = 0 AND hidden = 0 AND (entity_category IS NULL OR entity_category = '')", (entity_id,)).fetchone()
    return r is not None


def note_dict(row: sqlite3.Row | dict[str, Any]) -> dict[str, Any]:
    """The fields visibility needs from a notifications row (or an already decoded dict)."""
    d = dict(row)
    origin = d.get("origin")
    if origin is None:
        try:
            origin = json.loads(d.get("origin_json") or "{}")
        except ValueError:
            origin = {}
    d["origin"] = origin if isinstance(origin, dict) else {}
    return d


def source_named(conn: sqlite3.Connection, sources: Sources, n: dict[str, Any]) -> bool:
    """May a manager's list (the delivery log, under `notify.manage`) name this notification: its camera has a right left for him, or its
    recorder is open to him (a person limited to saved views reaches no recorder's own rows)."""
    camera = n["origin"].get("camera_id") or (n["subject_id"] if n.get("subject_kind") == "camera" else None)
    rid = None if camera else note_recorder(conn, n)
    return sources.camera_named(camera, MANAGE) and (rid is None or sources.recorder(rid, MANAGE))


def note_recorder(conn: sqlite3.Connection, n: dict[str, Any]) -> str | None:
    """PAGE-ACCESS-2770-SWEEP: the recorder a camera-less notification is about (its fault, its disk, its event); None = no recorder. When the
    event that would name it was deleted the answer is an id no recorder has, so a person with a recorder choice does not see the row."""
    from ..recorder_scope import PRIMARY
    from .health_levels import push_help_recorder
    from .rules_store import UNKNOWN_RECORDER

    origin, source = n["origin"], str(n.get("source") or "")
    if origin.get("recorder_id"):
        return str(origin["recorder_id"])
    if source == "nvr.offline" or (source == "system.health" and n.get("subject_id") in ("nvr", "nvr_api", "nvr_push")):
        return push_help_recorder(n.get("link")) or PRIMARY
    if source == "nvr.storage" or (origin.get("events_scope") and not origin.get("camera_id") and not origin.get("entity_id")):
        ev = conn.execute("SELECT recorder_id FROM events WHERE id = ?", (origin.get("event_id"),)).fetchone()
        return UNKNOWN_RECORDER if ev is None else ev["recorder_id"]
    if n.get("subject_kind") == "system" and n.get("subject_id"):
        r = conn.execute("SELECT id FROM recorders WHERE id = ?", (n["subject_id"],)).fetchone()
        return str(r["id"]) if r is not None else UNKNOWN_RECORDER if source.startswith("recorder.") else None
    return None


class Reach:
    """One user's reach, with each scope computed lazily and once (an inbox read checks many rows)."""

    def __init__(self, conn: sqlite3.Connection, principal: Principal, *, screens: bool = False) -> None:
        self.conn, self.principal = conn, principal
        self._told = principal if screens else replace(principal, alerts=True)  # for the alarm alone
        self._cache: dict[str, Any] = {}

    # -- cached building blocks
    def _events(self):
        if "events" not in self._cache:
            self._cache["events"] = row_scope(self.conn, self.principal, "events.read")
        return self._cache["events"]

    def _recorder(self, n: dict[str, Any], perm: str) -> bool:
        """The recorder this row is about is open to the person (always, for a person without a recorder choice - and then not looked up)."""
        sources = self._sources()
        if not sources.limited:
            return True
        rid = note_recorder(self.conn, n)
        return rid is None or sources.recorder(rid, perm)

    def _sources(self) -> Sources:
        if "sources" not in self._cache:
            self._cache["sources"] = Sources(self.conn, self.principal)
        return self._cache["sources"]

    def _denied_of(self, n: dict[str, Any]) -> frozenset[str]:
        """CAMERA-DENY-REST-2790: the cameras a deny takes from this person, for a row about several cameras (nothing is looked up for any other row)."""
        return self._sources().denied_cameras("system.configure") if notify_shared.cameras_of(n) else frozenset()

    def shown(self, n: dict[str, Any]) -> dict[str, Any]:
        """The decoded row as this person reads it: the row itself, or - when it is about several cameras and some are closed to him - what it
        says about the others (services/notify_shared)."""
        n = note_dict(n) if not isinstance(n.get("origin"), dict) else n
        if n.get("link") and self._link_closed(n):
            n = {**n, "link": ""}
        return notify_shared.shown(self.conn, n, self._denied_of(n))

    def _link_closed(self, n: dict[str, Any]) -> bool:
        """The alert is about the alarm, and no screen shows this person the alarm; or its link is the health page, and that is an administrator's."""
        if n.get("subject_kind") == "safety_link":
            return not self._allowed("system.configure")
        panel = n.get("subject_id") if n.get("subject_kind") == "alarm_panel" else n["origin"].get("entity_id") if n["origin"].get("events_scope") else None
        if str(panel or "").split(".", 1)[0] not in ha_scope.ALARM_DOMAINS:
            return False
        if "alarm_screens" not in self._cache:
            self._cache["alarm_screens"] = ha_scope.alarm_hidden(self.conn, self.principal)
        return panel in self._cache["alarm_screens"]

    def _closed_incidents(self) -> set[str]:
        if "incidents" not in self._cache:
            from .incidents import closed_sources

            self._cache["incidents"] = set(closed_sources(self.conn, self.principal))
        return self._cache["incidents"]

    def _alarm_hidden(self) -> frozenset[str]:
        if "alarm_hidden" not in self._cache:
            self._cache["alarm_hidden"] = ha_scope.alarm_hidden(self.conn, self._told)
        return self._cache["alarm_hidden"]

    def _out_of_reach(self) -> frozenset[str]:
        if "out_of_reach" not in self._cache:
            self._cache["out_of_reach"] = ha_scope.out_of_reach(self.conn, self.principal, "events.read")
        return self._cache["out_of_reach"]

    def _as(self, perm: str) -> Principal:
        return self._told if perm == "alarm.view" else self.principal

    def _floors(self, perm: str):
        k = "floors:" + perm
        if k not in self._cache:
            self._cache[k] = ha_scope.visible_floors(self.conn, self._as(perm), perm)
        return self._cache[k]

    def _placed(self, own: bool):
        k = "placed_own" if own else "placed"
        if k not in self._cache:
            self._cache[k] = ha_scope.own_placements(self.conn) if own else ha_scope.placements(self.conn)
        return self._cache[k]

    def _allowed(self, perm: str, scope=INSTALLATION) -> bool:
        k = f"auth:{perm}:{scope}"
        if k not in self._cache:
            self._cache[k] = authorize(self.conn, self._as(perm), perm, scope).allowed
        return self._cache[k]

    def _entity(self, perm: str, entity_id: str | None, *, own: bool = False) -> bool:
        if not entity_id:
            return False
        wide, floors = self._floors(perm)
        if wide:
            return True
        if not floors:
            return False
        return ha_scope.entity_visible(False, floors, self._placed(own), entity_id)

    def _automation(self, item_id: str, origin: dict[str, Any]) -> bool:
        """CR-017: an automation's notification (`automation.failed`, `automation.notify`) is visible to exactly the callers who see the automation itself:
        holders of `automation.manage` (there is no view-only access, owner decision 2026-10-01) whose floors hold the entities of its action targets
        (`automation_scope.visible`; no typed target -> its trigger entities; neither -> installation-wide managers). The item is read from the mirror's cache
        at every decision, never from the notification; an item that is gone is seen by installation-wide managers only."""
        from . import automation_scope as scope
        from . import automation_view as view
        from . import automations as store

        key = f"automation:{item_id}"
        if key in self._cache:
            return self._cache[key]
        ctx = self._cache.get("auto_ctx")
        if ctx is None:
            ctx = self._cache["auto_ctx"] = scope.Ctx(self.conn, self.principal)
        r = store.cache_row(self.conn, "automation", item_id) if item_id else None
        if r is None:  # the item is gone (deleted, or never mirrored): its author and the installation-wide viewers still hear of it
            ok = ctx.access.wide(scope.MANAGE)
        elif not scope.holds_any(ctx, "automation"):
            ok = False
        else:
            row = view.Row(r, None, None)
            ctx.preload([row.entity_id] if row.entity_id else [])
            _, facts = view.analyse_row(ctx, row)
            ok = view.row_visible(ctx, row, facts)
        self._cache[key] = ok
        return ok

    # -- the rules
    def can_see(self, n: dict[str, Any]) -> bool:
        n = note_dict(n)
        origin = n["origin"]
        uid = self.principal.user_id
        kind = n.get("subject_kind")
        sid = n.get("subject_id")
        if origin.get("events_scope"):
            sc, camera, entity = self._events(), origin.get("camera_id"), str(origin.get("entity_id") or "")
            if entity.split(".", 1)[0] in ha_scope.ALARM_DOMAINS and entity in self._alarm_hidden():
                return False  # SCOPE-LISTS-2820: a rule's alert about the alarm, as in GET /rules/alerts
            if entity and entity in self._out_of_reach():
                return False  # PLACE-DENY-2830: an alert about a device in a denied place
            return sc.allows_row(camera, None) and (bool(camera) or sc.recorders is None or sc.allows_recorder(note_recorder(self.conn, n)))
        if kind == "camera":
            return self._events().allows_row(sid, None)
        if kind == "entity":
            return catalogued(self.conn, sid) and self._entity("devices.read", sid)
        if kind == "area":
            wide, floors = self._floors("devices.read")
            if wide:
                return True
            if not floors:
                return False
            if not sid:  # ALERTS-REACH-2820: several devices, and no name in the text: whoever may see one of them
                return any(catalogued(self.conn, e) and self._entity("devices.read", e) for e in (origin.get("entity_ids") or [])[:200])
            rows = self.conn.execute("SELECT entity_id FROM ha_entities WHERE area_id = ? AND removed_at IS NULL AND disabled = 0 AND hidden = 0", (sid,)).fetchall()
            return any(self._entity("devices.read", r["entity_id"]) for r in rows)
        if kind == "alarm_panel":
            return self._entity("alarm.view", sid, own=True)
        if kind == "door":
            return self._allowed("access.read")
        if kind == "automation":
            return self._automation(str(sid or ""), origin)
        if kind == "schedule":
            if origin.get("owner_user_id") == uid:
                return True
            wide, floors = self._floors("schedule.view")
            if wide or (floors.everywhere and not origin.get("entity_ids")):
                return True
            return any(self._entity("schedule.view", e) for e in (origin.get("entity_ids") or [])[:50])
        if kind == "bulk_job":
            return n.get("initiator_user_id") == uid
        if kind == "system":
            return self._allowed("system.configure") and self._recorder(n, "system.configure") and notify_shared.left(n, self._denied_of(n))
        if kind == "safety_link":  # SAFETY-LINK-SHIFT-2870
            from . import safety_link

            return safety_link.can_see(self.conn, uid, n, self._allowed("system.configure"))
        if kind == "scenario":  # XSCENARIO109-295: exactly the audience the engine resolved for this row (detailed rows only to full readers)
            return uid in ((origin.get("to") or [])[:200])
        if kind == "ticket":  # CR-038: exactly who may see the ticket (services/tickets/access.visible - module on, place, department)
            from .tickets import notify_bridge

            return notify_bridge.can_see(self.conn, self.principal, sid)
        if kind == "ticket_intake":  # INTAKE-URGENT-MANAGERS-2820: exactly who may approve the waiting request
            from .tickets import intake_managers

            return intake_managers.can_see(self.conn, self.principal, sid)
        if kind == "rfq":  # TKRFQ5: exactly who may see the request (services/tickets/rfq.visible - module on, place, department, creator / owner)
            from .tickets import rfq_notify

            return rfq_notify.can_see(self.conn, self.principal, sid)
        if kind == "energy_bills":  # ELECBILL77: holders of energy.bills (installation scope) - the same permission as the bills screen
            return self._allowed("energy.bills")
        if kind == "meter":  # METER-CONTROL-SERVER-2780: energy.view (installation scope), the permission of the meter control page itself
            return self._allowed("energy.view")
        if kind == "water_bills":  # DATA-RULES-2540 (D-05): holders of water.bills (installation scope), only while the water module is on
            from . import water_alerts

            return water_alerts.module_on(self.conn) and self._allowed("water.bills")
        if kind == "access_denied":  # DENYALERT133-295: access.external.grant on THE station of the refused attempt (the approvers of that door)
            sid = origin.get("station_id") or sid
            return bool(sid) and authorize(self.conn, self.principal, "access.external.grant", (STATION, str(sid))).allowed
        if kind == "access_visitor":  # EXTERNALBUILD-297: the host who invited the visitor, nobody else
            return bool(origin.get("host_user_id")) and origin.get("host_user_id") == uid
        if kind == "maintenance":  # CR-MAINT215: exactly who may see the task (module on, maintenance.view on its place)
            from .maintenance import access as maintenance_access

            return maintenance_access.can_see_task(self.conn, self.principal, sid)
        if kind == "calendar_event":  # CAL-ATTENDEES-2343: the attendee himself, while the calendars module is on
            from .calendar import attendee_notices

            return attendee_notices.can_see(self.conn, self.principal, n)
        if kind == "notice":  # NOTICEPUSH-295: the notice's audience, or a notice manager (the sent item in the deliveries screen)
            from .notices import push as notice_push

            return notice_push.can_see(self.conn, self.principal, sid)
        if kind == "generator":
            return self._allowed("generator.view")  # CR-031: the generator's alerts reach holders of generator.view only
        if kind == "elevator":  # CR-INFRA-ELEVATORS 2.8.0: devices.read on the sensor of THIS notification's own state (D3, review H1)
            from . import elevators

            src = str(n.get("source") or "")
            role = src.split(".", 1)[1] if src.startswith("elevator.") else None
            return elevators.visible_to(self.conn, lambda eid: self._entity("devices.read", eid), sid, role)
        if kind == "temperature":  # CR-INFRA-TEMPERATURE 2.9.1: devices.read on the unit's temperature sensor (and the door sensor, when linked)
            from . import temperature_access

            return temperature_access.visible_to(self.conn, lambda eid: self._entity("devices.read", eid), sid)
        if kind == "water":  # CR-WATER78 slice 2: water.view on the meter (floor-scoped by its entity, owner Q5), only while the module is on
            from . import water_alerts, water_meters

            if not water_alerts.module_on(self.conn) or not sid:
                return False
            reach = self._cache.get("water_reach")
            if reach is None:
                reach = self._cache["water_reach"] = water_meters.Reach(self.conn, self.principal)
            row = self.conn.execute("SELECT source_ref FROM water_meters WHERE id = ?", (sid,)).fetchone()
            return row is not None and reach.sees(row)
        if kind == "incident":  # CR-LIVEEVENT100: exactly who may read the incident - events.read at its floor (installation without one)
            fid = origin.get("floor_id")
            return self._allowed("events.read", ("floor", str(fid)) if fid else INSTALLATION) and sid not in self._closed_incidents()
        if kind == "session":
            if str(n.get("source") or "") == "security.lockout":
                return self._allowed("system.configure")  # administrators ONLY: the locked-out account is not told (and cannot acknowledge it)
            return sid == uid
        return False

    def can_ack(self, n: dict[str, Any]) -> bool:
        """`_may_ack`, or the person was told as part of a shift (SHIFT-ALERT-2820): whoever is woken to handle an alert may take it."""
        if self._may_ack(n):
            return True
        from .shifts.alerts import was_told

        return was_told(self.conn, dict(n).get("id"), self.principal.user_id) and self.can_see(n)

    def _may_ack(self, n: dict[str, Any]) -> bool:
        """Acknowledge (shared): events.ack for camera / rule rows, alarm.view for alarm and safety rows, the recipient itself
        for personal rows; any other visible row may be acknowledged by a recipient. Always requires visibility."""
        n = note_dict(n)
        if not self.can_see(n):
            return False
        origin = n["origin"]
        kind = n.get("subject_kind")
        if origin.get("events_scope") or kind == "camera":
            cam = origin.get("camera_id") if origin.get("events_scope") else n.get("subject_id")
            return authorize(self.conn, self.principal, "events.ack", ("camera", cam) if cam else INSTALLATION).allowed
        if kind == "alarm_panel":
            return self._entity("alarm.view", n.get("subject_id"), own=True)
        if kind == "incident":  # CR-LIVEEVENT100: the same right as the incident's own acknowledge
            fid = origin.get("floor_id")
            return self._allowed("events.ack", ("floor", str(fid)) if fid else INSTALLATION)
        if kind == "safety_link":  # whoever is woken by it may take it
            return True
        if n.get("category") == "safety":
            return self._entity("alarm.view", n.get("subject_id")) if kind == "entity" else self._allowed("alarm.view")
        return True

    def door(self, n: dict[str, Any]) -> dict[str, Any] | None:
        """A doorbell row's deep-link target for "פתח דלת": {id, name, can_open}. can_open = the caller may use the existing
        release path (access.doors.open at installation scope - WXPERM; a custom role's legacy access.release counts through
        rbac.LEGACY_PERMISSIONS) - it only decides whether the in-app confirmation is offered;
        the confirmation itself calls that route, which checks it again. Never a token, never an action."""
        n = note_dict(n)
        if n.get("source") != "door.ring" or n.get("subject_kind") != "door" or not n.get("subject_id"):
            return None
        params = n.get("params") or {}
        return {"id": str(n["subject_id"]), "name": str(params.get("name") or params.get("place") or ""), "can_open": self._allowed("access.doors.open")}
