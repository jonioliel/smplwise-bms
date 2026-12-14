"""PROOF-FIX-2641: what a read-only check of the released 2.64.0 found in the nightly recording proof (docs/changes/PROOF-FIX-2641.md).

1. D2 - a camera that records around the clock was judged as an "events" camera (flagged only when a whole day is empty), because the
   recorder's record type was not in the map and an unknown type fell back to the weaker check. Here: the map, the principle (unknown ->
   the strict check), the decision from what was recorded (a day covered almost fully, the camera's recent nights), the Provision-ISR
   path, the nights already stored, and the certificate and the building report, which say when a night had only the weaker check.
2. D11 - one cause on one recorder is one alert, updated in place and resolved when fixed; 16 open alerts of 2.64.0 collapse into one
   without a push; the first check after an install or an upgrade waits for the next check hour; a recorder that is still filling.
3. D7 / D13 - the building report with no checked night, and "the whole month" beside "measured from"."""
from __future__ import annotations

import datetime as dt
import json
import sys
from dataclasses import replace
from pathlib import Path

import pytest
from notify_src_world import API, World, clock, fake_push  # noqa: F401 - fixtures
from test_recording_proof_2640 import FakeIsapi, hik, lo_hi, prov  # noqa: F401 - fixtures and helpers

from smplwise import __version__
from smplwise.db import get_setting, set_setting
from smplwise.services import building_report as br
from smplwise.services import building_report_extra as bx
from smplwise.services import events_derive, notify, recorder_health, recordings
from smplwise.services import recording_certificate as rc
from smplwise.services import recording_certificate_engine as engine
from smplwise.services import recording_proof as rp
from smplwise.services.recorders import provision_playback as pp
from smplwise.services.recorders.base import DiskReading, HealthReading
from smplwise.services.timeutil import iso_utc, local_day_bounds, zone
from smplwise.sysnote import note as sysnote

sys.path.insert(0, str(Path(__file__).resolve().parent / "fixtures"))

TZ = zone("Asia/Jerusalem")
UTC = dt.timezone.utc
MORNING = dt.datetime(2026, 12, 12, 3, 30, tzinfo=UTC)  # 05:30 in Israel: the night of 11.12 is checked
NOON = dt.datetime(2026, 12, 12, 12, 5, tzinfo=UTC)     # 14:05 in Israel: the lab's install time
DAY = dt.date(2026, 12, 11)
FIRST_KEY = "recording_proof.first_check"
H = dt.timedelta(hours=1)


@pytest.fixture(autouse=True)
def _clean():
    rp.reset()
    recordings.invalidate()
    recorder_health.reset()
    rc.reset()
    yield
    rp.reset()
    recordings.invalidate()
    recorder_health.reset()
    rc.reset()


def installed_before(db) -> None:
    """The version runs already (its first check hour has passed): the nights of these tests are ordinary nights."""
    with db.connection() as conn:
        set_setting(conn, FIRST_KEY, json.dumps({"version": __version__, "at": None}))


@pytest.fixture()
def fresh(settings, clock, hik):  # noqa: F811
    """One Hikvision recorder, one camera, a version that has just been installed."""
    w = World(replace(settings, nvr_host="nvr.local", nvr_user="u", nvr_password="p", go2rtc_url="http://go2rtc:1984"), clock)
    with w.db.connection() as conn:
        conn.execute("UPDATE cameras SET main_track = 101 WHERE id = ?", (w.cam,))
        w.rid = str(conn.execute("SELECT recorder_id FROM cameras WHERE id = ?", (w.cam,)).fetchone()[0])
        conn.execute("UPDATE recorders SET name = 'מקליט ראשי' WHERE id = ?", (w.rid,))
    clock.now = MORNING
    return w


@pytest.fixture()
def w(fresh):
    installed_before(fresh.db)
    return fresh


@pytest.fixture()
def site(w):
    """The lab's shape: one recorder with 16 cameras (`w.cams`, in channel order)."""
    cams = [w.cam]
    for ch in range(2, 17):
        r = w.c.post(f"{API}/cameras", json={"channel": ch, "alias": f"מצלמה {ch}"})
        assert r.status_code in (200, 201), r.text
        cams.append(r.json()["id"])
    with w.db.connection() as conn:
        assert {str(r[0]) for r in conn.execute("SELECT DISTINCT recorder_id FROM cameras").fetchall()} == {w.rid}
    w.cams = cams
    return w


def put(w, cam: str, day: dt.date = DAY, *, gaps=(), kept: float | None = 20.0, gap_state: str | None = None, retention: str | None = None,
        expect: str = "continuous", recorded: int | None = None, target: int = 14, oldest: str | None = "2026-11-20T00:00:00Z",
        checked: dt.datetime | None = None) -> None:
    """One stored night. `gaps`: (hour, hour) of the local day."""
    lo, hi = local_day_bounds(day, TZ)
    pairs = [[iso_utc(lo + a * H), iso_utc(lo + b * H)] for a, b in gaps]
    secs = [int((b - a) * 3600) for a, b in gaps]
    day_s = int((hi - lo).total_seconds())
    state = gap_state or ("gap" if gaps else "ok")
    ret = retention or ("unknown" if kept is None else "below" if kept < target - rp.RETENTION_SLACK_DAYS else "ok")
    res = rp.DayResult(camera_id=cam, day=day.isoformat(), recorder_id=w.rid, expect=expect, gap_state=state, retention_state=ret,
                       coverage="unknown" if state == "unknown" else "complete", day_s=day_s,
                       recorded_s=None if state == "unknown" else recorded if recorded is not None else day_s - sum(secs),
                       gap_s=None if state == "unknown" else sum(secs), longest_gap_s=None if state == "unknown" else max(secs, default=0), gaps=pairs,
                       days_kept=kept, days_source="oldest_recording", oldest_at=oldest, target_days=target, gap_min=30,
                       checked_at=iso_utc(checked or w.clock.now))
    with w.db.connection() as conn:
        rp.store_result(conn, res)


