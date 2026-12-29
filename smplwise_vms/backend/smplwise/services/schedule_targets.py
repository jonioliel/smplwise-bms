"""SCHEDULE-AREA-TARGET-2850: a schedule on a whole floor, sub-area or room.

What is kept is the place, the kinds of device and what each slot does - never a list of devices. The scheduler component decides WHEN and holds
one action with the target's id; who the schedule acts for is worked out here, at the moment it acts:

- the place opens to its rooms, the rooms to their devices (the mirrored registries), so a new device joins and one that moved away leaves;
- what is never reached through a place is the group action's own rule (`device_bulk.sort_entities`): locks, doors, the alarm, sirens, scripts,
  scenes, protected switches, and a valve or a water heater when it would be turned on;
- the rights are a schedule's rights (`schedule_view.action_reasons`), per device, of the person who SAVED THE PLACE (not of whoever renamed the
  schedule later), read when it acts. A device they may not operate is not sent to and not named. When nothing is left, nothing is sent;
- a deleted place does nothing and never becomes a wider one; an empty place is another state than a deleted one, and one that could not be read a third;
- the calls go out through the group action's engine (`device_bulk.record` / `run`): bounded, signed, one honest outcome per device. A run is
  written down in the transaction that queues its calls, keyed by the planned start of its slot, so the same start is never sent twice."""
from __future__ import annotations

import datetime as dt
import json
import logging
import secrets
import sqlite3
import time
import uuid
from dataclasses import dataclass, field
from typing import Any, NamedTuple

from ..audit import audit
from ..config import Settings
from ..db import Database, get_setting, now_iso
from ..error_text import tpl
from ..errors import ApiError
from ..i18n import Msg, register
from ..i18n import t as _t
from ..rbac import LOCAL_ID_PREFIX, Principal, permissions_anywhere
from . import device_activity, device_bulk, ha_bridge
from . import devices as dsvc
from . import schedule_view as view
from .active_users import is_disabled
from .timeutil import iso_utc

log = logging.getLogger("smplwise.schedules")

PLACE_KINDS = ("floor", "sub_area", "area")
ACTIONS = ("on", "off")
MAX_PLACES = 50
MAX_DEVICES = 500  # for now: the number is settled by a measurement of what is sent within device_bulk.SEND_WITHIN_S
BUSY_WAIT_S = 60.0  # another group action holds some of the devices: wait for it this long, then "not done"


register("sched_target", {
    "lighting": ("תאורה", "Lighting"),
    "climate": ("מיזוג", "Air conditioning"),
    "heating": ("חימום", "Heating"),
    "outlets": ("שקעים", "Outlets"),
    "switches": ("מתגים", "Switches"),
    "screens": ("טלוויזיות ונגנים", "TVs and players"),
    "not_a_screen": ("לא מוגדר במולטימדיה, או מוסתר שם", "Not set up in multimedia, or hidden there"),
    "screen_not_approved": ("עוד לא אושר בהגדרות המולטימדיה", "Not approved yet in the multimedia settings"),
    "no_power": ("אי אפשר לכבות אותו מהמערכת", "It cannot be turned off from the system"),
})


class Kind(NamedTuple):
    label: Msg
    cls: str  # the schedule class it needs (Settings > schedules may close a class)
    off: str  # the group action's kind that turns it off
    on: str | None  # ... and on; None: this kind is only turned off through a place


# owner 29.12: air conditioners, televisions and players through a place are only turned off
KINDS: dict[str, Kind] = {
    "lighting": Kind(_t("sched_target.lighting"), "light", "lights_off", "lights_on"),
    "climate": Kind(_t("sched_target.climate"), "climate", "climate_off", None),
    "heating": Kind(_t("sched_target.heating"), "climate", "heating_off", None),
    "outlets": Kind(_t("sched_target.outlets"), "switch", "switches_off", "switches_on"),
    "switches": Kind(_t("sched_target.switches"), "switch", "switches_off", "switches_on"),
    "screens": Kind(_t("sched_target.screens"), "media", "screens_off", None),
}
# owner 29.12: a schedule that turns a place off turns these off too, also a public screen and an amplifier; whoever saves it may take one out.
# Only a device that is approved in the multimedia settings and can be switched off. "Turn everything off" of the devices area is unchanged.
MEDIA_KINDS = frozenset({"screen", "speaker", "player", "receiver"})
MEDIA_OUT = ("unclassified", "unapproved", "no_power")
# the group action's words for a player speak of screens only
REASON_LABELS = {r: _t(f"sched_target.{r}") for r in ("not_a_screen", "screen_not_approved", "no_power")}


