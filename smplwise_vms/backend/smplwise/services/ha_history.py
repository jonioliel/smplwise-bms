"""Local history of Home Assistant entity states (T041): every state the VMS learns of (the snapshot at connect and
each state_changed) is kept with HA's change time and the VMS receipt time, for a bounded retention. The historical
map asks "what was the state at t": known only when a recorded state covers t — either the next recorded change
comes after t, or t is within the forward-fill bound of the last confirmation. Before the history began, or when
nothing bounds the gap, the answer is unknown with the reason, never the last value dressed up as current.

HISTORY-SIZE-2790 - the one exception to "every state": the numbers of a connected electricity meter (its counter and its measurements,
`energy_meters` / `energy_meter_sensors`). A hundred meters change more than a thousand sensors at every reading, their history is kept
whole in files of their own (`energy.db`, `measure.db`), and no bill reads this table. Here such a sensor keeps the LAST value of every
hour, or of every five minutes when it was ever placed on a map (the map at an instant then shows a value at most five minutes old, with
its time). Kept always: the first value, the newest one, every state that is no number (unavailable, unknown), the last number before it
and the first one after it - so an outage has its real length. `record` replaces the newest row instead of adding one. What older versions
stored stays until it is RETENTION_DAYS old."""
from __future__ import annotations

import datetime as dt
import math
import sqlite3
from typing import Any

from .. import old_rows
from ..db import Database, now_iso
from .timeutil import iso_utc, parse_utc

RETENTION_DAYS = 30
FORWARD_FILL_MAX_S = 24 * 3600
METER_STEP_MIN = 60     # minutes; a divisor of 60
METER_MAP_STEP_MIN = 5  # the same for a sensor that stands, or once stood, on a map
ROW_BYTES = 205         # one row with its part of the two indexes, measured (scripts/measure_ha_history.py)


def _norm(value: str | None) -> str | None:
    if not value:
        return None
    try:
        return iso_utc(parse_utc(value))
    except (ValueError, TypeError):
        return None


def _is_number(state: Any) -> bool:
    try:
        return math.isfinite(float(state))
    except (TypeError, ValueError):
        return False


def replaced(before: Any, state: Any, at: str, following: Any, following_at: str, minutes: int) -> bool:
    """The rule for a number of a meter: does the following change take the place of this one? When both are in the same step of the clock and
    the change before this one is a number too (else this one tells when an outage ended)."""
    return (at[:13] == following_at[:13] and int(at[14:16]) // minutes == int(following_at[14:16]) // minutes
            and _is_number(before) and _is_number(state) and _is_number(following))


def meter_step(conn: sqlite3.Connection, entity_id: str) -> int | None:
    """How many minutes one row of this entity stands for; None = every change is kept (all but the numbers of a connected meter). The
    sensor that tells when a meter was read is no measurement, and the sensors of a removed meter have no other history."""
    if not conn.execute("""SELECT EXISTS (SELECT 1 FROM energy_meter_sensors s JOIN energy_meters m ON m.id = s.meter_id
                                          WHERE s.source_ref = ? AND s.role <> 'diagnostics' AND m.status <> 'retired')
                               OR EXISTS (SELECT 1 FROM energy_meters WHERE source_ref = ? AND status <> 'retired')""", (entity_id, entity_id)).fetchone()[0]:
        return None
    placed = conn.execute("SELECT EXISTS (SELECT 1 FROM map_anchors WHERE resource_type = 'ha_entity' AND resource_id = ?)", (entity_id,)).fetchone()[0]
    return METER_MAP_STEP_MIN if placed else METER_STEP_MIN


def record(conn: sqlite3.Connection, st: dict[str, Any]) -> bool:
    """Store one HA state object if it is new for the entity (same change time = already known). Returns True when stored."""
    eid = st.get("entity_id")
    if not eid:
        return False
    changed = _norm(st.get("last_changed")) or now_iso()
    state = st.get("state")
    rows = conn.execute("SELECT id, state, changed_at FROM ha_state_history WHERE entity_id = ? ORDER BY changed_at DESC, id DESC LIMIT 2", (eid,)).fetchall()
    if rows and rows[0]["changed_at"] == changed and rows[0]["state"] == state:
        return False
    if len(rows) == 2 and rows[0]["changed_at"] <= changed:
        change = (rows[1]["state"], rows[0]["state"], rows[0]["changed_at"], state, changed)
        if replaced(*change, METER_STEP_MIN):  # the lookup below is only for a number that changed twice within an hour
            step = meter_step(conn, eid)
            if step and replaced(*change, step):
                conn.execute("UPDATE ha_state_history SET state = ?, changed_at = ?, recorded_at = ? WHERE id = ?", (state, changed, now_iso(), rows[0]["id"]))
                return True
    conn.execute("INSERT INTO ha_state_history(entity_id, state, changed_at, recorded_at) VALUES (?, ?, ?, ?)", (eid, st.get("state"), changed, now_iso()))
    return True


