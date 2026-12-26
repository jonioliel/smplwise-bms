"""TENANTS-PRIVACY-2690: what a copy of "everything about me" may hold, how it is built, and the store of privacy requests - shared by
the residents' gate (services/tenants/gate_privacy.py) and the operator side (services/tenants/privacy.py). Named `gate_*` because a
gate module may import only gate modules and a short list (tests/test_tenants_gate_attacks_2690.py); nothing here reaches the operator
identity. Design: docs/changes/CR-TENANTS-2690.md sections 5.7 and 13 "Privacy"; docs/security/TENANTS_RESIDENT_GATE.md section 11.

THE ALLOW-LIST. `EXPORT_COLUMNS[table]` names the columns a copy may carry; `EXCLUDED_COLUMNS[table]` names the rest, each excluded on
purpose; `NOT_ABOUT_A_PERSON` lists the tables a copy never reads. Every column of every table of the module is in exactly one of
them - a repository test fails on a new table or column without a decision, so a later row decides in this file before its data can
leave. `NEVER_IN_A_COPY` (hashes, keys, credentials, the management's internal note, who handled what) can never be put on the list;
`OWN_TEXT` names the few columns of one table that share such a name and are the person's own words (RELEASE-2690-TRAIN: the note a
resident wrote with "I paid", row TENANTS-ANSWERS-B-2690 - the lead's decision: in "my data" with the report).

THE COPY. `build_copy(conn, cards)` builds the copy of the given cards of ONE person (the caller decides whose cards: the gate from
the session, the operator from the request's card): their cards and apartment, their consent history, the messages they received with
their read marks, their inquiries with the conversation and the photos' sizes, their apartment's payment rows and their own reports,
the phones paired for their number, the activity rows about them (without who acted), the app-link sends and the privacy requests.
Every section is selected column by column from the allow-list, and every row is checked again before the copy is returned: a key
outside the section's allow-list raises `ExportLeak`, and nothing leaves. A later row adds a section with `register_part(CopyPart(...))`
after it put its table's columns on the lists here. The apartment's payment rows start at the card's move-in month (the residents'
payments tab's own rule, `gate_payments.first_period`) and never carry the treasurer's means, reference or decision.

A COPY AFTER A NUMBER CHANGE (TENANTS-NUMBER-CHANGE-HISTORY-2730). The copy of a request asked in the watch week after the
management wrote a new number on the card (gate_number_watch.copy_from: not confirmed as the same person) holds what was recorded on
that card since the change: `build_copy(..., limited_from={card id: time})`. Each section says how (`CopyPart.limit`): the rows dated
before the time are left out (the inquiries, the messages received, the consent answers, the payment reports, the activity rows, the
link sends, the privacy requests), the card keeps what the app shows the new number anyway (name, apartment, the new number) without
the earlier marketing answer and link sends, and the apartment's payment rows, the extra units and the number's own phones stay; a
section registered without a rule is left out whole (fails closed). The copy names the times in `limited_from` (the page says so).
TENANTS-NUMBER-CHANGE-CLOCK-2750: a limit receives the change as a `gate_number_watch.Cut` (its time `at` and the card's order stamp);
the inquiries, payment reports and privacy requests decide the change's own second by their rows' order stamps (read under the private
key `ORDER_KEY`, removed before the allow-list check - a stamp never leaves); in the sections without stamps (messages, link sends, the
card's marketing answer and link send) a row of the change's own second counts as before it (review F4: its order is not known).

WHAT THE MANAGEMENT MAY SEE. The resident's own copy (the app) holds every section. The management's hand-over is built with
`withheld`: the parts the caller may not see on the card's building (`WITHHOLD`: the full number, each inbox, the payments, the read
marks) are left out, and the copy names them in `omitted` (the operator route decides them from the caller's permissions).

THE REQUESTS. A resident asks for a copy or for erasure (`kind` copy | erase) in the app, or the management records the request for
them. One open request per card and kind (`ask` returns the open one). The management handles it on the operator side: a copy becomes
`ready` for `COPY_READY_DAYS` (the resident downloads it in the app; the management may hand it over), an erasure is done or declined.

The WhatsApp consent notice: `NOTICE_VERSION` is the version of the consent text the residents' page shows (the home card of the
question, src/resident/section-home.ts). A change of that text bumps it here; `POST /r/api/consent` stores it with every answer."""
from __future__ import annotations

import datetime as dt
import json
import sqlite3
from collections.abc import Mapping
from dataclasses import dataclass, field
from typing import Any, Callable

from ...db import new_id, now_iso
from . import activity, gate_number_watch
from .gate_document_store import COUNTED
from .gate_unit_names import UnitNames, names

NOTICE_VERSION = "wa-consent-2026-12"

KINDS: tuple[str, ...] = ("copy", "erase")
STATES: tuple[str, ...] = ("open", "ready", "done", "declined", "withdrawn")
OPEN_STATES: tuple[str, ...] = ("open", "ready")
VIA: tuple[str, ...] = ("app", "management")
# TENANTS-PRIVACY-ON-BEHALF (review M2): how a request the management records on the resident's behalf reached it
CHANNELS: tuple[str, ...] = ("in_person", "phone", "written")
# TENANTS-PRIVACY-ON-BEHALF (owner M1, re-review L1/L2/M2): how the resident was told of a request recorded on their behalf ('' = a
# request from the app): `page` = posted on the residents' page; the WhatsApp notice queued / sent / failed / limited (held by the
# one-a-day limit); `page_` + the WhatsApp state when both. Why a request was withdrawn (migration 0253)
NOTICES: tuple[str, ...] = ("", "page", "whatsapp_queued", "whatsapp_sent", "whatsapp_failed", "whatsapp_limited", "page_whatsapp_queued",
                            "page_whatsapp_sent", "page_whatsapp_failed", "page_whatsapp_limited", "none", "off")
WITHDRAWN_WHY: tuple[str, ...] = ("number_changed", "card_purged", "not_requested")
DECLINE_REASONS: tuple[str, ...] = ("not_verified", "records_kept", "duplicate", "other")
# parts of a copy the management's hand-over leaves out when the caller may not see them (closed words; the copy lists the ones left out)
WITHHOLD: tuple[str, ...] = ("inquiries_committee", "inquiries_management", "messages", "payments", "phone")
COPY_READY_DAYS = 7
LIST_MAX = 20  # the resident's own list of requests in the app

