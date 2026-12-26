"""SHIFT-ROSTER-2820 (docs/changes/SHIFT-AREA-2820.md): the shift area - who works now, the board, the teams, one slot, absences, swaps, people, settings.

Off = the uniform 404 on every route but `/shift/access` and `/shift/settings`. A team the person cannot read is the same 404; a team they read and may not run is
the audited 403 (services/shifts/rights.py). Every write checks the version it was drawn from inside its own transaction. Nothing here operates a device."""
from __future__ import annotations

import datetime as dt
import json
import sqlite3
from collections.abc import Iterable
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, Query, Request, Response
from pydantic import BaseModel, ConfigDict, Field, StrictBool, StrictInt, StringConstraints

from ..audit import audit
from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn
from ..db import new_id
from ..errors import ApiError, field_error
from ..rbac import INSTALLATION, Principal, authorize, permissions_anywhere, require
from ..services import shift_handover as handover
from ..services.notify import MANAGE as ALERTS_MANAGE
from ..services.shift_handover import clean_notes
from ..services.shifts import alerts as al
from ..services.shifts import changes as ch
from ..services.shifts import ends
from ..services.shifts import events as ev
from ..services.shifts import people as pp
from ..services.shifts import planned, rotation
from ..services.shifts import settings as ss
from ..services.shifts import tell as tl
from ..services.shifts.board import PART_KEYS, Board, Slot, day_of, part_name
from ..services.shifts.rights import CONFIGURE, MANAGE, VIEW, Rights, not_found
from ..services.timeutil import iso_utc, site_zone_name
from ..wire import shift_roster as W
from ..wire import wire
from ._common import rid as _rid

router = APIRouter()

Kind = Literal["break_in", "doors", "cameras", "smoke_gas", "leaks", "elevators", "generator", "temperature", "recorders", "devices"]
BAD = "ערך לא תקין."
CONFLICTS = {
    "shift_slot_changed": "המשמרת השתנתה בינתיים. יש לרענן ולנסות שוב.",
    "shift_team_changed": "הצוות השתנה בינתיים. יש לרענן ולנסות שוב.",
    "shift_event_changed": "האירוע השתנה בינתיים. יש לרענן ולנסות שוב.",
    "shift_event_closed": "האירוע כבר נסגר. כדי לשנות אותו צריך לפתוח אותו מחדש.",
    "shift_slot_past": "המשמרת הזו כבר עברה.",
    "shift_swap_closed": "הבקשה להחלפה כבר לא פתוחה.",
    "shift_name_taken": "כבר יש צוות בשם הזה.",
    "shift_phone_exists": "לאדם הזה כבר רשום מספר. רק מי שמנהל את ספריית המספרים יכול לשנות אותו.",
    "shift_not_running": "אפשר לסיים רק משמרת שפעילה עכשיו, ומי שנמצא בה מסיים אותה.",
    "shift_already_ended": "המשמרת הזו כבר נמסרה.",
    "no_address": "אין מספר טלפון רשום.",
    "shift_whatsapp_off": "וואטסאפ עוד לא הופעל במערכת, ולכן אי אפשר לרשום מספר.",
}


def conflict(code: str) -> ApiError:
    return ApiError(409, code, CONFLICTS[code])


def bad(*fields: str) -> ApiError:
    return field_error(BAD, list(fields))


class Ctx:
    """One request: the plan over the days it needs, and what this person may do."""

    def __init__(self, conn: sqlite3.Connection, principal: Principal, lo: dt.date | None = None, hi: dt.date | None = None):
        if not ss.load(conn)["enabled"]:
            raise not_found()
        self.conn, self.principal, self.me = conn, principal, principal.user_id
        self.board = Board(conn, lo, hi)
        self.rights = Rights(conn, principal, self.board)

    def again(self) -> "Ctx":
        """The same request after its write."""
        return Ctx(self.conn, self.principal, self.board.lo, self.board.hi)

    def done(self, request: Request, action: str, kind: str, rid: str, **details: Any) -> None:
        audit(self.conn, actor=self.principal, action=action, decision="allowed", resource_type=kind, resource_id=rid, request_id=_rid(request), details=details)


def _day(text: str, name: str) -> dt.date:
    try:
        return day_of(text)
    except ValueError:
        raise bad(name) from None


class _guard:
    """Turns the services' refusals into answers, and takes back what a refused save already wrote (the request itself is committed after a 4xx: the log of refusals)."""

    def __init__(self, conn: sqlite3.Connection):
        self.conn = conn

    def __enter__(self) -> None:
        self.conn.execute("SAVEPOINT shift_save")

    def __exit__(self, _t: Any, e: BaseException | None, _tb: Any) -> None:
        if isinstance(e, (ch.Refused, ch.Bad)) or (isinstance(e, ApiError) and e.status in (409, 422)):
            self.conn.execute("ROLLBACK TO shift_save")
        self.conn.execute("RELEASE shift_save")
        if isinstance(e, ch.Refused):
            raise conflict(e.code) from None
        if isinstance(e, ch.Bad):
            raise bad(*e.fields) from None


# ---------------------------------------------------------------- shapes

def _head(ctx: Ctx, team: dict[str, Any]) -> dict[str, Any]:
    return {"id": team["id"], "name": team["name"], "kinds": team["kinds"], "manage": ctx.rights.manages(team)}


def _parts(v: dict[str, Any] | None) -> list[dict[str, Any]]:
    return [{"key": p["key"], "name": part_name(p), "start": p["start"], "end": p["end"], "need": p["need"]} for p in v["parts"]] if v else []


def _pattern(ctx: Ctx, v: dict[str, Any] | None) -> dict[str, Any] | None:
    if v is None:
        return None
    return {"from_day": v["from_day"], "days": v["days"], "rotate_days": v["rotate_days"], "parts": _parts(v), "order": [ctx.board.person(u, ctx.me) for u in v["order"]]}


def _place_name(conn: sqlite3.Connection, team: dict[str, Any]) -> str | None:
    if team["scope_type"] != "building":
        return None
    r = conn.execute("SELECT name FROM buildings WHERE id = ?", (team["scope_id"],)).fetchone()
    return r[0] if r else None


def _team(ctx: Ctx, team: dict[str, Any]) -> dict[str, Any]:
    b, tid = ctx.board, team["id"]
    current = b.version_on(tid, b.today)
    later = next((v for v in b.versions[tid] if v["from_day"] > b.today.isoformat()), None)
    if current is None and later is not None:  # a team that has not begun
        current, later = later, next((v for v in b.versions[tid] if v["from_day"] > later["from_day"]), None)
    return {"id": tid, "name": team["name"], "place": {"type": team["scope_type"], "id": team["scope_id"], "name": _place_name(ctx.conn, team)}, "kinds": team["kinds"],
            "manager": b.person(team["manager_user_id"], ctx.me), "backup": b.person(team["backup_user_id"], ctx.me), "take_minutes": team["take_minutes"],
            "take_minutes_effective": team["take_minutes"] or b.settings["alerts"]["steps"][1]["after"], "revision": team["revision"], "manage": ctx.rights.manages(team),
            "administer": ctx.rights.administers(team), "pattern": _pattern(ctx, current), "next_pattern": _pattern(ctx, later), "members": [b.person(u, ctx.me) for u in b.members[tid]],
            "covers": b.covers(tid)}


