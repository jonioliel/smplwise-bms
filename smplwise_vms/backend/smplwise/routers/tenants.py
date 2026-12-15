"""TENANTS-CORE-2690: the operator routes of the Tenant Relations core (design docs/changes/CR-TENANTS-2690.md sections 5.1, 6, 7, 8.1).

* `open_router` answers while the module is off: GET/PUT /tenants/settings (the switch is turned on there). Reading needs
  `tenants.configure` somewhere or `system.configure` at the installation; changing a key needs its owner's permission
  (services/tenants/settings_doc.py: management keys `tenants.configure`, system keys and the switches `system.configure`; a
  building's override `tenants.configure` on that building). Every change is audited with "from -> to" per key.
* `router`: the uniform 404 while the module is off, before any permission check (a router dependency, so even a bad body answers
  404). Then every row is judged on its BUILDING: a row of a building the caller may not read (`tenants.view`) answers 404; a write
  without `tenants.manage` on a building the caller reads answers the audited 403.
* Row STRUCT adds the structure's write routes (wizard, unit edits, merge, copy, import) on its own router; this file serves the
  read-only building picture that the residents' list and the structure screen share.

A list never carries a full number; the number leaves only through POST .../phone/reveal, after its activity and audit rows are
committed (a side write), so a failure to log answers 500 without the number."""
from __future__ import annotations

import sqlite3
from typing import Any

from fastapi import APIRouter, Depends, Query, Request
from pydantic import BaseModel, ConfigDict, StrictInt, StrictStr

from ..audit import audit
from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn
from ..errors import ApiError, field_error, not_found
from ..rbac import INSTALLATION, Principal, require
from ..services.tenants import activity, store
from ..services.tenants import settings_doc as sd
from ..services.tenants import vocabulary  # TENANTS-BOARD-2690: the one reader of the site kind (the screens' words)
from ..services.tenants.access import Viewer, live_buildings
from ..services.tenants.model import CONFIGURE, MANAGE, SYSTEM_CONFIGURE, VIEW, FieldInvalid, display_phone, mask_phone
from ..services.tenants.registry import device_counts
from ..services.tenants.text import msg
from ..wire import tenants as W
from ..wire import wire
from ._common import rid as _rid

ERRORS: dict[str, tuple[int, str]] = {
    "tenants_settings_moved": (409, "settings_moved"), "tenants_card_moved": (409, "card_moved"), "tenants_unit_moved": (409, "unit_moved"),
    "tenants_phone_taken": (409, "phone_taken"), "tenants_phone_limit": (409, "phone_limit"), "tenants_label_taken": (409, "label_taken"),
    "tenants_unit_has_cards": (409, "unit_has_cards"), "tenants_no_phone": (409, "no_phone"),
}


