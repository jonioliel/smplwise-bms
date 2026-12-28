"""TICKET-QUEUE-ALONE-2830: one message of a request that fails unexpectedly never stops the messages after it, is never sent twice, is given up after the
usual number of tries, and is told on the health page without its text and without its recipient. No WhatsApp, no mail and no network: fakes only."""
from __future__ import annotations

import contextlib
import json
import logging
import sqlite3
import traceback

import pytest

from smplwise.services import messaging_accounts as ma
from smplwise.services.background_jobs import JOBS
from smplwise.services.tickets import messaging, outbox as ob, outbox_store as obs, store
from test_tickets_s5b_channel import API, _sent_ticket, env  # noqa: F401 - the fixture of the channel over the real store
from tickets_msg_fakes import PHONE_VENDOR, assign, make_env

SECRET = f"{PHONE_VENDOR} רות הספקית"  # what an error's own words may carry
CODE = "internal_error"


def broken(*_a, **_kw):
    raise RuntimeError(SECRET)


def breaks_for(fn, bad):
    """`fn`, which raises when its first argument is `bad` (an id, or a row with that id)."""
    seen: list = []

    def call(first, *a, **kw):
        if first == bad or getattr(first, "id", None) == bad:
            seen.append(first)
            raise RuntimeError(SECRET)
        return fn(first, *a, **kw)

    call.seen = seen  # type: ignore[attr-defined]
    return call


def two(e, **first):
    """A message that will fail, and one after it for another person."""
    bad = assign(e, contact="bad", link="L1", assignment="A1", ticket="T1", **first)
    e.clock.advance(seconds=1)
    good = assign(e, contact="good", link="L2", assignment="A2", ticket="T2")
    e.directory.add("good", phone="15555550103", name="הבאה בתור")
    return bad, good


# ---------------------------------------------------------------- before the send

def test_the_message_after_the_one_that_fails_leaves_in_the_same_pass():
    e = make_env()
    bad, good = two(e)
    e.directory.recipient = breaks_for(e.directory.recipient, "bad")
    assert e.tick() == 1
    assert e.row(good.id).state == "sent"
    row = e.row(bad.id)
    assert (row.state, row.outcome_code, row.attempts) == ("queued", CODE, 1) and row.not_before > e.clock.now()


def test_it_is_tried_four_times_and_then_ends_and_the_manager_is_told():
    e = make_env()
    bad, _good = two(e)
    e.directory.recipient = breaks_for(e.directory.recipient, "bad")
    e.drain()
    row = e.row(bad.id)
    assert (row.state, row.outcome_code, row.attempts) == ("not_sent", CODE, ob.MAX_ATTEMPTS)
    assert row.updated_at - row.first_attempt_at <= ob.RETRY_SPAN + ob.RETRY_DELAYS[-1]
    assert e.hooks.kinds(bad.id) == ["queued", "outcome", "send_failed", "fallback"] and ("fallback", bad.id, ("nobody", None)) in e.hooks.events
    asked = len(e.directory.recipient.seen)
    for _ in range(20):
        e.tick(minutes=5)
    assert len(e.directory.recipient.seen) == asked, "what ended is not tried again"
    assert len(e.fake.calls) == 1, "only the other message left"


def test_a_passing_fault_only_delays_the_message():
    e = make_env()
    row = assign(e)
    real, left = e.tpl.pick, [2]

    def pick(**kw):
        if left[0]:
            left[0] -= 1
            raise RuntimeError(SECRET)
        return real(**kw)

    e.tpl.pick = pick
    e.drain()
    done = e.row(row.id)
    assert (done.state, done.outcome_code, done.attempts) == ("sent", None, 3) and len(e.fake.calls) == 1


def test_a_fault_after_the_slot_was_taken_gives_the_slot_back():
    e = make_env()
    row = assign(e)
    e.outbox._claim = broken
    e.tick()
    assert e.row(row.id).state == "queued" and not e.ledger.rows and not e.fake.calls


def test_a_message_that_cannot_even_be_written_back_ends_and_does_not_hold_the_others():
    e = make_env()
    bad, good = two(e)
    e.directory.recipient = breaks_for(e.directory.recipient, "bad")
    e.store.save = breaks_for(e.store.save, bad.id)
    e.tick()
    assert (e.row(bad.id).state, e.row(bad.id).outcome_code) == ("not_sent", CODE)
    assert e.row(good.id).state == "sent" and ("send_failed", bad.id, "T1") in e.hooks.events