def tick(w) -> dict:
    with w.db.connection() as conn:
        return rp.tick(conn, w.clock.now)


def open_rows(w) -> dict[str, dict]:
    return {r["dedupe_key"]: r for r in w.rows("recording.proof", "open")}


def pushes(w) -> int:
    """Dispatches queued for the phone, the mail and the bell (what a person feels as "an alert arrived")."""
    with w.db.connection(mode="read") as conn:
        return conn.execute("SELECT COUNT(*) FROM notify_outbox WHERE kind = 'dispatch'").fetchone()[0]


def rec_key(w, part: str) -> str:
    return f"recording.proof:rec:{w.rid}:{part}"


def night(w, day: dt.date = DAY) -> dict[str, dict]:
    with w.db.connection(mode="read") as conn:
        return rp.day_rows(conn, day.isoformat())


# ================================================================ 1. D2: the record type and the expectation

@pytest.mark.parametrize(("raw", "kind"), [
    ("CMR", "continuous"), ("TIMING", "continuous"), ("timing", "continuous"), ("MOTION", "motion"), ("ALARM", "alarm"), ("ALARMANDMOTION", "alarm"),
    ("MOTIONANDALARM", "alarm"), ("MOTIONORALARM", "event"), ("EDR", "event"), ("ALLEVENT", "event"), ("LINEDETECTION", "event"), ("MANUAL", "manual"),
    ("COMMAND", "manual"), ("", "unknown"), ("SOMETHINGNEW", "unknown")])
def test_record_types_and_an_unknown_one_is_unknown_never_an_event(raw, kind):
    assert recordings._kind(raw) == kind


@pytest.mark.parametrize(("raw", "kind"), [("schedule", "continuous"), ("motion", "motion"), ("sensor", "alarm"), ("intel detection", "event"),
                                           ("", "unknown"), ("somethingnew", "unknown")])
def test_provision_record_types_have_the_same_rule(raw, kind):
    assert pp.kind_of(raw) == kind


@pytest.mark.parametrize("raw", ["TIMING", "SOMETHINGNEW"])
def test_a_ten_hour_hole_of_a_round_the_clock_camera_is_a_gap_whatever_the_recorder_calls_the_type(w, hik, raw):  # noqa: F811
    lo, hi = lo_hi()
    hik.add(lo - dt.timedelta(days=20), lo + 6 * H, raw)
    hik.add(lo + 16 * H, hi, raw)
    assert rp.poll_once(w.db, w.settings, MORNING) == 1
    r = night(w)[w.cam]
    assert (r["expect"], r["gap_state"], r["longest_gap_s"]) == ("continuous", "gap", 10 * 3600)


def test_a_day_recorded_almost_fully_is_a_continuous_day_whatever_its_type_and_the_next_nights_stay_strict(w, hik, clock):  # noqa: F811
    lo, hi = lo_hi()
    hik.add(lo - dt.timedelta(days=20), lo + 12 * H, "MOTION")
    hik.add(lo + 12 * H + dt.timedelta(minutes=10), hi, "MOTION")
    rp.poll_once(w.db, w.settings, MORNING)
    r = night(w)[w.cam]
    assert (r["expect"], r["gap_state"]) == ("continuous", "ok")
    # the next day the same camera loses ten hours: its habit, not the type, says this is a hole
    nxt, nhi = lo_hi(DAY + dt.timedelta(days=1))
    hik.add(nxt, nxt + 6 * H, "MOTION")
    hik.add(nxt + 16 * H, nhi, "MOTION")
    recordings.invalidate()
    clock.now = MORNING + dt.timedelta(days=1)
    rp.poll_once(w.db, w.settings, clock.now)
    r = night(w, DAY + dt.timedelta(days=1))[w.cam]
    assert (r["expect"], r["gap_state"], r["longest_gap_s"]) == ("continuous", "gap", 10 * 3600)


def test_a_busy_motion_camera_stays_an_events_camera(w, hik):  # noqa: F811
    """The lab's channel 9: typed motion, 89 % of the day in many pieces - judged by the whole-day rule, and counted as such."""
    lo, _ = lo_hi()
    for i in range(48):
        hik.add(lo + i * 0.5 * H, lo + i * 0.5 * H + dt.timedelta(minutes=26, seconds=42), "MOTION")
    hik.add(lo - dt.timedelta(days=20), lo - dt.timedelta(days=20) + H, "MOTION")
    put(w, w.cam, DAY - dt.timedelta(days=1), expect="events", recorded=40000)
    rp.poll_once(w.db, w.settings, MORNING)
    r = night(w)[w.cam]
    assert (r["expect"], r["gap_state"]) == ("events", "ok") and 0.88 < r["recorded_s"] / r["day_s"] < 0.90


