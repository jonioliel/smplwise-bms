"""WA-DANGER-LIMIT-2820: critical alerts have an hourly allowance of their own per recipient on WhatsApp, and what is beyond it joins one message.
FAKES ONLY (tests/fake_ha_whatsapp.py): no Home Assistant, no phone, no network."""
from __future__ import annotations

import datetime as dt

import pytest
from test_notify_whatsapp import KEY, _state, w  # noqa: F401 - the fixtures

from smplwise.services import messaging_accounts as ma
from smplwise.services import messaging_runtime as mr
from smplwise.services import notify_whatsapp as wa


def pass_time(w, seconds: int) -> None:  # noqa: F811
    """The sends so far move this far into the past."""
    with w.db.connection() as conn:
        conn.execute("UPDATE messaging_send_ledger SET at = strftime('%Y-%m-%dT%H:%M:%fZ', at, ?)", (f"-{seconds} seconds",))


def pacing(w, **values) -> None:  # noqa: F811
    with w.db.connection() as conn:
        mr.store_doc(conn, ma.MappingDoc(2, (ma.Account(KEY, "discovered", label="משרד", pacing=ma.Pacing(**values)),), {wa.USE_KEY: KEY}))


def alert(w, severity: str = "critical", after: int = 150, **more) -> str:  # noqa: F811
    nid = w.emit(severity=severity, **more)
    w.outbox()
    pass_time(w, after)
    return nid


def states(w, *nids: str) -> list[tuple[str, str | None]]:  # noqa: F811
    return [(r["status"], r["reason"]) for nid in nids for r in w.rows(nid)]


def texts(w) -> list[str]:  # noqa: F811
    return w.fake.sent_texts()


SENT = ("sent", None)
WAITS = ("retry", "rate_limited")


def test_the_fifth_danger_within_ten_minutes_is_sent(w):  # noqa: F811
    w.ready()
    dangers = [alert(w) for _ in range(5)]
    assert states(w, *dangers) == [SENT] * 5 and len(w.fake.calls) == 5


@pytest.mark.parametrize("per_user_hour", [4, 30])  # the limit of the notifications, and the limit of the number
def test_dangers_do_not_use_up_the_allowance_of_ordinary_messages_and_the_other_way_round(w, per_user_hour):  # noqa: F811
    w.ready(per_user_hour=per_user_hour)
    assert states(w, *[alert(w) for _ in range(4)]) == [SENT] * 4
    assert states(w, *[alert(w, "alert") for _ in range(5)]) == [SENT] * 4 + [("skipped", "rate_limited")], "four ordinary ones an hour, as before"
    assert states(w, alert(w)) == [SENT]


def test_two_dangers_at_once_still_keep_the_gap_of_the_number(w):  # noqa: F811
    w.ready()
    first, second = alert(w, after=0), alert(w, after=0)
    assert states(w, first, second) == [SENT, WAITS]
    pass_time(w, 10)
    w.tick()
    assert states(w, second) == [SENT] and len(w.fake.calls) == 2


def test_beyond_the_allowance_the_dangers_join_one_message_when_a_place_frees(w):  # noqa: F811
    w.ready()
    pacing(w, per_recipient_danger_hour=4)  # the least the setting takes
    sent = [alert(w) for _ in range(4)]
    late = [alert(w, place=f"קומה {n}") for n in (3, 4, 5)]
    assert states(w, *sent, *late) == [SENT] * 4 + [WAITS] * 3
    w.tick()
    assert states(w, *late) == [WAITS] * 3 and len(w.fake.calls) == 4, "the hour has not passed"
    pass_time(w, 3600)
    w.tick()
    assert states(w, *late) == [SENT] * 3 and len(w.fake.calls) == 5
    assert all(f"קומה {n}" in texts(w)[-1] for n in (3, 4, 5)) and "3 התראות" in texts(w)[-1]
    assert w.worker.pending() == 0 and not w.worker.together


def test_the_hourly_limit_of_the_number_stays_and_a_danger_waits_for_it_however_long(w, monkeypatch):  # noqa: F811
    w.ready()
    pacing(w, per_hour=2)  # the share of critical alerts: 80 % = 1
    monkeypatch.setattr(wa, "MAX_HOLD_URGENT_S", 0.0)
    first, second, third = alert(w), alert(w), alert(w)
    assert [s for s, _why in states(w, first, second, third)] == ["sent", "retry", "retry"] and len(w.fake.calls) == 1
    pass_time(w, 3600)
    w.tick()
    assert states(w, second, third) == [SENT] * 2 and len(w.fake.calls) == 2


