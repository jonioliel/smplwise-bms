"""CR-INTAKE99 (docs/changes/CR-INTAKE99.md) as answered by the owner 2026-10-24 (questions 143-156, follow-up 267) - phases 1-3 only:
free-text WhatsApp requests become DRAFTS that a human approves. NO public page, NO web form, NO external model (rules only,
services/tickets/intake_rules.py).

What this module does:
- `accept()` is called by the inbound worker for a message that matched nothing else (`unknown_sender`). Only numbers on the MANAGED
  LIST (`ticket_intake_known`, owner 146) open a draft; any other number gets one fixed reply (owner 267) and a counter that feeds the
  daily summary. A draft is never a ticket: nothing is created, assigned, dispatched or sent to a vendor before a handler approves.
- the handler's side: list / read / edit / approve / merge / reject. Approval is `create.create_ticket()` as the approver (origin
  `inbound`), so the approver needs `tickets.create` where the ticket lies; the new request carries a "needs review" note.
- the managed list: add / change / remove a number (a person on the list is NOT added to the contact directory, owner 151).
- retention (owner 152: numbers and drafts are outside the project backup) and the daily summary of unlisted attempts.

Privacy rules kept here: audit rows and notifications carry ids, counts and field names only - never the text or a number; the number
is shown masked (last four digits); a requester's text is plain text everywhere (text_hygiene.clean_text, no linkify); the draft text
is removed by the retention step.

Permission (`tickets.intake`, owner 143): nobody by default except system administrators; department managers hold it implicitly
(`may_handle`). Managing the list needs `tickets.intake` held explicitly or `tickets.configure`."""
from __future__ import annotations

import datetime as dt
import json
import logging
import re
import sqlite3
from typing import Any, Mapping

from ...count_form import counted
from ...audit import audit
from ... import sysnote
from ...db import new_id
from ...errors import ApiError, field_error
from ...rbac import audited_refusal
from .. import default_names, shared_edit
from . import access, create, intake_rules as rules, model, naming, settings_doc, store
from .access import Viewer, text
from .channel import keyed_hash
from .text_hygiene import clean_text
from .timeutil import iso_s, parse_naive_local

log = logging.getLogger("smplwise.tickets.intake")
UTC = dt.timezone.utc

TEXT_MAX = 2000  # per draft, after cleaning
MESSAGES_MAX = 10  # per draft (the column CHECK)
URGENT_OVER_CAP = 6  # INTAKE-CAP-URGENT-2812: once an allowance is used up, an urgent draft is still opened while its number opened fewer than these in the hour
URGENT_OVER_CAP_ALL = 30  # and all the numbers together fewer than these
NAME_MAX = 80
ORG_MAX = 80
REJECT_REASONS = ("not_a_request", "duplicate", "spam", "abusive", "out_of_scope", "test")
NOTIFY_NEW = "ticket.intake_new"
NOTIFY_UNLISTED = "ticket.intake_unlisted"
NEEDS_REVIEW_NOTE = sysnote.note("ticket.intake_review")  # I18N-SYSNOTES-2630: a system note (its value is the old Hebrew)
EDIT_KEYS = ("department_id", "category_id", "priority_key", "location_id", "place_other", "title", "description")
PRIORITY_KEYS = ("urgent", "high", "normal", "low")
LEXICON_KINDS = ("category", "place", "urgency", "stop", "domain_map")
ID = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$")


_iso = iso_s  # CR-TK-TIMEUTIL-2436 (01:F-06/F-07): the shared helper under this module's name


_parse = parse_naive_local  # CR-TK-TIMEUTIL-2436 (01:F-06/F-07): the shared helper under this module's name


def cfg(conn: sqlite3.Connection) -> dict[str, Any]:
    return settings_doc.read(conn)["intake"]


def is_on(conn: sqlite3.Connection) -> bool:
    """Intake works only with the tickets module AND `intake.enabled`."""
    return access.module_on(conn) and bool(cfg(conn)["enabled"])


# test-only: no product caller; used by tests/test_tickets_rfq.py, tests/test_tickets_rfq_order.py. Kept (owner decision O10 a, CR-BE-DEAD-CODE-2442).
def whatsapp_on(conn: sqlite3.Connection) -> bool:
    c = cfg(conn)
    return access.module_on(conn) and bool(c["enabled"] and c["whatsapp"])


# ---------------------------------------------------------------- permissions

def may_handle(viewer: Viewer) -> bool:
    """`tickets.intake` (system administrators by role) or a department MANAGER (owner 143: managers hold it automatically)."""
    if viewer.holds_installation(access.INTAKE):
        return True
    return access.MANAGE in viewer.anywhere and any(role == "manager" for role in viewer.roles.values())


def draft_scope(viewer: Viewer) -> frozenset[str] | None:
    """SEC217 (security review 2.16.0, finding 4.1): the departments whose drafts this handler sees. None = every draft (`tickets.intake`
    held installation-wide, or a manager who also holds tickets.all_departments - he manages every department's requests anyway);
    otherwise the departments he MANAGES. A draft belongs to its edited department, else the suggested one, else the intake default
    department (the same order as an approval); a draft with no department at all is seen installation-wide only."""
    if viewer.holds_installation(access.INTAKE):
        return None
    if access.MANAGE not in viewer.anywhere:
        return frozenset()
    if access.ALL_DEPARTMENTS in viewer.anywhere:
        return None
    return frozenset(d for d, role in viewer.roles.items() if role == "manager")


# the draft's department in SQL, in the order of _final_values (edited key present - even null - wins over the suggestion)
_DRAFT_DEPT_SQL = ("COALESCE(CASE WHEN json_type(COALESCE(NULLIF(edited_json, ''), '{}'), '$.department_id') IS NOT NULL "
                   "THEN json_extract(COALESCE(NULLIF(edited_json, ''), '{}'), '$.department_id') "
                   "ELSE json_extract(COALESCE(NULLIF(suggestion_json, ''), '{}'), '$.department_id') END, NULLIF(?, ''))")


def _scope_sql(conn: sqlite3.Connection, viewer: Viewer) -> tuple[str, list[Any]]:
    """A WHERE fragment (with its parameters) that keeps the drafts of `draft_scope`; empty for an installation-wide handler."""
    scope = draft_scope(viewer)
    if scope is None:
        return "", []
    if not scope:
        return " AND 0", []
    marks = ",".join("?" * len(scope))
    return f" AND {_DRAFT_DEPT_SQL} IN ({marks})", [cfg(conn)["default_department"] or "", *sorted(scope)]


def draft_department(conn: sqlite3.Connection, r: Mapping[str, Any]) -> str | None:
    edited = json.loads(r["edited_json"] or "{}")
    sug = json.loads(r["suggestion_json"] or "{}")
    dept = edited["department_id"] if "department_id" in edited else sug.get("department_id")
    return dept or (cfg(conn)["default_department"] or None)


def in_scope(conn: sqlite3.Connection, viewer: Viewer, r: Mapping[str, Any]) -> bool:
    scope = draft_scope(viewer)
    if scope is None:
        return True
    dept = draft_department(conn, r)
    return bool(dept) and dept in scope


def may_manage_list(viewer: Viewer) -> bool:
    return viewer.holds_installation(access.INTAKE) or viewer.holds_installation(access.CONFIGURE)


def require_handler(conn: sqlite3.Connection, viewer: Viewer, rid: str | None = None) -> None:
    if not may_handle(viewer):
        audit(conn, actor=viewer.principal, action="ticket.intake.access", decision="denied", resource_type="installation",
              resource_id="tickets", reason="intake_not_allowed", request_id=rid)
        raise ApiError(403, "forbidden", text(conn, "אין הרשאה לקליטת פניות."), details={"permission": access.INTAKE})


def require_list_manager(conn: sqlite3.Connection, viewer: Viewer, rid: str | None = None) -> None:
    if not may_manage_list(viewer):
        audit(conn, actor=viewer.principal, action="ticket.intake.known", decision="denied", resource_type="installation",
              resource_id="tickets", reason="intake_list_not_allowed", request_id=rid)
        raise ApiError(403, "forbidden", text(conn, "אין הרשאה לניהול רשימת המספרים."), details={"permission": access.INTAKE})


