"""TEST-APP-TIMER-LEAK (2.72): a finished test leaves no automations / schedules mirror timer behind, and the two mirrors no
longer point at a finished test's database.

Gate 2.70 run 1 (tr2700r1), backend shard 2: two thread-exception warnings from `automations._timer_fire` - a timer of a finished
test's app opened a database whose test directory was already deleted (docs/changes/TEST-APP-TIMER-LEAK.md). The mechanism:
  * `automations.MIRROR` and `schedules.MIRROR` are process-wide. A route binds them to ITS app's database (`MIRROR.bind`), nothing
    unbinds them, and conftest's per-test reset did not cover them (they were on tests/singletons_unregistered.txt);
  * a state frame of an automation / script / scene the cache does not know yet (or a schedule switch, a component event, an
    `automation_triggered`) queues deferred work on a `threading.Timer` - a 0.5 s debounce, a run check after 1 s to 600 s -
    whenever the test did not switch the mirror to its synchronous test mode (`debounce_s = 0`, the automations fixtures do);
  * the timer fires on the mirror's CURRENT binding, a finished test's database, and `_drain` reads `feature_on(self.db)` outside
    its try: `sqlite3.OperationalError: unable to open database file` in the timer thread, reported as a warning of whatever test
    runs then;
  * the app's own shutdown did not stop those timers either (that alone would not help the tests: a test app never runs its
    lifespan, tests/support/db_pools.py).
Proven here:
  * conftest's per-test reset cancels the timers and unbinds the mirrors (a / b pair: the second test sees what the first one left);
  * after that reset, a timer queued by the next test's app never opens the previous test's database - the gate's warning is
    reproduced first, without the reset;
  * the app's shutdown cancels the mirrors' timers before the database pool closes.
"""
from __future__ import annotations

import dataclasses
import shutil
import threading
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient

from smplwise import test_reset
from smplwise.db import Database
from smplwise.main import create_app
from smplwise.services import automations, ha_sync, schedules

LONG_S = 60.0  # a debounce nothing reaches while the tests look (production: automations / schedules FETCH_DEBOUNCE_S = 0.5 s)
LAST_CHECK = len(automations.RUN_CHECK_DELAYS) - 1  # a run still running at its last look: looked at again in 600 s
_LEFT: dict[str, Any] = {}


def _timers() -> list[threading.Timer]:
    """The pending timers of the two mirrors: the automations debounce, its run checks, the schedules debounce."""
    a, s = automations.MIRROR, schedules.MIRROR
    with a._lock, s._lock:
        out = [a._timer, *a._run_timers.values(), s._timer]
    return [t for t in out if t is not None]


def _state(entity_id: str = "automation.timer_leak_probe") -> dict[str, Any]:
    """A `state_changed` frame of an automation the item cache does not know yet: the mirror queues a full pull (deferred)."""
    st = {"entity_id": entity_id, "state": "on", "attributes": {"friendly_name": "probe"}, "last_changed": "2026-12-18T08:00:00+00:00",
          "last_updated": "2026-12-18T08:00:00+00:00"}
    return {"entity_id": entity_id, "old_state": None, "new_state": st}


def _component_event(schedule_id: str = "timer_leak_probe") -> dict[str, Any]:
    """The scheduler component's `scheduler_item_created`: the schedules mirror queues an item fetch (deferred)."""
    return {"event": {"event": "scheduler_item_created", "schedule_id": schedule_id}}


def _queue_deferred_work(db: Database) -> None:
    """What production code paths queue, as a test app's traffic does: three timers."""
    ha_sync.handle_state_event(db, _state())
    automations.MIRROR.queue_run_check("automation", "timer_leak_probe", attempt=LAST_CHECK)
    schedules.MIRROR.on_component_event(_component_event())


def _app(settings) -> Any:
    app = create_app(settings)
    TestClient(app)  # no `with`: no lifespan shutdown, as every test app
    return app


# ---------------------------------------------------------------- the per-test reset (conftest `_process_state_is_per_test`)

def test_per_test_reset_a_leaves_mirror_timers_and_bindings(settings) -> None:
    _clean_mirrors()
    app = _app(settings)
    automations.MIRROR.bind(app.state.db, settings)  # what the automations routes do on every request
    schedules.MIRROR.bind(app.state.db, settings)  # what the schedules routes do on every request
    automations.MIRROR.debounce_s = schedules.MIRROR.debounce_s = LONG_S  # nothing fires before the next test looks
    _queue_deferred_work(app.state.db)
    left = _timers()
    assert len(left) == 3 and all(t.is_alive() for t in left), left
    _LEFT["timers"] = left  # left on purpose: only conftest's per-test reset may cancel them


