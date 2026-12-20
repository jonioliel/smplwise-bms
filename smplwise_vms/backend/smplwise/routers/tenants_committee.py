"""TENANTS-COMMITTEE-SCREEN-2740: the operator routes of the "committee and permissions" screen of Tenant Relations phase 1B (design
docs/changes/CR-TENANTS-1B-2740.md sections 4.1, 5.4 and 9). Logic: services/tenants/committee.py.

* GET    /tenants/committee                            the screen: the buildings, the shown building's live memberships with the phones
                                                        of each member's number, the counts, the committee settings (`manage`, `expose`
                                                        or `approve` on the building)
* POST   /tenants/committee/members                    enable a membership {building_id, card_id, capacity} (`tenants.committee.manage`;
                                                        the step-up hook)
* PATCH  /tenants/committee/members/{member_id}        suspend, resume, change the capacity {revision, state?, capacity?} (a resume or a
                                                        rise in rank: the step-up hook)
* DELETE /tenants/committee/members/{member_id}        end it (?revision=); its phone approvals are revoked with it
* POST   /tenants/committee/devices/{device_id}/approve  approve an active phone of the member card's number {member_id} (the step-up hook)
* POST   /tenants/committee/devices/{device_id}/revoke   revoke that approval {member_id}
* GET    /tenants/committee/activity                   "recently done": the building's committee rows, newest first, paged (`manage`)

THE STEP-UP (security review F5 F6; TENANTS-COMMITTEE-STEPUP-2740). The actions that open or widen a committee seat ask a fresh proof
while step-up applies to the caller (`security.step_up` on - off by default, owner answer Q2 = b - the channel covered, a method to prove
with): approving a phone, adding a member (with `committee.app_devices` = `any` an added member alone holds a seat), resuming a suspended
member and raising a member's rank (`RANK`: member < treasurer < chair - the treasurer approves payments too, review of F6 S1). Each calls
`step_up.guard` (action `tenants.committee.manage`) after its authorisation and its cheap refusals (a card that is not this building's or
already has a membership, a stale revision, an ended membership, a phone that is not an active phone of the member card's number:
answered first, so a 0-minute window's one-request proof is never spent on a request refused anyway - review of F6 S2, the phone
approval since the re-check, RS1) and before it writes; a refusal writes nothing and is audited (`auth.step_up.required`). What lowers or
keeps authority asks nothing: suspending, a step down, the same rank, a change that changes nothing (also approving a phone approved
already), ending, revoking a phone. Step-up off: nothing is asked, as before. The list of the routes that ask and of those that never
do is pinned by tests/test_tenants_committee_stepup_2740.py (review of F6 S3).

The committee settings change through PUT /tenants/settings (each key's owner decides; "stop committee mode in the building" writes
`committee.app` = off there). No route here reaches a door, a schedule or a device of the installation. The module's uniform 404 while
it is off comes first (ModuleFirstRoute: before the body is read). A building the caller may not read answers 404, never "forbidden";
a caller without the permission on a building he reads gets the audited 403."""
from __future__ import annotations

import sqlite3
from typing import Any, Literal

from fastapi import APIRouter, Depends, Query, Request
from pydantic import BaseModel, ConfigDict, StrictInt, StrictStr

from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn
from ..errors import ApiError
from ..rbac import INSTALLATION, Principal, require
from ..services import step_up
from ..services.tenants import activity, vocabulary
from ..services.tenants import committee as C
from ..services.tenants import settings_doc as sd
from ..services.tenants.access import Viewer, live_buildings
from ..services.tenants.model import COMMITTEE_APPROVE, COMMITTEE_EXPOSE, COMMITTEE_MANAGE, CONFIGURE, SYSTEM_CONFIGURE, VIEW
from ..wire import tenants_committee as W
from ..wire import wire
from ._common import rid as _rid
from .tenants import ModuleFirstRoute, _nf

router = APIRouter(route_class=ModuleFirstRoute)

COMMITTEE_PERMISSIONS: tuple[str, ...] = (COMMITTEE_MANAGE, COMMITTEE_EXPOSE, COMMITTEE_APPROVE)
_CODES = {"tenants_committee_member_exists": "exists", "tenants_committee_member_moved": "moved", "tenants_committee_member_ended": "ended"}


def _refusal(e: C.CommitteeError) -> ApiError:
    if e.status == 404:
        return _nf()
    return ApiError(e.status, e.code, C.text(_CODES.get(e.code, "not_found")))


def _actor(request: Request, principal: Principal) -> activity.Actor:
    return activity.user(principal, _rid(request))


def _can(v: Viewer, building_id: str) -> dict[str, bool]:
    return {"manage": v.holds(COMMITTEE_MANAGE, building_id), "expose": v.holds(COMMITTEE_EXPOSE, building_id),
            "approve": v.holds(COMMITTEE_APPROVE, building_id)}


