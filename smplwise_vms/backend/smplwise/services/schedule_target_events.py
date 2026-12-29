"""SCHEDULE-AREA-TARGET-2850: a slot of a schedule on a place acts.

The scheduler component runs the slot's one action, the bridge's service `run_target`, and that service only fires `smplwise_arx_schedule_target`
with the target's id. Anyone on the home platform can fire an event, so the id proves nothing: Arx acts only when the target is the one a mirrored,
enabled schedule holds now, and one of its slots is due. Then services/schedule_targets.py opens the place, checks the rights of whoever chose it
for every device, and sends.

`janitor` looks for the slots whose message never came. Either Arx did not listen at the hour (a gap that ha_sync wrote when it connected again), or
the mirrored switch of the schedule says that the component did start the slot; without one of them nothing is assumed. Back up to LATE_S after the
hour it still acts, later it says that it did not.

The key of a run is the planned start of its slot: a second message about the same start - the component starts a slot again when the home
platform restarts in the middle of it - is not a second run."""
from __future__ import annotations

import datetime as dt
import logging
import sqlite3
import threading
from collections import deque
from concurrent.futures import ThreadPoolExecutor
from typing import Any, NamedTuple

from ..audit import audit
from ..db import Database, new_id
from ..test_reset import register_reset
from . import ha_history, notify_sources, schedule_target_send
from . import schedule_model as model
from . import schedule_targets as targets
from . import schedule_view as view
from . import schedules as store
from .timeutil import UTC, parse_utc, zone

log = logging.getLogger("smplwise.schedule_targets")

EVENT_TYPE = "smplwise_arx_schedule_target"
LATE_S = 600            # owner's answer: up to ten minutes late, then not at all
GRACE_S = 120           # how long a message may take, with the wait for another group action
SETTLE_S = 60           # after the connection is back: the states and the schedules are read again first
SAID_WITHIN_S = 3600    # a gap is acted on this long after it ended: a schedule that was enabled later has no missed hours
SOON_S = 5              # clocks
SUN_SOON_S = 300        # a sun time is computed from the next sunrise / sunset, so today's is off by a minute or two
SAME_START_S = 900      # two computations of one planned start are this close at most
MAX_REFUSAL_AUDITS_PER_HOUR = 60

DISPATCH: Any = None  # tests: a callable(run) executing inline
_POOL: ThreadPoolExecutor | None = None
_LOCK = threading.Lock()
_BUSY: set[str] = set()  # targets a worker is on
_REFUSALS: deque[dt.datetime] = deque()


class Due(NamedTuple):
    slot: int
    start: dt.datetime
    stop: dt.datetime | None
    sun: bool
    track: bool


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

def starts(ctx: view.Ctx, core: dict[str, Any], now: dt.datetime) -> list[Due]:
    """The planned starts of yesterday and today. The `workday` / `weekend` days are the component's to decide: they count as every day here."""
    days = model.resolve_days(core["weekdays"])
    tz = zone(ctx.tz_name)
    today = now.astimezone(tz).date()
    first, last = model._date(core.get("start_date")), model._date(core.get("end_date"))
    out = []
    for day in (today - dt.timedelta(days=1), today):
        if (first and day < first) or (last and day > last) or (days is not None and model._PY_WEEKDAY_TO_TOKEN[day.weekday()] not in days):
            continue
        midnight = dt.datetime.combine(day, dt.time(), tzinfo=tz)

        def at(secs: int, extra: int = 0) -> dt.datetime:
            wall = midnight.replace(tzinfo=None) + dt.timedelta(seconds=secs, days=extra)  # noqa: B023 - used inside this step only
            return wall.replace(tzinfo=tz).astimezone(UTC)

        for s in core["slots"]:
            begin = model.slot_seconds(s["start"], ctx.sun_seconds())
            if begin is None:
                continue
            end = model.slot_seconds(s["stop"], ctx.sun_seconds()) if s["stop"] else None
            out.append(Due(s["index"], at(begin), None if end is None else at(end, 1 if end <= begin else 0), s["start"]["kind"] != "fixed", bool(s["track"])))
    return out


