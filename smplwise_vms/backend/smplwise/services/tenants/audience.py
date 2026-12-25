"""TENANTS-MSG-2690: who a message to residents goes to (CR-TENANTS-2690 section 8.1 `AudienceRule`, section 13 "Messages").

A message goes to ONE building. The audience is a rule over that building's live resident cards:

* places: the chosen units, plus every unit on the chosen floors; nothing chosen = the whole building (the building picture of the
  messages screen chooses floors and units; a ready rule alone takes the whole building);
* the ready rule (`READY_RULES`): everybody, owners, tenants, the committee, businesses, or the residents without the app (no active
  paired phone on the card's number);
* optional roles: only cards with one of these roles.

Ids are checked against the building: a floor or a unit of another building (or one that does not exist) answers "not found" - never
"forbidden", so ids are not probed. Cards are people, not numbers: a number shared by two cards in the audience still makes two people
(each card is a recipient row; the WhatsApp interface sends per card). Nothing here reads a phone number.

TENANTS-MULTI-UNIT: a card is in the audience when its home unit OR one of its extra units is in the chosen places - and it is ONE
recipient however many of its units the rule covers (the item keeps the first of its units that the rule covers, the home unit first)."""
from __future__ import annotations

import sqlite3
from typing import Any

from . import gate_devices  # noqa: F401 - registers the device counter (row GATE) before the first count
from .gate_unit_names import add_names
from .model import CARD_ROLES, COMMITTEE_ROLES, FieldInvalid
from .registry import device_counts

READY_RULES: tuple[str, ...] = ("all", "owners", "tenants", "committee", "business", "without_app")
RULE_ROLES: dict[str, frozenset[str]] = {
    "owners": frozenset({"owner"}),
    "tenants": frozenset({"tenant"}),
    "committee": COMMITTEE_ROLES,
    "business": frozenset({"business"}),
}
MAX_IDS = 500
KEYS = frozenset({"rule", "floors", "units", "roles"})


class Unknown(LookupError):
    """A floor or unit id that is not a live one of the message's building (the route answers the uniform 404)."""


def _ids(value: Any, field: str) -> list[str]:
    if value is None:
        return []
    if not isinstance(value, list) or len(value) > MAX_IDS or not all(isinstance(x, str) and 0 < len(x) <= 64 for x in value):
        raise FieldInvalid(f"audience.{field}", "invalid")
    return sorted(set(value))


def clean(conn: sqlite3.Connection, building_id: str, raw: Any) -> dict[str, Any]:
    """The audience rule as stored and hashed: {"rule", "floors", "units", "roles"} with sorted, de-duplicated ids that all belong to
    the building. Raises FieldInvalid (422) for a malformed rule, Unknown (404) for an id outside the building."""
    if raw is None:
        raw = {}
    if not isinstance(raw, dict) or set(raw) - KEYS:
        raise FieldInvalid("audience", "invalid")
    rule = raw.get("rule", "all")
    if rule not in READY_RULES:
        raise FieldInvalid("audience.rule", "invalid")
    floors, units = _ids(raw.get("floors"), "floors"), _ids(raw.get("units"), "units")
    roles = raw.get("roles") or []
    if not isinstance(roles, list) or not all(isinstance(r, str) and r in CARD_ROLES for r in roles):
        raise FieldInvalid("audience.roles", "invalid")
    if floors:
        marks = ",".join("?" * len(floors))
        found = {r[0] for r in conn.execute(f"SELECT id FROM floors WHERE id IN ({marks}) AND building_id = ? AND deleted_at IS NULL",
                                            (*floors, building_id))}
        if found != set(floors):
            raise Unknown("floor")
    if units:
        marks = ",".join("?" * len(units))
        found = {r[0] for r in conn.execute(
            f"SELECT u.id FROM tenant_units u JOIN floors f ON f.id = u.floor_id WHERE u.id IN ({marks}) AND f.building_id = ? "
            "AND u.deleted_at IS NULL AND f.deleted_at IS NULL", (*units, building_id))}
        if found != set(units):
            raise Unknown("unit")
    return {"rule": rule, "floors": floors, "units": units, "roles": sorted(set(roles))}


_CARDS = ("SELECT c.*, u.label AS unit_label, u.floor_id AS floor_id, f.building_id AS building_id, f.level AS level "
          "FROM tenant_cards c JOIN tenant_units u ON u.id = c.unit_id JOIN floors f ON f.id = u.floor_id "
          "JOIN buildings b ON b.id = f.building_id "
          "WHERE c.removed_at IS NULL AND u.deleted_at IS NULL AND f.deleted_at IS NULL AND b.deleted_at IS NULL")


def _with_devices(conn: sqlite3.Connection, cards: list[dict[str, Any]]) -> list[dict[str, Any]]:
    counts = device_counts(conn, [c["id"] for c in cards])
    for c in cards:
        c["devices"] = counts.get(c["id"], 0)
    return add_names(conn, cards)


