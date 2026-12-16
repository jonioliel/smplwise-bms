"""SHIFT-AUTO-2670: the shift summary sends itself (docs/changes/SHIFT-AUTO-2670.md).

Negative first: off by default and nothing is planned; the routes need `system.configure`; turning it on without recipients or outgoing
mail is refused by name; a person who may not read the summary is never chosen, and one who lost the right later gets nothing. Then "one
message per shift": a second pass, a restart on either side of the hand-over, a clock that went back, both DST nights, a send time moved
on the same day, a shift closed late, a morning the server slept through. Then "nobody worked": nothing goes out unless the manager asked,
and what a phone or a browser records by itself is not work. Then who sees what: each person's own rights, language and channel; the test
send. Fakes only: the mail function and the WhatsApp hand-over are replaced, so nothing can leave the machine."""
from __future__ import annotations

import datetime as dt
import json
import logging
from types import SimpleNamespace

import pytest
from conftest import as_user, bind, seed_tree
from fastapi.testclient import TestClient

from smplwise.audit import audit
from smplwise.db import Database, set_setting
from smplwise.main import create_app
from smplwise.services import insights_delivery as dl
from smplwise.services import notify_email as ne
from smplwise.services import notify_whatsapp as nw
from smplwise.services import shift_delivery as sd
from smplwise.services.notify_visibility import principal_of
from smplwise.services.timeutil import epoch_or_none

API = "/api/v1"
UTC = dt.timezone.utc
SECRET = "s3cret-pass-0"
NUMBER = "972500000001"


def ts(y: int, mo: int, d: int, h: int = 0, mi: int = 0, s: int = 0) -> float:
    return dt.datetime(y, mo, d, h, mi, s, tzinfo=UTC).timestamp()