def _invalid(conn: sqlite3.Connection, field: str, code: str) -> ApiError:
    return field_error(text(conn, "ערך לא תקין."), problems=[{"field": field, "code": code}])


# ---------------------------------------------------------------- the lexicon of this installation

def build_lexicon(conn: sqlite3.Connection) -> rules.Lexicon:
    """The shipped seed plus this installation's own names (categories and organisation locations, weight 3) and the configurer's
    rows (`ticket_intake_lexicon`): synonyms, the seed-domain -> category mapping, urgency words, stop words."""
    extra: list[rules.Entry] = []
    names: dict[str, str] = {}
    domain_map: dict[str, str] = {}
    stop: list[str] = []
    active_cats = {r["id"]: r["name"] for r in conn.execute("SELECT id, name FROM ticket_categories WHERE active = 1 AND deleted_at IS NULL")}
    for cid, name in active_cats.items():
        names[cid] = name
        toks = rules.phrase_tokens(name)
        if toks:
            extra.append(rules.Entry(toks, "cat", f"cat:{cid}", rules.NAME_WEIGHT, f"N-cat-{cid}"))
    locations = {r["id"]: r["name"] for r in conn.execute("SELECT id, name FROM ticket_org_locations WHERE active = 1")}
    for lid, name in locations.items():
        toks = rules.phrase_tokens(name)
        if toks:
            extra.append(rules.Entry(toks, "loc", f"loc:{lid}", rules.NAME_WEIGHT, f"N-loc-{lid}"))
    for r in conn.execute("SELECT kind, target_id, phrase FROM ticket_intake_lexicon ORDER BY created_at, id"):
        kind, target, phrase = r["kind"], r["target_id"], r["phrase"]
        if kind == "domain_map":
            if target in active_cats:
                domain_map[phrase] = target
            continue
        if kind == "stop":
            stop.append(phrase)
            continue
        toks = rules.phrase_tokens(phrase)
        if not toks:
            continue
        if kind == "category" and target in active_cats:
            extra.append(rules.Entry(toks, "cat", f"cat:{target}", rules.NAME_WEIGHT, f"S-cat-{target}"))
        elif kind == "place" and target in locations:
            extra.append(rules.Entry(toks, "loc", f"loc:{target}", rules.NAME_WEIGHT, f"S-loc-{target}"))
        elif kind == "urgency":
            if target == "urgent":
                extra.append(rules.Entry(toks, "safety", "U-custom", rules.SEED_WEIGHT, "U-custom"))
            elif target == "high":
                extra.append(rules.Entry(toks, "high", "U-high", rules.SEED_WEIGHT, "U-high-custom"))
            elif target == "low":
                extra.append(rules.Entry(toks, "low", "U-low", rules.SEED_WEIGHT, "U-low-custom"))
    lex = rules.seed_lexicon(extra, domain_category=domain_map, category_names=names, extra_stop=stop)
    lex.off = danger_off(conn)
    return lex


def danger_off(conn: sqlite3.Connection) -> frozenset[str]:
    """DANGER-SETTINGS-2820: the kinds of danger this installation does not call urgent. The words it added itself are urgent always."""
    return frozenset(cfg(conn)["danger_off"])


def suggestion_for(conn: sqlite3.Connection, body: str) -> dict[str, Any]:
    """The rule suggestion with the department of the category (or the installation's intake default) resolved."""
    c = cfg(conn)
    unread = {"category": {"value": None, "confidence": "none", "evidence": [], "candidates": []},
              "location": {"value": None, "confidence": "none", "evidence": []},
              "place": {"text": "", "confidence": "none", "evidence": [], "parts": []},
              "urgency": {"value": "normal", "confidence": "none", "evidence": []},
              "title": rules._title(body), "title_short": False, "flags": [], "unmapped_domains": [], "department_id": c["default_department"] or None}
    if c["classifier"] == "off":
        return unread
    try:
        sug = rules.suggest(body, build_lexicon(conn))
    except Exception as exc:  # noqa: BLE001 - a text the rules cannot read is a request all the same, and may be a danger; never the text in the log
        log.error("an intake text could not be read, opened as urgent (%s)", type(exc).__name__)
        return {**unread, "urgency": {**unread["urgency"], "value": "urgent"}, "flags": ["safety"]}
    dept = None
    cat = sug["category"]["value"]
    if cat:
        row = store.category(conn, cat)
        dept = row["department_id"] if row else None
    sug["department_id"] = dept or (c["default_department"] or None)
    return sug


# ---------------------------------------------------------------- the managed list of known numbers

def _phone_key(digits: str) -> tuple[str, str | None]:
    from . import contacts

    key, key_id = contacts.phone_key_for(digits)
    if not key:
        raise ValueError("no_key")
    return key, key_id


def known_view(r: Mapping[str, Any]) -> dict[str, Any]:
    return {"id": r["id"], "display_name": r["display_name"], "org": r["org"], "phone_masked": "•••• " + r["last4"], "lang": r["lang"],
            "active": bool(r["active"]), "revision": r["revision"], "created_at": r["created_at"]}


def known_list(conn: sqlite3.Connection, viewer: Viewer, rid: str | None = None) -> dict[str, Any]:
    require_list_manager(conn, viewer, rid)
    rows = conn.execute("SELECT * FROM ticket_intake_known WHERE active = 1 ORDER BY display_name COLLATE NOCASE, id LIMIT 1000").fetchall()
    return {"known": [known_view(r) for r in rows]}


def known_add(conn: sqlite3.Connection, viewer: Viewer, body: Mapping[str, Any], rid: str | None = None) -> dict[str, Any]:
    from . import contacts

    require_list_manager(conn, viewer, rid)
    try:
        name = model.text_field(body.get("display_name"), "display_name", required=True, max_len=NAME_MAX)
        org = model.text_field(body.get("org") or "", "org", required=False, max_len=ORG_MAX)
    except model.Invalid as exc:
        raise _invalid(conn, exc.problems[0].field, exc.problems[0].code) from None
    lang = body.get("lang") or "he"
    if lang not in ("he", "en", "ar", "ru"):
        raise _invalid(conn, "lang", "choice")
    try:
        digits = contacts.normalize_phone(body.get("phone"))
    except contacts.ContactInvalid as exc:
        raise _invalid(conn, "phone", getattr(exc, "code", "format")) from None
    if not digits:
        raise _invalid(conn, "phone", "required")
    try:
        key, key_id = _phone_key(digits)
    except ValueError:
        raise ApiError(409, "module_key_missing", text(conn, "מפתח המודול אינו זמין.")) from None
    if conn.execute("SELECT 1 FROM ticket_intake_known WHERE phone_key = ? AND active = 1", (key,)).fetchone():
        raise ApiError(409, "already_listed", text(conn, "המספר כבר ברשימה."))
    now = _iso(dt.datetime.now(UTC))
    kid = new_id()
    conn.execute("INSERT INTO ticket_intake_known(id, phone_key, key_id, phone_e164, last4, display_name, org, lang, active, created_by, created_at, "
                 "updated_at, revision) VALUES (?,?,?,?,?,?,?,?,1,?,?,?,1)", (kid, key, key_id, digits, digits[-4:], name, org, lang, viewer.uid, now, now))
    audit(conn, actor=viewer.principal, action="ticket.intake.known.add", decision="allowed", resource_type="ticket_intake_known", resource_id=kid,
          request_id=rid, details={"lang": lang})
    return known_view(conn.execute("SELECT * FROM ticket_intake_known WHERE id = ?", (kid,)).fetchone())


def known_remove(conn: sqlite3.Connection, viewer: Viewer, known_id: str, revision: int, rid: str | None = None) -> dict[str, Any]:
    require_list_manager(conn, viewer, rid)
    r = conn.execute("SELECT * FROM ticket_intake_known WHERE id = ? AND active = 1", (known_id,)).fetchone()
    if r is None:
        raise ApiError(404, "known_not_found", text(conn, "הרשומה לא נמצאה."))
    if r["revision"] != revision:
        raise ApiError(409, "known_changed", text(conn, "הרשומה השתנתה בינתיים. טענו מחדש."))
    # the row goes: the number is removed with it (no history of who was listed is kept beyond the audit row)
    conn.execute("DELETE FROM ticket_intake_known WHERE id = ?", (known_id,))
    audit(conn, actor=viewer.principal, action="ticket.intake.known.remove", decision="allowed", resource_type="ticket_intake_known",
          resource_id=known_id, request_id=rid)
    return {"ok": True}