@dataclass
class Target:
    id: str
    schedule_id: str | None
    slots: list[str]
    saved_by: str
    saved_by_username: str
    saved_at: str
    places: list[dict[str, Any]]
    kinds: list[str]
    excluded: dict[str, str | None]  # registry id -> its name when it was taken out


@dataclass
class Opened:
    """Who a target acts for now. `rows`: entity id -> the mirrored entity with its `kind`."""
    state: str  # ready | empty | gone | refused | unread | too_many
    places: list[dict[str, Any]] = field(default_factory=list)
    rows: dict[str, dict[str, Any]] = field(default_factory=dict)
    members: list[str] = field(default_factory=list)
    targets: list[dict[str, Any]] = field(default_factory=list)  # the calls to send, as device_bulk.record takes them
    left_out: list[dict[str, Any]] = field(default_factory=list)
    lost: list[str] = field(default_factory=list)  # in the place and of the kind, but not (any more) the saver's to operate
    taken: dict[str, dict[str, Any]] = field(default_factory=dict)  # taken out by hand: they would be members otherwise

    @property
    def send(self) -> list[str]:
        return [t["entity_id"] for t in self.targets]


class Attempt(NamedTuple):
    result: str  # as schedule_target_runs.result, or "again" (this start was handled already) | "unknown" (no such target) | "unread" (nothing was written: try again)
    bulk_id: str | None = None


def _bad(message: str, *fields: str) -> ApiError:
    return ApiError(422, "validation", message, details={"fields": list(fields)})


# ---------------------------------------------------------------- the place

def _sub_area_rooms(conn: sqlite3.Connection, sub_area_id: str) -> list[str] | None:
    """The rooms of a sub-area (FLOOR-SUBAREAS-2850): [] when it has none, None when it was deleted - or when this version has no sub-areas."""
    try:
        from . import floor_sub_areas
    except ImportError:
        return None
    return floor_sub_areas.areas_of_sub_area(conn, sub_area_id)


class Structure:
    """The floors and rooms as the home platform reported them, read once."""

    def __init__(self, conn: sqlite3.Connection, entities: list[dict[str, Any]]) -> None:
        floors, areas = dsvc.load_structure(conn, entities)
        self.conn = conn
        self.floors = {f["floor_id"]: f for f in floors}
        self.areas = {a["area_id"]: a for a in areas}

    @property
    def read(self) -> bool:
        return bool(self.floors or self.areas)

    def rooms(self, kind: str, place_id: str) -> list[str] | None:
        """The rooms of a place, or None when the place is not there any more."""
        if kind == "floor":
            return [a for a, r in self.areas.items() if r.get("floor_id") == place_id] if place_id in self.floors else None
        if kind == "area":
            return [place_id] if place_id in self.areas else None
        rooms = _sub_area_rooms(self.conn, place_id)
        return None if rooms is None else [a for a in rooms if a in self.areas]

    def name(self, kind: str, place_id: str) -> str | None:
        if kind == "sub_area":
            return None  # named with the sub-areas' own module, when it is here
        row = (self.floors if kind == "floor" else self.areas).get(place_id)
        return row["name"] if row else None


def kind_of(e: dict[str, Any]) -> str | None:
    """The target kind of an entity, or None: a place never drives it."""
    domain = e["domain"]
    if domain == "media_player":
        return "screens"
    if domain == "fan":
        return "climate"
    if domain == "climate":
        return "heating" if e.get("climate_kind") == "heating" else "climate"
    if domain == "light":
        return "lighting"
    if domain == "switch":
        if dsvc.is_light(e):
            return "lighting"
        return "outlets" if device_activity.activity_kind("switch", e.get("device_class"), name=e.get("name"), override=e.get("device_type_set")) == "outlet" else "switches"
    return None


