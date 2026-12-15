"""PROOF-FIX-2641, the independent review of 14.12 (docs/changes/PROOF-FIX-2641.md, section 9): one block per finding, and the integration with
REPORTS-FLAKES-2641 - the screen's preview, the PDF, the plain text and the e-mail of the monthly report say the same."""
from __future__ import annotations

import datetime as dt
import html
import json
import logging
import re
from pathlib import Path

import pytest
from notify_src_world import API, clock, fake_push  # noqa: F401 - fixtures
from test_recording_proof_2640 import hik, lo_hi, prov  # noqa: F401 - fixtures and helpers
from test_recording_proof_fix_2641 import (  # noqa: F401 - the same world (fixtures) and helpers
    DAY,
    MORNING,
    H,
    _clean,
    as_2640,
    build,
    december,
    disk,
    fresh,
    installed_before,
    model,
    night,
    open_rows,
    pushes,
    put,
    rec_key,
    site,
    tick,
    w,
)
from test_storage import _track

from smplwise.count_form import fmt
from smplwise.errors import ApiError
from smplwise.services import building_report as br
from smplwise.services import health_report, insights_delivery, nvr, recorder_health, recordings
from smplwise.services import recording_certificate as rc
from smplwise.services import recording_certificate_engine as engine
from smplwise.services import recording_proof as rp
from smplwise.services.recorders import provision_playback as pp
from smplwise.services.timeutil import iso_utc

LANGS = ("he", "en")
NEXT = DAY + dt.timedelta(days=1)


def issue(w, month: str = "2026-12") -> dict:  # noqa: F811
    r = w.c.post(f"{API}/recording-proof/certificates", json={"month": month})
    assert r.status_code == 201, r.text
    return w.c.get(f"{API}/recording-proof/certificates").json()["certificates"][0]


def month(w, text: str = "2026-12") -> dict:  # noqa: F811
    with w.db.connection(mode="read") as conn:
        return rp.month_summary(conn, text, w.clock.now)


def notices(w) -> int:  # noqa: F811
    """"All clear" messages queued for the recipients."""
    with w.db.connection(mode="read") as conn:
        rows = conn.execute("SELECT payload_json FROM notify_outbox WHERE kind = 'dispatch'").fetchall()
    return sum(json.loads(r[0]).get("mode") == "resolved" for r in rows)


def resolve_notice_on(w) -> None:  # noqa: F811
    with w.db.connection() as conn:
        from smplwise.services import notify_policy

        notify_policy.get_policy(conn, rp.SOURCE)
        assert conn.execute("UPDATE notify_policies SET resolve_notice = 1 WHERE source = ?", (rp.SOURCE,)).rowcount == 1


def closed(w) -> dict[str, str]:  # noqa: F811
    return {r["dedupe_key"]: r["resolution"] for r in w.rows(rp.SOURCE) if r["state"] == "resolved"}


# ================================================================ 1. a night with the weaker check is never a fine day

def test_a_night_with_the_weaker_check_has_a_mark_of_its_own_and_is_not_a_fine_day(w):  # noqa: F811
    december(w, w.cam, recorded=50400)
    m = model(w)
    c, t = m["cameras"][0], m["totals"]
    assert c["marks"].strip("-") == "W" * 11 and (c["days_ok"], c["days_weaker"], c["days_checked"]) == (0, 11, 11)
    assert (t["ok_days"], t["ok_pct"], t["weaker_days"], t["clean"]) == (0, "0.0", 11, False)
    assert m["recorders"][0]["weaker_days"] == 11
    assert engine.result_of(m) == "partial"


@pytest.mark.parametrize("lang", LANGS)
def test_the_headline_says_that_not_everything_was_checked(w, lang):  # noqa: F811
    december(w, w.cam, recorded=50400)
    m, L = model(w), engine.LABELS[lang]
    head = engine.verdict_text(m, lang)
    assert engine.count_words(0, "gaps", lang) not in head, head
    said = engine.verdict_lines(m, lang)
    assert said == [L["fine_weaker"], fmt(L["weaker"], n=11)]
    assert engine.pct_word(m, lang) == L["pct_word_weaker"] != L["pct_word"], "0 % is not '0 % were fine'"


def test_a_mixed_month_counts_only_the_fully_checked_nights_as_fine(w):  # noqa: F811
    december(w, w.cam, recorded=86400, expect="continuous", days=range(1, 9))
    december(w, w.cam, recorded=50400, days=range(9, 12))
    m = model(w)
    assert m["cameras"][0]["marks"].strip("-") == "O" * 8 + "W" * 3
    assert (m["totals"]["ok_days"], m["totals"]["ok_pct"], engine.result_of(m)) == (8, "72.7", "partial")


@pytest.mark.parametrize(("spoil", "mark"), [
    ({"gaps": [(0, 24)], "expect": "events"}, "G"), ({"kept": 3.0, "recorded": 50400, "expect": "events"}, "B"), ({"kept": None, "gap_state": "unknown"}, "U")])
def test_anything_really_wrong_is_still_a_problem(w, spoil, mark):  # noqa: F811
    december(w, w.cam, recorded=50400, days=range(1, 11))
    put(w, w.cam, dt.date(2026, 12, 11), **spoil)
    m = model(w)
    assert m["cameras"][0]["marks"].strip("-") == "W" * 10 + mark and engine.result_of(m) == "problem"


def test_a_fully_checked_month_stays_clean(w):  # noqa: F811
    december(w, w.cam, recorded=86400, expect="continuous")
    m = model(w)
    assert m["totals"]["clean"] is True and engine.result_of(m) == "clean"
    for lang in LANGS:
        assert engine.verdict_lines(m, lang) == [engine.LABELS[lang]["clean"]] and engine.pct_word(m, lang) == engine.LABELS[lang]["pct_word"]
        assert engine.count_words(0, "gaps", lang) in engine.verdict_text(m, lang)


