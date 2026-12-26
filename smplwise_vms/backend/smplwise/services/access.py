"""Camera scope (T055): the ONE rule for which cameras a caller reaches with a permission, shared by every router that
serves something camera-bearing - the camera list, snapshots, live and playback, recordings and frames, events (list,
facets, summary, timeline, windows, thumbnails, the push socket), cases and their items, exports, rules, search,
saved views, NVR camera settings and the floor map's camera anchors. No router filters cameras on its own.

A camera's scope chain is the camera itself, every floor it is anchored on (with their buildings and sites) and the
installation (rbac.scope_chain). The caller holds `permission` on the camera when an allow binding lies anywhere on that
chain and no deny binding does - deny-overrides, exactly like every other target (HA_IDENTITY_RBAC_HE.md §15). An
unanchored camera is reached only through the installation or a binding on the camera itself."""
from __future__ import annotations

import sqlite3
from dataclasses import dataclass, field
from typing import Any, Iterable

from ..rbac import INSTALLATION, Decision, Evaluator, Principal, _active_bindings, authorize, camera_denies, require, role_permissions
from . import page_access


def event_entity(ev: dict[str, Any]) -> str | None:
    """The entity an event is about, None when it is about none (an event of a recorder, of the product)."""
    return (ev.get("details") or {}).get("entity_id") if ev.get("source") == "ha" else None


@dataclass(frozen=True)
class CameraScope:
    """The cameras one caller reaches with one permission, computed once per request (never cached across requests:
    a binding change is seen by the very next call). `everything` = installation-wide with no deny touching any
    camera - every camera, including ones registered later in the same request."""

    permission: str
    everything: bool
    ids: frozenset[str] = field(default_factory=frozenset)
    denied: frozenset[str] = field(default_factory=frozenset)  # cameras an explicit deny on their chain takes away

    def allows(self, camera_id: str | None) -> bool:
        return bool(camera_id) and (self.everything or camera_id in self.ids)

    def any(self) -> bool:
        return self.everything or bool(self.ids)

    def filter(self, rows: Iterable[Any], key: str = "camera_id") -> list[Any]:
        """Rows (dicts or sqlite rows) whose `key` names a camera in scope; camera-less rows only for `everything`."""
        out = []
        for r in rows:
            cid = r[key] if not isinstance(r, dict) else r.get(key)
            if self.everything or (cid and cid in self.ids):
                out.append(r)
        return out


def _chains(conn: sqlite3.Connection) -> dict[str, set[tuple[str, str]]]:
    """Every registered camera's scope chain in three queries (the batched form of rbac.scope_chain('camera', …))."""
    # CR-RBAC-EVAL-2438 (02:P3-4, owner decision O20 a): a deleted building no longer sits under its site (rbac.scope_chain); its own
    # node stays in the chain so a deny bound on it still bites - an allow bound on it is already gone (rbac._active_bindings)
    buildings = {r["id"]: r["site_id"] for r in conn.execute("SELECT id, site_id FROM buildings WHERE deleted_at IS NULL").fetchall()}
    floors = {r["id"]: r["building_id"] for r in conn.execute("SELECT id, building_id FROM floors WHERE deleted_at IS NULL").fetchall()}
    chains: dict[str, set[tuple[str, str]]] = {r["id"]: {("camera", r["id"]), INSTALLATION} for r in conn.execute("SELECT id FROM cameras").fetchall()}
    anchored = [(a["resource_id"], a["floor_id"]) for a in conn.execute("SELECT resource_id, floor_id FROM map_anchors WHERE resource_type = 'camera' AND effective_to IS NULL").fetchall()]
    # CR-009: a camera in a shared room hangs on every floor that shows the room (the one helper, services/shared_spaces)
    from .shared_spaces import mirrored_anchor_floors

    anchored += [(rid, fid) for (rtype, rid), pairs in mirrored_anchor_floors(conn).items() if rtype == "camera" for fid, _home in pairs]
    for cid, fid in anchored:
        chain = chains.get(cid)
        if chain is None or fid not in floors:
            continue
        chain.add(("floor", fid))
        bid = floors[fid]
        chain.add(("building", bid))
        if bid in buildings:
            chain.add(("site", buildings[bid]))
    return chains


