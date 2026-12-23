"""TENANTS-INBOX-2690: the operator's side of residents' inquiries (design docs/changes/CR-TENANTS-2690.md sections 5.4, 7, 8.1, 13).

Who sees an inquiry: a holder of the permission of its addressee on its BUILDING - `tenants.inbox` for an inquiry to the management,
`tenants.inbox.committee` for one to the committee (CR 7.1; the built-in management role holds both, the committee roles only the
committee's). Anybody else gets the module's "not found", exactly as for an id that does not exist (CR 7.2). An inquiry is `new` until
one of its addressees opens it, so it is new only for those it was addressed to.

* reply (free, or started from a canned reply), close, and "open a service ticket": the ticket is created through the tickets module's
  single creation path (`services.tickets.create.create_ticket`, as the operator who pressed - so `tickets.create` in the department is
  checked there, audited there), only while the tickets module is on, at most once per inquiry (the inquiry row is written in the
  same transaction, a unique index backs it). The resident then sees "in handling" with the ticket's number, and "closed" when the
  ticket reaches a final state or the inquiry is closed;
* canned replies: the installation's list; read by every inbox holder, written by a holder of `tenants.inbox` at the installation;
* the resident-file part `inquiries` (CORE's registry, read by row FILE): the card's inquiries this viewer may see, with their tickets;
* photo storage: the installation's view (used of the cap, the warning level, the quota refusals of the week, what a purge would free)
  for every inbox holder; "free space" - the photos of inquiries closed more than 30/90/180/365 days ago - for a holder of
  `tenants.inbox` at the installation, audited (`tenants.inquiry_photos.purged`, counts only);
* the janitor step (services/janitors.py): photos uploaded and never attached go after a day, or once their device ended;
* a thin hook for row MSG (`register_reply_listener`): called after an answer is written, inside its transaction, with the inquiry
  and the card - e.g. a WhatsApp nudge "you have an answer in the app" for a card whose phone has not been seen. No listener is
  registered in this row: the answer reaches the app by itself (the app reads its inquiries).
Every write is a row of the activity log (`inquiry.replied` / `inquiry.closed` / `inquiry.to_ticket`) with ids and closed words only."""
from __future__ import annotations

import re
import sqlite3
from pathlib import Path
from typing import Any, Callable

from ...audit import audit
from ...db import new_id, now_iso
from ...i18n import Msg, register, t
from . import activity
from . import gate_inquiry_store as st
from .access import Viewer
from .gate_unit_names import add_names, unit_names
from .model import LANGS, FieldInvalid, clean_text
from .registry import FilePart, register_file_part

INBOX = "tenants.inbox"
INBOX_COMMITTEE = "tenants.inbox.committee"
PERMISSION_OF: dict[str, str] = {"management": INBOX, "committee": INBOX_COMMITTEE}
PAGE_DEFAULT, PAGE_MAX = 20, 50
CANNED_MAX = 100
CANNED_TITLE_MAX = 60
CANNED_BODY_MAX = 1000
PLACE_MAX = 200
_CURSOR = re.compile(r"^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z)\|([A-Za-z0-9_-]{1,64})$")

TEXTS: dict[str, tuple[str, str]] = {
    "inquiry_moved": ("הפנייה השתנתה בינתיים. יש לרענן ולנסות שוב.", "The inquiry changed in the meantime. Refresh and try again."),
    "inquiry_closed": ("הפנייה סגורה.", "The inquiry is closed."),
    "inquiry_has_ticket": ("כבר נפתחה קריאת שירות מהפנייה הזו.", "A service ticket was already opened from this inquiry."),
    "inquiry_full": ("בשיחה הזו כבר יש המספר המרבי של הודעות.", "This conversation already has the maximum number of messages."),
    "reply_moved": ("התשובה המוכנה השתנתה בינתיים. יש לרענן ולנסות שוב.", "The canned reply changed in the meantime. Refresh and try again."),
    "replies_full": ("הגעתם למספר המרבי של תשובות מוכנות.", "You reached the maximum number of canned replies."),
    "no_inbox": ("אין לך הרשאה לפניות הדיירים.", "You have no permission for residents' inquiries."),
    "not_found": ("הפריט לא נמצא.", "The item was not found."),
    "invalid": ("ערך לא תקין.", "Invalid value."),
}
register("tenants_inbox", TEXTS)