def test_a_row_that_changed_meanwhile_is_not_a_fault():
    e = make_env()
    row = assign(e)
    e.store.save = lambda new, *, expect_state: False
    e.tick()
    assert e.row(row.id).attempts == 0 and e.row(row.id).outcome_code is None


def test_an_error_of_the_whole_queue_uses_up_no_try():
    e = make_env()
    bad, good = two(e)

    class Held(ob.Outbox):
        def _everybody(self, exc):
            return isinstance(exc, sqlite3.OperationalError)

    held = Held(e.outbox.p)

    def locked(_id):
        raise sqlite3.OperationalError("database is locked")

    e.directory.recipient, real = locked, e.directory.recipient
    with pytest.raises(sqlite3.OperationalError):
        held.tick(e.clock.now())
    assert [e.row(r.id).attempts for r in (bad, good)] == [0, 0]
    e.directory.recipient = real
    held.tick(e.clock.now())
    assert e.row(bad.id).state == "sent"


# ---------------------------------------------------------------- after the send: never twice

@pytest.mark.parametrize("where", ["outcome", "note_sent", "note_result", "save_once", "save_always"])
def test_what_left_is_never_sent_again_whatever_fails_after_it(where):
    e = make_env()
    bad, good = two(e)
    if where == "outcome":
        e.hooks.outcome = breaks_for(e.hooks.outcome, bad.id)
    elif where == "note_sent":
        e.links.note_sent = breaks_for(e.links.note_sent, "L1")
    elif where == "note_result":
        real_note, first = e.outbox.p.accounts.note_result, [True]

        def note_result(key, result):
            if first and first.pop():
                raise RuntimeError(SECRET)
            return real_note(key, result)

        e.accounts.note_result = note_result
    else:
        real, times = e.store.save, [1 if where == "save_once" else 10**6]

        def save(row, *, expect_state):
            if row.id == bad.id and expect_state == "sending" and times[0]:
                times[0] -= 1
                raise RuntimeError(SECRET)
            return real(row, expect_state=expect_state)

        e.store.save = save
    e.drain()
    for _ in range(10):
        e.tick(minutes=5)
    assert [e.row(r.id).state for r in (bad, good)] == ["sent", "sent"]
    assert [c["data"]["target"] for c in e.fake.calls].count(PHONE_VENDOR) == 1 and len(e.fake.calls) == 2


@pytest.mark.parametrize("after", [False, True])
def test_a_fault_around_the_call_to_the_provider(after):
    """Before the call: nothing left, and it is tried again. After it: the answer that came stands."""
    e = make_env()
    row = assign(e)
    first = [True]

    @contextlib.contextmanager
    def outside():
        if first[0] and not after:
            first[0] = False
            raise RuntimeError(SECRET)
        yield
        if first[0] and after:
            first[0] = False
            raise RuntimeError(SECRET)

    e.outbox._outside_lock = outside
    e.drain()
    assert e.row(row.id).state == "sent" and len(e.fake.calls) == 1


def test_an_answer_that_could_not_be_written_is_written_in_the_next_pass():
    e = make_env()
    row = assign(e)
    e.outbox._everybody = lambda exc: isinstance(exc, sqlite3.OperationalError)
    real, busy = e.store.save, [True]

    def save(new, *, expect_state):
        if expect_state == "sending" and busy[0]:
            raise sqlite3.OperationalError("database is locked")
        return real(new, expect_state=expect_state)

    e.store.save = save
    with pytest.raises(sqlite3.OperationalError):
        e.tick()
    assert e.row(row.id).state == "sending"
    busy[0] = False
    e.tick(seconds=2)
    assert e.row(row.id).state == "sent" and len(e.fake.calls) == 1


def test_the_mail_that_replaces_a_message_leaves_although_the_manager_could_not_be_told():
    e = make_env()
    e.directory.add("bad", email="vendor@example.test", phone=None)
    bad, _good = two(e)
    e.hooks.send_failed = broken
    e.drain()
    assert e.row(bad.id).state == "not_sent" and len(e.email.sent) == 1


