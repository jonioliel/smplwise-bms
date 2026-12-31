"""NOTIFWA: the `whatsapp` notification channel - a notification the administrator's source policy routes to WhatsApp reaches the
recipient user's own phone number through the WhatsApp infrastructure of the tickets module (docs/changes/NOTIFWA-WHATSAPP-CHANNEL.md).

It plugs into the unchanged channel interface of services/notify_channels.py (plan in the READ phase, no I/O; send outside every lock)
and REUSES, by their public functions, what the tickets module already built - nothing of theirs is edited:
- the account: the use `notifications.whatsapp` joins the installation's account mapping (services/messaging_runtime.register_uses;
  Settings › ערוץ ההודעות picks the number) and is resolved at SEND time (a moved use applies to the next send);
- the adapter: services/tickets/channel_whatsapp.WhatsAppChannel (only `whatsapp.send_message`, `account` always sent, the outcome
  classification sent / refused / not_sent / unknown, no number or text in a log line);
- the pacing: messaging_accounts.PacingGate over the shared send ledger (`messaging_send_ledger`): ONE budget per number, shared with
  the ticket messages, the recipient keyed by HMAC under `k_messaging` (never the number);
- the text hygiene: channel.one_line (Cc / Cf stripped, one line, capped) and phone_digits.

The channel's OWN parts: the master switch (settings key `notify.whatsapp`, OFF by default, never exported or restored by a project
backup), the number resolver (an interface; today the tickets contact directory row of an Arx user), consent and the user's own
opt-out, code-owned message texts in he / ar / ru / en, de-duplication, a per-user hourly cap, the worker thread with its hold /
retry heap, and content-free audit rows.

Nothing here logs, audits or stores a phone number or a message text. The delivery log shows `····NN` (last two digits).
"""
from __future__ import annotations

import datetime as dt
import heapq
import hmac
import json
import logging
import os
import queue
import re
import sqlite3
import threading
import time
import unicodedata
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Protocol

from ..audit import audit
from ..db import now_iso
from . import messaging_accounts as ma
from . import messaging_runtime as mr
from . import notify
from .delayed_worker import DelayedWorker
from .notify_channels import Channel, Dispatch, Target, record_outcome, register
from .notify_policy import passes_quiet, still_on
from .notify_visibility import Reach, principal_of
from .tickets.channel import LANGS, NOT_SENT, REFUSED, SENT, UNKNOWN, AccountRef, OutboundMessage, Recipient, SendResult, one_line, phone_digits
from .tickets.channel_whatsapp import TransportReply, WhatsAppChannel
from .timeutil import iso_utc, zone
from ..test_reset import register_reset

log = logging.getLogger("smplwise.notify.whatsapp")

CHANNEL = "whatsapp"
USE_KEY = "notifications.whatsapp"
WAITING_SHOWN_S = 2 * 3600                       # a critical alert that waits longer is shown in Settings (`waiting_alerts`)
DANGER_KEY, = ma.DANGER_USES                    # WA-DANGER-LIMIT-2820: the ledger's use of a critical alert; the account is that of USE_KEY
STICKER_KEY, = ma.STICKER_USES                  # STICKER-RING-CAP-2830: the same, of a critical alert about reports of a sticker
STICKER_PCT = 20                                # their share of the hourly and the daily budget of the number
MODULE = "notifications"
SETTING_KEY = "notify.whatsapp"
OPT_IN_PREF = "notify.whatsapp.opt_in"        # user_prefs row of the user's OWN opt-in: {"h": HMAC of the number they confirmed} (review F1)

DEFAULT_CONFIG = {"enabled": False, "per_user_hour": 4, "dedupe_min": 30, "budget_pct": 50, "budget_critical_pct": 80, "detail": "type_place", "people": None}
# WHATSAPP-WHO-GETS-2870: `people` = who receives here, by user id; None = everybody who confirmed their number. A stored list never turns into
# "everybody" by itself: people who were deleted or switched off only drop out of it.
# dedupe_min has a floor (review F4: no 0); budget_* = the share of the ACCOUNT's hourly / daily budget notifications may use (review F3:
# alerts never starve ticket messages or verification codes; owner to confirm the 50 / 80 defaults)
RANGES = {"per_user_hour": (1, 30), "dedupe_min": (5, 1440), "budget_pct": (10, 90), "budget_critical_pct": (10, 90)}  # re-review R4: never more than 90 %
# review F9: WhatsApp has its OWN detail level, never the alert body (a chat history is kept on the phone, in its backups and in the add-on)
DETAIL_LEVELS = ("generic", "type_place")

RETRY_DELAYS_S = (60.0, 300.0, 900.0)         # a `not_sent` is tried again three times, then it fails
DOWN_RECHECK_S = 60.0                         # a disconnected account is looked at again after this long
MAX_HOLD_S = 600.0                            # pacing may hold a message this long ...
MAX_HOLD_URGENT_S = 1800.0                    # ... a critical one or an escalation this long; then `rate_limited`
QUEUE_MAX = 200
HEAP_MAX = 500                                # jobs waiting in memory (review F10); beyond it a new job fails `unavailable`
ORPHAN_GRACE_S = 120.0
TEST_PER_HOUR = 3                             # POST /notify/whatsapp/test per user (plus the account's own 5 / hour)
TEXT_MAX = 700
URGENT = ("critical",)


# ---------------------------------------------------------------- configuration (the master switch)

def load_config(conn: sqlite3.Connection) -> dict[str, Any]:
    """The channel settings; a missing or corrupt value reads as the defaults (switched OFF - fail closed)."""
    row = conn.execute("SELECT value FROM settings WHERE key = ?", (SETTING_KEY,)).fetchone()
    try:
        raw = json.loads(row[0]) if row else {}
    except (ValueError, TypeError):
        raw = {}
    raw = raw if isinstance(raw, dict) else {}
    out: dict[str, Any] = {"enabled": raw.get("enabled") is True}
    fixed: list[str] = []  # re-review R5: a stored value outside the rules is corrected VISIBLY (`normalized`), never silently reset
    for k, (lo, hi) in RANGES.items():
        v = raw.get(k)
        if k not in raw:
            out[k] = DEFAULT_CONFIG[k]
        elif isinstance(v, int) and not isinstance(v, bool):
            out[k] = min(hi, max(lo, v))
            if out[k] != v:
                fixed.append(k)
        else:
            out[k] = DEFAULT_CONFIG[k]
            fixed.append(k)
    out["detail"] = raw.get("detail") if raw.get("detail") in DETAIL_LEVELS else DEFAULT_CONFIG["detail"]
    if "detail" in raw and raw.get("detail") not in DETAIL_LEVELS:
        fixed.append("detail")
    people = raw.get("people")
    out["people"] = people if people is None or (isinstance(people, list) and all(isinstance(u, str) for u in people)) else []  # unreadable: nobody, not everybody
    if out["people"] is not people:
        fixed.append("people")
    if out["budget_critical_pct"] < out["budget_pct"]:
        out["budget_critical_pct"] = out["budget_pct"]
        fixed.append("budget_critical_pct")
    out["normalized"] = sorted(set(fixed))
    out["revision"] = raw.get("revision") if isinstance(raw.get("revision"), int) and not isinstance(raw.get("revision"), bool) else 0
    return out


class ConfigInvalid(ValueError):
    def __init__(self, code: str, message: str, status: int = 422, details: dict[str, Any] | None = None) -> None:
        super().__init__(code)
        self.code, self.message, self.status, self.details = code, message, status, details or {}


def chosen(cfg: dict[str, Any], user_id: str) -> bool:
    """May this person receive here at all? The number and their own consent are asked apart."""
    return cfg["people"] is None or user_id in cfg["people"]


def known_active(conn: sqlite3.Connection) -> set[str]:
    return {r[0] for r in conn.execute("SELECT id FROM users WHERE active = 1 AND deleted_at IS NULL").fetchall()}