def test_what_ended_while_it_waited_is_left_out(w):  # noqa: F811
    w.ready()
    pacing(w, per_recipient_danger_hour=4)
    for _ in range(4):
        alert(w)
    late = [alert(w, place=f"קומה {n}") for n in (3, 4, 5)]
    assert states(w, *late) == [WAITS] * 3
    with w.db.connection() as conn:
        conn.execute("UPDATE notifications SET state = 'resolved' WHERE id = ?", (late[0],))  # the one that holds the others
    pass_time(w, 3600)
    w.tick()
    assert states(w, *late) == [("skipped", "no_reach"), SENT, SENT] and len(w.fake.calls) == 5
    assert "קומה 3" not in texts(w)[-1] and "2 התראות" in texts(w)[-1]


def test_one_that_is_left_alone_goes_out_as_itself(w):  # noqa: F811
    w.ready()
    pacing(w, per_recipient_danger_hour=4)
    for _ in range(4):
        alert(w)
    late = alert(w, place="קומה 3")
    assert states(w, late) == [WAITS]
    pass_time(w, 3600)
    w.tick()
    assert states(w, late) == [SENT] and "קומה 3" in texts(w)[-1] and "התראות" not in texts(w)[-1]


def test_each_person_has_an_allowance_of_his_own():
    gate, p = ma.PacingGate(ma.MemorySendLedger()), ma.Pacing(min_gap_s=5, jitter_s=0, per_recipient_danger_hour=4)

    def take(minute: int, who: str, use: str = wa.DANGER_KEY) -> str | None:
        at = dt.datetime(2026, 12, 26, 1, minute, tzinfo=dt.timezone.utc)
        return gate.reserve(account_key="a", pacing=p, use_key=use, recipient_key=who, kind="message", now=at)[0].reason

    assert [take(m, "one") for m in range(5)] == [None] * 4 + ["recipient_danger"]
    assert take(6, "two") is None
    assert [take(m, "one", wa.USE_KEY) for m in range(7, 12)] == [None] * 4 + ["recipient"]


def test_a_joined_message_that_did_not_leave_is_tried_again_whole(w):  # noqa: F811
    w.ready()
    pacing(w, per_recipient_danger_hour=4)
    for _ in range(4):
        alert(w)
    late = [alert(w) for _ in range(2)]
    assert states(w, *late) == [WAITS] * 2
    pass_time(w, 3600)
    w.fake.queue("connect")
    w.tick()
    assert [s for s, _why in states(w, *late)] == ["retry", "retry"]
    pass_time(w, 60)
    w.tick()
    assert states(w, *late) == [SENT] * 2


def test_one_that_joins_an_alert_with_no_retries_left_has_its_own(w):  # noqa: F811
    w.ready()
    pacing(w, per_recipient_danger_hour=4)
    for _ in range(3):
        alert(w)
    w.fake.queue(*["connect"] * 3)
    old = w.emit(severity="critical")
    w.outbox()
    w.tick()
    w.tick()
    assert [r["attempt"] for r in w.rows(old)] == [3]
    alert(w)  # takes the last place of the hour
    w.tick()
    new = alert(w)
    assert states(w, old, new) == [WAITS] * 2
    pass_time(w, 3600)
    w.fake.queue("connect")
    w.tick()
    assert [(r["status"], r["attempt"]) for r in w.rows(old) + w.rows(new)] == [("failed", 4), ("retry", 1)]
    w.tick()
    assert states(w, new) == [SENT] and w.worker.pending() == 0


@pytest.mark.parametrize("limit", [{"per_hour": 1, "per_day": 100}, {"per_hour": 1, "per_day": 1}])
def test_the_share_of_a_critical_alert_is_never_nothing(w, limit):  # noqa: F811
    w.ready()
    pacing(w, **limit)  # 80 % of 1 is 0
    first, second = alert(w), alert(w)
    assert states(w, first)[0] == SENT and states(w, second)[0][0] == "retry"
    assert states(w, alert(w, "alert"))[0][0] == "skipped", "an ordinary one still leaves the number to the others"
    pass_time(w, 86400)
    w.tick()
    assert states(w, second) == [SENT]


