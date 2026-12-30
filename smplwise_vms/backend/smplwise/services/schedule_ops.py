"""CR-014 (schedules): the write operations (docs/architecture/SCHEDULER_API.md §3.5-§3.15, §4, §5, §8).

Every change reaches the component ONLY through the bridge (`smplwise_bridge.schedule`, signed with the pairing secret,
executed with the caller's own HA context); never `scheduler.*` from the add-on, never `enable_all` / `disable_all`.
Each operation: the permission before the body, the audited refusals, the caller's rights over the OLD content and the
NEW draft (`schedule_view.action_reasons`), the safety validation (`schedule_model.validate_draft`), the explicit
confirmations, the creator's own alarm code verified and discarded (`routers/alarm.verify_code_for`), an op row before
anything is sent (idempotent per `client_request_id`), the bridge call (never retried), a fresh re-read, the owner of
record and the audit row. A call whose outcome is unknown is recorded as such and never re-sent: the schedules are read
again, and what the read proves is finished as usual (SCHEDULE-CREATE-UNKNOWN-2830)."""
from __future__ import annotations

import datetime as dt
import hashlib
import json
import re
import sqlite3
import threading
import time
import uuid
from contextlib import contextmanager, nullcontext
from typing import Any, Iterator

from ..audit import audit
from ..db import unlocked
from ..errors import ApiError, field_error, issue_problems
from ..rbac import INSTALLATION, Principal, authorize, note_grant, require
from . import default_names as dn
from . import door_path_guard as guard
from . import door_run_guard, ha_bridge, ha_sync, schedule_identity, service_identity
from . import schedule_model as model
from . import schedule_policy as policy
from . import schedule_target_view as place_view
from . import schedule_targets as targets
from . import schedule_view as view
from . import schedules as store
from ..test_reset import register_reset
from ..error_text import tpl

WRITES_PER_MIN = 30
PREVIEWS_PER_MIN = 60
RUN_MIN_GAP_S = 10.0
CREATE_HOLD_S = 90  # SCHEDULE-CREATE-UNKNOWN-2830: how long a create without an answer may still arrive; the device card waits as long
_RATE: dict[tuple[str, str], list[float]] = {}
_LAST_RUN: dict[str, float] = {}
_RATE_LOCK = threading.Lock()
DAY_SHORT = {"sun": "א׳", "mon": "ב׳", "tue": "ג׳", "wed": "ד׳", "thu": "ה׳", "fri": "ו׳", "sat": "ש׳"}

RIGHTS_ERRORS = {"no_manage_permission": (403, "forbidden", "אין הרשאה לפעולה זו בהיקף המבוקש."),
                 "sensitive_permission_required": (403, "sensitive_permission_required", "תזמון של אזעקה, מנעולים, דלתות ושערים דורש הרשאה לתזמון פעולות רגישות."),
                 "class_disabled": (422, "class_not_allowed", "סוג ההתקן אינו מותר בתזמונים (הגדרות › תזמונים).")}
# a validation problem code that becomes the HTTP error of the same name (§3.20); every other one is `validation`
PROMOTED = {
    "code_not_allowed": (422, "אסור לשמור קוד בתוך תזמון."),
    "action_not_allowed": (422, "הפעולה אינה מותרת בתזמון."),
    "class_not_allowed": (422, "סוג ההתקן אינו מותר בתזמונים (הגדרות › תזמונים)."),
    "alarm_managed_control": (422, "רכיב זה נשלט ממסך האזעקה ואינו נכנס לתזמון."),
    "media_managed_control": (422, "רכיב זה נשלט ממסך המולטימדיה ואינו נכנס לתזמון."),
    "alarm_code_needed": (422, "לוח האזעקה דורש קוד לפעולה זו. תזמון אינו שומר קודים, ולכן אי אפשר לתזמן אותה."),
    "lock_code_needed": (422, "המנעול דורש קוד. תזמון אינו שומר קודים, ולכן אי אפשר לתזמן אותו."),
    "arm_mode_not_supported": (422, "לוח האזעקה אינו תומך במצב דריכה זה."),
    "condition_domain_not_allowed": (422, "אפשר להתנות רק בחיישנים, חיישנים בינאריים, מתגי עזר או מצב השמש."),
    "slots_overlap": (422, "משבצות חופפות באותו תזמון."),
    "tags_not_supported": (422, "רכיב התזמונים בגרסה זו אינו שומר תגיות."),
    "disarm_not_allowed": (422, model.DISARM_REFUSAL),
    "service_not_supported": (422, "ההתקן אינו תומך בפעולה זו."),
    "bridge_too_old_for_action": (503, "נדרש עדכון של רכיב החיבור כדי לתזמן פעולה זו."),
    "script_field_unsupported": (422, "לסקריפט משתנה חובה שהמערכת אינה מציגה; אפשר לתזמן אותו רק ברכיב המקורי."),
    # 2026-10-04 follow-up: a script that disarms / unlocks without the administrator's mark; a media player outside the multimedia settings
    "script_not_approved": (422, model.SCRIPT_NOT_APPROVED),
    "media_not_approved": (422, model.REFUSAL_MESSAGES["media_not_approved"]),
    "media_disabled": (422, model.REFUSAL_MESSAGES["media_disabled"]),
}
BRIDGE_UNAVAILABLE = {
    "feature_disabled": ApiError(409, "feature_disabled", "התזמונים כבויים בהגדרות המערכת."),
    "component_missing": ApiError(503, "scheduler_unavailable", "התזמונים אינם זמינים כרגע."),
    "ha_unavailable": ApiError(503, "ha_unavailable", "תשתית המערכת אינה זמינה כרגע.", retryable=True),
    "bridge_missing": ApiError(503, "bridge_not_paired", "פעולות אלו דורשות את גשר SMPLWISE מותקן ומצומד."),
    "bridge_unpaired": ApiError(503, "bridge_not_paired", "פעולות אלו דורשות את גשר SMPLWISE מותקן ומצומד."),
    "bridge_too_old": ApiError(503, "bridge_too_old", "נדרש עדכון של רכיב החיבור כדי לשמור תזמונים."),
}


def reset_limits() -> None:
    """Tests: forget the rate limits and the run gaps."""
    with _RATE_LOCK:
        _RATE.clear()
        _LAST_RUN.clear()
        _UNKNOWN_RUN.clear()


def rate_limit(user_id: str, kind: str, limit: int) -> None:
    now = time.monotonic()
    with _RATE_LOCK:
        hits = [t for t in _RATE.get((user_id, kind), []) if now - t < 60.0]
        if len(hits) >= limit:
            _RATE[(user_id, kind)] = hits
            raise ApiError(429, "rate_limited", "יותר מדי שינויים ברצף; נסו שוב בעוד רגע.", retryable=True)
        hits.append(now)
        _RATE[(user_id, kind)] = hits


# ---------------------------------------------------------------- the writer

class W:
    """One write request: the caller, the connection, the context (rights, entities) and the audit trail."""

    def __init__(self, conn: sqlite3.Connection, principal: Principal, settings: Any, request_id: str | None = None, request: Any = None) -> None:
        self.conn, self.principal, self.settings, self.request_id = conn, principal, settings, request_id
        self.request = request  # SCHED-NESTED-2580: the HTTP request (the step-up of a run-now); None = the request `conn` serves, if any
        self.ctx = view.Ctx(conn, principal)
        self.details: dict[str, Any] = {}
        self.guessed: str | None = None  # a schedule taken for this request's own by its name and content alone (the answer was lost)
        self.settles = True  # a lost answer is settled here by a read; False = the caller has its own rule (services/committee_schedules.py)

    # -- audit

    def audit(self, action: str, decision: str, schedule_id: str | None, reason: str | None = None, **extra: Any) -> None:
        if decision == "allowed":
            self._note_grants(extra.get("entities") or self.details.get("entities") or [])
        audit(self.conn, actor=self.principal, action=action, decision=decision, resource_type="schedule", resource_id=schedule_id, reason=reason, request_id=self.request_id,
              details={**self.details, **extra})

    def _note_grants(self, entity_ids: list[str]) -> None:
        """T055: an allowed row names the binding, role and scope it was authorised under - the schedule.manage grant at the
        first action entity (and schedule.sensitive at the first sensitive one), noted last-wins for `audit`."""
        a = self.ctx.access
        sensitive = next((e for e in entity_ids if policy.is_sensitive((self.ctx.entity(e) or {}).get("class"), self.ctx.entity(e))), None)
        if sensitive:
            note_grant(a.decision(view.SENSITIVE, sensitive), view.SENSITIVE)
        note_grant(a.decision(view.MANAGE, entity_ids[0]) if entity_ids else authorize(self.conn, self.principal, view.MANAGE, INSTALLATION), view.MANAGE)

    @contextmanager
    def audited(self, action: str, schedule_id: str | None = None) -> Iterator[None]:
        """Every refusal inside is an audited `denied` row with the ApiError code (never a value of service data)."""
        try:
            yield
        except ApiError as exc:
            if (exc.details or {}).get("outcome") == "unknown":  # FIX-AUTOMATION3-2571 (VD3-04): may have run - not a refusal
                self.audit(action, "allowed", schedule_id, exc.code, status=exc.status, outcome="unknown")
            else:
                self.audit(action, "denied", schedule_id, exc.code, status=exc.status)
            raise

    # -- gates

    def require_manage(self) -> None:
        held = set(view.permissions_anywhere(self.conn, self.principal))
        if view.MANAGE not in held:
            require(self.conn, self.principal, view.MANAGE, INSTALLATION)

    def feature_on(self) -> None:
        if self.ctx.cfg["schedules.enabled"] != "true":
            raise ApiError(409, "feature_disabled", "התזמונים כבויים בהגדרות המערכת.")

    def writable(self, again: bool = False) -> None:
        if again:  # the schedules were read since the first look
            self.ctx._write = None
        ok, block = self.ctx.write_state()
        if not ok:
            raise BRIDGE_UNAVAILABLE[block or "ha_unavailable"]

    def rate(self) -> None:
        rate_limit(self.principal.user_id, "write", WRITES_PER_MIN)


# ---------------------------------------------------------------- rights -> errors

def reason_error(r: dict[str, Any]) -> ApiError:
    code = r["code"]
    if code == "station_read_only":  # AKUVOX-READONLY-2610 review round 2 (M7): a door of a read-only station - not a missing right
        from . import akuvox_readonly

        return ApiError(409, akuvox_readonly.READ_ONLY_CODE, r["message"], details={"entity_id": r.get("entity_id"), "reason": "phase_not_approved",
                                                                                     "stations": r.get("stations") or []})
    if r.get("_unknown_reason"):  # FIX-AUTOMATION3-2571: a scheduled item whose content (or a call) cannot be read - the VD2-01 rule
        return ApiError(403, "forbidden", r["message"], details={"entity_id": r.get("entity_id"), "reason": r["_unknown_reason"]})
    if code in RIGHTS_ERRORS:
        status, name, msg = RIGHTS_ERRORS[code]
        return ApiError(status, name, msg, details={"entity_id": r.get("entity_id")} if r.get("entity_id") else {})
    if r.get("_remote"):
        return ApiError(403, r["_remote"], r["message"])
    if code == "entity_not_controllable":
        return ApiError(403, "entity_not_controllable", r["message"], details={"entity_id": r.get("entity_id")})
    if code == "grant_required":
        if r.get("_member"):  # FIX-AUTOMATION3-2571: what a scheduled script / scene reaches - the member and the grant, as the run routes name them
            return ApiError(403, "grant_required", r["message"], details={"entity_id": r["_member"], "grant": r.get("_grant"), "item": r.get("entity_id")})
        return ApiError(403, "grant_required", r["message"], details={"entity_id": r.get("entity_id")})
    return ApiError(403, "forbidden", "אין הרשאה לפעולה זו בהיקף המבוקש.")


def problem_error(errors: list[dict[str, str]]) -> ApiError:
    """The 422 for a list of validation problems: the first promoted code names the error, else `validation`; the full
    list stays in `details.errors` (path / code / message)."""
    for p in errors:
        if p["code"] in PROMOTED:
            status, msg = PROMOTED[p["code"]]
            return field_error(msg, problems=issue_problems(errors), code=p["code"], status=status, legacy={"errors": errors}, extra={"path": p["path"]})
    first = errors[0]
    return field_error(tpl("ערך לא תקין — {path}: {message}", path=first['path'], message=first['message']), problems=issue_problems(errors), legacy={"errors": errors})


# ---------------------------------------------------------------- draft evaluation

class Evaluation:
    def __init__(self) -> None:
        self.errors: list[dict[str, str]] = []
        self.warnings: list[dict[str, str]] = []
        self.denials: list[ApiError] = []
        self.sensitive = False
        self.lowering = False
        self.classes: list[str] = []
        self.entities: list[str] = []
        self.pairs: list[tuple[str, str, str]] = []  # (service, entity, class)
        # SCHEDULE-AREA-TARGET-2850 (a draft with `target`)
        self.draft: dict[str, Any] = {}  # what is judged: the draft itself, or with the devices its place opens to now as the actions
        self.spec: dict[str, Any] | None = None  # the place that is being saved
        self.kept: targets.Target | None = None  # ... or the saved one the draft leaves as it is
        self.places: list[tuple[str, str]] = []  # of the schedule that is being edited


