"""The run guard for Arx-started runs of saved items (CR-033 slice D9, closed rule R-17).

Every run that Arx starts - an automation's "run now" (`trigger`), a script run, a scene activation (the automations
screen and the home screen's launcher), a schedule's "run now", and a script / scene / button / lock pressed on a device
tile or a map card - is judged here BEFORE anything reaches the bridge, with the same static resolver as the inventory
(services/door_path.py):

| the item | result |
|---|---|
| no WisKey door step | unchanged |
| converted (its door steps are Arx door steps, recorded for the item and its live revision) | the item runs without door steps in Home Assistant; then every door is opened through the one door path (routers/access_control.open_door: the one door authority with the REAL operator, the trusted door transport, never `execute` / `lock.unlock`), each with its own request id and audit pair; one confirmation covers the run |
| a door step that was not converted | refused: "לא ניתן להריץ: יש בפריט פתיחת דלת שלא הוסבה" (listed in the inventory) |
| a door step that cannot be resolved statically | refused: "לא ניתן להריץ: לא ניתן לזהות את הדלתות בפריט" (listed in the inventory) |

Conversion itself is slice D10a (owner decision 19: only for what the inventory finds). Until it exists no item is
converted (`CONVERSIONS` is None), so every item with a WisKey door step is refused and no inner `lock.unlock` ever
reaches a WisKey lock on an Arx-started path. The schedules' "run now" never takes the converted path: recurring
schedules move to WisKey hold-open programs (M3), whose door steps leave the schedule.

Not an Arx path and not judged here (DR-7): runs Home Assistant starts on its own (triggers, the scheduler's timer),
the WisKey panel, Home Assistant's own screens. The inventory lists the autonomous items; disabling them is an
owner-approved write run (CR-033 6.4), never done by this guard."""
from __future__ import annotations

import sqlite3
from contextlib import contextmanager
from contextvars import ContextVar
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from typing import Any, Iterator, Protocol

from ..errors import ApiError
from ..rbac import Principal
from . import door_authority, door_path, intercom_sync
from .door_conversion_text import as_msg

# 2.4.9 (owner decision 2026-10-13): opening a door from an automation is REQUIRED eventually (high priority), but it waits
# for WisKey's trusted-caller appendix for an automation actor (W1); until then the refusal stays and says so plainly - the
# item opens a door, opening doors from automations is not supported yet, and (on enable) switching it off is allowed. No
# bypass exists. Lifting it is one change: D10a installs a ConversionSource (`set_conversion_source` below), after which a
# converted item runs and its doors open through the one door path with the real operator (`_decide` / `open_plan_doors`).
# DOOR-BLOCKS-I18N-2510: every text below is a `Msg` of `doorguard.*` (services/door_conversion_text.py) whose string is exactly the
# Hebrew written here before (checked at import); the error envelope and the blocks screen's route render it in the reader's language.
NOT_YET = as_msg("doorguard.not_yet", "פתיחת דלתות מאוטומציה עדיין לא נתמכת")
NOT_CONVERTED = as_msg("doorguard.not_converted", "לא ניתן להריץ: הפריט פותח דלת של בקרת הכניסה. {not_yet}.", not_yet=NOT_YET)
UNRESOLVABLE = as_msg("doorguard.unresolvable", "לא ניתן להריץ: ייתכן שהפריט פותח דלת של בקרת הכניסה. {not_yet}.", not_yet=NOT_YET)
NO_PERMISSION = as_msg("doorguard.no_permission", "אין הרשאה לפתוח דלת זו")
USE_AUTOMATIONS = as_msg("doorguard.use_automations", "הפריט כולל פתיחת דלת; מפעילים אותו ממסך האוטומציות.")
STATION_UNAVAILABLE = as_msg("doorguard.station_unavailable", "התחנה לא זמינה")


@dataclass(frozen=True)
class ConvertedDoor:
    """One door step of a converted item: the door (station config entry id + relay) and, when known, its lock entity."""

    station_id: str
    relay: int
    entity_id: str | None = None
    path: str = ""


