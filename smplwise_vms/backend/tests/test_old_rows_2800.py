"""HISTORY-DELETE-2800 (docs/changes/HISTORY-DELETE-2800.md): the housekeeping deletes what is past its time a little at every pass, so
nobody waits for it - also after the add-on was off for hours, or right after a person shortened how long something is kept.

Measured before: the lock was held for the whole deletion and for the copy of its pages into the file. Invented rows only."""
from __future__ import annotations

import datetime as dt
import sqlite3
from collections.abc import Callable
from typing import Any

import pytest

from smplwise import audit, db as db_mod, old_rows
from smplwise.db import WAL_COPY_PAGES, WAL_TRUNCATE_BYTES, Database
from smplwise.services import device_activity, events_derive, ha_history

NOW = dt.datetime.now(dt.timezone.utc)


def ago(days: float) -> str:
    return (NOW - dt.timedelta(days=days)).strftime("%Y-%m-%dT%H:%M:%SZ")


@pytest.fixture(autouse=True)
def quick(monkeypatch) -> None:
    """The number of parts must not depend on how busy the machine of the test is."""
    monkeypatch.setattr(old_rows, "SLOW", 60.0)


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


def activity(conn: Any, days: float, n: int) -> None:
    conn.executemany("""INSERT INTO device_activity(entity_id, domain, at_utc, kind, actor_type, via, confidence, from_json, to_json)
                        VALUES (?, 'light', ?, 'power', 'person', 'arx', 'exact', '{}', '{}')""", [(f"light.l{i % 7}", ago(days)) for i in range(n)])


TABLES: dict[str, tuple[str, Callable[..., None], Callable[[Database], Any]]] = {
    "history": ("ha_state_history", history, lambda d: ha_history.prune_db(d)),
    "audit": ("audit_log", audited, lambda d: audit.prune_db(d, 30)),
    "events": ("events", events, lambda d: events_derive.prune(d, 30)),
    "activity": ("device_activity", activity, lambda d: sum(device_activity.prune_db(d, force=True).values())),
}
tables = pytest.mark.parametrize("name", list(TABLES))


def count(d: Database, table: str) -> int:
    with d.connection(mode="read") as conn:
        return conn.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0]


@pytest.fixture()
def writes(monkeypatch) -> list[int]:
    """The rows of the three tables every write transaction took away, in order (total_changes would count what the triggers do too)."""
    from contextlib import contextmanager

    real, seen = Database.connection, []

    def rows(conn: Any) -> int:
        return sum(conn.execute(f"SELECT COUNT(*) FROM {t[0]}").fetchone()[0] for t in TABLES.values())

    @contextmanager
    def spy(self, mode="write", *a, **kw):
        with real(self, mode, *a, **kw) as conn:
            before = rows(conn)
            yield conn
            if mode == "write":
                seen.append(before - rows(conn))

    monkeypatch.setattr(Database, "connection", spy)
    return seen


@tables
def test_many_old_rows_go_in_short_transactions(db, writes, name):
    table, fill, step = TABLES[name]
    with db.connection() as conn:
        conn.execute(f"DELETE FROM {table}")
        fill(conn, 100, 1300)
        fill(conn, 5, 60)
    writes.clear()
    passes = [step(db) for _ in range(7)]
    expected = {"history": [1000, 300], "audit": [500, 500, 300], "events": [300] * 4 + [100], "activity": [300] * 4 + [100]}[name]
    assert passes == expected + [0] * (7 - len(expected)), "the rest at the next passes, 30 seconds apart"
    assert max(writes) <= 100 and sum(writes) == 1300
    assert count(db, table) == 60


@tables
def test_nobody_waits_when_nothing_is_old(db, writes, name):
    table, fill, step = TABLES[name]
    with db.connection() as conn:
        fill(conn, 5, 60)
    writes.clear()
    assert step(db) == 0 and writes == [], "a look without the write lock"


@tables
def test_the_look_for_old_rows_does_not_read_the_whole_table(db, monkeypatch, name):
    """It runs every 30 seconds, mostly for nothing."""
    from contextlib import contextmanager

    _, fill, step = TABLES[name]
    with db.connection() as conn:
        fill(conn, 5, 60)
    real, asked = Database.connection, []

    @contextmanager
    def spy(self, *a, **kw):
        with real(self, *a, **kw) as conn:
            conn.set_trace_callback(asked.append)
            yield conn
            conn.set_trace_callback(None)

    monkeypatch.setattr(Database, "connection", spy)
    step(db)
    looks = [q for q in asked if q.startswith("SELECT") and " < '" in q]
    assert looks
    with real(db, "read") as conn:
        plans = [r[3] for q in looks for r in conn.execute(f"EXPLAIN QUERY PLAN {q}")]
    assert [p for p in plans if p.startswith("SCAN") and "subquery" not in p.lower() and p != "SCAN 1"] == []


