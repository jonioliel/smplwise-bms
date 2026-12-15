"""RECORDING-PROOF-2640: the nightly recording proof - gaps in yesterday's recording and the days kept against the target - with the recorders
faked (a Hikvision ISAPI search served from a list, the Provision-ISR fake of fake_provision_playback).

Covers the pure judgement (coverage and holes, continuous vs events cameras, partial answers, the retention slack), the local day in
Asia/Jerusalem on both DST days, the check hour, the sweep (one camera per pass, read-only, a busy recorder left alone and retried, then
`unknown`), no data, the per-camera target, Provision record dates and an unanswered Provision search (`unknown`, never "no gaps"), the
alert through the notification pipeline (a gap per day, below the target until fixed, unknown keeps the row), the orange health item,
the settings API and permissions, the month summary, the building report section and the certificate address (now the signed
certificate of RECORDING-CERT-2650)."""
from __future__ import annotations

import datetime as dt
import json
import sys
from dataclasses import replace
from pathlib import Path

import pytest
from conftest import as_user, bind
from notify_src_world import API, World, clock, fake_push  # noqa: F401 - fixtures

from smplwise import __version__
from smplwise.db import set_setting
from smplwise.errors import ApiError
from smplwise.services import nvr, recordings
from smplwise.services import recording_proof as rp
from smplwise.services.recordings import Segment
from smplwise.services.timeutil import local_day_bounds, utc_to_nvr_wall, zone

sys.path.insert(0, str(Path(__file__).resolve().parent / "fixtures"))

TZ_NAME = "Asia/Jerusalem"
TZ = zone(TZ_NAME)
UTC = dt.timezone.utc
TH = rp.defaults()
# 05:30 in Israel (winter, UTC+2) on 12.12.2026: after the check hour (04:00), the night of 11.12 is checked
MORNING = dt.datetime(2026, 12, 12, 3, 30, tzinfo=UTC)
DAY = dt.date(2026, 12, 11)


def u(*a: int) -> dt.datetime:
    return dt.datetime(*a, tzinfo=UTC)


def seg(start: dt.datetime, end: dt.datetime, kind: str = "continuous") -> Segment:
    iso = lambda t: t.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")  # noqa: E731
    return Segment(start_at=iso(start), end_at=iso(end), kind=kind, track_id=101, start_raw="", end_raw="")


def installed_before(db) -> None:
    """The running version has had its first check hour (PROOF-FIX-2641: the first check after an install waits for it; the tests of that are
    in test_recording_proof_fix_2641.py)."""
    with db.connection() as conn:
        set_setting(conn, rp.FIRST_KEY, json.dumps({"version": __version__, "at": None}))


@pytest.fixture(autouse=True)
def _clean():
    rp.reset()
    recordings.invalidate()
    yield
    rp.reset()
    recordings.invalidate()


# ---------------------------------------------------------------- pure judgement

def test_coverage_gaps_joins_overlaps_and_finds_every_hole():
    rec, holes = rp.coverage_gaps([(10, 20), (15, 30), (50, 60), (55, 58), (95, 120)], 0, 100)
    assert rec == 20 + 10 + 5
    assert holes == [(0, 10), (30, 50), (60, 95)]
    assert rp.coverage_gaps([], 0, 100) == (0, [(0, 100)])
    assert rp.coverage_gaps([(0, 100)], 0, 100) == (100, [])


def test_continuous_camera_reports_gaps_longer_than_the_threshold_only():
    lo, hi = local_day_bounds(DAY, TZ)
    segs = [seg(lo, lo + dt.timedelta(hours=10)), seg(lo + dt.timedelta(hours=10, minutes=20), lo + dt.timedelta(hours=13)),  # 20 min: below 30
            seg(lo + dt.timedelta(hours=15, minutes=15), hi)]  # 2 h 15 min: a gap
    res = rp.judge_gaps(rp.DayResult("c1", DAY.isoformat()), segs, "complete", lo, hi, 30, "continuous")
    assert res.gap_state == "gap" and res.gap_s == 8100 and res.longest_gap_s == 8100
    assert res.gaps == [["2026-12-11T11:00:00Z", "2026-12-11T13:15:00Z"]]
    assert res.day_s == 86400 and res.recorded_s == 86400 - 1200 - 8100


def test_partial_answer_is_unknown_never_no_gaps_or_a_gap():
    lo, hi = local_day_bounds(DAY, TZ)
    res = rp.judge_gaps(rp.DayResult("c1", DAY.isoformat()), [seg(lo, lo + dt.timedelta(hours=2))], "partial", lo, hi, 30, "continuous")
    assert res.gap_state == "unknown" and res.gaps == [] and res.gap_s is None
    assert res.recorded_s == 7200, "what was found is still counted"


