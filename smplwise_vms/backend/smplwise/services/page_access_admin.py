"""PAGE-ACCESS-2770: reading and changing the page and recorder choice of a user or a role (routers/page_access.py). The rule itself is
services/page_access.py; here are the document the editor shows, the validation of what it sends, the write, and the "add permission"
button. The router keeps who may call it."""
from __future__ import annotations

import json
import sqlite3
from typing import Any

from ..audit import audit
from ..db import bump_permission_revision, new_id, now_iso, permission_revision
from ..errors import ApiError, field_error
from ..i18n import t
from ..rbac import (
    INSTALLATION, ROLES, STATION, STATION_PERMISSIONS, Principal, _active_bindings, all_roles, effective_permissions, is_system_admin,
    permissions_anywhere, role_name, role_permissions, scope_name,
)
from . import access_custom_roles_store as roles_store
from . import page_access as pa
from . import page_routes, rbac_admin
from .access import camera_scope

VIEWS_MAX = 100
_FULL_LINE = {r: True for r in pa.RIGHTS}


# ---------------------------------------------------------------- the subject

def subject_exists(conn: sqlite3.Connection, kind: str, sid: str) -> bool:
    return rbac_admin.user_known(conn, sid) if kind == "user" else sid in all_roles(conn)


def is_admin_subject(conn: sqlite3.Connection, kind: str, sid: str) -> bool:
    """A subject no choice can limit: a system administrator, and the role that makes one."""
    return is_system_admin(conn, sid) if kind == "user" else sid == "system_admin"


def affected(conn: sqlite3.Connection, kind: str, sid: str) -> set[str]:
    return {sid} if kind == "user" else {u["id"] for u in rbac_admin._role_impact(conn, sid, [])["users"]}


def _line(rights: frozenset[str]) -> dict[str, bool]:
    return {r: r in rights for r in pa.RIGHTS}


def _sources(conn: sqlite3.Connection) -> list[sqlite3.Row]:
    """The recorders a choice can name, in the order of the recorder list (a removed one is left out); the cameras without a recorder
    stand on the last line whether or not there is one yet - a camera added later belongs to it."""
    return conn.execute("SELECT id, name, model FROM recorders WHERE removed_at IS NULL AND id <> ? ORDER BY sort_order, created_at, id", (pa.STANDALONE,)).fetchall()


def source_ids(conn: sqlite3.Connection) -> list[str]:
    return [r["id"] for r in _sources(conn)] + [pa.OTHER]


def _views(conn: sqlite3.Connection, assigned: tuple[str, ...]) -> list[dict[str, Any]]:
    """The views an administrator can assign: every shared one, and those assigned already (a personal view assigned by its owner)."""
    marks = ",".join("?" * len(assigned)) or "NULL"
    rows = conn.execute(f"SELECT id, name, cameras_json, shared FROM saved_views WHERE deleted_at IS NULL AND (shared = 1 OR id IN ({marks})) "
                        "ORDER BY shared DESC, name COLLATE NOCASE", list(assigned)).fetchall()
    return [{"id": r["id"], "name": r["name"], "cameras": len(json.loads(r["cameras_json"] or "[]")), "shared": bool(r["shared"])} for r in rows]


