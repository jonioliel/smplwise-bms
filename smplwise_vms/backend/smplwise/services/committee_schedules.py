"""TENANTS-COMMITTEE-SCHEDULES-2740: schedule values exposed to a building's committee - the operator side and the EXECUTOR (design
docs/changes/CR-TENANTS-1B-2740.md sections 5.3, 5.5, 5.6, 6 and 7; change note docs/changes/TENANTS-COMMITTEE-SCHEDULES-2740.md).

A schedule change acts on devices. This module is the only place where a committee request becomes a schedule edit, and it is
deliberately OUTSIDE services/tenants: no gate module can import it (the gate's import allow-list), so the residents' gate can only
record a request (services/tenants/committee_items.py) and wake this executor after its transaction closed.

EXPOSING (a system administrator, `tenants.committee.expose` on the building AND the schedule rights): one value - a clock time (the
start or the stop of a fixed slot) or a duration (stop minus start) - of one slot of one schedule, inside a bound [min, max] on a step.
Refused: alarm, siren and lock actions (by class or by domain), scripts, scenes and anything the product does not fully understand, a
sun time, a point action's stop or duration, a bound that does not hold the current value on its step or that could cross a neighbouring
slot, a second live item of the same schedule, a schedule changed since the administrator read it. A schedule with an action on a plain
relay (`has_relay`) is exposed only with the administrator's explicit confirmation (`relay_ack`), recorded in the exposure's log row (row
TENANTS-COMMITTEE-SCHEDULES-RELAY-ACK-2750, review R6 of row UI-2750). Widening the bound of such an item asks for it again (`patch`: the
one who widens answers for the item from then on, review F6), recorded in the change's log row (row
TENANTS-COMMITTEE-SCHEDULES-WIDEN-RELAY-ACK-2750, the chain review's C4).

CARRYING A CHANGE OUT (`run_due`, after every recorded request and from the janitor). Every rule is checked AGAIN on a fresh read:
the seat (membership, approved phone, the building's settings, the capacity, the phone kind), the item (active), the building's mode
and the item's sensitivity (a change that needs a manager moves to `waiting_approval`), the bound and the step, the daily cap, the
exposer's standing authority (active account, `tenants.committee.expose`, the schedule rights over the CURRENT content), the
schedule itself (still there, still exposable, the fingerprint of everything but the exposed value unchanged) and `from` = the current
value. Any mismatch fails closed: nothing is sent; a schedule changed outside, or an exposer who lost the rights, stops the item until a
system administrator exposes it again. Only then the change goes through the EXISTING schedule update path (schedule_ops.update: its
rights, validation, door guard, identity check, lowering confirmation, the signed bridge call, the audit row - which says
`via: tenants.committee` with the item, change and member ids), in an empty context (no request: an immediate change never borrows
anyone's session). A sensitive or lowering content never runs on standing authority. When the outcome is unknown (the answer was lost),
the change is `unknown` and settled by a read - never sent again. A read that finds the new value in a schedule that was disabled when the
change was handed over and runs now stops the item (`left_enabled`), and the change fails with the same word - it is never `applied`
(row TENANTS-COMMITTEE-SCHEDULES-UNKNOWN-2750, recheck finding R1). An ANSWERED edit is decided the same way: the answer says the call
went through, not what the schedule holds, so a fresh read after it ends the change with the same decision function - neither the answer,
its `not_disabled` warning nor the cache decides (rows TENANTS-COMMITTEE-SCHEDULES-LEFT-ENABLED-2750 and -FRESH-READ-2750).

APPROVING (a manager: `tenants.committee.approve` on the building AND the schedule rights, `schedule.sensitive` for a sensitive item):
synchronous, on the approver's own rights and request (his step-up, his lowering confirmation). A manager's undo is the same."""
from __future__ import annotations

import contextvars
import copy
import datetime as dt
import json
import logging
import sqlite3
import threading
from typing import Any

from ..db import new_id, now_iso
from ..errors import ApiError
from ..rbac import INSTALLATION, LOCAL_ID_PREFIX, Principal, authorize, permissions_anywhere, require
from ..test_reset import register_reset
from . import active_users
from . import schedule_model as model
from . import schedule_ops as ops
from . import schedule_view as view
from . import schedules as store
from .tenants import activity
from .tenants import committee as C
from .tenants import committee_items as I
from .tenants.model import COMMITTEE_APPROVE, COMMITTEE_EXPOSE

log = logging.getLogger("smplwise.committee_schedules")

FORBIDDEN_CLASSES = frozenset({"alarm", "lock", "siren"})
FORBIDDEN_DOMAINS = frozenset({"alarm_control_panel", "lock", "siren"})
# what they drive can change without the schedule changing: never exposed. Review F2: a helper (input_*, a counter, a timer) is read by
# automations the product does not see - one may unlock a door or sound a siren when the value moves - so it is opaque like a script
OPAQUE_CLASSES = frozenset({"script", "scene", "helper"})
OPAQUE_DOMAINS = frozenset({"script", "scene", "automation", "input_boolean", "input_number", "input_select", "input_button", "input_text",
                            "input_datetime", "counter", "timer"})
SYSTEM = activity.Actor("system", "committee")

SYNC = False  # tests: carry the change out inline, right after the gate's transaction
BACKGROUND = True  # production: one background worker; tests turn it off


class Refused(Exception):
    """An exposure or a decision refused with a closed code (the router turns it into its answer)."""

    def __init__(self, status: int, code: str, **details: Any) -> None:
        super().__init__(code)
        self.status, self.code, self.details = status, code, details


# ---------------------------------------------------------------- reading a value from a schedule

def _minutes(spec: dict[str, Any] | None) -> int | None:
    if not isinstance(spec, dict) or spec.get("kind") != "fixed":
        return None
    secs = spec.get("seconds")
    if not isinstance(secs, int) or isinstance(secs, bool) or secs < 0 or secs % 60:
        return None
    return secs // 60


def _span(slot: dict[str, Any]) -> tuple[int, int] | None:
    """A slot's minutes, half-open (a point action occupies one minute); None for a sun time."""
    a = _minutes(slot["start"])
    if a is None:
        return None
    if slot["stop"] is None:
        return a, a + 1
    b = _minutes(slot["stop"])
    if b is None:
        return None
    return a, 1440 if b == 0 else b


def value_of(core: dict[str, Any], slot_index: int, field: str) -> int | None:
    """The exposed value as the schedule holds it now, or None when the slot offers no clock value for that field."""
    slots = core["slots"]
    if not isinstance(slot_index, int) or not 0 <= slot_index < len(slots) or field not in I.FIELDS:
        return None
    slot = slots[slot_index]
    if slot.get("time_issues"):
        return None
    span = _span(slot)
    if span is None:
        return None
    if field == "start":
        return span[0]
    if slot["stop"] is None or span[1] <= span[0]:
        return None
    return span[1] if field == "stop" else span[1] - span[0]


def _clock(minutes: int) -> str:
    return "00:00:00" if minutes == 1440 else f"{minutes // 60:02d}:{minutes % 60:02d}:00"


def with_value(core: dict[str, Any], slot_index: int, field: str, value: int) -> dict[str, Any]:
    """The schedule as a draft (every other field kept as stored) with the exposed value replaced."""
    draft = ops.draft_from_core(core)
    slot = draft["slots"][slot_index]
    if field == "start":
        slot["start"] = _clock(value)
    elif field == "stop":
        slot["stop"] = _clock(value)
    else:
        slot["stop"] = _clock(_span(core["slots"][slot_index])[0] + value)  # type: ignore[index]
    return draft


def fingerprint(item: dict[str, Any], slot_index: int, field: str) -> str:
    """The whole schedule's definition with the exposed value blanked (the stop for a duration): any other change made outside breaks it."""
    it = copy.deepcopy(item)
    slots = it.get("timeslots")
    if isinstance(slots, list) and 0 <= slot_index < len(slots) and isinstance(slots[slot_index], dict):
        slots[slot_index]["start" if field == "start" else "stop"] = None
    return model.revision(it)


