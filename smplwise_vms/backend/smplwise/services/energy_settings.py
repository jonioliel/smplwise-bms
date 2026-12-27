"""CR-023: the electricity settings (`energy.*` keys in the main `settings` table) - one registry with validation, the
permission that may edit each key, and the storage estimate shown next to the retention values.

Owner decision D4 (2026-10-04): raw 90 days, quarter-hour 26 months, bills and files 7 years, all editable in Settings.
Owner round 3: daily totals are kept as long as bills (`energy.bill_retention_years`) so the bill's history chart (previous
periods, same period last year) survives raw / quarter-hour retention.

Other electricity modules add their keys with `register(SettingSpec(...))` at import time (contract section 5). A key with
`own_route` (billing: `energy.billing`, a structured document with its own revision and validation behind
`/energy/billing-settings`) is registered here so the registry knows every `energy.*` key, its default and its permissions,
but the generic GET/PATCH `/energy/settings` neither shows nor accepts it."""
from __future__ import annotations

import json
import sqlite3
from dataclasses import dataclass
from typing import Any

from ..db import get_setting, set_setting
from ..errors import ApiError
from ..error_text import tpl

VIEW, BILLS, MANAGE, CONFIGURE, BACKUP = "energy.view", "energy.bills", "energy.manage", "system.configure", "backup.manage"


@dataclass(frozen=True)
class SettingSpec:
    key: str
    default: Any
    kind: str                     # int | bool | enum | text | json
    permission: str               # who may change it
    minimum: int | None = None
    maximum: int | None = None
    choices: tuple[str, ...] = ()
    max_length: int = 2000
    read_permission: str = VIEW   # who may read it (money-related keys of the billing branch: energy.bills)
    label_he: str = ""
    own_route: str | None = None  # edited only through this route (not through GET/PATCH /energy/settings)


SPECS: dict[str, SettingSpec] = {}


def register(spec: SettingSpec) -> None:
    SPECS[spec.key] = spec


for _s in (
    SettingSpec("energy.raw_retention_days", 90, "int", CONFIGURE, 7, 366, label_he="נתונים גולמיים (ימים)"),
    SettingSpec("energy.interval_retention_months", 26, "int", CONFIGURE, 3, 120, label_he="נתוני רבע שעה (חודשים)"),
    SettingSpec("energy.bill_retention_years", 7, "int", CONFIGURE, 1, 15, label_he="חשבונות, קבצים וסיכומים יומיים (שנים)"),
    SettingSpec("energy.draft_retention_days", 30, "int", MANAGE, 7, 365, label_he="טיוטות (ימים)"),
    SettingSpec("energy.stale_after_minutes", 60, "int", MANAGE, 15, 1440, label_he="מונה לא מדווח אחרי (דקות)"),
    SettingSpec("energy.include_history_in_backup", False, "bool", BACKUP, label_he="לכלול את נתוני המונים בגיבוי"),
    # METER-CONTROL-SERVER-2780: the history of power, voltage, current and power factor, and the limits of the meters' alerts
    SettingSpec("energy.measure_detail_days", 90, "int", CONFIGURE, 1, 366, label_he="מדידות מפורטות (ימים)"),
    SettingSpec("energy.measure_summary_months", 26, "int", CONFIGURE, 1, 120, label_he="סיכום מדידות לשעה (חודשים)"),
    SettingSpec("energy.alert_voltage_nominal", 230, "int", MANAGE, 100, 500, label_he="מתח נקוב (וולט)"),
    SettingSpec("energy.alert_voltage_pct", 10, "int", MANAGE, 1, 30, label_he="סטייה מותרת במתח (אחוזים)"),
    SettingSpec("energy.alert_spread_pct", 40, "int", MANAGE, 5, 200, label_he="הפרש זרם בין פאזות (אחוזים)"),
    SettingSpec("energy.alert_spread_min_a", 5, "int", MANAGE, 0, 1000, label_he="הפרש זרם נבדק מזרם של (אמפר)"),
    SettingSpec("energy.alert_pf_min_pct", 92, "int", MANAGE, 50, 100, label_he="מקדם הספק נמוך מתחת ל־ (אחוזים)"),
    SettingSpec("energy.alert_pf_min_kva", 2, "int", MANAGE, 0, 1000, label_he="מקדם הספק נבדק מעומס של (kVA)"),
    SettingSpec("energy.alert_gap_pct", 5, "int", MANAGE, 1, 100, label_he="הפרש בין מונה למונים שהוא מזין (אחוזים)"),
    SettingSpec("energy.alert_gap_min_kw", 1, "int", MANAGE, 0, 1000, label_he="הפרש נבדק מעומס של (kW)"),
    SettingSpec("energy.alert_start_minutes", 10, "int", MANAGE, 0, 120, label_he="התראה מתחילה אחרי (דקות)"),
    SettingSpec("energy.alert_end_minutes", 10, "int", MANAGE, 0, 120, label_he="התראה מסתיימת אחרי (דקות)"),
    SettingSpec("energy.alert_keep_months", 12, "int", MANAGE, 1, 120, label_he="התראות שהסתיימו (חודשים)"),
    # METER-SUM-SETTINGS-2800: how a sum is shown (owner, 2026-12-23)
    SettingSpec("energy.unplaced_mains", "units", "enum", MANAGE, choices=("units", "dash"), label_he="כמה מונים ראשיים שלא סודרו"),
    SettingSpec("energy.place_sums", "place", "enum", MANAGE, choices=("place", "building"), label_he="המספרים בדף המונים כשנבחר אזור"),
    # OPERATOR-CUSTOMER-NAMES-2820: whether whoever only watches is told whose a meter is (services/customer_names.py; owner, 2026-12-25)
    SettingSpec("energy.viewer_names", "name", "enum", MANAGE, choices=("name", "number"), label_he="שם הלקוח למי שרק צופה"),
):
    register(_s)