# ---------------------------------------------------------------- the inbound hook

def accept(conn: sqlite3.Connection, *, key: bytes, digits: str | None, content: str, account_key: str | None, now: dt.datetime,
           rt: Any | None = None) -> tuple[str, str | None]:
    """A text message that matched no ticket and no RFQ (`unknown_sender`). Returns (reason, draft id): the reason is written to the
    ticket_inbound envelope. Never raises for a refusal; a database error propagates to the worker's per-event guard.
    Reasons: intake_off | intake_no_number | intake_resident_off (TENANTS-ANSWERS-A-2690 Q17) | intake_unlisted | intake_blocked | intake_cap |
    intake_empty | intake_draft | intake_coalesced."""
    c = cfg(conn)
    if not (access.module_on(conn) and c["enabled"] and c["whatsapp"]):
        return "intake_off", None
    if not digits:
        return "intake_no_number", None
    # TENANTS-ANSWERS-A-2690 (owner Q17): a resident's WhatsApp reaches the management only when Tenant Relations turned it on (default
    # off: no draft, no reply, nothing counted). The opt-out word is never stopped here (`opt_out`: it goes on as before)
    if _resident_inbound(conn, digits, content) == "off":
        return "intake_resident_off", None
    sender = keyed_hash(key, digits)
    known = conn.execute("SELECT * FROM ticket_intake_known WHERE phone_key = ? AND active = 1", (sender,)).fetchone()
    if known is None:
        _unlisted(conn, c, sender, digits, now, rt)
        return "intake_unlisted", None
    body = clean_text(content, multiline=True)[:TEXT_MAX]
    if not body:
        return "intake_empty", None
    blocked = conn.execute("SELECT until FROM ticket_intake_blocks WHERE sender_key = ?", (sender,)).fetchone()
    if blocked is not None and (_parse(blocked["until"]) or now) > now:
        return "intake_blocked", None
    stamp = _iso(now)
    window = _iso(now - dt.timedelta(minutes=c["coalesce_min"]))
    open_draft = conn.execute("SELECT * FROM ticket_intake_drafts WHERE state = 'open' AND sender_key = ? AND last_message_at >= ? "
                              "ORDER BY last_message_at DESC LIMIT 1", (sender, window)).fetchone()
    if open_draft is not None and open_draft["message_count"] < MESSAGES_MAX and len(open_draft["text"] or "") + len(body) + 1 <= TEXT_MAX:
        merged = (open_draft["text"] or "") + "\n" + body
        sug = _joined_suggestion(conn, open_draft, merged, body)
        conn.execute("UPDATE ticket_intake_drafts SET text = ?, message_count = message_count + 1, last_message_at = ?, suggestion_json = ?, "
                     "urgency_key = ?, flags = ?, revision = revision + 1 WHERE id = ?",
                     (merged, stamp, _dumps(sug), sug["urgency"]["value"], _dumps(sug["flags"]), open_draft["id"]))
        if "safety" in sug["flags"] and "safety" not in json.loads(open_draft["flags"] or "[]"):
            _notify_new(conn, open_draft["id"], sug)  # the message that joined made it urgent
        return "intake_coalesced", open_draft["id"]
    sug = suggestion_for(conn, body)
    if _over_cap(conn, c, sender, now):
        if "safety" not in sug["flags"]:
            return "intake_cap", None
        if not _urgent_room(conn, sender, now):
            joined = _join_urgent(conn, sender, body, stamp)
            _notify_beyond(conn, now)  # joined or not: it may be another fire, and a full draft does not hold its words
            return ("intake_coalesced", joined) if joined else ("intake_cap", None)
    did = new_id()
    conn.execute("INSERT INTO ticket_intake_drafts(id, channel, state, revision, received_at, last_message_at, message_count, text, sender_key, known_id, "
                 "account_key, suggestion_json, edited_json, urgency_key, flags) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                 (did, "whatsapp", "open", 1, stamp, stamp, 1, body, sender, known["id"], account_key, _dumps(sug), "{}", sug["urgency"]["value"],
                  _dumps(sug["flags"])))
    _notify_new(conn, did, sug)
    return "intake_draft", did


def _joined_suggestion(conn: sqlite3.Connection, draft: Mapping[str, Any], merged: str, body: str) -> dict[str, Any]:
    """DANGER-NEGATION-2812: the suggestion of a draft with one more message. A message that is a danger by itself makes it urgent whatever was written
    before it, and an urgent draft stays urgent."""
    sug = suggestion_for(conn, merged)
    flags = json.loads(draft["flags"] or "[]")
    if "safety" in sug["flags"]:
        kept = [f for f in flags if f == "emergency_services" and f not in sug["flags"]]
        return {**sug, "flags": [*sug["flags"], *kept]} if kept else sug
    if "safety" in flags:
        urgency = json.loads(draft["suggestion_json"] or "{}").get("urgency") or {"value": "urgent", "confidence": "high", "evidence": []}
    else:
        alone = suggestion_for(conn, body)
        if "safety" not in alone["flags"]:
            return sug
        flags = alone["flags"]
        at = len(merged) - len(body)  # the evidence points into the whole text
        urgency = {**alone["urgency"], "evidence": [[a + at, b + at, *rule] for a, b, *rule in alone["urgency"]["evidence"]]}
    return {**sug, "urgency": urgency, "flags": list(dict.fromkeys([*(f for f in sug["flags"] if f != "safety_negated"), *(f for f in flags if f in ("safety", "emergency_services"))]))}


def _dumps(v: Any) -> str:
    return json.dumps(v, ensure_ascii=False, separators=(",", ":"))


def _over_cap(conn: sqlite3.Connection, c: Mapping[str, Any], sender: str, now: dt.datetime) -> bool:
    def count(since: dt.timedelta, sender_key: str | None = None) -> int:
        at = _iso(now - since)
        if sender_key:
            return int(conn.execute("SELECT COUNT(*) FROM ticket_intake_drafts WHERE sender_key = ? AND received_at >= ?", (sender_key, at)).fetchone()[0])
        return int(conn.execute("SELECT COUNT(*) FROM ticket_intake_drafts WHERE channel = 'whatsapp' AND received_at >= ?", (at,)).fetchone()[0])

    # REPORT-STICKER-2820: stickers have caps of their own - a flood at a wall never closes the queue to the numbers on the list
    open_now = int(conn.execute("SELECT COUNT(*) FROM ticket_intake_drafts WHERE channel = 'whatsapp' AND state = 'open'").fetchone()[0])
    return (open_now >= c["open_max"] or count(dt.timedelta(days=1), sender) >= c["sender_per_day"]
            or count(dt.timedelta(days=7), sender) >= c["sender_per_week"] or count(dt.timedelta(hours=1)) >= c["installation_per_hour"]
            or count(dt.timedelta(days=1)) >= c["installation_per_day"])


def _urgent_room(conn: sqlite3.Connection, sender: str, now: dt.datetime) -> bool:
    """INTAKE-CAP-URGENT-2812: a message of danger has room above every allowance, within bounds of its own: whoever is told has been rung by then."""
    opened = dict(tuple(r) for r in conn.execute("SELECT sender_key, COUNT(*) FROM ticket_intake_drafts WHERE received_at >= ? AND flags LIKE '%\"safety\"%' GROUP BY sender_key",
                                                 (_iso(now - dt.timedelta(hours=1)),)))
    mine = opened.get(sender, 0)
    if not mine:  # the first of a number in the hour always has a place: it may be the only one who saw it. The list of numbers is the installation's own
        return True
    return mine < URGENT_OVER_CAP and sum(min(n, URGENT_OVER_CAP) for n in opened.values()) < URGENT_OVER_CAP_ALL  # nobody fills the common bound alone


