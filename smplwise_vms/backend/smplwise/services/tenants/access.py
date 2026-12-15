"""TENANTS-CORE-2690: who sees and does what in Tenant Relations (CR-TENANTS-2690 sections 5.10, 7.2, 7.3).

* The module switch first: while `tenants.enabled` is off every operator route answers the uniform "not found" before any permission
  check (the settings routes excepted: they turn it on).
* Scope: every permission is evaluated on the BUILDING (the scope chain building -> site -> installation); a binding on one building
  reaches that building's floors, units and cards and nothing of another building. A row of a building the caller may not read answers
  "not found", never "forbidden" (no probing of ids). A floor binding grants nothing here.
* The committee visibility settings are a second condition on top of the permission, never a replacement (CR 7.3). For a holder of
  `tenants.committee` on the building, a category is visible only when the building's setting allows it, and then when the holder has
  the category's own permission or the setting itself grants it to the committee; for everyone else the permission alone decides:
    - phone numbers: `tenants.phones`; setting `committee.phones` on = allowed and granted, off = taken away from every committee holder;
    - who paid: `tenants.payments.view`; `committee.payments` = `committee` (granted to the whole committee), `chair_treasurer` (allowed,
      not granted: the treasurer role carries the permission), `nobody` (taken away);
    - the resident file: `tenants.file` for the full file; the committee's level is `committee_file()` (row FILE applies it);
    - sending messages: `tenants.messages.send`, allowed for committee holders while `committee.messages` is on.
A setting that is turned off takes the data away on the next request: nothing here is cached beyond one request."""
from __future__ import annotations

import sqlite3
from typing import Any

from ...errors import not_found
from ...rbac import INSTALLATION, Evaluator, Principal, permissions_anywhere
from . import settings_doc as sd
from .model import COMMITTEE, FILE, MESSAGES_SEND, PAYMENTS_VIEW, PERMISSIONS, PHONES, SYSTEM_CONFIGURE

NOT_FOUND = "הפריט לא נמצא."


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

    def _committee(self, building_id: str) -> bool:
        return self.holds(COMMITTEE, building_id)

    def sees_phones(self, building_id: str) -> bool:
        if self._committee(building_id):
            return bool(self.setting("committee.phones", building_id))
        return self.holds(PHONES, building_id)

    def sees_payments(self, building_id: str) -> bool:
        if self._committee(building_id):
            mode = self.setting("committee.payments", building_id)
            if mode == "nobody":
                return False
            return mode == "committee" or self.holds(PAYMENTS_VIEW, building_id)
        return self.holds(PAYMENTS_VIEW, building_id)

    def committee_file(self, building_id: str) -> str | None:
        """The committee's level of the resident file on this building (`basic` / `with_payments` / `full`), None for a non-committee
        holder (they see the full file with `tenants.file`, nothing without it)."""
        if not self._committee(building_id):
            return None
        return str(self.setting("committee.file", building_id))

    def sees_full_file(self, building_id: str) -> bool:
        if self._committee(building_id):
            return self.committee_file(building_id) == "full" or (self.holds(FILE, building_id) and self.committee_file(building_id) != "basic")
        return self.holds(FILE, building_id)

    def may_send_messages(self, building_id: str) -> bool:
        if not self.holds(MESSAGES_SEND, building_id):
            return False
        return not self._committee(building_id) or bool(self.setting("committee.messages", building_id))

    # -------------------------------------------------- summaries for the screens

    def can_anywhere(self) -> dict[str, bool]:
        held = self.anywhere()
        return {p.split(".", 1)[1].replace(".", "_"): p in held for p in PERMISSIONS}

    def may_configure(self) -> dict[str, Any]:
        """The settings screen: `mgmt` = tenants.configure at the installation, `sys` = system.configure at the installation, and the
        buildings whose overrides this caller may change as the management."""
        return {"mgmt": self.holds_installation("tenants.configure"), "sys": self.holds_installation(SYSTEM_CONFIGURE),
                "mgmt_buildings": [b["id"] for b in self.buildings_with("tenants.configure")]}
