"""METER-GAP-CAUGHT-UP-2820: a meter that was not read for a day or more, and then brought everything it had measured.

Nothing is missing then, because the counter of the meter went on: the sum of the month is whole. Only the days are not what each of them used, and this
module says which days those are. There are two ways, and no number is changed in either:

- `split`: nothing was reported. The store divided what the counter added evenly over the time of the silence (`energy_store._add_span`).
- `added`: the sensor went on showing its last number, so these days have a zero that was "measured", and the quarter hour in which the number moved again
  has it all. It cannot be told from an empty building until then, so it is told only when that quarter is far above whatever the meter ordinarily uses in
  one, and is not when it is divided over the whole time.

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


def _ordinary(rows: Sequence[Row], before: int) -> int | None:
    """The third highest of the highest quarter hours of the days before (as `meter_pace`): one wrong day, or two, cannot raise it. None: fewer days are known."""
    top: dict[int, int] = {}
    lo, hi = (bisect_left(rows, x, key=lambda r: r[0]) for x in (before - BEFORE_S, before))
    for at, much, _covered, _quality in rows[lo:hi]:
        top[at // DAY] = max(top.get(at // DAY, 0), much)
    ranked = sorted((x for x in top.values() if x > 0), reverse=True)
    return ranked[DAYS - 1] if len(ranked) >= DAYS else None


def _added(rows: Sequence[Row], start: int, end: int) -> list[Gap]:
    out: list[Gap] = []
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
        n = 0 if since is None else (at - since) // st.BUCKET_S
        if since is None or n < LONG or at < start or since >= end:
            continue
        step = [r for r in rows[i:i + STEP] if r[0] < at + STEP * st.BUCKET_S]
        rose, ordinary = sum(r[1] for r in step), _ordinary(rows, since)
        # beside the step itself, its three quarter hours can have two ordinary ones
        if ordinary is not None and (TIMES + STEP - 1) * ordinary < rose <= ec.CAP_FACTOR * ordinary * (n + STEP):
            out.append(Gap(since, step[-1][0] + st.BUCKET_S, at))
    return out


def _rows(store: st.EnergyStore, meter_id: str, start: int, end: int) -> list[Row]:
    return store.intervals(meter_id, start - start % DAY - BEFORE_S - 31 * DAY, end + DAY)


def completions(store: st.EnergyStore, meter_id: str, start: int, end: int) -> list[Gap]:
    """METER-CATCH-UP-HOLD-2820: the gaps of `caught_up` whose use came in one step. One rule for the chart of the meter and for its bill."""
    return _added(_rows(store, meter_id, start, end), start, end)


def caught_up(store: st.EnergyStore, meter_id: str, start: int, end: int) -> list[Gap]:
    """The gaps that touch [start, end), oldest first. `split` is found as far back as readings are kept, `added` as far as quarter hours are."""
    rows = _rows(store, meter_id, start, end)
    near = [r for r in rows if r[0] >= start - DAY]
    return sorted([*_split(store, meter_id, near, start, end), *_added(rows, start, end)], key=lambda g: g.start)


def told(gaps: Sequence[Gap], tz: Any) -> list[dict[str, Any]]:
    """As the series of a meter says it, in days by the clock of the site."""
    day = lambda ts: st.local_date(ts, tz).isoformat()  # noqa: E731
    return [{"first_day": day(g.start), "last_day": day((g.end if g.added_at is None else g.added_at) - 1), "added_day": None if g.added_at is None else day(g.added_at)} for g in gaps]


def mark(gaps: Sequence[Gap], a: int, b: int) -> dict[str, str]:
    """What a day [a, b) says beside its number: that it is a share of a gap, or that it has the whole of one."""
    if any(g.added_at is not None and a <= g.added_at < b for g in gaps):
        return {"gap": "added"}
    return {"gap": "split"} if any(g.added_at is None and min(g.end, b) - max(g.start, a) >= A_PART * (b - a) for g in gaps) else {}
