"""ARX-SYSTEM-ADMIN-2860: an Arx-only user as a system administrator.

The role is an ordinary `system_admin` binding, and it counts only together with a row of `arx_system_admins` that names the same binding.
`rbac_admin.insert_binding` is the one place that writes such a row, after `refuse_appointment`: an administrator of the home system, from
inside. So a binding that came some other way (an archive, a hand edit, a version before this one) grants nothing.

A restore replaces the users and their roles. `today` is asked before it and `after_restore` right after the rows are in: who is an administrator
here stays one - exactly as he was, when an Arx-only user restores (services/admin_rows.py) - and whom the archive would make one waits (`held`)
for an administrator's decision."""
from __future__ import annotations

import sqlite3
from dataclasses import dataclass
from typing import Any

from ..audit import audit
from ..db import now_iso
from ..errors import ApiError
from ..i18n import t
from ..rbac import INSTALLATION, LOCAL_ID_PREFIX, Principal
from . import admin_rows

ROLE = "system_admin"


def _no_table(exc: sqlite3.OperationalError) -> bool:
    return "no such table: arx_system_admins" in str(exc)


def appointed_binding(conn: sqlite3.Connection, user_id: str) -> str | None:
    """The binding that makes this Arx-only user a system administrator, or None. A database from before the table: nobody is one."""
    try:
        row = conn.execute("SELECT binding_id FROM arx_system_admins WHERE user_id = ? AND state = 'appointed'", (user_id,)).fetchone()
    except sqlite3.OperationalError as exc:
        if _no_table(exc):
            return None
        raise
    return row["binding_id"] if row is not None else None


def counts(conn: sqlite3.Connection, user_id: str, rows: list[Any]) -> list[Any]:
    """rbac._active_bindings for an Arx-only user: nothing through a group, and `system_admin` only at the whole installation and only the
    appointed binding."""
    own = [b for b in rows if b["subject_kind"] == "user"]
    if not any(b["role_id"] == ROLE for b in own):
        return own
    appointed = appointed_binding(conn, user_id)
    return [b for b in own if b["role_id"] != ROLE
            or (appointed is not None and b["id"] == appointed and b["effect"] == "allow" and (b["scope_type"], b["scope_id"]) == INSTALLATION)]


def refuse_appointment(conn: sqlite3.Connection, principal: Principal, subject_kind: str, subject_id: str, *, remote: bool) -> None:
    """Who may make somebody a system administrator: an Arx-only identity never may (whoever takes one over cannot add another), and an
    Arx-only user is appointed from inside only. Every refusal is audited."""
    from . import rbac_admin_text  # noqa: F401 - registers `rbac.*`

    if is_arx(principal):
        code = "system_admin_appoint_home_only"
    elif subject_kind == "user" and subject_id.startswith(LOCAL_ID_PREFIX) and remote:
        code = "system_admin_appoint_inside_only"
    else:
        return
    audit(conn, actor=principal, action="rbac.bind", decision="denied", resource_type=subject_kind, resource_id=subject_id, reason=code, details={"role_id": ROLE})
    raise ApiError(403, code, t(f"rbac.{code}"))


def refuse_answer(conn: sqlite3.Connection, principal: Principal, kind: str, subject_id: str, *, remote: bool) -> None:
    """Who answers for a role that waits: an administrator of the home system, from inside. Every refusal is audited."""
    if not is_arx(principal) and not remote:
        return
    code = "system_admin_appoint_home_only" if is_arx(principal) else "system_admin_appoint_inside_only"
    audit(conn, actor=principal, action="identity.local.admin_held", decision="denied", resource_type=kind, resource_id=subject_id, reason=code)
    raise ApiError(403, code, t(f"rbac.{code}"))


def is_arx(principal: Principal) -> bool:
    return getattr(principal, "source", "") == "local" or str(principal.user_id or "").startswith(LOCAL_ID_PREFIX)


