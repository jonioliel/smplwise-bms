"""SUPPORT-WINDOW-2670: a system administrator gives an installer access for two hours, a day or a week, and it closes by itself
(docs/changes/SUPPORT-WINDOW-2670.md). Not a second sign-in system: the window is a temporary product user (services/local_identity.py)
that exists only for the window, signs in by the ordinary one-time link and password, and ends with it.

Four things hold it, each enough on its own:

1. The gate (`check`, called where every product-user session becomes a principal: local_identity.remote_principal / remote_principal_ws):
   the user of a support window reaches the routes on `ALLOWED` and no other - a list of what is allowed, so a route added to the
   product later is refused until somebody adds it here on purpose. It reads the window's row on every request: ended or over = refused.
2. The role model (`only_own_bindings`, called by rbac._active_bindings): the user holds no binding at all, or - when the manager ticked the
   live picture - the one internal role `support_window_live` (rbac.INTERNAL_ROLES: never in a picker, refused by every binding route), and
   that only while the window is open. Any other row on this user, and that role on any other user, grants nothing.
3. The session and the link are cut to the window's end (local_identity.create_session / issue_link), and no other credential can be made.
4. The closer (`tick`, once a second in memory, the database only when something is due) ends the window for good: user deleted, sessions,
   links and tokens ended, sockets closed, audit row. Nothing above waits for it.

The clock: the time left is the smaller of "end minus the wall clock" and a counter started on the monotonic clock, so setting the clock
back gives nothing; `seen_at` keeps the latest time seen (once a minute), so neither does a restart after it. A clock set forward closes
the window, and a window seen closed stays closed (fail closed). A whole-database restore of the add-on (a platform backup) taken while a
window was open brings the window back until its own end at the latest - the one thing no row can know."""
from __future__ import annotations

import asyncio
import json
import logging
import re
import secrets
import sqlite3
import threading
import time
from dataclasses import dataclass
from typing import Any

from ..errors import ApiError, field_error
from ..i18n import register, t
from ..rbac import INTERNAL_ROLES, LOCAL_ID_PREFIX, Principal
from ..test_reset import register_reset
from .ha_user_auth import RefusalAudits

log = logging.getLogger("smplwise.support_windows")

ROLE_LIVE = "support_window_live"
DURATIONS: dict[str, int] = {"2h": 2 * 3600, "1d": 24 * 3600, "1w": 7 * 24 * 3600}
NAME_MAX = 60
SEEN_EVERY_S = 60.0
TICK_EVERY_S = 1.0
RETRY_S = 5.0
REFUSAL_AUDIT_EVERY_S = 300.0
REFUSAL_AREAS_MAX = 60  # distinct (user, area) refusals kept per process; when full, one fixed area takes the rest (REFUSAL_AREA_MANY)
REFUSAL_AREA_MANY = "many"
VIEW_AUDIT_EVERY_S = 600.0
CHECK_EVERY_S = 10.0
DIAGNOSTICS_EVERY_S = 60.0  # one diagnostics file a minute per window (and at most one refusal row a minute for the tries between)
STALE_AT_START_S = 900.0  # at start-up: an open window the product has not seen for longer than this is closed (reason `startup`)
RECENT_MAX = 5
# SUPPORT-WINDOW-READCONN-2670: a refusal row waits this long for the write lock at most (as routers/presence.SIDE_WAIT_S); when the lock
# stays busy and the closer runs, the row is kept in memory, named in the application log, and the closer writes it once the lock is free
# (`write_late_rows`) - the refusal is answered at once
REFUSAL_ROW_WAIT_S = 0.5
# Refusal rows kept for the closer, the ones it is writing included (review F5). Past it a refusal waits for the lock itself, as before; if
# the lock stays busy for that whole wait, that row is NOT written: the gate logs it, own_row answers 500 and the user's next refusal writes
# a row that counts it (review F2: with one `not_installer` row per user in five minutes, one account cannot fill this)
LATE_ROWS_MAX = 200

TEXTS: dict[str, tuple[str, str]] = {
    "closed": ("חלון התמיכה נסגר. לגישה נוספת יש לבקש ממנהל המערכת לפתוח חלון חדש.",
               "The support window has closed. For further access ask the system administrator to open a new one."),
    "scope": ("הפעולה הזו אינה חלק מחלון התמיכה.", "This action is not part of the support window."),
    "open_exists": ("כבר יש חלון תמיכה פתוח. יש לסיים אותו לפני שפותחים חלון חדש.", "A support window is already open. End it before opening a new one."),
    "not_open": ("חלון התמיכה הזה כבר נסגר.", "This support window has already closed."),
    "unknown": ("חלון התמיכה לא נמצא.", "The support window was not found."),
    "user": ("זה משתמש של חלון תמיכה. מנהלים אותו רק בכרטיס חלון התמיכה.", "This is the user of a support window. It is managed only on the support window card."),
    "remote_off": ("הגישה מרחוק כבויה במערכת הזו, ולכן אין דרך להיכנס לחלון תמיכה.", "Remote access is off on this system, so there is no way into a support window."),
    "name": ("יש לכתוב את שם המתקין או החברה (עד 60 תווים, טקסט רגיל).", "Enter the installer's or the company's name (up to 60 characters, plain text)."),
    "check_wait": ("הבדיקה הקודמת רק הסתיימה. אפשר לבדוק שוב בעוד כמה שניות.", "The previous check has just finished. Check again in a few seconds."),
    "diagnostics_wait": ("קובץ אבחון הוכן לפני פחות מדקה. אפשר להוריד קובץ חדש בעוד דקה.", "A diagnostics file was made less than a minute ago. A new one can be downloaded in a minute."),
    "role_live": ("חלון תמיכה: תמונה חיה", "Support window: live picture"),
}
register("support", TEXTS)

