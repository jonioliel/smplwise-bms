"""VIRTUAL-METER-2810 (docs/changes/VIRTUAL-METER-2810.md): the virtual meters - which they are, who may see them, what may be saved, and the
sums a building offers by itself. What they show is services/virtual_meter_sums.py.

A virtual meter is the formula of an account (services/energy_formula.py) with a name and a place of its own. Nothing of the electricity reads this
table: a virtual meter is in no sum of the building, in no count and in no bill. An account that takes its formula gets a copy."""
from __future__ import annotations

import json
import logging
import sqlite3
from collections.abc import Collection, Iterable, Mapping, Sequence
from dataclasses import dataclass, field
from decimal import Decimal
from typing import Any

from ..audit import audit
from ..db import new_id, now_iso
from ..error_text import tpl
from ..errors import ApiError
from ..rbac import Evaluator, Principal
from . import building_filter
from . import energy_billing as eb
from . import energy_formula as fx
from . import energy_meters as em
from . import energy_settings as es
from . import meter_tree
from .meter_parts import Parts, parts
from .meter_places import Reader
from .natural_name import by_name
from .tenants import gate_unit_names as gun

log = logging.getLogger("smplwise.energy")

PREFIX = "vm-"
MOST = 200
Factors = Mapping[str, Decimal]


@dataclass(frozen=True)
class Virtual:
    """One stored virtual meter. `factors`: {meter id: what it is multiplied by}, below zero for a meter that is subtracted."""
    id: str
    name: str
    building_id: str | None
    floor_id: str | None
    formula: fx.Compiled
    source: tuple[str, str] | None
    known: frozenset[str]
    revision: int
    row: Mapping[str, Any]

    @property
    def factors(self) -> dict[str, Decimal]:
        return self.formula.coefficients


def sides(factors: Factors) -> tuple[list[str], list[str]]:
    """(the meters that are added, the meters that are subtracted), in the order of the formula."""
    return [m for m, f in factors.items() if f > 0], [m for m, f in factors.items() if f < 0]


def plain(factors: Factors) -> bool:
    """No meter is multiplied."""
    return all(abs(f) == 1 for f in factors.values())


def side(factor: Decimal) -> str:
    return "add" if factor > 0 else "subtract"


def _virtual(row: sqlite3.Row) -> Virtual | None:
    try:
        formula = fx.compile_formula(json.loads(row["formula_json"]), limits=fx.SUM)
        known = frozenset(str(i) for i in json.loads(row["known_json"]))
    except (fx.FormulaError, ValueError, TypeError):
        log.warning("virtual meter %s: its formula cannot be read", row["id"])
        return None
    source = (row["source_kind"], row["source_ref"]) if row["source_kind"] and row["source_ref"] else None
    return Virtual(row["id"], row["name"], row["building_id"], row["floor_id"], formula, source, known, int(row["revision"]), row)


# ---------------------------------------------------------------- what one person may see