def test_a_long_backlog_of_the_state_history_goes_on_at_the_next_pass(db, writes):
    with db.connection() as conn:
        history(conn, 40, 2300)
        history(conn, 5, 60)
    writes.clear()
    assert [ha_history.prune_db(db) for _ in range(4)] == [1000, 1000, 300, 0] and writes == [100] * 23
    assert count(db, "ha_state_history") == 60


def test_a_row_that_got_a_new_time_after_the_look_stays(db, monkeypatch):
    """The newest value of a meter is one row that every reading replaces (HISTORY-SIZE-2790)."""
    with db.connection() as conn:
        history(conn, 40, 3)
    real = Database.connection

    def replaced_meanwhile(self, mode="write", label=None, durable=True):
        if label == "history.prune":
            with real(self) as conn:
                conn.execute("UPDATE ha_state_history SET recorded_at = ?, state = 'new' WHERE id = 2", (ago(0),))
        return real(self, mode, label, durable)

    monkeypatch.setattr(Database, "connection", replaced_meanwhile)
    assert ha_history.prune_db(db) == 2
    with real(db, "read") as conn:
        assert [r[0] for r in conn.execute("SELECT state FROM ha_state_history")] == ["new"]


def test_a_commit_leaves_the_copy_into_the_file_to_the_housekeeping(tmp_path):
    """The deletion of a pass (and the feed beside it) puts more than SQLite's 1000 pages into the WAL. The next commit would copy them into
    the database file inside the write lock and wait for the disk; the janitor does it outside the lock."""
    app = Database(tmp_path / "app.db", pool=True)  # as main.py opens it
    app.migrate()
    app.checkpoint()
    size = app.path.stat().st_size
    with app.connection() as conn:
        conn.execute("CREATE TABLE filler(x BLOB)")
        conn.executemany("INSERT INTO filler VALUES (zeroblob(4000))", [()] * 2000)
    for durable in (True, False):
        with app.connection(durable=durable) as conn:
            conn.execute("INSERT INTO filler VALUES (NULL)")
    assert app.path.stat().st_size == size, "no commit copied"
    app.checkpoint()
    assert app.path.stat().st_size > size + 2000 * 4000


def test_only_the_handle_the_janitor_copies_leaves_it_to_the_janitor(tmp_path):
    assert WAL_COPY_PAGES * 4096 > WAL_TRUNCATE_BYTES, "the janitor cuts the WAL before a commit would copy it"
    for pool, pages in ((True, WAL_COPY_PAGES), (False, 1000)):
        d = Database(tmp_path / f"{pool}.db", pool=pool)
        for _ in range(2):  # the second time: a connection from the pool
            for durable in (True, False):
                with d.connection(durable=durable) as conn:
                    assert conn.execute("PRAGMA wal_autocheckpoint").fetchone()[0] == pages


def test_the_size_caps_of_the_activity_too(db, writes):
    with db.connection() as conn:
        activity(conn, 5, 7 * 300)
    writes.clear()

    def passes(**caps: int) -> list[tuple[int, int, bool]]:
        out = [device_activity.prune(db, **caps) for _ in range(5)]
        return [(o["per_entity"], o["over_cap"], done) for o, done in out]

    assert passes(per_entity=200) == [(300, 0, False), (300, 0, False), (100, 0, True), (0, 0, True), (0, 0, True)]
    assert passes(max_rows=600) == [(0, 300, False), (0, 300, False), (0, 200, True), (0, 0, True), (0, 0, True)]
    assert max(writes) <= 100 and count(db, "device_activity") == 600


def test_the_activity_goes_on_at_the_next_pass_and_not_a_quarter_of_an_hour_later(db):
    device_activity._PRUNE.reset()
    with db.connection() as conn:
        activity(conn, 100, 700)
    assert [device_activity.prune_db(db) for _ in range(4)] == [{"expired": n, "per_entity": 0, "over_cap": 0} for n in (300, 300, 100)] + [None]