NIGHTS = {
    "fine": {"recorded": 86400}, "weaker": {"recorded": 50400, "expect": "events"}, "filling": {"kept": 3.0, "retention": "filling"},
    "below": {"kept": 3.0}, "gap": {"gaps": [(2, 5)]}, "unknown": {"kept": None, "gap_state": "unknown"}, "missing": None,
}


@pytest.mark.parametrize("what", NIGHTS)
def test_the_certificate_and_the_report_have_one_rule_for_clean(w, what):  # noqa: F811
    december(w, w.cam, recorded=86400, expect="continuous", days=range(1, 12))
    if NIGHTS[what] is None:
        with w.db.connection() as conn:
            conn.execute("DELETE FROM recording_proof_days WHERE day = '2026-12-05'")
    else:
        put(w, w.cam, dt.date(2026, 12, 5), **NIGHTS[what])
    cert, rep = model(w)["totals"], month(w)["totals"]
    assert cert["clean"] is rep["clean"] is (what == "fine"), (what, cert["clean"], rep["clean"])
    assert rep["below"] == cert["cameras_below"] and rep["events_days"] == cert["events_days"], "the same counts in both documents"


def test_a_table_of_the_certificate_never_prints_0_gaps_for_a_camera_that_was_only_partly_checked(w):  # noqa: F811
    put(w, w.cam, recorded=50400, expect="events")
    m = model(w)
    assert engine.gaps_cell(0, m["cameras"], "en") == "Partly checked" and engine.gaps_cell(0, m["cameras"], "he") == "נבדק חלקית"
    assert engine.gaps_cell(2, m["cameras"], "en") == "2", "a gap that was found is said"
    fine = [{"expect": "continuous", "days_events": 0}]
    assert engine.gaps_cell(0, fine, "en") == "0" and engine.gaps_cell(0, [*fine, *m["cameras"]], "en") == "Partly checked"
    assert engine.gaps_cell(0, [{"expect": "events"}], "en") == "Partly checked", "a certificate of 2.64.0 did not count them"


def issued_by_2640(w, monkeypatch, *, expect: str = "events") -> dict:  # noqa: F811
    """A certificate as 2.64.0 issued it: events nights are "O", no count of them anywhere, `clean`."""
    december(w, w.cam, recorded=50400 if expect == "events" else 86400, expect=expect)
    real = rc.build_model

    def old(*a, **k):
        m = real(*a, **k)
        for c in m["cameras"]:
            c["marks"] = c["marks"].replace("W", "O")
            c["days_ok"] = c["marks"].count("O")
            c["ok_pct"] = rc._pct(c["days_ok"], c["days_in_service"])
            for gone in ("days_events", "days_weaker", "days_filling"):
                c.pop(gone, None)
        t = m["totals"]
        t["ok_days"] = t["camera_days"]
        t["ok_pct"], t["clean"] = "100.0", True
        for gone in ("events_days", "weaker_days", "filling_days"):
            t.pop(gone, None)
        for r in m["recorders"]:
            r["ok_days"], r["ok_pct"] = r["camera_days"], "100.0"
            r.pop("weaker_days", None)
        return m

    monkeypatch.setattr(rc, "build_model", old)
    got = issue(w)
    monkeypatch.setattr(rc, "build_model", real)
    return got


def test_a_certificate_issued_by_2_64_0_still_verifies_and_is_not_shown_as_clean(w, monkeypatch):  # noqa: F811
    got = issued_by_2640(w, monkeypatch)
    assert got["valid"] is True and got["totals"]["ok_pct"] == "100.0", "the signed numbers stay as they were signed"
    assert (got["totals"]["clean"], got["totals"]["result"], got["totals"]["events_days"]) == (False, "partial", None)
    v = w.c.post(f"{API}/recording-proof/certificates/verify", json={"code": got["code"]}).json()
    assert v["valid"] is True and v["found"] is True
    d = w.c.get(f"{API}/recording-proof/certificates/{got['id']}").json()
    assert d["signature"]["valid"] is True and d["totals"]["result"] == "partial"
    for lang in LANGS:
        L = engine.LABELS[lang]
        assert engine.verdict_lines(d["model"], lang) == [L["fine_weaker"], L["weaker_some"]]
        assert engine.count_words(0, "gaps", lang) not in engine.verdict_text(d["model"], lang)


def test_a_2_64_0_certificate_of_round_the_clock_cameras_stays_clean(w, monkeypatch):  # noqa: F811
    got = issued_by_2640(w, monkeypatch, expect="continuous")
    assert (got["valid"], got["totals"]["clean"], got["totals"]["result"]) == (True, True, "clean")


def pct_colour(w, lang: str = "en") -> tuple[int, int, int]:  # noqa: F811
    """The colour of the large percentage on page one of the printed certificate."""
    pymupdf = pytest.importorskip("pymupdf")
    with w.db.connection(mode="read") as conn:
        row = dict(conn.execute("SELECT * FROM recording_certificates ORDER BY issued_at DESC LIMIT 1").fetchone())
    doc = pymupdf.open(stream=engine.render_fpdf2(rc.doc_model(row, lang)), filetype="pdf")
    spans = [s for b in doc[0].get_text("dict")["blocks"] for ln in b.get("lines", []) for s in ln["spans"]]
    big = max((s for s in spans if "%" in s["text"]), key=lambda s: s["size"])
    return (big["color"] >> 16 & 255, big["color"] >> 8 & 255, big["color"] & 255)


def test_the_printed_certificate_is_neither_green_nor_an_alarm_for_weaker_nights(w, monkeypatch):  # noqa: F811
    pytest.importorskip("fpdf")
    december(w, w.cam, recorded=50400)
    issue(w)
    assert pct_colour(w) not in (engine.GREEN, engine.AMBER)


def test_an_old_certificate_printed_again_is_not_green_either(w, monkeypatch):  # noqa: F811
    pytest.importorskip("fpdf")
    issued_by_2640(w, monkeypatch)
    assert pct_colour(w) not in (engine.GREEN, engine.AMBER)


