"""SHIFT-ROSTER-2820: every change of the plan. Runs inside the caller's write transaction (BEGIN IMMEDIATE), so the check of a version and the write
that follows it cannot be separated by another writer (contract, section 6).

`Refused(code)` = 409, `Bad(fields)` = 422; the routes turn them into answers."""
from __future__ import annotations

import datetime as dt
import json
import sqlite3
from typing import Any

from ...db import new_id
from ..timeutil import iso_utc
from . import rotation
from .board import Board, Slot

WEEKS = 14  # days a preview and the choices of a person who leaves cover
REASONS = ("vacation", "sick", "reserve", "other")


class Refused(Exception):
    def __init__(self, code: str):
        super().__init__(code)
        self.code = code


class Bad(Exception):
    def __init__(self, *fields: str):
        super().__init__(",".join(fields))
        self.fields = list(fields)


def _stamp(board: Board) -> str:
    return iso_utc(board.now)


def touch(conn: sqlite3.Connection, team: dict[str, Any], revision: int, board: Board) -> None:
    """Take the next revision of the team, or refuse: somebody else changed it."""
    if conn.execute("UPDATE shift_teams SET revision = revision + 1, updated_at = ? WHERE id = ? AND revision = ?", (_stamp(board), team["id"], revision)).rowcount != 1:
        raise Refused("shift_team_changed")


def join(conn: sqlite3.Connection, board: Board, team_id: str, users: list[str]) -> list[str]:
    """Make members of the people who are not; the ones who were added."""
    new = [u for u in dict.fromkeys(users) if u not in board.members.get(team_id, {})]
    for u in new:
        conn.execute("INSERT INTO shift_members(team_id, user_id, user_name, joined_at) VALUES (?,?,?,?) ON CONFLICT(team_id, user_id) DO UPDATE SET left_at = NULL, "
                     "user_name = excluded.user_name", (team_id, u, board.person(u, "")["name"], _stamp(board)))  # type: ignore[index]
    return new


def put_version(conn: sqlite3.Connection, team_id: str, from_day: str, body: dict[str, Any], actor: str, board: Board) -> None:
    body = {k: body[k] for k in ("parts", "order", "rotate_days", "days", "anchor_day")}
    conn.execute("INSERT INTO shift_patterns(team_id, from_day, body_json, created_at, created_by) VALUES (?,?,?,?,?) ON CONFLICT(team_id, from_day) DO UPDATE SET "
                 "body_json = excluded.body_json, created_at = excluded.created_at, created_by = excluded.created_by",
                 (team_id, from_day, json.dumps(body, ensure_ascii=False), _stamp(board), actor))


def set_people(conn: sqlite3.Connection, board: Board, slot: Slot, people: dict[str, tuple[str, str | None]], actor: str) -> None:
    """Write the one-slot changes that make exactly `people` ({user: (via, ref)}) work in the slot, over the rotation as `board` sees it."""
    base = set(board.base(slot.team_id, slot.day, slot.part, slot.a, slot.b))
    old = board.changes.get(slot.key, {})
    conn.execute("DELETE FROM shift_slot_people WHERE team_id = ? AND day = ? AND part = ?", slot.key)
    rows = [(u, "drop", "change", None) for u in base if u not in people]
    for u, (via, ref) in people.items():
        if u not in base:
            was = old.get(u)
            rows.append((u, "add", *(was[1:] if was and was[0] == "add" and via == "keep" else ("change" if via == "keep" else via, ref))))
    conn.executemany("INSERT INTO shift_slot_people(team_id, day, part, user_id, action, via, ref_id, by_user_id, at) VALUES (?,?,?,?,?,?,?,?,?)",
                     [(*slot.key, *r, actor, _stamp(board)) for r in rows])


def _keep(people) -> dict[str, tuple[str, str | None]]:
    return {u: ("keep", None) for u in people}


