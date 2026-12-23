"""HISTORY-DELETE-2800 (docs/changes/HISTORY-DELETE-2800.md): the housekeeping deletes what is past its time in short transactions, so nobody
waits for it - also after the add-on was off for hours, or right after a person shortened how long something is kept.

Measured before: the lock was held for the whole deletion and for the copy of its pages into the file. Invented rows only."""
from __future__ import annotations

import datetime as dt
from collections.abc import Callable
from typing import Any

import pytest

from smplwise import audit
from smplwise.db import Database
from smplwise.services import events_derive, ha_history

NOW = dt.datetime.now(dt.timezone.utc)


def ago(days: float) -> str:
    return (NOW - dt.timedelta(days=days)).strftime("%Y-%m-%dT%H:%M:%SZ")


@pytest.fixture()
def db(tmp_path) -> Database:
    d = Database(tmp_path / "main.db")
    d.migrate()
    return d


def history(conn: Any, days: float, n: int) -> None:
    conn.executemany("INSERT INTO ha_state_history(entity_id, state, changed_at, recorded_at) VALUES (?, ?, ?, ?)",
                     [(f"sensor.s{i % 7}", str(i), ago(days), ago(days)) for i in range(n)])


def audited(conn: Any, days: float, n: int) -> None:
    conn.executemany("INSERT INTO audit_log(at, action, decision) VALUES (?, 'x', 'allow')", [(ago(days),)] * n)


def events(conn: Any, days: float, n: int) -> None:
    conn.executemany("INSERT INTO events(id, source, type, occurred_at, received_at, dedup_key, created_at) VALUES (?, 'system', 'other', ?, ?, ?, ?)",
                     [(f"{days}-{i}", ago(days), ago(days), f"{days}-{i}", ago(days)) for i in range(n)])


TABLES: dict[str, tuple[str, Callable[..., None], Callable[[Database], Any]]] = {
    "history": ("ha_state_history", history, lambda d: ha_history.prune_db(d)),
    "audit": ("audit_log", audited, lambda d: audit.prune_db(d, 30)),
    "events": ("events", events, lambda d: events_derive.prune(d, 30)),
}
tables = pytest.mark.parametrize("name", list(TABLES))


def count(d: Database, table: str) -> int:
    with d.connection(mode="read") as conn:
        return conn.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0]


@pytest.fixture()
def writes(monkeypatch) -> list[int]:
    """The rows every write transaction changed, in order."""
    from contextlib import contextmanager

    real, seen = Database.connection, []

    @contextmanager
    def spy(self, mode="write", *a, **kw):
        with real(self, mode, *a, **kw) as conn:
            before = conn.total_changes
            yield conn
            if mode == "write":
                seen.append(conn.total_changes - before)

    monkeypatch.setattr(Database, "connection", spy)
    return seen


@tables
def test_many_old_rows_go_in_short_transactions(db, writes, name):
    table, fill, step = TABLES[name]
    with db.connection() as conn:
        conn.execute(f"DELETE FROM {table}")
        fill(conn, 40, 1300)
        fill(conn, 5, 60)
    writes.clear()
    assert step(db) == 1300
    assert max(writes) <= 500 and sum(writes) == 1300
    assert count(db, table) == 60


@tables
def test_nobody_waits_when_nothing_is_old(db, writes, name):
    table, fill, step = TABLES[name]
    with db.connection() as conn:
        fill(conn, 5, 60)
    writes.clear()
    assert step(db) == 0 and writes == [], "a look without the write lock"
