"""BILL-SAME-DAYS-WARN-2800: which other issued bills charge the same meter for the same days. Electricity and water.

A meter may be divided between accounts, and nothing marks it as divided but the formulas, so the shares are summed: for every meter a bill
adds and every day of its period, this bill's coefficient and those of the issued bills (as each bill was sealed). Over one whole meter
(`LIMIT`) the bills and the days are named. A meter a formula takes off is not charged by it. A void bill, a draft and the bill that a
correction replaces are not counted. A day that a turnover split at an hour is on two bills, and each has its own hours of it.

When a formula multiplies the meter (a coefficient above 1, a ratio) a share cannot be told from a whole, and the small shares of such a meter
come out as 1 or less. So it is asked once: after a confirmation (services/before_issue.py) on a bill that is in force, the same accounts with
the same coefficients are not asked again."""
from __future__ import annotations

import datetime as dt
import json
import sqlite3
from collections import defaultdict
from collections.abc import Iterable, Mapping
from decimal import Decimal, InvalidOperation
from itertools import pairwise
from typing import TYPE_CHECKING, Any

from . import energy_periods as per

if TYPE_CHECKING:
    from .bill_ledger import BillKind

LIMIT = Decimal("1.02")  # one meter, and the rounding of shares written in whole percents (six of 17%)
WHOLE = 2 - LIMIT  # the same rounding, from below: the shares of others are all of the meter
CONFIRMED = "issue_confirmed"  # the event of a bill issued although something was said (services/before_issue.py)


def _share(value: Any) -> Decimal | None:
    try:
        c = Decimal(str(value))
    except InvalidOperation:
        return None
    return c if c.is_finite() and c > 0 else None


def shares(snapshot: Mapping[str, Any]) -> dict[str, tuple[str, Decimal]]:
    """meter id -> (name, coefficient) of the meters a bill charges. A document without a coefficient counts the meter once, as its paper does."""
    out = {}
    for m in snapshot.get("meters") or ():
        c = _share(m.get("coefficient", "1"))
        if c is not None:
            out[m["meter_id"]] = (m.get("name") or m["meter_id"], c)
    return out


Edge = tuple[str, int]  # a local day, and the minutes that passed since its midnight


