"""CR-023: the read-only interface the billing branch codes against - `EnergyReadingsProvider` and its implementation.

Binding contract: docs/architecture/ELECTRICITY_INTERFACES.md section 2. Energy is integer Wh; `None` means "no data",
never zero. Allocation by time at period boundaries (owner round 2, answer 5 = b); a meter that does not report is
allowed at issue with its last report date (answer 6 = a); history windows for the bill chart come from the daily
totals kept as long as bills (round 3).

    from smplwise.services.energy_provider import provider_for
    p = provider_for(conn, settings)   # conn: a main-DB connection of the caller (read or write mode)
"""
from __future__ import annotations

import calendar
import datetime as dt
import sqlite3
import time
from dataclasses import dataclass
from decimal import Decimal
from typing import Any, Callable, Iterable, Literal, Protocol, Sequence
from zoneinfo import ZoneInfo

from . import energy_calibration as cal
from . import energy_counter as ec
from . import energy_meters as meters
from . import energy_settings as es
from . import energy_store as st
from . import meter_measurements as measurements
from .timeutil import parse_utc, site_zone_name, zone

Coverage = Literal["full", "partial", "none"]
MeterState = Literal["reporting", "not_reporting", "paused", "retired"]
UTC = dt.timezone.utc
EXACT_S = 900


@dataclass(frozen=True)
class MeterInfo:
    id: str
    display_name: str
    source_kind: str
    source_ref: str
    unit: str
    unit_factor: int
    area_id: str | None
    area_name: str | None
    status: str
    status_reason: str | None
    max_kw: float
    revision: int
    created_at: str
    retired_at: str | None


@dataclass(frozen=True)
class MeterStatus:
    meter_id: str
    state: MeterState
    last_report_at: dt.datetime | None
    last_value_wh: int | None
    stale_after_minutes: int
    held: tuple[dt.datetime, int | None] | None = None  # METER-LEVEL-MEMORY-2800: a reading that waits for the next one: when it came, and what it showed


@dataclass(frozen=True)
class MeterEvent:
    at: dt.datetime
    kind: str          # reset | maybe_reset | level_down | overcounted | rebase | spike_dropped | jump_accepted | noise_ignored | replaced | unit_changed
    detail_wh: int | None  # reset: what it counted since; jump_accepted: what it added; rebase: what it showed above and was not counted; level_down: by how much; maybe_reset: what is missing if it was one; overcounted: what false numbers added
    beyond_wh: int | None = None  # of `steps` only, as in energy_billing_provider.MeterEvent
    over_limit: int | None = None
    parts: tuple[tuple[dt.datetime, dt.datetime, int], ...] = ()


@dataclass(frozen=True)
class Consumption:
    meter_id: str
    start: dt.datetime
    end: dt.datetime
    wh: int | None
    coverage: Coverage
    covered_seconds: int
    total_seconds: int
    source: str
    events: tuple[MeterEvent, ...]


@dataclass(frozen=True)
class BoundaryReading:
    meter_id: str
    at: dt.datetime
    before_at: dt.datetime | None
    before_wh: int | None
    after_at: dt.datetime | None
    after_wh: int | None
    value_wh: int | None
    exact: bool
    epoch_id: str | None


@dataclass(frozen=True)
class EpochInfo:
    id: str
    started_at: dt.datetime
    ended_at: dt.datetime | None
    start_reading_wh: int | None
    end_reading_wh: int | None
    reason: str
    note: str | None


@dataclass(frozen=True)
class HistoryWindow:
    start: dt.date
    end: dt.date
    wh: int | None
    coverage: Coverage
    days_with_data: int
    days_total: int


@dataclass(frozen=True)
class MeterHistory:
    meter_id: str
    previous: tuple[HistoryWindow, ...]
    same_period_last_year: HistoryWindow