class Site:
    """The meters, the places and the rights of one person inside one request."""

    def __init__(self, conn: sqlite3.Connection, principal: Principal) -> None:
        self.conn, self.principal = conn, principal
        self.meters: dict[str, sqlite3.Row] = {r["id"]: r for r in em.list_rows(conn, include_retired=True)}
        self.reader = Reader(conn, principal)
        self.buildings: dict[str, str] = {r["id"]: r["name"] for r in conn.execute(
            "SELECT b.id, b.name FROM buildings b JOIN sites s ON s.id = b.site_id WHERE b.deleted_at IS NULL AND s.deleted_at IS NULL").fetchall()}
        self._rights = Evaluator(conn, principal)
        self._seen: dict[tuple[str, str], bool] = {}
        self._offers: list[Offer] | None = None
        self._above: tuple[meter_tree.Tree, dict[str, tuple[str, ...]]] | None = None

    def _may(self, kind: str, target: str) -> bool:
        """Whether the electricity of a floor or a building is not closed to this person."""
        k = (kind, target)
        if k not in self._seen:
            self._seen[k] = self._rights.authorize(es.VIEW, k).allowed
        return self._seen[k]

    def sees_meter(self, meter_id: str) -> bool:
        """False for a meter of a floor this person was denied. A meter that is not there any more tells nothing."""
        row = self.meters.get(meter_id)
        at = self.reader.places.of(row["place_floor_id"], row["place_unit_id"]) if row is not None else None
        return at is None or self._may("floor", at[0].id)

    def sees(self, v: Virtual) -> bool:
        place = self.place(v.building_id, v.floor_id)
        if place is not None and not (self._may("floor", place["floor_id"]) if place["floor_id"] else self._may("building", place["building_id"])):
            return False
        return all(self.sees_meter(m) for m in v.factors)

    def place(self, building_id: str | None, floor_id: str | None) -> dict[str, Any] | None:
        """`VirtualPlace`. A floor that was removed leaves its building, and a building that was removed no place."""
        f = self.reader.places.floors.get(floor_id or "")
        if f is not None:
            return {"building_id": f.building_id, "building_name": f.building_name, "floor_id": f.id, "floor_name": f.name}
        name = self.buildings.get(building_id or "")
        return None if building_id is None or name is None else {"building_id": building_id, "building_name": name, "floor_id": None, "floor_name": None}

    def living(self) -> list[sqlite3.Row]:
        return [r for r in self.meters.values() if r["status"] != "retired"]

    def names(self, ids: Iterable[str]) -> dict[str, str]:
        """The names of meters for the sentence of a formula; one that is not there any more reads "מונה שהוסר"."""
        return {i: self.meters[i]["display_name"] if i in self.meters else "מונה שהוסר" for i in ids}

    def virtuals(self) -> list[Virtual]:
        """The virtual meters this person may see, by name."""
        rows = by_name(self.conn.execute("SELECT * FROM energy_virtual_meters").fetchall(), "name")
        return [v for r in rows if (v := _virtual(r)) is not None and self.sees(v)]

    def one(self, virtual_id: str) -> Virtual:
        row = self.conn.execute("SELECT * FROM energy_virtual_meters WHERE id = ?", (virtual_id,)).fetchone()
        v = _virtual(row) if row is not None else None
        if v is None or not self.sees(v):
            raise ApiError(404, "not_found", "המונה הווירטואלי לא נמצא.", details={"message_en": "The virtual meter was not found."})
        return v

    def offers(self) -> list[Offer]:
        if self._offers is None:
            self._offers = _offers(self)
        return self._offers

    def new_meters(self, v: Virtual) -> list[dict[str, Any]]:
        """`VirtualNewMeter` of the meters that fit what it was made from, are not in it, are not counted in it through another meter, and were not left out
        on purpose. A shared meter of a floor fits when the sum holds one of them already."""
        offer = next((o for o in self.offers() if o.key == v.source), None) if v.source else None
        if offer is None:
            return []
        shared = offer.shared if any(m in v.factors for m in offer.shared) else ()
        return [{"meter_id": m, "name": self.meters[m]["display_name"], "side": way} for way, ids in (("add", (*offer.add, *shared)), ("subtract", offer.subtract))
                for m in ids if m not in v.factors and m not in v.known and not self._counted(v.factors, m, way)]

    def _counted(self, factors: Factors, meter_id: str, way: str) -> bool:
        """Whether the sum holds what this meter measures already: with it on that side, it or a meter it feeds would be counted twice."""
        full = {**factors, meter_id: Decimal(1 if way == "add" else -1)}
        return _twice(self, full, meter_id) is not None or any((up := _twice(self, full, m)) is not None and up[0] == meter_id for m in factors)

    def above(self) -> tuple[meter_tree.Tree, dict[str, tuple[str, ...]]]:
        """(the diagram, the main meters each meter stands behind)."""
        if self._above is None:
            rows = self.living()
            tree = meter_tree.load(self.conn, [r["id"] for r in rows])
            self._above = tree, _behind(parts(rows, tree, meter_tree.buildings_of(self.conn)), tree)
        return self._above


