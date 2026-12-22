"""PAGE-ACCESS-2770-SWEEP: the recorder and camera choice for whatever is NOT asked through `rbac.authorize(..., ("camera", id))` or
`services/access.camera_scope` - those two follow the choice by themselves (services/page_access.py).

Three kinds of places need this module:
- a route that names a recorder (its storage, its clock, its connection) or answers a list of recorders: `Sources.recorder`,
  `Sources.require_recorder`;
- a reader that holds its permission over the whole installation and lists every camera: `Sources.closed_cameras` (empty for a person
  without a choice, so he keeps exactly what he had);
- a socket that stays open while the choice changes: `SocketGate`.

`guard` is the net under all of them: every request of a limited person whose path or query names a recorder or a camera (`{recorder_id}`,
`{camera_id}`) is refused when the choice leaves no right on it at all, whatever the route itself asks. It is a second lock, not the
first one: with roles that differ in their choices only the route knows which permission is used.

Nothing here grants anything, and everything here is a no-op for a person who is not limited (one indexed read)."""
from __future__ import annotations

import dataclasses
import sqlite3
import threading
import time
from typing import Any, Callable, Iterable

from ..errors import ApiError
from ..i18n import t
from . import page_access

STANDALONE = page_access.STANDALONE


class Sources:
    """What of the recorders and cameras the choice leaves to one person. Built per request (or per re-check), never kept."""

    def __init__(self, conn: sqlite3.Connection, principal: Any):
        self.conn = conn
        self.principal = principal
        self.limits = page_access.limits(conn, principal)
        self._whole: page_access.Limits | None = None
        self._closed: dict[tuple[str, ...], frozenset[str]] = {}

    @property
    def limited(self) -> bool:
        """Does the choice narrow recorders or cameras (a choice of pages or of a home page alone does not)?"""
        return self.limits is not None and any(c is not None and c.limits_cameras for c in self.limits.choices())

    def _installation(self) -> page_access.Limits:
        """The same limits over the roles bound at the WHOLE installation: a recorder is an installation-level thing, and a role held on
        one floor, not narrowed by a choice, must not open a recorder that the installation-wide role closes."""
        if self._whole is None:
            from ..rbac import INSTALLATION, _active_bindings

            assert self.limits is not None
            held = frozenset(b["role_id"] for b in _active_bindings(self.conn, self.principal) if b["effect"] != "deny" and (b["scope_type"], b["scope_id"]) == INSTALLATION)
            self._whole = dataclasses.replace(self.limits, held=held)
        return self._whole

    def recorder(self, recorder_id: str | None, *permissions: str) -> bool:
        """May the person reach something of this recorder with ANY of the permissions? None / STANDALONE = the cameras without a
        recorder (Home Assistant, door stations). The permission itself is judged by the caller."""
        if not self.limited:
            return True
        holds = page_access._role_holds(self.conn)
        return any(page_access._source_open(self._installation(), recorder_id, p, holds) for p in permissions)

    def require_recorder(self, recorder_id: str | None, *permissions: str) -> None:
        """403 `recorder_closed`, audited under the first permission, for what belongs to a recorder that is closed to this person."""
        if self.recorder(recorder_id, *permissions):
            return
        refuse(self.conn, self.principal, "recorder", STANDALONE if recorder_id is None else str(recorder_id), permissions[0] if permissions else "page_access.refused")

    def require_camera(self, camera_id: str, *permissions: str) -> None:
        """403 `recorder_closed`, audited, for a camera closed to a person whose permission is held over the whole installation (the route
        asks `INSTALLATION`, so an explicit deny on the camera keeps meaning what it meant there)."""
        if camera_id in self.closed_cameras(*permissions):
            refuse(self.conn, self.principal, "camera", camera_id, permissions[0])

    def reaches_recorder(self, recorder_id: str) -> bool:
        """Can a list UNDER this recorder have rows for the person: its line has any right. Unlike `recorder`, saved views do not close it -
        the rows are his views' cameras."""
        return not self.limited or _recorder_reached(self.limits, recorder_id)

    def lists_recorder(self, scope: Any, *permissions: str) -> Callable[[str], bool]:
        """Which recorders a list of CAMERAS may read and name: an open one, and one with a camera in `scope` (a person limited to saved
        views reaches no recorder, only his cameras of it)."""
        if not self.limited:
            return lambda _rid: True
        own = {r["recorder_id"] for r in self.conn.execute("SELECT id, recorder_id FROM cameras").fetchall() if scope.allows(r["id"])}
        return lambda rid: rid in own or self.recorder(rid, *permissions)

    def open_recorders(self, *permissions: str) -> frozenset[str] | None:
        """The ids of the recorders left open; None = every one (not limited). An id that is not in the set is closed - a recorder nobody
        decided about and a row that is gone included."""
        if not self.limited:
            return None
        return frozenset(r["id"] for r in self.conn.execute("SELECT id FROM recorders").fetchall() if self.recorder(r["id"], *permissions))

    def closed_cameras(self, *permissions: str) -> frozenset[str]:
        """The cameras closed to the person in a list he reads with ANY of the permissions; empty when nothing limits him."""
        if not self.limited:
            return frozenset()
        key = tuple(permissions)
        out = self._closed.get(key)
        if out is None:
            from .access import camera_scope

            scopes = [camera_scope(self.conn, self.principal, p) for p in permissions]
            out = frozenset() if any(s.everything for s in scopes) else frozenset().union(*(s.denied for s in scopes)) - frozenset().union(*(s.ids for s in scopes))
            self._closed[key] = out
        return out

    def closed_recorders(self, *permissions: str) -> frozenset[str]:
        """The recorders left out of a report about every recorder; empty when nothing limits him."""
        opened = self.open_recorders(*permissions)
        return frozenset() if opened is None else frozenset(r["id"] for r in self.conn.execute("SELECT id FROM recorders").fetchall()) - opened

    def closed_any(self, *permissions: str) -> frozenset[str]:
        """The cameras closed to the person for AT LEAST one of the permissions: a manager's list of other people's work (their playback
        sessions, their exports) needs the page's own permission and the one of the footage."""
        return frozenset().union(*(self.closed_cameras(p) for p in permissions)) if self.limited else frozenset()

    def camera_named(self, camera_id: str | None) -> bool:
        """May the NAME of a camera be shown where no camera permission is asked (a ticket's place, a cost line)? Closed only when no
        right at all is left on it."""
        return camera_id is None or not self.limited or _camera_reached(self.conn, self.limits, camera_id)


