"""REPORT-UPTIME-2650: the availability section of the monthly building report says what nobody could see.

A recorder that is down gets ONE alert and its cameras get none (RECORDER-DOWN-2641: one alert per fault), so before this row the report
showed those cameras at 100 % while nobody could see or record them. Here: a camera loses the time of its recorder's outage too, merged
with its own (nothing counted twice), while the outage stays one outage in the count; an outage of the first recorder told by `nvr.offline`
(before 2.64.1), by both alerts, or by one that the upgrade closed as superseded is one outage from its start to its end; a quiet notice
that says "its video was checked and plays" takes nothing from the cameras; the note names the waiting times that are set. The same
numbers stand in the PDF, the preview's data, the e-mail, the WhatsApp text and the fallback engine. Synthetic data only; no device, no
network, no mail server."""
from __future__ import annotations

import dataclasses
import datetime as dt
import html
import json
import re
import time
import zipfile
from pathlib import Path
from types import SimpleNamespace

import pytest
from insight215_fixtures import NOW

from smplwise import __version__, startup_steps
from smplwise.count_form import fmt
from smplwise.db import Database, get_setting, set_setting
from smplwise.main import create_app
from smplwise.services import backup
from smplwise.services import building_report as br
from smplwise.services import building_report_extra as extra
from smplwise.services import insights_common as ic
from smplwise.services import insights_delivery as dl
from smplwise.services import notify
from smplwise.services import recorder_health as rh
from smplwise.services import recording_proof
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
    of an older version (no check stood behind it) is an outage like any other - while the moment of the upgrade is not known. Section 5:
    one that began before that moment stays on the recorder's row (review R1-1, the lead's decision)."""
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
    said = fmt(br.LABELS[lang]["s_cameras"], n=1, m=120)  # TEXTS-FLAKES-2660: one fault is written in the form of one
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
        # the defaults: the camera alert's 120 s, offline_after_min; REPORT-MORE-2670 (review R1-5): the first recorder's own alert, 120 s
        assert he["data"]["uptime"]["wait_min"] == {"camera": 2, "recorder": 5, "recorder_low": 2}
        assert "2 דק׳ למצלמה" in note_of(he) and "5 דק׳ למקליט" in note_of(he) and "שתי דקות" not in note_of(he)
        assert "2 min for a camera" in note_of(en) and "5 min for a recorder" in note_of(en) and "two minutes" not in note_of(en)
        set_setting(conn, rh.SETTING_KEY, json.dumps({"offline_after_min": 12}))
        notify.policies.ensure_defaults(conn)  # (the rows are made when the policies are first read)
        assert conn.execute("UPDATE notify_policies SET after_s = 90 WHERE source = 'camera.offline'").rowcount == 1
        assert build(conn)["data"]["uptime"]["wait_min"] == {"camera": 1.5, "recorder": 12, "recorder_low": 2}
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


def recorders_off(conn) -> None:
    notify.policies.get_policy(conn, "recorder.unreachable")
    conn.execute("UPDATE notify_policies SET enabled = 0 WHERE source = 'recorder.unreachable'")


@pytest.mark.parametrize("lang", ["he", "en"])
@pytest.mark.parametrize("part", [False, True], ids=["whole month", "measured from the 12th"])
def test_with_the_recorder_alerts_off_the_all_green_line_speaks_of_the_cameras_only(db, lang, part):
    """Review R1-2: with the recorders' alerts off there is no recorder row by design, so "every camera and recorder was available" stood
    two lines above the note that says the recorders' outages may be missing. The line speaks of the cameras then - the switch `up_note`
    makes - in the PDF and the fallback; the e-mail and the WhatsApp text say the cameras' availability only, as before."""
    L = extra.LABELS_EXTRA[lang]
    with db.connection() as conn:
        recorder(conn, "nvr-2", "מקליט ב", 2)
        if part:
            conn.execute("UPDATE notify_settings SET retention_days = 30 WHERE id = 1")  # NOW is 12.10 12:00: measured from 12.09 12:00
        on = build(conn, lang)
        recorders_off(conn)
        off = build(conn, lang)
    u = off["data"]["uptime"]
    assert u["wait_min"]["recorder"] is None and u["recorders"] == [] and bool(u["measured_from"]) is part
    if part:
        cams, both = L["up_all_full_cameras_from"].format(d="12.09.2026"), L["up_all_full_from"].format(d="12.09.2026")
    else:
        cams, both = L["up_all_full_cameras"], L["up_all_full"]
    assert cams != both and extra.all_up_text(u, lang) == cams and extra.all_up_text(on["data"]["uptime"], lang) == both
    assert html.escape(cams) in br.html_of(off) and html.escape(both) not in br.html_of(off)
    assert html.escape(both) in br.html_of(on)
    fallback = "\n".join(t for t, _ in br.plain_lines(off))
    assert cams in fallback and both not in fallback, "the fallback says the line too, as the PDF does"
    assert both in "\n".join(t for t, _ in br.plain_lines(on))
    mail, said = dl.email_message(off), dl.whatsapp_text(off)
    for name, text in (("mail text", mail.text), ("mail html", mail.html), ("whatsapp", said)):
        assert both not in text and cams not in text, name
    for name, text in (("mail text", mail.text), ("whatsapp", said)):
        assert L["s_uptime"].format(p="100%", n=0) in text, name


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
                            ("upAllFullCameras", "up_all_full_cameras"), ("upAllFullCamerasFrom", "up_all_full_cameras_from"), ("upOldNote", "up_old_note"),
                            ("upMeasuredFrom", "up_from")):
            m = re.search(rf"""^  {ts_key}: (['"])(.*)\1,$""", text, re.M)
            assert m and m.group(2) == extra.LABELS_EXTRA[lang][key], (lang, ts_key)


