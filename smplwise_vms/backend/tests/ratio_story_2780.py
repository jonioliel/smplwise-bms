"""METERS-EASY-CONNECT-2780: the life of one meter without a transformer ratio - connected, read, read by hand, calibrated, replaced - as the
API answers it at each step. It uses only what 2.77.0 has too: its record on 2.77.0 (tests/fixtures/meter_ratio_one_2780.json) is what this
version must answer as well (tests/test_meters_ratio_2780.py)."""
from __future__ import annotations

import datetime as dt
import re

from smplwise.services import energy_sampler, energy_store, ha_sync

E = "/api/v1/energy"
UTC = dt.timezone.utc
NEW_KEYS = ("ratio", "main", "place")          # what this row adds to the answer of a meter
NO_OWN_TIME = ("stale_after_minutes", None)     # METER-SETTINGS-2790 adds it to a meter: none of its own. The time of all the meters (60) is compared
NO_LOAD_ABOVE_THE_LIMIT = (("measured_kw", None), ("measured_at", None), ("held", None))  # METER-LEVEL-MEMORY-2800 adds them; empty on this meter
OF_THE_RUN = ("today_kwh", "month_kwh", "correlation_id")  # what depends on the hour the test runs at, and the name of a request


def _z(at: dt.datetime) -> str:
    return at.isoformat().replace("+00:00", "Z")


def _plain(v):
    if isinstance(v, dict):
        return {k: _plain(x) for k, x in v.items() if k not in (*NEW_KEYS, *OF_THE_RUN) and (k, x) != NO_OWN_TIME
                and (k, x) not in NO_LOAD_ABOVE_THE_LIMIT}
    if isinstance(v, list):
        return [_plain(x) for x in v]
    if isinstance(v, str):
        v = re.sub(r"\d{4}-\d\d-\d\dT[\d:.]+(?:Z|\+00:00)", "<time>", v)
        v = re.sub(r"\d{4}-\d\d-\d\d", "<day>", v)
        return re.sub(r"\b[0-9a-f]{16}\b", "<id>", v)
    return v


def story(c, db, settings) -> list:
    out: list = []

    def call(method: str, path: str, **kw):
        r = c.request(method, f"{E}/{path}", **kw)
        out.append([method, _plain(path.split("/")[-1]).replace("<id>", "<meter>"), r.status_code, _plain(r.json())])
        return r.json()

    def show(value: str) -> None:
        with db.connection(durable=False) as conn:
            ha_sync.upsert_state(conn, {"entity_id": "sensor.plain", "state": value, "attributes": {
                "friendly_name": "Plain", "unit_of_measurement": "kWh", "device_class": "energy", "state_class": "total_increasing"}})

    def tick(at: dt.datetime) -> None:
        energy_sampler.tick(db, settings, at.timestamp(), require_connection=False)

    t0 = dt.datetime.fromtimestamp(int(dt.datetime.now(UTC).timestamp()) // 900 * 900 - 6300, UTC)  # on a quarter hour, at least 105 minutes ago
    at = [t0 + dt.timedelta(minutes=i) for i in range(101)]
    show("1000")
    mid = call("POST", "meters", json={"source_ref": "sensor.plain", "display_name": "plain"})["id"]
    with db.connection() as conn:
        started = _z(t0 - dt.timedelta(minutes=5))
        conn.execute("UPDATE energy_meters SET created_at = ?", (started,))
        conn.execute("UPDATE energy_meter_epochs SET started_at = ?", (started,))
    for i in range(11):
        show(str(1000 + 0.1 * i))
        tick(at[i])
    reading = {"read_at": _z(at[10]), "value": "1003.337", "unit": "kWh"}
    call("POST", f"meters/{mid}/manual-readings", json={**reading, "dry_run": True})
    rid = call("POST", f"meters/{mid}/manual-readings", json=reading)["reading"]["id"]
    call("POST", f"meters/{mid}/manual-readings", json={"read_at": _z(t0 - dt.timedelta(days=20)), "value": 0.9901, "unit": "MWh", "dry_run": True})
    from zoneinfo import ZoneInfo

    day = (t0 - dt.timedelta(minutes=5)).astimezone(ZoneInfo("Asia/Jerusalem")).date().isoformat()
    call("POST", f"meters/{mid}/calibrations", json={"effective_date": day, "factor": "1.02", "anchor_reading_id": rid, "dry_run": True})
    call("POST", f"meters/{mid}/calibrations", json={"effective_date": day, "factor": "1.02", "anchor_reading_id": rid})
    body = {"revision": 1, "at": _z(at[20]), "old_final_reading_kwh": 1010.555, "new_start_reading_kwh": 125.25, "note": "n"}
    call("POST", f"meters/{mid}/replace/preview", json={**body, "old_final_reading_kwh": 1})
    call("POST", f"meters/{mid}/replace/preview", json={**body, "old_final_reading_kwh": None})
    call("POST", f"meters/{mid}/replace/preview", json=body)
    call("POST", f"meters/{mid}/replace", json=body)
    for i in range(21, 41):
        show(str(125.25 + 0.05 * (i - 20)))
        tick(at[i])
    call("GET", f"meters/{mid}")
    call("GET", f"meters/{mid}/manual-readings")
    call("GET", "meters")
    call("GET", "consumption", params={"meter_ids": mid, "from": _z(t0 - dt.timedelta(minutes=45)), "to": _z(at[100] + dt.timedelta(minutes=30))})
    with energy_store.store_for(settings).db.connection(mode="read") as conn:
        out.append(["readings", [[(r[0] - int(t0.timestamp())), r[1], r[2]] for r in conn.execute("SELECT ts, value_wh, flags FROM readings ORDER BY ts")]])
    with db.connection(mode="read") as conn:
        out.append(["epochs", [list(r) for r in conn.execute("SELECT start_reading_wh, end_reading_wh, reason FROM energy_meter_epochs ORDER BY started_at")]])
    return out
