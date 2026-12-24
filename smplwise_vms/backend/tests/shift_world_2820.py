"""The world of the SHIFT-ROSTER-2820 tests: an application, a clock, people and a team. Synthetic names only."""
from __future__ import annotations

import datetime as dt
import json
from typing import Any

from conftest import as_user, seed_tree
from fastapi.testclient import TestClient

from smplwise.db import Database
from smplwise.main import create_app

API = "/api/v1"
UTC = dt.timezone.utc
NOW = dt.datetime(2026, 12, 29, 12, 5, tzinfo=UTC)  # Tuesday 14:05 in Asia/Jerusalem
PARTS = [{"key": "morning", "name": "", "start": "07:00", "end": "15:00", "need": 1}, {"key": "evening", "name": "", "start": "15:00", "end": "23:00", "need": 1},
         {"key": "night", "name": "", "start": "23:00", "end": "07:00", "need": 1}]
CREW = ("shay", "noa", "yael", "omer", "tamar")


class World:
    def __init__(self, settings, monkeypatch, people=(*CREW, "lior", "dana", "viki")):
        from smplwise.services.shifts import clock

        self.at = NOW
        monkeypatch.setattr(clock, "now_utc", lambda: self.at)
        self.settings = settings
        self.c = TestClient(create_app(settings))
        self.c.get(f"{API}/me")  # joni bootstraps as system_admin
        self.db = Database(settings.db_path)
        for u in people:
            self.c.get(f"{API}/me", headers=as_user(u))
        with self.db.connection() as conn:
            self.ids = {r["username"]: r["id"] for r in conn.execute("SELECT id, username FROM users").fetchall()}

    def tree(self) -> dict[str, str]:
        return seed_tree(self.c)

    def numbers(self) -> None:
        """The directory of numbers belongs to the tickets module; its key is made when the module is switched on."""
        assert self.c.patch(f"{API}/settings", json={"tickets.enabled": "true"}).status_code == 200

    def call(self, method: str, path: str, user: str | None = None, **kw) -> Any:
        return self.c.request(method, f"{API}{path}", headers=as_user(user) if user else {}, **kw)

    def ok(self, method: str, path: str, user: str | None = None, status: int = 200, **kw) -> Any:
        r = self.call(method, path, user, **kw)
        assert r.status_code == status, (r.status_code, r.text)
        return r.json() if r.content else None

    def refused(self, method: str, path: str, user: str | None, status: int, code: str | None = None, **kw) -> dict[str, Any]:
        r = self.call(method, path, user, **kw)
        assert r.status_code == status, (r.status_code, r.text)
        if code:
            assert r.json()["code"] == code, r.text
        return r.json()

    def rows(self, sql: str, *args) -> list[dict[str, Any]]:
        with self.db.connection() as conn:
            return [dict(r) for r in conn.execute(sql, args).fetchall()]

    def run(self, sql: str, *args) -> None:
        with self.db.connection() as conn:
            conn.execute(sql, args)

    def audit(self, action: str) -> list[dict[str, Any]]:
        return [{**r, "details": json.loads(r["details_json"] or "{}")} for r in self.rows("SELECT * FROM audit_log WHERE action = ? ORDER BY id", action)]

    # ---- a team

    def pattern(self, order=CREW, parts=None, **kw) -> dict[str, Any]:
        return {"from_day": "2026-12-29", "days": [0, 1, 2, 3, 4, 5, 6], "rotate_days": 1, "parts": parts or PARTS,
                "order": [self.ids[u] if u else None for u in order], **kw}

    def team(self, name="אבטחה", manager="lior", backup="lior", place=None, order=CREW, parts=None, user=None, status=201, kinds=("doors",), **kw) -> dict[str, Any]:
        return self.ok("POST", "/shift/teams", user, status, json={
            "name": name, "place": place or {"type": "installation", "id": "*"}, "kinds": list(kinds), "manager_user_id": self.ids[manager],
            "backup_user_id": self.ids[backup] if backup else None, "take_minutes": None, "pattern": self.pattern(order, parts, **kw)})

    def slot(self, team_id: str, day="2026-12-30", part="morning", user=None) -> dict[str, Any]:
        return self.ok("GET", f"/shift/teams/{team_id}/slots/{day}/{part}", user)

    def who(self, slot: dict[str, Any]) -> list[str]:
        back = {v: k for k, v in self.ids.items()}
        return [back[p["user_id"]] for p in slot["people"]]

    def put_slot(self, team_id: str, people, day="2026-12-30", part="morning", user=None, need=1, apply="once", version=None, status=200):
        version = version or self.slot(team_id, day, part)["slot"]["version"]
        r = self.call("PUT", f"/shift/teams/{team_id}/slots/{day}/{part}", user, json={"version": version, "people": [self.ids[u] for u in people], "need": need, "apply": apply})
        assert r.status_code == status, (r.status_code, r.text)
        return r.json()
