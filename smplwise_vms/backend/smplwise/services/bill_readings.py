"""BILL-SAME-DAYS-WARN-2800, BILL-JUMP-HOLD-2800: the steps of a bill's meters that were not an ordinary reading: a jump, counted or not, a
counter that restarted, a reading that is still held and was not counted. Every meter of the formula, a meter that is taken off too.

What such a step is, is decided where the readings are counted (services/energy_counter.py); here it is only told, with its day and amount.
A restart that the source of the meter announces, and a meter that was replaced, are ordinary.

Most jumps are real: a load above the limit of the meter. So a jump waits for a person only when it rose faster than the meter ordinarily does
(services/meter_pace.py) and such jumps are together above PART of the rest of the bill. The others are told, and stop nothing. A restart, and
a held reading that is lower than the one before it, have no pace to judge by, and always wait.

The steps are known from the readings themselves, which are kept for a while. Days whose readings were deleted already cannot be checked:
`unchecked_until` says so instead of silence."""
from __future__ import annotations

import datetime as dt
from collections.abc import Mapping
from dataclasses import dataclass, field
from decimal import Decimal, InvalidOperation
from typing import TYPE_CHECKING, Any
from zoneinfo import ZoneInfo

from .energy_consumption import measured_before

if TYPE_CHECKING:
    from .bill_ledger import BillKind

# the stores keep integers: Wh of electricity, millilitres of water; a bill says kWh with 2 places and m3 with 3
UNITS = {"kwh": (1000, Decimal("0.01")), "m3": (1_000_000, Decimal("0.001"))}
PART = Decimal("0.01")
LOW_LIMIT = "low_limit"


@dataclass(frozen=True)
class Readings:
    odd: list[dict[str, Any]] = field(default_factory=list)  # wait for a person, one line per meter, kind and day
    small: list[dict[str, Any]] = field(default_factory=list)  # only told, one line per meter and kind
    unchecked_until: str | None = None  # the last day of the bill whose readings are not kept any more


def _at(value: str) -> dt.datetime:
    return dt.datetime.fromisoformat(value.replace("Z", "+00:00"))


def _deleted_until(provider: Any, meter_id: str, start: dt.datetime, end: dt.datetime) -> dt.datetime | None:
    """Until when the readings of [start, end) are gone although the meter was measured then; None: they are all there."""
    kept_from = getattr(provider, "kept_from", None)
    if kept_from is None:
        return None
    first = min(kept_from(meter_id) or end, end)
    return first if first > start and measured_before(provider, meter_id, start, first) else None


def _number(value: Any, default: str) -> Decimal:
    try:
        n = abs(Decimal(str(value)))
    except InvalidOperation:
        return Decimal(default)
    return n if n.is_finite() else Decimal(default)


@dataclass
class _Line:
    """The steps of one kind on one meter (and one day): said once."""
    meter: dict[str, str]
    kind: str
    first: dt.datetime
    last: dt.datetime
    amount: int | None
    count: int = 1
    pace: int | None = None

    def add(self, at: dt.datetime, amount: int | None) -> None:
        self.last, self.count = at, self.count + 1
        self.amount = None if self.amount is None or amount is None else self.amount + amount


def read(kind: BillKind, provider: Any, snapshot: Mapping[str, Any]) -> Readings:
    """Oldest first; `amount` in the unit of the bill (kWh, m3), None when the reading was lower than the one before it."""
    steps, period = getattr(provider, "steps", None), snapshot.get("period")
    if steps is None or not period:
        return Readings()
    whole, places = UNITS[kind.quantity]
    start, end, tz = _at(period["start_utc"]), _at(period["end_utc"]), ZoneInfo(period["timezone"])
    waits: dict[tuple[Any, ...], _Line] = {}
    jumps: dict[tuple[str, str, dt.date], _Line] = {}
    small: dict[tuple[str, str], _Line] = {}
    gone: list[dt.datetime | None] = []
    beyond = counted = Decimal(0)

    def put(into: dict[Any, _Line], key: Any, meter: dict[str, str], step: Any, amount: int | None) -> _Line:
        if key in into:
            into[key].add(step.at, amount)
        else:
            into[key] = _Line(meter, step.kind, step.at, step.at, amount)
        return into[key]

    for m in {m["meter_id"]: m for m in snapshot.get("meters") or ()}.values():
        carried = m["start"]["kind"] == "carried"  # the bill also counts from where the one before it stopped
        since = min(start, _at(m["start"]["at"])) if carried else start
        gone.append(_deleted_until(provider, m["meter_id"], since, end))
        meter, share = {"id": m["meter_id"], "name": m["name"]}, _number(m.get("coefficient", "1"), "1")
        for s in steps(m["meter_id"], since, end):
            day = (m["meter_id"], s.kind, s.at.astimezone(tz).date())
            if s.kind == "reset" or s.detail_wh is None:
                put(waits, (*day, s.detail_wh is None), meter, s, s.detail_wh)
                continue
            fast = s.detail_wh if s.beyond_wh is None else s.beyond_wh  # a pace that is not known is not an ordinary one
            if fast:
                put(jumps, day, meter, s, fast)
                beyond += share * fast
                counted += share * fast if s.kind == "jump" else 0
            elif s.over_limit is not None:
                line = put(waits, (m["meter_id"], LOW_LIMIT, dt.date.min), meter, s, s.detail_wh)
                line.kind, line.pace = LOW_LIMIT, max(line.pace or 0, s.over_limit)
            else:
                put(small, day[:2], meter, s, s.detail_wh)
    rest = max(Decimal(0), _number((snapshot.get("totals") or {}).get(kind.quantity), "0") * whole - counted)
    if beyond > PART * rest:
        waits.update(jumps)
    else:
        for (meter_id, name, _day), line in jumps.items():
            have = small.get((meter_id, name))
            if have is None:
                small[(meter_id, name)] = line
            else:
                have.first, have.last = min(have.first, line.first), max(have.last, line.last)
                have.count, have.amount = have.count + line.count, (have.amount or 0) + (line.amount or 0)

    def said(line: _Line) -> dict[str, Any]:
        amount = None if line.amount is None else str((Decimal(line.amount) / whole).quantize(places))
        return {"meter": line.meter, "kind": line.kind, "at": line.first.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
                "day": line.first.astimezone(tz).date().isoformat(), "last_day": line.last.astimezone(tz).date().isoformat(),
                "amount": amount, "count": line.count, "pace": line.pace}

    until = max((g for g in gone if g is not None), default=None)
    order = lambda r: (r["at"], r["meter"]["id"], r["kind"])  # noqa: E731
    return Readings(sorted(map(said, waits.values()), key=order), sorted(map(said, small.values()), key=order),
                    (until - dt.timedelta(seconds=1)).astimezone(tz).date().isoformat() if until is not None else None)