# ---------------------------------------------------------------- the sums a building offers

@dataclass(frozen=True)
class Offer:
    kind: str
    ref: str
    add: tuple[str, ...]
    subtract: tuple[str, ...] = ()
    shared: tuple[str, ...] = ()    # of a floor and of no unit: offered beside it, not in it
    building_id: str | None = None
    floor_id: str | None = None
    label: dict[str, str] | None = None
    name: str | None = None

    @property
    def key(self) -> tuple[str, str]:
        return self.kind, self.ref

    @property
    def meters(self) -> tuple[str, ...]:
        return *self.add, *self.subtract, *self.shared


def _offers(site: Site) -> list[Offer]:
    """Every offer this person may see, of any size. Only meters that feed no other are added, so none is in a sum twice."""
    conn, places = site.conn, site.reader.places
    rows = site.living()
    p = _parts(conn, rows)
    types = gun.names(conn)
    at = {i: places.of(site.meters[i]["place_floor_id"], site.meters[i]["place_unit_id"]) for i in p.units}
    shown = {u.id for u in site.reader.units}
    kinds: dict[str, str | None] = {r["id"]: types.type_of(r) for r in conn.execute("SELECT * FROM tenant_units").fetchall()} if shown else {}
    by_type: dict[tuple[str, str], list[str]] = {}
    by_floor: dict[str, tuple[list[str], list[str]]] = {}  # the meters of its units, the shared ones
    for i in p.units:
        if (spot := at[i]) is None:
            continue
        floor, unit = spot
        of_unit = unit is not None and unit.id in shown   # a unit this person may not see is not told of: its meter reads as one of the floor
        by_floor.setdefault(floor.id, ([], []))[0 if of_unit else 1].append(i)
        if unit is not None and of_unit and (kind := kinds.get(unit.id)):
            by_type.setdefault((floor.building_id, kind), []).append(i)
    out: list[Offer] = []
    order = {b: n for n, b in enumerate(dict.fromkeys(f.building_id for f in places.floors.values()))}
    rank = {t: n for n, t in enumerate(types.types)}
    for (building, kind), ids in sorted(by_type.items(), key=lambda x: (order[x[0][0]], rank.get(x[0][1], len(rank)))):
        on = {spot[0].id for i in ids if (spot := at[i])}
        out.append(Offer("unit_type", f"{building}:{kind}", tuple(ids), building_id=building, floor_id=on.pop() if len(on) == 1 else None,
                         label={lang: many for lang, (_one, many) in types.forms(kind).items()}))
    out += [Offer("floor", f.id, tuple(by_floor[f.id][0]), shared=tuple(by_floor[f.id][1]), building_id=f.building_id, floor_id=f.id, name=f.name) for f in places.floors.values() if f.id in by_floor]
    homes = meter_tree.buildings_of(conn)
    for g in p.groups:
        if g.sure and len(g.mains) == 1 and g.units:
            of = {homes[i] for i in (*g.mains, *g.units) if i in homes}
            out.append(Offer("main_minus_units", g.mains[0], g.mains, g.units, building_id=of.pop() if len(of) == 1 else None, name=site.meters[g.mains[0]]["display_name"]))
    return [o for o in out if all(site.sees_meter(i) for i in o.meters)]


def _parts(conn: sqlite3.Connection, rows: Sequence[Mapping[str, Any]]) -> Parts:
    return parts(rows, meter_tree.load(conn, [r["id"] for r in rows]), meter_tree.buildings_of(conn))


