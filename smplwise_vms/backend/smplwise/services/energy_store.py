"""CR-023 P1: the electricity time-series store - the ONLY code that opens `energy.db`.

`energy.db` is a separate SQLite file next to the main database (`/data/energy.db`) with its own migration series
(`migrations_energy/E001_*.sql`, recorded in `energy_schema_migrations`) and its own write gate (`db.gate_for(path)`):
the once-a-minute sampler never waits on, or blocks, the main database's single writer (the Plan Studio round-10
"SQLite storm" lesson). Writes are synchronous=NORMAL (a power cut may lose the last seconds of readings; the next reading
closes the gap because the meter is a cumulative counter). Energy is integer Wh, instants are UTC epoch seconds.

Tables (migrations_energy/E001_core.sql): `meter_map` (text meter id -> small int), `readings` (raw, at most one per meter
per minute + a 15-minute heartbeat), `intervals` (15-minute energy + covered seconds), `daily` (per local date of the
installation zone, kept as long as bills), `cursor` (processing state). The counter rules are in energy_counter.py.
"""
from __future__ import annotations

import bisect
import contextlib
import dataclasses
import datetime as dt
import logging
import math
import os
import sqlite3
import threading
from dataclasses import dataclass, replace
from decimal import Decimal
from pathlib import Path
from types import SimpleNamespace
from typing import Any, Callable, Iterable, Iterator, Mapping, Sequence
from zoneinfo import ZoneInfo

from ..db import Database, now_iso
from . import energy_counter as ec
from . import meter_climb
from . import meter_clock
from . import meter_pace
from . import meter_unit
from .background_jobs import everybody
from ..test_reset import register_reset

log = logging.getLogger("smplwise.energy")

MIGRATIONS_DIR = Path(__file__).resolve().parents[1] / "migrations_energy"
SCHEMA_VERSION = 1  # the highest E-migration this build knows (backup restore refuses a newer archive)
FILE_NAME = "energy.db"
SplitAt = Callable[[str], Iterable[int]]
BUCKET_S = 900
HEARTBEAT_S = 900           # an unchanged value is still written (and processed) every 15 minutes
MIN_STORE_GAP_S = 60        # never more than one raw row per meter per minute
PRUNE_BATCH = 50_000
# METER-LEVEL-SPEED-2830: the meters that have a row in a table, each one step in its key. The keys begin with the meter, so a search by time alone reads the whole table
METERS_IN = ("WITH RECURSIVE who(id) AS (SELECT MIN(meter_id) FROM {0} UNION ALL SELECT (SELECT MIN(meter_id) FROM {0} WHERE meter_id > who.id) FROM who WHERE who.id IS NOT NULL) "
             "SELECT x.meter_id, x.{1} FROM who CROSS JOIN {0} x ON x.meter_id = who.id AND x.{1} < ?")
BACKUP_TABLES = ("meter_map", "readings", "intervals", "daily", "cursor")  # the restore allow-list (section 7 of the contract)
BACKUP_COLUMNS = {
    "meter_map": ("meter_id", "ext_id"),
    "readings": ("meter_id", "ts", "value_wh", "flags"),
    "intervals": ("meter_id", "bucket", "wh", "covered_s", "quality"),
    "daily": ("meter_id", "date", "wh", "covered_s", "day_s", "quality_max"),
    "cursor": ("meter_id", "epoch_id", "last_ts", "last_value_wh", "held_ts", "held_value_wh", "held_kind", "stored_ts", "stored_value_wh",
               "seen_ts", "seen_value_wh", "last_reset", "unavailable"),
}
EVENT_FLAGS = ec.F_RESET | ec.F_REBASE | ec.F_SPIKE_DROPPED | ec.F_JUMP_ACCEPTED | ec.F_NOISE | ec.F_MANUAL | ec.F_LAST_RESET
NOT_ACCEPTED = ec.F_GLITCH | ec.F_NOISE  # rows that are not a reference reading
OLD = ec.F_NOISE | ec.F_OLD  # METER-REPLAY-2820: a number that waited as an old report
GAP_ROWS = 3000  # METER-REPLAY-2820: so many accepted readings back a time without readings is looked for, two days of one a minute
# EL6: a reading whose own step is still one linear span of the counter (so a manual reading may re-split it)
LINEAR_OK = ec.F_AFTER_UNAVAILABLE | ec.F_MANUAL_READING
MANUAL_MIN_GAP_S = 1800  # a manual reading changes the series only inside a reporting gap at least this long
# FIX-UTIL3-2571 (review CU3-03): the replaced meter's final reading is judged against the recent daily use
REPLACE_TYPICAL_DAYS = 30        # the days before the last reading whose mean is "a typical day"
REPLACE_MIN_DAYS = 3             # fewer well-covered days: no basis, no outlier warning (the power cap still applies)
REPLACE_OUTLIER_FACTOR = 3       # above max(3 x the expected use of the gap, one typical day) the final reading needs a confirmation
REPLACE_RESET_LOOKBACK_S = 7 * 86400  # a counter reset / jump this recent may BE the physical swap: a final reading would count twice
RESET_FLAGS = ec.F_RESET | ec.F_REBASE | ec.F_LAST_RESET | ec.F_JUMP_ACCEPTED


@dataclass(frozen=True)
class FinalPlan:
    """FIX-UTIL3-2571 (CU3-03): what a replaced meter's typed final reading does. effect 'allocation' (reason replacement_final: `wh` is
    added over [t0, at]) or 'record' (no_counter_data | reported | counter_events | below_counter | implausible, above the meter's power cap: kept
    for comparison, nothing added; `wh` is what it is above the last reading, and `cap_wh` what the cap allowed). `warnings` ((code, at)): outlier
    (far above the recent daily use), reset_seen (a counter reset in the last 7 days - possibly the swap itself) and final_not_counted
    (METER-REPLACE-REFUSED-READING-2810: the reading differs from the last one and is not counted); each needs an explicit confirmation.
    `v0`, `wh` and `cap_wh` are on the scale of the counter, `typical_daily_wh` and `expected_wh` are energy (`Energy`)."""

    effect: str
    reason: str
    t0: int | None = None
    v0: int | None = None
    wh: int = 0
    typical_daily_wh: int | None = None
    expected_wh: int | None = None
    warnings: tuple[tuple[str, int | None], ...] = ()
    cap_wh: int | None = None

    @property
    def left_out(self) -> int | None:
        """How much a final reading that is not counted is above the last reading; None when nothing is missing, or nobody can know."""
        return self.wh if self.effect == "record" and self.wh > 0 else None


NOT_COUNTED = (("final_not_counted", None),)


@dataclass(frozen=True)
class Energy:
    """METERS-RATIO-REST-2810: how a counter is read whose Wh are not energy as they are stored (energy_calibration.Segment). The days before its last reading
    may have been counted by another meter, on a scale of its own, so a day and a reading are compared as energy."""

    of: Callable[[int], Decimal]             # of the counter that is closed
    of_day: Callable[[int, int, int], Decimal]  # (the beginning of a local day, its end, what is stored of it)


@dataclass
class Tail:
    """METERS-RATIO-2790: a change to a counter life that ended at `at` - what it added to the quarter hour and to the local day it ended in. The meter that
    came after it counts in both, so what they held before it (energy_meter_epochs.before_*) follows."""

    at: int
    quarter_wh: int = 0
    day_wh: int = 0


@dataclass(frozen=True)
class ManualPlan:
    """EL6: what a manual reading does. effect 'allocation' (reason open_gap | closed_gap | head_gap) or 'record' (reason reported |
    outside_counter | no_counter_data | counter_events | implausible | billed | already_measured). prev / next: the counter readings (ts, wh)
    around it (head_gap: prev None - the reading lies before the first reading of the counter life, BILL-start-reading; already_measured
    (FIX-CU5-2573, CU5-01): no raw reading before it is kept any more, but the measured energy of that time is - nothing is added)."""

    effect: str
    reason: str
    prev: tuple[int, int] | None = None
    next: tuple[int, int] | None = None


@dataclass(frozen=True)
class ManualUse:
    """METER-OPENING-READING-2830: what is counted between `start` and `end` because of a manual reading, against an ordinary day of the meter (None: too few
    days are known). `divided`: the reading only divides what was counted between two others, and this is the part that is further from the ordinary."""

    start: int
    end: int
    wh: int
    typical_daily_wh: int | None
    expected_wh: int | None
    unusual: bool
    divided: bool


class EnergyDatabase(Database):
    """The main Database class (gate, durability classes, read/write connections) on a second file with its own
    migration series."""

    def migrate(self) -> list[int]:
        applied: list[int] = []
        conn = self._open()
        try:
            conn.execute("CREATE TABLE IF NOT EXISTS energy_schema_migrations(version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL)")
            done = {row[0] for row in conn.execute("SELECT version FROM energy_schema_migrations")}
            for file in sorted(MIGRATIONS_DIR.glob("E*.sql")):
                version = int(file.name[1:].split("_", 1)[0])
                if version in done:
                    continue
                sql = file.read_text(encoding="utf-8")
                conn.executescript(f"BEGIN;\n{sql}\nINSERT INTO energy_schema_migrations(version, applied_at) VALUES({version}, '{now_iso()}');\nCOMMIT;")
                applied.append(version)
        finally:
            conn.close()
        return applied

    def ensure_migration_objects(self) -> list[str]:  # no guarded migrations in this series
        return []


@dataclass(frozen=True)
class Sample:
    """One poll result for one meter: `value_wh` None = no valid numeric value (unavailable, unknown, text)."""

    ext_id: str
    ts: int
    value_wh: int | None
    max_kw: float = 100.0
    last_reset: str | None = None
    epoch_id: str | None = None
    other_unit: meter_unit.Reading | None = None  # METER-UNIT-FLIP-2810: the reading came in another unit than the meter's; `value_wh` is None then


@dataclass(frozen=True)
class CursorInfo:
    seen_ts: int | None
    seen_value_wh: int | None
    last_ts: int | None
    last_value_wh: int | None
    unavailable: bool
    epoch_id: str | None
    held: bool = False  # METER-FALSE-READING-2790: a reading waits for the next one to say whether it was real
    held_ts: int | None = None  # METER-LEVEL-MEMORY-2800: when it came, and what it showed
    held_value_wh: int | None = None
    waits_until: int | None = None  # METER-REPLAY-2820: old reports wait, until then at the latest
    waits_seen: int | None = None  # and the last of them came then: the meter does report
    typed: bool = False  # METER-REPLACE-START-2800: the last reading is one a person typed at a replacement; the source sent none of this meter yet


def schema_version_of(conn: sqlite3.Connection) -> int:
    try:
        row = conn.execute("SELECT MAX(version) FROM energy_schema_migrations").fetchone()
    except sqlite3.Error:
        return 0
    return int(row[0] or 0)


def local_date(ts: int, tz: ZoneInfo) -> dt.date:
    return dt.datetime.fromtimestamp(ts, dt.timezone.utc).astimezone(tz).date()


def day_bounds(day: dt.date, tz: ZoneInfo) -> tuple[int, int]:
    """UTC epoch seconds of local midnight of `day` and of the next day (23 h / 25 h on DST days)."""
    a = dt.datetime(day.year, day.month, day.day, tzinfo=tz)
    nxt = day + dt.timedelta(days=1)
    b = dt.datetime(nxt.year, nxt.month, nxt.day, tzinfo=tz)
    return int(a.timestamp()), int(b.timestamp())


@dataclass(frozen=True)
class _OldRun:
    """METER-REPLAY-2820: a time in which numbers waited as old reports."""
    before: int  # the last accepted reading, and what it showed
    level: int
    first: int  # the first lower number
    falls: tuple[int, ...]  # each number that was lower than the one before it
    then: int | None  # the reading that decided; None: they wait still
    back: bool  # it was above them by more than the meter can have measured: the counter was back, and the numbers did not climb to it
    fell: bool  # the counter fell after all
    twice: int  # by how much the numbers fell, all the falls together


def _believed(rows: list[tuple[int, int, int]], decided: Mapping[int | None, bool]) -> list[tuple[int, int, int]]:
    """The readings as 2.81 had them: a number that waited as an old report was the new level of the counter. `decided`: `then` and `back` of each time."""
    out, held = [], False
    for ts, value, flags in rows:
        if flags & OLD == OLD:
            flags, held = ec.F_REBASE if held else 0, False
        elif ts in decided:
            flags, held = ec.F_RETURNED if decided[ts] else 0, False
        elif flags & ec.F_GLITCH:
            held = True
        out.append((ts, value, flags))
    return out


