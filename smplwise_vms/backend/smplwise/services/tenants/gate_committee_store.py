"""TENANTS-COMMITTEE-MODE-2740: the committee seat of a gate session and the SQL of committee mode's gate routes (gate_committee.py;
design docs/changes/CR-TENANTS-1B-2740.md sections 4.3, 5.1 and 5.2; security document "Committee mode").

THE PLACE OF A SESSION. `place(conn, who)` walks the session's cards in the gate's order and answers the first one whose committee seat
is open (`committee.seat`, read fresh: the module and the gate on, `committee.app` on for the card's building, an active membership, the
phone active and of the card's number, its approval unless `committee.app_devices` is `any`) - state `on`. When no card has an open seat,
the first card that would have one but for the phone's approval answers `ask` (no request yet) or `pending` (a request waits for the
management). Anything else: None, and every committee route answers the uniform not-found. One phone acts for one card at a time.

THE PICKED BUILDING (TENANTS-COMMITTEE-BUILDING-PICKER-2750). A number may hold memberships in several buildings. `place(..., building=b)`
walks only the cards of building `b` - the building the phone picked, which every committee request names - so the seat is that
building's or none (a building without a live membership of the session's cards is no place at all, never another building's seat);
`places` lists one place per building, the picker's choices. Without a building (an older page) the first seat in the gate's order
answers, as before.

NO MIGRATION. Committee mode writes the existing columns only: an answer in a conversation is a `user` message whose `author_ref` is
`member:<membership id>` (never a name: a resident sees "the committee"), the inquiry's `opened_by` / `closed_by` and a demand row's
`decided_by` name the membership the same way, and a building message is a `committee` message whose `author_id` is the membership.
The day's cap counts those messages.

Named `gate_*` because the gate imports it; the routers' SQL ratchet (tests/test_router_sql_ratchet_2620.py) keeps every statement here,
out of the router module. Each function runs on the connection the caller hands it; nothing here opens, commits or releases one."""
from __future__ import annotations

import datetime as dt
import sqlite3
from dataclasses import dataclass
from typing import Any

from ...db import new_id, now_iso
from . import activity, committee, gate_card_units
from . import settings_doc as sd
from .gate_unit_names import add_names

MEMBER_REF = "member:"
PAGE = 5  # rows on one committee screen (no scrolling at 360 x 640)
PAGES_MAX = 200
CHARGES_MAX = 20  # the open demands of a building one screen lists
MESSAGES_SHOWN = 5


def member_ref(member_id: str) -> str:
    return f"{MEMBER_REF}{member_id}"


@dataclass(frozen=True)
class Place:
    """Where a session stands in committee mode: the card, its live membership, `on` / `ask` / `pending`, and the open seat (state `on`)."""
    card: dict[str, Any]
    member: dict[str, Any]
    state: str
    seat: committee.Seat | None


def _request_row(conn: sqlite3.Connection, member_id: str, device_id: str) -> dict[str, Any] | None:
    row = conn.execute("SELECT id, state FROM tenant_committee_devices WHERE member_id = ? AND device_id = ? AND state != 'revoked'",
                       (member_id, device_id)).fetchone()
    return dict(row) if row else None


def place(conn: sqlite3.Connection, device: dict[str, Any], cards: list[dict[str, Any]], building: str | None = None) -> Place | None:
    """The session's place in committee mode now (module text), or None. Read from the database on every call - nothing is cached.
    `building`: only that building's cards count (the building the phone picked); None: every card, the first seat in the gate's order."""
    if not sd.module_on(conn) or not sd.switches(conn).get("gate_enabled") or device.get("state") != "active":
        return None
    waiting: Place | None = None
    doc = sd.read(conn)
    for card in cards:
        if building is not None and card["building_id"] != building:
            continue
        m = committee.live_member_of_card(conn, card["id"])
        if m is None or m["state"] != "active" or m["building_id"] != card["building_id"]:
            continue
        s = committee.seat(conn, card["id"], device["id"])
        if s is not None:
            return Place(card, m, "on", s)
        if waiting is not None or not sd.effective(conn, "committee.app", card["building_id"], doc=doc):
            continue
        if sd.effective(conn, "committee.app_devices", card["building_id"], doc=doc) == "any":
            continue  # no approval stands in the way, so something else closed the seat
        row = _request_row(conn, m["id"], device["id"])
        waiting = Place(card, m, "pending" if row is not None and row["state"] == "pending" else "ask", None)
    return waiting