@pytest.mark.parametrize(("kept", "colour"), [(20.0, "GREEN"), (3.0, "AMBER")])
def test_the_other_two_tones_stay(w, kept, colour):  # noqa: F811
    pytest.importorskip("fpdf")
    december(w, w.cam, recorded=86400, expect="continuous", days=range(1, 11))
    put(w, w.cam, dt.date(2026, 12, 11), kept=kept)
    issue(w)
    assert pct_colour(w) == getattr(engine, colour)


# ================================================================ 2. a replaced disk is below, not "still filling"

def test_a_replaced_disk_is_below_on_every_night_until_the_target_is_met(w, hik):  # noqa: F811
    for d in range(1, 10):
        put(w, w.cam, dt.date(2026, 12, d), kept=20.0, oldest="2026-11-12T00:00:00Z")
    lo, _ = lo_hi()
    hik.add(lo + 8 * H, lo_hi(DAY + dt.timedelta(days=6))[1], "CMR")  # formatted on 11.12 at 08:00
    disk(w, 1_900_000)
    states, alerts = [], []
    for i in range(4):
        w.clock.now = MORNING + dt.timedelta(days=i)
        disk(w, 1_900_000)
        recordings.invalidate()
        assert rp.poll_once(w.db, w.settings, w.clock.now) == 1
        states.append(night(w, DAY + dt.timedelta(days=i))[w.cam]["retention_state"])
        tick(w)
        alerts.append(rec_key(w, "retention") in open_rows(w))
    assert states == ["below"] * 4 and alerts == [True] * 4, "1 of 14 days kept is not 'the recording is fine'"


def test_a_disk_replaced_after_the_night_s_check_is_seen_by_check_again_now(w, hik):  # noqa: F811
    put(w, w.cam, kept=20.0, oldest="2026-11-20T00:00:00Z")
    hik.add(MORNING - H, MORNING + H, "CMR")
    disk(w, 1_900_000)
    res = rp.DayResult(camera_id=w.cam, day=DAY.isoformat(), recorder_id=w.rid, retention_state="below", oldest_at=iso_utc(MORNING - H), days_kept=0.0)
    with w.db.connection(mode="read") as conn:
        assert rp.still_filling(conn, res, MORNING) is False


def test_a_new_recorder_keeps_filling_night_after_night(w, hik):  # noqa: F811
    lo, _ = lo_hi()
    hik.add(lo - dt.timedelta(days=4), lo_hi(DAY + dt.timedelta(days=6))[1], "CMR")
    states = []
    for i in range(4):
        w.clock.now = MORNING + dt.timedelta(days=i)
        disk(w, 1_500_000)
        recordings.invalidate()
        rp.poll_once(w.db, w.settings, w.clock.now)
        states.append(night(w, DAY + dt.timedelta(days=i))[w.cam]["retention_state"])
    assert states == ["filling"] * 4


# ================================================================ 3. below -> filling is not a recovery

def test_an_alert_that_turns_into_still_filling_closes_without_an_all_clear(site):  # noqa: F811
    w = site  # noqa: F811
    resolve_notice_on(w)
    for cid in w.cams:
        put(w, cid, kept=3.0)  # the disk was not read that night, so it was "below"
    tick(w)
    assert list(open_rows(w)) == [rec_key(w, "retention")]
    w.clock.now += dt.timedelta(days=1)
    for cid in w.cams:
        put(w, cid, NEXT, kept=4.0, retention="filling")
    tick(w)
    assert open_rows(w) == {} and closed(w) == {rec_key(w, "retention"): "superseded"} and notices(w) == 0


def test_the_2_64_0_rows_of_a_filling_recorder_close_without_sixteen_all_clears(site):  # noqa: F811
    w = site  # noqa: F811
    resolve_notice_on(w)
    for cid in w.cams:
        put(w, cid, kept=4.0, retention="filling")
    as_2640(w)
    tick(w)
    assert open_rows(w) == {} and set(closed(w).values()) == {"superseded"} and len(closed(w)) == 16 and notices(w) == 0


def test_a_real_recovery_still_says_so(site):  # noqa: F811
    """The alert named one camera that keeps enough days now; another recorder-mate that is filling was never part of it."""
    w = site  # noqa: F811
    resolve_notice_on(w)
    for i, cid in enumerate(w.cams):
        put(w, cid, kept=3.0 if i == 0 else 20.0)
    tick(w)
    w.clock.now += dt.timedelta(days=1)
    for i, cid in enumerate(w.cams):
        put(w, cid, NEXT, kept=4.0 if i == 1 else 20.0, retention="filling" if i == 1 else None)
    tick(w)
    assert closed(w) == {rec_key(w, "retention"): "condition_ended"} and notices(w) == 1


# ================================================================ 4. a silent camera keeps the alert that names it

GAP = f"gap:{DAY.isoformat()}"


def shared_gap(w, n: int) -> None:  # noqa: F811
    for i, cid in enumerate(w.cams):
        put(w, cid, gaps=[(2, 5)] if i < n else ())
    tick(w)
    assert list(open_rows(w)) == [rec_key(w, GAP)]


def test_a_recorder_s_gap_alert_stays_while_one_of_its_cameras_does_not_answer(site):  # noqa: F811
    w = site  # noqa: F811
    shared_gap(w, 4)
    for day, silent in ((NEXT, w.cams[:4]), (NEXT + dt.timedelta(days=1), w.cams[3:4])):  # all four, then one of them
        w.clock.now += dt.timedelta(days=1)
        for cid in w.cams:
            put(w, cid, day, **({"kept": None, "gap_state": "unknown"} if cid in silent else {}))
        tick(w)
        assert list(open_rows(w)) == [rec_key(w, GAP)], f"{len(silent)} silent"
    w.clock.now += dt.timedelta(days=1)
    for cid in w.cams:
        put(w, cid, NEXT + dt.timedelta(days=2))
    tick(w)
    assert open_rows(w) == {}