def msg(name: str) -> Msg:
    return t(f"tenants_inbox.{name}")


class InboxError(Exception):
    """A refused operator action: `code` (`tenants_inquiry_moved`, ...), `status`, `fields`."""

    def __init__(self, code: str, status: int, fields: list[str] | None = None, text: str = "invalid"):
        super().__init__(code)
        self.code, self.status, self.fields, self.text = code, status, fields or [], text


def _nf() -> InboxError:
    return InboxError("not_found", 404, text="not_found")


# ---------------------------------------------------------------- who sees what

def may_see(v: Viewer, row: dict[str, Any]) -> bool:
    perm = PERMISSION_OF.get(row["addressed_to"])
    return bool(perm) and v.holds(perm, row["building_id"])


def any_inbox(v: Viewer) -> bool:
    held = v.anywhere()
    return INBOX in held or INBOX_COMMITTEE in held


def readable(v: Viewer, inquiry_id: str) -> dict[str, Any]:
    row = st.get(v.conn, inquiry_id)
    if row is None or not may_see(v, row):
        raise _nf()
    return row


def _scope(v: Viewer) -> tuple[str, list[Any]]:
    """The SQL condition of the inquiries this viewer may see (empty: none)."""
    parts: list[str] = []
    args: list[Any] = []
    for to, perm in PERMISSION_OF.items():
        ids = [b["id"] for b in v.buildings_with(perm)]
        if ids:
            parts.append(f"(i.addressed_to = '{to}' AND i.building_id IN ({','.join('?' * len(ids))}))")
            args.extend(ids)
    return (" OR ".join(parts), args)


_SELECT = ("SELECT i.*, c.name AS card_name, c.removed_at AS card_removed_at, u.label AS unit_label, b.name AS building_name, "
           "t.number AS t_number, t.status AS t_status, "
           "(SELECT COUNT(*) FROM tenant_inquiry_files f WHERE f.inquiry_id = i.id) AS photos "
           "FROM tenant_inquiries i LEFT JOIN tenant_cards c ON c.id = i.card_id LEFT JOIN tenant_units u ON u.id = i.unit_id "
           "LEFT JOIN buildings b ON b.id = i.building_id LEFT JOIN tickets t ON t.id = i.ticket_id")


def _ticket(r: dict[str, Any]) -> dict[str, Any] | None:
    if not r.get("ticket_id"):
        return None
    status = r.get("t_status") or "deleted"
    return {"id": r["ticket_id"], "number": int(r["t_number"] if r.get("t_number") is not None else (r.get("ticket_number") or 0)),
            "status": status, "final": status in st.TICKET_FINAL or status == "deleted"}


def view(r: dict[str, Any]) -> dict[str, Any]:
    return {"id": r["id"], "building_id": r["building_id"], "building": r.get("building_name") or "", "unit_id": r["unit_id"],
            "unit": r.get("unit_label") or "", "unit_name": r.get("unit_name"), "card_id": r["card_id"], "card_name": r.get("card_name") or "",
            "card_removed": r.get("card_removed_at") is not None, "addressed_to": r["addressed_to"], "subject": r["subject"],
            "state": r["state"], "new": r["state"] == "new", "photos": int(r.get("photos") or 0), "ticket": _ticket(r),
            "created_at": r["created_at"], "updated_at": r["updated_at"], "last_resident_at": r["last_resident_at"],
            "revision": int(r["revision"])}


def _joined(conn: sqlite3.Connection, inquiry_id: str) -> dict[str, Any]:
    r = conn.execute(f"{_SELECT} WHERE i.id = ?", (inquiry_id,)).fetchone()
    if r is None:
        raise _nf()
    return add_names(conn, [dict(r)])[0]


