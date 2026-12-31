"""SCHEDULE-AREA-TARGET-2850: how one run of a schedule on a place is sent.

The place goes out in parts of PART devices. Every part is an ordinary group action (services/device_bulk.py) that holds its own devices only, and the
next one starts when the calls of the one before were made, without waiting for their confirmations: a person who wants some of the devices waits for one
part at most, not for the schedule.

A person comes before a schedule. A device that anybody operated since the hour of the run is not touched by it any more, and so is a device that a later
start acts for (services/schedule_target_order.py). A part whose devices another action holds is tried again after the others.

What was not sent within RUN_S is written down with its reason, and said once with the number. There is one row for a run, whatever its number of parts:
after a restart in the middle nothing of it is sent again, and `close_interrupted` writes what was left. A run that breaks is over, and is said."""
from __future__ import annotations

import datetime as dt
import json
import logging
import sqlite3
import threading
import time
import uuid
from collections import deque
from collections.abc import Iterable
from itertools import zip_longest
from typing import Any, NamedTuple

from ..audit import audit
from ..config import Settings
from ..db import Database
from ..errors import ApiError
from ..rbac import Principal
from ..test_reset import register_reset
from . import device_bulk, media_model, notify_sources
from . import schedule_target_order as order
from . import schedule_targets as targets
from .timeutil import iso_utc

log = logging.getLogger("smplwise.schedule_targets")

PART = 40
RUN_S = 120.0  # nothing of a run is sent later than this after it began
STEP_S = 0.1
SETTLE_S = 8.0  # an air conditioner is given this long to report its new mode before its temperature goes out, and as long before the fan. No other device is waited for,
# and a unit that did not report the first time is not waited for again: with one such unit in every part, 280 of 497 devices were reached in RUN_S, and all of them since (75 s)
OVER_S = 120.0  # the confirmations of the last part come within this

TIME, BUSY, PERSON, CHANGED, RESTART, UNREACHED = "time", "busy", "person", "changed", "restart", "unreached"
LATER, REFUSED, ERROR = "later", "refused", "error"
REASON_OF = {"expired": TIME, "interrupted": RESTART, "ha_unreachable": UNREACHED}  # what the group action says of a call that was never made
SAID = frozenset({TIME, BUSY, RESTART, UNREACHED, REFUSED, ERROR})  # the reasons the notice counts: the others are as they should be

_LOCK = threading.Lock()
_LIVE: dict[tuple[str, int, str], threading.Thread | None] = {}  # the runs of this process that are not over


def _reset() -> None:
    with _LOCK:
        _LIVE.clear()


register_reset(__name__, ("_LIVE",), _reset)


class Run(NamedTuple):
    db: Database
    settings: Settings
    target: Any  # schedule_targets.Target
    slot: int
    started_at: str
    actor: Principal | None
    saver: Principal
    secret: str
    began: str  # what a person did from here on comes first: the hour of the slot, or the press of "run now"
    until: float
    wait_s: float

    @property
    def key(self) -> tuple[str, int, str]:
        return (self.target.id, self.slot, self.started_at)


def hold(key: tuple[str, int, str]) -> bool:
    """Before the run's row is written: it is this process that sends it. False: it is on its way already."""
    with _LOCK:
        if key in _LIVE:
            return False
        _LIVE[key] = None
        return True


def drop(key: tuple[str, int, str]) -> None:
    with _LOCK:
        _LIVE.pop(key, None)


def wait(timeout: float = 60.0) -> None:
    """Tests: until the runs on their way are over."""
    with _LOCK:
        threads = [t for t in _LIVE.values() if t is not None]
    for t in threads:
        t.join(timeout)


def busy(target_id: str, ids: set[str]) -> bool:
    """Whether another action holds one of the devices now."""
    probe = uuid.uuid4().hex[:12]
    try:
        return bool(ids) and device_bulk.RUNNER.reserve(device_bulk.scope_key("schedule", f"{target_id}:probe:{probe}"), probe, ids) is not None
    finally:
        device_bulk.RUNNER.release(probe)