def module_gate(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> None:
    """Off = the uniform 404 for every signed-in caller, before any permission check and before the body is read (an untrusted
    caller is refused by the identity check first, as on every route: 401)."""
    if not sd.module_on(conn):
        raise not_found(msg("not_found"))


open_router = APIRouter()
router = APIRouter(dependencies=[Depends(module_gate)])


def _nf() -> ApiError:
    return not_found(msg("not_found"))


def _refusal(e: store.TenantsError) -> ApiError:
    if e.status == 404:
        return _nf()
    if e.code in ERRORS:
        status, name = ERRORS[e.code]
        return ApiError(status, e.code, msg(name), details=e.details)
    return field_error(msg("invalid"), [e.details["field"]] if e.details.get("field") else [])


def _invalid(e: FieldInvalid) -> ApiError:
    return field_error(msg("invalid"), [e.field], problems=[{"field": e.field, "code": e.code}])


# ---------------------------------------------------------------- views

def _unit_view(u: dict[str, Any], cards: int) -> dict[str, Any]:
    state = "vacant" if u["kind"] == "vacant" else ("occupied" if cards else "empty")
    return {"id": u["id"], "floor_id": u["floor_id"], "label": u["label"], "kind": u["kind"], "entrance": u["entrance"], "sort_order": u["sort_order"],
            "cards": cards, "state": state, "revision": u["revision"]}


def _card_view(v: Viewer, c: dict[str, Any], devices: int) -> dict[str, Any]:
    sees = bool(c["phone"]) and v.sees_phones(c["building_id"])
    state = "paired" if devices > 0 else ("link_sent" if c["link_sent_at"] else "none")
    return {"id": c["id"], "unit_id": c["unit_id"], "name": c["name"], "role": c["role"], "phone_masked": mask_phone(c["phone"]) if sees else None,
            "wa_consent": c["wa_consent"], "app": {"state": state, "link_sent_at": c["link_sent_at"], "devices": devices},
            "lives_from": c["lives_from"], "lives_until": c["lives_until"], "lang": c["lang"], "revision": c["revision"]}


def _card_detail(request: Request, v: Viewer, c: dict[str, Any]) -> dict[str, Any]:
    conn = v.conn
    out = _card_view(v, c, device_counts(conn, [c["id"]])[c["id"]])
    out.update(building_id=c["building_id"], floor_id=c["floor_id"], phone_confirmed=c["phone_confirmed_at"] is not None,
               wa_consent_via=c["wa_consent_via"], marketing_consent=c["marketing_consent"], link_sent_count=c["link_sent_count"],
               created_at=c["created_at"], updated_at=c["updated_at"])
    if v.holds(MANAGE, c["building_id"]):
        out["note"] = c["note"]
    if c["phone"] and v.setting("privacy.phones_masked", c["building_id"]) == "shown" and v.sees_phones(c["building_id"]):
        _log_reveal(request, v.principal, c)
        out["phone_shown"] = display_phone(c["phone"])
    return out


def _log_reveal(request: Request, principal: Principal, c: dict[str, Any]) -> None:
    """The activity row (sensitive) and its audit mirror, committed before the number leaves."""
    with request.app.state.db.write_aside(label="tenants.reveal.phone") as w:
        activity.record(w, action="reveal.phone", actor=activity.user(principal, _rid(request)), card_id=c["id"], unit_id=c["unit_id"],
                        building_id=c["building_id"])


# ---------------------------------------------------------------- lookups (404 outside the caller's buildings)

def _readable_card(v: Viewer, card_id: str) -> dict[str, Any]:
    c = store.get_card(v.conn, card_id)
    if c is None or not v.holds(VIEW, c["building_id"]):
        raise _nf()
    return c


def _readable_unit(v: Viewer, unit_id: str) -> dict[str, Any]:
    u = store.get_unit(v.conn, unit_id)
    if u is None or not v.holds(VIEW, u["building_id"]):
        raise _nf()
    return u


# ---------------------------------------------------------------- settings (answer while the module is off)

def _may_read_settings(conn: sqlite3.Connection, principal: Principal, v: Viewer) -> None:
    if CONFIGURE in v.anywhere() or v.holds_installation(SYSTEM_CONFIGURE):
        return
    require(conn, principal, CONFIGURE, INSTALLATION)  # the audited 403


def _settings_building_seen(v: Viewer, building_id: str) -> bool:
    """A building whose overrides the caller may name: one he reads or configures (any other answers the uniform 404)."""
    return v.holds(VIEW, building_id) or v.holds(CONFIGURE, building_id)


def _settings_view(conn: sqlite3.Connection, v: Viewer) -> dict[str, Any]:
    doc = sd.read(conn)
    can = v.may_configure()
    buildings = doc["buildings"]
    if not can["sys"]:
        buildings = {b: o for b, o in buildings.items() if b in set(can["mgmt_buildings"])}
    mine = set(can["mgmt_buildings"])
    places = [{"id": b["id"], "name": b["name"], "site_name": b["site_name"]} for b in live_buildings(conn) if can["sys"] or b["id"] in mine]
    return {"revision": doc["revision"], "switches": sd.switches(conn), "values": doc["values"], "buildings": buildings, "schema": sd.schema_rows(),
            "can": can, "places": places}


@open_router.get("/tenants/settings", **wire(W.TenantsSettings))
def get_settings(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """TENANTS-CORE-2690: the module's settings, overrides, switches and schema (CR section 6)."""
    v = Viewer(conn, principal)
    _may_read_settings(conn, principal, v)
    return _settings_view(conn, v)


class SettingsIn(BaseModel):
    """A change: `revision` from the last read; `switches`, `values` and `buildings` ({building: {key: value or null = back to the
    installation value}}) each optional."""
    model_config = ConfigDict(extra="forbid")
    revision: StrictInt
    switches: dict[str, Any] | None = None
    values: dict[str, Any] | None = None
    buildings: dict[str, dict[str, Any]] | None = None


@open_router.put("/tenants/settings", **wire(W.TenantsSettings))
def put_settings(request: Request, body: SettingsIn, principal: Principal = Depends(current_principal),
                 conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """TENANTS-CORE-2690: change the module's settings, a building's overrides or the switches (audited per key).

    Order: may read settings (audited 403) -> the revision (409) -> a building the caller may not see (404) -> unknown or
    not-per-building keys (422) -> each key's owner (audited 403) -> the values (422) -> write and audit."""
    v = Viewer(conn, principal)
    _may_read_settings(conn, principal, v)
    if body.revision != sd.read(conn)["revision"]:
        raise ApiError(409, "tenants_settings_moved", msg("settings_moved"))
    live = {b["id"] for b in live_buildings(conn)}
    for bid in body.buildings or {}:
        if bid not in live or not _settings_building_seen(v, bid):
            raise _nf()
    for key in body.values or {}:
        if key not in sd.SCHEMA:
            raise field_error(msg("invalid"), [f"values.{key}"], problems=[{"field": f"values.{key}", "code": "unknown"}])
    for bid, over in (body.buildings or {}).items():
        for key in over:
            spec = sd.SCHEMA.get(key)
            if spec is None or not spec.per_building:
                field = f"buildings.{bid}.{key}"
                raise field_error(msg("invalid"), [field], problems=[{"field": field, "code": "unknown" if spec is None else "not_per_building"}])
    for name in body.switches or {}:
        if name not in sd.SWITCH_KEYS:
            raise field_error(msg("invalid"), [f"switches.{name}"], problems=[{"field": f"switches.{name}", "code": "unknown"}])
    # each key's owner, through require() (audited 403; a gated settings change also asks the step-up, services/step_up.on_grant)
    overrides = body.buildings or {}
    if body.switches or any(sd.SCHEMA[k].who == "sys" for k in body.values or {}) or any(sd.SCHEMA[k].who == "sys" for o in overrides.values() for k in o):
        require(conn, principal, SYSTEM_CONFIGURE, INSTALLATION)
    if any(sd.SCHEMA[k].who != "sys" for k in body.values or {}):
        require(conn, principal, CONFIGURE, INSTALLATION)
    for bid in [b for b, o in overrides.items() if any(sd.SCHEMA[k].who != "sys" for k in o)]:
        require(conn, principal, CONFIGURE, ("building", bid))
    try:
        doc, changes, sw_changes = sd.plan(conn, values=body.values, buildings=body.buildings, switch_values=body.switches)
    except sd.SettingsInvalid as e:
        raise field_error(msg("invalid"), [e.key], problems=[{"field": e.key, "code": e.code}]) from e
    if changes:
        sd.write(conn, doc, sw_changes)
        audit(conn, actor=principal, action="tenants.settings", decision="allowed", resource_type="tenants_settings", resource_id="*",
              request_id=_rid(request), details={"changes": changes})
    return _settings_view(conn, Viewer(conn, principal))


# ---------------------------------------------------------------- summary and the building picture

@router.get("/tenants/summary", **wire(W.TenantsSummary))
def summary(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """TENANTS-CORE-2690: the buildings this caller may read, their counts, and the caller's tenants permissions anywhere.

    The permissions decide the category's tabs. A caller without `tenants.view` gets an empty list, never a refusal (the category
    stays for the notice board)."""
    v = Viewer(conn, principal)
    counts = store.counts(conn)
    out = []
    for b in v.buildings_with(VIEW):
        n = counts.get(b["id"], {"floors": 0, "units": 0, "cards": 0})
        out.append({"id": b["id"], "name": b["name"], "site_id": b["site_id"], "site_name": b["site_name"], "kind": vocabulary.site_kind(conn, b["id"], doc=v.doc),
                    "floors": n["floors"], "units": n["units"], "cards": n["cards"], "committee": v.holds("tenants.committee", b["id"]),
                    "can_manage": v.holds(MANAGE, b["id"]), "sees_phones": v.sees_phones(b["id"])})
    return {"kind": vocabulary.site_kind(conn, doc=v.doc), "buildings": out, "can": v.can_anywhere()}


@router.get("/tenants/buildings/{building_id}/structure", **wire(W.TenantsStructure))
def structure(building_id: str, principal: Principal = Depends(current_principal_ro),
              conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """TENANTS-CORE-2690: the building picture - floors from the tree, their units and live card counts (read-only; row STRUCT edits)."""
    v = Viewer(conn, principal)
    if building_id not in {b["id"] for b in live_buildings(conn)} or not v.holds(VIEW, building_id):
        raise _nf()
    s = store.structure(conn, building_id)
    return {"building_id": building_id, "revision": s["revision"],
            "floors": [{"id": f["id"], "name": f["name"], "level": f["level"], "units": [_unit_view(u, u["cards"]) for u in f["units"]]} for f in s["floors"]]}


# ---------------------------------------------------------------- cards

@router.get("/tenants/units/{unit_id}/cards", **wire(W.TenantCardList))
def unit_cards(unit_id: str, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """TENANTS-CORE-2690: one unit and its live cards (masked numbers)."""
    v = Viewer(conn, principal)
    u = _readable_unit(v, unit_id)
    cards = store.cards_of_unit(conn, unit_id)
    devices = device_counts(conn, [c["id"] for c in cards])
    return {"unit": _unit_view(u, len(cards)), "cards": [_card_view(v, c, devices[c["id"]]) for c in cards]}


class CardFields(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: StrictStr | None = None
    role: StrictStr | None = None
    phone: StrictStr | None = None
    lang: StrictStr | None = None
    lives_from: StrictStr | None = None
    lives_until: StrictStr | None = None
    note: StrictStr | None = None
    wa_consent: StrictStr | None = None
    marketing_consent: StrictStr | None = None


class CardIn(CardFields):
    unit_id: StrictStr


class CardPatch(CardFields):
    revision: StrictInt


class CardMove(BaseModel):
    model_config = ConfigDict(extra="forbid")
    revision: StrictInt
    unit_id: StrictStr


def _fields(body: BaseModel, *drop: str) -> dict[str, Any]:
    return {k: v for k, v in body.model_dump(exclude_unset=True).items() if k not in drop}


@router.post("/tenants/cards", status_code=201, **wire(W.TenantCardAnswer))
def create_card(request: Request, body: CardIn, principal: Principal = Depends(current_principal),
                conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """TENANTS-CORE-2690: a new resident card in a unit (`tenants.manage` on the unit's building)."""
    v = Viewer(conn, principal)
    u = _readable_unit(v, body.unit_id)
    require(conn, principal, MANAGE, ("building", u["building_id"]))
    try:
        c = store.create_card(conn, unit_id=u["id"], fields=_fields(body, "unit_id"), actor=activity.user(principal, _rid(request)))
    except FieldInvalid as e:
        raise _invalid(e) from e
    except store.TenantsError as e:
        raise _refusal(e) from e
    return {"card": _card_detail(request, v, c)}


@router.get("/tenants/cards/{card_id}", **wire(W.TenantCardAnswer))
def get_card(request: Request, card_id: str, principal: Principal = Depends(current_principal_ro),
             conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """TENANTS-CORE-2690: one card in full (the note for a manager; the number only when the setting shows numbers, logged)."""
    v = Viewer(conn, principal)
    return {"card": _card_detail(request, v, _readable_card(v, card_id))}


@router.patch("/tenants/cards/{card_id}", **wire(W.TenantCardAnswer))
def patch_card(request: Request, card_id: str, body: CardPatch, principal: Principal = Depends(current_principal),
               conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """TENANTS-CORE-2690: edit a card. A new number clears "number confirmed" and the WhatsApp consent and ends the card's pairings."""
    v = Viewer(conn, principal)
    c = _readable_card(v, card_id)
    require(conn, principal, MANAGE, ("building", c["building_id"]))
    try:
        after = store.update_card(conn, card_id, body.revision, _fields(body, "revision"), actor=activity.user(principal, _rid(request)))
    except FieldInvalid as e:
        raise _invalid(e) from e
    except store.TenantsError as e:
        raise _refusal(e) from e
    return {"card": _card_detail(request, v, after)}


@router.post("/tenants/cards/{card_id}/move", **wire(W.TenantCardAnswer))
def move_card(request: Request, card_id: str, body: CardMove, principal: Principal = Depends(current_principal),
              conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """TENANTS-CORE-2690: move a card to another unit (`tenants.manage` on both buildings; the target's number rules apply)."""
    v = Viewer(conn, principal)
    c = _readable_card(v, card_id)
    target = _readable_unit(v, body.unit_id)
    require(conn, principal, MANAGE, ("building", c["building_id"]))
    if target["building_id"] != c["building_id"]:
        require(conn, principal, MANAGE, ("building", target["building_id"]))
    try:
        after = store.move_card(conn, card_id, body.revision, target["id"], actor=activity.user(principal, _rid(request)))
    except store.TenantsError as e:
        raise _refusal(e) from e
    return {"card": _card_detail(request, v, after)}


@router.delete("/tenants/cards/{card_id}", **wire(W.TenantCardRemoved))
def remove_card(request: Request, card_id: str, revision: int = Query(..., ge=0), principal: Principal = Depends(current_principal),
                conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """TENANTS-CORE-2690: remove a card - a "former resident" tombstone until row PRIVACY's purge; its pairings end."""
    v = Viewer(conn, principal)
    c = _readable_card(v, card_id)
    require(conn, principal, MANAGE, ("building", c["building_id"]))
    try:
        store.remove_card(conn, card_id, revision, actor=activity.user(principal, _rid(request)))
    except store.TenantsError as e:
        raise _refusal(e) from e
    return {"ok": True, "id": card_id}


@router.post("/tenants/cards/{card_id}/phone/reveal", **wire(W.TenantPhoneReveal))
def reveal_phone(request: Request, card_id: str, principal: Principal = Depends(current_principal_ro),
                 conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """TENANTS-CORE-2690: show one resident's phone number (logged and audited before it leaves).

    A committee holder whose building hides numbers gets 404 (the category is taken away); anyone else needs `tenants.phones` on the
    building (audited 403). The activity row and its audit mirror are committed first."""
    v = Viewer(conn, principal)
    c = _readable_card(v, card_id)
    if not v.sees_phones(c["building_id"]):
        if v.holds("tenants.committee", c["building_id"]):
            raise _nf()
        require(conn, principal, "tenants.phones", ("building", c["building_id"]))
    if not c["phone"]:
        raise ApiError(409, "tenants_no_phone", msg("no_phone"))
    _log_reveal(request, principal, c)
    return {"phone": c["phone"], "display": display_phone(c["phone"]) or c["phone"]}
