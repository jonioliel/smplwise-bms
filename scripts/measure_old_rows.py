"""How long the housekeeping holds the write lock when many rows are past their time (HISTORY-DELETE-2800): after the add-on was off for
hours, or right after a person shortened a retention setting. Invented rows only: a scratch database with the real schema, no device, no
network. The numbers of docs/changes/HISTORY-DELETE-2800.md come from here.

  python scripts/measure_old_rows.py [--tables history audit ...] [--old 100000] [--young 50000] [--seconds 120] [--every 3] [--feed 0.02] [--idle]
                                     [--dir <scratch folder>]

Each table is filled with rows that are too old and rows that stay; then the product's own step and the janitor's checkpoint run every
`--every` seconds, while one state of the feed is written every `--feed` seconds. The product: a pass every 30 s and a few states a second.
`--idle` does the same without the deletion: on a shared disk only the difference means something, so run them side by side at the same
time, or in turns. A hold is counted as the product counts it: from having the lock to the end of the commit."""
from __future__ import annotations

import argparse
import datetime as dt
import os
import random
import sqlite3
import sys
import tempfile
import threading
import time
from collections import defaultdict
from contextlib import closing
from pathlib import Path
from typing import Any, Callable, Iterator

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "smplwise_vms" / "backend"))

from smplwise import audit, db as db_module  # noqa: E402
from smplwise.db import Database  # noqa: E402
from smplwise.services import device_activity, events_derive, generator_history, ha_history, ha_sync, temperature  # noqa: E402
from smplwise.services.energy_store import EnergyStore  # noqa: E402  (energy.db: a file and a lock of its own, deleted in batches already)

DAY = 86400


