"""WATER-CLIMB-WARN-2810: a rise below the limit of the meter that a fall beside it makes doubtful. Pure: rows of readings in, times and amounts out.

A jump above the limit waits, is told and can be taken off a bill (services/energy_counter.py, services/bill_readings.py). A rise that the meter could have
measured is counted like any other, and rightly so: a pool is filled. But when the counter also fell within a week, the rise may be false:

- it climbed, and came down again to where it had been, or a little above that; or
- it had fallen, and climbed back to the level it fell from, so what it measured before is counted again.

The fall is told in the bill that has it. The bill that has the climb and not the fall said nothing. A fall inside the bill is told there already, and one that the
counter itself showed to be false (`EnergyStore._undone`) is no fall. Nothing is decided here and no amount changes: whoever issues the bill is told."""
from __future__ import annotations

from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass
from statistics import median

from . import energy_counter as ec
from .meter_pace import TIMES, Row

NEAR_S = ec.REMEMBER_S  # how far from each other the climb and the fall are looked for
HALF = 2  # the climbs explain at least half of the fall, none of them is more than twice as large,
PART = 10  # and each is at least a tenth of it


@dataclass(frozen=True)
class _Step:
    since: int  # the accepted reading before it
    ts: int
    base: int
    top: int
    rose: int  # in `seconds`; of a counter that was back at a level: since that level was read, some of it was counted meanwhile
    seconds: int
    jump: bool  # told as a jump already

    def beyond(self, pace: float) -> int:
        """What it counted beyond `pace`; 0: no more than TIMES as fast."""
        return min(self.top - self.base, round(self.rose - pace * self.seconds)) if self.rose > TIMES * pace * self.seconds else 0


@dataclass(frozen=True)
class _Fall:
    at: int
    level: int
    low: int


def _walk(rows: Iterable[Row], returned: Mapping[int, int]) -> tuple[list[_Step], list[_Fall]]:
    """The rises and the falls of one counter. `returned`: by the reading that was back at a level, when that level was last read."""
    steps: list[_Step] = []
    falls: list[_Fall] = []
    known: dict[int, tuple[int, int]] = {}  # the accepted readings: (what it showed, what was counted until then)
    last: tuple[int, int] | None = None
    held: tuple[int, int] | None = None
    counted = 0
    for ts, value, flags in rows:
        if flags & ec.F_NOISE:
            continue
        if flags & ec.F_GLITCH:
            held = held if held is not None and held[1] == value else (ts, value)
            continue
        if last is not None:
            t0, base, seconds, rose = last[0], last[1], ts - last[0], value - last[1]
            if flags & ec.F_RETURNED:
                level = known.get(returned.get(ts, -1))
                rose = 0 if level is None else value - level[0]
                base, seconds = value if level is None else value - max(0, rose - (counted - level[1])), ts - returned.get(ts, last[0])
            elif flags & (ec.F_RESET | ec.F_REBASE):
                now = held if held is not None else (ts, value)
                if now[1] < last[1]:
                    falls.append(_Fall(now[0], last[1], now[1]))
                base, seconds, rose = min(now[1], value), ts - now[0], max(0, value - now[1])
                counted += now[1] if flags & ec.F_RESET else 0  # what it shows since it began again
            if value >= base and seconds > 0:
                steps.append(_Step(t0, ts, base, value, rose, seconds, bool(flags & ec.F_JUMP_ACCEPTED)))
            counted += max(0, value - base)
        known[ts] = (value, counted)
        last, held = (ts, value), None
    return steps, falls


def climbs(rows: Iterable[Row], undone: Sequence[tuple[int, int]], start: int, end: int) -> list[tuple[int, int]]:
    """[(when, how much of it may be false)] of the climbs in [start, end), oldest first. `rows`: the stored readings from a week before to a week after, the held
    ones too. `undone`: (the last reading of a level, the reading that was back at it) of the false numbers that the counter took into account itself."""
    counters: list[list[Row]] = [[]]
    for row in rows:  # another meter, or a counter whose source says that it began again: nothing before it is its level
        if row[2] & (ec.F_MANUAL | ec.F_LAST_RESET):
            counters.append([])
        counters[-1].append(row)
    out: dict[int, int] = {}
    for one in counters:
        for ts, amount in _of_one(one, undone, start, end):
            out[ts] = max(amount, out.get(ts, 0))
    return sorted(out.items())


def _of_one(rows: list[Row], undone: Sequence[tuple[int, int]], start: int, end: int) -> list[tuple[int, int]]:
    steps, falls = _walk(rows, {back: then for then, back in undone})
    falls = [f for f in falls if not start <= f.at - 1 < end and not any(then < f.at < back for then, back in undone)]
    if not falls:
        return []
    pace = median(s.rose / s.seconds for s in steps) if steps else 0.0
    over = {s: more for s in steps if (more := s.beyond(pace)) > 0}
    out = []
    for f in falls:
        size = f.level - f.low
        near = [s for s, more in over.items() if more * PART >= size and more <= HALF * size]
        if f.at > end:  # the climb was before it
            found = [s for s in near if f.at - NEAR_S <= s.ts < f.at]
            fits = bool(found) and min(s.base for s in found) <= f.low
        else:
            found = [s for s in near if f.at < s.ts <= f.at + NEAR_S]
            fits = any(s.top >= f.level and f.at < s.ts <= f.at + NEAR_S for s in steps)
        if fits and sum(over[s] for s in found) * HALF >= size:
            out += [(s.ts - 1, over[s]) for s in found if not s.jump and s.ts > start and s.since < end]
    return out