# ---------------------------------------------------------------- the allow-list (every column of every table has a decision)

EXPORT_COLUMNS: dict[str, tuple[str, ...]] = {
    "tenant_cards": ("name", "role", "phone", "phone_confirmed_at", "wa_consent", "wa_consent_at", "wa_consent_via", "wa_consent_notice",
                     "marketing_consent", "marketing_consent_at", "lives_from", "lives_until", "lang", "link_sent_at", "link_sent_count",
                     "created_at", "updated_at", "removed_at",
                     # TENANTS-PRIVACY-PHONE-SWAP-2730: when the management last wrote the card's number, and when another manager
                     # confirmed it is the same person - the dates are the person's; who did either is never in a copy
                     "phone_changed_at", "same_person_at"),
    "tenant_units": ("label", "kind", "entrance", "area_centi", "type_key"),  # TENANTS-PAY-BY-SIZE-2730: the apartment's area; UNIT-TYPES-2780: `type_key` leaves as the type's name
    "tenant_activity": ("at", "action", "actor_kind"),
    "tenant_devices": ("kind", "label", "state", "ended_reason", "paired_at", "last_seen_at", "ended_at", "app_version"),
    "tenant_messages": ("title", "body", "urgency", "state", "sent_at", "withdrawn_at"),
    "tenant_message_recipients": ("reach", "app_seen_at", "read_at", "wa_state", "wa_at", "reminders"),
    "tenant_inquiries": ("addressed_to", "subject", "state", "created_at", "closed_at", "ticket_number"),
    "tenant_inquiry_messages": ("author_kind", "body", "created_at"),
    "tenant_inquiry_files": ("bytes", "width", "height", "created_at"),
    "tenant_charges": ("title", "amount_minor", "currency", "due_date", "recurrence", "payee", "pay_link", "state", "closed_at",
                       "split", "area_rate_minor"),
    # TENANTS-PAY-BY-SIZE-2730: what this apartment owed for the period and the area it was priced by
    "tenant_charge_units": ("period", "due_date", "state", "amount_due_minor", "area_centi"),
    # RELEASE-2690-TRAIN (ANSWERS-B Q14, lead decision): the resident's own note of "I paid" is hers - in "my data" with the report
    "tenant_payment_reports": ("means", "reported_at", "note"),
    "tenant_link_sends": ("channel", "state", "created_at", "settled_at"),
    "tenant_privacy_requests": ("kind", "state", "via", "reason", "created_at", "handled_at", "ready_until", "hold_until", "notice",
                                "withdrawn_why", "whatsapp_at"),
    # TENANT-DOCUMENTS-2820: which documents of the building the person opened and confirmed (the document's title under "document")
    "tenant_document_reads": ("version", "opened_at", "read_at"),
    "tenant_documents": ("title", "kind"),
    "tenant_card_units": ("lives_from", "created_at"),  # TENANTS-MULTI-UNIT: the person's extra units (the unit's label under "apartment")
    # TENANTS-COMMITTEE-SCREEN-2740: the person's committee memberships and their phones' approvals (section "committee", committee.py)
    "tenant_committee_members": ("capacity", "state", "started_at", "ended_at", "ended_reason"),
    "tenant_committee_devices": ("state", "asked_at", "decided_at", "ended_reason"),
}
EXCLUDED_COLUMNS: dict[str, tuple[str, ...]] = {
    # ids and links between rows, the keyed number hash, the management's internal note, bookkeeping
    # TENANTS-NUMBER-CHANGE-CLOCK-2750: the order stamps of the hide rule after a number change (bookkeeping; the times are exported)
    "tenant_cards": ("id", "unit_id", "phone_key", "note", "purged_at", "revision", "phone_changed_by", "same_person_by", "phone_changed_us"),
    "tenant_units": ("id", "floor_id", "sort_order", "created_at", "updated_at", "deleted_at", "merged_into", "revision"),
    # who acted (a user id or a device id), the building-wide ids, the closed detail words, the retention class
    "tenant_activity": ("id", "card_id", "unit_id", "building_id", "actor_ref", "detail_json", "class"),
    # the keyed number hash, the device key and its attestation, the module key generation, who ended it
    "tenant_devices": ("id", "phone_key", "public_key", "attested", "ended_by", "key_id", "known_at"),
    # the audience rule and counts of everybody, the author, the notice item, the send plan
    "tenant_messages": ("id", "building_id", "publishing", "audience_json", "channels_json", "author_id", "author_kind", "notice_id", "plan_hash",
                        "send_key", "people", "in_app", "by_whatsapp", "on_board", "not_reached_json", "whatsapp_minutes", "reminders",
                        "reminded_at", "created_at", "withdrawn_by", "updated_at", "revision"),
    "tenant_message_recipients": ("id", "message_id", "card_id", "unit_id", "building_id", "reason", "wa_reason", "wa_requests", "reminded_at"),
    # the staff who opened, answered, closed or turned it into a ticket; the device and its request id; the ticket's internal id
    "tenant_inquiries": ("id", "card_id", "unit_id", "building_id", "ticket_id", "device_id", "client_request_id", "updated_at", "opened_at",
                         "opened_by", "last_resident_at", "last_user_at", "replies", "replies_seen", "closed_by", "ticket_at", "ticket_by",
                         "revision", "created_us"),
    # a reply's author (a staff member's id and name), the canned reply it came from, the request id
    "tenant_inquiry_messages": ("id", "inquiry_id", "author_ref", "author_name", "canned_id", "client_request_id"),
    # the stored path and the file hash (the photo itself is shown in the app's inquiry)
    "tenant_inquiry_files": ("id", "inquiry_id", "message_id", "device_id", "client_request_id", "path", "sha256"),
    "tenant_charges": ("id", "building_id", "audience_json", "opened_periods", "created_by", "created_at", "updated_at", "closed_by", "revision",
                       "client_request_id", "request_hash", "kind_amounts_json"),  # TENANTS-PAY-BY-SIZE-2730: the price of every kind is the building's, like the audience rule
    # the treasurer's means, reference and decision, and who reported: the residents' payments tab never shows them (a roommate's or the
    # owner's payment); the person's own report keeps its means in `tenant_payment_reports`
    "tenant_charge_units": ("id", "charge_id", "unit_id", "paid_via", "means", "reference", "reported_at", "decided_by", "decided_at",
                            "opened_late", "created_at", "updated_at", "revision"),
    "tenant_payment_reports": ("id", "charge_unit_id", "card_id", "reported_us"),
    "tenant_link_sends": ("id", "batch_id", "card_id", "building_id", "reason", "actor_ref", "link_ref"),
    "tenant_privacy_requests": ("id", "card_id", "building_id", "asked_by", "device_id", "client_request_id", "handled_by", "revision",
                                "created_us"),
    "tenant_card_units": ("id", "card_id", "unit_id"),
    "tenant_document_reads": ("document_id", "card_id", "unit_id", "building_id"),
    "tenant_documents": ("id", "building_id", "audience_json", "ask_read", "state", "version", "read_from", "audience_changed", "reminders", "reminded_at", "send_key",
                         "author_id", "author_kind", "created_at", "updated_at", "deleted_at", "deleted_by", "revision"),
    # who enabled or ended it (a user id), the building id, bookkeeping; the device row's id and who decided
    "tenant_committee_members": ("id", "card_id", "building_id", "started_by", "ended_by", "updated_at", "revision"),
    "tenant_committee_devices": ("id", "member_id", "device_id", "decided_by", "revision"),
}
# tables a copy never reads: keyed hashes and credentials of the gate, the installation's own texts, counts without a person
NOT_ABOUT_A_PERSON: frozenset[str] = frozenset({
    "tenant_building_links", "tenant_pair_attempts", "tenant_device_tokens", "tenant_gate_requests", "tenant_app_seen",
    "tenant_activity_retention", "tenant_message_templates", "tenant_inquiry_canned", "tenant_inquiry_photo_refusals",
    "tenant_join_codes",  # RELEASE-2690-TRAIN: row ANSWERS-A's one-time join codes - a keyed hash, a credential of the gate
    # TENANTS-COMMITTEE-SCHEDULES-2740: a schedule value exposed to a building's committee (no person), and the committee's requests -
    # acts of the committee seat (a membership id, the values); the person's own part is the activity row of each request, on the card
    "tenant_committee_items", "tenant_committee_changes",
    # UNIT-TYPES-2780: the installation's words for its units and the types new units take; a person's own unit is exported by its name
    "tenant_unit_types", "tenant_unit_type_defaults",
    "tenant_document_versions", "tenant_document_files",  # TENANT-DOCUMENTS-2820: what the management published, the same for everybody
})
NEVER_IN_A_COPY: frozenset[str] = frozenset({
    "phone_key", "public_key", "key_id", "attempt_hash", "code_hash", "current_hash", "previous_hash", "sibling_hash", "link_hash",
    "sha256", "path", "body_hash", "answer", "note", "actor_ref", "author_ref", "author_name", "created_by", "decided_by", "handled_by",
    "asked_by", "opened_by", "closed_by", "ticket_by", "withdrawn_by", "ended_by", "author_id", "device_id", "detail_json",
    "phone_changed_by", "same_person_by",  # TENANTS-PRIVACY-PHONE-SWAP-2730: staff ids
})
# a column named like a NEVER key that is the person's own words in this one table (RELEASE-2690-TRAIN, ANSWERS-B Q14: "I paid"'s note)
OWN_TEXT: dict[str, frozenset[str]] = {"tenant_payment_reports": frozenset({"note"})}


