"""METER-QUERIES-2830: a building of many meters with real readings behind them, and what the pages and the bills ask about them.

The meters stand behind a gateway (tests/meter_control_world.py), so the page of the control has their power. The readings of eight weeks are those
of tests/test_meter_read_speed_2790.py, a meter of every kind, copied under the meters of the building: most of them ordinary, every tenth one of
the kinds that ask more (calibrated, replaced, a corrected ratio, restored, silent). Every name and number is invented; no device."""
from __future__ import annotations

import datetime as dt
import json
import random
import re
import time
from collections import Counter
from collections.abc import Iterator
from contextlib import contextmanager
from typing import Any

from meter_control_world import NOON, World
from test_diagram_all_2830 import fill
from test_energy_manual_readings import iso
from test_energy_store import TZ, add_meter, local, ts
from test_meter_read_speed_2790 import feed, town

from smplwise.db import Database
from smplwise.services import energy_store as st

FROM = local(2026, 10, 30)
ORDINARY = ("plain", "plain", "plain", "gap", "plain", "still", "plain", "plain", "late")
RARE = ("calibrated", "replaced", "corrected", "reset", "restored", "calibrated_replaced", "corrected_hour", "silent", "ratio", "manual", "never")
TABLES = ("readings", "intervals", "daily", "cursor")


def corrected(db: Database, store: st.EnergyStore, name: str, at: dt.datetime) -> str:
    """A meter behind a transformer whose ratio was typed wrong: 40 until `at`, 80 from then on."""
    mid = add_meter(db, name)
    feed(store, mid, FROM, NOON, 4_000_000, random.Random(name))
    with db.connection() as conn:
        conn.execute("UPDATE energy_meters SET ratio = 80 WHERE id = ?", (mid,))
        conn.execute("UPDATE energy_meter_epochs SET ratio = 40 WHERE meter_id = ?", (mid,))
        conn.execute("""INSERT INTO energy_meter_ratio_changes(id, meter_id, epoch_id, effective_date, effective_from, ratio, ratio_before, created_at)
                        SELECT 'fix-' || meter_id, meter_id, id, ?, ?, 80, 40, ? FROM energy_meter_epochs WHERE meter_id = ?""", (at.date().isoformat(), iso(at), iso(at), mid))
    return mid


def _copy(conn: Any, table: str, key: str, old: Any, new: Any, **change: str) -> None:
    """The rows of one meter under another. `change`: a column and the SQL of what is written in it."""
    cols = [r[1] for r in conn.execute(f"PRAGMA table_info({table})").fetchall()]
    take = [":new" if c == key else change.get(c, c) for c in cols]
    conn.execute(f"INSERT INTO {table}({', '.join(cols)}) SELECT {', '.join(take)} FROM {table} WHERE {key} = :old", {"new": new, "old": old})


def lend(db: Database, store: st.EnergyStore, kinds: dict[str, str], to: list[tuple[str, str]]) -> None:
    """Every (meter, kind) gets the readings, the counter lives, the calibrations and the ratio of the meter of that kind."""
    with db.connection(durable=False) as conn:
        for mid, kind in to:
            own = f"id || '-' || '{mid}'"
            conn.execute("DELETE FROM energy_meter_epochs WHERE meter_id = ?", (mid,))
            _copy(conn, "energy_meter_epochs", "meter_id", kinds[kind], mid, id=own)
            for table in ("energy_meter_calibrations", "energy_meter_ratio_changes"):
                _copy(conn, table, "meter_id", kinds[kind], mid, id=own, epoch_id=f"epoch_id || '-' || '{mid}'")
            conn.execute("UPDATE energy_meters SET ratio = (SELECT ratio FROM energy_meters WHERE id = ?), created_at = '2026-01-01T00:00:00Z' WHERE id = ?", (kinds[kind], mid))
    with store.db.connection(durable=False) as conn:
        number = dict(conn.execute("SELECT ext_id, meter_id FROM meter_map").fetchall())
        for mid, kind in to:
            for table in TABLES if mid in number else ():
                conn.execute(f"DELETE FROM {table} WHERE meter_id = ?", (number[mid],))
            if kinds[kind] not in number:
                continue  # it never reported
            if mid not in number:
                number[mid] = conn.execute("INSERT INTO meter_map(ext_id) VALUES (?)", (mid,)).lastrowid
            for table in TABLES:
                _copy(conn, table, "meter_id", number[kinds[kind]], number[mid], **({"epoch_id": f"epoch_id || '-' || '{mid}'"} if table == "cursor" else {}))


