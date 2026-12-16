from __future__ import annotations

import json
import sqlite3
from typing import Any

import datetime as dt

from .db import Database, database_of, now_iso, permission_revision, read_mode

RESOURCE_ID_MAX = 128  # the longest `resource_id` an audit row keeps
RETENTION_DAYS = 365  # audit rows older than this are pruned by the janitor (T055); the setting can follow later


def _write_audit(
    conn: sqlite3.Connection,
    *,
    actor: Any | None,
    action: str,
    decision: str,
    resource_type: str | None = None,
    resource_id: str | None = None,
    reason: str | None = None,
    request_id: str | None = None,
    details: dict[str, Any] | None = None,
    under: Any | None = None,
    at: str | None = None,
) -> int | None:
    """Append one audit row and return its id. Never include secrets or source URLs in `details`. `under` (an rbac.Decision) records the
    binding, role and scope the action was authorised under (T055; ids only). `at`: the moment of the action when the row is written
    later than it (SUPPORT-WINDOW-READCONN-2670: a refusal row a busy write lock kept out); None = now, as every other caller."""
    if isinstance(resource_id, str) and len(resource_id) > RESOURCE_ID_MAX:
        resource_id = resource_id[:RESOURCE_ID_MAX]  # a key straight from a URL path is never stored whole (CR-016 review L4)
    if getattr(actor, "source", None) in ("remote", "local"):  # CR-008: whatever a remote (SmplWise Arx) session does says so (USR2: local identities too)
        details = {**(details or {}), "channel": "remote"}
        if getattr(actor, "source", None) == "local":
            details["identity"] = "local"
        if getattr(actor, "via", "") == "bearer":  # CR-008 P2: an HA bearer token rather than an Arx session cookie
            details["via"] = "bearer"
    base = (
        at or now_iso(),
        getattr(actor, "user_id", None),
        getattr(actor, "username", None),
        action,
        resource_type,
        resource_id,
        decision,
        reason,
        request_id,
        permission_revision(conn),
        json.dumps(details, ensure_ascii=False) if details else None,
    )
    if under is None and decision == "allowed" and actor is not None:
        from .rbac import last_grant  # local import: rbac imports this module lazily too

        under = last_grant(action)
    scope = getattr(under, "scope", None)
    if under is not None and scope:
        try:
            cur = conn.execute(
                """INSERT INTO audit_log(at, actor_user_id, actor_username, action, resource_type, resource_id, decision, reason,
                                         request_id, permission_revision, details_json, scope_type, scope_id, role_id, binding_id)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (*base, scope[0], scope[1], getattr(under, "role_id", None), getattr(under, "binding_id", None)),
            )
            return cur.lastrowid
        except sqlite3.OperationalError as exc:  # a database still before migration 0032 (upgrade tests)
            # CR-SCHEMA-PROBES-2440 (review 05:P2-10): KEPT, marked verify. An upgrade from below 0032 runs code that may audit
            # before `migrate()` (the update run's early boot), so this is not proven unreachable; it costs nothing on a migrated
            # database (the insert above succeeds). Remove only with an upgrade test that proves no audit row precedes 0032.
            if "scope_type" not in str(exc):
                raise
    return conn.execute(
        """INSERT INTO audit_log(at, actor_user_id, actor_username, action, resource_type, resource_id, decision, reason,
                                 request_id, permission_revision, details_json)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        base,
    ).lastrowid


def prune(conn: sqlite3.Connection, days: int = RETENTION_DAYS) -> int:
    """Delete audit rows older than `days`. Returns the number removed."""
    cutoff = (dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=days)).strftime("%Y-%m-%dT%H:%M:%SZ")
    return conn.execute("DELETE FROM audit_log WHERE at < ?", (cutoff,)).rowcount


def prune_db(db: Database, days: int = RETENTION_DAYS) -> int:
    with db.connection() as conn:
        return prune(conn, days)


def audit(
    conn: sqlite3.Connection,
    *,
    actor: Any | None,
    action: str,
    decision: str,
    resource_type: str | None = None,
    resource_id: str | None = None,
    reason: str | None = None,
    request_id: str | None = None,
    details: dict[str, Any] | None = None,
    under: Any | None = None,
    at: str | None = None,
) -> int | None:
    """Append one audit row and return its id (CR-AUDIT-INDEX: the caller that updates its own row in place needs no lookup). A read-mode request (deferred, query-only) records it through a short side
    transaction so a refusal is still kept without the request taking the write lock."""
    if read_mode(conn):
        db = database_of(conn)
        if db is not None:
            with db.write_aside() as w:
                return _write_audit(w, actor=actor, action=action, decision=decision, resource_type=resource_type, resource_id=resource_id, reason=reason, request_id=request_id, details=details, under=under, at=at)
    return _write_audit(conn, actor=actor, action=action, decision=decision, resource_type=resource_type, resource_id=resource_id, reason=reason, request_id=request_id, details=details, under=under, at=at)

