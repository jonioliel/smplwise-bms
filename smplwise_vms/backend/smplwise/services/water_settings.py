"""CR-WATER78: the water settings (`water.*` keys in the main `settings` table) - their own registry (never mixed into the
electricity `energy.*` registry), with the permission that may edit each key. The spec shape and the value checks are the
electricity module's (energy_settings.SettingSpec / validate_spec).

Owner decisions 2026-10-23: the module switch `water.enabled` is OFF by default (system.configure); retention and the switch are
system.configure, the not-reporting threshold water.manage, the backup choice backup.manage."""
from __future__ import annotations

import sqlite3
from typing import Any

from ..db import get_setting
from ..errors import ApiError
from . import energy_settings as es
from ..error_text import tpl

VIEW, ACK, MANAGE, CONFIGURE, BACKUP = "water.view", "water.ack", "water.manage", "system.configure", "backup.manage"
ENABLED = "water.enabled"
ALERT_LOG_RETENTION = "water.alert_log_retention_days"
HOLD_CLIMB = "water.auto_bill_hold_climb"
HOLD_PART = "water.auto_bill_hold_part_measured"
HOLD_CATCH_UP, TELL_CATCH_UP = "water.auto_bill_hold_catch_up", "water.bill_tell_catch_up"
TELL_SILENT = "water.bill_tell_silent_meter"

SPECS: dict[str, es.SettingSpec] = {s.key: s for s in (
    es.SettingSpec(ENABLED, False, "bool", CONFIGURE, read_permission=VIEW, label_he="מודול מוני מים"),
    es.SettingSpec("water.raw_retention_days", 90, "int", CONFIGURE, 7, 366, read_permission=VIEW, label_he="נתונים גולמיים (ימים)"),
    es.SettingSpec("water.interval_retention_months", 26, "int", CONFIGURE, 3, 120, read_permission=VIEW, label_he="נתוני רבע שעה (חודשים)"),
    es.SettingSpec("water.daily_retention_years", 7, "int", CONFIGURE, 1, 15, read_permission=VIEW, label_he="סיכומים יומיים (שנים)"),
    es.SettingSpec("water.stale_after_minutes", 120, "int", MANAGE, 15, 1440, read_permission=VIEW, label_he="מונה לא מדווח אחרי (דקות)"),
    es.SettingSpec("water.include_history_in_backup", False, "bool", BACKUP, read_permission=VIEW, label_he="לכלול את נתוני מוני המים בגיבוי"),
    # slice 2 (owner Q7): the home KPI tile "מים · דליפה חשודה" - shown only while a leak is open; this key can switch it off altogether
    es.SettingSpec("water.home_kpi", True, "bool", MANAGE, read_permission=VIEW, label_he="אריח דליפה במסך הבית"),
    # UTIL-FOLLOWUPS-2580 (review CU2-27 b): the alert log is kept this long after a row CLOSED (an open row is never removed); the
    # settings table travels in the project backup, so the choice is restored with it
    es.SettingSpec(ALERT_LOG_RETENTION, 730, "int", CONFIGURE, 30, 3650, read_permission=VIEW, label_he="יומן התראות המים (ימים)"),
    # WATER-CLIMB-WARN-2810 (owner, 24.12): an automatic bill whose doubtful climbs are more than a tenth of it stays a draft; off: it is issued, and says so
    es.SettingSpec(HOLD_CLIMB, True, "bool", MANAGE, read_permission=VIEW, label_he="חשבון אוטומטי עם עלייה פתאומית של מונה נשאר טיוטה"),
    # WATER-PART-MEASURED-HOLD-2830 (owner, 25.12): the same for a meter that was measured for a part of the period (services/bill_part_measured.py)
    es.SettingSpec(HOLD_PART, True, "bool", MANAGE, read_permission=VIEW, label_he="חשבון אוטומטי שמונה בו נמדד רק בחלק מהתקופה נשאר טיוטה"),
    # METER-CATCH-UP-HOLD-2820 (owner, 25.12): a bill with a completion is issued as any other, with a note for the customer (services/bill_catch_up.py)
    es.SettingSpec(HOLD_CATCH_UP, False, "bool", MANAGE, read_permission=VIEW, label_he="חשבון עם השלמה של מונה מחכה לעובד"),
    es.SettingSpec(TELL_CATCH_UP, True, "bool", MANAGE, read_permission=VIEW, label_he="הערה על השלמה של מונה מופיעה בחשבון של הלקוח"),
    # BILL-SUBTRACTED-SILENT-2820: the bill may be too high because a meter that it subtracts did not report; the office alone is told
    es.SettingSpec(TELL_SILENT, False, "bool", MANAGE, read_permission=VIEW, label_he="הערה על מונה מוחסר שלא דיווח מופיעה בחשבון של הלקוח"),
)}


def value(conn: sqlite3.Connection, key: str) -> Any:
    return es._decode(SPECS[key], get_setting(conn, key))


def values(conn: sqlite3.Connection) -> dict[str, Any]:
    return {k: es._decode(s, get_setting(conn, k)) for k, s in SPECS.items()}


def enabled(conn: sqlite3.Connection) -> bool:
    """The module switch; False before the migration or when never set (owner standing rule: new modules start OFF)."""
    try:
        return bool(value(conn, ENABLED))
    except sqlite3.Error:
        return False


def validate(key: str, raw: Any) -> str:
    spec = SPECS.get(key)
    if spec is None:
        raise ApiError(422, "validation", tpl("הגדרה לא מוכרת: {key}", key=key), details={"fields": [key], "message_en": f"Unknown setting: {key}"})
    return es.validate_spec(spec, key, raw)


store = es.store  # CR-BE-TWINS-2440 (review 04:F20): the same loop over `set_setting`


def ranges() -> dict[str, dict[str, Any]]:
    return {k: {"min": s.minimum, "max": s.maximum, "kind": s.kind, "label_he": s.label_he, "permission": s.permission} for k, s in SPECS.items()}
