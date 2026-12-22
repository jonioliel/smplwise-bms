"""Identity: Supervisor Ingress forwards the authenticated HA user in request headers
(X-Remote-User-Id / -Name / -Display-Name). They are trusted only when the connection comes from the
Supervisor proxy address; no other origin can present an identity. Developer mode (never active inside
the add-on) substitutes a fixed user so the API can run on a workstation.

The first VMS system administrator is chosen explicitly by the HA administrator through the add-on
option `bootstrap_admin_username`; the grant happens once and is recorded in the audit log.
"""
from __future__ import annotations

import contextlib
import logging
import re
import sqlite3
from typing import Callable

from fastapi import Depends, Request

from . import correlation_id
from .audit import audit
from .config import Settings
import time

from .db import Database, commit_now, database_of, get_setting, is_storage_full, new_id, now_iso, permission_revision, read_mode, release, set_setting, unlocked
from .errors import unauthenticated
from .rbac import LOCAL_ID_PREFIX, Principal
from .remote_channel import is_remote
from .test_reset import register_reset

HEADER_ID = "x-remote-user-id"
HEADER_NAME = "x-remote-user-name"
HEADER_DISPLAY = "x-remote-user-display-name"
DEV_HEADER = "x-sw-dev-user"


def settings_of(request: Request) -> Settings:
    return request.app.state.settings


def _track(request: Request, conn: sqlite3.Connection) -> None:
    conns = getattr(request.state, "sw_conns", None)
    if conns is None:
        conns = request.state.sw_conns = []
    conns.append(conn)
    from .services import step_up

    step_up.attach(conn, request)  # MFA-STEPUP-TRAIN-2490: rbac.require finds the request of a connection (detached when it closes)


def _untrack(conn: sqlite3.Connection) -> None:
    from .services import step_up

    step_up.detach(conn)


PRE_RESOLVED = "sw_principal"  # request.state key: the remote principal resolved before the write transaction


def resolve_remote_first(request: Request) -> Principal:
    """The remote channel authenticates BEFORE the request's write transaction (round-10 §6.1 / CR-008 §9 follow-up,
    2026-09-30). get_conn takes the write gate - a turn in the process-wide FIFO queue of writers - and SQLite's write
    lock at BEGIN IMMEDIATE; before this, an unauthenticated POST from the internet took that turn only to be refused
    with 401 once it had it, so a flood of them queued in front of every legitimate writer. Now:
    - no credential, an unknown / expired / revoked cookie, a garbage, expired or already-refused bearer token: 401 from
      memory, the gate never touched;
    - a live session or a bearer validated within BEARER_CACHE_S: answered from memory (offline=True);
    - NeedsUnlock (Home Assistant must be asked, or a refusal / sign-in row written): resolved here, with no connection of
      the request open at all - HA is asked without any lock and the rows go through their own short transactions.
    Only then does get_conn open the write transaction. The principal is kept in the request state for _principal."""
    from .services.ha_user_auth import NeedsUnlock

    settings = settings_of(request)
    try:
        principal = resolve_principal(request, settings, offline=True)
    except NeedsUnlock:
        principal = resolve_principal(request, settings)
    setattr(request.state, PRE_RESOLVED, principal)
    return principal


def _pre_resolved(request: Request) -> Principal | None:
    """The principal resolve_remote_first found, while its session is still in the store. A session dropped while the
    request waited for its write turn (a revoke, a sign-out) resolves again, exactly as a request arriving now would."""
    principal = getattr(request.state, PRE_RESOLVED, None)
    if principal is None:
        return None
    from .services import app_session

    if app_session.is_app_session((getattr(request, "scope", None) or {}).get("state", {}).get("sw_remote_session")):
        # SESSIONEXCH2: the phone app's WebView session is still live while a revoke has not dropped its cache entry
        return principal if app_session.still_live(principal, request) else None
    if principal.source == "local":  # USR2: a local session is still live while a revoke has not emptied its cache entry
        from .services import local_identity

        return principal if local_identity.still_live(principal, request) else None
    from .services import ha_user_auth

    s = ha_user_auth.session_of(request)
    if s is None or ha_user_auth.STORE.peek(s.sid) is None:
        return None
    return principal


_PARAM_RE = re.compile(r"\{([^{}:]+)(?::[^{}]*)?\}")