# (method, route below /api/v1, what the manager must have ticked). Exact routes only - no prefix, no pattern.
ALLOWED: dict[tuple[str, str], str | None] = {
    ("GET", "/me"): None,
    ("GET", "/support-window/session"): None,
    ("GET", "/support-window/technical"): None,
    ("POST", "/support-window/technical/check"): None,
    ("POST", "/support-window/finish"): None,
    ("POST", "/support-window/diagnostics"): "diagnostics",
    # the live player's own question "is the video service up?" (asked when its stream closes right after it opened; cached state,
    # no address, no credential) - part of the live picture, so only with it
    ("GET", "/health/video"): "live",
    ("DELETE", "/auth/session"): None,
    # only for an installation that requires a second factor of everybody: the rule stays, so the way to meet it stays too
    ("GET", "/auth/second-factor"): None,
    ("POST", "/auth/second-factor/enroll"): None,
    ("POST", "/auth/second-factor/confirm"): None,
}
ALLOWED_TEMPLATES = frozenset(ALLOWED)
LIVE_SOCKET = re.compile(r"/media/live/[A-Za-z0-9_\-]{1,64}/ws")

_SELECT = "SELECT * FROM support_windows"


class SupportWindowError(ApiError):
    pass


def epoch(value: str | None) -> float:
    from .local_identity import epoch as _epoch

    return _epoch(value)


def iso(ts: float) -> str:
    from .local_identity import iso as _iso

    return _iso(ts)


def _mono() -> float:
    return time.monotonic()


# ---------------------------------------------------------------- the clock

@dataclass
class _Counter:
    """What this process knows about one open window: its end (wall), the seconds left when it was first seen and when that was
    (monotonic), whether it was ever seen closed, and whether its end is written in the database (nothing left for the closer). A close
    that started keeps its reason and its actor here, so a close that failed before its commit is written later as what it was; `refusals`
    counts every refusal of the gate in this window (the audit rows are thinned out, this number is not; written in the end row)."""
    window_id: str
    ends: float
    left: float
    at: float
    closed: bool = False
    written: bool = False
    reason: str | None = None
    actor: Any = None
    refusals: int = 0


_LOCK = threading.Lock()
_COUNTERS: dict[str, _Counter] = {}  # user id -> counter (one window per user)


def _left(c: _Counter) -> float:
    """Seconds left, from memory alone (no database): the smaller of the wall clock's answer and the counter's. 0 = closed, for good."""
    with _LOCK:
        if c.closed:
            return 0.0
        left = min(c.ends - time.time(), c.left - (_mono() - c.at))
        if left <= 0:
            c.closed = True
            return 0.0
        return left


def _counter(row: Any) -> _Counter:
    with _LOCK:
        c = _COUNTERS.get(row["user_id"])
        if c is None:
            ends = epoch(row["ends_at"])
            newest = max(time.time(), epoch(row["seen_at"]), epoch(row["opened_at"]))  # never less than what was already seen
            c = _COUNTERS[row["user_id"]] = _Counter(window_id=row["id"], ends=ends, left=min(float(DURATIONS.get(row["duration"], 0)), ends - newest), at=_mono())
    if row["ended_at"]:
        c.closed = c.written = True
    return c


def remaining(row: Any) -> float:
    """Seconds left in a window; 0 when it has ended (by a person, by time, or because it was already seen over)."""
    return _left(_counter(row))


def _close_in_memory(row: Any, reason: str, actor: Any) -> _Counter:
    """From here on nothing in memory calls the window open, whatever happens to the rest of the close; the first reason seen stays."""
    c = _counter(row)
    with _LOCK:
        c.closed = True
        if c.reason is None:
            c.reason, c.actor = reason, actor
    return c


def _now_for(c: _Counter) -> float:
    """The present moment as the window's counter knows it: monotonic since this process first saw the window, never earlier than what was
    seen before - so a wall clock set forward or back does not move the time written for the end."""
    with _LOCK:
        return c.ends - c.left + (_mono() - c.at)


def guard_lease(lease: Any) -> Any:
    """A running picture of a support window (services/leases.CameraLease): stops within a second of the end from memory alone - also when
    the database cannot be read, where the lease by itself keeps what it has. Any other viewer's lease is returned as it is."""
    with _LOCK:
        c = _COUNTERS.get(str(lease.principal.user_id or ""))
    if c is None:
        return lease

    def over() -> bool:
        if _left(c) <= 0:
            lease.lost = True
        return lease.lost

    lease.extra_stop = over
    return lease


# ---------------------------------------------------------------- reading

def _no_table(exc: sqlite3.OperationalError) -> bool:
    return "no such table" in str(exc)


def _row_of_user(conn: sqlite3.Connection, user_id: str) -> sqlite3.Row | None:
    return conn.execute(f"{_SELECT} WHERE user_id = ?", (user_id,)).fetchone()


def is_support_user(conn: sqlite3.Connection, user_id: str | None) -> bool:
    """Was this user made for a support window (open or ended)? A database from before the table has none."""
    if not isinstance(user_id, str) or not user_id.startswith(LOCAL_ID_PREFIX):
        return False
    try:
        return _row_of_user(conn, user_id) is not None
    except sqlite3.OperationalError as exc:
        if _no_table(exc):
            return False
        raise


def support_user_ids(conn: sqlite3.Connection) -> set[str]:
    try:
        return {r[0] for r in conn.execute("SELECT user_id FROM support_windows").fetchall()}
    except sqlite3.OperationalError as exc:
        if _no_table(exc):
            return set()
        raise


def time_left(conn: sqlite3.Connection, user_id: str) -> float | None:
    """None = not a support user; else the seconds left (0 = closed)."""
    if not is_support_user(conn, user_id):
        return None
    row = _row_of_user(conn, user_id)
    return remaining(row) if row is not None else 0.0


def refuse_support_user(conn: sqlite3.Connection, user_id: str | None) -> None:
    """The general user, role and link routes: a support user is made and ended only with its window."""
    if is_support_user(conn, user_id):
        raise SupportWindowError(409, "support_window_user", t("support.user"))


def only_own_bindings(conn: sqlite3.Connection, user_id: str, rows: list[Any]) -> list[Any]:
    """rbac._active_bindings' last word: the internal roles count only for the user of an OPEN window, and that user holds nothing else."""
    if is_support_user(conn, user_id):
        row = _row_of_user(conn, user_id)
        if row is None or remaining(row) <= 0:
            return []
        return [b for b in rows if b["role_id"] in INTERNAL_ROLES and b["subject_kind"] == "user" and (b["role_id"] != ROLE_LIVE or row["live"])]
    return [b for b in rows if b["role_id"] not in INTERNAL_ROLES]


