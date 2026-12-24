"""TENANTS-STRUCT-2690: the structure editor of Tenant Relations (design docs/changes/CR-TENANTS-2690.md sections 4 D-6 / Q25, 7.1,
8.1 "Structure", 13 "Structure"; change note docs/changes/TENANTS-STRUCT-2690.md).

Buildings and floors are the site's own tree (`buildings` / `floors`, the tree the maps, cameras and presence use): this module never
keeps a second list. A floor that is missing is added TO that tree (an empty floor: a name and a level, no plan), audited as the tree's
own `floor.create`. Units (`tenant_units`, row CORE) belong to a floor; every floor has its own count.

What is here:
* `editor_view` - the floors of a building with their units in their place order, and a revision token of the whole structure
  (`revision_token`: the floors and every unit's id / revision / floor), the token every plan is checked against;
* the quick wizard - `WizardSpec` (floors x units with per-floor exceptions, the numbering, floors to add), `wizard_plan` (the dry run:
  what each floor will hold, unit by unit, and a `plan` digest) and `wizard_apply` (refuses a stale `revision` and a `plan` that the
  same input no longer produces, then writes exactly that plan in one transaction);
* per-floor editing - `add_unit` (a hand-added unit takes the label of the floor's last unit with a Hebrew letter, 23 -> 23א, and never
  renumbers its neighbours), rename / kind / entrance through `store.update_unit` (cards and pairings stay with the unit: they hold the
  unit's id), `remove_unit` (a unit with cards is removed only with `move_to`, and every card moves or none does), `merge` (the cards of
  one unit move to another and the first is closed with `merged_into`, in one transaction), `copy_floor_plan` / `copy_floor_apply`
  (another floor's layout: count and kinds by position; floor-style numbers are translated, 21 -> 31);
* `add_floor` - a missing floor into the tree;
* `may_edit` - who edits the structure: a holder of `tenants.structure` on the building (the management company and the system
  administrator). The committee never, its chairperson included (owner answer Q23 of 16.12, TENANTS-ANSWERS-B-2690).
* a merge where both units hold a card with the same number merges the duplicate card into the target's (setting
  `structure.merge_duplicates`, on by default; off = the refusal that names the card): blank fields of the surviving card take the
  duplicate's values, the duplicate is removed, and the activity row `card.merged` and the audit row `tenants.card.merged` carry both
  card ids (owner answer Q25 of 16.12).

UNIT-TYPES-2780: every plan carries the unit's TYPE beside its kind (what it is called beside what it behaves like -
services/tenants/unit_types.py): the wizard and its per-floor exceptions take a type, new units without one take the floor's or the
building's default, and the copy of a floor copies the types.

Rules held for every write: a unit with live cards is never removed (the wizard keeps it and says so - `blocked`); a card never ends up
on a removed unit; a number stands once per building under one type among live units (case-insensitive), checked on the FINAL set of a
plan, so a renumbering never collides with itself; a multi-row write runs inside a SAVEPOINT, so a refusal half-way (a phone number that already
sits in the target apartment) leaves nothing behind even though the request's own transaction commits its refusal audit rows. Every
change writes its activity rows (`activity.record`, content-free details with `via`) and the runs their audit rows."""
from __future__ import annotations

import hashlib
import json
import re
import secrets
import sqlite3
from collections import Counter
from contextlib import contextmanager
from dataclasses import dataclass, field
from typing import Any, Callable, Iterable, Iterator

from ...audit import audit
from ...db import new_id, now_iso
from ...i18n import Msg, register, t
from .. import catalog_store
from . import activity, card_units, store, unit_types
from .activity import Actor
from .model import LABEL_MAX, UNIT_KINDS, FieldInvalid, choice, clean_text
from .store import TenantsError

PER_FLOOR_MAX = 60
ADD_FLOORS_MAX = 100
FLOORS_MAX = 200  # one cap for the wizard, the floor route and the import (review 2026-12-15 F-03)
LEVEL_MIN, LEVEL_MAX = -10, 200
START_MAX = 100_000
FLOOR_NAME_MAX = 120
COPY_TARGETS_MAX = 100
NUMBERINGS: tuple[str, ...] = ("run", "floor", "keep")
LETTERS = "אבגדהוזחטיכלמנסעפצקרשת"
SORT_STEP = 10
_TRAILING_LETTERS = re.compile(r"[א-ת]+$")
_DIGITS = re.compile(r"(\d+)")
_INT_LABEL = re.compile(r"^\d{1,9}$")