def page(v: Viewer, *, to: str | None = None, state: str | None = None, building_id: str | None = None, cursor: str | None = None,
         limit: int = PAGE_DEFAULT) -> dict[str, Any]:
    cond, args = _scope(v)
    counts = {s: 0 for s in st.STATES}
    if not cond:
        return {"inquiries": [], "next": None, "counts": counts}
    for r in v.conn.execute(f"SELECT i.state, COUNT(*) AS n FROM tenant_inquiries i WHERE ({cond}) GROUP BY i.state", args).fetchall():
        counts[r["state"]] = int(r["n"])
    where = [f"({cond})"]
    params = list(args)
    if to is not None:
        if to not in st.ADDRESSEES:
            raise InboxError("invalid", 422, ["to"])
        where.append("i.addressed_to = ?")
        params.append(to)
    if state is not None:
        if state == "active":
            where.append("i.state != 'closed'")
        elif state in st.STATES:
            where.append("i.state = ?")
            params.append(state)
        else:
            raise InboxError("invalid", 422, ["state"])
    if building_id is not None:
        where.append("i.building_id = ?")
        params.append(building_id)
    if cursor:
        m = _CURSOR.match(cursor)
        if not m:
            raise InboxError("invalid", 422, ["cursor"])
        where.append("(i.updated_at < ? OR (i.updated_at = ? AND i.id < ?))")
        params.extend([m.group(1), m.group(1), m.group(2)])
    size = max(1, min(int(limit), PAGE_MAX))
    rows = [dict(r) for r in v.conn.execute(f"{_SELECT} WHERE {' AND '.join(where)} ORDER BY i.updated_at DESC, i.id DESC LIMIT ?",
                                            (*params, size + 1)).fetchall()]
    nxt = f"{rows[size - 1]['updated_at']}|{rows[size - 1]['id']}" if len(rows) > size else None
    return {"inquiries": [view(r) for r in add_names(v.conn, rows[:size])], "next": nxt, "counts": counts}


def matching(v: Viewer, where: str, args: list[Any], limit: int = PAGE_MAX) -> list[dict[str, Any]]:
    """The inquiries this viewer may see that also match `where` (over `i` and its unit `u`), the newest first - for the card of a customer."""
    cond, own = _scope(v)
    if not cond or not where:
        return []
    return [view(dict(r)) for r in v.conn.execute(f"{_SELECT} WHERE ({cond}) AND ({where}) ORDER BY i.created_at DESC, i.id DESC LIMIT ?",
                                                  (*own, *args, limit)).fetchall()]


# ---------------------------------------------------------------- one inquiry

def tickets_ready(conn: sqlite3.Connection) -> bool:
    from ..tickets import access as tickets_access

    return tickets_access.module_on(conn)


def may_open_ticket(v: Viewer) -> bool:
    if not tickets_ready(v.conn):
        return False
    from ..tickets import access as tickets_access

    return tickets_access.CREATE in tickets_access.Viewer(v.conn, v.principal).anywhere


def detail(v: Viewer, inquiry_id: str) -> dict[str, Any]:
    r = _joined(v.conn, inquiry_id)
    out = view(r)
    msgs = [{"id": m["id"], "author_kind": m["author_kind"], "author_name": m["author_name"] if m["author_kind"] == "user" else "",
             "body": m["body"], "at": m["created_at"], "canned": m["canned_id"] is not None,
             "photo": {"id": m["photo_id"], "width": int(m["width"]), "height": int(m["height"])} if m["photo_id"] else None}
            for m in st.messages(v.conn, inquiry_id)]
    live = r["state"] != "closed"
    return {"inquiry": out, "messages": msgs,
            "actions": {"reply": live, "close": live, "ticket": live and not r.get("ticket_id") and may_open_ticket(v)}}


def mark_open(conn: sqlite3.Connection, row: dict[str, Any], user_id: str) -> bool:
    """The first addressee who opens a new inquiry makes it `open` (no revision bump: opening is not an edit)."""
    if row["state"] != "new":
        return False
    return conn.execute("UPDATE tenant_inquiries SET state = 'open', opened_at = ?, opened_by = ? WHERE id = ? AND state = 'new'",
                        (now_iso(), user_id, row["id"])).rowcount == 1


