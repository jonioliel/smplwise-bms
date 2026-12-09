"""UNMAPPED-2610 (owner plan 2026-12-07, item 10, wave C / 2.61): "found but not yet mapped" - one consolidated list of what the system
found in the home system that no module uses yet, merged from the modules' own candidate lists, with "add as..." and "ignore".

The sources (each read the way its own module reads it; one source that fails never hides the others - it is reported in `failed`):
- `meter`        electricity: a sensor the electricity module would accept as a meter (verdict ok / warning), not a meter yet
                 (services/energy_meters.candidates);
- `water_meter`  water: the same for water meters (services/water_meters.candidates);
- `generator`    a registry device whose name / maker / model reads as a generator (generator_catalog.GENERATOR_HINT) and that is not a
                 generator of the module yet (the module's own detection registers the ones it can map by itself);
- `door`         an intercom (WisKey) lock with no door mapping, with the module's own single-relay suggestion when there is one
                 (services/intercom_doors);
- `device`       a home device with no area: neither the device nor any of its controllable entities is in an area, so no home screen
                 shows it (services/devices.UNASSIGNED);
- `temperature`  a temperature sensor or a thermostat no temperature unit uses (services/temperature.is_temperature_entity).
The elevator, wall-screen and camera-scan pickers are not lists of found things (every binary sensor; every user; a scan the
administrator starts), so the screen links to them instead (`links`), as the plan's text for the camera scan already does.

"Ignore" is per item (`key` = "<kind>:<ref>"), kept in the setting `setup.unmapped_ignored` (a JSON list, at most MAX_IGNORED keys; an
ignored key whose item disappeared is dropped at the next change). Ignored items stay in the answer (`ignored: true`) so the screen can
show them and restore one; the counts (`open`) leave them out - that is the number the getting-started list shows.

Large sites (review fixes, Fable 09.12, finding 15): each source reads up to SCAN_MAX of its candidates; items a module already uses
and ignored items are taken out BEFORE the answer is cut to MAX_PER_KIND open items per kind, so ignoring the first ones brings the
next ones into view, and `open` counts every open item read. A kind whose open items were cut (or whose source hit SCAN_MAX) says so
with `truncated: true` in its count. Pruning the ignore list reads the sources on the request's READ connection before the write
transaction (`alive_keys`, then `set_ignored(..., alive=)`), and is skipped when a source failed or was cut at SCAN_MAX.
Names, areas and ids only: never a state, an attribute or an address. Read-only, except the ignore list."""
from __future__ import annotations

import json
import logging
import sqlite3
from collections.abc import Callable
from typing import Any

from ..db import get_setting, set_setting
from ..i18n import register

log = logging.getLogger(__name__)

register("unmapped", {
    "bad_key": ("פריט לא מוכר ברשימה.", "An unknown item of the list."),
})

KINDS: tuple[str, ...] = ("meter", "water_meter", "generator", "door", "device", "temperature")
IGNORED_KEY = "setup.unmapped_ignored"
MAX_IGNORED = 2000
MAX_PER_KIND = 200  # open items per kind in the answer (and, apart, ignored items per kind)
SCAN_MAX = 5000  # candidates one source reads at most; a source that returns this many is cut (`truncated`)
HOME_DOMAINS: tuple[str, ...] = ("light", "switch", "cover", "climate", "fan", "lock", "media_player", "valve", "water_heater", "humidifier", "vacuum")
LINKS: tuple[dict[str, str], ...] = (
    {"id": "cameras", "href": "#/system/security/cameras"},
    {"id": "elevators", "href": "#/infra/elevators"},
    {"id": "wall", "href": "#/system/wall"},
)


def _item(kind: str, ref: str, name: str | None, *, area: str | None = None, detail: str | None = None,
          suggestion: dict[str, Any] | None = None) -> dict[str, Any]:
    return {"key": f"{kind}:{ref}", "kind": kind, "ref": ref, "name": (name or "").strip() or ref, "area_name": area or None,
            "detail": detail or None, "suggestion": suggestion, "ignored": False}


