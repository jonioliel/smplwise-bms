"""TENANTS-CORE-2690: units and resident cards (CR-TENANTS-2690 section 5.1). Every write runs on the caller's write connection (one
transaction), bumps the row's revision, writes its activity row (activity.record) and tells the card hooks (registry.card_event).

Rules held here:
* a unit's label is unique per building among live units (case-insensitive); a unit with live cards is never removed;
* a number is stored once per apartment among live cards (also a partial unique index), and an apartment holds at most X distinct
  numbers (setting `pairing.phones_per_unit`, per-building override) - enforced on create, edit and move (row STRUCT's import calls
  the same `check_phone_rules`);
* the number is stored as digits and as its keyed hash under the messaging key (`phone_key`, the only column the gate looks up);
* a change of the number clears "number confirmed" and the WhatsApp consent and tells the hooks (`phone_changed`; row GATE ends the
  card's pairings there); a move tells them `moved`, a removal `removed`;
* a removed card is a tombstone (`removed_at`) until the purge of row PRIVACY;
* a stale revision is refused (`tenants_card_moved` / `tenants_unit_moved`, 409).
No door code is stored in phase 1A (CR section 18 question 1, recommendation adopted)."""
from __future__ import annotations

import datetime as dt
import hashlib
import sqlite3
from collections.abc import Iterable
from pathlib import Path
from typing import Any

from ...db import database_of, new_id, now_iso
from ..timeutil import site_zone
from . import activity, card_units, gate_number_watch, registry
from . import settings_doc as sd
from .activity import Actor
from .model import (CARD_ROLES, CONSENT, ENTRANCE_MAX, LABEL_MAX, LANGS, NAME_MAX, NOTE_MAX, UNIT_KINDS, FieldInvalid, choice,
                    clean_text, date_or_none, is_test_phone, normalise_phone, tail2)

CARD_FIELDS: tuple[str, ...] = ("name", "role", "phone", "lang", "lives_from", "lives_until", "note", "wa_consent", "marketing_consent")


class TenantsError(Exception):
    """A refused write: `code` (the API code), `status` (409 / 404 / 422) and optional `details`."""

    def __init__(self, code: str, status: int = 409, details: dict[str, Any] | None = None):
        super().__init__(code)
        self.code = code
        self.status = status
        self.details = details or {}


# ---------------------------------------------------------------- helpers

def phone_key(conn: sqlite3.Connection, digits: str) -> str:
    """The keyed hash of a number under the messaging key - the same recipient key the shared send ledger uses. Fails closed: an
    unreadable key raises (no weak hash is ever stored)."""
    if not digits:
        return ""
    from .. import messaging_runtime as mr

    db = database_of(conn)
    if db is None:
        raise RuntimeError("no database for the messaging key")
    key = mr.messaging_key(Path(db.path).parent)
    if not key:
        raise RuntimeError("messaging key unavailable")
    return mr.recipient_key(key, digits)


def _change(before: Any, after: Any) -> dict[str, Any]:
    """`{"from", "to"}` for the activity log, or `{"changed": true}` when a value is not content-free (a long text, a digit run)."""
    try:
        activity.content_free({"from": before, "to": after})
    except ValueError:
        return {"changed": True}
    return {"from": before, "to": after}


def _row(r: sqlite3.Row | None) -> dict[str, Any] | None:
    return dict(r) if r is not None else None


# ---------------------------------------------------------------- units

_UNIT_SQL = ("SELECT u.*, f.building_id AS building_id FROM tenant_units u JOIN floors f ON f.id = u.floor_id "
             "JOIN buildings b ON b.id = f.building_id")


def get_unit(conn: sqlite3.Connection, unit_id: str) -> dict[str, Any] | None:
    """A live unit on a live floor of a live building, with its `building_id`; None otherwise."""
    return _row(conn.execute(f"{_UNIT_SQL} WHERE u.id = ? AND u.deleted_at IS NULL AND f.deleted_at IS NULL AND b.deleted_at IS NULL",
                             (unit_id,)).fetchone())


