"""TENANTS-STRUCT-2690: the operator routes of the structure editor (design docs/changes/CR-TENANTS-2690.md sections 7, 8.1 "Structure"
and "Import", 13 "Structure"; services/tenants/structure.py and services/tenants/importer.py hold the rules).

Every route answers the uniform 404 while the module is off (the router dependency of routers/tenants.py, before any permission check
or body). A building, floor or unit the caller may not read (`tenants.view` on its building) answers 404, never 403. A write needs
`tenants.structure` on the building (the management company and the system administrator; services/tenants/structure.py `may_edit`
adds the chairperson when the setting allows it); a reader without it gets the audited 403. Moving cards (a removal with `move_to`,
a merge) also needs `tenants.manage`; an import needs `tenants.structure` when it creates floors or units and `tenants.manage` when it
creates or updates cards. A write that removes a unit or adds a floor to the site tree calls the step-up gate (a no-op unless an
administrator switched step-up on).

Every write answers the stored structure (`structure`) so the screen redraws from one answer."""
from __future__ import annotations

import sqlite3
from typing import Any

from fastapi import APIRouter, Depends, Query, Request
from pydantic import BaseModel, ConfigDict, Field, StrictBool, StrictInt, StrictStr

from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn
from ..errors import ApiError, field_error, not_found
from ..rbac import Principal, require
from ..services import step_up
from ..services.tenants import activity, importer, store, structure
from ..services.tenants.access import Viewer, live_buildings
from ..services.tenants.model import LABEL_MAX, MANAGE, STRUCTURE, VIEW, FieldInvalid
from ..services.tenants.text import msg as core_msg
from ..wire import tenants_structure as W
from ..wire import wire
from ._common import rid as _rid
from .tenants import module_gate

router = APIRouter(dependencies=[Depends(module_gate)])

ERRORS: dict[str, tuple[int, Any]] = {
    "tenants_structure_moved": (409, lambda d: structure.msg("structure_moved")),
    "tenants_plan_changed": (409, lambda d: structure.msg("plan_changed")),
    "tenants_floor_level_taken": (409, lambda d: structure.msg("floor_level_taken")),
    "tenants_unit_has_cards": (409, lambda d: structure.msg("unit_has_cards", n=d.get("cards", 0))),
    "tenants_merge_same": (422, lambda d: structure.msg("merge_same")),
    "tenants_import_stale": (409, lambda d: structure.msg("import_stale")),
    "tenants_import_gone": (404, lambda d: structure.msg("import_gone")),
    "tenants_unit_moved": (409, lambda d: core_msg("unit_moved")),
    "tenants_card_moved": (409, lambda d: core_msg("card_moved")),
    "tenants_label_taken": (409, lambda d: core_msg("label_taken")),
    "tenants_phone_taken": (409, lambda d: core_msg("phone_taken")),
    "tenants_phone_limit": (409, lambda d: core_msg("phone_limit")),
}
IMPORT_TEXTS = {"tenants_import_too_large": "import_too_large", "tenants_import_too_many_rows": "import_too_many_rows",
                "tenants_import_format": "import_format", "tenants_import_invalid": "import_invalid", "tenants_import_encoding": "import_encoding",
                "tenants_import_header": "import_header", "tenants_import_empty": "import_empty"}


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

def _unit_view(u: dict[str, Any]) -> dict[str, Any]:
    cards = int(u.get("cards") or 0)
    state = "vacant" if u["kind"] == "vacant" else ("occupied" if cards else "empty")
    return {"id": u["id"], "floor_id": u["floor_id"], "label": u["label"], "kind": u["kind"], "entrance": u["entrance"], "sort_order": u["sort_order"],
            "cards": cards, "state": state, "revision": u["revision"]}


def _editor(conn: sqlite3.Connection, v: Viewer, building: sqlite3.Row) -> dict[str, Any]:
    bid = building["id"]
    view = structure.editor_view(conn, bid)
    return {"building_id": bid, "building_name": building["name"], "site_kind": v.setting("site.kind", bid), "revision": view["revision"],
            "can_edit": structure.may_edit(v, bid), "can_manage": v.holds(MANAGE, bid), "units": view["units"], "cards": view["cards"],
            "floors": [{"id": f["id"], "name": f["name"], "level": f["level"], "units": [_unit_view(u) for u in f["units"]]} for f in view["floors"]],
            "limits": {"per_floor": structure.PER_FLOOR_MAX, "add_floors": structure.ADD_FLOORS_MAX, "level_min": structure.LEVEL_MIN,
                       "level_max": structure.LEVEL_MAX, "label_max": LABEL_MAX, "import_bytes": importer.MAX_FILE_BYTES,
                       "import_rows": importer.MAX_ROWS}}


def _unit_row(conn: sqlite3.Connection, unit_id: str) -> dict[str, Any]:
    u = store.get_unit(conn, unit_id) or {}
    n = conn.execute("SELECT COUNT(*) FROM tenant_cards WHERE unit_id = ? AND removed_at IS NULL", (unit_id,)).fetchone()[0]
    return _unit_view({**u, "cards": n})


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
    from ..services.tenants.access import building_of_floor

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


class WizardIn(BaseModel):
    """The quick start: `per_floor` units on every floor, `exceptions` per floor (count and kind), floors to add to the tree,
    the numbering (`run` 1, 2, 3 ... / `floor` 21, 22 ... / `keep` the labels there are). `apply` false = the dry run; true needs the
    dry run's `revision` and `plan`."""
    model_config = ConfigDict(extra="forbid")
    apply: StrictBool = False
    revision: StrictStr | None = Field(default=None, max_length=64)
    plan: StrictStr | None = Field(default=None, max_length=64)
    per_floor: StrictInt
    default_kind: StrictStr = "apartment"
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
        spec = structure.WizardSpec.parse(raw)
        if not body.apply:
            return _plan_answer(conn, v, b, structure.wizard_plan(conn, building_id, spec), False)
        if not body.revision or not body.plan:
            raise FieldInvalid("revision" if not body.revision else "plan", "required")
        plan = structure.wizard_plan(conn, building_id, spec)
        if plan["totals"]["removed"] or plan["totals"]["floors_added"]:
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


