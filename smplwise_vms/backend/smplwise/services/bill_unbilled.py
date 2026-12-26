"""TURNOVER-HOUR-REST-2810: hours of a meter around a turnover that are on nobody's bill, electricity and water.

A bill ends where the meter last reported, and the next bill of the same account goes on from there. After a turnover there is no such bill: a
meter that was quiet at the end of the last one has hours that whoever left was not charged for, and whoever entered does not pay for them.
Whoever issues a bill sees them, and nothing is stopped:

* before the last bill of who left, while the meter is quiet: from its last report to the end of the bill. Nobody knows how much yet.
* before the first bill of who entered, once it is known: how much, the bill that a correction would put right, and by how much that changes it. The
  formula of that bill may take the meter off, multiply it, or cancel it out with another one (UNBILLED-CHANGE-2820), so the change is computed as the
  correction is, and not taken from the meter."""
from __future__ import annotations

import datetime as dt
import json
import logging
import sqlite3
from collections.abc import Callable, Mapping, Sequence
from decimal import Decimal
from functools import cache
from typing import TYPE_CHECKING, Any

from . import account_span, bill_neighbours, bill_removed
from . import energy_periods as per
from .bill_readings import UNITS, at_of
from .energy_consumption import between, data_until, iso, quarter

if TYPE_CHECKING:
    from .bill_ledger import BillKind
    from .bill_neighbours import Compute

log = logging.getLogger("smplwise.bill_unbilled")


def read(kind: BillKind, conn: sqlite3.Connection, provider: Any, bill: Mapping[str, Any], snapshot: Mapping[str, Any], *,
         named: frozenset[str] | None = None, compute: Compute | None = None) -> list[dict[str, Any]]:
    """`amount` in the unit of the bill, None while nobody knows; `bill` the last bill of who left, None when it is this one. A bill of an account that
    is not in `named` (None: every one is) is told without which it is, as the days of before_issue. `change`: what a correction (`compute`) adds to that
    bill, below zero when it takes off, the same for all the meters of one bill; None when only the correction can say, or the bill is not told. What this bill
    takes off is taken off there too, as in `amount`. `correction_id`: the draft of a correction that is there already. `subtracted`: the formula of the
    bill that is asked about takes the meter off."""
    days = _days(bill)
    span, period = account_span.of(conn, kind.name, bill["account_id"]), snapshot["period"]
    meters = {m["meter_id"]: {"id": m["meter_id"], "name": m["name"]} for m in snapshot.get("meters") or ()}
    minus = {m["meter_id"] for m in snapshot.get("meters") or () if str(m.get("coefficient", "1")).startswith("-")}
    # a false jump that was taken off this bill was not used in these hours either (BILL-JUMP-REMOVE-2800)
    removed = cache(lambda: bill_removed.of(kind, conn, bill["account_id"], days.start, bill["id"], None, provider))
    change = cache(lambda bill_id: _change(kind, conn, bill_id, removed(), provider, compute))
    out = []
    if span.ends_with(days):
        start, end = at_of(period["start_utc"]), at_of(period["end_utc"])
        for meter_id, meter in meters.items():
            known = data_until(provider, meter_id)
            if known is not None and known < end:
                out.append({"meter": meter, "from": iso(max(known, start)), "to": iso(end), "amount": None, "bill": None, "change": None, "correction_id": None})
    if span.first == days.start:
        for meter_id, meter in meters.items():
            out += _before(kind, conn, provider, bill, meter_id, meter, named, removed, change)
    return [{**h, "subtracted": h["meter"]["id"] in minus} for h in out]


def _change(kind: BillKind, conn: sqlite3.Connection, bill_id: str, off: list[bill_removed.Removal], provider: Any, compute: Compute | None) -> str | None:
    """What the correction of this issued bill comes to, less what the bill has. It is only told: when it fails, the bill that is being issued does not."""
    if compute is None:
        return None
    row = conn.execute(f"SELECT * FROM {kind.table} WHERE id = ?", (bill_id,)).fetchone()
    try:
        comp = bill_neighbours.corrected(kind, conn, row, off, provider, compute)
    except sqlite3.Error:  # nothing after it could be read either
        raise
    except Exception:  # noqa: BLE001 - the correction itself says what is wrong
        log.warning("the correction of %sbill %s could not be worked out", kind.log_word, bill_id, exc_info=True)
        return None
    if comp is None:
        return None
    change = Decimal(getattr(comp, kind.quantity)) - Decimal(row[kind.quantity])
    return str(change) if change or comp.total == row["total"] else None  # the same amount for another sum: "no change" would not be true


