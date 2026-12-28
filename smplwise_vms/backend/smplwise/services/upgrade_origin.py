"""UPGRADE-NOTICE-2850: which release the permissions of this installation come from, for the notices to the administrators after an upgrade
(services/place_deny_notice and services/area_rule_notice count from it; services/page_access_alarm only has to be asked again). It is kept before the version of this start is written, because a start may be cut between
the migrations and the notices, and the next one finds every migration applied."""
from __future__ import annotations

import logging
import sqlite3

from ..db import get_setting, set_setting
from . import area_rule_notice, page_access_alarm, place_deny_notice

log = logging.getLogger("smplwise.upgrade_origin")

FROM = "access.upgraded_from"  # settings: OLDER or LATER; read while a notice was not given yet
OLDER, LATER = "before-2820", "2820"
FIRST_2820 = (2, 82, 0)
FIRST_OF_2830 = 276  # the first migration of 2.83, the first release with the notices
BY_DEVICES = (place_deny_notice, area_rule_notice)
NOTICES = (*BY_DEVICES, page_access_alarm)


def wanted(conn: sqlite3.Connection) -> bool:
    """A notice was not given yet, and no start that was cut kept the answer."""
    return get_setting(conn, FROM) is None and not all(get_setting(conn, n.TOLD) for n in NOTICES)


def remember(conn: sqlite3.Connection) -> None:
    """Before the version of this start is written."""
    from .app_download import version_key

    ran = version_key(get_setting(conn, "app.version"))
    set_setting(conn, FROM, OLDER if ran is not None and ran < FIRST_2820 else LATER)


def older(conn: sqlite3.Connection, applied: list[int] | None) -> bool:
    """The permissions come from a release before 2.82."""
    return place_deny_notice.FIRST_OF_2820 in (applied or []) or get_setting(conn, FROM) == OLDER


def restored(conn: sqlite3.Connection, schema: int, *, dev_mode: bool = False) -> None:
    """A backup brought the people and their permissions: data of a release before the notices is an upgrade, and an installation that had nobody to
    tell about tells now; what was said here is not said again. By the schema of the data, because the copy that is made before an upgrade carries the
    name of the new release. Two of them count by the devices of the home system; without any the next start tells them. Never fails the restore."""
    if schema >= FIRST_OF_2830:
        return
    unsaid = [n for n in NOTICES if not conn.execute("SELECT 1 FROM notifications WHERE source = ? LIMIT 1", (n.SOURCE,)).fetchone()]
    if not unsaid:
        return
    conn.executemany("DELETE FROM settings WHERE key = ?", [(n.TOLD,) for n in unsaid])
    set_setting(conn, FROM, OLDER if schema < place_deny_notice.FIRST_OF_2820 else LATER)
    devices = conn.execute("SELECT 1 FROM ha_entities WHERE removed_at IS NULL AND disabled = 0 LIMIT 1").fetchone()
    conn.execute("SAVEPOINT upgrade_notices")
    try:
        page_access_alarm.tell_after_upgrade(conn)
        for n in BY_DEVICES if devices else ():
            n.tell_after_upgrade(conn, older(conn, None), dev_mode=dev_mode)
    except Exception:  # noqa: BLE001 - the next start tries again
        log.exception("could not tell the administrators after the restore")
        conn.execute("ROLLBACK TO upgrade_notices")
    finally:
        conn.execute("RELEASE upgrade_notices")
