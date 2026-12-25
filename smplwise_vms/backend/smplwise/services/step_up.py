"""MFA-STEPUP-TRAIN-2490 slice 1 (owner decisions 2026-11-22, Q45/Q46 + note): step-up before every change of settings, users and
permissions, with a 5-minute grace, and ONE setting that turns step-up off (then the second factor is asked only at sign-in).

How the gate works (one central place, no per-route copies):

* `rbac.require()` calls `on_grant()` after it ALLOWED a permission. When the permission is one of `GATED_PERMISSIONS` and the
  connection belongs to an HTTP request whose method changes something (not GET / HEAD / OPTIONS), `guard()` runs. So every current
  and future write route that authorises one of those permissions with `require()` is gated, AFTER its authorisation and before it acts.
* The connection -> request link is made by `auth._track` (get_conn / get_read_conn): `attach()` on open, `detach()` on close. A
  connection a handler or a background job opens on its own is never linked, so it is never gated.
* `guard()` passes when step-up does not apply to this caller (see `not_applicable`), or when the caller's session holds a fresh proof.
  Otherwise the request's own writes are rolled back (an ApiError commits, so nothing half-written may stay), the refusal is audited
  (`auth.step_up.required`) and the answer is `403 step_up_required` with the methods the caller can use.

Proofs ("marks") live server-side, in memory, per session: never on the HA token and never in a client cookie. A mark is keyed by a
hash of the session's sign-in (the HA refresh-token sign-in, the local session chain, the app session) and bound to the user id. A
restart forgets them (the user is asked again). Sources of a mark:

* `POST auth/step-up/verify` with a current authenticator-app code (method `totp`; passkeys / the phone key come in later slices);
* a remote sign-in that just showed the code (`note_sign_in_factor`, called by ha_user_auth.exchange);
* the first code of an enrolment in this session (`note_proof`, routers/second_factor.confirm);
* a local (Arx-only) session whose sign-in showed the factor (`auth_local_sessions.factor_at`) within the window.

Settings: `security.step_up` on | off (MFA-SECFIX-2500: the DEFAULT since the owner's answer Q2 = b of 2026-11-24 - only the sign-in factor); `security.step_up_minutes` 0-30
(default 5; 0 = every action: a verified proof is good for ONE gated request within ONE_SHOT_S, sign-in proofs do not count);
`security.step_up_local` off (default: the local channel, Ingress, keeps today's behaviour - CR-011 E) | on.

Not gated (slice 1): a bearer caller with a LONG-LIVED HA access token (owner decision Q48; MFA-TOKENS-2490 narrowed slice 1's exemption
of every bearer caller - a short-lived bearer token is gated like a session, services/access_tokens.kind_of); a
user with no step-up method (no authenticator code enrolled: current behaviour kept, an open question in
docs/changes/MFA-STEPUP-TRAIN-2490.md); the routes that demand their own per-call code (`EXEMPT_ROUTES`).

Slice 3 (MFA-STEPUP-GATES-2490, docs/changes/MFA-STEPUP-GATES-2490.md):

* the physical-safety actions (`PHYSICAL_ACTIONS`: alarm disarm, zone bypass, opening a door) are gated by `guard_action()` at their
  choke points (routers/alarm.py, routers/ha.py, routers/access_control_door.open_door, the door runs, the hold-open button, the
  acceptance pulse) - same switch, window and proofs; the personal alarm code typed for an alarm action is that action's proof;
* once-actions (`ONCE_ROUTES`, grace 0): the factor reset, the bridge-key reveal and the passkey removal need a proof on EVERY call
  (`once_proof()`: the own code in the request, or a once-proof from `auth/step-up/verify` bound to the action);
* an authority that grants a gated change without require() calls `on_grant()` itself (rbac_admin.assigns_anywhere, the
  door-automation settings, the visitor entrance flag, the WisKey door settings, the tickets costs and intake lexicon);
* a handler that opens its own connection is inside its request too (`current_request()`, set by main.CorrelationId until the
  response starts);
* write-method routes that change nothing are listed in `READ_ONLY_ROUTES`; tests/test_mfa_stepup_gates_2490.py walks the route
  table and fails on a write route that uses a gated permission without a gate or a listed reason."""
from __future__ import annotations

import hashlib
import sqlite3
import threading
import time
from contextvars import ContextVar
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any

from ..errors import ApiError

STEP_UP_KEY = "security.step_up"
MINUTES_KEY = "security.step_up_minutes"
LOCAL_KEY = "security.step_up_local"
# MFA-SECFIX-2500 (owner answer Q2 = b, 2026-11-24; NOT the recommendation): step-up is OFF by default - the owner switches it on
# himself ("never ask for re-confirmation unless I switched it on"). While it is off the train asks nothing beyond what 2.49.0 asked:
# only the once-actions that always demanded their own code (another user's factor reset, the bridge-key reveal, the administrator's
# passkey removal of an Arx-only identity) keep asking. The proofs the slices added (passkey add / remove, a new batch of recovery
# codes, phone-key add / revoke, a code enrolment next to another factor, the physical gates) apply only while it is on - see
# `factor_change_proof_on`. SR-3's recent sign-in for a FIRST factor stays (a re-sign-in, not a code prompt).
# MFA-FACTOR-HARDEN-2520 (review N-1, owner-approved): with step-up off, EVERY factor added from outside (a code enrolment, a
# passkey, a phone key, a new batch of recovery codes) asks that same recent sign-in - `require_first_factor_freshness`.
DEFAULT_ON = "off"  # the name is kept for the importers; the value is the default of `security.step_up`
DEFAULT_MINUTES = 5
MAX_MINUTES = 30
DEFAULT_LOCAL = "off"
ONE_SHOT_S = 60.0  # security.step_up_minutes = 0: how long a verified proof waits for the one gated request it is good for
MAX_MARKS = 20000

# The permissions whose WRITE use needs a fresh proof: settings (system and module configuration, restore, update, the bridge key, the
# partner interface), users (Arx-only users, HA users) and permissions (role bindings, custom roles). Reads are never gated.
SETTINGS_PERMISSIONS = frozenset({"system.configure", "sources.configure", "nvr.configure", "site.content.configure", "calendar.configure",
                                  "tickets.configure", "backup.manage", "system.update", "bridge.key.rotate", "partner.manage",
                                  "tenants.configure"})  # TENANTS-CORE-2690: the Tenant Relations settings (management)
USERS_PERMISSIONS = frozenset({"identity.local.manage", "users.ha_manage"})
PERMISSIONS_PERMISSIONS = frozenset({"rbac.assign", "rbac.roles.manage"})
GATED_PERMISSIONS = SETTINGS_PERMISSIONS | USERS_PERMISSIONS | PERMISSIONS_PERMISSIONS
SAFE_METHODS = frozenset({"GET", "HEAD", "OPTIONS"})

