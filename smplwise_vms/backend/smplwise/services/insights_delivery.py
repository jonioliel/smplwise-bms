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
stored or audited: a row keeps the user id (or a short hash of an address), the month and the outcome."""
from __future__ import annotations

import datetime as dt
import hashlib
import json
import logging
import sqlite3
import time
from typing import Any

from ..db import Database, get_setting, new_id, set_setting
from ..rbac import INSTALLATION, authorize
from . import insights_access as access
from . import insights_common as ic
from . import messaging_accounts as ma
from . import messaging_runtime as mr
from .janitors import Every
from .timeutil import epoch_or_none, iso_utc
from ..test_reset import register_reset

log = logging.getLogger("smplwise.insights.delivery")

USE_KEY = "insights.reports"
MODULE = "insights"
CONFIG_KEY = "insights.delivery"
STATE_KEY = "insights.delivery.state"
MAX_USERS = 30
MAX_ATTEMPTS = 4
CLAIM_STALE_S = 15 * 60  # FIX-UTIL3-2571 (CU3-09): a row still `claimed` this long after the claim was left by a restart before the send
# CU2-20: a state in which nothing was tried (the channel is down, the shared account's pacing holds the send) is a hold, never an attempt
HOLD_REASONS = frozenset({"channel_down", "rate_limited"})
HOLD_STEP_MIN_S = 300.0  # the bounded back-off of a hold: half the row's age, between 5 and 60 minutes
HOLD_STEP_MAX_S = 3600.0
HOLD_MAX_S = 3 * 86400.0  # a row held this long after it was planned is settled `failed` with the hold's reason (nothing left)
PER_PASS = 5
THROTTLE_S = 55.0
_HHMM = (0, 23, 0, 59)
_PASS = Every(THROTTLE_S, clock=time.time)  # CR-JANITOR-REGISTRY-2438: the shared throttle on the wall clock (callers pass now_ts)

DEFAULTS: dict[str, Any] = {"enabled": False, "dom": 1, "at": "08:00", "lang": "he", "email": False, "whatsapp": False, "users": [],
                            "enabled_at": None, "enabled_by": None}
EDITABLE = ("dom", "at", "lang", "email", "whatsapp", "users")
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
    return out


def _state(conn: sqlite3.Connection) -> dict[str, Any]:
    try:
        v = json.loads(get_setting(conn, STATE_KEY, "{}") or "{}")
    except ValueError:
        return {}
    return v if isinstance(v, dict) else {}


def validate(body: Any, conn: sqlite3.Connection) -> dict[str, Any]:
    """The editable part of the configuration checked whole; `Invalid(fields)` names every bad field. Missing keys keep their saved value."""
    if not isinstance(body, dict) or set(body) - set(EDITABLE):
        raise Invalid("validation", ["config"])
    cur = load(conn)
    out = {k: cur[k] for k in EDITABLE}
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
    for k in ("email", "whatsapp"):
        if k in body:
            if not isinstance(body[k], bool):
                fields.append(k)
            else:
                out[k] = body[k]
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
    if fields:
        raise Invalid("validation", fields)
    return out


def mail_ready(conn: sqlite3.Connection) -> bool:
    from . import notify_email

    try:
        return notify_email.load_config(conn) is not None
    except Exception:  # noqa: BLE001
        return False


def setup_problems(conn: sqlite3.Connection, cfg: dict[str, Any]) -> list[str]:
    """Why the delivery cannot be turned on yet ([] = setup is complete). Stable codes the screen words."""
    out = []
    if not cfg["email"] and not cfg["whatsapp"]:
        out.append("no_channel")
    if cfg["email"] and not mail_ready(conn):
        out.append("email_not_configured")
    if cfg["whatsapp"] and not cfg["users"]:
        out.append("no_recipients")
    if not ic.switch_on(conn, ic.SW_REPORT):
        out.append("report_off")
    return out


def recipients(conn: sqlite3.Connection) -> list[dict[str, Any]]:
    """The users the WhatsApp text can go to. `reach` = ok | no_address | no_consent | no_permission (the person does not hold
    reports.building: nothing is sent to him). Never a number."""
    from .notify_visibility import principal_of
    from .notify_whatsapp import raw_number, resolve_number

    out = []
    for r in conn.execute("SELECT id, username, display_name FROM users WHERE active = 1 AND deleted_at IS NULL ORDER BY display_name, username").fetchall():
        p = principal_of(conn, r["id"])
        if p is None or not authorize(conn, p, ic.REPORT, INSTALLATION).allowed:
            reach = "no_permission"
        elif raw_number(conn, r["id"]) is None:
            reach = "no_address"
        else:
            found = resolve_number(conn, r["id"])
            reach = "ok" if found is not None and found.consent == "granted" else "no_consent"
        out.append({"id": r["id"], "name": r["display_name"] or r["username"], "reach": reach})
    return out


def view(conn: sqlite3.Connection) -> dict[str, Any]:
    cfg = load(conn)
    st = _state(conn)
    last = conn.execute("SELECT month, status, COUNT(*) AS n FROM insights_report_sends WHERE month = (SELECT MAX(month) FROM insights_report_sends) GROUP BY month, status").fetchall()
    out = {"config": {k: cfg[k] for k in (*EDITABLE, "enabled", "enabled_at")}, "problems": setup_problems(conn, cfg), "email_ready": mail_ready(conn),
           "recipients": recipients(conn), "planned_month": st.get("planned"),
           "last": {"month": last[0]["month"], "counts": {r["status"]: r["n"] for r in last}} if last else None}
    if last:  # FIX-UTIL3-2571 (CU3-09): the rows that may not have arrived (never resent automatically) - for a manual check and send
        out["last"]["unknown"] = int(conn.execute("SELECT COUNT(*) FROM insights_report_sends WHERE month = ? AND status = 'failed' AND reason = 'unknown_outcome'",
                                                  (last[0]["month"],)).fetchone()[0])
    return out


def save(conn: sqlite3.Connection, edit: dict[str, Any], enable: bool | None, user_id: str | None, now_ts: float) -> dict[str, Any]:
    """Store the validated edit and, when asked, the enable switch. Turning ON re-checks the whole setup (`Invalid('setup_incomplete')`)."""
    cfg = {**load(conn), **edit}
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


def due(conn: sqlite3.Connection, now_ts: float) -> str | None:
    """The month to plan now, or None: delivery on, setup complete, the send time of this month has come, it is not before the moment the
    delivery was enabled, and the month has not been planned yet."""
    cfg = load(conn)
    if not cfg["enabled"] or setup_problems(conn, cfg):
        return None
    tz = ic.site_zone(conn)
    at = send_instant(now_ts, cfg, tz)
    if now_ts < at or not cfg["enabled_at"] or at < ic.ts_of(cfg["enabled_at"]):
        return None
    month = previous_month(now_ts, tz)
    return None if _state(conn).get("planned") == month else month


def plan(conn: sqlite3.Connection, month: str, now_ts: float) -> int:
    """One row per recipient for `month`. Returns the rows made (0 is fine: the month is still marked planned)."""
    cfg = load(conn)
    stamp = iso_utc(dt.datetime.fromtimestamp(now_ts, dt.timezone.utc))
    n = 0
    each = cfg["lang"] == "recipient"
    fixed = cfg["lang"] if cfg["lang"] in ("he", "en") else "he"

    def add(channel: str, key: str, user_id: str | None, lang: str) -> None:
        nonlocal n
        cur = conn.execute("""INSERT OR IGNORE INTO insights_report_sends(id, month, channel, recipient_key, user_id, lang, status, not_before, created_by, created_at)
                              VALUES (?,?,?,?,?,?, 'queued', ?, ?, ?)""", (new_id(), month, channel, key, user_id, lang, stamp, cfg["enabled_by"], stamp))
        n += cur.rowcount

    if cfg["email"]:
        from . import notify_email
        from .notify_delivery_lang import address_langs

        mail = notify_email.load_config(conn)
        addresses = list(mail.recipients) if mail else []
        by_address = address_langs(conn, addresses) if each else {}
        for a in addresses:
            add("email", hashlib.sha256(a.lower().encode("utf-8")).hexdigest()[:16], None, by_address.get(a, "he") if each else fixed)
    if cfg["whatsapp"]:
        from .notify_delivery_lang import user_langs

        by_user = user_langs(conn, list(cfg["users"])) if each else {}
        for uid in cfg["users"]:
            add("whatsapp", uid, uid, by_user.get(uid, "he") if each else fixed)
    set_setting(conn, STATE_KEY, json.dumps({"planned": month}))
    return n


# ---------------------------------------------------------------- the message

def build_model(conn: sqlite3.Connection, principal: Any, month: str, lang: str, now_ts: float, store: Any = None) -> dict[str, Any] | None:
    """The report model as `principal` may read it (None when he may not read the report at all)."""
    from . import building_report as rep

    if not authorize(conn, principal, ic.REPORT, INSTALLATION).allowed or not ic.switch_on(conn, ic.SW_REPORT):
        return None
    return rep.build(conn, principal, list(ic.load(conn)["report"]["sections"]), month, lang, now_ts, store=store, **access.build_args(conn, principal))


def whatsapp_text(model: dict[str, Any]) -> str:
    from . import building_report as rep
    from .notify_whatsapp import TEXT_MAX, clean

    lang = model["lang"]
    L = rep.LABELS[lang]
    foot = "הדוח המלא (PDF) זמין ב-Arx." if lang == "he" else "The full PDF report is available in Arx."
    lines = [f'{L["title"]} · ⁦{model["month"]}⁩']
    lines += [f'{clean(x["title"], 30)}: {clean(x["text"], 120)}' for x in model["data"].get("summary") or []]
    out = "\n".join([*lines, foot])
    return out if len(out) <= TEXT_MAX else "\n".join([*lines[:1], *lines[1:][: max(0, TEXT_MAX // 60)], foot])[:TEXT_MAX]


def email_message(model: dict[str, Any], link_base: str = "") -> Any:
    """NOTIFY-LANG-SENDERS-2520: an English report mail is English through and through - the footer, no right-to-left marks, a left-to-right
    page (before, it carried the Hebrew footer and a right-to-left page). The Hebrew mail is byte for byte as before."""
    from . import building_report as rep
    from . import notify_email as ne
    from .notify_delivery_lang import word

    lang = model["lang"]
    L = rep.LABELS[lang]
    rows = [(x["title"], x["text"]) for x in model["data"].get("summary") or []]
    intro = f'{L["month"]}: {model["month"]}'
    note = "הדוח המלא (PDF) זמין להורדה ב-Arx." if lang == "he" else "The full PDF report is available for download in Arx."
    link = f"{link_base}/#/tickets/reports/building" if link_base else ""
    footer = word(ne.FOOTER, lang)
    text = "\n".join([ne._rtl(L["title"], lang), ne._rtl(intro, lang), "", *[ne._rtl(f"{k}: {v}", lang) for k, v in rows], "", ne._rtl(note, lang), "",
                      ne._rtl(footer, lang)])
    return ne.Rendered(f'Arx · {L["title"]} {model["month"]}', text, ne._page(L["title"], rows, "info", link, footer, f"{intro} · {note}", cta=False, lang=lang))


# ---------------------------------------------------------------- sending

def _finish(db: Database, sid: str, status: str, reason: str | None, now_ts: float, *, attempts: int | None = None, not_before: str | None = None) -> None:
    stamp = iso_utc(dt.datetime.fromtimestamp(now_ts, dt.timezone.utc))
    with db.connection(label="insights.delivery.finish") as conn:
        if status in ("held", "retry"):
            conn.execute("UPDATE insights_report_sends SET status = ?, reason = ?, finished_at = NULL, not_before = COALESCE(?, not_before), attempts = COALESCE(?, attempts) WHERE id = ?",
                         (status, reason, not_before, attempts, sid))
        else:
            conn.execute("UPDATE insights_report_sends SET status = ?, reason = ?, finished_at = ?, attempts = COALESCE(?, attempts) WHERE id = ?", (status, reason, stamp, attempts, sid))


def _claim(db: Database, sid: str, now_ts: float) -> bool:
    """CU2-19: take the row BEFORE anything leaves, in its own committed transaction (the table has no `sending` state, so a claimed row
    reads `failed`). FIX-UTIL3-2571 (CU3-09): the claim's reason is `claimed` - nothing has left yet; `_begin_send` turns it into
    `unknown_outcome` (committed) right before the hand-over. A restart in between leaves `claimed`, which `_recover` requeues: the
    report is never lost to a restart and never sent twice. `_finish` overwrites it with the real result."""
    stamp = iso_utc(dt.datetime.fromtimestamp(now_ts, dt.timezone.utc))
    with db.connection(label="insights.delivery.claim") as conn:
        return conn.execute("UPDATE insights_report_sends SET status = 'failed', reason = 'claimed', finished_at = ? WHERE id = ? AND status IN ('queued','held','retry')",
                            (stamp, sid)).rowcount == 1


class _ClaimLost(Exception):
    """The row is no longer this pass's claim (requeued by `_recover` meanwhile): nothing is sent and the row is not touched."""


