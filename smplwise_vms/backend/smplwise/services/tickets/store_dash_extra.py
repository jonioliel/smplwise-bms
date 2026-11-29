"""MGRDASH phases 4-5 (docs/design/MANAGER_DASHBOARD_SPEC_HE.md sections 3 (cards 9, 10), 9 and 10): ALL SQL of the payments board
(GET /tickets/dashboard/payments) and of the overview's alerts, beside store_dash.py (phase 2). Read-only.

Nothing here decides who may see what: the functions return ids, dates and the few columns a row needs, and
services/tickets/dashboard_pay.py / dashboard_alerts.py keep a row only after its ticket passed access.visible_by_ids() or its request
passed rfq.visible_by_ids() (one batched read per answer, never one permission check per row)."""
from __future__ import annotations

import sqlite3
from typing import Any, Iterable

from .store_budgets import gone_sql, own_claim_sql, vendor_key_sql


def _chunks(ids: Iterable[str], n: int = 500) -> Iterable[list[str]]:
    lst = list(dict.fromkeys(i for i in ids if i))
    for i in range(0, len(lst), n):
        yield lst[i:i + n]


def payable_terms(conn: sqlite3.Connection, rfq_states: Iterable[str]) -> list[dict[str, Any]]:
    """The approved payment schedules: every FINAL award with terms on a request in `rfq_states` (RFQPAY2's PAYMENT_RFQ), oldest first.
    `order_ticket_id` = the work order (ticket) the award's quote became, None before the order (FIX-TK4-2572: the board's demand rows
    find their instalment's due day by it). FIX-TK5-2573 (TK5-02 / R6MT-01): `order_vendor_key` (the vendor of the order's assignment - a
    demand row finds its due day by ticket AND vendor, so a replacing vendor's demand never takes the replaced vendor's day, while a
    colleague of the same company keeps it) and `gone` (1 = the award is no longer payable, store_budgets.gone_sql: its work order was
    cancelled or moved to another vendor)."""
    st = tuple(rfq_states)
    if not st:
        return []
    return [dict(r) for r in conn.execute(
        "SELECT t.award_id, t.rfq_id, t.rfq_vendor_id, t.currency, t.total_minor, t.schedule_json, a.quote_id, r.state AS rfq_state, "
        f"r.department_id, oq.ticket_id AS order_ticket_id, {vendor_key_sql('oq.assignment_id')} AS order_vendor_key, "
        f"CASE WHEN oq.id IS NOT NULL AND {gone_sql('oq')} THEN 1 ELSE 0 END AS gone "
        "FROM ticket_rfq_award_terms t JOIN ticket_rfq_awards a ON a.id = t.award_id "
        "JOIN ticket_rfqs r ON r.id = t.rfq_id LEFT JOIN ticket_quotes oq ON oq.id = a.quote_id "
        f"WHERE a.state = 'approved' AND r.state IN ({', '.join('?' * len(st))}) ORDER BY t.created_at, t.award_id", st).fetchall()]


def demands_of_quotes(conn: sqlite3.Connection, quote_ids: Iterable[str]) -> dict[str, dict[int, dict[str, Any]]]:
    """The instalment payment demands of many quotes: {quote id: {instalment index: demand}}."""
    out: dict[str, dict[int, dict[str, Any]]] = {}
    for chunk in _chunks(quote_ids):
        for r in conn.execute(f"SELECT * FROM ticket_rfq_instalment_demands WHERE quote_id IN ({', '.join('?' * len(chunk))})", chunk).fetchall():
            out.setdefault(r["quote_id"], {})[int(r["instalment_index"])] = dict(r)
    return out


def quotes_done_at(conn: sqlite3.Connection, quote_ids: Iterable[str]) -> dict[str, str | None]:
    """The completion time of the work order each quote became (its ticket's `done_at`, rfq_terms._completed's rule); None = not done."""
    out: dict[str, str | None] = {}
    for chunk in _chunks(quote_ids):
        for r in conn.execute(f"SELECT q.id, t.done_at FROM ticket_quotes q LEFT JOIN tickets t ON t.id = q.ticket_id "
                              f"WHERE q.id IN ({', '.join('?' * len(chunk))})", chunk).fetchall():
            out[r["id"]] = r["done_at"]
    return out


def settled_claims_of_quotes(conn: sqlite3.Connection, quote_ids: Iterable[str]) -> dict[str, dict[int | None, str]]:
    """FIX-TK3-2571 (TK3-02, owner decision a): the vendor's settled payment demands of the work order each quote became - {quote id:
    {instalment index (None = a whole-quote demand): `paid` | `approved`}}; `paid` wins when two claims name one instalment. A claim counts
    when it is the order's own assignment's (or, for a quote without one, the order ticket's). Read-only, ids and statuses only."""
    out: dict[str, dict[int | None, str]] = {}
    for chunk in _chunks(quote_ids):
        rows = conn.execute(
            "SELECT q.id AS quote_id, c.instalment_index, c.status FROM ticket_quotes q JOIN ticket_cost_claims c ON c.ticket_id = q.ticket_id "
            f"WHERE q.id IN ({', '.join('?' * len(chunk))}) AND q.ticket_id IS NOT NULL AND c.status IN ('approved', 'paid') "
            f"AND {own_claim_sql('c', 'q')}", chunk).fetchall()  # R6MT-01: a colleague of the same vendor settles the schedule too
        for r in rows:
            idx = int(r["instalment_index"]) if r["instalment_index"] is not None else None
            per = out.setdefault(r["quote_id"], {})
            if per.get(idx) != "paid":
                per[idx] = r["status"]
    return out


def gone_quotes(conn: sqlite3.Connection, quote_ids: Iterable[str]) -> set[str]:
    """FIX-TK5-2573 (TK5-02): the quotes no longer payable (store_budgets.gone_sql) among `quote_ids` - one batched read."""
    out: set[str] = set()
    for chunk in _chunks(quote_ids):
        out.update(r[0] for r in conn.execute(
            f"SELECT q.id FROM ticket_quotes q WHERE q.id IN ({', '.join('?' * len(chunk))}) AND {gone_sql('q')}", chunk).fetchall())
    return out


def approved_unpaid_claims(conn: sqlite3.Connection, limit: int = 2000) -> list[dict[str, Any]]:
    """Payment demands a manager approved and nobody marked paid yet (status `approved`), oldest approval first."""
    return [dict(r) for r in conn.execute(
        f"SELECT id, ticket_id, contact_id, assignment_id, {vendor_key_sql('ticket_cost_claims.assignment_id')} AS vendor_key, currency, "
        "approved_total_minor, approved_at, instalment_index, updated_at FROM ticket_cost_claims "
        "WHERE status = 'approved' AND ticket_id IS NOT NULL ORDER BY approved_at, rowid LIMIT ?", (int(limit),)).fetchall()]


def notification_key_seen(conn: sqlite3.Connection, dedupe_key: str) -> bool:
    """Whether a notification with this key was ever raised (open, acknowledged or resolved) - the "once" memory of the dated alerts."""
    return conn.execute("SELECT 1 FROM notifications WHERE dedupe_key = ? LIMIT 1", (dedupe_key,)).fetchone() is not None


def open_notification_keys(conn: sqlite3.Connection, prefix: str) -> list[str]:
    """Dedupe keys of the notifications not resolved yet whose key starts with `prefix`."""
    like = prefix.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%"
    return [r[0] for r in conn.execute("SELECT DISTINCT dedupe_key FROM notifications WHERE state != 'resolved' AND dedupe_key LIKE ? ESCAPE '\\'",
                                       (like,)).fetchall()]
