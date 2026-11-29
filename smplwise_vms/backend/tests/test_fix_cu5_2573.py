"""FIX-CU5-2573: the fifth COMMS-UTILITIES review (docs/review/DEEP-REVIEW-2573-COMMS-UTILITIES.md) - each test fails at the base
(pilot/FIX-UTIL3-2571 on release/2570-train) and passes with the fix.

- CU5-01: a typed reading older than the raw-reading retention is not a "reading before the first reading" when the quarter-hour data of
  that time are kept - nothing is added (before: 960 kWh became 1,512); a true opening reading still allocates; an undoable reading keeps
  its raw rows through the prune (before: the undo answered `missing`).
- CU5-02: a reporting gap across the night is not a night of flow (before: a critical "flow through the whole night" alarm).
- CU5-03: a 10-litre pulse meter is judged at its own resolution (before: a real leak never fired).
- CU5-04: a "replace" restore keeps the fuller daily row; restored daily totals count for whole days without quarter-hour data.
- CU5-05: an id whose insert was rolled back is not cached.
- CU5-06: a finished rate-limited WisKey job feeds the slowdown once, not on every read.
- CU5-07: learned defrost windows survive a clock change.
- CU5-08: a late bus with a stale estimate stays on the board; the look-back covers a bus 15+ minutes late.
- CU5-09: "compared with the previous period" compares today with yesterday up to the same hour, a month with the month before.
Synthetic data only; no device, no lab."""
from __future__ import annotations

import contextlib
import datetime as dt
import sqlite3
from types import SimpleNamespace
from zoneinfo import ZoneInfo

import pytest

from smplwise.services import energy_counter as ec
from smplwise.services import energy_store as st
from smplwise.services import temperature_defrost as td
from smplwise.services import water_meters as wm

from test_water_alerts_s2 import app, create, feed, local, rows, run  # noqa: F401 - `app` is a fixture

TZ = ZoneInfo("Asia/Jerusalem")
DAY = 86400
STEP_WH = 250


def _store(tmp_path, name: str = "e.db") -> st.EnergyStore:
    return st.EnergyStore(tmp_path / name)


def _feed(store: st.EnergyStore, ext: str, start: int, n: int, base: int = 1_000_000, step: int = STEP_WH) -> int:
    """A reading at `start` and one every 15 minutes after it, `step` Wh apart (one transaction)."""
    store.apply([st.Sample(ext, start + k * 900, base + k * step, 100.0) for k in range(n + 1)], TZ)
    return base + n * step


def _total(store: st.EnergyStore, ext: str, a: int, b: int) -> int | None:
    return store.consumption(ext, a, b, tz=TZ, interval_floor=None)["wh"]


# ---------------------------------------------------------------- CU5-01

def test_cu5_01_an_old_reading_over_measured_data_adds_nothing(tmp_path):
    """The review's runner confirmation as a test: 40 days of quarter-hour readings (250 Wh a step), raw rows pruned to 7 days, then one
    CORRECT typed reading 30 days back (billed_until at that instant). Before: plan head_gap, 960 kWh became 1,512 kWh."""
    s = _store(tmp_path)
    t0 = int(dt.datetime(2026, 9, 1, tzinfo=TZ).timestamp())
    now = t0 + 40 * DAY
    _feed(s, "m1", t0, 40 * 96)
    s.prune(raw_before=now - 7 * DAY, intervals_before=0, daily_before=dt.date(2000, 1, 1))
    before = _total(s, "m1", t0, now)
    assert before == 960_000
    ts = now - 30 * DAY
    correct = 1_000_000 + (ts - t0) // 900 * STEP_WH  # what the physical meter really showed then
    plan = s.manual_reading("m1", ts=ts, raw_wh=correct, max_kw=100.0, epoch_lo=0, epoch_hi=None, billed_until=ts, tz=TZ)
    assert (plan.effect, plan.reason) == ("record", "already_measured")
    assert _total(s, "m1", t0, now) == before  # never billed twice
    assert s.readings("m1", ts, ts + 1) == []  # nothing written into the series