def registry_key(e: dict[str, Any]) -> str:
    return str(e.get("registry_id") or e["entity_id"])


# ---------------------------------------------------------------- the rights

def principal_of(conn: sqlite3.Connection, user_id: str) -> Principal | None:
    """The person who saved the place, as they are now. None: no such account, or it is off."""
    row = conn.execute("SELECT id, username, display_name FROM users WHERE id = ?", (user_id,)).fetchone()
    if row is None or is_disabled(conn, user_id):
        return None
    return Principal(user_id=row["id"], username=row["username"] or "", display_name=row["display_name"] or "", source="local" if str(row["id"]).startswith(LOCAL_ID_PREFIX) else "internal")


def _may_operate(ctx: view.Ctx, entity_id: str, service: str) -> bool:
    """A schedule's own rule for one device (§4.4). For an entity no schedule may name (no class) only the manage rule answers: what leaves it out
    is the group action's rule, which also gives the reason."""
    return not view.action_reasons(ctx, service, entity_id, (ctx.entity(entity_id) or {}).get("class"), strict=False)


# ---------------------------------------------------------------- opening

class Opener:
    """Opens targets on one connection: the devices, the rooms and the group action's rules are read once, the rights once per person."""

    def __init__(self, conn: sqlite3.Connection) -> None:
        self.conn = conn
        self.entities = dsvc.load_entities(conn)
        self.there = Structure(conn, self.entities)
        self.kind = {e["entity_id"]: kind_of(e) for e in self.entities}
        self.by_room: dict[str, list[dict[str, Any]]] = {}
        for e in self.entities:
            if e.get("area_id"):
                self.by_room.setdefault(e["area_id"], []).append(e)
        self.may = device_bulk.reachable(conn)
        self.policy = device_bulk.SwitchPolicy(conn)
        self._verdicts: dict[str, dict[str, str]] = {}
        self._savers: dict[str, view.Ctx | None] = {}

    def saver(self, principal: Principal | None) -> view.Ctx | None:
        """The rights of a person, or None: they may schedule nothing."""
        if principal is None:
            return None
        if principal.user_id not in self._savers:
            self._savers[principal.user_id] = view.Ctx(self.conn, principal) if view.MANAGE in permissions_anywhere(self.conn, principal) else None
        return self._savers[principal.user_id]

    def _sort(self, ctx: view.Ctx, kind: str, action: str, rows: list[dict[str, Any]]) -> tuple[device_bulk.Sorted, set[str]]:
        bulk_kind = KINDS[kind].off if action == "off" else str(KINDS[kind].on)
        if kind == "screens" and bulk_kind not in self._verdicts:
            self._verdicts[bulk_kind] = device_bulk._media_verdicts(self.conn, bulk_kind, MEDIA_KINDS)
        calls = dict(device_bulk.KINDS[bulk_kind])
        ok = {e["entity_id"] for e in rows if _may_operate(ctx, e["entity_id"], calls[e["domain"]])}

        known = {e["entity_id"] for e in rows if (ctx.entity(e["entity_id"]) or {}).get("class") is not None}
        verdicts = self._verdicts.get(bulk_kind)
        if verdicts is not None:  # a player no schedule may name is still said, with its reason
            verdicts = {eid: v if eid in known or v in ("skip", *MEDIA_OUT) else "unclassified" for eid, v in verdicts.items()}
            known |= {e["entity_id"] for e in rows if verdicts.get(e["entity_id"], "unclassified") in MEDIA_OUT}
        done = device_bulk.sort_entities(bulk_kind, rows, ok.__contains__, lambda eid: eid in known and self.may(eid), self.policy, verdicts)
        if kind == "screens":
            done.excluded[:] = [{**x, "reason_label": REASON_LABELS.get(x["reason"], x["reason_label"])} for x in done.excluded]
        return done, ok

    def open(self, saver: Principal | None, places: list[dict[str, Any]], kinds: list[str], excluded: set[str], action: str) -> Opened:
        if not self.there.read:
            return Opened("unread", [{**p, "state": "unread"} for p in places])
        out = Opened("ready")
        driven = [k for k in kinds if action == "off" or KINDS[k].on]
        asked: dict[str, dict[str, Any]] = {}  # in one of the places and of one of the kinds, whoever may operate it
        for p in places:
            rooms = self.there.rooms(p["kind"], p["id"])
            mine = [e for r in rooms or () for e in self.by_room.get(r, ()) if self.kind[e["entity_id"]] in driven]
            live = any(registry_key(e) not in excluded for e in mine)
            out.places.append({"kind": p["kind"], "id": p["id"], "name": self.there.name(p["kind"], p["id"]) or p.get("name"), "state": "gone" if rooms is None else "ready" if live else "empty"})
            asked.update((e["entity_id"], e) for e in mine)
        ctx = self.saver(saver)
        if ctx is None:
            out.state = "refused"
            return out
        ctx.preload(list(asked))
        held: set[str] = set()
        for k in driven:
            done, ok = self._sort(ctx, k, action, [e for e in asked.values() if self.kind[e["entity_id"]] == k])
            held |= ok
            taken = {e["entity_id"] for e in asked.values() if registry_key(e) in excluded}
            out.targets += [t for t in done.targets if t["entity_id"] not in taken]
            out.left_out += [x for x in done.excluded if x["entity_id"] not in taken]
            for eid in [t["entity_id"] for t in done.targets] + done.already + done.unavailable + done.not_confirmed:
                (out.taken if eid in taken else out.rows)[eid] = {**asked[eid], "kind": k}
        order = {eid: n for n, eid in enumerate(asked)}
        out.members = sorted(out.rows, key=lambda eid: order[eid])
        live_ids = [eid for eid, e in asked.items() if registry_key(e) not in excluded]
        out.lost = [eid for eid in live_ids if eid not in held]
        if all(p["state"] == "gone" for p in out.places):
            out.state = "gone"
        elif live_ids and len(out.lost) == len(live_ids):
            out.state = "refused"
        elif len(out.members) > MAX_DEVICES:
            out.state = "too_many"
        elif not out.members:
            out.state = "empty"
        if out.state != "ready":
            out.targets = []
        return out

    def slot(self, t: Target, slot: int) -> Opened:
        if not 0 <= slot < len(t.slots):
            return Opened("refused")
        return self.open(principal_of(self.conn, t.saved_by), t.places, t.kinds, set(t.excluded), t.slots[slot])