CONTENT = "c:"  # the prefix of a content fingerprint in the item's `fingerprint` (any other value = `fingerprint`, the stored form)


def content_fingerprint(core: dict[str, Any], slot_index: int, field: str) -> str:
    """What the schedule does with the exposed value blanked, whatever form the component keeps it in: the product's own edit re-sends the
    slots in its write form, which rewrites an action kept in an older one (schedule_model.to_component_payload), so a schedule read after
    an edit is compared by what it does. The switch (`enabled`) is not part of it, as in `fingerprint`."""
    def when(spec: dict[str, Any] | None) -> Any:
        return {k: v for k, v in spec.items() if k != "raw"} if spec else None

    slots = []
    for i, s in enumerate(core["slots"]):
        start, stop = when(s["start"]), when(s["stop"])
        if i == slot_index:
            start, stop = (None, stop) if field == "start" else (start, None)
        slots.append([start, stop, [[a["service"], a["entity_id"], a["data"], a["unknown_keys"]] for a in s["actions"]],
                      [s["conditions"], s["condition_type"] or "or", s["track"]] if s["conditions"] else None, s["unknown_keys"], s["condition_unknown_keys"]])
    return CONTENT + model.revision({"name": core["name"] or "", "weekdays": sorted(set(core["weekdays"])), "start_date": core["start_date"],
                                     "end_date": core["end_date"], "repeat": core["repeat"], "tags": sorted(core["tags"]), "slots": slots})


def unchanged(item: dict[str, Any], found: dict[str, Any]) -> bool:
    """The schedule holds what the item was exposed with, but for the exposed value."""
    slot, field, known = item["slot_index"], item["field"], item["fingerprint"]
    return known == (content_fingerprint(model.normalize(found), slot, field) if known.startswith(CONTENT) else fingerprint(found, slot, field))


def judge(core: dict[str, Any], cls: dict[str, Any]) -> str | None:
    """None = the schedule may be exposed; `class_forbidden` (an alarm, siren or lock action anywhere) or `not_understood` (a script, a
    scene, or anything the product does not fully understand)."""
    pairs = []
    for si, slot in enumerate(core["slots"]):
        for ai, a in enumerate(slot["actions"]):
            res = cls["slots"][si]["actions"][ai] if si < len(cls["slots"]) and ai < len(cls["slots"][si]["actions"]) else {}
            pairs.append((a, res))
    for a, res in pairs:
        doms = {str(a.get("entity_id") or "").split(".", 1)[0], str(a.get("service") or "").split(".", 1)[0]}
        if res.get("class") in FORBIDDEN_CLASSES or doms & FORBIDDEN_DOMAINS:
            return "class_forbidden"
    if set(cls.get("sensitive_classes") or ()) & FORBIDDEN_CLASSES:
        return "class_forbidden"
    for a, res in pairs:
        doms = {str(a.get("entity_id") or "").split(".", 1)[0], str(a.get("service") or "").split(".", 1)[0]}
        if res.get("class") in OPAQUE_CLASSES or doms & OPAQUE_DOMAINS or not res.get("supported"):
            return "not_understood"
    if not cls["understood"] or cls.get("invalid") or cls.get("blocked") or not core["slots"]:
        return "not_understood"
    return None


def protected(conn: sqlite3.Connection, core: dict[str, Any]) -> bool:
    """Review F2: an action on a device carrying the switch-protection mark (`device_bulk_protected`: an administrator's mark or the
    classifier's proposal, reviewed or not). A plain relay may drive a lock, a siren or a gate; the mark is the only sign the product
    has of that, so for the committee such a schedule is sensitive - every change waits for a manager. (For the schedules themselves the
    mark never gates anything - CR-019; this is the committee's own, stricter rule.)"""
    ids = sorted({str(a.get("entity_id") or "") for slot in core["slots"] for a in slot["actions"] if a.get("entity_id")})
    if not ids:
        return False
    marks = ", ".join("?" * len(ids))
    return conn.execute(f"SELECT 1 FROM device_bulk_protected WHERE entity_id IN ({marks}) LIMIT 1", ids).fetchone() is not None


def content_sensitive(conn: sqlite3.Connection, core: dict[str, Any], cls: dict[str, Any]) -> bool:
    """Sensitive for the committee: the schedules' own sensitive or lowering content, or a protected device (review F2)."""
    return bool(cls["sensitive"] or cls["lowering"] or protected(conn, core))


def has_relay(cls: dict[str, Any]) -> bool:
    """TENANTS-COMMITTEE-SCHEDULES-RELAY-ACK-2750 (review R6 of row UI-2750): an action on a plain switch - the class `switch`, a relay.
    The system cannot see what is wired to it (a lock, a siren or a gate would move with the committee's change), so an exposure of
    such a schedule needs the administrator's explicit confirmation (`relay_ack`). The same rule as the preview's `relay` warning
    (row UI-2750): any action of any slot classed `switch`, plain or protected."""
    return any(res.get("class") == "switch" for slot in cls.get("slots") or () for res in slot.get("actions") or ())


def bound_problem(core: dict[str, Any], slot_index: int, field: str, lo: int, hi: int, step: int) -> str | None:
    """Why this bound cannot be exposed (None = fine): the closed rules of committee_items.bound_problem, then the slot itself - every
    value of the bound keeps the start before the stop and never crosses another fixed slot (half-open; a point occupies a minute)."""
    current = value_of(core, slot_index, field)
    if current is None:
        return "not_a_clock_time"
    p = I.bound_problem(field, lo, hi, step, current)
    if p:
        return p
    slot = core["slots"][slot_index]
    a, b = _span(slot)  # type: ignore[misc]
    if field == "start":
        if slot["stop"] is None:
            union = (lo, hi + 1)
        else:
            if hi >= b:
                return "overlaps"
            union = (lo, b)
    elif field == "stop":
        if lo <= a:
            return "overlaps"
        union = (a, hi)
    else:
        if a + hi > 1440:
            return "range"
        union = (a, a + hi)
    for j, other in enumerate(core["slots"]):
        if j == slot_index:
            continue
        sp = _span(other)
        if sp is not None and sp[0] < union[1] and union[0] < sp[1]:
            return "overlaps"
    return None


# ---------------------------------------------------------------- who may

def principal_of(conn: sqlite3.Connection, user_id: str) -> Principal | None:
    """A stored user as a principal for a standing-authority write (no session; a local id keeps its source)."""
    row = conn.execute("SELECT id, username, display_name FROM users WHERE id = ?", (user_id,)).fetchone()
    if row is None:
        return None
    return Principal(user_id=row["id"], username=row["username"] or "", display_name=row["display_name"] or "",
                     source="local" if str(user_id).startswith(LOCAL_ID_PREFIX) else "internal")


def require_manage(conn: sqlite3.Connection, principal: Principal) -> None:
    """`schedule.manage` somewhere, else the audited 403 (the schedules' own first gate)."""
    if view.MANAGE not in set(permissions_anywhere(conn, principal)):
        require(conn, principal, view.MANAGE, INSTALLATION)


def _ctx(conn: sqlite3.Connection, principal: Principal, core: dict[str, Any]) -> view.Ctx:
    ctx = view.Ctx(conn, principal)
    ctx.preload(model.action_entities(core) + [c["entity_id"] for c in core["conditions"]["items"] if c.get("entity_id")])
    return ctx


def _fresh(conn: sqlite3.Connection, schedule_id: str) -> dict[str, Any] | None:
    """The schedule straight from the component (None = gone). Raises ApiError (503) when it cannot be read."""
    if not store.feature_on(conn):
        raise ApiError(409, "feature_disabled", "התזמונים כבויים בהגדרות המערכת.")
    return store.MIRROR.fetch_item(schedule_id, conn)


