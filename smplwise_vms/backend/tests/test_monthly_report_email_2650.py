"""MONTHLY-REPORT-EMAIL-2650: the full monthly building-manager report by e-mail.

Negative first: the test send and the month retry need insights.manage (403) and the report switch (the uniform 404); the test send is
rate limited (429) and refuses without mail settings (409) or an address (422); the retry refuses while the delivery is off (409); a person
who may not read the report cannot be put on the e-mail list (422); no address, password or report text reaches the log or the audit.
Then the sections (water, incidents, service costs, availability; a section with no data is left out, never an empty table; a section added
by a newer version joins an old saved choice once), the schedule in the site's zone across both DST nights, the PDF attached (or the text
alone with the reason), the people at their own address, the retry steps 5 / 20 / 60 minutes, the manual retry, the printed layout (cover,
contents with page numbers, page X of Y, no Home Assistant name) and - where fpdf2 / PyMuPDF are installed - a rendered PDF read back as
text. Fakes only: no mail server, no Home Assistant, no device, no network."""
from __future__ import annotations

import datetime as dt
import json
import logging
from types import SimpleNamespace
from zoneinfo import ZoneInfo

import pytest
from conftest import as_user, bind
from insight215_fixtures import API, NOW, audit_rows, switch
from fastapi.testclient import TestClient
from test_insight215_slice3 import _fake_enabled_at, put, ts

from smplwise.db import Database
from smplwise.services import building_report as br
from smplwise.services import building_report_extra as extra
from smplwise.services import building_report_pdf as bpdf
from smplwise.services import insights_common as ic
from smplwise.services import insights_delivery as dl
from smplwise.services import notify_email as ne

UTC = dt.timezone.utc
JER = ZoneInfo("Asia/Jerusalem")
NOTIFY = ("boss@example.com", "board@example.com")
SECRET = "s3cret-pass-0"
SEND = ts(2026, 10, 1, 6, 0)  # 09:00 local on 1.10, after the 08:00 send time: September goes out
FAKE_PDF = b"%PDF-1.4 fake monthly report"


@pytest.fixture()
def w(settings, monkeypatch):
    """The app on the fixtures' clock (12.10.2026 12:00 UTC), as tests/test_insight215_slice3.py builds it."""
    from smplwise.main import create_app
    from smplwise.routers import insights as ir

    monkeypatch.setattr(ir, "now_ts", lambda: NOW)
    dl.reset()
    c = TestClient(create_app(settings))
    c.get(f"{API}/me")
    return {"c": c, "db": Database(settings.db_path), "settings": settings}


@pytest.fixture()
def box(monkeypatch):
    """A fake mail server: every message as composed (subject, text, html, the attached files), never sent anywhere."""
    sent: list[SimpleNamespace] = []
    cfg = ne.MailConfig("smtp.example.com", 587, "starttls", "arx-user", "arx@example.com", NOTIFY, "https://arx.example.com", SECRET)
    monkeypatch.setattr(ne, "load_config", lambda conn, data_dir=None: cfg)
    monkeypatch.setattr(ne, "smtp_send", lambda c, to, r, deadline=None: sent.append(SimpleNamespace(to=to, r=r, deadline=deadline)))
    bpdf.set_renderer(lambda model: FAKE_PDF)
    yield sent
    bpdf.set_renderer(None)


@pytest.fixture()
def db(settings):
    d = Database(settings.db_path)
    d.migrate()
    return d


def enable(w, **cfg):
    switch(w["db"], ic.SW_REPORT)
    r = put(w, {"config": {"email": True, "dom": 1, "at": "08:00", "lang": "he", **cfg}, "enabled": True})
    assert r.status_code == 200, r.text
    _fake_enabled_at(w, "2026-09-15T00:00:00Z")
    return r.json()


def set_email(db: Database, uid: str, address: str | None) -> None:
    with db.connection() as conn:
        conn.execute("UPDATE users SET email = ? WHERE id = ?", (address, uid))


def ledger(w) -> list[dict]:
    with w["db"].connection(mode="read") as conn:
        return [dict(r) for r in conn.execute("SELECT * FROM insights_report_sends ORDER BY recipient_key").fetchall()]


