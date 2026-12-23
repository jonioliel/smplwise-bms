"""UNIT-TYPES-2780 (docs/changes/UNIT-TYPES-2780.md): the types of the units (apartment, shop, hotel room, whole floor, storeroom ... and
the ones the administrator adds) and THE name of a unit as people read it: "חדר 304", "חנות 12א", "קומה 5". Every screen, message, export
and page of the residents' app takes the name from here; no caller writes a fixed word before a unit's number.

* `tenant_units.kind` stays what a unit BEHAVES like (apartment / shop / office / storage / parking, and `vacant`): payments by kind,
  audiences and every rule of the module read it. `tenant_units.type_key` (migration 0264) is what it IS CALLED: NULL = the built-in type
  of its kind; `floor`, `room` or an administrator's type (`t_...`) otherwise. A type names the kind it behaves like (`base`), and the two
  columns are written together; a pair that disagrees (an older version changed the kind after a rollback) reads as the kind alone.
* `vacant` is a state, not a type: a vacant unit keeps its type in `type_key`, so a vacant shop is still "חנות 12". A unit that was marked
  vacant before 0264 has no type on record and reads with the neutral word ("יחידה 12") until someone chooses one.
* The names have a singular and a plural in the four languages of the product. A built-in type has the product's words; the administrator
  may give any type his own Hebrew name, and other languages only when he wants to: a language without a word shows the Hebrew one.
* A label that already begins with the name of a type ("חדר 304" typed as the unit's name) is shown as it is, never "חדר חדר 304".

Named `gate_*` because the residents' gate imports it: it imports nothing of the application and only reads. It checks no permission -
the caller decides who may see a unit before it shows one. The writes and the rules: services/tenants/unit_types.py."""
from __future__ import annotations

import json
import re
import sqlite3
from collections.abc import Iterable, Mapping
from dataclasses import dataclass, field
from typing import Any

UnitName = dict[str, str]  # {"he", "en", "ar", "ru"} - always the four keys, never an empty value for a unit that has a label

LANGS: tuple[str, ...] = ("he", "en", "ar", "ru")
BASES: tuple[str, ...] = ("apartment", "shop", "office", "storage", "parking")  # the kinds a type may behave like (every kind but `vacant`)
VACANT = "vacant"
Forms = dict[str, tuple[str, str]]  # language -> (one, many)


@dataclass(frozen=True)
class UnitType:
    """One type. `forms`: the words shown, every language filled; `own`: only what the administrator wrote."""
    key: str
    base: str
    builtin: bool
    icon: str
    forms: Forms
    own: Forms = field(default_factory=dict)
    sort_order: int = 0
    revision: int = 0
    removed: bool = False

    def one(self) -> UnitName:
        return {lang: self.forms[lang][0] for lang in LANGS}

    def many(self) -> UnitName:
        return {lang: self.forms[lang][1] for lang in LANGS}


# the neutral word: the built-in type `unit` ("יחידה 7": a place nobody calls an apartment or a shop - every unit of a commercial building
# that was read so before 0264), and a unit whose type is not known (marked vacant before types existed)
UNKNOWN_FORMS: Forms = {"he": ("יחידה", "יחידות"), "en": ("Unit", "Units"), "ar": ("وحدة", "وحدات"), "ru": ("Помещение", "Помещения")}

