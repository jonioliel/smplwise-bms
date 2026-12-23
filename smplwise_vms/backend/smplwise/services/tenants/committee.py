"""TENANTS-COMMITTEE-SCREEN-2740: explicit committee membership and the approval of a phone for committee mode (design
docs/changes/CR-TENANTS-1B-2740.md sections 2, 4, 6 and 7; the screen: routers/tenants_committee.py, frontend src/tenants/tenants-committee.ts).

A LABEL IS NOT AUTHORITY. A card's role (`committee`, `committee_chair`, `committee_treasurer`) is a label for the residents' list and grants
nothing. Committee mode needs a membership that a manager enabled for the card on the "committee and permissions" screen (one live
membership per card, for a card of the same building), and - while `committee.app_devices` is `approved` - a paired phone of the card's
own number that a manager approved for committee mode. Nothing is backfilled: after the upgrade no card is a member.

THE SEAT. `seat(conn, card_id, device_id)` answers, on every call and from the database alone, whether this phone acts for this card in
committee mode now: the module and the gate on, `committee.app` on for the card's building, an active membership, the phone active and
of the card's number, and its approval (unless `committee.app_devices` is `any`). It is the one gate of row MODE's routes; nothing is
cached, so a suspended membership, a revoked phone or `committee.app` switched off closes the seat on the next request.

THE CARD'S LIFE. A card hook (registry.card_event, the same transaction as the card's change): a new number revokes the membership's
phone approvals and suspends the membership (security review F5 F3: a new number may be another person, and with
`committee.app_devices` = `any` no approval would stand between a card editor and the seat - a manager resumes it); a move or a removal
ends the membership (`moved`, `card_removed`) and revokes its phones. A floor moved to another building ends the memberships of its
cards (`floor_moved`, called by services/floor_move.apply - F4). Two triggers of migration 0256 cover the rest whatever path writes: a
phone that ends loses its approval (the device-end hook writes its committee log row - F5), and the purge of a card deletes its
memberships. A restore suspends every live membership (`after_restore`, called by backup_lists.after_restore - F1).

LOGS. Every change writes a content-free activity row (`committee.*`, never a name or a number) and, for the audited words, the audit row
(activity.AUDITED_ACTIONS). This module stays inside the gate's import allow-list (no rbac, no routers): row MODE's gate modules read
`seat` and `capacity_can` from here."""
from __future__ import annotations

import json
import sqlite3
from dataclasses import dataclass, field
from typing import Any, Callable

from ...db import new_id, now_iso
from ...i18n import Msg, register, t
from . import activity, gate_devices, registry
from . import gate_privacy_data as pd
from . import settings_doc as sd
from .gate_unit_names import unit_names

CAPACITIES: tuple[str, ...] = ("chair", "treasurer", "member")  # the screen's order
STATES: tuple[str, ...] = ("active", "suspended", "ended")
LIVE: tuple[str, ...] = ("active", "suspended")
END_REASONS: tuple[str, ...] = ("management", "card_removed", "moved")
DEVICE_STATES: tuple[str, ...] = ("pending", "approved", "revoked")
DEVICE_END_REASONS: tuple[str, ...] = ("management", "member_ended", "number_changed", "device_ended")
ACTIVITY_PAGE_MAX = 50
# the keys the screen shows in "what the committee may do" (the existing committee keys, then this row's; the door row is shown locked)
SCREEN_KEYS: tuple[str, ...] = (
    "committee.app", "committee.app_devices", "committee.app_messages_per_day", "committee.app_links", "committee.messages", "committee.payments",
    "committee.phones",
    "committee.file", "committee.schedules", "committee.schedules_by", "committee.schedules_devices", "committee.schedules_per_day",
    "committee.undo_hours", "phase1b.door",
)
LOCKED_KEYS: frozenset[str] = frozenset({"phase1b.door"})  # never changed from this screen (door access is not a committee power)

TEXTS: dict[str, tuple[str, str]] = {
    "exists": ("לכרטיס הזה כבר יש חברות פעילה בוועד.", "This card already has a live committee membership."),
    "moved": ("החברות השתנתה בינתיים. רעננו ונסו שוב.", "The membership changed meanwhile. Refresh and try again."),
    "ended": ("החברות הזאת הסתיימה. אפשר להוסיף את הכרטיס מחדש.", "This membership has ended. You can add the card again."),
    "not_found": ("הפריט לא נמצא.", "The item was not found."),
}
register("tenants_committee", TEXTS)


