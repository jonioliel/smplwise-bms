"""METER-CLOCK-JUMP-2810: the clock of the server ran ahead for a while and was set right.

Every reading is kept at the time the clock showed. A clock that was ahead put readings at times that had not come yet, and until 2.80 the counter then
waited for the clock to pass the last of them. Here they are moved back to when they were taken, and the count goes on with the next reading. The readings
and the energy between them are the same ones; only their time changes.

The clock alone does not say whether it is wrong now or was wrong before: a server that starts with an old clock shows a time that was already read, and
nothing may be moved then. What tells them apart is in the readings of all the meters together (`find`):
- when the clock ran ahead by J nobody read anything for J: a hole. After the correction the time is inside it again, or the correction is as long as it;
- what the meters counted over the hole is what they count in a minute, not in J;
- the readings after the hole fit in the time that really passed since it began.
Without all three nothing is moved, and the counter waits as before; a counter that waits loses nothing, the next reading that counts closes the gap.

A meter stays as it is when a bill that was issued charges time after the hole began, when a person typed a reading of it meanwhile, and when its stored
energy is not exactly what its readings say (`_move` checks it first)."""
from __future__ import annotations

import sqlite3
from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass, replace
from typing import TYPE_CHECKING
from zoneinfo import ZoneInfo

from . import energy_counter as ec

if TYPE_CHECKING:
    from .energy_store import EnergyStore

MINUTE = 60
HOLE_S = 1200        # a server that runs keeps a reading of each meter every quarter of an hour
STILL_S = 900        # a number that stands still is kept once in this time (energy_store.HEARTBEAT_S)
LATE_S = 2700        # the correction may be this much shorter than the hole: a number that stood still, and the time the server was down for it
DAY = 86_400
HOLE_USE_S = 1800    # over a hole that no meter lived through they count at most what they count in this time
MAX_READINGS = 300_000
KEEP_DAYS = 7        # nothing old is deleted for this long after such a hole
TYPED = ec.F_MANUAL | ec.F_MANUAL_READING
NOT_ACCEPTED = ec.F_GLITCH | ec.F_NOISE
Billed = Callable[[str], "int | None"]


@dataclass(frozen=True)
class Hole:
    start: int  # the last reading before it
    end: int    # the first one after it

    @property
    def seconds(self) -> int:
        return self.end - self.start

    def ahead(self, back: int) -> int:
        """How far the clock was ahead. A number that stands still is kept only every quarter of an hour, so the hole may be longer by that much. The last
        look at the wrong time was `back` after the one now, and a minute before it when the server went on running: then that is exact."""
        by, exact = self.seconds - MINUTE, back + MINUTE
        return exact if by - exact <= STILL_S else by


def _meters(conn: sqlite3.Connection) -> list[int]:
    return [int(r[0]) for r in conn.execute("SELECT meter_id FROM cursor")]


def _one(conn: sqlite3.Connection, mid: int, where: str, args: Sequence[int], *, last: bool, without: int = TYPED) -> tuple[int, int] | None:
    r = conn.execute(f"SELECT ts, value_wh FROM readings WHERE meter_id = ? AND {where} AND (flags & ?) = 0 ORDER BY ts {'DESC' if last else ''} LIMIT 1",
                     (mid, *args, without)).fetchone()
    return None if r is None else (int(r[0]), int(r[1]))


def _around(conn: sqlite3.Connection, meters: Sequence[int], at: int) -> Hole | None:
    """The last reading of any meter up to `at` and the first one after it, when no meter was read for long between them."""
    before = [r[0] for m in meters if (r := _one(conn, m, "ts <= ?", (at,), last=True)) is not None]
    after = [r[0] for m in meters if (r := _one(conn, m, "ts > ?", (at,), last=False)) is not None]
    hole = Hole(max(before), min(after)) if before and after else None
    return hole if hole is not None and hole.seconds > HOLE_S else None