def never(table: str, column: str) -> bool:
    """True when `column` of `table` may never be in a copy (`NEVER_IN_A_COPY`, but for the table's `OWN_TEXT`)."""
    return column in NEVER_IN_A_COPY and column not in OWN_TEXT.get(table, frozenset())


# keys a section adds that are not a column of its table (a building's public name; the closed words of a consent change)
DERIVED_KEYS: dict[str, tuple[str, ...]] = {
    "tenant_cards": ("building",),
    "tenant_activity": ("from", "to", "via", "notice"),
}


class ExportLeak(RuntimeError):
    """A row of a copy carried a key outside its section's allow-list: the copy is refused (nothing leaves)."""


@dataclass(frozen=True)
class CopyPart:
    """One section of the copy: rows of `table` with the keys `columns` (each on the allow-list of `table`); `children` maps a key of
    a row to the table of the nested row (or rows) under it. `rows(conn, cards)` answers the rows of exactly these cards.
    `limit(row, since)` (TENANTS-NUMBER-CHANGE-HISTORY-2730): the row as a copy limited to what was recorded since `since` holds it,
    or None to leave it out; a part without one is left out whole of such a copy (a later row decides before its data can leave).
    `since` is a `gate_number_watch.Cut` (TENANTS-NUMBER-CHANGE-CLOCK-2750): `since.at` is the change's time; a row may carry its order
    stamp under `ORDER_KEY` (its `rows` selected it), which `build_copy` removes after the limit."""
    section: str
    table: str
    columns: tuple[str, ...]
    rows: Callable[[sqlite3.Connection, list[dict[str, Any]]], list[dict[str, Any]]] = field(compare=False)
    children: tuple[tuple[str, str], ...] = ()
    limit: Callable[[dict[str, Any], gate_number_watch.Cut], dict[str, Any] | None] | None = field(default=None, compare=False)


# TENANTS-NUMBER-CHANGE-CLOCK-2750: the private key under which a section's row carries its order stamp for the limit (never in a copy:
# build_copy removes it before the allow-list check, which would refuse the copy if it stayed)
ORDER_KEY = "_order"


def allowed_keys(table: str) -> tuple[str, ...]:
    """Every key a row of `table` may carry in a copy (its listed columns, its derived keys, the nested keys of its sections)."""
    nested = tuple(k for p in _PARTS.values() if p.table == table for k, _t in p.children)
    return EXPORT_COLUMNS.get(table, ()) + DERIVED_KEYS.get(table, ()) + nested


