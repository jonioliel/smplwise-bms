"""BILL-DAYS-NOT-BILLED-2820: the days of a group of meters that no bill will ever have, unless a person makes one.

Three ways to get there, and nothing said so before the next bill was issued:
- `part`: a bill of a part of a period. The automatic run finds the period taken and passes over all of it.
- `before`: the period ended before the group was made. The run never goes back.
- `deleted`: the run made the period, or found it taken by a draft, and that draft was deleted. The run settled the period for good. Or the last bill of a
  customer who left, which the turnover made over all that was not billed: nothing makes a bill of a closed group again.
And `ahead`: the days of a period that still runs, after a bill of its first days. The automatic bill will not have them, and nothing can be billed yet.

A failed run is none of these: it is tried again (services/bills_not_made.py). A whole period of a group whose bills are made by hand is none either, once
the group was there: that is the ordinary work of the office. Only days with something to bill are said: from the first day with a reading of one of its
meters and from the day its customer came, so that a new site is not shown a list of years. Reads only; services/bill_gaps.py takes off what is billed."""
from __future__ import annotations

import datetime as dt
import json
import sqlite3
from collections.abc import Iterable, Mapping
from decimal import Decimal
from typing import TYPE_CHECKING, Any, NamedTuple

from . import energy_formula as fx
from . import energy_periods as per

if TYPE_CHECKING:
    from .bill_ledger import BillKind

PART, BEFORE, DELETED, AHEAD = "part", "before", "deleted", "ahead"

_CAME = """SELECT CASE WHEN SUM(h.starts_on IS NULL) > 0 THEN NULL ELSE MIN(h.starts_on) END
  FROM customers c JOIN customer_holdings h ON h.customer_id = c.id
  WHERE c.energy_customer_id = ? AND EXISTS (SELECT 1 FROM settings WHERE key = 'customers.enabled' AND value = 'true')"""


class Lost(NamedTuple):
    ended: list[tuple[per.Period, str]]
    running: list[per.Period]  # the period that still runs, when the automatic run will pass over it


def coefficients(account: Mapping[str, Any]) -> dict[str, Decimal]:
    try:
        return fx.compile_formula(json.loads(account["formula_json"])).coefficients
    except (fx.FormulaError, ValueError, TypeError):
        return {}


def _oldest(conn: sqlite3.Connection, today: dt.date) -> dt.date:
    """Bills whose period ended before this day are deleted with age (bill_ledger.retention), so a period without one says nothing."""
    from .energy_billing import _int_setting

    return today.replace(year=today.year - _int_setting(conn, "energy.bill_retention_years", 7, 1, 15), day=1)


def _since(conn: sqlite3.Connection, account: Mapping[str, Any], provider: Any) -> tuple[dt.date | None, bool]:
    """(the first day there is something to bill, whether the readings were asked). Without a reading there is no such day."""
    store = getattr(provider, "store", None)
    came = conn.execute(_CAME, (account["customer_id"],)).fetchone()[0]
    days = [dt.date.fromisoformat(came)] if came else []
    if store is None:
        return max(days, default=dt.date.min), False
    read = [d for d in map(store.first_daily, coefficients(account)) if d is not None]
    return (max([*days, min(read)]) if read else None), True


def _covered(p: per.Period, bills: list[per.Period]) -> bool:
    at = p.start
    for b in bills:  # by their first day
        if b.start <= at < b.end:
            at = b.end
    return at >= p.end


def of(kind: BillKind, conn: sqlite3.Connection, account: Mapping[str, Any], provider: Any, now: dt.datetime, bills: Iterable[per.Period], last: dt.date | None) -> Lost:
    """`bills`: the days of every bill of the account that was not cancelled, a draft too. They are still inside what is returned. `last`: the last day of the
    customer, when he left (account_span)."""
    from .energy_billing import _parse_iso, cycle_of

    tz, cycle, auto, bills = account["timezone"], cycle_of(account), account["auto_mode"] != "off", sorted(bills, key=lambda b: b.start)
    today, made = per.local_date(now, tz), per.local_date(_parse_iso(account["created_at"]) or now, tz)
    settled = {(r[0], r[1]) for r in conn.execute(f"SELECT period_start, period_end FROM {kind.runs_table} WHERE account_id = ? AND status != 'failed'", (account["id"],)).fetchall()}
    oldest, left = _oldest(conn, today), last is not None and last < today

    def why(p: per.Period) -> str | None:
        if any(b.start < p.end and p.start < b.end for b in bills):
            return PART
        if p.end <= made:
            return BEFORE
        return DELETED if left or (auto and (p.start.isoformat(), p.end.isoformat()) in settled) else None

    current = per.period_containing(cycle, today)
    over = per.regular_periods(cycle, today) + ([current] if left and current is not None and current.end > today else [])
    ended = [(p, said) for p in over if p.end >= oldest and (last is None or p.start <= last) and not _covered(p, bills) and (said := why(p))]
    running = [current] if not left and current is not None and current.end > today and why(current) == PART else []
    if not ended and not running:
        return Lost([], [])
    since, asked = _since(conn, account, provider)
    if since is None:
        return Lost([], [])

    def own(p: per.Period) -> list[per.Period]:
        return [per.Period(max(p.start, since), p.end)] if p.end > since else []

    return Lost([(q, said) for p, said in ended if asked or said != BEFORE for q in own(p)], [q for p in running for q in own(p)])