def _join_urgent(conn: sqlite3.Connection, sender: str, body: str, stamp: str) -> str | None:
    """Past those bounds a message of danger joins the newest urgent draft of its sender that still waits (its id; None when there is none)."""
    r = conn.execute("SELECT * FROM ticket_intake_drafts WHERE state = 'open' AND sender_key = ? AND flags LIKE '%\"safety\"%' "
                     "ORDER BY last_message_at DESC, rowid DESC LIMIT 1", (sender,)).fetchone()
    if r is None:
        return None
    merged = (r["text"] or "") + "\n" + body
    if r["message_count"] < MESSAGES_MAX and len(merged) <= TEXT_MAX:
        conn.execute("UPDATE ticket_intake_drafts SET text = ?, message_count = message_count + 1, last_message_at = ?, revision = revision + 1 WHERE id = ?",
                     (merged, stamp, r["id"]))
    else:  # full: the time alone, so that a handler's decision is not refused for it
        conn.execute("UPDATE ticket_intake_drafts SET last_message_at = ? WHERE id = ?", (stamp, r["id"]))
    return r["id"]


def _notify_beyond(conn: sqlite3.Connection, now: dt.datetime) -> None:
    """One notification an hour with the number of messages of danger past those bounds: it rings once, and then only its number grows."""
    key = f"ticket-intake-beyond:{now.strftime('%Y-%m-%dT%H')}"
    try:
        row = conn.execute("SELECT count FROM notifications WHERE dedupe_key = ? AND state != 'resolved'", (key,)).fetchone()
    except sqlite3.Error:  # a notification never loses a message
        log.warning("the count of dangers past the bounds could not be read", exc_info=True)
        row = None
    _signal(conn, NOTIFY_NEW, key, key, f"דיווחי סכנה מעבר למכסה: {row['count'] + 1 if row else 1}", "לבדיקה מיד בתור הפניות. ייתכן שחלקם לא נשמרו", severity=DANGER)


def _resident_inbound(conn: sqlite3.Connection, digits: str, content: str) -> str:
    """services/tenants/wa.resident_inbound - `not_resident` while Tenant Relations' tables are not there (a database before them)."""
    from ..tenants import wa as tenants_wa

    try:
        return tenants_wa.resident_inbound(conn, digits, content)
    except sqlite3.OperationalError:
        return "not_resident"


def _unlisted(conn: sqlite3.Connection, c: Mapping[str, Any], sender: str, digits: str, now: dt.datetime, rt: Any | None) -> None:
    """Owner 267: no draft; one fixed reply (bounded per number and day); the attempt is counted for the daily summary."""
    day = now.date().isoformat()
    conn.execute("INSERT INTO ticket_intake_unlisted(day, sender_key, last4, attempts, replied) VALUES (?,?,?,1,0) "
                 "ON CONFLICT(day, sender_key) DO UPDATE SET attempts = attempts + 1", (day, sender, digits[-4:]))
    row = conn.execute("SELECT attempts, replied FROM ticket_intake_unlisted WHERE day = ? AND sender_key = ?", (day, sender)).fetchone()
    if not c["unlisted_reply"] or rt is None or int(row["replied"]) >= c["unlisted_reply_per_day"]:
        return
    try:
        rt.enqueue(conn, purpose="intake_reply", channel="whatsapp", test_target=digits, template_id="starter:intake_unlisted",
                   idempotency_key=f"intake-unlisted:{day}:{sender}:{int(row['replied'])}")
        conn.execute("UPDATE ticket_intake_unlisted SET replied = replied + 1 WHERE day = ? AND sender_key = ?", (day, sender))
    except Exception as exc:  # noqa: BLE001 - a reply that cannot be queued never loses the counted attempt
        log.warning("intake unlisted reply not queued (%s)", type(exc).__name__)


def _signal(conn: sqlite3.Connection, source: str, subject_id: str | None, dedupe: str, title: str, body: str, *, resolve: bool = False,
            severity: str | None = None, kind: str = "system", resolution: str | None = None, link: str = "#/tickets?intake=1", sticker: bool = False) -> None:
    from .. import notify

    try:
        if resolve:
            notify.emit_full(conn, notify.Signal(source=source, subject_kind=kind, subject_id=None, dedupe_key=dedupe, resolve=True,
                                                 params={"resolution": resolution} if resolution else {}))
        else:
            notify.emit_full(conn, notify.Signal(source=source, subject_kind=kind, subject_id=subject_id, dedupe_key=dedupe, severity=severity,
                                                 params={"title": title, "body": body}, link=link, origin={"sticker": True} if sticker else {}))
    except Exception:  # noqa: BLE001 - a notification never loses a draft
        log.warning("intake notification failed", exc_info=True)


DANGER = "critical"  # INTAKE-URGENT-MANAGERS-2820: a danger found in the words rings in the quiet hours, whatever a department says of its urgent requests


def _notify_new(conn: sqlite3.Connection, draft_id: str, sug: Mapping[str, Any], *, rings: bool = True, sticker: bool = False) -> None:
    """`rings` false: a danger over the ring limit of the stickers (report_stickers._ring_verdict), told as an ordinary request is."""
    safety = "safety" in sug.get("flags", [])
    severity = DANGER if safety and rings else None
    _signal(conn, NOTIFY_NEW, f"intake:{draft_id}", f"ticket-intake:{draft_id}",
            "פנייה דחופה ממתינה לאישור" if safety else "פנייה חדשה ממתינה לאישור", "לאישור בתור הפניות",  # counts / urgency only: never the text
            severity=severity, sticker=sticker)
    if safety and rings:
        _tell_managers(conn, draft_id, sticker=sticker)


def _tell_managers(conn: sqlite3.Connection, draft_id: str, *, sticker: bool = False, key: str | None = None, title: str = "פנייה דחופה ממתינה לאישור",
                   body: str = "לאישור בתור הפניות") -> None:
    """INTAKE-URGENT-MANAGERS-2820: the managers of the department, after `ticket.intake_new`, which says who knows already."""
    from . import intake_managers

    try:
        anyone = intake_managers.anyone_to_tell(conn, draft_id)
    except Exception:  # noqa: BLE001 - a notification never loses a draft
        log.warning("the managers of an urgent intake draft could not be read", exc_info=True)
        return
    if anyone:
        _signal(conn, intake_managers.SOURCE, draft_id, key or intake_managers.dedupe(draft_id), title, body, severity=DANGER, kind=intake_managers.SUBJECT, sticker=sticker)


RUNG_WITHIN = dt.timedelta(hours=1)  # an approval this soon after the ring is the same news


def rung_while_waiting(conn: sqlite3.Connection, ticket_id: str, notified_at: str) -> set[str]:
    """INTAKE-URGENT-RINGS-2811: the people whose phone already rang for this ticket while it waited for approval, up to an hour before its
    approval. Empty for a later notification of the ticket, for what was sent before the request became urgent, and for a ring that did not arrive."""
    r = conn.execute("SELECT id, decided_at FROM ticket_intake_drafts WHERE ticket_id = ? AND state = 'approved'", (ticket_id,)).fetchone()
    if r is None or notified_at > r["decided_at"]:
        return set()
    since = _iso((_parse(r["decided_at"]) or dt.datetime.now(UTC)) - RUNG_WITHIN)
    return {x[0] for x in conn.execute("SELECT DISTINCT d.user_id FROM notification_deliveries d JOIN notifications n ON n.id = d.notification_id "
                                       "WHERE n.dedupe_key IN (?, ?, ?) AND n.severity = 'critical' AND d.status = 'sent' AND d.sent_at >= ? AND d.mode != 'resolved' "
                                       "AND (d.mode != 'new' OR NOT EXISTS (SELECT 1 FROM notification_deliveries r WHERE r.notification_id = n.id AND r.mode = 'renotify')) "
                                       "AND d.channel IN ('webpush', 'app', 'whatsapp') AND d.user_id IS NOT NULL", (f"ticket-intake:{r['id']}", f"ticket-intake-managers:{r['id']}", f"ticket-intake-danger:{r['id']}", since))}


