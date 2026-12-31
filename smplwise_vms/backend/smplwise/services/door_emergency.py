"""CR-039 8 / DOORWIN-295: emergency door controls - LOCK all doors ("Secure") and OPEN all doors (evacuation).

Shipped OFF, and fail-closed several times over:
- `doors.emergency.enabled` (off) cannot be switched on while the live engine is not permitted (door_windows_engine.GO_LIVE_PERMITTED) or
  not built (door_windows_engine.LIVE_ENGINE_BUILT is False in this build: the WisKey W13-e coordinator answers not_implemented) - a button
  that cannot act would be a false sense of safety (build notes T21; review 3 DW-01). A release never needs either (E-01);
- OPEN additionally needs `doors.emergency.open_enabled`, which cannot be on without the engine's OPEN capability (WisKey has no hold-until /
  emergency_open command: U3 / W13) AND the life-safety attestation (CR-039 8.9);
- `doors.emergency.automations` (off) - an actor that is not an interactive person is refused; the switch cannot be on while no automation
  actor exists (W1); no automation path calls this module at all.
Drills (CR-039 8.8) run whatever the switches say, against `DrillEngine` only, with the same permission as the real control.

Two-step confirmation (build notes T17): `prepare` returns a single-use token bound to the person, the action, the kind, the scope (and the
incident for a release), valid 20 s, stored as its SHA-256 only; `start` / `release` consume it in the same transaction that writes the
incident, and need `confirmed: true` too. The screen adds a 1.5-s hold before it even asks (CR-039 8.1).

Rate limits (T18): per person one start per 10 s and five per hour; twelve per hour installation-wide; drills ten per hour per person;
`prepare` ten per minute per person. Counted from the incidents table (survive a restart); `prepare` both in memory (every attempt) and
from the confirmations table (every minted token, survives a restart - review 2 E-08). EMERGENCY-UNLOCK-FIRST-2870 (owner, 2026-12-30): the
OPEN that cancels an active LOCK is not held back by the start limits (`_cancels_active_lock`); it still counts for the starts after it.

Scope (CR-039 7.4): an incident covers the doors of the stations in the chosen scope (installation / a site / a building) on which the
presser holds the kind's permission (deny wins, per station); the presser must hold it at the scope itself too.

Per-door results (8.6): pending -> sent -> acknowledged | refused | unknown. An unknown result is retried at most three attempts, 10 s apart,
ONLY in the safe direction or under the bounded E-1 exception (an emergency OPEN's apply phase: a closed exit during an evacuation is the
greater harm). A LOCK's release re-activates schedules (it can re-open doors): its unknowns are never retried.

Precedence (8.3): one incident in effect at a time; OPEN over LOCK is allowed in one step (the LOCK is released as part of it)."""
from __future__ import annotations

import collections
import datetime as dt
import hashlib
import logging
import secrets
import sqlite3
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from concurrent.futures import wait as futures_wait
from typing import Any

from ..audit import audit
from ..db import Database, get_setting, new_id, set_setting
from ..errors import ApiError, field_error
from ..rbac import INSTALLATION, STATION, Principal, authorize, is_system_admin, permissions_anywhere, scope_name, station_chain
from . import door_windows as dw
from . import door_windows_engine as dwe
from ..test_reset import register_reset

log = logging.getLogger("smplwise.doors")

LOCK = "access.emergency.lock"
OPEN = "access.emergency.open"
PERMISSION = {"lock_secure": LOCK, "open": OPEN}
KINDS = tuple(PERMISSION)
SCOPE_TYPES = ("installation", "site", "building")
ACTIVE = ("applying", "in_effect", "in_effect_partial", "releasing")

ENABLED = "doors.emergency.enabled"
OPEN_ENABLED = "doors.emergency.open_enabled"
ENGINE_SWITCH = "doors.emergency.engine_switch"  # SPLITSWITCH2-297 (owner q48): the emergency-buttons master switch as a setting; default on; a gate on top of the build flag, never an activation
AUTOMATIONS = "doors.emergency.automations"
HOLD_MS = "doors.emergency.hold_ms"
ENGINE_DEADLINE_S = 8     # E-03 / DW-03: no engine call is waited for longer than this (call_with_deadline); a call that did not answer is UNKNOWN
PENDING_MAX_S = 30        # E-03: a door row still `pending` this long after its phase began is aged into UNKNOWN
ANNOUNCE_PHRASE = "doors.emergency.announce_phrase"
HOME_WIDGET = "doors.emergency.home_widget"
PHRASE_MAX = 120
# EMROLE-295 (owner decisions 2026-10-24): the built-in `emergency_open` role may be given to people who are not system administrators.
GRANT_DEFAULT_H = "doors.emergency.grant.default_hours"        # the expiry offered when a grant names none (0 = none offered; a security manager is then held to the maximum)
GRANT_MAX_H = "doors.emergency.grant.max_hours"                # the longest expiry a security manager may give
GRANT_BY_MANAGER = "doors.emergency.grant.by_security_manager"  # whether holders of the security_manager role may grant (system administrators always may)
RETRY_BY_HOLDERS = "doors.emergency.retry_open.by_holders"      # whether holders of the emergency-open permission may start the explicit retry (administrators always may)


def _hours_ok(low: int):
    return lambda v: v.isdigit() and low <= int(v) <= 8760


def _phrase_ok(value: str) -> bool:
    return len(value) <= PHRASE_MAX and not any(ord(c) < 32 for c in value)


SETTINGS: dict[str, tuple[str, Any]] = {
    # DOORWIN2-295 (CR-039 11 / 13): the spoken phrase of an emergency start ("" = none; owner decision 2026-10-13: OFF until heard in a drill) and the
    # home-screen entry (off by default). Neither can make a button act: they only add a way to reach / announce the sheet.
    ANNOUNCE_PHRASE: ("", _phrase_ok),
    HOME_WIDGET: ("off", lambda v: v in ("off", "on")),
    ENABLED: ("off", lambda v: v in ("off", "on")),
    OPEN_ENABLED: ("off", lambda v: v in ("off", "on")),
    ENGINE_SWITCH: ("on", lambda v: v in ("off", "on")),
    AUTOMATIONS: ("off", lambda v: v in ("off", "on")),
    HOLD_MS: ("1500", lambda v: v.isdigit() and 1000 <= int(v) <= 3000),
    GRANT_DEFAULT_H: ("24", _hours_ok(0)),
    GRANT_MAX_H: ("168", _hours_ok(1)),
    GRANT_BY_MANAGER: ("on", lambda v: v in ("off", "on")),
    RETRY_BY_HOLDERS: ("on", lambda v: v in ("off", "on")),
}

CONFIRM_TTL_S = 20
RETRY_GAP_S = 10
MAX_ATTEMPTS = 3
# WKADAPT-295 / WisKey DW-09 (owner decision 2026-10-23): the bounded retry of an OPEN apply whose outcome is UNKNOWN stays OFF until all four DW-09
# conditions are proven jointly with WisKey: (a) de-duplication by request_id for >= 15 min with no extra effect (restart and lost ACK included);
# (b) hold until the matching release (a finite hold/pulse is not a hold); (c) a durable release beats a late/stale apply; (d) `duplicate:true`
# only in a separate numbered emergency contract. Only a build change flips this - there is no setting, and LIVE_ENGINE_BUILT alone never enables it.
DW09_OPEN_RETRY_AFTER_UNKNOWN = False
REASON_MAX = 200
LIMITS = {"user_gap_s": 10, "user_hour": 5, "installation_hour": 12, "drill_user_hour": 10, "prepare_per_min": 10}

ATTESTATION_VERSION = 1
ATTESTATION_TEXT_HE = (
    "פתיחת חירום ונעילת חירום פועלות על חומרת דלתות שהתנהגותה בשריפה, בהפסקת חשמל ולפי דרישות מקומיות (יציאות חירום, ידיות בהלה, "
    "שחרור על ידי לוח הגילוי, דרישות התקן לדרכי מילוט) אינה ידועה למערכת. בדיקת החומרה ודרכי המילוט על ידי הבעלים ואיש מקצוע מוסמך "
    "באחריות הבעלים. המערכת אינה מחליפה שחרור על ידי לוח גילוי אש. התכונה כבויה כברירת מחדל, וכל הפעלה אמיתית מתואמת עם הבעלים, פעולה אחר פעולה.")
ATTESTATION_SHA = hashlib.sha256(ATTESTATION_TEXT_HE.encode("utf-8")).hexdigest()

KIND_HE = {"lock_secure": "נעילת כל הדלתות", "open": "פתיחת כל הדלתות"}


def now_utc() -> dt.datetime:
    """The clock of the dispatcher's retry plan (tests replace it, as they replace the routes' clock)."""
    return dt.datetime.now(dt.timezone.utc)


# ---------------------------------------------------------------- settings

def setting(conn: sqlite3.Connection, key: str) -> str:
    default, valid = SETTINGS[key]
    value = get_setting(conn, key) or default
    return value if valid(value) else default


def attested(conn: sqlite3.Connection) -> bool:
    row = conn.execute("SELECT version, text_sha256 FROM door_emergency_attestation WHERE id = 1").fetchone()
    return row is not None and row["version"] == ATTESTATION_VERSION and row["text_sha256"] == ATTESTATION_SHA


def engine_switch_on(conn: sqlite3.Connection) -> bool:
    """SPLITSWITCH2-297: the owner's settings switch for the emergency buttons (default on; admin-only; audited). It only ever turns things OFF on top of the build."""
    return setting(conn, ENGINE_SWITCH) == "on"


def live_ok(conn: sqlite3.Connection | None = None) -> bool:
    """The real control can act: the permit is in the build AND the live engine exists (DW-01) AND, when a connection is given, the settings switch is on
    (SPLITSWITCH2-297). Never read on the release path: a release works with the switch off."""
    return dwe.emergency_ready() and (conn is None or engine_switch_on(conn))  # SPLITSWITCH-297: the emergency flag only; door-window programs have their own


