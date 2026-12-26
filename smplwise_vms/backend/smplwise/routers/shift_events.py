"""SHIFT-ROSTER-2820 (docs/changes/SHIFT-AREA-2820.md, "Events"): the events of a shift, their photo, and the end of a shift with the open events in it.

Who records and who closes are two settings (services/shifts/events.may). The end of a shift: whoever is on it leaves a handover to the next shift
of their team (services/shifts/ends.py); the handover of the site stays with `reports.shift` at the installation, the same service and row. The chosen events
are closed in the same transaction."""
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
from ..services.shifts import ends
from ..services.shifts import events as ev
from ..services.shifts.board import Slot
from ..services.shifts.rights import not_found
from ..services.tickets import attachments
from ..services.timeutil import iso_utc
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
    client_request_id: Annotated[str, StringConstraints(min_length=1, max_length=64)] | None = None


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


def _as_seen(row: dict[str, Any], revision: int | None) -> None:
    if revision is not None and revision != row["revision"]:
        raise conflict("shift_event_changed")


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
    """SHIFT-ROSTER-2820: record an event (by the setting `events.record`; one that is recorded as handled also needs `events.close`).
    The same `client_request_id` of the same person answers the event that was recorded the first time."""
    ctx = Ctx(conn, principal)
    if (first := ev.earlier(conn, ctx.me, body.client_request_id)) is not None:
        ctx.rights.team(first["team_id"])
        return ev.Viewer(conn, ctx.board, ctx.rights).view(first)
    if body.team_id is not None:
        team = ctx.rights.team(body.team_id)
    else:
        teams = ctx.rights.readable()
        can = [t for t in teams if ev.may(ctx.board, ctx.rights, t, "record")]  # the backup of one team who runs another records for the one that is open to them
        near = [t for t in can if ctx.me in ctx.board.on_now(t["id"])] or can or teams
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
def photo(event_id: str, request: Request, file: UploadFile = File(...), revision: int | None = Query(None), principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """SHIFT-ROSTER-2820: one photo of an event, checked and encoded again; another one replaces it (`events.record`). `revision`: the event as it was seen; refused when
    somebody changed it, or its photo, meanwhile."""
    ctx = Ctx(conn, principal)
    row, team = _event(ctx, event_id)
    _allow(ctx, team, "record")
    _still_open(ctx, row, team)
    _as_seen(row, revision)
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
    _as_seen(row, revision)
    ev.write_photo(data_dir, row["id"], jpeg)
    conn.execute("UPDATE shift_events SET photo = 1, revision = revision + 1 WHERE id = ?", (row["id"],))
    ctx.done(request, "shift.event.photo", "shift_event", event_id, team_id=team["id"], bytes=len(jpeg))
    return ev.Viewer(conn, ctx.board, ctx.rights).view({**row, "photo": 1, "revision": row["revision"] + 1})


@router.get("/shift/events/{event_id}/photo", response_class=FileResponse)
def get_photo(event_id: str, request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> FileResponse:
    """SHIFT-ROSTER-2820: the photo of an event."""
    row, _team = _event(Ctx(conn, principal), event_id)
    path = ev.photo_path(request.app.state.settings.data_dir, row["id"])
    if not row["photo"] or not path.is_file():
        raise not_found()
    return FileResponse(path, media_type="image/jpeg", headers={"Content-Disposition": 'inline; filename="event.jpg"', "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store"})


# ---------------------------------------------------------------- the end of a shift

def _open_events(ctx: Ctx, team: dict[str, Any] | None = None) -> list[dict[str, Any]]:
    return ev.rows(ctx.conn, [t["id"] for t in ([team] if team else ctx.rights.readable())], "open", None, 200)


def _short(ctx: Ctx, rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    seen, out = ev.Viewer(ctx.conn, ctx.board, ctx.rights), []
    for v in map(seen.view, rows):
        out.append({**{k: v[k] for k in ("id", "title", "at", "revision", "ticket_id", "from_earlier_shift")}, "place_name": v["place"]["name"] if v["place"] else None, "can_close": seen.may(ctx.board.teams[v["team_id"]], "close")})
    return out


class EndSlot(_In):
    day: Annotated[str, StringConstraints(max_length=10)]
    part: Annotated[str, StringConstraints(max_length=16)]


def _ending(ctx: Ctx, team_id: str | None, want: EndSlot | None = None) -> tuple[bool, dict[str, Any] | None, Slot | None, list[dict[str, Any]]]:
    """(is the handover of the site written, the team whose shift ends, its slot, every team this person may end now). Without `team_id`: the shift they are on;
    a person with the right to the site who is on none writes the site's only, as before the area. `want`: the slot the form was opened for; when it cannot be
    ended any more, the one after it is not ended in its place."""
    b, rights = ctx.board, ctx.rights
    site = ends.of_site(ctx.conn, rights)
    if want is not None and team_id is None:
        raise bad("team_id")
    may = []
    for t in rights.readable():
        slots = ends.slots_of(b, rights, t, site)
        if want is not None and t["id"] == team_id:
            slots = [s for s in slots if (s.day.isoformat(), s.part["key"]) == (want.day, want.part)]
        if slots:
            may.append((t, slots[0]))
    may.sort(key=lambda x: (rights.me not in x[1].people, x[1].b))
    if team_id is not None:
        team = rights.team(team_id)
        found = next((x for x in may if x[0]["id"] == team_id), None)
        if found is None:
            allowed = rights.manages(team) or (rights.belongs(team) and (site or b.settings["end_by"] == "on_shift"))
            if allowed and want is not None and ctx.conn.execute("SELECT 1 FROM shift_team_handovers WHERE team_id = ? AND day = ? AND part = ?", (team_id, want.day, want.part)).fetchone():
                raise conflict("shift_already_ended")
            if allowed:  # the shift ended meanwhile, or did not begin
                raise conflict("shift_not_running")
            rights.refuse(team)
    else:
        found = next((x for x in may if rights.me in x[1].people or not site), None)
        if found is None:
            sh._site_gate(ctx.conn, ctx.principal)
    team, slot = found or (None, None)
    return site, team, slot, [t for t, _s in may]


def _head(team: dict[str, Any]) -> dict[str, str]:
    return {"id": team["id"], "name": team["name"]}


@router.get("/shift/end", **wire(W.ShiftEndForm))
def end_form(request: Request, team_id: str | None = Query(None, max_length=64), principal: Principal = Depends(current_principal_ro),
             conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """SHIFT-ROSTER-2820: what the end of a shift shows. The words of the site's last handover only to who may read them (`reports.shift`, installation)."""
    ctx = Ctx(conn, principal)
    site, team, slot, teams = _ending(ctx, team_id)
    head = ctx.board.slot_head(slot) if slot else None
    if site:
        last = sh.svc.latest(conn)
        if last is not None:
            sh._audit_views(request, conn, principal, [last["id"]])
        draft = sh.svc.draft(conn, ctx.board.now.timestamp())
    else:
        assert slot is not None
        draft = {"from": iso_utc(slot.a), "source": "shift", "default_hours": sh.svc.load(conn)["default_hours"], "items": [], "previous_id": None}
    whose = ctx.rights.readable() if site or team is None else [team]
    names = [ctx.board.person(u, ctx.me)["name"] for t in whose if (n := ctx.board.around(t["id"])[1]) for u in n.people if u in ctx.board.active]  # type: ignore[index]
    return {"zone": sh.svc.zone(conn), **draft, "events": _short(ctx, _open_events(ctx, None if site else team)), "next_people": list(dict.fromkeys(names)),
            "site": site, "team": _head(team) if team else None,
            "slot": {**{k: head[k] for k in ("day", "part", "part_name", "start", "end")}, "over": slot.b <= ctx.board.now} if head and slot else None, "teams": [_head(t) for t in teams]}


class ClosedEvent(_In):
    id: Annotated[str, StringConstraints(max_length=64)]
    revision: StrictInt


class EndIn(sh.HandoverIn):
    """`start`, `items`, `closed` and `previous_id` belong to the handover of the site."""
    start: Literal["since_last", "8h", "12h", "24h"] = "since_last"
    team_id: Annotated[str, StringConstraints(max_length=64)] | None = None
    slot: EndSlot | None = None
    closed_events: list[ClosedEvent] = Field(default_factory=list, max_length=200)


@router.post("/shift/end", status_code=201, **wire(W.ShiftEnded))
def end(request: Request, body: EndIn, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """SHIFT-ROSTER-2820: end the shift: close the chosen events and write the handover, all or nothing. Whoever is on a shift leaves words for the next shift of
    their team; the handover of the site is written by who holds `reports.shift` at the installation while the summary is on, as before."""
    ctx = Ctx(conn, principal)
    site, team, slot, _teams = _ending(ctx, body.team_id, body.slot)
    with _guard(conn):
        if len({c.id for c in body.closed_events}) != len(body.closed_events):
            raise ch.Bad("closed_events")
        if not site and (wrong := [f for f in ("items", "closed", "previous_id") if getattr(body, f)]):
            raise ch.Bad(*wrong)
        teams = {}
        for c in body.closed_events:  # all the rights first: a refusal in the middle leaves nothing half done
            _row, teams[c.id] = _event(ctx, c.id)
            _allow(ctx, teams[c.id], "close")
        for c in body.closed_events:
            ev.close(conn, c.id, c.revision, ctx.me, ctx.board.now)
            ctx.done(request, "shift.event.close", "shift_event", c.id, team_id=teams[c.id]["id"], changed=["state"])
        row = sh.write(conn, principal, body, ctx.board.now.timestamp(), _rid(request)) if site else None
        left, mine = _open_events(ctx, None if site else team), None
        if row is not None:
            conn.executemany("INSERT INTO shift_handover_events(handover_id, event_id) VALUES (?,?)", [(row["id"], e["id"]) for e in left])
        if team is not None and slot is not None:
            own = [e["id"] for e in left if e["team_id"] == team["id"]]
            try:
                mine = ends.write(conn, ctx.board, team, slot, ctx.me, body.notes, own, row["id"] if row is not None else None)
            except sh.svc.HandoverError as e:
                raise sh._refusal(e) from None
            ctx.done(request, "shift.end", "shift_team", team["id"], day=mine["day"], part=mine["part"], closed=len(body.closed_events), left=len(own), notes_chars=len(mine["notes"]), site=site)
    detail = sh._detail(conn, row, principal) if row is not None else {"zone": sh.svc.zone(conn), "handover": None}
    return {**detail, "team_handover": ends.view(conn, ctx.board, mine, ctx.me) if mine else None, "events": _short(ctx, left)}
