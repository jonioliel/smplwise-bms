"""SAFETY-LINK-SHIFT-2870: "no connection to the safety detectors" is an alert of its own, with its own list of who gets it.

Detectors of smoke, gas, carbon monoxide and water report through the platform. When it has been away for 15 minutes none of them can warn
(services/notify_sources.health_tick finds it). Three targets, one of them at least: the administrators, whoever is on shift, and people chosen by name.

The shift: the fault is of the whole installation, so it goes to the team of the whole installation. Where there is none, or nobody of it is on shift at the
moment, it goes to the teams of the buildings that have a detector. A detector whose building is not known counts for every building. The steps are the
ordinary ones of services/shifts/alerts (taking it, the backup, the managers), and the administrators are woken beside them, at once.

Its text names no detector and no place, and whoever is told sees it whatever their permissions are; only the link to the health page is an administrator's."""
from __future__ import annotations

import json
import sqlite3
from typing import Any

SOURCE, RULE = "sensor.link_lost", "safety_link"  # the rule is also the kind of its subject
SUBJECT = "detectors"
TARGETS = ("managers", "shift")
DEFAULT = {"rule": RULE, "targets": list(TARGETS), "user_ids": []}
_SMOKE = ("smoke", "gas", "carbon_monoxide")


# ---------------------------------------------------------------- the choice

def chosen(recipients: dict[str, Any]) -> dict[str, Any]:
    """The stored choice as it counts. One without a target is the default: nobody is no answer."""
    stored, ids = recipients.get("targets"), recipients.get("user_ids")
    targets = [t for t in TARGETS if isinstance(stored, list) and t in stored]
    people = [u for u in ids if isinstance(u, str)][:100] if isinstance(ids, list) else []
    return {"rule": RULE, "targets": targets, "user_ids": people} if targets or people else {**DEFAULT, "targets": list(TARGETS)}


def valid(recipients: dict[str, Any]) -> dict[str, Any] | None:
    """The choice of a PUT, as it is stored; None when it names no target or something that is not one."""
    targets, ids = recipients.get("targets", []), recipients.get("user_ids", [])
    if not isinstance(targets, list) or any(t not in TARGETS for t in targets) or not isinstance(ids, list) or len(ids) > 100 or not all(isinstance(i, str) and 0 < len(i) <= 128 for i in ids):
        return None
    return {"rule": RULE, "targets": [t for t in TARGETS if t in targets], "user_ids": sorted(set(ids))} if targets or ids else None


def first_row(conn: sqlite3.Connection, default: dict[str, Any]) -> dict[str, Any]:
    """The policy of an installation that did not have this source. Until now the alert was a rise of `system.health`: switched off there it stays off, on the
    same channels, and people who were chosen by name for it stay instead of the administrators."""
    r = conn.execute("SELECT enabled, recipients_json, channels_json FROM notify_policies WHERE source = 'system.health'").fetchone()
    if r is None:
        return default
    try:
        rec, channels = json.loads(r["recipients_json"] or "{}"), json.loads(r["channels_json"] or "{}")
    except ValueError:
        return default
    people = rec.get("user_ids") if rec.get("rule") == "users" else None
    return {**default, "enabled": bool(r["enabled"]), "channels": {**default["channels"], **{k: bool(v) for k, v in channels.items() if k in default["channels"]}, "inbox": True},
            "recipients": chosen({"targets": ["shift"], "user_ids": people}) if people else default["recipients"]}


def _choice(conn: sqlite3.Connection) -> dict[str, Any]:
    from .notify_policy import get_policy

    return chosen((get_policy(conn, SOURCE) or {}).get("recipients") or {})


def _administrators(conn: sqlite3.Connection) -> list[str]:
    """As for every fault of the system: who manages the notifications and may see the health of the system."""
    from ..rbac import INSTALLATION, authorize
    from . import notify
    from .notify_visibility import principal_of

    return [u for u in notify.managers(conn) if (p := principal_of(conn, u)) is not None and authorize(conn, p, "system.configure", INSTALLATION).allowed]


def _named(conn: sqlite3.Connection, choice: dict[str, Any]) -> list[str]:
    from . import notify

    active = set(notify._active_users(conn))
    return [u for u in choice["user_ids"] if u in active]


def recipient_users(conn: sqlite3.Connection, _n: dict[str, Any]) -> list[str]:
    """The administrators and the chosen people; the shift is told by its own rule. When only the shift is a target, or everybody who was chosen by name was
    disabled, the administrators have it too, so that somebody does when no shift takes it (`wakes`)."""
    choice = _choice(conn)
    people = _named(conn, choice)
    return [*(_administrators(conn) if "managers" in choice["targets"] or not people else []), *people]