def _judge_place(w: W, draft: dict[str, Any], ev: Evaluation, kept: dict[str, Any] | None) -> dict[str, Any]:
    """SCHEDULE-AREA-TARGET-2850: check the place of a draft and return the draft with the devices it opens to now as its actions, so everything
    after this judges what the schedule would do. `kept`: the schedule whose place stays with whoever chose it when the draft asks for the same."""
    spec, slots = draft["target"], draft.get("slots") or []

    def bad(path: str, message: str, code: str = "validation") -> None:
        ev.errors.append({"path": path, "code": code, "message": message})

    if any(s.get("actions") for s in slots):
        bad("slots", "תזמון על מקום שלם לא מקבל גם התקנים. בחרו מקום או התקנים.")
    elif len(spec["slots"]) != len(slots):
        bad("target.slots", "לכל משבצת יש לבחור הדלקה או כיבוי.")
    if not view.place_targets(w.ctx):
        bad("target", PROMOTED["bridge_too_old_for_action"][1], "bridge_too_old_for_action")
    if ev.errors:
        return draft
    old: targets.Target | None = (kept or {}).get("target")
    if old is not None:
        ev.places = old.keys
        spec = {**spec, "excluded": list(dict.fromkeys([*spec["excluded"], *place_view.hidden_exclusions(w.ctx, old)]))}
    if kept is not None and old is not None and targets.same(old, spec):
        ev.kept, opened = old, kept["opened"]
    else:
        try:
            ev.spec, opened = targets.preview(w.conn, w.principal, spec, place_view.opener_of(w.ctx), ev.places)
        except ApiError as exc:
            if exc.status == 403:
                ev.denials.append(exc)
            elif exc.status == 422:
                bad("target." + str(((exc.details or {}).get("fields") or ["places"])[0]), exc.user_message)
            else:
                raise
            return draft
    return {**draft, "slots": [{**s, "actions": [{k: a[k] for k in ("service", "entity_id", "data")} for a in place_view.actions_of(opened[act], act)]} for s, act in zip(slots, targets.acts_in(spec))]}


def _write_place(w: W, ev: Evaluation, draft: dict[str, Any], schedule_id: str | None = None) -> dict[str, Any]:
    """The draft as the component gets it: one action with the target's id in every slot. A new target is written here, before anything is sent, so a
    slot that acts at once finds it. One the component never got is cleared later (`targets.prune`)."""
    if not draft.get("target"):
        return draft
    if ev.kept is not None:
        tid = ev.kept.id if schedule_id is not None else targets.copy_target(w.conn, ev.kept)
    else:
        tid = targets.save_target(w.conn, w.principal, schedule_id, ev.spec or draft["target"], place_view.opener_of(w.ctx), ev.places)
    return {**draft, "slots": [{**s, "actions": [model.run_action(tid)]} for s in draft["slots"]]}


def _place_draft(core: dict[str, Any]) -> dict[str, Any]:
    """`draft_from_core`, with the place of a schedule on a place."""
    out = draft_from_core(place_view.stored(core))
    if core.get("target"):
        out.update(target=targets.spec_of(core["target"]), slots=[{**s, "actions": []} for s in out["slots"]])
    return out


def _asked(draft: dict[str, Any]) -> str:
    """What a draft on a place asks for: its content has a new id every time, so a second press is known by this."""
    return hashlib.sha256(model.canonical(draft).encode("utf-8")).hexdigest()[:16]


def evaluate(w: W, draft: dict[str, Any], old_core: dict[str, Any] | None, *, creating: bool, inherited_days: list[str] | None = None, kept: dict[str, Any] | None = None) -> Evaluation:
    """Validation (422 problems as data) then the caller's rights over the draft's actions and the locked-condition rule
    (403 denials as ApiErrors). Nothing is raised here: the caller chooses (POST raises, preview reports). Entities are
    looked up as the CALLER sees them (`view.ScopedCtx`): one they cannot read is `entity_unknown`."""
    ctx = w.ctx
    sctx = view.ScopedCtx(ctx)
    ev = Evaluation()
    if old_core is not None:
        kept, old_core = old_core, place_view.stored(old_core)
    asked = draft
    ev.draft = draft = _judge_place(w, draft, ev, kept) if draft.get("target") else draft
    refused, ev.errors = ev.errors, []
    for slot in draft.get("slots") or []:
        for a in slot.get("actions") or []:
            if a.get("entity_id"):
                ctx.preload([a["entity_id"]])
    ctx.preload([c["entity_id"] for c in (draft.get("conditions") or {}).get("items") or [] if c.get("entity_id")])
    ev.errors, ev.warnings = model.validate_draft(asked, sctx, old=old_core, creating=creating, inherited_days=inherited_days)
    ev.errors = refused + ev.errors
    lock = condition_lock(ctx, old_core, draft)
    if lock is not None:  # a locked / unreadable condition is a 403 of its own, not "unknown entity"
        ev.errors = [e for e in ev.errors if not (e["code"] == "entity_unknown" and e["path"].startswith("conditions.items"))]
    classes: list[str] = []
    for slot in draft.get("slots") or []:
        for a in slot.get("actions") or []:
            eid = a.get("entity_id")
            info = sctx.entity(eid) if eid else None
            cls = info["class"] if info else None
            if not eid or cls is None or not policy.service_allowed(cls, a.get("service") or "", eid):
                continue
            if eid not in ev.entities:
                ev.entities.append(eid)
            pair = (a["service"], eid, cls)
            if pair not in ev.pairs:
                ev.pairs.append(pair)
            if cls not in classes:
                classes.append(cls)
            if policy.is_lowering(a["service"], cls, a.get("data") or {}, info):
                ev.lowering = True
            if policy.is_sensitive(cls, info):
                ev.sensitive = True
    ev.classes = [c for c in policy.ALL_CLASSES if c in classes]
    if ev.errors:
        return ev
    seen: set[str] = set()
    for service, eid, cls in ev.pairs:
        for r in view.action_reasons(ctx, service, eid, cls, strict=True):
            if r["code"] == "class_disabled":
                continue  # a class switched off is a validation error for new content (validate_draft), tolerated when unchanged
            key = f"{r['code']}|{eid}"
            if key not in seen:
                seen.add(key)
                ev.denials.append(reason_error(r))
    if lock is not None:
        ev.denials.append(lock)
    return ev


def _cond_key(c: dict[str, Any]) -> str:
    return model.canonical({"entity_id": c.get("entity_id"), "attribute": c.get("attribute") or "state", "match_type": c.get("match_type") or "is", "value": c.get("value")})


def condition_lock(ctx: view.Ctx, old_core: dict[str, Any] | None, draft: dict[str, Any]) -> ApiError | None:
    """§4.4: a condition whose entity the caller may not read is locked - it must reach the bridge unchanged (and `type` /
    `track` with it), else 403 `condition_locked`, and while one exists a condition may only be ADDED under "all of them"
    (review L7). A new condition needs a readable entity: for the caller anything else is an unknown entity (review L5)."""
    a = ctx.access

    def readable(eid: str) -> bool:
        return eid == ctx.shabbat_sensor or a.can_read_state(eid)

    block = draft.get("conditions") or {}
    new_items = block.get("items") or []
    new_keys = {_cond_key(c) for c in new_items}
    old_items = old_core["conditions"]["items"] if old_core else []
    old_keys = {_cond_key(c) for c in old_items}
    for c in old_items:
        if c.get("entity_id") and not readable(c["entity_id"]):
            name = ctx.name_of(c["entity_id"])
            msg = f"התנאי \"{name}\" מחוץ להרשאתך ואי אפשר לשנות או להסיר אותו."
            if _cond_key(c) not in new_keys:
                return ApiError(403, "condition_locked", msg, details={"entity_id": c["entity_id"]})
            new_type = block.get("type") or ("or" if new_items else None)
            if new_type != old_core["conditions"]["type"] or bool(block.get("track")) != bool(old_core["conditions"]["track"]):  # type: ignore[index]
                return ApiError(403, "condition_locked", msg, details={"entity_id": c["entity_id"]})
    added = [c for c in new_items if _cond_key(c) not in old_keys]
    # a NEW condition on an entity the caller cannot read is `entity_unknown` (validate_draft, review L5): no 403 that
    # confirms the entity exists and no friendly name for it
    locked = next((c for c in old_items if c.get("entity_id") and not readable(c["entity_id"])), None)
    if locked is not None and added and (block.get("type") or "or") != "and":
        # review L7: with "any of them" a readable condition that is always true (the sun) would defeat the locked one
        name = ctx.name_of(locked["entity_id"])
        return ApiError(403, "condition_locked", tpl("התנאי \"{name}\" מחוץ להרשאתך ואי אפשר לשנות או להסיר אותו.", name=name), details={"entity_id": locked["entity_id"]})
    return None


def requires_of(w: W, ev: Evaluation) -> dict[str, bool]:
    """§3.5 `requires`: whether this draft needs the sensitive permission, a lowering confirmation, an alarm code (the
    caller's own policy asks for one for an alarm action in it)."""
    need_code = bool(alarm_code_targets(w, [(s, e, c) for s, e, c in ev.pairs]))
    return {"sensitive_permission": ev.sensitive, "confirm_lowering": ev.lowering, "alarm_code": need_code}


def alarm_code_targets(w: W, pairs: list[tuple[str, str, str]]) -> list[tuple[str, str]]:
    """The (panel, arm | disarm) pairs whose creator code the caller must type: their own policy for that action is a
    code that can be verified here (`routers/alarm.code_plan_for`)."""
    from ..routers import alarm as alarm_router

    out: list[tuple[str, str]] = []
    for service, eid, cls in pairs:
        if cls != "alarm":
            continue
        kind = "disarm" if service == policy.LOWERING_ARM_OFF else "arm"
        if (eid, kind) in out:
            continue
        plan = alarm_router.code_plan_for(w.conn, w.principal, eid, kind)
        if plan["prompt"] in ("pin", "pin_missing", "unverifiable") or (plan["prompt"] == "panel" and plan["send"] != "typed"):
            out.append((eid, kind))
    return out


def verify_creator_codes(w: W, pairs: list[tuple[str, str, str]], typed: Any) -> None:
    """§5.6: verify the caller's OWN code for each alarm action (once per PIN / per panel code), then discard it. The
    alarm router's gate raises `code_required` (409), `wrong_code` (403) and `code_locked` (429)."""
    from ..routers import alarm as alarm_router

    done: set[str] = set()
    for eid, kind in alarm_code_targets(w, pairs):
        plan = alarm_router.code_plan_for(w.conn, w.principal, eid, kind)
        key = "pin" if plan["prompt"] == "pin" else f"{plan['prompt']}:{eid}:{kind}"
        if key in done:
            continue
        alarm_router.verify_code_for(w.conn, w.principal, w.settings, eid, kind, typed)
        done.add(key)
    typed = None  # noqa: F841 - never kept, logged or audited


def check_lowering(ev_lowering: bool, confirm: bool) -> None:
    if ev_lowering and confirm is not True:
        raise ApiError(409, "lowering_confirmation_required", "תזמון שמנטרל אזעקה, פותח נעילה, דלת או שער דורש אישור מפורש.")


# ---------------------------------------------------------------- the bridge

def _safe(text: Any) -> str:
    return re.sub(r"[^A-Za-z0-9_.\-]", "", str(text or ""))[:60] or "error"


_UNKNOWN_RUN: set[str] = set()  # R6AD-04: schedules whose last run-now may or may not have run (the next one asks a fresh confirmation)
WRITE_UNKNOWN_TEXT = "רכיב התזמונים לא ענה בזמן; ייתכן שהשינוי נשמר. רעננו לפני ניסיון נוסף."  # the sentence of `ha_client.call_bridge_schedule`
RUN_UNKNOWN_TEXT = "לא ידוע אם ההרצה בוצעה: הקשר נפסק אחרי שהבקשה נשלחה. בדקו את מצב ההתקנים לפני הרצה נוספת."


def _maybe_sent(exc: ApiError) -> bool:
    """R6AD-04: a transport error after the connection was made, or a 5xx status answered after the request left."""
    from .automation_ops import NOT_SENT_TRANSPORT_ERRORS

    det = exc.details or {}
    if exc.code == "ha_unavailable":
        return isinstance(det.get("error"), str) and det["error"] not in NOT_SENT_TRANSPORT_ERRORS
    return exc.code == "bridge_error" and int(det.get("status") or 0) >= 500


def outcome_unknown(exc: ApiError) -> bool:
    return (exc.details or {}).get("outcome") == "unknown"


def _unknown_error(op: str, error: Any) -> ApiError:
    return ApiError(504, "scheduler_timeout", RUN_UNKNOWN_TEXT if op == "run" else WRITE_UNKNOWN_TEXT, retryable=False, details={"outcome": "unknown", "error": error})


def bridge_call(w: W, op: str, op_id: str, *, schedule_id: str | None = None, schedule_entity_id: str | None = None, payload: dict[str, Any] | None = None, name: str | None = None,
                time_: str | None = None, skip_conditions: bool = False, sensitive: bool = False) -> dict[str, Any]:
    """One signed `smplwise_bridge.schedule` call, made with the request's write lock released. Never retried. A transport
    failure or an `ok: false` answer settles the op and raises. A request that may have reached the component (a time-out, a link that
    dropped after the send, a 5xx status, an answer that cannot be read) leaves the op `unknown` - it keeps its name / fingerprint, so a
    later pull may adopt what was made - and raises 504 `scheduler_timeout` with `outcome: unknown`, never retryable."""
    secret = ha_bridge.signing_key(w.conn)
    # USR2 P3: a local (Arx-only) principal acts through the service identity (`schedules` feature); refused = ApiError before the call
    subj = service_identity.subject(w.conn, w.principal, "schedules", bridge_service="schedule", item=op, request_id=w.request_id)
    body = {**subj, "op": op, "request_id": op_id, "schedule_id": schedule_id, "schedule_entity_id": schedule_entity_id, "payload": payload or {},
            "name": name, "time": time_, "skip_conditions": bool(skip_conditions), "sensitive": bool(sensitive)}
    signed = ha_bridge.sign(secret or "", body)
    tr = store.get_transport()
    try:
        with unlocked(w.conn):
            resp = tr.bridge(signed)
    except ApiError as exc:
        if exc.code == "scheduler_timeout":
            store.finish_op(w.conn, op_id, "unknown")
            exc.details = {**(exc.details or {}), "outcome": "unknown"}
            raise
        if _maybe_sent(exc):  # R6AD-04 for a run, SCHEDULE-CREATE-UNKNOWN-2830 for every write
            store.finish_op(w.conn, op_id, "unknown")
            raise _unknown_error(op, (exc.details or {}).get("error") or f"http_{(exc.details or {}).get('status')}") from None
        store.finish_op(w.conn, op_id, "failed", error=exc.code)
        raise
    finally:
        signed = None  # noqa: F841
    if not isinstance(resp, dict) or not resp:  # the service ran and its answer is empty or cannot be read (ha_client: `{}`)
        store.finish_op(w.conn, op_id, "unknown")
        raise _unknown_error(op, "bad_answer")
    if not resp.get("ok"):
        err = _safe(resp.get("error"))
        store.finish_op(w.conn, op_id, "failed", error=err)
        raise ApiError(502, "scheduler_refused", "רכיב התזמונים דחה את השינוי.", details={"error": err, "path": resp.get("path")})
    return resp


