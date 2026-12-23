"""UNIT-TYPES-2780 (docs/changes/UNIT-TYPES-2780.md): the rules and the writes of the unit types - what the administrator adds, renames,
changes and removes, the type a new unit gets in a building or on a floor, and the change of many units at once. The words, the reading
and the name of a unit are in gate_unit_names.py (the residents' gate reads them too) and are answered here as well:

    unit_names(conn, unit_ids) -> {unit id: {"he": "חדר 304", "en": "Room 304", "ar": ..., "ru": ...}}     a list, two reads
    unit_name(conn, unit_id, lang="he") -> "חדר 304"                                                       one unit
    names(conn).of(row)                                                                                     a row with label, kind, type_key

Rules held here:
* A type names the kind it behaves like (`base`), and every unit of the type has that kind (or is vacant): both columns are written
  together, also when the base of a type changes. A built-in type keeps its base and is never removed; it may take another name.
* No two types share a Hebrew name, and no type takes a word the product already uses for another built-in type - the import reads these
  words and must not have to guess.
* A type in use is removed only with another type for its units (vacant ones too), its defaults follow; the row stays (`removed_at`) so a
  unit that was removed under it keeps its name in old records.
* `vacant` is a state: it never appears as a type, a vacant unit keeps its type, and a unit with cards never turns vacant.
* One number may stand twice in a building under two types ("דירה 5", "חניה 5"), never twice under one; what a vacant unit without a type
  is, nobody knows, so its number is taken for every type (`clashes`)."""
from __future__ import annotations

import json
import re
import secrets
import sqlite3
from collections.abc import Iterable, Mapping
from typing import Any

from ...audit import audit
from ...db import now_iso
from ...i18n import Msg, register, t
from . import activity, vocabulary
from .activity import Actor
from .gate_unit_names import (  # noqa: F401 - the reading side is this module's too (the callers import one name)
    BASES, BUILTIN, LANGS, UNKNOWN_FORMS, VACANT, UnitName, UnitNames, UnitType, add_names, face, load, names, pick, type_key_of, unit_name, unit_names)
from .model import FieldInvalid, clean_text
from .store import TenantsError

TYPES_MAX = 60  # the administrator's types of one installation
NAME_MIN, NAME_MAX = 2, 24
UNITS_MAX = 2000  # units in one change of many
# the icons a type may carry (names of the product's icon set, frontend/src/components/icon-paths.ts)
ICONS: tuple[str, ...] = ("home", "building", "shop", "floor", "bed", "box", "car", "door", "cup", "medical", "book", "star")

TEXTS: dict[str, tuple[str, str]] = {
    "taken": ("כבר יש סוג יחידה בשם הזה.", "There is already a unit type with this name."),
    "moved": ("סוג היחידה השתנה בינתיים. יש לרענן ולנסות שוב.", "The unit type changed in the meantime. Refresh and try again."),
    "builtin": ("סוג מובנה אפשר לקרוא לו בשם אחר, אבל אי אפשר להסיר אותו או לשנות את ההתנהגות שלו.",
                "A built-in type can take another name, but it cannot be removed and its behaviour cannot change."),
    "in_use": ("יש {n} יחידות מהסוג הזה. יש לבחור לאיזה סוג להעביר אותן.", "{n} units have this type. Choose which type to move them to."),
    "full": ("הגעתם למספר המרבי של סוגי יחידות ({limit}).", "The maximum number of unit types was reached ({limit})."),
}
register("tenants_unit_types", TEXTS)


def msg(name: str, **params: Any) -> Msg:
    return t(f"tenants_unit_types.{name}", **params)


# migration 0264, word for word (tests/test_customer_review_2790.py): which units of a version without types were called "unit"
WAS_A_UNIT = """type_key IS NULL AND kind = 'apartment' AND floor_id IN (
  SELECT f.id FROM floors f JOIN (SELECT value AS doc FROM settings WHERE key = 'tenants.settings' AND json_valid(value)) s
  WHERE COALESCE(json_extract(s.doc, '$.buildings."' || f.building_id || '"."site.kind"'), json_extract(s.doc, '$.values."site.kind"')) = 'commercial')"""