Found = tuple[list[dict[str, Any]], bool]  # a source's items (never cut to MAX_PER_KIND) and whether it stopped at SCAN_MAX


def _meters(conn: sqlite3.Connection) -> Found:
    from . import energy_meters

    found = energy_meters.candidates(conn, None, None, False, SCAN_MAX)  # the meters already registered are dropped below, before any cut
    return ([_item("meter", c["ref"], c["name"], area=c["area_name"], detail=c["unit"])
             for c in found if c["verdict"] in ("ok", "warning") and not c["already_meter_id"]], len(found) >= SCAN_MAX)


def _water(conn: sqlite3.Connection) -> Found:
    from . import water_meters

    found = water_meters.candidates(conn, None, None, False, SCAN_MAX)
    return ([_item("water_meter", c["ref"], c["name"], area=c["area_name"], detail=c["unit"])
             for c in found if c["verdict"] in ("ok", "warning") and not c["already_meter_id"]], len(found) >= SCAN_MAX)


def _generators(conn: sqlite3.Connection) -> Found:
    from . import generator_catalog as cat
    from . import generator_core as core
    from . import generator_store as store

    taken = store.taken_device_refs(conn)
    by_device = core._device_entities(conn)
    out = []
    for d in store.live_registry_devices(conn):
        if d["device_id"] in taken or not by_device.get(d["device_id"]):
            continue
        if cat.GENERATOR_HINT.search(f"{core._device_name(d)} {d['manufacturer'] or ''} {d['model'] or ''}"):
            out.append(_item("generator", d["device_id"], core._device_name(d), detail=" ".join(x for x in (d["manufacturer"], d["model"]) if x) or None))
            if len(out) >= SCAN_MAX:
                return out, True
    return out, False


def _doors(conn: sqlite3.Connection) -> Found:
    from . import intercom_doors

    mapped = {r["entity_id"] for r in intercom_doors.map_rows(conn)}
    sugg = intercom_doors.suggestions(conn)
    out = []
    for e in intercom_doors.wiskey_locks(conn):
        if e["removed_at"] or e["disabled"] or e["entity_id"] in mapped:
            continue
        s = sugg.get(e["entity_id"])
        out.append(_item("door", e["entity_id"], e["name"], suggestion={"station_id": s.station_id, "relay": s.relay} if s else None))
        if len(out) >= SCAN_MAX:
            return out, True
    return out, False


def _devices(conn: sqlite3.Connection) -> Found:
    marks = ",".join("?" * len(HOME_DOMAINS))
    rows = conn.execute(
        f"""SELECT d.device_id, COALESCE(NULLIF(TRIM(d.name_by_user), ''), d.name) AS name, d.manufacturer, d.model, COUNT(e.entity_id) AS n
            FROM ha_devices d JOIN ha_entities e ON e.device_id = d.device_id
            WHERE d.removed_at IS NULL AND (d.area_id IS NULL OR d.area_id = '') AND e.removed_at IS NULL AND e.disabled = 0
              AND e.domain IN ({marks})
            GROUP BY d.device_id
            HAVING SUM(CASE WHEN e.area_id IS NOT NULL AND e.area_id <> '' THEN 1 ELSE 0 END) = 0
            ORDER BY name, d.device_id LIMIT ?""", (*HOME_DOMAINS, SCAN_MAX)).fetchall()
    return ([_item("device", r["device_id"], r["name"], detail=" ".join(x for x in (r["manufacturer"], r["model"]) if x) or None) for r in rows],
            len(rows) >= SCAN_MAX)


def _temperature(conn: sqlite3.Connection) -> Found:
    from . import temperature as t
    from . import temperature_store as ts

    try:
        used = {r[0] for r in conn.execute("SELECT temp_entity_id FROM infra_temp_units").fetchall()}
    except sqlite3.OperationalError:  # a database before the temperature module
        used = set()
    out = []
    for r in ts.candidate_entities(conn, ("sensor", "climate")):
        if r["entity_id"] in used or not t.is_temperature_entity(r):
            continue
        out.append(_item("temperature", r["entity_id"], r["name"] or r["original_name"], area=r["area_name"], detail=r["domain"]))
        if len(out) >= SCAN_MAX:
            return out, True
    return out, False