TEXTS: dict[str, tuple[str, str]] = {
    "structure_moved": ("מבנה הבניין השתנה בינתיים. יש לרענן ולנסות שוב.", "The building structure changed in the meantime. Refresh and try again."),
    "plan_changed": ("התוכנית שנשלחה אינה תואמת לתצוגה המקדימה. יש להציג אותה שוב לפני השמירה.",
                     "The plan does not match its preview. Show the preview again before saving."),
    "floor_level_taken": ("כבר יש בבניין קומה בגובה הזה.", "The building already has a floor at this level."),
    # RELEASE-2690-TRAIN (test_count_forms_2660): a number right after a noun reads as its label ("ביחידה 1"), so the count form
    # never applied and one card read "ביחידה 1 כרטיסים"; the count stands after the verb now ("ליחידה יש כרטיס אחד")
    "unit_has_cards": ("ליחידה יש {n} כרטיסים. יש להעביר כל כרטיס ליחידה אחרת לפני ההסרה.",
                       "The unit holds {n} cards. Move them to another unit before removing it."),
    # CUSTOMER-REVIEW-2790: `{who}` is one name or several with commas, so the sentence never bends to it
    "unit_held": ("{unit}: רשום כאן לקוח ({who}). כדי להסיר צריך לאשר שהרישום שלו מסתיים.",
                  "{unit} has a customer ({who}). To remove it, confirm that the customer's stay ends."),
    "merge_customers": ("לא בוצע: שתי היחידות רשומות על לקוחות שונים ({unit_a}: {who_a}, {unit_b}: {who_b}). יש לסיים קודם את הרישום של אחד מהם, או לעשות החלפת לקוח.",
                        "Not done: the two units belong to different customers ({unit_a}: {who_a}, {unit_b}: {who_b}). End the stay of one of them first, or do a customer turnover."),
    "merge_same": ("אי אפשר לאחד יחידה עם עצמה.", "A unit cannot be merged with itself."),
    "import_stale": ("מבנה הבניין או הכרטיסים השתנו מאז התצוגה המקדימה. יש להעלות את הקובץ שוב.",
                     "The building or its cards changed since the preview. Upload the file again."),
    "import_gone": ("התצוגה המקדימה פגה או כבר נשמרה. יש להעלות את הקובץ שוב.", "The preview expired or was already saved. Upload the file again."),
    "import_too_large": ("הקובץ גדול מדי.", "The file is too large."),
    "import_too_many_rows": ("יש בקובץ יותר מדי שורות.", "The file has too many rows."),
    "import_format": ("אפשר לייבא קובץ CSV או Excel (xlsx) בלבד.", "Only a CSV or an Excel (xlsx) file can be imported."),
    "import_invalid": ("לא ניתן לקרוא את הקובץ.", "The file cannot be read."),
    "import_encoding": ("קידוד הקובץ אינו נתמך. יש לשמור אותו כ-CSV UTF-8.", "The file's encoding is not supported. Save it as CSV UTF-8."),
    "import_header": ("שורת הכותרת חייבת לכלול עמודת קומה ועמודת יחידה, כל עמודה פעם אחת.",
                      "The header row must name a floor column and a unit column, each once."),
    "import_empty": ("אין בקובץ שורות לייבוא.", "The file has no rows to import."),
    "import_busy": ("קובץ אחר נקרא כרגע. יש לנסות שוב בעוד רגע.", "Another file is being read. Try again in a moment."),
    "floor_full": ("בקומה כבר {limit} יחידות, המספר המרבי לקומה.", "The floor already holds {limit} units, the most a floor may hold."),
    "unit_not_empty": ("ביחידה יש כרטיסים, ולכן אי אפשר לסמן אותה כריקה. יש להעביר את הכרטיסים קודם.",
                       "The unit holds cards, so it cannot be marked vacant. Move the cards first."),
    # UNIT-TYPES-2780: `{unit}` is the unit's own name ("חדר 304"), so no sentence writes a word before it or bends to its gender
    "unit_vacant": ("{unit}: היחידה מסומנת כריקה ולכן לא מקבלת כרטיסים. יש לבטל קודם את הסימון, או לבחור יחידה אחרת.",
                    "{unit} is marked vacant and takes no cards. Clear the mark first, or choose another one."),
    "move_phone_taken": ("לא בוצע: ל{who} כבר יש כרטיס עם אותו מספר טלפון במקום היעד ({unit}). יש למחוק את אחד משני הכרטיסים ואז לנסות שוב.",
                         "Not done: the phone number of {who} already has a card in {unit}. Remove one of the two cards, then try again."),
    "move_phone_limit": ("לא בוצע: במקום היעד ({unit}) יהיו יותר מ-{limit} מספרי טלפון. יש להסיר כרטיסים או להגדיל את המספר בהגדרות.",
                         "Not done: {unit} would hold more than {limit} phone numbers. Remove cards or raise the number in the settings."),
    "floor_not_ours": ("אפשר להסיר כאן רק קומה שנוספה במסך הזה. קומה אחרת מוסרים בעץ האתר.",
                       "Only a floor added on this screen can be removed here. Remove other floors in the site tree."),
    "floor_not_empty": ("בקומה יש יחידות. יש להסיר או להעביר אותן קודם.", "The floor holds units. Remove or move them first."),
    "floor_in_use": ("הקומה כבר בשימוש במקום אחר באתר (מפה, מצלמות, אזורים או הגדרות), ולכן מסירים אותה בעץ האתר.",
                     "The floor is already used elsewhere on the site (map, cameras, areas or settings), so remove it in the site tree."),
}
register("tenants_structure", TEXTS)


def msg(name: str, **params: Any) -> Msg:
    return t(f"tenants_structure.{name}", **params)


# ---------------------------------------------------------------- reading the structure

def natural(label: str) -> list[tuple[int, int, str]]:
    """A sort key that reads the numbers inside a label as numbers (9 < 10 < 10א < 11)."""
    return [(0, int(p), "") if p.isdigit() else (1, 0, p.casefold()) for p in _DIGITS.split(label) if p]


def _unit_key(u: dict[str, Any]) -> tuple[Any, ...]:
    return (u["sort_order"], natural(u["label"]), u["id"])


def live_floors(conn: sqlite3.Connection, building_id: str) -> list[dict[str, Any]]:
    """The building's live floors from the tree, lowest first."""
    return [dict(r) for r in conn.execute(
        "SELECT id, name, level, sort_order FROM floors WHERE building_id = ? AND deleted_at IS NULL ORDER BY level, sort_order, name, id",
        (building_id,))]


def _units(conn: sqlite3.Connection, building_id: str) -> list[dict[str, Any]]:
    """Every live unit of the building (also on a floor the tree removed), with its live card count (the cards that hold it as an extra
    unit included - TENANTS-MULTI-UNIT: such a unit is never removed by the wizard and needs a target to be removed). `held`: it has a
    customer (CUSTOMER-REVIEW-2790)."""
    from .. import customer_places

    held = customer_places.held_units(conn)
    return [{**dict(r), "held": r["id"] in held} for r in conn.execute(
        "SELECT u.*, f.building_id AS building_id, f.deleted_at AS floor_deleted_at, "
        "(SELECT COUNT(*) FROM tenant_cards c WHERE c.unit_id = u.id AND c.removed_at IS NULL) "
        "+ (SELECT COUNT(*) FROM tenant_card_units l JOIN tenant_cards c ON c.id = l.card_id WHERE l.unit_id = u.id AND c.removed_at IS NULL) AS cards "
        "FROM tenant_units u JOIN floors f ON f.id = u.floor_id WHERE f.building_id = ? AND u.deleted_at IS NULL", (building_id,))]


def units_by_floor(conn: sqlite3.Connection, building_id: str) -> dict[str, list[dict[str, Any]]]:
    out: dict[str, list[dict[str, Any]]] = {}
    for u in _units(conn, building_id):
        if u["floor_deleted_at"] is None:
            out.setdefault(u["floor_id"], []).append(u)
    for units in out.values():
        units.sort(key=_unit_key)
    return out


def revision_token(conn: sqlite3.Connection, building_id: str) -> str:
    """Changes whenever a floor of the building or any of its units, or a unit type, changes (a unit write always bumps the unit's revision)."""
    h = hashlib.sha256()
    for f in conn.execute("SELECT id, level, name, sort_order FROM floors WHERE building_id = ? AND deleted_at IS NULL ORDER BY id", (building_id,)):
        h.update(f"f|{f[0]}|{f[1]}|{f[2]}|{f[3]}\n".encode())
    for u in conn.execute("SELECT u.id, u.revision, u.floor_id FROM tenant_units u JOIN floors f ON f.id = u.floor_id "
                          "WHERE f.building_id = ? AND u.deleted_at IS NULL ORDER BY u.id", (building_id,)):
        h.update(f"u|{u[0]}|{u[1]}|{u[2]}\n".encode())
    for t_ in conn.execute("SELECT key, revision FROM tenant_unit_types ORDER BY key"):  # UNIT-TYPES-2780: a plan names types
        h.update(f"t|{t_[0]}|{t_[1]}\n".encode())
    return h.hexdigest()[:20]