# MFA-STEPUP-GATES-2490 (slice 3): the physical-safety actions. Owner Q45 names alarm disarm and zone bypass; the slice card adds
# opening a door (design 4.2 scope `alarm_doors`, inside the owner's `all_sensitive`). They are authorised by their own authorities
# (the alarm scope, the one door rule, the bridge action's grant), not by require(), so each choke point calls guard_action()
# explicitly, after its authorisation and before anything is sent. Same switch, same window, same proofs as the settings gate (the
# security docs are silent on a separate grace: recorded as an open question in docs/changes/MFA-STEPUP-GATES-2490.md).
ACTION_DISARM = "alarm.disarm"
ACTION_BYPASS = "alarm.bypass"
ACTION_DOOR_OPEN = "door.open"
PHYSICAL_ACTIONS = frozenset({ACTION_DISARM, ACTION_BYPASS, ACTION_DOOR_OPEN})
# the permissions those actions are judged by (the route-table ratchet looks for them; never gated through require() directly)
PHYSICAL_PERMISSIONS = frozenset({"alarm.disarm", "alarm.bypass", "door.unlock", "access.doors.open", "access.release"})

# MFA-STEPUP-GATES-2490: once-actions (grace 0). These routes demand a proof for EVERY call - the caller's own current code in the
# request (`X-Arx-Second-Factor` or the body's `code`, as before), or a once-proof made by `POST auth/step-up/verify` with this
# action, consumed by the one call within ONE_SHOT_S. A window proof or a sign-in proof never counts for them, and the window gate
# leaves them to their own check (EXEMPT_ROUTES).
ONCE_RESET = "auth.second_factor.reset"  # routers/second_factor.admin_reset: the administrator's own code
ONCE_REVEAL = "bridge.key.code_revealed"  # routers/bridge_key.reveal_new_code: mandatory own code
ONCE_PASSKEY = "auth.local.passkey.removed"  # routers/local_passkeys.admin_remove: the administrator's own code
ONCE_ROUTES: dict[tuple[str, str], str] = {
    ("DELETE", "/auth/second-factor/users/{user_id}"): ONCE_RESET,
    ("POST", "/system/bridge-key/revoke/reveal"): ONCE_REVEAL,
    ("DELETE", "/identity/local-users/{user_id}/passkeys/{pk_id}"): ONCE_PASSKEY,
}
ONCE_ACTIONS = frozenset(ONCE_ROUTES.values())
# MFA-RESET-HARDENING-2510 (design 4.2 `security.step_up_once_actions`; slice 3's open question 7; owner Q5 "never ask for
# re-confirmation unless I switched it on"): the once-actions that apply ONLY while step-up applies to the caller (`not_applicable` is
# None - the switch on, the channel covered, a method to prove with). Then the 5-minute window does not count for them: each call needs
# a once-proof (the own current code in `X-Arx-Second-Factor`, or `auth/step-up/verify {action}` just before). With step-up off (the
# default) they ask nothing, as before the train. A route declares its once-action BEFORE it authorises (`declare_once`), so the
# central gate asks for the once-proof instead of a window proof (one prompt); `require_once_when_on` is the explicit check.
ONCE_ADMIN_ROLE = "rbac.system_admin.assign"  # a binding of the `system_admin` role (allow) - the single, group and bulk binding routes
ONCE_RESTORE = "backup.restore"  # a backup restore - local archive (routers/backup) and off-box copy (routers/backup_offbox)
STEP_UP_ONCE_ACTIONS = frozenset({ONCE_ADMIN_ROLE, ONCE_RESTORE})
ANY_ONCE_ACTIONS = ONCE_ACTIONS | STEP_UP_ONCE_ACTIONS
ONCE_DECLARED_ATTR = "sw_step_up_once"  # request.state: the conditional once-action this request performs
ONCE_DONE_ATTR = "sw_step_up_once_ok"  # request.state: that once-action was proved (or did not apply) in this request
# The caller's own factor changes: each needs a proof whatever `security.step_up` says (slices 4, 7, 8).
FACTOR_CHANGE_ACTIONS = frozenset({"auth.second_factor.enroll", "auth.recovery_codes.regenerate", "auth.passkey.register", "auth.passkey.remove",
                                   "auth.device_key.register", "auth.device_key.revoke"})
# MFA-SECFIX-2500 (SR-4, W-1; owner questions page Q13, recommendation): a recovery code is a step-up proof for the normal window
# only. Never for a once-action, never to mint a new batch of recovery codes, and never to ADD a factor (a passkey, a phone key) - so
# one leaked code cannot be laundered into something lasting. Removing one's own lost passkey / phone key stays possible with it
# (the lost-device path, as removing the authenticator code with a recovery code - slice 7's `disable`).
FACTOR_ADD_ACTIONS = frozenset({"auth.second_factor.enroll", "auth.recovery_codes.regenerate", "auth.passkey.register", "auth.device_key.register"})
NO_RECOVERY_ACTIONS = ANY_ONCE_ACTIONS | FACTOR_ADD_ACTIONS
EXEMPT_ROUTES = frozenset(ONCE_ROUTES)

# MFA-STEPUP-GATES-2490: write-method routes that authorise a gated permission but change nothing (previews, checks, dry runs,
# connection tests that store nothing). The gate leaves them alone; each entry says why. The route-table ratchet
# (tests/test_mfa_stepup_gates_2490.py) fails on an entry that names no route.
READ_ONLY_ROUTES: dict[tuple[str, str], str] = {
    ("POST", "/access/preview"): "the effect of a binding before it is saved - computed, nothing written",
    ("POST", "/access/roles/preview"): "the effect of a role edit before it is saved - computed, nothing written",
    ("POST", "/access/groups/{group_id}/impact"): "a group change applied inside a savepoint and rolled back",
    ("POST", "/ha-users/check"): "a read-only probe of the user list; only the probe's own result is kept",
    ("POST", "/nvr/encoding-batches/preview"): "the plan of an encoding batch - nothing is sent to the recorder",
    ("POST", "/access-control/installer/platform/import/preview"): "an import preview - nothing is written to WisKey or Arx",
    ("POST", "/access-control/installer/platform/retention/preview"): "a retention preview - nothing is deleted",
    ("POST", "/access-control/installer/platform/config/read"): "reads the station configuration",
    ("POST", "/access-control/installer/platform/config/preview"): "a configuration preview - nothing is applied",
    ("POST", "/access-control/installer/platform/maintenance/preview"): "a maintenance preview - nothing is queued",
    ("POST", "/tickets/admin/message-templates/preview"): "renders a template with sample values",
    ("POST", "/tickets/rules/test"): "a dry run of a rule on a read connection",
    # Rests on the id: random, given only to the person who opened the upload, never listed by a route and never written to the audit log. Keep it so.
    ("PUT", "/backups/uploads/{upload_id}"): "one part of an upload that `POST /backups/uploads` opened behind the gate, into a file nothing reads "
                                             "before `finish`, which asks again (BACKUP-UPLOAD-PARTS-2820: a large file has hundreds of parts)",
}