def _standing(conn: sqlite3.Connection, item: dict[str, Any]) -> Principal | None:
    """The exposer, when he can still carry an immediate change: an active account holding `tenants.committee.expose` on the building
    and `schedule.manage` (the content's own rights are checked on the fresh read). None = the authority is lost."""
    uid = item["exposed_by"]
    if not active_users.has_active_account(conn, uid):
        return None
    p = principal_of(conn, uid)
    if p is None:
        return None
    if not authorize(conn, p, COMMITTEE_EXPOSE, ("building", item["building_id"])).allowed:
        return None
    if view.MANAGE not in set(permissions_anywhere(conn, p)):
        return None
    return p


# ---------------------------------------------------------------- views

def item_view(conn: sqlite3.Connection, it: dict[str, Any], names: dict[str, str] | None = None) -> dict[str, Any]:
    ch = I.open_change(conn, it["id"]) or I.last_change(conn, it["id"])
    out = {"id": it["id"], "building_id": it["building_id"], "schedule_id": it["schedule_id"],
           "schedule_name": (names or {}).get(it["schedule_id"], ""), "slot_index": it["slot_index"], "field": it["field"],
           "kind": I.kind_of(it["field"]), "value": it["value"], "min": it["value_min"], "max": it["value_max"], "step": it["step"],
           "name_he": it["name_he"], "name_en": it["name_en"], "sensitive": bool(it["sensitive"]), "lowering": bool(it["lowering"]),
           "state": it["state"], "exposed_by": it["exposed_by"], "exposed_at": it["exposed_at"], "updated_at": it["updated_at"],
           "revision": it["revision"], "change": change_view(ch) if ch else None}
    if it["broken_reason"]:
        out["broken_reason"] = it["broken_reason"]
    return out


def change_view(ch: dict[str, Any]) -> dict[str, Any]:
    out = {"id": ch["id"], "item_id": ch["item_id"], "building_id": ch["building_id"], "kind": ch["kind"], "by_kind": ch["by_kind"],
           "from": ch["value_from"], "to": ch["value_to"], "state": ch["state"], "requested_at": ch["requested_at"]}
    for k in ("member_id", "by_user", "wait_reason", "reason", "decided_by", "decided_at", "applied_at", "undo_of"):
        if ch.get(k):
            out[k] = ch[k]
    return out


def schedule_names(conn: sqlite3.Connection) -> dict[str, str]:
    out: dict[str, str] = {}
    for row in store.cache_rows(conn):
        out[row["schedule_id"]] = str(store.item_of(row).get("name") or "")
    return out


# ---------------------------------------------------------------- exposing

def candidates(conn: sqlite3.Connection, principal: Principal) -> list[dict[str, Any]]:
    """The cached schedules this administrator may expose, each with the slots and the values it offers (read from the cache; the
    exposure itself reads the schedule fresh)."""
    require_manage(conn, principal)
    out = []
    taken = {r[0] for r in conn.execute("SELECT schedule_id FROM tenant_committee_items WHERE state != 'withdrawn'").fetchall()}
    for row in store.cache_rows(conn):
        item = store.item_of(row)
        core = model.normalize(item)
        ctx = _ctx(conn, principal, core)
        if not view.is_visible(ctx, core):
            continue
        cls = model.classify(core, ctx.resolver)
        if judge(core, cls) or view.core_reasons(ctx, core, cls, strict=True):
            continue
        slots = []
        for i in range(len(core["slots"])):
            fields = {f: value_of(core, i, f) for f in I.FIELDS}
            offered = {f: v for f, v in fields.items() if v is not None}
            if offered:
                slots.append({"index": i, "values": offered})
        if not slots:
            continue
        out.append({"schedule_id": row["schedule_id"], "name": str(item.get("name") or ""), "revision": row["revision"],
                    "enabled": bool(core.get("enabled")), "sensitive": content_sensitive(conn, core, cls), "slots": slots,
                    "taken": row["schedule_id"] in taken})
    return out


def check_exposure(conn: sqlite3.Connection, principal: Principal, *, schedule_id: str, slot_index: int, field: str, lo: int, hi: int,
                   step: int) -> tuple[dict[str, Any], dict[str, Any], dict[str, Any]]:
    """Every rule of an exposure on a fresh read: (the component's item, its normalised core, its classification). Raises Refused / ApiError."""
    require_manage(conn, principal)
    item = _fresh(conn, schedule_id)
    if item is None:
        raise ApiError(404, "schedule_not_found", "התזמון לא נמצא.")
    core = model.normalize(item)
    ctx = _ctx(conn, principal, core)
    if not view.is_visible(ctx, core):
        raise ApiError(404, "schedule_not_found", "התזמון לא נמצא.")
    cls = model.classify(core, ctx.resolver)
    why = judge(core, cls)
    if why:
        raise Refused(422, f"tenants_committee_{why}")
    for r in view.core_reasons(ctx, core, cls, strict=True):
        raise ops.reason_error(r)
    if value_of(core, slot_index, field) is None:
        raise Refused(422, "tenants_committee_not_a_clock_time")
    problem = bound_problem(core, slot_index, field, lo, hi, step)
    if problem:
        raise Refused(422, "tenants_committee_bound", problem=problem)
    return item, core, cls


# TENANTS-COMMITTEE-SCHEDULES-UI-2750: what the exposure preview says in words, in this order (closed words; the panel draws one line each)
PREVIEW_WARNINGS: tuple[str, ...] = ("relay", "protected", "door", "lowering", "disabled", "other_building")


def preview_warnings(conn: sqlite3.Connection, core: dict[str, Any], cls: dict[str, Any], building_id: str | None) -> list[str]:
    """TENANTS-COMMITTEE-SCHEDULES-UI-2750 (review F2 (c), F3 and the review's opinion on question 3): the warnings the administrator reads
    BEFORE exposing. Information only - nothing here decides: a refused schedule is refused by `check_exposure`, and what waits for a
    manager is `content_sensitive` and the executor's own rules, unchanged.
    * `relay` - an action on a plain switch: the system cannot see what a relay drives (a lock, a siren or a gate wired to it would move
      with the committee's change); the administrator confirms it knowingly. A helper never reaches a preview (opaque: refused).
    * `protected` - a device of the schedule carries the switch-protection mark: every change will wait for a manager.
    * `door` - a door, gate or garage: every change will wait for a manager, who confirms it explicitly.
    * `lowering` - a change of this schedule may lower security (open, unlock, disarm): the approver confirms it explicitly.
    * `disabled` - the schedule is off: every change waits for a manager, and an item stops when a change left the schedule on.
    * `other_building` - a device of the schedule is placed in another building than the committee's (the home mapping's own answer)."""
    found: set[str] = set()
    # RELEASE-2750-TRAIN (the chain review's C1): the `relay` warning IS the rule that asks for `relay_ack` (`has_relay`), one function,
    # so the board shows its confirmation box exactly when the exposure needs it - the two can never drift apart
    if has_relay(cls):
        found.add("relay")
    for si, slot in enumerate(core["slots"]):
        for ai, _a in enumerate(slot["actions"]):
            res = cls["slots"][si]["actions"][ai] if si < len(cls["slots"]) and ai < len(cls["slots"][si]["actions"]) else {}
            if res.get("class") == "door":
                found.add("door")
    if protected(conn, core):
        found.add("protected")
    if cls.get("lowering"):
        found.add("lowering")
    if not core.get("enabled"):
        found.add("disabled")
    if building_id:
        from . import building_scope

        placed = building_scope.entity_targets(conn)
        ids = {str(a.get("entity_id") or "") for slot in core["slots"] for a in slot["actions"] if a.get("entity_id")}
        if any(eid in placed and placed[eid][0] != building_id for eid in ids):
            found.add("other_building")
    return [w for w in PREVIEW_WARNINGS if w in found]