def test_events_camera_is_judged_only_on_a_day_without_any_recording():
    lo, hi = local_day_bounds(DAY, TZ)
    sparse = [seg(lo + dt.timedelta(hours=h), lo + dt.timedelta(hours=h, minutes=1), "motion") for h in (3, 9, 17)]
    ok = rp.judge_gaps(rp.DayResult("c1", DAY.isoformat()), sparse, "complete", lo, hi, 30, "events")
    assert ok.gap_state == "ok" and ok.gaps == [] and ok.recorded_s == 180
    none = rp.judge_gaps(rp.DayResult("c1", DAY.isoformat()), [], "complete", lo, hi, 30, "events")
    assert none.gap_state == "gap" and none.gap_s == 86400 and none.gaps == [["2026-12-10T22:00:00Z", "2026-12-11T22:00:00Z"]]


@pytest.mark.parametrize(("kept", "state"), [(14.0, "ok"), (13.8, "ok"), (13.7, "below"), (9.5, "below"), (None, "unknown"), (30.0, "ok")])
def test_retention_against_the_target_with_the_file_slack(kept, state):
    assert rp.judge_retention(rp.DayResult("c1", "d"), kept, 14).retention_state == state


@pytest.mark.parametrize(("day", "hours"), [(dt.date(2026, 3, 27), 23), (dt.date(2026, 10, 25), 25), (dt.date(2026, 12, 11), 24)])
def test_the_local_day_follows_the_zone_rules_on_dst_days(day, hours):
    """Israel: spring forward on Friday 27.3.2026 02:00 -> 03:00 (23 h), back on Sunday 25.10.2026 02:00 -> 01:00 (25 h)."""
    lo, hi = local_day_bounds(day, TZ)
    full = rp.judge_gaps(rp.DayResult("c1", day.isoformat()), [seg(lo, hi)], "complete", lo, hi, 30, "continuous")
    assert full.day_s == hours * 3600 and full.gap_state == "ok" and full.recorded_s == hours * 3600
    # a recording that assumed a 24-hour day leaves the autumn day's last hour unrecorded: a gap (and nothing on the spring day)
    naive = rp.judge_gaps(rp.DayResult("c1", day.isoformat()), [seg(lo, lo + dt.timedelta(hours=24))], "complete", lo, hi, 30, "continuous")
    assert naive.gap_state == ("gap" if hours == 25 else "ok")


def test_check_day_waits_for_the_local_check_hour():
    assert rp.check_day(u(2026, 12, 12, 1, 59), TZ_NAME, 4) is None  # 03:59 local
    assert rp.check_day(u(2026, 12, 12, 2, 0), TZ_NAME, 4) == DAY  # 04:00 local
    assert rp.check_day(u(2026, 12, 11, 22, 30), TZ_NAME, 0) == DAY, "00:30 local on 12.12 is already the next day"
    assert rp.check_day(u(2026, 12, 11, 21, 30), TZ_NAME, 0) == dt.date(2026, 12, 10)
    assert rp.check_day(u(2026, 12, 12, 1, 0), TZ_NAME, 4, forced=True) == DAY


# ---------------------------------------------------------------- a Hikvision recorder (ISAPI search served from a list)

class FakeIsapi:
    """`nvr.search_recordings` for track 101: matches overlapping the wall-clock window, oldest first, paged; `fail` raises instead."""

    def __init__(self) -> None:
        self.items: list[tuple[str, str, str]] = []  # (start wall, end wall, record type)
        self.calls: list[tuple[str, str, int, int]] = []
        self.fail: ApiError | None = None
        self.plan: list[nvr.TrackSchedule] = []  # PROOF-FIX-2641: the recorder's recording plan (`nvr.record_schedules`); [] = no track known
        self.plan_fail: ApiError | None = None
        self.plan_reads = 0

    def schedules(self, settings) -> list[nvr.TrackSchedule]:
        self.plan_reads += 1
        if self.plan_fail is not None:
            raise self.plan_fail
        return self.plan

    def add(self, start: dt.datetime, end: dt.datetime, kind: str = "CMR") -> None:
        self.items.append((utc_to_nvr_wall(start, TZ), utc_to_nvr_wall(end, TZ), kind))

    def __call__(self, settings, track_id, start_wall, end_wall, position=0, page_size=40, search_id=None):
        self.calls.append((start_wall, end_wall, position, page_size))
        if self.fail is not None:
            raise self.fail
        hit = sorted((s, e, k) for s, e, k in self.items if e > start_wall and s < end_wall)
        page = hit[position:position + page_size]
        more = position + page_size < len(hit)
        return nvr.SearchPage([nvr.SearchMatch(int(track_id), s, e, "rtsp://x", k) for s, e, k in page], len(hit), "MORE" if more else ("OK" if page else "NO MATCHES"))