def require_recorder(conn: sqlite3.Connection, principal: Any, recorder_id: str | None, *permissions: str) -> None:
    """`Sources.require_recorder` for a route that asks once."""
    Sources(conn, principal).require_recorder(recorder_id, *permissions)


def _camera_reached(conn: sqlite3.Connection, lim: page_access.Limits, camera_id: str) -> bool:
    known, _rec = page_access.recorder_of(conn, camera_id)
    return not known or any(c is None or page_access.camera_open(conn, c, camera_id, "") for c in lim.choices())


def _recorder_reached(lim: page_access.Limits, recorder_id: str) -> bool:
    """The recorder's line has any right. Saved views are not asked here: a list under a recorder (its reviews) still has the cameras of
    the person's views, and what belongs to the recorder itself is refused by its own route (`Sources.recorder`)."""
    return any(c is None or bool(c.line(recorder_id)) for c in lim.choices())


def refuse(conn: sqlite3.Connection, principal: Any, kind: str, resource_id: str, action: str, request_id: str | None = None) -> None:
    from ..audit import audit

    audit(conn, actor=principal, action=action, decision="denied", resource_type=kind, resource_id=resource_id[:200], reason="recorder_closed", request_id=request_id)
    raise ApiError(403, "recorder_closed", t("page_access.recorder_closed"), details={f"{kind}_id": resource_id})


# ---------------------------------------------------------------- the net: a path or a query that names a closed recorder or camera

RECORDER_PARAMS = ("recorder_id",)
CAMERA_PARAMS = ("camera_id",)
AUDIT_EVERY_S = page_access.AUDIT_EVERY_S
_LOCK = threading.Lock()
_AUDITED: dict[tuple[str, str, str], float] = {}


def guard(conn: sqlite3.Connection, principal: Any, path_params: Any, query: Any = None, request_id: str | None = None) -> None:
    """403 `recorder_closed` when the request names a recorder or a camera on which the choice leaves the person no right at all. Runs for
    every request (auth.shared_steps) and every socket (routers/media._principal_for_ws); an unknown id is left to the route."""
    named = [("recorder", str(v)) for k in RECORDER_PARAMS for v in _values(path_params, query, k)]
    named += [("camera", str(v)) for k in CAMERA_PARAMS for v in _values(path_params, query, k)]
    if not named:
        return
    lim = page_access.limits(conn, principal)
    if lim is None or not any(c is not None and c.limits_cameras for c in lim.choices()):
        return
    for kind, rid in named:
        if _recorder_reached(lim, rid) if kind == "recorder" else _camera_reached(conn, lim, rid):
            continue
        key, now = (str(principal.user_id), kind, rid[:80]), time.monotonic()
        with _LOCK:
            fresh = now - _AUDITED.get(key, -AUDIT_EVERY_S) >= AUDIT_EVERY_S
            if fresh:
                if len(_AUDITED) > 4096:
                    _AUDITED.clear()
                _AUDITED[key] = now
        if fresh:
            refuse(conn, principal, kind, rid, "page_access.refused", request_id)
        raise ApiError(403, "recorder_closed", t("page_access.recorder_closed"), details={f"{kind}_id": rid})


