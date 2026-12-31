"""WALL-ALARM-STATE-2870: the state of the alarm on a wall display - the name of the alarm and one of five words, nothing else.

Each display has a setting of its own (`wall_profiles.alarm_show`: off / chip / bar, migration 0286) and the alarm that it shows. The setting
grants nothing: the state goes only to a display whose own user holds `alarm.view` where the panel stands, by the rule of the alarm screen
(routers/alarm.py `_Scope`). The answer has no entity id, no zone and no exact arm mode.

`offline` is the answer whenever the state is not known to be current. The last state is never sent as if it were."""
from __future__ import annotations

import sqlite3
from typing import Any

from ..rbac import Principal
from . import alarm, ha_scope, ha_sync
from . import wall_store as store

SHOWS = ("off", "chip", "bar")
POLL_S = 5  # how often a display asks while its setting is on
VIEW = ha_scope.ALARM_VIEW
_PARTIAL = frozenset({"armed_home", "armed_night", "armed_custom_bypass"})  # part of the place is not protected (as the alarm screen's own tones)
_FULL = frozenset({"armed_away", "armed_vacation"})


def show_of(row: sqlite3.Row) -> str:
    return row["alarm_show"] if row["alarm_show"] in SHOWS else "off"


def principal_of(user_id: str) -> Principal:
    """The display's own user, for a question an administrator asks about it."""
    return Principal(user_id=user_id, username="", display_name="", source="internal")


def may_view(conn: sqlite3.Connection, principal: Principal, panel_id: str) -> bool:
    """`alarm.view` where the panel itself stands: a shared room's mirror does not widen it."""
    wide, floors = ha_scope.visible_floors(conn, principal, VIEW)
    return ha_scope.entity_visible(wide, floors, ha_scope.own_placements(conn), panel_id)


def state_of(entity: dict[str, Any] | None) -> str:
    """armed / partial / disarmed / alarm / offline of one row of the mirror (ha_sync.entity_row)."""
    if entity is None or entity.get("removed_at") or entity["disabled"] or not entity["available"] or not entity["fresh"] or ha_sync.STATE.snapshot_pending:
        return "offline"
    state = entity["state"]
    if state == "triggered":
        return "alarm"
    if state in ("disarmed", "arming"):  # the exit delay: nothing is protected yet
        return "disarmed"
    if state in ("pending", "disarming"):  # the entry delay: armed until the code is given; the mode when the panel tells it
        state = str((entity.get("attributes") or {}).get("arm_mode") or "armed_away")
    if state in _PARTIAL:
        return "partial"
    return "armed" if state in _FULL else "offline"


def _name(entity: dict[str, Any] | None) -> str:
    if entity is None:
        return ""
    return str(entity.get("name") or entity.get("original_name") or (entity.get("attributes") or {}).get("friendly_name") or "")


def for_display(conn: sqlite3.Connection, principal: Principal, row: sqlite3.Row) -> dict[str, str] | None:
    """What the display of this profile shows, or None: the setting is off, or its user may not see the alarm."""
    show, panel_id = show_of(row), row["alarm_panel_id"]
    if show == "off" or not panel_id or not may_view(conn, principal, panel_id):
        return None
    stored = store.alarm_panel(conn, panel_id)
    entity = ha_sync.entity_row(stored) if stored is not None else None
    return {"show": show, "name": _name(entity), "state": state_of(entity)}


def panels(conn: sqlite3.Connection, principal: Principal) -> list[dict[str, str]]:
    """The alarms this person may see, by name."""
    wide, floors = ha_scope.visible_floors(conn, principal, VIEW)
    placed = ha_scope.own_placements(conn)
    return [{"id": p["entity_id"], "name": p["name"]} for p in alarm.discover(conn)["panels"] if ha_scope.entity_visible(wide, floors, placed, p["entity_id"])]