def cards_token(conn: sqlite3.Connection, building_id: str) -> str:
    """Changes whenever a live card of the building is created, edited, moved or removed."""
    h = hashlib.sha256()
    for c in conn.execute("SELECT c.id, c.revision, c.unit_id FROM tenant_cards c JOIN tenant_units u ON u.id = c.unit_id "
                          "JOIN floors f ON f.id = u.floor_id WHERE f.building_id = ? AND c.removed_at IS NULL ORDER BY c.id", (building_id,)):
        h.update(f"c|{c[0]}|{c[1]}|{c[2]}\n".encode())
    return h.hexdigest()[:20]


def editor_view(conn: sqlite3.Connection, building_id: str) -> dict[str, Any]:
    """{floors: [{id, name, level, cards, units: [unit rows with `cards` and `living`]}], revision, units, cards} - the units in their place order;
    the `cards` of a floor and of the building count a person once (store.people). Of a unit, `cards` are all that stand in it and `living` who
    lives there today."""
    from .store import living, people

    by_floor, places = units_by_floor(conn, building_id), living(conn, building_id)
    on_floor, total = people((floor_id, card_id) for floor_id, _, card_id in places)
    in_unit = Counter(unit_id for _, unit_id, _ in places)
    for u in (u for units_ in by_floor.values() for u in units_):
        u["living"] = in_unit[u["id"]]
    floors = [{"id": f["id"], "name": f["name"], "level": f["level"], "cards": on_floor.get(f["id"], 0), "units": by_floor.get(f["id"], [])}
              for f in live_floors(conn, building_id)]
    units = [u for f in floors for u in f["units"]]
    of_building, of_floor = unit_types.defaults(conn, building_id)
    for f in floors:
        f["default_type"] = of_floor.get(f["id"])
    return {"floors": floors, "revision": revision_token(conn, building_id), "units": len(units), "cards": total, "default_type": of_building}


Placed = tuple[str, str | None]  # (a case-folded label, the type it stands under; None = nobody knows, the number is taken for every type)


def _placed(types: dict[str, unit_types.UnitType], units: Iterable[dict[str, Any]]) -> set[Placed]:
    return {(u["label"].casefold(), unit_types.type_key_of(types, u)) for u in units}


def taken_labels(conn: sqlite3.Connection, building_id: str, exclude: set[str] | None = None) -> set[str]:
    """The labels (case-folded) of the building's live units, `exclude` ids left out."""
    return {u["label"].casefold() for u in _units(conn, building_id) if not exclude or u["id"] not in exclude}


# ---------------------------------------------------------------- who edits

def may_edit(viewer: Any, building_id: str) -> bool:
    """Owner decision Q25, confirmed by the owner's answer Q23 of 16.12 (TENANTS-ANSWERS-B-2690): the management company and the system
    administrator (`tenants.structure`) only. The committee, its chairperson included, never edits the structure."""
    from .model import STRUCTURE

    return bool(viewer.holds(STRUCTURE, building_id))


# ---------------------------------------------------------------- the transaction rule

@contextmanager
def atomic(conn: sqlite3.Connection) -> Iterator[None]:
    """All or nothing inside the request's transaction (which commits its refusal rows - db.Database.connection)."""
    name = f"tenants_struct_{secrets.token_hex(4)}"
    conn.execute(f"SAVEPOINT {name}")
    try:
        yield
    except BaseException:
        conn.execute(f"ROLLBACK TO SAVEPOINT {name}")
        conn.execute(f"RELEASE SAVEPOINT {name}")
        raise
    conn.execute(f"RELEASE SAVEPOINT {name}")


def _change(before: Any, after: Any) -> dict[str, Any]:
    try:
        activity.content_free({"from": before, "to": after})
    except ValueError:
        return {"changed": True}
    return {"from": before, "to": after}


def _int(value: Any, field_name: str, lo: int, hi: int) -> int:
    if isinstance(value, bool) or not isinstance(value, int):
        raise FieldInvalid(field_name, "integer")
    if not lo <= value <= hi:
        raise FieldInvalid(field_name, "range")
    return value


# ---------------------------------------------------------------- the wizard input

def _choice_of(body: dict[str, Any], name: str, older: str, prefix: str, types: Iterable[str]) -> str | None:
    """A type of the request (`name`) or the older kind (`older`); None when neither is given."""
    if body.get(name) is not None:
        return choice(body[name], prefix + name, tuple(types))
    return choice(body[older], prefix + older, UNIT_KINDS) if body.get(older) is not None else None


@dataclass(frozen=True)
class FloorAdd:
    level: int
    name: str


@dataclass(frozen=True)
class FloorRule:
    """A per-floor exception: an existing floor by id, or a floor (existing or added) by level; `count` units, `kind` (a type of
    UNIT-TYPES-2780 or `vacant`) for all of them."""
    floor_id: str | None
    level: int | None
    count: int
    kind: str | None


@dataclass(frozen=True)
class WizardSpec:
    per_floor: int
    default_kind: str | None = None  # a type or `vacant`; None = the floor's default, the building's, an apartment (UNIT-TYPES-2780)
    numbering: str = "run"
    start: int = 1
    add_floors: tuple[FloorAdd, ...] = ()
    exceptions: tuple[FloorRule, ...] = field(default=())

    @classmethod
    def parse(cls, body: dict[str, Any], types: Iterable[str] = ()) -> "WizardSpec":
        """The request body (without apply / revision / plan); FieldInvalid on any bad value. `types`: the types that can be chosen
        (`default_type`, an exception's `type`); `default_kind` and `kind` are the older names of the same two."""
        per_floor = _int(body.get("per_floor"), "per_floor", 0, PER_FLOOR_MAX)
        kind = _choice_of(body, "default_type", "default_kind", "", types)
        numbering = choice(body.get("numbering", "run"), "numbering", NUMBERINGS)
        start = _int(body.get("start", 1), "start", 0, START_MAX)
        raw_adds = body.get("add_floors") or []
        if not isinstance(raw_adds, list) or len(raw_adds) > ADD_FLOORS_MAX:
            raise FieldInvalid("add_floors", "too_many")
        adds: list[FloorAdd] = []
        for a in raw_adds:
            if not isinstance(a, dict) or set(a) - {"level", "name"}:
                raise FieldInvalid("add_floors", "shape")
            level = _int(a.get("level"), "add_floors.level", LEVEL_MIN, LEVEL_MAX)
            if any(x.level == level for x in adds):
                raise FieldInvalid("add_floors.level", "duplicate")
            adds.append(FloorAdd(level, clean_text(a.get("name"), "add_floors.name", max_len=FLOOR_NAME_MAX, required=True)))
        raw_rules = body.get("exceptions") or []
        if not isinstance(raw_rules, list) or len(raw_rules) > FLOORS_MAX:
            raise FieldInvalid("exceptions", "too_many")
        rules: list[FloorRule] = []
        for r in raw_rules:
            if not isinstance(r, dict) or set(r) - {"floor_id", "level", "count", "kind", "type"}:
                raise FieldInvalid("exceptions", "shape")
            fid, level = r.get("floor_id"), r.get("level")
            if (fid is None) == (level is None):
                raise FieldInvalid("exceptions", "floor")
            if fid is not None and (not isinstance(fid, str) or not fid or len(fid) > 64):
                raise FieldInvalid("exceptions.floor_id", "type")
            if level is not None:
                level = _int(level, "exceptions.level", LEVEL_MIN, LEVEL_MAX)
            rules.append(FloorRule(fid, level, _int(r.get("count"), "exceptions.count", 0, PER_FLOOR_MAX), _choice_of(r, "type", "kind", "exceptions.", types)))
        return cls(per_floor, kind, numbering, start, tuple(adds), tuple(rules))