class ConversionSource(Protocol):
    def doors(self, conn: sqlite3.Connection, kind: str, item_id: str, revision: str | None) -> list[ConvertedDoor] | None:
        """The Arx door steps of a converted item at exactly this live revision, or None when it is not converted."""


# D10a installs the store of converted items here. None: nothing is converted yet (fail closed).
CONVERSIONS: ConversionSource | None = None


# test-only: test seam / test double - product code never calls it; used by tests/test_security_review_wxd_fixes.py, tests/test_wiskey_door_enable.py (+4 more). Kept (owner decision O10 a, CR-BE-DEAD-CODE-2442).
def set_conversion_source(source: ConversionSource | None) -> None:
    global CONVERSIONS
    CONVERSIONS = source


@dataclass
class RunPlan:
    """A converted item's run: the doors Arx opens itself after the item ran in the infrastructure."""

    kind: str
    item_id: str
    revision: str | None
    doors: list[ConvertedDoor] = field(default_factory=list)
    decisions: list[door_authority.DoorDecision] = field(default_factory=list)


def refusal(code: str, message: str, res: door_path.Resolution | None = None) -> ApiError:
    details: dict[str, Any] = {"listed": True}
    if res is not None:
        details["door_steps"] = len(res.door_steps)
    return ApiError(409, code, message, details=details)


def _decide(conn: sqlite3.Connection, kind: str, item_id: str, revision: str | None, res: door_path.Resolution, present: bool) -> RunPlan | None:
    converted = CONVERSIONS.doors(conn, kind, item_id, revision) if CONVERSIONS is not None else None
    if converted is not None:
        if res.has_door:
            # a door step is back in the item (edited after the conversion): the conversion no longer describes it
            raise refusal("door_step_not_converted", NOT_CONVERTED, res)
        return RunPlan(kind, item_id, revision, list(converted))
    if not present or not res.has_door:
        return None
    if not res.resolvable:
        raise refusal("door_steps_unresolvable", UNRESOLVABLE, res)
    raise refusal("door_step_not_converted", NOT_CONVERTED, res)


def judge_item(conn: sqlite3.Connection, kind: str, item_id: str) -> RunPlan | None:
    """An automation / script / scene run from Arx: None (no door: run as before), a RunPlan (converted: run, then open its
    doors), or the refusal (raised)."""
    r = door_path.Resolver(conn)
    res, row = r.resolve_item(kind, item_id)
    return _decide(conn, kind, item_id, row["revision"] if row is not None else None, res, r.present())


def judge_schedule_slot(conn: sqlite3.Connection, schedule_id: str, item: dict[str, Any], slot_index: int) -> None:
    """A schedule's "run now" of one slot: refused when that slot holds a WisKey door step (converted schedules carry none)."""
    r = door_path.Resolver(conn)
    if not r.present():
        return
    res = r.resolve_schedule_slots(item, [slot_index])
    if not res.has_door:
        return
    raise refusal("door_steps_unresolvable" if not res.resolvable else "door_step_not_converted", UNRESOLVABLE if not res.resolvable else NOT_CONVERTED, res)