def _begin_send(db: Database, row: dict[str, Any], now_ts: float) -> None:
    """CU3-09: the last step before the message is handed over - committed first, so from here on a restart reads "may have left"
    (`unknown_outcome`, never resent). Conditional on this pass's claim: a lost claim raises `_ClaimLost` and nothing leaves."""
    stamp = iso_utc(dt.datetime.fromtimestamp(now_ts, dt.timezone.utc))
    with db.connection(label="insights.delivery.begin") as conn:
        ok = conn.execute("UPDATE insights_report_sends SET reason = 'unknown_outcome', finished_at = ? WHERE id = ? AND status = 'failed' AND reason = 'claimed'",
                          (stamp, row["id"])).rowcount == 1
    if not ok:
        raise _ClaimLost(row["id"])
    row["_send_begun"] = True  # CU2-19: from here on an exception means "may have left", never a retry


def _recover(conn: sqlite3.Connection, now_ts: float) -> int:
    """CU3-09: rows a restart left between the claim and the hand-over (`claimed`, older than CLAIM_STALE_S) provably did not leave -
    they go back to `retry` (one attempt counted; after MAX_ATTEMPTS they are `failed` / `internal`). `unknown_outcome` rows are never
    touched: they may have left; the delivery card counts them for a manual check."""
    cutoff = iso_utc(dt.datetime.fromtimestamp(now_ts - CLAIM_STALE_S, dt.timezone.utc))
    stamp = iso_utc(dt.datetime.fromtimestamp(now_ts, dt.timezone.utc))
    n = conn.execute("UPDATE insights_report_sends SET status = 'retry', reason = 'restart_before_send', finished_at = NULL, not_before = ?, attempts = attempts + 1 "
                     "WHERE status = 'failed' AND reason = 'claimed' AND finished_at < ? AND attempts + 1 < ?", (stamp, cutoff, MAX_ATTEMPTS)).rowcount
    n += conn.execute("UPDATE insights_report_sends SET reason = 'internal', finished_at = ?, attempts = attempts + 1 "
                      "WHERE status = 'failed' AND reason = 'claimed' AND finished_at < ?", (stamp, cutoff)).rowcount
    return n