def operated(conn: sqlite3.Connection, ids: list[str], since: str) -> set[str]:
    """The devices among `ids` that were operated since then, alone or in a group, by anything but a schedule on a place."""
    marks = ",".join("?" * len(ids))
    out = {r[0] for r in conn.execute(f"SELECT DISTINCT a.entity_id FROM ha_actions a LEFT JOIN device_bulk_actions b ON b.id = a.bulk_id WHERE a.requested_at >= ? AND a.entity_id IN ({marks}) "
                                      "AND COALESCE(b.origin, '') != 'schedule'", (since, *ids)).fetchall()}
    players = {media_model.endpoint_id_of(e): e for e in ids if e.startswith("media_player.") and e not in out}
    if players:  # a screen is operated through whichever of its endpoints has the command
        marks = ",".join("?" * len(players))
        out |= {players[r[0]] for r in conn.execute(f"SELECT DISTINCT p.endpoint_id FROM media_device_endpoints p JOIN media_commands c ON c.device_key = p.device_key "
                                                    f"WHERE p.endpoint_id IN ({marks}) AND c.created_at >= ?", (*players, since)).fetchall()}
    return out


# ---------------------------------------------------------------- the row of the run

def _read(conn: sqlite3.Connection, key: tuple[str, int, str]) -> dict[str, Any]:
    r = conn.execute("SELECT detail_json FROM schedule_target_runs WHERE target_id = ? AND slot = ? AND started_at = ?", key).fetchone()
    return json.loads(r["detail_json"] or "{}") if r is not None else {}


def _save(conn: sqlite3.Connection, key: tuple[str, int, str], detail: dict[str, Any], result: str | None = None) -> None:
    conn.execute("UPDATE schedule_target_runs SET detail_json = ?, bulk_id = ?, result = COALESCE(?, result) WHERE target_id = ? AND slot = ? AND started_at = ?",
                 (json.dumps(detail, ensure_ascii=False), next(iter(detail.get("bulks") or []), None), result, *key))


# ---------------------------------------------------------------- a part

def _part(run: Run, ids: list[str]) -> str:
    """Send one part. Returns `sent` (or nothing of it was left to send), `busy`, or the code for which no part can be sent."""
    with run.db.connection(mode="read") as conn:
        out = _taken(conn, run, ids)
    mine = [e for e in ids if e not in out]
    bulk_id = uuid.uuid4().hex[:12]
    if mine and device_bulk.RUNNER.reserve(device_bulk.scope_key("schedule", f"{run.target.id}:{bulk_id}"), bulk_id, set(mine)) is not None:
        return "busy"
    started = False
    try:
        with run.db.write_aside() as conn:
            detail = _read(conn, run.key)
            out.update(_taken(conn, run, mine))
            o = targets._slot_for(targets.Opener(conn), run.target, run.slot, run.actor)
            now = {t["entity_id"]: t for t in o.targets}
            send = [now[e] for e in mine if e in now and e not in out]
            rest = [e for e in mine if e not in now and e not in out]
            left = set(o.members) - o.unfit
            out.update((e, CHANGED) for e in rest if e not in left)
            detail["already"] += [e for e in rest if e in left]
            if send:
                left_s = max(0.0, run.until - time.monotonic())
                calls = _calls(send)
                not_after = dt.datetime.now(dt.timezone.utc) + dt.timedelta(seconds=min(left_s, device_bulk.SEND_WITHIN_S + SETTLE_S * (len(calls) - 1)))
                code = _record(conn, run, bulk_id, o, send, calls, not_after)
                if code:
                    return code
                detail["bulks"].append(bulk_id)
                detail["sent"] += [t["entity_id"] for t in send]
            detail["unsent"].update(out)
            _save(conn, run.key, detail)
        if send:
            device_bulk.RUNNER.start(bulk_id, lambda: device_bulk.run(run.db, run.settings, run.saver, bulk_id, calls[0], run.secret, not_after, None, calls if len(calls) > 1 else None, SETTLE_S,
                                                                          lambda ids: _operated(run, ids)))
            started = True
        return "sent"
    finally:
        if not started:
            device_bulk.RUNNER.release(bulk_id)


def _operated(run: Run, ids: list[str]) -> set[str]:
    with run.db.connection(mode="read") as conn:
        return operated(conn, ids, run.began)


def _taken(conn: sqlite3.Connection, run: Run, ids: list[str]) -> dict[str, str]:
    """The devices among `ids` that are not this run's any more, with the reason."""
    if not ids:
        return {}
    return {**dict.fromkeys(order.later(conn, run.started_at, ids), LATER), **dict.fromkeys(operated(conn, ids, run.began), PERSON)}


def _calls(send: list[dict[str, Any]]) -> list[list[dict[str, Any]]]:
    """The calls in the order they go out: one for each device, and then the next ones of those that have more (an air conditioner that is turned on)."""
    chains = []
    for t in send:
        chain: list[dict[str, Any]] = []
        for step in t.get("steps") or [{}]:
            chain.append({**{k: v for k, v in t.items() if k != "steps"}, **step, **({"after": chain[-1]} if chain else {})})
        chains.append(chain)
    return [[t for t in batch if t is not None] for batch in zip_longest(*chains)]