def test_the_choice_of_recorder_health_wins_over_the_evidence(w, hik):  # noqa: F811
    lo, hi = lo_hi()
    hik.add(lo - dt.timedelta(days=20), lo + 6 * H, "TIMING")
    hik.add(lo + 16 * H, hi, "TIMING")
    with w.db.connection() as conn:
        recorder_health.save_thresholds(conn, {recorder_health.CAMERA_KEY: {w.cam: next(m for m in recorder_health.CAMERA_MODES if m != "continuous")}})
    rp.poll_once(w.db, w.settings, MORNING)
    assert (night(w)[w.cam]["expect"], night(w)[w.cam]["gap_state"]) == ("events", "ok")


def test_timed_and_unknown_recordings_do_not_become_events(w):
    lo, hi = lo_hi()
    segs = [recordings.Segment(iso_utc(lo + i * H), iso_utc(lo + (i + 1) * H), recordings._kind(k), 101, "", "")
            for i, k in enumerate(("TIMING", "SOMETHINGNEW", "MOTION"))]
    with w.db.connection() as conn:
        cam = conn.execute("SELECT * FROM cameras WHERE id = ?", (w.cam,)).fetchone()
        events_derive.store_segments(conn, cam, recordings.SearchResult(segs, "complete", 3, 1, "", "Asia/Jerusalem"))
        got = [tuple(r) for r in conn.execute("SELECT raw_type, type FROM events WHERE source = 'recording'").fetchall()]
    assert got == [("MOTION", "motion")], "2.64.0 wrote a false daily 'other' event for a timed recording"


# ---------------------------------------------------------------- the nights 2.64.0 already stored, and the documents

def december(w, cam: str, *, recorded: int, expect: str = "events", days=range(1, 12)) -> None:
    for d in days:
        put(w, cam, dt.date(2026, 12, d), expect=expect, recorded=recorded)


def model(w, month: str = "2026-12") -> dict:
    with w.db.connection(mode="read") as conn:
        return rc.build_model(conn, month, w.clock.now, cert_id="0123456789abcdef")


def test_a_stored_events_night_that_was_recorded_in_full_is_proven_and_needs_no_remark(w):
    december(w, w.cam, recorded=86400)  # the lab's channels 11-16: judged "events" by 2.64.0, 86,400 s on disk
    m = model(w)
    assert (m["cameras"][0]["days_events"], m["totals"]["events_days"], m["totals"]["clean"]) == (0, 0, True)
    for lang in ("he", "en"):
        assert " ".join(engine.verdict_lines(m, lang)) == engine.LABELS[lang]["clean"]
        assert engine.no_gaps_text(m["cameras"][0], lang) == engine.LABELS[lang]["d_no_gaps"]


def test_a_certificate_never_says_no_gaps_for_a_night_with_the_weaker_check_without_saying_so(w):
    december(w, w.cam, recorded=50400)  # ten hours unrecorded, judged "events", "ok"
    m = model(w)
    c = m["cameras"][0]
    assert (c["days_events"], m["totals"]["events_days"]) == (11, 11)
    for lang in ("he", "en"):
        L = engine.LABELS[lang]
        said = " ".join(engine.verdict_lines(m, lang))
        assert said != L["clean"] and "11" in said, said
        assert engine.no_gaps_text(c, lang) not in (L["d_no_gaps"], ""), "never the plain 'no gap was found'"
        assert L["n_events"] in engine.camera_notes(c, m, lang)


def test_a_mixed_month_says_how_many_nights_had_the_weaker_check(w):
    december(w, w.cam, recorded=86400, expect="continuous", days=range(1, 9))
    december(w, w.cam, recorded=50400, days=range(9, 12))
    m = model(w)
    c = m["cameras"][0]
    assert c["expect"] == "mixed" and c["days_events"] == 3 and m["totals"]["events_days"] == 3
    for lang in ("he", "en"):
        assert "3" in " ".join(engine.verdict_lines(m, lang)) and "3" in engine.no_gaps_text(c, lang)
        assert engine.no_gaps_text(c, lang) != engine.LABELS[lang]["d_no_gaps"]


def test_a_certificate_issued_by_2_64_0_is_worded_carefully_too(w):
    """Its model has no count: an events or mixed camera is never read as "no gaps"; a continuous one still is."""
    december(w, w.cam, recorded=50400)
    m = model(w)
    for c in m["cameras"]:
        c.pop("days_events")
    m["totals"].pop("events_days")
    for lang in ("he", "en"):
        L = engine.LABELS[lang]
        assert engine.no_gaps_text(m["cameras"][0], lang) != L["d_no_gaps"]
        assert " ".join(engine.verdict_lines(m, lang)) != L["clean"]
        assert engine.no_gaps_text({**m["cameras"][0], "expect": "continuous"}, lang) == L["d_no_gaps"]


