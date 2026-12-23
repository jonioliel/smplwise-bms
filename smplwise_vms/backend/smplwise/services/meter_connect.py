"""METERS-EASY-CONNECT-2780: several meters connected in one action.

`offer` lists the meters found in the mirror with a name, a place and whether it is a main meter; `check` says what saving would do and
shows the reading each meter gives now; `connect` saves. Each meter is saved whole or not at all (a savepoint of its own: the meter, its
first counter life, its place, its ratio, its measurements and the audit row), and the others are saved whatever happens to it. A counter
that is a meter already answers `exists` with that meter's id, so a repeated call never makes a second one.

Every rule is applied again when saving: what the screen saw a moment ago is never trusted. The caller's rights are read once per request:
the electricity registry (`energy.manage`) is the route's own gate; water needs its module and `water.manage`; a unit is offered and taken
only from who may see units (services/meter_places.Reader)."""
from __future__ import annotations

import logging
import math
import sqlite3
from collections.abc import Callable
from dataclasses import dataclass, field
from typing import Any

from ..audit import audit
from ..errors import ApiError
from ..rbac import INSTALLATION, Principal, authorize
from . import energy_meters as em
from . import meter_discovery as md
from . import meter_places as mp
from . import water_meters as wm
from . import water_settings as ws

log = logging.getLogger("smplwise.energy")

MAX_KW, LEAST_KW, MAIN_KW = 10000.0, 100.0, 1000.0
SECONDARY_KW = 5 * 3 * 0.23  # a 5 A transformer secondary on three phases: about 3.45 kW for each unit of the ratio
NAME_MAX = 120
MISMATCH_FROM_KVA = 0.5      # below this the measurements are too small to compare
ACTIONS = {"electricity": ("energy.meter.create", "energy_meter"), "water": ("infra.water.meter.create", "water_meter")}


@dataclass(frozen=True)
class Item:
    """One meter of the request. `sensors`: None = the measurements found on its device; `seen` = the reading the person approved."""
    ref: str
    medium: str
    name: str
    floor_id: str | None = None
    unit_id: str | None = None
    ratio: float = 1.0
    main: bool = False
    sensors: list[dict[str, Any]] | None = None
    accept_no_reading: bool = False
    seen: str | None = None


@dataclass
class Checked:
    problems: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)
    meter_id: str | None = None
    row: sqlite3.Row | None = None
    value: float | None = None
    power_kw: float | None = None
    link: dict[str, Any] | None = None
    place: tuple[str | None, str | None] = (None, None)
    sensors: list[tuple[str, str, str]] = field(default_factory=list)  # (role, slot, ref)
    max_kw: float = LEAST_KW


def _norm_name(name: str) -> str:
    return name.strip().casefold()


class Request:
    """One request: the mirror, the registry, the places and the caller's rights, read once."""

    def __init__(self, conn: sqlite3.Connection, principal: Principal) -> None:
        self.conn = conn
        self.principal = principal
        self.places = mp.Reader(conn, principal)
        self.water = "water_off" if not ws.enabled(conn) else None if authorize(conn, principal, ws.MANAGE, INSTALLATION).allowed else "water_denied"
        self.live: dict[str, dict[str, tuple[str, str]]] = {}   # medium -> {counter ref: (meter id, name)}
        for medium, table in mp.TABLES:
            self.live[medium] = {r["source_ref"]: (r["id"], r["display_name"]) for r in conn.execute(
                f"SELECT id, source_ref, display_name FROM {table} WHERE status <> 'retired'").fetchall()}
        self.found: dict[str, md.Found] = {}
        self.asked: set[tuple[str, str]] = set()                 # refs already judged in this request

    def names(self, medium: str) -> set[str]:
        return {_norm_name(name or "") for _id, name in self.live[medium].values()}


# ---------------------------------------------------------------- the meters found

