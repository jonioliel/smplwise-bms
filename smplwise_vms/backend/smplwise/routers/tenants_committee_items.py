"""TENANTS-COMMITTEE-SCHEDULES-2740: the operator routes of the committee's schedule values (design docs/changes/CR-TENANTS-1B-2740.md
section 5.5; change note docs/changes/TENANTS-COMMITTEE-SCHEDULES-2740.md). Logic: services/committee_schedules.py.

* GET    /tenants/committee/items?building_id=             the building's live items with their last request (`expose` or `approve`)
* GET    /tenants/committee/items/candidates?building_id=  the schedules this administrator may expose, with the values each offers
* POST   /tenants/committee/items/preview                  what an exposure would be (the current value, needs a manager or not)
* POST   /tenants/committee/items                          expose one value {building_id, schedule_id, slot_index, field, min, max, step,
                                                            name_he, name_en?, base_revision, relay_ack?} (201); `relay_ack: true` is
                                                            required for a schedule with a relay (else 422 tenants_committee_relay_ack)
* PATCH  /tenants/committee/items/{item_id}                the bound, the names, pause / resume {revision, min?, max?, step?, name_he?,
                                                            name_en?, paused?, relay_ack?}; a wider bound of a schedule with a relay
                                                            needs `relay_ack: true` (else 422 tenants_committee_relay_ack)
* DELETE /tenants/committee/items/{item_id}?revision=      withdraw the item (its open requests are closed with it)
* GET    /tenants/committee/changes?building_id=&state=    the building's requests, newest first, paged (`expose` or `approve`)
* POST   /tenants/committee/changes/{change_id}/approve    a manager approves a waiting request {confirm_lowering?} - carried out now on his
                                                            rights and request
* POST   /tenants/committee/changes/{change_id}/decline    a closed reason {reason}
* POST   /tenants/committee/changes/{change_id}/undo       a manager reverses an applied change on his own rights {confirm_lowering?}

Exposing needs `tenants.committee.expose` on the building AND the schedule rights over every device of the schedule (`schedule.manage`,
`schedule.sensitive` for a sensitive one, the control rights); approving, declining and undoing need `tenants.committee.approve` - and,
to carry a change out, the same schedule rights. The module's uniform 404 while it is off comes first (ModuleFirstRoute); a building the
caller may not read answers 404."""
from __future__ import annotations

import re
import sqlite3
from typing import Any, Literal

from fastapi import APIRouter, Depends, Query, Request
from pydantic import BaseModel, ConfigDict, Field, StrictBool, StrictInt, StrictStr, field_validator

from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn, settings_of
from ..errors import ApiError
from ..rbac import Principal, require
from ..services import committee_schedules as S
from ..services import schedules as store
from ..services import step_up
from ..services.tenants import activity
from ..services.tenants import committee_items as I
from ..services.tenants.access import Viewer, live_buildings
from ..services.tenants.model import COMMITTEE_APPROVE, COMMITTEE_EXPOSE, VIEW
from ..wire import tenants_committee_items as W
from ..wire import wire
from ._common import rid as _rid
from .tenants import ModuleFirstRoute, _nf

router = APIRouter(route_class=ModuleFirstRoute)

CHANGES_PAGE = 50
_TEXTS = {
    "tenants_committee_class_forbidden": ("אי אפשר לחשוף לוועד תזמון של אזעקה, צופר או מנעול.",
                                          "A schedule of an alarm, a siren or a lock cannot be exposed to the committee."),
    "tenants_committee_not_understood": ("התזמון כולל תוכן שהמערכת אינה מבינה במלואו (סקריפט, סצנה או שדות לא מוכרים), ולכן אי אפשר לחשוף אותו לוועד.",
                                         "The schedule holds content the system does not fully understand (a script, a scene or unknown fields)."),
    "tenants_committee_not_a_clock_time": ("במשבצת הזו אין שעה קבועה לחשיפה (שעת שקיעה או זריחה, או פעולה בנקודת זמן בלי סיום).",
                                           "This slot has no fixed clock value to expose (a sun time, or a point action without a stop)."),
    "tenants_committee_bound": ("הטווח אינו תקין: הוא חייב לכלול את הערך הנוכחי בצעד שנבחר, ולא לחפוף למשבצת אחרת.",
                                "The bound must hold the current value on its step and never cross another slot."),
    "tenants_committee_item_exists": ("ערך מהתזמון הזה כבר חשוף לוועד. אפשר לחשוף ערך אחד בלבד מכל תזמון.",
                                      "A value of this schedule is already exposed; one per schedule."),
    "tenants_committee_item_moved": ("הערך שונה בינתיים. טענו מחדש ונסו שוב.", "The item changed meanwhile; reload."),
    "tenants_committee_item_stopped": ("הערך עצור וצריך חשיפה מחדש.", "The item is stopped and needs a new exposure."),
    "tenants_committee_change_in_flight": ("שינוי של הערך מתבצע עכשיו. נסו שוב בעוד רגע.", "A change of the item is being carried out."),
    "tenants_committee_change_not_waiting": ("הבקשה כבר אינה ממתינה לאישור.", "The request is no longer waiting for approval."),
    "tenants_committee_no_undo": ("אי אפשר לבטל את השינוי הזה: הוא אינו השינוי האחרון שבוצע, או שהערך השתנה מאז.",
                                  "This change cannot be undone: it is not the last applied one, or the value moved since."),
    "tenants_committee_not_possible": ("אי אפשר לבצע את הפעולה כרגע: התזמון או הערך השתנו.", "Not possible now: the schedule or the value changed."),
    "tenants_committee_relay_ack": ("התזמון מפעיל ממסר. צריך לאשר שבדקתם מה מחובר לממסר, ושאין בו מנעול, צופר או שער.",
                                    "The schedule drives a relay: confirm that you checked what is wired to it (no lock, siren or gate)."),
}