def post(w, path: str, body: dict, user: str | None = None):
    return w["c"].post(f"{API}/reports/building/delivery/{path}", json=body, headers=as_user(user) if user else {})


# ---------------------------------------------------------------- negative first: who may test, retry and be chosen

def test_the_test_and_the_retry_are_the_uniform_404_while_the_report_is_off(w, box):
    assert post(w, "test", {"to": "me"}).status_code == 404
    assert post(w, "retry", {"month": "2026-09"}).status_code == 404
    assert box == []


def test_the_test_and_the_retry_need_the_manage_permission(w, box):
    switch(w["db"], ic.SW_REPORT)
    bind(w["c"], w["settings"], "otto", "operator", "installation", "*")
    assert post(w, "test", {"to": "me"}, "otto").status_code == 403
    assert post(w, "retry", {"month": "2026-09"}, "otto").status_code == 403
    assert box == []


def test_the_test_send_refuses_without_mail_settings_or_an_address_and_is_rate_limited(w, box, monkeypatch):
    switch(w["db"], ic.SW_REPORT)
    r = post(w, "test", {"to": "me"})  # joni has no e-mail of his own yet
    assert r.status_code == 422 and r.json()["code"] == "no_address"
    r = post(w, "test", {"to": "0123456789abcdef"})  # not the key of any notification address
    assert r.status_code == 422 and r.json()["code"] == "no_address"
    ne.reset_state()
    monkeypatch.setattr(ne, "load_config", lambda conn, data_dir=None: None)
    r = post(w, "test", {"to": "me"})
    assert r.status_code == 409 and r.json()["code"] == "email_not_configured"
    r = post(w, "test", {"to": "me"})
    r = post(w, "test", {"to": "me"})
    r = post(w, "test", {"to": "me"})  # the fourth in a minute
    assert r.status_code == 429 and r.json()["code"] == "rate_limited" and int(r.headers["Retry-After"]) >= 1
    assert box == []
    bad = post(w, "test", {"to": "x" * 21})
    assert bad.status_code == 422


def test_the_retry_refuses_while_the_delivery_is_off_and_checks_the_month(w, box):
    switch(w["db"], ic.SW_REPORT)
    r = post(w, "retry", {"month": "2026-09"})
    assert r.status_code == 409 and r.json()["code"] == "delivery_off"
    assert post(w, "retry", {"month": "2026-13"}).status_code == 422
    assert post(w, "retry", {"month": "2026-09", "extra": 1}).status_code == 422


def test_a_person_without_the_report_permission_cannot_be_put_on_the_mail_list(w, box):
    switch(w["db"], ic.SW_REPORT)
    w["c"].get(f"{API}/me", headers=as_user("nina"))  # a user with no role at all
    r = put(w, {"config": {"email_users": ["dev-nina"]}})
    assert r.status_code == 422 and r.json()["code"] == "validation"
    assert put(w, {"config": {"email_users": "dev-joni"}}).status_code == 422
    assert put(w, {"config": {"attach_pdf": "yes"}}).status_code == 422
    assert put(w, {"config": {"email_users": ["dev-joni"], "attach_pdf": False}}).status_code == 200
    got = w["c"].get(f"{API}/reports/building/delivery").json()
    assert got["config"]["email_users"] == ["dev-joni"] and got["config"]["attach_pdf"] is False
    # review 6: a person who may not read the report is only counted - no name, no address hint, no roles
    assert all(u["id"] != "dev-nina" for u in got["recipients"]) and got["ineligible"] >= 1


# ---------------------------------------------------------------- the delivery: the PDF, the people, the retries