def conn_label(request: Request) -> str:
    """The label of the request's connection in the slow-hold and busy logs (db.lock_stats): the method and the path, with the
    matched route's TEMPLATE in place of its path parameters (CR-BRIDGE-PREVERIFY-2440, review 05:P3-08) - a token, a slug or an id
    in the path never reaches a log line through here. A route without parameters is labelled exactly as before (the full request
    path, the remote channel's prefix included)."""
    path = request.url.path
    template = getattr(request.scope.get("route"), "path", None)
    if not isinstance(template, str) or "{" not in template:
        return f"{request.method} {path}"
    params = request.scope.get("path_params") or {}
    try:
        concrete = _PARAM_RE.sub(lambda m: str(params[m.group(1)]), template)
    except KeyError:
        return f"{request.method} {template}"
    if concrete and path.endswith(concrete):
        return f"{request.method} {path[:-len(concrete)]}{template}"
    return f"{request.method} {template}"  # the values could not be placed (an encoded segment): the template alone


GATE_WAIT_THREADS = 64  # get_conn: threads of their own for the wait in the write-gate queue (more than the shared pool's 40)
_gate_wait_limiters: dict[int, tuple[object, object]] = {}  # id(event loop) -> (loop, its CapacityLimiter)


def _gate_wait_limiter():
    """The limiter of the write-gate wait for the running event loop (one per loop: a test client runs its own)."""
    import asyncio

    import anyio

    loop = asyncio.get_running_loop()
    held = _gate_wait_limiters.get(id(loop))
    if held is None or held[0] is not loop:
        for key in [k for k, (lp, _) in _gate_wait_limiters.items() if lp.is_closed()]:  # loops of finished test clients
            _gate_wait_limiters.pop(key, None)
        held = _gate_wait_limiters[id(loop)] = (loop, anyio.CapacityLimiter(GATE_WAIT_THREADS))
    return held[1]


async def get_conn(request: Request):
    """The request's write connection (BEGIN IMMEDIATE: the write gate, then SQLite's write lock).

    CR-SYNC-GATE-2438: the wait for the write gate runs on threads of its own (GATE_WAIT_THREADS), never in AnyIO's shared
    40-thread pool. As a sync dependency it waited in that pool, where the gate holder's own sync body and sync
    dependencies (current_principal, ...) also run: with 40 or more writers parked in the gate, the holder waited for a
    thread that only a gate time-out freed - a burst of "database is locked" with no slow holder. Same transaction, same
    gate (FIFO order, BUSY_TIMEOUT_S), same commit / rollback rules (Database.connection); a writer beyond
    GATE_WAIT_THREADS waits for a thread in arrival order, as the 41st did in the shared pool before. The exit runs like
    FastAPI's own for a sync dependency (its own thread, never behind a full pool)."""
    import anyio
    import anyio.to_thread
    from starlette.concurrency import run_in_threadpool

    db: Database = request.app.state.db
    if is_remote(request) and getattr(request.state, PRE_RESOLVED, None) is None:
        await run_in_threadpool(resolve_remote_first, request)  # 401 here never touches the write gate
    cm = db.connection(label=conn_label(request))
    conn = await anyio.to_thread.run_sync(cm.__enter__, limiter=_gate_wait_limiter())
    exit_limiter = anyio.CapacityLimiter(1)
    try:
        _track(request, conn)
        try:
            yield conn
        finally:
            _untrack(conn)  # before the connection goes back to the pool (another request may lease it next)
    except Exception as exc:  # the handler's error: Database.connection decides commit (ApiError) or rollback
        if not await anyio.to_thread.run_sync(cm.__exit__, type(exc), exc, exc.__traceback__, limiter=exit_limiter):
            raise
    except BaseException as exc:  # cancelled: roll back and hand the gate on, even while the task is being cancelled
        with anyio.CancelScope(shield=True):
            await anyio.to_thread.run_sync(cm.__exit__, type(exc), exc, exc.__traceback__, limiter=exit_limiter)
        raise
    else:
        await anyio.to_thread.run_sync(cm.__exit__, None, None, None, limiter=exit_limiter)


def get_read_conn(request: Request):
    """Deferred, query-only request connection for the busy read paths (see Database.connection)."""
    db: Database = request.app.state.db
    with db.connection(mode="read", label=conn_label(request)) as conn:
        _track(request, conn)
        try:
            yield conn
        finally:
            _untrack(conn)


