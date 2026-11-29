"""FIX-CD4-2572 (fourth deep review, area core / data / release: CD4-01, CD4-06, CD4-07).

- CD4-01: the SMTP connection tries every vetted address in order inside the one deadline (a dead first address no longer fails all mail).
- CD4-06: a connect snapshot that failed twice is repaired ONCE later by a state reconcile, which also clears `snapshot_pending`.
- CD4-07: a digest whose re-check query fails mails nothing unchecked; the addresses re-held for a free slot leave the failing job's ids."""
# ruff: noqa: F811
from __future__ import annotations

import socket
import threading
import time

import pytest
from test_core10_eventloop_2560 import _event, _state, run_session, wait_until
from test_ha_structure_refresh import FakeHa, app_s, fast  # noqa: F401 - the shared fixtures

from smplwise.services import ha_sync, notify_channels, notify_email
from test_notify_email import OWNER, SECOND, _state as _email_state, smtp, world  # noqa: F401


def _cfg() -> "notify_email.MailConfig":
    return notify_email.MailConfig("mail.lan", 2525, "none", "", "arx@example.test", ("owner@example.test",))


def test_cd4_01_every_vetted_address_is_tried_in_order(monkeypatch):
    monkeypatch.setattr(notify_email, "ALLOW_LOOPBACK_HOST", False)
    monkeypatch.setattr(notify_email, "_resolve", lambda host, port: ["2001:db8::1", "192.0.2.55"])
    dialled: list[tuple] = []

    def create_connection(addr, timeout=None, source_address=None):
        dialled.append(addr)
        raise OSError("unreachable")

    monkeypatch.setattr(socket, "create_connection", create_connection)
    with pytest.raises(notify_email.MailError) as e:
        notify_email.smtp_send(_cfg(), "owner@example.test", notify_email.compose_test("Asia/Jerusalem"))
    assert dialled == [("2001:db8::1", 2525), ("192.0.2.55", 2525)], "the second address is tried after the first one failed"
    assert e.value.kind == "connect"


def test_cd4_01_a_second_address_that_answers_is_used(monkeypatch, smtp):
    monkeypatch.setattr(notify_email, "ALLOW_LOOPBACK_HOST", False)
    monkeypatch.setattr(notify_email, "_resolve", lambda host, port: ["2001:db8::1", "192.0.2.55"])
    real = socket.create_connection
    dialled: list[str] = []

    def create_connection(addr, timeout=None, source_address=None):
        dialled.append(addr[0])
        if addr[0] == "2001:db8::1":
            raise TimeoutError("no route")
        return real(("127.0.0.1", smtp.port), timeout)

    monkeypatch.setattr(socket, "create_connection", create_connection)
    cfg = notify_email.MailConfig("mail.lan", smtp.port, "none", "", "arx@example.test", ("owner@example.test",))
    notify_email.smtp_send(cfg, "owner@example.test", notify_email.compose_test("Asia/Jerusalem"))
    assert dialled == ["2001:db8::1", "192.0.2.55"] and len(smtp.messages) == 1


def test_cd4_01_one_refused_address_still_refuses_the_name(monkeypatch):
    monkeypatch.setattr(notify_email, "ALLOW_LOOPBACK_HOST", False)
    monkeypatch.setattr(notify_email, "_resolve", lambda host, port: ["192.0.2.55", "::ffff:127.0.0.1"])
    with pytest.raises(notify_email.MailError) as e:
        notify_email.vetted_addresses("mail.lan", 25, 1.0)
    assert e.value.kind == "host_refused"


def test_cd4_06_a_snapshot_that_failed_twice_is_repaired_once_by_a_reconcile(app_s, monkeypatch):
    app, s = app_s
    eid = "sensor.cd406_repair"
    monkeypatch.setattr(ha_sync, "DRAIN_S", 0.2)
    monkeypatch.setattr(ha_sync, "SNAPSHOT_REPAIR_DELAY_S", 0.2)
    calls = {"n": 0}

    def broken(db, states, seen):
        calls["n"] += 1
        raise RuntimeError("database is locked")

    monkeypatch.setattr(ha_sync, "store_states_newest", broken)
    gate = threading.Event()
    ha_sync.STATE_WORKER.submit(gate.wait, 10, bounded=False)
    fake = FakeHa()
    fake.states.append(_event(eid, None, "NEW", 5)["new_state"])
    seen: dict = {}

    async def script(_on_event, _call):
        gate.set()
        await wait_until(ha_sync.STATE_WORKER.idle)
        await wait_until(lambda: calls["n"] >= 2)
        seen["flag_before"] = ha_sync.STATE.snapshot_pending
        await wait_until(lambda: not ha_sync.STATE.snapshot_pending)

    try:
        run_session(app, s, fake, script, monkeypatch)
    finally:
        gate.set()
    assert ha_sync.STATE_WORKER.wait_idle(10)
    assert calls["n"] == 2, "the snapshot job itself is not looped"
    assert seen["flag_before"] is True
    assert ha_sync.STATE.snapshot_pending is False and ha_sync.STATE.snapshot_error is None
    assert _state(app, eid) == "NEW", "the reconcile stored the listing"


def _held_world(world, smtp, monkeypatch):
    monkeypatch.setattr(notify_email, "ORPHAN_GRACE_S", 0.0)
    monkeypatch.setattr(notify_email, "MAX_MAILS_PER_MIN", 2)
    world.configure(smtp, recipients=[OWNER, SECOND])
    world.emit(key="e1")
    world.emit(key="e2")
    world.outbox()
    held = [r for r in world.rows() if r["status"] == "retry" and r["reason"] == "rate_limited"]
    assert len(held) == 2 and len(smtp.messages) == 2
    monkeypatch.setattr(notify_email, "_mono", lambda: time.monotonic() + 120)
    return held


def test_cd4_07_a_failed_recheck_mails_nothing_unchecked(world, smtp, monkeypatch):
    _held_world(world, smtp, monkeypatch)
    db = world.db
    real = db.connection

    def connection(*a, **kw):
        if kw.get("label") == "notify.email.digest.recheck":
            raise RuntimeError("database is locked")
        return real(*a, **kw)

    monkeypatch.setattr(db, "connection", connection)
    world.tick()
    assert len(smtp.messages) == 2, "before: the unchecked items were mailed now"
    assert all(r["status"] == "retry" for r in world.rows() if r["reason"] == "rate_limited")


def test_cd4_07_the_re_held_addresses_leave_the_failing_jobs_ids(world, smtp, monkeypatch):
    monkeypatch.setattr(notify_email, "ORPHAN_GRACE_S", 0.0)
    monkeypatch.setattr(notify_email, "MAX_MAILS_PER_MIN", 3)
    world.configure(smtp, recipients=[OWNER, SECOND])
    world.emit(key="f1")
    world.emit(key="f2")
    world.outbox()  # one address gets its digest at once, the other waits for a slot (CD3-16)
    waiting = [r for r in world.rows() if r["status"] == "retry"]
    assert len(waiting) == 1
    boom = {"n": 0}
    real = notify_email.compose_digest

    def compose(*a, **kw):
        boom["n"] += 1
        raise RuntimeError("compose failed")

    monkeypatch.setattr(notify_email, "compose_digest", compose)
    monkeypatch.setattr(notify_email, "_mono", lambda: time.monotonic() + 1)
    world.tick()
    monkeypatch.setattr(notify_email, "compose_digest", real)
    notify_channels.housekeeping(world.db)
    by = {r["id"]: r for r in world.rows()}
    assert by[waiting[0]["id"]]["status"] == "retry", "the re-held row has its own new job; the failed one does not take it down"
