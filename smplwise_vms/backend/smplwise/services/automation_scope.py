"""CR-017: who sees and who may change what - the permission and scope layer of automations, scenes and scripts
(docs/architecture/AUTOMATIONS_API.md §3.2, CR §7, §9.2).

`Ctx` is the per-request context (settings, mirrored entities classified once, the caller's reach per permission, the write state).
`Access` holds the caller's reach for each permission (a placement rule per TARGET entity: services/ha_scope.py; HA areas are never a scope).
VISIBILITY comes first and is decided by the item's ACTION targets (scenes and scripts an automation calls count through their own members); with
no target by its trigger entities; with neither only installation-wide viewers see it. Trigger and condition entities outside the caller's reach never
hide an item - they are shown by name and locked for that caller (the model's `editable_entity`). CHANGE needs the right permission at every target of the
old AND the new content, control there (`ha_scope.control_allowed`) and, for every sensitive step, THE SAME GRANT MANUAL CONTROL NEEDS at that entity (owner
decision 6ג: `alarm.arm`, `alarm.disarm`, `door.unlock`, the lock / door / siren control classes) - there is no separate "sensitive content" permission.
The writes (services/automation_ops.py) reuse these rule functions, so a right shown is a right enforced."""
from __future__ import annotations

import contextvars
import json
import sqlite3
from typing import Any

from ..db import get_setting
from ..i18n import CATALOGUE, t
from ..rbac import Principal, bindings_of
from . import automation_draft as drafts
from . import automation_model as model
from . import automation_policy as pol
from . import automation_transport as tr
from . import devices as dsvc
from . import ha_scope

MANAGE, SCENE_MANAGE = "automation.manage", "scene.manage"
SCRIPT_RUN, SCRIPT_MANAGE, CODE_VIEW = "script.run", "script.manage", "automation.code_view"
MANAGE_OF = {"automation": MANAGE, "script": SCRIPT_MANAGE, "scene": SCENE_MANAGE}
# owner decision 2026-10-01 (CR-017 1b): there is NO view-only access to automations - whoever may not edit and save them may not see them at all (list, detail, runs,
# trace, versions, review, templates, catalog, trash, notifications). A scene or a script is seen by who may activate / run / manage it.
VIEW_PERMS = {"automation": (MANAGE,), "script": (SCRIPT_RUN, SCRIPT_MANAGE), "scene": (SCENE_MANAGE,)}
PERMS = (MANAGE, SCENE_MANAGE, SCRIPT_RUN, SCRIPT_MANAGE, CODE_VIEW, "devices.read", "entity.state.read", "ha.entity.control", "devices.control", "door.unlock",
         "alarm.view", "alarm.arm", "alarm.disarm", "alarm.bypass", "system.configure")  # alarm.bypass: CD3-22
EFFECT_DEPTH = 3

REASON_MESSAGES = {
    "no_permission": "אין לך הרשאה לנהל את ההתקנים של הפריט הזה.",
    "entity_not_controllable": "אין לך הרשאת שליטה בהתקן.",
    "grant_required": "אין לך הרשאה לפעולה הרגישה.",
    "yaml_managed": "מוגדרת בקובץ תצורה – לצפייה בלבד",
    "no_config_id": "לפריט אין מזהה תצורה – לצפייה בלבד",
    "integration_scene": "סצנה של התקן – אפשר רק להפעיל",
    "masked_values": "הפריט כולל ערכים חסויים; ערכו אותו בתשתית המערכת.",
    "config_api_unavailable": "עריכת אוטומציות אינה זמינה כרגע.",
    "bridge_unavailable": "נדרש עדכון או צימוד של רכיב החיבור כדי לשמור אוטומציות.",
    "delegation_off": "שמירה דורשת מנהל",
    "feature_disabled": "האוטומציות כבויות בהגדרות המערכת.",
    "ha_unavailable": "תשתית המערכת אינה זמינה כרגע.",
    "unsupported_content": "הפריט כולל תוכן שהמערכת אינה מציגה במלואו.",
}
# I18N-BACKEND-2490 (third pass): each message a `Msg` (`ascope.reason.<code>`, services/automation_scope_text.py) whose string value is the
# Hebrew above, byte for byte; the routes render it in the reader's language
from . import automation_scope_text  # noqa: E402,F401 - registers `ascope.*` and `sched.*`

REASON_MESSAGES = {k: (t(f"ascope.reason.{k}") if CATALOGUE.get(f"ascope.reason.{k}", {}).get("he") == v else v) for k, v in REASON_MESSAGES.items()}
WRITE_BLOCK_REASON = {"feature_disabled": "feature_disabled", "ha_unavailable": "ha_unavailable", "config_api_unavailable": "config_api_unavailable", "bridge_missing": "bridge_unavailable",
                      "bridge_unpaired": "bridge_unavailable", "bridge_too_old": "bridge_unavailable", "authoring_blocked": "config_api_unavailable", "delegation_off": "delegation_off"}


def reason(code: str, entity_id: str | None = None, message: str | None = None, **extra: Any) -> dict[str, Any]:
    out: dict[str, Any] = {"code": code, "message": message or REASON_MESSAGES.get(code, code)}
    if entity_id:
        out["entity_id"] = entity_id
    out.update(extra)
    return out


# ---------------------------------------------------------------- access

class Access:
    """The caller's reach per permission, computed once per request (`ha_scope.visible_floors`)."""

    def __init__(self, conn: sqlite3.Connection, principal: Principal | None) -> None:
        self.conn, self.principal = conn, principal
        self.reach: dict[str, tuple[bool, set[str]]] = {}
        if principal is not None:
            self.reach = {p: ha_scope.visible_floors(conn, principal, p) for p in PERMS}
        self._placed: dict | None = None
        self._own: dict | None = None
        self._reaches = None

    def wide(self, perm: str) -> bool:
        return bool(self.reach.get(perm, (False, set()))[0])

    def whole(self, perm: str) -> bool:
        """PLACE-DENY-2830: held on the installation, with or without a denied place: what an item that names no device asks. `wide` stays
        the question of an item whose devices are not known."""
        wide, floors = self.reach.get(perm, (False, set()))
        return bool(wide or getattr(floors, "everywhere", False))

    def holds_trashed(self, perm: str, entities_json: str | None) -> bool:
        """PLACE-DENY-2830: held on the installation, and no device of the deleted item stands in a denied place."""
        ids = [e["entity_id"] for e in json.loads(entities_json or "[]") if isinstance(e, dict)]
        return self.whole(perm) and all(self.allowed(perm, e) for e in ids)

    def anywhere(self, perm: str) -> bool:
        wide, floors = self.reach.get(perm, (False, set()))
        return bool(wide or floors)

    def any_of(self, perms: tuple[str, ...]) -> bool:
        return any(self.anywhere(p) for p in perms)

    def placed(self) -> dict:
        if self._placed is None:
            self._placed = ha_scope.placements(self.conn)
        return self._placed

    def own_placed(self) -> dict:
        if self._own is None:
            self._own = ha_scope.own_placements(self.conn)
        return self._own

    def allowed(self, perm: str, entity_id: str, *, own: bool = False) -> bool:
        wide, floors = self.reach.get(perm, (False, set()))
        if wide:
            return True
        if not floors:
            return False
        return ha_scope.entity_visible(False, floors, self.own_placed() if own else self.placed(), entity_id)

    def denies(self, perm: str) -> bool:
        """PLACE-DENY-2830: a deny on a place narrows this permission, whichever way it was given."""
        wide, floors = self.reach.get(perm, (False, set()))
        return not wide and any(getattr(floors, k, None) for k in ("everywhere", "denied", "mapped_out"))

    def barred(self, perm: str, entity_id: str) -> bool:
        return ha_scope.barred(self.reach.get(perm, (False, set()))[1], self.placed(), entity_id)

    def any_allowed(self, perms: tuple[str, ...], entity_id: str) -> bool:
        return any(self.allowed(p, entity_id) for p in perms)

    def control(self, entity_id: str) -> bool:
        """ha_scope.control_allowed as a predicate on this request's reach (ha.entity.control at the entity, or devices.control for the everyday
        domains it can reach)."""
        if self.allowed("ha.entity.control", entity_id):
            return True
        if self._reaches is None:
            self._reaches = ha_scope.devices_control_reaches_checker(self.conn)
        return self._reaches(entity_id) and self.allowed("devices.control", entity_id)

    def can_read_state(self, entity_id: str) -> bool:
        return self.allowed("entity.state.read", entity_id) or self.allowed("devices.read", entity_id)


# ---------------------------------------------------------------- context

_ENTITY_COLS = ("entity_id, name, original_name, domain, device_class, unit, supported_features, state, attributes_json, available, platform, unique_id, "
                "area_id, area_name, ha_floor_id, ha_floor_name, removed_at, last_changed")


