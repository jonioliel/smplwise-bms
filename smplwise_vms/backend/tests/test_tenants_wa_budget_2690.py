"""TENANTS-WA-2690 review fixes (docs/changes/TENANTS-WA-2690.md, "Review fixes"): the residents' total claim on the shared number,
the sender thread under a large broadcast, and the smaller points of the review.

Negative first: residents' traffic of every kind (messages, urgent messages, pairing codes) stays under one ceiling of the number's
hourly and daily budget, so a ticket message and an alert can still start after a whole day of residents' traffic; pairing codes have a
daily allowance too; a waiting broadcast does not re-run every job (and the shared write transaction) on every gap; a large broadcast
does not fill the intake and a pairing code submitted in the middle still goes first; a platform answer that slows one pair down is
honoured before the next try; a code never goes to a number that opted out; a cancel that lands during the send says so; a passing
database error is tried again; a share of zero slots ends at once; replacing the sender thread never waits on the caller's thread.

Fakes only (the fake `ha-whatsapp` transport and a fake clock for the ledger); the world is the one of tests/test_tenants_wa_2690.py."""
from __future__ import annotations

import collections
import datetime as dt
import json
import sqlite3
import threading
import time

import pytest
from test_tenants_wa_2690 import KEY, World, state

from smplwise.services import messaging_accounts as ma
from smplwise.services import messaging_runtime as mr
from smplwise.services import wa_pacing
from smplwise.services.tenants import settings_doc as sd
from smplwise.services.tenants import store, wa
from smplwise.services.tenants.activity import SYSTEM
from smplwise.services.tickets.channel_whatsapp import TransportReply

UTC = dt.timezone.utc
# the default budget scaled down five times (100 an hour, 600 a day -> 20 and 120): the same percentages, a fifth of the sends
SMALL = ma.Pacing(min_gap_s=0, jitter_s=0, per_hour=20, per_day=120)


@pytest.fixture(autouse=True)
def _state(monkeypatch):
    monkeypatch.setattr(mr, "ws_connected", lambda: True)
    monkeypatch.setitem(ma.PACING_RANGES, "min_gap_s", (0, 600))
    yield
    wa._reset()


@pytest.fixture()
def w(settings, monkeypatch):
    return World(settings, monkeypatch)


class Clock:
    """The wall clock of the module's sends (ledger rows, pacing decisions); the sender thread's own deadlines stay on the real
    monotonic clock."""

    def __init__(self, monkeypatch) -> None:
        self.t = dt.datetime.now(UTC)
        monkeypatch.setattr(wa, "_now", lambda: self.t)

    def advance(self, **kw) -> None:
        self.t += dt.timedelta(**kw)


def more_units(w: World, n: int) -> list[str]:
    with w.db.connection() as conn:
        return [store.create_unit(conn, floor_id=w.ids["floor3"], label=f"x{i}", actor=SYSTEM)["id"] for i in range(n)]