def building(world: World, many: int) -> list[str]:
    """A transformer, a board for every 25 meters and the meters under them: about `many`, and one more of every kind that stands alone."""
    store = st.store_for(world.settings)
    kinds = town(world.db, store, FROM, NOON)
    kinds["corrected"] = corrected(world.db, store, "corrected", local(2026, 11, 10))
    kinds["corrected_hour"] = corrected(world.db, store, "corrected_hour", local(2026, 11, 12, 10, 20))
    world.put(1, "Transformer", main=True, total_power="1500000.0")
    boards = max(1, round(many / 25))
    fill(world, 2, boards, max(1, many // boards - 1))
    ids = [world.meter[n] for n in sorted(world.meter)]
    lend(world.db, store, kinds, [(mid, RARE[n // 10 % len(RARE)] if n % 10 == 9 else ORDINARY[n % 10]) for n, mid in enumerate(ids)])
    return ids


def accounts(world: World, ids: list[str]) -> None:
    """An account for each of these meters, every fifth one with the next meter in it too, on one price that changes in the middle of the month."""
    stamp = {"created_at": "2026-10-20T00:00:00Z", "updated_at": "2026-10-20T00:00:00Z"}

    def put(table: str, **row: Any) -> None:
        conn.execute(f"INSERT INTO {table}({', '.join(row)}) VALUES ({', '.join('?' * len(row))})", tuple(row.values()))

    with world.db.connection(durable=False) as conn:
        put("energy_tariffs", id="t1", name="Plain", **stamp)
        for n, (day, price) in enumerate((("2020-01-01", "0.61"), ("2026-11-15", "0.64"))):
            put("energy_tariff_versions", id=f"v{n}", tariff_id="t1", effective_from=day, price_mode="ex_vat", price=price, created_at=stamp["created_at"])
        put("energy_vat_rates", id="vat1", effective_from="2020-01-01", rate_percent="18", created_at=stamp["created_at"])
        for n, mid in enumerate(ids):
            meters = [mid, ids[(n + 1) % len(ids)]] if n % 5 == 4 else [mid]
            put("energy_customers", id=f"c{n}", customer_number=f"{n:05d}", name=f"Customer {n}", address=f"Flat {n}", **stamp)
            formula = {"m": mid} if len(meters) == 1 else {"op": "+", "args": [{"m": m} for m in meters]}
            put("energy_accounts", id=f"a{n:04d}", name=f"Account {n}", customer_id=f"c{n}", formula_json=json.dumps(formula), tariff_id="t1", period_months=1, period_anchor_day=1,
                period_anchor_month=1, first_period_start="2026-11-01", timezone="Asia/Jerusalem", auto_mode="draft", **stamp)
            for m in meters:
                put("energy_account_meters", account_id=f"a{n:04d}", meter_id=m)


# ---------------------------------------------------------------- what is asked, and what it costs

KIND = re.compile(r"\b(?:FROM|INTO|UPDATE) (\w+)")


@contextmanager
def questions(monkeypatch: Any) -> Iterator[Counter[str]]:
    """Every statement of every connection, by its first table."""
    asked: Counter[str] = Counter()
    real = Database.connection

    @contextmanager
    def listened(self: Database, *a: Any, **k: Any) -> Iterator[Any]:
        with real(self, *a, **k) as conn:
            conn.set_trace_callback(lambda s: asked.update([m.group(1) if (m := KIND.search(s)) else s.split(None, 1)[0]]))
            try:
                yield conn
            finally:
                conn.set_trace_callback(None)

    with monkeypatch.context() as m:
        m.setattr(Database, "connection", listened)
        yield asked


def timed(ask: Any, rounds: int) -> tuple[float, float, float]:
    """(median wall, least wall, median CPU) in milliseconds."""
    wall, cpu = [], []
    for _ in range(rounds):
        a, b = time.perf_counter(), time.process_time()
        ask()
        wall.append((time.perf_counter() - a) * 1000)
        cpu.append((time.process_time() - b) * 1000)
    return sorted(wall)[rounds // 2], min(wall), sorted(cpu)[rounds // 2]


__all__ = ["TZ", "accounts", "building", "questions", "timed", "ts"]