class Ctx:
    """Per-request facts: settings, entities (batched), the caller's reach, the write state. `principal` may be None (the mirror classifies for
    its audit rows without a caller)."""

    def __init__(self, conn: sqlite3.Connection, principal: Principal | None) -> None:
        from ..routers.settings import read_settings

        self.conn, self.principal = conn, principal
        self.cfg = read_settings(conn)
        self.tz_name: str = self.cfg["time.zone"]
        self.shabbat_sensor: str = self.cfg["schedules.shabbat_sensor"] or ""
        self.notify_targets: tuple[str, ...] = tuple(self.cfg["automations.notify_targets"])
        self.limits: dict[str, int] = self.cfg["automations.limits"]
        self._entities: dict[str, dict[str, Any] | None] = {}
        self._access: Access | None = None
        self._door_layer: set[str] | None = None
        self._ha_admin: bool | None = None
        self._scheduler_present: bool | None = None
        self._device_names: dict[str, str | None] = {}
        self._alarm_controls: set[str] | None = None
        self._alarm_controls_unknown = False

    @property
    def access(self) -> Access:
        if self._access is None:
            self._access = Access(self.conn, self.principal)
        return self._access

    # -- entities

    def preload(self, entity_ids: list[str]) -> None:
        need = [e for e in dict.fromkeys(entity_ids) if e and e not in self._entities]
        for i in range(0, len(need), 400):
            chunk = need[i:i + 400]
            rows = self.conn.execute(f"SELECT {_ENTITY_COLS} FROM ha_entities WHERE entity_id IN ({','.join('?' * len(chunk))})", chunk).fetchall()
            for r in rows:
                self._entities[r["entity_id"]] = self._info(r)
            for e in chunk:
                self._entities.setdefault(e, None)

    def _info(self, r: sqlite3.Row) -> dict[str, Any] | None:
        if r["removed_at"]:
            return None
        try:
            attrs = json.loads(r["attributes_json"] or "{}")
        except ValueError:
            attrs = {}
        return {"entity_id": r["entity_id"], "name": r["name"] or attrs.get("friendly_name") or r["original_name"] or r["entity_id"], "domain": r["domain"], "device_class": r["device_class"],
                "state": r["state"], "attributes": attrs, "available": bool(r["available"]) and r["state"] not in ("unavailable", None), "platform": r["platform"], "unique_id": r["unique_id"],
                "area_id": r["area_id"], "area_name": r["area_name"], "floor_id": r["ha_floor_id"], "floor_name": r["ha_floor_name"], "last_changed": r["last_changed"]}

    def entity(self, entity_id: str) -> dict[str, Any] | None:
        if entity_id not in self._entities:
            self.preload([entity_id])
        return self._entities.get(entity_id)

    def name_of(self, entity_id: str) -> str:
        info = self.entity(entity_id)
        return info["name"] if info else entity_id

    def door_layer(self) -> set[str]:
        if self._door_layer is None:
            self._door_layer = {r[0] for r in self.conn.execute("SELECT resource_id FROM map_anchors WHERE resource_type = 'ha_entity' AND layer_id = ? AND effective_to IS NULL", (dsvc.DOOR_LAYER,)).fetchall()}
        return self._door_layer

    def alarm_control(self, entity_id: str) -> bool:
        """FIX-AUTOMATION3-2571 (VD3-03): a control the alarm section owns (a zone's bypass switch / select, an unpaired bypass-like control, an
        override target - services/alarm.managed_controls; panels are judged as panels). Read once per request; unreadable = not known here (the
        alarm discovery has no rows to pair)."""
        if entity_id.split(".", 1)[0] not in ("switch", "select"):
            return False
        if self._alarm_controls is None:
            from . import alarm as alarm_svc

            try:
                self._alarm_controls = {e for e in alarm_svc.managed_controls(self.conn) if not e.startswith("alarm_control_panel.")}
            except Exception:  # noqa: BLE001 - VD4-07: an alarm discovery that cannot be read fails CLOSED: every switch / select counts
                self._alarm_controls_unknown = True
                self._alarm_controls = set()
        return self._alarm_controls_unknown or entity_id in self._alarm_controls

    def registry_entity(self, registry_id: Any) -> str | None:
        """VD4-07: the entity id a device action names by its entity-registry id (or by its entity id), from the mirror; None = not known."""
        if not isinstance(registry_id, str) or not registry_id:
            return None
        if pol.ENTITY_RE.match(registry_id):
            return registry_id
        row = self.conn.execute("SELECT entity_id FROM ha_entities WHERE registry_id = ? AND removed_at IS NULL", (registry_id,)).fetchone()
        return row["entity_id"] if row is not None else None

    def device_entities(self, device_id: Any) -> list[str]:
        if not isinstance(device_id, str) or not device_id:
            return []
        return [r[0] for r in self.conn.execute("SELECT entity_id FROM ha_entities WHERE device_id = ? AND removed_at IS NULL", (device_id,)).fetchall()]

    def door_cover(self, entity_id: str) -> bool:
        if not entity_id.startswith("cover."):
            return False
        info = self.entity(entity_id)
        return bool(entity_id in self.door_layer() or (info and (info["device_class"] or "") in dsvc.DOOR_COVER_CLASSES))

    def entity_class(self, entity_id: str) -> str | None:
        """The sensitive class of an entity as the client names it: alarm / lock / siren, or a door-class cover's own class (door / gate / garage)."""
        domain = entity_id.split(".", 1)[0]
        if domain == "alarm_control_panel":
            return "alarm"
        if domain in ("lock", "siren"):
            return domain
        if domain == "cover" and self.door_cover(entity_id):
            dc = (self.entity(entity_id) or {}).get("device_class") or ""
            return dc if dc in ("door", "gate", "garage") else "door"
        return None

    def sens_class(self, action: str, entity_id: str) -> str | None:
        return pol.sensitive_class_of(action, self.entity_class(entity_id))

    # -- the caller

    @property
    def ha_admin(self) -> bool:
        """Whether the caller is an HA administrator (the directory the bridge pushes every minute): decides who may save without the delegation switch."""
        if self._ha_admin is None:
            row = self.conn.execute("SELECT is_admin FROM ha_users WHERE id = ?", (self.principal.user_id,)).fetchone() if self.principal is not None else None
            self._ha_admin = bool(row and row["is_admin"])
        return self._ha_admin

    @property
    def delegation_on(self) -> bool:
        return (get_setting(self.conn, "bridge.delegated_authoring") or "false") == "true"

    def delegation_changed_at(self) -> str | None:
        return get_setting(self.conn, "bridge.delegation_changed_at") or None

    def code_view_allowed(self) -> bool:
        """The permission anywhere AND at least one of the caller's roles in the setting `automations.code_view_roles` (the toggle is shown to nobody else)."""
        if self.principal is None or not self.access.anywhere(CODE_VIEW):
            return False
        roles = set(self.cfg["automations.code_view_roles"])
        return any(b["role_id"] in roles for b in bindings_of(self.conn, self.principal) if b["effect"] == "allow")

    def scheduler_present(self) -> bool:
        if self._scheduler_present is None:
            row = self.conn.execute("SELECT 1 FROM ha_entities WHERE platform = 'scheduler' AND removed_at IS NULL LIMIT 1").fetchone()
            self._scheduler_present = row is not None
        return self._scheduler_present

    # -- write state

    def write_block(self) -> str | None:
        """Why the caller cannot save right now (feature / HA / bridge / delegation), None = may."""
        block = tr.write_block(self.conn, self.cfg)
        if block:
            return block
        if self.principal is not None and not self.ha_admin and not self.delegation_on:
            return "delegation_off"
        return None

    def allowed_actions(self) -> list[str]:
        """The services the builder may type: the closed device list plus the notify targets the administrator approved."""
        return [*pol.DEFAULT_ALLOWED_ACTIONS, *self.notify_targets]

    def notify_name(self, action: str) -> str | None:
        return action.split(".", 1)[1].replace("_", " ") if action in self.notify_targets else None

    def model_ctx(self, *, code_view: bool, scoped: bool = True, names_scoped: bool = False) -> model.ModelContext:
        """The model's context for this caller. `names_scoped`: an entity the caller may not read is named by its id (a preview of a DRAFT never tells a caller
        the name of a device outside their reach). `code_view` decides whether a template's text travels in its locked block."""
        name_of = (lambda e: self.name_of(e) if self.access.can_read_state(e) else e) if (names_scoped and self.principal is not None) else self.name_of
        return model.ModelContext(names=name_of, notify_name=self.notify_name, device_name=self.device_name, shabbat_sensor=self.shabbat_sensor or None, allowed_actions=self.allowed_actions(),
                                  template_text=code_view, wall_buttons=self.wall_buttons, presence_entity=self.presence_entity,
                                  presence_sensors=self.presence_sensors)

    # KAV079-295: the two model switches of the editors' extension (both default off / empty)
    @property
    def wall_buttons(self) -> bool:
        return self.cfg.get("automations.wall_buttons_editable") == "true"

    @property
    def presence_sensors(self) -> tuple[str, ...]:
        """BUILDING-PRESENCE-2271: the presence sensors the owner tagged (empty = the cockpit's building-presence blocks do not exist)."""
        from . import building_presence as bp

        return tuple(bp.tagged_ids(self.conn)) if bp.is_enabled(self.conn) else ()  # PRESENCE-2280: master switch off = not offered

    @property
    def presence_entity(self) -> str | None:
        return (self.cfg.get("automations.presence_entity") or "") or None

    def device_name(self, device_id: str) -> str | None:
        """The name of a Home Assistant device (a wall switch a `device` trigger belongs to) from the mirror, for the label of its locked block."""
        if device_id not in self._device_names:
            from . import ha_naming

            # HA-2026-11-COMPAT-2404: a child device (one gang of a multi-gang switch) is named with its parent
            row = self.conn.execute("SELECT d.device_id, d.name, d.name_by_user, d.parent_device_id, d.next_name_part, p.device_id AS p_id, p.name AS p_name, "
                                    "p.name_by_user AS p_name_by_user FROM ha_devices d LEFT JOIN ha_devices p ON p.device_id = d.parent_device_id AND p.removed_at IS NULL "
                                    "WHERE d.device_id = ? AND d.removed_at IS NULL", (device_id,)).fetchone()
            self._device_names[device_id] = (ha_naming.mirror_row_label(row) or None) if row else None
        return self._device_names[device_id]

    def scope_info(self) -> dict[str, Any]:
        """The caller's reach for the authoring permissions, explicit: `installation` = at least one of them holds for the whole installation, `scoped` = the
        caller works inside floors only (never both), `floors` = those floors (Arx floors; the placements decide which devices are in them - Home Assistant's own
        areas are never a scope), `areas` is always empty (kept for clients that read it)."""
        a = self.access
        perms = (MANAGE, SCENE_MANAGE, SCRIPT_RUN, SCRIPT_MANAGE)
        wide = any(a.whole(p) for p in perms)
        ids: set[str] = set()
        for p in perms:
            ids |= set(a.reach.get(p, (False, set()))[1])
        floors: list[dict[str, str]] = []
        if ids and not wide:
            rows = self.conn.execute(f"SELECT id, name FROM floors WHERE id IN ({','.join('?' * len(ids))}) AND deleted_at IS NULL ORDER BY level, sort_order, name", sorted(ids)).fetchall()
            floors = [{"id": r["id"], "name": r["name"]} for r in rows]
        return {"installation": wide, "scoped": bool(not wide and ids), "floors": floors, "areas": []}

    def can_watch(self, entity_id: str) -> bool:
        """Whether the caller may see the entity a trigger or condition watches (else the block is a locked view for them)."""
        return self.access.can_read_state(entity_id) if self.principal is not None else True


# ---------------------------------------------------------------- facts of an item

