"""METERS-EASY-CONNECT-2780: where a meter stands in the building - a unit (`tenant_units.id`) or a floor (`floors.id`).

Both are columns of `energy_meters` and of `water_meters` (migration 0261). A meter with a floor and no unit is a shared one (a lift, the
stairs): a normal state, never an error. The stored ids are followed when they are read:

* a unit that was merged into another one leads to that one;
* a unit that was removed leaves the meter on the floor it was stored with;
* a unit that moved leads to the floor it is on now;
* a removed floor leaves no place.

`placed_meters` is the one read for other modules ("the meters of a unit", "the meters of a floor"). It checks no permission: the caller
does, before it shows anything. `Reader` is the same for one signed-in person: the unit is named only to who may see the units of that
building (`tenants.view`, the module on); everyone else gets the floor."""
from __future__ import annotations

import re
import sqlite3
from dataclasses import dataclass
from typing import Any, Literal, Mapping

from ..errors import ApiError
from ..rbac import Principal
from .natural_name import by_name

Medium = Literal["electricity", "water"]
TABLES: tuple[tuple[Medium, str], ...] = (("electricity", "energy_meters"), ("water", "water_meters"))
MERGE_STEPS = 20  # a chain of merges longer than this is damaged data


@dataclass(frozen=True)
class PlacedMeter:
    medium: Medium
    id: str
    name: str
    status: str             # active | paused (a retired meter is never answered)
    floor_id: str
    unit_id: str | None     # None = a shared meter of the floor


@dataclass(frozen=True)
class Floor:
    id: str
    name: str
    level: int | None
    building_id: str
    building_name: str


@dataclass(frozen=True)
class Unit:
    id: str
    label: str
    kind: str
    floor_id: str


class Places:
    """The live floors and units of the installation, read once per request."""

    def __init__(self, conn: sqlite3.Connection) -> None:
        self.floors: dict[str, Floor] = {r["id"]: Floor(r["id"], r["name"], r["level"], r["building_id"], r["building_name"]) for r in conn.execute(
            """SELECT f.id, f.name, f.level, f.building_id, b.name AS building_name FROM floors f JOIN buildings b ON b.id = f.building_id
               JOIN sites s ON s.id = b.site_id WHERE f.deleted_at IS NULL AND b.deleted_at IS NULL AND s.deleted_at IS NULL
               ORDER BY s.sort_order, s.name, b.sort_order, b.name, f.level, f.sort_order, f.name""").fetchall()}
        self.units: dict[str, Unit] = {}
        self._merged: dict[str, str] = {}
        for r in conn.execute("SELECT id, label, kind, floor_id, deleted_at, merged_into FROM tenant_units ORDER BY sort_order, label").fetchall():
            if r["deleted_at"] is None and r["floor_id"] in self.floors:
                self.units[r["id"]] = Unit(r["id"], r["label"], r["kind"], r["floor_id"])
            elif r["merged_into"]:
                self._merged[r["id"]] = r["merged_into"]

    def unit(self, unit_id: str | None) -> Unit | None:
        """The live unit an id leads to (through merges), or None."""
        for _ in range(MERGE_STEPS):
            if not unit_id or unit_id in self.units:
                break
            unit_id = self._merged.get(unit_id)
        return self.units.get(unit_id or "")

    def of(self, floor_id: str | None, unit_id: str | None) -> tuple[Floor, Unit | None] | None:
        """The place two stored ids lead to now, or None."""
        u = self.unit(unit_id)
        f = self.floors.get(u.floor_id if u else floor_id or "")
        return (f, u) if f else None


def placed_meters(conn: sqlite3.Connection, *, unit_id: str | None = None, floor_id: str | None = None) -> list[PlacedMeter]:
    """The meters of a unit (`unit_id`), of a floor with its units and its shared meters (`floor_id`), or every meter that has a place.
    Electricity first, then water, each by name; water only while its module is on. No permission is checked here."""
    from . import water_settings

    places = Places(conn)
    out: list[PlacedMeter] = []
    for medium, table in TABLES:
        if medium == "water" and not water_settings.enabled(conn):
            continue
        for r in by_name(conn.execute(f"""SELECT id, display_name, status, floor_id, unit_id FROM {table}
                                          WHERE status <> 'retired' AND (floor_id IS NOT NULL OR unit_id IS NOT NULL)""").fetchall()):
            at = places.of(r["floor_id"], r["unit_id"])
            if at is None:
                continue
            f, u = at
            if (unit_id is None or (u is not None and u.id == unit_id)) and (floor_id is None or f.id == floor_id):
                out.append(PlacedMeter(medium, r["id"], r["display_name"], r["status"], f.id, u.id if u else None))
    return out