def _hold(conn: sqlite3.Connection, old: Board, team_id: str, from_day: dt.date, actor: str, skip: set[tuple] = frozenset(), gone: str | None = None) -> None:
    """After a new version: a slot somebody had changed by hand, and one of today that already began, keep the people they had."""
    new = Board(conn, old.lo, old.hi)
    keys = {k for k in old.changes if k[0] == team_id and k[1] >= from_day.isoformat()}
    keys |= {s.key for s in old.slots(team_id, from_day, max(from_day, old.today)) if s.a <= old.now}
    for key in keys - set(skip):
        day = dt.date.fromisoformat(key[1])
        before, after = old.slot(team_id, day, key[2]), new.slot(team_id, day, key[2])
        if before is not None and after is not None:
            began = before.a <= old.now
            new.changes[key] = old.changes.get(key, {})
            set_people(conn, new, after, _keep(u for u in before.people if began or u != gone), actor)


# ---------------------------------------------------------------- one slot

def edit_slot(conn: sqlite3.Connection, board: Board, team: dict[str, Any], day: dt.date, part: str, version: str, people: list[str], need: int, onward: bool,
              actor: str) -> None:
    slot = board.slot(team["id"], day, part)
    if slot is None:
        raise Refused("shift_slot_changed")
    if slot.b <= board.now:
        raise Refused("shift_slot_past")
    if slot.version != version:
        raise Refused("shift_slot_changed")
    if len(set(people)) != len(people) or any(u not in board.active for u in people) or any(board.absent(u, day, slot.a, slot.b) for u in people if u not in slot.people):
        raise Bad("people")
    if onward:
        v = board.version_on(team["id"], day)
        assert v is not None
        put_version(conn, team["id"], day.isoformat(), rotation.onward(v, day, part, people, need), actor, board)
        conn.execute("DELETE FROM shift_slots WHERE team_id = ? AND day = ? AND part = ?", slot.key)
        conn.execute("DELETE FROM shift_slot_people WHERE team_id = ? AND day = ? AND part = ?", slot.key)
        _hold(conn, board, team["id"], day, actor, skip={slot.key})
        fresh = Board(conn, board.lo, board.hi)
        now = fresh.slot(team["id"], day, part)
        assert now is not None
        if set(now.people) != set(people):
            set_people(conn, fresh, now, _keep(people), actor)
    else:
        if need == slot.part["need"]:
            conn.execute("DELETE FROM shift_slots WHERE team_id = ? AND day = ? AND part = ?", slot.key)
        else:
            conn.execute("INSERT INTO shift_slots(team_id, day, part, need) VALUES (?,?,?,?) ON CONFLICT(team_id, day, part) DO UPDATE SET need = excluded.need", (*slot.key, need))
        set_people(conn, board, slot, _keep(people), actor)
    join(conn, board, team["id"], [u for u in people if u not in board.crew(team["id"])])
    if onward:
        conn.execute("UPDATE shift_teams SET revision = revision + 1, updated_at = ? WHERE id = ?", (_stamp(board), team["id"]))


def new_pattern(conn: sqlite3.Connection, board: Board, team: dict[str, Any], body: dict[str, Any], actor: str) -> None:
    """The hours, numbers and order from a day on. A plan of its own: later versions, one-slot changes and waiting swaps from that day on are cleared."""
    start = body["from_day"]
    if any(s.a <= board.now for s in board.slots(team["id"], dt.date.fromisoformat(start), board.today)):
        raise Bad("pattern.from_day")  # a slot of that day has begun: it would vanish from the history
    for table, col in (("shift_patterns", "from_day"), ("shift_slots", "day"), ("shift_slot_people", "day")):
        conn.execute(f"DELETE FROM {table} WHERE team_id = ? AND {col} >= ?", (team["id"], start))
    conn.execute("UPDATE shift_swaps SET state = 'cancelled', answered_at = ? WHERE team_id = ? AND day >= ? AND state = 'waiting'", (_stamp(board), team["id"], start))
    put_version(conn, team["id"], start, {**body, "anchor_day": start}, actor, board)
    join(conn, board, team["id"], [u for u in body["order"] if u])


# ---------------------------------------------------------------- who can join a slot

