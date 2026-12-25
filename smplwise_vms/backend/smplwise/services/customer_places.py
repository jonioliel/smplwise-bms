"""CUSTOMER-REVIEW-2790 (docs/changes/CUSTOMER-REVIEW-2790.md): what becomes of a stay when the thing it stands on goes.

* A unit is merged into another one: its customer goes on in the unit that stays, from today. Until yesterday he held the one that is no
  more, so whatever belonged to a unit on a day still belongs to whoever held it then. Two units of two customers are not merged.
* A unit is removed: somebody has to say yes to the name of the customer first, and then his stay is over. Where usage is still counted for
  him the last day asks for a last reading, and only the turnover takes one (services/customer_corrections.py says so everywhere).
* A floor is removed (SITE-DELETE-CUSTOMER-2790), and a building or a site only after its floors: never while somebody holds it or a unit in
  it. The answer names the customer, for whoever may see him; his stay ends on his card, where the last reading is taken.
* The billing customer is removed (services/energy_billing.delete_customer, never while he has an account): he lets go of his places. Only
  where his people live he goes on as the customer of the residents' side, with the telephone and the mail that side keeps.

A stay that ends here ends yesterday, so the place is free today; one that would have begun today or later never was. While the customers are
switched off nobody is asked anything, and no stay is left on a unit or a floor that is gone. His accounts, his bills and his readings stay
as they are in every case."""
from __future__ import annotations

import json
import sqlite3
from collections.abc import Iterable, Mapping
from datetime import date, timedelta
from typing import Any

from ..audit import audit
from ..db import new_id, now_iso
from ..errors import conflict
from ..i18n import register, t
from ..rbac import Principal
from . import customers
from .tenants.activity import Actor

_RESIDENTS_KEEP = ("name", "phone", "email")

register("customer_places", {
    "floor_held": ("אי אפשר למחוק את הקומה: היא או יחידות בה רשומות על שם {who}. קודם מסיימים את הרישום בכרטיס הלקוח.",
                   "The floor cannot be deleted: it, or a unit in it, is registered to {who}. End the registration on the customer's card first."),
    "floor_held_by_somebody": ("אי אפשר למחוק את הקומה: רשום בה לקוח. קודם מסיימים את הרישום במסך הלקוחות.",
                               "The floor cannot be deleted: a customer is registered in it. End the registration on the customers screen first."),
})


def _on(conn: sqlite3.Connection, unit: Mapping[str, Any]) -> list[dict[str, Any]]:
    """The stays, of today and later, in a unit: its own and those of its whole floor."""
    return [dict(r) for r in conn.execute(f"SELECT h.* FROM customer_holdings h WHERE (h.unit_id = :unit OR h.floor_id = :floor) AND {customers.NOT_OVER} ORDER BY h.rowid",
                                          {"unit": unit["id"], "floor": unit["floor_id"], **customers.today_now(conn)}).fetchall()]


def held_units(conn: sqlite3.Connection) -> set[str]:
    """The units that have a customer of their own, today or later; none while the customers are switched off."""
    if not customers.enabled(conn):
        return set()
    return {r[0] for r in conn.execute(f"SELECT h.unit_id FROM customer_holdings h WHERE h.unit_id IS NOT NULL AND {customers.NOT_OVER}", customers.today_now(conn)).fetchall()}


def names(conn: sqlite3.Connection, stays: Iterable[Mapping[str, Any]]) -> list[str]:
    ids = list(dict.fromkeys(h["customer_id"] for h in stays))
    return [r["name"] for i in ids for r in conn.execute(f"{customers._SQL} WHERE c.id = ?", (i,)).fetchall()]


def _log(conn: sqlite3.Connection, actor: Actor, action: str, customer_id: str, **details: Any) -> None:
    audit(conn, actor=actor.principal, action=f"customers.{action}", decision="allowed", resource_type="customer", resource_id=customer_id,
          request_id=actor.request_id, details=details)


