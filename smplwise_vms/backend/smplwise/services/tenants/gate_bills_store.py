"""The SQL of the residents' bills on the gate (services/tenants/gate_bills.py): whose customer a card belongs to, what the customer held and
when, and what this person's phone already has in the log today. On the caller's connection; imports only the log of the application. It writes
two things: that a mark ended, and after a restore what was said of a number (`new_numbers_after_restore`)."""
from __future__ import annotations

import sqlite3
from collections.abc import Sequence
from typing import Any

from ...audit import audit

Rows = list[sqlite3.Row]
RESTORED = "system"  # `same_person_by` of a number that a restore brought back: nobody took it back, and it is closed until it is confirmed


def _marks(ids: Sequence[str]) -> str:
    return ",".join("?" * len(ids))


def customers_of(conn: Any, card_ids: Sequence[str], *, every: bool = False) -> Rows:
    """(card_id, customer_id, energy_customer_id, bills_until) where the card is marked "receives bills" and the customer has a billing
    customer. `bills_until`: the mark's last day, included; null without one. `every`: also where the card is a contact without the mark."""
    return conn.execute("SELECT k.card_id, k.customer_id, k.bills_until, k.sees_bills, c.energy_customer_id FROM customer_contacts k JOIN customers c ON c.id = k.customer_id "
                        f"WHERE k.sees_bills >= ? AND c.energy_customer_id IS NOT NULL AND k.card_id IN ({_marks(card_ids)}) ORDER BY k.rowid",
                        (0 if every else 1, *card_ids)).fetchall()


def is_marked(conn: Any, card_id: str) -> bool:
    return bool(marked(conn, [card_id]))


def marked(conn: Any, card_ids: Sequence[str]) -> set[str]:
    """Those of these cards that have the mark, at any customer."""
    return {r[0] for r in conn.execute(f"SELECT DISTINCT card_id FROM customer_contacts WHERE sees_bills = 1 AND card_id IN ({_marks(card_ids)})", tuple(card_ids)).fetchall()}


def end_marks(conn: Any, card_id: str) -> list[str]:
    """Returns the customers whose bills the card received."""
    ended = [r[0] for r in conn.execute("SELECT customer_id FROM customer_contacts WHERE card_id = ? AND sees_bills = 1", (card_id,)).fetchall()]
    conn.execute("UPDATE customer_contacts SET sees_bills = 0 WHERE card_id = ? AND sees_bills = 1", (card_id,))
    return ended


def say_ended(conn: Any, pair: tuple[str, str], why: str) -> None:
    """In the log: the mark of (customer, card) ended without the office saying it, in the words customer_restore._people_said reads, so that a
    restore does not bring it back."""
    audit(conn, actor=None, action="customers.contact.set", decision="allowed", resource_type="customer", resource_id=pair[0],
          details={"card": pair[1], "sees_bills": False, "why": why})


def marked_phones(conn: Any) -> list[str]:
    """The numbers (their keyed hashes) of the live cards that are marked "receives bills"."""
    return [r[0] for r in conn.execute("SELECT DISTINCT c.phone_key FROM customer_contacts k JOIN tenant_cards c ON c.id = k.card_id "
                                       "WHERE k.sees_bills = 1 AND c.removed_at IS NULL AND c.phone_key != '' ORDER BY c.phone_key").fetchall()]


def phones_of(conn: Any, billing_customer: str) -> list[str]:
    """`marked_phones` of one billing customer."""
    return [r[0] for r in conn.execute("SELECT DISTINCT c.phone_key FROM customers u JOIN customer_contacts k ON k.customer_id = u.id JOIN tenant_cards c ON c.id = k.card_id "
                                       "WHERE u.energy_customer_id = ? AND k.sees_bills = 1 AND c.removed_at IS NULL AND c.phone_key != '' ORDER BY c.phone_key",
                                       (billing_customer,)).fetchall()]


def new_numbers(conn: Any) -> dict[str, tuple[Any, ...]]:
    """{card: the number on it, when it was written there, its order stamp and who wrote it, and what is said of it (when, who)}, read before a
    restore that replaces the cards."""
    return {r[0]: tuple(r)[1:] for r in conn.execute("SELECT id, phone, phone_changed_at, phone_changed_us, phone_changed_by, same_person_at, same_person_by "
                                                     "FROM tenant_cards").fetchall()}


