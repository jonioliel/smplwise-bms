"""SHIFT-ALERT-2820 (contract, section 8): an alert goes to everybody on the shift, the first who takes it handles it, and nobody waits for a person who did not.

This is a layer over the one notification pipeline, never a second one: the row, its recipients, the channels, the delivery log and the outbox are those of
`services/notify`. `begin` marks a notification as a shift's; `route` tells the dispatch who is woken; `tick` runs beside the escalation tick. The rule that
stands above the others: an alert is never left without a recipient. What cannot be reached is skipped at once, and when neither the shift nor the backup can be
reached the alert wakes everybody it would have woken without a team. An error in here leaves the notification exactly as it is without a team.

Nor is it left with a holder who is not there. Only a person it was meant for can stop the steps (`may_stop`); one it was passed to has to open it; when the
holder is disabled, or does not open it, the steps begin again; when the shift of the holder ends, the next shift is told and may take it over.

The managers' step is the existing escalation's audience; the row's own `escalate_at` waits until that step, so nobody is told twice."""
from __future__ import annotations

import datetime as dt
import json
import logging
import sqlite3
from dataclasses import dataclass, replace
from typing import Any

from ...rbac import camera_floors
from ...test_reset import register_reset
from .. import building_scope, ha_scope, safety_link
from .. import notify_settings as nsettings
from ..notify_visibility import Reach, principal_of
from ..timeutil import iso_utc, parse_utc
from . import settings as shift_settings
from .board import Board
from .people import Reachable

log = logging.getLogger("smplwise.shifts")
GOING = ("queued", "sent", "retry")
FAILURES = 3  # so many ticks in a row (30 seconds) a step may fail before the alert goes on without the team
WAKING = ("webpush", "app", "whatsapp")  # the channels that wake a person; an e-mail or an announcement goes on as without a team
SINGLES = 3  # so many critical alerts ring one by one when a shift comes on; the others are one message that says how many
WAITING, SAFETY_WAITING = "shift.alerts_waiting", "shift.safety_waiting"  # that message, and the one about many safety alerts of one kind in one building
EVENT_WAITING = "shift.event_waiting"  # an alert and the live event it opened by itself: one case, one message
SAFETY = ("elevator.fire_service", "water.leak", "door.emergency.", "incident.opened")  # beside the sources of the category `safety`
GATHER = "gather"  # `shift_alert_people.via` inside one tick: told, and how is decided when all the alerts of the tick were seen
SEVERITIES = {"critical": ("critical",), "alert": ("alert", "critical")}

# kind -> sources; a name that ends with a dot is a family. The first kind that fits wins.
KIND_SOURCES: dict[str, tuple[str, ...]] = {
    "break_in": ("alarm.", "incident.opened"),
    "doors": ("opening.left_open", "door."),
    "cameras": ("camera.", "rule.alert", "recording.proof"),
    "smoke_gas": ("sensor.smoke", "sensor.gas", "sensor.co"),
    "leaks": ("sensor.leak", "water.leak", "water.abnormal"),
    "elevators": ("elevator.",),
    "generator": ("generator.",),
    "temperature": ("temperature.",),
    "recorders": ("nvr.", "recorder."),
    "devices": ("device.", "sensor.offline", "sensor.offline_many", "water.offline", "meters."),
}
NOT_HERE = ("door.ring", "door.windows.simulated", "door.emergency.drill")


def kind_of(source: str) -> str | None:
    if source in NOT_HERE:
        return None
    return next((k for k, names in KIND_SOURCES.items() if any(source.startswith(s) if s.endswith(".") else source == s for s in names)), None)


def sources_of(kind: str) -> list[str]:
    from ..notify_policy import BY_KEY

    return [s for s in BY_KEY if kind_of(s) == kind]


RULE = "rule:"  # an alert rule of the installation is chosen by itself: they all share the source `rule.alert`


def rings_everyone(conn: sqlite3.Connection, n: dict[str, Any]) -> bool:
    """The administrator marked this alert, or this rule: whoever is woken by it without a team goes on being woken, beside the shift."""
    from ..notify_policy import base_key

    rule = n["origin"].get("rule_id") if n["source"] == "rule.alert" else None  # an alert of one generator is stored as `<type>@<generator>`, and its type is what is marked
    return (f"{RULE}{rule}" if rule else base_key(n["source"])) in shift_settings.load(conn)["alerts"]["ring_everyone"]


def choices(conn: sqlite3.Connection) -> list[dict[str, Any]]:
    """What can be marked one by one: the alerts that can go to a shift, and every alert rule. A rule has no severity of its own (it is its event's)."""
    from .. import generator_store
    from ..notify_policy import BY_KEY, get_policy

    generators = bool(generator_store.live_devices_brief(conn))  # an installation without a generator is not asked about it
    marked = set(shift_settings.load(conn)["alerts"]["ring_everyone"])
    out = []
    for source, src in BY_KEY.items():
        kind = kind_of(source)
        if kind == "generator" and not generators:
            continue
        policy = get_policy(conn, source) if kind and source != "rule.alert" else None
        if policy and policy["enabled"]:
            out.append({"key": source, "name": src.label, "kind": kind, "severity": policy["severity"], "rule": False, "on": source in marked})
    for r in conn.execute("SELECT id, name FROM rules WHERE owner = 'local' ORDER BY name, id").fetchall():
        out.append({"key": f"{RULE}{r['id']}", "name": r["name"], "kind": kind_of("rule.alert"), "severity": None, "rule": True, "on": f"{RULE}{r['id']}" in marked})
    return out


def building_of(conn: sqlite3.Connection, n: dict[str, Any]) -> str | None:
    """The one building the alert is about; None when it is not known, or when it is about several."""
    origin, kind, sid = n["origin"], n.get("subject_kind"), n.get("subject_id")
    floors: set[str] = set()
    if origin.get("floor_id"):
        floors = {str(origin["floor_id"])}
    elif camera := origin.get("camera_id") or (sid if kind == "camera" else None):
        floors = set(camera_floors(conn, camera))
    elif kind in ("entity", "alarm_panel") and sid:
        floors = {p["floor_id"] for p in ha_scope.own_placements(conn).get(sid, ())}
    found = {r[0] for f in floors for r in conn.execute("SELECT building_id FROM floors WHERE id = ? AND deleted_at IS NULL", (f,)).fetchall()}
    if not found and kind in ("entity", "alarm_panel") and sid and (target := building_scope.entity_targets(conn).get(sid)):
        found = {target[0]}
    if not found and n.get("area_id") and (b := building_scope.area_buildings(conn).get(n["area_id"])):
        found = {b}
    return next(iter(found)) if len(found) == 1 else None


def teams_for(board: Board, kind: str, building: str | None) -> list[dict[str, Any]]:
    """The teams that take the kind there, whose pattern is in force and that have an active member: those of the building, else those of the installation."""
    ready = [t for t in board.teams.values() if kind in t["kinds"] and board.covers(t["id"]) and board.version_on(t["id"], board.today) is not None]
    own = [t for t in ready if building and (t["scope_type"], t["scope_id"]) == ("building", building)]
    return own or [t for t in ready if t["scope_type"] == "installation"]


# ---------------------------------------------------------------- telling people

def _note(conn: sqlite3.Connection, nid: str) -> dict[str, Any] | None:
    from .. import notify

    row = conn.execute("SELECT * FROM notifications WHERE id = ?", (nid,)).fetchone()
    return notify._row_note(row) if row else None


def _sees(conn: sqlite3.Connection, user_id: str, n: dict[str, Any]) -> bool:
    p = principal_of(conn, user_id)
    return p is not None and (n["source"] == safety_link.SOURCE or Reach(conn, p).can_see(n))  # that one names nothing: whoever is told may read it


def _told(conn: sqlite3.Connection, a: dict[str, Any]) -> dict[str, sqlite3.Row]:
    """Who was told since the steps began (they begin again when nobody holds the alert any more)."""
    return {r["user_id"]: r for r in conn.execute("SELECT * FROM shift_alert_people WHERE notification_id = ? AND at >= ? ORDER BY at, rowid", (a["notification_id"], a["began_at"])).fetchall()}


def _sends(conn: sqlite3.Connection, a: dict[str, Any], user_id: str | None = None) -> list[sqlite3.Row]:
    """The delivery rows since the steps began, also those of a message that spoke of several alerts at once (`via`)."""
    rows = conn.execute("SELECT user_id, channel, status, mode FROM notification_deliveries WHERE notification_id = ? AND rowid > ? UNION ALL "
                        "SELECT d.user_id, d.channel, d.status, d.mode FROM shift_alert_people p JOIN notification_deliveries d ON d.notification_id = p.via AND d.user_id = p.user_id "
                        "WHERE p.notification_id = ? AND p.at >= ?", (a["notification_id"], a["after_row"], a["notification_id"], a["began_at"])).fetchall()
    return [r for r in rows if user_id is None or r["user_id"] == user_id]