def test_a_silent_camera_that_was_not_part_of_the_gap_does_not_hold_the_alert(site):  # noqa: F811
    w = site  # noqa: F811
    shared_gap(w, 3)
    w.clock.now += dt.timedelta(days=1)
    for i, cid in enumerate(w.cams):
        put(w, cid, NEXT, **({"kept": None, "gap_state": "unknown"} if i >= 4 else {}))
    tick(w)
    assert open_rows(w) == {}, "12 of 16 silent, but the three cameras of the alert recorded without a gap"


def check_again(w, gaps: dict[int, list], silent: tuple[int, ...] = ()) -> None:  # noqa: F811
    """"Check again now": the same day's results are written again a few minutes later."""
    w.clock.now += dt.timedelta(minutes=20)
    for i, cid in enumerate(w.cams):
        put(w, cid, gaps=gaps.get(i, ()), **({"kept": None, "gap_state": "unknown"} if i in silent else {}))
    tick(w)


def test_the_members_follow_a_new_check_of_the_same_day(site):  # noqa: F811
    """Five cameras, then three of them on a second check: a camera that was cleared does not hold the alert the next night."""
    w = site  # noqa: F811
    shared_gap(w, 5)
    check_again(w, {0: [(2, 5)], 1: [(2, 5)], 2: [(2, 5)]})
    w.clock.now += dt.timedelta(days=1)
    for i, cid in enumerate(w.cams):
        put(w, cid, NEXT, **({"kept": None, "gap_state": "unknown"} if i == 4 else {}))
    tick(w)
    assert open_rows(w) == {}


# ================================================================ 5. check again: three cameras become two

def test_a_shared_gap_that_shrinks_to_two_cameras_is_handed_over_without_a_message(site):  # noqa: F811
    w = site  # noqa: F811
    resolve_notice_on(w)
    shared_gap(w, 3)
    n, first = pushes(w), open_rows(w)[rec_key(w, GAP)]
    with w.db.connection() as conn:
        conn.execute("UPDATE notification_recipients SET read_at = ?", (iso_utc(MORNING),))
    check_again(w, {0: [(2, 5)], 2: [(2, 5)]})
    got = open_rows(w)
    assert set(got) == {f"recording.proof:{w.cams[0]}:{GAP}", f"recording.proof:{w.cams[2]}:{GAP}"}
    assert pushes(w) == n and notices(w) == 0, "nobody is told again, and nobody is told it ended"
    assert first["id"] in {r["id"] for r in got.values()}, "the notification a phone already shows goes on"
    for i in (0, 2):
        r = got[f"recording.proof:{w.cams[i]}:{GAP}"]
        name = "לובי" if i == 0 else "מצלמה 3"
        assert (r["subject_kind"], r["subject_id"], r["place"]) == ("camera", w.cams[i], name), dict(r)
        assert name in r["body"] and "המקליט" not in r["body"] and r["first_at"] == first["first_at"]
    with w.db.connection(mode="read") as conn:
        unread = conn.execute("SELECT COUNT(*) FROM notification_recipients r JOIN notifications n ON n.id = r.notification_id "
                              "WHERE n.state != 'resolved' AND r.read_at IS NULL").fetchone()[0]
        each = conn.execute("SELECT COUNT(DISTINCT notification_id) FROM notification_recipients").fetchone()[0]
    assert unread == 0 and each == 2, "read stays read, and both rows have their recipients"
    assert {x["id"] for x in w.inbox(state="open")} == {r["id"] for r in got.values()}
    w.clock.now += dt.timedelta(days=1)
    for cid in w.cams:
        put(w, cid, NEXT)
    tick(w)
    assert open_rows(w) == {}


def test_an_acknowledged_shared_gap_stays_acknowledged_in_both_rows(site):  # noqa: F811
    w = site  # noqa: F811
    shared_gap(w, 3)
    with w.db.connection() as conn:
        conn.execute("UPDATE notifications SET state = 'acknowledged', acked_at = ? WHERE source = 'recording.proof'", (iso_utc(MORNING),))
    check_again(w, {0: [(2, 5)], 1: [(2, 5)]})
    assert [r["state"] for r in open_rows(w).values()] == ["acknowledged", "acknowledged"]


def test_a_camera_that_leaves_a_gap_that_goes_on_is_not_announced_again(site):  # noqa: F811
    w = site  # noqa: F811
    shared_gap(w, 4)
    n = pushes(w)
    check_again(w, {0: [(2, 5)], 1: [(2, 5)], 2: [(2, 5)], 3: [(9, 12)]})
    assert set(open_rows(w)) == {rec_key(w, GAP), f"recording.proof:{w.cams[3]}:{GAP}"} and pushes(w) == n


def test_a_camera_with_a_gap_nobody_was_told_about_is_a_new_alert(site):  # noqa: F811
    w = site  # noqa: F811
    shared_gap(w, 3)
    n = pushes(w)
    check_again(w, {0: [(2, 5)], 1: [(2, 5)], 2: [(2, 5)], 7: [(9, 12)]})
    assert f"recording.proof:{w.cams[7]}:{GAP}" in open_rows(w) and pushes(w) == n + 1


def test_a_second_check_with_a_camera_that_does_not_answer_changes_nothing(site):  # noqa: F811
    w = site  # noqa: F811
    shared_gap(w, 3)
    n = pushes(w)
    check_again(w, {0: [(2, 5)]}, silent=(2,))
    assert list(open_rows(w)) == [rec_key(w, GAP)] and pushes(w) == n


# ================================================================ 6. health names the cameras that are still filling

def test_health_says_how_many_cameras_are_still_filling_and_partly_checked(site):  # noqa: F811
    w = site  # noqa: F811
    for i, cid in enumerate(w.cams):
        put(w, cid, kept=4.0 if i < 12 else 20.0, retention="filling" if i < 12 else None, **({"recorded": 50400, "expect": "events"} if i == 15 else {}))
    check = next(c for c in w.c.get(f"{API}/health/report").json()["checks"] if c["id"] == "recording_proof")
    assert check["status"] == "ok"
    assert "12 מצלמות עוד לא הגיעו ליעד" in check["detail"] and "מצלמה אחת נבדקה חלקית" in check["detail"], check["detail"]