def test_when_the_mail_cannot_be_decided_the_manager_gets_it():
    e = make_env()
    bad, _good = two(e)
    e.directory.recipient = breaks_for(e.directory.recipient, "bad")
    e.drain()
    assert not e.email.sent and ("fallback", bad.id, ("nobody", None)) in e.hooks.events


@pytest.mark.parametrize("became", ["deleted", "unknown"])
def test_a_message_that_was_deleted_or_ended_during_the_call_is_told_to_nobody(became):
    """The lock is free during the call: a person may delete the request then."""
    e = make_env()
    e.directory.add("bad", email="vendor@example.test")
    bad, good = two(e)
    e.fake.queue("refused")
    real = e.whatsapp.send

    def send(msg):
        if msg.outbox_id == bad.id:
            if became == "deleted":
                del e.store.rows[bad.id]
            else:
                e.store.rows[bad.id] = ob.replace(e.store.rows[bad.id], state="unknown")
        return real(msg)

    e.whatsapp.send = send
    e.drain()
    assert e.row(good.id).state == "sent" and len(e.fake.calls) == 2
    assert not e.email.sent and e.hooks.kinds(bad.id) == ["queued"] and not e.outbox.unrecorded
    assert (e.store.get(bad.id) is None) if became == "deleted" else (e.row(bad.id).state == "unknown")


def test_a_full_disk_before_the_call_uses_up_no_try():
    e = make_env()
    row = assign(e)
    e.outbox._everybody = lambda exc: isinstance(exc, sqlite3.OperationalError)
    real = e.outbox._outside_lock

    @contextlib.contextmanager
    def full():
        e.store.rows[row.id] = row  # what the database does: the claim is taken back
        raise sqlite3.OperationalError("database or disk is full")
        yield

    e.outbox._outside_lock = full
    with pytest.raises(sqlite3.OperationalError):
        e.tick()
    assert e.row(row.id).attempts == 0
    e.outbox._outside_lock = real
    e.drain()
    assert (e.row(row.id).state, e.row(row.id).attempts, len(e.fake.calls)) == ("sent", 1, 1)


def test_a_message_the_store_refuses_altogether_is_counted_and_not_tried_all_the_time():
    e = make_env()
    bad, good = two(e)
    e.directory.recipient = breaks_for(e.directory.recipient, "bad")
    e.store.save = breaks_for(e.store.save, bad.id)
    e.store.end = broken
    for _ in range(20):
        e.tick(seconds=30)
    assert e.row(good.id).state == "sent" and bad.id in e.outbox.unrecorded
    assert len(e.directory.recipient.seen) == 1 and "outcome" not in e.hooks.kinds(bad.id)


# ---------------------------------------------------------------- the other loops over the queue

def test_a_fault_while_asking_if_it_is_still_relevant_does_not_let_the_message_go():
    e = make_env()
    row = assign(e)
    e.ctx.on = False
    e.tick()
    e.ctx.on = True
    asked: list = []

    def relevant(_row):
        asked.append(1)
        if len(asked) == 1:
            raise RuntimeError(SECRET)
        return False

    e.hooks.relevant = relevant
    e.tick()
    assert (e.row(row.id).state, e.row(row.id).held_reason, e.row(row.id).attempts) == ("held", "module_off", 1)
    e.tick(seconds=30)
    assert len(asked) == 1, "it waits its two minutes"
    e.tick(minutes=2)
    assert e.row(row.id).state == "cancelled" and not e.fake.calls


def test_a_cancelled_message_whose_telling_fails_stays_cancelled():
    e = make_env()
    bad, good = two(e)
    e.links.revoked.add("L1")
    e.hooks.cancelled = broken
    e.tick()
    assert (e.row(bad.id).state, e.row(good.id).state) == ("cancelled", "sent")


def test_with_the_module_off_one_fault_does_not_leave_the_others_waiting():
    e = make_env()
    bad, good = two(e)
    e.ctx.on = False
    e.store.save = breaks_for(e.store.save, bad.id)
    assert e.tick() == 0
    assert (e.row(good.id).state, e.row(good.id).held_reason) == ("held", "module_off")
    assert e.row(bad.id).state == "queued", "nothing of it is given up while the module is off"


