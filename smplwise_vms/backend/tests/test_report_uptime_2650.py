"""REPORT-UPTIME-2650: the availability section of the monthly building report says what nobody could see.

A recorder that is down gets ONE alert and its cameras get none (RECORDER-DOWN-2641: one alert per fault), so before this row the report
showed those cameras at 100 % while nobody could see or record them. Here: a camera loses the time of its recorder's outage too, merged
with its own (nothing counted twice), while the outage stays one outage in the count; an outage of the first recorder told by `nvr.offline`
(before 2.64.1), by both alerts, or by one that the upgrade closed as superseded is one outage from its start to its end; a quiet notice
that says "its video was checked and plays" takes nothing from the cameras; the note names the waiting times that are set. The same
numbers stand in the PDF, the preview's data, the e-mail, the WhatsApp text and the fallback engine. Synthetic data only; no device, no
network, no mail server."""
from __future__ import annotations

import html
import json
import re
from pathlib import Path

import pytest
from insight215_fixtures import NOW

from smplwise.db import Database, set_setting
from smplwise.services import building_report as br
from smplwise.services import building_report_extra as extra
from smplwise.services import insights_common as ic
from smplwise.services import insights_delivery as dl
from smplwise.services import notify
from smplwise.services import recorder_health as rh
from smplwise.sysnote import note as sysnote
from smplwise.sysnote import pack

CREATED = "2026-01-01T00:00:00Z"
MONTH_MIN = 30 * 24 * 60  # September 2026, local midnight to local midnight
DAY = 24 * 60


@pytest.fixture()
def db(settings):
    d = Database(settings.db_path)
    d.migrate()
    with d.connection() as conn:
        conn.execute("UPDATE notify_settings SET retention_days = 90 WHERE id = 1")  # the whole month is still kept
    return d


def recorder(conn, rid: str, name: str, cameras: int = 0) -> None:
    conn.execute("INSERT INTO recorders(id, name, created_at, enabled) VALUES (?, ?, ?, 1) ON CONFLICT(id) DO UPDATE SET name = excluded.name, created_at = excluded.created_at, enabled = 1",
                 (rid, name, CREATED))
    for i in range(1, cameras + 1):
        conn.execute("INSERT INTO cameras(id, recorder_id, channel, alias, enabled, created_at, updated_at) VALUES (?, ?, ?, ?, 1, ?, ?)",
                     (f"{rid}-c{i}", rid, i, f"{name} {i}", CREATED, CREATED))


def alert(conn, source: str, subject: str, first: str, resolved: str | None, *, severity: str = "critical", resolution: str = "condition_ended", detail=None) -> None:
    params = {"name": "x"} if detail is None else {"name": "x", "detail": str(detail), "_i18n": {"keys": {"detail": pack(detail)}}}
    conn.execute("INSERT INTO notifications(id, source, category, severity, subject_kind, subject_id, title, params_json, dedupe_key, first_at, last_at, created_at, state, resolved_at, resolution) "
                 "VALUES (?, ?, 'device_faults', ?, ?, ?, 't', ?, ?, ?, ?, ?, ?, ?, ?)",
                 (f"n-{source}-{subject}-{first}", source, severity, "camera" if source == "camera.offline" else "system", subject, json.dumps(params, ensure_ascii=False),
                  f"{source}:{subject}:{first}", first, first, first, "resolved" if resolved else "open", resolved, resolution if resolved else None))


def build(conn, lang: str = "he", sections=("summary", "uptime")) -> dict:
    return br.build(conn, None, list(sections), "2026-09", lang, NOW, allowed=lambda s: None)


def rows(u: dict, key: str = "lowest") -> dict[str, dict]:
    return {r["name"]: r for r in u[key]}


def pct(lost_min: float) -> float:
    return round(100 * (1 - lost_min / MONTH_MIN), 2)


# ---------------------------------------------------------------- 1. a camera loses its recorder's outage

def three_recorders(conn) -> None:
    """Three recorders with four cameras each; the second one is down for two days."""
    for rid, name in (("nvr-1", "מקליט א"), ("nvr-2", "מקליט ב"), ("nvr-3", "מקליט ג")):
        recorder(conn, rid, name, 4)
    alert(conn, "recorder.unreachable", "nvr-2", "2026-09-10T08:00:00Z", "2026-09-12T08:00:00Z")


