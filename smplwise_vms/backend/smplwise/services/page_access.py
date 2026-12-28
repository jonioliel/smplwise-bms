"""PAGE-ACCESS-2770: which pages and which recorders a person reaches (docs/changes/PAGE-ACCESS-2770-CONTRACT.md).

A choice (table `page_access`, migration 0260) stands on a user or on a role. The user's own row replaces the rows of his roles; without
one, each role's allow bindings are narrowed by that role's row alone. The choice ONLY narrows: it never grants, a deny binding is read
unchanged, and a system administrator (`rbac.is_system_admin`) is never limited.

Three layers, all read live on every request (nothing is cached between requests but the parsing of a row's own text):
1. permissions - a permission whose every owning page is closed is withdrawn (`Choice.withdrawn`), read by rbac.py wherever an allow
   binding's role is turned into permissions;
2. routes - `enforce` (auth.shared_steps): a route all of whose pages are closed answers 403 `page_closed`; an unmapped route is refused
   to a limited person (services/page_routes.py);
3. cameras - `Choice.camera_open`: the recorder's line has the right the permission needs, and the camera is in an assigned saved view.
   Read by rbac.Evaluator for one camera and by services/access.camera_scope for all of them.

Fail closed: a row whose text does not parse opens nothing."""
from __future__ import annotations

import json
import sqlite3
import threading
import time
from dataclasses import dataclass, field
from functools import cached_property, lru_cache
from typing import Any, Iterable

from ..errors import ApiError
from ..i18n import t
from . import page_access_text  # noqa: F401 - registers `page_access.*`
from . import page_routes

OTHER = "other"  # the line of the cameras that belong to no recorder
STANDALONE = "standalone"  # services/camera_sources.STANDALONE (not imported: that module pulls go2rtc and the source sealing)
RIGHTS = ("live", "rec", "exp")
# ALARM-PAGES-2830 (owner decision 26.12): with these two closed the alarm leaves every screen of the person (the home, the map, the shift, a wall
# screen), and he does not arm or disarm. The setting "pages" keeps the older way: as every other permission, withdrawn with its last page.
ALARM_PAGES = frozenset({"#/security/alarm", "#/system/security/alarm"})
ALARM_PERMISSIONS = frozenset({"alarm.view", "alarm.arm", "alarm.disarm", "alarm.bypass"})
ALARM_KEY = "security.alarm_pages"
ALARM_RULES = ("everywhere", "pages")
MODES = ("perm", "only", "except")

# the right a permission needs on the camera's recorder; every other camera permission needs any right at all
RIGHT_OF: dict[str, str] = {"video.live": "live", "video.playback": "rec", "video.export": "exp", "nvr.record.lock": "rec"}
GRANTING = frozenset({"rbac.assign", "rbac.roles.manage"})  # every road that gives access to somebody (services/rbac_admin)

FULL: frozenset[str] = frozenset(RIGHTS)
NONE: frozenset[str] = frozenset()


def alarm_rule(conn: sqlite3.Connection) -> str:
    r = conn.execute("SELECT value FROM settings WHERE key = ?", (ALARM_KEY,)).fetchone()
    return r[0] if r and r[0] in ALARM_RULES else ALARM_RULES[0]


def line_opens(line: frozenset[str], permission: str) -> bool:
    need = RIGHT_OF.get(permission)
    return need in line if need else bool(line)


def source_id(recorder_id: str | None) -> str:
    """The line a camera's recorder stands on: its own id, or `other` for a camera without a recorder."""
    return OTHER if recorder_id is None or recorder_id == STANDALONE else str(recorder_id)