def _known_ids(w: W) -> set[str]:
    return {r[0] for r in w.conn.execute("SELECT schedule_id FROM schedule_cache").fetchall()}


def learn(w: W, resp: dict[str, Any], expected: dict[str, Any], before: set[str]) -> tuple[str, str | None] | None:
    """The id the bridge reports for a schedule it just made is trusted only when it names a schedule that did not exist
    before the call and whose content (name, days, slots, conditions) is what Arx sent; anything else is `id_unknown` and
    is never used to record an owner, disable, roll back or show a schedule (review M2)."""
    sid = resp.get("schedule_id")
    if not sid:
        return _learn_by_diff(w, expected, before)
    if not isinstance(sid, str) or sid in before:
        return None
    try:
        item = store.MIRROR.fetch_item(sid, w.conn)
    except ApiError:
        return None
    if item is None or model.fingerprint(item) != model.fingerprint(expected):
        return None
    entity = item.get("entity_id") if isinstance(item.get("entity_id"), str) else resp.get("entity_id")
    return sid, entity


def _learn_by_diff(w: W, expected: dict[str, Any], before: set[str], lost: str | None = None) -> tuple[str, str | None] | None:
    """The component's add / copy return nothing (no `return_response`, verified), so a new id is learned by DIFF: the
    component's own list (WS `scheduler`) shows the new item immediately, faster than the registry. The ONE new item whose
    content is what Arx sent is that schedule; none or several is `id_unknown`. `lost`: the op whose answer did not come - then no
    other request of Arx may be waiting for the same schedule (the fingerprint holds the name too)."""
    try:
        store.MIRROR.pull(w.conn, "learn")
    except ApiError:
        return None
    fp = model.fingerprint(expected)
    found = [r for r in store.cache_rows(w.conn) if r["schedule_id"] not in before and model.fingerprint(store.item_of(r)) == fp]
    if lost is not None and store.waiting_for(w.conn, expected.get("name") or "", fp, besides=lost):
        return None
    if len(found) != 1:
        return None
    return found[0]["schedule_id"], found[0]["entity_id"]


def _make(w: W, op: str, op_id: str, expected: dict[str, Any], before: set[str], **call: Any) -> tuple[str, str | None] | None:
    """An `add` / `copy` and the (id, entity) it made; None = made, but its id is not known (`_unknown`). When the answer is lost the list is
    read once: the new schedule with exactly the content Arx sent is this one. Not there = the 504 of `bridge_call`: it may still arrive."""
    try:
        resp = bridge_call(w, op, op_id, **call)
    except ApiError as exc:
        if not outcome_unknown(exc):
            raise
        store.finish_op(w.conn, op_id, "pending")  # the caller is still here: the pull inside must not adopt it as an abandoned one
        learned = _learn_by_diff(w, expected, before, op_id)
        if learned is None:
            store.finish_op(w.conn, op_id, "unknown")
            raise
        w.guessed = learned[0]
        return learned
    return learn(w, resp, expected, before)


def _read_back(w: W, schedule_id: str) -> tuple[bool, dict[str, Any] | None]:
    """(whether the component answered, the schedule as it is now or None when it is gone)."""
    try:
        return True, store.MIRROR.fetch_item(schedule_id, w.conn)
    except ApiError:
        return False, None


def _change(w: W, op: str, op_id: str, done: Any, **call: Any) -> None:
    """A write to a schedule that exists. When the answer is lost the schedule is read once, and `done(item or None)` says whether the change
    is in it; otherwise the 504 of `bridge_call` goes on (it may still be applied). Nothing is sent again."""
    try:
        bridge_call(w, op, op_id, **call)
    except ApiError as exc:
        if not outcome_unknown(exc) or not w.settles:
            raise
        answered, item = _read_back(w, call["schedule_id"])
        if not answered or not done(item):
            raise


def _is(enabled: bool) -> Any:
    return lambda item: item is not None and model.normalize(item)["enabled"] is enabled


def _edited(old: dict[str, Any], payload: dict[str, Any]) -> Any:
    """The schedule changed and holds what the edit asked for (a change by someone else beside it is not proof)."""
    want = {**old, **payload}

    def done(item: dict[str, Any] | None) -> bool:
        if item is None or model.revision(item) == model.revision(old) or model.fingerprint(item) != model.fingerprint(want):
            return False
        a, b = model.normalize(item), model.normalize(want)
        return all(a[k] == b[k] for k in ("start_date", "end_date", "repeat", "tags"))

    return done


def _left_enabled(w: W, schedule_id: str | None) -> list[dict[str, str]]:
    """The warning of a schedule that was asked for disabled and is enabled now (the review names it as `requested_disabled`)."""
    row = store.cache_row(w.conn, schedule_id) if schedule_id else None
    return [dict(view.NOT_DISABLED)] if row is not None and model.normalize(store.item_of(row))["enabled"] else []


def _disable_made(w: W, op_id: str, schedule_id: str, entity_id: str | None, sensitive: bool) -> list[dict[str, str]]:
    """A new schedule that was asked for disabled: a failure is never silent (CD2-11) - audited, and a warning in the answer. One that was only
    taken for this request's own is not switched off: it may be somebody else's, so the person is told and decides."""
    if schedule_id == w.guessed:
        return _left_enabled(w, schedule_id)
    try:
        _change(w, "disable", op_id, _is(False), schedule_id=schedule_id, schedule_entity_id=entity_id, sensitive=sensitive)
        return []
    except ApiError as exc:
        _audit_disable(w, schedule_id, exc)
        return [dict(view.NOT_DISABLED)]


def _audit_disable(w: W, schedule_id: str, exc: ApiError) -> None:
    if outcome_unknown(exc):
        w.audit("schedule.disable", "allowed", schedule_id, exc.code, outcome="unknown")
    else:
        w.audit("schedule.disable", "denied", schedule_id, exc.code)


def _lost_create(w: W, meta: dict[str, Any]) -> sqlite3.Row | None:
    """The last create of this person within the adoption hour whose answer was lost (still `unknown`, or found later) and that has `meta`."""
    rows = w.conn.execute("SELECT * FROM schedule_ops WHERE principal_user_id = ? AND op = 'create' AND status IN ('unknown', 'ok') AND requested_at >= ? "
                          "ORDER BY requested_at DESC, rowid DESC", (w.principal.user_id, store._iso(store.MIRROR.now() - dt.timedelta(hours=1)))).fetchall()
    return next((r for r in rows if (r["status"] == "unknown" or store._op_field(r, "adopted")) and all(store._op_field(r, k) == v for k, v in meta.items())), None)


def _same_create(w: W, meta: dict[str, Any]) -> tuple[int, dict[str, Any]] | None:
    """Another press (a new key) for a create of this person whose answer was lost, within the adoption hour: never a second schedule. The list
    is read first. The schedule is there = that one is the answer. Not there, or not readable, and it may still arrive = `unknown` again.
    A read that worked CREATE_HOLD_S after it was asked for and does not show it = it was not made: None, and this request makes it."""
    now, op = store.MIRROR.now(), _lost_create(w, meta)
    if op is None:
        return None
    read = "error" not in store.MIRROR.pull(w.conn, "retry")
    op = w.conn.execute("SELECT * FROM schedule_ops WHERE id = ?", (op["id"],)).fetchone()
    if op["status"] == "ok":
        row = store.cache_row(w.conn, op["schedule_id"])
        if row is None or model.fingerprint(store.item_of(row)) != store._op_field(op, "fp"):
            return None  # deleted or changed since: this is a new schedule
        if meta["enabled"] and not model.normalize(store.item_of(row))["enabled"]:
            return None  # switched off since: an active one is asked for, and is made
        w.audit("schedule.create", "allowed", op["schedule_id"], "already_made", op_id=op["id"])
        return _created(w, row, op["id"], [] if meta["enabled"] else _left_enabled(w, op["schedule_id"]))
    asked = store._parse(op["requested_at"])
    if read and asked is not None and (now - asked).total_seconds() >= CREATE_HOLD_S:
        store.finish_op(w.conn, op["id"], "failed", error="not_made")
        return None
    w.audit("schedule.create", "allowed", None, "outcome_unknown", op_id=op["id"], outcome="unknown")
    return replay(w, op, "create", "create")


def _unknown(w: W, op_id: str, meta: dict[str, Any], action: str) -> tuple[int, dict[str, Any]]:
    """The outcome is unknown (no id the add-on can verify): the op keeps what it asked for (`meta`, `enabled` included, so an
    adoption can finish it), and the attempt is audited like any other write (review R1)."""
    store.finish_op(w.conn, op_id, "unknown", error=json.dumps({**meta, "error": "id_unknown"}, ensure_ascii=False))
    w.audit(action, "allowed", None, "id_unknown", op_id=op_id)
    return 202, {"status": "unknown", "op_id": op_id, "message": "התזמון נשלח; יופיע ברשימה לאחר אישור."}


def keep_disabled(w: W, op_id: str, schedule_id: str, entity_id: str | None, sensitive: bool) -> list[dict[str, str]]:
    """Owner rule: only a CREATE is enabled by default. A schedule that was disabled before an edit / split / copy must be
    disabled after it. Whether the component's `edit` keeps a disabled schedule disabled is UNVERIFIED (the phase-0 edits were
    made on enabled schedules), so the state is read back and, when it is enabled, the disable is re-applied through the
    ordinary bridge path. A failure is returned as a warning and stays in the review as `requested_disabled`."""
    row = store.cache_row(w.conn, schedule_id)
    if row is None or not model.normalize(store.item_of(row))["enabled"]:
        return []
    if schedule_id == w.guessed:
        return _left_enabled(w, schedule_id)
    sub_id, _ = store.begin_op(w.conn, w.principal, f"{op_id}:keep-disabled", "keep_disabled", schedule_id)  # its own record: a refusal must not overwrite the parent op
    try:
        _change(w, "disable", sub_id, _is(False), schedule_id=schedule_id, schedule_entity_id=entity_id, sensitive=sensitive)
        store.finish_op(w.conn, sub_id, "ok", schedule_id=schedule_id)
        reread(w, schedule_id)
        return []
    except ApiError as exc:
        _audit_disable(w, schedule_id, exc)
        return [{"path": "enabled", "code": "not_disabled", "message": "התזמון היה מושבת אך נשאר פעיל אחרי השינוי; השביתו אותו ידנית."}]


def reread(w: W, schedule_id: str) -> sqlite3.Row | None:
    """A fresh read of the schedule after a write (the cache row); a failed re-read keeps what the cache had."""
    try:
        store.MIRROR.fetch_item(schedule_id, w.conn)
    except ApiError:
        pass
    return store.cache_row(w.conn, schedule_id)


def schedule_view_of(w: W, row: sqlite3.Row, *, detail: bool = False) -> dict[str, Any]:
    w.ctx.preload(model.action_entities(view.core_of(w.ctx, store.item_of(row))) + [row["entity_id"] or ""])
    meta = store.meta_rows(w.conn).get(row["schedule_id"])
    runs = view.last_runs(w.conn, [row["schedule_id"]])
    return view.build_schedule(w.ctx, row, meta, runs.get(row["schedule_id"]), detail=detail)


def op_details(w: W, op_id: str, ev: "Evaluation | None", revision_before: str | None, revision_after: str | None, conditions: list[str] | None = None, diff: dict[str, Any] | None = None) -> dict[str, Any]:
    d: dict[str, Any] = {"op_id": op_id, "revision_before": revision_before, "revision_after": revision_after}
    if ev is not None:
        d.update(entities=ev.entities, classes=ev.classes, sensitive=ev.sensitive, lowering=ev.lowering)
    if conditions is not None:
        d["conditions"] = conditions
    if diff is not None:
        d["diff"] = diff
    return d


def cond_entities(draft: dict[str, Any]) -> list[str]:
    return [c["entity_id"] for c in (draft.get("conditions") or {}).get("items") or [] if c.get("entity_id")]


# ---------------------------------------------------------------- lookups

def find_visible(w: W, schedule_id: str) -> tuple[sqlite3.Row, dict[str, Any]]:
    """The cached schedule the caller may see, else 404 `schedule_not_found` (invisible = unknown)."""
    row = store.cache_row(w.conn, schedule_id)
    if row is None:
        raise ApiError(404, "schedule_not_found", "התזמון לא נמצא.")
    core = view.core_of(w.ctx, store.item_of(row))
    w.ctx.preload(model.action_entities(core) + [c["entity_id"] for c in core["conditions"]["items"] if c["entity_id"]])
    if not view.is_visible(w.ctx, core):
        raise ApiError(404, "schedule_not_found", "התזמון לא נמצא.")
    return row, core


def fresh(w: W, schedule_id: str) -> tuple[dict[str, Any], sqlite3.Row, dict[str, Any]]:
    """The current item straight from the component (writes are decided on a fresh read, never on the cache)."""
    item = store.MIRROR.fetch_item(schedule_id, w.conn)
    if item is None:
        raise ApiError(404, "schedule_not_found", "התזמון לא נמצא.")
    row = store.cache_row(w.conn, schedule_id)
    core = view.core_of(w.ctx, item)
    w.ctx.preload(model.action_entities(core) + [c["entity_id"] for c in core["conditions"]["items"] if c["entity_id"]])
    if not view.is_visible(w.ctx, core):
        raise ApiError(404, "schedule_not_found", "התזמון לא נמצא.")
    return item, row, core  # type: ignore[return-value]


