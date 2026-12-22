"""TENANTS-MULTI-UNIT (docs/changes/TENANTS-MULTI-UNIT.md): the extra units of a resident card - one person, several units.

A card keeps its home unit (`tenant_cards.unit_id`) and may hold extra units (`tenant_card_units`, migration 0252). Rules held here,
inside the caller's write transaction:

1. an extra unit is a live unit of the card's home building (a unit of another building keeps a second card there, as before);
2. never the home unit, never twice, never a vacant unit, at most `EXTRA_UNITS_MAX` per card;
3. the apartment's number rules count the linked person: `store.check_phone_rules` reads the live cards of a unit AND the live cards
   linked to it (one number once per apartment, at most X numbers per apartment);
4. a link counts only while its card is live; the purge and the erasure delete the links (`delete_for_card`);
5. an add or a remove bumps the card's revision (a stale one answers `tenants_card_moved`), writes its activity row
   (`card.unit_added` / `card.unit_removed`: the unit id and how, never a personal value) and its audit row.

The links move with their unit when the unit is merged or removed with a target (`relink_unit`); a card moved to one of its extra units
makes it home (`on_move`). Nothing here reads a phone number: the rules compare the keyed hashes only."""
from __future__ import annotations

import datetime as dt
import sqlite3
from typing import Any

from ...db import new_id, now_iso
from ...i18n import Msg, register, t
from . import activity
from .activity import Actor
from .gate_card_units import extra_units  # the one reader of the links, shared with the gate (routers read it through here)
from .gate_unit_names import names
from .model import FieldInvalid, date_or_none

EXTRA_UNITS_MAX = 20

TEXTS: dict[str, tuple[str, str]] = {
    "unit_is_home": ("זו יחידת הבית של הכרטיס.", "This is the card's home unit."),
    "unit_linked": ("היחידה הזו כבר רשומה בכרטיס.", "This unit is already on the card."),
    "unit_other_building": ("יחידה נוספת חייבת להיות באותו בניין של יחידת הבית.", "An extra unit must be in the same building as the home unit."),
    "unit_vacant": ("יחידה ריקה לא מקבלת דיירים.", "A vacant unit takes no residents."),
    "units_full": ("בכרטיס כבר רשום המספר המרבי של יחידות נוספות.", "The card already holds the maximum number of extra units."),
    "card_has_units": ("לכרטיס יש יחידות נוספות בבניין הזה. יש להסיר אותן לפני מעבר לבניין אחר.",
                       "The card has extra units in this building. Remove them before moving to another building."),
}
register("tenants_multi_unit", TEXTS)

# code -> (HTTP status, text name) for the routers' refusal maps
REFUSALS: dict[str, tuple[int, str]] = {
    "tenants_unit_is_home": (409, "unit_is_home"),
    "tenants_unit_linked": (409, "unit_linked"),
    "tenants_unit_other_building": (409, "unit_other_building"),
    "tenants_unit_vacant": (409, "unit_vacant"),
    "tenants_units_full": (409, "units_full"),
    "tenants_card_has_units": (409, "card_has_units"),
}


def msg(name: str) -> Msg:
    return t(f"tenants_multi_unit.{name}")


def _err(code: str, **details: Any) -> Exception:
    from .store import TenantsError

    return TenantsError(code, REFUSALS[code][0] if code in REFUSALS else 409, details)


# ---------------------------------------------------------------- reads

def linked_cards(conn: sqlite3.Connection, unit_id: str) -> list[dict[str, Any]]:
    """The live cards that hold `unit_id` as an extra unit (the card row of services/tenants/store, its home floor and building)."""
    from .store import _CARD_SQL

    return [dict(r) for r in conn.execute(
        f"{_CARD_SQL} JOIN tenant_card_units l ON l.card_id = c.id WHERE l.unit_id = ? AND c.removed_at IS NULL AND u.deleted_at IS NULL "
        "ORDER BY c.created_at, c.id", (unit_id,))]


def live_link_count(conn: sqlite3.Connection, unit_id: str) -> int:
    return int(conn.execute("SELECT COUNT(*) FROM tenant_card_units l JOIN tenant_cards c ON c.id = l.card_id "
                            "WHERE l.unit_id = ? AND c.removed_at IS NULL", (unit_id,)).fetchone()[0])