# ---------------------------------------------------------------- planning (shared by the wizard, the copy and the import)

@dataclass
class Slot:
    """One unit of a planned floor: an existing unit (`id`) or a new one (`id` None)."""
    id: str | None
    label: str
    kind: str
    cards: int = 0
    action: str = "create"  # create | keep | change | remove | blocked
    from_label: str | None = None
    from_kind: str | None = None
    sort_order: int = 0
    from_sort: int | None = None
    type: str | None = None  # UNIT-TYPES-2780: what the unit is; None = a vacant unit nobody gave a type
    from_type: str | None = None


@dataclass
class PlanFloor:
    floor_id: str | None
    level: int
    name: str
    new: bool
    slots: list[Slot]


Kinded = tuple[str, str | None]  # (the kind a unit behaves like, its type)


def _kinded(types: dict[str, unit_types.UnitType], choice_: str, was: str | None = None) -> Kinded:
    """What a chosen type (or `vacant`, which keeps the type the unit had) makes of a unit."""
    return ("vacant", was) if choice_ == "vacant" else (types[choice_].base, choice_)


def _resize(types: dict[str, unit_types.UnitType], existing: list[dict[str, Any]], want: int, *, kind_all: str | None, new_kinds: list[Kinded]) -> list[Slot]:
    """Keep the first `want` units, remove the rest - except a unit with cards or a customer, which stays (`blocked`); add new units for the gap.
    `kind_all` (an explicit type for the floor) applies to every kept unit, but a unit with cards never becomes `vacant`."""
    slots: list[Slot] = []
    for i, u in enumerate(existing):
        was = unit_types.type_key_of(types, u)
        action = "keep" if i < want else ("blocked" if u["cards"] or u["held"] else "remove")
        kind, key = (u["kind"], was) if action == "remove" or not kind_all or (kind_all == "vacant" and u["cards"]) else _kinded(types, kind_all, was)
        slots.append(Slot(u["id"], u["label"], kind, u["cards"], action, u["label"], u["kind"], u["sort_order"], u["sort_order"], key, was))
    for k in range(max(0, want - len(existing))):
        kind, key = new_kinds[len(existing) + k] if len(existing) + k < len(new_kinds) else new_kinds[-1]
        slots.append(Slot(None, "", kind, type=key))
    return slots


def _max_int(labels: Any) -> int:
    return max((int(x) for x in labels if _INT_LABEL.match(x)), default=0)


def _with_letter(base: str, taken: set[str]) -> str:
    """`base` + the first Hebrew letter whose label is free (23 -> 23א, 23ב ...), then `base-2`, `base-3` ..."""
    base = (_TRAILING_LETTERS.sub("", base) or base)[: LABEL_MAX - 1]
    for ch in LETTERS:
        if (base + ch).casefold() not in taken:
            return base + ch
    n = 2
    while f"{base}-{n}".casefold() in taken:
        n += 1
    return f"{base}-{n}"


def _finish(floors: list[PlanFloor], numbering: str, start: int, outside: set[Placed]) -> None:
    """Give every live slot its final label (by `numbering`) and place; mark changes; refuse a collision in the final set."""
    live = [(f, s) for f in floors for s in f.slots if s.action != "remove"]
    if numbering == "run":
        for n, (_f, s) in enumerate(live, start=start):
            s.label = str(n)
    elif numbering == "floor":
        widest = max((sum(1 for s in f.slots if s.action != "remove") for f in floors), default=0)
        pad = 2 if widest >= 10 else 1
        for f in floors:
            for k, s in enumerate((s for s in f.slots if s.action != "remove"), start=1):
                s.label = f"{f.level}{k:0{pad}d}"
    else:  # keep: existing labels stay; new units continue after the building's highest number
        nxt = max(_max_int(s.label for _f, s in live if s.id), _max_int(label for label, _t in outside), start - 1) + 1
        used = {s.label.casefold() for _f, s in live if s.id} | {label for label, _t in outside}
        for _f, s in live:
            if s.id is None and not s.label:
                while str(nxt).casefold() in used:
                    nxt += 1
                s.label = str(nxt)
                used.add(s.label.casefold())
                nxt += 1
    seen: dict[str, set[str | None]] = {}
    for label, key in outside:
        seen.setdefault(label, set()).add(key)
    for _f, s in live:
        there = seen.setdefault(s.label.casefold(), set())
        if not s.label or len(s.label) > LABEL_MAX or any(unit_types.clashes(s.type, key) for key in there):
            raise TenantsError("tenants_label_taken", 409, {"field": "label"})
        there.add(s.type)
    for f in floors:
        for k, s in enumerate((s for s in f.slots if s.action != "remove"), start=1):
            s.sort_order = k * SORT_STEP
            if s.action == "keep" and (s.label != s.from_label or s.kind != s.from_kind or s.type != s.from_type):
                s.action = "change"


