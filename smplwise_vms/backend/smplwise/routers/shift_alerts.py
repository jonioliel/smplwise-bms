"""SHIFT-ALERT-2820 (docs/changes/SHIFT-AREA-2820.md, section 8): the alerts of a shift - who was told, one person takes it, passes it on, finishes it.

The rule itself is in services/shifts/alerts.py; the acknowledge button of a phone goes through the same statement. Nothing here operates a device."""
from __future__ import annotations

import sqlite3
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, Request
from pydantic import Field, StrictBool, StrictInt, StringConstraints

from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn
from ..errors import ApiError
from ..rbac import INSTALLATION, Principal, require
from ..services import notify
from ..services.shifts import alerts as al
from ..services.shifts import settings as ss
from ..services.shifts.rights import not_found
from ..services.timeutil import iso_utc, site_zone_name
from ..wire import shift_alerts as W
from ..wire import wire
from .shift_roster import Ctx, Kind, PlaceIn, UserId, _checked_place, _In, bad

router = APIRouter()
CHANGED = "ההתראה השתנתה בינתיים. יש לרענן ולנסות שוב."


def changed() -> ApiError:
    return ApiError(409, "shift_alert_changed", CHANGED)


def _seen(ctx: Ctx, nid: str) -> tuple[al.Viewer, dict[str, Any], dict[str, Any]]:
    seen = al.Viewer(ctx.conn, ctx.board, ctx.rights)
    found = seen.get(nid)
    if found is None:
        raise not_found()
    return seen, *found


def _again(ctx: Ctx, nid: str) -> dict[str, Any]:
    seen, a, n = _seen(ctx, nid)
    return seen.view(a, n)