def resolve_cards(conn: sqlite3.Connection, card_ids: list[str]) -> list[dict[str, Any]]:
    """The live cards among these ids (a reminder: the recipients who did not read - a card removed since the send is left out; a card
    moved since keeps its place in the message it received), with the same fields as `resolve`."""
    if not card_ids:
        return []
    rows = conn.execute(f"{_CARDS} AND c.id IN ({','.join('?' * len(card_ids))}) ORDER BY f.level, u.label, c.name, c.id", card_ids).fetchall()
    return _with_devices(conn, [dict(r) for r in rows])


_LINKED = ("SELECT c.*, u.id AS place_id, u.label AS unit_label, u.floor_id AS floor_id, f.building_id AS building_id, f.level AS level "
           "FROM tenant_card_units l JOIN tenant_cards c ON c.id = l.card_id JOIN tenant_units u ON u.id = l.unit_id "
           "JOIN floors f ON f.id = u.floor_id JOIN buildings b ON b.id = f.building_id JOIN tenant_units hu ON hu.id = c.unit_id "
           "WHERE c.removed_at IS NULL AND u.deleted_at IS NULL AND hu.deleted_at IS NULL AND f.deleted_at IS NULL AND b.deleted_at IS NULL")


def _linked(conn: sqlite3.Connection, building_id: str, rule: dict[str, Any], roles: set[str] | None, have: set[str],
            only: set[tuple[str, str]] | None = None, day: str | None = None) -> list[dict[str, Any]]:
    """TENANTS-MULTI-UNIT: the live cards the rule reaches only through an extra unit (not already in `have`), each once, with the
    first such unit in the building's order as its place (`unit_id`, `unit_label`, `floor_id`, `level`)."""
    sql = f"{_LINKED} AND f.building_id = ?"
    args: list[Any] = [building_id]
    if day is not None:
        sql += " AND COALESCE(c.lives_from, '') <= ? AND COALESCE(l.lives_from, '') <= ?"
        args += [day, day]
    places: list[str] = []
    if rule["units"]:
        places.append(f"l.unit_id IN ({','.join('?' * len(rule['units']))})")
        args.extend(rule["units"])
    if rule["floors"]:
        places.append(f"u.floor_id IN ({','.join('?' * len(rule['floors']))})")
        args.extend(rule["floors"])
    if places:
        sql += " AND (" + " OR ".join(places) + ")"
    if roles is not None:
        sql += f" AND c.role IN ({','.join('?' * len(roles))})"
        args.extend(sorted(roles))
    out: list[dict[str, Any]] = []
    for r in conn.execute(sql + " ORDER BY f.level, f.sort_order, u.sort_order, u.label, c.id", args).fetchall():
        if r["id"] in have or (only is not None and (r["id"], r["place_id"]) not in only):
            continue
        have.add(r["id"])
        row = dict(r)
        row["unit_id"] = row.pop("place_id")
        out.append(row)
    return out


def resolve(conn: sqlite3.Connection, building_id: str, rule: dict[str, Any], only: set[tuple[str, str]] | None = None,
            day: str | None = None) -> list[dict[str, Any]]:
    """The live cards the (clean) rule selects, in the building picture's order (floor level, unit, name). Each item carries what
    the channel plan needs - the card row of services/tenants/store (`phone` / `phone_key` stay on the server; the views never copy
    them) plus `unit_label`, `unit_name` (UNIT-TYPES-2780), `floor_id`, `level` and `devices` (active paired phones of the card's number).
    `only` (TENANT-DOCUMENTS-2820): the same rule asked about these (card, unit) places alone - a resident's own,
    each a place where the resident is already; the card is answered by the first of them the rule reaches.
    `day` (the same row): without a card, or an extra unit, whose first day is after it - they reach nothing on the gate yet either."""
    sql = f"{_CARDS} AND f.building_id = ?"
    args: list[Any] = [building_id]
    if day is not None:
        sql += " AND COALESCE(c.lives_from, '') <= ?"
        args.append(day)
    if only is not None:
        if not only:
            return []
        ids = sorted({card_id for card_id, _unit in only})
        sql += f" AND c.id IN ({','.join('?' * len(ids))})"
        args.extend(ids)
    places: list[str] = []
    if rule["units"]:
        places.append(f"c.unit_id IN ({','.join('?' * len(rule['units']))})")
        args.extend(rule["units"])
    if rule["floors"]:
        places.append(f"u.floor_id IN ({','.join('?' * len(rule['floors']))})")
        args.extend(rule["floors"])
    if places:
        sql += " AND (" + " OR ".join(places) + ")"
    roles = set(rule["roles"]) if rule["roles"] else None
    ready = RULE_ROLES.get(rule["rule"])
    if ready is not None:
        roles = (roles & ready) if roles is not None else set(ready)
    if roles is not None:
        if not roles:
            return []
        sql += f" AND c.role IN ({','.join('?' * len(roles))})"
        args.extend(sorted(roles))
    sql += " ORDER BY f.level, f.sort_order, u.sort_order, u.label, c.name, c.id"
    found = [dict(r) for r in conn.execute(sql, args).fetchall() if only is None or (r["id"], r["unit_id"]) in only]
    found += _linked(conn, building_id, rule, roles, {c["id"] for c in found}, only, day)
    cards = _with_devices(conn, found)
    if rule["rule"] == "without_app":
        cards = [c for c in cards if c["devices"] == 0]
    return cards
