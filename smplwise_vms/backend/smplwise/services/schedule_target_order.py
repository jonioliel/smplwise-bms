"""SCHEDULE-AREA-TARGET-2850: the order of time. When the slots of a schedule start, and which devices a later start has taken over.

A run of a schedule on a place takes time, and one that was missed is made up for up to ten minutes later. Meanwhile another slot, another schedule on a
place, or a schedule of a device itself may ask something else of the same devices. The one that starts later is what the person wants now, so an
earlier run leaves those devices alone: when it begins, and again before each of its parts."""
from __future__ import annotations

import datetime as dt
import json
import sqlite3
from collections.abc import Iterable
from typing import Any, NamedTuple

from . import ha_history
from . import schedule_model as model
from . import schedule_view as view
from . import schedules as store
from .timeutil import UTC, parse_utc, zone

SUN_SOON_S = 300        # a sun time is computed from the next sunrise / sunset, so today's is off by a minute or two
SAME_START_S = 900      # two computations of one sun start are this close at most; a fixed hour is the same to the second
NEAR_S = 60             # how far the sign of a start may be from it
GONE_S = 120            # the list is read again this long, at most, after the connection is back
SAID_WITHIN_S = 3600    # a gap is acted on this long after it ended: a schedule that was enabled later has no missed hours


class Due(NamedTuple):
    slot: int
    start: dt.datetime
    stop: dt.datetime | None
    sun: str  # the sun time as it is written in the schedule; "" for a fixed hour
    track: bool

    @property
    def end(self) -> dt.datetime:
        """When the component is done with the slot: a minute after the start of one that has no end."""
        return self.stop or self.start + dt.timedelta(seconds=60)

    @property
    def near(self) -> dt.timedelta:
        return dt.timedelta(seconds=SUN_SOON_S if self.sun else NEAR_S)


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
            out.append(Due(s["index"], at(begin), None if end is None else at(end, 1 if end <= begin else 0), "" if s["start"]["kind"] == "fixed" else str(s["start"]["raw"]), bool(s["track"])))
    return out


def ran(conn: sqlite3.Connection, target_id: str, due: Due) -> bool:
    """Whether this start was written down. A fixed hour is itself only, so one that was moved by a few minutes is another start. A sun time is computed again
    each time, so a close one is the same - when the schedule still says the same sun time."""
    if not due.sun:
        return conn.execute("SELECT 1 FROM schedule_target_runs WHERE target_id = ? AND slot = ? AND started_at = ? AND detail_json NOT LIKE '%\"manual\": true%'",
                            (target_id, due.slot, store._iso(due.start))).fetchone() is not None
    near = dt.timedelta(seconds=SAME_START_S)
    rows = conn.execute("SELECT detail_json FROM schedule_target_runs WHERE target_id = ? AND slot = ? AND started_at BETWEEN ? AND ?",
                        (target_id, due.slot, store._iso(due.start - near), store._iso(due.start + near))).fetchall()
    return any(d.get("sun") == due.sun and not d.get("manual") for d in (json.loads(r["detail_json"] or "{}") for r in rows))


# ---------------------------------------------------------------- the signs that a slot did start

def away(conn: sqlite3.Connection, due: Due, now: dt.datetime) -> tuple[str, str] | None:
    """From when to when Arx did not listen, if it did not listen at this hour."""
    at = store._iso(due.start)
    last = max(((g["from"], g["to"]) for g in ha_history.gaps(conn, at, at)), key=lambda g: g[1], default=None)
    return last if last and now - parse_utc(last[1]) <= dt.timedelta(seconds=SAID_WITHIN_S) else None


def seen(conn: sqlite3.Connection, schedule_id: str, due: Due) -> str | None:
    """The result of the run the mirror saw at this start."""
    r = conn.execute("SELECT result FROM schedule_runs WHERE schedule_id = ? AND via = 'component' AND (slot_index IS NULL OR slot_index = ?) AND started_at BETWEEN ? AND ?",
                     (schedule_id, due.slot, store._iso(due.start - due.near), store._iso(due.start + due.near))).fetchone()
    return r["result"] if r is not None else None


def switch(conn: sqlite3.Connection, entity_id: str | None) -> tuple[str, dt.datetime] | None:
    """The switch of a schedule: its state, and since when."""
    r = conn.execute("SELECT state, last_changed FROM ha_entities WHERE entity_id = ? AND removed_at IS NULL", (entity_id or "",)).fetchone()
    try:
        return (str(r["state"]), parse_utc(r["last_changed"])) if r is not None and r["last_changed"] else None
    except ValueError:
        return None