def test_three_recorders_one_down_for_two_days(db):
    with db.connection() as conn:
        three_recorders(conn)
        u = build(conn)["data"]["uptime"]
    low = rows(u)
    assert set(low) == {f"מקליט ב {i}" for i in range(1, 5)}, "the cameras of the recorder that was down, and only they"
    assert {(r["down_min"], r["pct"]) for r in low.values()} == {(2 * DAY, pct(2 * DAY))}
    assert u["cameras"] == 12 and u["full"] == 8
    assert u["avg_pct"] == round((8 * 100 + 4 * pct(2 * DAY)) / 12, 2)
    recs = rows(u, "recorders")
    assert recs["מקליט ב"]["down_min"] == 2 * DAY and recs["מקליט ב"]["pct"] == pct(2 * DAY)
    assert recs["מקליט א"]["pct"] == recs["מקליט ג"]["pct"] == 100
    assert u["outages"] == 1, "one fault, one outage - not one for every camera"


def test_a_cameras_own_outage_inside_its_recorders_is_not_counted_twice(db):
    with db.connection() as conn:
        recorder(conn, "nvr-2", "מקליט ב", 3)
        alert(conn, "recorder.unreachable", "nvr-2", "2026-09-10T08:00:00Z", "2026-09-10T18:00:00Z")  # 10 h
        alert(conn, "camera.offline", "nvr-2-c1", "2026-09-10T10:00:00Z", "2026-09-10T12:00:00Z")     # inside it
        alert(conn, "camera.offline", "nvr-2-c2", "2026-09-10T06:00:00Z", "2026-09-10T09:00:00Z")     # 2 h before it, 1 h in it
        u = build(conn)["data"]["uptime"]
    low = rows(u)
    assert low["מקליט ב 1"]["down_min"] == 600 and low["מקליט ב 2"]["down_min"] == 720 and low["מקליט ב 3"]["down_min"] == 600
    assert u["outages"] == 3, "the two faults of the cameras and the one of the recorder"


def test_a_camera_added_during_the_outage_loses_only_its_own_days(db):
    with db.connection() as conn:
        recorder(conn, "nvr-2", "מקליט ב", 1)
        conn.execute("UPDATE cameras SET created_at = '2026-09-11T08:00:00Z' WHERE id = 'nvr-2-c1'")
        alert(conn, "recorder.unreachable", "nvr-2", "2026-09-10T08:00:00Z", "2026-09-12T08:00:00Z")
        m = build(conn)
    row = rows(m["data"]["uptime"])["מקליט ב 1"]
    period = (m["to"] - ic.ts_of("2026-09-11T08:00:00Z")) / 60
    assert row["down_min"] == DAY and row["pct"] == round(100 * (1 - DAY / period), 2)


def test_an_outage_that_is_still_open_reaches_the_end_of_the_month(db):
    with db.connection() as conn:
        recorder(conn, "nvr-2", "מקליט ב", 1)
        alert(conn, "recorder.unreachable", "nvr-2", "2026-09-28T21:00:00Z", None)
        u = build(conn)["data"]["uptime"]
    assert rows(u)["מקליט ב 1"]["down_min"] == 2 * DAY and u["outages"] == 1


def test_a_recorder_whose_video_was_checked_and_plays_takes_nothing_from_its_cameras(db):
    """2.64.1: the API is silent, a check of Arx got a picture - a quiet notice with its own sentence. Only that proof counts: a quiet notice
    of an older version (no check stood behind it) is an outage like any other."""
    plays, old = sysnote("recorder.err.api_ok"), sysnote("recorder.err.source_unavailable")
    with db.connection() as conn:
        recorder(conn, "nvr-2", "מקליט ב", 1)
        recorder(conn, "nvr-3", "מקליט ג", 1)
        alert(conn, "recorder.unreachable", "nvr-2", "2026-09-10T08:00:00Z", "2026-09-10T18:00:00Z", severity="info", detail=plays)
        alert(conn, "recorder.unreachable", "nvr-3", "2026-09-10T08:00:00Z", "2026-09-10T18:00:00Z", severity="info", detail=old)
        u = build(conn)["data"]["uptime"]
    assert set(rows(u)) == {"מקליט ג 1"} and rows(u)["מקליט ג 1"]["down_min"] == 600
    assert rows(u, "recorders")["מקליט ב"]["down_min"] == 600, "the recorder itself did not answer"


