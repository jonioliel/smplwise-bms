"""TENANTS-STRUCT-2690: the operator routes of the structure editor (design docs/changes/CR-TENANTS-2690.md sections 7, 8.1 "Structure"
and "Import", 13 "Structure"; services/tenants/structure.py and services/tenants/importer.py hold the rules).

Every route answers the uniform 404 while the module is off (the router dependency of routers/tenants.py, before any permission check
or body). A building, floor or unit the caller may not read (`tenants.view` on its building) answers 404, never 403. A write needs
`tenants.structure` on the building (the management company and the system administrator only - owner answer Q23 of 16.12: the
committee chairperson is no longer an editor); a reader without it gets the audited 403. Moving cards (a removal with `move_to`,
a merge) also needs `tenants.manage`; an import needs `tenants.structure` when it creates floors or units and `tenants.manage` when it
creates or updates cards; the import's template (TENANTS-IMPORT-TEMPLATE-2740) has the right of the import screen. A write that
removes a unit or adds a floor to the site tree calls the step-up gate (a no-op unless an administrator switched step-up on).

Review 2026-12-15: a preview follows the caller's card right (`_card_mode`: a caller without `tenants.manage`, or who does not see
numbers, never has a row matched by its number) and writes one audit row with counts only; an empty floor this module added is removed
here (`DELETE /tenants/floors/{id}`); a unit with cards never turns vacant; the units-per-floor cap holds for a move to another floor.

Every write answers the stored structure (`structure`) so the screen redraws from one answer."""
from __future__ import annotations

import json
import sqlite3
from typing import Any

from fastapi import APIRouter, Depends, Query, Request, Response
from pydantic import BaseModel, ConfigDict, Field, StrictBool, StrictInt, StrictStr

from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn, settings_of
from ..audit import audit
from ..errors import ApiError, field_error, not_found
from ..i18n import Lit
from ..rbac import Principal, require
from ..services import customer_places, place_guard, step_up
from ..services import customers as customers_svc
from ..services.tenants import activity, import_template, importer, store, structure, unit_types
from ..services.tenants import vocabulary  # TENANTS-BOARD-2690: the one reader of the site kind
from ..services.tenants.access import Viewer, building_of_floor, live_buildings
from ..services.tenants.model import LABEL_MAX, MANAGE, STRUCTURE, VIEW, FieldInvalid
from ..services.tenants.text import msg as core_msg
from ..wire import tenants_structure as W
from ..wire import wire
from ._common import rid as _rid
from .tenants import module_gate

router = APIRouter(dependencies=[Depends(module_gate)])


def _named(d: dict[str, Any]) -> str:
    """UNIT-TYPES-2780: the unit a refusal names, as the screens call it, in the reader's language ("חדר 304", "Room 304")."""
    return Lit(d["unit_name"]) if d.get("unit_name") else d.get("unit", "")


