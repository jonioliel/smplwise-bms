"""RESTORE-KEEPS-REMOVED-2810: the recipient addresses of the outgoing mail after a backup was restored (services/backup.restore).

The list is the backup's. An address that left the list with its person since (notify_mail_people.leaves) stays out of it, also when the backup
brings its people back. When it cannot be known whether an address left, the address waits: it is in `waiting` of the mail's settings and not
among the recipients, so nothing is sent to it, until an administrator approves it or takes it off (notify_email.update_email)."""
from __future__ import annotations

import json
import sqlite3
from collections.abc import Collection, Iterable, Mapping
from dataclasses import dataclass
from typing import Any

from . import notify_mail_people as people
from .notify_mail_people import RECIPIENTS, WAITING, addresses, key


@dataclass(frozen=True)
class Today:
    """What the restore finds. Every address is a `key`."""
    by_person: bool
    listed: frozenset[str]
    own: frozenset[str]  # the addresses of the people of today
    had: Mapping[str, list[bool]]  # an address of a person of the backup -> for each such person who is known here: were their details erased


def _own(conn: sqlite3.Connection) -> frozenset[str]:
    return frozenset(key(r[0]) for r in conn.execute("SELECT email FROM users WHERE email IS NOT NULL").fetchall() if key(r[0]))


def remember(conn: sqlite3.Connection, users: Iterable[Any], purged: Collection[str]) -> Today:
    """Before the rows are replaced. `users`: the people of the backup, also when the restore does not bring them; none when it does not say.
    `purged`: whose details were deleted (services/local_privacy.purged)."""
    from .notify_email import _raw

    raw, had = _raw(conn), dict[str, list[bool]]()
    erased = {**{r[0]: False for r in conn.execute("SELECT id FROM users").fetchall()}, **dict.fromkeys(purged, True)}
    for u in users:
        if isinstance(u, dict) and key(u.get("email")) and str(u.get("id")) in erased:
            had.setdefault(key(u["email"]), []).append(erased[str(u["id"])])
    return Today(people.on(raw), frozenset(map(key, addresses(raw, RECIPIENTS))), _own(conn), had)


def _place(a: str, today: Today, own: frozenset[str], by_person: bool) -> str:
    """Where an address of the restored list belongs. `own`, `by_person`: the people and the rule after the restore."""
    if a in today.own:  # it did not leave; but it does not become an address of the installation by itself
        return RECIPIENTS if a in own or (a in today.listed and not today.by_person) else WAITING
    if a in today.listed:
        return RECIPIENTS
    if a in today.had:  # who had it is here, and has it no more
        return "left" if today.by_person or any(today.had[a]) else WAITING
    return RECIPIENTS if a in own and by_person else WAITING  # its person came with the backup, and gets what is open to them


def settle(conn: sqlite3.Connection, today: Today, tell: bool) -> dict[str, int]:
    """Once the backup's rows are in. `tell`: the administrators are told what waits for them. Returns how many addresses left and how many wait."""
    from .notify_email import _raw

    raw = _raw(conn)
    own, by_person = _own(conn), people.on(raw)
    out: dict[str, dict[str, str]] = {RECIPIENTS: {}, WAITING: {}, "left": {}}
    for kind in (RECIPIENTS, WAITING):
        for a in addresses(raw, kind):
            place = _place(key(a), today, own, by_person)
            if kind == WAITING and place == RECIPIENTS and key(a) not in today.listed:
                place = WAITING  # only an administrator approves it
            if key(a) not in out[RECIPIENTS]:
                out[place].setdefault(key(a), a)
    if any(out.values()):
        people.write(conn, raw, {k: list(out[k].values()) for k in (RECIPIENTS, WAITING)})
    if tell:
        people.tell_of_list(conn)
    return {"left": len(out["left"]), WAITING: len(out[WAITING])}
