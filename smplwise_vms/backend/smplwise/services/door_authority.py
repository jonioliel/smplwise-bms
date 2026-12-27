"""The one Arx rule for opening a WisKey door (CR-033 slice D3, owner decision 13 = ג: "either permission is enough").

`check(conn, principal, station_id, relay, entity_id)` is the only authority for every Arx-started opening of a WisKey
door - the devices tile (routers/ha.py), the WisKey screen and its notification deep link (routers/access_control.py) -
so no screen can diverge from another ("no second authority in Arx"). Order:

1. Refused before anything else: no identified principal (`identity_unmapped`: a developer identity outside developer
   mode), an inactive user, a wall-display account (`wall_account`: an enabled wall profile or a kiosk binding - SEC-WXD
   L1: refused as such, whatever else reaches it).
2. Deny wins across both permissions: an active deny binding that takes away `access.doors.open` anywhere on the station's
   chain, or `door.unlock` anywhere on the lock entity's chain, refuses the request - "either permission" can never be
   used to slip past a deny the administrator wrote for the other one.
3. Allowed with `access.doors.open` on the station's chain (the station -> its building -> its site -> installation), or with
   `door.unlock` on the lock entity's own chain (installation, or a floor it has its own anchor on - the existing entity
   scope without a shared room's mirrors; who may place or remove that anchor is `placement_allowed`, SEC-WXD M2).
4. `ha.entity.control` is NOT required for a WisKey door (it stays required for every other lock).

Viewer principals hold neither permission, so they are refused by step 3 and nothing is ever sent for them; a kiosk
account is refused at step 1 even when a grant reaches it.
The confirmation is not part of this rule: it always comes from the client and is checked by the route.

WXPERM (owner decision 2026-10-13) - the door permission and its compatibility rule: the door rule judges the door-only
permission `access.doors.open` (built-in holders: site_admin, system_admin, door_opener - exactly the roles that held
`access.release` before, so nothing regresses). `access.release` is its legacy name: a custom role saved with it holds
`access.doors.open` through rbac.LEGACY_PERMISSIONS, for an allow AND for a deny (a deny binding of such a role still refuses
the door), so no existing grant or deny is lost and nobody gains a door. `granted_by` names `access.release` when the grant
came only through the legacy name, so the audit shows which roles still ride it. No migration: stored roles are unchanged."""
from __future__ import annotations

import sqlite3
from dataclasses import asdict, dataclass

from ..errors import ApiError
from ..rbac import INSTALLATION, STATION, Decision, Evaluator, Principal, authorize, legacy_name_of
from ..rbac import _active_bindings as rbac_active_bindings
from . import building_scope, ha_scope, intercom_doors

DOOR_OPEN = "access.doors.open"  # WXPERM: the door-only permission the rule judges
RELEASE = "access.release"  # its legacy name (rbac.LEGACY_PERMISSIONS): honoured through the role expansion, never checked here
UNLOCK = "door.unlock"


@dataclass(frozen=True)
class DoorDecision:
    allowed: bool
    reason: str
    granted_by: str | None = None  # access.doors.open | access.release (the legacy name was the only grant) | door.unlock
    scope_type: str | None = None
    scope_id: str | None = None
    binding_id: str | None = None
    role_id: str | None = None

    def audit_fields(self) -> dict[str, str | None]:
        """What the door's audit rows record about the grant (CR-033 section 7)."""
        return {k: v for k, v in asdict(self).items() if k in ("granted_by", "scope_type", "scope_id", "binding_id")}

    def as_rbac(self) -> Decision | None:
        """The allowing decision in the shape rbac.note_grant records for the request's audit rows."""
        if not self.allowed:
            return None
        return Decision(True, "binding", self.binding_id, self.role_id, (self.scope_type or "", self.scope_id or ""))


def _from(decision: Decision, permission: str) -> DoorDecision:
    scope = decision.scope or (None, None)
    return DoorDecision(decision.allowed, decision.reason, permission if decision.allowed else None, scope[0], scope[1], decision.binding_id, decision.role_id)


def _entity_targets(conn: sqlite3.Connection, entity_id: str, area: bool) -> tuple[list[tuple[str, str]], list[tuple[str, str]], list[tuple[str, str]]]:
    """The scope targets of a lock entity that may ALLOW door.unlock (installation, then each floor it has its own anchor
    on) and those that may only DENY (the floors a shared room mirrors it to, and every floor of such a room: a deny there
    wins, as in ha_scope.control_decision). SEC-WXD M2: a shared room widens nobody's door.unlock to another floor (the
    alarm's rule, ha_scope.own_placements); the anchors themselves are guarded by `placement_allowed`. Last, what its area belongs to through
    the home mapping: the building may allow (while the mapping gives anything) and deny, the floor may only deny."""
    placed = ha_scope.placements(conn).get(entity_id, [])
    targets = [INSTALLATION] + [("floor", p["floor_id"]) for p in placed if not p.get("shared_from")]
    deny_only = [("floor", p["floor_id"]) for p in placed if p.get("shared_from")] + [("floor", f) for p in placed for f in p.get("share_floors") or ()]
    by_area: list[tuple[str, str]] = []
    if area:
        mapped = building_scope.entity_targets(conn).get(entity_id)
        if mapped is not None:
            by_area = [("building", mapped[0])] + ([("floor", mapped[1])] if mapped[1] is not None else [])
    return targets, deny_only, by_area


