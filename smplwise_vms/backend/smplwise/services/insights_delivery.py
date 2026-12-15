"""CR-INSIGHT215 slice 3 (owner question 4, answer: "send monthly only after setup and after choosing to enable"): the scheduled monthly delivery
of the building report.

What it is: on the chosen day of the month (1-28) and local time, the report of the PREVIOUS month goes out as a TEXT SUMMARY (the summary
lines of the report model, the same numbers as the PDF) by e-mail and / or WhatsApp. The full PDF stays in the system (download from the report
screen): neither transport carries a document today, exactly as for the temperature report (owner decision A of 2026-10-19). Nothing is built on a
document seam here; adding one later is a change of the message builders only.

OFF until the owner turns it on, in this order (each step is checked on the server, not only on the screen):
1. SETUP - the day, the time, the language (`he`, `en`, or `recipient` = each recipient's own, NOTIFY-LANG-SENDERS-2520) and at least one working channel: e-mail needs the installation's outgoing mail to be configured
   (Settings › התראות › דוא"ל, the notification recipients get it); WhatsApp needs at least one chosen system user.
2. The report switch (`reports.building.enabled`) is on.
3. The ENABLE switch (`enabled`), turned on by someone with `system.configure` AND `insights.manage` after steps 1-2 hold. Turning it on records
   `enabled_at` and `enabled_by`; a month whose send time is BEFORE `enabled_at` is never sent retroactively. Turning it off, or any setup becoming
   incomplete, stops the next send without deleting the setup.

Who receives what: a WhatsApp recipient gets the summary built with HIS OWN permissions (only a user holding `reports.building` is sent anything;
a section he may not read is not in his message), on the number he opted in for himself (notify_whatsapp.resolve_number: no number / no consent =
`skipped`, the setup screen warns before). The e-mail goes to the installation's configured notification addresses and is built with the
permissions of the person who enabled the delivery (who must still hold `reports.building`). The shared WhatsApp account, pacing and send
hours are the same as every other sender (the use `insights.reports` inherits the notifications account).

Idempotent: `insights_report_sends` has one row per (month, channel, recipient), unique, so a month goes out once however often the worker runs and
whatever the restarts. A row that cannot leave is retried a few times (`MAX_ATTEMPTS`), then `failed`; a row that was never tried because the
WhatsApp channel is down or the shared account's pacing says "not now" is HELD (CU2-20: no attempt counted, a bounded back-off of 5 to 60 minutes)
and settled `failed` with that reason only after HOLD_MAX_S. No phone number, address or message text is
stored or audited: a row keeps the user id (or a short hash of an address), the month and the outcome.

MONTHLY-REPORT-EMAIL-2650 (idea 5, "the full monthly report for the building manager, by e-mail"):
* the e-mail carries the full PDF (`attach_pdf`, default on): rendered once per distinct report per pass (services/building_report_pdf.py,
  the isolated render child). A render that timed out is retried with the row (RETRY_STEPS_MIN); any other PDF failure - or a file over the
  mail's attachment cap - sends the text summary alone and records why on the `sent` row (`pdf_unavailable`, `pdf_too_large`, ...), so the
  delivery log says "sent without the file" instead of failing the month.
* e-mail recipients may also be chosen PEOPLE (`email_users`, at most MAX_USERS): each gets the report at his own account e-mail
  (users.email, the notification channel's address), built with HIS OWN permissions; only a user holding `reports.building` can be chosen.
  The installation's notification addresses (`email`) stay as before, built with the permissions of the person who enabled the delivery.
* a failed attempt waits RETRY_STEPS_MIN (5, 20, 60 minutes) before the next one; after MAX_ATTEMPTS the row is `failed`. A manager may
  queue the failed rows of a month again (`retry_failed`, audited) - `unknown_outcome` rows only when he says the report did not arrive.
* "send a test now" (`send_test`, audited, 3 a minute per user): the previous month's report, PDF included, to the caller's own e-mail or to
  one of the notification addresses, built with the caller's permissions; recorded as the last test, never in the monthly ledger.
* the delivery log: the latest LOG_ROWS rows of the ledger with the recipient as a name or a masked address (never an address).

Review fixes (MONTHLY-REPORT-EMAIL-2650, Fable review):
* a message the server may have taken (the whole message was written, then a timeout or a reset before its answer: MailError.may_have_left)
  is `failed / unknown_outcome`, never retried automatically - only a manager's "did not arrive - send again" (confirmed on the card) sends
  it again. Only a failure where nothing can have left is retried (RETRY_STEPS_MIN).
* an upgrade widens nothing: a delivery stored before 2.64.0 reads `attach_pdf` False and keeps exactly the sections it was set up with
  (`sections_known`, `delivery_sections`) until a manager saves the report's section choice; the card says so in one quiet line.
* a month whose send time fell in the previous local month while the server was down is sent late in the first LATE_DAYS days of this month
  (the log marks it "sent late"), after that recorded as `skipped / missed` (`missed`).
* a person whose own address is also a notification address gets his own view, once (the group row for that address is not planned).
* the recipients list names only people who may read the report (and people already chosen); the rest is a count. The test picker keys an
  address with an HMAC under the installation's messaging key, never a plain hash of it."""
from __future__ import annotations

import datetime as dt
import hashlib
import json
import logging
import sqlite3
import time
from dataclasses import dataclass
from typing import Any, Callable

from ..db import Database, get_setting, new_id, set_setting
from ..rbac import INSTALLATION, authorize, bindings_of
from . import insights_access as access
from . import insights_common as ic
from . import messaging_accounts as ma
from . import messaging_runtime as mr
from . import viewing_delivery as vd
from .janitors import Every
from .tickets.channel import keyed_hash
from .timeutil import epoch_or_none, iso_utc
from ..test_reset import register_reset

log = logging.getLogger("smplwise.insights.delivery")

USE_KEY = "insights.reports"
MODULE = "insights"
TABLE = "insights_report_sends"
TABLES = (TABLE, "shift_delivery_sends")  # SHIFT-AUTO-2670: the ledgers the claim / begin / finish / retry / hold rules below run over
CONFIG_KEY = "insights.delivery"
STATE_KEY = "insights.delivery.state"
MAX_USERS = 30
MAX_ATTEMPTS = 4
RETRY_STEPS_MIN = (5, 20, 60)  # MONTHLY-REPORT-EMAIL-2650: the wait after the 1st, 2nd, 3rd failed attempt (then `failed`)
LOG_ROWS = 40
TEST_KEY = "insights.delivery.last_test"
PDF_TRANSIENT = frozenset({"pdf_timeout"})  # a render that ran out of time is tried again with the row; any other PDF failure sends the text
CLAIM_STALE_S = 15 * 60  # FIX-UTIL3-2571 (CU3-09): a row still `claimed` this long after the claim was left by a restart before the send
# CU2-20: a state in which nothing was tried (the channel is down, the shared account's pacing holds the send) is a hold, never an attempt
HOLD_REASONS = frozenset({"channel_down", "rate_limited"})
HOLD_STEP_MIN_S = 300.0  # the bounded back-off of a hold: half the row's age, between 5 and 60 minutes
HOLD_STEP_MAX_S = 3600.0
HOLD_MAX_S = 3 * 86400.0  # a row held this long after it was planned is settled `failed` with the hold's reason (nothing left)
PER_PASS = 5
# Re-review M2: one janitor pass makes at most ONE row's heavy step (a report render and / or a certificate pull it has not made yet in
# this pass) and takes no further row once it has run PASS_BUDGET_S. A row that would need a second heavy step is handed back exactly as it
# was (nothing left, no attempt counted) and the next pass takes it: no delivery is lost, none is sent twice.
PASS_BUDGET_S = 90.0
_clock = time.monotonic  # the pass budget's clock (tests replace it)
# Re-review L1: with the certificate switch on, the month's mail waits for the month's final certificate at most this long after the send
# time, looking again every CERT_LOOK_S; then it is decided once for the month (every recipient gets the same files).
CERT_WAIT_S = 6 * 3600.0
CERT_LOOK_S = 15 * 60.0
CERT_KEY = "insights.delivery.certificate"  # {month: {"attach": bool, "why": str | None, "at": iso}} - the month's decision (newest 6 kept)
READY_KEY = "insights.delivery.ready_since"  # re-review L2: since when the delivery has been on with a complete setup (iso), "" = not now
VIEWING_READY_KEY = "insights.delivery.viewing.ready_since"  # SHIFT-AUTO-2670: the same for the viewing report
LATE_DAYS = 7  # review 7: a month missed while the server was down is still sent in the first 7 days of the next month, then recorded `missed`
THROTTLE_S = 55.0
# SHIFT-AUTO-2670: the second document this mechanism sends, the camera viewing report (services/viewing_delivery.py) - on the same day and
# hour, with its own switch and its own readers. Its ledger rows are `viewing:<user id>` with no user_id: an older version that meets one
# finds no person and no notification address for it, and sends nothing (fail closed).
BUILDING, VIEWING = "building", "viewing"
VIEWING_KEY = "viewing:"
VIEWING_TEST_KEY = "insights.delivery.viewing.last_test"
OF_DOC = {BUILDING: "recipient_key NOT GLOB 'viewing:*'", VIEWING: "recipient_key GLOB 'viewing:*'"}
_HHMM = (0, 23, 0, 59)
_PASS = Every(THROTTLE_S, clock=time.time)  # CR-JANITOR-REGISTRY-2438: the shared throttle on the wall clock (callers pass now_ts)

DEFAULTS: dict[str, Any] = {"enabled": False, "dom": 1, "at": "08:00", "lang": "he", "email": False, "whatsapp": False, "users": [],
                            "email_users": [], "attach_pdf": True, "enabled_at": None, "enabled_by": None, "sections_known": None,
                            "attach_certificate": False, "viewing": False, "viewing_users": [], "viewing_enabled_at": None, "viewing_enabled_by": None}
EDITABLE = ("dom", "at", "lang", "email", "whatsapp", "users", "email_users", "attach_pdf", "attach_certificate")
VIEWING_EDITABLE = ("viewing", "viewing_users")  # SHIFT-AUTO-2670: only for a holder of audit.read (the route checks it)
# NOTIFY-LANG-SENDERS-2520: `recipient` = each recipient's own language, decided when the month is planned: a WhatsApp recipient's `ui.lang`,
# an e-mail address's the language of the Arx users whose own e-mail it is (services/notify_delivery_lang); unknown = Hebrew.
LANGS = ("he", "en", "recipient")


def whatsapp_wanted(conn: sqlite3.Connection) -> bool:
    try:
        c = load(conn)
        return bool(c["enabled"] and c["whatsapp"])
    except Exception:  # noqa: BLE001 - before the migrations / unreadable: not wanted
        return False


def _uses(conn: sqlite3.Connection) -> tuple[ma.UseSpec, ...]:
    return (ma.UseSpec(USE_KEY, MODULE, "דוח בניין חודשי", inherits="notifications.whatsapp", active=lambda: whatsapp_wanted(conn)),)


mr.register_uses(_uses)
mr.register_label_renderer(MODULE, lambda conn, text: text, lambda conn: "דוחות")