def _awake(conn: sqlite3.Connection, a: dict[str, Any]) -> set[str]:
    """Whom a message really went to, whatever rule sent it."""
    return {r["user_id"] for r in _sends(conn, a) if r["channel"] in WAKING and r["status"] in GOING}


def _lost(conn: sqlite3.Connection, a: dict[str, Any]) -> list[str]:
    """Told, and no trace of a sending: the server was down so long that the message was dropped."""
    if _on_way(conn, a):
        return []
    traced = {r["user_id"] for r in _sends(conn, a) if r["mode"] == "escalate"}
    return [u for u, r in _told(conn, a).items() if r["told"] and u not in traced]


def _ring(conn: sqlite3.Connection, a: dict[str, Any], users: list[str], held: bool = False) -> None:
    """One message to people on duty: no quiet hours, the app and a confirmed WhatsApp. `held`: also when the alert is in somebody's care."""
    from .. import notify

    a["sends"] += 1
    conn.execute("UPDATE shift_alerts SET sends = ? WHERE notification_id = ?", (a["sends"], a["notification_id"]))
    notify._enqueue(conn, "dispatch", a["notification_id"], {"mode": "escalate", "step": a["sends"], "users": users, "shift": "step", **({"held": True} if held else {}),
                                                                       **notify._from_here(conn, a["notification_id"])})  # SHIFT-RING-WHATSAPP-2820: each ring by itself


def _after(row: int | None) -> dict[str, int]:
    """SHIFT-RISE-2820: what was sent up to this delivery row was a warning, before the alert became the shift's. WhatsApp does not take it for this message."""
    return {"after": row} if row else {}


def _tell(conn: sqlite3.Connection, a: dict[str, Any], n: dict[str, Any], step: str, users: list[str], board: Board, now: dt.datetime, held: bool = False, again: bool = False,
          later: list[Any] | None = None) -> int:
    """Tell the people of a step who were not told yet and may see the alert (`again`: also who was); how many of them a channel reaches. `later`: a shift that
    came on may have many alerts; the ringing waits there for `_gather`."""
    from .. import notify

    nid, reach = n["id"], Reachable(conn, board.active)
    before = set() if again else set(_told(conn, a)) - (set() if held else set(_lost(conn, a)))
    new = [u for u in dict.fromkeys(users) if u in board.active and u not in before and _sees(conn, u, n)]
    awake = [u for u in new if reach.of(u)["reach"] != "none"]
    stamp = iso_utc(now)
    for u in new:
        conn.execute("INSERT OR IGNORE INTO notification_recipients(notification_id, user_id, decision, added_at) VALUES (?,?,?,?)", (nid, u, "shift", stamp))
        conn.execute("INSERT INTO shift_alert_people(notification_id, user_id, step, told, at, via) VALUES (?,?,?,?,?,?) "
                     "ON CONFLICT(notification_id, user_id) DO UPDATE SET step = excluded.step, told = excluded.told, at = excluded.at, via = excluded.via",
                     (nid, u, step, int(u in awake), stamp, GATHER if later is not None and u in awake else None))
    if new:
        notify._frames(conn, nid, [{"type": "notification", "payload": {"id": nid, "category": n["category"], "severity": n["severity"], "unread": True}}], new)
    if awake and later is not None:
        later.append((a, n, awake, held))
    elif awake:
        _ring(conn, a, awake, held)
    return len(awake)


def _is_safety(n: dict[str, Any]) -> bool:
    """Life and limb: smoke, gas, carbon monoxide, a flood, an alarm, an emergency at the doors, an elevator in firefighter service, a live event.
    A rule the installation made itself says nothing about what it stands for: it is not one, whatever category it was given."""
    return n["severity"] == "critical" and n["source"] != "rule.alert" and (n["category"] == "safety" or n["source"].startswith(SAFETY))


def _case_of(conn: sqlite3.Connection, n: dict[str, Any]) -> tuple[str, str] | None:
    """The alert (source, subject) that opened this live event by itself; None for one a person opened. Today only an alarm panel does (services/incidents)."""
    if n["source"] != "incident.opened":
        return None
    r = conn.execute("SELECT source_ref FROM incidents WHERE id = ? AND source = 'alarm' AND opened_by_user_id IS NULL", (n["subject_id"],)).fetchone()
    return ("alarm.triggered", r[0]) if r and r[0] else None


def _pairs(conn: sqlite3.Connection, rows: list[Any]) -> list[tuple[Any, Any]]:
    """(the alert, the live event it opened), of the alerts nobody took. When the alert ended, or somebody has it, the event stands alone."""
    free = {(n["source"], n["subject_id"]): x for x in rows if (n := x[1]) and not x[2]}
    return [(free[case], x) for x in rows if not x[2] and (case := _case_of(conn, x[1])) in free]


def _place_name(conn: sqlite3.Connection, building: str | None, notes: list[dict[str, Any]]) -> str:
    row = conn.execute("SELECT name FROM buildings WHERE id = ?", (building,)).fetchone() if building else None
    from . import tell as tl

    return row[0] if row else tl.few([n["place"] for n in notes if n.get("place")])


def _gather(conn: sqlite3.Connection, later: list[Any]) -> None:
    """Who came on duty, and all that waits for them. A safety alert nobody took rings by itself, however many there are; only when more than `SINGLES` of one kind wait in
    one building they are one message, with the kind, the count and the place. An alert and the live event it opened are one message with both. Of the other critical alerts nobody took, those that wait longest ring one by one, up to
    `SINGLES`. The rest is one message with the counts."""
    from . import tell as tl

    mine: dict[str, list[Any]] = {}
    for a, n, users, held in later:  # in the order of their beginning
        for u in users:
            mine.setdefault(u, []).append((a, n, held))
    alone: dict[str, tuple[dict[str, Any], bool, list[str]]] = {}
    together: list[tuple[str, list[Any], str, dict[str, Any]]] = []
    for u, rows in mine.items():
        reach = Reach(conn, principal_of(conn, u))  # type: ignore[arg-type]
        paired = []
        for x, event in _pairs(conn, rows):
            paired += [x, event]
            a_, e_ = reach.shown(x[1]), reach.shown(event[1])
            together.append((u, [x, event], EVENT_WAITING, {**tl.kind_words(x[1]["source"], a_.get("place") or e_.get("place") or ""),
                                                            "what": a_["params"].get("name") or "", "event": e_["params"].get("name") or ""}))
        safety: dict[tuple[str, str | None], list[Any]] = {}
        others, one, rest = 0, [], []
        for x in rows:
            if x in paired:
                continue
            _a, n, held = x
            if not held and _is_safety(n):
                safety.setdefault((n["source"], building_of(conn, n)), []).append(x)
            elif not held and n["severity"] == "critical" and others < SINGLES:
                others += 1
                one.append(x)
            else:
                rest.append(x)
        first = []
        for (source, building), group in safety.items():
            if len(group) > SINGLES:
                together.append((u, group, SAFETY_WAITING, {"count": len(group), **tl.kind_words(source, _place_name(conn, building, [reach.shown(x[1]) for x in group]))}))
            else:
                first += group
        if len(rest) == 1 and others < SINGLES:
            one, rest = one + rest, []
        if rest:
            rules = [reach.shown(x[1])["title"] for x in rest if x[1]["source"] == "rule.alert" and x[1]["severity"] == "critical"]
            together.append((u, rest, WAITING, {"count": len(rows), "critical": sum(1 for x in rows if x[1]["severity"] == "critical"), **tl.rule_words(rules)}))
        for a, _n, held in first + one:
            alone.setdefault(a["notification_id"], (a, held, []))[2].append(u)
    _alone(conn, alone.values())
    for u, rows, source, params in together:
        via = tl.waiting(conn, u, source, params)
        if via is None:  # the administrator switched the message off
            _alone(conn, [(a, held, [u]) for a, _n, held in rows])
        else:
            conn.executemany("UPDATE shift_alert_people SET via = ? WHERE notification_id = ? AND user_id = ?", [(via, a["notification_id"], u) for a, _n, _held in rows])


def _alone(conn: sqlite3.Connection, rows: Any) -> None:
    for a, held, users in rows:
        conn.executemany("UPDATE shift_alert_people SET via = NULL WHERE notification_id = ? AND user_id = ?", [(a["notification_id"], u) for u in users])
        _ring(conn, a, users, held)


def _audit_step(conn: sqlite3.Connection, a: dict[str, Any], step: str, count: int) -> None:
    from ...audit import audit

    audit(conn, actor=None, action="shift.alert.step", decision="allowed", resource_type="notification", resource_id=a["notification_id"],
          details={"step": step, "recipients": count, "teams": a["teams"]})


