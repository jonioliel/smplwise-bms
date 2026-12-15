"""TENANTS-MSG-2690: messages to residents - the store, the send, the withdrawal, the reminder and the resident's feed
(CR-TENANTS-2690 sections 5.3, 8.1, 8.2, 13 "Messages"; migration 0252).

* The send writes the message and ONE recipient row per card of the audience at that moment (recipients are fixed: a card added,
  moved or removed later changes nothing about a sent message), puts the board item on the building's boards (services/notices,
  through its own store interface: a draft notice for the boards only, published at once) and only AFTER the write transaction has
  committed hands the WhatsApp messages to services/tenants/wa.py `send_message` (ref = the recipient row id). The outcome callback
  writes the row's `wa_state` in its own short transaction and a content-free activity row.
* A request still queued in this process is held in `_PENDING`, so a withdrawal can cancel it; a row still `queued` whose request is
  not held here any more (a restart) reads as `interrupted` - computed when read, never rewritten by a janitor.
* The withdrawal takes the message out of the residents' app at once (the feed shows only `sent` messages), archives its board item
  and cancels its WhatsApp messages that have not left.
* The reminder goes to the recipients who did not press "read": in the app (the item comes back to the top as reminded) and by
  WhatsApp under the same channel rules as the message; at most `REMIND_MAX` reminders per message.
* The resident's side (services/tenants/gate_messages.py): only rows of the resident's own live cards, only `sent` messages; the first
  fetch marks the row delivered (`message.delivered`), "read" marks it read (`message.read`). Activity rows carry ids and closed words,
  never the text (security document T18).
Nothing here reads, stores or returns a phone number."""
from __future__ import annotations

import datetime as dt
import json
import sqlite3
import threading
import unicodedata
from typing import Any, Callable

from ...db import new_id, now_iso
from ...test_reset import register_reset
from . import activity, registry, wa
from .delivery import Plan
from .model import VIEW

TITLE_MAX = 120
BODY_MAX = 850  # the WhatsApp text (title, body, a reminder prefix) stays inside wa.TEXT_MAX
TEMPLATE_LABEL_MAX = 40
TEMPLATES_MAX = 200
REMIND_MAX = 3
BOARD_DAYS = (1, 30, 7)  # min, max, default lifetime of the board item
FEED_PAGE = 50
WA_STATES: tuple[str, ...] = ("queued", "sent", "refused", "not_sent", "unknown", "undelivered", "cancelled")
PREFIX = {"reminder": {"he": "תזכורת: ", "en": "Reminder: "}, "urgent": {"he": "דחוף: ", "en": "Urgent: "}}

_LOCK = threading.Lock()
_PENDING: dict[str, dict[str, wa.Handle]] = {}  # message id -> {recipient row id: handle} while queued in THIS process


class Refused(Exception):
    """A refused message action: `code` (the API code, `tenants_<word>`), `status` and optional details."""

    def __init__(self, code: str, status: int = 409, **details: Any) -> None:
        super().__init__(code)
        self.code, self.status, self.details = code, status, details


# ---------------------------------------------------------------- text

def clean_line(value: Any, field: str, limit: int, *, required: bool = False, multiline: bool = False) -> str:
    from .model import FieldInvalid

    if value is None:
        value = ""
    if not isinstance(value, str):
        raise FieldInvalid(field, "invalid")
    value = value.replace("\r\n", "\n").replace("\r", "\n").replace("\t", " ")
    if not multiline:
        value = value.replace("\n", " ")
    out = "".join(ch for ch in unicodedata.normalize("NFC", value)
                  if (multiline and ch == "\n") or unicodedata.category(ch) not in ("Cc", "Cf") or ch in ("‎", "‏"))
    lines = [" ".join(line.split()) for line in out.split("\n")] if multiline else [" ".join(out.split())]
    out = "\n".join(lines).strip()
    while "\n\n\n" in out:
        out = out.replace("\n\n\n", "\n\n")
    if required and not out:
        raise FieldInvalid(field, "required")
    if len(out) > limit:
        raise FieldInvalid(field, "too_long")
    return out


