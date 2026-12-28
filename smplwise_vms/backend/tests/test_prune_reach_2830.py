"""METER-LEVEL-SPEED-2830: the hourly deletion of old readings looks for them meter by meter, and deletes what it deleted before.

`before` is the deletion as it was up to 2.82, copied. Two stores with the same readings are cleaned, one with each: every row that is left has to be the
same, and so has every consumption. How much is read is counted in steps of the database, not in time. Invented readings only; no device."""
from __future__ import annotations

import contextlib
import datetime as dt
import random
from typing import Any
from zoneinfo import ZoneInfo

import pytest

from smplwise.services import energy_store as st
from smplwise.services.energy_store import NOT_ACCEPTED, Sample

TZ = ZoneInfo("Asia/Jerusalem")
DAY = 86400
T0 = int(dt.datetime(2026, 10, 1, tzinfo=TZ).timestamp())  # the clock goes back on 25.10
TABLES = ("readings", "intervals", "daily")


def before(self: st.EnergyStore, *, raw_before: int, intervals_before: int, daily_before: dt.date, keep_intervals: Any = (), keep_readings: Any = ()) -> dict[str, int]:
    removed = {"readings": 0, "intervals": 0, "daily": 0}
    kept_rows: set[tuple[int, int]] = set()
    if keep_readings:
        with self.db.connection(mode="read") as conn:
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
            with self.db.connection(durable=False) as conn:
                n = conn.execute(sql, (*args, st.PRUNE_BATCH)).rowcount
            removed[key] += max(n, 0)
            if n < st.PRUNE_BATCH:
                return

    rguard = "".join(" AND NOT (meter_id = ? AND ts = ?)" for _ in kept_rows)
    rargs: tuple[Any, ...] = tuple(v for k in sorted(kept_rows) for v in k)
    batch(f"DELETE FROM readings WHERE (meter_id, ts) IN (SELECT meter_id, ts FROM readings WHERE ts < ?{rguard} LIMIT ?)", (raw_before, *rargs), "readings")
    keeps: dict[int, list[tuple[int, int]]] = {}
    gaps: list[tuple[int, int, int]] = []
    if keep_intervals:
        with self.db.connection(mode="read") as conn:
            for ext, a, b in keep_intervals:
                mid = self._mid(conn, ext, create=False)
                if mid is not None and a < intervals_before:
                    keeps.setdefault(mid, []).append((a, b))
            for mid, ranges in keeps.items():
                at = 0
                for a, b in [*sorted(ranges), (intervals_before, intervals_before)]:
                    if at < a and conn.execute("SELECT 1 FROM intervals WHERE meter_id = ? AND bucket >= ? AND bucket < ? LIMIT 1", (mid, at, a)).fetchone():
                        gaps.append((mid, at, a))
                    at = max(at, b)
    others = f" AND meter_id NOT IN ({', '.join(str(m) for m in sorted(keeps))})" if keeps else ""
    batch(f"DELETE FROM intervals WHERE (meter_id, bucket) IN (SELECT meter_id, bucket FROM intervals WHERE bucket < ?{others} LIMIT ?)", (intervals_before,), "intervals")
    for gap in gaps:
        batch("DELETE FROM intervals WHERE (meter_id, bucket) IN (SELECT meter_id, bucket FROM intervals WHERE meter_id = ? AND bucket >= ? AND bucket < ? LIMIT ?)", gap, "intervals")
    batch("DELETE FROM daily WHERE (meter_id, date) IN (SELECT meter_id, date FROM daily WHERE date < ? LIMIT ?)", (daily_before.isoformat(),), "daily")
    return removed


def store(path: Any) -> st.EnergyStore:
    path.mkdir()
    s = st.EnergyStore(path / "energy.db")
    return s


def rows(s: st.EnergyStore) -> dict[str, list[tuple[Any, ...]]]:
    with s.db.connection(mode="read") as conn:
        return {t: [tuple(r) for r in conn.execute(f"SELECT * FROM {t} ORDER BY 1, 2")] for t in TABLES}


def walk(seed: int) -> list[Sample]:
    """Five meters over 34 days: steady, standing still, silent for days, a jump, a restart, a meter that began late."""
    r = random.Random(seed)
    out: list[Sample] = []
    for n in range(5):
        at, value = T0 + (r.randrange(20 * DAY) if n == 4 else r.randrange(3600)), r.randrange(1_000_000)
        while at < T0 + 34 * DAY:
            out.append(Sample(f"m{n}", at, value))
            what = r.random()
            at += r.randrange(DAY, 5 * DAY) if what < 0.01 else r.choice((900, 2820, 7200))
            value = r.randrange(50) if what > 0.995 else value + 400_000 if what > 0.99 else value + (0 if n == 1 else r.randrange(3000))
    return sorted(out, key=lambda s: s.ts)


