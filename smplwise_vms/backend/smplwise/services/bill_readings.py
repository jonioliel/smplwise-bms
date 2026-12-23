"""BILL-SAME-DAYS-WARN-2800: the steps of a bill's meters that were not an ordinary reading: a jump that was counted, a counter that
restarted, a reading that is still held and was not counted. Every meter of the formula, a meter that is taken off too.

What such a step is, is decided where the readings are counted (services/energy_counter.py); here it is only told, with its day and amount.
A restart that the source of the meter announces, and a meter that was replaced, are ordinary."""
from __future__ import annotations

import datetime as dt
from collections.abc import Mapping
from decimal import Decimal
from typing import Any
from zoneinfo import ZoneInfo


def _at(value: str) -> dt.datetime:
    return dt.datetime.fromisoformat(value.replace("Z", "+00:00"))


def odd_readings(provider: Any, snapshot: Mapping[str, Any]) -> list[dict[str, Any]]:
    """Oldest first; `amount` in the unit of the bill (kWh, m3), None when the reading was lower than the one before it."""
    steps, period = getattr(provider, "steps", None), snapshot.get("period")
    if steps is None or not period:
        return []
    start, end, tz = _at(period["start_utc"]), _at(period["end_utc"]), ZoneInfo(period["timezone"])
    out = []
    for m in {m["meter_id"]: m for m in snapshot.get("meters") or ()}.values():
        carried = m["start"]["kind"] == "carried"  # the bill also counts from where the one before it stopped
        for s in steps(m["meter_id"], min(start, _at(m["start"]["at"])) if carried else start, end):
            out.append({"meter": {"id": m["meter_id"], "name": m["name"]}, "kind": s.kind, "at": s.at.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
                        "day": s.at.astimezone(tz).date().isoformat(), "amount": None if s.wh is None else str((Decimal(s.wh) / 1000).quantize(Decimal("0.01")))})
    return sorted(out, key=lambda r: (r["at"], r["meter"]["id"]))
