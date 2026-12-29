"""ARX-SYSTEM-ADMIN-2860 (owner, 2026-12-29): the ONE list of what is done from inside the building only, and what of it an Arx system
administrator may do from outside.

An Arx-only user has no other way in than the remote channel, so an action that is refused there is one he can never do. The owner opened
most of them for a system administrator among these users; the system's own keys stay closed. Moving an action is changing its `open`
here, in one line: the remote channel (`prefixes`, a whole route) and the routes that refuse by themselves (`refuses`) read this list.

Nobody else changes: a person of the home system who works from outside is refused as before (he can come from inside), and so is every
other Arx user, and a session that did not show the second factor. tests/test_inside_only_2860.py tries every action, both ways."""
from __future__ import annotations

import sqlite3
from dataclasses import dataclass
from typing import Any

API = "/api/v1"


@dataclass(frozen=True)
class Action:
    key: str
    open: bool  # may an Arx system administrator do it from outside
    why: str
    prefixes: tuple[str, ...] = ()  # the routes the remote channel refuses before anybody is identified; () = the route asks `refuses`


CLOSED = (
    Action("home_bridge", False, "calls of a machine on the internal network, with no person behind them", ("/ha/bridge/ping", "/ha/bridge/directory")),
    Action("stored_secrets", False, "the passwords and keys kept in the system", ("/system/secrets",)),
    Action("recorder_push_key", False, "a recorder's own key for the alarms it sends, shown inside its connection page"),
    Action("service_identity", False, "the user of the home system that acts for Arx users", ("/identity/service-identity",)),
    Action("service_identity_extended", False, "what the service user may do for Arx users"),
    Action("bridge_key", False, "the key between Arx and the home system", ("/system/bridge-key",)),
    Action("wiskey_pairing", False, "its answer carries the key between Arx and WisKey", ("/system/wiskey-pairing",)),
    Action("home_system_area", False, "which area a device belongs to is written in the home system, and its connector takes that from its own users only"),
    Action("backup_key", False, "the key that opens every backup copy: export and import"),
    Action("calendar_document", False, "an address without a signed-in person; it has its own switch, feed by feed", ("/calendar/feed",)),
    Action("door_test", False, "opens a real door; doors come in their own version, after a test on a real one"),
    Action("factor_reset_from_anywhere", False, "the administrator's own choice that sign-in methods are reset from inside only"),
    Action("system_admin_target", False, "who is a system administrator, and a system administrator's links, sign-in methods, role, blocks, details, disabling and removal"),
)
OPEN = (
    Action("recorder_connection", True, "the address and password of a recorder (the password is written, never shown)", ("/nvr/connection", "/nvr/vendors", "/recorders")),
    Action("encoding_batches", True, "an encoding change of many cameras, and its undo", ("/nvr/encoding-batches",)),
    Action("privacy_masks", True, "privacy masks", ("/nvr/privacy-masks",)),
    Action("restart", True, "restarting the system", ("/system/restart",)),
    Action("video_services", True, "which video service is used", ("/system/video-services",)),
    Action("music_server", True, "the music server's connection (the token is written, never shown)", ("/multimedia/admin/ma-connection",)),
    Action("cast_settings", True, "the screens that show cameras", ("/multimedia/cast/config", "/multimedia/cast/origin", "/multimedia/cast/screens", "/multimedia/cast/test")),
    Action("tickets_address_test", True, "the test of the handlers' page address", ("/tickets/address/probe",)),
    Action("tickets_address", True, "the public address of the handlers' page"),
    Action("tickets_links_reset", True, "ends every live link of the tickets", ("/tickets/key/rotate",)),
    Action("whatsapp_test", True, "a test message to a typed number", ("/messaging/whatsapp/test",)),
    Action("arx_sign_in_settings", True, "the public address of Arx, and its passkeys"),
    Action("arx_users_purge", True, "deleting the details of old Arx users by itself"),
    Action("backup_targets", True, "where the backup copies go: add, change, test, another account"),
    Action("app_sign_in", True, "the saved sign-in of the phone app"),
    Action("partner_api", True, "the interface for partners"),
    Action("calendar_document_switch", True, "whether a calendar's address answers from outside"),
    Action("admin_target", True, "Arx users with a managing role that is not system administrator: create, role, link, removal"),
)
ACTIONS: dict[str, Action] = {a.key: a for a in (*CLOSED, *OPEN)}
PREFIXES: dict[str, Action] = {API + p: a for a in ACTIONS.values() for p in a.prefixes}