def notify_danger(conn: sqlite3.Connection, draft_id: str, *, sticker: bool = False) -> None:
    """REPORT-STICKER-2820: a later report on a waiting draft speaks of danger. It rings again although an alert is open: the former one is closed
    without a word first (an open alert folds the next one silently). The caller limits how often (report_stickers._joined). The
    severity is that of a new urgent draft (`_notify_new`), so it rings in the quiet hours too, and the managers of the department are told as of a new one."""
    from . import intake_managers

    _signal(conn, NOTIFY_NEW, None, f"ticket-intake-danger:{draft_id}", "", "", resolve=True, resolution="superseded")
    _signal(conn, NOTIFY_NEW, f"intake:{draft_id}", f"ticket-intake-danger:{draft_id}", "פנייה דחופה ממתינה לאישור", "לאישור בתור הפניות",
            severity=DANGER, sticker=sticker)
    _signal(conn, intake_managers.SOURCE, None, intake_managers.dedupe(draft_id), "", "", resolve=True, kind=intake_managers.SUBJECT, resolution="superseded")
    _tell_managers(conn, draft_id, sticker=sticker)


def notify_many(conn: sqlite3.Connection, draft_id: str, key: str, title: str, body: str, link: str) -> None:
    """STICKER-RING-CAP-2830: the stickers are over their ring limit. It rings, because the next reports may not; the caller counts how often. To the
    administrators, with the way to turn a sticker off, and to the managers of the department of `draft_id`, whose link is the queue."""
    end_many(conn, key)
    _signal(conn, NOTIFY_NEW, key, key, title, body, severity=DANGER, link=link, sticker=True)
    _tell_managers(conn, draft_id, sticker=True, key=f"{key}:managers", title=title, body=body)


def end_many(conn: sqlite3.Connection, key: str) -> None:
    """Closed without a word."""
    from . import intake_managers

    _signal(conn, NOTIFY_NEW, None, key, "", "", resolve=True, resolution="superseded")
    _signal(conn, intake_managers.SOURCE, None, f"{key}:managers", "", "", resolve=True, kind=intake_managers.SUBJECT, resolution="superseded")


# ---------------------------------------------------------------- drafts (the handler's side)

def draft_view(conn: sqlite3.Connection, r: Mapping[str, Any], *, detail: bool = False, viewer: Viewer | None = None) -> dict[str, Any]:
    sug = json.loads(r["suggestion_json"] or "{}")
    edited = json.loads(r["edited_json"] or "{}")
    known = conn.execute("SELECT display_name, org, last4 FROM ticket_intake_known WHERE id = ?", (r["known_id"],)).fetchone() if r["known_id"] else None
    text_ = r["text"] or ""
    out: dict[str, Any] = {
        "id": r["id"], "state": r["state"], "revision": r["revision"], "received_at": r["received_at"], "last_message_at": r["last_message_at"],
        "message_count": r["message_count"], "urgency": r["urgency_key"] or "normal", "flags": json.loads(r["flags"] or "[]"),
        "requester": ({"name": known["display_name"], "org": known["org"], "phone_masked": "•••• " + known["last4"]} if known else None),
        "first_line": text_.split("\n", 1)[0][:140], "ticket_id": r["ticket_id"], "reject_reason": r["reject_reason"],
        "department_id": edited.get("department_id", sug.get("department_id")),
        "category_id": edited.get("category_id", (sug.get("category") or {}).get("value")), "channel": r["channel"],
    }
    if r["channel"] == "sticker":
        from . import report_stickers

        out.update(report_stickers.view(conn, r, detail=detail))
    if detail:
        out.update({"text": text_, "suggestion": sug, "edited": edited, "duplicates": _duplicates(conn, r, sug, viewer)})
    return out


def _duplicates(conn: sqlite3.Connection, r: Mapping[str, Any], sug: Mapping[str, Any], viewer: Viewer | None = None) -> dict[str, Any]:
    """Possible duplicates: other OPEN drafts of the same sender; open tickets in the same category in the last 7 days (numbers only).
    SEC217 (finding 4.1): with a viewer, only drafts inside his scope and tickets he may see; without one (internal callers) nothing."""
    if viewer is None:
        return {"drafts": [], "ticket_numbers": []}
    where, params = _scope_sql(conn, viewer)
    same = conn.execute(f"SELECT id FROM ticket_intake_drafts WHERE state = 'open' AND sender_key = ? AND id <> ?{where} LIMIT 5",
                        (r["sender_key"], r["id"], *params)).fetchall()
    cat = (sug.get("category") or {}).get("value")
    tickets: list[int] = []
    if cat:
        since = _iso(dt.datetime.now(UTC) - dt.timedelta(days=7))
        rows = conn.execute(
            "SELECT id, number FROM tickets WHERE category_id = ? AND created_at >= ? AND status NOT IN ('closed','cancelled') ORDER BY number DESC LIMIT 50",
            (cat, since)).fetchall()
        seen = access.visible_by_ids(viewer, [x["id"] for x in rows])
        tickets = [x["number"] for x in rows if x["id"] in seen][:5]
    if r["related_ticket_id"]:  # REPORT-STICKER-2820: the request already open for this very sticker and problem comes first
        rel = conn.execute("SELECT id, number FROM tickets WHERE id = ?", (r["related_ticket_id"],)).fetchone()
        if rel is not None and rel["id"] in access.visible_by_ids(viewer, [rel["id"]]):
            tickets = [rel["number"], *(n for n in tickets if n != rel["number"])][:5]
    return {"drafts": [x["id"] for x in same], "ticket_numbers": tickets}


def list_drafts(conn: sqlite3.Connection, viewer: Viewer, *, state: str = "open", limit: int = 20, offset: int = 0, rid: str | None = None) -> dict[str, Any]:
    require_handler(conn, viewer, rid)
    state = state if state in ("open", "approved", "merged", "rejected", "expired") else "open"
    limit = max(1, min(int(limit), 50))
    order = ("CASE urgency_key WHEN 'urgent' THEN 0 WHEN 'high' THEN 1 WHEN 'normal' THEN 2 ELSE 3 END, received_at"
             if state == "open" else "received_at DESC")
    where, params = _scope_sql(conn, viewer)  # SEC217 (finding 4.1): a department manager sees his departments' drafts only
    rows = conn.execute(f"SELECT * FROM ticket_intake_drafts WHERE state = ?{where} ORDER BY {order} LIMIT ? OFFSET ?",
                        (state, *params, limit, max(0, int(offset)))).fetchall()
    total = int(conn.execute(f"SELECT COUNT(*) FROM ticket_intake_drafts WHERE state = ?{where}", (state, *params)).fetchone()[0])
    return {"drafts": [draft_view(conn, r, viewer=viewer) for r in rows], "total": total, "enabled": is_on(conn)}


def draft_row(conn: sqlite3.Connection, draft_id: str) -> sqlite3.Row | None:
    return conn.execute("SELECT * FROM ticket_intake_drafts WHERE id = ?", (draft_id,)).fetchone()


def told_of(conn: sqlite3.Connection, dedupe_key: str) -> set[str]:
    """The recipients of the notification with this key, unless it is resolved."""
    return {r[0] for r in conn.execute("SELECT r.user_id FROM notification_recipients r JOIN notifications n ON n.id = r.notification_id "
                                       "WHERE n.dedupe_key = ? AND n.state != 'resolved'", (dedupe_key,))}


def _draft(conn: sqlite3.Connection, draft_id: str, viewer: Viewer | None = None) -> sqlite3.Row:
    """A draft by id; with a viewer, a draft outside his scope is the SAME 404 as an unknown id (SEC217, finding 4.1)."""
    r = draft_row(conn, draft_id)
    if r is None or (viewer is not None and not in_scope(conn, viewer, r)):
        raise ApiError(404, "draft_not_found", text(conn, "הפנייה לא נמצאה."))
    return r


def get_draft(conn: sqlite3.Connection, viewer: Viewer, draft_id: str, rid: str | None = None) -> dict[str, Any]:
    require_handler(conn, viewer, rid)
    return draft_view(conn, _draft(conn, draft_id, viewer), detail=True, viewer=viewer)


