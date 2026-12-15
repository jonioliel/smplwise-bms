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
  administrator); with the setting `structure.editors` = `management_and_chair` also the chairperson of that building (a committee
  holder who holds `tenants.payments.manage` there - the built-in chairperson-and-treasurer role). The committee never.

Rules held for every write: a unit with live cards is never removed (the wizard keeps it and says so - `blocked`); a card never ends up
on a removed unit; labels stay unique per building among live units (case-insensitive), checked on the FINAL set of a plan, so a
renumbering never collides with itself; a multi-row write runs inside a SAVEPOINT, so a refusal half-way (a phone number that already
sits in the target apartment) leaves nothing behind even though the request's own transaction commits its refusal audit rows. Every
change writes its activity rows (`activity.record`, content-free details with `via`) and the runs their audit rows."""
from __future__ import annotations

import hashlib
import json
import re
import secrets
import sqlite3
from contextlib import contextmanager
from dataclasses import dataclass, field
from typing import Any, Iterator

from ...audit import audit
from ...db import new_id, now_iso
from ...i18n import Msg, register, t
from .. import catalog_store
from . import activity, store
from .activity import Actor
from .model import LABEL_MAX, UNIT_KINDS, FieldInvalid, choice, clean_text
from .store import TenantsError

PER_FLOOR_MAX = 60
ADD_FLOORS_MAX = 100
FLOORS_MAX = 150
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
    "unit_has_cards": ("ביחידה {n} כרטיסים. יש להעביר אותם ליחידה אחרת לפני ההסרה.",
                       "The unit holds {n} cards. Move them to another unit before removing it."),
    "merge_same": ("אי אפשר לאחד יחידה עם עצמה.", "A unit cannot be merged with itself."),
    "import_stale": ("מבנה הבניין או הכרטיסים השתנו מאז התצוגה המקדימה. יש להעלות את הקובץ שוב.",
                     "The building or its cards changed since the preview. Upload the file again."),
    "import_gone": ("התצוגה המקדימה פגה או כבר נשמרה. יש להעלות את הקובץ שוב.", "The preview expired or was already saved. Upload the file again."),
    "import_too_large": ("הקובץ גדול מדי.", "The file is too large."),
    "import_too_many_rows": ("יש בקובץ יותר מדי שורות.", "The file has too many rows."),
    "import_format": ("אפשר לייבא קובץ CSV או Excel (xlsx) בלבד.", "Only a CSV or an Excel (xlsx) file can be imported."),
    "import_invalid": ("לא ניתן לקרוא את הקובץ.", "The file cannot be read."),
    "import_encoding": ("קידוד הקובץ אינו נתמך. יש לשמור אותו כ-CSV UTF-8.", "The file's encoding is not supported. Save it as CSV UTF-8."),
    "import_header": ("שורת הכותרת חייבת לכלול עמודת קומה ועמודת דירה, כל עמודה פעם אחת.",
                      "The header row must name a floor column and a unit column, each once."),
    "import_empty": ("אין בקובץ שורות לייבוא.", "The file has no rows to import."),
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
    """Every live unit of the building (also on a floor the tree removed), with its live card count."""
    return [dict(r) for r in conn.execute(
        "SELECT u.*, f.building_id AS building_id, f.deleted_at AS floor_deleted_at, "
        "(SELECT COUNT(*) FROM tenant_cards c WHERE c.unit_id = u.id AND c.removed_at IS NULL) AS cards "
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
    """Changes whenever a floor of the building or any of its units changes (a unit write always bumps the unit's revision)."""
    h = hashlib.sha256()
    for f in conn.execute("SELECT id, level, name, sort_order FROM floors WHERE building_id = ? AND deleted_at IS NULL ORDER BY id", (building_id,)):
        h.update(f"f|{f[0]}|{f[1]}|{f[2]}|{f[3]}\n".encode())
    for u in conn.execute("SELECT u.id, u.revision, u.floor_id FROM tenant_units u JOIN floors f ON f.id = u.floor_id "
                          "WHERE f.building_id = ? AND u.deleted_at IS NULL ORDER BY u.id", (building_id,)):
        h.update(f"u|{u[0]}|{u[1]}|{u[2]}\n".encode())
    return h.hexdigest()[:20]


def cards_token(conn: sqlite3.Connection, building_id: str) -> str:
    """Changes whenever a live card of the building is created, edited, moved or removed."""
    h = hashlib.sha256()
    for c in conn.execute("SELECT c.id, c.revision, c.unit_id FROM tenant_cards c JOIN tenant_units u ON u.id = c.unit_id "
                          "JOIN floors f ON f.id = u.floor_id WHERE f.building_id = ? AND c.removed_at IS NULL ORDER BY c.id", (building_id,)):
        h.update(f"c|{c[0]}|{c[1]}|{c[2]}\n".encode())
    return h.hexdigest()[:20]


def editor_view(conn: sqlite3.Connection, building_id: str) -> dict[str, Any]:
    """{floors: [{id, name, level, units: [unit rows with `cards`]}], revision, units, cards} - the units in their place order."""
    by_floor = units_by_floor(conn, building_id)
    floors = [{"id": f["id"], "name": f["name"], "level": f["level"], "units": by_floor.get(f["id"], [])} for f in live_floors(conn, building_id)]
    units = [u for f in floors for u in f["units"]]
    return {"floors": floors, "revision": revision_token(conn, building_id), "units": len(units), "cards": sum(u["cards"] for u in units)}


def taken_labels(conn: sqlite3.Connection, building_id: str, exclude: set[str] | None = None) -> set[str]:
    """The labels (case-folded) of the building's live units, `exclude` ids left out."""
    return {u["label"].casefold() for u in _units(conn, building_id) if not exclude or u["id"] not in exclude}


# ---------------------------------------------------------------- who edits

def may_edit(viewer: Any, building_id: str) -> bool:
    """Owner decision Q25: the management company and the system administrator (`tenants.structure`); the alternative setting adds the
    chairperson of THIS building. A committee holder never edits through the committee role alone."""
    from .model import COMMITTEE, STRUCTURE

    if viewer.holds(STRUCTURE, building_id):
        return True
    if viewer.setting("structure.editors", building_id) == "management_and_chair":
        return viewer.holds(COMMITTEE, building_id) and viewer.holds("tenants.payments.manage", building_id)
    return False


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

@dataclass(frozen=True)
class FloorAdd:
    level: int
    name: str


@dataclass(frozen=True)
class FloorRule:
    """A per-floor exception: an existing floor by id, or a floor (existing or added) by level; `count` units, `kind` for all of them."""
    floor_id: str | None
    level: int | None
    count: int
    kind: str | None


@dataclass(frozen=True)
class WizardSpec:
    per_floor: int
    default_kind: str = "apartment"
    numbering: str = "run"
    start: int = 1
    add_floors: tuple[FloorAdd, ...] = ()
    exceptions: tuple[FloorRule, ...] = field(default=())

    @classmethod
    def parse(cls, body: dict[str, Any]) -> "WizardSpec":
        """The request body (without apply / revision / plan); FieldInvalid on any bad value."""
        per_floor = _int(body.get("per_floor"), "per_floor", 0, PER_FLOOR_MAX)
        kind = choice(body.get("default_kind", "apartment"), "default_kind", UNIT_KINDS)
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
            if not isinstance(r, dict) or set(r) - {"floor_id", "level", "count", "kind"}:
                raise FieldInvalid("exceptions", "shape")
            fid, level = r.get("floor_id"), r.get("level")
            if (fid is None) == (level is None):
                raise FieldInvalid("exceptions", "floor")
            if fid is not None and (not isinstance(fid, str) or not fid or len(fid) > 64):
                raise FieldInvalid("exceptions.floor_id", "type")
            if level is not None:
                level = _int(level, "exceptions.level", LEVEL_MIN, LEVEL_MAX)
            rk = r.get("kind")
            rules.append(FloorRule(fid, level, _int(r.get("count"), "exceptions.count", 0, PER_FLOOR_MAX),
                                   choice(rk, "exceptions.kind", UNIT_KINDS) if rk is not None else None))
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


@dataclass
class PlanFloor:
    floor_id: str | None
    level: int
    name: str
    new: bool
    slots: list[Slot]


def _resize(existing: list[dict[str, Any]], want: int, *, kind_all: str | None, new_kinds: list[str]) -> list[Slot]:
    """Keep the first `want` units, remove the rest - except a unit with cards, which stays (`blocked`); add new units for the gap.
    `kind_all` (an explicit kind for the floor) applies to every kept unit, but a unit with cards never becomes `vacant`."""
    slots: list[Slot] = []
    for i, u in enumerate(existing):
        kind = kind_all if kind_all and not (kind_all == "vacant" and u["cards"]) else u["kind"]
        action = "keep" if i < want else ("blocked" if u["cards"] else "remove")
        slots.append(Slot(u["id"], u["label"], kind if action != "remove" else u["kind"], u["cards"], action, u["label"], u["kind"],
                          u["sort_order"], u["sort_order"]))
    for k in range(max(0, want - len(existing))):
        slots.append(Slot(None, "", new_kinds[len(existing) + k] if len(existing) + k < len(new_kinds) else new_kinds[-1]))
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


def _finish(floors: list[PlanFloor], numbering: str, start: int, outside: set[str]) -> None:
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
        nxt = max(_max_int(s.label for _f, s in live if s.id), _max_int(outside), start - 1) + 1
        used = {s.label.casefold() for _f, s in live if s.id} | outside
        for _f, s in live:
            if s.id is None and not s.label:
                while str(nxt).casefold() in used:
                    nxt += 1
                s.label = str(nxt)
                used.add(s.label.casefold())
                nxt += 1
    seen: set[str] = set()
    for _f, s in live:
        key = s.label.casefold()
        if not s.label or len(s.label) > LABEL_MAX or key in seen or key in outside:
            raise TenantsError("tenants_label_taken", 409, {"field": "label"})
        seen.add(key)
    for f in floors:
        for k, s in enumerate((s for s in f.slots if s.action != "remove"), start=1):
            s.sort_order = k * SORT_STEP
            if s.action == "keep" and (s.label != s.from_label or s.kind != s.from_kind):
                s.action = "change"


def _plan_answer(conn: sqlite3.Connection, building_id: str, floors: list[PlanFloor]) -> dict[str, Any]:
    out_floors = []
    totals = {"floors_added": 0, "created": 0, "changed": 0, "renamed": 0, "removed": 0, "blocked": 0, "units_after": 0}
    for f in floors:
        totals["floors_added"] += int(f.new)
        units = []
        for s in f.slots:
            units.append({"id": s.id, "label": s.label, "kind": s.kind, "cards": s.cards, "action": s.action, "from_label": s.from_label,
                          "from_kind": s.from_kind})
            totals["created"] += s.action == "create"
            totals["changed"] += s.action == "change"
            totals["removed"] += s.action == "remove"
            totals["blocked"] += s.action == "blocked"
            totals["renamed"] += bool(s.id) and s.action != "remove" and s.label != s.from_label
            totals["units_after"] += s.action != "remove"
        out_floors.append({"floor_id": f.floor_id, "level": f.level, "name": f.name, "new": f.new, "units": units})
    revision = revision_token(conn, building_id)
    digest = hashlib.sha256(json.dumps({"r": revision, "f": [[f.floor_id, f.level, f.name, [[s.id, s.label, s.kind, s.action, s.sort_order]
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
    for i, f in enumerate(floors):
        rule = rule_of.get(i)
        want = rule.count if rule else spec.per_floor
        kind_all = rule.kind if rule else None
        f.slots = _resize(by_floor.get(f.floor_id or "", []), want, kind_all=kind_all, new_kinds=[kind_all or spec.default_kind])
    _finish(floors, spec.numbering, spec.start, _outside_labels(conn, building_id))
    return _plan_answer(conn, building_id, floors)


def _outside_labels(conn: sqlite3.Connection, building_id: str) -> set[str]:
    """Labels of live units that sit on a floor the tree removed: still taken, never part of a plan."""
    return {u["label"].casefold() for u in _units(conn, building_id) if u["floor_deleted_at"] is not None}


def _execute(conn: sqlite3.Connection, building_id: str, floors: list[PlanFloor], actor: Actor, via: str) -> None:
    now = now_iso()
    for f in floors:
        if f.new:
            f.floor_id = insert_floor(conn, building_id, f.name, f.level, actor)
    for f in floors:
        for s in f.slots:
            if s.action == "remove":
                cur = conn.execute("UPDATE tenant_units SET deleted_at = ?, updated_at = ?, revision = revision + 1 WHERE id = ? AND deleted_at IS NULL "
                                   "AND NOT EXISTS (SELECT 1 FROM tenant_cards c WHERE c.unit_id = tenant_units.id AND c.removed_at IS NULL)",
                                   (now, now, s.id))
                if cur.rowcount != 1:
                    raise TenantsError("tenants_unit_has_cards", 409)
                activity.record(conn, action="unit.removed", actor=actor, unit_id=s.id, building_id=building_id, detail={"via": via})
            elif s.id is None:
                uid = new_id()
                conn.execute("INSERT INTO tenant_units(id, floor_id, label, kind, entrance, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, '', ?, ?, ?)",
                             (uid, f.floor_id, s.label, s.kind, s.sort_order, now, now))
                s.id = uid
                activity.record(conn, action="unit.created", actor=actor, unit_id=uid, building_id=building_id, detail={"kind": s.kind, "via": via})
            elif s.label != s.from_label or s.kind != s.from_kind or s.sort_order != s.from_sort:
                conn.execute("UPDATE tenant_units SET label = ?, kind = ?, sort_order = ?, updated_at = ?, revision = revision + 1 WHERE id = ?",
                             (s.label, s.kind, s.sort_order, now, s.id))
                detail: dict[str, Any] = {}
                if s.label != s.from_label:
                    detail["label"] = _change(s.from_label, s.label)
                if s.kind != s.from_kind:
                    detail["kind"] = _change(s.from_kind, s.kind)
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


def add_unit(conn: sqlite3.Connection, *, floor_id: str, label: Any = None, kind: Any = "apartment", entrance: Any = "", actor: Actor) -> dict[str, Any]:
    """One unit at the end of its floor; with no label it takes the letter rule of `next_label`. Neighbours are never touched."""
    from .access import building_of_floor

    building_id = building_of_floor(conn, floor_id)
    if building_id is None:
        raise TenantsError("tenants_floor_gone", 404)
    if label is None or (isinstance(label, str) and not label.strip()):
        label = next_label(conn, building_id, floor_id)
    units = units_by_floor(conn, building_id).get(floor_id, [])
    order = max((u["sort_order"] for u in units), default=0) + SORT_STEP
    return store.create_unit(conn, floor_id=floor_id, label=label, kind=kind if kind is not None else "apartment", entrance=entrance or "",
                             sort_order=order, actor=actor)


def _move_all(conn: sqlite3.Connection, unit_id: str, target: dict[str, Any], actor: Actor) -> int:
    """Every live card of `unit_id` to `target` (the number rules of the target apartment hold for each); the caller's atomic()
    undoes them all when one is refused."""
    moved = 0
    for c in store.cards_of_unit(conn, unit_id):
        store.move_card(conn, c["id"], c["revision"], target["id"], actor=actor)
        moved += 1
    return moved


def remove_unit(conn: sqlite3.Connection, unit_id: str, revision: int, *, move_to: str | None, actor: Actor) -> int:
    """Remove a unit; one that holds cards only with `move_to` (every card moves, or nothing happens). Returns the cards moved."""
    unit = store.get_unit(conn, unit_id)
    if unit is None:
        raise TenantsError("tenants_unit_gone", 404)
    if unit["revision"] != revision:
        raise TenantsError("tenants_unit_moved", 409)
    cards = len(store.cards_of_unit(conn, unit_id))
    if cards and not move_to:
        raise TenantsError("tenants_unit_has_cards", 409, {"cards": cards})
    with atomic(conn):
        moved = 0
        if cards:
            target = store.get_unit(conn, move_to or "")
            if target is None or target["building_id"] != unit["building_id"]:
                raise TenantsError("tenants_unit_gone", 404)
            if target["id"] == unit_id:
                raise FieldInvalid("move_to", "same")
            moved = _move_all(conn, unit_id, target, actor)
        store.remove_unit(conn, unit_id, revision, actor=actor)
    return moved


def merge(conn: sqlite3.Connection, unit_id: str, revision: int, *, into: str, into_revision: int, label: Any = None,
          actor: Actor) -> tuple[dict[str, Any], int]:
    """Merge `unit_id` into `into`: its cards move, it is closed with `merged_into`, and `into` may take a new label - one transaction."""
    unit = store.get_unit(conn, unit_id)
    target = store.get_unit(conn, into)
    if unit is None or target is None or target["building_id"] != unit["building_id"]:
        raise TenantsError("tenants_unit_gone", 404)
    if unit_id == into:
        raise TenantsError("tenants_merge_same", 422, {"field": "into"})
    if unit["revision"] != revision or target["revision"] != into_revision:
        raise TenantsError("tenants_unit_moved", 409)
    with atomic(conn):
        moved = _move_all(conn, unit_id, target, actor)
        now = now_iso()
        conn.execute("UPDATE tenant_units SET deleted_at = ?, merged_into = ?, updated_at = ?, revision = revision + 1 WHERE id = ?",
                     (now, into, now, unit_id))
        activity.record(conn, action="unit.merged", actor=actor, unit_id=unit_id, building_id=unit["building_id"],
                        detail={"into": into, "cards": moved})
        if label is not None and label != target["label"]:
            survivor = store.update_unit(conn, into, into_revision, {"label": label}, actor=actor)
        else:
            survivor = store.get_unit(conn, into) or target
    return survivor, moved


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
    floors: list[PlanFloor] = []
    for f in targets:
        existing = by_floor.get(f["id"], [])
        slots = _resize(existing, len(source), kind_all=None, new_kinds=[u["kind"] for u in source] or ["apartment"])
        for k, s in enumerate(slots):
            if s.action in ("keep", "blocked") and k < len(source):
                s.kind = source[k]["kind"] if not (source[k]["kind"] == "vacant" and s.cards) else s.kind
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


def _labels_outside(conn: sqlite3.Connection, building_id: str, floor_ids: set[Any]) -> set[str]:
    """Labels of live units that are not on the floors of a plan (they stay as they are and stay taken)."""
    return {u["label"].casefold() for u in _units(conn, building_id) if u["floor_id"] not in floor_ids or u["floor_deleted_at"] is not None}


def copy_floor_apply(conn: sqlite3.Connection, building_id: str, from_floor_id: str, to_floor_ids: list[str], *, revision: str, plan: str,
                     actor: Actor) -> dict[str, Any]:
    return _apply(conn, building_id, revision, plan, lambda: copy_floor_plan(conn, building_id, from_floor_id, to_floor_ids), actor, "copy_floor")
