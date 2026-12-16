"""SHIFT-AUTO-2670 (second part): the monthly camera viewing report goes out by e-mail, through the monthly building report's mechanism.

Negative first: off by default, whoever may manage the monthly delivery but not read the viewing report (`audit.read`) neither sees nor
changes nor tests it, nobody without that right can be chosen, and a person who lost it after the list was saved gets nothing - the check is
made at the send. Then the same rules as the building report: once a month, not retroactive, a restart never loses or doubles it, the
retries, the file that cannot be made, and an older version that meets such a row sends nothing. Fakes only: nothing leaves the machine."""
from __future__ import annotations

import datetime as dt
import json

import pytest
from conftest import as_user, bind
from insight215_fixtures import API, NOW, audit_rows, switch
from test_insight215_slice3 import _fake_enabled_at, put, ts
from test_monthly_report_email_2650 import SEND, box, ledger, post, set_email, w  # noqa: F401 - the fixtures of the monthly mail

from smplwise.services import insights_common as ic
from smplwise.services import insights_delivery as dl
from smplwise.services import notify_email as ne
from smplwise.services import viewing_report as vr
from smplwise.services import viewing_report_pdf as vpdf

PDF = b"%PDF-1.4 fake viewing report"
URL = f"{API}/reports/building/delivery"


@pytest.fixture(autouse=True)
def renderer():
    made: list[dict] = []
    vpdf.set_renderer(lambda model: made.append(model) or PDF)
    yield made
    vpdf.set_renderer(None)


def admin(w, name: str = "dana") -> str:  # noqa: F811
    """A second system administrator with an e-mail of her own."""
    bind(w["c"], w["settings"], name, "system_admin", "installation", "*")
    set_email(w["db"], f"dev-{name}", f"{name}@example.com")
    return f"dev-{name}"


def watched(w, at: str, seconds: int = 600, cam: str = "cam1", user: str = "dev-joni") -> None:  # noqa: F811
    stop = (dt.datetime.fromisoformat(at.replace("Z", "+00:00")) + dt.timedelta(seconds=seconds)).strftime("%Y-%m-%dT%H:%M:%SZ")
    with w["db"].connection() as conn:
        for when, action, extra in ((at, "video.live.start", {"stream": "s"}), (stop, "video.live.stop", {"seconds": seconds, "bytes_down": 1, "reason": "ended"})):
            conn.execute("INSERT INTO audit_log(at, actor_user_id, actor_username, action, resource_type, resource_id, decision, details_json) VALUES (?, ?, 'joni', ?, 'camera', ?, 'allowed', ?)",
                         (when, user, action, cam, json.dumps({"session": "s-" + at, **extra})))


def turn_on(w, users: list[str], since: str = "2026-09-15T00:00:00Z", **cfg) -> dict:  # noqa: F811
    switch(w["db"], ic.SW_REPORT)
    r = put(w, {"config": {"viewing": True, "viewing_users": users, "dom": 1, "at": "08:00", "lang": "he", **cfg}})
    assert r.status_code == 200, r.text
    with w["db"].connection() as conn:
        doc = dl.load(conn)
        doc["viewing_enabled_at"] = since
        ic.set_setting(conn, dl.CONFIG_KEY, json.dumps(doc))
    return r.json()


def viewing(w, user: str | None = None) -> dict | None:  # noqa: F811
    r = w["c"].get(URL, headers=as_user(user) if user else {})
    assert r.status_code == 200, r.text
    return r.json()["viewing"]


# ---------------------------------------------------------------- negative first

def test_it_is_off_by_default_and_a_building_delivery_does_not_bring_it_along(w, box):  # noqa: F811
    switch(w["db"], ic.SW_REPORT)
    v = viewing(w)
    assert v["enabled"] is False and v["users"] == [] and v["last"] is None and v["next_send"] is None and v["problems"] == ["viewing_no_recipients"]
    assert put(w, {"config": {"email": True, "dom": 1, "at": "08:00"}, "enabled": True}).status_code == 200
    _fake_enabled_at(w, "2026-09-15T00:00:00Z")
    dl.process(w["db"], SEND)
    assert box and all("viewing" not in r["recipient_key"] for r in ledger(w))


