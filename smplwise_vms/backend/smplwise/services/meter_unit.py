"""METER-UNIT-FLIP-2810: a reading that comes in another unit than the one the meter was registered with (electricity and water).

It never stops the meter. The unit is written beside the number, so the number is converted, and it is used only when it goes on from the last accepted
reading. Otherwise it is refused: nothing is counted, and the next reading that can be used closes the gap with the exact difference, because the meter
is a cumulative counter. A meter whose readings are refused for as long as it may be silent is not reporting, and its alert names the unit.

- A unit that is no unit of this medium (W, mWh, L/min): refused by the sampler, there is nothing to convert.
- Only the word is wrong (kWh numbers with "MWh" beside them): the number itself goes on from the last reading in the meter's own unit, and the
  converted one is greater. Refused.
- Fewer digits (150.29 MWh is anything around it, by 10 kWh): only what is certain is counted, the number less one step of its last digit. The
  rest comes with the next reading that is higher or more exact. A step above the noise of the medium says nothing until it passes the last
  reading: the time since then stays one span, so every day gets its part.
- The first reading of a counter life is not taken from another unit: there is nothing to hold it against."""
from __future__ import annotations

import math
from collections.abc import Mapping
from dataclasses import dataclass
from decimal import Decimal
from typing import Any

from . import energy_counter as ec

TWICE = 2  # a number above the limit of the meter is judged by the rules of the counter up to this many times it: a wrong unit is at least 3.7 times off


@dataclass(frozen=True)
class Reading:
    """In the base unit of the medium: what the number says in the unit beside it and one step of its last digit, and the same two if it were in the
    unit the meter was registered with."""

    value: Decimal
    step: Decimal
    own_value: Decimal
    own_step: Decimal


def reading(state: Any, factor: Decimal, own: Decimal) -> Reading | None:
    """`factor`, `own`: base units for one of the unit that came, and of the meter's own. None: no usable number."""
    try:
        v = Decimal(str(state if state is not None else "").strip())
        if not v.is_finite() or v < 0:
            return None
        step = Decimal(1).scaleb(int(v.as_tuple().exponent))
        return Reading(v * factor, step * factor, v * own, step * own)
    except ArithmeticError:  # not a number, or one no counter has
        return None


def settled(cur: Mapping[str, Any], ts: int, r: Reading, limit: float, profile: ec.CounterProfile = ec.ENERGY) -> int | None:
    """The number the counter takes for this reading, or None when it is refused. `cur`: the state of the counter (its `cursor` row)."""
    t0, p = cur["last_ts"], cur["last_value_wh"]
    if t0 is None or p is None or ts <= t0:
        return None
    cap = ec.cap_wh(limit, t0, ts, profile)
    if r.value > r.own_value and p - r.own_step <= r.own_value <= p + cap:
        return None  # only the word is wrong
    fine = r.step <= profile.noise_abs
    low = math.floor(r.value) if r.step <= 1 else max(0, math.floor(r.value - r.step))  # never above what the meter counted
    for known in (cur["held_value_wh"], p):
        if known is not None and low <= known <= r.value + max(r.step, 1):
            return int(known) if fine else None
    if low < p:
        return None
    return low if low - p <= cap or (fine and low <= TWICE * p) else None
