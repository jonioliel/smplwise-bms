"""BUSTIMES-295 - the data source behind an interface, so the real-time provider (pilot/BUSRT-295) plugs in later without touching the poller,
the cache, the digest or the screen.

A provider answers `arrivals(stop_code, window_start, window_end) -> list[Arrival]`, sorted by scheduled time. An Arrival is a plain dict:
  line, dest, agency, ride   what the row is
  at                          the SCHEDULED instant (UTC, `YYYY-MM-DDTHH:MM:SSZ`)
  est                         the ESTIMATED instant (same format) or None
  est_age_s                   how old the estimate was when the provider answered (None without one)
The digest decides the quality flag (`realtime` | `scheduled` | `stale`) from `est` and its age; a provider never has to. The scheduled provider
below (Open Bus Stride GTFS) never returns an estimate. A provider raises `stride.StrideError` when its source fails (the poller's breaker
reacts) and `UnknownStop` when it has no such stop today (not the source's failure)."""
from __future__ import annotations

import datetime as dt
import logging
import time
from typing import Any, Protocol
from zoneinfo import ZoneInfo

from . import stride
from ..transit_realtime import Config as RtConfig
from ..transit_realtime import RealtimeEngine, ScheduledArrival
from ..transit_realtime.stride import PlanStore, StrideSource

log = logging.getLogger("smplwise.transit")

Arrival = dict[str, Any]
DEST_LOOKUPS_PER_PASS = 10
LATE_RIDES_H = 3  # CU4-15: until this local hour the previous service day's night rides may still stop here
EMPTY_RETRY_S = 600.0  # CU4-15: an adjacent day without a stop snapshot (not loaded yet) is asked again after this long
MONO = time.monotonic  # test seam


class UnknownStop(Exception):
    """The provider has no stop with this code today."""


class ArrivalProvider(Protocol):
    def arrivals(self, stop_code: int, window_start: dt.datetime, window_end: dt.datetime) -> list[Arrival]: ...


class ScheduledProvider:
    """Planned arrivals from Open Bus Stride (`gtfs_ride_stops`). Stop ids are a daily snapshot: resolved once per code per local day.
    CAL-BILL-2580 (CU4-15): a window around local midnight asks with the ids of every service day it touches (`service_days`)."""

    def __init__(self, fetch: stride.Fetch, tz: ZoneInfo | None = None) -> None:
        self.fetch = fetch
        self.tz = tz or ZoneInfo("Asia/Jerusalem")
        self._ids: dict[tuple[int, str], list[int]] = {}
        self._empty_at: dict[tuple[int, str], float] = {}  # CU4-15: (code, day) asked without a snapshot, and when
        self._dest: dict[int, str] = {}  # ride id -> last stop name (the destination fallback)
        self._lookups = 0

    def new_pass(self) -> None:
        self._lookups = 0
        if len(self._dest) > 2000:
            self._dest.clear()

    def service_days(self, window_start: dt.datetime, window_end: dt.datetime) -> list[dt.date]:
        """CAL-BILL-2580 (CU4-15): the service days whose stop snapshot a window needs. A ride belongs to the GTFS day it started on and
        names that day's stop ids: before midnight the next day's rides inside the window, after midnight the previous day's late rides
        (night lines run to about LATE_RIDES_H) are asked with their own day's ids - not only the ids of the window start's day."""
        a, b = window_start.astimezone(self.tz), window_end.astimezone(self.tz)
        days = [a.date()]
        if a.hour < LATE_RIDES_H:
            days.insert(0, a.date() - dt.timedelta(days=1))
        d = a.date() + dt.timedelta(days=1)
        while d <= b.date() and len(days) < 4:
            days.append(d)
            d += dt.timedelta(days=1)
        return days

    def arrivals(self, stop_code: int, window_start: dt.datetime, window_end: dt.datetime) -> list[Arrival]:
        days = self.service_days(window_start, window_end)
        keep = {d.isoformat() for d in days}
        for key in [k for k in self._ids if k[1] not in keep]:
            del self._ids[key]
        for key in [k for k in self._empty_at if k[1] not in keep]:
            del self._empty_at[key]
        main = window_start.astimezone(self.tz).date()
        ids: list[int] = []
        for day in days:
            key = (stop_code, day.isoformat())
            got = self._ids.get(key)
            if not got and (day == main or MONO() - self._empty_at.get(key, -EMPTY_RETRY_S) >= EMPTY_RETRY_S):
                got = stride.stop_ids(self.fetch, stop_code, day)
                if got:
                    self._ids[key] = got
                elif day != main:
                    self._empty_at[key] = MONO()  # the other day's snapshot may not be loaded yet: asked again every EMPTY_RETRY_S, not every pass
            ids += [i for i in (got or []) if i not in ids]
        if not ids:
            raise UnknownStop(str(stop_code))
        rows = stride.normalize_arrivals(stride.fetch_arrivals(self.fetch, ids, window_start, window_end))
        for row in rows:
            if not row["dest"] and row["ride"] is not None:
                if row["ride"] not in self._dest and self._lookups < DEST_LOOKUPS_PER_PASS:
                    self._lookups += 1
                    self._dest[row["ride"]] = stride.last_stop_name(self.fetch, row["ride"])
                row["dest"] = self._dest.get(row["ride"], "")
            row["est"], row["est_age_s"] = None, None
        return rows


