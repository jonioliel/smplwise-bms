"""BACKUP-KEEPS-RULES-2850: the choices of an installation about the rule of the map, about doors, about the alarm pages and about how far a building
reaches, in its backups. They stand in the manifest and not among the settings, where the policy of an installation is never exported and never restored (backup.SETTINGS_KEEP):
an earlier release does not take them, and a row of an archive still changes nothing."""
from __future__ import annotations

import sqlite3
from typing import Any

from ..db import get_setting, set_setting

FIELD = "access_rules"  # of the manifest: {setting: choice}, only what was chosen; not there in an archive of before 2.83.1 or without the users


def _rules() -> dict[str, tuple[str, ...]]:
    from . import building_scope, page_access  # not at import time: backup is imported before them

    return {building_scope.AREA_RULE_KEY: building_scope.AREA_RULES, building_scope.DOORS_RULE_KEY: building_scope.DOORS_RULES,
            page_access.ALARM_KEY: page_access.ALARM_RULES, building_scope.REACH_KEY: building_scope.REACH_CHOICES}


def chosen(conn: sqlite3.Connection) -> dict[str, str]:
    return {key: value for key, choices in _rules().items() if (value := get_setting(conn, key)) in choices}


def put_back(conn: sqlite3.Connection, manifest: dict[str, Any]) -> list[str]:
    """With the users of the archive in place of those that were here: what this installation never chose is as the archive says."""
    said = manifest.get(FIELD)
    back = [key for key, choices in _rules().items() if isinstance(said, dict) and said.get(key) in choices and get_setting(conn, key) is None]
    for key in back:
        set_setting(conn, key, said[key])
    return back