def test_the_month_goes_out_with_the_pdf_attached_and_the_log_names_no_address(w, box):
    enable(w)
    out = dl.process(w["db"], SEND)
    assert out["sent"] == 2 and sorted(m.to for m in box) == sorted(NOTIFY)
    m = box[0].r
    assert [a.filename for a in m.attachments] == ["building-report-2026-09.pdf"] and m.attachments[0].data == FAKE_PDF
    assert "מצורף" in m.text and "2026-09" in m.subject
    msg = ne.build_message(ne.MailConfig("smtp.example.com", 587, "starttls", "", "arx@example.com", NOTIFY, "", None), NOTIFY[0], m)
    parts = [p for p in msg.iter_attachments()]
    assert len(parts) == 1 and parts[0].get_content_type() == "application/pdf" and parts[0].get_payload(decode=True) == FAKE_PDF
    view = w["c"].get(f"{API}/reports/building/delivery").json()
    assert {r["status"] for r in view["log"]} == {"sent"} and {r["reason"] for r in view["log"]} == {None}
    assert sorted(r["recipient"] for r in view["log"]) == ["b***@example.com", "b***@example.com"]
    assert "boss@example.com" not in json.dumps(view) and "board@example.com" not in json.dumps(view)
    assert view["next_send"] == "2026-11-01T06:00:00Z"  # 08:00 local on 1.11 (winter time, UTC+2) from the routes' clock (12.10)


def test_a_failed_render_sends_the_text_alone_with_the_reason_and_a_render_timeout_waits_first(w, box):
    enable(w)
    bpdf.set_renderer(lambda model: (_ for _ in ()).throw(bpdf.PdfError("pdf_unavailable")))
    dl.process(w["db"], SEND)
    assert len(box) == 2 and all(not m.r.attachments for m in box) and "זמין להורדה" in box[0].r.text
    assert {(r["status"], r["reason"]) for r in ledger(w)} == {("sent", "pdf_unavailable")}
    # the next month: a render that ran out of time is tried again with the row (nothing left yet), then the text goes alone
    bpdf.set_renderer(lambda model: (_ for _ in ()).throw(bpdf.PdfError("pdf_timeout")))
    nov = ts(2026, 11, 1, 7, 0)
    dl.process(w["db"], nov)
    rows = [r for r in ledger(w) if r["month"] == "2026-10"]
    assert {(r["status"], r["reason"], r["attempts"]) for r in rows} == {("retry", "pdf_timeout", 1)} and len(box) == 2
    assert {r["not_before"] for r in rows} == {"2026-11-01T07:05:00Z"}  # the first step: 5 minutes


def test_the_retry_steps_are_5_20_60_minutes_then_failed(w, box, monkeypatch):
    enable(w)

    def down(c, to, r, deadline=None):
        raise ne.MailError("connect", True)

    monkeypatch.setattr(ne, "smtp_send", down)
    t = SEND
    waits = []
    for _ in range(3):
        dl.process(w["db"], t)
        row = ledger(w)[0]
        assert row["status"] == "retry" and row["reason"] == "connect"
        nb = ic.ts_of(row["not_before"])
        waits.append(round((nb - t) / 60))
        t = nb + 1
    assert waits == [5, 20, 60]
    dl.process(w["db"], t)
    assert {(r["status"], r["reason"], r["attempts"]) for r in ledger(w)} == {("failed", "connect", dl.MAX_ATTEMPTS)}
    view = w["c"].get(f"{API}/reports/building/delivery").json()
    assert all(r["retryable"] for r in view["log"])


def test_a_chosen_person_gets_the_report_at_his_own_address_once_and_without_an_address_is_skipped(w, box):
    set_email(w["db"], "dev-joni", "manager@example.com")
    bind(w["c"], w["settings"], "dana", "system_admin", "installation", "*")
    set_email(w["db"], "dev-dana", NOTIFY[0])  # her own address is also a notification address: one mail, not two - her own view (review 11)
    enable(w, email_users=["dev-joni", "dev-dana"])
    dl.process(w["db"], SEND)
    assert sorted(m.to for m in box) == sorted([*NOTIFY, "manager@example.com"])
    keys = [r["recipient_key"] for r in ledger(w)]
    assert "u:dev-joni" in keys and "u:dev-dana" in keys and dl.address_key(NOTIFY[0]) not in keys
    view = w["c"].get(f"{API}/reports/building/delivery").json()
    joni = next(r for r in view["log"] if r["recipient_kind"] == "user")
    assert joni["recipient"] and "@" not in joni["recipient"]
    me = next(u for u in view["recipients"] if u["id"] == "dev-joni")
    assert me["email_reach"] == "ok" and me["email_hint"] == "m***@example.com" and me["roles"]
    assert view["me_email"] == "m***@example.com"
    # the next month his address is gone: his row is skipped `no_address`, the others still go out
    set_email(w["db"], "dev-joni", None)
    dl.process(w["db"], ts(2026, 11, 1, 7, 0))
    nov = {r["recipient_key"]: (r["status"], r["reason"]) for r in ledger(w) if r["month"] == "2026-10"}
    assert nov["u:dev-joni"] == ("skipped", "no_address")


