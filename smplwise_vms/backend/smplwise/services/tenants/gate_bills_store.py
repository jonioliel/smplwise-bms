"""The SQL of the residents' bills on the gate (services/tenants/gate_bills.py): whose customer a card belongs to, what the customer held and
when, and what this person's phone already has in the log today. On the caller's connection; imports nothing of the application. Its one
write is `end_marks`."""
from __future__ import annotations

import sqlite3
from collections.abc import Sequence
from typing import Any

Rows = list[sqlite3.Row]


def _marks(ids: Sequence[str]) -> str:
    return ",".join("?" * len(ids))


def customers_of(conn: Any, card_ids: Sequence[str]) -> Rows:
    """(card_id, customer_id, energy_customer_id, bills_until) where the card is marked "receives bills" and the customer has a billing
    customer. `bills_until`: the mark's last day, included; null without one."""
    return conn.execute("SELECT k.card_id, k.customer_id, k.bills_until, c.energy_customer_id FROM customer_contacts k JOIN customers c ON c.id = k.customer_id "
                        f"WHERE k.sees_bills = 1 AND c.energy_customer_id IS NOT NULL AND k.card_id IN ({_marks(card_ids)}) ORDER BY k.rowid", tuple(card_ids)).fetchall()


def is_marked(conn: Any, card_id: str) -> bool:
    return conn.execute("SELECT 1 FROM customer_contacts WHERE card_id = ? AND sees_bills = 1", (card_id,)).fetchone() is not None


def end_marks(conn: Any, card_id: str) -> None:
    conn.execute("UPDATE customer_contacts SET sees_bills = 0 WHERE card_id = ? AND sees_bills = 1", (card_id,))


def holdings_of(conn: Any, customer_ids: Sequence[str]) -> list[dict[str, Any]]:
    """What the customers held and when. A unit that was merged is told as the unit it became, where its cards are now (`merged`)."""
    rows = conn.execute(f"SELECT customer_id, unit_id, floor_id, starts_on, ends_on FROM customer_holdings WHERE customer_id IN ({_marks(customer_ids)}) "
                        "ORDER BY rowid", tuple(customer_ids)).fetchall()
    became = {r[0]: r[1] for r in conn.execute("SELECT id, merged_into FROM tenant_units WHERE merged_into IS NOT NULL").fetchall()}
    out = []
    for r in rows:
        unit, seen = r["unit_id"], set()
        while unit in became and unit not in seen:
            seen.add(unit)
            unit = became[unit]
        out.append({**dict(r), "unit_id": unit, "merged": bool(seen)})
    return out


def card_dates(conn: Any, card_ids: Sequence[str]) -> Rows:
    return conn.execute(f"SELECT id, unit_id, lives_from, lives_until, created_at FROM tenant_cards WHERE id IN ({_marks(card_ids)})", tuple(card_ids)).fetchall()


def floors_of(conn: Any, unit_ids: Sequence[str]) -> dict[str, str]:
    return {r["id"]: r["floor_id"] for r in conn.execute(f"SELECT id, floor_id FROM tenant_units WHERE id IN ({_marks(unit_ids)})", tuple(unit_ids)).fetchall()}


def logged_since(conn: Any, card_id: str, action: str, detail: str, since: str) -> bool:
    return conn.execute("SELECT 1 FROM tenant_activity WHERE card_id = ? AND action = ? AND detail_json = ? AND at >= ? LIMIT 1",
                        (card_id, action, detail, since)).fetchone() is not None