PLAN_LOOKUPS_PER_PASS = 12  # rides whose planned stop list is read per pass (cached for the day afterwards): a first pass never becomes a burst
PLAN_NEW_LOOKBACK_S = 900   # FIX-CU5-2573 (CU5-08): a ride planned further back gets a FIRST plan lookup no more (it was followed before, or not at all)


class RealtimeProvider:
    """Planned arrivals (`ScheduledProvider`) annotated by the real-time engine of pilot/BUSRT-295: for each ride the newest Stride vehicle position
    is compared with the ride's timetable, which gives an ESTIMATED time and the road distance to the stop. A row keeps `ride` (gtfs_ride_id),
    `ride_start` (the join key) and gets `est`, `est_age_s` (= the age of the vehicle position), `distance_m`. Any failure of the estimate layer
    (an unreachable positions endpoint, an unjoinable ride) leaves the row scheduled - it never raises into the poller and never trips its breaker;
    only the planned-arrivals request does. `window_start` is taken as "now" (the poller passes its own clock)."""

    def __init__(self, fetch: stride.Fetch, tz: ZoneInfo | None = None, config: RtConfig | None = None) -> None:
        self.inner = ScheduledProvider(fetch, tz)
        self.plans = PlanStore(fetch)
        cfg = config or RtConfig()
        self.engine = RealtimeEngine(StrideSource(fetch, self.plans, cfg), None, cfg)
        self._budget = PLAN_LOOKUPS_PER_PASS
        self.last_error: str | None = None

    def configure(self, *, position_fresh_s: int, poll_s: int) -> None:
        cfg = self.engine.cfg
        cfg.fresh_s = position_fresh_s
        cfg.stale_s = max(cfg.stale_s, position_fresh_s * 3)
        cfg.ttl_s = max(5, int(poll_s * 0.8))  # a pass every poll_s must reach the source, not the engine's cache

    def new_pass(self) -> None:
        self.inner.new_pass()
        self._budget = PLAN_LOOKUPS_PER_PASS

    def arrivals(self, stop_code: int, window_start: dt.datetime, window_end: dt.datetime) -> list[Arrival]:
        now = window_start.astimezone(dt.timezone.utc)
        pad = dt.timedelta(seconds=self.engine.cfg.lookback_s)
        rows = self.inner.arrivals(stop_code, now - pad, window_end)  # a late bus is still planned in the past
        for r in rows:
            r.setdefault("ride_start", None)
        try:
            self._annotate(stop_code, rows, now)
            self.last_error = None
        except Exception as exc:  # noqa: BLE001 - the estimate layer degrades to the schedule, never to an error
            self.last_error = type(exc).__name__
            log.warning("transit estimates unavailable: %s", type(exc).__name__)
            for r in rows:
                r.update(est=None, est_age_s=None, distance_m=None)
        return [r for r in rows if r.get("status") != "cancelled"]

    def _annotate(self, stop_code: int, rows: list[Arrival], now: dt.datetime) -> None:
        horizon = now + dt.timedelta(seconds=self.engine.cfg.horizon_s)
        sched: list[ScheduledArrival] = []
        by_key: dict[tuple[int, int], Arrival] = {}
        for r in rows:
            at = stride.parse_time(r["at"])
            if at is None or r.get("ride") is None or r.get("line_ref") is None:
                continue
            if not self.plans.has(r["ride"]):
                if at > horizon or self._budget <= 0 or at < now - dt.timedelta(seconds=PLAN_NEW_LOOKBACK_S):
                    # beyond the horizon or over this pass's budget: scheduled until a later pass reads its plan; FIX-CU5-2573 (CU5-08): a
                    # ride planned long ago is followed only when its plan is already known (the budget stays for the coming rides)
                    continue
                self._budget -= 1
            try:
                rp = self.plans.ride(r["ride"], stop_code)
            except Exception:  # noqa: BLE001 - one unreadable plan leaves one row scheduled
                continue
            if rp is None:
                continue
            r["ride_start"] = stride.parse_time(rp.start.isoformat()).strftime("%Y-%m-%dT%H:%M:%SZ")
            sched.append(ScheduledArrival(stop_code, r["line_ref"], r["line"], r["dest"], at, r["ride"], rp.start))
            by_key.setdefault((r["line_ref"], int(at.timestamp())), r)
        res = self.engine.annotate(stop_code, sched, now)
        for r in rows:
            r.update(est=None, est_age_s=None, distance_m=None)
        kept = set()
        for a in res.arrivals:
            r = by_key.get((a.line_ref, int(a.scheduled.timestamp())))
            if r is None:
                continue
            kept.add(id(r))
            if a.status == "cancelled":
                r["status"] = "cancelled"
            elif a.estimated is not None:
                r.update(est=a.estimated.strftime("%Y-%m-%dT%H:%M:%SZ"), est_age_s=a.age_s, distance_m=a.distance_m)
        passed = {id(r) for r in by_key.values()} - kept  # joined rides the engine dropped: the vehicle already went by
        rows[:] = [r for r in rows if id(r) not in passed]
