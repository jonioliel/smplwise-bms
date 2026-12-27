"""METER-GAP-CAUGHT-UP-2820: a meter that was not read for a day or more, and then brought everything it had measured.

Nothing is missing then, because the counter of the meter went on: the sum of the month is whole. Only the days are not what each of them used, and this
module says which days those are. There are two ways, and no number is changed in either:

- `split`: nothing was reported. The store divided what the counter added evenly over the time of the silence (`energy_store._add_span`).
- `added`: the sensor went on showing its last number, so these days have a zero that was "measured", and the quarter hour in which the number moved again
  has it all. It cannot be told from an empty building until then, so it is told only when that quarter is far above whatever the meter ordinarily uses in
  one, and the whole is what it ordinarily uses in so many days. In doubt it is not told: the amount is then a jump that nothing explains.

What is not here is not whole either way: a meter that is still silent, or one that came back with a number that says nothing about the time in between
(another meter, a lower number). Its days are not covered, and each of them says so itself. Electricity and water, one store each."""
from __future__ import annotations

from bisect import bisect_left
from collections.abc import Sequence
from dataclasses import dataclass
from typing import Any

from . import energy_counter as ec
from . import energy_store as st
from .energy_consumption import LONG_GAP
from .meter_pace import DAYS, TIMES

DAY = 86400
LONG_S = int(LONG_GAP.total_seconds())  # the bill tells of a gap from the same length
LONG = LONG_S // st.BUCKET_S
BEFORE_S = 14 * DAY  # how long before the range its ordinary quarter hour is looked for
LONGEST_S = 31 * DAY  # how far from the range a stop that touches it may begin, or end
SPLIT_IN_A_DAY = 40  # quarter hours of one day (UTC). A gap of 24 hours has at least 47 of them in one of the two days it touches
STEP = 3  # quarter hours: a step of the counter that is held until the next reading touches at most so many
A_PART = 0.1  # a day of which less than this lies in the gap is a day like any other

Row = tuple[int, int, int, int]  # (quarter hour, how much, seconds covered, quality) of the store


@dataclass(frozen=True)
class Gap:
    start: int
    end: int
    added_at: int | None = None  # the quarter hour that has it all; None: divided evenly over the gap