def _plan_answer(conn: sqlite3.Connection, building_id: str, floors: list[PlanFloor]) -> dict[str, Any]:
    out_floors = []
    namer = unit_types.names(conn)
    totals = {"floors_added": 0, "created": 0, "changed": 0, "renamed": 0, "removed": 0, "blocked": 0, "units_after": 0}
    for f in floors:
        totals["floors_added"] += int(f.new)
        units = []
        for s in f.slots:
            units.append({"id": s.id, "label": s.label, "kind": s.kind, "cards": s.cards, "action": s.action, "from_label": s.from_label,
                          "from_kind": s.from_kind, "type": s.type, "from_type": s.from_type, "unit_name": namer.compose(s.type, s.label)})
            totals["created"] += s.action == "create"
            totals["changed"] += s.action == "change"
            totals["removed"] += s.action == "remove"
            totals["blocked"] += s.action == "blocked"
            totals["renamed"] += bool(s.id) and s.action != "remove" and s.label != s.from_label
            totals["units_after"] += s.action != "remove"
        out_floors.append({"floor_id": f.floor_id, "level": f.level, "name": f.name, "new": f.new, "units": units})
    revision = revision_token(conn, building_id)
    digest = hashlib.sha256(json.dumps({"r": revision, "f": [[f.floor_id, f.level, f.name, [[s.id, s.label, s.kind, s.type, s.action, s.sort_order]
                                                                                              for s in f.slots]] for f in floors]},
                                       ensure_ascii=False, separators=(",", ":")).encode()).hexdigest()[:24]
    return {"revision": revision, "plan": digest, "floors": out_floors, "totals": totals, "_floors": floors}


def public(plan: dict[str, Any]) -> dict[str, Any]:
    return {k: v for k, v in plan.items() if not k.startswith("_")}


def wizard_plan(conn: sqlite3.Connection, building_id: str, spec: WizardSpec) -> dict[str, Any]:
    """The dry run: every floor (tree floors and the floors to add, lowest first) with its units as they will be."""
    tree = live_floors(conn, building_id)
    levels = {f["level"] for f in tree}
    for a in spec.add_floors:
        if a.level in levels:
            raise FieldInvalid("add_floors.level", "taken")
    if len(tree) + len(spec.add_floors) > FLOORS_MAX:
        raise FieldInvalid("add_floors", "too_many")
    rows: list[tuple[tuple[Any, ...], PlanFloor]] = [((f["level"], f["sort_order"], f["name"], f["id"]), PlanFloor(f["id"], f["level"], f["name"], False, []))
                                                     for f in tree]
    rows += [((a.level, a.level, a.name, ""), PlanFloor(None, a.level, a.name, True, [])) for a in spec.add_floors]
    rows.sort(key=lambda r: r[0])
    floors = [r[1] for r in rows]
    rule_of: dict[int, FloorRule] = {}
    for rule in spec.exceptions:
        hits = [i for i, f in enumerate(floors) if (rule.floor_id is not None and f.floor_id == rule.floor_id)
                or (rule.level is not None and f.level == rule.level)]
        if not hits:
            raise FieldInvalid("exceptions", "floor")
        for i in hits:
            if i in rule_of:
                raise FieldInvalid("exceptions", "duplicate")
            rule_of[i] = rule
    by_floor = units_by_floor(conn, building_id)
    types = unit_types.load(conn)
    of_building, of_floor = unit_types.defaults(conn, building_id)
    fallback = unit_types.fallback(conn, building_id)
    for i, f in enumerate(floors):
        rule = rule_of.get(i)
        want = rule.count if rule else spec.per_floor
        kind_all = rule.kind if rule else None
        usual = (spec.default_kind if spec.default_kind != "vacant" else None) or of_floor.get(f.floor_id or "") or of_building
        f.slots = _resize(types, by_floor.get(f.floor_id or "", []), want, kind_all=kind_all,
                          new_kinds=[_kinded(types, kind_all or spec.default_kind or usual or fallback, usual)])
    _finish(floors, spec.numbering, spec.start, _outside_labels(conn, building_id))
    return _plan_answer(conn, building_id, floors)


def _outside_labels(conn: sqlite3.Connection, building_id: str) -> set[Placed]:
    """Labels of live units that sit on a floor the tree removed: still taken, never part of a plan."""
    return _placed(unit_types.load(conn), (u for u in _units(conn, building_id) if u["floor_deleted_at"] is not None))


def _execute(conn: sqlite3.Connection, building_id: str, floors: list[PlanFloor], actor: Actor, via: str) -> None:
    from .. import customer_places

    now, types = now_iso(), unit_types.load(conn)
    for f in floors:
        if f.new:
            f.floor_id = insert_floor(conn, building_id, f.name, f.level, actor)
    for f in floors:
        for s in f.slots:
            if s.action == "remove":
                cur = conn.execute("UPDATE tenant_units SET deleted_at = ?, updated_at = ?, revision = revision + 1 WHERE id = ? AND deleted_at IS NULL "
                                   "AND NOT EXISTS (SELECT 1 FROM tenant_cards c WHERE c.unit_id = tenant_units.id AND c.removed_at IS NULL) "
                                   "AND NOT EXISTS (SELECT 1 FROM tenant_card_units l JOIN tenant_cards c ON c.id = l.card_id "
                                   "WHERE l.unit_id = tenant_units.id AND c.removed_at IS NULL)",
                                   (now, now, s.id))
                if cur.rowcount != 1:
                    raise TenantsError("tenants_unit_has_cards", 409)
                customer_places.unit_removed(conn, {"id": s.id, "floor_id": f.floor_id}, actor)
                activity.record(conn, action="unit.removed", actor=actor, unit_id=s.id, building_id=building_id, detail={"via": via})
            elif s.id is None:
                uid = new_id()
                kind, stored = unit_types.columns(types, s.type, s.kind == "vacant")
                conn.execute("INSERT INTO tenant_units(id, floor_id, label, kind, type_key, entrance, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, '', ?, ?, ?)",
                             (uid, f.floor_id, s.label, kind, stored, s.sort_order, now, now))
                s.id = uid
                activity.record(conn, action="unit.created", actor=actor, unit_id=uid, building_id=building_id, detail={"kind": s.kind, "via": via})
            elif s.label != s.from_label or s.kind != s.from_kind or s.type != s.from_type or s.sort_order != s.from_sort:
                kind, stored = unit_types.columns(types, s.type, s.kind == "vacant")
                conn.execute("UPDATE tenant_units SET label = ?, kind = ?, type_key = ?, sort_order = ?, updated_at = ?, revision = revision + 1 WHERE id = ?",
                             (s.label, kind, stored, s.sort_order, now, s.id))
                detail: dict[str, Any] = {}
                if s.label != s.from_label:
                    detail["label"] = _change(s.from_label, s.label)
                if s.kind != s.from_kind:
                    detail["kind"] = _change(s.from_kind, s.kind)
                if s.type != s.from_type:
                    detail["type"] = _change(s.from_type, s.type)
                if detail:
                    activity.record(conn, action="unit.updated", actor=actor, unit_id=s.id, building_id=building_id, detail={**detail, "via": via})