def _swap(ctx: Ctx, r: dict[str, Any]) -> dict[str, Any] | None:
    team = ctx.board.teams[r["team_id"]]
    slot = ctx.board.slot(r["team_id"], dt.date.fromisoformat(r["day"]), r["part"])
    if slot is None:  # the part does not exist any more
        return None
    state, manage = ch.swap_state(r, ctx.board), ctx.rights.manages(team)
    head = ctx.board.slot_head(slot)
    return {"id": r["id"], "team_id": r["team_id"], "team_name": team["name"], "day": r["day"], "part": r["part"], "part_name": head["part_name"], "start": head["start"],
            "from_user": ctx.board.person(r["from_user_id"], ctx.me), "to_user": ctx.board.person(r["to_user_id"], ctx.me), "asked_by": ctx.board.person(r["created_by"], ctx.me), "state": state,
            "note": r["note"] if manage or ctx.me in (r["from_user_id"], r["to_user_id"]) else None, "can_answer": state == "waiting" and r["to_user_id"] == ctx.me,
            "can_cancel": state == "waiting" and (manage or r["from_user_id"] == ctx.me), "created_at": r["created_at"], "answered_at": r["answered_at"],
            "warnings": ctx.board.warnings([slot], only=ctx.me) if r["to_user_id"] == ctx.me and state in ("waiting", "agreed") and slot.a > ctx.board.now else []}


def _joiners(ctx: Ctx, rows: list[dict[str, Any]], reach: pp.Reachable) -> list[dict[str, Any]]:
    return [{**c, "name": ctx.board.person(c["user_id"], ctx.me)["name"], "reach": reach.of(c["user_id"])["reach"]} for c in rows]  # type: ignore[index]


def _swappers(ctx: Ctx, slot: Slot) -> list[dict[str, Any]]:
    """Whom a worker can ask to take the own slot: the name, free or busy, the hours of rest. An absence reads as `busy` and stands among the busy ones by name:
    neither the word, the hours nor the order tells it."""
    if ctx.me not in slot.people or not ctx.rights.alive or slot.a <= ctx.board.now or ch.swap_waits(ctx.conn, slot, ctx.me):
        return []
    out = []
    for c in ch.candidates(ctx.board, slot):
        busy = c["state"] in ("busy", "absent")
        out.append({"user_id": c["user_id"], "name": ctx.board.person(c["user_id"], ctx.me)["name"], "state": "busy" if busy else c["state"],  # type: ignore[index]
                    "rest_hours": None if busy else c["rest_hours"], "backup": False, "reach": None})
    return [c for c in out if c["state"] != "busy"] + sorted((c for c in out if c["state"] == "busy"), key=lambda c: (c["name"], c["user_id"]))


def _slot_detail(ctx: Ctx, team: dict[str, Any], slot: Slot) -> dict[str, Any]:
    manage = ctx.rights.manages(team)
    join = _joiners(ctx, ch.candidates(ctx.board, slot), pp.Reachable(ctx.conn, ctx.board.active)) if manage and slot.b > ctx.board.now else [] if manage else _swappers(ctx, slot)
    return {"slot": ctx.board.slot_view(slot, ctx.me), "manage": manage, "can_join": join, "warnings": ctx.board.warnings([slot]), "tells": ctx.board.settings["tell_changes"] and slot.b > ctx.board.now and slot.day <= ctx.board.today + TOLD_DAYS}


def _freed(ctx: Ctx, slots: list[Slot], person: str, prefer: str | None = None) -> list[dict[str, Any]]:
    reach = pp.Reachable(ctx.conn, ctx.board.active)
    out = []
    for f in ch.freed(ctx.board, slots, person, prefer):
        h = ctx.board.slot_head(f["slot"])
        out.append({"team_id": h["team_id"], "team_name": ctx.board.teams[h["team_id"]]["name"], "day": h["day"], "part": h["part"], "part_name": h["part_name"], "start": h["start"],
                    "version": f["version"], "suggested_user_id": f["suggested_user_id"], "options": _joiners(ctx, f["options"], reach)})
    return out


TOLD_DAYS = dt.timedelta(days=31)


def _tell(before: Ctx, after: Ctx, team_ids: Iterable[str], wanted: bool) -> int:
    """The people whose slots of the next month changed hear about it once. How many people a message went to, with the new members."""
    ids, told = list(team_ids), {}  # type: ignore[var-annotated]
    lo, hi = before.board.today - dt.timedelta(days=1), before.board.today + TOLD_DAYS
    a = Board(before.conn, lo, hi)
    for tid in ids if wanted and after.board.settings["tell_changes"] else ():
        old = {s.key: s for s in before.board.slots(tid, lo, min(hi, before.board.hi))} if tid in before.board.teams else {}
        new = {s.key: s for s in a.slots(tid, lo, min(hi, before.board.hi))} if tid in a.teams else {}
        told[tid] = tl.changes(before.conn, a.teams.get(tid) or before.board.teams[tid], old, new, before.me, a.active, a.now)
    for tid in ids:
        for u in a.members.get(tid, {}):  # whoever was made a member hears of it in any case, once
            if u not in before.board.members.get(tid, {}) and u not in told.get(tid, ()) and u in a.active and u != before.me:
                tl.joined(before.conn, a.teams[tid], u)
                told.setdefault(tid, []).append(u)
    return len({u for v in told.values() for u in v})


# ---------------------------------------------------------------- reading