def test_health_says_nothing_more_than_before_when_there_is_nothing_to_add(site):  # noqa: F811
    w = site  # noqa: F811
    for cid in w.cams:
        put(w, cid)
    check = next(c for c in w.c.get(f"{API}/health/report").json()["checks"] if c["id"] == "recording_proof")
    assert check["detail"] == str(health_report.t("health.recproof.detail", cameras=16, gap=0, below=0, unknown=0))


# ================================================================ 7. the nightly card

def test_the_nightly_result_of_a_weaker_check_is_a_state_of_its_own(w):  # noqa: F811
    put(w, w.cam, expect="events", recorded=50400)
    v = w.c.get(f"{API}/recording-proof").json()
    assert v["cameras"][0]["state"] == "weaker" and (v["counts"]["weaker"], v["counts"]["ok"], v["counts"]["warn"]) == (1, 0, 0)
    assert v["progress"] == {"checked": 1, "total": 1}
    put(w, w.cam, expect="events", recorded=86400)
    v = w.c.get(f"{API}/recording-proof").json()
    assert v["cameras"][0]["state"] == "ok" and v["counts"]["weaker"] == 0, "a day recorded in full hides nothing"


# ================================================================ 9. a type nobody knows

@pytest.mark.parametrize("raw", ["EVENT", "SMART", "PIR", "AUDIODETECTION", "AUDIOEXCEPTION", "SCENECHANGEDETECTION", "INTELLIGENT", "LOITERING",
                                 "VEHICLEDETECTION", "sceneChangeDetection"])
def test_the_smart_names_are_events(raw):
    assert recordings._kind(raw) == "event"


@pytest.mark.parametrize("raw", ["smart", "event", "PIR", "Intelligent"])
def test_the_provision_smart_names_are_events_and_the_event_filter_asks_for_them(raw):
    assert pp.kind_of(raw) == "event" and raw.lower() in {n.lower() for n in pp.RECTYPES_BY_KIND["event"]}
    assert {n.lower() for names in pp.RECTYPES_BY_KIND.values() for n in names} == set(pp.KIND_BY_RECTYPE), "the two tables hold the same names"


@pytest.mark.parametrize("raw", ["SOMETHINGNEW", ""])
def test_one_recording_of_an_unknown_type_does_not_turn_a_motion_camera_into_a_nightly_alert(w, hik, raw, caplog):  # noqa: F811
    caplog.set_level(logging.INFO, logger="smplwise.recordings")
    recordings._kind.cache_clear()
    lo, _ = lo_hi()
    hik.add(lo - dt.timedelta(days=20), lo - dt.timedelta(days=20) + H, "MOTION")
    for h in (7, 9, 13, 18):
        hik.add(lo + h * H, lo + h * H + dt.timedelta(minutes=20), "MOTION")
    hik.add(lo + 21 * H, lo + 21 * H + dt.timedelta(minutes=5), raw)
    rp.poll_once(w.db, w.settings, MORNING)
    r = night(w)[w.cam]
    assert (r["expect"], r["gap_state"]) == ("events", "ok") and rp.weaker_check(r), "the weaker check, and it is counted as weaker"
    tick(w)
    assert open_rows(w) == {} and pushes(w) == 0
    assert not raw or any("SOMETHINGNEW" in x.getMessage() for x in caplog.records), "and the log names the type"
    assert model(w)["cameras"][0]["marks"].strip("-")[-1] == "W" and month(w)["totals"]["events_days"] == 1


def test_an_unknown_type_on_a_camera_that_records_around_the_clock_is_still_judged_strictly(w, hik):  # noqa: F811
    for d in range(5, 11):
        put(w, w.cam, dt.date(2026, 12, d), recorded=86400)
    lo, hi = lo_hi()
    hik.add(lo - dt.timedelta(days=20), lo + 6 * H, "SOMETHINGNEW")
    hik.add(lo + 16 * H, hi, "SOMETHINGNEW")
    rp.poll_once(w.db, w.settings, MORNING)
    r = night(w)[w.cam]
    assert (r["expect"], r["gap_state"], r["longest_gap_s"]) == ("continuous", "gap", 10 * 3600)


@pytest.mark.parametrize("habit", [True, False])
def test_the_same_rule_on_a_provision_recorder(settings, prov, clock, habit):  # noqa: F811
    from test_recording_proof_2640 import _prov_app

    prov.record_types.append("somethingnew")
    prov.recordings = {1: [("2026-12-01 10:00:00", 3600, "schedule"), ("2026-12-11 00:00:00", 6 * 3600, "somethingnew"),
                           ("2026-12-11 16:00:00", 8 * 3600, "somethingnew")]}
    app, s, client, cam = _prov_app(settings, prov)
    try:
        installed_before(app.state.db)
        clock.now = MORNING
        if habit:
            with app.state.db.connection() as conn:
                for d in range(6, 11):
                    rp.store_result(conn, rp.DayResult(camera_id=cam, day=f"2026-12-{d:02d}", gap_state="ok", retention_state="ok", day_s=86400, recorded_s=86400))
        assert rp.poll_once(app.state.db, s, MORNING) == 1
        with app.state.db.connection(mode="read") as conn:
            r = rp.day_rows(conn, DAY.isoformat())[cam]
        assert (r["expect"], r["gap_state"]) == (("continuous", "gap") if habit else ("events", "ok"))
        assert rp.weaker_check(r) is not habit
    finally:
        client.__exit__(None, None, None)


# ================================================================ the delta review, N1: the recorder's own plan, and holes that go on

WEEK = ("Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday")  # DAY is a Friday


def plan(**modes: str) -> list[nvr.TrackSchedule]:
    """The recorder's answer, shaped like the lab's: whole days of one mode, DefaultRecordingMode CMR on every track. plan(t101="CMR")."""
    body = "".join(_track(int(t[1:]), m) for t, m in modes.items())
    got = nvr.parse_tracks_schedule(f"<TrackList>{body}</TrackList>")
    assert {t.default_mode for t in got} == {"CMR"} and [t.modes for t in got] == [[m] for m in modes.values()]
    return got


