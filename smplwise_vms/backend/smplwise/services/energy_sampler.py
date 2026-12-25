"""CR-023 P1: the electricity sampler and the retention job.

Sampler: ONE poll a minute for ALL active meters. It reads the state mirror that the existing infrastructure WebSocket
session keeps current (services/ha_sync.py) - no second connection, no service call, nothing written to the
infrastructure (read-only by construction). While that session is disconnected nothing is sampled (a stale mirror is not
a reading); the counter closes the gap when it is back. Readings go to energy.db in one transaction under its own gate;
the main database is only read (a read-mode connection). A reading in another unit never stops a meter (services/meter_unit.py); one that an older
version stopped for that goes on, and that is written here, and so is a clock that was corrected.

Retention (hourly, from the janitor): raw readings after `energy.raw_retention_days`, quarter-hour buckets after
`energy.interval_retention_months` (never inside the period of an open draft bill), daily totals after
`energy.bill_retention_years`; a VACUUM at most once a week at night when a fifth of the file is free."""
from __future__ import annotations

import datetime as dt
import json
import logging
import os
import sqlite3
import threading
import time
from decimal import Decimal
from typing import Any

from ..audit import audit
from ..config import Settings
from ..db import Database
from . import account_span
from . import energy_meters as meters
from . import energy_settings as es
from . import energy_store as st
from . import meter_limits
from . import meter_measurements as measurements
from . import meter_unit
from .background_jobs import JOBS
from .timeutil import site_zone
from ..test_reset import register_reset

log = logging.getLogger("smplwise.energy")

POLL_S = 60
RETENTION_EVERY_S = 3600
VACUUM_EVERY_S = 7 * 86400


def _connected() -> bool:
    from . import ha_sync

    return ha_sync.connected()


def _attrs(text: str | None) -> dict[str, Any]:
    try:
        attrs = json.loads(text or "{}")
    except ValueError:
        return {}
    return attrs if isinstance(attrs, dict) else {}


def _billed_until(db: Database, meter_id: str) -> int | None:
    from . import energy_calibration

    with db.connection(mode="read", label="energy.sampler.billed") as conn:
        return energy_calibration.billed_until(conn, meter_id)