def test_after_a_restart_one_fault_does_not_leave_the_others_in_flight():
    e = make_env()
    rows = two(e)
    for r in rows:
        e.store.rows[r.id] = ob.replace(r, state="sending", account_key=None)
    e.hooks.outcome = breaks_for(e.hooks.outcome, rows[0].id)
    e.outbox.recover_after_restart(e.clock.now())
    assert [e.row(r.id).state for r in rows] == ["unknown", "unknown"]


def test_when_it_is_never_known_to_be_relevant_no_mail_leaves_either():
    e = make_env()
    e.directory.add("c1", email="vendor@example.test")
    row = assign(e)
    e.ctx.on = False
    e.tick()
    e.ctx.on = True
    e.hooks.relevant = broken
    e.drain()
    assert (e.row(row.id).state, e.row(row.id).outcome_code) == ("not_sent", CODE)
    assert not e.fake.calls and not e.email.sent and len(e.store.rows) == 1
    assert ("send_failed", row.id, "T1") in e.hooks.events and ("fallback", row.id, ("nobody", None)) in e.hooks.events


def test_a_message_that_is_still_relevant_goes_by_mail_after_a_fault():
    e = make_env()
    e.directory.add("c1", email="vendor@example.test")
    row = assign(e)
    e.outbox.p.gate.check = broken  # asked for WhatsApp only
    e.drain()
    assert e.row(row.id).outcome_code == CODE and len(e.email.sent) == 1 and not e.fake.calls


def test_a_message_the_store_took_in_the_end_is_no_longer_counted():
    e = make_env()
    row = assign(e)
    e.directory.recipient, real = broken, e.directory.recipient
    save, end = e.store.save, e.store.end
    e.store.save, e.store.end = broken, broken
    e.tick()
    assert row.id in e.outbox.unrecorded
    e.store.save, e.store.end, e.directory.recipient = save, end, real
    e.tick(minutes=21)
    assert e.row(row.id).state == "sent" and not e.outbox.unrecorded


def test_a_row_the_store_refused_at_the_start_is_tried_again_without_another_restart():
    e = make_env()
    row = assign(e)
    e.store.rows[row.id] = ob.replace(row, state="sending", account_key=None)
    save, end = e.store.save, e.store.end
    e.store.save, e.store.end = broken, broken
    e.outbox.recover_after_restart(e.clock.now())
    assert e.row(row.id).state == "sending" and row.id in e.outbox.unrecorded
    e.store.save, e.store.end = save, end
    e.tick(minutes=1)
    assert e.row(row.id).state == "sending", "it waits its twenty minutes"
    e.tick(minutes=20)
    assert e.row(row.id).state == "unknown" and not e.fake.calls and not e.outbox.unrecorded


def test_a_missing_channel_is_known_not_to_have_sent():
    e = make_env()
    row = assign(e)
    e.outbox.p.channels = {"email": e.email}
    e.outbox._message = lambda row_, recipient, account, now: (ob.OutboundMessage(outbox_id=row_.id, channel="whatsapp", purpose=row_.purpose, recipient=recipient, text="x", account=account), None)
    e.tick()
    assert (e.row(row.id).state, e.row(row.id).outcome_code) == ("queued", CODE) and not e.ledger.rows


# ---------------------------------------------------------------- the log

def test_the_log_says_which_message_and_what_kind_of_error_never_its_words(caplog):
    caplog.set_level(logging.DEBUG)
    e = make_env()
    bad, _good = two(e)
    e.directory.recipient = breaks_for(e.directory.recipient, "bad")
    e.drain()
    assert bad.id in caplog.text and "RuntimeError" in caplog.text
    for word in (PHONE_VENDOR, "רות הספקית", "מזגן לא מקרר"):
        assert word not in caplog.text


# ---------------------------------------------------------------- over the real store, and the health page

def check(e, name="tickets_outbox"):
    r = e.c.get(f"{API}/health/report")
    assert r.status_code == 200, r.text
    return next((c for c in r.json()["checks"] if c["id"] == name), None)