def test_an_alert_that_once_said_no_video_counts_though_the_video_came_back(db):
    """The severity of a row never goes down: a row above `info` was, for a part of its time, a recorder without video."""
    with db.connection() as conn:
        recorder(conn, "nvr-2", "מקליט ב", 1)
        alert(conn, "recorder.unreachable", "nvr-2", "2026-09-10T08:00:00Z", "2026-09-10T18:00:00Z", severity="critical", detail=sysnote("recorder.err.api_ok"))
        u = build(conn)["data"]["uptime"]
    assert rows(u)["מקליט ב 1"]["down_min"] == 600


# ---------------------------------------------------------------- 2. the first recorder: nvr.offline, both alerts, the upgrade

TOLD = [
    # (source, subject, first, resolved, severity, resolution)
    pytest.param([("nvr.offline", "nvr", "2026-09-10T08:00:00Z", "2026-09-12T08:00:00Z", "critical", "condition_ended")], id="by nvr.offline alone"),
    pytest.param([("recorder.unreachable", "nvr-1", "2026-09-10T08:00:00Z", "2026-09-12T08:00:00Z", "info", "condition_ended"),
                  ("nvr.offline", "nvr", "2026-09-10T10:40:00Z", "2026-09-12T08:00:00Z", "critical", "condition_ended")], id="by both"),
    pytest.param([("recorder.unreachable", "nvr-1", "2026-09-10T08:00:00Z", "2026-09-11T09:00:00Z", "info", "superseded"),
                  ("nvr.offline", "nvr", "2026-09-10T08:00:00Z", "2026-09-12T08:00:00Z", "critical", "condition_ended")], id="the named row closed at the upgrade"),
    pytest.param([("nvr.offline", "nvr", "2026-09-10T10:40:00Z", "2026-09-11T09:00:00Z", "critical", "superseded"),
                  ("recorder.unreachable", "nvr-1", "2026-09-10T08:00:00Z", "2026-09-12T08:00:00Z", "critical", "condition_ended")], id="the nameless row closed at the upgrade"),
]


@pytest.mark.parametrize("told", TOLD)
def test_one_outage_of_the_first_recorder_however_it_was_told(db, told):
    with db.connection() as conn:
        recorder(conn, "nvr-1", "מקליט א", 2)
        recorder(conn, "nvr-2", "מקליט ב", 2)
        for source, subject, first, resolved, severity, resolution in told:
            alert(conn, source, subject, first, resolved, severity=severity, resolution=resolution)
        u = build(conn)["data"]["uptime"]
    main = rows(u, "recorders")["מקליט א"]
    assert (main["down_min"], main["outages"]) == (2 * DAY, 1)
    assert {n: r["down_min"] for n, r in rows(u).items()} == {"מקליט א 1": 2 * DAY, "מקליט א 2": 2 * DAY}
    assert u["outages"] == 1


def test_the_upgrade_itself_one_alert_then_the_report(db):
    """The real closing (`recorder_health.one_alert`), not a row written by hand: the double alert of 2.63.2, the upgrade a day later, the
    recorder back after two days."""
    with db.connection() as conn:
        recorder(conn, "nvr-1", "מקליט א", 1)
        alert(conn, "recorder.unreachable", "nvr-1", "2026-09-10T08:00:00Z", None, severity="info")
        alert(conn, "nvr.offline", "nvr", "2026-09-10T10:40:00Z", None)
        rh.one_alert(conn)
        left = [r["source"] for r in conn.execute("SELECT source FROM notifications WHERE state != 'resolved'").fetchall()]
        assert left == ["nvr.offline"], "the more severe row stays (RECORDER-DOWN-2641)"
        conn.execute("UPDATE notifications SET resolved_at = '2026-09-11T09:00:00Z' WHERE resolution = 'superseded'")
        conn.execute("UPDATE notifications SET state = 'resolved', resolution = 'condition_ended', resolved_at = '2026-09-12T08:00:00Z' WHERE state != 'resolved'")
        u = build(conn)["data"]["uptime"]
    assert rows(u, "recorders")["מקליט א"]["down_min"] == 2 * DAY and rows(u)["מקליט א 1"]["down_min"] == 2 * DAY and u["outages"] == 1