@pytest.mark.parametrize("seed", range(4))
def test_what_is_left_and_every_consumption_are_the_same(tmp_path, monkeypatch, seed):
    monkeypatch.setattr(st, "PRUNE_BATCH", 37)  # a batch ends inside a meter and goes over to the next one
    r = random.Random(1000 + seed)
    old, new = store(tmp_path / "old"), store(tmp_path / "new")
    samples = walk(seed)
    for s in (old, new):
        for i in range(0, len(samples), 200):
            s.apply(samples[i:i + 200], TZ)
        with s.db.connection() as conn:  # rows of a meter that is not in the map any more
            conn.executemany("INSERT INTO readings(meter_id, ts, value_wh) VALUES (99, ?, 5)", [(T0 + i * DAY,) for i in range(30)])
            conn.executemany("INSERT INTO intervals(meter_id, bucket) VALUES (99, ?)", [(T0 + i * DAY,) for i in range(30)])
            conn.executemany("INSERT INTO daily(meter_id, date) VALUES (99, ?)", [(f"2026-10-{i:02}",) for i in range(1, 31)])
    whole = rows(old)
    assert whole == rows(new) and all(len(v) > 100 for v in whole.values())
    late = 0
    for turn in range(4):  # each time a little more is old, as from hour to hour
        late += r.randrange(DAY, 7 * DAY)
        cut = T0 + late
        kept = [(f"m{m}", T0 + a * DAY, T0 + (a + r.randrange(1, 5)) * DAY) for m, a in ((r.randrange(5), r.randrange(25)) for _ in range(turn))]
        typed = [(s.ext_id, s.ts) for s in r.sample(samples, turn)]
        ask: dict[str, Any] = {"raw_before": cut, "intervals_before": cut - cut % 900, "daily_before": dt.datetime.fromtimestamp(cut, TZ).date(), "keep_intervals": kept, "keep_readings": typed}
        gone = before(old, **ask)
        assert new.prune(**ask) == gone and sum(gone.values()) > 0
        assert rows(new) == rows(old)
        for _ in range(40):
            meter, a = f"m{r.randrange(5)}", cut + r.randrange(20 * DAY)
            b = a + r.randrange(1, 10 * DAY)
            assert new.consumption(meter, a, b, tz=TZ, interval_floor=None) == old.consumption(meter, a, b, tz=TZ, interval_floor=None)
            assert new.odd_steps(meter, a, b) == old.odd_steps(meter, a, b)
    left = rows(new)
    assert all(0 < len(left[t]) < len(whole[t]) for t in TABLES)


def test_an_empty_store_has_nothing_to_delete(tmp_path):
    s = store(tmp_path / "empty")
    assert s.prune(raw_before=T0, intervals_before=T0, daily_before=dt.date(2026, 10, 1)) == {"readings": 0, "intervals": 0, "daily": 0}


def _steps(s: st.EnergyStore, monkeypatch: pytest.MonkeyPatch, clean: Any, **ask: Any) -> int:
    """How many tens of steps the database makes for one deletion."""
    n = 0
    real = s.db.connection

    def tick() -> int:
        nonlocal n
        n += 1
        return 0

    @contextlib.contextmanager
    def counted(*a: Any, **k: Any) -> Any:
        with real(*a, **k) as conn:
            conn.set_progress_handler(tick, 10)
            try:
                yield conn
            finally:
                conn.set_progress_handler(None, 0)

    with monkeypatch.context() as m:
        m.setattr(s.db, "connection", counted)
        clean(s, **ask)
    return n


@pytest.mark.parametrize("table", TABLES)
def test_what_is_kept_is_not_read(tmp_path, monkeypatch, table):
    """Twenty times the rows that stay, and the same work. The old deletion reads them all, which shows that the count sees it."""
    ask = {"raw_before": T0, "intervals_before": T0, "daily_before": dt.date(2026, 10, 1), "keep_intervals": [("m1", T0 - 5 * DAY, T0 - 4 * DAY)], "keep_readings": [("m2", T0 - DAY)]}
    key = "date" if table == "daily" else "bucket" if table == "intervals" else "ts"
    value = ", value_wh" if table == "readings" else ""
    took: dict[str, list[int]] = {"old": [], "new": []}
    for size in (100, 2000):
        s = store(tmp_path / str(size))
        with s.db.connection() as conn:
            conn.executemany("INSERT INTO meter_map(meter_id, ext_id) VALUES (?, ?)", [(m, f"m{m}") for m in range(1, 6)])
            keys = [(dt.date(2026, 10, 1) + dt.timedelta(days=i)).isoformat() if table == "daily" else T0 + i * 900 for i in range(size)]
            conn.executemany(f"INSERT INTO {table}(meter_id, {key}{value}) VALUES (?, ?{', 7' if value else ''})", [(m, k) for m in range(1, 6) for k in keys])
        took["new"].append(_steps(s, monkeypatch, st.EnergyStore.prune, **ask))
        took["old"].append(_steps(s, monkeypatch, before, **ask))
        assert len(rows(s)[table]) == 5 * size  # nothing was old
    assert took["new"][1] <= took["new"][0] + 5, took
    assert took["old"][1] > 5 * took["old"][0], took