def _unlock_decisions(conn: sqlite3.Connection, principal: Principal, entity_ids: list[str]) -> tuple[Decision | None, Decision | None]:
    """(first allowing door.unlock decision, first explicit deny) over every target of the given lock entities. A deny on the place its area
    belongs to does not count against a mark on a floor of his, unless a setting says that the area decides (AREA-RULE-2830, as ha_scope;
    AREA-RULE-DOORS-2830: for doors it does by default, while the mapping counts)."""
    allow: Decision | None = None
    gives = building_scope.mapping_reach_on(conn)  # round 14 (owner 02.11): a building binding also reaches through the home mapping
    who = Evaluator(conn, principal)
    who.authorize(UNLOCK, INSTALLATION)
    area = gives or ha_scope._denied_somewhere(who, UNLOCK)  # what a deny takes counts whether the mapping gives anything or not
    for eid in entity_ids:
        targets, shared, by_area = _entity_targets(conn, eid, area)
        marked = False
        for target in targets + shared:
            d = authorize(conn, principal, UNLOCK, target)
            if d.reason == "explicit_deny":
                return None, d
            if d.allowed and target in targets:
                allow = allow or d
                marked = marked or target[0] == "floor"
        for target in by_area:
            d = authorize(conn, principal, UNLOCK, target)
            if d.reason == "explicit_deny" and not (marked and building_scope.area_rule(conn) == "map" and not building_scope.doors_by_area(conn)):
                return None, d
            if gives and d.allowed and allow is None and target[0] == "building":
                allow = d
    return allow, None


def identity_ok(principal: Principal, dev_mode: bool, conn: sqlite3.Connection | None = None) -> bool:
    """An identified principal: a Home Assistant user through Ingress or the Arx remote channel; a developer identity only
    in developer identity mode (never in the add-on, where `dev-<name>` principals do not exist). SVCIDENT2 (owner decision 1,
    2026-10-17): an Arx-only (local) user too, but only while the service identity's extended mode is on
    (service_identity.local_door_ok) - then the rest of this rule decides exactly as for everyone, with no extra approval step."""
    if principal.source in ("ingress", "remote") or (principal.source == "dev" and dev_mode):
        return True
    if conn is not None and principal.source == "local":
        from . import service_identity

        return service_identity.local_door_ok(conn, principal)
    return False


KIOSK_ROLE = "kiosk"


def is_wall_account(conn: sqlite3.Connection, user_id: str) -> bool:
    """SEC-WXD L1: a wall-display account - an enabled wall profile, or an active `kiosk` allow binding (direct or through a
    group). Such an account is an unattended screen, never a person who opens doors (CR-033 4.1 step 1)."""
    try:
        if conn.execute("SELECT 1 FROM wall_profiles WHERE user_id = ? AND enabled = 1", (user_id,)).fetchone():
            return True
    except sqlite3.OperationalError:
        pass
    p = Principal(user_id, "", "", "internal")
    return any(b["role_id"] == KIOSK_ROLE and b["effect"] == "allow" for b in rbac_active_bindings(conn, p))


def check(conn: sqlite3.Connection, principal: Principal, station_id: str, relay: int | None = None, entity_id: str | None = None, *, dev_mode: bool = False) -> DoorDecision:
    """May `principal` open this WisKey door? `entity_id` when the request named a lock entity (the tile path); else the
    entities the door map links to (station, relay) - or to any relay of the station when `relay` is None (the WisKey
    screen's permission gate, before the body names the relay)."""
    if not identity_ok(principal, dev_mode, conn):
        return DoorDecision(False, "identity_unmapped")
    from .active_users import is_disabled

    if is_disabled(conn, principal.user_id):  # CR-ACTIVE-USER-REST-2438: the one rule - disabled on either side (services/active_users)
        return DoorDecision(False, "user_inactive")
    if is_wall_account(conn, principal.user_id):
        return DoorDecision(False, "wall_account")
    release = authorize(conn, principal, DOOR_OPEN, (STATION, station_id))
    if release.reason == "explicit_deny":
        return _from(release, DOOR_OPEN)
    entities = [entity_id] if entity_id else intercom_doors.entities_for(conn, station_id, relay)
    unlock, unlock_deny = _unlock_decisions(conn, principal, entities)
    if unlock_deny is not None:
        return _from(unlock_deny, UNLOCK)
    if release.allowed:
        return _from(release, legacy_name_of(conn, release.role_id, DOOR_OPEN) or DOOR_OPEN)
    if unlock is not None:
        return _from(unlock, UNLOCK)
    return DoorDecision(False, release.reason if release.reason == "user_inactive" else "no_binding")