def text(name: str) -> Msg:
    return t(f"tenants_committee.{name}")


class CommitteeError(Exception):
    """A refusal with an HTTP status and a stable code (404 = not found: the router answers its uniform not-found)."""

    def __init__(self, status: int, code: str):
        super().__init__(code)
        self.status = status
        self.code = code


_NOT_FOUND = CommitteeError(404, "not_found")


def _nf() -> CommitteeError:
    return CommitteeError(_NOT_FOUND.status, _NOT_FOUND.code)


# ---------------------------------------------------------------- reading

_CARD_SQL = ("SELECT c.id, c.name, c.role, c.unit_id, c.phone_key, c.removed_at, c.purged_at, u.label AS unit_label, f.building_id "
             "FROM tenant_cards c JOIN tenant_units u ON u.id = c.unit_id JOIN floors f ON f.id = u.floor_id WHERE c.id = ?")


def _live_card(conn: sqlite3.Connection, card_id: str) -> dict[str, Any] | None:
    row = conn.execute(_CARD_SQL, (card_id,)).fetchone()
    if row is None or row["removed_at"] or row["purged_at"]:
        return None
    return dict(row)


def get_member(conn: sqlite3.Connection, member_id: str) -> dict[str, Any] | None:
    row = conn.execute("SELECT * FROM tenant_committee_members WHERE id = ?", (member_id,)).fetchone()
    return dict(row) if row else None


def live_member_of_card(conn: sqlite3.Connection, card_id: str) -> dict[str, Any] | None:
    row = conn.execute("SELECT * FROM tenant_committee_members WHERE card_id = ? AND state != 'ended'", (card_id,)).fetchone()
    return dict(row) if row else None


def _device_rows(conn: sqlite3.Connection, member_ids: list[str]) -> dict[str, dict[str, str]]:
    """{member id: {device id: pending | approved}} of the live approval rows."""
    out: dict[str, dict[str, str]] = {}
    if not member_ids:
        return out
    marks = ",".join("?" * len(member_ids))
    for r in conn.execute(f"SELECT member_id, device_id, state FROM tenant_committee_devices WHERE member_id IN ({marks}) AND state != 'revoked'",
                          member_ids):
        out.setdefault(r["member_id"], {})[r["device_id"]] = r["state"]
    return out


def _phones(conn: sqlite3.Connection, phone_key: str) -> list[dict[str, Any]]:
    if not phone_key:
        return []
    rows = conn.execute("SELECT * FROM tenant_devices WHERE phone_key = ? AND state IN (?, ?) ORDER BY paired_at, id",
                        (phone_key, *gate_devices.LIVE_STATES)).fetchall()
    return [dict(r) for r in rows]


def _member_view(conn: sqlite3.Connection, m: dict[str, Any], approvals: dict[str, str]) -> dict[str, Any]:
    card = conn.execute(_CARD_SQL, (m["card_id"],)).fetchone()
    card = dict(card) if card else {}
    devices = []
    for d in _phones(conn, card.get("phone_key") or "") if m["state"] != "ended" else []:
        devices.append({"id": d["id"], "kind": gate_devices.rules_kind(d), "label": d.get("label") or "", "state": d["state"],
                        "paired_at": d.get("paired_at"), "last_seen_at": d.get("last_seen_at"),
                        "committee": approvals.get(d["id"], "none")})
    return {"id": m["id"], "card_id": m["card_id"], "building_id": m["building_id"], "name": card.get("name") or "",
            "role": card.get("role") or "", "unit_label": card.get("unit_label") or "",
            "unit_name": unit_names(conn, [card.get("unit_id")]).get(card.get("unit_id") or ""), "capacity": m["capacity"], "state": m["state"],
            "started_at": m["started_at"], "ended_at": m["ended_at"], "ended_reason": m["ended_reason"], "revision": m["revision"],
            "devices": devices}


def member_view(conn: sqlite3.Connection, member_id: str) -> dict[str, Any]:
    m = get_member(conn, member_id)
    if m is None:
        raise _nf()
    return _member_view(conn, m, _device_rows(conn, [m["id"]]).get(m["id"], {}))


