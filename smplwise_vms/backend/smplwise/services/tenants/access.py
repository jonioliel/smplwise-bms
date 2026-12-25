"""TENANTS-CORE-2690: who sees and does what in Tenant Relations (CR-TENANTS-2690 sections 5.10, 7.2, 7.3).

* The module switch first: while `tenants.enabled` is off every operator route answers the uniform "not found" before any permission
  check (the settings routes excepted: they turn it on).
* Scope: every permission is evaluated on the BUILDING (the scope chain building -> site -> installation); a binding on one building
  reaches that building's floors, units and cards and nothing of another building. A row of a building the caller may not read answers
  "not found", never "forbidden" (no probing of ids). A floor binding grants nothing here.
* The committee visibility settings are a second condition on top of the permission, never a replacement (CR 7.3). They bind a
  COMMITTEE-BOUND caller: a holder of `tenants.committee` on the building who does not hold `tenants.manage` there. The management
  company and the system administrator (who holds every tenants permission, the committee marker included) are never bound by them,
  also when a committee role is bound to them as well (owner decision on review M3):
    - phone numbers: `tenants.phones`, or `tenants.committee` and the building's `committee.phones` on (CR 7.3 as written; the committee
      roles do not carry `tenants.phones`, so "off" takes the numbers away from every committee holder);
    - who paid: `tenants.payments.view`; for a committee-bound caller `committee.payments` = `committee` (granted to the whole
      committee), `chair_treasurer` (allowed, not granted: the treasurer role carries the permission), `nobody` (taken away, also from
      the treasurer);
    - the resident file: `tenants.file` for the full file; a committee-bound caller's level is `committee_file()` (row FILE applies it);
    - sending messages: `tenants.messages.send`, for a committee-bound caller only while `committee.messages` is on.
A setting that is turned off takes the data away on the next request: nothing here is cached beyond one request."""
from __future__ import annotations

import sqlite3
from typing import Any

from ...errors import not_found
from ...rbac import INSTALLATION, Evaluator, Principal, _active_bindings, effective_permissions, permissions_anywhere, role_permissions, scope_chain
from .. import page_access, page_routes
from . import settings_doc as sd
from .model import COMMITTEE, FILE, MANAGE, MESSAGES_SEND, PAYMENTS_VIEW, PERMISSIONS, PHONES, SYSTEM_CONFIGURE

NOT_FOUND = "הפריט לא נמצא."
PAYMENTS_ROUTE = page_routes.API_PREFIX + "/tenants/charges"  # its pages are the pages of the payments
MESSAGES_ROUTE = page_routes.API_PREFIX + "/tenants/messages"  # and of the messages


def module_on(conn: sqlite3.Connection) -> bool:
    return sd.module_on(conn)


def gate(conn: sqlite3.Connection) -> None:
    """The uniform 404 while the module is off (before any permission check)."""
    if not module_on(conn):
        raise not_found(NOT_FOUND)


def live_buildings(conn: sqlite3.Connection) -> list[sqlite3.Row]:
    return conn.execute(
        "SELECT b.id, b.name, b.site_id, s.name AS site_name FROM buildings b JOIN sites s ON s.id = b.site_id "
        "WHERE b.deleted_at IS NULL AND s.deleted_at IS NULL ORDER BY s.sort_order, s.name, b.sort_order, b.name").fetchall()


def building_of_floor(conn: sqlite3.Connection, floor_id: str) -> str | None:
    row = conn.execute("SELECT f.building_id FROM floors f JOIN buildings b ON b.id = f.building_id "
                       "WHERE f.id = ? AND f.deleted_at IS NULL AND b.deleted_at IS NULL", (floor_id,)).fetchone()
    return row[0] if row else None