def open_available(settings: Any, conn: sqlite3.Connection | None = None) -> bool:
    """Whether the LIVE engine can hold doors open (U3 / W13). False in this build (never true while the live engine is not permitted)."""
    if not live_ok(conn):
        return False
    try:
        return bool(dwe.emergency_engine(settings).open_supported)
    except Exception:  # noqa: BLE001
        return False


def lock_available(settings: Any, conn: sqlite3.Connection | None = None) -> bool:
    """DOORLIVE-2310 (owner decision 2026-10-30, item 4): whether the LIVE engine can LOCK doors (`lock_secure`). False for the WisKey v2
    engine (no such command): the LOCK control is hidden and a real LOCK start is refused. A release of a LOCK that exists is unaffected;
    drills run against the simulation and never ask."""
    if not live_ok(conn):
        return False
    try:
        return getattr(dwe.emergency_engine(settings), "lock_supported", False) is True
    except Exception:  # noqa: BLE001
        return False


def enabled(conn: sqlite3.Connection) -> bool:
    return setting(conn, ENABLED) == "on" and live_ok(conn)


def open_enabled(conn: sqlite3.Connection, settings: Any) -> bool:
    return enabled(conn) and setting(conn, OPEN_ENABLED) == "on" and attested(conn) and open_available(settings, conn)


def settings_view(conn: sqlite3.Connection, settings: Any) -> dict[str, Any]:
    return {**{k: setting(conn, k) for k in SETTINGS}, "go_live_permitted": live_ok(conn), "live_engine_built": dwe.emergency_engine_built(),
            "emergency_engine_built": dwe.emergency_engine_built(), "build_ready": dwe.emergency_ready(),  # build_ready: permit + engine flag, before the settings switch
            "open_available": open_available(settings, conn), "lock_available": lock_available(settings, conn),
            "attested": attested(conn), "attestation": {"version": ATTESTATION_VERSION, "text": ATTESTATION_TEXT_HE}}


def update_settings(conn: sqlite3.Connection, settings: Any, changes: dict[str, Any], *, confirm_engine_off: bool = False) -> dict[str, tuple[str, str]]:
    for key, value in changes.items():
        if key not in SETTINGS or not isinstance(value, str) or not SETTINGS[key][1](value):
            raise field_error("ערך לא תקין להגדרה.", [str(key)[:64]], code="invalid_setting", legacy={"key": str(key)[:64]})
    if changes.get(ENGINE_SWITCH) == "off" and setting(conn, ENGINE_SWITCH) == "on":  # SPLITSWITCH2-297: an explicit, plain confirmation; never while an emergency runs
        if confirm_engine_off is not True:
            raise ApiError(409, "confirmation_required", "כיבוי לחצני החירום דורש אישור מפורש.")
        if active_incident(conn) is not None:
            raise ApiError(409, "incident_active", "יש מצב חירום פעיל - יש לשחרר אותו לפני כיבוי הלחצנים.")
    default_h, max_h = int(changes.get(GRANT_DEFAULT_H, setting(conn, GRANT_DEFAULT_H))), int(changes.get(GRANT_MAX_H, setting(conn, GRANT_MAX_H)))
    if (GRANT_DEFAULT_H in changes or GRANT_MAX_H in changes) and default_h > max_h:
        raise field_error("ברירת המחדל לתוקף גדולה מהתוקף המרבי.", [GRANT_DEFAULT_H], code="invalid_setting", legacy={"key": GRANT_DEFAULT_H})
    if changes.get(ENABLED) == "on" and not dwe.go_live_permitted():
        raise ApiError(409, "go_live_not_permitted", "הפעלה אמיתית של לחצני החירום אינה מאושרת בגרסה זו. תרגילים זמינים.")
    if changes.get(ENABLED) == "on" and not dwe.emergency_ready():  # DW-01: the permit alone is not enough - the live engine must exist
        raise ApiError(409, "engine_not_implemented", "נעילת חירום אמיתית אינה זמינה בגרסה זו: מנגנון הביצוע במערכת הכניסה עדיין לא קיים. תרגילים זמינים.")
    if (changes.get(ENABLED) == "on" or changes.get(OPEN_ENABLED) == "on") and changes.get(ENGINE_SWITCH, setting(conn, ENGINE_SWITCH)) == "off":
        raise ApiError(409, "engine_switch_off", "מתג לחצני החירום כבוי. יש להדליק אותו תחילה.")
    if changes.get(OPEN_ENABLED) == "on":
        if not live_ok(conn) or not open_available(settings, conn):
            raise ApiError(409, "open_unavailable", "פתיחת חירום ממתינה לממשק מצד מערכת הכניסה.")
        if not attested(conn):
            raise ApiError(409, "attestation_required", "יש לאשר את הצהרת הבטיחות לפני הפעלת פתיחת חירום.")
    if changes.get(AUTOMATIONS) == "on":
        raise ApiError(409, "automation_actor_unavailable", "הפעלה מאוטומציה אינה זמינה: אין עדיין זהות אוטומציה מאומתת.")
    if changes.get(ENABLED) == "off" and active_incident(conn) is not None:
        raise ApiError(409, "incident_active", "יש מצב חירום פעיל - יש לשחרר אותו לפני כיבוי הלחצנים.")  # E-01: release first (release works either way)
    out: dict[str, tuple[str, str]] = {}
    for key, value in changes.items():
        before = setting(conn, key)
        if before != value:
            set_setting(conn, key, value)
            out[key] = (before, value)
    if changes.get(ENABLED) == "off" and setting(conn, OPEN_ENABLED) == "on":
        set_setting(conn, OPEN_ENABLED, "off")
        out[OPEN_ENABLED] = ("on", "off")
    return out


def attest(conn: sqlite3.Connection, user_id: str, version: int, now: dt.datetime) -> None:
    if version != ATTESTATION_VERSION:
        raise ApiError(409, "attestation_version", "נוסח ההצהרה השתנה - יש לקרוא שוב.")
    conn.execute("""INSERT INTO door_emergency_attestation(id, accepted_by, accepted_at, text_sha256, version) VALUES (1, ?, ?, ?, ?)
                    ON CONFLICT(id) DO UPDATE SET accepted_by = excluded.accepted_by, accepted_at = excluded.accepted_at,
                    text_sha256 = excluded.text_sha256, version = excluded.version""", (user_id, dw.iso(now), ATTESTATION_SHA, ATTESTATION_VERSION))


# ---------------------------------------------------------------- scope and doors

def scope_target(scope_type: str, scope_id: str) -> tuple[str, str]:
    if scope_type not in SCOPE_TYPES or not isinstance(scope_id, str) or not 0 < len(scope_id) <= 128:
        raise ApiError(422, "invalid_scope", "היקף לא תקין.")
    return INSTALLATION if scope_type == "installation" else (scope_type, scope_id)


def doors_in_scope(conn: sqlite3.Connection, principal: Principal, kind: str, target: tuple[str, str]) -> list[dw.Door]:
    """The doors of the stations inside `target` on which the principal holds the kind's permission (deny wins per station)."""
    perm = PERMISSION[kind]
    allowed: dict[str, bool] = {}
    out = []
    for d in dw.doors(conn):
        if d.station_id not in allowed:
            inside = target == INSTALLATION or target in station_chain(conn, d.station_id)
            allowed[d.station_id] = inside and authorize(conn, principal, perm, (STATION, d.station_id)).allowed
        if allowed[d.station_id]:
            out.append(d)
    return out


def scopes_for(conn: sqlite3.Connection, principal: Principal, kind: str) -> list[dict[str, Any]]:
    """The scopes the principal may press in (only those the binding allows, CR-039 7.4), each with its door count."""
    perm = PERMISSION[kind]
    out = []
    candidates = [("installation", "*")]
    candidates += [("site", r["id"]) for r in conn.execute("SELECT id FROM sites WHERE deleted_at IS NULL ORDER BY sort_order, name")]
    candidates += [("building", r["id"]) for r in conn.execute("SELECT id FROM buildings WHERE deleted_at IS NULL ORDER BY sort_order, name")]
    for st, sid in candidates:
        target = scope_target(st, sid)
        if not authorize(conn, principal, perm, target).allowed:
            continue
        n = len(doors_in_scope(conn, principal, kind, target))
        if n:
            out.append({"scope_type": st, "scope_id": sid, "name": scope_name(conn, st, sid), "doors": n})
    return out


# ---------------------------------------------------------------- incidents

def active_incident(conn: sqlite3.Connection, *, drill: bool = False) -> sqlite3.Row | None:
    # `rowid` decides between two of the same second (a LOCK and the OPEN that cancelled it): the newer one is the incident in effect
    return conn.execute(f"SELECT * FROM door_emergency_incidents WHERE drill = ? AND state IN ({','.join('?' * len(ACTIVE))}) ORDER BY requested_at DESC, rowid DESC LIMIT 1",
                        (1 if drill else 0, *ACTIVE)).fetchone()


def incident_row(conn: sqlite3.Connection, incident_id: str) -> sqlite3.Row | None:
    return conn.execute("SELECT * FROM door_emergency_incidents WHERE id = ?", (incident_id,)).fetchone()