def _apply(conn: sqlite3.Connection, building_id: str, revision: str, plan: str, make: Any, actor: Actor, via: str) -> dict[str, Any]:
    with atomic(conn):
        if revision_token(conn, building_id) != revision:
            raise TenantsError("tenants_structure_moved", 409)
        answer = make()
        if answer["plan"] != plan:
            raise TenantsError("tenants_plan_changed", 409)
        _execute(conn, building_id, answer["_floors"], actor, via)
        totals = answer["totals"]
        audit(conn, actor=actor.principal, action=f"tenants.structure.{via}", decision="allowed", resource_type="tenant_building",
              resource_id=building_id, request_id=actor.request_id, details={k: totals[k] for k in totals})
    return answer


def wizard_apply(conn: sqlite3.Connection, building_id: str, spec: WizardSpec, *, revision: str, plan: str, actor: Actor) -> dict[str, Any]:
    """Write exactly the dry run of `spec` - refused (409) when the structure moved since `revision` or the plan differs from `plan`."""
    return _apply(conn, building_id, revision, plan, lambda: wizard_plan(conn, building_id, spec), actor, "wizard")


# ---------------------------------------------------------------- floors

def insert_floor(conn: sqlite3.Connection, building_id: str, name: str, level: int, actor: Actor) -> str:
    """An empty floor in the site's tree (no plan), audited as the tree's own `floor.create`."""
    fid = new_id()
    catalog_store.insert_floor(conn, fid, building_id, name, level, level, now_iso())
    audit(conn, actor=actor.principal, action="floor.create", decision="allowed", resource_type="floor", resource_id=fid, request_id=actor.request_id,
          details={"name": name, "building_id": building_id, "level": level, "via": "tenants.structure"})
    return fid


def add_floor(conn: sqlite3.Connection, building_id: str, *, name: Any, level: Any, actor: Actor) -> dict[str, Any]:
    name = clean_text(name, "name", max_len=FLOOR_NAME_MAX, required=True)
    level = _int(level, "level", LEVEL_MIN, LEVEL_MAX)
    tree = live_floors(conn, building_id)
    if any(f["level"] == level for f in tree):
        raise TenantsError("tenants_floor_level_taken", 409, {"field": "level"})
    if len(tree) >= FLOORS_MAX:
        raise FieldInvalid("level", "too_many")
    fid = insert_floor(conn, building_id, name, level, actor)
    return {"id": fid, "name": name, "level": level}


def _ours(conn: sqlite3.Connection, floor_ids: list[str]) -> set[str]:
    """The floors this module added to the tree (their `floor.create` audit row says `via: tenants.structure`)."""
    if not floor_ids:
        return set()
    marks = ",".join("?" * len(floor_ids))
    return {r[0] for r in conn.execute(
        f"SELECT resource_id FROM audit_log WHERE action = 'floor.create' AND resource_type = 'floor' AND resource_id IN ({marks}) "
        "AND json_extract(details_json, '$.via') = 'tenants.structure'", floor_ids)}


def _floor_columns(conn: sqlite3.Connection) -> list[tuple[str, str]]:
    """Every (table, column) of the database that names a floor (`floor_id`, `*_floor_id`), except the tree's own table."""
    out = []
    for (table,) in conn.execute("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'"):
        if table == "floors":
            continue
        for col in conn.execute(f'PRAGMA table_info("{table}")'):
            if col[1] == "floor_id" or col[1].endswith("_floor_id"):
                out.append((table, col[1]))
    return out


def floor_in_use(conn: sqlite3.Connection, floor_id: str) -> bool:
    """Anything on the site that names the floor: a live unit, any row of another table (map items, plans, areas, cameras, shares ...)
    or the map's default floor. A closed unit does not count."""
    for table, col in _floor_columns(conn):
        if table == "tenant_units":
            continue  # units are judged by floor_has_units (a closed unit keeps its floor's id)
        if conn.execute(f'SELECT 1 FROM "{table}" WHERE "{col}" = ? LIMIT 1', (floor_id,)).fetchone():
            return True
    row = conn.execute("SELECT value FROM settings WHERE key = 'map.default_floor'").fetchone()
    return bool(row and row[0] and floor_id in str(row[0]))


def floor_has_units(conn: sqlite3.Connection, floor_id: str) -> bool:
    return conn.execute("SELECT 1 FROM tenant_units WHERE floor_id = ? AND deleted_at IS NULL LIMIT 1", (floor_id,)).fetchone() is not None


def removable_floors(conn: sqlite3.Connection, floors: list[dict[str, Any]]) -> set[str]:
    """Review F-03 (interim): the floors the editor offers to remove - added by this module and holding no live unit. Whether anything
    else on the site uses the floor is checked by the removal itself (`tenants_floor_in_use`), not on every view: that scan reads every
    table that names a floor."""
    empty = [f["id"] for f in floors if not f.get("units")]
    return {fid for fid in _ours(conn, empty) if not floor_has_units(conn, fid)}


def check_floor_removable(conn: sqlite3.Connection, floor_id: str) -> None:
    """The precise refusal for a floor the editor may not remove (see `removable_floors`)."""
    if floor_id not in _ours(conn, [floor_id]):
        raise TenantsError("tenants_floor_not_ours", 409)
    if floor_has_units(conn, floor_id):
        raise TenantsError("tenants_floor_not_empty", 409)
    if floor_in_use(conn, floor_id):
        raise TenantsError("tenants_floor_in_use", 409)


def remove_floor(conn: sqlite3.Connection, floor_id: str, actor: Actor) -> None:
    """Remove an empty floor this module added (the tree's own removal handles every other floor), audited as the tree's
    `floor.delete` with `via: tenants.structure`."""
    check_floor_removable(conn, floor_id)
    now = now_iso()
    catalog_store.soft_delete_floor(conn, floor_id, now)
    audit(conn, actor=actor.principal, action="floor.delete", decision="allowed", resource_type="floor", resource_id=floor_id,
          request_id=actor.request_id, details={"via": "tenants.structure", "empty": True})


# ---------------------------------------------------------------- per-floor editing

def next_label(conn: sqlite3.Connection, building_id: str, floor_id: str) -> str:
    """The label of a hand-added unit: the floor's last unit with a Hebrew letter (23 -> 23א); on an empty floor the number after the
    building's highest number. Never a label in use anywhere in the building."""
    taken = taken_labels(conn, building_id)
    units = units_by_floor(conn, building_id).get(floor_id, [])
    if units:
        return _with_letter(units[-1]["label"], taken)
    n = _max_int(u["label"] for u in _units(conn, building_id)) + 1
    while str(n).casefold() in taken:
        n += 1
    return str(n)