def facts_of(ctx: Ctx, kind: str, rd: dict[str, Any], *, entity_id: str | None = None, depth: int = 0) -> dict[str, Any]:
    """What the rules need to know about a READ item (`automation_draft.read`): its device targets (scenes and scripts it calls expanded through their own
    members, depth 3), the references it makes to other items, the sensitive steps (one per device a typed step drives), the locked blocks and the entities
    its triggers and conditions watch."""
    f: dict[str, Any] = {"targets": [], "refs": [], "steps": [], "locked": [], "unknown_effects": False, "trigger_entities": [], "condition_entities": [],
                         "locked_count": rd.get("locked_count", 0), "unsupported": bool(rd.get("unsupported")), "masked": bool(rd.get("masked"))}
    d = rd["draft"]
    if kind == "scene":
        for m in d["members"]:
            f["targets"].append(m["entity_id"])
            f["steps"].extend(member_steps(ctx, m["entity_id"], m["state"]))  # VD3-10: a script / group member by what it runs
        return _finish(ctx, f)
    if "use_blueprint" in (rd.get("extras") or []) or (isinstance(rd.get("config"), dict) and "use_blueprint" in rd["config"]):
        # VD4-01: an item made from a blueprint keeps its triggers and actions in the blueprint file, which Arx cannot read - it may do
        # anything: unknown effects and a sensitive step of unknown target (the strongest rights, the confirmation, both step-ups)
        f["unknown_effects"] = True
        f["steps"].append({"path": "use_blueprint", "action": None, "entity_id": "", "role": "locked", "sens": "locked"})
        f["steps"].extend([_unknown_step("use_blueprint", "alarm_control_panel.alarm_disarm"), _unknown_step("use_blueprint", "lock.unlock")])
    f["trigger_entities"] = model.trigger_entities(d) if kind == "automation" else []
    f["condition_entities"] = model.condition_entities(d) if kind == "automation" else []
    for w in model.walk_draft(d):
        b = w.block
        if w.section != "action":
            continue
        if b.get("kind") == "typed" and b.get("type") == "service":
            role = b["role"]
            if role == "device":
                for e in b["entity_ids"]:
                    cls = pol.sensitive_class_of(b["action"], ctx.entity_class(e))
                    if e.startswith("group."):
                        # VD4-07: Home Assistant expands a group: each member is judged (unreadable = unknown); the group stays a target
                        members, unreadable = _expand_groups(ctx, [e])
                        for m in members:
                            if ctx.alarm_control(m):
                                f["steps"].append(alarm_control_step(w.path, b["action"], m))
                            elif pol.sensitive_class_of(b["action"], ctx.entity_class(m)):
                                f["steps"].append({"path": w.path, "action": b["action"], "entity_id": m, "role": "device",
                                                   "sens": pol.sensitive_class_of(b["action"], ctx.entity_class(m))})
                        if unreadable and pol.SENSITIVE_ACTION_RE.match(b["action"]):
                            f["steps"].append(_unknown_step(w.path, b["action"]))
                        elif unreadable and b["action"].split(".", 1)[0] in ("switch", "select"):
                            f["steps"].append({**alarm_control_step(w.path, b["action"], ""), "unknown_target": True})
                    if ctx.alarm_control(e):
                        f["steps"].append(alarm_control_step(w.path, b["action"], e))  # VD3-03
                    else:
                        f["steps"].append({"path": w.path, "action": b["action"], "entity_id": e, "role": "device", "sens": cls})
                    if e not in f["targets"]:
                        f["targets"].append(e)
            elif role in ("scene", "script", "automation"):
                for e in b["entity_ids"]:
                    f["refs"].append({"role": role, "entity_id": e, "action": b.get("action")})
        elif b.get("kind") == "locked":
            f["locked"].append({"path": w.path, "fingerprint": b["fingerprint"], "reason": b["reason"], "sensitive": bool(b.get("sensitive")), "effects": b.get("effects")})
            if b.get("effects") == "unknown":
                f["unknown_effects"] = True
            elif isinstance(b.get("effects"), list):
                for e in b["effects"]:
                    if e not in f["targets"] and pol.ENTITY_RE.match(str(e)):
                        f["targets"].append(e)
            f["refs"].extend(r for r in locked_calls(b.get("raw")) if r not in f["refs"])  # CD3-21: a locked call is still a call
            sens = locked_sensitive_steps(ctx, b, w.path)
            if b.get("sensitive") or sens:
                f["steps"].append({"path": w.path, "action": None, "entity_id": "", "role": "locked", "sens": "locked"})
            f["steps"].extend(sens)
    return _finish(ctx, f, entity_id=entity_id, depth=depth, draft=d)


# ---------------------------------------------------------------- FIX-AUTOMATION3-2571: what a locked (not typed) step does

_LOCK_DEVICE_ACTION = {"lock": "lock.unlock", "alarm_control_panel": "alarm_control_panel.alarm_disarm"}  # the strictest manual action of the domain


def _unknown_step(path: str, action: str) -> dict[str, Any]:
    """A sensitive step whose entities cannot be known statically (CD3-19 / CD3-20): judged by the fail-closed rule (`grant_reasons`)."""
    return {"path": path, "action": action, "entity_id": "", "role": "device", "sens": pol.sensitive_class_of(action) or "alarm", "unknown_target": True}


_STEPS_DEPTH = 40
_TOO_DEEP = "__arx_too_deep__"
_SKIP_KEYS = frozenset({"data", "target", "variables", "response_variable", "fields", "metadata", "entity_id"})


def _steps_in(raw: Any, depth: int = 0) -> list[dict[str, Any]]:
    """FIX-AUTOMATION3-2571 (VD3-01): a locked block may be a container (`parallel`, `sequence`, a `choose` / `if` / `repeat` that is not typed):
    the block itself and every step nested in it, at any depth (bounded), never the inside of a step's own `data` / `target`."""
    if depth > _STEPS_DEPTH:
        return [{_TOO_DEEP: True}]  # VD4-06: deeper than the bound = unknown (never "nothing")
    out: list[dict[str, Any]] = []
    if isinstance(raw, list):
        for x in raw:
            out.extend(_steps_in(x, depth + 1))
    elif isinstance(raw, dict):
        out.append(raw)
        for k, v in raw.items():
            if k not in _SKIP_KEYS and isinstance(v, (list, dict)):
                out.extend(_steps_in(v, depth + 1))
    return out


def _not_a_step(raw: dict[str, Any]) -> bool:
    """A condition or a trigger nested in a locked container (a device condition / trigger also names `device_id` / `domain` / `type`)."""
    return "condition" in raw or "trigger" in raw or "platform" in raw


def locked_sensitive_steps(ctx: Ctx, b: dict[str, Any], path: str) -> list[dict[str, Any]]:
    """The sensitive steps of a locked block and of every step nested in it (`_step_sensitive`)."""
    out: list[dict[str, Any]] = []
    for i, raw in enumerate(_steps_in(b.get("raw"))):
        out.extend(_step_sensitive(ctx, raw, path, b.get("reason") if i == 0 else None))
    return out


def _step_sensitive(ctx: Ctx, raw: dict[str, Any], path: str, reason: str | None) -> list[dict[str, Any]]:
    """CD3-20: the sensitive steps of a block the builder cannot type, each judged as the same manual action (`grant_reasons`):
    - an alarm / lock / siren service (a disarm with a stored code, `lock.open`, a bypass arming, `alarm_trigger` ...): one step per entity it
      can act on (CD3-19: `target`, top-level `entity_id`, `data.entity_id` together); a target that is not a literal entity list is unknown;
    - a device action on a lock / an alarm panel (its entity is a registry id): unknown, as the domain's strictest action;
    - a service whose NAME is a template (`service_template`, `{{ ... }}`): unknown, as a disarm and as an unlock;
    - `scene.apply` with literal `entities`: each sensitive member as a scene member (CD2-02), else unknown.
    `unknown_target` steps need the strongest rights installation-wide (the scene_members_unknown rule of VD2-01)."""
    if raw.get(_TOO_DEEP):
        return [_unknown_step(path, "alarm_control_panel.alarm_disarm"), _unknown_step(path, "lock.unlock")]  # VD4-06
    if _not_a_step(raw):
        return []
    svc = model._service_of(raw)
    if reason == "device" or ("device_id" in raw and "domain" in raw and "type" in raw):
        return _device_action_steps(ctx, raw, path)
    if "service_template" in raw or (isinstance(svc, str) and pol.has_template(svc)) or (svc is not None and not isinstance(svc, str)):
        return [_unknown_step(path, "alarm_control_panel.alarm_disarm"), _unknown_step(path, "lock.unlock")]
    if not isinstance(svc, str):
        return []
    if svc == "scene.apply":
        ents = raw.get("data", {}).get("entities") if isinstance(raw.get("data"), dict) else None
        if not isinstance(ents, dict) or not all(isinstance(k, str) and pol.ENTITY_RE.match(k) for k in ents):
            return [_unknown_step(path, "alarm_control_panel.alarm_disarm"), _unknown_step(path, "lock.unlock")]
        out = []
        for e, st in ents.items():
            state = st.get("state") if isinstance(st, dict) else st
            out.extend({**st_, "path": path} for st_ in member_steps(ctx, e, state if isinstance(state, str) else None))
        return out
    raw_ids = model.step_entity_union(raw)
    if raw_ids is None and _is_call_service(svc):
        # VD4-02: a scene / script / automation call whose target is not a literal list (a template, an area / device / label / floor
        # selector, `all`) may run anything: unknown, the strongest rights and both step-ups
        return [_unknown_step(path, "alarm_control_panel.alarm_disarm"), _unknown_step(path, "lock.unlock")]
    if svc in _HA_GENERIC:
        # R6AD-09: Home Assistant forwards the generic service to each target's own domain - a siren, a door-class cover, a lock group are
        # judged as that domain's action (a scene / script / automation target is a call: `_step_calls`)
        verb = _HA_GENERIC[svc]
        out = []
        for e in raw_ids or []:
            dom = e.split(".", 1)[0]
            if dom in ("scene", "script", "automation"):
                continue
            state = ("closed" if dom == "cover" else "off") if verb == "turn_off" else None
            out.extend({**st_, "path": path} for st_ in member_steps(ctx, e, state))
        return out
    ids, unreadable = _expand_groups(ctx, raw_ids or [])  # VD4-07: Home Assistant expands a group target into its members
    if not pol.SENSITIVE_ACTION_RE.match(svc):
        out = [alarm_control_step(path, svc, e) for e in ids if ctx.alarm_control(e)]  # VD3-03
        if unreadable and svc.split(".", 1)[0] in ("switch", "select", "homeassistant", "input_boolean"):
            out.append({**alarm_control_step(path, svc, ""), "unknown_target": True})  # a group Arx cannot read may hold a bypass control
        return out
    if not ids or unreadable:
        step = _unknown_step(path, svc)
        if svc in READ_ONLY_LOCK_ACTIONS and raw_ids is None:
            step["lock_targets"] = _lock_targets(ctx, raw)  # AKUVOX-READONLY-2610 review round 3 (M2): what the read-only rule judges
        return [step]
    return [{"path": path, "action": svc, "entity_id": e, "role": "device", "sens": pol.sensitive_class_of(svc, ctx.entity_class(e)) or "alarm"} for e in ids]