# ---------------------------------------------------------------- 5. rows of the versions before 2.64.1 (review R1-1, the lead's decision)

UPGRADE = "2026-09-15T10:00:00Z"


def upgraded(conn, at: str = UPGRADE) -> None:
    set_setting(conn, extra.UPGRADE_KEY, json.dumps({"at": at, "version": "2.65.0", "how": "start"}))


def old_rows(conn) -> None:
    """Before the upgrade of 15.09: a quiet notice of an older version (no check behind it), a silence of three minutes, one of two minutes
    of the first recorder told by `nvr.offline`, and a real outage of two hours."""
    for rid, name in (("nvr-1", "מקליט א"), ("nvr-2", "מקליט ב"), ("nvr-3", "מקליט ג"), ("nvr-4", "מקליט ד")):
        recorder(conn, rid, name, 1 if rid == "nvr-1" else 2)
    alert(conn, "recorder.unreachable", "nvr-2", "2026-09-10T08:00:00Z", "2026-09-10T18:00:00Z", severity="info", detail=sysnote("recorder.err.source_unavailable"))
    alert(conn, "recorder.unreachable", "nvr-3", "2026-09-11T08:00:00Z", "2026-09-11T08:03:00Z")
    alert(conn, "nvr.offline", "nvr", "2026-09-13T08:00:00Z", "2026-09-13T08:02:00Z")
    alert(conn, "recorder.unreachable", "nvr-4", "2026-09-12T08:00:00Z", "2026-09-12T10:00:00Z")


RECORDERS_DOWN = {"מקליט א": 2, "מקליט ב": 600, "מקליט ג": 3, "מקליט ד": 120}


def test_before_the_upgrade_quiet_notices_and_short_silences_stay_on_the_recorders_row(db):
    """The versions before 2.64.1 announced a recorder whose API was silent while its video was taken to play (a quiet notice nobody checked)
    and silences of two to four minutes. Begun before the site ran 2.64.1, such a row takes nothing from the cameras; the recorder's row
    and the count of faults keep it, as before this row."""
    with db.connection() as conn:
        old_rows(conn)
        upgraded(conn)
        u = build(conn)["data"]["uptime"]
    assert {n: r["down_min"] for n, r in rows(u).items()} == {"מקליט ד 1": 120, "מקליט ד 2": 120}, "only the real outage takes the cameras along"
    assert {n: r["down_min"] for n, r in rows(u, "recorders").items()} == RECORDERS_DOWN
    assert u["full"] == 5 and u["down_min"] == 240 and u["outages"] == 4
    assert u["spared"] == 3 and u["upgrade_at"] == UPGRADE


