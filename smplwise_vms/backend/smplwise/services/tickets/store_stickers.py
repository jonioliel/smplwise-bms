"""REPORT-STICKER-2820: the reads and writes report_stickers.py makes in the tables of the tickets module (departments, categories, places, the
drafts of the approval queue, the outbox). Its own tables (0276, 0278, 0282) stay with it. Nothing here writes a request: the one read of `tickets`
asks whether a request that a person opened from a sticker is still being handled."""
from __future__ import annotations

import sqlite3
from typing import Any

# the condition "its draft is waiting" / "its draft still has its text" for a row of report_sticker_reports
DRAFT_OPEN = "EXISTS (SELECT 1 FROM ticket_intake_drafts d WHERE d.id = draft_id AND d.state = 'open')"
DRAFT_HAS_TEXT = "EXISTS (SELECT 1 FROM ticket_intake_drafts d WHERE d.id = draft_id AND d.text IS NOT NULL)"
DRAFT_EXISTS = "EXISTS (SELECT 1 FROM ticket_intake_drafts d WHERE d.id = draft_id)"


def department(conn: sqlite3.Connection, department_id: str) -> sqlite3.Row | None:
    return conn.execute("SELECT name, active FROM ticket_departments WHERE id = ?", (department_id,)).fetchone()


def active_departments(conn: sqlite3.Connection) -> list[dict[str, Any]]:
    return [{"id": r["id"], "name": r["name"]} for r in conn.execute("SELECT id, name FROM ticket_departments WHERE active = 1 ORDER BY sort_order, name")]


def category_fits(conn: sqlite3.Connection, category_id: str, department_id: str) -> bool:
    return conn.execute("SELECT 1 FROM ticket_categories WHERE id = ? AND department_id = ? AND active = 1", (category_id, department_id)).fetchone() is not None


def location_active(conn: sqlite3.Connection, location_id: str) -> bool:
    return conn.execute("SELECT 1 FROM ticket_org_locations WHERE id = ? AND active = 1", (location_id,)).fetchone() is not None


def sticker_by_code(conn: sqlite3.Connection, code_hash: str) -> sqlite3.Row | None:
    return conn.execute("SELECT s.*, d.active AS dept_active FROM report_stickers s LEFT JOIN ticket_departments d ON d.id = s.department_id "
                        "WHERE s.code_hash = ?", (code_hash,)).fetchone()


def open_draft(conn: sqlite3.Connection, sticker_id: str, problem: str) -> sqlite3.Row | None:
    return conn.execute("SELECT * FROM ticket_intake_drafts WHERE sticker_id = ? AND problem_key = ? AND state = 'open' ORDER BY received_at LIMIT 1",
                        (sticker_id, problem)).fetchone()


def is_open(conn: sqlite3.Connection, draft_id: str) -> bool:
    return conn.execute("SELECT 1 FROM ticket_intake_drafts WHERE id = ? AND state = 'open'", (draft_id,)).fetchone() is not None


def moved(conn: sqlite3.Connection, draft_id: str) -> None:
    conn.execute("UPDATE ticket_intake_drafts SET revision = revision + 1 WHERE id = ?", (draft_id,))


def any_open_draft(conn: sqlite3.Connection, sticker_id: str) -> sqlite3.Row | None:
    """The most urgent, then the newest."""
    return conn.execute("SELECT * FROM ticket_intake_drafts WHERE sticker_id = ? AND state = 'open' ORDER BY urgency_key = 'urgent' DESC, received_at DESC LIMIT 1",
                        (sticker_id,)).fetchone()


def handled_request(conn: sqlite3.Connection, sticker_id: str, problem: str, since: str) -> sqlite3.Row | None:
    return conn.execute("SELECT d.received_at, d.ticket_id FROM ticket_intake_drafts d JOIN tickets t ON t.id = d.ticket_id WHERE d.sticker_id = ? AND d.problem_key = ? "
                        "AND d.state IN ('approved', 'merged') AND d.decided_at >= ? AND t.status NOT IN ('done', 'closed', 'cancelled') "
                        "ORDER BY d.received_at LIMIT 1", (sticker_id, problem, since)).fetchone()


def open_drafts_like(conn: sqlite3.Connection, opened: str, yes: bool) -> int:
    """Waiting drafts of all stickers whose first report is `opened` (a condition on report_sticker_reports, made of constants), or is not."""
    return int(conn.execute("SELECT COUNT(*) FROM ticket_intake_drafts WHERE channel = 'sticker' AND state = 'open' AND id "
                            f"{'IN' if yes else 'NOT IN'} (SELECT draft_id FROM report_sticker_reports WHERE opened = 1 AND {opened})").fetchone()[0])


def open_drafts(conn: sqlite3.Connection, sticker_id: str) -> int:
    """Waiting drafts of one sticker."""
    return int(conn.execute("SELECT COUNT(*) FROM ticket_intake_drafts WHERE sticker_id = ? AND state = 'open'", (sticker_id,)).fetchone()[0])


def insert_draft(conn: sqlite3.Connection, *, draft_id: str, at: str, text: str, suggestion: str, urgency: str, flags: str, sticker_id: str, problem: str,
                 related_ticket_id: str | None) -> None:
    conn.execute("INSERT INTO ticket_intake_drafts(id, channel, state, revision, received_at, last_message_at, message_count, text, suggestion_json, edited_json, "
                 "urgency_key, flags, sticker_id, problem_key, report_count, related_ticket_id) VALUES (?, 'sticker', 'open', 1, ?, ?, 1, ?, ?, '{}', ?, ?, ?, ?, 1, ?)",
                 (draft_id, at, at, text, suggestion, urgency, flags, sticker_id, problem, related_ticket_id))


def count_join(conn: sqlite3.Connection, draft_id: str, at: str) -> None:
    conn.execute("UPDATE ticket_intake_drafts SET report_count = report_count + 1, last_message_at = ? WHERE id = ?", (at, draft_id))


def mark_urgent(conn: sqlite3.Connection, draft_id: str, flags: str) -> None:
    """The suggested priority too, so an approval opens an urgent request; a priority that a handler chose himself still wins."""
    conn.execute("UPDATE ticket_intake_drafts SET urgency_key = 'urgent', flags = ?, suggestion_json = json_set(suggestion_json, '$.urgency', "
                 "json('{\"value\": \"urgent\", \"confidence\": \"high\", \"evidence\": []}')) WHERE id = ?", (flags, draft_id))


def messages_starting(conn: sqlite3.Connection, *prefixes: str) -> int:
    """Outbox rows whose idempotency key starts with one of these (the keys of a sticker's messages have no LIKE wildcard)."""
    return sum(int(conn.execute("SELECT COUNT(*) FROM ticket_outbox WHERE idempotency_key LIKE ?", (p + "%",)).fetchone()[0]) for p in prefixes)


def message_exists(conn: sqlite3.Connection, *keys: str) -> bool:
    return any(conn.execute("SELECT 1 FROM ticket_outbox WHERE idempotency_key = ?", (k,)).fetchone() for k in keys)
