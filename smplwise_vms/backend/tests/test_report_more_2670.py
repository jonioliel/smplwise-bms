"""REPORT-MORE-2670: the follow-up items of the two reviews of the monthly report's availability section, and the camera scope of its
"cameras" and "availability" sections.

1. The camera scope (REPORTS-SCOPE-2660 question 2, recommendation (a)): a reader from whom a deny takes a camera away no longer reads that
   camera's name, faults and availability in the "camera and recording health" and the "camera and recorder availability" sections - the
   preview, the PDF, its fallback, the summary line of the e-mail and WhatsApp. The rule of the recording section: filter, count, never name.
   Every total is over the cameras shown; one sentence says how many are not shown; a reader with no camera left does not get the section
   (`not_permitted`). Which deny counts: the section's own permission (`events.read`) or the report's (`reports.building`).
2. Review F5: the days in the section's notes ("measured from", the day of the update) are the site's local days, not UTC days.
3. Review F6: the line about rows of before the update shows only when such a row changed a camera's number.
4. Review R1-4: with the recorder alerts off, a recorder whose outage was still counted (the first recorder's `nvr.offline`, a row of the
   days the alert was on) has its row, so the page says whose outage it was.
5. Review R1-5: the note's waiting time of a recorder knows the first recorder's own alert (`nvr.offline`).
6. Review R1-6: a camera never changes its recorder (a moved camera is a new row of the new recorder) - pinned, so the report's rule
   "a camera counts with the recorder it belongs to" stays right.

Synthetic data only; no device, no network, no mail server."""
from __future__ import annotations

import html
import json
import re
from pathlib import Path

import pytest
from conftest import as_user
from test_recording_certificate_2650 import DEC1, _clean, clock, w  # noqa: F401 - the certificate's world (three cameras of the first recorder)
from test_report_uptime_2650 import DAY, alert, build, db, pct, recorder, rows, upgraded  # noqa: F401 - the availability tests' world
from test_reports_access_2660 import _deny, _role
from test_reports_scope_2660 import CASES, HIDES, site, take_away  # noqa: F401

from smplwise.db import set_setting
from smplwise.services import building_report as br
from smplwise.services import building_report_extra as extra
from smplwise.services import building_report_pdf as bpdf
from smplwise.services import insights_common as ic
from smplwise.services import insights_access as ia
from smplwise.services import insights_delivery as dl
from smplwise.services import notify
from smplwise.services import recorder_health as rh
from smplwise.services.notify_visibility import principal_of

API = "/api/v1"
SECTIONS = "summary,cameras,uptime"


# ================================================================ 1. the camera scope of the cameras and availability sections

def _november_faults(w) -> None:  # noqa: F811
    """November 2026: חניון (taken away in the cases) offline for two hours and one picture fault; לובי offline for one hour. The whole month
    is kept (retention 90 days)."""
    with w.db.connection() as conn:
        conn.execute("UPDATE notify_settings SET retention_days = 90 WHERE id = 1")
        alert(conn, "camera.offline", w.cams["חניון"], "2026-11-10T08:00:00Z", "2026-11-10T10:00:00Z")
        alert(conn, "camera.offline", w.cams["לובי"], "2026-11-11T08:00:00Z", "2026-11-11T09:00:00Z")
        conn.execute("INSERT INTO notifications(id, source, category, severity, subject_kind, subject_id, title, params_json, dedupe_key, first_at, last_at, created_at, state, "
                     "resolved_at, resolution) VALUES ('n-img', 'camera.image', 'device_faults', 'alert', 'camera', ?, 't', '{}', 'camera.image:x', ?, ?, ?, 'resolved', ?, "
                     "'condition_ended')", (w.cams["חניון"], "2026-11-12T08:00:00Z", "2026-11-12T08:00:00Z", "2026-11-12T08:00:00Z", "2026-11-12T08:30:00Z"))


def _preview(w, who: dict[str, str] | None = None, lang: str = "he") -> dict:  # noqa: F811
    r = w.c.get(f"{API}/reports/building/preview", params={"month": "2026-11", "sections": SECTIONS, "lang": lang}, headers=who or {})
    assert r.status_code == 200, r.text
    return r.json()


