"""SHIFT-ROSTER-2820: who may read, run and administer a team (contract, section 3).

`shift.view` and `shift.manage` are judged on the team's own place: a right on one building opens that building's teams only, never another's and never a
team of the whole installation. A member, the backup and the manager of a team need no role."""
from __future__ import annotations

import sqlite3
from typing import Any

from ...errors import ApiError
from ...rbac import INSTALLATION, Principal, authorize, permissions_anywhere, require
from .board import Board

VIEW, MANAGE, CONFIGURE = "shift.view", "shift.manage", "system.configure"
NOT_FOUND = "הפריט לא נמצא."


def not_found() -> ApiError:
    return ApiError(404, "not_found", NOT_FOUND)


class Rights:
    def __init__(self, conn: sqlite3.Connection, principal: Principal, board: Board):
        self.conn, self.principal, self.board, self.me = conn, principal, board, principal.user_id
        self.alive = self.me in board.active
        self._cache: dict[tuple[str, tuple[str, str]], bool] = {}

    def holds(self, permission: str, place: tuple[str, str]) -> bool:
        key = (permission, place)
        if key not in self._cache:
            self._cache[key] = authorize(self.conn, self.principal, permission, place).allowed
        return self._cache[key]

    @staticmethod
    def place(team: dict[str, Any]) -> tuple[str, str]:
        return team["scope_type"], team["scope_id"]

    def administers(self, team: dict[str, Any]) -> bool:
        return self.holds(MANAGE, self.place(team))

    def manages(self, team: dict[str, Any]) -> bool:
        return (self.alive and team["manager_user_id"] == self.me) or self.administers(team)

    def belongs(self, team: dict[str, Any]) -> bool:
        return self.alive and self.me in self.board.crew(team["id"])

    def reads(self, team: dict[str, Any]) -> bool:
        return self.belongs(team) or self.manages(team) or self.holds(VIEW, self.place(team))

    def readable(self) -> list[dict[str, Any]]:
        return [t for t in self.board.teams.values() if self.reads(t)]

    def team(self, team_id: str) -> dict[str, Any]:
        """An open team the person reads, else the 404 that does not say which."""
        found = self.board.teams.get(team_id)
        if found is None or not self.reads(found):
            raise not_found()
        return found

    def managed(self, team_id: str) -> dict[str, Any]:
        found = self.team(team_id)
        if not self.manages(found):
            self.refuse(found)
        return found

    def administered(self, team_id: str) -> dict[str, Any]:
        found = self.team(team_id)
        require(self.conn, self.principal, MANAGE, self.place(found))
        return found

    def refuse(self, team: dict[str, Any] | None = None) -> None:
        """The audited 403 of a person who can read the team and may not do this."""
        from ...audit import audit
        from ...errors import forbidden

        kind, sid = self.place(team) if team else INSTALLATION
        audit(self.conn, actor=self.principal, action=MANAGE, decision="denied", resource_type=kind, resource_id=sid, reason="not_the_manager")
        raise forbidden(permission=MANAGE, target_type=kind, target_id=sid, reason="not_the_manager")

    def manages_any(self) -> bool:
        return any(self.manages(t) for t in self.board.teams.values()) or MANAGE in permissions_anywhere(self.conn, self.principal)
