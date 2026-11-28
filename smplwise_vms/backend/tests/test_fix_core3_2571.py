"""FIX-CORE3-2571 (third deep review, area core / data / release: docs/review/DEEP-REVIEW-2571-CORE-DATA-RELEASE.md, CD3-11 .. CD3-18).

- CD3-11: the connect snapshot job that fails on the state worker is retried once (bounded) and, when it fails again, reported in the
  HA sync health (`snapshot_pending`) instead of the session showing "connected and up to date".
- CD3-12: an e-mail row leaves the live set only AFTER its outcome is written.
- CD3-13: a digest pass that raises gives back only the rows that have no retry job behind them.
- CD3-14: the SMTP host is resolved once, inside the deadline, the connection goes to the vetted address, `::ffff:127.0.0.1` is loopback.
- CD3-15: a planned monthly report row is settled `skipped / report_off` when the report switch is off.
- CD3-16: a digest to several addresses takes its slots address by address.
- CD3-17: an interrupted / timed-out alias write is `unknown`, an `http.client.HTTPException` is a row, not a traceback.
- CD3-18: a legitimate compressed archive that is walked several times is not counted several times against the walk cap."""
# the shared fixtures imported from their modules are the test functions' arguments (pytest injects them):
# ruff: noqa: F811
from __future__ import annotations

import http.client
import io
import json
import socket
import sys
import threading
import time
import urllib.error
from dataclasses import replace
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from test_core10_eventloop_2560 import _event, _state, run_session, wait_until
from test_ha_structure_refresh import FakeHa, app_s, fast  # noqa: F401 - the shared fixtures

from smplwise.services import ha_state_worker, ha_sync
from smplwise.services import legacy_source as ls
from smplwise.services import notify_channels, notify_email

# ---------------------------------------------------------------- CD3-11


def _drain_timeout_session(app, s, monkeypatch, eid):
    monkeypatch.setattr(ha_sync, "DRAIN_S", 0.2)
    gate = threading.Event()
    ha_sync.STATE_WORKER.submit(gate.wait, 10, bounded=False)  # the earlier session's long write
    fake = FakeHa()
    item = _event(eid, None, "NEW", 5)["new_state"]
    fake.states.append(item)

    async def script(_on_event, _call):
        gate.set()
        await wait_until(ha_sync.STATE_WORKER.idle)

    try:
        run_session(app, s, fake, script, monkeypatch)
    finally:
        gate.set()
    assert ha_sync.STATE_WORKER.wait_idle(10)


def test_cd3_11_a_failing_connect_snapshot_job_is_retried_once(app_s, monkeypatch):
    app, s = app_s
    eid = "sensor.cd311_retry"
    real = ha_sync.store_states_newest
    calls = {"n": 0}

    def flaky(db, states, seen):
        calls["n"] += 1
        if calls["n"] == 1:
            raise RuntimeError("database is locked")
        return real(db, states, seen)

    monkeypatch.setattr(ha_sync, "store_states_newest", flaky)
    _drain_timeout_session(app, s, monkeypatch, eid)
    assert calls["n"] == 2, "one more try, no loop"
    assert _state(app, eid) == "NEW"
    assert ha_sync.STATE.snapshot_pending is False and ha_sync.STATE.snapshot_error is None


def test_cd3_11_a_snapshot_that_fails_twice_is_reported_not_fresh(app_s, monkeypatch):
    app, s = app_s
    calls = {"n": 0}

    def broken(db, states, seen):
        calls["n"] += 1
        raise RuntimeError("database is locked")

    monkeypatch.setattr(ha_sync, "store_states_newest", broken)
    _drain_timeout_session(app, s, monkeypatch, "sensor.cd311_down")
    assert calls["n"] == ha_sync.SNAPSHOT_ATTEMPTS == 2, "bounded"
    assert ha_sync.STATE.snapshot_pending is True and ha_sync.STATE.snapshot_error == "RuntimeError"
    assert ha_sync.feed_view()["snapshot_pending"] is True
    ha_sync.STATE.snapshot_pending, ha_sync.STATE.snapshot_error = False, None