@contextmanager
def _asked_to_stop(w: W, schedule_id: str) -> Iterator[None]:
    """A person deletes or turns off through Arx a schedule that ran once and is gone already: nothing is left to change, and it is still what they asked for."""
    try:
        yield
    except ApiError as exc:
        if exc.code == "schedule_not_found":
            _not_made_up(w, schedule_id)
        raise


def _not_made_up(w: W, schedule_id: str) -> None:
    """The hour that Arx missed is not made up for any more. Only for whoever could have changed the schedule while it was there."""
    from . import schedule_target_order, schedule_targets

    kept = schedule_targets.left(w.conn, schedule_id)
    if kept is None:
        return
    core = view.core_of(w.ctx, kept["item"])
    cls = model.classify(core, w.ctx.resolver)
    if view.is_visible(w.ctx, core) and cls["understood"] and not view.core_reasons(w.ctx, core, cls, strict=False):
        schedule_target_order.note_stopped(w.conn, schedule_id)


def old_rights(w: W, core: dict[str, Any], cls: dict[str, Any], *, strict: bool = True) -> None:
    """The caller's rights over the CURRENT content: the first missing one is the error. Not understood content is never
    edited (422 `unsupported_content`)."""
    for r in view.core_reasons(w.ctx, core, cls, strict=strict):
        raise reason_error(r)


def snapshot_entities(w: W, core: dict[str, Any]) -> list[dict[str, Any]]:
    out = []
    for e in model.action_entities(core):
        info = w.ctx.entity(e)
        out.append({"entity_id": e, "name": info["name"] if info else e, "domain": e.split(".", 1)[0], "role": "action", "area_id": info["area_id"] if info else None,
                    "area_name": info["area_name"] if info else None, "floor_id": info["floor_id"] if info else None, "floor_name": info["floor_name"] if info else None,
                    "class": info["class"] if info else None, "sensitive": bool(info and policy.is_sensitive(info["class"], info)), "available": bool(info and info["available"])})
    return out


def draft_from_core(core: dict[str, Any]) -> dict[str, Any]:
    """A read schedule as a draft (stored strings kept)."""
    return {
        "name": core["name"] or "", "weekdays": list(core["weekdays"]), "start_date": core["start_date"], "end_date": core["end_date"], "repeat": core["repeat"], "tags": list(core["tags"]),
        "conditions": {"items": [dict(c) for c in core["conditions"]["items"]], "type": core["conditions"]["type"], "track": core["conditions"]["track"]},
        "slots": [{"start": s["start"]["raw"], "stop": s["stop"]["raw"] if s["stop"] else None,
                   "actions": [{"service": a["service"], "entity_id": a["entity_id"], "data": dict(a["data"])} for a in s["actions"]]} for s in core["slots"]],
    }


# ---------------------------------------------------------------- replays (idempotency)

MISMATCH = ApiError(409, "idempotency_conflict", "מפתח הבקשה כבר שימש לפעולה אחרת; שלחו בקשה עם מפתח חדש.")


def visible_view(w: W, row: sqlite3.Row) -> dict[str, Any]:
    """The schedule as the caller may see it - 404 when a reduced-rights caller (or a schedule that turned out hidden) may not."""
    core = view.core_of(w.ctx, store.item_of(row))
    w.ctx.preload(model.action_entities(core) + [c["entity_id"] for c in core["conditions"]["items"] if c["entity_id"]])
    if not view.is_visible(w.ctx, core):
        raise ApiError(404, "schedule_not_found", "התזמון לא נמצא.")
    return schedule_view_of(w, row)


def replay(w: W, prev: sqlite3.Row, shape: str, op: str, schedule_id: str | None = None, meta: dict[str, Any] | None = None) -> tuple[int, dict[str, Any]]:
    """A repeated client_request_id answers as the first request did - but only for the SAME operation on the SAME schedule
    (`op`, `schedule_id`, and `meta` fields of the op's record), and never shows more than the caller may see NOW."""
    if prev["op"] != op or (schedule_id is not None and prev["schedule_id"] != schedule_id):
        raise MISMATCH
    for key, value in (meta or {}).items():
        if store._op_field(prev, key) != value:
            raise MISMATCH
    status = prev["status"]
    if status == "pending":
        raise ApiError(409, "op_pending", "הבקשה הקודמת עדיין מתבצעת.", retryable=True)
    if status == "failed":
        raise ApiError(409, "op_failed", "הבקשה הקודמת נכשלה; שלחו בקשה חדשה.", details={"error": _safe(prev["error"])})
    if status == "unknown":
        return 202, {"status": "unknown", "op_id": prev["id"], "message": "התזמון נשלח; יופיע ברשימה לאחר אישור."}
    if shape == "run":
        return 202, {"run_id": prev["id"], "note": "הבקשה נשלחה; התוצאה תופיע בהרצות."}
    row = store.cache_row(w.conn, prev["schedule_id"]) if prev["schedule_id"] else None
    if row is None:
        return 200, {"status": "ok", "op_id": prev["id"]}
    sched = visible_view(w, row)
    if shape == "enable":
        return 200, {"schedule": sched, "changed": True}
    if shape == "create" and store._op_field(prev, "enabled") is False:
        sched["warnings"] = sched["warnings"] + _left_enabled(w, prev["schedule_id"])
    return (201 if shape == "create" else 200), {"schedule": sched, "op_id": prev["id"]}


def _begin(w: W, client_request_id: str, op: str, schedule_id: str | None, shape: str, error: dict[str, Any] | None = None, meta: dict[str, Any] | None = None) -> tuple[str, tuple[int, dict[str, Any]] | None]:
    """Record the operation before anything is sent. When another request with this key got in between the first look and
    now (the write lock is released around the fresh read), its answer is this request's: (op id, that answer) - the bridge
    is never called twice for one key (review L4)."""
    op_id, prev = store.begin_op(w.conn, w.principal, client_request_id, op, schedule_id, error=json.dumps(error, ensure_ascii=False) if error else None)
    if prev is not None:
        return op_id, replay(w, prev, shape, op, schedule_id, meta)
    return op_id, None


def _prev(w: W, client_request_id: str) -> sqlite3.Row | None:
    return w.conn.execute("SELECT * FROM schedule_ops WHERE principal_user_id = ? AND client_request_id = ?", (w.principal.user_id, client_request_id)).fetchone()


# ---------------------------------------------------------------- create (§3.6)

def _created(w: W, row: sqlite3.Row | None, op_id: str, warnings: list[dict[str, str]] | None = None) -> tuple[int, dict[str, Any]]:
    """The 201 answer for a schedule Arx made: shown only when the caller may see it (else the outcome is `unknown`)."""
    if row is not None:
        try:
            sched = visible_view(w, row)
        except ApiError:
            row = None
    if row is None:
        return 202, {"status": "unknown", "op_id": op_id, "message": "התזמון נשלח; יופיע ברשימה לאחר אישור."}
    sched["warnings"] = sched["warnings"] + (warnings or [])
    return 201, {"schedule": sched, "op_id": op_id}


def create(w: W, draft: dict[str, Any], enabled: bool, client_request_id: str, confirm_lowering: bool, alarm_code: Any) -> tuple[int, dict[str, Any]]:
    w.require_manage()
    draft = model.canonical_draft(draft)  # an action shown from an older stored form comes back in the one form Arx writes
    with w.audited("schedule.create"):
        w.feature_on()
        prev = _prev(w, client_request_id)
        if prev is not None:
            return replay(w, prev, "create", "create")
        w.rate()
        if _lost_create(w, {"name": draft.get("name") or ""}) is None:
            w.writable()  # a failed read blocks every write; a second press for a lost create is answered by `_same_create`, which reads again
        ev = evaluate(w, draft, None, creating=True)
        if ev.errors:
            raise problem_error(ev.errors)
        guard.check_schedule(w.conn, ev.draft, None)  # CR-033 D8
        if ev.denials:
            raise ev.denials[0]
        schedule_identity.check(w.conn, w.principal, ev.draft, op="add", request_id=w.request_id)  # SCHEDIMPACT-295 (review 4 V-02)
        w.details.update(entities=ev.entities, classes=ev.classes, sensitive=ev.sensitive, lowering=ev.lowering, conditions=cond_entities(draft))
        check_lowering(ev.lowering, confirm_lowering)
        if enabled:
            save_step_up(w, ev.pairs)  # R6RA-02
        verify_creator_codes(w, ev.pairs, alarm_code)
        alarm_code = None
        payload = model.to_component_payload(draft, None)
        meta = {"name": draft.get("name") or "", "enabled": bool(enabled), **({"asked": _asked(draft)} if draft.get("target") else {"fp": model.fingerprint(payload)})}
        same = _same_create(w, meta)
        if same is not None:
            return same
        w.writable(again=True)
        if draft.get("target"):
            draft = _write_place(w, ev, draft)
            payload = model.to_component_payload(draft, None)
            meta["fp"] = model.fingerprint(payload)
        op_id, again = _begin(w, client_request_id, "create", None, "create", meta)
        if again:
            return again
        before = _known_ids(w)
        learned = _make(w, "add", op_id, payload, before, payload=payload, sensitive=ev.sensitive)
        if learned is None:
            return _unknown(w, op_id, meta, "schedule.create")
        sid, entity = learned
        warnings = [] if enabled else _disable_made(w, op_id, sid, entity, ev.sensitive)
        row = reread(w, sid)
        store.finish_op(w.conn, op_id, "ok", schedule_id=sid)
        store.note_arx_write(w.conn, sid, w.principal, created=True)
        w.audit("schedule.create", "allowed", sid, **op_details(w, op_id, ev, None, row["revision"] if row is not None else None, cond_entities(draft), model.diff_summary(None, draft)))
        return _created(w, row, op_id, warnings)


# ---------------------------------------------------------------- update (§3.7)

def update(w: W, schedule_id: str, draft: dict[str, Any], base_revision: str, client_request_id: str, confirm_lowering: bool, alarm_code: Any) -> tuple[int, dict[str, Any]]:
    w.require_manage()
    draft = model.canonical_draft(draft)
    with w.audited("schedule.update", schedule_id):
        w.feature_on()
        find_visible(w, schedule_id)
        prev = _prev(w, client_request_id)
        if prev is not None:
            return replay(w, prev, "update", "update", schedule_id)
        w.rate()
        w.writable()
        item, row, core = fresh(w, schedule_id)
        cls = model.classify(core, w.ctx.resolver)
        if not cls["understood"]:
            raise ApiError(422, "unsupported_content", "התזמון כולל תוכן שהמערכת אינה מציגה במלואו; אפשר לערוך אותו רק ברכיב המקורי.")
        old_rights(w, core, cls)
        revision = row["revision"]
        if base_revision != revision:
            current = schedule_view_of(w, row)
            raise ApiError(409, "schedule_changed", "התזמון שונה במקום אחר. טענו את הגרסה העדכנית והחליטו מה לשמור.",
                           details={"current": current, "base_revision": base_revision, "current_revision": revision})
        ev = evaluate(w, draft, core, creating=False)
        if ev.errors:
            raise problem_error(ev.errors)
        guard.check_schedule(w.conn, ev.draft, core)  # CR-033 D8
        if ev.denials:
            raise ev.denials[0]
        schedule_identity.check(w.conn, w.principal, ev.draft, op="edit", request_id=w.request_id)  # SCHEDIMPACT-295 (review 4 V-02)
        w.details.update(entities=ev.entities, classes=ev.classes, sensitive=ev.sensitive, lowering=ev.lowering, conditions=cond_entities(draft))
        check_lowering(ev.lowering, confirm_lowering)
        if core.get("enabled"):
            save_step_up(w, ev.pairs)  # R6RA-02: an edit of an enabled schedule goes live at once
        verify_creator_codes(w, ev.pairs, alarm_code)
        alarm_code = None
        draft = _write_place(w, ev, draft, schedule_id)
        diff = model.diff_summary(place_view.stored(core), draft)
        payload = model.to_component_payload(draft, item)
        if not payload:
            return 200, {"schedule": schedule_view_of(w, row), "op_id": None}
        op_id, again = _begin(w, client_request_id, "update", schedule_id, "update", None if core["enabled"] else {"enabled": False})
        if again:
            return again
        _change(w, "edit", op_id, _edited(item, payload), schedule_id=schedule_id, schedule_entity_id=core["entity_id"], payload=payload, sensitive=ev.sensitive)
        new_row = reread(w, schedule_id)
        warnings = [] if core["enabled"] else keep_disabled(w, op_id, schedule_id, core["entity_id"], ev.sensitive)
        new_row = store.cache_row(w.conn, schedule_id) or new_row
        store.finish_op(w.conn, op_id, "ok", schedule_id=schedule_id)
        store.note_arx_write(w.conn, schedule_id, w.principal)
        w.audit("schedule.update", "allowed", schedule_id, **op_details(w, op_id, ev, revision, new_row["revision"] if new_row is not None else None, cond_entities(draft), diff))
        sched = schedule_view_of(w, new_row if new_row is not None else row)
        sched["warnings"] = sched["warnings"] + warnings
        return 200, {"schedule": sched, "op_id": op_id}


# ---------------------------------------------------------------- enable / disable (§3.8)