def test_whoever_may_not_read_the_viewing_report_neither_sees_nor_changes_nor_tests_it(w, box):  # noqa: F811
    """A site administrator manages the monthly delivery (insights.manage) but has no `audit.read`."""
    dana = admin(w)
    turn_on(w, [dana])
    dl.process(w["db"], SEND)
    assert [m.to for m in box] == ["dana@example.com"]
    bind(w["c"], w["settings"], "sam", "site_admin", "installation", "*")
    r = w["c"].get(URL, headers=as_user("sam"))
    assert r.status_code == 200 and r.json()["viewing"] is None and r.json()["log"] == [] and r.json()["last"] is None
    assert "viewing" not in json.dumps(r.json()["config"]) and "dana" not in json.dumps(r.json()["log"])
    for body in ({"config": {"viewing": True}}, {"config": {"viewing": False}}, {"config": {"viewing_users": []}}):
        assert put(w, body, "sam").status_code == 403, body
    set_email(w["db"], "dev-sam", "sam@example.com")
    assert post(w, "test", {"to": "me", "document": "viewing"}, "sam").status_code == 403
    assert put(w, {"config": {"at": "09:00"}}, "sam").status_code == 200, "the rest of the card is still his"
    assert viewing(w)["enabled"] is True and viewing(w)["users"] == [dana], "and saving it changes nothing here"
    assert len(box) == 1


def test_a_person_without_audit_read_cannot_be_chosen(w, box):  # noqa: F811
    switch(w["db"], ic.SW_REPORT)
    bind(w["c"], w["settings"], "sam", "site_admin", "installation", "*")
    r = put(w, {"config": {"viewing_users": ["dev-sam"]}})
    assert r.status_code == 422 and r.json()["details"]["fields"] == ["viewing_users"]
    assert put(w, {"config": {"viewing_users": "dev-joni"}}).status_code == 422 and put(w, {"config": {"viewing": "yes"}}).status_code == 422
    v = viewing(w)
    assert all(u["id"] != "dev-sam" for u in v["recipients"]) and v["ineligible"] >= 1


def test_turning_it_on_needs_a_recipient_and_outgoing_mail(w, box, monkeypatch):  # noqa: F811
    switch(w["db"], ic.SW_REPORT)
    r = put(w, {"config": {"viewing": True}})
    assert r.status_code == 422 and r.json()["code"] == "setup_incomplete" and r.json()["details"]["fields"] == ["viewing_no_recipients"]
    monkeypatch.setattr(ne, "load_config", lambda conn, data_dir=None: None)
    r = put(w, {"config": {"viewing": True, "viewing_users": ["dev-joni"]}})
    assert r.status_code == 422 and r.json()["details"]["fields"] == ["email_not_configured"]
    assert viewing(w)["enabled"] is False


def test_the_right_is_checked_at_every_send_not_only_when_the_list_is_saved(w, box):  # noqa: F811
    dana, eli = admin(w), admin(w, "eli")
    turn_on(w, [dana, eli])
    with w["db"].connection() as conn:
        conn.execute("DELETE FROM bindings WHERE subject_id = ?", (eli,))
    dl.process(w["db"], SEND)
    assert [m.to for m in box] == ["dana@example.com"]
    assert {(r["recipient_key"], r["status"], r["reason"]) for r in ledger(w)} == {("viewing:" + dana, "sent", None), ("viewing:" + eli, "skipped", "viewing_not_permitted")}
    with w["db"].connection() as conn:  # and the next month: dana lost it too, a month after she was sent one
        conn.execute("DELETE FROM bindings WHERE subject_id = ?", (dana,))
    dl.process(w["db"], ts(2026, 11, 1, 7, 0))
    assert len(box) == 1
    assert [u for u in viewing(w)["recipients"] if u["id"] == dana][0]["email_reach"] == "no_permission", "still listed, so she can be taken off"