def wakes(conn: sqlite3.Connection) -> bool:
    """Beside a shift that takes it: are its recipients woken too. Not when they have it only for the case that no shift does."""
    choice = _choice(conn)
    return "managers" in choice["targets"] or bool(_named(conn, choice))


def can_see(conn: sqlite3.Connection, user_id: str, n: dict[str, Any], administrator: bool) -> bool:
    """An administrator, whoever was told, whoever is chosen by name, and the crew of a team that has it."""
    if administrator or user_id in _choice(conn)["user_ids"]:
        return True
    nid = n.get("id")
    if nid is None:
        return False
    if conn.execute("SELECT 1 FROM notification_recipients WHERE notification_id = ? AND user_id = ?", (nid, user_id)).fetchone():
        return True
    return conn.execute("SELECT 1 FROM shift_alerts a, json_each(a.teams_json) j JOIN shift_teams t ON t.id = j.value LEFT JOIN shift_members m ON m.team_id = t.id AND m.left_at IS NULL "
                        "WHERE a.notification_id = ? AND ? IN (t.backup_user_id, t.manager_user_id, m.user_id) LIMIT 1", (nid, user_id)).fetchone() is not None


# ---------------------------------------------------------------- the detectors

def _detectors(conn: sqlite3.Connection) -> list[sqlite3.Row]:
    from .notify_sensors import PLACED_ROW, SAFETY_CLASSES

    return conn.execute(f"SELECT entity_id, area_id, device_class FROM ha_entities WHERE domain = 'binary_sensor' AND device_class IN ({','.join('?' * len(SAFETY_CLASSES))}) "
                        f"AND {PLACED_ROW}", tuple(SAFETY_CLASSES)).fetchall()


def exists(conn: sqlite3.Connection) -> bool:
    return bool(_detectors(conn))


def kind(conn: sqlite3.Connection) -> str:
    """The kind of the shift area it is shown under."""
    return "smoke_gas" if any(d["device_class"] in _SMOKE for d in _detectors(conn)) else "leaks"


def _buildings(conn: sqlite3.Connection) -> set[str] | None:
    """The buildings that have a detector; None = every building, because the place of one of them is not known."""
    from . import building_scope, ha_scope

    detectors = _detectors(conn)
    floors = {r[0]: r[1] for r in conn.execute("SELECT id, building_id FROM floors WHERE deleted_at IS NULL").fetchall()}
    placed, mapped, areas = ha_scope.own_placements(conn), building_scope.entity_targets(conn), building_scope.area_buildings(conn)
    out: set[str] = set()
    for d in detectors:
        found = {floors[p["floor_id"]] for p in placed.get(d["entity_id"], ()) if p["floor_id"] in floors}
        if not found and (t := mapped.get(d["entity_id"])):
            found = {t[0]}
        if not found and d["area_id"] in areas:
            found = {areas[d["area_id"]]}
        if not found:
            return None
        out |= found
    return out


# ---------------------------------------------------------------- the teams

def _fit(conn: sqlite3.Connection, board: Any, scope: str) -> list[dict[str, Any]]:
    """The teams of this scope that can take an alert now. Those that take smoke, water or faults of devices come before a team that takes, say, elevators only;
    where there is no such team, any team is better than none."""
    ready = [t for t in board.teams.values() if t["scope_type"] == scope and board.covers(t["id"]) and board.version_on(t["id"], board.today) is not None]
    if scope == "building" and ready and (at := _buildings(conn)) is not None:
        ready = [t for t in ready if t["scope_id"] in at]
    return [t for t in ready if {"smoke_gas", "leaks", "devices"} & set(t["kinds"])] or ready


def _on(conn: sqlite3.Connection, board: Any, teams: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Those of them that have a person on shift whom a channel reaches."""
    from .shifts.people import Reachable

    reach = Reachable(conn, board.active)
    return [t for t in teams if any(reach.of(u)["reach"] != "none" for u in board.on_now(t["id"]))]


def teams(conn: sqlite3.Connection, board: Any) -> list[dict[str, Any]]:
    """The team of the installation, else those of the buildings. When nobody of the first is on shift, the buildings that have somebody are added to it."""
    if "shift" not in _choice(conn)["targets"]:
        return []
    site = _fit(conn, board, "installation")
    if not site:
        return _fit(conn, board, "building")
    return site if _on(conn, board, site) else [*site, *_on(conn, board, _fit(conn, board, "building"))]


def more_teams(conn: sqlite3.Connection, board: Any, have: list[str]) -> list[str]:
    """While it is open: the teams to add when nobody of those that have it is on shift any more."""
    if _on(conn, board, [board.teams[t] for t in have if t in board.teams]):
        return []
    return [t["id"] for t in teams(conn, board) if t["id"] not in have]
