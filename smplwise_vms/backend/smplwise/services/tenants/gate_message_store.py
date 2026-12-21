"""TENANTS-MSG-2690: the resident's side of the messages to residents - a gate service module (docs/security/TENANTS_RESIDENT_GATE.md,
boundary 2: gate handlers call only the gate service modules of the tenants package; tests/test_tenants_gate_attacks_2690.py
`test_gate_modules_import_allow_list`). Used by services/tenants/gate_messages.py only; the operator side lives in messages.py.

Only rows of the resident's own cards (the caller passes the live cards of the session), only `sent` messages: a withdrawn message
leaves the feed at once and answers like an id the resident never received. The first fetch marks the rows delivered
(`message.delivered`), "read" marks them read (`message.read`); activity rows carry ids only, never the text (security document T18).

TENANTS-PRIVACY-PHONE-SWAP-2730, review fix 2 (19.12): `hidden` (the session's `Resident.hidden`, gate_number_watch.hidden_since) - in
the watch week after the management wrote a new number on a card, a message sent to that card before the change was the previous
holder's: the feed, its paging cursor, "delivered" and "read" leave it out exactly like a message the resident never received."""

from __future__ import annotations

import sqlite3
from collections.abc import Mapping
from typing import Any

from ...db import now_iso
from . import activity, gate_number_watch

FEED_PAGE = 50


_SENT_AT = "COALESCE(m.sent_at, m.created_at)"


def _not_hidden(hidden: Mapping[str, Any] | None) -> tuple[str, list[Any]]:
    # TENANTS-NUMBER-CHANGE-CLOCK-2750 (review F4): a message carries no order stamp - one sent in the change's own second is hidden
    # with the earlier ones (its order is not known; the change is never dated before a message the card has - change_cut)
    return gate_number_watch.hidden_sql(hidden or {}, "r.card_id", _SENT_AT)


def feed(conn: sqlite3.Connection, card_ids: list[str], *, before_seq: int | None = None, limit: int = FEED_PAGE,
         hidden: Mapping[str, str] | None = None) -> list[dict[str, Any]]:
    """The resident's messages, newest first: one item per message (a number with two cards in the audience sees it once)."""
    if not card_ids:
        return []
    marks = ",".join("?" * len(card_ids))
    not_hidden, hidden_args = _not_hidden(hidden)
    args: list[Any] = [*card_ids, *hidden_args]
    where = not_hidden
    if before_seq is not None:
        where += " AND m.rowid < ?"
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


def seq_of(conn: sqlite3.Connection, message_id: str, card_ids: list[str], *, hidden: Mapping[str, str] | None = None) -> int | None:
    """The paging position of a message the resident received (None for any other id: the cursor is judged like any id - T10)."""
    if not card_ids:
        return None
    marks = ",".join("?" * len(card_ids))
    not_hidden, hidden_args = _not_hidden(hidden)
    row = conn.execute(f"SELECT m.rowid FROM tenant_messages m JOIN tenant_message_recipients r ON r.message_id = m.id WHERE m.id = ? "
                       f"AND m.state = 'sent' AND r.card_id IN ({marks}){not_hidden} LIMIT 1", (message_id, *card_ids, *hidden_args)).fetchone()
    return int(row[0]) if row else None


def mark_seen(conn: sqlite3.Connection, message_ids: list[str], card_ids: list[str], actor: activity.Actor, *,
              hidden: Mapping[str, str] | None = None) -> int:
    """First fetch: the rows of these messages and cards become delivered (one `message.delivered` activity row per row)."""
    if not message_ids or not card_ids:
        return 0
    now = now_iso()
    mm, cm = ",".join("?" * len(message_ids)), ",".join("?" * len(card_ids))
    not_hidden, hidden_args = _not_hidden(hidden)
    rows = conn.execute(f"SELECT r.id, r.message_id, r.card_id, r.unit_id, r.building_id FROM tenant_message_recipients r "
                        f"JOIN tenant_messages m ON m.id = r.message_id WHERE r.message_id IN ({mm}) "
                        f"AND r.card_id IN ({cm}) AND r.app_seen_at IS NULL{not_hidden}", (*message_ids, *card_ids, *hidden_args)).fetchall()
    for r in rows:
        conn.execute("UPDATE tenant_message_recipients SET app_seen_at = ? WHERE id = ? AND app_seen_at IS NULL", (now, r["id"]))
        activity.record(conn, action="message.delivered", actor=actor, card_id=r["card_id"], unit_id=r["unit_id"], building_id=r["building_id"],
                        detail={"msg": r["message_id"]})
    return len(rows)


def mark_read(conn: sqlite3.Connection, message_id: str, card_ids: list[str], actor: activity.Actor, *,
              hidden: Mapping[str, str] | None = None) -> str | None:
    """"Read": every row of the resident's cards for this (sent) message. None when there is none (the route's uniform 404)."""
    if not card_ids:
        return None
    marks = ",".join("?" * len(card_ids))
    not_hidden, hidden_args = _not_hidden(hidden)
    rows = conn.execute(f"SELECT r.id, r.card_id, r.unit_id, r.building_id, r.read_at, r.app_seen_at FROM tenant_message_recipients r "
                        f"JOIN tenant_messages m ON m.id = r.message_id WHERE r.message_id = ? AND m.state = 'sent' AND r.card_id IN ({marks})"
                        f"{not_hidden}", (message_id, *card_ids, *hidden_args)).fetchall()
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
