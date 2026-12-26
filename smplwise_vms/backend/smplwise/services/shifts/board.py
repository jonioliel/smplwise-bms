"""SHIFT-ROSTER-2820: the plan as it is - who works in every slot of a range (contract, sections 4 to 6). Reads only.

A `Board` loads the open teams once: all of them, because a person's rest is counted over every team. The people of a slot are the rotation of the version
in force on its day, without who is absent or was dropped from the slot, with who was added to it."""
from __future__ import annotations

import datetime as dt
import hashlib
import json
import sqlite3
from dataclasses import dataclass, field
from typing import Any

from ...i18n import register, t
from ..active_users import active_account_ids
from ..tickets.store import display_names
from ..timeutil import iso_utc, parse_utc, site_zone
from . import clock, rotation
from . import settings as shift_settings

register("shift", {
    "part.morning": ("בוקר", "Morning"), "part.evening": ("ערב", "Evening"), "part.night": ("לילה", "Night"), "part.day": ("יממה", "Day"),
    **{f"part.p{i}": (f"משמרת {i}", f"Shift {i}") for i in range(1, 7)},
})
PART_KEYS = ("morning", "evening", "night", "day", "p1", "p2", "p3", "p4", "p5", "p6")
REST_DAYS = 7  # beyond this a rest is not worth a number
MARGIN = dt.timedelta(days=REST_DAYS + 2)


def part_name(part: dict[str, Any]) -> str:
    return part.get("name") or t(f"shift.part.{part['key']}")


@dataclass
class Slot:
    team_id: str
    day: dt.date
    part: dict[str, Any]
    a: dt.datetime
    b: dt.datetime
    need: int
    people: dict[str, str] = field(default_factory=dict)  # user id -> via

    @property
    def key(self) -> tuple[str, str, str]:
        return self.team_id, self.day.isoformat(), self.part["key"]

    @property
    def version(self) -> str:
        return hashlib.sha256(json.dumps([self.need, self.part["start"], self.part["end"], sorted(self.people)]).encode()).hexdigest()[:16]

    def state(self, now: dt.datetime) -> str:
        return "past" if self.b <= now else "now" if self.a <= now else "future"


