"""SHIFT-MAINTENANCE-2820: the hour of a round or a preventive task, and the team whose running shift is responsible for it.

Without an hour a task is judged by its day, exactly as before. With one, it is late from that minute on, and a completion asks for the first occurrence
that is still ahead. A local hour becomes an instant by the rule of the shift area (shifts/clock.py), so both sides agree on the nights the clock moves.

Who is responsible is computed from the board at the moment of reading and is never stored: whoever left the shift is not responsible any more. Nobody on
shift, a closed team, a team that is not known here (a restored archive) or a switched-off shift area = `unassigned`; the task itself never disappears."""
from __future__ import annotations

import datetime as dt
import sqlite3
from typing import Any

from ..shifts import clock
from . import access, model

KINDS = ("round", "preventive")  # a certificate or a supplier's document is no work of a shift
AHEAD = dt.timedelta(days=7)  # further ahead the board may still change; an empty shift there is the board's subject


def moment(tz: Any, due: str | None, hhmm: str | None) -> dt.datetime | None:
    """The instant a task is planned for; None without an hour or a day."""
    return clock.instant(dt.date.fromisoformat(due), hhmm, tz) if due and hhmm else None


def state_of(conn: sqlite3.Connection, row: Any, today: dt.date, at: dt.datetime | None = None) -> model.Due:
    """model.due_state, and late from its hour on."""
    due = dt.date.fromisoformat(row["due_date"]) if row["due_date"] else None
    st = model.due_state(due, row["lead_days"], today, active=bool(row["active"]))
    if row["due_time"] and st.state in ("due_soon", "ok"):
        when = moment(access.zone(conn), row["due_date"], row["due_time"])
        if when is not None and when < (at or access.now()):
            return model.Due("overdue", st.days_left)
    return st


def passed(conn: sqlite3.Connection, day: dt.date, hhmm: str | None) -> dt.date:
    """The last day whose occurrence is behind us when `day` is: `day` itself, or the day before while the hour of `day` is still ahead."""
    if hhmm and clock.instant(day, hhmm, access.zone(conn)) > access.now():
        return day - dt.timedelta(days=1)
    return day


def next_due(conn: sqlite3.Connection, row: Any, due: dt.date | None, done_on: dt.date) -> dt.date | None:
    """model.advance; a round of 23:30 that is done at 00:30 is due again the same evening, not a day later."""
    anchor = dt.date.fromisoformat(row["anchor_date"]) if row["anchor_date"] else None
    return model.advance(anchor or due or done_on, row["interval_unit"], row["interval_count"], due, passed(conn, done_on, row["due_time"]))


VIEW, MANAGE = "shift.view", "shift.manage"


