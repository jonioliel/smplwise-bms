"""DOOR-AUTOMATION-SHARD-DB-FLAKE: a finished test keeps no pooled database connection open (tests/support/db_pools.py).

Gate 2.70 tr2700r1, shard 3: 26 setups in tests/test_door_automation_295.py failed with `unable to open database file`, all green
alone. Cause: test apps never run their lifespan shutdown, so their pooled SQLite connections stayed open until a full garbage
collection, and the shard reached its soft limit of 1024 open files. Proven here:
  * only pooled handles are recorded, weakly;
  * close_all() closes a test app's idle connections, and the app keeps working (the pool opens a new connection);
  * the conftest hook runs it after every test (the second test sees the first test's app closed);
  * POSIX (the runner): with the garbage collector off and a low open-file limit, apps that are not closed fail exactly as the gate
    did, and the same apps closed by close_all() after each one do not.
"""
from __future__ import annotations

import dataclasses
import errno
import gc
import os
import sqlite3
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from support import db_pools

from smplwise.db import Database
from smplwise.main import create_app

try:
    import resource
except ImportError:  # Windows: no open-file limit to lower
    resource = None  # type: ignore[assignment]

API = "/api/v1"
_LEFT: dict[str, Database] = {}


def _app_with_idle_connections(settings) -> tuple[Database, TestClient]:
    app = create_app(settings)
    c = TestClient(app)  # no `with`: no lifespan shutdown, as every test app
    assert c.get(f"{API}/me").status_code == 200
    db = app.state.db
    assert db.pool and db_pools.idle_count(db) >= 1, "a request leaves its connection idle in the pool"
    return db, c


def test_only_pooled_handles_are_recorded_and_weakly(tmp_path: Path) -> None:
    assert getattr(Database.__init__, "_sw_pool_track", False), "conftest installs the recorder"
    pooled = Database(tmp_path / "a.db", pool=True)
    plain = Database(tmp_path / "b.db", pool=False)
    assert pooled in db_pools._HANDLES and plain not in db_pools._HANDLES
    n = len(db_pools._HANDLES)
    del pooled
    gc.collect()
    assert len(db_pools._HANDLES) < n, "the record never keeps a handle alive"


def test_close_all_closes_a_test_apps_idle_connections_and_the_app_keeps_working(settings) -> None:
    db, c = _app_with_idle_connections(settings)
    with db._pool_lock:
        idle = [conn for lst in db._idle.values() for conn in lst]
    assert db_pools.close_all() >= len(idle) >= 1
    assert db_pools.idle_count(db) == 0
    for conn in idle:
        with pytest.raises(sqlite3.ProgrammingError):
            conn.execute("SELECT 1")
    assert c.get(f"{API}/me").status_code == 200, "the pool opens a new connection on the next request"


def test_after_each_test_a_leaves_an_app_with_idle_connections(settings) -> None:
    db, _c = _app_with_idle_connections(settings)
    _LEFT["db"] = db  # kept alive on purpose: only the teardown hook may close it


def test_after_each_test_b_finds_the_previous_tests_app_closed() -> None:
    db = _LEFT.pop("db", None)
    if db is None:
        pytest.skip("runs right after test_after_each_test_a_leaves_an_app_with_idle_connections")
    assert db_pools.idle_count(db) == 0, "conftest's pytest_runtest_teardown wrapper closed the finished test's pool"


def _open_fds() -> int:
    return len(os.listdir("/proc/self/fd"))


@pytest.mark.skipif(resource is None or not Path("/proc/self/fd").is_dir(), reason="the open-file limit of a Linux process (the runner)")
def test_unclosed_pools_exhaust_the_open_file_limit_as_in_the_gate_and_closed_ones_do_not(settings, tmp_path: Path) -> None:
    soft, hard = resource.getrlimit(resource.RLIMIT_NOFILE)
    gc_was_on = gc.isenabled()
    kept: list[TestClient] = []
    failure: BaseException | None = None
    gc.disable()  # what a long shard sees between two full collections
    try:
        resource.setrlimit(resource.RLIMIT_NOFILE, (_open_fds() + 40, hard))
        for i in range(30):  # about five descriptors per app: the limit is reached after a handful
            try:
                app = create_app(dataclasses.replace(settings, data_dir=tmp_path / f"leak{i}"))
                c = TestClient(app)
                c.get(f"{API}/me")
                kept.append(c)
            except (sqlite3.OperationalError, OSError) as e:
                failure = e
                break
        assert failure is not None, "30 unclosed test apps fit under the lowered limit: the reproduction did not reproduce"
        assert "unable to open database file" in str(failure) or getattr(failure, "errno", None) == errno.EMFILE, repr(failure)
        db_pools.close_all()
        kept.clear()
        gc.collect()
        for i in range(15):  # the same apps, still never collected, but closed after each one as conftest does after each test
            app = create_app(dataclasses.replace(settings, data_dir=tmp_path / f"closed{i}"))
            c = TestClient(app)
            assert c.get(f"{API}/me").status_code == 200
            kept.append(c)
            db_pools.close_all()
    finally:
        resource.setrlimit(resource.RLIMIT_NOFILE, (soft, hard))
        db_pools.close_all()
        kept.clear()
        if gc_was_on:
            gc.enable()
        gc.collect()