def _lock_targets(ctx: Ctx, raw: dict[str, Any]) -> list[str] | None:
    """AKUVOX-READONLY-2610 review round 3 (M2): the lock entities a `lock.unlock` / `lock.open` whose target is not a literal entity list
    acts on, resolved through Arx's mirror of Home Assistant: `entity_id` in any letter case (HA lower-cases it) and `all` (every lock),
    `device_id` (the device's locks), `area_id` (the locks in the area, also through their device's area). None when it cannot be told
    statically: a template, a floor or label selector (labels of entities and devices are not mirrored), a target that is not a mapping, a
    mirror that cannot be read. Only the read-only rule uses it; the rights rule still treats the step as unknown."""
    places: list[dict[str, Any]] = [raw]
    for key in ("target", "data"):
        if key in raw:
            if not isinstance(raw[key], dict):
                return None
            places.append(raw[key])
    entities: set[str] = set()
    devices: set[str] = set()
    areas: set[str] = set()
    for place in places:
        if any(k in place for k in ("floor_id", "label_id")):
            return None
        for key, bucket in (("entity_id", entities), ("device_id", devices), ("area_id", areas)):
            if key not in place:
                continue
            value = place[key]
            for x in value if isinstance(value, list) else [value]:
                if not isinstance(x, str) or pol.has_template(x):
                    return None
                x = x.strip()
                if "," in x and key == "entity_id":  # HA accepts a comma-separated string
                    bucket.update(p.strip().lower() for p in x.split(",") if p.strip())
                else:
                    bucket.add(x.lower() if key == "entity_id" else x)
    out = {e for e in entities if e.startswith("lock.")}
    try:
        if "all" in entities:
            out |= {r[0] for r in ctx.conn.execute("SELECT entity_id FROM ha_entities WHERE domain = 'lock'").fetchall()}
        if devices:
            marks = ",".join("?" * len(devices))
            out |= {r[0] for r in ctx.conn.execute(f"SELECT entity_id FROM ha_entities WHERE domain = 'lock' AND device_id IN ({marks})",
                                                    sorted(devices)).fetchall()}
        if areas:
            marks = ",".join("?" * len(areas))
            out |= {r[0] for r in ctx.conn.execute(
                f"SELECT e.entity_id FROM ha_entities e LEFT JOIN ha_devices d ON d.device_id = e.device_id WHERE e.domain = 'lock' AND "
                f"(e.area_id IN ({marks}) OR (e.area_id IS NULL AND d.area_id IN ({marks})))", [*sorted(areas), *sorted(areas)]).fetchall()}
    except sqlite3.Error:
        return None
    return sorted(e.lower() for e in out if isinstance(e, str))


# VD4-02: the services that run another item's content (or switch an automation on)
_CALL_SERVICES = frozenset({"scene.turn_on", "script.turn_on", "script.toggle", "automation.trigger", "automation.turn_on", "automation.toggle",
                            "homeassistant.turn_on", "homeassistant.toggle"})


def _is_call_service(svc: str) -> bool:
    return svc in _CALL_SERVICES


def _expand_groups(ctx: Ctx, ids: list[str], depth: int = 0) -> tuple[list[str], bool]:
    """VD4-07: (the entities a target names with every `group.*` replaced by its members, bounded; whether a group could not be read)."""
    out: list[str] = []
    unreadable = False
    for e in ids:
        if not e.startswith("group."):
            out.append(e)
            continue
        members = ((ctx.entity(e) or {}).get("attributes") or {}).get("entity_id")
        if depth >= EFFECT_DEPTH or not isinstance(members, list):
            unreadable = True
            continue
        inner, unk = _expand_groups(ctx, [m for m in members if isinstance(m, str)], depth + 1)
        out.extend(inner)
        unreadable = unreadable or unk
    return list(dict.fromkeys(out)), unreadable


def _device_action_steps(ctx: Ctx, raw: dict[str, Any], path: str) -> list[dict[str, Any]]:
    """A device action (`{device_id, domain, type, entity_id: <registry id>}`), VD3-01 / VD4-07: its registry id is resolved through the mirror;
    a lock / an alarm panel is judged as the domain's strictest action at that entity, a switch / select that is an alarm-owned control as a
    zone bypass; what cannot be resolved is unknown (the strongest rights) for a lock / a panel, and for a switch / select of a device that
    has an alarm-owned control."""
    domain = str(raw.get("domain") or "")
    entity = ctx.registry_entity(raw.get("entity_id"))
    if domain in _LOCK_DEVICE_ACTION:
        action = _LOCK_DEVICE_ACTION[domain]
        if entity and entity.startswith(f"{domain}."):
            return [{"path": path, "action": action, "entity_id": entity, "role": "device", "sens": pol.sensitive_class_of(action) or "alarm"}]
        return [_unknown_step(path, action)]
    if domain in ("switch", "select"):
        if entity:
            return [alarm_control_step(path, f"{domain}.device_action", entity)] if ctx.alarm_control(entity) else []
        if any(ctx.alarm_control(e) for e in ctx.device_entities(raw.get("device_id"))):
            return [{**alarm_control_step(path, f"{domain}.device_action", ""), "unknown_target": True}]
    return []


def alarm_control_step(path: str, action: str, entity_id: str) -> dict[str, Any]:
    """FIX-AUTOMATION3-2571 (VD3-03): a step that drives a control the alarm section owns (a zone's bypass switch / select): sensitive, class
    `alarm`, judged as a zone bypass by hand - `alarm.bypass` at the control (`step_grants`), the remote channel's bypass rule, the confirmation
    and the `alarm.bypass` step-up. New content may not hold one at all (automation_ops `alarm_managed_control`)."""
    return {"path": path, "action": action, "entity_id": entity_id, "role": "device", "sens": "alarm", "alarm_control": True}


def locked_calls(raw: Any) -> list[dict[str, Any]]:
    """CD3-21 / VD3-01: the scenes / scripts / automations a locked block (and every step nested in it) calls with a literal target, as
    references - so the transitive check walks them like a typed call. A call whose target is not literal already makes the effects unknown."""
    out: list[dict[str, Any]] = []
    for st in _steps_in(raw):
        out.extend(r for r in _step_calls(st) if r not in out)
    return out


_HA_GENERIC = {"homeassistant.turn_on": "turn_on", "homeassistant.toggle": "toggle", "homeassistant.turn_off": "turn_off"}


def _step_calls(raw: dict[str, Any]) -> list[dict[str, Any]]:
    """One step's calls: `scene.turn_on`, `script.turn_on|turn_off|toggle`, a script's own service, `automation.trigger|turn_on|turn_off|toggle`,
    the `scene:` shorthand, and (VD3-01) the generic `homeassistant.turn_on|toggle|turn_off` of a scene / script / automation - each as the
    domain's own call."""
    if _not_a_step(raw):
        return []
    if isinstance(raw.get("scene"), str) and model._service_of(raw) is None:
        return [{"role": "scene", "entity_id": raw["scene"], "action": "scene.turn_on"}] if raw["scene"].startswith("scene.") else []
    svc = model._service_of(raw)
    if not isinstance(svc, str) or pol.has_template(svc) or "." not in svc:
        return []
    if svc in _HA_GENERIC:
        verb = _HA_GENERIC[svc]
        found = []
        for e in model.step_entity_union(raw) or []:
            dom = e.split(".", 1)[0]
            if dom == "scene" and verb != "turn_off":
                found.append({"role": "scene", "entity_id": e, "action": "scene.turn_on"})
            elif dom in ("script", "automation"):
                found.append({"role": dom, "entity_id": e, "action": f"{dom}.{verb}"})
        return found
    domain, name = svc.split(".", 1)
    if domain == "script" and name not in ("turn_on", "turn_off", "toggle", "reload"):
        return [{"role": "script", "entity_id": svc, "action": svc}]
    # `script.toggle` starts a script that is not running: a run of its content (`_runs_content` walks every script call but turn_off)
    role = {"scene.turn_on": "scene", "script.turn_on": "script", "script.turn_off": "script", "script.toggle": "script", "automation.trigger": "automation",
            "automation.turn_on": "automation", "automation.turn_off": "automation", "automation.toggle": "automation"}.get(svc)
    if role is None:
        return []
    return [{"role": role, "entity_id": e, "action": svc} for e in (model.step_entity_union(raw) or []) if e.startswith(f"{role}.")]


# CD2-02: the action Home Assistant's reproduce-state sends for the state a scene sets on an alarm panel
_ALARM_STATE_ACTION = {"disarmed": "alarm_control_panel.alarm_disarm", "armed_home": "alarm_control_panel.alarm_arm_home",
                       "armed_away": "alarm_control_panel.alarm_arm_away", "armed_night": "alarm_control_panel.alarm_arm_night",
                       "armed_vacation": "alarm_control_panel.alarm_arm_vacation", "armed_custom_bypass": "alarm_control_panel.alarm_arm_custom_bypass"}


_NEST: contextvars.ContextVar[int] = contextvars.ContextVar("ascope_member_nest", default=0)


def _unknown_pair() -> list[dict[str, Any]]:
    return [_unknown_step("members", "alarm_control_panel.alarm_disarm"), _unknown_step("members", "lock.unlock")]