def _open_draft(conn: sqlite3.Connection, draft_id: str, revision: int, viewer: Viewer | None = None) -> sqlite3.Row:
    r = _draft(conn, draft_id, viewer)
    if r["state"] != "open" or r["revision"] != revision:
        raise ApiError(409, "draft_changed", text(conn, "הפנייה כבר טופלה או שהשתנתה. טענו מחדש."))
    return r


def _clean_edits(conn: sqlite3.Connection, raw: Mapping[str, Any]) -> dict[str, Any]:
    out: dict[str, Any] = {}
    for k, v in raw.items():
        if k not in EDIT_KEYS:
            raise _invalid(conn, k, "unknown")
        if v is None or v == "":
            out[k] = None
            continue
        if not isinstance(v, str):
            raise _invalid(conn, k, "type")
        if k in ("department_id", "category_id", "location_id"):
            if not ID.match(v):
                raise _invalid(conn, k, "format")
            exists = {"department_id": "ticket_departments", "category_id": "ticket_categories", "location_id": "ticket_org_locations"}[k]
            if conn.execute(f"SELECT 1 FROM {exists} WHERE id = ?", (v,)).fetchone() is None:
                raise _invalid(conn, k, "unknown")
            out[k] = v
        elif k == "priority_key":
            if v not in PRIORITY_KEYS:
                raise _invalid(conn, k, "choice")
            out[k] = v
        elif k == "title":
            out[k] = model.text_field(v, "title", required=False, max_len=model.TITLE_MAX)
        elif k == "description":
            out[k] = model.text_field(v, "description", required=False, max_len=model.DESCRIPTION_MAX, multiline=True)
        else:
            out[k] = model.text_field(v, "place_text", required=False, max_len=create.PLACE_OTHER_MAX)
    return out


def edit_draft(conn: sqlite3.Connection, viewer: Viewer, draft_id: str, revision: int, values: Mapping[str, Any], rid: str | None = None) -> dict[str, Any]:
    require_handler(conn, viewer, rid)
    r = _open_draft(conn, draft_id, revision, viewer)
    try:
        clean = _clean_edits(conn, values)
    except model.Invalid as exc:
        raise _invalid(conn, exc.problems[0].field, exc.problems[0].code) from None
    edited = json.loads(r["edited_json"] or "{}")
    edited.update(clean)
    conn.execute("UPDATE ticket_intake_drafts SET edited_json = ?, revision = revision + 1 WHERE id = ?", (_dumps(edited), draft_id))
    audit(conn, actor=viewer.principal, action="ticket.intake.edit", decision="allowed", resource_type="ticket_intake_draft", resource_id=draft_id,
          request_id=rid, details={"fields": sorted(clean)})
    # the answer to the edit itself is the edited draft; when he routed it to a department he does not manage it leaves his queue
    # (the next read is the uniform 404) - nothing he had not already seen
    return draft_view(conn, _draft(conn, draft_id), detail=True, viewer=viewer)


def _feedback(conn: sqlite3.Connection, r: Mapping[str, Any], final: Mapping[str, Any], now: str) -> None:
    """Counts material only (record 4.8): the suggested vs the final id per field, never the text."""
    sug = json.loads(r["suggestion_json"] or "{}")
    pairs = {"category": ((sug.get("category") or {}).get("value"), final.get("category_id"), (sug.get("category") or {}).get("confidence")),
             "department": (sug.get("department_id"), final.get("department_id"), None),
             "urgency": ((sug.get("urgency") or {}).get("value"), final.get("priority_key") or (sug.get("urgency") or {}).get("value"),
                         (sug.get("urgency") or {}).get("confidence")),
             "location": ((sug.get("location") or {}).get("value"), final.get("location_id"), (sug.get("location") or {}).get("confidence"))}
    for field, (suggested, fin, conf) in pairs.items():
        conn.execute("INSERT OR REPLACE INTO ticket_intake_feedback(draft_id, field, suggested, final, confidence, rules, at) VALUES (?,?,?,?,?,?,?)",
                     (r["id"], field, suggested, fin, conf, "[]", now))


def _final_values(conn: sqlite3.Connection, r: Mapping[str, Any]) -> dict[str, Any]:
    c = cfg(conn)
    sug = json.loads(r["suggestion_json"] or "{}")
    edited = json.loads(r["edited_json"] or "{}")
    body = r["text"] or ""

    def pick(key: str, suggested: Any) -> Any:
        return edited[key] if key in edited else suggested

    urgency = (sug.get("urgency") or {}).get("value")
    return {
        "department_id": pick("department_id", sug.get("department_id")) or (c["default_department"] or None),
        "category_id": pick("category_id", (sug.get("category") or {}).get("value")),
        "priority_key": pick("priority_key", urgency if urgency and urgency != "normal" else None),
        "location_id": pick("location_id", (sug.get("location") or {}).get("value")),
        "place_other": pick("place_other", (sug.get("place") or {}).get("text") or "") or "",
        "title": pick("title", sug.get("title") or "") or "",
        "description": pick("description", body) or body,
    }


def _default_title(conn: sqlite3.Connection, viewer: Viewer, key: str, **values: Any) -> str:
    """I18N-EN-2490 (owner N53): the title of a request approved without a subject, in the approver's interface language; the English
    names the module by its own English name (naming.py tokens rendered first, then the values - a value is never read as a token)."""
    lang = default_names.lang_of(conn, viewer.principal)
    return default_names.fill(naming.render_for(conn, default_names.template(key, lang), lang), **values)


def approve(conn: sqlite3.Connection, viewer: Viewer, draft_id: str, revision: int, rid: str | None = None, rt: Any | None = None,
            data_dir: Any | None = None) -> dict[str, Any]:
    """The draft becomes ONE ordinary request through the module's one creation path, as the approver (origin `inbound`). The approver
    needs tickets.create where the ticket lies (create_ticket checks). The request carries a 'needs review' note; nothing is assigned
    or dispatched. One reply with the request number goes to the requester when `intake.approval_reply` is on (owner 144)."""
    require_handler(conn, viewer, rid)
    r = _open_draft(conn, draft_id, revision, viewer)
    v = _final_values(conn, r)
    if not v["department_id"]:
        raise _invalid(conn, "department_id", "required")
    title = v["title"] or (v["place_other"] and _default_title(conn, viewer, "ticket.from_place", place=v["place_other"])) or _default_title(conn, viewer, "ticket.no_subject")
    try:
        spec = create.TicketSpec(department_id=v["department_id"], title=title, description=v["description"], category_id=v["category_id"],
                                 priority_key=v["priority_key"], origin="inbound", location_id=v["location_id"], place_other=v["place_other"],
                                 entity_id=_stickers().entity_for(conn, viewer, r) if r["channel"] == "sticker" else None)
        res = create.create_ticket(conn, spec, viewer, rid=rid)
    except model.Invalid as exc:
        raise _invalid(conn, exc.problems[0].field, exc.problems[0].code) from None
    now = _iso(dt.datetime.now(UTC))
    store.insert_event(conn, res.ticket_id, "note", actor_kind="system", actor_name="", via="system", body=NEEDS_REVIEW_NOTE,
                       data={"intake_draft": draft_id, "needs_review": True}, at=now)
    conn.execute("UPDATE ticket_intake_drafts SET state = 'approved', decided_by = ?, decided_at = ?, ticket_id = ?, revision = revision + 1 WHERE id = ?",
                 (viewer.uid, now, res.ticket_id, draft_id))
    _feedback(conn, r, v, now)
    audit(conn, actor=viewer.principal, action="ticket.intake.approve", decision="allowed", resource_type="ticket_intake_draft", resource_id=draft_id,
          request_id=rid, details={"ticket_id": res.ticket_id, "number": res.number})
    _resolve_notification(conn, draft_id)
    if r["channel"] == "sticker":
        _stickers().carry(conn, viewer, r, res.ticket_id, now, data_dir)
        replied = _stickers().tell_reporters(conn, r, res.number, rt)
        _stickers().decided(conn, draft_id)
    else:
        replied = _reply_approved(conn, r, res.number, rt)
    return {"ticket_id": res.ticket_id, "number": res.number, "reply_queued": replied}