def _record(conn: sqlite3.Connection, run: Run, bulk_id: str, o: Any, send: list[dict[str, Any]], calls: list[list[dict[str, Any]]], not_after: dt.datetime) -> str | None:
    """The queued records of a part and its audit row, or the code of the refusal: never half a record."""
    t = run.target
    kind = f"schedule_{t.slots[run.slot]}"
    by_domain: dict[str, int] = {}
    for x in send:
        by_domain[x["domain"]] = by_domain.get(x["domain"], 0) + 1
    name = ", ".join(str(p["name"] or "") for p in o.places if p["state"] != "gone")[:200]
    plan = {"scope": "schedule", "id": t.id, "name": name, "kind": kind, "count": len(send), "targets": [t for batch in calls for t in batch], "origin": "schedule"}
    conn.execute("SAVEPOINT queue_run")
    try:
        device_bulk.record(conn, run.saver, bulk_id, plan, f"schedule:{t.id}:{run.slot}:{run.started_at}:{bulk_id}", not_after)
        conn.execute("RELEASE queue_run")
    except ApiError as exc:
        conn.execute("ROLLBACK TO queue_run")
        conn.execute("RELEASE queue_run")
        return exc.code
    audit(conn, actor=run.saver, action=device_bulk.AUDIT_ACTION, decision="allowed", resource_type="devices_schedule", resource_id=t.id,
          details={"phase": "attempt", "bulk_id": bulk_id, "kind": kind, "scope": "schedule", "scope_name": name, "schedule_id": t.schedule_id, "slot": run.slot, "started_at": run.started_at,
                   "not_after": iso_utc(not_after), "entity_count": len(send), "by_domain": by_domain, "entity_ids": [x["entity_id"] for x in send], "excluded": [x["entity_id"] for x in o.left_out]})
    return None


def _calls_made(run: Run, bulk_id: str) -> bool:
    if not device_bulk.RUNNER.running(bulk_id):
        return True
    with run.db.connection(mode="read") as conn:
        r = conn.execute("SELECT status FROM device_bulk_actions WHERE id = ?", (bulk_id,)).fetchone()
    return r is None or r["status"] != "sending"


# ---------------------------------------------------------------- the run

def start(run: Run, ids: list[str]) -> str:
    """Send a run whose row was written: the first part here, the rest on a thread of its own. Returns `sent`, `failed` (it broke, and that was said), or the
    code for which nothing can be sent."""
    parts = deque(ids[i:i + PART] for i in range(0, len(ids), PART))
    try:
        first = parts.popleft()
        got = _part(run, first)
        if got not in ("sent", "busy"):
            with run.db.write_aside() as conn:
                _save(conn, run.key, {**_read(conn, run.key), "open": False, "code": got}, "refused")
            drop(run.key)
            return got
        if got == "busy":
            parts.append(first)
        t = threading.Thread(target=_rest, args=(run, parts), name=f"schedule-target-{run.target.id[:8]}", daemon=True)
        with _LOCK:
            _LIVE[run.key] = t
        t.start()
        return "sent"
    except Exception:  # noqa: BLE001 - whatever it was, the run is over: nobody else has its key
        log.exception("a run of a schedule on a place did not start")
        try:
            _end(run.db, run.key, ERROR)
        except Exception:  # noqa: BLE001 - the same trouble: `close_interrupted` ends it
            log.exception("a run of a schedule on a place could not be closed")
        finally:
            drop(run.key)
        return "failed"


def _rest(run: Run, parts: deque[list[str]]) -> None:
    left: dict[str, str] = {}
    broke = None
    try:
        left = _send_parts(run, parts)
    except Exception:  # noqa: BLE001 - what was not sent is written below
        log.exception("a run of a schedule on a place stopped")
        broke = ERROR
    try:
        with run.db.connection(mode="read") as conn:
            bulks = list(_read(conn, run.key).get("bulks") or [])
        until = time.monotonic() + OVER_S
        while time.monotonic() < until and any(device_bulk.RUNNER.running(b) for b in bulks):
            time.sleep(STEP_S)
        close(run.db, run.key, left, broke)
    except Exception:  # noqa: BLE001 - `close_interrupted` ends it
        log.exception("a run of a schedule on a place could not be closed")
    finally:
        drop(run.key)