def set_enabled(w: W, schedule_id: str, enable: bool, client_request_id: str, confirm_lowering: bool, alarm_code: Any, *, bulk: bool = False) -> tuple[int, dict[str, Any]]:
    action = "schedule.enable" if enable else "schedule.disable"
    w.require_manage()
    with w.audited(action, schedule_id), nullcontext() if enable else _asked_to_stop(w, schedule_id):
        w.feature_on()
        find_visible(w, schedule_id)
        prev = _prev(w, client_request_id)
        if prev is not None:
            return replay(w, prev, "enable", "enable" if enable else "disable", schedule_id)
        if not bulk:
            w.rate()  # a bulk request is counted once, by bulk()
        w.writable()
        item, row, core = fresh(w, schedule_id)
        if enable and not core["enabled"]:
            # CR-033 D10a / review I5: enabling (alone or in a bulk enable) never re-arms an autonomous door opener from Arx
            door_run_guard.judge_enable_schedule(w.conn, item)
        cls = model.classify(core, w.ctx.resolver)
        wide = w.ctx.access.wide(view.MANAGE)
        if not cls["understood"]:
            if enable:
                raise ApiError(422, "unsupported_content", "התזמון כולל תוכן שהמערכת אינה מציגה במלואו; אפשר לערוך אותו רק ברכיב המקורי.")
            if not wide:
                raise ApiError(403, "forbidden", "אין הרשאה לפעולה זו בהיקף המבוקש.")
        else:
            old_rights(w, core, cls, strict=enable)
        if enable and core.get("target") and not view.place_targets(w.ctx):
            raise ApiError(503, "bridge_too_old_for_action", PROMOTED["bridge_too_old_for_action"][1])
        if enable and not core["enabled"]:
            # SCHEDIMPACT-295 (review 4 V-02): enabling sets the CURRENT content going again - judged like a new schedule of a local person
            schedule_identity.check(w.conn, w.principal, core, op="enable", request_id=w.request_id)
        if core["enabled"] == enable:
            if not enable:
                _not_made_up(w, schedule_id)
            return 200, {"schedule": schedule_view_of(w, row), "changed": False}
        pairs = _pairs(w, core, cls)
        w.details.update(entities=model.action_entities(core), classes=cls["sensitive_classes"], sensitive=cls["sensitive"], lowering=cls["lowering"], bulk=bulk)
        if enable:
            check_lowering(cls["lowering"], confirm_lowering)
            save_step_up(w, pairs)  # R6RA-02
            verify_creator_codes(w, pairs, alarm_code)
            alarm_code = None
        op_id, again = _begin(w, client_request_id, "enable" if enable else "disable", schedule_id, "enable")
        if again:
            return again
        _change(w, "enable" if enable else "disable", op_id, _is(enable), schedule_id=schedule_id, schedule_entity_id=core["entity_id"], sensitive=cls["sensitive"])
        new_row = reread(w, schedule_id)
        store.finish_op(w.conn, op_id, "ok", schedule_id=schedule_id)
        store.note_arx_write(w.conn, schedule_id, w.principal)
        w.audit(action, "allowed", schedule_id, **op_details(w, op_id, None, row["revision"], new_row["revision"] if new_row is not None else None))
        return 200, {"schedule": schedule_view_of(w, new_row if new_row is not None else row), "changed": True}


def _pairs(w: W, core: dict[str, Any], cls: dict[str, Any]) -> list[tuple[str, str, str]]:
    out: list[tuple[str, str, str]] = []
    for si, slot in enumerate(core["slots"]):
        for ai, a in enumerate(slot["actions"]):
            res = cls["slots"][si]["actions"][ai]
            if res["supported"] and a["entity_id"] and res["class"]:
                t = (a["service"], a["entity_id"], res["class"])
                if t not in out:
                    out.append(t)
    return out


# ---------------------------------------------------------------- run now (§3.9)

def _slot_time(core: dict[str, Any], index: int, w: W) -> str:
    spec = core["slots"][index]["start"]
    if spec["kind"] == "fixed":
        return policy.canonical_time(spec["raw"]) or spec["raw"]
    secs = model.slot_seconds(spec, w.ctx.sun_seconds())
    if secs is None:
        raise ApiError(422, "validation", "לא ניתן לחשב את שעת השקיעה / הזריחה להיום; אי אפשר להריץ את המשבצת עכשיו.")
    return f"{secs // 3600:02d}:{secs % 3600 // 60:02d}:{secs % 60:02d}"


def run(w: W, schedule_id: str, slot_index: int | None, skip_conditions: bool, confirm: bool, client_request_id: str, alarm_code: Any) -> tuple[int, dict[str, Any]]:
    w.require_manage()
    with w.audited("schedule.run", schedule_id):
        w.feature_on()
        find_visible(w, schedule_id)
        prev = _prev(w, client_request_id)
        if prev is not None:
            return replay(w, prev, "run", "run", schedule_id)
        w.rate()
        w.writable()
        item, row, core = fresh(w, schedule_id)
        cls = model.classify(core, w.ctx.resolver)
        if not cls["understood"]:
            raise ApiError(422, "unsupported_content", "התזמון כולל תוכן שהמערכת אינה מציגה במלואו; אפשר לערוך אותו רק ברכיב המקורי.")
        # CR-033 D9 (R-17): a slot that opens a WisKey door is never run from Arx through the component (no inner
        # lock.unlock on an Arx-started path): refused before anything else about the run, and the schedule is listed in
        # the door-path inventory
        door_slot = slot_index if slot_index is not None else (0 if len(core["slots"]) == 1 else None)
        if door_slot is not None and 0 <= door_slot < len(core["slots"]):
            door_run_guard.judge_schedule_slot(w.conn, schedule_id, item, door_slot)
        # FIX-AUTOMATION3-2571: the schedule's own rights now include what its scripts / scenes reach (item_run_reasons); name what they reach
        # on the audit row first, so a refusal by those rights carries `nested_*` exactly as the nested gate's own refusal does
        nested_run_gate(w, {"actions": [a for sl in cls["slots"] for a in sl["actions"]]}, check=False)
        old_rights(w, core, cls)
        # SCHEDIMPACT-295 (review 4 V-02): a run-now of a local person - the whole current content is judged (as the bridge does)
        schedule_identity.check(w.conn, w.principal, core, op="run", request_id=w.request_id)
        if slot_index is None:
            if len(core["slots"]) != 1:
                raise ApiError(422, "slot_required", "בחרו איזו משבצת להריץ.")
            slot_index = 0
        if not 0 <= slot_index < len(core["slots"]):
            raise ApiError(422, "validation", "משבצת לא קיימת.", details={"path": "slot_index"})
        slot_res = cls["slots"][slot_index]
        if slot_res.get("invalid"):
            # run-time revalidation: an entity that disappeared or lost the service is never run "anyway" - the caller sees why
            raise ApiError(409, "action_invalid", slot_res["invalid"][0]["message"], details={"invalid": slot_res["invalid"]})
        if slot_res.get("blocked"):
            # owner decision 2: a script that disarms / unlocks runs from a schedule only while its administrator's mark holds (a changed script lost it)
            raise ApiError(409, "script_not_approved", slot_res["blocked"][0]["message"], details={"blocked": slot_res["blocked"]})
        pairs = [(a["service"], a["entity_id"], a["class"]) for a in slot_res["actions"] if a["entity_id"] and a["class"]]
        nested = nested_run_gate(w, slot_res)  # SCHED-NESTED-2580: what a scheduled script / scene reaches, judged as running it directly
        risky = any(ha_bridge.ACTIONS.get(s, {}).get("risk", "routine") != "routine" for s, _, _ in pairs) or any(a["sensitive"] for a in slot_res["actions"]) or nested["sensitive"]
        if risky and confirm is not True:
            raise ApiError(409, "confirmation_required", "פעולה זו דורשת אישור מפורש.")
        if skip_conditions:
            locked = [c for c in view.condition_views(w.ctx, core) if c["locked"]]
            if locked and not w.ctx.access.wide(view.MANAGE):
                raise ApiError(403, "forbidden", "אין הרשאה לפעולה זו בהיקף המבוקש.")
        w.details.update(entities=[e for _, e, _ in pairs], classes=cls["sensitive_classes"], sensitive=cls["sensitive"], lowering=cls["lowering"], slot_index=slot_index, skip_conditions=bool(skip_conditions))
        run_now_step_up(w, pairs, nested["steps"])  # SCHED-NESTED-2580: after the grants and the confirmation, before the codes and anything sent
        verify_creator_codes(w, pairs, alarm_code)
        alarm_code = None
        if not str(core["entity_id"] or "").startswith("switch."):
            raise ApiError(422, "validation", "לתזמון אין מתג; אי אפשר להריץ אותו.")  # the component answers a run of a missing entity with a silent success
        at = _slot_time(core, slot_index, w) if not core.get("target") else ""
        with _RATE_LOCK:  # CD2-19: taken after the refusals above - a refused run-now never blocks the next one
            last = _LAST_RUN.get(schedule_id)
            now = time.monotonic()
            if last is not None and now - last < RUN_MIN_GAP_S:
                raise ApiError(429, "run_too_soon", "התזמון הורץ ממש עכשיו; נסו שוב בעוד כמה שניות.", retryable=True)
            if schedule_id in _UNKNOWN_RUN and confirm is not True:
                # R6AD-04: the last run-now of this schedule may or may not have run - another press needs a fresh, explicit confirmation
                raise ApiError(409, "confirmation_required", "לא ידוע אם ההרצה הקודמת בוצעה. בדקו את מצב ההתקנים ואשרו הרצה נוספת.",
                               details={"previous_outcome": "unknown"})
            _LAST_RUN[schedule_id] = now
        op_id, again = _begin(w, client_request_id, "run", schedule_id, "run")
        if again:
            with _RATE_LOCK:
                _LAST_RUN.pop(schedule_id, None)
            return again
        run_id = None
        try:
            if core.get("target"):
                run_id = _run_place(w, op_id, item, core, slot_index, skip_conditions)
            else:
                bridge_call(w, "run", op_id, schedule_id=schedule_id, schedule_entity_id=core["entity_id"], time_=at, skip_conditions=skip_conditions, sensitive=cls["sensitive"])
        except ApiError as exc:
            if exc.code == "scheduler_timeout" or (exc.details or {}).get("outcome") == "unknown":
                # FIX-AUTOMATION3-2571 (VD3-04 item 4, R6AD-04): the run may have started - the gap stays (no immediate second press), audited
                # allowed / unknown, and the next run-now of this schedule asks a fresh confirmation
                exc.details = {**(exc.details or {}), "outcome": "unknown"}
                with _RATE_LOCK:
                    _UNKNOWN_RUN.add(schedule_id)
            else:
                with _RATE_LOCK:
                    _LAST_RUN.pop(schedule_id, None)
            raise
        with _RATE_LOCK:
            _UNKNOWN_RUN.discard(schedule_id)
        store.finish_op(w.conn, op_id, "ok", schedule_id=schedule_id)
        run_id = run_id or store.record_run_now(w.conn, schedule_id, slot_index, cls["sensitive"])
        w.audit("schedule.run", "allowed", schedule_id, op_id=op_id, slot_index=slot_index, skip_conditions=bool(skip_conditions), entities=[e for _, e, _ in pairs], sensitive=cls["sensitive"])
        return 202, {"run_id": run_id, "note": "הבקשה נשלחה; התוצאה תופיע בהרצות."}


NOT_RUN = {
    "busy": ApiError(409, "bulk_in_progress", "פעולה אחרת עדיין רצה על חלק מההתקנים במקום הזה. נסו שוב כשתסתיים.", retryable=True),
    "gone": ApiError(409, "place_gone", "המקום של התזמון נמחק. בחרו מקום אחר בעריכת התזמון."),
    "too_many": ApiError(409, "too_many_devices", "במקום הזה יש יותר התקנים ממה שתזמון אחד יכול להפעיל. בחרו מקום קטן יותר."),
    "unread": ApiError(503, "ha_unavailable", "רשימת החדרים עוד לא נקראה. נסו שוב בעוד רגע.", retryable=True),
    "refused": ApiError(409, "place_refused", "מי שבחר את המקום כבר לא יכול להפעיל בו התקנים. שמרו את המקום מחדש בעריכת התזמון."),
}


def _run_place(w: W, op_id: str, item: dict[str, Any], core: dict[str, Any], slot_index: int, skip_conditions: bool) -> str:
    """SCHEDULE-AREA-TARGET-2850: "run now" of a schedule on a place. Arx sends it, not the component: outside its hour the component's message about the
    slot would not be taken (services/schedule_target_events.py). It is the presser's own command, to what they may operate."""
    t: targets.Target = core["target"]
    now = store.MIRROR.now()
    if not skip_conditions and store.MIRROR._conditions_fail(w.conn, item, slot_index, tracked=True):
        return store.record_run_now(w.conn, core["id"], slot_index, False, now, skipped=True)
    if store.MIRROR.db is None:
        raise NOT_RUN["unread"]
    with unlocked(w.conn):
        done = targets.attempt(store.MIRROR.db, w.settings, t.id, slot_index, store._iso(now), wait_s=0, actor=w.principal)
    if done.result in NOT_RUN:
        store.finish_op(w.conn, op_id, "failed", error=done.result)
        raise NOT_RUN[done.result]
    return store.record_run_now(w.conn, core["id"], slot_index, False, now)


# SCHED-NESTED-2580: a run-now of a slot that runs a script / a scene is judged for what that item reaches, exactly as running it directly
# (automation_ops.run_script, the device route's `scene.turn_on` / `script.turn_on`; FIX-AUTOMATION2-2570)