def remote_first(request: Request) -> None:
    """The remote channel's identity before anything else of the request (resolve_remote_first): 401 here, before a body is judged and
    before any connection. Nothing on the local channel."""
    if is_remote(request) and getattr(request.state, PRE_RESOLVED, None) is None:
        resolve_remote_first(request)


def conn_after(passed: Callable[..., object]):
    """The request's write connection (get_conn), opened only once the dependency `passed` returned (CR-BRIDGE-PREVERIFY-2440, review
    05:P2-02) - for a route whose caller proves itself with something other than a user identity (a signed bridge message). As a
    plain `Depends(get_conn)` next to the body such a route took its turn in the write queue for every request, whatever it carried:
    FastAPI resolves sibling dependencies even when the body is refused. Here get_conn is reached only through `passed`, so a
    refusal there (or a body it could not read: 422) never touches the write gate. On the remote channel the session is still
    resolved first, as get_conn does (remote_first). Same transaction, same commit / rollback rules: this only delegates."""

    async def conn(request: Request, _remote: None = Depends(remote_first), _passed: object = Depends(passed)):
        async with contextlib.asynccontextmanager(get_conn)(request) as c:
            yield c

    return conn


def release_conns(conns: list[sqlite3.Connection]) -> None:
    """Commit the request's connections when its response starts, before the body is sent (main.CommitBeforeSend).
    FastAPI closes a dependency with yield only after the whole response went out, so without this a download (an
    export, a bundle, a backup) or any slow client held the write lock for the whole transfer."""
    for conn in conns:
        release(conn)


def _client_host(request: Request) -> str:
    return request.client.host if request.client else ""


def resolve_principal(request: Request, settings: Settings, offline: bool = False) -> Principal:
    headers = request.headers
    if is_remote(request):
        # CR-008: the /arx channel never takes identity from headers (the middleware already dropped them) and never
        # uses the developer identity; only an Arx session cookie or an HA bearer token validated against HA core
        from .services import ha_user_auth

        return ha_user_auth.remote_principal(request, settings, offline=offline)
    if settings.dev_user and not settings.in_addon:
        username = headers.get(DEV_HEADER) or settings.dev_user
        return Principal(user_id=f"dev-{username}", username=username, display_name=username, source="dev")
    if _client_host(request) not in settings.trusted_proxies:
        raise unauthenticated("untrusted_origin", "הגישה מותרת רק דרך Home Assistant Ingress.")
    user_id = headers.get(HEADER_ID)
    if user_id and user_id.startswith(LOCAL_ID_PREFIX):
        # USR2 R1 / test plan 9: Ingress trust is by address, so the id form of an Arx-only identity is refused explicitly - a
        # local identity never signs in through Home Assistant's door (Home Assistant never issues such an id)
        user_id = None
    if not user_id:
        raise unauthenticated(
            "identity_missing",
            "Home Assistant לא העביר זהות משתמש בבקשה. נדרש Supervisor שמעביר כותרות X-Remote-User; ראה DOCS.",
        )
    return Principal(
        user_id=user_id,
        username=headers.get(HEADER_NAME, ""),
        display_name=headers.get(HEADER_DISPLAY, "") or headers.get(HEADER_NAME, ""),
        source="ingress",
    )


TOUCH_EVERY_S = 60
_touched: dict[str, float] = {}  # fallback for connections outside a Database (tests, side tools)


def touch_user(conn: sqlite3.Connection, principal: Principal, force: bool = False) -> bool:
    """Upsert the user row and its last_seen_at — at most once a minute per user (the row is the same anyway),
    through a side transaction when the request runs read-only. Returns True when a row was written."""
    key = f"{principal.user_id}|{principal.username}|{principal.display_name}"
    stamp = time.time()
    db = database_of(conn)
    touched = db.touched if db is not None else _touched
    if not force and stamp - touched.get(key, 0.0) < TOUCH_EVERY_S:
        return False
    now = now_iso()
    sql = """INSERT INTO users(id, username, display_name, source, active, first_seen_at, last_seen_at)
           VALUES (?, ?, ?, ?, 1, ?, ?)
           ON CONFLICT(id) DO UPDATE SET username = excluded.username, display_name = excluded.display_name,
                                         last_seen_at = excluded.last_seen_at"""
    args = (principal.user_id, principal.username, principal.display_name, principal.source, now, now)
    if db is not None and read_mode(conn):
        try:
            with db.write_aside() as w:
                w.execute(sql, args)
        except sqlite3.OperationalError as exc:
            if not is_storage_full(exc):
                raise
            # T035 (outage run): a full data disk must not fail a READ (the status pill, a live view) for the sake of a last-seen
            # stamp; it is tried again on the next request
            logging.getLogger("smplwise.auth").warning("the last-seen stamp of a user could not be written (the data disk is full)")
            return False
    else:
        conn.execute(sql, args)
    touched[key] = stamp
    return True