API_PREFIX = "/api/v1"
METHOD_TOTP = "totp"
METHOD_PASSKEY = "passkey"  # MFA-PASSKEYS-2490 (slice 4): a WebAuthn assertion on a step-up challenge (services/user_passkeys)
METHOD_RECOVERY = "recovery_code"  # MFA-RECOVERY-CODES-2490: a one-time recovery code, accepted by `verify` in place of the code
METHOD_DEVICE_KEY = "device_key"  # MFA-DEVICEKEY-2490 (slice 8): a phone-key signature on a step-up challenge (services/device_keys)
# MFA-T095-REST-2530 (CR-011 option D, design 4.2 method `alarm_pin`): two ACTION-BOUND methods. Each proves ONE request of exactly the
# action it was given for, on this session (`mark_action`) - never a window, never another action, never a once-action or a factor change.
METHOD_PUSH = "push"  # an approval on the phone (services/push_approval: number matching, signed by the phone key) - `security.push_approval`
METHOD_ALARM_PIN = "alarm_pin"  # the personal alarm code (CR-010) for an alarm action only - `security.step_up_alarm_pin`
ACTION_BOUND_METHODS = frozenset({METHOD_PUSH, METHOD_ALARM_PIN})
# FIX-SA3-2571 (third deep review SA3-02, owner decision): a phone-key proof given for a named action is action-bound too - the phone
# shows exactly the signed action, so the confirmation opens exactly that action (one request), never the whole window. Unlike the two
# above it may also prove the caller's own factor change (`fresh_proof(action=...)`); a once-action keeps its once-proof (mark_once).
ACTION_BOUND_FACTOR_METHODS = frozenset({METHOD_DEVICE_KEY})
ALARM_PIN_KEY = "security.step_up_alarm_pin"
DEFAULT_ALARM_PIN = "off"  # owner rule: a new behaviour ships off (CR-011 Q6 = a, owner q24 a: the personal alarm code; opt-in here)
STATE_ATTR = "sw_step_up"  # request.state: "ok" once this request passed the gate (require() may run several times)
# SMALLFIX-SAFETY-2580 (review DEEP6-2574-R258A R6RA-07): the actions this request passed on an action-bound proof, or because the caller
# has no method for that action - each counts for its own action only, never as the request-wide "ok"
PASSED_ATTR = "sw_step_up_actions"

# MFA-SECFIX-2500: the texts name every method (the code, a passkey, the phone key; a recovery code where it counts)
REQUIRED_HE = "לפני שינוי הגדרות, משתמשים או הרשאות צריך לאשר שוב את הזהות: בקוד הנוכחי מאפליקציית האימות, במפתח גישה, במפתח הטלפון או בקוד שחזור."
PHYSICAL_HE = "לפני נטרול אזעקה, עקיפת חיישן או פתיחת דלת צריך לאשר שוב את הזהות: בקוד הנוכחי מאפליקציית האימות, במפתח גישה, במפתח הטלפון או בקוד שחזור."
NO_SESSION_HE = "לא נמצאה כניסה פעילה לאישור. היכנס מחדש ונסה שוב."
NO_METHOD_HE = "אין לחשבון הזה דרך אימות נוספת. הפעל אימות דו־שלבי ב״החשבון שלי״."
NOT_APPLICABLE_HE = "אין צורך באישור נוסף בחיבור הזה."
RECOVERY_REFUSED_HE = "קוד שחזור לא מתאים לפעולה הזו. אשר עם הקוד מאפליקציית האימות, מפתח גישה או מפתח הטלפון."


# ---------------------------------------------------------------- settings

def enabled(conn: sqlite3.Connection) -> bool:
    from ..db import get_setting

    return (get_setting(conn, STEP_UP_KEY, DEFAULT_ON) or DEFAULT_ON) != "off"


def minutes(conn: sqlite3.Connection) -> int:
    from ..db import get_setting

    raw = get_setting(conn, MINUTES_KEY, str(DEFAULT_MINUTES))
    try:
        value = int(str(raw).strip())
    except (TypeError, ValueError):
        return DEFAULT_MINUTES
    return min(max(value, 0), MAX_MINUTES)


def local_channel(conn: sqlite3.Connection) -> bool:
    from ..db import get_setting

    return (get_setting(conn, LOCAL_KEY, DEFAULT_LOCAL) or DEFAULT_LOCAL) == "on"


# ---------------------------------------------------------------- the connection -> request link (auth._track)

_LINK_LOCK = threading.Lock()
_LINKS: dict[int, tuple[Any, Any]] = {}  # id(conn) -> (conn, request); the identity check guards against a reused id


def attach(conn: Any, request: Any) -> None:
    with _LINK_LOCK:
        _LINKS[id(conn)] = (conn, request)


def detach(conn: Any) -> None:
    with _LINK_LOCK:
        held = _LINKS.get(id(conn))
        if held is not None and held[0] is conn:
            _LINKS.pop(id(conn), None)


def request_of(conn: Any) -> Any | None:
    """The HTTP request `conn` serves: the link made by auth._track, else (MFA-STEPUP-GATES-2490) the request this code runs in -
    a handler that opens its own connection (`db.connection()`, `write_aside`) is inside its request too. The request context
    ends when the response starts (a background task after the answer, or a streamed body, is never gated)."""
    with _LINK_LOCK:
        held = _LINKS.get(id(conn))
    if held is not None and held[0] is conn:
        return held[1]
    return current_request()


# MFA-STEPUP-GATES-2490: the request the current code runs in (set by main.CorrelationId for every HTTP request; FastAPI runs a sync
# handler in a worker thread with a copy of this context). A mutable holder, so the middleware can close it when the response starts.
_CURRENT: ContextVar[dict[str, Any] | None] = ContextVar("sw_step_up_request", default=None)


def enter_request(scope: dict[str, Any]) -> tuple[Any, dict[str, Any]]:
    holder: dict[str, Any] = {"scope": scope, "open": True}
    return _CURRENT.set(holder), holder


def close_request(holder: dict[str, Any]) -> None:
    holder["open"] = False


def leave_request(token: Any) -> None:
    _CURRENT.reset(token)


def current_request() -> Any | None:
    held = _CURRENT.get()
    if not held or not held.get("open"):
        return None
    from starlette.requests import Request

    return Request(held["scope"])  # state, headers and the matched route all live in the shared scope dict


# ---------------------------------------------------------------- marks (server-side, per session, memory only)