def _stickers() -> Any:
    """REPORT-STICKER-2820: what a draft made from a sticker adds (loaded late: that module builds on this one)."""
    from . import report_stickers

    return report_stickers


def _reply_approved(conn: sqlite3.Connection, r: Mapping[str, Any], number: int, rt: Any | None) -> bool:
    if rt is None or not cfg(conn)["approval_reply"] or not r["known_id"]:
        return False
    known = conn.execute("SELECT phone_e164, lang FROM ticket_intake_known WHERE id = ? AND active = 1", (r["known_id"],)).fetchone()
    if known is None:
        return False
    try:
        rt.enqueue(conn, purpose="intake_reply", channel="whatsapp", test_target=known["phone_e164"], template_id=f"starter:intake_approved:{known['lang']}",
                   params={"number": str(number)}, idempotency_key=f"intake-approved:{r['id']}")
        return True
    except Exception as exc:  # noqa: BLE001 - the request exists; a failed reply never undoes an approval
        log.warning("intake approval reply not queued (%s)", type(exc).__name__)
        return False


def merge(conn: sqlite3.Connection, viewer: Viewer, draft_id: str, revision: int, ticket_id: str | None, rid: str | None = None, *,
          number: int | None = None, data_dir: Any | None = None) -> dict[str, Any]:
    """Attach the text to an existing request as an INTERNAL note (needs: the ticket visible and tickets.manage for its department).
    The request is named by its id or by its number - an invisible or unknown one is the same 404."""
    require_handler(conn, viewer, rid)
    r = _open_draft(conn, draft_id, revision, viewer)
    if (ticket_id is None) == (number is None):
        raise _invalid(conn, "ticket_id", "required")
    if ticket_id is None:
        found = access.visible_by_number(viewer, int(number or 0))
        if found is None:
            raise access.not_found(conn)
        ticket_id = found.row["id"]
    seen = access.require_visible(viewer, ticket_id)
    if not viewer.is_manager(seen.row):
        audit(conn, actor=viewer.principal, action="ticket.intake.merge", decision="denied", resource_type="ticket", resource_id=ticket_id,
              reason="not_manager", request_id=rid)
        raise ApiError(403, "forbidden", text(conn, "רק מנהל המחלקה מצרף פנייה ל{the_ticket}."), details={"permission": access.MANAGE})
    now = _iso(dt.datetime.now(UTC))
    store.insert_event(conn, ticket_id, "note", actor_kind="user", actor_user_id=viewer.uid, actor_name="", via="system" if r["channel"] == "sticker" else "whatsapp",
                       body=(r["text"] or "")[:model.NOTE_MAX] or None, data={"intake_draft": draft_id, "unverified": True}, at=now)
    store.update_ticket(conn, ticket_id, {"last_activity_at": now}, bump=False)
    if r["channel"] == "sticker":
        _stickers().carry(conn, viewer, r, ticket_id, now, data_dir)
        _stickers().decided(conn, draft_id)
    conn.execute("UPDATE ticket_intake_drafts SET state = 'merged', decided_by = ?, decided_at = ?, ticket_id = ?, revision = revision + 1 WHERE id = ?",
                 (viewer.uid, now, ticket_id, draft_id))
    audit(conn, actor=viewer.principal, action="ticket.intake.merge", decision="allowed", resource_type="ticket_intake_draft", resource_id=draft_id,
          request_id=rid, details={"ticket_id": ticket_id})
    _resolve_notification(conn, draft_id)
    return {"ticket_id": ticket_id}


def reject(conn: sqlite3.Connection, viewer: Viewer, draft_id: str, revision: int, reason: str, block: bool = False, rid: str | None = None) -> dict[str, Any]:
    require_handler(conn, viewer, rid)
    if reason not in REJECT_REASONS:
        raise _invalid(conn, "reason", "choice")
    r = _open_draft(conn, draft_id, revision, viewer)
    now_dt = dt.datetime.now(UTC)
    now = _iso(now_dt)
    conn.execute("UPDATE ticket_intake_drafts SET state = 'rejected', reject_reason = ?, decided_by = ?, decided_at = ?, revision = revision + 1 WHERE id = ?",
                 (reason, viewer.uid, now, draft_id))
    blocked = False
    if r["channel"] == "sticker":  # never a block: a number typed at a wall may belong to somebody else
        _stickers().decided(conn, draft_id)
    elif block and r["sender_key"]:
        until = _iso(now_dt + dt.timedelta(days=cfg(conn)["block_days"]))
        conn.execute("INSERT INTO ticket_intake_blocks(sender_key, until, by_user, at) VALUES (?,?,?,?) "
                     "ON CONFLICT(sender_key) DO UPDATE SET until = excluded.until, by_user = excluded.by_user, at = excluded.at",
                     (r["sender_key"], until, viewer.uid, now))
        blocked = True
    audit(conn, actor=viewer.principal, action="ticket.intake.reject", decision="allowed", resource_type="ticket_intake_draft", resource_id=draft_id,
          request_id=rid, details={"reason": reason, "blocked": blocked})
    _resolve_notification(conn, draft_id)
    return {"ok": True, "blocked": blocked}


def _resolve_notification(conn: sqlite3.Connection, draft_id: str) -> None:
    from . import intake_managers

    _signal(conn, NOTIFY_NEW, None, f"ticket-intake:{draft_id}", "", "", resolve=True)
    _signal(conn, intake_managers.SOURCE, None, intake_managers.dedupe(draft_id), "", "", resolve=True, kind=intake_managers.SUBJECT)
    _signal(conn, NOTIFY_NEW, None, f"ticket-intake-danger:{draft_id}", "", "", resolve=True)


def counts(conn: sqlite3.Connection, viewer: Viewer) -> dict[str, Any]:
    """The chip on the list: how many drafts wait (0 for someone who may not handle them - the same answer, no leak)."""
    if not may_handle(viewer) or not access.module_on(conn):
        return {"open": 0, "can": False, "enabled": False}
    where, params = _scope_sql(conn, viewer)
    n = int(conn.execute(f"SELECT COUNT(*) FROM ticket_intake_drafts WHERE state = 'open'{where}", params).fetchone()[0])
    return {"open": n, "can": True, "enabled": is_on(conn), "list": may_manage_list(viewer)}


# ---------------------------------------------------------------- the configurer's lexicon rows

URGENT_TYPES_PERMISSION = "system.configure"  # DANGER-SETTINGS-2820: the switches hold for the whole installation


def _configure_used(conn: sqlite3.Connection, viewer: Viewer, permission: str = access.CONFIGURE) -> None:
    """MFA-STEPUP-GATES-2490: the intake lexicon is a module setting granted by tickets.configure without require()."""
    from .. import step_up

    step_up.on_grant(conn, viewer.principal, permission)


def urgent_types(conn: sqlite3.Connection, viewer: Viewer) -> dict[str, Any]:
    """DANGER-SETTINGS-2820: the kinds of danger with their switches, in the order of the page. `life`: turning it off asks for a confirmation."""
    if not viewer.holds_installation(URGENT_TYPES_PERMISSION):
        raise audited_refusal(conn, viewer.principal, ApiError(403, "forbidden", text(conn, "אין הרשאה להגדרת מילון הפניות."),
                                                              details={"permission": URGENT_TYPES_PERMISSION}), action=URGENT_TYPES_PERMISSION)
    off = danger_off(conn)
    return {"types": [{"id": k, "on": k not in off, "life": k in rules.LIFE_TYPES} for k in rules.URGENT_TYPES]}


def set_urgent_types(conn: sqlite3.Connection, viewer: Viewer, changes: Mapping[str, bool], was: Mapping[str, bool], confirmed: bool,
                     rid: str | None = None) -> dict[str, Any]:
    now = {t["id"]: t["on"] for t in urgent_types(conn, viewer)["types"]}
    new = shared_edit.merge(now, was, changes)
    life = [k for k in rules.LIFE_TYPES if now[k] and new.get(k) is False]
    if life and not confirmed:
        raise ApiError(409, "confirm_life_types", text(conn, "כיבוי של סוג שמסכן חיים דורש אישור."), details={"types": life})
    _configure_used(conn, viewer, URGENT_TYPES_PERMISSION)
    changed = {k: v for k, v in new.items() if v != now[k]}
    if changed:
        settings_doc.apply_patch(conn, {"intake": {"danger_off": [k for k, on in {**now, **changed}.items() if not on]}}, own_form=True)
        audit(conn, actor=viewer.principal, action="ticket.intake.urgent_types", decision="allowed", resource_type="installation", resource_id="tickets",
              request_id=rid, details={"turned_on": [k for k, on in changed.items() if on], "turned_off": [k for k, on in changed.items() if not on]})
    return urgent_types(conn, viewer)