def test_cd3_11_the_health_block_says_the_snapshot_is_not_stored(settings, monkeypatch):
    from smplwise.main import create_app

    s = replace(settings, ha_url="http://ha.local:8123", ha_token="secret-token-value")
    c = TestClient(create_app(s))
    monkeypatch.setattr(ha_sync.STATE, "connected", True)
    monkeypatch.setattr(ha_sync.STATE, "last_snapshot_at", "2026-11-28T08:00:00Z")
    monkeypatch.setattr(ha_sync.STATE, "snapshot_pending", False)
    ok = next(x for x in c.get("/api/v1/health/report").json()["checks"] if x["id"] == "ha_sync")
    assert ok["status"] == "ok" and ok["meta"]["state_feed"]["snapshot_pending"] is False
    monkeypatch.setattr(ha_sync.STATE, "snapshot_pending", True)
    r = c.get("/api/v1/health/report")
    bad = next(x for x in r.json()["checks"] if x["id"] == "ha_sync")
    assert bad["status"] == "warn" and bad["meta"]["state_feed"]["snapshot_pending"] is True
    assert "טרם נשמרה" in bad["detail"]


# ---------------------------------------------------------------- CD3-12 .. CD3-14, CD3-16 (e-mail)

from test_notify_email import OWNER, SECOND, _state as _email_state, parsed, smtp, world  # noqa: E402,F401


def test_cd3_12_a_sent_row_is_live_until_its_outcome_is_written(world, smtp, monkeypatch):
    world.configure(smtp)
    seen: list[tuple[str, bool]] = []
    real = notify_email.record_outcome

    def spy(db, ids, status, reason, attempt, **kw):
        seen.append((status, all(i in notify_email._LIVE for i in ids)))
        return real(db, ids, status, reason, attempt, **kw)

    monkeypatch.setattr(notify_email, "record_outcome", spy)
    world.emit(key="c312")
    world.outbox()
    assert ("sent", True) in seen, "still live while the `sent` is written (the orphan sweep leaves it alone)"
    assert not notify_email._LIVE, "and gone from the live set afterwards"
    assert [r["status"] for r in world.rows()] == ["sent"]


def test_cd3_13_a_digest_that_raises_keeps_the_rows_that_have_a_retry_job(world, smtp, monkeypatch):
    monkeypatch.setattr(notify_email, "ORPHAN_GRACE_S", 0.0)
    monkeypatch.setattr(notify_email, "MAX_MAILS_PER_MIN", 2)
    world.configure(smtp, recipients=[OWNER, SECOND])
    world.emit(key="d1")
    world.emit(key="d2")
    world.outbox()
    held = [r for r in world.rows() if r["status"] == "retry" and r["reason"] == "rate_limited"]
    assert len(held) == 2 and len(smtp.messages) == 2
    monkeypatch.setattr(notify_email, "_mono", lambda: time.monotonic() + 120)
    real = notify_email.run_job
    calls = {"n": 0}

    def run(notifier, job, **kw):
        calls["n"] += 1
        if calls["n"] == 2:
            raise RuntimeError("boom after the first address")
        smtp.drop = True  # the first address: a transient failure -> its own retry job
        try:
            return real(notifier, job, **kw)
        finally:
            smtp.drop = False

    monkeypatch.setattr(notify_email, "run_job", run)
    world.tick()
    by = {r["id"]: r for r in world.rows()}
    first, second = held[0]["id"], held[1]["id"]
    assert by[first]["status"] == "retry" and first in notify_email._LIVE, "handed to its own retry job"
    notify_channels.housekeeping(world.db)
    by = {r["id"]: r for r in world.rows()}
    assert by[first]["status"] == "retry", "the sweep leaves a row that a live retry job will send"
    assert by[second]["status"] == "failed", "the row without any job behind it is settled"