def holed_day(hik, raw: str = "SOMETHINGNEW", day: dt.date = DAY) -> None:  # noqa: F811
    """Recorded from midnight but for the ten hours from 06:00."""
    lo, hi = lo_hi(day)
    hik.add(lo, lo + 6 * H, raw)
    hik.add(lo + 16 * H, hi, raw)


def checked(w, day: dt.date = DAY) -> tuple:  # noqa: F811
    r = night(w, day)[w.cam]
    return r["expect"], r["gap_state"], r["longest_gap_s"]


def gap_alerts(w) -> int:  # noqa: F811
    """Open gap alerts (these young recorders also have a days-kept alert)."""
    return sum(":gap:" in key for key in open_rows(w))


STRICT = ("continuous", "gap", 10 * 3600)


@pytest.mark.parametrize("raw", ["SOMETHINGNEW", "", "MOTION"])
def test_a_camera_the_recorder_plans_continuously_is_judged_strictly_on_its_first_night(w, hik, raw):  # noqa: F811
    """No earlier night, no full day, and a type that is unknown (or wrong): the recorder's plan is the evidence."""
    hik.plan = plan(t101="CMR")
    holed_day(hik, raw)
    assert rp.poll_once(w.db, w.settings, MORNING) == 1
    assert checked(w) == STRICT
    tick(w)
    assert gap_alerts(w) == 1


def test_the_lab_s_recorder_ten_cameras_on_motion_and_six_around_the_clock(site, hik):  # noqa: F811
    w = site  # noqa: F811
    with w.db.connection() as conn:
        conn.execute("UPDATE cameras SET main_track = channel * 100 + 1")
    hik.plan = plan(**{f"t{ch}01": "MOTION" if ch <= 10 else "CMR" for ch in range(1, 17)})
    holed_day(hik)
    for _ in range(16):
        assert rp.poll_once(w.db, w.settings, MORNING) == 1
    got = night(w)
    assert [got[c]["expect"] for c in w.cams] == ["events"] * 10 + ["continuous"] * 6
    assert [got[c]["gap_state"] for c in w.cams] == ["ok"] * 10 + ["gap"] * 6 and rp.weaker_check(got[w.cams[0]])
    assert hik.plan_reads == 1, "one answer holds every camera of the recorder"


def test_the_plan_is_read_once_a_night_and_only_when_nothing_else_decides(w, hik):  # noqa: F811
    hik.plan = plan(t101="CMR")
    holed_day(hik, "CMR")
    rp.poll_once(w.db, w.settings, MORNING)
    assert checked(w) == STRICT and hik.plan_reads == 0
    for d in (1, 2):
        day = DAY + dt.timedelta(days=d)
        with w.db.connection() as conn:
            conn.execute("DELETE FROM recording_proof_days")  # no habit
        holed_day(hik, day=day)
        rp.poll_once(w.db, w.settings, MORNING + dt.timedelta(days=d))
        assert checked(w, day) == STRICT and hik.plan_reads == d


@pytest.mark.parametrize(("choice", "mode", "expect"), [("events", "CMR", "events"), ("continuous", "MOTION", "continuous")])
def test_the_choice_in_settings_comes_before_the_recorder_s_plan(w, hik, choice, mode, expect):  # noqa: F811
    with w.db.connection() as conn:
        recorder_health.save_thresholds(conn, {recorder_health.CAMERA_KEY: {w.cam: choice}})
    hik.plan = plan(t101=mode)
    holed_day(hik)
    rp.poll_once(w.db, w.settings, MORNING)
    assert checked(w)[0] == expect and hik.plan_reads == 0


def block(day: str, start: str, end_day: str, end: str, mode: str = "CMR", record: bool = True) -> dict:
    return {"day": day, "start": start, "end_day": end_day, "end": end, "record": record, "mode": mode}


@pytest.mark.parametrize(("blocks", "strict"), [
    ([block("Friday", "00:00:00", "Friday", "00:00:00")], True),  # how the lab's recorder writes a whole day
    ([block("Friday", "00:00:00", "Saturday", "00:00:00")], True),
    ([block("Friday", "00:00:00", "Friday", "24:00:00")], True),
    ([block("Friday", "00:00:00", "Friday", "23:59:59")], True),
    ([block("Thursday", "18:00:00", "Friday", "12:00:00"), block("Friday", "12:00:00", "Saturday", "06:00:00")], True),
    ([block("Friday", "00:00:00", "Friday", "00:00:00"), block("Thursday", "00:00:00", "Friday", "00:00:00", "MOTION")], True),  # Thursday's
    ([block("Friday", "08:00:00", "Friday", "18:00:00")], False),  # some hours only: no proof for the day
    ([block("Friday", "00:00:00", "Friday", "12:00:00"), block("Friday", "12:00:00", "Friday", "24:00:00", "MOTION")], False),
    ([block("Friday", "00:00:00", "Friday", "00:00:00", record=False)], False),
    ([block(d, "00:00:00", d, "00:00:00") for d in WEEK if d != "Friday"], False),
    ([block("Friday", "00:00:00", "Friday", "00:00:00", "MOTION")], False),
    ([block("Friday", "00:00:00", "Friday", "00:00:00", "")], False),
    ([block("Friday", "noon", "Friday", "24:00:00")], False),
    ([], False),
])
def test_only_a_whole_day_of_continuous_recording_in_the_plan_counts(blocks, strict):
    track = nvr.parse_tracks_schedule(_track(101, "MOTION"))[0]
    track.blocks = blocks
    assert rp.plan_continuous(track, DAY.weekday()) is strict