class Invalid(ValueError):
    def __init__(self, code: str, fields: list[str]):
        super().__init__(code)
        self.code, self.fields = code, fields


# ---------------------------------------------------------------- the stored configuration

def load(conn: sqlite3.Connection) -> dict[str, Any]:
    """The saved configuration over the defaults. A corrupt row reads as the defaults - which is OFF (fail closed)."""
    raw = get_setting(conn, CONFIG_KEY, None)
    out = dict(DEFAULTS)
    if not raw:
        return out
    try:
        doc = json.loads(raw)
    except ValueError:
        return out
    if not isinstance(doc, dict):
        return out
    out.update({k: doc[k] for k in DEFAULTS if k in doc})
    out["enabled"] = out["enabled"] is True
    out["attach_certificate"] = out["attach_certificate"] is True  # re-review M3: its own switch, off unless a manager turned it on
    out["viewing"] = out["viewing"] is True
    out["viewing_users"] = [u for u in out["viewing_users"] if isinstance(u, str)][:MAX_USERS] if isinstance(out["viewing_users"], list) else []
    if not isinstance(doc.get("attach_pdf"), bool):
        out["attach_pdf"] = False  # review 2: stored before 2.64.0 - nobody chose the file yet; a delivery set up from 2.64.0 on stores its choice
    known = doc.get("sections_known")
    if not isinstance(known, list) or any(not isinstance(x, str) for x in known):
        out["sections_known"] = list(ic.LEGACY_SECTIONS)  # review 2: stored before 2.64.0 - set up with the sections 2.63 had
    return out


def _state(conn: sqlite3.Connection) -> dict[str, Any]:
    try:
        v = json.loads(get_setting(conn, STATE_KEY, "{}") or "{}")
    except ValueError:
        return {}
    return v if isinstance(v, dict) else {}


def validate(body: Any, conn: sqlite3.Connection) -> dict[str, Any]:
    """The editable part of the configuration checked whole; `Invalid(fields)` names every bad field. Missing keys keep their saved value."""
    if not isinstance(body, dict) or set(body) - set(EDITABLE) - set(VIEWING_EDITABLE):
        raise Invalid("validation", ["config"])
    cur = load(conn)
    out = {k: cur[k] for k in (*EDITABLE, *VIEWING_EDITABLE)}
    fields: list[str] = []
    if "dom" in body:
        v = body["dom"]
        if isinstance(v, bool) or not isinstance(v, int) or not 1 <= v <= 28:
            fields.append("dom")
        else:
            out["dom"] = v
    if "at" in body:
        v = body["at"]
        if not isinstance(v, str) or len(v) != 5 or v[2] != ":" or not (v[:2] + v[3:]).isdigit() or int(v[:2]) > 23 or int(v[3:]) > 59:
            fields.append("at")
        else:
            out["at"] = v
    if "lang" in body:
        if body["lang"] not in LANGS:
            fields.append("lang")
        else:
            out["lang"] = body["lang"]
    for k in ("email", "whatsapp", "attach_pdf", "attach_certificate", "viewing"):
        if k in body:
            if not isinstance(body[k], bool):
                fields.append(k)
            else:
                out[k] = body[k]
    if out["attach_certificate"] and not cur["attach_certificate"] and not certificate_available():
        fields.append("attach_certificate")  # re-review M3: a build without the recording certificate cannot turn it on
    if "users" in body:
        users = body["users"]
        if not isinstance(users, list) or len(users) > MAX_USERS or any(not isinstance(u, str) for u in users):
            fields.append("users")
        else:
            active = {r[0] for r in conn.execute("SELECT id FROM users WHERE active = 1").fetchall()}
            if any(u not in active for u in users):
                fields.append("users")
            else:
                out["users"] = list(dict.fromkeys(users))
    if "email_users" in body:  # MONTHLY-REPORT-EMAIL-2650: people who get the report at their own e-mail - only holders of reports.building
        users = body["email_users"]
        if not isinstance(users, list) or len(users) > MAX_USERS or any(not isinstance(u, str) for u in users) or not all(_may_read(conn, u) for u in users):
            fields.append("email_users")
        else:
            out["email_users"] = list(dict.fromkeys(users))
    if "viewing_users" in body:  # SHIFT-AUTO-2670: only people who may open the viewing report; one already on the list who lost the right may stay (he is sent nothing)
        users = body["viewing_users"]
        if not isinstance(users, list) or len(users) > MAX_USERS or any(not isinstance(u, str) for u in users) \
                or not all(u in cur["viewing_users"] or _may_view(conn, u) for u in users):
            fields.append("viewing_users")
        else:
            out["viewing_users"] = list(dict.fromkeys(users))
    if fields:
        raise Invalid("validation", fields)
    return out


def _may_read(conn: sqlite3.Connection, user_id: str) -> bool:
    """An active user who holds `reports.building` (installation-wide: the report has no place filter)."""
    from .notify_visibility import principal_of

    p = principal_of(conn, user_id)
    return p is not None and authorize(conn, p, ic.REPORT, INSTALLATION).allowed


def _may_view(conn: sqlite3.Connection, user_id: str) -> bool:
    """SHIFT-AUTO-2670: an active user who may open the camera viewing report (`audit.read` at the installation)."""
    from .notify_visibility import principal_of

    p = principal_of(conn, user_id)
    return p is not None and vd.may_read(conn, p)


def own_address(conn: sqlite3.Connection, user_id: str | None) -> str | None:
    """The user's own e-mail (users.email, set by him or an administrator for the notification channel) when it is a plain address."""
    from .notify_email import valid_address

    if not user_id:
        return None
    try:
        row = conn.execute("SELECT email FROM users WHERE id = ? AND active = 1", (user_id,)).fetchone()
    except sqlite3.Error:
        return None
    a = (row["email"] or "").strip() if row else ""
    return a if valid_address(a) else None


def address_key(address: str) -> str:
    """The ledger's key of a notification address (stored only; never in an answer - the test picker has `picker_key`)."""
    return hashlib.sha256(address.lower().encode("utf-8")).hexdigest()[:16]


_PROCESS_KEY = hashlib.sha256(__import__("os").urandom(32)).digest()


def _installation_key(conn: sqlite3.Connection) -> bytes:
    """The installation's messaging key (<data>/secrets/messaging_key, never in the database or an answer); a per-process key when it
    cannot be read (an in-memory database, a damaged file) - the picker then works until a restart."""
    from .notify_email import _data_dir_of

    try:
        return mr.messaging_key(_data_dir_of(conn)) or _PROCESS_KEY
    except Exception:  # noqa: BLE001
        return _PROCESS_KEY


def picker_key(key: bytes, address: str) -> str:
    """Review 6: the test picker's key of a notification address - an HMAC under the installation key, so the key and the masked hint
    together never let a client confirm a guessed address offline."""
    return keyed_hash(key, "insights.delivery.test:" + address.lower())[:16]


def mail_ready(conn: sqlite3.Connection) -> bool:
    from . import notify_email

    try:
        return notify_email.load_config(conn) is not None
    except Exception:  # noqa: BLE001
        return False


def setup_problems(conn: sqlite3.Connection, cfg: dict[str, Any]) -> list[str]:
    """Why the delivery cannot be turned on yet ([] = setup is complete). Stable codes the screen words."""
    out = []
    mail_wanted = bool(cfg["email"] or cfg.get("email_users"))
    if not mail_wanted and not cfg["whatsapp"]:
        out.append("no_channel")
    if mail_wanted and not mail_ready(conn):
        out.append("email_not_configured")
    if cfg["whatsapp"] and not cfg["users"]:
        out.append("no_recipients")
    if not ic.switch_on(conn, ic.SW_REPORT):
        out.append("report_off")
    return out


def viewing_problems(conn: sqlite3.Connection, cfg: dict[str, Any]) -> list[str]:
    """SHIFT-AUTO-2670: why the viewing report cannot go out yet ([] = complete)."""
    out = []
    if not cfg["viewing_users"]:
        out.append("viewing_no_recipients")
    elif not mail_ready(conn):
        out.append("email_not_configured")
    if not ic.switch_on(conn, ic.SW_REPORT):
        out.append("report_off")
    return out


@dataclass(frozen=True)
class _Doc:
    """One document's part of the shared schedule: its switch, since when it is on, what it lacks, its planned month and "ready since" keys."""
    on: str
    since: str
    planned: str
    ready: str
    problems: Callable[[sqlite3.Connection, dict[str, Any]], list[str]]


DOCS = {BUILDING: _Doc("enabled", "enabled_at", "planned", READY_KEY, lambda conn, cfg: setup_problems(conn, cfg)),
        VIEWING: _Doc("viewing", "viewing_enabled_at", "viewing", VIEWING_READY_KEY, lambda conn, cfg: viewing_problems(conn, cfg))}


def _reads_report(conn: sqlite3.Connection, p: Any) -> bool:
    return authorize(conn, p, ic.REPORT, INSTALLATION).allowed


def recipients(conn: sqlite3.Connection, chosen: Any = (), may: Callable[[sqlite3.Connection, Any], bool] = _reads_report) -> tuple[list[dict[str, Any]], int]:
    """(the users the report can go to, how many other active users may not read it). `reach` = the WhatsApp reach: ok | no_address |
    no_consent | no_permission (the person does not hold reports.building: nothing is sent to him). MONTHLY-REPORT-EMAIL-2650: `email_reach`
    the same for his own e-mail (ok | no_address | no_permission), `email_hint` the masked address (d***@example.com), `roles` the names of
    his roles. Review 6: a person who may not read the report is only counted - unless he is already `chosen` (then listed by name, so he can
    be taken off, with no hint and no roles). Never a number or an address. SHIFT-AUTO-2670: `may` = who may read what is sent (default the
    building report's permission)."""
    from .notify_email import mask_address
    from .notify_visibility import principal_of
    from .notify_whatsapp import raw_number, resolve_number

    picked = {str(u) for u in chosen}
    out = []
    others = 0
    for r in conn.execute("SELECT id, username, display_name FROM users WHERE active = 1 AND deleted_at IS NULL ORDER BY display_name, username").fetchall():
        p = principal_of(conn, r["id"])
        permitted = p is not None and may(conn, p)
        if not permitted:
            if r["id"] not in picked:
                others += 1
                continue
            out.append({"id": r["id"], "name": r["display_name"] or r["username"], "reach": "no_permission", "email_reach": "no_permission",
                        "email_hint": None, "roles": []})
            continue
        if raw_number(conn, r["id"]) is None:
            reach = "no_address"
        else:
            found = resolve_number(conn, r["id"])
            reach = "ok" if found is not None and found.consent == "granted" else "no_consent"
        own = own_address(conn, r["id"])
        roles = list(dict.fromkeys(b["role_name"] for b in bindings_of(conn, p) if b["effect"] != "deny")) if p is not None else []
        out.append({"id": r["id"], "name": r["display_name"] or r["username"], "reach": reach, "email_reach": "ok" if own else "no_address",
                    "email_hint": mask_address(own) if own else None, "roles": roles[:4]})
    return out, others


