"""METERS-EASY-CONNECT-2780: every measurement of a meter in one read - what it shows, when it was read and, when there is nothing to
show, why. Reads the state mirror only.

The rule of the whole module: a number is a number, also when it is 0 (a flat with nobody in it); what is missing, unavailable or old is
never a 0 but `value: null` with a reason. How old a reading is comes from the meter's own reading sensor when it has one (the power from
its power read, everything else from its detail read), never from the moment a value last changed: a constant value of a fresh reading is
a reading. A meter without such a sensor, or whose reading sensor was disabled or removed,
carries the time of its last update and is not judged by age.

One time rule for every page: up to 20 minutes a reading is current; from there to the setting "a meter does not report after" (60 minutes
unless changed) it is `late`, which is no fault; after that it is `stale` and the meter is not reporting (energy_provider.statuses, counted
from the same reading). With the setting under 20 minutes there is no `late`."""
from __future__ import annotations

import sqlite3
import time
from collections.abc import Mapping, Sequence
from typing import Any

from . import energy_meters as em
from . import meter_discovery as md
from .meter_places import Reader

_SENSOR_SQL = """SELECT s.meter_id, s.role, s.slot, s.source_ref, e.entity_id, e.unit, e.state, e.disabled, e.removed_at, e.last_updated, e.attributes_json
                 FROM energy_meter_sensors s LEFT JOIN ha_entities e ON e.entity_id = s.source_ref"""


def _units() -> dict[str, str | None]:
    return {**{r: u for r, (_c, _f, u) in md.MEASURES.items()}, **dict.fromkeys(md.COUNTERS, "kWh")}


UNITS = _units()


def value_of(role: str, slot: str | None, row: Any, link: dict[str, Any], ratio: float, now: float, stale_s: int, *, export_off: bool = False) -> dict[str, Any]:
    """One measurement as the API answers it. `row`: the mirror row of its sensor, None when it is gone."""
    out: dict[str, Any] = {"key": role, "slot": slot, "value": None, "unit": UNITS[role], "state": "missing", "reason": None, "read_at": None, "last_value": None}
    if row is None or row["entity_id"] is None or row["removed_at"] is not None:
        out["reason"] = "export_off" if role == "energy_export" and export_off else "sensor_removed"
        return out
    if row["disabled"]:
        out["reason"] = "export_off" if role == "energy_export" and export_off else "sensor_disabled"
        return out
    own_clock = link["state"] != "none"
    out["read_at"] = link["power_read_at" if role == "power" and slot is None else "detail_read_at"] if own_clock else md._iso(row["last_updated"])
    v = md.measured(role, row, ratio)
    if v is None:
        out["reason"] = link["state"] if link["state"] not in ("ok", "none", "unknown") else "unavailable"
        return out
    if own_clock:
        age = md.age_s(out["read_at"], now)
        if age is None or age > stale_s:
            out.update(state="stale", reason="never_read" if age is None else "old_reading", last_value=v)
            return out
        if age > md.FRESH_S:
            out.update(state="late", reason="late_reading", last_value=v)
            return out
    out.update(value=v, state="ok")
    return out