def test_the_copy_goes_on_until_nobody_wrote_meanwhile(tmp_path, monkeypatch):
    """SQLite starts the WAL again only when all of it was copied. Whoever writes during the copy would keep it growing, up to the size at
    which the janitor has to cut it inside the write lock."""
    app = Database(tmp_path / "app.db", pool=True)
    app.migrate()
    with app.connection() as conn:
        conn.execute("CREATE TABLE filler(x BLOB)")
        conn.executemany("INSERT INTO filler VALUES (zeroblob(4000))", [()] * 300)
    real, copies = sqlite3.connect, []

    class Beside(sqlite3.Connection):
        def execute(self, sql, *a):
            out = super().execute(sql, *a)
            if "wal_checkpoint(PASSIVE)" in sql:
                copies.append(sql)
                if len(copies) == 1:  # the feed, while the first copy runs
                    with app.connection() as conn:
                        conn.execute("INSERT INTO filler VALUES (NULL)")
            return out

    monkeypatch.setattr(db_mod.sqlite3, "connect", lambda *a, **kw: real(*a, **{"factory": Beside, **kw}))
    app.checkpoint()
    monkeypatch.undo()
    assert 2 <= len(copies) <= 4
    with app.connection() as conn:
        conn.execute("INSERT INTO filler VALUES (NULL)")
    assert app.checkpoint()["frames"] < 20, "the WAL started again"


@tables
def test_what_a_part_needs_is_read_before_the_lock(db, monkeypatch, name):
    """On a busy disk every page that is read inside the lock is a wait for everybody: 100 rows took up to 9.5 s there."""
    from contextlib import contextmanager

    table, fill, step = TABLES[name]
    with db.connection() as conn:
        conn.execute(f"DELETE FROM {table}")
        fill(conn, 100, 150)
        if name == "activity":
            conn.execute("UPDATE device_activity SET context_id = 'c' || id, parent_id = 'p' || id")
        rows = [r[0] for r in conn.execute(f"SELECT rowid FROM {table}")]
        indexes = {r[0] for r in conn.execute("SELECT name FROM pragma_index_list(?)", (table,))
                   if all(c[0] for c in conn.execute("SELECT name FROM pragma_index_info(?)", (r[0],)))}
    real, asked, parts = Database.connection, [], []

    @contextmanager
    def spy(self, mode="write", *a, **kw):
        with real(self, mode, *a, **kw) as conn:
            if mode == "write":
                parts.append(asked[:])  # what was read since the part before
                asked.clear()
                yield conn
            else:
                conn.set_trace_callback(asked.append)
                yield conn
                conn.set_trace_callback(None)

    monkeypatch.setattr(Database, "connection", spy)
    assert step(db) == 150 == len(rows)
    assert len(parts) == 2
    with real(db, "read") as conn:
        for asked_before, n in zip(parts, (100, 50)):
            plans = [r[3] for q in asked_before if q.startswith("SELECT") and f"FROM {table}" in q for r in conn.execute(f"EXPLAIN QUERY PLAN {q}")]
            for index in indexes:
                assert sum(f" INDEX {index} (" in p and "=?" in p for p in plans) >= n, f"{index} is read inside the lock"
            assert sum("INTEGER PRIMARY KEY (rowid=?)" in p for p in plans) >= n, "the rows are read inside the lock"


def test_a_slow_part_ends_the_pass(db, writes, monkeypatch):
    """On a busy disk every write takes seconds. Ten parts in a row would then keep everybody waiting for longer than one long deletion did."""
    monkeypatch.setattr(old_rows, "SLOW", 0.0)
    with db.connection() as conn:
        history(conn, 40, 250)
    writes.clear()
    assert [ha_history.prune_db(db) for _ in range(4)] == [100, 100, 50, 0] and writes == [100, 100, 50]


def test_a_slow_part_of_the_activity_goes_on_at_the_next_pass(db, monkeypatch):
    monkeypatch.setattr(old_rows, "SLOW", 0.0)
    with db.connection() as conn:
        activity(conn, 100, 150)
    assert [sum((device_activity.prune_db(db, force=i == 0) or {}).values()) for i in range(3)] == [100, 50, 0]


def test_the_wal_is_read_before_the_first_part_and_only_when_something_is_old(tmp_path, monkeypatch):
    """The WAL is written over from its head in pieces that are not whole pages, so the kernel reads every old page first: inside the lock."""
    app = Database(tmp_path / "app.db", pool=True)
    app.migrate()
    with app.connection() as conn:
        history(conn, 5, 60)
    real_connection, real_open, seen = Database.connection, open, []
    monkeypatch.setattr(Database, "connection", lambda self, mode="write", *a, **kw: (seen.append(mode), real_connection(self, mode, *a, **kw))[1])
    monkeypatch.setattr("builtins.open", lambda file, *a, **kw: (str(file).endswith("app.db-wal") and seen.append("wal"), real_open(file, *a, **kw))[1])
    assert ha_history.prune_db(app) == 0 and "wal" not in seen
    with real_connection(app) as conn:
        history(conn, 40, 250)
    seen.clear()
    assert ha_history.prune_db(app) == 250
    assert seen.count("wal") == 1 and seen.index("wal") < seen.index("write")
    with real_connection(app) as conn:  # SQLite's own locks are untouched
        conn.execute("INSERT INTO settings(key, value) VALUES ('after', '1')")