def member_steps(ctx: Ctx, entity_id: str, state: str | None) -> list[dict[str, Any]]:
    """The sensitive steps one scene member stands for: `scene_member_step` for a lock / panel / siren / door-class cover / alarm control;
    FIX-AUTOMATION3-2571 (VD3-10): a `script.*` member set on (or to a state that is not known) RUNS the script - every sensitive step it
    reaches (its own and through its calls) counts; an old-style `group.*` forwards the state to its members - each member counts; content
    that cannot be read, or a nesting deeper than EFFECT_DEPTH, is unknown (the strongest rights)."""
    step = scene_member_step(ctx, entity_id, state)
    if step is not None:
        return [step]
    dom = entity_id.split(".", 1)[0]
    st = (state or "").strip()
    if dom not in ("script", "group", "automation") or (dom in ("script", "automation") and st == "off"):
        return []
    depth = _NEST.get()
    if depth >= EFFECT_DEPTH:
        return _unknown_pair()
    token = _NEST.set(depth + 1)
    try:
        if dom == "group":
            members = ((ctx.entity(entity_id) or {}).get("attributes") or {}).get("entity_id")
            if not isinstance(members, list):
                return _unknown_pair()
            return [s for m in members if isinstance(m, str) for s in member_steps(ctx, m, state)]
        row = ctx.conn.execute("SELECT kind, config_json FROM ha_config_items WHERE entity_id = ?", (entity_id,)).fetchone()
        try:
            cfg = json.loads(row["config_json"]) if row is not None and row["config_json"] else None
        except ValueError:
            cfg = None
        if row is None or row["kind"] != dom or not isinstance(cfg, dict):
            return _unknown_pair()
        rd = drafts.read(dom, cfg, ctx.model_ctx(code_view=False, scoped=False))
        facts = facts_of(ctx, dom, rd, entity_id=entity_id, depth=EFFECT_DEPTH)  # VD4-07: an automation member set on runs it unattended
        closure = run_closure(ctx, facts, entity_id=entity_id)
        steps = [x for x in facts["steps"] if x.get("sens") and x["role"] == "device"] + closure["nested"]
        if closure["unknown"]:
            steps += _unknown_pair()
        return [{**x, "path": "members"} for x in steps]
    finally:
        _NEST.reset(token)


def scene_member_step(ctx: Ctx, entity_id: str, state: str | None) -> dict[str, Any] | None:
    """CD2-02: the sensitive step one scene member stands for, judged exactly as the same manual action: a lock (lock / unlock), an alarm panel
    (the arm mode or the disarm its state names; a state that names neither - triggered, pending, unknown, a member whose state is not known -
    counts as a disarm, the strictest grant), a siren and a door-class cover (control and a confirmation). None for an ordinary member."""
    dom = entity_id.split(".", 1)[0]
    st = (state or "").strip()
    if ctx.alarm_control(entity_id):
        return alarm_control_step("members", "scene.member", entity_id)  # VD3-03: a zone's bypass control, whatever state the scene sets
    if dom == "lock":
        return {"path": "members", "action": "lock.lock" if st == "locked" else "lock.unlock", "entity_id": entity_id, "role": "device", "sens": "lock"}
    if dom == "alarm_control_panel":
        return {"path": "members", "action": _ALARM_STATE_ACTION.get(st, "alarm_control_panel.alarm_disarm"), "entity_id": entity_id, "role": "device", "sens": "alarm"}
    if dom == "siren":
        return {"path": "members", "action": "siren.turn_off" if st == "off" else "siren.turn_on", "entity_id": entity_id, "role": "device", "sens": "siren"}
    if dom == "cover" and ctx.door_cover(entity_id):
        return {"path": "members", "action": "cover.close_cover" if st == "closed" else "cover.open_cover", "entity_id": entity_id, "role": "device",
                "sens": ctx.entity_class(entity_id) or "door"}
    return None


def members_unknown(ctx: Ctx, scene_entity_id: str | None, source: str | None) -> bool:
    """VD2-01: a scene whose members Arx cannot read at all (no readable config and no member list in its state) that is not a device
    integration's own scene (a Home Assistant scene: `platform: homeassistant`, or one the mirror could not classify): fail closed."""
    if not scene_entity_id:
        return True
    platform = (ctx.entity(scene_entity_id) or {}).get("platform")
    if source is None:
        # FIX-AUTOMATION3-2571: no mirror row at all (the mirror off / never pulled): judged by the entity's platform - a device integration's
        # own scene (platform hue, generic ...) is an integration scene; a Home Assistant scene, or one the mirror could not classify, is unknown
        return platform in (None, "homeassistant")
    return source != "integration" or platform in (None, "homeassistant")


UNKNOWN_SCENE_PERMS = ("ha.entity.control", "door.unlock", "alarm.disarm")  # VD2-01: whoever may do every member's manual action anywhere


def unknown_scene_reasons(ctx: Ctx, entity_id: str | None) -> list[dict[str, Any]]:
    """VD2-01: a scene with unknown members runs only for a caller holding control, `door.unlock` and `alarm.disarm` installation-wide."""
    if all(ctx.access.wide(p) for p in UNKNOWN_SCENE_PERMS):
        return []
    return [reason("no_permission", entity_id, t("ascope.scene_members_unknown"), unknown_members=True)]


def scene_member_steps(ctx: Ctx, members: list[str]) -> list[dict[str, Any]]:
    """CD2-02: the sensitive steps of a scene known only by its member list (no readable config: the states it sets are not known)."""
    return [s for e in members for s in member_steps(ctx, e, None)]


# ---------------------------------------------------------------- PLACE-DENY-2830: what an item drives, for a holder of the whole installation with a denied place

_CONTROL_PERMS = ("ha.entity.control", "devices.control")
_ITEM_KINDS = ("scene", "script", "automation")


def _item_content(ctx: Ctx, entity_id: str) -> tuple[list[str], bool]:
    """(the entities a scene, a script or an automation drives or runs, whether some of it is not known)."""
    kind = entity_id.split(".", 1)[0]
    row = ctx.conn.execute("SELECT config_json, source FROM ha_config_items WHERE kind = ? AND entity_id = ?", (kind, entity_id)).fetchone()
    try:
        cfg = json.loads(row["config_json"]) if row is not None and row["config_json"] else None
    except ValueError:
        cfg = None
    if isinstance(cfg, dict):
        return _facts_content(facts_of(ctx, kind, drafts.read(kind, cfg, ctx.model_ctx(code_view=False, scoped=False)), entity_id=entity_id))
    if kind == "scene":
        members = ((ctx.entity(entity_id) or {}).get("attributes") or {}).get("entity_id")
        if isinstance(members, list):
            return [m for m in members if isinstance(m, str)], False
        return [], members_unknown(ctx, entity_id, row["source"] if row is not None else None)
    # not held readably: the rule of `unreadable_script_rule` - with the automations module off the route's own rule stays
    return [], automations_on(ctx) and mirror_populated(ctx) and not script_marked_safe(ctx, entity_id)


def _facts_content(facts: dict[str, Any]) -> tuple[list[str], bool]:
    return [*facts["targets"], *(r["entity_id"] for r in facts["refs"] if _runs_content(r))], bool(facts["unknown_effects"])


def _driven(ctx: Ctx, ids: list[str], unknown: bool) -> tuple[list[str], bool]:
    """Every device reached from `ids` through the items they name, each met once. A group stays one device, `ha_scope` judges its
    members; an item among them runs, so its content counts."""
    out: list[str] = []
    seen: set[str] = set()
    queue = list(ids)
    while queue:
        e = queue.pop(0)
        if not e or e in seen:
            continue
        seen.add(e)
        if e.split(".", 1)[0] in _ITEM_KINDS:
            inner, unk = _item_content(ctx, e)
            queue.extend(inner)
            unknown = unknown or unk
            continue
        out.append(e)
        members = ((ctx.entity(e) or {}).get("attributes") or {}).get("entity_id")
        if isinstance(members, list):
            queue.extend(m for m in members if isinstance(m, str) and m.split(".", 1)[0] in _ITEM_KINDS)
        elif e.startswith("group."):
            unknown = True
    return out, unknown


def denied_place_reasons(ctx: Ctx, entity_id: str | None, facts: dict[str, Any] | None = None) -> list[dict[str, Any]]:
    """PLACE-DENY-2830: why somebody with a denied place - of the whole installation or of some places - may NOT start this scene, script or
    automation: it drives a device that stands there and is not his otherwise, or it is not known what it drives. All of it is refused, never a part. The answer names the item, the audit row
    the device (`_member`). Empty for everybody without such a deny."""
    a = ctx.access
    narrowed = [p for p in _CONTROL_PERMS if a.denies(p)]
    if not narrowed:
        return []
    known = facts is not None and (facts["targets"] or facts["refs"] or facts["unknown_effects"])
    driven, unknown = _driven(ctx, *(_facts_content(facts) if known else ([entity_id or ""], False)))
    ctx.preload(driven)
    for e in driven:
        if e.startswith("alarm_control_panel."):
            continue  # armed and disarmed under its own permissions (grant_reasons)
        if not a.control(e) and any(a.barred(p, e) for p in narrowed):
            return [reason("entity_not_controllable", entity_id, t("ascope.denied_inside"), grant=None, _member=e)]
    if unknown and not any(a.wide(p) for p in _CONTROL_PERMS) and not (entity_id and script_marked_safe(ctx, entity_id)):
        return [reason("entity_not_controllable", entity_id, t("ascope.denied_unknown"), grant=None)]
    return []


def scene_member_reasons(conn: sqlite3.Connection, principal: Principal, scene_entity_id: str) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """CD2-02: (the sensitive member steps, why the caller may NOT activate the scene) for the device-control route's `scene.turn_on`, which checks
    control of the scene entity only: every sensitive member needs what its own manual action needs - control of a lock / siren / door-class
    cover, `door.unlock` for an unlock, `alarm.arm` / `alarm.disarm` (own scope) and the remote channel's alarm rule for a panel. The members
    come from the scene's readable config (the states it sets), else from its state's member list (each judged as its strictest action)."""
    ctx = Ctx(conn, principal)
    sens, unknown = scene_sensitive_steps(ctx, scene_entity_id)
    if denied := denied_place_reasons(ctx, scene_entity_id):
        return sens, denied
    if unknown:
        # VD2-01: nothing is known of what it sets - the strongest rights, and the step-up of a disarm and of a door opening
        return sens, unknown_scene_reasons(ctx, scene_entity_id)
    return sens, control_reasons(ctx, list(dict.fromkeys(s["entity_id"] for s in sens if s["entity_id"]))) + grant_reasons(ctx, sens)


