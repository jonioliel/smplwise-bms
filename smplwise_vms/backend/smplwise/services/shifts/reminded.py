"""SHIFT-REMIND-WORKER-2830: a worker on the shift hears the reminders of the tasks of the own team, also without a right to the maintenance (owner,
2026-12-25; the setting `tasks.remind_workers`).

It goes out with the reminder of the maintenance (services/maintenance/reminders.py), at the same moment, for the same shift, and only while those reminders
are on. Whoever sees the task in the maintenance hears that one and not this one. Whoever was denied the maintenance on purpose hears nothing, by the rule of
the page of the shift (services/shifts/planned.py `lends`).

The notice opens nothing: it has the name of the task, the hour and the team, and leads to the page of the shift, which shows the task while the worker is on.
The manager who stands in for an empty shift is not told here: they have a notice of their own (services/shifts/unmanned.py)."""
from __future__ import annotations

import datetime as dt
import logging
import sqlite3
from typing import Any

from ...rbac import authorize
from ..maintenance import access
from ..maintenance.duty import KINDS, Duty, covers
from ..notify_visibility import principals_of
from ..values import clip
from . import settings
from .tell import LINK

log = logging.getLogger("smplwise.shifts")
SOON, LATE = "shift.task_soon", "shift.task_late"


def lent(conn: sqlite3.Connection, principal: Any, row: Any) -> bool:
    """No right to see the task, only because nobody gave one."""
    return not access.visible(access.Viewer(conn, principal), row) and authorize(conn, principal, access.VIEW, access.target_of(row)).reason == "no_binding"


def people(conn: sqlite3.Connection, row: Any, soon: bool) -> tuple[dict[str, Any] | None, list[str]]:
    """The team, and those of its shift who hear of the task only here: `soon`, the shift that will do it; late, the one that works now."""
    st = settings.load(conn)
    if not row["owner_team_id"] or row["kind"] not in KINDS or not (st["enabled"] and st["tasks"]["remind_workers"]):
        return None, []
    duty = Duty(conn)
    team = duty.teams.get(row["owner_team_id"])
    if team is None or not covers(team, row):
        return None, []
    on = duty.shift_of(duty.until(row["due_date"]), row) if soon else duty.board.on_now(team["id"])
    return team, [u for u, p in principals_of(conn, on).items() if lent(conn, p, row)]


def tell(conn: sqlite3.Connection, row: Any, level: str) -> list[str]:
    """`level`: "soon" or "overdue", as the maintenance says it. Whom it told. Never raises into the pass of the reminders."""
    from ..notify import Signal, emit

    told: list[str] = []
    try:
        if level == "overdue":
            close(conn, row["id"], row["due_date"], (SOON,))
        team, who = people(conn, row, level == "soon")
        day = dt.date.fromisoformat(row["due_date"])
        for u in who:
            source = SOON if level == "soon" else LATE
            emit(conn, Signal(source=source, subject_kind="session", subject_id=u, initiator_user_id=u, dedupe_key=f"{source}:{row['id']}:{row['due_date']}:{u}", link=LINK,
                              params={"name": clip(row["title"], 80), "when": f"{day.day}.{day.month}" + (f" {row['due_time']}" if row["due_time"] else ""), "team": team["name"]}))  # type: ignore[index]
            told.append(u)
    except Exception:  # noqa: BLE001 - a notice never stops the reminders of the maintenance
        log.warning("the shift was not told of a maintenance task", exc_info=True)
    return told


def over(conn: sqlite3.Connection, task_id: str, due: str | None) -> None:
    """`close` for a write of the maintenance: never raises into it."""
    if not due:
        return
    try:
        close(conn, task_id, due)
    except Exception:  # noqa: BLE001 - a notice never undoes the change it speaks of (emit rolls back its own part)
        log.warning("the notices of a maintenance task were not closed", exc_info=True)


def close(conn: sqlite3.Connection, task_id: str, due: str, sources: tuple[str, ...] = (SOON, LATE)) -> None:
    """The task was done, moved, paused or deleted, or its hour passed: the notices of that date are over."""
    from ..notify import Signal, emit

    for source in sources:
        prefix = f"{source}:{task_id}:{due}:"
        for r in conn.execute("SELECT dedupe_key FROM notifications WHERE source = ? AND state != 'resolved' AND substr(dedupe_key, 1, ?) = ?", (source, len(prefix), prefix)).fetchall():
            emit(conn, Signal(source=source, subject_kind="session", subject_id="", dedupe_key=r["dedupe_key"], resolve=True))
