"""BACKUP-KEEPS-RULES-2850: the choices of an installation about the rule of the map, about doors, about the alarm pages, about how far a building
reaches, about signing in and about installing updates from Arx, in its backups. They stand in the manifest and not among the settings, where the
policy of an installation is never exported and never restored (backup.SETTINGS_KEEP): an earlier release does not take them, and a row of an
archive still changes nothing."""
from __future__ import annotations

import sqlite3
from typing import Any

from ..db import get_setting, set_setting

# BACKUP-SIGNIN-CHOICES-2850: about signing in and confirming, the choices that are narrower than what a new installation starts with. A number is a range.
NARROWER: dict[str, tuple[str, ...] | range] = {
    "security.step_up": ("on",), "security.step_up_minutes": range(0, 5), "security.factor_reset_channel": ("local",),
    "security.device_key_auth": ("biometric",), "remote.session": ("browser_session", "rolling_90d_idle_lock"), "remote.idle_lock_minutes": range(5, 720),
    "remote.csp_enforce": ("true",), "security.local_session": ("browser_session",), "security.local_admin_session_days": range(1, 7),
    "security.local_password_min": range(13, 65), "security.local_lock_mode": ("lock",), "security.local_link_ttl_h": range(1, 72),
    "backup.password_min": range(13, 65)}
FIELD = "access_rules"  # of the manifest: {setting: choice}, only what was chosen; not there in an archive of before 2.83.1 or without the users


def _rules() -> dict[str, tuple[str, ...] | range]:
    from . import building_scope, page_access, self_update  # not at import time: backup is imported before them

    return {building_scope.AREA_RULE_KEY: building_scope.AREA_RULES, building_scope.DOORS_RULE_KEY: building_scope.DOORS_RULES,
            page_access.ALARM_KEY: page_access.ALARM_RULES, building_scope.REACH_KEY: building_scope.REACH_CHOICES,
            self_update.K_APPLY_ENABLED: ("false",), **NARROWER}


def _takes(choices: tuple[str, ...] | range, value: Any) -> bool:
    if isinstance(choices, range):
        return isinstance(value, str) and value.isascii() and value.isdigit() and len(value) < 6 and int(value) in choices
    return value in choices


def chosen(conn: sqlite3.Connection) -> dict[str, str]:
    return {key: value for key, choices in _rules().items() if _takes(choices, value := get_setting(conn, key))}


def put_back(conn: sqlite3.Connection, manifest: dict[str, Any]) -> list[str]:
    """With the users of the archive in place of those that were here: what this installation never chose is as the archive says."""
    said = manifest.get(FIELD)
    back = [key for key, choices in _rules().items() if isinstance(said, dict) and _takes(choices, said.get(key)) and get_setting(conn, key) is None]
    for key in back:
        set_setting(conn, key, said[key])
    return back
