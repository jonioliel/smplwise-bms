"""How much the state history (`ha_state_history`, services/ha_history.py) takes for an installation with many electricity meters:
rows, size, time to write and time to copy (HISTORY-SIZE-2790). Invented data only: a scratch database with the real schema, no
device, no network. The numbers of docs/changes/HISTORY-SIZE-2790.md come from here.

  python scripts/measure_ha_history.py --meters 20 107 --period 10 60 300 [--rows 400000] [--dir <scratch folder>]
  python scripts/measure_ha_history.py --states 6000           one state of the feed, before this row and with it, in turns
  python scripts/measure_ha_history.py --aged 1284 100000      the deletion after 30 days (every version): the lock, and who waits for it

The rows go through the real `ha_history.record`, in the order of time (every sensor of every meter at each reading), so the pages of
the indexes are as full as they really get. A size at 30 days is the measured bytes per row times the rows of 30 days; the script says
how many rows it wrote and how many it calculated."""
from __future__ import annotations

import argparse
import datetime as dt
import gzip
import os
import random
import shutil
import sqlite3
import sys
import tempfile
import threading
import time
from contextlib import closing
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
    db = Database(path, pool=True)  # as the app opens it: without the pool every write opens the file again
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


def fill_old(db: Database, sensors: list[tuple[str, float, int]], when: list[float]) -> int:
    """What a version before 2.79 stored: a row for every sensor at each of these times. One transaction, no wait for the disk: it is not measured."""
    rnd, n = random.Random(3), 0
    with closing(sqlite3.connect(db.path)) as conn, conn:
        conn.execute("PRAGMA synchronous=OFF")
        for t in when:
            at = iso(t)
            conn.executemany("INSERT INTO ha_state_history(entity_id, state, changed_at, recorded_at) VALUES (?, ?, ?, ?)", [(e, value(rnd, u, d), at, at) for e, u, d in sensors])
            n += len(sensors)
    return n


def ms(times: list[float]) -> str:
    s = sorted(times) or [0.0]
    return f"{len(s)} times, half under {s[len(s) // 2] * 1000:.1f} ms, 99% under {s[len(s) * 99 // 100] * 1000:.0f} ms, the longest {s[-1] * 1000:.0f} ms"


def record_before(conn: sqlite3.Connection, st: dict[str, Any]) -> bool:
    """`ha_history.record` as it was before 2.79."""
    eid, changed = st["entity_id"], ha_history._norm(st["last_changed"])
    last = conn.execute("SELECT state, changed_at FROM ha_state_history WHERE entity_id = ? ORDER BY changed_at DESC, id DESC LIMIT 1", (eid,)).fetchone()
    if last and last["changed_at"] == changed and last["state"] == st["state"]:
        return False
    conn.execute("INSERT INTO ha_state_history(entity_id, state, changed_at, recorded_at) VALUES (?, ?, ?, ?)", (eid, st["state"], changed, ha_history.now_iso()))
    return True