def _live_for_write(row: dict[str, Any], revision: Any) -> None:
    if row["state"] == "closed":
        raise InboxError("tenants_inquiry_closed", 409, text="inquiry_closed")
    if not isinstance(revision, int) or isinstance(revision, bool) or revision != int(row["revision"]):
        raise InboxError("tenants_inquiry_moved", 409, text="inquiry_moved")


_REPLY_LISTENERS: list[Callable[[sqlite3.Connection, dict[str, Any], dict[str, Any] | None], None]] = []


def register_reply_listener(fn: Callable[[sqlite3.Connection, dict[str, Any], dict[str, Any] | None], None]) -> None:
    """Row MSG: `fn(conn, inquiry row after the answer, the card row or None)`, inside the answer's transaction (a listener that raises
    rolls the answer back - so a listener queues, it does not send)."""
    if fn not in _REPLY_LISTENERS:
        _REPLY_LISTENERS.append(fn)


def reply(v: Viewer, row: dict[str, Any], revision: Any, text: Any, canned_id: Any, actor: activity.Actor, author_name: str) -> None:
    conn = v.conn
    _live_for_write(row, revision)
    try:
        body = st.text(text, required=True)
    except st.InquiryError as e:
        raise InboxError("invalid", 422, e.fields) from None
    if canned_id is not None and (not isinstance(canned_id, str)
                                  or conn.execute("SELECT 1 FROM tenant_inquiry_canned WHERE id = ?", (canned_id,)).fetchone() is None):
        raise InboxError("invalid", 422, ["canned_id"])
    now = now_iso()
    try:
        st.add_message(conn, row["id"], author_kind="user", author_ref=actor.ref, author_name=author_name[:80], body=body, canned_id=canned_id, at=now)
    except st.InquiryError as e:
        raise InboxError(f"tenants_{e.code}", e.status, text=e.code) from None
    conn.execute("UPDATE tenant_inquiries SET state = 'answered', last_user_at = ?, replies = replies + 1, updated_at = ?, "
                 "opened_at = COALESCE(opened_at, ?), opened_by = COALESCE(opened_by, ?), revision = revision + 1 WHERE id = ?",
                 (now, now, now, actor.ref, row["id"]))
    activity.record(conn, action="inquiry.replied", actor=actor, card_id=row["card_id"], unit_id=row["unit_id"], building_id=row["building_id"],
                    detail={"inquiry": row["id"], "by": "user", "canned": canned_id is not None})
    after = st.get(conn, row["id"]) or row
    card = conn.execute("SELECT * FROM tenant_cards WHERE id = ?", (row["card_id"],)).fetchone()
    for fn in list(_REPLY_LISTENERS):
        fn(conn, after, dict(card) if card else None)


def close(v: Viewer, row: dict[str, Any], revision: Any, actor: activity.Actor) -> None:
    _live_for_write(row, revision)
    now = now_iso()
    v.conn.execute("UPDATE tenant_inquiries SET state = 'closed', closed_at = ?, closed_by = ?, updated_at = ?, revision = revision + 1 WHERE id = ?",
                   (now, actor.ref, now, row["id"]))
    activity.record(v.conn, action="inquiry.closed", actor=actor, card_id=row["card_id"], unit_id=row["unit_id"], building_id=row["building_id"],
                    detail={"inquiry": row["id"]})