def delivery_log(conn: sqlite3.Connection, limit: int = LOG_ROWS, viewing: bool = False) -> list[dict[str, Any]]:
    """MONTHLY-REPORT-EMAIL-2650: the latest rows of the ledger for the delivery card. A person is named, an address only masked (and only
    while it is still a configured notification address); nothing else of the recipient is shown. SHIFT-AUTO-2670: the viewing report's rows
    only with `viewing` (the reader holds audit.read)."""
    from . import notify_email as ne

    try:
        cfg = ne.load_config(conn)
    except Exception:  # noqa: BLE001 - the log never fails because of the mail settings
        cfg = None
    masked = {address_key(a): ne.mask_address(a) for a in (cfg.recipients if cfg else ())}
    names = {r["id"]: r["display_name"] or r["username"] for r in conn.execute("SELECT id, username, display_name FROM users").fetchall()}
    tz = ic.site_zone(conn)
    out = []
    for r in conn.execute("SELECT id, month, channel, recipient_key, user_id, status, reason, attempts, not_before, finished_at, created_at "
                          f"FROM insights_report_sends WHERE {'1' if viewing else OF_DOC[BUILDING]} ORDER BY COALESCE(finished_at, not_before, created_at) DESC, id LIMIT ?",
                          (limit,)).fetchall():
        uid = r["user_id"] or _viewer(r["recipient_key"])
        if uid:
            label, kind = names.get(uid, "—"), "user"
        else:
            label, kind = masked.get(r["recipient_key"]), "address"
        out.append({"id": r["id"], "month": r["month"], "document": VIEWING if _viewer(r["recipient_key"]) else BUILDING, "channel": r["channel"], "recipient": label, "recipient_kind": kind, "status": r["status"],
                    "reason": r["reason"], "attempts": int(r["attempts"] or 0), "at": r["finished_at"] or r["not_before"],
                    "retryable": (r["status"] == "failed" and r["reason"] not in ("claimed", "unknown_outcome"))
                    or (r["status"] == "skipped" and r["reason"] in RETRYABLE_SKIPS),  # what retry_failed queues again
                    "late": _late(r["month"], r["created_at"], tz)})
    return out


def _viewer(recipient_key: Any) -> str | None:
    """The user a viewing-report row is for (`viewing:<user id>`); None for every other row."""
    return recipient_key[len(VIEWING_KEY):] if isinstance(recipient_key, str) and recipient_key.startswith(VIEWING_KEY) else None


def _late(month: str, created_at: str | None, tz: Any) -> bool:
    """Review 7: the row was planned two or more local months after its report month (a month missed while the server was down, or a
    manager's send-again after the month's own window): the log says "sent late"."""
    t = epoch_or_none(created_at)
    if t is None or not isinstance(month, str) or len(month) != 7:
        return False
    local = dt.datetime.fromtimestamp(t, dt.timezone.utc).astimezone(tz)
    try:
        return (local.year * 12 + local.month) - (int(month[:4]) * 12 + int(month[5:])) >= 2
    except ValueError:
        return False


def _last_test_view(conn: sqlite3.Connection, key: str = TEST_KEY) -> dict[str, Any] | None:
    """The last "send a test now": when, by whom (a name), to a masked address, the outcome and whether the PDF went with it."""
    try:
        v = json.loads(get_setting(conn, key, "null") or "null")
    except ValueError:
        return None
    if not isinstance(v, dict):
        return None
    row = conn.execute("SELECT username, display_name FROM users WHERE id = ?", (v.get("by"),)).fetchone() if v.get("by") else None
    return {"at": v.get("at"), "by": (row["display_name"] or row["username"]) if row else None, "to": v.get("to"), "month": v.get("month"),
            "status": v.get("status"), "reason": v.get("reason"), "attached": bool(v.get("attached"))}


def _last_month(conn: sqlite3.Connection, doc: str) -> dict[str, Any] | None:
    """The latest planned month of one document: rows per status, and how many may not have arrived (FIX-UTIL3-2571, CU3-09: never resent
    automatically - for a manual check and send)."""
    of = OF_DOC[doc]
    last = conn.execute(f"SELECT month, status, COUNT(*) AS n FROM insights_report_sends WHERE {of} AND month = (SELECT MAX(month) FROM insights_report_sends WHERE {of}) "
                        "GROUP BY month, status").fetchall()
    if not last:
        return None
    unknown = conn.execute(f"SELECT COUNT(*) FROM insights_report_sends WHERE {of} AND month = ? AND status = 'failed' AND reason = 'unknown_outcome'",
                           (last[0]["month"],)).fetchone()[0]
    return {"month": last[0]["month"], "counts": {r["status"]: r["n"] for r in last}, "unknown": int(unknown)}


def view(conn: sqlite3.Connection, now_ts: float | None = None, *, viewing: bool = False) -> dict[str, Any]:
    """The card. `viewing` = the reader may open the camera viewing report: only then are its part and its log rows in the answer."""
    cfg = load(conn)
    people, others = recipients(conn, [*cfg["users"], *cfg["email_users"]])
    out = {"config": {k: cfg[k] for k in (*EDITABLE, "enabled", "enabled_at")}, "problems": setup_problems(conn, cfg), "email_ready": mail_ready(conn),
           "recipients": people, "ineligible": others, "held_sections": delivery_sections(conn)[1], "planned_month": _state(conn).get("planned"),
           "last": _last_month(conn, BUILDING), "log": delivery_log(conn, viewing=viewing), "last_test": _last_test_view(conn), "addresses": _address_choices(conn),
           "next_send": _next_send(conn, cfg, now_ts), "viewing": None}
    if viewing:
        readers, not_readers = recipients(conn, cfg["viewing_users"], vd.may_read)
        out["viewing"] = {"enabled": cfg["viewing"], "users": cfg["viewing_users"], "problems": viewing_problems(conn, cfg), "recipients": readers, "ineligible": not_readers,
                          "last": _last_month(conn, VIEWING), "last_test": _last_test_view(conn, VIEWING_TEST_KEY), "next_send": _next_send(conn, cfg, now_ts, VIEWING)}
    return out


def _address_choices(conn: sqlite3.Connection) -> list[dict[str, str]]:
    """The notification addresses as the test-send picker shows them: a key (`picker_key`, review 6) and the masked address."""
    from . import notify_email as ne

    try:
        cfg = ne.load_config(conn)
    except Exception:  # noqa: BLE001
        cfg = None
    if not cfg or not cfg.recipients:
        return []
    key = _installation_key(conn)
    return [{"key": picker_key(key, a), "hint": ne.mask_address(a)} for a in cfg.recipients]


def _next_send(conn: sqlite3.Connection, cfg: dict[str, Any], now_ts: float | None = None, doc: str = BUILDING) -> str | None:
    """The next send instant (UTC ISO) while the delivery is on: this month's when still ahead, else next month's (DST-safe: the local wall
    time in the site's zone, services/temperature.local_instant)."""
    if not cfg[DOCS[doc].on]:
        return None
    t = float(now_ts if now_ts is not None else time.time())
    tz = ic.site_zone(conn)
    at = send_instant(t, cfg, tz)
    if at <= t:
        local = dt.datetime.fromtimestamp(t, dt.timezone.utc).astimezone(tz)
        nxt = (local.replace(day=1) + dt.timedelta(days=32)).replace(day=1)
        at = send_instant(nxt.timestamp(), cfg, tz)
    return iso_utc(dt.datetime.fromtimestamp(at, dt.timezone.utc))


def save(conn: sqlite3.Connection, edit: dict[str, Any], enable: bool | None, user_id: str | None, now_ts: float) -> dict[str, Any]:
    """Store the validated edit and, when asked, the enable switch. Turning ON re-checks the whole setup (`Invalid('setup_incomplete')`).
    SHIFT-AUTO-2670: the viewing report's switch is part of the edit (`viewing`); it has its own setup check and its own "on since"."""
    before = load(conn)
    cfg = {**before, **edit}
    if cfg["viewing"] and (not before["viewing"] or cfg["viewing_users"] != before["viewing_users"]):
        lacking = [p for p in viewing_problems(conn, cfg) if p != "report_off"]
        if lacking:
            raise Invalid("setup_incomplete", lacking)
    if cfg["viewing"] and not before["viewing"]:
        cfg.update(viewing_enabled_at=iso_utc(dt.datetime.fromtimestamp(now_ts, dt.timezone.utc)), viewing_enabled_by=user_id)
    if cfg.get("sections_known") is None:
        cfg["sections_known"] = list(ic.SECTIONS)  # review 2: first stored by this version - set up with every section it has
    if enable is True and not cfg["enabled"]:
        problems = setup_problems(conn, cfg)
        if problems:
            raise Invalid("setup_incomplete", problems)
        cfg.update(enabled=True, enabled_at=iso_utc(dt.datetime.fromtimestamp(now_ts, dt.timezone.utc)), enabled_by=user_id)
    elif enable is False:
        cfg.update(enabled=False)
    elif cfg["enabled"]:
        problems = [p for p in setup_problems(conn, cfg) if p != "report_off"]
        if problems:  # an edit that would leave an enabled delivery without a channel / recipients is refused, not silently disabled
            raise Invalid("setup_incomplete", problems)
    set_setting(conn, CONFIG_KEY, json.dumps(cfg, ensure_ascii=False, sort_keys=True))
    return cfg


# ---------------------------------------------------------------- when

def previous_month(now_ts: float, tz: Any) -> str:
    first = dt.datetime.fromtimestamp(now_ts, dt.timezone.utc).astimezone(tz).replace(day=1)
    p = first - dt.timedelta(days=1)
    return f"{p.year:04d}-{p.month:02d}"


def send_instant(now_ts: float, cfg: dict[str, Any], tz: Any) -> float:
    """The unix instant of this local month's send time (day `dom`, time `at`)."""
    from .temperature import local_instant

    now = dt.datetime.fromtimestamp(now_ts, dt.timezone.utc).astimezone(tz)
    return local_instant(dt.date(now.year, now.month, int(cfg["dom"])), int(cfg["at"][:2]) * 60 + int(cfg["at"][3:]), tz)


def due(conn: sqlite3.Connection, now_ts: float, doc: str = BUILDING) -> str | None:
    """The month of this document to plan now, or None: delivery on, setup complete, the send time of this month has come, it is not before the moment the
    delivery was enabled, and the month has not been planned yet."""
    cfg, d = load(conn), DOCS[doc]
    if not cfg[d.on] or d.problems(conn, cfg):
        return None
    tz = ic.site_zone(conn)
    at = send_instant(now_ts, cfg, tz)
    if now_ts < at or not cfg[d.since] or at < ic.ts_of(cfg[d.since]):
        return None
    month = previous_month(now_ts, tz)
    return None if _state(conn).get(d.planned) == month else month


def _note_ready(conn: sqlite3.Connection, now_ts: float, doc: str = BUILDING) -> None:
    """Re-review L2: keep since when the delivery has been on with a complete setup (report switch on, channel and mail ready, recipients) -
    written only when that changes. `missed` catches a month up only when this began before the month's send time."""
    d = DOCS[doc]
    try:
        cfg = load(conn)
        ready = bool(cfg[d.on] and cfg[d.since]) and not d.problems(conn, cfg)
        since = get_setting(conn, d.ready, "") or ""
    except Exception:  # noqa: BLE001 - an unreadable state is "not ready" (nothing is caught up)
        return
    if ready and not since:
        set_setting(conn, d.ready, iso_utc(dt.datetime.fromtimestamp(now_ts, dt.timezone.utc)))
    elif not ready and since:
        set_setting(conn, d.ready, "")


