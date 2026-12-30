"""SCHEDULE-AREA-TARGET-2850: a slot of a schedule on a place acts.

The scheduler component runs the slot's one action, the bridge's service `run_target`, and that service only fires `smplwise_arx_schedule_target`
with the target's id. Anyone on the home platform can fire an event, so the id proves nothing: Arx acts only when the target is the one a mirrored,
enabled schedule holds now, and one of its slots is due. Then services/schedule_targets.py opens the place, checks the rights of whoever chose it
for every device, and sends.

`janitor` looks for the slots whose message never came. Either Arx did not listen at the hour (a gap that ha_sync wrote when it connected again), or
the mirrored switch of the schedule says that the component did start the slot; without one of them nothing is assumed. Back up to LATE_S after the
hour it still acts, later it says that it did not. What was missed is made up for by the order of the hours, one after another, and never for a device
that a later start acts for (services/schedule_target_order.py). A schedule that runs once and is not there any more is judged by what it was, and one
that a person stopped through Arx is never made up for.

The key of a run is the planned start of its slot: a second message about the same start - the component starts a slot again when the home
platform restarts in the middle of it - is not a second run."""
from __future__ import annotations

import datetime as dt
import json
import logging
import sqlite3
import threading
from collections import deque
from collections.abc import Iterable
from concurrent.futures import ThreadPoolExecutor
from typing import Any, NamedTuple

from ..audit import audit
from ..db import Database, new_id
from ..test_reset import register_reset
from . import notify_sources, schedule_target_send
from . import schedule_model as model
from . import schedule_target_order as order
from . import schedule_targets as targets
from . import schedule_view as view
from . import schedules as store
from .schedule_target_order import Due
from .timeutil import parse_utc

log = logging.getLogger("smplwise.schedule_targets")

EVENT_TYPE = "smplwise_arx_schedule_target"
LATE_S = 600            # owner's answer: up to ten minutes late, then not at all
GRACE_S = 120           # how long a message may take, with the wait for another group action
SETTLE_S = 60           # after the connection is back: the states and the schedules are read again first
SOON_S = 5              # clocks
MAX_REFUSAL_AUDITS_PER_HOUR = 60

DISPATCH: Any = None  # tests: a callable(run) executing inline
_POOL: ThreadPoolExecutor | None = None
_LOCK = threading.Lock()
_BUSY: set[str] = set()  # targets a worker is on; SWEEP: one makes up for what was missed
SWEEP = "*"
_REFUSALS: deque[dt.datetime] = deque()


def _reset() -> None:
    with _LOCK:
        _BUSY.clear()
        _REFUSALS.clear()


register_reset(__name__, ("_BUSY", "_REFUSALS"), _reset)


def _submit(run: Any) -> None:
    global _POOL
    if DISPATCH is not None:
        DISPATCH(run)
        return
    with _LOCK:
        if _POOL is None:
            _POOL = ThreadPoolExecutor(max_workers=4, thread_name_prefix="schedule-target")  # one that waits for another group action does not hold the rest
    _POOL.submit(run)


# ---------------------------------------------------------------- which slot

def _open(due: Due, now: dt.datetime) -> bool:
    """Whether a message that comes now can be about this start."""
    return due.start - dt.timedelta(seconds=order.SUN_SOON_S if due.sun else SOON_S) <= now < max(due.stop or due.start, due.start + dt.timedelta(seconds=LATE_S))


def _pick(conn: sqlite3.Connection, target_id: str, dues: list[Due], now: dt.datetime) -> tuple[Due | None, str]:
    live = [d for d in dues if _open(d, now)]
    fresh = [d for d in live if not order.ran(conn, target_id, d)]
    if not fresh:
        return None, "again" if live else "no_slot"
    begun = [d for d in fresh if d.start <= now]
    return (max(begun, key=lambda d: d.start) if begun else min(fresh, key=lambda d: d.start)), ""


def _in_use(conn: sqlite3.Connection, target_id: str) -> tuple[view.Ctx, dict[str, Any], dict[str, Any]] | str:
    """The schedule that holds this target now, or why there is none."""
    t = targets.load(conn, target_id)
    if t is None:
        return "unknown_target"
    row = store.cache_row(conn, t.schedule_id) if t.schedule_id else None
    if row is None:
        return "no_schedule"
    ctx = view.Ctx(conn, None)
    item = store.item_of(row)
    core = view.core_of(ctx, item)
    if core.get("target") is None or core["target"].id != t.id:
        return "not_in_use"
    return (ctx, item, core) if core["enabled"] else "disabled"