def new_numbers_after_restore(conn: Any, before: dict[str, tuple[Any, ...]]) -> tuple[int, dict[str, tuple[str, Any]]]:
    """After it: what is said of a number is what was said of it just before, not what the archive has. A card with the same number keeps
    today's word of it, and its last writing: when, and who. A card that has another number again is closed to it until the office confirms: what
    became of that number since is not known any more. Returns how many cards were changed, and {card: (when, order stamp)} where today's
    writing is later than the archive's: it ends the privacy requests from before it again (backup_lists.after_restore)."""
    changed, later = 0, {}
    for card, now in new_numbers(conn).items():
        was = before.get(card)
        if was is None or now == was or not now[0]:
            continue
        if was[0] != now[0]:
            want = (*now[1:4], None, RESTORED if now[1] else "")
        elif (was[1] or "", was[2] or 0) > (now[1] or "", now[2] or 0):
            want, later[card] = was[1:], (was[1], was[2])
        else:
            want = (*now[1:4], *was[4:])
        if want != now[1:]:
            conn.execute("UPDATE tenant_cards SET phone_changed_at = ?, phone_changed_us = ?, phone_changed_by = ?, same_person_at = ?, same_person_by = ? "
                         "WHERE id = ?", (*want, card))
            changed += 1
    return changed, later


def cards(conn: Any, card_ids: Sequence[str]) -> dict[str, dict[str, Any]]:
    """The rows of these cards, a removed one too, each with the building of its unit."""
    return {r["id"]: dict(r) for r in conn.execute(
        "SELECT c.*, f.building_id FROM tenant_cards c LEFT JOIN tenant_units u ON u.id = c.unit_id LEFT JOIN floors f ON f.id = u.floor_id "
        f"WHERE c.id IN ({_marks(card_ids)})", tuple(card_ids)).fetchall()}


def number_before(conn: Any, card_id: str, tail: str) -> str | None:
    """The last two digits (`··67`, as the log keeps them) of the number that stood on the card before the one that ends with `tail`; "" when it
    had none, None when the log does not say (it is not kept for ever)."""
    wrote = conn.execute("SELECT id, json_extract(detail_json, '$.phone.from') AS was, json_extract(detail_json, '$.phone.to') AS wrote FROM tenant_activity "
                         "WHERE card_id = ? AND action = 'card.updated' AND json_extract(detail_json, '$.phone.to') != '' ORDER BY id DESC LIMIT 1", (card_id,)).fetchone()
    if wrote is None or wrote["wrote"] != tail:
        return None
    if wrote["was"]:
        return wrote["was"]
    earlier = conn.execute("SELECT json_extract(detail_json, '$.phone.from') AS was FROM tenant_activity WHERE card_id = ? AND id < ? AND action = 'card.updated' "
                           "AND json_extract(detail_json, '$.phone.from') != '' ORDER BY id DESC LIMIT 1", (card_id, wrote["id"])).fetchone()
    return earlier["was"] if earlier else ""


def holdings_of(conn: Any, customer_ids: Sequence[str]) -> list[dict[str, Any]]:
    """What the customers held and when. A unit that was merged is told as the unit it became, where its cards are now (`merged`)."""
    rows = conn.execute(f"SELECT customer_id, unit_id, floor_id, starts_on, ends_on, starts_at, ends_at FROM customer_holdings WHERE customer_id IN ({_marks(customer_ids)}) "
                        "ORDER BY rowid", tuple(customer_ids)).fetchall()
    became = {r[0]: r[1] for r in conn.execute("SELECT id, merged_into FROM tenant_units WHERE merged_into IS NOT NULL").fetchall()}
    out = []
    for r in rows:
        unit, seen = r["unit_id"], set()
        while unit in became and unit not in seen:
            seen.add(unit)
            unit = became[unit]
        out.append({**dict(r), "unit_id": unit, "merged": bool(seen)})
    return out


def card_dates(conn: Any, card_ids: Sequence[str]) -> Rows:
    return conn.execute("SELECT id, lives_from, lives_until, created_at, phone_changed_at, same_person_at, same_person_by FROM tenant_cards "
                        f"WHERE id IN ({_marks(card_ids)})", tuple(card_ids)).fetchall()


def floors_of(conn: Any, unit_ids: Sequence[str]) -> dict[str, str]:
    return {r["id"]: r["floor_id"] for r in conn.execute(f"SELECT id, floor_id FROM tenant_units WHERE id IN ({_marks(unit_ids)})", tuple(unit_ids)).fetchall()}


def logged_since(conn: Any, card_id: str, action: str, detail: str, since: str) -> bool:
    return conn.execute("SELECT 1 FROM tenant_activity WHERE card_id = ? AND action = ? AND detail_json = ? AND at >= ? LIMIT 1",
                        (card_id, action, detail, since)).fetchone() is not None