def test_a_person_switched_off_or_taken_off_the_list_after_the_plan_gets_nothing(w, box):  # noqa: F811
    dana, eli = admin(w), admin(w, "eli")
    turn_on(w, [dana, eli, "dev-joni"])
    set_email(w["db"], "dev-joni", "joni@example.com")
    with w["db"].connection() as conn:
        assert dl.plan(conn, "2026-09", SEND, doc="viewing") == 3
        conn.execute("UPDATE users SET active = 0 WHERE id = ?", (eli,))
    assert put(w, {"config": {"viewing_users": [eli, "dev-joni"]}}).status_code == 200, "eli stays on the list until somebody takes him off"
    dl.process(w["db"], SEND + 60)
    assert [m.to for m in box] == ["joni@example.com"]
    assert {r["recipient_key"]: r["reason"] for r in ledger(w)} == {"viewing:" + dana: "not_chosen", "viewing:" + eli: "viewing_not_permitted", "viewing:dev-joni": None}


def test_an_older_version_that_meets_such_a_row_sends_nothing(w, box):  # noqa: F811
    """Rollback: the row names no user and no notification address, so the code of 2.64 finds nobody to send it to."""
    dana = admin(w)
    turn_on(w, [dana])
    with w["db"].connection() as conn:
        dl.plan(conn, "2026-09", SEND, doc="viewing")
        row = dict(conn.execute("SELECT * FROM insights_report_sends").fetchone())
    assert row["user_id"] is None and row["channel"] == "email"
    assert row["recipient_key"] not in {dl.address_key(a) for a in ne.load_config(None).recipients}


def test_the_router_and_the_mail_ask_for_the_same_right_as_the_report_itself():
    from smplwise.routers import insights as ir

    assert ir.VIEWING_READ == vr.PERMISSION


# ---------------------------------------------------------------- what goes out, and when

def test_the_month_goes_out_once_as_a_mail_of_its_own_with_the_report_attached(w, box, renderer):  # noqa: F811
    dana = admin(w)
    watched(w, "2026-09-10T08:00:00Z")
    watched(w, "2026-10-02T08:00:00Z")  # the next month: not in this report
    turn_on(w, [dana], email=True)
    assert put(w, {"enabled": True}).status_code == 200
    _fake_enabled_at(w, "2026-09-15T00:00:00Z")
    dl.process(w["db"], SEND)
    dl.process(w["db"], SEND + 60)
    for k in range(2, 20):
        dl.process(w["db"], SEND + k * 3600)
    mine = [m for m in box if m.to == "dana@example.com"]
    assert len(mine) == 1 and len(box) == 3, "the building report to its two addresses, and one viewing mail"
    r = mine[0].r
    assert "דוח צפייה במצלמות" in r.subject and "2026-09" in r.subject and "\n" not in r.subject
    assert [a.filename for a in r.attachments] == ["viewing-report-2026-09-01-2026-09-30.pdf"] and r.attachments[0].data == PDF
    assert "10:00" in r.text and "joni" not in r.text and "cam1" not in r.text, "totals only; the names are in the file"
    assert "https://arx.example.com/#/system/audit/viewing" in r.html
    assert renderer[0]["totals"]["sessions"] == 1 and renderer[0]["period"]["from"] == "2026-09-01" and renderer[0]["lang"] == "he"
    others = [m for m in box if m.to != "dana@example.com"]
    assert all("viewing" not in a.filename for m in others for a in m.r.attachments), "never attached to the building report"