def candidates(board: Board, slot: Slot, without: str | None = None) -> list[dict[str, Any]]:
    """The people of the team who are not in the slot: free first, the longest rest first."""
    team = board.teams[slot.team_id]
    out = []
    for u in board.crew(slot.team_id):
        if u in slot.people or u not in board.active or u == without:
            continue
        hours, over = board.rest(u, slot)
        state = "absent" if board.absent(u, slot.day, slot.a, slot.b) else "busy" if over else "no_rest" if board.short(hours) else "free"
        out.append({"user_id": u, "state": state, "rest_hours": hours, "backup": u == team["backup_user_id"]})
    rank = {"free": 0, "no_rest": 1, "busy": 2, "absent": 3}
    return sorted(out, key=lambda c: (rank[c["state"]], -(c["rest_hours"] if c["rest_hours"] is not None else 1e9)))


def freed(board: Board, slots: list[Slot], person: str, prefer: str | None = None) -> list[dict[str, Any]]:
    """For every slot a person leaves: who could take it, and one suggestion - the free person with the fewest shifts, then the longest rest; the backup last."""
    out = []
    for key, version in [(s.key, s.version) for s in slots]:
        slot = board.slot(key[0], dt.date.fromisoformat(key[1]), key[2])
        assert slot is not None
        options = candidates(board, slot, without=person)
        horizon = (board.today, board.today + dt.timedelta(days=WEEKS))
        load = {c["user_id"]: sum(1 for s in board.work(c["user_id"]) if horizon[0] <= s.day < horizon[1]) for c in options}
        free = sorted((c for c in options if c["state"] == "free"), key=lambda c: (c["backup"], load[c["user_id"]]))
        pick = prefer if prefer is not None and any(c["user_id"] == prefer for c in options) else free[0]["user_id"] if free else None
        out.append({"slot": slot, "version": version, "options": options, "suggested_user_id": pick})
        if pick is not None:
            board.suppose(slot, pick)
    return out


def _choices(board: Board, slots: list[Slot], given: list[dict[str, Any]] | None, person: str, others: set[str] = frozenset()) -> dict[tuple[str, str, str], str | None]:
    """The replacements of a save: exactly the slots of the preview, each as it was then."""
    if given is None:
        raise Bad("replacements")
    now = {s.key: s for s in slots}
    got = {(g["team_id"], g["day"], g["part"]): g for g in given}
    if len(got) != len(given) or set(now) - set(got):
        raise Bad("replacements")
    if set(got) - set(now) or any(now[k].version != g["version"] for k, g in got.items()):
        raise Refused("shift_slot_changed")
    out = {}
    for k, g in got.items():
        u, s = g["user_id"], now[k]
        if u is not None and (u == person or u not in board.active or u in s.people or u not in {*board.crew(k[0]), *others} or board.absent(u, s.day, s.a, s.b)):
            raise Bad("replacements")
        out[k] = u
    return out


# ---------------------------------------------------------------- absence

def absence_slots(board: Board, user_id: str, lo: dt.date, hi: dt.date) -> list[Slot]:
    return [s for s in board.work(user_id) if lo <= s.day <= hi and s.b > board.now]


def absence(conn: sqlite3.Connection, board: Board, user_id: str, lo: dt.date, hi: dt.date, reason: str, given: list[dict[str, Any]] | None, actor: str,
            off: list[Slot] | None = None) -> str:
    """`off`: slots that run now and began before the first day, which the person leaves at once."""
    slots = absence_slots(board, user_id, lo, hi)
    choice = _choices(board, slots, given, user_id)
    aid = new_id()
    conn.execute("INSERT INTO shift_absences(id, user_id, from_day, to_day, reason, created_at, created_by) VALUES (?,?,?,?,?,?,?)",
                 (aid, user_id, lo.isoformat(), hi.isoformat(), reason, _stamp(board), actor))
    after = Board(conn, lo, hi)
    for s in slots:
        now = after.slot(s.team_id, s.day, s.part["key"])
        assert now is not None
        u = choice[s.key]
        if u is not None:
            set_people(conn, after, now, {**_keep(now.people), u: ("absence", aid)}, actor)
            join(conn, board, s.team_id, [u] if u not in board.crew(s.team_id) else [])
    for s in off or ():
        now = after.slot(s.team_id, s.day, s.part["key"])
        if now is not None:
            set_people(conn, after, now, _keep(x for x in now.people if x != user_id), actor)
    conn.execute("UPDATE shift_swaps SET state = 'cancelled', answered_at = ? WHERE state = 'waiting' AND day BETWEEN ? AND ? AND (from_user_id = ? OR to_user_id = ?)",
                 (_stamp(board), lo.isoformat(), hi.isoformat(), user_id, user_id))
    return aid