@pytest.fixture()
def hik(monkeypatch):
    f = FakeIsapi()
    monkeypatch.setattr(nvr, "search_recordings", f)
    monkeypatch.setattr(nvr, "record_schedules", f.schedules)
    return f


@pytest.fixture()
def w(settings, clock, hik):  # noqa: F811 - clock is a fixture
    s = replace(settings, nvr_host="nvr.local", nvr_user="u", nvr_password="p", go2rtc_url="http://go2rtc:1984")
    world = World(s, clock)
    with world.db.connection() as conn:
        conn.execute("UPDATE cameras SET main_track = 101 WHERE id = ?", (world.cam,))
    installed_before(world.db)
    clock.now = MORNING
    return world


def lo_hi(day: dt.date = DAY) -> tuple[dt.datetime, dt.datetime]:
    return local_day_bounds(day, TZ)


def full_day(hik: FakeIsapi, day: dt.date = DAY, kept_days: float = 20.0, gap: tuple[float, float] | None = None) -> None:
    """Hourly CMR files from `kept_days` back until the end of `day`, with an optional gap (hours after the day's start)."""
    lo, hi = lo_hi(day)
    t = hi - dt.timedelta(days=kept_days)
    while t < hi:
        e = min(t + dt.timedelta(hours=1), hi)
        if gap is None or not (lo + dt.timedelta(hours=gap[0]) <= t < lo + dt.timedelta(hours=gap[1])):
            hik.add(t, e)
        t = e


def rows(world: World) -> dict[str, dict]:
    with world.db.connection(mode="read") as conn:
        return rp.day_rows(conn, DAY.isoformat())


def test_sweep_checks_one_camera_per_pass_from_the_check_hour_and_only_reads(w, hik):
    second = w.c.post(f"{API}/cameras", json={"channel": 2, "alias": "חניון"}).json()["id"]
    with w.db.connection() as conn:
        conn.execute("UPDATE cameras SET main_track = 101 WHERE id = ?", (second,))
    full_day(hik)
    assert rp.poll_once(w.db, w.settings, u(2026, 12, 12, 1, 0)) == 0, "03:00 local: before the check hour nothing is asked"
    assert hik.calls == []
    assert rp.poll_once(w.db, w.settings, MORNING) == 1
    assert len(rows(w)) == 1, "one camera per pass"
    assert rp.poll_once(w.db, w.settings, MORNING + dt.timedelta(seconds=15)) == 1
    assert rp.poll_once(w.db, w.settings, MORNING + dt.timedelta(seconds=30)) == 0, "the night is done"
    got = rows(w)
    assert set(got) == {w.cam, second}
    r = got[w.cam]
    assert (r["gap_state"], r["retention_state"], r["expect"], r["coverage"]) == ("ok", "ok", "continuous", "complete")
    assert r["recorded_s"] == 86400 and r["days_source"] == "oldest_recording" and r["days_kept"] == pytest.approx(20.2, abs=0.1)
    # the day's search was sent in the recorder's wall clock: 11.12 00:00 - 12.12 00:00 Israel time
    assert ("2026-12-11T00:00:00Z", "2026-12-12T00:00:00Z", 0, 40) in hik.calls
    assert all(c[3] in (40, 1) for c in hik.calls), "record search pages and one oldest-recording page only"


def test_gap_and_below_target_raise_the_alert_the_health_warning_and_the_view(w, hik):
    full_day(hik, kept_days=9.0, gap=(11.0, 14.0))
    assert rp.poll_once(w.db, w.settings, MORNING) == 1
    r = rows(w)[w.cam]
    assert r["gap_state"] == "gap" and r["longest_gap_s"] == 3 * 3600 and r["retention_state"] == "below"
    w.tick()
    open_rows = {x["dedupe_key"]: x for x in w.rows("recording.proof", "open")}
    with w.db.connection(mode="read") as conn:
        rid = str(conn.execute("SELECT recorder_id FROM cameras WHERE id = ?", (w.cam,)).fetchone()[0])
    below = f"recording.proof:rec:{rid}:retention"  # PROOF-FIX-2641: the days kept are one row of the recorder, a camera's gap its own
    assert set(open_rows) == {f"recording.proof:{w.cam}:gap:2026-12-11", below}
    gap_row = open_rows[f"recording.proof:{w.cam}:gap:2026-12-11"]
    assert "לובי" in gap_row["body"] and "3 שע׳" in gap_row["body"] and gap_row["subject_kind"] == "camera"
    assert "לובי" in open_rows[below]["body"] and ("9.2" in open_rows[below]["body"] or "9.1" in open_rows[below]["body"])
    # health: an orange item in the summary, never an error; a warning check in the report
    s = w.c.get(f"{API}/health/summary").json()
    item = next(i for i in s["items"] if i["id"] == "recording_proof")
    assert item["status"] == "warn" and item["level"] == "warning"
    rep = w.c.get(f"{API}/health/report").json()
    check = next(c for c in rep["checks"] if c["id"] == "recording_proof")
    assert check["status"] == "warn" and check["meta"]["gap"] == 1 and check["meta"]["below"] == 1
    # the view: names, states and numbers
    v = w.c.get(f"{API}/recording-proof").json()
    cam = next(c for c in v["cameras"] if c["id"] == w.cam)
    assert cam["state"] == "warn" and cam["gaps"] == [["2026-12-11T09:00:00Z", "2026-12-11T12:00:00Z"]] and cam["target_days"] == 14
    assert v["counts"]["warn"] == 1 and v["counts"]["gap"] == 1 and v["counts"]["below"] == 1 and v["day"] == "2026-12-11"
    assert v["can_manage"] is True and v["can_certificate"] is True and "rtsp" not in str(v)