def test_after_the_upgrade_or_without_a_known_upgrade_the_same_rows_count_for_the_cameras(db):
    with db.connection() as conn:
        old_rows(conn)
        upgraded(conn, "2026-09-01T00:00:00Z")
        after = build(conn)["data"]["uptime"]
        conn.execute("DELETE FROM settings WHERE key = ?", (extra.UPGRADE_KEY,))
        unknown = build(conn)["data"]["uptime"]
    cams = {"מקליט ב 1": 600, "מקליט ב 2": 600, "מקליט ג 1": 3, "מקליט ג 2": 3, "מקליט ד 1": 120, "מקליט ד 2": 120}  # (2 min of a month: 100 %, not "lowest")
    for u in (after, unknown):
        assert {n: r["down_min"] for n, r in rows(u).items()} == cams and u["down_min"] == 2 + sum(cams.values()) and u["spared"] == 0
        assert {n: r["down_min"] for n, r in rows(u, "recorders").items()} == RECORDERS_DOWN
    assert after["upgrade_at"] == "2026-09-01T00:00:00Z" and unknown["upgrade_at"] is None


def test_a_row_is_judged_by_its_start_and_a_long_or_proven_row_of_before_counts_as_before(db):
    with db.connection() as conn:
        recorder(conn, "nvr-2", "מקליט ב", 1)
        recorder(conn, "nvr-3", "מקליט ג", 1)
        recorder(conn, "nvr-4", "מקליט ד", 1)
        alert(conn, "recorder.unreachable", "nvr-2", "2026-09-15T09:00:00Z", "2026-09-15T12:00:00Z", severity="info")  # quiet, across the upgrade: spared whole
        alert(conn, "recorder.unreachable", "nvr-3", "2026-09-15T10:00:00Z", "2026-09-15T10:04:00Z")  # short, begins at the upgrade: counts
        alert(conn, "recorder.unreachable", "nvr-4", "2026-09-14T08:00:00Z", "2026-09-14T08:05:00Z")  # five minutes of before: not short, counts
        upgraded(conn)
        u = build(conn)["data"]["uptime"]
    assert {n: r["down_min"] for n, r in rows(u).items()} == {"מקליט ג 1": 4, "מקליט ד 1": 5} and u["spared"] == 1


def test_a_quiet_row_of_nvr_offline_is_a_real_outage_only_a_short_one_is_left_out(db):
    """Review F2a: the versions before 2.64.1 lowered only `recorder.unreachable` to `info`; an `info` row of the first recorder's `nvr.offline`
    exists only where that alert's severity was set to info, and then it is every real outage of that recorder."""
    with db.connection() as conn:
        recorder(conn, "nvr-1", "מקליט א", 2)
        alert(conn, "nvr.offline", "nvr", "2026-09-03T08:00:00Z", "2026-09-05T08:00:00Z", severity="info")  # two days without power
        alert(conn, "nvr.offline", "nvr", "2026-09-08T08:00:00Z", "2026-09-08T08:03:00Z", severity="info")  # three minutes: short
        upgraded(conn)
        u = build(conn)["data"]["uptime"]
    assert {n: r["down_min"] for n, r in rows(u).items()} == {"מקליט א 1": 2 * DAY, "מקליט א 2": 2 * DAY}
    assert rows(u, "recorders")["מקליט א"]["down_min"] == 2 * DAY + 3 and u["spared"] == 1