def plan_of(st: dict[str, Any], take: int | None) -> dict[str, Any]:
    """The steps of one alert, in the order of their time. `take`: the team's own time until the second step. A shorter one brings the third step nearer in the same
    proportion; a longer one never puts it off: the third keeps the time of the installation, and comes first when the team's time is longer than that too."""
    first, second, third = st["alerts"]["steps"]
    take = take or second["after"]
    third = {**third, "after": min(third["after"], -(-third["after"] * take // second["after"]))}
    moved = st["alerts"]["escalate"] and third["after"] < take  # switched off, only the first who can be reached are told: the backup stays before the managers
    return {"escalate": st["alerts"]["escalate"], "steps": [first, third, {**second, "after": take}] if moved else [first, {**second, "after": take}, third],
            "moved": moved, "repeat": third["to"] == "managers"}


def _waits(conn: sqlite3.Connection, nid: str, a: dict[str, Any], step: int | None, now: dt.datetime) -> None:
    """`step`: 1 or 2, the index of the step that comes. With `escalate` off nobody else is told after the first who can be reached."""
    at = None
    if step is not None and not a["plan"]["escalate"]:
        step = None
    if step is not None:
        at = iso_utc(max(now, parse_utc(a["began_at"]) + dt.timedelta(minutes=a["plan"]["steps"][step]["after"])))
    a["next_step"], a["next_at"] = str(step + 1) if step is not None else None, at
    conn.execute("UPDATE shift_alerts SET next_step = ?, next_at = ? WHERE notification_id = ?", (a["next_step"], at, nid))


def _duty(a: dict[str, Any], done: int | None = None) -> bool:
    """Is the running shift among the people of the steps that were done."""
    done = done if done is not None else {"2": 1, "3": 2}.get(a["next_step"] or "", 3 if a["plan"]["escalate"] else 1)
    return any(s["to"] == "shift" for s in a["plan"]["steps"][:done])


def _on_now(board: Board, a: dict[str, Any]) -> list[str]:
    return [u for t in a["teams"] if t in board.teams for u in board.on_now(t)]


def _backups(board: Board, a: dict[str, Any]) -> list[str]:
    return [u for t in a["teams"] if t in board.teams and (u := board.teams[t]["backup_user_id"])]


def _step_people(conn: sqlite3.Connection, a: dict[str, Any], n: dict[str, Any], board: Board, i: int) -> list[str]:
    from .. import notify

    step = a["plan"]["steps"][i]
    if step["to"] == "shift":
        return _on_now(board, a)
    if step["to"] == "backup":
        return _backups(board, a)
    return step["users"] if step["to"] == "users" else notify.escalation_targets(conn, nsettings.load(conn)["escalation"], n)


def _step(conn: sqlite3.Connection, a: dict[str, Any], n: dict[str, Any], board: Board, now: dt.datetime, i: int) -> int:
    """The first or the second step; how many people a channel reaches."""
    to, users = a["plan"]["steps"][i]["to"], _step_people(conn, a, n, board, i)
    # the shift changed meanwhile, or the message was lost
    late = _tell(conn, a, n, "shift", [u for u in _on_now(board, a) if u not in users], board, now) if i and _duty(a, i) else 0
    count = _tell(conn, a, n, to, users, board, now, again=i > 0 and to == "users")
    if count and to == "backup":
        conn.execute("UPDATE shift_alerts SET backup_told_at = ? WHERE notification_id = ?", (iso_utc(now), n["id"]))
    if i and to == "managers" and a["plan"]["moved"]:  # they come before the backup, and are reminded as always
        _repeat(conn, a, now)
    _audit_step(conn, a, to, count + late)
    return count + late


def _repeat(conn: sqlite3.Connection, a: dict[str, Any], now: dt.datetime) -> None:
    """When the third step of the installation is the managers', the existing escalation goes on from here, when it is on and has more steps."""
    esc = nsettings.load(conn)["escalation"]
    more = a["plan"]["repeat"] and a["plan"]["escalate"] and esc["enabled"] and esc["steps"] > 1
    conn.execute("UPDATE notifications SET escalation_step = 1, escalate_at = ? WHERE id = ?", (iso_utc(now + dt.timedelta(minutes=esc["after_min"])) if more else None, a["notification_id"]))


def _last(conn: sqlite3.Connection, a: dict[str, Any], n: dict[str, Any], board: Board, now: dt.datetime) -> None:
    """The last step."""
    from .. import notify

    to = a["plan"]["steps"][2]["to"]
    users, here = _step_people(conn, a, n, board, 2), _on_now(board, a) if _duty(a, 2) else []
    lost = [u for u in _lost(conn, a) if u not in here and u not in users]
    late = _tell(conn, a, n, "shift", [u for u in here if u not in users], board, now)
    count = _tell(conn, a, n, to, [*users, *lost], board, now, again=to == "users")
    if count and to == "backup":
        conn.execute("UPDATE shift_alerts SET backup_told_at = ? WHERE notification_id = ?", (iso_utc(now), n["id"]))
    count += late
    if not a["plan"]["moved"]:
        _repeat(conn, a, now)
    notify._event(conn, n["id"], "escalated", iso_utc(now), step=1, count=count)
    _audit_step(conn, a, to, count)
    _waits(conn, n["id"], a, None, now)
    if not count:
        _as_today(conn, a, n)


def _as_today(conn: sqlite3.Connection, a: dict[str, Any], n: dict[str, Any]) -> int:
    """Nobody of the team can be reached: whoever would have been woken without a team is woken now. How many of them a channel reaches."""
    from .. import notify

    nid = n["id"]
    active = {r[0] for r in conn.execute("SELECT user_id FROM notification_recipients WHERE notification_id = ?", (nid,)).fetchall()} - {u for u, r in _told(conn, a).items() if r["told"]}
    if not a["as_today"]:
        a["as_today"] = 1
        conn.execute("UPDATE shift_alerts SET as_today = 1 WHERE notification_id = ?", (nid,))
        # what was sent decides, not the mark of this moment; a first dispatch that did not run yet reads `as_today` itself
        if active - _awake(conn, a) and not _pending(conn, nid, first=True):
            notify._enqueue(conn, "dispatch", nid, {"mode": "new", "shift": "rest", **_after(a["after_row"])})
    reach = Reachable(conn, set(notify._active_users(conn)))
    return sum(1 for u in active if reach.of(u)["reach"] != "none")


def _pending(conn: sqlite3.Connection, nid: str, first: bool = False) -> bool:
    for r in conn.execute("SELECT payload_json FROM notify_outbox WHERE notification_id = ? AND kind = 'dispatch'", (nid,)).fetchall():
        if not first or json.loads(r[0] or "{}").get("mode") in ("new", "renotify"):
            return True
    return False


def _on_way(conn: sqlite3.Connection, a: dict[str, Any]) -> bool:
    """A message about this alert waits to be sent: its own, or the one that speaks of several."""
    return _pending(conn, a["notification_id"]) or any(v == GATHER or _pending(conn, v) for v in {r["via"] for r in _told(conn, a).values() if r["via"]})


# ---------------------------------------------------------------- the beginning

def begin(conn: sqlite3.Connection, nid: str) -> None:
    """Called by notify when a row opened or its severity rose, after the ordinary dispatch was queued. Never raises: at worst the alert stays as without a team."""
    conn.execute("SAVEPOINT shift_alert")
    try:
        _open(conn, nid)
    except Exception:  # noqa: BLE001 - an alert is worth more than the rule about it
        conn.execute("ROLLBACK TO shift_alert")
        log.exception("shift rule failed for notification %s: told as without a team", nid)
        try:
            _give_back(conn, nid)
        except Exception:  # noqa: BLE001
            conn.execute("ROLLBACK TO shift_alert")
            log.exception("notification %s stays with whoever holds it", nid)
    conn.execute("RELEASE shift_alert")


def _open(conn: sqlite3.Connection, nid: str) -> None:
    from .. import notify

    if conn.execute("SELECT 1 FROM shift_teams WHERE closed_at IS NULL LIMIT 1").fetchone() is None:
        return
    n, st = _note(conn, nid), shift_settings.load(conn)
    if n is None or not st["enabled"] or n["severity"] not in SEVERITIES[st["alerts"]["severities"]] or (kind := safety_link.kind(conn) if n["source"] == safety_link.SOURCE else kind_of(n["source"])) is None:
        return
    now = notify.now_utc()
    if (old := _get(conn, nid)) is not None:
        _rose(conn, old, n, Board(conn), now)
        return
    if n["state"] != "open":
        return
    board = Board(conn)
    teams = safety_link.teams(conn, board) if n["source"] == safety_link.SOURCE else teams_for(board, kind, building_of(conn, n))
    if not teams:
        return
    take = min(t["take_minutes"] or st["alerts"]["steps"][1]["after"] for t in teams)
    # SHIFT-RISE-2820: whoever got the warning it was did not get the danger it became (a new alert has no row)
    before = conn.execute("SELECT COALESCE(MAX(rowid), 0) FROM notification_deliveries WHERE notification_id = ?", (nid,)).fetchone()[0]
    a: dict[str, Any] = {"notification_id": nid, "teams": [t["id"] for t in teams], "began_at": iso_utc(now), "after_row": before, "sends": 0, "as_today": 0, "next_step": None,
                         "plan": plan_of(st, take), "take_minutes": take}
    conn.execute("INSERT INTO shift_alerts(notification_id, kind, teams_json, began_at, after_row, take_minutes, plan_json) VALUES (?,?,?,?,?,?,?)",
                 (nid, kind, json.dumps(a["teams"]), a["began_at"], before, a["take_minutes"], json.dumps(a["plan"])))
    _steps(conn, a, n, board, now)


def _steps(conn: sqlite3.Connection, a: dict[str, Any], n: dict[str, Any], board: Board, now: dt.datetime) -> None:
    """From the beginning; a step in which nobody can be reached is skipped at once."""
    nid = n["id"]
    conn.execute("UPDATE notifications SET escalate_at = NULL WHERE id = ?", (nid,))
    if _step(conn, a, n, board, now, 0):
        _waits(conn, nid, a, 1, now)
    elif a["plan"]["moved"] and _both(conn, a, n, board, now):
        pass
    elif _step(conn, a, n, board, now, 1) or _as_today(conn, a, n):
        _waits(conn, nid, a, 2, now)
    else:
        _last(conn, a, n, board, now)


def _both(conn: sqlite3.Connection, a: dict[str, Any], n: dict[str, Any], board: Board, now: dt.datetime) -> int:
    """Nobody of the shift can be reached, and the time of the team is longer than the third step: the backup does not wait for that time, it is called with the managers."""
    count = _step(conn, a, n, board, now, 1) + _step(conn, a, n, board, now, 2)
    if count:
        _waits(conn, n["id"], a, None, now)
    return count


def _rose(conn: sqlite3.Connection, a: dict[str, Any], n: dict[str, Any], board: Board, now: dt.datetime) -> None:
    """Its severity rose while the shift already had it. Whoever was told hears it again; one that is held rings at the holder and the whole shift."""
    nid = n["id"]
    if a["done_at"] is None and a["taken_by"] is None:
        if n["state"] == "open":
            if a["next_step"] and not (a["plan"]["moved"] and a["next_step"] == "3"):  # there the managers heard already, and their reminder goes on
                conn.execute("UPDATE notifications SET escalate_at = NULL WHERE id = ?", (nid,))
            if users := [u for u, r in _told(conn, a).items() if r["told"]]:
                _ring(conn, a, users)
        return
    holder = a["taken_by"]
    if a["done_at"] is None and holder in board.active and not _left(board, a):
        step = {u: r["step"] for u, r in _told(conn, a).items()}
        if sum(_tell(conn, a, n, step.get(u, "shift"), [u], board, now, held=True, again=True) for u in dict.fromkeys([holder, *(_on_now(board, a) if _duty(a) else ())])):
            return
    release(conn, a, n, board, now, "severity_rose")


LONGEST = dt.timedelta(hours=26)  # a slot of a whole day, on the day the clock goes back


def _left(board: Board, a: dict[str, Any]) -> dt.datetime | None:
    """When the shift ended on which the holder took it, if they are not on now. The backup and the managers have no shift that ends."""
    if a["taken_by"] in _on_now(board, a):
        return None
    ends = [s.b for s in board.work(a["taken_by"]) if s.team_id in a["teams"] and a["taken_at"] < iso_utc(s.b) and s.a <= parse_utc(a["taken_at"]) and s.b <= board.now]
    return max(ends, default=None)


def _taken_off(conn: sqlite3.Connection, board: Board, a: dict[str, Any]) -> bool:
    """The holder was told as a worker of a shift, and is no longer in the plan of that shift: replaced, absent, or out of the team. Whose shift just ended keeps it
    (`_left`); the backup and the managers hold it without a shift."""
    from .. import notify

    holder, told = a["taken_by"], _told(conn, a).get(a["taken_by"])
    teams = [board.teams[t] for t in a["teams"] if t in board.teams]
    if (told is None or told["step"] != "shift" or not teams or told["at"] < iso_utc(board.now - LONGEST) or holder in _on_now(board, a)
            or any(holder in (t["backup_user_id"], t["manager_user_id"]) for t in teams) or holder in notify.managers(conn)):
        return False
    return not any(s.team_id in a["teams"] and iso_utc(s.a) <= told["at"] < iso_utc(s.b) for s in board.work(holder))


def _told_since(conn: sqlite3.Connection, a: dict[str, Any], since: dt.datetime) -> set[str]:
    return {u for u, r in _told(conn, a).items() if r["at"] >= iso_utc(since)}


def release(conn: sqlite3.Connection, a: dict[str, Any], n: dict[str, Any], board: Board, now: dt.datetime, why: str) -> None:
    """Nobody holds it any more: open again, and the steps from the beginning. Everybody may be told once more."""
    from ...audit import audit
    from .. import notify

    nid, holder = n["id"], a["taken_by"]
    if n["state"] not in ("open", "acknowledged"):
        return
    last = conn.execute("SELECT COALESCE(MAX(rowid), 0) FROM notification_deliveries").fetchone()[0]
    a |= {"began_at": iso_utc(now), "after_row": last, "taken_by": None, "taken_at": None, "done_by": None, "done_at": None, "as_today": 0, "next_step": None, "next_at": None}
    conn.execute("DELETE FROM shift_alert_people WHERE notification_id = ? AND at >= ?", (nid, a["began_at"]))  # told in this very second: tell again
    conn.execute("UPDATE shift_alerts SET began_at = ?, after_row = ?, taken_by = NULL, taken_at = NULL, done_by = NULL, done_at = NULL, as_today = 0, backup_told_at = NULL, "
                 "next_step = NULL, next_at = NULL WHERE notification_id = ?", (a["began_at"], last, nid))
    conn.execute("UPDATE notifications SET state = 'open', acked_at = NULL, acked_by = NULL, escalation_step = 0 WHERE id = ?", (nid,))
    conn.execute("UPDATE notification_recipients SET read_at = NULL WHERE notification_id = ?", (nid,))
    audit(conn, actor=None, action="shift.alert.release", decision="allowed", resource_type="notification", resource_id=nid, details={"reason": why, "held_by": holder})
    if why == "severity_rose" and n["state"] == "acknowledged" and n["severity"] == "critical":  # ALERTS-REACH-2820: the words of the event speak of a danger only
        notify._event(conn, nid, "reopened", iso_utc(now), by=n["acked_by"] or holder)
    notify._frames(conn, nid, [{"type": "notification_state", "payload": {"id": nid, "state": "open"}}])
    _steps(conn, a, {**n, "state": "open"}, board, now)


# ---------------------------------------------------------------- the steps

_failed: dict[str, int] = {}  # notification id -> ticks in a row its step failed in this process


def _without_team(conn: sqlite3.Connection, nid: str, now: dt.datetime) -> None:
    """The step fails again and again: give the alert back to the ordinary pipeline, by statements that need nothing of the plan."""
    from .. import notify

    conn.execute("UPDATE shift_alerts SET next_step = NULL, next_at = NULL, as_today = 1 WHERE notification_id = ?", (nid,))
    conn.execute("UPDATE notifications SET escalate_at = ? WHERE id = ? AND state = 'open'", (iso_utc(now), nid))
    row = conn.execute("SELECT after_row FROM shift_alerts WHERE notification_id = ?", (nid,)).fetchone()
    notify._enqueue(conn, "dispatch", nid, {"mode": "new", "shift": "rest", **_after(row[0] if row else None)})


def tick(conn: sqlite3.Connection) -> int:
    """Beside the escalation tick (every 10 seconds), in its write transaction: the steps whose time has come, and those whose people were not reached."""
    from .. import notify

    now, board, done, later = notify.now_utc(), None, 0, []  # type: ignore[var-annotated]
    for r in conn.execute("SELECT a.* FROM shift_alerts a JOIN notifications n ON n.id = a.notification_id WHERE a.done_at IS NULL AND "
                          "((a.taken_by IS NULL AND n.state = 'open') OR (a.taken_by IS NOT NULL AND n.state = 'acknowledged')) ORDER BY a.began_at, a.rowid").fetchall():
        a = _row(r)
        conn.execute("SAVEPOINT shift_step")
        kept = len(later)
        try:
            board = board or Board(conn)
            _widen(conn, a, board)
            done += _held(conn, a, board, now, later) if a["taken_by"] else _advance(conn, a, board, now, later)
            _failed.pop(a["notification_id"], None)
        except Exception:  # noqa: BLE001 - one alert never stops the others; it is tried again at the next tick, and then goes on without the team
            conn.execute("ROLLBACK TO shift_step")
            del later[kept:]
            nid = a["notification_id"]
            _failed[nid] = _failed.get(nid, 0) + 1
            if _failed[nid] <= FAILURES:
                log.exception("shift step failed for notification %s", nid)
            if _failed[nid] >= FAILURES and not a["taken_by"] and (a["next_step"] or not a["as_today"]):  # otherwise it went back already
                del _failed[nid]
                _without_team(conn, nid, now)
        conn.execute("RELEASE shift_step")
    if later:
        conn.execute("SAVEPOINT shift_gather")
        try:
            _gather(conn, later)
        except Exception:  # noqa: BLE001 - then each alert rings for itself
            conn.execute("ROLLBACK TO shift_gather")
            log.exception("the alerts of a shift that came on could not be put together")
            _alone(conn, [(a, held, users) for a, _n, users, held in later])
        conn.execute("RELEASE shift_gather")
    return done


def _alive(conn: sqlite3.Connection, a: dict[str, Any]) -> bool:
    """Somebody who was told has a message that left or is still on its way."""
    told = _told(conn, a)
    return _on_way(conn, a) or any(r["mode"] == "escalate" and r["status"] in GOING and r["user_id"] in told for r in _sends(conn, a))


def _heard(conn: sqlite3.Connection, a: dict[str, Any], since: set[str], now: dt.datetime) -> bool:
    """After the end of a shift: a message to one of them left, or is on its way for less than the time to take an alert (a restart forgets what waits for a retry)."""
    if _on_way(conn, a):
        return True
    told = _told(conn, a)
    fresh = any(told[u]["at"] > iso_utc(now - dt.timedelta(minutes=a["take_minutes"])) for u in since)
    return any(r["mode"] == "escalate" and r["user_id"] in since and r["status"] in (GOING if fresh else ("sent",)) for r in _sends(conn, a))


def _widen(conn: sqlite3.Connection, a: dict[str, Any], board: Board) -> None:
    """SAFETY-LINK-SHIFT-2870: nobody of the teams that have it is on shift any more: the teams that do have somebody are added, and hear it as a shift that came."""
    n = _note(conn, a["notification_id"])
    if n is None or n["source"] != safety_link.SOURCE or not board.settings["enabled"] or not (more := safety_link.more_teams(conn, board, a["teams"])):
        return
    a["teams"] = [*a["teams"], *more]
    conn.execute("UPDATE shift_alerts SET teams_json = ? WHERE notification_id = ?", (json.dumps(a["teams"]), n["id"]))


def _held(conn: sqlite3.Connection, a: dict[str, Any], board: Board, now: dt.datetime, later: list[Any]) -> int:
    """An alert in somebody's care: is the holder there, did the one it was passed to open it, has the holder's shift ended."""
    nid, holder = a["notification_id"], a["taken_by"]
    n = _note(conn, nid)
    if n is None:
        return 0
    if holder not in board.active or (board.settings["enabled"] and _taken_off(conn, board, a)):
        release(conn, a, n, board, now, "holder_disabled" if holder not in board.active else "holder_left")
        return 1
    if a["next_step"] == "holder":
        if conn.execute("SELECT read_at FROM notification_recipients WHERE notification_id = ? AND user_id = ?", (nid, holder)).fetchone()[0]:
            _waits(conn, nid, a, None, now)
            return 0
        sent = _sends(conn, a, holder)
        if a["next_at"] <= iso_utc(now) or (sent and not _pending(conn, nid) and not any(r["status"] in GOING for r in sent)):
            release(conn, a, n, board, now, "not_opened")
            return 1
        return 0
    if not board.settings["enabled"] or (ended := _left(board, a)) is None:
        return 0
    since = _told_since(conn, a, ended)
    if not since:  # from here on only what is sent about the end of the shift counts
        a["after_row"] = conn.execute("SELECT COALESCE(MAX(rowid), 0) FROM notification_deliveries").fetchone()[0]
        conn.execute("UPDATE shift_alerts SET after_row = ? WHERE notification_id = ?", (a["after_row"], nid))
    told = _tell(conn, a, n, "shift", [u for u in _on_now(board, a) if u not in since], board, now, held=True, again=True, later=later)
    if not told and not _heard(conn, a, since, now):  # nobody of the next shift, or no message to them left: the people of the other steps, and the managers in any case
        from .. import notify

        rest = [(s["to"], _step_people(conn, a, n, board, i)) for i, s in enumerate(a["plan"]["steps"]) if s["to"] != "shift"]
        if all(to != "managers" for to, _u in rest):
            rest.append(("managers", notify.escalation_targets(conn, nsettings.load(conn)["escalation"], n)))
        for step, people in rest:
            if told := _tell(conn, a, n, step, [u for u in people if u not in since and u != holder], board, now, held=True, again=True, later=later):
                break
    if told:
        _audit_step(conn, a, "shift_ended", told)
    return int(told > 0)


def _came(conn: sqlite3.Connection, a: dict[str, Any], n: dict[str, Any], board: Board, now: dt.datetime, later: list[Any]) -> int:
    """An alert that nobody took, and people who came on duty after it was told: the next shift, or a replacement in the middle. Each hears of it once in a shift."""
    if not _duty(a):
        return 0
    told, new = _told(conn, a), []
    for t in a["teams"]:
        for s in board.running(t) if t in board.teams else ():
            new += [u for u in s.people if u in board.active and (u not in told or told[u]["at"] < iso_utc(s.a))]
    count = _tell(conn, a, n, "shift", new, board, now, again=True, later=later) if new else 0
    if count:
        _audit_step(conn, a, "shift_came", count)
    return count


def _advance(conn: sqlite3.Connection, a: dict[str, Any], board: Board, now: dt.datetime, later: list[Any]) -> int:
    from .. import notify

    nid = a["notification_id"]
    n = _note(conn, nid)
    if n is None:
        return 0
    if not board.settings["enabled"]:  # switched off while it was open: as if there were no teams
        if not a["as_today"]:
            _as_today(conn, a, n)
        if a["next_step"]:
            if a["next_step"] == "2" and a["plan"]["moved"]:  # the managers were to come next: they are called as for an alert without a team
                conn.execute("UPDATE notifications SET escalation_step = 0, escalate_at = ? WHERE id = ?", (notify._escalate_at(conn, n["severity"], now, n["source"]), nid))
            _waits(conn, nid, a, 2, now)
        came = 0
    else:
        came = _came(conn, a, n, board, now, later)
    reached = _alive(conn, a)
    due = a["next_at"] is not None and a["next_at"] <= iso_utc(now)
    if not due and (reached or a["as_today"]):
        return int(came > 0)
    if a["next_step"] == "2" and board.settings["enabled"]:
        if a["plan"]["moved"] and not reached and _both(conn, a, n, board, now):
            return 1
        if _step(conn, a, n, board, now, 1):
            _waits(conn, nid, a, 2, now)
        elif reached:
            _last(conn, a, n, board, now)  # the people of the first step have it and did not take it; the second is skipped
        elif _as_today(conn, a, n):
            _waits(conn, nid, a, 2, now)
        else:
            _last(conn, a, n, board, now)
        return 1
    if not reached and not a["as_today"]:
        _as_today(conn, a, n)
    if a["next_step"]:
        _last(conn, a, n, board, now)
    return 1


# ---------------------------------------------------------------- the dispatch

@dataclass
class Route:
    """Who one dispatch of a shift's alert wakes, by channel."""
    item: str | None
    told: frozenset[str]
    others: bool

    def channels(self, policy: dict[str, bool]) -> dict[str, bool]:
        if self.item == "step":  # people on duty: the app and a confirmed WhatsApp, whatever the source's own channels are
            return {c: True for c in WAKING}
        if self.item == "inbox":
            return {}
        return {c: v for c, v in policy.items() if c in WAKING} if self.item == "rest" else policy

    def users(self, channel: str, users: list[str]) -> list[str]:
        if self.item == "step" or channel not in WAKING:
            return users
        return [u for u in users if u not in self.told] if self.others or self.item == "rest" else []


def route(conn: sqlite3.Connection, nid: str, mode: str, item: dict[str, Any]) -> Route | None:
    """None = nothing of a shift in this dispatch. An error in here is None too: the alert is sent as without a team."""
    try:
        return _route(conn, nid, mode, item)
    except Exception:  # noqa: BLE001 - an alert is worth more than the rule about it
        log.exception("shift rule failed for the sending of notification %s", nid)
        return None


def _route(conn: sqlite3.Connection, nid: str, mode: str, item: dict[str, Any]) -> Route | None:
    if mode not in ("new", "renotify") and item.get("shift") != "step":
        return Route("step", frozenset(), True) if item.get("shift") == "waiting" else None
    a = _get(conn, nid)
    if a is None:  # the message that speaks of several alerts rings once, by its own dispatch (`tell.waiting`)
        waiting = conn.execute("SELECT 1 FROM notifications WHERE id = ? AND source IN (?,?,?)", (nid, WAITING, SAFETY_WAITING, EVENT_WAITING)).fetchone()
        return Route("inbox", frozenset(), True) if waiting else None
    if mode == "renotify" and item.get("shift") is None and not _runs(conn):  # switched off meanwhile: whoever it told hears it with everybody
        return None
    n = _note(conn, nid)
    told = frozenset(u for u, r in _told(conn, a).items() if r["told"]) | (_awake(conn, a) if item.get("shift") == "rest" else frozenset())
    beside = n is not None and (rings_everyone(conn, n) or (n["source"] == safety_link.SOURCE and safety_link.wakes(conn)))
    return Route(item.get("shift"), told, bool(a["as_today"]) or beside)


def was_told(conn: sqlite3.Connection, nid: str | None, user_id: str) -> bool:
    return conn.execute("SELECT 1 FROM shift_alert_people WHERE (notification_id = ? OR via = ?) AND user_id = ?", (nid, nid, user_id)).fetchone() is not None


# ---------------------------------------------------------------- one person takes it

def _row(r: sqlite3.Row) -> dict[str, Any]:
    return {**dict(r), "teams": json.loads(r["teams_json"]), "plan": json.loads(r["plan_json"])}


def _get(conn: sqlite3.Connection, nid: str) -> dict[str, Any] | None:
    r = conn.execute("SELECT * FROM shift_alerts WHERE notification_id = ?", (nid,)).fetchone()
    return _row(r) if r else None


def may_stop(conn: sqlite3.Connection, nid: str, user_id: str | None) -> bool:
    """May an acknowledge of this person stop the steps: the shift, the backup and the managers of the team, the alert managers, and whoever the alert woke.
    Anybody else only marks it as read: they were not woken, so nobody may count on them."""
    a = _get(conn, nid)
    if a is None or not user_id or a["as_today"]:
        return True
    if was_told(conn, nid, user_id) or user_id in _awake(conn, a) or user_id == a["taken_by"]:
        return True
    from .. import notify

    board = Board(conn)
    if user_id not in board.active:
        return False
    crew = {u for t in a["teams"] if t in board.teams for u in (board.teams[t]["backup_user_id"], board.teams[t]["manager_user_id"])}
    return user_id in crew or user_id in _on_now(board, a) or user_id in notify.managers(conn)


def claim(conn: sqlite3.Connection, nid: str, user_id: str | None, stamp: str) -> bool:
    """The one statement that decides who holds the alert. False = the notification is not a shift's, or nobody in particular acknowledged it."""
    from ...audit import audit

    if not user_id or conn.execute("SELECT 1 FROM shift_alerts WHERE notification_id = ?", (nid,)).fetchone() is None:
        return False
    if conn.execute("UPDATE shift_alerts SET taken_by = ?, taken_at = ?, next_step = NULL, next_at = NULL WHERE notification_id = ? AND taken_by IS NULL", (user_id, stamp, nid)).rowcount == 1:
        audit(conn, actor=principal_of(conn, user_id), action="shift.alert.take", decision="allowed", resource_type="notification", resource_id=nid, details={})
    return True


def _runs(conn: sqlite3.Connection) -> bool:
    """The area is on and has a team: a rise of an alert that it has is its business (`_rose`)."""
    return shift_settings.load(conn)["enabled"] and conn.execute("SELECT 1 FROM shift_teams WHERE closed_at IS NULL LIMIT 1").fetchone() is not None


def _let_go(conn: sqlite3.Connection, nid: str) -> None:
    """To everybody from now on, and also to whom the shift told before: they heard of a warning, not of a danger."""
    from .. import notify

    stamp = iso_utc(notify.now_utc())
    conn.execute("DELETE FROM shift_alert_people WHERE notification_id = ? AND at >= ?", (nid, stamp))
    conn.execute("UPDATE shift_alerts SET began_at = ?, after_row = (SELECT COALESCE(MAX(rowid), 0) FROM notification_deliveries), taken_by = NULL, taken_at = NULL, done_by = NULL, done_at = NULL, "
                 "as_today = 1, backup_told_at = NULL, next_step = NULL, next_at = NULL WHERE notification_id = ?", (stamp, nid))


def _give_back(conn: sqlite3.Connection, nid: str) -> None:
    """The rule failed for a critical alert: it does not stay with a person whom nobody told, nor with the steps of the shift. The dispatch that waits goes to everybody."""
    from .. import notify

    n = _note(conn, nid)
    if n is not None and n["state"] in ("open", "acknowledged") and n["severity"] == "critical":
        _let_go(conn, nid)
        conn.execute("UPDATE notifications SET state = 'open', acked_at = NULL, acked_by = NULL, escalate_at = COALESCE(escalate_at, ?) WHERE id = ?", (notify._escalate_at(conn, "critical", notify.now_utc(), n["source"]), nid))
        if n["state"] == "acknowledged":  # ALERTS-REACH-2820: the timeline says who had taken the warning, as in `notify._fold`
            notify._event(conn, nid, "reopened", iso_utc(notify.now_utc()), by=n["acked_by"])


def keeps(conn: sqlite3.Connection, nid: str) -> bool:
    """ALERTS-REACH-2820: an acknowledged alert became critical. True = a person has it, and `begin` tells them and the shift. False = the ordinary pipeline
    opens it again; what a shift had that does not run any more is let go, so that it goes to everybody. An error is False."""
    try:
        a = _get(conn, nid)
        if a is None or a["taken_by"] is None:
            return False
        if _runs(conn):
            return True
        _let_go(conn, nid)
    except Exception:  # noqa: BLE001 - whatever fails in here, the alert becomes critical
        log.exception("shift rule failed for notification %s: told as without a team", nid)
    return False


def supersedes(conn: sqlite3.Connection, row: sqlite3.Row) -> bool:
    """An alert in somebody's care whose source never says that it ended: the next one is a new alert, as it is after an acknowledge without a shift."""
    from ..notify_policy import BY_KEY

    src = BY_KEY.get(row["source"])
    return row["state"] == "acknowledged" and not (src and src.resolves) and _get(conn, row["id"]) is not None


def state_of(a: dict[str, Any], n: dict[str, Any]) -> str:
    if a["done_at"]:
        return "done"
    if n["state"] == "resolved" and not (a["taken_by"] and n["resolution"] == "superseded"):
        return "ended"
    return "taken" if a["taken_by"] else "waiting"


def take(conn: sqlite3.Connection, a: dict[str, Any], user_id: str) -> str:
    from .. import notify

    nid = a["notification_id"]
    row = conn.execute("SELECT * FROM notifications WHERE id = ?", (nid,)).fetchone()
    state = state_of(a, dict(row))
    if state in ("done", "ended"):
        return "closed"
    if state == "waiting":
        stamp = iso_utc(notify.now_utc())
        conn.execute("INSERT OR IGNORE INTO notification_recipients(notification_id, user_id, decision, added_at) VALUES (?,?,'shift',?)", (nid, user_id, stamp))
        if row["state"] == "open":
            notify._ack_state(conn, row, user_id)  # it claims the alert
        else:
            claim(conn, nid, user_id, stamp)
        return "taken" if _get(conn, nid)["taken_by"] == user_id else "taken_by_other"  # type: ignore[index]
    if a["taken_by"] == user_id:
        if a["next_step"] == "holder":  # it was passed to them, and now they have it
            _opened(conn, nid, user_id)
        return "already_mine"
    return "taken_by_other"


def _opened(conn: sqlite3.Connection, nid: str, user_id: str) -> None:
    from .. import notify

    conn.execute("UPDATE shift_alerts SET next_step = NULL, next_at = NULL WHERE notification_id = ? AND taken_by = ?", (nid, user_id))
    conn.execute("UPDATE notification_recipients SET read_at = COALESCE(read_at, ?) WHERE notification_id = ? AND user_id = ?", (iso_utc(notify.now_utc()), nid, user_id))


def take_over(conn: sqlite3.Connection, a: dict[str, Any], user_id: str, now: dt.datetime) -> bool:
    """The next shift takes what the last one left. Exactly one person gets it."""
    if conn.execute("UPDATE shift_alerts SET taken_by = ?, taken_at = ?, next_step = NULL, next_at = NULL WHERE notification_id = ? AND taken_by = ? AND taken_at = ? AND done_at IS NULL",
                    (user_id, iso_utc(now), a["notification_id"], a["taken_by"], a["taken_at"])).rowcount != 1:
        return False
    conn.execute("UPDATE notifications SET acked_by = ? WHERE id = ?", (user_id, a["notification_id"]))
    _moved(conn, a["notification_id"], user_id)
    return True


def pass_on(conn: sqlite3.Connection, a: dict[str, Any], n: dict[str, Any], to: str, actor: str, board: Board, now: dt.datetime) -> bool:
    """Give it to another person; False when it is not held any more by whom the caller saw. They are woken as people on duty are, and have to open it."""
    nid, stamp = a["notification_id"], iso_utc(now)
    if conn.execute("UPDATE shift_alerts SET taken_by = ?, taken_at = ? WHERE notification_id = ? AND taken_by = ? AND done_at IS NULL", (to, stamp, nid, a["taken_by"])).rowcount != 1:
        return False
    conn.execute("UPDATE shift_alerts SET next_step = NULL, next_at = NULL WHERE notification_id = ?", (nid,))
    conn.execute("INSERT OR IGNORE INTO notification_recipients(notification_id, user_id, decision, added_at) VALUES (?,?,'shift',?)", (nid, to, stamp))
    if to != actor and n["state"] == "acknowledged":
        last = conn.execute("SELECT COALESCE(MAX(rowid), 0) FROM notification_deliveries").fetchone()[0]
        a |= {"after_row": last}
        conn.execute("UPDATE shift_alerts SET after_row = ?, next_step = 'holder', next_at = ? WHERE notification_id = ?", (last, iso_utc(now + dt.timedelta(minutes=a["take_minutes"])), nid))
        step = _told(conn, a).get(to)
        _tell(conn, a, n, step["step"] if step else "shift", [to], board, now, held=True, again=True)
        conn.execute("UPDATE notification_recipients SET read_at = NULL WHERE notification_id = ? AND user_id = ?", (nid, to))
    conn.execute("UPDATE notifications SET acked_by = ? WHERE id = ?", (to, nid))
    _moved(conn, nid, to)
    return True


def finish(conn: sqlite3.Connection, a: dict[str, Any], user_id: str, now: dt.datetime) -> bool:
    """Handled. A condition that can tell when it ends (a sensor, a door) still ends by itself: closing it here would open it again a minute later."""
    from .. import notify
    from ..notify_policy import BY_KEY, get_policy

    nid = a["notification_id"]
    if conn.execute("UPDATE shift_alerts SET done_by = ?, done_at = ? WHERE notification_id = ? AND taken_by = ? AND done_at IS NULL", (user_id, iso_utc(now), nid, a["taken_by"])).rowcount != 1:
        return False
    row = conn.execute("SELECT * FROM notifications WHERE id = ?", (nid,)).fetchone()
    src = BY_KEY.get(row["source"])
    if row["state"] != "resolved" and not (src and src.resolves):
        notify._resolve(conn, row, get_policy(conn, row["source"]) or {}, now, "acknowledged", None, notice=False)
    else:
        _moved(conn, nid, a["taken_by"])
    return True


def _moved(conn: sqlite3.Connection, nid: str, holder: str) -> None:
    from .. import notify

    state = conn.execute("SELECT state FROM notifications WHERE id = ?", (nid,)).fetchone()[0]
    notify._frames(conn, nid, [{"type": "notification_state", "payload": {"id": nid, "state": state, "acked_by_display": notify._display(conn, holder)}}])


# ---------------------------------------------------------------- reading

class Viewer:
    """The alerts of shifts as one person sees them: who was told, and who reads one of the teams."""

    def __init__(self, conn: sqlite3.Connection, board: Board, rights: Any):
        self.conn, self.board, self.rights, self.me = conn, board, rights, rights.me
        self.reach = Reach(conn, rights.principal)

    def sees(self, a: dict[str, Any], n: dict[str, Any]) -> bool:
        mine = was_told(self.conn, a["notification_id"], self.me) or a["taken_by"] == self.me or any(t in self.board.teams and self.rights.reads(self.board.teams[t]) for t in a["teams"])
        return self.rights.alive and mine and self.reach.can_see(n)

    def get(self, nid: str) -> tuple[dict[str, Any], dict[str, Any]] | None:
        a = _get(self.conn, nid)
        n = _note(self.conn, nid) if a else None
        return (a, n) if a and n and self.sees(a, n) else None

    def rows(self, only_open: bool, limit: int = 100) -> list[tuple[dict[str, Any], dict[str, Any]]]:
        sql = "SELECT a.* FROM shift_alerts a JOIN notifications n ON n.id = a.notification_id"
        if only_open:
            sql += " WHERE a.done_at IS NULL AND (n.state != 'resolved' OR (a.taken_by IS NOT NULL AND n.resolution = 'superseded'))"
        out = []
        for r in self.conn.execute(sql + " ORDER BY a.began_at DESC, a.rowid DESC LIMIT 500").fetchall():
            a = _row(r)
            n = _note(self.conn, a["notification_id"])
            if n and self.sees(a, n):
                out.append((a, n))
                if len(out) == limit:
                    break
        return out

    def manages(self, a: dict[str, Any]) -> bool:
        return any(t in self.board.teams and self.rights.manages(self.board.teams[t]) for t in a["teams"])

    def may_take(self, a: dict[str, Any], n: dict[str, Any]) -> bool:
        crew = {u for t in a["teams"] if t in self.board.teams for u in (self.board.teams[t]["backup_user_id"], self.board.teams[t]["manager_user_id"])}
        if a["taken_by"] and a["taken_by"] != self.me:
            ended = _left(self.board, a)
            return ended is not None and (self.me in _on_now(self.board, a) or self.me in _told_since(self.conn, a, ended))
        return was_told(self.conn, n["id"], self.me) or self.me in crew or self.me in _on_now(self.board, a) or a["taken_by"] == self.me

    def pass_to(self, a: dict[str, Any], n: dict[str, Any]) -> list[str]:
        backups = [self.board.teams[t]["backup_user_id"] for t in a["teams"] if t in self.board.teams]
        reach = Reachable(self.conn, self.board.active)  # nobody can count on a person whom no channel reaches; to oneself it needs none
        return [u for u in dict.fromkeys([*_on_now(self.board, a), *backups]) if u and u in self.board.active and u != a["taken_by"] and _sees(self.conn, u, n)
                and (u == self.me or reach.of(u)["reach"] != "none")]

    def _people(self, a: dict[str, Any]) -> list[dict[str, Any]]:
        nid = a["notification_id"]
        read = {r[0]: r[1] for r in self.conn.execute("SELECT user_id, read_at FROM notification_recipients WHERE notification_id = ?", (nid,)).fetchall()}
        sent: dict[str, str] = {}
        failed: set[str] = set()
        for r in self.conn.execute("SELECT user_id, status, COALESCE(sent_at, created_at) AS at, created_at FROM notification_deliveries WHERE notification_id = ? AND mode = 'escalate' "
                                   "UNION ALL SELECT d.user_id, d.status, COALESCE(d.sent_at, d.created_at), d.created_at FROM shift_alert_people p JOIN notification_deliveries d "
                                   "ON d.notification_id = p.via AND d.user_id = p.user_id WHERE p.notification_id = ? AND d.mode = 'escalate' ORDER BY created_at DESC", (nid, nid)).fetchall():
            if r["status"] in ("queued", "sent", "retry"):
                sent[r["user_id"]] = r["at"]
            else:
                failed.add(r["user_id"])
        out = []
        waits = _on_way(self.conn, a)
        for u, r in {r["user_id"]: r for r in self.conn.execute("SELECT * FROM shift_alert_people WHERE notification_id = ? ORDER BY at, rowid", (nid,)).fetchall()}.items():
            if u == a["taken_by"]:
                status, at = "taken", a["taken_at"]
            elif read.get(u):
                status, at = "read", read[u]
            elif r["told"] and (u in sent or (waits and u not in failed)):
                status, at = "sent", sent.get(u, r["at"])
            else:
                status, at = "not_reached", r["at"]
            out.append({**self.board.person(u, self.me), "step": r["step"], "status": status, "at": at})  # type: ignore[dict-item]
        return out

    def view(self, a: dict[str, Any], n: dict[str, Any]) -> dict[str, Any]:
        from .. import notify

        shown = self.reach.shown(n)
        state, mine = state_of(a, n), a["taken_by"] == self.me
        words: dict[str, Any] = {"title": shown["title"], "body": shown.get("body"), "place_name": shown.get("place")}
        notify._in_reader_language(self.conn, self.rights.principal, shown, words)
        step = None
        if state == "waiting" and a["next_step"]:
            i = int(a["next_step"]) - 1
            names = _step_people(self.conn, a, n, self.board, i)
            step = {"step": a["plan"]["steps"][i]["to"], "at": a["next_at"], "names": [self.board.person(u, self.me)["name"] for u in dict.fromkeys(names) if u and u in self.board.active]}  # type: ignore[index]
        holds = state == "taken" and (mine or self.manages(a))
        to = self.pass_to(a, n) if holds else []
        return {"notification_id": n["id"], "title": words["title"], "place_name": words["place_name"], "severity": n["severity"], "kind": a["kind"], "first_at": n["first_at"],
                "link": shown["link"], "state": state, "teams": [{"id": t, "name": self.board.teams[t]["name"]} for t in a["teams"] if t in self.board.teams], "people": self._people(a),
                "taken_by": self.board.person(a["taken_by"], self.me), "taken_at": a["taken_at"], "next_step": step, "backup_told_at": a["backup_told_at"],
                "done_by": self.board.person(a["done_by"], self.me), "done_at": a["done_at"], "can_take": (state == "waiting" or (state == "taken" and (not mine or a["next_step"] == "holder"))) and self.may_take(a, n),
                "open_by": a["next_at"] if state == "taken" and a["next_step"] == "holder" else None,
                "can_pass": bool(to), "can_done": holds, "pass_to": [self.board.person(u, self.me) for u in to]}


# ---------------------------------------------------------------- the steps, before and after they are saved

def steps_now(conn: sqlite3.Connection, board: Board, me: str, alerts: dict[str, Any]) -> list[dict[str, Any]]:
    """An alert that began now, team by team, with these steps: when each step comes and who is told by name. It follows `_steps` and `_advance`; whether a
    person may see one certain alert is not known here."""
    from .. import notify

    reach, esc, out = Reachable(conn, board.active), nsettings.load(conn)["escalation"], []
    managers = notify.managers(conn) if esc["to"] == "managers" else list(esc["to"])
    for t in board.teams.values():
        plan = plan_of({"alerts": alerts}, t["take_minutes"])
        who = {"shift": board.on_now(t["id"]), "backup": [t["backup_user_id"]] if t["backup_user_id"] else [], "managers": managers}
        steps = []
        for s in plan["steps"]:
            people = [u for u in dict.fromkeys(s["users"] if s["to"] == "users" else who[s["to"]]) if u in board.active]
            steps.append({"to": s["to"], "people": [{**board.person(u, me), "reach": reach.of(u)["reach"]} for u in people]})  # type: ignore[dict-item]
        heard, seen = [], set()
        for s in steps:  # who was told in an earlier step is not a new recipient, unless they were chosen by name
            fresh = {p["user_id"] for p in s["people"] if p["reach"] != "none" and (s["to"] == "users" or p["user_id"] not in seen)}
            heard.append(bool(fresh))
            seen |= fresh
        at_once = plan["moved"] and not heard[0]  # `_both`
        after = [0, 0, 0] if at_once else [0, plan["steps"][1]["after"] if heard[0] else 0, plan["steps"][2]["after"] if heard[1] or not heard[0] else plan["steps"][1]["after"]]
        works = [True, plan["escalate"] or not heard[0], plan["escalate"]]
        for s, minutes, ok, on in zip(steps, after, heard, works, strict=True):
            s |= {"after": minutes, "at": iso_utc(board.now + dt.timedelta(minutes=minutes)), "skipped": not ok, "off": not on}
        out.append({"team": {"id": t["id"], "name": t["name"]}, "covers": board.covers(t["id"]), "steps": steps, "everyone": not heard[0] and not heard[1] and not (at_once and heard[2])})
    return out


# ---------------------------------------------------------------- before a team is saved

def _stored(conn: sqlite3.Connection, kind: str) -> list[tuple[str, str | None]]:
    """The sources of a kind as an alert is stored with them, and the device each of them speaks of: every generator has its own (generator_alerts.source_of)."""
    from .. import generator_store

    devices = [d["id"] for d in generator_store.live_devices_brief(conn)] if kind == "generator" else []
    return [(f"{s}@{d}", d) for d in devices for s in sources_of(kind)] or [(s, None) for s in sources_of(kind)]  # a team may be made before the generator is there


def _audience(conn: sqlite3.Connection, policy: dict[str, Any], source: str, fit: set[str], subject: str | None = None) -> set[str]:
    """Whom the source's own rule addresses, before the rights. A rule that chooses by the subject answers for the source when it can, else everybody who fits."""
    from .. import notify
    from ..notify_policy import BY_KEY, effective_recipients

    rec = effective_recipients(policy, nsettings.failures_audience(conn))
    rule = rec.get("rule") or "scope"
    if rule == "scope":
        return fit
    fn = notify.RECIPIENT_RULES.get(rule)
    if fn is None:
        return set(rec.get("user_ids") or ())
    try:
        return set(fn(conn, {"source": source, "severity": policy["severity"], "category": policy["category"], "subject_kind": BY_KEY[source].subject, "subject_id": subject,
                             "origin": {}, "params": {}, "initiator_user_id": None}))
    except Exception:  # noqa: BLE001 - a rule that needs a real subject
        return fit


def impact(conn: sqlite3.Connection, board: Board, me: str, kinds: list[str], people: list[str]) -> dict[str, Any]:
    """Who is woken today by the alerts of these kinds and will find them in the inbox only, who begins to be woken, and who cannot see them at all.

    A policy's audience is worked out for a source as a whole (its rule and the right its subjects need at the installation): the rights of one camera or one
    device are judged for every alert when it comes."""
    from ..notify_policy import BY_KEY, base_key, default_row, get_policy

    st = board.settings["alerts"]
    reach, stop, start, unseen = Reachable(conn, board.active), {}, {}, {}  # type: ignore[var-annotated]
    ways = {u: reach.of(u) for u in board.active}
    every = [c for c in choices(conn) if c["kind"] in kinds and (c["rule"] or c["severity"] in SEVERITIES[st["severities"]])]
    rules = [c for c in every if c["rule"]]
    full = {c["key"] for c in every if c["on"]} | ({"rule.alert"} if rules and all(c["on"] for c in rules) else set())
    for kind in kinds:
        woken: set[str] = set()
        stopped: set[str] = set()  # woken today by an alert of the kind that is not marked
        sees: set[str] = set()
        for source, subject in _stored(conn, kind):
            known = subject is None or conn.execute("SELECT 1 FROM notify_policies WHERE source = ?", (source,)).fetchone()
            policy = get_policy(conn, source) if known else default_row(BY_KEY[source])  # a question writes no row for a generator that sent nothing yet
            if policy is None or not policy["enabled"] or policy["severity"] not in SEVERITIES[st["severities"]]:
                continue
            channels = policy["channels"]
            fit = {u for u in board.active if _could_see(conn, u, BY_KEY[source])}
            sees |= fit
            for u in fit & _audience(conn, policy, source, fit, subject):
                w = ways[u]
                if ((channels.get("app") or channels.get("webpush")) and w["app"]) or (channels.get("whatsapp") and w["whatsapp"] == "connected"):
                    woken.add(u)
                    if base_key(source) not in full:
                        stopped.add(u)
        if not sees:
            continue
        for u in stopped - set(people):
            stop.setdefault(u, []).append(kind)
        for u in people:
            if u in board.active and u not in sees:
                unseen.setdefault(u, []).append(kind)
            elif u in board.active and u not in woken:
                start.setdefault(u, []).append(kind)

    def shape(d: dict[str, list[str]]) -> list[dict[str, Any]]:
        board.names(list(d))
        return sorted(({**board.person(u, me), "kinds": k} for u, k in d.items()), key=lambda p: p["name"])  # type: ignore[dict-item]

    return {"severities": st["severities"], "marked": [{k: c[k] for k in ("key", "name", "kind", "rule")} for c in every if c["on"]], "total": len(stop), "stop": shape(stop), "start": shape(start), "unseen": shape(unseen)}


_NEEDS = {"camera": "events.read", "entity": "devices.read", "alarm_panel": "alarm.view", "door": "access.read", "incident": "events.read", "generator": "generator.view",
          "elevator": "devices.read", "temperature": "devices.read", "water": "water.view"}


def _could_see(conn: sqlite3.Connection, user_id: str, src: Any) -> bool:
    from ...rbac import permissions_anywhere

    p = principal_of(conn, user_id)
    need = _NEEDS.get(src.subject)
    # ALARM-PAGES-2830: `alerts`, as notify_visibility.Reach asks about the alarm
    return p is not None and (need is None or need in permissions_anywhere(conn, replace(p, alerts=True) if need == "alarm.view" else p))


register_reset(__name__, ("_failed",), _failed.clear)