def test_two_outages_of_the_first_recorder_are_two(db):
    with db.connection() as conn:
        recorder(conn, "nvr-1", "מקליט א", 1)
        alert(conn, "nvr.offline", "nvr", "2026-09-10T08:00:00Z", "2026-09-10T10:00:00Z")
        alert(conn, "recorder.unreachable", "nvr-1", "2026-09-20T08:00:00Z", "2026-09-20T11:00:00Z")
        u = build(conn)["data"]["uptime"]
    assert u["outages"] == 2 and rows(u)["מקליט א 1"]["down_min"] == 300 and rows(u)["מקליט א 1"]["outages"] == 2


# ---------------------------------------------------------------- 2b. the faults section reads the same outages

@pytest.mark.parametrize("told", TOLD)
def test_the_faults_section_counts_that_outage_once_too(db, told):
    """"Camera and recording health" read `camera.*` and `recorder.*` rows one by one: an outage told by `nvr.offline` was missing, and one
    whose named row the upgrade closed ended there."""
    with db.connection() as conn:
        recorder(conn, "nvr-1", "מקליט א", 2)
        for source, subject, first, resolved, severity, resolution in told:
            alert(conn, source, subject, first, resolved, severity=severity, resolution=resolution)
        m = build(conn, sections=("summary", "cameras", "uptime"))
    c = m["data"]["cameras"]
    assert (c["events"], c["minutes"]) == (1, 2 * DAY)
    assert c["top"] == [{"name": None, "count": 1, "minutes": 2 * DAY}], "a recorder's line has no camera name"
    assert m["data"]["uptime"]["outages"] == c["events"]


def test_the_faults_of_several_devices_stay_apart_and_the_other_alerts_are_counted_as_before(db):
    with db.connection() as conn:
        for rid, name in (("nvr-1", "מקליט א"), ("nvr-2", "מקליט ב")):
            recorder(conn, rid, name, 2)
        alert(conn, "nvr.offline", "nvr", "2026-09-10T08:00:00Z", "2026-09-10T10:00:00Z")            # 120, at the same time as
        alert(conn, "recorder.unreachable", "nvr-2", "2026-09-10T09:00:00Z", "2026-09-10T12:00:00Z")  # 180 of another recorder
        alert(conn, "camera.offline", "nvr-2-c1", "2026-09-11T08:00:00Z", "2026-09-11T08:30:00Z")     # 30
        alert(conn, "recorder.disk", "nvr-2", "2026-09-12T08:00:00Z", "2026-09-12T09:00:00Z")         # 60, not a disconnection
        m = build(conn, sections=("summary", "cameras", "uptime"))
        # a fault that ended before the month and one that began after it are not in it
        alert(conn, "nvr.offline", "nvr", "2026-08-10T08:00:00Z", "2026-08-10T10:00:00Z")
        alert(conn, "nvr.offline", "nvr", "2026-10-10T08:00:00Z", None)
        again = build(conn, sections=("cameras",))["data"]["cameras"]
    c = m["data"]["cameras"]
    assert (c["events"], c["minutes"]) == (4, 390)
    assert c["top"] == [{"name": None, "count": 3, "minutes": 360}, {"name": "מקליט ב 1", "count": 1, "minutes": 30}]
    assert m["data"]["uptime"]["outages"] == 3, "the disk is a fault, not an outage"
    assert again == c


@pytest.mark.parametrize("lang", ["he", "en"])
def test_the_faults_section_says_the_same_in_the_pdf_the_mail_and_the_fallback(db, lang):
    with db.connection() as conn:
        recorder(conn, "nvr-1", "מקליט א", 2)
        alert(conn, "nvr.offline", "nvr", "2026-09-10T08:00:00Z", "2026-09-10T10:00:00Z")
        m = build(conn, lang, sections=("summary", "cameras"))
    said = br.LABELS[lang]["s_cameras"].format(n=1, m=120)
    assert br.LABELS[lang]["no_camera_faults"] not in br.html_of(m)
    for name, text in (("mail", dl.email_message(m).text), ("whatsapp", dl.whatsapp_text(m)), ("fallback", "\n".join(t for t, _ in br.plain_lines(m)))):
        assert said in text, name


# ---------------------------------------------------------------- 3. the note says what is set

