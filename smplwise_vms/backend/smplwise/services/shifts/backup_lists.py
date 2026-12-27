"""SHIFT-ROSTER-2820: the shift area in the project backup (contract, section 11).

The plan travels: the teams, their members, the hours, the rotation, the changed slots, the absences, the swaps. What happened does not - the events, the
alerts and who took them stay where they happened, as the handovers do. The kind of an absence (a sickness) never leaves either.

A person of the archive who has no account here stays in the plan under the name they had, as "not linked". Nobody else is ever put in their place, not
even a person with the same name: the manager does it. An archive is unsigned, so a row the area could not read is left out."""
from __future__ import annotations

import json
import sqlite3
from collections.abc import Callable
from typing import Any

from ...db import ID_RE
from ..tickets.store import display_names
from .board import PART_KEYS, Board, day_of
from .settings import KEY

TEAM_TABLES = ("shift_members", "shift_patterns", "shift_slots", "shift_slot_people", "shift_swaps")
PROJECT = ["shift_teams", *TEAM_TABLES, "shift_absences"]
KEEP_WHEN_ABSENT = frozenset(PROJECT)
NEVER = frozenset({"shift_events", "shift_handover_events", "shift_team_handovers", "shift_alerts", "shift_alert_people"})
KEPT_SETTINGS = (KEY,)  # with the teams, when the archive does not know them
Rows = dict[str, list[dict[str, Any]]]


# ---------------------------------------------------------------- out

def export(conn: sqlite3.Connection, data: Rows) -> None:
    """Make the archive's part whole, in place: the name of a manager or a backup who is no member, no kind of absence and no note of a swap."""
    if "shift_teams" not in data:
        return
    known = {(m["team_id"], m["user_id"]) for m in data["shift_members"]}
    more = [(t, u) for t in data["shift_teams"] for u in dict.fromkeys((t["manager_user_id"], t["backup_user_id"])) if u and (t["id"], u) not in known]
    names = display_names(conn, [u for _t, u in more])
    for t, u in more:
        if (name := names.get(u, u)) != u:  # as somebody who left: a name, and no place in the team
            data["shift_members"].append({"team_id": t["id"], "user_id": u, "user_name": name, "joined_at": t["created_at"], "left_at": t["created_at"]})
    for a in data["shift_absences"]:
        a.pop("reason", None)
    for x in data["shift_swaps"]:  # free words to a colleague, often about health
        x.pop("note", None)


# ---------------------------------------------------------------- in

def _text(v: Any) -> bool:
    return isinstance(v, str) and 0 < len(v) <= 200


def _maybe(v: Any) -> bool:
    return v is None or _text(v)


def _id(v: Any) -> bool:
    return isinstance(v, str) and ID_RE.fullmatch(v) is not None


def _day(v: Any) -> bool:
    try:
        return isinstance(v, str) and day_of(v) is not None
    except ValueError:
        return False


def _int(v: Any, lo: int, hi: int) -> bool:
    return isinstance(v, int) and not isinstance(v, bool) and lo <= v <= hi


def _kinds(v: Any) -> bool:
    try:
        kinds = json.loads(v)
    except (TypeError, ValueError):
        return False
    return isinstance(kinds, list) and all(isinstance(k, str) for k in kinds)


def _body(row: dict[str, Any]) -> bool:
    """The same rules as a pattern that is saved on the screen."""
    from ...routers.shift_roster import PatternIn

    try:
        body = json.loads(row["body_json"])
        if not _day(body.pop("anchor_day")):
            return False
        p = PatternIn.model_validate({**body, "from_day": row["from_day"]})
    except (AttributeError, KeyError, TypeError, ValueError):  # pydantic's error is a ValueError
        return False
    who = [u for u in p.order if u is not None]
    return len({x.key for x in p.parts}) == len(p.parts) and len(set(p.days)) == len(p.days) and len(set(who)) == len(who)


def _slot(r: dict[str, Any]) -> bool:
    return _day(r.get("day")) and isinstance(r.get("part"), str) and r["part"] in PART_KEYS


def _one(v: Any, *choices: str) -> bool:
    return isinstance(v, str) and v in choices