class Board:
    def __init__(self, conn: sqlite3.Connection, lo: dt.date | None = None, hi: dt.date | None = None):
        """The slots that start on a day of [lo, hi] can be asked for (default: today); a margin around them is loaded for the rest hours."""
        self.conn = conn
        self.tz = site_zone(conn)
        self.now = clock.now_utc()
        self.today = clock.local_day(self.now, self.tz)
        self.lo, self.hi = (lo or self.today) - MARGIN, (hi or self.today) + MARGIN
        self.settings = shift_settings.load(conn)
        self.active = set(active_account_ids(conn))
        self.known = {r[0] for r in conn.execute("SELECT id FROM users").fetchall()}
        self.teams: dict[str, dict[str, Any]] = {}
        for r in conn.execute("SELECT * FROM shift_teams WHERE closed_at IS NULL ORDER BY created_at, rowid").fetchall():
            self.teams[r["id"]] = {**dict(r), "kinds": json.loads(r["kinds_json"])}
        self.members: dict[str, dict[str, str]] = {i: {} for i in self.teams}
        self._names: dict[str, str] = {}
        for r in conn.execute("SELECT team_id, user_id, user_name, left_at FROM shift_members ORDER BY joined_at, rowid").fetchall():
            self._names.setdefault(r["user_id"], r["user_name"])
            if r["left_at"] is None and r["team_id"] in self.members:
                self.members[r["team_id"]][r["user_id"]] = r["user_name"]
        self.versions: dict[str, list[dict[str, Any]]] = {i: [] for i in self.teams}
        for r in conn.execute("SELECT team_id, from_day, body_json FROM shift_patterns ORDER BY team_id, from_day").fetchall():
            if r["team_id"] in self.versions:
                self.versions[r["team_id"]].append({**json.loads(r["body_json"]), "from_day": r["from_day"]})
        span = (self.lo.isoformat(), self.hi.isoformat())
        self.needs = {(r["team_id"], r["day"], r["part"]): r["need"] for r in conn.execute("SELECT * FROM shift_slots WHERE day BETWEEN ? AND ?", span).fetchall()}
        self.changes: dict[tuple[str, str, str], dict[str, tuple[str, str, str | None]]] = {}
        for r in conn.execute("SELECT * FROM shift_slot_people WHERE day BETWEEN ? AND ? ORDER BY at, rowid", span).fetchall():
            self.changes.setdefault((r["team_id"], r["day"], r["part"]), {})[r["user_id"]] = (r["action"], r["via"], r["ref_id"])
        self.absences: dict[str, list[dict[str, Any]]] = {}
        for r in conn.execute("SELECT * FROM shift_absences WHERE to_day >= ? AND from_day <= ? ORDER BY from_day", span).fetchall():
            self.absences.setdefault(r["user_id"], []).append(dict(r))
        self._fresh()

    def _fresh(self) -> None:
        self._cache: dict[tuple[str, str, str], Slot | None] = {}
        self._work: dict[str, list[Slot]] | None = None

    # ---- one slot

    def version_on(self, team_id: str, day: dt.date) -> dict[str, Any] | None:
        iso, found = day.isoformat(), None
        for v in self.versions.get(team_id, ()):
            if v["from_day"] <= iso:
                found = v
        return found

    def absent(self, user_id: str, day: dt.date, a: dt.datetime, b: dt.datetime) -> bool:
        iso = day.isoformat()
        return any(x["from_day"] <= iso <= x["to_day"] and iso_utc(b) > x["created_at"] and (x["cancelled_at"] is None or iso_utc(a) < x["cancelled_at"])
                   for x in self.absences.get(user_id, ()))

    def base(self, team_id: str, day: dt.date, part: dict[str, Any], a: dt.datetime, b: dt.datetime) -> list[str]:
        """The rotation's people of a slot, without who is absent."""
        v = self.version_on(team_id, day)
        return [u for u in rotation.people_on(v, day).get(part["key"], ()) if not self.absent(u, day, a, b)] if v else []

    def slot(self, team_id: str, day: dt.date, part_key: str) -> Slot | None:
        key = (team_id, day.isoformat(), part_key)
        if key not in self._cache:
            self._cache[key] = self._slot(*key, day)
        return self._cache[key]

    def _slot(self, team_id: str, iso: str, part_key: str, day: dt.date) -> Slot | None:
        v = self.version_on(team_id, day)
        part = next((p for p in v["parts"] if p["key"] == part_key), None) if v else None
        if part is None or clock.weekday(day) not in v["days"]:
            return None
        a, b = clock.span(day, part["start"], part["end"], self.tz)
        changes = self.changes.get((team_id, iso, part_key), {})
        people = {u: "rotation" for u in self.base(team_id, day, part, a, b) if changes.get(u, ("",))[0] != "drop"}
        for u, (action, via, _ref) in changes.items():
            if action == "add" and u not in people and not self.absent(u, day, a, b):
                people[u] = via
        return Slot(team_id, day, part, a, b, self.needs.get((team_id, iso, part_key), part["need"]), people)

    def slots(self, team_id: str, lo: dt.date, hi: dt.date) -> list[Slot]:
        out = []
        for i in range((hi - lo).days + 1):
            day = lo + dt.timedelta(days=i)
            v = self.version_on(team_id, day)
            for p in v["parts"] if v else ():
                s = self.slot(team_id, day, p["key"])
                if s is not None:
                    out.append(s)
        return out

    def around(self, team_id: str, at: dt.datetime | None = None) -> tuple[Slot | None, Slot | None]:
        """The slot that runs at an instant and the one after it. With overlapping hours the one that started last runs."""
        at = at or self.now
        day = clock.local_day(at, self.tz)
        near = self.slots(team_id, day - dt.timedelta(days=1), day + dt.timedelta(days=7))
        now = max((s for s in near if s.a <= at < s.b), key=lambda s: s.a, default=None)
        return now, min((s for s in near if s.a > at), key=lambda s: s.a, default=None)

    def running(self, team_id: str, at: dt.datetime | None = None) -> list[Slot]:
        at = at or self.now
        day = clock.local_day(at, self.tz)
        return [s for s in self.slots(team_id, day - dt.timedelta(days=1), day) if s.a <= at < s.b]

    # ---- people

    def on_now(self, team_id: str) -> list[str]:
        """Everybody who works at this moment: with overlapping hours, the people of every part that runs."""
        return list(dict.fromkeys(u for s in self.running(team_id) for u in s.people if u in self.active))

    def crew(self, team_id: str) -> list[str]:
        """The members, the backup and the manager."""
        x = self.teams[team_id]
        return [u for u in dict.fromkeys([*self.members[team_id], x["backup_user_id"], x["manager_user_id"]]) if u]

    def covers(self, team_id: str) -> bool:
        """Can the team take an alert at all: is one of its members an active user here."""
        return any(u in self.active for u in self.members[team_id])

    def work(self, user_id: str) -> list[Slot]:
        """Every loaded slot of a person, in all teams, by start."""
        if self._work is None:
            self._work = {}
            for tid in self.teams:
                for s in self.slots(tid, self.lo, self.hi):
                    for u in s.people:
                        self._work.setdefault(u, []).append(s)
            for v in self._work.values():
                v.sort(key=lambda s: s.a)
        return self._work.get(user_id, [])

    def rest(self, user_id: str, slot: Slot) -> tuple[float | None, bool]:
        """(the real hours to the nearest other slot of the person, does it overlap one). None = nothing within a week."""
        best: float | None = None
        for s in self.work(user_id):
            if s.key == slot.key:
                continue
            gap = max((slot.a - s.b).total_seconds(), (s.a - slot.b).total_seconds()) / 3600
            if gap < 0:
                return 0.0, True
            if gap <= REST_DAYS * 24 and (best is None or gap < best):
                best = gap
        return (None if best is None else round(best, 1)), False

    def short(self, hours: float | None) -> bool:
        r = self.settings["rest"]
        return bool(r["warn"] and hours is not None and hours < r["hours"])

    def have(self, s: Slot) -> int:
        return sum(1 for u in s.people if u in self.active)

    def suppose(self, slot: Slot, user_id: str) -> None:
        """Count the person in the slot from now on, in memory only (one suggestion must know about the one before)."""
        self.changes.setdefault(slot.key, {})[user_id] = ("add", "change", None)
        self._fresh()

    # ---- names and shapes

    def names(self, ids: list[str]) -> None:
        missing = [u for u in dict.fromkeys(ids) if u]
        for u, name in display_names(self.conn, missing).items():
            if name != u or u not in self._names:
                self._names[u] = name

    def person(self, user_id: str | None, me: str) -> dict[str, Any] | None:
        if not user_id:
            return None
        if user_id not in self._names or self._names[user_id] == user_id:
            self.names([user_id])
        return {"user_id": user_id, "name": self._names[user_id], "me": user_id == me, "active": user_id in self.active,
                "unlinked": user_id not in self.known}

    def slot_head(self, s: Slot) -> dict[str, Any]:
        return {"team_id": s.team_id, "day": s.day.isoformat(), "part": s.part["key"], "part_name": part_name(s.part), "start": s.part["start"], "end": s.part["end"],
                "from": iso_utc(s.a), "to": iso_utc(s.b)}

    def slot_view(self, s: Slot, me: str) -> dict[str, Any]:
        people = []
        for u, via in s.people.items():
            hours, _over = self.rest(u, s)
            people.append({**self.person(u, me), "via": via, "rest_hours": hours, "rest_short": self.short(hours)})
        have = self.have(s)
        return {**self.slot_head(s), "state": s.state(self.now), "need": s.need, "need_changed": s.key in self.needs, "have": have, "missing": max(0, s.need - have),
                "version": s.version, "people": people}

    def warnings(self, slots: list[Slot], limit: int = 100, only: str | None = None) -> list[dict[str, Any]]:
        """What the manager should know and is not stopped by: too few people, too little rest, two places at once. `only`: what one person who takes the
        slots should know about their own hours."""
        out: list[dict[str, Any]] = []

        def add(code: str, s: Slot, user: str | None = None, hours: float | None = None, count: int | None = None) -> None:
            if len(out) < limit:
                out.append({"code": code, "user_id": user, "name": self.person(user, "")["name"] if user else None, "team_id": s.team_id, "day": s.day.isoformat(),
                            "part": s.part["key"], "hours": hours, "count": count})

        for s in slots:
            if only is None and (short := s.need - self.have(s)) > 0:
                add("missing", s, count=short)
            for u in s.people if only is None else [only]:
                hours, over = self.rest(u, s)
                if over:
                    add("overlap", s, u)
                elif self.short(hours):
                    add("rest", s, u, hours)
        return out


def day_of(text: str) -> dt.date:
    """A local date of a request; ValueError otherwise ('2026-W53-1' and '20261229' are not dates here)."""
    d = dt.date.fromisoformat(text)
    if d.isoformat() != text or not 2020 <= d.year <= 2100:
        raise ValueError(text)
    return d


def instant_of(text: str) -> dt.datetime:
    return parse_utc(text)