# ---------------------------------------------------------------- writes

def _bump(conn: sqlite3.Connection, card_id: str) -> None:
    conn.execute("UPDATE tenant_cards SET updated_at = ?, revision = revision + 1 WHERE id = ?", (now_iso(), card_id))


def add(conn: sqlite3.Connection, card_id: str, revision: int, unit_id: str, *, lives_from: Any = None, actor: Actor,
        via: str = "management") -> dict[str, Any]:
    """Add `unit_id` to the card's extra units. Raises TenantsError / FieldInvalid; returns the card after the write."""
    from . import store

    card = store._live_for_write(conn, card_id, revision)
    since = date_or_none(lives_from, "lives_from")
    if since is not None:
        try:
            dt.date.fromisoformat(since)  # a real calendar day, not only its shape
        except ValueError:
            raise FieldInvalid("lives_from", "date") from None
    unit = store.get_unit(conn, unit_id)
    if unit is None:
        raise store.TenantsError("tenants_unit_gone", 404)
    _check_target(conn, card, unit)
    conn.execute("INSERT INTO tenant_card_units(id, card_id, unit_id, lives_from, created_at) VALUES (?, ?, ?, ?, ?)",
                 (new_id(), card_id, unit_id, since, now_iso()))
    _bump(conn, card_id)
    activity.record(conn, action="card.unit_added", actor=actor, card_id=card_id, unit_id=unit_id, building_id=card["building_id"],
                    detail={"via": via, **({"lives_from": since} if since else {})})
    _audit_on(conn, actor, "unit_added", card, unit_id, via)
    return store.get_card(conn, card_id) or {}


def _check_target(conn: sqlite3.Connection, card: dict[str, Any], unit: dict[str, Any]) -> None:
    from . import store

    if unit["id"] == card["unit_id"]:
        raise _err("tenants_unit_is_home")
    if unit["building_id"] != card["building_id"]:
        raise _err("tenants_unit_other_building")
    if unit["kind"] == "vacant":
        raise _err("tenants_unit_vacant", unit=unit["label"], unit_name=names(conn).of(unit))
    held = [r[0] for r in conn.execute("SELECT unit_id FROM tenant_card_units WHERE card_id = ?", (card["id"],))]
    if unit["id"] in held:
        raise _err("tenants_unit_linked")
    if len(held) >= EXTRA_UNITS_MAX:
        raise _err("tenants_units_full", limit=EXTRA_UNITS_MAX)
    store.check_phone_rules(conn, unit, card["phone_key"], exclude_card=card["id"])


def add_current(conn: sqlite3.Connection, card_id: str, unit_id: str, *, actor: Actor, via: str) -> dict[str, Any]:
    """`add` at the card's current revision - for the file import, whose plan was checked against the building's cards token."""
    row = conn.execute("SELECT revision FROM tenant_cards WHERE id = ?", (card_id,)).fetchone()
    if row is None:
        from .store import TenantsError

        raise TenantsError("tenants_card_gone", 404)
    return add(conn, card_id, int(row["revision"]), unit_id, actor=actor, via=via)


def remove(conn: sqlite3.Connection, card_id: str, revision: int, unit_id: str, *, actor: Actor, via: str = "management") -> dict[str, Any]:
    """Remove `unit_id` from the card's extra units (404 when the card does not hold it)."""
    from . import store

    card = store._live_for_write(conn, card_id, revision)
    cur = conn.execute("DELETE FROM tenant_card_units WHERE card_id = ? AND unit_id = ?", (card_id, unit_id))
    if cur.rowcount != 1:
        raise store.TenantsError("tenants_unit_gone", 404)
    _bump(conn, card_id)
    activity.record(conn, action="card.unit_removed", actor=actor, card_id=card_id, unit_id=unit_id, building_id=card["building_id"],
                    detail={"via": via})
    _audit_on(conn, actor, "unit_removed", card, unit_id, via)
    return store.get_card(conn, card_id) or {}


def _audit_on(conn: sqlite3.Connection, actor: Actor, action: str, card: dict[str, Any], unit_id: str, via: str) -> None:
    if actor.principal is None:
        return
    from ...audit import audit

    audit(conn, actor=actor.principal, action=f"tenants.card.{action}", decision="allowed", resource_type="tenant_card", resource_id=card["id"],
          request_id=actor.request_id, details={"unit": unit_id, "building": card["building_id"], "via": via})


