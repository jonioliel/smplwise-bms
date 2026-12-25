"""TENANTS-CORE-2690: the single writer of the resident activity log `tenant_activity` (CR-TENANTS-2690 section 5.1; security document
section 10). Every row of every later row of the module goes through `record()`.

Rules held here, not by each caller:
* the action is a word of the closed vocabulary `ACTIONS` (a later row that needs a new word adds one line here);
* the detail is content-free: ids, closed words, counts, field names with "from -> to" - never a code, a token, a link, a credential, a
  session, a message text or a full phone number (a changed number is written as its last two digits, `model.tail2`). `content_free`
  refuses a forbidden key and any value that carries a run of seven or more digits;
* the class follows the action (`SENSITIVE_ACTIONS`: reveals and exports keep the longer retention);
* the rows of `AUDITED_ACTIONS` (reveals, exports, device ends, pairing, link replacement, privacy requests) are written ALSO to the
  installation's audit log with the same content-free details, in the same transaction.
The table is append-only at the database level (migration 0243): a trigger refuses UPDATE, another refuses DELETE outside the retention
pass's window (`retention_pass`, the one way row PRIVACY's services/tenants/retention.py deletes), and an INSERT OR REPLACE of an existing
row id is ignored (a merge restore adds rows, never replaces one; a replace restore merges this table too - services/backup.py)."""
from __future__ import annotations

import json
import re
import sqlite3
from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import dataclass
from typing import Any

from ...db import now_iso

