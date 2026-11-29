"""The SQL of the calendar connections router (routers/calendar_sync.py, CALENDARS-SYNC; CR-ROUTER-SQL-2450, review 05:P2-07): every
statement the router ran inline, moved here unchanged (same text, same arguments, same order of calls). The router keeps the checks,
the provider calls (always with no transaction open), the sealing and the audit; each function runs on the connection the route
hands it, including the router's own write-aside / read connections."""
from __future__ import annotations

import datetime as dt
import sqlite3
from typing import Any, Callable

from ..timeutil import iso_utc

Rows = list[sqlite3.Row]


# ---------------------------------------------------------------- connections

def connection(conn: sqlite3.Connection, cid: str) -> sqlite3.Row | None:
    return conn.execute("SELECT * FROM cal_connections WHERE id = ?", (cid,)).fetchone()


def connections(conn: sqlite3.Connection) -> Rows:
    return conn.execute("SELECT * FROM cal_connections ORDER BY created_at, id").fetchall()


def connection_count(conn: sqlite3.Connection) -> int:
    return conn.execute("SELECT COUNT(*) FROM cal_connections").fetchone()[0]


def insert_connection(conn: sqlite3.Connection, cid: str, provider: str, label: str, owner_user_id: str | None, scope: str, token_ref: str | None, created_at: str) -> None:
    conn.execute("INSERT INTO cal_connections(id, provider, label, owner_user_id, scope, state, token_ref, created_at) VALUES (?,?,?,?,?, 'ok', ?, ?)",
                 (cid, provider, label, owner_user_id, scope, token_ref, created_at))


def bump_connection(conn: sqlite3.Connection, cid: str) -> None:
    conn.execute("UPDATE cal_connections SET revision = revision + 1 WHERE id = ?", (cid,))


def set_feed_host(conn: sqlite3.Connection, cid: str, host: str | None) -> None:
    """A new iCal address: the account hint, an error state back to ok, due now."""
    conn.execute("UPDATE cal_connections SET account_hint = ?, state = CASE WHEN state = 'error' THEN 'ok' ELSE state END, error_code = NULL, next_sync_at = NULL, "
                 "revision = revision + 1 WHERE id = ?", (host, cid))


def mark_authorized(conn: sqlite3.Connection, cid: str) -> None:
    conn.execute("UPDATE cal_connections SET state = 'ok', error_code = NULL, error_text = NULL, next_sync_at = NULL, revision = revision + 1 WHERE id = ?", (cid,))


def set_connection_state(conn: sqlite3.Connection, cid: str, state: str, next_sync_at: str | None) -> None:
    conn.execute("UPDATE cal_connections SET state = ?, next_sync_at = ?, error_code = NULL, error_text = NULL, revision = revision + 1 WHERE id = ?", (state, next_sync_at, cid))


def due_now(conn: sqlite3.Connection, cid: str) -> None:
    """The connection is due on the next scheduler tick (unless paused or waiting for a new authorisation)."""
    conn.execute("UPDATE cal_connections SET next_sync_at = NULL WHERE id = ? AND state IN ('ok','error')", (cid,))


def remove_connection(conn: sqlite3.Connection, cid: str, lease_key: str, clear_credentials: Callable[[sqlite3.Connection, str], Any], now: str | None = None) -> int:
    """The local delete of a connection: its bindings and their map rows, the calendars' links to them, its lease and manual-sync
    settings, its credentials (`clear_credentials(conn, cid)`, in the same place of the order as before) and the row. Returns how many
    bindings it had."""
    ids = [b["id"] for b in conn.execute("SELECT id FROM cal_sync_bindings WHERE connection_id = ?", (cid,)).fetchall()]
    for bid in ids:
        mark_unsynced(conn, bid, now)  # CAL-BILL-2580 (CU4-01): the imported entries stay, marked
        conn.execute("DELETE FROM cal_sync_map WHERE binding_id = ?", (bid,))
        conn.execute("DELETE FROM settings WHERE key = ?", (f"calendar.sync.binding.{bid}.state",))  # FIX-CAL3-2571: engine._bstate
    conn.execute("UPDATE cal_calendars SET sync_binding_id = NULL WHERE sync_binding_id IN (SELECT id FROM cal_sync_bindings WHERE connection_id = ?)", (cid,))
    conn.execute("DELETE FROM cal_sync_bindings WHERE connection_id = ?", (cid,))
    conn.execute("DELETE FROM settings WHERE key IN (?, ?)", (lease_key, f"calendar.sync.manual.{cid}"))
    clear_credentials(conn, cid)
    conn.execute("DELETE FROM cal_connections WHERE id = ?", (cid,))
    return len(ids)


# ---------------------------------------------------------------- bindings

def connection_bindings(conn: sqlite3.Connection, cid: str) -> Rows:
    return conn.execute("SELECT id, calendar_id, direction, detail, dedicated FROM cal_sync_bindings WHERE connection_id = ? ORDER BY id", (cid,)).fetchall()


def calendar_binding(conn: sqlite3.Connection, calendar_id: str) -> sqlite3.Row | None:
    return conn.execute("SELECT * FROM cal_sync_bindings WHERE calendar_id = ?", (calendar_id,)).fetchone()