def places(conn: sqlite3.Connection, device: dict[str, Any], cards: list[dict[str, Any]]) -> list[Place]:
    """Every building where this session has a committee place now (`on`, `ask` or `pending`), one place each, in the gate's order of
    the cards (building name, unit label): the choices of the phone's building picker."""
    out: list[Place] = []
    seen: set[str] = set()
    for card in cards:
        if card["building_id"] in seen:
            continue
        seen.add(card["building_id"])
        p = place(conn, device, cards, card["building_id"])
        if p is not None:
            out.append(p)
    return out


def ask_device(conn: sqlite3.Connection, p: Place, device_id: str, actor: activity.Actor) -> str:
    """The phone asks the management to approve it for committee mode: one waiting request per membership and phone (twice = once)."""
    if p.state != "ask":
        return p.state
    try:
        conn.execute("INSERT INTO tenant_committee_devices(id, member_id, device_id, state, asked_at) VALUES (?, ?, ?, 'pending', ?)",
                     (new_id(), p.member["id"], device_id, now_iso()))
    except sqlite3.IntegrityError:
        return "pending"  # a request of the same phone was written meanwhile (the live row's unique key)
    activity.record(conn, action="committee.device_asked", actor=actor, card_id=p.card["id"], unit_id=p.card["unit_id"],
                    building_id=p.member["building_id"], detail={"member": p.member["id"], "device": device_id})
    return "pending"


def own_units(conn: sqlite3.Connection, cards: list[dict[str, Any]]) -> set[str]:
    """Every unit of the session's cards (home and extra units): a member never handles an item of their own unit."""
    return {u["unit_id"] for u in gate_card_units.units_of_cards(conn, cards)}


# ---------------------------------------------------------------- inquiries to the committee

_INQ = ("SELECT i.*, c.name AS card_name, c.purged_at AS card_purged, u.label AS unit_label FROM tenant_inquiries i "
        "LEFT JOIN tenant_cards c ON c.id = i.card_id LEFT JOIN tenant_units u ON u.id = i.unit_id "
        "WHERE i.addressed_to = 'committee' AND i.building_id = ?")


def inquiry_counts(conn: sqlite3.Connection, building_id: str) -> dict[str, int]:
    """The building's committee inquiries that are not closed, and how many of them nobody opened yet."""
    r = conn.execute("SELECT COUNT(*) AS open, COALESCE(SUM(CASE WHEN state = 'new' THEN 1 ELSE 0 END), 0) AS new FROM tenant_inquiries "
                     "WHERE addressed_to = 'committee' AND building_id = ? AND state != 'closed'", (building_id,)).fetchone()
    return {"open": int(r["open"]), "new": int(r["new"])}


def inquiry_page(conn: sqlite3.Connection, building_id: str, page: int) -> list[dict[str, Any]]:
    """One page of the building's committee inquiries that are not closed: the new ones first, then the newest change."""
    rows = conn.execute(f"{_INQ} AND i.state != 'closed' ORDER BY CASE i.state WHEN 'new' THEN 0 ELSE 1 END, i.updated_at DESC, i.id DESC "
                        "LIMIT ? OFFSET ?", (building_id, PAGE, page * PAGE)).fetchall()
    return add_names(conn, [dict(r) for r in rows])


def inquiry(conn: sqlite3.Connection, building_id: str, inquiry_id: str) -> dict[str, Any] | None:
    """One committee inquiry of the building (any other id - another building's, the management's - reads as none)."""
    r = conn.execute(f"{_INQ} AND i.id = ?", (building_id, inquiry_id)).fetchone()
    return add_names(conn, [dict(r)])[0] if r else None


def mark_open(conn: sqlite3.Connection, inquiry_id: str, ref: str) -> None:
    """The first member who reads a new inquiry makes it `open` (no revision bump: opening is not an edit; the operator's own rule)."""
    conn.execute("UPDATE tenant_inquiries SET state = 'open', opened_at = ?, opened_by = ? WHERE id = ? AND state = 'new'",
                 (now_iso(), ref, inquiry_id))


