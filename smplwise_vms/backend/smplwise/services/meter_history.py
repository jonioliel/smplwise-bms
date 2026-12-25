"""METER-CONTROL-SERVER-2780: the history of what the meters measure - power, voltage, current and power factor. The ONLY code that opens
`measure.db`.

`measure.db` is a file of its own beside `energy.db`, with its own migration series (`migrations_measure/M001_*.sql`) and its own write gate.
The bills are computed from `energy.db`; nothing of this module reads or writes that file, and losing this one loses charts, not money.

What is stored: the readings themselves, each once, at the time the METER was read (never the time we looked), as whole numbers. A value
that is missing, late or old is not stored at all: no 0, no copy of the last one. A fresh 0 is a 0. When an hour is over its least, mean
and greatest are kept as one row, and the readings are deleted after their own time (`energy.measure_detail_days`,
`energy.measure_summary_months`).

Reading: a line is a list of steps with their mean, least and greatest; a step nobody read is None. Everything up to two days comes from the
readings, longer from the hours, and the hours that were not summed up yet are computed from the readings.

A power and a current are stored times the transformer ratio the meter had at that moment. When a ratio is corrected from a day that is over, they are
brought to the right one as they are read (`Factors`), and nothing that is stored changes."""
from __future__ import annotations

import contextlib
import datetime as dt
import logging
import os
import sqlite3
import threading
from collections.abc import Callable, Iterable, Iterator, Mapping, Sequence
from pathlib import Path
from typing import Any, TypeVar
from zoneinfo import ZoneInfo

from ..db import Database, now_iso
from ..test_reset import register_reset
from .meter_places import Reader
from .timeutil import parse_utc

log = logging.getLogger("smplwise.energy")

MIGRATIONS_DIR = Path(__file__).resolve().parents[1] / "migrations_measure"
SCHEMA_VERSION = 1
FILE_NAME = "measure.db"
DB_MEMBER = "energy/measure.db"
HOUR_S = 3600
QUARTER_S = 900
GAP_S = 1200                   # more than this between two readings is a gap (meter_discovery.FRESH_S: older is no reading)
SAME_READ_S = 60               # the power and the details of one round of the gateway, read a moment apart, are one row
ROLL_HOURS = 48                # hours summed up in one transaction while catching up
PRUNE_BATCH = 20_000
MAX_SPAN_S = 800 * 86400
ASIDE_MAX = 3                  # damaged files that are kept beside the history; with this many the history waits for somebody to look

# (measurement, slot) -> its column; the scale of a measurement -> its digits
COLUMNS: dict[tuple[str, str | None], str] = {
    **{("power", s): c for s, c in ((None, "p"), ("1", "p1"), ("2", "p2"), ("3", "p3"))},
    **{("voltage", s): c for s, c in ((None, "u"), ("1", "u1"), ("2", "u2"), ("3", "u3"), ("12", "u12"), ("23", "u23"), ("31", "u31"))},
    **{("current", s): c for s, c in ((None, "i"), ("1", "i1"), ("2", "i2"), ("3", "i3"), ("n", "i_n"))},
    **{("power_factor", s): c for s, c in ((None, "f"), ("1", "f1"), ("2", "f2"), ("3", "f3"))},
}
RATIO_COLS = frozenset(c for (key, _slot), c in COLUMNS.items() if key in ("power", "current"))  # what a transformer ratio multiplies (meter_discovery.SCALED)
SCALE = {"power": 1000, "voltage": 10, "current": 100, "power_factor": 1000}
UNITS: dict[str, str | None] = {"power": "kW", "voltage": "V", "current": "A", "power_factor": None}
COLS = tuple(COLUMNS.values())
HOUR_COLS = tuple(f"{c}_{x}" for c in COLS for x in ("lo", "av", "hi"))

# measured on 107 meters read every 5 minutes (docs/changes/METER-CONTROL-SERVER-2780.md, "Measured"), each with the 14 measurements a three-phase
# meter usually gives: the power and the power factor of the whole meter, and the power, voltage, current and power factor of each phase
DETAIL_ROW_BYTES = 60
HOUR_ROW_BYTES = 170
READS_PER_DAY = 288
COUNT_UP_TO = 20_000_000      # a bigger file is not read from end to end to say how many rows it holds


