"""TENANTS-COMMITTEE-SCHEDULES-2740: the rules of a schedule value exposed to a building's committee, and the change rows (design
docs/changes/CR-TENANTS-1B-2740.md sections 5.3, 5.5, 5.6, 6 and 7; change note docs/changes/TENANTS-COMMITTEE-SCHEDULES-2740.md).

WHY THIS FILE IS SMALL AND PURE. The residents' gate may import only a short list of the tenants package (the import allow-list test).
This module is on that list, so it holds only what both sides share and nothing that reaches a schedule, an identity or a router: the
value kinds and their bound / step rules, the item and change rows (read, write, the forward-only state moves), the daily cap, the
undo window and the executor's wake-up hook. Carrying a change out is the operator-side executor's (services/committee_schedules.py,
deliberately OUTSIDE this package so no gate module can import it): the gate routes write a `queued` (or `waiting_approval`) row here and
call `wake(db)`; whatever executor registered itself then runs after the gate's transaction closed. Nothing here talks to Home Assistant.

Values are whole minutes: a clock time is minutes after midnight (0..1439; a stop of 1440 is the end of the day, stored by the schedule
as "00:00:00"), a duration is minutes (1..1440). A bound is [value_min, value_max] with a step counted from value_min."""
from __future__ import annotations

import datetime as dt
import json
import sqlite3
import threading
from typing import Any, Callable

from ...db import new_id, now_iso
from . import activity
from . import settings_doc as sd

FIELDS: tuple[str, ...] = ("start", "stop", "duration")
KIND_OF: dict[str, str] = {"start": "time", "stop": "time", "duration": "duration"}
STEPS: tuple[int, ...] = (1, 5, 10, 15, 30, 60)
ITEM_STATES: tuple[str, ...] = ("active", "paused", "needs_exposure", "withdrawn")
LIVE_ITEM_STATES: tuple[str, ...] = ("active", "paused", "needs_exposure")
CHANGE_STATES: tuple[str, ...] = ("queued", "waiting_approval", "applying", "applied", "declined", "failed", "undone", "expired", "withdrawn",
                                  "unknown")
OPEN_STATES: tuple[str, ...] = ("queued", "waiting_approval", "applying", "unknown")
FORWARD: dict[str, frozenset[str]] = {  # = the migration's trigger (a test compares them)
    "queued": frozenset({"waiting_approval", "applying", "failed", "expired", "withdrawn"}),
    "waiting_approval": frozenset({"applying", "declined", "expired", "withdrawn"}),
    "applying": frozenset({"applied", "failed", "unknown"}),
    "unknown": frozenset({"applied", "failed"}),
    "applied": frozenset({"undone"}),
}
# why a change waits for a manager / why it failed / why an item needs re-exposure / why a manager declined (closed words)
WAIT_REASONS: tuple[str, ...] = ("sensitive", "approval_mode", "step_up", "disabled")  # disabled: review F3 (never on standing authority)
FAIL_REASONS: tuple[str, ...] = ("seat_lost", "item_paused", "item_gone", "needs_exposure", "authority_lost", "changed_outside", "value_moved",
                                 "out_of_bound", "off_step", "limited", "refused", "unavailable", "not_applied", "invalid",
                                 "left_enabled")  # left_enabled: rows UNKNOWN-2750 / LEFT-ENABLED-2750 (a disabled schedule left enabled)
BROKEN_REASONS: tuple[str, ...] = ("schedule_gone", "changed_outside", "authority_lost", "not_understood", "forbidden_class", "restore",
                                   "outcome_unclear", "left_enabled")  # left_enabled: review F3 (a disabled schedule stayed enabled)
DECLINE_REASONS: tuple[str, ...] = ("not_now", "out_of_policy", "safety", "other")
NAME_MAX = 60
WAIT_EXPIRE_HOURS = 24  # a request nobody approved within a day expires (a stale value is never applied days later)
APPLYING_STALE_S = 600  # a change left `applying` (the process stopped mid-call) is settled by a read, never sent again
# review F7 (question 7 = b): after the update path broke without an answer, a read that still shows the OLD value does not settle the
# change for this long after it was handed over (`sent_at`) - the component may apply it late; the janitor reads again. Never resent.
UNKNOWN_HOLD_S = 180

# the clock of this module's decisions (the daily cap, the undo window, the expiry); tests replace it
CLOCK: Callable[[], dt.datetime] = lambda: dt.datetime.now(dt.timezone.utc)


