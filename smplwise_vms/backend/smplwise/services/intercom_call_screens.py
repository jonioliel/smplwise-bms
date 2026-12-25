"""CALL-ON-WALL-KIOSK-2830: a call from a door station on a wall display and on the kiosk (`#/kiosk/...`).

A screen is the account that is signed in on it, as in the wall displays. The setting `intercom.call_screens` holds one row for each
account that was switched on; it is empty at first, so no screen shows a call. A row says from which stations (none chosen = all), whether
the visitor's picture is shown, whether it rings, and whether a PERSON's account may act there.

This setting is what lets a screen account, which holds no right to calls, see that somebody rings. So the read gives away as little as it
can: the name of the entrance and how long it rings (`calls_for`). Never the station's id, a door, a visitor, or who answered.

`actions` never widens a right: `act` is the staff card's own answer (intercom_calls.active_for) for the same account, so without the right
to calls on that station it is None. A screen account (door_authority.is_wall_account) never gets it, whatever the row says."""
from __future__ import annotations

import json
import sqlite3
from typing import Any

from ..db import get_setting, set_setting
from ..rbac import Principal, authorize, permissions_anywhere
from . import intercom_calls as calls
from .active_users import ACTIVE_ACCOUNT_SQL
from .door_authority import is_wall_account

SETTING_KEY = "intercom.call_screens"
FLAGS = ("show", "picture", "sound", "actions")
MAX_SCREENS, MAX_STATIONS, MAX_ID = 200, 200, 128
SCREEN_PERMISSIONS = frozenset(("wall.view", "video.live"))  # what a wall display and the kiosk page themselves need
STATION = "access_control_station"


def _ids(raw: Any) -> list[str] | None:
    if not isinstance(raw, list) or len(raw) > MAX_STATIONS or any(not isinstance(x, str) or not x or len(x) > MAX_ID for x in raw):
        return None
    return list(dict.fromkeys(raw))


def _clean(row: Any) -> dict[str, Any] | None:
    """One stored row, or None: a row that cannot be read shows nothing (a list of stations that was lost must not become "all")."""
    if not isinstance(row, dict) or any(not isinstance(row.get(k, False), bool) for k in FLAGS):
        return None
    stations = _ids(row.get("stations", []))
    return None if stations is None else {**{k: row.get(k, False) for k in FLAGS}, "stations": stations}


def load(conn: sqlite3.Connection) -> dict[str, dict[str, Any]]:
    """`{user id: row}`; anything unreadable reads as "not switched on"."""
    try:
        raw = json.loads(get_setting(conn, SETTING_KEY, "") or "{}")
    except (ValueError, TypeError):
        return {}
    rows = raw.get("screens") if isinstance(raw, dict) else None
    if not isinstance(rows, dict):
        return {}
    return {uid: clean for uid, row in rows.items() if (clean := _clean(row)) is not None}


def save(conn: sqlite3.Connection, rows: dict[str, dict[str, Any]]) -> None:
    set_setting(conn, SETTING_KEY, json.dumps({"screens": rows}, ensure_ascii=False, sort_keys=True))


def validate(conn: sqlite3.Connection, body: Any) -> dict[str, dict[str, Any]]:
    """PUT: the whole list. Raises intercom_calls.SettingsInvalid with the field."""
    items = body.get("screens") if isinstance(body, dict) and set(body) == {"screens"} else None
    if not isinstance(items, list) or len(items) > MAX_SCREENS:
        raise calls.SettingsInvalid("screens", "רשימת המסכים לא תקינה.")
    known = {r["id"] for r in _people(conn)}
    out: dict[str, dict[str, Any]] = {}
    for item in items:
        uid = item.get("user_id") if isinstance(item, dict) else None
        row = _clean({k: v for k, v in item.items() if k != "user_id"}) if isinstance(item, dict) and not set(item) - {"user_id", "stations", *FLAGS} else None
        if not isinstance(uid, str) or uid not in known or uid in out or row is None:
            raise calls.SettingsInvalid("screens", "רשימת המסכים לא תקינה.")
        if row["actions"] and is_wall_account(conn, uid):
            raise calls.SettingsInvalid("actions", "חשבון של מסך יכול רק להציג שיחות.")
        out[uid] = row
    return out