# test-only: no product caller; used by tests/energy_billing_world.py, tests/energy_fake.py (+2 more). Kept (owner decision O10 a, CR-BE-DEAD-CODE-2442).
class EnergyReadingsProvider(Protocol):
    # test-only: interface member that no product code calls; the name is read only by tests: tests/energy_billing_world.py, tests/energy_fake.py (+1 more). Kept (owner decision O10 a, CR-BE-DEAD-CODE-2442).
    def get_meter(self, meter_id: str) -> MeterInfo | None: ...
    def list_meters(self, *, include_retired: bool = False) -> list[MeterInfo]: ...
    # test-only: interface member that no product code calls; the name is read only by tests: tests/energy_fake.py. Kept (owner decision O10 a, CR-BE-DEAD-CODE-2442).
    def find_meters(self, query: str, *, include_retired: bool = False) -> list[MeterInfo]: ...
    # test-only: interface member that no product code calls; the name is read only by tests: tests/energy_fake.py, tests/test_energy_store.py. Kept (owner decision O10 a, CR-BE-DEAD-CODE-2442).
    def meter_status(self, meter_id: str) -> MeterStatus: ...
    def last_report_at(self, meter_id: str) -> dt.datetime | None: ...
    def consumption(self, meter_id: str, start: dt.datetime, end: dt.datetime) -> Consumption: ...
    # test-only: interface member that no product code calls; the name is read only by tests: tests/energy_fake.py. Kept (owner decision O10 a, CR-BE-DEAD-CODE-2442).
    def consumption_many(self, meter_ids: Sequence[str], start: dt.datetime, end: dt.datetime) -> dict[str, Consumption]: ...
    def reading_at(self, meter_id: str, at: dt.datetime) -> BoundaryReading: ...
    def epochs(self, meter_id: str, start: dt.datetime | None = None, end: dt.datetime | None = None) -> list[EpochInfo]: ...
    def daily(self, meter_id: str, start: dt.date, end: dt.date) -> list[tuple[dt.date, int | None]]: ...
    def monthly(self, meter_id: str, start: dt.date, end: dt.date) -> list[tuple[dt.date, int | None, Coverage]]: ...
    # test-only: interface member that no product code calls; the name is read only by tests: tests/energy_fake.py, tests/test_energy_manual_readings.py (+1 more). Kept (owner decision O10 a, CR-BE-DEAD-CODE-2442).
    def history_windows(self, meter_ids: Sequence[str], period_start: dt.date, period_end: dt.date, tz: str, count: int = 12) -> dict[str, MeterHistory]: ...


# ---------------------------------------------------------------- helpers shared with the tests and the fake

def add_months(day: dt.date, months: int) -> dt.date:
    """`day` moved by whole months, the day clamped to the month's end (29.2 - 12 months -> 28.2)."""
    y, m = divmod(day.month - 1 + months, 12)
    year, month = day.year + y, m + 1
    return dt.date(year, month, min(day.day, calendar.monthrange(year, month)[1]))


def history_ranges(period_start: dt.date, period_end: dt.date, count: int) -> tuple[list[tuple[dt.date, dt.date]], tuple[dt.date, dt.date]]:
    """The previous `count` windows of the same size (newest first) and the same window a year earlier (contract 2.1.7)."""
    if period_end <= period_start:
        raise ValueError("period_invalid")
    windows: list[tuple[dt.date, dt.date]] = []
    months = (period_end.year - period_start.year) * 12 + period_end.month - period_start.month
    if period_start.day == period_end.day and months > 0:
        for k in range(1, count + 1):
            windows.append((add_months(period_start, -k * months), add_months(period_end, -k * months)))
    else:
        length = (period_end - period_start).days
        for k in range(1, count + 1):
            windows.append((period_start - dt.timedelta(days=k * length), period_end - dt.timedelta(days=k * length)))
    return windows, (add_months(period_start, -12), add_months(period_end, -12))


