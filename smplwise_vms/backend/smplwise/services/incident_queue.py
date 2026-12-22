"""ALARM-STATS-2670 (idea 4, stage 2): the open incidents as a queue - what needs somebody first, and who is handling each.

The list of `GET /incidents` answers in this order while the alarm procedure is on (`incident.procedures.enabled`); off, the list is as
before and nothing here runs. Order: the urgency of the incident's type (incident_procedures.SEVERITY - the same order that raises a type
when a worse trigger joins), then the ones nobody handles before the ones somebody does, then the longest wait first. The order is never a
stored number: it follows the incident's type and handler at the moment of the read.

State of one open incident:
* `handled` - somebody who can handle it took it or was given it (since: when);
* `seen`    - nobody handles it, but somebody responded to it (or opened it by hand) - incident_stats.responses;
* `waiting` - nobody responded yet. A handler who was deactivated, or lost events.ack at that floor, handles nothing: the incident waits.

Only reads. Review M1: `read` takes every open incident the reader may read (events.read at each incident's floor) before anything is
cut, `build` orders them and lists the first QUEUE_MAX; the counts beside the list count all of them. (incidents.visible cuts the 500
newest first, before the permission filter: more open incidents than that hid the ones waiting longest, and those of a one-floor reader.)
Review M2: "can handle" is authorize(events.ack) of the handler, which carries the one active-account rule - disabled on either side,
Arx or the home platform, refuses (rbac `user_inactive`, services/active_users)."""
from __future__ import annotations

import sqlite3
from typing import Any

from ..rbac import Principal, authorize
from . import incident_procedures as procs
from . import incidents as svc
from .incident_stats import responses
from .timeutil import iso_utc

QUEUE_MAX = 500  # the open incidents listed at most (the counts beside the list count all of them)

# the three levels the screen colours; the order itself is SEVERITY's, type by type
URGENCY: dict[str, str] = {"fire": "high", "panic": "high", "intrusion": "high", "door_forced": "medium", "door_held": "medium", "device_offline": "low", "general": "low"}


def read(conn: sqlite3.Connection, principal: Principal) -> list[sqlite3.Row]:
    """Every open incident this reader may read, oldest first - nothing cut yet."""
    out: list[sqlite3.Row] = []
    allowed: dict[tuple[str, str], bool] = {}
    closed = set(svc.closed_sources(conn, principal))  # PAGE-ACCESS-2770-SWEEP
    for r in conn.execute("SELECT * FROM incidents WHERE status = 'open' ORDER BY opened_at, rowid").fetchall():
        t = svc.target_of(r)
        if t not in allowed:
            allowed[t] = authorize(conn, principal, "events.read", t).allowed
        if allowed[t] and r["id"] not in closed:
            out.append(r)
    return out


def build(conn: sqlite3.Connection, principal: Principal, rows: list[sqlite3.Row], lang: str) -> tuple[list[dict[str, Any]], dict[str, int]]:
    """(the first QUEUE_MAX open incidents serialized for the list in queue order, the counts of all of them). `rows`: `read`'s answer."""
    from .notify_visibility import principal_of

    first = responses(conn, [r["id"] for r in rows])
    people: dict[str, Principal | None] = {}
    able: dict[tuple[str, tuple[str, str]], bool] = {}

    def can_handle(user_id: str, target: tuple[str, str]) -> bool:
        key = (user_id, target)
        if key not in able:
            if user_id not in people:
                people[user_id] = principal_of(conn, user_id)
            p = people[user_id]
            able[key] = p is not None and authorize(conn, p, "events.ack", target).allowed
        return able[key]

    order: list[tuple[tuple[int, int, str, int], sqlite3.Row, dict[str, Any]]] = []
    counts = {"open": len(rows), "unhandled": 0, "unseen": 0}
    for n, r in enumerate(rows):
        available = bool(r["assignee_user_id"]) and can_handle(r["assignee_user_id"], svc.target_of(r))
        hit = first.get(r["id"])
        state = "handled" if available else "seen" if hit or r["opened_by_user_id"] else "waiting"
        counts["unhandled"] += state != "handled"
        counts["unseen"] += state == "waiting"
        q = {"state": state, "urgency": URGENCY.get(r["incident_type"] or "general", "low"),
             "since": (r["assigned_at"] if available else None) or r["opened_at"], "seen_at": iso_utc(hit.at) if hit else None}
        # `rows` come oldest first: inside one second the one inserted first waits longer (n)
        order.append(((procs.rank(r["incident_type"] or "general"), int(available), r["opened_at"], n), r, {"available": available, "queue": q}))
    order.sort(key=lambda x: x[0])
    out: list[dict[str, Any]] = []
    for _key, r, extra in order[:QUEUE_MAX]:  # serialized only when listed
        item = svc.serialize(conn, r, principal, with_chain=False, lang=lang)
        if item["assignee"]:
            item["assignee"]["available"] = extra["available"]
        item["queue"] = extra["queue"]
        out.append(item)
    return out, counts