def members(conn: sqlite3.Connection, building_id: str) -> list[dict[str, Any]]:
    """The live memberships of a building (ended ones are history: the activity list keeps them): active first, then by capacity and
    name."""
    rows = [dict(r) for r in conn.execute("SELECT * FROM tenant_committee_members WHERE building_id = ? AND state != 'ended'", (building_id,))]
    approvals = _device_rows(conn, [r["id"] for r in rows])
    out = [_member_view(conn, r, approvals.get(r["id"], {})) for r in rows]
    out.sort(key=lambda m: (LIVE.index(m["state"]), CAPACITIES.index(m["capacity"]), m["name"], m["id"]))
    return out


def counts(listed: list[dict[str, Any]]) -> dict[str, int]:
    return {"members": sum(1 for m in listed if m["state"] == "active"), "suspended": sum(1 for m in listed if m["state"] == "suspended"),
            "approved": sum(1 for m in listed for d in m["devices"] if d["committee"] == "approved"),
            "pending": sum(1 for m in listed for d in m["devices"] if d["committee"] == "pending")}


# ---------------------------------------------------------------- what a capacity may do, and the seat

def capacity_can(capacity: str, value: Callable[[str], Any]) -> dict[str, bool]:
    """What a member of this capacity may do in committee mode under the building's settings (`value(key)` = the effective value).
    Inquiries to the committee: every member. Payments ("I paid" approvals): by `committee.payments`. Messages: `committee.messages`.
    Schedules: `committee.schedules` not off, and the chair - or every member when `committee.schedules_by` is `committee`."""
    mode = value("committee.payments")
    payments = mode == "committee" or (mode == "chair_treasurer" and capacity in ("chair", "treasurer"))
    schedules = value("committee.schedules") != "off" and (capacity == "chair" or value("committee.schedules_by") == "committee")
    return {"inquiries": True, "messages": bool(value("committee.messages")), "payments": bool(payments), "schedules": bool(schedules)}


@dataclass(frozen=True)
class Seat:
    member_id: str
    card_id: str
    building_id: str
    capacity: str
    device_id: str
    can: dict[str, bool] = field(compare=False)


def seat(conn: sqlite3.Connection, card_id: str, device_id: str) -> Seat | None:
    """This phone acting for this card in committee mode now, or None (see the module's text). Read fresh on every call."""
    if not sd.module_on(conn) or not sd.switches(conn).get("gate_enabled"):
        return None
    card = _live_card(conn, card_id)
    if card is None or not card["phone_key"]:
        return None
    doc = sd.read(conn)
    building = card["building_id"]
    if not sd.effective(conn, "committee.app", building, doc=doc):
        return None
    m = live_member_of_card(conn, card_id)
    if m is None or m["state"] != "active" or m["building_id"] != building:
        return None
    device = gate_devices.get(conn, device_id)
    if device is None or device["state"] != "active" or device["phone_key"] != card["phone_key"]:
        return None
    if sd.effective(conn, "committee.app_devices", building, doc=doc) != "any":
        ok = conn.execute("SELECT 1 FROM tenant_committee_devices WHERE member_id = ? AND device_id = ? AND state = 'approved'",
                          (m["id"], device_id)).fetchone()
        if ok is None:
            return None
    can = capacity_can(m["capacity"], lambda k: sd.effective(conn, k, building, doc=doc))
    return Seat(m["id"], card_id, building, m["capacity"], device_id, can)


# ---------------------------------------------------------------- writing

def _record(conn: sqlite3.Connection, action: str, actor: activity.Actor, m: dict[str, Any], unit_id: str | None, **detail: Any) -> None:
    activity.record(conn, action=action, actor=actor, card_id=m["card_id"], unit_id=unit_id, building_id=m["building_id"],
                    detail={"member": m["id"], **detail})


def _unit_of(conn: sqlite3.Connection, card_id: str) -> str | None:
    row = conn.execute("SELECT unit_id FROM tenant_cards WHERE id = ?", (card_id,)).fetchone()
    return row["unit_id"] if row else None