@dataclass
class Mark:
    user_id: str
    at: float
    method: str
    one_shot: bool = False  # made while security.step_up_minutes = 0: good for one gated request within ONE_SHOT_S


_MARK_LOCK = threading.Lock()
_MARKS: dict[str, Mark] = {}


def _now() -> float:
    """MFA-SECFIX-2500 SR-5: the clock of the in-memory marks is MONOTONIC - a wall-clock step (NTP correction, a restored VM, a Pi
    without RTC that synced late) never stretches or revives a proof. Tests move it (and `_wall` with it)."""
    return time.monotonic()


def _wall() -> float:
    """The wall clock, for stored instants (`auth_local_sessions.factor_at`, a session's sign-in time - both written with
    time.time()) and for answers (ISO times). Ages against it are checked with `_fresh` (a negative age never counts)."""
    return time.time()


def _to_wall(mono: float) -> float:
    """A monotonic instant of a mark as a wall-clock instant (for `valid_until` / ISO answers)."""
    return _wall() + (mono - _now())


def _fresh(age: float, limit: float) -> bool:
    """SR-5: an age counts only when it is between 0 and the limit - a negative age (a backward clock step) is refused."""
    return 0.0 <= age <= limit


def _hash(key: str) -> str:
    return hashlib.sha256(("step-up|" + key).encode("utf-8")).hexdigest()