def coverage(conn: sqlite3.Connection) -> dict[str, Any]:
    row = conn.execute("SELECT MIN(recorded_at) AS first, MAX(recorded_at) AS last, COUNT(*) AS n FROM ha_state_history").fetchone()
    return {"from": row["first"], "to": row["last"], "rows": row["n"], "retention_days": RETENTION_DAYS, "forward_fill_max_s": FORWARD_FILL_MAX_S}


def state_at(conn: sqlite3.Connection, entity_ids: list[str], at_iso: str) -> dict[str, dict[str, Any]]:
    """Per entity: {state, changed_at, known, reason}. `state` is the last recorded state before t even when unknown
    (as last_known), so a screen can say "last seen X at Y" without pretending it still holds."""
    out: dict[str, dict[str, Any]] = {}
    first = conn.execute("SELECT MIN(recorded_at) FROM ha_state_history").fetchone()[0]
    t = parse_utc(at_iso)
    for eid in entity_ids:
        if not first or at_iso < first:
            out[eid] = {"state": None, "changed_at": None, "known": False, "reason": "לפני תחילת ההיסטוריה המקומית"}
            continue
        row = conn.execute("SELECT state, changed_at, recorded_at FROM ha_state_history WHERE entity_id = ? AND changed_at <= ? ORDER BY changed_at DESC, id DESC LIMIT 1", (eid, at_iso)).fetchone()
        if not row:
            out[eid] = {"state": None, "changed_at": None, "known": False, "reason": "לא נרשם מצב לישות לפני הרגע הזה"}
            continue
        nxt = conn.execute("SELECT changed_at FROM ha_state_history WHERE entity_id = ? AND changed_at > ? ORDER BY changed_at ASC LIMIT 1", (eid, at_iso)).fetchone()
        confirmed = max(parse_utc(row["changed_at"]), parse_utc(row["recorded_at"]))
        if nxt is not None:
            known, reason = True, None  # the next recorded change bounds this state: it held at t
        elif (t - confirmed).total_seconds() <= FORWARD_FILL_MAX_S:
            known, reason = True, None
        else:
            known, reason = False, "המצב האחרון שנרשם ישן מ־24 שעות ואין שינוי מאוחר יותר שתוחם אותו; לא ממלאים קדימה ללא גבול"
        out[eid] = {"state": row["state"], "changed_at": row["changed_at"], "known": known, "reason": reason}
    for v in out.values():
        v.setdefault("source", "vms")
    return out


RECORDER_WINDOW_H = 24


def recorder_state_at(entity_ids: list[str], at_iso: str, *, fetch: Any | None = None) -> dict[str, dict[str, Any]]:
    """S2 (0.1.73): the state each entity had at t according to the Home Assistant recorder (a secondary source, used
    only when the local history does not know). One GET /api/history/period over the 24 h before t; the last change
    before t wins. Any failure returns {} - the map then says "unknown" as before."""
    import datetime as dt

    from ..config import load_settings
    from .ha_client import _headers, _rest_base, configured

    t = parse_utc(at_iso)
    start = (t - dt.timedelta(hours=RECORDER_WINDOW_H)).strftime("%Y-%m-%dT%H:%M:%S+00:00")
    end = t.strftime("%Y-%m-%dT%H:%M:%S+00:00")
    try:
        if fetch is None:
            settings = load_settings()
            if not configured(settings):
                return {}
            import httpx

            with httpx.Client(timeout=15) as c:
                r = c.get(f"{_rest_base(settings)}/history/period/{start}", params={"filter_entity_id": ",".join(entity_ids), "end_time": end, "minimal_response": "", "no_attributes": ""}, headers=_headers(settings))
            if r.status_code != 200:
                return {}
            data = r.json()
        else:
            data = fetch(entity_ids, start, end)
    except Exception:  # noqa: BLE001 - a secondary source never breaks the map
        return {}
    out: dict[str, dict[str, Any]] = {}
    for series in data or []:
        if not series:
            continue
        eid = series[0].get("entity_id")
        if not eid:
            continue
        last = None
        for item in series:
            changed = item.get("last_changed") or item.get("last_updated")
            if changed and changed[:19] <= at_iso[:19]:
                last = item
        if last is not None:
            out[eid] = {"state": last.get("state"), "changed_at": (last.get("last_changed") or "")[:19] + "Z" if last.get("last_changed") else None, "known": True, "reason": None, "source": "ha_recorder"}
    return out


# ---------------------------------------------------------------- CR-TIMESCRUB101: gaps of the history and the presence retention

