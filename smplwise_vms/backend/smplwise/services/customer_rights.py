"""CUSTOMER-ROLE-2800 (docs/changes/CUSTOMER-ROLE-2800.md): the two permissions of the built-in role "customer management".

`energy.manage` keeps the customers and the accounts, and with them the tariffs, the VAT, the billing settings and the meters; so does
`water.manage`, and `tenants.manage` reaches far beyond the customers too. Somebody who only keeps the customers gets these two instead:

* `customers.manage`: the customers with their places and people, the match with a resident, the turnover, the accounts;
* `customers.bills`: amounts, and the bills until they were sent.

An action asks for the permission it always asked for; `INSTEAD` names the one that opens it as well. An action that is not to be opened
goes on asking by itself (`rbac.require`), so a route that is added later is closed until somebody decides otherwise.

Both count for the whole installation only, and a role that carries one of them is bound to nothing smaller (`refuse_smaller`): the
accounts and the bills are not told apart by building yet."""
from __future__ import annotations

import sqlite3
from typing import Any, Callable, Iterable

from ..errors import ApiError
from ..i18n import t
from ..rbac import INSTALLATION, Principal, authorize, require

MANAGE, BILLS = "customers.manage", "customers.bills"
INSTEAD: dict[str, tuple[str, ...]] = {
    "energy.manage": (MANAGE,), "water.manage": (MANAGE,), "tenants.manage": (MANAGE,),
    "energy.bills": (BILLS,), "water.bills": (BILLS,),
    "energy.view": (MANAGE, BILLS), "water.view": (MANAGE, BILLS),  # the usage of an account, not the meters' own screens
}


def opened_by(allows: Callable[[str], bool], permission: str) -> str | None:
    """Which of the new permissions opens what `permission` opens; `allows` answers for the whole installation."""
    return next((p for p in INSTEAD.get(permission, ()) if allows(p)), None)


def has(conn: sqlite3.Connection, principal: Principal, *permissions: str) -> bool:
    """Any one of them for the whole installation, or what stands instead of it."""
    def allows(p: str) -> bool:
        return authorize(conn, principal, p, INSTALLATION).allowed

    return any(allows(p) or opened_by(allows, p) is not None for p in permissions)


def need(conn: sqlite3.Connection, principal: Principal, permission: str, scope: tuple[str, str] = INSTALLATION) -> None:
    """`rbac.require` of the permission, or of what stands instead of it. The refusal, and its line in the log, name the first."""
    if not authorize(conn, principal, permission, scope).allowed:
        other = opened_by(lambda p: authorize(conn, principal, p, INSTALLATION).allowed, permission)
        if other is not None:
            require(conn, principal, other, INSTALLATION)
            return
    require(conn, principal, permission, scope)


def refuse_smaller(role_id: str, permissions: Iterable[str], scopes: Iterable[str]) -> None:
    """A role with one of the two, for a site, a building or anything smaller: refused, an allow and a deny alike."""
    if {MANAGE, BILLS} & set(permissions) and any(s != INSTALLATION[0] for s in scopes):
        raise ApiError(422, "scope_not_allowed_for_role", t("rbac.customers_installation_only"), details={"role_id": role_id})


def itself(conn: sqlite3.Connection, principal: Principal, permission: str) -> bool:
    """The permission and not what stands instead of it: bills that go out by themselves and manual readings stay with it."""
    return authorize(conn, principal, permission, INSTALLATION).allowed


def automatic_issue(conn: sqlite3.Connection, principal: Principal, manage: str, mode: Any, was: Any = None) -> None:
    """Turning the automatic issue on: `manage` itself (the audited 403). An account that has it already keeps it."""
    if mode == "issue" and was != "issue":
        require(conn, principal, manage, INSTALLATION)


ISSUED_ACTS = frozenset({"paid", "void", "correct"})  # they change a bill that went out: the bills permission itself, also where the bill can be issued


def own_actions(conn: sqlite3.Connection, principal: Principal, bills: str, bill: dict[str, Any]) -> dict[str, Any]:
    """The bill with the actions this caller may take, for the screen that draws a button for each."""
    if itself(conn, principal, bills):
        return bill
    return {**bill, "actions": [a for a in bill["actions"] if a not in ISSUED_ACTS]}


def by_name(conn: sqlite3.Connection, principal: Principal, bills: str, accounts: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """The accounts with what their tariff costs only for the bills permission itself; for whoever keeps the customers a tariff is its name."""
    if itself(conn, principal, bills):
        return accounts
    return [{**a, "tariff": {k: v for k, v in a["tariff"].items() if k in ("id", "name", "kind")}} for a in accounts]