def _days(bill: Mapping[str, Any]) -> per.Period:
    return per.Period(dt.date.fromisoformat(bill["period_start"]), dt.date.fromisoformat(bill["period_end"]))


def _before(kind: BillKind, conn: sqlite3.Connection, provider: Any, bill: Mapping[str, Any], meter_id: str, meter: dict[str, str],
            named: frozenset[str] | None, removed: Callable[[], list[bill_removed.Removal]], change: Callable[[str], str | None]) -> list[dict[str, Any]]:
    """What the last bill of whoever had this meter before does not have, when it is known by now."""
    last = conn.execute(
        f"""SELECT b.id, b.number, b.account_id, b.period_start, b.period_end, b.snapshot_json, m.value AS meter_json, json_extract(m.value, '$.end.at') AS stopped
            FROM {kind.table} b JOIN json_each(b.snapshot_json, '$.meters') m
            WHERE b.state IN ({','.join('?' * len(kind.issued_states))}) AND b.account_id != ? AND b.period_start <= ? AND b.period_end <= date(?, '+1 day')
              AND json_extract(m.value, '$.meter_id') = ?
            ORDER BY b.period_end DESC, b.revision DESC, b.issued_at DESC LIMIT 1""",
        (*kind.issued_states, bill["account_id"], bill["period_start"], bill["period_start"], meter_id)).fetchone()
    if last is None or not last["stopped"] or not account_span.of(conn, kind.name, last["account_id"]).ends_with(_days(last)):
        return []
    period, sealed = json.loads(last["snapshot_json"])["period"], json.loads(last["meter_json"])
    stopped, end, known = at_of(last["stopped"]), at_of(period["end_utc"]), data_until(provider, meter_id)
    cut = quarter(stopped)
    if (stopped >= end and cut == stopped) or known is None or known < end:
        return []
    off = removed()
    since = at_of(sealed["start"]["at"] if sealed["start"]["kind"] == "carried" else period["start_utc"])
    try:
        used = (between(provider, meter_id, stopped, end).wh or 0) if stopped < end else 0
    except ValueError:  # its quarter hours were deleted already
        return []
    try:
        short = _short(kind, provider, sealed, since, stopped, off) if cut != stopped else Decimal(0)
    except ValueError:  # those of the day the last bill began: what came after it is still known
        short = Decimal(0)
    whole, places = UNITS[kind.quantity]
    amount = ((bill_removed.without(off, meter_id, used, stopped, end) + short) / whole).quantize(places)
    if not amount:
        return []
    told = named is None or last["account_id"] in named
    ref = {"id": last["id"], "number": last["number"]} if told else {"id": "other", "number": ""}
    return [{"meter": meter, "from": iso(stopped if stopped < end else cut), "to": iso(end), "amount": str(amount), "bill": ref, "change": change(last["id"]) if told else None,
             "correction_id": bill_neighbours.open_correction(kind, conn, last["id"]) if told else None}]


def _short(kind: BillKind, provider: Any, sealed: Mapping[str, Any], since: dt.datetime, stopped: dt.datetime, off: Sequence[bill_removed.Removal]) -> Decimal:
    """The last bill stopped inside a quarter of an hour, and took its part of what that quarter hour had then. What came into it later is divided by time as well,
    so a part of it is of the time before `stopped`: it is on no bill, and a correction adds it. Never more than the quarter hour has there now."""
    whole, places = UNITS[kind.quantity]
    gone = sealed.get("removed") or ()
    now = Decimal(between(provider, sealed["meter_id"], since, stopped).wh or 0) - sum((Decimal(r[kind.quantity]) * whole for r in gone), Decimal(0))
    part = Decimal(between(provider, sealed["meter_id"], quarter(stopped), stopped).wh or 0)
    if not gone:
        false = sum((r.inside(quarter(stopped), stopped) for r in off if r.meter_id == sealed["meter_id"]), Decimal(0))
        now, part = now - false, part - false
    more = now - Decimal(sealed[f"consumption_{kind.quantity}"]) * whole
    slack = (1 + len(gone)) * places * whole  # each number of a bill is rounded, down as well: `more` can be over the part by that
    return min(more, part) if slack < more <= part + slack else Decimal(0)