def nested_run_gate(w: W, slot_res: dict[str, Any], *, check: bool = True) -> dict[str, Any]:
    """The slot's scripts and scenes: a script's own sensitive steps and those of every scene / script / triggered automation it calls,
    transitively (`automation_scope.run_closure`), and a scene's sensitive members (`automation_scope.scene_sensitive_steps`), each need what its
    manual action needs (403 `grant_required` / `entity_not_controllable` / the remote channel's alarm code); a call - or a scene - whose
    content cannot be read fails closed (VD2-01: 403 `forbidden`, `details.reason = "scene_members_unknown"`, unless the caller holds control,
    `door.unlock` and `alarm.disarm` installation-wide). The refusal is audited by the caller (`schedule.run` denied) and names what the
    items reach (`nested_entities` / `nested_classes` / `nested_unknown`); nothing is recorded or sent. A script WITHOUT a readable config keeps
    its earlier rule (`schedule_view.item_run_reasons`: `script.run` installation-wide and the owner's mark, decision 2), as on the automations
    screen. Returns {`steps`: the sensitive steps whose step-up is due, `sensitive`: a confirmation is due}."""
    from . import automation_ops as aops
    from . import automation_scope as ascope

    actx = w.ctx.actx
    steps: list[dict[str, Any]] = []
    nested: list[dict[str, Any]] = []
    unknown: list[str] = []
    sensitive = False
    first: dict[str, Any] | None = None
    for a in slot_res["actions"]:
        e, cls = a.get("entity_id"), a.get("class")
        if not e or cls not in policy.ITEM_CLASSES:
            continue
        if cls == "scene":
            sens, unk = ascope.scene_sensitive_steps(actx, e)
            if unk:
                unknown.append(e)
                reasons = ascope.unknown_scene_reasons(actx, e)
            else:
                reasons = ascope.control_reasons(actx, list(dict.fromkeys(s["entity_id"] for s in sens if s["entity_id"]))) + ascope.grant_reasons(actx, sens)
            nested.extend(s for s in sens if s.get("entity_id"))
            steps.extend(sens)
            sensitive = sensitive or bool(sens) or unk
        else:
            facts = (w.ctx.entity(e) or {}).get("_facts")
            if facts is None:
                # R6RA-06: a script whose content Arx cannot read (it runs by the administrator's mark) may disarm or open a door - the step-up of
                # both, as a nested call that cannot be read asks (the mark is the grant decision; the proof is still asked)
                steps.extend(ascope.UNKNOWN_SCENE_STEPS)
                sensitive = True
                continue
            closure = ascope.run_closure(actx, facts, entity_id=e)
            reasons = ascope.closure_reasons(actx, closure)
            nested.extend(closure["nested"])
            unknown.extend(closure["unknown"])
            steps.extend(closure["step_up"])
            sensitive = sensitive or closure["sensitive"]
        if reasons and first is None:
            first = reasons[0]
    if nested:
        w.details.update(nested_classes=list(dict.fromkeys(s["sens"] for s in nested)), nested_entities=list(dict.fromkeys(s["entity_id"] for s in nested)))
    if unknown:
        w.details.update(nested_unknown=list(dict.fromkeys(unknown)))
    if first is not None and check:
        raise aops.reason_error(first)
    return {"steps": steps, "sensitive": sensitive}


def save_step_up(w: W, pairs: list[tuple[str, str, str]]) -> None:
    """R6RA-02: saving or enabling a schedule that disarms an alarm panel, bypass-arms it or unlocks / opens a lock - in its own slots or through
    a scheduled script / scene, transitively - asks the same fresh step-up proof as running it now: an enabled schedule runs it unattended,
    possibly within a minute. Off unless the administrator turned step-up on; after the grants and the lowering confirmation, before anything
    is recorded or sent. The grants themselves are judged by the schedule's rights (`action_reasons` / `item_run_reasons`, with the closure)."""
    nested = nested_run_gate(w, {"actions": [{"service": s_, "entity_id": e, "class": c} for s_, e, c in pairs]}, check=False)
    run_now_step_up(w, pairs, nested["steps"])


def run_now_step_up(w: W, pairs: list[tuple[str, str, str]], nested_steps: list[dict[str, Any]]) -> None:
    """A human-started run-now that disarms an alarm panel, arms it with the bypass set or unlocks a lock - in the slot itself or through a
    scheduled script / scene - asks the same fresh step-up proof as that manual action (automation_ops.SCENE_STEP_UP; a call whose content
    cannot be read asks the disarm's and the door opening's). Off unless the administrator turned step-up on; nothing is queued or retried
    (403 `step_up_required`, the person taps again). The component's own timed runs are never asked (no Arx request)."""
    from . import automation_ops as aops
    from . import step_up

    steps = [{"role": "device", "action": svc} for svc, _, _ in pairs] + list(nested_steps)
    for action in aops.step_up_actions(steps):
        step_up.guard_action(w.conn, w.request, w.principal, action)


# ---------------------------------------------------------------- split (§3.10)

def _no_locked_conditions(w: W, core: dict[str, Any], verb: str) -> None:
    """A new schedule cannot carry a condition its creator may not read (review L5), so a copy / split / restore of a schedule with
    a locked condition is refused with the reason the caller can act on - the condition is visible to them by name."""
    for c in core["conditions"]["items"]:
        eid = c.get("entity_id")
        if eid and not (eid == w.ctx.shabbat_sensor or w.ctx.access.can_read_state(eid)):
            raise ApiError(403, "condition_locked", tpl("התנאי \"{name_of}\" מחוץ להרשאתך, ולכן אי אפשר {verb} את התזמון. פנו למי שמורשה לקרוא אותו.", name_of=w.ctx.name_of(eid), verb=verb), details={"entity_id": eid})


def _same_op(prev: sqlite3.Row, op: str, schedule_id: str | None) -> None:
    if prev["op"] != op or (schedule_id is not None and prev["schedule_id"] != schedule_id):
        raise MISMATCH


def split(w: W, schedule_id: str, base_revision: str, days: list[str], name: str | None, confirm: bool, client_request_id: str, confirm_lowering: bool = False, alarm_code: Any = None) -> tuple[int, dict[str, Any]]:
    w.require_manage()
    with w.audited("schedule.split", schedule_id):
        w.feature_on()
        find_visible(w, schedule_id)
        prev = _prev(w, client_request_id)
        if prev is not None:
            _same_op(prev, "split", schedule_id)
            if prev["status"] == "ok":
                created = store._op_field(prev, "created")
                orig, new = store.cache_row(w.conn, schedule_id), store.cache_row(w.conn, created) if created else None
                if orig is not None and new is not None:
                    return 200, {"original": visible_view(w, orig), "created": visible_view(w, new)}
            return replay(w, prev, "update", "split", schedule_id)
        w.rate()
        w.writable()
        item, row, core = fresh(w, schedule_id)
        cls = model.classify(core, w.ctx.resolver)
        if not cls["understood"]:
            raise ApiError(422, "unsupported_content", "התזמון כולל תוכן שהמערכת אינה מציגה במלואו; אפשר לערוך אותו רק ברכיב המקורי.")
        old_rights(w, core, cls)
        if row["revision"] != base_revision:
            raise ApiError(409, "schedule_changed", "התזמון שונה במקום אחר. טענו את הגרסה העדכנית והחליטו מה לשמור.",
                           details={"current": schedule_view_of(w, row), "base_revision": base_revision, "current_revision": row["revision"]})
        resolved = model.resolve_days(core["weekdays"])
        if resolved is None:
            raise ApiError(422, "split_not_possible", "לא ניתן לפצל תזמון לפי ימי עבודה או סוף שבוע; בחרו ימים מפורשים תחילה.")
        moving = [d for d in model.DAY_ORDER if d in set(days)]
        if not moving or len(moving) != len(set(days)) or any(d not in resolved for d in moving) or len(moving) >= len(resolved):
            raise ApiError(422, "validation", "ימי הפיצול חייבים להיות קבוצה חלקית ולא ריקה של ימי התזמון.", details={"path": "days"})
        if confirm is not True:
            raise ApiError(409, "confirmation_required", "פעולה זו דורשת אישור מפורש.")
        remaining = [d for d in resolved if d not in moving]
        lang = dn.lang_of(w.conn, w.principal)  # I18N-EN-2490 (owner N53): the moved days in the caller's language
        new_name = ((name or "").strip() or dn.name("schedule.split", lang, name=core['name'] or view.display_name(core, w.ctx),
                                                    days=' '.join(dn.day_short(d, lang) for d in moving)))[:model.MAX_NAME]
        # the new schedule is a CREATE: the same checks, code and confirmation as any other (review M1)
        _no_locked_conditions(w, core, "לפצל")
        nd = _place_draft(core)
        nd.update(name=new_name, weekdays=moving)
        if not policy.CAPABILITIES["tags"]:
            nd["tags"] = []
        ev = evaluate(w, nd, None, creating=True, kept=core)
        if ev.errors:
            raise problem_error(ev.errors)
        guard.check_schedule(w.conn, ev.draft, None)  # CR-033 D8 / SEC-WXD M1: the new schedule is a create for the editor block too
        if ev.denials:
            raise ev.denials[0]
        schedule_identity.check(w.conn, w.principal, ev.draft, op="add", request_id=w.request_id)  # SCHEDIMPACT-295 (review 4 V-02)
        w.details.update(entities=ev.entities, classes=ev.classes, sensitive=ev.sensitive, lowering=ev.lowering, moved_days=moving)
        check_lowering(ev.lowering, confirm_lowering)
        verify_creator_codes(w, ev.pairs, alarm_code)
        alarm_code = None
        if core.get("target"):
            new_payload = model.to_component_payload(_write_place(w, ev, nd), None)
        else:
            new_payload = {"weekdays": moving, "timeslots": [model.writable_slot(t) for t in item.get("timeslots") or [] if isinstance(t, dict)], "repeat_type": core["repeat"], "name": new_name}
            if core["start_date"]:
                new_payload["start_date"] = core["start_date"]
            if core["end_date"]:
                new_payload["end_date"] = core["end_date"]
            if core["tags"] and policy.CAPABILITIES["tags"]:
                new_payload["tags"] = list(core["tags"])
        meta = {"name": new_name, "fp": model.fingerprint(new_payload), "enabled": bool(core["enabled"]), "original": schedule_id, "before": list(core["weekdays"]), "remaining": remaining,
                "start_date": core["start_date"], "end_date": core["end_date"]}
        op_id, again = _begin(w, client_request_id, "split", schedule_id, "update", meta)
        if again:
            return again
        before = _known_ids(w)
        learned = _make(w, "add", op_id, new_payload, before, payload=new_payload, sensitive=cls["sensitive"])
        if learned is None:
            _unknown(w, op_id, meta, "schedule.split")
            raise ApiError(502, "split_incomplete", "הפיצול לא הושלם; בדקו את שני התזמונים.", details={"original_id": schedule_id, "created_id": None})
        new_id, new_entity = learned
        rest = {"weekdays": remaining, "start_date": core["start_date"], "end_date": core["end_date"]}  # an edit without the dates wipes them
        try:
            _change(w, "edit", op_id, _edited(item, rest), schedule_id=schedule_id, schedule_entity_id=core["entity_id"], payload=rest, sensitive=cls["sensitive"])
        except ApiError as exc:
            if outcome_unknown(exc):  # the original may have lost the moved days: the new schedule stays (removing it would lose them for good)
                raise ApiError(502, "split_incomplete", "הפיצול לא הושלם; בדקו את שני התזמונים.",
                               details={"original_id": schedule_id, "created_id": new_id, "outcome": "unknown"}) from None
            if new_id == w.guessed:  # it may be somebody else's: never removed on a guess
                store.finish_op(w.conn, op_id, "failed", error="split_incomplete")
                raise ApiError(502, "split_incomplete", "הפיצול לא הושלם; בדקו את שני התזמונים.", details={"original_id": schedule_id, "created_id": new_id}) from None
            try:
                bridge_call(w, "remove", op_id, schedule_id=new_id, schedule_entity_id=new_entity, sensitive=cls["sensitive"])
                store.finish_op(w.conn, op_id, "failed", error=exc.code)
                reread(w, new_id)
            except ApiError:
                store.finish_op(w.conn, op_id, "failed", error="split_incomplete")
                raise ApiError(502, "split_incomplete", "הפיצול לא הושלם; בדקו את שני התזמונים.", details={"original_id": schedule_id, "created_id": new_id}) from None
            raise
        orig_warnings: list[dict[str, str]] = []
        new_warnings = [] if core["enabled"] else _disable_made(w, op_id, new_id, new_entity, cls["sensitive"])
        orig_row, new_row = reread(w, schedule_id), reread(w, new_id)
        if not core["enabled"]:  # both halves keep the source's state
            orig_warnings = keep_disabled(w, op_id, schedule_id, core["entity_id"], cls["sensitive"])
            orig_row = store.cache_row(w.conn, schedule_id)
        store.finish_op(w.conn, op_id, "ok", error=json.dumps({**meta, "created": new_id}), schedule_id=schedule_id)
        store.note_arx_write(w.conn, schedule_id, w.principal)
        store.note_arx_write(w.conn, new_id, w.principal, created=True)
        w.audit("schedule.split", "allowed", schedule_id, **op_details(w, op_id, ev, row["revision"], orig_row["revision"] if orig_row is not None else None), created_id=new_id)
        if orig_row is None or new_row is None:
            raise ApiError(502, "split_incomplete", "הפיצול לא הושלם; בדקו את שני התזמונים.", details={"original_id": schedule_id, "created_id": new_id})
        original, created = visible_view(w, orig_row), visible_view(w, new_row)
        original["warnings"] = original["warnings"] + orig_warnings
        created["warnings"] = created["warnings"] + new_warnings
        return 200, {"original": original, "created": created}


# ---------------------------------------------------------------- delete, copy (§3.11, §3.12)