def preview(conn: sqlite3.Connection, principal: Principal, building_id: str | None = None, **kw: Any) -> dict[str, Any]:
    item, core, cls = check_exposure(conn, principal, **kw)
    return {"schedule_id": kw["schedule_id"], "name": str(item.get("name") or ""), "kind": I.kind_of(kw["field"]),
            "current": value_of(core, kw["slot_index"], kw["field"]), "sensitive": content_sensitive(conn, core, cls),
            "lowering": bool(cls["lowering"]), "enabled": bool(core.get("enabled")),
            "revision": (store.cache_row(conn, kw["schedule_id"]) or {"revision": ""})["revision"],
            "warnings": preview_warnings(conn, core, cls, building_id)}


def expose(conn: sqlite3.Connection, principal: Principal, actor: activity.Actor, *, building_id: str, schedule_id: str, slot_index: int,
           field: str, lo: int, hi: int, step: int, name_he: str, name_en: str, base_revision: str, relay_ack: bool = False) -> dict[str, Any]:
    item, core, cls = check_exposure(conn, principal, schedule_id=schedule_id, slot_index=slot_index, field=field, lo=lo, hi=hi, step=step)
    relay = has_relay(cls)
    if relay and relay_ack is not True:  # row RELAY-ACK-2750 (review R6): the administrator confirms what is wired to the relay
        raise Refused(422, "tenants_committee_relay_ack")
    row = store.cache_row(conn, schedule_id)
    revision = row["revision"] if row is not None else model.revision(item)
    if base_revision != revision:
        raise ApiError(409, "schedule_changed", "התזמון שונה במקום אחר. טענו את הגרסה העדכנית והחליטו מה לשמור.",
                       details={"base_revision": base_revision, "current_revision": revision})
    if I.live_item_of_schedule(conn, schedule_id) is not None:
        raise Refused(409, "tenants_committee_item_exists")
    stamp = now_iso()
    iid = new_id()
    sensitive = content_sensitive(conn, core, cls)
    conn.execute("INSERT INTO tenant_committee_items(id, building_id, schedule_id, slot_index, field, value_min, value_max, step, value, name_he, "
                 "name_en, sensitive, lowering, fingerprint, schedule_revision, state, exposed_by, exposed_at, updated_by, updated_at) "
                 "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?)",
                 (iid, building_id, schedule_id, slot_index, field, lo, hi, step, value_of(core, slot_index, field), name_he, name_en,
                  int(sensitive), int(bool(cls["lowering"])), fingerprint(item, slot_index, field), revision,
                  principal.user_id, stamp, principal.user_id, stamp))
    out = I.get_item(conn, iid)
    if out is None:  # the insert was skipped (an id that exists - migration 0258): never answered as written
        raise Refused(409, "tenants_committee_item_exists")
    detail: dict[str, Any] = {"item": iid, "field": field, "min": lo, "max": hi, "step": step, "sensitive": sensitive}
    if relay:  # the confirmation on the exposure's own log row (and its audit row): who = the row's user, when = the row's time
        detail["relay_ack"] = True
    activity.record(conn, action="committee.item_exposed", actor=actor, building_id=building_id, detail=detail)
    return out


def patch(conn: sqlite3.Connection, principal: Principal, actor: activity.Actor, it: dict[str, Any], *, revision: int, lo: int | None,
          hi: int | None, step: int | None, name_he: str | None, name_en: str | None, paused: bool | None,
          relay_ack: bool = False) -> dict[str, Any]:
    """Change the bound, the names or pause / resume (the row's revision). A new bound is judged on a fresh read like an exposure; the read
    releases the write lock, so the row is read again after it: an item somebody changed meanwhile is 409 `tenants_committee_item_moved`,
    never written over (REVIEW-FIX-2760, finding 2). A pause closes the item's open requests that nothing carried out yet. A WIDER bound
    (`offers_more`) of a schedule with a relay (`has_relay`, on that fresh read) needs `relay_ack: true` like the exposure - the one who
    widens answers for the item from then on (review F6) - else
    422 `tenants_committee_relay_ack` before anything is written; the confirmation is recorded in the `committee.item_changed` row (who =
    the row's user, when = the row's time) and its audit row (row TENANTS-COMMITTEE-SCHEDULES-WIDEN-RELAY-ACK-2750, the chain review's
    C4). A narrower bound, a name or a pause asks for nothing and records nothing."""
    if it["revision"] != revision:
        raise Refused(409, "tenants_committee_item_moved")
    if it["state"] in ("withdrawn", "needs_exposure"):
        raise Refused(409, "tenants_committee_item_stopped")
    cols: dict[str, Any] = {}
    relay = False
    if lo is not None or hi is not None or step is not None:
        nlo, nhi, nstep = (it["value_min"] if lo is None else lo), (it["value_max"] if hi is None else hi), (it["step"] if step is None else step)
        _item, _core, cls = check_exposure(conn, principal, schedule_id=it["schedule_id"], slot_index=it["slot_index"], field=it["field"],
                                           lo=nlo, hi=nhi, step=nstep)
        now = I.get_item(conn, it["id"])
        if now is None or now["revision"] != revision or now["state"] != it["state"]:
            raise Refused(409, "tenants_committee_item_moved")
        it = now
        wider = offers_more(it, nlo, nhi, nstep)
        relay = wider and has_relay(cls)
        if relay and relay_ack is not True:  # row WIDEN-RELAY-ACK-2750 (C4): a wider bound of a relay asks again, like the exposure
            raise Refused(422, "tenants_committee_relay_ack")
        cols.update(value_min=nlo, value_max=nhi, step=nstep)
        if wider and it["exposed_by"] != principal.user_id:
            cols["exposed_by"] = principal.user_id  # review F6: the one who widened the bound answers for it (narrowing does not move it)
    if name_he is not None:
        cols["name_he"] = name_he
    if name_en is not None:
        cols["name_en"] = name_en
    if paused is not None:
        cols["state"] = "paused" if paused else "active"
    if not cols:
        return it
    I.set_item(conn, it["id"], updated_by=principal.user_id, **cols)
    if paused:
        for ch in conn.execute("SELECT id, state FROM tenant_committee_changes WHERE item_id = ? AND state IN ('queued', 'waiting_approval')",
                               (it["id"],)).fetchall():
            if (to := I.close(conn, ch["id"], ch["state"], "item_paused")) is not None:
                activity.record(conn, action=I.CLOSED_ACTION[to], actor=actor, building_id=it["building_id"],
                                detail={"item": it["id"], "change": ch["id"], "reason": "item_paused"})
    detail: dict[str, Any] = {"item": it["id"], "what": sorted(k for k in cols if k != "updated_by")}
    if relay:  # the confirmation on the change's own log row (and its audit row): who = the row's user, when = the row's time
        detail["relay_ack"] = True
    activity.record(conn, action="committee.item_changed", actor=actor, building_id=it["building_id"], detail=detail)
    return I.get_item(conn, it["id"])  # type: ignore[return-value]


def offers_more(it: dict[str, Any], lo: int, hi: int, step: int) -> bool:
    """The new bound offers a value the item's bound did not (the values are lo, lo + step, ... hi): a lower start, a higher end, or a
    grid that is not a sub-grid of the old one."""
    old_lo, old_hi, old_step = it["value_min"], it["value_max"], it["step"]
    return lo < old_lo or hi > old_hi or (lo - old_lo) % old_step != 0 or step % old_step != 0