def load(conn: sqlite3.Connection, target_id: str) -> Target | None:
    r = conn.execute("SELECT * FROM schedule_targets WHERE id = ?", (target_id,)).fetchone()
    if r is None:
        return None
    kinds = {x[0] for x in conn.execute("SELECT kind FROM schedule_target_kinds WHERE target_id = ?", (target_id,)).fetchall()}
    return Target(r["id"], r["schedule_id"], json.loads(r["slots_json"]), r["saved_by"], r["saved_by_username"] or "", r["saved_at"],
                  [{"kind": p["kind"], "id": p["place_id"], "name": p["name_when_saved"]}
                   for p in conn.execute("SELECT * FROM schedule_target_places WHERE target_id = ? ORDER BY rowid", (target_id,)).fetchall()],
                  [k for k in KINDS if k in kinds],
                  {x["registry_id"]: x["name_when_excluded"] for x in conn.execute("SELECT * FROM schedule_target_excluded WHERE target_id = ?", (target_id,)).fetchall()})


def open_target(conn: sqlite3.Connection, target_id: str, slot: int) -> dict[str, Any]:
    """Who the schedule acts for now: `members`, and `send` - the ones that are not in the asked state yet."""
    t = load(conn, target_id)
    if t is None:
        raise ApiError(404, "not_found", "האזור של התזמון לא נמצא.")
    o = Opener(conn).slot(t, slot)
    return {"state": o.state, "members": o.members, "send": o.send, "left_out": [{"entity_id": x["entity_id"], "reason": x["reason"]} for x in o.left_out],
            "places": [{"kind": p["kind"], "id": p["id"], "state": p["state"]} for p in o.places]}


