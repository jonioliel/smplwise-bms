"""HA-2701-READY-2640: will the platform that runs today's Home Assistant satisfy what the installed WisKey integration declares?

Home Assistant checks every custom integration's `requirements` against the packages of its own Python environment before it sets the
integration up, and a requirement it cannot satisfy ends in "requirements not found": the integration is not loaded (core#197485: from
2027.1 Core pins `cryptography==51.0.1`; WisKey 2.0.1-rc.10 declares `cryptography>=48.0.1,<51`).

Arx cannot read the platform's installed packages. What it can read is (a) the installed integration's own `manifest.json` (the same
file the WisKey package card reads: `wiskey_package.read_installed_requirements`) and (b) the platform's version (`ha_sync.STATE`).
The pins below are the facts published in Home Assistant's `package_constraints.txt` for those versions (read 2026-12-11); a version
Arx has no pin for is NOT judged. Only ceilings are judged (`<`, `<=`, `==`): a later core keeps at least the pin of the version Arx
knows, so a ceiling that fails today keeps failing, while a floor (`>=`) could be met by a later pin.

Read-only: no device, no Home Assistant call. The answer carries package names, the requirement text and the pin, never anything else
from the manifest."""
from __future__ import annotations

import re
from typing import Any, NamedTuple

class CorePin(NamedTuple):
    floor: tuple[int, int, int]  # the first Home Assistant version the pins hold from
    pins: dict[str, str]
    source: str                  # where the pins were read
    read_on: str                 # the day they were read (YYYY-MM-DD)


# Newest last. RE-CHECK the 2027.1 entry at 2027.1.0b0 and at the 2027.1.0 release (it is core `dev`, not a release). Extend when a new core
# publishes a pin.
CORE_PINS: tuple[CorePin, ...] = (
    CorePin((2026, 12, 2), {"cryptography": "50.0.2"}, "core 2026.12.2 homeassistant/package_constraints.txt", "2026-12-11"),
    CorePin((2027, 1, 0), {"cryptography": "51.0.1"}, "core dev (2027.1.0.dev0) homeassistant/package_constraints.txt, core#197485", "2026-12-11"),
)

_HA_VERSION = re.compile(r"^(\d{4})\.(\d{1,2})\.(\d{1,3})")
_REQUIREMENT = re.compile(r"^\s*([A-Za-z0-9][A-Za-z0-9._-]*)\s*(?:\[[^\]]*\])?\s*(.*?)\s*$")
_CLAUSE = re.compile(r"^(<=|<|==)\s*(\d+(?:\.\d+)*)$")  # only ceilings; `==51.*`, `>=1`, `!=2` and `~=` do not match
_MAX_TEXT = 200


def ha_key(version: Any) -> tuple[int, int, int] | None:
    m = _HA_VERSION.match(version) if isinstance(version, str) else None
    return (int(m.group(1)), int(m.group(2)), int(m.group(3))) if m else None


def core_pins(ha_version: Any) -> dict[str, str]:
    """The pins known for this Home Assistant version ({} when none are known: older than the first entry, or unreadable)."""
    key = ha_key(ha_version)
    found: dict[str, str] = {}
    if key is None:
        return found
    for entry in CORE_PINS:
        if key >= entry.floor:
            found = entry.pins
    return dict(found)


def _norm(name: str) -> str:
    return re.sub(r"[-_.]+", "-", name).lower()


def _num(v: str) -> tuple[int, ...]:
    parts = [int(x) for x in v.split(".")]
    return tuple((parts + [0, 0, 0, 0])[:max(4, len(parts))])


def conflicts(requirements: Any, ha_version: Any) -> list[dict[str, str]]:
    """[{package, requirement, pin}] for each requirement whose ceiling the platform's pin of that package breaks, in the manifest's order."""
    return _broken(requirements, core_pins(ha_version))


def advance_conflicts(requirements: Any, ha_version: Any) -> dict[str, Any] | None:
    """The first LATER known Home Assistant release (a later year.month than the running one) whose pins break a ceiling:
    `{"version": "2027.1", "conflicts": [...]}`, or None (nothing breaks, the version is unknown, or the running version is the newest known)."""
    key = ha_key(ha_version)
    if key is None:
        return None
    for entry in CORE_PINS:
        if entry.floor[:2] > key[:2]:
            found = _broken(requirements, entry.pins)
            if found:
                return {"version": f"{entry.floor[0]}.{entry.floor[1]}", "conflicts": found}
    return None


def _broken(requirements: Any, core: dict[str, str]) -> list[dict[str, str]]:
    pins = {_norm(k): v for k, v in core.items()}
    if not pins or not isinstance(requirements, list):
        return []
    out: list[dict[str, str]] = []
    for text in requirements:
        if not isinstance(text, str) or len(text) > _MAX_TEXT or ";" in text:  # a marker (python_version, platform) is not evaluated
            continue
        m = _REQUIREMENT.match(text)
        name = _norm(m.group(1)) if m else ""
        if name not in pins or not m:
            continue
        pin = _num(pins[name])
        broken = False
        for clause in (c.strip() for c in m.group(2).split(",") if c.strip()):
            cm = _CLAUSE.match(clause)
            if not cm:
                continue
            op, bound = cm.group(1), _num(cm.group(2))
            width = max(len(pin), len(bound))
            a, b = pin + (0,) * (width - len(pin)), bound + (0,) * (width - len(bound))
            if (op == "<" and not a < b) or (op == "<=" and not a <= b) or (op == "==" and a != b):
                broken = True
        if broken:
            out.append({"package": name, "requirement": text.strip(), "pin": pins[name]})
    return out