def test_the_manual_retry_requeues_failed_and_fixable_rows_only(w, box):
    enable(w)
    dl.process(w["db"], SEND)
    with w["db"].connection() as conn:
        ids = [r["id"] for r in conn.execute("SELECT id FROM insights_report_sends ORDER BY recipient_key").fetchall()]
        conn.execute("UPDATE insights_report_sends SET status = 'failed', reason = 'unknown_outcome' WHERE id = ?", (ids[0],))
        conn.execute("UPDATE insights_report_sends SET status = 'skipped', reason = 'delivery_off' WHERE id = ?", (ids[1],))
    r = post(w, "retry", {"month": "2026-09"})
    assert r.status_code == 200 and r.json()["queued"] == 0, "an unknown outcome needs the manager's word; a deliberate skip stays"
    with w["db"].connection() as conn:
        conn.execute("UPDATE insights_report_sends SET status = 'skipped', reason = 'no_address' WHERE id = ?", (ids[1],))
    r = post(w, "retry", {"month": "2026-09", "include_unknown": True})
    assert r.status_code == 200 and r.json()["queued"] == 2
    assert {(x["status"], x["reason"], x["attempts"]) for x in ledger(w)} == {("retry", "manual_retry", 0)}
    before = len(box)
    dl.process(w["db"], NOW)
    assert len(box) == before + 2 and {x["status"] for x in ledger(w)} == {"sent"}
    details = [json.loads(a["details_json"]) for a in audit_rows(w["db"], "reports.building.delivery.retry")]
    assert details == [{"month": "2026-09", "queued": 0, "include_unknown": False}, {"month": "2026-09", "queued": 2, "include_unknown": True}]


def test_send_a_test_now_goes_to_me_with_the_pdf_and_is_not_in_the_ledger(w, box):
    switch(w["db"], ic.SW_REPORT)
    set_email(w["db"], "dev-joni", "manager@example.com")
    r = post(w, "test", {"to": "me"})
    assert r.status_code == 200, r.text
    body = r.json()
    assert body == {"status": "sent", "reason": None, "attached": True, "month": "2026-09", "to": "m***@example.com", "at": body["at"]}
    assert [m.to for m in box] == ["manager@example.com"] and box[0].r.subject.startswith("[בדיקה] ") and box[0].deadline is not None
    assert box[0].r.attachments and ledger(w) == []
    key = next(a["key"] for a in w["c"].get(f"{API}/reports/building/delivery").json()["addresses"] if a["hint"] == "b***@example.com")
    assert post(w, "test", {"to": key}).json()["status"] == "sent" and box[-1].to in NOTIFY
    view = w["c"].get(f"{API}/reports/building/delivery").json()
    assert view["last_test"]["status"] == "sent" and view["last_test"]["to"] == "b***@example.com" and view["last_test"]["by"]
    audits = [json.loads(a["details_json"]) for a in audit_rows(w["db"], "reports.building.delivery.test")]
    assert len(audits) == 2 and "@" not in json.dumps(audits)


def test_a_failed_test_says_why_and_no_address_or_password_reaches_the_log(w, box, monkeypatch, caplog):
    switch(w["db"], ic.SW_REPORT)
    set_email(w["db"], "dev-joni", "manager@example.com")

    def refused(c, to, r, deadline=None):
        raise ne.MailError("auth")

    monkeypatch.setattr(ne, "smtp_send", refused)
    bpdf.set_renderer(lambda model: (_ for _ in ()).throw(RuntimeError(f"render crashed for manager@example.com {SECRET}")))
    caplog.set_level(logging.DEBUG)
    r = post(w, "test", {"to": "me"})
    assert r.status_code == 200 and r.json()["status"] == "failed" and r.json()["reason"] == "auth" and r.json()["attached"] is False
    enable(w)
    dl.process(w["db"], SEND)
    text = caplog.text + json.dumps([dict(a) for a in audit_rows(w["db"], "reports.building.delivery.test")])
    for leak in ("manager@example.com", *NOTIFY, SECRET):
        assert leak not in text, leak