def _outputs(m: dict) -> dict[str, str]:
    """Everything the report prints from one model: the PDF's HTML, the fallback's lines, the mail, the WhatsApp text, the summary."""
    mail = dl.email_message(m)
    return {"pdf": html.unescape(br.html_of(m)), "plain": "\n".join(t for t, _ in br.plain_lines(m)), "mail": mail.text, "mail html": html.unescape(mail.html),
            "whatsapp": dl.whatsapp_text(m), "summary": json.dumps(m["data"]["summary"], ensure_ascii=False)}


@pytest.mark.parametrize("case", CASES)
@pytest.mark.parametrize("lang", ["he", "en"])
def test_the_availability_section_leaves_out_a_camera_taken_away_and_says_how_many(site, case, lang):  # noqa: F811
    w = site  # noqa: F811 - the world of the `site` fixture
    _november_faults(w)
    full = _preview(w, lang=lang)["data"]["uptime"]
    assert set(rows(full)) == {"חניון", "לובי"} and full["cameras"] == 3 and full["hidden"] == 0
    take_away(w, case)
    got = _preview(w, as_user("dana"), lang=lang)
    u = got["data"]["uptime"]
    if not HIDES[case]:
        assert u == full, "a reader without a deny reads exactly what he read before"
        return
    assert set(rows(u)) == {"לובי"} and u["cameras"] == 2 and u["full"] == 1 and u["hidden"] == 1
    assert u["outages"] == 1 and u["down_min"] == 60, "every total is over the cameras shown: the two hours of the camera not shown are not in it"
    assert u["avg_pct"] == round((100 + pct(60)) / 2, 2)
    L = br.LABELS[lang]
    for name, text in _outputs(got).items():
        assert "חניון" not in text, f"{name}: the camera taken away is never named"
        assert L["s_rec_hidden"].format(n=1) in text or L["rec_hidden"].format(n=1) in text, f"{name}: says how many are not shown"
    for name in ("pdf", "plain"):
        assert L["rec_hidden"].format(n=1) in _outputs(got)[name], name


@pytest.mark.parametrize("case", CASES)
@pytest.mark.parametrize("lang", ["he", "en"])
def test_the_faults_section_leaves_out_a_camera_taken_away_and_says_how_many(site, case, lang):  # noqa: F811
    w = site  # noqa: F811 - the world of the `site` fixture
    _november_faults(w)
    full = _preview(w, lang=lang)["data"]["cameras"]
    assert {x["name"] for x in full["top"]} == {"חניון", "לובי"} and full["events"] == 3 and full["hidden"] == 0
    take_away(w, case)
    got = _preview(w, as_user("dana"), lang=lang)
    c = got["data"]["cameras"]
    if not HIDES[case]:
        assert c == full
        return
    assert [x["name"] for x in c["top"]] == ["לובי"] and c["events"] == 1 and c["minutes"] == 60 and c["watched"] == 2 and c["hidden"] == 1
    L = br.LABELS[lang]
    for name, text in _outputs(got).items():
        assert "חניון" not in text, f"{name}: the camera taken away is never named"
        assert L["s_rec_hidden"].format(n=1) in text or L["rec_hidden"].format(n=1) in text, f"{name}: says how many are not shown"


def test_a_recorders_outage_stays_and_is_counted_once_for_the_cameras_shown(site):  # noqa: F811
    """A recorder is not a camera: its row and its outage stay. Its cameras taken away are not counted, the others lose its time as before."""
    w = site  # noqa: F811 - the world of the `site` fixture
    _november_faults(w)
    with w.db.connection() as conn:
        rid = w.rec[w.cams["לובי"]]
        # the world's recorder is made when its app starts (the wall clock); its cameras are dated January - so is it, as on a site
        # (a recorder added after the month is not listed: REPORT-UPTIME-2650)
        conn.execute("UPDATE recorders SET created_at = '2026-01-01T00:00:00Z' WHERE id = ?", (rid,))
        alert(conn, "recorder.unreachable", rid, "2026-11-20T08:00:00Z", "2026-11-20T11:00:00Z")
    take_away(w, "floor")
    got = _preview(w, as_user("dana"))
    u, c = got["data"]["uptime"], got["data"]["cameras"]
    assert {r["name"]: r["down_min"] for r in u["lowest"]} == {"לובי": 240, "כניסה": 180} and u["hidden"] == 1
    assert u["outages"] == 2 and [r["down_min"] for r in u["recorders"]] == [180], "the camera's own fault and the recorder's, once"
    assert {(x["name"], x["count"]) for x in c["top"]} == {("לובי", 1), (None, 1)} and c["events"] == 2


