"""MAIL-BY-PERSON-2800: a critical notification that no address of the outgoing mail may get.

It is mailed to nobody who may not see it, but it does not disappear either: the delivery log has a row without an address (`no_mail_address`), and the
health report an orange line (services/health_report.critical_mail_check) - for a week, or until one of the addresses would get such a
notification. A personal notification (somebody's own sign-in or job) is never mailed and is not counted."""
from __future__ import annotations

import datetime as dt
import logging
import sqlite3
from collections.abc import Collection, Iterable
from pathlib import Path
from typing import Any

from ..db import new_id
from . import notify, notify_mail_people, notify_policy
from .timeutil import iso_utc

log = logging.getLogger("smplwise.notify")

REASON = "no_mail_address"
DAYS = 7
_LOOKED_AT = 50  # the newest ones; the line says how many of them


def matters(n: dict[str, Any], mode: str = "new") -> bool:
    from .notify_email import PERSONAL_KINDS

    return n.get("severity") == "critical" and n.get("subject_kind") not in PERSONAL_KINDS and mode != "resolved"


def _suits(conn: sqlite3.Connection, cfg: Any, n: dict[str, Any], recipients: Collection[str]) -> bool:
    """One of the addresses may get the notification, when these are the people it is for."""
    from .notify_email import audience_ok

    people = notify_mail_people.of(conn, cfg.recipients) if cfg.by_person else {}
    return audience_ok(conn, n, list(recipients)) and any(notify_mail_people.as_read(conn, n, people.get(a), recipients) is not None for a in cfg.recipients)


def tell(db: Any, nids: Iterable[str]) -> None:
    """The mails of these notifications were refused while they waited: a critical one that is closed to all the addresses by now gets its row."""
    try:
        with db.connection(label="notify.email.unsent") as conn:
            _tell(conn, Path(db.path).parent, nids)
    except Exception:  # noqa: BLE001 - the row is a courtesy: the mails that are still to go out are not stopped by it
        log.exception("could not note a critical notification that no address may get")


def _tell(conn: sqlite3.Connection, data_dir: Path, nids: Iterable[str]) -> None:
    from .notify_email import load_config

    cfg = load_config(conn, data_dir)
    for nid in dict.fromkeys(nids) if cfg is not None else ():
        row = conn.execute("SELECT * FROM notifications WHERE id = ? AND severity = 'critical' AND state != 'resolved'", (nid,)).fetchone()
        n = notify._row_note(row) if row is not None else {}
        if not matters(n) or _suits(conn, cfg, n, [r[0] for r in conn.execute("SELECT user_id FROM notification_recipients WHERE notification_id = ?", (nid,))]):
            continue
        conn.execute("""INSERT INTO notification_deliveries(id, notification_id, user_id, channel, target_ref, status, reason, attempt, mode, created_at)
                        SELECT ?, ?, NULL, 'email', '', 'skipped', ?, 0, 'new', ? WHERE NOT EXISTS (SELECT 1 FROM notification_deliveries
                        WHERE notification_id = ? AND channel = 'email' AND (status != 'skipped' OR reason = ?))""",
                     (new_id(), nid, REASON, iso_utc(notify.now_utc()), nid, REASON))


def count(conn: sqlite3.Connection) -> int:
    """How many critical notifications of the last week were mailed to nobody, and would not be today either."""
    from .notify_email import load_config

    rows = conn.execute("""SELECT * FROM notifications WHERE id IN (SELECT notification_id FROM notification_deliveries
                           WHERE created_at >= ? AND channel = 'email' AND status = 'skipped' AND reason = ?) ORDER BY created_at DESC LIMIT ?""",
                        (iso_utc(notify.now_utc() - dt.timedelta(days=DAYS)), REASON, _LOOKED_AT)).fetchall()
    cfg = load_config(conn) if rows else None
    return 0 if cfg is None else sum(_still(conn, cfg, notify._row_note(r)) for r in rows)


def _still(conn: sqlite3.Connection, cfg: Any, n: dict[str, Any]) -> bool:
    policy = notify_policy.get_policy(conn, n["source"])
    if policy is None or not policy["enabled"] or not policy["channels"]["email"]:  # nobody wants it by mail any more
        return False
    return not _suits(conn, cfg, n, notify.recipients_for(conn, policy, n))