def _check_part(part: CopyPart) -> None:
    if part.table not in EXPORT_COLUMNS:
        raise ValueError(f"{part.section}: {part.table} has no export decision")
    allowed = set(EXPORT_COLUMNS[part.table]) | set(DERIVED_KEYS.get(part.table, ()))
    bad = [c for c in part.columns if c not in allowed or never(part.table, c)]
    if bad:
        raise ValueError(f"{part.section}: not on the allow-list of {part.table}: {bad}")
    for _key, child in part.children:
        if child not in EXPORT_COLUMNS:
            raise ValueError(f"{part.section}: {child} has no export decision")


_PARTS: dict[str, CopyPart] = {}
SECTION_TABLES: dict[str, str] = {}


def register_part(part: CopyPart) -> None:
    """Add a section of the copy (a later row's own data). Refused unless every key is on the allow-list of its table."""
    _check_part(part)
    if part.section in _PARTS and _PARTS[part.section] is not part:
        raise ValueError(f"copy section registered twice: {part.section}")
    _PARTS[part.section] = part
    SECTION_TABLES[part.section] = part.table


def _cols(alias: str, table: str, columns: tuple[str, ...] | None = None) -> str:
    return ", ".join(f"{alias}.{c} AS {c}" for c in (columns or EXPORT_COLUMNS[table]))


def _marks(ids: list[str]) -> str:
    return ",".join("?" * len(ids))


def _ids(cards: list[dict[str, Any]]) -> list[str]:
    return [c["id"] for c in cards]


# ---------------------------------------------------------------- the sections of phase 1A

def _typed(namer: UnitNames, unit: dict[str, Any]) -> dict[str, Any]:
    """UNIT-TYPES-2780: a copy says what the unit is called ("חדר"), never the type's key."""
    return {**unit, "type_key": namer.forms(namer.type_of(unit))["he"][0]}


def _cards(conn: sqlite3.Connection, cards: list[dict[str, Any]]) -> list[dict[str, Any]]:
    ids = _ids(cards)
    rows = conn.execute(f"SELECT c.id AS _id, {_cols('c', 'tenant_cards')}, {_cols('u', 'tenant_units')}, b.name AS building "
                        f"FROM tenant_cards c JOIN tenant_units u ON u.id = c.unit_id JOIN floors f ON f.id = u.floor_id "
                        f"JOIN buildings b ON b.id = f.building_id WHERE c.id IN ({_marks(ids)}) ORDER BY c.created_at, c.id", ids).fetchall()
    out = []
    namer = names(conn)
    unit_cols = EXPORT_COLUMNS["tenant_units"]
    for r in rows:
        d = dict(r)
        d.pop("_id")
        apartment = _typed(namer, {k: d.pop(k) for k in unit_cols})
        # the card's own columns come first; a unit column of the same name does not exist (checked by the lists)
        out.append({**{k: d[k] for k in EXPORT_COLUMNS["tenant_cards"]}, "building": d["building"], "apartment": apartment})
    return out


def _consent_history(conn: sqlite3.Connection, cards: list[dict[str, Any]]) -> list[dict[str, Any]]:
    ids = _ids(cards)
    out = []
    for r in conn.execute(f"SELECT {_cols('a', 'tenant_activity')}, a.detail_json AS _d FROM tenant_activity a WHERE a.card_id IN ({_marks(ids)}) "
                          "AND a.action = 'consent.changed' ORDER BY a.id", ids):
        d = dict(r)
        try:
            detail = json.loads(d.pop("_d") or "{}")
        except ValueError:
            detail = {}
        words = {k: detail.get(k) for k in ("from", "to", "via", "notice") if isinstance(detail.get(k), str)}
        out.append({**d, **words})
    return out


def _messages(conn: sqlite3.Connection, cards: list[dict[str, Any]]) -> list[dict[str, Any]]:
    ids = _ids(cards)
    rows = conn.execute(f"SELECT {_cols('r', 'tenant_message_recipients')}, {', '.join(f'm.{c} AS m_{c}' for c in EXPORT_COLUMNS['tenant_messages'])} "
                        f"FROM tenant_message_recipients r JOIN tenant_messages m ON m.id = r.message_id WHERE r.card_id IN ({_marks(ids)}) "
                        "ORDER BY COALESCE(m.sent_at, m.created_at), m.id", ids).fetchall()
    out = []
    for r in rows:
        d = dict(r)
        msg = {c: d.pop(f"m_{c}") for c in EXPORT_COLUMNS["tenant_messages"]}
        out.append({**d, "message": msg})
    return out


def _inquiries(conn: sqlite3.Connection, cards: list[dict[str, Any]]) -> list[dict[str, Any]]:
    ids = _ids(cards)
    out = []
    for q in conn.execute(f"SELECT i.id AS _id, {_cols('i', 'tenant_inquiries')}, i.created_us AS {ORDER_KEY} FROM tenant_inquiries i "
                          f"WHERE i.card_id IN ({_marks(ids)}) ORDER BY i.created_at, i.id", ids).fetchall():
        d = dict(q)
        qid = d.pop("_id")
        conv = [dict(m) for m in conn.execute(f"SELECT {_cols('m', 'tenant_inquiry_messages')} FROM tenant_inquiry_messages m "
                                              "WHERE m.inquiry_id = ? ORDER BY m.created_at, m.id", (qid,))]
        photos = [dict(p) for p in conn.execute(f"SELECT {_cols('f', 'tenant_inquiry_files')} FROM tenant_inquiry_files f "
                                                "WHERE f.inquiry_id = ? ORDER BY f.created_at, f.id", (qid,))]
        out.append({**d, "conversation": conv, "photos": photos})
    return out


def _move_in(conn: sqlite3.Connection, cards: list[dict[str, Any]]) -> dict[str, str]:
    """{unit id: the first period of the person there}: the residents' payments tab's own rule (gate_payments.first_period - the month
    of the card's "lives from", else the site's month the card was created; never "everything": the rows of the people who lived there
    before are theirs; a moved card's date is the day of the move, TENANTS-MOVE-START-DATE-2730). The person's earliest card in a unit
    decides."""
    from .gate_payments import first_period, move_in_periods

    out: dict[str, str] = {}
    for c in cards:
        if not c.get("unit_id"):
            continue
        first = move_in_periods(conn, {c["unit_id"]: c}).get(c["unit_id"], "")
        if first and (c["unit_id"] not in out or first < out[c["unit_id"]]):
            out[c["unit_id"]] = first
    # TENANTS-MULTI-UNIT: an extra unit counts from the month of its own "lives from", else the month it was added to the card
    from .gate_card_units import extra_units

    for units in extra_units(conn, _ids(cards)).values():
        for u in units:
            first = first_period(conn, u["lives_from"], u["added_at"])
            if first and (u["unit_id"] not in out or first < out[u["unit_id"]]):
                out[u["unit_id"]] = first
    return out