class Duty:
    """Who is responsible for the tasks of a team. The board is loaded once, and only when a task needs it."""

    def __init__(self, conn: sqlite3.Connection, board: Any = None, principal: Any = None, rights: Any = None):
        self.conn, self._board, self.principal, self._rights = conn, board, principal, rights
        self._heads: dict[str, dict[str, Any]] = {}

    @property
    def board(self) -> Any:
        if self._board is None:
            from ..shifts.board import Board

            self._board = Board(self.conn)
        return self._board

    @property
    def rights(self) -> Any:
        if self._rights is None:
            from ..shifts.rights import Rights

            self._rights = Rights(self.conn, self.principal, self.board)
        return self._rights

    @property
    def teams(self) -> dict[str, dict[str, Any]]:
        return self.board.teams if self.board.settings["enabled"] else {}

    def head(self, team_id: str) -> dict[str, Any]:
        """The team as this reader may know it. `name` null: a team of a place that is closed to the reader (`known`), or no team here at all."""
        if team_id not in self._heads:
            r = self.conn.execute("SELECT * FROM shift_teams WHERE id = ?", (team_id,)).fetchone()
            self._heads[team_id] = {"id": team_id, "name": r["name"] if r and self.names(r) else None, "known": r is not None}
        return self._heads[team_id]

    def reads(self, team: Any) -> bool:
        """The rule of the shift area for a team and the people in it (shifts/rights.py), also for a team that was closed since."""
        r = self.rights
        return r.reads(self.board.teams[team["id"]]) if team["id"] in self.board.teams else r.holds(VIEW, r.place(team)) or r.holds(MANAGE, r.place(team))

    def names(self, team: Any) -> bool:
        """May the reader know the team itself? Also whoever manages the maintenance of its place, who gives it tasks."""
        return self.rights.holds(access.MANAGE, self.rights.place(team)) or self.reads(team)

    def on(self, row: Any) -> list[str] | None:
        """The people of the shift that has to do the task: the one that will run at its hour, or without an hour `of_day`; with overlapping hours, of every
        part. None = too early to say."""
        team = self.teams.get(row["owner_team_id"])
        if team is None or not covers(team, row):  # the team, or the task, moved to another building: nobody will do it
            return []
        if not row["active"] or not row["due_date"]:
            return None
        b = self.board
        when = moment(b.tz, row["due_date"], row["due_time"])
        if row["due_date"] > b.today.isoformat() if when is None else when > b.now + AHEAD:
            return None
        return self.shift_of(b, row)

    def shift_of(self, b: Any, row: Any) -> list[str]:
        """The people the plan has for the task, however far ahead it is (`b` has to be loaded up to its day)."""
        when = moment(b.tz, row["due_date"], row["due_time"])
        if when is None:
            return self.of_day(b, row["owner_team_id"], row["due_date"])
        return list(dict.fromkeys(u for s in b.running(row["owner_team_id"], max(b.now, when)) for u in s.people if u in b.active))

    def of_day(self, b: Any, team_id: str, due: str) -> list[str]:
        """A task without an hour: the shift that runs, or the next one with people that begins today, or on its day when that is still ahead. A shift that
        began before the day of the task is not the one (shifts/planned.py `falls`): after midnight the task of the new day waits for the morning."""
        last = max(b.today, dt.date.fromisoformat(due))
        left = [(s, [u for u in s.people if u in b.active]) for s in b.slots(team_id, last - dt.timedelta(days=1), last) if s.b > b.now and s.day.isoformat() >= due]
        manned = [(max(s.a, b.now), people) for s, people in left if people]
        first = min((a for a, _people in manned), default=None)
        return list(dict.fromkeys(u for a, people in manned if a == first for u in people))

    def out(self, row: Any) -> dict[str, Any]:
        if not row["owner_team_id"]:
            return {"owner_team": None, "on_shift": [], "unassigned": False}
        people, head = self.on(row), self.head(row["owner_team_id"])
        return {"owner_team": head, "on_shift": [self.board.person(u, "")["name"] for u in people] if people and self.reads(self.teams[head["id"]]) else [], "unassigned": people == []}

    def told(self, row: Any, soon: bool = False) -> list[str]:
        """Who hears a reminder of the task: `soon`, the shift that will do it; a late one, the shift that works now. Nobody there = the team's manager."""
        team = self.teams.get(row["owner_team_id"]) if row["owner_team_id"] else None
        if team is None:
            return []
        people: list[str] = []
        if covers(team, row):
            people = self.shift_of(self.until(row["due_date"]), row) if soon and row["due_date"] else self.board.on_now(team["id"])
        return people or [team["manager_user_id"]]

    def until(self, due: str) -> Any:
        """The board, loaded up to a day: the changes of the plan are read only around the days a board is asked for."""
        day = dt.date.fromisoformat(due)
        if day <= self.board.today + AHEAD:
            return self.board
        from ..shifts.board import Board

        return Board(self.conn, hi=day)


def covers(team: dict[str, Any], row: Any) -> bool:
    """A team of a building does the tasks of that building only."""
    return team["scope_type"] == "installation" or (team["scope_type"], team["scope_id"]) == ("building", row["building_id"])


def offered(viewer: access.Viewer) -> dict[str, dict[str, Any]]:
    """The teams this person may give a task to: those of a place whose maintenance they manage, and those they read in the shift area."""
    return {k: t for k, t in viewer.duty.teams.items() if viewer.duty.names(t)}


def options(viewer: access.Viewer) -> list[dict[str, Any]]:
    return [{"id": t["id"], "name": t["name"], "building_id": t["scope_id"] if t["scope_type"] == "building" else None} for t in offered(viewer).values()]


def normalise(viewer: access.Viewer, kind: str, body: dict[str, Any], out: dict[str, Any], cur: dict[str, Any]) -> None:
    """due_time and owner_team_id of a create body or a partial update (`out` already has the place and the person). Raises model.Invalid."""
    hhmm = body["due_time"] if "due_time" in body else cur.get("due_time")
    team = body["owner_team_id"] if "owner_team_id" in body else cur.get("owner_team_id")
    if body.get("owner_user_id") and body.get("owner_team_id"):
        raise model.Invalid("owner_team_id", "one_owner")
    if body.get("owner_user_id"):
        team = None  # the last choice wins: a person takes the place of the team, and a team of the person
    elif body.get("owner_team_id"):
        out["owner_user_id"] = None
    out["due_time"], out["owner_team_id"] = model.clock_time(hhmm, "due_time"), team or None
    if kind not in KINDS:
        for name in ("due_time", "owner_team_id"):
            if out[name]:
                raise model.Invalid(name, "not_allowed")
        return
    if out["owner_team_id"] and (out["owner_team_id"] != cur.get("owner_team_id") or out["building_id"] != cur.get("building_id")):
        kept = out["owner_team_id"] == cur.get("owner_team_id")
        found = (viewer.duty.teams if kept else offered(viewer)).get(out["owner_team_id"])
        if found is None and not kept:
            raise model.Invalid("owner_team_id", "unknown")
        if found is not None and not covers(found, out):
            raise model.Invalid("owner_team_id", "not_in_place")