def _new_people(conn: sqlite3.Connection, stored: list[str] | None, body: dict[str, Any]) -> list[str] | None:
    """The choice to store. With `people_was`, what the form was opened with, the changes of two administrators both hold (services/shared_edit.py)."""
    from .shared_edit import merge

    for key in ("people", "people_was"):
        v = body.get(key)
        if v is not None and not (isinstance(v, list) and all(isinstance(u, str) for u in v)):
            raise ConfigInvalid("validation", "רשימת האנשים לא תקינה.", details={"field": key})
    active, new = known_active(conn), body["people"]
    if new is not None and not new:
        raise ConfigInvalid("validation", "יש לבחור לפחות אדם אחד.", details={"field": "people"})
    if new is not None and "people_was" not in body and not active.issuperset(new):
        raise ConfigInvalid("validation", "רשימת האנשים לא תקינה.", details={"field": "people"})
    if "people_was" in body:
        now = stored and [u for u in stored if u in active]  # as the form shows it: whoever was deleted or switched off is not in it
        new = merge({"people": now}, {"people": body["people_was"]}, {"people": new}, lists=("people",), empty_is_all=("people",))["people"]
        if new is not None and not (new := [u for u in new if u in active]):
            raise ConfigInvalid("validation", "יש לבחור לפחות אדם אחד.", details={"field": "people"})
    return new if new is None else list(dict.fromkeys([*new, *(u for u in stored or () if u not in active)]))  # not in the form, so not taken off by it


def update_config(conn: sqlite3.Connection, body: Any, expected_revision: int | None) -> tuple[dict[str, Any], list[str]]:
    """Validate and store a PUT body; returns (stored config, changed field names). Raises ConfigInvalid."""
    if not isinstance(body, dict):
        raise ConfigInvalid("validation", "גוף הבקשה לא תקין.")
    cur = load_config(conn)
    merged = "people_was" in body and set(body) <= {"people", "people_was", "revision", "base_revision"}  # only the people, over what is stored now
    if expected_revision is not None and expected_revision != cur["revision"] and not merged:
        raise ConfigInvalid("settings_conflict", "ההגדרות השתנו בינתיים; טען מחדש.", 412, {"current_revision": cur["revision"], "sent_revision": expected_revision})
    unknown = sorted(set(body) - {*DEFAULT_CONFIG, "people_was", "revision", "base_revision"})
    if unknown:
        raise ConfigInvalid("validation", "שדה לא מוכר.", details={"fields": unknown})
    new = {k: cur[k] for k in DEFAULT_CONFIG}
    cur = {**cur, **{k: None for k in cur.get("normalized", [])}}  # a corrected value counts as changed when the PUT stores it
    if "enabled" in body:
        if not isinstance(body["enabled"], bool):
            raise ConfigInvalid("validation", "הערך חייב להיות כן/לא.", details={"field": "enabled"})
        new["enabled"] = body["enabled"]
    for k, (lo, hi) in RANGES.items():
        if k in body:
            v = body[k]
            if isinstance(v, bool) or not isinstance(v, int) or not lo <= v <= hi:
                raise ConfigInvalid("validation", "ערך מספרי מחוץ לטווח.", details={"field": k, "min": lo, "max": hi})
            new[k] = v
    if "detail" in body:
        if body["detail"] not in DETAIL_LEVELS:
            raise ConfigInvalid("validation", "רמת פירוט לא מוכרת.", details={"field": "detail", "allowed": list(DETAIL_LEVELS)})
        new["detail"] = body["detail"]
    if "people" in body:
        new["people"] = _new_people(conn, new["people"], body)
    if new["budget_critical_pct"] < new["budget_pct"]:
        raise ConfigInvalid("validation", "התקציב לקריטי לא יכול להיות קטן מהתקציב הרגיל.", details={"field": "budget_critical_pct"})
    changed = sorted(k for k in new if new[k] != cur[k])
    stored = {**new, "revision": cur["revision"] + 1}
    conn.execute("INSERT INTO settings(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", (SETTING_KEY, json.dumps(stored)))
    return load_config(conn), changed


# ---------------------------------------------------------------- the number resolver (the interface TKSTAFF1 plugs into)

@dataclass(frozen=True)
class ResolvedNumber:
    """A user's WhatsApp number as one resolver found it. `digits` is the `ha-whatsapp` target form (country code + number); it is
    never logged, audited or shown (repr hides it)."""

    digits: str = field(repr=False)
    lang: str = "he"
    source: str = ""                 # which resolver found it: "directory" today, "profile" with TKSTAFF1
    consent: str = "granted"         # granted | declined. A resolver's own record can only DECLINE; `resolve_number` grants only with the user's own
                                     # opt-in for exactly this number (review F1)


class NumberResolver(Protocol):
    """Find the WhatsApp number of an Arx user. Called on the planning connection (read only) and again before every send; must be
    cheap, must not write, must not call out. Return None when this resolver knows no number for the user."""

    name: str

    def resolve(self, conn: sqlite3.Connection, user_id: str) -> ResolvedNumber | None: ...


class DirectoryResolver:
    """The tickets contact directory: the active, not erased row whose `user_id` is the Arx user, with a valid number. Consent follows
    the tickets module's rule: the contact is messaged on WhatsApp only when WhatsApp is its preferred channel."""

    name = "directory"

    def resolve(self, conn: sqlite3.Connection, user_id: str) -> ResolvedNumber | None:
        try:
            r = conn.execute("SELECT phone_e164, lang, preferred_channel FROM ticket_contacts WHERE user_id = ? AND erased_at IS NULL AND active = 1 "
                             "ORDER BY updated_at DESC LIMIT 1", (user_id,)).fetchone()
        except sqlite3.Error:  # an installation without the tickets tables
            return None
        if r is None:
            return None
        digits = phone_digits(r["phone_e164"] or "")
        if digits is None:
            return None
        return ResolvedNumber(digits, r["lang"] if r["lang"] in LANGS else "he", self.name, "granted" if r["preferred_channel"] == "whatsapp" else "declined")


RESOLVERS: list[NumberResolver] = [DirectoryResolver()]


def register_resolver(resolver: NumberResolver, *, first: bool = False) -> None:
    """Add a resolver (once). `first=True` puts it before the existing ones (a staff profile number beats the directory)."""
    if any(r.name == resolver.name for r in RESOLVERS):
        return
    RESOLVERS.insert(0, resolver) if first else RESOLVERS.append(resolver)


_PROCESS_KEY = os.urandom(32)
_KEYS: dict[str, bytes] = {}
_KEY_BROKEN: set[str] = set()  # data directories whose `k_messaging` could not be read (second re-review B-4)


def _conn_data_dir(conn: sqlite3.Connection) -> Path:
    row = conn.execute("PRAGMA database_list").fetchone()
    return Path(str(row[2])).parent


def _consent_key(conn: sqlite3.Connection) -> bytes:
    """`k_messaging` of this installation (the file the ledger keys use), read once per data directory."""
    try:
        d = str(_conn_data_dir(conn))
    except sqlite3.Error:
        return _PROCESS_KEY
    if d not in _KEYS:
        try:
            _KEYS[d] = mr.messaging_key(Path(d)) or _PROCESS_KEY
        except Exception:  # noqa: BLE001 - a damaged key file: no stored opt-in can match, everyone reads as declined (fail closed)
            log.error("messaging key unreadable; whatsapp opt-ins cannot be verified")  # once per data directory (the key is cached)
            _KEYS[d] = _PROCESS_KEY
            _KEY_BROKEN.add(d)
    return _KEYS[d]


def key_unreadable(conn: sqlite3.Connection) -> bool:
    """Second re-review B-4: the installation's `k_messaging` could not be read - no opt-in can be verified (everyone reads as declined)
    and the number-change sweep must not tell anyone anything (an unknown key is not a changed number)."""
    _consent_key(conn)
    try:
        return str(_conn_data_dir(conn)) in _KEY_BROKEN
    except sqlite3.Error:
        return True


def number_hash(conn: sqlite3.Connection, digits: str) -> str:
    """HMAC of a number under `k_messaging`, domain-separated from the ledger's recipient key. Never the number itself."""
    return mr.recipient_key(_consent_key(conn), "notify-optin:" + digits)


def opt_in_hash(conn: sqlite3.Connection, user_id: str) -> str | None:
    try:
        r = conn.execute("SELECT value_json FROM user_prefs WHERE user_id = ? AND key = ?", (user_id, OPT_IN_PREF)).fetchone()
    except sqlite3.Error:
        return None
    try:
        v = json.loads(r[0]) if r else None
    except ValueError:
        return None
    h = v.get("h") if isinstance(v, dict) else None
    return h if isinstance(h, str) and len(h) == 64 else None