def test_the_next_mornings_result_resolves_the_old_gap_and_keeps_a_new_one_apart(w, hik, clock):  # noqa: F811
    full_day(hik, gap=(2.0, 4.0))
    rp.poll_once(w.db, w.settings, MORNING)
    w.tick()
    assert [x["dedupe_key"] for x in w.rows("recording.proof", "open")] == [f"recording.proof:{w.cam}:gap:2026-12-11"]
    # the next night is clean: yesterday's gap resolves
    hik.items.clear()
    full_day(hik, day=dt.date(2026, 12, 12))
    clock.now = MORNING + dt.timedelta(days=1)
    recordings.invalidate()
    assert rp.poll_once(w.db, w.settings, clock.now) == 1
    w.tick()
    assert w.rows("recording.proof", "open") == []
    # an unknown night keeps an open gap of an earlier night as it is (not judged)
    hik.items.clear()
    full_day(hik, day=dt.date(2026, 12, 13), gap=(5.0, 7.0))
    clock.now = MORNING + dt.timedelta(days=2)
    rp.poll_once(w.db, w.settings, clock.now)
    w.tick()
    assert [x["dedupe_key"] for x in w.rows("recording.proof", "open")] == [f"recording.proof:{w.cam}:gap:2026-12-13"]
    hik.fail = ApiError(409, "nvr_not_supported", "x")
    clock.now = MORNING + dt.timedelta(days=3)
    rp.poll_once(w.db, w.settings, clock.now)
    w.tick()
    assert [x["dedupe_key"] for x in w.rows("recording.proof", "open")] == [f"recording.proof:{w.cam}:gap:2026-12-13"], "unknown: not resolved"


def test_busy_recorder_is_left_alone_retried_and_then_unknown(w, hik):
    hik.fail = ApiError(409, "nvr_busy", "busy", retryable=True)
    assert rp.poll_once(w.db, w.settings, MORNING) == 0 and rows(w) == {}
    n = len(hik.calls)
    assert rp.poll_once(w.db, w.settings, MORNING + dt.timedelta(seconds=15)) == 0
    assert len(hik.calls) == n, "the busy recorder is not asked again during its hold"
    t = MORNING + dt.timedelta(seconds=rp.RECORDER_HOLD_S + 1)
    assert rp.poll_once(w.db, w.settings, t) == 0  # attempt 2, still busy
    t += dt.timedelta(seconds=2 * rp.RECORDER_HOLD_S + 1)
    assert rp.poll_once(w.db, w.settings, t) == 1  # attempt 3: the result says unknown, with the reason
    r = rows(w)[w.cam]
    assert (r["gap_state"], r["retention_state"], r["error"], r["attempts"]) == ("unknown", "unknown", "nvr_busy", 3)
    assert rp.poll_once(w.db, w.settings, t + dt.timedelta(hours=1)) == 0, "not hammered after the last attempt"
    w.tick()
    assert w.rows("recording.proof", "open") == [], "unknown never raises an alert"


def test_busy_then_answered_on_the_second_attempt(w, hik):
    full_day(hik)
    hik.fail = ApiError(409, "nvr_busy", "busy", retryable=True)
    rp.poll_once(w.db, w.settings, MORNING)
    hik.fail = None
    assert rp.poll_once(w.db, w.settings, MORNING + dt.timedelta(seconds=rp.RECORDER_HOLD_S + 1)) == 1
    r = rows(w)[w.cam]
    assert r["gap_state"] == "ok" and r["attempts"] == 2 and r["error"] is None


