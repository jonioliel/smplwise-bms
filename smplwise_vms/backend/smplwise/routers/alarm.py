"""The intrusion alarm API (CR-010, אבטחה › אזעקה). Panels, zones and bypass controls come from services/alarm.py; codes,
PINs and the per-user code policy from services/alarm_codes.py. docs/changes/CR-010-SECURITY-ALARM.md is the contract.

Reads: `GET /alarm/panels` (alarm.view, scoped like entity.state.read), `GET /alarm/me`.
Actions: `POST /alarm/panels/{id}/actions` (arm_* with alarm.arm, disarm with alarm.disarm) and
`POST /alarm/zones/{id}/bypass` (alarm.bypass) - through the same device-action path as every entity action (the
allow-list, an `ha_actions` record, the signed bridge call, the confirmation poll `GET /ha/actions/{id}`). JSON only,
the permission before the body, `client_request_id` + `expires_at` on the server's clock, every refusal audited.
Administration (system.configure): `GET /alarm/config`, the pairing overrides, the write-only panel code, each user's
code policy and PIN.

A code - typed or stored - is never written to a table other than its own (encrypted / hashed), never logged, audited,
returned, cached or put in a URL, and never echoed in an error: the bridge's error text is replaced by its code."""
from __future__ import annotations

import datetime as dt
import json
import sqlite3
import threading
import time
import uuid
from typing import Any, Literal

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, ConfigDict, Field, ValidationError

from .. import inside_only
from ..audit import audit
from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn, read_gate, settings_of
from ..db import get_setting, now_iso, unlocked
from ..errors import ApiError
from ..rbac import INSTALLATION, Decision, Principal, authorize, note_grant, permissions_anywhere, require
from ..services import alarm as svc
from ..services import alarm_codes as codes
from ..services import alarm_store as store
from ..services import ha_actions, ha_bridge, ha_client, ha_scope, ha_sync, media_commands, service_identity, step_up
from ..services.timeutil import parse_utc
from ._common import is_json as _is_json, raw_body as _raw_body, rid as _rid
from ..wire import alarm as W
from ..wire import wire
from ..test_reset import register_reset
from ..error_text import tpl

router = APIRouter()

VIEW, ARM, DISARM, BYPASS = "alarm.view", "alarm.arm", "alarm.disarm", "alarm.bypass"
CODE_REFUSALS = {"invalid_code", "code_required", "ServiceValidationError"}
# FIX-VD4-2572 (VD4-10): a command that left and whose answer was lost
OUTCOME_UNKNOWN_TEXT = "לא ידוע אם הפקודה הגיעה ללוח האזעקה: הקשר נפסק אחרי שהיא נשלחה. מצב הלוח יתעדכן בעוד רגע - בדקו אותו לפני לחיצה חוזרת."


# ---------------------------------------------------------------- scope

class _Scope:
    """The caller's reach for the four alarm permissions, computed once per request (entity reach rule, ha_scope)."""

    def __init__(self, conn: sqlite3.Connection, principal: Principal) -> None:
        self.conn, self.principal = conn, principal
        # review M1: a shared room's mirror (`shared_from`) is a placement for every other entity, never for the alarm - reach
        # to a panel or a bypass control comes only from its own anchors and circuits
        self.placed = ha_scope.own_placements(conn)
        self.reach = {p: ha_scope.visible_floors(conn, principal, p) for p in (VIEW, ARM, DISARM, BYPASS)}

    def allowed(self, perm: str, entity_id: str) -> bool:
        wide, floors = self.reach[perm]
        return ha_scope.entity_visible(wide, floors, self.placed, entity_id)

    def decision(self, perm: str, entity_id: str) -> Decision | None:
        for target in [INSTALLATION] + [("floor", p["floor_id"]) for p in self.placed.get(entity_id, [])]:
            d = authorize(self.conn, self.principal, perm, target)
            if d.allowed:
                return d
        return None

    def any_view(self) -> bool:
        wide, floors = self.reach[VIEW]
        return wide or bool(floors)


def _settings(conn: sqlite3.Connection) -> dict[str, Any]:
    from .settings import read_settings

    s = read_settings(conn)
    return {
        "remote_control": s["alarm.remote_control"] == "true",
        "remote_disarm": s["alarm.remote_disarm"] == "true",
        "remote_codeless": s["alarm.remote_codeless"] == "true",
        "code_mode": s["alarm.code_mode"] if s["alarm.code_mode"] in ("personal_pin", "panel_code") else "personal_pin",
        "pin_min_length": int(s["alarm.pin_min_length"]) if str(s["alarm.pin_min_length"]).isdigit() and 4 <= int(s["alarm.pin_min_length"]) <= 8 else 6,
    }


def _remote_block(principal: Principal, cfg: dict[str, Any], kind: str) -> str | None:
    """Why the remote channel refuses this kind of action (arm / disarm / bypass_on / bypass_off), or None."""
    if principal.source not in ("remote", "local"):
        return None
    if not cfg["remote_control"]:
        return "remote_control_disabled"
    if kind in ("disarm", "bypass_on") and not cfg["remote_disarm"]:
        return "remote_disarm_disabled"
    return None


REMOTE_MESSAGES = {
    "remote_control_disabled": "שליטה באזעקה מחוץ לרשת המקומית כבויה בהגדרות המערכת.",
    "remote_disarm_disabled": "נטרול ועקיפת חיישנים מחוץ לרשת המקומית כבויים בהגדרות המערכת.",
}


REDACTED_KEYS = ("state", "last_changed", "tamper", "battery_low", "battery_level", "alarmed", "bypass", "device_class", "zone_number", "aux")


def _visible_panels(conn: sqlite3.Connection, scope: _Scope) -> list[dict[str, Any]]:
    """The panels the caller may view. Security review M4: a zone listed on several panels (an unassigned zone of a
    multi-partition system) shows its state only to a caller who may view EVERY one of them; otherwise it stays in
    the list by name only (redacted) and leaves the ready-to-arm summary, which is recomputed."""
    disc = svc.discover(conn)
    out = [p for p in disc["panels"] if scope.allowed(VIEW, p["entity_id"])]
    for p in out:
        changed = False
        for z in p["zones"]:
            if not all(scope.allowed(VIEW, pid) for pid in z.get("panels", [p["entity_id"]])):
                for k in REDACTED_KEYS:
                    z[k] = None
                # re-review L-c: the state is unknown to this caller - never "closed" / "not bypassed"
                z.update(state="unknown", open=None, fault=None, bypassed=None, available=None, kind="zone", redacted=True)
                changed = True
        if changed:
            p["ready"] = svc.readiness([z for z in p["zones"] if not z.get("redacted")])
    return out


# ---------------------------------------------------------------- reads

