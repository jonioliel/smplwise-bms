"""SHIFT-ROSTER-2820 (docs/changes/SHIFT-AREA-2820.md, "Events"): the events of a shift, their photo, and the end of a shift with the open events in it.

Who records and who closes are two settings (services/shifts/events.may). The end of a shift is the handover everybody knows: the same service, the same
permission (`reports.shift` at the installation), the same row; here the chosen events are closed in the same transaction."""
from __future__ import annotations

import sqlite3
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, File, Query, Request, UploadFile
from fastapi.responses import FileResponse
from pydantic import Field, StrictInt, StringConstraints

from ..audit import audit
from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn
from ..db import unlocked
from ..errors import ApiError
from ..rbac import Principal
from ..services.shifts import changes as ch
from ..services.shifts import events as ev
from ..services.shifts.rights import not_found
from ..services.tickets import attachments
from ..wire import shift_roster as W
from ..wire import wire
from . import shift_handover as sh
from ._common import rid as _rid
from .shift_roster import Ctx, UserId, _guard, _In, bad, conflict

router = APIRouter()


class EventPlaceIn(_In):
    type: Literal["building", "floor"]
    id: Annotated[str, StringConstraints(max_length=64)]


Title = Annotated[str, StringConstraints(max_length=400)]  # as typed; at most 200 after cleaning
At = Annotated[str, StringConstraints(max_length=40)]
State = Literal["open", "done"]


class EventIn(_In):
    title: Title
    place: EventPlaceIn | None = None
    at: At | None = None
    team_id: Annotated[str, StringConstraints(max_length=64)] | None = None
    handler_user_id: UserId | None = None
    state: State = "open"


class EventChange(_In):
    revision: StrictInt
    title: Title | None = None
    place: EventPlaceIn | None = None
    at: At | None = None
    handler_user_id: UserId | None = None
    state: State | None = None
    ticket_id: Annotated[str, StringConstraints(max_length=64)] | None = None


def _event(ctx: Ctx, event_id: str) -> tuple[dict[str, Any], dict[str, Any]]:
    row = ev.get(ctx.conn, event_id)
    if row is None:
        raise not_found()
    return row, ctx.rights.team(row["team_id"])


def _allow(ctx: Ctx, team: dict[str, Any], what: str) -> None:
    if not ev.may(ctx.board, ctx.rights, team, what):
        ctx.rights.refuse(team)


def _still_open(ctx: Ctx, row: dict[str, Any], team: dict[str, Any]) -> None:
    """What was closed stays as it was closed, unless it is opened again or a team manager corrects it."""
    if row["state"] == "done" and not ctx.rights.manages(team):
        raise conflict("shift_event_closed")