def lexicon_overview(conn: sqlite3.Connection, viewer: Viewer) -> dict[str, Any]:
    if not viewer.holds_installation(access.CONFIGURE):
        raise ApiError(403, "forbidden", text(conn, "אין הרשאה להגדרת מילון הפניות."), details={"permission": access.CONFIGURE})
    rows = [{"id": r["id"], "kind": r["kind"], "target_id": r["target_id"], "phrase": r["phrase"]}
            for r in conn.execute("SELECT * FROM ticket_intake_lexicon ORDER BY kind, phrase LIMIT 500")]
    return {"rows": rows, "domains": rules.seed_domains(), "kinds": list(LEXICON_KINDS)}


def lexicon_add(conn: sqlite3.Connection, viewer: Viewer, body: Mapping[str, Any], rid: str | None = None) -> dict[str, Any]:
    if not viewer.holds_installation(access.CONFIGURE):
        raise ApiError(403, "forbidden", text(conn, "אין הרשאה להגדרת מילון הפניות."), details={"permission": access.CONFIGURE})
    _configure_used(conn, viewer)
    kind = body.get("kind")
    if kind not in LEXICON_KINDS:
        raise _invalid(conn, "kind", "choice")
    try:
        phrase = model.text_field(body.get("phrase"), "phrase", required=True, max_len=60)
    except model.Invalid as exc:
        raise _invalid(conn, "phrase", exc.problems[0].code) from None
    target = str(body.get("target_id") or "")
    if kind == "category" and not conn.execute("SELECT 1 FROM ticket_categories WHERE id = ?", (target,)).fetchone():
        raise _invalid(conn, "target_id", "unknown")
    if kind == "place" and not conn.execute("SELECT 1 FROM ticket_org_locations WHERE id = ?", (target,)).fetchone():
        raise _invalid(conn, "target_id", "unknown")
    if kind == "urgency" and target not in ("urgent", "high", "low"):
        raise _invalid(conn, "target_id", "choice")
    if kind == "domain_map":
        if phrase not in rules.seed_domains():
            raise _invalid(conn, "phrase", "unknown")
        if not conn.execute("SELECT 1 FROM ticket_categories WHERE id = ?", (target,)).fetchone():
            raise _invalid(conn, "target_id", "unknown")
        norm = phrase
    else:
        if kind == "stop":
            target = ""
        norm = " ".join(rules.phrase_tokens(phrase))
        if not norm:
            raise _invalid(conn, "phrase", "required")
    lid = new_id()
    try:
        conn.execute("INSERT INTO ticket_intake_lexicon(id, kind, target_id, phrase, norm, created_by, created_at) VALUES (?,?,?,?,?,?,?)",
                     (lid, kind, target, phrase, norm, viewer.uid, _iso(dt.datetime.now(UTC))))
    except sqlite3.IntegrityError:
        raise ApiError(409, "already_listed", text(conn, "הערך כבר קיים.")) from None
    audit(conn, actor=viewer.principal, action="ticket.intake.lexicon.add", decision="allowed", resource_type="ticket_intake_lexicon", resource_id=lid,
          request_id=rid, details={"kind": kind})
    return {"id": lid}


def lexicon_remove(conn: sqlite3.Connection, viewer: Viewer, lexicon_id: str, rid: str | None = None) -> dict[str, Any]:
    if not viewer.holds_installation(access.CONFIGURE):
        raise ApiError(403, "forbidden", text(conn, "אין הרשאה להגדרת מילון הפניות."), details={"permission": access.CONFIGURE})
    _configure_used(conn, viewer)
    cur = conn.execute("DELETE FROM ticket_intake_lexicon WHERE id = ?", (lexicon_id,))
    if cur.rowcount == 0:
        raise ApiError(404, "lexicon_not_found", text(conn, "הערך לא נמצא."))
    audit(conn, actor=viewer.principal, action="ticket.intake.lexicon.remove", decision="allowed", resource_type="ticket_intake_lexicon",
          resource_id=lexicon_id, request_id=rid)
    return {"ok": True}


# ---------------------------------------------------------------- janitor (hourly, from messaging.janitor)

def janitor(conn: sqlite3.Connection, now: dt.datetime) -> int:
    """Expire undecided drafts, drop the text of decided ones, delete old rows, and send the daily summary of unlisted attempts."""
    c = cfg(conn)
    n = 0
    stamp = _iso(now)
    cur = conn.execute("UPDATE ticket_intake_drafts SET state = 'expired', decided_at = ?, revision = revision + 1 "
                       "WHERE state = 'open' AND received_at < ?", (stamp, _iso(now - dt.timedelta(days=c["draft_ttl_days"]))))
    n += cur.rowcount
    keep = _iso(now - dt.timedelta(days=c["rejected_keep_days"]))
    n += conn.execute("UPDATE ticket_intake_drafts SET text = NULL, suggestion_json = '{}', edited_json = '{}' "
                      "WHERE state IN ('rejected','expired') AND text IS NOT NULL AND decided_at < ?", (keep,)).rowcount
    n += conn.execute("UPDATE ticket_intake_drafts SET text = NULL, suggestion_json = '{}', edited_json = '{}' "
                      "WHERE state IN ('approved','merged') AND text IS NOT NULL AND decided_at < ?", (_iso(now - dt.timedelta(days=30)),)).rowcount
    old = _iso(now - dt.timedelta(days=90))
    n += conn.execute("DELETE FROM ticket_intake_drafts WHERE state <> 'open' AND decided_at < ?", (old,)).rowcount
    n += conn.execute("DELETE FROM ticket_intake_feedback WHERE at < ?", (_iso(now - dt.timedelta(days=365)),)).rowcount
    n += conn.execute("DELETE FROM ticket_intake_blocks WHERE until < ?", (stamp,)).rowcount
    n += conn.execute("DELETE FROM ticket_intake_unlisted WHERE day < ?", ((now - dt.timedelta(days=14)).date().isoformat(),)).rowcount
    n += daily_summary(conn, now)
    for r in conn.execute("SELECT dedupe_key FROM notifications WHERE dedupe_key LIKE 'ticket-intake-beyond:%' AND state != 'resolved' AND last_at < ?",
                          (_iso(now - dt.timedelta(days=1)),)).fetchall():  # INTAKE-CAP-URGENT-2812: a day later it is no news
        _signal(conn, NOTIFY_NEW, None, r["dedupe_key"], "", "", resolve=True, resolution="superseded")  # nobody is told that it ended
    return n


def daily_summary(conn: sqlite3.Connection, now: dt.datetime) -> int:
    """Owner 267: ONE notification a day with the COUNT of attempts from unlisted numbers (yesterday); no number, no text."""
    from ...db import get_setting, set_setting

    if not (access.module_on(conn) and cfg(conn)["enabled"]):
        return 0
    day = (now - dt.timedelta(days=1)).date().isoformat()
    if get_setting(conn, "tickets.intake.summary_day") == day:
        return 0
    row = conn.execute("SELECT COUNT(*) AS senders, COALESCE(SUM(attempts), 0) AS attempts FROM ticket_intake_unlisted WHERE day = ?", (day,)).fetchone()
    set_setting(conn, "tickets.intake.summary_day", day)
    if not row["senders"]:
        return 0
    _signal(conn, NOTIFY_UNLISTED, f"intake-unlisted:{day}", f"ticket-intake-unlisted:{day}",
            "ניסיונות פנייה ממספרים שאינם ברשימה", f"{counted(row['senders'], 'מספרים')}, {counted(row['attempts'], 'הודעות')} - לניהול הרשימה בתור הפניות")
    return 1