def _send_whatsapp(db: Database, row: dict[str, Any], digits: str, text: str, now: dt.datetime) -> tuple[str, str | None]:
    """One message through the shared account, pacing and adapter (the same path as every other sender). (status, reason)."""
    from .notify_whatsapp import _messaging_key, transport
    from .tickets.channel import NOT_SENT, REFUSED, SENT, OutboundMessage, Recipient
    from .tickets.channel_whatsapp import WhatsAppChannel

    svc = mr.accounts_service(db)
    account = svc.resolve(USE_KEY)
    if account is None or not account.value:
        return "failed", "channel_unavailable"
    if not svc.status(account.key).sendable:
        return "held", "channel_down"  # CU2-20: nothing was tried - a hold, not an attempt
    gate = ma.PacingGate(mr.DbSendLedger(db))
    rkey = mr.recipient_key(_messaging_key(db), digits)
    decision, held = gate.reserve(account_key=account.key, pacing=svc.pacing(account.key), use_key=USE_KEY, recipient_key=rkey, kind="message",
                                  now=now)  # CAL-BILL-2580 (CU4-16): check + ledger row in one step, before the send
    if not decision.allowed:
        return "held", "rate_limited"  # CU2-20: the shared pacing says "not now" - a hold, not an attempt
    msg = OutboundMessage(outbox_id=row["id"], channel="whatsapp", purpose="notify", recipient=Recipient(None, phone=digits), text=text, account=account)
    _begin_send(db, row, now.timestamp())  # CU3-09: committed "may have left" before the hand-over (raises _ClaimLost: nothing sent)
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