def test_it_goes_out_alone_when_the_building_delivery_is_off(w, box):  # noqa: F811
    turn_on(w, [admin(w)])
    assert dl.janitor(w["db"], None, SEND)["sent"] == 1 and len(box) == 1
    v = viewing(w)
    assert v["last"] == {"month": "2026-09", "counts": {"sent": 1}, "unknown": 0} and v["next_send"] is not None


def test_not_retroactive_and_the_switch_of_the_reports_stops_it(w, box):  # noqa: F811
    dana = admin(w)
    turn_on(w, [dana], since="2026-10-01T05:30:00Z")  # turned on half an hour after this month's hour
    assert dl.process(w["db"], SEND)["planned"] == 0 and box == []
    turn_on(w, [dana])
    with w["db"].connection() as conn:
        dl.plan(conn, "2026-09", SEND, doc="viewing")
    switch(w["db"], ic.SW_REPORT, False)
    dl.process(w["db"], SEND + 60)
    assert box == [] and ledger(w)[0]["reason"] == "report_off"


def test_a_server_that_was_down_for_the_send_time_still_sends_it_in_the_first_week(w, box):  # noqa: F811
    turn_on(w, [admin(w)], dom=28)
    with w["db"].connection() as conn:
        dl._note_ready(conn, ts(2026, 9, 20), doc="viewing")
    dl.process(w["db"], ts(2026, 10, 3, 8, 0))  # the 28.9 hour passed with the server down: August's report
    assert [r["month"] for r in ledger(w)] == ["2026-08"] and len(box) == 1


def test_each_reader_gets_the_cameras_he_may_see_and_his_own_language(w, box, renderer):  # noqa: F811
    dana = admin(w)
    set_email(w["db"], "dev-joni", "joni@example.com")
    cams = {k: w["c"].post(f"{API}/cameras", json={"channel": n, "alias": k}).json()["id"] for n, k in enumerate(("lobby", "vault"), 1)}
    for i, cam in enumerate(cams.values()):
        watched(w, f"2026-09-1{i}T08:00:00Z", cam=cam)
    with w["db"].connection() as conn:
        conn.execute("INSERT INTO user_prefs(user_id, key, value_json, updated_at) VALUES (?, 'ui.lang', '\"en\"', '2026-09-01T00:00:00Z')", (dana,))
        conn.execute("INSERT INTO bindings(id, subject_kind, subject_id, role_id, scope_type, scope_id, effect, permission_revision, assigned_by, created_at) "
                     "VALUES ('deny1', 'user', ?, 'system_admin', 'camera', ?, 'deny', 1, 'test', '2026-09-01T00:00:00Z')", (dana, cams["vault"]))
    turn_on(w, [dana, "dev-joni"], lang="recipient")
    for k in range(4):
        dl.process(w["db"], SEND + k * 60)
    by = {m.to: m for m in box}
    assert set(by) == {"dana@example.com", "joni@example.com"}
    models = {m["lang"]: m for m in renderer}
    assert models["he"]["totals"]["sessions"] == 2 and models["en"]["totals"]["sessions"] == 1, "a denied camera is left out of her report"
    assert "Camera viewing report" in by["dana@example.com"].r.subject and 'dir="rtl"' not in by["dana@example.com"].r.html


# ---------------------------------------------------------------- failures

def test_a_restart_around_the_hand_over_never_loses_or_doubles_it(w, box, monkeypatch):  # noqa: F811
    turn_on(w, [admin(w)])
    real = ne.smtp_send

    def gone(c, to, r, deadline=None):
        real(c, to, r)
        raise KeyboardInterrupt

    monkeypatch.setattr(ne, "smtp_send", gone)
    with pytest.raises(KeyboardInterrupt):
        dl.process(w["db"], SEND)
    monkeypatch.setattr(ne, "smtp_send", real)
    for k in range(1, 6):
        dl.process(w["db"], SEND + k * 1800)
    assert len(box) == 1 and ledger(w)[0]["reason"] == "unknown_outcome"
    assert viewing(w)["last"]["unknown"] == 1