def _limited_scope(conn: sqlite3.Connection, lim: page_access.Limits, permission: str, bindings: list[sqlite3.Row], deny: set[tuple[str, str]]) -> CameraScope:
    """PAGE-ACCESS-2770: `camera_scope` of a person whose allow bindings a page / recorder choice narrows. The decision for each camera is
    rbac.Evaluator's own (a test compares them). A camera the choice closes is reported in `denied`, exactly like an explicit deny: every
    reader that leaves out or refuses denied cameras (denied_cameras, the reports about every camera) then treats it the same way."""
    allow: dict[page_access.Choice | None, set[tuple[str, str]]] = {}
    for b in bindings:
        if b["effect"] != "deny":
            allow.setdefault(lim.choice(b["role_id"]), set()).add((b["scope_type"], b["scope_id"]))
    if not deny and any(INSTALLATION in nodes and (c is None or (permission not in c.withdrawn and c.every_camera(permission))) for c, nodes in allow.items()):
        return CameraScope(permission, True)
    chains = _chains(conn)
    recorder = {r["id"]: r["recorder_id"] for r in conn.execute("SELECT id, recorder_id FROM cameras").fetchall()}
    in_views = {c: page_access.view_cameras(conn, c.views) for c in allow if c is not None and c.views}
    ids: set[str] = set()
    denied: set[str] = set()
    for cid, chain in chains.items():
        if chain & deny:
            denied.add(cid)
            continue
        sources = [c for c, nodes in allow.items() if chain & nodes]
        if any(c is None or (permission not in c.withdrawn and c.camera_open(recorder.get(cid), permission, not c.views or cid in in_views[c])) for c in sources):
            ids.add(cid)
        elif sources:
            denied.add(cid)
    return CameraScope(permission, False, frozenset(ids), frozenset(denied))


def camera_scope(conn: sqlite3.Connection, principal: Principal, permission: str, *, limited: bool = True) -> CameraScope:
    """`limited=False`: what the place and the roles alone let in, before the page and recorder choice (the editor of the choice counts
    with it) - never for a decision."""
    from .active_users import is_disabled

    if is_disabled(conn, principal.user_id):  # CR-ADMIN-GATE-2438: authorize()'s rule - disabled on either side holds nothing
        return CameraScope(permission, False)
    active = _active_bindings(conn, principal)
    bindings = [b for b in active if permission in role_permissions(conn, b["role_id"])]
    deny = {(b["scope_type"], b["scope_id"]) for b in camera_denies(conn, principal, active, permission)}
    lim = page_access.limits(conn, principal, active) if limited else None
    if lim is not None:
        return _limited_scope(conn, lim, permission, bindings, deny)
    allow = {(b["scope_type"], b["scope_id"]) for b in bindings if b["effect"] != "deny"}
    if not deny and not allow:
        return CameraScope(permission, False)
    if INSTALLATION in allow and not deny:
        return CameraScope(permission, True)
    chains = _chains(conn)
    denied = frozenset(cid for cid, chain in chains.items() if chain & deny)
    ids = frozenset(cid for cid, chain in chains.items() if chain & allow and cid not in denied)
    return CameraScope(permission, False, ids, denied)


def denied_cameras(conn: sqlite3.Connection, principal: Principal, *permissions: str) -> frozenset[str]:
    """REPORTS-SCOPE-2660: the cameras an explicit deny takes away from an installation-wide reader of a page about every camera - a deny
    binding of a role that carries any of `permissions`, on the camera or on a floor, building or site it hangs on (`camera_scope(...).denied`,
    deny-overrides). Empty for a reader without such a deny, who keeps exactly what he had. Readers of a list or a summary (the recording
    proof, its month, the recording section of the building report) do not get these cameras and are told how many are not shown; a signed
    document that cannot be cut (the recording certificate) is refused instead (routers/recording_certificate.py `_reader`)."""
    out: frozenset[str] = frozenset()
    for permission in permissions:
        out |= camera_scope(conn, principal, permission).denied
    return out