def test_every_camera_taken_away_leaves_both_sections_out_for_lack_of_permission(site):  # noqa: F811
    w = site  # noqa: F811 - the world of the `site` fixture
    _november_faults(w)
    _deny(w, "dana", "site_admin", "site", w.places["site"])
    _deny(w, "dana", "site_admin", "camera", w.cams["כניסה"])
    got = _preview(w, as_user("dana"))
    for s in ("cameras", "uptime"):
        assert s not in got["data"] and {"section": s, "reason": "not_permitted"} in got["omitted"], s
    assert not {"לובי", "חניון", "כניסה"} & set(re.findall(r"[֐-׿]+", json.dumps(got, ensure_ascii=False)))
    assert {"section": "cameras", "reason": "not_permitted"} in br.listed_omitted(got), "named with its reason, never 'nothing to report'"


def test_a_deny_of_the_sections_own_permission_counts_and_a_deny_of_another_does_not(site):  # noqa: F811
    w = site  # noqa: F811 - the world of the `site` fixture
    _november_faults(w)
    _role(w, "events_only", "events.read")
    _role(w, "devices_only", "devices.read")
    _deny(w, "dana", "devices_only", "floor", w.places["f2"])
    assert _preview(w, as_user("dana"))["data"]["uptime"]["hidden"] == 0
    _deny(w, "dana", "events_only", "floor", w.places["f2"])
    got = _preview(w, as_user("dana"))
    assert got["data"]["uptime"]["hidden"] == 1 and got["data"]["cameras"]["hidden"] == 1
    with w.db.connection(mode="read") as conn:
        args = ia.build_args(conn, principal_of(conn, "dev-dana"))
    assert args["hidden_cameras"] == frozenset(), "the recording section keeps its own rule (the report's permission)"
    assert args["hidden_event_cameras"] == {w.cams["חניון"]}


@pytest.mark.parametrize("lang", ["he", "en"])
def test_a_month_without_an_outage_on_the_cameras_shown_says_so_of_the_cameras_shown(site, lang):  # noqa: F811
    w = site  # noqa: F811 - the world of the `site` fixture
    with w.db.connection() as conn:
        conn.execute("UPDATE notify_settings SET retention_days = 90 WHERE id = 1")
        alert(conn, "camera.offline", w.cams["חניון"], "2026-11-10T08:00:00Z", "2026-11-10T10:00:00Z")  # the only outage: of the camera taken away
    take_away(w, "camera")
    got = _preview(w, as_user("dana"), lang=lang)
    u, L = got["data"]["uptime"], extra.LABELS_EXTRA[lang]
    assert extra.all_up(u) and extra.all_up_text(u, lang) == L["up_all_full_shown"]
    text = _outputs(got)
    for name in ("pdf", "plain"):
        assert L["up_all_full_shown"] in text[name] and L["up_all_full"] not in text[name], f"{name}: never 'every camera' while one is not shown"
    assert L["no_camera_faults_shown"] in text["pdf"] and L["no_camera_faults"] not in text["pdf"]


def test_the_pdf_audit_row_counts_the_cameras_left_out_of_these_sections_too(site):  # noqa: F811
    w = site  # noqa: F811 - the world of the `site` fixture
    _november_faults(w)
    take_away(w, "camera")
    bpdf.set_renderer(lambda model: b"%PDF-1.4 fake")
    try:
        r = w.c.get(f"{API}/reports/building.pdf", params={"month": "2026-11", "sections": SECTIONS}, headers=as_user("dana"))
        assert r.status_code == 200, r.text
    finally:
        bpdf.set_renderer(None)
    with w.db.connection(mode="read") as conn:
        row = conn.execute("SELECT details_json FROM audit_log WHERE action = 'reports.building.pdf' ORDER BY id DESC LIMIT 1").fetchone()
    assert json.loads(row["details_json"])["hidden_cameras"] == 1 and w.cams["חניון"] not in row["details_json"]