ACTIONS: frozenset[str] = frozenset({
    # cards (CORE)
    "card.created", "card.updated", "card.moved", "card.removed", "card.purged",
    "card.unit_added", "card.unit_removed",  # TENANTS-MULTI-UNIT: an extra unit of the card added / removed (the unit id and how)
    # units (STRUCT uses them through store.py)
    "unit.created", "unit.updated", "unit.removed", "unit.merged",
    "card.merged",  # TENANTS-ANSWERS-B-2690 Q25: a merge folded a duplicate card (same number) into the target unit's card
    # pairing and devices (GATE)
    "pair.started", "pair.completed", "pair.failed", "device.revoked", "device.signed_out", "device.approved",
    "pair.resumed",  # GATE: the management lifted the pause and the caps of a number
    "pair.held",  # TENANTS-GATE-PAIR-HOLD-ALERT-2750: the number's new pairings entered the hold (the pause or a cap that lasts)
    "pair.join_code",  # TENANTS-ANSWERS-A-2690 Q58: the system administrator produced a one-time join code (audited by the `pair.` prefix)
    # consent (CORE when the management records it; PAGE / PRIVACY from the app or an inbound opt-out)
    "consent.changed",
    # messages (MSG), inquiries (INBOX), payments (PAY)
    "message.delivered", "message.read", "message.whatsapp",
    "inquiry.opened", "inquiry.replied", "inquiry.closed", "inquiry.to_ticket",
    "payment.reported", "payment.approved", "payment.exempt",
    "payment.reset", "charge.created", "charge.closed", "charge.deleted",  # TENANTS-PAY-2690: back to unpaid; a demand opened / closed / deleted
    # RESIDENT-BILLS-2790: a resident opened a bill / its file (once a day each), reported it paid; the management declined the report
    "bill.opened", "bill.file", "bill.reported", "bill.report_declined",
    "document.opened", "document.read",  # TENANT-DOCUMENTS-2820: a resident opened a version of a document / said it was read
    # the app link (LINK)
    "link.sent", "link.replaced",
    "link.poster",  # TENANTS-LOBBY-QR-2750: a lobby poster of the building was made (its poster code and pdf / print; never the link)
    "link.posters_replaced",  # TENANTS-LOBBY-POSTER-WARNING-2750: a manager marked the lobby posters replaced (the live poster code;
    # audited - it ends the warning that old posters open nothing, for every manager)
    # reveals, exports and privacy (CORE / FILE / PRIVACY)
    "reveal.phone", "reveal.code", "file.exported", "privacy.requested", "privacy.export", "privacy.erase",
    "privacy.ready", "privacy.declined",  # TENANTS-PRIVACY-2690: a copy made ready for its window; a request declined (closed reason)
    "privacy.withdrawn",  # TENANTS-PRIVACY-2690: an open request closed because the card's number changed or the card was purged
    # (TENANTS-PRIVACY-ON-BEHALF: or because the resident said they did not ask for a request recorded on their behalf)
    "privacy.notice",  # TENANTS-PRIVACY-ON-BEHALF (owner M1): how the resident was told of a request recorded on their behalf, or why not
    "privacy.erase_held",  # TENANTS-PRIVACY-ON-BEHALF (re-review L3): an attempt to carry out an erasure before its wait ended (refused)
    "privacy.refused",  # TENANTS-PRIVACY-BEHALF-HARDEN-2720 (R3 L1): a record on a resident's behalf refused by a limit, or a request
    # refused to the manager who recorded it (`why`)
    "privacy.copy_held",  # TENANTS-PRIVACY-PHONE-SWAP-2730: an attempt to make a copy ready inside the watch week of a number change
    "privacy.same_person",  # TENANTS-PRIVACY-PHONE-SWAP-2730: another manager confirmed the card's new number is the same person
    "privacy.same_person_undone",  # RESIDENT-BILLS-PHONE-OK-2800: that was taken back
    # a search of the residents' list by a whole phone number (RESIDENTS): it confirms a number, so it is logged like a reveal
    "search.phone",
    # TENANTS-COMMITTEE-SCREEN-2740 (CR-TENANTS-1B-2740 section 7): committee mode of phase 1B - every word of the three code rows is
    # listed here now, so rows MODE and SCHEDULES do not edit this file. A membership enabled / changed / ended (with the reason); a
    # phone that asked for committee mode, approved, revoked; a message to the building from the phone; an exposed schedule value, its
    # bound changed, withdrawn, broken (the schedule changed elsewhere); a change requested, applied, declined, failed, undone, expired;
    # `committee.limited`: one row per window and kind for attempts outside the bound or over a cap (like the limiter's rows)
    "committee.member_added", "committee.member_changed", "committee.member_ended",
    "committee.device_asked", "committee.device_approved", "committee.device_revoked",
    "committee.message_sent",
    "committee.item_exposed", "committee.item_changed", "committee.item_withdrawn", "committee.item_broken",
    "committee.change_requested", "committee.change_applied", "committee.change_declined", "committee.change_failed",
    "committee.change_undone", "committee.change_expired",
    "committee.limited",
})
SENSITIVE_ACTIONS: frozenset[str] = frozenset({"reveal.phone", "reveal.code", "file.exported", "privacy.export", "search.phone"})
# TENANTS-COMMITTEE-SCREEN-2740: every `committee.` word is audited too, but a change requested (the request alone changes nothing)
AUDITED_PREFIXES: tuple[str, ...] = ("reveal.", "pair.", "privacy.", "committee.", "bill.")
AUDITED_ACTIONS: frozenset[str] = frozenset({a for a in ACTIONS if a.startswith(AUDITED_PREFIXES)} | {"file.exported", "device.revoked", "device.signed_out",
                                                                                                    "link.replaced", "search.phone",
                                                                                                    "link.posters_replaced"}) - {"committee.change_requested"}
ACTOR_KINDS: tuple[str, ...] = ("resident", "user", "system")
FORBIDDEN_KEYS: frozenset[str] = frozenset({"code", "token", "credential", "session", "text", "body", "link", "secret", "password", "number",
                                            "digits", "message", "address", "ip"})