def create_unit(conn: sqlite3.Connection, *, floor_id: str, label: str, kind: str | None = None, entrance: str = "", sort_order: int = 0,
                actor: Actor, type_key: str | None = None, vacant: bool = False) -> dict[str, Any]:
    """A unit on a floor. UNIT-TYPES-2780: `type_key` is what it is (unit_types.check_type) and `vacant` its state; `kind` alone is the
    way every caller wrote it before. With neither, the unit takes the floor's or the building's default type."""
    from . import unit_types
    from .access import building_of_floor

    building_id = building_of_floor(conn, floor_id)
    if building_id is None:
        raise TenantsError("tenants_floor_gone", 404)
    label = clean_text(label, "label", max_len=LABEL_MAX, required=True)
    if kind is not None:
        choice(kind, "kind", UNIT_KINDS)
    types = unit_types.live_types(conn)
    if type_key is not None:
        unit_types.check_type(types, type_key)
    elif kind is None:
        type_key = unit_types.default_for(conn, building_id, floor_id)
    elif kind != "vacant":
        type_key = kind
    else:
        type_key = unit_types.configured(conn, building_id, floor_id)
    if kind is None:
        label = unit_types.own_label(conn, type_key, label)
    kind, stored = unit_types.columns(types, type_key, vacant or kind == "vacant")
    entrance = clean_text(entrance or "", "entrance", max_len=ENTRANCE_MAX)
    if isinstance(sort_order, bool) or not isinstance(sort_order, int):
        raise FieldInvalid("sort_order", "integer")
    if unit_types.label_taken(conn, building_id, label, type_key):
        raise TenantsError("tenants_label_taken", 409, {"field": "label"})
    uid, now = new_id(), now_iso()
    conn.execute("INSERT INTO tenant_units(id, floor_id, label, kind, type_key, entrance, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                 (uid, floor_id, label, kind, stored, entrance, sort_order, now, now))
    activity.record(conn, action="unit.created", actor=actor, unit_id=uid, building_id=building_id, detail={"kind": kind, **({"type": stored} if stored else {})})
    return get_unit(conn, uid) or {}


AREA_MAX = 10_000_000  # TENANTS-PAY-BY-SIZE-2730: hundredths of a square metre (100,000 m2; migration 0254 holds the same cap)


def clean_area(value: Any) -> int | None:
    """A unit's area in hundredths of a square metre (8550 = 85.50 m2), 1 .. AREA_MAX; None clears it."""
    if value is None:
        return None
    if isinstance(value, bool) or not isinstance(value, int) or not 1 <= value <= AREA_MAX:
        raise FieldInvalid("area_centi", "area")
    return value


def update_unit(conn: sqlite3.Connection, unit_id: str, revision: int, patch: dict[str, Any], *, actor: Actor) -> dict[str, Any]:
    """Rename / change kind / entrance / order / floor (inside the same building) / area (TENANTS-PAY-BY-SIZE-2730: what a demand by
    area prices the unit by; None clears it); cards and pairings stay with the unit. UNIT-TYPES-2780: `type` (what it is) and `vacant`
    (its state) are written apart - a vacant unit keeps its type; `kind`, the older way, names the built-in type or `vacant`."""
    from . import unit_types
    from .access import building_of_floor

    unit = get_unit(conn, unit_id)
    if unit is None:
        raise TenantsError("tenants_unit_gone", 404)
    if unit["revision"] != revision:
        raise TenantsError("tenants_unit_moved", 409)
    new = dict(unit)
    if "label" in patch:
        new["label"] = clean_text(patch["label"], "label", max_len=LABEL_MAX, required=True)
    types = unit_types.load(conn)
    was = new_type = unit_types.type_key_of(types, unit)
    if {"kind", "type", "vacant"} & set(patch):
        vacant = unit["kind"] == "vacant"
        if "kind" in patch:
            vacant = choice(patch["kind"], "kind", UNIT_KINDS) == "vacant"
            new_type = new_type if vacant else patch["kind"]
        if "type" in patch:
            new_type = unit_types.check_type(types, patch["type"])
        if "vacant" in patch:
            vacant = bool(patch["vacant"])
        if new_type is None and not vacant:  # it was vacant before types existed: what the floor or the building says
            new_type = unit_types.default_for(conn, unit["building_id"], unit["floor_id"])
        new["kind"], new["type_key"] = unit_types.columns(types, new_type, vacant)
    if "entrance" in patch:
        new["entrance"] = clean_text(patch["entrance"] or "", "entrance", max_len=ENTRANCE_MAX)
    if "sort_order" in patch:
        if isinstance(patch["sort_order"], bool) or not isinstance(patch["sort_order"], int):
            raise FieldInvalid("sort_order", "integer")
        new["sort_order"] = patch["sort_order"]
    if "area_centi" in patch:
        new["area_centi"] = clean_area(patch["area_centi"])
    if "floor_id" in patch and patch["floor_id"] != unit["floor_id"]:
        if building_of_floor(conn, patch["floor_id"]) != unit["building_id"]:
            raise TenantsError("tenants_floor_gone", 404)
        new["floor_id"] = patch["floor_id"]
    if "label" in patch and "kind" not in patch:
        new["label"] = unit_types.own_label(conn, new_type, new["label"])
    if (new["label"] != unit["label"] or new_type != was) and unit_types.label_taken(conn, unit["building_id"], new["label"], new_type, exclude=unit_id):
        raise TenantsError("tenants_label_taken", 409, {"field": "label"})
    changed = {k: _change(unit[k], new[k]) for k in ("label", "kind", "entrance", "sort_order", "floor_id", "area_centi") if unit[k] != new[k]}
    if unit["type_key"] != new["type_key"]:
        changed["type"] = {"from": was, "to": new_type}
    if not changed:
        return unit
    conn.execute("UPDATE tenant_units SET label = ?, kind = ?, type_key = ?, entrance = ?, sort_order = ?, floor_id = ?, area_centi = ?, updated_at = ?, "
                 "revision = revision + 1 WHERE id = ?",
                 (new["label"], new["kind"], new["type_key"], new["entrance"], new["sort_order"], new["floor_id"], new["area_centi"], now_iso(), unit_id))
    activity.record(conn, action="unit.updated", actor=actor, unit_id=unit_id, building_id=unit["building_id"], detail=changed)
    return get_unit(conn, unit_id) or {}


def remove_unit(conn: sqlite3.Connection, unit_id: str, revision: int, *, actor: Actor) -> None:
    unit = get_unit(conn, unit_id)
    if unit is None:
        raise TenantsError("tenants_unit_gone", 404)
    if unit["revision"] != revision:
        raise TenantsError("tenants_unit_moved", 409)
    if conn.execute("SELECT 1 FROM tenant_cards WHERE unit_id = ? AND removed_at IS NULL", (unit_id,)).fetchone() or card_units.live_link_count(conn, unit_id):
        raise TenantsError("tenants_unit_has_cards", 409)
    now = now_iso()
    conn.execute("UPDATE tenant_units SET deleted_at = ?, updated_at = ?, revision = revision + 1 WHERE id = ?", (now, now, unit_id))
    activity.record(conn, action="unit.removed", actor=actor, unit_id=unit_id, building_id=unit["building_id"])


def structure(conn: sqlite3.Connection, building_id: str) -> dict[str, Any]:
    """The building picture: its live floors from the tree in level order (the screen draws the highest on top), their live units
    with the live card count of each (the cards that hold the unit as an extra unit included - TENANTS-MULTI-UNIT), and a revision
    token of the whole structure (any unit write changes it)."""
    floors = conn.execute("SELECT id, name, level FROM floors WHERE building_id = ? AND deleted_at IS NULL ORDER BY level, sort_order, name",
                          (building_id,)).fetchall()
    units = conn.execute(
        "SELECT u.*, (SELECT COUNT(*) FROM tenant_cards c WHERE c.unit_id = u.id AND c.removed_at IS NULL) "
        "+ (SELECT COUNT(*) FROM tenant_card_units l JOIN tenant_cards c ON c.id = l.card_id WHERE l.unit_id = u.id AND c.removed_at IS NULL) AS cards "
        "FROM tenant_units u JOIN floors f ON f.id = u.floor_id WHERE f.building_id = ? AND f.deleted_at IS NULL AND u.deleted_at IS NULL "
        "ORDER BY u.sort_order, u.label", (building_id,)).fetchall()
    by_floor: dict[str, list[dict[str, Any]]] = {}
    for u in units:
        by_floor.setdefault(u["floor_id"], []).append(dict(u))
    token = hashlib.sha256("|".join(sorted(f"{u['id']}:{u['revision']}:{u['floor_id']}" for u in units)).encode()).hexdigest()[:16]
    return {"floors": [{"id": f["id"], "name": f["name"], "level": f["level"], "units": by_floor.get(f["id"], [])} for f in floors],
            "revision": token}


def people(places: Iterable[tuple[str, str]]) -> tuple[dict[str, int], int]:
    """({floor id: how many people}, how many together) of (floor id, card id) pairs, one for every unit somebody holds. A person counts once
    on a floor and once in the building, however many units are his; on two floors he is on both (TENANT-COUNT-2800). Every total of
    people over more than one unit comes from here - the units' own counts are not added up."""
    floors: dict[str, set[str]] = {}
    for floor_id, card_id in places:
        floors.setdefault(floor_id, set()).add(card_id)
    return {f: len(ids) for f, ids in floors.items()}, len(set().union(*floors.values()))


def today(conn: sqlite3.Connection) -> str:
    """The installation's local calendar date, `YYYY-MM-DD`."""
    return dt.datetime.now(site_zone(conn)).date().isoformat()


# Who is counted as living in a unit on the day `:on`: the card is not removed and its last day has not passed (residents.status_of says "former" of
# the others, also before the nightly pass of the retention removes them). One rule for every number of people a screen shows (SMALL-FINDINGS-2810).
# What a removal or a merge asks about is every card that still stands in the unit, and does not come from here.
_LIVES = "c.removed_at IS NULL AND (COALESCE(c.lives_until, '') = '' OR c.lives_until >= :on)"


def living(conn: sqlite3.Connection, building_id: str) -> list[tuple[str, str, str]]:
    """(floor id, unit id, card id) of every live unit somebody lives in today, as the home of the card or as an extra unit. `people` counts them."""
    live = f"WHERE f.building_id = :b AND f.deleted_at IS NULL AND u.deleted_at IS NULL AND {_LIVES}"
    return [(r[0], r[1], r[2]) for r in conn.execute(
        f"SELECT u.floor_id, u.id, c.id FROM tenant_cards c JOIN tenant_units u ON u.id = c.unit_id JOIN floors f ON f.id = u.floor_id {live} "
        "UNION SELECT u.floor_id, u.id, c.id FROM tenant_card_units l JOIN tenant_cards c ON c.id = l.card_id JOIN tenant_units u ON u.id = l.unit_id "
        f"JOIN floors f ON f.id = u.floor_id {live}", {"b": building_id, "on": today(conn)})]


def unit_people(conn: sqlite3.Connection, unit_id: str) -> tuple[int, int]:
    """(the cards that stand in the unit, how many of them live there today) - its home cards and the cards that hold it as an extra unit."""
    r = conn.execute(
        f"SELECT COUNT(*), COALESCE(SUM({_LIVES}), 0) FROM tenant_cards c WHERE c.removed_at IS NULL "
        "AND (c.unit_id = :u OR c.id IN (SELECT l.card_id FROM tenant_card_units l WHERE l.unit_id = :u))", {"u": unit_id, "on": today(conn)}).fetchone()
    return int(r[0]), int(r[1])


def counts(conn: sqlite3.Connection) -> dict[str, dict[str, int]]:
    """{building id: {floors, units, cards}} over live rows (a card is counted at its home unit, so once, while the person lives there)."""
    out: dict[str, dict[str, int]] = {}
    for r in conn.execute("SELECT building_id, COUNT(*) FROM floors WHERE deleted_at IS NULL GROUP BY building_id"):
        out.setdefault(r[0], {"floors": 0, "units": 0, "cards": 0})["floors"] = r[1]
    for r in conn.execute("SELECT f.building_id, COUNT(*) FROM tenant_units u JOIN floors f ON f.id = u.floor_id "
                          "WHERE u.deleted_at IS NULL AND f.deleted_at IS NULL GROUP BY f.building_id"):
        out.setdefault(r[0], {"floors": 0, "units": 0, "cards": 0})["units"] = r[1]
    for r in conn.execute("SELECT f.building_id, COUNT(*) FROM tenant_cards c JOIN tenant_units u ON u.id = c.unit_id JOIN floors f ON f.id = u.floor_id "
                          f"WHERE {_LIVES} AND u.deleted_at IS NULL AND f.deleted_at IS NULL GROUP BY f.building_id", {"on": today(conn)}):
        out.setdefault(r[0], {"floors": 0, "units": 0, "cards": 0})["cards"] = r[1]
    return out


# ---------------------------------------------------------------- cards

_CARD_SQL = ("SELECT c.*, u.floor_id AS floor_id, f.building_id AS building_id FROM tenant_cards c JOIN tenant_units u ON u.id = c.unit_id "
             "JOIN floors f ON f.id = u.floor_id JOIN buildings b ON b.id = f.building_id")


def get_card(conn: sqlite3.Connection, card_id: str) -> dict[str, Any] | None:
    """A live card (not removed) of a live unit, with its floor and building; None otherwise."""
    return _row(conn.execute(f"{_CARD_SQL} WHERE c.id = ? AND c.removed_at IS NULL AND u.deleted_at IS NULL AND f.deleted_at IS NULL "
                             "AND b.deleted_at IS NULL", (card_id,)).fetchone())


def card_row(conn: sqlite3.Connection, card_id: str) -> dict[str, Any] | None:
    """A card in any state - live, removed, purged, or of a deleted apartment, floor or building - with its floor and building; None
    when it does not exist (TENANTS-PRIVACY-DEPARTED-FOLLOWUPS-2730: the sender's check of a notice to a card removed within the wait)."""
    return _row(conn.execute(f"{_CARD_SQL} WHERE c.id = ?", (card_id,)).fetchone())


def cards_of_unit(conn: sqlite3.Connection, unit_id: str) -> list[dict[str, Any]]:
    return [dict(r) for r in conn.execute(f"{_CARD_SQL} WHERE c.unit_id = ? AND c.removed_at IS NULL ORDER BY c.created_at, c.id", (unit_id,))]


def check_phone_rules(conn: sqlite3.Connection, unit: dict[str, Any], key: str, *, exclude_card: str | None = None) -> None:
    """Once per apartment, and at most X distinct numbers per apartment (the building's effective `pairing.phones_per_unit`). The
    apartment's people are its live cards and the live cards that hold it as an extra unit (TENANTS-MULTI-UNIT)."""
    if not key:
        return
    others = conn.execute("SELECT phone_key FROM tenant_cards WHERE unit_id = ? AND removed_at IS NULL AND phone_key != '' AND id != ? "
                          "UNION ALL SELECT c.phone_key FROM tenant_card_units l JOIN tenant_cards c ON c.id = l.card_id "  # TENANTS-MULTI-UNIT
                          "WHERE l.unit_id = ? AND c.removed_at IS NULL AND c.phone_key != '' AND c.id != ?",
                          (unit["id"], exclude_card or "", unit["id"], exclude_card or "")).fetchall()
    keys = {r[0] for r in others}
    if key in keys:
        raise TenantsError("tenants_phone_taken", 409, {"field": "phone"})
    limit = int(sd.effective(conn, "pairing.phones_per_unit", unit["building_id"]))
    if len(keys) + 1 > limit:
        raise TenantsError("tenants_phone_limit", 409, {"field": "phone", "limit": limit})


def demo_phone_guard(conn: sqlite3.Connection, digits: str) -> None:
    """TENANTS-DEMO-2730: while the database handle is in demo mode only a number of the fictional test block is accepted."""
    if not digits:
        return
    db = database_of(conn)
    if db is not None and getattr(db, "demo", False) and not is_test_phone(digits):
        raise FieldInvalid("phone", "demo_range")


def _clean_card_fields(fields: dict[str, Any], *, creating: bool) -> dict[str, Any]:
    unknown = set(fields) - set(CARD_FIELDS)
    if unknown:
        raise FieldInvalid(sorted(unknown)[0], "unknown")
    out: dict[str, Any] = {}
    if "name" in fields or creating:
        out["name"] = clean_text(fields.get("name", ""), "name", max_len=NAME_MAX, required=True)
    if "role" in fields or creating:
        out["role"] = choice(fields.get("role", "tenant"), "role", CARD_ROLES)
    if "phone" in fields:
        out["phone"] = normalise_phone(fields["phone"])
    if "lang" in fields:
        out["lang"] = choice(fields["lang"], "lang", LANGS)
    for k in ("lives_from", "lives_until"):
        if k in fields:
            out[k] = date_or_none(fields[k], k)
    if "note" in fields:
        out["note"] = clean_text(fields["note"] or "", "note", max_len=NOTE_MAX, multiline=True)
    for k in ("wa_consent", "marketing_consent"):
        if k in fields:
            out[k] = choice(fields[k], k, CONSENT)
    lf, lu = out.get("lives_from"), out.get("lives_until")
    if lf and lu and lu < lf:
        raise FieldInvalid("lives_until", "before_from")
    return out


def create_card(conn: sqlite3.Connection, *, unit_id: str, fields: dict[str, Any], actor: Actor, consent_via: str = "management") -> dict[str, Any]:
    """A new card. `consent_via`: the source a given consent is recorded with - `management` (a hand edit) or `import` (the file
    import, TENANTS-ANSWERS-B-2690 Q24); the values pass the same check either way."""
    if consent_via not in ("management", "import"):
        raise ValueError(consent_via)
    unit = get_unit(conn, unit_id)
    if unit is None:
        raise TenantsError("tenants_unit_gone", 404)
    clean = _clean_card_fields(fields, creating=True)
    digits = clean.get("phone", "")
    demo_phone_guard(conn, digits)
    key = phone_key(conn, digits)
    check_phone_rules(conn, unit, key)
    cid, now = new_id(), now_iso()
    consent = clean.get("wa_consent", "unknown")
    marketing = clean.get("marketing_consent", "unknown")
    conn.execute(
        "INSERT INTO tenant_cards(id, unit_id, name, role, phone, phone_key, wa_consent, wa_consent_at, wa_consent_via, marketing_consent, "
        "marketing_consent_at, lives_from, lives_until, lang, note, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        (cid, unit_id, clean["name"], clean["role"], digits, key, consent, now if consent != "unknown" else None,
         consent_via if consent != "unknown" else None, marketing, now if marketing != "unknown" else None, clean.get("lives_from"),
         clean.get("lives_until"), clean.get("lang", "he"), clean.get("note", ""), now, now))
    activity.record(conn, action="card.created", actor=actor, card_id=cid, unit_id=unit_id, building_id=unit["building_id"],
                    detail={"role": clean["role"], "phone": bool(digits)})
    if consent != "unknown":
        activity.record(conn, action="consent.changed", actor=actor, card_id=cid, unit_id=unit_id, building_id=unit["building_id"],
                        detail={"from": "unknown", "to": consent, "via": consent_via})
    return get_card(conn, cid) or {}


