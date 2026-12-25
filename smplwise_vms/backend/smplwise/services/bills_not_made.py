"""BILL-FAIL-SHOWN-2820 (docs/changes/BILL-FAIL-SHOWN-2820.md): the automatic bills that were not made.

A failure of the automatic generation (services/bill_ledger.auto_generate) is kept on its run row and tried again. It was counted in the live state
of the bills and no screen read it, so a bill could be missing for months. Here it is said: which group of meters, which days, why, and when the next try
is. Electricity and water. Reads only."""
from __future__ import annotations

import datetime as dt
import sqlite3
from typing import TYPE_CHECKING, Any

from . import bill_gaps
from .customer_span import among

if TYPE_CHECKING:
    from .bill_ledger import BillKind


def of(kind: BillKind, conn: sqlite3.Connection, only: frozenset[str] | None = None) -> list[dict[str, Any]]:
    """One line per account, the oldest missing days first; `periods` is how many are missing. Not an account whose automatic bills are off, nor days
    that a bill covers by now (a person made it) or that somebody gave up. `reason`: the error code of the last try. `only`: these accounts alone."""
    mine, args = among("r.account_id", only)
    rows = conn.execute(
        f"""SELECT r.account_id, r.period_start, r.period_end, r.error_code, r.attempts, r.next_attempt_at, a.name AS account_name, c.name AS customer_name
            FROM {kind.runs_table} r JOIN {kind.accounts_table} a ON a.id = r.account_id LEFT JOIN energy_customers c ON c.id = a.customer_id
            WHERE r.status = 'failed' AND a.deleted_at IS NULL AND a.status = 'active' AND a.auto_mode != 'off'{mine}
              AND NOT EXISTS (SELECT 1 FROM {kind.table} b WHERE b.account_id = r.account_id AND b.state != 'void' AND b.period_start < r.period_end AND b.period_end > r.period_start)
            ORDER BY r.period_start, a.name, r.account_id""", args).fetchall()
    out: dict[str, dict[str, Any]] = {}
    for r in rows:
        start, end = dt.date.fromisoformat(r["period_start"]), dt.date.fromisoformat(r["period_end"])
        if any(g.start <= start and end <= g.end for g in bill_gaps.given_up_days(kind, conn, r["account_id"])):
            continue
        if r["account_id"] in out:
            out[r["account_id"]]["periods"] += 1
            continue
        out[r["account_id"]] = {
            "account_id": r["account_id"], "account_name": r["account_name"], "customer_name": r["customer_name"],
            "period": {"from": r["period_start"], "to": (end - dt.timedelta(days=1)).isoformat()}, "periods": 1,
            "reason": r["error_code"] or "internal", "attempts": int(r["attempts"] or 0), "next_try_at": r["next_attempt_at"]}
    return list(out.values())