def test_no_recording_at_all_is_a_whole_day_gap_and_a_continuous_choice_says_so_too(w, hik, clock):  # noqa: F811
    rp.poll_once(w.db, w.settings, MORNING)
    r = rows(w)[w.cam]
    assert (r["expect"], r["gap_state"], r["recorded_s"], r["retention_state"], r["days_kept"]) == ("events", "gap", 0, "below", 0.0)
    w.tick()
    bodies = {x["dedupe_key"]: x["body"] for x in w.rows("recording.proof", "open")}
    assert "לא הוקלט דבר ב־11.12" in bodies[f"recording.proof:{w.cam}:gap:2026-12-11"]
    assert "נשמרים 0 ימים מתוך 14" in next(b for k, b in bodies.items() if k.startswith("recording.proof:rec:") and k.endswith(":retention"))
    # the recorder-health choice "continuous" for this camera is honoured
    from smplwise.services import recorder_health

    with w.db.connection() as conn:
        recorder_health.save_thresholds(conn, {recorder_health.CAMERA_KEY: {w.cam: "continuous"}})
    clock.now = MORNING + dt.timedelta(minutes=1)
    assert w.c.post(f"{API}/recording-proof/check").json()["checked"] is True
    assert rp.poll_once(w.db, w.settings, MORNING + dt.timedelta(minutes=2)) == 1
    assert rows(w)[w.cam]["expect"] == "continuous"


def test_motion_only_camera_is_not_judged_on_holes(w, hik):
    lo, _ = lo_hi()
    for h in (1, 8, 15, 22):
        hik.add(lo + dt.timedelta(hours=h), lo + dt.timedelta(hours=h, minutes=2), "MOTION")
    hik.add(lo - dt.timedelta(days=20), lo - dt.timedelta(days=20) + dt.timedelta(minutes=1), "MOTION")
    rp.poll_once(w.db, w.settings, MORNING)
    r = rows(w)[w.cam]
    assert (r["expect"], r["gap_state"], r["retention_state"]) == ("events", "ok", "ok")


def test_per_camera_target_and_exclusion(w, hik):
    full_day(hik, kept_days=20.0)
    assert w.c.put(f"{API}/recording-proof/settings", json={"targets": {w.cam: 30}}).status_code == 200
    rp.poll_once(w.db, w.settings, MORNING)
    r = rows(w)[w.cam]
    assert r["target_days"] == 30 and r["retention_state"] == "below"
    w.c.put(f"{API}/recording-proof/settings", json={"excluded": [w.cam]})
    w.tick()
    assert w.rows("recording.proof", "open") == [], "an excluded camera's rows resolve"
    v = w.c.get(f"{API}/recording-proof").json()
    assert next(c for c in v["cameras"] if c["id"] == w.cam)["state"] == "excluded"


def test_switched_off_asks_nothing_and_resolves_everything(w, hik):
    full_day(hik, gap=(1.0, 3.0))
    rp.poll_once(w.db, w.settings, MORNING)
    w.tick()
    assert len(w.rows("recording.proof", "open")) == 1
    assert w.c.put(f"{API}/recording-proof/settings", json={"enabled": False}).status_code == 200
    n = len(hik.calls)
    assert rp.poll_once(w.db, w.settings, MORNING + dt.timedelta(minutes=5)) == 0 and len(hik.calls) == n
    w.tick()
    assert w.rows("recording.proof", "open") == []
    assert w.c.post(f"{API}/recording-proof/check").status_code == 409
    assert not any(i["id"] == "recording_proof" for i in w.c.get(f"{API}/health/summary").json()["items"])
    assert {c["state"] for c in w.c.get(f"{API}/recording-proof").json()["cameras"]} == {"off"}


def test_check_now_redoes_yesterday_before_the_check_hour_once_per_ten_minutes(w, hik, clock):  # noqa: F811
    full_day(hik)
    rp.poll_once(w.db, w.settings, MORNING)
    first = rows(w)[w.cam]["checked_at"]
    clock.now = MORNING + dt.timedelta(minutes=20)
    r = w.c.post(f"{API}/recording-proof/check")
    assert r.status_code == 200 and r.json()["checked"] is True
    assert w.c.post(f"{API}/recording-proof/check").json()["checked"] is False, "at most every ten minutes"
    assert rp.poll_once(w.db, w.settings, clock.now + dt.timedelta(seconds=1)) == 1
    assert rows(w)[w.cam]["checked_at"] > first


def test_recorder_not_connected_is_unknown_without_a_device_call(settings, clock, hik):  # noqa: F811
    world = World(settings, clock)  # the placeholder host without credentials: not a recorder the server may contact
    installed_before(world.db)
    clock.now = MORNING
    assert rp.poll_once(world.db, world.settings, MORNING) == 1
    with world.db.connection(mode="read") as conn:
        r = rp.day_rows(conn, DAY.isoformat())[world.cam]
    assert (r["gap_state"], r["retention_state"], r["error"]) == ("unknown", "unknown", "recorder_unavailable")
    assert hik.calls == []


