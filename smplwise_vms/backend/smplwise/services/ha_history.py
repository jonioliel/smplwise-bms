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
and the first one after it - so an outage has its real length. `record` replaces the newest row instead of adding one; `thin_meters`
brings what older versions stored to the same rows, a little at each housekeeping pass, and `give_back` returns the space to the disk."""
from __future__ import annotations

import datetime as dt
import json
import logging
import math
import sqlite3
import time
from typing import Any

from ..db import Database, now_iso
from ..test_reset import register_reset
from .janitors import Every
from .timeutil import iso_utc, parse_utc, site_zone

log = logging.getLogger("smplwise.ha")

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


def prune_presence(conn: sqlite3.Connection, days: int) -> int:
    """CR-TIMESCRUB101 section 7(b): the past of presence sensors (binary sensors of a presence class) is kept `days` only - it can only
    SHORTEN the general retention, never lengthen it."""
    days = max(PRESENCE_RETENTION_RANGE[0], min(RETENTION_DAYS, days))
    cutoff = (dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=days)).strftime("%Y-%m-%dT%H:%M:%SZ")
    marks = ",".join("?" * len(PRESENCE_CLASSES))
    return conn.execute(
        f"DELETE FROM ha_state_history WHERE recorded_at < ? AND entity_id IN (SELECT entity_id FROM ha_entities WHERE domain = 'binary_sensor' AND device_class IN ({marks}))",
        (cutoff, *PRESENCE_CLASSES)).rowcount


def prune(conn: sqlite3.Connection, days: int = RETENTION_DAYS) -> int:
    cutoff = (dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=days)).strftime("%Y-%m-%dT%H:%M:%SZ")
    n = conn.execute("DELETE FROM ha_state_history WHERE recorded_at < ?", (cutoff,)).rowcount
    try:
        conn.execute("DELETE FROM ha_state_history_gaps WHERE to_utc < ?", (cutoff,))
    except sqlite3.OperationalError:  # a database before the gap table
        pass
    from ..db import get_setting

    if str(get_setting(conn, "history.timescrub") or "false") == "true":
        # owner question 2 of CR-TIMESCRUB101 is open: until it is answered the shorter presence retention applies only while the
        # time scrub is on (deleting history is not undone; the recommendation "always" waits for the owner's word)
        n += prune_presence(conn, presence_retention_days(conn))
    return n


def prune_db(db: Database, days: int = RETENTION_DAYS) -> int:
    with db.connection() as conn:
        return prune(conn, days)


# ---------------------------------------------------------------- HISTORY-SIZE-2790: what older versions stored of the meters, and its space

THIN_ROWS = 10_000      # rows looked at in one part, in the order they were stored: what is deleted together lies together in the file
THIN_BUDGET_S = 1.0     # of every housekeeping pass (30 s)
SPACE_HOURS = range(2, 4)            # local time; the platform's automatic backup copies the file later in the night
SPACE_MIN_BYTES = 64 * 1024 * 1024   # less than this, or than this part of the file, is left for the rows to come
SPACE_MIN_SHARE = 0.25
SPACE_MAX_S = 3.0                    # a rebuild that is not done with its first half by then is given up (writers wait up to 10 s)
_SPACE = Every(7 * 86400)
_THIN: dict[str, dict[str, Any]] = {}  # database file -> the sensors that are thin, those in work, and how far (row ids)


def thin_meters(db: Database, budget_s: float = THIN_BUDGET_S) -> dict[str, Any]:
    """Delete what older versions stored of the measurements of the connected meters (`energy_meter_sensors`; the counter's rows are left to
    age out) until the budget is used up. A part is a read, for which nobody waits, and one short write transaction; the writers that wait
    get their turn between two parts. Goes on where it stopped; after a restart it starts over, which finds nothing where it is done.
    The newest row of a sensor, the only one `record` ever changes, is never deleted: nothing follows it."""
    until = time.monotonic() + budget_s
    mine = _THIN.setdefault(str(db.path), {"done": set(), "todo": None, "at": 0, "to": 0})
    steps: dict[str, int | None] = {}
    removed = 0
    while True:
        with db.connection(mode="read", label="history.thin.read") as conn:
            if mine["todo"] is None:
                refs = {r[0] for r in conn.execute("""SELECT s.source_ref FROM energy_meter_sensors s JOIN energy_meters m ON m.id = s.meter_id
                                                      WHERE s.role <> 'diagnostics' AND m.status <> 'retired'""")}
                if not refs - mine["done"]:
                    return {"removed": removed, "pending": False}
                first, last = conn.execute("SELECT (SELECT MIN(id) FROM ha_state_history), (SELECT MAX(id) FROM ha_state_history)").fetchone()
                mine.update(todo=refs - mine["done"], at=(first or 1) - 1, to=last or 0)
            upto = min(mine["at"] + THIN_ROWS, mine["to"])
            gone = []
            for r in conn.execute("""SELECT h.id, h.entity_id, b.state, h.state, h.changed_at, a.state, a.changed_at FROM ha_state_history h
                    CROSS JOIN ha_state_history a ON a.id = (SELECT n.id FROM ha_state_history n WHERE n.entity_id = h.entity_id
                                                             AND (n.changed_at, n.id) > (h.changed_at, h.id) ORDER BY n.changed_at, n.id LIMIT 1)
                    CROSS JOIN ha_state_history b ON b.id = (SELECT p.id FROM ha_state_history p WHERE p.entity_id = h.entity_id
                                                             AND (p.changed_at, p.id) < (h.changed_at, h.id) ORDER BY p.changed_at DESC, p.id DESC LIMIT 1)
                    WHERE h.id > ? AND h.id <= ? AND +h.entity_id IN (SELECT value FROM json_each(?))""",
                                  (mine["at"], upto, json.dumps(sorted(mine["todo"])))).fetchall():
                if r[1] not in steps:
                    steps[r[1]] = meter_step(conn, r[1])
                step = steps[r[1]]
                if step and replaced(*tuple(r)[2:], step):
                    gone.append((r[0],))
        if gone:
            with db.connection(durable=False, label="history.thin") as conn:  # lost on a power cut = done again
                conn.executemany("DELETE FROM ha_state_history WHERE id = ?", gone)
            removed += len(gone)
        mine["at"] = upto
        if upto >= mine["to"]:
            mine["done"] |= mine["todo"]
            mine["todo"] = None
        if time.monotonic() >= until:
            return {"removed": removed, "pending": True}


def meters_estimate(conn: sqlite3.Connection) -> dict[str, int]:
    """What the numbers of the connected meters come to in this table once RETENTION_DAYS are full, for a page that shows the volume."""
    steps = [step for r in conn.execute("SELECT source_ref FROM energy_meter_sensors UNION SELECT source_ref FROM energy_meters").fetchall()
             if (step := meter_step(conn, r[0]))]
    rows = sum(RETENTION_DAYS * 24 * 60 // step for step in steps)
    return {"days": RETENTION_DAYS, "sensors": len(steps), "rows": rows, "bytes": rows * ROW_BYTES}


def _hour(db: Database) -> int:
    with db.connection(mode="read", label="history.space.zone") as conn:
        return dt.datetime.now(site_zone(conn)).hour


def give_back(db: Database) -> dict[str, Any] | None:
    """Rebuild the database file without its unused pages: at night, at most once a week, when much of it is unused and nobody writes.
    None = not now."""
    if _hour(db) not in SPACE_HOURS or not _SPACE.due():
        return None
    out = db.compact(min_free_bytes=SPACE_MIN_BYTES, min_free_share=SPACE_MIN_SHARE, max_s=SPACE_MAX_S)
    if out["done"]:
        log.info("the database file was rebuilt in %.1f s: %d MB given back to the disk", out["seconds"], out["freed_bytes"] // 1_000_000)
    elif out["reason"] in ("busy", "dense"):
        _SPACE.reset()  # nothing was tried: asked again at the next pass
    else:
        log.warning("the database file keeps %d MB of unused space for new rows (%s)", out["free_bytes"] // 1_000_000, out["reason"])
    return out


def meters_janitor(db: Database) -> dict[str, Any]:
    """The housekeeping step (every 30 s)."""
    out = thin_meters(db)
    if not out["pending"]:
        out["space"] = give_back(db)
    return out


def _reset_for_tests() -> None:
    """Test seam: the module as a freshly started process has it (smplwise.test_reset; product code never calls it)."""
    _THIN.clear()
    _SPACE.reset()


register_reset(__name__, ("_THIN", "_SPACE"), _reset_for_tests)
