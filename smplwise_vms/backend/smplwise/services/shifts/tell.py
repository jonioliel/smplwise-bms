"""SHIFT-ROSTER-2820: what a worker is told about the own shifts, through the one notification pipeline. One notice for a person and a save, however many
slots it touched. A notice names the team and the time, never another person."""
from __future__ import annotations

import datetime as dt
import logging
import sqlite3
from typing import Any

from ...db import new_id
from .board import Slot

log = logging.getLogger("smplwise.shifts")
LINK = "#/shift/now"
NAMES = 3  # so many names fit in one message; the others are a count


def when(slot: Slot, more: int = 0) -> str:
    """'30.12 07:00-15:00', and how many more: no word in it, so it reads the same in every language."""
    return f"{slot.day.day}.{slot.day.month} {slot.part['start']}-{slot.part['end']}" + (f" (+{more})" if more else "")


def changes_link(slot: Slot) -> str:
    """The board on the week of a slot (from its Sunday), with the requests to swap in front."""
    return f"#/shift/board?view=changes&from={(slot.day - dt.timedelta(days=slot.day.isoweekday() % 7)).isoformat()}"


def tell(conn: sqlite3.Connection, source: str, user_id: str, team: dict[str, Any], slots: list[Slot], *, link: str = LINK, **more: Any) -> str | None:
    from .. import notify

    slots = sorted(slots, key=lambda s: s.a)
    params = {"team": team["name"], "when": when(slots[0], len(slots) - 1) if slots else "", **more}
    try:
        return notify.emit(conn, notify.Signal(source=source, subject_kind="session", subject_id=user_id, initiator_user_id=user_id, dedupe_key=f"{source}:{user_id}:{new_id()}",
                                        params=params, link=link))
    except Exception:  # noqa: BLE001 - a notice never undoes the change it speaks of (emit rolls back its own part)
        log.warning("shift notice %s failed", source, exc_info=True)
        return None


def joined(conn: sqlite3.Connection, team: dict[str, Any], user_id: str) -> None:
    """Somebody made this person a member. Always told: from now on the team's manager sees when they work and how to reach them."""
    tell(conn, "shift.team_joined", user_id, team, [])


def missing(conn: sqlite3.Connection, team: dict[str, Any], count: int) -> None:
    """The manager of a restored team: so many of its people have no account here. Their names are on the screen."""
    tell(conn, "shift.people_missing", team["manager_user_id"], team, [], link="#/shift/team", count=count)


def kind_words(source: str, place: str) -> dict[str, Any]:
    """The name of a kind of alert and its place for a sentence, in both languages."""
    from ..notify_policy import BY_KEY, I18N_PARAM
    from ..notify_policy_en import TEMPLATES_EN

    he = BY_KEY[source].label
    return {"name": he, "place": place or "לא ידוע", I18N_PARAM: {"en": {"name": TEMPLATES_EN[source][0] if source in TEMPLATES_EN else he, "place": place or "not known"}}}


def few(names: list[str]) -> str:
    """The first names, short, and how many more."""
    from ..values import clip

    names = list(dict.fromkeys(names))
    return ", ".join(clip(x, 28) for x in names[:NAMES]) + (f" (+{len(names) - NAMES})" if len(names) > NAMES else "")


def rule_words(names: list[str]) -> dict[str, Any]:
    """The names of the rules behind the critical alerts that do not ring by themselves, in both languages; nothing when there are none."""
    from ..notify_policy import I18N_PARAM

    said = few(names)
    return {"rules": f" לפי הכללים: {said}." if said else "", I18N_PARAM: {"en": {"rules": f" By the rules: {said}." if said else ""}}}


def waiting(conn: sqlite3.Connection, user_id: str, source: str, params: dict[str, Any]) -> str | None:
    """One message to somebody who came on duty: so many open alerts wait. It rings like an alert of the shift, also at night; None = it is switched off."""
    from .. import notify

    nid = tell(conn, source, user_id, {"name": ""}, [], **params)
    if nid is not None:
        notify._enqueue(conn, "dispatch", nid, {"mode": "escalate", "step": 1, "users": [user_id], "shift": "waiting"})
    return nid


def changes(conn: sqlite3.Connection, team: dict[str, Any], before: dict[tuple, Slot], after: dict[tuple, Slot], actor: str, active: set[str], now) -> list[str]:
    """Tell everybody whose future slots changed, once: `shift.assigned` when they only gained, otherwise `shift.changed`. The actor knows already."""
    gained: dict[str, list[Slot]] = {}
    lost: dict[str, list[Slot]] = {}
    for key in {*before, *after}:
        old, new = before.get(key), after.get(key)
        was, is_ = set(old.people) if old else set(), set(new.people) if new else set()
        if (new or old).b <= now:  # type: ignore[union-attr]
            continue
        for u in is_ - was:
            gained.setdefault(u, []).append(new)  # type: ignore[arg-type]
        for u in was - is_:
            lost.setdefault(u, []).append(old)  # type: ignore[arg-type]
    people = [u for u in {**gained, **lost} if u in active and u != actor]
    for u in people:
        tell(conn, "shift.changed" if u in lost else "shift.assigned", u, team, gained.get(u) or lost[u])
    return people
