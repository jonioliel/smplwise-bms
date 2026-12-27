"""BILL-JUMP-MIDNIGHT-2810: a jump over the midnight between two bills is on both, each with its own part, so what is decided about it in one is true for the
other too. A draft follows the issued bill before it (bill_removed.before). An issued bill never changes by itself: here it is told, of a draft before it is issued
and of an issued bill afterwards, which other issued bill was made with another decision and by how much its correction will change it.

The later decision is the one that counts: a draft against every issued bill, and between two issued bills the one that was issued last. The other bill is of the
same account, or, after a turnover, of the account that had the place before or after. Its numbers are those of the correction itself, computed and not written.
Whoever may not correct bills is told that there is another one, and nothing of it."""
from __future__ import annotations

import datetime as dt
import json
import sqlite3
from collections.abc import Callable, Iterable, Mapping
from dataclasses import dataclass
from decimal import Decimal
from functools import cached_property
from typing import TYPE_CHECKING, Any
from zoneinfo import ZoneInfo

from ..errors import ApiError
from . import bill_removed
from .bill_readings import PART, at_of
from .bill_removed import Removal

if TYPE_CHECKING:
    from .bill_ledger import BillKind

Compute = Callable[[sqlite3.Row, list[Removal]], Any]  # the correction of an issued bill, with these jumps taken off; it writes nothing


@dataclass(frozen=True)
class _Side:
    """A bill, and what it takes off."""
    bill: sqlite3.Row
    removals: list[Removal]

    @cached_property
    def snapshot(self) -> dict[str, Any]:
        return json.loads(self.bill["snapshot_json"])

    @cached_property
    def windows(self) -> dict[str, tuple[dt.datetime, dt.datetime]]:
        """By meter, the time that the bill has of it (as bill_readings.read)."""
        period = self.snapshot.get("period")
        if not period:
            return {}
        return {m["meter_id"]: (at_of(m["start"]["at"] if m["start"]["kind"] == "carried" else period["start_utc"]), at_of(m["end"]["at"]))
                for m in self.snapshot.get("meters") or () if m["end"].get("at")}

    def like(self, r: Removal) -> list[Removal]:
        """What it takes off the same jump."""
        return [x for x in self.removals if x.meter_id == r.meter_id and set(x.steps) & set(r.steps)]


@dataclass(frozen=True)
class _Jump:
    """A jump that two bills have, and that they decided on differently: what each takes off, over the whole of it."""
    one: Removal
    mine: list[Removal]
    theirs: list[Removal]


def _apart(kind: BillKind, mine: _Side, other: _Side) -> list[_Jump]:
    """The jumps with a part in both bills of which the two do not take off the same. Less than a hundredth of the part is the same: a line of one bill
    may have more steps of the day than the line of the other."""
    out = []
    for r in [*mine.removals, *(x for x in other.removals if not mine.like(x))]:
        here, there = mine.windows.get(r.meter_id), other.windows.get(r.meter_id)
        if here is None or there is None or not r.jump.inside(*here) or not (part := r.jump.inside(*there)):
            continue
        jump = _Jump(r, mine.like(r), other.like(r))
        far = abs(sum((x.inside(*there) for x in jump.mine), Decimal(0)) - sum((x.inside(*there) for x in jump.theirs), Decimal(0)))
        if far > PART * part and Decimal(bill_removed.text(kind, far)):
            out.append(jump)
    return out


def _others(kind: BillKind, conn: sqlite3.Connection, bill: Mapping[str, Any]) -> list[sqlite3.Row]:
    """The issued bills that touch the days of this one, from either side. The bill it corrects is not another one."""
    from .customer_turnover import beside

    accounts = [bill["account_id"], *beside(conn, kind.name, bill["account_id"])]
    return conn.execute(f"""SELECT * FROM {kind.table} WHERE account_id IN ({", ".join("?" * len(accounts))}) AND state IN ('issued','sent','paid') AND period_start <= ? AND period_end >= ?
                            AND id NOT IN (?, ?) ORDER BY period_start, number""",
                        (*accounts, bill["period_end"], bill["period_start"], bill["id"], bill["replaces_bill_id"] or bill["id"])).fetchall()


def _side(kind: BillKind, conn: sqlite3.Connection, bill: sqlite3.Row, provider: Any) -> _Side:
    if bill["state"] == "draft":
        return _Side(bill, bill_removed.of(kind, conn, bill["account_id"], bill_removed.days_of(bill), bill["id"], None, provider))
    return _Side(bill, [r.today(conn, provider) for r, _end in bill_removed._sealed(bill)])