def answered(conn: sqlite3.Connection, inquiry_id: str, revision: int, ref: str, at: str) -> int:
    """A member's answer was added: the operator's statement of an answer, guarded by the revision the member saw."""
    return conn.execute("UPDATE tenant_inquiries SET state = 'answered', last_user_at = ?, replies = replies + 1, updated_at = ?, "
                        "opened_at = COALESCE(opened_at, ?), opened_by = COALESCE(opened_by, ?), revision = revision + 1 "
                        "WHERE id = ? AND revision = ? AND state != 'closed'", (at, at, at, ref, inquiry_id, revision)).rowcount


def closed(conn: sqlite3.Connection, inquiry_id: str, revision: int, ref: str) -> int:
    at = now_iso()
    return conn.execute("UPDATE tenant_inquiries SET state = 'closed', closed_at = ?, closed_by = ?, updated_at = ?, revision = revision + 1 "
                        "WHERE id = ? AND revision = ? AND state != 'closed'", (at, ref, at, inquiry_id, revision)).rowcount


# ---------------------------------------------------------------- demands and "I paid" reports

def open_charges(conn: sqlite3.Connection, building_id: str) -> list[dict[str, Any]]:
    rows = conn.execute("SELECT id, title, amount_minor, currency, due_date, recurrence FROM tenant_charges WHERE building_id = ? AND state = 'open' "
                        "ORDER BY due_date DESC, created_at DESC, id LIMIT ?", (building_id, CHARGES_MAX)).fetchall()
    return [dict(r) for r in rows]


def open_charge(conn: sqlite3.Connection, building_id: str, charge_id: str) -> dict[str, Any] | None:
    r = conn.execute("SELECT id, title, amount_minor, currency, due_date, recurrence FROM tenant_charges WHERE id = ? AND building_id = ? "
                     "AND state = 'open'", (charge_id, building_id)).fetchone()
    return dict(r) if r else None


def latest_period(conn: sqlite3.Connection, charge_id: str) -> str | None:
    r = conn.execute("SELECT MAX(period) FROM tenant_charge_units WHERE charge_id = ?", (charge_id,)).fetchone()
    return r[0] if r and r[0] else None


def period_states(conn: sqlite3.Connection, charge_id: str, period: str) -> list[tuple[str, str]]:
    """(stored state, due date) of every row of one period."""
    return [(r[0], r[1]) for r in conn.execute("SELECT state, due_date FROM tenant_charge_units WHERE charge_id = ? AND period = ?",
                                               (charge_id, period))]


def reported_count(conn: sqlite3.Connection, building_id: str) -> int:
    return int(conn.execute("SELECT COUNT(*) FROM tenant_charge_units cu JOIN tenant_charges c ON c.id = cu.charge_id "
                            "WHERE c.building_id = ? AND c.state = 'open' AND cu.state = 'reported'", (building_id,)).fetchone()[0])


def row_page(conn: sqlite3.Connection, charge_id: str, period: str, page: int) -> list[dict[str, Any]]:
    """One page of a period's rows: the reported ones first, then the open ones, from the roof down. No reporter, no note: a note is a
    resident's free text (it may hold a number) and stays with the management."""
    rows = conn.execute(
        "SELECT cu.id, cu.unit_id, cu.state, cu.due_date, cu.period, cu.revision, cu.reported_at, u.label AS unit_label, "
        "(SELECT p.means FROM tenant_payment_reports p WHERE p.charge_unit_id = cu.id ORDER BY p.reported_at DESC LIMIT 1) AS reported_means "
        "FROM tenant_charge_units cu JOIN tenant_units u ON u.id = cu.unit_id JOIN floors f ON f.id = u.floor_id "
        "WHERE cu.charge_id = ? AND cu.period = ? "
        "ORDER BY CASE cu.state WHEN 'reported' THEN 0 WHEN 'unpaid' THEN 1 ELSE 2 END, f.level DESC, f.sort_order, u.sort_order, u.label, cu.id "
        "LIMIT ? OFFSET ?", (charge_id, period, PAGE, page * PAGE)).fetchall()
    return add_names(conn, [dict(r) for r in rows])