# ---------------------------------------------------------------- the gate

_REFUSED: dict[tuple[str, str], float] = {}


def _area_of(route: str | None) -> str:
    """The first part of a refused route, for the audit row - never an id or a value typed into a path."""
    first = (route or "").strip("/").split("/", 1)[0]
    return first if re.fullmatch(r"[a-z][a-z\-]{0,40}", first) else "other"


def _allowed(row: Any, method: str, route: str | None, socket: bool) -> bool:
    if route is None:
        return False
    if socket:
        return bool(row["live"]) and LIVE_SOCKET.fullmatch(route) is not None
    key = (method.upper(), route)
    if key not in ALLOWED:
        return False
    need = ALLOWED[key]
    return need is None or bool(row[need])


def _judge(row: Any, method: str, route: str | None, socket: bool) -> ApiError | None:
    if remaining(row) <= 0:
        return SupportWindowError(403, "support_window_closed", t("support.closed"))
    if _allowed(row, method, route, socket):
        return None
    return SupportWindowError(403, "support_window_scope", t("support.scope"))


def _refusal_due(user_id: str, area: str) -> str | None:
    """The area to write a refusal row under now, or None: once per 5 min per user and area. When the table of areas is full (a script
    trying many first segments), the refusal is written under one fixed area instead (REFUSAL_AREA_MANY, also once per 5 min) - never
    silently dropped. It marks nothing itself: the caller marks the area it wrote (`_refusal_noted`)."""
    now = _mono()
    with _LOCK:
        if (user_id, area) not in _REFUSED and len(_REFUSED) >= REFUSAL_AREAS_MAX and not _forget_old(now):
            area = REFUSAL_AREA_MANY
        if now - _REFUSED.get((user_id, area), -REFUSAL_AUDIT_EVERY_S) < REFUSAL_AUDIT_EVERY_S:
            return None
        return area


def _refusal_noted(user_id: str, area: str) -> None:
    with _LOCK:
        _REFUSED[(user_id, area)] = _mono()  # REFUSAL_AREA_MANY may go one past the cap per user: that is the point of it


def _forget_old(now: float) -> bool:
    for k in [k for k, at in _REFUSED.items() if now - at >= REFUSAL_AUDIT_EVERY_S]:
        del _REFUSED[k]
    return len(_REFUSED) < REFUSAL_AREAS_MAX


def _count_refusal(row: Any) -> None:
    with _LOCK:
        c = _COUNTERS.get(row["user_id"])
        if c is not None and c.window_id == row["id"]:
            c.refusals += 1


def _route(settings: Any, conn_like: Any) -> str | None:
    from .presence import api_route_of

    scope = getattr(conn_like, "scope", None) or {}
    path = scope.get("path") or ""
    prefix = settings.remote_path
    if path == prefix or path.startswith(prefix + "/"):
        path = path[len(prefix):]
    return api_route_of(path, scope.get("root_path") or "")


def check(db: Any, settings: Any, conn_like: Any, principal: Principal, *, socket: bool = False, offline: bool = False) -> None:
    """Every request and every socket of a support user, where its session becomes a principal. Raises to refuse. `offline`: the caller may
    hold the request's write lock - a refusal that still owes its audit row asks for a retry without it (ha_user_auth.NeedsUnlock)."""
    with db.connection(mode="read", label="support window") as conn:
        row = _row_of_user(conn, principal.user_id)
    if row is None:
        return
    method = "GET" if socket else str((getattr(conn_like, "scope", None) or {}).get("method") or "GET")
    route = _route(settings, conn_like)
    refusal = _judge(row, method, route, socket)
    if refusal is None:
        return
    if refusal.code == "support_window_scope":
        area = _refusal_due(principal.user_id, _area_of(route))
        if area is not None:
            if offline:
                from .ha_user_auth import NeedsUnlock

                raise NeedsUnlock  # retried without the write lock: counted then
            _refusal_noted(principal.user_id, area)
            _audit_refusal(db, principal, row["id"], area, method, socket, _request_id(conn_like))
        _count_refusal(row)
    raise refusal


def _request_id(conn_like: Any) -> str | None:
    """The correlation id of the refused request or socket (correlation_id.of), None when it has none."""
    from ..correlation_id import of

    try:
        return of(conn_like)
    except Exception:  # noqa: BLE001 - a connection without state: the row is written without it
        return None


def _audit_refusal(db: Any, principal: Principal, window_id: str, area: str, method: str, socket: bool, request_id: str | None = None) -> None:
    from ..audit import audit

    row = {"actor": principal, "action": "support.window.refused", "decision": "denied", "resource_type": "support_window", "resource_id": window_id,
           "reason": "scope", "request_id": request_id, "details": {"area": area, "method": "WS" if socket else method.upper()}}
    try:
        if not _write_or_keep(db, row):  # the closer is off or LATE_ROWS_MAX rows are kept: this one waits for the lock itself, as before
            with db.connection(label="support window refusal") as conn:
                audit(conn, **row)
    except Exception:  # noqa: BLE001 - the refusal stands without its row (named in the log by its ids)
        log.warning("the audit row of a support window refusal could not be written: %s", _ids(row))


# ---------------------------------------------------------------- refusal rows the write lock kept out (SUPPORT-WINDOW-READCONN-2670)

_LATE: list[dict[str, Any]] = []  # audit() arguments of refusal rows not written yet, oldest first; `at` = the moment of the refusal
_IN_FLIGHT = 0  # rows `write_late_rows` took from _LATE and has not settled yet: they count toward LATE_ROWS_MAX (review F5)
_LATE_WRITE = threading.Lock()  # one `write_late_rows` at a time: the shutdown's waits for the closer's, still running in its thread (F4)
_CLOSER_RUNNING = False  # worker_loop runs (it sets this): only then is a row kept for it (review F7)