def offer(conn: sqlite3.Connection, principal: Principal) -> dict[str, Any]:
    """Every meter of the mirror with what the wizard proposes for it, the floors and the units it can be put on."""
    req = Request(conn, principal)
    found = md.find(conn)
    area_floor = _area_floors(conn, found)
    taken = {m: req.names(m) for m, _t in mp.TABLES}
    mains = _proposed_mains(req, found, area_floor)
    items = []
    for f in found:
        already = next((req.live[f.medium][r] for r in sorted(f.refs) if r in req.live[f.medium]), None)
        names = [f.name, *f.names[1:]]
        main = mp.looks_main([f.name])  # such a meter is never proposed as the meter of a floor or a unit, also when it is not the main one
        at = None if main else mp.suggest([f.name], req.places.floors, req.places.units) or mp.suggest(names, req.places.floors, req.places.units)
        reason = "name" if at else None
        if at is None and not main and f.area_id in area_floor:
            at, reason = (area_floor[f.area_id], None), "area"
        items.append({
            "medium": f.medium, "name": f.name if already else _free_name(f.name, taken[f.medium]), "device_id": f.device_id, "model": f.model, "area_name": f.area_name,
            "confidence": f.confidence, "reasons": f.reasons, "ratio_included": f.included, "main": f.counter.ref in mains,
            "counter": {**f.counter.out(), "slot": f.counter.slot, "value": f.counter.value, "unit": "m3" if f.medium == "water" else "kWh"},
            "sensors": [s.out() for s in f.sensors if s.role != "tariff"], "tariffs": [s.out() for s in f.sensors if s.role == "tariff"],
            "others": [{"ref": s.ref, "name": s.own, "value": s.value} for s in f.others],
            "link": f.link, "place": {"floor_id": at[0], "unit_id": at[1]} if at else None, "place_from": reason,
            "already_meter_id": already[0] if already else None, "already_name": already[1] if already else None,
            "blocked": req.water if f.medium == "water" else None,
        })
    return {"items": items, "truncated": len(found) >= md.MAX_ITEMS, **req.places.offer()}


def _proposed_mains(req: Request, found: list[md.Found], area_floor: dict[str, str]) -> set[str]:
    """The counters to propose as main meters: one for each building and medium, by its name, and none where the building has a main meter
    already. A meter that says it is the main one goes before one that only says feeder. A meter whose building is not known counts as a
    meter of every building: a main mark too many takes real consumption out of the total."""
    floors, units = req.places.places.floors, req.places.places.units

    def building(floor_id: str | None, unit_id: str | None = None) -> str | None:
        floor = floors.get(units[unit_id].floor_id if unit_id in units else floor_id or "")
        return None if floor is None else floor.building_id

    have: dict[str, list[str | None]] = {
        "electricity": [building(r["floor_id"], r["unit_id"]) for r in req.conn.execute("SELECT floor_id, unit_id FROM energy_meters WHERE status <> 'retired' AND is_main = 1")],
        "water": [building(r["floor_id"], r["unit_id"]) for r in req.conn.execute("SELECT floor_id, unit_id FROM water_meters WHERE status <> 'retired' AND kind = 'main'")]}
    out: set[str] = set()
    for f in sorted((f for f in found if mp.looks_main([f.name]) and not any(r in req.live[f.medium] for r in f.refs)), key=lambda f: mp.only_a_feeder(f.name)):
        b = building(area_floor.get(f.area_id or ""))
        if not any(h is None or b is None or h == b for h in have[f.medium]):
            have[f.medium].append(b)
            out.add(f.counter.ref)
    return out


def _free_name(name: str, taken: set[str]) -> str:
    """A name no meter has yet: "PM", "PM 2", "PM 3" for devices that are all called the same."""
    name = name.strip()[:NAME_MAX] or "-"
    out, n = name, 1
    while _norm_name(out) in taken:
        n += 1
        out = f"{name[:NAME_MAX - len(str(n)) - 1]} {n}"
    taken.add(_norm_name(out))
    return out


