"""METERS-EASY-CONNECT-2780: which of the synchronised devices are electricity or water meters, and which sensor of a device measures what.

Reads the state mirror only (`ha_entities`, `ha_devices`); it never calls the infrastructure. A sensor is judged by its device class, its
state class and its unit - never by a manufacturer's name - with the same verdict the registry applies when a meter is saved
(energy_meters.judge, water_meters.judge). The names only sort the sensors of one device: which phase, which register, which circuit.

Two ways to sort them:

* a known layout (`LAYOUTS`): an integration whose unique ids say exactly what each sensor is (`<meter>:total:energy_import`,
  `<meter>:l1:voltage`). The ids decide alone, whatever the sensors are called;
* everything else: the words of the sensor's own name inside its device. What is left of a name after the measuring words are taken out
  ("circuit 2", "Cohen") separates several meters on one device; a counter whose value is the sum of the others is the main one.

One item per meter, with a confidence (high / medium / low) and reasons as codes; the screens hold the texts."""
from __future__ import annotations

import datetime as dt
import logging
import re
import sqlite3
from collections.abc import Callable, Iterable
from dataclasses import dataclass, field
from functools import partial
from typing import Any, TypeVar

from ..test_reset import register_reset
from . import energy_meters as em
from . import water_meters as wm
from .natural_name import name_key
from .timeutil import parse_utc

log = logging.getLogger("smplwise.energy")
_T = TypeVar("_T")

MAX_ITEMS = 500
FRESH_S = 1200  # a reading older than this is no reading: four cycles of the usual 300 seconds
SUM_TOLERANCE = 0.01

# role -> (device class, {unit: factor to the unit of the answer}, the unit of the answer)
MEASURES: dict[str, tuple[str, dict[str, float], str | None]] = {
    "power": ("power", {"W": 0.001, "kW": 1.0, "MW": 1000.0}, "kW"),
    "reactive_power": ("reactive_power", {"var": 0.001, "kvar": 1.0, "Mvar": 1000.0}, "kvar"),
    "apparent_power": ("apparent_power", {"VA": 0.001, "kVA": 1.0, "MVA": 1000.0}, "kVA"),
    "power_factor": ("power_factor", {"": 1.0, "%": 0.01}, None),
    "voltage": ("voltage", {"mV": 0.001, "V": 1.0, "kV": 1000.0}, "V"),
    "current": ("current", {"mA": 0.001, "A": 1.0, "kA": 1000.0}, "A"),
    "frequency": ("frequency", {"Hz": 1.0, "kHz": 1000.0}, "Hz"),
}
COUNTERS = ("energy_import", "energy_export", "tariff")
SCALED = {"power", "reactive_power", "apparent_power", "current", *COUNTERS}  # what a transformer ratio multiplies
ROLES = (*MEASURES, *COUNTERS, "diagnostics")
_ORDER = {r: i for i, r in enumerate(ROLES)}

# ---------------------------------------------------------------- a known layout

# platform -> the parts of its unique ids. `included`: the readings already carry the transformer ratio (primary values).
LAYOUTS: dict[str, dict[str, Any]] = {
    "sw_satec_modbus": {
        "id": re.compile(r"^(?P<meter>.+):(?P<at>total|l[123]):(?P<key>power|reactive_power|apparent_power|power_factor|voltage|current|frequency|energy_import|energy_export)$"),
        "diagnostics": re.compile(r"^(?P<meter>.+):modbus_unit$"),
        "included": True,
    },
}
# What the reading sensor says about the link -> the codes of the API; anything else is "unknown"
LINK_STATES = {"ok", "waiting", "communication_error", "serial_mismatch", "model_mismatch", "identity_error", "format_detection_pending"}
READ_ERRORS = {"priority_error", "detail_error"}


@dataclass
class Sensor:
    ref: str
    own: str                       # its name inside the device
    row: sqlite3.Row
    role: str = ""
    slot: str | None = None
    stem: str = ""
    periodic: bool = False
    plain: bool = True             # not an average, a minimum or a maximum
    confidence: str = "high"
    reason: str = "class_and_unit"

    @property
    def value(self) -> float | None:
        """The counter in kWh (m³ for water) or the measurement in the unit of the answer."""
        return measured(self.role, self.row)

    def out(self) -> dict[str, Any]:
        return {"ref": self.ref, "role": self.role, "slot": self.slot, "confidence": self.confidence, "reason": self.reason}