def cancel_absence(conn: sqlite3.Connection, board: Board, row: dict[str, Any]) -> None:
    """The person is back; who came instead leaves the slots that have not begun."""
    conn.execute("UPDATE shift_absences SET cancelled_at = ? WHERE id = ?", (_stamp(board), row["id"]))
    for key, changes in board.changes.items():
        s = board.slot(key[0], dt.date.fromisoformat(key[1]), key[2]) if key[0] in board.teams else None
        if s is not None and s.a > board.now:
            for u, (action, _via, ref) in changes.items():
                if action == "add" and ref == row["id"]:
                    conn.execute("DELETE FROM shift_slot_people WHERE team_id = ? AND day = ? AND part = ? AND user_id = ?", (*key, u))


# ---------------------------------------------------------------- leaving a team

def leave_slots(board: Board, team_id: str, user_id: str, start: dt.date) -> list[Slot]:
    return [s for s in board.slots(team_id, start, start + dt.timedelta(days=WEEKS - 1)) if user_id in s.people and s.a > board.now]


def leave(conn: sqlite3.Connection, board: Board, team: dict[str, Any], user_id: str, start: dt.date, mode: str, other: str | None, given: list[dict[str, Any]] | None, actor: str,
          from_running: bool = False) -> None:
    tid = team["id"]
    slots = leave_slots(board, tid, user_id, start)
    choice = _choices(board, slots, given, user_id, {other} if other else set())
    later = start + dt.timedelta(days=WEEKS)
    first, last = board.version_on(tid, start), board.version_on(tid, later)
    versions = {v["from_day"]: v for v in board.versions[tid] if v["from_day"] > start.isoformat()}
    if first is not None:
        versions[start.isoformat()] = first
    if mode == "share" and last is not None:
        versions[later.isoformat()] = last
    for day, v in versions.items():
        if user_id in v["order"]:
            at = dt.date.fromisoformat(day)
            body = rotation.without(v, at, user_id) if mode == "share" and at >= later else rotation.exchanged(v, user_id, other if mode == "replace" else None)
            put_version(conn, tid, day, body, actor, board)
    _hold(conn, board, tid, start, actor, gone=user_id)
    after = Board(conn, start, later)
    for s in slots:
        now = after.slot(*(tid, s.day, s.part["key"]))
        assert now is not None
        u = choice[s.key]
        want = [x for x in s.people if x != user_id] + ([u] if u else [])
        if set(now.people) != set(want):
            set_people(conn, after, now, _keep(want), actor)
    for s in board.running(tid) if from_running else ():
        now = after.slot(tid, s.day, s.part["key"])
        if user_id in s.people and now is not None:
            set_people(conn, after, now, _keep(x for x in s.people if x != user_id), actor)
    # beyond the loaded range: one-slot changes that still name the person
    conn.execute("DELETE FROM shift_slot_people WHERE team_id = ? AND user_id = ? AND action = 'add' AND day > ?", (tid, user_id, board.hi.isoformat()))
    join(conn, board, tid, [u for u in {other, *choice.values()} if u and u not in board.crew(tid)])
    conn.execute("UPDATE shift_members SET left_at = ? WHERE team_id = ? AND user_id = ?", (_stamp(board), tid, user_id))
    if team["backup_user_id"] == user_id:
        conn.execute("UPDATE shift_teams SET backup_user_id = NULL WHERE id = ?", (tid,))
    conn.execute("UPDATE shift_swaps SET state = 'cancelled', answered_at = ? WHERE team_id = ? AND state = 'waiting' AND (from_user_id = ? OR to_user_id = ?)",
                 (_stamp(board), tid, user_id, user_id))


# ---------------------------------------------------------------- swaps

