"""METERS-RATIO-2790: the transformer ratio of a meter as a line in time.

A meter behind a current transformer counts on the secondary side, and energy_sampler multiplies every reading by the ratio when it takes it.
A ratio that was typed wrong is corrected from a date on without touching what is stored: the counter of a counter life goes on being counted
with the ratio it began with (`Span.counted`: energy_meter_epochs.counted, else its ratio, else energy_meters.ratio) and is brought to the right one
(`Span.ratio`) when it is read - in energy_calibration.segments, the one line every reader of energy goes through. A bill that was issued is a
sealed snapshot, and a correction never starts inside one (services/meter_ratio_fix.py).

A meter that replaces a corrected one is counted on the scale of the one before it (`next_life`), unless that is coarser than the meter itself: both add
their energy to the quarter hour of the replacement, and one number is read in one way. That quarter hour and that day are divided between the two meters by what they held when the new one
began (`Before`): a correction from the first day of a new meter does not touch what the old one counted.

energy_meters.ratio is the ratio of now. Without a correction both are the same and nothing here changes a number."""
from __future__ import annotations

import datetime as dt
import sqlite3
from collections.abc import Collection, Mapping, Sequence
from dataclasses import dataclass, field, replace
from decimal import Decimal
from typing import Any

from ..db import has_table
from .timeutil import parse_utc, site_zone


@dataclass(frozen=True)
class Span:
    """[start, end) on the UTC epoch-second line (end None = open) of one counter life with one ratio."""

    start: int
    end: int | None
    epoch_id: str | None
    ratio: float
    counted: float
    began: float  # the ratio the life began with
    change_id: str | None = None
    before: float | None = None  # with change_id: what it was corrected from
    date: str | None = None


@dataclass(frozen=True)
class Before:
    """What the quarter hour and the local day of a replacement held when the new meter began to count, in stored Wh."""

    quarter_wh: int
    day_wh: int
    estimated: bool = False


def before_of(epoch: Any) -> Before | None:
    """None: not known, for a replacement from before the columns. Nothing counted before it is Before(0, 0)."""
    if epoch["before_quarter_wh"] is None or epoch["before_day_wh"] is None:
        return None
    return Before(int(epoch["before_quarter_wh"]), int(epoch["before_day_wh"]), bool(epoch["before_estimated"]))


@dataclass(frozen=True)
class Line:
    spans: tuple[Span, ...]  # covers all time, in order
    before: Mapping[int, Before] = field(default_factory=dict)  # by the start of the counter life

    @property
    def corrected(self) -> bool:
        return any(s.ratio != s.counted for s in self.spans)

    def at(self, ts: int, *, closing: bool = False) -> Span:
        """The span of an instant. `closing`: of the reading a period ends with - at the instant a correction begins, the ratio until then."""
        i = next((i for i, s in enumerate(self.spans) if s.end is None or ts < s.end), len(self.spans) - 1)
        s = self.spans[i]
        return self.spans[i - 1] if closing and i and ts == s.start and self.spans[i - 1].epoch_id == s.epoch_id else s

    @property
    def counted(self) -> float:
        """What the open counter multiplies the face of the meter by."""
        return float(self.spans[-1].counted)

    def counted_max_kw(self, max_kw: float) -> float:
        """The power limit of the meter on the scale of its open counter."""
        last = self.spans[-1]
        return max_kw if last.ratio == last.counted else max_kw * last.counted / last.ratio

    def between(self, a: int, b: int) -> list[Span]:
        """The corrections that begin in [a, b): the reading of the meter does not go on from the one before them."""
        return [s for i, s in enumerate(self.spans) if i and s.change_id and a <= s.start < b and self.spans[i - 1].epoch_id == s.epoch_id
                and self.spans[i - 1].ratio != s.ratio]


def _ts(text: str | None) -> int | None:
    return int(parse_utc(text).timestamp()) if text else None


def changes(conn: sqlite3.Connection, meter_id: str) -> list[sqlite3.Row]:
    """The corrections in force, by their dates."""
    if not has_table(conn, "energy_meter_ratio_changes"):
        return []
    return conn.execute("SELECT * FROM energy_meter_ratio_changes WHERE meter_id = ? AND voided_at IS NULL ORDER BY effective_from, created_at", (meter_id,)).fetchall()


def cuts(conn: sqlite3.Connection, meter_id: str | None = None) -> set[tuple[str, int]]:
    """METERS-RATIO-REST-2810: (meter, instant) of the corrections that begin inside a day, where the bill of who left ended
    (services/meter_ratio_fix.py). Every other one begins at a midnight."""
    if not has_table(conn, "energy_meter_ratio_changes"):
        return set()
    tz, out = site_zone(conn), set()
    for r in conn.execute("SELECT meter_id, effective_from FROM energy_meter_ratio_changes WHERE voided_at IS NULL AND (? IS NULL OR meter_id = ?)", (meter_id, meter_id)).fetchall():
        at = parse_utc(r["effective_from"])
        if at.astimezone(tz).time() != dt.time():
            out.add((r["meter_id"], int(at.timestamp())))
    return out