@router.get("/alarm/panels", **wire(W.AlarmPanels))
def panels(request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    scope = _Scope(conn, principal)
    if not scope.any_view():
        require(conn, principal, VIEW, INSTALLATION)
    cfg = _settings(conn)
    pol = codes.policy(conn, principal.user_id)
    stored = codes.stored_panel_codes(conn)
    remote = principal.source in ("remote", "local")
    out = []
    # EXTID-295 (CR-USR2 11.6 item 4 / the backlog's "bypass button by permission"): an Arx-only person's zone bypass, its restore and arming with
    # the bypass set go through the service identity, which refuses them unless the extended mode is in force (never while
    # EXTENDED_GO_LIVE_PERMITTED is False) - so they are not offered; the routes' refusals are unchanged
    bypass_reachable = not service_identity.is_local(principal) or service_identity.extended_on(conn)
    for p in _visible_panels(conn, scope):
        eid = p["entity_id"]
        may_bypass = scope.allowed(BYPASS, eid) and bypass_reachable
        can = {
            "arm": scope.allowed(ARM, eid) and _remote_block(principal, cfg, "arm") is None,
            "disarm": scope.allowed(DISARM, eid) and _remote_block(principal, cfg, "disarm") is None,
            "bypass": may_bypass and _remote_block(principal, cfg, "bypass_on") is None,
            "restore": may_bypass and _remote_block(principal, cfg, "bypass_off") is None,
        }
        p["can"] = can
        if not may_bypass:
            # arming with the bypass set is a zone bypass: panel_action asks alarm.bypass for it, so a caller without it is not offered the mode
            p["arm_modes"] = [m for m in p["arm_modes"] if m != "arm_custom_bypass"]
        p["panel_code_set"] = eid in stored
        p["code"] = {k: codes.code_plan(action=k, panel=p, user_policy=pol, mode=cfg["code_mode"], stored=eid in stored, remote=remote, remote_codeless=cfg["remote_codeless"])["prompt"]
                     for k in ("arm", "disarm", "bypass")}
        out.append(p)
    return {
        "panels": out,
        "counts": svc.summary_counts(out),
        "channel": "remote" if remote else "local",
        "remote": {"control": cfg["remote_control"], "disarm": cfg["remote_disarm"], "codeless": cfg["remote_codeless"]},
        "code_mode": cfg["code_mode"],
        "me": {"arm_policy": pol["arm_policy"], "disarm_policy": pol["disarm_policy"], "pin_set": pol["pin_set"]},
        "can_configure": authorize(conn, principal, "system.configure", INSTALLATION).allowed,
        "sync": ha_sync.STATE.as_dict(),
    }


# ---------------------------------------------------------------- body handling (JSON only, the code kept apart)

def _parse(request: Request, raw: bytes, model: type[BaseModel], secret_fields: tuple[str, ...] = ()) -> tuple[BaseModel, dict[str, Any]]:
    """(validated body, {secret field: value}). Secret fields (a code, a PIN) are taken out BEFORE validation, so no
    validation error can ever quote them; they are type-checked by the caller without echoing them."""
    if not _is_json(request.headers.get("content-type")):
        raise ApiError(415, "unsupported_media_type", "הבקשה חייבת להישלח כ־JSON (Content-Type: application/json).")
    try:
        data = json.loads(raw) if raw.strip() else {}
    except (ValueError, RecursionError):
        raise ApiError(422, "validation", "גוף הבקשה אינו JSON תקין.", details={"fields": ["body"]}) from None
    if not isinstance(data, dict):
        raise ApiError(422, "validation", "גוף הבקשה חייב להיות אובייקט JSON.", details={"fields": ["body"]})
    secrets_ = {k: data.pop(k) for k in secret_fields if k in data}
    try:
        body = model.model_validate(data)
    except ValidationError as exc:
        fields = sorted({".".join(str(p) for p in err["loc"]) or "body" for err in exc.errors()})
        raise ApiError(422, "validation", "הבקשה אינה תקינה: " + ", ".join(fields), details={"fields": fields}) from None
    return body, secrets_


EXPIRY_MAX_S = 300.0  # an arm / disarm / bypass may be stamped at most 5 minutes ahead (server clock)


def _envelope(client_request_id: str, expires_at: str) -> None:
    try:
        expires = parse_utc(expires_at)
    except ValueError:
        raise ApiError(422, "validation", "expires_at חייב להיות UTC (Z).") from None
    now = dt.datetime.now(dt.timezone.utc)
    if expires < now:
        raise ApiError(409, "expired", "הבקשה פגה; נסו שוב.")
    if expires > now + dt.timedelta(seconds=EXPIRY_MAX_S):
        # FIX-VIDEO-2570: the same code and text as every other command route (routers/ha.py, devices, WisKey); `fields` kept for old readers
        raise ApiError(422, "expires_too_far", tpl("תוקף הבקשה חייב להסתיים תוך {expiry_max_s} שניות.", expiry_max_s=int(EXPIRY_MAX_S)), details={"fields": ["expires_at"]})


class ActionBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    action: Literal["arm_home", "arm_away", "arm_night", "arm_vacation", "arm_custom_bypass", "disarm"]
    confirmed: bool = False
    client_request_id: str = Field(min_length=1, max_length=80)
    expires_at: str = Field(min_length=1, max_length=40)


class BypassBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    bypassed: bool
    confirmed: bool = False
    client_request_id: str = Field(min_length=1, max_length=80)
    expires_at: str = Field(min_length=1, max_length=40)


def _check_control(conn: sqlite3.Connection, principal: Principal) -> None:
    """The permission before the body: a caller holding neither alarm.arm nor alarm.disarm anywhere gets the audited
    403 before anything they sent is read."""
    if not set(permissions_anywhere(conn, principal)) & {ARM, DISARM}:
        require(conn, principal, ARM, INSTALLATION)


def _check_bypass(conn: sqlite3.Connection, principal: Principal) -> None:
    if BYPASS not in set(permissions_anywhere(conn, principal)):
        require(conn, principal, BYPASS, INSTALLATION)


# review L7: the raw-body routes check the permission on a READ connection, read the body, and only then open the write one
_control_holder_ro = read_gate(_check_control)
_bypass_holder_ro = read_gate(_check_bypass)


class _Act:
    """One alarm action's refusals and audit rows (never a code in `details`)."""

    def __init__(self, request: Request, conn: sqlite3.Connection, principal: Principal, action: str, resource_type: str, resource_id: str) -> None:
        self.request, self.conn, self.principal = request, conn, principal
        self.action, self.resource_type, self.resource_id = action, resource_type, resource_id
        self.details: dict[str, Any] = {"channel": "remote" if principal.source in ("remote", "local") else "local"}

    def audit(self, decision: str, reason: str | None = None, **extra: Any) -> None:
        audit(self.conn, actor=self.principal, action=self.action, decision=decision, resource_type=self.resource_type, resource_id=self.resource_id,
              reason=reason, request_id=_rid(self.request), details={**self.details, **extra})

    def refuse(self, exc: ApiError) -> ApiError:
        self.audit("denied", exc.code, status=exc.status)
        return exc


# Typed pass-through codes (no stored panel code) whose outcome is not known yet: token -> {keys, sent (monotonic),
# ts (the provisional failure's wall-clock stamp), aid (the ha_actions id once sent), target (the expected state)}.
# Security review M2 / M-A: every typed attempt counts as a FAILURE when it is sent (provisionally) and is forgiven only
# when the panel confirms it - a panel such as Risco ignores a wrong code silently - and at most ONE typed attempt per
# user and per panel may be unsettled at a time (429 attempt_pending), so concurrent requests cannot outrun the count.
_PASS_THROUGH: dict[str, dict[str, Any]] = {}
# Final review item 2: the ONLY failures that forgive a typed attempt - those that happen before the command can reach the
# panel (pairing, configuration, the bridge's own refusals, signature / freshness, identity, validation). Everything
# else - a generic HomeAssistantError, a ServiceValidationError without a code key, ha_unavailable after the timeout when
# the command may have reached the panel - stays counted, so a panel that reports a wrong code generically still locks.
PRE_PANEL_FAILURES = frozenset({
    "bridge_not_paired", "ha_not_configured", "bridge_not_installed", "ha_forbidden", "service_not_allowed", "unauthorized",
    "ha_unauthorized", "unknown_user", "ha_unknown_user", "entity_required", "bad_signature", "stale", "replay",
    "bridge_bad_signature", "bridge_stale", "bridge_replay", "identity_unmapped", "action_not_allowed", "action_domain_mismatch",
    "argument_not_allowed", "validation",
})
_PASS_THROUGH_LOCK = threading.Lock()


def _reserve_pass_through(keys: list[str]) -> str | None:
    """Reserve the one unsettled typed attempt for these keys; None when one is already pending."""
    with _PASS_THROUGH_LOCK:
        if any(set(e["keys"]) & set(keys) for e in _PASS_THROUGH.values()):
            return None
        token = uuid.uuid4().hex
        _PASS_THROUGH[token] = {"keys": keys, "sent": time.monotonic(), "ts": None, "aid": None, "target": None}
        return token


def _release_pass_through(token: str) -> None:
    with _PASS_THROUGH_LOCK:
        _PASS_THROUGH.pop(token, None)


def _settle_pass_through(conn: sqlite3.Connection) -> None:
    """Settle every typed attempt whose outcome is known: confirmed -> the provisional failure is forgiven; the panel
    already in the target state and no code refusal -> forgiven too (nothing was guessed); unknown / refused -> it
    stays counted (review L-c: an attempt with nothing to change is not a failure)."""
    with _PASS_THROUGH_LOCK:
        items = [(tok, dict(e)) for tok, e in _PASS_THROUGH.items() if e["aid"]]
    for tok, e in items:
        row = store.action(conn, e["aid"])
        if row is None:
            _release_pass_through(tok)
            continue
        a = ha_actions.as_dict(row)
        if a["status"] == "pending":  # confirmed as soon as the panel reports it; "unknown" after the window
            ha_actions.refresh(conn, a)
            a = ha_actions.action_row(conn, e["aid"])
        if a["status"] == "pending":
            continue
        _release_pass_through(tok)
        forgive = a["status"] == "confirmed"
        if not forgive and a.get("error") != "invalid_code" and a["status"] != "failed":
            cur = store.entity_state(conn, a["entity_id"])
            forgive = bool(cur and e["target"] and cur["state"] == e["target"] and a.get("observed_state") == e["target"])
        if a["status"] == "failed" and a.get("error") in PRE_PANEL_FAILURES:
            forgive = True  # failed before the command could reach the panel: no code was judged
        if forgive and e["ts"] is not None:
            codes.LOCKOUT.forgive(e["keys"], e["ts"], conn)

def _code_gate(act: _Act, plan: dict[str, str], typed: Any, panel: dict[str, Any], stored_code: str | None, *, disarm: bool) -> tuple[str | None, list[str]]:
    """Checks the code the user typed against the plan. Returns (the code to SEND to the panel - None = none, the lockout
    keys of a typed pass-through code). Raises the refusals: code needed, wrong code, locked out. `typed` is never quoted."""
    return gate_code(act.conn, act.principal, plan, typed, panel, stored_code,
                     refuse=act.refuse, audit_wrong=lambda locked: act.audit("denied", "wrong_code", locked_s=int(locked)))


def gate_code(conn: sqlite3.Connection, principal: Principal, plan: dict[str, str], typed: Any, panel: dict[str, Any], stored_code: str | None, *,
              refuse: Any, audit_wrong: Any) -> tuple[str | None, list[str]]:
    """The code gate itself, free of the request (`_code_gate` and `verify_code_for` share it; behaviour unchanged).
    `refuse(ApiError)` audits a refusal and returns the error to raise; `audit_wrong(locked_s)` audits a wrong code.

    Lockout keys (security review M2): a personal PIN counts against its USER only - otherwise an arm-only user could
    lock disarming for everyone with five wrong PINs; the panel's own code (panel_code mode) and a typed pass-through
    code count against the user AND the panel. Only failures count."""
    uid = principal.user_id
    prompt = plan["prompt"]
    keys = [f"user:{uid}"] + ([f"panel:{panel['entity_id']}"] if prompt == "panel" else [])
    if prompt == "unverifiable":
        raise refuse(ApiError(409, "code_unverifiable", "לא הוגדר קוד לוח לאימות. מנהל המערכת מגדיר אותו בהגדרות › מערכת › אזעקה.", details={"prompt": prompt}))
    if prompt == "pin_missing":
        raise refuse(ApiError(409, "pin_not_set", "עדיין אין לך קוד אישי לאזעקה. פנה למנהל המערכת לקבלת קוד אישי.", details={"prompt": prompt}))
    if prompt in ("pin", "panel"):
        if plan["send"] == "typed":
            _settle_pass_through(conn)
        locked = codes.LOCKOUT.locked_for(keys, conn)
        if locked > 0:
            raise refuse(ApiError(429, "code_locked", "יותר מדי ניסיונות קוד שגויים. נסו שוב מאוחר יותר.", retryable=True, details={"retry_after_s": int(locked) + 1}))
        if typed is None or typed == "":
            raise refuse(ApiError(409, "code_required", "נדרש קוד.", details={"prompt": prompt}))
        if not isinstance(typed, str) or len(typed) > svc.CODE_MAX:
            raise refuse(ApiError(422, "wrong_code", "קוד שגוי."))
    if prompt == "pin" or (prompt == "panel" and plan["send"] != "typed"):
        ok = codes.verify_pin(typed, codes.pin_hash_of(conn, uid)) if prompt == "pin" else codes.same_code(typed, stored_code)
        if not ok:
            locked = codes.LOCKOUT.fail(keys, conn)
            if locked:
                from ..services import notify_sources  # CR-018: the administrators hear about a code lockout (never the code or the panel)

                notify_sources.code_lockout(conn, uid)
            audit_wrong(locked)
            raise ApiError(403, "wrong_code", "קוד שגוי.", details={"locked_s": int(locked)} if locked else {})
        codes.LOCKOUT.succeed(keys[0], conn)
    if plan["send"] == "typed":
        if not svc.valid_code(typed, panel.get("code_format")):
            raise refuse(ApiError(422, "wrong_code", "קוד שגוי."))
        return typed, keys
    return (stored_code if plan["send"] == "stored" else None), keys


def code_plan_for(conn: sqlite3.Connection, principal: Principal, panel_entity_id: str, action: str) -> dict[str, str]:
    """What the caller must type to `arm` / `disarm` this panel (codes.code_plan under the caller's own policy and the
    installation's code settings) - the schedules (CR-014) ask before they take a code."""
    cfg = _settings(conn)
    panel = svc.schedule_panel_check(conn, panel_entity_id)
    return codes.code_plan(action=action, panel=panel, user_policy=codes.policy(conn, principal.user_id), mode=cfg["code_mode"],
                           stored=panel_entity_id in codes.stored_panel_codes(conn), remote=principal.source in ("remote", "local"), remote_codeless=cfg["remote_codeless"])


def verify_code_for(conn: sqlite3.Connection, principal: Principal, settings: Any, panel_entity_id: str, action: str, typed: Any, *, refuse: Any = None) -> str:
    """Verify the caller's OWN alarm code for `action` (`arm` | `disarm`) on a panel with the alarm router's gate (the
    same policy, PIN / panel-code comparison, lockout keys and `code_locked`), then discard it - the schedules (CR-014)
    never send or store a code. Returns the plan's `prompt` (`none` = nothing was asked). A panel that itself needs a
    typed code it cannot verify here (no stored panel code) is not verifiable: nothing is asked, nothing is claimed."""
    plan = code_plan_for(conn, principal, panel_entity_id, action)
    if plan["prompt"] == "none" or (plan["prompt"] == "panel" and plan["send"] == "typed"):
        return "none" if plan["prompt"] == "none" else "unverifiable_typed"
    panel = {**svc.schedule_panel_check(conn, panel_entity_id), "entity_id": panel_entity_id}
    stored_code = None
    if plan["prompt"] == "panel" and panel_entity_id in codes.stored_panel_codes(conn):
        try:
            stored_code = codes.panel_code(conn, settings, panel_entity_id)
        except codes.CodeError:
            raise ApiError(503, "code_unreadable", "קוד הלוח השמור אינו קריא. מנהל המערכת יגדיר אותו מחדש בהגדרות › מערכת › אזעקה.") from None
    try:
        gate_code(conn, principal, plan, typed, panel, stored_code, refuse=refuse or (lambda exc: exc), audit_wrong=lambda locked: None)
    finally:
        typed = stored_code = None  # noqa: F841 - the code is discarded as soon as it was compared
    return plan["prompt"]


def _step_up(act: "_Act", plan: dict[str, Any], action: str) -> None:
    """MFA-STEPUP-GATES-2490 (owner Q45: alarm disarm and zone bypass): a fresh step-up proof - after the permission, the remote rules and
    the explicit confirmation, before any code is judged or anything is reserved, recorded or sent. The alarm-PIN fallback (design 4.2,
    owner q24 a): when this action asks for the caller's personal alarm code, that code - verified by the code gate in this same
    request, with its own lockout - is the proof for this one action (never a window, never for anything else)."""
    if plan.get("prompt") == "pin":
        act.details["step_up"] = "alarm_pin"
        return
    step_up.guard_action(act.conn, act.request, act.principal, action)


PIN_STEP_UP_REFUSED_HE = "קוד האזעקה האישי מאשר רק נטרול אזעקה או עקיפת חיישן."


def verify_step_up_pin(conn: sqlite3.Connection, request: Request, principal: Principal, *, code: Any, action: str | None) -> dict[str, Any]:
    """MFA-T095-REST-2530 (CR-011 4E / Q6 = a, owner q24 a; design 4.2 method `alarm_pin`): `POST auth/step-up/verify {method:
    "alarm_pin", code, action}` - the caller's personal alarm code as the step-up proof of ONE alarm disarm / zone bypass on this session
    (step_up.mark_action), when `security.step_up_alarm_pin` is on. It is the browser / PWA fallback of a session that cannot use the phone
    key: under `alarm.remote_codeless` (the default) a remote disarm asks no code of its own, so the step-up dialog asks it instead.
    The SAME lockout as the code gate of the alarm screen (key `user:<id>`, 5 wrong in 5 minutes -> 10 minutes, the administrators told),
    so two doors never double the guesses. Never for any other action; never a window. Audited `auth.step_up.ok` / `.failed`; never the
    code."""
    act = action or ""
    details = {"method": step_up.METHOD_ALARM_PIN, "action": act}

    def failed(reason: str) -> None:
        audit(conn, actor=principal, action="auth.step_up.failed", decision="denied", resource_type="user", resource_id=principal.user_id,
              reason=reason, request_id=_rid(request), details=details)

    if act not in step_up.ALARM_PIN_ACTIONS or not step_up.alarm_pin_enabled(conn):
        failed("step_up_method_refused")
        raise ApiError(409, "step_up_method_refused", PIN_STEP_UP_REFUSED_HE, details={"method": step_up.METHOD_ALARM_PIN, "action": act})
    reason = step_up.not_applicable(conn, request, principal, act)
    if reason == "no_method":
        raise ApiError(409, "step_up_no_method", step_up.NO_METHOD_HE)
    if reason is not None:
        raise ApiError(409, "step_up_not_applicable", step_up.NOT_APPLICABLE_HE, details={"reason": reason})
    if step_up.session_key(request, principal) is None:
        raise ApiError(409, "step_up_no_session", step_up.NO_SESSION_HE)
    pin_hash = codes.pin_hash_of(conn, principal.user_id)
    if not pin_hash:
        failed("pin_not_set")
        raise ApiError(409, "pin_not_set", "עדיין אין לך קוד אישי לאזעקה. פנה למנהל המערכת לקבלת קוד אישי.")
    keys = [f"user:{principal.user_id}"]
    locked = codes.LOCKOUT.locked_for(keys, conn)
    if locked > 0:
        failed("step_up_locked")
        raise ApiError(429, "code_locked", "יותר מדי ניסיונות קוד שגויים. נסו שוב מאוחר יותר.", retryable=True, details={"retry_after_s": int(locked) + 1})
    if not isinstance(code, str) or not code or len(code) > codes.PIN_MAX or not codes.verify_pin(code, pin_hash):
        locked = codes.LOCKOUT.fail(keys, conn)
        if locked:
            from ..services import notify_sources

            notify_sources.code_lockout(conn, principal.user_id)
        failed("step_up_locked" if locked else "step_up_invalid")
        raise ApiError(403, "wrong_code", "קוד שגוי.", details={"locked_s": int(locked)} if locked else {})
    codes.LOCKOUT.succeed(keys[0], conn)
    until = step_up.mark_action(request, principal, act, step_up.METHOD_ALARM_PIN)
    audit(conn, actor=principal, action="auth.step_up.ok", decision="allowed", resource_type="user", resource_id=principal.user_id,
          request_id=_rid(request), details={**details, "minutes": 0, "action_bound": True})
    return {"method": step_up.METHOD_ALARM_PIN, "minutes": 0, "valid_until": step_up.iso(until)}


def _send(act: _Act, request: Request, entity_id: str, action_id: str, args: dict[str, Any], send_code: str | None, client_request_id: str, attributes: dict[str, Any] | None,
          feature: str = "alarm") -> dict[str, Any]:
    """The device-action path: allow-list, ha_actions record (never the code), signed bridge call, honest status."""
    conn, principal = act.conn, act.principal
    settings = settings_of(request)
    if not service_identity.identity_ok(principal, settings):
        raise act.refuse(ApiError(403, "identity_unmapped", "לא ניתן למפות את הזהות לפעולת ההתקן."))
    spec, data = ha_bridge.validate_action(action_id, entity_id, args)
    # USR2 P3 (owner answer Q4): a local (Arx-only) principal arms / disarms through the service identity - after the same Arx permission, remote
    # rules and PIN rules as everyone (all checked by the callers above); the `alarm` feature holds arm / disarm only (no `arm_custom_bypass`:
    # security review F1); the zone-bypass route refuses a local principal itself before reaching here. SVCIDENT2: with the extended mode on,
    # `alarm` also holds `arm_custom_bypass` (the panel route asks alarm.bypass for it first) and the zone-bypass route sends as `alarm.bypass`
    try:
        subj = service_identity.subject(conn, principal, feature, bridge_service="execute", item=(spec["domain"], spec["service"]),
                                        request_id=_rid(request))
    except ApiError as exc:
        raise act.refuse(exc) from None
    if "on_behalf_of" in subj:
        act.details["service_identity"] = True
    secret = ha_bridge.signing_key(conn)
    paired = bool(secret) and bool(get_setting(conn, "bridge.paired_at"))
    aid, now = uuid.uuid4().hex[:12], now_iso()
    cleaned = {k: v for k, v in data.items() if k != "entity_id"}
    store.insert_bridge_action(conn, aid, entity_id, action_id, json.dumps(cleaned, ensure_ascii=False), principal.user_id, principal.username, client_request_id, now,
                               ha_bridge.expectation_for(spec, attributes))
    act.details["id"] = aid
    if not paired:
        store.fail_unpaired(conn, aid, now_iso())
        raise act.refuse(ApiError(503, "bridge_not_paired", "פעולות אלו דורשות את גשר SMPLWISE מותקן ומצומד.", details={"action_id": aid}))
    service_data = dict(data)
    if send_code:
        service_data["code"] = send_code  # the service call's data only - signed, sent, never stored
    payload = ha_bridge.sign(secret or "", {**subj, "domain": spec["domain"], "service": spec["service"], "data": service_data, "request_id": aid})
    try:
        with unlocked(conn):
            result = ha_client.call_bridge_execute(settings, payload)
    except ApiError as exc:
        if media_commands.maybe_sent(exc):
            # FIX-VD4-2572 (VD4-10): the command left and its answer was lost (a read time-out, a dropped link, a 5xx status after the
            # request left): the panel may have armed / disarmed - `unknown`, never "failed", not retryable (the mirror shows the truth;
            # a repeat of the same request id answers this row and sends nothing)
            store.answer_action(conn, aid, "unknown", exc.code, now_iso())
            act.audit("allowed", exc.code, status="unknown", outcome="unknown")
            raise ApiError(504, "action_outcome_unknown", OUTCOME_UNKNOWN_TEXT, retryable=False,
                           details={"outcome": "unknown", "action_id": aid, "error": (exc.details or {}).get("error") or (exc.details or {}).get("status")}) from None
        store.fail_action(conn, aid, exc.code, now_iso())
        act.audit("allowed", exc.code, status="failed")
        # the bridge's own text never travels on (it could in principle quote the request): its code and a fixed message
        raise ApiError(exc.status, exc.code, svc.scrub(exc.user_message, send_code), retryable=exc.retryable, details={"action_id": aid}) from None
    finally:
        payload = service_data = None  # noqa: F841 - drop the code-bearing objects as early as possible
    status, error = ha_actions.bridge_status(result if isinstance(result, dict) else {})
    if error and error not in CODE_REFUSALS and not error.replace("_", "").isalnum():
        error = "bridge_error"
    store.answer_action(conn, aid, status, error, now_iso())
    act.audit("allowed" if status == "pending" else "denied", error, status=status)
    out = ha_actions.action_row(conn, aid)
    out["note"] = "הבקשה התקבלה; המצב מאושר רק כשמגיע עדכון." if status == "pending" else None
    return out


@router.post("/alarm/panels/{entity_id}/actions", status_code=202, **wire(W.AlarmAction))
def panel_action(entity_id: str, request: Request, principal: Principal = Depends(_control_holder_ro), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    body, secret = _parse(request, raw, ActionBody, ("code",))
    typed = secret.get("code")
    disarm = body.action == "disarm"
    perm = DISARM if disarm else ARM
    act = _Act(request, conn, principal, perm, "alarm_panel", entity_id)
    act.details.update(action=body.action, client_request_id=body.client_request_id)
    scope = _Scope(conn, principal)
    panel = next((p for p in _visible_panels(conn, scope) if p["entity_id"] == entity_id), None)
    if panel is None:
        raise act.refuse(ApiError(404, "not_found", "לוח האזעקה לא נמצא."))
    if not scope.allowed(perm, entity_id):
        ha_scope.refuse(conn, principal, perm, entity_id, scope.placed)  # the audited 403
    note_grant(scope.decision(perm, entity_id), perm)
    if (body.action == "arm_custom_bypass" and not scope.allowed(BYPASS, entity_id)
            and (not service_identity.is_local(principal) or service_identity.extended_on(conn))):
        # SVCIDENT2 (owner decisions 2 and, second round, 4 - 2026-10-17): arming with the bypass set is a zone bypass, so it needs alarm.bypass on
        # the panel in addition to alarm.arm - for a Home Assistant user always, for an Arx-only user in the extended mode (with the mode off the
        # service identity refuses an Arx-only user exactly as in 2.6.4)
        ha_scope.refuse(conn, principal, BYPASS, entity_id, scope.placed)
    cfg = _settings(conn)
    blocked = _remote_block(principal, cfg, "disarm" if disarm else "arm")
    if blocked:
        raise act.refuse(ApiError(403, blocked, REMOTE_MESSAGES[blocked]))
    if not disarm and body.action not in panel["arm_modes"]:
        raise act.refuse(ApiError(422, "mode_not_supported", "הלוח אינו תומך במצב הדריכה הזה.", details={"modes": panel["arm_modes"]}))
    if not panel["available"]:
        raise act.refuse(ApiError(409, "panel_unavailable", "לוח האזעקה אינו זמין כרגע."))
    try:
        _envelope(body.client_request_id, body.expires_at)
    except ApiError as exc:
        raise act.refuse(exc) from None
    existing = store.action_by_request(conn, principal.user_id, body.client_request_id)
    if existing:
        return ha_actions.action_row(conn, existing["id"])  # a repeated click never sends twice
    if disarm and body.confirmed is not True:
        raise act.refuse(ApiError(409, "confirmation_required", "נטרול דורש אישור מפורש."))
    stored = codes.stored_panel_codes(conn)
    pol = codes.policy(conn, principal.user_id)
    plan = codes.code_plan(action="disarm" if disarm else "arm", panel=panel, user_policy=pol, mode=cfg["code_mode"], stored=entity_id in stored,
                           remote=principal.source in ("remote", "local"), remote_codeless=cfg["remote_codeless"])
    act.details["code"] = plan["prompt"]  # which kind of code was asked for (none / pin / panel) - never the code
    if disarm or body.action == "arm_custom_bypass":
        _step_up(act, plan, step_up.ACTION_DISARM if disarm else step_up.ACTION_BYPASS)
    stored_code = None
    if entity_id in stored and (plan["send"] == "stored" or plan["prompt"] == "panel"):
        try:
            stored_code = codes.panel_code(conn, settings_of(request), entity_id)
        except codes.CodeError:
            raise act.refuse(ApiError(503, "code_unreadable", "קוד הלוח השמור אינו קריא. מנהל המערכת יגדיר אותו מחדש בהגדרות › מערכת › אזעקה.")) from None
    send_code, keys = _code_gate(act, plan, typed, panel, stored_code, disarm=disarm)
    typed = stored_code = None  # noqa: F841
    token = None
    if plan["send"] == "typed":
        # review M-A: one unsettled typed attempt per user and per panel, counted as a failure until the panel confirms
        token = _reserve_pass_through(keys)
        if token is None:
            raise act.refuse(ApiError(429, "attempt_pending", "הפקודה הקודמת עדיין ממתינה לאישור הלוח. נסו שוב בעוד רגע.", retryable=True, details={"retry_after_s": int(ha_actions.CONFIRM_WINDOW_S) + 1}))
        ts = time.time()
        codes.LOCKOUT.fail(keys, conn, now=ts)
        with _PASS_THROUGH_LOCK:
            _PASS_THROUGH[token].update(ts=ts, target=svc.TARGET_STATE.get(body.action))
    sent = False
    try:
        out = _send(act, request, entity_id, svc.ACTIONS[body.action], {}, send_code, body.client_request_id, {"state": panel["state"]})
        sent = True
    except ApiError as exc:
        if token:
            e = _PASS_THROUGH.get(token) or {}
            if e.get("ts") is not None and exc.code in PRE_PANEL_FAILURES:
                codes.LOCKOUT.forgive(keys, e["ts"], conn)  # failed before the panel: no code was judged
        raise
    finally:
        # final review item 1: whatever went wrong before an action id existed (a database error included), the slot is
        # released - otherwise every typed attempt on this panel would get attempt_pending until a restart. The
        # provisional failure stays counted unless forgiven above.
        if token and not sent:
            _release_pass_through(token)
    if token:
        if out["status"] == "pending":
            with _PASS_THROUGH_LOCK:
                _PASS_THROUGH[token]["aid"] = out["id"]
        else:
            e = _PASS_THROUGH.get(token) or {}
            _release_pass_through(token)
            if out.get("error") in PRE_PANEL_FAILURES and e.get("ts") is not None:
                # final review item 2: forgiven only when the command cannot have reached the panel
                codes.LOCKOUT.forgive(keys, e["ts"], conn)
    if out["status"] == "failed" and out.get("error") in CODE_REFUSALS:
        raise ApiError(422, "code_rejected", "הלוח דחה את הקוד או את הפקודה.", details={"action_id": out["id"]})
    return out


@router.post("/alarm/zones/{zone_entity_id}/bypass", status_code=202, **wire(W.AlarmAction))
def zone_bypass(zone_entity_id: str, request: Request, principal: Principal = Depends(_bypass_holder_ro), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    body, secret = _parse(request, raw, BypassBody, ("code",))
    typed = secret.get("code")
    act = _Act(request, conn, principal, BYPASS, "alarm_zone", zone_entity_id)
    act.details.update(bypassed=body.bypassed, client_request_id=body.client_request_id)
    scope = _Scope(conn, principal)
    found = None
    for p in _visible_panels(conn, scope):
        z = next((z for z in p["zones"] if z["entity_id"] == zone_entity_id), None)
        if z is not None and (found is None or scope.allowed(BYPASS, p["entity_id"])):
            found = (p, z)
    if found is None:
        raise act.refuse(ApiError(404, "not_found", "החיישן לא נמצא."))
    panel, zone = found
    act.details["panel"] = panel["entity_id"]
    # security review M4: a zone listed on several panels (shared partitions) needs alarm.bypass on EVERY one of them
    for pid in zone.get("panels") or [panel["entity_id"]]:
        if not scope.allowed(BYPASS, pid):
            ha_scope.refuse(conn, principal, BYPASS, pid, scope.placed)
    note_grant(scope.decision(BYPASS, panel["entity_id"]), BYPASS)
    cfg = _settings(conn)
    blocked = _remote_block(principal, cfg, "bypass_on" if body.bypassed else "bypass_off")
    if blocked:
        raise act.refuse(ApiError(403, blocked, REMOTE_MESSAGES[blocked]))
    # USR2 P3 security review F1: zone bypass (and its restore) is never for a local (Arx-only) identity - an explicit rule here, not only the
    # absence of the bypass control's service from the `alarm` table; before any code is judged or anything recorded
    try:
        service_identity.refuse_zone_bypass(conn, principal, _rid(request), zone=zone_entity_id)
    except ApiError as exc:
        raise act.refuse(exc) from None
    ctl = zone.get("bypass")
    if not ctl:
        raise act.refuse(ApiError(409, "no_bypass_control", "לחיישן הזה אין מתג עקיפה."))
    act.details["control"] = ctl["entity_id"]
    if not ctl["available"]:
        raise act.refuse(ApiError(409, "control_unavailable", "מתג העקיפה אינו זמין כרגע."))
    try:
        _envelope(body.client_request_id, body.expires_at)
    except ApiError as exc:
        raise act.refuse(exc) from None
    existing = store.action_by_request(conn, principal.user_id, body.client_request_id)
    if existing:
        return ha_actions.action_row(conn, existing["id"])
    if body.confirmed is not True:
        raise act.refuse(ApiError(409, "confirmation_required", "עקיפת חיישן דורשת אישור מפורש."))
    stored = codes.stored_panel_codes(conn)
    plan = codes.code_plan(action="bypass", panel=panel, user_policy=codes.policy(conn, principal.user_id), mode=cfg["code_mode"], stored=panel["entity_id"] in stored,
                           remote=principal.source in ("remote", "local"), remote_codeless=cfg["remote_codeless"])
    act.details["code"] = plan["prompt"]
    if body.bypassed:
        _step_up(act, plan, step_up.ACTION_BYPASS)  # restoring a bypassed zone (re-protecting it) is never gated
    stored_code = None
    if plan["prompt"] == "panel" and panel["entity_id"] in stored:
        try:
            stored_code = codes.panel_code(conn, settings_of(request), panel["entity_id"])
        except codes.CodeError:
            raise act.refuse(ApiError(503, "code_unreadable", "קוד הלוח השמור אינו קריא. מנהל המערכת יגדיר אותו מחדש בהגדרות › מערכת › אזעקה.")) from None
    _code_gate(act, plan, typed, panel, stored_code, disarm=False)  # bypass sends no code; the gate only verifies
    typed = stored_code = None  # noqa: F841
    if ctl["domain"] == "switch":
        action_id, args = ("switch.turn_on" if body.bypassed else "switch.turn_off"), {}
    else:
        option = ctl["on_option"] if body.bypassed else ctl["off_option"]
        if not option:
            raise act.refuse(ApiError(409, "no_bypass_option", "למתג העקיפה אין אפשרות מתאימה."))
        action_id, args = "select.select_option", {"option": option}
    row = store.entity_attributes(conn, ctl["entity_id"])
    attrs = json.loads(row["attributes_json"] or "{}") if row else {}
    return _send(act, request, ctl["entity_id"], action_id, args, None, body.client_request_id, attrs, feature="alarm.bypass")


# ---------------------------------------------------------------- the caller's own code settings

class PinBody(BaseModel):
    model_config = ConfigDict(extra="forbid")


@router.get("/alarm/me", **wire(W.AlarmMe))
def me(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    pol = codes.policy(conn, principal.user_id)
    cfg = _settings(conn)
    return {"arm_policy": pol["arm_policy"], "disarm_policy": pol["disarm_policy"], "pin_set": pol["pin_set"], "pin_set_at": pol["pin_set_at"], "code_mode": cfg["code_mode"]}


def _check_actor(conn: sqlite3.Connection, principal: Principal) -> None:
    """A caller who may use a code at all: alarm.arm, alarm.disarm or alarm.bypass anywhere (review L7)."""
    if not set(permissions_anywhere(conn, principal)) & {ARM, DISARM, BYPASS}:
        require(conn, principal, ARM, INSTALLATION)


_alarm_actor_ro = read_gate(_check_actor)  # review L7


def _check_pin_shape(act: "_Act", pin: Any, conn: sqlite3.Connection) -> None:
    lo = _settings(conn)["pin_min_length"]
    if not codes.valid_pin(pin, lo):
        raise act.refuse(ApiError(422, "invalid_pin", tpl("קוד אישי: {lo}–{pin_max} ספרות.", lo=lo, pin_max=codes.PIN_MAX)))


def _verify_current_pin(act: "_Act", conn: sqlite3.Connection, user_id: str, current: Any) -> None:
    """The caller's current PIN (a borrowed unlocked session cannot replace it); failures count toward the lockout."""
    key = [f"user:{user_id}"]
    locked = codes.LOCKOUT.locked_for(key, conn)
    if locked > 0:
        raise act.refuse(ApiError(429, "code_locked", "יותר מדי ניסיונות קוד שגויים. נסו שוב מאוחר יותר.", retryable=True, details={"retry_after_s": int(locked) + 1}))
    if not isinstance(current, str) or not codes.verify_pin(current, codes.pin_hash_of(conn, user_id)):
        codes.LOCKOUT.fail(key, conn)
        raise act.refuse(ApiError(403, "wrong_code", "הקוד הנוכחי שגוי."))
    codes.LOCKOUT.succeed(key[0], conn)


@router.put("/alarm/me/pin", **wire(W.AlarmPinSet))
def set_my_pin(request: Request, principal: Principal = Depends(_alarm_actor_ro), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Change the caller's own PIN. Security review M3: changing an existing PIN needs the current one; the FIRST PIN is
    set by an administrator (משתמשים והרשאות) - or here, by a user who types the stored code of a panel they may see
    correctly (constant-time; failures count toward the lockout of the user and that panel). Audited without values."""
    _, secret = _parse(request, raw, PinBody, ("pin", "current_pin", "panel_code"))
    act = _Act(request, conn, principal, "alarm.pin", "user", principal.user_id)
    pin = secret.get("pin")
    _check_pin_shape(act, pin, conn)
    if codes.pin_hash_of(conn, principal.user_id):
        _verify_current_pin(act, conn, principal.user_id, secret.get("current_pin"))
        how = "changed"
    else:
        typed = secret.get("panel_code")
        scope = _Scope(conn, principal)
        # re-review L-a: only a panel the caller may DISARM (an arm-only user must not test panel-code guesses), and the
        # guess counts against the user AND those panels
        stored = [p for p in codes.stored_panel_codes(conn) if scope.allowed(DISARM, p)]
        if not stored:
            raise act.refuse(ApiError(409, "pin_by_admin", "פנה למנהל המערכת לקבלת קוד אישי."))
        keys = [f"user:{principal.user_id}"] + [f"panel:{p}" for p in stored]
        locked = codes.LOCKOUT.locked_for(keys, conn)
        if locked > 0:
            raise act.refuse(ApiError(429, "code_locked", "יותר מדי ניסיונות קוד שגויים. נסו שוב מאוחר יותר.", retryable=True, details={"retry_after_s": int(locked) + 1}))
        match = None
        if isinstance(typed, str) and typed:
            for p in stored:
                try:
                    if codes.same_code(typed, codes.panel_code(conn, settings_of(request), p)):
                        match = p
                except codes.CodeError:
                    continue
        if match is None:
            codes.LOCKOUT.fail(keys, conn)
            raise act.refuse(ApiError(403, "wrong_code", "קוד הלוח שגוי. אפשר גם לפנות למנהל המערכת לקבלת קוד אישי."))
        codes.LOCKOUT.succeed(keys[0], conn)
        how = "first_by_panel_code"
    pol = codes.set_pin(conn, principal.user_id, pin, principal.username)
    act.audit("allowed", None, pin=how)
    return {"pin_set": pol["pin_set"], "pin_set_at": pol["pin_set_at"]}

# ---------------------------------------------------------------- administration (system.configure)

def _configurer(principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> Principal:
    require(conn, principal, "system.configure", INSTALLATION)
    return principal


_configurer_ro = read_gate(lambda conn, principal: require(conn, principal, "system.configure", INSTALLATION))  # review L7


@router.get("/alarm/config", **wire(W.AlarmConfig))
def config(request: Request, principal: Principal = Depends(_configurer_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    ents = svc.load(conn)
    ovr = svc.overrides(conn)
    disc = svc.discover(conn, ents, ovr)
    for p in disc["panels"]:
        p["panel_code"] = {**codes.panel_code_info(conn, p["entity_id"]), "readable": codes.panel_code_readable(conn, settings_of(request), p["entity_id"])}
    platforms = {p["platform"] for p in disc["panels"] if p.get("platform")}

    def _brief(e: dict[str, Any]) -> dict[str, Any]:
        return {"entity_id": e["entity_id"], "name": e.get("name") or e.get("original_name") or (e.get("attributes") or {}).get("friendly_name") or e["entity_id"], "platform": e.get("platform"), "domain": e["domain"]}

    return {
        **disc,
        "overrides": list(ovr.values()),
        "candidates": {
            "controls": [_brief(e) for e in ents if e["domain"] in ("switch", "select") and (svc.is_bypass_control(e) or e.get("platform") in platforms)][:1000],
            "sensors": [_brief(e) for e in ents if e["domain"] == "binary_sensor"][:2000],
        },
        "integrations": {k: {"label": v.label, "note": v.note, "verified": v.verified} for k, v in svc.INTEGRATIONS.items()},
        # final review item 3: bypass-like controls held by the fail-closed fallback (no config entry), and the ones an
        # administrator released as "not an alarm control"
        "fallback_controls": sorted(svc.fallback_controls(conn, ents)),
        "not_alarm": sorted(svc.not_alarm_marks(conn)),
        "settings": _settings(conn),
    }


class OverrideBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    panel_entity_id: str | None = Field(default=None, max_length=255)
    bypass_entity_id: str | None = Field(default=None, max_length=255)
    excluded: bool = False
    # review L4: pairing a control that carries no bypass marker needs this explicit confirmation
    confirm_not_bypass_like: bool = False


@router.put("/alarm/overrides/{zone_entity_id}", **wire(W.AlarmOverride))
def put_override(zone_entity_id: str, request: Request, principal: Principal = Depends(_configurer_ro), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    body, _ = _parse(request, raw, OverrideBody)
    act = _Act(request, conn, principal, "alarm.mapping", "alarm_zone", zone_entity_id)
    zone = store.live_entity_domain(conn, zone_entity_id)
    if not zone or zone["domain"] != "binary_sensor":
        raise act.refuse(ApiError(404, "not_found", "החיישן לא נמצא (נדרש binary_sensor)."))
    if body.panel_entity_id:
        r = store.live_entity_domain(conn, body.panel_entity_id)
        if not r or r["domain"] != "alarm_control_panel":
            raise act.refuse(ApiError(422, "validation", "הלוח לא נמצא.", details={"fields": ["panel_entity_id"]}))
    if body.bypass_entity_id:
        r = store.live_entity(conn, body.bypass_entity_id)
        ok = bool(r) and r["domain"] in ("switch", "select")
        if ok and r["domain"] == "select":
            ok = svc.select_options(ha_sync.entity_row(r))[0] is not None
        if not ok:
            raise act.refuse(ApiError(422, "validation", "מתג העקיפה חייב להיות switch או select עם אפשרות עקיפה.", details={"fields": ["bypass_entity_id"]}))
        if not svc.is_bypass_control(ha_sync.entity_row(r)) and not body.confirm_not_bypass_like:
            # review L4: a plain switch (a light, a door release) taken for a bypass control would be operated from the
            # alarm screen and withdrawn from every other screen - only on an explicit confirmation
            raise act.refuse(ApiError(409, "not_bypass_like", "למתג הזה אין סימן עקיפה (bypass). לשייך אותו בכל זאת כמתג העקיפה של החיישן?", details={"entity_id": body.bypass_entity_id}))
    store.put_override(conn, zone_entity_id, body.panel_entity_id or None, body.bypass_entity_id, 1 if body.excluded else 0, now_iso(), principal.username)
    act.audit("allowed", None, panel_entity_id=body.panel_entity_id, bypass_entity_id=body.bypass_entity_id, excluded=body.excluded, confirm_not_bypass_like=body.confirm_not_bypass_like)
    return dict(store.override(conn, zone_entity_id))


class NotAlarmBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    not_alarm: bool


@router.put("/alarm/controls/{entity_id}/not-alarm", **wire(W.AlarmNotAlarm))
def put_not_alarm(entity_id: str, request: Request, principal: Principal = Depends(_configurer_ro), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Final review item 3: release a bypass-like switch / select that is not part of the alarm (e.g. a boiler bypass
    valve on the same MQTT broker) - it leaves the unpaired list and the fail-closed fallback, and becomes an ordinary
    entity again for the other screens. system.configure, audited; `not_alarm: false` takes the mark back."""
    body, _ = _parse(request, raw, NotAlarmBody)
    act = _Act(request, conn, principal, "alarm.mapping", "ha_entity", entity_id)
    r = store.live_entity_domain(conn, entity_id)
    if not r or r["domain"] not in ("switch", "select"):
        raise act.refuse(ApiError(404, "not_found", "המתג לא נמצא (נדרש switch או select)."))
    if body.not_alarm:
        paired = store.paired_as_bypass(conn, entity_id)
        if paired:
            raise act.refuse(ApiError(409, "paired_by_hand", "המתג משויך ידנית לחיישן; בטלו קודם את השיוך."))
        store.mark_not_alarm(conn, entity_id, now_iso(), principal.username)
    else:
        store.delete_override(conn, entity_id)
    act.audit("allowed", None, not_alarm=body.not_alarm)
    return {"entity_id": entity_id, "not_alarm": body.not_alarm, "alarm_managed": svc.is_managed_control(conn, entity_id)}


@router.delete("/alarm/overrides/{zone_entity_id}", **wire(W.AlarmRemoved))
def delete_override(zone_entity_id: str, request: Request, principal: Principal = Depends(_configurer), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    n = store.delete_override(conn, zone_entity_id)
    _Act(request, conn, principal, "alarm.mapping", "alarm_zone", zone_entity_id).audit("allowed", None, reset=True)
    return {"removed": n}


class EmptyBody(BaseModel):
    model_config = ConfigDict(extra="forbid")


@router.put("/alarm/panels/{entity_id}/code", **wire(W.AlarmPanelCode))
def put_panel_code(entity_id: str, request: Request, principal: Principal = Depends(_configurer_ro), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Store the panel's own code (write-only, encrypted). The reply says only that it is set."""
    _, secret = _parse(request, raw, EmptyBody, ("code",))
    act = _Act(request, conn, principal, "alarm.panel_code", "alarm_panel", entity_id)
    r = store.live_entity_domain_attributes(conn, entity_id)
    if not r or r["domain"] != "alarm_control_panel":
        raise act.refuse(ApiError(404, "not_found", "לוח האזעקה לא נמצא."))
    fmt = (json.loads(r["attributes_json"] or "{}") or {}).get("code_format")
    code = secret.get("code")
    if not svc.valid_code(code, fmt if fmt in ("number", "text") else None):
        raise act.refuse(ApiError(422, "invalid_code_format", "הקוד אינו בפורמט שהלוח מקבל." + (" (ספרות בלבד)" if fmt == "number" else "")))
    try:
        info = codes.set_panel_code(conn, settings_of(request), entity_id, code, principal.username)
    except (codes.CodeError, OSError):  # review L1: a damaged / unwritable key file - said plainly, never the code
        raise act.refuse(ApiError(503, "code_key_unavailable", "קובץ המפתח של קודי האזעקה פגום או שאי אפשר לכתוב אותו (keys/alarm-codes.key בתיקיית הנתונים). הקוד לא נשמר.")) from None
    code = None  # noqa: F841
    act.audit("allowed", None, panel_code="set")
    return {"panel_code": info}


@router.delete("/alarm/panels/{entity_id}/code", **wire(W.AlarmPanelCode))
def delete_panel_code(entity_id: str, request: Request, principal: Principal = Depends(_configurer), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    removed = codes.clear_panel_code(conn, entity_id)
    _Act(request, conn, principal, "alarm.panel_code", "alarm_panel", entity_id).audit("allowed", None, panel_code="cleared" if removed else "absent")
    return {"panel_code": codes.panel_code_info(conn, entity_id)}


def _sole_configurer(conn: sqlite3.Connection, principal: Principal) -> bool:
    """No other active user holds system.configure (at installation scope)."""
    for r in store.other_active_users(conn, principal.user_id):
        other = Principal(user_id=r["id"], username=r["username"] or "", display_name="", source="dev")
        if authorize(conn, other, "system.configure", INSTALLATION).allowed:
            return False
    return True


def _own_change(act: "_Act", conn: sqlite3.Connection, current: Any) -> None:
    """Security review M3: an administrator changes their OWN alarm policy or PIN only with their current PIN - without
    one, another administrator does it (a borrowed admin session must not make itself code-less)."""
    if not codes.pin_hash_of(conn, act.principal.user_id):
        if _sole_configurer(conn, act.principal):
            # re-review L-b: nobody else could ever do it - the only administrator sets their own, audited as bootstrap
            act.action = "alarm.pin.bootstrap"
            act.audit("allowed", "sole_administrator")
            act.action = "alarm.pin"
            return
        raise act.refuse(ApiError(403, "own_change_by_other_admin", "את מדיניות האזעקה והקוד האישי שלך משנה מנהל מערכת אחר (או אתה, עם הקוד האישי הנוכחי)."))
    _verify_current_pin(act, conn, act.principal.user_id, current)


@router.get("/alarm/users/{user_id}", **wire(W.AlarmUserPolicy))
def user_policy(user_id: str, principal: Principal = Depends(_configurer_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    if not store.user_exists(conn, user_id):
        raise ApiError(404, "not_found", "המשתמש לא נמצא.")
    return {"user_id": user_id, **codes.policy(conn, user_id), "code_mode": _settings(conn)["code_mode"]}


class PolicyBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    arm_policy: Literal["no_code", "code_required"] | None = None
    disarm_policy: Literal["no_code", "code_required"] | None = None


@router.put("/alarm/users/{user_id}/policy", **wire(W.AlarmUserPolicy))
def put_user_policy(user_id: str, request: Request, principal: Principal = Depends(_configurer_ro), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    body, secret = _parse(request, raw, PolicyBody, ("current_pin",))
    act = _Act(request, conn, principal, "alarm.user_policy", "user", user_id)
    if not store.user_exists(conn, user_id):
        raise act.refuse(ApiError(404, "not_found", "המשתמש לא נמצא."))
    inside_only.refuse_about(conn, principal, request, user_id, act.action)
    if user_id == principal.user_id:
        _own_change(act, conn, secret.get("current_pin"))
    pol = codes.set_policy(conn, user_id, body.arm_policy, body.disarm_policy, principal.username)
    act.audit("allowed", None, arm_policy=pol["arm_policy"], disarm_policy=pol["disarm_policy"])
    return {"user_id": user_id, **pol}


@router.put("/alarm/users/{user_id}/pin", **wire(W.AlarmUserPolicy))
def put_user_pin(user_id: str, request: Request, principal: Principal = Depends(_configurer_ro), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """An administrator sets a user's PIN (e.g. for someone who never opens the screen); the user may change it later."""
    _, secret = _parse(request, raw, PinBody, ("pin", "current_pin"))
    act = _Act(request, conn, principal, "alarm.pin", "user", user_id)
    if not store.user_exists(conn, user_id):
        raise act.refuse(ApiError(404, "not_found", "המשתמש לא נמצא."))
    inside_only.refuse_about(conn, principal, request, user_id, act.action)
    if user_id == principal.user_id:
        _own_change(act, conn, secret.get("current_pin"))
    _check_pin_shape(act, secret.get("pin"), conn)
    pol = codes.set_pin(conn, user_id, secret["pin"], principal.username)
    act.audit("allowed", None, pin="set")
    return {"user_id": user_id, **pol}


@router.delete("/alarm/users/{user_id}/pin", **wire(W.AlarmUserPolicy))
def delete_user_pin(user_id: str, request: Request, principal: Principal = Depends(_configurer), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    act = _Act(request, conn, principal, "alarm.pin", "user", user_id)
    if not store.user_exists(conn, user_id):  # review L7
        raise act.refuse(ApiError(404, "not_found", "המשתמש לא נמצא."))
    inside_only.refuse_about(conn, principal, request, user_id, act.action)
    if user_id == principal.user_id:
        raise act.refuse(ApiError(403, "own_pin_by_other_admin", "את הקוד האישי שלך מוחק מנהל מערכת אחר."))
    pol = codes.set_pin(conn, user_id, None, principal.username)
    _Act(request, conn, principal, "alarm.pin", "user", user_id).audit("allowed", None, pin="cleared")
    return {"user_id": user_id, **pol}


def _reset_for_tests() -> None:
    """Test seam: puts the module-level tables back to what a freshly started process has (smplwise.test_reset; product code never calls it)."""
    _PASS_THROUGH.clear()


register_reset(__name__, ("_PASS_THROUGH",), _reset_for_tests)  # CR-SINGLETONS-REST-2480: module-level tables (tests/test_singletons_registered.py)
