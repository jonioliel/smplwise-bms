"""BILL-SAME-DAYS-WARN-2800: the steps of a bill's meters that were not an ordinary reading: a jump, counted or not, a counter that
restarted, a reading that is still held and was not counted. Every meter of the formula, a meter that is taken off too.

What such a step is, is decided where the readings are counted (services/energy_counter.py); here it is only told, with its day and amount.
A restart that the source of the meter announces, and a meter that was replaced, are ordinary.

The steps are known from the readings themselves, which are kept for a while. Days whose readings were deleted already cannot be checked:
`unchecked_until` says so instead of silence."""
from __future__ import annotations

import datetime as dt
from collections.abc import Mapping
from dataclasses import dataclass, field
from decimal import Decimal
from typing import TYPE_CHECKING, Any
from zoneinfo import ZoneInfo

from .energy_consumption import measured_before

if TYPE_CHECKING:
    from .bill_ledger import BillKind

# the stores keep integers: Wh of electricity, millilitres of water; a bill says kWh with 2 places and m3 with 3
UNITS = {"kwh": (1000, Decimal("0.01")), "m3": (1_000_000, Decimal("0.001"))}


@dataclass(frozen=True)
class Readings:
    odd: list[dict[str, Any]] = field(default_factory=list)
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


def read(kind: BillKind, provider: Any, snapshot: Mapping[str, Any]) -> Readings:
    """Oldest first; `amount` in the unit of the bill (kWh, m3), None when the reading was lower than the one before it."""
    steps, period = getattr(provider, "steps", None), snapshot.get("period")
    if steps is None or not period:
        return Readings()
    whole, places = UNITS[kind.quantity]
    start, end, tz = _at(period["start_utc"]), _at(period["end_utc"]), ZoneInfo(period["timezone"])
    out, gone = [], []
    for m in {m["meter_id"]: m for m in snapshot.get("meters") or ()}.values():
        carried = m["start"]["kind"] == "carried"  # the bill also counts from where the one before it stopped
        since = min(start, _at(m["start"]["at"])) if carried else start
        gone.append(_deleted_until(provider, m["meter_id"], since, end))
        for s in steps(m["meter_id"], since, end):
            out.append({"meter": {"id": m["meter_id"], "name": m["name"]}, "kind": s.kind, "at": s.at.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
                        "day": s.at.astimezone(tz).date().isoformat(), "amount": None if s.detail_wh is None else str((Decimal(s.detail_wh) / whole).quantize(places))})
    until = max((g for g in gone if g is not None), default=None)
    return Readings(sorted(out, key=lambda r: (r["at"], r["meter"]["id"])),
                    (until - dt.timedelta(seconds=1)).astimezone(tz).date().isoformat() if until is not None else None)
