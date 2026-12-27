"""METER-CONTROL-SERVER-2780: the look at the meters every five minutes - keeps their history (services/meter_history.py) and their alerts
(services/meter_alerts.py).

It runs in the electricity sampler's thread, after the minute's counters are stored (services/energy_sampler.beat), so there is no second
thread and no second connection, and whatever happens here never costs a counter reading. Everything is read from the state mirror; nothing is
asked of the meters or of their gateway. While the infrastructure is disconnected nothing is stored and nothing is judged: a mirror nobody
refreshes says nothing about the meters."""
from __future__ import annotations

import logging
import sqlite3
import time
from typing import Any

from ..config import Settings
from ..db import Database
from ..test_reset import register_reset
from . import energy_meters as em
from . import energy_settings as es
from . import energy_store as st
from . import ha_sync
from . import meter_alerts as ma
from . import meter_history as mh
from . import meter_measurements as mm
from .background_jobs import JOBS
from . import meter_tree
from .energy_provider import EnergyProvider

log = logging.getLogger("smplwise.energy")

EVERY_S = 300
_LAST: dict[str, int] = {}  # database file -> the last five minutes that were looked at


def tick(db: Database, settings: Settings, now: float | None = None) -> dict[str, Any]:
    """Called every minute: a look at the first minute of every five."""
    t = time.time() if now is None else now
    turn = int(t) // EVERY_S
    if _LAST.get(str(db.path)) == turn:
        return {"skipped": "not_yet"}
    _LAST[str(db.path)] = turn
    return run(db, settings, t)


def run(db: Database, settings: Settings, now: float | None = None) -> dict[str, Any]:
    """One look: read every meter once, store what is new, begin and end alerts."""
    t = time.time() if now is None else now
    if not ha_sync.connected():
        return {"skipped": "disconnected"}
    with db.connection(mode="read", label="energy.watch.read") as conn:
        try:
            standing = ma.standing(conn)
        except sqlite3.OperationalError:  # before the migration
            return {"skipped": "no_schema"}
        rows = em.list_rows(conn)
        if not rows and not standing:
            JOBS.only(ma.JOB, [])
            return {"skipped": "no_meters"}
        active = {r["id"] for r in rows if r["status"] == "active"}
        limits = ma.Limits.of(es.values(conn))
        states = EnergyProvider(conn, st.store_for(settings), now=t).statuses([r["id"] for r in rows])
        items = mm.of_meters(conn, rows, mh.NoPlaces(), states={i: s.state for i, s in states.items()}, general=limits.silent_after, now=t)
        tree = meter_tree.load(conn, [r["id"] for r in rows])
    out: dict[str, Any] = {"meters": len(active), "stored": 0}
    failed: Exception | None = None
    try:
        if (readings := mh.rows_of([i for i in items if i["meter_id"] in active], t)) and (store := mh.opened(settings)) is not None:
            out["stored"] = store.add(readings)
            store.roll(t)
    except (sqlite3.Error, OSError) as exc:  # a full disk costs the chart, never the alerts
        failed = exc
    shown = {i["meter_id"]: ma.Shown(i, t) for i in items}
    loads = ma.loads_of(shown, tree)  # with the paused meters that are still read, as on the page: they are in the sums, and are neither judged nor kept
    begins, ends = ma.changes(str(db.path), standing, rows, states, ma.verdicts_of(shown, active, loads, limits), limits, t)
    ma.write(db, begins, ends, {r["id"]: r["display_name"] for r in rows}, t)
    out.update(began=len(begins), ended=len(ends))
    if failed is not None:
        raise failed
    return out


def retention(db: Database, settings: Settings, now: float | None = None) -> dict[str, Any]:
    """Delete the readings, the hours and the ended alerts that are past their time (hourly, from energy_sampler.janitor)."""
    t = time.time() if now is None else now
    with db.connection(mode="read", label="energy.watch.retention") as conn:
        vals = es.values(conn)
    out: dict[str, Any] = {"alerts": ma.prune(db, t - vals["energy.alert_keep_months"] * es.DAYS_PER_MONTH * 86400)}
    try:
        if (store := mh.existing(settings)) is not None:
            store.roll(t)
            out |= store.prune(detail_before=int(t - vals["energy.measure_detail_days"] * 86400), hours_before=int(t - vals["energy.measure_summary_months"] * es.DAYS_PER_MONTH * 86400))
    except (sqlite3.Error, OSError):  # the alerts were cleaned whatever happens to the file
        log.warning("the history of the electricity meters could not be cleaned", exc_info=True)
    return out


def _reset_for_tests() -> None:
    """Test seam: the module as a freshly started process has it (smplwise.test_reset; product code never calls it)."""
    _LAST.clear()


register_reset(__name__, ("_LAST",), _reset_for_tests)