def whatsapp_text(title: str, body: str, *, lang: str = "he", reminder: bool = False, urgent: bool = False) -> str:
    """The WhatsApp text of a message: the title in bold, the body under it; a reminder or an urgent message gets a short prefix in
    the card's language. No link, no name of the sender."""
    lang = lang if lang in ("he", "en") else "he"
    prefix = PREFIX["reminder"][lang] if reminder else (PREFIX["urgent"][lang] if urgent else "")
    head = f"{prefix}*{title}*"
    return f"{head}\n{body}" if body else head


# ---------------------------------------------------------------- the store

def get(conn: sqlite3.Connection, message_id: str) -> dict[str, Any] | None:
    row = conn.execute("SELECT m.*, m.rowid AS seq FROM tenant_messages m WHERE m.id = ?", (message_id,)).fetchone()
    return dict(row) if row else None


def recipients(conn: sqlite3.Connection, message_id: str) -> list[dict[str, Any]]:
    rows = conn.execute(
        "SELECT r.*, COALESCE(c.name, '') AS name, COALESCE(u.label, '') AS unit_label FROM tenant_message_recipients r "
        "LEFT JOIN tenant_cards c ON c.id = r.card_id LEFT JOIN tenant_units u ON u.id = r.unit_id WHERE r.message_id = ? "
        "ORDER BY u.label, c.name, r.id", (message_id,)).fetchall()
    return [dict(r) for r in rows]


def _held(recipient_id: str) -> bool:
    with _LOCK:
        return any(recipient_id in held for held in _PENDING.values())


def counts(conn: sqlite3.Connection, message_id: str) -> dict[str, Any]:
    """Delivered (fetched by the app), read, and the WhatsApp outcomes of a message: {"delivered", "read", "whatsapp": {state: n,
    "interrupted": n}, "refused_why": {reason: n}}."""
    row = conn.execute("SELECT COUNT(app_seen_at), COUNT(read_at) FROM tenant_message_recipients WHERE message_id = ?", (message_id,)).fetchone()
    wa_counts = {s: 0 for s in WA_STATES}
    wa_counts["interrupted"] = 0
    why: dict[str, int] = {}
    for r in conn.execute("SELECT id, wa_state, wa_reason FROM tenant_message_recipients WHERE message_id = ? AND wa_state != 'none'",
                          (message_id,)).fetchall():
        state = r["wa_state"]
        if state == "queued" and not _held(r["id"]):
            state = "interrupted"
        wa_counts[state] = wa_counts.get(state, 0) + 1
        if state in ("refused", "not_sent", "undelivered") and r["wa_reason"]:
            why[r["wa_reason"]] = why.get(r["wa_reason"], 0) + 1
    return {"delivered": int(row[0]), "read": int(row[1]), "whatsapp": wa_counts, "refused_why": why}


def list_for(conn: sqlite3.Connection, building_ids: list[str], *, limit: int, offset: int) -> tuple[list[dict[str, Any]], int]:
    if not building_ids:
        return [], 0
    marks = ",".join("?" * len(building_ids))
    total = int(conn.execute(f"SELECT COUNT(*) FROM tenant_messages WHERE building_id IN ({marks}) AND state != 'draft'", building_ids).fetchone()[0])
    rows = conn.execute(f"SELECT m.*, m.rowid AS seq FROM tenant_messages m WHERE m.building_id IN ({marks}) AND m.state != 'draft' "
                        "ORDER BY m.rowid DESC LIMIT ? OFFSET ?", (*building_ids, limit, offset)).fetchall()
    return [dict(r) for r in rows], total