def period_rows(conn: sqlite3.Connection, charge_id: str, period: str) -> int:
    return int(conn.execute("SELECT COUNT(*) FROM tenant_charge_units WHERE charge_id = ? AND period = ?", (charge_id, period)).fetchone()[0])


def charge_row(conn: sqlite3.Connection, building_id: str, row_id: str) -> dict[str, Any] | None:
    """A row of an open demand of the building (any other id reads as none)."""
    r = conn.execute("SELECT cu.*, c.building_id, u.label AS unit_label FROM tenant_charge_units cu JOIN tenant_charges c ON c.id = cu.charge_id "
                     "JOIN tenant_units u ON u.id = cu.unit_id WHERE cu.id = ? AND c.building_id = ? AND c.state = 'open'",
                     (row_id, building_id)).fetchone()
    return add_names(conn, [dict(r)])[0] if r else None


def approve(conn: sqlite3.Connection, row_id: str, revision: int, means: str, reference: str, ref: str) -> int:
    """A reported row becomes paid by approval (the operator's statement), only from `reported` and at the revision the member saw."""
    at = now_iso()
    return conn.execute("UPDATE tenant_charge_units SET state = 'paid', paid_via = 'approval', means = ?, reference = ?, decided_by = ?, decided_at = ?, "
                        "updated_at = ?, revision = revision + 1 WHERE id = ? AND revision = ? AND state = 'reported'",
                        (means, reference, ref, at, at, row_id, revision)).rowcount


def reset(conn: sqlite3.Connection, row_id: str, revision: int, ref: str) -> int:
    """A reported row goes back to unpaid (the report was not right), only from `reported` and at the revision the member saw."""
    at = now_iso()
    return conn.execute("UPDATE tenant_charge_units SET state = 'unpaid', paid_via = NULL, means = NULL, reference = '', reported_at = NULL, "
                        "decided_by = ?, decided_at = ?, updated_at = ?, revision = revision + 1 WHERE id = ? AND revision = ? AND state = 'reported'",
                        (ref, at, at, row_id, revision)).rowcount


def row_now(conn: sqlite3.Connection, row_id: str) -> dict[str, Any] | None:
    r = conn.execute("SELECT cu.*, u.label AS unit_label FROM tenant_charge_units cu JOIN tenant_units u ON u.id = cu.unit_id WHERE cu.id = ?",
                     (row_id,)).fetchone()
    return add_names(conn, [dict(r)])[0] if r else None


# ---------------------------------------------------------------- the building message from the phone

def day_start(zone: dt.tzinfo, now: dt.datetime | None = None) -> str:
    """The UTC instant of the site's last local midnight, in the messages' own stamp format (the day's cap counts from it)."""
    local = (now or dt.datetime.now(dt.timezone.utc)).astimezone(zone)
    start = local.replace(hour=0, minute=0, second=0, microsecond=0)
    return start.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def sent_today(conn: sqlite3.Connection, building_id: str, since: str) -> int:
    """The building's messages sent from a committee phone since `since` (every member's: the cap is the building's)."""
    return int(conn.execute("SELECT COUNT(*) FROM tenant_messages WHERE building_id = ? AND author_kind = 'committee' AND author_id LIKE 'member:%' "
                            "AND created_at >= ?", (building_id, since)).fetchone()[0])


def phone_messages(conn: sqlite3.Connection, building_id: str) -> list[dict[str, Any]]:
    rows = conn.execute("SELECT id, title, state, people, in_app, by_whatsapp, author_id, created_at FROM tenant_messages "
                        "WHERE building_id = ? AND author_kind = 'committee' AND author_id LIKE 'member:%' AND state != 'draft' "
                        "ORDER BY rowid DESC LIMIT ?", (building_id, MESSAGES_SHOWN)).fetchall()
    return [dict(r) for r in rows]


def limited_today(conn: sqlite3.Connection, building_id: str, kind: str, since: str) -> bool:
    """Whether the building already has its `committee.limited` row of this kind today (one row per window and kind)."""
    return conn.execute("SELECT 1 FROM tenant_activity WHERE action = 'committee.limited' AND building_id = ? AND at >= ? "
                        "AND json_extract(detail_json, '$.kind') = ? LIMIT 1", (building_id, since, kind)).fetchone() is not None