def check_add(conn: sqlite3.Connection, building_id: str, card_id: str) -> dict[str, Any]:
    """The refusals of `add` that write nothing: 404 when the card is not a live card of this building, 409 when it already has a live
    membership. Returns the card. The screen's route asks them before the step-up gate (TENANTS-COMMITTEE-STEPUP-2740, review of F6 S2:
    a request refused anyway never spends a one-request proof); `add` asks them again in the same transaction."""
    card = _live_card(conn, card_id)
    if card is None or card["building_id"] != building_id:
        raise _nf()
    if live_member_of_card(conn, card_id) is not None:
        raise CommitteeError(409, "tenants_committee_member_exists")
    return card


def add(conn: sqlite3.Connection, *, building_id: str, card_id: str, capacity: str, actor: activity.Actor) -> dict[str, Any]:
    """Enable a membership for a live card of this building (404 otherwise; 409 when the card already has a live one)."""
    if capacity not in CAPACITIES:
        raise ValueError("capacity")
    card = check_add(conn, building_id, card_id)
    now = now_iso()
    m = {"id": new_id(), "card_id": card_id, "building_id": building_id, "capacity": capacity, "state": "active", "started_by": actor.ref or actor.kind,
         "started_at": now, "updated_at": now, "revision": 1}
    try:
        conn.execute("INSERT INTO tenant_committee_members(id, card_id, building_id, capacity, state, started_by, started_at, updated_at, revision) "
                     "VALUES (:id, :card_id, :building_id, :capacity, :state, :started_by, :started_at, :updated_at, :revision)", m)
    except sqlite3.IntegrityError as e:
        raise CommitteeError(409, "tenants_committee_member_exists") from e
    _record(conn, "committee.member_added", actor, m, card["unit_id"], capacity=capacity)
    return member_view(conn, m["id"])


def _checked(conn: sqlite3.Connection, member_id: str, revision: int) -> dict[str, Any]:
    m = get_member(conn, member_id)
    if m is None:
        raise _nf()
    if m["state"] == "ended":
        raise CommitteeError(409, "tenants_committee_member_ended")
    if m["revision"] != revision:
        raise CommitteeError(409, "tenants_committee_member_moved")
    return m


def check_live(conn: sqlite3.Connection, member_id: str, revision: int) -> dict[str, Any]:
    """The refusals of `change` and `end` that write nothing - 404 unknown, 409 ended, 409 moved (a stale revision) - and the row as it
    is. The screen's route asks them before the step-up gate (TENANTS-COMMITTEE-STEPUP-2740, review of F6 S2)."""
    return _checked(conn, member_id, revision)


def change(conn: sqlite3.Connection, member_id: str, revision: int, *, actor: activity.Actor, state: str | None = None,
           capacity: str | None = None) -> dict[str, Any]:
    """Suspend, resume or change the capacity of a live membership (the row's revision; 409 when it moved or ended)."""
    if state is not None and state not in LIVE:
        raise ValueError("state")
    if capacity is not None and capacity not in CAPACITIES:
        raise ValueError("capacity")
    m = _checked(conn, member_id, revision)
    detail: dict[str, Any] = {}
    if state is not None and state != m["state"]:
        detail["state"] = {"from": m["state"], "to": state}
    if capacity is not None and capacity != m["capacity"]:
        detail["capacity"] = {"from": m["capacity"], "to": capacity}
    if not detail:
        return member_view(conn, member_id)
    cur = conn.execute("UPDATE tenant_committee_members SET state = ?, capacity = ?, updated_at = ?, revision = revision + 1 "
                       "WHERE id = ? AND revision = ? AND state != 'ended'",
                       (state or m["state"], capacity or m["capacity"], now_iso(), member_id, revision))
    if cur.rowcount != 1:
        raise CommitteeError(409, "tenants_committee_member_moved")
    _record(conn, "committee.member_changed", actor, m, _unit_of(conn, m["card_id"]), **detail)
    return member_view(conn, member_id)


def _revoke_all(conn: sqlite3.Connection, m: dict[str, Any], reason: str, actor: activity.Actor) -> int:
    rows = conn.execute("SELECT id, device_id FROM tenant_committee_devices WHERE member_id = ? AND state != 'revoked'", (m["id"],)).fetchall()
    for r in rows:
        conn.execute("UPDATE tenant_committee_devices SET state = 'revoked', ended_reason = ?, decided_by = ?, decided_at = ?, revision = revision + 1 "
                     "WHERE id = ?", (reason, actor.ref or actor.kind, now_iso(), r["id"]))
        _record(conn, "committee.device_revoked", actor, m, _unit_of(conn, m["card_id"]), device=r["device_id"], reason=reason)
    return len(rows)