def tick(db: Database, settings: Settings, now: float | None = None, *, require_connection: bool = True) -> dict[str, Any]:
    """One poll. Returns a small summary (tests, diagnostics)."""
    if require_connection and not _connected():
        return {"skipped": "disconnected", "samples": 0}
    ts = int(now if now is not None else time.time())
    ts -= ts % 60
    with db.connection(mode="read", label="energy.sampler.read") as conn:
        try:
            rows = conn.execute(
                """SELECT m.id, m.source_ref, m.unit, m.unit_factor, m.ratio, m.max_kw, m.status, e.state, e.unit AS e_unit, e.attributes_json, e.removed_at,
                          (SELECT d.attributes_json FROM energy_meter_sensors s JOIN ha_entities d ON d.entity_id = s.source_ref AND d.removed_at IS NULL AND d.disabled = 0
                           WHERE s.meter_id = m.id AND s.role = 'diagnostics') AS read_json,
                          (SELECT id FROM energy_meter_epochs p WHERE p.meter_id = m.id AND p.ended_at IS NULL ORDER BY p.started_at DESC LIMIT 1) AS epoch_id,
                          (SELECT COALESCE(p.counted, p.ratio) FROM energy_meter_epochs p WHERE p.meter_id = m.id AND p.ended_at IS NULL ORDER BY p.started_at DESC LIMIT 1) AS counted
                   FROM energy_meters m LEFT JOIN ha_entities e ON e.entity_id = m.source_ref
                   WHERE m.status = 'active' OR (m.status = 'paused' AND m.status_reason = 'unit_changed')"""
            ).fetchall()
        except sqlite3.OperationalError:  # before the migration
            return {"skipped": "no_schema", "samples": 0}
        tz = site_zone(conn)
    if not rows:
        JOBS.only("energy sampler", [])
        return {"samples": 0}
    samples: list[st.Sample] = []
    scale: dict[str, float] = {}  # of a meter whose ratio was corrected: from what its counter counts to what it measures
    if stopped := [r["id"] for r in rows if r["status"] != "active"]:
        with db.connection(label="energy.sampler.resume") as conn:
            for mid in stopped:
                meters.resume_after_unit_change(conn, mid)
                audit(conn, actor=None, action="energy.meter.resume", decision="allowed", resource_type="energy_meter", resource_id=mid, reason="unit_changed")

    def sample(r: sqlite3.Row) -> None:
        value = None
        other = None
        last_reset = None
        ratio = float(r["ratio"])
        counted = float(r["counted"] or ratio)  # METERS-RATIO-2790: a corrected meter goes on being counted as it began (services/meter_ratio.py)
        max_kw = float(r["max_kw"] or 100)
        if counted != ratio:
            scale[r["id"]] = ratio / counted
        if r["e_unit"] is not None and r["removed_at"] is None:
            unit = meters.unit_of(r["e_unit"])
            if unit is not None and unit[0] == r["unit"]:
                value = meters.numeric_wh(r["state"], int(r["unit_factor"]), counted)
            elif unit is not None:
                times = Decimal(str(counted))
                other = meter_unit.reading(r["state"], unit[1] * times, int(r["unit_factor"]) * times)
            if (value is not None or other is not None) and measurements.stale(_attrs(r["read_json"]), ts):
                value = other = None  # METERS-EASY-CONNECT-2780: the meter was not read lately - what the mirror still shows is an old reading
            attrs = _attrs(r["attributes_json"])
            if str(attrs.get("state_class") or "") == "total" and attrs.get("last_reset"):
                last_reset = str(attrs.get("last_reset"))[:40]
        samples.append(st.Sample(r["id"], ts, value, max_kw if counted == ratio else max_kw * counted / ratio, last_reset, r["epoch_id"], other))

    broken: list[str] = []  # JOBS-FAIL-SILENT-2820: a meter that fails is not read in this minute, in no database, and the others are. Its next reading
    for one in rows:        # is of the same counter, so what was used meanwhile is in it.
        try:
            sample(one)
        except Exception:  # noqa: BLE001
            broken.append(one["id"])
            log.warning("the electricity meter %s could not be read", one["id"], exc_info=True)
    store = st.store_for(settings)
    result = store.apply(samples, tz, lambda mid: _billed_until(db, mid), broken)
    for one in rows:
        (JOBS.failed if one["id"] in broken else JOBS.done)("energy sampler", one["id"])
    JOBS.only("energy sampler", [r["id"] for r in rows])
    meter_limits.record(db, "electricity", {m: (at, pace * scale.get(m, 1.0)) for m, (at, pace) in meter_limits.proven(result).items()})
    moved = [v["moved_s"] for v in result.values() if "moved_s" in v]
    if moved:  # METER-CLOCK-JUMP-2810
        with db.connection(label="energy.sampler.clock") as conn:
            audit(conn, actor=None, action="energy.clock.corrected", decision="allowed", resource_type="energy_meter", reason=f"{len(moved)} meters, {max(moved)} seconds")
        log.warning("the clock was ahead by %d seconds: the readings of %d electricity meter(s) were moved back", max(moved), len(moved))
    return {"samples": len(samples), "stored": sum(1 for v in result.values() if v.get("stored")), "resumed": stopped}


def beat(db: Database, settings: Settings, now: float | None = None) -> dict[str, Any]:
    """One minute of the thread: the counters first, then the history and the alerts of the meters (METER-CONTROL-SERVER-2780). What goes
    wrong with those never costs a counter reading."""
    from . import meter_watch

    out = tick(db, settings, now)
    try:
        if meter_watch.tick(db, settings, now).get("skipped") != "not_yet":  # it looks every five minutes
            JOBS.done("meter alerts")
    except Exception:  # noqa: BLE001 - the next look retries
        JOBS.failed("meter alerts")
        log.warning("the look at the meters failed", exc_info=True)
    return out


class Sampler:
    """The background thread: a beat at the start of every minute until stopped."""

    def __init__(self) -> None:
        self.stop_evt = threading.Event()
        self.thread: threading.Thread | None = None
        self.last: dict[str, Any] = {}
        self.errors = 0

    def start(self, db: Database, settings: Settings) -> None:
        if os.environ.get("SW_ENERGY_SAMPLER", "1") == "0" or (self.thread and self.thread.is_alive()):
            return
        self.stop_evt.clear()
        self.thread = threading.Thread(target=self._run, args=(db, settings), name="energy-sampler", daemon=True)
        self.thread.start()

    def _run(self, db: Database, settings: Settings) -> None:
        while not self.stop_evt.is_set():
            wait = POLL_S - (time.time() % POLL_S) + 0.5
            if self.stop_evt.wait(wait):
                return
            try:
                self.last = beat(db, settings)
                JOBS.done("energy sampler")
            except Exception:  # noqa: BLE001 - the sampler never dies; the next minute retries
                self.errors += 1
                JOBS.failed("energy sampler")
                log.warning("energy sampler tick failed", exc_info=True)

    def shutdown(self) -> None:
        self.stop_evt.set()