@dataclass(frozen=True)
class Choice:
    """One row of `page_access`, parsed. Everything that depends on the row and the page catalogue alone is computed once."""

    kind: str
    subject_id: str
    mode: str
    open: frozenset[str]
    closed: frozenset[str]
    home: str
    views: tuple[str, ...]
    rec_mode: str
    all_line: frozenset[str]
    each: dict[str, frozenset[str]] = field(hash=False)
    digest: str = ""
    alarm_everywhere: bool = True  # `alarm_rule`

    def page_open(self, href: str) -> bool:
        return True if self.mode == "perm" else href in self.open if self.mode == "only" else href not in self.closed

    def line(self, recorder_id: str | None) -> frozenset[str]:
        """The rights on a recorder. In a list, a recorder nobody decided about is closed (owner decision 7)."""
        return self.all_line if self.rec_mode == "all" else self.each.get(source_id(recorder_id), NONE)

    @cached_property
    def pages(self) -> frozenset[str]:
        """The pages the choice opens (the permission is asked apart)."""
        return frozenset(h for h in page_routes.catalogue().pages if self.page_open(h))

    @property
    def narrows(self) -> bool:
        """Does the choice close anything at all? One that only names a home page does not."""
        return self.mode != "perm" or self.limits_cameras

    @cached_property
    def withdrawn(self) -> frozenset[str]:
        """The permissions this choice takes away: every page that owns the permission is closed, or no line has the right it needs. And a
        person who is limited hands out no access (GRANTING): a second role, which carries no choice, would give him or anybody else what was
        closed to him - by a binding, a group, its members, a custom role or the delegation list."""
        out = {p for p, owners in page_routes.catalogue().owners.items() if not owners & self.pages}
        if self.alarm_everywhere and self.alarm_shut:
            out |= ALARM_PERMISSIONS
        lines = [self.all_line] if self.rec_mode == "all" else list(self.each.values())
        out |= {p for p, right in RIGHT_OF.items() if not any(right in line for line in lines)}
        return frozenset(out | GRANTING if self.narrows else out)

    @property
    def alarm_shut(self) -> bool:
        return not ALARM_PAGES & self.pages

    @property
    def limits_cameras(self) -> bool:
        return bool(self.views) or self.rec_mode == "list" or self.all_line != FULL

    def every_camera(self, permission: str) -> bool:
        """Does the choice leave every camera open for the permission, one registered later included?"""
        return not self.views and self.rec_mode == "all" and line_opens(self.all_line, permission)

    def camera_open(self, recorder_id: str | None, permission: str, in_view: bool) -> bool:
        return (in_view or not self.views) and line_opens(self.line(recorder_id), permission)


def _rights(value: Any) -> frozenset[str]:
    if not isinstance(value, dict):
        return NONE
    out = {r for r in RIGHTS if value.get(r) is True}
    return frozenset(out if "rec" in out else out - {"exp"})  # an export is a copy of a recording


def _strings(text: str) -> list[str]:
    v = json.loads(text)
    if not isinstance(v, list) or not all(isinstance(x, str) for x in v):
        raise ValueError("a list of strings")
    return v


# SHIFT-AREA-2820: a page that grew into several. Whoever closed it closed all of it: its new parts stay closed until a choice decides about them.
GREW: dict[str, tuple[str, ...]] = {"#/shift/now": ("#/shift/board", "#/shift/team")}


@lru_cache(maxsize=512)
def _parse(kind: str, sid: str, mode: str, open_json: str, closed_json: str, home: str, views_json: str, rec_mode: str, rec_all: str, rec_each: str,
           decided: str = "[]", alarm_everywhere: bool = True) -> Choice:
    """A row's own text -> the choice. A pure function of its arguments, so the cache can never be stale."""
    import hashlib

    digest = hashlib.sha256("\x00".join((mode, open_json, closed_json, home, views_json, rec_mode, rec_all, rec_each)).encode("utf-8")).hexdigest()[:16]
    canon = page_routes.catalogue().canonical
    try:
        if mode not in MODES or rec_mode not in ("all", "list"):
            raise ValueError("mode")
        each = json.loads(rec_each)
        if not isinstance(each, dict):
            raise ValueError("lines")
        shut = {canon(h) or h for h in _strings(closed_json)}
        grown = {part for page, parts in GREW.items() if page in shut for part in parts} - shut
        if grown:
            grown -= set(_strings(decided))
        if grown:
            shut |= grown
            digest = hashlib.sha256("\x00".join((digest, *sorted(grown))).encode("utf-8")).hexdigest()[:16]
        return Choice(kind, sid, mode, frozenset(canon(h) or h for h in _strings(open_json)), frozenset(shut),
                      canon(home) or "", tuple(_strings(views_json)), rec_mode, _rights(json.loads(rec_all)), {str(k): _rights(v) for k, v in each.items()},
                      digest if alarm_everywhere else digest + ":pages", alarm_everywhere)
    except (ValueError, TypeError):  # a damaged row opens nothing
        return Choice(kind, sid, "only", frozenset(), frozenset(), "", (), "list", NONE, {}, digest)


def _choice(r: sqlite3.Row, alarm_everywhere: bool = True) -> Choice:
    return _parse(r["subject_kind"], r["subject_id"], r["mode"], r["open_json"], r["closed_json"], r["home"], r["views_json"], r["rec_mode"], r["rec_all_json"], r["rec_each_json"],
                  r["decided_pages_json"], alarm_everywhere)


def _missing_table(exc: sqlite3.OperationalError) -> bool:
    return "no such table" in str(exc) and "page_access" in str(exc)


