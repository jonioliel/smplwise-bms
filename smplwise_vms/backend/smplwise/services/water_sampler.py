"""CR-WATER78 slice 1: the water sampler and the retention job (the electricity sampler's shape, services/energy_sampler.py).

Module switch (`water.enabled`, default OFF, section 7): while off there is no sampler thread (started at start-up only when on,
started / stopped by the switch route) and the janitor does nothing; `tick` itself checks the switch too, so a stray call never
samples. Turning the module on starts sampling at the next minute; nothing is ever backfilled (no estimates).

One poll a minute for all active water meters from the state mirror the infrastructure session keeps current (read-only: no
service call, nothing written to the infrastructure). Readings go to water.db in one transaction under its own gate; the main
database is only read. A reading in another unit never stops a meter (services/meter_unit.py)."""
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
from . import energy_store as st
from . import final_reading
from . import meter_limits
from . import meter_unit
from . import water_meters as wm
from . import water_settings as ws
from .background_jobs import JOBS
from .timeutil import iso_from_epoch
from ..test_reset import register_reset

log = logging.getLogger("smplwise.water")

POLL_S = 60
RETENTION_EVERY_S = 3600


def _connected() -> bool:
    from . import ha_sync

    return ha_sync.connected()


def _billed_until(db: Database, meter_id: str) -> int | None:
    from . import water_billing

    with db.connection(mode="read", label="water.sampler.billed") as conn:
        return water_billing.billed_until(conn, meter_id)


def tick(db: Database, settings: Settings, now: float | None = None, *, require_connection: bool = True) -> dict[str, Any]:
    """One poll. Returns a small summary (tests, diagnostics)."""
    with db.connection(mode="read", label="water.sampler.read") as conn:
        if not ws.enabled(conn):
            JOBS.only("water sampler", [])
            return {"skipped": "module_off", "samples": 0}
        if require_connection and not _connected():
            return {"skipped": "disconnected", "samples": 0}
        try:
            rows = conn.execute(
                """SELECT m.id, m.source_ref, m.unit, m.unit_factor, m.max_flow_lph, m.status, e.state, e.unit AS e_unit, e.attributes_json, e.removed_at,
                          (SELECT id FROM water_meter_epochs p WHERE p.meter_id = m.id AND p.ended_at IS NULL ORDER BY p.started_at DESC LIMIT 1) AS epoch_id
                   FROM water_meters m LEFT JOIN ha_entities e ON e.entity_id = m.source_ref
                   WHERE m.status = 'active' OR (m.status = 'paused' AND m.status_reason = 'unit_changed')"""
            ).fetchall()
        except sqlite3.OperationalError:  # before the migration
            return {"skipped": "no_schema", "samples": 0}
        tz = wm.tz_of(conn)
    ts = int(now if now is not None else time.time())
    ts -= ts % 60
    if not rows:
        JOBS.only("water sampler", [])
        return {"samples": 0}
    samples: list[st.Sample] = []
    if stopped := [r["id"] for r in rows if r["status"] != "active"]:
        with db.connection(label="water.sampler.resume") as conn:
            for mid in stopped:
                wm.resume_after_unit_change(conn, mid)
                audit(conn, actor=None, action="infra.water.meter.resume", decision="allowed", resource_type="water_meter", resource_id=mid, reason="unit_changed")

    def sample(r: sqlite3.Row) -> None:
        value = None
        other = None
        last_reset = None
        if r["e_unit"] is not None and r["removed_at"] is None:
            unit = wm.UNITS.get(r["e_unit"].strip().lower())
            if unit is not None and unit[0] == r["unit"]:
                value = wm.to_ml(r["state"], int(r["unit_factor"]))
            elif unit is not None:
                other = meter_unit.reading(r["state"], Decimal(unit[1]) / 1000, Decimal(r["unit_factor"]) / 1000)
            try:
                attrs = json.loads(r["attributes_json"] or "{}")
            except ValueError:
                attrs = {}
            if isinstance(attrs, dict) and str(attrs.get("state_class") or "") == "total" and attrs.get("last_reset"):
                last_reset = str(attrs.get("last_reset"))[:40]
        samples.append(st.Sample(r["id"], ts, value, float(r["max_flow_lph"] or wm.DEFAULT_MAX_FLOW_LPH), last_reset, r["epoch_id"], other))

    broken: list[str] = []  # JOBS-FAIL-SILENT-2820: a meter that fails is not read in this minute, in no database, and the others are. Its next reading
    for one in rows:        # is of the same counter, so what was used meanwhile is in it.
        try:
            sample(one)
        except Exception:  # noqa: BLE001
            broken.append(one["id"])
            log.warning("the water meter %s could not be read", one["id"], exc_info=True)
    result = wm.store_for(settings).apply(samples, tz, lambda mid: _billed_until(db, mid), broken)
    for one in rows:
        (JOBS.failed if one["id"] in broken else JOBS.done)("water sampler", one["id"])
    JOBS.only("water sampler", [r["id"] for r in rows])
    meter_limits.record(db, "water", meter_limits.proven(result))
    moved = [v["moved_s"] for v in result.values() if "moved_s" in v]
    if moved:  # METER-CLOCK-JUMP-2810
        with db.connection(label="water.sampler.clock") as conn:
            audit(conn, actor=None, action="infra.water.clock.corrected", decision="allowed", resource_type="water_meter", reason=f"{len(moved)} meters, {max(moved)} seconds")
        log.warning("the clock was ahead by %d seconds: the readings of %d water meter(s) were moved back", max(moved), len(moved))
    return {"samples": len(samples), "stored": sum(1 for v in result.values() if v.get("stored")), "resumed": stopped}


