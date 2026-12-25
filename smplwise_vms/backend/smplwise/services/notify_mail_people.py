"""MAIL-BY-PERSON-2800: a recipient address of the outgoing mail that is a person's own (`users.email`) gets only the notifications that are open to
that person: those in their notification centre, and as they read them there.

Open to a person = active, a recipient of the notification, and still allowed to see it (services/notify_visibility), at planning and again before a
held or repeated mail. An address that several people share gets what is open to all of them; the address of a person who is blocked gets
nothing. An address that is nobody's stays an address of the installation, and everything here is on top of the rule of the installation's addresses
(services/notify_email.audience_ok). The setting `by_person` of the outgoing mail turns it off; it is on unless somebody did.

An address that stops being a person's own leaves the list (`leaves`): it never becomes an address of the installation by itself. The new address of
the person is not put in its place, because who gets the mail of the installation is decided in the settings of the mail.

RESTORE-KEEPS-REMOVED-2810: an address in `waiting` of the settings gets nothing until an administrator approves it (services/notify_mail_restore)."""
from __future__ import annotations

import json
import sqlite3
from collections.abc import Callable, Collection, Iterable, Mapping
from typing import Any

from ..db import get_setting, set_setting
from .notify_visibility import Reach, principal_of

Users = list[sqlite3.Row]  # id, display_name, username, active

TOLD = "notify.mail_people_told"  # settings: the administrators were told after the upgrade, or there was nothing to tell
SOURCE = "notify.mail_people"
EMPTY = "notify.channel:email:no_address"
WAIT = "notify.channel:email:waiting"
RECIPIENTS, WAITING = "recipients", "waiting"  # the two lists of `email_json`
LINK = "#/system/notifications?section=mail"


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


def key(address: Any) -> str:
    """Upper and lower case are the same address."""
    return address.strip().lower() if isinstance(address, str) else ""


def addresses(raw: Mapping[str, Any], kind: str) -> list[str]:
    have = raw.get(kind)
    return [a for a in have if key(a)] if isinstance(have, list) else []


def write(conn: sqlite3.Connection, raw: Mapping[str, Any], lists: Mapping[str, list[str]]) -> None:
    """The settings of the mail with these lists; there is no `waiting` when nothing waits."""
    new = {**raw, **lists}
    if not new.get(WAITING):
        new.pop(WAITING, None)
    conn.execute("UPDATE notify_settings SET email_json = ? WHERE id = 1", (json.dumps(new, ensure_ascii=False),))


def listed(conn: sqlite3.Connection, addresses: Iterable[str]) -> list[dict[str, Any]]:
    """For the settings screen: which of the addresses are of people, who they are, and whether any of them is still active."""
    people = of(conn, addresses)
    return [{"address": a, "names": [u["display_name"] or u["username"] for u in us], "active": any(u["active"] for u in us)} for a, us in people.items()]


def leaves(conn: sqlite3.Connection, address: str | None, *, erased: bool = False) -> bool:
    """The address is written on the person no more: they have another one or none, or (`erased`) their details were deleted, and then it also leaves a
    list that is not by the person. An address that somebody else has stays. When it was the last one, the administrators are told. True: it left."""
    from .notify_email import _raw

    raw = _raw(conn) if key(address) else {}
    left = {kind: [a for a in raw[kind] if key(a) != key(address)] for kind in (RECIPIENTS, WAITING) if raw.get(kind)}
    if all(len(rest) == len(raw[kind]) for kind, rest in left.items()) or not (erased or on(raw)) or of(conn, [str(address)]):
        return False
    write(conn, raw, left)
    tell_of_list(conn)
    return True


def tell_of_list(conn: sqlite3.Connection) -> None:
    """The administrators are told when the outgoing mail has no address left, and when addresses wait for them; what is not so any more is over."""
    from ..sysnote import note
    from .notify_email import _raw

    raw = _raw(conn)
    waiting = len(addresses(raw, WAITING))
    _notice(conn, EMPTY, note("health.mail_no_address") if raw.get("host") and not addresses(raw, RECIPIENTS) else None)
    _notice(conn, WAIT, note("health.mail_waiting", n=waiting) if waiting else None)


def _notice(conn: sqlite3.Connection, dedupe_key: str, said: Any) -> None:
    """One open notice with what is so now: nothing is told twice, and with nothing to say it is over."""
    from . import notify

    told = conn.execute("SELECT params_json FROM notifications WHERE dedupe_key = ? AND state != 'resolved' LIMIT 1", (dedupe_key,)).fetchone()
    if said is None:
        if told:
            notify.emit(conn, notify.Signal("notify.channel", "system", "email", dedupe_key=dedupe_key, resolve=True))
    elif not told or json.loads(told[0] or "{}").get("name") != str(said):
        notify.emit(conn, notify.Signal("notify.channel", "system", "email", params={"name": said}, dedupe_key=dedupe_key, link=LINK))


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


# ---------------------------------------------------------------- after the upgrade

def _left_out(conn: sqlite3.Connection, uid: str) -> bool:
    """An administrator may see everything, but a mailed source can have a list of people of its own without them."""
    for p in conn.execute("SELECT source, recipients_json FROM notify_policies WHERE enabled = 1 AND json_extract(channels_json, '$.email')").fetchall():
        to = json.loads(p["recipients_json"] or "{}")
        if to.get("rule") == "users":
            if uid not in (to.get("user_ids") or []):
                return True
        elif to.get("rule") not in ("scope", "managers") and conn.execute(  # a list that is kept elsewhere: who had the mails of the last two weeks
                """SELECT 1 FROM notification_deliveries d JOIN notifications n ON n.id = d.notification_id
                   WHERE d.channel = 'email' AND d.status = 'sent' AND n.source = ?
                     AND NOT EXISTS (SELECT 1 FROM notification_recipients r WHERE r.notification_id = n.id AND r.user_id = ?) LIMIT 1""", (p["source"], uid)).fetchone():
            return True
    return False


def getting_less(conn: sqlite3.Connection, addresses: Iterable[str]) -> list[str]:
    """The addresses that get less by the rule than they got as addresses of the installation."""
    from ..rbac import is_system_admin

    out = []
    for address, users in of(conn, addresses).items():
        active = [u["id"] for u in users if u["active"]]
        if not active or any(not is_system_admin(conn, uid) or _left_out(conn, uid) for uid in active):
            out.append(address)
    return out


def tell_after_upgrade(conn: sqlite3.Connection, addresses: Iterable[str]) -> int:
    """Once in an installation: the administrators are told how many addresses get less from now on, how many are nobody's and get everything, and
    where they are seen and it is changed. The notification is kept long after the details of a person were deleted, so it has no address. How many
    addresses it was about."""
    from ..sysnote import note
    from . import notify

    if get_setting(conn, TOLD):
        return 0
    addresses = list(addresses)
    less = len(getting_less(conn, addresses))
    nobodys = len({a.strip().lower() for a in addresses}) - len(of(conn, addresses))
    if less or nobodys:
        said = note("mail.both" if less and nobodys else "mail.less" if less else "mail.nobodys", less=less, nobodys=nobodys)
        notify.emit(conn, notify.Signal(SOURCE, "system", "email", params={"name": said}, link=LINK))
    set_setting(conn, TOLD, "1")
    return less + nobodys