def test_the_certificate_list_and_details_carry_the_count_and_the_signature_still_holds(w):
    december(w, w.cam, recorded=50400)
    r = w.c.post(f"{API}/recording-proof/certificates", json={"month": "2026-12"})
    assert r.status_code == 201, r.text
    got = w.c.get(f"{API}/recording-proof/certificates").json()["certificates"][0]
    assert got["valid"] is True and got["totals"]["gaps"] == 0 and got["totals"]["events_days"] == 11
    d = w.c.get(f"{API}/recording-proof/certificates/{got['id']}").json()
    assert d["signature"]["valid"] is True and d["model"]["cameras"][0]["days_events"] == 11


@pytest.mark.parametrize("lang", ["he", "en"])
def test_the_real_pdf_prints_the_weaker_nights_on_page_one_and_at_the_camera(w, lang):
    pytest.importorskip("fpdf")
    pymupdf = pytest.importorskip("pymupdf")
    december(w, w.cam, recorded=50400)
    assert w.c.post(f"{API}/recording-proof/certificates", json={"month": "2026-12"}).status_code == 201
    with w.db.connection(mode="read") as conn:
        row = dict(conn.execute("SELECT * FROM recording_certificates").fetchone())
    doc = pymupdf.open(stream=engine.render_fpdf2(rc.doc_model(row, lang)), filetype="pdf")
    first, flat = (" ".join(x.replace("\u200e", "").split()) for x in (doc[0].get_text(), "\n".join(p.get_text() for p in doc)))
    if lang == "en":
        L = engine.LABELS["en"]
        assert L["weaker"].format(n=11) in first and L["clean"] not in flat and L["d_no_gaps"] not in flat
        assert L["d_no_gaps_events"].format(n=11) in flat and L["n_events"] in flat
    else:  # the words of a right-to-left line come back in visual order: look for them one by one
        assert {"אירועים).", "נבדקו", "חורים"} <= set(first.split()) or "אירועים" in first, first


def test_the_building_report_says_it_too(w):
    december(w, w.cam, recorded=50400)
    with w.db.connection(mode="read") as conn:
        s = rp.month_summary(conn, "2026-12", w.clock.now)
    assert s["cameras"][0]["events_days"] == 11 and s["totals"]["events_days"] == 11 and s["totals"]["clean"] is False
    html = br.recording_html(s, "he")
    assert "11" in html and br.LABELS["he"]["rec_events"].format(n=11) in html and 'data-clean="1"' not in html


# ================================================================ 2. D11: one cause, one alert

def test_one_full_disk_is_one_alert_that_names_the_recorder_the_cameras_and_the_worst_value(site):
    w = site
    for i, cid in enumerate(w.cams):
        put(w, cid, kept=round(6.8 + i * 0.08, 1))
    tick(w)
    got = open_rows(w)
    assert list(got) == [rec_key(w, "retention")], "2.64.0 opened 16"
    r = got[rec_key(w, "retention")]
    assert (r["subject_kind"], r["subject_id"], r["severity"], r["count"]) == ("system", w.rid, "alert", 1)
    assert "מקליט ראשי" in r["body"] and "16" in r["body"] and "6.8" in r["body"] and "14" in r["body"], r["body"]
    assert pushes(w) == 1
    tick(w)
    assert pushes(w) == 1 and open_rows(w)[rec_key(w, "retention")]["count"] == 1, "the same facts: nothing is written again"


def test_the_one_alert_is_updated_in_place_without_a_push_and_resolves_when_fixed(site):
    w = site
    for cid in w.cams:
        put(w, cid, kept=6.8)
    tick(w)
    nid = open_rows(w)[rec_key(w, "retention")]["id"]
    w.clock.now = MORNING + dt.timedelta(days=1)
    for i, cid in enumerate(w.cams):
        put(w, cid, DAY + dt.timedelta(days=1), kept=5.5 if i < 10 else 20.0)
    tick(w)
    r = open_rows(w)[rec_key(w, "retention")]
    assert r["id"] == nid and "10" in r["body"] and "5.5" in r["body"] and pushes(w) == 1, r["body"]
    w.clock.now += dt.timedelta(days=1)
    for cid in w.cams:
        put(w, cid, DAY + dt.timedelta(days=2), kept=15.0)
    tick(w)
    assert open_rows(w) == {} and w.rows("recording.proof")[0]["resolution"] == "condition_ended"


def test_a_night_still_being_checked_neither_announces_nor_changes_anything(site):
    w = site
    for cid in w.cams[:7]:
        put(w, cid, kept=6.8)
    tick(w)
    assert open_rows(w) == {}, "7 of 16 cameras checked: the number would be wrong, and it would change 16 times"
    for cid in w.cams[7:]:
        put(w, cid, kept=6.8)
    tick(w)
    assert "16" in open_rows(w)[rec_key(w, "retention")]["body"]


def test_a_night_that_never_ended_is_announced_after_a_while(site):
    """A camera that gets no row (the poller was stopped) does not hide the other fifteen for ever."""
    w = site
    for cid in w.cams[:-1]:
        put(w, cid, kept=6.8)
    tick(w)
    assert open_rows(w) == {}
    w.clock.now += dt.timedelta(hours=1)
    tick(w)
    assert "15" in open_rows(w)[rec_key(w, "retention")]["body"]


