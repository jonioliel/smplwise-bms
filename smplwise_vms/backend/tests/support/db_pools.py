"""The test applications' pooled SQLite connections are closed after every test (DOOR-AUTOMATION-SHARD-DB-FLAKE).

A test application is built with `create_app(settings)` and driven through `TestClient(app)` without `with`, so its lifespan
shutdown never runs. That shutdown is what closes the pool of the application's long-lived Database handle (DB-CONN-POOL-2343,
main.py `close_pool`, last step). Without it the idle connections of the pool (one durable and one mirror connection for a
typical test, up to 6 + 2) stay open until the cyclic garbage collector frees the application - and an application is a
reference cycle that reaches the oldest generation while its test runs, so only a FULL collection frees it. In a backend shard
(13,000+ tests in one process) full collections are rare: CPython runs one only when the objects promoted since the last one
exceed a quarter of all long-lived objects.

Each open connection holds the database file and its WAL file, and the WAL index (-shm) once per file: about five descriptors per
test application. Gate 2.70 (tr2700r1, shard 3) crossed the shard's soft limit of 1024 open files inside
tests/test_door_automation_295.py: every later test that copied the template database failed in its setup with SQLite's
`unable to open database file` (SQLITE_CANTOPEN: a file the copy opens could not be opened), 26 tests, all green alone. The
shards of the next gate held between 71 and 333 open descriptors at one sample, almost all of them test databases whose
directories had already been deleted.

install() records every pooled handle (weakly: nothing is kept alive); close_all() closes the idle connections of every handle
still alive. conftest.py calls close_all() after each test's teardown (pytest_runtest_teardown wrapper), so a finished test keeps
no database file open. A lease still out (a worker thread of a test that is still winding down) is closed when it ends, as the
pool does on any invalidation; a handle that is used again (a module-scoped application) simply opens a new connection.
Proof: tests/test_db_pools_closed.py.
"""
from __future__ import annotations

import functools
import weakref
from typing import Any

_HANDLES: "weakref.WeakSet[Any]" = weakref.WeakSet()
STATS = {"tracked": 0, "closed": 0}


def install(db_cls: Any) -> bool:
    """Wrap db_cls.__init__ (once per process) to record pooled handles. Returns True when it was installed now."""
    if getattr(db_cls.__init__, "_sw_pool_track", False):
        return False
    real = db_cls.__init__

    @functools.wraps(real)
    def __init__(self, *args: Any, **kwargs: Any) -> None:  # noqa: N807 - the wrapped constructor
        real(self, *args, **kwargs)
        if getattr(self, "pool", False):
            _HANDLES.add(self)
            STATS["tracked"] += 1

    __init__._sw_pool_track = True  # type: ignore[attr-defined]
    __init__._sw_real = real  # type: ignore[attr-defined]
    db_cls.__init__ = __init__
    return True


def idle_count(db: Any) -> int:
    """Idle connections the handle's pool holds now."""
    with db._pool_lock:
        return sum(len(v) for v in db._idle.values())


def close_all() -> int:
    """close_pool() on every pooled handle still alive; returns how many idle connections were closed."""
    n = 0
    for db in list(_HANDLES):
        k = idle_count(db)
        if k:
            db.close_pool()
            n += k
    STATS["closed"] += n
    return n