def to_ticket(v: Viewer, row: dict[str, Any], body: dict[str, Any], actor: activity.Actor, rid: str | None) -> int:
    """Turn the inquiry into ONE service ticket through the tickets module's single creation path, as the operator who pressed. The
    ticket is created first (its own checks: tickets.create in the department, the department, category, priority and texts - each
    refusal is the tickets module's answer, and nothing of the inquiry is written); then the inquiry records it in the same
    transaction. Raises InboxError 404 while the tickets module is off (the action does not exist then)."""
    from ..tickets import access as tickets_access
    from ..tickets import create as tickets_create

    conn = v.conn
    if not tickets_access.module_on(conn):
        raise _nf()
    if row["state"] == "closed":
        raise InboxError("tenants_inquiry_closed", 409, text="inquiry_closed")
    if row.get("ticket_id"):
        raise InboxError("tenants_inquiry_has_ticket", 409, text="inquiry_has_ticket")
    _live_for_write(row, body.get("revision"))
    try:
        place = clean_text(body.get("place_text") or "", "place_text", max_len=PLACE_MAX)
    except FieldInvalid as e:
        raise InboxError("invalid", 422, [e.field]) from None
    spec = tickets_create.TicketSpec(department_id=body.get("department_id") or "", title=body.get("title") or "",
                                     description=body.get("description") or "", category_id=body.get("category_id"),
                                     priority_id=body.get("priority_id"), origin="manual", place_other=place)
    result = tickets_create.create_ticket(conn, spec, tickets_access.Viewer(conn, v.principal), rid=rid)
    now = now_iso()
    cur = conn.execute("UPDATE tenant_inquiries SET ticket_id = ?, ticket_number = ?, ticket_at = ?, ticket_by = ?, updated_at = ?, "
                       "opened_at = COALESCE(opened_at, ?), opened_by = COALESCE(opened_by, ?), revision = revision + 1 "
                       "WHERE id = ? AND ticket_id IS NULL AND revision = ?",
                       (result.ticket_id, result.number, now, actor.ref, now, now, actor.ref, row["id"], row["revision"]))
    if cur.rowcount != 1:
        raise RuntimeError("the inquiry changed while its ticket was created")  # rolls the ticket back too (not an API refusal)
    if row["state"] == "new":
        conn.execute("UPDATE tenant_inquiries SET state = 'open' WHERE id = ? AND state = 'new'", (row["id"],))
    activity.record(conn, action="inquiry.to_ticket", actor=actor, card_id=row["card_id"], unit_id=row["unit_id"], building_id=row["building_id"],
                    detail={"inquiry": row["id"], "ticket": result.ticket_id})  # the ticket id only: the activity log takes no numbers
    return int(result.number)


def ticket_resident(conn: sqlite3.Connection, principal: Any, ticket_id: str) -> dict[str, Any] | None:
    """TENANTS-ANSWERS-B-2690 Q29 (owner answer b, 16.12): the resident of a ticket opened from an inquiry - read live through the
    inquiry, never copied into the ticket - for a caller who already reads the ticket (the tickets module checked that). The name, the
    apartment and the building pass to every reader of the ticket; the number only masked and only to a reader who may see the
    building's numbers (`Viewer.sees_phones`). None for a ticket of no inquiry, and while the Tenant Relations module is off. A card
    that was removed or purged reads as a former resident without a name."""
    from . import settings_doc as sd
    from .model import mask_phone

    if not sd.module_on(conn):
        return None
    r = conn.execute("SELECT i.id, i.building_id, c.name, c.phone, c.removed_at, c.purged_at, i.unit_id, u.label AS unit, b.name AS building "
                     "FROM tenant_inquiries i LEFT JOIN tenant_cards c ON c.id = i.card_id LEFT JOIN tenant_units u ON u.id = i.unit_id "
                     "LEFT JOIN buildings b ON b.id = i.building_id WHERE i.ticket_id = ?", (ticket_id,)).fetchone()
    if r is None:
        return None
    gone = r["removed_at"] is not None or r["purged_at"] is not None
    sees = bool(r["phone"]) and not gone and Viewer(conn, principal).sees_phones(r["building_id"])
    return {"inquiry_id": r["id"], "name": "" if gone else (r["name"] or ""), "unit": r["unit"] or "",
            "unit_name": unit_names(conn, [r["unit_id"]]).get(r["unit_id"] or ""), "building": r["building"] or "",
            "removed": gone, "phone_masked": mask_phone(r["phone"]) if sees else None}