def of_route(rest: str) -> Action | None:
    """The action whose routes `rest` (a path without the remote prefix) belongs to."""
    return next((a for p, a in PREFIXES.items() if rest == p or rest.startswith(p + "/")), None)


def is_arx_admin(conn: sqlite3.Connection, principal: Any) -> bool:
    """A system administrator among the Arx-only users, in a session that showed the second factor."""
    from .rbac import is_system_admin

    return principal.source == "local" and bool(principal.factor_ok) and is_system_admin(conn, principal.user_id)


def refuses(request: Any, conn: sqlite3.Connection, principal: Any, key: str) -> bool:
    """Does this request come from outside, by somebody who may not do the action from there. The caller audits and answers in its own words."""
    from .remote_channel import is_remote

    return is_remote(request) and not (ACTIONS[key].open and is_arx_admin(conn, principal))


def outside_actions(conn: sqlite3.Connection, principal: Any) -> list[str]:
    return [a.key for a in OPEN] if is_arx_admin(conn, principal) else []


def refuse_area(conn: sqlite3.Connection, principal: Any, *, action: str, resource_type: str, resource_id: str, request_id: str | None) -> None:
    """Giving a device an area: closed to every Arx user, wherever he is, because the connector of the home system refuses it for them. Said
    here in plain words, before anything is sent."""
    from .audit import audit
    from .errors import ApiError

    if principal.source != "local" or ACTIONS["home_system_area"].open:
        return
    audit(conn, actor=principal, action=action, decision="denied", resource_type=resource_type, resource_id=resource_id, reason="area_home_system_only",
          request_id=request_id)
    raise ApiError(403, "area_home_system_only", "שיוך של התקן לאזור נעשה רק על ידי משתמש של מערכת הבית.")


def target_key(conn: sqlite3.Connection, user_id: str | None, role_id: str | None = None) -> str:
    """Which of the two user actions it is: about a system administrator (the user now, or the role he is given), or about another manager."""
    from .services import arx_admins

    return "system_admin_target" if role_id == arx_admins.ROLE or (user_id and is_system(conn, user_id)) else "admin_target"


def is_system(conn: sqlite3.Connection, user_id: str) -> bool:
    """Is this person a system administrator now, an Arx-only user or a person of the home system. A block on him changes nothing here: he is
    one again when it ends."""
    from .rbac import is_system_admin
    from .services import arx_admins

    return is_system_admin(conn, user_id) or arx_admins.appointed_binding(conn, user_id) is not None or has_the_role(conn, user_id)


def refuses_about(request: Any, conn: sqlite3.Connection, principal: Any, user_id: str) -> bool:
    """What is done to a person's sign-in or account (disable, delete, links, sign-in methods), when that person is a system administrator:
    from outside nobody does it, whoever asks. Changing a password that exists is `refuses_password`."""
    return is_system(conn, user_id) and refuses(request, conn, principal, "system_admin_target")


def refuse_about(conn: sqlite3.Connection, principal: Any, request: Any, user_id: str | None, action: str) -> None:
    """`refuses_about`, audited and answered with the reason. What a person changes about himself is not here."""
    from .audit import audit
    from .errors import ApiError
    from .i18n import t
    from .services import rbac_admin_text  # noqa: F401 - registers `rbac.*`

    if not user_id or user_id == principal.user_id or not refuses_about(request, conn, principal, user_id):
        return
    audit(conn, actor=principal, action=action, decision="denied", resource_type="user", resource_id=user_id, reason="system_admin_inside_only")
    raise ApiError(403, "system_admin_inside_only", t("rbac.system_admin_inside_only"))


def refuses_password(request: Any, conn: sqlite3.Connection, principal: Any, user_id: str) -> bool:
    """The password of a system administrator who has no sign-in method besides it. Then the password alone would be the way in, and whoever
    signs in with it connects a method of his own; so it is changed from inside, the first one as well."""
    from .services import local_identity as li

    return refuses_about(request, conn, principal, user_id) and not li.has_factor(conn, user_id)