def set_opt_in(conn: sqlite3.Connection, user_id: str, digits: str | None) -> None:
    """The user's OWN act (only `PUT /me/notify-whatsapp` calls it, for the caller): store the HMAC of the number they saw, or clear it.
    TEMPREPORT-2310 S2: a withdrawal, or an opt-in for ANOTHER number, revokes every report link that was sent to the old number."""
    before = opt_in_hash(conn, user_id)
    after = number_hash(conn, digits) if digits else None
    if before is not None and (after is None or not hmac.compare_digest(before, after)):
        _revoke_sent_links(conn, user_id)
    if digits:
        conn.execute("INSERT INTO user_prefs(user_id, key, value_json, updated_at) VALUES (?,?,?,?) ON CONFLICT(user_id, key) DO UPDATE SET value_json = excluded.value_json, "
                     "updated_at = excluded.updated_at", (user_id, OPT_IN_PREF, json.dumps({"h": number_hash(conn, digits)}), now_iso()))
    else:
        conn.execute("DELETE FROM user_prefs WHERE user_id = ? AND key = ?", (user_id, OPT_IN_PREF))


def _revoke_sent_links(conn: sqlite3.Connection, user_id: str) -> int:
    """TEMPREPORT-2310 S2: the temporary report links that went to this user's WhatsApp number die (out_documents, reason `contact_changed`).
    Counted in an audit row; never a number."""
    from .tickets import out_documents

    n = out_documents.revoke_sent_to_user(conn, user_id, "contact_changed", dt.datetime.now(dt.timezone.utc))
    if n:
        audit(conn, actor=None, action="report.document.revoke_number", decision="allowed", resource_type="user", resource_id=user_id, details={"revoked": n})
    return n


def raw_number(conn: sqlite3.Connection, user_id: str) -> ResolvedNumber | None:
    """The first resolver's answer, before the user's own consent is applied."""
    for r in RESOLVERS:
        try:
            found = r.resolve(conn, user_id)
        except Exception:  # noqa: BLE001 - one broken resolver never stops the others (nothing about the user is logged)
            log.warning("whatsapp number resolver %s failed", getattr(r, "name", "?"))
            continue
        if found is not None:
            return found
    return None


def opted_in_for(conn: sqlite3.Connection, user_id: str, digits: str) -> bool:
    h = opt_in_hash(conn, user_id)
    return h is not None and hmac.compare_digest(h, number_hash(conn, digits))


def resolve_number(conn: sqlite3.Connection, user_id: str) -> ResolvedNumber | None:
    """The number a user's notifications may go to. `granted` ONLY when the user opted in themselves for exactly this number (review F1):
    the default is not opted in, and any change of the number (by whoever edits the directory row) reads as `declined` until the user
    confirms the new one. A resolver's own record may still decline (the contact's preferred channel is not WhatsApp)."""
    found = raw_number(conn, user_id)
    if found is None:
        return None
    granted = found.consent == "granted" and opted_in_for(conn, user_id, found.digits) and number_verified(conn, user_id, found.digits)
    return ResolvedNumber(found.digits, found.lang, found.source, "granted" if granted else "declined")


def number_verified(conn: sqlite3.Connection, user_id: str, digits: str) -> bool:
    """TKNOTIFOTP: while number verification is on (the installation's or the person's own switch, services/tickets/phone_verify.py),
    notifications go only to a number confirmed by the code sent to it. Off (the default): always True."""
    try:
        from .tickets import phone_verify
    except Exception:  # noqa: BLE001 - no tickets module: nothing to verify against
        return True
    try:
        return phone_verify.user_number_ok(conn, user_id, digits)
    except Exception:  # noqa: BLE001 - fail closed: a check that cannot run never grants
        log.warning("whatsapp number verification check failed")
        return False


def mask(digits: str) -> str:
    """Another person's number in a log row: the last two digits."""
    return f"····{digits[-2:]}" if digits else ""


def mask_own(digits: str) -> str:
    """The caller's OWN number (re-review R2): the last four digits, enough to recognise it."""
    return f"····{digits[-4:]}" if digits else ""


def confirm_token(conn: sqlite3.Connection, digits: str) -> str:
    """Re-review R2: an opaque token of the exact number the GET showed; the opt-in PUT must echo it (no number in it)."""
    return number_hash(conn, "confirm:" + digits)[:16]


NUMBER_CHANGED_SOURCE = "notify.whatsapp_number"


def number_change_sweep(db: Any) -> int:
    """Re-review R2: every user whose opt-in no longer matches the number resolved now (changed or removed by whoever edits the source)
    is told ONCE per change: an in-app notification (`notify.whatsapp_number`, by push / the phone app per its policy, never WhatsApp)
    and an audit row `notify.whatsapp.number_changed`. No digits anywhere. Returns how many users were told."""
    with db.connection(mode="read", label="notify.whatsapp.numbers") as conn:
        if key_unreadable(conn):
            return 0  # B-4: an unreadable key is "unknown", not "changed" - nobody is told (the settings answer warns the administrator)
        rows = conn.execute("SELECT user_id, value_json FROM user_prefs WHERE key = ?", (OPT_IN_PREF,)).fetchall()
        writes: list[tuple[str, str, dict[str, Any], str | None]] = []  # (user, the stored JSON as read, new value, marker to tell or None)
        for r in rows:
            try:
                v = json.loads(r["value_json"])
            except ValueError:
                continue
            if not isinstance(v, dict) or not isinstance(v.get("h"), str):
                continue
            found = raw_number(conn, r["user_id"])
            marker = number_hash(conn, found.digits) if found else "none"
            if found is not None and hmac.compare_digest(v["h"], marker):
                if "noticed" in v:  # B-3: back on the confirmed number - forget the told change, so a new change is told again
                    writes.append((r["user_id"], r["value_json"], {k: x for k, x in v.items() if k != "noticed"}, None))
                continue
            if v.get("noticed") == marker:
                continue  # this change was already told
            writes.append((r["user_id"], r["value_json"], {**v, "noticed": marker}, marker))
    told = 0
    for uid, old_json, new, marker in writes:
        with db.connection(label="notify.whatsapp.numbers") as conn:
            # B-2: compare-and-set on the value that was read - a fresh opt-in (or a withdrawal) in between is never overwritten
            changed = conn.execute("UPDATE user_prefs SET value_json = ?, updated_at = ? WHERE user_id = ? AND key = ? AND value_json = ?",
                                   (json.dumps(new), now_iso(), uid, OPT_IN_PREF, old_json)).rowcount
            if not changed or marker is None:
                continue
            _revoke_sent_links(conn, uid)  # TEMPREPORT-2310 S2: a report link sent to the old number dies with the change
            notify.emit_full(conn, notify.Signal(NUMBER_CHANGED_SOURCE, "session", uid, dedupe_key=f"{NUMBER_CHANGED_SOURCE}:{uid}:{marker[:12]}:{new_id_short()}",
                                                 initiator_user_id=uid, link="#/system/notifications", origin={"kind": "whatsapp_number"}))
            audit(conn, actor=None, action="notify.whatsapp.number_changed", decision="allowed", resource_type="user", resource_id=uid, details={"removed": marker == "none"})
            told += 1
    return told


def new_id_short() -> str:
    return os.urandom(4).hex()


# ---------------------------------------------------------------- the texts (code-owned; values cleaned, rendered once)