def judge_entity_action(conn: sqlite3.Connection, entity_id: str, action_id: str) -> None:
    """A device tile / map card action that may run a chain: a script, a scene, a button, a lock that is not itself a
    WisKey lock (a lock group, a template lock), or any action on a script-backed entity (a template switch, cover ...).
    Refused when it reaches a WisKey door (statically or possibly); a converted script or scene is run from the
    automations screen, where its doors are opened through the door path."""
    r = door_path.Resolver(conn)
    present = r.present()
    domain = entity_id.split(".", 1)[0]
    if action_id in ("script.turn_on", "scene.turn_on") and domain in ("script", "scene"):
        row = r.item_row(entity_id)
        if row is not None:
            plan = judge_item(conn, row["kind"], row["item_id"])
            if plan is not None:
                raise ApiError(409, "use_automations_screen", USE_AUTOMATIONS, details={"route": "/devices/automations"})
            return
        if not present:
            return
        res = door_path.Resolution()
        r.resolve_entity_item(entity_id, domain, "", (entity_id,), 1, res, frozenset({entity_id}), explicit=False)
        if res.has_door:
            raise refusal("door_steps_unresolvable" if not res.resolvable else "door_step_not_converted", UNRESOLVABLE if not res.resolvable else NOT_CONVERTED, res)
        return
    if not present:
        return
    # SEC-WXD M3: every tile action is judged by the resolver, not five action ids - a template switch / cover / light ...
    # runs an action sequence the mirror does not hold, exactly like a template lock or button
    res = r.resolve_actions([{"action": action_id, "target": {"entity_id": entity_id}}], "tile")
    if res.has_door:
        raise refusal("door_steps_unresolvable" if not res.resolvable else "door_step_not_converted", UNRESOLVABLE if not res.resolvable else NOT_CONVERTED, res)


# ---------------------------------------------------------------- enabling an item (D10a groundwork, review I5)
#
# Enabling an automation or a schedule from Arx re-arms what Home Assistant then runs ON ITS OWN: a door step in it would
# open a WisKey door outside the door path (no door authority, no Arx actor) - after the D10 "disable and list" run, an
# operator could switch the autonomous door opener back on from Arx. While the editor block is `blocked` (the default;
# CR-033 6.3, the same administrator setting that refuses NEW door steps), enabling such an item from Arx is refused the
# way a new door step is; disabling is always allowed. An item converted by D10a carries no door step in Home Assistant
# and enables as before. Home Assistant's own screens are not an Arx path (DR-7) and are not judged.

ENABLE_NOT_CONVERTED = as_msg("doorguard.enable_not_converted", "לא ניתן להפעיל: הפריט פותח דלת של בקרת הכניסה. {not_yet}; אפשר לכבות אותו.", not_yet=NOT_YET)
ENABLE_UNRESOLVABLE = as_msg("doorguard.enable_unresolvable", "לא ניתן להפעיל: ייתכן שהפריט פותח דלת של בקרת הכניסה. {not_yet}; אפשר לכבות אותו.", not_yet=NOT_YET)


def _enable_refusal(res: door_path.Resolution) -> ApiError:
    unresolvable = not res.resolvable
    return ApiError(409, "door_steps_unresolvable" if unresolvable else "door_step_not_converted", ENABLE_UNRESOLVABLE if unresolvable else ENABLE_NOT_CONVERTED,
                    details={"listed": True, "op": "enable", "door_steps": len(res.door_steps)})


def _enable_judged(conn: sqlite3.Connection) -> bool:
    from . import door_path_guard  # local: door_path_guard is the editor-side module; no import cycle at load time

    return door_path_guard.editor_mode(conn) == "blocked"


# WXD10 (CR-033 6.4, "disable and list" must be reversible): the ONE exception to the enable refusal above. The undo of a disable that
# the administrator confirmed through services/door_conversion.py puts exactly that item back the way it was - the state it had before
# the disable, at the revision recorded right after it (the service checks the revision and the register row before entering). The
# pass names one (kind, item id), lives only for the duration of that one write call (a context variable, reset on exit) and is set by
# services/door_conversion.py only (a grep test pins the single caller). Every other enable keeps the refusal.
_RESTORE: ContextVar[tuple[str, str] | None] = ContextVar("door_run_guard_restore", default=None)


@contextmanager
def restore_pass(kind: str, item_id: str) -> Iterator[None]:
    token = _RESTORE.set((kind, item_id))
    try:
        yield
    finally:
        _RESTORE.reset(token)


def _restoring(kind: str, item_id: str | None) -> bool:
    return bool(item_id) and _RESTORE.get() == (kind, item_id)