def _end(conn: sqlite3.Connection, stays: Iterable[Mapping[str, Any]]) -> int:
    today, n = customers._today(conn), 0
    for h in stays:
        if h["starts_on"] and h["starts_on"] >= today:
            conn.execute("DELETE FROM customer_holdings WHERE id = ?", (h["id"],))
        else:
            conn.execute("UPDATE customer_holdings SET ends_on = ?, ends_at = NULL, updated_at = ? WHERE id = ?",
                         ((date.fromisoformat(today) - timedelta(days=1)).isoformat(), now_iso(), h["id"]))
        customers._touch(conn, h["customer_id"])
        n += 1
    return n


# ---------------------------------------------------------------- a unit is removed

def own_stays(conn: sqlite3.Connection, unit: Mapping[str, Any]) -> list[dict[str, Any]]:
    return [h for h in _on(conn, unit) if h["unit_id"]]


def check_no_usage(reach: customers.Reach, settings: Any, stays: Iterable[Mapping[str, Any]]) -> None:
    """The refusal of the card (409 customer_turnover_needed) for a stay whose usage is still counted."""
    from . import customer_corrections as corrections
    from . import customer_turnover as turnover

    media = turnover._media(reach.conn, settings)
    for own in stays:
        c = reach.customer(own["customer_id"])
        h = next(h for h in customers.holdings(reach.conn, c["id"]) if h["id"] == own["id"])
        corrections._no_last_reading_by_hand(reach, c, h, corrections._accounts(reach, media, c, h))


def unit_removed(conn: sqlite3.Connection, unit: Mapping[str, Any], actor: Actor) -> None:
    for h in own_stays(conn, unit):
        _end(conn, [h])
        _log(conn, actor, "holding.unit_removed", h["customer_id"], holding=h["id"], unit=unit["id"])


# ---------------------------------------------------------------- a floor is removed

def _on_floor(conn: sqlite3.Connection, floor_id: str) -> list[dict[str, Any]]:
    """The stays, of today and later, of the whole floor and of its units."""
    return [dict(r) for r in conn.execute(f"SELECT h.* FROM customer_holdings h LEFT JOIN tenant_units u ON u.id = h.unit_id WHERE (h.floor_id = :floor OR u.floor_id = :floor) "
                                          f"AND {customers.NOT_OVER} ORDER BY h.rowid", {"floor": floor_id, **customers.today_now(conn)}).fetchall()]


def check_floor(conn: sqlite3.Connection, principal: Principal, floor_id: str) -> None:
    """409 floor_held while somebody holds the floor or a unit in it; the names are of the customers this caller may see, as he is told them."""
    stays = _on_floor(conn, floor_id) if customers.enabled(conn) else []
    if stays:
        reach = customers.Reach(conn, principal)
        rows = [conn.execute(f"{customers._SQL} WHERE c.id = ?", (i,)).fetchone() for i in dict.fromkeys(h["customer_id"] for h in stays)]
        who = [reach.named(r)["name"] for r in rows if reach.sees(dict(r))]
        raise conflict("floor_held", t("customer_places.floor_held", who=", ".join(who)) if who else t("customer_places.floor_held_by_somebody"), customers=who)


def floor_removed(conn: sqlite3.Connection, floor_id: str, actor: Actor) -> None:
    for h in _on_floor(conn, floor_id):
        _end(conn, [h])
        _log(conn, actor, "holding.floor_removed", h["customer_id"], holding=h["id"], floor=floor_id)


# ---------------------------------------------------------------- two units become one

def _sides(conn: sqlite3.Connection, unit: Mapping[str, Any], into: Mapping[str, Any]) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """The stays of only one of the two units; a customer of their whole floor holds both already."""
    here, there = _on(conn, unit), _on(conn, into)
    both = {h["id"] for h in here} & {h["id"] for h in there}
    return [h for h in here if h["id"] not in both], [h for h in there if h["id"] not in both]