def _suspend(conn: sqlite3.Connection, m: dict[str, Any], reason: str, actor: activity.Actor) -> bool:
    """Suspend an active membership by the system (a number change, a restore) with its log row; False when it was not active."""
    cur = conn.execute("UPDATE tenant_committee_members SET state = 'suspended', updated_at = ?, revision = revision + 1 WHERE id = ? AND state = 'active'",
                       (now_iso(), m["id"]))
    if cur.rowcount != 1:
        return False
    _record(conn, "committee.member_changed", actor, m, _unit_of(conn, m["card_id"]), state={"from": "active", "to": "suspended"}, reason=reason)
    return True


def _end_member(conn: sqlite3.Connection, m: dict[str, Any], reason: str, actor: activity.Actor) -> None:
    if reason not in END_REASONS:
        raise ValueError("reason")
    conn.execute("UPDATE tenant_committee_members SET state = 'ended', ended_at = ?, ended_by = ?, ended_reason = ?, updated_at = ?, "
                 "revision = revision + 1 WHERE id = ?", (now_iso(), actor.ref or actor.kind, reason, now_iso(), m["id"]))
    _revoke_all(conn, m, "member_ended", actor)
    _record(conn, "committee.member_ended", actor, m, _unit_of(conn, m["card_id"]), reason=reason)


def end(conn: sqlite3.Connection, member_id: str, revision: int, *, actor: activity.Actor) -> dict[str, Any]:
    """End a live membership (it never comes back: a new one is a new row); its phone approvals are revoked with it."""
    m = _checked(conn, member_id, revision)
    _end_member(conn, m, "management", actor)
    return member_view(conn, member_id)


def _approval(conn: sqlite3.Connection, member_id: str, device_id: str) -> tuple[dict[str, Any], dict[str, Any], dict[str, Any], Any]:
    m = get_member(conn, member_id)
    if m is None or m["state"] == "ended":
        raise _nf()
    card = _live_card(conn, m["card_id"])
    device = gate_devices.get(conn, device_id)
    if card is None or device is None or device["state"] != "active" or not card["phone_key"] or device["phone_key"] != card["phone_key"]:
        raise _nf()
    row = conn.execute("SELECT id, state FROM tenant_committee_devices WHERE member_id = ? AND device_id = ? AND state != 'revoked'",
                       (member_id, device_id)).fetchone()
    return m, card, device, row


def check_approve(conn: sqlite3.Connection, member_id: str, device_id: str) -> bool:
    """The refusals of `approve_device` that write nothing - 404 when the membership is unknown or ended, or the phone is not an active
    paired phone of the member card's own number - and whether the phone is approved already (approving it again writes nothing).
    The screen's route asks them before the step-up gate (TENANTS-COMMITTEE-STEPUP-2740, re-check of F6 RS1); `approve_device` asks
    them again in the same transaction."""
    row = _approval(conn, member_id, device_id)[3]
    return row is not None and row["state"] == "approved"


def approve_device(conn: sqlite3.Connection, member_id: str, device_id: str, *, actor: activity.Actor) -> dict[str, Any]:
    """Approve an active paired phone of the member card's own number for committee mode (404 for any other phone). Twice = once."""
    m, card, device, row = _approval(conn, member_id, device_id)
    if row is not None and row["state"] == "approved":
        return member_view(conn, member_id)
    now = now_iso()
    if row is not None:
        conn.execute("UPDATE tenant_committee_devices SET state = 'approved', decided_by = ?, decided_at = ?, revision = revision + 1 WHERE id = ?",
                     (actor.ref or actor.kind, now, row["id"]))
    else:
        conn.execute("INSERT INTO tenant_committee_devices(id, member_id, device_id, state, decided_by, decided_at) VALUES (?, ?, ?, 'approved', ?, ?)",
                     (new_id(), member_id, device_id, actor.ref or actor.kind, now))
    _record(conn, "committee.device_approved", actor, m, card["unit_id"], device=device_id, kind=gate_devices.rules_kind(device))
    return member_view(conn, member_id)