def _extra_units(conn: sqlite3.Connection, cards: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """TENANTS-MULTI-UNIT: the person's extra units - the date and the unit's label, kind and entrance (never an id)."""
    ids = _ids(cards)
    rows = conn.execute(f"SELECT {_cols('l', 'tenant_card_units')}, {', '.join(f'u.{c} AS u_{c}' for c in EXPORT_COLUMNS['tenant_units'])} "
                        f"FROM tenant_card_units l JOIN tenant_units u ON u.id = l.unit_id WHERE l.card_id IN ({_marks(ids)}) "
                        "ORDER BY l.created_at, l.id", ids).fetchall()
    out = []
    namer = names(conn)
    for r in rows:
        d = dict(r)
        apartment = _typed(namer, {c: d.pop(f"u_{c}") for c in EXPORT_COLUMNS["tenant_units"]})
        out.append({**d, "apartment": apartment})
    return out


def _payments(conn: sqlite3.Connection, cards: list[dict[str, Any]]) -> list[dict[str, Any]]:
    since = _move_in(conn, cards)
    if not since:
        return []
    where = " OR ".join("(cu.unit_id = ? AND cu.period >= ?)" for _ in since)
    args = [x for unit_id, first in sorted(since.items()) for x in (unit_id, first)]
    rows = conn.execute(f"SELECT {_cols('cu', 'tenant_charge_units')}, {', '.join(f'ch.{c} AS ch_{c}' for c in EXPORT_COLUMNS['tenant_charges'])} "
                        f"FROM tenant_charge_units cu JOIN tenant_charges ch ON ch.id = cu.charge_id WHERE {where} "
                        "ORDER BY cu.due_date, cu.period, ch.id", args).fetchall()
    out = []
    for r in rows:
        d = dict(r)
        charge = {c: d.pop(f"ch_{c}") for c in EXPORT_COLUMNS["tenant_charges"]}
        out.append({**d, "charge": charge})
    return out


def _documents(conn: sqlite3.Connection, cards: list[dict[str, Any]]) -> list[dict[str, Any]]:
    ids = _ids(cards)
    rows = conn.execute(f"SELECT {_cols('r', 'tenant_document_reads')}, d.title AS d_title, d.kind AS d_kind FROM tenant_document_reads r "
                        f"JOIN tenant_documents d ON d.id = r.document_id JOIN tenant_cards c ON c.id = r.card_id WHERE {COUNTED} AND r.card_id IN ({_marks(ids)}) ORDER BY r.opened_at, d.id, r.version", ids).fetchall()
    return [{**{k: r[k] for k in EXPORT_COLUMNS["tenant_document_reads"]}, "document": {"title": r["d_title"], "kind": r["d_kind"]}} for r in rows]


def _simple(table: str, where: str, order: str,
            stamp: str | None = None) -> Callable[[sqlite3.Connection, list[dict[str, Any]]], list[dict[str, Any]]]:
    """`stamp` (TENANTS-NUMBER-CHANGE-CLOCK-2750): the table's order-stamp column, read under `ORDER_KEY` for the section's limit."""
    extra = f", t.{stamp} AS {ORDER_KEY}" if stamp else ""

    def rows(conn: sqlite3.Connection, cards: list[dict[str, Any]]) -> list[dict[str, Any]]:
        ids = _ids(cards)
        return [dict(r) for r in conn.execute(f"SELECT {_cols('t', table)}{extra} FROM {table} t WHERE {where.format(marks=_marks(ids))} "
                                              f"ORDER BY {order}", ids)]
    return rows


def _devices(conn: sqlite3.Connection, cards: list[dict[str, Any]]) -> list[dict[str, Any]]:
    keys = sorted({c["phone_key"] for c in cards if c.get("phone_key")})
    if not keys:
        return []
    return [dict(r) for r in conn.execute(f"SELECT {_cols('d', 'tenant_devices')} FROM tenant_devices d WHERE d.phone_key IN ({_marks(keys)}) "
                                          "ORDER BY d.paired_at, d.id", keys)]


# ---------------------------------------------------------------- the limits of a copy after a number change (NUMBER-CHANGE-HISTORY)

Cut = gate_number_watch.Cut


def _kept(row: dict[str, Any], _since: Cut) -> dict[str, Any]:
    """The card's, not one holder's history: the apartment's payment rows (the payments tab's own rule), the extra units, the phones of
    the card's number now (the previous number's phones carry another number's key)."""
    return row


def _dated(key: str, *, after: bool = False, ordered: bool = False) -> Callable[[dict[str, Any], Cut], dict[str, Any] | None]:
    """Kept when the row's `key` is at or after the change (`after`: strictly after - the rows the change itself wrote are about the
    previous holder: their requests withdrawn, their consent reset, their number told). `ordered` (TENANTS-NUMBER-CHANGE-CLOCK-2750):
    the row carries its order stamp (`ORDER_KEY`) - kept unless it is before the change by `gate_number_watch.before` (in the change's
    own second the stamps decide; without one the row is left out)."""
    def keep(row: dict[str, Any], since: Cut) -> dict[str, Any] | None:
        at = str(row.get(key) or "")
        if ordered:
            return None if gate_number_watch.before(since, at, row.get(ORDER_KEY)) else row
        return row if (at > since.at if after else at >= since.at) else None
    return keep


def _card_since(row: dict[str, Any], since: Cut) -> dict[str, Any]:
    """The card stays (the app shows its name and apartment to the new number anyway); the answers and sends dated before the change
    were the previous holder's - their marketing answer and the app-link sends to their number go (TENANTS-NUMBER-CHANGE-CLOCK-2750: in
    the change's own second too - they carry no order stamp)."""
    out = dict(row)
    if out.get("marketing_consent_at") and str(out["marketing_consent_at"]) <= since.at:
        out["marketing_consent"] = out["marketing_consent_at"] = None
    if out.get("link_sent_at") and str(out["link_sent_at"]) <= since.at:
        out["link_sent_at"] = out["link_sent_count"] = None
    return out


def _consent_since(row: dict[str, Any], since: Cut) -> dict[str, Any] | None:
    """The consent answers after the change; never the reset the change wrote (its `from` is the previous holder's answer)."""
    return row if str(row.get("at") or "") > since.at and row.get("via") != "number_changed" else None


def _request_since(row: dict[str, Any], since: Cut) -> dict[str, Any] | None:
    """The requests asked since the change (in its own second: by the order stamps, TENANTS-NUMBER-CHANGE-CLOCK-2750); never one the
    change withdrew (it was open when the number changed: the previous holder's)."""
    if row.get("withdrawn_why") == "number_changed" or gate_number_watch.before(since, row.get("created_at"), row.get(ORDER_KEY)):
        return None
    return row


def _message_since(row: dict[str, Any], since: Cut) -> dict[str, Any] | None:
    """TENANTS-NUMBER-CHANGE-CLOCK-2750 (review F4): a message carries no order stamp - one sent in the change's own second counts as
    before it (its order is not known), like the link sends and the card's marketing answer and link send of that second."""
    sent = str((row.get("message") or {}).get("sent_at") or "")
    return row if sent > since.at else None


for _part in (
    CopyPart("cards", "tenant_cards", EXPORT_COLUMNS["tenant_cards"] + ("building",), _cards, (("apartment", "tenant_units"),), _card_since),
    CopyPart("extra_units", "tenant_card_units", EXPORT_COLUMNS["tenant_card_units"], _extra_units, (("apartment", "tenant_units"),), _kept),
    CopyPart("consent_history", "tenant_activity", EXPORT_COLUMNS["tenant_activity"] + DERIVED_KEYS["tenant_activity"], _consent_history,
             limit=_consent_since),
    CopyPart("messages", "tenant_message_recipients", EXPORT_COLUMNS["tenant_message_recipients"], _messages, (("message", "tenant_messages"),),
             _message_since),
    CopyPart("documents", "tenant_document_reads", EXPORT_COLUMNS["tenant_document_reads"], _documents, (("document", "tenant_documents"),),
             _dated("opened_at", after=True)),
    CopyPart("inquiries", "tenant_inquiries", EXPORT_COLUMNS["tenant_inquiries"], _inquiries,
             (("conversation", "tenant_inquiry_messages"), ("photos", "tenant_inquiry_files")), _dated("created_at", ordered=True)),
    CopyPart("payments", "tenant_charge_units", EXPORT_COLUMNS["tenant_charge_units"], _payments, (("charge", "tenant_charges"),), _kept),
    CopyPart("payment_reports", "tenant_payment_reports", EXPORT_COLUMNS["tenant_payment_reports"],
             _simple("tenant_payment_reports", "t.card_id IN ({marks})", "t.reported_at, t.id", stamp="reported_us"),
             limit=_dated("reported_at", ordered=True)),
    CopyPart("devices", "tenant_devices", EXPORT_COLUMNS["tenant_devices"], _devices, limit=_kept),
    CopyPart("activity", "tenant_activity", EXPORT_COLUMNS["tenant_activity"],
             _simple("tenant_activity", "t.card_id IN ({marks})", "t.id"), limit=_dated("at", after=True)),
    CopyPart("link_sends", "tenant_link_sends", EXPORT_COLUMNS["tenant_link_sends"],
             _simple("tenant_link_sends", "t.card_id IN ({marks})", "t.created_at, t.id"), limit=_dated("created_at", after=True)),
    CopyPart("privacy_requests", "tenant_privacy_requests", EXPORT_COLUMNS["tenant_privacy_requests"],
             _simple("tenant_privacy_requests", "t.card_id IN ({marks})", "t.created_at, t.id", stamp="created_us"), limit=_request_since),
):
    register_part(_part)


def _checked(row: Any, keys: set[str], children: dict[str, str], where: str) -> None:
    if not isinstance(row, dict):
        raise ExportLeak(f"{where}: a row is not an object")
    extra = set(row) - keys - set(children)
    if extra:
        raise ExportLeak(f"{where}: keys outside the allow-list: {sorted(extra)}")
    for key, table in children.items():
        if key not in row:
            continue
        nested = row[key] if isinstance(row[key], list) else [row[key]]
        for n in nested:
            _checked(n, set(EXPORT_COLUMNS[table]), {}, f"{where}.{key}")


# the sections a withheld word empties whole (the other words take a key or some rows out of a section)
_WITHHELD_SECTIONS: dict[str, tuple[str, ...]] = {"payments": ("payments", "payment_reports"), "messages": ("messages", "documents")}


def build_copy(conn: sqlite3.Connection, cards: list[dict[str, Any]], *, withheld: frozenset[str] | set[str] = frozenset(),
               limited_from: Mapping[str, str] | None = None) -> dict[str, Any]:
    """The copy of these cards (one person's), every section checked against the allow-list (ExportLeak on a key outside it).
    `withheld` (words of WITHHOLD; the management's hand-over only): the parts left out, named in the copy's `omitted`.
    `limited_from` (TENANTS-NUMBER-CHANGE-HISTORY-2730): {card id: time} - of these cards only what was recorded since that time (the
    sections' `limit`), named in the copy's `limited_from`. The cards without one are read together as before; each time's cards
    after them. TENANTS-NUMBER-CHANGE-CLOCK-2750: a time that is the card's last number change gets that change's order stamp (the
    limits decide the change's own second by it); any other time gets none (that second then counts as before it)."""
    ids = sorted({str(c["id"]) for c in cards})
    if not ids:
        raise ValueError("no cards")
    if set(withheld) - set(WITHHOLD):
        raise ValueError("withheld")
    # the sections read the cards' rows again here (the caller passes ids it decided on; nothing else of its dicts is trusted)
    rows_of = {r["id"]: dict(r) for r in conn.execute(f"SELECT id, unit_id, phone_key, created_at FROM tenant_cards WHERE id IN ({_marks(ids)}) "
                                                        "ORDER BY id", ids)}
    if len(rows_of) != len(ids):
        raise ValueError("unknown card")
    changes = {r[0]: (r[1], r[2]) for r in conn.execute(f"SELECT id, phone_changed_at, phone_changed_us FROM tenant_cards WHERE id IN ({_marks(ids)})",
                                                         ids)}
    cuts: dict[str, Cut] = {}
    for i, at in (limited_from or {}).items():
        if i in rows_of and at:
            changed_at, changed_us = changes.get(i, (None, None))
            cuts[i] = gate_number_watch.card_cut(changed_at, changed_us) if str(at) == changed_at else Cut(str(at))
    groups: list[tuple[Cut | None, list[dict[str, Any]]]] = []
    whole = [rows_of[i] for i in ids if i not in cuts]
    if whole:
        groups.append((None, whole))
    for since in sorted(set(cuts.values()), key=lambda c: (c.at, -1 if c.us is None else c.us)):
        groups.append((since, [rows_of[i] for i in ids if cuts.get(i) == since]))
    empty = {s for w in withheld for s in _WITHHELD_SECTIONS.get(w, ())}
    hidden_to = {w.split("_", 1)[1] for w in withheld if w.startswith("inquiries_")}
    sections: dict[str, list[dict[str, Any]]] = {name: [] for name in _PARTS}
    for since, group in groups:
        for name, part in _PARTS.items():
            rows = [] if name in empty else part.rows(conn, group)
            if since is not None:
                keep = part.limit
                rows = [] if keep is None else [r for r in (keep(row, since) for row in rows) if r is not None]
            for row in rows:
                row.pop(ORDER_KEY, None)  # the order stamp decided a limit only; it never leaves
            if name == "cards" and "phone" in withheld:
                rows = [{k: v for k, v in r.items() if k != "phone"} for r in rows]
            if name == "inquiries" and hidden_to:
                rows = [r for r in rows if r.get("addressed_to") not in hidden_to]
            keys = set(part.columns)
            for row in rows:
                _checked(row, keys, dict(part.children), name)
            sections[name].extend(rows)
    return {"kind": "tenants.copy", "generated_at": now_iso(), "notice_version": NOTICE_VERSION, "omitted": sorted(withheld),
            "limited_from": sorted({c.at for c in cuts.values()}), "sections": sections}


def copy_bytes(copy: dict[str, Any]) -> bytes:
    return json.dumps(copy, ensure_ascii=False, indent=1).encode("utf-8")


# ---------------------------------------------------------------- the requests

_REQUEST_COLS = ("id", "card_id", "building_id", "kind", "state", "via", "reason", "created_at", "handled_at", "ready_until", "hold_until",
                 "revision")


def request_view(r: dict[str, Any]) -> dict[str, Any]:
    """The resident's view of one request (the app): no card, no handler. `via` (TENANTS-PRIVACY-ON-BEHALF): `management` = the
    management recorded it on the resident's behalf - the page says so; who recorded it is never named to the resident (section 11:
    the gate never names staff). `hold_until` (owner M1): an erasure recorded on their behalf is not carried out before it."""
    return {"id": r["id"], "kind": r["kind"], "state": r["state"], "via": r["via"], "created_at": r["created_at"], "handled_at": r["handled_at"],
            "ready_until": r["ready_until"], "reason": r["reason"], "hold_until": r["hold_until"]}


def requests_of(conn: sqlite3.Connection, card_ids: list[str], limit: int = LIST_MAX,
                hidden: Mapping[str, Any] | None = None) -> list[dict[str, Any]]:
    """The requests of these cards, newest first. `hidden` (TENANTS-PRIVACY-PHONE-SWAP-2730 review fix 2; the session's
    `Resident.hidden`): a card's requests from before its number changed were the previous holder's - left out in the watch week, and
    so are the ones the change itself withdrew (`withdrawn_why` number_changed: open when the number changed, even in its second).
    TENANTS-NUMBER-CHANGE-CLOCK-2750: in the change's own second the order stamps (`created_us`) decide."""
    if not card_ids:
        return []
    not_hidden, args = gate_number_watch.hidden_sql(hidden or {}, "card_id", "created_at", "created_us")
    if hidden:
        cut = sorted(hidden)
        not_hidden += f" AND NOT (card_id IN ({_marks(cut)}) AND COALESCE(withdrawn_why, '') = 'number_changed')"
        args = [*args, *cut]
    return [dict(r) for r in conn.execute(f"SELECT {', '.join(_REQUEST_COLS)} FROM tenant_privacy_requests WHERE card_id IN ({_marks(card_ids)})"
                                          f"{not_hidden} ORDER BY created_at DESC, id DESC LIMIT ?", (*card_ids, *args, limit))]


def open_request(conn: sqlite3.Connection, card_id: str, kind: str) -> dict[str, Any] | None:
    r = conn.execute(f"SELECT {', '.join(_REQUEST_COLS)} FROM tenant_privacy_requests WHERE card_id = ? AND kind = ? AND state IN ('open', 'ready')",
                     (card_id, kind)).fetchone()
    return dict(r) if r else None


def ask_one(conn: sqlite3.Connection, *, card: dict[str, Any], kind: str, via: str, actor: activity.Actor, asked_by: str,
            device_id: str = "", client_request_id: str = "", word: dict[str, Any] | None = None, hold_until: str | None = None,
            notice: str = "", whatsapp_at: str | None = None) -> tuple[dict[str, Any] | None, bool]:
    """The card's open request of `kind`, on the caller's write connection: (the request, True) when this call wrote it; (the open
    one, False) when one was open already or another ask wrote it first - the unique open index refused this insert. The write
    decides, never a look before it (review L2). A request the management records (`via` management) is on the resident's behalf:
    its activity row says `on_behalf`, with `word` (the manager's `attested` and the `channel`, TENANTS-PRIVACY-ON-BEHALF M2);
    `hold_until` and `notice` (owner M1) are written with the new row only. TENANTS-PRIVACY-PHONE-SWAP-2730: inside the card's watch
    week (the management wrote a new number on it - gate_number_watch) a new request, from the app or on the resident's behalf, waits at
    least until the week ends (`hold_until`), and its activity row says `number_watch`."""
    if kind not in KINDS or via not in VIA:
        raise ValueError("kind")
    created = False
    if open_request(conn, card["id"], kind) is None:
        watch = gate_number_watch.watch_of(conn, card["id"])
        if watch is not None:
            hold_until = max(hold_until or "", watch["until"])
        try:
            # TENANTS-NUMBER-CHANGE-CLOCK-2750: the order stamp beside the time (the hide rule after a number change, gate_number_watch)
            conn.execute("INSERT INTO tenant_privacy_requests(id, card_id, building_id, kind, via, asked_by, device_id, client_request_id, "
                         "created_at, created_us, hold_until, notice, whatsapp_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                         (new_id(), card["id"], card["building_id"], kind, via, asked_by, device_id, client_request_id, now_iso(),
                          gate_number_watch.order_stamp(), hold_until, notice, whatsapp_at))
        except sqlite3.IntegrityError:
            pass  # another ask of the same card and kind came first (the unique open index): its request is the answer
        else:
            created = True
            # TENANTS-PRIVACY-ON-BEHALF: a request the management records is on the resident's behalf - said in the row itself
            # (and so in the audit row): who (the actor), for whom (the card), when (the row's time), on whose behalf, the word
            behalf = {"on_behalf": True, **(word or {})} if via == "management" else {}
            watched = {"number_watch": True} if watch is not None else {}
            activity.record(conn, action="privacy.requested", actor=actor, card_id=card["id"], unit_id=card.get("unit_id"),
                            building_id=card["building_id"], detail={"kind": kind, "via": via, **behalf, **watched})
    return open_request(conn, card["id"], kind), created


