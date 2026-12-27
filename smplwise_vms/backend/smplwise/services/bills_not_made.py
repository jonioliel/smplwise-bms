"""BILL-FAIL-SHOWN-2820 (docs/changes/BILL-FAIL-SHOWN-2820.md): the automatic bills that were not made.

A failure of the automatic generation (services/bill_ledger.auto_generate) is kept on its run row and tried again. It was counted in the live state
of the bills and no screen read it, so a bill could be missing for months. Here it is said: which group of meters, which days, why, and when the next try
is. Electricity and water. Reads only.

BILL-DAYS-NOT-BILLED-2820: and the groups with days that nothing will bill by itself (`unbilled`), as the page of each group names them."""
from __future__ import annotations

import datetime as dt
import sqlite3
from collections.abc import Mapping
from typing import TYPE_CHECKING, Any

from . import bill_gaps, bill_never
from . import energy_periods as per
from .customer_span import among

if TYPE_CHECKING:
    from .bill_ledger import BillKind


def runs(kind: BillKind, conn: sqlite3.Connection, only: frozenset[str] | None = None) -> list[sqlite3.Row]:
    """Every (account, period) that failed and still has no bill, the oldest first. Not an account whose automatic bills are off, nor days that a bill covers
    by now (a person made it) or that somebody gave up. `only`: these accounts alone."""
    mine, args = among("r.account_id", only)
    rows = conn.execute(
        f"""SELECT r.account_id, r.period_start, r.period_end, r.error_code, r.attempts, r.next_attempt_at, a.name AS account_name, c.name AS customer_name
            FROM {kind.runs_table} r JOIN {kind.accounts_table} a ON a.id = r.account_id LEFT JOIN energy_customers c ON c.id = a.customer_id
            WHERE r.status = 'failed' AND a.deleted_at IS NULL AND a.status = 'active' AND a.auto_mode != 'off'{mine}
              AND NOT EXISTS (SELECT 1 FROM {kind.table} b WHERE b.account_id = r.account_id AND b.state != 'void' AND b.period_start < r.period_end AND b.period_end > r.period_start)
            ORDER BY r.period_start, a.name, r.account_id""", args).fetchall()
    return [r for r in rows if not _given_up(kind, conn, r)]


def _given_up(kind: BillKind, conn: sqlite3.Connection, r: sqlite3.Row) -> bool:
    start, end = dt.date.fromisoformat(r["period_start"]), dt.date.fromisoformat(r["period_end"])
    return any(g.start <= start and end <= g.end for g in bill_gaps.given_up_days(kind, conn, r["account_id"]))


def of(kind: BillKind, conn: sqlite3.Connection, only: frozenset[str] | None = None) -> list[dict[str, Any]]:
    """The bills of `runs` as one line per account; `periods` is how many are missing. `reason`: the error code of the last try."""
    out: dict[str, dict[str, Any]] = {}
    for r in runs(kind, conn, only):
        end = dt.date.fromisoformat(r["period_end"])
        if r["account_id"] in out:
            out[r["account_id"]]["periods"] += 1
            continue
        out[r["account_id"]] = {
            "account_id": r["account_id"], "account_name": r["account_name"], "customer_name": r["customer_name"],
            "period": {"from": r["period_start"], "to": (end - dt.timedelta(days=1)).isoformat()}, "periods": 1,
            "reason": r["error_code"] or "internal", "attempts": int(r["attempts"] or 0), "next_try_at": r["next_attempt_at"]}
    return list(out.values())


def _lost(kind: BillKind, conn: sqlite3.Connection, provider: Any, now: dt.datetime, only: frozenset[str] | None = None) -> list[tuple[Any, list[bill_gaps.Gap]]]:
    """Each group of meters with its days on no bill that are over. A bill that is tried again is among `of`."""
    failed: dict[str, list[tuple[dt.date, dt.date]]] = {}
    for r in runs(kind, conn, only):
        failed.setdefault(r["account_id"], []).append((dt.date.fromisoformat(r["period_start"]), dt.date.fromisoformat(r["period_end"])))
    mine, args = among("a.id", only)
    accounts = conn.execute(f"SELECT a.*, c.name AS customer_name FROM {kind.accounts_table} a LEFT JOIN energy_customers c ON c.id = a.customer_id WHERE a.deleted_at IS NULL{mine}", args).fetchall()
    out = []
    for a, all_of in bill_gaps.of_all(kind, conn, accounts, provider, now):
        found = [g for g in all_of
                 if g.why != bill_never.AHEAD and not any(s <= g.days.start and g.days.end <= e for s, e in failed.get(a["id"], ()))]
        if found:
            out.append((a, found))
    return out


def days_left(kind: BillKind, conn: sqlite3.Connection, provider: Any, now: dt.datetime) -> dict[str, list[per.Period]]:
    """DAYS-NOT-BILLED-ALERT-2830: the days of `unbilled`, all of them, by account."""
    return {a["id"]: [g.days for g in found] for a, found in _lost(kind, conn, provider, now)}


def untold(found: Mapping[str, list[per.Period]], told: Mapping[str, list[per.Period]]) -> dict[str, list[per.Period]]:
    """What of `found` was not told whole. Days that were told and of which a part was billed since are not told again."""
    out = {a: [p for p in days if not bill_never.covered(p, sorted(told.get(a, ()), key=lambda t: t.start))] for a, days in found.items()}
    return {a: days for a, days in out.items() if days}


def unbilled(kind: BillKind, conn: sqlite3.Connection, provider: Any, now: dt.datetime, only: frozenset[str] | None = None) -> list[dict[str, Any]]:
    """One line per group of meters with days on no bill, the oldest first. Days that are not over yet are only on the page of the group, and a bill that is
    tried again is among `of`."""
    out = [{"account_id": a["id"], "account_name": a["name"], "customer_name": a["customer_name"], "period": found[0].days.as_api(), "periods": len(found),
            "why": found[0].why or ("cancelled" if found[0].cancelled else "between")} for a, found in _lost(kind, conn, provider, now, only)]
    return sorted(out, key=lambda i: (i["period"]["from"], i["account_name"], i["account_id"]))
