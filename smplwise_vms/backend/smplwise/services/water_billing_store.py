"""SQL of the water billing API (routers/water_billing.py held it inline: the list and filter queries of tariffs, accounts, bills and bill
events and the tariff rename; moved here by CR-RESPONSE-MODELS-CONSUMPTION-2450, review 05 SQL boundary / MASTER_PLAN 3.6). The statements
are unchanged. The customer card's queries are the electricity ones (services/energy_billing_store.py; `only` as there)."""
from __future__ import annotations

import datetime as dt
import sqlite3
from decimal import Decimal
from typing import Any

from .bill_ledger import BillKind, balances, both_sides, ended, paid_voided, refunds_marked, traces, with_money
from .customer_span import BILL_TEXTS, NEWEST, among, one_answer, typed
from .natural_name import by_name

BILL_STATES = ("draft", "issued", "sent", "paid", "void")


def customer_bills(conn: sqlite3.Connection, cid: str, only: frozenset[str] | None = None, limit: int = 24) -> list[sqlite3.Row]:
    """The customer's latest water bills (newest period first)."""
    mine, args = among("account_id", only)
    return conn.execute(f"SELECT * FROM water_bills WHERE customer_id = ?{mine} ORDER BY period_end DESC, revision DESC LIMIT ?", (cid, *args, limit)).fetchall()


def tariffs(conn: sqlite3.Connection) -> list[sqlite3.Row]:
    return conn.execute("SELECT * FROM water_tariffs WHERE deleted_at IS NULL ORDER BY name").fetchall()


def rename_tariff(conn: sqlite3.Connection, tid: str, name: str, now: str) -> None:
    conn.execute("UPDATE water_tariffs SET name = ?, updated_at = ? WHERE id = ?", (name, now, tid))


def accounts(conn: sqlite3.Connection, customer_id: str | None, q: str | None, status: str | None, only: frozenset[str] | None = None, named: bool = True) -> list[sqlite3.Row]:
    """Live water accounts, filtered by customer, a fragment of the account's or (`named`) the customer's name and the status, by name."""
    mine, args = among("id", only)
    sql = "SELECT * FROM water_accounts WHERE deleted_at IS NULL" + mine
    if customer_id:
        sql += " AND customer_id = ?"
        args.append(customer_id)
    if q:
        sql += " AND (name LIKE ? OR customer_id IN (SELECT id FROM energy_customers WHERE name LIKE ?))" if named else " AND name LIKE ?"
        args += [f"%{q}%"] * (2 if named else 1)
    if status:
        sql += " AND status = ?"
        args.append(status)
    return by_name(conn.execute(sql, args).fetchall(), "name")


def draft_count(conn: sqlite3.Connection, only: frozenset[str] | None = None) -> int:
    mine, args = among("account_id", only)
    return conn.execute(f"SELECT COUNT(*) FROM water_bills WHERE state = 'draft'{mine}", args).fetchone()[0]


def account_bills(conn: sqlite3.Connection, aid: str) -> list[sqlite3.Row]:
    return conn.execute("SELECT * FROM water_bills WHERE account_id = ? ORDER BY period_end DESC, revision DESC", (aid,)).fetchall()


def bills_page(kind: BillKind, conn: sqlite3.Connection, *, account_id: str | None, customer_id: str | None, state: str | None, q: str | None, limit: int,
               offset: int, today: dt.date, only: frozenset[str] | None = None, after: str | None = None) -> tuple[list[sqlite3.Row], str | None, int, dict[str, int], dict[str, Any], int]:
    """(one page of bills newest period first, where the next one begins (customer_span.one_answer), the number matching every filter, the counts by state, the open / paid sums and how
    many are late on `today` - these three before the state filter)."""
    mine, args = among("b.account_id", only)
    where = ["1=1" + mine]
    if account_id:
        where.append("b.account_id = ?")
        args.append(account_id)
    if customer_id:
        where.append("b.customer_id = ?")
        args.append(customer_id)
    if q:
        found, texts = typed(q, BILL_TEXTS)
        where.append(found)
        args += texts
    base = f"FROM water_bills b LEFT JOIN water_accounts a ON a.id = b.account_id LEFT JOIN energy_customers c ON c.id = b.customer_id WHERE {' AND '.join(where)}"
    counts = {s: 0 for s in BILL_STATES}
    sums = {"open": Decimal("0.00"), "paid": Decimal("0.00")}
    for r in conn.execute(f"SELECT b.state, COUNT(*) {base} GROUP BY b.state", args).fetchall():
        counts[r[0]] = r[1]
    billed = conn.execute(f"SELECT b.id, b.state, b.total, b.due_date, b.replaces_bill_id {base} AND b.state IN ('issued','sent','paid')", args).fetchall()
    by_bill = balances(kind, conn, billed)
    found = by_bill.values()
    sums["open"] += sum(b.left for b in found if b.waits)
    sums["paid"] += sum(b.received for b in found)  # also what was paid for a bill that was corrected since, and a part of one that waits
    differences = [b.difference for b in found if b.difference is not None]
    late = sum(1 for r in billed if (b := by_bill[r["id"]]).waits and not b.settling and r["due_date"] and r["due_date"] < today.isoformat())  # a correction that only settles a difference has no day to pay by
    said: dict[str, Any] = {k: str(v) for k, v in sums.items()}
    if any(differences):
        said["corrected"] = {"paid": str(sums["paid"] + sum(differences)), **both_sides(differences)}
    over = conn.execute(f"SELECT b.id, b.state, b.replaces_bill_id {base} AND {with_money(kind)} AND {ended(kind)}", args).fetchall()
    said.update(traces(refunds_marked(kind, conn, [*billed, *over]).values(), paid_voided(kind, conn, over).values()))
    if state:
        base += " AND b.state = ?"
        args.append(state)
    total = conn.execute(f"SELECT COUNT(*) {base}", args).fetchone()[0]
    rows, more = one_answer(conn, f"SELECT b.* {base}", args, NEWEST, after, limit, offset)
    return rows, more, total, counts, said, late


def bill_events(conn: sqlite3.Connection, bid: str) -> list[sqlite3.Row]:
    return conn.execute("SELECT * FROM water_bill_events WHERE bill_id = ? ORDER BY at, rowid", (bid,)).fetchall()