def test_r6mt_02_an_opening_reading_before_the_first_measurement_bills_only_the_gap(tmp_path):
    """Review 6 R6MT-02: forty days of data, raw pruned to seven, a reading five days BEFORE the first bucket. Before (this row's first
    version): `already_measured`, the five unmeasured days could never be billed. Now: the five days are added once (head gap up to the
    first measured bucket, at the counter value the store implies there), the measured days unchanged; the undo takes back the same span."""
    s = _store(tmp_path)
    t0 = int(dt.datetime(2026, 9, 1, tzinfo=TZ).timestamp())
    now = t0 + 40 * DAY
    _feed(s, "m1", t0, 40 * 96)
    s.prune(raw_before=now - 7 * DAY, intervals_before=0, daily_before=dt.date(2000, 1, 1))
    ts = t0 - 5 * DAY
    typed = 1_000_000 - 12_000  # 12 kWh in the five days before the meter was measured
    plan = s.manual_reading("m1", ts=ts, raw_wh=typed, max_kw=100.0, epoch_lo=0, epoch_hi=None, billed_until=None, tz=TZ)
    assert (plan.effect, plan.reason, plan.next) == ("allocation", "head_gap", (t0, 1_000_000))
    assert _total(s, "m1", t0, now) == 960_000  # the measured days are untouched
    assert _total(s, "m1", ts, t0) == 12_000    # the gap is billed once
    assert s.undo_manual_reading("m1", ts=ts, raw_wh=typed, epoch_lo=0, epoch_hi=None, tz=TZ) is None
    assert _total(s, "m1", ts, now) == 960_000
    # a reading INSIDE the measured (pruned) time still adds nothing
    inside = s.manual_reading("m1", ts=t0 + 2 * DAY, raw_wh=1_000_000 + 2 * 96 * STEP_WH, max_kw=100.0, epoch_lo=0, epoch_hi=None,
                              billed_until=None, tz=TZ)
    assert inside.reason == "already_measured"


def test_cu5_01_a_true_opening_reading_before_the_first_reading_still_allocates(tmp_path):
    s = _store(tmp_path)
    first = int(dt.datetime(2026, 10, 2, 15, 0, tzinfo=TZ).timestamp())
    _feed(s, "m1", first, 96)
    ts = int(dt.datetime(2026, 10, 1, tzinfo=TZ).timestamp())  # the period start, before the meter reported at all
    plan = s.manual_reading("m1", ts=ts, raw_wh=1_000_000 - 4_000, max_kw=100.0, epoch_lo=0, epoch_hi=None, billed_until=None, tz=TZ)
    assert (plan.effect, plan.reason) == ("allocation", "head_gap")
    assert _total(s, "m1", ts, first + 96 * 900) == 96 * STEP_WH + 4_000