def cards(w: World, n: int, units: list[str], **kw) -> list[dict]:
    return [w.card(unit=units[i // 20], **kw) for i in range(n)]  # 20 cards per apartment (the world's setting)


def raw_setting(w: World, key: str, value) -> None:
    """Store one value of the settings document as is (the read side validates it)."""
    with w.db.connection() as conn:
        row = conn.execute("SELECT value FROM settings WHERE key = ?", (sd.SETTING_KEY,)).fetchone()
        doc = json.loads(row[0]) if row and row[0] else {"revision": 0, "values": {}}
        doc.setdefault("values", {})[key] = value
        conn.execute("INSERT INTO settings(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                     (sd.SETTING_KEY, json.dumps(doc)))


def residents_rows(w: World, since: dt.datetime) -> int:
    with w.db.connection(mode="read") as conn:
        return len(ma.SqliteSendLedger(conn).times(since=since, account_key=KEY, use_keys=(wa.USE_MESSAGES, wa.USE_CODES)))


def heap_due(w: World, handle: wa.Handle) -> float:
    with w.worker.lock:
        return next(e[0] for e in w.worker.heap if e[-1].handle is handle)


def block_worker(w: World) -> threading.Event:
    """Keep the sender thread busy inside one hand-over until the event is set."""
    ev, worker = threading.Event(), w.worker
    worker.q.put_nowait(lambda _w: ev.wait(30))
    end = time.monotonic() + 5
    while worker.q.qsize() and time.monotonic() < end:  # until the thread took it
        time.sleep(0.01)
    time.sleep(0.05)
    return ev


# ---------------------------------------------------------------- H1: one ceiling for the residents' whole claim

def test_the_new_budget_settings_have_defaults_and_bounds(w):
    ceiling, day = sd.SCHEMA["messages.whatsapp_ceiling_pct"], sd.SCHEMA["pairing.code_allowance_day"]
    assert (ceiling.default, ceiling.lo, ceiling.hi, ceiling.who) == (70, 20, 75, "sys")
    assert (day.default, day.lo, day.hi, day.who) == (120, 10, 1000, "sys")
    with w.db.connection() as conn:
        for key, bad in (("messages.whatsapp_ceiling_pct", 76), ("messages.whatsapp_ceiling_pct", 19), ("pairing.code_allowance_day", 9)):
            with pytest.raises(sd.SettingsInvalid):
                sd.plan(conn, values={key: bad})


@pytest.mark.parametrize("urgent", [False, True], ids=["codes_and_messages", "urgent_messages"])
def test_residents_traffic_stays_under_its_ceiling_so_tickets_and_alerts_keep_their_part(w, monkeypatch, urgent):
    clock = Clock(monkeypatch)
    w.map({"tickets.messages": KEY}, pacing=SMALL)
    units = more_units(w, 8)
    recipients = cards(w, 20, units[:1])
    askers = cards(w, 120, units[1:], consent="unknown") if not urgent else []
    for hour in range(6):  # six busy hours: every hour 20 codes from new numbers (or none) and 20 messages (urgent or not)
        for c in askers[hour * 20:(hour + 1) * 20]:
            w.code(c)
        for c in recipients:
            w.message(c, urgent=urgent)
        w.settle()
        w.tick()
        clock.advance(hours=1)
    clock.advance(minutes=2)
    now = clock.t
    day, hour = residents_rows(w, now - dt.timedelta(days=1)), residents_rows(w, now - dt.timedelta(hours=1, minutes=3))
    assert day <= 120 * 70 // 100 and hour <= 20 * 70 // 100, (day, hour)
    gate = ma.PacingGate(mr.DbSendLedger(w.db))
    d, _ = gate.reserve(account_key=KEY, pacing=SMALL, use_key="tickets.messages", recipient_key="t" * 64, kind="message", now=now)
    assert d.allowed, (d.reason, day, hour)
    with w.db.connection() as conn:
        wa_pacing.store_config(conn, wa_pacing.PacerConfig(mode="conservative"))
    with w.db.connection(mode="read") as conn:
        pacer = mr.pacer_on(conn)
        for klass in (wa_pacing.CLASS_TICKET, wa_pacing.CLASS_ALERT):
            a = pacer.admit(account_key=KEY, pacing=SMALL, klass=klass, now=now)
            assert a.allowed, (klass, a.reason, day, hour)


def test_codes_have_a_daily_allowance_on_the_installation(w, monkeypatch):
    clock = Clock(monkeypatch)
    raw_setting(w, "pairing.code_allowance_day", 10)
    units = more_units(w, 1)
    askers = cards(w, 16, units, consent="unknown")
    first = [w.code(c) for c in askers[:8]]
    w.settle()
    clock.advance(hours=1, minutes=1)  # a new hour: the hourly allowance (20) is not what stops them
    second = [w.code(c) for c in askers[8:]]
    w.settle()
    states = [state(h) for h in first + second]
    assert states.count((wa.SENT, None)) == 10 and states.count((wa.UNDELIVERED, "allowance")) == 6, collections.Counter(states)


def test_the_estimate_follows_the_ceiling(w):
    w.map({"tickets.messages": KEY}, pacing=ma.Pacing(min_gap_s=6, jitter_s=0, per_hour=100, per_day=600))
    now = dt.datetime.now(UTC)
    with w.db.connection(mode="read") as conn:
        assert wa.estimate(conn, 70, urgent=True, now=now)["minutes"] == 7  # 69 gaps of 6 s
        assert wa.estimate(conn, 71, urgent=True, now=now)["minutes"] == 60  # urgent: inside the residents' ceiling (70 of 100)
    with w.db.connection() as conn:  # 30 pairing codes this hour: the messages keep 40 of the ceiling
        led = ma.SqliteSendLedger(conn)
        for i in range(30):
            led.record(account_key=KEY, use_key=wa.USE_CODES, recipient_key=f"{i:064d}", kind="code", at=now)
    with w.db.connection(mode="read") as conn:
        assert wa.estimate(conn, 40, now=now)["minutes"] == 4  # the first after the codes' gap, then 39 gaps of 6 s
        assert wa.estimate(conn, 41, now=now)["minutes"] == 60


# ---------------------------------------------------------------- H2: a waiting broadcast does not wake every job on every gap

def test_a_waiting_broadcast_does_not_rerun_every_job_on_every_gap(w, monkeypatch):
    w.map({"tickets.messages": KEY}, pacing=ma.Pacing(min_gap_s=1, jitter_s=0, per_hour=1000, per_day=5000))
    recipients = [w.card(unit=w.unit if i < 20 else w.unit2) for i in range(40)]
    reserves, opened = [0], collections.Counter()
    real_reserve, real_conn = ma.PacingGate.reserve, type(w.db).connection

    def reserve(self, **kw):
        reserves[0] += 1
        return real_reserve(self, **kw)

    def connection(self, *a, **kw):
        opened[kw.get("label")] += 1
        return real_conn(self, *a, **kw)

    monkeypatch.setattr(ma.PacingGate, "reserve", reserve)
    monkeypatch.setattr(type(w.db), "connection", connection)
    handles = [w.message(c) for c in recipients]
    time.sleep(3.4)
    sent = sum(1 for h in handles if state(h) == (wa.SENT, None))
    counts = (reserves[0], opened["messaging.ledger.reserve"], opened["tenants.wa.message"], sent)
    assert 2 <= sent <= 6, counts
    assert reserves[0] <= 2 * sent + 2, counts  # about one write transaction per send, not one per waiting job per gap
    assert opened["tenants.wa.message"] <= 2 * sent + 2, counts


# ---------------------------------------------------------------- M1: the intake under a large broadcast

def test_a_large_broadcast_does_not_fill_the_intake_and_a_code_still_goes_first(w):
    w.map({"tickets.messages": KEY}, pacing=ma.Pacing(min_gap_s=60, jitter_s=0))
    card, asker = w.card(), w.card(consent="unknown")
    ev = block_worker(w)
    handles, code = [], None
    for i in range(1500):
        handles.append(w.message(card))
        if i == 750:
            code = w.code(asker, code="555666")
    full = sum(1 for h in [*handles, code] if state(h) == (wa.NOT_SENT, "queue_full"))
    code_full = state(code)
    ev.set()
    assert full == 0 and code_full is None, (full, code_full)
    assert code.wait(20) is not None and state(code) == (wa.SENT, None)
    assert "555666" in w.texts()[0]


# ---------------------------------------------------------------- M2: the pair slow-down the module records is honoured

def test_a_pair_slow_down_is_honoured_before_the_next_try(w, monkeypatch):
    with w.db.connection() as conn:
        wa_pacing.store_config(conn, wa_pacing.PacerConfig(mode="conservative"))
    card = w.card()
    real, calls = w.fake.call, []

    def call(domain, service, data, *, return_response, timeout):
        calls.append(1)
        if len(calls) == 1:
            return TransportReply("response", 429, {"error": "pair rate limit"}, True)
        return real(domain, service, data, return_response=return_response, timeout=timeout)

    monkeypatch.setattr(w.fake, "call", call)
    h = w.message(card)
    w.settle()
    assert not h.done() and len(calls) == 1
    wait = heap_due(w, h) - time.monotonic()
    assert wait >= wa_pacing.PAIR_BACKOFF_S[0] - 30, wait  # the pair's backoff (5 minutes), not the 60-second retry
    w.tick()  # due now anyway: the pair is still in its backoff, nothing leaves
    assert len(calls) == 1 and not h.done()


# ---------------------------------------------------------------- M3: no pairing code to a number that opted out

def test_a_pairing_code_is_not_sent_to_a_number_that_opted_out(w):
    opted_out = w.card(consent="no")
    a, b = w.card(consent="unknown"), w.card(consent="no", unit=w.unit2)
    with w.db.connection() as conn:  # the same number on two cards; on one of them it opted out
        conn.execute("UPDATE tenant_cards SET phone = ?, phone_key = ? WHERE id = ?", (a["phone"], a["phone_key"], b["id"]))
    fresh = w.card(consent="unknown")
    h1, h2, h3 = w.code(opted_out), w.code(a), w.code(fresh)
    w.settle()
    assert [state(h) for h in (h1, h2, h3)] == [(wa.NOT_SENT, "no_consent"), (wa.NOT_SENT, "no_consent"), (wa.SENT, None)]
    assert len(w.fake.calls) == 1
    assert [r["recipient_key"] for r in w.ledger() if r["use_key"] == wa.USE_CODES] == [fresh["phone_key"]]


# ---------------------------------------------------------------- low findings

def test_a_cancel_that_lands_during_the_send_reports_false(w, monkeypatch):
    card = w.card()
    real, ready, holder, answers = w.fake.call, threading.Event(), {}, []

    def call(*a, **kw):
        ready.wait(5)
        answers.append(holder["h"].cancel())
        return real(*a, **kw)

    monkeypatch.setattr(w.fake, "call", call)
    holder["h"] = h = w.message(card)
    ready.set()
    w.settle()
    assert answers == [False] and state(h) == (wa.SENT, None)


def test_a_passing_database_error_is_tried_again(w, monkeypatch):
    card = w.card()
    real, n = store.get_card, [0]

    def flaky(conn, card_id, *a, **kw):
        n[0] += 1
        if n[0] == 1:
            raise sqlite3.OperationalError("database is locked")
        return real(conn, card_id, *a, **kw)

    monkeypatch.setattr(store, "get_card", flaky)
    h = w.message(card)
    w.settle()
    assert not h.done()  # it looks again later instead of ending `interrupted`
    w.tick()
    assert state(h) == (wa.SENT, None)


def test_a_share_of_zero_slots_ends_at_once(w):
    w.map({"tickets.messages": KEY}, pacing=ma.Pacing(min_gap_s=0, jitter_s=0, per_hour=1, per_day=1))
    h = w.message(w.card())
    w.settle()
    assert state(h) == (wa.NOT_SENT, "share")  # not 26 hours of waiting on a share that can never open
    assert w.fake.calls == []


def test_replacing_the_worker_does_not_wait_on_the_callers_thread_and_ends_its_jobs(w):
    w.worker  # noqa: B018 - the thread exists before the timing
    ev = block_worker(w)
    h = w.message(w.card())
    t0 = time.perf_counter()
    wa.worker_for(object())  # another database: the old thread is replaced
    spent = time.perf_counter() - t0
    ev.set()
    assert spent < 0.5, spent
    assert h.wait(10) is not None and state(h) == (wa.NOT_SENT, "stopped")