def test_the_scheduled_mail_is_made_with_the_same_scope(site):  # noqa: F811
    w = site  # noqa: F811 - the world of the `site` fixture
    _november_faults(w)
    take_away(w, "camera")
    with w.db.connection(mode="read") as conn:
        who = principal_of(conn, "dev-dana")
        m = br.build(conn, who, ["summary", "cameras", "uptime"], "2026-11", "he", DEC1.timestamp(), **ia.build_args(conn, who))
    assert m["data"]["uptime"]["hidden"] == 1 and "חניון" not in dl.email_message(m).text and "חניון" not in dl.whatsapp_text(m)


# ================================================================ 2. review F5: the site's local day

@pytest.mark.parametrize("lang", ["he", "en"])
def test_the_day_of_the_update_is_the_sites_local_day(db, lang):  # noqa: F811
    """01:30 in Israel on 15.09 is 22:30 UTC on 14.09: the note names the 15th, in the PDF and its fallback (the preview: `upgrade_day`)."""
    note = extra.LABELS_EXTRA[lang]["up_old_note"].format(d="15.09.2026")
    with db.connection() as conn:
        recorder(conn, "nvr-3", "מקליט ג", 1)
        alert(conn, "recorder.unreachable", "nvr-3", "2026-09-11T08:00:00Z", "2026-09-11T08:03:00Z")  # a short silence of before: left out
        upgraded(conn, "2026-09-14T22:30:00Z")
        m = build(conn, lang)
    u = m["data"]["uptime"]
    assert u["spared"] == 1 and u["upgrade_day"] == "2026-09-15"
    assert extra.old_note(u, lang) == note
    assert note in html.unescape(br.html_of(m)) and note in "\n".join(t for t, _ in br.plain_lines(m))


@pytest.mark.parametrize("lang", ["he", "en"])
def test_the_day_the_measurement_began_is_the_sites_local_day(db, lang):  # noqa: F811
    """Kept for 30 days and made at 22:30 UTC on 12.10 (01:30 on 13.10 in Israel): measured from 22:30 UTC on 12.09 - the 13th there."""
    L = extra.LABELS_EXTRA[lang]
    with db.connection() as conn:
        recorder(conn, "nvr-2", "מקליט ב", 1)
        conn.execute("UPDATE notify_settings SET retention_days = 30 WHERE id = 1")
        m = br.build(conn, None, ["summary", "uptime"], "2026-09", lang, ic.ts_of("2026-10-12T22:30:00Z"), allowed=lambda s: None)
    u = m["data"]["uptime"]
    assert u["measured_from"] == "2026-09-12T22:30:00Z" and u["measured_from_day"] == "2026-09-13"
    assert extra.measured_note(u, lang) == L["up_from"].format(d="13.09.2026")
    assert extra.all_up_text(u, lang) == L["up_all_full_from"].format(d="13.09.2026")
    page = html.unescape(br.html_of(m))
    assert "13.09.2026" in page and "12.09.2026" not in page


def test_a_model_stored_by_an_older_version_still_names_its_day(db):  # noqa: F811
    u = {"measured_from": "2026-09-12T05:00:00Z", "spared": 1, "upgrade_at": "2026-09-15T10:00:00Z", "wait_min": {"camera": 2, "recorder": 5}}
    assert "12.09.2026" in extra.measured_note(u, "en") and "15.09.2026" in extra.old_note(u, "en")


# ================================================================ 3. review F6: the line shows only when a row changed a number