def mark_unsynced(conn: sqlite3.Connection, binding_id: str, now: str | None = None) -> int:
    """CAL-BILL-2580 (CU4-01, owner decision a): the entries a binding imported stay in the Arx calendar when the binding goes, with the
    visible mark `sync_flag = 'unsynced'` ("no longer synchronised"; the flagged list offers keep / cancel). Binding the same external
    calendar again re-links them by the provider's id (engine._relink_import, by `source_ref` - it never needs the mark) instead of
    importing them twice. Returns how many.
    CAL-BILL-FIX6-2580 (R6RB-02): only entries that still matter - not ended at `now` (UTC text of model.iso; default the wall clock),
    a series without an end counts as running (the same "ended" rule as calendar.decisions) - and only entries with no flag yet (an
    existing `conflict` is never overwritten). A past entry needs no decision; marking them all (a daily outside series is ~430
    imported entries) flooded the decision list and pushed the real conflicts off it."""
    stamp = now or iso_utc(dt.datetime.now(dt.timezone.utc))
    return conn.execute("UPDATE cal_events SET sync_flag = 'unsynced' WHERE id IN (SELECT event_id FROM cal_sync_map WHERE binding_id = ? AND origin = 'external') "
                        "AND state NOT IN ('cancelled','rejected','withdrawn','expired') AND sync_flag IS NULL "
                        "AND ((rrule IS NOT NULL AND series_until IS NULL) OR COALESCE(series_until, ends_at) > ?)", (binding_id, stamp)).rowcount


def drop_binding(conn: sqlite3.Connection, binding_id: str, now: str | None = None) -> None:
    """The binding, its map rows and its sync memory (FIX-CAL3-2571: engine._bstate); the imported entries stay, marked (`mark_unsynced`)."""
    mark_unsynced(conn, binding_id, now)
    conn.execute("DELETE FROM cal_sync_map WHERE binding_id = ?", (binding_id,))
    conn.execute("DELETE FROM settings WHERE key = ?", (f"calendar.sync.binding.{binding_id}.state",))
    conn.execute("DELETE FROM cal_sync_bindings WHERE id = ?", (binding_id,))


def unlink_calendar(conn: sqlite3.Connection, calendar_id: str) -> None:
    conn.execute("UPDATE cal_calendars SET sync_binding_id = NULL WHERE id = ?", (calendar_id,))


def republish_arx_entries(conn: sqlite3.Connection, binding_id: str) -> None:
    conn.execute("UPDATE cal_sync_map SET last_pushed_revision = NULL WHERE binding_id = ? AND origin = 'arx'", (binding_id,))


def update_binding(conn: sqlite3.Connection, binding_id: str, direction: str, detail: str, dedicated: int) -> None:
    conn.execute("UPDATE cal_sync_bindings SET direction = ?, detail = ?, dedicated = ?, revision = revision + 1 WHERE id = ?", (direction, detail, dedicated, binding_id))


def insert_binding(conn: sqlite3.Connection, binding_id: str, connection_id: str, calendar_id: str, external_sealed: str, direction: str, detail: str, dedicated: int,
                   created_by: str | None) -> None:
    conn.execute("INSERT INTO cal_sync_bindings(id, connection_id, calendar_id, external_calendar_id_sealed, direction, detail, dedicated, created_by) VALUES (?,?,?,?,?,?,?,?)",
                 (binding_id, connection_id, calendar_id, external_sealed, direction, detail, dedicated, created_by))


def link_calendar(conn: sqlite3.Connection, calendar_id: str, binding_id: str, at: str) -> None:
    conn.execute("UPDATE cal_calendars SET sync_binding_id = ?, updated_at = ?, revision = revision + 1 WHERE id = ?", (binding_id, at, calendar_id))


# ---------------------------------------------------------------- flagged entries

FLAGGED_CAP = 500


def flagged_events(conn: sqlite3.Connection) -> Rows:
    """The entries waiting for a human decision, at most FLAGGED_CAP. CAL-BILL-FIX6-2580: the decision flags come first (`conflict`,
    `deleted_external`, `push_failed`, `delete_failed`), `unsynced` (a removed link: keep / cancel at leisure) after them, each group by
    start - so a long `unsynced` tail never pushes a real conflict off the list (R6RB-02). An entry gone in Arx is listed only for
    `delete_failed`: its outside copy is still there (R6RB-01)."""
    return conn.execute("SELECT * FROM cal_events WHERE sync_flag IS NOT NULL AND (state NOT IN ('cancelled','rejected','withdrawn','expired') OR sync_flag = 'delete_failed') "
                        "ORDER BY CASE WHEN sync_flag = 'unsynced' THEN 1 ELSE 0 END, starts_at, id LIMIT ?", (FLAGGED_CAP,)).fetchall()


def calendar(conn: sqlite3.Connection, calendar_id: str) -> sqlite3.Row | None:
    return conn.execute("SELECT * FROM cal_calendars WHERE id = ?", (calendar_id,)).fetchone()


def event(conn: sqlite3.Connection, event_id: str) -> sqlite3.Row | None:
    return conn.execute("SELECT * FROM cal_events WHERE id = ?", (event_id,)).fetchone()