# ---------------------------------------------------------------- the schedule: the site's zone, UTC inside, both DST nights

@pytest.mark.parametrize(("dom", "at", "month", "want"), [
    (1, "08:00", (2026, 1), "2026-01-01T06:00:00Z"),   # winter: UTC+2
    (1, "08:00", (2026, 7), "2026-07-01T05:00:00Z"),   # summer: UTC+3
    (27, "02:30", (2026, 3), "2026-03-27T00:30:00Z"),  # the spring-forward night: 02:30 does not exist -> 03:30 summer time (UTC+3)
    (25, "01:30", (2026, 10), "2026-10-24T22:30:00Z"),  # the fall-back night: 01:30 happens twice -> the first one (summer time)
])
def test_the_send_instant_is_the_local_wall_time_on_both_dst_nights(dom, at, month, want):
    now = dt.datetime(*month, 12, 12, tzinfo=UTC).timestamp()
    got = dl.send_instant(now, {"dom": dom, "at": at}, JER)
    assert dt.datetime.fromtimestamp(got, UTC).strftime("%Y-%m-%dT%H:%M:%SZ") == want


def test_the_next_send_moves_to_next_month_once_this_month_passed_in_the_site_zone(db):
    cfg = {"enabled": True, "dom": 1, "at": "08:00"}
    with db.connection() as conn:
        assert dl._next_send(conn, {**cfg, "enabled": False}, NOW) is None
        assert dl._next_send(conn, cfg, ts(2026, 10, 1, 4, 59)) == "2026-10-01T05:00:00Z"  # summer time still
        assert dl._next_send(conn, cfg, ts(2026, 10, 1, 5, 0)) == "2026-11-01T06:00:00Z"   # winter time from 25.10
        ic.set_setting(conn, "time.zone", "America/New_York")
        assert dl._next_send(conn, cfg, ts(2026, 3, 1, 14, 0)) == "2026-04-01T12:00:00Z"   # EDT from 8.3
        assert dl.previous_month(ts(2026, 3, 1, 4, 0), ZoneInfo("America/New_York")) == "2026-01", "still 28.2 in New York"


# ---------------------------------------------------------------- the sections

def test_a_new_section_joins_an_old_saved_choice_once_and_a_section_left_out_later_stays_out(db):
    with db.connection() as conn:
        conn.execute("INSERT INTO settings(key, value) VALUES (?, ?)", (ic.SETTINGS_KEY, json.dumps({"report": {"sections": ["summary", "tickets", "doors"]}})))
        got = ic.load(conn)["report"]["sections"]
        assert got == [s for s in ic.SECTIONS if s in {"summary", "tickets", "doors", *extra.EXTRA_SECTIONS, "recording"}], got
        doc = ic.load(conn)
        doc["report"]["sections"] = [s for s in doc["report"]["sections"] if s != "water"]
        doc["report"]["known"] = list(ic.SECTIONS)  # saved by a screen that listed every section (review 11)
        ic.save(conn, doc)
        assert "water" not in ic.load(conn)["report"]["sections"] and "uptime" in ic.load(conn)["report"]["sections"]


def test_a_section_with_nothing_measured_is_left_out_not_printed_empty(db):
    wanted = [s for s in ic.SECTIONS if s != "tickets"]  # the tickets section needs a caller (tested with the routes)
    with db.connection(mode="read") as conn:
        m = br.build(conn, None, wanted, "2026-09", "he", NOW, allowed=lambda s: None)
    reasons = {o["section"]: o["reason"] for o in m["omitted"]}
    assert reasons == {s: "no_data" for s in wanted}, reasons  # the summary too: nothing to sum up is said, never just dropped
    assert m["sections"] == [] and "summary" not in m["data"] and m["omitted"][0]["section"] == "summary"


def _camera(conn, cid: str, channel: int, name: str, created: str = "2026-01-01T00:00:00Z") -> None:
    conn.execute("INSERT INTO recorders(id, name, created_at, enabled) VALUES ('r1', 'מקליט ראשי', ?, 1) ON CONFLICT(id) DO NOTHING", (created,))
    conn.execute("INSERT INTO cameras(id, recorder_id, channel, alias, enabled, created_at, updated_at) VALUES (?, 'r1', ?, ?, 1, ?, ?)", (cid, channel, name, created, created))