def _refused(e: S.Refused) -> ApiError:
    he, en = _TEXTS.get(e.code, ("הפעולה נדחתה.", "Refused."))
    return ApiError(e.status, e.code, he, details={**e.details, "message_en": en})


def _actor(request: Request, principal: Principal) -> activity.Actor:
    return activity.user(principal, _rid(request))


def _bind(request: Request) -> None:
    """The schedules mirror needs the app's settings for a write that may run in the background (the executor)."""
    store.MIRROR.bind(request.app.state.db, settings_of(request))


def _building(v: Viewer, building_id: str) -> str:
    live = {b["id"] for b in live_buildings(v.conn)}
    if building_id not in live or not (v.holds(VIEW, building_id) or v.holds(COMMITTEE_EXPOSE, building_id) or v.holds(COMMITTEE_APPROVE, building_id)):
        raise _nf()
    return building_id


def _any_of(v: Viewer, conn: sqlite3.Connection, principal: Principal, building_id: str) -> None:
    """`expose` or `approve` on the building, else the audited 403."""
    if not (v.holds(COMMITTEE_EXPOSE, building_id) or v.holds(COMMITTEE_APPROVE, building_id)):
        require(conn, principal, COMMITTEE_APPROVE, ("building", building_id))


def _item(v: Viewer, item_id: str) -> dict[str, Any]:
    it = I.get_item(v.conn, item_id)
    if it is None or it["state"] == "withdrawn":
        raise _nf()
    _building(v, it["building_id"])
    return it


def _change(v: Viewer, change_id: str) -> dict[str, Any]:
    ch = I.get_change(v.conn, change_id)
    if ch is None:
        raise _nf()
    _building(v, ch["building_id"])
    return ch