def test_a_report_whose_file_cannot_be_made_goes_out_as_text_and_says_why(w, box):  # noqa: F811
    turn_on(w, [admin(w)])

    def broken(model):
        raise vpdf.PdfError("pdf_page_limit")

    vpdf.set_renderer(broken)
    dl.process(w["db"], SEND)
    assert len(box) == 1 and box[0].r.attachments == () and ledger(w)[0]["reason"] == "pdf_page_limit"
    assert "PDF" in box[0].r.text


def test_a_month_too_large_to_read_is_said_not_guessed(w, box, monkeypatch):  # noqa: F811
    turn_on(w, [admin(w)])
    watched(w, "2026-09-10T08:00:00Z")
    monkeypatch.setattr(vr, "MAX_READ_ROWS", 1)
    dl.process(w["db"], SEND)
    assert box == [] and (ledger(w)[0]["status"], ledger(w)[0]["reason"]) == ("failed", "viewing_too_large")


def test_the_retry_takes_the_viewing_rows_only_for_whoever_may_read_them(w, box):  # noqa: F811
    dana = admin(w)
    set_email(w["db"], dana, None)
    turn_on(w, [dana], email=True)
    assert put(w, {"enabled": True}).status_code == 200
    _fake_enabled_at(w, "2026-09-15T00:00:00Z")
    dl.process(w["db"], SEND)
    assert [r["reason"] for r in ledger(w) if r["recipient_key"].startswith("viewing:")] == ["no_address"]
    set_email(w["db"], dana, "dana@example.com")
    bind(w["c"], w["settings"], "sam", "site_admin", "installation", "*")
    assert post(w, "retry", {"month": "2026-09"}, "sam").json()["queued"] == 0
    r = post(w, "retry", {"month": "2026-09"})
    assert r.status_code == 200 and r.json()["queued"] == 1
    dl.process(w["db"], NOW + 60)
    assert box[-1].to == "dana@example.com"


# ---------------------------------------------------------------- the test send, the trail

def test_the_test_goes_to_the_caller_only_and_is_kept_apart(w, box):  # noqa: F811
    switch(w["db"], ic.SW_REPORT)
    r = post(w, "test", {"to": "me", "document": "viewing"})
    assert r.status_code == 422 and r.json()["code"] == "no_address"
    set_email(w["db"], "dev-joni", "joni@example.com")
    key = w["c"].get(URL).json()["addresses"][0]["key"]
    assert post(w, "test", {"to": key, "document": "viewing"}).status_code == 422, "never to a shared notification address"
    ne.reset_state()
    r = post(w, "test", {"to": "me", "document": "viewing"})
    assert r.status_code == 200 and r.json()["status"] == "sent" and r.json()["attached"] is True and r.json()["month"] == "2026-09" and r.json()["to"] == "j***@example.com"
    assert [m.to for m in box] == ["joni@example.com"] and "[בדיקה]" in box[0].r.subject and ledger(w) == []
    got = w["c"].get(URL).json()
    assert got["viewing"]["last_test"]["status"] == "sent" and got["last_test"] is None


def test_every_mail_sent_is_in_the_audit_without_a_name_or_an_address(w, box):  # noqa: F811
    dana = admin(w)
    watched(w, "2026-09-10T08:00:00Z")
    turn_on(w, [dana])
    dl.process(w["db"], SEND)
    rows = audit_rows(w["db"], "reports.viewing.mail")
    assert len(rows) == 1
    body = json.dumps(dict(rows[0]), ensure_ascii=False, default=str)
    assert dana in body and "2026-09-01" in body and "@" not in body and "joni" not in body
    trail = json.dumps([dict(r) for r in audit_rows(w["db"], "reports.building.delivery.update")], ensure_ascii=False, default=str)
    assert "viewing" in trail and "dana@example.com" not in trail