def test_cd3_14_a_mapped_loopback_address_is_refused():
    for bad in ("::ffff:127.0.0.1", "::1", "127.0.0.2", "169.254.1.1", "::ffff:169.254.169.254", "0.0.0.0"):
        assert notify_email._address_refused(bad), bad
    assert not notify_email._address_refused("192.168.1.20") and not notify_email._address_refused("::ffff:10.0.0.5")


def test_cd3_14_the_lookup_runs_once_inside_the_deadline_and_the_refusal_has_its_own_code(monkeypatch):
    monkeypatch.setattr(notify_email, "ALLOW_LOOPBACK_HOST", False)
    seen: list[str] = []
    monkeypatch.setattr(notify_email, "_resolve", lambda host, port: seen.append(host) or ["::ffff:127.0.0.1"])
    cfg = notify_email.MailConfig("mail.lan", 25, "none", "", "arx@example.test", ("owner@example.test",))
    with pytest.raises(notify_email.MailError) as e:
        notify_email.smtp_send(cfg, "owner@example.test", notify_email.compose_test("Asia/Jerusalem"))
    assert e.value.kind == "host_refused" and seen == ["mail.lan"], "one lookup"
    assert "host_refused" in notify_email.FAILURE_CLASSES
    # a lookup that does not come back inside the time is a timeout, not a hang
    gate = threading.Event()
    monkeypatch.setattr(notify_email, "_resolve", lambda host, port: gate.wait(5) or ["192.168.1.20"])
    t0 = time.monotonic()
    with pytest.raises(notify_email.MailError) as e:
        notify_email.vetted_address("mail.lan", 25, 0.3)
    gate.set()
    assert e.value.kind == "timeout" and time.monotonic() - t0 < 2


def test_cd3_14_the_connection_goes_to_the_vetted_address_not_to_a_second_lookup(monkeypatch):
    monkeypatch.setattr(notify_email, "ALLOW_LOOPBACK_HOST", False)
    monkeypatch.setattr(notify_email, "_resolve", lambda host, port: ["192.0.2.55"])
    dialled: list[tuple] = []

    def create_connection(addr, timeout=None, source_address=None):
        dialled.append(addr)
        raise ConnectionRefusedError

    monkeypatch.setattr(socket, "create_connection", create_connection)
    cfg = notify_email.MailConfig("mail.lan", 2525, "none", "", "arx@example.test", ("owner@example.test",))
    with pytest.raises(notify_email.MailError) as e:
        notify_email.smtp_send(cfg, "owner@example.test", notify_email.compose_test("Asia/Jerusalem"))
    assert dialled == [("192.0.2.55", 2525)], "the name is never looked up a second time"
    assert e.value.kind == "connect"


def test_cd3_16_a_digest_takes_its_slots_address_by_address(world, smtp, monkeypatch):
    monkeypatch.setattr(notify_email, "MAX_MAILS_PER_MIN", 3)
    world.configure(smtp, recipients=[OWNER, SECOND])
    world.emit(key="g1")
    world.emit(key="g2")
    world.outbox()
    assert len(smtp.messages) == 2, "the first notification fits; the second (two mails) does not and is held"
    monkeypatch.setattr(notify_email, "_mono", lambda: time.monotonic() + 1)  # the window is NOT free: 2 of 3 slots used
    world.tick()
    assert len(smtp.messages) == 3, "one address gets its digest at once - before: both waited for a window with two free slots"
    rows = world.rows()
    assert sum(1 for r in rows if r["reason"] == "folded") == 1
    assert sum(1 for r in rows if r["status"] == "retry") == 1, "the other address waits for the next window"


# ---------------------------------------------------------------- CD3-15

from test_insight215_slice3 import _fake_enabled_at, enable, mail, ts, w  # noqa: E402,F401
from insight215_fixtures import switch  # noqa: E402
from smplwise.services import insights_common as ic  # noqa: E402
from smplwise.services import insights_delivery as dl  # noqa: E402