def test_where_the_recorder_alert_itself_is_set_to_info_its_quiet_rows_are_real_outages(db):
    """Review F2a: with the `recorder.unreachable` policy at `info` every row of it is quiet, the real outages too: none is left out for being
    quiet; a short one still is."""
    with db.connection() as conn:
        old_rows(conn)
        upgraded(conn)
        notify.policies.get_policy(conn, "recorder.unreachable")
        conn.execute("UPDATE notify_policies SET severity = 'info' WHERE source = 'recorder.unreachable'")
        u = build(conn)["data"]["uptime"]
    assert {n: r["down_min"] for n, r in rows(u).items()} == {"מקליט ב 1": 600, "מקליט ב 2": 600, "מקליט ד 1": 120, "מקליט ד 2": 120}
    assert {n: r["down_min"] for n, r in rows(u, "recorders").items()} == RECORDERS_DOWN
    assert u["spared"] == 2  # the silences of three and of two minutes


@pytest.mark.parametrize("lang", ["he", "en"])
@pytest.mark.parametrize("case", ["a short silence of before", "open at the end of the month", "a camera's own two minutes"])
def test_the_all_available_line_never_stands_beside_an_outage(db, lang, case):
    """Review F4: a short outage rounds to 100 %; the line of a month without an outage is decided by the count of outages, not by the
    rounded percentage (PDF, fallback; the preview in evidence-insights.spec.ts)."""
    with db.connection() as conn:
        recorder(conn, "nvr-2", "מקליט ב", 1)
        upgraded(conn)
        clean = build(conn, lang)
        if case == "a short silence of before":
            alert(conn, "recorder.unreachable", "nvr-2", "2026-09-11T08:00:00Z", "2026-09-11T08:02:00Z")
        elif case == "open at the end of the month":
            alert(conn, "camera.offline", "nvr-2-c1", "2026-09-30T20:59:00Z", None)
        else:
            alert(conn, "camera.offline", "nvr-2-c1", "2026-09-11T08:00:00Z", "2026-09-11T08:02:00Z")
        m = build(conn, lang)
    u = m["data"]["uptime"]
    assert u["outages"] == 1 and u["full"] == 1 and not u["lowest"] and all(r["pct"] == 100 for r in u["recorders"])  # rounded to 100 %
    line = extra.all_up_text(u, lang)
    for model, shown in ((clean, True), (m, False)):
        assert (html.escape(line) in br.html_of(model)) is shown, case
        assert (line in [t for t, _ in br.plain_lines(model)]) is shown, case


@pytest.mark.parametrize("lang", ["he", "en"])
def test_the_report_says_so_in_one_line_only_when_such_a_row_was_left_out(db, lang):
    note = extra.LABELS_EXTRA[lang]["up_old_note"].format(d="15.09.2026")
    with db.connection() as conn:
        three_recorders(conn)  # a real outage of two days, before the upgrade: counted, nothing left out
        upgraded(conn)
        plain_model = build(conn, lang)
        alert(conn, "recorder.unreachable", "nvr-3", "2026-09-11T08:00:00Z", "2026-09-11T08:03:00Z")
        spared_model = build(conn, lang)
    for m, shown in ((plain_model, False), (spared_model, True)):
        assert m["data"]["uptime"]["spared"] == int(shown)
        assert extra.old_note(m["data"]["uptime"], lang) == (note if shown else "")
        assert (html.escape(note) in br.html_of(m)) is shown
        assert (note in "\n".join(t for t, _ in br.plain_lines(m))) is shown


# ---------------------------------------------------------------- 6. the moment of the upgrade: a marker written once at start-up

T0 = dt.datetime(2026, 12, 20, 9, 0, tzinfo=dt.timezone.utc).timestamp()


def stored(conn) -> dict:
    return json.loads(get_setting(conn, extra.UPGRADE_KEY))


def pre_upgrade_copy(settings, created: str, note: str) -> None:
    """The safety copy `backup.pre_upgrade` writes at the first start of a new version, before its migrations (only its manifest is read)."""
    stamp = created[:19].replace("-", "").replace(":", "").replace("T", "-")
    with zipfile.ZipFile(backup.backups_dir(settings) / f"auto-pre-upgrade-{stamp}.zip", "w") as z:
        z.writestr("manifest.json", json.dumps({"format": backup.FORMAT, "kind": "auto-pre-upgrade", "created_at": created, "note": note}))


