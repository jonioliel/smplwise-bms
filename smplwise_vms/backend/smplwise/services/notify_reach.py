"""ALERTS-REACH-2820: a critical notification that reached nobody says so.

A person without a registered device used to leave no trace in the delivery log, and neither did a notification without recipients: the danger was in the
inbox, and nobody knew that nobody had been told. Now the log has one row without a person (`inbox / skipped / no_reach`), and the health report an orange
line for a week, or until somebody has seen the notification.

What an administrator chose is not counted: a source that goes to the inbox only, quiet hours that hold critical ones too, a snooze or a mute."""
from __future__ import annotations

import datetime as dt
import sqlite3
from collections.abc import Iterable, Mapping
from typing import Any

from .timeutil import iso_utc

CHOSEN = frozenset({"quiet_hours", "quiet_window", "snoozed", "muted", "dnd", "rate_limited", "deduped"})  # a person or a rule decided: it is not a fault
DAYS = 7
WAIT_MIN = 10  # the attempts and the first two escalation steps come first
MOST = 100


def nobody(n: Mapping[str, Any], users: Iterable[str], channels: Mapping[str, Any], targets: Iterable[Any]) -> bool:
    """No channel has anybody to bring this critical notification to."""
    if n.get("severity") != "critical" or any(t.status == "queued" or t.reason in CHOSEN for t in targets):
        return False
    return any(on for name, on in channels.items() if name != "inbox") or not list(users)


def count(conn: sqlite3.Connection) -> int:
    """How many critical notifications of the last week went to nobody (or failed for everybody) and were not seen since."""
    from . import notify

    now = notify.now_utc()
    return int(conn.execute("""SELECT COUNT(*) FROM (SELECT 1 FROM notifications n WHERE n.severity = 'critical' AND n.created_at >= ? AND n.created_at <= ? AND n.acked_by IS NULL
                 AND EXISTS (SELECT 1 FROM notification_deliveries d WHERE d.notification_id = n.id AND ((d.channel = 'inbox' AND d.reason = 'no_reach') OR d.status IN ('failed', 'gone')))
                 AND NOT EXISTS (SELECT 1 FROM notification_deliveries d WHERE d.notification_id = n.id AND (d.status IN ('sent', 'queued') OR d.reason = 'unknown_outcome'))
                 AND NOT EXISTS (SELECT 1 FROM notification_recipients r WHERE r.notification_id = n.id AND r.read_at IS NOT NULL) LIMIT ?)""",
                             (iso_utc(now - dt.timedelta(days=DAYS)), iso_utc(now - dt.timedelta(minutes=WAIT_MIN)), MOST)).fetchone()[0])