class EnergyStore:
    def __init__(self, path: Path, profile: ec.CounterProfile = ec.ENERGY):
        self.path = Path(path)
        self.profile = profile  # CR-WATER78 D1: the medium's counter thresholds (electricity by default; water.db passes the water profile)
        self.db = EnergyDatabase(self.path)
        self.db.migrate()
        self._ids: dict[str, int] = {}
        self._ids_lock = threading.Lock()
        # FIX-CU5-2573 (review CU5-05): ids inserted by a write transaction that has not committed yet, per open connection; they
        # join `_ids` only after that transaction committed (a rolled-back insert must never leave its id in the cache)
        self._pending: dict[int, dict[str, int]] = {}

    # ------------------------------------------------------------------ ids

    def _mid(self, conn: sqlite3.Connection, ext_id: str, create: bool) -> int | None:
        with self._ids_lock:
            hit = self._ids.get(ext_id)
            pend = self._pending.get(id(conn))
        if hit is not None:
            return hit
        if pend is not None and ext_id in pend:
            return pend[ext_id]
        row = conn.execute("SELECT meter_id FROM meter_map WHERE ext_id = ?", (ext_id,)).fetchone()
        if row is None:
            if not create:
                return None
            cur = conn.execute("INSERT INTO meter_map(ext_id) VALUES (?)", (ext_id,))
            mid = int(cur.lastrowid)
            if pend is not None:
                pend[ext_id] = mid  # cached by `_write` once the transaction committed
            return mid  # outside `_write` the id is not cached at all: the next call reads it back
        mid = int(row[0])
        with self._ids_lock:
            self._ids[ext_id] = mid
        return mid

    @contextlib.contextmanager
    def _write(self, label: str, durable: bool = False) -> Iterator[sqlite3.Connection]:
        """A write transaction whose newly created meter ids are cached only when it committed (CU5-05)."""
        pend: dict[str, int] = {}
        with self.db.connection(label=label, durable=durable) as conn:
            with self._ids_lock:
                self._pending[id(conn)] = pend
            try:
                yield conn
            finally:
                with self._ids_lock:
                    self._pending.pop(id(conn), None)
        if pend:  # reached only after the commit
            with self._ids_lock:
                self._ids.update(pend)

    def forget_ids(self) -> None:
        """The whole file was put back under this store (services/restore_files.py)."""
        with self._ids_lock:
            self._ids.clear()

    # ------------------------------------------------------------------ writing

    def _cursor(self, conn: sqlite3.Connection, mid: int) -> sqlite3.Row | None:
        return conn.execute("SELECT * FROM cursor WHERE meter_id = ?", (mid,)).fetchone()

    def _add_span(self, conn: sqlite3.Connection, mid: int, span: ec.Span, tz: ZoneInfo) -> None:
        days: dict[dt.date, list[int]] = {}
        for bkt, wh, cov in ec.bucket_split(span.t0, span.t1, span.wh, BUCKET_S):
            conn.execute(
                """INSERT INTO intervals(meter_id, bucket, wh, covered_s, quality) VALUES (?, ?, ?, ?, ?)
                   ON CONFLICT(meter_id, bucket) DO UPDATE SET wh = wh + excluded.wh, covered_s = MIN(?, covered_s + excluded.covered_s),
                   quality = MAX(quality, excluded.quality)""",
                (mid, bkt, wh, cov, span.quality, BUCKET_S),
            )
            d = local_date(bkt, tz)
            acc = days.setdefault(d, [0, 0])
            acc[0] += wh
            acc[1] += cov
        for d, (wh, cov) in days.items():
            a, b = day_bounds(d, tz)
            conn.execute(
                """INSERT INTO daily(meter_id, date, wh, covered_s, day_s, quality_max) VALUES (?, ?, ?, ?, ?, ?)
                   ON CONFLICT(meter_id, date) DO UPDATE SET wh = wh + excluded.wh, covered_s = MIN(day_s, covered_s + excluded.covered_s),
                   quality_max = MAX(quality_max, excluded.quality_max)""",
                (mid, d.isoformat(), wh, cov, b - a, span.quality),
            )

    def apply(self, samples: Sequence[Sample], tz: ZoneInfo, billed: meter_clock.Billed | None = None, broken: list[str] | None = None) -> dict[str, dict[str, Any]]:
        """Process one poll for all meters in ONE energy.db transaction. Returns {ext_id: {flags, events, stored}}, and `moved_s` for a meter whose
        readings were moved back by so much because the clock had been ahead (METER-CLOCK-JUMP-2810). `billed`: until when a meter was billed.
        `broken` (JOBS-FAIL-SILENT-2820): a meter whose reading cannot be counted is added to it, nothing of that reading is kept, and it is not in the
        answer; without it the error is the caller's, and nothing of the poll is kept."""
        out: dict[str, dict[str, Any]] = {}
        if not samples:
            return out
        moved: dict[str, int] = {}
        asked: int | None = None  # the readings answer for all the meters of a poll at once
        with self._write("energy.apply", durable=False) as conn:
            for s in samples:
                if s.value_wh is not None and s.ts != asked and (mid := self._read_later(conn, s)) is not None:
                    asked = s.ts
                    moved.update(meter_clock.corrected(self, conn, s.ts, mid, {x.ext_id: x.max_kw for x in samples}, tz, billed))
                if broken is None:
                    out[s.ext_id] = self._apply_one(conn, s, tz)
                    continue
                conn.execute("SAVEPOINT one_meter")
                known = set(self._pending[id(conn)])
                try:
                    out[s.ext_id] = self._apply_one(conn, s, tz)
                except Exception as exc:  # noqa: BLE001 - one meter never costs the readings of the others
                    conn.execute("ROLLBACK TO one_meter")
                    for ext in self._pending[id(conn)].keys() - known:  # its number went with its first reading, and the next new meter gets it
                        del self._pending[id(conn)][ext]
                    if everybody(exc):
                        raise
                    broken.append(s.ext_id)
                    log.warning("the reading of the meter %s could not be counted", s.ext_id, exc_info=True)
                conn.execute("RELEASE one_meter")
        for ext, seconds in moved.items():
            out.setdefault(ext, {"flags": 0, "events": [], "stored": False})["moved_s"] = seconds  # moved, also when its new reading was not counted
        return out

    def _read_later(self, conn: sqlite3.Connection, s: Sample) -> int | None:
        """The meter, when the look before this one was well after now: the clock went back since."""
        mid = self._mid(conn, s.ext_id, create=False)
        cur = self._cursor(conn, mid) if mid is not None else None
        return mid if cur is not None and cur["seen_ts"] is not None and cur["seen_ts"] - s.ts > meter_clock.HOLE_S else None

    def clock_ahead(self, now: int) -> bool:
        """METER-CLOCK-JUMP-2810: do the readings of the last week show that the clock ran ahead? What is old is then not deleted (the retention jobs)."""
        with self.db.connection(mode="read", label="energy.clock_ahead") as conn:
            return meter_clock.ahead(conn, now)

    def _apply_one(self, conn: sqlite3.Connection, s: Sample, tz: ZoneInfo) -> dict[str, Any]:
        mid = self._mid(conn, s.ext_id, create=True)
        cur = self._cursor(conn, mid)
        if cur is None:
            conn.execute("INSERT INTO cursor(meter_id, epoch_id) VALUES (?, ?)", (mid, s.epoch_id))
            cur = self._cursor(conn, mid)
        result: dict[str, Any] = {"flags": 0, "events": [], "stored": False}
        if s.other_unit is not None:
            s = dataclasses.replace(s, value_wh=meter_unit.settled(cur, s.ts, s.other_unit, s.max_kw, self.profile))
        if s.value_wh is None:
            conn.execute("UPDATE cursor SET unavailable = 1 WHERE meter_id = ?", (mid,))
            return result
        after_unavailable = bool(cur["unavailable"])
        conn.execute("UPDATE cursor SET seen_ts = ?, seen_value_wh = ?, unavailable = 0 WHERE meter_id = ?", (s.ts, s.value_wh, mid))
        stored_ts, last_ts, seen_ts = cur["stored_ts"], cur["last_ts"], cur["seen_ts"]
        # METER-LEVEL-MEMORY-2800: until this look the clock of the server was behind the last reading, which was taken before it went back
        clock_back = seen_ts is not None and last_ts is not None and seen_ts <= last_ts < s.ts and (seen_ts < last_ts or cur["seen_value_wh"] != cur["last_value_wh"])
        due = (
            last_ts is None
            or stored_ts is None
            or (s.value_wh != cur["stored_value_wh"] and s.ts - stored_ts >= MIN_STORE_GAP_S)
            or s.ts - stored_ts >= HEARTBEAT_S
            or (s.last_reset is not None and s.last_reset != cur["last_reset"])
            or (after_unavailable and s.ts - stored_ts >= MIN_STORE_GAP_S)
            or clock_back
        )
        if not due:
            return result
        state = ec.CounterState(last_ts, cur["last_value_wh"], cur["held_ts"], cur["held_value_wh"], cur["held_kind"], cur["last_reset"])
        if not ec.plain(state, s.ts, s.value_wh, s.max_kw, self.profile):
            state = self._remembered(conn, mid, state, clock_back, s.max_kw)
        outcome = ec.process(state, s.ts, s.value_wh, s.max_kw, s.last_reset, self.profile)
        for span in outcome.spans:
            self._add_span(conn, mid, span, tz)
        flags = outcome.flags | (ec.F_AFTER_UNAVAILABLE if after_unavailable else 0) | (ec.F_CLOCK_BACK if clock_back and outcome.state.held_ts == s.ts else 0)
        conn.execute("INSERT OR REPLACE INTO readings(meter_id, ts, value_wh, flags) VALUES (?, ?, ?, ?)", (mid, s.ts, s.value_wh, flags))
        st = outcome.state
        conn.execute(
            """UPDATE cursor SET last_ts = ?, last_value_wh = ?, held_ts = ?, held_value_wh = ?, held_kind = ?, last_reset = ?,
               stored_ts = ?, stored_value_wh = ?, epoch_id = COALESCE(epoch_id, ?) WHERE meter_id = ?""",
            (st.last_ts, st.last_value_wh, st.held_ts, st.held_value_wh, st.held_kind, st.last_reset, s.ts, s.value_wh, s.epoch_id, mid),
        )
        result.update(flags=flags, events=outcome.events, stored=True)
        if flags & ec.F_PROVEN and st.proven is not None and st.proven[0] == s.ts:
            result["proven"] = st.proven
        return result

    def _remembered(self, conn: sqlite3.Connection, mid: int, state: ec.CounterState, clock_back: bool, max_kw: float) -> ec.CounterState:
        """METER-LEVEL-MEMORY-2800: what the rules need to judge a reading that is no plain step, from the readings that are kept: when the number last
        moved, and the levels before the last restarts and rebases with what was counted since each. The same as `ec.process` would have carried along."""
        if state.last_ts is None or state.last_value_wh is None:
            return state
        ok = f"meter_id = ? AND (flags & {NOT_ACCEPTED}) = 0"
        other = conn.execute(f"SELECT MAX(ts) FROM readings WHERE {ok} AND ts < ? AND value_wh != ?", (mid, state.last_ts, state.last_value_wh)).fetchone()[0]
        moved = conn.execute(f"SELECT MIN(ts) FROM readings WHERE {ok} AND ts > ?", (mid, -1 if other is None else other)).fetchone()[0]
        held = conn.execute("SELECT flags FROM readings WHERE meter_id = ? AND ts = ?", (mid, state.held_ts)).fetchone() if state.held_ts is not None else None
        if clock_back or (held is not None and held["flags"] & ec.F_CLOCK_BACK):
            moved = state.last_ts - ec.REMEMBER_S
        levels = self._levels(conn, mid, state.last_ts, state.last_value_wh)
        run: list[tuple[int, int]] = []
        if state.held_kind == "up":
            for r in conn.execute("SELECT ts, value_wh FROM readings WHERE meter_id = ? AND ts > ? ORDER BY ts DESC LIMIT 200", (mid, state.last_ts)).fetchall()[::-1]:
                if not run or r["value_wh"] != run[-1][1]:
                    run = [*run[:ec.RUN], (r["ts"], r["value_wh"])] if run and r["value_wh"] > run[-1][1] > state.last_value_wh else [(r["ts"], r["value_wh"])]
        proven = None
        p = conn.execute("SELECT ts, value_wh, flags FROM readings WHERE meter_id = ? AND ts > ? AND (flags & ?) != 0 ORDER BY ts DESC LIMIT 1",
                         (mid, state.last_ts - ec.REMEMBER_S, ec.F_PROVEN | ec.F_MANUAL)).fetchone()  # a meter that was replaced since proved nothing yet
        if p is not None and p["flags"] & ec.F_PROVEN and (b := conn.execute(f"SELECT ts, value_wh FROM readings WHERE {ok} AND ts < ? ORDER BY ts DESC LIMIT 1", (mid, p["ts"])).fetchone()) is not None:
            pace = ec.proven_pace(b["ts"], b["value_wh"], p["ts"], p["value_wh"], self.profile)
            proven = None if pace is None else (p["ts"], pace)
        limit = max_kw if proven is None else max(max_kw, proven[1])
        gaps = self._gaps(conn, mid, state.last_ts, limit) if state.held_kind == "down" else ()
        old, sent, waited = self._old_reports(conn, mid, state, gaps, limit) if gaps else (None, None, ())
        return replace(state, moved=state.last_ts if moved is None else min(moved, state.last_ts), levels=tuple(levels), run=tuple(run), gaps=gaps,
                       old=old, sent=sent, waited=waited, proven=proven)

    def _old_reports(self, conn: sqlite3.Connection, mid: int, state: ec.CounterState,
                     gaps: Sequence[tuple[int, int, int, int]], max_kw: float) -> tuple[tuple[int, int] | None, int | None, tuple[tuple[int, int, int, int], ...]]:
        """METER-REPLAY-2820: of the numbers that wait since the last accepted reading, the last old report and those before a still lower number; and the
        last one that was dropped before that reading, when live numbers come between the old ones."""
        assert state.last_ts is not None and state.last_value_wh is not None
        blocks: list[list[int]] = []
        for r in conn.execute("SELECT ts, value_wh, flags FROM readings WHERE meter_id = ? AND ts > ? ORDER BY ts", (mid, state.last_ts)):
            if r["flags"] & ec.F_OLD and blocks:
                hts, hv, *before = blocks[-1]
                blocks[-1][2:] = ec.last_old((hts, hv), (before[0], before[1]) if before else None, state.last_value_wh, r["ts"], r["value_wh"], max_kw, self.profile)
            elif r["flags"] & ec.F_GLITCH and not (blocks and r["value_wh"] == blocks[-1][1]):
                blocks.append([r["ts"], r["value_wh"]])
        now = blocks[-1] if blocks else []
        waited = tuple((a[0], a[1], a[2], a[3]) for a, b in zip(blocks, blocks[1:], strict=False) if len(a) == 4 and b[1] < a[3])
        sent = conn.execute("SELECT value_wh FROM readings WHERE meter_id = ? AND ts > ? AND ts < ? AND (flags & ?) != 0 AND value_wh < ? ORDER BY ts DESC LIMIT 1",
                            (mid, min(g[2] for g in gaps), state.last_ts, NOT_ACCEPTED, state.last_value_wh)).fetchone()
        return (now[2], now[3]) if len(now) == 4 else None, None if sent is None else sent["value_wh"], waited

    def _gaps(self, conn: sqlite3.Connection, mid: int, last_ts: int, max_kw: float) -> tuple[tuple[int, int, int, int], ...]:
        """METER-REPLAY-2820: the times without an accepted reading, of this counter, that ended so lately that a gateway can still send their readings again."""
        found, after = [], None  # a number that a person typed meanwhile (F_MANUAL_READING) ends no such time: the gateway was still cut off
        for r in conn.execute(f"SELECT ts, value_wh, flags FROM readings WHERE meter_id = ? AND ts <= ? AND (flags & {NOT_ACCEPTED | ec.F_MANUAL_READING}) = 0 ORDER BY ts DESC LIMIT ?", (mid, last_ts, GAP_ROWS)):
            gap = None if after is None else (r["ts"], r["value_wh"], after["ts"], after["value_wh"])
            if gap is not None and ec.silent(*gap, max_kw, self.profile):
                found.append(gap)
            if r["flags"] & ec.NEW_LEVEL:
                break
            after = r
        return ec.still_sent(found, last_ts, ec.OLD_SENT_S)

    # ------------------------------------------------------------------ FIX-UTIL3-2571 (review CU3-03 / CU3-16): the replaced meter's final reading

    def _levels(self, conn: sqlite3.Connection, mid: int, last_ts: int, last: int) -> list[tuple[int, int, int]]:
        """(when, value, counted since) before each restart and rebase of the week up to the accepted reading (last_ts, last), the oldest first."""
        levels: list[tuple[int, int, int]] = []
        counted = 0
        for e in conn.execute("SELECT ts, value_wh, flags FROM readings WHERE meter_id = ? AND ts > ? AND ts <= ? AND (flags & ?) != 0 ORDER BY ts DESC LIMIT ?",
                              (mid, last_ts - ec.REMEMBER_S, last_ts, ec.F_RESET | ec.F_REBASE | ec.F_RETURNED | ec.F_MANUAL | ec.F_LAST_RESET, ec.LEVELS)).fetchall():
            before = conn.execute(f"SELECT ts, value_wh FROM readings WHERE meter_id = ? AND (flags & {NOT_ACCEPTED}) = 0 AND ts < ? ORDER BY ts DESC LIMIT 1", (mid, e["ts"])).fetchone()
            if before is None or e["flags"] & (ec.F_RETURNED | ec.F_MANUAL | ec.F_LAST_RESET):
                break
            base = 0
            if e["flags"] & ec.F_REBASE:
                h = conn.execute("SELECT value_wh FROM readings WHERE meter_id = ? AND ts < ? AND ts > ? AND (flags & ?) != 0 ORDER BY ts DESC LIMIT 1",
                                 (mid, e["ts"], before["ts"], ec.F_GLITCH)).fetchone()
                if h is None:
                    break
                base = h["value_wh"]
            counted += last - base
            levels.insert(0, (before["ts"], before["value_wh"], counted))
            last = before["value_wh"]
        return levels

    def _undone(self, conn: sqlite3.Connection, mid: int, back: Iterable[tuple[int, int, int]]) -> list[tuple[int, int, int, int | None]]:
        """For each reading (ts, value, flags) that was back at a level from before a false number: (when that level was last read, ts, what was counted
        between them beyond what the counter shows, that level when it may have begun again after all). The steps between the two were false, and what
        they added was taken into account at `ts`."""
        out: list[tuple[int, int, int, int | None]] = []
        for ts, value, flags in back:
            p = conn.execute(f"SELECT ts, value_wh FROM readings WHERE meter_id = ? AND ts < ? AND (flags & {NOT_ACCEPTED}) = 0 ORDER BY ts DESC LIMIT 1", (mid, ts)).fetchone()
            known = [] if p is None else [x for x in self._levels(conn, mid, p["ts"], p["value_wh"]) if x[1] <= value]
            if known:
                then, level, counted = max(known, key=lambda x: (x[1], x[0]))
                out.append((then, ts, max(0, counted - (value - level)), level if flags & ec.F_MAYBE_RESET else None))
        return out

    # ------------------------------------------------------------------ FIX-UTIL3-2571 (review CU3-03 / CU3-16): the replaced meter's final reading

    def _typical_daily(self, conn: sqlite3.Connection, mid: int, at: int, tz: ZoneInfo, energy: Energy | None = None, *, after: bool = False) -> int | None:
        """The mean energy of the well-covered local days (>= 90 %) among the REPLACE_TYPICAL_DAYS days before the day of `at` (`after`: the days after it);
        None with fewer than REPLACE_MIN_DAYS such days (no basis to judge an outlier)."""
        end = local_date(at, tz) + dt.timedelta(days=REPLACE_TYPICAL_DAYS + 1 if after else 0)
        start = end - dt.timedelta(days=REPLACE_TYPICAL_DAYS)
        rows = conn.execute("SELECT date, wh, covered_s, day_s FROM daily WHERE meter_id = ? AND date >= ? AND date < ?", (mid, start.isoformat(), end.isoformat())).fetchall()
        full = [int(r["wh"]) if energy is None else energy.of_day(*day_bounds(dt.date.fromisoformat(r["date"]), tz), int(r["wh"]))
                for r in rows if r["day_s"] and int(r["covered_s"]) * 10 >= int(r["day_s"]) * 9]
        if len(full) < REPLACE_MIN_DAYS:
            return None
        return int(round(sum(full) / len(full)))

    def _against(self, typical: int | None, seconds: int, used: int | Decimal) -> tuple[int | None, bool]:
        """(what the meter ordinarily uses in this time, whether `used` is far above it); an ordinary day is never far above."""
        if typical is None:
            return None, False
        expected = int(round(typical * seconds / 86400))
        return expected, used > max(REPLACE_OUTLIER_FACTOR * expected, typical) + self.profile.cap_slack

    def manual_use(self, ext_id: str, plan: ManualPlan, *, ts: int, raw_wh: int, tz: ZoneInfo, energy: Energy | None = None) -> ManualUse | None:
        """METER-OPENING-READING-2830: what a manual reading that was planned and is not stored yet counts (`plan`: the dry run of `manual_reading`). It is
        judged by the days before the gap, and by the days after it when nothing was measured before it. None: it counts nothing."""
        if plan.effect != "allocation":
            return None
        p, n = plan.prev, plan.next
        parts = [x for x in ((p[0], ts, raw_wh - p[1]) if p else None, (ts, n[0], n[1] - raw_wh) if n else None) if x]
        with self.db.connection(mode="read", label="energy.manual_use") as conn:
            mid = self._mid(conn, ext_id, create=False)
            typical = self._typical_daily(conn, mid, p[0], tz, energy) if p and mid is not None else None
            if typical is None and n and mid is not None:
                typical = self._typical_daily(conn, mid, n[0], tz, energy, after=True)
        uses = []
        for start, end, wh in parts:
            used = int(round(wh if energy is None else energy.of(wh)))
            uses.append(ManualUse(start, end, used, typical, *self._against(typical, end - start, used), divided=len(parts) > 1))
        return max(uses, key=lambda u: (u.unusual, u.wh - (u.expected_wh or 0)))

    def _plan_final(self, conn: sqlite3.Connection, mid: int | None, at: int, final_wh: int, *, max_kw: float, epoch_lo: int, tz: ZoneInfo,
                    energy: Energy | None = None) -> FinalPlan:
        cur = self._cursor(conn, mid) if mid is not None else None
        if mid is None or cur is None or cur["last_ts"] is None or cur["last_value_wh"] is None:
            return FinalPlan("record", "no_counter_data", warnings=NOT_COUNTED)
        t0, v0 = int(cur["last_ts"]), int(cur["last_value_wh"])
        d = final_wh - v0
        kept = FinalPlan("record", "reported", t0, v0, d, warnings=NOT_COUNTED if d else ())
        if at <= t0:
            return kept
        prev = conn.execute("SELECT ts, value_wh FROM readings WHERE meter_id = ? AND ts < ? AND (flags & ?) = 0 ORDER BY ts DESC LIMIT 1",
                            (mid, at - 1, NOT_ACCEPTED)).fetchone()
        if prev is None:
            # FIX-UTIL3-2571 (review CU4-10/11): a meter silent longer than the raw retention - its cursor row was pruned, nothing older is
            # kept: the cursor alone is the last reading (the cap and the daily-use judgement still apply)
            oldest = conn.execute("SELECT MIN(ts) FROM readings WHERE meter_id = ?", (mid,)).fetchone()[0]
            clean = oldest is None or int(oldest) > t0
        else:
            clean = int(prev["ts"]) == t0 and int(prev["value_wh"]) == v0
        if cur["held_ts"] is not None or not clean:
            return replace(kept, reason="counter_events")  # the counter's own state is not one clean reading: never guess the energy
        if d < 0:
            return replace(kept, reason="below_counter")
        cap = ec.cap_wh(max_kw, t0, at, self.profile)
        if d > cap:
            return replace(kept, reason="implausible", cap_wh=int(cap))
        typical = self._typical_daily(conn, mid, t0, tz, energy)
        warnings: list[tuple[str, int | None]] = []
        expected, outlier = self._against(typical, at - t0, d if energy is None else energy.of(d))
        if outlier:
            warnings.append(("outlier", None))
        reset = conn.execute("SELECT MAX(ts) FROM readings WHERE meter_id = ? AND ts >= ? AND ts >= ? AND ts <= ? AND (flags & ?) != 0",
                             (mid, epoch_lo, at - REPLACE_RESET_LOOKBACK_S, at, RESET_FLAGS)).fetchone()
        if reset is not None and reset[0] is not None:
            warnings.append(("reset_seen", int(reset[0])))
        return FinalPlan("allocation", "replacement_final", t0, v0, d, typical, expected, tuple(warnings))

    def plan_final(self, ext_id: str, *, at: int, final_wh: int, max_kw: float, epoch_lo: int, tz: ZoneInfo, energy: Energy | None = None) -> FinalPlan:
        """What a typed final reading of the replaced meter (on the counter's own scale) would do - read only (the preview and the
        route's checks). `allocation` adds `wh` over [t0, at]; `record` keeps the reading only.
        `energy`: None where a stored Wh is a Wh."""
        with self.db.connection(mode="read", label="energy.final_plan") as conn:
            return self._plan_final(conn, self._mid(conn, ext_id, create=False), at, final_wh, max_kw=max_kw, epoch_lo=epoch_lo, tz=tz, energy=energy)

    def last_reading_ts(self, ext_id: str) -> int | None:
        """The instant of the counter's latest processed reading (the cursor), None when there is none."""
        with self.db.connection(mode="read", label="energy.last_ts") as conn:
            mid = self._mid(conn, ext_id, create=False)
            cur = self._cursor(conn, mid) if mid is not None else None
            return None if cur is None or cur["last_ts"] is None else int(cur["last_ts"])

    def undo_epoch_final(self, ext_id: str, *, ts: int, raw_wh: int, epoch_lo: int, tz: ZoneInfo, prev_hint: tuple[int, int] | None = None,
                         tail: Tail | None = None) -> str | None:
        """Take back the energy a replaced meter's final reading added (the reading stored at `ts` = replacement - 1 s, over [t0, ts + 1]).
        None when done, else why not: `missing` (no such final reading), `counter_changed` (the reading before it moved). One transaction."""
        with self.db.connection(label="energy.final_undo", durable=True) as conn:
            mid = self._mid(conn, ext_id, create=False)
            if mid is None:
                return "missing"
            row = conn.execute("SELECT value_wh, flags FROM readings WHERE meter_id = ? AND ts = ?", (mid, ts)).fetchone()
            if row is None or not int(row["flags"]) & ec.F_MANUAL or int(row["value_wh"]) != raw_wh:
                return "missing"
            row0 = conn.execute("SELECT ts, value_wh FROM readings WHERE meter_id = ? AND ts < ? AND ts >= ? AND (flags & ?) = 0 ORDER BY ts DESC LIMIT 1",
                                (mid, ts, epoch_lo, NOT_ACCEPTED)).fetchone()
            # CU4-11: the start of the span as the main database recorded it, when retention pruned the row since
            prev = (int(row0["ts"]), int(row0["value_wh"])) if row0 is not None else prev_hint
            if prev is None or prev[1] > raw_wh:
                return "counter_changed"
            deltas: dict[int, list[int]] = {}
            self._split(prev[0], ts + 1, raw_wh - prev[1], -1, deltas, covered=True)
            self._shift(conn, mid, deltas, tz, ec.Q_MEASURED, tail)
            self._drop_empty(conn, mid, deltas, tz)
            conn.execute("DELETE FROM readings WHERE meter_id = ? AND ts = ?", (mid, ts))
            return None

    def start_epoch(self, ext_id: str, *, at: int, epoch_id: str, tz: ZoneInfo, final_wh: int | None = None, start_wh: int | None = None,
                    max_kw: float | None = None, epoch_lo: int = 0) -> dict[str, Any]:
        """Meter replacement / source change: close the current counter life (a typed final reading adds `final - P` over
        [t0, at] as manual energy) and start a new one (at the typed start reading, or at the first reading seen).
        FIX-UTIL3-2571 (CU3-03): with `max_kw` the final reading is judged by `_plan_final` inside this transaction - energy is added
        only for `allocation` (never above the power cap, never on a counter whose latest reading is not one clean reading).
        Returns {"manual_wh", "plan", "before"}: `before` = (what the quarter hour of `at` holds, what its local day holds) with all of the life
        that was closed, and nothing of the new one (METERS-RATIO-2790)."""
        added = 0
        plan: FinalPlan | None = None
        with self._write("energy.start_epoch", durable=True) as conn:
            mid = self._mid(conn, ext_id, create=True)
            cur = self._cursor(conn, mid)
            if cur is None:
                conn.execute("INSERT INTO cursor(meter_id) VALUES (?)", (mid,))
                cur = self._cursor(conn, mid)
            if final_wh is not None and max_kw is not None:
                plan = self._plan_final(conn, mid, at, final_wh, max_kw=max_kw, epoch_lo=epoch_lo, tz=tz)
            if final_wh is not None and cur["last_ts"] is not None and cur["last_value_wh"] is not None and at > cur["last_ts"]:
                d = final_wh - cur["last_value_wh"]
                if (plan.effect == "allocation") if plan is not None else d >= 0:
                    self._add_span(conn, mid, ec.Span(cur["last_ts"], at, d, ec.Q_MANUAL), tz)
                    added = d
                    # CU4-11: the last reading the span starts from is kept as a row again when retention pruned it (the undo needs it)
                    conn.execute("INSERT OR IGNORE INTO readings(meter_id, ts, value_wh, flags) VALUES (?, ?, ?, 0)", (mid, cur["last_ts"], cur["last_value_wh"]))
                conn.execute("INSERT OR REPLACE INTO readings(meter_id, ts, value_wh, flags) VALUES (?, ?, ?, ?)", (mid, at - 1, final_wh, ec.F_MANUAL))
            if start_wh is not None:
                conn.execute("INSERT OR REPLACE INTO readings(meter_id, ts, value_wh, flags) VALUES (?, ?, ?, ?)", (mid, at, start_wh, ec.F_MANUAL))
            conn.execute(
                """UPDATE cursor SET epoch_id = ?, last_ts = ?, last_value_wh = ?, held_ts = NULL, held_value_wh = NULL, held_kind = NULL,
                   last_reset = NULL, stored_ts = ?, stored_value_wh = ? WHERE meter_id = ?""",
                (epoch_id, at if start_wh is not None else None, start_wh, at if start_wh is not None else None, start_wh, mid),
            )
            held = [conn.execute(sql, (mid, key)).fetchone() for sql, key in (
                ("SELECT wh FROM intervals WHERE meter_id = ? AND bucket = ?", at - at % BUCKET_S),
                ("SELECT wh FROM daily WHERE meter_id = ? AND date = ?", local_date(at, tz).isoformat()))]
        return {"manual_wh": added, "plan": plan, "before": tuple(int(r[0]) if r else 0 for r in held)}

    def held_before(self, ext_id: str, at: int, tz: ZoneInfo) -> tuple[int, int, bool] | None:
        """METERS-RATIO-2790: `before` of a replacement at `at` that was made when it was not written down, from what is still kept: (the quarter hour,
        the local day, estimated). The quarter hour is divided by the readings around it where they are kept and add up to what it holds, else by the
        consumption of the quarter hours beside it. None: the quarter hours of that day are gone."""
        lo, hi = day_bounds(local_date(at, tz), tz)
        q, end = at - at % BUCKET_S, at - at % BUCKET_S + BUCKET_S
        with self.db.connection(mode="read", label="energy.held_before") as conn:
            mid = self._mid(conn, ext_id, create=False)
            if mid is None:
                return 0, 0, False
            day = conn.execute("SELECT wh FROM daily WHERE meter_id = ? AND date = ?", (mid, local_date(at, tz).isoformat())).fetchone()
            kept = {int(r[0]): int(r[1]) for r in conn.execute("SELECT bucket, wh FROM intervals WHERE meter_id = ? AND bucket >= ? AND bucket < ?",
                                                                (mid, min(lo, q - BUCKET_S), max(hi, end + BUCKET_S)))}
            if sum(wh for b, wh in kept.items() if lo <= b < hi) != (int(day[0]) if day else 0):
                return None
            until = sum(wh for b, wh in kept.items() if lo <= b < q)
            whole = kept.get(q, 0)
            if at == q or whole <= 0:
                return 0, until, False
            old, new = (self._read_in(conn, mid, q, end, x, y) for x, y in ((None, at), (at, None)))
        if old + new == whole:
            return old, until + old, False
        left, right = max(0, kept.get(q - BUCKET_S, 0)) * (at - q), max(0, kept.get(end, 0)) * (end - at)
        if not left + right:
            left, right = at - q, end - at
        part = round(whole * left / (left + right))
        return part, until + part, True

    def cut_before(self, ext_id: str, at: int, tz: ZoneInfo, swap: tuple[int, int] | None = None) -> tuple[int, int] | None:
        """METERS-RATIO-REST-2810: what the quarter hour and the local day held until `at`, an instant at which one counter goes on and is read in another
        way. The quarter hour is split by the time, as the bill that ended there split it (energy_consumption.between). `swap`: (when, what the
        quarter hour held then), of a meter that was put in earlier in that quarter hour. None: the quarter hours of that day are gone."""
        lo, hi = day_bounds(local_date(at, tz), tz)
        q = at - at % BUCKET_S
        with self.db.connection(mode="read", label="energy.cut_before") as conn:
            mid = self._mid(conn, ext_id, create=False)
            if mid is None:
                return None
            day = conn.execute("SELECT wh FROM daily WHERE meter_id = ? AND date = ?", (mid, local_date(at, tz).isoformat())).fetchone()
            kept = {int(r[0]): int(r[1]) for r in conn.execute("SELECT bucket, wh FROM intervals WHERE meter_id = ? AND bucket >= ? AND bucket < ?", (mid, lo, hi))}
        if day is None or sum(kept.values()) != int(day[0]):
            return None
        since, held = swap if swap is not None and q <= swap[0] < at else (q, 0)
        part = held + (2 * max(0, kept.get(q, 0) - held) * (at - since) + (q + BUCKET_S - since)) // (2 * (q + BUCKET_S - since))
        return part, sum(wh for b, wh in kept.items() if b < q) + part

    @staticmethod
    def _read_in(conn: sqlite3.Connection, mid: int, q: int, end: int, start: int | None, stop: int | None) -> int:
        """What the readings of one counter life - the one that ends at `stop`, or the one that begins at `start` - put in the quarter hour [q, end)."""
        lo, hi = q if start is None else start, end if stop is None else stop
        rows = conn.execute("""SELECT ts, value_wh FROM (SELECT ts, value_wh FROM readings WHERE meter_id = ? AND ts < ? AND ts >= ? AND (flags & ?) = 0 ORDER BY ts DESC LIMIT 1)
                               UNION ALL SELECT ts, value_wh FROM readings WHERE meter_id = ? AND ts >= ? AND ts < ? AND (flags & ?) = 0
                               UNION ALL SELECT ts, value_wh FROM (SELECT ts, value_wh FROM readings WHERE meter_id = ? AND ts >= ? AND ts < ? AND (flags & ?) = 0 ORDER BY ts LIMIT 1)
                               ORDER BY ts""",
                            (mid, lo, start or 0, NOT_ACCEPTED, mid, lo, hi, NOT_ACCEPTED, mid, hi, stop if stop is not None else 1 << 62, NOT_ACCEPTED)).fetchall()
        total = 0
        for a, b in zip(rows, rows[1:]):
            t1 = stop if stop is not None and b["ts"] == stop - 1 else b["ts"]  # the final reading of a replaced meter is kept a second before it
            total += sum(wh for bucket, wh, _cov in ec.bucket_split(a["ts"], t1, b["value_wh"] - a["value_wh"], BUCKET_S) if bucket == q)
        return total

    # ------------------------------------------------------------------ EL6: manual readings of the physical meter

    def _neighbours(self, conn: sqlite3.Connection, mid: int, ts: int, lo: int, hi: int | None) -> tuple[sqlite3.Row | None, sqlite3.Row | None]:
        """The accepted readings just before and just after `ts`, inside the counter life [lo, hi)."""
        prev = conn.execute("SELECT ts, value_wh, flags FROM readings WHERE meter_id = ? AND ts < ? AND ts >= ? AND (flags & ?) = 0 ORDER BY ts DESC LIMIT 1",
                            (mid, ts, lo, NOT_ACCEPTED)).fetchone()
        nxt = conn.execute("SELECT ts, value_wh, flags FROM readings WHERE meter_id = ? AND ts > ? AND ts < ? AND (flags & ?) = 0 ORDER BY ts LIMIT 1",
                           (mid, ts, hi if hi is not None else 2**62, NOT_ACCEPTED)).fetchone()
        return prev, nxt

    def _first_measured(self, conn: sqlite3.Connection, mid: int, ts: int, first_ts: int, lo: int, tz: ZoneInfo | None, *,
                        skip_manual: bool = False) -> int | None:
        """FIX-CU5-2573 (review CU5-01, review 6 R6MT-02): the first instant at or after `ts` (never before the counter life `lo`) from which
        the store holds energy, before the oldest raw reading still kept (`first_ts`): the start of the first quarter-hour bucket with
        covered seconds, or of the first whole local day that has a daily total but no bucket (restored totals). None = nothing is held
        there. Raw readings are pruned after `raw_retention_days` (default 90, minimum 7) while the buckets that every bill reads are
        kept 26 months: "no raw reading before `first_ts`" alone does NOT mean "before the counter's first reading".
        `skip_manual`: buckets marked manual do not count (the undo of a head gap finds where the measured data begin)."""
        x = max(ts, lo)  # never the previous counter life (a replacement's final reading fills the buckets up to the swap)
        lo_b = x - x % BUCKET_S  # the bucket that holds `x` too: covered data there means `x` itself is inside measured time
        hi_b = first_ts - first_ts % BUCKET_S
        found: int | None = None
        if lo_b < hi_b:
            row = conn.execute("SELECT MIN(bucket) FROM intervals WHERE meter_id = ? AND bucket >= ? AND bucket < ? AND covered_s > 0"
                               + (" AND quality <> ?" if skip_manual else ""),
                               (mid, lo_b, hi_b, *((ec.Q_MANUAL,) if skip_manual else ()))).fetchone()
            if row is not None and row[0] is not None:
                found = int(row[0])
        zone = tz or ZoneInfo("UTC")
        d0 = local_date(x, zone)
        if day_bounds(d0, zone)[0] != x:
            d0 += dt.timedelta(days=1)  # whole local days only
        d1 = local_date(first_ts, zone)
        if d0 < d1:
            for r in conn.execute("SELECT date FROM daily WHERE meter_id = ? AND date >= ? AND date < ? AND covered_s > 0 ORDER BY date",
                                  (mid, d0.isoformat(), d1.isoformat())).fetchall():
                a, b = day_bounds(dt.date.fromisoformat(r[0]), zone)
                if found is not None and a >= found:
                    break
                if not conn.execute("SELECT 1 FROM intervals WHERE meter_id = ? AND bucket >= ? AND bucket < ? LIMIT 1", (mid, a, b)).fetchone():
                    found = a  # a day held by its daily total only
                    break
        return found

    def _counter_at(self, conn: sqlite3.Connection, mid: int, at: int, nxt: tuple[int, int], tz: ZoneInfo | None) -> int:
        """R6MT-02: the counter value at `at` without raw readings - the oldest kept raw reading minus the energy the store holds between
        them (quarter-hour buckets prorated by time at the edge; restored daily totals of whole days without buckets)."""
        res = self._fill_restored_days(conn, mid, at, nxt[0], tz or ZoneInfo("UTC"), self._from_intervals(conn, mid, at, nxt[0]))
        return nxt[1] - int(res["wh"] or 0)

    def _plan_manual(self, conn: sqlite3.Connection, mid: int | None, ts: int, raw_wh: int, *, max_kw: float, epoch_lo: int, epoch_hi: int | None,
                     billed_until: int | None, tz: ZoneInfo | None = None) -> ManualPlan:
        if mid is None:
            return ManualPlan("record", "no_counter_data")
        if conn.execute("SELECT 1 FROM readings WHERE meter_id = ? AND ts = ?", (mid, ts)).fetchone():
            return ManualPlan("record", "reported")
        cur = self._cursor(conn, mid)
        if cur is None or cur["last_ts"] is None or cur["last_value_wh"] is None:
            return ManualPlan("record", "no_counter_data")
        if epoch_hi is None and ts > cur["last_ts"]:  # after the last accepted reading of the current counter life: an open gap
            t0, v0 = int(cur["last_ts"]), int(cur["last_value_wh"])
            if cur["held_ts"] is not None:
                return ManualPlan("record", "counter_events")
            if ts - t0 < MANUAL_MIN_GAP_S:
                return ManualPlan("record", "reported")
            if raw_wh < v0:
                return ManualPlan("record", "outside_counter", (t0, v0))
            if raw_wh - v0 > ec.cap_wh(max_kw, t0, ts, self.profile):
                return ManualPlan("record", "implausible", (t0, v0))
            return ManualPlan("allocation", "open_gap", (t0, v0), None)
        prev, nxt = self._neighbours(conn, mid, ts, epoch_lo, epoch_hi)
        if prev is None and nxt is not None:
            n = (int(nxt["ts"]), int(nxt["value_wh"]))
            first = self._first_measured(conn, mid, ts, n[0], epoch_lo, tz)
            if first is not None:
                if first <= ts:
                    # CU5-01: the reading lies inside measured time whose raw readings were pruned: adding anything would bill it twice
                    return ManualPlan("record", "already_measured", None, n)
                # R6MT-02 (review 6): only the time BEFORE the first measurement is a head gap - up to the first covered bucket / restored
                # day, at the counter value the store implies there; the measured time after it stays as measured
                n = (first, self._counter_at(conn, mid, first, n, tz))
            return self._plan_head(ts, raw_wh, n, max_kw=max_kw, billed_until=billed_until, profile=self.profile)
        if prev is None or nxt is None:
            return ManualPlan("record", "no_counter_data")
        p, n = (int(prev["ts"]), int(prev["value_wh"])), (int(nxt["ts"]), int(nxt["value_wh"]))
        if int(nxt["flags"]) & ~LINEAR_OK:
            return ManualPlan("record", "counter_events", p, n)
        if n[0] - p[0] < MANUAL_MIN_GAP_S:
            return ManualPlan("record", "reported", p, n)
        if not p[1] <= raw_wh <= n[1]:
            return ManualPlan("record", "outside_counter", p, n)
        if billed_until is not None and p[0] < billed_until:
            return ManualPlan("record", "billed", p, n)
        return ManualPlan("allocation", "closed_gap", p, n)

    @staticmethod
    def _plan_head(ts: int, raw_wh: int, n: tuple[int, int], *, max_kw: float, billed_until: int | None, profile: ec.CounterProfile = ec.ENERGY) -> ManualPlan:
        """BILL-start-reading: a reading BEFORE the first reading of the counter life (typically the physical meter at the start of a
        billing period, the meter having been added to the system later that day). The energy first - typed is spread over
        [ts, first] like an open gap, so the opening reading of the bill is real and end - start = consumption. Never below the first
        counter value, never above the meter's power cap, never inside a billed range."""
        if n[0] - ts < MANUAL_MIN_GAP_S:
            return ManualPlan("record", "reported", None, n)
        if raw_wh > n[1]:
            return ManualPlan("record", "outside_counter", None, n)
        if n[1] - raw_wh > ec.cap_wh(max_kw, ts, n[0], profile):
            return ManualPlan("record", "implausible", None, n)
        if billed_until is not None and ts < billed_until:
            return ManualPlan("record", "billed", None, n)
        return ManualPlan("allocation", "head_gap", None, n)

    def _shift(self, conn: sqlite3.Connection, mid: int, deltas: dict[int, list[int]], tz: ZoneInfo, quality: int, tail: Tail | None = None) -> None:
        """Add {bucket: [wh, covered_s]} to the quarter-hour buckets and the daily totals (negative values subtract; covered
        seconds stay within [0, bucket / day]). `quality` marks the touched buckets (MAX: an undo never lowers a mark).
        `tail`: where the life that is changed ended, filled in here."""
        days: dict[dt.date, list[int]] = {}
        for bkt, (wh, cov) in sorted(deltas.items()):
            if not wh and not cov:
                continue
            conn.execute(
                """INSERT INTO intervals(meter_id, bucket, wh, covered_s, quality) VALUES (?, ?, ?, ?, ?)
                   ON CONFLICT(meter_id, bucket) DO UPDATE SET wh = wh + excluded.wh, covered_s = MAX(0, MIN(?, covered_s + ?)),
                   quality = MAX(quality, excluded.quality)""",
                (mid, bkt, wh, max(cov, 0), quality, BUCKET_S, cov),
            )
            acc = days.setdefault(local_date(bkt, tz), [0, 0])
            acc[0] += wh
            acc[1] += cov
        if tail is not None:
            tail.quarter_wh += deltas.get(tail.at - tail.at % BUCKET_S, [0, 0])[0]
            tail.day_wh += days.get(local_date(tail.at, tz), [0, 0])[0]
        for d, (wh, cov) in days.items():
            a, b = day_bounds(d, tz)
            conn.execute(
                """INSERT INTO daily(meter_id, date, wh, covered_s, day_s, quality_max) VALUES (?, ?, ?, ?, ?, ?)
                   ON CONFLICT(meter_id, date) DO UPDATE SET wh = wh + excluded.wh, covered_s = MAX(0, MIN(day_s, covered_s + ?)),
                   quality_max = MAX(quality_max, excluded.quality_max)""",
                (mid, d.isoformat(), wh, max(cov, 0), b - a, quality, cov),
            )

    @staticmethod
    def _split(t0: int, t1: int, wh: int, sign: int, out: dict[int, list[int]], *, covered: bool) -> None:
        for bkt, share, cov in ec.bucket_split(t0, t1, wh, BUCKET_S):
            acc = out.setdefault(bkt, [0, 0])
            acc[0] += sign * share
            if covered:
                acc[1] += sign * cov

    def manual_reading(self, ext_id: str, *, ts: int, raw_wh: int, max_kw: float, epoch_lo: int, epoch_hi: int | None, billed_until: int | None,
                       tz: ZoneInfo, dry_run: bool = False, tail: Tail | None = None) -> ManualPlan:
        """EL6: what a typed reading of the physical meter (already on the counter's own scale) does to the stored series, and - unless
        `dry_run` - do it, in ONE energy.db transaction (the plan is re-made inside it). Only two shapes change anything, and neither
        changes the total energy the counter itself recorded:
        - an OPEN gap (the meter has not reported since t0 < ts): the energy raw - v0 is spread over [t0, ts] and the counter continues
          from the typed value (the next report counts from it);
        - a CLOSED gap (two accepted readings at least 30 minutes apart, the typed value between them, no counter event at the second,
          nothing billed after the first): the gap's energy is re-split at ts - more before, less after, the same sum.
        Everything else is recorded only (`effect='record'` with the reason) - the readings of the system are never rewritten."""
        if dry_run:
            with self.db.connection(mode="read", label="energy.manual_plan") as conn:
                return self._plan_manual(conn, self._mid(conn, ext_id, create=False), ts, raw_wh, max_kw=max_kw, epoch_lo=epoch_lo, epoch_hi=epoch_hi,
                                         billed_until=billed_until, tz=tz)
        with self.db.connection(label="energy.manual_reading", durable=True) as conn:
            mid = self._mid(conn, ext_id, create=False)
            plan = self._plan_manual(conn, mid, ts, raw_wh, max_kw=max_kw, epoch_lo=epoch_lo, epoch_hi=epoch_hi, billed_until=billed_until, tz=tz)
            if plan.effect == "allocation" and plan.reason == "head_gap" and mid is not None and plan.next is not None:
                self._add_head(conn, mid, ts, raw_wh, plan.next, tz, tail)
                return plan  # the cursor (the counter's latest reading) is untouched: the reading is before all of it
            if plan.effect != "allocation" or mid is None or plan.prev is None:
                return plan
            (t0, v0), deltas = plan.prev, {}
            if plan.next is None:
                self._split(t0, ts, raw_wh - v0, 1, deltas, covered=True)
            else:
                t1, v1 = plan.next
                self._split(t0, t1, v1 - v0, -1, deltas, covered=False)
                self._split(t0, ts, raw_wh - v0, 1, deltas, covered=False)
                self._split(ts, t1, v1 - raw_wh, 1, deltas, covered=False)
            self._shift(conn, mid, deltas, tz, ec.Q_MANUAL, tail)
            conn.execute("INSERT INTO readings(meter_id, ts, value_wh, flags) VALUES (?, ?, ?, ?)", (mid, ts, raw_wh, ec.F_MANUAL_READING))
            if plan.next is None:
                conn.execute("UPDATE cursor SET last_ts = ?, last_value_wh = ?, stored_ts = ?, stored_value_wh = ? WHERE meter_id = ?", (ts, raw_wh, ts, raw_wh, mid))
            return plan

    def _add_head(self, conn: sqlite3.Connection, mid: int, ts: int, raw_wh: int, first: tuple[int, int], tz: ZoneInfo, tail: Tail | None) -> None:
        """The opening reading: the energy up to the first reading of the counter life is spread over [ts, first]."""
        head: dict[int, list[int]] = {}
        self._split(ts, first[0], first[1] - raw_wh, 1, head, covered=True)
        self._shift(conn, mid, head, tz, ec.Q_MANUAL, tail)
        conn.execute("INSERT INTO readings(meter_id, ts, value_wh, flags) VALUES (?, ?, ?, ?)", (mid, ts, raw_wh, ec.F_MANUAL_READING))

    def replace_opening(self, ext_id: str, was: tuple[int, int], *, ts: int, raw_wh: int, max_kw: float, epoch_lo: int, epoch_hi: int | None, tz: ZoneInfo,
                        dry_run: bool = False, tail: Tail | None = None) -> ManualPlan:
        """OPENING-READING-CORRECTED-2830: `was` (time, counter value) is the opening reading that is there. It is taken back and the new one is judged as if
        it had never been typed, in one transaction. Nothing changes when the new one does not count, or in a dry run; whether the time is in a bill is for
        the caller (services/opening_reading.py). A reading that cannot be taken back: `record`, with the reason of `undo_manual_reading`."""
        with self.db.connection(label="energy.replace_opening", durable=True) as conn:
            mid = self._mid(conn, ext_id, create=False)
            if mid is None:
                return ManualPlan("record", "no_counter_data")
            moved = None if tail is None else Tail(tail.at)
            conn.execute("SAVEPOINT opening")
            why = self._undo_manual(conn, mid, ts=was[0], raw_wh=was[1], epoch_lo=epoch_lo, epoch_hi=epoch_hi, tz=tz, tail=moved)
            plan = ManualPlan("record", why) if why is not None else self._plan_manual(conn, mid, ts, raw_wh, max_kw=max_kw, epoch_lo=epoch_lo, epoch_hi=epoch_hi, billed_until=None, tz=tz)
            keep = not dry_run and plan.reason == "head_gap" and plan.next is not None
            if keep and plan.next is not None:
                self._add_head(conn, mid, ts, raw_wh, plan.next, tz, moved)
                if tail is not None and moved is not None:
                    tail.quarter_wh += moved.quarter_wh
                    tail.day_wh += moved.day_wh
            else:
                conn.execute("ROLLBACK TO opening")
            conn.execute("RELEASE opening")
            return plan

    def undo_manual_reading(self, ext_id: str, *, ts: int, raw_wh: int, epoch_lo: int, epoch_hi: int | None, tz: ZoneInfo,
                            tail: Tail | None = None) -> str | None:
        """Take back an applied manual reading: the energy around it goes back to one linear span (closed gap) or back out of the
        series with the counter returning to the reading before it (open gap). Returns None when done, else why it cannot be:
        `counter_events` (the next report was a reset / jump / rebase), `counter_changed` (the counter moved on in a way that no longer
        matches), `missing`. Never a partial change (one transaction)."""
        with self.db.connection(label="energy.manual_undo", durable=True) as conn:
            mid = self._mid(conn, ext_id, create=False)
            return "missing" if mid is None else self._undo_manual(conn, mid, ts=ts, raw_wh=raw_wh, epoch_lo=epoch_lo, epoch_hi=epoch_hi, tz=tz, tail=tail)

    def _undo_manual(self, conn: sqlite3.Connection, mid: int, *, ts: int, raw_wh: int, epoch_lo: int, epoch_hi: int | None, tz: ZoneInfo, tail: Tail | None) -> str | None:
        row = conn.execute("SELECT value_wh, flags FROM readings WHERE meter_id = ? AND ts = ?", (mid, ts)).fetchone()
        if row is None or not int(row["flags"]) & ec.F_MANUAL_READING or int(row["value_wh"]) != raw_wh:
            return "missing"
        prev, nxt = self._neighbours(conn, mid, ts, epoch_lo, epoch_hi)
        deltas: dict[int, list[int]] = {}
        if prev is None and nxt is not None:  # a head-gap reading (before the counter's first reading): take its energy back out
            t1, v1 = int(nxt["ts"]), int(nxt["value_wh"])
            # R6MT-02: a head gap that ended at the first MEASURED bucket (raw readings pruned) is taken back over the same span - the
            # head's own buckets are marked manual, so the first non-manual covered data are where it ended
            first = self._first_measured(conn, mid, ts, t1, epoch_lo, tz, skip_manual=True)
            if first is not None and first > ts:
                t1, v1 = first, self._counter_at(conn, mid, first, (t1, v1), tz)
            if v1 < raw_wh:
                return "counter_changed"
            self._split(ts, t1, v1 - raw_wh, -1, deltas, covered=True)
            self._shift(conn, mid, deltas, tz, ec.Q_MEASURED, tail)
            self._drop_empty(conn, mid, deltas, tz)
            conn.execute("DELETE FROM readings WHERE meter_id = ? AND ts = ?", (mid, ts))
            return None
        if prev is None:
            return "counter_changed"
        t0, v0 = int(prev["ts"]), int(prev["value_wh"])
        if nxt is None:
            cur = self._cursor(conn, mid)
            if cur is None or cur["last_ts"] != ts or cur["held_ts"] is not None:
                return "counter_changed"
            self._split(t0, ts, raw_wh - v0, -1, deltas, covered=True)
            conn.execute("UPDATE cursor SET last_ts = ?, last_value_wh = ?, stored_ts = ?, stored_value_wh = ? WHERE meter_id = ?", (t0, v0, t0, v0, mid))
        else:
            t1, v1 = int(nxt["ts"]), int(nxt["value_wh"])
            if int(nxt["flags"]) & ~LINEAR_OK:
                return "counter_events"
            if not v0 <= raw_wh <= v1:
                return "counter_changed"
            self._split(t0, ts, raw_wh - v0, -1, deltas, covered=False)
            self._split(ts, t1, v1 - raw_wh, -1, deltas, covered=False)
            self._split(t0, t1, v1 - v0, 1, deltas, covered=False)
        self._shift(conn, mid, deltas, tz, ec.Q_MEASURED, tail)
        self._drop_empty(conn, mid, deltas, tz)
        conn.execute("DELETE FROM readings WHERE meter_id = ? AND ts = ?", (mid, ts))
        return None

    @staticmethod
    def _drop_empty(conn: sqlite3.Connection, mid: int, deltas: dict[int, list[int]], tz: ZoneInfo) -> None:
        """An open (or head) gap taken back leaves empty rows: remove them, as if the reading had never been typed."""
        if not deltas:
            return
        lo_b, hi_b = min(deltas), max(deltas) + BUCKET_S
        conn.execute("DELETE FROM intervals WHERE meter_id = ? AND bucket >= ? AND bucket < ? AND wh = 0 AND covered_s = 0", (mid, lo_b, hi_b))
        conn.execute("DELETE FROM daily WHERE meter_id = ? AND date >= ? AND date <= ? AND wh = 0 AND covered_s = 0",
                     (mid, local_date(lo_b, tz).isoformat(), local_date(hi_b, tz).isoformat()))

    # ------------------------------------------------------------------ reading

    def cursor_info(self, ext_ids: Iterable[str]) -> dict[str, CursorInfo]:
        out: dict[str, CursorInfo] = {}
        with self.db.connection(mode="read", label="energy.cursor") as conn:
            for ext in ext_ids:
                mid = self._mid(conn, ext, create=False)
                row = self._cursor(conn, mid) if mid is not None else None
                if row is None:
                    continue
                # METER-FALSE-READING-2790: a held reading may be false; what is shown then, and since when, is ec.reported's answer
                held = row["held_ts"] is not None
                seen = ec.reported(ec.CounterState(row["last_ts"], row["last_value_wh"], row["held_ts"], row["held_value_wh"])) if held else (row["seen_ts"], row["seen_value_wh"])
                typed = (held or row["seen_ts"] != row["last_ts"]) and conn.execute(
                    "SELECT 1 FROM readings WHERE meter_id = ? AND ts = ? AND flags & ?", (mid, row["last_ts"], ec.F_MANUAL)).fetchone() is not None
                until, last = (None, None) if row["held_kind"] != "down" else self._waits(conn, mid, row)
                out[ext] = CursorInfo(*seen, row["last_ts"], row["last_value_wh"], bool(row["unavailable"]), row["epoch_id"], held, row["held_ts"], row["held_value_wh"],
                                      waits_until=until, waits_seen=last, typed=typed)
        return out

    def _waits(self, conn: sqlite3.Connection, mid: int, cur: sqlite3.Row) -> tuple[int | None, int | None]:
        """(until when old reports wait, when the last one came); (None, None) when the held number is something else."""
        if conn.execute("SELECT 1 FROM readings WHERE meter_id = ? AND ts > ? AND (flags & ?) != 0 LIMIT 1", (mid, cur["held_ts"], ec.F_OLD)).fetchone() is None:
            return None, None
        state = ec.CounterState(cur["last_ts"], cur["last_value_wh"], cur["held_ts"], cur["held_value_wh"], "down", cur["last_reset"])
        state = self._remembered(conn, mid, state, False, self.profile.most)
        until = ec.waits_until(state)
        return (None, None) if until is None or state.old is None else (until, state.old[0])

    def consumption(self, ext_id: str, start: int, end: int, *, tz: ZoneInfo, interval_floor: int | None, split: SplitAt | None = None) -> dict[str, Any]:
        """Energy in [start, end): intervals while the whole range is within the quarter-hour retention (`interval_floor`
        = the oldest bucket start still kept, None = everything kept), daily totals otherwise (local-midnight edges only).
        `wh` None = nothing known at all. Edge buckets are prorated by time."""
        with self.reading(tz=tz, interval_floor=interval_floor, split=split) as read:
            return read(ext_id, start, end)

    @contextlib.contextmanager
    def reading(self, *, tz: ZoneInfo, interval_floor: int | None, split: SplitAt | None = None) -> Iterator[Callable[[str, int, int], dict[str, Any]]]:
        """METER-READ-SPEED-2790: `consumption` for as many meters and windows as the caller asks, on one connection and as of one moment
        (opening one for each question was most of the time of a page with a hundred meters). `split`: the instants a meter passed on to
        another customer (TURNOVER-HOUR-AND-CARD-2800). `prune` keeps the quarter hours of those days, so a window may begin or end inside one."""
        with self.db.connection(mode="read", label="energy.consumption") as conn:
            def read(ext_id: str, start: int, end: int) -> dict[str, Any]:
                total = max(0, end - start)
                mid = self._mid(conn, ext_id, create=False)
                if mid is None or total == 0:
                    return {"wh": None, "covered_s": 0, "total_s": total, "source": "intervals"}
                if interval_floor is None or start >= interval_floor:
                    return self._fill_restored_days(conn, mid, start, end, tz, self._from_intervals(conn, mid, start, end))
                return self._from_daily(conn, mid, start, end, tz, lambda: {local_date(at, tz) for at in split(ext_id)} if split else set())

            yield read

    @staticmethod
    def _fill_restored_days(conn: sqlite3.Connection, mid: int, start: int, end: int, tz: ZoneInfo, res: dict[str, Any]) -> dict[str, Any]:
        """FIX-CU5-2573 (review CU5-04): a whole local day inside [start, end) that has NO quarter-hour row but a daily total (a restore
        from an archive without the history file carries the daily totals only) is counted from that total - before, the open period
        after such a restore was billed only from the restore on. `restored_days` says how many days came from the totals."""
        if res.get("covered_s", 0) >= res.get("total_s", 0):
            return res
        d = local_date(start, tz)
        if day_bounds(d, tz)[0] != start:
            d += dt.timedelta(days=1)
        last = local_date(end, tz)
        if d >= last:
            return res
        daily = conn.execute("SELECT date, wh, covered_s FROM daily WHERE meter_id = ? AND date >= ? AND date < ? AND covered_s > 0",
                             (mid, d.isoformat(), last.isoformat())).fetchall()
        if not daily:
            return res
        add_wh = add_cov = n = 0
        for r in daily:
            a, b = day_bounds(dt.date.fromisoformat(r["date"]), tz)
            if a < start or b > end or conn.execute("SELECT 1 FROM intervals WHERE meter_id = ? AND bucket >= ? AND bucket < ? LIMIT 1", (mid, a, b)).fetchone():
                continue  # a day with quarter-hour data of its own is counted from those
            add_wh += int(r["wh"])
            add_cov += int(r["covered_s"])
            n += 1
        if not n:
            return res
        out = dict(res)
        out["wh"] = (res["wh"] or 0) + add_wh
        out["covered_s"] = min(res.get("covered_s", 0) + add_cov, res["total_s"])
        out["restored_days"] = n
        return out

    def consumption_windows(self, ext_id: str, windows: Sequence[tuple[int, int]]) -> list[dict[str, Any]]:
        """EL5: `consumption` from the quarter-hour buckets for many windows with ONE read (a time-of-use bill asks for a few
        hundred band segments per meter). Same arithmetic as `_from_intervals` per window; the caller guarantees that every
        window is inside the quarter-hour retention."""
        if not windows:
            return []
        lo = min(a for a, _ in windows)
        hi = max(b for _, b in windows)
        with self.db.connection(mode="read", label="energy.consumption_windows") as conn:
            mid = self._mid(conn, ext_id, create=False)
            if mid is None:
                return [{"wh": None, "covered_s": 0, "total_s": max(0, b - a), "source": "intervals"} for a, b in windows]
            rows = conn.execute("SELECT bucket, wh, covered_s FROM intervals WHERE meter_id = ? AND bucket >= ? AND bucket < ? ORDER BY bucket",
                                (mid, lo - (lo % BUCKET_S), hi)).fetchall()
        buckets = [r["bucket"] for r in rows]
        out: list[dict[str, Any]] = []
        for a, b in windows:
            total = max(0, b - a)
            if total == 0:
                out.append({"wh": None, "covered_s": 0, "total_s": 0, "source": "intervals"})
                continue
            i = bisect.bisect_left(buckets, a - (a % BUCKET_S))
            out.append(self._sum_rows(rows, i, a, b))
        return out

    @staticmethod
    def _sum_rows(rows: Sequence[sqlite3.Row], i: int, start: int, end: int, whole_wh: int = 0, whole_cov: int = 0) -> dict[str, Any]:
        """`whole_*`: the buckets that lie inside the window from end to end, when they were summed already and are not in `rows`."""
        wh_num = whole_wh * BUCKET_S
        cov = whole_cov
        while i < len(rows) and rows[i]["bucket"] < end:
            r = rows[i]
            i += 1
            b = r["bucket"]
            ov = min(end, b + BUCKET_S) - max(start, b)
            if ov <= 0:
                continue
            wh_num += r["wh"] * ov
            cov += r["covered_s"] if ov == BUCKET_S else round(r["covered_s"] * ov / BUCKET_S)
        total = end - start
        if cov == 0:
            return {"wh": None, "covered_s": 0, "total_s": total, "source": "intervals"}
        return {"wh": int(round(wh_num / BUCKET_S)), "covered_s": min(cov, total), "total_s": total, "source": "intervals"}

    def _from_intervals(self, conn: sqlite3.Connection, mid: int, start: int, end: int) -> dict[str, Any]:
        """METER-READ-SPEED-2790: SQLite adds the whole buckets (integers, so the sum is exact), only the one or two at the edges are read as rows."""
        first, last = start - (start % BUCKET_S), end - BUCKET_S  # a bucket after `last` ends after the window
        whole = conn.execute("SELECT SUM(wh), SUM(covered_s) FROM intervals WHERE meter_id = ? AND bucket >= ? AND bucket <= ?", (mid, start, last)).fetchone()
        edges = conn.execute("""SELECT bucket, wh, covered_s FROM intervals WHERE meter_id = ? AND bucket >= ? AND bucket < ?
                                UNION ALL SELECT bucket, wh, covered_s FROM intervals WHERE meter_id = ? AND bucket >= ? AND bucket > ? AND bucket < ?""",
                             (mid, first, start, mid, start, last, end)).fetchall()
        return self._sum_rows(edges, 0, start, end, whole[0] or 0, whole[1] or 0)  # exact numerators for the edge buckets (x BUCKET_S), prorated by time

    def _from_daily(self, conn: sqlite3.Connection, mid: int, start: int, end: int, tz: ZoneInfo, kept: Callable[[], set[dt.date]] = set) -> dict[str, Any]:
        a, b, parts = start, end, []
        first = day_bounds(local_date(start, tz), tz)
        if first[0] != start:
            a = min(end, first[1])
            parts.append((first, start, a))
        last = day_bounds(local_date(end, tz), tz)
        if b > a and last[0] != end:
            b = last[0]
            parts.append((last, b, end))
        rows = conn.execute("SELECT wh, covered_s FROM daily WHERE meter_id = ? AND date >= ? AND date < ?",
                            (mid, local_date(a, tz).isoformat(), local_date(b, tz).isoformat())).fetchall() if b > a else []
        rows += [self._of_a_kept_day(conn, mid, day, x, y, tz, kept()) for day, x, y in parts]
        cov = sum(r["covered_s"] for r in rows)
        wh = sum(r["wh"] or 0 for r in rows)
        return {"wh": wh if rows and cov else None, "covered_s": cov, "total_s": end - start, "source": "daily"}

    def _of_a_kept_day(self, conn: sqlite3.Connection, mid: int, day: tuple[int, int], start: int, end: int, tz: ZoneInfo, kept: set[dt.date]) -> dict[str, Any]:
        """A part of an old day. Only a day whose quarter hours were kept can be cut, and one that has a total without them (an archive that had
        no quarter hours was restored) cannot: what is not known is never counted as nothing."""
        date = local_date(day[0], tz)
        if date not in kept:
            raise ValueError("edge_not_day_aligned")
        part = self._from_intervals(conn, mid, start, end)
        if not conn.execute("SELECT 1 FROM intervals WHERE meter_id = ? AND bucket >= ? AND bucket < ? LIMIT 1", (mid, *day)).fetchone() and \
                conn.execute("SELECT 1 FROM daily WHERE meter_id = ? AND date = ? AND covered_s > 0", (mid, date.isoformat())).fetchone():
            raise ValueError("edge_not_day_aligned")
        return part

    def daily(self, ext_id: str, start: dt.date, end: dt.date) -> dict[dt.date, tuple[int, int, int]]:
        """{local date: (wh, covered_s, day_s)} for start <= date < end (only dates with a row)."""
        return self.daily_many([ext_id], start, end)[ext_id]

    def daily_many(self, ext_ids: Iterable[str], start: dt.date, end: dt.date) -> dict[str, dict[dt.date, tuple[int, int, int]]]:
        """`daily` of each of these meters, in one opening of the store (CUSTOMERS-SPEED-2790)."""
        out: dict[str, dict[dt.date, tuple[int, int, int]]] = {}
        with self.db.connection(mode="read", label="energy.daily") as conn:
            for ext in ext_ids:
                rows = conn.execute("SELECT date, wh, covered_s, day_s FROM daily WHERE meter_id = ? AND date >= ? AND date < ? ORDER BY date",
                                    (self._mid(conn, ext, create=False), start.isoformat(), end.isoformat())).fetchall()
                out[ext] = {dt.date.fromisoformat(r["date"]): (r["wh"], r["covered_s"], r["day_s"]) for r in rows}
        return out

    def first_daily(self, ext_id: str) -> dt.date | None:
        with self.db.connection(mode="read", label="energy.first_daily") as conn:
            mid = self._mid(conn, ext_id, create=False)
            if mid is None:
                return None
            row = conn.execute("SELECT MIN(date) FROM daily WHERE meter_id = ? AND covered_s > 0", (mid,)).fetchone()
        return dt.date.fromisoformat(row[0]) if row and row[0] else None

    def intervals(self, ext_id: str, start: int, end: int) -> list[tuple[int, int, int, int]]:
        """[(bucket, wh, covered_s, quality)] with start <= bucket < end."""
        with self.db.connection(mode="read", label="energy.intervals") as conn:
            mid = self._mid(conn, ext_id, create=False)
            if mid is None:
                return []
            rows = conn.execute("SELECT bucket, wh, covered_s, quality FROM intervals WHERE meter_id = ? AND bucket >= ? AND bucket < ? ORDER BY bucket",
                                (mid, start, end)).fetchall()
        return [(r[0], r[1], r[2], r[3]) for r in rows]

    def hours(self, ext_ids: Iterable[str], start: int, end: int) -> dict[str, dict[int, int]]:
        """METER-TOTALS-2790: {meter: {hour: Wh}} of the hours that begin at `start`, added by the database; an hour nothing was read in is not there."""
        out: dict[str, dict[int, int]] = {}
        with self.db.connection(mode="read", label="energy.hours") as conn:
            for ext in ext_ids:
                mid = self._mid(conn, ext, create=False)
                out[ext] = {} if mid is None else {r[0]: r[1] for r in conn.execute(
                    """SELECT bucket - (bucket - ?) % 3600 AS hour, SUM(wh) FROM intervals WHERE meter_id = ? AND bucket >= ? AND bucket < ? AND covered_s > 0
                       GROUP BY hour ORDER BY hour""", (start, mid, start, end)).fetchall()}
        return out

    def hours_covered(self, ext_ids: Iterable[str], start: int, end: int) -> dict[str, dict[int, int]]:
        """VIRTUAL-METER-2810: {meter: {hour: seconds}} beside `hours`: how much of each hour is measured time."""
        out: dict[str, dict[int, int]] = {}
        with self.db.connection(mode="read", label="energy.hours_covered") as conn:
            for ext in ext_ids:
                mid = self._mid(conn, ext, create=False)
                out[ext] = {} if mid is None else {r[0]: r[1] for r in conn.execute(
                    """SELECT bucket - (bucket - ?) % 3600 AS hour, SUM(covered_s) FROM intervals WHERE meter_id = ? AND bucket >= ? AND bucket < ? AND covered_s > 0
                       GROUP BY hour ORDER BY hour""", (start, mid, start, end)).fetchall()}
        return out

    def readings(self, ext_id: str, start: int, end: int, limit: int = 500) -> list[tuple[int, int, int]]:
        with self.db.connection(mode="read", label="energy.readings") as conn:
            mid = self._mid(conn, ext_id, create=False)
            if mid is None:
                return []
            rows = conn.execute("SELECT ts, value_wh, flags FROM readings WHERE meter_id = ? AND ts >= ? AND ts < ? ORDER BY ts LIMIT ?",
                                (mid, start, end, limit)).fetchall()
        return [(r[0], r[1], r[2]) for r in rows]

    def events(self, ext_id: str, start: int, end: int) -> list[tuple[int, int, int]]:
        """Raw rows inside [start, end) that carry an event flag: [(ts, value_wh, flags)]. A counter that began again did so before the reading that was
        held, so its row is told at the second before that one, with what it showed, whenever it was confirmed (METER-LEVEL-MEMORY-2800)."""
        return self.events_many([ext_id], start, end)[ext_id]

    def events_many(self, ext_ids: Iterable[str], start: int, end: int) -> dict[str, list[tuple[int, int, int]]]:
        """`events` of each of these meters, in one opening of the store (CUSTOMERS-SPEED-2790)."""
        with self.db.connection(mode="read", label="energy.events") as conn:
            return {ext: self._events(conn, ext, start, end) for ext in ext_ids}

    def marks_many(self, ext_ids: Iterable[str], start: int, end: int) -> dict[str, tuple[list[tuple[int, int, int]], list[tuple[int, int, int, int | None]]]]:
        """`events` and `steps` of each of these meters, in one opening of the store, however many they are."""
        with self.db.connection(mode="read", label="energy.marks") as conn:
            return {ext: (self._events(conn, ext, start, end), self._steps(conn, ext, start, end)) for ext in ext_ids}

    def _events(self, conn: sqlite3.Connection, ext_id: str, start: int, end: int) -> list[tuple[int, int, int]]:
        mid = self._mid(conn, ext_id, create=False)
        rows = [(r[0], r[1], r[2]) for r in conn.execute(
            """SELECT ts, value_wh, flags FROM readings WHERE meter_id = ? AND ts >= ? AND (flags & ?) != 0
                 AND ts <= COALESCE((SELECT MIN(ts) FROM readings WHERE meter_id = ? AND ts >= ? AND (flags & ?) = 0), ?) ORDER BY ts""",
            (mid, start, EVENT_FLAGS, mid, end, NOT_ACCEPTED, end)).fetchall()]  # the first accepted one after the end confirms what was held at the end
        if mid is not None and (undone := self._undone(conn, mid, [r for r in rows if r[2] & ec.F_RETURNED])):
            rows = [r for r in rows if not (r[2] & (ec.F_RESET | ec.F_REBASE | ec.F_JUMP_ACCEPTED) and any(a < r[0] < b for a, b, _over, _level in undone))]
        for i, (ts, value, flags) in enumerate(rows):  # what was held may be a jump that has nothing to do with it: 2.78 believed a restart at once
            if flags & ec.F_RESET and not flags & (ec.F_LAST_RESET | ec.F_MANUAL) and (h := self._was_held(conn, mid, ts)) is not None and h[1] <= value:
                rows[i] = (h[0] - 1, h[1], flags)
        return sorted(r for r in rows if start <= r[0] < end)

    def _was_held(self, conn: sqlite3.Connection, mid: int | None, ts: int) -> tuple[int, int] | None:
        """(when it came first, what it showed) of the reading that was held when the one at `ts` decided; None when nothing was."""
        found: tuple[int, int] | None = None
        for r in conn.execute("SELECT ts, value_wh, flags FROM readings WHERE meter_id = ? AND ts < ? ORDER BY ts DESC", (mid, ts)):
            if r["flags"] & ec.F_OLD and r["flags"] & ec.F_NOISE:
                continue  # it waited with the held one before it
            if not r["flags"] & ec.F_GLITCH or (found is not None and r["value_wh"] != found[1]):
                break
            found = (r["ts"], r["value_wh"])
        return found

    def steps(self, ext_id: str, start: int, end: int) -> list[tuple[int, int, int, int | None]]:
        """METER-FALSE-READING-2790: the jumps that were counted and the rebases inside [start, end): [(ts, flags, the accepted value before, the held
        value that a later reading confirmed)]. The energy of a jump ends with the held reading, so `ts` is the second before it, whenever it was
        confirmed. The value is None, and `ts` the confirming reading, when no held reading is kept. A counter that began again while a jump was waiting
        that the meter can have measured takes the answer with it: that jump is here too, as one that was not counted. So is a held reading that was
        dropped and can have been a counter that began again (METER-LEVEL-MEMORY-2800). Steps that a later reading showed to be false are not here; what
        they added beyond what the counter measured is, at that reading."""
        with self.db.connection(mode="read", label="energy.steps") as conn:
            return self._steps(conn, ext_id, start, end)

    def _steps(self, conn: sqlite3.Connection, ext_id: str, start: int, end: int) -> list[tuple[int, int, int, int | None]]:
        mid = self._mid(conn, ext_id, create=False)
        if mid is None:
            return []
        last = "(SELECT {} FROM readings x WHERE x.meter_id = r.meter_id AND x.ts < r.ts AND (x.flags & {}) = 0 ORDER BY x.ts DESC LIMIT 1)"
        found = conn.execute(
            f"""SELECT r.ts, r.value_wh, r.flags, {last.format("x.ts", NOT_ACCEPTED)} AS t0, {last.format("x.value_wh", NOT_ACCEPTED)} AS p
                FROM readings r WHERE r.meter_id = ? AND r.ts >= ? AND (r.flags & ?) != 0
                  AND r.ts <= COALESCE((SELECT MIN(ts) FROM readings WHERE meter_id = r.meter_id AND ts >= ? AND (flags & ?) = 0), ?) ORDER BY r.ts""",
            (mid, start, ec.F_JUMP_ACCEPTED | ec.F_REBASE | ec.F_RESET | ec.F_MAYBE_RESET | ec.F_RETURNED, end, NOT_ACCEPTED, end)).fetchall()  # the first accepted one after the end confirms what was held at the end
        undone = self._undone(conn, mid, [(r["ts"], r["value_wh"], r["flags"]) for r in found if r["flags"] & ec.F_RETURNED])
        rows = [(r, self._was_held(conn, mid, r["ts"])) for r in found if r["t0"] is not None and not any(a < r["ts"] <= b for a, b, _over, _level in undone)]
        out = [(ts - 1, ec.F_RETURNED, wh, None) for _then, ts, wh, _level in undone if wh]  # counted before the reading that was back
        out += [(ts - 1, ec.F_MAYBE_RESET, level, 0) for _then, ts, _wh, level in undone if level is not None]
        out += [(h[0] - 1, r["flags"], r["p"], h[1]) if h is not None else (r["ts"], r["flags"], r["p"], None) for r, h in rows if not r["flags"] & ec.F_RESET]
        for r, h in rows:
            if r["flags"] & (ec.F_RESET | ec.F_REBASE) and not r["flags"] & ec.F_MANUAL and not (r["flags"] & ec.F_REBASE and h is not None and h[1] > r["p"]) and (up := conn.execute(
                    """SELECT ts, value_wh FROM readings WHERE meter_id = ? AND ts > ? AND ts < ? AND (flags & ?) != 0 AND value_wh > ?
                         AND ((flags & ?) != 0 OR value_wh <= ?) ORDER BY value_wh DESC LIMIT 1""",
                    (mid, r["t0"], r["ts"], ec.F_GLITCH, r["p"], ec.F_POSSIBLE, int(r["p"] * (1 + ec.JUMP_FRACTION)))).fetchone()) is not None:
                out.append((up["ts"] - 1, ec.F_REBASE, r["p"], up["value_wh"]))
        return sorted(x for x in out if start <= x[0] < end)

    def returns(self, ext_id: str, since: int) -> list[tuple[int, int, int]]:
        """METER-LEVEL-MEMORY-2800: each time after `since` that the counter was back at its level after false numbers: [(when that level was last read, the
        second before it was back, what they added beyond what the counter measured)]. Whatever was counted between the two is in that sum."""
        with self.db.connection(mode="read", label="energy.returns") as conn:
            mid = self._mid(conn, ext_id, create=False)
            back = [] if mid is None else conn.execute("SELECT ts, value_wh, flags FROM readings WHERE meter_id = ? AND ts > ? AND (flags & ?) != 0 ORDER BY ts", (mid, since, ec.F_RETURNED)).fetchall()
            return [(then, ts - 1, wh) for then, ts, wh, _level in self._undone(conn, mid, [tuple(r) for r in back])] if mid is not None else []

    def odd_steps(self, ext_id: str, start: int, end: int, limit: float | None = None) -> list[tuple[int, str, int | None]]:
        """BILL-SAME-DAYS-WARN-2800: what was not an ordinary reading and touches (start, end), oldest first: [(ts, kind, amount)]. Only what the counter
        rules wrote on the readings, so only while these are kept: jump (counted), uncounted (a jump that was not), reset (the counter began again: what
        it shows since), level_down (a lower level that stayed: by how much), held (waits for the next reading; None when it is lower), maybe_reset (dropped,
        and this is missing if the counter began again), overcounted (what false numbers added before the counter was back at its level; when that was after
        `end`, false_part of the same time is how much of it is before `end`), old_numbers (lower ones came that were taken for old reports, and were not
        counted: `_old_numbers`, with the `limit` of the meter in kW). A restart that the source announces and a meter that was replaced are ordinary."""
        with self.db.connection(mode="read", label="energy.odd_steps") as conn:
            mid = self._mid(conn, ext_id, create=False)
            if mid is None:
                return []
            after = conn.execute("SELECT MIN(ts) FROM readings WHERE meter_id = ? AND ts >= ? AND (flags & ?) = 0", (mid, end, NOT_ACCEPTED)).fetchone()[0]
            cur = self._cursor(conn, mid)
        last = end if after is None else after + 1  # the first reading after the end still counts time before it
        ordinary = ec.F_MANUAL | ec.F_LAST_RESET
        out: list[tuple[int, str, int | None]] = [(ts, "reset", value) for ts, value, flags in self.events(ext_id, start + 1, last) if flags & ec.F_RESET and not flags & ordinary]
        for ts, flags, p, held in self.steps(ext_id, start, last):  # the second before the reading that jumped, whenever it was confirmed
            if not flags & ordinary and (held is not None or ts > start):
                kind, up = ec.step_event(flags, p, held)
                out.append((ts, "jump", up) if kind == "jump_accepted" else (ts, "uncounted", up) if up and kind == "rebase" else (ts, kind, up) if kind in (*ec.DOUBTS, "level_down") else (ts, "reset", 0))
        if cur is not None and cur["held_ts"] is not None and cur["last_ts"] < end and cur["held_ts"] > start:
            up = cur["held_value_wh"] - cur["last_value_wh"]
            out.append((cur["held_ts"], "held", up if up > 0 else None))
        out += self._false_part(mid, start, end, last)
        held = [ts for ts, kind, up in out if kind == "held" and up is None]
        out += [(max(start, ts), "old_numbers", up) for ts, up in self._old_numbers(mid, start, last, limit) if not any(h > ts for h in held)]
        return sorted(out, key=lambda x: x[0])

    def _old_numbers(self, mid: int, start: int, last: int, limit: float | None) -> list[tuple[int, int | None]]:
        """METER-REPLAY-2820: the times that touch (start, last) in which numbers waited as old reports and were not counted: [(the second before the first of
        them, amount)]. 2.81 believed each fall at once, and a bill that waited for a person then waits now. The amount is None where it said that the counter fell:
        the numbers climbed to the level by themselves, or the counter was not back yet. Otherwise it is what 2.81 counted twice, all the falls together, and said
        when the counter was back; also when a lower number within a week was what brought it back. 0: the bill begins after the last fall, and nothing was said.
        Not of a counter that fell after all: that is told as such."""
        out: list[tuple[int, int | None]] = []
        with self.db.connection(mode="read", label="energy.old_numbers") as conn:
            for run in self._old_runs(conn, mid, start - ec.REMEMBER_S, last, limit):
                if run.fell:
                    continue
                if (run.then is None or run.then > start) and run.first <= last:
                    if run.back and run.then is not None and run.then <= last:
                        out.append((run.first - 1, run.twice))
                    elif any(start < ts <= last for ts in run.falls):
                        out.append((run.first - 1, None))
                    else:  # the bill begins among them
                        out.append(((last if run.then is None else min(last, run.then)) - 1, 0))
                if run.then is None or run.back:
                    continue
                top = run.level
                for ts, value in conn.execute("SELECT ts, value_wh FROM readings WHERE meter_id = ? AND ts >= ? AND ts <= ? ORDER BY ts", (mid, run.then, min(last, run.before + ec.REMEMBER_S))):
                    if run.level <= value < top:
                        out += [(ts - 1, run.twice + top - value)] if ts > start else []
                        break
                    top = max(top, value)
        return out

    def _old_runs(self, conn: sqlite3.Connection, mid: int, since: int, last: int, limit: float | None) -> list[_OldRun]:
        """The times in (since, last) in which numbers waited as old reports, the oldest first. `limit`: of the meter, kW; None: the counter was never `back`."""
        out: list[_OldRun] = []
        while (ts := conn.execute("SELECT MIN(ts) FROM readings WHERE meter_id = ? AND ts > ? AND ts <= ? AND (flags & ?) = ?", (mid, since, last, OLD, OLD)).fetchone()[0]) is not None:
            before = conn.execute("SELECT MAX(ts) FROM readings WHERE meter_id = ? AND ts < ? AND (flags & ?) = 0", (mid, ts, NOT_ACCEPTED)).fetchone()[0]
            then = conn.execute("SELECT MIN(ts) FROM readings WHERE meter_id = ? AND ts > ? AND (flags & ?) = 0", (mid, ts, NOT_ACCEPTED)).fetchone()[0]
            rows = conn.execute("SELECT ts, value_wh, flags FROM readings WHERE meter_id = ? AND ts >= ? AND ts <= ? ORDER BY ts", (mid, before or 0, 2**62 if then is None else then)).fetchall()
            falls = [(b["ts"], a["value_wh"] - b["value_wh"]) for a, b in zip(rows, rows[1:], strict=False) if b["value_wh"] < a["value_wh"]]
            back = then is not None and limit is not None and rows[-1]["value_wh"] - rows[-2]["value_wh"] > ec.cap_wh(limit, rows[-2]["ts"], then, self.profile)
            out.append(_OldRun(rows[0]["ts"], rows[0]["value_wh"], falls[0][0] if falls else ts, tuple(t for t, _n in falls), then, back, then is not None and bool(rows[-1]["flags"] & ec.F_REBASE), sum(n for _ts, n in falls)))
            if then is None:
                break
            since = then
        return out

    def _false_part(self, mid: int, start: int, end: int, last: int) -> list[tuple[int, str, int]]:
        """METER-REPLAY-2820: the bill that has only a part of false numbers: [(the second before the counter was back, false_part, how much of what they added is in
        [start, end))]. The steps say it where the counter was back, and nothing in the bill before that. The part is what was counted then beyond what the counter
        shows for the whole time, spread evenly; when that says nothing, no more than all that was
        counted then. A bill that ended before the first false number has none of it."""
        out = []
        with self.db.connection(mode="read", label="energy.false_part") as conn:
            back = conn.execute("SELECT ts, value_wh, flags FROM readings WHERE meter_id = ? AND ts > ? AND ts <= ? AND (flags & ?) != 0 ORDER BY ts",
                                (mid, start, last + ec.REMEMBER_S, ec.F_RETURNED)).fetchall()
            undone = [x[:3] for x in self._undone(conn, mid, [tuple(r) for r in back])]
            found = [x for x in undone if x[1] - 1 >= end]
            found += [x for x in self._climbed_back(conn, mid, start) if not any(then < x[1] and x[0] < at for then, at, _over in undone)]
            for i, (then, at, over) in enumerate(found):
                if any(p <= then and at <= q and (j < i or (p, q) != (then, at)) for j, (p, q, _over) in enumerate(found)):
                    continue  # it is in the amount of the longer one
                first = conn.execute("SELECT MIN(ts) FROM readings WHERE meter_id = ? AND ts > ?", (mid, then)).fetchone()[0]
                if first >= end:
                    continue
                a = max(start, then)
                here = self._counted(conn, mid, a, end)
                part = round(here - (self._counted(conn, mid, then, at) - over) * (end - a) / (at - then))
                part = min(over, part if part > 0 else round(here))
                if part > 0:
                    out.append((at - 1, "false_part", part))
        return out

    def _climbed_back(self, conn: sqlite3.Connection, mid: int, start: int) -> list[tuple[int, int, int]]:
        """The falls before `start` after which the counter climbed to the level it fell from within a week, more than twice as fast as the meter is, and was not
        there yet at `start`: [(the last reading before the fall, the reading at the level, what was counted between them beyond what the counter shows)]. They are
        probably old readings that were sent once more: numbers of that week, so a fall by more than the meter counted in it is none. The bill with the fall asks
        about it (`level_down`); this is for the one after it."""
        out = []
        good = f"meter_id = ? AND (flags & {NOT_ACCEPTED}) = 0"
        falls = conn.execute("SELECT ts, value_wh FROM readings WHERE meter_id = ? AND ts > ? AND ts <= ? AND (flags & ?) != 0 AND (flags & ?) = 0 ORDER BY ts",
                             (mid, start - ec.REMEMBER_S, start + ec.REMEMBER_S, ec.F_REBASE, ec.F_MANUAL | ec.F_LAST_RESET)).fetchall()
        for ts, value in falls:
            p = conn.execute(f"SELECT ts, value_wh FROM readings WHERE {good} AND ts < ? ORDER BY ts DESC LIMIT 1", (mid, ts)).fetchone()
            low, low_value = self._was_held(conn, mid, ts) or (ts, value)
            if p is None or p["ts"] >= start or low >= start or low_value >= p["value_wh"] or value >= p["value_wh"]:
                continue
            b = conn.execute(f"SELECT ts, value_wh FROM readings WHERE {good} AND ts > ? AND ts <= ? AND value_wh >= ? ORDER BY ts LIMIT 1",
                             (mid, ts, p["ts"] + ec.REMEMBER_S, p["value_wh"])).fetchone()
            first = conn.execute("SELECT MIN(ts) FROM readings WHERE meter_id = ? AND ts >= ?", (mid, p["ts"] - ec.REMEMBER_S)).fetchone()[0]
            if b is None or b["ts"] <= start or first >= p["ts"]:
                continue
            used = self._counted(conn, mid, first, p["ts"])
            if p["value_wh"] - low_value <= used and (b["value_wh"] - low_value) * (p["ts"] - first) > 2 * used * (b["ts"] - low):
                out.append((p["ts"], b["ts"], max(0, round(self._counted(conn, mid, p["ts"], b["ts"])) - (b["value_wh"] - p["value_wh"]))))
        return out

    @staticmethod
    def _counted(conn: sqlite3.Connection, mid: int, start: int, end: int) -> float:
        """What was counted in [start, end); of a quarter of an hour that is cut, its part."""
        rows = conn.execute("SELECT bucket, wh FROM intervals WHERE meter_id = ? AND bucket > ? AND bucket < ?", (mid, start - BUCKET_S, end)).fetchall()
        return sum(wh * (min(end, b + BUCKET_S) - max(start, b)) / BUCKET_S for b, wh in rows)

    def as_2810(self, ext_id: str, start: int, end: int, limit: float) -> EnergyStore | None:
        """METER-REPLAY-2820: what 2.81.0 made of the readings around (start, end), to ask it whether a bill waits: the same readings, in memory, with the marks of
        a counter that takes no number for an old one. None when none was taken for one: without them the rules of the counter are those of 2.81.0
        (tests/test_stops_as_2810_2820.py). What a counter remembers is a week old at most, so it begins two weeks before `start`. `limit`: of the meter, kW."""
        first, last = start - 2 * ec.REMEMBER_S, end + ec.REMEMBER_S
        good = f"meter_id = ? AND (flags & {NOT_ACCEPTED}) = 0"
        with self.db.connection(mode="read", label="energy.as_2810") as conn:
            mid = self._mid(conn, ext_id, create=False)
            if mid is None or conn.execute("SELECT 1 FROM readings WHERE meter_id = ? AND ts >= ? AND ts <= ? AND (flags & ?) = ? LIMIT 1", (mid, first, last, OLD, OLD)).fetchone() is None:
                return None
            begin = conn.execute(f"SELECT ts, value_wh FROM readings WHERE {good} AND ts < ? ORDER BY ts DESC LIMIT 1", (mid, first)).fetchone()
            moved = None
            if begin is not None:  # a number that stands still for weeks moves on with all that was used meanwhile
                other = conn.execute(f"SELECT MAX(ts) FROM readings WHERE {good} AND ts < ? AND value_wh != ?", (mid, begin["ts"], begin["value_wh"])).fetchone()[0]
                moved = conn.execute(f"SELECT MIN(ts) FROM readings WHERE {good} AND ts > ?", (mid, -1 if other is None else other)).fetchone()[0]
            after = conn.execute(f"SELECT ts FROM readings WHERE {good} AND ts > ? ORDER BY ts LIMIT 1 OFFSET 2", (mid, end)).fetchone()  # what is decided after the end, however late
            rows = conn.execute("SELECT ts, value_wh, flags FROM readings WHERE meter_id = ? AND ts >= ? AND ts <= ? ORDER BY ts",
                                (mid, first if begin is None else begin["ts"], 2**62 if after is None else max(last, after["ts"]))).fetchall()
        return _As2810(self, ext_id, rows, limit, moved)

    def rises(self, ext_id: str, start: int, end: int) -> dict[int | None, meter_pace.Rise]:
        """BILL-JUMP-HOLD-2800: how each jump rose that `odd_steps` names for the same (start, end)."""
        with self.db.connection(mode="read", label="energy.rises") as conn:
            mid = self._mid(conn, ext_id, create=False)
            if mid is None:
                return {}
            after = conn.execute("SELECT MIN(ts) FROM readings WHERE meter_id = ? AND ts >= ? AND (flags & ?) = 0", (mid, end, NOT_ACCEPTED)).fetchone()[0]
            rows = conn.execute("SELECT ts, value_wh, flags FROM readings WHERE meter_id = ? AND ts >= ? AND ts <= ? ORDER BY ts",
                                (mid, start - meter_pace.BEFORE_S, 2**62 if after is None else after)).fetchall()  # nothing accepted since the end: what waits there too
        return meter_pace.rises((tuple(r) for r in rows), lambda ts: (ts - start) // meter_pace.DAY)

    def climbs(self, ext_id: str, start: int, end: int, limit: float | None = None) -> list[tuple[int, int]]:
        """WATER-CLIMB-WARN-2810: the rises in [start, end) that were counted like any other and that a fall outside of it makes doubtful: [(when, how much)].
        The readings are read only when the counter fell in the week before or in the week after. Numbers that waited as old reports are a fall here, as in 2.81
        (METER-REPLAY-2820). Of their own rises nothing was counted: `old_times`. `limit`: of the meter, kW."""
        first, last, fell = start - meter_climb.NEAR_S, end + meter_climb.NEAR_S, ec.F_RESET | ec.F_REBASE
        with self.db.connection(mode="read", label="energy.climbs") as conn:
            mid = self._mid(conn, ext_id, create=False)
            if mid is None or conn.execute("SELECT 1 FROM readings WHERE meter_id = ? AND ts >= ? AND ts <= ? AND ((flags & ?) != 0 OR (flags & ?) = ?) LIMIT 1", (mid, first, last, fell, OLD, OLD)).fetchone() is None:
                return []
            rows = [tuple(r) for r in conn.execute("SELECT ts, value_wh, flags FROM readings WHERE meter_id = ? AND ts >= ? AND ts <= ? ORDER BY ts", (mid, first, last))]
            back = conn.execute("SELECT ts, value_wh, flags FROM readings WHERE meter_id = ? AND ts > ? AND ts <= ? AND (flags & ?) != 0", (mid, first, last + ec.REMEMBER_S, ec.F_RETURNED)).fetchall()
            undone = [(then, ts) for then, ts, _over, _level in self._undone(conn, mid, [tuple(r) for r in back])]
            runs = self._old_runs(conn, mid, first, last, limit)
        undone += [(r.before, r.then) for r in runs if r.back and r.then is not None]
        return meter_climb.climbs(_believed(rows, {r.then: r.back for r in runs}), undone, start, end)

    def old_times(self, ext_id: str, start: int, end: int) -> list[tuple[int, int | None]]:
        """METER-REPLAY-2820: the times that touch (start, end) in which numbers waited as old reports: [(the second before the first, the reading that decided)]."""
        with self.db.connection(mode="read", label="energy.old_times") as conn:
            mid = self._mid(conn, ext_id, create=False)
            runs = [] if mid is None else self._old_runs(conn, mid, start - ec.REMEMBER_S, end, None)
        return [(r.first - 1, r.then) for r in runs if not r.fell and (r.then is None or r.then > start)]

    def kept_from(self, ext_id: str, raw_before: int) -> int | None:
        """BILL-SAME-DAYS-WARN-2800: the time from which the readings of the meter are all kept (`raw_before`: older ones are deleted, `prune`); None: no
        reading is left. A single reading that is kept longer (`undo_keeps`, final_reading.keeps) does not count."""
        with self.db.connection(mode="read", label="energy.kept_from") as conn:
            mid = self._mid(conn, ext_id, create=False)
            if mid is None:
                return None
            manual = conn.execute("SELECT 1 FROM readings WHERE meter_id = ? AND ts < ? AND (flags & ?) != 0 LIMIT 1", (mid, raw_before, ec.F_MANUAL_READING | ec.F_MANUAL)).fetchone()
            return conn.execute("SELECT MIN(ts) FROM readings WHERE meter_id = ? AND ts >= ?", (mid, raw_before if manual else 0)).fetchone()[0]

    def accepted_window(self, ext_id: str, start: int, end: int) -> list[tuple[int, int, int]]:
        """Accepted readings (ts, value_wh, flags) with start <= ts < end, plus the last one before `start` and the first
        one at or after `end` (so pairs straddling the edges are complete). Ordered by ts."""
        with self.db.connection(mode="read", label="energy.accepted_window") as conn:
            mid = self._mid(conn, ext_id, create=False)
            if mid is None:
                return []
            before = conn.execute("SELECT ts, value_wh, flags FROM readings WHERE meter_id = ? AND ts < ? AND (flags & ?) = 0 ORDER BY ts DESC LIMIT 1", (mid, start, NOT_ACCEPTED)).fetchone()
            inside = conn.execute("SELECT ts, value_wh, flags FROM readings WHERE meter_id = ? AND ts >= ? AND ts < ? AND (flags & ?) = 0 ORDER BY ts", (mid, start, end, NOT_ACCEPTED)).fetchall()
            after = conn.execute("SELECT ts, value_wh, flags FROM readings WHERE meter_id = ? AND ts >= ? AND (flags & ?) = 0 ORDER BY ts LIMIT 1", (mid, end, NOT_ACCEPTED)).fetchone()
        return ([tuple(before)] if before else []) + [tuple(r) for r in inside] + ([tuple(after)] if after else [])

    def silences(self, ext_id: str, start: int, end: int, least_s: int) -> list[tuple[int, int]]:
        """METER-GAP-CAUGHT-UP-2820: (the last reading before, the first one after) of every time of `least_s` or more without a reading that counted,
        touching [start, end). A reading that waits, or was ignored, does not end it: what is counted later is divided over its time as well. A silence that
        has not ended is not one of them."""
        with self.db.connection(mode="read", label="energy.silences") as conn:
            mid = self._mid(conn, ext_id, create=False)
            if mid is None:
                return []
            lo = conn.execute("SELECT MAX(ts) FROM readings WHERE meter_id = ? AND ts <= ? AND (flags & ?) = 0", (mid, start, NOT_ACCEPTED)).fetchone()[0]
            hi = conn.execute("SELECT MIN(ts) FROM readings WHERE meter_id = ? AND ts >= ? AND (flags & ?) = 0", (mid, end, NOT_ACCEPTED)).fetchone()[0]
            rows = conn.execute("""SELECT t0, ts FROM (SELECT ts, LAG(ts) OVER (ORDER BY ts) AS t0 FROM readings WHERE meter_id = ? AND ts >= ? AND ts <= ? AND (flags & ?) = 0)
                                   WHERE ts - t0 >= ? AND ts > ? AND t0 < ? ORDER BY ts""",
                                (mid, start if lo is None else lo, end if hi is None else hi, NOT_ACCEPTED, least_s, start, end)).fetchall()
        return [(r[0], r[1]) for r in rows]

    def resolution(self, ext_id: str, since: int, until: int) -> tuple[int | None, int | None]:
        """FIX-CU5-2573 (review CU5-03): what the source can resolve, from its own accepted raw readings in [since, until): (the counter's
        step = the greatest common divisor of the positive steps between consecutive readings, the median seconds between two value
        changes). (None, None) without two changes. A pulse meter of 10 litres answers 10 000 (mL); a source that updates once an hour
        answers about 3600 s."""
        with self.db.connection(mode="read", label="energy.resolution") as conn:
            mid = self._mid(conn, ext_id, create=False)
            if mid is None:
                return None, None
            rows = conn.execute(
                """SELECT ts, d FROM (SELECT ts, value_wh - LAG(value_wh) OVER (ORDER BY ts) AS d FROM readings
                   WHERE meter_id = ? AND ts >= ? AND ts < ? AND (flags & ?) = 0) WHERE d > 0 ORDER BY ts LIMIT 5000""",
                (mid, since, until, NOT_ACCEPTED)).fetchall()
        if len(rows) < 2:
            return None, None
        step = 0
        for r in rows:
            step = math.gcd(step, int(r["d"]))
        gaps = sorted(int(b["ts"]) - int(a["ts"]) for a, b in zip(rows, rows[1:]))
        return step or None, gaps[len(gaps) // 2]

    def usual_silence(self, ext_id: str, until: int, days: int = 30) -> int | None:
        """WATER-PART-MEASURED-HOLD-2830: how long the source is quiet on an ordinary day, in seconds, from its own accepted readings in the `days` before
        `until`: the longest wait that began on each day that had readings, and the median of those. A meter that is read once a day answers a day, one that is
        quiet every night answers a night. None with fewer than three readings."""
        with self.db.connection(mode="read", label="energy.usual_silence") as conn:
            mid = self._mid(conn, ext_id, create=False)
            at = [] if mid is None else [r[0] for r in conn.execute("SELECT ts FROM readings WHERE meter_id = ? AND ts >= ? AND ts <= ? AND (flags & ?) = 0 ORDER BY ts",
                                                                    (mid, until - days * 86400, until, NOT_ACCEPTED | ec.F_MANUAL | ec.F_MANUAL_READING)).fetchall()]
        if len(at) < 3:
            return None
        longest: dict[int, int] = {}
        for a, b in zip(at, at[1:]):
            day = (until - a) // 86400
            longest[day] = max(longest.get(day, 0), b - a)
        waits = sorted(longest.values())
        return waits[len(waits) // 2]

    def oldest_raw(self, ext_id: str) -> int | None:
        with self.db.connection(mode="read", label="energy.oldest_raw") as conn:
            mid = self._mid(conn, ext_id, create=False)
            if mid is None:
                return None
            row = conn.execute("SELECT MIN(ts) FROM readings WHERE meter_id = ?", (mid,)).fetchone()
        return row[0] if row else None

    def reading_around(self, ext_id: str, at: int) -> tuple[tuple[int, int] | None, tuple[int, int] | None]:
        """(last accepted reading at or before `at`, first accepted reading after `at`) as (ts, value_wh)."""
        with self.db.connection(mode="read", label="energy.reading_around") as conn:
            mid = self._mid(conn, ext_id, create=False)
            if mid is None:
                return None, None
            b = conn.execute("SELECT ts, value_wh FROM readings WHERE meter_id = ? AND ts <= ? AND (flags & ?) = 0 ORDER BY ts DESC LIMIT 1", (mid, at, NOT_ACCEPTED)).fetchone()
            a = conn.execute("SELECT ts, value_wh FROM readings WHERE meter_id = ? AND ts > ? AND (flags & ?) = 0 ORDER BY ts LIMIT 1", (mid, at, NOT_ACCEPTED)).fetchone()
        return ((b[0], b[1]) if b else None), ((a[0], a[1]) if a else None)

    # ------------------------------------------------------------------ retention and size

    def prune(self, *, raw_before: int, intervals_before: int, daily_before: dt.date, keep_intervals: Sequence[tuple[str, int, int]] = (),
              keep_readings: Sequence[tuple[str, int]] = ()) -> dict[str, int]:
        """Delete raw readings older than `raw_before`, quarter-hour buckets older than `intervals_before` (except the
        ranges in `keep_intervals` = open drafts and days that were split between two customers: (ext_id, start, end)) and daily rows before `daily_before`, in batches of
        PRUNE_BATCH rows per transaction (other writers get the gate between batches). Meter by meter, so that a time with nothing to delete does not read
        what is kept while the writers wait (METER-LEVEL-SPEED-2830).
        FIX-CU5-2573 (review CU5-01): `keep_readings` ((ext_id, ts)) = the manual readings that can still be undone - each one and the
        accepted readings just before and after it stay, so the undo still finds the span the reading changed."""
        removed = {"readings": 0, "intervals": 0, "daily": 0}
        kept_rows: set[tuple[int, int]] = set()
        if keep_readings:
            with self.db.connection(mode="read", label="energy.prune.keep_readings") as conn:
                for ext, ts in keep_readings:
                    mid = self._mid(conn, ext, create=False)
                    if mid is None or int(ts) >= raw_before:
                        continue
                    kept_rows.add((mid, int(ts)))
                    for sql in ("SELECT ts FROM readings WHERE meter_id = ? AND ts < ? AND (flags & ?) = 0 ORDER BY ts DESC LIMIT 1",
                                "SELECT ts FROM readings WHERE meter_id = ? AND ts > ? AND (flags & ?) = 0 ORDER BY ts LIMIT 1"):
                        row = conn.execute(sql, (mid, int(ts), NOT_ACCEPTED)).fetchone()
                        if row is not None:
                            kept_rows.add((mid, int(row[0])))

        def batch(sql: str, args: tuple[Any, ...], key: str) -> None:
            while True:
                with self.db.connection(label=f"energy.prune.{key}", durable=False) as conn:
                    n = conn.execute(sql, (*args, PRUNE_BATCH)).rowcount
                removed[key] += max(n, 0)
                if n < PRUNE_BATCH:
                    return

        rguard = "".join(" AND NOT (x.meter_id = ? AND x.ts = ?)" for _ in kept_rows)
        rargs: tuple[Any, ...] = tuple(v for k in sorted(kept_rows) for v in k)
        batch(f"DELETE FROM readings WHERE (meter_id, ts) IN ({METERS_IN.format('readings', 'ts')}{rguard} LIMIT ?)", (raw_before, *rargs), "readings")
        keeps: dict[int, list[tuple[int, int]]] = {}
        gaps: list[tuple[int, int, int]] = []
        if keep_intervals:
            with self.db.connection(mode="read", label="energy.prune.keep") as conn:
                for ext, a, b in keep_intervals:
                    mid = self._mid(conn, ext, create=False)
                    if mid is not None and a < intervals_before:
                        keeps.setdefault(mid, []).append((a, b))
                for mid, ranges in keeps.items():  # what is between them goes; a split day stays for years, so there may be many (one condition for each would not do)
                    at = 0
                    for a, b in [*sorted(ranges), (intervals_before, intervals_before)]:
                        if at < a and conn.execute("SELECT 1 FROM intervals WHERE meter_id = ? AND bucket >= ? AND bucket < ? LIMIT 1", (mid, at, a)).fetchone():
                            gaps.append((mid, at, a))
                        at = max(at, b)
        others = f" AND x.meter_id NOT IN ({', '.join(str(m) for m in sorted(keeps))})" if keeps else ""
        batch(f"DELETE FROM intervals WHERE (meter_id, bucket) IN ({METERS_IN.format('intervals', 'bucket')}{others} LIMIT ?)", (intervals_before,), "intervals")
        for gap in gaps:
            batch("DELETE FROM intervals WHERE (meter_id, bucket) IN (SELECT meter_id, bucket FROM intervals WHERE meter_id = ? AND bucket >= ? AND bucket < ? LIMIT ?)", gap, "intervals")
        batch(f"DELETE FROM daily WHERE (meter_id, date) IN ({METERS_IN.format('daily', 'date')} LIMIT ?)", (daily_before.isoformat(),), "daily")
        return removed

    def counts(self) -> dict[str, int]:
        with self.db.connection(mode="read", label="energy.counts") as conn:
            return {t: int(conn.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0]) for t in ("readings", "intervals", "daily")}

    def oldest(self) -> dict[str, Any]:
        """The first of each class that is still kept: `readings` and `intervals` in seconds, `daily` as its date; None = there is none
        (METER-SETTINGS-2790). Asked meter by meter: the first row of a meter is one step in its key, the whole table is not read."""
        with self.db.connection(mode="read", label="energy.oldest") as conn:
            return {t: conn.execute(f"SELECT MIN((SELECT MIN({at}) FROM {t} WHERE {t}.meter_id = m.meter_id)) FROM meter_map m").fetchone()[0]
                    for t, at in (("readings", "ts"), ("intervals", "bucket"), ("daily", "date"))}

    def file_bytes(self) -> int:
        total = 0
        for suffix in ("", "-wal", "-shm"):
            try:
                total += os.path.getsize(str(self.path) + suffix)
            except OSError:
                pass
        return total

    def vacuum_if_sparse(self, min_free_fraction: float = 0.2) -> bool:
        conn = self.db._open()
        try:
            pages = int(conn.execute("PRAGMA page_count").fetchone()[0])
            free = int(conn.execute("PRAGMA freelist_count").fetchone()[0])
            if pages == 0 or free / pages < min_free_fraction:
                return False
        finally:
            conn.close()
        token = self.db.gate.try_acquire()
        if token is None:
            return False
        try:
            conn = self.db._open()
            try:
                conn.execute("VACUUM")
            finally:
                conn.close()
        finally:
            self.db.gate.release(token)
        return True

    # ------------------------------------------------------------------ backup / restore (services/energy_backup.py)

    def export_daily(self) -> list[dict[str, Any]]:
        with self.db.connection(mode="read", label="energy.export_daily") as conn:
            rows = conn.execute("SELECT m.ext_id, d.date, d.wh, d.covered_s, d.day_s, d.quality_max FROM daily d JOIN meter_map m ON m.meter_id = d.meter_id ORDER BY m.ext_id, d.date").fetchall()
        return [{"meter": r[0], "date": r[1], "wh": r[2], "covered_s": r[3], "day_s": r[4], "quality_max": r[5]} for r in rows]

    def export_split(self, days: Sequence[tuple[str, int, int]]) -> list[dict[str, Any]]:
        """TURNOVER-HOUR-AND-CARD-2800: the quarter hours of the days that are split between two customers ((ext_id, start, end)). A daily total
        cannot say what each of them used, so these go with every archive, as the totals do."""
        with self.db.connection(mode="read", label="energy.export_split") as conn:
            rows = [(ext, conn.execute("SELECT i.bucket, i.wh, i.covered_s, i.quality FROM intervals i JOIN meter_map m ON m.meter_id = i.meter_id "
                                       "WHERE m.ext_id = ? AND i.bucket >= ? AND i.bucket < ? ORDER BY i.bucket", (ext, a, b)).fetchall()) for ext, a, b in days]
        return [{"meter": ext, "quarters": [list(q) for q in quarters]} for ext, quarters in rows if quarters]

    def import_split(self, days: list[dict[str, Any]], allowed: set[str], replace: bool) -> int:
        """What `export_split` wrote, by the rules of `import_daily`: a merge fills only what is missing, a replacement takes the archive's
        quarter hour unless the one here covers more of it."""
        sql = "INSERT INTO intervals(meter_id, bucket, wh, covered_s, quality) VALUES (?, ?, ?, ?, ?) ON CONFLICT(meter_id, bucket) DO " + (
            "UPDATE SET wh = excluded.wh, covered_s = excluded.covered_s, quality = excluded.quality WHERE excluded.covered_s >= intervals.covered_s" if replace else "NOTHING")
        n = 0
        with self._write("energy.import_split", durable=True) as conn:
            for day in days:
                ext = day.get("meter") if isinstance(day, dict) else None
                if not isinstance(ext, str) or ext not in allowed or not isinstance(day.get("quarters"), list):
                    continue
                mid = self._mid(conn, ext, create=True)
                for q in day["quarters"]:
                    if isinstance(q, list) and len(q) == 4 and all(type(v) is int for v in q) and q[0] % BUCKET_S == 0 and 0 <= q[2] <= BUCKET_S:
                        conn.execute(sql, (mid, *q))
                        n += 1
        return n

    def copy_to(self, dest: Path) -> None:
        """A consistent copy of energy.db (SQLite online backup API; readers and the sampler keep running)."""
        src = sqlite3.connect(self.path, timeout=10)
        try:
            dst = sqlite3.connect(dest)
            try:
                src.backup(dst)
            finally:
                dst.close()
        finally:
            src.close()

    def import_daily(self, rows: list[dict[str, Any]], allowed: set[str], replace: bool) -> int:
        """The archived daily totals. `replace` takes the archive's row - unless the row here covers MORE of that day (FIX-CU5-2573,
        review CU5-04: the archive's row of the day the backup ran was written a few hours into that day; restoring it on the same box
        would overwrite the complete total of that day with the partial one)."""
        n = 0
        if replace:
            sql = """INSERT INTO daily(meter_id, date, wh, covered_s, day_s, quality_max) VALUES (?, ?, ?, ?, ?, ?)
                     ON CONFLICT(meter_id, date) DO UPDATE SET wh = excluded.wh, covered_s = excluded.covered_s, day_s = excluded.day_s,
                     quality_max = excluded.quality_max WHERE excluded.covered_s >= daily.covered_s"""
        else:
            sql = "INSERT OR IGNORE INTO daily(meter_id, date, wh, covered_s, day_s, quality_max) VALUES (?, ?, ?, ?, ?, ?)"
        with self._write("energy.import_daily", durable=True) as conn:
            for r in rows:
                if not isinstance(r, dict):
                    continue
                ext = r.get("meter")
                if not isinstance(ext, str) or ext not in allowed:
                    continue
                try:
                    day = dt.date.fromisoformat(str(r.get("date")))
                    vals = (int(r.get("wh") or 0), int(r.get("covered_s") or 0), int(r.get("day_s") or 86400), int(r.get("quality_max") or 0))
                except (TypeError, ValueError):
                    continue
                mid = self._mid(conn, ext, create=True)
                conn.execute(sql, (mid, day.isoformat(), *vals))
                n += 1
        return n

    def import_file(self, archived: Path, allowed: set[str], replace: bool) -> dict[str, int]:
        """Copy the allow-listed tables/columns of an archived energy.db (opened read-only) into this one, only for meter
        ids in `allowed`, in one transaction. A file of a newer schema, or not an energy.db, is refused (ValueError)."""
        src = sqlite3.connect(f"file:{archived.as_posix()}?mode=ro", uri=True)
        src.row_factory = sqlite3.Row
        counts: dict[str, int] = {}
        try:
            try:
                ver = schema_version_of(src)
                tables = {r[0] for r in src.execute("SELECT name FROM sqlite_master WHERE type = 'table'").fetchall()}
            except sqlite3.DatabaseError as exc:
                raise ValueError("not an energy database") from exc
            if ver == 0 or ver > SCHEMA_VERSION or not set(BACKUP_TABLES) <= tables:
                raise ValueError("energy database schema not supported")
            src_map = {int(r["meter_id"]): r["ext_id"] for r in src.execute("SELECT meter_id, ext_id FROM meter_map").fetchall() if isinstance(r["ext_id"], str)}
            verb = "INSERT OR REPLACE" if replace else "INSERT OR IGNORE"
            with self._write("energy.import_file", durable=True) as conn:
                remap: dict[int, int] = {}
                for old, ext in src_map.items():
                    if ext in allowed:
                        mid = self._mid(conn, ext, create=True)
                        remap[old] = mid
                        if replace:
                            for t in ("readings", "intervals", "daily", "cursor"):
                                conn.execute(f"DELETE FROM {t} WHERE meter_id = ?", (mid,))
                for t in ("readings", "intervals", "daily", "cursor"):
                    cols = BACKUP_COLUMNS[t]
                    have = {r[1] for r in src.execute(f"PRAGMA table_info({t})").fetchall()}
                    use = [c for c in cols if c in have]
                    n = 0
                    for r in src.execute(f"SELECT {', '.join(use)} FROM {t}"):
                        new = remap.get(int(r["meter_id"]))
                        if new is None:
                            continue
                        vals = [new if c == "meter_id" else r[c] for c in use]
                        conn.execute(f"{verb} INTO {t}({', '.join(use)}) VALUES ({', '.join('?' * len(use))})", vals)
                        n += 1
                    counts[t] = n
        finally:
            src.close()
        return counts


UNDO_KEEP_S = 25 * 3600  # FIX-CU5-2573 (CU5-01): a manual reading can be undone for 24 hours (energy_calibration.UNDO_WINDOW_S) + a margin
UNDO_KEEP_TABLES = ("energy_meter_manual_readings", "water_meter_manual_readings")


def undo_keeps(conn: sqlite3.Connection, table: str, now: int) -> list[tuple[str, int]]:
    """FIX-CU5-2573 (review CU5-01): (meter id, ts) of the allocated manual readings of the main database that can still be undone - the
    retention keeps their raw rows and the readings around them (`prune(keep_readings=...)`), so a reading older than the raw retention
    can still be taken back. [] before the table exists."""
    if table not in UNDO_KEEP_TABLES:
        raise ValueError(table)
    since = dt.datetime.fromtimestamp(now - UNDO_KEEP_S, dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%S")
    try:
        rows = conn.execute(f"SELECT meter_id, read_at FROM {table} WHERE effect = 'allocation' AND voided_at IS NULL AND created_at >= ?", (since,)).fetchall()
    except sqlite3.OperationalError:
        return []
    out: list[tuple[str, int]] = []
    for r in rows:
        try:
            when = dt.datetime.fromisoformat(str(r[1]).replace("Z", "+00:00"))
        except ValueError:
            continue
        if when.tzinfo is None:
            when = when.replace(tzinfo=dt.timezone.utc)
        out.append((str(r[0]), int(when.timestamp())))
    return out


_STORES: dict[str, EnergyStore] = {}
_STORES_LOCK = threading.Lock()


def store_at(path: Path, profile: ec.CounterProfile = ec.ENERGY) -> EnergyStore:
    """The cached store of one file. profile: the medium of that file (CR-WATER78: water.db is opened with the water profile;
    one file always belongs to one medium, so the cache key stays the path)."""
    key = os.path.normcase(str(Path(path).resolve()))
    with _STORES_LOCK:
        st = _STORES.get(key)
        if st is None or not Path(path).exists():
            st = _STORES[key] = EnergyStore(Path(path), profile)
        return st


def forget_store(path: Path) -> None:
    """DATASTORE-295: drop the cached store of a scratch directory (the restore drill) once that directory is removed."""
    key = os.path.normcase(str(Path(path).resolve()))
    with _STORES_LOCK:
        _STORES.pop(key, None)


def store_for(settings: Any) -> EnergyStore:
    """The energy store of an installation (`<data_dir>/energy.db`), migrated on first use."""
    return store_at(Path(settings.data_dir) / FILE_NAME)


def _reset_for_tests() -> None:
    """Test seam: puts the module-level tables back to what a freshly started process has (smplwise.test_reset; product code never calls it)."""
    with _STORES_LOCK:
        _STORES.clear()


register_reset(__name__, ("_STORES",), _reset_for_tests)  # SINGLETONS-REST-2480: module-level tables (tests/test_singletons_registered.py)


class _As2810(EnergyStore):
    """METER-REPLAY-2820: the readings of one meter as 2.81.0 marked them (`EnergyStore.as_2810`), to be asked for `odd_steps`, `returns`, `climbs` and `rises`.
    What was counted is as `kept`, the store that they are from, has it."""

    def __init__(self, kept: EnergyStore, ext_id: str, rows: Sequence[Any], limit: float, moved: int | None) -> None:
        self.kept, self.begin, profile = kept, rows[0][0], kept.profile
        self.profile, self._ids, self._ids_lock, self._pending = profile, {ext_id: 1}, threading.Lock(), {}
        state, out, about = ec.CounterState(), [], ec.F_AFTER_UNAVAILABLE | ec.F_CLOCK_BACK
        for ts, value, flags in rows:
            if state.last_ts is None or flags & (ec.F_MANUAL | ec.F_LAST_RESET):  # the first; and what a person or the source decided, and no rule of the counter
                state = ec.CounterState(ts, value, moved=moved if state.last_ts is None else None)
            elif not flags & ec.F_MANUAL_READING:  # typed in a time without readings: the counter goes on from its own
                if flags & ec.F_CLOCK_BACK:
                    state = replace(state, moved=state.last_ts - ec.REMEMBER_S)
                o = ec.process(replace(state, gaps=(), old=None), ts, value, limit, profile=profile)
                state, flags = o.state, o.flags | flags & about
            out.append((ts, value, flags))
        conn = sqlite3.connect(":memory:")
        conn.row_factory = sqlite3.Row
        conn.execute("CREATE TABLE readings (meter_id INTEGER, ts INTEGER, value_wh INTEGER, flags INTEGER, PRIMARY KEY (meter_id, ts)) WITHOUT ROWID")
        conn.executemany("INSERT INTO readings VALUES (1, ?, ?, ?)", out)
        conn.execute("CREATE TABLE cursor (meter_id INTEGER, last_ts INTEGER, last_value_wh INTEGER, held_ts INTEGER, held_value_wh INTEGER)")
        conn.execute("INSERT INTO cursor VALUES (1, ?, ?, ?, ?)", (state.last_ts, state.last_value_wh, state.held_ts, state.held_value_wh))
        self.db = SimpleNamespace(connection=lambda **_how: contextlib.nullcontext(conn))  # type: ignore[assignment]

    def _false_part(self, mid: int, start: int, end: int, last: int) -> list[tuple[int, str, int]]:
        return []  # 2.81.0 did not say this

    def intervals(self, ext_id: str, start: int, end: int) -> list[tuple[int, int, int, int]]:
        return self.kept.intervals(ext_id, start, end)

    def rises(self, ext_id: str, start: int, end: int) -> dict[int | None, meter_pace.Rise]:
        """What the meter ordinarily does is looked for in more time than was gone through once more."""
        with self.kept.db.connection(mode="read", label="energy.as_2810") as conn:
            older = conn.execute("SELECT ts, value_wh, flags FROM readings WHERE meter_id = ? AND ts >= ? AND ts < ?",
                                 (self.kept._mid(conn, ext_id, create=False), start - meter_pace.BEFORE_S, self.begin)).fetchall()
        with self.db.connection(mode="read", label="energy.as_2810") as conn:
            conn.executemany("INSERT OR IGNORE INTO readings VALUES (1, ?, ?, ?)", [tuple(r) for r in older])
        return super().rises(ext_id, start, end)