def revoke_device(conn: sqlite3.Connection, member_id: str, device_id: str, *, actor: activity.Actor) -> dict[str, Any]:
    """Revoke a phone's approval (or its waiting request) for committee mode (404 when there is none). The phone stays paired."""
    m = get_member(conn, member_id)
    if m is None:
        raise _nf()
    row = conn.execute("SELECT id FROM tenant_committee_devices WHERE member_id = ? AND device_id = ? AND state != 'revoked'",
                       (member_id, device_id)).fetchone()
    if row is None:
        raise _nf()
    conn.execute("UPDATE tenant_committee_devices SET state = 'revoked', ended_reason = 'management', decided_by = ?, decided_at = ?, "
                 "revision = revision + 1 WHERE id = ?", (actor.ref or actor.kind, now_iso(), row["id"]))
    _record(conn, "committee.device_revoked", actor, m, _unit_of(conn, m["card_id"]), device=device_id, reason="management")
    return member_view(conn, member_id)


# ---------------------------------------------------------------- "recently done"

def activity_page(conn: sqlite3.Connection, building_id: str, offset: int, limit: int) -> dict[str, Any]:
    """The building's committee rows, newest first: the words, who acted (a staff member's display name, else the kind), the card's
    name (empty once purged) and the closed detail words - never a number or a text."""
    limit = max(1, min(int(limit), ACTIVITY_PAGE_MAX))
    offset = max(0, int(offset))
    where = "a.building_id = ? AND a.action LIKE 'committee.%'"
    total = int(conn.execute(f"SELECT COUNT(*) FROM tenant_activity a WHERE {where}", (building_id,)).fetchone()[0])
    rows = conn.execute(
        f"SELECT a.id, a.at, a.action, a.actor_kind, a.actor_ref, a.card_id, a.detail_json, c.name AS card_name, c.purged_at AS card_purged, "
        f"us.display_name AS actor_display, us.username AS actor_username, us.purged_at AS actor_purged "
        f"FROM tenant_activity a LEFT JOIN tenant_cards c ON c.id = a.card_id "
        f"LEFT JOIN users us ON a.actor_kind = 'user' AND us.id = a.actor_ref "
        f"WHERE {where} ORDER BY a.id DESC LIMIT ? OFFSET ?", (building_id, limit, offset)).fetchall()
    out = []
    for r in rows:
        name = ""
        if r["actor_kind"] == "user" and not r["actor_purged"]:
            name = r["actor_display"] or r["actor_username"] or ""
        try:
            detail = json.loads(r["detail_json"] or "{}")
        except ValueError:
            detail = {}
        card = {"id": r["card_id"], "name": "" if r["card_purged"] else (r["card_name"] or "")} if r["card_id"] else None
        out.append({"id": int(r["id"]), "at": r["at"], "action": r["action"], "actor": {"kind": r["actor_kind"], "name": name}, "card": card,
                    "detail": {k: v for k, v in detail.items() if isinstance(v, (str, int, bool, dict)) and k != "member"}})
    return {"total": total, "offset": offset, "limit": limit, "rows": out}


# ---------------------------------------------------------------- the card hook (registry.card_event, the card's own transaction)

def card_hook(conn: sqlite3.Connection, event: str, before: dict[str, Any], after: dict[str, Any] | None) -> None:
    """A new number revokes the phones of the card's membership and suspends it (F3); a move or a removal ends the membership."""
    card_id = (before or {}).get("id")
    if not card_id:
        return
    m = live_member_of_card(conn, card_id)
    if m is None:
        return
    actor = activity.Actor("system", f"card.{event}"[:40])
    if event == "phone_changed":
        if after is not None and after.get("phone_key") == before.get("phone_key"):
            return
        _revoke_all(conn, m, "number_changed", actor)
        _suspend(conn, m, "number_changed", actor)
    elif event == "moved":
        _end_member(conn, m, "moved", actor)
    elif event == "removed":
        _end_member(conn, m, "card_removed", actor)


# ---------------------------------------------------------------- a phone that ends, a floor that moves, a restore (security review F5)

def _has_tables(conn: sqlite3.Connection) -> bool:
    return conn.execute("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'tenant_committee_devices'").fetchone() is not None