def _decode(spec: SettingSpec, raw: str | None) -> Any:
    if raw is None:
        return spec.default
    try:
        if spec.kind == "int":
            v = int(raw)
            if (spec.minimum is not None and v < spec.minimum) or (spec.maximum is not None and v > spec.maximum):
                return spec.default
            return v
        if spec.kind == "bool":
            return raw == "true"
        if spec.kind == "json":
            return json.loads(raw)
        if spec.kind == "enum":
            return raw if raw in spec.choices else spec.default
        return raw
    except (TypeError, ValueError):
        return spec.default


def value(conn: sqlite3.Connection, key: str) -> Any:
    spec = SPECS[key]
    return _decode(spec, get_setting(conn, key))


def values(conn: sqlite3.Connection, readable: set[str] | None = None) -> dict[str, Any]:
    """Every registered key with its effective value; keys whose read permission the caller lacks are left out."""
    out: dict[str, Any] = {}
    for key, spec in SPECS.items():
        if spec.own_route is not None:
            continue
        if readable is not None and spec.read_permission not in readable:
            continue
        out[key] = _decode(spec, get_setting(conn, key))
    return out


def validate(key: str, raw: Any) -> str:
    """The stored text of a new value, or 422 with a Hebrew message."""
    spec = SPECS.get(key)
    if spec is None or spec.own_route is not None:
        raise ApiError(422, "validation", tpl("הגדרה לא מוכרת: {key}", key=key), details={"fields": [key]})
    return validate_spec(spec, key, raw)


def validate_spec(spec: SettingSpec, key: str, raw: Any) -> str:
    """The value check of one spec (shared with the water module's own registry, services/water_settings.py)."""
    bad = ApiError(422, "validation", tpl("ערך לא תקין עבור {label_he}", label_he=spec.label_he or key), details={"fields": [key]})
    if spec.kind == "int":
        if isinstance(raw, bool) or not isinstance(raw, int):
            raise bad
        if (spec.minimum is not None and raw < spec.minimum) or (spec.maximum is not None and raw > spec.maximum):
            raise ApiError(422, "validation", tpl("{label_he}: בין {minimum} ל־{maximum}", label_he=spec.label_he or key, minimum=spec.minimum, maximum=spec.maximum), details={"fields": [key], "min": spec.minimum, "max": spec.maximum})
        return str(raw)
    if spec.kind == "bool":
        if not isinstance(raw, bool):
            raise bad
        return "true" if raw else "false"
    if spec.kind == "enum":
        if raw not in spec.choices:
            raise bad
        return str(raw)
    if spec.kind == "json":
        text = json.dumps(raw, ensure_ascii=False, separators=(",", ":"))
        if len(text) > spec.max_length:
            raise bad
        return text
    if not isinstance(raw, str) or len(raw) > spec.max_length:
        raise bad
    return raw


OWN_STALE_RANGE = (15, 14 * 1440)  # METER-SETTINGS-2790: the time of one meter - one that reports once a day, or once a week


def stale_after_minutes(conn: sqlite3.Connection) -> int:
    """The one not-reporting threshold of the module (meters screen, provider and billing notes)."""
    return int(value(conn, "energy.stale_after_minutes"))


def store(conn: sqlite3.Connection, changes: dict[str, str]) -> None:
    for key, text in changes.items():
        set_setting(conn, key, text)


def ranges() -> dict[str, dict[str, Any]]:
    return {k: {"min": s.minimum, "max": s.maximum, "kind": s.kind, "choices": list(s.choices) or None, "label_he": s.label_he}
            for k, s in SPECS.items() if s.own_route is None}


# ---------------------------------------------------------------- storage estimate (contract section 6)

RAW_ROW_BYTES = 32
INTERVAL_ROW_BYTES = 24
DAILY_ROW_BYTES = 40
RAW_ROWS_PER_DAY_MAX = 1440   # one row a minute when the value changes every minute (worst case)
INTERVAL_ROWS_PER_DAY = 96
DAYS_PER_MONTH = 30.44


def estimate(meters: int, raw_days: int, interval_months: int, bill_years: int) -> dict[str, int]:
    raw = int(meters * RAW_ROWS_PER_DAY_MAX * raw_days * RAW_ROW_BYTES)
    intervals = int(meters * INTERVAL_ROWS_PER_DAY * DAYS_PER_MONTH * interval_months * INTERVAL_ROW_BYTES)
    daily = int(meters * 365 * bill_years * DAILY_ROW_BYTES)
    return {"meters": meters, "raw_bytes": raw, "intervals_bytes": intervals, "daily_bytes": daily, "total_bytes": raw + intervals + daily}
