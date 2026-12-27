"""OPENING-READING-CORRECTED-2830: the opening reading of a meter once a bill of its first days was issued (the owner, 2026-12-26: yes, by a corrected bill).

An issued bill keeps its days: no reading changes what was used in them. A bill that is being corrected (the draft that will take its place is open) does not,
because its sum is made again and the bill itself stays as it was sealed until the draft is issued. So an opening reading counts when every issued bill that has
the meter in the time it adds to is being corrected: a main meter less a sub meter is in the bill of one customer, and the sub meter in the bill of another.
A bill of other days does not stand in the way: what an opening reading adds is before the first number the meter reported.

An opening reading that was typed wrong is replaced from the corrected bill (`correct`): the one before it is marked as undone, and both happen at once."""
from __future__ import annotations

import sqlite3
from collections.abc import Callable, Sequence
from dataclasses import dataclass
from typing import Any

from .energy_store import EnergyStore, ManualPlan
from .timeutil import epoch_or_none, parse_utc

HEAD = "head_gap"


@dataclass(frozen=True)
class Medium:
    bills: str
    readings: str
    value: str  # the column that has the reading on the counter's own scale


ELECTRICITY = Medium("energy_bills", "energy_meter_manual_readings", "counter_wh")
WATER = Medium("water_bills", "water_meter_manual_readings", "value_ml")


@dataclass(frozen=True)
class Issued:
    id: str
    number: str | None
    corrected: bool  # its correction is open


def issued_over(conn: sqlite3.Connection, medium: Medium, meter_id: str, start: int, end: int) -> list[Issued]:
    """The issued, sent and paid bills with this meter whose time meets [start, end). A bill that took over what was left of the one before it begins there."""
    t = medium.bills
    rows = conn.execute(
        f"""SELECT b.id, b.number, json_extract(b.snapshot_json, '$.period.start_utc') AS start, json_extract(b.snapshot_json, '$.period.end_utc') AS "end",
                   MIN(json_extract(j.value, '$.start.at')) AS since, EXISTS (SELECT 1 FROM {t} d WHERE d.replaces_bill_id = b.id AND d.state = 'draft') AS corrected
            FROM {t} b, json_each(b.snapshot_json, '$.meters') j
            WHERE b.state IN ('issued', 'sent', 'paid') AND json_extract(j.value, '$.meter_id') = ? GROUP BY b.id ORDER BY b.issued_at""", (meter_id,)).fetchall()
    out = []
    for r in rows:
        begins = [x for x in (epoch_or_none(r["start"]), epoch_or_none(r["since"])) if x is not None]
        ends = epoch_or_none(r["end"])
        if begins and ends is not None and min(begins) < end and ends > start:
            out.append(Issued(r["id"], r["number"], bool(r["corrected"])))
    return out


def at_of(reading: Any) -> int:
    return int(parse_utc(reading["read_at"]).timestamp())


def _there(conn: sqlite3.Connection, medium: Medium, meter_id: str, epoch_id: str, at: str) -> list[sqlite3.Row]:
    """What a new opening reading takes the place of: the one that counts, and one of the same moment that was only recorded."""
    return conn.execute(f"SELECT * FROM {medium.readings} WHERE meter_id = ? AND epoch_id = ? AND voided_at IS NULL AND ((effect = 'allocation' AND effect_reason = ?) "
                        "OR (effect = 'record' AND read_at = ?)) ORDER BY read_at", (meter_id, epoch_id, HEAD, at)).fetchall()


@dataclass(frozen=True)
class Look:
    """What a typed reading does. `old`: what it takes the place of when it counts. `stop`: typed in a corrected bill, the other issued bill that
    keeps it from counting."""
    plan: ManualPlan
    write: Callable[[], ManualPlan]
    back: Callable[[], object]  # undo of `write`, when the reading could not be kept in the main database
    old: Sequence[sqlite3.Row] = ()
    stop: Issued | None = None

    def other(self, named: bool) -> dict[str, str | None] | None:
        """The other bill that has to be corrected too, for whoever reads the answer; its number only for whoever may see the bills (`named`)."""
        return None if self.stop is None else {"number": self.stop.number if named else None}

    @property
    def gone(self) -> list[str]:
        """The readings that are marked as undone when this one is saved."""
        return [r["id"] for r in self.old] if self.plan.effect == "allocation" else []


def mark_gone(conn: sqlite3.Connection, medium: Medium, seen: Look, now: str, actor: str | None) -> None:
    for rid in seen.gone:
        conn.execute(f"UPDATE {medium.readings} SET voided_at = ?, voided_by = ?, void_reason = 'replaced' WHERE id = ?", (now, actor, rid))


def look(conn: sqlite3.Connection, medium: Medium, store: EnergyStore, meter_id: str, epoch_id: str, *, at: str, ts: int, raw_wh: int, billed_until: int | None,
         correct: bool, max_kw: float, epoch_lo: int, epoch_hi: int | None, **more: Any) -> Look:
    """`more`: tz and, for a counter life that is over, `tail`. `correct`: it is typed in the draft of a corrected bill."""
    life: dict[str, Any] = {"epoch_lo": epoch_lo, "epoch_hi": epoch_hi, **more}
    new: dict[str, Any] = {"ts": ts, "raw_wh": raw_wh, "max_kw": max_kw, **life}
    old = _there(conn, medium, meter_id, epoch_id, at) if correct and any(b.corrected for b in issued_over(conn, medium, meter_id, ts, ts + 1)) else []
    counted = next((r for r in old if r["effect_reason"] == HEAD), None)

    def undo() -> object:
        return store.undo_manual_reading(meter_id, ts=ts, raw_wh=raw_wh, **life)

    def ordinary(until: int | None, dry_run: bool) -> ManualPlan:
        return store.manual_reading(meter_id, billed_until=until, dry_run=dry_run, **new)

    if counted is None:
        plan = ordinary(None, True)
    else:
        was = (at_of(counted), int(counted[medium.value]))
        plan = store.replace_opening(meter_id, was, dry_run=True, **new)
    if plan.reason != HEAD or plan.next is None:
        if counted is not None:
            return Look(plan, lambda: plan, lambda: None, old)
        return Look(ordinary(billed_until, True), lambda: ordinary(billed_until, False), undo, old)
    start = ts if counted is None else min(ts, was[0])
    stop = next((b for b in issued_over(conn, medium, meter_id, start, plan.next[0]) if not b.corrected), None)
    if stop is not None:
        billed = ManualPlan("record", "billed", None, plan.next)
        return Look(billed, lambda: billed, lambda: None, old, stop if correct else None)
    if counted is None:
        return Look(plan, lambda: ordinary(None, False), undo, old)
    return Look(plan, lambda: store.replace_opening(meter_id, was, **new), lambda: store.replace_opening(meter_id, (ts, raw_wh), **{**new, "ts": was[0], "raw_wh": was[1]}), old)