def offers(site: Site, building: str | None) -> dict[str, Any]:
    """`VirtualOffers`. `building` narrows as in every list of a site with several buildings."""
    view = building_filter.prepare(site.conn, building)
    made: dict[tuple[str, str], str] = {}
    for v in site.virtuals():
        if v.source:
            made.setdefault(v.source, v.id)
    return {"items": [{"kind": o.kind, "ref": o.ref, "label": o.label, "name": o.name, "place": site.place(o.building_id, o.floor_id), "add": list(o.add), "subtract": list(o.subtract),
                       "shared": [{"meter_id": i, "name": site.meters[i]["display_name"]} for i in o.shared], "made_as": made.get(o.key)}
                      for o in site.offers() if len(o.meters) > 1 and (view is None or view.keep(view.place(buildings=[o.building_id])))]}


# ---------------------------------------------------------------- a meter that is counted twice

def _behind(p: Parts, tree: meter_tree.Tree) -> dict[str, tuple[str, ...]]:
    """{meter: the main meters of which one feeds it}, of the units and of every board between a unit and its main meter. The diagram may not say it: a board
    nobody joined to the main meter of its building stands behind it, with all it feeds (meter_parts)."""
    out: dict[str, tuple[str, ...]] = {}
    for mains, units in (*((g.mains, g.units) for g in p.groups), (p.mains, p.adrift)):
        for i in (i for u in units for i in (u, *tree.over(u))):
            if i not in mains:
                out[i] = mains
    return out


def _twice(site: Site, factors: Factors, meter_id: str) -> tuple[str, bool] | None:
    """(the meter of the sum that counts this one too, whether the diagram says so): the nearest meter above it inside the sum, when it is on the same side.
    Where the diagram has none above it in the sum, it is the main meter it stands behind; one of several main meters only when all of them are in the sum
    on that side."""
    (tree, behind), added = site.above(), factors[meter_id] > 0
    above = next((a for a in tree.over(meter_id) if a in factors), None)
    if above is not None:
        return (above, True) if (factors[above] > 0) == added else None
    mains = behind.get(meter_id)
    return (mains[0], False) if mains and all(a in factors and (factors[a] > 0) == added for a in mains) else None


def overlaps(site: Site, factors: Factors) -> list[dict[str, Any]]:
    """`VirtualOverlap` of the meters that are counted twice."""
    return [{"meter_id": m, "name": site.meters[m]["display_name"], "side": side(f), "above_id": up[0], "above_name": site.meters[up[0]]["display_name"], "sure": up[1]}
            for m, f in factors.items() if m in site.meters and (up := _twice(site, factors, m)) is not None]


# ---------------------------------------------------------------- what may be saved

@dataclass
class Wanted:
    """The meters a request names: two lists, or a formula as an account has it."""
    add: Sequence[str] | None = None
    subtract: Sequence[str] | None = None
    formula: Mapping[str, Any] | None = None

    @property
    def said(self) -> bool:
        return self.add is not None or self.subtract is not None or self.formula is not None


def _refuse(code: str, message: str, message_en: str, status: int = 422, **details: Any) -> ApiError:
    return ApiError(status, code, message, details={**details, "message_en": message_en})