class Sampler:
    """The background thread: a tick at the start of every minute until stopped. Runs only while the module is on."""

    def __init__(self) -> None:
        self.stop_evt = threading.Event()
        self.thread: threading.Thread | None = None
        self.last: dict[str, Any] = {}
        self.errors = 0

    @property
    def running(self) -> bool:
        return bool(self.thread and self.thread.is_alive())

    def start(self, db: Database, settings: Settings, *, assume_on: bool = False) -> bool:
        """Start the thread when the module is on (and the process allows samplers). Returns whether it runs now. `assume_on`: the
        switch route turning the module on inside its own (not yet committed) transaction; every tick still checks the switch."""
        if os.environ.get("SW_WATER_SAMPLER", os.environ.get("SW_ENERGY_SAMPLER", "1")) == "0":
            return self.running
        if self.running and not self.stop_evt.is_set():
            return True
        if not assume_on:
            with db.connection(mode="read", label="water.sampler.start") as conn:
                if not ws.enabled(conn):
                    return False
        # FIX-UTIL-A-2570 (review CU2-26): a fresh stop event per thread. A module OFF then ON while the old thread is still inside its
        # tick used to find it "running" and return True without clearing the stop - the old thread then ended after the tick and nothing
        # sampled until a restart. Now the stopping thread keeps its own (set) event and ends; the new one starts with a clear event.
        self.stop_evt = threading.Event()
        self.thread = threading.Thread(target=self._run, args=(db, settings, self.stop_evt), name="water-sampler", daemon=True)
        self.thread.start()
        return True

    def _run(self, db: Database, settings: Settings, stop: threading.Event | None = None) -> None:
        stop = stop or self.stop_evt
        while not stop.is_set():
            wait = POLL_S - (time.time() % POLL_S) + 0.5
            if stop.wait(wait):
                return
            try:
                self.last = tick(db, settings)
                JOBS.done("water sampler")
                if self.last.get("skipped") == "module_off":
                    return  # switched off meanwhile: the thread ends
            except Exception:  # noqa: BLE001 - the sampler never dies; the next minute retries
                self.errors += 1
                JOBS.failed("water sampler")
                log.warning("water sampler tick failed", exc_info=True)

    def shutdown(self) -> None:
        self.stop_evt.set()


SAMPLER = Sampler()


# ---------------------------------------------------------------- retention

_LAST: dict[str, float] = {"retention": 0.0}