def test_one_camera_below_its_own_target_is_named_in_the_recorder_s_alert(site):
    w = site
    for i, cid in enumerate(w.cams):
        put(w, cid, kept=20.0, target=30 if i == 2 else 14)
    tick(w)
    r = open_rows(w)[rec_key(w, "retention")]
    assert "מצלמה 3" in r["body"] and "20" in r["body"] and "30" in r["body"], r["body"]


def test_a_gap_shared_by_many_cameras_is_one_alert_and_a_camera_s_own_gap_stays_its_own(site):
    w = site
    for i, cid in enumerate(w.cams):
        shared = (2 + i / 120, 5 + i / 120)  # the recorder restarted: every camera within a few minutes
        put(w, cid, gaps=[shared, (10, 12)] if i == 4 else [shared] if i < 12 else ())
    tick(w)
    got = open_rows(w)
    assert set(got) == {rec_key(w, "gap:2026-12-11"), f"recording.proof:{w.cams[4]}:gap:2026-12-11"}
    body = got[rec_key(w, "gap:2026-12-11")]["body"]
    assert "מקליט ראשי" in body and "12" in body and "3 שע׳" in body and "11.12" in body, body
    own = got[f"recording.proof:{w.cams[4]}:gap:2026-12-11"]
    assert own["subject_kind"] == "camera" and "2 שע׳" in own["body"], own["body"]
    assert pushes(w) == 2


def test_different_gaps_of_a_few_cameras_stay_separate(site):
    w = site
    for i, cid in enumerate(w.cams):
        put(w, cid, gaps=[(2 + 3 * i, 4 + 3 * i)] if i < 3 else ())
    tick(w)
    assert set(open_rows(w)) == {f"recording.proof:{c}:gap:2026-12-11" for c in w.cams[:3]}


def test_two_cameras_with_the_same_gap_are_not_yet_many(site):
    w = site
    for i, cid in enumerate(w.cams):
        put(w, cid, gaps=[(2, 4)] if i < 2 else ())
    tick(w)
    assert set(open_rows(w)) == {f"recording.proof:{c}:gap:2026-12-11" for c in w.cams[:2]}


def test_a_recorder_full_of_different_gaps_is_still_one_alert(site):
    """A whole recorder recording in pieces (a wrong recording plan, a failing disk) is one cause too: never 16 alerts in one morning."""
    w = site
    for i, cid in enumerate(w.cams):
        put(w, cid, gaps=[(i, i + 1 + i / 10)])
    tick(w)
    got = open_rows(w)
    assert list(got) == [rec_key(w, "gap:2026-12-11")] and "16" in got[rec_key(w, "gap:2026-12-11")]["body"], list(got)
    assert pushes(w) == 1


def test_a_recorder_that_recorded_nothing_all_day_is_one_alert(site):
    w = site
    for cid in w.cams:
        put(w, cid, gaps=[(0, 24)], expect="events")
    tick(w)
    assert "לא הוקלט דבר" in open_rows(w)[rec_key(w, "gap:2026-12-11")]["body"]


def test_an_unanswered_night_keeps_the_alert_and_a_fixed_one_closes_it(site):
    w = site
    for cid in w.cams:
        put(w, cid, kept=6.8)
    tick(w)
    w.clock.now += dt.timedelta(days=1)
    for cid in w.cams:
        put(w, cid, DAY + dt.timedelta(days=1), kept=None, gap_state="unknown")
    tick(w)
    assert list(open_rows(w)) == [rec_key(w, "retention")], "unknown is not fixed"
    w.clock.now += dt.timedelta(days=1)
    for cid in w.cams[:-1]:
        put(w, cid, DAY + dt.timedelta(days=2), kept=20.0)
    put(w, w.cams[-1], DAY + dt.timedelta(days=2), kept=None, gap_state="unknown")
    tick(w)
    assert list(open_rows(w)) == [rec_key(w, "retention")], "the last camera was below when it last answered"
    w.clock.now += dt.timedelta(days=1)
    for cid in w.cams:
        put(w, cid, DAY + dt.timedelta(days=3), kept=20.0)
    tick(w)
    assert open_rows(w) == {}


# ---------------------------------------------------------------- the upgrade from 2.64.0

def as_2640(w, *, gaps: bool = False) -> None:
    """The open alerts exactly as 2.64.0 wrote them: one per camera (key, subject, params and link of its `tick`)."""
    with w.db.connection() as conn:
        for i, cid in enumerate(w.cams):
            name = "לובי" if i == 0 else f"מצלמה {i + 1}"
            base = {"origin": {"camera_id": cid, "day": DAY.isoformat()}, "link": "#/system/storage"}
            note = sysnote("recproof.below", days="6.8", target=14)
            got = notify.emit_full(conn, notify.Signal("recording.proof", "camera", cid, dedupe_key=f"recording.proof:{cid}:retention",
                                                       params={"name": name, "detail": note}, **base))
            assert got.action == "created"
            if gaps:
                note = sysnote("recproof.gap", day="11.12", longest=sysnote("recproof.hm", h=3, m=0), n=1)
                notify.emit_full(conn, notify.Signal("recording.proof", "camera", cid, dedupe_key=f"recording.proof:{cid}:gap:2026-12-11",
                                                     params={"name": name, "detail": note}, **base))