# ---------------------------------------------------------------- the message

def on_event(db: Database | None, settings: Any, frame: Any) -> None:
    """A frame of the subscription (services/ha_sync.py): one short string is taken from it, and it is judged on a worker thread."""
    event = frame.get("event") if isinstance(frame, dict) else None
    if db is None or not isinstance(event, dict) or event.get("event_type") != EVENT_TYPE:
        return
    data = event.get("data") if isinstance(event.get("data"), dict) else {}
    tid = data.get("target_id")
    if not isinstance(tid, str) or not model.TARGET_ID.fullmatch(tid):
        return
    came = store.MIRROR.now()

    def run() -> None:
        try:
            handle(db, settings, tid, came)
        except Exception:  # noqa: BLE001
            log.exception("a schedule on a place could not be handled")

    _submit(run)


def handle(db: Database, settings: Any, target_id: str, now: dt.datetime) -> str:
    """Act on a message that came at `now`. Returns the run's result, or why there is no run."""
    with db.connection(mode="read", label="schedule target event") as conn:
        found = _in_use(conn, target_id) if store.feature_on(conn) else "off"
        due, why = (None, found) if isinstance(found, str) else _pick(conn, target_id, order.starts(found[0], found[2], now), now)
        saved = _saved_at(conn, found[2]) if due is not None else ""
    if due is None:
        if why != "again":
            _refused(db, target_id, why)
        return why
    if not due.track and (now - due.start).total_seconds() > LATE_S:  # the component starts a slot in its middle when a schedule is saved: its hour was not missed
        return _not_done(db, target_id, due, "before_save" if store._iso(due.start) < saved else "late")
    return _act(db, settings, target_id, due)


def _refused(db: Database, target_id: str, why: str) -> None:
    now = store.MIRROR.now()
    with _LOCK:
        while _REFUSALS and now - _REFUSALS[0] > dt.timedelta(hours=1):
            _REFUSALS.popleft()
        if len(_REFUSALS) >= MAX_REFUSAL_AUDITS_PER_HOUR:
            return
        _REFUSALS.append(now)
    with db.connection(label="schedule target refused") as conn:
        audit(conn, actor=None, action="schedule.target_run", decision="denied", resource_type="schedule_target", resource_id=target_id, reason=why)


def _saved_at(conn: sqlite3.Connection, core: dict[str, Any]) -> str:
    """When the schedule was last saved: the place, or anything else of it."""
    r = conn.execute("SELECT updated_at FROM schedule_meta WHERE schedule_id = ?", (core["id"],)).fetchone()
    return max(core["target"].saved_at, (r["updated_at"] if r is not None else None) or "")


def _act(db: Database, settings: Any, target_id: str, due: Due, coming: Iterable[tuple[str, int]] = ()) -> str:
    with _LOCK:
        if target_id in _BUSY:
            return "again"
        _BUSY.add(target_id)
    try:
        done = targets.attempt(db, settings, target_id, due.slot, store._iso(due.start), sun=due.sun, coming=coming)
    finally:
        with _LOCK:
            _BUSY.discard(target_id)
    if done.result not in ("again", "unknown", "unread", "failed"):  # (unread: `janitor` tries again)
        _tell(db, target_id, due)
    return done.result


def _not_done(db: Database, target_id: str, due: Due, result: str, away: tuple[str, str] | None = None) -> str:
    if not targets.note_not_done(db, target_id, due.slot, store._iso(due.start), result, away, due.sun):
        return "again"
    _tell(db, target_id, due)
    return result


def _tell(db: Database, target_id: str, due: Due) -> None:
    with db.connection(label="schedule target notice") as conn:
        r = conn.execute("SELECT * FROM schedule_target_runs WHERE target_id = ? AND slot = ? AND started_at = ?", (target_id, due.slot, store._iso(due.start))).fetchone()
        t = targets.load(conn, target_id)
        if r is not None and t is not None and t.schedule_id:
            notify_sources.on_schedule_place_run(conn, t.schedule_id, targets.name_of(conn, t.schedule_id), r, t.saved_by)