def estimate(meters: int, detail_days: int, summary_months: int) -> dict[str, int]:
    """What the history of these meters takes when it is full, for three-phase meters that give the 14 measurements above."""
    return {"measure_detail_bytes": meters * READS_PER_DAY * detail_days * DETAIL_ROW_BYTES,
            "measure_summary_bytes": int(meters * 24 * 30.44 * summary_months * HOUR_ROW_BYTES)}


# ---------------------------------------------------------------- what is stored of a reading

class NoPlaces(Reader):
    """For meter_measurements.of_meters where nobody asks for the place of a meter: the history and the alerts."""

    def __init__(self) -> None:
        pass

    def out(self, floor_id: str | None, unit_id: str | None) -> dict[str, Any] | None:
        return None


Row = tuple[str, int, dict[str, int]]  # (meter id, epoch seconds, {column: whole number})


def rows_of(items: Iterable[Mapping[str, Any]], now: float) -> list[Row]:
    """The rows of meter_measurements.of_meters: only values that are current (`ok`), each at the time it was read. The power is read
    more often than the rest on some gateways, so the two times may give two rows. A meter without a reading clock is read now."""
    out: list[Row] = []
    for item in items:
        own_clock = item["link"]["state"] != "none"
        at: dict[int, dict[str, int]] = {}
        for v in item["values"]:
            col = COLUMNS.get((v["key"], v["slot"]))
            if col is None or v["state"] != "ok" or v["value"] is None:
                continue
            read = parse_utc(v["read_at"]).timestamp() if own_clock and v["read_at"] else now
            number = abs(v["value"]) if v["key"] == "power_factor" else v["value"]
            at.setdefault(int(min(read, now)), {})[col] = round(number * SCALE[v["key"]])
        times = sorted(at)
        for t in times:
            later = next((x for x in times if t < x <= t + SAME_READ_S), None)
            if later is not None:
                at[later] = {**at[t], **at[later]}
            else:
                out.append((item["meter_id"], t, at[t]))
    return out


# ---------------------------------------------------------------- the file

class MeasureDatabase(Database):
    """The main Database class on this file, with its own migration series."""

    def migrate(self) -> list[int]:
        applied: list[int] = []
        conn = self._open()
        try:
            conn.execute("CREATE TABLE IF NOT EXISTS measure_schema_migrations(version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL)")
            done = {row[0] for row in conn.execute("SELECT version FROM measure_schema_migrations")}
            for file in sorted(MIGRATIONS_DIR.glob("M*.sql")):
                version = int(file.name[1:].split("_", 1)[0])
                if version in done:
                    continue
                conn.executescript(f"BEGIN;\n{file.read_text(encoding='utf-8')}\nINSERT INTO measure_schema_migrations(version, applied_at) VALUES({version}, '{now_iso()}');\nCOMMIT;")
                applied.append(version)
        finally:
            conn.close()
        return applied

    def ensure_migration_objects(self) -> list[str]:  # no guarded migrations in this series
        return []


def _version(conn: sqlite3.Connection) -> int:
    try:
        return int(conn.execute("SELECT MAX(version) FROM measure_schema_migrations").fetchone()[0] or 0)
    except sqlite3.Error:
        return 0


def _ids(conn: sqlite3.Connection) -> dict[str, int]:
    return {r[0]: r[1] for r in conn.execute("SELECT ext_id, meter_id FROM meter_map").fetchall()}


def _need(conn: sqlite3.Connection, ids: dict[str, int], ext: str) -> int:
    if ext not in ids:
        ids[ext] = int(conn.execute("INSERT INTO meter_map(ext_id) VALUES (?)", (ext,)).lastrowid or 0)
    return ids[ext]


def _damaged(exc: BaseException) -> bool:
    """The file itself is broken - not busy, not read-only, no full disk."""
    return isinstance(exc, sqlite3.DatabaseError) and (getattr(exc, "sqlite_errorcode", None) or 0) & 0xFF in (sqlite3.SQLITE_CORRUPT, sqlite3.SQLITE_NOTADB)


# {meter: [(start, end, what a stored power or current is multiplied by)]}, the times where that is not 1 (meter_ratio.measured_by)
Factors = Mapping[str, Sequence[tuple[int, int | None, float]]]


def _factor(pieces: Sequence[tuple[int, int | None, float]], a: int, b: int) -> float | None:
    """Of [a, b); None = it changes inside."""
    for start, end, by in pieces:
        if start < b and (end is None or end > a):
            return by if start <= a and (end is None or end >= b) else None
    return 1.0