def _live_for_write(conn: sqlite3.Connection, card_id: str, revision: int) -> dict[str, Any]:
    card = get_card(conn, card_id)
    if card is None:
        raise TenantsError("tenants_card_gone", 404)
    if card["revision"] != revision:
        raise TenantsError("tenants_card_moved", 409)
    return card


def update_card(conn: sqlite3.Connection, card_id: str, revision: int, patch: dict[str, Any], *, actor: Actor,
                consent_via: str = "management") -> dict[str, Any]:
    if consent_via not in ("management", "import"):
        raise ValueError(consent_via)
    card = _live_for_write(conn, card_id, revision)
    clean = _clean_card_fields(patch, creating=False)
    now = now_iso()
    sets: dict[str, Any] = {}
    detail: dict[str, Any] = {}
    for k in ("name", "role", "lang", "lives_from", "lives_until"):
        if k in clean and clean[k] != card[k]:
            sets[k] = clean[k]
            # a person's name is never in the log, only that it changed (TENANTS-PRIVACY-2690 review P3: the log outlives an erasure's
            # card; the purge rewrites the other values - the number's last digits, the dates - to "changed")
            detail[k] = {"changed": True} if k == "name" else _change(card[k], clean[k])
    if "note" in clean and clean["note"] != card["note"]:
        sets["note"] = clean["note"]
        detail["note"] = {"changed": True}  # the note is the management's text: the log says only that it changed
    phone_changed = "phone" in clean and clean["phone"] != card["phone"]
    if phone_changed:
        demo_phone_guard(conn, clean["phone"])
        key = phone_key(conn, clean["phone"])
        check_phone_rules(conn, {"id": card["unit_id"], "building_id": card["building_id"]}, key, exclude_card=card_id)
        card_units.check_number_everywhere(conn, card, key)  # TENANTS-MULTI-UNIT: the rules of every extra unit too
        sets.update(phone=clean["phone"], phone_key=key, phone_confirmed_at=None, wa_consent="unknown", wa_consent_at=None, wa_consent_via=None,
                    wa_consent_notice=None)
        detail["phone"] = {"from": tail2(card["phone"]), "to": tail2(clean["phone"])}
        if clean["phone"]:
            # TENANTS-PRIVACY-PHONE-SWAP-2730: a NEW number written on this card opens its watch week (gate_number_watch) - who wrote it
            # and when; a removed number opens none (nothing can pair to it). A confirmation of "the same person" belongs to the
            # previous change. TENANTS-NUMBER-CHANGE-CLOCK-2750: with its order stamp (the rows of the change's own second), and
            # (review F1) never dated before a row the card already has - after a clock stepped back too (gate_number_watch.change_cut)
            cut = gate_number_watch.change_cut(conn, card_id, now)
            sets.update(phone_changed_at=cut.at, phone_changed_us=cut.us, phone_changed_by=actor.ref or actor.kind,
                        same_person_at=None, same_person_by="")
    consent_from = card["wa_consent"]
    consent_to = sets.get("wa_consent", consent_from)
    if "wa_consent" in clean and clean["wa_consent"] != consent_to:
        consent_to = clean["wa_consent"]
        sets.update(wa_consent=consent_to, wa_consent_at=now if consent_to != "unknown" else None,
                    wa_consent_via=consent_via if consent_to != "unknown" else None)
    if "marketing_consent" in clean and clean["marketing_consent"] != card["marketing_consent"]:
        sets.update(marketing_consent=clean["marketing_consent"], marketing_consent_at=now if clean["marketing_consent"] != "unknown" else None)
        detail["marketing_consent"] = _change(card["marketing_consent"], clean["marketing_consent"])
    if not sets:
        return card
    assign = ", ".join(f"{k} = ?" for k in sets)
    conn.execute(f"UPDATE tenant_cards SET {assign}, updated_at = ?, revision = revision + 1 WHERE id = ?", (*sets.values(), now, card_id))
    if detail:
        activity.record(conn, action="card.updated", actor=actor, card_id=card_id, unit_id=card["unit_id"], building_id=card["building_id"], detail=detail)
    if consent_to != consent_from:
        activity.record(conn, action="consent.changed", actor=actor, card_id=card_id, unit_id=card["unit_id"], building_id=card["building_id"],
                        detail={"from": consent_from, "to": consent_to, "via": "number_changed" if phone_changed and consent_to == "unknown" else consent_via})
    after = get_card(conn, card_id) or {}
    if phone_changed:
        registry.card_event(conn, "phone_changed", card, after)
    return after