def withdraw_item(conn: sqlite3.Connection, actor: activity.Actor, it: dict[str, Any], revision: int, by: str) -> dict[str, Any]:
    if it["revision"] != revision:
        raise Refused(409, "tenants_committee_item_moved")
    if it["state"] == "withdrawn":
        raise Refused(409, "tenants_committee_item_stopped")
    if conn.execute("SELECT 1 FROM tenant_committee_changes WHERE item_id = ? AND state IN ('applying', 'unknown')", (it["id"],)).fetchone():
        raise Refused(409, "tenants_committee_change_in_flight")  # a change being carried out is settled first
    for ch in conn.execute("SELECT id, state FROM tenant_committee_changes WHERE item_id = ? AND state IN ('queued', 'waiting_approval')",
                           (it["id"],)).fetchall():
        if I.move(conn, ch["id"], ch["state"], "withdrawn", reason="item_withdrawn"):
            activity.record(conn, action="committee.change_expired", actor=actor, building_id=it["building_id"],
                            detail={"item": it["id"], "change": ch["id"], "reason": "item_withdrawn"})
    stamp = now_iso()
    I.set_item(conn, it["id"], state="withdrawn", withdrawn_at=stamp, updated_by=by)
    activity.record(conn, action="committee.item_withdrawn", actor=actor, building_id=it["building_id"], detail={"item": it["id"]})
    return I.get_item(conn, it["id"])  # type: ignore[return-value]


# ---------------------------------------------------------------- carrying a change out

def _card_of(conn: sqlite3.Connection, member_id: str | None) -> str | None:
    if not member_id:
        return None
    row = conn.execute("SELECT card_id FROM tenant_committee_members WHERE id = ?", (member_id,)).fetchone()
    return row["card_id"] if row else None


def _log(conn: sqlite3.Connection, action: str, ch: dict[str, Any], actor: activity.Actor = SYSTEM, **detail: Any) -> None:
    activity.record(conn, action=action, actor=actor, card_id=_card_of(conn, ch.get("member_id")), building_id=ch["building_id"],
                    detail={"item": ch["item_id"], "change": ch["id"], **detail})


def _fail(conn: sqlite3.Connection, ch: dict[str, Any], from_state: str, reason: str, actor: activity.Actor = SYSTEM, **cols: Any) -> bool:
    if reason not in I.FAIL_REASONS:
        reason = "refused"
    to = I.close(conn, ch["id"], from_state, reason, **cols)
    if to is None:
        return False
    _log(conn, I.CLOSED_ACTION[to], ch, actor, reason=reason)
    return True


def seat_problem(conn: sqlite3.Connection, ch: dict[str, Any], item: dict[str, Any]) -> str | None:
    """The member's seat read again: the membership, the approved phone, the settings, the capacity and the phone kind of today."""
    if ch["by_kind"] != "member":
        return None
    card = _card_of(conn, ch["member_id"])
    if card is None:
        return "seat_lost"
    seat = C.seat(conn, card, ch["device_id"])
    if seat is None or seat.member_id != ch["member_id"] or seat.building_id != item["building_id"] or not seat.can.get("schedules"):
        return "seat_lost"
    if not device_kind_ok(conn, ch["device_id"]):
        return "seat_lost"
    return None


def device_kind_ok(conn: sqlite3.Connection, device_id: str) -> bool:
    from .tenants import gate_devices
    from .tenants import settings_doc as sd

    if sd.effective(conn, "committee.schedules_devices") == "app_and_browser":
        return True
    device = gate_devices.get(conn, device_id)
    return device is not None and gate_devices.rules_kind(dict(device)) == "android"


def _pairs(core: dict[str, Any], cls: dict[str, Any]) -> list[tuple[str, str, str]]:
    out: list[tuple[str, str, str]] = []
    for si, slot in enumerate(core["slots"]):
        for ai, a in enumerate(slot["actions"]):
            res = cls["slots"][si]["actions"][ai]
            if res["supported"] and a["entity_id"] and res["class"]:
                t = (a["service"], a["entity_id"], res["class"])
                if t not in out:
                    out.append(t)
    return out


def _applied(conn: sqlite3.Connection, ch: dict[str, Any], item: dict[str, Any], from_state: str, op_id: str | None, actor: activity.Actor,
             found: dict[str, Any] | None) -> None:
    """The change is in the schedule: the row, the item's value and fingerprint (read back after the write), the undo's original."""
    stamp = I.iso(I.now())
    row = store.cache_row(conn, item["schedule_id"])
    revision = row["revision"] if row is not None else None
    once = {"op_id": op_id} if op_id else {}  # written once (migration 0258): never NULL over the id an earlier step stored
    if not I.move(conn, ch["id"], from_state, "applied", applied_at=stamp, revision_after=revision, **once):
        return
    cols: dict[str, Any] = {"value": ch["value_to"]}
    if found is not None:
        cols["fingerprint"] = fingerprint(found, item["slot_index"], item["field"])
        cols["schedule_revision"] = model.revision(found) if revision is None else revision
    I.set_item(conn, item["id"], updated_by=ch.get("authority") or "system", **cols)
    _log(conn, "committee.change_applied", ch, actor, kind=ch["kind"], to=ch["value_to"])
    if ch["kind"] == "undo" and ch.get("undo_of"):
        orig = I.get_change(conn, ch["undo_of"])
        if orig is not None and orig["state"] == "applied" and I.move(conn, orig["id"], "applied", "undone"):
            _log(conn, "committee.change_undone", orig, actor, undo=ch["id"])


def _crid(ch: dict[str, Any]) -> str:
    """The client request id a change is handed to the schedule update path with (its operation row is found by it)."""
    return f"tc-{ch['id']}"


def _sent_disabled(conn: sqlite3.Connection, ch: dict[str, Any]) -> bool:
    """Row UNKNOWN-2750: the schedule was disabled when this change was handed over. The schedule update path writes it on its own
    operation row BEFORE the bridge call (`enabled: false` in what the operation asked for) and an unknown outcome keeps it; the row is
    the change's `op_id`, else the one of its authority and request id (a change left `applying` has no `op_id`)."""
    row = conn.execute("SELECT error FROM schedule_ops WHERE id = ?", (ch["op_id"],)).fetchone() if ch.get("op_id") else None
    if row is None and ch.get("authority"):
        row = conn.execute("SELECT error FROM schedule_ops WHERE principal_user_id = ? AND client_request_id = ?",
                           (ch["authority"], _crid(ch))).fetchone()
    try:
        asked = json.loads(row["error"] or "{}") if row is not None else {}
    except ValueError:  # an error code written over it (a failure other than a timeout): only the inline read knows
        return False
    return isinstance(asked, dict) and asked.get("enabled") is False


def _left_enabled(conn: sqlite3.Connection, ch: dict[str, Any], item: dict[str, Any], actor: activity.Actor, *, from_state: str = "unknown",
                  op_id: str | None = None) -> None:
    """The new value is in, but the schedule - disabled when the change was handed over - runs now. What the manager approved was a value
    of a disabled schedule, so the change is NOT `applied`: it fails with `left_enabled`. The item takes the value the schedule holds and
    stops (`left_enabled`, its log row) until a system administrator looks at it again; nothing is sent - not the change, not a disable.
    Two ways in, one ending: row UNKNOWN-2750 (recheck R1) - no answer, a read found it (`from_state` `unknown`); rows LEFT-ENABLED-2750
    and FRESH-READ-2750 - the update path ANSWERED and the fresh read after the answer found it (`from_state` `applying`, with the
    operation id of the answer)."""
    once = {"op_id": op_id} if op_id else {}  # written once (migration 0258): the unknown path stored it already
    if not _fail(conn, ch, from_state, "left_enabled", actor, **once):
        return
    I.set_item(conn, item["id"], value=ch["value_to"], updated_by="system")
    I.break_item(conn, I.get_item(conn, item["id"]) or item, "left_enabled", actor)