def scene_sensitive_steps(ctx: Ctx, scene_entity_id: str) -> tuple[list[dict[str, Any]], bool]:
    """CD2-02 / VD2-01: (the sensitive member steps of a scene, whether its members cannot be read at all). The members come from the scene's
    readable config (the states it sets), else from its state's member list (each judged as its strictest action); a scene known by neither that
    is not a device integration's own gives (UNKNOWN_SCENE_STEPS, True); an integration's scene without a member list gives ([], False)."""
    steps: list[dict[str, Any]] | None = None
    row = ctx.conn.execute("SELECT config_json, source FROM ha_config_items WHERE kind = 'scene' AND entity_id = ?", (scene_entity_id,)).fetchone()
    if row is not None and row["config_json"]:
        try:
            cfg = json.loads(row["config_json"])
        except ValueError:
            cfg = None
        if isinstance(cfg, dict):
            rd = drafts.read("scene", cfg, ctx.model_ctx(code_view=False, scoped=False))
            steps = facts_of(ctx, "scene", rd, entity_id=scene_entity_id)["steps"]
    if steps is None:
        members = ((ctx.entity(scene_entity_id) or {}).get("attributes") or {}).get("entity_id")
        if isinstance(members, list):
            steps = scene_member_steps(ctx, [m for m in members if isinstance(m, str)])
        elif members_unknown(ctx, scene_entity_id, row["source"] if row is not None else None):
            return list(UNKNOWN_SCENE_STEPS), True
        else:
            steps = []
    return [s for s in steps if s.get("sens") and s["role"] == "device"], False


# ---------------------------------------------------------------- FIX-AUTOMATION2-2570: what a human-started run reaches through the items it calls

# the calls that run another item's content (`script.turn_off`, `automation.turn_on/off` switch it, they run nothing)
# VD4-03: `automation.turn_on` / `toggle` switch the automation on - it then runs unattended, so it is judged by its content as the enable
# route judges it (its own sensitive steps and its closure); `turn_off` stops nothing that matters here
_RUNS_CONTENT = frozenset({"scene.turn_on", "script.turn_on", "automation.trigger", "automation.turn_on", "automation.toggle"})


def _runs_content(ref: dict[str, Any]) -> bool:
    action = ref.get("action") or ""
    if ref["role"] == "script":
        return action != "script.turn_off"  # `script.turn_on` or the script's own service (`script.<key>`)
    return action in _RUNS_CONTENT


def run_closure(ctx: Ctx, facts: dict[str, Any], *, entity_id: str | None) -> dict[str, Any]:
    """FIX-AUTOMATION2-2570: the sensitive steps a human-started run of an automation / script reaches - its own and those of every scene, script
    and triggered automation it calls, transitively (depth EFFECT_DEPTH; an item already met is not walked again, so a cycle ends). A called
    item whose content cannot be read (no mirrored config, a config that does not parse, a scene known neither by its config nor by its member
    list, a chain deeper than EFFECT_DEPTH) is `unknown` - judged as the scene_members_unknown rule (VD2-01). Returns
    {`nested`: the called items' sensitive device steps (`path: "calls"`), `unknown`: the entity ids that could not be read, `sensitive`: a confirmation is due,
    `step_up`: the steps whose manual action asks the step-up (own + nested; a disarm and a door opening when something is unknown)}.
    The item itself without a readable config (a YAML script, the mirror off) keeps the rule of its route (open question in the change note)."""
    nested: list[dict[str, Any]] = []
    locked_sens = False
    unknown: list[str] = []
    seen: set[str] = {entity_id} if entity_id else set()

    def walk(refs: list[dict[str, Any]], depth: int) -> None:
        nonlocal locked_sens
        for ref in refs:
            if not _runs_content(ref):
                continue
            e = ref["entity_id"]
            if e in seen:
                continue  # met before on this run (a cycle or a second call): judged once
            seen.add(e)
            if depth > EFFECT_DEPTH:
                unknown.append(e)
                continue
            if ref["role"] == "scene":
                steps, unk = scene_sensitive_steps(ctx, e)
                if unk:
                    unknown.append(e)
                else:
                    nested.extend({**st, "path": "calls"} for st in steps)
                continue
            row = ctx.conn.execute("SELECT kind, config_json FROM ha_config_items WHERE entity_id = ?", (e,)).fetchone()
            try:
                cfg = json.loads(row["config_json"]) if row is not None and row["config_json"] else None
            except ValueError:
                cfg = None
            if row is None or row["kind"] not in ("script", "automation") or not isinstance(cfg, dict):
                unknown.append(e)
                continue
            rd = drafts.read(row["kind"], cfg, ctx.model_ctx(code_view=False, scoped=False))
            inner = facts_of(ctx, row["kind"], rd, entity_id=e, depth=EFFECT_DEPTH)  # its own steps and calls; this walk expands the calls
            nested.extend({**s, "path": "calls"} for s in inner["steps"] if s.get("sens") and s["role"] == "device")
            locked_sens = locked_sens or any(s.get("sens") and s["role"] == "locked" for s in inner["steps"])
            walk(inner["refs"], depth + 1)

    walk(facts["refs"], 1)
    own = [s for s in facts["steps"] if s.get("sens") and s["role"] == "device"]
    step_up = own + nested + (list(UNKNOWN_SCENE_STEPS) if unknown else [])
    return {"nested": nested, "unknown": unknown, "sensitive": bool(nested or unknown or locked_sens), "step_up": step_up,
            "classes": list(dict.fromkeys(s["sens"] for s in nested)), "walked": sorted(e for e in seen if e != entity_id)}


def closure_reasons(ctx: Ctx, closure: dict[str, Any]) -> list[dict[str, Any]]:
    """FIX-AUTOMATION2-2570: why the caller may NOT start the run for what the called items do: every nested sensitive step needs what its own
    manual action needs (control of a lock / siren / door-class cover, `door.unlock`, `alarm.arm` / `alarm.disarm` own scope and the remote
    channel's alarm rule); a called item that cannot be read needs the strongest rights installation-wide (VD2-01, `scene_members_unknown`)."""
    nested = closure["nested"]
    out = control_reasons(ctx, list(dict.fromkeys(s["entity_id"] for s in nested if s["entity_id"])))  # "": an unknown target (grant_reasons)
    out.extend(grant_reasons(ctx, nested))
    if closure["unknown"]:
        out.extend(unknown_scene_reasons(ctx, closure["unknown"][0]))
    return out


def item_closure_reasons(conn: sqlite3.Connection, principal: Principal, kind: str, entity_id: str) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """FIX-AUTOMATION2-2570: (the steps whose step-up is due, why the caller may NOT run it) for a script started from the device-control route
    (`script.turn_on` on a tile or a map card), which checks control of the script entity only: its own sensitive steps and those it reaches
    (`run_closure`) need what their manual action needs. A script the mirror does not hold readably (the automations feature off, a YAML
    script) keeps the route's earlier rule - control of the script entity - so a tile never breaks because the mirror is off."""
    ctx = Ctx(conn, principal)
    row = conn.execute("SELECT config_json FROM ha_config_items WHERE kind = ? AND entity_id = ?", (kind, entity_id)).fetchone()
    try:
        cfg = json.loads(row["config_json"]) if row is not None and row["config_json"] else None
    except ValueError:
        cfg = None
    if not isinstance(cfg, dict):
        return unreadable_script_rule(ctx, entity_id)  # VD4-04
    if denied := denied_place_reasons(ctx, entity_id):
        return [], denied
    rd = drafts.read(kind, cfg, ctx.model_ctx(code_view=False, scoped=False))
    facts = facts_of(ctx, kind, rd, entity_id=entity_id, depth=EFFECT_DEPTH)
    closure = run_closure(ctx, facts, entity_id=entity_id)
    own = [s for s in facts["steps"] if s.get("sens") and s["role"] == "device"]
    reasons = control_reasons(ctx, list(dict.fromkeys(s["entity_id"] for s in own if s["entity_id"]))) + grant_reasons(ctx, own) + closure_reasons(ctx, closure)
    if facts["unknown_effects"] and not any(ctx.access.wide(p) for p in (SCRIPT_RUN, SCRIPT_MANAGE)):
        # VD4-02: a step whose effects are not known asks on the tile what it asks on the scripts panel (the run permission installation-wide)
        reasons.append(reason("no_permission", entity_id, t("ascope.unknown_effects")))
    return closure["step_up"], reasons


def callers_of(ctx: Ctx, entity_id: str, limit: int = 50) -> list[str]:
    """VD4-09: the automations / scripts / scenes that run `entity_id` - directly or through other items (bounded by EFFECT_DEPTH and `limit`),
    read from the mirror: an item whose references (typed or locked calls, `automation.turn_on` included) or scene members name it."""
    found: list[str] = []
    frontier = [entity_id]
    for _ in range(EFFECT_DEPTH):
        nxt: list[str] = []
        for target in frontier:
            rows = ctx.conn.execute("SELECT kind, entity_id, config_json FROM ha_config_items WHERE config_json LIKE ? AND entity_id IS NOT NULL LIMIT 200",
                                    (f"%{target}%",)).fetchall()
            for r in rows:
                e = r["entity_id"]
                if e in found or e == entity_id:
                    continue
                try:
                    cfg = json.loads(r["config_json"])
                    rd = drafts.read(r["kind"], cfg, ctx.model_ctx(code_view=False, scoped=False))
                    facts = facts_of(ctx, r["kind"], rd, entity_id=e, depth=EFFECT_DEPTH)
                except Exception:  # noqa: BLE001 - an item that cannot be read is not claimed as a caller
                    continue
                named = {ref["entity_id"] for ref in facts["refs"] if _runs_content(ref)} if r["kind"] != "scene" else {m["entity_id"] for m in rd["draft"]["members"]}
                if target in named:
                    found.append(e)
                    nxt.append(e)
                    if len(found) >= limit:
                        return found
        frontier = nxt
        if not frontier:
            break
    return found


def mirror_populated(ctx: Ctx) -> bool:
    """Whether the automations mirror holds anything at all: with nothing mirrored (never pulled, or the mirror off) a script without content
    is not "known to have unreadable content" - it is simply not mirrored, and the route's own rule stays (as with the module off)."""
    return ctx.conn.execute("SELECT 1 FROM ha_config_items LIMIT 1").fetchone() is not None


def automations_on(ctx: Ctx) -> bool:
    return str(ctx.cfg.get("automations.enabled")).lower() == "true"


def script_marked_safe(ctx: Ctx, entity_id: str) -> bool:
    """VD4-04 (c): a system administrator marked this script "allowed" (the schedules' mark, `POST /schedules/scripts/{id}/mark`, audited),
    bound to its current content."""
    from . import schedule_view

    row = ctx.conn.execute("SELECT config_json FROM ha_config_items WHERE kind = 'script' AND entity_id = ?", (entity_id,)).fetchone()
    mark = schedule_view.read_script_marks(ctx.conn).get(entity_id)
    return isinstance(mark, dict) and mark.get("hash") == schedule_view.script_content_hash(entity_id, row)


