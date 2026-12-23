"""MAIL-BY-PERSON-2800: a recipient address of the outgoing mail that is a person's own (`users.email`) gets only the notifications that are open to
that person: those in their notification centre, and as they read them there.

Open to a person = active, a recipient of the notification, and still allowed to see it (services/notify_visibility), at planning and again before a
held or repeated mail. An address that several people share gets what is open to all of them; the address of a person who is blocked gets
nothing. An address that is nobody's stays an address of the installation, and everything here is on top of the rule of the installation's addresses
(services/notify_email.audience_ok). The setting `by_person` of the outgoing mail turns it off; it is on unless somebody did."""
from __future__ import annotations

import sqlite3
from collections.abc import Callable, Collection, Iterable, Mapping
from typing import Any

from .notify_visibility import Reach, principal_of

Users = list[sqlite3.Row]  # id, display_name, username, active


def of(conn: sqlite3.Connection, addresses: Iterable[str]) -> dict[str, Users]:
    """{address: the people whose own e-mail it is, blocked ones too}; an address that is nobody's is absent. Upper and lower case are the same."""
    wanted = {a.strip().lower(): a for a in addresses if isinstance(a, str) and a.strip()}
    out: dict[str, Users] = {}
    if wanted:
        for u in conn.execute("SELECT id, email, display_name, username, active FROM users WHERE email IS NOT NULL AND email != '' ORDER BY username").fetchall():
            address = wanted.get(str(u["email"]).strip().lower())
            if address is not None:
                out.setdefault(address, []).append(u)
    return out


def on(raw: Mapping[str, Any]) -> bool:
    return raw.get("by_person") is not False


def listed(conn: sqlite3.Connection, addresses: Iterable[str]) -> list[dict[str, Any]]:
    """For the settings screen: which of the addresses are of people, who they are, and whether any of them is still active."""
    people = of(conn, addresses)
    return [{"address": a, "names": [u["display_name"] or u["username"] for u in us], "active": any(u["active"] for u in us)} for a, us in people.items()]


def as_read(conn: sqlite3.Connection, n: dict[str, Any], people: Users | None, recipients: Collection[str],
            reach_of: Callable[[str], Reach | None] | None = None) -> dict[str, Any] | None:
    """The decoded notification as the people of one address read it - the very same object when nothing of it is closed to them - or None when it is
    not open to them. `people` None: the address is nobody's."""
    if people is None:
        return n
    active = [u["id"] for u in people if u["active"]]
    for uid in active:
        reach = reach_of(uid) if reach_of else None
        if reach is None:
            p = principal_of(conn, uid)
            if p is None:
                return None
            reach = Reach(conn, p)
        if uid not in recipients or not reach.can_see(n):
            return None
        n = reach.shown(n)
    return n if active else None
