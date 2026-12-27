"""PAGE-ACCESS-2770-SWEEP: the recorder and camera choice for whatever is NOT asked through `rbac.authorize(..., ("camera", id))` or
`services/access.camera_scope` - those two follow the choice by themselves (services/page_access.py).

Three kinds of places need this module:
- a route that names a recorder (its storage, its clock, its connection) or answers a list of recorders: `Sources.recorder`,
  `Sources.require_recorder`;
- a reader that holds its permission over the whole installation and lists every camera: `Sources.closed_cameras` (empty for a person
  without a choice and without a deny, so he keeps exactly what he had);
- a socket that stays open while the choice changes: `SocketGate`.

`guard` is the net under all of them: every request of a limited person whose path or query names a recorder or a camera (`{recorder_id}`,
`{camera_id}`) is refused when the choice leaves no right on it at all, whatever the route itself asks. It is a second lock, not the
first one: with roles that differ in their choices only the route knows which permission is used.

CAMERA-DENY-REPORTS-2780: a deny on a camera (or on its floor, building or site) counts in such a list like a recorder choice that closes
it, by the one rule of the product (rbac.camera_denies): it takes the permissions its role carries, and a deny whose role carries the camera
list's own (LISTED) takes the camera for every permission. A page that asks no camera permission names no camera that is not in the person's
camera list. A page that is read with any of several permissions keeps the camera while one of those he holds is left on it. A system
administrator is never narrowed.

Nothing here grants anything, and everything here is a no-op for a person whom nothing narrows (his bindings are read, nothing more)."""
from __future__ import annotations

import sqlite3
import threading
import time
from functools import cached_property
from typing import Any, Callable, Iterable

from ..errors import ApiError, forbidden
from ..i18n import t
from ..rbac import LISTED
from . import page_access

STANDALONE = page_access.STANDALONE


class Sources:
    """What of the recorders and cameras the choice leaves to one person. Built per request (or per re-check), never kept."""

    def __init__(self, conn: sqlite3.Connection, principal: Any, bindings: list[sqlite3.Row] | None = None):
        """`bindings`: the person's active bindings when the caller has read them already (a loop over many people pays nothing more)."""
        self.conn = conn
        self.principal = principal
        self.limits = page_access.limits(conn, principal, bindings)
        self._bindings = bindings
        self._closed: dict[tuple[str, ...], frozenset[str]] = {}
        self._denied: dict[str, frozenset[str]] = {}

    @property
    def limited(self) -> bool:
        """Does the choice narrow recorders or cameras (a choice of pages or of a home page alone does not)?"""
        return self.limits is not None and any(c is not None and c.limits_cameras for c in self.limits.choices())

    @cached_property
    def _denies(self) -> list[sqlite3.Row]:
        """The person's active deny bindings, direct and through a group; none count for a system administrator (page_access.limits' rule)."""
        from ..rbac import _active_bindings, is_system_admin

        rows = [b for b in (_active_bindings(self.conn, self.principal) if self._bindings is None else self._bindings) if b["effect"] == "deny"]
        return [] if not rows or is_system_admin(self.conn, str(self.principal.user_id or "")) else rows

    @property
    def narrowed(self) -> bool:
        """Does anything narrow the cameras or the recorders of this person: his choice, or a deny?"""
        return self.limited or bool(self._denies)

    def recorder(self, recorder_id: str | None, *permissions: str) -> bool:
        """May the person reach something of this recorder with ANY of the permissions? None / STANDALONE = the cameras without a
        recorder (Home Assistant, door stations). The permission itself is judged by the caller."""
        if not self.limited:
            return True
        holds = page_access._role_holds(self.conn)
        return any(page_access._source_open(self.limits, recorder_id, p, holds) for p in permissions)

    def require_recorder(self, recorder_id: str | None, *permissions: str) -> None:
        """403 `recorder_closed`, audited under the first permission, for what belongs to a recorder that is closed to this person."""
        if self.recorder(recorder_id, *permissions):
            return
        refuse(self.conn, self.principal, "recorder", STANDALONE if recorder_id is None else str(recorder_id), permissions[0] if permissions else "page_access.refused")

    def require_camera(self, camera_id: str, *permissions: str) -> None:
        """The audited 403 for a camera closed to a person whose permission is held over the whole installation (the route asks
        `INSTALLATION`): `recorder_closed` by his recorder choice, `forbidden` by a deny."""
        if camera_id in self.denied_cameras(*permissions):
            refuse_denied(self.conn, self.principal, camera_id, permissions[0])
        if camera_id in self.closed_by_choice(*permissions):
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

    def denied_cameras(self, *permissions: str) -> frozenset[str]:
        """The cameras a deny takes away from a page he reads with ANY of the permissions: not in his camera list, or denied for each of the
        permissions he holds. A camera that was deleted since is included when the deny is on the camera itself."""
        if not self._denies:
            return frozenset()
        from ..rbac import INSTALLATION, authorize

        out = self._denied_for(LISTED)
        if permissions:
            held = [p for p in permissions if authorize(self.conn, self.principal, p, INSTALLATION).allowed] if len(permissions) > 1 else []
            out |= frozenset.intersection(*(self._denied_for(p) for p in held or permissions))
        return out

    def _denied_for(self, permission: str) -> frozenset[str]:
        if permission not in self._denied:
            from ..rbac import camera_denies
            from .access import camera_scope

            own = {b["scope_id"] for b in camera_denies(self.conn, self.principal, self._denies, permission) if b["scope_type"] == "camera"}
            self._denied[permission] = camera_scope(self.conn, self.principal, permission, limited=False).denied | own
        return self._denied[permission]

    def closed_cameras(self, *permissions: str) -> frozenset[str]:
        """The cameras closed to the person in a list he reads with ANY of the permissions, by his recorder choice or by a deny
        (`denied_cameras`); empty when nothing narrows him."""
        return self.closed_by_choice(*permissions) | self.denied_cameras(*permissions)

    def closed_by_choice(self, *permissions: str) -> frozenset[str]:
        """`closed_cameras` for the recorder choice alone; empty when nothing limits him."""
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
        """The cameras closed to the person for AT LEAST one of the permissions: a manager's hold on other people's work (their playback
        sessions) needs the page's own permission and the one of the footage."""
        return frozenset().union(*(self.closed_cameras(p) for p in permissions))

    def closed_copies(self, page: str, footage: str) -> frozenset[str]:
        """The cameras whose copies, made by other people, are left out of a manager's list: closed for the `page`, or by his recorder choice
        for the `footage`. A deny of the footage alone leaves the line in the list - the file itself asks for the footage (its own route)."""
        return self.closed_cameras(page) | self.closed_by_choice(footage)

    def camera_named(self, camera_id: str | None, *permissions: str) -> bool:
        """May the NAME of a camera be shown where no camera permission is asked (a ticket's place, a cost line)? Closed when the choice
        leaves no right at all on it, or when a deny takes the camera list or the page's own `permissions` away (`denied_cameras`)."""
        if camera_id is None:
            return True
        if self.limited and not _camera_reached(self.conn, self.limits, camera_id):
            return False
        return camera_id not in self.denied_cameras(*permissions)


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


