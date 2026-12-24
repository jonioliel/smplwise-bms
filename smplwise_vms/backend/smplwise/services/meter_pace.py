"""BILL-JUMP-HOLD-2800: how fast a meter ordinarily rises, and how much of a jump is beyond that. Pure: rows of readings in, numbers out.

The limit of a meter cannot answer this: on a meter whose limit was set too low nearly every reading is a jump, and all of them are real. So a
jump is compared with the meter itself. Its ordinary pace is the third highest of the fastest rise of each day, that is a pace it reached on
three different days: one wrong day, or two, cannot raise it, and a load that comes back every week is in it. The days before the period count
too, so a hall that is used twice a month is known from the second month on.

A step is measured between every two readings it is made of, the ones that waited included. Its average would hide a jump that waited for hours.
A step that is longer than a day (the meter was silent) is compared with the third highest day instead."""
from __future__ import annotations

from collections.abc import Callable, Iterable, Iterator
from dataclasses import dataclass

from . import energy_counter as ec

TIMES = 3  # a rise above this many times the ordinary one is unusual
DAYS = 3  # the ordinary pace was reached on this many days; with fewer days to compare with, every jump is unusual
ALWAYS = 50  # a pace above this many times the limit is asked about also when the meter reaches it every day
DAY = 86400
BEFORE_S = 60 * DAY  # how long before the period the meter is looked at

Row = tuple[int, int, int]  # (ts, value, flags) of a stored reading
Leg = tuple[int, int]  # (seconds, how much it rose)
Part = tuple[int, int, int]  # (from, to, how much was counted between them): the counter spreads each part evenly


@dataclass(frozen=True)
class Rise:
    """How a jump rose."""
    fastest: float  # a second, between two readings of the step
    beyond: int  # what rose faster than the ordinary pace allows; 0: an ordinary load of this meter
    ordinary: float | None = None  # the ordinary pace, a second; None: fewer than DAYS days are known
    parts: tuple[Part, ...] = ()  # where `beyond` was counted

    def over(self, limit: float) -> int | None:
        """The ordinary pace, an hour, when this jump is ordinary for the meter and still far above its limit (a second): the limit is too low, or
        the meter has sent a wrong scale for days. Nobody can tell which from the readings, so a person is asked."""
        return int(self.ordinary * 3600) if self.ordinary is not None and not self.beyond and self.fastest > ALWAYS * limit else None


def _steps(rows: Iterable[Row]) -> Iterator[tuple[list[int | None], list[tuple[int, int]], int, bool]]:
    """(the readings that waited or else the end, the readings of the step, how many of them belong to the jump, is it one). A reading that
    waited and was dropped is not a pace of the meter."""
    last: tuple[int, int] | None = None
    waited: list[tuple[int, int]] = []
    for ts, value, flags in rows:
        if flags & ec.F_NOISE:
            continue
        if flags & ec.F_GLITCH:
            waited.append((ts, value))
            continue
        if last is not None and not flags & (ec.F_RESET | ec.F_RETURNED) and ts > last[0]:  # back at a level from before a false one: no rise
            jump = bool(flags & (ec.F_JUMP_ACCEPTED | ec.F_REBASE))
            path = [last, *(waited if jump else ()), (ts, value)]
            yield ([x[0] for x in waited] if jump and waited else [ts]), path, len(path) - bool(jump and waited), jump
        last, waited = (ts, value), []
    if last is not None and waited:
        path = [last, *waited]
        yield [None], path, len(path), True


def _third(by_day: dict[int, float]) -> float | None:
    ranked = sorted(by_day.values(), reverse=True)
    return ranked[DAYS - 1] if len(ranked) >= DAYS else None


def rises(rows: Iterable[Row], day_of: Callable[[int], int]) -> dict[int | None, Rise]:
    """The jumps among the stored readings of a meter (oldest first, held ones included), each by every reading of it that waited, or by the one that
    counted it when none did; None: by the one that still waits. A replaced meter is another meter: its pace says nothing about the new one."""
    meters: list[list[Row]] = [[]]
    for row in rows:
        if row[2] & ec.F_MANUAL:  # typed when the meter was replaced
            meters.append([])
        else:
            meters[-1].append(row)
    return {ts: rise for meter in meters for ts, rise in _of_one(meter, day_of).items()}


def _of_one(rows: list[Row], day_of: Callable[[int], int]) -> dict[int | None, Rise]:
    peak: dict[int, float] = {}
    used: dict[int, float] = {}
    jumps: list[tuple[list[int | None], list[Leg], int, list[tuple[int, int]]]] = []
    for at, path, own, jump in _steps(rows):
        legs = [(b[0] - a[0], b[1] - a[1]) for a, b in zip(path, path[1:]) if b[0] > a[0]]
        if not legs:
            continue
        if at[-1] is not None:
            day = day_of(at[-1])
            peak[day] = max(peak.get(day, 0.0), max(up / s for s, up in legs))
            if path[-1][0] - path[0][0] < DAY:
                used[day] = used.get(day, 0.0) + max(0, path[-1][1] - path[0][1])
        if jump:
            held = next(ts for ts, value in path[1:] if value == path[own - 1][1])  # the counter counts a jump up to the first time its value was seen
            jumps.append((at, legs, path[own - 1][1] - path[0][1], [(path[0][0], held), (held, path[-1][0])]))
    ordinary, daily = _third(peak), _third(used)
    out: dict[int | None, Rise] = {}
    for at, legs, whole, spans in jumps:
        parts = tuple((a, b, up) for (a, b), up in zip(spans, _beyond(legs, whole, ordinary, daily)) if up)
        rise = Rise(max(up / s for s, up in legs), sum(up for _a, _b, up in parts), ordinary, parts)
        out.update((ts, rise) for ts in at)
    return out


def _beyond(legs: list[Leg], whole: int, ordinary: float | None, daily: float | None) -> tuple[int, int]:
    """(of the jump itself, of the step from its reading to the one that confirmed it)"""
    if ordinary is None:
        return max(0, whole), 0
    seconds, rose = sum(s for s, _up in legs), sum(up for _s, up in legs)
    if seconds >= DAY and rose > TIMES * (daily or 0) * seconds / DAY:
        return whole, rose - whole
    fast = [up if up > TIMES * ordinary * s else 0 for s, up in legs]
    last = fast[-1] if whole != rose else 0
    return max(0, min(sum(fast) - last, whole)), last  # a value that waited and came down again was not counted