def _screen_buildings(v: Viewer) -> list[sqlite3.Row]:
    return [b for b in live_buildings(v.conn) if any(_can(v, b["id"]).values())]


def _anywhere_or_403(v: Viewer, conn: sqlite3.Connection, principal: Principal) -> None:
    """A caller who holds none of the three permissions anywhere: the audited 403."""
    if not set(COMMITTEE_PERMISSIONS) & v.anywhere():
        require(conn, principal, COMMITTEE_MANAGE, INSTALLATION)


def _building(v: Viewer, building_id: str) -> str:
    """A live building the caller reads or holds a committee permission on (any other answers the uniform 404)."""
    live = {b["id"] for b in live_buildings(v.conn)}
    if building_id not in live or not (v.holds(VIEW, building_id) or any(_can(v, building_id).values())):
        raise _nf()
    return building_id


def _member_building(v: Viewer, member_id: str) -> tuple[dict[str, Any], str]:
    m = C.get_member(v.conn, member_id)
    if m is None:
        raise _nf()
    return m, _building(v, m["building_id"])


def _settings(conn: sqlite3.Connection, v: Viewer, building_id: str | None) -> list[dict[str, Any]]:
    doc = sd.read(conn)
    over = (doc["buildings"].get(building_id) or {}) if building_id else {}
    by_sys = v.holds_installation(SYSTEM_CONFIGURE)
    out = []
    for key in C.SCREEN_KEYS:
        spec = sd.SCHEMA[key]
        if spec.who == "sys":
            may = by_sys
        elif spec.per_building and building_id:
            may = v.holds(CONFIGURE, building_id)
        else:
            may = v.holds_installation(CONFIGURE)
        locked = key in C.LOCKED_KEYS
        row: dict[str, Any] = {"key": key, "value": sd.effective(conn, key, building_id, doc=doc), "default": spec.default, "type": spec.kind,
                               "who": spec.who, "per_building": spec.per_building, "overridden": bool(spec.per_building and key in over),
                               "may_change": bool(may and not locked), "locked": locked}
        if spec.choices:
            row["choices"] = list(spec.choices)
        if spec.kind == "int":
            row["min"], row["max"] = spec.lo, spec.hi
        out.append(row)
    return out


@router.get("/tenants/committee", **wire(W.TenantCommitteeView))
def committee_view(building_id: str | None = Query(None, max_length=64), principal: Principal = Depends(current_principal_ro),
                   conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The "committee and permissions" screen of one building (the first one the caller may open when none is named)."""
    v = Viewer(conn, principal)
    _anywhere_or_403(v, conn, principal)
    buildings = _screen_buildings(v)
    ids = [b["id"] for b in buildings]
    if building_id is not None and building_id not in ids:
        raise _nf()
    shown = building_id or (ids[0] if ids else None)
    listed = C.members(conn, shown) if shown else []
    return {"buildings": [{"id": b["id"], "name": b["name"], "site_name": b["site_name"], "kind": vocabulary.site_kind(conn, b["id"], doc=v.doc),
                           "can": _can(v, b["id"])} for b in buildings],
            "building_id": shown, "kind": vocabulary.site_kind(conn, shown, doc=v.doc),
            "can": _can(v, shown) if shown else {"manage": False, "expose": False, "approve": False},
            "members": listed, "counts": C.counts(listed), "settings": _settings(conn, v, shown), "settings_revision": int(v.doc["revision"])}


class MemberIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    building_id: StrictStr
    card_id: StrictStr
    capacity: Literal["chair", "treasurer", "member"]


class MemberPatch(BaseModel):
    model_config = ConfigDict(extra="forbid")
    revision: StrictInt
    state: Literal["active", "suspended"] | None = None
    capacity: Literal["chair", "treasurer", "member"] | None = None


class DeviceIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    member_id: StrictStr


# The capacities by rank: member < treasurer < chair (what C.capacity_can implies - a treasurer never holds more than a chair, a member
# never more than a treasurer). Every rise asks the step-up (review of F6, S1: the treasurer approves payments); a step down never does.
RANK: dict[str, int] = {"member": 0, "treasurer": 1, "chair": 2}


def _widens(m: dict[str, Any], body: MemberPatch) -> bool:
    """Does this change open or widen a committee seat - a suspended membership resumed, or a live one raised in rank? Judged on the row
    as this request's write transaction reads it (BEGIN IMMEDIATE: the change below sees the same row; a stale revision and an ended
    membership were already refused by C.check_live)."""
    if m["state"] == "ended":
        return False
    return (body.state == "active" and m["state"] == "suspended") or (body.capacity is not None and RANK[body.capacity] > RANK[m["capacity"]])


@router.post("/tenants/committee/members", status_code=201, **wire(W.TenantCommitteeMemberAnswer))
def add_member(request: Request, body: MemberIn, principal: Principal = Depends(current_principal),
               conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Enable a committee membership for a live card of the building (one live membership per card; the step-up hook, when it is on)."""
    v = Viewer(conn, principal)
    building = _building(v, body.building_id)
    require(conn, principal, COMMITTEE_MANAGE, ("building", building))
    try:
        C.check_add(conn, building, body.card_id)  # review of F6, S2: the cheap refusals before the gate (a one-request proof is kept)
    except C.CommitteeError as e:
        raise _refusal(e) from e
    step_up.guard(conn, request, principal, COMMITTEE_MANAGE)  # review F6: with `committee.app_devices` = `any` this alone opens a seat
    try:
        return {"member": C.add(conn, building_id=building, card_id=body.card_id, capacity=body.capacity, actor=_actor(request, principal))}
    except C.CommitteeError as e:
        raise _refusal(e) from e