FITS: dict[str, Callable[[dict[str, Any]], bool]] = {
    "shift_teams": lambda r: _id(r.get("id")) and _text(r.get("name")) and _one(r.get("scope_type"), "installation", "building") and _text(r.get("scope_id")) and _kinds(r.get("kinds_json"))
    and _text(r.get("manager_user_id")) and _maybe(r.get("backup_user_id")) and (r.get("take_minutes") is None or _int(r["take_minutes"], 1, 60)) and _int(r.get("revision"), 1, 2 ** 53)
    and _text(r.get("created_at")) and _text(r.get("created_by")) and _text(r.get("updated_at")) and _maybe(r.get("closed_at")),
    "shift_members": lambda r: _text(r.get("user_id")) and _text(r.get("user_name")) and _text(r.get("joined_at")) and _maybe(r.get("left_at")),
    "shift_patterns": lambda r: _day(r.get("from_day")) and _body(r) and _text(r.get("created_at")) and _text(r.get("created_by")),
    "shift_slots": lambda r: _slot(r) and _int(r.get("need"), 0, 99),
    "shift_slot_people": lambda r: _slot(r) and _text(r.get("user_id")) and _one(r.get("action"), "add", "drop") and _one(r.get("via"), "change", "swap", "absence")
    and _maybe(r.get("ref_id")) and _text(r.get("by_user_id")) and _text(r.get("at")),
    "shift_swaps": lambda r: _id(r.get("id")) and _slot(r) and _text(r.get("from_user_id")) and _text(r.get("to_user_id"))
    and _one(r.get("state"), "waiting", "agreed", "declined", "cancelled") and _text(r.get("created_at")) and _text(r.get("created_by")) and _maybe(r.get("answered_at")),
    "shift_absences": lambda r: _id(r.get("id")) and _text(r.get("user_id")) and _day(r.get("from_day")) and _day(r.get("to_day")) and _text(r.get("created_at"))
    and _text(r.get("created_by")) and _maybe(r.get("cancelled_at")),
}


def take_in(conn: sqlite3.Connection, data: Rows, merge: bool) -> tuple[dict[str, int], list[str]]:
    """Before anything is deleted: the archive's rows as they may be written, in place. ({table: damaged rows}, the teams of a merge that stay out because an
    open team here has their name). A merge adds whole teams only: to a team that is here nothing is added, so nobody who left it comes back."""
    if not any(t in data for t in PROJECT):
        return {}, []
    bad: dict[str, int] = {}
    here = {r["id"]: r for r in conn.execute("SELECT id, name, closed_at FROM shift_teams").fetchall()}
    teams = {r["id"] for r in data["shift_teams"] if isinstance(r, dict) and FITS["shift_teams"](r)} if "shift_teams" in data else set(here)
    for t in PROJECT:
        if t in data:
            keep = [r for r in data[t] if isinstance(r, dict) and FITS[t](r) and (t not in TEAM_TABLES or (_text(r.get("team_id")) and r["team_id"] in teams))]
            if len(keep) < len(data[t]):
                bad[t] = len(data[t]) - len(keep)
            data[t][:] = keep
    twice: dict[str, str] = {}
    if merge:
        taken = {r["name"].casefold() for r in here.values() if r["closed_at"] is None}
        twice = {r["id"]: r["name"] for r in data.get("shift_teams", []) if r["id"] not in here and r["closed_at"] is None and r["name"].casefold() in taken}
        for t in ("shift_teams", *TEAM_TABLES):
            if t in data:
                data[t][:] = [r for r in data[t] if (i := r["id" if t == "shift_teams" else "team_id"]) not in here and i not in twice]
    reasons = {r["id"]: r["reason"] for r in conn.execute("SELECT id, reason FROM shift_absences").fetchall()}
    for a in data.get("shift_absences", []):  # this installation still knows the kind of its own absence
        a["reason"] = reasons.get(a["id"], "other")
    notes = {r["id"]: r["note"] for r in conn.execute("SELECT id, note FROM shift_swaps WHERE note IS NOT NULL").fetchall()}
    for x in data.get("shift_swaps", []):
        x["note"] = notes.get(x["id"])
    return bad, sorted(twice.values())


def after_restore(conn: sqlite3.Connection, left_out: list[str], actor: Any = None, tell: bool = True) -> dict[str, Any]:
    """Who of the open teams has no account here, and which teams therefore take no alert; written down, and told to the managers who are here."""
    from ...audit import audit
    from . import tell as tl

    b = Board(conn)
    gone: list[dict[str, Any]] = []
    people: set[str] = set()
    for t in b.teams.values():
        roles = [*((u, "member") for u in b.members[t["id"]]), (t["manager_user_id"], "manager"), (t["backup_user_id"], "backup")]
        missing = [(p, role) for u, role in roles if (p := b.person(u, "")) is not None and p["unlinked"]]
        gone += [{"team_id": t["id"], "team_name": t["name"], "name": p["name"], "role": role} for p, role in missing]
        ids = {p["user_id"] for p, _role in missing}
        people |= ids
        if tell and ids and t["manager_user_id"] in b.active:
            tl.missing(conn, t, len(ids))
    out = {"teams": len(b.teams), "unlinked": gone, "uncovered": [{"id": t["id"], "name": t["name"]} for t in b.teams.values() if not b.covers(t["id"])], "left_out": left_out}
    if tell and (gone or out["uncovered"] or left_out):
        audit(conn, actor=actor, action="shift.restore", decision="allowed", resource_type="installation", resource_id="shift",
              details={"teams": out["teams"], "unlinked": len(people), "uncovered": len(out["uncovered"]), "left_out": len(left_out)})
    return out
