"""MONTHLY-REPORT-EMAIL-2650, the Fable review fixes (docs/changes/MONTHLY-REPORT-EMAIL-2650.md section 10).

1. A message the server may have taken - the whole message, closing dot included, was written and then the wait for the final answer timed
   out or the connection reset - is `failed / unknown_outcome` and never resent automatically (the reviewer's probe, now a regression test);
   only a failure where nothing can have left is retried. The DATA step's timeout grows with the message (10 s + 1 s per 100 KB, at most
   120 s). Proven against the in-process fake SMTP server (tests/fake_smtp.py), never a real one.
2. An upgrade widens nothing: a delivery stored by 2.63 reads `attach_pdf` False and keeps exactly its sections until the section choice is
   saved; a stale screen saving without the new sections does not drop them.
3. The availability section is measured only over what the notification history still holds (`measured_from`), and left out when the camera
   alerts are off or the history covers under half of the month.
4. The Hebrew fallback PDF keeps the sign of a change in logical order ("+3.6%"), read back from the rendered file.
6. People who may not read the report are only counted; the test picker's key is an HMAC, not a hash of the address.
7. A month whose send time fell while the server was down goes out late in the first 7 days of the next month, then it is recorded `missed`.
8. The cost split never adds up to more than the approved amount. 9. The subject is one line. 10. Every ledger reason has words.
11. The test send needs the report permission; a person whose own address is also a notification address gets his own view, once; an
    unknown kind or source in the layout prints a generic label."""
from __future__ import annotations

import datetime as dt
import json
import re
import smtplib
from pathlib import Path
from types import SimpleNamespace

import pytest
from conftest import as_user, bind
from fake_smtp import FakeSMTP
from insight215_fixtures import API, NOW, switch
import test_monthly_report_email_2650 as base
from test_insight215_slice3 import _fake_enabled_at, put, ts
from test_monthly_report_email_2650 import FAKE_PDF, NOTIFY, SEND, _camera, _model, _offline, enable, ledger, post, set_email

from smplwise.db import get_setting, set_setting
from smplwise.services.timeutil import iso_utc
from smplwise.services import building_report as br
from smplwise.services import building_report_extra as extra
from smplwise.services import insights_common as ic
from smplwise.services import insights_delivery as dl
from smplwise.services import notify_email as ne

w, box, db = base.w, base.box, base.db  # the fixtures of the feature's tests, reused
# the sections new in 2.64.0, in report order: this row's four and RECORDING-PROOF-2640's recording (2.64.0 train merge)
NEW = [s for s in ic.SECTIONS if s not in ic.LEGACY_SECTIONS]
FRONTEND = Path(__file__).resolve().parents[3] / "frontend" / "src"


@pytest.fixture(autouse=True)
def _fresh_test_bucket():
    ne.reset_state()  # the "send a test now" bucket (3 a minute per user) starts empty in every test
    yield
    ne.reset_state()


# ---------------------------------------------------------------- 1. the SMTP session says how far it got

@pytest.fixture()
def smtp(tmp_path, monkeypatch):
    monkeypatch.setattr(ne, "ALLOW_LOOPBACK_HOST", True)  # the fake server listens on 127.0.0.1
    monkeypatch.setattr(ne, "TIMEOUT_S", 1.0)
    with FakeSMTP(tmp_path, "none") as s:
        yield s


def _cfg(s: FakeSMTP) -> ne.MailConfig:
    return ne.MailConfig("127.0.0.1", s.port, "none", "", "arx@example.com", ("boss@example.com",))


def _mail(extra_chars: int = 0) -> ne.Rendered:
    return ne.Rendered("Arx · monthly report", "The report of the month. " + "x" * extra_chars, "<p>The report of the month.</p>")


def _fails(s: FakeSMTP, mail: ne.Rendered | None = None) -> ne.MailError:
    with pytest.raises(ne.MailError) as e:
        ne.smtp_send(_cfg(s), "boss@example.com", mail or _mail())
    return e.value


def test_no_answer_after_the_whole_message_was_written_means_it_may_have_left(smtp):
    smtp.after_dot = "hang"  # the server has the message; its "250 queued" never comes (a scan, a slow disk)
    e = _fails(smtp)
    assert e.kind == "timeout" and e.may_have_left is True
    assert len(smtp.messages) == 1
    smtp.after_dot = "drop"  # the connection resets after the closing dot
    e = _fails(smtp)
    assert e.may_have_left is True and len(smtp.messages) == 2


def test_an_answer_to_the_closing_dot_is_definite_and_a_failure_before_it_never_may_have_left(smtp):
    smtp.after_dot = "451 4.3.0 try again later"
    e = _fails(smtp)
    assert e.transient is True and e.may_have_left is False
    smtp.after_dot = "554 5.6.0 rejected"
    e = _fails(smtp)
    assert e.transient is False and e.may_have_left is False
    smtp.after_dot = None
    smtp.rcpt_reply = "450 4.2.0 mailbox busy"
    e = _fails(smtp)
    assert e.kind == "refused" and e.transient is True and e.may_have_left is False
    smtp.rcpt_reply = None
    smtp.data_reply = "451 4.3.0 not now"  # the answer to the DATA command itself: nothing was sent
    e = _fails(smtp)
    assert e.may_have_left is False