def incident_view(conn: sqlite3.Connection, row: sqlite3.Row, *, with_doors: bool = True) -> dict[str, Any]:
    labels = {d.key: d for d in dw.doors(conn)}
    out: dict[str, Any] = {
        "id": row["id"], "kind": row["kind"], "kind_label": KIND_HE.get(row["kind"], row["kind"]), "drill": bool(row["drill"]), "state": row["state"],
        "scope_type": row["scope_type"], "scope_id": row["scope_id"], "scope_name": scope_name(conn, row["scope_type"], row["scope_id"]),
        "requested_at": row["requested_at"], "released_at": row["released_at"], "reason": row["reason"] or "",
        "counts": {"total": row["doors_total"], "ok": row["doors_ok"], "failed": row["doors_failed"], "unknown": row["doors_unknown"]},
        "first_sent_ms": row["first_sent_ms"], "last_sent_ms": row["last_sent_ms"], "superseded_by": row["superseded_by"],
    }
    if with_doors:
        rows = conn.execute("SELECT * FROM door_emergency_doors WHERE incident_id = ? ORDER BY phase, station_id, relay", (row["id"],)).fetchall()
        out["doors"] = [{"door": dw.door_key(r["station_id"], r["relay"]), "label": labels[k].label if (k := dw.door_key(r["station_id"], r["relay"])) in labels else k,
                         "phase": r["phase"], "state": r["state"], "attempts": r["attempts"], "code": r["code"]} for r in rows]
    # CR-039 19.3: doors whose program a person made in the intercom window and that this LOCK paused - Arx does not re-activate them; they are
    # listed (during the incident and after the release) until the program is enabled again or a person marks the door handled
    out["foreign_paused"] = [{"door": f["door"], "label": labels[f["door"]].label if f["door"] in labels else f["door"]}
                             for f in dw.foreign_paused_list(conn) if f["incident_id"] == row["id"]]
    return out


# ---------------------------------------------------------------- rate limits

_PREPARE: dict[str, collections.deque[float]] = {}
_PREPARE_LOCK = threading.Lock()


# test-only: test seam / test double - product code never calls it; the name is read only by tests: tests/fake_doorwin_adapters.py, tests/test_comply108_295.py (+10 more). Kept (owner decision O10 a, CR-BE-DEAD-CODE-2442).
def reset_rate() -> None:
    with _PREPARE_LOCK:
        _PREPARE.clear()


def _prepare_rate(user_id: str) -> None:
    now = time.monotonic()
    with _PREPARE_LOCK:
        q = _PREPARE.setdefault(user_id, collections.deque())
        while q and now - q[0] > 60:
            q.popleft()
        if len(q) >= LIMITS["prepare_per_min"]:
            raise ApiError(429, "rate_limited", "יותר מדי ניסיונות. יש להמתין רגע.", retryable=True, details={"retry_after_s": 60})
        q.append(now)


def _prepare_rate_durable(conn: sqlite3.Connection, user_id: str, now: dt.datetime) -> None:
    """The same per-minute `prepare` limit counted from the confirmations table, so a restart does not reset it (review 2 E-08). The
    in-memory counter above still counts refused attempts as well; this one counts the tokens actually minted (kept for an hour after
    expiry, so the last minute is always present)."""
    since = dw.iso(now - dt.timedelta(seconds=60))
    n = conn.execute("SELECT COUNT(*) FROM door_emergency_confirmations WHERE user_id = ? AND created_at > ?", (user_id, since)).fetchone()[0]
    if n >= LIMITS["prepare_per_min"]:
        raise ApiError(429, "rate_limited", "יותר מדי ניסיונות. יש להמתין רגע.", retryable=True, details={"retry_after_s": 60})


def _start_rate(conn: sqlite3.Connection, user_id: str, drill: bool, now: dt.datetime) -> str | None:
    hour = dw.iso(now - dt.timedelta(hours=1))
    if drill:
        n = conn.execute("SELECT COUNT(*) FROM door_emergency_incidents WHERE drill = 1 AND requested_by = ? AND requested_at > ?", (user_id, hour)).fetchone()[0]
        return "drill_user_hour" if n >= LIMITS["drill_user_hour"] else None
    gap = dw.iso(now - dt.timedelta(seconds=LIMITS["user_gap_s"]))
    if conn.execute("SELECT 1 FROM door_emergency_incidents WHERE drill = 0 AND requested_by = ? AND requested_at > ?", (user_id, gap)).fetchone():
        return "user_gap"
    if conn.execute("SELECT COUNT(*) FROM door_emergency_incidents WHERE drill = 0 AND requested_by = ? AND requested_at > ?", (user_id, hour)).fetchone()[0] >= LIMITS["user_hour"]:
        return "user_hour"
    if conn.execute("SELECT COUNT(*) FROM door_emergency_incidents WHERE drill = 0 AND requested_at > ?", (hour,)).fetchone()[0] >= LIMITS["installation_hour"]:
        return "installation_hour"
    return None


def _cancels_active_lock(conn: sqlite3.Connection, doors_: list[dw.Door]) -> bool:
    """EMERGENCY-UNLOCK-FIRST-2870: whether a real OPEN of `doors_` (the doors this person may open in the chosen scope) cancels an active LOCK
    that holds at least one of them. Read from the incidents in the transaction that writes the OPEN - never from the request or the
    confirmation. Active = the newest real incident in effect is a LOCK (also a partial one, one still being sent, one whose release did not
    settle yet) that no OPEN has cancelled: a LOCK is cancelled once, so it frees one OPEN and never a second one in a row."""
    current = active_incident(conn)
    if current is None or current["kind"] != "lock_secure" or current["superseded_by"]:
        return False
    held = {(r["station_id"], r["relay"]) for r in conn.execute(
        "SELECT station_id, relay FROM door_emergency_doors WHERE incident_id = ? AND phase = 'apply' AND state <> 'skipped'", (current["id"],))}
    return any((d.station_id, d.relay) in held for d in doors_)


# ---------------------------------------------------------------- the two steps