def refuse_denied(conn: sqlite3.Connection, principal: Any, camera_id: str, action: str, request_id: str | None = None, *, named: bool = True) -> None:
    """The audited 403 for a camera a deny takes away, on a page whose permission is held over the whole installation. `named=False`: the person
    did not name the camera himself (it is one of a room's), so the action log keeps which one and the answer does not say."""
    from ..audit import audit

    audit(conn, actor=principal, action=action, decision="denied", resource_type="camera", resource_id=camera_id[:200], reason="camera_denied", request_id=request_id)
    raise forbidden(permission=action, target_type="camera", **({"target_id": camera_id} if named else {}), reason="camera_denied")


# ---------------------------------------------------------------- the net: a path or a query that names a closed recorder or camera

RECORDER_PARAMS = ("recorder_id",)
CAMERA_PARAMS = ("camera_id",)
AUDIT_EVERY_S = page_access.AUDIT_EVERY_S
_LOCK = threading.Lock()
_AUDITED: dict[tuple[str, str, str], float] = {}


def guard(conn: sqlite3.Connection, principal: Any, request: Any, request_id: str | None = None) -> None:
    """403 `recorder_closed` when the request (or the socket) names a recorder or a camera on which the choice leaves the person no right at
    all. Runs for every request (auth.shared_steps) and every socket (routers/media._principal_for_ws); an unknown camera is left to the
    route. One audit row per person and route in AUDIT_EVERY_S, the rule of `page_access.enforce`: the id is what the request says, so it is
    in the row and never in the key."""
    path_params, query = request.scope.get("path_params"), getattr(request, "query_params", None)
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
        key, now = (str(principal.user_id), kind, str(getattr(request.scope.get("route"), "path", ""))), time.monotonic()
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
    """The gate of one open socket, with the questions its opening was asked (routers/media._principal_for_ws): the required-sensors policy, the
    home interface, the page choice. Asked again as soon as the person's access generation moves (services/revocation: a saved choice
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
        self.user_agent = (getattr(websocket, "headers", None) or {}).get("user-agent")
        self.generation = revocation.generation(principal.user_id)
        self.checked_at = time.time()

    def open_now(self) -> bool:
        """The synchronous check (thread pool or a lease's own re-check)."""
        with self.db.connection(mode="read", label="socket page gate") as conn:
            return self.open_on(conn)

    def open_on(self, conn: sqlite3.Connection) -> bool:
        from . import home_interface, presence

        if presence.blocking_gate(conn, self.principal.user_id, self.path, self.user_agent, root_path=self.root_path) is not None:
            return False
        if home_interface.refusal(conn, self.principal, self.path, root_path=self.root_path) is not None:
            return False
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


HEARTBEAT_S = 30  # this long without a frame, and one is due (the browser replaces a line that is silent for 75 s and more)


class PushLine:
    """STREAM-HEARTBEAT-2820: one push socket (`/ha/ws`, `/events/ws`, `/intercom/ws`) - what is sent on it, and when a heartbeat is due.

    The heartbeat counts from the last frame SENT. It used to count from the last item in the queue, and an item this person may not see is
    not sent: on a busy site who sees little heard nothing at all, and his browser took the line for dead and opened another, over and over."""

    def __init__(self, websocket: Any, q: Any, gate: SocketGate) -> None:
        self.websocket, self.q, self.gate = websocket, q, gate
        self.sent_at = time.monotonic()

    async def send(self, text: str) -> None:
        await self.websocket.send_text(text)
        self.sent_at = time.monotonic()

    async def next(self) -> Any:
        """The next item, CLOSED once the socket's pages were closed, or None when a heartbeat is due."""
        import asyncio
        import queue

        try:
            return await next_item(self.q, self.sent_at + HEARTBEAT_S - time.monotonic(), self.gate)
        except (asyncio.TimeoutError, queue.Empty):
            return None


def _reset_for_tests() -> None:
    with _LOCK:
        _AUDITED.clear()


from ..test_reset import register_reset  # noqa: E402 - imports nothing from the package

register_reset(__name__, ("_AUDITED",), _reset_for_tests)