def _area_floors(conn: sqlite3.Connection, found: list[md.Found]) -> dict[str, str]:
    """{area id: our floor id} for the areas of the found devices that the installation has placed on a floor."""
    from . import building_scope

    ids = {f.area_id for f in found if f.area_id}
    if not ids:
        return {}
    areas = [dict(r) for r in conn.execute("SELECT area_id, name, floor_id FROM ha_areas").fetchall() if r["area_id"] in ids]
    return {a: t[1] for a, t in building_scope.area_targets(conn, areas).items() if t[1]} if areas else {}


# ---------------------------------------------------------------- the check

def judge(req: Request, item: Item, names: set[str]) -> Checked:
    """What stands in the way of saving `item` (nothing is written). `names`: the names taken so far, this request's included."""
    out = Checked()
    conn, first = req.conn, (item.medium, item.ref) not in req.asked
    req.asked.add((item.medium, item.ref))
    live = req.live[item.medium].get(item.ref)
    row = out.row = em._mirror(conn, item.ref)
    if live is not None and first:
        out.meter_id = live[0]
        out.problems.append("exists")
    elif not first:
        out.problems.append("duplicate_ref")
    if item.medium == "water" and req.water:
        out.problems.append(req.water)
    if row is None or row["disabled"]:
        out.problems = [p for p in out.problems if p in ("exists", "duplicate_ref")] or [*out.problems, "source_missing"]
        return out
    verdict = wm.judge(row) if item.medium == "water" else em.judge(row)
    if verdict.verdict == "rejected":
        out.problems.append(verdict.code)
        return out
    f = req.found.get(item.ref)
    out.value = md.measured("water", row) if item.medium == "water" else md.measured("energy_import", row, item.ratio)
    out.link = f.link if f else md.link_of(None)
    if out.problems and out.problems[0] == "exists":
        return out
    _judge_reading(out, item, row)
    if item.medium == "water":
        if item.ratio != 1:
            out.problems.append("ratio_not_supported")
    else:
        if item.ratio != 1 and f is not None and f.included:
            out.problems.append("ratio_included")  # the readings are primary already: a ratio would multiply every bill
        _judge_sensors(out, item, f, conn)
    if verdict.code in ("warn_total", "warn_no_device_class"):
        out.warnings.append("resets" if verdict.code == "warn_total" else "no_device_class")
    name = item.name.strip()
    if first and _norm_name(name) in names:
        out.problems.append("name_taken")
    try:
        out.place = req.places.choose(item.floor_id, item.unit_id)
    except LookupError:
        out.problems.append("place_missing")
    return out


def _judge_reading(out: Checked, item: Item, row: sqlite3.Row) -> None:
    if out.value is None:
        (out.warnings if item.accept_no_reading else out.problems).append("no_reading")
    elif item.seen is not None:  # the reading the person approved: the counter may have moved on, never back
        before = md.measured("water" if item.medium == "water" else "energy_import", {"unit": row["unit"], "state": item.seen}, item.ratio)
        if before is not None and out.value < before - 1e-6:
            out.problems.append("reading_changed")


