"""SHIFT-ROSTER-2820: the events of a shift (contract, "Events"): recorded by the people of the shift, open until somebody closes them."""
from __future__ import annotations

import datetime as dt
import os
import sqlite3
from pathlib import Path
from typing import Any

from ...db import new_id
from ..shift_handover import clean_notes
from ..tickets.access import module_on
from ..timeutil import iso_utc, parse_utc
from .board import Board
from .changes import Bad, Refused
from .rights import Rights

TITLE_MAX = 200
BACK = dt.timedelta(hours=72)
AHEAD = dt.timedelta(minutes=1)  # two clocks may differ a little
PAGE = 50


def may(board: Board, rights: Rights, team: dict[str, Any], what: str) -> bool:
    """`what`: record | close, by the settings. A holder of `shift.manage` always may."""
    if rights.administers(team):
        return True
    if not rights.alive:
        return False
    who, me = board.settings["events"][what], rights.me
    return bool((who["manager"] and team["manager_user_id"] == me) or (who["backup"] and team["backup_user_id"] == me)
                or (who["members"] and me in board.members[team["id"]]) or (who["on_shift"] and me in board.on_now(team["id"])))


def title_of(text: str) -> str:
    out = " ".join(clean_notes(text).split())
    if not out or len(out) > TITLE_MAX:
        raise Bad("title")
    return out


def at_of(text: str | None, now: dt.datetime) -> str:
    if text is None:
        return iso_utc(now)
    try:
        at = parse_utc(text)
    except ValueError:
        raise Bad("at") from None
    if not now - BACK <= at <= now + AHEAD:
        raise Bad("at")
    return iso_utc(at)


def _place_key(place: dict[str, str] | None) -> tuple[str | None, str | None]:
    return (place["type"], place["id"]) if place else (None, None)


def _same_at(text: str, stored: str) -> bool:
    """The stored time, or its minute (a form that shows minutes sends no seconds)."""
    try:
        return parse_utc(text) in (parse_utc(stored), parse_utc(stored).replace(second=0, microsecond=0))
    except ValueError:
        return False


def places(conn: sqlite3.Connection, building: str | None) -> list[dict[str, Any]]:
    """The buildings and floors an event can name: of one building, or all."""
    out = []
    for b in conn.execute("SELECT id, name FROM buildings WHERE deleted_at IS NULL ORDER BY sort_order, name").fetchall():
        if building in (None, b["id"]):
            out.append({"type": "building", "id": b["id"], "name": b["name"]})
            out += [{"type": "floor", "id": f["id"], "name": f"{b['name']}, {f['name']}"} for f in
                    conn.execute("SELECT id, name FROM floors WHERE building_id = ? AND deleted_at IS NULL ORDER BY level, name", (b["id"],)).fetchall()]
    return out


def place_of(conn: sqlite3.Connection, team: dict[str, Any], place: dict[str, str] | None) -> tuple[str | None, str | None]:
    if place is None:
        return None, None
    known = places(conn, team["scope_id"] if team["scope_type"] == "building" else None)
    if not any(p["type"] == place["type"] and p["id"] == place["id"] for p in known):
        raise Bad("place")
    return place["type"], place["id"]


def handler_of(board: Board, team: dict[str, Any], user_id: str | None) -> str | None:
    if user_id is not None and (user_id not in board.active or user_id not in board.crew(team["id"])):
        raise Bad("handler_user_id")
    return user_id


def get(conn: sqlite3.Connection, eid: str) -> dict[str, Any] | None:
    r = conn.execute("SELECT * FROM shift_events WHERE id = ?", (eid,)).fetchone()
    return dict(r) if r else None


def earlier(conn: sqlite3.Connection, actor: str, request_id: str | None) -> dict[str, Any] | None:
    """The event this person already recorded with the same request: a lost answer, a second press."""
    r = conn.execute("SELECT * FROM shift_events WHERE created_by = ? AND request_id = ?", (actor, request_id)).fetchone() if request_id else None
    return dict(r) if r else None


def create(conn: sqlite3.Connection, board: Board, team: dict[str, Any], body: dict[str, Any], actor: str) -> dict[str, Any]:
    at = at_of(body.get("at"), board.now)
    slot, _next = board.around(team["id"], parse_utc(at))
    kind, pid = place_of(conn, team, body.get("place"))
    done = body.get("state") == "done"
    eid, stamp = new_id(), iso_utc(board.now)
    conn.execute(
        "INSERT INTO shift_events(id, team_id, day, part, slot_to, title, place_type, place_id, at, handler_user_id, state, created_at, created_by, closed_at, closed_by, request_id) "
        "VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        (eid, team["id"], slot.day.isoformat() if slot else None, slot.part["key"] if slot else None, iso_utc(slot.b) if slot else None, title_of(body["title"]), kind, pid, at,
         handler_of(board, team, body.get("handler_user_id")), "done" if done else "open", stamp, actor, stamp if done else None, actor if done else None, body.get("client_request_id")))
    return get(conn, eid)  # type: ignore[return-value]


def close(conn: sqlite3.Connection, eid: str, revision: int, actor: str, now: dt.datetime) -> None:
    """Close an open event as it was seen; `shift_event_changed` when it is not that any more."""
    if conn.execute("UPDATE shift_events SET state = 'done', closed_at = ?, closed_by = ?, revision = revision + 1 WHERE id = ? AND revision = ? AND state = 'open'",
                    (iso_utc(now), actor, eid, revision)).rowcount != 1:
        raise Refused("shift_event_changed")