# ---------------------------------------------------------------- saving

def check_spec(conn: sqlite3.Connection, spec: dict[str, Any]) -> dict[str, Any]:
    """The spec in its one stored form, or a 422. A kind that a place never drives does not exist here, so it is refused like any other word."""
    places: list[dict[str, Any]] = []
    for p in spec.get("places") or []:
        kind, pid = p.get("kind"), p.get("id")
        if kind not in PLACE_KINDS or not isinstance(pid, str) or not pid:
            raise _bad("מקום לא מוכר.", "places")
        if {"kind": kind, "id": pid} not in places:
            places.append({"kind": kind, "id": pid})
    if not places:
        raise _bad("יש לבחור מקום אחד לפחות.", "places")
    if len(places) > MAX_PLACES:
        raise _bad("נבחרו יותר מדי מקומות.", "places")
    asked = spec.get("kinds") or []
    if not asked:
        raise _bad("יש לבחור סוג אחד לפחות.", "kinds")
    if any(k not in KINDS for k in asked):
        raise _bad("סוג התקן שלא מופעל דרך אזור.", "kinds")
    kinds = [k for k in KINDS if k in asked]
    slots = list(spec.get("slots") or [])
    if not slots or any(a not in ACTIONS for a in slots):
        raise _bad("לכל משבצת יש לבחור הדלקה או כיבוי.", "slots")
    if "on" in slots and not any(KINDS[k].on for k in kinds):
        raise _bad("הסוגים שנבחרו רק נכבים דרך אזור. שנו את ההדלקה לכיבוי, או בחרו סוג נוסף.", "kinds", "slots")
    enabled = view.Ctx(conn, None).enabled_classes()
    if any(KINDS[k].cls not in enabled for k in kinds):
        raise _bad("אחד הסוגים שנבחרו סגור לתזמונים בהגדרות המערכת.", "kinds")
    out = [x for x in dict.fromkeys(spec.get("excluded") or []) if isinstance(x, str) and x]
    if len(out) > MAX_DEVICES:
        raise _bad("הוחרגו יותר מדי התקנים.", "excluded")
    return {"places": places, "kinds": kinds, "slots": slots, "excluded": out}


def preview(conn: sqlite3.Connection, principal: Principal, spec: dict[str, Any], opener: Opener | None = None) -> tuple[dict[str, Any], dict[str, Opened]]:
    """(the checked spec, what it opens to for each action it holds) for the person who is about to save it, or the refusal they would get."""
    spec = check_spec(conn, spec)
    opener = opener or Opener(conn)
    opened = {a: opener.open(principal, spec["places"], spec["kinds"], set(spec["excluded"]), a) for a in ACTIONS if a in spec["slots"]}
    for o in opened.values():
        if o.state == "unread":
            raise ApiError(503, "ha_unavailable", "רשימת החדרים עוד לא נקראה. נסו שוב בעוד רגע.", retryable=True)
        if any(p["state"] == "gone" for p in o.places):
            raise _bad("אחד המקומות שנבחרו לא נמצא.", "places")
        if o.state == "too_many":
            raise _bad(tpl("במקום הזה יש יותר מ־{max_devices} התקנים מהסוגים שנבחרו. בחרו מקום קטן יותר.", max_devices=MAX_DEVICES), "places")
        if o.state == "refused":
            raise ApiError(403, "forbidden", "אין לך הרשאה לתזמן את ההתקנים במקום הזה.", details={"permission": view.MANAGE})
    return spec, opened