def test_a_row_of_before_that_changed_no_number_does_not_switch_the_line_on(db):  # noqa: F811
    with db.connection() as conn:
        recorder(conn, "nvr-2", "מקליט ב", 2)
        recorder(conn, "nvr-3", "מקליט ג", 1)
        conn.execute("UPDATE cameras SET created_at = '2026-09-20T00:00:00Z' WHERE id = 'nvr-3-c1'")
        alert(conn, "recorder.unreachable", "nvr-2", "2026-09-10T08:00:00Z", "2026-09-10T18:00:00Z")  # a real outage of ten hours: counted
        alert(conn, "recorder.unreachable", "nvr-2", "2026-09-10T12:00:00Z", "2026-09-10T12:03:00Z", severity="info")  # inside that outage
        alert(conn, "recorder.unreachable", "nvr-3", "2026-09-11T08:00:00Z", "2026-09-11T08:03:00Z")  # before its camera was added
        upgraded(conn)
        quiet = build(conn)
        alert(conn, "recorder.unreachable", "nvr-2", "2026-09-12T08:00:00Z", "2026-09-12T08:04:00Z")  # one that did change a number
        changed = build(conn)
    assert quiet["data"]["uptime"]["spared"] == 0 and extra.old_note(quiet["data"]["uptime"], "he") == ""
    assert rows(quiet["data"]["uptime"])["מקליט ב 1"]["down_min"] == 600, "the outage is counted as before"
    assert changed["data"]["uptime"]["spared"] == 1 and extra.old_note(changed["data"]["uptime"], "he")


# ================================================================ 4. review R1-4: whose outage it was, also with the recorder alerts off

def _recorders_off(conn) -> None:
    notify.policies.get_policy(conn, "recorder.unreachable")
    conn.execute("UPDATE notify_policies SET enabled = 0 WHERE source = 'recorder.unreachable'")


@pytest.mark.parametrize("lang", ["he", "en"])
def test_with_the_recorder_alerts_off_a_recorder_whose_outage_counts_has_its_row(db, lang):  # noqa: F811
    with db.connection() as conn:
        recorder(conn, "nvr-1", "מקליט א", 2)
        recorder(conn, "nvr-2", "מקליט ב", 1)
        recorder(conn, "nvr-3", "מקליט ג", 1)
        alert(conn, "nvr.offline", "nvr", "2026-09-03T08:00:00Z", "2026-09-03T10:00:00Z")  # the first recorder's own alert: its own policy
        alert(conn, "recorder.unreachable", "nvr-2", "2026-09-02T08:00:00Z", "2026-09-02T09:00:00Z")  # told while the alert was still on
        _recorders_off(conn)
        m = build(conn, lang)
    u = m["data"]["uptime"]
    assert u["wait_min"]["recorder"] is None
    assert {r["name"]: r["down_min"] for r in u["recorders"]} == {"מקליט א": 120, "מקליט ב": 60}, "a recorder with a counted outage, and only such"
    assert {n: r["down_min"] for n, r in rows(u).items()} == {"מקליט א 1": 120, "מקליט א 2": 120, "מקליט ב 1": 60}
    assert u["outages"] == 2
    page, fallback = html.unescape(br.html_of(m)), "\n".join(t for t, _ in br.plain_lines(m))
    for text in (page, fallback):
        assert "מקליט א" in text and "מקליט ב" in text and "מקליט ג" not in text


# ================================================================ 5. review R1-5: the first recorder's own waiting time

def note_of(m: dict) -> str:
    return extra.up_note(m["data"]["uptime"], m["lang"])


def test_the_first_recorders_own_alert_is_in_the_recorders_waiting_time(db):  # noqa: F811
    """The first recorder is told by `nvr.offline` after its own delay (120 s by default) or by `recorder.unreachable` after
    offline_after_min (5 minutes), whichever comes first; the other recorders by the second only."""
    with db.connection() as conn:
        recorder(conn, "nvr-1", "מקליט א", 1)
        recorder(conn, "nvr-2", "מקליט ב", 1)
        he, en = build(conn, "he"), build(conn, "en")
        assert he["data"]["uptime"]["wait_min"] == {"camera": 2, "recorder": 5, "recorder_low": 2}
        assert "ו־2 עד 5 דק׳ למקליט" in note_of(he) and "and 2 to 5 min for a recorder" in note_of(en)
        notify.policies.get_policy(conn, "nvr.offline")
        conn.execute("UPDATE notify_policies SET after_s = 600 WHERE source = 'nvr.offline'")  # later than the other alert: it never tells first
        assert build(conn)["data"]["uptime"]["wait_min"] == {"camera": 2, "recorder": 5}
        conn.execute("UPDATE notify_policies SET after_s = 60, enabled = 0 WHERE source = 'nvr.offline'")  # switched off: not in it
        assert build(conn)["data"]["uptime"]["wait_min"] == {"camera": 2, "recorder": 5}
        conn.execute("UPDATE notify_policies SET enabled = 1 WHERE source = 'nvr.offline'")
        set_setting(conn, rh.SETTING_KEY, json.dumps({"offline_after_min": 12}))
        assert build(conn)["data"]["uptime"]["wait_min"] == {"camera": 2, "recorder": 12, "recorder_low": 1}
        conn.execute("UPDATE recorders SET enabled = 0 WHERE id = 'nvr-2'")  # the first recorder alone: one number
        only = build(conn, "en")
        assert only["data"]["uptime"]["wait_min"] == {"camera": 2, "recorder": 1}
        assert "and 1 min for a recorder" in note_of(only)