class Viewer:
    """One caller inside one request: permissions per building (one Evaluator, each answer remembered for the request) and the
    committee rules. `doc` is the settings document of this request."""

    def __init__(self, conn: sqlite3.Connection, principal: Principal):
        self.conn = conn
        self.principal = principal
        self._ev = Evaluator(conn, principal)
        self._cache: dict[tuple[str, str], bool] = {}
        self._doc: dict[str, Any] | None = None
        self._anywhere: set[str] | None = None
        self._bound: dict[str, bool] = {}
        self._pages: dict[tuple[str, str], bool] = {}

    @property
    def doc(self) -> dict[str, Any]:
        if self._doc is None:
            self._doc = sd.read(self.conn)
        return self._doc

    def holds(self, permission: str, building_id: str) -> bool:
        key = (permission, building_id)
        if key not in self._cache:
            self._cache[key] = self._ev.authorize(permission, ("building", building_id)).allowed
        return self._cache[key]

    def holds_installation(self, permission: str) -> bool:
        key = (permission, "*")
        if key not in self._cache:
            self._cache[key] = self._ev.authorize(permission, INSTALLATION).allowed
        return self._cache[key]

    def anywhere(self) -> set[str]:
        if self._anywhere is None:
            self._anywhere = set(permissions_anywhere(self.conn, self.principal))
        return self._anywhere

    def buildings_with(self, permission: str) -> list[sqlite3.Row]:
        return [b for b in live_buildings(self.conn) if self.holds(permission, b["id"])]

    def setting(self, key: str, building_id: str | None) -> Any:
        return sd.effective(self.conn, key, building_id, doc=self.doc)

    # -------------------------------------------------- the committee rules (CR 7.3)

    def committee_bound(self, building_id: str) -> bool:
        """A committee holder who does not manage the building: the committee settings decide what this caller sees beyond the
        committee role's own permissions. A holder of `tenants.manage` is never bound by them. RESIDENTS-PAGE-2811: who is bound follows
        from the roles, whatever pages are open to the caller; what the committee is GIVEN asks `holds(COMMITTEE)`."""
        if building_id not in self._bound:
            self._bound[building_id] = not self.holds(MANAGE, building_id) and (self.holds(COMMITTEE, building_id) or (
                page_access.any_choice(self.conn) and COMMITTEE in effective_permissions(self.conn, self.principal, ("building", building_id), limited=False)))
        return self._bound[building_id]

    def committee_page(self, building_id: str, route: str) -> bool:
        """RESIDENTS-PAGE-2811, COMMITTEE-WORDS-2820: a page of this route (PAYMENTS_ROUTE, MESSAGES_ROUTE) is open in a role that makes the
        caller a committee holder of this building."""
        key = (building_id, route)
        if key not in self._pages:
            self._pages[key] = self.holds(COMMITTEE, building_id) and self._page_open(building_id, route)
        return self._pages[key]

    def _page_open(self, building_id: str, route: str) -> bool:
        bindings = _active_bindings(self.conn, self.principal)
        lim = page_access.limits(self.conn, self.principal, bindings)
        if lim is None:
            return True
        rule, chain = page_routes.rule_for(route), set(scope_chain(self.conn, "building", building_id))
        roles = {b["role_id"] for b in bindings if b["effect"] != "deny" and (b["scope_type"], b["scope_id"]) in chain and COMMITTEE in role_permissions(self.conn, b["role_id"])}
        return rule is not None and any(c is None or not c.pages.isdisjoint(rule.pages) for c in map(lim.choice, roles))

    def sees_phones(self, building_id: str) -> bool:
        if self.holds(PHONES, building_id):
            return True
        return self.holds(COMMITTEE, building_id) and bool(self.setting("committee.phones", building_id))

    def sees_payments(self, building_id: str) -> bool:
        if self.committee_bound(building_id):
            mode = self.setting("committee.payments", building_id)
            if mode == "nobody":
                return False
            return self.holds(PAYMENTS_VIEW, building_id) or (mode == "committee" and self.committee_page(building_id, PAYMENTS_ROUTE))
        return self.holds(PAYMENTS_VIEW, building_id)

    def committee_file(self, building_id: str) -> str | None:
        """The committee's level of the resident file on this building (`basic` / `with_payments` / `full`), None for a caller who is
        not committee-bound (they see the full file with `tenants.file`, nothing without it)."""
        if not self.committee_bound(building_id):
            return None
        return str(self.setting("committee.file", building_id))

    def sees_full_file(self, building_id: str) -> bool:
        if self.committee_bound(building_id):
            level = self.committee_file(building_id)
            return level == "full" and self.holds(COMMITTEE, building_id) or level != "basic" and self.holds(FILE, building_id)
        return self.holds(FILE, building_id)

    def may_send_messages(self, building_id: str) -> bool:
        if not self.holds(MESSAGES_SEND, building_id):
            return False
        return not self.committee_bound(building_id) or bool(self.setting("committee.messages", building_id))

    # -------------------------------------------------- summaries for the screens

    def can_anywhere(self) -> dict[str, bool]:
        held = self.anywhere()
        return {p.split(".", 1)[1].replace(".", "_"): p in held for p in PERMISSIONS}

    def may_configure(self) -> dict[str, Any]:
        """The settings screen: `mgmt` = tenants.configure at the installation, `sys` = system.configure at the installation, and the
        buildings whose overrides this caller may change as the management."""
        return {"mgmt": self.holds_installation("tenants.configure"), "sys": self.holds_installation(SYSTEM_CONFIGURE),
                "mgmt_buildings": [b["id"] for b in self.buildings_with("tenants.configure")]}