# ---------------------------------------------------------------- units

class UnitIn(BaseModel):
    """A unit at the end of a floor; without `label` it takes the floor's last label with a letter (23 -> 23א)."""
    model_config = ConfigDict(extra="forbid")
    floor_id: StrictStr = Field(max_length=64)
    label: StrictStr | None = Field(default=None, max_length=200)
    kind: StrictStr = "apartment"
    entrance: StrictStr = Field(default="", max_length=200)


@router.post("/tenants/units", status_code=201, **wire(W.TenantsUnitAnswer))
def add_unit(request: Request, body: UnitIn, principal: Principal = Depends(current_principal),
             conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """TENANTS-STRUCT-2690: add one unit to a floor; its neighbours are never renumbered."""
    v = Viewer(conn, principal)
    b = _readable_floor(v, body.floor_id)
    _may_edit(v, principal, b["id"])
    try:
        u = structure.add_unit(conn, floor_id=body.floor_id, label=body.label, kind=body.kind, entrance=body.entrance, actor=_actor(request, principal))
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
    entrance: StrictStr | None = Field(default=None, max_length=200)
    sort_order: StrictInt | None = None
    floor_id: StrictStr | None = Field(default=None, max_length=64)


@router.patch("/tenants/units/{unit_id}", **wire(W.TenantsUnitAnswer))
def patch_unit(request: Request, unit_id: str, body: UnitPatch, principal: Principal = Depends(current_principal),
               conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """TENANTS-STRUCT-2690: rename a unit, change its kind, entrance, place or floor (same building); its cards and pairings stay."""
    v = Viewer(conn, principal)
    u = _readable_unit(v, unit_id)
    b = _building(v, u["building_id"])
    _may_edit(v, principal, u["building_id"])
    patch = {k: val for k, val in body.model_dump(exclude_unset=True).items() if k != "revision" and val is not None}
    try:
        store.update_unit(conn, unit_id, body.revision, patch, actor=_actor(request, principal))
    except FieldInvalid as e:
        raise _invalid(e) from e
    except store.TenantsError as e:
        raise _refusal(e) from e
    return {"unit": _unit_row(conn, unit_id), "structure": _editor(conn, v, b)}


@router.delete("/tenants/units/{unit_id}", **wire(W.TenantsUnitRemoved))
def remove_unit(request: Request, unit_id: str, revision: int = Query(..., ge=0), move_to: str | None = Query(None, max_length=64),
                principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """TENANTS-STRUCT-2690: remove a unit. One that holds cards is refused (409 tenants_unit_has_cards) unless `move_to` names another
    unit of the same building: every card moves there first, or nothing happens."""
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
    try:
        moved = structure.remove_unit(conn, unit_id, revision, move_to=move_to, actor=_actor(request, principal))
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
    _step_up_gate(request, conn, principal)
    try:
        survivor, moved = structure.merge(conn, unit_id, body.revision, into=body.into, into_revision=body.into_revision, label=body.label,
                                          actor=_actor(request, principal))
    except FieldInvalid as e:
        raise _invalid(e) from e
    except store.TenantsError as e:
        raise _refusal(e) from e
    return {"unit": _unit_row(conn, survivor["id"]), "moved": moved, "structure": _editor(conn, v, b)}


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
        if structure.copy_floor_plan(conn, b["id"], body.from_floor_id, body.to_floor_ids)["totals"]["removed"]:
            _step_up_gate(request, conn, principal)
        plan = structure.copy_floor_apply(conn, b["id"], body.from_floor_id, body.to_floor_ids, revision=body.revision, plan=body.plan,
                                          actor=_actor(request, principal))
    except FieldInvalid as e:
        raise _invalid(e) from e
    except store.TenantsError as e:
        raise _refusal(e) from e
    return _plan_answer(conn, v, b, plan, True)


# ---------------------------------------------------------------- the file import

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


def _can_apply(v: Viewer, building_id: str, needs: dict[str, bool]) -> bool:
    return (not needs["structure"] or structure.may_edit(v, building_id)) and (not needs["manage"] or v.holds(MANAGE, building_id))


@router.post("/tenants/import/preview", **wire(W.TenantsImportPreview))
def import_preview(gate: tuple[Viewer, sqlite3.Row] = Depends(_import_gate), data: bytes = Depends(_file_body),
                   floor_word: str = Query("קומה", max_length=importer.FLOOR_WORD_MAX)) -> dict[str, Any]:
    """TENANTS-STRUCT-2690: read a CSV or Excel file (the raw body) and answer what it will create and which rows are wrong. Nothing
    is stored; the plan is kept in memory for its author for a limited time. Numbers are masked."""
    v, b = gate
    try:
        out = importer.preview(v.conn, b["id"], b["name"], data, user_id=v.principal.user_id, floor_word=floor_word,
                               site_kind=v.setting("site.kind", b["id"]))
    except importer.ImportRefused as e:
        raise _import_refusal(e) from e
    except FieldInvalid as e:
        raise _invalid(e) from e
    out["can_apply"] = _can_apply(v, b["id"], out["needs"]) and out["totals"]["rows"] > out["totals"]["errors"]
    return out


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