def check_number_everywhere(conn: sqlite3.Connection, card: dict[str, Any], key: str) -> None:
    """A new number of a card: the apartment rules of every extra unit hold too (the home unit is the caller's own check)."""
    from . import store

    for u in extra_units(conn, [card["id"]]).get(card["id"], []):
        store.check_phone_rules(conn, {"id": u["unit_id"], "building_id": u["building_id"]}, key, exclude_card=card["id"])


def on_move(conn: sqlite3.Connection, card: dict[str, Any], target: dict[str, Any]) -> None:
    """Before a card's home moves to `target`: another building is refused while the card holds extra units; one of its own extra
    units becomes home (its link is dropped)."""
    held = [r[0] for r in conn.execute("SELECT unit_id FROM tenant_card_units WHERE card_id = ?", (card["id"],))]
    if not held:
        return
    if target["building_id"] != card["building_id"]:
        raise _err("tenants_card_has_units", units=len(held))
    if target["id"] in held:
        conn.execute("DELETE FROM tenant_card_units WHERE card_id = ? AND unit_id = ?", (card["id"], target["id"]))


def relink_unit(conn: sqlite3.Connection, unit_id: str, target: dict[str, Any], *, actor: Actor, via: str) -> int:
    """The links to `unit_id` follow the unit to `target` (a merge, or a removal with a target), inside the caller's transaction: a link
    of a card whose home is the target, or that already holds the target, is dropped; any other points to the target, under the
    target's number rules (a refusal names the card, never the number). Links of removed cards are dropped. Returns the links moved."""
    from . import store
    from .gate_payments import today

    moved = 0
    for r in conn.execute("SELECT l.id, l.card_id, l.lives_from, c.unit_id AS home, c.removed_at, c.phone_key, c.name FROM tenant_card_units l "
                          "JOIN tenant_cards c ON c.id = l.card_id WHERE l.unit_id = ? ORDER BY l.created_at, l.id", (unit_id,)).fetchall():
        has_target = conn.execute("SELECT 1 FROM tenant_card_units WHERE card_id = ? AND unit_id = ?", (r["card_id"], target["id"])).fetchone()
        if r["removed_at"] or r["home"] == target["id"] or has_target:
            conn.execute("DELETE FROM tenant_card_units WHERE id = ?", (r["id"],))
            continue
        try:
            store.check_phone_rules(conn, target, r["phone_key"], exclude_card=r["card_id"])
        except store.TenantsError as e:
            if e.code == "tenants_phone_taken":
                raise store.TenantsError("tenants_move_phone_taken", 409, {"card": r["card_id"], "name": r["name"], "unit": target["label"],
                                                                                "unit_name": names(conn).of(target)}) from e
            if e.code == "tenants_phone_limit":
                raise store.TenantsError("tenants_move_phone_limit", 409, {"limit": e.details.get("limit"), "unit": target["label"],
                                                                                "unit_name": names(conn).of(target)}) from e
            raise
        # TENANTS-MOVE-START-DATE-2730: the person arrives in the target today - its rows of the people who lived there before are not theirs
        since = max(r["lives_from"] or "", today(conn))
        conn.execute("UPDATE tenant_card_units SET unit_id = ?, lives_from = ? WHERE id = ?", (target["id"], since, r["id"]))
        _bump(conn, r["card_id"])
        activity.record(conn, action="card.unit_removed", actor=actor, card_id=r["card_id"], unit_id=unit_id, building_id=target["building_id"],
                        detail={"via": via})
        activity.record(conn, action="card.unit_added", actor=actor, card_id=r["card_id"], unit_id=target["id"], building_id=target["building_id"],
                        detail={"via": via, **({"lives_from": {"changed": True}} if since != r["lives_from"] else {})})
        moved += 1
    return moved


def delete_for_card(conn: sqlite3.Connection, card_id: str) -> int:
    """The purge and the erasure of a card: its links go (the activity rows stay, content-free)."""
    return conn.execute("DELETE FROM tenant_card_units WHERE card_id = ?", (card_id,)).rowcount