@dataclass
class Found:
    medium: str
    name: str
    counter: Sensor
    names: list[str]
    device_id: str | None
    area_id: str | None
    area_name: str | None
    model: str | None = None
    confidence: str = "high"
    reasons: list[str] = field(default_factory=lambda: ["counter"])
    sensors: list[Sensor] = field(default_factory=list)
    others: list[Sensor] = field(default_factory=list)
    diagnostics: Sensor | None = None
    included: bool = False         # the readings already carry the transformer ratio

    def lower(self, to: str, reason: str) -> None:
        self.reasons.append(reason)
        if ("high", "medium", "low").index(to) > ("high", "medium", "low").index(self.confidence):
            self.confidence = to

    @property
    def link(self) -> dict[str, Any]:
        return link_of(self.diagnostics.row if self.diagnostics else None)

    @property
    def refs(self) -> set[str]:
        """Every counter of this meter: connected through any of them, it is the same meter."""
        return {self.counter.ref, *(s.ref for s in self.others), *(s.ref for s in self.sensors if s.role in COUNTERS)}


# ---------------------------------------------------------------- one sensor

def _number(state: Any) -> float | None:
    text = str(state if state is not None else "").strip()
    if text.lower() in em.NOT_NUMERIC_STATES:
        return None
    try:
        v = float(text)
    except ValueError:
        return None
    return v if v == v and abs(v) != float("inf") else None


def measured(role: str, row: Any, ratio: float = 1.0) -> float | None:
    """The value of a sensor in the unit the API answers (kWh, kW, V ...), or None when it shows no usable number. `ratio` multiplies
    only what passes through the current transformer."""
    unit = (row["unit"] or "").strip()
    v = _number(row["state"])
    if v is None:
        return None
    if role == "water":
        ml = wm.to_ml(row["state"], wm.UNITS[unit.lower()][1]) if unit.lower() in wm.UNITS else None
        return None if ml is None else round(ml / 1_000_000, 3)
    if role in COUNTERS:
        factor = em.unit_of(unit)
        return None if factor is None or v < 0 else round(v * factor[1] * ratio / 1000, 3)
    k = MEASURES[role][1].get(unit)
    return None if k is None else round(v * k * (ratio if role in SCALED else 1.0), 4)


def role_of(row: Any) -> str | None:
    """The measurement a mirror sensor makes, by its device class and unit; None for a sensor no meter needs."""
    unit, dclass = (row["unit"] or "").strip(), (row["device_class"] or "").lower()
    if dclass == "water" or (not dclass and unit.lower() in wm.UNITS):
        return "water" if wm.judge(row).verdict != "rejected" else None
    if em.unit_of(unit) is not None and dclass in ("", "energy"):
        code = em.judge(row).code
        return "energy_export" if code == "returned_energy" else "energy_import" if em.judge(row).verdict != "rejected" else None
    for role, (cls, units, _u) in MEASURES.items():
        if dclass == cls and unit in units:
            return role
    if not dclass and unit in ("kW", "W"):
        return "power"
    return None


def link_of(row: Any) -> dict[str, Any]:
    """What the reading sensor of a meter says: the state of the link and when the power and everything else were last read."""
    if row is None:
        return {"state": "none", "power_read_at": None, "detail_read_at": None}
    a = em._attrs(row)
    status = str(a.get("poll_status") or "")
    state = status if status in LINK_STATES else "read_error" if status in READ_ERRORS else "unknown"
    return {"state": state, "power_read_at": _iso(a.get("last_priority_read")), "detail_read_at": _iso(a.get("last_detail_read"))}