def document(conn: sqlite3.Connection, actor: Principal, kind: str, sid: str) -> dict[str, Any]:
    """`GET /access/page-access/{kind}/{id}`: the choice, what it is judged against, and what the editor offers."""
    row = pa.row(conn, kind, sid)
    choice = pa._choice(row) if row is not None else None
    admin = is_admin_subject(conn, kind, sid)
    cat = page_routes.catalogue()
    ids = source_ids(conn)
    counts = {r["recorder_id"]: r["n"] for r in conn.execute("SELECT recorder_id, COUNT(*) AS n FROM cameras GROUP BY recorder_id").fetchall()}
    cameras = {pa.source_id(k): v for k, v in counts.items()}
    if kind == "user":
        who = rbac_admin._principal_of(conn, sid)
        anywhere = permissions_anywhere(conn, who, limited=False)
        installation = effective_permissions(conn, who, INSTALLATION, limited=False)
        reach = camera_scope(conn, who, "video.live", limited=False)
        place = {pa.source_id(r["recorder_id"]): 0 for r in conn.execute("SELECT DISTINCT recorder_id FROM cameras").fetchall()}
        for r in conn.execute("SELECT id, recorder_id FROM cameras").fetchall():
            if reach.allows(r["id"]):
                place[pa.source_id(r["recorder_id"])] += 1
        bindings = [b for b in _active_bindings(conn, who) if b["effect"] != "deny"]
        with_choice = {r[0] for r in conn.execute("SELECT subject_id FROM page_access WHERE subject_kind = 'role'").fetchall()}
        roles = [{"id": b["role_id"], "name": role_name(conn, b["role_id"]), "scope_name": scope_name(conn, b["scope_type"], b["scope_id"]),
                  "choice": b["role_id"] in with_choice} for b in bindings]
        name = rbac_admin._subject_name(conn, "user", sid)
    else:
        anywhere = installation = sorted(role_permissions(conn, sid))
        place, roles, name = cameras, [], role_name(conn, sid)
    known_pages = set(json.loads(row["decided_pages_json"])) if row is not None else set(cat.pages)
    known_sources = set(json.loads(row["decided_recorders_json"])) if row is not None else set(ids)
    writable = not admin and can_write(conn, actor, kind, sid)
    return {
        "subject": {"kind": kind, "id": sid, "name": name, "admin": admin, "roles": roles},
        "own": row is not None,
        "access": {"mode": choice.mode if choice else "perm", "open": sorted(choice.open) if choice else [], "closed": sorted(choice.closed) if choice else [],
                   "home": choice.home if choice else "", "views": list(choice.views) if choice else []},
        "recorders": {"mode": choice.rec_mode if choice else "all", "all": _line(choice.all_line) if choice else dict(_FULL_LINE),
                      "each": {k: _line(v) for k, v in choice.each.items()} if choice else {}},
        "new_pages": sorted(set(cat.pages) - known_pages),
        "new_recorders": [i for i in ids if i not in known_sources] if choice is not None and choice.rec_mode == "list" else [],
        "permissions_any": list(anywhere), "permissions_installation": list(installation),
        "sources": [{"id": r["id"], "name": r["name"], "model": r["model"], "cameras": cameras.get(r["id"], 0), "in_place": place.get(r["id"], 0)} for r in _sources(conn)]
        + [{"id": pa.OTHER, "name": None, "model": None, "cameras": cameras.get(pa.OTHER, 0), "in_place": place.get(pa.OTHER, 0)}],
        "views": _views(conn, choice.views if choice else ()),
        "revision": int(row["revision"]) if row is not None else 0,
        "updated_at": row["updated_at"] if row is not None else None, "updated_by": rbac_admin._subject_name(conn, "user", row["updated_by"]) if row is not None else None,
        "can_edit": writable,
        "can_add_permission": writable and (kind == "user" or sid not in ROLES),
    }


def summary(conn: sqlite3.Connection) -> dict[str, Any]:
    """`GET /access/page-access`: who carries a choice - the mark on a user's card and on a role's."""
    out = []
    recordings = page_routes.catalogue().recordings
    for (kind, sid), c in sorted(pa.all_choices(conn).items()):
        if subject_exists(conn, kind, sid):
            out.append({"kind": kind, "id": sid, "mode": c.mode, "open": len(c.pages), "recordings": bool(recordings & c.pages), "views": len(c.views),
                        "recorders": c.rec_mode, "limited": not is_admin_subject(conn, kind, sid)})
    return {"subjects": out, "revision": permission_revision(conn)}


def can_write(conn: sqlite3.Connection, actor: Principal, kind: str, sid: str) -> bool:
    return (rbac_admin.full_authority(conn, actor) and pa.limits(conn, actor) is None and not (kind == "user" and sid == actor.user_id))


# ---------------------------------------------------------------- the write