SEVERITY = {
    "he": {"info": "מידע", "alert": "התראה", "critical": "קריטי"},
    "ar": {"info": "معلومة", "alert": "تنبيه", "critical": "حرج"},
    "ru": {"info": "Информация", "alert": "Предупреждение", "critical": "Критично"},
    "en": {"info": "Info", "alert": "Alert", "critical": "Critical"},
}
# ar / ru: initial translations, need a native review
TEXTS = {
    "he": {"generic": "Arx: התראה חדשה. הפרטים בתוך Arx.", "generic_resolved": "Arx: התראה הסתיימה. הפרטים בתוך Arx.",
           "new": "Arx · {severity}", "renotify": "Arx · {severity} · עדכון", "escalate": "Arx · {severity} · עדיין לא אושר", "resolved": "Arx · הסתיים",
           "time": "בשעה {time}", "footer": "הודעה אוטומטית - אין להשיב.", "together": "Arx · {severity} · {n} התראות שהמתינו", "together_resolved": "Arx · {n} התראות הסתיימו", "more": "ועוד {n}. הפרטים בתוך Arx.", "test": "Arx: הודעת בדיקה. התראות בוואטסאפ יגיעו למספר הזה."},
    "ar": {"generic": "Arx: إشعار جديد. التفاصيل داخل Arx.", "generic_resolved": "Arx: انتهى إشعار. التفاصيل داخل Arx.",
           "new": "Arx · {severity}", "renotify": "Arx · {severity} · تحديث", "escalate": "Arx · {severity} · لم يتم التأكيد بعد", "resolved": "Arx · انتهى",
           "time": "الساعة {time}", "footer": "رسالة تلقائية - لا ترد عليها.", "together": "Arx · {severity} · إشعارات كانت في الانتظار: {n}", "together_resolved": "Arx · إشعارات انتهت: {n}", "more": "وغيرها: {n}. التفاصيل داخل Arx.", "test": "Arx: رسالة اختبار. ستصل إشعارات واتساب إلى هذا الرقم."},
    "ru": {"generic": "Arx: новое уведомление. Подробности в Arx.", "generic_resolved": "Arx: уведомление завершено. Подробности в Arx.",
           "new": "Arx · {severity}", "renotify": "Arx · {severity} · обновление", "escalate": "Arx · {severity} · ещё не подтверждено", "resolved": "Arx · завершено",
           "time": "в {time}", "footer": "Автоматическое сообщение - не отвечайте на него.", "together": "Arx · {severity} · ожидавшие уведомления: {n}", "together_resolved": "Arx · завершённые уведомления: {n}", "more": "И ещё: {n}. Подробности в Arx.", "test": "Arx: тестовое сообщение. Уведомления WhatsApp будут приходить на этот номер."},
    "en": {"generic": "Arx: new notification. Details in Arx.", "generic_resolved": "Arx: a notification ended. Details in Arx.",
           "new": "Arx · {severity}", "renotify": "Arx · {severity} · update", "escalate": "Arx · {severity} · not acknowledged yet", "resolved": "Arx · ended",
           "time": "at {time}", "footer": "Automatic message - do not reply.", "together": "Arx · {severity} · {n} notifications that waited", "together_resolved": "Arx · {n} notifications ended", "more": "And {n} more. Details in Arx.", "test": "Arx: test message. WhatsApp notifications will reach this number."},
}
# review F6: ANY link-looking token - a scheme, `www.`, an IPv4 address (with a port / path), or a dotted name whose last label starts with
# a letter (any TLD, also `.de`, `.dev`); a dotted identifier such as `ups.battery_level` is masked too (accepted)
_URL = re.compile(r"(?i)(?:\b[a-z][a-z0-9+.\-]{1,15}://\S*|\bwww\.\S*|\b\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?(?:/\S*)?"
                  r"|\b[\w\-]+(?:\.[\w\-]+)*\.[^\W\d_][\w\-]{0,62}(?::\d+)?(?:/\S*)?)")  # re-review R1: a TLD may start with ANY letter (IDN)
_MARKUP = re.compile(r"[*~`_]")
_QUOTE = re.compile(r"^[>\s]+")
_DOTS = re.compile(r"[\u3002\uff0e\uff61\u2024\ufe52\u0701\u0702]")  # ideographic / fullwidth / halfwidth / one-dot leader / small full stop


def clean(value: Any, limit: int) -> str:
    """A value placed into a message: one line, controls stripped, WhatsApp markup characters removed, every link-looking token
    replaced by `[…]`, capped. Never scanned again for placeholders (the texts are joined, not formatted, after this)."""
    text = one_line(value, limit * 2)  # Cc / Cf (zero-width, bidi) are gone here
    # re-review R1: normalise FIRST (fullwidth letters and dots fold to ASCII, ideographic dots become '.'), strip the markup, and only
    # then look for links - otherwise `evil*.com` is not a link when checked and becomes one when the `*` is removed
    text = unicodedata.normalize("NFKC", text)
    text = _DOTS.sub(".", text)
    text = one_line(text, limit * 2)  # NFKC can produce new separators; one line again
    text = _MARKUP.sub("", text)
    text = _QUOTE.sub("", text)  # a leading `>` would turn the line into a WhatsApp quote
    text = _URL.sub("[…]", text)
    return " ".join(text.split())[:limit]


def lang_of(lang: str | None) -> str:
    return lang if lang in TEXTS else "he"


def render(n: dict[str, Any], *, mode: str, level: str, lang: str, tz_name: str, now: dt.datetime) -> str:
    """The message of one notification for one recipient. `level`: `generic` carries no title, no place, no body; `type_place` the
    title, the place, the severity and the time; `full` also the body (kept for the renderer; the channel never asks for it - F9)."""
    t = TEXTS[lang_of(lang)]
    if level == "generic":
        return t["generic_resolved"] if mode == "resolved" else t["generic"]
    sev = SEVERITY[lang_of(lang)].get(n.get("severity") or "info", "")
    head = t.get(mode if mode in ("new", "renotify", "escalate", "resolved") else "new", t["new"]).replace("{severity}", sev)
    lines = [head, clean(n.get("title"), 80)]
    place = clean(n.get("place"), 80)
    if place:
        lines.append(place)
    if level == "full":
        body = clean(n.get("body"), 180)
        if body and body not in lines:
            lines.append(body)
    lines.append(t["time"].replace("{time}", now.astimezone(zone(tz_name)).strftime("%H:%M")))
    lines.append(t["footer"])
    return "\n".join(x for x in lines if x)[:TEXT_MAX]


def line_of(n: dict[str, Any], *, level: str, lang: str, tz_name: str, now: dt.datetime) -> str:
    """WA-DANGER-LIMIT-2820: one alert inside a joined message: the time, and by the detail level also the title and the place."""
    at = now.astimezone(zone(tz_name)).strftime("%H:%M")
    if level == "generic":
        return at
    return " · ".join(x for x in (at, clean(n.get("title"), 80), clean(n.get("place"), 80)) if x)


def together_text(jobs: list[Job], lang: str) -> str:
    """The one message of several critical alerts that waited, or of several that ended. Those that do not fit are counted."""
    t = TEXTS[lang_of(lang)]
    head = t["together_resolved" if jobs[0].mode == "resolved" else "together"].replace("{severity}", SEVERITY[lang_of(lang)]["critical"]).replace("{n}", str(len(jobs)))
    lines = [j.line for j in jobs]
    for shown in range(len(lines), -1, -1):
        more = [t["more"].replace("{n}", str(len(lines) - shown))] if shown < len(lines) else []
        text = "\n".join([head, *lines[:shown], *more, t["footer"]])
        if len(text) <= TEXT_MAX:
            break
    return text


# ---------------------------------------------------------------- the account use (Settings › ערוץ ההודעות)

def _uses(conn: sqlite3.Connection) -> tuple[ma.UseSpec, ...]:
    """The use is shown in Settings › ערוץ ההודעות while the channel's master switch is on (like a module's uses follow its switch);
    a mapping stored while it was off is kept and applies when it is switched on."""
    return (ma.UseSpec(USE_KEY, MODULE, "התראות המערכת", active=lambda: load_config(conn)["enabled"]),)


mr.register_uses(_uses)
mr.register_label_renderer(MODULE, lambda conn, text: text, lambda conn: "התראות")


# ---------------------------------------------------------------- transport (tests replace TRANSPORT)

TRANSPORT: Any = None


class _NotConfigured:
    def call(self, domain: str, service: str, data: dict[str, Any], *, return_response: bool, timeout: float) -> TransportReply:
        return TransportReply("not_configured")


def transport() -> Any:
    """The fake in tests; else the tickets module's HA service transport, built from the add-on settings it was configured with."""
    if TRANSPORT is not None:
        return TRANSPORT
    from .tickets.channel_whatsapp import HaServiceTransport
    from .tickets.messaging import RUNTIME

    if RUNTIME.transport is not None:  # a test that faked ha-whatsapp for the tickets module fakes it for this channel too
        return RUNTIME.transport
    return HaServiceTransport(RUNTIME.settings) if RUNTIME.settings is not None else _NotConfigured()


def _data_dir(db: Any) -> Path:
    return Path(db.path).parent


def _messaging_key(db: Any) -> bytes:
    try:
        return mr.messaging_key(_data_dir(db)) or b"\0" * 32
    except Exception:  # noqa: BLE001 - a damaged key file: the ledger key is still never a number
        log.error("messaging key unreadable; whatsapp notifications use a process key")
        return _PROCESS_KEY


# ---------------------------------------------------------------- the worker (its own thread: HA calls and pacing waits never block push)

