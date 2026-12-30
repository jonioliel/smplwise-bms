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
import secrets
import sqlite3
import time
from collections.abc import Iterable
from dataclasses import dataclass, field
from typing import Any, NamedTuple

from ..config import Settings
from ..db import Database, get_setting, now_iso
from ..error_text import tpl
from ..errors import ApiError
from ..i18n import Msg, register
from ..i18n import t as _t
from ..rbac import LOCAL_ID_PREFIX, Principal, audited_refusal, permissions_anywhere
from . import device_activity, device_bulk, floor_sub_areas, ha_bridge
from . import devices as dsvc
from . import schedule_model as model
from . import schedule_target_climate as air
from . import schedule_view as view
from . import schedules as store
from .active_users import is_disabled
from .schedule_target_climate import OFF, Act

PLACE_KINDS = ("floor", "sub_area", "area")
ACTIONS = ("on", "off")
BRIDGE_NEEDED = "0.11.0"  # the first one with the service the component calls
KEEP_DAYS = 30
TOLD = -1  # the slot of the row that says "the managers were told that the place of this schedule is not known"; not a run
MAX_PLACES = 50
MAX_DEVICES = 500  # for now: the number is settled by a measurement of what is sent within schedule_target_send.RUN_S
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


CLIMATE_ON = "climate_on"  # not a group action of its own: what is asked of each unit is worked out in services/schedule_target_climate.py
# owner 29.12: heating, televisions and players through a place are only turned off. 30.12: air conditioners are turned on too, with a mode; a fan is not one
KINDS: dict[str, Kind] = {
    "lighting": Kind(_t("sched_target.lighting"), "light", "lights_off", "lights_on"),
    "climate": Kind(_t("sched_target.climate"), "climate", "climate_off", CLIMATE_ON),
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
    acts: list[Act]  # what each slot does
    saved_by: str
    saved_by_username: str
    saved_at: str
    places: list[dict[str, Any]]
    kinds: list[str]
    excluded: dict[str, str | None]  # registry id -> its name when it was taken out

    @property
    def slots(self) -> list[str]:
        return [a.do for a in self.acts]

    @property
    def keys(self) -> list[tuple[str, str]]:
        return [(p["kind"], p["id"]) for p in self.places]


@dataclass
class Opened:
    """Who a target acts for now. `rows`: entity id -> the mirrored entity with its `kind`."""
    state: str  # ready | empty | gone | refused | unread | too_many
    places: list[dict[str, Any]] = field(default_factory=list)
    rows: dict[str, dict[str, Any]] = field(default_factory=dict)
    members: list[str] = field(default_factory=list)
    targets: list[dict[str, Any]] = field(default_factory=list)  # the calls to send, as device_bulk.record takes them
    left_out: list[dict[str, Any]] = field(default_factory=list)
    lost: list[str] = field(default_factory=list)  # in the place and of the kind, but not the saver's to operate; of a saved target: not any more
    taken: dict[str, dict[str, Any]] = field(default_factory=dict)  # taken out by hand: they would be members otherwise
    short: dict[str, dict[str, Any]] = field(default_factory=dict)  # the air conditioners that do not get all that was asked (schedule_target_climate.short)
    silent: list[str] = field(default_factory=list)  # members that do not answer now, or a screen that said nothing since its last command: neither sent to nor known to be as asked

    @property
    def unfit(self) -> set[str]:
        """In the place, and without the mode that was asked: they are not turned on."""
        return {e for e, x in self.short.items() if x.get("mode") is False}

    @property
    def send(self) -> list[str]:
        return [t["entity_id"] for t in self.targets]


class Attempt(NamedTuple):
    result: str  # as schedule_target_runs.result, or "again" (this start was handled already) | "unknown" (no such target) | "unread" (nothing was written: try again) | "failed" (it broke: said already)
    bulk_id: str | None = None


def _bad(message: str, *fields: str) -> ApiError:
    return ApiError(422, "validation", message, details={"fields": list(fields)})


# ---------------------------------------------------------------- the place

class Structure:
    """The floors and rooms as the home platform reported them, read once."""

    def __init__(self, conn: sqlite3.Connection, entities: list[dict[str, Any]]) -> None:
        floors, areas = dsvc.load_structure(conn, entities)
        self.conn = conn
        self.floors = {f["floor_id"]: f for f in floors}
        self.areas = {a["area_id"]: a for a in areas}
        self._inside: dict[str, list[str] | None] = {}  # of a sub-area
        self._subs: dict[str, tuple[str, str]] | None = None  # sub-area id -> its name and floor, also of one whose floor is gone

    @property
    def read(self) -> bool:
        return bool(self.floors or self.areas)

    def rooms(self, kind: str, place_id: str) -> list[str] | None:
        """The rooms of a place, or None when the place is not there any more: a sub-area goes with its floor."""
        if kind == "floor":
            return [a for a, r in self.areas.items() if r.get("floor_id") == place_id] if place_id in self.floors else None
        if kind == "area":
            return [place_id] if place_id in self.areas else None
        if place_id not in self._inside:
            floor = self._sub(place_id)[1]
            self._inside[place_id] = None if floor and floor not in self.floors else floor_sub_areas.areas_of_sub_area(self.conn, place_id)
        rooms = self._inside[place_id]
        return None if rooms is None else [a for a in rooms if a in self.areas]

    def _sub(self, place_id: str) -> tuple[str | None, str | None]:
        if self._subs is None:
            all_ = floor_sub_areas.overview(self.conn)
            self._subs = {s["sub_area_id"]: (s["name"], f["floor_id"]) for f in (*all_["floors"], *all_["lost_floors"]) for s in f["sub_areas"]}
        return self._subs.get(place_id, (None, None))

    def floor_of(self, kind: str, place_id: str) -> str | None:
        """The floor a place is on, with or without rooms, or None when it is on none that is there."""
        floor = place_id if kind == "floor" else self._sub(place_id)[1] if kind == "sub_area" else (self.areas.get(place_id) or {}).get("floor_id")
        return floor if floor in self.floors else None

    def name(self, kind: str, place_id: str) -> str | None:
        if kind == "sub_area":
            return self._sub(place_id)[0]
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
        self.key = {e["entity_id"]: registry_key(e) for e in self.entities}
        self.by_room: dict[str, list[dict[str, Any]]] = {}
        for e in self.entities:
            if e.get("area_id"):
                self.by_room.setdefault(e["area_id"], []).append(e)
        self.may = device_bulk.reachable(conn)
        self._group_policy = device_bulk.SwitchPolicy(conn)  # for sort_entities only (tests/test_switch_protection_reach_guard.py)
        self._verdicts: dict[str, dict[str, str]] = {}
        self._savers: dict[str, view.Ctx | None] = {}

    def saver(self, principal: Principal | None) -> view.Ctx | None:
        """The rights of a person, or None: they may schedule nothing."""
        if principal is None:
            return None
        if principal.user_id not in self._savers:
            self._savers[principal.user_id] = view.Ctx(self.conn, principal) if view.MANAGE in permissions_anywhere(self.conn, principal) else None
        return self._savers[principal.user_id]

    def _sort(self, ctx: view.Ctx, kind: str, act: Act, rows: list[dict[str, Any]]) -> tuple[device_bulk.Sorted, set[str]]:
        # who an air conditioner's group action leaves out is the same when it is turned on
        bulk_kind = KINDS[kind].off if act.do == "off" or KINDS[kind].on == CLIMATE_ON else str(KINDS[kind].on)
        if kind == "screens" and bulk_kind not in self._verdicts:
            self._verdicts[bulk_kind] = device_bulk._media_verdicts(self.conn, bulk_kind, MEDIA_KINDS)
        calls = dict(device_bulk.KINDS[bulk_kind])
        ok = {e["entity_id"] for e in rows if _may_operate(ctx, e["entity_id"], "climate.set_hvac_mode" if act.climate and kind == "climate" else calls[e["domain"]])}

        known = {e["entity_id"] for e in rows if (ctx.entity(e["entity_id"]) or {}).get("class") is not None}
        verdicts = self._verdicts.get(bulk_kind)
        if verdicts is not None:  # a player no schedule may name is still said, with its reason
            verdicts = {eid: v if eid in known or v in ("skip", *MEDIA_OUT) else "unclassified" for eid, v in verdicts.items()}
            known |= {e["entity_id"] for e in rows if verdicts.get(e["entity_id"], "unclassified") in MEDIA_OUT}
        done = device_bulk.sort_entities(bulk_kind, rows, ok.__contains__, lambda eid: eid in known and self.may(eid), self._group_policy, verdicts)
        if kind == "screens":
            done.excluded[:] = [{**x, "reason_label": REASON_LABELS.get(x["reason"], x["reason_label"])} for x in done.excluded]
        return done, ok

    def _aim(self, out: Opened, wish: air.Climate, done: device_bulk.Sorted, rows: dict[str, dict[str, Any]]) -> list[dict[str, Any]]:
        """The air conditioners that are turned on, each with its own calls; what one of them does not get is noted in `out`."""
        targets = []
        for eid in [t["entity_id"] for t in done.targets] + done.already:
            e = rows[eid]
            fit = air.fit(e, wish)
            if less := air.short(wish, fit):
                out.short[eid] = less
            if todo := air.steps(e, wish, fit):
                targets.append({"entity_id": eid, "name": device_bulk._name(e), "domain": "climate", "state": e.get("state"), "area_id": e.get("area_id"), "area_name": e.get("area_name"), **todo[0], "steps": todo})
        return targets

    def open(self, saver: Principal | None, places: list[dict[str, Any]], kinds: list[str], excluded: set[str], act: Act) -> Opened:
        if not self.there.read:
            return Opened("unread", [{**p, "state": "unread"} for p in places])
        out = Opened("ready")
        driven = [k for k in kinds if act.do == "off" or (act.climate if KINDS[k].on == CLIMATE_ON else KINDS[k].on)]

        def drives(e: dict[str, Any]) -> bool:
            return self.kind[e["entity_id"]] in driven and (act.do == "off" or e["domain"] != "fan")

        asked: dict[str, dict[str, Any]] = {}  # in one of the places and of one of the kinds, whoever may operate it
        for p in places:
            rooms = self.there.rooms(p["kind"], p["id"])
            mine = [e for r in rooms or () for e in self.by_room.get(r, ()) if drives(e)]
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
            done, ok = self._sort(ctx, k, act, [e for e in asked.values() if self.kind[e["entity_id"]] == k])
            held |= ok
            taken = {e["entity_id"] for e in asked.values() if registry_key(e) in excluded}
            aimed = self._aim(out, act.climate, done, asked) if act.climate and k == "climate" else done.targets
            out.targets += [t for t in aimed if t["entity_id"] not in taken]
            out.left_out += [x for x in done.excluded if x["entity_id"] not in taken]
            silent = done.unavailable + done.not_confirmed
            out.silent += [eid for eid in silent if eid not in taken]
            for eid in [t["entity_id"] for t in done.targets] + done.already + silent:
                (out.taken if eid in taken else out.rows)[eid] = {**asked[eid], "kind": k}
        out.short = {eid: x for eid, x in out.short.items() if eid in out.rows}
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
        if not 0 <= slot < len(t.acts):
            return Opened("refused")
        o = self.open(principal_of(self.conn, t.saved_by), t.places, t.kinds, set(t.excluded), t.acts[slot])
        if o.lost:  # one that never was in the target is not a loss
            had = {r[0] for r in self.conn.execute("SELECT registry_id FROM schedule_target_members WHERE target_id = ?", (t.id,)).fetchall()}
            o.lost = [eid for eid in o.lost if self.key[eid] in had]
        return o

    def offered(self, principal: Principal | None) -> list[dict[str, Any]]:
        """Every place this person may schedule, with how many devices of each kind would join from each room."""
        ctx = self.saver(principal)
        if ctx is None or principal is None:
            return []
        there = self.there
        o = self.open(principal, [{"kind": "area", "id": a} for a in there.areas], [k for k in KINDS if KINDS[k].cls in ctx.enabled_classes()], set(), OFF)
        counts: dict[str, dict[str, int]] = {}
        for e in o.rows.values():
            room = counts.setdefault(e["area_id"], {})
            room[e["kind"]] = room.get(e["kind"], 0) + 1
        wide, whole = ctx.access.wide(view.MANAGE), ctx.access.whole(view.MANAGE)
        names = floor_sub_areas.Names(self.conn, principal, view.MANAGE)

        def theirs(room: str) -> bool:
            """PLACE-DENY-2830: with a denied place, a room without a device to schedule is given when it does not stand in that place."""
            if wide or room in counts:
                return True
            here = self.by_room.get(room, ())
            return whole and names._may_see(room) and (not here or any(ctx.access.allowed(view.MANAGE, e["entity_id"]) for e in here))

        rooms = [a for i, a in there.areas.items() if i != dsvc.UNASSIGNED and theirs(i)]
        floors = {a.get("floor_id") for a in rooms}
        subs = {f: names.on_floor(f, [a["area_id"] for a in rooms if a.get("floor_id") == f]).get("sub_areas", []) for f in floors if f in there.floors}
        inside = {a: s["sub_area_id"] for rows in subs.values() for s in rows for a in s["area_ids"]}
        return ([{"kind": "floor", "id": i, "name": f["name"], "parent_id": None, "counts": {}} for i, f in there.floors.items() if i != dsvc.NO_FLOOR and (wide or i in floors)]
                + [{"kind": "sub_area", "id": s["sub_area_id"], "name": s["name"], "parent_id": f, "counts": {}} for f, rows in subs.items() for s in rows]
                + [{"kind": "area", "id": a["area_id"], "name": a["name"], "parent_id": inside.get(a["area_id"]) or a["floor_id"] if a.get("floor_id") in there.floors else None,
                    "counts": counts.get(a["area_id"], {})} for a in rooms])

    def may_choose(self, principal: Principal, places: list[dict[str, Any]], kept: Iterable[tuple[str, str]] = ()) -> bool:
        """Whether all of the places are ones that `offered` gives this person, or were in the schedule that is being edited."""
        ctx, asked = self.saver(principal), {(p["kind"], p["id"]) for p in places} - set(kept)
        return not asked or ctx is not None and (ctx.access.wide(view.MANAGE) or asked <= {(p["kind"], p["id"]) for p in self.offered(principal)})


def load(conn: sqlite3.Connection, target_id: str) -> Target | None:
    r = conn.execute("SELECT * FROM schedule_targets WHERE id = ?", (target_id,)).fetchone()
    if r is None:
        return None
    kinds = {x[0] for x in conn.execute("SELECT kind FROM schedule_target_kinds WHERE target_id = ?", (target_id,)).fetchall()}
    return Target(r["id"], r["schedule_id"], air.unpack(json.loads(r["slots_json"])), r["saved_by"], r["saved_by_username"] or "", r["saved_at"],
                  [{"kind": p["kind"], "id": p["place_id"], "name": p["name_when_saved"]}
                   for p in conn.execute("SELECT * FROM schedule_target_places WHERE target_id = ? ORDER BY rowid", (target_id,)).fetchall()],
                  [k for k in KINDS if k in kinds],
                  {x["registry_id"]: x["name_when_excluded"] for x in conn.execute("SELECT * FROM schedule_target_excluded WHERE target_id = ?", (target_id,)).fetchall()})


def held_by(conn: sqlite3.Connection, core: dict[str, Any]) -> Target | None:
    """The target of a schedule as the component holds it. None: the schedule names its devices - or it holds an id that is not (any more) this schedule's here:
    after the restore of an older backup, or a copy that was made outside Arx."""
    tid = model.target_id(core)
    t = load(conn, tid) if tid else None
    return t if t is not None and len(t.slots) == len(core["slots"]) and t.schedule_id in (None, core["id"]) else None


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
    acts = _check_climate(kinds, slots, spec.get("climate"))
    if "on" in slots and not any(KINDS[k].on for k in kinds):
        raise _bad("הסוגים שנבחרו רק נכבים דרך אזור. שנו את ההדלקה לכיבוי, או בחרו סוג נוסף.", "kinds", "slots")
    if any(a.do == "on" and not a.climate for a in acts) and not any(KINDS[k].on not in (None, CLIMATE_ON) for k in kinds):
        raise _bad("יש לבחור מצב פעולה למזגנים.", "climate")
    enabled = view.Ctx(conn, None).enabled_classes()
    if any(KINDS[k].cls not in enabled for k in kinds):
        raise _bad("אחד הסוגים שנבחרו סגור לתזמונים בהגדרות המערכת.", "kinds")
    out = [x for x in dict.fromkeys(spec.get("excluded") or []) if isinstance(x, str) and x]
    if len(out) > MAX_DEVICES:
        raise _bad("הוחרגו יותר מדי התקנים.", "excluded")
    return {"places": places, "kinds": kinds, "slots": slots, "climate": air.as_dicts(acts), "excluded": out}


def _check_climate(kinds: list[str], slots: list[str], asked: Any) -> list[Act]:
    """What each slot does, or a 422 for a mode, a temperature or a fan speed that no air conditioner takes."""
    if asked and len(asked) != len(slots):
        raise _bad("יש לבחור לכל משבצת מה המזגנים עושים.", "climate")
    acts = air.acts_of(kinds, slots, asked)
    for a in acts:
        c = a.climate
        if c is None:
            continue
        if c.hvac_mode not in air.MODES:
            raise _bad("מצב הפעולה של המזגנים אינו מוכר.", "climate")
        if c.temperature is not None and (c.hvac_mode in air.NO_TEMPERATURE or not air.RANGE[0] <= c.temperature <= air.RANGE[1]):
            raise _bad("הטמפרטורה לא מתאימה למצב הפעולה, או מחוץ לטווח.", "climate")
        if c.fan_mode and len(c.fan_mode) > air.FAN_MAX:
            raise _bad("מהירות המאוורר אינה מוכרת.", "climate")
    return acts


def preview(conn: sqlite3.Connection, principal: Principal, spec: dict[str, Any], opener: Opener | None = None, kept: Iterable[tuple[str, str]] = ()) -> tuple[dict[str, Any], dict[Act, Opened]]:
    """(the checked spec, what it opens to for each act it holds) for the person who is about to save it, or the refusal they would get (its audit row is written).
    `kept`: the places of the schedule that is being edited."""
    spec = check_spec(conn, spec)
    opener = opener or Opener(conn)
    opened = {a: opener.open(principal, spec["places"], spec["kinds"], set(spec["excluded"]), a) for a in sorted(set(acts_in(spec)), key=lambda a: a.do, reverse=True)}
    may = opener.may_choose(principal, spec["places"], kept)

    def refusal() -> ApiError:
        return audited_refusal(conn, principal, ApiError(403, "forbidden", "אין לך הרשאה לתזמן את ההתקנים במקום הזה.", details={"permission": view.MANAGE}),
                               action=view.MANAGE, resource_type="schedule_target", resource_id=spec["places"][0]["id"])

    for o in opened.values():
        if o.state == "unread":
            raise ApiError(503, "ha_unavailable", "רשימת החדרים עוד לא נקראה. נסו שוב בעוד רגע.", retryable=True)
        if not may:
            raise refusal()
        if any(p["state"] == "gone" for p in o.places):
            raise _bad("אחד המקומות שנבחרו לא נמצא.", "places")
        if o.state == "too_many":
            raise _bad(tpl("במקום הזה יש יותר מ־{max_devices} התקנים מהסוגים שנבחרו. בחרו מקום קטן יותר.", max_devices=MAX_DEVICES), "places")
        if o.state == "refused":
            raise refusal()
    return spec, opened


def spec_of(t: Target) -> dict[str, Any]:
    return {"places": [{"kind": p["kind"], "id": p["id"]} for p in t.places], "kinds": list(t.kinds), "slots": list(t.slots), "climate": air.as_dicts(t.acts), "excluded": list(t.excluded)}


def acts_in(spec: dict[str, Any]) -> list[Act]:
    return air.acts_of(spec["kinds"], spec["slots"], spec.get("climate"))


def same(t: Target, spec: dict[str, Any]) -> bool:
    """Whether a spec asks for exactly what `t` holds (the order of places, kinds and exclusions says nothing)."""
    def form(s: dict[str, Any]) -> tuple[Any, ...]:
        return {(p["kind"], p["id"]) for p in s["places"]}, set(s["kinds"]), acts_in(s), set(s["excluded"])

    return form(spec_of(t)) == form(spec)


def copy_target(conn: sqlite3.Connection, t: Target) -> str:
    """The same place under a new id, still of whoever chose it: a schedule that was split, or came back from the trash."""
    tid = secrets.token_hex(12)
    conn.execute("INSERT INTO schedule_targets(id, schedule_id, slots_json, saved_by, saved_by_username, saved_at) VALUES (?,NULL,?,?,?,?)", (tid, json.dumps(air.pack(t.acts), ensure_ascii=False), t.saved_by, t.saved_by_username, t.saved_at))
    for table, columns in (("places", "kind, place_id, name_when_saved"), ("kinds", "kind"), ("excluded", "registry_id, name_when_excluded"), ("members", "registry_id, entity_id, joined_at, first, left_at")):
        conn.execute(f"INSERT INTO schedule_target_{table}(target_id, {columns}) SELECT ?, {columns} FROM schedule_target_{table} WHERE target_id = ? ORDER BY rowid", (tid, t.id))
    return tid


def bind(conn: sqlite3.Connection, schedule_id: str, item: dict[str, Any]) -> None:
    """The component shows a schedule with a target nobody has yet (services/schedules.Mirror.apply_items): it is that schedule's from now on."""
    tid = model.target_id(model.normalize(item))
    if tid:
        conn.execute("UPDATE schedule_targets SET schedule_id = ? WHERE id = ? AND schedule_id IS NULL", (schedule_id, tid))


def note_told(conn: sqlite3.Connection, target_id: str, schedule_id: str, now: str) -> bool:
    """Write down that the managers were told of a schedule whose place is not known. False: they were."""
    return conn.execute("INSERT OR IGNORE INTO schedule_target_runs(target_id, slot, started_at, schedule_id, result, detail_json, created_at) SELECT ?, ?, ?, ?, 'unknown', '{}', ? "
                        "WHERE NOT EXISTS (SELECT 1 FROM schedule_target_runs WHERE target_id = ? AND slot = ? AND schedule_id = ?)",
                        (target_id, TOLD, now, schedule_id, now, target_id, TOLD, schedule_id)).rowcount > 0


def note_left(conn: sqlite3.Connection, schedule_id: str, item: dict[str, Any], now: str, *, listed: bool) -> None:
    """A schedule that runs once was deleted or turned off, by the component after its slot or by a person: what it was, and when Arx learned of it. `listed`: from
    the whole list, so it may have happened earlier."""
    core = model.normalize(item)
    tid = model.target_id(core) if core["repeat"] in ("single", "pause") else None
    if tid:
        conn.execute("UPDATE schedule_targets SET left_json = ? WHERE id = ? AND schedule_id = ?", (json.dumps({"item": item, "at": now, "listed": listed}, ensure_ascii=False), tid, schedule_id))


def note_back(conn: sqlite3.Connection, schedule_id: str) -> None:
    conn.execute("UPDATE schedule_targets SET left_json = NULL WHERE schedule_id = ? AND left_json IS NOT NULL", (schedule_id,))


def left(conn: sqlite3.Connection, schedule_id: str) -> dict[str, Any] | None:
    """What `note_left` wrote of a schedule that is not there or is off."""
    r = conn.execute("SELECT left_json FROM schedule_targets WHERE schedule_id = ? AND left_json IS NOT NULL ORDER BY rowid DESC LIMIT 1", (schedule_id,)).fetchone()
    return json.loads(r["left_json"]) if r is not None else None


def save_target(conn: sqlite3.Connection, principal: Principal, schedule_id: str | None, spec: dict[str, Any], opener: Opener | None = None, kept: Iterable[tuple[str, str]] = ()) -> str:
    """Write a new target, always a new row: what the component holds decides which one is in use. Returns its id."""
    spec, opened = preview(conn, principal, spec, opener, kept)
    first = next(iter(opened.values()))
    tid, now = secrets.token_hex(12), store._iso(store.MIRROR.now())
    conn.execute("INSERT INTO schedule_targets(id, schedule_id, slots_json, saved_by, saved_by_username, saved_at) VALUES (?,?,?,?,?,?)",
                 (tid, schedule_id, json.dumps(air.pack(acts_in(spec)), ensure_ascii=False), principal.user_id, principal.username, now))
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


def name_of(conn: sqlite3.Connection, schedule_id: str) -> str:
    row = store.cache_row(conn, schedule_id)
    item = store.item_of(row) if row is not None else (left(conn, schedule_id) or {}).get("item")
    return "" if item is None else str(model.normalize(item).get("name") or "")


def note_not_done(db: Database, target_id: str, slot: int, started_at: str, result: str, away: tuple[str, str] | None = None, sun: str = "") -> bool:
    """Write down a start that was not acted on at all. False: it was written already. `away`: from when to when Arx did not listen. `sun`: as in `attempt`."""
    with db.connection(label="schedule target not done") as conn:
        t = load(conn, target_id)
        return t is not None and _write_run(conn, t, slot, started_at, result, None, {**_detail(Opened(result)), **({"sun": sun} if sun else {}), **({"away_from": away[0], "away_to": away[1]} if away else {})})


def prune(conn: sqlite3.Connection, now: dt.datetime, runs_days: int) -> int:
    """Runs past their retention, and the targets nobody can come back to: replaced by a later one, of a schedule that is gone, or never taken by the
    component - for KEEP_DAYS, and not while a deleted schedule in the trash holds them."""
    conn.execute("DELETE FROM schedule_target_runs WHERE slot >= 0 AND started_at < ?", (store._iso(now - dt.timedelta(days=runs_days)),))
    conn.execute("DELETE FROM schedule_target_runs WHERE slot < 0 AND schedule_id NOT IN (SELECT schedule_id FROM schedule_cache)")
    old = store._iso(now - dt.timedelta(days=KEEP_DAYS))
    rows = conn.execute("SELECT t.id, c.schedule_id AS cached FROM schedule_targets t LEFT JOIN schedule_cache c ON c.schedule_id = t.schedule_id LEFT JOIN schedule_meta m ON m.schedule_id = t.schedule_id "
                        "WHERE t.saved_at < ? AND (t.schedule_id IS NULL OR c.schedule_id IS NOT NULL OR m.gone_at < ?)", (old, old)).fetchall()
    if not rows:
        return 0
    held = [store.item_of(r) for r in store.cache_rows(conn)] + [json.loads(r["item_json"]) for r in store.trash_rows(conn, now)]
    used = {model.target_id(model.normalize(i)) for i in held if isinstance(i, dict)}
    gone = [(r["id"],) for r in rows if r["id"] not in used]
    conn.executemany("DELETE FROM schedule_targets WHERE id = ?", gone)
    return len(gone)


def _detail(o: Opened, actor: Principal | None = None) -> dict[str, Any]:
    """What the run knew, by device: whoever reads it is told only about theirs (services/schedule_target_view.py)."""
    gone = [p for p in o.places if p["state"] == "gone"]
    return {"manual": actor is not None, "members": o.members, "left_out": [x["entity_id"] for x in o.left_out], "lost": o.lost,
            **({"climate": o.short} if o.short else {}), "gone": [p["name"] or "" for p in gone], "gone_ids": [f"{p['kind']}:{p['id']}" for p in gone]}


def _slot_for(opener: Opener, t: Target, slot: int, actor: Principal | None) -> Opened:
    """The slot now. `actor`: a person started it by hand, so only what they may operate themselves is sent."""
    o = opener.slot(t, slot)
    if actor is not None and actor.user_id != t.saved_by and o.targets:
        mine = set(opener.open(actor, t.places, t.kinds, set(t.excluded), t.acts[slot]).send)
        o.targets = [x for x in o.targets if x["entity_id"] in mine]
    return o


def _claims(conn: sqlite3.Connection, opener: Opener, target_id: str, slot: int) -> list[str]:
    t = load(conn, target_id)
    o = opener.slot(t, slot) if t is not None else None
    return [e for e in o.members if e not in o.unfit] if o is not None and o.state == "ready" else []


def attempt(db: Database, settings: Settings, target_id: str, slot: int, started_at: str, *, wait_s: float = BUSY_WAIT_S, actor: Principal | None = None, sun: str = "",
            coming: Iterable[tuple[str, int]] = ()) -> Attempt:
    """Start one run. `started_at`: the planned start of the slot. It is sent in parts (services/schedule_target_send.py); a part whose devices another action
    holds waits up to `wait_s`, and with 0 nothing starts while one of the devices is held.
    `actor`: whoever pressed "run now"; it is then their command, not the saver's. `sun`: the sun time of the slot, as it is written.
    `coming`: (target, slot) of later starts that have no run yet: what they act for is not touched, nor is what a later start that was written down acts for."""
    from . import schedule_target_order as order
    from . import schedule_target_send as sender  # they open the place through this module

    key = (target_id, slot, started_at)
    until = time.monotonic() + sender.RUN_S
    began = now_iso() if actor is not None else min(now_iso(), started_at)
    if not sender.hold(key):
        return Attempt("again")
    go: sender.Run | None = None
    written = False
    try:
        with db.write_aside() as conn:
            t = load(conn, target_id)
            if t is None:
                return Attempt("unknown")
            if conn.execute("SELECT 1 FROM schedule_target_runs WHERE target_id = ? AND slot = ? AND started_at = ?", key).fetchone():
                return Attempt("again")
            opener = Opener(conn)
            o = _slot_for(opener, t, slot, actor)
            if o.state == "unread":
                return Attempt("unread")
            if o.state in ("ready", "empty"):
                others = [opener.slot(t, t.acts.index(a)).rows for a in set(t.acts) if a != t.acts[slot]]
                note_members(conn, t.id, {**{k: v for rows in others for k, v in rows.items()}, **o.rows})
            ask = o.send
            if actor is None and o.state == "ready":  # one that is held may be on its way out of the asked state: it is looked at again when it is let go
                held = device_bulk.RUNNER.held(set(o.members))
                ask = [e for e in o.members if e in held - o.unfit or e in ask]
            result = "sent" if ask else "nothing" if o.state in ("ready", "empty") else o.state
            if result == "sent" and not wait_s and sender.busy(t.id, set(o.send)):
                result = "busy"
            detail = {**_detail(o, actor), **({"sun": sun} if sun else {})}
            taken = order.later(conn, started_at, ask) | {e for tid, n in coming for e in _claims(conn, opener, tid, n)} if result == "sent" else set()
            if taken.issuperset(ask) and result == "sent":
                result = "later"
            saver = actor or principal_of(conn, t.saved_by)
            secret = ha_bridge.signing_key(conn)
            if result == "sent" and (saver is None or not secret or not get_setting(conn, "bridge.paired_at")):
                result, detail["code"] = "refused", "bridge_not_paired" if saver else "no_owner"
            if result == "sent":
                detail = sender.new_detail(detail, ask)
                detail["unsent"] = {e: sender.LATER for e in ask if e in taken}
                go = sender.Run(db, settings, t, slot, started_at, actor, saver, secret, began, until, wait_s or BUSY_WAIT_S)
            _write_run(conn, t, slot, started_at, result, None, detail)
        written = True
    finally:
        if go is None or not written:
            sender.drop(key)
    if go is None:
        return Attempt(result)
    got = sender.start(go, [e for e in ask if e not in taken])
    if got != "sent":
        return Attempt("failed" if got == "failed" else "refused")
    with db.connection(mode="read") as conn:
        return Attempt("sent", conn.execute("SELECT bulk_id FROM schedule_target_runs WHERE target_id = ? AND slot = ? AND started_at = ?", key).fetchone()["bulk_id"])


def run_target(db: Database, settings: Settings, target_id: str, slot: int, started_at: str) -> str | None:
    """`attempt`, for a caller that only asks whether something was sent."""
    return attempt(db, settings, target_id, slot, started_at).bulk_id