def _clean(conn: sqlite3.Connection, access: dict[str, Any], recorders: dict[str, Any], current: pa.Choice | None) -> dict[str, Any]:
    """The sent choice, checked and in one canonical form; 422 names the field."""
    cat = page_routes.catalogue()

    def pages(name: str) -> list[str]:
        out = set()
        for href in access[name]:
            key = cat.canonical(href)
            if key is None:
                raise field_error(t("page_access.page_unknown"), [f"access.{name}"], extra={"page": href[:200]})
            out.add(key)
        return sorted(out)

    mode = access["mode"]
    opened, closed = pages("open"), pages("closed")
    if mode == "only" and not opened or mode == "except" and len(closed) >= len(cat.pages):
        raise field_error(t("page_access.no_page"), ["access.open"])
    is_open = (lambda h: True) if mode == "perm" else (lambda h: h in opened) if mode == "only" else (lambda h: h not in closed)
    home = cat.canonical(access["home"]) if access["home"] else ""
    if home is None or (home and not is_open(home)):
        raise field_error(t("page_access.home_closed"), ["access.home"])
    views = list(dict.fromkeys(access["views"]))
    kept = set(current.views) if current is not None else set()  # an assigned view deleted since stays named (it opens no camera)
    live = {r["id"] for r in conn.execute("SELECT id FROM saved_views WHERE deleted_at IS NULL").fetchall()}
    unknown = [v for v in views if v not in live and v not in kept]
    if unknown:
        raise field_error(t("page_access.view_unknown"), ["access.views"], extra={"view": unknown[0][:200]})
    ids = source_ids(conn)
    known = set(ids) | {r["id"] for r in conn.execute("SELECT id FROM recorders").fetchall()} | (set(current.each) if current is not None else set())
    strange = [k for k in recorders["each"] if k not in known]
    if strange:
        raise field_error(t("page_access.recorder_unknown"), ["recorders.each"], extra={"recorder": strange[0][:200]})
    each = {k: _line(pa._rights(v)) for k, v in sorted(recorders["each"].items())}
    return {"mode": mode, "open_json": json.dumps(opened), "closed_json": json.dumps(closed), "home": home, "views_json": json.dumps(views),
            "rec_mode": recorders["mode"], "rec_all_json": json.dumps(_line(pa._rights(recorders["all"]))), "rec_each_json": json.dumps(each),
            "decided_pages_json": json.dumps(sorted(cat.pages)), "decided_recorders_json": json.dumps(ids)}


def _digest(row: sqlite3.Row | dict[str, Any] | None) -> dict[str, Any] | None:
    """What the audit row keeps of a choice: the whole choice (page addresses and ids, no personal data)."""
    if row is None:
        return None
    return {"mode": row["mode"], "open": json.loads(row["open_json"]), "closed": json.loads(row["closed_json"]), "home": row["home"], "views": json.loads(row["views_json"]),
            "recorders": {"mode": row["rec_mode"], "all": json.loads(row["rec_all_json"]), "each": json.loads(row["rec_each_json"])}}


def _check_revision(row: sqlite3.Row | None, sent: int) -> None:
    current = int(row["revision"]) if row is not None else 0
    if sent != current:
        raise ApiError(409, "stale_revision", t("page_access.stale"), details={"current_revision": current, "sent_revision": sent})


def save(conn: sqlite3.Connection, settings: Any, actor: Principal, kind: str, sid: str, access: dict[str, Any], recorders: dict[str, Any], revision: int,
         request_id: str | None) -> None:
    row = pa.row(conn, kind, sid)
    _check_revision(row, revision)
    new = _clean(conn, access, recorders, pa._choice(row) if row is not None else None)
    with rbac_admin.keep_an_admin(conn):
        cols = list(new)
        conn.execute(
            f"INSERT INTO page_access(subject_kind, subject_id, {', '.join(cols)}, revision, updated_at, updated_by) VALUES (?,?,{','.join('?' * len(cols))},1,?,?) "
            f"ON CONFLICT(subject_kind, subject_id) DO UPDATE SET {', '.join(f'{c} = excluded.{c}' for c in cols)}, revision = page_access.revision + 1, "
            "updated_at = excluded.updated_at, updated_by = excluded.updated_by",
            [kind, sid, *new.values(), now_iso(), actor.user_id])
        rev = bump_permission_revision(conn)
        audit(conn, actor=actor, action="page_access.save", decision="allowed", resource_type=kind, resource_id=sid, request_id=request_id,
              details={"before": _digest(row), "after": _digest(new), "revision": rev})
    rbac_admin._terminate(conn, settings, affected(conn, kind, sid))