def _iso(value: Any) -> str | None:
    try:
        return parse_utc(str(value)).astimezone(dt.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z") if value else None
    except (ValueError, TypeError):
        return None


def age_s(read_at: str | None, now: float) -> float | None:
    return None if read_at is None else now - parse_utc(read_at).timestamp()


# ---------------------------------------------------------------- the words of a name

_LETTER = {"a": "1", "b": "2", "c": "3", "r": "1", "s": "2", "t": "3", "א": "1", "ב": "2", "ג": "3"}
_PAIR = {"12": "12", "21": "12", "ab": "12", "23": "23", "32": "23", "bc": "23", "31": "31", "13": "31", "ca": "31", "ac": "31"}
_LINE = re.compile(r"\b(?:l ?([123]) ?l ?([123])|(?:phase ?)?(ab|bc|ca|ac)|[luv]([123])([123]))\b")
_PHASE = re.compile(r"\b(?:(?:phase|line|פאזה|פזה) ?([123abcrst]|א|ב|ג)|([abcrst]) phase|[liuvp] ?([123]))\b")
_NEUTRAL = re.compile(r"\b(?:neutral|אפס)\b")
_TARIFF = re.compile(r"\b(?:(?:tariff|rate|tou|register|תעריף) ?(\d)|t([1-8])|(off ?peak|on ?peak|mid ?peak|peak|shoulder|פסגה|גבע|שפל)"
                     r"|(day|night|low|high|normal) (?:tariff|rate)|(?:tariff|rate) (day|night|low|high|normal))\b")
_PERIOD = re.compile(r"\b(?:daily|today|weekly|monthly|yearly|annual|hourly|this (?:day|week|month|year)|last (?:day|week|month|year)|yesterday|session|trip|since reset"
                     r"|יומי(?:ת)?|היום|אתמול|שבועי(?:ת)?|חודשי(?:ת)?|החודש|שנתי(?:ת)?|השנה)\b")
_STATISTIC = re.compile(r"\b(?:average|avg|mean|max|maximum|min|minimum|peak|demand|ממוצע|מרבי|שיא)\b")
_MEASURING = re.compile(r"\b(?:energy|total|sum|import(?:ed)?|export(?:ed)?|returned|active|reactive|apparent|real|consumption|consumed|usage|used|reading|counter|meter|cumulative"
                        r"|forward|reverse|delivered|received|positive|negative|k?wh|mwh|kvarh|power|factor|pf|cos ?phi|current|voltage|volts?|amps?|ampere|frequency|hz|electric(?:al|ity)?|instantaneous"
                        r"|water|volume|flow|rate|kw|kva|kvar|sensor|value|of|the|phase|tariff"
                        r"|אנרגיה|צריכה|צריכת|מונה|סה״כ|סהכ|סה כ|כולל(?:ת)?|מצטבר(?:ת)?|הספק|זרם|מתח|מקדם|חשמל|קריאה|קריאת|נוכחי(?:ת)?|תדר|מים|ייבוא|ייצוא|פעיל(?:ה)?)\b")
_NUMBERED = re.compile(r"^(?:\D* )?(\d{1,3})$")


def _words(text: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"[_\-./:,()\[\]#|]+", " ", text or "")).strip().casefold()


def _sort(s: Sensor) -> None:
    """Which phase, register and period the sensor's own name says, and what is left of the name (`stem`)."""
    text = _words(s.own)
    if s.role not in COUNTERS and s.role != "water" and _STATISTIC.search(text):
        s.plain = False
        text = _STATISTIC.sub(" ", text)
    if s.role == "energy_import" and (m := _TARIFF.search(text)):
        s.role, s.slot = "tariff", re.sub(r"\s", "", next(g for g in m.groups() if g))
        text = text[:m.start()] + " " + text[m.end():]
    if m := _LINE.search(text):
        pair = (m[1] or "") + (m[2] or "") or m[3] or (m[4] or "") + (m[5] or "")
        if pair in _PAIR and s.slot is None and s.role != "water":
            s.slot = _PAIR[pair]
            text = text[:m.start()] + " " + text[m.end():]
    if s.slot is None and s.role != "water" and (m := _PHASE.search(text)):
        p = next(g for g in m.groups() if g)
        s.slot = _LETTER.get(p, p)
        text = text[:m.start()] + " " + text[m.end():]
    elif s.slot is None and s.role != "water" and _NEUTRAL.search(text):
        s.slot, text = "n", _NEUTRAL.sub(" ", text)
    if _PERIOD.search(text):
        s.periodic, text = True, _PERIOD.sub(" ", text)
    s.stem = re.sub(r"\s+", " ", _MEASURING.sub(" ", text)).strip()


# ---------------------------------------------------------------- one device

def _sums(parts: list[Sensor], whole: Sensor) -> bool:
    """The counter `whole` shows the sum of at least two others."""
    values, total = [p.value for p in parts], whole.value
    return len(parts) >= 2 and total is not None and total > 0 and None not in values and abs(sum(values) - total) <= SUM_TOLERANCE * total  # type: ignore[arg-type]