def iso(t: float) -> str:
    return dt.datetime.fromtimestamp(t, UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


NOW = ts(2026, 10, 12, 12, 0)  # Monday 15:00 in Asia/Jerusalem (summer time)


@pytest.fixture()
def w(settings, monkeypatch):
    from smplwise.routers import shift_handover as router

    clock = {"now": NOW}
    monkeypatch.setattr(router, "now_ts", lambda: clock["now"])
    sd.reset()
    ne.reset_state()
    nw.reset_state()
    c = TestClient(create_app(settings))
    c.get(f"{API}/me")  # joni bootstraps as system_admin
    for user, role in (("olga", "operator"), ("ben", "operator"), ("vic", "viewer")):
        bind(c, settings, user, role, "installation", "*")
    db = Database(settings.db_path)
    with db.connection() as conn:
        set_setting(conn, "reports.shift.enabled", "true")
        for u in ("joni", "olga", "ben", "vic"):
            conn.execute("UPDATE users SET email = ? WHERE username = ?", (f"{u}@example.com", u))
        conn.execute("DELETE FROM audit_log")  # what the fixture itself did is nobody's shift
    return {"c": c, "db": db, "settings": settings, "clock": clock}


@pytest.fixture()
def box(monkeypatch):
    """The two transports as fakes: `mail` = (to, Rendered), `wa` = (digits, text). Nothing is sent anywhere."""
    out = SimpleNamespace(mail=[], wa=[])
    cfg = ne.MailConfig("smtp.example.com", 587, "starttls", "arx-user", "arx@example.com", (), "https://arx.example.com", SECRET)
    monkeypatch.setattr(ne, "load_config", lambda conn, data_dir=None: cfg)
    monkeypatch.setattr(ne, "smtp_send", lambda c, to, r, deadline=None: out.mail.append((to, r)))

    def wa(db, row, digits, text, now, *, use_key, begin, kind="message"):
        begin(db, row, now.timestamp())
        out.wa.append((digits, text))
        return "sent", None

    monkeypatch.setattr(dl, "_send_whatsapp", wa)
    return out


def h(user: str | None) -> dict[str, str]:
    return as_user(user) if user else {}


def uid(w, name: str) -> str:
    with w["db"].connection(mode="read") as conn:
        return conn.execute("SELECT id FROM users WHERE username = ?", (name,)).fetchone()["id"]


def put(w, body: dict, user: str | None = None):
    return w["c"].put(f"{API}/shift-handovers/delivery", json=body, headers=h(user))


def view(w) -> dict:
    r = w["c"].get(f"{API}/shift-handovers/delivery")
    assert r.status_code == 200, r.text
    return r.json()


def enable(w, at: float | None = None, **cfg) -> dict:
    """Turn the delivery on (as joni) at the instant `at`, one e-mail recipient (olga) unless the test says otherwise."""
    w["clock"]["now"] = NOW if at is None else at
    doc = {"when": "handover", "email_users": [uid(w, "olga")], **cfg}
    r = put(w, {"config": doc, "enabled": True})
    assert r.status_code == 200, r.text
    return r.json()


def handover(w, at: float, lo: float, user: str = "ben", hid: str | None = None) -> str:
    """One written handover, as services/shift_handover.create stores it."""
    hid = hid or f"h{int(at)}"
    with w["db"].connection() as conn:
        conn.execute("INSERT INTO shift_handovers (id, created_at, window_from, window_to, author_user_id, author_name) VALUES (?, ?, ?, ?, ?, ?)",
                     (hid, iso(at), iso(lo), iso(at), uid(w, user), user))
    return hid


def shifts(w) -> list[dict]:
    with w["db"].connection(mode="read") as conn:
        return [dict(r) for r in conn.execute("SELECT * FROM shift_deliveries ORDER BY created_at, rowid").fetchall()]


def sends(w) -> list[dict]:
    with w["db"].connection(mode="read") as conn:
        return [dict(r) for r in conn.execute("SELECT * FROM shift_delivery_sends ORDER BY created_at, channel, user_id").fetchall()]


def act(w, user: str, action: str, at: float, decision: str = "allowed") -> None:
    """One audit row of `user` at the instant `at` (the proof that somebody worked)."""
    with w["db"].connection() as conn:
        rid = audit(conn, actor=principal_of(conn, uid(w, user)), action=action, decision=decision, resource_type="event", resource_id="e1")
        conn.execute("UPDATE audit_log SET at = ? WHERE id = ?", (iso(at), rid))


def audit_rows(w, action: str) -> list[dict]:
    with w["db"].connection(mode="read") as conn:
        return [dict(r) for r in conn.execute("SELECT decision, reason, details_json, actor_username FROM audit_log WHERE action = ? ORDER BY id", (action,)).fetchall()]


# ---------------------------------------------------------------- negative first: off, refused, never chosen

def test_it_is_off_by_default_and_a_written_handover_sends_nothing(w, box):
    v = view(w)
    assert v["config"] == {"enabled": False, "when": "handover", "at": "07:00", "unattended": False, "email_users": [], "whatsapp_users": []}
    assert v["next_send"] is None and v["last"] is None and v["last_test"] is None
    handover(w, NOW - 60, NOW - 8 * 3600)
    assert sd.process(w["db"], NOW)["planned"] == 0
    assert sd.janitor(w["db"], NOW) is None
    assert box.mail == [] and box.wa == [] and shifts(w) == []


def test_the_routes_need_system_configure(w, box):
    for user in ("olga", "vic"):
        assert w["c"].get(f"{API}/shift-handovers/delivery", headers=h(user)).status_code == 403
        assert put(w, {"enabled": True}, user).status_code == 403
        assert w["c"].post(f"{API}/shift-handovers/delivery/test", json={"channel": "email"}, headers=h(user)).status_code == 403
    assert box.mail == []


def test_turning_it_on_names_what_is_missing(w):
    r = put(w, {"enabled": True})
    assert r.status_code == 422 and r.json()["code"] == "setup_incomplete" and r.json()["details"]["fields"] == ["no_recipients"]
    r = put(w, {"config": {"email_users": [uid(w, "olga")]}, "enabled": True})  # no outgoing mail is set up in this fixture
    assert r.status_code == 422 and r.json()["details"]["fields"] == ["email_not_configured"]
    with w["db"].connection() as conn:
        set_setting(conn, "reports.shift.enabled", "false")
    r = put(w, {"config": {"whatsapp_users": [uid(w, "olga")]}, "enabled": True})
    assert r.status_code == 422 and r.json()["details"]["fields"] == ["shift_off"]
    assert view(w)["config"]["enabled"] is False


@pytest.mark.parametrize("bad, field", [({"when": "noon"}, "when"), ({"at": "7:00"}, "at"), ({"at": "24:00"}, "at"), ({"at": "07:60"}, "at"), ({"unattended": "yes"}, "unattended"),
                                        ({"email_users": ["nobody"]}, "email_users"), ({"whatsapp_users": "olga"}, "whatsapp_users"), ({"email_users": ["x"] * 31}, "email_users")])
def test_a_bad_value_names_its_field(w, bad, field):
    r = put(w, {"config": bad})
    assert r.status_code == 422 and r.json()["code"] == "validation" and r.json()["details"]["fields"] == [field], r.text
    assert put(w, {"config": {"colour": "red"}}).status_code == 422 and put(w, {"nope": 1}).status_code == 422


def test_a_person_without_the_right_is_not_offered_and_cannot_be_chosen(w, box):
    vic = uid(w, "vic")
    v = view(w)
    assert "vic" not in json.dumps(v["recipients"]) and v["ineligible"] >= 1
    assert {r["name"] for r in v["recipients"]} >= {"olga", "ben"}
    assert put(w, {"config": {"email_users": [vic]}}).status_code == 422
    assert put(w, {"config": {"whatsapp_users": [vic]}}).status_code == 422


def test_a_person_who_lost_the_right_after_being_chosen_gets_nothing(w, box):
    """The right is checked at the send, not only when the list is saved."""
    enable(w, email_users=[uid(w, "olga"), uid(w, "ben")])
    handover(w, NOW + 600, NOW - 8 * 3600, user="joni")
    with w["db"].connection() as conn:
        conn.execute("DELETE FROM bindings WHERE subject_id = ?", (uid(w, "ben"),))
    out = sd.process(w["db"], NOW + 660)
    assert [m[0] for m in box.mail] == ["olga@example.com"] and out["sent"] == 1 and out["skipped"] == 1
    assert {(r["user_id"], r["status"], r["reason"]) for r in sends(w)} == {(uid(w, "olga"), "sent", None), (uid(w, "ben"), "skipped", "not_permitted")}
    assert [r for r in view(w)["recipients"] if r["name"] == "ben"][0]["reach"] == "no_permission"  # still listed, so he can be taken off


def test_a_row_waiting_when_the_delivery_or_the_person_is_taken_off_is_dropped(w, box):
    enable(w, email_users=[uid(w, "olga"), uid(w, "ben")])
    handover(w, NOW + 600, NOW - 3600, user="joni")
    with w["db"].connection() as conn:
        assert sd.plan(conn, NOW + 660) == 1
    put(w, {"config": {"email_users": [uid(w, "olga")]}})
    sd.process(w["db"], NOW + 700)
    assert {(r["user_id"], r["status"], r["reason"]) for r in sends(w)} == {(uid(w, "olga"), "sent", None), (uid(w, "ben"), "skipped", "not_chosen")}
    handover(w, NOW + 8000, NOW + 600, user="joni")
    with w["db"].connection() as conn:
        assert sd.plan(conn, NOW + 8060) == 1
    put(w, {"enabled": False})
    sd.process(w["db"], NOW + 8100)
    assert sends(w)[-1]["reason"] == "delivery_off" and len(box.mail) == 1


# ---------------------------------------------------------------- one message per shift

def test_a_written_handover_sends_the_shift_once_to_every_chosen_person(w, box):
    enable(w, email_users=[uid(w, "olga"), uid(w, "joni")])
    handover(w, NOW + 600, NOW - 8 * 3600)
    out = sd.process(w["db"], NOW + 660)
    assert out["planned"] == 1 and out["sent"] == 2 and sorted(m[0] for m in box.mail) == ["joni@example.com", "olga@example.com"]
    sd.reset()  # a restart: nothing of the process is left, the ledger is
    db = Database(w["settings"].db_path)
    for k in range(1, 5):
        assert sd.process(db, NOW + 660 + k * 3600)["sent"] == 0
    assert len(box.mail) == 2
    s = shifts(w)
    assert len(s) == 1 and s[0]["kind"] == "handover" and s[0]["outcome"] == "planned" and (s[0]["window_from"], s[0]["window_to"]) == (iso(NOW - 8 * 3600), iso(NOW + 600))


def test_a_shift_handed_over_before_the_delivery_was_turned_on_is_never_sent(w, box):
    handover(w, NOW - 60, NOW - 8 * 3600)
    enable(w)
    assert sd.process(w["db"], NOW + 60)["planned"] == 0 and box.mail == []
    put(w, {"enabled": False})
    handover(w, NOW + 600, NOW - 60)
    enable(w, at=NOW + 1200)
    assert sd.process(w["db"], NOW + 1260)["planned"] == 0 and box.mail == []


def test_a_restart_before_the_hand_over_retries_and_one_after_it_never_resends(w, box, monkeypatch):
    enable(w)
    handover(w, NOW + 600, NOW - 3600)
    real = sd.message_of
    monkeypatch.setattr(sd, "message_of", lambda *a, **k: (_ for _ in ()).throw(KeyboardInterrupt()))
    with pytest.raises(KeyboardInterrupt):
        sd.process(w["db"], NOW + 660)
    monkeypatch.setattr(sd, "message_of", real)
    assert sd.process(w["db"], NOW + 720)["sent"] == 0  # the claim may still be alive
    assert sd.process(w["db"], NOW + 660 + dl.CLAIM_STALE_S + 60)["sent"] == 1 and len(box.mail) == 1

    handover(w, NOW + 9000, NOW + 600)

    def gone(c, to, r, deadline=None):
        box.mail.append((to, r))
        raise KeyboardInterrupt  # the process dies after the server took the message, before the result is written

    monkeypatch.setattr(ne, "smtp_send", gone)
    with pytest.raises(KeyboardInterrupt):
        sd.process(w["db"], NOW + 9060)
    monkeypatch.setattr(ne, "smtp_send", lambda c, to, r, deadline=None: box.mail.append((to, r)))
    for k in range(1, 6):
        sd.process(w["db"], NOW + 9060 + k * 1800)
    assert len(box.mail) == 2 and sends(w)[-1]["reason"] == "unknown_outcome"


def test_a_mail_failure_is_retried_and_one_that_may_have_left_is_not(w, box, monkeypatch):
    enable(w)
    handover(w, NOW + 600, NOW - 3600)
    calls = []

    def down(c, to, r, deadline=None):
        calls.append(to)
        raise ne.MailError("connect", transient=True)

    monkeypatch.setattr(ne, "smtp_send", down)
    t = NOW + 660
    for _ in range(40):
        sd.process(w["db"], t)
        t += 300
    assert len(calls) == dl.MAX_ATTEMPTS and sends(w)[0]["status"] == "failed" and sends(w)[0]["reason"] == "connect"
    handover(w, NOW + 20_000, NOW + 600)

    def maybe(c, to, r, deadline=None):
        calls.append(to)
        raise ne.MailError("timeout", transient=True, may_have_left=True)

    monkeypatch.setattr(ne, "smtp_send", maybe)
    for k in range(6):
        sd.process(w["db"], NOW + 20_060 + k * 1800)
    assert len(calls) == dl.MAX_ATTEMPTS + 1 and sends(w)[-1]["reason"] == "unknown_outcome"


def morning(w, at: str, on: float, **extra) -> None:
    w["clock"]["now"] = on
    r = put(w, {"config": {"when": "morning", "at": at, "unattended": True, "email_users": [uid(w, "olga")], **extra}, "enabled": True})
    assert r.status_code == 200, r.text


def test_the_morning_summary_goes_out_once_a_day_at_the_local_hour(w, box):
    morning(w, "07:00", NOW)
    assert view(w)["next_send"] == "2026-10-13T04:00:00Z"
    assert sd.process(w["db"], NOW + 60)["planned"] == 0  # today's 07:00 was before the delivery was turned on
    assert sd.process(w["db"], ts(2026, 10, 13, 3, 59))["planned"] == 0
    assert sd.process(w["db"], ts(2026, 10, 13, 4, 0, 30))["sent"] == 1
    for m in (1, 30, 300, 900):
        assert sd.process(w["db"], ts(2026, 10, 13, 4, 1) + m * 60)["sent"] == 0
    assert sd.process(w["db"], ts(2026, 10, 14, 4, 0, 30))["sent"] == 1
    assert [(s["window_from"], s["window_to"]) for s in shifts(w)] == [("2026-10-12T04:00:00Z", "2026-10-13T04:00:00Z"), ("2026-10-13T04:00:00Z", "2026-10-14T04:00:00Z")]


@pytest.mark.parametrize("at, first, second, hours", [
    ("02:30", ts(2026, 3, 26, 0, 30), ts(2026, 3, 27, 0, 30), 24),   # 27.3: 02:30 does not exist, it is 03:30 summer time
    ("01:30", ts(2026, 10, 23, 22, 30), ts(2026, 10, 24, 22, 30), 24),  # 25.10: 01:30 happens twice, the first one counts
    ("07:00", ts(2026, 3, 26, 5, 0), ts(2026, 3, 27, 4, 0), 23),     # the spring day is an hour short
    ("07:00", ts(2026, 10, 24, 4, 0), ts(2026, 10, 25, 5, 0), 25),   # the autumn day is an hour long
])
def test_both_clock_change_nights_send_one_message_each(w, box, at, first, second, hours):
    morning(w, at, first - 7200)
    t = first - 7200
    while t < second + 6 * 3600:
        sd.process(w["db"], t)
        t += 600
    got = shifts(w)
    assert len(got) == 2 and len(box.mail) == 2
    assert [s["window_to"] for s in got] == [iso(first), iso(second)]
    assert (epoch_or_none(got[1]["window_to"]) or 0) - (epoch_or_none(got[1]["window_from"]) or 0) == hours * 3600


def test_a_clock_set_back_or_an_hour_moved_on_the_same_day_never_sends_again(w, box):
    morning(w, "07:00", NOW)
    day = ts(2026, 10, 13, 4, 1)
    assert sd.process(w["db"], day)["sent"] == 1
    for t in (day - 3600, day - 60, day, day + 60):  # the machine's clock went back an hour and reached 07:00 again
        assert sd.process(w["db"], t)["sent"] == 0
    w["clock"]["now"] = day + 600
    assert put(w, {"config": {"at": "09:00"}}).status_code == 200
    assert sd.process(w["db"], ts(2026, 10, 13, 6, 1))["sent"] == 0, "one message a day, also when the hour moves"
    assert sd.process(w["db"], ts(2026, 10, 14, 6, 1))["sent"] == 1
    assert shifts(w)[-1]["window_from"] == "2026-10-13T04:00:00Z", "the two hours between the old hour and the new one are in the next message"


def test_a_clock_that_once_ran_ahead_does_not_stop_the_sending(w, box):
    """A machine that started with a wrong clock left rows of next year behind: the shifts of today are still sent."""
    handover(w, NOW - 3600, NOW - 13 * 3600)
    enable(w, unattended=True)
    end = NOW - 3600 + 12 * 3600
    with w["db"].connection() as conn:
        conn.execute("INSERT INTO shift_deliveries VALUES ('x', 'e:2027-10-12T12:00:00Z', 'unattended', '2027-10-12T00:00:00Z', '2027-10-12T12:00:00Z', 'planned', ?)", (iso(NOW),))
    assert sd.process(w["db"], end + sd.GRACE_S + 60)["sent"] == 1
    assert shifts(w)[-1]["window_from"] == iso(NOW - 3600)


def test_moving_the_hour_back_does_not_send_for_an_hour_that_already_passed(w, box):
    morning(w, "20:00", NOW)  # 15:00 local
    w["clock"]["now"] = NOW + 600
    assert put(w, {"config": {"at": "14:00"}}).status_code == 200
    assert sd.process(w["db"], NOW + 660)["planned"] == 0 and box.mail == []


def test_a_server_that_was_down_sends_late_the_same_day_and_never_a_stale_one(w, box):
    morning(w, "07:00", NOW)
    assert sd.process(w["db"], ts(2026, 10, 13, 12, 0))["sent"] == 1, "eight hours late: still today's summary"
    assert sd.process(w["db"], ts(2026, 10, 15, 2, 0))["sent"] == 0  # 22 hours after the 14th's hour
    assert [s["outcome"] for s in shifts(w)] == ["planned", "missed"]
    assert sd.process(w["db"], ts(2026, 10, 15, 4, 1))["sent"] == 1
    assert shifts(w)[-1]["window_from"] == "2026-10-13T04:00:00Z", "what the missed message should have said is in the next one"


def test_a_handover_the_server_could_not_send_for_half_a_day_is_recorded_not_sent(w, box):
    enable(w)
    handover(w, NOW + 600, NOW - 3600)
    assert sd.process(w["db"], NOW + 600 + sd.LATE_S + 60)["sent"] == 0
    assert shifts(w)[0]["outcome"] == "missed" and box.mail == []
    assert view(w)["last"]["outcome"] == "missed"


# ---------------------------------------------------------------- nobody worked

def test_a_morning_after_a_day_nobody_worked_sends_nothing(w, box):
    morning(w, "07:00", NOW, unattended=False)
    with w["db"].connection() as conn:
        conn.execute("DELETE FROM audit_log")
    assert sd.process(w["db"], ts(2026, 10, 13, 4, 1))["planned"] == 0
    assert box.mail == [] and shifts(w)[0]["outcome"] == "nobody" and view(w)["last"]["outcome"] == "nobody"


@pytest.mark.parametrize("user, action, decision, worked", [
    ("olga", "event.ack", "allowed", True),
    ("olga", "video.live.start", "allowed", True),          # a guard who only watches the cameras works
    ("olga", "shift.handover.read", "allowed", True),
    ("olga", "presence.report", "allowed", False),          # the phone did it, nobody sat at the desk
    ("olga", "auth.app_refresh.issue", "allowed", False),
    ("olga", "push.subscription.create", "allowed", False),
    ("olga", "schedule.executed", "allowed", False),        # a schedule somebody once wrote
    ("olga", "event.ack", "denied", False),
    ("vic", "video.live.start", "allowed", False),          # not one of the people who work shifts (a wall display, a tenant)
])
def test_what_counts_as_work(w, box, user, action, decision, worked):
    morning(w, "07:00", NOW, unattended=False)
    with w["db"].connection() as conn:
        conn.execute("DELETE FROM audit_log")
    act(w, user, action, ts(2026, 10, 12, 20, 0), decision)
    sd.process(w["db"], ts(2026, 10, 13, 4, 1))
    assert len(box.mail) == (1 if worked else 0)


def test_the_manager_may_ask_for_the_shifts_nobody_worked_too(w, box):
    morning(w, "07:00", NOW, unattended=True)
    with w["db"].connection() as conn:
        conn.execute("DELETE FROM audit_log")
    assert sd.process(w["db"], ts(2026, 10, 13, 4, 1))["sent"] == 1


def test_a_shift_nobody_closed_sends_nothing_unless_asked(w, box):
    enable(w)
    for k in range(60):
        sd.process(w["db"], NOW + k * 3600)
    assert box.mail == [] and shifts(w) == []


def test_asked_for_every_shift_one_nobody_closed_goes_out_an_hour_after_its_usual_end(w, box):
    handover(w, NOW - 3600, NOW - 13 * 3600)          # the shift began at 14:00 local; 12 hours is the usual length
    enable(w, unattended=True)
    end = NOW - 3600 + 12 * 3600
    assert view(w)["next_send"] == iso(end + sd.GRACE_S)
    assert sd.process(w["db"], end + sd.GRACE_S - 60)["planned"] == 0
    assert sd.process(w["db"], end + sd.GRACE_S + 60)["sent"] == 1
    s = shifts(w)[-1]
    assert (s["kind"], s["window_from"], s["window_to"]) == ("unattended", iso(NOW - 3600), iso(end))
    assert sd.process(w["db"], end + 12 * 3600 + sd.GRACE_S + 60)["sent"] == 1  # the next one, half a day later
    assert shifts(w)[-1]["window_from"] == iso(end) and len(box.mail) == 2


def test_a_shift_closed_late_is_not_sent_a_second_time_and_nothing_is_lost(w, box):
    start = NOW - 3600
    handover(w, start, NOW - 13 * 3600)
    enable(w, unattended=True)
    end = start + 12 * 3600
    assert sd.process(w["db"], end + sd.GRACE_S + 60)["sent"] == 1
    late = end + 2 * 3600
    handover(w, late, start)                           # the operator remembered to close it two hours after the end
    assert sd.process(w["db"], late + 60)["sent"] == 0
    assert shifts(w)[-1]["outcome"] == "already_sent" and len(box.mail) == 1
    nxt = late + 11 * 3600
    handover(w, nxt, late)
    assert sd.process(w["db"], nxt + 60)["sent"] == 1
    assert (shifts(w)[-1]["window_from"], shifts(w)[-1]["window_to"]) == (iso(end), iso(nxt)), "the two hours after the message are in the next one"


def test_a_handover_that_closes_a_whole_further_shift_sends_the_part_not_sent_yet(w, box):
    start = NOW - 3600
    handover(w, start, NOW - 13 * 3600)
    enable(w, unattended=True)
    end = start + 12 * 3600
    sd.process(w["db"], end + sd.GRACE_S + 60)
    at = end + 9 * 3600
    handover(w, at, start)
    assert sd.process(w["db"], at + 60)["sent"] == 1
    assert (shifts(w)[-1]["window_from"], shifts(w)[-1]["window_to"]) == (iso(end), iso(at))


def test_a_long_silence_never_floods_the_people(w, box):
    handover(w, NOW - 3600, NOW - 13 * 3600)
    enable(w, unattended=True)
    assert sd.process(w["db"], NOW + 30 * 86400)["sent"] <= 1
    assert len(shifts(w)) <= 2 and len(box.mail) <= 1


# ---------------------------------------------------------------- who sees what, how

def test_each_person_gets_their_own_rights_and_language(w, box):
    ids = seed_tree(w["c"])
    bind(w["c"], w["settings"], "flo", "operator", "floor", ids["floor2"])
    with w["db"].connection() as conn:
        conn.execute("UPDATE users SET email = 'flo@example.com' WHERE username = 'flo'")
        conn.execute("INSERT INTO user_prefs(user_id, key, value_json, updated_at) VALUES (?, 'ui.lang', '\"en\"', ?)", (uid(w, "flo"), iso(NOW)))
        set_setting(conn, "incident.enabled", "true")
        conn.execute("INSERT INTO incidents (id, status, source, title, floor_id, opened_at, opened_by, last_trigger_at) VALUES ('i1', 'open', 'manual', 'סוד', ?, ?, 'joni', ?)",
                     (ids["floor3"], iso(NOW), iso(NOW)))
    enable(w, email_users=[uid(w, "olga"), uid(w, "flo")])
    handover(w, NOW + 600, NOW - 8 * 3600)
    sd.process(w["db"], NOW + 660)
    by = {to: r for to, r in box.mail}
    assert "סיכום משמרת" in by["olga@example.com"].subject and 'dir="rtl"' in by["olga@example.com"].html
    assert "Shift summary" in by["flo@example.com"].subject and 'dir="rtl"' not in by["flo@example.com"].html
    assert "נפתח אירוע חי אחד." in by["olga@example.com"].text and "נפתח אירוע חי אחד." in by["olga@example.com"].html
    assert "סוד" not in by["olga@example.com"].text + by["olga@example.com"].html, "counts only, never a title"
    assert "One live incident" not in by["flo@example.com"].text, "an incident on a floor she may not see is not counted"
    assert "https://arx.example.com/#/live/shift" in by["olga@example.com"].html


def test_whatsapp_waits_for_the_send_hours_and_then_speaks_of_the_end_of_the_shift(w, box, monkeypatch):
    monkeypatch.setattr(nw, "raw_number", lambda conn, u: SimpleNamespace(digits=NUMBER))
    monkeypatch.setattr(nw, "resolve_number", lambda conn, u: SimpleNamespace(digits=NUMBER, consent="granted"))
    enable(w, email_users=[], whatsapp_users=[uid(w, "olga")])
    night = ts(2026, 10, 12, 20, 0)  # 23:00 local
    handover(w, night, NOW)
    assert sd.process(w["db"], night + 60)["held"] == 1 and box.wa == []
    assert sends(w)[0]["reason"] == "send_hours"
    assert sd.process(w["db"], ts(2026, 10, 13, 4, 5))["sent"] == 1
    digits, text = box.wa[0]
    assert digits == NUMBER and text.startswith("סיכום משמרת") and "כרגע" not in text and "@" not in text and len(text) <= 1200


def test_a_person_without_a_number_or_consent_is_recorded_not_sent(w, box, monkeypatch):
    monkeypatch.setattr(nw, "raw_number", lambda conn, u: None)
    monkeypatch.setattr(nw, "resolve_number", lambda conn, u: None)
    enable(w, email_users=[], whatsapp_users=[uid(w, "olga")])
    handover(w, NOW + 600, NOW - 3600)
    sd.process(w["db"], NOW + 660)
    assert (sends(w)[0]["status"], sends(w)[0]["reason"]) == ("skipped", "no_address") and box.wa == []


def test_the_last_result_is_on_the_card_by_name_never_by_address(w, box):
    enable(w, email_users=[uid(w, "olga"), uid(w, "ben")])
    with w["db"].connection() as conn:
        conn.execute("UPDATE users SET email = NULL WHERE username = 'ben'")
    handover(w, NOW + 600, NOW - 8 * 3600, user="joni")
    sd.process(w["db"], NOW + 660)
    last = view(w)["last"]
    assert last["kind"] == "handover" and last["outcome"] == "planned" and last["counts"] == {"sent": 1, "waiting": 0, "failed": 0, "skipped": 1}
    assert (last["from"], last["to"]) == (iso(NOW - 8 * 3600), iso(NOW + 600))
    assert {(r["recipient"], r["channel"], r["status"], r["reason"]) for r in last["rows"]} == {("olga", "email", "sent", None), ("ben", "email", "skipped", "no_address")}
    assert "@example.com" not in json.dumps(last)


# ---------------------------------------------------------------- the test send

def test_the_test_goes_to_the_caller_only_and_never_into_the_ledger(w, box, monkeypatch):
    handover(w, NOW - 600, NOW - 8 * 3600)
    r = w["c"].post(f"{API}/shift-handovers/delivery/test", json={"channel": "email"})
    assert r.status_code == 200 and r.json()["status"] == "sent" and r.json()["to"] == "j***@example.com"
    assert [m[0] for m in box.mail] == ["joni@example.com"] and "[בדיקה]" in box.mail[0][1].subject
    assert shifts(w) == [] and sends(w) == []
    t = view(w)["last_test"]
    assert t["status"] == "sent" and t["by"] == "joni" and t["channel"] == "email"
    monkeypatch.setattr(nw, "resolve_number", lambda conn, u: SimpleNamespace(digits=NUMBER, consent="granted"))
    r = w["c"].post(f"{API}/shift-handovers/delivery/test", json={"channel": "whatsapp"})
    assert r.status_code == 200 and box.wa[0][0] == NUMBER and NUMBER not in r.text
    rows = audit_rows(w, "shift.delivery.test")
    assert len(rows) == 2 and "@" not in json.dumps([dict(x) for x in rows]) and NUMBER not in json.dumps([dict(x) for x in rows])


def test_the_test_refuses_with_a_reason_and_is_rate_limited(w, box, monkeypatch):
    with w["db"].connection() as conn:
        conn.execute("UPDATE users SET email = NULL WHERE username = 'joni'")
    post = lambda ch: w["c"].post(f"{API}/shift-handovers/delivery/test", json={"channel": ch})  # noqa: E731
    r = post("email")
    assert r.status_code == 422 and r.json()["code"] == "no_address"
    r = post("whatsapp")
    assert r.status_code == 422 and r.json()["code"] == "no_address"
    assert post("pigeon").status_code == 422
    monkeypatch.setattr(ne, "load_config", lambda conn, data_dir=None: None)
    r = post("email")
    assert r.status_code == 409 and r.json()["code"] == "email_not_configured"
    post("email")
    r = post("email")
    assert r.status_code == 429 and int(r.headers["Retry-After"]) >= 1
    with w["db"].connection() as conn:
        set_setting(conn, "reports.shift.enabled", "false")
    ne.reset_state()
    r = post("email")
    assert r.status_code == 409 and r.json()["code"] == "shift_off"
    assert box.mail == [] and box.wa == []


# ---------------------------------------------------------------- privacy, registry

def test_no_address_number_or_password_is_stored_logged_or_audited(w, box, caplog, monkeypatch):
    caplog.set_level(logging.DEBUG)
    monkeypatch.setattr(nw, "resolve_number", lambda conn, u: SimpleNamespace(digits=NUMBER, consent="granted"))
    monkeypatch.setattr(nw, "raw_number", lambda conn, u: SimpleNamespace(digits=NUMBER))
    enable(w, whatsapp_users=[uid(w, "olga")])
    handover(w, NOW + 600, NOW - 3600)
    sd.process(w["db"], NOW + 660)
    assert len(box.mail) == 1 and len(box.wa) == 1
    with w["db"].connection(mode="read") as conn:
        stored = json.dumps([list(r) for t in ("shift_deliveries", "shift_delivery_sends") for r in conn.execute(f"SELECT * FROM {t}").fetchall()])
        stored += json.dumps([list(r) for r in conn.execute("SELECT action, details_json, resource_id FROM audit_log WHERE action LIKE 'shift.delivery%'").fetchall()])
        stored += json.dumps([r[0] for r in conn.execute("SELECT value FROM settings WHERE key LIKE 'shift.delivery%'").fetchall()])
    for secret in ("@example.com", NUMBER, SECRET):
        assert secret not in stored and secret not in caplog.text


def test_turning_it_on_and_off_is_audited_with_counts_only(w, box):
    enable(w)
    put(w, {"enabled": False})
    rows = [json.loads(r["details_json"]) for r in audit_rows(w, "shift.delivery.update")]
    assert [r["enabled"] for r in rows] == [True, False] and rows[0]["email_users"] == 1 and "olga" not in json.dumps(rows)


def test_the_pass_is_in_the_janitor_and_the_whatsapp_use_is_shown_only_while_wanted(w, box):
    from smplwise.services import messaging_runtime as mr
    from smplwise.services.janitors import STEPS

    assert any(s.target == "services.shift_delivery:janitor" for s in STEPS)
    with w["db"].connection(mode="read") as conn:
        use = [u for p in mr._USE_PROVIDERS for u in p(conn) if u.key == sd.USE_KEY]
        assert len(use) == 1 and use[0].active() is False
    enable(w, email_users=[], whatsapp_users=[uid(w, "olga")])
    with w["db"].connection(mode="read") as conn:
        assert [u for p in mr._USE_PROVIDERS for u in p(conn) if u.key == sd.USE_KEY][0].active() is True


def test_old_rows_leave_with_the_handover_history(w, box):
    enable(w)
    handover(w, NOW + 600, NOW - 3600)
    sd.process(w["db"], NOW + 660)
    sd.janitor(w["db"], NOW + 366 * 86400 + 700)
    assert [s for s in shifts(w) if s["window_to"] == iso(NOW + 600)] == []
    with w["db"].connection(mode="read") as conn:
        assert conn.execute("SELECT COUNT(*) FROM shift_delivery_sends WHERE shift_id NOT IN (SELECT id FROM shift_deliveries)").fetchone()[0] == 0