def _people(conn: sqlite3.Connection) -> list[dict[str, str]]:
    rows = conn.execute(f"SELECT id, username, display_name FROM users WHERE {ACTIVE_ACCOUNT_SQL} ORDER BY display_name COLLATE NOCASE, id").fetchall()
    return [{"id": r["id"], "name": r["display_name"] or r["username"] or r["id"]} for r in rows]


def admin_view(conn: sqlite3.Connection) -> dict[str, Any]:
    """The settings: every screen account with its row (off when there is none), the people who were added, and who can be."""
    rows, people = load(conn), _people(conn)
    titles = {r["user_id"]: r["title"] for r in conn.execute("SELECT user_id, title FROM wall_profiles WHERE enabled = 1").fetchall()}
    off = {**dict.fromkeys(FLAGS, False), "stations": []}
    screens, others = [], []
    for p in people:
        screen = is_wall_account(conn, p["id"])
        if screen or p["id"] in rows:
            kind = "wall" if p["id"] in titles else "kiosk" if screen else "person"
            row = {**off, **rows.get(p["id"], {})}
            screens.append({"user_id": p["id"], "name": titles.get(p["id"]) or p["name"], "kind": kind, **row, "actions": row["actions"] and not screen})
        else:
            others.append(p)
    return {"screens": screens, "people": others}


def row_for(conn: sqlite3.Connection, principal: Principal) -> dict[str, Any] | None:
    """The row of this account when it was switched on, and while the account may still open a screen at all."""
    row = load(conn).get(principal.user_id)
    if row is None or not row["show"] or not SCREEN_PERMISSIONS & set(permissions_anywhere(conn, principal)):
        return None
    return row


def _denied(conn: sqlite3.Connection, principal: Principal, station_id: str) -> bool:
    """A deny on the station's chain holds here too: the setting adds what the account was not given, never what it was refused."""
    return any(authorize(conn, principal, p, (STATION, station_id)).reason == "explicit_deny" for p in (calls.READ_PERMISSION, calls.CALL_PERMISSION))


def ringing(conn: sqlite3.Connection, principal: Principal, row: dict[str, Any], stations: dict[str, dict[str, Any]]) -> list[calls.Call]:
    """The calls that ring now at the stations of this screen, the newest first."""
    chosen = set(row["stations"])
    return [c for c in sorted(calls.BOOK.open_calls(), key=lambda c: c.rang_at, reverse=True)
            if c.state == "ringing" and c.station_id in stations and (not chosen or c.station_id in chosen) and not _denied(conn, principal, c.station_id)]


def calls_for(conn: sqlite3.Connection, principal: Principal, row: dict[str, Any], *, stations: dict[str, dict[str, Any]], camera: dict[str, str],
              doors: dict[str, bool]) -> list[dict[str, Any]]:
    now = calls.BOOK.clock()
    acts: dict[str, dict[str, Any]] = {}
    if row["actions"] and not is_wall_account(conn, principal.user_id):
        cfg = {"mode": "everyone", "roles": [], "stations": row["stations"], "sound": row["sound"]}
        acts = {c["call_id"]: c for c in calls.active_for(conn, principal, stations=stations, camera=camera, doors=doors, cfg=cfg)["calls"]}
    out = [{"call_id": c.id, "station_name": (stations[c.station_id].get("name") or c.station_name), "elapsed_s": max(0, int((now - calls.parse_utc(c.rang_at)).total_seconds())),
            "picture": row["picture"] and camera.get(c.station_id) == "ready", "act": acts.pop(c.id, None)} for c in ringing(conn, principal, row, stations)]
    # what is left is the call this account answered: its controls stay where it was answered
    return out + [{"call_id": a["call_id"], "station_name": a["station_name"], "elapsed_s": a["elapsed_s"], "picture": row["picture"] and a["still"], "act": a}
                  for a in acts.values() if a["answered_by_me"]]


__all__ = ["SETTING_KEY", "admin_view", "calls_for", "load", "ringing", "row_for", "save", "validate"]