def _send_parts(run: Run, parts: deque[list[str]]) -> dict[str, str]:
    """Every part that is left; returns the devices that were not sent to, with the reason."""
    left: dict[str, str] = {}
    held: dict[str, float] = {}  # the first device of a part that was held -> since when
    blocked = 0  # parts in a row that were held
    while parts:
        with run.db.connection(mode="read") as conn:
            bulks = _read(conn, run.key).get("bulks") or []
        while bulks and time.monotonic() < run.until and not _calls_made(run, bulks[-1]):
            time.sleep(STEP_S)
        if time.monotonic() >= run.until:
            return {**left, **{e: BUSY if p[0] in held else TIME for p in parts for e in p}}
        part = parts.popleft()
        got = _part(run, part)
        if got == "sent":
            blocked = 0
        elif got == "busy":
            since = held.setdefault(part[0], time.monotonic())
            if time.monotonic() - since > run.wait_s:
                left.update((e, BUSY) for e in part)
            else:
                parts.append(part)
                blocked += 1
                if blocked >= len(parts):
                    time.sleep(STEP_S)
        else:
            return {**left, **{e: REFUSED for p in (part, *parts) for e in p}}
    return left


# ---------------------------------------------------------------- the end

def close(db: Database, key: tuple[str, int, str], left: dict[str, str], rest: str | None = None) -> None:
    """Write how the run ended and say it: once, by whoever closes it first. `rest`: the reason of every device that nothing was written about."""
    with db.write_aside() as conn:
        detail = _read(conn, key)
        if not detail.get("open"):
            return
        if rest:
            left = {**{e: rest for e in _unwritten(detail)}, **left}
        items: dict[str, list[dict[str, Any]]] = {}  # an air conditioner may have a few calls: it is done when all of them are
        for b in detail["bulks"]:
            for i in device_bulk.load(conn, b)["items"]:
                items.setdefault(i["entity_id"], []).append(i)
        late = [e for e, calls in items.items() if not any(i["sent"] for i in calls)]
        detail["unsent"].update({**left, **{e: REASON_OF.get(items[e][0]["error"], TIME) for e in late}})
        detail["sent"] = [e for e in detail["sent"] if e not in detail["unsent"]]
        detail["open"] = False
        reasons = set(detail["unsent"].values())
        _save(conn, key, detail, None if detail["bulks"] or len(reasons) > 1 else {None: "nothing", BUSY: "busy", LATER: "later"}.get(next(iter(reasons), None)))
        t = targets.load(conn, key[0])
        if t is None or not t.schedule_id:
            return
        bad = sum(any(i["outcome"] in ("not_confirmed", "refused", "unknown") and i["error"] != "operated" for i in calls) for e, calls in items.items() if e not in detail["unsent"])
        r = conn.execute("SELECT * FROM schedule_target_runs WHERE target_id = ? AND slot = ? AND started_at = ?", key).fetchone()
        notify_sources.on_schedule_place_over(conn, t.schedule_id, targets.name_of(conn, t.schedule_id), r, t.saved_by, sum(x in SAID for x in detail["unsent"].values()), bad,
                                              len(detail["sent"]) + len(detail["unsent"]))


def _unwritten(detail: dict[str, Any]) -> list[str]:
    known = {*detail["sent"], *detail["unsent"], *detail["already"]}
    return [e for e in detail["asked"] if e not in known]


def _end(db: Database, key: tuple[str, int, str], why: str) -> bool:
    """End a run that nobody sends any more. False: a part of it is still on its way."""
    with db.connection(mode="read") as conn:
        bulks: Iterable[str] = _read(conn, key).get("bulks") or []
    if any(device_bulk.RUNNER.running(b) for b in bulks):
        return False
    for b in bulks:
        device_bulk.settle_orphan(db, b, final=True)
    close(db, key, {}, why)
    return True


def close_interrupted(db: Database) -> int:
    """The runs whose process is gone: what was not sent stays so, and is said."""
    with db.connection(mode="read") as conn:
        keys = [(r["target_id"], r["slot"], r["started_at"]) for r in
                conn.execute("SELECT target_id, slot, started_at FROM schedule_target_runs WHERE result = 'sent' AND json_extract(detail_json, '$.open') = 1").fetchall()]
    n = 0
    for key in keys:
        with _LOCK:
            if key in _LIVE:
                continue
        try:
            n += _end(db, key, RESTART)
        except Exception:  # noqa: BLE001 - the next pass tries again; the others are not held up
            log.exception("a run of a schedule on a place could not be closed")
    return n


def new_detail(detail: dict[str, Any], ids: list[str]) -> dict[str, Any]:
    """The detail of a run that starts to be sent."""
    return {**detail, "open": True, "asked": ids, "sent": [], "already": [], "bulks": [], "unsent": {}}