def _layout_meters(sensors: list[Sensor], layout: dict[str, Any], device: dict[str, Any]) -> list[Found]:
    """A device whose unique ids say what every sensor is."""
    by: dict[str, dict[str, Any]] = {}
    for s in sensors:
        uid = str(s.row["unique_id"] or "")
        if m := layout["diagnostics"].match(uid):
            by.setdefault(m["meter"], {"s": []})["diag"] = s
        elif m := layout["id"].match(uid):
            s.role, s.slot, s.reason = m["key"], None if m["at"] == "total" else m["at"][1:], "known_layout"
            by.setdefault(m["meter"], {"s": []})["s"].append(s)
    out = []
    for g in by.values():
        main = next((s for s in g["s"] if s.role == "energy_import" and s.slot is None), None)
        if main is None or em.judge(main.row).verdict == "rejected":
            continue
        f = Found("electricity", device["name"] or main.own, main, [device["name"] or "", main.own], device["id"], main.row["area_id"], main.row["area_name"],
                  device["model"], reasons=["counter", "known_layout"], included=layout["included"], diagnostics=g.get("diag"))
        f.sensors = [s for s in g["s"] if s is not main]
        if main.value is None:
            f.reasons.append("no_reading")
        if f.link["state"] not in ("ok", "none"):
            f.reasons.append(f.link["state"])
        out.append(f)
    return out


def _judge_counter(f: Found) -> None:
    c = f.counter.row
    a = em._attrs(c)
    if not c["device_class"]:
        f.lower("medium", "no_device_class")
    if not a.get("state_class"):
        f.lower("medium", "no_state_class")
    if f.counter.periodic:
        f.lower("low", "periodic")
    elif a.get("state_class") == "total" and a.get("last_reset"):
        f.lower("medium", "resets")
    if f.counter.value is None:
        f.lower("low", "no_reading")


def _electric_meters(sensors: list[Sensor], device: dict[str, Any]) -> list[Found]:
    sensors = [s for s in sensors if s.role != "water"]  # METERS-CONNECT-MIXED-2800: on a device that counts both, water is a meter of its own (_water_meters)
    counters = [s for s in sensors if s.role in ("energy_import", "tariff")]
    if not counters:
        return []
    whole = [s for s in counters if s.role == "energy_import" and s.slot is None]
    # "Energy 1/2/3" beside an "Energy" that is their sum: phases, not three meters
    bare = [s for s in whole if not s.stem and not s.periodic]
    loose = [s for s in whole if re.fullmatch(r"(?:channel |ch )?[123abc]", s.stem)]
    if len(loose) == 3 and len(bare) == 1 and _sums(loose, bare[0]):
        for s in sensors:
            if s.slot is None and re.fullmatch(r"(?:channel |ch )?[123abc]", s.stem):
                s.slot, s.stem = _LETTER.get(s.stem[-1], s.stem[-1]), ""
        whole = [s for s in whole if s.slot is None]
    stems = list(dict.fromkeys(s.stem for s in counters))
    out: list[Found] = []
    for stem in stems:
        mine = [s for s in counters if s.stem == stem]
        mains = [s for s in mine if s.role == "energy_import" and s.slot is None]
        phases = [s for s in mine if s.role == "energy_import" and s.slot is not None]
        tariffs = [s for s in mine if s.role == "tariff"]
        rest = [s for s in sensors if s.role not in ("energy_import", "tariff") and (s.stem == stem or len(stems) == 1)]
        name = device["name"] or ""
        if len(stems) > 1 and stem:
            number = _NUMBERED.match(stem)
            name = f"{name} {number[1] if number else _title(mine[0].own, stem)}".strip()
        if not mains:  # no counter of the whole meter: each phase or register is a meter of its own
            for s in phases or tariffs:
                f = _found(s, f"{name} {'L' if s.role == 'energy_import' else 'T' if s.slot and s.slot.isdigit() else ''}{s.slot}".strip(), device)
                f.lower("low", "phase_only" if s.role == "energy_import" else "tariff_only")
                f.sensors = [r for r in _best(rest, stem) if s.role == "energy_import" and r.slot == s.slot]
                _judge_counter(f)
                out.append(f)
            continue
        steady = [s for s in mains if not s.periodic] or mains
        main, reason = steady[0], None
        for s in steady:
            if _sums(phases, s):
                main, reason = s, "sum_of_phases"
            elif _sums(tariffs, s):
                main, reason = s, "sum_of_tariffs"
        top = max(steady, key=lambda s: s.value if s.value is not None else -1.0)
        if reason is None and len(steady) >= 4 and _sums([s for s in steady if s is not top], top):
            main, reason = top, "sum_of_parts"
        if reason is None and len(steady) > 1:  # the shortest name: "Energy" before "Energy import B"
            main = min(steady, key=lambda s: (len(_words(s.own)), s.own))
        f = _found(main, name or main.own, device)
        if reason:
            f.reasons.append(reason)
        elif len(steady) > 1:
            f.lower("medium", "several_counters")
        f.others = [s for s in mains if s is not main]
        f.sensors = [*_best(rest, stem), *phases, *tariffs]
        _judge_counter(f)
        out.append(f)
    return out