def any_choice(conn: sqlite3.Connection) -> bool:
    """Does the installation use the feature at all? The fast path of every authorization."""
    try:
        return conn.execute("SELECT 1 FROM page_access LIMIT 1").fetchone() is not None
    except sqlite3.OperationalError as exc:
        if _missing_table(exc):  # a database from before migration 0260: nobody is limited
            return False
        raise


def row(conn: sqlite3.Connection, kind: str, subject_id: str) -> sqlite3.Row | None:
    return conn.execute("SELECT * FROM page_access WHERE subject_kind = ? AND subject_id = ?", (kind, subject_id)).fetchone()


def all_choices(conn: sqlite3.Connection) -> dict[tuple[str, str], Choice]:
    if not any_choice(conn):
        return {}
    return {(r["subject_kind"], r["subject_id"]): _choice(r) for r in conn.execute("SELECT * FROM page_access").fetchall()}


@dataclass(frozen=True)
class Limits:
    """What narrows one person: his own choice, or - without one - the choices of the roles he holds. `held` = every role of his allow
    bindings, a role without a choice included (it is not narrowed); `whole` = those of them that are bound to the whole installation."""

    user: Choice | None
    roles: dict[str, Choice] = field(hash=False)
    held: frozenset[str] = frozenset()
    whole: frozenset[str] = frozenset()

    def choice(self, role_id: str) -> Choice | None:
        """The choice that narrows the allow bindings of this role; None = this role is not narrowed."""
        return self.user if self.user is not None else self.roles.get(role_id)

    def allowed(self, role_id: str, permissions: Iterable[str]) -> frozenset[str]:
        c = self.choice(role_id)
        return frozenset(permissions) - c.withdrawn if c is not None else frozenset(permissions)

    def choices(self) -> list[Choice | None]:
        """One per source of access: the user's own alone, or one per held role (None = a role without a limit)."""
        return [self.user] if self.user is not None else [self.roles.get(r) for r in sorted(self.held)]

    @property
    def digest(self) -> str:
        return "|".join(f"{c.kind}:{c.subject_id}:{c.digest}" for c in ([self.user] if self.user is not None else [self.roles[k] for k in sorted(self.roles)]))


def limits(conn: sqlite3.Connection, principal: Any, bindings: list[sqlite3.Row] | None = None) -> Limits | None:
    """What narrows this person, or None: no row applies, or he is a system administrator (never limited). `bindings`: his active
    bindings when the caller has read them already - each row then says itself whether anybody is limited (rbac._active_bindings)."""
    if not (bindings[0]["page_limits"] if bindings else any_choice(conn)):
        return None
    from ..rbac import INSTALLATION, _active_bindings, is_system_admin

    user_id = str(principal.user_id or "")
    alarm = not getattr(principal, "alerts", False) and alarm_rule(conn) == "everywhere"
    if bindings is None:
        bindings = _active_bindings(conn, principal)
    held = frozenset(b["role_id"] for b in bindings if b["effect"] != "deny")
    own = row(conn, "user", user_id)
    roles: dict[str, Choice] = {}
    if own is None:
        if not held:
            return None
        marks = ",".join("?" * len(held))
        roles = {r["subject_id"]: _choice(r, alarm) for r in conn.execute(
            f"SELECT * FROM page_access WHERE subject_kind = 'role' AND subject_id IN ({marks})", sorted(held)).fetchall()}
        if not roles:
            return None
    if is_system_admin(conn, user_id):
        return None
    whole = frozenset(b["role_id"] for b in bindings if b["effect"] != "deny" and (b["scope_type"], b["scope_id"]) == INSTALLATION)
    return Limits(_choice(own, alarm) if own is not None else None, roles, held, whole)


# ---------------------------------------------------------------- cameras

def view_cameras(conn: sqlite3.Connection, views: tuple[str, ...]) -> frozenset[str]:
    """The cameras of the assigned views that still exist; a deleted view gives nothing (never "every camera")."""
    if not views:
        return frozenset()
    out: set[str] = set()
    for r in conn.execute(f"SELECT cameras_json FROM saved_views WHERE deleted_at IS NULL AND id IN ({','.join('?' * len(views))})", list(views)).fetchall():
        try:
            out.update(c for c in json.loads(r["cameras_json"] or "[]") if isinstance(c, str))
        except ValueError:
            continue
    return frozenset(out)


def recorder_of(conn: sqlite3.Connection, camera_id: str) -> tuple[bool, str | None]:
    """(is the camera registered, its recorder id)."""
    r = conn.execute("SELECT recorder_id FROM cameras WHERE id = ?", (camera_id,)).fetchone()
    return (False, None) if r is None else (True, r["recorder_id"])