def _covers(start: str, end: str, period: Mapping[str, Any]) -> tuple[Edge, Edge]:
    """What a bill of [start, end) charges: whole days, or from and until an hour of its first and last day. The minutes are counted and not read
    off the clock, which shows some of them twice on the night it is moved back."""
    def passed(day: str, time: str, at: str) -> int:
        if not period.get(at):
            return int(period[time][:2]) * 60 + int(period[time][3:])
        since = dt.datetime.fromisoformat(period[at].replace("Z", "+00:00")) - per.local_midnight_utc(dt.date.fromisoformat(day), period["timezone"])
        return int(since.total_seconds() // 60)

    last = _day_before(end)
    return (start, passed(start, "from_time", "start_utc") if period.get("from_time") else 0), (last, passed(last, "to_time", "end_utc")) if period.get("to_time") else (end, 0)


def _day_before(day: str) -> str:
    return (dt.date.fromisoformat(day) - dt.timedelta(days=1)).isoformat()


def _last_day(end: Edge) -> str:
    return end[0] if end[1] else _day_before(end[0])


def _others(kind: BillKind, conn: sqlite3.Connection, bill: Mapping[str, Any], meters: list[str]) -> dict[str, list[sqlite3.Row]]:
    rows = conn.execute(
        f"""SELECT b.id, b.account_id, b.customer_id, b.number, b.period_start, b.period_end, a.name AS account_name,
              json_extract(b.snapshot_json, '$.period') AS period_json,
              json_extract(b.snapshot_json, '$.customer.customer_number') AS customer_number, json_extract(b.snapshot_json, '$.customer.name') AS customer_name,
              json_extract(m.value, '$.meter_id') AS meter_id, COALESCE(json_extract(m.value, '$.coefficient'), '1') AS coefficient
            FROM {kind.table} b JOIN json_each(b.snapshot_json, '$.meters') m LEFT JOIN {kind.accounts_table} a ON a.id = b.account_id
            WHERE b.state IN ({','.join('?' * len(kind.issued_states))}) AND b.period_start < ? AND b.period_end > ? AND b.id NOT IN (?, ?)
              AND json_extract(m.value, '$.meter_id') IN ({','.join('?' * len(meters))})
            ORDER BY b.period_start, b.number""",
        (*kind.issued_states, bill["period_end"], bill["period_start"], bill["id"], bill["replaces_bill_id"] or "", *meters)).fetchall()
    out = defaultdict(list)
    for r in rows:
        if _share(r["coefficient"]) is not None:
            out[r["meter_id"]].append(r)
    return out


Charge = tuple[str, Decimal, dt.date, dt.date]  # an issued bill on a meter: its account, its share, its first whole day and the day after its last one


def charges(kind: BillKind, conn: sqlite3.Connection, meters: Iterable[str], days: per.Period) -> dict[str, list[Charge]]:
    """BILL-DAYS-NOT-BILLED-2820: what the issued bills of `days` charge of each of these meters."""
    asked = sorted(meters)
    found = _others(kind, conn, {"id": "", "replaces_bill_id": None, "period_start": days.start.isoformat(), "period_end": days.end.isoformat()}, asked) if asked else {}
    return {m: [(r["account_id"], Decimal(r["coefficient"]), *_whole_days(r)) for r in rows] for m, rows in found.items()}


def charged(others: Mapping[str, list[Charge]], account_id: str, coefficients: Mapping[str, Decimal], days: list[per.Period]) -> list[per.Period]:
    """The whole days on which other accounts were billed for all of every meter this one adds. A half of a meter that was billed elsewhere leaves the other
    half on no bill, and so does a second meter, so such a day is not among them."""
    mine = [m for m, c in coefficients.items() if c > 0]
    theirs = {m: [(c, a, b) for account, c, a, b in others.get(m, ()) if account != account_id] for m in mine}
    if not mine or not all(theirs.values()):
        return []
    first, end = min(p.start for p in days), max(p.end for p in days)
    edges = {first, end, *(d for rows in theirs.values() for _c, a, b in rows for d in (a, b) if first < d < end)}
    return [per.Period(a, b) for a, b in pairwise(sorted(edges)) if all(sum(c for c, start, stop in theirs[m] if start <= a and b <= stop) >= WHOLE for m in mine)]


def _whole_days(r: sqlite3.Row) -> tuple[dt.date, dt.date]:
    """A day that a turnover split is on two bills, so it is not billed with one of them."""
    (first, since), (end, _until) = _covers(r["period_start"], r["period_end"], json.loads(r["period_json"] or "{}"))
    return dt.date.fromisoformat(first) + dt.timedelta(days=bool(since)), dt.date.fromisoformat(end)


def in_force(kind: BillKind, conn: sqlite3.Connection, bill_id: str) -> bool:
    """The bill is issued and was not cancelled, or a correction that took its place is."""
    return conn.execute(
        f"""WITH RECURSIVE line(id) AS (SELECT ? UNION SELECT b.replaced_by_bill_id FROM {kind.table} b JOIN line ON b.id = line.id WHERE b.replaced_by_bill_id IS NOT NULL)
            SELECT 1 FROM {kind.table} b JOIN line ON b.id = line.id WHERE b.state IN ({','.join('?' * len(kind.issued_states))}) LIMIT 1""",
        (bill_id, *kind.issued_states)).fetchone() is not None


def _multiplied(parts: Mapping[str, str]) -> bool:
    return any(Decimal(c) > 1 for c in parts.values())


def _confirmed(kind: BillKind, conn: sqlite3.Connection, meter: str, parts: dict[str, str]) -> bool:
    """These accounts with these coefficients were confirmed on this multiplied meter before (alone or with more accounts), on a bill in force.
    It is found by the meter: the confirmed bill can be of an account that is not one of these."""
    rows = conn.execute(f"SELECT bill_id, details_json FROM {kind.events_table} WHERE action = ? AND details_json LIKE ?", (CONFIRMED, f'%"{meter}"%')).fetchall()
    return any(p["meter_id"] == meter and parts.items() <= p["parts"].items() and _multiplied(p["parts"]) and in_force(kind, conn, r["bill_id"])
               for r in rows for p in json.loads(r["details_json"] or "{}").get("parts", ()))


def billed(kind: BillKind, conn: sqlite3.Connection, bill: Mapping[str, Any], snapshot: Mapping[str, Any]) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """(the issued bills that would charge a meter of `bill` over once on a day of its period, each with those days; the shares behind it)."""
    mine, period = shares(snapshot), snapshot.get("period") or {}
    others = _others(kind, conn, bill, list(mine)) if mine else {}
    begins, ends = _covers(bill["period_start"], bill["period_end"], period)
    spans: dict[tuple[str, str], list[list[Any]]] = defaultdict(list)  # (bill, meter) -> [from, end, multiplied], adjoining times joined
    rows: dict[str, sqlite3.Row] = {}
    record: list[dict[str, Any]] = []
    for meter, theirs in others.items():
        share = mine[meter][1]
        times = [(r, *_covers(r["period_start"], r["period_end"], json.loads(r["period_json"] or "{}"))) for r in theirs]
        times = [(r, a, b) for r, a, b in times if a < ends and b > begins]
        edges = {begins, ends, *(max(a, begins) for _r, a, _b in times), *(min(b, ends) for _r, _a, b in times)}
        for start, end in pairwise(sorted(edges)):
            on = [r for r, a, b in times if a <= start and b >= end]
            if not on or share + sum(Decimal(r["coefficient"]) for r in on) <= LIMIT:
                continue
            parts = {bill["account_id"]: str(share), **{r["account_id"]: str(r["coefficient"]) for r in on}}
            if _confirmed(kind, conn, meter, parts):
                continue
            multiplied = _multiplied(parts)
            if {"meter_id": meter, "parts": parts} not in record:
                record.append({"meter_id": meter, "parts": parts})
            for r in on:
                rows[r["id"]] = r
                had = spans[(r["id"], meter)]
                if had and had[-1][1] == start and had[-1][2] == multiplied:
                    had[-1][1] = end
                else:
                    had.append([start, end, multiplied])
    items: dict[tuple[str, Edge, Edge, bool], dict[str, Any]] = {}
    for (bid, meter), found in spans.items():
        for start, end, multiplied in found:
            r, first, last = rows[bid], start[0], _last_day(end)
            item = items.setdefault((bid, start, end, multiplied), {
                "bill_id": bid, "account_id": r["account_id"], "account_name": r["account_name"] or "",
                "customer": {"id": r["customer_id"], "customer_number": r["customer_number"], "name": r["customer_name"]}, "number": r["number"], "meters": [],
                "from": first, "to": last, "multiplied": multiplied})
            item["meters"].append({"id": meter, "name": mine[meter][0]})
    return sorted(items.values(), key=lambda i: (i["from"], i["number"] or "", i["bill_id"])), record
