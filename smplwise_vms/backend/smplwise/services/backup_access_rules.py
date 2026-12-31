"""BACKUP-KEEPS-RULES-2850: the choices of an installation about the rule of the map, about doors, about the alarm pages, about how far a building
reaches, about signing in and about installing updates from Arx, in its backups. They stand in the manifest and not among the settings, where the
policy of an installation is never exported and never restored (backup.SETTINGS_KEEP): an earlier release does not take them, and a row of an
archive still changes nothing.

RESTORE-SIGNIN-NOTICE-2870: the choices about signing in that do not come back (`NOT_BACK`) are named in the manifest, by their names alone, so that
whoever restored on a new computer is asked to choose them again. The restore changes none of them."""
from __future__ import annotations

import sqlite3
from typing import Any

from ..db import get_setting, set_setting
from .timeutil import parse_utc

# BACKUP-SIGNIN-CHOICES-2850: about signing in and confirming, the choices that are narrower than what a new installation starts with. A number is a range.
NARROWER: dict[str, tuple[str, ...] | range] = {
    "security.step_up": ("on",), "security.step_up_minutes": range(0, 5), "security.factor_reset_channel": ("local",),
    "security.device_key_auth": ("biometric",), "remote.session": ("browser_session", "rolling_90d_idle_lock"), "remote.idle_lock_minutes": range(5, 720),
    "remote.csp_enforce": ("true",), "security.local_session": ("browser_session",), "security.local_admin_session_days": range(1, 7),
    "security.local_password_min": range(13, 65), "security.local_lock_mode": ("lock",), "security.local_link_ttl_h": range(1, 72),
    "backup.password_min": range(13, 65)}
# RESTORE-SIGNIN-NOTICE-2870: about signing in too, and only named (`differs`): what a person confirms with is in no backup, so a rule that asks for it
# is chosen again by an administrator who is already in
NOT_BACK = ("security.second_factor_policy", "security.factor_policy", "security.factor_policy_mode", "security.factor_wall_exempt", "security.passkeys_all_users",
            "security.device_key_attestation", "security.step_up_local", "security.remote_long_lived_tokens", "remote.require_mfa_admin", "remote.admins_default")
NAMES = "sign_in_not_included"  # of the manifest: the names of `NOT_BACK` that were not as in a new installation; not there before 2.87 or without the users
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


def differs(conn: sqlite3.Connection) -> list[str]:
    """The choices of `NOT_BACK` that are not what a new installation starts with. Names, never values."""
    from .settings_store import DEFAULTS

    return [key for key in NOT_BACK if get_setting(conn, key) not in (None, DEFAULTS[key])]


def to_choose(conn: sqlite3.Connection, manifest: dict[str, Any], *, elsewhere: bool) -> list[str] | None:
    """What an administrator has to choose again after the users of the archive came: the choices it names and that were never made here (on the installation
    that wrote it they are all still here). None = the archive does not say, and it is of another installation (`elsewhere`) or older than this one."""
    unset = [key for key in NOT_BACK if get_setting(conn, key) is None]
    said = manifest.get(NAMES)
    if isinstance(said, list):
        return [key for key in unset if key in said]
    return None if unset and (elsewhere or _older_than_here(conn, manifest)) else []


def _older_than_here(conn: sqlite3.Connection, manifest: dict[str, Any]) -> bool:
    began = conn.execute("SELECT MIN(applied_at) FROM schema_migrations").fetchone()[0]
    made = manifest.get("created_at")
    try:
        return parse_utc(str(made)) < parse_utc(str(began))
    except ValueError:
        return False