def record(conn: sqlite3.Connection, user_id: str, role_id: str, binding_id: str, by: str | None) -> bool:
    """insert_binding gave this Arx-only user a role: the appointment is written, or whatever was kept for them ends. True = appointed now."""
    clear(conn, user_id)
    if role_id != ROLE:
        return False
    conn.execute("INSERT INTO arx_system_admins(user_id, state, binding_id, by_user, at) VALUES (?, 'appointed', ?, ?, ?)", (user_id, binding_id, by, now_iso()))
    return True


def clear(conn: sqlite3.Connection, user_id: str) -> int:
    return conn.execute("DELETE FROM arx_system_admins WHERE user_id = ?", (user_id,)).rowcount


def held_rows(conn: sqlite3.Connection) -> list[dict[str, Any]]:
    """The people and the groups whose role waits for a decision, by name."""
    try:
        # a person of the home system may be known only by its list (ha_users) until the first sign-in
        rows = conn.execute("""SELECT a.user_id AS id, a.kind, COALESCE(u.username, h.username, '') AS username,
                                      COALESCE(NULLIF(u.display_name, ''), h.name, h.username, u.username, a.user_id) AS display_name, a.at
                               FROM arx_system_admins a LEFT JOIN users u ON u.id = a.user_id LEFT JOIN ha_users h ON h.id = a.user_id
                               WHERE a.state = 'held' AND a.kind = 'user' AND COALESCE(u.id, h.id) IS NOT NULL AND u.deleted_at IS NULL
                               UNION ALL SELECT a.user_id, a.kind, '', g.name, a.at FROM arx_system_admins a JOIN groups g ON g.id = a.user_id
                               WHERE a.state = 'held' AND a.kind = 'group' ORDER BY 4, 3""").fetchall()
    except sqlite3.OperationalError as exc:
        if _no_table(exc):
            return []
        raise
    return [dict(r) for r in rows]


def is_held(conn: sqlite3.Connection, user_id: str) -> bool:
    return any(r["id"] == user_id for r in held_rows(conn))


# ---------------------------------------------------------------- a restore

_GIVEN = "SELECT * FROM bindings WHERE role_id = 'system_admin' AND effect = 'allow' AND revoked_at IS NULL"
_GROUP_ROLE = " AND subject_kind = 'group' AND scope_type = 'installation' AND scope_id = '*'"


@dataclass(frozen=True)
class Today:
    """Who holds the role here, read before a restore replaces the rows. A person: the rows that make them one."""
    people: dict[str, dict[str, Any]]
    groups: frozenset[str]
    count: int  # rbac.admin_count: the administrators of the home system
    kept: admin_rows.Kept = admin_rows.Kept()  # every row about the people


NOBODY = Today({}, frozenset(), 0)


def today(conn: sqlite3.Connection) -> Today:
    from ..rbac import admin_count, is_system_admin
    from .active_users import is_disabled

    given = [dict(b) for b in conn.execute(_GIVEN + " ORDER BY created_at DESC, id").fetchall()]
    groups = frozenset(b["subject_id"] for b in given if b["subject_kind"] == "group" and (b["scope_type"], b["scope_id"]) == INSTALLATION)
    ids = {b["subject_id"] for b in given if b["subject_kind"] == "user"}
    for g in groups:
        ids |= {m[0] for m in conn.execute("SELECT user_id FROM group_members WHERE group_id = ?", (g,)).fetchall()}
    people: dict[str, dict[str, Any]] = {}
    for uid in sorted(ids):
        if is_disabled(conn, uid) or not is_system_admin(conn, uid):
            continue
        own = [b for b in given if b["subject_kind"] == "user" and b["subject_id"] == uid and (b["scope_type"], b["scope_id"]) == INSTALLATION]
        appointed = appointed_binding(conn, uid)
        user = conn.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone()
        password = conn.execute("SELECT * FROM auth_local_credentials WHERE user_id = ?", (uid,)).fetchone()
        people[uid] = {"user": dict(user) if user is not None else None, "password": dict(password) if password is not None else None,
                       "binding": next((b for b in own if appointed is None or b["id"] == appointed), None)}
    return Today(people, groups, admin_count(conn), admin_rows.read(conn, list(people)))