def test_sixteen_open_alerts_of_2_64_0_become_one_without_a_new_burst(site):
    w = site
    w.clock.now = NOON
    for cid in w.cams:
        put(w, cid, kept=6.8, expect="events")
    as_2640(w)
    before = {r["id"] for r in open_rows(w).values()}
    assert len(before) == 16 and pushes(w) == 16
    with w.db.connection() as conn:  # the administrator read one of them
        conn.execute("UPDATE notification_recipients SET read_at = ?", (iso_utc(NOON),))
    w.clock.now = NOON + dt.timedelta(hours=4)  # the upgrade
    w.tick()
    got = open_rows(w)
    assert list(got) == [rec_key(w, "retention")]
    r = got[rec_key(w, "retention")]
    assert r["id"] in before, "one of the old alerts goes on as the recorder's"
    assert (r["subject_kind"], r["subject_id"], r["place"]) == ("system", w.rid, "מקליט ראשי") and "16" in r["body"] and "לובי" not in r["title"]
    assert pushes(w) == 16, "no new push, mail or bell sound"
    closed = [x for x in w.rows("recording.proof") if x["state"] == "resolved"]
    assert len(closed) == 15 and {x["resolution"] for x in closed} == {"superseded"}
    with w.db.connection(mode="read") as conn:
        assert conn.execute("SELECT COUNT(*) FROM notification_recipients WHERE notification_id = ? AND read_at IS NULL", (r["id"],)).fetchone()[0] == 0
    assert [x["id"] for x in w.inbox(state="open")] == [r["id"]]
    w.tick()
    assert len(w.rows("recording.proof")) == 16 and pushes(w) == 16


def test_the_upgrade_with_a_resolve_notice_switched_on_sends_no_fifteen_all_clear_messages(site):
    w = site
    for cid in w.cams:
        put(w, cid, kept=6.8)
    as_2640(w)
    with w.db.connection() as conn:
        from smplwise.services import notify_policy

        notify_policy.get_policy(conn, "recording.proof")
        assert conn.execute("UPDATE notify_policies SET resolve_notice = 1 WHERE source = 'recording.proof'").rowcount == 1
    tick(w)
    assert len(open_rows(w)) == 1 and pushes(w) == 16


def test_an_acknowledged_alert_stays_acknowledged_after_the_upgrade(site):
    w = site
    for cid in w.cams:
        put(w, cid, kept=6.8)
    as_2640(w)
    with w.db.connection() as conn:
        conn.execute("UPDATE notifications SET state = 'acknowledged', acked_at = ? WHERE source = 'recording.proof'", (iso_utc(MORNING),))
    tick(w)
    assert [r["state"] for r in open_rows(w).values()] == ["acknowledged"]


def test_the_shared_gap_rows_of_2_64_0_collapse_too_and_a_fixed_camera_just_resolves(site):
    w = site
    for i, cid in enumerate(w.cams):
        put(w, cid, kept=6.8 if i else 20.0, gaps=[(2, 5)] if i < 15 else ())
    as_2640(w, gaps=True)
    assert len(open_rows(w)) == 32
    n = pushes(w)
    tick(w)
    assert set(open_rows(w)) == {rec_key(w, "retention"), rec_key(w, "gap:2026-12-11")} and pushes(w) == n


def test_an_upgrade_in_the_middle_of_the_night_s_check_waits_for_its_end(site):
    w = site
    as_2640(w)
    for cid in w.cams[:5]:
        put(w, cid, kept=6.8)
    for cid in w.cams[5:]:
        put(w, cid, DAY - dt.timedelta(days=1), kept=6.8)
    tick(w)
    assert len(open_rows(w)) == 16, "left as they are until the night is over"
    for cid in w.cams[5:]:
        put(w, cid, kept=6.8)
    tick(w)
    assert len(open_rows(w)) == 1


# ---------------------------------------------------------------- the first check

def record_all(hik, days: float = 20.0, until: dt.date = DAY + dt.timedelta(days=3)) -> None:  # noqa: F811
    lo, _ = lo_hi()
    hik.add(lo - dt.timedelta(days=days), lo_hi(until)[1], "CMR")


def test_the_first_check_after_an_install_waits_for_the_next_check_hour(fresh, hik):  # noqa: F811
    w = fresh
    record_all(hik)
    for minutes in (0, 1, 60, 600):  # 14:05 to 00:05
        assert rp.poll_once(w.db, w.settings, NOON + dt.timedelta(minutes=minutes)) == 0
    assert hik.calls == [], "nothing is asked of the recorder in the middle of the day"
    v = w.c.get(f"{API}/recording-proof").json()
    assert v["progress"]["checked"] == 0
    nxt = dt.datetime(2026, 12, 13, 2, 0, tzinfo=UTC)  # 04:00 on 13.12
    assert rp.poll_once(w.db, w.settings, nxt - dt.timedelta(minutes=1)) == 0
    assert rp.poll_once(w.db, w.settings, nxt) == 1
    assert w.cam in night(w, dt.date(2026, 12, 12))


def test_check_now_works_at_any_hour_also_right_after_the_install(fresh, hik):  # noqa: F811
    w = fresh
    record_all(hik)
    w.clock.now = NOON
    assert rp.poll_once(w.db, w.settings, NOON) == 0
    assert w.c.post(f"{API}/recording-proof/check").json()["checked"] is True
    assert rp.poll_once(w.db, w.settings, NOON + dt.timedelta(seconds=15)) == 1 and w.cam in night(w)