def _ran(conn: sqlite3.Connection, target_id: str, due: Due) -> bool:
    near = dt.timedelta(seconds=SAME_START_S)
    return conn.execute("SELECT 1 FROM schedule_target_runs WHERE target_id = ? AND slot = ? AND started_at BETWEEN ? AND ? AND detail_json NOT LIKE '%\"manual\": true%'",
                        (target_id, due.slot, store._iso(due.start - near), store._iso(due.start + near))).fetchone() is not None


def _open(due: Due, now: dt.datetime) -> bool:
    """Whether a message that comes now can be about this start."""
    return due.start - dt.timedelta(seconds=SUN_SOON_S if due.sun else SOON_S) <= now < max(due.stop or due.start, due.start + dt.timedelta(seconds=LATE_S))


def _pick(conn: sqlite3.Connection, target_id: str, dues: list[Due], now: dt.datetime) -> tuple[Due | None, str]:
    live = [d for d in dues if _open(d, now)]
    fresh = [d for d in live if not _ran(conn, target_id, d)]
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
        due, why = (None, found) if isinstance(found, str) else _pick(conn, target_id, starts(found[0], found[2], now), now)
    if due is None:
        if why != "again":
            _refused(db, target_id, why)
        return why
    if not due.track and (now - due.start).total_seconds() > LATE_S:
        return _not_done(db, target_id, due, "late")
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


def _act(db: Database, settings: Any, target_id: str, due: Due) -> str:
    with _LOCK:
        if target_id in _BUSY:
            return "again"
        _BUSY.add(target_id)
    try:
        done = targets.attempt(db, settings, target_id, due.slot, store._iso(due.start))
    finally:
        with _LOCK:
            _BUSY.discard(target_id)
    if done.result not in ("again", "unknown", "unread", "failed"):  # (unread: `janitor` tries again)
        _tell(db, target_id, due)
    return done.result


def _not_done(db: Database, target_id: str, due: Due, result: str, away: tuple[str, str] | None = None) -> str:
    if not targets.note_not_done(db, target_id, due.slot, store._iso(due.start), result, away):
        return "again"
    _tell(db, target_id, due)
    return result


def _tell(db: Database, target_id: str, due: Due) -> None:
    with db.connection(label="schedule target notice") as conn:
        r = conn.execute("SELECT * FROM schedule_target_runs WHERE target_id = ? AND slot = ? AND started_at = ?", (target_id, due.slot, store._iso(due.start))).fetchone()
        t = targets.load(conn, target_id)
        row = store.cache_row(conn, t.schedule_id) if t is not None and t.schedule_id else None
        if r is not None and t is not None and row is not None:
            notify_sources.on_schedule_place_run(conn, str(t.schedule_id), str(model.normalize(store.item_of(row)).get("name") or ""), r, t.saved_by)


# ---------------------------------------------------------------- the message that did not come

def _started(conn: sqlite3.Connection, schedule_id: str, entity_id: str | None, due: Due) -> bool:
    """Whether the component did start the slot, by what was mirrored: the run that was seen, or the schedule's switch - `triggered` since the start,
    or back `on` since the end of the slot (a minute after the start when it has none)."""
    near = dt.timedelta(seconds=SUN_SOON_S if due.sun else 60)
    seen = conn.execute("SELECT result FROM schedule_runs WHERE schedule_id = ? AND via = 'component' AND (slot_index IS NULL OR slot_index = ?) AND started_at BETWEEN ? AND ?",
                        (schedule_id, due.slot, store._iso(due.start - near), store._iso(due.start + near))).fetchone()
    if seen is not None:
        return seen["result"] != "skipped"
    sw = conn.execute("SELECT state, last_changed FROM ha_entities WHERE entity_id = ? AND removed_at IS NULL", (entity_id or "",)).fetchone()
    try:
        changed = parse_utc(sw["last_changed"]) if sw is not None and sw["last_changed"] else None
    except ValueError:
        changed = None
    if changed is None:
        return False
    if sw["state"] == "triggered":
        return abs(changed - due.start) <= near
    return sw["state"] == "on" and abs(changed - (due.stop or due.start + dt.timedelta(seconds=60))) <= near


