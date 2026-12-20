"""The SQL the Tenant Relations operator routers ran inline (routers/tenants_devices.py, tenants_file.py, tenants_link.py,
tenants_structure.py, tenants_committee_items.py; CR-ROUTER-SQL-2450 pattern, the router SQL ratchet tests/test_router_sql_ratchet_2620.py),
moved here unchanged: same text, same arguments, same order of calls. It sits next to services/tenants/store.py (units and cards, which the
routers already import as `store`) and covers the reads beside it: a number's live phones, a floor's place, a unit's resident counts, a
building's name and a building's page of committee requests. Each function runs on the connection the route hands it; nothing here opens,
commits or releases a connection."""
from __future__ import annotations

import sqlite3
from typing import Any

from . import gate_devices

Rows = list[sqlite3.Row]

DEVICE_COLS = ("id", "kind", "label", "state", "paired_at", "last_seen_at", "app_version")


def live_phone_devices(conn: sqlite3.Connection, phone_key: str) -> Rows:
    """The active and waiting phones of one number (its keyed hash), the oldest pairing first (routers/tenants_devices.py)."""
    cols = ", ".join(f"{gate_devices.SHOWN_KIND_SQL} AS kind" if c == "kind" else c for c in DEVICE_COLS)  # an unattested app key shows as a browser
    return conn.execute(f"SELECT {cols} FROM tenant_devices WHERE phone_key = ? AND state IN ('active', 'pending_approval') "
                        "ORDER BY paired_at, id", (phone_key,)).fetchall()


def floor_place(conn: sqlite3.Connection, floor_id: str) -> sqlite3.Row | None:
    """The floor's name with its building's id and name (routers/tenants_file.py)."""
    return conn.execute("SELECT f.name AS floor_name, b.id AS building_id, b.name AS building_name FROM floors f JOIN buildings b ON b.id = f.building_id "
                        "WHERE f.id = ?", (floor_id,)).fetchone()


def live_card_count(conn: sqlite3.Connection, unit_id: str) -> int:
    """The unit's live resident cards (routers/tenants_file.py, routers/tenants_structure.py)."""
    return int(conn.execute("SELECT COUNT(*) FROM tenant_cards WHERE unit_id = ? AND removed_at IS NULL", (unit_id,)).fetchone()[0])


def removed_card_count(conn: sqlite3.Connection, unit_id: str) -> int:
    """The unit's removed resident cards, the tombstones until the privacy purge (routers/tenants_file.py)."""
    return int(conn.execute("SELECT COUNT(*) FROM tenant_cards WHERE unit_id = ? AND removed_at IS NOT NULL", (unit_id,)).fetchone()[0])


def live_building_name(conn: sqlite3.Connection, building_id: str) -> sqlite3.Row | None:
    """The live building's name row, None for a removed or unknown building (routers/tenants_link.py)."""
    return conn.execute("SELECT name FROM buildings WHERE id = ? AND deleted_at IS NULL", (building_id,)).fetchone()


def committee_changes_page(conn: sqlite3.Connection, building_id: str, state: str | None, before: str | None, limit: int) -> Rows:
    """A building's committee requests, newest first, at most `limit` rows: only one state when `state` is given, only those requested
    before `before` when it is given (routers/tenants_committee_items.py, `GET /tenants/committee/changes`, which asks for one row more
    than a page to know there is a next one; RELEASE-2740-TRAIN gate run tr2740r2 moved the statement and its builder here verbatim)."""
    sql = "SELECT * FROM tenant_committee_changes WHERE building_id = ?"
    args: list[Any] = [building_id]
    if state:
        sql += " AND state = ?"
        args.append(state)
    if before:
        sql += " AND requested_at < ?"
        args.append(before)
    return conn.execute(sql + " ORDER BY requested_at DESC, rowid DESC LIMIT ?", (*args, limit)).fetchall()