def _judge_sensors(out: Checked, item: Item, f: md.Found | None, conn: sqlite3.Connection) -> None:
    """The measurements that go with the meter: the ones asked for, else the ones found on its device; and the power they show."""
    rows: dict[tuple[str, str], sqlite3.Row] = {}
    if item.sensors is None:
        if f is not None:
            rows = {(s.role, s.slot or ""): s.row for s in f.sensors}
    else:
        for s in item.sensors:
            row = em._mirror(conn, s["ref"])
            key = (s["role"], s.get("slot") or "")
            if row is None:
                out.problems.append("sensor_missing")
                return
            role = md.role_of(row)
            if key in rows or role != ("energy_import" if key[0] == "tariff" else key[0]):
                out.problems.append("sensor_unsuitable")
                return
            rows[key] = row
    out.sensors = [(role, slot, r["entity_id"]) for (role, slot), r in rows.items()]
    if f is not None and f.diagnostics is not None:
        out.sensors.append(("diagnostics", "", f.diagnostics.ref))

    def value(role: str, slot: str = "", ratio: float = 1.0) -> float | None:
        r = rows.get((role, slot))
        return None if r is None else md.measured(role, r, ratio)

    phases = [value("power", p) for p in ("1", "2", "3")]
    power = value("power")
    if power is None and any(p is not None for p in phases):
        power = sum(p or 0 for p in phases)
    out.power_kw = None if power is None else round(power * item.ratio, 3)
    out.max_kw = power_limit(out.power_kw, item.ratio, item.main)
    apparent = sum((value("current", p) or 0) * (value("voltage", p) or 230) for p in ("1", "2", "3")) / 1000
    if power is not None and apparent >= MISMATCH_FROM_KVA and value("power_factor") != 0 and not 0.1 <= abs(power) / apparent <= 1.5:
        out.warnings.append("power_mismatch")


def power_limit(power_kw: float | None, ratio: float, main: bool = False) -> float:
    """The plausibility limit of a new meter (energy_counter: a step above 1.5 times it is held back): never under the registry's own
    default, room for a whole building on a main meter (it may be connected on a quiet night), room for a full transformer secondary, and
    three times the power it shows now."""
    need = max(MAIN_KW if main else LEAST_KW, SECONDARY_KW * ratio if ratio > 1 else 0, 3 * abs(power_kw or 0))
    return min(MAX_KW, math.ceil(need / 10) * 10.0)


def raised_limit(meter: sqlite3.Row, ratio: float) -> float:
    """METERS-RATIO-2790: the power limit of a meter whose ratio becomes `ratio`: a larger one needs room for its own transformer, or real power
    would be held back as implausible. Never lower than it was - a person may have set it."""
    now = float(meter["max_kw"])
    return max(now, power_limit(None, ratio, bool(meter["is_main"]))) if ratio > float(meter["ratio"]) else now


def _all(req: Request, items: list[Item], each: Callable[[Item, Checked, set[str]], None]) -> None:
    refs = [i.ref for i in items if i.medium == "electricity"]
    req.found = {r: f for r, f in md.find_for(req.conn, refs).items() if f.medium == "electricity"}
    taken = {m: req.names(m) for m, _t in mp.TABLES}
    for item in items:
        each(item, judge(req, item, taken[item.medium]), taken[item.medium])


def check(conn: sqlite3.Connection, principal: Principal, items: list[Item]) -> list[dict[str, Any]]:
    """What `connect` would do with each item, and the reading each meter gives now. Nothing is saved."""
    req = Request(conn, principal)
    out: list[dict[str, Any]] = []

    def one(item: Item, c: Checked, names: set[str]) -> None:
        if not c.problems:
            names.add(_norm_name(item.name))
        r = c.row
        out.append({"ref": item.ref, "ok": not c.problems, "problems": c.problems, "warnings": c.warnings, "meter_id": c.meter_id,
                    "value": c.value, "unit": "m3" if item.medium == "water" else "kWh", "raw": r["state"] if r is not None else None,
                    "raw_unit": r["unit"] if r is not None else None, "power_kw": c.power_kw, "max_kw": c.max_kw if item.medium == "electricity" else None,
                    "reported_at": (c.link or {}).get("detail_read_at") or md._iso(r["last_updated"] or r["state_seen_at"] if r is not None else None),
                    "link": c.link or md.link_of(None)})

    _all(req, items, one)
    return out


# ---------------------------------------------------------------- saving

def save_sensors(conn: sqlite3.Connection, meter_id: str, sensors: list[tuple[str, str, str]]) -> None:
    conn.execute("DELETE FROM energy_meter_sensors WHERE meter_id = ?", (meter_id,))
    conn.executemany("INSERT INTO energy_meter_sensors(meter_id, role, slot, source_ref) VALUES (?, ?, ?, ?)", [(meter_id, *s) for s in sensors])