def _away(conn: sqlite3.Connection, due: Due, now: dt.datetime) -> tuple[str, str] | None:
    """From when to when Arx did not listen, if it did not listen at this hour."""
    at = store._iso(due.start)
    last = max(((g["from"], g["to"]) for g in ha_history.gaps(conn, at, at)), key=lambda g: g[1], default=None)
    return last if last and now - parse_utc(last[1]) <= dt.timedelta(seconds=SAID_WITHIN_S) else None


def _logged(db: Database, schedule_id: str, due: Due, now: dt.datetime) -> None:
    """The row of this start in the runs of all the schedules, which the component's own `triggered` writes when it is heard. `settle_runs` ends it. One that
    was written when the switch was read again, in the middle of the slot, is moved to the hour."""
    at = store._iso(due.start)
    with db.connection(label="schedule target run row") as conn:
        r = conn.execute("SELECT id, result FROM schedule_runs WHERE schedule_id = ? AND via = 'component' AND (slot_index IS NULL OR slot_index = ?) AND started_at BETWEEN ? AND ? "
                         "ORDER BY started_at LIMIT 1", (schedule_id, due.slot, store._iso(due.start - dt.timedelta(seconds=SUN_SOON_S)), store._iso(now))).fetchone()
        if r is None:
            conn.execute("INSERT INTO schedule_runs(id, schedule_id, slot_index, started_at, result, via) VALUES (?, ?, ?, ?, 'pending', 'component')", (f"r{new_id()}"[:15], schedule_id, due.slot, at))
        elif r["result"] == "pending":
            conn.execute("UPDATE schedule_runs SET started_at = ? WHERE id = ?", (at, r["id"]))


def janitor(db: Database, settings: Any) -> int:
    """Every pass of the janitor: the slots that started and have no run. Returns how many were taken up."""
    if store.MIRROR.db is None:
        return 0
    schedule_target_send.close_interrupted(db)
    now = store.MIRROR.now()
    found: list[tuple[str, str, Due, bool, tuple[str, str] | None]] = []
    with db.connection(mode="read", label="schedule targets due") as conn:
        if not store.feature_on(conn):
            return 0
        ctx = view.Ctx(conn, None)
        for row in conn.execute("SELECT * FROM schedule_cache WHERE schedule_id IN (SELECT schedule_id FROM schedule_targets WHERE schedule_id IS NOT NULL)").fetchall():
            item = store.item_of(row)
            core = model.normalize(item)
            t = targets.load(conn, model.target_id(core) or "")
            if t is None or t.schedule_id != core["id"] or not core["enabled"]:
                continue
            known = model.resolve_days(core["weekdays"]) is not None
            for due in starts(ctx, core, now):
                end = max(due.stop or due.start, due.start + dt.timedelta(seconds=60))
                if not (due.start + dt.timedelta(seconds=GRACE_S) <= now < end + dt.timedelta(hours=24)) or store._iso(due.start) < t.saved_at or _ran(conn, t.id, due):
                    continue
                away = _away(conn, due, now) if known else None
                back = parse_utc(away[1]) if away else None
                if back is not None and now < back + dt.timedelta(seconds=SETTLE_S):
                    continue
                if (back is not None or _started(conn, core["id"], core["entity_id"], due)) and not store.MIRROR._conditions_fail(conn, item, due.slot, tracked=True):
                    found.append((t.id, core["id"], due, ((back or now) - due.start).total_seconds() > LATE_S or (now - due.start).total_seconds() > LATE_S + 2 * SETTLE_S, away))
    for tid, sid, due, too_late, away in found:
        _logged(db, sid, due, now)
        if too_late:
            _not_done(db, tid, due, "late", away)
        else:
            _submit(lambda tid=tid, due=due: _act(db, settings, tid, due))
    return len(found)