def test_a_plan_that_could_not_be_read_puts_the_camera_off_and_never_fails_the_night(w, hik):  # noqa: F811
    hik.plan, hik.plan_fail = plan(t101="CMR"), ApiError(503, "nvr_busy", "busy", retryable=True)
    holed_day(hik)
    assert rp.poll_once(w.db, w.settings, MORNING) == 0 and night(w) == {}, "later, like any busy answer"
    hik.plan_fail = None
    rp.poll_once(w.db, w.settings, MORNING + dt.timedelta(minutes=10))
    assert checked(w) == STRICT


@pytest.mark.parametrize(("code", "reads"), [("source_timeout", rp.MAX_ATTEMPTS), ("source_forbidden", 1)])
def test_a_recorder_that_never_tells_its_plan_is_checked_without_it(site, hik, code, reads):  # noqa: F811
    w = site  # noqa: F811
    with w.db.connection() as conn:
        conn.execute("UPDATE cameras SET main_track = channel * 100 + 1")
    hik.plan_fail = ApiError(503, code, "no", retryable=True)
    holed_day(hik)
    for i in range(40):
        rp.poll_once(w.db, w.settings, MORNING + dt.timedelta(minutes=10 * i))
    got = night(w)
    assert {(r["expect"], r["gap_state"], r["error"]) for r in got.values()} == {("events", "ok", None)} and len(got) == 16
    assert hik.plan_reads == reads, "and it is not asked for every camera"


def nights_of_holes(w, hik, n: int) -> list[tuple]:  # noqa: F811
    """Six full nights before DAY, then `n` nights that lose ten hours each."""
    for d in range(5, 11):
        put(w, w.cam, dt.date(2026, 12, d), recorded=86400)
    out = []
    for i in range(n):
        day = DAY + dt.timedelta(days=i)
        holed_day(hik, day=day)
        w.clock.now = MORNING + dt.timedelta(days=i)
        rp.poll_once(w.db, w.settings, w.clock.now)
        tick(w)
        out.append((checked(w, day), gap_alerts(w)))
    return out


def test_a_camera_that_loses_hours_every_night_keeps_its_alert(w, hik):  # noqa: F811
    """No plan to read and an unknown type: the habit is gone after a few nights with a hole, the strict check is not."""
    assert nights_of_holes(w, hik, 12) == [(STRICT, 1)] * 12


def test_a_plan_on_motion_releases_a_camera_that_was_judged_strictly(w, hik):  # noqa: F811
    nights_of_holes(w, hik, 6)
    hik.plan = plan(t101="MOTION")
    day = DAY + dt.timedelta(days=6)
    holed_day(hik, day=day)
    rp.poll_once(w.db, w.settings, MORNING + dt.timedelta(days=6))
    assert checked(w, day)[:2] == ("events", "ok")


def test_motion_recordings_release_a_camera_whose_plan_is_not_known(w, hik):  # noqa: F811
    nights_of_holes(w, hik, 6)
    day = DAY + dt.timedelta(days=6)
    holed_day(hik, "MOTION", day)
    rp.poll_once(w.db, w.settings, MORNING + dt.timedelta(days=6))
    assert checked(w, day)[:2] == ("events", "ok")


@pytest.mark.parametrize(("nights", "strict"), [
    ({1: ("continuous", "gap", 50000), 7: ("continuous", "gap", 50000)}, True),
    ({7: ("continuous", "gap", 50000)}, True),  # its alert is a week old: the last night that holds it
    ({8: ("continuous", "gap", 50000), 1: ("continuous", "ok", 80000)}, False),  # a week without a full day and without a gap
    ({d: ("continuous", "ok", 80000) for d in range(1, 8)}, False),
    ({1: ("events", "ok", 50000), 3: ("continuous", "gap", 50000)}, False),  # released since
    ({1: ("continuous", "ok", 86400), 2: ("events", "ok", 50000)}, False),  # one full day of an events camera
    ({1: ("continuous", "ok", 86400), 2: ("continuous", "gap", 50000)}, True),
    ({1: ("continuous", "unknown", None), 2: ("continuous", "gap", 50000)}, True),  # a night without an answer says nothing
    ({}, False),
])
def test_the_strict_check_ends_after_a_week_with_neither_a_full_day_nor_a_gap(w, nights, strict):  # noqa: F811
    with w.db.connection() as conn:
        for back, (expect, state, recorded) in nights.items():
            rp.store_result(conn, rp.DayResult(camera_id=w.cam, day=(DAY - dt.timedelta(days=back)).isoformat(), recorder_id=w.rid, expect=expect, gap_state=state,
                                               retention_state="ok", day_s=86400, recorded_s=recorded))
        assert rp.strict_so_far(conn, w.cam, DAY) is strict


def test_a_provision_recorder_is_not_asked_for_a_plan_and_keeps_the_strict_check_too(settings, prov, hik, clock):  # noqa: F811
    from test_recording_proof_2640 import _prov_app

    prov.record_types.append("somethingnew")
    prov.recordings = {1: [("2026-12-11 00:00:00", 6 * 3600, "somethingnew"), ("2026-12-11 16:00:00", 8 * 3600, "somethingnew")]}
    app, s, client, cam = _prov_app(settings, prov)
    try:
        installed_before(app.state.db)
        clock.now = MORNING
        with app.state.db.connection() as conn:
            for d in range(4, 11):  # a week of holes: no habit any more
                rp.store_result(conn, rp.DayResult(camera_id=cam, day=f"2026-12-{d:02d}", expect="continuous", gap_state="gap", retention_state="ok", day_s=86400,
                                                   recorded_s=50400, gap_s=36000, longest_gap_s=36000))
        assert rp.poll_once(app.state.db, s, MORNING) == 1
        with app.state.db.connection(mode="read") as conn:
            r = rp.day_rows(conn, DAY.isoformat())[cam]
        assert (r["expect"], r["gap_state"]) == ("continuous", "gap") and hik.plan_reads == 0
    finally:
        client.__exit__(None, None, None)


# ================================================================ the delta review, N4: the copy of an alert has no escalation of its own