def new_ratio(conn: sqlite3.Connection, meter: sqlite3.Row, new_ref: str | None, ratio: float | None) -> float:
    """The transformer ratio from a replacement on: the one that was sent, else as it was - and 1 when the readings of the new source carry
    the ratio already (multiplied again they would multiply every bill)."""
    ref = new_ref or meter["source_ref"]
    if ref != meter["source_ref"] or (ratio or 1) != 1:
        f = md.find_for(conn, [ref]).get(ref)
        if f is not None and f.included:
            if (ratio or 1) != 1:
                raise ApiError(422, "ratio_included", "הקריאות של המונה הזה כבר כוללות את יחס השנאי. אין להוסיף יחס.", details={"fields": ["ratio"]})
            return 1.0
    return float(ratio or meter["ratio"])


def follow_device(conn: sqlite3.Connection, meter_id: str, ref: str) -> None:
    """The meter moved to another source: the measurements and the reading sensor of the old device go and the ones of the new one come.
    The old reading sensor would stop the counter as soon as that device is no longer read. A meter that had none stays as it is."""
    if conn.execute("SELECT 1 FROM energy_meter_sensors WHERE meter_id = ?", (meter_id,)).fetchone() is None:
        return
    f = md.find_for(conn, [ref]).get(ref)
    sensors = [] if f is None or f.counter.ref != ref else [(s.role, s.slot or "", s.ref) for s in f.sensors]
    if sensors and f is not None and f.diagnostics is not None:
        sensors.append(("diagnostics", "", f.diagnostics.ref))
    save_sensors(conn, meter_id, sensors)


def _save(conn: sqlite3.Connection, item: Item, c: Checked, principal: Principal, request_id: str | None) -> str:
    floor_id, unit_id = c.place
    details: dict[str, Any] = {"via": "connect", "place": "unit" if unit_id else "floor" if floor_id else None}
    if item.medium == "water":
        mid, v = wm.create(conn, source_ref=item.ref, display_name=item.name, area_id=None, kind="main" if item.main else "sub", max_flow_lph=None,
                           actor=principal.user_id, floor_id=floor_id, unit_id=unit_id)
    else:
        mid, v = em.create(conn, source_ref=item.ref, display_name=item.name, area_id=None, max_kw=c.max_kw, actor=principal.user_id, ratio=item.ratio,
                           is_main=item.main, floor_id=floor_id, unit_id=unit_id)
        save_sensors(conn, mid, c.sensors)
        details.update(ratio=item.ratio, sensors=len(c.sensors), max_kw=c.max_kw)
    action, kind = ACTIONS[item.medium]
    audit(conn, actor=principal, action=action, decision="allowed", resource_type=kind, resource_id=mid, request_id=request_id,
          details={"unit": v.unit, "verdict": v.code, "main": item.main, **details})
    return mid


def connect(conn: sqlite3.Connection, principal: Principal, items: list[Item], request_id: str | None) -> dict[str, Any]:
    """Save every item that may be saved, each whole or not at all. `items`: created | exists | failed (with the problem) in the order
    they were sent."""
    req = Request(conn, principal)
    out: list[dict[str, Any]] = []

    def one(item: Item, c: Checked, names: set[str]) -> None:
        problem = c.problems[0] if c.problems else None
        meter_id = c.meter_id
        if problem is None:
            conn.execute("SAVEPOINT meter_connect")
            try:
                meter_id = _save(conn, item, c, principal, request_id)
            except (ApiError, sqlite3.Error) as exc:
                conn.execute("ROLLBACK TO SAVEPOINT meter_connect")
                meter_id, problem = None, "not_saved"
                log.warning("a meter was not saved: %s", type(exc).__name__)
            conn.execute("RELEASE SAVEPOINT meter_connect")
        if problem is None:
            names.add(_norm_name(item.name))
        elif problem != "exists":
            action, kind = ACTIONS[item.medium]
            audit(conn, actor=principal, action=action, decision="refused", resource_type=kind, resource_id=None, reason=problem, request_id=request_id,
                  details={"via": "connect"})
        out.append({"ref": item.ref, "status": "created" if problem is None else "exists" if problem == "exists" else "failed", "meter_id": meter_id,
                    "problem": None if problem == "exists" else problem})

    _all(req, items, one)
    count = {s: sum(1 for o in out if o["status"] == s) for s in ("created", "exists", "failed")}
    return {"items": out, "created": count["created"], "existing": count["exists"], "failed": count["failed"]}