def test_a_restart_of_the_same_version_still_catches_up_a_missed_check_hour(fresh, hik):  # noqa: F811
    w = fresh
    record_all(hik)
    assert rp.poll_once(w.db, w.settings, NOON) == 0
    rp.reset()  # the add-on was down at 04:00 and came back at 09:30: an ordinary late check
    assert rp.poll_once(w.db, w.settings, dt.datetime(2026, 12, 13, 7, 30, tzinfo=UTC)) == 1


def test_an_upgrade_waits_and_a_night_already_begun_is_finished(fresh, hik):  # noqa: F811
    w = fresh
    record_all(hik)
    with w.db.connection() as conn:
        set_setting(conn, FIRST_KEY, json.dumps({"version": "2.0.0", "at": None}))
    assert rp.poll_once(w.db, w.settings, NOON) == 0
    with w.db.connection(mode="read") as conn:
        assert json.loads(get_setting(conn, FIRST_KEY)) == {"version": __version__, "at": iso_utc(NOON)}
    # another site, upgraded at 04:10 with part of the night's cameras checked: the rest of that night follows at once
    second = w.c.post(f"{API}/cameras", json={"channel": 2, "alias": "חניון"}).json()["id"]
    with w.db.connection() as conn:
        conn.execute("UPDATE cameras SET main_track = 101 WHERE id = ?", (second,))
        set_setting(conn, FIRST_KEY, json.dumps({"version": "2.0.0", "at": None}))
    put(w, w.cam)
    assert rp.poll_once(w.db, w.settings, MORNING) == 1 and set(night(w)) == {w.cam, second}


# ---------------------------------------------------------------- still filling

def disk(w, free_mb: int, *, total_mb: int = 2_000_000, at: dt.datetime | None = None) -> None:
    st = recorder_health.RecState(recorder_id=w.rid)
    st.reading = HealthReading(disks=(DiskReading("1", "ok", "ok", total_mb, free_mb),))
    st.reading_at = (at or w.clock.now).timestamp()
    recorder_health.STORE[w.rid] = st


def short_history(hik, days: float = 5.0) -> None:  # noqa: F811
    lo, hi = lo_hi()
    hik.add(hi - dt.timedelta(days=days), hi, "CMR")


def test_a_new_recorder_with_room_on_its_disk_is_still_filling_not_below(w, hik):  # noqa: F811
    short_history(hik)
    disk(w, 1_500_000)
    assert rp.poll_once(w.db, w.settings, MORNING) == 1
    r = night(w)[w.cam]
    assert (r["retention_state"], r["error"]) == ("filling", None) and r["days_kept"] == pytest.approx(5.2, abs=0.1)
    tick(w)
    assert open_rows(w) == {}
    v = w.c.get(f"{API}/recording-proof").json()
    cam = v["cameras"][0]
    assert (cam["state"], cam["retention_state"], cam["error"]) == ("filling", "filling", None)
    assert v["counts"]["filling"] == 1 and v["counts"]["below"] == 0 and v["counts"]["warn"] == 0 and v["progress"] == {"checked": 1, "total": 1}
    assert not any(i["id"] == "recording_proof" for i in w.c.get(f"{API}/health/summary").json()["items"])
    check = next(c for c in w.c.get(f"{API}/health/report").json()["checks"] if c["id"] == "recording_proof")
    assert check["status"] == "ok"
    with w.db.connection(mode="read") as conn:
        m = rp.month_summary(conn, "2026-12", MORNING)
    assert m["totals"]["filling"] == 1 and m["totals"]["below"] == 0 and m["totals"]["clean"] is False


@pytest.mark.parametrize("why", ["full", "unknown", "old reading"])
def test_few_days_on_a_full_or_unknown_disk_are_below_the_target(w, hik, why):  # noqa: F811
    short_history(hik)
    if why == "full":
        disk(w, 0)
    elif why == "old reading":
        disk(w, 1_500_000, at=MORNING - dt.timedelta(days=2))
    rp.poll_once(w.db, w.settings, MORNING)
    assert night(w)[w.cam]["retention_state"] == "below"
    tick(w)
    assert list(open_rows(w)) == [rec_key(w, "retention")]


def test_a_recorder_that_deletes_before_the_target_is_below_also_with_room_on_the_disk(w, hik):  # noqa: F811
    """A recorder set to keep seven days never fills its disk: its oldest recording moves on every night, so it is not "still filling"."""
    short_history(hik)
    disk(w, 1_500_000)
    put(w, w.cam, DAY - dt.timedelta(days=1), kept=5.0, oldest="2026-12-05T22:00:00Z")
    rp.poll_once(w.db, w.settings, MORNING)
    assert night(w)[w.cam]["retention_state"] == "below"
    # while the oldest recording stays where it is the recorder has deleted nothing
    with w.db.connection() as conn:
        conn.execute("DELETE FROM recording_proof_days")
    put(w, w.cam, DAY - dt.timedelta(days=1), kept=4.0, oldest=iso_utc(lo_hi()[1] - dt.timedelta(days=5)))
    rp.poll_once(w.db, w.settings, MORNING)
    assert night(w)[w.cam]["retention_state"] == "filling"