SAMPLER = Sampler()


# ---------------------------------------------------------------- retention

_LAST: dict[str, float] = {"retention": 0.0, "vacuum": 0.0}


def _draft_keeps(conn: sqlite3.Connection, tz: Any) -> list[tuple[str, int, int]]:
    """(meter id, start, end) of every open draft bill of the billing branch (contract 2.3); [] before its tables exist."""
    tables = {r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('energy_bills', 'energy_account_meters')").fetchall()}
    if tables != {"energy_bills", "energy_account_meters"}:
        return []
    out: list[tuple[str, int, int]] = []
    try:
        rows = conn.execute("""SELECT am.meter_id, b.period_start, b.period_end FROM energy_bills b JOIN energy_account_meters am ON am.account_id = b.account_id
                               WHERE b.state = 'draft'""").fetchall()
    except sqlite3.OperationalError:
        return []
    for r in rows:
        try:
            a = dt.date.fromisoformat(str(r[1])[:10])
            b = dt.date.fromisoformat(str(r[2])[:10])
        except ValueError:
            continue
        out.append((r[0], st.day_bounds(a, tz)[0], st.day_bounds(b, tz)[0]))
    return out


def retention(db: Database, settings: Settings, now: float | None = None) -> dict[str, Any]:
    t = int(now if now is not None else time.time())
    with db.connection(mode="read", label="energy.retention.read") as conn:
        try:
            conn.execute("SELECT 1 FROM energy_meters LIMIT 1")
        except sqlite3.OperationalError:
            return {"skipped": "no_schema"}
        vals = es.values(conn)
        tz = site_zone(conn)
        keeps = _draft_keeps(conn, tz) + account_span.split_days(conn, "energy", tz)
        manual = st.undo_keeps(conn, "energy_meter_manual_readings", t)  # FIX-CU5-2573 (CU5-01)
    raw_before = t - int(vals["energy.raw_retention_days"]) * 86400
    intervals_before = t - int(int(vals["energy.interval_retention_months"]) * es.DAYS_PER_MONTH * 86400)
    intervals_before -= intervals_before % st.BUCKET_S
    today = st.local_date(t, tz)
    years = int(vals["energy.bill_retention_years"])
    try:
        daily_before = today.replace(year=today.year - years)
    except ValueError:  # 29 February
        daily_before = today.replace(year=today.year - years, day=28)
    store = st.store_for(settings)
    if store.clock_ahead(t):  # METER-CLOCK-JUMP-2810: the age of what is kept is not known
        return {"skipped": "clock"}
    removed = store.prune(raw_before=raw_before, intervals_before=intervals_before, daily_before=daily_before, keep_intervals=keeps, keep_readings=manual)
    return {"removed": removed, "raw_before": raw_before, "intervals_before": intervals_before, "daily_before": daily_before.isoformat(), "kept_drafts": len(keeps),
            "kept_manual": len(manual)}


def janitor(db: Database, settings: Settings, now: float | None = None) -> dict[str, Any] | None:
    """Called by main.janitor_tick every 30 s; runs the retention once an hour and a sparse-file VACUUM at most weekly at night."""
    t = now if now is not None else time.time()
    if t - _LAST["retention"] < RETENTION_EVERY_S:
        return None
    _LAST["retention"] = t
    out = retention(db, settings, t)
    if "skipped" not in out:
        from . import meter_watch

        try:
            out["measurements"] = meter_watch.retention(db, settings, t)  # METER-CONTROL-SERVER-2780: the history of the meters and their ended alerts
        except Exception:  # noqa: BLE001 - the next hour retries
            log.warning("the retention of the measurements failed", exc_info=True)
    try:
        with db.connection(mode="read", label="energy.janitor.tz") as conn:
            tz = site_zone(conn)
        hour = dt.datetime.fromtimestamp(t, dt.timezone.utc).astimezone(tz).hour
        if 2 <= hour < 5 and t - _LAST["vacuum"] >= VACUUM_EVERY_S:
            _LAST["vacuum"] = t
            out["vacuum"] = st.store_for(settings).vacuum_if_sparse()
    except Exception:  # noqa: BLE001
        log.warning("energy vacuum check failed", exc_info=True)
    return out


def _reset_for_tests() -> None:
    """Test seam: puts the module-level tables back to what a freshly started process has (smplwise.test_reset; product code never calls it)."""
    _LAST.update(retention=0.0, vacuum=0.0)


register_reset(__name__, ("_LAST",), _reset_for_tests)  # SINGLETONS-REST-2480: module-level tables (tests/test_singletons_registered.py)
