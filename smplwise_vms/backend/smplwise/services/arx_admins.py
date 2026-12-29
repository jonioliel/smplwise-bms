"""ARX-SYSTEM-ADMIN-2860: an Arx-only user as a system administrator.

The role is an ordinary `system_admin` binding, and it counts only together with a row of `arx_system_admins` that names the same binding.
`rbac_admin.insert_binding` is the one place that writes such a row, after `refuse_appointment`: an administrator of the home system, from
inside. So a binding that came some other way (an archive, a hand edit, a version before this one) grants nothing.

A restore replaces the users and their roles. `effective` is asked before it and `after_restore` right after the rows are in: who was an
administrator here stays one, and every other Arx-only `system_admin` binding ends and waits (`held`) for an administrator's decision."""
from __future__ import annotations

import sqlite3
from typing import Any

from ..audit import audit
from ..db import now_iso
from ..errors import ApiError
from ..i18n import t
from ..rbac import INSTALLATION, LOCAL_ID_PREFIX, Principal

ROLE = "system_admin"
_LIVE = """SELECT b.* FROM bindings b WHERE b.subject_kind = 'user' AND substr(b.subject_id, 1, 2) = 'l_' AND b.role_id = 'system_admin'
           AND b.effect = 'allow' AND b.revoked_at IS NULL"""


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


def is_arx(principal: Principal) -> bool:
    return principal.source == "local" or str(principal.user_id or "").startswith(LOCAL_ID_PREFIX)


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
    """The people whose role waits for a decision, by name."""
    try:
        rows = conn.execute("""SELECT a.user_id AS id, u.username, u.display_name, a.at FROM arx_system_admins a JOIN users u ON u.id = a.user_id
                               WHERE a.state = 'held' AND u.deleted_at IS NULL ORDER BY u.display_name, u.username""").fetchall()
    except sqlite3.OperationalError as exc:
        if _no_table(exc):
            return []
        raise
    return [dict(r) for r in rows]


def is_held(conn: sqlite3.Connection, user_id: str) -> bool:
    return any(r["id"] == user_id for r in held_rows(conn))


# ---------------------------------------------------------------- a restore

def effective(conn: sqlite3.Connection) -> set[str]:
    """Before the rows are replaced: the Arx-only users who are system administrators here now."""
    from ..rbac import is_system_admin
    from .active_users import is_disabled

    return {uid for uid in {b["subject_id"] for b in conn.execute(_LIVE).fetchall()} if not is_disabled(conn, uid) and is_system_admin(conn, uid)}


def after_restore(conn: sqlite3.Connection, were: set[str], actor: Any = None) -> int:
    """Right after the rows are in, before the reach of anybody is asked. Returns how many people wait for a decision now."""
    waiting = {r["id"] for r in held_rows(conn)}
    conn.execute("DELETE FROM arx_system_admins")
    now = now_iso()
    held: set[str] = set()
    for b in conn.execute(_LIVE + " ORDER BY b.created_at DESC, b.id").fetchall():
        uid = b["subject_id"]
        if uid in were and (b["scope_type"], b["scope_id"]) == INSTALLATION and appointed_binding(conn, uid) is None:
            conn.execute("INSERT INTO arx_system_admins(user_id, state, binding_id, by_user, at) VALUES (?, 'appointed', ?, ?, ?)", (uid, b["id"], b["assigned_by"], now))
            continue
        conn.execute("UPDATE bindings SET revoked_at = ? WHERE id = ?", (now, b["id"]))
        if uid not in were:
            held.add(uid)
    for uid in sorted(held | (waiting - were)):  # who waited before the restore waits still, unless the archive gave him another role
        user = conn.execute("SELECT 1 FROM users WHERE id = ? AND deleted_at IS NULL", (uid,)).fetchone()
        if user is None or (uid not in held and _has_role(conn, uid)):
            continue
        conn.execute("INSERT INTO arx_system_admins(user_id, state, binding_id, by_user, at) VALUES (?, 'held', NULL, NULL, ?)", (uid, now))
        if uid in held:
            audit(conn, actor=actor, action="identity.local.admin_held", decision="allowed", resource_type="user", resource_id=uid, reason="restored")
    return len(held_rows(conn))


def _has_role(conn: sqlite3.Connection, user_id: str) -> bool:
    return conn.execute("SELECT 1 FROM bindings WHERE subject_kind = 'user' AND subject_id = ? AND revoked_at IS NULL AND role_id != 'emergency_open'",
                        (user_id,)).fetchone() is not None