def _token_sha(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def _refuse(conn: sqlite3.Connection, principal: Principal, action: str, status: int, code: str, text: str, **details: Any) -> ApiError:
    audit(conn, actor=principal, action=action, decision="denied", resource_type="door_emergency", reason=code, details=details or None)
    return ApiError(status, code, text, details=details or None)


def check_actor(conn: sqlite3.Connection, principal: Principal, actor_kind: str, action: str, *, dev_mode: bool = False) -> None:
    """T19: an identified interactive person only; any other actor kind is refused unless explicitly permitted (it cannot be in this
    build: `doors.emergency.automations` cannot be switched on)."""
    if actor_kind != "person":
        if setting(conn, AUTOMATIONS) != "on":
            raise _refuse(conn, principal, action, 403, "automation_not_permitted", "לחצני החירום אינם זמינים לאוטומציות.", actor_kind=actor_kind[:16])
    dw.require_person(conn, principal, action, dev_mode=dev_mode)


def prepare(conn: sqlite3.Connection, settings: Any, principal: Principal, *, action: str, kind: str, scope_type: str, scope_id: str,
            incident_id: str | None, drill: bool, now: dt.datetime, actor_kind: str = "person", dev_mode: bool = False) -> dict[str, Any]:
    """Step one: everything is checked, nothing is sent. Returns the confirmation token (shown to this person only, once) with the door
    count and the expiry. The UI shows "N doors · scope" with one confirm button."""
    audit_action = "door.emergency.drill" if drill else "door.emergency.prepare"
    if action not in ("start", "release") or kind not in KINDS:
        raise ApiError(422, "invalid_request", "בקשה לא תקינה.")
    check_actor(conn, principal, actor_kind, audit_action, dev_mode=dev_mode)
    _prepare_rate(principal.user_id)
    _prepare_rate_durable(conn, principal.user_id, now)
    if not drill and action == "start":  # E-01 (Fable review 2): a RELEASE never depends on the master switch - an incident in effect must always be endable
        if not enabled(conn):
            raise _refuse(conn, principal, audit_action, 409, "emergency_off", "לחצני החירום כבויים.")
        if kind == "open" and not open_enabled(conn, settings):
            raise _refuse(conn, principal, audit_action, 409, "open_unavailable", "פתיחת חירום אינה זמינה.")
        if kind == "lock_secure" and not lock_available(settings, conn):  # DOORLIVE-2310: no WisKey command for a LOCK
            raise _refuse(conn, principal, audit_action, 409, "lock_unavailable", "נעילת חירום אינה זמינה: אין פקודה מתאימה במערכת הכניסה.")
    if action == "start":
        target = scope_target(scope_type, scope_id)
        if not authorize(conn, principal, PERMISSION[kind], target).allowed:
            raise _refuse(conn, principal, audit_action, 403, "forbidden", "אין הרשאה לפעולת חירום בהיקף זה.", kind=kind, scope_type=scope_type)
        doors_ = doors_in_scope(conn, principal, kind, target)
        if not doors_:
            raise _refuse(conn, principal, audit_action, 409, "no_doors", "אין דלתות בהיקף שנבחר.")
        current = active_incident(conn, drill=drill)
        if current is not None and not (kind == "open" and current["kind"] == "lock_secure"):
            raise _refuse(conn, principal, audit_action, 409, "incident_active", "מצב חירום פעיל - יש לשחרר אותו תחילה.", incident_id=current["id"])
        count = len(doors_)
    else:
        row = incident_row(conn, incident_id or "")
        again = release_again_doors(conn, row) if row is not None else []
        if row is None or (row["state"] not in RELEASABLE and not again) or bool(row["drill"]) != drill or row["kind"] != kind:
            raise _refuse(conn, principal, audit_action, 409, "not_releasable", "אין מצב חירום פעיל לשחרור.")
        target = scope_target(row["scope_type"], row["scope_id"])
        scope_type, scope_id = row["scope_type"], row["scope_id"]
        if not authorize(conn, principal, PERMISSION[kind], target).allowed:
            raise _refuse(conn, principal, audit_action, 403, "forbidden", "אין הרשאה לשחרר את מצב החירום.", kind=kind)
        count = len(again) if again else row["doors_total"]  # WA3-02: a release again confirms the doors still held
    token = secrets.token_urlsafe(24)
    expires = now + dt.timedelta(seconds=CONFIRM_TTL_S)
    conn.execute("""INSERT INTO door_emergency_confirmations(token_sha256, user_id, action, kind, scope_type, scope_id, incident_id, drill, doors_total, created_at, expires_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                 (_token_sha(token), principal.user_id, action, kind, scope_type, scope_id, incident_id if action == "release" else None, 1 if drill else 0, count,
                  dw.iso(now), dw.iso(expires)))
    conn.execute("DELETE FROM door_emergency_confirmations WHERE expires_at < ?", (dw.iso(now - dt.timedelta(hours=1)),))
    return {"confirm_token": token, "expires_at": dw.iso(expires), "doors": count, "kind": kind, "action": action, "drill": drill,
            "scope_type": scope_type, "scope_id": scope_id, "scope_name": scope_name(conn, scope_type, scope_id)}


def _consume(conn: sqlite3.Connection, principal: Principal, token: Any, action: str, now: dt.datetime, audit_action: str) -> sqlite3.Row:
    if not isinstance(token, str) or not 16 <= len(token) <= 64:
        raise _refuse(conn, principal, audit_action, 409, "confirmation_required", "נדרש אישור.")
    sha = _token_sha(token)
    row = conn.execute("SELECT * FROM door_emergency_confirmations WHERE token_sha256 = ?", (sha,)).fetchone()
    if row is None or row["user_id"] != principal.user_id or row["action"] != action:
        raise _refuse(conn, principal, audit_action, 409, "confirmation_invalid", "האישור אינו תקף.")
    if row["used_at"]:
        raise _refuse(conn, principal, audit_action, 409, "confirmation_used", "האישור כבר נוצל.")
    if row["expires_at"] <= dw.iso(now):
        raise _refuse(conn, principal, audit_action, 409, "confirmation_expired", "פג תוקף האישור. יש להתחיל שוב.")
    if conn.execute("UPDATE door_emergency_confirmations SET used_at = ? WHERE token_sha256 = ? AND used_at IS NULL", (dw.iso(now), sha)).rowcount != 1:
        raise _refuse(conn, principal, audit_action, 409, "confirmation_used", "האישור כבר נוצל.")
    return row


def check_release_target(conn: sqlite3.Connection, principal: Principal, token: Any, incident_id: str) -> None:
    """FIX-SA5-2573 / SA5-02: a release confirmation prepared for ANOTHER incident than the one the request names is refused BEFORE anything
    is consumed or written - the route's refusal commits (db.py: the audit row of an `ApiError` is kept), so a check after `release` would
    keep an incident `releasing` whose release is never sent (a LOCK's release is never retried). Read-only; every other fault of the token
    (absent, another person's, used, expired) is `_consume`'s, which writes nothing but its refusal row."""
    if not isinstance(token, str) or not 16 <= len(token) <= 64:
        return
    row = conn.execute("SELECT user_id, action, incident_id FROM door_emergency_confirmations WHERE token_sha256 = ?", (_token_sha(token),)).fetchone()
    if row is not None and row["user_id"] == principal.user_id and row["action"] == "release" and (row["incident_id"] or "") != incident_id:
        raise _refuse(conn, principal, "door.emergency.released", 409, "confirmation_invalid", "האישור אינו תקף.", reason="incident_mismatch")


def start(conn: sqlite3.Connection, settings: Any, principal: Principal, *, token: Any, confirmed: Any, reason: Any, client_request_id: str,
          now: dt.datetime, actor_kind: str = "person", dev_mode: bool = False) -> str:
    """Step two: consume the confirmation and write the incident with its per-door rows (pending). Every check of `prepare` is made again
    (the world may have changed in 20 s). The caller dispatches after the commit (`dispatch`)."""
    if confirmed is not True:
        raise ApiError(409, "confirmation_required", "נדרש אישור מפורש.")
    conf = _consume(conn, principal, token, "start", now, "door.emergency.start")
    drill = bool(conf["drill"])
    audit_action = "door.emergency.drill" if drill else "door.emergency.started"
    check_actor(conn, principal, actor_kind, audit_action, dev_mode=dev_mode)
    kind = conf["kind"]
    if not drill:
        if not enabled(conn):
            raise _refuse(conn, principal, audit_action, 409, "emergency_off", "לחצני החירום כבויים.")
        if kind == "open" and not open_enabled(conn, settings):
            raise _refuse(conn, principal, audit_action, 409, "open_unavailable", "פתיחת חירום אינה זמינה.")
        if kind == "lock_secure" and not lock_available(settings, conn):  # DOORLIVE-2310
            raise _refuse(conn, principal, audit_action, 409, "lock_unavailable", "נעילת חירום אינה זמינה: אין פקודה מתאימה במערכת הכניסה.")
    target = scope_target(conf["scope_type"], conf["scope_id"])
    limited = _start_rate(conn, principal.user_id, drill, now)
    if limited and not (kind == "open" and not drill and _cancels_active_lock(conn, doors_in_scope(conn, principal, kind, target))):
        raise _refuse(conn, principal, "door.emergency.rate_limited", 429, "rate_limited", "יותר מדי הפעלות חירום בזמן קצר.", limit=limited)
    # the permission at the scope and at every door is judged below for every start, also for one the limits did not hold back
    if not authorize(conn, principal, PERMISSION[kind], target).allowed:
        raise _refuse(conn, principal, audit_action, 403, "forbidden", "אין הרשאה לפעולת חירום בהיקף זה.")
    doors_ = doors_in_scope(conn, principal, kind, target)
    if not doors_:
        raise _refuse(conn, principal, audit_action, 409, "no_doors", "אין דלתות בהיקף שנבחר.")
    current = active_incident(conn, drill=drill)
    supersede = None
    if current is not None:
        if kind == "open" and current["kind"] == "lock_secure":
            supersede = current["id"]
        else:
            raise _refuse(conn, principal, audit_action, 409, "incident_active", "מצב חירום פעיל - יש לשחרר אותו תחילה.")
    text = reason.strip()[:REASON_MAX] if isinstance(reason, str) else ""
    iid = new_id()
    at = dw.iso(now)
    conn.execute("""INSERT INTO door_emergency_incidents(id, kind, scope_type, scope_id, drill, state, reason, actor_kind, requested_by, requested_at, request_id, doors_total)
                    VALUES (?, ?, ?, ?, ?, 'applying', ?, ?, ?, ?, ?, ?)""",
                 (iid, kind, conf["scope_type"], conf["scope_id"], 1 if drill else 0, text, actor_kind, principal.user_id, at, client_request_id, len(doors_)))
    conn.executemany("INSERT INTO door_emergency_doors(incident_id, station_id, relay, phase, state) VALUES (?, ?, ?, 'apply', 'pending')",
                     [(iid, d.station_id, d.relay) for d in doors_])
    if supersede:  # OPEN over LOCK (CR-039 8.3): the LOCK is released as part of the OPEN, both audited
        # E-02 (Fable review 2): the LOCK is released AT THE ENGINE too - release-phase rows are written and sent before the OPEN apply (`submit`)
        conn.execute("UPDATE door_emergency_incidents SET state = 'releasing', released_by = ?, released_at = ?, superseded_by = ?, release_request_id = ? WHERE id = ?",
                     (principal.user_id, at, iid, f"{client_request_id}:sup", supersede))
        conn.executemany("INSERT OR IGNORE INTO door_emergency_doors(incident_id, station_id, relay, phase, state) VALUES (?, ?, ?, 'release', 'pending')",
                         [(supersede, r["station_id"], r["relay"]) for r in conn.execute(
                             "SELECT station_id, relay FROM door_emergency_doors WHERE incident_id = ? AND phase = 'apply' AND state <> 'skipped'", (supersede,)).fetchall()])
        audit(conn, actor=principal, action="door.emergency.released", decision="allowed", resource_type="door_emergency", resource_id=supersede,
              reason="superseded_by_open", details={"by": iid})
    if not drill and kind == "lock_secure":
        # every running window of these doors ends now and is watched to its relock (CR-039 6: superseded by the incident)
        for d in doors_:
            conn.execute("""UPDATE door_window_occurrences SET state = 'ending', end_at = ?, last_reason = 'emergency', updated_at = ?
                            WHERE station_id = ? AND relay = ? AND state IN ('starting','active','not_started')""", (at, at, d.station_id, d.relay))
    if not drill and kind == "open":
        for d in doors_:
            conn.execute("""UPDATE door_window_occurrences SET state = 'superseded', resolution = 'emergency', resolved_at = ?, updated_at = ?
                            WHERE station_id = ? AND relay = ? AND state IN ('starting','active','not_started','ending')""", (at, at, d.station_id, d.relay))
    audit(conn, actor=principal, action=audit_action, decision="allowed", resource_type="door_emergency", resource_id=iid,
          details={"kind": kind, "scope_type": conf["scope_type"], "scope_id": conf["scope_id"], "doors": len(doors_), "request_id": client_request_id,
                   "drill": drill, "actor_kind": actor_kind, "superseded": supersede, "reason_given": bool(text)})
    _notify_started(conn, iid)
    return iid


RELEASABLE = ("in_effect", "in_effect_partial", "applying")


def release_again_doors(conn: sqlite3.Connection, row: sqlite3.Row | None) -> list[sqlite3.Row]:
    """FIX-WA3-2572 / WA3-02 (owner decision 29.11 = a): the doors a person may release AGAIN - those of a real `released_partial`
    incident whose release ended `refused` or `unknown`. Only while the incident is still the newest real incident and no other one is
    active: a release is addressed to the door's LATEST hold, which would be a later incident's. Empty = nothing to release again.
    Review 6 R6AD-02: an UNKNOWN release of an OPEN carries a `next_at` (its bounded retry was planned) although the incident already
    left `releasing`, so that retry never runs (`retry_tick` follows `releasing` incidents only); it is offered here like any other
    held door - a person presses it, with the usual confirmation (`release` clears `next_at`). SMALLFIX-SAFETY-2580 removed that dead
    release retry (no automatic retry of a physical action): an UNKNOWN release never carries a `next_at` any more."""
    if row is None or row["state"] != "released_partial" or row["drill"]:
        return []
    if active_incident(conn) is not None:
        return []
    newest = conn.execute("SELECT id FROM door_emergency_incidents WHERE drill = 0 ORDER BY requested_at DESC, rowid DESC LIMIT 1").fetchone()
    if newest is None or newest["id"] != row["id"]:
        return []
    return conn.execute("""SELECT station_id, relay, state, code FROM door_emergency_doors WHERE incident_id = ? AND phase = 'release'
                           AND state IN ('refused','unknown') ORDER BY station_id, relay""", (row["id"],)).fetchall()


def release_again_candidate(conn: sqlite3.Connection) -> sqlite3.Row | None:
    """The incident the door screens offer "release again" for (FIX-WA3-2572 / WA3-02), or None."""
    newest = conn.execute("SELECT * FROM door_emergency_incidents WHERE drill = 0 ORDER BY requested_at DESC, rowid DESC LIMIT 1").fetchone()
    return newest if newest is not None and release_again_doors(conn, newest) else None


def release(conn: sqlite3.Connection, settings: Any, principal: Principal, *, token: Any, confirmed: Any, client_request_id: str, now: dt.datetime,
            actor_kind: str = "person", dev_mode: bool = False) -> str:
    """Step two of a release. FIX-WA3-2572: a release id is used once (WA3-03: a reused id is refused, like a reused start id), and a
    `released_partial` incident may be released AGAIN for its doors whose release was refused or unknown (WA3-02) - a fresh confirmation,
    a new release id, authorized and sent in the name of the person who presses it (`released_by`)."""
    if confirmed is not True:
        raise ApiError(409, "confirmation_required", "נדרש אישור מפורש.")
    if conn.execute("SELECT 1 FROM door_emergency_incidents WHERE release_request_id = ? OR request_id = ? LIMIT 1",
                    (client_request_id, client_request_id)).fetchone() is not None:
        raise _refuse(conn, principal, "door.emergency.released", 409, "duplicate_request", "הבקשה כבר התקבלה.")
    conf = _consume(conn, principal, token, "release", now, "door.emergency.release")
    check_actor(conn, principal, actor_kind, "door.emergency.released", dev_mode=dev_mode)
    row = incident_row(conn, conf["incident_id"] or "")
    again = release_again_doors(conn, row)
    if row is None or (row["state"] not in RELEASABLE and not again):
        raise _refuse(conn, principal, "door.emergency.released", 409, "not_releasable", "אין מצב חירום פעיל לשחרור.")
    if not authorize(conn, principal, PERMISSION[row["kind"]], scope_target(row["scope_type"], row["scope_id"])).allowed:
        raise _refuse(conn, principal, "door.emergency.released", 403, "forbidden", "אין הרשאה לשחרר את מצב החירום.")
    at = dw.iso(now)
    if again:
        if conn.execute("""UPDATE door_emergency_incidents SET state = 'releasing', released_by = ?, released_at = ?, release_request_id = ?
                           WHERE id = ? AND state = 'released_partial'""", (principal.user_id, at, client_request_id, row["id"])).rowcount != 1:
            raise _refuse(conn, principal, "door.emergency.released", 409, "not_releasable", "אין מצב חירום פעיל לשחרור.")
        # the attempt count goes on (the bounded retry rule is unchanged); the doors already released are not touched
        conn.executemany("""UPDATE door_emergency_doors SET state = 'pending', code = NULL, next_at = NULL, settled_at = NULL
                            WHERE incident_id = ? AND station_id = ? AND relay = ? AND phase = 'release' AND state IN ('refused','unknown')""",
                         [(row["id"], d["station_id"], d["relay"]) for d in again])
        audit(conn, actor=principal, action="door.emergency.released", decision="allowed", resource_type="door_emergency", resource_id=row["id"],
              reason="release_again", details={"kind": row["kind"], "doors": len(again), "request_id": client_request_id, "drill": False,
                                               "earlier_released_by": row["released_by"], "earlier_request_id": row["release_request_id"],
                                               "earlier": [{"door": dw.door_key(d["station_id"], d["relay"]), "state": d["state"], "code": d["code"]}
                                                           for d in again]})
        return row["id"]
    conn.execute("UPDATE door_emergency_incidents SET state = 'releasing', released_by = ?, released_at = ?, release_request_id = ? WHERE id = ?",
                 (principal.user_id, at, client_request_id, row["id"]))
    doors_ = conn.execute("SELECT station_id, relay FROM door_emergency_doors WHERE incident_id = ? AND phase = 'apply' AND state <> 'skipped'", (row["id"],)).fetchall()
    # SMALLFIX-SAFETY-2580: an incident whose earlier release sent nothing (every door UNKNOWN `not_sent:*`, the incident back in effect -
    # `_recount`) keeps those rows; this new release by a person makes them pending again (the attempt count goes on)
    conn.executemany("""INSERT INTO door_emergency_doors(incident_id, station_id, relay, phase, state) VALUES (?, ?, ?, 'release', 'pending')
                        ON CONFLICT(incident_id, station_id, relay, phase) DO UPDATE SET state = 'pending', code = NULL, next_at = NULL, settled_at = NULL
                        WHERE door_emergency_doors.state IN ('refused','unknown')""",
                     [(row["id"], d["station_id"], d["relay"]) for d in doors_])
    audit(conn, actor=principal, action="door.emergency.released" if not row["drill"] else "door.emergency.drill", decision="allowed",
          resource_type="door_emergency", resource_id=row["id"], reason="release_requested",
          details={"kind": row["kind"], "doors": len(doors_), "request_id": client_request_id, "drill": bool(row["drill"])})
    return row["id"]


def retry_open_basis(conn: sqlite3.Connection, principal: Principal) -> str | None:
    """EMROLE-295: why this person may start the explicit retry - "system_admin", or "emergency_open_holder" (an active, unexpired grant of the emergency-open
    permission, while `doors.emergency.retry_open.by_holders` is on; the expiry is judged by the binding query at THIS moment) - else None."""
    if is_system_admin(conn, principal.user_id):
        return "system_admin"
    if setting(conn, RETRY_BY_HOLDERS) == "on" and OPEN in permissions_anywhere(conn, principal):
        return "emergency_open_holder"
    return None


def role_snapshot(conn: sqlite3.Connection, principal: Principal, basis: str) -> dict[str, Any]:
    """EMROLE-295: who holds which role at the moment of an audited emergency action - the actor's active roles (id, scope, expiry) and every active holder of the
    emergency_open role (ids only, capped), so a later reader sees the grants in force without reconstructing them."""
    from . import door_emergency_grants as deg

    return {"actor_basis": basis, "actor_roles": deg.roles_of(conn, principal.user_id), "emergency_open_holders": deg.holders_brief(conn)}


def retry_open(conn: sqlite3.Connection, settings: Any, principal: Principal, *, incident_id: str, station_id: str, relay: int, confirm_door: Any,
               now: dt.datetime, actor_kind: str = "person", dev_mode: bool = False) -> dict[str, Any]:
    """WKOPENUNK-295 (WisKey emergency-event v2, P0-4): an EXPLICIT new OPEN attempt for one door whose OPEN apply ended UNKNOWN. It is the replacement for the automatic
    retry that stays OFF (`DW09_OPEN_RETRY_AFTER_UNKNOWN`): a person starts it, on purpose, after seeing the UNKNOWN. Policy (owner recommendation, 24.10):
    a system administrator only; the confirmation must name the door (its name as shown, or its key) every time; one attempt in the whole incident at a time; never while the
    previous attempt is still live; audited with the earlier outcome. Nothing is edited or hidden: the earlier UNKNOWN stays in `wiskey_feature_intents` and in the audit, the
    engine sends a NEW request (new request id, new operation, `retry_of` = the UNKNOWN attempt's operation) on the SAME event fence (the per-door request id is unchanged),
    and a drill, a released incident or a LOCK never reaches this path. The caller commits, then `submit`s the apply phase (only this door's row is `pending`)."""
    audit_action = "door.emergency.retry_open"
    check_actor(conn, principal, actor_kind, audit_action, dev_mode=dev_mode)
    basis = retry_open_basis(conn, principal)
    if basis is None:
        raise _refuse(conn, principal, audit_action, 403, "retry_not_allowed", "אין הרשאה לנסות שוב פתיחת חירום.")
    if not enabled(conn):
        raise _refuse(conn, principal, audit_action, 409, "emergency_off", "לחצני החירום כבויים.")
    if not open_enabled(conn, settings):
        raise _refuse(conn, principal, audit_action, 409, "open_unavailable", "פתיחת חירום אינה זמינה.")
    row = incident_row(conn, incident_id)
    if row is None or row["kind"] != "open" or row["drill"] or row["state"] not in PHASE_STATES["apply"]:
        raise _refuse(conn, principal, audit_action, 409, "not_retryable", "אין מצב חירום פתיחה פעיל שניתן לנסות בו שוב.")
    door = dw.doors_by_key(conn).get(dw.door_key(station_id, relay))
    if door is None:
        raise _refuse(conn, principal, audit_action, 404, "door_not_found", "הדלת לא נמצאה.")
    if basis != "system_admin" and not (authorize(conn, principal, OPEN, scope_target(row["scope_type"], row["scope_id"])).allowed
                                        and authorize(conn, principal, OPEN, (STATION, station_id)).allowed):  # a holder acts only where the role holds, deny wins
        raise _refuse(conn, principal, audit_action, 403, "retry_not_allowed", "אין הרשאה לנסות שוב פתיחת חירום.", door=door.key)
    given = confirm_door.strip() if isinstance(confirm_door, str) else ""
    if not given or given not in (door.name, door.key):
        raise _refuse(conn, principal, audit_action, 409, "confirm_door_required", "יש לאשר בשם הדלת.", door=door.key)
    busy = conn.execute("SELECT 1 FROM door_emergency_doors WHERE incident_id = ? AND state IN ('pending','sent') LIMIT 1", (incident_id,)).fetchone()
    if busy is not None:
        raise _refuse(conn, principal, audit_action, 409, "retry_in_progress", "פעולה אחרת של מצב החירום עדיין מתבצעת.")
    d = conn.execute("SELECT state, code, attempts, last_at FROM door_emergency_doors WHERE incident_id = ? AND station_id = ? AND relay = ? AND phase = 'apply'",
                     (incident_id, station_id, relay)).fetchone()
    if d is None or d["state"] != "unknown":
        raise _refuse(conn, principal, audit_action, 409, "door_not_unknown", "רק דלת בתוצאה לא ידועה ניתנת לניסיון חוזר.")
    if d["last_at"] and now < dw.parse_iso(d["last_at"]) + dt.timedelta(seconds=RETRY_GAP_S):
        raise _refuse(conn, principal, audit_action, 429, "too_soon", "יש להמתין מספר שניות בין ניסיונות.")
    # FIX-WA3-2572 / WA3-01: the new attempt (and the bounded retries that follow it) is sent, authorized and recorded in the name of THIS
    # person (wiskey_emergency_direct.incident_context reads `attempt_by`), never the starter's
    changed = conn.execute("""UPDATE door_emergency_doors SET state = 'pending', next_at = NULL, settled_at = NULL, attempt_by = ? WHERE incident_id = ?
                              AND station_id = ? AND relay = ? AND phase = 'apply' AND state = 'unknown'""",
                           (principal.user_id, incident_id, station_id, relay)).rowcount
    if changed != 1:
        raise _refuse(conn, principal, audit_action, 409, "door_not_unknown", "רק דלת בתוצאה לא ידועה ניתנת לניסיון חוזר.")
    audit(conn, actor=principal, action=audit_action, decision="allowed", resource_type="door", resource_id=door.key, reason="explicit_new_attempt",
          details={"incident_id": incident_id, "earlier_outcome": "unknown", "earlier_code": d["code"], "earlier_attempts": d["attempts"], "earlier_at": d["last_at"],
                   **role_snapshot(conn, principal, basis)})
    return {"incident_id": incident_id, "door": door.key, "state": "pending"}


# ---------------------------------------------------------------- dispatch (the incident lane)

DISPATCH_INLINE = False  # tests: dispatch in the request's thread, deterministic

# DW-03 (Fable review 3): a hung engine must not saturate a shared pool, and a call that was not sent by its deadline must never go out later.
# (1) every dispatch runs its doors on its OWN executor (up to LANE_MAX at once) - no shared pool a hung call of another dispatch could hold;
#     when the dispatcher stops waiting, every call that has not started is cancelled and nothing starts afterwards (`closed`);
# (2) right before each send the row is claimed `pending -> sent` in one write, only while the incident is still in the phase's states - a
#     door already settled, retried, aged or whose incident was released meanwhile is skipped, never sent late;
# (3) each engine call runs through `call_with_deadline`, the hard per-call deadline of the channel: the caller gets UNKNOWN `deadline` after
#     ENGINE_DEADLINE_S whatever the engine does, and the live transport must time out on its own sooner
#     (door_windows_engine.WiskeyEmergencyEngine.transport_timeout_s <= ENGINE_DEADLINE_S). INFLIGHT_MAX caps the calls alive in the process
#     (a hung call holds its slot until its thread ends); past it a door is not sent and is UNKNOWN `not_sent:lane_full` (normal retry plan).
LANE_MAX = 32
INFLIGHT_MAX = 64
DISPATCH_GRACE_S = 2  # the dispatcher's bound over the per-call deadline (the claim write before each send)
PHASE_STATES = {"apply": ("applying", "in_effect", "in_effect_partial"), "release": ("releasing",)}
_INFLIGHT = threading.BoundedSemaphore(INFLIGHT_MAX)


def call_with_deadline(fn: Any, deadline_s: float) -> dwe.DoorOutcome:
    """DW-03 (3): run one engine call on its own daemon thread and wait at most `deadline_s`. A call that has not answered is UNKNOWN
    `deadline` (never refused, never acknowledged); its late answer is discarded. An exception of the call is raised to the caller.

    WIN-ARX-RC4-DEADLINE-01: the ONE absolute end of the call is fixed here, BEFORE the daemon thread starts, and the call runs inside it
    (`wiskey_call_budget.until`) - the selection / connection wait, the metadata and database reads, the inner engine and its I/O all
    spend that same budget; nothing after it opens a fresh one. Once it is spent no new effect is started; an I/O already sent is not
    cancelled by this (its answer is simply not waited for)."""
    from . import wiskey_call_budget as budget

    slots = _INFLIGHT  # the call frees the slot it took, even when the module's cap was replaced meanwhile (a late hung call)
    if not slots.acquire(blocking=False):
        return dwe.DoorOutcome("unknown", "not_sent:lane_full")
    box: dict[str, Any] = {}
    done = threading.Event()
    end = budget.now() + float(deadline_s)  # fixed before dispatch: a late-starting thread never gets a deadline of its own

    def run() -> None:
        try:
            with budget.until(end):
                box["out"] = fn()
        except budget.DeadlineExpired:  # the budget was spent before an effect could start
            box["out"] = dwe.DoorOutcome("unknown", "end_to_end_deadline")
        except BaseException as exc:  # noqa: BLE001 - handed to the waiting caller
            box["exc"] = exc
        finally:
            slots.release()
            done.set()

    threading.Thread(target=run, name="door-emergency-call", daemon=True).start()
    if not done.wait(deadline_s):
        return dwe.DoorOutcome("unknown", "deadline")
    if "exc" in box:
        raise box["exc"]
    return box["out"]


def engine_for(row: sqlite3.Row, settings: Any) -> dwe.EmergencyEngine:
    """A drill NEVER gets the live engine (CR-039 8.8): the simulation only."""
    return dwe.DrillEngine() if row["drill"] else dwe.emergency_engine(settings)


def _claim(db: Database, incident_id: str, phase: str, station_id: str, relay: int) -> bool:
    """DW-03 (2): the stale-row guard, right before the send. True only when the incident is still in the phase's states AND this door's
    row was still `pending` (it is now `sent`). Any failure is False: nothing is sent, the row is aged later (`age_pending`)."""
    try:
        with db.connection() as conn:
            inc = conn.execute("SELECT state FROM door_emergency_incidents WHERE id = ?", (incident_id,)).fetchone()
            if inc is None or inc["state"] not in PHASE_STATES.get(phase, ()):
                return False
            return conn.execute("""UPDATE door_emergency_doors SET state = 'sent' WHERE incident_id = ? AND station_id = ? AND relay = ? AND phase = ?
                                   AND state = 'pending'""", (incident_id, station_id, relay, phase)).rowcount == 1
    except Exception:  # noqa: BLE001
        log.warning("door emergency: claim failed for %s/%s", incident_id, phase)
        return False


def dispatch(db: Database, settings: Any, incident_id: str, phase: str, confirmed_at: float | None = None) -> None:
    """Send the incident's pending door rows of `phase` (each once), up to LANE_MAX at a time on this dispatch's own executor, and settle the
    incident. Engine calls run with no database lock held. `confirmed_at` (monotonic) measures the latency evidence (CR-039 8.7)."""
    with db.connection(mode="read") as conn:
        row = incident_row(conn, incident_id)
        if row is None:
            return
        pending = conn.execute("SELECT station_id, relay, attempts FROM door_emergency_doors WHERE incident_id = ? AND phase = ? AND state = 'pending'",
                               (incident_id, phase)).fetchall()
    engine = engine_for(row, settings)
    t0 = confirmed_at if confirmed_at is not None else time.monotonic()
    sent_ms: list[int] = []
    deadline_s = ENGINE_DEADLINE_S
    closed = threading.Event()  # set when the dispatcher stops waiting: no call starts after it (DW-03 (1))

    def call(d: sqlite3.Row) -> dwe.DoorOutcome:
        if phase == "apply":
            return engine.apply(row["kind"], d["station_id"], d["relay"], f"{row['request_id']}:{d['station_id']}:{d['relay']}", row["reason"] or "")
        return engine.release(row["kind"], d["station_id"], d["relay"], f"{row['release_request_id'] or row['request_id']}:r:{d['station_id']}:{d['relay']}")

    def one(d: sqlite3.Row) -> tuple[str, int, dwe.DoorOutcome] | None:
        """One door: claimed right before the send (None = stale or too late: nothing was sent and the row is left as it is)."""
        if closed.is_set() or not _claim(db, incident_id, phase, d["station_id"], d["relay"]) or closed.is_set():
            return None
        sent_ms.append(int((time.monotonic() - t0) * 1000))
        try:
            out = call(d) if DISPATCH_INLINE else call_with_deadline(lambda: call(d), deadline_s)
        except dwe.EngineError as exc:
            out = dwe.DoorOutcome("unknown" if exc.kind == "unknown" else "refused", f"{exc.kind}:{exc.code}"[:64])
        except Exception as exc:  # noqa: BLE001 - a transport failure after sending is unknown, never "refused"
            out = dwe.DoorOutcome("unknown", type(exc).__name__[:64])
        return d["station_id"], d["relay"], out

    results: list[tuple[str, int, dwe.DoorOutcome]] = []
    if DISPATCH_INLINE:
        results = [r for r in (one(d) for d in pending) if r is not None]
    elif pending:
        ex = ThreadPoolExecutor(max_workers=max(1, min(len(pending), LANE_MAX)), thread_name_prefix="door-emergency")
        try:
            futs = [(d, ex.submit(one, d)) for d in pending]
            futures_wait([f for _, f in futs], timeout=deadline_s + DISPATCH_GRACE_S)
            closed.set()
            for d, fut in futs:
                if fut.done() and not fut.cancelled():
                    try:
                        r = fut.result()
                    except Exception:  # noqa: BLE001 - one() maps every engine failure; anything else is unknown
                        r = (d["station_id"], d["relay"], dwe.DoorOutcome("unknown", "dispatch_error"))
                    if r is not None:
                        results.append(r)
                else:  # E-03 / DW-03: UNKNOWN at the deadline; a call that had not started never starts
                    fut.cancel()
                    results.append((d["station_id"], d["relay"], dwe.DoorOutcome("unknown", "deadline")))
        finally:
            ex.shutdown(wait=False, cancel_futures=True)
    _settle(db, settings, row, phase, results, sent_ms, first_dispatch=confirmed_at is not None, engine=engine)


def v2_new_attempts(engine: Any) -> bool:
    """WKR5-295 unit E: True only for an engine that turns every retry into a NEW wiskey-emergency-event.v2 attempt (a new Request and
    operation on the same event fence, `retry_of` = the UNKNOWN attempt; a live attempt is never retried; a durable release wins) -
    `wiskey_emergency_direct.DirectEmergencyEngine`. The owner approved developing that new OPEN attempt after UNKNOWN (hand-off R5 unit E);
    it does not need DW09_OPEN_RETRY_AFTER_UNKNOWN, which describes the OTHER retry: the same request_id resent (v1)."""
    return getattr(engine, "new_request_per_attempt", False) is True and getattr(engine, "simulated", True) is False


def _live_engine_v2() -> bool:
    try:
        return v2_new_attempts(dwe.emergency_engine(None))
    except Exception:  # noqa: BLE001 - an engine that cannot be built is not a v2 engine
        return False


def _retryable(row: sqlite3.Row, phase: str, engine: Any = None) -> bool:
    """Which unknown outcomes may be retried (bounded): a LOCK apply (the close direction). An OPEN apply (E-1) only while
    DW09_OPEN_RETRY_AFTER_UNKNOWN is True - OFF until the four WisKey DW-09 conditions are proven - OR (WKR5-295) when the engine is the
    v2 engine whose every retry is a new attempt on the same fence (`v2_new_attempts`).
    Never a release (SMALLFIX-SAFETY-2580, owner answer to FIX-WA3-2572 Q3: no automatic retry of a physical action - the planned retry of
    an OPEN's release never ran anyway, `_recount` leaves `releasing` at the first settle; an UNKNOWN release stays UNKNOWN and the
    operator uses "release again"). A LOCK's release was never retried (it re-activates schedules)."""
    # E-04 (Fable review 2, owner decision 2026-10-21 option C: "in an emergency we always open"): the E-1 retry is bounded (3 attempts, 10 s apart) and EVERY
    # attempt carries the SAME per-door request_id. Owner decision 2026-10-23 (WisKey DW-09): that retry stays OFF until WisKey's de-duplication, hold,
    # release-beats-stale-apply and duplicate contract are proven jointly (see DW09_OPEN_RETRY_AFTER_UNKNOWN). With the v2 engine the dispatcher's
    # per-door request_id is only the event key: the engine sends a fresh Request/op with retry_of, never the same request again.
    if phase == "apply":
        if row["kind"] != "open" or DW09_OPEN_RETRY_AFTER_UNKNOWN is True:
            return True
        return v2_new_attempts(engine) if engine is not None else _live_engine_v2()
    return False


def _settle(db: Database, settings: Any, row: sqlite3.Row, phase: str, results: list[tuple[str, int, dwe.DoorOutcome]], sent_ms: list[int],
            *, first_dispatch: bool, engine: Any = None) -> None:
    now = now_utc()
    at = dw.iso(now)
    with db.connection() as conn:
        for station_id, relay, out in results:
            door_row = conn.execute("SELECT attempts, attempt_by FROM door_emergency_doors WHERE incident_id = ? AND station_id = ? AND relay = ? AND phase = ?",
                                    (row["id"], station_id, relay, phase)).fetchone()
            attempts = door_row["attempts"] + 1
            retry = out.state == "unknown" and attempts < MAX_ATTEMPTS and _retryable(row, phase, engine) and not row["drill"]
            conn.execute("""UPDATE door_emergency_doors SET state = ?, code = ?, attempts = ?, last_at = ?, next_at = ?, settled_at = ?
                            WHERE incident_id = ? AND station_id = ? AND relay = ? AND phase = ?""",
                         (out.state, out.code or None, attempts, at, dw.iso(now + dt.timedelta(seconds=RETRY_GAP_S)) if retry else None,
                          None if retry else at, row["id"], station_id, relay, phase))
            audit(conn, actor=None, action="door.emergency.door_result", decision="allowed" if out.state == "acknowledged" else "failed",
                  resource_type="door", resource_id=dw.door_key(station_id, relay), reason=out.state,
                  details={"incident_id": row["id"], "phase": phase, "kind": row["kind"], "attempt": attempts, "code": out.code or None,
                           "drill": bool(row["drill"]), "retry_planned": retry,
                           # FIX-WA3-2572: in whose name the attempt went (an explicit new attempt's person; otherwise the starter / the releaser)
                           "acting_for": ((door_row["attempt_by"] or row["requested_by"]) if phase == "apply" else row["released_by"])})
        if first_dispatch and sent_ms and phase == "apply":
            conn.execute("UPDATE door_emergency_incidents SET first_sent_ms = ?, last_sent_ms = ? WHERE id = ?", (min(sent_ms), max(sent_ms), row["id"]))
        _recount(conn, row["id"], phase)
    if phase == "release" and not row["drill"]:
        with db.connection() as conn:
            if incident_row(conn, row["id"])["state"] in ("released", "released_partial"):
                # the doors of this incident AND of a LOCK it superseded in one step (OPEN over LOCK): their programs are re-activated by
                # the next compile (CR-039 8.2), never immediately
                ids = [row["id"], *[r["id"] for r in conn.execute("SELECT id FROM door_emergency_incidents WHERE superseded_by = ?", (row["id"],))]]
                for iid in ids:
                    for d in conn.execute("SELECT station_id, relay FROM door_emergency_doors WHERE incident_id = ? AND phase = 'apply'", (iid,)).fetchall():
                        dw.clear_pause(conn, d["station_id"], d["relay"])
        dw.WORKER.wake()


NOT_SENT_PREFIX = "not_sent:"  # an UNKNOWN outcome whose command never left Arx (`not_sent:lane_full`, `not_sent:deadline`)


def _nothing_released(rows: list[sqlite3.Row]) -> bool:
    """SMALLFIX-SAFETY-2580 (FIX-SA5-2573 Q3 = a): every release row ended UNKNOWN and none of their commands was sent."""
    return bool(rows) and all(r["state"] == "unknown" and (r["code"] or "").startswith(NOT_SENT_PREFIX) for r in rows)


def _release_failed(conn: sqlite3.Connection, row: sqlite3.Row, rows: list[sqlite3.Row]) -> None:
    """SMALLFIX-SAFETY-2580 (FIX-SA5-2573 Q3 = a): a release that sent nothing released nothing - the incident goes back to in effect (its
    apply result: whole or partial), the doors' programs stay paused, no "ended" notification; audited `door.emergency.release_failed`
    and the managers get the alert "release failed". Never retried; the release rows stay UNKNOWN until a person releases again."""
    apply_rows = conn.execute("SELECT state FROM door_emergency_doors WHERE incident_id = ? AND phase = 'apply'", (row["id"],)).fetchall()
    back = "in_effect" if apply_rows and all(r["state"] == "acknowledged" for r in apply_rows) else "in_effect_partial"
    if conn.execute("UPDATE door_emergency_incidents SET state = ? WHERE id = ? AND state = 'releasing'", (back, row["id"])).rowcount != 1:
        return
    audit(conn, actor=None, action="door.emergency.release_failed", decision="failed", resource_type="door_emergency", resource_id=row["id"],
          reason="not_sent", details={"kind": row["kind"], "doors": len(rows), "state": back, "request_id": row["release_request_id"],
                                      "released_by": row["released_by"], "drill": bool(row["drill"]),
                                      "codes": sorted({r["code"] for r in rows if r["code"]})})
    _notify_release_failed(conn, row["id"])


def _recount(conn: sqlite3.Connection, incident_id: str, phase: str) -> None:
    row = incident_row(conn, incident_id)
    rows = conn.execute("SELECT state, code FROM door_emergency_doors WHERE incident_id = ? AND phase = ?", (incident_id, phase)).fetchall()
    ok = sum(1 for r in rows if r["state"] == "acknowledged")
    failed = sum(1 for r in rows if r["state"] == "refused")
    unknown = sum(1 for r in rows if r["state"] == "unknown")
    open_rows = sum(1 for r in rows if r["state"] in ("pending", "sent"))
    retry_left = conn.execute("SELECT COUNT(*) FROM door_emergency_doors WHERE incident_id = ? AND phase = ? AND next_at IS NOT NULL", (incident_id, phase)).fetchone()[0]
    if phase == "apply":
        conn.execute("UPDATE door_emergency_incidents SET doors_ok = ?, doors_failed = ?, doors_unknown = ? WHERE id = ?", (ok, failed, unknown, incident_id))
        if row["state"] in ("applying", "in_effect", "in_effect_partial") and not open_rows:
            new = "in_effect" if ok == len(rows) else "in_effect_partial"  # a door acknowledged on a retry turns a partial result whole
            conn.execute("UPDATE door_emergency_incidents SET state = ? WHERE id = ? AND state IN ('applying','in_effect','in_effect_partial')", (new, incident_id))
            if new == "in_effect_partial" and not retry_left:
                _notify_partial(conn, incident_id)  # once the bounded retries are spent (the dedupe key folds a repeat)
    elif row["state"] == "releasing" and not open_rows:
        if not row["superseded_by"] and _nothing_released(rows):  # an OPEN's step over a LOCK keeps its own rule (the OPEN went out)
            _release_failed(conn, row, rows)
            return
        new = "released" if ok == len(rows) else "released_partial"
        conn.execute("UPDATE door_emergency_incidents SET state = ? WHERE id = ? AND state = 'releasing'", (new, incident_id))
        _notify_released(conn, incident_id)


def age_pending(db: Database, now: dt.datetime) -> int:
    """E-03: a door row still `pending` PENDING_MAX_S after its phase began (a dispatch that died, a thread lost with a restart) becomes UNKNOWN with the
    code `deadline`, so the incident settles (partial headline, notification) instead of waiting for ever. The retry plan is the normal one.
    SMALLFIX-SAFETY-2580: a RELEASE row still `pending` was never claimed, so its command was never sent - code `not_sent:deadline`."""
    cutoff = dw.iso(now - dt.timedelta(seconds=PENDING_MAX_S))
    n = 0
    with db.connection() as conn:
        rows = conn.execute("""SELECT d.incident_id, d.station_id, d.relay, d.phase, d.state, d.attempts, i.kind, i.drill FROM door_emergency_doors d
                               JOIN door_emergency_incidents i ON i.id = d.incident_id
                               WHERE d.state IN ('pending','sent') AND d.next_at IS NULL
                                 AND ((d.phase = 'apply' AND i.requested_at < ? AND i.state IN ('applying','in_effect','in_effect_partial'))
                                   OR (d.phase = 'release' AND i.released_at < ? AND i.state = 'releasing'))""", (cutoff, cutoff)).fetchall()
        for r in rows:
            attempts = r["attempts"] + 1
            retry = attempts < MAX_ATTEMPTS and _retryable(r, r["phase"]) and not r["drill"]
            code = NOT_SENT_PREFIX + "deadline" if r["phase"] == "release" and r["state"] == "pending" else "deadline"
            conn.execute("""UPDATE door_emergency_doors SET state = 'unknown', code = ?, attempts = ?, last_at = ?, next_at = ?, settled_at = ?
                            WHERE incident_id = ? AND station_id = ? AND relay = ? AND phase = ?""",
                         (code, attempts, dw.iso(now), dw.iso(now + dt.timedelta(seconds=RETRY_GAP_S)) if retry else None, None if retry else dw.iso(now),
                          r["incident_id"], r["station_id"], r["relay"], r["phase"]))
            audit(conn, actor=None, action="door.emergency.door_result", decision="failed", resource_type="door", resource_id=dw.door_key(r["station_id"], r["relay"]),
                  reason="unknown", details={"incident_id": r["incident_id"], "phase": r["phase"], "code": code, "attempt": attempts, "retry_planned": retry})
            _recount(conn, r["incident_id"], r["phase"])
            n += 1
    return n


def retry_tick(db: Database, settings: Any, now: dt.datetime) -> int:
    """The bounded retries of unknown APPLY outcomes (10 s apart, three attempts at most). Called by the door-windows worker. A release is
    never retried (SMALLFIX-SAFETY-2580: its branch here never ran and was removed; `_retryable` plans none)."""
    age_pending(db, now)
    with db.connection(mode="read") as conn:
        due = conn.execute("""SELECT d.incident_id, d.phase FROM door_emergency_doors d JOIN door_emergency_incidents i ON i.id = d.incident_id
                              WHERE d.state = 'unknown' AND d.next_at IS NOT NULL AND d.next_at <= ? AND i.drill = 0
                                AND d.phase = 'apply' AND i.state IN ('applying','in_effect','in_effect_partial')
                              GROUP BY d.incident_id, d.phase""",
                           (dw.iso(now),)).fetchall()
    for r in due:
        with db.connection() as conn:
            conn.execute("""UPDATE door_emergency_doors SET state = 'pending', next_at = NULL WHERE incident_id = ? AND phase = ? AND state = 'unknown'
                            AND next_at IS NOT NULL AND next_at <= ?""", (r["incident_id"], r["phase"], dw.iso(now)))
        dispatch(db, settings, r["incident_id"], r["phase"])
    return len(due)


def submit(db: Database, settings: Any, incident_id: str, phase: str) -> None:
    """After the commit: dispatch now (tests) or on the incident lane."""
    confirmed_at = time.monotonic()

    def run() -> None:
        if phase == "apply":
            with db.connection(mode="read") as conn:
                sup = [r["id"] for r in conn.execute("SELECT id FROM door_emergency_incidents WHERE superseded_by = ? AND state = 'releasing'", (incident_id,))]
            for sid in sup:  # E-02: evacuation beats lockdown, but the engine is told to end the LOCK first (one attempt; the OPEN goes out whatever the answer)
                dispatch(db, settings, sid, "release")
        dispatch(db, settings, incident_id, phase, confirmed_at)

    if DISPATCH_INLINE:
        run()
    else:
        threading.Thread(target=run, name="door-emergency-dispatch", daemon=True).start()


# ---------------------------------------------------------------- notifications

def _params(conn: sqlite3.Connection, row: sqlite3.Row) -> dict[str, Any]:
    return {"kind": KIND_HE.get(row["kind"], row["kind"]), "scope": scope_name(conn, row["scope_type"], row["scope_id"]), "count": row["doors_total"]}


def _notify_started(conn: sqlite3.Connection, incident_id: str) -> None:
    from . import notify

    row = incident_row(conn, incident_id)
    source = "door.emergency.drill" if row["drill"] else "door.emergency.started"
    notify.emit(conn, notify.Signal(source, "door", f"emergency:{incident_id}", dedupe_key=f"{source}:{incident_id}", params=_params(conn, row),
                                    origin={"incident_id": incident_id}, initiator_user_id=row["requested_by"]))


def _notify_partial(conn: sqlite3.Connection, incident_id: str) -> None:
    from . import notify

    row = incident_row(conn, incident_id)
    if row["drill"]:
        return
    notify.emit(conn, notify.Signal("door.emergency.partial", "door", f"emergency:{incident_id}", dedupe_key=f"door.emergency.partial:{incident_id}",
                                    params={**_params(conn, row), "failed": row["doors_failed"] + row["doors_unknown"]}, origin={"incident_id": incident_id}))


def _notify_released(conn: sqlite3.Connection, incident_id: str) -> None:
    from . import notify

    row = incident_row(conn, incident_id)
    if row["drill"]:
        return
    for source in ("door.emergency.started", "door.emergency.partial", "door.emergency.release_failed"):
        notify.emit(conn, notify.Signal(source, "door", f"emergency:{incident_id}", dedupe_key=f"{source}:{incident_id}", resolve=True))
    notify.emit(conn, notify.Signal("door.emergency.released", "door", f"emergency:{incident_id}", dedupe_key=f"door.emergency.released:{incident_id}",
                                    params=_params(conn, row), origin={"incident_id": incident_id}))


def _notify_release_failed(conn: sqlite3.Connection, incident_id: str) -> None:
    """SMALLFIX-SAFETY-2580: the managers' alert "release failed - the emergency is still in effect" (resolved by the incident's release)."""
    from . import notify

    row = incident_row(conn, incident_id)
    if row["drill"]:
        return
    notify.emit(conn, notify.Signal("door.emergency.release_failed", "door", f"emergency:{incident_id}",
                                    dedupe_key=f"door.emergency.release_failed:{incident_id}", params=_params(conn, row),
                                    origin={"incident_id": incident_id}))


def cancel_capture_leases(db: Database, incident_id: str) -> int:
    """CAPEMERGENCY-295: after a real emergency OPEN - and since CAPEMERGENCY2-295 also a real LOCK (`lock_secure`, trigger T10) - is
    committed and submitted, every live door-station card-capture lease is revoked with the reason `emergency`
    (capture_lease.on_emergency_open: behind the capture flags, idempotent per incident, audited). A drill never reaches it. Never
    raises - a failure here never blocks or undoes the door action. Returns the lease triggers queued."""
    try:
        from . import capture_lease as cl

        with db.connection() as conn:
            row = incident_row(conn, incident_id)
            if row is None or row["drill"] or row["kind"] not in cl.EMERGENCY_KINDS:
                return 0
            return cl.on_emergency_open(conn, incident_id, row["kind"])
    except Exception:  # noqa: BLE001 - the open has already gone out; the lease route reconciles on its own
        log.exception("door emergency: the capture-lease cancel for incident %s failed", incident_id)
        return 0


def pause_windows_for_lock(db: Database, settings: Any, incident_id: str) -> None:
    """A LOCK also pauses every Arx program of its doors (until the release): the close direction, through the window engine."""
    with db.connection(mode="read") as conn:
        row = incident_row(conn, incident_id)
        if row is None or row["drill"] or row["kind"] != "lock_secure":
            return
        doors_ = conn.execute("SELECT station_id, relay FROM door_emergency_doors WHERE incident_id = ? AND phase = 'apply'", (incident_id,)).fetchall()
    for d in doors_:
        with db.connection(mode="read") as conn:  # EMERGENCY-UNLOCK-FIRST-2870: an OPEN may come in the middle; a cancelled LOCK pauses no further door
            if incident_row(conn, incident_id)["state"] not in PHASE_STATES["apply"]:
                return
        # the one exception to "a program a person made is never touched" (CR-039 8.2 / 19.3): a LOCK pauses a foreign program too, audited with
        # the incident, and never re-activates it - the door is listed until the person who made it enables it again in the intercom window
        dw.pause_door(db, settings, d["station_id"], d["relay"], None, why="emergency_lock", allow_foreign=True, incident_id=incident_id)


register_reset(__name__, ("_PREPARE",), reset_rate)  # CR-BE-COMPLEXITY-B-2450: module-level tables (tests/test_singletons_registered.py)