def compiled(site: Site, wanted: Wanted, held: Collection[str] = ()) -> fx.Compiled:
    """The formula of a request. `held`: the meters that are in it already; one of them that was removed since may stay."""
    if wanted.formula is not None and (wanted.add is not None or wanted.subtract is not None):
        raise _refuse("validation", "בחרו מונים או נוסחה, לא את שניהם.", "Choose meters or a formula, not both.", fields=["formula"])
    known = {r["id"] for r in site.living() if site.sees_meter(r["id"])} | set(held)
    try:
        if wanted.formula is None:
            add, less = list(dict.fromkeys(wanted.add or ())), list(dict.fromkeys(wanted.subtract or ()))
            if not add:
                raise _nothing_added()
            if both := [m for m in add if m in less]:
                raise _both_sides(both)
            ast = fx.signed_sum(add, less)
        elif wanted.formula.get("ast") is not None:
            ast = fx.validate_ast(wanted.formula["ast"], limits=fx.SUM)
        else:
            ast = fx.parse_text(wanted.formula.get("text") or "", site.names(known))
        if gone := [m for m in fx.meter_ids(ast) if m not in known]:
            raise _refuse("virtual_meter_missing", "אחד המונים כבר לא קיים. רעננו ונסו שוב.", "One of the meters is no longer there. Refresh and try again.", meter_ids=gone)
        out = fx.compile_formula(ast, limits=fx.SUM)
    except fx.FormulaError as e:
        raise eb.formula_error(e) from None
    if zero := [m for m, f in out.coefficients.items() if f == 0]:
        raise _both_sides(zero)
    if not any(f > 0 for f in out.coefficients.values()):
        raise _nothing_added()
    if len(out.coefficients) == 1 and plain(out.coefficients):
        raise _refuse("virtual_one_meter", "מונה וירטואלי הוא סכום של מונים. בחרו לפחות שני מונים.", "A virtual meter is a sum of meters. Choose at least two.", fields=["add"])
    return out


def _nothing_added() -> ApiError:
    return _refuse("virtual_nothing_added", "בחרו לפחות מונה אחד שמתחבר.", "Choose at least one meter to add.", fields=["add"])


def _both_sides(ids: Sequence[str]) -> ApiError:
    return _refuse("virtual_both_sides", "אותו מונה גם מתחבר וגם מוחסר. השאירו אותו בצד אחד בלבד.", "The same meter is both added and subtracted. Leave it on one side only.",
                   meter_ids=list(ids))


def _name(site: Site, name: str, own: str | None = None) -> str:
    """The name as it is saved: no other virtual meter and no meter in use has it."""
    name = " ".join(name.split())
    if not name:
        raise _refuse("validation", "כתבו שם למונה.", "Write a name for the meter.", fields=["name"])
    others = [r["name"] for r in site.conn.execute("SELECT id, name FROM energy_virtual_meters").fetchall() if r["id"] != own]
    if name.casefold() in {" ".join(str(n).split()).casefold() for n in (*others, *(r["display_name"] for r in site.living()))}:
        raise _refuse("virtual_name_taken", "קיים כבר מונה בשם הזה. בחרו שם אחר.", "There is already a meter with this name. Choose another name.", status=409, fields=["name"])
    return name


def _place(site: Site, place: Mapping[str, Any] | None) -> tuple[str | None, str | None]:
    if place is None:
        return None, None
    building, floor = place["building_id"], place.get("floor_id")
    f = site.reader.places.floors.get(floor or "")
    fits = building in site.buildings and (floor is None or (f is not None and f.building_id == building))
    if not fits or not (site._may("floor", floor) if floor else site._may("building", building)):
        raise _refuse("place_missing", "המקום שנבחר לא נמצא. רעננו ובחרו שוב.", "The chosen place was not found.", fields=["place"])
    return building, floor


@dataclass
class Change:
    """A PATCH: `said` holds the fields the request named."""
    revision: int
    wanted: Wanted = field(default_factory=Wanted)
    said: Collection[str] = ()
    name: str | None = None
    place: Mapping[str, Any] | None = None
    leave_out: Sequence[str] | None = None


def _audited(factors: Factors) -> dict[str, Any]:
    add, less = sides(factors)
    return {"add": add[:50], "subtract": less[:50], "meters": len(factors)}