@dataclass
class Job:
    delivery_id: str
    nid: str
    user_id: str
    digits: str = field(repr=False)
    text: str = field(repr=False)
    mode: str = "new"
    severity: str = "info"
    in_care: bool = False                  # SHIFT-ALERT-2820: an escalation that is wanted although somebody holds the alert
    attempt: int = 0                       # attempts already made
    created: float = field(default_factory=time.monotonic)
    down_since: float | None = None
    line: str = field(default="", repr=False)   # what it says inside a joined message
    lang: str = "he"
    sticker: bool = False                  # STICKER-RING-CAP-2830: about reports of a sticker, with an allowance of its own
    joined: list[Job] = field(default_factory=list, repr=False)  # WA-DANGER-LIMIT-2820: those that wait with it for one message

    @property
    def urgent(self) -> bool:
        return self.severity in URGENT or self.mode == "escalate"

    @property
    def danger(self) -> bool:
        return self.severity in URGENT and self.mode != "resolved"

    @property
    def group(self) -> tuple[str, bool, bool] | None:
        """Which waiting ones it joins: the critical alerts of a person, or the notices that critical alerts ended. None = it waits alone, and gives up."""
        return (self.digits, self.mode == "resolved", self.sticker) if self.severity in URGENT else None

    def all(self) -> list[Job]:
        return [self, *self.joined]

    def message(self) -> str:
        alerts = list({j.nid: j for j in self.all()}.values())  # one alert that waited twice (its reminder joined it) is said once
        return together_text(alerts, self.lang) if len(alerts) > 1 else alerts[0].text


_LIVE: set[str] = set()                    # delivery ids with a job alive in THIS process
_LOCK = threading.Lock()
_TEST_SENDS: dict[str, list[float]] = {}


class Worker(DelayedWorker):
    """The WhatsApp notification channel's own thread. The thread, the queue, the heap, `drain` and `stop` are
    services/delayed_worker.DelayedWorker (CR-SENDER-WORKER); a heap entry here is (due, priority, seq, job) - urgent first."""

    def __init__(self, db: Any) -> None:
        super().__init__(db, name="whatsapp-notify", queue_max=QUEUE_MAX, log=log, what="whatsapp notification")
        self.gate = ma.PacingGate(mr.DbSendLedger(db))
        self.together: dict[tuple[str, bool, bool], Job] = {}  # WA-DANGER-LIMIT-2820: Job.group -> the waiting job the next ones join (the worker's thread only)
        self._start()

    def submit(self, jobs: list[Job]) -> bool:
        try:
            self.q.put_nowait(lambda w: [w.schedule(0.0, j, new=True) for j in jobs])
            return True
        except queue.Full:
            return False

    def schedule(self, delay: float, job: Job, *, new: bool = False) -> None:
        with self.lock:
            full = new and len(self.heap) >= HEAP_MAX
            if not full:
                heapq.heappush(self.heap, (time.monotonic() + delay, 0 if job.urgent else 1, next(self.seq), job))
        if full:  # review F10: the waiting jobs are bounded; a new one beyond the cap fails honestly
            _finish(self.db, job, "failed", "unavailable", job.attempt + 1)
            return
        with _LOCK:
            _LIVE.add(job.delivery_id)
        self._wake()

    def pending(self) -> int:
        with self.lock:
            return len(self.heap)

    # -- the thread's part of this channel
    def _run_job(self, job: Job) -> None:
        run_job(self, job)

    def _job_failed(self, job: Job) -> None:
        log.exception("whatsapp notification job failed")
        _all(self.db, job, "failed", "channel_error")


_WORKER: Worker | None = None


def worker_for(db: Any) -> Worker:
    global _WORKER
    with _LOCK:
        w = _WORKER
        if w is not None and w.db is db and w.thread.is_alive() and not w.stop_evt.is_set():
            return w
        _WORKER = Worker(db)
        new = _WORKER
    if w is not None:
        w.stop()
        with w.lock:
            stale = [x.delivery_id for _t, _p, _s, j in w.heap for x in j.all()]
        with _LOCK:  # review F10: the replaced worker's jobs are gone - their rows become orphans the housekeeping recovers
            _LIVE.difference_update(stale)
    return new


# test-only: test seam / test double - product code never calls it; the name is read only by tests: tests/test_infra_temperature_report.py, tests/test_notify_email.py (+2 more). Kept (owner decision O10 a, CR-BE-DEAD-CODE-2442).
def reset_state() -> None:
    """Tests (a restart does it implicitly): stop the worker, forget the live set and the test-send counters."""
    global _WORKER
    with _LOCK:
        w, _WORKER = _WORKER, None
        _LIVE.clear()
        _TEST_SENDS.clear()
        _KEYS.clear()
        _KEY_BROKEN.clear()
    if w is not None:
        w.stop()


def _finish(db: Any, job: Job, status: str, reason: str | None, attempt: int, *, account_key: str | None = None, outcome: str | None = None) -> None:
    """Record a FINAL outcome: the delivery row (a failure also lands on the notification's timeline) and one content-free audit row.
    The row is written BEFORE the job leaves the live set (review F5: the orphan sweep never sees a finished job as dead)."""
    try:
        record_outcome(db, [job.delivery_id], status, reason, attempt, notification_id=job.nid, channel=CHANNEL)
    finally:
        with _LOCK:
            _LIVE.discard(job.delivery_id)
    if status == "skipped":
        return
    try:
        with db.connection(label="notify.whatsapp.audit") as conn:
            audit(conn, actor=None, action="notify.whatsapp.send", decision="allowed" if status == "sent" else "failed", resource_type="notification", resource_id=job.nid,
                  details={"delivery_id": job.delivery_id, "outcome": outcome or status, "code": reason, "account": account_key, "attempt": attempt, "mode": job.mode})
    except Exception:  # noqa: BLE001 - the delivery row has the outcome
        log.warning("whatsapp notification audit row failed")


def _all(db: Any, job: Job, status: str, reason: str | None, **more: Any) -> None:
    """The final outcome of a message, for each of the alerts it carries (each with the attempts of its own)."""
    for j in job.all():
        _finish(db, j, status, reason, j.attempt + 1, **more)


def _set(db: Any, job: Job, status: str, reason: str | None, attempt: int) -> None:
    record_outcome(db, [job.delivery_id], status, reason, attempt)


def still_wanted(conn: sqlite3.Connection, job: Job) -> str | None:
    """None when the job may still go out, else the delivery-log reason: the switch, the policy, the notification's state, the
    recipient's visibility, the number (unchanged) and consent - all re-read now."""
    cfg = load_config(conn)
    if not cfg["enabled"]:
        return "channel_unavailable"
    row = conn.execute("SELECT * FROM notifications WHERE id = ?", (job.nid,)).fetchone()
    if row is None:
        return "no_reach"
    n = notify._row_note(row)
    if (n["state"] == "resolved") != (job.mode == "resolved") or (job.mode == "escalate" and n["state"] != "open" and not job.in_care):
        return "no_reach"
    if not still_on(conn, n["source"], CHANNEL):
        from .shifts.alerts import was_told

        if job.mode != "escalate" or not was_told(conn, job.nid, job.user_id):  # SHIFT-ALERT-2820: the people of a shift get it on a confirmed WhatsApp
            return "category_off"
    p = principal_of(conn, job.user_id)
    if p is None or not Reach(conn, p).can_see(n):
        return "no_reach"
    # review F8: what may have changed while the job waited (pacing holds up to 10 / 30 min) - acknowledgement, snooze, quiet hours
    if job.mode in ("new", "renotify") and n["state"] == "acknowledged":
        return "acknowledged"
    if job.mode != "escalate":
        rec = conn.execute("SELECT snoozed_until FROM notification_recipients WHERE notification_id = ? AND user_id = ?", (job.nid, job.user_id)).fetchone()
        if rec is not None and rec["snoozed_until"] and rec["snoozed_until"] > iso_utc(notify.now_utc()):
            return "snoozed"
        from .settings_store import setting_value
        from . import notify_settings as nsettings

        st = nsettings.load(conn)
        if not passes_quiet(n) and nsettings.in_quiet_hours(st["quiet"], notify.now_utc(), setting_value(conn, "time.zone")) \
                and not st["pass_through"].get(n["severity"], {}).get(CHANNEL):
            return "quiet_hours"
        from . import quiet_windows  # CR-QUIET103: a window that began while the job waited (never for critical / safety, see its rule)

        if quiet_windows.suppresses(conn, n, job.mode, notify.now_utc()) and CHANNEL in quiet_windows.held_channels(conn):  # by default a window holds phone / browser push only
            return "quiet_window"
    found = resolve_number(conn, job.user_id)
    if found is None or found.digits != job.digits:
        return "no_address"
    if found.consent != "granted":
        return "no_consent"
    if not chosen(cfg, job.user_id):  # WHATSAPP-WHO-GETS-2870: also a person on a shift, and somebody taken off the list while it waited
        return "not_chosen"
    return None