ERRORS: dict[str, tuple[int, Any]] = {
    "tenants_structure_moved": (409, lambda d: structure.msg("structure_moved")),
    "tenants_plan_changed": (409, lambda d: structure.msg("plan_changed")),
    "tenants_floor_level_taken": (409, lambda d: structure.msg("floor_level_taken")),
    "tenants_unit_has_cards": (409, lambda d: structure.msg("unit_has_cards", n=d.get("cards", 0))),
    "tenants_unit_held": (409, lambda d: structure.msg("unit_held", unit=_named(d), who=", ".join(d.get("customers", [])))),
    "tenants_merge_customers": (409, lambda d: structure.msg("merge_customers", unit_a=Lit(d["units"][0]), who_a=", ".join(d["customers"][0]),
                                                             unit_b=Lit(d["units"][1]), who_b=", ".join(d["customers"][1]))),
    "tenants_merge_same": (422, lambda d: structure.msg("merge_same")),
    "tenants_import_stale": (409, lambda d: structure.msg("import_stale")),
    "tenants_import_gone": (404, lambda d: structure.msg("import_gone")),
    "tenants_unit_moved": (409, lambda d: core_msg("unit_moved")),
    "tenants_card_moved": (409, lambda d: core_msg("card_moved")),
    "tenants_label_taken": (409, lambda d: core_msg("label_taken")),
    "tenants_phone_taken": (409, lambda d: core_msg("phone_taken")),
    "tenants_phone_limit": (409, lambda d: core_msg("phone_limit")),
    "tenants_floor_full": (409, lambda d: structure.msg("floor_full", limit=d.get("limit", structure.PER_FLOOR_MAX))),
    "tenants_unit_not_empty": (409, lambda d: structure.msg("unit_not_empty")),
    "tenants_unit_vacant": (409, lambda d: structure.msg("unit_vacant", unit=_named(d))),
    "tenants_move_phone_taken": (409, lambda d: structure.msg("move_phone_taken", who=d.get("name", ""), unit=_named(d))),
    "tenants_move_phone_limit": (409, lambda d: structure.msg("move_phone_limit", unit=_named(d), limit=d.get("limit", ""))),
    "tenants_floor_not_ours": (409, lambda d: structure.msg("floor_not_ours")),
    "tenants_floor_not_empty": (409, lambda d: structure.msg("floor_not_empty")),
    "tenants_floor_in_use": (409, lambda d: structure.msg("floor_in_use")),
    **unit_types.ERRORS,  # UNIT-TYPES-2780
}
IMPORT_TEXTS = {"tenants_import_too_large": "import_too_large", "tenants_import_too_many_rows": "import_too_many_rows",
                "tenants_import_format": "import_format", "tenants_import_invalid": "import_invalid", "tenants_import_encoding": "import_encoding",
                "tenants_import_header": "import_header", "tenants_import_empty": "import_empty", "tenants_import_busy": "import_busy"}


def _nf() -> ApiError:
    return not_found(core_msg("not_found"))


def _refusal(e: store.TenantsError) -> ApiError:
    if e.code in ERRORS:
        status, text = ERRORS[e.code]
        return ApiError(status, e.code, text(e.details), details=e.details)
    if e.status == 404:
        return _nf()
    return field_error(core_msg("invalid"), [e.details["field"]] if e.details.get("field") else [])


def _invalid(e: FieldInvalid) -> ApiError:
    return field_error(core_msg("invalid"), [e.field], problems=[{"field": e.field, "code": e.code}])


# ---------------------------------------------------------------- views

def _unit_view(u: dict[str, Any], namer: unit_types.UnitNames) -> dict[str, Any]:
    """`cards` says who lives there today (`living`); the state is of every card that stands in the unit, as a removal is (SMALL-FINDINGS-2810)."""
    cards = u["living"]
    state = "occupied" if u["cards"] else ("vacant" if u["kind"] == "vacant" else "empty")  # review F-08: cards always read as occupied
    return {"id": u["id"], "floor_id": u["floor_id"], "label": u["label"], "kind": u["kind"], "entrance": u["entrance"], "sort_order": u["sort_order"],
            "cards": cards, "state": state, "revision": u["revision"], "area_centi": u.get("area_centi"), **unit_types.face(namer, u)}


def _editor(conn: sqlite3.Connection, v: Viewer, building: sqlite3.Row) -> dict[str, Any]:
    bid = building["id"]
    view, namer = structure.editor_view(conn, bid), unit_types.names(conn)
    can_edit = structure.may_edit(v, bid)
    removable = structure.removable_floors(conn, view["floors"]) if can_edit else set()
    return {"building_id": bid, "building_name": building["name"], "site_kind": vocabulary.site_kind(conn, bid, doc=v.doc), "revision": view["revision"],
            "can_edit": can_edit, "can_manage": v.holds(MANAGE, bid), "units": view["units"], "cards": view["cards"],
            "floors": [{"id": f["id"], "name": f["name"], "level": f["level"], "cards": f["cards"], "removable": f["id"] in removable,
                        "default_type": f["default_type"], "units": [_unit_view(u, namer) for u in f["units"]]} for f in view["floors"]],
            "default_type": view["default_type"], "fallback_type": unit_types.fallback(conn, bid),
            "limits": {"per_floor": structure.PER_FLOOR_MAX, "add_floors": structure.ADD_FLOORS_MAX, "level_min": structure.LEVEL_MIN,
                       "level_max": structure.LEVEL_MAX, "label_max": LABEL_MAX, "import_bytes": importer.MAX_FILE_BYTES,
                       "import_rows": importer.MAX_ROWS}}