def camera_open(conn: sqlite3.Connection, choice: Choice, camera_id: str, permission: str) -> bool:
    """One camera under one choice. A camera nobody registered is closed: no line names it."""
    if not choice.limits_cameras:
        return True
    known, rec = recorder_of(conn, camera_id)
    return known and choice.camera_open(rec, permission, not choice.views or camera_id in view_cameras(conn, choice.views))


def camera_refusal(choice: Choice, conn: sqlite3.Connection, camera_id: str) -> str:
    return "view_limited" if choice.views and camera_id not in view_cameras(conn, choice.views) else "recorder_closed"


# ---------------------------------------------------------------- recorders (what names a recorder and not a camera)

def source_right(conn: sqlite3.Connection, principal: Any, recorder_id: str | None, permission: str) -> bool:
    """May this person reach something of a RECORDER itself (its storage, its health, an event of the device) with the permission? None or
    STANDALONE = the cameras without a recorder (Frigate, Home Assistant, door stations). It answers the recorder limit alone: the
    permission itself is judged by the caller. A person limited to saved views reaches the views' cameras, never a recorder."""
    lim = limits(conn, principal)
    return lim is None or _source_open(lim, recorder_id, permission, _role_holds(conn))


def _role_holds(conn: sqlite3.Connection):
    from ..rbac import role_permissions

    return lambda role_id, permission: permission in role_permissions(conn, role_id)


def _source_open(lim: Limits, recorder_id: str | None, permission: str, holds: Any) -> bool:
    """A recorder itself is judged over the whole installation, so only a role bound there can open it: a role on one floor never does."""
    if lim.user is not None:
        return not lim.user.views and line_opens(lim.user.line(recorder_id), permission)
    for role_id in lim.whole:
        c = lim.roles.get(role_id)
        if c is None:
            if holds(role_id, permission):
                return True
        elif permission not in c.withdrawn and holds(role_id, permission) and not c.views and line_opens(c.line(recorder_id), permission):
            return True
    return False


def closed_recorders(conn: sqlite3.Connection, principal: Any, permission: str) -> frozenset[str]:
    """The ids of the `recorders` rows closed to this person for the permission (STANDALONE stands for `other`). Empty: not limited."""
    lim = limits(conn, principal)
    if lim is None:
        return frozenset()
    holds = _role_holds(conn)
    return frozenset(r["id"] for r in conn.execute("SELECT id FROM recorders").fetchall() if not _source_open(lim, r["id"], permission, holds))


def require_source(conn: sqlite3.Connection, principal: Any, recorder_id: str | None, permission: str) -> None:
    """Refuse (403 `recorder_closed`, audited) what belongs to a recorder that is closed to this person."""
    if source_right(conn, principal, recorder_id, permission):
        return
    from ..audit import audit

    rid = STANDALONE if recorder_id is None else str(recorder_id)
    audit(conn, actor=principal, action=permission, decision="denied", resource_type="recorder", resource_id=rid[:200], reason="recorder_closed")
    raise ApiError(403, "recorder_closed", t("page_access.recorder_closed"), details={"recorder_id": rid})


def assigned_views(conn: sqlite3.Connection, principal: Any) -> frozenset[str] | None:
    """The saved views this person is limited to; None = no such limit. By roles: a role that watches live without a view limit lifts it."""
    lim = limits(conn, principal)
    if lim is None:
        return None
    if lim.user is not None:
        return frozenset(lim.user.views) if lim.user.views else None
    holds = _role_holds(conn)
    out: set[str] = set()
    for role_id in lim.held:
        c = lim.roles.get(role_id)
        if not holds(role_id, "video.live") or (c is not None and "video.live" in c.withdrawn):
            continue
        if c is None or not c.views:
            return None
        out.update(c.views)
    return frozenset(out)


# ---------------------------------------------------------------- pages

def _page_permitted(page: Any, anywhere: frozenset[str] | set[str], installation: frozenset[str] | set[str]) -> bool:
    if any(p not in anywhere for p in getattr(page, "also_needs", ())):
        return False
    held = installation if page.installation_only else anywhere
    return not page.needs or any(p in held for p in page.needs)


def permitted_pages(anywhere: Iterable[str], installation: Iterable[str]) -> frozenset[str]:
    """The pages these permissions open by themselves (shell/nav.ts tabAllowed, on the shared catalogue)."""
    a, i = frozenset(anywhere), frozenset(installation)
    return frozenset(h for h, p in page_routes.catalogue().pages.items() if _page_permitted(p, a, i))