def _offline(conn, source: str, subject: str, first: str, resolved: str | None) -> None:
    conn.execute("INSERT INTO notifications(id, source, category, severity, subject_kind, subject_id, title, dedupe_key, first_at, last_at, created_at, resolved_at) "
                 "VALUES (?, ?, 'device_faults', 'alert', 'camera', ?, 't', ?, ?, ?, ?, ?)", (f"n-{subject}-{first}", source, subject, f"{source}:{subject}:{first}", first, first, first, resolved))


def test_the_availability_section_counts_the_offline_alerts_clipped_to_the_month(db):
    with db.connection() as conn:
        assert conn.execute("UPDATE notify_settings SET retention_days = 90 WHERE id = 1").rowcount == 1  # the whole month is still kept (review 3)
        _camera(conn, "c1", 1, "לובי")
        _camera(conn, "c2", 2, "חניון")
        _offline(conn, "camera.offline", "c1", "2026-08-31T20:00:00Z", "2026-08-31T22:00:00Z")   # began before the month (local midnight = 21:00Z): 1 h inside
        _offline(conn, "camera.offline", "c1", "2026-09-10T10:00:00Z", "2026-09-10T13:00:00Z")   # 3 h
        _offline(conn, "recorder.unreachable", "r1", "2026-09-20T10:00:00Z", "2026-09-20T10:30:00Z")
        m = br.build(conn, None, ["uptime"], "2026-09", "he", NOW, allowed=lambda s: None)
    u = m["data"]["uptime"]
    assert u["cameras"] == 2 and u["full"] == 0 and u["outages"] == 3  # REPORT-UPTIME-2650: the recorder's half hour is its cameras' too, one outage
    lobby = u["lowest"][0]
    assert lobby["name"] == "לובי" and lobby["outages"] == 3 and lobby["down_min"] == 270  # 1 h inside the month + 3 h + the recorder's half hour
    assert (u["lowest"][1]["name"], u["lowest"][1]["outages"], u["lowest"][1]["down_min"]) == ("חניון", 1, 30)
    assert u["recorders"][0]["down_min"] == 30 and u["recorders"][0]["pct"] < 100 and u["measured_from"] is None


def test_the_incidents_section_counts_and_medians_without_titles(db):
    with db.connection() as conn:
        for i, (src, opened, acked, closed, floor) in enumerate([
            ("alarm", "2026-09-02T08:00:00Z", "2026-09-02T08:04:00Z", "2026-09-02T09:00:00Z", None),
            ("event", "2026-09-05T08:00:00Z", "2026-09-05T08:10:00Z", None, None),
            ("manual", "2026-08-20T08:00:00Z", None, "2026-09-03T08:00:00Z", None),
        ]):
            conn.execute("INSERT INTO incidents(id, status, source, title, floor_id, opened_at, opened_by, last_trigger_at, acked_at, closed_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
                         (f"i{i}", "closed" if closed else "open", src, "SECRET TITLE", floor, opened, "system", opened, acked, closed))
        m = br.build(conn, None, ["incidents"], "2026-09", "he", NOW, allowed=lambda s: None)
    d = m["data"]["incidents"]
    assert (d["opened"], d["closed"], d["open_end"]) == (2, 2, 1)
    assert d["median_ack_min"] == 7.0 and {x["source"]: x["count"] for x in d["by_source"]} == {"alarm": 1, "event": 1}
    assert "SECRET TITLE" not in json.dumps(m, ensure_ascii=False)