def unreadable_script_rule(ctx: Ctx, entity_id: str) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """VD4-04 (owner decision a): a script whose content Arx cannot read (a YAML / package script, a config that does not parse) while the
    automations module is ON is judged as an unreadable scene: the strongest rights installation-wide (403 forbidden
    `script_content_unknown`) and both step-ups - unless a system administrator marked it "allowed" (the schedules' mark). With the module
    OFF the route's own rule stays (control of the script entity and the route's confirmation)."""
    if not automations_on(ctx) or not mirror_populated(ctx) or script_marked_safe(ctx, entity_id):
        return [], []
    if all(ctx.access.wide(p) for p in UNKNOWN_SCENE_PERMS):
        return list(UNKNOWN_SCENE_STEPS), []
    return list(UNKNOWN_SCENE_STEPS), [reason("no_permission", entity_id, t("ascope.script_content_unknown"), unknown_members=True,
                                              unknown_reason="script_content_unknown")]


# VD2-01: the step-up a scene of unknown members asks (it may disarm or open a door)
UNKNOWN_SCENE_STEPS = ({"path": "members", "action": "alarm_control_panel.alarm_disarm", "entity_id": "", "role": "device", "sens": "alarm"},
                       {"path": "members", "action": "lock.unlock", "entity_id": "", "role": "device", "sens": "lock"})


def _finish(ctx: Ctx, f: dict[str, Any], *, entity_id: str | None = None, depth: int = 0, draft: dict[str, Any] | None = None) -> dict[str, Any]:
    """Expand the references: a scene's members, a script's effects (recursively, depth 3); a reference that cannot be resolved is an unknown effect."""
    for ref in f["refs"]:
        if ref["role"] == "automation":
            continue  # controlling another automation is its own right (rights_over_refs), not an effect on devices
        eff = effects_of_entity(ctx, ref["role"], ref["entity_id"], depth + 1, entity_id)
        if eff is None:
            f["unknown_effects"] = True
            continue
        targets, unknown = eff
        for e in targets:
            if e not in f["targets"]:
                f["targets"].append(e)
        f["unknown_effects"] = f["unknown_effects"] or unknown
    f["targets"] = [e for e in f["targets"] if e not in {r["entity_id"] for r in f["refs"]}]
    ctx.preload(f["targets"] + f["trigger_entities"] + f["condition_entities"])
    classes: list[str] = []
    if draft is not None:
        classes = model.sensitive_classes(draft, ctx.entity_class)
        # FIX-AUTOMATION3-2571: the classes of the locked steps judged as sensitive here (a device action on a lock, scene.apply, ...)
        classes = list(dict.fromkeys(classes + [s["sens"] for s in f["steps"] if s.get("sens") and s["role"] == "device"]))
    else:  # a scene: the classes of its sensitive members (lock, alarm, siren, door-class covers - CD2-02)
        classes = list(dict.fromkeys(s["sens"] for s in f["steps"] if s.get("sens")))
    f["sensitive_classes"] = classes
    f["sensitive"] = bool(classes) or any(s.get("sens") for s in f["steps"])
    return f


def effects_of_entity(ctx: Ctx, role: str, ref: str, depth: int, origin: str | None) -> tuple[list[str], bool] | None:
    """(device entities, unknown effects) of the scene / script an entity id names, from the mirror's cache; None when it is not known."""
    if depth > EFFECT_DEPTH:
        return [], True
    row = ctx.conn.execute("SELECT kind, config_json, entity_id FROM ha_config_items WHERE entity_id = ?", (ref,)).fetchone()
    if row is None or row["entity_id"] == origin:
        return None if row is None else ([], False)
    try:
        cfg = json.loads(row["config_json"]) if row["config_json"] else None
    except ValueError:
        cfg = None
    if not isinstance(cfg, dict):
        info = ctx.entity(ref)
        members = (info or {}).get("attributes", {}).get("entity_id") if info else None
        if row["kind"] == "scene" and isinstance(members, list):
            return [m for m in members if isinstance(m, str)], False
        return None
    rd = drafts.read(row["kind"], cfg, ctx.model_ctx(code_view=False, scoped=False))
    inner = facts_of(ctx, row["kind"], rd, entity_id=ref, depth=depth)
    return inner["targets"], inner["unknown_effects"]


# ---------------------------------------------------------------- visibility

def entity_ok(ctx: Ctx, perms: tuple[str, ...], entity_id: str) -> bool:
    a = ctx.access
    if not (a.any_allowed(perms, entity_id) and a.can_read_state(entity_id)):
        return False
    info = ctx.entity(entity_id)
    if entity_id.startswith("alarm_control_panel.") or (info and info["domain"] == "alarm_control_panel"):
        return a.allowed("alarm.view", entity_id, own=True)
    return True


def holds_any(ctx: Ctx, kind: str) -> bool:
    """Whether the caller may see anything of this kind at all: the view permissions anywhere (scenes: also control of an entity anywhere)."""
    a = ctx.access
    if a.any_of(VIEW_PERMS[kind]):
        return True
    return kind == "scene" and a.any_of(("ha.entity.control", "devices.control"))


def visible(ctx: Ctx, kind: str, facts: dict[str, Any], *, source: str = "ui", entity_id: str | None = None) -> bool:
    perms = VIEW_PERMS[kind]
    a = ctx.access
    if kind == "scene" and source == "integration":
        return bool(entity_id) and (any(a.whole(p) and a.allowed(p, entity_id) for p in perms) or a.control(entity_id))
    ents = facts["targets"]
    if ents:
        if all(entity_ok(ctx, perms, e) for e in ents):
            return True
        return kind == "scene" and all(a.control(e) for e in ents)
    trig = facts["trigger_entities"]
    if trig:
        return all(entity_ok(ctx, perms, e) for e in trig)
    return any(a.whole(p) for p in perms)


# ---------------------------------------------------------------- rights

GRANT_FOR = {"alarm_control_panel.alarm_disarm": "alarm.disarm", "lock.unlock": "door.unlock", "lock.open": "door.unlock"}  # lock.open: CD3-20
_ARM_ONLY = frozenset({"alarm_control_panel.alarm_arm_home", "alarm_control_panel.alarm_arm_away", "alarm_control_panel.alarm_arm_night",
                       "alarm_control_panel.alarm_arm_vacation"})


def step_grants(step: dict[str, Any]) -> tuple[tuple[str, ...], str | None]:
    """(the grants manual control asks for the step's action, the remote channel's alarm rule kind or None). An alarm panel: a disarm
    `alarm.disarm`; an arm mode `alarm.arm`; arming with the bypass set `alarm.arm` AND `alarm.bypass` (CD3-22, as routers/alarm.py);
    any other panel service (`alarm_trigger`, an integration's own) all three - unknown stays unknown. A lock: `door.unlock` for an
    unlock / open; lock.lock, a siren and a door-class cover need control only (`control_reasons`)."""
    action = step.get("action") or ""
    if step.get("alarm_control"):
        return ("alarm.bypass",), "bypass_on"  # VD3-03: a zone bypass by hand needs alarm.bypass (routers/alarm.py zone_bypass)
    if step.get("sens") == "alarm":
        if action == "alarm_control_panel.alarm_disarm":
            return ("alarm.disarm",), "disarm"
        if action == "alarm_control_panel.alarm_arm_custom_bypass":
            return ("alarm.arm", "alarm.bypass"), "arm"
        if action in _ARM_ONLY:
            return ("alarm.arm",), "arm"
        return ("alarm.arm", "alarm.disarm", "alarm.bypass"), "disarm"
    perm = GRANT_FOR.get(action)
    return ((perm,) if perm else ()), None


READ_ONLY_LOCK_ACTIONS = frozenset({"lock.unlock", "lock.open"})


def read_only_lock_station(ctx: Ctx, step: dict[str, Any]) -> str | None:
    """AKUVOX-READONLY-2610 review round 2 (M7): the read-only station a sensitive step would open a door of, or None (read_only_lock)."""
    got = read_only_lock(ctx, step)
    return got[0] if got is not None else None


def read_only_lock(ctx: Ctx, step: dict[str, Any]) -> tuple[str, str] | None:
    """AKUVOX-READONLY-2610 review round 2 (M7): (the read-only station, the lock entity) a sensitive step would open a door of, or None. An
    automation, script or scene Arx writes runs in Home Assistant itself, never through Arx's door route: a `lock.unlock` / `lock.open` of a
    WisKey lock entity whose station (Arx's door map, else the entity's own config entry - WisKey's per-station entry) Arx connects read only
    is refused when it is saved and when Arx runs it (`grant_reasons`, every save / run / activate path). Locking stays allowed. Decided
    from the durable read-only set and the capabilities cache (never a WisKey read inside a save).

    Review round 3 (M2): the entity id in any letter case; a target that is not a literal lock id (`area_id`, `device_id`, `all`) is
    expanded through the mirror (`_lock_targets`) and each lock judged; a target that cannot be resolved statically (a template, a label or
    floor selector, a service name that is a template, a call whose target is a selector) is refused while ANY WisKey lock maps to a
    read-only station."""
    if step.get("sens") != "lock" or step.get("action") not in READ_ONLY_LOCK_ACTIONS:
        return None
    cache = ctx.__dict__.setdefault("_read_only_locks", {})
    if "ids" not in cache:
        from . import akuvox_readonly, intercom_doors

        read_only = akuvox_readonly.read_only_ids_conn(ctx.conn)
        cache["ids"] = read_only
        cache["wiskey"] = {e.lower() for e in intercom_doors.wiskey_lock_ids(ctx.conn) if isinstance(e, str)} if read_only else set()
    if not cache["ids"] or not cache["wiskey"]:
        return None
    if step.get("unknown_target"):
        targets = step.get("lock_targets")
        candidates = sorted(cache["wiskey"]) if targets is None else list(targets)
    else:
        e = step.get("entity_id")
        if not isinstance(e, str):
            return None
        candidates = [e.lower()]
    for e in candidates:
        if e not in cache["wiskey"]:
            continue
        sid = _lock_station(ctx, e, cache["ids"])
        if sid is not None:
            return sid, e
    return None