def is_manager(conn: sqlite3.Connection, user_id: str) -> bool:
    """Does this Arx user have a managing role now, by the role itself: a choice of pages or an end date to come takes nothing away here."""
    from .rbac import _active_bindings
    from .services import local_identity as li

    return any(b["effect"] == "allow" and li.role_is_admin(conn, b["role_id"]) for b in _active_bindings(conn, li._internal(user_id)))


def refuse_change(conn: sqlite3.Connection, principal: Any, request: Any, *, subject: str, role_id: str, action: str, resource_type: str, resource_id: str) -> None:
    """A change that begins or ends a managing role of an Arx user (`subject`), or ends the system administrator role of anybody. From outside
    it is `admin_target` / `system_admin_target`; the refusal is audited and looks like a route that does not exist."""
    from .audit import audit
    from .errors import ApiError
    from .rbac import LOCAL_ID_PREFIX
    from .services import arx_admins

    if subject.startswith(LOCAL_ID_PREFIX):
        key = target_key(conn, subject, role_id)
    elif role_id == arx_admins.ROLE:
        key = "system_admin_target"
    else:
        return
    if request is not None and not refuses(request, conn, principal, key):
        return
    audit(conn, actor=principal, action=action, decision="denied", resource_type=resource_type, resource_id=resource_id, reason="local_admin_target_remote",
          details={"role_id": role_id})
    raise ApiError(404, "not_found", "Not found")


def has_the_role(conn: sqlite3.Connection, user_id: str) -> bool:
    """Is this person a system administrator, or would be one without the blocks on him."""
    from .rbac import INSTALLATION, _active_bindings
    from .services import arx_admins
    from .services import local_identity as li

    return any(b["role_id"] == arx_admins.ROLE and b["effect"] == "allow" and (b["scope_type"], b["scope_id"]) == INSTALLATION for b in _active_bindings(conn, li._internal(user_id)))


def refuse_block(conn: sqlite3.Connection, principal: Any, request: Any, *, kind: str, subject: str, role_id: str, action: str, resource_type: str, resource_id: str) -> None:
    """A block (a `deny` entry) of any role, at any place, on a system administrator or on a group he is in: set, ended, or changed with its
    role. It decides what he can still do, so it is `system_admin_target`: from inside only. Refused as in `refuse_change`."""
    from .audit import audit
    from .errors import ApiError

    if request is not None and not refuses(request, conn, principal, "system_admin_target"):
        return
    people = [subject] if kind == "user" else [r[0] for r in conn.execute("SELECT user_id FROM group_members WHERE group_id = ?", (subject,)).fetchall()]
    if not any(is_system(conn, uid) for uid in people):
        return
    audit(conn, actor=principal, action=action, decision="denied", resource_type=resource_type, resource_id=resource_id, reason="local_admin_target_remote",
          details={"role_id": role_id, "effect": "deny"})
    raise ApiError(404, "not_found", "Not found")


def admits(settings: Any, scope: dict[str, Any], rest: str) -> bool:
    """The remote channel, for a route it refuses before anybody is identified: an open action, and the browser's own live session is an Arx
    system administrator's. Only the product's session cookie counts. Any doubt is a refusal, with the answer of a route that does not exist."""
    action = of_route(rest)
    if action is None or not action.open or scope.get("type") != "http":
        return False
    from starlette.requests import HTTPConnection

    from .services import app_session
    from .services import ha_user_auth as hua
    from .services import local_identity as li

    db = getattr(getattr(scope.get("app"), "state", None), "db", None)
    if db is None:
        return False
    conn_like = HTTPConnection(scope)
    cookie = hua.session_id_of(settings, conn_like) or ""
    try:
        if cookie.startswith(li.COOKIE_PREFIX):
            s = li.resolve(db, settings, conn_like, cookie, rotate=False)
        elif cookie.startswith(app_session.COOKIE_PREFIX):
            s = app_session.resolve(db, conn_like, cookie)
        else:
            return False
        if s is None or s.gate or getattr(s, "support", False):
            return False
        with db.connection(mode="read", label="inside only") as conn:
            return is_arx_admin(conn, s.principal)
    except Exception:  # noqa: BLE001 - fail closed
        return False