def of_meters(conn: sqlite3.Connection, rows: Sequence[sqlite3.Row], reader: Reader, *, states: Mapping[str, str], general: int, now: float | None = None) -> list[dict[str, Any]]:
    """The measurements of registry rows (energy_meters.list_rows): one query for the counters, one for the measurements; a meter saved
    without its measurements (before this row, or by hand) gets the ones found on its device. `states`: the meters' reporting states as the
    meters page shows them (energy_provider.statuses). `general`: the minutes until a meter without a time of its own is not reporting."""
    now = time.time() if now is None else now
    ids = {r["id"] for r in rows}
    sensors: dict[str, list[sqlite3.Row]] = {}
    for s in conn.execute(_SENSOR_SQL).fetchall():
        if s["meter_id"] in ids:
            sensors.setdefault(s["meter_id"], []).append(s)
    counters = {r["entity_id"]: r for r in conn.execute(
        "SELECT e.* FROM ha_entities e JOIN energy_meters m ON m.source_ref = e.entity_id WHERE m.status <> 'retired'").fetchall()}
    bare = {r["source_ref"]: r["id"] for r in rows if r["id"] not in sensors}
    found = md.find_for(conn, bare) if bare else {}
    out = []
    for m in rows:
        ratio, stale_s = float(m["ratio"]), 60 * em.silent_minutes(m, general)
        mine: list[tuple[str, str | None, Any]] = [("energy_import", None, counters.get(m["source_ref"]))]
        diag = None
        for s in sensors.get(m["id"], []):
            if s["role"] == "diagnostics":
                diag = s if s["entity_id"] is not None and s["removed_at"] is None and not s["disabled"] else None
            else:
                mine.append((s["role"], s["slot"] or None, s))
        if (f := found.get(m["source_ref"])) is not None:
            diag = f.diagnostics.row if f.diagnostics else None
            mine += [(s.role, s.slot, s.row) for s in f.sensors]
        link = md.link_of(diag)
        export_off = diag is not None and em._attrs(diag).get("energy_export_enabled") is False
        values = [value_of(role, slot, r, link, ratio, now, stale_s, export_off=export_off) for role, slot, r in mine]
        values.sort(key=lambda v: (md._ORDER[v["key"]], v["slot"] or ""))
        out.append({"meter_id": m["id"], "name": m["display_name"], "status": m["status"], "state": states[m["id"]], "main": bool(m["is_main"]),
                    "place": reader.out(m["place_floor_id"], m["place_unit_id"]), "link": link,
                    "not_reporting_after_seconds": stale_s, "values": values})
    return out


def other_units(conn: sqlite3.Connection, now: float) -> dict[str, str]:
    """METER-UNIT-FLIP-2810: {meter in use: the unit its counter shows now, when it is not the meter's own}. Of a meter that is not reporting this is the
    reason: its number cannot be counted. A meter that shows no number, or was not read lately, is not in it."""
    rows = conn.execute("""SELECT m.id, m.unit AS own, e.unit, e.state, (SELECT d.attributes_json FROM energy_meter_sensors s JOIN ha_entities d ON d.entity_id = s.source_ref
                             AND d.removed_at IS NULL AND d.disabled = 0 WHERE s.meter_id = m.id AND s.role = 'diagnostics') AS read_json
                           FROM energy_meters m JOIN ha_entities e ON e.entity_id = m.source_ref AND e.removed_at IS NULL
                           WHERE m.status = 'active' AND e.unit <> '' AND e.unit <> m.unit""").fetchall()
    return {r["id"]: r["unit"].strip() for r in rows if (em.unit_of(r["unit"]) or (None,))[0] != r["own"] and md._number(r["state"]) is not None
            and not stale(em._attrs({"attributes_json": r["read_json"]}), now)}


def last_reads(conn: sqlite3.Connection) -> dict[str, float]:
    """{meter id: when its counter was last read} for the meters that have a reading sensor of their own; the others are not in it."""
    out: dict[str, float] = {}
    for r in conn.execute("""SELECT s.meter_id, e.attributes_json FROM energy_meter_sensors s JOIN ha_entities e ON e.entity_id = s.source_ref
                             WHERE s.role = 'diagnostics' AND e.removed_at IS NULL AND e.disabled = 0""").fetchall():
        at = md._iso(em._attrs(r).get("last_detail_read"))
        if at is not None:
            out[r["meter_id"]] = -md.age_s(at, 0)
    return out


def stale(attributes: dict[str, Any] | None, now: float) -> bool:
    """The reading sensor of a meter says its counter was not read lately (services/energy_sampler): what the mirror still shows is an old
    reading, not a new one. False for a meter that has no such sensor."""
    if not attributes or "last_detail_read" not in attributes:
        return False
    age = md.age_s(md._iso(attributes.get("last_detail_read")), now)
    return age is None or age > md.FRESH_S