def _values(path_params: Any, query: Any, name: str) -> Iterable[Any]:
    if path_params and path_params.get(name):
        yield path_params[name]
    if query is not None:
        yield from (v for v in query.getlist(name) if v)


# ---------------------------------------------------------------- a socket that stays open while the choice changes

RECHECK_S = 20.0


class SocketGate:
    """The page gate of one open socket: asked again as soon as the person's access generation moves (services/revocation: a saved choice
    moves it) and at least every RECHECK_S. A socket whose loop calls `closed()` ends within its own tick after its pages close; what it
    pushes meanwhile is scoped by the socket itself. A database error leaves the gate as it was and is retried."""

    def __init__(self, db: Any, principal: Any, websocket: Any):
        from . import revocation

        self.db = db
        self.principal = principal
        scope = getattr(websocket, "scope", None) or {}
        self.path = scope.get("path") or ""
        self.root_path = scope.get("root_path") or ""
        self.params = dict(scope.get("path_params") or {})
        self.generation = revocation.generation(principal.user_id)
        self.checked_at = time.time()

    def open_now(self) -> bool:
        """The synchronous check (thread pool or a lease's own re-check)."""
        with self.db.connection(mode="read", label="socket page gate") as conn:
            return self.open_on(conn)

    def open_on(self, conn: sqlite3.Connection) -> bool:
        if page_access.limits(conn, self.principal) is None:
            return True
        return route_open(conn, self.principal, self.path, self.root_path) and all(
            _named_open(conn, self.principal, kind, self.params.get(name)) for kind, name in (("recorder", "recorder_id"), ("camera", "camera_id")))

    async def closed(self) -> bool:
        from starlette.concurrency import run_in_threadpool

        from . import revocation

        gen = revocation.generation(self.principal.user_id)
        if gen == self.generation and time.time() - self.checked_at < RECHECK_S:
            return False
        try:
            ok = await run_in_threadpool(self.open_now)
        except sqlite3.Error:
            return False
        self.generation, self.checked_at = gen, time.time()
        return not ok


def _named_open(conn: sqlite3.Connection, principal: Any, kind: str, value: Any) -> bool:
    lim = page_access.limits(conn, principal)
    if not value or lim is None:
        return True
    return _recorder_reached(lim, str(value)) if kind == "recorder" else _camera_reached(conn, lim, str(value))


def route_open(conn: sqlite3.Connection, principal: Any, path: str, root_path: str = "", method: str = "GET") -> bool:
    """`page_access.enforce` as a question: no audit row and no exception (an open socket that is asked again and again)."""
    lim = page_access.limits(conn, principal)
    if lim is None:
        return True
    rule = page_access.page_routes.rule_for(path, root_path, method)
    return rule is not None and (rule.common or not page_access._chosen(conn, lim).isdisjoint(rule.pages))


CLOSED = object()  # what `next_item` answers when the socket's pages were closed
TICK_S = 2.0  # how soon an idle push socket notices that its pages were closed


async def next_item(q: Any, timeout: float, gate: SocketGate) -> Any:
    """services/push_queue.next_item for a socket that must notice its page closing: the next item, CLOSED once the gate closed, or
    `queue.Empty` after `timeout` (the handlers send their heartbeat then). Waits in slices, without a thread."""
    import asyncio
    import queue

    from . import push_queue

    loop = asyncio.get_running_loop()
    deadline = loop.time() + timeout
    while True:
        if await gate.closed():
            return CLOSED
        left = deadline - loop.time()
        if left <= 0:
            raise queue.Empty
        try:
            item = await push_queue.next_item(q, min(left, TICK_S))
        except (asyncio.TimeoutError, queue.Empty):
            continue
        return CLOSED if await gate.closed() else item


def _reset_for_tests() -> None:
    with _LOCK:
        _AUDITED.clear()


from ..test_reset import register_reset  # noqa: E402 - imports nothing from the package

register_reset(__name__, ("_AUDITED",), _reset_for_tests)
