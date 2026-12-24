"""TURNOVER-HOUR-REST-2810: hours of a meter around a turnover that are on nobody's bill, electricity and water.

A bill ends where the meter last reported, and the next bill of the same account goes on from there. After a turnover there is no such bill: a
meter that was quiet at the end of the last one has hours that whoever left was not charged for, and whoever entered does not pay for them.
Whoever issues a bill sees them, and nothing is stopped:

* before the last bill of who left, while the meter is quiet: from its last report to the end of the bill. Nobody knows how much yet.
* before the first bill of who entered, once it is known: how much, and the bill that a correction would add it to."""
from __future__ import annotations

import datetime as dt
import json
import sqlite3
from collections.abc import Mapping
from decimal import Decimal
from typing import TYPE_CHECKING, Any

from . import account_span, bill_removed
from . import energy_periods as per
from .bill_readings import UNITS, at_of
from .energy_consumption import between, data_until, iso

if TYPE_CHECKING:
    from .bill_ledger import BillKind


def read(kind: BillKind, conn: sqlite3.Connection, provider: Any, bill: Mapping[str, Any], snapshot: Mapping[str, Any], *,
         named: frozenset[str] | None = None) -> list[dict[str, Any]]:
    """`amount` in the unit of the bill, None while nobody knows; `bill` the last bill of who left, None when it is this one. A bill of an account that
    is not in `named` (None: every one is) is told without which it is, as the days of before_issue."""
    days = _days(bill)
    span, period = account_span.of(conn, kind.name, bill["account_id"]), snapshot["period"]
    meters = {m["meter_id"]: {"id": m["meter_id"], "name": m["name"]} for m in snapshot.get("meters") or ()}
    out = []
    if span.ends_with(days):
        start, end = at_of(period["start_utc"]), at_of(period["end_utc"])
        for meter_id, meter in meters.items():
            known = data_until(provider, meter_id)
            if known is not None and known < end:
                out.append({"meter": meter, "from": iso(max(known, start)), "to": iso(end), "amount": None, "bill": None})
    if span.first == days.start:
        for meter_id, meter in meters.items():
            out += _before(kind, conn, provider, bill, meter_id, meter, named)
    return out


def _days(bill: Mapping[str, Any]) -> per.Period:
    return per.Period(dt.date.fromisoformat(bill["period_start"]), dt.date.fromisoformat(bill["period_end"]))


def _before(kind: BillKind, conn: sqlite3.Connection, provider: Any, bill: Mapping[str, Any], meter_id: str, meter: dict[str, str],
            named: frozenset[str] | None) -> list[dict[str, Any]]:
    """What the last bill of whoever had this meter before does not have, when it is known by now."""
    last = conn.execute(
        f"""SELECT b.id, b.number, b.account_id, b.period_start, b.period_end, b.snapshot_json, json_extract(m.value, '$.end.at') AS stopped
            FROM {kind.table} b JOIN json_each(b.snapshot_json, '$.meters') m
            WHERE b.state IN ({','.join('?' * len(kind.issued_states))}) AND b.account_id != ? AND b.period_start <= ? AND b.period_end <= date(?, '+1 day')
              AND json_extract(m.value, '$.meter_id') = ?
            ORDER BY b.period_end DESC, b.revision DESC, b.issued_at DESC LIMIT 1""",
        (*kind.issued_states, bill["account_id"], bill["period_start"], bill["period_start"], meter_id)).fetchone()
    if last is None or not last["stopped"] or not account_span.of(conn, kind.name, last["account_id"]).ends_with(_days(last)):
        return []
    stopped, end, known = at_of(last["stopped"]), at_of(json.loads(last["snapshot_json"])["period"]["end_utc"]), data_until(provider, meter_id)
    if stopped >= end or known is None or known < end:
        return []
    try:
        used = between(provider, meter_id, stopped, end).wh
    except ValueError:  # its quarter hours were deleted already
        return []
    whole, places = UNITS[kind.quantity]
    # a false jump that was taken off this bill was not used in these hours either (BILL-JUMP-REMOVE-2800)
    off = bill_removed.of(kind, conn, bill["account_id"], _days(bill).start, bill["id"], None, provider)
    amount = (bill_removed.without(off, meter_id, used or 0, stopped, end) / whole).quantize(places)
    ref = {"id": last["id"], "number": last["number"]} if named is None or last["account_id"] in named else {"id": "other", "number": ""}
    return [{"meter": meter, "from": iso(stopped), "to": iso(end), "amount": str(amount), "bill": ref}] if amount else []
