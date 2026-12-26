"""SENSOR-PICK-FAST-2810: the sensors to choose a meter from come in the same order and with the same answer as when every sensor was read whole
(METER-NAME-ORDER-2800), of electricity and of water, and only the ones of the page are read whole. Invented names only."""
from __future__ import annotations

import json
import random

import pytest
from test_meters_easy_connect_2780 import w  # noqa: F401 - the fixture

from smplwise.services import energy_meters as em
from smplwise.services import sensor_pick
from smplwise.services import water_meters as wm
from smplwise.services.natural_name import name_key

LIKELY = {em: "CASE WHEN lower(COALESCE(e.unit, '')) IN ('kwh', 'wh', 'mwh') THEN 0 WHEN e.device_class = 'energy' THEN 1 ELSE 2 END",
          wm: "CASE WHEN e.device_class = 'water' THEN 0 WHEN lower(COALESCE(e.unit, '')) IN ('l', 'm³', 'm3', 'gal', 'ft³') THEN 1 ELSE 2 END"}
KINDS = [("kWh", "energy"), ("Wh", None), ("MWh", "energy"), ("mWh", "energy"), (" kWh ", None), ("W", "power"), (None, "energy"), ("m³", "water"), ("L", None), (" L", None),
         ("L/min", "volume_flow_rate"), ("ft3", "water"), ("gal", "gas"), ("°C", "temperature"), ("%", None), (None, None)]
WORDS = ["Office", "office", "משרד", "לוח", "Board", "קומה", "Meter returned", "מונה", ""]
MARKS = ["", "", "", " -", "-", " ", "  ", "\u200f", " \u2212"]


def one_read(module, conn, q, area_id, include_rejected, limit):
    """The way it was: every sensor whole, put in order, and cut."""
    where, args = ["e.removed_at IS NULL", "e.disabled = 0", "e.domain = 'sensor'"], []
    if q:
        where.append("(e.name LIKE ? OR e.original_name LIKE ? OR e.entity_id LIKE ? OR d.name LIKE ? OR d.name_by_user LIKE ?)")
        args += [f"%{q.strip()}%"] * 5
    if area_id:
        where.append("e.area_id = ?")
        args.append(area_id)
    rows = conn.execute(f"""SELECT e.*, COALESCE(NULLIF(d.name_by_user, ''), NULLIF(d.name, '')) AS device_name, {LIKELY[module]} AS likely
                            FROM ha_entities e LEFT JOIN ha_devices d ON d.device_id = e.device_id AND d.removed_at IS NULL WHERE {' AND '.join(where)}""", args).fetchall()
    rows = sorted(rows, key=lambda r: (r["likely"], name_key(r["name"]), r["entity_id"]))[:limit * 4]
    table = "energy_meters" if module is em else "water_meters"
    live = {r[0] for r in conn.execute(f"SELECT source_ref FROM {table} WHERE status <> 'retired'").fetchall()}
    devices = {r["device_id"] for r in conn.execute("SELECT entity_id, device_id FROM ha_entities WHERE device_id IS NOT NULL").fetchall() if r["entity_id"] in live}
    out = []
    for r in rows:
        v = module.judge(r, same_device_meter=r["device_id"] in devices and r["entity_id"] not in live)
        if v.verdict != "rejected" or include_rejected:
            out.append((r["entity_id"], r["name"] or r["original_name"] or r["entity_id"], r["device_name"], r["area_name"], r["unit"], r["state"], v.verdict, v.code))
    return out[:limit]


def now(module, conn, *args):
    return [(c["ref"], c["name"], c["device_name"], c["area_name"], c["unit"], c["state"], c["verdict"], c["code"]) for c in module.candidates(conn, *args)]