@router.get("/shift/events", **wire(W.ShiftEvents))
def events(state: Literal["open", "done", "all"] = "all", before: str | None = Query(None, max_length=64), limit: int = Query(ev.PAGE, ge=1, le=100),
           principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """SHIFT-ROSTER-2820: the events of the teams the person reads, newest first; `before` is the id of the last one of the page before."""
    ctx = Ctx(conn, principal)
    seen = ev.Viewer(conn, ctx.board, ctx.rights)
    return {"items": [seen.view(r) for r in ev.rows(conn, [t["id"] for t in ctx.rights.readable()], state, before, limit)]}


@router.post("/shift/events", status_code=201, **wire(W.ShiftEvent))
def record(request: Request, body: EventIn, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """SHIFT-ROSTER-2820: record an event (by the setting `events.record`; one that is recorded as handled also needs `events.close`)."""
    ctx = Ctx(conn, principal)
    if body.team_id is not None:
        team = ctx.rights.team(body.team_id)
    else:
        teams = ctx.rights.readable()
        near = [t for t in teams if ctx.me in ctx.board.on_now(t["id"])] or [t for t in teams if ev.may(ctx.board, ctx.rights, t, "record")] or teams
        if not near:
            raise not_found()
        if len(near) > 1:
            raise bad("team_id")
        team = near[0]
    _allow(ctx, team, "record")
    if body.state == "done":
        _allow(ctx, team, "close")
    with _guard(conn):
        row = ev.create(conn, ctx.board, team, body.model_dump(), ctx.me)
    ctx.done(request, "shift.event.create", "shift_event", row["id"], team_id=team["id"], state=row["state"], chars=len(row["title"]), handler_user_id=row["handler_user_id"])
    return ev.Viewer(conn, ctx.board, ctx.rights).view(row)


@router.get("/shift/events/{event_id}", **wire(W.ShiftEvent))
def event(event_id: str, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """SHIFT-ROSTER-2820: one event."""
    ctx = Ctx(conn, principal)
    row, _team = _event(ctx, event_id)
    return ev.Viewer(conn, ctx.board, ctx.rights).view(row)


@router.put("/shift/events/{event_id}", **wire(W.ShiftEvent))
def change(event_id: str, request: Request, body: EventChange, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """SHIFT-ROSTER-2820: change an event (`events.record`), close it or open it again (`events.close`)."""
    ctx = Ctx(conn, principal)
    row, team = _event(ctx, event_id)
    given = body.model_dump(exclude_unset=True)
    if any(given.get(k, "") is None for k in ("title", "at", "state")):
        raise bad(*[k for k in ("title", "at", "state") if given.get(k, "") is None])
    turned = given.get("state", row["state"]) != row["state"]
    if set(given) - {"revision", "state"} or not turned:
        _allow(ctx, team, "record")
    if turned:
        _allow(ctx, team, "close")
    if row["state"] == "done" and not turned and set(given) & {"title", "place", "at", "handler_user_id"}:
        _still_open(ctx, row, team)
    if given.get("ticket_id") is not None and given["ticket_id"] != row["ticket_id"]:
        from ..services.tickets import access as tickets

        if tickets.visible_by_id(tickets.Viewer(conn, principal), given["ticket_id"]) is None:  # also when the module is off
            raise bad("ticket_id")
    with _guard(conn):
        new = ev.update(conn, ctx.board, team, row, given, ctx.me)
    action = ("shift.event.close" if new["state"] == "done" else "shift.event.reopen") if turned else "shift.event.update"
    handler = {"handler_before": row["handler_user_id"], "handler_after": new["handler_user_id"]} if row["handler_user_id"] != new["handler_user_id"] else {}
    ctx.done(request, action, "shift_event", event_id, team_id=team["id"], changed=sorted(set(given) - {"revision"}), **handler)
    return ev.Viewer(conn, ctx.board, ctx.rights).view(new)


@router.post("/shift/events/{event_id}/photo", **wire(W.ShiftEvent))
def photo(event_id: str, request: Request, file: UploadFile = File(...), principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """SHIFT-ROSTER-2820: one photo of an event, checked and encoded again; another one replaces it (`events.record`)."""
    ctx = Ctx(conn, principal)
    row, team = _event(ctx, event_id)
    _allow(ctx, team, "record")
    _still_open(ctx, row, team)
    data = file.file.read(attachments.MAX_BYTES + 1)
    data_dir = request.app.state.settings.data_dir
    try:
        if len(data) > attachments.MAX_BYTES:
            raise attachments.Refused(413, "payload_too_large", "התמונה גדולה מ־8 MB.", max_bytes=attachments.MAX_BYTES)
        with unlocked(conn):  # the decode never holds the database write lock
            attachments.check_capacity(data_dir, len(data))
            jpeg, _w, _h = attachments.reencode(data)
    except attachments.Refused as exc:
        audit(conn, actor=principal, action="shift.event.photo", decision="denied", resource_type="shift_event", resource_id=event_id, reason=exc.code, request_id=_rid(request))
        raise ApiError(exc.status, exc.code, exc.message, retryable=exc.status == 429, details=dict(exc.details)) from None
    ctx = Ctx(conn, principal)  # the lock was released: ask again
    row, team = _event(ctx, event_id)
    _allow(ctx, team, "record")
    _still_open(ctx, row, team)
    ev.write_photo(data_dir, row["id"], jpeg)
    conn.execute("UPDATE shift_events SET photo = 1 WHERE id = ?", (row["id"],))
    ctx.done(request, "shift.event.photo", "shift_event", event_id, team_id=team["id"], bytes=len(jpeg))
    return ev.Viewer(conn, ctx.board, ctx.rights).view({**row, "photo": 1})


@router.get("/shift/events/{event_id}/photo", response_class=FileResponse)
def get_photo(event_id: str, request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> FileResponse:
    """SHIFT-ROSTER-2820: the photo of an event."""
    row, _team = _event(Ctx(conn, principal), event_id)
    path = ev.photo_path(request.app.state.settings.data_dir, row["id"])
    if not row["photo"] or not path.is_file():
        raise not_found()
    return FileResponse(path, media_type="image/jpeg", headers={"Content-Disposition": 'inline; filename="event.jpg"', "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store"})


# ---------------------------------------------------------------- the end of a shift

def _open_events(ctx: Ctx) -> list[dict[str, Any]]:
    return ev.rows(ctx.conn, [t["id"] for t in ctx.rights.readable()], "open", None, 200)


def _short(ctx: Ctx, rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    seen, out = ev.Viewer(ctx.conn, ctx.board, ctx.rights), []
    for v in map(seen.view, rows):
        out.append({**{k: v[k] for k in ("id", "title", "at", "revision", "ticket_id", "from_earlier_shift")}, "place_name": v["place"]["name"] if v["place"] else None})
    return out


@router.get("/shift/end", **wire(W.ShiftEndForm))
def end_form(request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """SHIFT-ROSTER-2820: the draft of the handover, as `/shift-handovers/current` gives it, and the events that are still open."""
    ctx = Ctx(conn, principal)
    sh._site_gate(conn, principal)
    last = sh.svc.latest(conn)
    if last is not None:
        sh._audit_views(request, conn, principal, [last["id"]])
    draft = sh.svc.draft(conn, ctx.board.now.timestamp())
    names = [ctx.board.person(u, ctx.me)["name"] for t in ctx.rights.readable() if (n := ctx.board.around(t["id"])[1]) for u in n.people if u in ctx.board.active]  # type: ignore[index]
    return {"zone": sh.svc.zone(conn), **draft, "events": _short(ctx, _open_events(ctx)), "next_people": list(dict.fromkeys(names))}


class ClosedEvent(_In):
    id: Annotated[str, StringConstraints(max_length=64)]
    revision: StrictInt


class EndIn(sh.HandoverIn):
    closed_events: list[ClosedEvent] = Field(default_factory=list, max_length=200)


@router.post("/shift/end", status_code=201, **wire(W.ShiftEnded))
def end(request: Request, body: EndIn, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """SHIFT-ROSTER-2820: end the shift: close the chosen events and write the handover, both or neither."""
    ctx = Ctx(conn, principal)
    sh._site_gate(conn, principal)
    now = ctx.board.now.timestamp()
    with _guard(conn):
        if len({c.id for c in body.closed_events}) != len(body.closed_events):
            raise ch.Bad("closed_events")
        teams = {}
        for c in body.closed_events:  # all the rights first: a refusal in the middle leaves nothing half done
            _row, teams[c.id] = _event(ctx, c.id)
            _allow(ctx, teams[c.id], "close")
        for c in body.closed_events:
            ev.close(conn, c.id, c.revision, ctx.me, ctx.board.now)
            ctx.done(request, "shift.event.close", "shift_event", c.id, team_id=teams[c.id]["id"], changed=["state"])
        row = sh.write(conn, principal, body, now, _rid(request))
    left = _open_events(ctx)
    conn.executemany("INSERT INTO shift_handover_events(handover_id, event_id) VALUES (?,?)", [(row["id"], e["id"]) for e in left])
    return {**sh._detail(conn, row, principal), "events": _short(ctx, left)}
