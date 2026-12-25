"""WATER-PART-MEASURED-HOLD-2830: the meters of a bill that were measured for only a part of its period.

A meter that was first read a day or more after the period began (it was added to the system in the middle, and nobody typed what it showed on the first day), or
that was last read a day or more before it ended. The notes of the bill say both, and this reads them. Days without readings between two readings are no such
part: what was used in them is in the bill. The owner, 2026-12-25: a water bill like this is not issued automatically, unless the settings say so."""
from __future__ import annotations

import datetime as dt
from collections.abc import Mapping
from typing import Any

from . import energy_periods as per

BEGINS, ENDS = "opening_first_reading", "meter_not_reporting"  # the codes of energy_billing.first_reading_note and not_reporting_note


def meters(snapshot: Mapping[str, Any]) -> list[str]:
    period = snapshot["period"]
    zone = per.zone(period["timezone"])

    def day(at: str) -> str:
        return dt.datetime.fromisoformat(at.replace("Z", "+00:00")).astimezone(zone).date().isoformat()

    return [n["meter_id"] for n in snapshot.get("notes") or [] if isinstance(n, dict) and (
        n.get("code") == BEGINS and day(n["at"]) > period["from"] or n.get("code") == ENDS and (not n.get("at") or day(n["at"]) < period["to"]))]