def without_types(conn: sqlite3.Connection, rows: Iterable[Mapping[str, Any]]) -> list[str]:
    """Of the units a backup is about to bring: those from a version without types that are not here already."""
    here = {r[0] for r in conn.execute("SELECT id FROM tenant_units").fetchall()}
    return [r["id"] for r in rows if "type_key" not in r and r.get("id") not in here]


def after_restore(conn: sqlite3.Connection, unit_ids: list[str]) -> None:
    """Once the buildings and the settings are in: these units are called what the upgrade would have called them (`WAS_A_UNIT`)."""
    for i in range(0, len(unit_ids), 400):
        part = unit_ids[i:i + 400]
        conn.execute(f"UPDATE tenant_units SET type_key = 'unit' WHERE id IN ({', '.join('?' * len(part))}) AND {WAS_A_UNIT}", part)


# {error code: (status, text)} - the routers' refusal tables read it
ERRORS: dict[str, tuple[int, Any]] = {
    "tenants_unit_type_taken": (409, lambda d: msg("taken")),
    "tenants_unit_type_moved": (409, lambda d: msg("moved")),
    "tenants_unit_type_builtin": (409, lambda d: msg("builtin")),
    "tenants_unit_type_in_use": (409, lambda d: msg("in_use", n=d.get("units", 0))),
    "tenants_unit_types_full": (409, lambda d: msg("full", limit=d.get("limit", TYPES_MAX))),
}


# ---------------------------------------------------------------- choosing a type for a unit

def live_types(conn: sqlite3.Connection) -> dict[str, UnitType]:
    return {k: x for k, x in load(conn).items() if not x.removed}


def check_type(types: Mapping[str, UnitType], key: Any, field: str = "type") -> str:
    """A type that can be chosen (`vacant` is a state, not a type)."""
    if not isinstance(key, str) or key not in types or types[key].removed:
        raise FieldInvalid(field, "choice")
    return key


def columns(types: Mapping[str, UnitType], key: str | None, vacant: bool) -> tuple[str, str | None]:
    """(kind, type_key) as they are stored for a type and a state. A built-in type of its own kind is NULL, as every unit before 0264."""
    if vacant:
        return VACANT, key
    if key is None:
        raise FieldInvalid("type", "required")
    base = types[key].base
    return base, None if key == base else key


def defaults(conn: sqlite3.Connection, building_id: str) -> tuple[str | None, dict[str, str]]:
    """(the building's default type, {floor id: its default type}) - only types that still exist."""
    types = live_types(conn)
    rows = conn.execute("SELECT scope, scope_id, type_key FROM tenant_unit_type_defaults WHERE (scope = 'building' AND scope_id = ?) OR "
                        "(scope = 'floor' AND scope_id IN (SELECT id FROM floors WHERE building_id = ? AND deleted_at IS NULL))",
                        (building_id, building_id)).fetchall()
    building = next((r["type_key"] for r in rows if r["scope"] == "building" and r["type_key"] in types), None)
    return building, {r["scope_id"]: r["type_key"] for r in rows if r["scope"] == "floor" and r["type_key"] in types}


def configured(conn: sqlite3.Connection, building_id: str, floor_id: str | None) -> str | None:
    """The floor's default type, else the building's, else None."""
    building, floors = defaults(conn, building_id)
    return floors.get(floor_id or "") or building


def fallback(conn: sqlite3.Connection, building_id: str) -> str:
    """A new unit's type where the building has no default: an office in a commercial building, an apartment elsewhere."""
    return "office" if vocabulary.site_kind(conn, building_id) == "commercial" else "apartment"


def default_for(conn: sqlite3.Connection, building_id: str, floor_id: str | None) -> str:
    """The type of a unit nobody chose one for: the floor's, else the building's, else the building's fallback."""
    return configured(conn, building_id, floor_id) or fallback(conn, building_id)


def clashes(a: str | None, b: str | None) -> bool:
    """Whether two units with one number would read the same: the same type, or a type nobody knows."""
    return a is None or b is None or a == b