def create(site: Site, *, name: str, place: Mapping[str, Any] | None, wanted: Wanted, source: tuple[str, str] | None, request_id: str | None) -> str:
    conn = site.conn
    if conn.execute("SELECT COUNT(*) FROM energy_virtual_meters").fetchone()[0] >= MOST:
        raise _refuse("virtual_too_many", tpl("הגעתם למספר המונים הווירטואליים המרבי ({most}). מחקו אחד כדי להוסיף.", most=MOST),
                      f"You have reached the most virtual meters there can be ({MOST}). Delete one to add another.", status=409)
    name, (building, floor), formula = _name(site, name), _place(site, place), compiled(site, wanted)
    left: list[str] = []
    if source is not None:
        offer = next((o for o in site.offers() if o.key == source), None)
        if offer is None:
            raise _refuse("virtual_offer_gone", "ההצעה כבר לא מתאימה לבניין. רעננו ובחרו שוב.", "This offer no longer fits the building. Refresh and choose again.", fields=["source"])
        left = [m for m in offer.meters if m not in formula.coefficients]  # taken out before it was saved
    vid, now, who = PREFIX + new_id(), now_iso(), site.principal.user_id
    conn.execute("""INSERT INTO energy_virtual_meters(id, name, building_id, floor_id, formula_json, source_kind, source_ref, known_json, revision, created_by, created_at, updated_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)""",
                 (vid, name, building, floor, fx.dumps(formula.ast), *(source or (None, None)), json.dumps(sorted(left)), who, now, now))
    audit(conn, actor=site.principal, action="energy.virtual_meter.create", decision="allowed", resource_type="energy_virtual_meter", resource_id=vid, request_id=request_id,
          details={"name": name, **_audited(formula.coefficients)})
    return vid


def _current(v: Virtual, revision: int) -> None:
    if revision != v.revision:
        raise _refuse("revision_conflict", "המונה הווירטואלי השתנה בינתיים. רעננו ונסו שוב.", "The virtual meter changed in the meantime. Refresh and try again.",
                      status=409, current_revision=v.revision)


def update(site: Site, virtual_id: str, change: Change, request_id: str | None) -> None:
    v = site.one(virtual_id)
    _current(v, change.revision)
    sets: dict[str, Any] = {}
    now, who = now_iso(), site.principal.user_id
    details: dict[str, Any] = {}
    known = set(v.known)
    if "name" in change.said and change.name is not None and (name := _name(site, change.name, v.id)) != v.name:
        sets["name"] = name
        details["name"] = name
    if "place" in change.said and (place := _place(site, change.place)) != (v.building_id, v.floor_id):
        sets["building_id"], sets["floor_id"] = place
        details["place"] = place[1] or place[0]
    if change.leave_out:
        known |= {m for m in change.leave_out if m in site.meters and m not in v.factors}
    if change.wanted.said:
        formula = compiled(site, change.wanted, v.factors)
        known = (known | (set(v.factors) - set(formula.coefficients))) - set(formula.coefficients)
        if formula.coefficients != v.factors:
            sets |= {"formula_json": fx.dumps(formula.ast), "formula_changed_at": now, "formula_changed_by": who}
            details |= {"before": _audited(v.factors), **_audited(formula.coefficients)}
    if known != v.known:
        sets["known_json"] = json.dumps(sorted(known))
        details["left_out"] = sorted(known - v.known)[:50]
    if not sets:
        return
    site.conn.execute(f"UPDATE energy_virtual_meters SET {', '.join(f'{c} = ?' for c in sets)}, revision = revision + 1, updated_at = ? WHERE id = ?", (*sets.values(), now, v.id))
    audit(site.conn, actor=site.principal, action="energy.virtual_meter.update", decision="allowed", resource_type="energy_virtual_meter", resource_id=v.id, request_id=request_id, details=details)


def delete(site: Site, virtual_id: str, revision: int, request_id: str | None) -> None:
    v = site.one(virtual_id)
    _current(v, revision)
    site.conn.execute("DELETE FROM energy_virtual_meters WHERE id = ?", (v.id,))
    audit(site.conn, actor=site.principal, action="energy.virtual_meter.delete", decision="allowed", resource_type="energy_virtual_meter", resource_id=v.id, request_id=request_id,
          details={"name": v.name, **_audited(v.factors)})