def window_from_daily(rows: dict[dt.date, tuple[int, int, int]], start: dt.date, end: dt.date) -> HistoryWindow:
    days_total = (end - start).days
    wh = 0
    with_data = 0
    full = True
    d = start
    while d < end:
        r = rows.get(d)
        if r is None or r[1] <= 0:
            full = False
        else:
            wh += r[0]
            with_data += 1
            if r[1] < r[2]:
                full = False
        d += dt.timedelta(days=1)
    if with_data == 0:
        return HistoryWindow(start, end, None, "none", 0, days_total)
    return HistoryWindow(start, end, wh, "full" if full else "partial", with_data, days_total)


NO_PACE = ("reset", "level_down", *ec.DOUBTS)  # not a rise of the meter: there is nothing to compare


def odd_events(store: st.EnergyStore, meter_id: str, start: int, end: int, limit: float, scale: Callable[[int, int], int] | None = None) -> list[MeterEvent]:
    """`steps` of a provider, electricity and water: every step of the store with how much of it is beyond the ordinary pace of the meter
    (BILL-JUMP-HOLD-2800). `limit`: of the meter, a second. The readings are read again only when a jump is among the steps."""
    found = store.odd_steps(meter_id, start, end)
    rises = store.rises(meter_id, start, end) if any(kind not in NO_PACE and wh is not None for _ts, kind, wh in found) else {}
    out = []
    for ts, kind, wh in found:
        # a jump is told a second before the reading that waited, and at its own time when none did
        rise = None if kind in NO_PACE else rises.get(None) if kind == "held" else rises.get(ts + 1, rises.get(ts))
        beyond, over, parts = (rise.beyond, rise.over(limit), rise.parts) if rise is not None else (None, None, ())
        if scale is not None:
            wh, beyond, over = (None if x is None else scale(ts, x) for x in (wh, beyond, over))
            parts = tuple((a, b, scale(ts, up)) for a, b, up in parts)
        out.append(MeterEvent(_dt(ts), kind, wh, beyond, over, tuple((_dt(a), _dt(b), up) for a, b, up in parts)))  # type: ignore[arg-type,misc]
    return out


def coverage_of(covered: int, total: int, wh: int | None) -> Coverage:
    if wh is None or covered <= 0:
        return "none"
    return "full" if covered >= total else "partial"


def _dt(ts: int | None) -> dt.datetime | None:
    return None if ts is None else dt.datetime.fromtimestamp(ts, UTC)


def _ts(value: dt.datetime) -> int:
    if value.tzinfo is None:
        raise ValueError("naive datetime")
    return int(value.timestamp())


EVENT_KINDS = ((ec.F_RESET, "reset"), (ec.F_SPIKE_DROPPED, "spike_dropped"), (ec.F_NOISE, "noise_ignored"))  # rebase, jump_accepted: ec.step_event


# ---------------------------------------------------------------- the implementation