def is_door_entity(conn: sqlite3.Connection, entity_id: str) -> bool:
    """A WisKey lock entity, or any entity the door map links to a relay."""
    return intercom_doors.is_wiskey_lock(conn, entity_id) or intercom_doors.map_row(conn, entity_id) is not None


def placement_allowed(conn: sqlite3.Connection, principal: Principal, entity_id: str) -> bool:
    """SEC-WXD M2 (the T055 B1 rule for cameras, applied to WisKey doors): placing a door's lock entity on a floor - or
    taking it off one, which can lift a deny that sat there - widens or changes who holds `door.unlock` for that door, so
    only someone who already holds `door.unlock` for it on its CURRENT chain (installation, or a floor it has its own
    anchor on; an unplaced one: installation only), with no deny on any of its floors, may do it. A role administrator
    (`rbac.roles.manage` at the installation) may too: they can grant door.unlock directly anyway."""
    if authorize(conn, principal, "rbac.roles.manage", INSTALLATION).allowed:
        return True
    allow, deny = _unlock_decisions(conn, principal, [entity_id])
    return allow is not None and deny is None


def may_open_some_door(conn: sqlite3.Connection, principal: Principal, station_id: str, *, dev_mode: bool = False) -> DoorDecision:
    """The WisKey screen's gate (before the body names the relay) and its per-station button: may this principal open at
    least one relay of this station."""
    return check(conn, principal, station_id, None, None, dev_mode=dev_mode)


def door_access_map(conn: sqlite3.Connection, principal: Principal, station_ids: list[str], *, dev_mode: bool = False) -> dict[str, bool]:
    """Per station: whether this principal may open a door there (the WisKey screen shows the open button only then)."""
    return {sid: may_open_some_door(conn, principal, sid, dev_mode=dev_mode).allowed for sid in station_ids}


# ---------------------------------------------------------------- why a lock cannot be opened (UNLOCK-REASON-2370)

# The closed set of answers `unlock_reason` gives; the screens say one Hebrew sentence per value (frontend lock-reason.ts).
UNLOCK_REASONS = ("ok", "no_permission", "door_not_mapped", "alarm_managed", "not_placed", "wall_profile", "no_control")


class UnlockScope:
    """The caller's `door.unlock` reach, built once per request: installation-wide, or the floors (and mapped entities) it is held on.
    The same lookup the lock rows always used (ha_scope.visible_floors / placements / entity_visible), kept in one place."""

    def __init__(self, conn: sqlite3.Connection, principal: Principal) -> None:
        self.wide, self.floors = ha_scope.visible_floors(conn, principal, UNLOCK)
        self.placed = ha_scope.placements(conn) if self.floors and not self.wide else {}

    @property
    def holds_somewhere(self) -> bool:
        return self.wide or bool(self.floors)

    def sees(self, entity_id: str) -> bool:
        return ha_scope.entity_visible(self.wide, self.floors, self.placed, entity_id)


def unlock_reason(conn: sqlite3.Connection, principal: Principal, entity_id: str, *, wiskey: bool, alarm_managed: bool = False, can_control: bool = True, scope: UnlockScope | None = None) -> str:
    """THE rule behind a lock's `can_unlock` (`can_unlock` is `unlock_reason(...) == "ok"`): why this caller may not unlock this lock,
    or "ok". One function for the devices panel (`GET /devices/items?kind=locks`), the single-entity view (`GET /ha/entities/{id}`)
    and the WisKey open button, so no screen can say something the others do not. Display only, never authority - the action route
    decides again. Order (the first that applies):

    - `alarm_managed`: the alarm section owns the control.
    - an intercom (WisKey) door: `door_not_mapped` when the door map does not resolve it (nothing else is evaluated - the door has no
      station to check a grant against); else the one door rule (`check`): `wall_profile` for a wall-display account, `not_placed`
      when the caller's door grant is bound to floors and this lock is not placed there, otherwise `no_permission`.
    - any other lock: `no_permission` without `door.unlock` anywhere, `not_placed` when it is held on floors only and the lock is not
      on them, `no_control` without `ha.entity.control` at the lock (`can_control`).

    The answer is a reason code only - no station, floor or role names - so a caller learns nothing about the configuration."""
    if alarm_managed:
        return "alarm_managed"
    scope = scope or UnlockScope(conn, principal)
    if wiskey:
        try:
            target = intercom_doors.resolve(conn, entity_id)
        except ApiError:
            return "door_not_mapped"
        # a developer identity counts as identified here (it never exists in the add-on; the route decides for real)
        decision = check(conn, principal, target.station_id, target.relay, entity_id=entity_id, dev_mode=True)
        if decision.allowed:
            return "ok"
        if decision.reason == "wall_account":
            return "wall_profile"
        if decision.reason == "no_binding" and not scope.wide and scope.floors and not scope.sees(entity_id):
            return "not_placed"
        return "no_permission"
    if not scope.holds_somewhere:
        return "no_permission"
    if not scope.sees(entity_id):
        return "no_permission" if getattr(scope.floors, "everywhere", False) else "not_placed"  # held everywhere: a denied place keeps it, not a missing mark
    return "ok" if can_control else "no_control"