def label_taken(conn: sqlite3.Connection, building_id: str, label: str, key: str | None, exclude: str | None = None) -> bool:
    """A live unit of the building that already has this number under this type (case-insensitive)."""
    types = load(conn)
    rows = conn.execute("SELECT u.kind, u.type_key FROM tenant_units u JOIN floors f ON f.id = u.floor_id JOIN buildings b ON b.id = f.building_id "
                        "WHERE f.building_id = ? AND u.deleted_at IS NULL AND u.label = ? COLLATE NOCASE AND u.id != ?",
                        (building_id, label, exclude or "")).fetchall()
    return any(clashes(type_key_of(types, r), key) for r in rows)


_NUMBER = re.compile(r"[^\s]{0,3}\d[^\s]{0,8}\Z")  # 304, 12א, A-12, 5/2: a number with a letter or two, never a name


def split_label(namer: UnitNames, label: str) -> tuple[str | None, str]:
    """("room", "304") for "חדר 304": a text that names the type in front of the number. A name after the word stays whole
    ("חנות הפרחים" -> ("shop", "חנות הפרחים")); no type word in front -> (None, the label)."""
    m = namer.named(label)
    if not m:
        return None, label
    key, rest = namer.word_types().get(m.group(0).casefold()), label[m.end():].strip(" -.:־")
    return key, rest if key and _NUMBER.match(rest) else label


def own_label(conn: sqlite3.Connection, key: str | None, label: str) -> str:
    """A typed label without the unit's own type word: "חדר 304" of a room is the number 304 (its name says the word anyway)."""
    named, rest = split_label(names(conn), label)
    return rest if named is not None and named == key else label


# ---------------------------------------------------------------- the administrator's types

def _clean_name(value: Any, field: str) -> str:
    text = clean_text(value, field, max_len=NAME_MAX, required=True)
    if len(text) < NAME_MIN or not re.search(r"[^\W\d_]{2}", text) or text[0].isdigit():
        raise FieldInvalid(field, "name")  # a word, not a number: a unit's number follows it
    return text


def _clean_names(value: Any) -> dict[str, list[str]]:
    """The other languages: {"en": {"one", "many"}}; an empty word is no translation."""
    if value is None:
        return {}
    if not isinstance(value, dict) or set(value) - set(LANGS[1:]):
        raise FieldInvalid("names", "choice")
    out: dict[str, list[str]] = {}
    for lang, pair in value.items():
        if not isinstance(pair, dict) or set(pair) - {"one", "many"}:
            raise FieldInvalid("names", "shape")
        if not (pair.get("one") or "").strip():
            continue
        one = _clean_name(pair["one"], "names")
        out[lang] = [one, _clean_name(pair["many"], "names") if (pair.get("many") or "").strip() else one]
    return out


def _fold(word: str) -> str:
    return re.sub(r"\s+", " ", word).strip().casefold()


def _refuse_taken(types: Mapping[str, UnitType], key: str | None, words: Iterable[str]) -> None:
    taken: set[str] = {_fold(p[0]) for p in UNKNOWN_FORMS.values()}
    for x in types.values():
        if x.key == key or x.removed:
            continue
        taken |= {_fold(p) for pair in x.own.values() for p in pair}
        if x.builtin:
            taken |= {_fold(p) for pair in BUILTIN[x.key][2].values() for p in pair}
    if any(_fold(word) in taken for word in words):
        raise TenantsError("tenants_unit_type_taken", 409, {"field": "name"})


def _icon(value: Any) -> str:
    if value in (None, ""):
        return ""
    if value not in ICONS:
        raise FieldInvalid("icon", "choice")
    return value


def _audit(conn: sqlite3.Connection, actor: Actor, what: str, key: str, details: dict[str, Any]) -> None:
    audit(conn, actor=actor.principal, action=f"tenants.unit_type.{what}", decision="allowed", resource_type="tenant_unit_type", resource_id=key,
          request_id=actor.request_id, details=details)