# the built-in types, in the order the screens offer them: (base, icon, the words)
BUILTIN: dict[str, tuple[str, str, Forms]] = {
    "apartment": ("apartment", "home", {"he": ("דירה", "דירות"), "en": ("Apartment", "Apartments"), "ar": ("شقة", "شقق"), "ru": ("Квартира", "Квартиры")}),
    "unit": ("apartment", "door", UNKNOWN_FORMS),
    "shop": ("shop", "shop", {"he": ("חנות", "חנויות"), "en": ("Shop", "Shops"), "ar": ("متجر", "متاجر"), "ru": ("Магазин", "Магазины")}),
    "office": ("office", "building", {"he": ("משרד", "משרדים"), "en": ("Office", "Offices"), "ar": ("مكتب", "مكاتب"), "ru": ("Офис", "Офисы")}),
    "floor": ("office", "floor", {"he": ("קומה", "קומות"), "en": ("Floor", "Floors"), "ar": ("طابق", "طوابق"), "ru": ("Этаж", "Этажи")}),
    "room": ("apartment", "bed", {"he": ("חדר", "חדרים"), "en": ("Room", "Rooms"), "ar": ("غرفة", "غرف"), "ru": ("Номер", "Номера")}),
    "storage": ("storage", "box", {"he": ("מחסן", "מחסנים"), "en": ("Storeroom", "Storerooms"), "ar": ("مخزن", "مخازن"), "ru": ("Кладовая", "Кладовые")}),
    "parking": ("parking", "car", {"he": ("חניה", "חניות"), "en": ("Parking", "Parking spaces"), "ar": ("موقف", "مواقف"),
                                   "ru": ("Парковка", "Парковки")}),
}


# ---------------------------------------------------------------- the types

def _own(row: Mapping[str, Any]) -> Forms:
    """What the administrator wrote: Hebrew from the columns, the other languages from `names_json` (anything malformed is no word)."""
    out: Forms = {}
    if row["name"]:
        out["he"] = (row["name"], row["plural"] or row["name"])
    try:
        names = json.loads(row["names_json"] or "{}")
    except ValueError:
        names = {}
    for lang in LANGS[1:]:
        pair = names.get(lang) if isinstance(names, dict) else None
        if isinstance(pair, list) and len(pair) == 2 and all(isinstance(x, str) for x in pair) and pair[0]:
            out[lang] = (pair[0], pair[1] or pair[0])
    return out


def _shown(own: Forms, product: Forms | None) -> Forms:
    """Every language filled. The product's words hold only while the administrator gave no Hebrew name of his own: "Shop" beside a type
    he renamed "דוכן" would name another thing, so a language he did not write shows his Hebrew name."""
    if product is not None and "he" not in own:
        return {lang: own.get(lang) or product[lang] for lang in LANGS}
    return {lang: own.get(lang) or own["he"] for lang in LANGS}


def load(conn: Any) -> dict[str, UnitType]:
    """Every type by key, in the order the screens show them (removed ones too: `removed`). A database before 0264 has the built-in ones."""
    try:
        rows = {r["key"]: dict(r) for r in conn.execute("SELECT * FROM tenant_unit_types").fetchall()}
    except sqlite3.OperationalError:
        rows = {}
    out: list[UnitType] = []
    for n, (key, (base, icon, words)) in enumerate(BUILTIN.items()):
        row = rows.pop(key, None)
        own = _own(row) if row else {}
        out.append(UnitType(key, base, True, (row["icon"] if row else "") or icon, _shown(own, words), own, n * 10, int(row["revision"]) if row else 0))
    for key, row in rows.items():
        own = _own(row)
        if row["base"] not in BASES or "he" not in own:
            continue  # not a row this version writes: its units read as their kind
        out.append(UnitType(key, row["base"], False, row["icon"] or BUILTIN[row["base"]][1], _shown(own, None), own, 1000 + int(row["sort_order"]),
                            int(row["revision"]), row["removed_at"] is not None))
    out.sort(key=lambda t: (t.sort_order, t.forms["he"][0], t.key))
    return {t.key: t for t in out}


def type_key_of(types: Mapping[str, UnitType], row: Mapping[str, Any]) -> str | None:
    """The type of a unit row (`kind`, `type_key`): its own type while it agrees with the kind, else the built-in type of the kind; None
    for a vacant unit with no type on record."""
    kind = row["kind"]
    key = row["type_key"] if "type_key" in row.keys() else None
    if key and key in types and (kind == VACANT or types[key].base == kind):
        return key
    return None if kind == VACANT else kind


# ---------------------------------------------------------------- the name

