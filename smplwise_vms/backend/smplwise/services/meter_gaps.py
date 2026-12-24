"""METER-GAP-CAUGHT-UP-2820: a meter that was silent for a day or more and came back with everything it had measured.

Nothing is missing then: the counter went on, and the store divides what it added evenly over the time of the silence (`energy_store._add_span`). So the
sum of the month is whole, and only the split between these days is by time and not measured. This module says which days those are.

What is not told here is not whole either way: a meter that is still silent, or one that came back with a number that says nothing about the time
in between (another meter, a lower number). Its days are not covered, and each of them says so itself. Electricity and water, one store each."""
from __future__ import annotations

from typing import Any

from . import energy_store as st
from .energy_consumption import LONG_GAP

LONG_S = int(LONG_GAP.total_seconds())  # the bill tells of a gap from the same length


def _divided(store: st.EnergyStore, meter_id: str, t0: int, t1: int) -> bool:
    """Something was counted over the whole of the gap."""
    a, b = -(-t0 // st.BUCKET_S) * st.BUCKET_S, t1 // st.BUCKET_S * st.BUCKET_S
    counted = store.intervals(meter_id, a, b)
    return sum(covered for _at, _much, covered, _q in counted) >= b - a and any(much > 0 for _at, much, _covered, _q in counted)


def caught_up(store: st.EnergyStore, meter_id: str, start: int, end: int) -> list[tuple[int, int]]:
    """The gaps that touch [start, end), oldest first: (the last reading before, the reading that brought the rest). Only as far back as readings are kept."""
    return [(t0, t1) for t0, t1 in store.silences(meter_id, start, end, LONG_S) if _divided(store, meter_id, t0, t1)]


def told(store: st.EnergyStore, meter_id: str, start: int, end: int, tz: Any) -> list[dict[str, str]]:
    """The same as days by the clock of the site, for the series of a meter."""
    return [{"first_day": st.local_date(t0, tz).isoformat(), "last_day": st.local_date(t1 - 1, tz).isoformat()} for t0, t1 in caught_up(store, meter_id, start, end)]
