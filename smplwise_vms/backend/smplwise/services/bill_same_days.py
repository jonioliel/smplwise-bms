"""BILL-SAME-DAYS-WARN-2800: which other issued bills charge the same meter for the same days. Electricity and water.

A meter may be divided between accounts, and nothing marks it as divided but the formulas, so the shares are summed: for every meter a bill
adds and every day of its period, this bill's coefficient and those of the issued bills (as each bill was sealed). Over one whole meter
(`LIMIT`) the bills and the days are named. A meter a formula takes off is not charged by it. A void bill, a draft and the bill that a
correction replaces are not counted.

When every formula multiplies the meter (each coefficient above 1) a share cannot be told from a whole, so it is asked once: after a
confirmation (services/before_issue.py), the same accounts with the same coefficients are not asked again."""
from __future__ import annotations

import datetime as dt
import json
import sqlite3
from collections import defaultdict
from collections.abc import Mapping
from decimal import Decimal, InvalidOperation
from itertools import pairwise
from typing import TYPE_CHECKING, Any

if TYPE_CHECKING:
    from .bill_ledger import BillKind

LIMIT = Decimal("1.02")  # one meter, and the rounding of shares written in whole percents (six of 17%)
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


def _others(kind: BillKind, conn: sqlite3.Connection, bill: Mapping[str, Any], meters: list[str]) -> dict[str, list[sqlite3.Row]]:
    rows = conn.execute(
        f"""SELECT b.id, b.account_id, b.customer_id, b.number, b.period_start, b.period_end, a.name AS account_name,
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


def _confirmed(kind: BillKind, conn: sqlite3.Connection, meter: str, parts: dict[str, str]) -> bool:
    """These accounts with these coefficients were confirmed on this meter before (alone or with more accounts)."""
    rows = conn.execute(f"SELECT e.details_json FROM {kind.events_table} e JOIN {kind.table} b ON b.id = e.bill_id "
                        f"WHERE e.action = ? AND b.account_id IN ({','.join('?' * len(parts))})", (CONFIRMED, *parts)).fetchall()
    return any(p["meter_id"] == meter and parts.items() <= p["parts"].items() for r in rows for p in json.loads(r["details_json"] or "{}").get("parts", ()))


def billed(kind: BillKind, conn: sqlite3.Connection, bill: Mapping[str, Any], snapshot: Mapping[str, Any]) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """(the issued bills that would charge a meter of `bill` over once on a day of its period, each with those days; the shares behind it)."""
    mine = shares(snapshot)
    others = _others(kind, conn, bill, list(mine)) if mine else {}
    spans: dict[tuple[str, str], list[list[Any]]] = defaultdict(list)  # (bill, meter) -> [from, end, multiplied], adjoining days joined
    rows: dict[str, sqlite3.Row] = {}
    record: list[dict[str, Any]] = []
    for meter, theirs in others.items():
        share = mine[meter][1]
        edges = {bill["period_start"], bill["period_end"]}
        for r in theirs:
            edges |= {max(r["period_start"], bill["period_start"]), min(r["period_end"], bill["period_end"])}
        for start, end in pairwise(sorted(edges)):
            on = [r for r in theirs if r["period_start"] <= start and r["period_end"] >= end]
            if not on or share + sum(Decimal(r["coefficient"]) for r in on) <= LIMIT:
                continue
            parts = {bill["account_id"]: str(share), **{r["account_id"]: str(r["coefficient"]) for r in on}}
            multiplied = all(Decimal(c) > 1 for c in parts.values())
            if multiplied and _confirmed(kind, conn, meter, parts):
                continue
            if {"meter_id": meter, "parts": parts} not in record:
                record.append({"meter_id": meter, "parts": parts})
            for r in on:
                rows[r["id"]] = r
                had = spans[(r["id"], meter)]
                if had and had[-1][1] == start and had[-1][2] == multiplied:
                    had[-1][1] = end
                else:
                    had.append([start, end, multiplied])
    items: dict[tuple[str, str, str, bool], dict[str, Any]] = {}
    for (bid, meter), found in spans.items():
        for start, end, multiplied in found:
            r = rows[bid]
            item = items.setdefault((bid, start, end, multiplied), {
                "bill_id": bid, "account_id": r["account_id"], "account_name": r["account_name"] or "",
                "customer": {"id": r["customer_id"], "customer_number": r["customer_number"], "name": r["customer_name"]}, "number": r["number"], "meters": [],
                "from": start, "to": (dt.date.fromisoformat(end) - dt.timedelta(days=1)).isoformat(), "multiplied": multiplied})
            item["meters"].append({"id": meter, "name": mine[meter][0]})
    return sorted(items.values(), key=lambda i: (i["from"], i["number"] or "", i["bill_id"])), record