def create(conn: sqlite3.Connection, body: dict[str, Any], *, actor: Actor) -> str:
    """Add a type; its key."""
    types = load(conn)
    name = _clean_name(body.get("name", ""), "name")
    plural = _clean_name(body["plural"], "plural") if (body.get("plural") or "").strip() else name
    if body.get("base") not in BASES:
        raise FieldInvalid("base", "choice")
    extra, icon = _clean_names(body.get("names")), _icon(body.get("icon"))
    if sum(1 for x in types.values() if not x.builtin and not x.removed) >= TYPES_MAX:
        raise TenantsError("tenants_unit_types_full", 409, {"limit": TYPES_MAX})
    _refuse_taken(types, None, [name, plural, *(p for pair in extra.values() for p in pair)])
    # letters only: a key is written into the activity log, which takes no run of digits (activity.content_free)
    key, now = "t_" + "".join(secrets.choice("abcdefghijkmnpqrstuvwxyz") for _ in range(12)), now_iso()
    order = conn.execute("SELECT COALESCE(MAX(sort_order), 0) + 10 FROM tenant_unit_types").fetchone()[0]
    conn.execute("INSERT INTO tenant_unit_types(key, base, name, plural, names_json, icon, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                 (key, body["base"], name, plural, json.dumps(extra, ensure_ascii=False), icon, order, now, now))
    _audit(conn, actor, "created", key, {"name": name, "base": body["base"]})
    return key


def update(conn: sqlite3.Connection, key: str, revision: int, patch: dict[str, Any], *, actor: Actor) -> None:
    """Rename a type, give it a translation, an icon or (an added type only) another base. An empty Hebrew name on a built-in type gives
    it the product's words back."""
    types = load(conn)
    now_type = types.get(key)
    if now_type is None or now_type.removed:
        raise TenantsError("tenants_unit_type_gone", 404)
    if now_type.revision != revision:
        raise TenantsError("tenants_unit_type_moved", 409)
    he = now_type.own.get("he", ("", ""))
    name, plural = he
    if "name" in patch or "plural" in patch:
        name = patch.get("name", name) or ""
        if now_type.builtin and not name.strip():
            name = plural = ""
        else:
            name = _clean_name(name, "name")
            plural = _clean_name(patch["plural"], "plural") if (patch.get("plural") or "").strip() else (plural if "plural" not in patch and plural else name)
    extra = _clean_names(patch["names"]) if "names" in patch else {lang: list(p) for lang, p in now_type.own.items() if lang != "he"}
    icon = _icon(patch["icon"]) if "icon" in patch else now_type.icon
    if now_type.builtin and icon == BUILTIN[key][1]:
        icon = ""
    base = patch.get("base", now_type.base)
    if base not in BASES:
        raise FieldInvalid("base", "choice")
    if now_type.builtin and base != now_type.base:
        raise TenantsError("tenants_unit_type_builtin", 409)
    _refuse_taken(types, key, [w for w in (name, plural, *(p for pair in extra.values() for p in pair)) if w])
    now = now_iso()
    conn.execute("INSERT INTO tenant_unit_types(key, base, name, plural, names_json, icon, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?) "
                 "ON CONFLICT(key) DO UPDATE SET base = excluded.base, name = excluded.name, plural = excluded.plural, names_json = excluded.names_json, "
                 "icon = excluded.icon, updated_at = excluded.updated_at, revision = revision + 1",
                 (key, base, name, plural, json.dumps(extra, ensure_ascii=False), icon, now, now))
    moved = 0
    if base != now_type.base:  # the units of the type behave like the new base from now on; a vacant one stays vacant
        moved = conn.execute("UPDATE tenant_units SET kind = ?, updated_at = ?, revision = revision + 1 WHERE type_key = ? AND kind = ? AND deleted_at IS NULL",
                             (base, now, key, now_type.base)).rowcount
    _audit(conn, actor, "updated", key, {"name": name, "base": {"from": now_type.base, "to": base} if base != now_type.base else base, "units": moved})


def counts(conn: sqlite3.Connection, building_ids: Iterable[str] | None = None) -> dict[str, int]:
    """{type key: live units (vacant ones too)} - in these buildings, or in all."""
    types = load(conn)
    wanted = None if building_ids is None else set(building_ids)
    out: dict[str, int] = {}
    for r in conn.execute("SELECT f.building_id, u.kind, u.type_key, COUNT(*) AS n FROM tenant_units u JOIN floors f ON f.id = u.floor_id "
                          "WHERE u.deleted_at IS NULL AND f.deleted_at IS NULL GROUP BY f.building_id, u.kind, u.type_key"):
        key = type_key_of(types, r)
        if key and (wanted is None or r["building_id"] in wanted):
            out[key] = out.get(key, 0) + r["n"]
    return out


def remove(conn: sqlite3.Connection, key: str, revision: int, *, replace_with: str | None, actor: Actor) -> int:
    """Remove an added type; its units (vacant ones too) and its defaults move to `replace_with`. Returns the units moved."""
    from .structure import atomic

    types = load(conn)
    x = types.get(key)
    if x is None or x.removed:
        raise TenantsError("tenants_unit_type_gone", 404)
    if x.builtin:
        raise TenantsError("tenants_unit_type_builtin", 409)
    if x.revision != revision:
        raise TenantsError("tenants_unit_type_moved", 409)
    units = [r["id"] for r in conn.execute("SELECT u.id FROM tenant_units u JOIN floors f ON f.id = u.floor_id WHERE u.type_key = ? AND u.deleted_at IS NULL "
                                           "AND f.deleted_at IS NULL", (key,))]
    if replace_with is None and units:
        raise TenantsError("tenants_unit_type_in_use", 409, {"units": len(units)})
    if replace_with is not None and check_type(types, replace_with, "replace_with") == key:
        raise FieldInvalid("replace_with", "same")
    now = now_iso()
    with atomic(conn):
        if replace_with is not None:
            _retype(conn, types, units, replace_with, None, actor, "type_removed")
            conn.execute("UPDATE tenant_unit_type_defaults SET type_key = ?, updated_at = ? WHERE type_key = ?", (replace_with, now, key))
        else:
            conn.execute("DELETE FROM tenant_unit_type_defaults WHERE type_key = ?", (key,))
        conn.execute("UPDATE tenant_unit_types SET removed_at = ?, updated_at = ?, revision = revision + 1 WHERE key = ?", (now, now, key))
        _audit(conn, actor, "removed", key, {"units": len(units), "replace_with": replace_with})
    return len(units)


# ---------------------------------------------------------------- the defaults of a building and its floors

def set_defaults(conn: sqlite3.Connection, building_id: str, body: dict[str, Any], *, actor: Actor) -> None:
    """`building`: a type or None (no default); `floors`: {floor id: a type or None}. What is not named stays."""
    types = live_types(conn)
    floors = body.get("floors") or {}
    live = {r["id"] for r in conn.execute("SELECT id FROM floors WHERE building_id = ? AND deleted_at IS NULL", (building_id,))}
    if set(floors) - live:
        raise FieldInvalid("floors", "floor")
    changes = [("floor", fid, key, "floors") for fid, key in floors.items()]
    if "building" in body:
        changes.append(("building", building_id, body["building"], "building"))
    for _scope, _id, key, field in changes:
        if key is not None:
            check_type(types, key, field)
    now = now_iso()
    for scope, scope_id, key, _field in changes:
        if key is None:
            conn.execute("DELETE FROM tenant_unit_type_defaults WHERE scope = ? AND scope_id = ?", (scope, scope_id))
        else:
            conn.execute("INSERT INTO tenant_unit_type_defaults(scope, scope_id, type_key, updated_at) VALUES (?, ?, ?, ?) "
                         "ON CONFLICT(scope, scope_id) DO UPDATE SET type_key = excluded.type_key, updated_at = excluded.updated_at", (scope, scope_id, key, now))
    if changes:
        audit(conn, actor=actor.principal, action="tenants.unit_type.defaults", decision="allowed", resource_type="tenant_building", resource_id=building_id,
              request_id=actor.request_id, details={"building": body.get("building"), "floors": len(floors)})


# ---------------------------------------------------------------- many units at once

def _retype(conn: sqlite3.Connection, types: Mapping[str, UnitType], unit_ids: list[str], key: str | None, vacant: bool | None, actor: Actor, via: str) -> int:
    """Write the type and / or the state of live units (inside the caller's transaction rule). Returns the units changed."""
    from . import card_units

    now, changed, buildings = now_iso(), 0, set()
    for uid in unit_ids:
        u = conn.execute("SELECT u.*, f.building_id FROM tenant_units u JOIN floors f ON f.id = u.floor_id WHERE u.id = ? AND u.deleted_at IS NULL", (uid,)).fetchone()
        if u is None:
            raise TenantsError("tenants_unit_gone", 404)
        buildings.add(u["building_id"])
        was = type_key_of(types, u)
        empty = (u["kind"] == VACANT) if vacant is None else vacant
        now_key = key or was or (default_for(conn, u["building_id"], u["floor_id"]) if not empty else None)
        kind, stored = columns(types, now_key, empty)
        if (kind, stored) == (u["kind"], u["type_key"]):
            continue
        if empty and u["kind"] != VACANT and (conn.execute("SELECT 1 FROM tenant_cards WHERE unit_id = ? AND removed_at IS NULL", (uid,)).fetchone()
                                              or card_units.live_link_count(conn, uid)):
            raise TenantsError("tenants_unit_not_empty", 409, {"field": "vacant"})
        conn.execute("UPDATE tenant_units SET kind = ?, type_key = ?, updated_at = ?, revision = revision + 1 WHERE id = ?", (kind, stored, now, uid))
        detail: dict[str, Any] = {"via": via}
        if now_key != was:
            detail["type"] = {"from": was, "to": now_key}
        if kind != u["kind"]:
            detail["kind"] = {"from": u["kind"], "to": kind}
        activity.record(conn, action="unit.updated", actor=actor, unit_id=uid, building_id=u["building_id"], detail=detail)
        changed += 1
    if changed:  # judged on the final set: two units that swap their types never collide on the way
        for building_id in buildings:
            _refuse_twins(conn, types, building_id, set(unit_ids))
    return changed


def _refuse_twins(conn: sqlite3.Connection, types: Mapping[str, UnitType], building_id: str, changed: set[str]) -> None:
    """One read of the building: no changed unit may read the same as another live unit (`label_taken`, for many units at once)."""
    same: dict[bytes, list[sqlite3.Row]] = {}
    for u in conn.execute("SELECT u.id, u.label, u.kind, u.type_key FROM tenant_units u JOIN floors f ON f.id = u.floor_id "
                          "WHERE f.building_id = ? AND u.deleted_at IS NULL", (building_id,)):
        same.setdefault(u["label"].encode().lower(), []).append(u)  # bytes: only A-Z fold, as COLLATE NOCASE does
    for units in same.values():
        for u in units:
            if u["id"] in changed and any(x["id"] != u["id"] and clashes(type_key_of(types, x), type_key_of(types, u)) for x in units):
                raise TenantsError("tenants_label_taken", 409, {"field": "type", "label": u["label"]})


def set_many(conn: sqlite3.Connection, building_id: str, unit_ids: list[str], *, key: Any, vacant: bool | None, revision: str, actor: Actor) -> int:
    """Give many units of one building a type and / or a state: all of them or none (a stale structure, a unit with cards that would turn
    vacant or a number that would stand twice under one type refuses the whole change)."""
    from .structure import atomic, revision_token

    if not unit_ids or len(unit_ids) > UNITS_MAX:
        raise FieldInvalid("unit_ids", "count")
    if key is None and vacant is None:
        raise FieldInvalid("type", "required")
    types = live_types(conn)
    if key is not None:
        check_type(types, key)
    if revision_token(conn, building_id) != revision:
        raise TenantsError("tenants_structure_moved", 409)
    ids = list(dict.fromkeys(unit_ids))
    with atomic(conn):
        changed = _retype(conn, types, ids, key, vacant, actor, "many")
        audit(conn, actor=actor.principal, action="tenants.structure.types", decision="allowed", resource_type="tenant_building", resource_id=building_id,
              request_id=actor.request_id, details={"units": len(ids), "changed": changed, "type": key, "vacant": vacant})
    return changed


# ---------------------------------------------------------------- the answer of the list

def view(conn: sqlite3.Connection, *, building_ids: Iterable[str] | None, can_manage: bool) -> dict[str, Any]:
    """Every type that can be chosen, with its words, what the administrator wrote himself, and the live units that have it."""
    n = counts(conn, building_ids)
    return {"types": [{"key": x.key, "base": x.base, "builtin": x.builtin, "icon": x.icon, "one": x.one(), "many": x.many(),
                       "own": {lang: {"one": p[0], "many": p[1]} for lang, p in x.own.items()}, "units": n.get(x.key, 0), "revision": x.revision}
                      for x in live_types(conn).values()],
            "icons": list(ICONS), "can_manage": can_manage, "limits": {"types": TYPES_MAX, "name": NAME_MAX}}