def iso(t: float) -> str:
    return dt.datetime.fromtimestamp(t, dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def times(now: float, old: int, young: int, keep_days: int) -> Iterator[tuple[int, float]]:
    """(number, when): `old` moments of the last three days before the limit, then `young` ones that stay."""
    for i in range(old):
        yield i, now - (keep_days + 4) * DAY + i * 3 * DAY / old
    for i in range(young):
        yield old + i, now - (0.9 - 0.8 * i / young) * min(keep_days, 10) * DAY


def history(rnd: random.Random, at: Iterator[tuple[int, float]]) -> tuple[str, Iterator[tuple]]:
    return ("INSERT INTO ha_state_history(entity_id, state, changed_at, recorded_at) VALUES (?, ?, ?, ?)",
            ((f"sensor.panel_meter_{i % 1284:04d}", f"{rnd.uniform(1, 400):.2f}", iso(t), iso(t)) for i, t in at))


def audited(rnd: random.Random, at: Iterator[tuple[int, float]]) -> tuple[str, Iterator[tuple]]:
    actions = ("map.view", "device.command", "camera.live", "session.refresh", "settings.read", "door.open")
    return ("""INSERT INTO audit_log(at, actor_user_id, actor_username, action, resource_type, resource_id, decision, reason, request_id, permission_revision, details_json)
               VALUES (?, ?, ?, ?, ?, ?, 'allow', NULL, ?, 12, ?)""",
            ((iso(t), f"u-{i % 40:032x}", f"user{i % 40}", rnd.choice(actions), "ha_entity", f"light.room_{i % 700}", f"{rnd.getrandbits(128):032x}",
              '{"service": "light.turn_on", "result": "ok", "via": "map"}') for i, t in at))


def event(rnd: random.Random, at: Iterator[tuple[int, float]]) -> tuple[str, Iterator[tuple]]:
    return ("""INSERT INTO events(id, source, raw_type, type, camera_id, channel, occurred_at, ended_at, received_at, dedup_key, created_at)
               VALUES (?, 'alertstream', 'VMD', 'motion', ?, ?, ?, ?, ?, ?, ?)""",
            ((f"{rnd.getrandbits(128):032x}", f"cam-{i % 32}", i % 32, iso(t), iso(t + 9), iso(t), f"alert|{i % 32}|VMD|{t:.3f}", iso(t)) for i, t in at))


def activity(rnd: random.Random, at: Iterator[tuple[int, float]]) -> tuple[str, Iterator[tuple]]:
    return ("""INSERT INTO device_activity(entity_id, domain, at_utc, kind, actor_type, via, confidence, context_id, from_json, to_json)
               VALUES (?, 'light', ?, 'power', 'person', 'arx', 'exact', ?, '{"state": "off", "brightness": null}', '{"state": "on", "brightness": 180}')""",
            ((f"light.room_{i % 700}", iso(t), f"{rnd.getrandbits(128):032x}") for i, t in at))


def temperatures(rnd: random.Random, at: Iterator[tuple[int, float]]) -> tuple[str, Iterator[tuple]]:
    return ("INSERT INTO infra_temp_samples(unit_id, ts, v) VALUES (?, ?, ?)", ((f"unit-{i % 40}", int(t), rnd.uniform(2, 8)) for i, t in at))


def generator(rnd: random.Random, at: Iterator[tuple[int, float]]) -> tuple[str, Iterator[tuple]]:
    return ("INSERT INTO generator_samples(device_id, role, ts, v) VALUES (?, ?, ?, ?)", ((f"gen-{i % 4}", f"role_{i % 12}", int(t), rnd.uniform(0, 400)) for i, t in at))


def energy(rnd: random.Random, at: Iterator[tuple[int, float]]) -> tuple[str, Iterator[tuple]]:
    return ("INSERT INTO readings(meter_id, ts, value_wh) VALUES (?, ?, ?)", ((1 + i % 107, int(t), i * 7) for i, t in at))


def in_one(db: Database, prune: Callable[[sqlite3.Connection], Any]) -> None:
    with db.connection(label="the step") as conn:
        prune(conn)


# name: (table, the column of its age, days kept, the rows, the product's step)
TABLES: dict[str, tuple[str, str, int, Callable[..., tuple[str, Iterator[tuple]]], Callable[[Database], Any]]] = {
    "history": ("ha_state_history", "recorded_at", 30, history, lambda db: ha_history.prune_db(db)),
    "audit": ("audit_log", "at", 365, audited, lambda db: audit.prune_db(db, 365)),
    "events": ("events", "occurred_at", 30, event, lambda db: events_derive.prune(db, 30)),
    "activity": ("device_activity", "at_utc", 90, activity, lambda db: device_activity.prune_db(db, force=True)),
    "temperature": ("infra_temp_samples", "ts", 35, temperatures, lambda db: in_one(db, lambda c: temperature.prune(c, time.time(), 365))),
    "generator": ("generator_samples", "ts", 3, generator, lambda db: in_one(db, lambda c: generator_history.prune(c, int(time.time())))),
    "energy": ("readings", "ts", 90, energy,
               lambda db: EnergyStore(db.path).prune(raw_before=int(time.time()) - 90 * DAY, intervals_before=0, daily_before=dt.date(2000, 1, 1))),
}


def ms(took: list[float]) -> str:
    s = sorted(took) or [0.0]
    return f"{len(s)} times, half under {s[len(s) // 2] * 1000:.0f} ms, 99% under {s[len(s) * 99 // 100] * 1000:.0f}, the longest {s[-1] * 1000:.0f}"


def load() -> str:
    try:
        return f"load {os.getloadavg()[0]:.0f}, waiting for the disk {Path('/proc/pressure/io').read_text().split('avg10=')[1].split()[0]}% of the time"
    except (AttributeError, OSError, IndexError):
        return "load unknown"


def measure(folder: Path, name: str, old: int, young: int, alone_s: float, seconds: float, every: float, idle: bool, feed_s: float) -> None:
    table, column, keep, rows, step = TABLES[name]
    now = time.time()
    db = EnergyStore(folder / "energy.db").db if name == "energy" else Database(folder / f"{name}.db", pool=True)  # as the app opens it: without the pool the last one to close copies everything under an exclusive lock
    db.migrate()
    with closing(sqlite3.connect(db.path)) as conn, conn:  # filling is not measured: no wait for the disk
        conn.execute("PRAGMA synchronous=OFF")
        conn.executemany(*rows(random.Random(1), times(now, old, young, keep)))
    with closing(sqlite3.connect(db.path)) as conn:
        conn.execute("PRAGMA wal_checkpoint(TRUNCATE)")
    limit: Any = int(now - keep * DAY) if column == "ts" else iso(now - keep * DAY)

    def left() -> int:
        with db.connection(mode="read") as conn:
            return conn.execute(f"SELECT COUNT(*) FROM {table} WHERE {column} < ?", (limit,)).fetchone()[0]

    held: dict[str, list[float]] = defaultdict(list)
    waited: list[float] = []
    refused = [0]
    real_end, stop = db_module._end_hold, threading.Event()

    def end(conn: sqlite3.Connection) -> None:
        mine = db_module._holders.get(id(conn))
        real_end(conn)
        if mine:
            held[mine[0]].append(time.monotonic() - mine[1])

    def feed() -> None:
        r, n = random.Random(4), 0
        while not stop.is_set():
            at, t = iso(time.time()), time.perf_counter()
            try:
                with db.connection(durable=False, label="the feed") as conn:
                    if name == "energy":
                        n += 1
                        conn.execute("INSERT INTO readings(meter_id, ts, value_wh) VALUES (500, ?, 1)", (int(now) + n,))
                    else:
                        ha_sync.upsert_state(conn, {"entity_id": f"sensor.other_{r.randrange(300)}", "state": f"{r.random():.3f}", "last_changed": at, "last_updated": at, "attributes": {}})
            except sqlite3.OperationalError:  # no turn within 10 s: a person would get an error
                refused[0] += 1
            waited.append(time.perf_counter() - t)
            time.sleep(feed_s)

    db_module._end_hold = end
    other = threading.Thread(target=feed, daemon=True)
    try:
        other.start()
        time.sleep(alone_s)
        alone = list(waited)
        held.clear()
        was, before, passes, begun, longest, missed = load(), left(), 0, time.perf_counter(), 0.0, 0
        while time.perf_counter() - begun < seconds:
            t = time.perf_counter()
            try:
                if not idle:
                    step(db)
            except sqlite3.OperationalError:  # the housekeeping goes on at its next pass
                missed += 1
            longest = max(longest, time.perf_counter() - t)
            db.checkpoint()  # the janitor's last step
            passes += 1
            time.sleep(max(0.0, every - (time.perf_counter() - t)))
        after, late = left(), load()
    finally:
        stop.set()
        other.join()
        db_module._end_hold = real_end
    mine = [s for label, all_of in held.items() if label != "the feed" for s in all_of]
    beside = waited[len(alone):]
    print(f"\n{name}{' (nothing deleted)' if idle else ''}: {before - after} of {before} old rows of {table} deleted, {young} stay; {was} at the start, {late} at the end")
    print(f"  {passes} passes, one every {every:g} s, the longest {longest:.2f} s; no turn within 10 s: {missed}")
    print(f"  the deletion holds the write lock: {ms(mine)}")
    print(f"  one state of the feed, before the first pass: {ms(alone)}; from then on: {ms(beside)}")
    print(f"  the feed itself holds the write lock: {ms(held['the feed'])}")
    print(f"  more than 0.5 s: {sum(x > 0.5 for x in beside)}, more than 2 s: {sum(x > 2 for x in beside)}, no turn within 10 s: {refused[0]}", flush=True)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--tables", nargs="+", default=list(TABLES), choices=list(TABLES))
    ap.add_argument("--old", type=int, default=100_000)
    ap.add_argument("--young", type=int, default=50_000)
    ap.add_argument("--alone", type=float, default=10.0, help="seconds of the feed by itself before the deletion")
    ap.add_argument("--seconds", type=float, default=120.0, help="how long the housekeeping runs")
    ap.add_argument("--every", type=float, default=3.0, help="seconds from one pass to the next (the product: 30)")
    ap.add_argument("--feed", type=float, default=0.02, help="seconds between two states of the feed")
    ap.add_argument("--idle", action="store_true", help="the same without the deletion: what the disk does by itself")
    ap.add_argument("--dir", type=Path, default=None)
    a = ap.parse_args()
    print(f"python {sys.version.split()[0]}, sqlite {sqlite3.sqlite_version}")
    for name in a.tables:
        with tempfile.TemporaryDirectory(dir=a.dir, ignore_cleanup_errors=True) as tmp:
            measure(Path(tmp), name, a.old, a.young, a.alone, a.seconds, a.every, a.idle, a.feed)


if __name__ == "__main__":
    main()
