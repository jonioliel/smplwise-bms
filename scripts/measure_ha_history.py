"""How much the state history (`ha_state_history`, services/ha_history.py) takes for an installation with many electricity meters:
rows, size, time to write and time to copy (HISTORY-SIZE-2790). Invented data only: a scratch database with the real schema, no
device, no network. The numbers of docs/changes/HISTORY-SIZE-2790.md come from here.

  python scripts/measure_ha_history.py --meters 20 107 --period 10 60 300 [--rows 400000] [--dir <scratch folder>]
  python scripts/measure_ha_history.py --old 1500000          what an older version stored: the cleaning and the space, with every wait

The rows go through the real `ha_history.record`, in the order of time (every sensor of every meter at each reading), so the pages of
the indexes are as full as they really get. A size at 30 days is the measured bytes per row times the rows of 30 days; the script says
how many rows it wrote and how many it calculated."""
from __future__ import annotations

import argparse
import datetime as dt
import gzip
import random
import shutil
import sqlite3
import sys
import tempfile
import time
from contextlib import closing, contextmanager
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "smplwise_vms" / "backend"))

from smplwise.db import Database  # noqa: E402
from smplwise.services import ha_history, ha_sync  # noqa: E402

DAYS = ha_history.RETENTION_DAYS
MB = 1024 * 1024
# (role, slot, the end of the entity id, a usual value, digits): the 12 measurements a three-phase meter usually gives
SENSORS = [("voltage", "1", "voltage_phase_1", 230, 1), ("voltage", "2", "voltage_phase_2", 230, 1), ("voltage", "3", "voltage_phase_3", 230, 1),
           ("current", "1", "current_phase_1", 12, 2), ("current", "2", "current_phase_2", 12, 2), ("current", "3", "current_phase_3", 12, 2),
           ("power", "1", "power_phase_1", 2.7, 3), ("power", "2", "power_phase_2", 2.7, 3), ("power", "3", "power_phase_3", 2.7, 3),
           ("power", "", "total_active_power", 8.1, 3), ("power_factor", "", "power_factor", 0.96, 3), ("frequency", "", "frequency", 50, 2)]