def arrival_day(conn: sqlite3.Connection, card_id: str, unit_id: str) -> str:
    """The day the card arrives in `unit_id` (TENANTS-MOVE-START-DATE-2730): today on the site's calendar - or, when the card already
    holds that unit as an extra unit, the day it has been there since (the link's "lives from", else the site's day it was added)."""
    from .gate_payments import local_date, today

    link = conn.execute("SELECT lives_from, created_at FROM tenant_card_units WHERE card_id = ? AND unit_id = ?", (card_id, unit_id)).fetchone()
    if link is not None:
        return link["lives_from"] or local_date(conn, link["created_at"]) or today(conn)
    return today(conn)


def move_card(conn: sqlite3.Connection, card_id: str, revision: int, unit_id: str, *, actor: Actor) -> dict[str, Any]:
    """The card's home moves to `unit_id` (by hand, or with its unit by a merge or a removal with a target - services/tenants/
    structure._move_all). TENANTS-MOVE-START-DATE-2730 (review F6 M3): its "lives from" becomes the day it arrives there
    (`arrival_day`) when that is later, so the new unit's rows of the people who lived there before are never its own - in the tab,
    "I paid", the copy and the file (gate_payments.first_period). A move back and forth never widens the window; the management may set
    an earlier date by hand afterwards. The log row says that the date changed, never the date."""
    card = _live_for_write(conn, card_id, revision)
    target = get_unit(conn, unit_id)
    if target is None:
        raise TenantsError("tenants_unit_gone", 404)
    if target["id"] == card["unit_id"]:
        return card
    since = max(card["lives_from"] or "", arrival_day(conn, card_id, unit_id))  # read before on_move drops a link to the target
    card_units.on_move(conn, card, target)  # TENANTS-MULTI-UNIT: another building is refused while extra units are held
    check_phone_rules(conn, target, card["phone_key"], exclude_card=card_id)
    conn.execute("UPDATE tenant_cards SET unit_id = ?, lives_from = ?, updated_at = ?, revision = revision + 1 WHERE id = ?",
                 (unit_id, since, now_iso(), card_id))
    activity.record(conn, action="card.moved", actor=actor, card_id=card_id, unit_id=unit_id, building_id=target["building_id"],
                    detail={"from_unit": card["unit_id"], "to_unit": unit_id, **({"from_building": card["building_id"]} if card["building_id"] != target["building_id"] else {}),
                            **({"lives_from": {"changed": True}} if since != card["lives_from"] else {})})
    after = get_card(conn, card_id) or {}
    registry.card_event(conn, "moved", card, after)
    return after


def remove_card(conn: sqlite3.Connection, card_id: str, revision: int, *, actor: Actor) -> dict[str, Any]:
    card = _live_for_write(conn, card_id, revision)
    now = now_iso()
    conn.execute("UPDATE tenant_cards SET removed_at = ?, updated_at = ?, revision = revision + 1 WHERE id = ?", (now, now, card_id))
    activity.record(conn, action="card.removed", actor=actor, card_id=card_id, unit_id=card["unit_id"], building_id=card["building_id"])
    registry.card_event(conn, "removed", card, None)
    return card