def storage_view(v: Viewer) -> dict[str, Any]:
    """The photo storage of inquiries (gate_inquiry_store.storage) and whether this user may free space."""
    return {**st.storage(v.conn), "can_purge": v.holds_installation(INBOX)}


def purge_photos(conn: sqlite3.Connection, data_dir: Path, closed_days: Any, principal: Any, rid: str | None) -> dict[str, int]:
    """Free space: the photos of inquiries closed more than `closed_days` (one of PURGE_DAYS) ago. The conversations stay; a file that
    could not be removed keeps its row and is counted in `failed`."""
    if isinstance(closed_days, bool) or closed_days not in st.PURGE_DAYS:
        raise InboxError("invalid", 422, ["closed_days"])
    out = st.purge_closed_photos(conn, data_dir, int(closed_days))
    answer = {"photos": out.files, "bytes": out.bytes, "failed": len(out.failed)}
    audit(conn, actor=principal, action="tenants.inquiry_photos.purged", decision="allowed", resource_type="tenant_inquiry_photos",
          resource_id="*", request_id=rid, details={"closed_days": int(closed_days), **answer})
    return answer


def janitor(db: Any, data_dir: Path) -> int:
    """main.janitor_tick (services/janitors.py): photos uploaded and never attached, past a day or of a device that ended. A read
    first, so a quiet installation never takes the write lock. Returns how many went."""
    with db.connection(mode="read", label="tenants.inquiries.janitor_read") as conn:
        if not st.sweep_due(conn):
            return 0
    with db.connection(label="tenants.inquiries.janitor") as conn:
        return st.sweep_pending(conn, data_dir).rows


def photo_path(v: Viewer, data_dir: Path, row: dict[str, Any], photo_id: str) -> Path:
    path = st.photo_file(v.conn, data_dir, row["id"], photo_id)
    if path is None:
        raise _nf()
    return path


# ---------------------------------------------------------------- canned replies

def _canned_view(r: Any) -> dict[str, Any]:
    return {"id": r["id"], "title": r["title"], "body": r["body"], "lang": r["lang"], "sort_order": int(r["sort_order"]), "revision": int(r["revision"])}


def canned_list(conn: sqlite3.Connection) -> list[dict[str, Any]]:
    return [_canned_view(r) for r in conn.execute("SELECT * FROM tenant_inquiry_canned ORDER BY sort_order, title, id").fetchall()]


def _canned_fields(body: dict[str, Any], *, creating: bool) -> dict[str, Any]:
    out: dict[str, Any] = {}
    try:
        if creating or "title" in body:
            out["title"] = clean_text(body.get("title"), "title", max_len=CANNED_TITLE_MAX, required=True).replace("\n", " ")
        if creating or "body" in body:
            out["body"] = clean_text(body.get("body"), "body", max_len=CANNED_BODY_MAX, required=True)
    except FieldInvalid as e:
        raise InboxError("invalid", 422, [e.field]) from None
    if "lang" in body or creating:
        lang = body.get("lang", "he")
        if lang not in LANGS:
            raise InboxError("invalid", 422, ["lang"])
        out["lang"] = lang
    if "sort_order" in body or creating:
        so = body.get("sort_order", 0)
        if not isinstance(so, int) or isinstance(so, bool) or not 0 <= so <= 999:
            raise InboxError("invalid", 422, ["sort_order"])
        out["sort_order"] = so
    return out


