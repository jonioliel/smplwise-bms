"""SCHEDULE-AREA-CLIMATE: what a schedule on a place does with the air conditioners when a slot turns them on (owner 30.12: on, mode, temperature and fan speed).

One wish - a mode, and with it a temperature and a fan speed - meets units that are not alike. For each of them, when it acts:

- the mode is not one of the unit's own: it is not turned on, and nothing at all is sent to it;
- a temperature outside its range: the nearest one that it takes, in its own steps. No temperature is sent to a unit that takes none, or that counts in Fahrenheit;
- a fan speed that it does not have: it is turned on without one, so it keeps its own.

What a unit did not get as asked is written in the run. The mode, the temperature and the fan are the same three signed calls that the unit's own card makes, one
after another, each confirmed by what the unit reports. The mode goes first: many units forget a temperature that they get while they are off."""
from __future__ import annotations

import math
from collections.abc import Iterable
from typing import Any, NamedTuple

from . import ha_bridge

MODES = tuple(m for m in ha_bridge.HVAC_MODES if m != "off")
NO_TEMPERATURE = frozenset({"dry", "fan_only"})  # modes that aim at no temperature
RANGE = ha_bridge.TEMPERATURE_DEFAULT_RANGE
FAN_MAX = 40
TARGET_TEMPERATURE = 1  # the home platform's climate feature


class Climate(NamedTuple):
    """What a slot asks of the air conditioners."""
    hvac_mode: str
    temperature: float | None = None
    fan_mode: str | None = None


class Act(NamedTuple):
    """What a slot does. `climate`: None in a slot that turns on leaves the air conditioners as they are."""
    do: str
    climate: Climate | None = None


OFF = Act("off")


class Fit(NamedTuple):
    """The wish as one unit can take it. `mode`: whether it has the mode. `temperature`, `fan_mode`: what is sent to it, or None."""
    mode: bool
    temperature: float | None
    fan_mode: str | None


def _num(v: Any) -> float | None:
    return float(v) if isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v) else None


def _words(v: Any) -> list[str]:
    return [x for x in v if isinstance(x, str) and x.strip()] if isinstance(v, list) else []


def modes_of(e: dict[str, Any]) -> list[str]:
    return [m for m in _words((e.get("attributes") or {}).get("hvac_modes")) if m in MODES]


def fans_of(e: dict[str, Any]) -> list[str]:
    return [f for f in _words((e.get("attributes") or {}).get("fan_modes")) if len(f.strip()) <= FAN_MAX]


def range_of(e: dict[str, Any]) -> tuple[float, float] | None:
    """The temperatures a unit takes, or None: it takes none, or not in Celsius."""
    a = e.get("attributes") or {}
    features = int(e.get("supported_features") or a.get("supported_features") or 0)
    if features and not features & TARGET_TEMPERATURE or not features and "temperature" not in a and "min_temp" not in a:
        return None
    lo, hi = (_num(a.get(k)) for k in ("min_temp", "max_temp"))
    lo, hi = RANGE[0] if lo is None else lo, RANGE[1] if hi is None else hi
    return None if "F" in str(a.get("temperature_unit") or "").upper() or lo > hi or lo > RANGE[1] else (lo, hi)


def nearest(want: float, lo: float, hi: float, step: float | None) -> float:
    if step and step > 0:
        want = math.floor(want / step + 0.5) * step
        if want < lo:
            want = math.ceil(lo / step - 1e-9) * step
        elif want > hi:
            want = math.floor(hi / step + 1e-9) * step
    return round(min(hi, max(lo, want)), 2)


def fit(e: dict[str, Any], c: Climate) -> Fit:
    if c.hvac_mode not in modes_of(e):
        return Fit(False, None, None)
    span = range_of(e) if c.temperature is not None else None
    fan = next((f for f in fans_of(e) if f.strip().casefold() == c.fan_mode.casefold()), None) if c.fan_mode else None
    return Fit(True, None if span is None or c.temperature is None else nearest(c.temperature, *span, _num((e.get("attributes") or {}).get("target_temp_step"))), fan)