def iso(t: float) -> str:
    return dt.datetime.fromtimestamp(t, dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def build(path: Path, meters: int) -> tuple[Database, list[tuple[str, float, int]]]:
    db = Database(path)
    db.migrate()
    out = []
    with db.connection() as conn:
        for m in range(1, meters + 1):
            conn.execute("INSERT INTO energy_meters(id, source_ref, display_name, unit, unit_factor, max_kw, status, created_at, updated_at) VALUES (?, ?, ?, 'kWh', 1000, 100, 'active', ?, ?)",
                         (f"m{m}", f"sensor.panel_meter_{m:03d}_active_energy", f"Meter {m}", iso(0), iso(0)))
            for role, slot, name, usual, digits in SENSORS:
                eid = f"sensor.panel_meter_{m:03d}_{name}"
                conn.execute("INSERT INTO energy_meter_sensors(meter_id, role, slot, source_ref) VALUES (?, ?, ?, ?)", (f"m{m}", role, slot, eid))
                out.append((eid, usual, digits))
    return db, out


def value(rnd: random.Random, usual: float, digits: int) -> str:
    return f"{usual * rnd.uniform(0.9, 1.1):.{digits}f}"


def fill(db: Database, sensors: list[tuple[str, float, int]], period: int, rows: int, clock: list[float]) -> tuple[int, float, float]:
    """`rows` readings through the real record(): (calls, seconds, the time that passed in the data)."""
    rnd = random.Random(1)
    start, calls, spent = clock[0], 0, 0.0
    while calls < rows:
        clock[0] += period
        batch = [{"entity_id": e, "state": value(rnd, u, d), "last_changed": iso(clock[0])} for e, u, d in sensors]
        t = time.perf_counter()
        with db.connection(durable=False) as conn:
            for st in batch:
                ha_history.record(conn, st)
        spent += time.perf_counter() - t
        calls += len(batch)
    return calls, spent, clock[0] - start


def size(db: Database) -> dict[str, float]:
    with closing(sqlite3.connect(db.path)) as conn:
        conn.execute("PRAGMA wal_checkpoint(TRUNCATE)")
        pages, free, page = (conn.execute(f"PRAGMA {p}").fetchone()[0] for p in ("page_count", "freelist_count", "page_size"))
        n = conn.execute("SELECT COUNT(*) FROM ha_state_history").fetchone()[0]
    return {"bytes": pages * page, "free": free * page, "rows": n}


def one_state_ms(db: Database, sensors: list[tuple[str, float, int]], clock: list[float], n: int = 1500) -> float:
    """One whole state change as the feed writes it: its own transaction, the mirror row and the history."""
    rnd = random.Random(2)
    t = time.perf_counter()
    for i in range(n):
        e, u, d = sensors[i % len(sensors)]
        if i % len(sensors) == 0:
            clock[0] += 10
        at = iso(clock[0])
        with db.connection(durable=False) as conn:
            ha_sync.upsert_state(conn, {"entity_id": e, "state": value(rnd, u, d), "last_changed": at, "last_updated": at, "attributes": {}})
    return (time.perf_counter() - t) * 1000 / n


def copy_times(db: Database, folder: Path) -> dict[str, float]:
    copy = folder / "copy.db"
    t = time.perf_counter()
    with closing(sqlite3.connect(db.path)) as src, closing(sqlite3.connect(copy)) as dst:
        src.backup(dst)
    copied = time.perf_counter() - t
    t = time.perf_counter()
    with copy.open("rb") as src_f, gzip.open(folder / "copy.gz", "wb", compresslevel=6) as dst_f:
        shutil.copyfileobj(src_f, dst_f, MB)
    out = {"copy_s": copied, "gzip_s": time.perf_counter() - t, "gzip_bytes": (folder / "copy.gz").stat().st_size}
    copy.unlink()
    (folder / "copy.gz").unlink()
    return out


def clean(folder: Path, meters: int, rows: int, clock: list[float]) -> None:
    """A database an older version filled: how long the cleaning takes, how long anybody waits for it, and the rebuild of the file."""
    db, sensors = build(folder / "old.db", meters)
    rnd, n = random.Random(3), 0
    while n < rows:
        clock[0] += 60
        at = iso(clock[0])
        with db.connection(durable=False) as conn:
            conn.executemany("INSERT INTO ha_state_history(entity_id, state, changed_at, recorded_at) VALUES (?, ?, ?, ?)", [(e, value(rnd, u, d), at, at) for e, u, d in sensors])
        n += len(sensors)
    was = size(db)
    holds: list[float] = []
    real = Database.connection

    @contextmanager
    def timed(self: Database, *args: Any, **kw: Any) -> Any:
        with real(self, *args, **kw) as conn:
            t = time.perf_counter()
            yield conn
            if kw.get("label") == "history.thin":
                holds.append(time.perf_counter() - t)

    Database.connection = timed  # type: ignore[method-assign]
    passes, t, removed, disk = 0, time.perf_counter(), 0, written()
    while True:
        out = ha_history.thin_meters(db)
        passes, removed = passes + 1, removed + out["removed"]
        if not out["pending"]:
            break
    took = time.perf_counter() - t
    Database.connection = real  # type: ignore[method-assign]
    disk = written() - disk
    thin = size(db)
    holds.sort()
    print(f"\n{meters} meters, {n} old rows, {was['bytes'] / MB:.0f} MB: {removed} deleted in {took:.1f} s of work = {passes} passes of 30 s; {len(holds)} write transactions, "
          f"half of them under {holds[len(holds) // 2] * 1000:.0f} ms, the longest {holds[-1] * 1000:.0f} ms; {disk / MB:.0f} MB written; {thin['free'] / MB:.0f} MB of {thin['bytes'] / MB:.0f} MB unused")
    last = [0.0]

    class Watched(sqlite3.Connection):
        """Notes when SQLite last asked whether to go on: the end of the part that can be given up."""

        def set_progress_handler(self, handler: Any, n: int) -> None:  # type: ignore[override]
            def noted() -> int:
                last[0] = time.perf_counter()
                return handler()
            super().set_progress_handler(noted, n)

    real_connect = sqlite3.connect
    sqlite3.connect = lambda *args, **kw: real_connect(*args, **{"factory": Watched, **kw})  # type: ignore[assignment]
    t = time.perf_counter()
    out = db.compact(min_free_bytes=1, min_free_share=0.01, max_s=60)
    end = time.perf_counter()
    sqlite3.connect = real_connect  # type: ignore[assignment]
    now = size(db)
    print(f"  the rebuild: {out}; the part that can be given up took {last[0] - t:.2f} s, the whole call with its checkpoint {end - t:.2f} s; the file is {now['bytes'] / MB:.0f} MB")


def written() -> int:
    """Bytes this process handed to the disk (Linux); unlike times it does not depend on what else the machine does."""
    try:
        return int(dict(line.split(": ") for line in Path("/proc/self/io").read_text().splitlines())["write_bytes"])
    except OSError:
        return 0


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--meters", type=int, nargs="+", default=[20, 107])
    ap.add_argument("--period", type=int, nargs="+", default=[10, 60, 300], help="seconds between two changes of a sensor")
    ap.add_argument("--rows", type=int, default=400_000, help="readings written for each number of meters")
    ap.add_argument("--old", type=int, default=0, help="only the cleaning, of this many rows")
    ap.add_argument("--dir", type=Path, default=None)
    a = ap.parse_args()
    clock = [time.time() - DAYS * 86400]
    ha_history.now_iso = lambda: iso(clock[0])  # the receipt time follows the invented time
    print(f"python {sys.version.split()[0]}, sqlite {sqlite3.sqlite_version}, {len(SENSORS)} sensors a meter, kept {DAYS} days")
    for meters in a.meters:
        with tempfile.TemporaryDirectory(dir=a.dir, ignore_cleanup_errors=True) as tmp:
            folder = Path(tmp)
            if a.old:
                clean(folder, meters, a.old, clock)
                continue
            db, sensors = build(folder / "main.db", meters)
            empty = size(db)
            calls, spent, _ = fill(db, sensors, min(a.period), a.rows, clock)
            full = size(db)
            grown: Any = full["bytes"] - empty["bytes"]
            per_row = grown / max(1, full["rows"])
            t = copy_times(db, folder)
            state_ms = one_state_ms(db, sensors, clock)
            print(f"\n{meters} meters: {calls} readings -> {full['rows']} rows, {grown / MB:.1f} MB = {per_row:.0f} bytes a row; {spent / calls * 1e6:.0f} us a reading; "
                  f"one state change {state_ms:.2f} ms; copy {full['bytes'] / MB / t['copy_s']:.0f} MB/s; packed to {100 * t['gzip_bytes'] / full['bytes']:.0f}% at {full['bytes'] / MB / t['gzip_s']:.0f} MB/s")
            if full["rows"] < calls:  # the rows are thinned: the whole month can be written, and is the same for every period up to an hour
                month, sensors = build(folder / "month.db", meters)
                empty = size(month)
                fill(month, sensors, 3600, len(sensors) * 24 * DAYS, clock)  # the last value of every hour
                whole, t = size(month), copy_times(month, folder)
                print(f"  {DAYS} days, whatever the period: {whole['rows'] / 1e6:.2f} M rows, {(whole['bytes'] - empty['bytes']) / MB:.0f} MB, "
                      f"copy {t['copy_s']:.1f} s, pack {t['gzip_s']:.1f} s to {t['gzip_bytes'] / MB:.0f} MB (written, not calculated)")
                continue
            for period in a.period:
                rows = meters * len(SENSORS) * DAYS * 86400 // period
                b = rows * per_row
                print(f"  a change every {period:>3} s, {DAYS} days: {rows / 1e6:6.1f} M rows, {b / MB / 1024:6.2f} GB, writing {rows / DAYS * spent / calls:6.0f} s a day, "
                      f"copy {b / full['bytes'] * t['copy_s']:5.0f} s, pack {b / full['bytes'] * t['gzip_s']:6.0f} s to {b * t['gzip_bytes'] / full['bytes'] / MB / 1024:5.2f} GB (calculated)")


if __name__ == "__main__":
    main()