def test_the_water_section_reads_litres_as_cubic_metres_and_counts_the_alerts(db):
    class Store:
        def daily(self, mid, a, b):
            out = {}
            d = a
            while d < b:
                if d.month == 9:
                    out[d] = (2_000_000, 86400, 86400)  # 2 m3 a day (millilitres)
                elif d.month == 8:
                    out[d] = (1_000_000, 86400, 86400)
                d += dt.timedelta(days=1)
            return out

    with db.connection() as conn:
        conn.execute("INSERT INTO water_meters(id, source_ref, display_name, unit, unit_factor, created_at, updated_at) VALUES "
                     "('w1', 'sensor.water_main', 'מונה ראשי', 'm3', 1000000000, '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z')")
        tz = ic.site_zone(conn)
        _, lo, hi = br.month_bounds("2026-09", tz, NOW)
        d = extra.water(conn, Store(), tz, lo, hi)
    assert d["available"] and d["meters"][0]["m3"] == 60.0 and d["meters"][0]["prev_m3"] == 31.0 and d["total_m3"] == 60.0
    assert d["change_pct"] == round((60 - 31) / 31 * 100, 1) and len(d["daily"]) == 30 and d["daily"][0] == {"date": "2026-09-01", "m3": 2.0}
    assert d["meters"][0]["coverage"] == 100 and extra.has_data("water", d)
    assert not extra.has_data("water", {"available": False, "meters": [], "alerts": 0})
    assert extra.has_data("water", {"available": False, "meters": [], "alerts": 2}), "alerts alone are news"


def test_the_costs_section_sums_what_the_caller_may_see_per_currency(monkeypatch):
    from smplwise.services.tickets import costs_report as cr

    def row(status, total, approved, cur="ILS", dept="אחזקה", labor=0):
        return {"status": status, "total_minor": total, "approved_total_minor": approved, "currency": cur, "snapshot": {"department": dept},
                "ticket_id": f"t{total}", "claim_id": f"c{total}", "labor_minor": labor, "parts_minor": 0, "travel_minor": 0, "other_minor": 0}

    seen = {}

    def visible(conn, viewer, f):
        seen["f"] = f
        return [row("approved", 120000, 110000, labor=50000), row("paid", 30000, 30000), row("submitted", 45000, None, dept="חשמל"), row("approved", 9900, 9900, cur="USD")]

    monkeypatch.setattr(cr, "visible_rows", visible)
    d = extra.costs(None, SimpleNamespace(user_id="u1"), 0, 86400)
    assert seen["f"].group_by == "department" and seen["f"].date_from and seen["f"].date_to
    ils = next(t for t in d["totals"] if t["currency"] == "ILS")
    assert ils["approved_minor"] == 140000 and ils["pending_minor"] == 45000 and ils["claims"] == 3 and ils["labor_minor"] == 50000
    assert [t["currency"] for t in d["totals"]] == ["ILS", "USD"] and extra.has_data("costs", d)
    assert extra.money(140000, "ILS") == "₪1,400" and extra.money(4550, "USD") == "$45.50"
    assert extra.costs(None, None, 0, 1) == {"totals": [], "departments": [], "claims": 0}, "no caller: nothing is shown"


# ---------------------------------------------------------------- the printed layout

def _model(lang: str = "he") -> dict:
    data = {
        "tickets": {"opened": 42, "closed": 38, "open_end": 6, "overdue": 2, "median_close_h": 43.2, "by_department": [{"name": "אחזקה", "opened": 21, "closed": 19}],
                    "oldest_open": [], "truncated": False},
        "energy": {"available": True, "meters": [{"name": "Main", "kwh": 18420, "prev_kwh": 19600, "last_year_kwh": 17100, "coverage": 100}], "total_kwh": 18420,
                   "prev_total_kwh": 19600, "change_pct": -6.0, "daily": [{"date": f"2026-09-{d:02d}", "kwh": 500 + d * 7} for d in range(1, 31)]},
        "water": {"available": True, "meters": [{"name": "מונה ראשי", "m3": 60.0, "prev_m3": 31.0, "last_year_m3": None, "coverage": 100}], "total_m3": 60.0,
                  "prev_total_m3": 31.0, "change_pct": 93.5, "daily": [{"date": f"2026-09-{d:02d}", "m3": 2.0} for d in range(1, 31)], "alerts": 1, "alarms": 0,
                  "alert_kinds": [{"kind": "night_flow", "count": 1}]},
        "uptime": {"cameras": 2, "full": 1, "avg_pct": 99.72, "outages": 3, "down_min": 240, "lowest": [{"name": "Lobby", "pct": 99.44, "outages": 2, "down_min": 240}],
                   "recorders": [{"name": "NVR", "pct": 99.93, "outages": 1, "down_min": 30}]},
    }
    model = {"v": 1, "lang": lang, "month": "2026-09", "zone": "Asia/Jerusalem", "from": 1788210000, "to": 1790802000, "generated": int(NOW),
             "sections": ["summary", "tickets", "energy", "water", "uptime"], "omitted": [{"section": "costs", "reason": "not_permitted"}, {"section": "doors", "reason": "no_data"}],
             "data": data, "site": {"name": "Example Tower", "installer": None}}
    model["data"]["summary"] = br.summary(data, lang)
    model["digest"] = br.digest(model)
    return model