# ---------------------------------------------------------------- the reading clock of meters that were connected before

def _clockless(conn: sqlite3.Connection) -> list[tuple[sqlite3.Row, md.Found, str]]:
    """The connected meters whose device says when it was read, and which do not know it yet: (registry row, its meter, last read)."""
    rows = conn.execute("""SELECT id, source_ref, display_name, stale_after_minutes, EXISTS (SELECT 1 FROM energy_meter_sensors s WHERE s.meter_id = m.id) AS has_sensors
                           FROM energy_meters m WHERE status <> 'retired'
                           AND NOT EXISTS (SELECT 1 FROM energy_meter_sensors s WHERE s.meter_id = m.id AND s.role = 'diagnostics')
                           ORDER BY display_name, id""").fetchall()
    found = md.find_for(conn, [r["source_ref"] for r in rows]) if rows else {}
    out = []
    for r in rows:
        f = found.get(r["source_ref"])
        if f is not None and f.counter.ref == r["source_ref"] and f.diagnostics is not None and f.link["detail_read_at"]:
            out.append((r, f, f.link["detail_read_at"]))
    return out


def clocks(conn: sqlite3.Connection, states: Callable[[list[str]], dict[str, str]], general: int, now: float) -> list[dict[str, Any]]:
    """The meters `add_clocks` can complete, with the state each has now and the one it will have. `general`: the minutes until a meter
    without a time of its own is not reporting. Nothing is written."""
    open_ = _clockless(conn)
    have = states([r["id"] for r, _f, _at in open_]) if open_ else {}
    out = []
    for r, _f, at in open_:
        state = have[r["id"]]
        late = state == "reporting" and (md.age_s(at, now) or 0) > 60 * em.silent_minutes(r, general)
        out.append({"meter_id": r["id"], "name": r["display_name"], "read_at": at, "state": state, "state_after": "not_reporting" if late else state})
    return out


def add_clocks(conn: sqlite3.Connection, principal: Principal, meter_ids: list[str], request_id: str | None) -> dict[str, Any]:
    """Give existing meters the reading sensor of their device, as a meter connected by the wizard has it: from then on they report as of
    their last real reading. A meter without any measurements gets the ones of its device too; the ones a person chose stay. The registry
    row, the readings, the consumption and the bills are not touched; a meter that has nothing to complete is skipped."""
    open_ = {r["id"]: (r, f) for r, f, _at in _clockless(conn)}
    out = []
    for mid in dict.fromkeys(meter_ids):
        if mid not in open_:
            out.append({"meter_id": mid, "status": "skipped"})
            continue
        r, f = open_[mid]
        sensors = [] if r["has_sensors"] else [(s.role, s.slot or "", s.ref) for s in f.sensors]
        sensors.append(("diagnostics", "", f.diagnostics.ref))
        conn.executemany("INSERT INTO energy_meter_sensors(meter_id, role, slot, source_ref) VALUES (?, ?, ?, ?)", [(mid, *s) for s in sensors])
        audit(conn, actor=principal, action="energy.meter.update", decision="allowed", resource_type="energy_meter", resource_id=mid, request_id=request_id,
              details={"via": "connect", "fields": ["reading_clock"], "sensors": len(sensors)})
        out.append({"meter_id": mid, "status": "completed"})
    return {"items": out, "completed": sum(1 for o in out if o["status"] == "completed")}