def _found(main: Sensor, name: str, device: dict[str, Any], medium: str = "electricity") -> Found:
    return Found(medium, name, main, [device["name"] or "", main.own], device["id"], main.row["area_id"], main.row["area_name"], device["model"])


def _title(own: str, stem: str) -> str:
    """The part of a sensor's own name that names its circuit, in its original letters."""
    at = _words(own).find(stem)
    flat = re.sub(r"\s+", " ", re.sub(r"[_\-./:,()\[\]#|]+", " ", own)).strip()
    return flat[at:at + len(stem)] if at >= 0 else stem


def _best(sensors: Iterable[Sensor], stem: str) -> list[Sensor]:
    """One sensor for each measurement and phase: of this very circuit before the device's, a plain reading before an average."""
    out: dict[tuple[str, str | None], Sensor] = {}
    for s in sorted(sensors, key=lambda s: (s.stem != stem, not s.plain, len(s.own), s.ref)):
        if (s.role, s.slot) not in out:
            if s.stem != stem:
                s.confidence, s.reason = "medium", "same_device"
            out[(s.role, s.slot)] = s
    return list(out.values())


def _water_meters(sensors: list[Sensor], device: dict[str, Any]) -> list[Found]:
    counters = [s for s in sensors if s.role == "water"]
    out = []
    for stem in dict.fromkeys(s.stem for s in counters):
        mine = [s for s in counters if s.stem == stem]
        main = min(mine, key=lambda s: (s.periodic, len(s.own), s.ref))
        several = len({s.stem for s in counters}) > 1
        f = _found(main, f"{device['name'] or ''} {_title(main.own, stem) if several and stem else ''}".strip() or main.own, device, "water")
        f.others = [s for s in mine if s is not main]
        _judge_counter(f)
        out.append(f)
    return out


# ---------------------------------------------------------------- the whole mirror

_SQL = f"""SELECT e.entity_id, e.unique_id, e.platform, e.name, e.original_name, e.domain, e.device_class, e.unit, e.state, e.attributes_json, e.area_id, e.area_name,
                  e.device_id, e.last_updated, e.disabled, e.removed_at, {em.DEVICE_NAME_SQL} AS device_name, d.model AS device_model
           FROM ha_entities e LEFT JOIN ha_devices d ON d.device_id = e.device_id AND d.removed_at IS NULL
           WHERE e.removed_at IS NULL AND e.disabled = 0 AND e.domain = 'sensor'"""
_CLASSES = ("energy", "water", *(c for c, _units, _u in MEASURES.values()))
_WANTED = f"""(e.device_class IN ({', '.join('?' * len(_CLASSES))}) OR lower(COALESCE(e.unit, '')) IN ('kwh', 'wh', 'mwh', 'kw', 'w')
               OR lower(COALESCE(e.unit, '')) IN ({', '.join('?' * len(wm.UNITS))}) OR e.platform IN ({', '.join('?' * len(LAYOUTS))}))"""
_ARGS = (*_CLASSES, *wm.UNITS, *LAYOUTS)


def _own_name(r: sqlite3.Row) -> str:
    """The sensor's name inside its device: its own name, else its full name without the device's."""
    own, dev = (r["original_name"] or "").strip(), (r["device_name"] or "").strip()
    name = own or (r["name"] or "").strip() or r["entity_id"].split(".", 1)[1]
    if dev and name.casefold().startswith(dev.casefold()) and len(name) > len(dev):
        name = name[len(dev):].strip(" -_:")
    return name


def _sensor(r: sqlite3.Row) -> Sensor | None:
    """A sensor with what its own name says; None for one no meter needs. Of a known layout, the unique ids say it later."""
    s = Sensor(r["entity_id"], _own_name(r), r)
    if r["platform"] in LAYOUTS and r["device_id"]:
        return s
    role = role_of(r)
    if role is None:
        return None
    s.role = role
    _sort(s)
    return s