@dataclass(frozen=True)
class RowScope:
    """Rows that may or may not name a camera (events, rule alerts): a camera row follows the camera scope, a
    camera-less row the installation-wide grant (an installation deny takes it away; a camera deny does not - security
    review T055 M3).

    PAGE-ACCESS-2770-SWEEP: a camera-less row that a RECORDER sent (its disk, its gap, its alarm input) also needs that recorder open in the
    person's recorder choice. `recorders` = the ids left open, None = every one (the person is not limited). A row that names neither a
    camera nor a recorder (a Home Assistant sensor) keeps the installation-wide rule."""

    cameras: CameraScope
    camera_less: bool
    recorders: frozenset[str] | None = None
    # SCOPE-LISTS-2820: entities whose own events and alerts this person is not shown (ha_scope.event_scope fills it; empty elsewhere)
    entities_hidden: frozenset[str] = frozenset()

    @property
    def everything(self) -> bool:
        return self.cameras.everything and self.camera_less and self.recorders is None and not self.entities_hidden

    def allows_recorder(self, recorder_id: str | None) -> bool:
        return self.recorders is None or recorder_id is None or recorder_id in self.recorders

    def allows_row(self, camera_id: str | None, recorder_id: str | None) -> bool:
        """`recorder_id` is the row's own (`events.recorder_id`) and has no default: a caller that does not know it must say so."""
        return self.cameras.allows(camera_id) if camera_id else self.camera_less and self.allows_recorder(recorder_id)

    def allows_event(self, ev: dict[str, Any]) -> bool:
        """One stored event (events_ingest.row_to_event): its row, and the entity it is about."""
        return self.allows_row(ev.get("camera_id"), ev.get("recorder_id")) and event_entity(ev) not in self.entities_hidden

    def any(self) -> bool:
        return self.camera_less or self.cameras.any()


def row_scope(conn: sqlite3.Connection, principal: Principal, permission: str) -> RowScope:
    from .page_sources import Sources  # late: page_sources reads this module's camera_scope

    who = Evaluator(conn, principal)
    wide = who.authorize(permission, INSTALLATION).allowed
    # the bindings the decision has read say whether anybody is limited at all: a notification to many people asks no further statement each
    return RowScope(camera_scope(conn, principal, permission), wide, Sources(conn, principal, who._bindings).open_recorders(permission) if wide else None)


def camera_reach_for_placement(conn: sqlite3.Connection, principal: Principal) -> CameraScope:
    """The cameras an editor may place, move or remove on a map (security review T055 B1): placing a camera on a floor
    widens who reaches it (every reader of that floor, and its camera-scoped users get that floor's drawing), so the
    actor must already hold placement.edit on the camera's CURRENT chain (a floor / building / site it hangs on, the
    installation, or the camera itself) - reading it is not enough (re-review: a viewer of one camera could otherwise
    carry it onto a floor they edit). An unanchored camera is therefore placed only by an installation-wide holder.
    Cameras explicitly denied to the actor for map.read or placement.edit are never theirs to place."""
    place = camera_scope(conn, principal, "placement.edit")
    reads_denied = camera_scope(conn, principal, "map.read").denied
    ids = frozenset(r[0] for r in conn.execute("SELECT id FROM cameras").fetchall()) if place.everything else place.ids
    denied = place.denied | reads_denied
    return CameraScope("placement.edit", False, ids - denied, denied)


def require_camera_placement(conn: sqlite3.Connection, principal: Principal, camera_id: str) -> None:
    if not camera_reach_for_placement(conn, principal).allows(camera_id):
        require(conn, principal, "map.read", ("camera", camera_id))  # the audited 403 (an explicit deny names itself)
        require(conn, principal, "placement.edit", ("camera", camera_id))


def entity_anchor_floors(conn: sqlite3.Connection, entity_id: str) -> set[str]:
    """The live floors an HA entity is anchored on (its own anchors; a shared room's mirrors are not anchors)."""
    return {r[0] for r in conn.execute(
        "SELECT DISTINCT a.floor_id FROM map_anchors a JOIN floors f ON f.id = a.floor_id "
        "WHERE a.resource_type = 'ha_entity' AND a.resource_id = ? AND a.effective_to IS NULL AND f.deleted_at IS NULL", (entity_id,)).fetchall()}