def save_target(conn: sqlite3.Connection, principal: Principal, schedule_id: str | None, spec: dict[str, Any]) -> str:
    """Write a new target, always a new row: what the component holds decides which one is in use. Returns its id."""
    spec, opened = preview(conn, principal, spec)
    first = next(iter(opened.values()))
    tid, now = secrets.token_hex(12), now_iso()
    conn.execute("INSERT INTO schedule_targets(id, schedule_id, slots_json, saved_by, saved_by_username, saved_at) VALUES (?,?,?,?,?,?)",
                 (tid, schedule_id, json.dumps(spec["slots"]), principal.user_id, principal.username, now))
    conn.executemany("INSERT INTO schedule_target_places(target_id, kind, place_id, name_when_saved) VALUES (?,?,?,?)", [(tid, p["kind"], p["id"], p["name"]) for p in first.places])
    conn.executemany("INSERT INTO schedule_target_kinds(target_id, kind) VALUES (?,?)", [(tid, k) for k in spec["kinds"]])
    names = {registry_key(e): e.get("name") for e in dsvc.load_entities(conn)} if spec["excluded"] else {}
    conn.executemany("INSERT INTO schedule_target_excluded(target_id, registry_id, name_when_excluded) VALUES (?,?,?)", [(tid, x, names.get(x)) for x in spec["excluded"]])
    note_members(conn, tid, {eid: row for o in opened.values() for eid, row in o.rows.items()}, first=True)
    return tid


def note_members(conn: sqlite3.Connection, target_id: str, rows: dict[str, dict[str, Any]], *, first: bool = False) -> None:
    """Write down who is in the target, for "joined on" and "left". One that comes back joins again. `rows`: of every action the target holds."""
    now = now_iso()
    known = {r["registry_id"]: r["left_at"] for r in conn.execute("SELECT registry_id, left_at FROM schedule_target_members WHERE target_id = ?", (target_id,)).fetchall()}
    here = {registry_key(e): eid for eid, e in rows.items()}
    for rid, eid in here.items():
        if rid not in known:
            conn.execute("INSERT INTO schedule_target_members(target_id, registry_id, entity_id, joined_at, first) VALUES (?,?,?,?,?)", (target_id, rid, eid, now, int(first)))
        elif known[rid]:
            conn.execute("UPDATE schedule_target_members SET entity_id = ?, joined_at = ?, first = 0, left_at = NULL WHERE target_id = ? AND registry_id = ?", (eid, now, target_id, rid))
    conn.executemany("UPDATE schedule_target_members SET left_at = ? WHERE target_id = ? AND registry_id = ?", [(now, target_id, r) for r, left in known.items() if r not in here and not left])


# ---------------------------------------------------------------- one run

def _write_run(conn: sqlite3.Connection, t: Target, slot: int, started_at: str, result: str, bulk_id: str | None = None, detail: dict[str, Any] | None = None) -> bool:
    """False: this start was written down already, by whoever came first."""
    return conn.execute("INSERT OR IGNORE INTO schedule_target_runs(target_id, slot, started_at, schedule_id, bulk_id, result, detail_json, created_at) VALUES (?,?,?,?,?,?,?,?)",
                        (t.id, slot, started_at, t.schedule_id, bulk_id, result, json.dumps(detail or {}, ensure_ascii=False), now_iso())).rowcount == 1


def _detail(o: Opened) -> dict[str, Any]:
    return {"members": len(o.members), "sent": len(o.targets), "left_out": len(o.left_out), "lost": len(o.lost), "gone": [p["name"] or "" for p in o.places if p["state"] == "gone"]}