def note_of(m: dict) -> str:
    return extra.up_note(m["data"]["uptime"], m["lang"])


def test_the_note_names_the_waiting_times_that_are_set(db):
    with db.connection() as conn:
        three_recorders(conn)
        he, en = build(conn, "he"), build(conn, "en")
        assert he["data"]["uptime"]["wait_min"] == {"camera": 2, "recorder": 5}  # the defaults: the camera alert's 120 s, offline_after_min
        assert "2 דק׳ למצלמה" in note_of(he) and "5 דק׳ למקליט" in note_of(he) and "שתי דקות" not in note_of(he)
        assert "2 min for a camera" in note_of(en) and "5 min for a recorder" in note_of(en) and "two minutes" not in note_of(en)
        set_setting(conn, rh.SETTING_KEY, json.dumps({"offline_after_min": 12}))
        notify.policies.ensure_defaults(conn)  # (the rows are made when the policies are first read)
        assert conn.execute("UPDATE notify_policies SET after_s = 90 WHERE source = 'camera.offline'").rowcount == 1
        assert build(conn)["data"]["uptime"]["wait_min"] == {"camera": 1.5, "recorder": 12}
        conn.execute("UPDATE notify_policies SET after_s = 1800 WHERE source = 'recorder.unreachable'")  # the alert's own delay, when it is the longer one
        assert build(conn)["data"]["uptime"]["wait_min"]["recorder"] == 30


def test_with_the_recorder_alerts_off_the_note_says_the_cameras_numbers_miss_them(db):
    with db.connection() as conn:
        recorder(conn, "nvr-2", "מקליט ב", 1)
        notify.policies.get_policy(conn, "recorder.unreachable")
        conn.execute("UPDATE notify_policies SET enabled = 0 WHERE source = 'recorder.unreachable'")
        he, en = build(conn, "he"), build(conn, "en")
    assert he["data"]["uptime"]["recorders"] == [] and he["data"]["uptime"]["wait_min"] == {"camera": 2, "recorder": None}
    assert "התראות הניתוק של המקליטים כבויות" in note_of(he) and "The recorder disconnection alerts are off" in note_of(en)


# ---------------------------------------------------------------- 4. the same numbers everywhere

@pytest.mark.parametrize("lang", ["he", "en"])
def test_the_pdf_the_mail_the_whatsapp_text_and_the_fallback_say_the_same(db, lang):
    with db.connection() as conn:
        three_recorders(conn)
        m = build(conn, lang)
    u = m["data"]["uptime"]
    avg, cam, down = extra.pct_text(u["avg_pct"]), extra.pct_text(pct(2 * DAY)), br.dur_text(2 * DAY, lang)
    assert avg == "97.78%" and cam == "93.33%"
    page = br.html_of(m)
    assert avg in page and page.count(cam) >= 5 and down in page and html.escape(extra.up_note(u, lang)) in page  # four cameras and the recorder
    assert extra.LABELS_EXTRA[lang]["up_all_full"] not in page
    mail = dl.email_message(m)
    said = dl.whatsapp_text(m)
    fallback = "\n".join(t for t, _ in br.plain_lines(m))
    for name, text in (("mail text", mail.text), ("mail html", mail.html), ("whatsapp", said), ("fallback", fallback)):
        assert avg in text, name
    assert fallback.count(cam) == 5 and fallback.count(down) == 5 and extra.up_note(u, lang) in fallback


def test_the_preview_says_it_in_the_same_words():
    """The preview renders the same model (`wait_min`, `measured_from`) with its own pack: the two packs may not drift apart."""
    front = Path(__file__).resolve().parents[3] / "frontend" / "src" / "i18n"
    for lang, path in (("he", front / "insights.ts"), ("en", front / "lang" / "en" / "i18n" / "insights.ts")):
        text = path.read_text(encoding="utf-8")
        for ts_key, key in (("upNote", "up_note"), ("upNoteCameras", "up_note_cameras"), ("upAllFull", "up_all_full"), ("upAllFullFrom", "up_all_full_from"),
                            ("upMeasuredFrom", "up_from")):
            m = re.search(rf"""^  {ts_key}: (['"])(.*)\1,$""", text, re.M)
            assert m and m.group(2) == extra.LABELS_EXTRA[lang][key], (lang, ts_key)
