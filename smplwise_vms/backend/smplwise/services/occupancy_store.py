"""The SQL of the occupancy router (routers/occupancy.py; CR-ROUTER-SQL-C-2450, review 05:P2-07): every statement the router ran inline, moved here unchanged (same text, same arguments, same order of calls).
Each function runs on the connection the route hands it."""
from __future__ import annotations

import sqlite3


def area_camera_rows(conn: sqlite3.Connection) -> list[sqlite3.Row]:
    """Each zone-count area with the camera feeding it (None when the camera is not known)."""
    return conn.execute("SELECT m.area_id, m.recorder_id, c.id AS camera_id FROM zone_count_map m LEFT JOIN cameras c ON c.recorder_id = m.recorder_id AND c.source_ref = m.camera_key").fetchall()


def camera_of(conn: sqlite3.Connection, recorder_id: str, camera_key: str) -> str | None:
    """The camera a zone mapping counts on (None when it is not known)."""
    r = conn.execute("SELECT id FROM cameras WHERE recorder_id = ? AND source_ref = ?", (recorder_id, camera_key)).fetchone()
    return str(r["id"]) if r is not None else None


def mapping_camera(conn: sqlite3.Connection, mapping_id: str) -> str | None:
    r = conn.execute("SELECT recorder_id, camera_key FROM zone_count_map WHERE id = ?", (mapping_id,)).fetchone()
    return camera_of(conn, r["recorder_id"], r["camera_key"]) if r is not None else None


def area_name_rows(conn: sqlite3.Connection) -> list[sqlite3.Row]:
    return conn.execute("SELECT area_id, name FROM ha_areas").fetchall()