def missed(conn: sqlite3.Connection, now_ts: float, doc: str = BUILDING) -> tuple[str, bool] | None:
    """Review 7: the report whose send time fell in the PREVIOUS local month but that was never planned (the server was down from the send
    time to that month's end, so `due` never saw it). (month, True) = send it now, late (the first LATE_DAYS days of this month); (month,
    False) = too late, record it `skipped / missed`; None = nothing was missed. One month back only; never a month before `enabled_at`.
    Re-review L2: only when the delivery was on with a complete setup since before that month's send time (READY_KEY): a month the site
    could not send then (report switch off, mail not set up) is never sent late because the setup was finished afterwards."""
    cfg, d = load(conn), DOCS[doc]
    if not cfg[d.on] or not cfg[d.since] or d.problems(conn, cfg):
        return None
    tz = ic.site_zone(conn)
    local = dt.datetime.fromtimestamp(now_ts, dt.timezone.utc).astimezone(tz)
    before = local.replace(day=1) - dt.timedelta(days=1)  # a day of the previous local month
    at = send_instant(before.timestamp(), cfg, tz)  # that month's send time
    if at > now_ts or at < ic.ts_of(cfg[d.since]):
        return None
    since = epoch_or_none(get_setting(conn, d.ready, "") or None)
    if since is None or since > at:  # re-review L2: the setup was not complete at that send time - never sent late for a setup finished later
        return None
    month = previous_month(before.timestamp(), tz)
    planned = _state(conn).get(d.planned)
    if isinstance(planned, str) and planned >= month:
        return None
    if conn.execute(f"SELECT 1 FROM insights_report_sends WHERE month = ? AND {OF_DOC[doc]} LIMIT 1", (month,)).fetchone() is not None:
        return None
    return month, local.day <= LATE_DAYS


def plan(conn: sqlite3.Connection, month: str, now_ts: float, skip: str | None = None, doc: str = BUILDING) -> int:
    """One row per recipient for `month`. Returns the rows made (0 is fine: the month is still marked planned). `skip` = the rows are recorded
    `skipped` with that reason instead of queued (review 7: `missed`)."""
    cfg = load(conn)
    stamp = iso_utc(dt.datetime.fromtimestamp(now_ts, dt.timezone.utc))
    n = 0
    each = cfg["lang"] == "recipient"
    fixed = cfg["lang"] if cfg["lang"] in ("he", "en") else "he"
    status, finished = ("skipped", stamp) if skip else ("queued", None)

    def add(channel: str, key: str, user_id: str | None, lang: str) -> None:
        nonlocal n
        cur = conn.execute("""INSERT OR IGNORE INTO insights_report_sends(id, month, channel, recipient_key, user_id, lang, status, reason, not_before, finished_at, created_by, created_at)
                              VALUES (?,?,?,?,?,?,?,?,?,?,?,?)""", (new_id(), month, channel, key, user_id, lang, status, skip, stamp, finished,
                                                                  cfg["enabled_by" if doc == BUILDING else "viewing_enabled_by"], stamp))
        n += cur.rowcount

    if doc == VIEWING:  # SHIFT-AUTO-2670: each chosen reader, his own address; no user_id in the row (VIEWING_KEY says why)
        from .notify_delivery_lang import user_langs

        by_user = user_langs(conn, cfg["viewing_users"]) if each else {}
        for uid in cfg["viewing_users"]:
            add("email", VIEWING_KEY + uid, None, by_user.get(uid, "he") if each else fixed)
        set_setting(conn, STATE_KEY, json.dumps({**_state(conn), DOCS[VIEWING].planned: month}))
        return n

    # MONTHLY-REPORT-EMAIL-2650: a chosen person at his own address. Review 11: when that address is also a notification address he gets his
    # OWN view (his permissions), once - the group row for that address is not planned. Only while he may read the report: a person who lost
    # the permission is skipped, and the address then keeps the notification-address copy it always had.
    own_of = {uid: own_address(conn, uid) for uid in cfg.get("email_users") or []}
    personal = {a.lower() for uid, a in own_of.items() if a and _may_read(conn, uid)}
    if cfg["email"]:
        from . import notify_email
        from .notify_delivery_lang import address_langs

        mail = notify_email.load_config(conn)
        addresses = [a for a in (mail.recipients if mail else ()) if a.lower() not in personal]
        by_address = address_langs(conn, addresses) if each else {}
        for a in addresses:
            add("email", address_key(a), None, by_address.get(a, "he") if each else fixed)
    if own_of:
        from .notify_delivery_lang import user_langs

        by_user = user_langs(conn, list(own_of)) if each else {}
        for uid in own_of:
            add("email", "u:" + uid, uid, by_user.get(uid, "he") if each else fixed)
    if cfg["whatsapp"]:
        from .notify_delivery_lang import user_langs

        by_user = user_langs(conn, list(cfg["users"])) if each else {}
        for uid in cfg["users"]:
            add("whatsapp", uid, uid, by_user.get(uid, "he") if each else fixed)
    set_setting(conn, STATE_KEY, json.dumps({**_state(conn), "planned": month}))
    return n


# ---------------------------------------------------------------- the message

def build_model(conn: sqlite3.Connection, principal: Any, month: str, lang: str, now_ts: float, store: Any = None, water_store: Any = None) -> dict[str, Any] | None:
    """The report model as `principal` may read it (None when he may not read the report at all)."""
    from . import building_report as rep

    if not authorize(conn, principal, ic.REPORT, INSTALLATION).allowed or not ic.switch_on(conn, ic.SW_REPORT):
        return None
    return rep.build(conn, principal, delivery_sections(conn)[0], month, lang, now_ts, store=store, water_store=water_store,
                     **access.build_args(conn, principal))


def delivery_sections(conn: sqlite3.Connection) -> tuple[list[str], list[str]]:
    """Review 2: (the sections the monthly delivery sends, the sections it holds out). A section a newer version added joins the on-screen
    report at once (insights_common.load), but the DELIVERY keeps exactly the sections it was set up with until a manager saves the report's
    section choice (which marks every section as known): nothing new goes out by mail without someone choosing it. A delivery first stored
    by this version knows every section it has."""
    chosen = list(ic.load(conn)["report"]["sections"])
    seen = load(conn)["sections_known"]
    known = set(ic.known_sections(conn)) | set(ic.SECTIONS if seen is None else seen)
    return [s for s in chosen if s in known] or ["summary"], [s for s in chosen if s not in known]


def _certificate_module() -> Any | None:
    try:
        from . import recording_certificate as rc  # RECORDING-CERT-2650; absent from a build without it
    except ImportError:
        return None
    return rc if callable(getattr(rc, "attachment", None)) else None


def certificate_available() -> bool:
    """Re-review M3: this build has the recording certificate's pull (the card offers the switch only then)."""
    return _certificate_module() is not None


def certificate_ready(db: Database, month: str) -> bool | None:
    """Re-review L1: the month's final certificate exists - the newest certificate of the month covers the whole month (`complete`: the
    automatic one issued after the month's last night, or one issued by hand after the month ended). None = unknown (the module has no
    `newest_for_month`, or it failed): then nothing is waited for."""
    rc = _certificate_module()
    newest = getattr(rc, "newest_for_month", None) if rc is not None else None
    if not callable(newest):
        return None
    try:
        with db.connection(mode="read", label="insights.delivery.cert_ready") as conn:
            row = newest(conn, month)
    except Exception:  # noqa: BLE001 - an unreadable state waits for nothing
        return None
    return bool(row and row.get("complete"))


def month_send_instant(conn: sqlite3.Connection, cfg: dict[str, Any], month: str) -> float:
    """The scheduled send instant of `month`'s report: day `dom`, time `at` of the following local month."""
    tz = ic.site_zone(conn)
    y, m = int(month[:4]), int(month[5:7])
    nxt = dt.datetime(y + (m == 12), m % 12 + 1, 15, 12, tzinfo=tz)
    return send_instant(nxt.timestamp(), cfg, tz)


def _cert_decisions(conn: sqlite3.Connection) -> dict[str, Any]:
    try:
        v = json.loads(get_setting(conn, CERT_KEY, "{}") or "{}")
    except ValueError:
        return {}
    return v if isinstance(v, dict) else {}


def _decide_certificate(db: Database, month: str, attach: bool, now_ts: float, why: str = "not_ready") -> bool:
    """Store the month's decision once; a decision already stored wins (two passes deciding at once agree on the first). Returns it.
    `why` (when not attached): `not_ready` (no final certificate by the end of the wait) or `unusable` (it exists but could not be attached)."""
    with db.connection(label="insights.delivery.cert_decide") as conn:
        cur = _cert_decisions(conn)
        got = cur.get(month)
        if isinstance(got, dict) and isinstance(got.get("attach"), bool):
            return got["attach"]
        cur[month] = {"attach": attach, "why": None if attach else why, "at": iso_utc(dt.datetime.fromtimestamp(now_ts, dt.timezone.utc))}
        keep = dict(sorted(cur.items())[-6:])
        keep[month] = cur[month]  # an old month sent again keeps its own decision too
        set_setting(conn, CERT_KEY, json.dumps(keep, sort_keys=True))
    return attach


def _cert_why(db: Database, month: str) -> str:
    with db.connection(mode="read", label="insights.delivery.cert_why") as conn:
        got = _cert_decisions(conn).get(month)
    why = got.get("why") if isinstance(got, dict) else None
    return why if why in ("not_ready", "unusable") else "not_ready"


def certificate_of(db: Database, settings: Any, month: str, lang: str, room: int, cache: dict[tuple[str, str], Any] | None = None) -> Any | None:
    """2.64.0 (one release with RECORDING-CERT-2650): the month's signed recording certificate as a second attachment, through that row's
    pull `recording_certificate.attachment(db, settings, month, lang) -> (file name, PDF bytes) | None`. Degrades cleanly to None - the mail
    then goes with the report alone - when that module is not in this build, has no such hook, has no certificate for the month, cannot
    make its PDF now, or raises; and when the certificate does not fit in `room` (the bytes left under the one attachment cap, so the
    message never grows past the size the mail channel accepts). The reader of a certificate needs `reports.building`, which every
    recipient of the report already holds. One pull per (month, language) per pass (`cache`). Re-review: asked for only when the
    delivery's own certificate switch is on (M3); a file name the send would refuse is dropped here, by the same rule (M1)."""
    from . import notify_email as ne

    if settings is None:
        return None
    key = (month, lang)
    if cache is not None and key in cache:
        got = cache[key]
    else:
        got = None
        rc = _certificate_module()
        if rc is not None:
            try:
                answer = rc.attachment(db, settings, month, lang)
                if answer:
                    name, data = answer
                    if not ne.attachment_name_ok(name):  # re-review M1: the send's own name rule, checked here - never a failed month
                        log.warning("insights delivery: the recording certificate of %s has an unusable file name", month)
                    elif isinstance(data, (bytes, bytearray)) and bytes(data[:5]) == b"%PDF-":
                        got = ne.Attachment(name, bytes(data))
            except Exception:  # noqa: BLE001 - the report goes without the certificate, never fails because of it
                log.warning("insights delivery: the recording certificate of %s could not be attached", month)
        if cache is not None:
            cache[key] = got
    return got if got is not None and len(got.data) <= room else None