_DIGIT_RUN = re.compile(r"\d{7,}")
_ID = re.compile(r"^[0-9a-f]{16}$")  # an opaque row id (db.new_id) - longer than any phone number (8-15 digits)
_ISO = re.compile(r"^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?Z?)?$")  # a date or a UTC instant


@dataclass(frozen=True)
class Actor:
    """Who did it: a user (`ref` = the user id, `principal` for the audit row), a resident (`ref` = the device id - never a phone
    number) or the system (`ref` = a short reason such as "retention")."""
    kind: str
    ref: str = ""
    principal: Any = None
    request_id: str | None = None


SYSTEM = Actor("system", "system")


def user(principal: Any, request_id: str | None = None) -> Actor:
    return Actor("user", principal.user_id, principal, request_id)


def content_free(detail: Any, depth: int = 0) -> None:
    """Raise ValueError when `detail` carries a forbidden key or a value that looks like a number, a code or a long text."""
    if depth > 4:
        raise ValueError("detail too deep")
    if isinstance(detail, dict):
        for k, v in detail.items():
            if not isinstance(k, str) or k.lower() in FORBIDDEN_KEYS:
                raise ValueError(f"detail key not allowed: {k}")
            content_free(v, depth + 1)
    elif isinstance(detail, (list, tuple)):
        for v in detail:
            content_free(v, depth + 1)
    elif isinstance(detail, str):
        if _ID.match(detail) or _ISO.match(detail):
            return
        if _DIGIT_RUN.search(re.sub(r"[\s\-.()+]", "", detail)) or len(detail) > 120:
            raise ValueError("detail value not allowed")
    elif detail is not None and not isinstance(detail, (bool, int, float)):
        raise ValueError("detail value type not allowed")


def record(conn: sqlite3.Connection, *, action: str, actor: Actor, card_id: str | None = None, unit_id: str | None = None,
           building_id: str | None = None, detail: dict[str, Any] | None = None) -> int:
    """Append one activity row (and, for `AUDITED_ACTIONS`, the audit row) on `conn`; returns the row id."""
    if action not in ACTIONS:
        raise ValueError(f"unknown activity action: {action}")
    if actor.kind not in ACTOR_KINDS:
        raise ValueError(f"unknown actor kind: {actor.kind}")
    detail = dict(detail or {})
    content_free(detail)
    if actor.kind == "resident" and _DIGIT_RUN.search(actor.ref or ""):
        raise ValueError("a resident actor is a device id, never a number")
    klass = "sensitive" if action in SENSITIVE_ACTIONS else "normal"
    cur = conn.execute(
        "INSERT INTO tenant_activity(at, card_id, unit_id, building_id, actor_kind, actor_ref, action, detail_json, class) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        (now_iso(), card_id, unit_id, building_id, actor.kind, actor.ref or "", action, json.dumps(detail, ensure_ascii=False, separators=(",", ":")), klass))
    row_id = int(cur.lastrowid or 0)
    if action in AUDITED_ACTIONS:
        from ...audit import audit

        audit(conn, actor=actor.principal, action=f"tenants.{action}", decision="allowed", resource_type="tenant_card" if card_id else "tenant_building",
              resource_id=card_id or building_id or unit_id or "*", request_id=actor.request_id,
              details={**detail, "activity_id": row_id, **({"building": building_id} if building_id else {}), "actor_kind": actor.kind})
    return row_id


@contextmanager
def retention_pass(conn: sqlite3.Connection) -> Iterator[None]:
    """The retention pass's delete window (row PRIVACY, services/tenants/retention.py - the only caller; a repository test holds it):
    inside the block, on `conn`'s transaction, the table's delete trigger lets DELETE through; the window closes again on leaving the
    block, also on an error. Opens and closes inside one transaction, so no other connection ever sees it open."""
    conn.execute("INSERT INTO tenant_activity_retention(opened_at) VALUES (?)", (now_iso(),))
    try:
        yield
    finally:
        conn.execute("DELETE FROM tenant_activity_retention")