def ask(conn: sqlite3.Connection, *, cards: list[dict[str, Any]], kind: str, via: str, actor: activity.Actor, asked_by: str,
        device_id: str = "", client_request_id: str = "") -> list[dict[str, Any]]:
    """One open request of `kind` for each card (an open one is kept, never doubled). On the caller's write connection; returns them."""
    out = [ask_one(conn, card=c, kind=kind, via=via, actor=actor, asked_by=asked_by, device_id=device_id,
                   client_request_id=client_request_id)[0] for c in cards]
    return [r for r in out if r]


def not_requested(conn: sqlite3.Connection, *, cards: list[dict[str, Any]], request_id: str, actor: activity.Actor) -> bool:
    """The resident says they did not ask for a request the management recorded on their behalf (owner M1): while it is open, it is
    withdrawn (`not_requested`), logged and audited with the resident as the actor. Only a request of the session's own cards: any
    other id - another person's, their own request from the app, one already handled - is like none (False)."""
    ids = [c["id"] for c in cards]
    if not ids:
        return False
    r = conn.execute(f"SELECT id, card_id, building_id, kind FROM tenant_privacy_requests WHERE id = ? AND card_id IN ({_marks(ids)}) "
                     "AND via = 'management' AND state = 'open'", (request_id, *ids)).fetchone()
    if r is None:
        return False
    done = conn.execute("UPDATE tenant_privacy_requests SET state = 'withdrawn', withdrawn_why = 'not_requested', handled_at = ?, "
                        "handled_by = ?, revision = revision + 1 WHERE id = ? AND state = 'open'", (now_iso(), actor.ref or actor.kind, r["id"]))
    if done.rowcount != 1:  # re-review L5: nothing changed (no log row) - the write lock makes this unreachable today
        return False
    mine = next((c for c in cards if c["id"] == r["card_id"]), {})
    # TENANTS-PRIVACY-LOG-BUILDING-2730: the row goes under the card's building now (a card that moved), never the one it was asked in
    activity.record(conn, action="privacy.withdrawn", actor=actor, card_id=r["card_id"], unit_id=mine.get("unit_id"),
                    building_id=mine.get("building_id") or r["building_id"], detail={"kind": r["kind"], "why": "not_requested"})
    return True