def now() -> dt.datetime:
    return CLOCK()


def iso(t: dt.datetime) -> str:
    return t.astimezone(dt.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def parse(value: str | None) -> dt.datetime | None:
    if not value:
        return None
    try:
        return dt.datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None


# ---------------------------------------------------------------- values

def kind_of(field: str) -> str:
    return KIND_OF[field]


def hhmm(minutes: int) -> str:
    """A value as the committee reads it: a time "HH:MM" (1440 = "24:00", the end of the day) or a duration "H:MM"."""
    return f"{minutes // 60:02d}:{minutes % 60:02d}"


def value_range(field: str) -> tuple[int, int]:
    """The widest bound a field may have: a start 0..1439, a stop 1..1440, a duration 1..1440."""
    return (0, 1439) if field == "start" else (1, 1440)


def bound_problem(field: str, lo: int, hi: int, step: int, current: int) -> str | None:
    """Why a bound cannot be exposed as asked (None = fine): the field's range, the step from the closed list, lo <= hi, both ends on the
    step from lo, and the current value inside the bound and on its step (exposing never changes the value)."""
    if field not in FIELDS:
        return "field"
    rlo, rhi = value_range(field)
    if step not in STEPS:
        return "step"
    if not (rlo <= lo <= hi <= rhi):
        return "range"
    if (hi - lo) % step:
        return "step"
    if hi == lo:
        return "range"
    if not (lo <= current <= hi) or (current - lo) % step:
        return "current_outside"
    return None


def value_problem(item: dict[str, Any], to: Any) -> str | None:
    """Why `to` cannot be asked for this item (None = fine): an integer inside the bound and on its step."""
    if isinstance(to, bool) or not isinstance(to, int):
        return "invalid"
    if not (item["value_min"] <= to <= item["value_max"]):
        return "out_of_bound"
    if (to - item["value_min"]) % item["step"]:
        return "off_step"
    return None


# ---------------------------------------------------------------- rows

def get_item(conn: sqlite3.Connection, item_id: str) -> dict[str, Any] | None:
    row = conn.execute("SELECT * FROM tenant_committee_items WHERE id = ?", (item_id,)).fetchone()
    return dict(row) if row else None


def live_item_of_schedule(conn: sqlite3.Connection, schedule_id: str) -> dict[str, Any] | None:
    row = conn.execute("SELECT * FROM tenant_committee_items WHERE schedule_id = ? AND state != 'withdrawn'", (schedule_id,)).fetchone()
    return dict(row) if row else None


def items(conn: sqlite3.Connection, building_id: str, states: tuple[str, ...] = LIVE_ITEM_STATES) -> list[dict[str, Any]]:
    marks = ",".join("?" * len(states))
    return [dict(r) for r in conn.execute(f"SELECT * FROM tenant_committee_items WHERE building_id = ? AND state IN ({marks}) "
                                          f"ORDER BY name_he, id", (building_id, *states)).fetchall()]


def get_change(conn: sqlite3.Connection, change_id: str) -> dict[str, Any] | None:
    row = conn.execute("SELECT * FROM tenant_committee_changes WHERE id = ?", (change_id,)).fetchone()
    return dict(row) if row else None


def open_change(conn: sqlite3.Connection, item_id: str) -> dict[str, Any] | None:
    marks = ",".join("?" * len(OPEN_STATES))
    row = conn.execute(f"SELECT * FROM tenant_committee_changes WHERE item_id = ? AND state IN ({marks}) ORDER BY requested_at DESC, id DESC LIMIT 1",
                       (item_id, *OPEN_STATES)).fetchone()
    return dict(row) if row else None


def last_change(conn: sqlite3.Connection, item_id: str) -> dict[str, Any] | None:
    row = conn.execute("SELECT * FROM tenant_committee_changes WHERE item_id = ? ORDER BY requested_at DESC, rowid DESC LIMIT 1", (item_id,)).fetchone()
    return dict(row) if row else None


def undo_hours(conn: sqlite3.Connection) -> int:
    return int(sd.effective(conn, "committee.undo_hours"))


def undoable(conn: sqlite3.Connection, item: dict[str, Any]) -> dict[str, Any] | None:
    """The change an undo would reverse now, or None: the item's last applied change (a change, never an undo of one), applied inside the
    undo window, whose value is still the item's current value, with no other request open on the item."""
    if open_change(conn, item["id"]) is not None:
        return None
    row = conn.execute("SELECT * FROM tenant_committee_changes WHERE item_id = ? AND state IN ('applied', 'undone') ORDER BY applied_at DESC, rowid DESC LIMIT 1",
                       (item["id"],)).fetchone()
    if row is None or row["kind"] != "change" or row["state"] != "applied":
        return None
    applied = parse(row["applied_at"])
    if applied is None or now() - applied > dt.timedelta(hours=undo_hours(conn)):
        return None
    if row["value_to"] != item["value"]:
        return None
    return dict(row)


def changes_today(conn: sqlite3.Connection, item_id: str, exclude: str | None = None) -> int:
    """Committee changes of this item asked in the last 24 hours (an undo is not counted; a declined, withdrawn or expired request is)."""
    since = iso(now() - dt.timedelta(hours=24))
    return int(conn.execute("SELECT COUNT(*) FROM tenant_committee_changes WHERE item_id = ? AND kind = 'change' AND by_kind = 'member' "
                            "AND requested_at >= ? AND id != ?", (item_id, since, exclude or "")).fetchone()[0])


def per_day(conn: sqlite3.Connection) -> int:
    return int(sd.effective(conn, "committee.schedules_per_day"))


def schedules_mode(conn: sqlite3.Connection, building_id: str) -> str:
    return str(sd.effective(conn, "committee.schedules", building_id))


def first_state(conn: sqlite3.Connection, item: dict[str, Any]) -> tuple[str, str | None]:
    """Where a new request starts: `waiting_approval` (with why) for a sensitive item or a building in `approval` mode, else `queued`."""
    if item["sensitive"]:
        return "waiting_approval", "sensitive"
    if schedules_mode(conn, item["building_id"]) == "approval":
        return "waiting_approval", "approval_mode"
    return "queued", None


def record_change(conn: sqlite3.Connection, item: dict[str, Any], *, kind: str, value_from: int, value_to: int, state: str,
                  wait_reason: str | None, member_id: str | None = None, device_id: str | None = None, by_user: str | None = None,
                  undo_of: str | None = None) -> dict[str, Any]:
    stamp = iso(now())
    row = {"id": new_id(), "item_id": item["id"], "building_id": item["building_id"], "kind": kind, "undo_of": undo_of,
           "by_kind": "member" if member_id else "user", "member_id": member_id, "device_id": device_id, "by_user": by_user,
           "value_from": value_from, "value_to": value_to, "state": state, "wait_reason": wait_reason, "requested_at": stamp, "updated_at": stamp}
    conn.execute("INSERT INTO tenant_committee_changes(id, item_id, building_id, kind, undo_of, by_kind, member_id, device_id, by_user, value_from, "
                 "value_to, state, wait_reason, requested_at, updated_at) VALUES (:id, :item_id, :building_id, :kind, :undo_of, :by_kind, :member_id, "
                 ":device_id, :by_user, :value_from, :value_to, :state, :wait_reason, :requested_at, :updated_at)", row)
    return get_change(conn, row["id"]) or row


def move(conn: sqlite3.Connection, change_id: str, from_state: str, to_state: str, **cols: Any) -> bool:
    """Move a change forward from `from_state` (False when it is no longer there: another path moved it first)."""
    if to_state not in FORWARD.get(from_state, frozenset()):
        raise ValueError(f"{from_state} -> {to_state}")
    sets = ", ".join(f"{k} = ?" for k in cols)
    sql = f"UPDATE tenant_committee_changes SET state = ?, updated_at = ?{', ' + sets if sets else ''} WHERE id = ? AND state = ?"
    cur = conn.execute(sql, (to_state, now_iso(), *cols.values(), change_id, from_state))
    return cur.rowcount == 1


# the log row of a request the system closed
CLOSED_ACTION: dict[str, str] = {"failed": "committee.change_failed", "expired": "committee.change_expired"}


def close(conn: sqlite3.Connection, change_id: str, from_state: str, reason: str, **cols: Any) -> str | None:
    """End a request that will not be carried out, with the reason: `failed`, or `expired` when it still waited for a manager - nobody tried
    it, and the forward-only rule (FORWARD, the trigger of migration 0258) never moves a waiting request to `failed` (REVIEW-FIX-2760,
    finding 1; a restore closes them the same way). Returns the state it ended in; None when it was no longer in `from_state`."""
    to = "expired" if from_state == "waiting_approval" else "failed"
    return to if move(conn, change_id, from_state, to, reason=reason, **cols) else None


def set_item(conn: sqlite3.Connection, item_id: str, **cols: Any) -> None:
    sets = ", ".join(f"{k} = ?" for k in cols)
    conn.execute(f"UPDATE tenant_committee_items SET {sets}, updated_at = ?, revision = revision + 1 WHERE id = ?", (*cols.values(), now_iso(), item_id))


def break_item(conn: sqlite3.Connection, item: dict[str, Any], reason: str, actor: activity.Actor) -> None:
    """The item stops (needs re-exposure by a system administrator) and every open request of it is closed (`close`) - with the log row."""
    if reason not in BROKEN_REASONS:
        raise ValueError(reason)
    if item["state"] == "withdrawn":
        return
    if item["state"] != "needs_exposure":
        set_item(conn, item["id"], state="needs_exposure", broken_reason=reason, updated_by=actor.ref or actor.kind)
        activity.record(conn, action="committee.item_broken", actor=actor, building_id=item["building_id"],
                        detail={"item": item["id"], "reason": reason})
    for ch in conn.execute("SELECT id, state FROM tenant_committee_changes WHERE item_id = ? AND state IN ('queued', 'waiting_approval')",
                           (item["id"],)).fetchall():
        if (to := close(conn, ch["id"], ch["state"], "needs_exposure")) is not None:
            activity.record(conn, action=CLOSED_ACTION[to], actor=actor, building_id=item["building_id"],
                            detail={"item": item["id"], "change": ch["id"], "reason": "needs_exposure"})


def limited(conn: sqlite3.Connection, item: dict[str, Any], kind: str, actor: activity.Actor) -> None:
    """One `committee.limited` row per item, kind and day (attempts outside the bound or over the daily cap), like the limiter's rows."""
    since = iso(dt.datetime.now(dt.timezone.utc) - dt.timedelta(hours=24))  # the activity row's own clock (db.now_iso)
    marker = json.dumps({"item": item["id"], "kind": kind}, separators=(",", ":"))[1:-1]
    seen = conn.execute("SELECT 1 FROM tenant_activity WHERE action = 'committee.limited' AND building_id = ? AND at >= ? AND detail_json LIKE ? LIMIT 1",
                        (item["building_id"], since, f"%{marker}%")).fetchone()
    if seen is None:
        activity.record(conn, action="committee.limited", actor=actor, building_id=item["building_id"], detail={"item": item["id"], "kind": kind})


# ---------------------------------------------------------------- after a restore (backup_lists.after_restore)

def after_restore(conn: sqlite3.Connection) -> dict[str, int]:
    """A schedule id from one installation proves nothing in another, and the archive may be older than the schedule: every live item
    needs re-exposure and every open request expires (security review F5 F1 of row SCREEN). Returns {items, changes}."""
    if conn.execute("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'tenant_committee_items'").fetchone() is None:
        return {"items": 0, "changes": 0}
    actor = activity.Actor("system", "restore")
    changes = 0
    for ch in conn.execute("SELECT id, state, item_id, building_id FROM tenant_committee_changes WHERE state IN ('queued', 'waiting_approval')").fetchall():
        if move(conn, ch["id"], ch["state"], "expired", reason="needs_exposure"):
            changes += 1
            activity.record(conn, action="committee.change_expired", actor=actor, building_id=ch["building_id"],
                            detail={"item": ch["item_id"], "change": ch["id"], "reason": "restore"})
    n = 0
    for it in conn.execute("SELECT * FROM tenant_committee_items WHERE state IN ('active', 'paused')").fetchall():
        break_item(conn, dict(it), "restore", actor)
        n += 1
    return {"items": n, "changes": changes}


# ---------------------------------------------------------------- the executor's wake-up (registered by services/committee_schedules)

_WAKE: list[Callable[[Any], None]] = []
_WAKE_LOCK = threading.Lock()


def register_wake(fn: Callable[[Any], None]) -> None:
    with _WAKE_LOCK:
        _WAKE[:] = [fn]


def wake(db: Any) -> None:
    """Called by a gate route AFTER its transaction closed: the executor takes the queued rows (a missing executor leaves them queued;
    the janitor's pass takes them later). Never raises into the gate's answer."""
    with _WAKE_LOCK:
        fns = list(_WAKE)
    for fn in fns:
        try:
            fn(db)
        except Exception:  # noqa: BLE001 - the gate already answered 202; the janitor's pass is the safety net
            import logging

            logging.getLogger("smplwise.tenants.committee_items").exception("the committee executor did not start")