def add_unit(conn: sqlite3.Connection, *, floor_id: str, label: Any = None, kind: Any = None, entrance: Any = "", actor: Actor, type_key: Any = None,
             vacant: bool = False) -> dict[str, Any]:
    """One unit at the end of its floor; with no label it takes the letter rule of `next_label`, with no type the floor's or the
    building's default. Neighbours are never touched."""
    from .access import building_of_floor

    building_id = building_of_floor(conn, floor_id)
    if building_id is None:
        raise TenantsError("tenants_floor_gone", 404)
    if label is None or (isinstance(label, str) and not label.strip()):
        label = next_label(conn, building_id, floor_id)
    units = units_by_floor(conn, building_id).get(floor_id, [])
    check_room(conn, building_id, floor_id, units=units)
    order = max((u["sort_order"] for u in units), default=0) + SORT_STEP
    return store.create_unit(conn, floor_id=floor_id, label=label, kind=kind, type_key=type_key, vacant=vacant, entrance=entrance or "",
                             sort_order=order, actor=actor)


def check_room(conn: sqlite3.Connection, building_id: str, floor_id: str, units: list[dict[str, Any]] | None = None) -> None:
    """Review F-07: the units-per-floor cap of the wizard holds for every way a unit reaches a floor."""
    if units is None:
        units = units_by_floor(conn, building_id).get(floor_id, [])
    if len(units) >= PER_FLOOR_MAX:
        raise TenantsError("tenants_floor_full", 409, {"limit": PER_FLOOR_MAX})


def check_not_vacant(conn: sqlite3.Connection, target: dict[str, Any]) -> None:
    """Review F-08: a vacant unit takes no card (a move or a merge into it is refused)."""
    if target["kind"] == "vacant":
        raise TenantsError("tenants_unit_vacant", 409, {"unit": target["label"], "unit_name": unit_types.names(conn).of(target)})


MERGE_FILL = ("lives_from", "lives_until", "note")  # blank fields of the surviving card that a merged duplicate fills


def _merge_duplicate(conn: sqlite3.Connection, dup: dict[str, Any], target: dict[str, Any], actor: Actor) -> bool:
    """Q25: `dup` (a card of the unit being merged) has the same number as a live card of `target`: fill that card's blank fields
    from `dup` (and an unknown consent with a known one), then remove `dup`. False when no card of `target` holds the number."""
    if not dup["phone_key"]:
        return False
    keep = next((c for c in store.cards_of_unit(conn, target["id"]) if c["phone_key"] == dup["phone_key"]), None)
    if keep is None:
        return False
    now = now_iso()
    sets: dict[str, Any] = {k: dup[k] for k in MERGE_FILL if dup.get(k) and not keep.get(k)}
    for k in ("wa_consent", "marketing_consent"):
        if keep[k] == "unknown" and dup[k] != "unknown":
            sets[k], sets[f"{k}_at"] = dup[k], dup[f"{k}_at"] or now
            if k == "wa_consent":
                sets["wa_consent_via"], sets["wa_consent_notice"] = dup["wa_consent_via"], dup["wa_consent_notice"]
    if sets:
        assign = ", ".join(f"{k} = ?" for k in sets)
        conn.execute(f"UPDATE tenant_cards SET {assign}, updated_at = ?, revision = revision + 1 WHERE id = ?", (*sets.values(), now, keep["id"]))
    store.remove_card(conn, dup["id"], dup["revision"], actor=actor)
    activity.record(conn, action="card.merged", actor=actor, card_id=dup["id"], unit_id=target["id"], building_id=target["building_id"],
                    detail={"into": keep["id"], "filled": sorted(k for k in sets if not k.endswith(("_at", "_via", "_notice")))})
    audit(conn, actor=actor.principal, action="tenants.card.merged", decision="allowed", resource_type="tenant_card", resource_id=keep["id"],
          request_id=actor.request_id, details={"from_card": dup["id"], "into_card": keep["id"], "unit": target["id"]})
    return True


def _move_all(conn: sqlite3.Connection, unit_id: str, target: dict[str, Any], actor: Actor, *, merge_duplicates: bool = False) -> tuple[int, int]:
    """Every live card of `unit_id` to `target` (the number rules of the target apartment hold for each); the caller's atomic()
    undoes them all when one is refused. A refusal names the card and the unit (review F-13), never the number. With
    `merge_duplicates` (Q25) a card whose number already has a card in `target` is merged into it instead. Returns (moved, merged)."""
    moved = merged = 0
    cards = store.cards_of_unit(conn, unit_id)
    if cards:
        check_not_vacant(conn, target)
    for c in cards:
        if merge_duplicates and _merge_duplicate(conn, c, target, actor):
            merged += 1
            continue
        try:
            store.move_card(conn, c["id"], c["revision"], target["id"], actor=actor)
        except TenantsError as e:
            if e.code == "tenants_phone_taken":
                raise TenantsError("tenants_move_phone_taken", 409, {"card": c["id"], "name": c["name"], "unit": target["label"],
                                                                     "unit_name": unit_types.names(conn).of(target)}) from e
            if e.code == "tenants_phone_limit":
                raise TenantsError("tenants_move_phone_limit", 409, {"limit": e.details.get("limit"), "unit": target["label"],
                                                                     "unit_name": unit_types.names(conn).of(target)}) from e
            raise
        moved += 1
    return moved, merged


def _relink(conn: sqlite3.Connection, unit_id: str, target: dict[str, Any], actor: Actor, via: str) -> int:
    """TENANTS-MULTI-UNIT: the cards that hold `unit_id` as an extra unit follow it to `target` (a vacant target takes none)."""
    if card_units.live_link_count(conn, unit_id):
        check_not_vacant(conn, target)
    return card_units.relink_unit(conn, unit_id, target, actor=actor, via=via)


def held_refusal(conn: sqlite3.Connection, unit: dict[str, Any], who: list[str]) -> TenantsError:
    """CUSTOMER-REVIEW-2790: a unit with a customer is removed only after somebody said yes to his name."""
    return TenantsError("tenants_unit_held", 409, {"unit": unit["label"], "unit_name": unit_types.names(conn).of(unit), "customers": who})