# ---------------------------------------------------------------- the message that did not come

def _logged(db: Database, schedule_id: str, due: Due, now: dt.datetime) -> None:
    """The row of this start in the runs of all the schedules, which the component's own `triggered` writes when it is heard. `settle_runs` ends it. One that
    was written when the switch was read again, in the middle of the slot, is moved to the hour."""
    at = store._iso(due.start)
    with db.connection(label="schedule target run row") as conn:
        r = conn.execute("SELECT id, result FROM schedule_runs WHERE schedule_id = ? AND via = 'component' AND (slot_index IS NULL OR slot_index = ?) AND started_at BETWEEN ? AND ? "
                         "ORDER BY started_at LIMIT 1", (schedule_id, due.slot, store._iso(due.start - dt.timedelta(seconds=order.SUN_SOON_S if due.sun else SOON_S)), store._iso(now))).fetchone()
        if r is None:
            conn.execute("INSERT INTO schedule_runs(id, schedule_id, slot_index, started_at, result, via) VALUES (?, ?, ?, ?, 'pending', 'component')", (f"r{new_id()}"[:15], schedule_id, due.slot, at))
        elif r["result"] == "pending":
            conn.execute("UPDATE schedule_runs SET started_at = ? WHERE id = ?", (at, r["id"]))


class Missed(NamedTuple):
    """A start that has no run. `result`: "" to act now, None when only the devices it will act for matter, else what is written."""
    target: str
    schedule: str
    due: Due
    result: str | None
    away: tuple[str, str] | None


def _missed(conn: sqlite3.Connection, ctx: view.Ctx, t: targets.Target, item: dict[str, Any], core: dict[str, Any], now: dt.datetime, left: dict[str, Any] | None = None) -> list[Missed]:
    """The starts of one schedule that have no run. `left`: it runs once and is gone or was turned off."""
    known = model.resolve_days(core["weekdays"]) is not None
    r = conn.execute("SELECT updated_at FROM schedule_meta WHERE schedule_id = ?", (core["id"],)).fetchone()
    edited = parse_utc(r["updated_at"]) if left is None and r is not None and r["updated_at"] else None
    out = []
    for due in order.starts(ctx, core, now):
        if not (due.start <= now < max(due.end, due.start + dt.timedelta(seconds=60)) + dt.timedelta(hours=24)) or store._iso(due.start) < t.saved_at or order.ran(conn, t.id, due):
            continue
        away = order.away(conn, due, now) if known else None
        back = parse_utc(away[1]) if away else None
        soon = now < due.start + dt.timedelta(seconds=GRACE_S) or (back is not None and now < back + dt.timedelta(seconds=SETTLE_S))
        # it was saved again after a pass had the time to see this start, so the hour is a new one and not a missed one
        if edited is not None and edited > max(back or due.start, due.start + dt.timedelta(seconds=GRACE_S)) + dt.timedelta(seconds=2 * SETTLE_S):
            continue
        missed = order.once(conn, core, left, due, away) if left is not None else soon or back is not None or order.started(conn, core, due)
        if not missed or store.MIRROR._conditions_fail(conn, item, due.slot, tracked=True):
            continue
        late = ((back or now) - due.start).total_seconds() > LATE_S or (now - due.start).total_seconds() > LATE_S + 2 * SETTLE_S
        out.append(Missed(t.id, core["id"], due, None if soon else "late" if late else "", away))
    return out


def _unknown(conn: sqlite3.Connection) -> list[tuple[str, str, str]]:
    """The enabled schedules that hold a target which is not theirs here, and nobody was told: (schedule, name, target id)."""
    out = []
    for row in conn.execute("SELECT * FROM schedule_cache WHERE enabled = 1 AND item_json LIKE '%target_id%'").fetchall():
        core = model.normalize(store.item_of(row))
        tid = model.target_id(core)
        if tid and targets.held_by(conn, core) is None and not conn.execute("SELECT 1 FROM schedule_target_runs WHERE target_id = ? AND slot = ? AND schedule_id = ?", (tid, targets.TOLD, core["id"])).fetchone():
            out.append((core["id"], str(core.get("name") or ""), tid))
    return out