def test_what_a_failed_message_had_written_is_taken_back(env, monkeypatch):  # noqa: F811
    t, _ = _sent_ticket(env)
    real = store.insert_event

    def half(conn, ticket_id, kind, **kw):
        out = real(conn, ticket_id, kind, **kw)
        if kind == "link_sent":
            raise RuntimeError(SECRET)
        return out

    monkeypatch.setattr(store, "insert_event", half)
    assert env.tick() == 1
    monkeypatch.setattr(store, "insert_event", real)
    assert env.rows(t["id"])[0].state == "sent" and env.s4.link_row(t["id"])["sent_via"] == "whatsapp"
    assert not [e for e in env.events(t["id"]) if e["kind"] == "link_sent"], "no half of a line"
    with env.s4.db.connection(mode="read") as conn:
        audits = [json.loads(r[0]) for r in conn.execute("SELECT details_json FROM audit_log WHERE action = 'ticket.message.send'")]
    assert [a["outcome"] for a in audits] == ["sent"], "the log of actions has the message although its line in the request failed"
    c = check(env)
    assert c and c["status"] == "warn" and c["meta"]["unrecorded"] == 1
    env.tick(minutes=5)
    assert len(env.fake.calls) == 1


def test_the_health_page_says_it_without_the_text_and_without_the_recipient(env, monkeypatch):  # noqa: F811
    assert check(env) is None
    t, _ = _sent_ticket(env)
    monkeypatch.setattr(messaging.DbTemplates, "pick", broken)
    env.tick()
    c = check(env)
    assert (c["status"], c["meta"]["delayed"], c["meta"]["lost"]) == ("warn", 1, 0)
    for minutes in (3, 9, 21):
        env.tick(minutes=minutes)
    assert (env.rows(t["id"])[0].state, env.rows(t["id"])[0].outcome_code) == ("not_sent", CODE)
    c = check(env)
    assert (c["meta"]["delayed"], c["meta"]["lost"]) == (0, 1)
    said = json.dumps(c, ensure_ascii=False)
    for word in (PHONE_VENDOR, "רות", "מזגן", str(t["number"]), "RuntimeError"):
        assert word not in said
    assert env.fake.calls == [] and "מתוך הפנייה" in c["detail"]
    with env.s4.db.connection() as conn:
        conn.execute("UPDATE ticket_outbox SET purpose = 'code' WHERE ticket_id = ?", (t["id"],))
    c = check(env)
    assert c["meta"]["lost"] == 1 and "מתוך הפנייה" not in c["detail"], "a code is asked for again: no promise that cannot be kept"


def test_the_health_page_is_quiet_after_the_message_was_sent_again(env):  # noqa: F811
    t, _ = _sent_ticket(env)
    with env.s4.db.connection() as conn:
        conn.execute("UPDATE ticket_outbox SET state = 'not_sent', outcome_code = ?, updated_at = ? WHERE ticket_id = ?", (CODE, obs.iso(env.clock()), t["id"]))
    assert check(env)["meta"]["lost"] == 1
    old = env.rows(t["id"])[0]
    with env.s4.db.connection() as conn, obs.bound(conn):
        obs.SqliteOutboxStore(env.s4.db).insert(ob.replace(old, id="again", state="sent", outcome_code=None, resend_of=old.id, reply_nonce=None, idempotency_key=None))
    assert check(env) is None


def test_a_week_later_it_is_no_longer_told(env):  # noqa: F811
    t, _ = _sent_ticket(env)
    with env.s4.db.connection() as conn:
        conn.execute("UPDATE ticket_outbox SET state = 'not_sent', outcome_code = ?, updated_at = ? WHERE ticket_id = ?", (CODE, obs.iso(env.clock()), t["id"]))
    env.clock.advance(days=8)
    with env.s4.db.connection(mode="read") as conn:
        assert obs.fault_counts(conn, env.clock()) == {"lost": 0, "again": 0, "delayed": 0}


def test_a_message_that_waits_for_the_hours_of_sending_is_not_said_to_be_delayed(env):  # noqa: F811
    t, _ = _sent_ticket(env)
    with env.s4.db.connection() as conn:
        conn.execute("UPDATE ticket_outbox SET state = 'held', held_reason = 'send_hours', outcome_code = ? WHERE ticket_id = ?", (CODE, t["id"]))
    assert check(env) is None