def canned_create(conn: sqlite3.Connection, body: dict[str, Any], principal: Any, rid: str | None) -> dict[str, Any]:
    if conn.execute("SELECT COUNT(*) FROM tenant_inquiry_canned").fetchone()[0] >= CANNED_MAX:
        raise InboxError("tenants_replies_full", 409, text="replies_full")
    f = _canned_fields(body, creating=True)
    cid, now = new_id(), now_iso()
    conn.execute("INSERT INTO tenant_inquiry_canned(id, title, body, lang, sort_order, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                 (cid, f["title"], f["body"], f["lang"], f["sort_order"], principal.user_id, now, now))
    audit(conn, actor=principal, action="tenants.inquiry_reply.created", decision="allowed", resource_type="tenant_inquiry_reply", resource_id=cid,
          request_id=rid, details={"lang": f["lang"]})
    return _canned_view(conn.execute("SELECT * FROM tenant_inquiry_canned WHERE id = ?", (cid,)).fetchone())


def _canned_for_write(conn: sqlite3.Connection, reply_id: str, revision: Any) -> Any:
    r = conn.execute("SELECT * FROM tenant_inquiry_canned WHERE id = ?", (reply_id,)).fetchone()
    if r is None:
        raise _nf()
    if not isinstance(revision, int) or isinstance(revision, bool) or revision != int(r["revision"]):
        raise InboxError("tenants_reply_moved", 409, text="reply_moved")
    return r


def canned_update(conn: sqlite3.Connection, reply_id: str, body: dict[str, Any], principal: Any, rid: str | None) -> dict[str, Any]:
    _canned_for_write(conn, reply_id, body.get("revision"))
    f = _canned_fields({k: v for k, v in body.items() if k != "revision"}, creating=False)
    if f:
        sets = ", ".join(f"{k} = ?" for k in f)
        conn.execute(f"UPDATE tenant_inquiry_canned SET {sets}, updated_at = ?, revision = revision + 1 WHERE id = ?", (*f.values(), now_iso(), reply_id))
        audit(conn, actor=principal, action="tenants.inquiry_reply.updated", decision="allowed", resource_type="tenant_inquiry_reply",
              resource_id=reply_id, request_id=rid, details={"fields": sorted(f)})
    return _canned_view(conn.execute("SELECT * FROM tenant_inquiry_canned WHERE id = ?", (reply_id,)).fetchone())


def canned_delete(conn: sqlite3.Connection, reply_id: str, revision: Any, principal: Any, rid: str | None) -> None:
    _canned_for_write(conn, reply_id, revision)
    conn.execute("DELETE FROM tenant_inquiry_canned WHERE id = ?", (reply_id,))
    audit(conn, actor=principal, action="tenants.inquiry_reply.deleted", decision="allowed", resource_type="tenant_inquiry_reply",
          resource_id=reply_id, request_id=rid)


# ---------------------------------------------------------------- the resident-file part (CORE's registry; row FILE reads it)

def _file_where(viewer: Viewer, card_id: str) -> tuple[str, list[Any]]:
    cond, args = _scope(viewer)
    return (f"i.card_id = ? AND ({cond})", [card_id, *args]) if cond else ("0", [])


def _file_count(conn: sqlite3.Connection, viewer: Viewer, card_id: str) -> int:
    where, args = _file_where(viewer, card_id)
    return int(conn.execute(f"SELECT COUNT(*) FROM tenant_inquiries i WHERE {where}", args).fetchone()[0])


def _file_page(conn: sqlite3.Connection, viewer: Viewer, card_id: str, cursor: str | None, size: int) -> tuple[list[dict[str, Any]], str | None]:
    where, args = _file_where(viewer, card_id)
    if cursor:
        m = _CURSOR.match(cursor)
        if not m:
            return [], None
        where += " AND (i.created_at < ? OR (i.created_at = ? AND i.id < ?))"
        args = [*args, m.group(1), m.group(1), m.group(2)]
    size = max(1, min(int(size), PAGE_MAX))
    rows = [dict(r) for r in conn.execute(f"{_SELECT} WHERE {where} ORDER BY i.created_at DESC, i.id DESC LIMIT ?", (*args, size + 1)).fetchall()]
    out = [{"id": r["id"], "at": r["created_at"], "subject": r["subject"], "addressed_to": r["addressed_to"], "state": r["state"],
            "ticket": _ticket(r)} for r in rows[:size]]
    nxt = f"{rows[size - 1]['created_at']}|{rows[size - 1]['id']}" if len(rows) > size else None
    return out, nxt


FILE_PART = FilePart("inquiries", _file_count, _file_page)
register_file_part(FILE_PART)
