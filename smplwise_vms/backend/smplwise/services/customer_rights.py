"""CUSTOMER-ROLE-2800 (docs/changes/CUSTOMER-ROLE-2800.md): the two permissions of the built-in role "customer management".

`energy.manage` keeps the customers and the accounts, and with them the tariffs, the VAT, the billing settings and the meters; so does
`water.manage`, and `tenants.manage` reaches far beyond the customers too. Somebody who only keeps the customers gets these two instead:

* `customers.manage`: the customers with their places and people, the match with a resident, the turnover, the accounts;
* `customers.bills`: amounts, and the bills until they were sent.

An action asks for the permission it always asked for; `INSTEAD` names the one that opens it as well. An action that is not to be opened
goes on asking by itself (`rbac.require`), so a route that is added later is closed until somebody decides otherwise.

Both count for the whole installation only, and a role that carries one of them is bound to nothing smaller (`refuse_smaller`): the
accounts and the bills are not told apart by building yet.

Each of the two serves the electricity and the water, so it is not taken away while the pages of one of them are open (PAGE-ACCESS-2770).
It therefore stands instead of `energy.*` or `water.*` only while a page of the bills of that utility is open to the person, whichever
other page the route is served to as well."""
from __future__ import annotations

import sqlite3
from typing import Any, Callable, Iterable, Mapping

from ..errors import ApiError
from ..i18n import t
from ..rbac import INSTALLATION, Decision, Evaluator, Principal, authorize, require

MANAGE, BILLS = "customers.manage", "customers.bills"
INSTEAD: dict[str, tuple[str, ...]] = {
    "energy.manage": (MANAGE,), "water.manage": (MANAGE,), "tenants.manage": (MANAGE,),
    "energy.bills": (BILLS,), "water.bills": (BILLS,),
    "energy.view": (MANAGE, BILLS), "water.view": (MANAGE, BILLS),  # the usage of an account, not the meters' own screens
}
BILLS_ROUTES = {"energy": "/energy/bills", "water": "/infra/water/bills"}  # the route of the bills' screens, by the module of a permission


def _other(conn: sqlite3.Connection, judge: Callable[[str, tuple[str, str]], Decision], permission: str, scope: tuple[str, str]) -> str | None:
    """Which of the two opens what `permission` opens in `scope`. None while the customers are switched off, and for somebody who was blocked
    from the permission itself: a block wins over whatever stands instead."""
    from .customers import enabled

    if not enabled(conn) or judge(permission, scope).reason == "explicit_deny":
        return None
    return next((p for p in INSTEAD.get(permission, ()) if judge(p, INSTALLATION).allowed), None)


def instead(conn: sqlite3.Connection, principal: Principal, judge: Callable[[str, tuple[str, str]], Decision], permission: str,
            scope: tuple[str, str] = INSTALLATION) -> str | None:
    """Which of the two opens what `permission` opens in `scope`, while the pages of the bills of that utility are open to this person."""
    from .page_access import routes_open

    other, bills = _other(conn, judge, permission, scope), BILLS_ROUTES.get(permission.partition(".")[0])
    return other if other is None or bills is None or routes_open(conn, principal, (bills,)) else None


def has(conn: sqlite3.Connection, principal: Principal, *permissions: str) -> bool:
    """Any one of them for the whole installation, or what stands instead of it."""
    judge = Evaluator(conn, principal).authorize
    return any(judge(p, INSTALLATION).allowed or instead(conn, principal, judge, p) is not None for p in permissions)


def need(conn: sqlite3.Connection, principal: Principal, permission: str, scope: tuple[str, str] = INSTALLATION) -> None:
    """`rbac.require` of the permission, or of what stands instead of it. The refusal, and its line in the log, name the first, or the closed
    page of whoever holds what stands instead."""
    from . import page_access, page_routes

    judge = Evaluator(conn, principal).authorize
    if not judge(permission, scope).allowed:
        other, bills = _other(conn, judge, permission, scope), BILLS_ROUTES.get(permission.partition(".")[0])
        if other is not None:
            if bills is not None:
                page_access.enforce(conn, principal, page_routes.API_PREFIX + bills)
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


def automatic_issue(conn: sqlite3.Connection, principal: Principal, manage: str, body: dict[str, Any], was: Mapping[str, Any] | None = None) -> None:
    """Turning the automatic issue on: `manage` itself (the audited 403). An account that issues by itself goes on; one that was stopped and
    goes on again by somebody without `manage` starts with drafts, as after a turnover (`body` is what will be saved)."""
    had = was is not None and was["auto_mode"] == "issue"
    if body.get("auto_mode") == "issue" and not had:
        require(conn, principal, manage, INSTALLATION)
    if had and was["status"] != "active" and body.get("status") == "active" and body.get("auto_mode") in (None, "issue") and not itself(conn, principal, manage):
        body["auto_mode"] = "draft"


ISSUED_ACTS = frozenset({"paid", "void", "correct"})  # they change a bill that went out: the bills permission itself, also where the bill can be issued
DRAFT_ACTS = frozenset({"recalculate", "delete", "issue"})


def _of_the_office(bill: Mapping[str, Any]) -> bool:
    """A draft that comes instead of a bill that went out is a correction, until it is issued."""
    return bill["state"] == "draft" and bill["replaces_bill_id"] is not None


def on_draft(conn: sqlite3.Connection, principal: Principal, bills: str, bill: Mapping[str, Any]) -> None:
    """Every action that changes a draft: a correction belongs to the bills permission itself (the audited 403)."""
    if _of_the_office(bill):
        require(conn, principal, bills, INSTALLATION)


def own_actions(conn: sqlite3.Connection, principal: Principal, bills: str, row: Mapping[str, Any], bill: dict[str, Any]) -> dict[str, Any]:
    """The bill with the actions this caller may take, for the screen that draws a button for each."""
    if itself(conn, principal, bills):
        return bill
    closed = ISSUED_ACTS | DRAFT_ACTS if _of_the_office(row) else ISSUED_ACTS
    return {**bill, "actions": [a for a in bill["actions"] if a not in closed]}


def by_name(conn: sqlite3.Connection, principal: Principal, bills: str, accounts: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """The accounts with what their tariff costs only for the bills permission itself; for whoever keeps the customers a tariff is its name."""
    if itself(conn, principal, bills):
        return accounts
    return [{**a, "tariff": {k: v for k, v in a["tariff"].items() if k in ("id", "name", "kind")}} for a in accounts]