class _OwnRouteRefusals(RefusalAudits):
    """The existing refusal throttle (ha_user_auth.RefusalAudits: the first refusal of a window is written, the rest counted and carried by
    the next row of the key, or written as an end-of-window row) with the gate's window, for the `not_installer` refusal of the installer's
    own routes: one row per user in REFUSAL_AUDIT_EVERY_S (review F2 - those routes need no permission, so any signed-in user reaches them)."""

    WINDOW_S = REFUSAL_AUDIT_EVERY_S

    def missed(self, key: str, carried: int, info: dict[str, Any]) -> None:
        """The row `admit` let through was not written (the lock stayed busy for the whole wait): the key's next refusal writes a row again
        and counts this one, the count it carried and those suppressed since (or the closer writes them as an end-of-window row)."""
        with self._lock:
            _start, since, kept = self._seen.get(key, (0.0, 0, None))
            self._seen[key] = (0.0, carried + 1 + since, kept or info)

    def expired_waiting(self) -> bool:
        """A key whose window is over still holds a count (the closer's once-a-second question, memory only)."""
        now = time.time()
        with self._lock:
            return any(n and now - start >= self.WINDOW_S for start, n, _info in self._seen.values())

    def counted(self) -> list[tuple[str, int, dict[str, Any] | None]]:
        """Every key holding a count, its window over or not, removed from the table (the shutdown)."""
        with self._lock:
            done = [(k, n, info) for k, (_start, n, info) in self._seen.items() if n]
            for k, _n, _info in done:
                self._seen.pop(k, None)
        return done


_OWN_REFUSALS = _OwnRouteRefusals()


def _ids(row: dict[str, Any]) -> str:
    """A refusal row in the application log: ids only, never a name (review F1)."""
    return (f"action={row.get('action')} reason={row.get('reason')} user_id={getattr(row.get('actor'), 'user_id', None)} "
            f"request_id={row.get('request_id')} refused_at={row.get('at')}")


def _write_or_keep(db: Any, row: dict[str, Any]) -> bool:
    """One refusal row in a short side transaction that waits REFUSAL_ROW_WAIT_S for the write lock at most. The lock still busy: the row
    is kept for the closer (`write_late_rows`) with `at` = the moment of the refusal, named in the application log at once (ids only: the
    trace that is left if the process ends before the closer comes, review F1), and the caller answers at once. False - nothing written,
    nothing kept - when the closer does not run (SW_SUPPORT_WINDOW_WORKER=0: nobody would write a kept row before the shutdown, review
    F7) or LATE_ROWS_MAX rows are kept or on their way: the caller then waits for the lock itself, as before. Every failure other than a
    busy lock is raised."""
    from ..audit import audit
    from ..db import is_busy, now_iso

    if not _CLOSER_RUNNING:
        return False
    at = now_iso()
    try:
        with db.write_aside(label="support window refusal", wait_s=REFUSAL_ROW_WAIT_S) as w:
            audit(w, **row)
        return True
    except sqlite3.OperationalError as exc:
        if not is_busy(exc):
            raise
    kept = {**row, "at": at}
    with _LOCK:
        if len(_LATE) + _IN_FLIGHT >= LATE_ROWS_MAX:
            return False
        _LATE.append(kept)
    log.warning("support window refusal row kept until the write lock is free: %s", _ids(kept))
    return True


def late_rows_waiting() -> int:
    """How many refusal rows wait for the closer - from memory alone, so the closer asks it every second."""
    with _LOCK:
        return len(_LATE)


def _summary_rows(entries: list[tuple[str, int, dict[str, Any] | None]]) -> list[dict[str, Any]]:
    """The end-of-window rows of `not_installer` refusals that were counted but never followed by a row of their own (review F2)."""
    from ..db import now_iso

    return [{"actor": info.get("actor"), "action": "support.window.refused", "decision": "denied", "resource_type": "support_window",
             "resource_id": "*", "reason": "not_installer", "request_id": None, "details": {"repeats": n, "summary": "window_end"},
             "at": now_iso()} for _key, n, info in entries if info]


def _as_written(row: dict[str, Any], written_at: str) -> dict[str, Any]:
    """audit() arguments of a kept row: `at` stays the moment of the refusal, the moment it reached the database is `written_at` (F6)."""
    return {**row, "details": {**(row.get("details") or {}), "written_at": written_at}}


def write_late_rows(db: Any) -> int:
    """The closer's step, once a second when there is something to write (and the shutdown's, `write_late_rows_at_shutdown`): the kept rows
    and the folded counts whose window is over, oldest first, in one write transaction that waits for the lock like any writer. One call at
    a time (`_LATE_WRITE`). The lock still busy: the rows stay, in their order, for the next try. Any other failure: row by row
    (`_one_by_one`, review F3). Never raises. Returns how many were written."""
    global _IN_FLIGHT
    from ..audit import audit
    from ..db import is_busy, now_iso

    with _LATE_WRITE:
        summaries = _summary_rows(_OWN_REFUSALS.expired())
        with _LOCK:
            _LATE.extend(summaries)
            rows = _LATE[:]
            del _LATE[:]
            _IN_FLIGHT += len(rows)
        if not rows:
            return 0
        written, back = 0, []
        try:
            try:
                with db.write_aside(label="support window late refusals") as w:
                    written_at = now_iso()
                    for row in rows:
                        audit(w, **_as_written(row, written_at))
                written = len(rows)
            except Exception as exc:  # noqa: BLE001 - the closer keeps running
                if isinstance(exc, sqlite3.OperationalError) and is_busy(exc):
                    back = rows
                else:
                    written, back = _one_by_one(db, rows)
        finally:
            with _LOCK:
                _LATE[:0] = back
                _IN_FLIGHT -= len(rows)
        return written