def home_floors(conn: sqlite3.Connection, floors: Mapping[str, str]) -> dict[str, str | None]:
    """{a floor of the building: the floor of the home system it is listed with}, of {id: name}. By the link of the two, and without one by the name:
    the one that is shown or the platform's own (RENAME-PLACES-2860), of the floors that no other floor of ours is linked to. None = the name is there and
    does not lead to one floor; a floor whose name is not there is left out."""
    links: dict[str, list[tuple[str, str, str | None]]] = {}
    shown: dict[str, str] = {}
    source: dict[str, str] = {}
    known: set[str | None] = set()
    for r in conn.execute("SELECT h.floor_id, h.name, h.source_name, l.floor_id AS ours FROM ha_floors h LEFT JOIN home_floor_links l ON l.ha_floor_id = h.floor_id ORDER BY h.position, h.floor_id").fetchall():
        known |= {r["name"], r["source_name"]}
        if r["ours"] in floors:
            links.setdefault(r["ours"], []).append((r["floor_id"], r["name"], r["source_name"]))
            continue
        shown.setdefault(r["name"], r["floor_id"])
        if r["source_name"] is not None:
            source.setdefault(r["source_name"], r["floor_id"])
    out: dict[str, str | None] = {}
    for fid, name in floors.items():
        if linked := links.get(fid):
            out[fid] = next((h for h, *names in linked if name in names), linked[0][0])
        elif name in known:
            found = {d[name] for d in (shown, source) if name in d}
            out[fid] = found.pop() if len(found) == 1 else None
    return out


# ---------------------------------------------------------------- what one person sees and may choose

class Reader:
    """The places for one signed-in person inside one request."""

    def __init__(self, conn: sqlite3.Connection, principal: Principal) -> None:
        from .tenants import access

        self.places = Places(conn)
        self._home = home_floors(conn, {f.id: f.name for f in self.places.floors.values()})
        viewer = access.Viewer(conn, principal) if self.places.units and access.module_on(conn) else None
        self._sees = {b: viewer is not None and viewer.holds("tenants.view", b) for b in {f.building_id for f in self.places.floors.values()}}

    @property
    def floors(self) -> list[Floor]:
        return list(self.places.floors.values())

    @property
    def units(self) -> list[Unit]:
        """The units of the buildings whose units this person may see."""
        return [u for u in self.places.units.values() if self._sees[self.places.floors[u.floor_id].building_id]]

    def out(self, floor_id: str | None, unit_id: str | None) -> dict[str, Any] | None:
        """The place of two stored ids as the API answers it."""
        at = self.places.of(floor_id, unit_id)
        if at is None:
            return None
        f, u = at
        shown = u if u is not None and self._sees[f.building_id] else None
        return {"floor_id": f.id, "floor_name": f.name, "building_id": f.building_id, "building_name": f.building_name,
                "unit_id": shown.id if shown else None, "unit_label": shown.label if shown else None,
                "unit_kind": shown.kind if shown else None, **({"home_floor_id": self._home[f.id]} if f.id in self._home else {})}

    def hides_unit(self, floor_id: str | None, unit_id: str | None, floor: str) -> bool:
        """The place of two stored ids is a unit on `floor` that this person is shown as the floor alone."""
        at = self.places.of(floor_id, unit_id)
        return at is not None and at[1] is not None and at[0].id == floor and not self._sees[at[0].building_id]

    def offer(self) -> dict[str, Any]:
        """The floors and the units a meter can be put on."""
        return {"floors": [{"id": f.id, "name": f.name, "building_id": f.building_id, "building_name": f.building_name} for f in self.floors],
                "units": [{"id": u.id, "label": u.label, "kind": u.kind, "floor_id": u.floor_id} for u in self.units]}

    def choose(self, floor_id: str | None, unit_id: str | None) -> tuple[str | None, str | None]:
        """The (floor, unit) to store for a chosen place; `LookupError` when it is not there or not this person's to see."""
        if unit_id:
            u = self.places.units.get(unit_id)
            if u is None or not self._sees[self.places.floors[u.floor_id].building_id]:
                raise LookupError("unit")
            return u.floor_id, u.id
        if floor_id:
            if floor_id not in self.places.floors:
                raise LookupError("floor")
            return floor_id, None
        return None, None


def patch(conn: sqlite3.Connection, principal: Principal, fields: dict[str, Any], meter: sqlite3.Row) -> dict[str, Any]:
    """The fields of a meter PATCH with their place part settled: `floor_id` / `unit_id` name the whole new place together (a floor alone = a shared meter, both
    empty = no place). 422 when the place is not there. A person who does not see units saves the floor they were shown: the unit the
    meter stands in stays, because they were never told about it."""
    if not {"floor_id", "unit_id"} & set(fields):
        return fields
    reader = Reader(conn, principal)
    rest = {k: v for k, v in fields.items() if k not in ("floor_id", "unit_id")}
    try:
        f, u = reader.choose(fields.get("floor_id"), fields.get("unit_id"))
    except LookupError as exc:
        raise ApiError(422, "place_missing", "המקום שנבחר לא נמצא. רעננו ובחרו שוב.",
                       details={"fields": [f"{exc.args[0]}_id"], "message_en": "The chosen place was not found."}) from None
    if f and u is None and reader.hides_unit(meter["place_floor_id"], meter["place_unit_id"], f):
        return rest
    return {**rest, "floor_id": f, "unit_id": u}


