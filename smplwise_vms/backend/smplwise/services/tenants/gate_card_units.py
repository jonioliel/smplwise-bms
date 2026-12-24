"""TENANTS-MULTI-UNIT (docs/changes/TENANTS-MULTI-UNIT.md): the read of a card's extra units that both sides use - the operator
(services/tenants/card_units.py, which holds the writes and the rules) and the residents' gate (`/api/me`, the payments, the
inquiries). A gate module, so it imports nothing beyond the gate's allow-list: it reads, never writes, and takes card ids that the
caller already holds (the session's own cards on the gate)."""
from __future__ import annotations

import sqlite3
from typing import Any

from .gate_devices import today
from .gate_unit_names import names, unit_names

_LINK_SQL = ("SELECT l.card_id, l.unit_id, l.lives_from, l.created_at, u.label, u.kind, u.type_key, u.floor_id, f.building_id FROM tenant_card_units l "
             "JOIN tenant_units u ON u.id = l.unit_id JOIN floors f ON f.id = u.floor_id "
             "WHERE u.deleted_at IS NULL AND f.deleted_at IS NULL")


def extra_units(conn: sqlite3.Connection, card_ids: list[str]) -> dict[str, list[dict[str, Any]]]:
    """{card id: [{unit_id, label, name, floor_id, building_id, lives_from, added_at}]} - the live extra units of these cards in the
    building's order (the lowest floor first, then the unit's order and label); a card without one is absent."""
    out: dict[str, list[dict[str, Any]]] = {}
    ids = sorted(set(card_ids))
    namer = None
    for i in range(0, len(ids), 400):
        chunk = ids[i:i + 400]
        rows = conn.execute(f"{_LINK_SQL} AND l.card_id IN ({','.join('?' * len(chunk))}) ORDER BY f.level, u.sort_order, u.label, u.id", chunk)
        for r in rows:
            namer = namer or names(conn)  # UNIT-TYPES-2780: each unit's own name ("חניה 5"), the types read once and only when needed
            out.setdefault(r["card_id"], []).append({"unit_id": r["unit_id"], "label": r["label"], "name": namer.of(r), "floor_id": r["floor_id"],
                                                     "building_id": r["building_id"], "lives_from": r["lives_from"], "added_at": r["created_at"]})
    return out


def units_of_cards(conn: sqlite3.Connection, cards: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Every unit of these cards (each card row with `id`, `unit_id`, `unit_label`, `building_id`): the home unit first, then its extra
    units, without one whose first day has not come (RESIDENT-FIRST-DAY-2800) - [{card, unit_id, label, name, building_id, extra, lives_from, added_at}] (`lives_from` and `added_at` of an extra unit only; None
    for a home unit, whose dates are the card's own)."""
    extras = extra_units(conn, [c["id"] for c in cards])
    day = today(conn) if any(u["lives_from"] for of in extras.values() for u in of) else ""
    homes = unit_names(conn, [c["unit_id"] for c in cards])
    out: list[dict[str, Any]] = []
    for c in cards:
        out.append({"card": c, "unit_id": c["unit_id"], "label": c["unit_label"], "name": homes.get(c["unit_id"]), "building_id": c["building_id"], "extra": False, "lives_from": None,
                    "added_at": None})
        out.extend({"card": c, "unit_id": u["unit_id"], "label": u["label"], "name": u["name"], "building_id": u["building_id"], "extra": True,
                    "lives_from": u["lives_from"], "added_at": u["added_at"]} for u in extras.get(c["id"], []) if (u["lives_from"] or "") <= day)
    return out