@router.patch("/tenants/committee/members/{member_id}", **wire(W.TenantCommitteeMemberAnswer))
def change_member(request: Request, member_id: str, body: MemberPatch, principal: Principal = Depends(current_principal),
                  conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Suspend, resume or change the capacity of a live membership (the row's revision; a resume or a rise in rank: the step-up hook)."""
    v = Viewer(conn, principal)
    m, building = _member_building(v, member_id)
    require(conn, principal, COMMITTEE_MANAGE, ("building", building))
    try:
        m = C.check_live(conn, member_id, body.revision)  # review of F6, S2: ended / stale answer before the gate
    except C.CommitteeError as e:
        raise _refusal(e) from e
    if _widens(m, body):
        step_up.guard(conn, request, principal, COMMITTEE_MANAGE)
    try:
        return {"member": C.change(conn, member_id, body.revision, actor=_actor(request, principal), state=body.state, capacity=body.capacity)}
    except C.CommitteeError as e:
        raise _refusal(e) from e


@router.delete("/tenants/committee/members/{member_id}", **wire(W.TenantCommitteeMemberAnswer))
def end_member(request: Request, member_id: str, revision: int = Query(..., ge=0), principal: Principal = Depends(current_principal),
               conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """End a membership; its phone approvals are revoked with it. The card stays; the history stays in "recently done"."""
    v = Viewer(conn, principal)
    _m, building = _member_building(v, member_id)
    require(conn, principal, COMMITTEE_MANAGE, ("building", building))
    try:
        return {"member": C.end(conn, member_id, revision, actor=_actor(request, principal))}
    except C.CommitteeError as e:
        raise _refusal(e) from e


@router.post("/tenants/committee/devices/{device_id}/approve", **wire(W.TenantCommitteeMemberAnswer))
def approve_device(request: Request, device_id: str, body: DeviceIn, principal: Principal = Depends(current_principal),
                   conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Approve an active paired phone of the member card's own number for committee mode (the step-up hook, when it is on)."""
    v = Viewer(conn, principal)
    _m, building = _member_building(v, body.member_id)
    require(conn, principal, COMMITTEE_MANAGE, ("building", building))
    try:
        approved = C.check_approve(conn, body.member_id, device_id)  # re-check of F6, RS1: the cheap refusals before the gate
    except C.CommitteeError as e:
        raise _refusal(e) from e
    if not approved:  # a phone approved already: approving it again writes nothing (as a change that changes nothing) and asks nothing
        step_up.guard(conn, request, principal, COMMITTEE_MANAGE)
    try:
        return {"member": C.approve_device(conn, body.member_id, device_id, actor=_actor(request, principal))}
    except C.CommitteeError as e:
        raise _refusal(e) from e


@router.post("/tenants/committee/devices/{device_id}/revoke", **wire(W.TenantCommitteeMemberAnswer))
def revoke_device(request: Request, device_id: str, body: DeviceIn, principal: Principal = Depends(current_principal),
                  conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Revoke a phone's approval for committee mode (the phone stays paired for the residents' app)."""
    v = Viewer(conn, principal)
    _m, building = _member_building(v, body.member_id)
    require(conn, principal, COMMITTEE_MANAGE, ("building", building))
    try:
        return {"member": C.revoke_device(conn, body.member_id, device_id, actor=_actor(request, principal))}
    except C.CommitteeError as e:
        raise _refusal(e) from e


@router.get("/tenants/committee/activity", **wire(W.TenantCommitteeActivity))
def committee_activity(building_id: str = Query(..., max_length=64), offset: int = Query(0, ge=0, le=100000),
                       limit: int = Query(10, ge=1, le=C.ACTIVITY_PAGE_MAX), principal: Principal = Depends(current_principal_ro),
                       conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """"Recently done": the building's committee rows, newest first (content-free; who acted and the card's name). `manage` only."""
    v = Viewer(conn, principal)
    building = _building(v, building_id)
    require(conn, principal, COMMITTEE_MANAGE, ("building", building))
    return C.activity_page(conn, building, offset, limit)