def certificate_reader(conn: sqlite3.Connection, principal: Any) -> bool:
    """REPORTS-SCOPE-2660: the signed certificate names every camera and cannot be cut (routers/recording_certificate.py `_reader`), so it
    goes along only with the mail of a person from whom no deny takes a camera away. Anybody else's mail does not carry it and does not
    mention it - he could not download it in Arx either."""
    from .access import denied_cameras

    return not denied_cameras(conn, principal, ic.REPORT)


def _signs_ltr(lang: str) -> Callable[[str], str]:
    """In a Hebrew line a leading "+" / "-" or a currency sign lands on the far side of its number in a mail or chat client too ("6.8%-"):
    the fallback PDF's left-to-right mark before each signed number, amount and percentage (building_report_extra.rtl_numbers, review 4,
    shared since re-review L3) fixes the text and the HTML body and the WhatsApp text alike. An English line is left as it is."""
    if lang != "he":
        return lambda text: text
    from .building_report_extra import rtl_numbers

    return rtl_numbers


def whatsapp_text(model: dict[str, Any]) -> str:
    from . import building_report as rep
    from .notify_whatsapp import TEXT_MAX, clean

    lang = model["lang"]
    L = rep.LABELS[lang]
    foot = "הדוח המלא (PDF) זמין ב-Arx." if lang == "he" else "The full PDF report is available in Arx."
    lines = [f'{L["title"]} · ⁦{model["month"]}⁩']
    signs = _signs_ltr(lang)  # after `clean`, which strips every bidi mark
    lines += [f'{clean(x["title"], 30)}: {signs(clean(x["text"], 160))}' for x in model["data"].get("summary") or []]
    unmeasured = rep.unmeasured_parts(model)  # PROOF-FIX-2641: no night of the month was checked - said, never "nothing to report"
    if unmeasured:
        lines.append(f"{clean(unmeasured[0], 30)}: {clean(unmeasured[1], 120)}")
    quiet = rep.nothing_line(model)  # owner 13.12: the empty sections in one short line, never one line each
    if quiet:
        lines.append(clean(quiet, 200))
    out = "\n".join([*lines, foot])
    return out if len(out) <= TEXT_MAX else "\n".join([*lines[:1], *lines[1:][: max(0, TEXT_MAX // 60)], foot])[:TEXT_MAX]


def email_message(model: dict[str, Any], link_base: str = "", pdf: bytes | None = None, *, test: bool = False, extra: tuple[Any, ...] = (),
                  cert_missing: bool = False, cert_why: str | None = None) -> Any:
    """NOTIFY-LANG-SENDERS-2520: an English report mail is English through and through - the footer, no right-to-left marks, a left-to-right
    page (before, it carried the Hebrew footer and a right-to-left page). MONTHLY-REPORT-EMAIL-2650: `pdf` = the full report attached (the
    note says so); the summary lines are the report's own (also when the summary section is not chosen); `test` marks the subject."""
    from . import building_report as rep
    from . import notify_email as ne
    from .building_report_extra import month_name
    from .notify_delivery_lang import word

    lang = model["lang"]
    L = rep.LABELS[lang]
    summary = model["data"].get("summary") or rep.summary(model["data"], lang)
    signs = _signs_ltr(lang)
    rows = [(x["title"], signs(x["text"])) for x in summary]
    unmeasured = rep.unmeasured_parts(model)  # PROOF-FIX-2641: no night of the month was checked - said, never "nothing to report"
    if unmeasured:
        rows.append(unmeasured)
    quiet = rep.nothing_parts(model)  # owner 13.12: the sections with nothing to report, named once in one short line at the end
    if quiet:
        rows.append(quiet)
    site = ((model.get("site") or {}).get("name") or "").strip()
    intro = f'{L["month"]}: {model["month"]}' + (f" · {site}" if site else "")
    if pdf is not None:
        note = "הדוח המלא מצורף כקובץ PDF." if lang == "he" else "The full report is attached as a PDF."
        if extra:  # RECORDING-CERT-2650 (same release): the month's signed recording certificate goes along
            note += " " + ("גם תעודת ההקלטה החתומה של החודש מצורפת." if lang == "he" else "The month's signed recording certificate is attached too.")
        elif cert_missing and cert_why == "unusable":  # re-review L1: the switch is on; the certificate exists but could not go along
            note += " " + ("תעודת ההקלטה החתומה של החודש לא צורפה הפעם; אפשר להוריד אותה ב-Arx." if lang == "he"
                           else "The month's signed recording certificate is not attached this time; it can be downloaded in Arx.")
        elif cert_missing:  # re-review L1: the switch is on, but the month's certificate was not ready when the month was decided
            note += " " + ("תעודת ההקלטה החתומה של החודש עוד לא הייתה מוכנה; אפשר להוריד אותה ב-Arx." if lang == "he"
                           else "The month's signed recording certificate was not ready yet; it can be downloaded in Arx.")
    else:
        note = "הדוח המלא (PDF) זמין להורדה ב-Arx." if lang == "he" else "The full PDF report is available for download in Arx."
    link = f"{link_base}/#/tickets/reports/building" if link_base else ""
    footer = word(ne.FOOTER, lang)
    text = "\n".join([ne._rtl(L["title"], lang), ne._rtl(intro, lang), "", *[ne._rtl(f"{k}: {v}", lang) for k, v in rows], "", ne._rtl(note, lang), "",
                      ne._rtl(footer, lang)])
    mark = ("[בדיקה] " if lang == "he" else "[Test] ") if test else ""
    # review 9: one header line whatever the site name holds (a line break in it would fail every row as `invalid`)
    subject = ne.oneline(f'{mark}Arx · {L["title"]} {model["month"]}' + (f" · {site}" if site else ""), ne.MAX_SUBJECT)
    files = ((ne.Attachment(rep.filename(model), pdf), *extra) if pdf is not None else ())
    title = f'{L["title"]} · {month_name(model["month"], lang)}'
    return ne.Rendered(subject, text, ne._page(title, rows, "info", link, footer, f"{intro} · {note}", cta=False, lang=lang), files)


# ---------------------------------------------------------------- sending

def _table(name: str) -> str:
    """SHIFT-AUTO-2670: a ledger table's name for a statement - one of TABLES, never a value from outside."""
    if name not in TABLES:
        raise ValueError("unknown send ledger")
    return name


def _finish(db: Database, sid: str, status: str, reason: str | None, now_ts: float, *, attempts: int | None = None, not_before: str | None = None,
            table: str = TABLE) -> None:
    t = _table(table)
    stamp = iso_utc(dt.datetime.fromtimestamp(now_ts, dt.timezone.utc))
    with db.connection(label="insights.delivery.finish") as conn:
        if status in ("held", "retry"):
            conn.execute(f"UPDATE {t} SET status = ?, reason = ?, finished_at = NULL, not_before = COALESCE(?, not_before), attempts = COALESCE(?, attempts) WHERE id = ?",
                         (status, reason, not_before, attempts, sid))
        else:
            conn.execute(f"UPDATE {t} SET status = ?, reason = ?, finished_at = ?, attempts = COALESCE(?, attempts) WHERE id = ?", (status, reason, stamp, attempts, sid))


def _claim(db: Database, sid: str, now_ts: float, table: str = TABLE) -> bool:
    """CU2-19: take the row BEFORE anything leaves, in its own committed transaction (the table has no `sending` state, so a claimed row
    reads `failed`). FIX-UTIL3-2571 (CU3-09): the claim's reason is `claimed` - nothing has left yet; `_begin_send` turns it into
    `unknown_outcome` (committed) right before the hand-over. A restart in between leaves `claimed`, which `_recover` requeues: the
    report is never lost to a restart and never sent twice. `_finish` overwrites it with the real result."""
    stamp = iso_utc(dt.datetime.fromtimestamp(now_ts, dt.timezone.utc))
    with db.connection(label="insights.delivery.claim") as conn:
        return conn.execute(f"UPDATE {_table(table)} SET status = 'failed', reason = 'claimed', finished_at = ? WHERE id = ? AND status IN ('queued','held','retry')",
                            (stamp, sid)).rowcount == 1


class _ClaimLost(Exception):
    """The row is no longer this pass's claim (requeued by `_recover` meanwhile): nothing is sent and the row is not touched."""


def _begin_send(db: Database, row: dict[str, Any], now_ts: float, table: str = TABLE) -> None:
    """CU3-09: the last step before the message is handed over - committed first, so from here on a restart reads "may have left"
    (`unknown_outcome`, never resent). Conditional on this pass's claim: a lost claim raises `_ClaimLost` and nothing leaves."""
    stamp = iso_utc(dt.datetime.fromtimestamp(now_ts, dt.timezone.utc))
    with db.connection(label="insights.delivery.begin") as conn:
        ok = conn.execute(f"UPDATE {_table(table)} SET reason = 'unknown_outcome', finished_at = ? WHERE id = ? AND status = 'failed' AND reason = 'claimed'",
                          (stamp, row["id"])).rowcount == 1
    if not ok:
        raise _ClaimLost(row["id"])
    row["_send_begun"] = True  # CU2-19: from here on an exception means "may have left", never a retry


def _recover(conn: sqlite3.Connection, now_ts: float, table: str = TABLE) -> int:
    """CU3-09: rows a restart left between the claim and the hand-over (`claimed`, older than CLAIM_STALE_S) provably did not leave -
    they go back to `retry` (one attempt counted; after MAX_ATTEMPTS they are `failed` / `internal`). `unknown_outcome` rows are never
    touched: they may have left; the delivery card counts them for a manual check."""
    t = _table(table)
    cutoff = iso_utc(dt.datetime.fromtimestamp(now_ts - CLAIM_STALE_S, dt.timezone.utc))
    stamp = iso_utc(dt.datetime.fromtimestamp(now_ts, dt.timezone.utc))
    n = conn.execute(f"UPDATE {t} SET status = 'retry', reason = 'restart_before_send', finished_at = NULL, not_before = ?, attempts = attempts + 1 "
                     "WHERE status = 'failed' AND reason = 'claimed' AND finished_at < ? AND attempts + 1 < ?", (stamp, cutoff, MAX_ATTEMPTS)).rowcount
    n += conn.execute(f"UPDATE {t} SET reason = 'internal', finished_at = ?, attempts = attempts + 1 "
                      "WHERE status = 'failed' AND reason = 'claimed' AND finished_at < ?", (stamp, cutoff)).rowcount
    return n


def _send_whatsapp(db: Database, row: dict[str, Any], digits: str, text: str, now: dt.datetime, *, use_key: str = USE_KEY,
                   begin: Callable[[Database, dict[str, Any], float], None] | None = None, kind: str = "message") -> tuple[str, str | None]:
    """One message through the shared account, pacing and adapter (the same path as every other sender). (status, reason).
    SHIFT-AUTO-2670: the shift summary sends through it too, with its own use (`use_key`), its own ledger's last step before the hand-over
    (`begin`; default this module's `_begin_send`) and, for "send me a test now", the pacing kind `test`."""
    from .notify_whatsapp import _messaging_key, transport
    from .tickets.channel import NOT_SENT, REFUSED, SENT, OutboundMessage, Recipient
    from .tickets.channel_whatsapp import WhatsAppChannel

    svc = mr.accounts_service(db)
    account = svc.resolve(use_key)
    if account is None or not account.value:
        return "failed", "channel_unavailable"
    if not svc.status(account.key).sendable:
        return "held", "channel_down"  # CU2-20: nothing was tried - a hold, not an attempt
    gate = ma.PacingGate(mr.DbSendLedger(db))
    rkey = mr.recipient_key(_messaging_key(db), digits)
    decision, held = gate.reserve(account_key=account.key, pacing=svc.pacing(account.key), use_key=use_key, recipient_key=rkey, kind=kind,
                                  now=now)  # CAL-BILL-2580 (CU4-16): check + ledger row in one step, before the send
    if not decision.allowed:
        return "held", "rate_limited"  # CU2-20: the shared pacing says "not now" - a hold, not an attempt
    msg = OutboundMessage(outbox_id=row["id"], channel="whatsapp", purpose="notify", recipient=Recipient(None, phone=digits), text=text, account=account)
    (begin or _begin_send)(db, row, now.timestamp())  # CU3-09: committed "may have left" before the hand-over (raises _ClaimLost: nothing sent)
    result = WhatsAppChannel(transport(), svc).send(msg)
    try:
        svc.note_result(account.key, result)
    except Exception:  # noqa: BLE001 - bookkeeping after the message left must not turn it into a retry
        log.warning("insights report send result note failed")
    if not result.may_have_left:
        try:
            gate.release(held)  # CU4-16: provably not sent - the reserved slot no longer counts
        except Exception:  # noqa: BLE001
            log.warning("insights report send ledger release failed")
    if result.outcome == SENT:
        return "sent", None
    if result.outcome == REFUSED:
        return "failed", "provider_refused"
    if result.outcome == NOT_SENT:
        return "retry", result.outcome_code or "not_sent"
    return "failed", "unknown_outcome"  # it may have left: never retried


def _retry_or_fail(db: Database, row: dict[str, Any], reason: str | None, ts: float, now: dt.datetime, out: dict[str, int], table: str = TABLE) -> None:
    attempts = int(row["attempts"] or 0) + 1
    if attempts < MAX_ATTEMPTS:
        wait = RETRY_STEPS_MIN[min(attempts, len(RETRY_STEPS_MIN)) - 1]  # MONTHLY-REPORT-EMAIL-2650: 5, 20, 60 minutes
        _finish(db, row["id"], "retry", reason, ts, attempts=attempts, not_before=iso_utc(now + dt.timedelta(minutes=wait)), table=table)
        out["retry"] += 1
    else:
        _finish(db, row["id"], "failed", reason, ts, attempts=attempts, table=table)
        out["failed"] += 1


def _hold_or_fail(db: Database, row: dict[str, Any], reason: str | None, ts: float, now: dt.datetime, out: dict[str, int], table: str = TABLE,
                  hold_max_s: float = HOLD_MAX_S) -> None:
    """CU2-20: the WhatsApp channel is down or the account's pacing holds the send - nothing was tried, so no attempt is counted. The row waits
    half its age (5 to 60 minutes) and is tried again; once it has waited HOLD_MAX_S since it was planned it is settled `failed` with the hold's
    reason (honest: the report did not leave), never retried forever and never "unknown" (nothing was sent)."""
    born = epoch_or_none(row.get("created_at")) or epoch_or_none(row.get("not_before"))
    age = max(0.0, ts - born) if born is not None else hold_max_s  # no readable plan time: never held without a bound
    if age >= hold_max_s:
        _finish(db, row["id"], "failed", reason, ts, table=table)
        out["failed"] += 1
        return
    wait = min(HOLD_STEP_MAX_S, max(HOLD_STEP_MIN_S, age / 2))
    _finish(db, row["id"], "held", reason, ts, not_before=iso_utc(now + dt.timedelta(seconds=wait)), table=table)
    out["held"] += 1


def pdf_of(model: dict[str, Any], cache: dict[str, tuple[bytes | None, str | None]] | None = None) -> tuple[bytes | None, str | None]:
    """MONTHLY-REPORT-EMAIL-2650: (the report's PDF, None) or (None, why): `pdf_timeout` (tried again with the row), `pdf_unavailable`,
    `pdf_page_limit`, `pdf_too_large` (over the mail's attachment cap too). One render per distinct report (its digest) per pass."""
    from . import building_report_pdf as bpdf
    from .notify_email import MAX_ATTACHMENT_BYTES

    key = str(model.get("digest") or "")
    if cache is not None and key in cache:
        return cache[key]
    try:
        data = bpdf.render(model)
        got: tuple[bytes | None, str | None] = (data, None) if len(data) <= MAX_ATTACHMENT_BYTES else (None, "pdf_too_large")
    except bpdf.PdfError as e:
        got = (None, e.code if e.code in ("pdf_timeout", "pdf_page_limit", "pdf_too_large") else "pdf_unavailable")
    except Exception:  # noqa: BLE001 - a broken render never stops the month: the text goes alone
        log.warning("insights report pdf render failed")
        got = (None, "pdf_unavailable")
    if cache is not None:
        cache[key] = got
    return got


@dataclass
class _Budget:
    """Re-review M2: one pass's time and heavy-step budget (PASS_BUDGET_S, one row's heavy step)."""
    started: float
    heavy: bool = False

    def over(self) -> bool:
        return _clock() - self.started >= PASS_BUDGET_S


def _release(db: Database, row: dict[str, Any]) -> None:
    """Re-review M2: hand a claimed row back exactly as it was before the claim (status, reason, finished_at; attempts untouched) - nothing
    left, so the next pass takes it as if this one never had. A row no longer this pass's claim is not touched."""
    with db.connection(label="insights.delivery.release") as conn:
        conn.execute("UPDATE insights_report_sends SET status = ?, reason = ?, finished_at = ? WHERE id = ? AND status = 'failed' AND reason = 'claimed'",
                     (row["status"], row["reason"], row["finished_at"], row["id"]))


def _deliver_email(db: Database, row: dict[str, Any], ts: float, now: dt.datetime, out: dict[str, int], store: Any,
                   pdfs: dict[str, tuple[bytes | None, str | None]] | None = None, water_store: Any = None, settings: Any = None,
                   certs: dict[tuple[str, str], Any] | None = None, budget: _Budget | None = None) -> None:
    from . import notify_email as ne
    from .notify_visibility import principal_of

    month = row["month"]
    personal = bool(row.get("user_id"))
    with db.connection(mode="read", label="insights.delivery.mail") as conn:
        cfg = ne.load_config(conn)
        dcfg = load(conn)
        attach = dcfg["attach_pdf"]
        # re-review M3: the certificate only when its own switch is on (and the report's PDF goes along)
        want_cert = bool(attach and dcfg["attach_certificate"] and settings is not None and certificate_available())
        decision = _cert_decisions(conn).get(month) if want_cert else None
        send_at = month_send_instant(conn, dcfg, month) if want_cert else 0.0
        target = None
        if personal:  # a chosen person: his own address, his own permissions
            target = own_address(conn, row["user_id"])
            who = principal_of(conn, row["user_id"])
        else:
            if cfg is not None:
                target = next((a for a in cfg.recipients if address_key(a) == row["recipient_key"]), None)
            who = principal_of(conn, row["created_by"]) if row["created_by"] else None
        model = build_model(conn, who, month, row["lang"], ts, store, water_store) if who is not None else None
        want_cert = want_cert and who is not None and certificate_reader(conn, who)  # REPORTS-SCOPE-2660: his own view, without it
    if cfg is None or (target is None and not personal):
        _finish(db, row["id"], "skipped", "email_not_configured", ts)
        out["skipped"] += 1
        return
    if target is None:
        _finish(db, row["id"], "skipped", "no_address", ts)
        out["skipped"] += 1
        return
    if model is None:
        _finish(db, row["id"], "skipped", "not_permitted", ts)
        out["skipped"] += 1
        return
    decided = decision.get("attach") if isinstance(decision, dict) and isinstance(decision.get("attach"), bool) else None
    ready = certificate_ready(db, month) if want_cert and decided is None else None
    if want_cert and decided is None and ready is False:
        if ts < send_at + CERT_WAIT_S:
            # re-review L1: the month's final certificate is not there yet - wait for it (nothing left, no attempt), at most CERT_WAIT_S
            look = min(ts + CERT_LOOK_S, send_at + CERT_WAIT_S)
            _finish(db, row["id"], "held", "certificate_wait", ts, not_before=iso_utc(dt.datetime.fromtimestamp(look, dt.timezone.utc)))
            out["held"] += 1
            return
        decided = _decide_certificate(db, month, False, ts, "not_ready")  # the wait is over: the month goes without it (never a partial one)
    heavy = (attach and str(model.get("digest") or "") not in (pdfs if pdfs is not None else {})) or \
            (want_cert and decided is not False and (month, row["lang"]) not in (certs if certs is not None else {}))
    if heavy and budget is not None and budget.heavy:
        _release(db, row)  # re-review M2: this pass already made its one heavy step - the next pass takes the row
        out["deferred"] = out.get("deferred", 0) + 1
        return
    pdf, why = pdf_of(model, pdfs) if attach else (None, None)
    if heavy and budget is not None:
        budget.heavy = True
    if why in PDF_TRANSIENT and int(row["attempts"] or 0) + 1 < MAX_ATTEMPTS:
        _retry_or_fail(db, row, why, ts, now, out)  # nothing left yet: the render is tried again with the row (the last attempt sends the text)
        return
    cert, cert_missing, cert_why = None, False, None
    if want_cert and pdf is not None:
        if decided is not False:
            cert = certificate_of(db, settings, month, row["lang"], ne.MAX_ATTACHMENT_BYTES - len(pdf), certs)
        if decided is None:  # re-review L1: decided once for the month - every recipient of the month gets the same files
            decided = _decide_certificate(db, month, cert is not None, ts, "unusable" if ready else "not_ready")
            cert = cert if decided else None
        if decided and cert is None:
            if int(row["attempts"] or 0) + 1 < MAX_ATTEMPTS:  # the month carries it, this pull failed: tried again with the row
                _retry_or_fail(db, row, "certificate_unavailable", ts, now, out)
                return
            cert_missing, cert_why = True, "unusable"  # the last attempt goes without it, and says so
        elif not decided:
            cert_missing, cert_why = True, _cert_why(db, month)
    mail = email_message(model, cfg.link_base, pdf, extra=(cert,) if cert is not None else (), cert_missing=cert_missing, cert_why=cert_why)
    _hand_over_mail(db, row, cfg, target, mail, why, ts, now, out)  # `why` = sent without the file, and the reason


def _deliver_viewing(db: Database, row: dict[str, Any], reader: str, ts: float, now: dt.datetime, out: dict[str, int], budget: _Budget | None) -> None:
    """SHIFT-AUTO-2670: one reader's camera viewing report. His right to open it is asked here, for this mail, whatever the list says; the report
    is built with his own reach. One per pass (its PDF is the pass's heavy step). A row that cannot go (no right, no mail, no address) is
    settled at once, like the building report's: only a report that would really be built waits for the next pass."""
    from . import building_report as rep
    from . import notify_email as ne
    from .notify_visibility import principal_of

    model: dict[str, Any] | None = None
    site = ""
    deferred = False
    with db.connection(mode="read", label="insights.delivery.viewing") as conn:
        who = principal_of(conn, reader)
        allowed = who is not None and vd.may_read(conn, who)
        cfg, target = ne.load_config(conn), own_address(conn, reader)
        lacking = "viewing_not_permitted" if not allowed else "email_not_configured" if cfg is None else "no_address" if target is None else None
        if lacking is None and budget is not None and budget.heavy:
            deferred = True  # this pass already made its one heavy step: the report is built by the next pass
        elif lacking is None:
            try:
                model = vd.build_model(conn, who, row["month"], row["lang"], ts)
                site = (rep.site_of(conn).get("name") or "").strip()
            except vd.TooLarge:
                lacking = "viewing_too_large"
    if deferred:
        _release(db, row)
        out["deferred"] = out.get("deferred", 0) + 1
        return
    if lacking is not None or model is None or cfg is None or target is None:
        status = "failed" if lacking == "viewing_too_large" else "skipped"
        _finish(db, row["id"], status, lacking or "viewing_not_permitted", ts)
        out[status] += 1
        return
    if budget is not None:
        budget.heavy = True
    pdf, why = vd.pdf_of(model)
    if why in PDF_TRANSIENT and int(row["attempts"] or 0) + 1 < MAX_ATTEMPTS:
        _retry_or_fail(db, row, why, ts, now, out)
        return
    sent = out["sent"]
    _hand_over_mail(db, row, cfg, target, vd.message(model, row["month"], site, cfg.link_base, pdf), why, ts, now, out)
    if out["sent"] > sent:
        with db.connection(label="insights.delivery.viewing.trail") as conn:
            vd.record(conn, reader, model, attached=pdf is not None)


def _hand_over_mail(db: Database, row: dict[str, Any], cfg: Any, target: str, mail: Any, why: str | None, ts: float, now: dt.datetime, out: dict[str, int],
                    table: str = TABLE) -> None:
    """The mail's last steps, the same for every ledger: "may have left" committed first, the hand-over, then the result. `why` is recorded on
    a sent row (what went missing from it, e.g. the file)."""
    from . import notify_email as ne

    _begin_send(db, row, ts, table)  # CU3-09: committed "may have left" before the hand-over (raises _ClaimLost: nothing sent)
    tries = int(row["attempts"] or 0) + 1
    try:
        ne.smtp_send(cfg, target, mail)
    except ne.MailError as e:
        if e.may_have_left:  # review 1: the server may have the whole message - unknown, never resent automatically (a manager decides)
            _finish(db, row["id"], "failed", "unknown_outcome", ts, attempts=tries, table=table)
            out["failed"] += 1
        elif e.transient:  # nothing can have left: tried again after RETRY_STEPS_MIN
            _retry_or_fail(db, row, e.kind, ts, now, out, table)
        else:
            _finish(db, row["id"], "failed", e.kind, ts, attempts=tries, table=table)
            out["failed"] += 1
        return
    _finish(db, row["id"], "sent", why, ts, attempts=tries, table=table)
    out["sent"] += 1


def _deliver_whatsapp(db: Database, row: dict[str, Any], ts: float, now: dt.datetime, out: dict[str, int], store: Any, water_store: Any = None) -> None:
    from .notify_visibility import principal_of
    from .notify_whatsapp import resolve_number

    with db.connection(mode="read", label="insights.delivery.wa") as conn:
        found = resolve_number(conn, row["user_id"]) if row["user_id"] else None
        who = principal_of(conn, row["user_id"]) if row["user_id"] else None
        why: str | None = None
        text = ""
        if found is None:
            why = "no_address"
        elif found.consent != "granted":
            why = "no_consent"
        elif who is None:
            why = "no_user"
        else:
            model = build_model(conn, who, row["month"], row["lang"], ts, store, water_store)
            if model is None:
                why = "not_permitted"
            else:
                text = whatsapp_text(model)
    if why:
        _finish(db, row["id"], "skipped", why, ts)
        out["skipped"] += 1
        return
    status, reason = _send_whatsapp(db, row, found.digits, text, now)  # type: ignore[union-attr]
    if status == "held":
        _hold_or_fail(db, row, reason, ts, now, out)
        return
    if status == "retry":
        _retry_or_fail(db, row, reason, ts, now, out)
        return
    _finish(db, row["id"], status, reason, ts, attempts=int(row["attempts"] or 0) + 1)
    out["sent" if status == "sent" else "failed"] += 1


def _still_wanted(db: Database, rows: list[dict[str, Any]], cfg: dict[str, Any] | None, ts: float, out: dict[str, int],
                  report_off: bool = False) -> list[dict[str, Any]]:
    """Review CD2-15: a planned row leaves only while the delivery is still ON and its channel still chosen (a WhatsApp row: its user still
    on the list). Anything else is settled `skipped` - not kept for later, so turning the delivery on again never sends an old month
    retroactively (the `enabled_at` rule)."""
    if not rows or cfg is None:
        return rows
    keep: list[dict[str, Any]] = []
    users = {str(u) for u in (cfg.get("users") or [])}
    for r in rows:
        why = None
        reader = _viewer(r["recipient_key"])
        if report_off:
            why = "report_off"  # FIX-CORE3-2571 (CD3-15): the report switch is off - settled, not kept for a later month
        elif reader is not None:  # SHIFT-AUTO-2670: the viewing report has its own switch and list
            why = "delivery_off" if not cfg["viewing"] else None if reader in cfg["viewing_users"] else "not_chosen"
        elif not cfg["enabled"]:
            why = "delivery_off"
        elif r["channel"] == "email" and not r.get("user_id") and not cfg.get("email"):
            why = "channel_off"
        elif r["channel"] == "email" and r.get("user_id") and str(r["user_id"]) not in {str(u) for u in (cfg.get("email_users") or [])}:
            why = "not_chosen"  # MONTHLY-REPORT-EMAIL-2650: a person taken off the e-mail list after the plan
        elif r["channel"] == "whatsapp" and not cfg.get("whatsapp"):
            why = "channel_off"
        elif r["channel"] == "whatsapp" and str(r.get("user_id") or "") not in users:
            why = "not_chosen"
        if why:
            _finish(db, r["id"], "skipped", why, ts)
            out["skipped"] += 1
        else:
            keep.append(r)
    return keep


def process(db: Database, now_ts: float | None = None, store: Any = None, water_store: Any = None, settings: Any = None) -> dict[str, int]:
    """One pass: plan the month when it is due, then send the due rows (WhatsApp only inside the installation's send hours). `settings`
    lets the e-mail pull the month's recording certificate (`certificate_of`; without it the report goes alone)."""
    from .tickets import hours
    from .tickets import messaging as tmsg

    ts = float(now_ts if now_ts is not None else time.time())
    now = dt.datetime.fromtimestamp(ts, dt.timezone.utc)
    stamp = iso_utc(now)
    out = {"planned": 0, "sent": 0, "held": 0, "skipped": 0, "failed": 0, "retry": 0, "deferred": 0}
    budget = _Budget(_clock())
    with db.connection(label="insights.delivery.plan") as conn:
        try:
            out["recovered"] = _recover(conn, ts)  # CU3-09: a restart between the claim and the send is retried, never lost
            for doc in DOCS:  # SHIFT-AUTO-2670: the building report, then the viewing report - the same schedule, each with its own switch
                _note_ready(conn, ts, doc)  # re-review L2: before `missed`, which reads it
                gone = missed(conn, ts, doc)  # review 7: first, so the month it plans never hides behind the regular one
                if gone is not None:
                    out["planned"] += plan(conn, gone[0], ts, None if gone[1] else "missed", doc)
                month = due(conn, ts, doc)
                if month is not None:
                    out["planned"] += plan(conn, month, ts, doc=doc)
            rows = [dict(r) for r in conn.execute("SELECT * FROM insights_report_sends WHERE status IN ('queued','held','retry') AND not_before <= ? ORDER BY not_before LIMIT ?",
                                                  (stamp, PER_PASS)).fetchall()]
            window, tz = tmsg.send_window(conn, None), tmsg.time_zone(conn)
            report_off = bool(rows) and not ic.switch_on(conn, ic.SW_REPORT)  # FIX-CORE3-2571 (CD3-15): off after the plan - the rows are settled below, not kept
            cfg = load(conn) if rows else None
        except sqlite3.Error:
            return out
    rows = _still_wanted(db, rows, cfg, ts, out, report_off)
    pdfs: dict[str, tuple[bytes | None, str | None]] = {}  # MONTHLY-REPORT-EMAIL-2650: one render per distinct report in this pass
    certs: dict[tuple[str, str], Any] = {}  # 2.64.0: one recording-certificate pull per (month, language) in this pass
    for i, r in enumerate(rows):
        if i and budget.over():  # re-review M2: the pass has run its time; the rest stay due for the next pass (untouched)
            out["deferred"] += len(rows) - i
            break
        if r["channel"] == "whatsapp" and not hours.in_window(now, window, tz):
            _finish(db, r["id"], "held", "send_hours", ts, not_before=iso_utc(hours.next_opening(now, window, tz)))
            out["held"] += 1
            continue
        if not _claim(db, r["id"], ts):
            continue  # another pass took it, or it left the due states meanwhile
        try:
            reader = _viewer(r["recipient_key"])
            if reader is not None:
                _deliver_viewing(db, r, reader, ts, now, out, budget)
            elif r["channel"] == "email":
                _deliver_email(db, r, ts, now, out, store, pdfs, water_store, settings, certs, budget)
            else:
                _deliver_whatsapp(db, r, ts, now, out, store, water_store)
        except _ClaimLost:
            continue  # CU3-09: another pass owns the row now; nothing left from here
        except Exception:  # noqa: BLE001 - one bad row never stops the others; before the send it is retried, then failed
            log.warning("insights report delivery row failed", exc_info=True)
            if r.get("_send_begun"):  # CU2-19: the message may have left - unknown, never resent
                _finish(db, r["id"], "failed", "unknown_outcome", ts, attempts=int(r["attempts"] or 0) + 1)
                out["failed"] += 1
            else:
                _retry_or_fail(db, r, "internal", ts, now, out)
    return out


@dataclass(frozen=True)
class Ledger:
    """SHIFT-AUTO-2670: this module's delivery rules over another sender's ledger table (the same columns: status, reason, attempts, not_before,
    created_at, finished_at) - one implementation of "claimed, then may have left, then the result", the retry steps and the holds."""
    table: str
    use_key: str
    hold_max_s: float = HOLD_MAX_S

    def recover(self, conn: sqlite3.Connection, now_ts: float) -> int:
        return _recover(conn, now_ts, self.table)

    def claim(self, db: Database, sid: str, now_ts: float) -> bool:
        return _claim(db, sid, now_ts, self.table)

    def begin(self, db: Database, row: dict[str, Any], now_ts: float) -> None:
        _begin_send(db, row, now_ts, self.table)

    def finish(self, db: Database, sid: str, status: str, reason: str | None, now_ts: float, *, attempts: int | None = None, not_before: str | None = None) -> None:
        _finish(db, sid, status, reason, now_ts, attempts=attempts, not_before=not_before, table=self.table)

    def retry(self, db: Database, row: dict[str, Any], reason: str | None, now_ts: float, out: dict[str, int]) -> None:
        _retry_or_fail(db, row, reason, now_ts, dt.datetime.fromtimestamp(now_ts, dt.timezone.utc), out, self.table)

    def hold(self, db: Database, row: dict[str, Any], reason: str | None, now_ts: float, out: dict[str, int]) -> None:
        _hold_or_fail(db, row, reason, now_ts, dt.datetime.fromtimestamp(now_ts, dt.timezone.utc), out, self.table, self.hold_max_s)

    def mail(self, db: Database, row: dict[str, Any], cfg: Any, target: str, mail: Any, now_ts: float, out: dict[str, int]) -> None:
        _hand_over_mail(db, row, cfg, target, mail, None, now_ts, dt.datetime.fromtimestamp(now_ts, dt.timezone.utc), out, self.table)

    def whatsapp(self, db: Database, row: dict[str, Any], digits: str, text: str, now_ts: float) -> tuple[str, str | None]:
        return _send_whatsapp(db, row, digits, text, dt.datetime.fromtimestamp(now_ts, dt.timezone.utc), use_key=self.use_key, begin=self.begin)

    def whatsapp_test(self, db: Database, row_id: str, digits: str, text: str, now_ts: float) -> tuple[str, str | None]:
        """A test message: no ledger row, the account's own test allowance."""
        return _send_whatsapp(db, {"id": row_id}, digits, text, dt.datetime.fromtimestamp(now_ts, dt.timezone.utc), use_key=self.use_key,
                              begin=lambda _db, _row, _ts: None, kind="test")


ClaimLost = _ClaimLost


# ---------------------------------------------------------------- MONTHLY-REPORT-EMAIL-2650: a test now, a retry of a month

RETRYABLE_SKIPS = ("no_address", "no_consent", "not_permitted", "viewing_not_permitted", "email_not_configured", "no_user", "missed")  # fixable since; never a deliberate skip


class Refused(Exception):
    def __init__(self, code: str):
        super().__init__(code)
        self.code = code


def send_test(db: Database, principal: Any, user_id: str, to: str, now_ts: float, store: Any = None, water_store: Any = None,
              settings: Any = None) -> dict[str, Any]:
    """The previous month's report, by e-mail, now: to the caller's own address (`to` = "me") or to one notification address (`to` = its
    key), built with the CALLER's permissions, the PDF attached when the delivery attaches it. Raises Refused(code): `email_not_configured`,
    `no_address` (no own e-mail / an unknown key), `not_permitted` (the caller may not read the report). Never stored in the monthly ledger;
    the result is kept as the last test (masked address only)."""
    from . import notify_email as ne
    from .notify_delivery_lang import address_langs, user_langs

    with db.connection(mode="read", label="insights.delivery.test") as conn:
        mail_cfg = ne.load_config(conn)
        if mail_cfg is None:
            raise Refused("email_not_configured")
        cfg = load(conn)
        if to == "me":
            target = own_address(conn, user_id)
            lang = user_langs(conn, [user_id]).get(user_id, "he") if cfg["lang"] == "recipient" else cfg["lang"]
        else:
            key = _installation_key(conn)
            target = next((a for a in mail_cfg.recipients if picker_key(key, a) == to), None)
            lang = (address_langs(conn, [target]).get(target, "he") if target else "he") if cfg["lang"] == "recipient" else cfg["lang"]
        if target is None:
            raise Refused("no_address")
        month = previous_month(now_ts, ic.site_zone(conn))
        model = build_model(conn, principal, month, lang if lang in ("he", "en") else "he", now_ts, store, water_store)
        whole = certificate_reader(conn, principal)  # REPORTS-SCOPE-2660: the test shows his own mail, without the certificate
    if model is None:
        raise Refused("not_permitted")
    pdf, why = pdf_of(model) if cfg["attach_pdf"] else (None, None)
    status, reason = "sent", why
    want_cert = bool(pdf is not None and cfg["attach_certificate"] and settings is not None and certificate_available())  # re-review M3
    want_cert = want_cert and whole
    try:
        cert = certificate_of(db, settings, month, model["lang"], ne.MAX_ATTACHMENT_BYTES - len(pdf)) if want_cert and pdf is not None else None
        mail = email_message(model, mail_cfg.link_base, pdf, test=True, extra=(cert,) if cert is not None else (), cert_missing=want_cert and cert is None,
                             cert_why=("unusable" if certificate_ready(db, month) else "not_ready") if want_cert and cert is None else None)
        ne.smtp_send(mail_cfg, target, mail, deadline=time.monotonic() + ne.TEST_DEADLINE_S)
    except ne.MailError as e:
        status, reason = "failed", "unknown_outcome" if e.may_have_left else e.kind  # review 1: it may still arrive
    except Exception:  # noqa: BLE001 - the test answers what happened, never a traceback
        log.warning("insights report test send failed")
        status, reason = "failed", "internal"
    result = {"status": status, "reason": reason, "attached": pdf is not None and status == "sent", "month": month, "to": ne.mask_address(target),
              "at": iso_utc(dt.datetime.fromtimestamp(now_ts, dt.timezone.utc)), "by": user_id}
    with db.connection(label="insights.delivery.test.record") as conn:
        set_setting(conn, TEST_KEY, json.dumps(result))
    return result


def send_viewing_test(db: Database, principal: Any, user_id: str, now_ts: float) -> dict[str, Any]:
    """SHIFT-AUTO-2670: the previous month's camera viewing report to the CALLER's own address, now, with his own reach. Refused(code):
    `viewing_not_permitted`, `email_not_configured`, `no_address`, `viewing_too_large`. Never in the ledger; kept as its own last test."""
    from . import building_report as rep
    from . import notify_email as ne
    from .notify_delivery_lang import user_langs

    with db.connection(mode="read", label="insights.delivery.viewing.test") as conn:
        mail_cfg, target = ne.load_config(conn), own_address(conn, user_id)
        if mail_cfg is None or target is None:
            raise Refused("email_not_configured" if mail_cfg is None else "no_address")
        lang = load(conn)["lang"]
        lang = user_langs(conn, [user_id]).get(user_id, "he") if lang == "recipient" else lang
        month = previous_month(now_ts, ic.site_zone(conn))
        try:
            model = vd.build_model(conn, principal, month, "en" if lang == "en" else "he", now_ts)
        except vd.TooLarge:
            raise Refused("viewing_too_large") from None
        site = (rep.site_of(conn).get("name") or "").strip()
    if model is None:
        raise Refused("viewing_not_permitted")
    pdf, reason = vd.pdf_of(model)
    status = "sent"
    try:
        ne.smtp_send(mail_cfg, target, vd.message(model, month, site, mail_cfg.link_base, pdf, test=True), deadline=time.monotonic() + ne.TEST_DEADLINE_S)
    except ne.MailError as e:
        status, reason = "failed", "unknown_outcome" if e.may_have_left else e.kind
    except Exception:  # noqa: BLE001 - the test answers what happened, never a traceback
        log.warning("viewing report test send failed")
        status, reason = "failed", "internal"
    result = {"status": status, "reason": reason, "attached": pdf is not None and status == "sent", "month": month, "to": ne.mask_address(target),
              "at": iso_utc(dt.datetime.fromtimestamp(now_ts, dt.timezone.utc)), "by": user_id}
    with db.connection(label="insights.delivery.viewing.test.record") as conn:
        set_setting(conn, VIEWING_TEST_KEY, json.dumps(result))
        if status == "sent":
            vd.record(conn, user_id, model, attached=pdf is not None)
    return result


def retry_failed(conn: sqlite3.Connection, month: str, include_unknown: bool, now_ts: float, docs: tuple[str, ...] = (BUILDING,)) -> int:
    """Queue the month's rows that did not arrive again, from the first attempt: `failed` rows (an `unknown_outcome` one only with
    `include_unknown` - the manager says it did not arrive) and rows skipped for a reason that may be fixed since (no address, no consent,
    no permission, mail not configured). A deliberate skip (delivery or channel off, taken off the list, report off) stays. Returns the count.
    SHIFT-AUTO-2670: only the rows of `docs` (the documents that are on and that the manager may see)."""
    stamp = iso_utc(dt.datetime.fromtimestamp(now_ts, dt.timezone.utc))
    unknown = "" if include_unknown else " AND reason <> 'unknown_outcome'"
    marks = ",".join("?" * len(RETRYABLE_SKIPS))
    of = " OR ".join(OF_DOC[d] for d in docs) or "0"
    return conn.execute(f"""UPDATE insights_report_sends SET status = 'retry', reason = 'manual_retry', attempts = 0, not_before = ?, created_at = ?, finished_at = NULL
                            WHERE month = ? AND ({of}) AND ((status = 'failed' AND COALESCE(reason, '') <> 'claimed'{unknown}) OR (status = 'skipped' AND reason IN ({marks})))""",
                        (stamp, stamp, month, *RETRYABLE_SKIPS)).rowcount


def janitor(db: Database, settings: Any = None, now_ts: float | None = None) -> dict[str, int] | None:
    """main.janitor_tick (every 30 s): self-throttled to once a minute; a read first so a quiet installation takes no write lock."""
    t = float(now_ts if now_ts is not None else time.time())
    if not _PASS.due(t):
        return None
    with db.connection(mode="read", label="insights.delivery.peek") as conn:
        try:
            cfg = load(conn)
            busy = cfg["enabled"] or cfg["viewing"] or conn.execute("SELECT 1 FROM insights_report_sends WHERE status IN ('queued','held','retry') "
                                                         "OR (status = 'failed' AND reason = 'claimed') LIMIT 1").fetchone() is not None
        except sqlite3.Error:
            return None
    if not busy:
        return None
    store = water_store = None
    if settings is not None:
        from pathlib import Path

        from . import energy_store as st
        from . import water_meters as wm

        if (Path(settings.data_dir) / st.FILE_NAME).exists():
            store = st.store_for(settings)
        if (Path(settings.data_dir) / wm.FILE_NAME).exists():  # MONTHLY-REPORT-EMAIL-2650: the water section
            water_store = wm.store_for(settings)
    out = process(db, t, store, water_store, settings)
    with db.connection(label="insights.delivery.prune") as conn:
        cutoff = iso_utc(dt.datetime.fromtimestamp(t - 400 * 86400, dt.timezone.utc))
        conn.execute("DELETE FROM insights_report_sends WHERE finished_at IS NOT NULL AND finished_at < ?", (cutoff,))
    return out


def reset() -> None:
    _PASS.reset()


register_reset(__name__, ("_PASS",), reset)  # CR-BE-COMPLEXITY-2450: a shared-class singleton (tests/test_singletons_registered.py)
