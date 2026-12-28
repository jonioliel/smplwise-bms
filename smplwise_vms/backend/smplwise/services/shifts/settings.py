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
    "alerts": {"escalate": True, "severities": "critical", "ring_everyone": [],
               "steps": [{"after": 0, "to": "shift", "users": []}, {"after": 5, "to": "backup", "users": []}, {"after": 10, "to": "managers", "users": []}]},
    "tell_changes": True,
    "tasks": {"tell_nobody": True, "remind_workers": True},
    "swaps": {"max_open": 10},
}
RANGES = {"rest_hours": [1, 24], "take_minutes": [1, 60], "step_minutes": [1, 120], "swaps_open": [1, 100]}
NUMBERS = {"rest.hours": "rest_hours", "swaps.max_open": "swaps_open"}  # a setting that is a number, and its range
CHOICES = {"alerts.severities": ("critical", "alert"), "end_by": ("on_shift", "manager")}
RING_MAX = 500
STEP_TO = ("shift", "backup", "managers", "users")
STEP_USERS_MAX = 50


class Conflict(Exception):
    """Somebody saved the settings meanwhile."""


def wrong_steps(steps: Any) -> str | None:
    """What is wrong with the three steps of an alert, as the name of a field; None = they are fine. The first is at once and the minutes, all from the beginning
    of the alert, rise from step to step. Nobody is a step twice: a second message to the same people is not a step further."""
    if not isinstance(steps, list) or len(steps) != 3 or not all(isinstance(s, dict) and set(s) == {"after", "to", "users"} for s in steps):
        return "steps"
    after = [s["after"] for s in steps]
    lo, hi = RANGES["step_minutes"]
    if any(not isinstance(m, int) or isinstance(m, bool) for m in after) or after[0] != 0 or not all(lo <= m <= hi for m in after[1:]) or after[1] > RANGES["take_minutes"][1] or after[1] >= after[2]:
        return "steps.after"
    to = [s["to"] for s in steps]
    if any(t not in STEP_TO for t in to) or len(set(to) - {"users"}) != sum(t != "users" for t in to):
        return "steps.to"
    for s in steps:
        u = s["users"]
        if not isinstance(u, list) or not all(isinstance(x, str) and x for x in u) or len(set(u)) != len(u) or len(u) > STEP_USERS_MAX or bool(u) != (s["to"] == "users"):
            return "steps.users"
    return None


def _fits(path: str, default: Any, v: Any) -> bool:
    if isinstance(default, bool):
        return isinstance(v, bool)
    if isinstance(default, int):
        lo, hi = RANGES[NUMBERS[path]]
        return isinstance(v, int) and not isinstance(v, bool) and lo <= v <= hi
    if path == "alerts.steps":
        return wrong_steps(v) is None
    if isinstance(default, list):
        return isinstance(v, list) and len(v) <= RING_MAX and all(isinstance(x, str) for x in v)
    return v in CHOICES[path]


def _merged(default: dict[str, Any], stored: Any, path: str = "") -> dict[str, Any]:
    stored = stored if isinstance(stored, dict) else {}
    out = {}
    for k, d in default.items():
        here = f"{path}{k}"
        out[k] = _merged(d, stored.get(k), f"{here}.") if isinstance(d, dict) else stored[k] if k in stored and _fits(here, d, stored[k]) else copy.deepcopy(d)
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