def _split(store: st.EnergyStore, meter_id: str, rows: Sequence[Row], start: int, end: int) -> list[Gap]:
    """The readings are looked at only around days that are split for hours: a meter that reports every minute has a hundred thousand of them."""
    many: dict[int, int] = {}
    for at, _much, _covered, quality in rows:
        if quality != ec.Q_MEASURED:
            many[at // DAY] = many.get(at // DAY, 0) + 1
    pairs: set[tuple[int, int]] = set()
    for day in (d for d, n in many.items() if n >= SPLIT_IN_A_DAY):
        a = min(max(start, day * DAY), end - 1)  # a range can begin or end inside a gap that has most of itself in the day beside it
        pairs.update(store.silences(meter_id, a, max(a + 1, min(end, (day + 1) * DAY)), LONG_S))
    out = []
    for t0, t1 in sorted(pairs):
        a, b = -(-t0 // st.BUCKET_S) * st.BUCKET_S, t1 // st.BUCKET_S * st.BUCKET_S
        counted = store.intervals(meter_id, a, b)
        if t1 > start and t0 < end and sum(r[2] for r in counted) >= b - a and any(r[1] > 0 for r in counted):
            out.append(Gap(t0, t1))
    return out


@dataclass(frozen=True)
class Stop:
    """A day or more in which the number of a meter was read and did not move, and the step with which it moved again."""
    start: int
    moved: int  # the quarter hour in which it moved
    end: int  # of the step
    rose: int
    quarter: int | None  # the ordinary quarter hour of the meter, and its ordinary day; None: fewer than DAYS days are known
    day: int | None

    @property
    def usual(self) -> int | None:
        """The most that the meter ordinarily uses in so much time. Its ordinary day times the days and not its peak: a boiler works an hour a day."""
        return None if self.day is None else self.day * (self.moved + st.BUCKET_S - self.start) // DAY

    @property
    def fits(self) -> bool:
        return self.usual is not None and self.rose <= ec.CAP_FACTOR * self.usual

    @property
    def explains(self) -> bool:
        """Whether the step is the use of that time, and not of a place that was empty and is used again: far above its quarter hours, one step beside two ordinary ones."""
        return self.fits and self.quarter is not None and self.rose > (TIMES + STEP - 1) * self.quarter


def _ordinary(rows: Sequence[Row], before: int) -> tuple[int | None, int | None]:
    """(the highest quarter hour, the use) of an ordinary day before: the third highest of each (as `meter_pace`), so one wrong day, or two, cannot raise it."""
    top: dict[int, int] = {}
    used: dict[int, int] = {}
    lo, hi = (bisect_left(rows, x, key=lambda r: r[0]) for x in (before - BEFORE_S, before))
    for at, much, _covered, _quality in rows[lo:hi]:
        top[at // DAY] = max(top.get(at // DAY, 0), much)
        used[at // DAY] = used.get(at // DAY, 0) + much
    third = lambda xs: sorted(xs, reverse=True)[DAYS - 1] if len(xs) >= DAYS else None  # noqa: E731
    return third([x for x in top.values() if x > 0]), third(list(used.values()))


def _stops(rows: Sequence[Row], start: int, end: int) -> list[Stop]:
    out: list[Stop] = []
    still: int | None = None  # the first of the quarter hours that measured nothing
    prev = None
    for i, (at, much, covered, _quality) in enumerate(rows):
        if covered <= 0 or (prev is not None and at != prev + st.BUCKET_S):
            still = None
        prev = at
        if much == 0 and covered > 0:
            still = at if still is None else still
            continue
        since, still = still, None
        if since is None or (at - since) // st.BUCKET_S < LONG or at < start or since >= end:
            continue
        step = [r for r in rows[i:i + STEP] if r[0] < at + STEP * st.BUCKET_S]
        out.append(Stop(since, at, step[-1][0] + st.BUCKET_S, sum(r[1] for r in step), *_ordinary(rows, since)))
    return out


def _rows(store: st.EnergyStore, meter_id: str, start: int, end: int) -> list[Row]:
    rows = store.intervals(meter_id, start - start % DAY - BEFORE_S - LONGEST_S, end + DAY)
    if rows and not rows[-1][1]:  # it stands still at the end of them: until it moves
        rows += store.intervals(meter_id, end + DAY, end + LONGEST_S)
    return rows


def stops(store: st.EnergyStore, meter_id: str, start: int, end: int) -> list[Stop]:
    """Those that touch [start, end) and have ended, oldest first."""
    return _stops(_rows(store, meter_id, start, end), start, end)


def caught_up(store: st.EnergyStore, meter_id: str, start: int, end: int) -> list[Gap]:
    """The gaps that touch [start, end), oldest first. `split` is found as far back as readings are kept, `added` as far as quarter hours are."""
    rows = _rows(store, meter_id, start, end)
    near = [r for r in rows if r[0] >= start - DAY]
    return sorted([*_split(store, meter_id, near, start, end), *(Gap(x.start, x.end, x.moved) for x in _stops(rows, start, end) if x.explains)], key=lambda g: g.start)


def without_the_step(store: st.EnergyStore, meter_id: str, start: int, used: dict[int, int], until: int) -> dict[int, int]:
    """These quarter hours of [start, until) without the one step, from a reading to the next, with which a number that stood still brought the use of those days.
    What runs beside it, or after it, stays: a pipe that bursts in an empty place moves the number with every reading."""
    out = dict(used)
    for g in caught_up(store, meter_id, start - STEP * st.BUCKET_S, until):
        if g.added_at is None:
            continue
        seen = store.accepted_window(meter_id, g.added_at, g.end)
        t0, t1, much = next(((a[0], b[0], b[1] - a[1]) for a, b in zip(seen, seen[1:]) if b[0] > g.added_at and b[1] > a[1]), (0, 0, 0))
        for at in range(t0 // st.BUCKET_S * st.BUCKET_S, t1, st.BUCKET_S):
            if at in out:
                out[at] -= much * (min(t1, at + st.BUCKET_S) - max(t0, at)) // (t1 - t0)
    return out


def told(gaps: Sequence[Gap], tz: Any) -> list[dict[str, Any]]:
    """As the series of a meter says it, in days by the clock of the site."""
    day = lambda ts: st.local_date(ts, tz).isoformat()  # noqa: E731
    return [{"first_day": day(g.start), "last_day": day((g.end if g.added_at is None else g.added_at) - 1), "added_day": None if g.added_at is None else day(g.added_at)} for g in gaps]


def mark(gaps: Sequence[Gap], a: int, b: int) -> dict[str, str]:
    """What a day [a, b) says beside its number: that it is a share of a gap, or that it has the whole of one."""
    if any(g.added_at is not None and a <= g.added_at < b for g in gaps):
        return {"gap": "added"}
    return {"gap": "split"} if any(g.added_at is None and min(g.end, b) - max(g.start, a) >= A_PART * (b - a) for g in gaps) else {}