def test_without_the_first_recorder_its_alert_is_not_in_the_note(db):  # noqa: F811
    with db.connection() as conn:
        recorder(conn, "nvr-2", "מקליט ב", 1)
        assert build(conn)["data"]["uptime"]["wait_min"] == {"camera": 2, "recorder": 5}


# ================================================================ 6. review R1-6: a camera keeps its recorder

def test_a_camera_moved_to_another_recorder_is_a_new_camera_that_counts_from_its_own_day(db):  # noqa: F811
    """The report counts a camera with the recorder it belongs to now. That is right because no path changes a camera's recorder: a camera
    connected to another recorder is found there as a new row (autosync keys a camera by its recorder and channel), with its own day."""
    with db.connection() as conn:
        recorder(conn, "nvr-2", "מקליט ב", 1)
        recorder(conn, "nvr-3", "מקליט ג", 0)
        conn.execute("INSERT INTO cameras(id, recorder_id, channel, alias, enabled, created_at, updated_at) VALUES ('moved', 'nvr-3', 1, 'מקליט ג 1', 1, "
                     "'2026-09-15T00:00:00Z', '2026-09-15T00:00:00Z')")
        conn.execute("UPDATE cameras SET enabled = 0 WHERE id = 'nvr-2-c1'")  # the old row, left behind
        alert(conn, "recorder.unreachable", "nvr-3", "2026-09-05T08:00:00Z", "2026-09-05T18:00:00Z")  # before the camera came to it
        alert(conn, "recorder.unreachable", "nvr-3", "2026-09-20T08:00:00Z", "2026-09-20T09:00:00Z")
        u = build(conn)["data"]["uptime"]
    assert {n: r["down_min"] for n, r in rows(u).items()} == {"מקליט ג 1": 60}, "only the new recorder's outage of after its own day"


def test_no_path_changes_the_recorder_of_a_camera_row():
    root = Path(__file__).resolve().parents[1] / "smplwise"
    pattern = re.compile(r"""UPDATE\s+cameras\s+SET\s+(?:(?!\bWHERE\b|;|["']).)*?\brecorder_id\s*=""", re.I | re.S)  # inside one SET list
    found = [p.relative_to(root).as_posix() for p in root.rglob("*") if p.suffix in (".py", ".sql") and pattern.search(p.read_text(encoding="utf-8"))]
    assert found == [], "a camera that changes its recorder needs the report to keep its history (review R1-6)"


# ================================================================ the preview's words are the document's words

def test_the_preview_says_the_new_lines_in_the_same_words():
    front = Path(__file__).resolve().parents[3] / "frontend" / "src" / "i18n"
    for lang, path in (("he", front / "insights.ts"), ("en", front / "lang" / "en" / "i18n" / "insights.ts")):
        text = path.read_text(encoding="utf-8")
        for ts_key, key in (("upAllFullShown", "up_all_full_shown"), ("upAllFullShownFrom", "up_all_full_shown_from"), ("upRange", "up_range")):
            m = re.search(rf"""^  {ts_key}: (['"])(.*)\1,$""", text, re.M)
            assert m and m.group(2) == extra.LABELS_EXTRA[lang][key], (lang, ts_key)
        m = re.search(r"""^  recHidden: (['"])(.*)\1,$""", text, re.M)
        assert m and m.group(2) == br.LABELS[lang]["rec_hidden"], (lang, "recHidden")