def _one_by_one(db: Any, rows: list[dict[str, Any]]) -> tuple[int, list[dict[str, Any]]]:
    """After a batch failure that was not a busy lock: each row in a transaction of its own, so one bad row costs only itself (review F3).
    A busy lock or a full data disk keeps that row and the rest for the next try; any other failure gives that row up, named in the log."""
    from ..audit import audit
    from ..db import is_busy, is_storage_full, now_iso

    written = 0
    for i, row in enumerate(rows):
        try:
            with db.write_aside(label="support window late refusal") as w:
                audit(w, **_as_written(row, now_iso()))
            written += 1
        except Exception as exc:  # noqa: BLE001 - one row's failure never ends the closer
            if isinstance(exc, sqlite3.OperationalError) and (is_busy(exc) or is_storage_full(exc)):
                return written, rows[i:]
            log.warning("support window refusal row given up (%s): %s", type(exc).__name__, _ids(row))
    return written, []


def write_late_rows_at_shutdown(db: Any) -> int:
    """main.py's shutdown step: the last write - after the closer's own, if one is still running in its thread (`_LATE_WRITE`), and with
    every folded count, its window over or not. Each row still not written is named in the application log, ids only (review F1, F4)."""
    with _LOCK:
        _LATE.extend(_summary_rows(_OWN_REFUSALS.counted()))
    written = write_late_rows(db)
    with _LOCK:
        left = _LATE[:]
        del _LATE[:]
    for row in left:
        log.warning("support window refusal row not written at shutdown: %s", _ids(row))
    return written


def enforce(conn: sqlite3.Connection, principal: Principal, path: str, *, root_path: str = "", method: str = "GET", socket: bool = False) -> None:
    """The same judgement once more, for a support user that arrived by any other way than a product session (there is none today: no such
    credential can be made inside a window): inside auth.shared_steps for every HTTP request, and in routers/media._principal_for_ws for
    every socket (`socket=True`), whatever kind of session it came with. Nothing for everybody else."""
    if not is_support_user(conn, principal.user_id):
        return
    from .presence import api_route_of

    row = _row_of_user(conn, principal.user_id)
    refusal = _judge(row, "GET" if socket else method, api_route_of(path, root_path), socket) if row is not None \
        else SupportWindowError(403, "support_window_closed", t("support.closed"))
    if refusal is not None:
        raise refusal


# ---------------------------------------------------------------- opening and ending

def clean_name(value: Any) -> str:
    name = value.strip() if isinstance(value, str) else ""
    if not name or len(name) > NAME_MAX or any(ord(c) < 32 or ord(c) == 127 for c in name):
        raise field_error(t("support.name"), ["name"], cls=SupportWindowError)
    return name


def _free_username(conn: sqlite3.Connection) -> str:
    from . import local_identity_store as store

    while True:
        name = "installer-" + "".join(secrets.choice("23456789abcdefghjkmnpqrstuvwxyz") for _ in range(4))
        if not store.username_key_in_users(conn, name) and not any((r[0] or "").strip().lower() == name for r in store.directory_usernames(conn)):
            return name


def open_row(conn: sqlite3.Connection) -> sqlite3.Row | None:
    """The window that is open now; one whose time is over counts as ended although the closer has not come round yet."""
    try:
        row = conn.execute(f"{_SELECT} WHERE ended_at IS NULL").fetchone()
    except sqlite3.OperationalError as exc:
        if _no_table(exc):
            return None
        raise
    return row if row is not None and remaining(row) > 0 else None


def _name_of(principal: Principal) -> str:
    return (principal.display_name or principal.username or principal.user_id)[:120]


def open_window(conn: sqlite3.Connection, request: Any, actor: Principal, *, name: str, duration: str, live: bool, diagnostics: bool, channel: str,
                request_id: str | None) -> tuple[sqlite3.Row, str, float]:
    """On the caller's write connection, after its permission check. Returns (row, link token, link expiry); the token is never kept."""
    from ..audit import audit
    from ..db import new_id
    from . import local_identity as li
    from . import local_identity_store as store

    name = clean_name(name)
    close_due(conn, request_id=request_id)
    now = time.time()
    uid, window_id, username = li.new_local_id(), new_id(), _free_username(conn)
    ends = iso(now + DURATIONS[duration])
    store.savepoint(conn, "support_window")
    try:
        try:
            conn.execute("""INSERT INTO support_windows(id, user_id, username, name, duration, live, diagnostics, opened_by, opened_by_name, opened_at, ends_at, seen_at)
                            VALUES (?,?,?,?,?,?,?,?,?,?,?,?)""",
                         (window_id, uid, username, name, duration, int(live), int(diagnostics), actor.user_id, _name_of(actor), iso(now), ends, iso(now)))
        except sqlite3.IntegrityError:
            raise SupportWindowError(409, "support_window_open", t("support.open_exists")) from None
        store.insert_local_user(conn, uid, username, name, iso(now), None, actor.user_id, None)
        store.insert_credentials(conn, uid, "manager_only", iso(now))
        if live:
            from .rbac_admin import BindingBody, insert_binding

            insert_binding(conn, actor, request, BindingBody(subject_kind="user", subject_id=uid, role_id=ROLE_LIVE, scope_type="installation", scope_id="*",
                                                             effect="allow", expires_at=ends), extra_audit={"identity": "local", "support_window": window_id})
        row = _row_of_user(conn, uid)
        assert row is not None
        remaining(row)  # the counter starts now
        token, expires = li.issue_link(conn, user_id=uid, purpose="first_login", via="shown", channel=channel, actor=actor)
    except BaseException:
        store.rollback_savepoint(conn, "support_window")
        raise
    store.release_savepoint(conn, "support_window")
    audit(conn, actor=actor, action="support.window.opened", decision="allowed", resource_type="support_window", resource_id=window_id, request_id=request_id,
          details={"user_id": uid, "username": username, "name": name, "duration": duration, "ends_at": ends, "live": live, "diagnostics": diagnostics})
    return row, token, expires