def _lock_station(ctx: Ctx, e: str, read_only: frozenset[str]) -> str | None:
    """The read-only station of WisKey lock `e` (Arx's door map, else the entity's own config entry), or None."""
    from . import akuvox_readonly, intercom_doors

    row = intercom_doors.map_row(ctx.conn, e)
    sid = row.get("config_entry_id") if row else None
    if not isinstance(sid, str) or not sid:
        got = ctx.conn.execute("SELECT config_entry_id FROM ha_entities WHERE entity_id = ?", (e,)).fetchone()
        sid = got[0] if got is not None else None
    if not isinstance(sid, str) or not sid:
        return None
    hit = akuvox_readonly.hits(read_only, [sid])
    return hit[0] if hit else None


def grant_reasons(ctx: Ctx, steps: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """The manual-control grants of every sensitive step (owner decision 6ג): the same permission, at the same entity, manual control asks for.
    FIX-AUTOMATION3-2571: a step whose entities are not known statically (`unknown_target`, CD3-19 / CD3-20) needs its grants AND
    control, `door.unlock` and `alarm.disarm` installation-wide (the VD2-01 rule), else 403 forbidden `sensitive_target_unknown`."""
    from .rbac_admin import PERMISSION_LABELS

    a = ctx.access
    out: list[dict[str, Any]] = []
    seen: set[str] = set()
    for s in steps:
        if not s.get("sens") or s["role"] != "device":
            continue
        e = s["entity_id"]
        ro_lock = read_only_lock(ctx, s)
        if ro_lock is not None:  # AKUVOX-READONLY-2610 review round 2 (M7) / round 3 (M2): whatever the caller holds
            ro_station, lock = ro_lock
            key = f"read_only|{lock}"
            if key not in seen:
                seen.add(key)
                out.append(reason("station_read_only", lock, t("ascope.station_read_only", name=ctx.name_of(lock)), stations=[ro_station], path=s["path"]))
            continue
        perms, remote = step_grants(s)
        if s.get("unknown_target"):
            if not all(a.wide(p) for p in dict.fromkeys((*UNKNOWN_SCENE_PERMS, *perms))):
                if "unknown" not in seen:
                    seen.add("unknown")
                    out.append(reason("no_permission", None, t("ascope.sensitive_target_unknown"), unknown_members=True, unknown_reason="sensitive_target_unknown",
                                      path=s["path"]))
                continue
            missing = None
        else:
            own = s["sens"] == "alarm"
            missing = next((p for p in perms if not a.allowed(p, e, own=own)), None)
        if missing is not None:
            key = f"{missing}|{e}"
            if key not in seen:
                seen.add(key)
                out.append(reason("grant_required", e, t("ascope.no_grant_at", perm=PERMISSION_LABELS[missing], name=ctx.name_of(e)), grant=missing, path=s["path"]))
            continue
        block = _remote_block(ctx, remote) if remote else None
        if block:
            key = f"remote|{e}"
            if key not in seen:
                seen.add(key)
                out.append(reason("entity_not_controllable", e or None, block[1], _remote=block[0], path=s["path"]))
    return out


def _remote_block(ctx: Ctx, kind: str) -> tuple[str, str] | None:
    from .schedule_view import remote_block

    return remote_block(ctx, kind)  # type: ignore[arg-type]


def control_reasons(ctx: Ctx, entity_ids: list[str]) -> list[dict[str, Any]]:
    a = ctx.access
    out = []
    for e in entity_ids:
        if e.startswith("alarm_control_panel."):
            continue  # a panel is armed / disarmed under its own grants (grant_reasons), not under entity control
        if not a.control(e):
            out.append(reason("entity_not_controllable", e, t("ascope.no_control_of", name=ctx.name_of(e)), grant=None))
    return out


def change_reasons(ctx: Ctx, kind: str, old: dict[str, Any] | None, new: dict[str, Any] | None, *, entity_id: str | None = None,
                   closure: bool = True) -> list[dict[str, Any]]:
    """Why the caller may NOT change an item whose current content has facts `old` into `new` (empty = may): the manage permission at every target of
    both, control and the sensitive grants at the targets of the new content. FIX-AUTOMATION3-2571 (CD3-21): the new content of an automation /
    script is also judged for what the scenes, scripts and automations it calls reach (`run_closure` / `closure_reasons`, transitively,
    cycle-safe, an unreadable call fails closed) - an item saved here runs later without a person, so its author needs every grant its
    run would need. `closure=False`: the list / detail `can.edit` (computing the closure of every listed item would read every called
    config per list request; the save itself always judges it, and its refusal names the grant)."""
    a = ctx.access
    perm = MANAGE_OF[kind]
    out: list[dict[str, Any]] = []
    ents = list(dict.fromkeys((old["targets"] if old else []) + (new["targets"] if new else [])))
    if not ents and not a.whole(perm):
        out.append(reason("no_permission"))
    for e in ents:
        if not a.allowed(perm, e):
            out.append(reason("no_permission", e))
    side = new if new is not None else old
    if side is not None and not out:
        out.extend(control_reasons(ctx, side["targets"]))
        out.extend(grant_reasons(ctx, side["steps"]))
        out.extend(ref_reasons(ctx, side))
        if closure and new is not None and kind in ("automation", "script"):
            out.extend(closure_reasons(ctx, run_closure(ctx, new, entity_id=entity_id)))
    return out


def ref_reasons(ctx: Ctx, facts: dict[str, Any]) -> list[dict[str, Any]]:
    """Controlling another automation (`automation.turn_on/off/trigger`) needs `automation.manage` at that automation: its own targets, or installation-wide
    when it is not known."""
    a = ctx.access
    out = []
    for ref in facts["refs"]:
        if ref["role"] != "automation":
            continue
        row = ctx.conn.execute("SELECT kind, config_json FROM ha_config_items WHERE entity_id = ?", (ref["entity_id"],)).fetchone()
        targets: list[str] | None = None
        if row is not None and row["config_json"]:
            try:
                rd = drafts.read("automation", json.loads(row["config_json"]), ctx.model_ctx(code_view=False, scoped=False))
                targets = facts_of(ctx, "automation", rd, entity_id=ref["entity_id"], depth=EFFECT_DEPTH)["targets"]
            except (ValueError, TypeError):
                targets = None
        if not targets:
            if not (a.wide(MANAGE) if targets is None else a.whole(MANAGE)):
                out.append(reason("no_permission", ref["entity_id"]))
        elif any(not a.allowed(MANAGE, e) for e in targets):
            out.append(reason("no_permission", ref["entity_id"]))
    return out


def run_reasons(ctx: Ctx, kind: str, facts: dict[str, Any], *, entity_id: str | None = None, source: str = "ui") -> list[dict[str, Any]]:
    """Run / enable / disable (automations: manage), run (scripts: script.run), activate (scenes: control of every member, or of the scene entity)."""
    # PLACE-DENY-2830: first, so the answer names no device; the item's own rule is asked as well (turning an automation off needs the manage
    # permission alone)
    return [*denied_place_reasons(ctx, entity_id, facts), *_run_reasons(ctx, kind, facts, entity_id=entity_id, source=source)]


def _run_reasons(ctx: Ctx, kind: str, facts: dict[str, Any], *, entity_id: str | None, source: str) -> list[dict[str, Any]]:
    a = ctx.access
    out: list[dict[str, Any]] = []
    if kind == "scene":
        if source == "integration":
            if not (entity_id and a.control(entity_id)):
                out.append(reason("entity_not_controllable", entity_id, t("ascope.no_control_of", name=ctx.name_of(entity_id or ""))))
                return out
            # CD2-02: a sensitive member the scene's state lists still needs what its own manual action needs (control, the grant, the remote rule)
            sens = [s for s in facts["steps"] if s.get("sens") and s["role"] == "device"]
            out.extend(control_reasons(ctx, list(dict.fromkeys(s["entity_id"] for s in sens if s["entity_id"]))))
            out.extend(grant_reasons(ctx, sens))
            if facts.get("unknown_effects"):
                out.extend(unknown_scene_reasons(ctx, entity_id))  # VD2-01
            return out
        out.extend(control_reasons(ctx, facts["targets"]))
        out.extend(grant_reasons(ctx, facts["steps"]))
        if facts.get("unknown_effects"):
            out.extend(unknown_scene_reasons(ctx, entity_id))  # VD2-01: members not known - the strongest rights
        return out
    perm = MANAGE if kind == "automation" else SCRIPT_RUN
    perms = (perm,) if kind == "automation" else (SCRIPT_RUN, SCRIPT_MANAGE)
    ents = facts["targets"]
    if not ents and not any(a.whole(p) for p in perms):
        out.append(reason("no_permission"))
    for e in ents:
        if not a.any_allowed(perms, e):
            out.append(reason("no_permission", e))
    if facts["unknown_effects"] and not any(a.wide(p) for p in perms):
        out.append(reason("no_permission", message=t("ascope.unknown_effects")))
    if not out:
        out.extend(control_reasons(ctx, ents))
        out.extend(grant_reasons(ctx, facts["steps"]))
        if kind == "automation":
            out.extend(ref_reasons(ctx, facts))
    return out


def sensitive_steps_view(ctx: Ctx, facts: dict[str, Any]) -> list[dict[str, Any]]:
    """The sensitive steps with the grant each needs and whether the caller holds it (the preview's `sensitive_steps`)."""
    out = []
    for s in facts["steps"]:
        if not s.get("sens") or s["role"] != "device":
            continue
        e = s["entity_id"]
        perms, _ = step_grants(s)
        if s.get("unknown_target"):  # FIX-AUTOMATION3-2571: the entity is not known - the strongest rights installation-wide
            grant = perms[0] if perms else "ha.entity.control"
            ok = all(ctx.access.wide(p) for p in dict.fromkeys((*UNKNOWN_SCENE_PERMS, *perms)))
        elif s["sens"] == "alarm":
            missing = next((p for p in perms if not ctx.access.allowed(p, e, own=True)), None)
            grant, ok = missing or perms[0], missing is None
        else:
            grant = perms[0] if perms else "ha.entity.control"
            ok = ctx.access.allowed(grant, e) if grant != "ha.entity.control" else ctx.access.control(e)
        out.append({"path": s["path"], "entity_id": e, "action": s["action"], "grant": grant, "granted": bool(ok), "class": s["sens"], "label": pol.SENSITIVE_CLASS_LABEL.get(s["sens"], ""),
                    "name": ctx.name_of(e) if ctx.access.can_read_state(e) else e})
    return out