def _chosen(conn: sqlite3.Connection, lim: Limits) -> frozenset[str]:
    """The pages the choices leave open. By roles: a page is open when one role opens it and that role itself gives what the page asks."""
    if lim.user is not None:
        return lim.user.pages
    from ..rbac import role_permissions

    out: set[str] = set()
    for role_id in lim.held:
        perms = frozenset(role_permissions(conn, role_id))
        c = lim.roles.get(role_id)
        pages = page_routes.catalogue().pages
        out |= {h for h in (pages if c is None else c.pages) if not pages[h].needs or any(p in perms for p in pages[h].needs)}
    return frozenset(out)


def open_pages(conn: sqlite3.Connection, principal: Any) -> frozenset[str] | None:
    """The pages this person sees: open by the choice and by permission. None = not limited (every page by permission)."""
    lim = limits(conn, principal)
    if lim is None:
        return None
    from ..rbac import INSTALLATION, effective_permissions, permissions_anywhere

    return _chosen(conn, lim) & permitted_pages(permissions_anywhere(conn, principal), effective_permissions(conn, principal, INSTALLATION))


def me_block(conn: sqlite3.Connection, principal: Any) -> dict[str, Any] | None:
    """`page_access` of GET /me: what the shell shows. None = not limited. `open` is null when every page is open by permission (a
    choice that sets only a home page, saved views or recorders)."""
    lim = limits(conn, principal)
    if lim is None:
        return None
    from ..rbac import permissions_anywhere

    pages = open_pages(conn, principal) or frozenset()
    chosen = lim.choices()
    home = next((c.home for c in chosen if c is not None and c.home and c.home in pages), "")
    views = assigned_views(conn, principal)
    return {
        "open": None if all(c is None or c.mode == "perm" for c in chosen) else sorted(pages),
        "home": home,
        "recordings": "video.playback" in permissions_anywhere(conn, principal) and bool(page_routes.catalogue().recordings & pages),
        "views": None if views is None else sorted(views),
        "sources_limited": any(c is not None and (c.rec_mode == "list" or c.all_line != FULL) for c in chosen),
    }


def _passes(conn: sqlite3.Connection, lim: Limits, rule: page_routes.Rule | None) -> bool:
    return rule is not None and (rule.common or not _chosen(conn, lim).isdisjoint(rule.pages))


def routes_open(conn: sqlite3.Connection, principal: Any, paths: Iterable[str]) -> frozenset[str]:
    """Which of these API routes (below /api/v1, read) `enforce` lets this person through. For an answer that joins two screens: what belongs
    to a screen that is closed to him is not in it, whichever page he asked from."""
    lim = limits(conn, principal)
    return frozenset(p for p in paths if lim is None or _passes(conn, lim, page_routes.rule_for(page_routes.API_PREFIX + p)))


_LOCK = threading.Lock()
_AUDITED: dict[tuple[str, str], float] = {}
AUDIT_EVERY_S = 60.0  # one audit row per person and route rule per minute: a screen left open must not flood the log


def enforce(conn: sqlite3.Connection, principal: Any, path: str, request_id: str | None = None, *, root_path: str = "", method: str = "GET") -> None:
    """The route layer (auth.shared_steps, every authenticated request): 403 `page_closed` when every page the route serves is closed to
    this person. A route without a rule is refused to a limited person: a forgotten row in page_routes.json closes, never opens."""
    lim = limits(conn, principal)
    if lim is None:
        return
    rule = page_routes.rule_for(path, root_path, method)
    if _passes(conn, lim, rule):
        return
    pages = list(rule.pages) if rule is not None else []
    key = (str(principal.user_id), pages[0] if pages else path[:120])
    now = time.monotonic()
    with _LOCK:
        fresh = now - _AUDITED.get(key, -AUDIT_EVERY_S) >= AUDIT_EVERY_S
        if fresh:
            if len(_AUDITED) > 4096:
                _AUDITED.clear()
            _AUDITED[key] = now
    if fresh:
        from ..audit import audit

        audit(conn, actor=principal, action="page_access.refused", decision="denied", resource_type="route", resource_id=path[:200],
              reason="page_closed" if pages else "page_unmapped", request_id=request_id, details={"pages": pages[:10]})
    raise ApiError(403, "page_closed", t("page_access.page_closed"), details={"pages": pages})


def _reset_for_tests() -> None:
    with _LOCK:
        _AUDITED.clear()


from ..test_reset import register_reset  # noqa: E402 - imports nothing from the package

register_reset(__name__, ("_AUDITED",), _reset_for_tests)