def _unit_row(conn: sqlite3.Connection, unit_id: str) -> dict[str, Any]:
    u = store.get_unit(conn, unit_id) or {}
    standing, living = store.unit_people(conn, unit_id)
    return _unit_view({**u, "cards": standing, "living": living}, unit_types.names(conn))


# ---------------------------------------------------------------- lookups (404 outside the caller's buildings) and the edit right

def _building(v: Viewer, building_id: str) -> sqlite3.Row:
    b = next((b for b in live_buildings(v.conn) if b["id"] == building_id), None)
    if b is None or not v.holds(VIEW, building_id):
        raise _nf()
    return b


def _readable_unit(v: Viewer, unit_id: str) -> dict[str, Any]:
    u = store.get_unit(v.conn, unit_id)
    if u is None or not v.holds(VIEW, u["building_id"]):
        raise _nf()
    return u


def _readable_floor(v: Viewer, floor_id: str) -> sqlite3.Row:
    bid = building_of_floor(v.conn, floor_id)
    if bid is None:
        raise _nf()
    return _building(v, bid)


def _may_edit(v: Viewer, principal: Principal, building_id: str) -> None:
    """The edit right, or the audited 403 (`tenants.structure` on the building)."""
    if not structure.may_edit(v, building_id):
        require(v.conn, principal, STRUCTURE, ("building", building_id))


def _step_up_gate(request: Request, conn: sqlite3.Connection, principal: Principal) -> None:
    """CR section 7.3: a write that removes a unit or adds a floor to the site tree (whose own route is a gated settings change)
    passes the step-up gate - nothing happens unless an administrator switched step-up on."""
    step_up.guard(conn, request, principal, STRUCTURE)


def _actor(request: Request, principal: Principal) -> activity.Actor:
    return activity.user(principal, _rid(request))


# ---------------------------------------------------------------- the editor and the wizard

