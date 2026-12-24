"""METER-REPLACE-REFUSED-READING-2810: the final reading of a replaced meter that was not counted, electricity and water.

It is above what the meter can measure in the time since its last reading, or that last reading was not clear. Whoever replaced the meter was told so
and confirmed it; the bill of that time says how much was left out, and does not wait for another approval. The amount is the typed reading less the
last one: beside the electricity reading it is written, and for water it is in the readings of the meter, so these two are kept (`keeps`)."""
from __future__ import annotations

import datetime as dt
import sqlite3
from collections.abc import Iterable
from dataclasses import dataclass

ELECTRICITY, WATER = "energy_meter_manual_readings", "water_meter_manual_readings"
COUNTED, KEPT, ABOVE_LIMIT = "replacement_final", "replacement_kept", "replacement_above_limit"  # their `effect_reason`; 2.80 wrote KEPT for all that was not counted
REASONS = (COUNTED, KEPT, ABOVE_LIMIT)
KINDS = {True: "final_above_limit", False: "final_unclear"}  # what the issue dialog calls them


@dataclass(frozen=True)
class NotCounted:
    at: dt.datetime
    wh: int | None  # millilitres of a water meter; None: more than nothing, and nobody knows how much
    above_limit: bool

    @property
    def kind(self) -> str:
        return KINDS[self.above_limit]


def reason(effect: str, why: str) -> str:
    """The `effect_reason` of a final reading, by the plan of the store (energy_store.FinalPlan)."""
    return COUNTED if effect == "allocation" else ABOVE_LIMIT if why == "implausible" else KEPT


def _iso(at: dt.datetime) -> str:
    return at.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def when(row: sqlite3.Row) -> dt.datetime:
    return dt.datetime.fromisoformat(str(row["read_at"]).replace("Z", "+00:00"))


def rows(conn: sqlite3.Connection, table: str, meter_id: str, start: dt.datetime, end: dt.datetime) -> list[sqlite3.Row]:
    """Inside (start, end], as a bill counts: what a bill ended with is not in the one after it. Without those that were taken back."""
    return conn.execute(f"SELECT * FROM {table} WHERE meter_id = ? AND voided_at IS NULL AND read_at > ? AND read_at <= ? AND effect_reason IN (?, ?) ORDER BY read_at",
                        (meter_id, _iso(start), _iso(end), KEPT, ABOVE_LIMIT)).fetchall()


def is_at(conn: sqlite3.Connection, table: str, meter_id: str, ts: int) -> bool:
    """Is the reading of this second one of them?"""
    at = dt.datetime.fromtimestamp(ts, dt.timezone.utc)
    return bool(rows(conn, table, meter_id, at - dt.timedelta(seconds=1), at))


def left_out(found: Iterable[NotCounted]) -> list[NotCounted]:
    """Those with an amount that is missing. A reading that was not higher than the last one leaves nothing out."""
    return [f for f in found if (f.above_limit if f.wh is None else f.wh > 0)]


def keeps(conn: sqlite3.Connection) -> list[tuple[str, int]]:
    """(meter id, ts) of those of the water meters, for `EnergyStore.prune(keep_readings=...)`."""
    return [(str(r["meter_id"]), int(when(r).timestamp())) for r in
            conn.execute(f"SELECT meter_id, read_at FROM {WATER} WHERE voided_at IS NULL AND effect_reason IN (?, ?)", (KEPT, ABOVE_LIMIT)).fetchall()]