@router.get("/tenants/committee/items", **wire(W.TenantCommitteeItems))
def list_items(building_id: str = Query(..., max_length=64), principal: Principal = Depends(current_principal_ro),
               conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    v = Viewer(conn, principal)
    building = _building(v, building_id)
    _any_of(v, conn, principal, building)
    names = S.schedule_names(conn)
    return {"building_id": building, "items": [S.item_view(conn, it, names) for it in I.items(conn, building)],
            "can": {"expose": v.holds(COMMITTEE_EXPOSE, building), "approve": v.holds(COMMITTEE_APPROVE, building)}}


@router.get("/tenants/committee/items/candidates", **wire(W.TenantCommitteeCandidates))
def list_candidates(building_id: str = Query(..., max_length=64), principal: Principal = Depends(current_principal_ro),
                    conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    v = Viewer(conn, principal)
    building = _building(v, building_id)
    require(conn, principal, COMMITTEE_EXPOSE, ("building", building))
    return {"candidates": S.candidates(conn, principal)}


class PreviewIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    building_id: StrictStr
    schedule_id: StrictStr = Field(max_length=64)
    slot_index: StrictInt = Field(ge=0, le=50)
    field: Literal["start", "stop", "duration"]
    min: StrictInt = Field(ge=0, le=1440)
    max: StrictInt = Field(ge=0, le=1440)
    step: StrictInt = Field(ge=1, le=60)  # the closed steps (committee_items.STEPS) are judged with the bound: one answer for both


# TENANTS-COMMITTEE-SCHEDULES-UI-2750 (security review R5): a name reaches the committee's phones as it is written, so it is trimmed, the
# Hebrew one is never empty, and neither holds a control character (C0, DEL, C1) or a direction embedding, override or isolate
# (U+202A-202E, U+2066-2069) - one could make a name read as something else. A refusal is the 422 `validation` of every body.
_NAME_REFUSED = re.compile(r"[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]")


def _name(v: str, *, required: bool) -> str:
    out = v.strip()
    if _NAME_REFUSED.search(out):
        raise ValueError("a name holds no control character and no direction mark")
    if required and not out:
        raise ValueError("the name is empty")
    return out


class ExposeIn(PreviewIn):
    # row RELAY-ACK-2750 (review R6): the administrator confirms that nothing dangerous is wired to the schedule's relay; required (true)
    # for a schedule with a relay, recorded in the exposure's log row; ignored for any other schedule
    relay_ack: StrictBool = False
    name_he: StrictStr = Field(min_length=1, max_length=I.NAME_MAX)
    name_en: StrictStr = Field("", max_length=I.NAME_MAX)
    base_revision: StrictStr = Field(max_length=64)

    @field_validator("name_he")
    @classmethod
    def _name_he(cls, v: str) -> str:
        return _name(v, required=True)

    @field_validator("name_en")
    @classmethod
    def _name_en(cls, v: str) -> str:
        return _name(v, required=False)


def _exposer(request: Request, v: Viewer, conn: sqlite3.Connection, principal: Principal, building_id: str) -> str:
    building = _building(v, building_id)
    require(conn, principal, COMMITTEE_EXPOSE, ("building", building))
    step_up.guard(conn, request, principal, COMMITTEE_EXPOSE)
    return building


def _kw(body: PreviewIn) -> dict[str, Any]:
    return {"schedule_id": body.schedule_id, "slot_index": body.slot_index, "field": body.field, "lo": body.min, "hi": body.max, "step": body.step}


@router.post("/tenants/committee/items/preview", **wire(W.TenantCommitteePreview))
def preview(request: Request, body: PreviewIn, principal: Principal = Depends(current_principal),
            conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    v = Viewer(conn, principal)
    building = _building(v, body.building_id)
    require(conn, principal, COMMITTEE_EXPOSE, ("building", building))
    _bind(request)
    try:
        return S.preview(conn, principal, building_id=building, **_kw(body))
    except S.Refused as e:
        raise _refused(e) from e


@router.post("/tenants/committee/items", status_code=201, **wire(W.TenantCommitteeItemAnswer))
def expose(request: Request, body: ExposeIn, principal: Principal = Depends(current_principal),
           conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    v = Viewer(conn, principal)
    building = _exposer(request, v, conn, principal, body.building_id)
    _bind(request)
    try:
        it = S.expose(conn, principal, _actor(request, principal), building_id=building, name_he=body.name_he.strip(), name_en=body.name_en.strip(),
                      base_revision=body.base_revision, relay_ack=body.relay_ack, **_kw(body))
    except S.Refused as e:
        raise _refused(e) from e
    return {"item": S.item_view(conn, it, S.schedule_names(conn))}


class ItemPatch(BaseModel):
    model_config = ConfigDict(extra="forbid")
    revision: StrictInt
    min: StrictInt | None = Field(None, ge=0, le=1440)
    max: StrictInt | None = Field(None, ge=0, le=1440)
    step: StrictInt | None = Field(None, ge=1, le=60)
    name_he: StrictStr | None = Field(None, min_length=1, max_length=I.NAME_MAX)
    name_en: StrictStr | None = Field(None, max_length=I.NAME_MAX)
    paused: StrictBool | None = None
    relay_ack: StrictBool = False  # row WIDEN-RELAY-ACK-2750: the relay confirmation of a wider bound (the exposure's own word)

    @field_validator("name_he")
    @classmethod
    def _name_he(cls, v: str | None) -> str | None:
        return None if v is None else _name(v, required=True)

    @field_validator("name_en")
    @classmethod
    def _name_en(cls, v: str | None) -> str | None:
        return None if v is None else _name(v, required=False)


@router.patch("/tenants/committee/items/{item_id}", **wire(W.TenantCommitteeItemAnswer))
def change_item(request: Request, item_id: str, body: ItemPatch, principal: Principal = Depends(current_principal),
                conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    v = Viewer(conn, principal)
    it = _item(v, item_id)
    _exposer(request, v, conn, principal, it["building_id"])
    _bind(request)
    try:
        out = S.patch(conn, principal, _actor(request, principal), it, revision=body.revision, lo=body.min, hi=body.max, step=body.step,
                      name_he=body.name_he.strip() if body.name_he is not None else None,
                      name_en=body.name_en.strip() if body.name_en is not None else None, paused=body.paused, relay_ack=body.relay_ack)
    except S.Refused as e:
        raise _refused(e) from e
    return {"item": S.item_view(conn, out, S.schedule_names(conn))}


@router.delete("/tenants/committee/items/{item_id}", **wire(W.TenantCommitteeItemAnswer))
def withdraw_item(request: Request, item_id: str, revision: int = Query(..., ge=0), principal: Principal = Depends(current_principal),
                  conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Withdraw an exposure (a system administrator with `expose`); its open requests are closed with it."""
    v = Viewer(conn, principal)
    it = _item(v, item_id)
    _exposer(request, v, conn, principal, it["building_id"])
    try:
        out = S.withdraw_item(conn, _actor(request, principal), it, revision, principal.user_id)
    except S.Refused as e:
        raise _refused(e) from e
    return {"item": S.item_view(conn, out, S.schedule_names(conn))}


@router.get("/tenants/committee/changes", **wire(W.TenantCommitteeChanges))
def list_changes(building_id: str = Query(..., max_length=64), state: str | None = Query(None, max_length=20),
                 before: str | None = Query(None, max_length=40), principal: Principal = Depends(current_principal_ro),
                 conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    v = Viewer(conn, principal)
    building = _building(v, building_id)
    _any_of(v, conn, principal, building)
    if state is not None and state not in I.CHANGE_STATES:
        raise ApiError(422, "invalid", "מצב לא מוכר.", details={"field": "state"})
    sql = "SELECT * FROM tenant_committee_changes WHERE building_id = ?"
    args: list[Any] = [building]
    if state:
        sql += " AND state = ?"
        args.append(state)
    if before:
        sql += " AND requested_at < ?"
        args.append(before)
    rows = [dict(r) for r in conn.execute(sql + " ORDER BY requested_at DESC, rowid DESC LIMIT ?", (*args, CHANGES_PAGE + 1)).fetchall()]
    more = len(rows) > CHANGES_PAGE
    rows = rows[:CHANGES_PAGE]
    out: dict[str, Any] = {"changes": [S.change_view(r) for r in rows]}
    if more:
        out["next"] = rows[-1]["requested_at"]
    return out


class DecideIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    confirm_lowering: StrictBool = False


class DeclineIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    reason: Literal["not_now", "out_of_policy", "safety", "other"]


def _approver(request: Request, v: Viewer, conn: sqlite3.Connection, principal: Principal, ch: dict[str, Any]) -> None:
    require(conn, principal, COMMITTEE_APPROVE, ("building", ch["building_id"]))
    step_up.guard(conn, request, principal, COMMITTEE_APPROVE)


@router.post("/tenants/committee/changes/{change_id}/approve", **wire(W.TenantCommitteeChangeAnswer))
def approve(request: Request, change_id: str, body: DecideIn, principal: Principal = Depends(current_principal),
            conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Approve a waiting request: carried out now, on the approver's own schedule rights (and his step-up and lowering confirmation)."""
    v = Viewer(conn, principal)
    ch = _change(v, change_id)
    _approver(request, v, conn, principal, ch)
    _bind(request)
    try:
        out = S.approve(conn, principal, request, _actor(request, principal), ch, confirm_lowering=body.confirm_lowering)
    except S.Refused as e:
        raise _refused(e) from e
    return {"change": S.change_view(out)}


@router.post("/tenants/committee/changes/{change_id}/decline", **wire(W.TenantCommitteeChangeAnswer))
def decline(request: Request, change_id: str, body: DeclineIn, principal: Principal = Depends(current_principal),
            conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    v = Viewer(conn, principal)
    ch = _change(v, change_id)
    _approver(request, v, conn, principal, ch)
    try:
        out = S.decline(conn, principal, _actor(request, principal), ch, body.reason)
    except S.Refused as e:
        raise _refused(e) from e
    return {"change": S.change_view(out)}


@router.post("/tenants/committee/changes/{change_id}/undo", **wire(W.TenantCommitteeChangeAnswer))
def undo(request: Request, change_id: str, body: DecideIn, principal: Principal = Depends(current_principal),
         conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """A manager reverses an applied change, carried out now on his own schedule rights."""
    v = Viewer(conn, principal)
    ch = _change(v, change_id)
    _approver(request, v, conn, principal, ch)
    _bind(request)
    try:
        out = S.operator_undo(conn, principal, request, _actor(request, principal), ch, confirm_lowering=body.confirm_lowering)
    except S.Refused as e:
        raise _refused(e) from e
    return {"change": S.change_view(out)}