def test_cd3_15_with_the_report_switch_off_the_planned_rows_are_settled(w, mail):
    enable(w)
    _fake_enabled_at(w, "2026-09-15T00:00:00Z")
    now = ts(2026, 10, 1, 6, 0)
    with w["db"].connection() as conn:
        assert dl.plan(conn, "2026-09", now) == 2
    switch(w["db"], ic.SW_REPORT, False)
    out = dl.process(w["db"], now)
    assert out["sent"] == 0 and mail == [] and out["skipped"] == 2
    with w["db"].connection(mode="read") as conn:
        got = {(r["status"], r["reason"]) for r in conn.execute("SELECT status, reason FROM insights_report_sends").fetchall()}
    assert got == {("skipped", "report_off")}, "settled, not kept as queued"
    switch(w["db"], ic.SW_REPORT, True)
    assert dl.process(w["db"], now + 7200)["sent"] == 0 and mail == [], "switching it on later never sends the old month"


# ---------------------------------------------------------------- CD3-17

sys.path.insert(0, str(Path(__file__).resolve().parents[3] / "scripts"))
import migrate_legacy as ml  # noqa: E402


def _rows():
    rows, _ = ml.plan_cameras({"camera_names": {"1": "a", "2": "b", "3": "c"}}, [{"id": f"c{i}", "channel": i, "alias": None} for i in (1, 2, 3)])
    return rows


class _Resp:
    status = 200

    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False


def test_cd3_17_an_interrupt_marks_the_request_in_flight_unknown(monkeypatch):
    calls: list[str] = []

    def urlopen(req, timeout=30):  # noqa: ARG001
        calls.append(req.full_url)
        if len(calls) == 2:
            raise KeyboardInterrupt
        return _Resp()

    monkeypatch.setattr(ml.urllib.request, "urlopen", urlopen)
    done = ml.apply_aliases(_rows(), "http://vms.local:8099", None)
    assert [(d["channel"], d["result"]) for d in done] == [(1, "written"), (2, "unknown"), (3, "not_attempted")]


def test_cd3_17_a_timeout_after_the_request_left_is_unknown_a_refused_connection_is_failed(monkeypatch):
    errors = {"c1": TimeoutError("timed out"), "c2": urllib.error.URLError(ConnectionRefusedError()), "c3": http.client.RemoteDisconnected("closed")}

    def urlopen(req, timeout=30):  # noqa: ARG001
        raise errors[req.full_url.rsplit("/", 1)[1]]

    monkeypatch.setattr(ml.urllib.request, "urlopen", urlopen)
    done = ml.apply_aliases(_rows(), "http://vms.local:8099", None)
    assert [(d["channel"], d["result"]) for d in done] == [(1, "unknown"), (2, "failed"), (3, "unknown")], "no traceback; every camera is judged"


# ---------------------------------------------------------------- CD3-18

def _gz_backup_with_bulk():
    from test_fix_core_data_2570 import _backup_with_skipped_bulk

    return _backup_with_skipped_bulk(outer_gz=True)


def test_cd3_18_the_rewinds_are_not_counted_against_the_walk_cap(monkeypatch):
    """The 16 MB bulk member is decompressed once; the outer gzip stream is sought backwards (backup.json last) and decompressed again.
    A cap a little above the first pass admits the archive (before: the repeats were counted too and it was refused)."""
    raw = _gz_backup_with_bulk()
    probe = ls._Budget()
    ls._read_tar(io.BytesIO(raw), ls._Parts(), probe)
    assert probe.rewound > 0, "the outer stream really was decompressed again"
    cap = probe.unpacked + 1024 * 1024
    assert cap < probe.unpacked + probe.rewound, "the old count (first pass + repeats) would have crossed this cap"
    monkeypatch.setattr(ls, "MAX_UNPACKED_WALK", cap)
    assert ls.read_bytes(raw).container == "ha_backup"


def test_cd3_18_endless_rewinding_is_still_stopped():
    b = ls._Budget(walk_cap=1000)
    b.unpack(10, rewind=ls.REWIND_FACTOR * 1000)
    with pytest.raises(ls.SourceError):
        b.unpack(0, rewind=1)