def _by_role(found: list[Found]) -> list[Found]:
    for f in found:
        f.sensors.sort(key=lambda s: (_ORDER[s.role], s.slot or ""))
    return found


def _of_device(did: str, rows: list[sqlite3.Row]) -> list[Found]:
    sensors = [s for s in map(_sensor, rows) if s is not None]
    if not sensors:
        return []
    first = sensors[0].row
    device = {"id": did, "name": first["device_name"], "model": first["device_model"]}
    known = next((s.row["platform"] for s in sensors if s.row["platform"] in LAYOUTS), None)  # a helper of another kind may sit on the same device
    if known is not None:
        return _by_role(_layout_meters([s for s in sensors if s.row["platform"] == known], LAYOUTS[known], device))
    return _by_role(_electric_meters(sensors, device) + _water_meters(sensors, device))


def _of_no_device(sensors: list[Sensor]) -> list[Found]:
    device = {"id": None, "name": None, "model": None}
    found = _by_role(_electric_meters(sensors, device) + _water_meters(sensors, device))
    for f in found:
        f.name = f.counter.row["name"] or f.counter.own
        f.lower("medium", "no_device")
    return found


_left_out: set[str] = set()  # what was written in the log already: these lists are read again and again
register_reset(__name__, ("_left_out",), _left_out.clear)


def _one(key: str, read: Callable[[], _T], nothing: _T) -> _T:
    """What `read` finds on one device. A device that cannot be understood is left out, with a line in the log, and the others are listed."""
    try:
        return read()
    except Exception:  # noqa: BLE001 - whatever it is, it is this device's own
        if key not in _left_out:
            _left_out.add(key)
            log.warning("no meters were looked for on %s: what it reports was not understood", key, exc_info=True)
        return nothing


def _group(rows: list[sqlite3.Row]) -> list[Found]:
    out: list[Found] = []
    devices: dict[str, list[sqlite3.Row]] = {}
    groups: dict[str, list[Sensor]] = {}
    for r in rows:
        if r["device_id"]:
            devices.setdefault(r["device_id"], []).append(r)
        elif (s := _one(r["entity_id"], partial(_sensor, r), None)) is not None:
            groups.setdefault(s.stem or s.ref, []).append(s)
    for did, mine in devices.items():
        out += _one(did, partial(_of_device, did, mine), [])
    for sensors in groups.values():
        out += _one(sensors[0].ref, partial(_of_no_device, sensors), [])
    return out


def included(conn: sqlite3.Connection, ref: str, found: Found | None) -> bool:
    """The readings of this counter carry the transformer ratio already: a ratio typed over them would multiply every bill. Of a counter that is not
    among the meters found, its integration says it."""
    if found is not None:
        return found.included
    row = conn.execute("SELECT platform FROM ha_entities WHERE entity_id = ?", (ref,)).fetchone()
    return row is not None and row["platform"] in LAYOUTS and bool(LAYOUTS[row["platform"]]["included"])


def find(conn: sqlite3.Connection) -> list[Found]:
    """Every meter of the mirror, in the order a person reads names (2 before 11)."""
    out = _group(conn.execute(f"{_SQL} AND {_WANTED} ORDER BY e.entity_id", _ARGS).fetchall())
    return sorted(out, key=lambda f: (name_key(f.name), f.counter.ref))[:MAX_ITEMS]


def find_for(conn: sqlite3.Connection, refs: Iterable[str]) -> dict[str, Found]:
    """{counter ref: its meter} for a few counters: only their devices are read."""
    refs = list(dict.fromkeys(refs))
    out: dict[str, Found] = {}
    for i in range(0, len(refs), 400):
        part = refs[i:i + 400]
        marks = ", ".join("?" * len(part))
        rows = conn.execute(f"""{_SQL} AND {_WANTED} AND (e.entity_id IN ({marks}) OR e.device_id IN (SELECT device_id FROM ha_entities WHERE entity_id IN ({marks}) AND device_id IS NOT NULL)
                                OR (e.device_id IS NULL AND EXISTS (SELECT 1 FROM ha_entities x WHERE x.entity_id IN ({marks}) AND x.device_id IS NULL)))
                                ORDER BY e.entity_id""", (*_ARGS, *part, *part, *part)).fetchall()
        for f in _group(rows):
            for ref in {f.counter.ref, *(s.ref for s in f.others)}:
                if ref in part:
                    out[ref] = f
    return out