def new_link(conn: sqlite3.Connection, actor: Principal, window_id: str, *, channel: str, request_id: str | None) -> tuple[sqlite3.Row, str, float]:
    """Another one-time link for the open window (a lost link, a forgotten password): the earlier one dies; using it ends the earlier sessions."""
    from ..audit import audit
    from . import local_identity as li

    row = _open_or_409(conn, window_id)
    used = conn.execute("SELECT password_hash IS NOT NULL FROM auth_local_credentials WHERE user_id = ?", (row["user_id"],)).fetchone()
    purpose = "reset" if used is not None and used[0] else "first_login"
    token, expires = li.issue_link(conn, user_id=row["user_id"], purpose=purpose, via="shown", channel=channel, actor=actor)
    audit(conn, actor=actor, action="support.window.link_issued", decision="allowed", resource_type="support_window", resource_id=window_id,
          request_id=request_id, details={"purpose": purpose, "channel": channel})
    return row, token, expires


def _by_id(conn: sqlite3.Connection, window_id: str) -> sqlite3.Row:
    row = conn.execute(f"{_SELECT} WHERE id = ?", (window_id,)).fetchone() if len(window_id) <= 64 else None
    if row is None:
        raise SupportWindowError(404, "support_window_unknown", t("support.unknown"))
    return row


def _open_or_409(conn: sqlite3.Connection, window_id: str) -> sqlite3.Row:
    row = _by_id(conn, window_id)
    if remaining(row) <= 0:
        raise SupportWindowError(409, "support_window_ended", t("support.not_open"))
    return row


def end_by(conn: sqlite3.Connection, actor: Principal, window_id: str, reason: str, request_id: str | None) -> sqlite3.Row:
    row = _open_or_409(conn, window_id)
    close(conn, row, reason, actor=actor, request_id=request_id)
    return _by_id(conn, window_id)


def close(conn: sqlite3.Connection, row: Any, reason: str, *, actor: Principal | None = None, request_id: str | None = None) -> bool:
    """End one window for good on the caller's write connection. The caller closes the sockets (local_identity.close_sockets_from_thread)."""
    from ..audit import audit
    from ..db import bump_permission_revision
    from . import local_identity as li
    from . import local_identity_store as store
    from .local_identity_end import end_access

    c = _close_in_memory(row, reason, actor)  # first: from here on nothing in memory calls it open, whatever happens to the rest
    now = _now_for(c)
    at = row["ends_at"] if now >= epoch(row["ends_at"]) else iso(now)  # the earlier of the planned end and the present moment (the counter's)
    n = conn.execute("UPDATE support_windows SET ended_at = ?, ended_by = ?, ended_by_name = ?, ended_reason = ? WHERE id = ? AND ended_at IS NULL",
                     (at, actor.user_id if actor else None, _name_of(actor) if actor else None, reason, row["id"])).rowcount
    if not n:
        return False
    uid = row["user_id"]
    li.lease_hook("actor_removed", user_ids=[uid])
    store.mark_user_deleted(conn, uid, iso(time.time()), actor.user_id if actor else None)
    effects = end_access(conn, uid, "user_deleted")
    store.revoke_user_bindings(conn, uid, iso(time.time()))
    store.delete_ha_link(conn, uid)
    bump_permission_revision(conn)
    audit(conn, actor=actor, action="support.window.ended", decision="allowed", resource_type="support_window", resource_id=row["id"], reason=reason,
          request_id=request_id, details={"user_id": uid, "username": row["username"], "name": row["name"], "sessions_ended": effects["sessions_ended"],
                                          "refusals_total": c.refusals})
    return True


def close_due(conn: sqlite3.Connection, request_id: str | None = None) -> int:
    """Close every window whose time is over."""
    n = 0
    for row in conn.execute(f"{_SELECT} WHERE ended_at IS NULL").fetchall():
        if remaining(row) <= 0:
            n += close(conn, row, "time", request_id=request_id)
    return n


_OLD_REASONS_LOGGED = False


def _close_or_restored(conn: sqlite3.Connection, row: Any, reason: str, actor: Any = None) -> bool:
    """`close`, and for the reason `startup` on a database whose table was made by a pilot build before that reason existed (the CHECK
    of 0241 refuses it) the end is written with the reason `restored` instead - never a closer that fails on it every few seconds."""
    global _OLD_REASONS_LOGGED
    try:
        return close(conn, row, reason, actor=actor)
    except sqlite3.IntegrityError:
        if reason != "startup":
            raise
        if not _OLD_REASONS_LOGGED:
            _OLD_REASONS_LOGGED = True
            log.warning("the support window table predates the end reason 'startup'; the end is written as 'restored'")
        return close(conn, row, "restored", actor=actor)


def close_open(conn: sqlite3.Connection, reason: str, *, actor: Principal | None = None, request_id: str | None = None) -> int:
    """Close whatever is open (the product's own sign-in was switched off; a restore)."""
    try:
        rows = conn.execute(f"{_SELECT} WHERE ended_at IS NULL").fetchall()
    except sqlite3.OperationalError as exc:
        if _no_table(exc):
            return 0
        raise
    return sum(close(conn, row, reason, actor=actor, request_id=request_id) for row in rows)


def after_restore(conn: sqlite3.Connection) -> int:
    """A restore replaced the users and their roles: no window survives it (the table itself is never in an archive)."""
    return close_open(conn, "restored")


def tick(db: Any, settings: Any) -> int:
    """Close what is over, note the time for what is not. Returns how many were closed."""
    with _LOCK:
        over = [c for c in _COUNTERS.values() if c.closed and not c.written]
    with db.connection(mode="read", label="support window tick") as conn:
        rows = conn.execute(f"{_SELECT} WHERE ended_at IS NULL").fetchall()
    still_open = {r["id"] for r in rows}
    for c in over:
        if c.window_id not in still_open:  # ended by a person, and committed
            c.written = True
    closed = 0
    for row in rows:
        left = remaining(row)
        if left <= 0:
            c = _counter(row)  # a close that started and failed before its commit is written as what it was (its reason, its actor)
            with db.connection(label="support window close") as conn:
                closed += _close_or_restored(conn, row, c.reason or "time", c.actor)
            c.written = True
            continue
        seen = epoch(row["ends_at"]) - left  # the time as the counter knows it: never earlier than the wall clock's
        if seen - epoch(row["seen_at"]) >= SEEN_EVERY_S:
            with db.connection(label="support window time") as conn:
                conn.execute("UPDATE support_windows SET seen_at = ? WHERE id = ? AND ended_at IS NULL AND seen_at < ?", (iso(seen), row["id"], iso(seen)))
    if closed:
        from . import local_identity as li

        li.close_sockets_from_thread()
    return closed