def _settle_read(conn: sqlite3.Connection, ch: dict[str, Any], item: dict[str, Any], actor: activity.Actor, *, disabled: bool = False,
                 from_state: str = "unknown", op_id: str | None = None, sent: str | None = None) -> str:
    """A change decided by a read of the schedule - never by sending it again: the new value there = applied (unless the schedule was
    disabled when the change was handed over and runs now - row UNKNOWN-2750: `left_enabled`); the old value = not applied, once
    UNKNOWN_HOLD_S passed since it was handed over (review F7: the component may apply it late, so the janitor reads again before
    deciding); anything else = the value moved (the item learns it or stops). `disabled`: what the executor's own read saw right before
    the hand-over (the inline read); a later read asks the operation row (`_sent_disabled`).
    Two ways in, ONE decision function: `from_state` `unknown` - no answer (the lost-answer path, the janitor); `applying` - the update
    path ANSWERED (row FRESH-READ-2750, the chain review's C2, C3 and I1): its answer says the call went through, not what the schedule
    holds now, so the same read decides, and `op_id` is the operation id of the answer. What cannot be decided yet - no read possible, or
    the old value inside the hold - stays `unknown` (an answered change moves there with its operation id), for the janitor's next read.
    THE REST OF THE SCHEDULE (REVIEW-FIX-2760, finding 6): the new value is proof of the change only in the schedule that was handed over
    (`sent`: its content fingerprint, known to the inline read; an undecided change leaves it on the item for the janitor's read, else the
    item's own fingerprint is compared). Anything else changed beside the value = `changed_outside`, and the item stops: what runs now was
    never exposed."""
    once = {"op_id": op_id} if op_id else {}  # written once (migration 0258): the unknown path stored it already and passes none

    def later() -> str:
        if from_state != "unknown":
            I.move(conn, ch["id"], from_state, "unknown", **once)
        if sent is not None and item["fingerprint"] != sent:
            conn.execute("UPDATE tenant_committee_items SET fingerprint = ? WHERE id = ?", (sent, item["id"]))
        return "unknown"

    try:
        found = store.MIRROR.fetch_item(item["schedule_id"], conn)
    except ApiError:
        return later()
    if found is None:
        _fail(conn, ch, from_state, "item_gone", actor, **once)
        I.break_item(conn, item, "schedule_gone", actor)
        return "failed"
    core = model.normalize(found)
    cur = value_of(core, item["slot_index"], item["field"])
    same = unchanged(item, found) or (sent is not None and content_fingerprint(core, item["slot_index"], item["field"]) == sent)
    if cur == ch["value_to"] and same:
        if core.get("enabled") and (disabled or _sent_disabled(conn, ch)):
            _left_enabled(conn, ch, item, actor, from_state=from_state, op_id=op_id)
            return "failed"
        _applied(conn, ch, item, from_state, op_id or ch.get("op_id"), actor, found)
        return "applied"
    if cur == ch["value_from"]:
        at = I.parse(ch.get("sent_at"))
        if at is not None and I.now() - at < dt.timedelta(seconds=I.UNKNOWN_HOLD_S):
            return later()
        _fail(conn, ch, from_state, "not_applied", actor, **once)
        return "failed"
    _fail(conn, ch, from_state, "changed_outside", actor, **once)
    _learn(conn, item, cur, found, actor)
    return "failed"


def _learn(conn: sqlite3.Connection, item: dict[str, Any], cur: int | None, found: dict[str, Any], actor: activity.Actor) -> None:
    """A value found outside: inside the bound and on its step, with the rest of the schedule unchanged, the item takes it; else it stops."""
    if cur is not None and I.value_problem(item, cur) is None and unchanged(item, found):
        if cur != item["value"]:
            I.set_item(conn, item["id"], value=cur, updated_by="system")
        return
    I.break_item(conn, item, "changed_outside", actor)


def carry_out(conn: sqlite3.Connection, ch: dict[str, Any], *, principal: Principal | None, request: Any = None, confirm_lowering: bool = False,
              decided_by: str | None = None, actor: activity.Actor = SYSTEM, dry: bool = False) -> dict[str, Any]:
    """Check a `queued` / `waiting_approval` change again and, when every rule still holds, write it through the schedule update path.
    `principal` None = an immediate change on the exposer's standing authority (the executor); else the approver's (or a manager's undo),
    with his `request` (his step-up) - his refusals (rights, lowering confirmation, step-up) are raised and leave the change as it was.
    The seat, the item, the bound, the step, the cap and the standing authority are judged before the schedule read and AGAIN after it
    (review F4: the read releases the write lock). On standing authority a sensitive content (review F2: a protected device too) and a
    disabled schedule (review F3) wait for a manager.
    `dry` (a manager's undo, before its row exists): every check, nothing written - a mismatch raises Refused(409) instead.
    Returns the change row as it ends."""
    standing = principal is None
    from_state = ch["state"]

    def stop(reason: str, broken: str | None = None, item_: dict[str, Any] | None = None) -> dict[str, Any]:
        if dry:
            raise Refused(409, "tenants_committee_not_possible", reason=reason)
        _fail(conn, ch, from_state, reason, actor)  # first: breaking the item fails its open requests with the generic reason
        if broken and item_ is not None:
            I.break_item(conn, item_, broken, actor)
        return I.get_change(conn, ch["id"]) or ch

    def recheck(item_: dict[str, Any]) -> dict[str, Any] | None:
        """Every rule of the rows as they are now. The change row as it ends = stop here; None = go on (a standing change's principal set)."""
        nonlocal principal
        if (p := seat_problem(conn, ch, item_)) is not None:
            return stop(p)
        if item_["state"] != "active":
            return stop("item_paused" if item_["state"] == "paused" else "needs_exposure")
        if standing and from_state == "queued":
            state, why = I.first_state(conn, item_)
            if state == "waiting_approval":
                I.move(conn, ch["id"], "queued", "waiting_approval", wait_reason=why)
                return I.get_change(conn, ch["id"]) or ch
        if (p := I.value_problem(item_, ch["value_to"])) is not None:
            return stop(p)
        if ch["kind"] == "change" and ch["by_kind"] == "member" and I.changes_today(conn, item_["id"], exclude=ch["id"]) >= I.per_day(conn):
            return stop("limited")
        if standing:
            principal = _standing(conn, item_)
            if principal is None:
                return stop("authority_lost", "authority_lost", item_)
        return None

    item = I.get_item(conn, ch["item_id"])
    if item is None or from_state not in ("queued", "waiting_approval"):
        return ch
    if (done := recheck(item)) is not None:
        return done
    assert principal is not None
    try:
        found = _fresh(conn, item["schedule_id"])
    except ApiError:
        if not standing:
            raise
        return stop("unavailable")
    if not dry:
        ch = I.get_change(conn, ch["id"]) or ch  # the read released the write lock: another path may have moved the rows
        item = I.get_item(conn, ch["item_id"]) or item
        if ch["state"] != from_state:
            return ch
        if (done := recheck(item)) is not None:  # review F4: a bound narrowed, a seat or a role ended while the read was in flight
            return done
    assert principal is not None
    if found is None:
        return stop("item_gone", "schedule_gone", item)
    core = model.normalize(found)
    ctx = _ctx(conn, principal, core)
    cls = model.classify(core, ctx.resolver)
    why = judge(core, cls)
    if why or not unchanged(item, found):
        return stop("changed_outside", {"class_forbidden": "forbidden_class", "not_understood": "not_understood"}.get(why or "", "changed_outside"), item)
    cur = value_of(core, item["slot_index"], item["field"])
    if cur != ch["value_from"]:
        if not dry:
            _learn(conn, item, cur, found, actor)
        return stop("value_moved")
    sensitive = content_sensitive(conn, core, cls) or bool(item["sensitive"])
    if standing and sensitive:  # a sensitive content never runs on standing authority (the item was not, or is no longer, plain)
        if from_state == "queued":
            I.move(conn, ch["id"], "queued", "waiting_approval", wait_reason="sensitive")
        if not item["sensitive"]:
            I.set_item(conn, item["id"], sensitive=1, lowering=int(bool(cls["lowering"])), updated_by="system")
        return I.get_change(conn, ch["id"]) or ch
    if standing and not core.get("enabled"):  # review F3: an edit of a disabled schedule may leave it enabled - a manager decides
        if from_state == "queued":
            I.move(conn, ch["id"], "queued", "waiting_approval", wait_reason="disabled")
        return I.get_change(conn, ch["id"]) or ch
    reasons = view.core_reasons(ctx, core, cls, strict=True)
    if reasons:
        if not standing:
            raise ops.reason_error(reasons[0])
        return stop("authority_lost", "authority_lost", item)
    w = ops.W(conn, principal, store.MIRROR.settings, f"committee-{ch['id']}", request=request)
    w.settles = False  # a lost answer is decided by `_settle_read`, which never sends anything - not even a disable (row UNKNOWN-2750)
    if not standing:
        ops.check_lowering(bool(cls["lowering"]), confirm_lowering)  # his explicit confirmation, before anything moves
        w.feature_on()
        w.writable()
        if core.get("enabled"):
            ops.save_step_up(w, _pairs(core, cls))  # his own fresh proof, when step-up is on for him
    if dry:
        return ch
    draft = with_value(core, item["slot_index"], item["field"], ch["value_to"])
    row = store.cache_row(conn, item["schedule_id"])
    revision = row["revision"] if row is not None else model.revision(found)
    moved: dict[str, Any] = {"authority": principal.user_id, "sent_at": I.iso(I.now())}
    if decided_by:
        moved.update(decided_by=decided_by, decided_at=I.iso(I.now()))
    if not I.move(conn, ch["id"], from_state, "applying", **moved):
        return I.get_change(conn, ch["id"]) or ch
    ch = I.get_change(conn, ch["id"]) or ch
    w.details.update(via="tenants.committee", committee_item=item["id"], committee_change=ch["id"], committee_member=ch.get("member_id"),
                     committee_kind=ch["kind"])
    crid = _crid(ch)
    disabled = not core.get("enabled")  # row UNKNOWN-2750: the schedule as handed over, for the inline settling read
    sent = content_fingerprint(core, item["slot_index"], item["field"])  # REVIEW-FIX-2760: and what it did, but for the exposed value
    try:
        _status, out = ops.update(w, item["schedule_id"], draft, revision, crid, bool(confirm_lowering) and not standing, None)
    except ApiError as exc:
        return _after_error(conn, ch, item, principal, crid, exc, standing, actor, disabled=disabled, content=sent)
    except Exception:  # noqa: BLE001 - an unexpected failure mid-write: the outcome is not known, so it is read, never sent again
        log.exception("a committee change failed unexpectedly")
        I.move(conn, ch["id"], "applying", "unknown")
        _settle_read(conn, I.get_change(conn, ch["id"]) or ch, item, actor, disabled=disabled, sent=sent)
        return I.get_change(conn, ch["id"]) or ch
    # row FRESH-READ-2750 (the chain review's C2, C3 and I1; question 2 = a): the answer says the call went through, not what the schedule
    # holds now. The update path's own re-read may have failed and left the cache stale (C2: a schedule left running looks disabled, so no
    # disable is tried and no warning raised); the component may answer `ok` and leave the slot as it was (C3); and the update path's
    # disable may have worked while its answer was lost, so its `not_disabled` warning is no proof either (I1). So neither the answer, its
    # warnings nor the cache decide: a fresh read does - a read, never a write - with the lost-answer path's own decision function. The
    # new value in a schedule disabled at the hand-over that runs now = left_enabled (review F3, rows UNKNOWN / LEFT-ENABLED); the new value
    # = applied; the old value = unknown, not_applied after the hold; anything else = changed_outside; no read = unknown with the
    # operation id of the answer, for the janitor
    _settle_read(conn, ch, item, actor, disabled=disabled, from_state="applying", op_id=(out or {}).get("op_id"), sent=sent)
    return I.get_change(conn, ch["id"]) or ch


