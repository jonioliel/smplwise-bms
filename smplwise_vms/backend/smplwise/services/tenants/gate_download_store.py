"""The SQL of the residents' app download and update routes (services/tenants/gate_download.py; CR-ROUTER-SQL-2450 pattern, the router
SQL ratchet tests/test_router_sql_ratchet_2620.py), moved here unchanged: same text, same arguments, same order of calls. Each function
runs on the connection the route hands it; nothing here opens, commits or releases a connection.

Named `gate_*` because the gate imports it: it imports nothing of the application (the gate's import allow-list,
tests/test_tenants_gate_attacks_2690.py)."""
from __future__ import annotations

import sqlite3


def seen_version(conn: sqlite3.Connection, device_id: str) -> sqlite3.Row | None:
    """The app version code the device last reported, None before its first report."""
    return conn.execute("SELECT version_code FROM tenant_app_seen WHERE device_id = ?", (device_id,)).fetchone()


def record_seen(conn: sqlite3.Connection, device_id: str, code: int, name: str, seen_at: str) -> None:
    """The device's report of the version it runs (write connection): the seen row, then the device's shown app version."""
    conn.execute("INSERT INTO tenant_app_seen(device_id, version_code, version_name, seen_at) VALUES (?, ?, ?, ?) "
                 "ON CONFLICT(device_id) DO UPDATE SET version_code = excluded.version_code, version_name = excluded.version_name, "
                 "seen_at = excluded.seen_at", (device_id, code, name, seen_at))
    conn.execute("UPDATE tenant_devices SET app_version = ? WHERE id = ?", (name[:20], device_id))


def link_is_current(conn: sqlite3.Connection, building_id: str, link_hash: str, key_id: str) -> bool:
    """The building's residents' link is still this hash under this key (a download address offered from the link)."""
    return conn.execute("SELECT 1 FROM tenant_building_links WHERE building_id = ? AND link_hash = ? AND key_id = ?",
                        (building_id, link_hash, key_id)).fetchone() is not None