# ---------------------------------------------------------------- Provision-ISR (fake_provision_playback)

@pytest.fixture()
def prov(monkeypatch):
    from fake_provision_playback import FakeProvisionPlayback

    from smplwise.services.recorders import provision_isr as pisr
    from smplwise.services.recorders import provision_playback as pp

    pisr.clear_auth_cache()
    pp.clear_caches()
    f = FakeProvisionPlayback()
    f.shape = "live"
    f.names = {1: "Gate"}
    f.tz_rule, f.daylight, f.now_wall = "IST-2IDT,M3.5.5/2,M10.5.0/2", True, "2026-12-12 05:30:00"
    f.install(monkeypatch)
    return f


def _prov_app(settings, prov):
    import time

    from fake_provision import settings_for
    from fastapi.testclient import TestClient

    from smplwise.main import create_app

    s = settings_for(settings, auth="basic")
    app = create_app(s)
    client = TestClient(app)
    client.__enter__()
    deadline = time.monotonic() + 20
    while time.monotonic() < deadline:
        with app.state.db.connection(mode="read") as conn:
            row = conn.execute("SELECT id FROM cameras WHERE recorder_id = 'nvr-1' AND channel = 1").fetchone()
        if row is not None:
            installed_before(app.state.db)
            return app, s, client, str(row["id"])
        time.sleep(0.05)
    raise AssertionError("discovery did not create the camera")


def test_provision_gap_and_days_from_record_dates(settings, prov, clock):  # noqa: F811
    # wall clock (Israel winter): continuous 00:00-09:00 and 12:30-24:00 on 11.12 (a 3.5 h gap); recordings since 01.12
    prov.recordings = {1: [("2026-12-01 10:00:00", 3600, "schedule"), ("2026-12-11 00:00:00", 9 * 3600, "schedule"),
                           ("2026-12-11 12:30:00", 11 * 3600 + 1800, "schedule")]}
    app, s, client, cam = _prov_app(settings, prov)
    try:
        clock.now = MORNING
        assert rp.poll_once(app.state.db, s, MORNING) == 1
        with app.state.db.connection(mode="read") as conn:
            r = rp.day_rows(conn, DAY.isoformat())[cam]
        assert (r["expect"], r["gap_state"], r["coverage"]) == ("continuous", "gap", "complete")
        assert r["longest_gap_s"] == int(3.5 * 3600) and r["gaps"] == [["2026-12-11T07:00:00Z", "2026-12-11T10:30:00Z"]]
        assert (r["days_source"], r["days_kept"], r["retention_state"]) == ("record_dates", 11.0, "below")
        assert prov.writes == [], "reads only"
    finally:
        client.__exit__(None, None, None)


def test_provision_that_cannot_answer_the_search_is_unknown_never_no_gaps(settings, prov, clock):  # noqa: F811
    prov.recordings = {1: [("2026-12-11 00:00:00", 86400, "schedule")]}
    app, s, client, cam = _prov_app(settings, prov)
    try:
        prov.down = True  # the unit stops answering: every attempt of the night fails
        clock.now = MORNING
        t = MORNING
        for _ in range(rp.MAX_ATTEMPTS):
            rp.poll_once(app.state.db, s, t)
            t += dt.timedelta(seconds=rp.RECORDER_HOLD_S * rp.MAX_ATTEMPTS + 1)
        with app.state.db.connection(mode="read") as conn:
            r = rp.day_rows(conn, DAY.isoformat())[cam]
        assert (r["gap_state"], r["retention_state"]) == ("unknown", "unknown") and r["error"]
        v = client.get(f"{API}/recording-proof").json()
        assert next(c for c in v["cameras"] if c["id"] == cam)["state"] == "unknown"
    finally:
        client.__exit__(None, None, None)


# ---------------------------------------------------------------- settings, permissions, month, certificate

def test_settings_api_defaults_ranges_validation_audit_and_permissions(w):
    g = w.c.get(f"{API}/recording-proof/settings")
    assert g.status_code == 200, g.text
    body = g.json()
    assert body["values"] == {"required_days": 14, "gap_min": 30, "check_hour": 4, "enabled": True, "cert_auto": True, "excluded": [], "targets": {},
                              "cert_site_name": ""}  # cert_*: RECORDING-CERT-2650
    assert body["ranges"]["required_days"] == {"default": 14, "min": 1, "max": 365} and body["source"] == "recording.proof"
    assert {c["id"] for c in body["cameras"]} == {w.cam}
    p = w.c.put(f"{API}/recording-proof/settings", json={"required_days": 30, "gap_min": 15, "check_hour": 6})
    assert p.status_code == 200 and p.json()["values"]["required_days"] == 30
    for bad in ({"gap_min": 0}, {"check_hour": 24}, {"required_days": True}, {"targets": {w.cam: 0}}, {"excluded": ["bad id!"]}, {"other": 1}):
        r = w.c.put(f"{API}/recording-proof/settings", json=bad)
        assert r.status_code == 422, (bad, r.text)
    assert w.c.get(f"{API}/recording-proof/settings", headers=as_user("ops2")).status_code == 403
    assert w.c.put(f"{API}/recording-proof/settings", json={"enabled": False}, headers=as_user("ops2")).status_code == 403
    assert w.c.post(f"{API}/recording-proof/check", headers=as_user("ops2")).status_code == 403
    assert w.c.get(f"{API}/recording-proof", headers=as_user("ops2")).status_code == 403, "neither system.configure nor reports.building"
    with w.db.connection(mode="read") as conn:
        assert conn.execute("SELECT COUNT(*) FROM audit_log WHERE action = 'recording_proof.settings'").fetchone()[0] == 1


