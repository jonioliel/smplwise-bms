"""SHIFT-ROSTER-2820: how an alert reaches a person, and the number a team manager may record (contract, `/shift/people`).

The number lives in the directory the system already has (services/tickets/staff_links); the consent stays the person's own act in `/me/notify-whatsapp`.
No answer, audit row or log line of this area holds a number, except the one answer of `call`, which is written down."""
from __future__ import annotations

import datetime as dt
import sqlite3
from typing import Any

from .. import notify_whatsapp as wa
from .board import Board
from .rights import Rights


class Reachable:
    """The ways an alert reaches people; the channel's switch is read once."""

    def __init__(self, conn: sqlite3.Connection, active: set[str]):
        self.conn, self.active = conn, active
        self.cfg = wa.load_config(conn)
        self.channel = bool(self.cfg["enabled"])
        self.phones = {r[0] for r in conn.execute("SELECT DISTINCT user_id FROM push_subscriptions").fetchall()}

    def of(self, user_id: str) -> dict[str, Any]:
        found = wa.raw_number(self.conn, user_id)
        granted = found is not None and (n := wa.resolve_number(self.conn, user_id)) is not None and n.consent == "granted"
        whatsapp = "off" if not self.channel else "none" if found is None else "not_chosen" if not wa.chosen(self.cfg, user_id) else "connected" if granted else "waiting"
        alive = user_id in self.active
        app = alive and user_id in self.phones
        by_wa = alive and whatsapp == "connected"
        return {"app": app, "whatsapp": whatsapp, "digits": found.digits if found else None,
                "reach": "app_whatsapp" if app and by_wa else "app" if app else "whatsapp" if by_wa else "none"}


def _roles(board: Board, team: dict[str, Any], user_id: str) -> list[str]:
    return [r for r, yes in (("member", user_id in board.members[team["id"]]), ("backup", team["backup_user_id"] == user_id), ("manager", team["manager_user_id"] == user_id)) if yes]


def can_call(board: Board, rights: Rights, user_id: str, teams: list[dict[str, Any]]) -> bool:
    if user_id == rights.me:
        return False
    for x in teams:
        if user_id in board.crew(x["id"]):
            # a manager calls whom the plan really holds; adding a stranger to the team alone opens no number (whoever administers teams there may)
            if rights.administers(x) or (rights.manages(x) and (user_id in (x["backup_user_id"], x["manager_user_id"]) or any(s.team_id == x["id"] for s in board.work(user_id)))):
                return True
            on = board.on_now(x["id"])
            if rights.me in on and user_id in [*on, x["backup_user_id"]]:
                return True
    return False


def _absence(row: dict[str, Any], open_: bool) -> dict[str, Any]:
    return {"id": row["id"], "from_day": row["from_day"], "to_day": row["to_day"], "reason": row["reason"] if open_ else None}


def absences(board: Board, user_id: str, open_: bool) -> list[dict[str, Any]]:
    return [_absence(a, open_) for a in board.absences.get(user_id, ()) if a["cancelled_at"] is None and a["to_day"] >= board.today.isoformat()]


def view(board: Board, rights: Rights, reach: Reachable, user_id: str, teams: list[dict[str, Any]]) -> dict[str, Any]:
    """One person for this reader, over the teams the reader sees. How an alert reaches somebody is for who runs their team, and for the person."""
    mine = [x for x in teams if user_id in board.crew(x["id"])]
    seen = {x["id"] for x in mine}
    manage = any(rights.manages(x) for x in mine)
    how = reach.of(user_id)
    ahead = [s for s in board.work(user_id) if s.b > board.now and s.team_id in seen]
    open_ = manage or user_id == rights.me
    gone = absences(board, user_id, open_)
    until = board.today + dt.timedelta(days=14)
    return {**board.person(user_id, rights.me), "teams": [x["id"] for x in mine], "roles": sorted({r for x in mine for r in _roles(board, x, user_id)}),  # type: ignore[dict-item]
            "app": how["app"] if open_ else None, "whatsapp": how["whatsapp"] if open_ else None, "whatsapp_masked": wa.mask(how["digits"]) if manage and how["digits"] else None, "reach": how["reach"] if open_ else None,
            "shifts_14_days": sum(1 for s in ahead if s.day < until), "next": {**board.slot_head(ahead[0]), "now": ahead[0].a <= board.now} if ahead else None,
            "absence": gone[0] if gone else None, "manage": manage, "can_call": how["digits"] is not None and can_call(board, rights, user_id, teams)}


def ahead(board: Board, user_id: str, seen: set[str], limit: int = 8) -> list[dict[str, Any]]:
    return [{**board.slot_head(s), "now": s.a <= board.now} for s in board.work(user_id) if s.b > board.now and s.team_id in seen][:limit]


def waiting_consent(conn: sqlite3.Connection, user_id: str) -> bool:
    cfg = wa.load_config(conn)
    if not cfg["enabled"] or not wa.chosen(cfg, user_id):
        return False
    n = wa.resolve_number(conn, user_id)
    return n is not None and n.consent != "granted"


def users(conn: sqlite3.Connection, board: Board, query: str, limit: int = 50) -> tuple[int, list[str]]:
    """The active users whose name fits, by name."""
    ids = sorted(board.active)
    board.names(ids)
    q = " ".join(query.split()).casefold()
    found = sorted((board.person(u, "")["name"], u) for u in ids if q in board.person(u, "")["name"].casefold())  # type: ignore[index]
    return len(found), [u for _n, u in found[:limit]]