def fill(conn, rng: random.Random, sensors: int) -> None:
    conn.execute("DELETE FROM ha_entities")
    conn.execute("DELETE FROM ha_devices")
    need = {t: [r["name"] for r in conn.execute(f"PRAGMA table_info({t})") if r["notnull"] and r["dflt_value"] is None] for t in ("ha_entities", "ha_devices")}

    def put(table, **v):
        v = {**dict.fromkeys(need[table], "2026-12-01T00:00:00Z"), **v}
        conn.execute(f"INSERT INTO {table}({', '.join(v)}) VALUES ({', '.join('?' * len(v))})", list(v.values()))

    for d in range(12):
        put("ha_devices", device_id=f"d{d}", name=f"Device {d}", name_by_user=rng.choice([None, "", f"לוח {d}"]), removed_at=rng.choice([None, None, None, "2026-12-02T00:00:00Z"]))
    for i in rng.sample(range(sensors * 3), sensors):
        unit, kind = rng.choice(KINDS)
        name = f"{rng.choice(WORDS)}{rng.choice(MARKS)}{rng.choice(['', rng.randint(0, 30)])}{rng.choice(['', '', ' א', 'b', '-2'])}"
        put("ha_entities", entity_id=f"sensor.x{i}", domain=rng.choice(["sensor"] * 9 + ["switch"]), name=name, original_name=rng.choice([None, "Energy 7"]), device_class=kind, unit=unit,
            state=rng.choice(["5", "0", "-1", "on", None, "unavailable"]), device_id=rng.choice([None, *(f"d{d}" for d in range(14))]), area_id=rng.choice([None, "a1", "a2"]),
            attributes_json=rng.choice([None, "{", json.dumps({"state_class": rng.choice(["total", "total_increasing", "measurement"])})]), disabled=int(rng.random() < .1),
            removed_at="2026-12-02T00:00:00Z" if rng.random() < .1 else None)


@pytest.mark.parametrize("module", [em, wm], ids=["electricity", "water"])
def test_the_same_sensors_in_the_same_order_as_when_every_sensor_was_read_whole(w, monkeypatch, module):  # noqa: F811
    monkeypatch.setattr(sensor_pick, "_PAGE_MAX", 60)  # both ways of reading are in the numbers below
    rng = random.Random(2810)
    seen = 0
    for sensors in (0, 1, 30, 150, 400):
        with w["db"].connection(durable=False) as conn:
            fill(conn, rng, sensors)
        with w["db"].connection(mode="read") as conn:
            for q in (None, "משרד", "1", "Device 3", " x1", "_"):
                for area in (None, "a1"):
                    for rejected in (True, False):
                        for limit in (1, 7, 50, 61, 500):
                            was = one_read(module, conn, q, area, rejected, limit)
                            assert now(module, conn, q, area, rejected, limit) == was, (sensors, q, area, rejected, limit)
                            seen += len(was)
    assert seen > 2000, "the comparison was about something"


def test_a_page_reads_whole_only_the_sensors_it_shows(w):  # noqa: F811
    with w["db"].connection(durable=False) as conn:
        fill(conn, random.Random(1), 300)
    with w["db"].connection(mode="read") as conn:
        said: list[str] = []
        conn.set_trace_callback(said.append)
        try:
            assert len(em.candidates(conn, None, None, True, 20)) == 20
        finally:
            conn.set_trace_callback(None)
    whole = [s for s in said if "attributes_json" in s]
    assert len(whole) == 1 and whole[0].count("'sensor.x") == 20


def test_a_sensor_that_was_removed_between_the_two_reads_is_not_offered(w):  # noqa: F811
    with w["db"].connection(durable=False) as conn:
        fill(conn, random.Random(2), 40)
        conn.execute("UPDATE ha_entities SET removed_at = NULL, disabled = 0, domain = 'sensor'")
        rows = sensor_pick.in_order(conn, LIKELY[em], None, None, 40, 1)
        order = [r["entity_id"] for r in sensor_pick.in_order(conn, LIKELY[em], None, None, 40, 7)]
        assert len(order) == 40 and next(rows)["entity_id"] == order[0]
        conn.execute("UPDATE ha_entities SET removed_at = '2026-12-02T00:00:00Z' WHERE entity_id = ?", (order[1],))
        conn.execute("UPDATE ha_entities SET disabled = 1 WHERE entity_id = ?", (order[2],))
        assert [r["entity_id"] for r in rows] == order[3:]
