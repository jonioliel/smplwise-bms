"""ALARM-PAGES-2830: the setting of what closing the two alarm pages to a person takes away (the rule: services/page_access.Choice.withdrawn), and
the one notice to the administrators after the upgrade, because it also holds for a choice that was saved before."""
from __future__ import annotations

import sqlite3
from dataclasses import replace
from typing import Any

from ..audit import audit
from ..db import bump_permission_revision, get_setting, set_setting
from ..rbac import INSTALLATION, Principal, permissions_anywhere
from . import page_access as pa
from . import page_access_admin, rbac_admin

TOLD = "page_access.alarm_told"  # settings: the administrators were told after the upgrade, or there was nothing to tell
SOURCE = "access.alarm_pages"


def set_rule(conn: sqlite3.Connection, settings: Any, actor: Principal, mode: str, request_id: str | None) -> None:
    was = pa.alarm_rule(conn)
    set_setting(conn, pa.ALARM_KEY, mode)
    audit(conn, actor=actor, action="security.alarm_pages", decision="allowed", resource_type=INSTALLATION[0], resource_id=INSTALLATION[1], request_id=request_id,
          details={"mode": mode, "was": was})
    if mode != was:
        bump_permission_revision(conn)
        rbac_admin._terminate(conn, settings, _shut(conn))


def _shut(conn: sqlite3.Connection) -> set[str]:
    """Everybody with a choice, his own or of a role, in which both pages are closed."""
    return {u for (kind, sid), c in pa.all_choices(conn).items() if c.alarm_shut for u in page_access_admin.affected(conn, kind, sid)}


def people(conn: sqlite3.Connection) -> set[str]:
    """Those the rule takes something from that the older way left them."""
    from .notify_visibility import principals_of

    return {uid for uid, p in principals_of(conn, sorted(_shut(conn))).items()
            if pa.ALARM_PERMISSIONS & (set(permissions_anywhere(conn, replace(p, alerts=True))) - set(permissions_anywhere(conn, p)))}


def tell_after_upgrade(conn: sqlite3.Connection) -> int:
    """Once in an installation. The notice is kept long after the details of a person were deleted, so it says how many, never who."""
    from . import notify

    if get_setting(conn, TOLD):
        return 0
    n = len(people(conn))
    if n:
        notify.emit(conn, notify.Signal(SOURCE, "system", "alarm_pages", params={"number": n}, link="#/system/access"))
    set_setting(conn, TOLD, "1")
    return n