def device_end_hook(conn: sqlite3.Connection, device: dict[str, Any], actor: activity.Actor) -> None:
    """registry.device_ended (gate_devices, the transaction that ended the phone): the trigger of migration 0256 revoked the phone's
    committee approvals (`device_ended`); this writes their committee log rows (activity and audit - F5). A phone ends once, so every
    such row of this phone belongs to this end."""
    if not _has_tables(conn):
        return
    rows = conn.execute("SELECT member_id FROM tenant_committee_devices WHERE device_id = ? AND state = 'revoked' AND ended_reason = 'device_ended' "
                        "ORDER BY id", (device["id"],)).fetchall()
    for r in rows:
        m = get_member(conn, r["member_id"])
        if m is not None:
            _record(conn, "committee.device_revoked", actor, m, _unit_of(conn, m["card_id"]), device=device["id"], reason="device_ended")


def floor_moved(conn: sqlite3.Connection, floor_id: str, building_id: str) -> int:
    """services/floor_move.apply (the move's transaction): the floor's cards are now in `building_id`; a live membership of one of them
    belongs to the building it was enabled for, so it ends (`moved`) with its phone approvals (F4). Returns how many ended."""
    if not _has_tables(conn):
        return 0
    rows = conn.execute("SELECT m.* FROM tenant_committee_members m JOIN tenant_cards c ON c.id = m.card_id JOIN tenant_units u ON u.id = c.unit_id "
                        "WHERE u.floor_id = ? AND m.state != 'ended' AND m.building_id != ? ORDER BY m.started_at, m.id", (floor_id, building_id)).fetchall()
    actor = activity.Actor("system", "floor.move")
    for r in rows:
        _end_member(conn, dict(r), "moved", actor)
    return len(rows)


def after_restore(conn: sqlite3.Connection) -> dict[str, int]:
    """backup_lists.after_restore (the restore's transaction; the approvals are already deleted): the archive may be older than the last
    change of a membership (an end, a suspension) and brings `committee.app` back with the settings, so no membership comes back live
    by itself (F1): one whose card is no longer live ends (`card_removed`), one whose card is now in another building ends (`moved`),
    every other active one is suspended - a manager resumes it. Each with its log row. Returns {suspended, ended}."""
    out = {"suspended": 0, "ended": 0}
    if not _has_tables(conn):
        return out
    actor = activity.Actor("system", "restore")
    for r in conn.execute("SELECT * FROM tenant_committee_members WHERE state != 'ended' ORDER BY started_at, id").fetchall():
        m = dict(r)
        card = _live_card(conn, m["card_id"])
        if card is None or card["building_id"] != m["building_id"]:
            _end_member(conn, m, "card_removed" if card is None else "moved", actor)
            out["ended"] += 1
        elif _suspend(conn, m, "restore", actor):
            out["suspended"] += 1
    return out


# ---------------------------------------------------------------- the person's copy (gate_privacy_data.register_part)

def _copy_rows(conn: sqlite3.Connection, cards: list[dict[str, Any]]) -> list[dict[str, Any]]:
    ids = [c["id"] for c in cards]
    if not ids:
        return []
    marks = ",".join("?" * len(ids))
    cols = ", ".join(pd.EXPORT_COLUMNS["tenant_committee_members"])
    out = []
    for r in conn.execute(f"SELECT id, {cols} FROM tenant_committee_members WHERE card_id IN ({marks}) ORDER BY started_at, id", ids).fetchall():
        row = {k: r[k] for k in pd.EXPORT_COLUMNS["tenant_committee_members"]}
        dcols = ", ".join(pd.EXPORT_COLUMNS["tenant_committee_devices"])
        row["phones"] = [dict(d) for d in conn.execute(f"SELECT {dcols} FROM tenant_committee_devices WHERE member_id = ? ORDER BY decided_at, id",
                                                       (r["id"],)).fetchall()]
        out.append(row)
    return out


COPY_PART = pd.CopyPart("committee", "tenant_committee_members", pd.EXPORT_COLUMNS["tenant_committee_members"], _copy_rows,
                        (("phones", "tenant_committee_devices"),))


def register() -> None:
    registry.register_card_hook(card_hook)
    registry.register_device_end_hook(device_end_hook)
    if pd.SECTION_TABLES.get("committee") is None:
        pd.register_part(COPY_PART)


register()