def judge_enable_item(conn: sqlite3.Connection, kind: str, item_id: str) -> None:
    """Enabling an automation from Arx: refused (raised) when it holds a WisKey door step, or a step that may be one."""
    if _restoring(kind, item_id):
        return
    if not _enable_judged(conn):
        return
    r = door_path.Resolver(conn)
    if not r.present():
        return
    res, _row = r.resolve_item(kind, item_id)
    if res.has_door:
        raise _enable_refusal(res)


def judge_enable_schedule(conn: sqlite3.Connection, item: dict[str, Any]) -> None:
    """Enabling a schedule from Arx (alone or in a bulk enable): refused (raised) when any of its slots holds a WisKey door
    step, or a step that may be one."""
    if _restoring("schedule", str(item.get("schedule_id") or "")):
        return
    if not _enable_judged(conn):
        return
    r = door_path.Resolver(conn)
    if not r.present():
        return
    res = r.resolve_schedule_slots(item, None)
    if res.has_door:
        raise _enable_refusal(res)


def authorize_plan(conn: sqlite3.Connection, principal: Principal, plan: RunPlan, *, dev_mode: bool) -> None:
    """Every door of a converted run, judged by the one door authority with the real operator, BEFORE the run starts: one
    door the operator may not open refuses the whole run (403), nothing is sent."""
    plan.decisions = []
    for d in plan.doors:
        decision = door_authority.check(conn, principal, d.station_id, d.relay, entity_id=d.entity_id, dev_mode=dev_mode)
        if not decision.allowed:
            raise ApiError(403, "forbidden", NO_PERMISSION, details={"reason": decision.reason})
        plan.decisions.append(decision)


def open_plan_doors(request: Any, conn: sqlite3.Connection, principal: Principal, plan: RunPlan, *, origin: str, op_id: str | None, dev_mode: bool) -> list[dict[str, Any]]:
    """Open every door of a converted run that ran: each through routers/access_control.open_door (relay guard, attempt row
    committed before sending, the trusted door transport, the outcome row) with `entry_point = run`, its own request id,
    `origin` and the item's revision in the audit. Never retried; one door's refusal or unknown outcome does not stop the
    next one and is reported per door. The door authority is asked again right before each send."""
    from ..routers import access_control as ac

    from ..db import write_again

    out: list[dict[str, Any]] = []
    for d in plan.doors:
        # a door sent before this one left the connection in a deferred read transaction (open_door's _perform): the write lock is
        # taken back through the gate before this door is judged and its attempt row written (gate 2620r1, db.write_again)
        write_again(conn)
        station = intercom_sync.SYNC.station(d.station_id)
        name = station["name"] if station else ""
        act = ac._Action(request, conn, principal, "intercom.release", d.station_id)
        act.details.update(origin=origin, item_revision=plan.revision, run_kind=plan.kind, run_item=plan.item_id, **({"run_op_id": op_id} if op_id else {}))
        try:
            if station is None and intercom_sync.SYNC.has_copy():
                raise act.refuse(ApiError(404, "intercom_station_not_found", STATION_UNAVAILABLE))
            if station is not None:
                act.details["station_name"] = station["name"]
            lock = ac._relay_of(act, station, d.relay)
            act.details["lock"] = lock
            decision = door_authority.check(conn, principal, d.station_id, lock, entity_id=d.entity_id, dev_mode=dev_mode)
            if not decision.allowed:
                raise act.refuse(ApiError(403, "forbidden", NO_PERMISSION, details={"reason": decision.reason}))
            not_after = datetime.now(timezone.utc) + timedelta(seconds=ac.SEND_WITHIN_S)
            reply = ac.open_door(act, d.station_id, lock, "run", not_after, decision)
            out.append({"door": name, "outcome": "sent", "door_request_id": reply.get("door_request_id")})
        except ApiError as exc:
            out.append({"door": name, "outcome": str(exc.details.get("outcome") or "not_sent"), "message": exc.user_message, "door_request_id": exc.details.get("door_request_id")})
    return out