def test_cu5_01_an_undoable_reading_keeps_its_raw_rows_through_the_prune(tmp_path):
    s = _store(tmp_path)
    now = int(dt.datetime(2026, 11, 20, tzinfo=TZ).timestamp())
    first = now - 5 * DAY
    _feed(s, "m1", first, 5 * 96)
    ts = now - 8 * DAY  # older than the 7-day raw retention
    plan = s.manual_reading("m1", ts=ts, raw_wh=1_000_000 - 2_000, max_kw=100.0, epoch_lo=0, epoch_hi=None, billed_until=None, tz=TZ)
    assert plan.reason == "head_gap"
    main = sqlite3.connect(":memory:")
    main.execute("CREATE TABLE energy_meter_manual_readings(meter_id TEXT, read_at TEXT, effect TEXT, voided_at TEXT, created_at TEXT)")
    stamp = dt.datetime.fromtimestamp(now - 3600, dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    main.execute("INSERT INTO energy_meter_manual_readings VALUES ('m1', ?, 'allocation', NULL, ?)",
                 (dt.datetime.fromtimestamp(ts, dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), stamp))
    keeps = st.undo_keeps(main, "energy_meter_manual_readings", now)
    assert keeps == [("m1", ts)]
    s.prune(raw_before=now - 7 * DAY, intervals_before=0, daily_before=dt.date(2000, 1, 1), keep_readings=keeps)
    assert s.undo_manual_reading("m1", ts=ts, raw_wh=1_000_000 - 2_000, epoch_lo=0, epoch_hi=None, tz=TZ) is None  # before: "missing"
    assert _total(s, "m1", ts, now) == 5 * 96 * STEP_WH


# ---------------------------------------------------------------- CU5-02 / CU5-03 (the leak rules)

def test_cu5_02_a_reporting_gap_across_the_night_raises_no_night_flow(app):  # noqa: F811
    c, settings = app
    a = create(c, "sensor.water_a")
    store = wm.store_for(settings)
    store.apply([st.Sample(a, local(19, 22), 1_000_000, 20000.0)], TZ)
    store.apply([st.Sample(a, local(20, 9), 1_300_000, 20000.0)], TZ)  # silent all night; 300 L used after 06:00, reported at 09:00
    assert {q for _b, _ml, _cov, q in store.intervals(a, local(20, 1), local(20, 5))} == {ec.Q_SPREAD}
    run(settings, local(20, 9, 2))
    assert rows(settings, a, "night_flow") == []  # before: an ALARM "the flow ran through the whole night window"


def test_cu5_03_a_ten_litre_pulse_meter_with_a_real_leak_fires(app):  # noqa: F811
    c, settings = app
    a = create(c, "sensor.water_a")
    feed(settings, a, local(19, 23), [10_000, 0] * 24)  # 20 L/h: one 10-litre pulse every 30 minutes, 23:00 - 11:00
    run(settings, local(20, 5, 2))
    [ev] = rows(settings, a, "night_flow")  # before: buckets read 40, 0, 40, 0 L/h - the run never passed 1, no row
    assert ev["severity"] == "alarm"


def test_cu5_03_the_span_follows_the_source():
    rules = {"night_min_lph": 6}
    assert wr_span(1000, 60, rules) == 1        # a litre meter reporting every minute: the owner's rule unchanged
    assert wr_span(1500, 900, rules) == 1       # exactly the threshold's quarter-hour volume
    assert wr_span(10_000, 1800, rules) == 7    # 10-litre pulses
    assert wr_span(1000, 3600, rules) == 4      # an hourly source
    assert wr_span(1000, 905, rules) == 1       # a quarter-hour source a few seconds late
    assert wr_span(10**9, 10**6, rules) == 8    # never more than two hours
    assert wr_span(None, None, rules) == 1


def wr_span(step, gap, rules):
    from smplwise.services import water_runtime as wr

    return wr.night_span(step, gap, rules)


# ---------------------------------------------------------------- CU5-04 / CU5-05 (restore and the id cache)

def test_cu5_04_replace_restore_keeps_the_fuller_daily_row(tmp_path):
    s = _store(tmp_path)
    s.import_daily([{"meter": "m1", "date": "2026-10-05", "wh": 9000, "covered_s": 86400, "day_s": 86400}], {"m1"}, False)
    s.import_daily([{"meter": "m1", "date": "2026-10-05", "wh": 1000, "covered_s": 10800, "day_s": 86400},
                    {"meter": "m1", "date": "2026-10-04", "wh": 7000, "covered_s": 86400, "day_s": 86400}], {"m1"}, True)
    d = s.daily("m1", dt.date(2026, 10, 1), dt.date(2026, 10, 10))
    assert d[dt.date(2026, 10, 5)][0] == 9000  # before: the backup day's partial 1000 replaced the complete 9000
    assert d[dt.date(2026, 10, 4)][0] == 7000


def test_cu5_04_restored_daily_totals_count_for_days_without_quarter_hour_data(tmp_path):
    s = _store(tmp_path)
    s.import_daily([{"meter": "m1", "date": f"2026-10-0{k}", "wh": 5000, "covered_s": 86400, "day_s": 86400} for k in (1, 2, 3)], {"m1"}, False)
    d4 = int(dt.datetime(2026, 10, 4, tzinfo=TZ).timestamp())
    _feed(s, "m1", d4, 96)
    a = int(dt.datetime(2026, 10, 1, tzinfo=TZ).timestamp())
    out = s.consumption("m1", a, d4 + DAY, tz=TZ, interval_floor=None)
    assert out["wh"] == 3 * 5000 + 96 * STEP_WH  # before: 24 000 only - billed from the restore on
    assert out["restored_days"] == 3


def test_cu5_05_a_rolled_back_meter_id_is_not_cached(tmp_path):
    s = _store(tmp_path)
    with pytest.raises(RuntimeError):
        with s.db.connection(label="test.rollback") as conn:
            s._mid(conn, "m-new", create=True)
            raise RuntimeError("the transaction fails after the insert")
    s.import_daily([{"meter": "m-new", "date": "2026-10-01", "wh": 5, "covered_s": 10, "day_s": 86400}], {"m-new"}, False)
    with s.db.connection(mode="read") as conn:
        mapped = {r[0] for r in conn.execute("SELECT meter_id FROM meter_map").fetchall()}
        written = {r[0] for r in conn.execute("SELECT meter_id FROM daily").fetchall()}
    assert written and written <= mapped  # before: the daily row went under an id no meter_map row has
    assert [r["meter"] for r in s.export_daily()] == ["m-new"]


# ---------------------------------------------------------------- CU5-06

def test_cu5_06_a_finished_rate_limited_job_slows_the_account_once(monkeypatch):
    from smplwise.routers import access_control_wa_queue as q

    noted: list[str | None] = []
    record = {"outcome": "pending"}
    finished: list[dict] = []
    monkeypatch.setattr(q.wq, "message_outcome_of_job", lambda view: ("refused", "provider"))
    monkeypatch.setattr(q.wq, "pacing_of_job", lambda raw: {"retry_after_s": 30})
    monkeypatch.setattr(q.wq, "note_wiskey_slowdown", lambda db, *, account, retry_after_s: noted.append(account))
    monkeypatch.setattr(q, "_account_of", lambda act, template_id: "acc-1")
    monkeypatch.setattr(q.store, "message_outcome", lambda c, message_id: (record["outcome"],))

    def finish(db, **kw):
        finished.append(kw)
        record["outcome"] = kw["outcome"]

    monkeypatch.setattr(q.M, "finish_attempt", finish)

    class Db:
        @contextlib.contextmanager
        def connection(self, **kw):
            yield None

    act = SimpleNamespace(db=Db(), principal=None, rid="r1", details={})
    row = {"request_id": "msg-1", "template_id": "tpl", "person_id": "p1"}
    for _ in range(3):  # the job's status is read three times after it ended
        q._settle_message(act, row, SimpleNamespace(state="failed"), {})
    assert len(finished) == 1 and finished[0]["reason"] == "rate_limited"
    assert noted == ["acc-1"]  # before: three slowdowns, the account's back-off pushed forward on every read


# ---------------------------------------------------------------- CU5-07

def test_cu5_07_a_learned_defrost_window_follows_a_clock_change():
    """A controller without a summer-time rule defrosts at 00:55 UTC every day: 03:55 local for five days of summer time, 02:55 for the
    two days after it ended (25.10.2026). Before: the five-day cluster won - the window stayed an hour off (03:50)."""
    start = int(dt.datetime(2026, 10, 20, tzinfo=dt.timezone.utc).timestamp())
    end = int(dt.datetime(2026, 10, 27, tzinfo=dt.timezone.utc).timestamp())
    pts = [(float(t), 8.0 if 3600 <= t % DAY < 3600 + 1800 else 3.0) for t in range(start, end, 300)]
    res = td.learn(pts, [], 0.0, 5.0, {"learn_min_repeats": 3, "defrost_max_min": 60}, TZ)
    assert res["state"] == "learned"
    assert [(w["start_min"], w["repeats"]) for w in res["windows"]] == [(2 * 60 + 50, 7)]


def test_cu5_07_a_controller_that_follows_the_clock_keeps_its_local_window():
    tz = ZoneInfo("Asia/Jerusalem")
    pts = []
    day = dt.date(2026, 10, 20)
    for k in range(7):
        d = day + dt.timedelta(days=k)
        a = int(dt.datetime(d.year, d.month, d.day, tzinfo=tz).timestamp())
        b = int(dt.datetime((d + dt.timedelta(days=1)).year, (d + dt.timedelta(days=1)).month, (d + dt.timedelta(days=1)).day, tzinfo=tz).timestamp())
        for t in range(a, b, 300):
            loc = dt.datetime.fromtimestamp(t, tz)
            m = loc.hour * 60 + loc.minute
            pts.append((float(t), 8.0 if 4 * 60 <= m < 4 * 60 + 30 else 3.0))  # 04:00 local, every day
    res = td.learn(pts, [], 0.0, 5.0, {"learn_min_repeats": 3, "defrost_max_min": 60}, tz)
    assert [(w["start_min"], w["repeats"]) for w in res["windows"]] == [(3 * 60 + 50, 7)]


# ---------------------------------------------------------------- CU5-08

def test_cu5_08_a_late_bus_with_a_stale_estimate_stays_on_the_board(client, settings):
    from smplwise.services.transit import catalogue, poller
    from test_bustimes_295 import BASE, _board, _db, _digest, _on
    from transit_fake import FakeStride

    def z(t: dt.datetime) -> str:
        return t.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    poller.HEALTH.__init__()
    poller._PROVIDERS.clear()
    catalogue.refresh(_db(settings), FakeStride(BASE), BASE, dt.date(2026, 10, 26))
    _on(client)
    _board(client)

    class P:  # planned 2 minutes ago, the last position (400 s old: stale) says it comes in 3 minutes
        def arrivals(self, code, a, b):
            return [{"line": "25", "dest": "x", "agency": "", "ride": 1, "at": z(BASE - dt.timedelta(minutes=2)),
                     "est": z(BASE + dt.timedelta(minutes=3)), "est_age_s": 400, "distance_m": None}]

    poller.poll_once(_db(settings), P(), BASE)
    items = _digest(settings, BASE, {"enabled": True})["items"]
    assert [i["quality"] for i in items] == ["stale"]  # before: dropped at its planned time - the board showed nothing for the line


def test_cu5_08_the_look_back_covers_a_bus_late_by_more_than_15_minutes():
    from smplwise.services.transit_realtime.model import Config

    assert Config().lookback_s >= 45 * 60  # before: 900 s - a bus 20 minutes late had no row at all


# ---------------------------------------------------------------- CU5-09

def test_cu5_09_the_previous_period_is_the_natural_one():
    from smplwise.routers.water import previous_range

    def ts(*a):
        return int(dt.datetime(*a, tzinfo=TZ).timestamp())

    # today so far at 09:00: yesterday up to 09:00 (before: 15:00 - 24:00 of yesterday)
    assert previous_range(ts(2026, 11, 29), ts(2026, 11, 29, 9), TZ) == (ts(2026, 11, 28), ts(2026, 11, 28, 9))
    # the previous calendar month: the month before it (before: the 31 days before 1 November)
    assert previous_range(ts(2026, 10, 1), ts(2026, 11, 1), TZ) == (ts(2026, 9, 1), ts(2026, 10, 1))
    # the month so far: the same days of the month before
    assert previous_range(ts(2026, 11, 1), ts(2026, 11, 29, 10), TZ) == (ts(2026, 10, 1), ts(2026, 10, 29, 10))
    # 31 March so far -> the whole of February (clamped)
    assert previous_range(ts(2027, 3, 1), ts(2027, 3, 31, 12), TZ) == (ts(2027, 2, 1), ts(2027, 2, 28, 12))
    # the last 7 days: the 7 days before (unchanged)
    a, b = ts(2026, 11, 23), ts(2026, 11, 29, 9)
    assert previous_range(a, b, TZ) == (a - (b - a), a)
