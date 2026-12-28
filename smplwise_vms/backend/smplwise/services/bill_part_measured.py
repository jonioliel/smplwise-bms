"""WATER-PART-MEASURED-HOLD-2830: the meters of a bill that were measured for only a part of its period.

A meter that was first read a day or more after the period began (it was added to the system in the middle, and nobody typed what it showed on the first day), or
that stopped before the period ended. Stopped is by its own pace, and not by a number of days: a meter that is read once a day is silent for most of the last day,
and did not stop. Days without readings between two readings are no such part: what was used in them is in the bill. The owner, 2026-12-25: a water bill like this is
not issued automatically, unless the settings say so; the electricity bill is the same (ELEC-PART-MEASURED-HOLD-2830, the owner, 2026-12-26)."""
from __future__ import annotations

import datetime as dt
from collections.abc import Mapping
from typing import Any

from . import energy_periods as per

BEGINS = "opening_first_reading"  # the code of energy_billing.first_reading_note
TIMES = 1.5  # one reading that comes late is no meter that stopped
DAY_S = 86400  # of a meter with too few readings to know its pace


def stopped(usual_s: int | None, silent_s: float) -> bool:
    """Whether a meter that was silent for `silent_s` at the end of the period stopped. `usual_s`: how long it is quiet on an ordinary day (EnergyStore.usual_silence)."""
    return silent_s > (DAY_S if usual_s is None else TIMES * usual_s)


def left_off(provider: Any, meter_id: str, known_to: dt.datetime | None, end: dt.datetime) -> bool:
    """Whether a meter that is known to `known_to` stopped before `end`, or never reported at all. ELEC-PART-MEASURED-HOLD-2830."""
    usual = getattr(provider, "usual_silence", None)
    return known_to is None or stopped(usual(meter_id, known_to) if usual is not None else None, (end - known_to).total_seconds())


def meters(snapshot: Mapping[str, Any]) -> list[str]:
    period = snapshot["period"]
    zone = per.zone(period["timezone"])
    late = {n["meter_id"] for n in snapshot.get("notes") or [] if isinstance(n, dict) and n.get("code") == BEGINS
            and dt.datetime.fromisoformat(n["at"].replace("Z", "+00:00")).astimezone(zone).date().isoformat() > period["from"]}
    return [m["meter_id"] for m in snapshot.get("meters") or [] if m["meter_id"] in late or m.get("stopped")]