def _put(key: str, mark: Mark) -> None:
    h = _hash(key)
    with _MARK_LOCK:
        if h not in _MARKS and len(_MARKS) >= MAX_MARKS:
            for k in list(_MARKS)[: MAX_MARKS // 10]:  # the oldest tenth (insertion order)
                _MARKS.pop(k, None)
        _MARKS.pop(h, None)
        _MARKS[h] = mark


def _get(key: str) -> Mark | None:
    with _MARK_LOCK:
        return _MARKS.get(_hash(key))


def _consume(key: str, mark: Mark) -> bool:
    h = _hash(key)
    with _MARK_LOCK:
        if _MARKS.get(h) is mark:
            _MARKS.pop(h, None)
            return True
    return False


def forget_user(user_id: str) -> int:
    """Drop every mark of the user (their factor was removed or reset). Returns how many."""
    with _MARK_LOCK:
        gone = [h for h, m in _MARKS.items() if m.user_id == user_id]
        for h in gone:
            _MARKS.pop(h, None)
    return len(gone)


def reset_for_tests() -> None:
    with _MARK_LOCK:
        _MARKS.clear()
    with _RECOVERY_CHAINS_LOCK:
        _RECOVERY_CHAINS.clear()
    with _LINK_LOCK:
        _LINKS.clear()


# ---------------------------------------------------------------- who and which session

def _is_remote(request: Any) -> bool:
    from ..remote_channel import is_remote

    return is_remote(request)


def session_key(request: Any, principal: Any) -> str | None:
    """The key of the caller's session for a mark: the sign-in of the remote session (HA cookie session, Arx-only session, phone-app
    session - one sign-in keeps it across cookie rotations), or `ingress:<user>` on the local channel. None: no session to hold a mark."""
    if not _is_remote(request):
        return f"ingress:{principal.user_id}"
    from . import ha_user_auth as hua

    s = hua.session_of(request)
    if s is not None:
        sign_in = getattr(s, "sign_in", None)
        value = sign_in() if callable(sign_in) else getattr(s, "sid", "")
        if value:
            return f"remote:{value}"
    sid = hua.session_id_of(request.app.state.settings, request)
    return f"cookie:{sid}" if sid else None


def methods_of(conn: sqlite3.Connection, user_id: str) -> list[str]:
    """The step-up methods this user can use now: the authenticator-app code, (MFA-PASSKEYS-2490, slice 4) a passkey that counts
    as a factor for this user (services/user_passkeys.counts: made for the current public address, the all-users switch for a user
    who is not an Arx-only identity), and (MFA-DEVICEKEY-2490, slice 8) an active phone key of the Android app (services/device_keys).
    A user with only a passkey or only a phone key therefore has a method and is gated - a phone-key-only user in a browser too,
    where the phone key cannot answer (the change is then made from the app, or the user adds the authenticator code)."""
    from . import device_keys
    from . import second_factor as sf
    from . import user_passkeys

    out = [METHOD_TOTP] if sf.is_enrolled(conn, user_id) else []
    if user_passkeys.counts(conn, user_id):
        out.append(METHOD_PASSKEY)
    if device_keys.has_active(conn, user_id):
        out.append(METHOD_DEVICE_KEY)
    return out


def alarm_pin_enabled(conn: sqlite3.Connection) -> bool:
    """MFA-T095-REST-2530: `security.step_up_alarm_pin` - may the personal alarm code prove an alarm action (default off)."""
    from ..db import get_setting

    try:
        return (get_setting(conn, ALARM_PIN_KEY, DEFAULT_ALARM_PIN) or DEFAULT_ALARM_PIN) == "on"
    except Exception:  # noqa: BLE001 - fail closed
        return False


ALARM_PIN_ACTIONS = frozenset({ACTION_DISARM, ACTION_BYPASS})


def alarm_pin_available(conn: sqlite3.Connection, user_id: str, action: str | None) -> bool:
    """CR-011 4E / Q6 (owner q24 a): the browser / PWA fallback for alarm actions - the switch is on, the action is a disarm or a bypass,
    and the user has a personal alarm code."""
    if action not in ALARM_PIN_ACTIONS or not alarm_pin_enabled(conn):
        return False
    from . import alarm_codes

    try:
        return bool(alarm_codes.policy(conn, user_id).get("pin_set"))
    except Exception:  # noqa: BLE001 - fail closed: no code, no method
        return False


def methods_for(conn: sqlite3.Connection, user_id: str, action: str | None) -> list[str]:
    """MFA-T095-REST-2530: the methods that can prove THIS action: the user's step-up methods (`methods_of`), plus `push` (an approval on
    the phone, services/push_approval) and `alarm_pin` (an alarm action only) when their switches are on. Only the gate of the action
    reads it - `methods_of` (the account's factors) is unchanged everywhere else (the factor-change rules, the last-administrator rule)."""
    out = methods_of(conn, user_id)
    if action:
        from . import push_approval

        if push_approval.available(conn, user_id, action):
            out.append(METHOD_PUSH)
        if alarm_pin_available(conn, user_id, action):
            out.append(METHOD_ALARM_PIN)
    return out


def not_applicable(conn: sqlite3.Connection, request: Any, principal: Any, action: str | None = None) -> str | None:
    """Why step-up does not apply to this caller, or None when it does. `action` (MFA-T095-REST-2530): the gated action - a user whose
    only method for it is the personal alarm code (`security.step_up_alarm_pin` on) is gated for an alarm action (CR-011 Q6 a)."""
    if not enabled(conn):
        return "off"
    if not _is_remote(request):
        if not local_channel(conn):
            return "local_channel"
    elif getattr(principal, "via", "") == "bearer":
        from . import access_tokens

        # owner decision Q48: a long-lived token from outside stays allowed, as today. MFA-TOKENS-2490 narrowed slice 1's exemption of
        # every bearer caller to the long-lived ones: a short-lived (or unreadable) bearer token is gated like a session
        if access_tokens.exempt(access_tokens.session_kind(request)):
            return "bearer_token"
    if not (methods_for(conn, principal.user_id, action) if action else methods_of(conn, principal.user_id)):
        return "no_method"
    return None


def _parse_iso(value: Any) -> float | None:
    if not value:
        return None
    try:
        d = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    except ValueError:
        return None
    if d.tzinfo is None:
        d = d.replace(tzinfo=timezone.utc)
    return d.timestamp()


def _local_sign_in_factor_at(conn: sqlite3.Connection, request: Any, principal: Any) -> float | None:
    """An Arx-only session: when its sign-in showed the second factor (`auth_local_sessions.factor_at`, kept across rotations)."""
    if getattr(principal, "source", "") != "local" or not _is_remote(request):
        return None
    from . import ha_user_auth as hua

    s = hua.session_of(request)
    sid_hash = getattr(s, "sid_hash", None)
    if not sid_hash or not hasattr(s, "chain_id"):
        return None
    row = conn.execute("SELECT factor_at FROM auth_local_sessions WHERE sid_hash = ?", (sid_hash,)).fetchone()
    return _parse_iso(row[0]) if row is not None else None


def valid_until(conn: sqlite3.Connection, request: Any, principal: Any) -> float | None:
    """When the caller's current proof stops counting, or None when there is none (a one-shot proof: its own expiry)."""
    key = session_key(request, principal)
    if key is None:
        return None
    now = _now()
    window = minutes(conn) * 60
    best: float | None = None
    m = _get(key)
    if m is not None and m.user_id == principal.user_id:
        end = m.at + (ONE_SHOT_S if m.one_shot else window)
        if (m.one_shot or window > 0) and m.at <= now < end:
            best = _to_wall(end)
    if window > 0:
        at = _local_sign_in_factor_at(conn, request, principal)
        wall = _wall()
        if at is not None and at <= wall < at + window:
            best = max(best or 0.0, at + window)
    return best


def _satisfied(conn: sqlite3.Connection, request: Any, principal: Any, key: str, *, strict: bool = False, peek: bool = False) -> bool:
    """Does the session hold a proof that counts now? `strict` (MFA-SECFIX-2500 SR-4, a change of the caller's own factors): a proof
    made with a recovery code - at step-up or at sign-in - does not count. `peek` (FIX-SA3-2571 SA3-03): look only - a one-shot proof
    is not spent (a check made before the request that will use it)."""
    window = minutes(conn) * 60
    now = _now()
    m = _get(key)
    if m is not None and m.user_id == principal.user_id and not (strict and m.method in RECOVERY_PROOFS):
        if m.one_shot:
            if _fresh(now - m.at, ONE_SHOT_S) and (peek or _consume(key, m)):
                return True
        elif window > 0 and _fresh(now - m.at, window):
            return True
    if window > 0 and not (strict and _recovery_sign_in(key)):
        at = _local_sign_in_factor_at(conn, request, principal)
        if at is not None and _fresh(_wall() - at, window):
            return True
    return False


METHOD_SIGN_IN = "sign_in"
METHOD_SIGN_IN_RECOVERY = "sign_in:recovery_code"  # MFA-SECFIX-2500 SR-4: a remote sign-in whose factor was a recovery code
RECOVERY_PROOFS = frozenset({METHOD_RECOVERY, METHOD_SIGN_IN_RECOVERY})

_RECOVERY_CHAINS_LOCK = threading.Lock()
_RECOVERY_CHAINS: dict[str, float] = {}  # hashed session key of an Arx-only sign-in made with a recovery code -> when (monotonic)


def note_recovery_sign_in(session: Any) -> None:
    """MFA-SECFIX-2500 SR-4: an Arx-only sign-in whose second step was a recovery code. Its `factor_at` still makes the session
    factor-verified and a window proof, but never a proof for a factor change (a new batch of codes, a new passkey / phone key).
    Memory only, like the marks (a restart forgets it; the window is minutes)."""
    sign_in = getattr(session, "sign_in", None)
    value = sign_in() if callable(sign_in) else ""
    if not value:
        return
    with _RECOVERY_CHAINS_LOCK:
        if len(_RECOVERY_CHAINS) >= MAX_MARKS:
            for k in list(_RECOVERY_CHAINS)[: MAX_MARKS // 10]:
                _RECOVERY_CHAINS.pop(k, None)
        _RECOVERY_CHAINS[_hash(f"remote:{value}")] = _now()


def _recovery_sign_in(key: str) -> bool:
    with _RECOVERY_CHAINS_LOCK:
        return _hash(key) in _RECOVERY_CHAINS


RECENT_SIGN_IN_S = 300.0  # MFA-SECFIX-2500 SR-3: = services/local_passkeys.RECENT_AUTH_S (the Arx-only passkey registration's rule)
REAUTH_HE = "לפעולה הזו צריך כניסה טרייה: צא והיכנס שוב, ואז נסה שוב תוך 5 דקות."


def sign_in_started(request: Any) -> float | None:
    """When the caller's session signed in (wall clock): the chain start of an Arx-only session, the sign-in (cookie chain or bearer
    sign-in) of a Home Assistant session, the creation of a phone-app session. None: no session."""
    from . import ha_user_auth as hua

    s = hua.session_of(request)
    if s is None:
        return None
    for attr in ("chain_started_at", "chain_started", "created_at"):
        value = getattr(s, attr, None)
        if isinstance(value, (int, float)) and value > 0:
            return float(value)
    return None


def recent_sign_in(request: Any) -> bool:
    """MFA-SECFIX-2500 SR-3: did this session sign in within RECENT_SIGN_IN_S (and not in the future)? The local channel (Ingress) is
    the break-glass path and always passes; a remote request without a session never does."""
    if not _is_remote(request):
        return True
    at = sign_in_started(request)
    return at is not None and _fresh(_wall() - at, RECENT_SIGN_IN_S)


def factor_change_proof_on(conn: sqlite3.Connection) -> bool:
    """MFA-SECFIX-2500 (owner Q2 = b): do the proofs for the caller's own factor changes apply? Only while `security.step_up` is on."""
    return enabled(conn)


def reauth_error(action: str) -> ApiError:
    """403 `reauth_required`: sign in again, then retry within RECENT_SIGN_IN_S (a re-sign-in, not a code prompt)."""
    return ApiError(403, "reauth_required", REAUTH_HE, details={"action": action, "within_s": int(RECENT_SIGN_IN_S)})


def require_recent_sign_in(request: Any, action: str) -> None:
    """SR-3's rule on its own (MFA-FACTOR-HARDEN-2520): a remote request needs a sign-in of this session within RECENT_SIGN_IN_S, else
    403 `reauth_required`; the local channel always passes (`recent_sign_in`)."""
    if not recent_sign_in(request):
        raise reauth_error(action)


def require_first_factor_freshness(conn: sqlite3.Connection, request: Any, principal: Any, action: str, *, peek: bool = False) -> None:
    """MFA-SECFIX-2500 SR-3: enrolling a factor - the authenticator code, a passkey, a phone key. A user who has a step-up method
    already needs, while step-up is on, a proof that counts for a factor change (`fresh_proof`, never a recovery code); a user with NO
    method (a first factor) needs a recent sign-in of this session - else 403 `reauth_required` (sign in again). A stolen session long
    after its sign-in therefore cannot take the account's first factor.
    MFA-FACTOR-HARDEN-2520 (review MFA-REVIEW-2520 N-1, owner-approved): with step-up off, a factor ADDED next to an existing one gets
    the SAME rule as a first factor - a sign-in of this session within 5 minutes on the remote channel - so a stolen old session cannot
    plant a factor of its own either. The local channel stays the break-glass path; with step-up on the proof applies as before.
    FIX-SA3-2571 (SA3-02 / SA3-03): an action-bound proof for exactly `action` counts too; `peek` = the same check without spending a
    one-shot proof - asked BEFORE a ceremony (the phone-key `register` challenge), so a refusal comes before the phone acts."""
    if methods_of(conn, principal.user_id):
        if not _is_remote(request):
            return  # the local channel stays the break-glass path
        if factor_change_proof_on(conn):
            if not fresh_proof(conn, request, principal, action=action, peek=peek):
                raise required_error(conn, principal, action)
            return
    require_recent_sign_in(request, action)


def recovery_allowed(action: str | None) -> bool:
    """MFA-SECFIX-2500: may a recovery code be the proof for this action? Only for the normal window (see NO_RECOVERY_ACTIONS)."""
    return (action or "") not in NO_RECOVERY_ACTIONS


def fresh_proof(conn: sqlite3.Connection, request: Any, principal: Any, *, local_sign_in: bool = True, strict: bool = True,
                action: str | None = None, peek: bool = False) -> bool:
    """MFA-PASSKEYS-2490: does the caller's session hold a proof right now (the window, a one-shot proof - then spent - or, unless
    `local_sign_in` is False, a local sign-in that showed the factor within the window)? For the factor changes that need a proof
    whatever the switch says (adding a passkey to an account that already has a factor, removing one): not the gate, so neither the
    switch nor the channel matter. `local_sign_in=False`: only a proof given in this session (an Arx-only identity's passkey removal
    keeps its own fresh-sign-in rule for the sign-in part).
    MFA-SECFIX-2500 SR-4: `strict` (default; minting recovery codes, adding a passkey or a phone key - FACTOR_ADD_ACTIONS): a proof
    made with a recovery code (at step-up or at sign-in) never counts (owner questions page Q13: a recovery code is a window proof
    only). `strict=False`: removing one's own passkey / phone key (the lost-device path).
    FIX-SA3-2571 (SA3-02): `action` - the factor change asked for; a phone-key proof bound to exactly that action counts (spent unless
    `peek`). `peek`: a check that spends nothing."""
    key = session_key(request, principal)
    if key is None:
        return False
    if local_sign_in:
        if _satisfied(conn, request, principal, key, strict=strict, peek=peek):
            return True
        return bool(action) and _take_action(request, principal, action or "", peek=peek)
    m = _get(key)
    if m is not None and m.user_id == principal.user_id and not (strict and m.method in RECOVERY_PROOFS):
        if m.one_shot:
            if _fresh(_now() - m.at, ONE_SHOT_S) and (peek or _consume(key, m)):
                return True
        else:
            window = minutes(conn) * 60
            if window > 0 and _fresh(_now() - m.at, window):
                return True
    return bool(action) and _take_action(request, principal, action or "", peek=peek)


# ---------------------------------------------------------------- proofs

def mark(conn: sqlite3.Connection, request: Any, principal: Any, method: str) -> float | None:
    """Record a proof the caller just gave in this session. Returns when it stops counting (None: no session to hold it)."""
    key = session_key(request, principal)
    if key is None:
        return None
    one_shot = minutes(conn) == 0
    m = Mark(user_id=principal.user_id, at=_now(), method=method, one_shot=one_shot)
    _put(key, m)
    return _to_wall(m.at + (ONE_SHOT_S if one_shot else minutes(conn) * 60))


def note_proof(request: Any, principal: Any, method: str) -> None:
    """A code shown in this session for another purpose (the enrolment's first code): it is a fresh proof too. Never one-shot."""
    key = session_key(request, principal)
    if key is not None:
        _put(key, Mark(user_id=principal.user_id, at=_now(), method=method))


def note_sign_in_factor(session: Any, factor: str | None = None) -> None:
    """A remote sign-in that just showed the second factor (ha_user_auth.exchange): the session starts with a fresh proof.
    MFA-SECFIX-2500 SR-4: `factor` = the method that answered; a recovery code makes a window proof only (`sign_in:recovery_code`)."""
    sign_in = getattr(session, "sign_in", None)
    value = sign_in() if callable(sign_in) else ""
    if value:
        method = METHOD_SIGN_IN_RECOVERY if factor == METHOD_RECOVERY else METHOD_SIGN_IN
        _put(f"remote:{value}", Mark(user_id=session.principal.user_id, at=_now(), method=method))


# ---------------------------------------------------------------- the gate

def _route(request: Any) -> str:
    """The matched route's template without the API prefix (`/settings`, `/auth/second-factor/users/{user_id}`) - never a concrete id."""
    template = getattr(request.scope.get("route"), "path", None)
    if not isinstance(template, str):
        return ""
    return template[len(API_PREFIX):] if template.startswith(API_PREFIX + "/") else template


def route_key(request: Any) -> tuple[str, str]:
    return ((request.scope.get("method") or "").upper(), _route(request))


def _exempt(request: Any) -> bool:
    key = route_key(request)
    return key in EXEMPT_ROUTES or key in READ_ONLY_ROUTES


def _write_request(request: Any) -> bool:
    scope = getattr(request, "scope", None) or {}
    return scope.get("type") == "http" and (scope.get("method") or "GET").upper() not in SAFE_METHODS


def required_error(conn: sqlite3.Connection, principal: Any, permission: str) -> ApiError:
    # MFA-T095-REST-2530: `methods` lists what can prove THIS action (`push` / `alarm_pin` when switched on)
    return ApiError(403, "step_up_required", PHYSICAL_HE if permission in PHYSICAL_ACTIONS else REQUIRED_HE,
                    details={"action": permission, "methods": methods_for(conn, principal.user_id, permission), "minutes": minutes(conn),
                             "verify_path": "auth/step-up/verify"})


def guard(conn: sqlite3.Connection, request: Any, principal: Any, permission: str) -> None:
    """Pass, or refuse this write with 403 step_up_required (its own writes rolled back, the refusal audited). Public: a route that
    authorises a gated change without require() calls it directly."""
    state = getattr(request, "state", None)
    if state is not None and getattr(state, STATE_ATTR, None) == "ok":
        return
    passed: set[str] = (getattr(state, PASSED_ATTR, None) or set()) if state is not None else set()
    if permission in passed:
        return
    declared = getattr(state, ONCE_DECLARED_ATTR, None) if state is not None else None
    if declared in STEP_UP_ONCE_ACTIONS:  # MFA-RESET-HARDENING-2510: a once-proof instead of the window (one prompt)
        require_once_when_on(conn, request, principal, declared)
        return
    # SMALLFIX-SAFETY-2580 (R6RA-07): only a proof that covers every action (the window / a general one-shot proof, or step-up not applying
    # to this caller at all) opens the whole request; an action-bound proof - and "no method for THIS action" - passes this action only,
    # so a request asking several physical actions (a run-now that disarms and opens a door) asks each one
    request_wide = True
    why = not_applicable(conn, request, principal, permission)
    if why is None:
        key = session_key(request, principal)
        if key is not None and _satisfied(conn, request, principal, key):
            pass
        # MFA-T095-REST-2530: an action-bound proof (a phone approval, the alarm code) counts for one request of exactly this action
        elif key is not None and _take_action(request, principal, permission):
            request_wide = False
        else:
            _refuse(conn, request, principal, permission)
    elif why == "no_method":
        request_wide = False  # judged for this action's methods (the alarm code alone proves only an alarm action)
    if state is not None:
        if request_wide:
            setattr(state, STATE_ATTR, "ok")
        else:
            setattr(state, PASSED_ATTR, passed | {permission})


def _refuse(conn: sqlite3.Connection, request: Any, principal: Any, permission: str, *, once: bool = False, reason: str = "step_up_required",
            error: ApiError | None = None, wrong_code: Any = None) -> None:
    from .. import correlation_id
    from ..audit import audit
    from ..db import read_mode, rollback_and_restart

    if not read_mode(conn) and conn.in_transaction:
        rollback_and_restart(conn)  # nothing the request wrote before the gate stays (an ApiError commits)
        if wrong_code is not None:  # SEC-FIX-2520 SEC-1: the rollback took the wrong-code count with it - count it again
            reason, error = _recount_wrong_code(conn, principal, wrong_code)
    details = {"permission": permission, "method": request.scope.get("method") or "", "route": _route(request), **({"once": True} if once else {})}
    audit(conn, actor=principal, action="auth.step_up.required" if error is None else "auth.step_up.failed", decision="denied",
          resource_type="step_up", resource_id=permission, reason=reason, request_id=correlation_id.of(request), details=details)
    if error is not None:
        raise error
    if once:
        raise ApiError(403, "step_up_required", ONCE_REQUIRED_HE, details=once_details(conn, principal, permission))
    raise required_error(conn, principal, permission)


def _wrong_code_error(exc: Any) -> ApiError:
    status = 429 if exc.code == "locked" else 400 if exc.code == "invalid" else 409
    return ApiError(status, f"second_factor_{exc.code}", exc.message, retryable=exc.code == "locked")


def _recount_wrong_code(conn: sqlite3.Connection, principal: Any, exc: Any) -> tuple[str, ApiError]:
    """SEC-FIX-2520 SEC-1 (DEEP-REVIEW-2520-SECURITY): second_factor.verify counted a wrong inline code on the request's
    transaction, and _refuse rolled that transaction back - the lockout of the conditional once-actions (a new system
    administrator, a restore) never engaged. Count it again on the fresh transaction (which commits with the refusal, like its
    audit row): the same FAILURES rule, limits and lockout as every other wrong-code path. A lockout that already ran before
    this request is left as it is (never re-counted into an unlock); `unreadable` is not a guess and is not counted."""
    from . import second_factor as sf

    if exc.code not in ("invalid", "locked"):
        return f"step_up_{exc.code}", _wrong_code_error(exc)
    if sf.FAILURES.locked(conn, principal.user_id):
        out = sf.SecondFactorError("locked", sf.LOCKED_HE)
    elif sf.FAILURES.fail(conn, principal.user_id):
        out = sf.SecondFactorError("locked", sf.LOCKED_HE)
    else:
        out = sf.SecondFactorError("invalid", sf.INVALID_HE)
    return f"step_up_{out.code}", _wrong_code_error(out)


ONCE_REQUIRED_HE = "לפעולה הזו צריך לאשר שוב את הזהות בכל פעם: בקוד הנוכחי מאפליקציית האימות, במפתח גישה או במפתח הטלפון."


def declare_once(request: Any, action: str) -> None:
    """MFA-RESET-HARDENING-2510: this request performs the conditional once-action `action` (STEP_UP_ONCE_ACTIONS). Called by the route
    BEFORE its authorisation, so the gate that runs inside require() asks for a once-proof instead of a window proof."""
    assert action in STEP_UP_ONCE_ACTIONS, action
    state = getattr(request, "state", None)
    if state is not None:
        setattr(state, ONCE_DECLARED_ATTR, action)


def require_once_when_on(conn: sqlite3.Connection, request: Any, principal: Any, action: str) -> None:
    """MFA-RESET-HARDENING-2510: the conditional once-action `action` - only when step-up applies to this caller (`not_applicable` is
    None; with `security.step_up` off, the default, nothing is asked: owner Q5). Then the caller's own current code in
    `X-Arx-Second-Factor` or a once-proof of `auth/step-up/verify {action}` within ONE_SHOT_S - never the window. Missing: the request's
    writes are rolled back, `auth.step_up.required` (once) is audited and 403 `step_up_required` answers with `once: true`. A wrong
    code: audited `auth.step_up.failed`, 400 `second_factor_invalid` / 429 `second_factor_locked`. Once per request and action."""
    assert action in STEP_UP_ONCE_ACTIONS, action
    if request is None:
        return
    state = getattr(request, "state", None)
    if state is not None and getattr(state, ONCE_DONE_ATTR, None) == action:
        return
    if not_applicable(conn, request, principal) is None:
        from . import second_factor as sf

        try:
            once_proof(conn, request, principal, action, None)
        except OnceProofMissing:
            _refuse(conn, request, principal, action, once=True)
        except sf.SecondFactorError as exc:
            _refuse(conn, request, principal, action, once=True, reason=f"step_up_{exc.code}", error=_wrong_code_error(exc),
                    wrong_code=exc)
    if state is not None:
        setattr(state, ONCE_DONE_ATTR, action)
        setattr(state, STATE_ATTR, "ok")


def on_grant(conn: sqlite3.Connection, principal: Any, permission: str) -> None:
    """`permission` was granted on `conn` - by rbac.require(), or (MFA-STEPUP-GATES-2490) by an authority that decides a gated change
    without require() and calls this itself (rbac_admin.assigns_anywhere, the door-automation administrator settings...): gate it
    when it is a write of a gated permission inside an HTTP request, unless the route is a once-action or a read-only route."""
    if permission not in GATED_PERMISSIONS:
        return
    request = request_of(conn)
    if request is None or not _write_request(request) or _exempt(request):
        return
    guard(conn, request, principal, permission)


def guard_action(conn: sqlite3.Connection, request: Any, principal: Any, action: str) -> None:
    """MFA-STEPUP-GATES-2490: a physical-safety action (PHYSICAL_ACTIONS: alarm disarm, zone bypass, opening a door) inside an HTTP
    write request - called by its choke point after the action's own authorisation and BEFORE anything is reserved, recorded or
    sent. `request` None: the request this code runs in, if any; outside one (a timer, an automation firing, a background run)
    never gated. Same switch, window and proofs as the settings gate; nothing is queued or retried (the caller answers
    403 step_up_required and the person taps again)."""
    assert action in PHYSICAL_ACTIONS, action
    if request is None:
        request = request_of(conn)
    if request is None or not _write_request(request):
        return
    guard(conn, request, principal, action)


# ---------------------------------------------------------------- once-actions (grace 0)

class OnceProofMissing(Exception):
    """A once-action was called with no code and no once-proof for it."""


def _once_key(action: str, key: str) -> str:
    return f"once:{action}|{key}"


def mark_once(request: Any, principal: Any, action: str, method: str) -> float | None:
    """`POST auth/step-up/verify {action: <once-action>}`: a proof for ONE call of that action within ONE_SHOT_S (never a window)."""
    key = session_key(request, principal)
    if key is None:
        return None
    if method in RECOVERY_PROOFS:  # MFA-SECFIX-2500 W-1: never a once-proof from a recovery code (callers refuse it first)
        raise ValueError(method)
    m = Mark(user_id=principal.user_id, at=_now(), method=method, one_shot=True)
    _put(_once_key(action, key), m)
    return _to_wall(m.at + ONE_SHOT_S)


def _take_once(request: Any, principal: Any, action: str) -> bool:
    key = session_key(request, principal)
    if key is None:
        return False
    k = _once_key(action, key)
    m = _get(k)
    return m is not None and m.user_id == principal.user_id and _fresh(_now() - m.at, ONE_SHOT_S) and _consume(k, m)


def once_proof(conn: sqlite3.Connection, request: Any, principal: Any, action: str, inline_code: str | None) -> str | None:
    """The proof a once-action (ONCE_ACTIONS) needs on EVERY call, whatever the switch, the window or the channel - the behaviour
    these routes always had. Returns the method that proved it (`totp`: the caller's own current code in this request, header
    `X-Arx-Second-Factor` or the body; `once`: a once-proof from `auth/step-up/verify` for this action, now consumed), or None when
    the caller has no step-up method (the route decides: the factor reset goes on as before, the bridge-key reveal refuses).
    Raises OnceProofMissing without either, and second_factor.SecondFactorError for a wrong code (the route maps and audits both,
    as before). A window proof or a sign-in proof never counts here."""
    if action not in ANY_ONCE_ACTIONS:
        raise ValueError(action)
    if not methods_of(conn, principal.user_id):
        return None
    from . import ha_user_auth as hua
    from . import second_factor as sf

    code = (request.headers.get(hua.SECOND_FACTOR_HEADER) or inline_code or "").strip()
    if not code:
        if _take_once(request, principal, action):
            return "once"
        raise OnceProofMissing(action)
    sf.verify(conn, request.app.state.settings, principal.user_id, code)
    return METHOD_TOTP


def _action_key(action: str, key: str) -> str:
    return f"act:{action}|{key}"


def mark_action(request: Any, principal: Any, action: str, method: str) -> float | None:
    """MFA-T095-REST-2530: an action-bound proof (`push`, `alarm_pin`): good for ONE gated request of exactly `action` on this session
    within ONE_SHOT_S - never the window, never another action. Kept apart from the window mark (a window proof is not replaced).
    FIX-SA3-2571 (SA3-02): `device_key` too - and for the caller's own factor change as well (never a once-action)."""
    if method in ACTION_BOUND_FACTOR_METHODS:
        if action in ANY_ONCE_ACTIONS:
            raise ValueError(method)
    elif method not in ACTION_BOUND_METHODS or action in ANY_ONCE_ACTIONS or action in FACTOR_CHANGE_ACTIONS:
        raise ValueError(method)
    key = session_key(request, principal)
    if key is None:
        return None
    m = Mark(user_id=principal.user_id, at=_now(), method=method, one_shot=True)
    _put(_action_key(action, key), m)
    return _to_wall(m.at + ONE_SHOT_S)


def _take_action(request: Any, principal: Any, action: str, *, peek: bool = False) -> bool:
    key = session_key(request, principal)
    if key is None:
        return False
    k = _action_key(action, key)
    m = _get(k)
    return m is not None and m.user_id == principal.user_id and _fresh(_now() - m.at, ONE_SHOT_S) and (peek or _consume(k, m))


def once_details(conn: sqlite3.Connection, principal: Any, action: str) -> dict[str, Any]:
    """The `details` of a once-action's refusal, for the step-up sheet (slice 2): verify with this action, then retry once."""
    return {"action": action, "methods": methods_of(conn, principal.user_id), "minutes": 0, "once": True, "verify_path": "auth/step-up/verify"}


def iso(at: float | None) -> str | None:
    return datetime.fromtimestamp(at, timezone.utc).isoformat(timespec="seconds") if at else None


def status(conn: sqlite3.Connection, request: Any, principal: Any) -> dict[str, Any]:
    """`GET auth/step-up`: the switch, the window, whether it applies to this caller (and why not), the methods, the current proof."""
    reason = not_applicable(conn, request, principal)
    until = valid_until(conn, request, principal) if reason is None else None
    return {"enabled": enabled(conn), "minutes": minutes(conn), "local_channel": local_channel(conn), "applies": reason is None,
            "reason": reason, "methods": methods_of(conn, principal.user_id),
            "valid_until": iso(until)}


from ..test_reset import register_reset  # noqa: E402 - imports nothing from the package

register_reset(__name__, ("_MARKS", "_LINKS", "_RECOVERY_CHAINS"), reset_for_tests)