def _as_read(cols: Sequence[str], factors: Factors | None, ids: Mapping[int, str], a: int, b: int) -> list[str]:
    """The columns of `detail` as SQL, each value times its factor; the bare columns where no meter needs one in [a, b)."""
    when = " ".join(f"WHEN m = {m} AND ts >= {start}{'' if end is None else f' AND ts < {end}'} THEN {by!r}" for m, e in ids.items()
                    for start, end, by in (factors or {}).get(e, ()) if start < b and (end is None or end > a))
    return [f"({c} * CASE {when} ELSE 1 END)" if when and c in RATIO_COLS else c for c in cols]


_SUM_UP = ", ".join(f"MIN({c}), CAST(ROUND(AVG({c})) AS INTEGER), MAX({c})" for c in COLS)


class MeasureStore:
    def __init__(self, path: Path):
        self.path = Path(path)
        self.damaged = False  # found while it was read or written: store_for puts the file aside
        self.db = MeasureDatabase(self.path)
        self.db.migrate()
        self._first: dict[int, int] = {}  # METER-SETTINGS-OLDEST-2800: {meter: its first hour}, see _first_hours
        self._first_lock = threading.Lock()
        self._changed = 0

    @contextlib.contextmanager
    def _watched(self) -> Iterator[None]:
        try:
            yield
        except sqlite3.DatabaseError as exc:
            self.damaged = self.damaged or _damaged(exc)
            raise

    @contextlib.contextmanager
    def _write(self, label: str, durable: bool = False) -> Iterator[sqlite3.Connection]:
        with self._watched(), self.db.connection(label=f"measure.{label}", durable=durable) as conn:
            yield conn

    @contextlib.contextmanager
    def _read(self, label: str) -> Iterator[sqlite3.Connection]:
        with self._watched(), self.db.connection(mode="read", label=f"measure.{label}") as conn:
            yield conn

    # ---------------------------------------------------------------- writing

    def add(self, rows: Sequence[Row]) -> int:
        """Store readings; one that is there already is left as it is. The number that was new."""
        if not rows:
            return 0
        sql = f"INSERT OR IGNORE INTO detail(ts, m, {', '.join(COLS)}) VALUES ({', '.join('?' * (2 + len(COLS)))})"
        with self._write("add") as conn:
            ids = _ids(conn)
            before = conn.total_changes
            named = sum(1 for ext in {r[0] for r in rows} if ext not in ids)
            conn.executemany(sql, sorted((ts, _need(conn, ids, ext), *(v.get(c) for c in COLS)) for ext, ts, v in rows))
            return conn.total_changes - before - named

    def _hours_done(self, conn: sqlite3.Connection) -> int | None:
        """The first epoch hour that was not summed up yet; None while nothing is stored."""
        row = conn.execute("SELECT value FROM meta WHERE key = 'hours_done'").fetchone()
        if row is not None:
            return int(row[0])
        first = conn.execute("SELECT MIN(ts) FROM detail").fetchone()[0]
        return None if first is None else int(first) // HOUR_S

    def roll(self, now: float) -> int:
        """Sum up every hour that is over (and can get no more readings). The number of hours that were."""
        until = int(now - GAP_S) // HOUR_S
        total = 0
        while True:
            with self._read("roll.look") as conn:
                done = self._hours_done(conn)
                nxt = None if done is None else conn.execute("SELECT MIN(ts) FROM detail WHERE ts >= ?", (done * HOUR_S,)).fetchone()[0]
            if done is None or done >= until or nxt is None:
                return total
            first = max(done, int(nxt) // HOUR_S)  # nothing was read in the hours between
            last = min(first + ROLL_HOURS, until)
            if last <= first:
                return total
            with self._write("roll") as conn:
                conn.execute(f"INSERT OR REPLACE INTO hours(m, h, n, {', '.join(HOUR_COLS)}) SELECT m, ts / {HOUR_S} AS h, COUNT(*), {_SUM_UP} FROM detail "
                             "WHERE ts >= ? AND ts < ? GROUP BY m, h", (first * HOUR_S, last * HOUR_S))
                conn.execute("INSERT INTO meta(key, value) VALUES ('hours_done', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", (last,))
            self._hours_changed(first)
            total += last - first

    def prune(self, *, detail_before: int, hours_before: int) -> dict[str, int]:
        """Delete what is past its time, in batches (other writers get the gate between them). A reading of an hour that was not summed
        up yet stays, and an hour is deleted whole."""
        detail_before -= detail_before % HOUR_S
        with self._read("prune.look") as conn:
            done = self._hours_done(conn)
        removed = {"detail": 0, "hours": 0}
        for table, sql, limit in (("detail", "DELETE FROM detail WHERE (ts, m) IN (SELECT ts, m FROM detail WHERE ts < ? LIMIT ?)", min(detail_before, (done or 0) * HOUR_S)),
                                  ("hours", "DELETE FROM hours WHERE (m, h) IN (SELECT m, h FROM hours WHERE h < ? LIMIT ?)", hours_before // HOUR_S)):
            while True:
                with self._write(f"prune.{table}") as conn:
                    n = conn.execute(sql, (limit, PRUNE_BATCH)).rowcount
                removed[table] += max(n, 0)
                if table == "hours" and n > 0:
                    self._hours_changed(None)
                if n < PRUNE_BATCH:
                    break
        return removed

    def forget_ids(self) -> None:
        """RESTORE-SAFE-2820: the whole file was put back under this store."""
        self._hours_changed(None)

    def _hours_changed(self, since: int | None) -> None:
        """Hours were deleted or imported (None), or were written from the hour `since` on: a first hour that this can have changed is read again."""
        with self._first_lock:
            self._changed += 1
            self._first = {} if since is None else {m: h for m, h in self._first.items() if h < since}

    # ---------------------------------------------------------------- reading (whole numbers, as stored)

    def hours(self, ext: str, col: str, start: int, end: int) -> list[tuple[int, int, int, int]]:
        """(the hour, least, mean, greatest) of the hours that were summed up."""
        assert col in COLS
        with self._read("hours") as conn:
            return [(r[0] * HOUR_S, r[1], r[2], r[3]) for r in conn.execute(
                f"SELECT h, {col}_lo, {col}_av, {col}_hi FROM hours WHERE m = (SELECT meter_id FROM meter_map WHERE ext_id = ?) AND h >= ? AND h < ? AND {col}_av IS NOT NULL ORDER BY h",
                (ext, start // HOUR_S, -(-end // HOUR_S))).fetchall()]

    def readings(self, exts: Sequence[str], cols: Sequence[str], start: int, end: int, factors: Factors | None = None) -> dict[tuple[str, str], list[tuple[int, int]]]:
        """{(meter, column): [(when it was read, value)]}."""
        out: dict[tuple[str, str], list[tuple[int, int]]] = {(e, c): [] for e in exts for c in cols}
        with self._read("readings") as conn:
            ids = {m: e for e, m in _ids(conn).items() if e in set(exts)}
            for r in conn.execute(f"SELECT ts, m, {', '.join(_as_read(cols, factors, ids, start, end))} FROM detail WHERE ts >= ? AND ts < ? ORDER BY ts", (start, end)):
                if (e := ids.get(r[1])) is not None:
                    for c, v in zip(cols, r[2:]):
                        if v is not None:
                            out[e, c].append((r[0], round(v)))
        return out

    def steps(self, exts: Sequence[str], cols: Sequence[str], start: int, end: int, *, hourly: bool,
              factors: Factors | None = None) -> dict[tuple[str, str], list[tuple[int, float, float, float, int]]]:
        """{(meter, column): [(start of the quarter hour or of the hour, least, mean, greatest, readings)]}, only where something was read. The hour in
        which a correction of the ratio was saved holds readings of both: it is worked out from them, and is not there once they were deleted."""
        out: dict[tuple[str, str], list[tuple[int, float, float, float, int]]] = {(e, c): [] for e in exts for c in cols}
        with self._read("steps") as conn:
            ids = {m: e for e, m in _ids(conn).items() if e in set(exts)}
            if not ids:
                return out
            marks, step = ", ".join("?" * len(ids)), HOUR_S if hourly else QUARTER_S
            if hourly:
                done = self._hours_done(conn) or 0
                pick = ", ".join(f"{c}_lo, {c}_av, {c}_hi" for c in cols)
                for r in conn.execute(f"SELECT m, h, n, {pick} FROM hours WHERE m IN ({marks}) AND h >= ? AND h < ? ORDER BY m, h", (*ids, start // HOUR_S, min(-(-end // HOUR_S), done))):
                    at, e = r[1] * HOUR_S, ids[r[0]]
                    by = _factor((factors or {}).get(e, ()), at, at + HOUR_S)
                    for i, c in enumerate(cols):
                        lo, av, hi = r[3 + 3 * i:6 + 3 * i]
                        n = r[2]
                        if av is not None and by != 1 and c in RATIO_COLS:
                            if by is None:
                                [one] = _as_read([c], factors, {r[0]: e}, at, at + HOUR_S)
                                lo, av, hi, n = conn.execute(f"SELECT MIN({one}), AVG({one}), MAX({one}), COUNT({one}) FROM detail WHERE ts >= ? AND ts < ? AND m = ?",
                                                             (at, at + HOUR_S, r[0])).fetchone()
                            else:
                                lo, av, hi = lo * by, av * by, hi * by
                        if av is not None:
                            out[e, c].append((at, lo, av, hi, n))
                start = max(start, done * HOUR_S)
            pick = ", ".join(f"MIN({c}), AVG({c}), MAX({c}), COUNT({c})" for c in _as_read(cols, factors, ids, start, end))
            for r in conn.execute(f"SELECT m, ts / {step} AS b, {pick} FROM detail WHERE ts >= ? AND ts < ? AND m IN ({marks}) GROUP BY m, b ORDER BY m, b", (start, end, *ids)):
                for i, c in enumerate(cols):
                    lo, av, hi, n = r[2 + 4 * i:6 + 4 * i]
                    if n:
                        out[ids[r[0]], c].append((r[1] * step, lo, av, hi, n))
        return out

    def quarter_hours(self, start: int, end: int, factors: Factors | None = None) -> dict[str, dict[int, float]]:
        """{meter: {number of the quarter hour since `start`: mean power in W}} of every meter."""
        out: dict[str, dict[int, float]] = {}
        with self._read("lines") as conn:
            names = {m: e for e, m in _ids(conn).items()}
            [p] = _as_read(["p"], factors, names, start, end)
            for m, b, v in conn.execute(f"SELECT m, (ts - ?) / ? AS b, AVG({p}) FROM detail WHERE ts >= ? AND ts < ? AND p IS NOT NULL GROUP BY m, b", (start, QUARTER_S, start, end)):
                out.setdefault(names[m], {})[b] = v
        return out

    def _first_hours(self, conn: sqlite3.Connection, meters: Iterable[int], seen: int) -> dict[int, int]:
        """{meter: the first hour that is kept of it}, without the meters that have none. The old end of the table is read once for each meter, and again
        after hours were deleted: on a computer that just started every meter costs reads of the disk (METER-SETTINGS-OLDEST-2800). `seen`: `_changed`
        from before `conn` was opened, because the connection goes on reading the file as it was then."""
        with self._first_lock:
            known = self._first
        wanted = list(meters)
        found = {m: int(h) for m in wanted if m not in known and (h := conn.execute("SELECT MIN(h) FROM hours WHERE m = ?", (m,)).fetchone()[0]) is not None}
        if found:
            with self._first_lock:
                if seen == self._changed:  # what was read before a deletion is not kept after it
                    self._first = {**self._first, **found}
        return {m: h for m in wanted if (h := found.get(m, known.get(m))) is not None}

    def first_at(self, exts: Sequence[str]) -> int | None:
        """The oldest thing kept of these meters."""
        seen = self._changed
        with self._read("first") as conn:
            ids = _ids(conn)
            hours = self._first_hours(conn, [ids[e] for e in exts if e in ids], seen).values()
            detail = conn.execute("SELECT MIN(ts) FROM detail").fetchone()[0] if any(e in ids for e in exts) else None
        found = [h * HOUR_S for h in hours] or ([int(detail)] if detail is not None else [])
        return min(found) if found else None

    # ---------------------------------------------------------------- size

    def last_hour(self) -> int | None:
        with self._read("last_hour") as conn:
            return conn.execute("SELECT MAX(h) FROM hours").fetchone()[0]

    def hours_in(self, after: int, until: int) -> int:
        """How many hours of all the meters are kept in (after, until]."""
        with self._read("hours_in") as conn:
            return int(conn.execute("SELECT COUNT(*) FROM hours WHERE h > ? AND h <= ?", (after, until)).fetchone()[0])

    def counts(self) -> dict[str, int]:
        with self._read("counts") as conn:
            return {t: int(conn.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0]) for t in ("detail", "hours")}

    def oldest(self) -> dict[str, int | None]:
        """When the first reading and the first hour that are still kept are from, in seconds; None = there is none (METER-SETTINGS-2790)."""
        seen = self._changed
        with self._read("oldest") as conn:
            hour = min(self._first_hours(conn, _ids(conn).values(), seen).values(), default=None)
            return {"detail": conn.execute("SELECT MIN(ts) FROM detail").fetchone()[0], "hours": None if hour is None else hour * HOUR_S}

    def held(self) -> dict[str, int]:
        """The same for the settings page: counted in a small file, worked out from the first and the last hour of each meter and the size
        in a big one (counting half a gigabyte takes seconds on a small computer)."""
        if self.file_bytes() < COUNT_UP_TO:
            return self.counts()
        seen = self._changed
        with self._read("held") as conn:
            hours = sum(int(conn.execute("SELECT MAX(h) FROM hours WHERE m = ?", (m,)).fetchone()[0] or first) - first + 1
                        for m, first in self._first_hours(conn, _ids(conn).values(), seen).items())
            pages, free, size = (int(conn.execute(f"PRAGMA {p}").fetchone()[0]) for p in ("page_count", "freelist_count", "page_size"))
        return {"detail": max(0, ((pages - free) * size - hours * HOUR_ROW_BYTES) // DETAIL_ROW_BYTES), "hours": hours}

    def file_bytes(self) -> int:
        total = 0
        for suffix in ("", "-wal", "-shm"):
            with contextlib.suppress(OSError):
                total += os.path.getsize(str(self.path) + suffix)
        return total

    # ---------------------------------------------------------------- backup / restore (services/energy_backup.py)

    def copy_to(self, dest: Path) -> None:
        """A consistent copy (SQLite online backup; readers and the sampler keep running)."""
        with contextlib.closing(sqlite3.connect(self.path, timeout=10)) as src, contextlib.closing(sqlite3.connect(dest)) as dst:
            src.backup(dst)

    def import_file(self, archived: Path, allowed: set[str], replace: bool) -> dict[str, int]:
        """The readings and the hours of an archived file (opened read-only), only for the meters in `allowed`, in one transaction. A file
        that is none of ours, or of a newer version, is refused (ValueError)."""
        with contextlib.closing(sqlite3.connect(f"file:{archived.as_posix()}?mode=ro", uri=True)) as src:
            try:
                if not 0 < _version(src) <= SCHEMA_VERSION:
                    raise ValueError("measurements file not supported")
                names = {m: e for e, m in _ids(src).items() if e in allowed}
                done = src.execute("SELECT value FROM meta WHERE key = 'hours_done'").fetchone()
            except sqlite3.DatabaseError as exc:
                raise ValueError("not a measurements file") from exc
            counts = {"detail": 0, "hours": 0}
            verb = "INSERT OR REPLACE" if replace else "INSERT OR IGNORE"
            with self._write("import", durable=True) as conn:
                ids = _ids(conn)
                new = {m: _need(conn, ids, e) for m, e in names.items()}
                for table, first, second, cols in (("detail", "ts", "m", COLS), ("hours", "h", "m", ("n", *HOUR_COLS))):
                    if replace:
                        conn.executemany(f"DELETE FROM {table} WHERE m = ?", [(m,) for m in new.values()])
                    rows = _archived(src, f"SELECT {second}, {first}, {', '.join(cols)} FROM {table} ORDER BY {first}, {second}")
                    sql = f"{verb} INTO {table}({second}, {first}, {', '.join(cols)}) VALUES ({', '.join('?' * (2 + len(cols)))})"
                    before = conn.total_changes
                    conn.executemany(sql, ((new[r[0]], *r[1:]) for r in rows if r[0] in new))
                    counts[table] = conn.total_changes - before
                if done is not None:  # what the archive did not sum up yet is summed up here
                    conn.execute("INSERT INTO meta(key, value) VALUES ('hours_done', ?) ON CONFLICT(key) DO UPDATE SET value = MIN(value, excluded.value)", (int(done[0]),))
            self._hours_changed(None)
        return counts


def _archived(src: sqlite3.Connection, sql: str) -> Iterator[sqlite3.Row]:
    """The rows of an archived file. What is wrong with it is never taken for a fault of the file they are written to."""
    try:
        yield from src.execute(sql)
    except sqlite3.DatabaseError as exc:
        raise ValueError("not a measurements file") from exc


# ---------------------------------------------------------------- the line of a chart

def _scaled(key: str, v: float) -> float:
    s = SCALE[key]
    return round(v / s, len(str(s)) - 1)


def _step_start(ts: int, step: int, tz: ZoneInfo) -> int:
    """The beginning of the step a moment is in. A quarter of a day and a day begin with the local clock."""
    if step <= HOUR_S:
        return ts - ts % step
    at = dt.datetime.fromtimestamp(ts, tz)
    return int(at.replace(hour=at.hour - at.hour % (step // HOUR_S), minute=0, second=0, microsecond=0, fold=0).timestamp())


def _next_step(start: int, step: int, tz: ZoneInfo) -> int:
    if step <= HOUR_S:
        return start + step
    at = dt.datetime.fromtimestamp(start, tz)
    part = step // HOUR_S
    hour = at.hour - at.hour % part + part
    day = at.date() + dt.timedelta(days=hour // 24)
    return int(dt.datetime(day.year, day.month, day.day, hour % 24, tzinfo=tz).timestamp())


def step_of(start: int, end: int, detail_from: int) -> int | None:
    """The step for a length of time: None = the readings themselves. What is older than the readings is read from the hours."""
    length = end - start
    if length <= 2 * 86400 and start < detail_from:
        return HOUR_S
    return None if length <= 3 * HOUR_S else QUARTER_S if length <= 2 * 86400 else HOUR_S if length <= 10 * 86400 else 6 * HOUR_S if length <= 45 * 86400 else 86400


def nothing(ext: str, slot: str | None, measured: bool) -> dict[str, Any]:
    return {"meter_id": ext, "slot": slot, "t": [], "v": [], "lo": None, "hi": None, "min": None, "max": None, "mean": None, "reason": "no_history" if measured else "not_measured"}


def _of_readings(key: str, points: list[tuple[int, int]]) -> dict[str, Any]:
    t: list[int] = []
    v: list[float | None] = []
    for at, value in points:
        if t and at - t[-1] > GAP_S:
            t.append(t[-1] + GAP_S)
            v.append(None)
        t.append(at)
        v.append(_scaled(key, value))
    least, most = min(points, key=lambda p: p[1]), max(points, key=lambda p: p[1])
    return {"t": t, "v": v, "lo": None, "hi": None, "min": {"t": least[0], "v": _scaled(key, least[1])}, "max": {"t": most[0], "v": _scaled(key, most[1])},
            "mean": _scaled(key, sum(p[1] for p in points) / len(points))}


def _of_steps(key: str, points: list[tuple[int, float, float, float, int]], start: int, end: int, step: int, tz: ZoneInfo) -> dict[str, Any]:
    bins: dict[int, list[float]] = {}  # start -> least, sum, greatest, readings
    for at, lo, av, hi, n in points:
        b = bins.setdefault(_step_start(at, step, tz), [lo, 0.0, hi, 0])
        b[0], b[1], b[2], b[3] = min(b[0], lo), b[1] + av * n, max(b[2], hi), b[3] + n
    t: list[int] = []
    at = _step_start(start, step, tz)
    while at < end:
        t.append(at)
        at = _next_step(at, step, tz)
    got = [bins.get(x) for x in t]
    least, most = min(points, key=lambda p: p[1]), max(points, key=lambda p: p[3])
    return {"t": t, "v": [None if b is None else _scaled(key, b[1] / b[3]) for b in got], "lo": [None if b is None else _scaled(key, b[0]) for b in got],
            "hi": [None if b is None else _scaled(key, b[2]) for b in got], "min": {"t": _step_start(least[0], step, tz), "v": _scaled(key, least[1])},
            "max": {"t": _step_start(most[0], step, tz), "v": _scaled(key, most[3])}, "mean": _scaled(key, sum(p[2] * p[4] for p in points) / sum(p[4] for p in points))}


def lines(store: MeasureStore, exts: Sequence[str], key: str, slots: Sequence[str | None], start: int, end: int, *, detail_from: int, tz: ZoneInfo,
          measured: set[tuple[str, str | None]], factors: Factors | None = None) -> dict[str, Any]:
    """One measurement of some meters between two instants, as `MeterHistory` answers it. `measured`: the (meter, slot) pairs that have a
    sensor now, to tell "nothing was read yet" from "this meter does not measure it"."""
    step = step_of(start, end, detail_from)
    cols = [COLUMNS[key, s] for s in slots]
    found: Mapping[tuple[str, str], Sequence[Any]]
    if step is None:
        found = store.readings(exts, cols, start, end, factors)
    else:
        found = store.steps(exts, cols, _step_start(start, step, tz), end, hourly=step >= HOUR_S, factors=factors)
    items = []
    for e in exts:
        for s, c in zip(slots, cols):
            points = list(found[e, c])
            if not points:
                items.append(nothing(e, s, (e, s) in measured))
                continue
            items.append({"meter_id": e, "slot": s, **(_of_readings(key, points) if step is None else _of_steps(key, points, start, end, step, tz)), "reason": None})
    return {"key": key, "unit": UNITS[key], "start": start, "end": end, "step_seconds": step, "kept_from": store.first_at(exts), "items": items}


# ---------------------------------------------------------------- one store for each file

_STORES: dict[str, MeasureStore] = {}
_STORES_LOCK = threading.Lock()
_TOLD: set[str] = set()  # the files that could not be opened and were spoken of in the log
T = TypeVar("T")


def _key(path: Path) -> str:
    return os.path.normcase(str(Path(path).resolve()))


def _put_aside(path: Path) -> None:
    """Rename a damaged file, with its log, so a new history can begin. It is never deleted here: at most ASIDE_MAX are kept, and then the
    damaged file stays where it is and there is no history until somebody removes some."""
    kept = [p for p in path.parent.glob(f"{path.name}.damaged-*") if not p.name.endswith(("-wal", "-shm"))]
    if len(kept) >= ASIDE_MAX:
        raise sqlite3.DatabaseError(f"the file is damaged, and {len(kept)} damaged ones are kept beside it already")
    name = f"{path.name}.damaged-{dt.datetime.now(dt.timezone.utc):%Y%m%d-%H%M%S-%f}"
    for suffix in ("", "-wal", "-shm"):
        if (part := path.with_name(path.name + suffix)).exists():
            part.rename(path.with_name(name + suffix))
    log.warning("the history of the electricity meters was damaged; it was renamed to %s and a new one begins (bills do not use it)", name)


def store_for(settings: Any) -> MeasureStore:
    """The history of an installation (`<data_dir>/measure.db`), made on first use. A damaged file is put aside and a new one begins."""
    path = Path(settings.data_dir) / FILE_NAME
    with _STORES_LOCK:
        store = _STORES.get(_key(path))
        if store is not None and not store.damaged and path.exists():
            return store
        if store is not None:
            store.db.close_pool()
            if store.damaged and path.exists():
                _put_aside(path)
        store = None
        try:
            store = MeasureStore(path)
        except sqlite3.DatabaseError as exc:
            if not _damaged(exc):
                raise
        if store is None:  # here and not above: the exception holds the failed connection until its clause ends
            _put_aside(path)
            store = MeasureStore(path)
        _STORES[_key(path)] = store
        return store


def existing(settings: Any) -> MeasureStore | None:
    """The same, or None while nothing was ever stored (a read never makes the file) or while the file cannot be opened."""
    return opened(settings) if (Path(settings.data_dir) / FILE_NAME).exists() else None


def opened(settings: Any) -> MeasureStore | None:
    """`store_for`, or None while the file cannot be opened: charts are missing then, and nothing else stops. That is said once in the log."""
    path = Path(settings.data_dir) / FILE_NAME
    try:
        store = store_for(settings)
    except (sqlite3.Error, OSError):
        if _key(path) not in _TOLD:
            _TOLD.add(_key(path))
            log.warning("the history of the electricity meters cannot be opened; there are no charts until it can", exc_info=True)
        return None
    _TOLD.discard(_key(path))
    return store


def asked(settings: Any, read: Callable[[MeasureStore | None], T]) -> T:
    """`read` with the history of the installation. When the file turns out to be damaged while it is read, it is put aside and `read` is
    asked once more, with what is there then."""
    store = existing(settings)
    try:
        return read(store)
    except sqlite3.DatabaseError:
        if store is None or not store.damaged:
            raise
        return read(existing(settings))


def forget_store(path: Path) -> None:
    """Drop the store of a scratch folder (the restore drill) once the folder is gone."""
    with _STORES_LOCK:
        _STORES.pop(_key(path), None)


def _reset_for_tests() -> None:
    """Test seam: the module as a freshly started process has it (smplwise.test_reset; product code never calls it)."""
    with _STORES_LOCK:
        _STORES.clear()
        _TOLD.clear()


register_reset(__name__, ("_STORES", "_TOLD"), _reset_for_tests)
