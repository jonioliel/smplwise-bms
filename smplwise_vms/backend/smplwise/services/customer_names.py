"""OPERATOR-CUSTOMER-NAMES-2820: whether somebody who only watches the electricity or the water is told whose a meter is.

An operator holds `energy.view` and `water.view`. He sees the names, on the control page as in the lists of the accounts and of the customers (the owner,
2026-12-25), and the setting `energy.viewer_names` limits it: then he gets "customer 1042" everywhere, so that every screen goes on working and the office
still knows whom he means. Whoever manages the utility or its bills, for the installation or for the building of that customer, is never limited.

The name of an account and the name of a meter are what the site typed, and stay as they are. Reads only."""
from __future__ import annotations

import sqlite3
from collections.abc import Mapping
from typing import TYPE_CHECKING, Any

from ..i18n import register, t
from . import energy_settings as es

if TYPE_CHECKING:
    from .customer_span import Span

KEY = "energy.viewer_names"
WORKS_WITH_THEM = ("energy.bills", "energy.manage", "water.bills", "water.manage")

register("customer_names", {"number": ("לקוח {number}", "Customer {number}"), "no_number": ("לקוח", "Customer"), "unit": ("יחידה {label}", "Unit {label}")})


def limited(conn: sqlite3.Connection) -> bool:
    return bool(es.value(conn, KEY) == "number")


def may_search(conn: sqlite3.Connection, span: Span) -> bool:
    """Whether a customer can be found by his name: a name that finds him is a name that was told."""
    return not limited(conn) or span.buildings(*WORKS_WITH_THEM) is None


def instead(number: Any) -> str:
    """A customer of the residents alone, or of an old bill, may have no number."""
    return t("customer_names.number", number=number) if number else t("customer_names.no_number")


def of_account(conn: sqlite3.Connection, his: str, place: Mapping[str, Any]) -> str:
    """The name of an account that was opened without one: the customer's, and while the names are limited that of the place, because whoever only watches
    reads the names of the accounts."""
    if not limited(conn):
        return his
    if place["unit_id"]:
        return t("customer_names.unit", label=conn.execute("SELECT label FROM tenant_units WHERE id = ?", (place["unit_id"],)).fetchone()[0])
    return str(conn.execute("SELECT name FROM floors WHERE id = ?", (place["floor_id"],)).fetchone()[0])


def _of(span: Span, his: Mapping[str, Any]) -> dict[str, Any]:
    if told(span, None, his["id"]):
        return dict(his)
    return {**his, "name": instead(his["customer_number"]), **({"address": None} if his.get("address") else {})}


def told(span: Span, cid: str | None, eid: str | None) -> bool:
    """Whether this caller works with the customer: his card (`cid`), or a billing customer nobody linked yet (`eid`)."""
    return span.sees(cid, eid, *WORKS_WITH_THEM)


def customer(conn: sqlite3.Connection, span: Span, his: Mapping[str, Any]) -> dict[str, Any]:
    """A customer of the list, as this caller gets him."""
    return _of(span, his) if limited(conn) else dict(his)


def accounts(conn: sqlite3.Connection, span: Span, items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """The accounts of a list, each with its customer, and with the customer its last bill was made for."""
    if not limited(conn):
        return items
    return [{**a, "customer": a["customer"] and _of(span, a["customer"]), "last_bill": _bill(span, a.get("last_bill"))} for a in items]


def _bill(span: Span, bill: dict[str, Any] | None) -> dict[str, Any] | None:
    return bill and {**bill, "customer": _of(span, bill["customer"])}


def periods(conn: sqlite3.Connection, span: Span, out: dict[str, Any]) -> dict[str, Any]:
    """The periods of an account, each with its bill and the customer that bill was made for."""
    return {**out, "periods": [{**p, "bill": _bill(span, p["bill"])} for p in out["periods"]]} if limited(conn) else out