@pytest.mark.parametrize("before", ["2.64.0", "2.63.2", None], ids=["from 2.64.0", "from 2.63.2", "no version stored"])
def test_a_site_coming_from_a_version_before_2641_is_upgraded_at_this_start(db, settings, before):
    pre_upgrade_copy(settings, "2026-12-01T09:00:00Z", "before upgrade 2.64.0 -> 2.64.1")  # it went back to 2.64.0 afterwards: not this one
    with db.connection() as conn:
        if before:
            set_setting(conn, "app.version", before)
        set_setting(conn, recording_proof.FIRST_KEY, json.dumps({"version": "2.64.1", "at": "2026-12-01T09:05:00Z"}))
        extra.mark_upgrade(conn, backup.backups_dir(settings), T0)
        assert stored(conn) == {"at": ic.iso(int(T0)), "version": __version__, "how": "start"}
        assert extra.upgrade_at(conn) == T0


def test_a_site_that_ran_2641_already_takes_the_moment_of_that_upgrade_from_its_safety_copy(db, settings):
    pre_upgrade_copy(settings, "2026-11-20T09:00:00Z", "before upgrade 2.63.2 -> 2.64.0")
    pre_upgrade_copy(settings, "2026-12-16T07:30:00Z", "before upgrade 2.64.0 -> 2.64.1")  # the crossing
    pre_upgrade_copy(settings, "2026-12-20T08:59:00Z", "before upgrade 2.64.1 -> 2.65.0")  # this start's own copy
    with db.connection() as conn:
        set_setting(conn, "app.version", "2.64.1")
        set_setting(conn, recording_proof.FIRST_KEY, json.dumps({"version": "2.64.1", "at": "2026-12-16T08:00:00Z"}))
        extra.mark_upgrade(conn, backup.backups_dir(settings), T0)
        assert (stored(conn)["at"], stored(conn)["how"]) == ("2026-12-16T07:30:00Z", "backup")


def test_without_that_copy_the_first_check_of_the_recording_proof_else_this_start(db, settings):
    folder = backup.backups_dir(settings)
    (folder / "auto-pre-upgrade-20261216-073000.zip").write_bytes(b"not a zip")  # an unreadable copy is passed over
    with db.connection() as conn:
        set_setting(conn, "app.version", "2.64.1")
        for proof, want in (({"version": "2.64.1", "at": "2026-12-16T08:00:00Z"}, ("2026-12-16T08:00:00Z", "proof")),
                            ({"version": "2.64.0", "at": "2026-12-02T08:00:00Z"}, (ic.iso(int(T0)), "start")),
                            (None, (ic.iso(int(T0)), "start"))):
            conn.execute("DELETE FROM settings WHERE key IN (?, ?)", (extra.UPGRADE_KEY, recording_proof.FIRST_KEY))
            if proof:
                set_setting(conn, recording_proof.FIRST_KEY, json.dumps(proof))
            extra.mark_upgrade(conn, folder, T0)
            assert (stored(conn)["at"], stored(conn)["how"]) == want, proof


def test_the_marker_is_written_once(db, settings):
    with db.connection() as conn:
        set_setting(conn, "app.version", "2.64.0")
        extra.mark_upgrade(conn, backup.backups_dir(settings), T0)
        first = stored(conn)
        extra.mark_upgrade(conn, backup.backups_dir(settings), T0 + 86400)
        assert stored(conn) == first


@pytest.mark.parametrize("broken", ["not json", '{"at": "soon"}', "[]"])
def test_an_unreadable_marker_spares_nothing_and_the_next_start_writes_it_again_once(db, settings, broken):
    """Review F3: a broken value (hand-edited, or restored by an older build) was never repaired: nothing spared for ever."""
    with db.connection() as conn:
        set_setting(conn, "app.version", "2.65.0")
        set_setting(conn, extra.UPGRADE_KEY, broken)
        assert extra.upgrade_at(conn) is None, "an unreadable marker spares nothing"
        assert extra.mark_upgrade(conn, backup.backups_dir(settings), T0) is not None
        assert stored(conn)["how"] == "start" and extra.upgrade_at(conn) == T0
        assert extra.mark_upgrade(conn, backup.backups_dir(settings), T0 + 86400) is None and extra.upgrade_at(conn) == T0


