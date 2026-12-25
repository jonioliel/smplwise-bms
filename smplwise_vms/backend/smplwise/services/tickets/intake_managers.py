"""INTAKE-URGENT-MANAGERS-2820 (owner, 2026-12-25): an urgent request that waits for approval is told also to the managers of its department who may
approve it, in a notification of their own (`ticket.intake_urgent`). `ticket.intake_new` goes on to the administrators as before; whoever it reached is
not told twice. An ordinary request is told as before. The text says only that an urgent request waits."""
from __future__ import annotations

import sqlite3
from typing import Any

from ...rbac import Principal
from . import access, intake, notify_bridge, store

SOURCE = "ticket.intake_urgent"
SUBJECT = "ticket_intake"
RULE = "intake_managers"
RINGING = ("webpush", "app", "whatsapp")


def dedupe(draft_id: str) -> str:
    return f"ticket-intake-managers:{draft_id}"


def _may_approve(conn: sqlite3.Connection, viewer: access.Viewer, draft_id: str | None) -> bool:
    """The rule of the queue itself (intake.may_handle, in_scope) and of the approval (tickets.create in the department)."""
    if not draft_id or not access.module_on(conn):
        return False
    r = conn.execute("SELECT * FROM ticket_intake_drafts WHERE id = ?", (draft_id,)).fetchone()
    if r is None or not intake.may_handle(viewer) or not intake.in_scope(conn, viewer, r):
        return False
    dept = intake.draft_department(conn, r)
    row = store.department_any(conn, dept) if dept else None
    return row is not None and viewer.can_create_in(row)


def can_see(conn: sqlite3.Connection, principal: Principal, draft_id: str | None) -> bool:
    """notify_visibility: who may approve the request, now."""
    return _may_approve(conn, access.Viewer(conn, principal), draft_id)


def told(conn: sqlite3.Connection, draft_id: str | None) -> set[str]:
    """Whom `ticket.intake_new` of the request reached on a phone or in the browser. notify.recipients_for leaves them out, whichever recipients the
    settings name. Where that one only stands in the inbox or goes by e-mail, it rang for nobody."""
    from .. import notify_policy

    first = notify_policy.get_policy(conn, intake.NOTIFY_NEW)
    if first is None or not any(first["channels"].get(c) for c in RINGING):
        return set()
    return {r[0] for r in conn.execute("SELECT r.user_id FROM notification_recipients r JOIN notifications n ON n.id = r.notification_id "
                                       "WHERE n.dedupe_key = ? AND n.state != 'resolved'", (f"ticket-intake:{draft_id}",))}


def anyone_to_tell(conn: sqlite3.Connection, draft_id: str) -> bool:
    """Whether the recipients of the settings hold anyone who does not know yet; without one there is no notification at all."""
    from .. import notify, notify_policy

    policy = notify_policy.get_policy(conn, SOURCE)
    return policy is not None and bool(notify.recipients_for(conn, policy, {"source": SOURCE, "subject_kind": SUBJECT, "subject_id": draft_id}))


def recipient_users(conn: sqlite3.Connection, n: dict[str, Any]) -> list[str]:
    """notify.recipients_for (rule `intake_managers`): the managers of the request's department who may approve it."""
    draft_id = str(n.get("subject_id") or "")
    r = conn.execute("SELECT * FROM ticket_intake_drafts WHERE id = ?", (draft_id,)).fetchone()
    dept = intake.draft_department(conn, r) if r is not None else None
    if not dept:
        return []
    return [uid for uid in store.manager_member_ids(conn, dept)
            if store.user_is_active(conn, uid) and _may_approve(conn, notify_bridge._viewer(conn, uid), draft_id)]