def worker_due() -> bool:
    """A window known to this process is over and its end is not written yet - from memory alone, so it can be asked every second."""
    with _LOCK:
        counters = [c for c in _COUNTERS.values() if not c.written]
    return any(_left(c) <= 0 for c in counters)


def _any_open() -> bool:
    with _LOCK:
        counters = list(_COUNTERS.values())
    return any(_left(c) > 0 for c in counters)


def close_stale_at_start(db: Any) -> int:
    """At start-up, before anything else of the closer: an open window whose last-seen time is more than STALE_AT_START_S behind the wall
    clock is closed (reason `startup`). The product was stopped for a long time - or its whole database came back from a platform backup
    taken while the window was open, which no row can tell apart. A clock set back reads as "seen lately" and closes nothing: the counter
    still never gives time back (seen_at)."""
    now = time.time()
    with db.connection(label="support window start") as conn:
        try:
            rows = conn.execute(f"{_SELECT} WHERE ended_at IS NULL").fetchall()
        except sqlite3.OperationalError as exc:
            if _no_table(exc):
                return 0
            raise
        n = sum(_close_or_restored(conn, row, "startup") for row in rows if now - epoch(row["seen_at"]) > STALE_AT_START_S)
    return n  # no socket can be open before the first request: nothing else to close


async def worker_loop(db: Any, settings: Any) -> None:
    """The closer: at start-up the windows not seen for a long time (`close_stale_at_start`), then the database once, when a window is
    over, and once a minute while one is open; every second only the counters in memory. A failure is tried again a few seconds later (the
    gate refuses meanwhile by itself). While it runs, a refusal row the write lock keeps out is kept for it (`_CLOSER_RUNNING`)."""
    global _CLOSER_RUNNING
    from starlette.concurrency import run_in_threadpool

    _CLOSER_RUNNING = True
    try:
        try:
            await run_in_threadpool(close_stale_at_start, db)
        except Exception as exc:  # noqa: BLE001 - the first tick still closes whatever is over by time
            log.warning("the support window start-up check failed: %s", type(exc).__name__)
        next_read = _mono()  # now: a window that ended while the product was down
        while True:
            # SUPPORT-WINDOW-READCONN-2670: refusal rows the write lock kept out, and folded counts whose window is over (never raises)
            if late_rows_waiting() or _OWN_REFUSALS.expired_waiting():
                await run_in_threadpool(write_late_rows, db)
            if worker_due() or _mono() >= next_read:
                wait = SEEN_EVERY_S
                try:
                    await run_in_threadpool(tick, db, settings)
                except Exception as exc:  # noqa: BLE001 - keep the loop alive
                    log.warning("the support window closer failed: %s", type(exc).__name__)
                    wait = RETRY_S
                    await asyncio.sleep(RETRY_S)
                next_read = _mono() + wait if wait == RETRY_S or _any_open() else float("inf")
            elif next_read == float("inf") and _any_open():
                next_read = _mono() + SEEN_EVERY_S  # a window was opened meanwhile
            await asyncio.sleep(TICK_EVERY_S)
    finally:
        _CLOSER_RUNNING = False  # stopped (the shutdown cancels it): from here on a refusal waits for the lock itself


# ---------------------------------------------------------------- what a person sees

def _summary(conn: sqlite3.Connection, row: Any) -> dict[str, Any]:
    """What was done in the window, from the audit log itself (nothing is counted twice or kept apart): short on purpose."""
    until = iso((epoch(row["ended_at"]) if row["ended_at"] else time.time()) + 900)  # a picture's last row is written after it stopped
    rows = conn.execute("SELECT at, action, decision, resource_id, details_json FROM audit_log WHERE at >= ? AND at <= ? AND actor_user_id = ? ORDER BY rowid",
                        (row["opened_at"], until, row["user_id"])).fetchall()
    count = {"sign_ins": 0, "views": 0, "checks": 0, "diagnostics": 0, "refused": 0}
    by_action = {"auth.local.sign_in.succeeded": "sign_ins", "support.technical.viewed": "views", "support.technical.checked": "checks",
                 "support.diagnostics.downloaded": "diagnostics"}
    first = last = None
    cameras: dict[str, int] = {}
    for r in rows:
        if r["decision"] == "denied":
            count["refused"] += 1
            continue
        if r["action"] in by_action:
            count[by_action[r["action"]]] += 1
        if r["action"] == "auth.local.sign_in.succeeded" and first is None:
            first = r["at"]
        if r["action"] == "video.live.start":
            cameras.setdefault(str(r["resource_id"]), 0)
        elif r["action"] == "video.live.stop":
            try:
                seconds = int((json.loads(r["details_json"] or "{}") or {}).get("seconds") or 0)
            except (ValueError, TypeError):
                seconds = 0
            cameras[str(r["resource_id"])] = cameras.get(str(r["resource_id"]), 0) + seconds
        last = r["at"]
    names = {}
    if cameras:
        marks = ",".join("?" * len(cameras))
        names = {c["id"]: c["alias"] or c["name_source"] or f"{c['channel']}" for c in
                 conn.execute(f"SELECT id, alias, name_source, channel FROM cameras WHERE id IN ({marks})", tuple(cameras)).fetchall()}
    return {**count, "first_sign_in_at": first, "last_seen_at": last,
            "cameras": [{"id": cid, "name": names.get(cid) or cid, "seconds": s} for cid, s in cameras.items()]}