@router.get("/tenants/buildings/{building_id}/structure/editor", **wire(W.TenantsStructureEditor))
def editor(building_id: str, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """TENANTS-STRUCT-2690: the structure editor's view of a building - floors from the tree, units in place order, the revision."""
    v = Viewer(conn, principal)
    return _editor(conn, v, _building(v, building_id))


class FloorAddIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    level: StrictInt
    name: StrictStr = Field(max_length=200)


class FloorRuleIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    floor_id: StrictStr | None = Field(default=None, max_length=64)
    level: StrictInt | None = None
    count: StrictInt
    kind: StrictStr | None = None
    type: StrictStr | None = Field(default=None, max_length=40)  # UNIT-TYPES-2780: a unit type; `kind` is the older way (`vacant` too)


class WizardIn(BaseModel):
    """The quick start: `per_floor` units on every floor, `exceptions` per floor (count and kind), floors to add to the tree,
    the numbering (`run` 1, 2, 3 ... / `floor` 21, 22 ... / `keep` the labels there are). `apply` false = the dry run; true needs the
    dry run's `revision` and `plan`."""
    model_config = ConfigDict(extra="forbid")
    apply: StrictBool = False
    revision: StrictStr | None = Field(default=None, max_length=64)
    plan: StrictStr | None = Field(default=None, max_length=64)
    per_floor: StrictInt
    default_kind: StrictStr | None = None
    default_type: StrictStr | None = Field(default=None, max_length=40)  # UNIT-TYPES-2780; neither = the floor's or the building's default
    numbering: StrictStr = "run"
    start: StrictInt = 1
    add_floors: list[FloorAddIn] = Field(default_factory=list, max_length=structure.ADD_FLOORS_MAX + 1)
    exceptions: list[FloorRuleIn] = Field(default_factory=list, max_length=structure.FLOORS_MAX + 1)


def _plan_answer(conn: sqlite3.Connection, v: Viewer, building: sqlite3.Row, plan: dict[str, Any], applied: bool) -> dict[str, Any]:
    out = {"applied": applied, **structure.public(plan)}
    if applied:
        out["structure"] = _editor(conn, v, building)
    return out


@router.post("/tenants/buildings/{building_id}/structure/wizard", **wire(W.TenantsStructurePlan))
def wizard(request: Request, building_id: str, body: WizardIn, principal: Principal = Depends(current_principal),
           conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """TENANTS-STRUCT-2690: the quick wizard - the dry run (nothing written) or the apply of exactly that dry run (one transaction)."""
    v = Viewer(conn, principal)
    b = _building(v, building_id)
    _may_edit(v, principal, building_id)
    raw = body.model_dump(exclude={"apply", "revision", "plan"})
    try:
        spec = structure.WizardSpec.parse(raw, unit_types.live_types(conn))
        if not body.apply:
            return _plan_answer(conn, v, b, structure.wizard_plan(conn, building_id, spec), False)
        if not body.revision or not body.plan:
            raise FieldInvalid("revision" if not body.revision else "plan", "required")
        plan = structure.wizard_plan(conn, building_id, spec)
        if plan["totals"]["removed"] or plan["totals"]["floors_added"] or plan["totals"]["renamed"]:  # review F-04: a mass rename too
            _step_up_gate(request, conn, principal)
        plan = structure.wizard_apply(conn, building_id, spec, revision=body.revision, plan=body.plan, actor=_actor(request, principal))
    except FieldInvalid as e:
        raise _invalid(e) from e
    except store.TenantsError as e:
        raise _refusal(e) from e
    return _plan_answer(conn, v, b, plan, True)


class NewFloorIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: StrictStr = Field(max_length=200)
    level: StrictInt


@router.post("/tenants/buildings/{building_id}/floors", status_code=201, **wire(W.TenantsFloorAdded))
def add_floor(request: Request, building_id: str, body: NewFloorIn, principal: Principal = Depends(current_principal),
              conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """TENANTS-STRUCT-2690: add a missing floor to the site's tree (an empty floor; audited as the tree's floor.create)."""
    v = Viewer(conn, principal)
    b = _building(v, building_id)
    _may_edit(v, principal, building_id)
    _step_up_gate(request, conn, principal)
    try:
        floor = structure.add_floor(conn, building_id, name=body.name, level=body.level, actor=_actor(request, principal))
    except FieldInvalid as e:
        raise _invalid(e) from e
    except store.TenantsError as e:
        raise _refusal(e) from e
    return {"floor": floor, "structure": _editor(conn, v, b)}


@router.delete("/tenants/floors/{floor_id}", **wire(W.TenantsFloorRemoved))
def remove_floor(request: Request, floor_id: str, principal: Principal = Depends(current_principal),
                 conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """TENANTS-STRUCT-2690 (review F-03): remove an empty floor this screen added to the site's tree - holding no unit and used by
    nothing else on the site; any other floor is removed in the tree itself (409). A floor somebody holds is refused with the name
    (409 floor_held), here as in the tree."""
    v = Viewer(conn, principal)
    b = _readable_floor(v, floor_id)
    _may_edit(v, principal, b["id"])
    customer_places.check_floor(conn, principal, floor_id)
    try:
        structure.check_floor_removable(conn, floor_id)
        _step_up_gate(request, conn, principal)
        guard = place_guard.PlaceGuard(conn, principal)
        structure.remove_floor(conn, floor_id, _actor(request, principal))
        guard.check()
    except store.TenantsError as e:
        raise _refusal(e) from e
    return {"ok": True, "id": floor_id, "structure": _editor(conn, v, b)}


# ---------------------------------------------------------------- units

class UnitIn(BaseModel):
    """A unit at the end of a floor; without `label` it takes the floor's last label with a letter (23 -> 23א)."""
    model_config = ConfigDict(extra="forbid")
    floor_id: StrictStr = Field(max_length=64)
    label: StrictStr | None = Field(default=None, max_length=200)
    kind: StrictStr | None = None  # the older way to say the type (and `vacant`)
    type: StrictStr | None = Field(default=None, max_length=40)  # UNIT-TYPES-2780: a unit type; without it the floor's or the building's default
    vacant: StrictBool = False
    entrance: StrictStr = Field(default="", max_length=200)


@router.post("/tenants/units", status_code=201, **wire(W.TenantsUnitAnswer))
def add_unit(request: Request, body: UnitIn, principal: Principal = Depends(current_principal),
             conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """TENANTS-STRUCT-2690: add one unit to a floor; its neighbours are never renumbered."""
    v = Viewer(conn, principal)
    b = _readable_floor(v, body.floor_id)
    _may_edit(v, principal, b["id"])
    try:
        u = structure.add_unit(conn, floor_id=body.floor_id, label=body.label, kind=body.kind, entrance=body.entrance, actor=_actor(request, principal),
                               type_key=body.type, vacant=body.vacant)
    except FieldInvalid as e:
        raise _invalid(e) from e
    except store.TenantsError as e:
        raise _refusal(e) from e
    return {"unit": _unit_row(conn, u["id"]), "structure": _editor(conn, v, b)}


class UnitPatch(BaseModel):
    model_config = ConfigDict(extra="forbid")
    revision: StrictInt
    label: StrictStr | None = Field(default=None, max_length=200)
    kind: StrictStr | None = None
    type: StrictStr | None = Field(default=None, max_length=40)  # UNIT-TYPES-2780: what the unit is; `vacant` its state (it keeps its type)
    vacant: StrictBool | None = None
    entrance: StrictStr | None = Field(default=None, max_length=200)
    sort_order: StrictInt | None = Field(default=None, ge=0, le=1_000_000)
    floor_id: StrictStr | None = Field(default=None, max_length=64)
    # TENANTS-PAY-BY-SIZE-2730: the unit's area in hundredths of a square metre (8550 = 85.50 m2); null clears it
    area_centi: StrictInt | None = Field(default=None, ge=1, le=10_000_000)


@router.patch("/tenants/units/{unit_id}", **wire(W.TenantsUnitAnswer))
def patch_unit(request: Request, unit_id: str, body: UnitPatch, principal: Principal = Depends(current_principal),
               conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """TENANTS-STRUCT-2690: rename a unit, change its kind, entrance, place or floor (same building); its cards and pairings stay."""
    v = Viewer(conn, principal)
    u = _readable_unit(v, unit_id)
    b = _building(v, u["building_id"])
    _may_edit(v, principal, u["building_id"])
    patch = {k: val for k, val in body.model_dump(exclude_unset=True).items() if k != "revision" and val is not None}
    if "area_centi" in body.model_fields_set:
        patch["area_centi"] = body.area_centi  # TENANTS-PAY-BY-SIZE-2730: null is a value here (the area cleared)
    try:
        if (patch.get("kind") == "vacant" or patch.get("vacant")) and u["kind"] != "vacant" and store.cards_of_unit(conn, unit_id):
            raise store.TenantsError("tenants_unit_not_empty", 409, {"field": "kind"})  # review F-08
        if patch.get("floor_id") and patch["floor_id"] != u["floor_id"] and building_of_floor(conn, patch["floor_id"]) == u["building_id"]:
            structure.check_room(conn, u["building_id"], patch["floor_id"])  # review F-07
        store.update_unit(conn, unit_id, body.revision, patch, actor=_actor(request, principal))
    except FieldInvalid as e:
        raise _invalid(e) from e
    except store.TenantsError as e:
        raise _refusal(e) from e
    return {"unit": _unit_row(conn, unit_id), "structure": _editor(conn, v, b)}


@router.delete("/tenants/units/{unit_id}", **wire(W.TenantsUnitRemoved))
def remove_unit(request: Request, unit_id: str, revision: int = Query(..., ge=0), move_to: str | None = Query(None, max_length=64),
                customer_leaves: bool = Query(False), principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """TENANTS-STRUCT-2690: remove a unit. One that holds cards is refused (409 tenants_unit_has_cards) unless `move_to` names another
    unit of the same building: every card moves there first, or nothing happens. CUSTOMER-REVIEW-2790: one that has a customer is refused
    with his name (409 tenants_unit_held) until `customer_leaves` says that his stay ends."""
    v = Viewer(conn, principal)
    u = _readable_unit(v, unit_id)
    b = _building(v, u["building_id"])
    if move_to is not None:
        target = _readable_unit(v, move_to)
        if target["building_id"] != u["building_id"]:
            raise _nf()
    _may_edit(v, principal, u["building_id"])
    if move_to is not None and store.cards_of_unit(conn, unit_id):
        require(conn, principal, MANAGE, ("building", u["building_id"]))
    _step_up_gate(request, conn, principal)

    def leaves(unit: dict[str, Any]) -> None:
        stays = customer_places.own_stays(conn, unit) if customers_svc.enabled(conn) else []
        if stays:
            reach = customers_svc.Reach(conn, principal)
            reach.place(unit["building_id"])
            customer_places.check_no_usage(reach, settings_of(request), stays)
            if not customer_leaves:
                raise structure.held_refusal(conn, unit, customer_places.names(conn, stays))

    try:
        moved = structure.remove_unit(conn, unit_id, revision, move_to=move_to, actor=_actor(request, principal), leaves=leaves)
    except FieldInvalid as e:
        raise _invalid(e) from e
    except store.TenantsError as e:
        raise _refusal(e) from e
    return {"ok": True, "id": unit_id, "moved": moved, "structure": _editor(conn, v, b)}


class MergeIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    revision: StrictInt
    into: StrictStr = Field(max_length=64)
    into_revision: StrictInt
    label: StrictStr | None = Field(default=None, max_length=200)


@router.post("/tenants/units/{unit_id}/merge", **wire(W.TenantsUnitAnswer))
def merge_unit(request: Request, unit_id: str, body: MergeIn, principal: Principal = Depends(current_principal),
               conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """TENANTS-STRUCT-2690: merge a unit into another of the same building - its cards move and it closes, in one transaction."""
    v = Viewer(conn, principal)
    u = _readable_unit(v, unit_id)
    target = _readable_unit(v, body.into)
    if target["building_id"] != u["building_id"]:
        raise _nf()
    b = _building(v, u["building_id"])
    _may_edit(v, principal, u["building_id"])
    if store.cards_of_unit(conn, unit_id):
        require(conn, principal, MANAGE, ("building", u["building_id"]))
    if customers_svc.enabled(conn) and customer_places.own_stays(conn, u):
        customers_svc.Reach(conn, principal).place(u["building_id"])  # CUSTOMER-REVIEW-2790: the customer goes with the unit
    _step_up_gate(request, conn, principal)
    try:
        # TENANTS-ANSWERS-B-2690 Q25: a duplicate number merges into the target's card (the setting, on by default) - a card write, so
        # the caller already passed `tenants.manage` above (the source unit holds cards)
        survivor, moved, merged = structure.merge(conn, unit_id, body.revision, into=body.into, into_revision=body.into_revision,
                                                  label=body.label, actor=_actor(request, principal),
                                                  merge_duplicates=bool(v.setting("structure.merge_duplicates", u["building_id"])))
    except FieldInvalid as e:
        raise _invalid(e) from e
    except store.TenantsError as e:
        raise _refusal(e) from e
    return {"unit": _unit_row(conn, survivor["id"]), "moved": moved, "merged": merged, "structure": _editor(conn, v, b)}


class CopyIn(BaseModel):
    """Copy one floor's layout (its count and the kind at each place) to other floors of the same building; dry run or apply."""
    model_config = ConfigDict(extra="forbid")
    from_floor_id: StrictStr = Field(max_length=64)
    to_floor_ids: list[StrictStr] = Field(max_length=structure.COPY_TARGETS_MAX + 1)
    apply: StrictBool = False
    revision: StrictStr | None = Field(default=None, max_length=64)
    plan: StrictStr | None = Field(default=None, max_length=64)


@router.post("/tenants/units/copy-floor", **wire(W.TenantsStructurePlan))
def copy_floor(request: Request, body: CopyIn, principal: Principal = Depends(current_principal),
               conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """TENANTS-STRUCT-2690: copy a floor's layout to other floors - the dry run, or the apply of exactly that dry run."""
    v = Viewer(conn, principal)
    b = _readable_floor(v, body.from_floor_id)
    _may_edit(v, principal, b["id"])
    try:
        if not body.apply:
            return _plan_answer(conn, v, b, structure.copy_floor_plan(conn, b["id"], body.from_floor_id, body.to_floor_ids), False)
        if not body.revision or not body.plan:
            raise FieldInvalid("revision" if not body.revision else "plan", "required")
        totals = structure.copy_floor_plan(conn, b["id"], body.from_floor_id, body.to_floor_ids)["totals"]
        if totals["removed"] or totals["renamed"]:
            _step_up_gate(request, conn, principal)
        plan = structure.copy_floor_apply(conn, b["id"], body.from_floor_id, body.to_floor_ids, revision=body.revision, plan=body.plan,
                                          actor=_actor(request, principal))
    except FieldInvalid as e:
        raise _invalid(e) from e
    except store.TenantsError as e:
        raise _refusal(e) from e
    return _plan_answer(conn, v, b, plan, True)


# ---------------------------------------------------------------- the file import

def _kind_map(raw: str) -> dict[str, str] | None:
    """The caller's answers about unknown type words, as JSON: {word: a type or `vacant`} (the importer checks each)."""
    if not raw:
        return None
    try:
        value = json.loads(raw)
    except ValueError:
        value = None
    if not isinstance(value, dict) or len(value) > importer.KIND_MAP_MAX:
        raise FieldInvalid("kind_map", "shape")
    return value


def _import_refusal(e: importer.ImportRefused) -> ApiError:
    return ApiError(e.status, e.code, structure.msg(IMPORT_TEXTS.get(e.code, "import_invalid")), details=e.details)


def _import_gate(building_id: str = Query(..., max_length=64), principal: Principal = Depends(current_principal_ro),
                 conn: sqlite3.Connection = Depends(get_read_conn)) -> tuple[Viewer, sqlite3.Row]:
    """Before the body is read: the building (404) and the right to import into it (audited 403)."""
    v = Viewer(conn, principal)
    b = _building(v, building_id)
    if not (structure.may_edit(v, building_id) or v.holds(MANAGE, building_id)):
        require(conn, principal, STRUCTURE, ("building", building_id))
    return v, b


async def _file_body(request: Request) -> bytes:
    """The uploaded bytes, read with the cap (a larger body stops being read at once: 413). Declared after the gate."""
    data = bytearray()
    async for chunk in request.stream():
        data.extend(chunk)
        if len(data) > importer.MAX_FILE_BYTES:
            raise ApiError(413, "tenants_import_too_large", structure.msg("import_too_large"), details={"max_bytes": importer.MAX_FILE_BYTES})
    return bytes(data)


def _card_mode(v: Viewer, building_id: str) -> str:
    """Review F-01: what a preview may do with cards - `full` (tenants.manage and the numbers), `names` (tenants.manage without the
    numbers) or `none` (no card rights)."""
    if not v.holds(MANAGE, building_id):
        return "none"
    return "full" if v.sees_phones(building_id) else "names"


def _can_apply(v: Viewer, building_id: str, needs: dict[str, bool]) -> bool:
    return (not needs["structure"] or structure.may_edit(v, building_id)) and (not needs["manage"] or v.holds(MANAGE, building_id))


@router.post("/tenants/import/preview", **wire(W.TenantsImportPreview))
def import_preview(gate: tuple[Viewer, sqlite3.Row] = Depends(_import_gate), data: bytes = Depends(_file_body),
                   floor_word: str = Query("קומה", max_length=importer.FLOOR_WORD_MAX),
                   kind_map: str = Query("", max_length=16_000)) -> dict[str, Any]:
    """TENANTS-STRUCT-2690: read a CSV or Excel file (the raw body) and answer what it will create and which rows are wrong. Nothing
    is stored; the plan is kept in memory for its author for a limited time. Numbers are masked.
    UNIT-TYPES-2780: `kind_map` answers the type words the file uses and nobody knows (`unknown_kinds` of the answer)."""
    v, b = gate
    mode = _card_mode(v, b["id"])
    try:
        out = importer.preview(v.conn, b["id"], b["name"], data, user_id=v.principal.user_id, floor_word=floor_word,
                               site_kind=vocabulary.site_kind(v.conn, b["id"], doc=v.doc), cards=mode, kind_map=_kind_map(kind_map))
    except importer.ImportRefused as e:
        raise _import_refusal(e) from e
    except FieldInvalid as e:
        raise _invalid(e) from e
    out["can_apply"] = _can_apply(v, b["id"], out["needs"]) and out["totals"]["rows"] > out["totals"]["errors"]
    tot = out["totals"]
    # review F-01 / F-16: every preview leaves one audit row, counts only (no name, no number), so repeated probing is visible
    audit(v.conn, actor=v.principal, action="tenants.import.preview", decision="allowed", resource_type="tenant_building", resource_id=b["id"],
          details={"rows": tot["rows"], "errors": tot["errors"], "floors_new": tot["floors_new"], "units_new": tot["units_new"],
                   "cards_new": tot["cards_new"], "cards_updated": tot["cards_updated"], "cards": mode, "file": out["file"]["kind"]})
    return out


@router.get("/tenants/import/template")
def import_template_file(gate: tuple[Viewer, sqlite3.Row] = Depends(_import_gate),
                         fmt: str = Query("xlsx", alias="format", pattern="^(xlsx|csv)$"),
                         lang: str = Query("he", pattern="^(he|en)$")) -> Response:
    """TENANTS-IMPORT-TEMPLATE-2740: the import's template - every column the import reads, named in `lang`, and one sample row it
    accepts as it is (invented values; the card cells as the caller's card right allows). The right of the import screen; nothing is
    stored or audited (the file holds no data)."""
    v, b = gate
    data = import_template.build(fmt, lang, vocabulary.site_kind(v.conn, b["id"], doc=v.doc), cards=_card_mode(v, b["id"]),
                                 building_name=b["name"])
    return Response(content=data, media_type=import_template.MEDIA[fmt],
                    headers={"Content-Disposition": f'attachment; filename="{import_template.file_name(fmt)}"', "Cache-Control": "private, no-store"})


class ImportApplyIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    plan_id: StrictStr = Field(max_length=64)


@router.post("/tenants/import/apply", **wire(W.TenantsImportApplied))
def import_apply(request: Request, body: ImportApplyIn, principal: Principal = Depends(current_principal),
                 conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """TENANTS-STRUCT-2690: write exactly a preview (once, by its author); refused when the building or its cards changed since."""
    plan = importer.peek(body.plan_id, principal.user_id)
    if plan is None:
        raise _refusal(store.TenantsError("tenants_import_gone", 404))
    v = Viewer(conn, principal)
    b = _building(v, plan.building_id)
    if plan.needs["structure"] and not structure.may_edit(v, b["id"]):
        require(conn, principal, STRUCTURE, ("building", b["id"]))
    if plan.needs["manage"]:
        require(conn, principal, MANAGE, ("building", b["id"]))
    if plan.floors:
        _step_up_gate(request, conn, principal)
    plan = importer.take(body.plan_id, principal.user_id)
    if plan is None:
        raise _refusal(store.TenantsError("tenants_import_gone", 404))
    try:
        totals = importer.apply(conn, plan, actor=_actor(request, principal))
    except FieldInvalid as e:
        raise _invalid(e) from e
    except store.TenantsError as e:
        raise _refusal(e) from e
    return {"applied": True, "totals": totals, "structure": _editor(conn, v, b)}