def janitor(db: Database, settings: Any) -> int:
    """Every pass of the janitor: the slots that started and have no run, and the schedules whose place is not known. Returns how many were taken up."""
    if store.MIRROR.db is None:
        return 0
    schedule_target_send.close_interrupted(db)
    now = store.MIRROR.now()
    found: list[Missed] = []
    with db.connection(mode="read", label="schedule targets due") as conn:
        if not store.feature_on(conn):
            return 0
        ctx = view.Ctx(conn, None)
        unknown = _unknown(conn)
        for row in conn.execute("SELECT * FROM schedule_cache WHERE enabled = 1 AND schedule_id IN (SELECT schedule_id FROM schedule_targets WHERE schedule_id IS NOT NULL)").fetchall():
            item = store.item_of(row)
            core = model.normalize(item)
            t = targets.held_by(conn, core)
            if t is not None and t.schedule_id is not None:
                found += _missed(conn, ctx, t, item, core, now)
        for r in conn.execute("SELECT id, left_json FROM schedule_targets WHERE left_json IS NOT NULL").fetchall():
            left = json.loads(r["left_json"])
            core = model.normalize(left["item"])
            t = targets.held_by(conn, core)
            if t is not None and t.id == r["id"]:
                found += _missed(conn, ctx, t, left["item"], core, now, left)
    for sid, name, tid in unknown:
        with db.connection(label="schedule target unknown") as conn:
            if targets.note_told(conn, tid, sid, store._iso(now)):
                notify_sources.on_schedule_place_unknown(conn, sid, name, tid)
    found.sort(key=lambda m: m.due.start)
    taken = [m for m in found if m.result is not None]
    with _LOCK:
        if not taken or SWEEP in _BUSY:  # the pass before this one is still at it
            return 0
        _BUSY.add(SWEEP)
    try:
        _submit(lambda: _make_up(db, settings, found, now))
    except BaseException:
        with _LOCK:
            _BUSY.discard(SWEEP)
        raise
    return len(taken)


def _stopped(conn: sqlite3.Connection, m: Missed) -> bool:
    """Whether a person deleted the schedule or turned it off through Arx since it was found: the ones before it took their time."""
    row = store.cache_row(conn, m.schedule)
    if row is not None and row["enabled"]:  # what was asked before the hour did not hold: it was turned on again since
        return conn.execute("SELECT 1 FROM schedule_ops WHERE schedule_id = ? AND op IN ('delete', 'disable') AND status != 'failed' AND requested_at >= ?",
                            (m.schedule, store._iso(m.due.start))).fetchone() is not None
    return order.stopped(conn, m.schedule, m.due) or bool((targets.left(conn, m.schedule) or {}).get("stopped"))


def _held(conn: sqlite3.Connection, m: Missed) -> bool:
    """Whether the schedule still acts on this place: it may have been given another one since, or have been turned off outside Arx. One that runs once is off or
    gone after its hour, and is judged by what it was then."""
    found = _in_use(conn, m.target)
    if not isinstance(found, str):
        return True
    left = targets.left(conn, m.schedule) if found in ("disabled", "no_schedule") else None
    return left is not None and model.target_id(model.normalize(left["item"])) == m.target


def _make_up(db: Database, settings: Any, found: list[Missed], now: dt.datetime) -> None:
    """One after another, by the hour: each knows what comes after it."""
    try:
        for i, m in enumerate(found):
            if m.result is None:
                continue
            try:
                with db.connection(mode="read", label="schedule target stopped") as conn:
                    if _stopped(conn, m) or not _held(conn, m):
                        continue
                _logged(db, m.schedule, m.due, now)
                result = m.result or ("late" if (store.MIRROR.now() - m.due.start).total_seconds() > LATE_S + 3 * SETTLE_S else "")  # the ones before it took long
                if result:
                    _not_done(db, m.target, m.due, result, m.away)
                else:
                    _act(db, settings, m.target, m.due, [(n.target, n.due.slot) for n in found[i + 1:] if n.due.start > m.due.start and not n.result])
            except Exception:  # noqa: BLE001 - the next one is not held up
                log.exception("a missed start of a schedule on a place could not be handled")
    finally:
        with _LOCK:
            _BUSY.discard(SWEEP)