def delete(w: W, schedule_id: str, base_revision: str, confirm: bool, client_request_id: str) -> tuple[int, dict[str, Any]]:
    w.require_manage()
    with w.audited("schedule.delete", schedule_id), _asked_to_stop(w, schedule_id):
        w.feature_on()
        find_visible(w, schedule_id)
        prev = _prev(w, client_request_id)
        if prev is not None:
            _same_op(prev, "delete", schedule_id)
            if prev["status"] == "ok":
                t = w.conn.execute("SELECT id, expires_at FROM schedule_trash WHERE schedule_id = ? AND deleted_by = ? ORDER BY deleted_at DESC LIMIT 1", (schedule_id, w.principal.user_id)).fetchone()
                if t is not None:
                    return 200, {"trash_id": t["id"], "expires_at": t["expires_at"]}
            return replay(w, prev, "update", "delete", schedule_id)
        w.rate()
        w.writable()
        item, row, core = fresh(w, schedule_id)
        cls = model.classify(core, w.ctx.resolver)
        if cls["understood"]:
            old_rights(w, core, cls, strict=False)
        elif not w.ctx.access.wide(view.MANAGE):
            raise ApiError(403, "forbidden", "אין הרשאה לפעולה זו בהיקף המבוקש.")
        if row["revision"] != base_revision:
            raise ApiError(409, "schedule_changed", "התזמון שונה במקום אחר. טענו את הגרסה העדכנית והחליטו מה לשמור.",
                           details={"current": schedule_view_of(w, row), "base_revision": base_revision, "current_revision": row["revision"]})
        if confirm is not True:
            raise ApiError(409, "confirmation_required", "פעולה זו דורשת אישור מפורש.")
        w.details.update(entities=model.action_entities(core), classes=cls["sensitive_classes"], sensitive=cls["sensitive"], lowering=cls["lowering"])
        meta = store.meta_rows(w.conn).get(schedule_id)
        op_id, again = _begin(w, client_request_id, "delete", schedule_id, "update")
        if again:
            return again
        trash_id, expires = store.trash_put(w.conn, item, meta, snapshot_entities(w, core), cls["sensitive"], w.principal)
        try:
            _change(w, "remove", op_id, lambda now: now is None, schedule_id=schedule_id, schedule_entity_id=core["entity_id"], sensitive=cls["sensitive"])
        except ApiError as exc:
            if not outcome_unknown(exc):  # a definite refusal: nothing was removed, the snapshot goes too (else it waits, unseen while the schedule lives)
                w.conn.execute("DELETE FROM schedule_trash WHERE id = ?", (trash_id,))
            raise
        store.MIRROR.drop(w.conn, schedule_id)
        store.finish_op(w.conn, op_id, "ok", schedule_id=schedule_id)
        ha_sync.publish({"type": "schedules_changed"})
        w.audit("schedule.delete", "allowed", schedule_id, **op_details(w, op_id, None, row["revision"], None), trash_id=trash_id)
        return 200, {"trash_id": trash_id, "expires_at": expires}


def copy(w: W, schedule_id: str, name: str, client_request_id: str, confirm_lowering: bool = False, alarm_code: Any = None) -> tuple[int, dict[str, Any]]:
    w.require_manage()
    with w.audited("schedule.copy", schedule_id):
        w.feature_on()
        find_visible(w, schedule_id)
        prev = _prev(w, client_request_id)
        if prev is not None:
            return replay(w, prev, "create", "copy", None, {"source": schedule_id})
        w.rate()
        w.writable()
        item, row, core = fresh(w, schedule_id)
        cls = model.classify(core, w.ctx.resolver)
        if not cls["understood"]:
            raise ApiError(422, "unsupported_content", "התזמון כולל תוכן שהמערכת אינה מציגה במלואו; אפשר לערוך אותו רק ברכיב המקורי.")
        old_rights(w, core, cls)
        name = (name or "").strip()
        if not name or len(name) > model.MAX_NAME or any(ord(c) < 32 for c in name):
            raise ApiError(422, "validation", tpl("שם: 1–{max_name} תווים, בלי תווי בקרה.", max_name=model.MAX_NAME), details={"path": "name"})
        # the copy is a CREATE: judged as a new schedule, with the creator's confirmation and code (review M1) - a legacy
        # disarm on a panel that needs a code cannot be copied into a new one
        _no_locked_conditions(w, core, "להעתיק")
        nd = _place_draft(core)
        nd["name"] = name
        if not policy.CAPABILITIES["tags"]:
            nd["tags"] = []
        ev = evaluate(w, nd, None, creating=True, inherited_days=list(core["weekdays"]))
        if ev.errors:
            raise problem_error(ev.errors)
        guard.check_schedule(w.conn, ev.draft, None)  # CR-033 D8 / SEC-WXD M1: a copy is a create for the editor block too
        if ev.denials:
            raise ev.denials[0]
        schedule_identity.check(w.conn, w.principal, ev.draft, op="copy", request_id=w.request_id)  # SCHEDIMPACT-295 (review 4 V-02)
        w.details.update(entities=ev.entities, classes=ev.classes, sensitive=ev.sensitive, lowering=ev.lowering)
        check_lowering(ev.lowering, confirm_lowering)
        verify_creator_codes(w, ev.pairs, alarm_code)
        alarm_code = None
        expected, how = {**item, "name": name}, {"schedule_id": schedule_id, "schedule_entity_id": core["entity_id"], "name": name}
        if core.get("target"):  # the component's own copy would keep the id: a copy has a target of its own, of whoever copies
            expected = model.to_component_payload(_write_place(w, ev, nd), None)
            how = {"payload": expected}
        meta = {"name": name, "fp": model.fingerprint(expected), "source": schedule_id, "enabled": bool(core["enabled"])}
        op_id, again = _begin(w, client_request_id, "copy", None, "create", meta, {"source": schedule_id})
        if again:
            return again
        before = _known_ids(w)
        learned = _make(w, "add" if core.get("target") else "copy", op_id, expected, before, sensitive=cls["sensitive"], **how)
        if learned is None:
            return _unknown(w, op_id, meta, "schedule.copy")
        sid, _entity = learned
        new_row = reread(w, sid)
        warnings: list[dict[str, str]] = []
        if not core["enabled"]:
            warnings = keep_disabled(w, op_id, sid, _entity, cls["sensitive"])  # a copy of a disabled schedule stays disabled (CD2-11: a failure is said)
        new_row = store.cache_row(w.conn, sid) or new_row
        store.finish_op(w.conn, op_id, "ok", schedule_id=sid)
        store.note_arx_write(w.conn, sid, w.principal, created=True)
        w.audit("schedule.copy", "allowed", sid, **op_details(w, op_id, ev, row["revision"], new_row["revision"] if new_row is not None else None), source_id=schedule_id)
        status, body = _created(w, new_row, op_id, warnings)
        return (status, {"schedule": body["schedule"]}) if status == 201 else (status, body)


# ---------------------------------------------------------------- trash (§3.13)

def trash_core(w: W, t: sqlite3.Row) -> dict[str, Any]:
    try:
        item = json.loads(t["item_json"])
    except ValueError:
        item = {}
    return view.core_of(w.ctx, item if isinstance(item, dict) else {})


def trash_visible(w: W, t: sqlite3.Row) -> bool:
    core = trash_core(w, t)
    w.ctx.preload(model.action_entities(core))
    return view.is_visible(w.ctx, core)


def trash_list(w: W) -> dict[str, Any]:
    items = []
    if not view.cache_shown(w.ctx):
        return {"items": items}  # the feature is off (or the component confirmed missing): nothing is listed
    for t in store.trash_rows(w.conn):
        if not trash_visible(w, t):
            continue
        core = trash_core(w, t)
        can = _can_restore(w, core)
        try:
            ents = json.loads(t["entities_json"] or "[]")
        except ValueError:
            ents = []
        items.append({"trash_id": t["id"], "schedule_id": t["schedule_id"], "name": t["name"] or None, "deleted_at": t["deleted_at"], "expires_at": t["expires_at"],
                      "deleted_by": {"username": t["deleted_by_username"] or "", "display_name": t["deleted_by_username"] or ""} if t["deleted_by"] else None,
                      "entities": ents if not core.get("target") else [], "sensitive": bool(t["sensitive"]), "can_restore": can, "target": place_view.summary(w.ctx, core)})
    return {"items": items}


def _can_restore(w: W, core: dict[str, Any]) -> bool:
    if not w.ctx.writable:
        return False
    cls = model.classify(core, w.ctx.resolver)
    if not cls["understood"]:
        return False
    return not view.core_reasons(w.ctx, core, cls, strict=True)


def restore(w: W, trash_id: str, client_request_id: str, confirm_lowering: bool, alarm_code: Any) -> tuple[int, dict[str, Any]]:
    w.require_manage()
    with w.audited("schedule.restore", trash_id):
        w.feature_on()
        prev = _prev(w, client_request_id)
        if prev is not None:
            return replay(w, prev, "create", "restore", None, {"trash": trash_id})
        t = next((r for r in store.trash_rows(w.conn) if r["id"] == trash_id), None)
        if t is None or not trash_visible(w, t):
            raise ApiError(404, "trash_not_found", "הפריט אינו בסל המחזור (ייתכן שפג תוקפו).")
        w.rate()
        w.writable()
        core = trash_core(w, t)
        cls = model.classify(core, w.ctx.resolver)
        if not cls["understood"]:
            raise ApiError(422, "unsupported_content", "התזמון כולל תוכן שהמערכת אינה מציגה במלואו; אפשר לשחזר אותו רק ברכיב המקורי.")
        draft = _place_draft(core)
        if not policy.CAPABILITIES["tags"]:
            draft["tags"] = []  # the component's tag writing is unverified (P0-3): a restored schedule comes back without its tags
        _no_locked_conditions(w, core, "לשחזר")
        ev = evaluate(w, draft, None, creating=True, inherited_days=list(core["weekdays"]), kept=core)
        if ev.errors:
            raise problem_error(ev.errors)
        guard.check_schedule(w.conn, ev.draft, None)  # CR-033 D8 / SEC-WXD M1: a restored schedule is a create for the editor block too
        if ev.denials:
            raise ev.denials[0]
        schedule_identity.check(w.conn, w.principal, ev.draft, op="add", request_id=w.request_id)  # SCHEDIMPACT-295 (review 4 V-02)
        w.details.update(entities=ev.entities, classes=ev.classes, sensitive=ev.sensitive, lowering=ev.lowering, conditions=cond_entities(draft), trashed_schedule_id=t["schedule_id"])
        check_lowering(ev.lowering, confirm_lowering)
        verify_creator_codes(w, ev.pairs, alarm_code)
        alarm_code = None
        payload = model.to_component_payload(_write_place(w, ev, draft), None)
        meta = {"name": draft.get("name") or "", "fp": model.fingerprint(payload), "trash": trash_id, "enabled": bool(core["enabled"])}
        op_id, again = _begin(w, client_request_id, "restore", None, "create", meta, {"trash": trash_id})
        if again:
            return again
        # claim the trash item BEFORE the bridge is called: a second restore (another key) finds it gone (review L4)
        if w.conn.execute("UPDATE schedule_trash SET restored_at = ? WHERE id = ? AND restored_at IS NULL", (f"~restoring:{store.stamp()}", trash_id)).rowcount != 1:
            store.finish_op(w.conn, op_id, "failed", error="trash_not_found")
            raise ApiError(404, "trash_not_found", "הפריט אינו בסל המחזור (ייתכן שפג תוקפו).")
        before = _known_ids(w)
        try:
            learned = _make(w, "add", op_id, payload, before, payload=payload, sensitive=ev.sensitive)
        except ApiError as exc:
            w.conn.execute("UPDATE schedule_trash SET restored_at = ? WHERE id = ?", (None if not outcome_unknown(exc) else f"~unknown:{store.stamp()}", trash_id))
            raise
        if learned is None:
            w.conn.execute("UPDATE schedule_trash SET restored_at = ? WHERE id = ?", (f"~unknown:{store.stamp()}", trash_id))  # released after the adoption window, or finalised by an adoption
            return _unknown(w, op_id, meta, "schedule.restore")
        sid, entity = learned
        warnings = [] if core["enabled"] else _disable_made(w, op_id, sid, entity, ev.sensitive)
        row = reread(w, sid)
        store.finish_op(w.conn, op_id, "ok", schedule_id=sid)
        store.note_arx_write(w.conn, sid, w.principal, created=True)
        # the meta moves: folder, order and pin follow the schedule to its new id
        try:
            m = json.loads(t["meta_json"] or "{}") or {}
        except ValueError:
            m = {}
        folder = m.get("folder_id") if w.conn.execute("SELECT 1 FROM schedule_folders WHERE id = ?", (m.get("folder_id"),)).fetchone() else None
        w.conn.execute("UPDATE schedule_meta SET folder_id = ?, sort_key = ?, pinned = ? WHERE schedule_id = ?", (folder, m.get("sort_key"), int(m.get("pinned") or 0), sid))
        w.conn.execute("UPDATE schedule_trash SET restored_at = ?, restored_schedule_id = ? WHERE id = ?", (store.stamp(), sid, trash_id))
        w.audit("schedule.restore", "allowed", trash_id, **op_details(w, op_id, ev, None, row["revision"] if row is not None else None), restored_schedule_id=sid)
        status, body = _created(w, row, op_id, warnings)
        return (status, {"schedule": body["schedule"]}) if status == 201 else (status, body)


def _out_of_reach() -> ApiError:
    """The refusal of an item outside the caller's reach; raised inside `w.audited(...)`, which writes its denied row."""
    return ApiError(403, "forbidden", "אין הרשאה לפעולה זו בהיקף המבוקש.")


def purge(w: W, trash_id: str, confirm: bool) -> dict[str, Any]:
    w.require_manage()
    with w.audited("schedule.purge", trash_id):
        w.feature_on()
        if not w.ctx.access.whole(view.MANAGE):
            raise _out_of_reach()
        t = w.conn.execute("SELECT * FROM schedule_trash WHERE id = ? AND restored_at IS NULL AND expires_at > ?", (trash_id, store.stamp())).fetchone()
        if t is None:
            raise ApiError(404, "trash_not_found", "הפריט אינו בסל המחזור (ייתכן שפג תוקפו).")
        if not w.ctx.access.holds_trashed(view.MANAGE, t["entities_json"]):  # PLACE-DENY-2830
            raise _out_of_reach()
        if confirm is not True:
            raise ApiError(409, "confirmation_required", "פעולה זו דורשת אישור מפורש.")
        w.conn.execute("DELETE FROM schedule_trash WHERE id = ?", (trash_id,))
        w.audit("schedule.purge", "allowed", trash_id, deleted_schedule_id=t["schedule_id"])
        return {"ok": True}