def swap_state(row: dict[str, Any], board: Board) -> str:
    if row["state"] != "waiting":
        return row["state"]
    s = board.slot(row["team_id"], dt.date.fromisoformat(row["day"]), row["part"])
    return "waiting" if s is not None and s.a > board.now else "expired"


def _can_take(board: Board, slot: Slot, user_id: str) -> bool:
    return user_id in board.crew(slot.team_id) and user_id in board.active and user_id not in slot.people and not board.absent(user_id, slot.day, slot.a, slot.b)


def asks(conn: sqlite3.Connection, board: Board, user_id: str) -> int:
    """SHIFT-FOLLOWUPS-2830: how many requests of this person, in all teams, wait for an answer. One whose slot began waits no more, though its row says so.
    What a manager asked for them is not theirs."""
    rows = [dict(r) for r in conn.execute("SELECT * FROM shift_swaps WHERE state = 'waiting' AND created_by = ? AND from_user_id = ? AND day >= ? ORDER BY day",
                                          (user_id, user_id, board.today.isoformat())).fetchall()]
    if len(rows) < board.settings["swaps"]["max_open"]:
        return len(rows)
    plan = Board(conn, dt.date.fromisoformat(rows[0]["day"]), dt.date.fromisoformat(rows[-1]["day"]))
    return sum(swap_state(r, plan) == "waiting" for r in rows)


def swap_waits(conn: sqlite3.Connection, slot: Slot, giver: str) -> bool:
    return conn.execute("SELECT 1 FROM shift_swaps WHERE team_id = ? AND day = ? AND part = ? AND from_user_id = ? AND state = 'waiting'", (*slot.key, giver)).fetchone() is not None


def ask_swap(conn: sqlite3.Connection, board: Board, team: dict[str, Any], day: dt.date, part: str, giver: str, taker: str, note: str | None, actor: str, plain: bool = False) -> str:
    """`plain`: asked by a worker, who sees an absence as `busy`; neither can be asked, so the answer does not tell which it was."""
    slot = board.slot(team["id"], day, part)
    if slot is None or giver not in slot.people:
        raise Refused("shift_slot_changed")
    if slot.a <= board.now:
        raise Refused("shift_slot_past")
    if not _can_take(board, slot, taker) or (plain and board.rest(taker, slot)[1]):
        raise Bad("to_user_id")
    if swap_waits(conn, slot, giver):
        raise Refused("shift_swap_closed")
    if plain and asks(conn, board, actor) >= board.settings["swaps"]["max_open"]:
        raise Refused("shift_swap_limit")
    sid = new_id()
    conn.execute("INSERT INTO shift_swaps(id, team_id, day, part, from_user_id, to_user_id, note, state, created_at, created_by) VALUES (?,?,?,?,?,?,?,'waiting',?,?)",
                 (sid, *slot.key, giver, taker, note, _stamp(board), actor))
    return sid


def answer_swap(conn: sqlite3.Connection, board: Board, row: dict[str, Any], agree: bool) -> None:
    if swap_state(row, board) != "waiting":
        raise Refused("shift_swap_closed")
    slot = board.slot(row["team_id"], dt.date.fromisoformat(row["day"]), row["part"])
    assert slot is not None
    giver, taker = row["from_user_id"], row["to_user_id"]
    if agree and (giver not in slot.people or not _can_take(board, slot, taker)):
        raise Refused("shift_swap_closed")
    conn.execute("UPDATE shift_swaps SET state = ?, answered_at = ? WHERE id = ? AND state = 'waiting'", ("agreed" if agree else "declined", _stamp(board), row["id"]))
    if agree:
        set_people(conn, board, slot, {**_keep(u for u in slot.people if u != giver), taker: ("swap", row["id"])}, taker)


def horizon(conn: sqlite3.Connection, team_id: str, at_least: dt.date) -> dt.date:
    """The last day somebody changed by hand in the team: a change of the rotation must see all of them."""
    last = conn.execute("SELECT MAX(day) FROM shift_slot_people WHERE team_id = ?", (team_id,)).fetchone()[0]
    return max(at_least, dt.date.fromisoformat(last)) if last else at_least