def create(conn: sqlite3.Connection, *, building_id: str, rule: dict[str, Any], content: dict[str, Any], plan: Plan, token: str,
           author_id: str, author_kind: str, notice_id: str | None) -> tuple[dict[str, Any], list[tuple[str, str, str]]]:
    """Insert the message and its recipient rows (inside the caller's write transaction). Returns the message and the WhatsApp jobs
    to hand over AFTER the commit: [(recipient row id, card id, text)]."""
    mid, now = new_id(), now_iso()
    channels = {"app": True, "board": bool(content["board"]), "whatsapp": bool(content["whatsapp"])}
    conn.execute(
        "INSERT INTO tenant_messages(id, building_id, title, body, urgency, publishing, audience_json, channels_json, author_id, author_kind, "
        "notice_id, state, plan_hash, people, in_app, by_whatsapp, on_board, not_reached_json, whatsapp_minutes, created_at, sent_at, updated_at) "
        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'sent', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        (mid, building_id, content["title"], content["body"], "urgent" if content["urgent"] else "normal", 1 if content["publishing"] else 0,
         json.dumps(rule, ensure_ascii=False, sort_keys=True), json.dumps(channels, sort_keys=True), author_id, author_kind, notice_id, token,
         plan.people, plan.in_app, plan.by_whatsapp, len(plan.boards), json.dumps(plan.not_reached_counts()), plan.estimate.get("minutes"),
         now, now, now))
    jobs: list[tuple[str, str, str]] = []
    for e in plan.entries:
        rid = new_id()
        conn.execute("INSERT INTO tenant_message_recipients(id, message_id, card_id, unit_id, building_id, reach, reason, wa_state, wa_at) "
                     "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                     (rid, mid, e.card_id, e.unit_id, building_id, e.reach, e.reason, "queued" if e.whatsapp else "none", now if e.whatsapp else None))
        if e.whatsapp:
            jobs.append((rid, e.card_id, whatsapp_text(content["title"], content["body"], lang=e.lang, urgent=bool(content["urgent"]))))
    return get(conn, mid), jobs  # type: ignore[return-value]


def withdraw(conn: sqlite3.Connection, message_id: str, revision: int, *, actor_id: str) -> dict[str, Any]:
    m = get(conn, message_id)
    if m is None:
        raise Refused("not_found", 404)
    if m["state"] != "sent" or int(m["revision"]) != int(revision):
        raise Refused("tenants_message_moved", 409, revision=int(m["revision"]), state=m["state"])
    now = now_iso()
    conn.execute("UPDATE tenant_messages SET state = 'withdrawn', withdrawn_at = ?, withdrawn_by = ?, updated_at = ?, revision = revision + 1 "
                 "WHERE id = ?", (now, actor_id, now, message_id))
    conn.execute("UPDATE tenant_message_recipients SET wa_state = 'cancelled', wa_at = ? WHERE message_id = ? AND wa_state = 'queued'",
                 (now, message_id))
    if m["notice_id"]:
        from ..notices import store as nstore

        n = nstore.get_notice(conn, m["notice_id"])
        if n is not None and n["status"] != "archived":
            nstore.archive(conn, m["notice_id"], actor_id)
    return get(conn, message_id)  # type: ignore[return-value]


def cancel_pending(message_id: str) -> int:
    """After a withdrawal has committed: withdraw the message's WhatsApp requests that have not left (True from Handle.cancel)."""
    with _LOCK:
        held = list((_PENDING.get(message_id) or {}).values())
    return sum(1 for h in held if h.cancel())


def unread(conn: sqlite3.Connection, message_id: str) -> list[dict[str, Any]]:
    return [dict(r) for r in conn.execute("SELECT * FROM tenant_message_recipients WHERE message_id = ? AND read_at IS NULL ORDER BY id",
                                          (message_id,)).fetchall()]


def remind(conn: sqlite3.Connection, m: dict[str, Any], plan: Plan, rows: dict[str, dict[str, Any]]) -> tuple[dict[str, Any], list[tuple[str, str, str]]]:
    """Mark the reminder on the message and on the unread rows the plan reaches; returns the message and the WhatsApp jobs."""
    now = now_iso()
    jobs: list[tuple[str, str, str]] = []
    for e in plan.entries:
        row = rows.get(e.card_id)
        if row is None or e.reach == "none":
            continue
        conn.execute("UPDATE tenant_message_recipients SET reminders = reminders + 1, reminded_at = ? WHERE id = ?", (now, row["id"]))
        if e.whatsapp:
            conn.execute("UPDATE tenant_message_recipients SET wa_state = 'queued', wa_reason = NULL, wa_at = ? WHERE id = ?", (now, row["id"]))
            jobs.append((row["id"], e.card_id, whatsapp_text(m["title"], m["body"], lang=e.lang, reminder=True)))
    conn.execute("UPDATE tenant_messages SET reminders = reminders + 1, reminded_at = ?, updated_at = ?, revision = revision + 1 WHERE id = ?",
                 (now, now, m["id"]))
    return get(conn, m["id"]), jobs  # type: ignore[return-value]


# ---------------------------------------------------------------- WhatsApp hand-over (after the commit)

def _on_outcome(db: Any, message_id: str) -> Callable[[wa.Outcome], None]:
    def done(o: wa.Outcome) -> None:
        with _LOCK:
            held = _PENDING.get(message_id)
            if held is not None:
                held.pop(o.ref, None)
                if not held:
                    _PENDING.pop(message_id, None)
        state = o.state if o.state in WA_STATES else "unknown"
        with db.connection(label="tenants.messages.whatsapp") as conn:
            row = conn.execute("SELECT card_id, unit_id, building_id FROM tenant_message_recipients WHERE id = ? AND message_id = ?",
                               (o.ref, message_id)).fetchone()
            if row is None:
                return
            conn.execute("UPDATE tenant_message_recipients SET wa_state = ?, wa_reason = ?, wa_at = ? WHERE id = ?",
                         (state, o.reason, o.at or now_iso(), o.ref))
            detail: dict[str, Any] = {"msg": message_id, "state": state}
            if o.reason:
                detail["why"] = o.reason
            activity.record(conn, action="message.whatsapp", actor=activity.SYSTEM, card_id=row["card_id"], unit_id=row["unit_id"],
                            building_id=row["building_id"], detail=detail)
    return done


def dispatch(db: Any, message_id: str, jobs: list[tuple[str, str, str]], *, urgent: bool, publishing: bool) -> None:
    """Hand the WhatsApp messages to the interface - call only after the write transaction that wrote their rows has committed (the
    outcome callback writes in its own transaction, and a test fake calls it at once)."""
    callback = _on_outcome(db, message_id)
    for rid, card_id, text in jobs:
        with _LOCK:
            _PENDING.setdefault(message_id, {})
        h = wa.send_message(db, card_id=card_id, text=text, ref=rid, urgent=urgent, publishing=publishing, on_outcome=callback)
        with _LOCK:
            if not h.done():
                _PENDING.setdefault(message_id, {})[rid] = h
            elif not _PENDING.get(message_id):
                _PENDING.pop(message_id, None)


def _reset() -> None:
    with _LOCK:
        _PENDING.clear()


register_reset(__name__, ("_PENDING",), _reset)


# ---------------------------------------------------------------- the resident's side

def feed(conn: sqlite3.Connection, card_ids: list[str], *, before_seq: int | None = None, limit: int = FEED_PAGE) -> list[dict[str, Any]]:
    """The resident's messages, newest first: one item per message (a number with two cards in the audience sees it once)."""
    if not card_ids:
        return []
    marks = ",".join("?" * len(card_ids))
    args: list[Any] = list(card_ids)
    where = ""
    if before_seq is not None:
        where = " AND m.rowid < ?"
        args.append(before_seq)
    args.append(limit)
    rows = conn.execute(
        "SELECT m.id, m.rowid AS seq, m.title, m.body, m.urgency, m.author_kind, m.sent_at, m.building_id, COALESCE(b.name, '') AS building_name, "
        "MAX(r.read_at) AS read_at, MIN(r.app_seen_at) AS seen_at, MAX(r.reminded_at) AS reminded_at "
        f"FROM tenant_message_recipients r JOIN tenant_messages m ON m.id = r.message_id LEFT JOIN buildings b ON b.id = m.building_id "
        f"WHERE r.card_id IN ({marks}) AND m.state = 'sent'{where} GROUP BY m.id ORDER BY m.rowid DESC LIMIT ?", args).fetchall()
    return [dict(r) for r in rows]


def feed_item(r: dict[str, Any]) -> dict[str, Any]:
    read = r["read_at"] is not None
    return {"id": r["id"], "title": r["title"], "body": r["body"], "urgent": r["urgency"] == "urgent", "author": r["author_kind"],
            "building": r["building_name"], "sent_at": r["sent_at"], "read": read, "read_at": r["read_at"],
            "reminded_at": None if read else r["reminded_at"]}


def seq_of(conn: sqlite3.Connection, message_id: str, card_ids: list[str]) -> int | None:
    """The paging position of a message the resident received (None for any other id: the cursor is judged like any id - T10)."""
    if not card_ids:
        return None
    marks = ",".join("?" * len(card_ids))
    row = conn.execute(f"SELECT m.rowid FROM tenant_messages m JOIN tenant_message_recipients r ON r.message_id = m.id WHERE m.id = ? "
                       f"AND r.card_id IN ({marks}) LIMIT 1", (message_id, *card_ids)).fetchone()
    return int(row[0]) if row else None


def mark_seen(conn: sqlite3.Connection, message_ids: list[str], card_ids: list[str], actor: activity.Actor) -> int:
    """First fetch: the rows of these messages and cards become delivered (one `message.delivered` activity row per row)."""
    if not message_ids or not card_ids:
        return 0
    now = now_iso()
    mm, cm = ",".join("?" * len(message_ids)), ",".join("?" * len(card_ids))
    rows = conn.execute(f"SELECT id, message_id, card_id, unit_id, building_id FROM tenant_message_recipients WHERE message_id IN ({mm}) "
                        f"AND card_id IN ({cm}) AND app_seen_at IS NULL", (*message_ids, *card_ids)).fetchall()
    for r in rows:
        conn.execute("UPDATE tenant_message_recipients SET app_seen_at = ? WHERE id = ? AND app_seen_at IS NULL", (now, r["id"]))
        activity.record(conn, action="message.delivered", actor=actor, card_id=r["card_id"], unit_id=r["unit_id"], building_id=r["building_id"],
                        detail={"msg": r["message_id"]})
    return len(rows)


def mark_read(conn: sqlite3.Connection, message_id: str, card_ids: list[str], actor: activity.Actor) -> str | None:
    """"Read": every row of the resident's cards for this (sent) message. None when there is none (the route's uniform 404)."""
    if not card_ids:
        return None
    marks = ",".join("?" * len(card_ids))
    rows = conn.execute(f"SELECT r.id, r.card_id, r.unit_id, r.building_id, r.read_at, r.app_seen_at FROM tenant_message_recipients r "
                        f"JOIN tenant_messages m ON m.id = r.message_id WHERE r.message_id = ? AND m.state = 'sent' AND r.card_id IN ({marks})",
                        (message_id, *card_ids)).fetchall()
    if not rows:
        return None
    now = now_iso()
    for r in rows:
        if r["read_at"] is not None:
            continue
        conn.execute("UPDATE tenant_message_recipients SET read_at = ?, app_seen_at = COALESCE(app_seen_at, ?) WHERE id = ?", (now, now, r["id"]))
        if r["app_seen_at"] is None:  # read before any fetch marked it: it was delivered too
            activity.record(conn, action="message.delivered", actor=actor, card_id=r["card_id"], unit_id=r["unit_id"], building_id=r["building_id"],
                            detail={"msg": message_id})
        activity.record(conn, action="message.read", actor=actor, card_id=r["card_id"], unit_id=r["unit_id"], building_id=r["building_id"],
                        detail={"msg": message_id})
    return min((r["read_at"] for r in rows if r["read_at"]), default=now)


# ---------------------------------------------------------------- templates

def templates(conn: sqlite3.Connection) -> list[dict[str, Any]]:
    return [dict(r) for r in conn.execute("SELECT id, label, title, body, urgency, created_at, updated_at FROM tenant_message_templates "
                                          "WHERE deleted_at IS NULL ORDER BY label, id").fetchall()]


def create_template(conn: sqlite3.Connection, *, label: str, title: str, body: str, urgent: bool, actor_id: str) -> dict[str, Any]:
    n = int(conn.execute("SELECT COUNT(*) FROM tenant_message_templates WHERE deleted_at IS NULL").fetchone()[0])
    if n >= TEMPLATES_MAX:
        raise Refused("tenants_templates_full", 409, limit=TEMPLATES_MAX)
    tid, now = new_id(), now_iso()
    conn.execute("INSERT INTO tenant_message_templates(id, label, title, body, urgency, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                 (tid, label, title, body, "urgent" if urgent else "normal", actor_id, now, now))
    return next(t for t in templates(conn) if t["id"] == tid)


def delete_template(conn: sqlite3.Connection, template_id: str) -> bool:
    now = now_iso()
    return conn.execute("UPDATE tenant_message_templates SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL",
                        (now, now, template_id)).rowcount > 0


def template_view(t: dict[str, Any]) -> dict[str, Any]:
    return {"id": t["id"], "label": t["label"], "title": t["title"], "body": t["body"], "urgent": t["urgency"] == "urgent"}


# ---------------------------------------------------------------- the resident-file part (row FILE reads it)

def _file_rows(conn: sqlite3.Connection, viewer: Any, card_id: str) -> list[dict[str, Any]]:
    rows = conn.execute("SELECT m.id, m.rowid AS seq, m.building_id, m.title, m.urgency, m.state, m.sent_at, r.reach, r.app_seen_at, r.read_at, r.wa_state "
                        "FROM tenant_message_recipients r JOIN tenant_messages m ON m.id = r.message_id WHERE r.card_id = ? AND m.state != 'draft' "
                        "ORDER BY m.rowid DESC", (card_id,)).fetchall()
    seen: dict[str, bool] = {}
    out = []
    for r in rows:
        b = r["building_id"]
        if b not in seen:
            seen[b] = bool(viewer.holds(VIEW, b))
        if seen[b]:
            out.append(dict(r))
    return out


def _file_count(conn: sqlite3.Connection, viewer: Any, card_id: str) -> int:
    return len(_file_rows(conn, viewer, card_id))


def _file_page(conn: sqlite3.Connection, viewer: Any, card_id: str, cursor: str | None, size: int) -> tuple[list[dict[str, Any]], str | None]:
    rows = _file_rows(conn, viewer, card_id)
    if cursor:
        try:
            at = int(cursor)
        except ValueError:
            at = 0
        rows = [r for r in rows if r["seq"] < at]
    page = rows[:max(1, int(size))]
    nxt = str(page[-1]["seq"]) if len(rows) > len(page) else None
    return [{"id": r["id"], "title": r["title"], "urgent": r["urgency"] == "urgent", "state": r["state"], "sent_at": r["sent_at"], "reach": r["reach"],
             "delivered_at": r["app_seen_at"], "read_at": r["read_at"], "whatsapp": r["wa_state"]} for r in page], nxt


FILE_PART = registry.FilePart("messages", _file_count, _file_page)
registry.register_file_part(FILE_PART)


def board_window(days: int) -> tuple[str, str]:
    """The board item's start (now) and end (`days` later), in the notices module's own instant format."""
    from ..notices import model as nmodel

    start = dt.datetime.now(dt.timezone.utc).replace(microsecond=0)
    return nmodel.iso(start), nmodel.iso(start + dt.timedelta(days=days))