def _retry_or_fail(db: Database, row: dict[str, Any], reason: str | None, ts: float, now: dt.datetime, out: dict[str, int]) -> None:
    attempts = int(row["attempts"] or 0) + 1
    if attempts < MAX_ATTEMPTS:
        _finish(db, row["id"], "retry", reason, ts, attempts=attempts, not_before=iso_utc(now + dt.timedelta(minutes=5 * attempts)))
        out["retry"] += 1
    else:
        _finish(db, row["id"], "failed", reason, ts, attempts=attempts)
        out["failed"] += 1


def _hold_or_fail(db: Database, row: dict[str, Any], reason: str | None, ts: float, now: dt.datetime, out: dict[str, int]) -> None:
    """CU2-20: the WhatsApp channel is down or the account's pacing holds the send - nothing was tried, so no attempt is counted. The row waits
    half its age (5 to 60 minutes) and is tried again; once it has waited HOLD_MAX_S since it was planned it is settled `failed` with the hold's
    reason (honest: the report did not leave), never retried forever and never "unknown" (nothing was sent)."""
    born = epoch_or_none(row.get("created_at")) or epoch_or_none(row.get("not_before"))
    age = max(0.0, ts - born) if born is not None else HOLD_MAX_S  # no readable plan time: never held without a bound
    if age >= HOLD_MAX_S:
        _finish(db, row["id"], "failed", reason, ts)
        out["failed"] += 1
        return
    wait = min(HOLD_STEP_MAX_S, max(HOLD_STEP_MIN_S, age / 2))
    _finish(db, row["id"], "held", reason, ts, not_before=iso_utc(now + dt.timedelta(seconds=wait)))
    out["held"] += 1