SOURCES: dict[str, Callable[[sqlite3.Connection], Found]] = {
    "meter": _meters, "water_meter": _water, "generator": _generators, "door": _doors, "device": _devices, "temperature": _temperature,
}


def read_ignored(conn: sqlite3.Connection) -> list[str]:
    try:
        raw = json.loads(get_setting(conn, IGNORED_KEY) or "[]")
    except (TypeError, ValueError):
        return []
    return [x for x in raw if isinstance(x, str)][:MAX_IGNORED] if isinstance(raw, list) else []


def _read_sources(conn: sqlite3.Connection) -> tuple[dict[str, Found], list[str]]:
    """Every source's full answer by kind (not cut), and the kinds whose source failed."""
    found: dict[str, Found] = {}
    failed: list[str] = []
    for kind in KINDS:
        try:
            got, capped = SOURCES[kind](conn)
        except Exception:  # noqa: BLE001 - one module's failure never hides the others; the screen names the source
            log.warning("unmapped: the %s source failed", kind, exc_info=True)
            failed.append(kind)
            continue
        found[kind] = (list(got), bool(capped))
    return found, failed


def collect(conn: sqlite3.Connection) -> dict[str, Any]:
    """The consolidated list: per kind, the open items (registered ones already left out by the sources, ignored ones taken out) cut
    to MAX_PER_KIND, then the ignored ones flagged (also at most MAX_PER_KIND); the counts per kind over everything read, with
    `truncated` when open items were cut; the sources that failed; the links."""
    ignored = set(read_ignored(conn))
    found, failed = _read_sources(conn)
    items: list[dict[str, Any]] = []
    counts = []
    for kind in KINDS:
        got, capped = found.get(kind, ([], False))
        open_items = [it for it in got if it["key"] not in ignored]
        ignored_items = [it for it in got if it["key"] in ignored]
        for it in ignored_items:
            it["ignored"] = True
        items.extend(open_items[:MAX_PER_KIND])
        items.extend(ignored_items[:MAX_PER_KIND])
        counts.append({"kind": kind, "open": len(open_items), "ignored": len(ignored_items),
                       "truncated": capped or len(open_items) > MAX_PER_KIND})
    return {"items": items, "counts": counts, "open": sum(c["open"] for c in counts), "ignored": sum(c["ignored"] for c in counts),
            "failed": failed, "links": [dict(x) for x in LINKS]}


def alive_keys(conn: sqlite3.Connection) -> set[str] | None:
    """The keys of every item the sources find now - read on a READ connection, before the write transaction of `set_ignored`.
    None when pruning would be unsafe: a source failed, or one stopped at SCAN_MAX (its items beyond that may still exist)."""
    try:
        found, failed = _read_sources(conn)
    except Exception:  # noqa: BLE001 - pruning is housekeeping only
        log.warning("unmapped: pruning the ignore list skipped", exc_info=True)
        return None
    if failed or any(capped for _got, capped in found.values()):
        return None
    return {it["key"] for got, _capped in found.values() for it in got}


def set_ignored(conn: sqlite3.Connection, keys: list[str], ignored: bool, alive: set[str] | None = None) -> dict[str, int]:
    """Ignore / restore `keys` on the write connection `conn`. `alive` (alive_keys, read BEFORE this write transaction; None = no
    pruning) drops the kept keys whose item no longer exists. Newest last, at most MAX_IGNORED. Returns how many keys changed and
    how many are kept. No source is read here."""
    current = read_ignored(conn)
    before = set(current)
    if ignored:
        current = [k for k in current if k not in keys] + list(dict.fromkeys(keys))
    else:
        drop = set(keys)
        current = [k for k in current if k not in drop]
    if alive is not None:
        current = [k for k in current if k in alive]
    current = current[-MAX_IGNORED:]
    set_setting(conn, IGNORED_KEY, json.dumps(current))
    return {"changed": len(before.symmetric_difference(current)), "kept": len(current)}