# ---------------------------------------------------------------- bulk (§3.14)

def bulk(w: W, op: str, ids: list[str], confirm: bool, client_request_id: str) -> dict[str, Any]:
    w.require_manage()
    with w.audited("schedule.bulk"):
        w.feature_on()
        if confirm is not True:
            raise ApiError(409, "confirmation_required", "פעולה זו דורשת אישור מפורש.")
        w.rate()
        w.writable()
        results: list[dict[str, Any]] = []
        enable = op == "enable"
        for i, sid in enumerate(dict.fromkeys(ids)):
            try:
                if enable:
                    row = store.cache_row(w.conn, sid)
                    if row is not None:
                        core = view.core_of(w.ctx, store.item_of(row))
                        if not core["enabled"]:
                            door_run_guard.judge_enable_schedule(w.conn, store.item_of(row))  # CR-033 D10a: said before the lowering question
                        if model.classify(core, w.ctx.resolver)["lowering"]:
                            raise ApiError(409, "lowering_confirmation_required", "תזמון שמנטרל אזעקה, פותח נעילה, דלת או שער דורש אישור מפורש.")
                key = hashlib.sha256(f"{client_request_id}|{i}|{sid}".encode("utf-8")).hexdigest()[:48]  # never truncated into a collision (review L3)
                _, out = set_enabled(w, sid, enable, key, False, None, bulk=True)
                results.append({"id": sid, "ok": True, "changed": bool(out.get("changed"))})
            except ApiError as exc:
                results.append({"id": sid, "ok": False, "code": exc.code, "message": exc.user_message})
        w.audit("schedule.bulk", "allowed", None, op=op, count=len(results), ok=sum(1 for r in results if r["ok"]), ids=[r["id"] for r in results])
        return {"results": results}


# ---------------------------------------------------------------- acknowledge a review warning (2026-10-04)

def acknowledge(w: W, schedule_id: str, issue: str, undo: bool) -> dict[str, Any]:
    """A system administrator's "fine from our side" on a review warning (`no_owner_sensitive` - a sensitive schedule made outside Arx -, or
    `unsupported_content`), bound to the schedule's CURRENT content (its revision): the chip is silenced and comes back by itself when the
    content changes outside Arx. It never changes the schedule and never makes it editable. `undo` restores the warning. Audited both ways."""
    action = "schedule.unacknowledge" if undo else "schedule.acknowledge"
    w.require_manage()
    with w.audited(action, schedule_id):
        w.feature_on()
        from ..rbac import is_system_admin

        if not is_system_admin(w.conn, w.principal.user_id):
            raise ApiError(403, "forbidden", "רק מנהל מערכת יכול לאשר אזהרה של תזמון.")
        if issue not in view.ACKABLE:
            raise ApiError(422, "validation", "אפשר לאשר רק תזמון רגיש שנוצר מחוץ למערכת או תוכן שהמערכת אינה מציגה במלואו.", details={"path": "issue"})
        rate_limit(w.principal.user_id, "write", WRITES_PER_MIN)
        row, core = find_visible(w, schedule_id)
        stored = view.read_acks(w.conn)
        present = {s: v for s, v in stored.items() if isinstance(v, dict) and store.cache_row(w.conn, s) is not None}  # what is gone is forgotten
        mine = dict(present.get(schedule_id) or {})
        if undo:
            if issue not in mine:
                raise ApiError(409, "not_acknowledged", "האזהרה אינה מאושרת.")
            mine.pop(issue, None)
        else:
            cls = model.classify(core, w.ctx.resolver)
            issues = view._issues(w.ctx, view.Row(w.ctx, row, store.meta_rows(w.conn).get(schedule_id)), cls)
            if issue not in issues:
                raise ApiError(409, "issue_not_present", "לתזמון אין כרגע אזהרה כזו.")
            mine[issue] = {"hash": row["revision"], "by": w.principal.user_id, "by_name": w.principal.username, "at": store.stamp()}
        if mine:
            present[schedule_id] = mine
        else:
            present.pop(schedule_id, None)
        from ..db import set_setting

        set_setting(w.conn, view.ACK_KEY, json.dumps(present, ensure_ascii=False, separators=(",", ":")))
        w.audit(action, "allowed", schedule_id, issue=issue, revision=row["revision"])
        ha_sync.publish({"type": "schedules_changed"})
        rec = view.ack_of(present, schedule_id, issue, row["revision"])
        return {"schedule_id": schedule_id, "issue": issue, "acknowledged": rec is not None, "acknowledgement": rec}


def mark_script(w: W, entity_id: str, undo: bool) -> dict[str, Any]:
    """Owner decision 2 (2026-10-04): a system administrator marks ONE script "allowed in schedules" (or, with `undo`, removes the mark). The mark
    is bound to the script's current content (`view.script_content_hash`): when the script changes it no longer holds, by itself. Who and when are
    kept with it and on the audit row. Only a script that needs it may be marked (one that disarms / unlocks / opens a door, or whose content is
    not known); an ordinary script is schedulable without one."""
    action = "schedule.script_unmark" if undo else "schedule.script_mark"
    w.require_manage()
    with w.audited(action, entity_id):
        from ..rbac import is_system_admin

        if not is_system_admin(w.conn, w.principal.user_id):
            raise ApiError(403, "forbidden", "רק מנהל מערכת יכול לסמן סקריפט כמותר בתזמונים.")
        rate_limit(w.principal.user_id, "write", WRITES_PER_MIN)
        info = w.ctx.entity(entity_id)
        if info is None or info.get("class") != "script" or not w.ctx.access.can_read_state(entity_id):
            raise ApiError(404, "not_found", "הסקריפט אינו מוכר למערכת.")
        marks = view.read_script_marks(w.conn)
        if undo:
            if entity_id not in marks:
                raise ApiError(409, "not_marked", "הסקריפט אינו מסומן.")
            marks.pop(entity_id, None)
        else:
            if not info.get("approval_required"):
                raise ApiError(409, "mark_not_needed", "הסקריפט אינו מנטרל או פותח, ואפשר לתזמן אותו בלי סימון.")
            marks[entity_id] = {"hash": info["content_hash"], "by": w.principal.user_id, "by_name": w.principal.username, "at": store.stamp()}
        from ..db import set_setting

        set_setting(w.conn, view.SCRIPT_MARKS_KEY, json.dumps(marks, ensure_ascii=False, separators=(",", ":")))
        w.audit(action, "allowed", entity_id, entities=[], script=entity_id, hash=info.get("content_hash"), lowering=bool(info.get("lowering")), effects_known=bool(info.get("effects_known")))
        ha_sync.publish({"type": "schedules_changed"})
        w.ctx._marks = None
        w.ctx._entities.pop(entity_id, None)
        fresh_info = w.ctx.entity(entity_id) or info
        return {"entity_id": entity_id, "approval": view.script_approval_view(w.ctx, entity_id, fresh_info)}


# ---------------------------------------------------------------- organisation (§3.15)

def org_get(w: W) -> dict[str, Any]:
    if not view.cache_shown(w.ctx):
        return {"folders": [], "items": []}  # the feature is off: no folder names either
    rows, _ = view.visible_rows(w.ctx)
    folders = [{"id": f["id"], "name": f["name"], "position": f["position"]} for f in w.conn.execute("SELECT * FROM schedule_folders ORDER BY position, name").fetchall()]
    meta = store.meta_rows(w.conn)
    items = []
    for r in rows:
        m = meta.get(r.core["id"])
        items.append({"schedule_id": r.core["id"], "folder_id": m["folder_id"] if m else None, "order": m["sort_key"] if m else None, "pinned": bool(m["pinned"]) if m else False})
    return {"folders": folders, "items": items}


_FOLDER_ID = re.compile(r"^[A-Za-z0-9_-]{1,40}$")


def org_put(w: W, folders: list[dict[str, Any]], items: list[dict[str, Any]]) -> dict[str, Any]:
    w.require_manage()
    with w.audited("schedule.organise"):
        w.feature_on()
        if len(folders) > 50:
            raise ApiError(422, "validation", "עד 50 תיקיות.", details={"path": "folders"})
        names = []
        for f in folders:
            n = (f.get("name") or "").strip()
            if not 1 <= len(n) <= 40 or any(ord(c) < 32 for c in n):
                raise ApiError(422, "validation", "שם תיקייה: 1–40 תווים.", details={"path": "folders"})
            names.append(n)
        rows, _ = view.visible_rows(w.ctx)
        visible = {r.core["id"] for r in rows}
        existing = {f["id"] for f in w.conn.execute("SELECT id FROM schedule_folders").fetchall()}
        keep: list[tuple[str, str, int]] = []
        for i, f in enumerate(folders):
            fid = f.get("id") if isinstance(f.get("id"), str) and _FOLDER_ID.match(f["id"]) else None
            fid = fid or "fo" + uuid.uuid4().hex[:10]
            pos = f.get("position")
            keep.append((fid, names[i], i if pos is None else int(pos)))  # CD2-16: a folder sent without a position keeps its place in the list
        ids = {k[0] for k in keep}
        if len(ids) != len(keep):
            raise ApiError(422, "validation", "מזהי תיקיות כפולים.", details={"path": "folders"})
        if any(it.get("folder_id") is not None and it["folder_id"] not in ids for it in items if it.get("schedule_id") in visible):
            raise ApiError(422, "validation", "תיקייה לא קיימת.", details={"path": "items"})  # checked before anything is written
        now = store.stamp()
        wide = w.ctx.access.wide(view.MANAGE)
        for fid in existing - ids:
            # CD2-16: a manager scoped to part of the installation removes only a folder that holds nothing they cannot see
            if not wide and any(r[0] not in visible for r in w.conn.execute("SELECT schedule_id FROM schedule_meta WHERE folder_id = ?", (fid,)).fetchall()):
                continue
            w.conn.execute("UPDATE schedule_meta SET folder_id = NULL WHERE folder_id = ?", (fid,))
            w.conn.execute("DELETE FROM schedule_folders WHERE id = ?", (fid,))
        for fid, name, pos in keep:
            w.conn.execute("INSERT INTO schedule_folders(id, name, position, created_at, created_by) VALUES (?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name = excluded.name, position = excluded.position",
                           (fid, name, pos, now, w.principal.user_id))
        placed = 0
        for it in items:
            sid = it.get("schedule_id")
            if sid not in visible:
                continue
            folder = it.get("folder_id")
            if folder is not None and folder not in ids:
                raise ApiError(422, "validation", "תיקייה לא קיימת.", details={"path": "items"})
            w.conn.execute("INSERT OR IGNORE INTO schedule_meta(schedule_id, created_via, first_seen_at, last_seen_at) VALUES (?, 'external', ?, ?)", (sid, now, now))
            w.conn.execute("UPDATE schedule_meta SET folder_id = ?, sort_key = ?, pinned = ? WHERE schedule_id = ?", (folder, it.get("order"), 1 if it.get("pinned") else 0, sid))
            placed += 1
        w.audit("schedule.organise", "allowed", None, folders=len(keep), items=placed)
        ha_sync.publish({"type": "schedules_changed"})
        return org_get(w)


# ---------------------------------------------------------------- preview (§3.5)

def preview(w: W, draft: dict[str, Any], schedule_id: str | None, count: int) -> dict[str, Any]:
    """Always data: problems are returned, never raised (a well-formed body is always 200)."""
    w.feature_on()
    rate_limit(w.principal.user_id, "preview", PREVIEWS_PER_MIN)
    draft = model.canonical_draft(draft)
    old_core = None
    if schedule_id:
        _, old_core = find_visible(w, schedule_id)
    ev = evaluate(w, draft, old_core, creating=schedule_id is None)
    errors = list(ev.errors)
    if w.ctx.access.anywhere(view.MANAGE):
        errors.extend({"path": "", "code": d.code, "message": d.user_message} for d in ev.denials)
    core_like = {"weekdays": [t for t in draft.get("weekdays") or [] if t in model.DAY_TOKENS], "start_date": draft.get("start_date"), "end_date": draft.get("end_date"), "repeat": draft.get("repeat") or "repeat", "slots": []}
    for i, s in enumerate(draft.get("slots") or []):
        spec = policy.parse_time(s.get("start"))
        if spec is not None:
            core_like["slots"].append({"index": i, "start": spec})
    now = store.MIRROR.now()
    ups = model.next_runs_computed(core_like, now, w.ctx.tz_name, w.ctx.sun_seconds(), count) if core_like["slots"] else []
    slots = draft.get("slots") or []
    where = (ev.spec or draft["target"])["places"] if ev.spec or ev.kept else []  # one that would not be saved has no summary
    names = ", ".join(n for p in where if (n := place_view.opener_of(w.ctx).there.name(p["kind"], p["id"])))
    for u in ups:
        u["summary"] = names if where else _run_summary(w, slots[u["slot_index"]])
    return {"valid": not errors, "errors": errors, "warnings": ev.warnings, "upcoming": ups, "conditional": bool((draft.get("conditions") or {}).get("items")),
            "sensitive": ev.sensitive, "lowering": ev.lowering, "requires": requires_of(w, ev)}


def _run_summary(w: W, slot: dict[str, Any]) -> str:
    acts = slot.get("actions") or []
    if not acts:
        return ""
    a = acts[0]
    info = view.ScopedCtx(w.ctx).entity(a["entity_id"]) if a.get("entity_id") else None  # an entity the caller cannot read is never named
    if info is None:
        return ""
    label = ""
    if info and info["class"]:
        label = (policy.SCHEDULE_ACTIONS.get(info["class"], {}).get(a["service"]) or {}).get("label") or ""
    text = f"{label} · {info['name']}" if label and info else (a.get("service") or "")
    return text + (f" ועוד {len(acts) - 1}" if len(acts) > 1 else "")


register_reset(__name__, ("_RATE", "_LAST_RUN", "_UNKNOWN_RUN"), reset_limits)  # CR-BE-COMPLEXITY-B-2450: module-level tables (tests/test_singletons_registered.py)