def keep_people(rows: dict[str, list[dict[str, Any]]], now: Today) -> None:
    """Into the rows a restore keeps when the archive does not have them (services/backup._restore): the people who are administrators."""
    for table, part in (("users", "user"), ("auth_local_credentials", "password")):
        have = {r.get("id") or r.get("user_id") for r in rows.get(table, [])}
        rows.setdefault(table, []).extend(p[part] for uid, p in now.people.items() if p[part] is not None and uid not in have)


def after_restore(conn: sqlite3.Connection, before: Today, actor: Any = None) -> int:
    """Right after the rows are in, before the reach of anybody is asked. Returns how many wait for a decision now.

    - Who is a system administrator here stays one, whatever the archive says: this is decided here, never by an archive. When an Arx-only user
      restores, nothing about them changes at all.
    - An Arx-only user whom the archive makes one waits. When an Arx-only user restores, so does a person of the home system and a group:
      he appoints nobody, and an archive is not a way around that."""
    from ..rbac import is_system_admin

    waiting = [(r["id"], r["kind"]) for r in held_rows(conn)]
    now = now_iso()
    by_arx = actor is not None and is_arx(actor)
    if by_arx:
        admin_rows.put_back(conn, before.kept)
    appointed = [dict(r) for r in conn.execute("SELECT * FROM arx_system_admins WHERE state = 'appointed'").fetchall()] if by_arx else []
    conn.execute("DELETE FROM arx_system_admins")
    held: dict[str, str] = {}
    for b in conn.execute(_GIVEN + " ORDER BY created_at DESC, id").fetchall():
        kind, sid = b["subject_kind"], b["subject_id"]
        arx = kind == "user" and sid.startswith(LOCAL_ID_PREFIX)
        if kind == "group" and by_arx and sid in before.groups and (b["scope_type"], b["scope_id"]) == INSTALLATION:
            for (uid,) in conn.execute("SELECT user_id FROM group_members WHERE group_id = ?", (sid,)).fetchall():
                if uid not in before.people:
                    conn.execute("DELETE FROM group_members WHERE group_id = ? AND user_id = ?", (sid, uid))
                    held[uid] = "user"
            continue
        if sid in before.people if by_arx else not arx:
            continue
        conn.execute("UPDATE bindings SET revoked_at = ? WHERE id = ?", (now, b["id"]))
        if sid not in before.people and (arx or (b["scope_type"], b["scope_id"]) == INSTALLATION):
            held[sid] = kind
    for a in appointed:
        if a["user_id"] in before.people:
            conn.execute(f"INSERT INTO arx_system_admins({', '.join(a)}) VALUES ({', '.join('?' * len(a))})", tuple(a.values()))
    for uid, rows in before.people.items():
        if not by_arx:
            _stays(conn, uid, rows, now)
    for sid, kind in {**{s: k for s, k in waiting if s not in before.people}, **held}.items():  # who waited before the restore waits still
        if (kind == "user" and is_system_admin(conn, sid)) or not _still_waits(conn, sid, kind, sid in held):
            continue
        conn.execute("INSERT INTO arx_system_admins(user_id, kind, state, binding_id, by_user, at) VALUES (?, ?, 'held', NULL, NULL, ?)", (sid, kind, now))
        if sid in held:
            audit(conn, actor=actor, action="identity.local.admin_held", decision="allowed", resource_type=kind, resource_id=sid, reason="restored")
    return len(held_rows(conn))