@router.get("/shift/access", **wire(W.ShiftAccess))
def access(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """SHIFT-ROSTER-2820: what the shell shows this person of the shift area."""
    held = set(permissions_anywhere(conn, principal))
    old = handover.switch_on(conn) and "reports.shift" in held
    out = {"enabled": False, "show": old, "tabs": ["now"] if old else [], "can_create_team": False, "can_configure": authorize(conn, principal, CONFIGURE, INSTALLATION).allowed,
           "teams": 0, "on_shift": False, "open_alerts": 0, "waiting_swaps": 0, "whatsapp_waiting": False}
    if not ss.load(conn)["enabled"]:
        return out
    ctx = Ctx(conn, principal)
    teams = ctx.rights.readable()
    member = any(ctx.rights.belongs(t) for t in teams)
    area = member or MANAGE in held or (VIEW in held and bool(teams))  # an upgrade puts nothing in a menu: `shift.view` shows it from the first team
    waiting = _asked_of_me(ctx, [t["id"] for t in teams])
    return {**out, "enabled": True, "show": area or old, "tabs": ["now", "board", "team"] if area else out["tabs"], "can_create_team": MANAGE in held, "teams": len(teams),
            "open_alerts": len(al.Viewer(conn, ctx.board, ctx.rights).rows(True)),
            "on_shift": any(ctx.me in ctx.board.on_now(t["id"]) for t in teams), "waiting_swaps": len(waiting), "whatsapp_waiting": member and pp.waiting_consent(conn, ctx.me)}


@router.get("/shift/now", **wire(W.ShiftNow))
def now(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """SHIFT-ROSTER-2820: who is on now in every team the person reads, who comes next, the own shift, the open events."""
    ctx = Ctx(conn, principal)
    b, teams, mine, out = ctx.board, ctx.rights.readable(), None, []
    site = ends.of_site(conn, ctx.rights)
    seen = ev.Viewer(conn, b, ctx.rights)
    own, running = None, []
    for t in teams:
        slot, nxt = b.around(t["id"])
        on = b.running(t["id"])
        running += on
        out.append({"team": _head(ctx, t), "slot": b.slot_view(slot, ctx.me) if slot else None, "also": [b.slot_view(s, ctx.me) for s in on if slot and s.key != slot.key], "next": b.slot_view(nxt, ctx.me) if nxt else None, "backup": b.person(t["backup_user_id"], ctx.me),
                    "can_record": seen.may(t, "record"), "can_end": bool(ends.slots_of(b, ctx.rights, t, site)), "handovers": [ends.view(conn, b, h, ctx.me) for h in ends.recent(conn, b, t["id"])]})
        slot = next((s for s in on if ctx.me in s.people), slot)
        role = "shift" if slot and ctx.me in slot.people else "backup" if slot and t["backup_user_id"] == ctx.me else None
        if slot and role and ctx.rights.alive and (mine is None or (mine["role"] == "backup" and role == "shift")):
            h, own = b.slot_head(slot), slot
            mine = {"team_id": t["id"], "role": role, **{k: h[k] for k in ("part_name", "start", "end", "from", "to")}, "remaining_min": int((slot.b - b.now).total_seconds() // 60),
                    "next_people": [b.person(u, ctx.me)["name"] for u in nxt.people if u in b.active] if nxt else []}  # type: ignore[index]
    ids = [t["id"] for t in teams]
    count = conn.execute(f"SELECT COUNT(*) FROM shift_events WHERE state = 'open' AND team_id IN ({','.join('?' * len(ids))})", ids).fetchone()[0]
    return {"zone": site_zone_name(conn), "at": iso_utc(b.now), "teams": out, "mine": mine, "can_end": site or any(t["can_end"] for t in out),
            "events": {"open": count, "can_record": any(seen.may(t, "record") for t in teams), "items": [seen.view(r) for r in ev.current(conn, ids)]},
            "planned": planned.view(conn, principal, b, ctx.rights, planned.window(b, own, running))}


def _asked_of_me(ctx: Ctx, team_ids: list[str]) -> list[dict[str, Any]]:
    """The requests that wait for this person's answer, however far ahead. One plan over their days, whatever their number: the shell asks often."""
    if not team_ids:
        return []
    rows = ctx.conn.execute(f"SELECT * FROM shift_swaps WHERE state = 'waiting' AND to_user_id = ? AND day >= ? AND team_id IN ({','.join('?' * len(team_ids))}) ORDER BY day, created_at, id LIMIT 50",
                            (ctx.me, (ctx.board.today - dt.timedelta(days=1)).isoformat(), *team_ids)).fetchall()
    if not rows:
        return []
    plan = Board(ctx.conn, day_of(rows[0]["day"]), day_of(rows[-1]["day"]))
    return [dict(r) for r in rows if ch.swap_state(dict(r), plan) == "waiting"]


def _swap_rows(ctx: Ctx, team_ids: list[str], days: tuple[str, str]) -> list[dict[str, Any]]:
    if not team_ids:
        return []
    where, args = f"team_id IN ({','.join('?' * len(team_ids))})", list(team_ids)
    where += " AND day BETWEEN ? AND ?"
    args += days
    return [dict(r) for r in ctx.conn.execute(f"SELECT * FROM shift_swaps WHERE {where} ORDER BY created_at DESC, id LIMIT 200", args).fetchall()]


@router.get("/shift/board", **wire(W.ShiftBoard))
def board(from_: str | None = Query(None, alias="from", max_length=10), days: int = Query(7, ge=1, le=31), team_id: str | None = Query(None, max_length=64),
          principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """SHIFT-ROSTER-2820: the slots of up to 31 days, what is missing from now on, the swaps of those days and every request that waits for this person's answer."""
    first = _day(from_, "from") if from_ is not None else None
    ctx = Ctx(conn, principal, first)
    b = ctx.board
    first = first or b.today - dt.timedelta(days=b.today.isoweekday() % 7)
    last = first + dt.timedelta(days=days - 1)
    ctx = Ctx(conn, principal, first, last)
    b = ctx.board
    teams = [ctx.rights.team(team_id)] if team_id else ctx.rights.readable()
    out, missing = [], []
    for t in teams:
        slots = b.slots(t["id"], first, last)
        view = b.version_on(t["id"], max(first, min(b.today, last))) or b.version_on(t["id"], last)
        out.append({"team": _head(ctx, t), "revision": t["revision"], "parts": _parts(view), "backup": b.person(t["backup_user_id"], ctx.me), "slots": [b.slot_view(s, ctx.me) for s in slots]})
        for s in slots:
            if s.b > b.now and b.have(s) < s.need:
                h = b.slot_head(s)
                missing.append((s.a, {**{k: h[k] for k in ("team_id", "day", "part", "part_name", "start")}, "team_name": t["name"], "have": b.have(s), "need": s.need}))
    swaps = [x for r in _swap_rows(ctx, [t["id"] for t in teams], (first.isoformat(), last.isoformat())) if (x := _swap(ctx, r)) is not None]
    shown = {x["id"] for x in swaps}
    more = [r for r in _asked_of_me(ctx, [t["id"] for t in teams]) if r["id"] not in shown]
    plans = {d: Ctx(conn, principal, day_of(d), day_of(d)) for d in {r["day"] for r in more}}  # each with its own days: the hours of rest look at the days around it only
    swaps += [x for r in more if (x := _swap(plans[r["day"]], r)) is not None]
    return {"zone": site_zone_name(conn), "from": first.isoformat(), "days": days, "at": iso_utc(b.now), "teams": out, "missing": [m for _a, m in sorted(missing, key=lambda x: x[0])], "swaps": swaps}


@router.get("/shift/people", **wire(W.ShiftPeople))
def people(team_id: str | None = Query(None, max_length=64), principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """SHIFT-ROSTER-2820: the people of the teams the person reads: how an alert reaches each, the next shift, an absence."""
    ctx = Ctx(conn, principal, None, Board(conn).today + dt.timedelta(days=14))
    teams = [ctx.rights.team(team_id)] if team_id else ctx.rights.readable()
    reach = pp.Reachable(conn, ctx.board.active)
    rows = [pp.view(ctx.board, ctx.rights, reach, u, teams) for u in dict.fromkeys(u for t in teams for u in ctx.board.crew(t["id"]))]
    return {"total": len(rows), "whatsapp_connected": None if any(r["whatsapp"] is None for r in rows) else sum(1 for r in rows if r["whatsapp"] == "connected"), "teams": [{"id": t["id"], "name": t["name"]} for t in teams], "people": rows}


def _person(ctx: Ctx, user_id: str) -> list[dict[str, Any]]:
    """The teams of a person this reader sees; none = 404."""
    teams = [t for t in ctx.rights.readable() if user_id in ctx.board.crew(t["id"])]
    if not teams:
        raise not_found()
    return teams


@router.get("/shift/people/{user_id}", **wire(W.ShiftPersonDetail))
def person(user_id: str, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """SHIFT-ROSTER-2820: one person - the ways an alert arrives, the next shifts, the absences."""
    ctx = Ctx(conn, principal, None, Board(conn).today + dt.timedelta(days=28))
    teams = _person(ctx, user_id)
    row = pp.view(ctx.board, ctx.rights, pp.Reachable(conn, ctx.board.active), user_id, teams)
    return {**row, "next_shifts": pp.ahead(ctx.board, user_id, {t["id"] for t in teams}), "absences": pp.absences(ctx.board, user_id, row["manage"] or row["me"])}


@router.get("/shift/users", **wire(W.ShiftUsers))
def users(q: str = Query("", max_length=80), principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """SHIFT-ROSTER-2820: the active users a manager can place, and an alert manager can choose as a step (`PUT /shift/alerts/steps`)."""
    ctx = Ctx(conn, principal)
    if not ctx.rights.manages_any() and not ctx.rights.holds(ALERTS_MANAGE, INSTALLATION):
        ctx.rights.refuse()
    total, ids = pp.users(conn, ctx.board, q)
    reach = pp.Reachable(conn, ctx.board.active)
    return {"total": total, "users": [{**ctx.board.person(u, ctx.me), "reach": reach.of(u)["reach"]} for u in ids]}  # type: ignore[dict-item]


@router.get("/shift/places", **wire(W.ShiftPlaces))
def places(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """SHIFT-ROSTER-2820: the places a team or an event of the person's teams can name."""
    ctx = Ctx(conn, principal)
    teams, r = ctx.rights.readable(), ctx.rights
    everywhere = any(t["scope_type"] == "installation" for t in teams)
    mine = {t["scope_id"] for t in teams}
    out, building = [{"type": "installation", "id": "*", "name": None, "team": True}] if r.holds(MANAGE, INSTALLATION) else [], ""
    for p in ev.places(conn, None):
        building = p["id"] if p["type"] == "building" else building
        team = p["type"] == "building" and r.holds(MANAGE, ("building", building))
        if everywhere or building in mine or r.holds(MANAGE, ("building", building)):
            out.append({**p, "team": team})
    return {"places": out}


# ---------------------------------------------------------------- a team

Day = Annotated[str, StringConstraints(pattern=r"^\d{4}-\d{2}-\d{2}$")]
Time = Annotated[str, StringConstraints(pattern=r"^([01]\d|2[0-3]):[0-5]\d$")]
UserId = Annotated[str, StringConstraints(min_length=1, max_length=128)]
Name = Annotated[str, StringConstraints(max_length=80)]


class _In(BaseModel):
    model_config = ConfigDict(extra="forbid")


class PartIn(_In):
    key: Literal["morning", "evening", "night", "day", "p1", "p2", "p3", "p4", "p5", "p6"]
    name: Annotated[str, StringConstraints(max_length=40)] = ""
    start: Time
    end: Time
    need: StrictInt = Field(ge=1, le=99)


class PatternIn(_In):
    from_day: Day
    days: list[Annotated[StrictInt, Field(ge=0, le=6)]] = Field(min_length=1, max_length=7)
    rotate_days: Literal[1, 2, 7]
    parts: list[PartIn] = Field(min_length=1, max_length=6)
    order: list[UserId | None] = Field(min_length=1, max_length=200)


class PlaceIn(_In):
    type: Literal["installation", "building"]
    id: Annotated[str, StringConstraints(max_length=64)]


Kinds = Annotated[list[Kind], Field(max_length=10)]
Minutes = Annotated[StrictInt, Field(ge=1, le=60)]


class TeamIn(_In):
    name: Name
    place: PlaceIn
    kinds: Kinds
    manager_user_id: UserId
    backup_user_id: UserId | None = None
    take_minutes: Minutes | None = None
    pattern: PatternIn
    notify: StrictBool = True


class TeamChange(_In):
    revision: StrictInt
    name: Name | None = None
    place: PlaceIn | None = None
    kinds: Kinds | None = None
    manager_user_id: UserId | None = None
    backup_user_id: UserId | None = None
    take_minutes: Minutes | None = None


def _clean_name(text: str) -> str:
    out = " ".join(clean_notes(text).split())
    if not out:
        raise bad("name")
    return out


def _checked_pattern(b: Board, p: PatternIn) -> dict[str, Any]:
    day = _day(p.from_day, "pattern.from_day")
    if day < b.today or day > b.today + dt.timedelta(days=366):
        raise bad("pattern.from_day")
    if len(set(p.days)) != len(p.days):
        raise bad("pattern.days")
    if len({x.key for x in p.parts}) != len(p.parts):
        raise bad("pattern.parts")
    who = [u for u in p.order if u is not None]
    if len(set(who)) != len(who) or any(u not in b.active for u in who):
        raise bad("pattern.order")
    out = p.model_dump()
    out["parts"] = [{**x, "name": " ".join(clean_notes(x["name"]).split())} for x in out["parts"]]
    out["days"] = sorted(p.days)
    return out


def _free_name(b: Board, name: str, but: str | None = None) -> None:
    if any(t["name"].casefold() == name.casefold() and t["id"] != but for t in b.teams.values()):
        raise conflict("shift_name_taken")


def _checked_place(ctx: Ctx, place: PlaceIn) -> tuple[str, str]:
    """The place exists and the person administers teams there."""
    if place.type == "installation":
        if place.id != "*":
            raise bad("place")
        target = INSTALLATION
    else:
        if ctx.conn.execute("SELECT 1 FROM buildings WHERE id = ? AND deleted_at IS NULL", (place.id,)).fetchone() is None:
            raise bad("place")
        target = ("building", place.id)
    require(ctx.conn, ctx.principal, MANAGE, target)
    return target


@router.get("/shift/teams", **wire(W.ShiftTeams))
def teams(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """SHIFT-ROSTER-2820: the teams the person reads."""
    ctx = Ctx(conn, principal)
    return {"teams": [_team(ctx, t) for t in ctx.rights.readable()]}


@router.post("/shift/teams", status_code=201, **wire(W.ShiftTeam))
def create_team(request: Request, body: TeamIn, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """SHIFT-ROSTER-2820: a new team with its first pattern (shift.manage in its place; audited)."""
    ctx = Ctx(conn, principal, None, Board(conn).today + dt.timedelta(days=31))
    b = ctx.board
    kind, sid = _checked_place(ctx, body.place)
    name = _clean_name(body.name)
    if len(set(body.kinds)) != len(body.kinds):
        raise bad("kinds")
    for f in ("manager_user_id", "backup_user_id"):
        if (u := getattr(body, f)) is not None and u not in b.active:
            raise bad(f)
    pattern = _checked_pattern(b, body.pattern)
    _free_name(b, name)
    tid, stamp = new_id(), iso_utc(b.now)
    conn.execute("INSERT INTO shift_teams(id, name, scope_type, scope_id, kinds_json, manager_user_id, backup_user_id, take_minutes, created_at, created_by, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                 (tid, name, kind, sid, json.dumps(body.kinds), body.manager_user_id, body.backup_user_id, body.take_minutes, stamp, ctx.me, stamp))
    who = [u for u in pattern["order"] if u]
    ch.join(conn, b, tid, who)
    ch.put_version(conn, tid, pattern["from_day"], {**pattern, "anchor_day": pattern["from_day"]}, ctx.me, b)
    after = ctx.again()
    told = _tell(ctx, after, [tid], body.notify)
    after.done(request, "shift.team.create", "shift_team", tid, place=kind, kinds=body.kinds, people=len(who), parts=len(pattern["parts"]), told=told)
    return {**_team(after, after.board.teams[tid]), "told": told}


@router.get("/shift/teams/{team_id}", **wire(W.ShiftTeam))
def team(team_id: str, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """SHIFT-ROSTER-2820: one team."""
    ctx = Ctx(conn, principal)
    return _team(ctx, ctx.rights.team(team_id))


ADMIN_FIELDS = ("place", "kinds", "manager_user_id")


@router.put("/shift/teams/{team_id}", **wire(W.ShiftTeam))
def update_team(team_id: str, request: Request, body: TeamChange, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """SHIFT-ROSTER-2820: the name, the backup and the time to take an alert (team manager); the place, the kinds, the manager, and a time that is
    longer than the one in force (shift.manage there)."""
    ctx = Ctx(conn, principal)
    b, given = ctx.board, body.model_fields_set - {"revision"}
    found = ctx.rights.administered(team_id) if given & set(ADMIN_FIELDS) else ctx.rights.managed(team_id)
    sets: dict[str, Any] = {}
    if "name" in given:
        sets["name"] = _clean_name(body.name or "")
        _free_name(b, sets["name"], team_id)
    if "place" in given:
        if body.place is None:
            raise bad("place")
        sets["scope_type"], sets["scope_id"] = _checked_place(ctx, body.place)
    if "kinds" in given:
        if body.kinds is None or len(set(body.kinds)) != len(body.kinds):
            raise bad("kinds")
        sets["kinds_json"] = json.dumps(body.kinds)
    for f in ("manager_user_id", "backup_user_id"):
        if f in given:
            u = getattr(body, f)
            if (u is None and f == "manager_user_id") or (u is not None and u not in b.active):
                raise bad(f)
            sets[f] = u
    if "take_minutes" in given:
        usual = b.settings["alerts"]["steps"][1]["after"]
        if (body.take_minutes or usual) > (found["take_minutes"] or usual):  # to make a critical alert wait longer than now, also by leaving it empty
            ctx.rights.administered(team_id)
        sets["take_minutes"] = body.take_minutes
    with _guard(conn):
        ch.touch(conn, found, body.revision, b)
    if sets:
        conn.execute(f"UPDATE shift_teams SET {', '.join(f'{k} = ?' for k in sets)} WHERE id = ?", (*sets.values(), team_id))
    was = {k: found[k] for k in ("manager_user_id", "backup_user_id", "take_minutes") if k in sets and sets[k] != found[k]}
    ctx.done(request, "shift.team.update", "shift_team", team_id, changed=sorted(given), before=was, after={k: sets[k] for k in was})
    after = ctx.again()
    return _team(after, after.rights.team(team_id))


@router.delete("/shift/teams/{team_id}", **wire(W.ShiftDone))
def close_team(team_id: str, request: Request, revision: int = Query(...), principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """SHIFT-ROSTER-2820: close a team (shift.manage in its place). Its history stays; its kinds go back to whoever receives them without a team."""
    ctx = Ctx(conn, principal)
    found = ctx.rights.administered(team_id)
    with _guard(conn):
        ch.touch(conn, found, revision, ctx.board)
    stamp = iso_utc(ctx.board.now)
    conn.execute("UPDATE shift_teams SET closed_at = ? WHERE id = ?", (stamp, team_id))
    conn.execute("UPDATE shift_swaps SET state = 'cancelled', answered_at = ? WHERE team_id = ? AND state = 'waiting'", (stamp, team_id))
    ctx.done(request, "shift.team.close", "shift_team", team_id)
    return {"ok": True}


class PatternChange(_In):
    revision: StrictInt
    pattern: PatternIn
    notify: StrictBool = True


@router.put("/shift/teams/{team_id}/pattern", **wire(W.ShiftTeam))
def update_pattern(team_id: str, request: Request, body: PatternChange, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """SHIFT-ROSTER-2820: the hours, the numbers and the rotation from a day on (team manager). What was worked before does not change."""
    ctx = Ctx(conn, principal, None, Board(conn).today + dt.timedelta(days=31))
    found = ctx.rights.managed(team_id)
    pattern = _checked_pattern(ctx.board, body.pattern)
    with _guard(conn):
        ch.touch(conn, found, body.revision, ctx.board)
        ch.new_pattern(conn, ctx.board, found, pattern, ctx.me)
    after = ctx.again()
    told = _tell(ctx, after, [team_id], body.notify)
    ctx.done(request, "shift.pattern.update", "shift_team", team_id, from_day=pattern["from_day"], parts=len(pattern["parts"]), rotate_days=pattern["rotate_days"], people=sum(1 for u in pattern["order"] if u), told=told)
    return {**_team(after, after.rights.team(team_id)), "told": told}


class PlanIn(_In):
    team_id: Annotated[str, StringConstraints(max_length=64)] | None = None
    pattern: PatternIn
    days: StrictInt = Field(14, ge=1, le=31)


@router.post("/shift/plan", **wire(W.ShiftPlan))
def plan(body: PlanIn, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """SHIFT-ROSTER-2820: the board of a pattern before it is saved: the slots, the shifts of each person, what to look at. Writes nothing."""
    ctx = Ctx(conn, principal)
    pattern = _checked_pattern(ctx.board, body.pattern)
    first = day_of(pattern["from_day"])
    last = first + dt.timedelta(days=body.days - 1)
    ctx = Ctx(conn, principal, first, last)
    b = ctx.board
    if body.team_id is not None:
        ctx.rights.managed(body.team_id)
    elif not ctx.rights.manages_any():
        ctx.rights.refuse()
    tid = body.team_id or "new"
    b.teams.setdefault(tid, {"id": tid, "name": "", "scope_type": "installation", "scope_id": "*", "kinds": [], "manager_user_id": ctx.me, "backup_user_id": None, "take_minutes": None, "revision": 0})
    b.members.setdefault(tid, {})
    b.versions[tid] = [v for v in b.versions.get(tid, []) if v["from_day"] < pattern["from_day"]] + [{**pattern, "anchor_day": pattern["from_day"]}]
    for store in (b.changes, b.needs):
        for key in [k for k in store if k[0] == tid and k[1] >= pattern["from_day"]]:
            del store[key]
    b._fresh()
    slots = b.slots(tid, first, last)
    reach = pp.Reachable(conn, b.active)
    counts = [{"user_id": u, "name": b.person(u, ctx.me)["name"], "shifts": sum(1 for s in slots if u in s.people), "reach": reach.of(u)["reach"]} for u in pattern["order"] if u]  # type: ignore[index]
    rests = [h for s in slots for u in s.people if (h := b.rest(u, s)[0]) is not None]
    quiet = [{"code": "not_reached", "user_id": c["user_id"], "name": c["name"], "team_id": None, "day": None, "part": None, "hours": None, "count": None} for c in counts if c["reach"] == "none"]
    if body.team_id is not None and b.teams[tid]["backup_user_id"] is None:
        quiet.append({"code": "no_backup", "user_id": None, "name": None, "team_id": tid, "day": None, "part": None, "hours": None, "count": None})
    return {"slots": [b.slot_view(s, ctx.me) for s in slots], "counts": counts, "total": sum(s.need for s in slots), "full": sum(min(s.need, b.have(s)) for s in slots),
            "min_rest_hours": min(rests, default=None), "warnings": [*quiet, *b.warnings(slots)]}


class MembersIn(_In):
    revision: StrictInt
    user_ids: list[UserId] = Field(min_length=1, max_length=100)
    in_order: StrictBool = True


@router.post("/shift/teams/{team_id}/members", **wire(W.ShiftTeam))
def add_members(team_id: str, request: Request, body: MembersIn, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """SHIFT-ROSTER-2820: add people: in the first open places of the order and then at its end from tomorrow on, or without a place."""
    ctx = Ctx(conn, principal, None, Board(conn).today + dt.timedelta(days=31))
    b, found = ctx.board, ctx.rights.managed(team_id)
    if len(set(body.user_ids)) != len(body.user_ids) or any(u not in b.active for u in body.user_ids):
        raise bad("user_ids")
    with _guard(conn):
        ch.touch(conn, found, body.revision, b)
    new = ch.join(conn, b, team_id, body.user_ids)
    if body.in_order:
        first = b.today + dt.timedelta(days=1)
        versions = {v["from_day"]: v for v in b.versions[team_id] if v["from_day"] > first.isoformat()}
        if (v := b.version_on(team_id, first)) is not None:
            versions[first.isoformat()] = v
        for day, v in versions.items():
            add = [u for u in body.user_ids if u not in v["order"]]
            if add:
                ch.put_version(conn, team_id, day, rotation.joined(v, day_of(day), add), ctx.me, b)
        if versions:
            ch._hold(conn, b, team_id, first, ctx.me)
    after = ctx.again()
    told = _tell(ctx, after, [team_id], True)
    ctx.done(request, "shift.member.add", "shift_team", team_id, people=len(new), in_order=body.in_order, told=told)
    return {**_team(after, after.rights.team(team_id)), "told": told}


class Replacement(_In):
    team_id: Annotated[str, StringConstraints(max_length=64)]
    day: Day
    part: Annotated[str, StringConstraints(max_length=16)]
    version: Annotated[str, StringConstraints(max_length=64)]
    user_id: UserId | None


class LeaveIn(_In):
    revision: StrictInt
    from_day: Day
    mode: Literal["share", "replace", "empty"]
    replace_with: UserId | None = None
    replacements: list[Replacement] | None = Field(None, max_length=500)
    from_running: StrictBool = False
    dry_run: StrictBool = False
    notify: StrictBool = True


def _running(board: Board, team_id: str, user_id: str, day: dt.date) -> list[dict[str, Any]]:
    """The slots that run now with a person who leaves today: they stay to the end, unless the manager takes them off (`from_running`)."""
    return _stays(board, [s for s in board.running(team_id) if user_id in s.people], user_id) if day == board.today else []


def _stays(board: Board, slots: list[Slot], user_id: str) -> list[dict[str, Any]]:
    return [{"slot": {"team_id": s.team_id, "day": s.day.isoformat(), "part": s.part["key"]}, "to": iso_utc(s.b), "alone": not any(u in board.active for u in s.people if u != user_id)}
            for s in slots]


@router.post("/shift/teams/{team_id}/members/{user_id}/leave", **wire(W.ShiftFreed))
def leave(team_id: str, user_id: str, request: Request, body: LeaveIn, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """SHIFT-ROSTER-2820: a person leaves the team: who takes the shifts of the next 14 days, and what becomes of the place. `dry_run` shows and writes nothing."""
    day = _day(body.from_day, "from_day")
    ctx = Ctx(conn, principal, None, ch.horizon(conn, team_id, max(Board(conn).today, min(day, dt.date(2099, 1, 1))) + dt.timedelta(days=31)))
    b, found = ctx.board, ctx.rights.managed(team_id)
    if user_id not in b.members[team_id]:
        raise not_found()
    if not b.today <= day <= b.today + dt.timedelta(days=366):
        raise bad("from_day")
    if (body.mode == "replace") != (body.replace_with is not None) or (body.replace_with is not None and (body.replace_with == user_id or body.replace_with not in b.active)):
        raise bad("replace_with")
    if body.from_running and day != b.today:
        raise bad("from_running")
    slots = ch.leave_slots(b, team_id, user_id, day)
    if body.dry_run:
        if body.replace_with and body.replace_with not in b.members[team_id]:
            b.members[team_id][body.replace_with] = ""  # the one who comes instead is a candidate already
        return {"id": None, "saved": False, "slots": _freed(ctx, slots, user_id, body.replace_with), "warnings": [], "running": _running(b, team_id, user_id, day),
                "tells": b.settings["tell_changes"], "told": 0}
    with _guard(conn):
        ch.touch(conn, found, body.revision, b)
        ch.leave(conn, b, found, user_id, day, body.mode, body.replace_with, [r.model_dump() for r in body.replacements] if body.replacements is not None else None, ctx.me,
                 body.from_running)
    after = ctx.again()
    told = _tell(ctx, after, [team_id], body.notify)
    ctx.done(request, "shift.member.leave", "shift_team", team_id, user_id=user_id, from_day=body.from_day, mode=body.mode, slots=len(slots), from_running=body.from_running, told=told)
    return {"id": None, "saved": True, "slots": [], "warnings": after.board.warnings([s for x in slots if (s := after.board.slot(*(team_id, x.day, x.part["key"]))) is not None]),
            "running": _running(after.board, team_id, user_id, day), "tells": b.settings["tell_changes"], "told": told}


# ---------------------------------------------------------------- one slot

def _slot(ctx: Ctx, team_id: str, day: dt.date, part: str) -> Slot:
    s = ctx.board.slot(team_id, day, part) if part in PART_KEYS else None
    if s is None:
        raise not_found()
    return s


@router.get("/shift/teams/{team_id}/slots/{day}/{part}", **wire(W.ShiftSlotDetail))
def slot(team_id: str, day: str, part: str, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """SHIFT-ROSTER-2820: one slot and, for a manager, who can join it with the rest each person would have."""
    d = _day(day, "day")
    ctx = Ctx(conn, principal, d, d)
    return _slot_detail(ctx, ctx.rights.team(team_id), _slot(ctx, team_id, d, part))


class SlotIn(_In):
    version: Annotated[str, StringConstraints(max_length=64)]
    people: list[UserId] = Field(max_length=200)
    need: StrictInt = Field(ge=1, le=99)
    apply: Literal["once", "onward"] = "once"
    notify: StrictBool = True


@router.put("/shift/teams/{team_id}/slots/{day}/{part}", **wire(W.ShiftSlotDetail))
def edit_slot(team_id: str, day: str, part: str, request: Request, body: SlotIn, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """SHIFT-ROSTER-2820: the people and the number of one slot, for this once or from here on (team manager). Too little rest or too few people is a warning in the answer."""
    d = _day(day, "day")
    today = Board(conn).today
    ctx = Ctx(conn, principal, min(d, today), ch.horizon(conn, team_id, max(d, today) + dt.timedelta(days=31)) if body.apply == "onward" else max(d, today))
    found = ctx.rights.managed(team_id)
    old = _slot(ctx, team_id, d, part)
    with _guard(conn):
        ch.edit_slot(conn, ctx.board, found, d, part, body.version, body.people, body.need, body.apply == "onward", ctx.me)
    after = ctx.again()
    new = _slot(after, team_id, d, part)
    told = _tell(ctx, after, [team_id], body.notify)
    ctx.done(request, "shift.slot.update", "shift_team", team_id, day=day, part=part, apply=body.apply, need=[old.need, new.need], added=len(set(new.people) - set(old.people)),
             removed=len(set(old.people) - set(new.people)), told=told)
    return _slot_detail(after, after.rights.team(team_id), new)


# ---------------------------------------------------------------- absences

class AbsenceIn(_In):
    user_id: UserId
    from_day: Day
    to_day: Day
    reason: Literal["vacation", "sick", "reserve", "other"]
    dry_run: StrictBool = False
    replacements: list[Replacement] | None = Field(None, max_length=500)
    from_running: StrictBool = False
    notify: StrictBool = True


def _all_managed(ctx: Ctx, user_id: str) -> list[str]:
    """An absence covers every team of the person: the caller runs all of them."""
    for t in _person(ctx, user_id):
        ctx.rights.managed(t["id"])
    for t in ctx.board.teams.values():
        if user_id in ctx.board.crew(t["id"]) and not ctx.rights.manages(t):
            ctx.rights.refuse(t if ctx.rights.reads(t) else None)  # the answer names no team the person cannot see
    return [t["id"] for t in ctx.board.teams.values() if user_id in ctx.board.crew(t["id"])]


@router.post("/shift/absences", status_code=201, **wire(W.ShiftFreed))
def absence(request: Request, response: Response, body: AbsenceIn, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """SHIFT-ROSTER-2820: a person is away: the shifts that are freed with a suggestion for each (`dry_run`, 200), or the save with who comes instead (201)."""
    lo, hi = _day(body.from_day, "from_day"), _day(body.to_day, "to_day")
    today = Board(conn).today
    if hi < lo or hi < today or (hi - lo).days > 366 or lo < today - dt.timedelta(days=366) or hi > today + dt.timedelta(days=731):
        raise bad("to_day")
    ctx = Ctx(conn, principal, min(lo, today), hi)
    ids = _all_managed(ctx, body.user_id)
    slots = ch.absence_slots(ctx.board, body.user_id, lo, hi)
    if body.from_running and not lo <= today <= hi:
        raise bad("from_running")
    # a night that began before the first day is not covered by the absence: the person stays to its end, unless the manager takes them off
    off = [s for t in ids for s in ctx.board.running(t) if body.user_id in s.people and s.day < lo] if lo <= today <= hi else []
    tells = ctx.board.settings["tell_changes"]
    if body.dry_run:
        response.status_code = 200
        return {"id": None, "saved": False, "slots": _freed(ctx, slots, body.user_id), "warnings": [], "running": _stays(ctx.board, off, body.user_id), "tells": tells, "told": 0}
    with _guard(conn):
        aid = ch.absence(conn, ctx.board, body.user_id, lo, hi, body.reason, [r.model_dump() for r in body.replacements] if body.replacements is not None else None, ctx.me,
                         off if body.from_running else None)
    after = ctx.again()
    told = _tell(ctx, after, ids, body.notify)
    ctx.done(request, "shift.absence.create", "shift_absence", aid, user_id=body.user_id, days=(hi - lo).days + 1, slots=len(slots), from_running=body.from_running, told=told)
    return {"id": aid, "saved": True, "slots": [], "warnings": after.board.warnings([s for x in slots if (s := after.board.slot(x.team_id, x.day, x.part["key"])) is not None]),
            "running": [] if body.from_running else _stays(ctx.board, off, body.user_id), "tells": tells, "told": told}


@router.delete("/shift/absences/{absence_id}", **wire(W.ShiftDone))
def cancel_absence(absence_id: str, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """SHIFT-ROSTER-2820: the person is back: the shifts that have not begun are theirs again, and who came instead leaves them."""
    r = conn.execute("SELECT * FROM shift_absences WHERE id = ? AND cancelled_at IS NULL", (absence_id,)).fetchone()
    if r is None:
        Ctx(conn, principal)
        raise not_found()
    ctx = Ctx(conn, principal, None, max(day_of(r["to_day"]), Board(conn).today))
    ids = _all_managed(ctx, r["user_id"])
    ch.cancel_absence(conn, ctx.board, dict(r))
    told = _tell(ctx, ctx.again(), ids, True)
    ctx.done(request, "shift.absence.cancel", "shift_absence", absence_id, user_id=r["user_id"], told=told)
    return {"ok": True}


# ---------------------------------------------------------------- swaps

SWAP_AHEAD = dt.timedelta(days=366)


class SwapIn(_In):
    team_id: Annotated[str, StringConstraints(max_length=64)]
    day: Day
    part: Annotated[str, StringConstraints(max_length=16)]
    from_user_id: UserId | None = None
    to_user_id: UserId
    note: Annotated[str, StringConstraints(max_length=200)] | None = None


def _swap_ctx(conn: sqlite3.Connection, principal: Principal, swap_id: str) -> tuple[Ctx, dict[str, Any], dict[str, Any]]:
    r = conn.execute("SELECT * FROM shift_swaps WHERE id = ?", (swap_id,)).fetchone()
    if r is None:
        Ctx(conn, principal)
        raise not_found()
    d = day_of(r["day"])
    ctx = Ctx(conn, principal, d, d)
    return ctx, dict(r), ctx.rights.team(r["team_id"])


def _swap_answer(ctx: Ctx, swap_id: str) -> dict[str, Any]:
    after = ctx.again()
    out = _swap(after, dict(after.conn.execute("SELECT * FROM shift_swaps WHERE id = ?", (swap_id,)).fetchone()))
    if out is None:
        raise not_found()
    return out


@router.post("/shift/swaps", status_code=201, **wire(W.ShiftSwap))
def ask_swap(request: Request, body: SwapIn, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """SHIFT-ROSTER-2820: ask another person of the team to take a slot. The slot changes only when they agree."""
    d = _day(body.day, "day")
    if d > Board(conn).today + SWAP_AHEAD:
        raise bad("day")
    ctx = Ctx(conn, principal, d, d)
    found = ctx.rights.team(body.team_id)
    giver = body.from_user_id or ctx.me
    if giver != ctx.me and not ctx.rights.manages(found):
        ctx.rights.refuse(found)
    note = clean_notes(body.note) if body.note else None
    with _guard(conn):
        sid = ch.ask_swap(conn, ctx.board, found, d, body.part, giver, body.to_user_id, note or None, ctx.me, plain=not ctx.rights.manages(found))
    slot_ = _slot(ctx, body.team_id, d, body.part)
    if body.to_user_id != ctx.me:
        tl.tell(conn, "shift.swap_asked", body.to_user_id, found, [slot_], link=tl.changes_link(slot_))
    if giver != ctx.me and giver in ctx.board.active:
        tl.tell(conn, "shift.swap_for_you", giver, found, [slot_], link=tl.changes_link(slot_))
    ctx.done(request, "shift.swap.request", "shift_swap", sid, team_id=body.team_id, day=body.day, part=body.part, own=giver == ctx.me, from_user_id=giver, to_user_id=body.to_user_id)
    return _swap_answer(ctx, sid)


class SwapAnswer(_In):
    agree: StrictBool


@router.post("/shift/swaps/{swap_id}/answer", **wire(W.ShiftSwap))
def answer_swap(swap_id: str, request: Request, body: SwapAnswer, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """SHIFT-ROSTER-2820: the person who was asked agrees or not."""
    ctx, row, found = _swap_ctx(conn, principal, swap_id)
    if row["to_user_id"] != ctx.me:
        ctx.rights.refuse(found)
    slot_ = ctx.board.slot(row["team_id"], day_of(row["day"]), row["part"])
    with _guard(conn):
        ch.answer_swap(conn, ctx.board, row, body.agree)
    if slot_ is not None and row["from_user_id"] in ctx.board.active:
        tl.tell(conn, "shift.swap_agreed" if body.agree else "shift.swap_declined", row["from_user_id"], found, [slot_])
    ctx.done(request, "shift.swap.answer", "shift_swap", swap_id, team_id=row["team_id"], agree=body.agree, from_user_id=row["from_user_id"], to_user_id=row["to_user_id"], asked_by=row["created_by"])
    return _swap_answer(ctx, swap_id)


@router.delete("/shift/swaps/{swap_id}", **wire(W.ShiftDone))
def cancel_swap(swap_id: str, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """SHIFT-ROSTER-2820: withdraw a request nobody answered (who asked, or the team manager)."""
    ctx, row, found = _swap_ctx(conn, principal, swap_id)
    if row["from_user_id"] != ctx.me and not ctx.rights.manages(found):
        ctx.rights.refuse(found)
    if conn.execute("UPDATE shift_swaps SET state = 'cancelled', answered_at = ? WHERE id = ? AND state = 'waiting'", (iso_utc(ctx.board.now), swap_id)).rowcount != 1:
        raise conflict("shift_swap_closed")
    ctx.done(request, "shift.swap.cancel", "shift_swap", swap_id, team_id=row["team_id"])
    return {"ok": True}


# ---------------------------------------------------------------- a person's number

class PhoneIn(_In):
    phone: Annotated[str, StringConstraints(max_length=40)] | None = None


@router.post("/shift/people/{user_id}/whatsapp", **wire(W.ShiftPersonDetail))
def connect_whatsapp(user_id: str, request: Request, body: PhoneIn, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """SHIFT-ROSTER-2820: record the number of a worker who has none and ask them to confirm in the app; without `phone`, ask again. A number that exists is not replaced here
    unless the caller manages the directory: whoever runs a team must not turn somebody's messages to another phone."""
    from ..services import notify_whatsapp as wa
    from ..services import step_up
    from ..services.tickets import staff_links
    from ..services.tickets.access import Viewer, module_on

    ctx = Ctx(conn, principal, None, Board(conn).today + dt.timedelta(days=28))
    teams = _person(ctx, user_id)
    mine = [t for t in teams if ctx.rights.manages(t)]
    if not mine:
        ctx.rights.refuse(teams[0])
    if user_id not in ctx.board.active:
        raise bad("user_id")
    has = wa.raw_number(conn, user_id) is not None
    if body.phone is None and not has:
        raise conflict("no_address")
    if body.phone is not None:
        kept = staff_links.directory_row(conn, user_id)  # the row that is written; its number counts also while the row is switched off
        if has or (kept is not None and kept["phone_e164"]):
            if not authorize(conn, principal, "tickets.configure", INSTALLATION).allowed:
                raise conflict("shift_phone_exists")
            step_up.on_grant(conn, principal, "tickets.configure")  # PERMISSION-CHECKS-2820: another number for a person, as in the ticket settings
        if not any(ch.isdigit() for ch in body.phone) or (kept is not None and not kept["active"]):
            raise bad("phone")  # nothing is written: such a number would not be used
        try:
            staff_links.set_mobile_checked(conn, Viewer(conn, principal), user_id, {"phone": body.phone}, _rid(request), {"via": "shift"})
        except ApiError as exc:  # the key of the numbers is made when the tickets module is first switched on; before that nothing is missing or broken
            raise conflict("shift_whatsapp_off") if exc.code == "module_key_missing" and not module_on(conn) else exc
        if wa.raw_number(conn, user_id) is None:
            raise bad("phone")
    if user_id != ctx.me:
        tl.tell(conn, "shift.whatsapp_asked", user_id, mine[0], [], link="#/system/notifications")
    ctx.done(request, "shift.whatsapp.request", "user", user_id, recorded=body.phone is not None)
    row = pp.view(ctx.board, ctx.rights, pp.Reachable(conn, ctx.board.active), user_id, teams)
    return {**row, "next_shifts": pp.ahead(ctx.board, user_id, {t["id"] for t in teams}), "absences": pp.absences(ctx.board, user_id, True)}


@router.post("/shift/people/{user_id}/call", **wire(W.ShiftTel))
def call(user_id: str, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """SHIFT-ROSTER-2820: the number to dial, for the people of the same running shift and the team manager. Every reading is written down, without the number."""
    from ..services import notify_whatsapp as wa

    ctx = Ctx(conn, principal)
    teams = _person(ctx, user_id)
    if not pp.can_call(ctx.board, ctx.rights, user_id, teams):
        ctx.rights.refuse(teams[0])
    found = wa.raw_number(conn, user_id)
    if found is None:
        raise conflict("no_address")
    ctx.done(request, "shift.phone.view", "user", user_id)
    return {"tel": f"+{found.digits}"}


# ---------------------------------------------------------------- settings

class WhoIn(_In):
    on_shift: StrictBool | None = None
    manager: StrictBool | None = None
    backup: StrictBool | None = None
    members: StrictBool | None = None


class EventsRules(_In):
    record: WhoIn | None = None
    close: WhoIn | None = None


class RestRules(_In):
    warn: StrictBool | None = None
    hours: StrictInt | None = Field(None, ge=ss.RANGES["rest_hours"][0], le=ss.RANGES["rest_hours"][1])


class AlertRules(_In):
    severities: Literal["critical", "alert"] | None = None
    ring_everyone: list[Annotated[str, StringConstraints(max_length=128)]] | None = Field(None, max_length=ss.RING_MAX)


class TaskRules(_In):
    tell_nobody: StrictBool | None = None


class SettingsIn(_In):
    revision: StrictInt
    enabled: StrictBool | None = None
    events: EventsRules | None = None
    end_by: Literal["on_shift", "manager"] | None = None
    rest: RestRules | None = None
    alerts: AlertRules | None = None
    tell_changes: StrictBool | None = None
    tasks: TaskRules | None = None


def _settings(conn: sqlite3.Connection) -> dict[str, Any]:
    v = ss.load(conn)
    b = Board(conn)
    b = Board(conn, b.today, b.today + dt.timedelta(days=14))
    short = sum(1 for t in b.teams for s in b.slots(t, b.today, b.today + dt.timedelta(days=13)) if s.b > b.now for u in s.people
                if (h := b.rest(u, s)[0]) is not None and h < v["rest"]["hours"]) if v["enabled"] else 0
    return {**v, "ranges": ss.RANGES, "short_rest_next_14_days": short, "alert_choices": al.choices(conn)}


@router.get("/shift/settings", **wire(W.ShiftSettings))
def get_settings(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """SHIFT-ROSTER-2820: the settings of the area (system.configure)."""
    require(conn, principal, CONFIGURE, INSTALLATION)
    return _settings(conn)


@router.put("/shift/settings", **wire(W.ShiftSettings))
def put_settings(request: Request, body: SettingsIn, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """SHIFT-ROSTER-2820: a partial change of the settings (system.configure; audited with the names of what changed)."""
    require(conn, principal, CONFIGURE, INSTALLATION)
    if body.alerts and body.alerts.ring_everyone is not None:
        body.alerts.ring_everyone = sorted(set(body.alerts.ring_everyone))
        known = {c["key"] for c in al.choices(conn)} | set(ss.load(conn)["alerts"]["ring_everyone"])  # one that was marked and is off or gone may stay
        if set(body.alerts.ring_everyone) - known:
            raise bad("alerts.ring_everyone")
    was = ss.load(conn)
    try:
        changed = ss.save(conn, body.model_dump(exclude_none=True, exclude={"revision"}), body.revision)
    except ss.Conflict:
        raise ApiError(412, "settings_conflict", "ההגדרות השתנו בינתיים. יש לרענן ולנסות שוב.") from None
    audit(conn, actor=principal, action="shift.settings.update", decision="allowed", resource_type="settings", resource_id=ss.KEY, request_id=_rid(request), details={"changed": changed, **ss.difference(was, ss.load(conn))})
    return _settings(conn)