def _iso_ms(moment: dt.datetime) -> str:
    return moment.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3] + "Z"


def budget_wait(db: Any, account_key: str, pacing: ma.Pacing, urgent: bool, now: dt.datetime, *, never_dropped: bool = False,
                sticker: bool = False) -> dt.datetime | None:
    """Review F3: notifications may use only `budget_pct` (critical / escalation: `budget_critical_pct`) of the account's hourly and daily
    budget, counted over THIS use's ledger rows; the rest stays for the tickets module (messages, verification codes). None = within the
    share, else when a slot of the share frees. STICKER-RING-CAP-2830: the critical alerts of stickers have a share of their own (`STICKER_PCT`), outside
    that of the others, and never more than the others leave."""
    with db.connection(mode="read", label="notify.whatsapp.budget") as conn:
        cfg = load_config(conn)
        pct = min(STICKER_PCT, 100 - cfg["budget_critical_pct"]) if sticker else cfg["budget_critical_pct"] if urgent else cfg["budget_pct"]
        uses = (STICKER_KEY, STICKER_KEY) if sticker else (USE_KEY, DANGER_KEY)
        waits: list[dt.datetime] = []
        for limit, span in ((pacing.per_hour, dt.timedelta(hours=1)), (pacing.per_day, dt.timedelta(days=1))):
            cap = limit * pct // 100  # re-review R4: no round-up - a share of 0 slots means notifications always wait
            if never_dropped:  # WA-DANGER-LIMIT-2820: what is about a critical alert waits as long as it takes, so its share is one at the least
                cap = max(1, cap)
            if cap <= 0:
                waits.append(now + span)
                continue
            times = [r[0] for r in conn.execute("SELECT at FROM messaging_send_ledger WHERE account_key = ? AND use_key IN (?, ?) AND at > ? ORDER BY at",
                                                (account_key, *uses, _iso_ms(now - span))).fetchall()]
            if len(times) >= cap:
                waits.append(dt.datetime.fromisoformat(times[len(times) - cap].replace("Z", "+00:00")) + span)
    return max(waits) if waits else None


def _wait(worker: Worker, job: Job, wait: float, reason: str, account_key: str, *, gap: bool = False) -> None:
    """The number's limits hold this message. An ordinary one gives up after its longest wait. WA-DANGER-LIMIT-2820: a critical one, and the notice that
    it ended, never do: beyond the short gap between two messages it joins the one of its kind that already waits for the same person, and they go out
    as one when a place frees."""
    db = worker.db
    if job.group is None:
        if time.monotonic() + wait - job.created > (MAX_HOLD_URGENT_S if job.urgent else MAX_HOLD_S):
            _finish(db, job, "skipped", "rate_limited", job.attempt, account_key=account_key)
            return
    for j in job.all():
        _set(db, j, "retry", reason, j.attempt)
    if job.group is not None and not gap:
        first = worker.together.setdefault(job.group, job)
        if first is not job:
            first.joined.extend(job.all())
            job.joined = []
            return
    worker.schedule(wait, job)


def run_job(worker: Worker, job: Job) -> None:
    """One attempt for one recipient (the first and every later one)."""
    db = worker.db
    if job.group is not None and worker.together.get(job.group) is job:
        del worker.together[job.group]
    try:
        with db.connection(mode="read", label="notify.whatsapp.recheck") as conn:
            verdict = [(j, still_wanted(conn, j)) for j in job.all()]
    except Exception:  # noqa: BLE001 - a database hiccup: look again shortly
        log.warning("whatsapp notification re-check failed")
        worker.schedule(DOWN_RECHECK_S, job)
        return
    for j, why in verdict:
        if why:
            _finish(db, j, "skipped", why, j.attempt)
    kept = [j for j, why in verdict if not why]
    if not kept:
        return
    if kept[0] is not job:  # the one that held the others is over: the next holds them
        kept[0].down_since = job.down_since
    job, job.joined = kept[0], kept[1:]
    svc = mr.accounts_service(db)
    account = svc.resolve(USE_KEY)
    if account is None or not account.value:
        _all(db, job, "failed", "channel_unavailable")
        return
    now_m = time.monotonic()
    if not svc.status(account.key).sendable:
        job.down_since = job.down_since or now_m
        if now_m - job.down_since < svc.pacing(account.key).hold_when_down_min * 60:
            for j in job.all():
                _set(db, j, "retry", "channel_down", j.attempt)
            worker.schedule(DOWN_RECHECK_S, job)
        else:
            _all(db, job, "failed", "channel_down", account_key=account.key)
        return
    job.down_since = None
    rkey = mr.recipient_key(_messaging_key(db), job.digits)
    now = dt.datetime.now(dt.timezone.utc)
    budget_until = budget_wait(db, account.key, svc.pacing(account.key), job.urgent, now, never_dropped=job.group is not None,
                               sticker=job.sticker and job.danger)
    if budget_until is not None:  # review F3: notifications have used their share of the account's budget - ticket messages keep the rest
        _wait(worker, job, max(0.5, (budget_until - now).total_seconds()), "budget", account.key)
        return
    use = USE_KEY if not job.danger else STICKER_KEY if job.sticker else DANGER_KEY
    decision, held = worker.gate.reserve(account_key=account.key, pacing=svc.pacing(account.key), use_key=use, recipient_key=rkey, kind="message", now=now)  # CAL-BILL-2580 (CU4-16): check + ledger row in one step, before the send
    if not decision.allowed:
        _wait(worker, job, max(0.5, (decision.not_before - now).total_seconds()), "rate_limited", account.key, gap=decision.reason == "gap")
        return
    adapter = WhatsAppChannel(transport(), svc)
    msg = OutboundMessage(outbox_id=job.delivery_id, channel=CHANNEL, purpose="notify", recipient=Recipient(None, phone=job.digits), text=job.message(), account=account)
    result: SendResult = adapter.send(msg)
    svc.note_result(account.key, result)
    if not result.may_have_left:
        try:
            worker.gate.release(held)  # CU4-16: provably not sent - the reserved slot no longer counts
        except Exception:  # noqa: BLE001
            log.warning("whatsapp send ledger release failed")
    if result.outcome == SENT:
        _all(db, job, "sent", None, account_key=account.key, outcome=SENT)
    elif result.outcome == REFUSED:
        _all(db, job, "failed", "provider_refused", account_key=account.key, outcome=REFUSED)
    elif result.outcome == UNKNOWN:  # it may have left: never retried, never re-routed
        _all(db, job, "failed", "unknown_outcome", account_key=account.key, outcome=UNKNOWN)
    else:
        code, again = result.outcome_code or "not_sent", []
        for j in job.all():  # each alert has its own three retries, also when it joined one that used them up
            if result.outcome == NOT_SENT and result.outcome_code != "recipient_not_allowed" and j.attempt < len(RETRY_DELAYS_S):
                j.attempt += 1
                _set(db, j, "retry", code, j.attempt)
                again.append(j)
            else:
                _finish(db, j, "failed", code, j.attempt + 1, account_key=account.key, outcome=NOT_SENT)
        if again:
            again[0].joined = again[1:]
            worker.schedule(RETRY_DELAYS_S[min(j.attempt for j in again) - 1], again[0])


def recover_orphans(db: Any) -> int:
    """Rows left `queued` / `retry` by a process that is gone have no job behind them: `failed / interrupted` (never re-sent: a send
    may have been under way). A row younger than the grace, or with a live job here, is left alone."""
    cutoff = iso_utc(notify.now_utc() - dt.timedelta(seconds=ORPHAN_GRACE_S))
    with db.connection(mode="read", label="notify.whatsapp.orphans") as conn:
        rows = conn.execute("SELECT id, notification_id, attempt FROM notification_deliveries WHERE channel = ? AND status IN ('queued', 'retry') AND created_at <= ?",
                            (CHANNEL, cutoff)).fetchall()
    with _LOCK:
        dead = [r for r in rows if r["id"] not in _LIVE]
    n = 0
    for r in dead:  # review F5: conditional - a row the worker finished meanwhile (sent / failed) is never overwritten
        with db.connection(label="notify.whatsapp.orphans") as conn:
            changed = conn.execute("UPDATE notification_deliveries SET status = 'failed', reason = 'interrupted' WHERE id = ? AND status IN ('queued', 'retry')",
                                   (r["id"],)).rowcount
            if changed:
                conn.execute("INSERT INTO notification_events(notification_id, at, kind, channel) VALUES (?,?,?,?)", (r["notification_id"], now_iso(), "delivery_failed", CHANNEL))
                n += 1
    return n