def _still_waits(conn: sqlite3.Connection, sid: str, kind: str, from_now: bool) -> bool:
    if kind == "group":
        return conn.execute("SELECT 1 FROM groups WHERE id = ?", (sid,)).fetchone() is not None \
            and conn.execute(_GIVEN + _GROUP_ROLE + " AND subject_id = ?", (sid,)).fetchone() is None
    user = conn.execute("SELECT deleted_at FROM users WHERE id = ?", (sid,)).fetchone()
    if user["deleted_at"] if user is not None else conn.execute("SELECT 1 FROM ha_users WHERE id = ?", (sid,)).fetchone() is None:
        return False
    return from_now or not sid.startswith(LOCAL_ID_PREFIX) or not _has_role(conn, sid)  # an Arx-only user has one role: another one was the decision


def _stays(conn: sqlite3.Connection, uid: str, rows: dict[str, Any], now: str) -> None:
    """The person is a system administrator after the restore as before it: the account is on, nothing blocks the role, and the role is there."""
    from ..rbac import is_system_admin

    if (u := rows["user"]) is not None:
        conn.execute("UPDATE users SET source = ?, active = ?, deleted_at = ?, disabled_at = ?, disabled_by = ? WHERE id = ?",
                     (u["source"], u["active"], u["deleted_at"], u["disabled_at"], u["disabled_by"], uid))
    else:  # known only to the home system's list until now
        conn.execute("UPDATE users SET active = 1, deleted_at = NULL WHERE id = ?", (uid,))
    if uid.startswith(LOCAL_ID_PREFIX):  # one role: the one from here
        conn.execute("UPDATE bindings SET revoked_at = ? WHERE subject_kind = 'user' AND subject_id = ? AND revoked_at IS NULL AND role_id != 'emergency_open'", (now, uid))
        b = _give(conn, uid, rows["binding"], now)
        conn.execute("INSERT INTO arx_system_admins(user_id, state, binding_id, by_user, at) VALUES (?, 'appointed', ?, ?, ?)", (uid, b["id"], b["assigned_by"], now))
        return
    if is_system_admin(conn, uid):
        return
    blocks = "role_id = 'system_admin' AND effect = 'deny' AND revoked_at IS NULL AND scope_type = 'installation' AND scope_id = '*'"
    conn.execute(f"UPDATE bindings SET revoked_at = ? WHERE subject_kind = 'user' AND subject_id = ? AND {blocks}", (now, uid))
    conn.execute(f"DELETE FROM group_members WHERE user_id = ? AND group_id IN (SELECT subject_id FROM bindings WHERE subject_kind = 'group' AND {blocks})", (uid,))
    if not is_system_admin(conn, uid):  # the binding of before, or - the role came with a group that does not give it any more - one of their own
        _give(conn, uid, rows["binding"], now)


def _give(conn: sqlite3.Connection, uid: str, row: dict[str, Any] | None, now: str) -> dict[str, Any]:
    from ..db import new_id, permission_revision

    b = row or {"id": new_id(), "subject_kind": "user", "subject_id": uid, "role_id": ROLE, "scope_type": INSTALLATION[0], "scope_id": INSTALLATION[1], "effect": "allow",
                "permission_revision": permission_revision(conn), "assigned_by": None, "created_at": now, "expires_at": None, "revoked_at": None}
    conn.execute(f"INSERT OR REPLACE INTO bindings({', '.join(b)}) VALUES ({', '.join('?' * len(b))})", tuple(b.values()))  # nothing refers to a binding's row
    return b


class NoAdministratorLeft(ValueError):
    """The restore is refused and everything goes back (the routes roll a ValueError back)."""

    def __init__(self) -> None:
        super().__init__("the restore would leave no administrator of the home system")
        self.user_message = t("rbac.restore_no_admin")


def keep_one(conn: sqlite3.Connection, before: Today) -> None:
    from ..rbac import admin_count

    if before.count and not admin_count(conn):
        raise NoAdministratorLeft()


def _has_role(conn: sqlite3.Connection, user_id: str) -> bool:
    return conn.execute("SELECT 1 FROM bindings WHERE subject_kind = 'user' AND subject_id = ? AND revoked_at IS NULL AND role_id != 'emergency_open'",
                        (user_id,)).fetchone() is not None