def normalize_username(name: str | None) -> str:
    """Home Assistant 2026.10 trims and lower-cases usernames; compare them the same way on both sides (strip + casefold)."""
    return (name or "").strip().casefold()


def same_username(a: str | None, b: str | None) -> bool:
    """Identity comparison of two usernames (the Supervisor's and a configured one). An empty name never matches."""
    na = normalize_username(a)
    return bool(na) and na == normalize_username(b)


def maybe_bootstrap(conn: sqlite3.Connection, settings: Settings, principal: Principal, request_id: str | None) -> None:
    """Grant system_admin once to the HA username named in the add-on options - through Ingress only: never on the
    CR-008 remote channel, whatever the username, and never to an Arx-only (USR2 local) identity."""
    if principal.source in ("remote", "local"):
        return
    if not settings.bootstrap_admin_username:
        return
    if get_setting(conn, "bootstrap_state", "pending") != "pending":
        return
    if not same_username(principal.username, settings.bootstrap_admin_username):
        return

    def grant(w: sqlite3.Connection) -> None:
        if get_setting(w, "bootstrap_state", "pending") != "pending":
            return  # another request won the race
        w.execute(
            """INSERT INTO bindings(id, subject_kind, subject_id, role_id, scope_type, scope_id, effect, permission_revision,
                                    assigned_by, created_at)
               VALUES (?, 'user', ?, 'system_admin', 'installation', '*', 'allow', ?, 'bootstrap', ?)""",
            (new_id(), principal.user_id, permission_revision(w), now_iso()),
        )
        set_setting(w, "bootstrap_state", f"done:{principal.user_id}")
        audit(w, actor=principal, action="rbac.bootstrap_admin", decision="granted", resource_type="user",
              resource_id=principal.user_id, reason="bootstrap_admin_username matched", request_id=request_id)

    db = database_of(conn) if read_mode(conn) else None
    if db is not None:
        with db.write_aside() as w:
            grant(w)
        # a deferred read transaction keeps the snapshot it started with: restart it so this very request
        # (typically the first /me of the admin) already sees the new binding
        commit_now(conn)
    else:
        grant(conn)


def principal_light(request: Request) -> Principal:
    """The caller's identity alone, with no connection of the request: for the routers that open their own connection per handler
    (the polled presence reads). CR-BRIDGE-PREVERIFY-2440 (review 05:P2-03): such a handler runs the cross-cutting steps itself, on
    its own connection, with `shared_steps(request, conn, principal, light=True)` - so a step added there reaches these routes too.
    tests/test_local_auth_inventory.py lists every dependency that resolves an identity outside `_principal`."""
    return resolve_remote_first(request) if is_remote(request) else resolve_principal(request, settings_of(request))