def test_per_test_reset_b_finds_no_timer_and_no_binding_of_the_previous_test() -> None:
    left = _LEFT.pop("timers", None)
    if left is None:
        pytest.skip("runs right after test_per_test_reset_a_leaves_mirror_timers_and_bindings")
    try:
        alive = [t for t in left if t.is_alive()]
        assert not alive, f"{len(alive)} timer(s) of the finished test still pending: conftest's per-test reset must cancel them"
        assert not _timers()
        assert automations.MIRROR.db is None and schedules.MIRROR.db is None, "the mirrors still point at the finished test's database"
        assert automations.MIRROR.settings is None and schedules.MIRROR.settings is None
        assert (automations.MIRROR.debounce_s, schedules.MIRROR.debounce_s) == (automations.FETCH_DEBOUNCE_S, schedules.FETCH_DEBOUNCE_S)
    finally:  # never leave the leak to the next test, whatever the outcome (reset() also forgets the cancelled timers)
        _clean_mirrors()


def _clean_mirrors() -> None:
    """The two mirrors with nothing queued, whatever an earlier test left (these tests also run without the fix: the red run)."""
    automations.MIRROR.reset()
    schedules.MIRROR.reset()
    automations.MIRROR.debounce_s, schedules.MIRROR.debounce_s = automations.FETCH_DEBOUNCE_S, schedules.FETCH_DEBOUNCE_S


# ---------------------------------------------------------------- the gate's warning

def _fire_and_collect(app: Any, monkeypatch) -> list[BaseException]:
    """Queue the two debounce timers from `app`'s own traffic, let them fire, return what was raised in their threads."""
    errors: list[BaseException] = []
    monkeypatch.setattr(threading, "excepthook", lambda args: errors.append(args.exc_value))
    monkeypatch.setattr(automations.MIRROR, "debounce_s", 0.05)
    monkeypatch.setattr(schedules.MIRROR, "debounce_s", 0.05)
    ha_sync.handle_state_event(app.state.db, _state())
    schedules.MIRROR.on_component_event(_component_event())
    # every mirror timer thread, also one that already fired and is still running (a busy machine): its exception is recorded
    # before the thread ends
    for t in threading.enumerate():
        if isinstance(t, threading.Timer) and isinstance(getattr(t.function, "__self__", None), (automations.Mirror, schedules.Mirror)):
            t.join(10)
    return errors


def test_a_timer_of_the_next_tests_app_never_opens_the_previous_tests_database(settings, tmp_path: Path, monkeypatch) -> None:
    _clean_mirrors()
    # the previous test: one of its requests bound both mirrors to its database; it passed and its directory was removed
    previous = Database(tmp_path / "previous" / "data" / "smplwise.db", pool=True)
    automations.MIRROR.bind(previous, settings)
    schedules.MIRROR.bind(previous, settings)
    shutil.rmtree(tmp_path / "previous")
    app = _app(dataclasses.replace(settings, data_dir=tmp_path / "next"))

    # without the per-test reset: the gate's warning, in both mirrors' timer threads
    errors = _fire_and_collect(app, monkeypatch)
    assert len(errors) == 2 and all("unable to open database file" in str(e) for e in errors), errors

    # with it (conftest runs it before and after every test): the timers fire on no database of another test
    automations.MIRROR.bind(previous, settings)
    schedules.MIRROR.bind(previous, settings)
    test_reset.reset_all()
    errors = _fire_and_collect(app, monkeypatch)
    assert errors == [], f"a mirror timer still opened the previous test's database: {errors}"


# ---------------------------------------------------------------- the app's own shutdown (product)

def test_the_apps_shutdown_cancels_the_mirrors_timers_before_the_pool_closes(settings, monkeypatch) -> None:
    _clean_mirrors()
    app = create_app(settings)
    at_close: dict[str, list[threading.Timer]] = {}
    real_close = app.state.db.close_pool

    def close_pool() -> None:
        at_close["alive"] = [t for t in _timers() if t.is_alive()]
        real_close()

    monkeypatch.setattr(app.state.db, "close_pool", close_pool)
    monkeypatch.setattr(automations.MIRROR, "debounce_s", LONG_S)
    monkeypatch.setattr(schedules.MIRROR, "debounce_s", LONG_S)
    with TestClient(app) as c:
        assert c.get("/healthz").status_code == 200
        automations.MIRROR.bind(app.state.db, settings)
        schedules.MIRROR.bind(app.state.db, settings)
        _queue_deferred_work(app.state.db)
        timers = _timers()
        assert len(timers) == 3
    try:
        assert "alive" in at_close, "the shutdown closed the pool"
        assert at_close["alive"] == [], "a mirror timer was still pending when the pool closed: it would open a connection behind close_pool"
        assert not any(t.is_alive() for t in timers)
    finally:
        _clean_mirrors()