def end(w, nid: str) -> None:  # noqa: F811
    """The condition of the alert is over; whom it reached is told."""
    with w.db.connection() as conn:
        conn.execute("UPDATE notifications SET state = 'resolved', resolved_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now') WHERE id = ?", (nid,))
    w.dispatch(nid, "resolved")


def ended(w, *nids: str) -> list[tuple[str, str | None]]:  # noqa: F811
    return [(r["status"], r["reason"]) for nid in nids for r in w.rows(nid) if r["mode"] == "resolved"]


def test_many_that_ended_together_are_all_told(w):  # noqa: F811
    w.ready()
    dangers = [alert(w, title=f"נזילה {n}") for n in range(12)]
    assert states(w, *dangers) == [SENT] * 12
    for nid in dangers:
        end(w, nid)
        pass_time(w, 10)
    assert ended(w, *dangers) == [SENT] * 4 + [WAITS] * 8, "the ordinary allowance of four an hour"
    again = alert(w)
    assert states(w, again) == [SENT], "a new danger does not wait behind them"
    before = len(texts(w))
    pass_time(w, 3600)
    w.tick()
    assert ended(w, *dangers) == [SENT] * 12 and len(texts(w)) == before + 1
    assert "8 התראות הסתיימו" in texts(w)[-1] and "קריטי" not in texts(w)[-1]


def test_one_that_is_open_again_is_not_told_as_ended(w):  # noqa: F811
    w.ready()
    dangers = [alert(w) for _ in range(5)]
    for nid in dangers:
        end(w, nid)
        pass_time(w, 10)
    assert ended(w, dangers[-1]) == [WAITS]
    with w.db.connection() as conn:
        conn.execute("UPDATE notifications SET state = 'open', resolved_at = NULL WHERE id = ?", (dangers[-1],))
    before = len(texts(w))
    pass_time(w, 3600)
    w.tick()
    assert ended(w, dangers[-1]) == [("skipped", "no_reach")] and len(texts(w)) == before


def test_an_alert_that_waits_more_than_two_hours_is_shown_in_the_settings(w):  # noqa: F811
    w.ready()
    pacing(w, per_recipient_danger_hour=4)
    dangers = [alert(w) for _ in range(6)]
    assert states(w, *dangers[4:]) == [WAITS] * 2

    def shown() -> list[dict]:
        r = w.c.get("/api/v1/messaging/whatsapp")
        assert r.status_code == 200, r.text
        return r.json()["waiting_alerts"]

    assert shown() == [], "not yet two hours"
    with w.db.connection() as conn:
        conn.execute("UPDATE notification_deliveries SET created_at = '2026-01-01T03:12:00Z' WHERE notification_id = ?", (dangers[4],))
    row = w.rows(dangers[4])[0]
    assert shown() == [{"number": row["target_ref"], "alerts": 2, "since": "2026-01-01T03:12:00Z"}] and row["target_ref"].startswith("····")
    pass_time(w, 3600)
    w.tick()
    assert states(w, *dangers) == [SENT] * 6 and shown() == []


def test_an_alert_that_waited_twice_is_said_once():
    first, again, other = (wa.Job(str(n), nid, "u", "9", text, severity="critical", line=text) for n, nid, text in ((1, "a", "new"), (2, "a", "reminder"), (3, "b", "other")))
    first.joined = [again]
    assert first.message() == "reminder"
    first.joined = [again, other]
    assert "2 התראות" in first.message() and "new" not in first.message()


def test_many_are_counted_when_they_do_not_all_fit():
    jobs = [wa.Job(str(n), str(n), "u", "9", "x", severity="critical", line="12:00 · " + "א" * 70) for n in range(40)]
    said = wa.together_text(jobs, "he")
    assert len(said) <= wa.TEXT_MAX and "40 התראות" in said and "ועוד " in said and said.endswith(wa.TEXTS["he"]["footer"])


@pytest.mark.parametrize("lang", ["he", "ar", "ru", "en"])
def test_the_joined_message_in_every_language(lang):
    jobs = [wa.Job(str(n), str(n), "u", "9", "x", severity="critical", line=f"12:0{n} · fire") for n in (1, 2)]
    said = wa.together_text(jobs, lang)
    assert "2" in said and "12:01 · fire" in said and "12:02 · fire" in said


def test_the_allowance_is_a_setting_of_the_number():
    assert ma.Pacing().per_recipient_danger_hour == 20 and ma.PACING_RANGES["per_recipient_danger_hour"] == (4, 60)