def line(conn: sqlite3.Connection, meter_id: str, *, rows: Sequence[Any] | None = None, before: Mapping[int, Before] | None = None) -> Line:
    """The ratios of one meter over all time. `rows`: corrections to use instead of the saved ones, `before`: added to what is saved (a correction
    that is only shown)."""
    rows = changes(conn, meter_id) if rows is None else rows
    meter = conn.execute("SELECT ratio FROM energy_meters WHERE id = ?", (meter_id,)).fetchone()
    now = float(meter["ratio"]) if meter is not None else 1.0
    lives = conn.execute("SELECT * FROM energy_meter_epochs WHERE meter_id = ? ORDER BY started_at, created_at", (meter_id,)).fetchall()
    out: list[Span] = []
    held: dict[int, Before] = {}
    for i, e in enumerate(lives):
        lo = 0 if i == 0 else int(_ts(e["started_at"]) or 0)
        if i and (b := before_of(e)) is not None:
            held[lo] = b
        hi = _ts(lives[i + 1]["started_at"]) if i + 1 < len(lives) else None
        began = float(e["ratio"] or now)
        counted = float(e["counted"] or began)
        cur = Span(lo, hi, e["id"], began, counted, began)
        for c in rows:
            if c["epoch_id"] != e["id"]:
                continue
            at = max(int(_ts(c["effective_from"]) or 0), lo)
            if hi is not None and at >= hi:
                continue
            if at > cur.start:
                out.append(replace(cur, end=at))
            cur = Span(at, hi, e["id"], float(c["ratio"]), counted, began, c["id"], float(c["ratio_before"]), c["effective_date"])
        out.append(cur)
    return Line(tuple(out) or (Span(0, None, None, now, now, now),), held | dict(before or {}))


def corrected(conn: sqlite3.Connection, meter_id: str) -> Line | None:
    """The line of a meter whose ratio was corrected; None for every other meter (one short query)."""
    rows = changes(conn, meter_id)
    if not rows:
        return None
    found = line(conn, meter_id, rows=rows)
    return found if found.corrected else None


def measured_by(conn: sqlite3.Connection, meter_ids: Collection[str] | None = None) -> dict[str, list[tuple[int, int | None, float]]]:
    """METERS-RATIO-REST-2810: {meter: [(start, end, what a stored power or current is multiplied by)]}, for the meters whose ratio was ever corrected and
    the times where it is not 1. A power is stored (services/meter_history) times the ratio the meter had at that moment, as it was known then: a
    correction is saved after the day it begins on, and what was measured in between has the ratio from before it."""
    if not has_table(conn, "energy_meter_ratio_changes"):
        return {}
    saved: dict[str, list[sqlite3.Row]] = {}
    for r in conn.execute("SELECT meter_id, epoch_id, ratio, created_at FROM energy_meter_ratio_changes ORDER BY rowid").fetchall():
        if meter_ids is None or r["meter_id"] in meter_ids:
            saved.setdefault(r["meter_id"], []).append(r)
    out: dict[str, list[tuple[int, int | None, float]]] = {}
    for meter_id, fixes in saved.items():
        right = line(conn, meter_id)
        began = {s.epoch_id: s.began for s in right.spans}
        known: list[tuple[int, float]] = []  # (since when, the ratio the meter had in the system): what was typed, in the order it was
        for i, e in enumerate(conn.execute("SELECT id, created_at FROM energy_meter_epochs WHERE meter_id = ? ORDER BY started_at, created_at", (meter_id,)).fetchall()):
            for at, ratio in ((e["created_at"], began.get(e["id"], 1.0)), *((r["created_at"], float(r["ratio"])) for r in fixes if r["epoch_id"] == e["id"])):
                known.append((max(int(_ts(at) or 0), known[-1][0]) if known else 0, ratio))
        if not known:
            continue
        cuts = sorted({at for at, _ratio in known} | {s.start for s in right.spans})
        pieces: list[tuple[int, int | None, float]] = []
        for a, b in zip(cuts, [*cuts[1:], None]):
            by = right.at(a).ratio / next(ratio for at, ratio in reversed(known) if at <= a)
            if by == 1:
                continue
            if pieces and pieces[-1][1:] == (a, by):
                pieces[-1] = (pieces[-1][0], b, by)
            else:
                pieces.append((a, b, by))
        if pieces:
            out[meter_id] = pieces
    return out


def next_life(conn: sqlite3.Connection, meter_id: str, ratio: float) -> tuple[float | None, float | None]:
    """(the ratio, what it is counted with) of the counter life that begins now with `ratio`, for a meter whose ratio was corrected; (None, None)
    for every other meter: it is counted with its ratio."""
    last = line(conn, meter_id).spans[-1]
    if last.ratio == last.counted:
        return None, None
    counted = float(Decimal(str(ratio)) * Decimal(str(last.counted)) / Decimal(str(last.ratio)))
    # whole Wh are stored: never in larger steps than a Wh on the face of the meter (it has a scale of its own then, and `Before` divides the day)
    return float(ratio), counted if counted >= min(1.0, ratio) else float(ratio)


def text(ratio: float) -> str:
    """80.0 -> "80", 1.5 -> "1.5"."""
    return format(Decimal(str(ratio)).normalize(), "f")


def face_wh(primary_wh: int | Decimal, ratio: float) -> Decimal:
    """The number on the face of the meter that stands for this energy (the opposite of energy_calibration.primary_wh)."""
    return Decimal(primary_wh) / Decimal(str(ratio))