def clear(conn: sqlite3.Connection, settings: Any, actor: Principal, kind: str, sid: str, request_id: str | None) -> None:
    """Back to the role's choice, or to the permissions alone. The permissions the button added stay: they are an ordinary role of the
    person, listed on his card and revoked there."""
    row = pa.row(conn, kind, sid)
    if row is None:
        return
    with rbac_admin.keep_an_admin(conn):
        conn.execute("DELETE FROM page_access WHERE subject_kind = ? AND subject_id = ?", (kind, sid))
        rev = bump_permission_revision(conn)
        audit(conn, actor=actor, action="page_access.clear", decision="allowed", resource_type=kind, resource_id=sid, request_id=request_id,
              details={"before": _digest(row), "after": None, "revision": rev})
    rbac_admin._terminate(conn, settings, affected(conn, kind, sid))  # a role's choice may be the narrower one


# ---------------------------------------------------------------- "add permission"

def _missing(conn: sqlite3.Connection, kind: str, sid: str, hrefs: list[str]) -> dict[str, set[str]]:
    """What the pages lack: {"anywhere": permissions, "installation": permissions needed over the whole installation}. Only what a page asks
    to open, never the permissions of its actions."""
    cat = page_routes.catalogue()
    if kind == "user":
        who = rbac_admin._principal_of(conn, sid)
        anywhere = set(permissions_anywhere(conn, who, limited=False))
        whole = set(effective_permissions(conn, who, INSTALLATION, limited=False))
    else:
        anywhere = whole = set(role_permissions(conn, sid))
    out: dict[str, set[str]] = {"anywhere": set(), "installation": set()}
    for h in hrefs:
        p = cat.pages[h]
        out["anywhere"] |= {x for x in getattr(p, "also_needs", ()) if x not in anywhere}
        held = whole if p.installation_only else anywhere
        if p.needs and not any(x in held for x in p.needs):
            out["installation" if p.installation_only else "anywhere"].add(p.needs[0])
    out["anywhere"] -= out["installation"]
    return out


def add_permissions(conn: sqlite3.Connection, settings: Any, actor: Principal, kind: str, sid: str, pages: list[str], request: Any) -> list[str]:
    """Give the chosen pages the permissions they ask for - and nothing else: the pages must be chosen in the SAVED choice, and its mode "only
    the chosen pages" (the one mode where a page can be chosen without its permission), so nothing the new permissions would otherwise open
    opens with them. A user: a custom role of his own, bound on the places his roles are bound
    on (never wider). A custom role: added to it."""
    row = pa.row(conn, kind, sid)
    choice = pa._choice(row) if row is not None else None
    cat = page_routes.catalogue()
    hrefs = [h for h in dict.fromkeys(cat.canonical(p) for p in pages) if h]
    if choice is None or choice.mode != "only" or not hrefs or any(not choice.page_open(h) for h in hrefs):
        raise ApiError(409, "page_not_open", t("page_access.not_open"))
    if kind == "role" and sid in ROLES:
        raise ApiError(409, "builtin_role", t("page_access.builtin_role"))
    lack = _missing(conn, kind, sid, hrefs)
    perms = sorted(lack["anywhere"] | lack["installation"])
    if not perms:
        raise ApiError(409, "nothing_missing", t("page_access.nothing_missing"))
    if set(perms) & rbac_admin.SYSTEM_PERMISSIONS:
        raise ApiError(409, "system_page", t("page_access.system_page"), details={"pages": hrefs})
    if kind == "role":
        r = roles_store.live_custom_role(conn, sid)
        _write_role(conn, actor, sid, r["name_he"], r["description"], set(json.loads(r["permissions_json"])) | set(json.loads(r["sensitive_json"] or "[]")) | set(perms), 0, request)
    else:
        _give_user(conn, actor, sid, row, perms, bool(lack["installation"]), request)
    from . import revocation

    revocation.changed(affected(conn, kind, sid))
    return perms