def short(c: Climate, f: Fit) -> dict[str, Any]:
    """What the unit does not get as it was asked, or nothing. `temperature`: the one it gets instead, null for none."""
    if not f.mode:
        return {"mode": False}
    out: dict[str, Any] = {}
    if c.temperature is not None and (f.temperature is None or abs(f.temperature - c.temperature) > 0.01):
        out["temperature"] = f.temperature
    if c.fan_mode and f.fan_mode is None:
        out["fan"] = False
    return out


def steps(e: dict[str, Any], c: Climate, f: Fit) -> list[dict[str, Any]]:
    """The calls for one unit, in their order; none when it is as asked already. A unit that changes its mode gets all of it: what it reports now is of the mode before."""
    if not f.mode:
        return []
    a = e.get("attributes") or {}
    same, now = e.get("state") == c.hvac_mode, _num(a.get("temperature"))
    out: list[dict[str, Any]] = [] if same else [{"action_id": "climate.set_hvac_mode", "args": {"hvac_mode": c.hvac_mode}}]
    if f.temperature is not None and not (same and now is not None and abs(now - f.temperature) <= 0.05):
        out.append({"action_id": "climate.set_temperature", "args": {"temperature": f.temperature}})
    if f.fan_mode is not None and not (same and a.get("fan_mode") == f.fan_mode):
        out.append({"action_id": "climate.set_fan_mode", "args": {"fan_mode": f.fan_mode}})
    return out


def acts_of(kinds: Iterable[str], slots: Iterable[str], climate: Iterable[Any] | None) -> list[Act]:
    """What each slot does, in one form: nothing is asked of air conditioners by a slot that turns off, or by a schedule that does not name them."""
    asked, named = list(climate or []), "climate" in kinds
    out = []
    for i, do in enumerate(slots):
        c = asked[i] if named and do == "on" and i < len(asked) else None
        if isinstance(c, dict):
            t = _num(c.get("temperature"))
            c = Climate(str(c.get("hvac_mode") or ""), t, str(c.get("fan_mode") or "").strip() or None)
        out.append(Act(do, c))
    return out


def as_dicts(acts: Iterable[Act]) -> list[dict[str, Any] | None]:
    return [a.climate._asdict() if a.climate else None for a in acts]


def pack(acts: Iterable[Act]) -> list[Any]:
    """The slots as `schedule_targets.slots_json` keeps them: the action, or the action with what it asks of the air conditioners."""
    return [{"do": a.do, "climate": a.climate._asdict()} if a.climate else a.do for a in acts]


def unpack(stored: Iterable[Any]) -> list[Act]:
    return [Act(x["do"], Climate(**x["climate"])) if isinstance(x, dict) else Act(x) for x in stored]


def options(units: Iterable[dict[str, Any]]) -> dict[str, Any] | None:
    """What can be asked of these units, with how many of them take it. None: there is no air conditioner."""
    units = list(units)
    if not units:
        return None
    modes: dict[str, int] = {}
    fans: dict[str, list[Any]] = {}
    spans = [s for u in units if (s := range_of(u)) is not None]
    for u in units:
        for m in set(modes_of(u)):
            modes[m] = modes.get(m, 0) + 1
        for key, word in {f.strip().casefold(): f.strip() for f in fans_of(u)}.items():
            fans.setdefault(key, [word, 0])[1] += 1
    steps_ = [s for u in units if (s := _num((u.get("attributes") or {}).get("target_temp_step"))) and s > 0]
    return {"count": len(units), "modes": [{"value": m, "count": modes[m]} for m in MODES if m in modes], "fan_modes": [{"value": w, "count": n} for w, n in fans.values()],
            "temperature_count": len(spans), "min_temp": max(RANGE[0], min(s[0] for s in spans)) if spans else None, "max_temp": min(RANGE[1], max(s[1] for s in spans)) if spans else None,
            "step": min(steps_, default=1.0)}