def _unlived(conn: sqlite3.Connection, meters: Sequence[int], hole: Hole) -> bool:
    """Did the meters count over the hole no more than in a few minutes of the day before it and of the time after it?"""
    over, pace, known = 0, 0.0, 0
    for m in meters:
        a, b = (_one(conn, m, w, (at,), last=last, without=NOT_ACCEPTED) for w, at, last in (("ts <= ?", hole.start, True), ("ts >= ?", hole.end, False)))
        if a is None or b is None:
            continue
        first, latest = (_one(conn, m, w, (at,), last=last, without=NOT_ACCEPTED) for w, at, last in (("ts >= ?", hole.start - DAY, False), ("ts > ?", 0, True)))
        over += max(0, b[1] - a[1])
        seconds = sum(y[0] - x[0] for x, y in ((first, a), (b, latest)) if x is not None and y is not None and y[0] > x[0])
        if seconds:
            pace += sum(max(0, y[1] - x[1]) for x, y in ((first, a), (b, latest)) if x is not None and y is not None and y[0] > x[0]) / seconds
            known += seconds
    return known > 0 and over <= pace * min(HOLE_USE_S, hole.seconds / 4)


def find(conn: sqlite3.Connection, mid: int, now: int, back: int) -> Hole | None:
    """The hole a clock that was ahead left behind, when the time is `now` and the look before this one was `back` later than that."""
    meters = _meters(conn)
    hole = _around(conn, meters, now)
    if hole is not None:
        return hole if hole.seconds >= back and _unlived(conn, meters, hole) else None
    rows = conn.execute("""SELECT ts, next FROM (SELECT ts, LEAD(ts) OVER (ORDER BY ts) AS next FROM readings WHERE meter_id = ? AND (flags & ?) = 0)
                           WHERE next - ts > ? AND next - ts BETWEEN ? AND ? AND next <= ? ORDER BY ts DESC LIMIT 5""",
                        (mid, TYPED, HOLE_S, back, back + LATE_S, now)).fetchall()
    for r in rows:
        hole = _around(conn, meters, (int(r[0]) + int(r[1])) // 2)
        if hole is not None and hole.seconds >= back and _unlived(conn, meters, hole):
            return hole
    return None


def corrected(store: EnergyStore, conn: sqlite3.Connection, now: int, mid: int, limits: Mapping[str, float], tz: ZoneInfo, billed: Billed | None) -> dict[str, int]:
    """Move the readings of the meters `limits` (their most, as the counter rules take it) that a clock which was ahead put after the hole.
    {meter: by how many seconds}; empty when the readings do not show that this is what happened."""
    looks = [int(c["seen_ts"]) for ext in limits if (m := store._mid(conn, ext, create=False)) is not None and (c := store._cursor(conn, m)) is not None and c["seen_ts"] is not None]
    back = max(looks) - now
    hole = find(conn, mid, now, back)
    if hole is None:
        return {}
    by = hole.ahead(back)
    return {ext: by for ext, most in limits.items() if _move(store, conn, ext, hole, by, now, most, tz, billed)}


def _again(rows: Sequence[tuple[int, int, int]], start: tuple[int, int], most: float, profile: ec.CounterProfile) -> tuple[list[ec.Span], list[tuple[int, int, int]], ec.CounterState]:
    """The counter rules over these readings once more: (the energy, the readings with their flags, the state after them)."""
    state, spans, out = ec.CounterState(*start), [], []
    for ts, value, flags in rows:
        told = flags & ec.F_LAST_RESET  # the source said that the counter began again: what it said is not kept, that it did is
        o = ec.process(replace(state, last_reset="") if told else state, ts, value, most, "again" if told else None, profile)
        state = replace(o.state, last_reset=None)
        spans += o.spans
        out.append((ts, value, o.flags | (flags & ec.F_AFTER_UNAVAILABLE)))
    return spans, out, state


def _move(store: EnergyStore, conn: sqlite3.Connection, ext: str, hole: Hole, by: int, now: int, most: float, tz: ZoneInfo, billed: Billed | None) -> bool:
    from . import energy_store as st

    mid = store._mid(conn, ext, create=False)
    cur = store._cursor(conn, mid) if mid is not None else None
    start = _one(conn, mid, "ts <= ?", (hole.start,), last=True, without=NOT_ACCEPTED) if mid is not None else None
    if mid is None or cur is None or start is None:
        return False
    rows = [(int(r[0]), int(r[1]), int(r[2])) for r in conn.execute("SELECT ts, value_wh, flags FROM readings WHERE meter_id = ? AND ts > ? ORDER BY ts LIMIT ?",
                                                                 (mid, start[0], MAX_READINGS + 1))]
    if not rows or rows[-1][0] <= hole.start or len(rows) > MAX_READINGS or any(f & TYPED for _t, _v, f in rows):
        return False
    until = billed(ext) if billed is not None else None
    if until is not None and until > start[0]:
        return False

    was: dict[int, list[int]] = {}
    for x in _again(rows, start, most, store.profile)[0]:
        store._split(x.t0, x.t1, x.wh, 1, was, covered=True)
    quarter = hole.start - hole.start % st.BUCKET_S
    kept = {int(r[0]): int(r[1]) for r in conn.execute("SELECT bucket, wh FROM intervals WHERE meter_id = ? AND bucket > ?", (mid, quarter))}
    if any(kept.get(b, 0) != was.get(b, (0, 0))[0] for b in kept.keys() | {b for b in was if b > quarter}):
        return False

    # what the readings after the hole put in the store is taken out: all of the days after the one it began in, and their part of that day
    day = st.local_date(hole.start, tz)
    midnight = st.day_bounds(day, tz)[1]
    conn.execute("DELETE FROM intervals WHERE meter_id = ? AND bucket >= ?", (mid, midnight))
    conn.execute("DELETE FROM daily WHERE meter_id = ? AND date > ?", (mid, day.isoformat()))
    out = {b: [-wh, -cov] for b, (wh, cov) in was.items() if b < midnight}
    store._shift(conn, mid, out, tz, ec.Q_MEASURED)
    store._drop_empty(conn, mid, out, tz)

    moved = [(t if t <= hole.start else t - by, v, f) for t, v, f in rows]
    spans, rows, state = _again([r for r in moved if r[0] < now], start, most, store.profile)
    conn.execute("DELETE FROM readings WHERE meter_id = ? AND ts > ?", (mid, start[0]))
    conn.executemany("INSERT INTO readings(meter_id, ts, value_wh, flags) VALUES (?, ?, ?, ?)", ((mid, *r) for r in rows))
    for x in spans:
        store._add_span(conn, mid, x, tz)
    ts, value = rows[-1][:2] if rows else start
    conn.execute("""UPDATE cursor SET last_ts = ?, last_value_wh = ?, held_ts = ?, held_value_wh = ?, held_kind = ?, stored_ts = ?, stored_value_wh = ?, seen_ts = ?,
                    seen_value_wh = ? WHERE meter_id = ?""",
                 (state.last_ts, state.last_value_wh, state.held_ts, state.held_value_wh, state.held_kind, ts, value, ts, value, mid))
    return True


def ahead(conn: sqlite3.Connection, now: int) -> bool:
    """Is the clock ahead now, as far as the readings of the last week show? Nothing is deleted for its age then: `now` is not its age."""
    meters = _meters(conn)
    for m in meters:
        latest = _one(conn, m, "ts <= ?", (now,), last=True)
        if latest is None or latest[0] < now - DAY:
            continue
        rows = conn.execute("""SELECT ts, next FROM (SELECT ts, LEAD(ts) OVER (ORDER BY ts) AS next FROM readings
                                 WHERE meter_id = ? AND ts >= COALESCE((SELECT MAX(ts) FROM readings WHERE meter_id = ? AND ts < ?), 0) AND (flags & ?) = 0)
                               WHERE next - ts > ? ORDER BY ts DESC LIMIT 5""", (m, m, now - KEEP_DAYS * DAY, TYPED, DAY)).fetchall()
        return any((hole := _around(conn, meters, (int(r[0]) + int(r[1])) // 2)) is not None and hole.seconds > DAY and _unlived(conn, meters, hole) for r in rows)
    return False