def test_an_upload_that_breaks_before_the_closing_dot_cannot_have_left():
    class Client:  # what smtplib.SMTP.data does: the DATA command, then the message in one send, then the final answer
        sock = None

        def __init__(self, broken: bool) -> None:
            self.broken, self.sent = broken, []

        def data(self, msg: bytes):
            self.send("data\r\n")
            if self.broken:
                self.send(msg[: len(msg) // 2])  # the first half went, then the connection broke
                raise smtplib.SMTPServerDisconnected("Server not connected")
            self.send(msg + b"\r\n.\r\n")
            raise smtplib.SMTPServerDisconnected("Connection unexpectedly closed: timed out")

        def send(self, s):
            self.sent.append(s)

    for broken, left in ((True, False), (False, True)):
        c = Client(broken)
        progress = ne._Progress(c, None)
        with pytest.raises(smtplib.SMTPServerDisconnected):
            c.data(b"Subject: x\r\n\r\nbody")
        assert progress.handed is left, broken


def test_the_data_step_waits_longer_for_a_bigger_message(smtp, monkeypatch):
    monkeypatch.setattr(ne, "TIMEOUT_S", 0.5)
    monkeypatch.setattr(ne, "DATA_BYTES_PER_S", 1024)  # one more second per KB, so a few KB wait seconds
    smtp.after_dot_delay = 1.5  # the server scans the message before it answers
    ne.smtp_send(_cfg(smtp), "boss@example.com", _mail(3000))
    assert len(smtp.messages) == 1
    monkeypatch.setattr(ne, "DATA_BYTES_PER_S", 10**9)  # the plain step timeout: 0.5 s is too short for the scan
    e = _fails(smtp, _mail(3000))
    assert e.kind == "timeout" and e.may_have_left is True


def test_the_data_timeout_is_10_s_plus_1_s_per_100_kb_capped_at_120_s(monkeypatch):
    monkeypatch.setattr(ne, "TIMEOUT_S", 10.0)
    assert ne.data_timeout(0) == 10.0
    assert ne.data_timeout(100 * 1024) == 11.0
    assert ne.data_timeout(5 * 1024 * 1024) == pytest.approx(10.0 + 51.2)
    assert ne.data_timeout(11 * 1024 * 1024) == 120.0  # an 8 MB PDF as base64


# ---------------------------------------------------------------- 1. the delivery never resends what may have arrived (the probe)

def test_a_report_the_server_may_have_taken_is_never_resent_automatically(w, box, monkeypatch):
    enable(w)
    handed: list[str] = []

    def taken_but_no_answer(c, to, r, deadline=None):
        handed.append(to)  # the server has the whole message; only its answer was lost
        raise ne.MailError("timeout", True, may_have_left=True)

    monkeypatch.setattr(ne, "smtp_send", taken_but_no_answer)
    t = SEND
    for _ in range(dl.MAX_ATTEMPTS + 1):
        dl.process(w["db"], t)
        t += 2 * 3600  # past every retry step
    assert sorted(handed) == sorted(NOTIFY), handed  # handed over once per address, never again
    assert {(r["status"], r["reason"], r["attempts"]) for r in ledger(w)} == {("failed", "unknown_outcome", 1)}
    view = w["c"].get(f"{API}/reports/building/delivery").json()
    assert view["last"]["unknown"] == 2 and not any(r["retryable"] for r in view["log"])
    assert post(w, "retry", {"month": "2026-09"}).json()["queued"] == 0  # "send again" leaves them alone
    assert post(w, "retry", {"month": "2026-09", "include_unknown": True}).json()["queued"] == 2  # only the manager's explicit choice


def test_a_failure_where_nothing_left_is_retried_and_a_test_that_may_have_arrived_says_so(w, box, monkeypatch):
    enable(w)
    monkeypatch.setattr(ne, "smtp_send", lambda c, to, r, deadline=None: (_ for _ in ()).throw(ne.MailError("timeout", True)))
    dl.process(w["db"], SEND)
    assert {(r["status"], r["reason"], r["attempts"]) for r in ledger(w)} == {("retry", "timeout", 1)}
    set_email(w["db"], "dev-joni", "manager@example.com")
    monkeypatch.setattr(ne, "smtp_send", lambda c, to, r, deadline=None: (_ for _ in ()).throw(ne.MailError("connect", True, may_have_left=True)))
    got = post(w, "test", {"to": "me"}).json()
    assert got["status"] == "failed" and got["reason"] == "unknown_outcome"


# ---------------------------------------------------------------- 2. an upgrade widens nothing

def _as_263(w, sections: list[str] | None = None) -> None:
    """The documents as 2.63 stored them: the delivery without the 2.64.0 keys, the report sections (None = never saved), no known mark."""
    with w["db"].connection() as conn:
        doc = json.loads(get_setting(conn, dl.CONFIG_KEY, "{}"))
        set_setting(conn, dl.CONFIG_KEY, json.dumps({k: v for k, v in doc.items() if k not in ("attach_pdf", "email_users", "sections_known")}))
        if sections is None:
            conn.execute("DELETE FROM settings WHERE key = ?", (ic.SETTINGS_KEY,))
        else:
            set_setting(conn, ic.SETTINGS_KEY, json.dumps({"report": {"sections": sections}}))
        conn.execute("DELETE FROM settings WHERE key = ?", (ic.KNOWN_KEY,))


def _built_sections(monkeypatch) -> list[list[str]]:
    seen: list[list[str]] = []
    real = br.build

    def spy(conn, principal, sections, *a, **k):
        seen.append(list(sections))
        return real(conn, principal, sections, *a, **k)

    monkeypatch.setattr(br, "build", spy)
    return seen


def test_an_upgraded_delivery_sends_exactly_what_2_63_sent_until_the_section_choice_is_saved(w, box, monkeypatch):
    enable(w)
    _as_263(w, ["summary", "tickets"])
    seen = _built_sections(monkeypatch)
    dl.process(w["db"], SEND)
    assert len(box) == 2 and all(not m.r.attachments for m in box), "a 2.63 delivery never chose the file"
    assert seen and all(s == ["summary", "tickets"] for s in seen), seen
    view = w["c"].get(f"{API}/reports/building/delivery").json()
    assert view["config"]["attach_pdf"] is False and view["held_sections"] == NEW
    with w["db"].connection(mode="read") as conn:
        assert set(NEW) <= set(ic.load(conn)["report"]["sections"]), "the screen still offers the new sections"
    # a manager saves the section choice (this version's screen lists every section): the choice is now the delivery's
    r = w["c"].put(f"{API}/insights/settings", json={"settings": {"report": {"sections": ["summary", "tickets", "water"], "known": list(ic.SECTIONS)}}})
    assert r.status_code == 200, r.text
    assert w["c"].get(f"{API}/reports/building/delivery").json()["held_sections"] == []
    with w["db"].connection(mode="read") as conn:
        assert dl.delivery_sections(conn) == (["summary", "tickets", "water"], [])


def test_an_upgraded_delivery_whose_sections_were_never_saved_keeps_the_2_63_default(w, box):
    enable(w)
    _as_263(w, None)
    with w["db"].connection(mode="read") as conn:
        assert dl.delivery_sections(conn) == (list(ic.LEGACY_SECTIONS), NEW)
        assert dl.load(conn)["attach_pdf"] is False


def test_a_delivery_set_up_from_2_64_0_on_sends_every_section_and_attaches_the_file(w, box):
    enable(w)  # stored for the first time by this version
    with w["db"].connection(mode="read") as conn:
        assert dl.delivery_sections(conn) == (list(ic.SECTIONS), [])
        assert dl.load(conn)["attach_pdf"] is True and dl.load(conn)["sections_known"] == list(ic.SECTIONS)
    dl.process(w["db"], SEND)
    assert box and all(m.r.attachments for m in box)


def test_a_stale_screen_saving_without_the_new_sections_does_not_drop_them(w):
    with w["db"].connection() as conn:
        set_setting(conn, ic.SETTINGS_KEY, json.dumps({"report": {"sections": ["summary", "tickets"]}}))
    r = w["c"].put(f"{API}/insights/settings", json={"settings": {"report": {"sections": ["summary", "tickets", "energy"]}}})  # no `known`
    assert r.status_code == 200, r.text
    with w["db"].connection(mode="read") as conn:
        got = ic.load(conn)["report"]["sections"]
        assert "energy" in got and set(NEW) <= set(got) and ic.new_sections(conn) == NEW, got
    r = w["c"].put(f"{API}/insights/settings", json={"settings": {"report": {"sections": ["summary", "tickets", "costs"], "known": list(ic.SECTIONS)}}})
    with w["db"].connection(mode="read") as conn:
        assert ic.load(conn)["report"]["sections"] == ["summary", "tickets", "costs"] and ic.new_sections(conn) == []
    assert w["c"].put(f"{API}/insights/settings", json={"settings": {"report": {"sections": ["summary"], "known": "all"}}}).status_code == 422


# ---------------------------------------------------------------- 3. availability: only what was measured

def _retention(conn, days: int) -> None:
    assert conn.execute("UPDATE notify_settings SET retention_days = ? WHERE id = 1", (days,)).rowcount == 1


def test_availability_is_measured_only_over_the_kept_alert_history_and_says_from_when(db):
    with db.connection() as conn:
        _retention(conn, 30)  # NOW = 12.10 12:00: resolved alerts older than 12.9 12:00 are gone
        _camera(conn, "c1", 1, "לובי")
        _offline(conn, "camera.offline", "c1", "2026-09-10T10:00:00Z", "2026-09-10T13:00:00Z")  # before the kept span: not counted
        _offline(conn, "camera.offline", "c1", "2026-09-20T10:00:00Z", "2026-09-20T12:00:00Z")  # 2 h
        m = br.build(conn, None, ["summary", "uptime"], "2026-09", "he", NOW, allowed=lambda s: None)
    u = m["data"]["uptime"]
    assert u["measured_from"] == "2026-09-12T12:00:00Z" and u["lowest"][0]["down_min"] == 120 and u["outages"] == 1
    span = m["to"] - ic.ts_of("2026-09-12T12:00:00Z")
    assert u["lowest"][0]["pct"] == round(100 * (1 - 7200 / span), 2)
    assert "נמדד מ־12.09.2026" in next(x["text"] for x in m["data"]["summary"] if x["section"] == "uptime")
    assert 'data-measured="partial"' in br.html_of(m)
    assert any("נמדד מ־12.09.2026" in t for t, _ in br.plain_lines(m))


@pytest.mark.parametrize("days", [7, 14])
def test_availability_with_under_half_of_the_month_kept_is_left_out_with_the_reason(db, days):
    with db.connection() as conn:
        _retention(conn, days)
        _camera(conn, "c1", 1, "לובי")
        m = br.build(conn, None, ["uptime"], "2026-09", "he", NOW, allowed=lambda s: None)
    assert "uptime" not in m["data"] and m["omitted"] == [{"section": "uptime", "reason": "short_history"}]
    assert br.LABELS["he"]["why_short_history"] in br.html_of(m)


def test_availability_is_left_out_while_the_camera_alerts_are_off_never_100_percent(db):
    from smplwise.services import notify_policy as npol

    with db.connection() as conn:
        _retention(conn, 90)
        _camera(conn, "c1", 1, "לובי")
        npol.get_policy(conn, "camera.offline")  # the policy rows exist
        assert conn.execute("UPDATE notify_policies SET enabled = 0 WHERE source = 'camera.offline'").rowcount == 1
        m = br.build(conn, None, ["uptime"], "2026-09", "en", NOW, allowed=lambda s: None)
    assert m["omitted"] == [{"section": "uptime", "reason": "source_off"}]
    assert "uptime" not in m["data"] and "The camera disconnection alerts are off" in br.html_of(m)


def test_a_recorder_whose_own_alerts_are_off_is_not_listed(db):
    from smplwise.services import notify_policy as npol

    with db.connection() as conn:
        _retention(conn, 90)
        _camera(conn, "c1", 1, "לובי")
        npol.get_policy(conn, "recorder.unreachable")
        conn.execute("UPDATE notify_policies SET enabled = 0 WHERE source = 'recorder.unreachable'")
        u = br.build(conn, None, ["uptime"], "2026-09", "he", NOW, allowed=lambda s: None)["data"]["uptime"]
    assert u["recorders"] == [] and u["cameras"] == 1 and u["measured_from"] is None


# ---------------------------------------------------------------- 4. the Hebrew fallback PDF, read back

def test_the_hebrew_fallback_pdf_prints_the_sign_before_the_number():
    pytest.importorskip("fpdf")
    fitz = pytest.importorskip("fitz")
    from smplwise.services.building_report_engine import _rtl_numbers, render_fpdf2

    assert _rtl_numbers("מים · +3.6% · ₪1,200 · 2026-09 · 12 מ״ק") == "מים · ‎+3.6% · ‎₪1,200 · 2026-09 · 12 מ״ק"
    assert _rtl_numbers("ב-3 בחודש") == "ב-3 בחודש", "a hyphen after a letter is not a sign"
    m = _model("he")
    m["data"]["water"]["change_pct"] = 3.6
    m["data"]["energy"]["change_pct"] = -6.8
    m["data"]["summary"] = br.summary(m["data"], "he")
    text = "".join(p.get_text() for p in fitz.open(stream=render_fpdf2(m), filetype="pdf")).replace("‎", "")
    assert "+3.6%" in text and "-6.8%" in text, text[:400]
    assert "3.6%+" not in text and "6.8%-" not in text


# ---------------------------------------------------------------- 6. the recipients and the picker keys

def test_people_who_may_not_read_the_report_are_only_counted_and_the_picker_key_is_not_a_hash_of_the_address(w, box):
    switch(w["db"], ic.SW_REPORT)
    w["c"].get(f"{API}/me", headers=as_user("nina"))  # no role at all
    set_email(w["db"], "dev-nina", "nina.private@family-name.example")
    got = w["c"].get(f"{API}/reports/building/delivery").json()
    assert all(u["id"] != "dev-nina" for u in got["recipients"]) and got["ineligible"] >= 1
    assert "family-name" not in json.dumps(got) and "n***" not in json.dumps(got)
    keys = [a["key"] for a in got["addresses"] if a["hint"] == "b***@example.com"]
    assert len(keys) == 2 and not {dl.address_key(a) for a in NOTIFY} & set(keys), "never the plain hash of the address"
    with w["db"].connection(mode="read") as conn:
        mine = dl.picker_key(dl._installation_key(conn), NOTIFY[0])  # an HMAC with the installation's own secret
    assert mine in keys and mine != dl.address_key(NOTIFY[0])[: len(mine)]
    assert post(w, "test", {"to": dl.address_key(NOTIFY[0])}).json()["code"] == "no_address"
    assert post(w, "test", {"to": mine}).json()["status"] == "sent" and box[-1].to == NOTIFY[0]


def test_a_chosen_person_who_lost_the_permission_is_listed_by_name_only(w, box):
    set_email(w["db"], "dev-joni", "manager@example.com")
    bind(w["c"], w["settings"], "dana", "system_admin", "installation", "*")
    set_email(w["db"], "dev-dana", "dana@example.com")
    enable(w, email_users=["dev-dana"])
    from smplwise.db import bump_permission_revision

    with w["db"].connection() as conn:
        conn.execute("DELETE FROM bindings WHERE subject_id = 'dev-dana'")
        bump_permission_revision(conn)
    dana = next(u for u in w["c"].get(f"{API}/reports/building/delivery").json()["recipients"] if u["id"] == "dev-dana")
    assert dana["email_reach"] == "no_permission" and dana["email_hint"] is None and dana["roles"] == []


# ---------------------------------------------------------------- 7. a month missed while the server was down

def _ready_since(w, when: str) -> None:
    """Re-review L2: the delivery has been on with a complete setup since `when` (what the passes before the outage would have noted)."""
    with w["db"].connection() as conn:
        set_setting(conn, dl.READY_KEY, when)


def test_a_month_missed_while_the_server_was_down_goes_out_late_in_the_first_seven_days(w, box):
    enable(w, dom=28, at="23:00")
    _fake_enabled_at(w, "2026-08-01T00:00:00Z")
    _ready_since(w, "2026-08-01T00:00:00Z")
    with w["db"].connection() as conn:
        set_setting(conn, dl.STATE_KEY, json.dumps({"planned": "2026-08"}))  # August went out on 28.9; the server was down from 28.10 22:00
    dl.process(w["db"], ts(2026, 11, 3, 8, 0))  # back on 3.11: September (due 28.10 23:00) is sent now, late
    rows = ledger(w)
    assert {(r["month"], r["status"]) for r in rows} == {("2026-09", "sent")} and len(box) == 2
    view = w["c"].get(f"{API}/reports/building/delivery").json()
    assert all(r["late"] for r in view["log"])
    dl.process(w["db"], ts(2026, 11, 28, 20, 30))  # 28.11 22:30 local (UTC+2): before the send time, nothing more
    assert {r["month"] for r in ledger(w)} == {"2026-09"}
    dl.process(w["db"], ts(2026, 11, 28, 21, 1))  # 28.11 23:01 local: October, on time
    oct_rows = [r for r in w["c"].get(f"{API}/reports/building/delivery").json()["log"] if r["month"] == "2026-10"]
    assert oct_rows and not any(r["late"] for r in oct_rows)


def test_a_missed_month_found_after_the_seventh_day_is_recorded_not_sent(w, box):
    enable(w, dom=28, at="23:00")
    _fake_enabled_at(w, "2026-08-01T00:00:00Z")
    _ready_since(w, "2026-08-01T00:00:00Z")
    with w["db"].connection() as conn:
        set_setting(conn, dl.STATE_KEY, json.dumps({"planned": "2026-08"}))
    dl.process(w["db"], ts(2026, 11, 9, 8, 0))  # back on 9.11: too late for September
    assert box == [] and {(r["month"], r["status"], r["reason"]) for r in ledger(w)} == {("2026-09", "skipped", "missed")}
    view = w["c"].get(f"{API}/reports/building/delivery").json()
    assert all(r["retryable"] for r in view["log"]), "a manager may still send it"
    dl.process(w["db"], ts(2026, 11, 10, 8, 0))
    assert len(ledger(w)) == 2, "recorded once"


def test_no_missed_month_before_the_delivery_was_enabled(w, box):
    enable(w, dom=28, at="23:00")
    _fake_enabled_at(w, "2026-11-01T00:00:00Z")  # turned on after the October send time
    _ready_since(w, "2026-08-01T00:00:00Z")
    with w["db"].connection() as conn:
        assert dl.missed(conn, ts(2026, 11, 3, 8, 0)) is None


def _no_mail_setup(monkeypatch):
    monkeypatch.setattr(ne, "load_config", lambda conn, data_dir=None: None)


def test_a_month_is_never_sent_late_because_the_setup_was_completed_after_its_send_time(w, box, monkeypatch):
    box_cfg = ne.load_config(None)  # the fake mail setup of `box`
    enable(w, dom=28, at="23:00")
    _fake_enabled_at(w, "2026-08-01T00:00:00Z")
    with w["db"].connection() as conn:
        set_setting(conn, dl.STATE_KEY, json.dumps({"planned": "2026-08"}))
    _no_mail_setup(monkeypatch)
    dl.process(w["db"], ts(2026, 10, 20, 8, 0))  # on, but the mail is not set up: not ready
    with w["db"].connection(mode="read") as conn:
        assert (get_setting(conn, dl.READY_KEY, "") or "") == ""
    monkeypatch.setattr(ne, "load_config", lambda conn, data_dir=None: box_cfg)  # the mail set up on 3.11, after the 28.10 send time
    dl.process(w["db"], ts(2026, 11, 3, 8, 0))
    assert box == [] and ledger(w) == [], "September is not sent late (nor recorded as missed): the site could not send it on 28.10"
    with w["db"].connection(mode="read") as conn:
        assert get_setting(conn, dl.READY_KEY, "") == "2026-11-03T08:00:00Z", "ready from now on"
    dl.process(w["db"], ts(2026, 11, 28, 21, 1))  # 28.11 23:01 local: October, on time
    assert {r["month"] for r in ledger(w)} == {"2026-10"} and len(box) == 2


def test_a_month_is_caught_up_only_if_the_delivery_was_ready_before_its_send_time(w, box, monkeypatch):
    enable(w, dom=28, at="23:00")
    _fake_enabled_at(w, "2026-08-01T00:00:00Z")
    with w["db"].connection() as conn:
        set_setting(conn, dl.STATE_KEY, json.dumps({"planned": "2026-08"}))
    dl.process(w["db"], ts(2026, 10, 20, 8, 0))  # a pass before the outage notes the complete setup
    with w["db"].connection(mode="read") as conn:
        assert get_setting(conn, dl.READY_KEY, "") == "2026-10-20T08:00:00Z"
    dl.process(w["db"], ts(2026, 11, 3, 8, 0))  # the server was down over the 28.10 send time
    assert {(r["month"], r["status"]) for r in ledger(w)} == {("2026-09", "sent")} and len(box) == 2


# ---------------------------------------------------------------- 8, 9: the cost split and the subject

def test_the_cost_split_never_adds_up_to_more_than_the_approved_amount():
    claim = {"labor_minor": 60000, "parts_minor": 30000, "travel_minor": 9999, "other_minor": 1}
    parts, scaled = extra.split_within(claim, 50000)  # half approved
    assert scaled and sum(parts.values()) == 50000 and parts["labor_minor"] == 30000
    assert all(parts[k] <= claim[k] for k in claim)
    assert extra.split_within(claim, 200000) == (claim, False)
    assert sum(extra.split_within({"labor_minor": 1, "parts_minor": 1, "travel_minor": 1, "other_minor": 0}, 2)[0].values()) == 2
    m = _model("he")
    m["sections"].append("costs")
    m["data"]["costs"] = {"totals": [{"currency": "ILS", "approved_minor": 50000, "pending_minor": 0, "claims": 1, "tickets": 1, **parts, "split_scaled": True}],
                          "departments": [], "claims": 1}
    assert "פירוט לפי סוג (יחסי לסכום שאושר)" in br.html_of(m)


def test_the_cost_section_scales_a_partially_approved_claim(monkeypatch):
    from smplwise.services.tickets import costs_report as cr

    rows = [{"status": "approved", "total_minor": 100000, "approved_total_minor": 40000, "currency": "ILS", "snapshot": {"department": "אחזקה"},
             "ticket_id": "t1", "claim_id": "c1", "labor_minor": 80000, "parts_minor": 20000, "travel_minor": 0, "other_minor": 0}]
    monkeypatch.setattr(cr, "visible_rows", lambda conn, viewer, f: rows)
    t = extra.costs(None, SimpleNamespace(user_id="u1"), 0, 86400)["totals"][0]
    assert t["approved_minor"] == 40000 and sum(t[k] for k in extra.COST_KINDS) == 40000 and t["split_scaled"] is True


def test_the_subject_is_one_line_whatever_the_site_name_holds():
    m = _model("he")
    m["site"] = {"name": "מגדל\r\nBcc: someone@example.com", "installer": None}
    mail = dl.email_message(m)
    assert "\r" not in mail.subject and "\n" not in mail.subject and len(mail.subject) <= ne.MAX_SUBJECT
    assert ne.header_safe(mail.subject) == mail.subject


# ---------------------------------------------------------------- 10. every reason the ledger can hold has words

def test_every_reason_the_ledger_can_hold_has_words_in_both_languages():
    src = (Path(dl.__file__)).read_text(encoding="utf-8")
    reasons = set(re.findall(r'(?:return |_finish\([^\n]*?)"(?:failed|skipped|held|retry|sent)", "([a-z_]+)"', src))  # _finish(...), the senders' (status, reason)
    assert {"channel_unavailable", "provider_refused", "unknown_outcome", "no_address", "email_not_configured"} <= reasons, reasons
    reasons |= set(dl.RETRYABLE_SKIPS) | set(dl.HOLD_REASONS) | {"claimed", "unknown_outcome", "restart_before_send", "not_sent", "manual_retry", "internal", "missed",
                                                                   "not_chosen", "channel_off", "delivery_off", "report_off", "send_hours",
                                                                   "certificate_unavailable"}
    he = (FRONTEND / "i18n" / "insights.ts").read_text(encoding="utf-8")
    en = (FRONTEND / "i18n" / "lang" / "en" / "i18n" / "insights.ts").read_text(encoding="utf-8")
    model = (FRONTEND / "insights" / "model.ts").read_text(encoding="utf-8")
    for r in sorted(reasons):
        assert f"  why_{r}:" in he and f"  why_{r}:" in en, r
        assert f"'{r}'" in model, f"{r} is not in LOG_REASONS"
    assert "  st_sending:" in he and "  logLate:" in en


# ---------------------------------------------------------------- 11. smaller points

def test_the_test_send_needs_the_report_permission_too(w, box):
    switch(w["db"], ic.SW_REPORT)
    w["c"].get(f"{API}/me", headers=as_user("mira"))
    r = w["c"].post(f"{API}/access/roles", json={"name": "Insights settings only", "permissions": ["insights.manage"], "sensitive": []})
    assert r.status_code in (200, 201), r.text
    b = w["c"].post(f"{API}/access/bindings", json={"subject_kind": "user", "subject_id": "dev-mira", "role_id": r.json()["id"], "scope_type": "installation", "scope_id": "*"})
    assert b.status_code == 201, b.text
    set_email(w["db"], "dev-mira", "mira@example.com")
    assert w["c"].get(f"{API}/reports/building/delivery", headers=as_user("mira")).status_code == 200  # she manages the settings
    got = post(w, "test", {"to": "me"}, "mira")
    assert got.status_code == 403 and box == []
    ne.reset_state()


def test_a_person_whose_own_address_is_a_notification_address_gets_his_own_view_once(w, box):
    bind(w["c"], w["settings"], "dana", "system_admin", "installation", "*")
    set_email(w["db"], "dev-dana", NOTIFY[0].upper())  # the same mailbox, written differently
    enable(w, email_users=["dev-dana"])
    dl.process(w["db"], SEND)
    assert sorted(m.to.lower() for m in box) == sorted(NOTIFY), "one mail each"
    keys = {r["recipient_key"] for r in ledger(w)}
    assert "u:dev-dana" in keys and dl.address_key(NOTIFY[0]) not in keys and dl.address_key(NOTIFY[1]) in keys


def test_an_unknown_alert_kind_or_incident_source_prints_a_generic_label():
    m = _model("he")
    m["data"]["water"]["alert_kinds"] = [{"kind": "from_a_newer_branch", "count": 2}]
    m["sections"].append("incidents")
    m["data"]["incidents"] = {"opened": 1, "closed": 0, "open_end": 1, "median_ack_min": None, "median_close_min": None,
                              "by_source": [{"source": "from_a_newer_branch", "count": 1}], "by_floor": []}
    html = br.html_of(m)
    assert html.count(br.LABELS["he"]["k_other"]) >= 2
    assert any(t.startswith(br.LABELS["he"]["k_other"] + ":") for t, _ in br.plain_lines(m))


def test_put_sets_the_report_known_list_only_from_section_names(w):
    r = w["c"].put(f"{API}/insights/settings", json={"settings": {"report": {"sections": ["summary"], "known": ["summary", "bogus"]}}})
    assert r.status_code == 200, r.text
    with w["db"].connection(mode="read") as conn:
        assert "bogus" not in json.loads(get_setting(conn, ic.KNOWN_KEY, "[]"))


# ---------------------------------------------------------------- owner decision 13.12: an empty section is left out completely

def _with_empty(lang: str) -> dict:
    m = _model(lang)  # costs left out (not permitted), doors empty
    m["omitted"].append({"section": "incidents", "reason": "no_data"})
    return m


@pytest.mark.parametrize("lang", ["he", "en"])
def test_an_empty_section_gets_no_box_and_is_named_once_in_one_line_at_the_end(lang):
    import html as h

    m, L = _with_empty(lang), br.LABELS[lang]
    line = f'{L["nothing_title"]}: {L["doors"]}, {L["incidents"]}'
    page = br.html_of(m)
    assert L["why_no_data"] not in page and L["no_data"] not in page, "no 'no data' row or box"
    assert page.count(h.escape(line)) == 1 and page.index(h.escape(line)) > page.index('id="s-uptime"'), "one line, after the last section"
    assert 'data-section="doors"' not in page and 'data-section="incidents"' not in page
    assert L["omitted_title"] in page and L["why_not_permitted"] in page, "a section left out for another reason keeps its row"
    lines = [t for t, _ in br.plain_lines(m)]  # the fallback PDF
    assert lines[-1] == line and sum(line in t for t in lines) == 1 and not any(L["why_no_data"] in t for t in lines)
    mail = dl.email_message(m)  # the e-mail body: text and HTML
    assert mail.text.count(line) == 1 and L["why_no_data"] not in mail.text
    assert mail.text.index(line) > mail.text.index(m["data"]["summary"][-1]["text"].split(" ")[0])
    assert h.escape(L["nothing_title"]) in mail.html and h.escape(f'{L["doors"]}, {L["incidents"]}') in mail.html and L["why_no_data"] not in mail.html
    assert line in dl.whatsapp_text(m)


def test_only_empty_sections_left_out_means_no_not_included_list_and_none_empty_means_no_line():
    m, L = _model("he"), br.LABELS["he"]
    m["omitted"] = [{"section": "summary", "reason": "no_data"}, {"section": "doors", "reason": "no_data"}]
    page = br.html_of(m)
    assert L["omitted_title"] not in page and f'{L["nothing_title"]}: {L["doors"]}' in page, "the summary is never named"
    assert br.listed_omitted(m) == [] and br.nothing_line(m) == f'{L["nothing_title"]}: {L["doors"]}'
    m["omitted"] = [{"section": "costs", "reason": "not_permitted"}]
    assert br.nothing_line(m) == "" and L["nothing_title"] not in br.html_of(m)
    assert not any(L["nothing_title"] in t for t, _ in br.plain_lines(m)) and L["nothing_title"] not in dl.email_message(m).text


def test_the_fallback_pdf_names_the_empty_sections_once_and_prints_no_no_data_row():
    pytest.importorskip("fpdf")
    fitz = pytest.importorskip("fitz")
    from smplwise.services.building_report_engine import render_fpdf2

    text = " ".join("".join(p.get_text() for p in fitz.open(stream=render_fpdf2(_with_empty("en")), filetype="pdf")).split())
    assert text.count("Nothing to report this month:") == 1 and "There was no data this month" not in text
    assert "Unexplained door openings, Incidents" in text


# ---------------------------------------------------------------- 2.64.0: the recording certificate (its own switch, re-review M1 / M3 / L1)

CERT_MODULE = "smplwise.services.recording_certificate"
CERT = b"%PDF-1.7 fake signed recording certificate"


def _cert_module(monkeypatch, attachment, ready=None) -> None:
    """Stands in for RECORDING-CERT-2650's module (the same release). `attachment` None = a module without the hook, "absent" = no module.
    `ready` None = no `newest_for_month` (readiness unknown: nothing is waited for); else a callable (month) -> bool, the month's newest
    certificate covers the whole month."""
    import sys
    import types

    import smplwise.services as pkg

    if attachment == "absent":
        monkeypatch.setitem(sys.modules, CERT_MODULE, None)  # the import raises ImportError, as in a build without that row
        monkeypatch.delattr(pkg, "recording_certificate", raising=False)
        return
    mod = types.ModuleType(CERT_MODULE)
    if attachment is not None:
        mod.attachment = attachment
    if ready is not None:
        mod.newest_for_month = lambda conn, month: {"id": "c1", "complete": 1} if ready(month) else None
    monkeypatch.setitem(sys.modules, CERT_MODULE, mod)
    monkeypatch.setattr(pkg, "recording_certificate", mod, raising=False)


def _good(db, settings, month, lang="he"):
    return f"recording-certificate-{month}-abcd-{lang}.pdf", CERT


def _cert_on(w, user: str | None = None):
    return put(w, {"config": {"attach_certificate": True}}, user)


def _mira_manages_only(w) -> None:
    """mira holds insights.manage (the card) but not reports.building."""
    w["c"].get(f"{API}/me", headers=as_user("mira"))
    r = w["c"].post(f"{API}/access/roles", json={"name": "Insights settings only", "permissions": ["insights.manage"], "sensitive": []})
    assert r.status_code in (200, 201), r.text
    b = w["c"].post(f"{API}/access/bindings", json={"subject_kind": "user", "subject_id": "dev-mira", "role_id": r.json()["id"], "scope_type": "installation", "scope_id": "*"})
    assert b.status_code == 201, b.text


def test_the_certificate_is_its_own_switch_off_by_default_and_only_a_report_reader_turns_it_on(w, box, monkeypatch):
    asked: list[str] = []
    _cert_module(monkeypatch, lambda db, settings, month, lang="he": asked.append(month) or _good(db, settings, month, lang))
    view = enable(w)
    assert view["config"]["attach_certificate"] is False and view["certificate_available"] is True and view["can_certificate"] is True
    dl.process(w["db"], SEND, settings=w["settings"])
    assert len(box) == 2 and all([a.data for a in m.r.attachments] == [FAKE_PDF] for m in box) and asked == [], "off: never asked for"
    assert all("תעודת ההקלטה" not in m.r.text for m in box)
    _mira_manages_only(w)
    mine = w["c"].get(f"{API}/reports/building/delivery", headers=as_user("mira")).json()
    assert mine["can_certificate"] is False
    assert _cert_on(w, "mira").status_code == 403
    assert w["c"].get(f"{API}/reports/building/delivery").json()["config"]["attach_certificate"] is False
    on = _cert_on(w)
    assert on.status_code == 200 and on.json()["config"]["attach_certificate"] is True
    off = put(w, {"config": {"attach_certificate": False}}, "mira")
    assert off.status_code == 200 and off.json()["config"]["attach_certificate"] is False, "turning it off needs only the card"


def test_without_the_certificate_in_the_build_the_switch_is_not_offered_and_cannot_be_turned_on(w, box, monkeypatch):
    _cert_module(monkeypatch, "absent")
    view = enable(w)
    assert view["certificate_available"] is False
    r = _cert_on(w)
    assert r.status_code == 422 and "attach_certificate" in json.dumps(r.json())


def test_the_months_recording_certificate_goes_along_when_the_switch_is_on(w, box, monkeypatch):
    enable(w)
    asked: list[tuple[str, str]] = []

    def attachment(db, settings, month, lang="he"):
        asked.append((month, lang))
        return _good(db, settings, month, lang)

    _cert_module(monkeypatch, attachment)
    assert _cert_on(w).status_code == 200
    dl.process(w["db"], SEND, settings=w["settings"])
    assert len(box) == 2 and asked == [("2026-09", "he")], "one pull per month and language in a pass"
    for m in box:
        assert [a.data for a in m.r.attachments] == [FAKE_PDF, CERT]
        assert m.r.attachments[1].filename == "recording-certificate-2026-09-abcd-he.pdf"
        assert "גם תעודת ההקלטה החתומה של החודש מצורפת." in m.r.text
    assert {r["status"] for r in ledger(w)} == {"sent"}
    set_email(w["db"], "dev-joni", "manager@example.com")
    assert post(w, "test", {"to": "me"}).json()["status"] == "sent"
    assert [a.data for a in box[-1].r.attachments] == [FAKE_PDF, CERT], "the test send shows the same mail"


BAD_NAMES = ["", "a/b.pdf", "a\\b.pdf", 'a"b.pdf', "a\r\nb.pdf", "a\0b.pdf", "c" * 121 + ".pdf", "תעודה.pdf"]


def test_one_file_name_rule_for_every_attachment():
    assert ne.attachment_name_ok("recording-certificate-2026-09-abcd-he.pdf") and ne.attachment_name_ok("c" * 120)
    for name in [*BAD_NAMES, None, 5]:
        assert not ne.attachment_name_ok(name), repr(name)
    cfg = ne.MailConfig("smtp.example.com", 587, "starttls", "arx-user", "arx@example.com", NOTIFY, "", "x")
    for name in BAD_NAMES:
        with pytest.raises(ne.MailError) as e:
            ne.build_message(cfg, NOTIFY[0], ne.Rendered("s", "t", "<p>t</p>", (ne.Attachment(name, CERT),)))
        assert e.value.kind == "invalid" and not e.value.transient, "the send refuses exactly what certificate_of drops"


@pytest.mark.parametrize("variant", ["none", "raises", "not_pdf", "too_big", *[f"name{i}" for i in range(len(BAD_NAMES))]])
def test_without_a_usable_certificate_the_report_goes_alone_and_says_so(w, box, monkeypatch, variant):
    enable(w)

    def boom(*a, **k):
        raise RuntimeError("the certificate PDF cannot be made now")

    hooks = {"none": lambda *a, **k: None, "raises": boom, "not_pdf": lambda *a, **k: ("c.pdf", b"not a pdf"), "too_big": lambda *a, **k: ("c.pdf", CERT)}
    hooks.update({f"name{i}": (lambda n: lambda *a, **k: (n, CERT))(n) for i, n in enumerate(BAD_NAMES)})
    if variant == "too_big":
        monkeypatch.setattr(ne, "MAX_ATTACHMENT_BYTES", len(FAKE_PDF) + 5)  # the report fits; report + certificate would not
    exists = variant != "none"  # "none": no certificate yet (readiness unknown, so nothing is waited for)
    _cert_module(monkeypatch, hooks[variant], ready=(lambda m: True) if exists else None)
    assert _cert_on(w).status_code == 200
    dl.process(w["db"], SEND, settings=w["settings"])
    assert len(box) == 2 and all([a.data for a in m.r.attachments] == [FAKE_PDF] for m in box)
    note = "לא צורפה הפעם" if exists else "עוד לא הייתה מוכנה"
    assert all(note in m.r.text for m in box), "the mail says the certificate did not come along"
    assert {(r["status"], r["reason"]) for r in ledger(w)} == {("sent", None)}, "never a failed month because of the certificate"


@pytest.mark.parametrize("variant", ["absent", "no_hook"])
def test_a_switch_left_on_in_a_build_without_the_certificate_sends_the_report_alone_without_a_note(w, box, monkeypatch, variant):
    enable(w)
    with w["db"].connection() as conn:
        cfg = dl.load(conn)
        cfg["attach_certificate"] = True
        set_setting(conn, dl.CONFIG_KEY, json.dumps(cfg))
    _cert_module(monkeypatch, "absent" if variant == "absent" else None)
    dl.process(w["db"], SEND, settings=w["settings"])
    assert len(box) == 2 and all([a.data for a in m.r.attachments] == [FAKE_PDF] and "תעודת ההקלטה" not in m.r.text for m in box)


def test_with_the_file_off_the_certificate_is_not_asked_for(w, box, monkeypatch):
    enable(w, attach_pdf=False)
    asked: list[str] = []
    _cert_module(monkeypatch, lambda db, settings, month, lang="he": asked.append(month) or ("c.pdf", CERT))
    assert _cert_on(w).status_code == 200
    dl.process(w["db"], SEND, settings=w["settings"])
    assert len(box) == 2 and all(not m.r.attachments for m in box) and asked == []


def _decisions(w) -> dict:
    with w["db"].connection(mode="read") as conn:
        return dl._cert_decisions(conn)


def test_the_month_waits_for_its_final_certificate_then_every_recipient_gets_it(w, box, monkeypatch):
    enable(w)
    state = {"ready": False}
    _cert_module(monkeypatch, _good, ready=lambda m: state["ready"])
    assert _cert_on(w).status_code == 200
    out = dl.process(w["db"], SEND, settings=w["settings"])
    assert box == [] and out["held"] == 2
    rows = ledger(w)
    assert {(r["status"], r["reason"], r["attempts"]) for r in rows} == {("held", "certificate_wait", 0)}
    assert {r["not_before"] for r in rows} == {iso_utc(dt.datetime.fromtimestamp(SEND + dl.CERT_LOOK_S, dt.timezone.utc))}
    assert dl.process(w["db"], SEND + 60, settings=w["settings"])["sent"] == 0, "not looked at again before its time"
    state["ready"] = True
    dl.process(w["db"], SEND + dl.CERT_LOOK_S + 1, settings=w["settings"])
    assert len(box) == 2 and all([a.data for a in m.r.attachments] == [FAKE_PDF, CERT] for m in box)
    assert _decisions(w)["2026-09"]["attach"] is True


def test_after_six_hours_without_its_certificate_the_month_goes_without_it_and_says_so_once_for_all(w, box, monkeypatch):
    enable(w)
    state = {"ready": False}
    _cert_module(monkeypatch, _good, ready=lambda m: state["ready"])
    assert _cert_on(w).status_code == 200
    send_at = ts(2026, 10, 1, 5, 0)  # 08:00 local
    t = SEND
    while t < send_at + dl.CERT_WAIT_S:
        assert dl.process(w["db"], t, settings=w["settings"])["sent"] == 0
        t += dl.CERT_LOOK_S
    with w["db"].connection(mode="read") as conn:
        last_look = max(r["not_before"] for r in conn.execute("SELECT not_before FROM insights_report_sends"))
    assert last_look == iso_utc(dt.datetime.fromtimestamp(send_at + dl.CERT_WAIT_S, dt.timezone.utc)), "the last look is at the end of the wait"
    dl.process(w["db"], send_at + dl.CERT_WAIT_S + 1, settings=w["settings"])
    assert len(box) == 2 and all([a.data for a in m.r.attachments] == [FAKE_PDF] for m in box)
    assert all("עוד לא הייתה מוכנה" in m.r.text for m in box)
    assert _decisions(w)["2026-09"] == {"attach": False, "why": "not_ready", "at": _decisions(w)["2026-09"]["at"]}
    state["ready"] = True  # it arrives later: a row of the same month sent again still matches the others
    with w["db"].connection() as conn:
        conn.execute("UPDATE insights_report_sends SET status = 'retry', finished_at = NULL, not_before = ? WHERE recipient_key = ?",
                     (iso_utc(dt.datetime.fromtimestamp(send_at + dl.CERT_WAIT_S + 2, dt.timezone.utc)), dl.address_key(NOTIFY[0])))
    dl.process(w["db"], send_at + dl.CERT_WAIT_S + 120, settings=w["settings"])
    assert len(box) == 3 and [a.data for a in box[-1].r.attachments] == [FAKE_PDF], "decided once for the month"


def test_a_failed_pull_in_a_month_that_carries_the_certificate_is_tried_again_not_sent_different(w, box, monkeypatch):
    enable(w)
    with w["db"].connection() as conn:
        set_setting(conn, dl.CERT_KEY, json.dumps({"2026-09": {"attach": True, "why": None, "at": "2026-10-01T06:00:00Z"}}))
    _cert_module(monkeypatch, lambda *a, **k: None, ready=lambda m: True)
    assert _cert_on(w).status_code == 200
    dl.process(w["db"], SEND, settings=w["settings"])
    assert box == [] and {(r["status"], r["reason"], r["attempts"]) for r in ledger(w)} == {("retry", "certificate_unavailable", 1)}


def test_the_month_decision_is_kept_for_the_newest_six_months_and_for_an_old_month_sent_again(w):
    for m in range(1, 9):
        dl._decide_certificate(w["db"], f"2026-{m:02d}", True, SEND)
    assert sorted(_decisions(w)) == [f"2026-{m:02d}" for m in range(3, 9)]
    assert dl._decide_certificate(w["db"], "2025-12", False, SEND, "unusable") is False
    assert _decisions(w)["2025-12"]["why"] == "unusable" and dl._decide_certificate(w["db"], "2025-12", True, SEND) is False, "the first decision stands"


# ---------------------------------------------------------------- re-review M2: the janitor pass has a budget

def _distinct_reports(monkeypatch) -> None:
    """Each reader's own report gets its own digest (as a person with other permissions would): a distinct render per reader."""
    real = dl.build_model

    def per_reader(conn, who, *a, **k):
        m = real(conn, who, *a, **k)
        if m is not None:
            m["digest"] = f'{m["digest"]}:{getattr(who, "user_id", "")}'
        return m

    monkeypatch.setattr(dl, "build_model", per_reader)


def test_one_pass_makes_one_heavy_step_and_hands_the_next_row_back_untouched(w, box, monkeypatch):
    from smplwise.services import building_report_pdf as bpdf

    bind(w["c"], w["settings"], "dana", "system_admin", "installation", "*")
    set_email(w["db"], "dev-dana", "dana@example.com")
    enable(w, email_users=["dev-dana"])
    _distinct_reports(monkeypatch)
    renders: list[str] = []
    bpdf.set_renderer(lambda model: renders.append(model["digest"]) or FAKE_PDF)
    out = dl.process(w["db"], SEND)
    assert len(renders) == 1, "one render in the pass (the two notification addresses share one report; dana's is her own)"
    assert out["deferred"] >= 1 and len(box) + out["deferred"] == 3
    waiting = [r for r in ledger(w) if r["status"] != "sent"]
    assert len(waiting) == out["deferred"]
    assert {(r["status"], r["reason"], r["attempts"], r["finished_at"]) for r in waiting} == {("queued", None, 0, None)}, "handed back as it was"
    dl.process(w["db"], SEND + 60)
    assert len(renders) == 2 and sorted(m.to for m in box) == sorted([*NOTIFY, "dana@example.com"]), "every recipient once, nothing twice"
    assert {r["status"] for r in ledger(w)} == {"sent"} and len(ledger(w)) == 3


def test_a_pass_takes_no_more_rows_once_it_has_run_its_time(w, box, monkeypatch):
    enable(w)
    ticks = iter([0.0, *[dl.PASS_BUDGET_S + 1] * 20])
    monkeypatch.setattr(dl, "_clock", lambda: next(ticks))
    out = dl.process(w["db"], SEND)
    assert len(box) == 1 and out["deferred"] == 1
    assert sorted(r["status"] for r in ledger(w)) == ["queued", "sent"]
    monkeypatch.setattr(dl, "_clock", lambda: 0.0)
    dl.process(w["db"], SEND + 60)
    assert sorted(m.to for m in box) == sorted(NOTIFY) and {r["status"] for r in ledger(w)} == {"sent"}


# ---------------------------------------------------------------- the report's own render budget (a five-page document, not a one-page bill)

def test_the_report_child_gets_its_own_time_budget_not_the_bills(monkeypatch):
    from smplwise.services import building_report_engine as eng
    from smplwise.services import building_report_pdf as bpdf

    seen: list[tuple[float, int]] = []

    def fake_run(job, timeout_s):
        seen.append((timeout_s, job["cpu_seconds"]))
        return b"%PDF-1.7 x", "fpdf2"

    monkeypatch.setattr(bpdf, "_run", fake_run)
    monkeypatch.delenv("SW_REPORT_PDF_TIMEOUT_S", raising=False)
    monkeypatch.setenv("SW_BILL_PDF_TIMEOUT_S", "20")
    model = _model("he")
    bpdf.render(model, "fpdf2")
    monkeypatch.setenv("SW_REPORT_PDF_TIMEOUT_S", "500")
    bpdf.render(model, "fpdf2")
    monkeypatch.setenv("SW_REPORT_PDF_TIMEOUT_S", "3")
    bpdf.render(model, "fpdf2")
    assert seen == [(60.0, 65), (120.0, 125), (10.0, 15)], "60 s by default, the setting clamped to 10-120 s, the CPU cap 5 s above"

    # the counting pass makes no file: the font subsetting runs once, in the pass whose bytes are kept
    fpdf = pytest.importorskip("fpdf")
    outputs: list[int] = []

    real = fpdf.FPDF.output
    monkeypatch.setattr(fpdf.FPDF, "output", lambda self, *a, **k: outputs.append(self.page_no()) or real(self, *a, **k))
    pdf = eng.render_fpdf2(model)
    assert pdf.startswith(b"%PDF") and len(outputs) == 1


@pytest.mark.parametrize("raw", ["nan", "NaN", "inf", "-inf", "1e999", "", "  ", "abc", "60s"])
def test_a_broken_render_time_setting_falls_back_to_60_s(monkeypatch, raw):
    """Re-review L4: nan, inf, empty or garbage never reach the child's timer (nan compared false with both bounds and went through)."""
    from smplwise.services import bill_pdf
    from smplwise.services import building_report_pdf as bpdf

    seen: list[float] = []
    monkeypatch.setattr(bpdf, "_run", lambda job, timeout_s: seen.append(timeout_s) or (b"%PDF-1.7 x", "fpdf2"))
    monkeypatch.setenv("SW_REPORT_PDF_TIMEOUT_S", raw)
    bpdf.render(_model("he"), "fpdf2")
    assert seen == [60.0]
    assert bill_pdf._env_number("SW_REPORT_PDF_TIMEOUT_S", 60.0, 10, 120) == 60.0


def test_the_sign_helper_is_one_shared_function():
    """Re-review L3: the fallback PDF, the e-mail and the WhatsApp text use the one helper (no private import across modules)."""
    from smplwise.services import building_report_engine as eng
    from smplwise.services import building_report_extra as extra

    assert eng._rtl_numbers is extra.rtl_numbers and dl._signs_ltr("he") is extra.rtl_numbers
    assert dl._signs_ltr("en")("-5%") == "-5%"


def test_the_hebrew_mail_and_whatsapp_text_keep_the_sign_before_the_number():
    """The fallback PDF's fix (review 4) for the mail too: a mail or chat client applies the same bidirectional algorithm."""
    he, en = _model("he"), _model("en")
    for m in (he, en):
        m["data"]["summary"] = br.summary(m["data"], m["lang"])
    mail, chat = dl.email_message(he, "", FAKE_PDF), dl.whatsapp_text(he)
    for body in (mail.text, mail.html, chat):
        assert re.search("\u200e[+\-\u2212]\d", body), "a signed change carries the left-to-right mark"
        assert not re.search("[^\u200e][+\-\u2212]\d[\d.,]*%", body.replace("\u200e-", "").replace("\u200e+", "")), "no bare signed percentage"
    assert "\u200e" not in dl.email_message(en, "", FAKE_PDF).text, "an English mail has no marks"