class EnergyProvider:
    def __init__(self, conn: sqlite3.Connection, store: st.EnergyStore, *, tz_name: str | None = None, now: float | None = None):
        self.conn = conn
        self.store = store
        self.tz_name = tz_name or site_zone_name(conn)
        self.tz: ZoneInfo = zone(self.tz_name)
        self._now = now
        self._segs: dict[str, list[cal.Segment]] = {}

    def now(self) -> int:
        return int(self._now if self._now is not None else time.time())

    # EL6: calibration (physical = factor x counter + offset), applied here and only here - every reader of energy goes through
    # this provider, so the meters screen, the bill, the time-of-use split, the history chart and the PDF agree.
    def segments(self, meter_id: str) -> list[cal.Segment]:
        segs = self._segs.get(meter_id)
        if segs is None:
            segs = self._segs[meter_id] = cal.segments(self.conn, meter_id)
        return segs

    def _calibrated(self, meter_id: str, a: int, b: int, floor: int | None) -> dict[str, Any]:
        """The store's consumption of [a, b) with the factor of each calibration segment applied (Decimal, rounded half up once)."""
        with self.store.reading(tz=self.tz, interval_floor=floor) as read:
            return self._calibrated_by(read, meter_id, a, b)

    def _calibrated_by(self, read: Callable[[str, int, int], dict[str, Any]], meter_id: str, a: int, b: int) -> dict[str, Any]:
        segs = self.segments(meter_id)
        if cal.all_identity(segs, a, b):
            return read(meter_id, a, b)
        exact = Decimal(0)
        cov = 0
        known = False
        source = "intervals"
        for x, y, s in cal.pieces(segs, a, b):
            r = read(meter_id, x, y)
            if r["source"] == "daily":
                source = "daily"
            if r["wh"] is not None:
                known = True
                exact += s.energy(int(r["wh"]))
                cov += int(r["covered_s"])
        return {"wh": cal.round_int(exact) if known else None, "covered_s": min(cov, max(0, b - a)), "total_s": max(0, b - a), "source": source}

    def consumption_live_many(self, asks: Iterable[tuple[str, int, int]]) -> list[int | None]:
        """Calibrated Wh of each (meter, start, end) from the quarter-hour buckets (today, yesterday and the month on the meters screens), in
        the order they were asked and in one read of the store (METER-READ-SPEED-2790)."""
        with self.store.reading(tz=self.tz, interval_floor=None) as read:
            return [self._calibrated_by(read, m, a, b)["wh"] for m, a, b in asks]

    def physical_at(self, meter_id: str, ts: int | None, raw_wh: int | None) -> int | None:
        if ts is None or raw_wh is None:
            return raw_wh
        return cal.segment_at(self.segments(meter_id), ts).physical(raw_wh)

    def factor_at(self, meter_id: str, ts: int) -> Decimal:
        return cal.segment_at(self.segments(meter_id), ts).factor

    def data_until(self, meter_id: str) -> dt.datetime | None:
        """The last instant the counter's energy is known to: the last report, or a later manual reading that closed the gap since
        (EL6). Billing bills up to here; `last_report_at` stays the last report of the meter itself."""
        c = self.store.cursor_info([meter_id]).get(meter_id)
        if c is None:
            return None
        if c.held:  # METER-FALSE-READING-2790: what a held reading adds is not known yet
            return _dt(c.last_ts)
        ts = max([t for t in (c.seen_ts, c.last_ts) if t is not None], default=None)
        return _dt(ts)

    def held(self, meter_id: str) -> bool:
        """METER-FALSE-READING-2790: a reading of the meter waits for the next one to say whether it was real."""
        c = self.store.cursor_info([meter_id]).get(meter_id)
        return c is not None and c.held

    def calibrations(self, meter_id: str, start: dt.datetime, end: dt.datetime) -> list[cal.Segment]:
        """The non-identity calibration segments that overlap [start, end) (bill notes)."""
        a, b = _ts(start), _ts(end)
        return [s for _x, _y, s in cal.pieces(self.segments(meter_id), a, b) if not s.identity]

    def manual_readings(self, meter_id: str, start: dt.datetime, end: dt.datetime) -> list[tuple[dt.datetime, int, str]]:
        """Manual readings (not undone) inside [start, end): (instant, physical Wh, effect)."""
        return [(parse_utc(r["read_at"]), int(r["value_wh"]), r["effect"]) for r in cal.readings_between(self.conn, meter_id, _ts(start), _ts(end))]

    # meters
    @staticmethod
    def _info(r: sqlite3.Row) -> MeterInfo:
        return MeterInfo(r["id"], r["display_name"], r["source_kind"], r["source_ref"], r["unit"], r["unit_factor"], r["eff_area_id"], r["area_name"],
                         r["status"], r["status_reason"], float(r["max_kw"]), int(r["revision"]), r["created_at"], r["retired_at"])

    # test-only: no product caller; the name is read only by tests: tests/energy_billing_world.py, tests/energy_fake.py (+1 more). Kept (owner decision O10 a, CR-BE-DEAD-CODE-2442).
    def get_meter(self, meter_id: str) -> MeterInfo | None:
        r = meters.get(self.conn, meter_id)
        return self._info(r) if r is not None else None

    def list_meters(self, *, include_retired: bool = False) -> list[MeterInfo]:
        return [self._info(r) for r in meters.list_rows(self.conn, include_retired)]

    # test-only: no product caller; the name is read only by tests: tests/energy_fake.py. Kept (owner decision O10 a, CR-BE-DEAD-CODE-2442).
    def find_meters(self, query: str, *, include_retired: bool = False) -> list[MeterInfo]:
        q = (query or "").strip().casefold()
        return [m for m in self.list_meters(include_retired=include_retired) if q and q in m.display_name.casefold()]

    # test-only: no product caller; the name is read only by tests: tests/energy_fake.py, tests/test_energy_store.py. Kept (owner decision O10 a, CR-BE-DEAD-CODE-2442).
    def meter_status(self, meter_id: str) -> MeterStatus:
        return self.statuses([meter_id])[meter_id]

    def statuses(self, meter_ids: Sequence[str]) -> dict[str, MeterStatus]:
        general = es.stale_after_minutes(self.conn)
        info = self.store.cursor_info(meter_ids)
        reads = measurements.last_reads(self.conn)
        now = self.now()
        out: dict[str, MeterStatus] = {}
        for mid in meter_ids:
            row = meters.get(self.conn, mid)
            stale = meters.silent_minutes(row, general)
            c = info.get(mid)
            seen = c.seen_ts if c else None
            # METERS-EASY-CONNECT-2780: a meter that says when it was read reports as of that reading, not as of the last look at its value
            reported = min(seen, int(reads[mid])) if seen is not None and mid in reads else seen
            if row is None or row["status"] == "retired":
                state: MeterState = "retired"
            elif row["status"] == "paused":
                state = "paused"
            elif reported is not None and now - reported <= stale * 60:
                state = "reporting"
            else:
                state = "not_reporting"
            out[mid] = MeterStatus(mid, state, _dt(reported), self.physical_at(mid, seen, c.seen_value_wh) if c else None, stale,
                                   (dt.datetime.fromtimestamp(c.held_ts, UTC), self.physical_at(mid, c.held_ts, c.held_value_wh)) if c and c.held_ts is not None else None)
        return out

    def last_report_at(self, meter_id: str) -> dt.datetime | None:
        c = self.store.cursor_info([meter_id]).get(meter_id)
        return _dt(c.seen_ts) if c else None

    # consumption
    def interval_floor(self) -> int:
        months = int(es.value(self.conn, "energy.interval_retention_months"))
        floor = self.now() - int(months * es.DAYS_PER_MONTH * 86400)
        return floor - floor % st.BUCKET_S + st.BUCKET_S

    def consumption(self, meter_id: str, start: dt.datetime, end: dt.datetime) -> Consumption:
        return self.consumption_many([meter_id], start, end)[meter_id]

    def consumption_many(self, meter_ids: Sequence[str], start: dt.datetime, end: dt.datetime) -> dict[str, Consumption]:
        """The consumption of each of these meters: the store is opened twice, however many they are (CUSTOMERS-SPEED-2790)."""
        a, b = _ts(start), _ts(end)
        if b < a:
            raise ValueError("range_invalid")
        with self.store.reading(tz=self.tz, interval_floor=self.interval_floor()) as read:
            used = {m: self._calibrated_by(read, m, a, b) for m in meter_ids}
        marks = self.store.marks_many(used, a, b)
        return {m: Consumption(m, start.astimezone(UTC), end.astimezone(UTC), res["wh"], coverage_of(res["covered_s"], res["total_s"], res["wh"]),
                               int(res["covered_s"]), int(res["total_s"]), res["source"], tuple(self._events(m, *marks[m], a, b))) for m, res in used.items()}

    def consumption_windows(self, meter_id: str, windows: Sequence[tuple[dt.datetime, dt.datetime]]) -> list[Consumption]:
        """EL5: `consumption` of many windows of one meter (time-of-use band segments) with one read of the quarter-hour
        buckets and one read of the events. Identical results to calling `consumption` per window; a window older than the
        quarter-hour retention falls back to `consumption` (the daily totals: local-midnight edges only, else ValueError)."""
        if not windows:
            return []
        spans = [(_ts(a), _ts(b)) for a, b in windows]
        if any(b < a for a, b in spans):
            raise ValueError("range_invalid")
        floor = self.interval_floor()
        if min(a for a, _ in spans) < floor:
            return [self.consumption(meter_id, a, b) for a, b in windows]
        segs = self.segments(meter_id)
        if cal.all_identity(segs, min(a for a, _ in spans), max(b for _, b in spans)):
            res = self.store.consumption_windows(meter_id, spans)
        else:
            res = self._calibrated_windows(meter_id, spans, segs)
        lo, hi = min(windows, key=lambda w: w[0])[0], max(windows, key=lambda w: w[1])[1]
        evs = self.events(meter_id, lo, hi)
        out: list[Consumption] = []
        for (a, b), r in zip(windows, res):
            mine = tuple(e for e in evs if a <= e.at < b)
            out.append(Consumption(meter_id, a.astimezone(UTC), b.astimezone(UTC), r["wh"], coverage_of(r["covered_s"], r["total_s"], r["wh"]),
                                   int(r["covered_s"]), int(r["total_s"]), r["source"], mine))
        return out

    def _calibrated_windows(self, meter_id: str, spans: list[tuple[int, int]], segs: list[cal.Segment]) -> list[dict[str, Any]]:
        """`consumption_windows` with calibration: each window cut at the segment edges, ONE read of the buckets for all the parts,
        the factor applied per part; windows that follow each other (a bill's segments) are rounded on the cumulative line, so their
        sum equals the rounded calibrated energy of the whole run (no drift over hundreds of time-of-use segments)."""
        parts: list[tuple[int, int, cal.Segment, int]] = []
        for i, (a, b) in enumerate(spans):
            for x, y, s in (cal.pieces(segs, a, b) if b > a else [(a, b, cal.IDENTITY)]):
                parts.append((x, y, s, i))
        raw = self.store.consumption_windows(meter_id, [(x, y) for x, y, _s, _i in parts])
        exact: list[Decimal | None] = [None] * len(spans)
        cov = [0] * len(spans)
        for (x, y, s, i), r in zip(parts, raw):
            if r["wh"] is not None:
                exact[i] = (exact[i] or Decimal(0)) + s.energy(int(r["wh"]))
                cov[i] += int(r["covered_s"])
        out: list[dict[str, Any]] = []
        run_exact, run_rounded, prev_end = Decimal(0), 0, None
        for i, (a, b) in enumerate(spans):
            if prev_end is None or a != prev_end:
                run_exact, run_rounded = Decimal(0), 0
            prev_end = b
            if exact[i] is None:
                out.append({"wh": None, "covered_s": 0, "total_s": max(0, b - a), "source": "intervals"})
                continue
            run_exact += exact[i]  # type: ignore[operator]
            rounded = cal.round_int(run_exact)
            out.append({"wh": rounded - run_rounded, "covered_s": min(cov[i], max(0, b - a)), "total_s": max(0, b - a), "source": "intervals"})
            run_rounded = rounded
        return out

    def reporting_gaps(self, meter_id: str, start: dt.datetime, end: dt.datetime, min_gap: dt.timedelta) -> list[tuple[dt.datetime, dt.datetime, int]]:
        """EL5: pairs of consecutive accepted readings at least `min_gap` apart that overlap [start, end) and carry energy
        (> 0 Wh): the store spread that energy evenly over the gap, so a time-of-use split inside it is by time, not measured.
        Only raw readings are inspected (kept `energy.raw_retention_days`); older periods answer []."""
        rows = self.store.accepted_window(meter_id, _ts(start), _ts(end))
        out: list[tuple[dt.datetime, dt.datetime, int]] = []
        need = int(min_gap.total_seconds())
        for (t0, v0, _f0), (t1, v1, _f1) in zip(rows, rows[1:]):
            if t1 - t0 >= need and v1 > v0 and t1 > _ts(start) and t0 < _ts(end):
                out.append((_dt(t0), _dt(t1), v1 - v0))  # type: ignore[arg-type]
        return out

    def events(self, meter_id: str, start: dt.datetime, end: dt.datetime) -> list[MeterEvent]:
        a, b = _ts(start), _ts(end)
        return self._events(meter_id, *self.store.marks_many([meter_id], a, b)[meter_id], a, b)

    def _events(self, meter_id: str, marks: Iterable[tuple[int, int, int]], steps: Iterable[tuple[int, int, int, int | None]], a: int, b: int) -> list[MeterEvent]:
        out: list[MeterEvent] = []
        energy = lambda ts, wh: cal.round_int(cal.segment_at(self.segments(meter_id), ts).energy(wh))  # noqa: E731
        for ts, value, flags in marks:
            if flags & ec.F_MANUAL:
                continue  # replacement rows: reported from the epochs below
            for bit, kind in EVENT_KINDS:
                if flags & bit:
                    out.append(MeterEvent(_dt(ts), kind, energy(ts, value) if kind == "reset" else None))
        for ts, flags, p, held in steps:
            kind, wh = ec.step_event(flags, p, held)
            out.append(MeterEvent(_dt(ts), kind, None if wh is None else energy(ts, wh)))
        for e in meters.epochs(self.conn, meter_id):
            if e["reason"] == "first":
                continue
            at = parse_utc(e["started_at"])
            if a <= at.timestamp() < b:
                out.append(MeterEvent(at, "replaced", e["start_reading_wh"]))
        out.sort(key=lambda e: e.at)
        return out

    def steps(self, meter_id: str, start: dt.datetime, end: dt.datetime) -> list[MeterEvent]:
        """BILL-SAME-DAYS-WARN-2800: what was not an ordinary reading of the counter and touches (start, end)."""
        limit = self.conn.execute("SELECT max_kw FROM energy_meters WHERE id = ?", (meter_id,)).fetchone()
        return odd_events(self.store, meter_id, _ts(start), _ts(end), float(limit["max_kw"]) / 3.6 if limit else 0,
                          lambda ts, wh: cal.round_int(cal.segment_at(self.segments(meter_id), ts).energy(wh)))

    def kept_from(self, meter_id: str) -> dt.datetime | None:
        return _dt(self.store.kept_from(meter_id, self.now() - int(es.value(self.conn, "energy.raw_retention_days")) * 86400))

    def reading_at(self, meter_id: str, at: dt.datetime) -> BoundaryReading:
        t = _ts(at)
        before, after = self.store.reading_around(meter_id, t)
        value: int | None = None
        exact = False
        if before is not None and t - before[0] <= EXACT_S:
            exact = True
        if after is not None and after[0] - t <= EXACT_S:
            exact = True
        if before is not None and after is not None and after[1] >= before[1] and after[0] > before[0]:
            value = before[1] + int(round((after[1] - before[1]) * (t - before[0]) / (after[0] - before[0])))
        elif before is not None and t - before[0] <= EXACT_S:
            value = before[1]
        elif after is not None and before is None and after[0] - t <= EXACT_S:
            value = after[1]
        epoch_id = None
        for e in meters.epochs(self.conn, meter_id):
            if parse_utc(e["started_at"]).timestamp() <= t and (e["ended_at"] is None or t < parse_utc(e["ended_at"]).timestamp()):
                epoch_id = e["id"]
        # EL6: every counter value leaves on the physical meter's scale (the calibration in force at its own instant)
        return BoundaryReading(meter_id, at.astimezone(UTC), _dt(before[0]) if before else None, self.physical_at(meter_id, before[0], before[1]) if before else None,
                               _dt(after[0]) if after else None, self.physical_at(meter_id, after[0], after[1]) if after else None,
                               self.physical_at(meter_id, t, value), exact, epoch_id)

    def epochs(self, meter_id: str, start: dt.datetime | None = None, end: dt.datetime | None = None) -> list[EpochInfo]:
        out: list[EpochInfo] = []
        for e in meters.epochs(self.conn, meter_id):
            s = parse_utc(e["started_at"])
            f = parse_utc(e["ended_at"]) if e["ended_at"] else None
            if end is not None and s >= end:
                continue
            if start is not None and f is not None and f <= start:
                continue
            out.append(EpochInfo(e["id"], s, f, e["start_reading_wh"], e["end_reading_wh"], e["reason"], e["note"]))
        return out

    # daily / monthly / history
    def hours(self, meter_ids: Sequence[str], start: int, end: int) -> dict[str, dict[int, int]]:
        """METER-TOTALS-2790: {meter: {hour: calibrated Wh}} of the hours that begin at `start`, for a chart of the sum of the meters. An hour
        in which nothing was read is not there."""
        out: dict[str, dict[int, int]] = {}
        plain = [m for m in meter_ids if cal.all_identity(self.segments(m), start, end)]
        out.update(self.store.hours(plain, start, end))
        for m in meter_ids:
            if m in out:
                continue
            exact: dict[int, Decimal] = {}
            for bucket, wh, covered, _quality in self.store.intervals(m, start, end):
                if covered > 0:
                    hour = bucket - (bucket - start) % 3600
                    exact[hour] = exact.get(hour, Decimal(0)) + cal.segment_at(self.segments(m), bucket).energy(wh)
            out[m] = {h: cal.round_int(v) for h, v in exact.items()}
        return out

    def daily_rows(self, meter_id: str, start: dt.date, end: dt.date) -> dict[dt.date, tuple[int, int, int]]:
        """The store's daily totals with the calibration factor of each day (calibrations start at a local midnight, so a day has one
        factor; on the day of a meter replacement the factor in force at the day's start is used)."""
        rows = self.store.daily(meter_id, start, end)
        segs = self.segments(meter_id)
        if all(s.identity for s in segs) or not rows:
            return rows
        out: dict[dt.date, tuple[int, int, int]] = {}
        for d, (wh, cov, day_s) in rows.items():
            f = cal.segment_at(segs, st.day_bounds(d, self.tz)[0]).factor
            out[d] = (wh if f == 1 else cal.round_int(f * wh), cov, day_s)
        return out

    def daily(self, meter_id: str, start: dt.date, end: dt.date) -> list[tuple[dt.date, int | None]]:
        rows = self.daily_rows(meter_id, start, end)
        out: list[tuple[dt.date, int | None]] = []
        d = start
        while d < end:
            r = rows.get(d)
            out.append((d, r[0] if r and r[1] > 0 else None))
            d += dt.timedelta(days=1)
        return out

    def monthly(self, meter_id: str, start: dt.date, end: dt.date) -> list[tuple[dt.date, int | None, Coverage]]:
        first = start.replace(day=1)
        rows = self.daily_rows(meter_id, first, end)
        out: list[tuple[dt.date, int | None, Coverage]] = []
        m = first
        while m < end:
            nxt = add_months(m, 1)
            w = window_from_daily(rows, m, nxt)
            out.append((m, w.wh, w.coverage))
            m = nxt
        return out

    # test-only: no product caller; the name is read only by tests: tests/energy_fake.py, tests/test_energy_manual_readings.py (+1 more). Kept (owner decision O10 a, CR-BE-DEAD-CODE-2442).
    def history_windows(self, meter_ids: Sequence[str], period_start: dt.date, period_end: dt.date, tz: str, count: int = 12) -> dict[str, MeterHistory]:
        windows, last_year = history_ranges(period_start, period_end, count)
        lo = min([w[0] for w in windows] + [last_year[0]])
        hi = max([w[1] for w in windows] + [last_year[1]])
        out: dict[str, MeterHistory] = {}
        for mid in meter_ids:
            rows = self.daily_rows(mid, lo, hi)
            out[mid] = MeterHistory(mid, tuple(window_from_daily(rows, a, b) for a, b in windows), window_from_daily(rows, *last_year))
        return out


def provider_for(conn: sqlite3.Connection, settings: Any, *, now: float | None = None) -> EnergyProvider:
    return EnergyProvider(conn, st.store_for(settings), now=now)