def two_customers(conn: sqlite3.Connection, unit: Mapping[str, Any], into: Mapping[str, Any]) -> tuple[list[str], list[str]] | None:
    """The names on each side when the two units belong to different customers at the same time."""
    here, there = _sides(conn, unit, into)
    pairs = [(h, o) for h in here for o in there if h["customer_id"] != o["customer_id"] and customers.meet(h, o)]
    return (names(conn, [h for h, _ in pairs]), names(conn, [o for _, o in pairs])) if pairs else None


def unit_merged(conn: sqlite3.Connection, unit: Mapping[str, Any], into: Mapping[str, Any], actor: Actor) -> None:
    """After `two_customers` (which refuses only while the customers are on: off, the unit that stays keeps its own)."""
    here, there = _sides(conn, unit, into)
    today, now = customers._today(conn), now_iso()
    for h in here:
        if not any(o["customer_id"] != h["customer_id"] and customers.meet(h, o) for o in there):
            goes_on = {**h, "starts_on": max(h["starts_on"] or today, today)}
            if goes_on["starts_on"] != h["starts_on"]:
                goes_on["starts_at"] = None
            own = next((o for o in there if o["customer_id"] == h["customer_id"] and customers.meet(goes_on, o)), None)
            if own is None:
                conn.execute("INSERT INTO customer_holdings(id, customer_id, unit_id, floor_id, starts_on, ends_on, starts_at, ends_at, together, created_at, updated_at) "
                             "VALUES (?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?)",
                             (new_id(), h["customer_id"], into["id"], goes_on["starts_on"], h["ends_on"], goes_on["starts_at"], h["ends_at"], h["together"], now, now))
            elif own["unit_id"]:
                first = min((x["starts_on"], x["starts_at"] or "") for x in (own, goes_on)) if own["starts_on"] else (None, "")
                last = max((x["ends_on"], x["ends_at"] or "~") for x in (own, h)) if own["ends_on"] and h["ends_on"] else (None, "~")  # "~": the whole day
                conn.execute("UPDATE customer_holdings SET starts_on = ?, ends_on = ?, starts_at = NULLIF(?, ''), ends_at = NULLIF(?, '~'), updated_at = ? WHERE id = ?",
                             (first[0], last[0], first[1], last[1], now, own["id"]))
            _log(conn, actor, "holding.unit_merged", h["customer_id"], holding=h["id"], unit=unit["id"], into=into["id"])
        if h["unit_id"]:
            _end(conn, [h])
        else:
            customers._touch(conn, h["customer_id"])


# ---------------------------------------------------------------- the billing customer is removed

def _still_kept(before_bills: str) -> str:
    """Of what the residents had written before the match: his name and what that side keeps."""
    before = json.loads(before_bills)
    return json.dumps({"was": {k: v for k, v in before["was"].items() if k in _RESIDENTS_KEEP}, "filled": [k for k in before["filled"] if k in _RESIDENTS_KEEP]}, ensure_ascii=False)


def billing_removed(conn: sqlite3.Connection, bills: Mapping[str, Any]) -> int:
    """`bills`: the row as it was. Returns how many stays ended."""
    row = conn.execute("SELECT id, before_bills FROM customers WHERE energy_customer_id = ?", (bills["id"],)).fetchone()
    if row is None:
        return 0
    stays_theirs = customers.has_people(conn, row["id"])
    if row["before_bills"]:  # what the match kept aside goes by the same rule as his details
        conn.execute("UPDATE customers SET before_bills = ? WHERE id = ?", (_still_kept(row["before_bills"]) if stays_theirs else None, row["id"]))
    if stays_theirs:
        conn.execute("UPDATE energy_customers SET phone = ?, email = ? WHERE id = ?", (bills["phone"], bills["email"], bills["id"]))
        customers._touch(conn, row["id"])
        return 0
    return _end(conn, conn.execute(f"SELECT h.* FROM customer_holdings h WHERE h.customer_id = :id AND {customers.NOT_OVER}", {"id": row["id"], **customers.today_now(conn)}).fetchall())