def remove_unit(conn: sqlite3.Connection, unit_id: str, revision: int, *, move_to: str | None, actor: Actor,
                leaves: Callable[[dict[str, Any]], None] | None = None) -> int:
    """Remove a unit; one that holds cards only with `move_to` (every card moves, or nothing happens). Returns the cards moved. `leaves` is
    asked about its customer before anything is written; whoever holds it then holds it no more (services/customer_places)."""
    from .. import customer_places

    unit = store.get_unit(conn, unit_id)
    if unit is None:
        raise TenantsError("tenants_unit_gone", 404)
    if unit["revision"] != revision:
        raise TenantsError("tenants_unit_moved", 409)
    cards = len(store.cards_of_unit(conn, unit_id)) + card_units.live_link_count(conn, unit_id)  # TENANTS-MULTI-UNIT: linked people too
    if cards and not move_to:
        raise TenantsError("tenants_unit_has_cards", 409, {"cards": cards})
    if leaves:
        leaves(unit)
    with atomic(conn):
        moved = 0
        if cards:
            target = store.get_unit(conn, move_to or "")
            if target is None or target["building_id"] != unit["building_id"]:
                raise TenantsError("tenants_unit_gone", 404)
            if target["id"] == unit_id:
                raise FieldInvalid("move_to", "same")
            moved, _merged = _move_all(conn, unit_id, target, actor)
            _relink(conn, unit_id, target, actor, "unit_removed")
        store.remove_unit(conn, unit_id, revision, actor=actor)
        customer_places.unit_removed(conn, unit, actor)
    return moved


def merge(conn: sqlite3.Connection, unit_id: str, revision: int, *, into: str, into_revision: int, label: Any = None,
          actor: Actor, merge_duplicates: bool = False) -> tuple[dict[str, Any], int, int]:
    """Merge `unit_id` into `into`: its cards move (a duplicate number merges into the target's card with `merge_duplicates`), it is
    closed with `merged_into`, its customer goes on in `into` (services/customer_places; two different customers are refused), and `into` may
    take a new label - one transaction. Returns (the surviving unit, cards moved, cards merged)."""
    from .. import customer_places, customers

    unit = store.get_unit(conn, unit_id)
    target = store.get_unit(conn, into)
    if unit is None or target is None or target["building_id"] != unit["building_id"]:
        raise TenantsError("tenants_unit_gone", 404)
    if unit_id == into:
        raise TenantsError("tenants_merge_same", 422, {"field": "into"})
    if unit["revision"] != revision or target["revision"] != into_revision:
        raise TenantsError("tenants_unit_moved", 409)
    two = customer_places.two_customers(conn, unit, target) if customers.enabled(conn) else None
    if two:
        name = unit_types.names(conn).of
        raise TenantsError("tenants_merge_customers", 409, {"units": [name(unit), name(target)], "customers": list(two)})
    with atomic(conn):
        moved, merged = _move_all(conn, unit_id, target, actor, merge_duplicates=merge_duplicates)
        _relink(conn, unit_id, target, actor, "unit_merged")
        now = now_iso()
        conn.execute("UPDATE tenant_units SET deleted_at = ?, merged_into = ?, updated_at = ?, revision = revision + 1 WHERE id = ?",
                     (now, into, now, unit_id))
        customer_places.unit_merged(conn, unit, target, actor)
        activity.record(conn, action="unit.merged", actor=actor, unit_id=unit_id, building_id=unit["building_id"],
                        detail={"into": into, "cards": moved, **({"merged": merged} if merged else {})})
        if label is not None and label != target["label"]:
            survivor = store.update_unit(conn, into, into_revision, {"label": label}, actor=actor)
        else:
            survivor = store.get_unit(conn, into) or target
    return survivor, moved, merged


# ---------------------------------------------------------------- copying a floor's layout

def copy_floor_plan(conn: sqlite3.Connection, building_id: str, from_floor_id: str, to_floor_ids: list[str]) -> dict[str, Any]:
    """The dry run of copying one floor's layout (its count and the kind at each place) to other floors of the same building.

    New units on a target floor are numbered like the source when the source is floor-numbered (21, 22 on level 2 -> 31, 32 on level
    3); otherwise they continue after the building's highest number. Existing units keep their labels; a surplus unit without cards is
    removed, one with cards stays (`blocked`)."""
    tree = {f["id"]: f for f in live_floors(conn, building_id)}
    if from_floor_id not in tree:
        raise FieldInvalid("from_floor_id", "floor")
    if not to_floor_ids or len(to_floor_ids) > COPY_TARGETS_MAX or len(set(to_floor_ids)) != len(to_floor_ids):
        raise FieldInvalid("to_floor_ids", "choice")
    if any(fid not in tree or fid == from_floor_id for fid in to_floor_ids):
        raise FieldInvalid("to_floor_ids", "floor")
    by_floor = units_by_floor(conn, building_id)
    source = by_floor.get(from_floor_id, [])
    src_level = str(tree[from_floor_id]["level"])
    floor_style = bool(source) and all(re.fullmatch(re.escape(src_level) + r"\d+", u["label"]) for u in source)
    targets = sorted((tree[fid] for fid in to_floor_ids), key=lambda f: (f["level"], f["sort_order"], f["name"], f["id"]))
    taken = taken_labels(conn, building_id)
    types = unit_types.load(conn)
    layout: list[Kinded] = [(u["kind"], unit_types.type_key_of(types, u)) for u in source]
    floors: list[PlanFloor] = []
    for f in targets:
        existing = by_floor.get(f["id"], [])
        slots = _resize(types, existing, len(source), kind_all=None, new_kinds=layout or [_kinded(types, unit_types.default_for(conn, building_id, f["id"]))])
        for k, s in enumerate(slots):
            if s.action in ("keep", "blocked") and k < len(source) and not (layout[k][0] == "vacant" and s.cards):
                s.kind, s.type = layout[k]
        for s in slots:
            if s.action == "remove":
                taken.discard(s.label.casefold())
        for k, s in enumerate(slots):
            if s.id is not None:
                continue
            if floor_style:
                want = f"{f['level']}{source[k]['label'][len(src_level):]}"
                s.label = want if want.casefold() not in taken else _with_letter(want, taken)
            else:
                n = _max_int(taken) + 1
                while str(n).casefold() in taken:
                    n += 1
                s.label = str(n)
            taken.add(s.label.casefold())
        floors.append(PlanFloor(f["id"], f["level"], f["name"], False, slots))
    _finish(floors, "keep", 1, _labels_outside(conn, building_id, {f.floor_id for f in floors}))
    return _plan_answer(conn, building_id, floors)


def _labels_outside(conn: sqlite3.Connection, building_id: str, floor_ids: set[Any]) -> set[Placed]:
    """Labels of live units that are not on the floors of a plan (they stay as they are and stay taken)."""
    return _placed(unit_types.load(conn), (u for u in _units(conn, building_id) if u["floor_id"] not in floor_ids or u["floor_deleted_at"] is not None))


def copy_floor_apply(conn: sqlite3.Connection, building_id: str, from_floor_id: str, to_floor_ids: list[str], *, revision: str, plan: str,
                     actor: Actor) -> dict[str, Any]:
    return _apply(conn, building_id, revision, plan, lambda: copy_floor_plan(conn, building_id, from_floor_id, to_floor_ids), actor, "copy_floor")