def retention(db: Database, settings: Settings, now: float | None = None) -> dict[str, Any]:
    """Raw readings after `water.raw_retention_days`, quarter-hour buckets after `water.interval_retention_months`, daily totals after
    `water.daily_retention_years`. Only while the module is on."""
    t = int(now if now is not None else time.time())
    with db.connection(mode="read", label="water.retention.read") as conn:
        if not ws.enabled(conn):
            return {"skipped": "module_off"}
        vals = ws.values(conn)
        tz = wm.tz_of(conn)
        keeps = _draft_keeps(conn, tz) + account_span.split_days(conn, "water", tz)
        manual = st.undo_keeps(conn, "water_meter_manual_readings", t) + final_reading.keeps(conn)  # FIX-CU5-2573 (CU5-01): undoable readings keep their raw rows
    if wm.store_for(settings).clock_ahead(t):  # METER-CLOCK-JUMP-2810: the age of what is kept is not known
        return {"skipped": "clock"}
    raw_before = t - int(vals["water.raw_retention_days"]) * 86400
    intervals_before = t - int(int(vals["water.interval_retention_months"]) * 30.44 * 86400)
    intervals_before -= intervals_before % st.BUCKET_S
    today = st.local_date(t, tz)
    years = int(vals["water.daily_retention_years"])
    try:
        daily_before = today.replace(year=today.year - years)
    except ValueError:  # 29 February
        daily_before = today.replace(year=today.year - years, day=28)
    removed = wm.store_for(settings).prune(raw_before=raw_before, intervals_before=intervals_before, daily_before=daily_before, keep_intervals=keeps,
                                           keep_readings=manual)
    spec = ws.SPECS[ws.ALERT_LOG_RETENTION]  # a restored archive's value is taken as stored: the range still holds here
    alerts_before = iso_from_epoch(t - min(int(spec.maximum or 3650), max(int(spec.minimum or 30), int(vals[ws.ALERT_LOG_RETENTION]))) * 86400)
    return {"removed": removed, "raw_before": raw_before, "intervals_before": intervals_before, "daily_before": daily_before.isoformat(), "kept_drafts": len(keeps),
            "kept_manual": len(manual), "alerts_removed": prune_alert_log(db, alerts_before), "alerts_before": alerts_before}


ALERT_PRUNE_BATCH = 2000


def prune_alert_log(db: Database, before_iso: str) -> int:
    """UTIL-FOLLOWUPS-2580 (review CU2-27 b): remove the alert-log rows that CLOSED before `before_iso` (`water.alert_log_retention_days`).
    An open row is never removed, whatever its age (it is the live state of a meter). The check runs on a read connection; the write lock
    is taken only when a row is due, in batches, so the hourly job never holds it long."""
    with db.connection(mode="read", label="water.alerts.retention.read") as conn:
        try:
            due = conn.execute("SELECT 1 FROM water_alert_events WHERE closed_at IS NOT NULL AND closed_at < ? LIMIT 1", (before_iso,)).fetchone()
        except sqlite3.OperationalError:  # before the alert tables exist
            return 0
    if not due:
        return 0
    total = 0
    while True:
        with db.connection(label="water.alerts.retention") as conn:
            n = conn.execute("""DELETE FROM water_alert_events WHERE id IN (SELECT id FROM water_alert_events
                                WHERE closed_at IS NOT NULL AND closed_at < ? LIMIT ?)""", (before_iso, ALERT_PRUNE_BATCH)).rowcount
        total += n
        if n < ALERT_PRUNE_BATCH:
            return total


def _draft_keeps(conn: Any, tz: Any) -> list[tuple[str, int, int]]:
    """(meter id, start, end) of every open DRAFT water bill (FIX-UTIL-A-2570, review CU2-27 a; electricity's energy_sampler._draft_keeps):
    the quarter-hours a draft will be issued from are never pruned under it. [] before the billing tables exist."""
    out: list[tuple[str, int, int]] = []
    try:
        rows = conn.execute("""SELECT am.meter_id, b.period_start, b.period_end FROM water_bills b JOIN water_account_meters am ON am.account_id = b.account_id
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


def janitor(db: Database, settings: Settings, now: float | None = None) -> dict[str, Any] | None:
    """Called by main.janitor_tick every 30 s; the retention once an hour (nothing while the module is off)."""
    t = now if now is not None else time.time()
    if t - _LAST["retention"] < RETENTION_EVERY_S:
        return None
    _LAST["retention"] = t
    return retention(db, settings, t)


def _reset_for_tests() -> None:
    """Test seam: puts the module-level tables back to what a freshly started process has (smplwise.test_reset; product code never calls it)."""
    _LAST.update(retention=0.0)


register_reset(__name__, ("_LAST",), _reset_for_tests)  # SINGLETONS-REST-2480: module-level tables (tests/test_singletons_registered.py)