# ---------------------------------------------------------------- the channel

# a row that may have left (or still will): counted by the de-duplication and the per-user cap (review F4)
_MAY_LEAVE = "(status IN ('queued', 'retry', 'sent') OR (status = 'failed' AND reason IN ('unknown_outcome', 'interrupted')))"


def _prior(conn: sqlite3.Connection, nid: str, uid: str, *, mode: str | None = None, since: str | None = None, after: int | None = None) -> int:
    sql, args = f"SELECT COUNT(*) FROM notification_deliveries WHERE notification_id = ? AND user_id = ? AND channel = ? AND {_MAY_LEAVE}", [nid, uid, CHANNEL]
    if mode is not None:
        sql += " AND mode = ?"
        args.append(mode)
    if since is not None:
        sql += " AND COALESCE(sent_at, created_at) >= ?"
        args.append(since)
    if after is not None:
        sql += " AND rowid > ?"
        args.append(after)
    return int(conn.execute(sql, args).fetchone()[0])


def _hour_count(conn: sqlite3.Connection, uid: str, since: str) -> int:
    """The ordinary messages of a person in the last hour (WA-DANGER-LIMIT-2820: a critical alert has an allowance of its own)."""
    return int(conn.execute(f"SELECT COUNT(*) FROM notification_deliveries WHERE user_id = ? AND channel = ? AND {_MAY_LEAVE} AND created_at >= ? "
                            "AND NOT EXISTS (SELECT 1 FROM notifications n WHERE n.id = notification_id AND n.severity = 'critical')",
                            (uid, CHANNEL, since)).fetchone()[0])


def _replayed(conn: sqlite3.Connection, d: Dispatch, uid: str, dedupe_since: str) -> bool:
    """Review F4: an outbox replay (at-least-once) or a repeat inside the window is never a second send. `new` / `resolved` happen once per
    notification and user; an escalation once per step; a renotify once per de-duplication window. SHIFT-RISE-2820: a dispatch about a danger may
    carry `after`, the last delivery row of the warning it was: only what was planned later counts."""
    after = d.item.get("after")
    if after is not None and d.mode != "escalate":
        return _prior(conn, d.nid, uid, after=int(after)) > 0
    if d.mode in ("new", "resolved"):
        return _prior(conn, d.nid, uid, mode=d.mode) > 0
    if d.mode == "escalate":
        # WA-RISE-2820, SHIFT-RING-WHATSAPP-2820: a step names the row before it. Its number does not say how many messages this person got: the steps
        # begin again when a warning becomes critical, a ring counts for the whole shift, and a reminder is not a ring
        steps = 1 if after is not None else int(d.item.get("step") or 1)
        return _prior(conn, d.nid, uid, mode="escalate", after=after) >= steps
    return _prior(conn, d.nid, uid, since=dedupe_since) > 0


class WhatsAppNotifyChannel(Channel):
    name = CHANNEL

    def plan(self, d: Dispatch, conn: Any) -> list[Target]:
        from .notify_policy import NO_WHATSAPP_SOURCES

        if d.n.get("source") in NO_WHATSAPP_SOURCES:
            return []  # re-review R2: a notice about the WhatsApp number never goes to WhatsApp (it would reach the new number)
        cfg = load_config(conn)
        if not cfg["enabled"]:
            return [] if d.mode == "resolved" else [Target(self.name, None, "", "skipped", "channel_unavailable")]
        doc = mr.load_doc(conn)
        if not doc.uses.get(USE_KEY):  # no account picked for the use (Settings › ערוץ ההודעות)
            return [] if d.mode == "resolved" else [Target(self.name, None, "", "skipped", "channel_unavailable")]
        users = d.users
        if d.mode == "resolved":  # a resolve notice only to whom this channel actually reached (one statement, the recipients' order kept)
            reached = {r[0] for r in conn.execute("SELECT DISTINCT user_id FROM notification_deliveries WHERE notification_id = ? AND channel = ? AND status = 'sent' AND user_id IS NOT NULL",
                                                  (d.nid, CHANNEL)).fetchall()}
            users = [u for u in users if u in reached]
        now_iso_ = iso_utc(d.now)
        wall = dt.datetime.now(dt.timezone.utc)  # the delivery rows are stamped with the wall clock: their windows are measured on it
        dedupe_since = iso_utc(wall - dt.timedelta(minutes=cfg["dedupe_min"]))
        hour_since = iso_utc(wall - dt.timedelta(hours=1))
        out: list[Target] = []
        for uid in users:
            reach = d.reach(uid)
            if reach is None:
                continue
            found = resolve_number(conn, uid)
            if found is None:
                continue  # no number: nothing to say per notification (Settings shows how many users can be reached)
            ref = mask(found.digits)
            if not reach.can_see(d.n):
                out.append(Target(self.name, uid, ref, "skipped", "no_reach"))
                continue
            if found.consent != "granted":
                out.append(Target(self.name, uid, ref, "skipped", "no_consent"))
                continue
            if not chosen(cfg, uid):
                out.append(Target(self.name, uid, ref, "skipped", "not_chosen"))
                continue
            snoozed = d.snoozed_until(uid)  # CR-NOTIFY-FANOUT-2436: the dispatch's one snooze read, shared with the other channels
            if d.mode != "escalate" and snoozed and snoozed > now_iso_:
                out.append(Target(self.name, uid, ref, "skipped", "snoozed"))
                continue
            if d.held(self.name):
                out.append(Target(self.name, uid, ref, "skipped", d.held_reason(self.name)))
                continue
            if _replayed(conn, d, uid, dedupe_since):
                out.append(Target(self.name, uid, ref, "skipped", "deduped"))
                continue
            if d.severity not in URGENT and d.mode != "escalate" and _hour_count(conn, uid, hour_since) >= cfg["per_user_hour"]:
                out.append(Target(self.name, uid, ref, "skipped", "rate_limited"))
                continue
            # review F9: the channel's own detail level (never the body); the lock-screen `generic` level is never loosened
            level = "generic" if (cfg["detail"] == "generic" or d.settings.get("lockscreen") == "generic") else "type_place"
            text = render(d.n, mode="renotify" if d.in_care else d.mode,  # held by somebody: an update, not "not acknowledged yet"
                           level=level, lang=found.lang, tz_name=d.tz, now=d.now)
            out.append(Target(self.name, uid, ref, "queued", None, {
                "digits": found.digits, "text": text, "lang": found.lang, "line": line_of(d.n, level=level, lang=found.lang, tz_name=d.tz, now=d.now)}))
        return out

    def send(self, notifier: Any, d: Dispatch, targets: list[Target]) -> None:
        """On the notifier thread: only hands the targets to the channel's worker (no HA call, no wait)."""
        jobs = [Job(t.delivery_id, d.nid, t.user_id or "", t.data["digits"], t.data["text"], d.mode, d.severity, d.in_care, lang=t.data["lang"], line=t.data["line"],
                    sticker=(d.n.get("origin") or {}).get("sticker") is True) for t in targets if t.status == "queued"]
        if not jobs:
            return
        with _LOCK:
            _LIVE.update(j.delivery_id for j in jobs)
        if not worker_for(notifier.db).submit(jobs):
            for j in jobs:
                _finish(notifier.db, j, "failed", "unavailable", 1)


register(WhatsAppNotifyChannel())


# ---------------------------------------------------------------- views for the routes

def take_test_slot(user_id: str) -> tuple[bool, int]:
    """POST /notify/whatsapp/test: TEST_PER_HOUR per user. (allowed, seconds until a slot frees)."""
    now = time.monotonic()
    with _LOCK:
        stamps = [t for t in _TEST_SENDS.get(user_id, []) if now - t < 3600]
        if len(stamps) >= TEST_PER_HOUR:
            _TEST_SENDS[user_id] = stamps
            return False, int(3600 - (now - stamps[0])) + 1
        stamps.append(now)
        _TEST_SENDS[user_id] = stamps
        return True, 0


