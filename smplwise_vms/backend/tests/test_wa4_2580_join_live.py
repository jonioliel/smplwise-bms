# ruff: noqa: F811 - the fixtures are imported from the suites they belong to and named as test arguments
"""WA4-2580 (fourth deep review of the WisKey access area, WA4-07): the live join's "never blocks" trigger never waits for a transition.

The settings save calls `request_reevaluate` inside its open write transaction. Before: it took the lock `evaluate` holds across the
whole stop / start (lease release, an 8 s drain, the restart) while `evaluate` itself waited for the write lock to write its audit row -
the save stalled, the stop's audit row was lost and the restart failed. Now: the kick takes a small lock of its own, the audit rows are
written after the transition lock is released, and the status read does not wait for a whole transition. Fakes only (the fake direct
server of test_wkjoin_295, a real migrated database)."""
from __future__ import annotations

import threading
import time
from typing import Any

from test_wiskey_join_live_2382 import _process_state, audits, lab, set_provider, settle, up  # noqa: F401 - fixtures

from smplwise.services import wiskey_direct_join as wdj
from smplwise.services import wiskey_join_live as live


def _in_thread(fn: Any, timeout: float) -> bool:
    """Run `fn` in another thread; True when it finished within `timeout`."""
    t = threading.Thread(target=fn, daemon=True)
    t.start()
    t.join(timeout)
    return not t.is_alive()


def test_wa4_07_a_kick_during_a_stop_returns_at_once_and_the_audit_row_is_written_after_the_lock(lab: Any, monkeypatch: Any) -> None:
    set_provider(lab, "auto")
    settle(lab)
    up(lab)
    set_provider(lab, "local")
    real_shutdown = wdj.shutdown
    observed: dict[str, Any] = {}

    def slow_shutdown(*a: Any, **kw: Any) -> Any:
        # the transition holds the manager's lock here: a settings save asks for a re-evaluation now
        observed["kick_returned"] = _in_thread(lambda: live.request_reevaluate("settings"), 1.0)
        observed["snapshot_returned"] = _in_thread(live.MANAGER.snapshot, 2.0)
        return real_shutdown(*a, **kw)

    monkeypatch.setattr(wdj, "shutdown", slow_shutdown)
    real_audit_conn = lab.db.connection

    def watched_connection(*a: Any, **kw: Any) -> Any:
        if kw.get("label") == "wiskey join live audit":  # may another thread take the transition lock while the audit row is written?
            got: list[bool] = []

            def probe() -> None:
                ok = lab.mgr._lock.acquire(timeout=0.2)
                got.append(ok)
                if ok:
                    lab.mgr._lock.release()

            _in_thread(probe, 1.0)
            observed.setdefault("lock_free_at_audit", []).append(got == [True])
        return real_audit_conn(*a, **kw)

    monkeypatch.setattr(lab.db, "connection", watched_connection)
    assert settle(lab, 2000.0) == live.OFF_BY_SETTING
    assert observed["kick_returned"] is True, "request_reevaluate waited for the transition"
    assert observed["snapshot_returned"] is True, "the status read waited for the whole transition"
    assert observed.get("lock_free_at_audit") == [True], "the audit row was written under the transition lock"
    rows = audits(lab)
    assert [r["action"] for r in rows] == [live.AUDIT_START, live.AUDIT_STOP], "the stop's audit row is written"


def test_wa4_07_a_kick_during_a_transition_is_kept_for_the_next_evaluation(lab: Any) -> None:
    mgr = lab.mgr
    seen = mgr.kicks
    mgr.request_reevaluate("settings", actor=None, request_id="r-1")
    assert mgr._trigger == "settings"
    mgr._clear_trigger(seen)  # an evaluation that started before the kick must not forget it
    assert mgr._trigger == "settings"
    mgr._clear_trigger(mgr.kicks)
    assert mgr._trigger is None


def test_wa4_07_request_reevaluate_never_takes_the_transition_lock(lab: Any) -> None:
    mgr = lab.mgr
    mgr._lock.acquire()
    try:
        start = time.monotonic()
        assert _in_thread(lambda: mgr.request_reevaluate("settings"), 1.0)
        assert time.monotonic() - start < 1.0
    finally:
        mgr._lock.release()