def _carrying(src: Path, dst: Path, key: str, value: str) -> Path:
    """A copy of the archive `src` whose settings carry `key` (an archive of another installation, or a hand-made one)."""
    with zipfile.ZipFile(src) as zin, zipfile.ZipFile(dst, "w") as zout:
        manifest = json.loads(zin.read("manifest.json"))
        rows = [r for r in json.loads(zin.read("data/settings.json")) if r["key"] != key] + [{"key": key, "value": value}]
        manifest.setdefault("tables", {})["settings"] = len(rows)
        for info in zin.infolist():
            body = zin.read(info.filename)
            if info.filename == "data/settings.json":
                body = json.dumps(rows).encode("utf-8")
            elif info.filename == "manifest.json":
                body = json.dumps(manifest).encode("utf-8")
            zout.writestr(info.filename, body)
    return dst


@pytest.mark.parametrize("mode", ["replace", "merge"])
def test_a_restore_keeps_this_installations_marker(db, settings, mode):
    """Review F1: the marker speaks of THIS installation's notifications, which no archive carries; a restore (which does not restart the
    backend, so the start-up does not mark again) neither removes it nor takes another installation's. Never exported either."""
    db.ensure_migration_objects()
    folder = backup.backups_dir(settings)
    with db.connection() as conn:
        older = folder / backup.create(settings, conn, "manual")["name"]  # written before the marker existed
        set_setting(conn, "app.version", "2.64.0")
        extra.mark_upgrade(conn, folder, T0)
        mine = stored(conn)
        newer = folder / backup.create(settings, conn, "manual")["name"]
    with zipfile.ZipFile(newer) as z:
        assert extra.UPGRADE_KEY not in {r["key"] for r in json.loads(z.read("data/settings.json"))}, "never exported"
    theirs = _carrying(newer, folder / "other-installation.zip", extra.UPGRADE_KEY, json.dumps({"at": "2026-10-01T00:00:00Z", "version": "2.65.0", "how": "start"}))
    for archive in (older, theirs):
        with db.connection() as conn:
            backup.restore(settings, conn, archive, mode=mode, scope="project", process_hooks=False)
        with db.connection(mode="read") as conn:
            assert stored(conn) == mine, archive.name
    assert backup._kept_setting(extra.UPGRADE_KEY)


def _app(db: Database) -> SimpleNamespace:
    return SimpleNamespace(state=SimpleNamespace(db=db))


def test_the_start_up_writes_it_before_the_new_version_is_recorded(settings):
    prod = dataclasses.replace(settings, dev_user=None)
    site = Database(prod.db_path)
    site.migrate()
    with site.connection() as conn:
        set_setting(conn, "app.version", "2.64.0")
    app = create_app(prod)
    with app.state.db.connection(mode="read") as conn:
        assert stored(conn)["how"] == "start" and abs(extra.upgrade_at(conn) - time.time()) < 600
        assert get_setting(conn, "app.version") == __version__
    order = [f.__name__ for f in startup_steps.AFTER_MIGRATE]
    assert order.index("mark_uptime_rules") < order.index("record_version")


def test_a_developer_backend_is_left_alone_and_a_failure_never_blocks_the_start(settings):
    db = Database(settings.db_path)
    db.migrate()
    startup_steps.mark_uptime_rules(_app(db), settings, [])  # SW_DEV_USER: the test apps keep every row counted
    with db.connection(mode="read") as conn:
        assert get_setting(conn, extra.UPGRADE_KEY) is None

    class Broken:
        def connection(self, *a, **k):
            raise RuntimeError("disk gone")

    startup_steps.mark_uptime_rules(_app(Broken()), dataclasses.replace(settings, dev_user=None), [])  # logs, never raises