def _reports_reader(w: World) -> None:
    """boss: a site administrator at installation scope - holds reports.building, not system.configure."""
    bind(w.c, w.settings, "boss", "site_admin", "installation", "*")


def test_month_summary_counts_nights_gaps_and_days_kept(w, hik, clock):  # noqa: F811
    for d, gap in ((dt.date(2026, 12, 9), None), (dt.date(2026, 12, 10), (1.0, 2.5)), (dt.date(2026, 12, 11), None)):
        hik.items.clear()
        full_day(hik, day=d, kept_days=15.0, gap=gap)
        recordings.invalidate()
        now = dt.datetime.combine(d + dt.timedelta(days=1), dt.time(5, 0), tzinfo=TZ).astimezone(UTC)
        assert rp.poll_once(w.db, w.settings, now) == 1
    clock.now = MORNING
    with w.db.connection(mode="read") as conn:
        m = rp.month_summary(conn, "2026-12", MORNING)
    assert (m["first_day"], m["last_day"], m["totals"]["days"]) == ("2026-12-01", "2026-12-11", 11)
    cam = m["cameras"][0]
    assert (cam["days_checked"], cam["days_ok"], cam["days_gap"], cam["gaps"], cam["gap_s"]) == (3, 2, 1, 1, 7200)  # the 01:00 and 02:00 files
    assert cam["recorded_s"] == 3 * 86400 - 7200 and cam["target_days"] == 14 and cam["below_days"] == 0
    assert m["totals"]["clean"] is False and m["totals"]["unknown_days"] == 8, "nights not checked are never counted as fine"
    r = w.c.get(f"{API}/recording-proof/month", params={"month": "2026-12"})
    assert r.status_code == 200 and r.json()["totals"]["gaps"] == 1
    assert w.c.get(f"{API}/recording-proof/month", params={"month": "2026-13"}).status_code == 422


def test_certificate_pdf_needs_the_reports_right_and_serves_the_signed_certificate(w, hik, clock, monkeypatch):  # noqa: F811
    """RECORDING-CERT-2650: the certificate address of stage 1 serves the month's newest SIGNED certificate (routers/recording_certificate.py);
    an unissued month is a 404, never an unsigned stand-in."""
    from smplwise.services import recording_certificate as rc
    from smplwise.services import recording_certificate_pdf

    full_day(hik)
    rp.poll_once(w.db, w.settings, MORNING)
    seen = {}

    def fake_render(model):
        seen["model"] = model
        return b"%PDF-1.7 fake " + model["lang"].encode()

    recording_certificate_pdf.set_renderer(fake_render)
    try:
        assert w.c.get(f"{API}/recording-proof/certificate.pdf", params={"month": "2026-12"}).json()["code"] == "certificate_not_issued"
        rc.reset()
        issued = w.c.post(f"{API}/recording-proof/certificates", json={"month": "2026-12"})
        assert issued.status_code == 201, issued.text
        r = w.c.get(f"{API}/recording-proof/certificate.pdf", params={"month": "2026-12"})
        assert r.status_code == 200 and r.content.startswith(b"%PDF") and r.headers["content-type"] == "application/pdf"
        assert 'filename="recording-certificate-2026-12-' in r.headers["content-disposition"]
        assert seen["model"]["complete"] is False and seen["model"]["last_day"] == "2026-12-11", "a month still running: an interim certificate"
        assert [c["name"] for c in seen["model"]["cameras"]] == ["לובי"]
        assert w.c.get(f"{API}/recording-proof/certificate.pdf", params={"month": "2026-12", "lang": "en"}).content.endswith(b"en")
        assert w.c.get(f"{API}/recording-proof/certificate.pdf", headers=as_user("ops2")).status_code == 403
        _reports_reader(w)
        assert w.c.get(f"{API}/recording-proof/certificate.pdf", params={"month": "2026-12"}, headers=as_user("boss")).status_code == 200
        v = w.c.get(f"{API}/recording-proof", headers=as_user("boss"))
        assert v.status_code == 200 and v.json()["can_manage"] is False and v.json()["can_certificate"] is True
    finally:
        recording_certificate_pdf.set_renderer(None)
    with w.db.connection(mode="read") as conn:
        assert conn.execute("SELECT COUNT(*) FROM audit_log WHERE action = 'recording_certificate.download'").fetchone()[0] == 3