def _deliver_email(db: Database, row: dict[str, Any], ts: float, now: dt.datetime, out: dict[str, int], store: Any) -> None:
    from . import notify_email as ne
    from .notify_visibility import principal_of

    month = row["month"]
    with db.connection(mode="read", label="insights.delivery.mail") as conn:
        cfg = ne.load_config(conn)
        mail = None
        target = None
        if cfg is not None:
            target = next((a for a in cfg.recipients if hashlib.sha256(a.lower().encode("utf-8")).hexdigest()[:16] == row["recipient_key"]), None)
        who = principal_of(conn, row["created_by"]) if row["created_by"] else None
        model = build_model(conn, who, month, row["lang"], ts, store) if who is not None else None
        if model is not None and cfg is not None and target is not None:
            mail = email_message(model, cfg.link_base)
    if cfg is None or target is None:
        _finish(db, row["id"], "skipped", "email_not_configured", ts)
        out["skipped"] += 1
        return
    if model is None or mail is None:
        _finish(db, row["id"], "skipped", "not_permitted", ts)
        out["skipped"] += 1
        return
    _begin_send(db, row, ts)  # CU3-09: committed "may have left" before the hand-over (raises _ClaimLost: nothing sent)
    try:
        ne.smtp_send(cfg, target, mail)
    except ne.MailError as e:
        if e.transient:
            _retry_or_fail(db, row, e.kind, ts, now, out)
        else:
            _finish(db, row["id"], "failed", e.kind, ts, attempts=int(row["attempts"] or 0) + 1)
            out["failed"] += 1
        return
    _finish(db, row["id"], "sent", None, ts, attempts=int(row["attempts"] or 0) + 1)
    out["sent"] += 1