# ---------------------------------------------------------------- a place out of a name

# The word before a unit's number -> the kinds of units it can mean (None = any kind)
UNIT_WORDS: dict[str, frozenset[str] | None] = {
    "דירה": frozenset({"apartment", "vacant"}), "דירת": frozenset({"apartment", "vacant"}), "apartment": frozenset({"apartment", "vacant"}),
    "apt": frozenset({"apartment", "vacant"}), "flat": frozenset({"apartment", "vacant"}),
    "חנות": frozenset({"shop"}), "shop": frozenset({"shop"}), "store": frozenset({"shop"}),
    "משרד": frozenset({"office"}), "office": frozenset({"office"}),
    "מחסן": frozenset({"storage"}), "storage": frozenset({"storage"}), "warehouse": frozenset({"storage"}),
    "חניה": frozenset({"parking"}), "חנייה": frozenset({"parking"}), "parking": frozenset({"parking"}),
    "יחידה": None, "חדר": None, "unit": None, "room": None, "suite": None,
}
_WORDS = "|".join(sorted(map(re.escape, UNIT_WORDS), key=len, reverse=True))
_MAIN = re.compile(r"(?<!\w)(?:ה?ראשי(?:ת)?|הזנה|הזנת|שנאי|main|incomer|feeder|transformer)(?!\w)")
_FEEDER = re.compile(r"(?<!\w)(?:הזנה|הזנת|feeder)(?!\w)")
_FLOOR = re.compile(r"(?<!\w)(?:קומה|קומת|floor|level) (-?\d{1,3})(?!\w)")
_GROUND = re.compile(r"(?<!\w)(?:קומת )?ה?קרקע(?!\w)|(?<!\w)(?:ground floor|ground)(?!\w)")


def _norm(text: str) -> str:
    text = re.sub(r"(?<=[^\W\d_])(?=\d)", " ", text or "") if re.search(r"[֐-׿]\d", text or "") else (text or "")  # קומה3 -> קומה 3
    return re.sub(r"\s+", " ", re.sub(r"[_/.,:;()\[\]#|]+|(?<=\w)-(?=\w)|\s-\s", " ", text)).strip().casefold()


def _names(text: str, phrase: str) -> bool:
    """`phrase` stands in `text` as whole words ("קומה 1" is not in "קומה 12")."""
    return bool(phrase) and re.search(rf"(?<!\w){re.escape(phrase)}(?!\w)", text) is not None


def looks_main(names: list[str]) -> bool:
    """The name says it is a main or a feeder meter."""
    return any(_MAIN.search(_norm(n)) for n in names if n)


def only_a_feeder(name: str) -> bool:
    """The name says feeder and nothing more: beside a meter that says it is the main one, it is a meter behind it."""
    return _FEEDER.search(text := _norm(name)) is not None and _MAIN.search(_FEEDER.sub(" ", text)) is None


def suggest(names: list[str], floors: list[Floor], units: list[Unit]) -> tuple[str, str | None] | None:
    """(floor id, unit id or None) that a meter's names point to, only when exactly one place fits. A bare number is never enough, and a
    word that names another kind of unit ("חנות 5" beside an apartment 5) does not fit."""
    text = " | ".join(_norm(n) for n in names if n)
    by_building = [f for f in floors if _names(text, _norm(f.building_name))]
    pool = by_building or floors
    number = _FLOOR.search(text)
    level = int(number[1]) if number else 0 if _GROUND.search(text) else None
    on = [f for f in pool if _names(text, _norm(f.name))] or [f for f in pool if level is not None and f.level == level]
    allowed = {f.id for f in on or pool}
    said = [(UNIT_WORDS[m[1]], m[2]) for m in re.finditer(rf"(?<!\w)({_WORDS}) ([\w-]+)", text)]

    def fits(u: Unit) -> bool:
        label = _norm(u.label)
        if any(label == number_said and (kinds is None or u.kind in kinds) for kinds, number_said in said):
            return True
        return len(label) > 2 and not label.lstrip("-").isdigit() and _names(text, label)

    hits = [u for u in units if u.floor_id in allowed and fits(u)]
    if len(hits) == 1:
        return hits[0].floor_id, hits[0].id
    if hits:
        longest = max(len(_norm(u.label)) for u in hits)  # "חנות 5" beside a unit labelled "5": the fuller label is the one that was meant
        best = [u for u in hits if len(_norm(u.label)) == longest]
        if len(best) == 1 and longest > 2:
            return best[0].floor_id, best[0].id
    return (on[0].id, None) if len(on) == 1 else None