def ready_until(now: dt.datetime | None = None) -> str:
    t = now or dt.datetime.now(dt.timezone.utc)
    return (t + dt.timedelta(days=COPY_READY_DAYS)).strftime("%Y-%m-%dT%H:%M:%SZ")


def recent_reads(conn: sqlite3.Connection, card_ids: list[str], now: dt.datetime | None = None) -> int:
    """The app's reads of these cards' copy in the last hour (the most of any one card): the gate's copy route allows a few an hour."""
    if not card_ids:
        return 0
    since = ((now or dt.datetime.now(dt.timezone.utc)) - dt.timedelta(hours=1)).strftime("%Y-%m-%dT%H:%M:%SZ")
    row = conn.execute(f"SELECT MAX(n) FROM (SELECT COUNT(*) AS n FROM tenant_activity WHERE card_id IN ({_marks(card_ids)}) "
                       "AND action = 'privacy.export' AND actor_kind = 'resident' AND at > ? GROUP BY card_id)", (*card_ids, since)).fetchone()
    return int(row[0] or 0) if row else 0


def ready_cuts(conn: sqlite3.Connection, cards: list[dict[str, Any]]) -> dict[str, str]:
    """TENANTS-NUMBER-CHANGE-HISTORY-2730: {card id: time} for the cards among these whose ready copy was asked inside the watch week
    of the card's last number change and not confirmed as the same person - their copy holds only what came since that time."""
    ids = _ids(cards)
    if not ids:
        return {}
    out: dict[str, str] = {}
    for r in conn.execute(f"SELECT r.card_id, r.created_at, c.phone_changed_at, c.same_person_at, c.phone_changed_us, r.created_us "
                          "FROM tenant_privacy_requests r "
                          f"JOIN tenant_cards c ON c.id = r.card_id WHERE r.card_id IN ({_marks(ids)}) AND r.kind = 'copy' AND r.state = 'ready' "
                          "AND r.ready_until > ?", (*ids, now_iso())):
        since = gate_number_watch.copy_from(r[2], r[3], r[1], r[4], r[5])  # TENANTS-NUMBER-CHANGE-CLOCK-2750: with the order stamps
        if since:
            out[r[0]] = since
    return out


def ready_cards(conn: sqlite3.Connection, cards: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """The cards among these whose copy request is ready now (the resident may download only those)."""
    ids = _ids(cards)
    if not ids:
        return []
    ready = {r[0] for r in conn.execute(f"SELECT card_id FROM tenant_privacy_requests WHERE card_id IN ({_marks(ids)}) AND kind = 'copy' "
                                        "AND state = 'ready' AND ready_until > ?", (*ids, now_iso()))}
    return [c for c in cards if c["id"] in ready]
