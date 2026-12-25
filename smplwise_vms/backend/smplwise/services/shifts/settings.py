"""SHIFT-ROSTER-2820: the settings of the shift area (contract, section 9). One JSON row; a stored value that does not fit reads as its default."""
from __future__ import annotations

import copy
import json
import sqlite3
from typing import Any

from ...db import get_setting, set_setting

KEY = "shift.settings"
WHO = ("on_shift", "manager", "backup", "members")
_WHO_DEFAULT = {"on_shift": True, "manager": True, "backup": False, "members": False}
DEFAULTS: dict[str, Any] = {
    "enabled": True,
    "events": {"record": dict(_WHO_DEFAULT), "close": dict(_WHO_DEFAULT)},
    "end_by": "on_shift",
    "rest": {"warn": True, "hours": 11},
    "alerts": {"take_minutes": 5, "severities": "critical", "ring_everyone": []},
    "tell_changes": True,
}
RANGES = {"rest_hours": [1, 24], "take_minutes": [1, 60]}
CHOICES = {"alerts.severities": ("critical", "alert"), "end_by": ("on_shift", "manager")}
RING_MAX = 500


class Conflict(Exception):
    """Somebody saved the settings meanwhile."""


def _fits(path: str, default: Any, v: Any) -> bool:
    if isinstance(default, bool):
        return isinstance(v, bool)
    if isinstance(default, int):
        lo, hi = RANGES["rest_hours" if path == "rest.hours" else "take_minutes"]
        return isinstance(v, int) and not isinstance(v, bool) and lo <= v <= hi
    if isinstance(default, list):
        return isinstance(v, list) and len(v) <= RING_MAX and all(isinstance(x, str) for x in v)
    return v in CHOICES[path]


def _merged(default: dict[str, Any], stored: Any, path: str = "") -> dict[str, Any]:
    stored = stored if isinstance(stored, dict) else {}
    out = {}
    for k, d in default.items():
        here = f"{path}{k}"
        out[k] = _merged(d, stored.get(k), f"{here}.") if isinstance(d, dict) else stored[k] if k in stored and _fits(here, d, stored[k]) else d
    return out


def load(conn: sqlite3.Connection) -> dict[str, Any]:
    try:
        raw = json.loads(get_setting(conn, KEY, "{}") or "{}")
    except ValueError:
        raw = {}
    raw = raw if isinstance(raw, dict) else {}
    rev = raw.get("revision")
    return {**_merged(DEFAULTS, raw), "revision": rev if isinstance(rev, int) and not isinstance(rev, bool) else 0}


def _flat(d: dict[str, Any], path: str = "") -> dict[str, Any]:
    out: dict[str, Any] = {}
    for k, v in d.items():
        out.update(_flat(v, f"{path}{k}.") if isinstance(v, dict) else {f"{path}{k}": v})
    return out


def difference(before: dict[str, Any], after: dict[str, Any]) -> dict[str, Any]:
    """What the audit row says of a change: the old and the new value; of the alerts that ring for everybody, which were added and which were removed."""
    old, new, ring = _flat(before), _flat(after), "alerts.ring_everyone"
    names = [k for k in new if k not in ("revision", ring) and old[k] != new[k]]
    out = {"before": {k: old[k] for k in names}, "after": {k: new[k] for k in names}}
    gone, came = sorted(set(old[ring]) - set(new[ring])), sorted(set(new[ring]) - set(old[ring]))
    return {**out, **({"ring_added": came, "ring_removed": gone} if came or gone else {})}


def save(conn: sqlite3.Connection, changes: dict[str, Any], revision: int) -> list[str]:
    """Store a partial change (checked by the request model); the names of what changed. Conflict when `revision` is not the stored one."""
    cur = load(conn)
    if cur["revision"] != revision:
        raise Conflict
    new = copy.deepcopy(cur)

    def put(into: dict[str, Any], part: dict[str, Any]) -> None:
        for k, v in part.items():
            put(into[k], v) if isinstance(v, dict) else into.__setitem__(k, v)

    put(new, changes)
    new["revision"] = revision + 1
    set_setting(conn, KEY, json.dumps(new, sort_keys=True))
    before, after = _flat(cur), _flat(new)
    return sorted(k for k in after if k != "revision" and before[k] != after[k])