def test_the_second_camera_s_copy_of_an_alert_does_not_escalate_again(site):  # noqa: F811
    w = site  # noqa: F811
    shared_gap(w, 3)
    first, at = open_rows(w)[rec_key(w, GAP)]["id"], iso_utc(MORNING + dt.timedelta(hours=1))
    with w.db.connection() as conn:
        conn.execute("UPDATE notifications SET escalate_at = ?, escalation_step = 1 WHERE id = ?", (at, first))
    check_again(w, {0: [(2, 5)], 2: [(2, 5)]})
    got = {r["id"]: (r["escalate_at"], r["escalation_step"]) for r in open_rows(w).values()}
    assert len(got) == 2 and got.pop(first) == (at, 1) and list(got.values()) == [(None, 0)]


# ================================================================ the monthly report: preview, PDF, plain text and e-mail say the same

FRONT = Path(__file__).resolve().parents[3] / "frontend" / "src" / "i18n"
PACK = {"he": FRONT / "insights.ts", "en": FRONT / "lang" / "en" / "i18n" / "insights.ts"}


def screen_word(lang: str, key: str) -> str:
    m = re.search(rf"^\s+{key}: '((?:[^'\\]|\\.)*)'", PACK[lang].read_text(encoding="utf-8"), re.M)
    assert m, f"{key} is missing in the {lang} pack"
    return m.group(1).replace("\\'", "'")


def words_of(page: str) -> str:
    """The words of an HTML page: a cell or a paragraph ends a phrase, the spans around numbers do not."""
    body = re.sub(r"<style.*?</style>", "", page, flags=re.S)
    return html.unescape(re.sub(r"<[^>]+>", "", re.sub(r"</(td|th|p|h1|h2|div|li)>|<br[^>]*>", " ", body)))


def outputs(m: dict) -> dict[str, str]:
    """The report's written outputs as plain text (without the direction marks)."""
    mail = insights_delivery.email_message(m)
    got = {"pdf": words_of(br.html_of(m)), "plain": "\n".join(t for t, _ in br.plain_lines(m)), "mail": mail.text,
           "mail html": words_of(mail.html), "whatsapp": insights_delivery.whatsapp_text(m)}
    return {k: re.sub(r"[‎‏⁦-⁩]", "", v) for k, v in got.items()}


@pytest.mark.parametrize("lang", LANGS)
def test_every_output_says_the_same_about_weaker_and_unknown_nights_and_a_filling_recorder(site, lang):  # noqa: F811
    w = site  # noqa: F811
    for d in range(1, 12):
        for i, cid in enumerate(w.cams):
            if i == 2 and d < 4:
                continue  # three nights without a check
            put(w, cid, dt.date(2026, 12, d), **({"recorded": 50400, "expect": "events"} if i == 0 else {"kept": 3.0, "retention": "filling"} if i == 1 else {}))
    m = build(w, "2026-12", lang=lang)
    L, t = br.LABELS[lang], m["data"]["recording"]["totals"]
    assert (t["gaps"], t["clean"], t["events_days"], t["filling"], t["below"], t["unknown_days"]) == (0, False, 11, 1, 1, 3)
    line = br.recording_text(m["data"]["recording"], lang)
    for words in (fmt(L["s_rec_unknown"], n=3), fmt(L["s_rec_events"], n=11), fmt(L["s_rec_filling"], n=1)):
        assert words in line, (words, line)
    for name, text in outputs(m).items():
        assert line in text, f"{name}: the summary line carries all three remarks, beside the 0 gaps"
        assert L["rec_clean"] not in text, name
    full = [fmt(L["rec_events"], n=11), fmt(L["rec_filling"], n=1)]  # TEXTS-FLAKES-2660: counted like the product
    assert br.recording_notes(m["data"]["recording"], lang) == full
    for name in ("pdf", "plain"):
        assert all(n in outputs(m)[name] for n in full), name
        assert outputs(m)[name].count(L["rec_partly"]) == 1, f"{name}: the camera's own row does not say 0 gaps"
    assert [x["text"] for x in m["data"]["summary"] if x["section"] == "recording"] == [line], "the preview prints the model's own summary line"


@pytest.mark.parametrize("lang", LANGS)
def test_the_screen_s_words_are_the_document_s_words(lang):
    L = br.LABELS[lang]
    for screen, doc in (("recEvents", "rec_events"), ("recFilling", "rec_filling"), ("recClean", "rec_clean"), ("recUnknownN", "s_rec_unknown"),
                        ("recWeakerN", "s_rec_events"), ("recPartly", "rec_partly"), ("reason_no_night", "why_no_night")):
        assert screen_word(lang, screen) == L[doc], screen


@pytest.mark.parametrize("lang", LANGS)
def test_a_month_in_which_nothing_was_checked_is_one_sentence_everywhere(w, lang):  # noqa: F811
    put(w, w.cam)  # December has a night, November none
    m = build(w, "2026-11", lang=lang)
    assert {"section": "recording", "reason": "no_night"} in m["omitted"], m["omitted"]
    L = br.LABELS[lang]
    said = f'{L["recording"]}: {L["why_no_night"]}'
    for name, text in outputs(m).items():
        flat = " ".join(text.split())
        assert flat.count(L["why_no_night"]) == 1, f"{name}: {flat}"
        assert said in flat or name in ("pdf", "mail html"), f"{name}: {flat}"  # a table has the name and the sentence in two cells
        assert L["recording"] not in flat.partition(L["nothing_title"])[2], f"{name}: never 'nothing to report'"


def test_a_switched_off_proof_stays_the_other_row_s_quiet_line(w):  # noqa: F811
    """REPORTS-FLAKES-2641 (its open question 1): a site that does not use the check gets no row about it every month."""
    m = br.LABELS["he"]
    with w.db.connection(mode="read") as conn:
        got = br.build(conn, None, ["summary", "recording"], "2026-12", "he", w.clock.now.timestamp(), allowed=lambda s: "no_data" if s == "recording" else None)
    assert br.listed_omitted(got) == [] and m["recording"] in br.nothing_line(got)