@router.get("/shift/alerts", **wire(W.ShiftAlerts))
def alerts(state: Literal["open", "all"] = "open", principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """SHIFT-ALERT-2820: the alerts that went to a shift, newest first: to who was told and to who reads the team."""
    ctx = Ctx(conn, principal)
    seen = al.Viewer(conn, ctx.board, ctx.rights)
    return {"items": [seen.view(a, n) for a, n in seen.rows(state == "open")]}


class ImpactIn(_In):
    team_id: Annotated[str, StringConstraints(max_length=64)] | None = None
    place: PlaceIn
    kinds: list[Kind] = Field(max_length=10)
    people: list[UserId] = Field(max_length=200)


@router.post("/shift/alerts/impact", **wire(W.ShiftAlertImpact))
def impact(body: ImpactIn, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """SHIFT-ALERT-2820: before a team is saved: who will stop being woken, by name. Nothing is written."""
    ctx = Ctx(conn, principal)
    _checked_place(ctx, body.place)  # the right to have a team there; a refusal is audited
    if body.team_id is not None:
        ctx.rights.administered(body.team_id)
    return al.impact(conn, ctx.board, ctx.me, list(dict.fromkeys(body.kinds)), list(dict.fromkeys(body.people)))


class StepIn(_In):
    after: StrictInt
    to: Literal["shift", "backup", "managers", "users"]
    users: list[UserId] = Field(default_factory=list, max_length=ss.STEP_USERS_MAX)


Steps = Annotated[list[StepIn], Field(min_length=3, max_length=3)]


class StepsIn(_In):
    revision: StrictInt
    escalate: StrictBool | None = None
    severities: Literal["critical", "alert"] | None = None
    steps: Steps | None = None


class StepsDraft(_In):
    escalate: StrictBool = True
    steps: Steps


def _checked_steps(ctx: Ctx, steps: list[StepIn], known: set[str] = frozenset()) -> list[dict[str, Any]]:  # type: ignore[assignment]
    out = [s.model_dump() for s in steps]
    if (wrong := ss.wrong_steps(out)) is not None:
        raise bad(wrong)
    if any(u not in ctx.board.active and u not in known for s in out for u in s["users"]):  # one who was chosen and is switched off now may stay
        raise bad("steps.users")
    return out


def _steps(ctx: Ctx) -> dict[str, Any]:
    a, b = ctx.board.settings["alerts"], ctx.board
    top = ss.RANGES["take_minutes"][1]
    return {"zone": site_zone_name(ctx.conn), "at": iso_utc(b.now), "escalate": a["escalate"], "severities": a["severities"], "revision": b.settings["revision"],
            "steps": [{**s, "users": [b.person(u, ctx.me) for u in s["users"]]} for s in a["steps"]],
            "ranges": {"second": [ss.RANGES["step_minutes"][0], top], "third": [ss.RANGES["step_minutes"][0] + 1, ss.RANGES["step_minutes"][1]]}, "now": al.steps_now(ctx.conn, b, ctx.me, a)}


@router.get("/shift/alerts/steps", **wire(W.ShiftSteps))
def steps(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """SHIFT-ALERT-2820: the three steps of an alert and, team by team, who an alert that began now would reach and when (notify.manage, as the escalation it stands beside)."""
    ctx = Ctx(conn, principal)
    require(conn, principal, notify.MANAGE, INSTALLATION)
    return _steps(ctx)


@router.put("/shift/alerts/steps", **wire(W.ShiftSteps))
def put_steps(request: Request, body: StepsIn, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """SHIFT-ALERT-2820: change the steps (notify.manage; audited). An alert that began goes on with the steps it began with."""
    ctx = Ctx(conn, principal)
    require(conn, principal, notify.MANAGE, INSTALLATION)
    was = ss.load(conn)
    change = body.model_dump(exclude_none=True, exclude={"revision", "steps"})
    if body.steps is not None:
        change["steps"] = _checked_steps(ctx, body.steps, {u for s in was["alerts"]["steps"] for u in s["users"]})
    try:
        changed = ss.save(conn, {"alerts": change}, body.revision)
    except ss.Conflict:
        raise ApiError(412, "settings_conflict", "ההגדרות השתנו בינתיים. יש לרענן ולנסות שוב.") from None
    ctx.done(request, "shift.settings.update", "settings", ss.KEY, changed=changed, **ss.difference(was, ss.load(conn)))
    return _steps(ctx.again())


@router.post("/shift/alerts/steps/now", **wire(W.ShiftStepsNow))
def steps_draft(body: StepsDraft, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """SHIFT-ALERT-2820: who steps that are not saved yet would reach now, team by team. Writes nothing."""
    ctx = Ctx(conn, principal)
    require(conn, principal, notify.MANAGE, INSTALLATION)
    kept = {u for s in ctx.board.settings["alerts"]["steps"] for u in s["users"]}
    draft = {"escalate": body.escalate, "steps": _checked_steps(ctx, body.steps, kept)}
    return {"zone": site_zone_name(conn), "at": iso_utc(ctx.board.now), "now": al.steps_now(conn, ctx.board, ctx.me, draft)}


@router.get("/shift/alerts/{notification_id}", **wire(W.ShiftAlert))
def alert(notification_id: str, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """SHIFT-ALERT-2820: one alert: who was told and how, who holds it, the next step."""
    return _again(Ctx(conn, principal), notification_id)


@router.post("/shift/alerts/{notification_id}/take", **wire(W.ShiftAlertTake))
def take(notification_id: str, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """SHIFT-ALERT-2820: take it. Exactly one person gets `taken`; everybody else is told who has it."""
    ctx = Ctx(conn, principal)
    seen, a, n = _seen(ctx, notification_id)
    may, state = seen.may_take(a, n), al.state_of(a, n)
    if not may and state == "waiting":
        ctx.rights.refuse(ctx.board.teams.get(a["teams"][0]))
    if may and state == "taken" and a["taken_by"] != ctx.me:  # it was left by a shift that ended
        got = al.take_over(conn, a, ctx.me, notify.now_utc())
        if got:
            ctx.done(request, "shift.alert.take_over", "notification", notification_id, from_user_id=a["taken_by"])
        return {"outcome": "taken" if got else "taken_by_other", "alert": _again(ctx, notification_id)}
    return {"outcome": al.take(conn, a, ctx.me), "alert": _again(ctx, notification_id)}


class PassIn(_In):
    to_user_id: UserId


@router.post("/shift/alerts/{notification_id}/pass", **wire(W.ShiftAlert))
def pass_on(notification_id: str, request: Request, body: PassIn, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """SHIFT-ALERT-2820: give it to somebody on the shift or to the backup, who is woken like the shift and has to open it within the team's time, or the steps begin again (the holder, or a team manager)."""
    from ..services.shifts import tell

    ctx = Ctx(conn, principal)
    seen, a, n = _seen(ctx, notification_id)
    if al.state_of(a, n) != "taken" or not (a["taken_by"] == ctx.me or seen.manages(a)):
        raise changed()
    if body.to_user_id not in seen.pass_to(a, n):
        raise bad("to_user_id")
    if not al.pass_on(conn, a, n, body.to_user_id, ctx.me, ctx.board, notify.now_utc()):
        raise changed()
    team = next((ctx.board.teams[t] for t in a["teams"] if t in ctx.board.teams), None)
    if team and body.to_user_id != ctx.me:
        tell.tell(conn, "shift.alert_passed", body.to_user_id, team, [])
    ctx.done(request, "shift.alert.pass", "notification", notification_id, from_user_id=a["taken_by"], to_user_id=body.to_user_id)
    return _again(ctx, notification_id)


@router.post("/shift/alerts/{notification_id}/done", **wire(W.ShiftAlert))
def done(notification_id: str, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """SHIFT-ALERT-2820: handled (the holder, or a team manager)."""
    ctx = Ctx(conn, principal)
    seen, a, n = _seen(ctx, notification_id)
    if al.state_of(a, n) != "taken" or not (a["taken_by"] == ctx.me or seen.manages(a)) or not al.finish(conn, a, ctx.me, notify.now_utc()):
        raise changed()
    ctx.done(request, "shift.alert.done", "notification", notification_id, held_by=a["taken_by"])
    return _again(ctx, notification_id)