class UnitNames:
    """The names of units, with the types read once. `of(row)` takes any row or dict with `kind`, `type_key` and `label` (or
    `unit_label`)."""

    def __init__(self, types: dict[str, UnitType]):
        self.types = types
        words = {w for t in types.values() for forms in (t.forms, BUILTIN[t.key][2] if t.builtin else t.forms) for pair in forms.values() for w in pair[:1]}
        words |= {pair[0] for pair in UNKNOWN_FORMS.values()}
        # a word followed by anything but a letter: "חדר 304", "חדר304", "חדר" - not "חדרון 3"
        self._named = re.compile(r"(?:" + "|".join(re.escape(w) for w in sorted(words, key=len, reverse=True)) + r")(?![^\W\d_])", re.IGNORECASE)

    def named(self, label: str) -> re.Match[str] | None:
        """The type word a label begins with, if any."""
        return self._named.match(label)

    def word_types(self) -> dict[str, str]:
        """{a type's word (one or many, any language, case-folded): the type's key} - what a file's type column may say. The words the
        administrator wrote win over the product's."""
        out: dict[str, str] = {}
        live = [t for t in self.types.values() if not t.removed]
        for t in live:
            if t.builtin:
                out |= {w.casefold(): t.key for pair in BUILTIN[t.key][2].values() for w in pair}
        for t in live:
            out |= {w.casefold(): t.key for pair in t.own.values() for w in pair}
        return out

    def forms(self, key: str | None) -> Forms:
        t = self.types.get(key or "")
        return t.forms if t else UNKNOWN_FORMS

    def compose(self, key: str | None, label: str) -> UnitName:
        """The name of a unit of type `key` with this label."""
        label = (label or "").strip()
        if label and self.named(label):
            return dict.fromkeys(LANGS, label)
        return {lang: f"{one} {label}".strip() for lang, (one, _many) in self.forms(key).items()}

    def type_of(self, row: Mapping[str, Any]) -> str | None:
        return type_key_of(self.types, row)

    def of(self, row: Mapping[str, Any]) -> UnitName:
        keys = row.keys()
        return self.compose(self.type_of(row), row["label"] if "label" in keys else row["unit_label"])


def names(conn: Any) -> UnitNames:
    return UnitNames(load(conn))


def pick(name: Mapping[str, str] | None, lang: str = "he") -> str:
    """The name in a language; a language the product does not have reads Hebrew."""
    if not name:
        return ""
    return name.get(lang) or name.get("he") or ""


def unit_names(conn: Any, unit_ids: Iterable[str | None]) -> dict[str, UnitName]:
    """{unit id: its name} for a list - one read of the types and one of the units (in parts of 400). A removed unit keeps its name (old
    rows still show it); an id that does not exist is absent."""
    ids = sorted({u for u in unit_ids if u})
    if not ids:
        return {}
    namer = names(conn)
    out: dict[str, UnitName] = {}
    for i in range(0, len(ids), 400):
        part = ids[i:i + 400]
        for r in conn.execute(f"SELECT id, label, kind, type_key FROM tenant_units WHERE id IN ({','.join('?' * len(part))})", part).fetchall():
            out[r["id"]] = namer.of(r)
    return out


def face(namer: UnitNames, row: Mapping[str, Any]) -> dict[str, Any]:
    """What a unit's answer says about its type: {"type": its key (None = a vacant unit nobody gave one), "unit_name"}."""
    return {"type": namer.type_of(row), "unit_name": namer.of(row)}


def unit_name(conn: Any, unit_id: str | None, lang: str = "he") -> str:
    """One unit's name in a language; '' when there is no such unit."""
    return pick(unit_names(conn, [unit_id]).get(unit_id or ""), lang)


def add_names(conn: Any, rows: list[dict[str, Any]], *, id_key: str = "unit_id", name_key: str = "unit_name") -> list[dict[str, Any]]:
    """Write `unit_name` beside every row that has a unit id (None when the unit is unknown); the rows themselves are answered."""
    found = unit_names(conn, [r.get(id_key) for r in rows])
    for r in rows:
        r[name_key] = found.get(r.get(id_key) or "")
    return rows