GAP_MIN_S = 60  # a silence of the sync longer than this is a gap (the same bound as device_activity's connect note)
PRESENCE_CLASSES = ("motion", "occupancy", "presence", "moving")  # keep in step with frontend/src/map/room-state.ts PRESENCE_CLASSES
PRESENCE_RETENTION_DEFAULT = 7
PRESENCE_RETENTION_RANGE = (1, 30)


def note_connect_gap(db: Database, previous_seen: str | None, now: str | None = None) -> bool:
    """The HA sync (re)connected: when the last state the mirror saw is older than GAP_MIN_S, the stretch since then was not
    recorded - a gap row. Returns True when one was written. Never raises (the sync must not fail on its bookkeeping)."""
    if not previous_seen:
        return False
    try:
        now = now or now_iso()
        start = iso_utc(parse_utc(previous_seen))
        if (parse_utc(now) - parse_utc(start)).total_seconds() <= GAP_MIN_S:
            return False
        with db.connection(durable=False) as conn:
            conn.execute("INSERT INTO ha_state_history_gaps(from_utc, to_utc, reason) VALUES (?, ?, 'disconnected')", (start, now))
        return True
    except Exception:  # noqa: BLE001 - a database before the migration, a bad stamp: no gap row, the sync goes on
        return False


def gaps(conn: sqlite3.Connection, lo: str, hi: str) -> list[dict[str, Any]]:
    """The recorded gaps that overlap lo..hi (ISO UTC), oldest first. [] on a database before the gap table."""
    try:
        rows = conn.execute("SELECT from_utc, to_utc, reason FROM ha_state_history_gaps WHERE to_utc >= ? AND from_utc <= ? ORDER BY from_utc", (lo, hi)).fetchall()
    except sqlite3.OperationalError:
        return []
    return [{"from": r["from_utc"], "to": r["to_utc"], "reason": r["reason"]} for r in rows]


def presence_retention_days(conn: sqlite3.Connection) -> int:
    from ..db import get_setting

    lo, hi = PRESENCE_RETENTION_RANGE
    try:
        return max(lo, min(hi, int(get_setting(conn, "history.presence_retention_days") or PRESENCE_RETENTION_DEFAULT)))
    except (TypeError, ValueError):
        return PRESENCE_RETENTION_DEFAULT


PRUNE_PARTS = 10  # of 100 rows a pass (old_rows): 107 meters wrote 642 rows in 30 s before HISTORY-SIZE-2790


def _before(days: int) -> str:
    return (dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=days)).strftime("%Y-%m-%dT%H:%M:%SZ")


def prune_presence(db: Database, days: int) -> int:
    """CR-TIMESCRUB101 section 7(b): the past of presence sensors (binary sensors of a presence class) is kept `days` only - it can only
    SHORTEN the general retention, never lengthen it."""
    days = max(PRESENCE_RETENTION_RANGE[0], min(RETENTION_DAYS, days))
    marks = ",".join("?" * len(PRESENCE_CLASSES))
    return old_rows.delete(db, "ha_state_history", "recorded_at", _before(days), near="entity_id", parts=PRUNE_PARTS, label="history.prune.presence", args=tuple(PRESENCE_CLASSES),
                           also=f"entity_id IN (SELECT entity_id FROM ha_entities WHERE domain = 'binary_sensor' AND device_class IN ({marks}))")[0]


def prune_db(db: Database, days: int = RETENTION_DAYS) -> int:
    """The housekeeping step (every 30 s): of what is older than `days`, up to PRUNE_PARTS short transactions (old_rows). Returns the number
    removed."""
    from ..db import get_setting

    n = old_rows.delete(db, "ha_state_history", "recorded_at", _before(days), near="entity_id", parts=PRUNE_PARTS, label="history.prune")[0]
    old_rows.delete(db, "ha_state_history_gaps", "to_utc", _before(days), label="history.prune.gaps")
    with db.connection(mode="read", label="history.prune.look") as conn:
        # owner question 2 of CR-TIMESCRUB101 is open: until it is answered the shorter presence retention applies only while the
        # time scrub is on (deleting history is not undone; the recommendation "always" waits for the owner's word)
        presence = presence_retention_days(conn) if str(get_setting(conn, "history.timescrub") or "false") == "true" else None
    return n if presence is None else n + prune_presence(db, presence)


def meters_estimate(conn: sqlite3.Connection) -> dict[str, int]:
    """What the numbers of the connected meters come to in this table once RETENTION_DAYS are full, for a page that shows the volume."""
    steps = [step for r in conn.execute("SELECT source_ref FROM energy_meter_sensors UNION SELECT source_ref FROM energy_meters").fetchall()
             if (step := meter_step(conn, r[0]))]
    rows = sum(RETENTION_DAYS * 24 * 60 // step for step in steps)
    return {"days": RETENTION_DAYS, "sensors": len(steps), "rows": rows, "bytes": rows * ROW_BYTES}