def test_building_report_has_the_recording_section(w, hik, monkeypatch):
    from insight215_fixtures import switch

    from smplwise.routers import insights as ir
    from smplwise.services import building_report as rep
    from smplwise.services import insights_common as ic

    monkeypatch.setattr(ir, "now_ts", lambda: MORNING.timestamp())
    switch(w.db, ic.SW_REPORT)
    full_day(hik, gap=(3.0, 5.0))
    rp.poll_once(w.db, w.settings, MORNING)
    model = w.c.get(f"{API}/reports/building/preview", params={"month": "2026-12", "sections": "summary,recording"}).json()
    assert model["sections"] == ["summary", "recording"], model
    assert model["data"]["recording"]["totals"]["gaps"] == 1
    assert any(x["section"] == "recording" and "חור אחד" in x["text"] for x in model["data"]["summary"])
    html = rep.html_of(model)
    assert 'data-section="recording"' in html and "הוכחת הקלטה" in html and "לובי" in html
    assert any("לובי" in t for t, _ in rep.plain_lines(model))
    # REPORTS-FLAKES-2641 (owner rule 13.12: an empty section is left out completely): the check switched off has nothing to report - no row
    # and no box in the report, the section is named once in the closing line like every other empty one, and it is never an empty "all fine"
    w.c.put(f"{API}/recording-proof/settings", json={"enabled": False})
    model = w.c.get(f"{API}/reports/building/preview", params={"month": "2026-12", "sections": "summary,recording"}).json()
    assert {"section": "recording", "reason": "no_data"} in model["omitted"] and "recording" not in model["sections"]
    assert rep.listed_omitted(model) == [] and "הוכחת הקלטה" in rep.nothing_line(model)
    assert 'data-section="recording"' not in rep.html_of(model)


def test_a_month_without_one_checked_night_leaves_the_recording_section_out(w, hik, monkeypatch):
    """REPORTS-FLAKES-2641: cameras, the check on, but no night of the month was checked (the month before the check existed, an installation
    that was off): a table of zeros and 0/30 is not a proof - the section is left out. PROOF-FIX-2641: with its own reason (`no_night`), since
    nothing was measured: every output says so in one sentence, and none says "nothing to report"."""
    from insight215_fixtures import switch

    from smplwise.routers import insights as ir
    from smplwise.services import insights_common as ic

    monkeypatch.setattr(ir, "now_ts", lambda: MORNING.timestamp())
    switch(w.db, ic.SW_REPORT)
    full_day(hik, gap=(3.0, 5.0))
    rp.poll_once(w.db, w.settings, MORNING)
    ask = {"month": "2026-11", "sections": "summary,recording"}
    model = w.c.get(f"{API}/reports/building/preview", params=ask).json()
    assert {"section": "recording", "reason": "no_night"} in model["omitted"] and "recording" not in model["sections"], model["sections"]
    december = w.c.get(f"{API}/reports/building/preview", params={**ask, "month": "2026-12"}).json()
    assert december["sections"] == ["summary", "recording"], "one checked night is enough"
    # a night the recorder did not answer was asked for: it is a finding (an unknown night), never a reason to leave the section out
    with w.db.connection() as conn:
        assert conn.execute("UPDATE recording_proof_days SET gap_state = 'unknown', retention_state = 'unknown', recorded_s = NULL, gap_s = NULL").rowcount == 1
    december = w.c.get(f"{API}/reports/building/preview", params={**ask, "month": "2026-12"}).json()
    assert december["sections"] == ["summary", "recording"] and december["data"]["recording"]["cameras"][0]["days_unknown"] == 1


def test_the_poller_keeps_its_name_switch_and_first_wait_and_reads_the_module_pass(monkeypatch):
    from smplwise.services.poller import PeriodicWorker

    p = rp.POLLER
    assert isinstance(p, PeriodicWorker) and (p.name, p.env_flag, p.first_delay) == ("recording-proof", "SW_RECORDING_PROOF", 45.0)
    p.start(None, None)  # conftest keeps the switch off
    assert p.thread is None
    seen = []
    monkeypatch.setattr(rp, "poll_once", lambda db, settings: seen.append((db, settings)))
    p._tick("db", "s")
    assert seen == [("db", "s")] and p._interval("db", "s") == rp.TICK_S == 15.0
