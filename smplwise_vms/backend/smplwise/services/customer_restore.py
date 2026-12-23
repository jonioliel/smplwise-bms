"""CUSTOMER-CARD-2780: a backup from before the customers is restored over customers that exist by now (services/backup.restore).

The customers stay, because the archive does not know them (tenants/backup_lists.KEEP_WHEN_ABSENT). The billing customers, the units and the
residents are the archive's, and whoever was added after it was made is gone. A customer never points at one of these: the link is taken off,
and his name and details - which lived in the billing customer - stay with him. The card says that his bills are not in the backup that was
restored (`bills_lost_at`), until he is matched again or gets a billing customer of his own (services/customers._link_billing)."""
from __future__ import annotations

import sqlite3
from typing import Any

from ..audit import audit
from ..db import now_iso
from .customers import DETAILS

# (the name in the log, the table, the row it points at is gone)
_LINKS = (("holdings", "customer_holdings", "(unit_id IS NOT NULL AND unit_id NOT IN (SELECT id FROM tenant_units)) OR "
                                            "(floor_id IS NOT NULL AND floor_id NOT IN (SELECT id FROM floors))"),
          ("contacts", "customer_contacts", "card_id NOT IN (SELECT id FROM tenant_cards)"),
          ("answers", "customer_not_same", "energy_customer_id NOT IN (SELECT id FROM energy_customers) OR unit_id NOT IN (SELECT id FROM tenant_units)"))


def leave_out(conn: sqlite3.Connection, data: dict[str, list[dict[str, Any]]]) -> None:
    """A merge only adds: a customer of the archive whose billing customer belongs to another customer by now stays out, with his units and his
    people. One billing customer has one customer, so his row would not come in and theirs would point at nobody - which refuses the restore."""
    now = {r[0]: r[1] for r in conn.execute("SELECT energy_customer_id, id FROM customers WHERE energy_customer_id IS NOT NULL").fetchall()}
    out = {c["id"] for c in data.get("customers", ()) if now.get(c.get("energy_customer_id"), c["id"]) != c["id"]}
    for table, key in (("customers", "id"), ("customer_holdings", "customer_id"), ("customer_contacts", "customer_id")):
        if out and table in data:
            data[table] = [r for r in data[table] if r.get(key) not in out]


def remember(conn: sqlite3.Connection, kept: list[str]) -> list[dict[str, Any]] | None:
    """Before the rows are replaced: the details of every customer with a billing customer, and its revision, which was part of his (`seen`:
    a form that was opened before the restore never fits again). None: the archive brings its own customers."""
    if "customers" not in kept:
        return None
    return [dict(r) for r in conn.execute(f"SELECT c.id, e.revision AS seen, {', '.join(f'e.{k}' for k in DETAILS)} FROM customers c JOIN energy_customers e ON e.id = c.energy_customer_id").fetchall()]


def settle(conn: sqlite3.Connection, before: list[dict[str, Any]] | None) -> None:
    """Once the archive's rows are in: whatever points at a row that is not there any more is taken off, with one line in the log that
    says how many."""
    if before is None:
        return
    gone = {r[0] for r in conn.execute("SELECT id FROM customers WHERE energy_customer_id NOT IN (SELECT id FROM energy_customers)").fetchall()}
    for c in before:
        if c["id"] in gone:
            conn.execute(f"UPDATE customers SET energy_customer_id = NULL, before_bills = NULL, bills_lost_at = :now, updated_at = :now, revision = revision + :seen + 1, "
                         f"{', '.join(f'{k} = :{k}' for k in DETAILS)} WHERE id = :id", {**c, "now": now_iso()})
    counts = {"billing": len(gone), **{name: conn.execute(f"DELETE FROM {table} WHERE {lost}").rowcount for name, table, lost in _LINKS}}
    if any(counts.values()):
        audit(conn, actor=None, action="customers.restore.after", decision="allowed", resource_type="customer", resource_id="*", details=counts)
