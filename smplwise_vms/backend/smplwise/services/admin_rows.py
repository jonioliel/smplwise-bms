"""ARX-SYSTEM-ADMIN-2860: a restore by an Arx-only user leaves every system administrator exactly as he was.

Not field by field: every row about the person is read before the archive is written (`read`), and afterwards whatever is there about him is
deleted and the rows are written again (`put_back`). What stands between him and his role comes along: the groups he is in, with their own
entries, and the custom roles these entries name.

THEIRS and NOT_THEIRS together name every table about a person that a restore writes, or empties with the users. A new table is put into
one of them; tests/test_arx_admin_rows_2860.py fails until it is."""
from __future__ import annotations

import sqlite3
from dataclasses import dataclass, field
from typing import Any

Row = dict[str, Any]

# table -> which rows are the person's (`?` = the id, once or twice). Parents first.
THEIRS: dict[str, str] = {
    "users": "id = ?",
    "auth_local_credentials": "user_id = ?",
    "identity_links": "ha_user_id = ? OR local_user_id = ?",
    "group_members": "user_id = ?",
    "bindings": "subject_kind = 'user' AND subject_id = ?",
    "page_access": "subject_kind = 'user' AND subject_id = ?",
    "home_interface_policy": "user_id = ?",
    # not in any archive, and gone with the row of the user when the users are replaced
    "auth_webauthn_credentials": "user_id = ?",
    "auth_local_sessions": "user_id = ?",
    "auth_local_links": "user_id = ?",
    "auth_local_reset_codes": "user_id = ?",
}
# not a person's, but part of what a person has: `read` takes the rows that belong to the people
WITH_THEM = frozenset({"groups", "custom_roles", "door_grant_bindings"})
_CONTENT = "work the person made or is named in; it gives and takes no permission and no way to sign in"
_LOOK = "the person's own display choices"
_SHIFT = "the plan of the shifts; whoever is in it has his permissions from his role"
_LOG = "a record of what was done"
NOT_THEIRS: dict[str, str] = {
    "intercom_station_placement": "where a station stands", "intercom_door_map": "which relay a lock is",
    "cases": _CONTENT, "maint_tasks": _CONTENT, "saved_views": _CONTENT, "frigate_review_state": _CONTENT, "tenant_inquiries": _CONTENT,
    "home_notify_quiet": _LOOK, "home_room_image": _LOOK, "home_user_prefs": _LOOK, "plan_view_prefs": _LOOK,
    "shift_absences": _SHIFT, "shift_members": _SHIFT, "shift_slot_people": _SHIFT, "shift_swaps": _SHIFT, "shift_teams": _SHIFT,
    "energy_bill_events": _LOG, "water_bill_events": _LOG, "frigate_changes": _LOG, "tenant_activity": _LOG, "tenant_link_sends": _LOG,
    "tenant_cards": "a resident, not a user", "tenant_committee_changes": "a resident, not a user",
}


@dataclass(frozen=True)
class Kept:
    ids: tuple[str, ...] = ()
    rows: dict[str, list[Row]] = field(default_factory=dict)
    groups: dict[str, list[Row]] = field(default_factory=dict)  # group id -> its own entries


def _marks(n: int) -> str:
    return ", ".join("?" * n)


def _of(conn: sqlite3.Connection, table: str, uid: str) -> list[Row]:
    where = THEIRS[table]
    return [dict(r) for r in conn.execute(f"SELECT * FROM {table} WHERE {where}", (uid,) * where.count("?")).fetchall()]


def read(conn: sqlite3.Connection, ids: list[str]) -> Kept:
    rows: dict[str, list[Row]] = {t: [r for uid in ids for r in _of(conn, t, uid)] for t in THEIRS}
    gids = sorted({r["group_id"] for r in rows["group_members"]})
    groups = {g: [dict(r) for r in conn.execute("SELECT * FROM bindings WHERE subject_kind = 'group' AND subject_id = ?", (g,)).fetchall()] for g in gids}
    entries = [*rows["bindings"], *(b for own in groups.values() for b in own)]
    roles = sorted({b["role_id"] for b in entries} | {p["extra_role_id"] for p in rows["page_access"] if p["extra_role_id"]})
    for table, column, wanted in (("groups", "id", gids), ("custom_roles", "id", roles), ("door_grant_bindings", "binding_id", [b["id"] for b in entries])):
        rows[table] = [dict(r) for w in wanted for r in conn.execute(f"SELECT * FROM {table} WHERE {column} = ?", (w,)).fetchall()]
    return Kept(tuple(ids), rows, groups)


def _write(conn: sqlite3.Connection, table: str, row: Row, key: str | None = None) -> None:
    """`key`: the row may be named by others, so it is changed where it stands and never replaced (a deleted parent takes its children)."""
    how = f"ON CONFLICT({key}) DO UPDATE SET {', '.join(f'{c} = excluded.{c}' for c in row if c != key)}" if key else ""
    conn.execute(f"INSERT {'' if key else 'OR REPLACE '}INTO {table}({', '.join(row)}) VALUES ({_marks(len(row))}) {how}", tuple(row.values()))


def put_back(conn: sqlite3.Connection, kept: Kept) -> int:
    """Returns how many users of the archive were left out because they have the sign-in name of one of these people."""
    for table in reversed(THEIRS):
        where = THEIRS[table]
        for uid in kept.ids:
            conn.execute(f"DELETE FROM {table} WHERE {where}", (uid,) * where.count("?"))
    for group in kept.rows.get("groups", []):
        _write(conn, "groups", group, "id")
        conn.execute("DELETE FROM bindings WHERE subject_kind = 'group' AND subject_id = ?", (group["id"],))
        for b in kept.groups[group["id"]]:
            _write(conn, "bindings", b)
    left_out = 0
    for user in kept.rows.get("users", []):
        if user["source"] == "local":
            for (other,) in conn.execute("SELECT id FROM users WHERE source = 'local' AND lower(username) = lower(?) AND deleted_at IS NULL", (user["username"],)).fetchall():
                conn.execute("DELETE FROM bindings WHERE subject_kind = 'user' AND subject_id = ?", (other,))
                left_out += conn.execute("DELETE FROM users WHERE id = ?", (other,)).rowcount
    for table in (*THEIRS, "custom_roles", "door_grant_bindings"):
        for row in kept.rows.get(table, []):
            if table == "identity_links" and conn.execute("SELECT 1 FROM users WHERE id = ?", (row["local_user_id"],)).fetchone() is None:
                continue  # the other user of the link is not in the archive
            _write(conn, table, row)
    return left_out