@pytest.mark.parametrize("lang", ["he", "en"])
def test_the_printed_layout_has_a_cover_contents_with_page_numbers_and_page_x_of_y(lang):
    html = br.html_of(_model(lang))
    assert "<h1>Example Tower</h1>" in html
    assert "target-counter(attr(href), page)" in html and "counter(pages)" in html
    assert 'href="#s-water"' in html and 'id="s-water"' in html and "<svg" in html
    assert ("לא נכללו בדוח" if lang == "he" else "Not included in this report") in html
    assert ('dir="rtl"' in html) == (lang == "he")
    assert "Home Assistant" not in html and "home-assistant" not in html.lower()
    lines = [t for t, _ in br.plain_lines(_model(lang))]
    assert lines[0] == "Example Tower" and any("2026-09" in t or "ספטמבר" in t or "September" in t for t in lines[:3])
    assert not any("Home Assistant" in t for t in lines)


def test_a_rendered_fallback_pdf_reads_back_with_its_numbers_and_page_x_of_y():
    pytest.importorskip("fpdf")
    fitz = pytest.importorskip("fitz")
    from smplwise.services.building_report_engine import render_fpdf2

    pdf = render_fpdf2(_model("en"))
    assert pdf.startswith(b"%PDF-") and b"Heebo" in pdf  # the fonts are embedded
    doc = fitz.open(stream=pdf, filetype="pdf")
    pages = [p.get_text() for p in doc]
    n = len(pages)
    assert n >= 1
    for i, t in enumerate(pages, 1):
        assert f"Page {i} of {n}" in t
    text = "\n".join(pages)
    for want in ("Example Tower", "September 2026", "18,420", "60", "Not included in this report"):
        assert want in text, want
    he = fitz.open(stream=render_fpdf2(_model("he")), filetype="pdf")
    first = he[0].get_text()
    assert "Example Tower" in first and ("ספטמבר" in first or "רבמטפס" in first)  # logical or visual order, by the reader
    assert "\u20aa" in text or "אחזקה" in text  # an English report keeps a Hebrew name: the Latin face falls back to the Hebrew one


def test_numbers_inside_a_hebrew_line_keep_their_sign_and_units_keep_the_line_direction():
    from smplwise.services.building_report_layout import _t, _v

    # without the isolation the bidirectional algorithm prints "+3.6%" as "3.6%+" inside a Hebrew line
    assert _t("412.6 מ״ק · +3.6% מול חודש קודם") == '<span class="n">412.6</span> מ״ק · <span class="n">+3.6%</span> מול חודש קודם'
    assert _t("it's ₪2,450") == 'it&#x27;s <span class="n">₪2,450</span>'  # an escaped entity is never split
    assert _v("21 / 24") == '<span class="n">21 / 24</span>'  # a bare figure stays one left-to-right unit
    assert _v("25,730 קוט״ש") == '<span class="n">25,730</span> קוט״ש'  # number first, then its Hebrew unit
    html = br.html_of(_model("he"))
    assert '<span class="n">+93.5%</span>' in html and "-6.0%" in html


def test_an_english_fallback_line_ends_each_hebrew_name_with_a_left_to_right_mark():
    from smplwise.services.building_report_engine import _ltr_marks

    assert _ltr_marks("אחזקה: 21 / 19") == "אחזקה\u200e: 21 / 19"  # else it prints ":אחזקה21 / 19"
    assert _ltr_marks("מונה ראשי: 18,420 kWh") == "מונה ראשי\u200e: 18,420 kWh"
    assert _ltr_marks("Example Tower") == "Example Tower"