def attempt(db: Database, settings: Settings, target_id: str, slot: int, started_at: str, *, wait_s: float = BUSY_WAIT_S) -> Attempt:
    """Send one run. `started_at`: the planned start of the slot. Everything is read again under the write lock, after the devices were reserved."""
    until = time.monotonic() + wait_s
    while True:
        with db.connection(mode="read") as conn:
            t = load(conn, target_id)
            if t is None:
                return Attempt("unknown")
            if conn.execute("SELECT 1 FROM schedule_target_runs WHERE target_id = ? AND slot = ? AND started_at = ?", (target_id, slot, started_at)).fetchone():
                return Attempt("again")
            ids = set(Opener(conn).slot(t, slot).send)
        bulk_id = uuid.uuid4().hex[:12]
        blocked = bool(ids) and device_bulk.RUNNER.reserve(device_bulk.scope_key("schedule", target_id), bulk_id, ids) is not None
        if blocked and time.monotonic() < until:
            time.sleep(0.25)
            continue
        started = False
        try:
            go = None
            with db.write_aside() as conn:
                opener = Opener(conn)
                o = opener.slot(t, slot)
                if o.state == "unread":
                    return Attempt("unread")
                if not blocked and not set(o.send) <= ids:
                    continue  # the place changed since it was read: reserve again
                if o.state in ("ready", "empty"):
                    others = [opener.slot(t, t.slots.index(a)).rows for a in set(t.slots) if a != t.slots[slot]]
                    note_members(conn, t.id, {**{k: v for rows in others for k, v in rows.items()}, **o.rows})
                result = "busy" if blocked else "sent" if o.targets else "nothing" if o.state in ("ready", "empty") else o.state
                if not _write_run(conn, t, slot, started_at, result, bulk_id if result == "sent" else None, _detail(o)):
                    return Attempt("again")
                if result != "sent":
                    return Attempt(result)
                go = _queue(conn, db, settings, t, slot, started_at, bulk_id, o)
            if go is None:
                return Attempt("refused")
            device_bulk.RUNNER.start(bulk_id, go)
            started = True
            return Attempt("sent", bulk_id)
        finally:
            if not started:
                device_bulk.RUNNER.release(bulk_id)


def _queue(conn: sqlite3.Connection, db: Database, settings: Settings, t: Target, slot: int, started_at: str, bulk_id: str, o: Opened) -> Any:
    """The queued records of a run, in its transaction; returns the worker, or None when the home platform's side cannot take calls of this person."""
    def refuse(code: str) -> None:
        conn.execute("UPDATE schedule_target_runs SET result = 'refused', bulk_id = NULL, detail_json = ? WHERE target_id = ? AND slot = ? AND started_at = ?",
                     (json.dumps({**_detail(o), "sent": 0, "code": code}, ensure_ascii=False), t.id, slot, started_at))

    saver = principal_of(conn, t.saved_by)
    secret = ha_bridge.signing_key(conn)
    if saver is None or not secret or not get_setting(conn, "bridge.paired_at"):
        return refuse("bridge_not_paired" if saver else "no_owner")
    not_after = dt.datetime.now(dt.timezone.utc) + dt.timedelta(seconds=device_bulk.SEND_WITHIN_S)
    kind = f"schedule_{t.slots[slot]}"
    by_domain: dict[str, int] = {}
    for x in o.targets:
        by_domain[x["domain"]] = by_domain.get(x["domain"], 0) + 1
    name = ", ".join(str(p["name"] or "") for p in o.places if p["state"] != "gone")[:200]
    plan = {"scope": "schedule", "id": t.id, "name": name, "kind": kind, "count": len(o.targets), "targets": o.targets, "origin": "schedule"}
    conn.execute("SAVEPOINT queue_run")
    try:
        device_bulk.record(conn, saver, bulk_id, plan, f"schedule:{t.id}:{slot}:{started_at}", not_after)
        conn.execute("RELEASE queue_run")
    except ApiError as exc:  # never half a record: nothing is sent, and the run says so
        conn.execute("ROLLBACK TO queue_run")
        conn.execute("RELEASE queue_run")
        return refuse(exc.code)
    audit(conn, actor=saver, action=device_bulk.AUDIT_ACTION, decision="allowed", resource_type="devices_schedule", resource_id=t.id,
          details={"phase": "attempt", "bulk_id": bulk_id, "kind": kind, "scope": "schedule", "scope_name": name, "schedule_id": t.schedule_id, "slot": slot, "started_at": started_at,
                   "not_after": iso_utc(not_after), "entity_count": len(o.targets), "by_domain": by_domain, "entity_ids": o.send, "excluded": [x["entity_id"] for x in o.left_out]})
    targets = o.targets
    return lambda: device_bulk.run(db, settings, saver, bulk_id, targets, secret, not_after, None)


def run_target(db: Database, settings: Settings, target_id: str, slot: int, started_at: str) -> str | None:
    """`attempt`, for a caller that only asks whether something was sent."""
    return attempt(db, settings, target_id, slot, started_at).bulk_id