def _after_error(conn: sqlite3.Connection, ch: dict[str, Any], item: dict[str, Any], principal: Principal, crid: str, exc: ApiError,
                 standing: bool, actor: activity.Actor, *, disabled: bool = False, content: str | None = None) -> dict[str, Any]:
    """The update path refused or broke. Nothing was sent unless its operation row exists (it is written right before the bridge call):
    then the component's own refusal is a plain failure, and anything else (a timeout, a lost link) is settled by a read. `disabled`:
    the schedule was disabled when handed over (row UNKNOWN-2750); `content`: its content fingerprint then (REVIEW-FIX-2760)."""
    sent = conn.execute("SELECT id, status FROM schedule_ops WHERE principal_user_id = ? AND client_request_id = ?",
                        (principal.user_id, crid)).fetchone()
    if sent is not None:
        if exc.code == "scheduler_refused":
            _fail(conn, ch, "applying", "refused", actor)
        else:
            I.move(conn, ch["id"], "applying", "unknown", op_id=sent["id"])
            _settle_read(conn, I.get_change(conn, ch["id"]) or ch, item, actor, disabled=disabled, sent=content)
        return I.get_change(conn, ch["id"]) or ch
    if exc.code == "schedule_changed":
        I.break_item(conn, item, "changed_outside", actor)
        _fail(conn, ch, "applying", "changed_outside", actor)
    elif exc.status == 403 and standing:
        I.break_item(conn, item, "authority_lost", actor)
        _fail(conn, ch, "applying", "authority_lost", actor)
    elif exc.status in (422, 400):
        _fail(conn, ch, "applying", "invalid", actor)
    elif exc.status in (429, 502, 503, 504) or exc.code in ("feature_disabled",):
        _fail(conn, ch, "applying", "unavailable", actor)
    else:
        _fail(conn, ch, "applying", "refused", actor)
    return I.get_change(conn, ch["id"]) or ch


# ---------------------------------------------------------------- the executor

def _one(db: Any, change_id: str) -> bool:
    with db.connection(label="tenants.committee.apply") as conn:
        ch = I.get_change(conn, change_id)
        if ch is None or ch["state"] != "queued":
            return False
        if ch["kind"] == "undo" and ch["by_kind"] == "member":
            orig = I.get_change(conn, ch["undo_of"]) if ch.get("undo_of") else None
            if orig is None or orig["state"] != "applied":
                _fail(conn, ch, "queued", "invalid")
                return True
        carry_out(conn, ch, principal=None)
        return True


def run_due(db: Any) -> int:
    """Carry out every queued change (oldest first) and settle what was left unknown or stale. Returns how many queued changes it took."""
    with db.connection(mode="read", label="tenants.committee.due") as conn:
        if conn.execute("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'tenant_committee_changes'").fetchone() is None:
            return 0
        ids = [r[0] for r in conn.execute("SELECT id FROM tenant_committee_changes WHERE state = 'queued' ORDER BY requested_at, rowid").fetchall()]
    n = 0
    for cid in ids:
        try:
            n += int(_one(db, cid))
        except Exception:  # noqa: BLE001 - one change never stops the others; it stays where it was
            log.exception("a committee change could not be carried out")
    settle_unknown(db)
    return n


def settle_unknown(db: Any) -> int:
    """`applying` rows older than APPLYING_STALE_S (the process stopped mid-write) become `unknown`; every `unknown` row is read once
    (an old value read inside the hold keeps it unknown for the next pass - review F7)."""
    stale = (dt.datetime.now(dt.timezone.utc) - dt.timedelta(seconds=I.APPLYING_STALE_S)).replace(microsecond=0).isoformat().replace("+00:00", "Z")
    done = 0
    with db.connection(label="tenants.committee.settle") as conn:
        for r in conn.execute("SELECT id FROM tenant_committee_changes WHERE state = 'applying' AND updated_at < ?", (stale,)).fetchall():
            I.move(conn, r["id"], "applying", "unknown")
        rows = [dict(r) for r in conn.execute("SELECT * FROM tenant_committee_changes WHERE state = 'unknown' ORDER BY requested_at").fetchall()]
    for ch in rows:
        with db.connection(label="tenants.committee.settle") as conn:
            item = I.get_item(conn, ch["item_id"])
            if item is not None and _settle_read(conn, ch, item, SYSTEM) != "unknown":
                done += 1
    return done