def _deliver_whatsapp(db: Database, row: dict[str, Any], ts: float, now: dt.datetime, out: dict[str, int], store: Any) -> None:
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
            model = build_model(conn, who, row["month"], row["lang"], ts, store)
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
        if report_off:
            why = "report_off"  # FIX-CORE3-2571 (CD3-15): the report switch is off - settled, not kept for a later month
        elif not cfg["enabled"]:
            why = "delivery_off"
        elif r["channel"] == "email" and not cfg.get("email"):
            why = "channel_off"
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


def process(db: Database, now_ts: float | None = None, store: Any = None) -> dict[str, int]:
    """One pass: plan the month when it is due, then send the due rows (WhatsApp only inside the installation's send hours)."""
    from .tickets import hours
    from .tickets import messaging as tmsg

    ts = float(now_ts if now_ts is not None else time.time())
    now = dt.datetime.fromtimestamp(ts, dt.timezone.utc)
    stamp = iso_utc(now)
    out = {"planned": 0, "sent": 0, "held": 0, "skipped": 0, "failed": 0, "retry": 0}
    with db.connection(label="insights.delivery.plan") as conn:
        try:
            out["recovered"] = _recover(conn, ts)  # CU3-09: a restart between the claim and the send is retried, never lost
            month = due(conn, ts)
            if month is not None:
                out["planned"] = plan(conn, month, ts)
            rows = [dict(r) for r in conn.execute("SELECT * FROM insights_report_sends WHERE status IN ('queued','held','retry') AND not_before <= ? ORDER BY not_before LIMIT ?",
                                                  (stamp, PER_PASS)).fetchall()]
            window, tz = tmsg.send_window(conn, None), tmsg.time_zone(conn)
            report_off = bool(rows) and not ic.switch_on(conn, ic.SW_REPORT)  # FIX-CORE3-2571 (CD3-15): off after the plan - the rows are settled below, not kept
            cfg = load(conn) if rows else None
        except sqlite3.Error:
            return out
    rows = _still_wanted(db, rows, cfg, ts, out, report_off)
    for r in rows:
        if r["channel"] == "whatsapp" and not hours.in_window(now, window, tz):
            _finish(db, r["id"], "held", "send_hours", ts, not_before=iso_utc(hours.next_opening(now, window, tz)))
            out["held"] += 1
            continue
        if not _claim(db, r["id"], ts):
            continue  # another pass took it, or it left the due states meanwhile
        try:
            (_deliver_email if r["channel"] == "email" else _deliver_whatsapp)(db, r, ts, now, out, store)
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


def janitor(db: Database, settings: Any = None, now_ts: float | None = None) -> dict[str, int] | None:
    """main.janitor_tick (every 30 s): self-throttled to once a minute; a read first so a quiet installation takes no write lock."""
    t = float(now_ts if now_ts is not None else time.time())
    if not _PASS.due(t):
        return None
    with db.connection(mode="read", label="insights.delivery.peek") as conn:
        try:
            busy = load(conn)["enabled"] or conn.execute("SELECT 1 FROM insights_report_sends WHERE status IN ('queued','held','retry') "
                                                         "OR (status = 'failed' AND reason = 'claimed') LIMIT 1").fetchone() is not None
        except sqlite3.Error:
            return None
    if not busy:
        return None
    store = None
    if settings is not None:
        from pathlib import Path

        from . import energy_store as st

        if (Path(settings.data_dir) / st.FILE_NAME).exists():
            store = st.store_for(settings)
    out = process(db, t, store)
    with db.connection(label="insights.delivery.prune") as conn:
        cutoff = iso_utc(dt.datetime.fromtimestamp(t - 400 * 86400, dt.timezone.utc))
        conn.execute("DELETE FROM insights_report_sends WHERE finished_at IS NOT NULL AND finished_at < ?", (cutoff,))
    return out


def reset() -> None:
    _PASS.reset()


register_reset(__name__, ("_PASS",), reset)  # CR-BE-COMPLEXITY-2450: a shared-class singleton (tests/test_singletons_registered.py)