def shared_steps(request: Request, conn: sqlite3.Connection, principal: Principal, *, light: bool = False) -> None:
    """The cross-cutting steps every authenticated request passes once its identity is known (in this order). `light=True` is the
    variant of the principal_light routers and keeps exactly what they ran before: the last-seen stamp and the two path gates (no-ops
    on their paths today: exempt from both, pinned by tests/test_bridge_preverify_2440.py) - never the service-account refusal and
    the bootstrap grant, which they never ran. A NEW step belongs here, outside the `if not light`, unless it must not apply there."""
    rid = correlation_id.of(request)
    if not light:
        # USR2 P3 security review F4: the service Home Assistant user is a technical account - nobody signs in to Arx as it (403 service_account,
        # audited; checked before any user row is written for it)
        from .services import service_identity

        service_identity.refuse_service_principal(conn, principal, rid)
    touch_user(conn, principal)
    if not light:
        maybe_bootstrap(conn, settings_of(request), principal, rid)
    # CR-027: the required-sensors policy - a session of the phone app (or, when the policy says so, any session) of a user
    # who has not switched the required sensors on is refused here, except on the paths the app needs to get out of that
    # state (services/presence.enforce; administrators are never refused)
    from .services import presence

    presence.enforce(conn, principal, request.scope.get("path") or "", request.headers.get("user-agent"), rid,
                     root_path=request.scope.get("root_path") or "")
    # HOME-SIMPLE-2420: a person an administrator limited to the home interface reaches only its own API areas (403
    # home_interface_only elsewhere, audited) - a restriction on top of the role model, never a grant
    from .services import home_interface

    home_interface.enforce(conn, principal, request.scope.get("path") or "", rid,
                           root_path=request.scope.get("root_path") or "", method=request.scope.get("method") or "GET")
    # PAGE-ACCESS-2770: a person whose pages an administrator chose reaches only the routes of his open pages (403 page_closed elsewhere,
    # audited); never a system administrator - a restriction on top of the role model, never a grant
    from .services import page_access

    page_access.enforce(conn, principal, request.scope.get("path") or "", rid, root_path=request.scope.get("root_path") or "",
                        method=request.scope.get("method") or "GET")
    # PAGE-ACCESS-2770-SWEEP: and a request that names a recorder or a camera closed to him is refused whatever its route asks
    from .services import page_sources

    page_sources.guard(conn, principal, request.scope.get("path_params"), getattr(request, "query_params", None), rid)
    # SUPPORT-WINDOW-2670: the user of a support window reaches the window's own routes only, while it is open. Judged already where its
    # session became a principal (services/local_identity.remote_principal); here once more, for any other way in
    from .services import support_windows

    support_windows.enforce(conn, principal, request.scope.get("path") or "", root_path=request.scope.get("root_path") or "",
                            method=request.scope.get("method") or "GET")


def _principal(request: Request, conn: sqlite3.Connection) -> Principal:
    settings = settings_of(request)
    pre = _pre_resolved(request) if is_remote(request) else None
    if pre is not None:
        principal = pre  # get_conn resolved it before the write transaction (resolve_remote_first)
    elif is_remote(request):
        from .services.ha_user_auth import NeedsUnlock

        try:
            # from memory only while this request holds its write lock: a live session or a recently validated token
            principal = resolve_principal(request, settings, offline=True)
        except NeedsUnlock:
            # Home Assistant must be asked (a new, stale or re-validated token) or a refusal row written: never under
            # the request's write lock - the audit's own connection would wait for this very lock (2026-09-29 review)
            with unlocked(conn):
                principal = resolve_principal(request, settings)
    else:
        principal = resolve_principal(request, settings)
    from .i18n import remember_user

    remember_user(request, principal)  # I18N-BACKEND-2490: an error answered later in this request speaks this user's language
    shared_steps(request, conn, principal)
    return principal


def current_principal(request: Request, conn: sqlite3.Connection = Depends(get_conn)) -> Principal:
    return _principal(request, conn)


def current_principal_ro(request: Request, conn: sqlite3.Connection = Depends(get_read_conn)) -> Principal:
    """The same identity resolution on the request's read-mode connection (handlers that only read)."""
    return _principal(request, conn)


def read_gate(check: Callable[[sqlite3.Connection, Principal], None]):
    """A permission dependency on the READ connection, for the raw-body routes (review L7; the pattern access_groups
    introduced in T082). Such a route declares `principal = Depends(<gate>), raw = Depends(<body reader>), conn =
    Depends(get_conn)` in this order: the permission is checked (a refusal is audited aside) BEFORE the body is read, and
    the write connection - BEGIN IMMEDIATE, SQLite's single write lock - is only opened AFTER the body has streamed in,
    so a slow or stalled client never holds the lock while its body trickles. `check(conn, principal)` raises to refuse."""

    def gate(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> Principal:
        check(conn, principal)
        return principal

    return gate


def _reset_for_tests() -> None:
    """Test seam: puts the module-level tables back to what a freshly started process has (smplwise.test_reset; product code never calls it)."""
    _gate_wait_limiters.clear()


register_reset(__name__, ("_gate_wait_limiters",), _reset_for_tests)  # SINGLETONS-REST-2480: module-level tables (tests/test_singletons_registered.py)