_WORK = threading.Lock()
_STATE = {"running": False, "again": False}


def _worker(db: Any) -> None:
    while True:
        with _WORK:
            _STATE["again"] = False
        try:
            run_due(db)
        except Exception:  # noqa: BLE001
            log.exception("the committee executor failed")
        with _WORK:
            if not _STATE["again"]:
                _STATE["running"] = False
                return


def wake(db: Any) -> None:
    """Registered with committee_items.wake: the gate's transaction closed with a new request. Inline in tests (SYNC), else one worker
    thread; always in an EMPTY context, so no request (and no request's step-up or identity) is ever borrowed."""
    if SYNC:
        contextvars.Context().run(run_due, db)
        return
    if not BACKGROUND:
        return
    with _WORK:
        if _STATE["running"]:
            _STATE["again"] = True
            return
        _STATE["running"] = True
    threading.Thread(target=contextvars.Context().run, args=(_worker, db), name="arx-committee-schedules", daemon=True).start()


def _reset_worker() -> None:
    with _WORK:
        _STATE.update(running=False, again=False)


register_reset(__name__, ("_STATE",), _reset_worker)
I.register_wake(wake)


# ---------------------------------------------------------------- the janitor

def janitor(db: Any, settings: Any = None) -> dict[str, int]:
    """Every pass: bind the mirror's settings when nothing did yet, take queued changes nothing took, expire requests nobody approved within
    a day, settle stale and unknown ones by a read, refresh the items' values from the cache, prune settled rows past the retention."""
    if settings is not None and store.MIRROR.settings is None:
        store.MIRROR.bind(db, settings)
    with db.connection(mode="read", label="tenants.committee.janitor") as conn:
        if conn.execute("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'tenant_committee_changes'").fetchone() is None:
            return {"expired": 0, "taken": 0, "pruned": 0}
    out = {"expired": expire_waiting(db), "taken": 0, "pruned": 0}
    out["taken"] = contextvars.Context().run(run_due, db)
    refresh_items(db)
    out["pruned"] = prune(db)
    return out


def expire_waiting(db: Any) -> int:
    since = I.iso(I.now() - dt.timedelta(hours=I.WAIT_EXPIRE_HOURS))
    n = 0
    with db.connection(label="tenants.committee.expire") as conn:
        for r in conn.execute("SELECT * FROM tenant_committee_changes WHERE state = 'waiting_approval' AND requested_at < ?", (since,)).fetchall():
            if I.move(conn, r["id"], "waiting_approval", "expired", reason=None):
                n += 1
                _log(conn, "committee.change_expired", dict(r), SYSTEM, reason="not_approved")
    return n


def refresh_items(db: Any) -> None:
    """The items' values against the cached schedules (no device call): a value changed outside inside the bound is learned; a schedule
    gone or changed otherwise stops the item."""
    with db.connection(label="tenants.committee.refresh") as conn:
        for it in [dict(r) for r in conn.execute("SELECT * FROM tenant_committee_items WHERE state IN ('active', 'paused')").fetchall()]:
            if I.open_change(conn, it["id"]) is not None:
                continue  # the executor reads it fresh
            row = store.cache_row(conn, it["schedule_id"])
            if row is None:
                continue  # the cache may be cold; a change reads the schedule fresh and stops the item if it is gone
            found = store.item_of(row)
            _learn(conn, it, value_of(model.normalize(found), it["slot_index"], it["field"]), found, SYSTEM)


def prune(db: Any) -> int:
    """Settled change rows past `retention.activity_months` (the delete trigger keeps live ones and the last 28 days); then withdrawn items
    with no change row left."""
    from .tenants import settings_doc as sd

    with db.connection(label="tenants.committee.prune") as conn:
        months = int(sd.effective(conn, "retention.activity_months"))
        cutoff = (dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=30 * months)).replace(microsecond=0).isoformat().replace("+00:00", "Z")
        n = conn.execute("DELETE FROM tenant_committee_changes WHERE state NOT IN ('queued', 'waiting_approval', 'applying', 'unknown') "
                         "AND requested_at < ? AND id NOT IN (SELECT undo_of FROM tenant_committee_changes WHERE undo_of IS NOT NULL "
                         "AND requested_at >= ?)", (cutoff, cutoff)).rowcount or 0
        conn.execute("DELETE FROM tenant_committee_items WHERE state = 'withdrawn' AND withdrawn_at < ? AND id NOT IN "
                     "(SELECT item_id FROM tenant_committee_changes)", (cutoff,))
    return int(n)


# ---------------------------------------------------------------- operator decisions

def approve(conn: sqlite3.Connection, principal: Principal, request: Any, actor: activity.Actor, ch: dict[str, Any], *, confirm_lowering: bool) -> dict[str, Any]:
    """A manager approves a waiting change: carried out now on HIS rights and request."""
    if ch["state"] != "waiting_approval":
        raise Refused(409, "tenants_committee_change_not_waiting")
    require_manage(conn, principal)
    return carry_out(conn, ch, principal=principal, request=request, confirm_lowering=confirm_lowering, decided_by=principal.user_id, actor=actor)


def decline(conn: sqlite3.Connection, principal: Principal, actor: activity.Actor, ch: dict[str, Any], reason: str) -> dict[str, Any]:
    if ch["state"] != "waiting_approval":
        raise Refused(409, "tenants_committee_change_not_waiting")
    if not I.move(conn, ch["id"], "waiting_approval", "declined", reason=reason, decided_by=principal.user_id, decided_at=I.iso(I.now())):
        raise Refused(409, "tenants_committee_change_not_waiting")
    _log(conn, "committee.change_declined", ch, actor, reason=reason)
    return I.get_change(conn, ch["id"])  # type: ignore[return-value]


def operator_undo(conn: sqlite3.Connection, principal: Principal, request: Any, actor: activity.Actor, ch: dict[str, Any], *,
                  confirm_lowering: bool) -> dict[str, Any]:
    """A manager reverses an applied change on his own rights: it must be the item's last applied change and its value still current."""
    require_manage(conn, principal)
    item = I.get_item(conn, ch["item_id"])
    if item is None or ch["state"] != "applied" or ch["kind"] != "change":
        raise Refused(409, "tenants_committee_no_undo")
    last = conn.execute("SELECT id FROM tenant_committee_changes WHERE item_id = ? AND state IN ('applied', 'undone') ORDER BY applied_at DESC, rowid DESC LIMIT 1",
                        (item["id"],)).fetchone()
    if last is None or last["id"] != ch["id"] or item["value"] != ch["value_to"] or I.open_change(conn, item["id"]) is not None:
        raise Refused(409, "tenants_committee_no_undo")
    probe = {"id": "", "item_id": item["id"], "building_id": item["building_id"], "kind": "undo", "by_kind": "user", "member_id": None,
             "device_id": None, "value_from": ch["value_to"], "value_to": ch["value_from"], "state": "waiting_approval"}
    carry_out(conn, probe, principal=principal, request=request, confirm_lowering=confirm_lowering, actor=actor, dry=True)  # refusals raise
    undo = I.record_change(conn, item, kind="undo", value_from=ch["value_to"], value_to=ch["value_from"], state="waiting_approval",
                           wait_reason=None, by_user=principal.user_id, undo_of=ch["id"])
    _log(conn, "committee.change_requested", undo, actor, kind="undo")
    return carry_out(conn, undo, principal=principal, request=request, confirm_lowering=confirm_lowering, decided_by=principal.user_id, actor=actor)


def holds_approve(conn: sqlite3.Connection, principal: Principal, building_id: str) -> bool:
    return authorize(conn, principal, COMMITTEE_APPROVE, ("building", building_id)).allowed