def started(conn: sqlite3.Connection, core: dict[str, Any], due: Due) -> bool:
    """Whether the component did start the slot, by what was mirrored: the run that was seen, or the schedule's switch - `triggered` since the start,
    or back `on` since the end of the slot; `off` since then for a schedule that turns itself off after it ran."""
    result = seen(conn, core["id"], due)
    if result is not None:
        return result != "skipped"
    now = switch(conn, core["entity_id"])
    if now is None:
        return False
    if now[0] == "triggered":
        return abs(now[1] - due.start) <= due.near
    return now[0] == ("off" if core["repeat"] == "pause" else "on") and abs(now[1] - due.end) <= due.near


# ---------------------------------------------------------------- a schedule that runs once and is not there any more

def once(conn: sqlite3.Connection, core: dict[str, Any], left: dict[str, Any], due: Due, gap: tuple[str, str] | None) -> str | None:
    """A schedule that runs once was deleted (`single`) or turned off (`pause`), and its slot has no run. "started": the component did it after the slot, so the
    slot did start. "unsure": it happened while Arx did not listen, and a person who did it cannot be told from the component. None: nothing was missed, or a
    person stopped it through Arx."""
    at = parse_utc(left["at"])
    last = conn.execute("SELECT op FROM schedule_ops WHERE schedule_id = ? AND op IN ('delete', 'disable', 'keep_disabled', 'enable') AND status != 'failed' ORDER BY requested_at DESC, rowid DESC LIMIT 1",
                        (core["id"],)).fetchone()
    if last is not None and last["op"] != "enable":
        return None
    result = seen(conn, core["id"], due)
    if result is not None or started(conn, core, due):
        return None if result == "skipped" else "started"
    if at < due.start:
        return None  # it was gone before this hour, so nothing could start in it: a later disconnection at the same hour says nothing more
    # read from the whole list right after the connection was back: when it happened is not known
    blind = left["listed"] and bool(ha_history.gaps(conn, store._iso(at - dt.timedelta(seconds=GONE_S)), left["at"]))
    if not blind and abs(at - due.end) <= due.near:
        return "started"
    now = switch(conn, core["entity_id"]) if core["repeat"] == "pause" else None
    if now is not None and now[0] == "off" and now[1] < due.start:
        return None  # it was off before its hour
    return "unsure" if gap else None


# ---------------------------------------------------------------- what a later start took over

def later(conn: sqlite3.Connection, start: str, ids: Iterable[str]) -> set[str]:
    """The devices among `ids` that something which started after `start` acts for: a run of a schedule on a place that was written down, or a slot of a schedule
    that names the device. (A run-once schedule of a device that is not in the component any more is not known.)"""
    left = set(ids)
    out: set[str] = set()
    for r in conn.execute("SELECT detail_json FROM schedule_target_runs WHERE started_at > ? AND slot >= 0 AND result IN ('sent', 'nothing')", (start,)).fetchall():
        d = json.loads(r["detail_json"] or "{}")
        unfit = {e for e, x in (d.get("climate") or {}).items() if x.get("mode") is False}  # it did nothing to these
        out |= left.intersection(d.get("asked") or [] if d.get("manual") else d.get("members") or []) - unfit
    after, now = parse_utc(start), store.MIRROR.now()
    ctx: view.Ctx | None = None
    for row in store.cache_rows(conn) if after < now else ():
        if out >= left:
            break
        item = store.item_of(row)
        core = model.normalize(item)
        named = {s["index"]: left.intersection(a["entity_id"] for a in s["actions"] if a["entity_id"]) for s in core["slots"]}
        if not any(named.values()):
            continue
        ctx = ctx or view.Ctx(conn, None)
        for due in starts(ctx, core, now):
            if after < due.start <= now and named.get(due.slot) and _acted(conn, item, core, due, now):
                out |= named[due.slot]
        for r in conn.execute("SELECT slot_index FROM schedule_runs WHERE schedule_id = ? AND via = 'run_now' AND result != 'skipped' AND started_at > ?", (core["id"], start)).fetchall():
            out |= named.get(r["slot_index"] if r["slot_index"] is not None else 0) or set()
    return out


def _acted(conn: sqlite3.Connection, item: dict[str, Any], core: dict[str, Any], due: Due, now: dt.datetime) -> bool:
    """Whether a slot of a schedule of devices acted, as far as it can be known: the component runs it by itself, also while Arx does not listen."""
    result = seen(conn, core["id"], due)
    if result is not None:
        return result != "skipped"
    if not core["enabled"] or store.MIRROR._conditions_fail(conn, item, due.slot, tracked=True):
        return False
    return model.resolve_days(core["weekdays"]) is not None or away(conn, due, now) is not None