def writes(folder: Path, meters: int, n: int, clock: list[float]) -> None:
    """One state of a meter as the feed writes it, from asking for the lock to the end of the commit: before this row and with it, in turns in
    one process on two databases of the same content, so both meet the same load."""
    after, now = ha_history.record, time.time()
    dbs = {}
    for name in ("before", "after"):
        (folder / name).mkdir()
        dbs[name], sensors = build(folder / name / "main.db", meters)
        old = fill_old(dbs[name], sensors, [now - 3 * 86400 + 60 * i for i in range(200_000 // len(sensors))])
    took: dict[str, list[float]] = {"before": [], "after": []}
    rnd, was, t0 = random.Random(5), load(), clock[0]
    for i in range(n):
        e, u, d = sensors[i % len(sensors)]
        clock[0] = now + 60 * (i // len(sensors))
        st = {"entity_id": e, "state": value(rnd, u, d), "last_changed": iso(clock[0]), "last_updated": iso(clock[0]), "attributes": {}}
        for name in ("before", "after") if i % 2 else ("after", "before"):
            ha_history.record = record_before if name == "before" else after
            t = time.perf_counter()
            with dbs[name].connection(durable=False) as conn:
                ha_sync.upsert_state(conn, st)
            took[name].append(time.perf_counter() - t)
    ha_history.record, clock[0] = after, t0
    print(f"\n{meters} meters, {old} old rows, {n} states in each; at the start {was}, at the end {load()}")
    for name, times in took.items():
        print(f"  a state, {name}: {ms(times)}, mean {sum(times) / len(times) * 1000:.2f} ms; rows added {size(dbs[name])['rows'] - old}")


def aging(folder: Path, meters: int, per_pass: int, passes: int) -> None:
    """The deletion after RETENTION_DAYS (`prune_db`, in every version): how long it holds the write lock (its commit included) when a pass finds
    `per_pass` rows that are too old, and how long another writer - one state of the feed at a time - waits, without it and next to it."""
    db, sensors = build(folder / "old.db", meters)
    now, top, rounds = time.time(), 30 + passes, max(1, round(per_pass / len(sensors)))
    for k in range(passes):  # the k-th batch is older than top - k - 1 days, and younger than top - k
        fill_old(db, sensors, [now - (top - k - 0.5) * 86400 + i for i in range(rounds)])
    fill_old(db, sensors, [now - 20 * 86400 + 60 * i for i in range(200_000 // len(sensors))])
    was = size(db)
    held: dict[str, list[float]] = {"the deletion": []}
    waited: dict[str, list[float]] = {"alone": [], "next to it": []}
    refused = {"alone": 0, "next to it": 0, "the deletion": 0}
    phase, stop = ["alone"], threading.Event()

    def feed() -> None:
        r = random.Random(4)
        while not stop.is_set():
            name, (e, u, d), at = phase[0], r.choice(sensors), iso(time.time())
            t = time.perf_counter()
            try:
                with db.connection(durable=False) as conn:
                    ha_sync.upsert_state(conn, {"entity_id": e, "state": value(r, u, d), "last_changed": at, "last_updated": at, "attributes": {}})
            except sqlite3.OperationalError:  # no turn within 10 s: a person would get an error
                refused[name] += 1
            waited[name].append(time.perf_counter() - t)
            time.sleep(0.02)

    other = threading.Thread(target=feed, daemon=True)
    other.start()
    time.sleep(10)
    phase[0], loaded, k = "next to it", load(), 0
    while k < passes:
        real_prune, inside = ha_history.prune, [0.0]

        def prune(conn: sqlite3.Connection, days: int) -> int:
            inside[0] = time.perf_counter()  # the lock is ours from here
            return real_prune(conn, days)

        ha_history.prune = prune
        try:
            ha_history.prune_db(db, top - k - 1)
            held["the deletion"].append(time.perf_counter() - inside[0])
            k += 1
        except sqlite3.OperationalError:
            refused["the deletion"] += 1
        finally:
            ha_history.prune = real_prune
        time.sleep(0.5)
    stop.set()
    other.join()
    now_size = size(db)
    print(f"\n{was['rows']} rows, {was['bytes'] / MB:.0f} MB, {rounds * len(sensors)} too old rows a pass; {loaded}")
    print(f"  the deletion holds the write lock: {ms(held['the deletion'])}; {now_size['free'] / MB:.0f} MB are free for new rows; no turn within 10 s: {refused['the deletion']}")
    for name, times in waited.items():
        print(f"  one state of the feed, {name}: {ms(times)}; no turn within 10 s: {refused[name]}")


def load() -> str:
    """What else the machine does (Linux): jobs, and the share of the last ten seconds in which somebody waited for the disk."""
    try:
        return f"load {os.getloadavg()[0]:.0f}, waiting for the disk {Path('/proc/pressure/io').read_text().split('avg10=')[1].split()[0]}% of the time"
    except (AttributeError, OSError, IndexError):
        return "load unknown"


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--meters", type=int, nargs="+", default=[20, 107])
    ap.add_argument("--period", type=int, nargs="+", default=[10, 60, 300], help="seconds between two changes of a sensor")
    ap.add_argument("--rows", type=int, default=400_000, help="readings written for each number of meters")
    ap.add_argument("--states", type=int, default=0, help="only the time of a state, for this many")
    ap.add_argument("--aged", type=int, nargs="+", default=[], help="only the deletion after 30 days, with this many rows a pass")
    ap.add_argument("--dir", type=Path, default=None)
    a = ap.parse_args()
    clock = [time.time() - DAYS * 86400]
    ha_history.now_iso = lambda: iso(clock[0])  # the receipt time follows the invented time
    print(f"python {sys.version.split()[0]}, sqlite {sqlite3.sqlite_version}, {len(SENSORS)} sensors a meter, kept {DAYS} days")
    for meters in a.meters:
        with tempfile.TemporaryDirectory(dir=a.dir, ignore_cleanup_errors=True) as tmp:
            folder = Path(tmp)
            if a.states or a.aged:
                clock[0] = time.time()
                if a.states:
                    writes(folder, meters, a.states, clock)
                for n in a.aged:
                    (folder / str(n)).mkdir()
                    aging(folder / str(n), meters, n, 10 if n <= 10_000 else 2)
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