def account_view(conn: sqlite3.Connection) -> dict[str, Any]:
    """The account the use resolves to (label with the last four digits only, state) - or `mapped: false`."""
    svc = mr.service(conn)
    ref = svc.resolve(USE_KEY)
    if ref is None:
        return {"mapped": False, "label": None, "state": None}
    return {"mapped": True, "label": ref.label, "state": svc.status(ref.key).state}


def waiting_alerts(conn: sqlite3.Connection) -> list[dict[str, Any]]:
    """WA-DANGER-LIMIT-2820: for each person whose oldest unsent critical alert waits longer than WAITING_SHOWN_S: the masked number, how many wait, since when."""
    until = iso_utc(dt.datetime.now(dt.timezone.utc) - dt.timedelta(seconds=WAITING_SHOWN_S))
    return [{"number": r["ref"], "alerts": r["n"], "since": r["since"]} for r in conn.execute(
        "SELECT MAX(d.target_ref) AS ref, COUNT(DISTINCT d.notification_id) AS n, MIN(d.created_at) AS since FROM notification_deliveries d "
        "JOIN notifications n ON n.id = d.notification_id WHERE d.channel = ? AND d.status IN ('queued', 'retry') AND d.mode != 'resolved' "
        "AND n.severity = 'critical' GROUP BY d.user_id HAVING MIN(d.created_at) <= ? ORDER BY since", (CHANNEL, until)).fetchall()]


def candidates(conn: sqlite3.Connection) -> list[dict[str, Any]]:
    """WHATSAPP-WHO-GETS-2870: the active users by name, for the choice: is their number confirmed, their roles, are they on a shift in the coming week. Never a
    digit of a number. Only for whoever manages the notifications."""
    from ..rbac import bindings_of
    from .shifts.board import REST_DAYS, Board

    board = Board(conn)
    board = Board(conn, board.today, board.today + dt.timedelta(days=REST_DAYS)) if board.settings["enabled"] and board.teams else None  # type: ignore[assignment]
    until = notify.now_utc() + dt.timedelta(days=REST_DAYS)
    out = []
    for r in conn.execute("SELECT id, username, display_name FROM users WHERE active = 1 AND deleted_at IS NULL AND id NOT LIKE 'system:%' ORDER BY display_name, username, id").fetchall():
        found, p = resolve_number(conn, r["id"]), principal_of(conn, r["id"])
        roles = dict.fromkeys(b["role_name"] for b in bindings_of(conn, p) if b["effect"] != "deny") if p is not None else ()
        out.append({"id": r["id"], "name": r["display_name"] or r["username"], "roles": list(roles)[:2],
                    "number": "none" if found is None else "confirmed" if found.consent == "granted" else "waiting",
                    "on_shift": board is not None and any(s.b > board.now and s.a < until for s in board.work(r["id"]))})
    return out


def receives(conn: sqlite3.Connection) -> set[str]:
    """The people the choice lets in: those that were chosen, or with "everybody" whoever confirmed a number. For the counts in the audit."""
    people, active = load_config(conn)["people"], known_active(conn)
    return active & set(people) if people is not None else {u for u in active if (n := resolve_number(conn, u)) is not None and n.consent == "granted"}


def admin_view(conn: sqlite3.Connection, caller_id: str) -> dict[str, Any]:
    cfg = load_config(conn)
    own, people = resolve_number(conn, caller_id), candidates(conn)
    if cfg["people"] is not None:
        cfg["people"] = [p["id"] for p in people if p["id"] in cfg["people"]]  # whoever was deleted or switched off is not shown
    warnings = ["messaging_key_unreadable"] if key_unreadable(conn) else []  # B-4: one administrator-visible warning
    return {**cfg, "warnings": warnings, "ranges": {k: list(v) for k, v in RANGES.items()}, "detail_levels": list(DETAIL_LEVELS), "account": account_view(conn), "candidates": people,
            "reachable_users": sum(p["number"] == "confirmed" for p in people),
            "accounts_href": "#/system/messaging-accounts", "test": {"own_number": own is not None and own.consent == "granted", "masked": mask_own(own.digits) if own else None}}


def my_view(conn: sqlite3.Connection, user_id: str) -> dict[str, Any]:
    """The caller's own status: the masked number, where it comes from, whether they opted in for THIS number, and `number_changed` when
    an earlier opt-in no longer matches the number (it now reads as declined until they confirm again)."""
    found = raw_number(conn, user_id)
    stored = opt_in_hash(conn, user_id)
    opted = bool(found) and opted_in_for(conn, user_id, found.digits)  # type: ignore[union-attr]
    blocked = bool(found) and found.consent != "granted"  # type: ignore[union-attr]
    verified = bool(found) and number_verified(conn, user_id, found.digits)  # type: ignore[union-attr]
    cfg = load_config(conn)
    return {"channel_enabled": cfg["enabled"], "chosen": chosen(cfg, user_id), "has_number": found is not None, "masked": mask_own(found.digits) if found else None,
            "confirm": confirm_token(conn, found.digits) if found else None,  # re-review R2: the PUT must echo it
            "source": found.source if found else None, "opted_in": opted, "number_changed": bool(stored) and found is not None and not opted,
            "directory_declined": blocked,
            "consent": "granted" if (opted and not blocked and verified) else ("declined" if found else None),
            # TKNOTIFOTP: the number still has to be verified with a code (in "החשבון שלי", the work-link mobile card)
            "verify_required": bool(found) and not verified,
            "stored_opt_in": bool(stored)}  # B-5: an old opt-in (number changed or removed) can still be withdrawn


def test_text(lang: str) -> str:
    return TEXTS[lang_of(lang)]["test"]


def send_test(conn: sqlite3.Connection, db: Any, user_id: str) -> dict[str, Any]:
    """One fixed test text to the CALLER's own resolved number, through the same adapter and pacing (kind `test`). The caller's
    request connection holds the write gate: the ledger check and record use it (a second write connection would wait for itself),
    and the HA call runs with the gate released (`unlocked`). Returns `{ok, code}`; raises ConfigInvalid for the refusals."""
    from ..db import unlocked

    found = resolve_number(conn, user_id)
    if found is None:
        raise ConfigInvalid("no_address", "לא נמצא מספר וואטסאפ עבורך.", 409)
    if found.consent != "granted":
        raise ConfigInvalid("no_consent", "המספר שלך לא מסומן לקבלת הודעות בוואטסאפ.", 409)
    svc = mr.service(conn)
    account = svc.resolve(USE_KEY)
    if account is None or not account.value:
        raise ConfigInvalid("channel_unavailable", "לא נבחר חשבון וואטסאפ להתראות.", 409)
    gate = ma.PacingGate(ma.SqliteSendLedger(conn))
    rkey = mr.recipient_key(_messaging_key(db), found.digits)
    now = dt.datetime.now(dt.timezone.utc)
    decision, held = gate.reserve(account_key=account.key, pacing=svc.pacing(account.key), use_key=USE_KEY, recipient_key=rkey, kind="test",
                                  now=now)  # CAL-BILL-2580 (CU4-16): check + ledger row in one step, before the send
    if not decision.allowed:
        raise ConfigInvalid("rate_limited", "יותר מדי שליחות בחשבון הזה. נסו שוב מאוחר יותר.", 429,
                            {"retry_after_s": max(1, int((decision.not_before - now).total_seconds()) + 1)})
    msg = OutboundMessage(outbox_id=f"test-{user_id[:16]}", channel=CHANNEL, purpose="test", recipient=Recipient(None, phone=found.digits), text=test_text(found.lang), account=account)
    with unlocked(conn):
        result = WhatsAppChannel(transport(), svc).send(msg)
    svc.note_result(account.key, result)
    if not result.may_have_left:
        gate.release(held)  # CU4-16: provably not sent - the reserved slot no longer counts
    return {"ok": result.outcome == SENT, "outcome": result.outcome, "code": result.outcome_code, "account": account.key}


__all__ = ["CHANNEL", "USE_KEY", "ResolvedNumber", "NumberResolver", "register_resolver", "resolve_number", "render", "clean", "load_config", "update_config",
           "AccountRef"]


register_reset(__name__, ("_LIVE", "_TEST_SENDS", "_KEYS", "_KEY_BROKEN"), reset_state)  # CR-BE-COMPLEXITY-B-2450: module-level tables (tests/test_singletons_registered.py)