def view(conn: sqlite3.Connection, row: Any) -> dict[str, Any]:
    """One window as the manager's card shows it. Over but not closed yet (the closer is a second away) reads as ended by time."""
    left = remaining(row)
    over = left <= 0
    live_sessions = conn.execute("SELECT COUNT(DISTINCT chain_id) FROM auth_local_sessions WHERE user_id = ? AND revoked_at IS NULL", (row["user_id"],)).fetchone()[0]
    return {
        "id": row["id"], "name": row["name"], "username": row["username"], "duration": row["duration"], "live": bool(row["live"]),
        "diagnostics": bool(row["diagnostics"]), "opened_by": row["opened_by_name"], "opened_at": row["opened_at"], "ends_at": row["ends_at"],
        "remaining_s": int(left), "signed_in": 0 if over else int(live_sessions),
        "ended_at": row["ended_at"] or (row["ends_at"] if over else None), "ended_by": row["ended_by_name"],
        "ended_reason": row["ended_reason"] or ("time" if over else None), "summary": _summary(conn, row),
    }


def recent(conn: sqlite3.Connection) -> list[dict[str, Any]]:
    rows = conn.execute(f"{_SELECT} ORDER BY opened_at DESC, rowid DESC LIMIT ?", (RECENT_MAX + 1,)).fetchall()
    return [view(conn, r) for r in rows if remaining(r) <= 0][:RECENT_MAX]


def session_view(row: Any) -> dict[str, Any]:
    """The window as its own installer sees it."""
    return {"name": row["name"], "ends_at": row["ends_at"], "remaining_s": int(remaining(row)), "live": bool(row["live"]), "diagnostics": bool(row["diagnostics"])}


def own_row(conn: sqlite3.Connection, principal: Principal) -> sqlite3.Row:
    """The open window of the calling installer; anybody else (an administrator too) is refused - these routes are the window's own."""
    row = _row_of_user(conn, principal.user_id) if is_support_user(conn, principal.user_id) else None
    if row is None:  # somebody else (an administrator too) tried the installer's own routes: refused, and written down
        from ..audit import audit
        from ..correlation_id import current
        from ..db import database_of, read_mode

        # SUPPORT-WINDOW-READCONN-2670: one row per user in REFUSAL_AUDIT_EVERY_S, the refusals between counted into the next (review F2).
        # A GET (the request's read connection) answers whatever the write lock is doing - its row is written aside at once or kept for the
        # closer (`_write_or_keep`); a write request writes it on its own connection, committed with the refusal
        key = f"not_installer|{principal.user_id}"
        who = {"actor": principal}
        write, repeats = _OWN_REFUSALS.admit(key, who)
        if write:
            refused = {"actor": principal, "action": "support.window.refused", "decision": "denied", "resource_type": "support_window",
                       "resource_id": "*", "reason": "not_installer", "request_id": current(), "details": {"repeats": repeats} if repeats else None}
            db = database_of(conn) if read_mode(conn) else None
            try:
                if db is None or not _write_or_keep(db, refused):
                    audit(conn, **refused)
            except BaseException:
                _OWN_REFUSALS.missed(key, repeats, who)  # not written (500): the next refusal writes a row and counts this one
                raise
        raise SupportWindowError(403, "support_window_only", t("support.scope"))
    if remaining(row) <= 0:
        raise SupportWindowError(403, "support_window_closed", t("support.closed"))
    return row


def me_block(conn: sqlite3.Connection, principal: Principal, installation_permissions: list[str]) -> dict[str, Any]:
    """GET /me: the installer learns what the window holds; whoever may open a window sees that one is open (the mark in the header)."""
    if is_support_user(conn, principal.user_id):
        return {"support_window": session_view(own_row(conn, principal))}
    if "identity.local.manage" in installation_permissions:
        row = open_row(conn)
        if row is not None:
            return {"support_window_open": {"id": row["id"], "name": row["name"], "ends_at": row["ends_at"], "remaining_s": int(remaining(row))}}
    return {}


_NOTED: dict[tuple[str, str], float] = {}


def due(user_id: str, what: str, every_s: float) -> bool:
    """At most one `what` of this user per `every_s` (the view's audit row, the check button)."""
    now = _mono()
    with _LOCK:
        if now - _NOTED.get((user_id, what), float("-inf")) < every_s:
            return False
        _NOTED[(user_id, what)] = now
        return True


def is_due(user_id: str, what: str, every_s: float) -> bool:
    """`due` without the mark: the caller marks it (`noted`) once what it does has happened - the view's pause starts with its audit row,
    never before it (SUPPORT-WINDOW-READCONN-2670, review F8: two views at once then both write a row, never none)."""
    with _LOCK:
        return _mono() - _NOTED.get((user_id, what), float("-inf")) >= every_s


def noted(user_id: str, what: str) -> None:
    with _LOCK:
        _NOTED[(user_id, what)] = _mono()


_BUILDING: set[str] = set()  # users whose diagnostics file is being made now


def diagnostics_start(user_id: str) -> bool:
    """One diagnostics file at a time per window, and none within DIAGNOSTICS_EVERY_S of the END of the last one: the mark is set when a
    build ends (`diagnostics_end`), so a long build never lets the next one start beside it. False = refuse (429)."""
    now = _mono()
    with _LOCK:
        if user_id in _BUILDING or now - _NOTED.get((user_id, "diagnostics"), float("-inf")) < DIAGNOSTICS_EVERY_S:
            return False
        _BUILDING.add(user_id)
        return True


def diagnostics_end(user_id: str) -> None:
    """After a build, made or failed: the next one is due a minute from now."""
    with _LOCK:
        _BUILDING.discard(user_id)
        _NOTED[(user_id, "diagnostics")] = _mono()


def reset_for_tests() -> None:
    """Puts the module-level state back to what a freshly started process has (smplwise.test_reset)."""
    global _OLD_REASONS_LOGGED, _IN_FLIGHT, _CLOSER_RUNNING
    with _LOCK:
        _COUNTERS.clear()
        _REFUSED.clear()
        _NOTED.clear()
        _BUILDING.clear()
        _LATE.clear()
        _OLD_REASONS_LOGGED = False
    _IN_FLIGHT = 0
    _CLOSER_RUNNING = False
    _OWN_REFUSALS.clear()


register_reset(__name__, ("_COUNTERS", "_REFUSED", "_NOTED", "_BUILDING", "_LATE", "_IN_FLIGHT", "_CLOSER_RUNNING", "_OWN_REFUSALS",
                          "_OLD_REASONS_LOGGED"), reset_for_tests)