def _will_be(kind: BillKind, conn: sqlite3.Connection, side: _Side, instead: Iterable[tuple[list[Removal], list[Removal]]], provider: Any, compute: Compute) -> Any | None:
    """The correction of this bill with the decision of the other one: `instead` has what goes and what comes. None: it cannot be said, and the correction will."""
    bill = side.bill
    off = bill_removed.of(kind, conn, bill["account_id"], bill_removed.days_of(bill), None, bill, provider)
    for go, come in instead:
        if come and any(set(x.steps) - {step for r in come for step in r.steps} for x in go):
            return None  # its line has more of the day than the other bill knows of
        known = {(r.meter_id, step) for r in [*go, *come] for step in r.steps}
        off = [r for r in off if not any((r.meter_id, step) in known for step in r.steps)] + come
    try:
        return compute(bill, bill_removed.settled(kind, off, provider, bill_removed.beside(kind, conn, bill)))  # as `of` gives it to the correction
    except ApiError:
        return None


def corrected(kind: BillKind, conn: sqlite3.Connection, bill: sqlite3.Row, off: list[Removal], provider: Any, compute: Compute) -> Any | None:
    """The correction of this issued bill once what another bill takes off (`off`) is taken off it too."""
    return _will_be(kind, conn, _Side(bill, []), [([], off)], provider, compute)


def ref(kind: BillKind, bill: Mapping[str, Any]) -> dict[str, Any]:
    until = dt.date.fromisoformat(bill["period_end"]) - dt.timedelta(days=1)
    return {"id": bill["id"], "number": bill["number"], "period": {"from": bill["period_start"], "to": until.isoformat()}}


def open_correction(kind: BillKind, conn: sqlite3.Connection, bill_id: str) -> str | None:
    from . import bill_ledger as bl

    row = bl.open_correction(kind, conn, bill_id)
    return row["id"] if row is not None else None


def _issued(kind: BillKind, conn: sqlite3.Connection, bill: Mapping[str, Any]) -> tuple[str, int]:
    """When it was issued, to compare with another one: two that were issued in the same second are told apart by the order in the record of the bills."""
    n = conn.execute(f"SELECT max(rowid) FROM {kind.events_table} WHERE bill_id = ? AND action IN ('issue', 'auto_issue')", (bill["id"],)).fetchone()[0]
    return bill["issued_at"] or "", n or 0


def also(kind: BillKind, conn: sqlite3.Connection, bill: sqlite3.Row, provider: Any, compute: Compute, corrects: bool) -> list[dict[str, Any]]:
    """The other issued bills that were made with another decision about a jump of this one. `needs`: which of the two is to be corrected. `corrects`: this
    person may do it. Nothing is computed while the bills agree."""
    if bill["state"] not in ("draft", *kind.issued_states):
        return []
    mine = _side(kind, conn, bill, provider)
    out = []
    for row in _others(kind, conn, bill):
        other = _side(kind, conn, row, provider)
        jumps = _apart(kind, mine, other)
        if not jumps:
            continue
        later = bill["state"] == "draft" or _issued(kind, conn, bill) > _issued(kind, conn, row)
        wrong = other if later else mine
        said: dict[str, Any] = {"bill": None, "needs": "other" if later else "this", "correction_id": None, "change": None, "total": None, "new_total": None,
                                "jumps": [_said(kind, j, mine, corrects) for j in jumps]}
        if corrects:
            comp = _will_be(kind, conn, wrong, [(j.theirs, j.mine) if later else (j.mine, j.theirs) for j in jumps], provider, compute)
            change = None if comp is None else Decimal(getattr(comp, kind.quantity)) - Decimal(wrong.bill[kind.quantity])
            if comp is not None and not change and comp.total == wrong.bill["total"]:
                continue  # the formula has nothing of it
            said |= {"bill": ref(kind, row), "correction_id": open_correction(kind, conn, wrong.bill["id"]), "change": None if change is None else str(change), "total": wrong.bill["total"],
                     "new_total": None if comp is None else comp.total}
        out.append(said)
    return out


def _said(kind: BillKind, j: _Jump, mine: _Side, corrects: bool) -> dict[str, Any]:
    names = {m["meter_id"]: m["name"] for m in mine.snapshot["meters"]}
    off = lambda taken: bill_removed.text(kind, sum(r.amount for r in taken))  # noqa: E731
    return {"meter": {"id": j.one.meter_id, "name": names[j.one.meter_id]}, "day": at_of(j.one.jump.at).astimezone(ZoneInfo(mine.snapshot["period"]["timezone"])).date().isoformat(),
            "here": off(j.mine), "there": off(j.theirs) if corrects else None}


def decided(kind: BillKind, conn: sqlite3.Connection, removed: list[dict[str, Any]], corrects: bool) -> None:
    """What the bill before took off is put back only there: each such line gets that bill, for whoever may correct it."""
    for r in removed:
        row = conn.execute(f"SELECT * FROM {kind.table} WHERE number = ? AND state IN ('issued','sent','paid')", (r["bill"],)).fetchone() if r["bill"] and corrects else None
        r["decided"] = {**ref(kind, row), "correction_id": open_correction(kind, conn, row["id"])} if row is not None else None