def test_managers_who_could_not_be_told_are_counted_and_the_log_has_no_words(env, monkeypatch, caplog):  # noqa: F811
    _sent_ticket(env)
    env.fake.queue("refused")
    monkeypatch.setattr(messaging.notify_bridge, "send_failed", broken)
    env.tick()
    assert check(env)["meta"]["unrecorded"] == 1
    assert "tickets notify send_failed failed (RuntimeError)" in caplog.text and PHONE_VENDOR not in caplog.text


def test_a_queue_that_does_not_run_at_all_is_told_until_it_runs(env, monkeypatch):  # noqa: F811
    _sent_ticket(env)
    with monkeypatch.context() as fault:
        fault.setattr(env.rt.outbox.p.context, "module_on", broken)
        for _ in range(3):
            for _ in range(5):  # the worker comes back every two seconds: that is one failure of the job, not five
                with pytest.raises(RuntimeError):
                    env.tick()
            env.rt._failed_at -= 61  # a minute went by
        assert JOBS.get("ticket messages").failures == 3
        assert "לא יוצאות הודעות של פניות" in check(env, "background_jobs")["detail"]
    env.tick()
    assert JOBS.get("ticket messages").failures == 0 and check(env, "background_jobs") is None


def test_a_damaged_row_is_read_and_does_not_stop_the_queue(env):  # noqa: F811
    t1, _ = _sent_ticket(env)
    t2, _ = _sent_ticket(env)
    with env.s4.db.connection() as conn:
        conn.execute("UPDATE ticket_outbox SET attempts = 'x', params_json = '[', not_before = 'x' WHERE ticket_id = ?", (t1["id"],))
    env.tick()
    env.tick(minutes=2)
    env.tick(minutes=2)
    assert env.rows(t2["id"])[0].state == "sent"


def test_a_message_that_left_is_written_although_the_next_one_took_the_whole_pass_down(env, monkeypatch):  # noqa: F811
    t1, _ = _sent_ticket(env)
    t2, _ = _sent_ticket(env)
    real, armed = messaging.DbDirectory.recipient, [True]

    def recipient(self, contact_id):
        if env.fake.calls and armed[0]:
            armed[0] = False
            raise sqlite3.OperationalError("disk I/O error")
        return real(self, contact_id)

    monkeypatch.setattr(messaging.DbDirectory, "recipient", recipient)
    with pytest.raises(sqlite3.OperationalError):
        env.tick()
    states = sorted(env.rows(t["id"])[0].state for t in (t1, t2))
    assert states == ["queued", "sending"] and len(env.fake.calls) == 1
    env.tick(seconds=2)
    first = next(r for r in env.rows() if r.first_attempt_at)
    assert first.state == "sent" and first.provider_message_id
    for _ in range(5):
        env.tick(minutes=2)
    assert [r.state for r in env.rows()] == ["sent", "sent"] and len(env.fake.calls) == 2


def test_a_request_deleted_during_the_call_leaves_nothing_behind(env):  # noqa: F811
    t, _ = _sent_ticket(env)
    row = env.rows(t["id"])[0]
    env.fake.queue("refused")
    real = env.fake.call

    def call(*a, **kw):
        with env.s4.db.connection() as conn:
            conn.execute("DELETE FROM ticket_outbox WHERE id = ?", (row.id,))
        return real(*a, **kw)

    env.fake.call = call
    env.tick()
    assert env.rows() == [] and env.mails == []
    with env.s4.db.connection(mode="read") as conn:
        assert not conn.execute("SELECT 1 FROM audit_log WHERE action = 'ticket.message.send'").fetchone()


def test_when_the_database_ends_the_transaction_the_first_error_is_not_quoted(env):  # noqa: F811
    with env.s4.db.connection() as conn, obs.bound(conn):
        with pytest.raises(messaging.QueueStopped) as stopped, env.rt.outbox._part():
            conn.execute("ROLLBACK")
            raise RuntimeError(SECRET)
    assert PHONE_VENDOR not in "".join(traceback.format_exception(stopped.value))


def test_the_ledger_has_no_slot_for_a_message_that_did_not_leave(env, monkeypatch):  # noqa: F811
    _sent_ticket(env)
    monkeypatch.setattr(messaging.DbOutbox, "_claim", broken)
    env.tick()
    with env.s4.db.connection(mode="read") as conn:
        assert not ma.SqliteSendLedger(conn).times(since=env.clock.t.replace(year=2020))