def update(conn: sqlite3.Connection, board: Board, team: dict[str, Any], row: dict[str, Any], body: dict[str, Any], actor: str) -> dict[str, Any]:
    sets: dict[str, Any] = {}
    if "title" in body:
        sets["title"] = title_of(body["title"])
    # the form sends every field: what did not change is not judged again (an old event, or one at a place that was removed, can still be edited and closed)
    if "place" in body and _place_key(body["place"]) != (row["place_type"], row["place_id"]):
        sets["place_type"], sets["place_id"] = place_of(conn, team, body["place"])
    if "at" in body and not _same_at(body["at"], row["at"]):
        sets["at"] = at_of(body["at"], board.now)
        slot, _next = board.around(team["id"], parse_utc(sets["at"]))
        sets |= {"day": slot.day.isoformat() if slot else None, "part": slot.part["key"] if slot else None, "slot_to": iso_utc(slot.b) if slot else None}
    if "handler_user_id" in body:
        sets["handler_user_id"] = body["handler_user_id"] if body["handler_user_id"] == row["handler_user_id"] else handler_of(board, team, body["handler_user_id"])
    if "ticket_id" in body:
        sets["ticket_id"] = body["ticket_id"]
    if set(body) & {"title", "place", "at", "handler_user_id"}:
        sets |= {"updated_at": iso_utc(board.now), "updated_by": actor}
    if body.get("state") and body["state"] != row["state"]:
        done = body["state"] == "done"
        sets |= {"state": body["state"], "closed_at": iso_utc(board.now) if done else None, "closed_by": actor if done else None}
    # the revision is checked by the statement that writes: an unchanged body still finds out that somebody else was faster
    if conn.execute(f"UPDATE shift_events SET {''.join(f'{k} = ?, ' for k in sets)}revision = revision + 1 WHERE id = ? AND revision = ?",
                    (*sets.values(), row["id"], body["revision"])).rowcount != 1:
        raise Refused("shift_event_changed")
    return get(conn, row["id"])  # type: ignore[return-value]


def rows(conn: sqlite3.Connection, teams: list[str], state: str, before: str | None = None, limit: int = PAGE) -> list[dict[str, Any]]:
    """The events of the teams, newest first; `before` is the id of the last one of the page before."""
    if not teams:
        return []
    where, args = f"team_id IN ({','.join('?' * len(teams))})", list(teams)
    if state != "all":
        where += " AND state = ?"
        args.append(state)
    if before:
        where += " AND (at, id) < (SELECT at, id FROM shift_events WHERE id = ?)"
        args.append(before)
    return [dict(r) for r in conn.execute(f"SELECT * FROM shift_events WHERE {where} ORDER BY at DESC, id DESC LIMIT ?", (*args, limit)).fetchall()]


OPEN_MAX = 200


def current(conn: sqlite3.Connection, teams: list[str]) -> list[dict[str, Any]]:
    """What the screen of now shows: every open event first, newest first (an old one is not pushed out by handled ones), then the last ones that were closed."""
    if not teams:
        return []
    done = conn.execute(f"SELECT * FROM shift_events WHERE state = 'done' AND team_id IN ({','.join('?' * len(teams))}) ORDER BY closed_at DESC, id DESC LIMIT ?", (*teams, PAGE)).fetchall()
    return rows(conn, teams, "open", None, OPEN_MAX) + [dict(r) for r in done]


class Viewer:
    """Events for one reader: the rights of a team and the names of places are asked once."""

    def __init__(self, conn: sqlite3.Connection, board: Board, rights: Rights):
        self.conn, self.board, self.rights = conn, board, rights
        self._may: dict[tuple[str, str], bool] = {}
        self._places: dict[tuple[str, str], str] | None = None
        self.tickets = module_on(conn)

    def may(self, team: dict[str, Any], what: str) -> bool:
        key = (team["id"], what)
        if key not in self._may:
            self._may[key] = may(self.board, self.rights, team, what)
        return self._may[key]

    def place(self, row: dict[str, Any]) -> dict[str, Any] | None:
        if not row["place_type"]:
            return None
        if self._places is None:
            self._places = {(p["type"], p["id"]): p["name"] for p in places(self.conn, None)}
        return {"type": row["place_type"], "id": row["place_id"], "name": self._places.get((row["place_type"], row["place_id"]))}

    def view(self, row: dict[str, Any]) -> dict[str, Any]:
        team, me, person = self.board.teams[row["team_id"]], self.rights.me, self.board.person
        return {"id": row["id"], "title": row["title"], "place": self.place(row), "at": row["at"], "team_id": row["team_id"], "day": row["day"], "part": row["part"],
                "handler": person(row["handler_user_id"], me), "state": row["state"],
                "from_earlier_shift": row["state"] == "open" and row["slot_to"] is not None and row["slot_to"] <= iso_utc(self.board.now),
                "photo": bool(row["photo"]), "ticket_id": row["ticket_id"] if self.tickets else None, "revision": row["revision"], "created_by": person(row["created_by"], me),
                "created_at": row["created_at"], "closed_by": person(row["closed_by"], me), "closed_at": row["closed_at"],
                "updated_by": person(row["updated_by"], me), "updated_at": row["updated_at"],
                "can_edit": self.may(team, "record") and (row["state"] == "open" or self.rights.manages(team)), "can_close": self.may(team, "close")}


# ---------------------------------------------------------------- photos: one re-encoded JPEG for an event

def photo_path(data_dir: Path, eid: str) -> Path:
    """`eid` is the id of a stored row (hex of new_id), never a text of a request."""
    return data_dir / "shift_photos" / f"{eid}.jpg"


def write_photo(data_dir: Path, eid: str, jpeg: bytes) -> None:
    p = photo_path(data_dir, eid)
    p.parent.mkdir(parents=True, exist_ok=True)
    tmp = p.with_name(f".{eid}.{new_id()}.tmp")
    tmp.write_bytes(jpeg)
    os.replace(tmp, p)