def entity_placement_allowed(conn: sqlite3.Connection, principal: Principal, entity_id: str) -> bool:
    """FIX-SA4-2572 (fourth deep review SA4-01, owner decision a): placing an HA entity on a floor widens who reaches it (an
    entity's reach is the floors it is anchored on - services/ha_scope.placements - so every device-control and alarm holder of
    the floor gets it). The camera rule (security review T055 B1, `camera_reach_for_placement`) applies: an entity already
    anchored somewhere is placed again only by an editor holding placement.edit on one of the floors it is on now, with no
    explicit deny (placement.edit or map.read) on any of them; an entity anchored nowhere only by an installation-wide
    placement.edit holder (as an unanchored camera, and an unmapped area - building_scope.RemapGuard, owner Q6a).
    AREA-RULE-2830: never an entity whose area is denied to him and that stands on no floor of his (ha_scope.area_kept)."""
    from .ha_scope import area_kept

    if entity_id in area_kept(conn, principal):
        return False
    floors = entity_anchor_floors(conn, entity_id)
    if not floors:
        return authorize(conn, principal, "placement.edit", INSTALLATION).allowed
    for fid in floors:
        for perm in ("placement.edit", "map.read"):
            if authorize(conn, principal, perm, ("floor", fid)).reason == "explicit_deny":
                return False
    return any(authorize(conn, principal, "placement.edit", ("floor", fid)).allowed for fid in sorted(floors))


def visible_camera_ids(conn: sqlite3.Connection, principal: Principal, permission: str = "map.read") -> set[str] | None:
    """None = every camera; otherwise the set of camera ids the caller reaches with `permission` (camera_scope)."""
    scope = camera_scope(conn, principal, permission)
    return None if scope.everything else set(scope.ids)


def camera_decision(conn: sqlite3.Connection, principal: Principal, camera_id: str, permission: str) -> Decision:
    return authorize(conn, principal, permission, ("camera", camera_id))


def camera_allowed(conn: sqlite3.Connection, principal: Principal, camera_id: str, permission: str) -> bool:
    return camera_decision(conn, principal, camera_id, permission).allowed


def require_camera(conn: sqlite3.Connection, principal: Principal, camera_id: str, permission: str) -> Decision:
    """Refuse (403 with an audit row naming the camera and the reason) unless the caller holds `permission` on this
    camera; returns the allowing decision, whose binding / role / scope the caller's own audit row records."""
    return require(conn, principal, permission, ("camera", camera_id))


def camera_reach_floors(conn: sqlite3.Connection, principal: Principal, permission: str = "map.read", scope: CameraScope | None = None) -> set[str]:
    """The floors whose drawing a caller reaches through cameras (floor_reach "cameras", the site tree): each floor a
    camera in their scope is anchored on. A camera in a shared room (CR-009) hangs on the room's home floor AND the
    floors that show it; a caller who reaches it only through one of those floors must not get the OTHER floor's
    drawing - the rest of that floor is not theirs ("nothing else of the home floor"). So a shared-room camera opens a
    floor's drawing only for a binding on the camera itself (T055: camera-scoped readers get the drawing of the floors
    their camera is on)."""
    from .shared_spaces import member_share_floors

    scope = scope or camera_scope(conn, principal, permission)
    if not scope.ids:
        return set()
    room_floors = {rid: floors for (rtype, rid), floors in member_share_floors(conn).items() if rtype == "camera"}
    direct: set[str] = set()
    if set(room_floors) & scope.ids:
        direct = {b["scope_id"] for b in _active_bindings(conn, principal) if b["scope_type"] == "camera" and b["effect"] != "deny" and permission in role_permissions(conn, b["role_id"])}
    ids = sorted(scope.ids)
    out: set[str] = set()
    for r in conn.execute(f"SELECT DISTINCT resource_id, floor_id FROM map_anchors WHERE resource_type = 'camera' AND effective_to IS NULL AND resource_id IN ({','.join('?' * len(ids))})", ids).fetchall():
        if r["resource_id"] not in room_floors or r["resource_id"] in direct:
            out.add(r["floor_id"])
    for rid, floors in room_floors.items():
        if rid in scope.ids and rid in direct:
            out |= floors
    return out


def floor_reach(conn: sqlite3.Connection, principal: Principal, floor_id: str, permission: str = "map.read") -> str | None:
    """How the caller reaches a floor's map: "floor" (a binding on the floor or above), "cameras" (only through
    camera-scoped bindings for cameras anchored there - the drawing and those cameras, nothing else of the floor)
    or None."""
    if authorize(conn, principal, permission, ("floor", floor_id)).allowed:
        return "floor"
    if floor_id in camera_reach_floors(conn, principal, permission):
        return "cameras"
    return None


def require_floor_read(conn: sqlite3.Connection, principal: Principal, floor_id: str, permission: str = "map.read") -> str:
    reach = floor_reach(conn, principal, floor_id, permission)
    if reach is None:
        require(conn, principal, permission, ("floor", floor_id))  # the audited 403
    return reach or "floor"