def test_the_certificate_counts_a_filling_night_as_below_and_says_why(w):
    december(w, w.cam, recorded=86400, expect="continuous")
    for d in (1, 2, 3):
        put(w, w.cam, dt.date(2026, 12, d), kept=2.0, retention="filling")
    m = model(w)
    c = m["cameras"][0]
    assert c["marks"][:4] == "BBBO" and (c["days_below"], c["days_filling"], m["totals"]["filling_days"]) == (3, 3, 3)
    assert m["totals"]["clean"] is False and m["totals"]["ok_days"] == 8, "the target was not kept: never counted as fine"
    for lang in ("he", "en"):
        assert any("3" in n for n in engine.camera_notes(c, m, lang))


def test_no_table_change_is_needed_and_an_older_version_reads_filling_as_below(w):
    put(w, w.cam, kept=5.0, retention="filling")
    with w.db.connection(mode="read") as conn:
        raw = conn.execute("SELECT retention_state, error FROM recording_proof_days").fetchone()
    assert tuple(raw) == ("below", "still_filling")


# ================================================================ 3. the building report

def build(w, month: str, sections=("summary", "recording"), lang: str = "he") -> dict:
    with w.db.connection(mode="read") as conn:
        return br.build(conn, None, list(sections), month, lang, w.clock.now.timestamp(), allowed=lambda s: None)


@pytest.mark.parametrize("lang", ["he", "en"])
def test_a_month_without_a_checked_night_never_reads_zero_gaps(w, lang):
    put(w, w.cam)  # December has a night, November none
    m = build(w, "2026-11", lang=lang)
    assert "recording" not in m["data"] and {"section": "recording", "reason": "no_data"} in m["omitted"]
    html, lines = br.html_of(m), " ".join(t for t, _ in br.plain_lines(m))
    why = br.LABELS[lang]["why_no_night"]
    assert why in html and why in lines, "said as not measured"
    assert br.LABELS[lang]["recording"] not in br.nothing_line(m), "not 'nothing to report'"
    assert "recording" in build(w, "2026-12", lang=lang)["data"]


def test_a_partly_checked_month_says_how_many_nights_are_unknown_in_the_summary(w):
    put(w, w.cam)
    m = build(w, "2026-12")
    text = next(x["text"] for x in m["data"]["summary"] if x["section"] == "recording")
    assert "0 חורים" in text and "10 לילות" in text, text
    put_all = [put(w, w.cam, dt.date(2026, 12, d)) for d in range(1, 12)]
    assert len(put_all) == 11
    text = next(x["text"] for x in build(w, "2026-12")["data"]["summary"] if x["section"] == "recording")
    assert "לילות" not in text, text


@pytest.mark.parametrize("lang", ["he", "en"])
def test_available_since_the_measurement_began_not_for_the_whole_month(lang):
    from smplwise.services import building_report_layout as layout

    d = {"cameras": 16, "full": 16, "avg_pct": 100.0, "outages": 0, "down_min": 0, "lowest": [], "recorders": [], "measured_from": "2026-11-14T10:00:00Z"}
    L = bx.LABELS_EXTRA[lang]
    part, whole = layout.body_of("uptime", d, lang), layout.body_of("uptime", {**d, "measured_from": None}, lang)
    assert br.E(L["up_all_full"]) not in part and "14.11.2026" in part.split('data-measured="partial"')[1].split("lede")[1]
    assert br.E(L["up_all_full"]) in whole


def test_provision_unknown_record_type_is_judged_strictly(settings, prov, clock):  # noqa: F811
    from test_recording_proof_2640 import _prov_app

    prov.record_types.append("somethingnew")  # the unit lists a type we do not know, so it is asked for
    prov.recordings = {1: [("2026-12-01 10:00:00", 3600, "schedule"), ("2026-12-11 00:00:00", 6 * 3600, "somethingnew"),
                           ("2026-12-11 16:00:00", 8 * 3600, "somethingnew")]}
    app, s, client, cam = _prov_app(settings, prov)
    try:
        installed_before(app.state.db)
        clock.now = MORNING
        assert rp.poll_once(app.state.db, s, MORNING) == 1
        with app.state.db.connection(mode="read") as conn:
            r = rp.day_rows(conn, DAY.isoformat())[cam]
        assert (r["expect"], r["gap_state"], r["longest_gap_s"]) == ("continuous", "gap", 10 * 3600)
    finally:
        client.__exit__(None, None, None)


def test_pure_grouping_of_shared_gaps():
    many = {f"c{i}": [(1000.0 + i * 20, 9000.0 + i * 20)] for i in range(5)}
    many["c0"].append((20000.0, 30000.0))
    cams, shared, own = rp.group_gaps(many)
    assert cams == set(many) and shared == [(1000.0, 9000.0)] and own == {"c0": [(20000.0, 30000.0)]}
    assert rp.group_gaps({"a": [(0.0, 10.0)], "b": [(0.0, 10.0)]}) == (set(), [], {"a": [(0.0, 10.0)], "b": [(0.0, 10.0)]})
    assert rp.group_gaps({}) == (set(), [], {})
    assert rp.SHARED_GAP_MIN == 3