def _split(perms: set[str]) -> tuple[list[str], list[str]]:
    sensitive = set(rbac_admin.SENSITIVE)
    return rbac_admin._validate_role_body(sorted(perms - sensitive), sorted(perms & sensitive))


def _write_role(conn: sqlite3.Connection, actor: Principal, role_id: str, name: str, text: str, perms: set[str], delegable: int, request: Any) -> None:
    plain, sens = _split(perms)
    before = role_permissions(conn, role_id)
    roles_store.update_custom_role(conn, role_id, name, text, json.dumps(plain), json.dumps(sens), delegable, actor.user_id, actor.username, now_iso())
    rev = bump_permission_revision(conn)
    audit(conn, actor=actor, action="rbac.role.update", decision="allowed", resource_type="role", resource_id=role_id, request_id=rbac_admin._rid(request),
          details={"added": sorted(perms - set(before)), "removed": [], "by": "page_access", "revision": rev})


def _give_user(conn: sqlite3.Connection, actor: Principal, uid: str, row: sqlite3.Row, perms: list[str], whole: bool, request: Any) -> None:
    who = rbac_admin._principal_of(conn, uid)
    extra = row["extra_role_id"]
    own = [b for b in _active_bindings(conn, who) if b["effect"] != "deny"]
    places = {(b["scope_type"], b["scope_id"]) for b in own if b["role_id"] != extra}
    if not places:
        raise ApiError(409, "no_place", t("page_access.no_place"))
    if INSTALLATION in places:
        places = {INSTALLATION}
    elif whole:  # never silently wider than the person's own places
        raise ApiError(409, "whole_installation_needed", t("page_access.whole_only"))
    held = set(perms)
    if extra and roles_store.live_custom_role(conn, extra) is not None:
        r = roles_store.live_custom_role(conn, extra)
        _write_role(conn, actor, extra, r["name_he"], r["description"], set(json.loads(r["permissions_json"])) | set(json.loads(r["sensitive_json"] or "[]")) | held, 0, request)
    else:
        extra = f"custom-{new_id()[:8]}"
        plain, sens = _split(held)
        base = str(t("page_access.extra_role_name", name=rbac_admin._subject_name(conn, "user", uid)))[:60]
        name = base if not roles_store.live_name_taken(conn, base) else f"{base[:51]} {extra[-8:]}"
        roles_store.insert_custom_role(conn, extra, name, str(t("page_access.extra_role_text")), json.dumps(plain), json.dumps(sens), 0, actor.user_id, actor.username, now_iso())
        rev = bump_permission_revision(conn)
        audit(conn, actor=actor, action="rbac.role.create", decision="allowed", resource_type="role", resource_id=extra, request_id=rbac_admin._rid(request),
              details={"name": name, "permissions": plain, "sensitive": sens, "delegable": False, "by": "page_access", "revision": rev})
        conn.execute("UPDATE page_access SET extra_role_id = ? WHERE subject_kind = 'user' AND subject_id = ?", (extra, uid))
    bound = {(b["scope_type"], b["scope_id"]) for b in own if b["role_id"] == extra}
    role_perms = set(role_permissions(conn, extra))
    for scope in sorted(places - bound):
        if scope[0] == STATION and role_perms - STATION_PERMISSIONS:
            continue  # a station carries door permissions only (rbac.STATION_PERMISSIONS)
        body = rbac_admin.BindingBody(subject_kind="user", subject_id=uid, role_id=extra, scope_type=scope[0], scope_id=scope[1])
        rbac_admin.validate_binding(conn, actor, body, request)
        rbac_admin.insert_binding(conn, actor, request, body, extra_audit={"by": "page_access"})

