"""METERS-EASY-CONNECT-2780 (docs/changes/METERS-EASY-CONNECT-2780.md): meters found among the synchronised devices, and several meters
connected in one action.

Finding: by device class, state class and unit only - never by a manufacturer's name - and by the unique ids of an integration that says in
them what each sensor is. One item per meter with its cumulative counter, the power / current / voltage / power factor per phase and the
time-of-use registers, each with a confidence and a reason.
Connecting: checked before it is saved, all or nothing for each meter, repeated safely, audited, inside the caller's permissions.
Fake states only: no infrastructure, device or network."""
from __future__ import annotations

import datetime as dt
import json
import sqlite3

import pytest
from conftest import as_user, bind, seed_tree
from fastapi.testclient import TestClient

from smplwise import db as dbmod
from smplwise.db import Database
from smplwise.main import create_app
from smplwise.services import energy_sampler, energy_store as st, ha_sync

API = "/api/v1"
ENERGY = f"{API}/energy"
CONNECT = f"{ENERGY}/connect"
UTC = dt.timezone.utc
KWH = {"unit_of_measurement": "kWh", "device_class": "energy", "state_class": "total_increasing"}
WH = {**KWH, "unit_of_measurement": "Wh"}
KW = {"unit_of_measurement": "kW", "device_class": "power", "state_class": "measurement"}
AMP = {"unit_of_measurement": "A", "device_class": "current", "state_class": "measurement"}
VOLT = {"unit_of_measurement": "V", "device_class": "voltage", "state_class": "measurement"}
PF = {"device_class": "power_factor", "state_class": "measurement"}
M3 = {"unit_of_measurement": "m³", "device_class": "water", "state_class": "total_increasing"}


@pytest.fixture()
def w(settings):
    c = TestClient(create_app(settings))
    c.get(f"{API}/me")  # joni bootstraps as system_admin
    ids = seed_tree(c)
    return {"c": c, "db": Database(settings.db_path), "settings": settings, "ids": ids}


def device(w, did: str, name: str, sensors: dict[str, tuple[str, str, dict]], *, by_user: str | None = None, area: str | None = None) -> None:
    """A fake device of the mirror: {object id: (the integration's own name, state, attributes)}. did '' = sensors without a device."""
    with w["db"].connection(durable=False) as conn:
        if did:
            conn.execute("INSERT OR REPLACE INTO ha_devices(device_id, name, name_by_user, manufacturer, updated_at) VALUES (?,?,?,?,?)",
                         (did, name, by_user, "ACME-SECRET-MAKER", "2026-12-01T00:00:00Z"))
        for oid, (own, state, attrs) in sensors.items():
            eid = f"sensor.{oid}"
            ha_sync.upsert_state(conn, {"entity_id": eid, "state": state, "attributes": {"friendly_name": f"{name} {own}".strip(), **attrs}})
            conn.execute("UPDATE ha_entities SET device_id = ?, original_name = ?, area_id = ?, area_name = ? WHERE entity_id = ?",
                         (did or None, own, area, area, eid))


def state(w, eid: str, value: str, **attrs) -> None:
    with w["db"].connection(durable=False) as conn:
        row = conn.execute("SELECT name, unit, device_class, attributes_json FROM ha_entities WHERE entity_id = ?", (eid,)).fetchone()
        old = {k: v for k, v in json.loads(row["attributes_json"] or "{}").items()}
        ha_sync.upsert_state(conn, {"entity_id": eid, "state": value, "attributes": {
            "friendly_name": row["name"], "unit_of_measurement": row["unit"], "device_class": row["device_class"], **old, **attrs}})


def three_phase(p: str, energy: str = "1500", power: str = "12") -> dict[str, tuple[str, str, dict]]:
    return {
        f"{p}_energy": ("Energy", energy, KWH), f"{p}_power": ("Power", power, KW), f"{p}_power_factor": ("Power factor", "0.95", PF),
        **{f"{p}_current_l{i}": (f"Current L{i}", "18", AMP) for i in (1, 2, 3)},
        **{f"{p}_voltage_l{i}": (f"Voltage L{i}", "231", VOLT) for i in (1, 2, 3)},
    }


def found(w, user: str | None = None) -> dict:
    r = w["c"].get(CONNECT, headers=as_user(user) if user else {})
    assert r.status_code == 200, r.text
    return r.json()


def one(w, name: str) -> dict:
    hits = [i for i in found(w)["items"] if i["name"] == name]
    assert len(hits) == 1, [i["name"] for i in found(w)["items"]]
    return hits[0]


def pick(ref: str, name: str, **kw) -> dict:
    return {"ref": ref, "medium": "electricity", "name": name, **kw}


def measured(item: dict) -> list[dict]:
    """The measurements of a found meter, as they are sent back when it is connected."""
    return [{k: s[k] for k in ("role", "slot", "ref")} for s in item["sensors"]]


def connect(w, items: list[dict], user: str | None = None, expect: int = 200) -> dict:
    r = w["c"].post(CONNECT, json={"items": items}, headers=as_user(user) if user else {})
    assert r.status_code == expect, r.text
    return r.json()


def check(w, items: list[dict], user: str | None = None) -> list[dict]:
    r = w["c"].post(f"{CONNECT}/check", json={"items": items}, headers=as_user(user) if user else {})
    assert r.status_code == 200, r.text
    return r.json()["items"]


def measurements(w, *ids: str, user: str | None = None) -> list[dict]:
    r = w["c"].get(f"{ENERGY}/measurements", params={"meter_ids": ",".join(ids)} if ids else {}, headers=as_user(user) if user else {})
    assert r.status_code == 200, r.text
    return r.json()["items"]


def rows(w, sql: str, *args) -> list[sqlite3.Row]:
    with w["db"].connection(mode="read") as conn:
        return conn.execute(sql, args).fetchall()


def audits(w, action: str = "energy.meter.create") -> list[dict]:
    return [{"decision": r["decision"], "reason": r["reason"], "resource": r["resource_id"], "details": json.loads(r["details_json"] or "{}")}
            for r in rows(w, "SELECT * FROM audit_log WHERE action = ? ORDER BY rowid", action)]


def turn_on(w, key: str) -> None:
    with w["db"].connection() as conn:
        conn.execute("INSERT INTO settings(key, value) VALUES (?, 'true') ON CONFLICT(key) DO UPDATE SET value = 'true'", (key,))


def unit(w, floor_id: str, label: str) -> str:
    from smplwise.services.tenants import store
    from smplwise.services.tenants.activity import SYSTEM

    with w["db"].connection() as conn:
        return store.create_unit(conn, floor_id=floor_id, label=label, kind="apartment", actor=SYSTEM)["id"]


# ---------------------------------------------------------------- finding

def test_a_three_phase_meter_is_one_item_with_every_measurement(w):
    device(w, "d1", "Main panel", three_phase("main_panel"), by_user="לוח ראשי", area="electric_room")
    m = one(w, "לוח ראשי")
    assert (m["medium"], m["confidence"], m["counter"]["ref"], m["counter"]["value"], m["counter"]["unit"]) == ("electricity", "high", "sensor.main_panel_energy", 1500.0, "kWh")
    assert "counter" in m["reasons"] and m["already_meter_id"] is None and m["blocked"] is None
    got = {(s["role"], s["slot"]): s["ref"] for s in m["sensors"]}
    assert got == {("power", None): "sensor.main_panel_power", ("power_factor", None): "sensor.main_panel_power_factor",
                   **{("current", str(i)): f"sensor.main_panel_current_l{i}" for i in (1, 2, 3)},
                   **{("voltage", str(i)): f"sensor.main_panel_voltage_l{i}" for i in (1, 2, 3)}}
    assert all(s["confidence"] in ("high", "medium", "low") and s["reason"] for s in [m["counter"], *m["sensors"]])


def test_the_answer_names_no_platform_no_maker_and_no_attributes(w):
    device(w, "d1", "Main panel", three_phase("main_panel"))
    text = json.dumps(found(w), ensure_ascii=False)
    assert "Home Assistant" not in text and "ACME-SECRET-MAKER" not in text and "attributes" not in text


def test_units_are_brought_to_kwh_and_a_milliwatt_hour_is_not_a_megawatt_hour(w):
    device(w, "d1", "Shop", {"shop_energy": ("Energy", "2500000", WH)})
    device(w, "d2", "Site", {"site_energy": ("Energy", "1.25", {**KWH, "unit_of_measurement": "MWh"})})
    device(w, "d3", "Tiny", {"tiny_energy": ("Energy", "4000000", {**KWH, "unit_of_measurement": "mWh"})})
    assert one(w, "Shop")["counter"]["value"] == 2500.0 and one(w, "Site")["counter"]["value"] == 1250.0
    assert "Tiny" not in [i["name"] for i in found(w)["items"]]


def test_what_is_not_a_consumption_counter_is_never_offered_as_one(w):
    device(w, "d1", "Roof", {"roof_returned_energy": ("Returned energy", "900", KWH), "roof_power": ("Power", "3", KW)})
    device(w, "d2", "Plug", {"plug_power": ("Power", "0.1", KW), "plug_voltage": ("Voltage", "230", VOLT)})
    device(w, "d3", "Boiler gas", {"boiler_gas": ("Gas", "10", {"unit_of_measurement": "kWh", "device_class": "gas"})})
    assert found(w)["items"] == []


def test_the_total_is_told_from_its_phases_and_registers_by_the_numbers(w):
    """Names that say nothing: the counter whose value is the sum of the three phase counters is the main one."""
    device(w, "d1", "Panel A", {"pa_energy_l1": ("Energy L1", "100", KWH), "pa_energy_l2": ("Energy L2", "250", KWH), "pa_energy_l3": ("Energy L3", "50", KWH),
                                "pa_energy": ("Energy", "400.2", KWH)})
    m = one(w, "Panel A")
    assert m["counter"]["ref"] == "sensor.pa_energy" and m["confidence"] == "high" and "sum_of_phases" in m["reasons"]
    device(w, "d2", "Panel B", {"pb_t1": ("Tariff 1", "700", KWH), "pb_t2": ("Tariff 2", "200", KWH), "pb_t3": ("Tariff 3", "100", KWH), "pb_import": ("Import", "1000", KWH)})
    b = one(w, "Panel B")
    assert b["counter"]["ref"] == "sensor.pb_import" and "sum_of_tariffs" in b["reasons"]
    assert [t["ref"] for t in b["tariffs"]] == ["sensor.pb_t1", "sensor.pb_t2", "sensor.pb_t3"]


def test_a_device_with_several_circuits_is_several_meters(w):
    sensors = {}
    for n in (1, 2, 11):
        sensors[f"branch_circuit_{n}_energy"] = (f"Circuit {n} energy", str(100 * n), KWH)
        sensors[f"branch_circuit_{n}_power"] = (f"Circuit {n} power", "1", KW)
    sensors["branch_voltage"] = ("Voltage", "230", VOLT)
    device(w, "d1", "Branch", sensors, by_user="לוח דירות")
    items = found(w)["items"]
    assert [i["name"] for i in items] == ["לוח דירות 1", "לוח דירות 2", "לוח דירות 11"]
    assert [[s["ref"] for s in i["sensors"]] for i in items] == [[f"sensor.branch_circuit_{n}_power"] for n in (1, 2, 11)]


def test_sensors_without_a_device_are_joined_by_their_common_name(w):
    device(w, "", "", {"pump_room_energy_total": ("Pump room energy total", "40", KWH), "pump_room_power": ("Pump room power", "2", KW),
                       "gym_energy": ("Gym energy", "7", KWH)})
    items = {i["counter"]["ref"]: i for i in found(w)["items"]}
    assert set(items) == {"sensor.pump_room_energy_total", "sensor.gym_energy"}
    pump = items["sensor.pump_room_energy_total"]
    assert [s["ref"] for s in pump["sensors"]] == ["sensor.pump_room_power"] and pump["confidence"] == "medium" and "no_device" in pump["reasons"]


def test_a_counter_that_restarts_every_day_is_the_last_choice(w):
    daily = {**KWH, "state_class": "total", "last_reset": "2026-12-22T00:00:00+02:00"}
    device(w, "d1", "Bakery", {"bakery_daily_energy": ("Daily energy", "9000", daily), "bakery_energy": ("Energy", "120", KWH)})
    assert one(w, "Bakery")["counter"]["ref"] == "sensor.bakery_energy"
    device(w, "d2", "Office", {"office_daily_energy": ("Daily energy", "3", daily)})
    m = one(w, "Office")
    assert m["confidence"] == "low" and "periodic" in m["reasons"]


def test_a_missing_class_or_reading_lowers_the_confidence_and_says_why(w):
    device(w, "d1", "Bare", {"bare_energy": ("Energy", "5", {"unit_of_measurement": "kWh"})})
    device(w, "d2", "Silent", {"silent_energy": ("Energy", "unavailable", KWH)})
    bare, silent = one(w, "Bare"), one(w, "Silent")
    assert bare["confidence"] == "medium" and {"no_device_class", "no_state_class"} <= set(bare["reasons"])
    assert silent["confidence"] == "low" and "no_reading" in silent["reasons"] and silent["counter"]["value"] is None


def test_removed_and_disabled_sensors_are_not_offered(w):
    device(w, "d1", "Gone", {"gone_energy": ("Energy", "5", KWH)})
    device(w, "d2", "Off", {"off_energy": ("Energy", "5", KWH)})
    with w["db"].connection() as conn:
        conn.execute("UPDATE ha_entities SET removed_at = '2026-12-01T00:00:00Z' WHERE entity_id = 'sensor.gone_energy'")
        conn.execute("UPDATE ha_entities SET disabled = 1 WHERE entity_id = 'sensor.off_energy'")
    assert found(w)["items"] == []


def test_a_connected_meter_is_marked_through_any_of_its_counters(w):
    device(w, "d1", "Panel", {**three_phase("panel"), "panel_energy_import": ("Energy import", "1400", KWH)})
    ref = one(w, "Panel")["counter"]["ref"]
    other = one(w, "Panel")["others"][0]["ref"]
    assert {ref, other} == {"sensor.panel_energy", "sensor.panel_energy_import"}
    mid = connect(w, [pick(other, "לוח")])["items"][0]["meter_id"]
    again = one(w, "Panel")
    assert again["already_meter_id"] == mid and again["already_name"] == "לוח"


def test_a_place_is_offered_only_when_the_name_points_to_one(w):
    turn_on(w, "tenants.enabled")
    u5 = unit(w, w["ids"]["floor2"], "5")
    unit(w, w["ids"]["floor3"], "9")
    device(w, "d1", "Meter", {"m1_energy": ("Energy", "5", KWH)}, by_user="דירה 5")
    device(w, "d2", "Meter", {"m2_energy": ("Energy", "5", KWH)}, by_user="דירה 77")
    device(w, "d3", "Meter", {"m3_energy": ("Energy", "5", KWH)}, by_user="קומה 3 מסדרון")
    f = found(w)
    by = {i["name"]: i["place"] for i in f["items"]}
    assert by == {"דירה 5": {"floor_id": w["ids"]["floor2"], "unit_id": u5}, "דירה 77": None, "קומה 3 מסדרון": {"floor_id": w["ids"]["floor3"], "unit_id": None}}
    assert {u["label"] for u in f["units"]} == {"5", "9"} and w["ids"]["floor2"] in {x["id"] for x in f["floors"]}


# ---------------------------------------------------------------- the check before saving

def test_the_check_shows_the_reading_after_the_transformer_ratio_and_saves_nothing(w):
    device(w, "d1", "Main", three_phase("main", energy="1500", power="0.3"))
    [r] = check(w, [pick("sensor.main_energy", "ראשי", ratio=80)])  # the measurements found on its device
    assert (r["ok"], r["value"], r["raw"], r["unit"], r["power_kw"]) == (True, 120000.0, "1500", "kWh", 24.0)
    assert r["problems"] == [] and r["reported_at"]
    assert rows(w, "SELECT * FROM energy_meters") == [] and audits(w) == []


def test_the_check_names_each_problem(w):
    device(w, "d1", "A", {"a_energy": ("Energy", "5", KWH), "a_power": ("Power", "1", KW)})
    device(w, "d2", "B", {"b_energy": ("Energy", "unknown", KWH)})
    connect(w, [pick("sensor.a_energy", "תפוס")])
    device(w, "d3", "C", {"c_energy": ("Energy", "5", KWH)})
    got = check(w, [pick("sensor.a_energy", "אחר"), pick("sensor.a_power", "הספק"), pick("sensor.b_energy", "שקט"), pick("sensor.none_energy", "אין"),
                    pick("sensor.c_energy", "תפוס"), pick("sensor.c_energy", "שוב", floor_id="no-such-floor")])
    assert [g["problems"] for g in got] == [["exists"], ["power_unit"], ["no_reading"], ["source_missing"], ["name_taken"], ["duplicate_ref", "place_missing"]]
    assert got[0]["meter_id"]
    [quiet] = check(w, [pick("sensor.b_energy", "שקט", accept_no_reading=True)])
    assert quiet["ok"] and "no_reading" in quiet["warnings"]


def test_the_check_warns_when_the_power_does_not_fit_the_current(w):
    """18 A x 231 V on three phases is about 12 kW: 0.15 kW beside it says the meter reports before its transformer ratio."""
    device(w, "d1", "Good", three_phase("good", power="12"))
    device(w, "d2", "Odd", three_phase("odd", power="0.15"))
    good, odd = check(w, [pick(f"sensor.{n}_energy", n, sensors=measured(one(w, n.title())))
                          for n in ("good", "odd")])
    assert "power_mismatch" not in good["warnings"] and "power_mismatch" in odd["warnings"] and odd["ok"]


# ---------------------------------------------------------------- saving

def test_several_meters_are_connected_in_one_call_with_an_audit_row_each(w):
    device(w, "d1", "A", three_phase("a"))
    device(w, "d2", "B", {"b_energy": ("Energy", "2500", WH)})
    a = one(w, "A")
    out = connect(w, [pick("sensor.a_energy", "לוח א", floor_id=w["ids"]["floor2"], ratio=40, sensors=measured(a)),
                      pick("sensor.b_energy", "לוח ב")])
    assert (out["created"], out["existing"], out["failed"]) == (2, 0, 0) and [i["status"] for i in out["items"]] == ["created", "created"]
    listed = {m["display_name"]: m for m in w["c"].get(f"{ENERGY}/meters").json()["items"]}
    assert listed["לוח א"]["ratio"] == 40.0 and listed["לוח א"]["place"]["floor_id"] == w["ids"]["floor2"] and listed["לוח א"]["place"]["unit_id"] is None
    assert listed["לוח ב"]["ratio"] == 1.0 and listed["לוח ב"]["place"] is None and listed["לוח ב"]["unit"] == "Wh"
    assert len(w["c"].get(f"{ENERGY}/meters/{listed['לוח א']['id']}").json()["epochs"]) == 1
    [m] = measurements(w, listed["לוח א"]["id"])
    got = {(v["key"], v["slot"]): v for v in m["values"]}
    assert set(got) == {("energy_import", None), *((s["role"], s["slot"]) for s in a["sensors"])}
    assert got[("power", None)]["value"] == 12.0 * 40 and got[("voltage", "1")]["value"] == 231.0, "the ratio is of the current, not of the voltage"
    log = audits(w)
    assert [r["decision"] for r in log] == ["allowed", "allowed"] and all(r["details"]["via"] == "connect" for r in log)
    assert {r["resource"] for r in log} == {i["meter_id"] for i in out["items"]}


def test_all_or_nothing_for_each_meter(w):
    """The first meter names a measurement that does not exist: nothing of it is saved, the second one is."""
    device(w, "d1", "A", three_phase("a"))
    device(w, "d2", "B", {"b_energy": ("Energy", "5", KWH)})
    out = connect(w, [pick("sensor.a_energy", "לוח א", sensors=[{"role": "power", "slot": None, "ref": "sensor.a_power"}, {"role": "current", "slot": "1", "ref": "sensor.gone"}]),
                      pick("sensor.b_energy", "לוח ב")])
    assert [(i["status"], i["problem"]) for i in out["items"]] == [("failed", "sensor_missing"), ("created", None)]
    assert [r["display_name"] for r in rows(w, "SELECT display_name FROM energy_meters")] == ["לוח ב"]
    assert len(rows(w, "SELECT 1 FROM energy_meter_epochs")) == 1 and rows(w, "SELECT 1 FROM energy_meter_sensors") == []
    assert [(r["decision"], r["reason"]) for r in audits(w)] == [("refused", "sensor_missing"), ("allowed", None)]


def test_a_failure_in_the_middle_of_a_save_leaves_nothing(w, monkeypatch):
    from smplwise.services import meter_connect

    device(w, "d1", "A", three_phase("a"))
    device(w, "d2", "B", {"b_energy": ("Energy", "5", KWH)})

    def broken(conn, meter_id, sensors):
        if sensors:
            raise sqlite3.OperationalError("disk I/O error")

    monkeypatch.setattr(meter_connect, "save_sensors", broken)
    out = connect(w, [pick("sensor.a_energy", "לוח א", sensors=[{"role": "power", "slot": None, "ref": "sensor.a_power"}]), pick("sensor.b_energy", "לוח ב", sensors=[])])
    assert [(i["status"], i["problem"]) for i in out["items"]] == [("failed", "not_saved"), ("created", None)]
    assert [r["display_name"] for r in rows(w, "SELECT display_name FROM energy_meters")] == ["לוח ב"] and len(rows(w, "SELECT 1 FROM energy_meter_epochs")) == 1


def test_a_repeated_call_creates_nothing_new(w):
    device(w, "d1", "A", three_phase("a"))
    first = connect(w, [pick("sensor.a_energy", "לוח א")])
    again = connect(w, [pick("sensor.a_energy", "שם אחר")])
    assert again["items"] == [{"ref": "sensor.a_energy", "status": "exists", "meter_id": first["items"][0]["meter_id"], "problem": None}]
    assert (again["created"], again["existing"]) == (0, 1)
    assert [r["display_name"] for r in rows(w, "SELECT display_name FROM energy_meters")] == ["לוח א"] and len(audits(w)) == 1


def test_a_meter_without_a_reading_is_saved_only_when_it_was_accepted(w):
    device(w, "d1", "A", {"a_energy": ("Energy", "unavailable", KWH)})
    assert connect(w, [pick("sensor.a_energy", "שקט")])["items"][0]["problem"] == "no_reading"
    assert connect(w, [pick("sensor.a_energy", "שקט", accept_no_reading=True)])["items"][0]["status"] == "created"


def test_a_counter_that_changed_since_the_check_is_not_saved(w):
    device(w, "d1", "A", {"a_energy": ("Energy", "5000", KWH)})
    [r] = check(w, [pick("sensor.a_energy", "א")])
    state(w, "sensor.a_energy", "5001")
    state(w, "sensor.a_energy", "12")  # replaced or restarted between the check and the save
    assert connect(w, [pick("sensor.a_energy", "א", seen=r["raw"])])["items"][0]["problem"] == "reading_changed"
    state(w, "sensor.a_energy", "5002")
    assert connect(w, [pick("sensor.a_energy", "א", seen=r["raw"])])["items"][0]["status"] == "created"


def test_two_meters_never_share_a_name_and_one_counter_is_never_two_meters(w):
    device(w, "d1", "A", {"a_energy": ("Energy", "5", KWH)})
    device(w, "d2", "B", {"b_energy": ("Energy", "5", KWH)})
    out = connect(w, [pick("sensor.a_energy", "לוח"), pick("sensor.b_energy", " לוח "), pick("sensor.a_energy", "לוח 2")])
    assert [(i["status"], i["problem"]) for i in out["items"]] == [("created", None), ("failed", "name_taken"), ("failed", "duplicate_ref")]


def test_eighty_meters_in_one_call_and_a_bounded_list(w):
    for n in range(80):
        device(w, f"d{n}", f"M{n}", {f"m{n}_energy": ("Energy", str(n), KWH), f"m{n}_power": ("Power", "1", KW)})
    items = found(w)["items"]
    assert len(items) == 80
    assert connect(w, [pick(i["counter"]["ref"], i["name"]) for i in items])["created"] == 80
    assert all(i["already_meter_id"] for i in found(w)["items"])
    connect(w, [pick(f"sensor.x{n}", f"x{n}") for n in range(201)], expect=422)
    connect(w, [], expect=422)


@pytest.mark.parametrize("field, value", [("ratio", 0), ("ratio", -1), ("ratio", 10001), ("name", ""), ("name", "x" * 121), ("ref", "switch"), ("medium", "gas"), ("extra", 1)])
def test_a_malformed_item_is_refused_whole(w, field, value):
    device(w, "d1", "A", {"a_energy": ("Energy", "5", KWH)})
    connect(w, [{**pick("sensor.a_energy", "א"), field: value}], expect=422)
    assert rows(w, "SELECT 1 FROM energy_meters") == []


# ---------------------------------------------------------------- the readings after the connection

def tick(w, at: dt.datetime) -> None:
    energy_sampler.tick(w["db"], w["settings"], at.timestamp(), require_connection=False)


def used_kwh(w, mid: str, a: dt.datetime, b: dt.datetime) -> float:
    """What the meter counted between two samples: asked over the whole quarter hours around them (a part of one is shared out by time)."""
    quarter = 900
    a, b = (dt.datetime.fromtimestamp(s, UTC) for s in (int(a.timestamp()) // quarter * quarter, -(-int(b.timestamp()) // quarter) * quarter))
    q = {"meter_ids": mid, "from": a.isoformat().replace("+00:00", "Z"), "to": b.isoformat().replace("+00:00", "Z")}
    return w["c"].get(f"{ENERGY}/consumption", params=q).json()["items"][0]["kwh"]


def test_the_ratio_multiplies_every_reading_also_over_a_gap_and_a_restart(w):
    device(w, "d1", "A", {"a_energy": ("Energy", "1000", KWH)})
    mid = connect(w, [pick("sensor.a_energy", "א", ratio=20)])["items"][0]["meter_id"]
    t0 = dt.datetime.now(UTC).replace(second=0, microsecond=0) - dt.timedelta(hours=3)
    tick(w, t0)
    state(w, "sensor.a_energy", "1001")
    tick(w, t0 + dt.timedelta(minutes=30))
    state(w, "sensor.a_energy", "unavailable")
    tick(w, t0 + dt.timedelta(minutes=60))
    state(w, "sensor.a_energy", "1003")  # an hour without a reading: nothing is lost
    tick(w, t0 + dt.timedelta(minutes=90))
    state(w, "sensor.a_energy", "0.5")  # the counter restarted
    tick(w, t0 + dt.timedelta(minutes=120))
    state(w, "sensor.a_energy", "0.6")  # METER-FALSE-READING-2790: the next reading says that it did, and adds 0.1
    tick(w, t0 + dt.timedelta(minutes=125))
    assert used_kwh(w, mid, t0, t0 + dt.timedelta(minutes=125)) == pytest.approx(20 * 3.6, abs=0.01)
    assert w["c"].get(f"{ENERGY}/meters/{mid}").json()["value_kwh"] == 12.0


def test_a_main_meter_connected_on_a_quiet_night_has_room_for_the_whole_building(w):
    device(w, "d1", "A", {"a_energy": ("Energy", "5", KWH), "a_power": ("Power", "3", KW)})
    device(w, "d2", "B", {"b_energy": ("Energy", "5", KWH), "b_power": ("Power", "3", KW)})
    connect(w, [pick("sensor.a_energy", "main", main=True), pick("sensor.b_energy", "flat")])
    assert {r["display_name"]: r["max_kw"] for r in rows(w, "SELECT display_name, max_kw FROM energy_meters")} == {"main": 1000, "flat": 100}


def test_a_large_meter_gets_a_power_limit_that_does_not_hold_its_readings(w):
    """The default limit (100 kW) holds every reading of a 300 kW meter back; the limit of a connected meter follows its power and ratio."""
    device(w, "d1", "Big", {"big_energy": ("Energy", "1000", KWH), "big_power": ("Power", "300", KW)})
    mid = connect(w, [pick("sensor.big_energy", "גדול", sensors=[{"role": "power", "slot": None, "ref": "sensor.big_power"}])])["items"][0]["meter_id"]
    t0 = dt.datetime.now(UTC).replace(second=0, microsecond=0) - dt.timedelta(minutes=30)
    for i in range(16):
        state(w, "sensor.big_energy", str(1000 + 5 * i))  # 300 kW
        tick(w, t0 + dt.timedelta(minutes=i))
    assert used_kwh(w, mid, t0, t0 + dt.timedelta(minutes=15)) == pytest.approx(75, abs=0.1)
    device(w, "d2", "Small", {"small_energy": ("Energy", "1", KWH)})
    small = connect(w, [pick("sensor.small_energy", "קטן")])["items"][0]["meter_id"]
    device(w, "d3", "Ct", {"ct_energy": ("Energy", "1", KWH)})
    ct = connect(w, [pick("sensor.ct_energy", "שנאי", ratio=200)])["items"][0]["meter_id"]
    cap = {r["id"]: r["max_kw"] for r in rows(w, "SELECT id, max_kw FROM energy_meters")}
    assert cap[small] == 100 and cap[ct] >= 200 * 5 * 3 * 0.23 and cap[mid] >= 600


def test_a_replaced_counter_keeps_the_ratio_unless_the_new_meter_has_another(w):
    device(w, "d1", "A", {"a_energy": ("Energy", "1000", KWH)})
    mid = connect(w, [pick("sensor.a_energy", "א", ratio=20)])["items"][0]["meter_id"]
    later = lambda s: (dt.datetime.now(UTC) + dt.timedelta(seconds=s)).isoformat().replace("+00:00", "Z")  # a counter life is longer than nothing
    r = w["c"].post(f"{ENERGY}/meters/{mid}/replace", json={"revision": 1, "at": later(5), "new_start_reading_kwh": 1000})
    assert r.status_code == 200 and r.json()["ratio"] == 20.0, r.text
    r = w["c"].post(f"{ENERGY}/meters/{mid}/replace", json={"revision": 2, "ratio": 40, "at": later(10), "new_start_reading_kwh": 1000})
    assert r.status_code == 200 and r.json()["ratio"] == 40.0, r.text


# ---------------------------------------------------------------- the place

def test_a_unit_is_shown_and_taken_only_with_the_right_to_see_units(w):
    turn_on(w, "tenants.enabled")
    u5 = unit(w, w["ids"]["floor2"], "5")
    device(w, "d1", "A", {"a_energy": ("Energy", "5", KWH)}, by_user="דירה 5")
    bind(w["c"], w["settings"], "omer", "operator", "installation", "*")
    out = connect(w, [pick("sensor.a_energy", "דירה 5", unit_id=u5)])
    assert out["created"] == 1
    mine = w["c"].get(f"{ENERGY}/meters").json()["items"][0]["place"]
    assert (mine["unit_id"], mine["unit_label"], mine["floor_id"]) == (u5, "5", w["ids"]["floor2"])
    theirs = w["c"].get(f"{ENERGY}/meters", headers=as_user("omer")).json()["items"][0]["place"]
    assert (theirs["unit_id"], theirs["unit_label"], theirs["floor_id"]) == (None, None, w["ids"]["floor2"])


def test_who_sees_only_the_floor_does_not_take_a_meter_out_of_its_unit(w):
    from automations_fixture import role

    turn_on(w, "tenants.enabled")
    floor, other = w["ids"]["floor2"], w["ids"]["floor3"]
    u5 = unit(w, floor, "5")
    device(w, "d1", "A", {"a_energy": ("Energy", "5", KWH)})
    mid = connect(w, [pick("sensor.a_energy", "דירה 5", unit_id=u5)])["items"][0]["meter_id"]
    bind(w["c"], w["settings"], "omer", role(w["c"], "meters only", ["energy.view", "energy.manage"]), "installation", "*")

    def save(revision: int, **body) -> tuple:
        r = w["c"].patch(f"{ENERGY}/meters/{mid}", json={"revision": revision, **body}, headers=as_user("omer"))
        assert r.status_code == 200 and r.json()["place"]["unit_id"] is None, r.text  # and is never told which unit it was
        return tuple(rows(w, "SELECT floor_id, unit_id, is_main FROM energy_meters")[0])

    assert save(1, floor_id=floor, unit_id=None, main=True) == (floor, u5, 1)
    assert save(2, floor_id=other, unit_id=None) == (other, None, 1)


def test_with_the_tenants_module_off_there_are_floors_and_no_units(w):
    u5 = unit(w, w["ids"]["floor2"], "5")
    device(w, "d1", "A", {"a_energy": ("Energy", "5", KWH)}, by_user="דירה 5")
    f = found(w)
    assert f["units"] == [] and f["floors"] and f["items"][0]["place"] is None
    assert connect(w, [pick("sensor.a_energy", "א", unit_id=u5)])["items"][0]["problem"] == "place_missing"


def test_a_place_can_be_corrected_and_cleared(w):
    device(w, "d1", "A", {"a_energy": ("Energy", "5", KWH)})
    mid = connect(w, [pick("sensor.a_energy", "א", floor_id=w["ids"]["floor2"])])["items"][0]["meter_id"]
    r = w["c"].patch(f"{ENERGY}/meters/{mid}", json={"revision": 1, "floor_id": w["ids"]["floor3"]})
    assert r.status_code == 200 and r.json()["place"]["floor_id"] == w["ids"]["floor3"]
    assert w["c"].patch(f"{ENERGY}/meters/{mid}", json={"revision": 2, "floor_id": "nope"}).status_code == 422
    r = w["c"].patch(f"{ENERGY}/meters/{mid}", json={"revision": 2, "floor_id": None})
    assert r.status_code == 200 and r.json()["place"] is None


def test_the_meters_of_a_unit_and_of_a_floor(w):
    """`meter_places.placed_meters`: the one read other modules use (a new customer in a unit that has a meter). A shared meter has no unit."""
    from smplwise.services.meter_places import PlacedMeter, placed_meters
    from smplwise.services.tenants import store
    from smplwise.services.tenants.activity import SYSTEM

    turn_on(w, "tenants.enabled")
    turn_on(w, "water.enabled")
    f2, f3 = w["ids"]["floor2"], w["ids"]["floor3"]
    u5, u6 = unit(w, f2, "5"), unit(w, f2, "6")
    for n in "abcde":
        device(w, f"d{n}", n, {f"{n}_energy": ("Energy", "5", KWH)})
    device(w, "dw", "w", {"w_water": ("Water", "5", M3)})
    out = connect(w, [pick("sensor.a_energy", "א", unit_id=u5), pick("sensor.b_energy", "ב", unit_id=u6), pick("sensor.c_energy", "מעלית", floor_id=f2),
                      pick("sensor.d_energy", "ד", floor_id=f3), pick("sensor.e_energy", "בלי מקום"), {**pick("sensor.w_water", "מים 5", unit_id=u5), "medium": "water"}])
    ids = {i["ref"][7]: i["meter_id"] for i in out["items"]}

    def read(**kw):
        with w["db"].connection(mode="read") as conn:
            return placed_meters(conn, **kw)

    assert read(unit_id=u5) == [PlacedMeter("electricity", ids["a"], "א", "active", f2, u5), PlacedMeter("water", ids["w"], "מים 5", "active", f2, u5)]
    assert {(m.name, m.unit_id) for m in read(floor_id=f2)} == {("א", u5), ("ב", u6), ("מעלית", None), ("מים 5", u5)}
    assert {m.name for m in read()} == {"א", "ב", "מעלית", "ד", "מים 5"} and read(unit_id="nope") == []
    with w["db"].connection() as conn:  # the unit moves to another floor, the other one is removed, a meter is retired
        store.update_unit(conn, u5, 1, {"floor_id": f3}, actor=SYSTEM)
        store.remove_unit(conn, u6, 1, actor=SYSTEM)
    assert {m.name for m in read(floor_id=f3)} == {"א", "ד", "מים 5"}
    assert {(m.name, m.unit_id) for m in read(floor_id=f2)} == {("ב", None), ("מעלית", None)}
    assert w["c"].delete(f"{ENERGY}/meters/{ids['c']}?revision=1").status_code == 200
    assert {m.name for m in read(floor_id=f2)} == {"ב"}


def test_a_meter_follows_its_unit_into_a_merged_one(w):
    from smplwise.services.meter_places import placed_meters

    turn_on(w, "tenants.enabled")
    f2 = w["ids"]["floor2"]
    u1, u2, u3 = (unit(w, f2, n) for n in ("1", "2", "3"))
    device(w, "d1", "A", {"a_energy": ("Energy", "5", KWH)})
    connect(w, [pick("sensor.a_energy", "א", unit_id=u1)])
    with w["db"].connection() as conn:
        for gone, to in ((u1, u2), (u2, u3)):
            conn.execute("UPDATE tenant_units SET deleted_at = 'x', merged_into = ? WHERE id = ?", (to, gone))
    with w["db"].connection(mode="read") as conn:
        assert [m.unit_id for m in placed_meters(conn, unit_id=u3)] == [u3] and placed_meters(conn, unit_id=u1) == []
    assert w["c"].get(f"{ENERGY}/meters").json()["items"][0]["place"]["unit_label"] == "3"


# ---------------------------------------------------------------- an integration whose unique ids say what every sensor is

FULL = {"total:power": ("W", "power", "24000.0"), "total:reactive_power": ("var", "reactive_power", "-9000.0"), "total:apparent_power": ("VA", "apparent_power", "25600.0"),
        "total:power_factor": ("%", "power_factor", "-93.6"), "total:frequency": ("Hz", "frequency", "49.96"),
        **{f"l{p}:{k}": v for p in (1, 2, 3) for k, v in {"voltage": ("V", "voltage", "230.5"), "current": ("A", "current", "37.1"), "power": ("W", "power", "8000.0"),
           "reactive_power": ("var", "reactive_power", "-3000.0"), "apparent_power": ("VA", "apparent_power", "8550.0"), "power_factor": ("%", "power_factor", "-93.6")}.items()}}
READ = "2026-12-22T12:48:00+00:00"


def modbus(w, n: int, name: str, *, energy: str | None = "1500.0", status: str = "ok", power_read: str | None = READ, detail_read: str | None = READ,
           export: str | None = "0.0", unit_offset: int = 0, conn=None, **changed: str) -> str:
    """One meter behind a gateway, the way such an integration registers it: 25 measurements and the reading sensor, told apart by their
    unique ids only - here every sensor is called "Sensor k", and the entity ids say nothing."""
    did, eid = f"mb{n}", lambda k: f"sensor.q{n}_{k}"
    values = {**{k: v for k, v in FULL.items()}, "total:energy_import": ("kWh", "energy", energy), "total:energy_export": ("kWh", "energy", export)}
    values = {k: (u, c, changed.get(k.replace(":", "_"), v)) for k, (u, c, v) in values.items() if v is not None}

    def write(c) -> None:
        c.execute("INSERT OR REPLACE INTO ha_devices(device_id, name, manufacturer, model, updated_at) VALUES (?,?,?,?,'x')", (did, name, "ACME-SECRET-MAKER", "BFM"))
        for i, (key, (u, cls, v)) in enumerate(sorted(values.items())):
            ha_sync.upsert_state(c, {"entity_id": eid(i), "state": v if status in ("ok", "format_detection_pending") or v == "unavailable" else "unavailable", "last_updated": "2026-12-20T00:00:00+00:00",
                                     "attributes": {"friendly_name": f"{name} Sensor {i}", "unit_of_measurement": u, "device_class": cls,
                                                    "state_class": "total_increasing" if cls == "energy" else "measurement"}})
            c.execute("UPDATE ha_entities SET device_id = ?, original_name = ?, unique_id = ?, platform = 'sw_satec_modbus' WHERE entity_id = ?", (did, f"Sensor {i}", f"sub{n}:{key}", eid(i)))
        ha_sync.upsert_state(c, {"entity_id": f"sensor.q{n}_unit", "state": str(n), "attributes": {
            "friendly_name": f"{name} Modbus unit", "poll_status": status, "last_priority_read": power_read, "last_detail_read": detail_read, "energy_export_enabled": True,
            "expected_serial_number": "SERIAL-SECRET-1", "reported_serial_number": "SERIAL-SECRET-1"}})
        c.execute("UPDATE ha_entities SET device_id = ?, unique_id = ?, platform = 'sw_satec_modbus', entity_category = 'diagnostic' WHERE entity_id = ?", (did, f"sub{n}:modbus_unit", f"sensor.q{n}_unit"))

    if conn is not None:
        write(conn)
    else:
        with w["db"].connection(durable=False) as c:
            write(c)
    return eid(sorted(values).index("total:energy_import"))


@pytest.fixture()
def at_noon(monkeypatch):
    """The clock of the measurements: two minutes after READ."""
    from smplwise.services import meter_measurements as mm

    now = {"t": dt.datetime.fromisoformat(READ).timestamp() + 120}
    monkeypatch.setattr(mm.time, "time", lambda: now["t"])
    return now


def values(item: dict) -> dict[tuple[str, str | None], dict]:
    return {(v["key"], v["slot"]): v for v in item["values"]}


def test_unique_ids_decide_what_each_sensor_is_whatever_it_is_called(w):
    ref = modbus(w, 3, "ראשי שנאי 1")
    modbus(w, 4, "יצוא לדוגמה export")  # a name that says "export" does not make the import counter a returned one
    m = one(w, "ראשי שנאי 1")
    assert (m["counter"]["ref"], m["counter"]["value"], m["confidence"], m["ratio_included"], m["main"]) == (ref, 1500.0, "high", True, True)
    assert "known_layout" in m["reasons"] and m["link"] == {"state": "ok", "power_read_at": "2026-12-22T12:48:00Z", "detail_read_at": "2026-12-22T12:48:00Z"}
    want = {("energy_export", None), *((k.split(":")[1], None if k[0] == "t" else k[1]) for k in FULL)}
    assert {(s["role"], s["slot"]) for s in m["sensors"]} == want and len(m["sensors"]) == 24
    other = one(w, "יצוא לדוגמה export")
    assert other["main"] is False and connect(w, [pick(other["counter"]["ref"], "ב")])["created"] == 1
    assert "SERIAL-SECRET-1" not in json.dumps(rows(w, "SELECT attributes_json FROM ha_entities WHERE entity_id = 'sensor.q3_unit'")[0]["attributes_json"])


def test_a_ratio_is_refused_when_the_readings_already_carry_it(w):
    ref = modbus(w, 3, "א")
    assert connect(w, [pick(ref, "א", ratio=80)])["items"][0]["problem"] == "ratio_included"


def test_every_measurement_of_a_meter_with_its_reading_time(w, at_noon):
    mid = connect(w, [pick(modbus(w, 3, "א"), "א", main=True)])["items"][0]["meter_id"]
    [m] = measurements(w)
    got = values(m)
    assert (m["meter_id"], m["main"], m["link"]["state"], len(got)) == (mid, True, "ok", 25)
    assert [(got[k]["value"], got[k]["unit"]) for k in (("power", None), ("reactive_power", "2"), ("apparent_power", None), ("power_factor", None), ("voltage", "1"), ("current", "3"),
                                                        ("frequency", None), ("energy_import", None), ("energy_export", None))] == [
        (24.0, "kW"), (-3.0, "kvar"), (25.6, "kVA"), (-0.936, None), (230.5, "V"), (37.1, "A"), (49.96, "Hz"), (1500.0, "kWh"), (0.0, "kWh")]
    assert all(v["state"] == "ok" and v["read_at"] == "2026-12-22T12:48:00Z" and v["reason"] is None for v in got.values()), "a value that did not change for days is a fresh reading"


def test_zero_is_a_reading_and_missing_is_never_zero(w, at_noon):
    connect(w, [pick(modbus(w, 1, "ריק", energy="0.0", total_power="0.0"), "ריק"), pick(modbus(w, 2, "חסר", total_frequency="unavailable"), "חסר")])
    empty, partial = (values(m) for m in sorted(measurements(w), key=lambda m: m["name"], reverse=True))
    assert (empty[("power", None)]["value"], empty[("power", None)]["state"], empty[("energy_import", None)]["value"]) == (0.0, "ok", 0.0)
    f = partial[("frequency", None)]
    assert (f["value"], f["state"], f["reason"]) == (None, "missing", "unavailable") and partial[("power", None)]["value"] == 24.0


@pytest.mark.parametrize("status, state", [("communication_error", "communication_error"), ("serial_mismatch", "serial_mismatch"), ("detail_error", "read_error"), ("made_up", "unknown")])
def test_each_fault_of_the_link_has_its_own_name(w, at_noon, status, state):
    ref = modbus(w, 1, "א", status=status, power_read=None, detail_read=None)
    assert one(w, "א")["link"]["state"] == state and state in one(w, "א")["reasons"]
    connect(w, [pick(ref, "א", accept_no_reading=True)])
    [m] = measurements(w)
    assert m["link"]["state"] == state
    assert all((v["value"], v["state"]) == (None, "missing") for v in m["values"])
    assert {v["reason"] for v in m["values"]} == {state if state != "unknown" else "unavailable"}


def test_a_format_that_is_still_being_detected_hides_only_what_is_not_known(w, at_noon):
    connect(w, [pick(modbus(w, 1, "א", status="format_detection_pending", energy="unavailable"), "א", accept_no_reading=True)])
    [m] = measurements(w)
    assert m["link"]["state"] == "format_detection_pending" and values(m)[("power", None)]["value"] == 24.0
    e = values(m)[("energy_import", None)]
    assert (e["value"], e["reason"]) == (None, "format_detection_pending")


def test_a_late_reading_is_no_current_value_and_the_two_clocks_are_apart(w, at_noon):
    connect(w, [pick(modbus(w, 1, "א", detail_read="2026-12-22T12:20:00+00:00"), "א")])
    got = values(measurements(w)[0])
    assert (got[("power", None)]["state"], got[("power", None)]["value"]) == ("ok", 24.0), "the power was read two minutes ago"
    e = got[("energy_import", None)]
    assert (e["state"], e["value"], e["reason"], e["last_value"], e["read_at"]) == ("late", None, "late_reading", 1500.0, "2026-12-22T12:20:00Z")
    assert got[("power", "1")]["state"] == "late", "the power of a phase is read with the details"
    at_noon["t"] += 300  # five quiet minutes are the usual pace, not a fault
    assert values(measurements(w)[0])[("power", None)]["state"] == "ok"


@pytest.mark.parametrize("after, minutes, state", [(60, 20, "ok"), (60, 21, "late"), (60, 60, "late"), (60, 61, "stale"), (120, 61, "late"), (120, 121, "stale"),
                                                   (15, 15, "ok"), (15, 16, "stale")])
def test_a_reading_is_late_only_between_twenty_minutes_and_the_setting_of_the_meters_page(w, at_noon, after, minutes, state):
    """The setting "a meter does not report after": 60 minutes by default; under 20 minutes nothing is ever "late"."""
    connect(w, [pick(modbus(w, 1, "א"), "א")])
    assert w["c"].patch(f"{ENERGY}/settings", json={"energy.stale_after_minutes": after}).status_code == 200
    at_noon["t"] = dt.datetime.fromisoformat(READ).timestamp() + 60 * minutes
    body = w["c"].get(f"{ENERGY}/measurements").json()
    assert (body["fresh_for_seconds"], body["not_reporting_after_seconds"]) == (1200, 60 * after)
    e = values(body["items"][0])[("energy_import", None)]
    assert (e["state"], e["reason"]) == (state, {"ok": None, "late": "late_reading", "stale": "old_reading"}[state])
    assert (e["value"], e["last_value"]) == ((1500.0, None) if state == "ok" else (None, 1500.0))


@pytest.mark.parametrize("minutes, state", [(3, "reporting"), (25, "reporting"), (58, "reporting"), (62, "not_reporting"), (75, "not_reporting")])
def test_not_reporting_is_counted_from_the_real_reading_and_is_the_same_everywhere(w, minutes, state):
    """The mirror shows the last value of a meter that is no longer read: the sixty minutes start at the reading, not at the last look."""
    read = dt.datetime.now(UTC).replace(microsecond=0) - dt.timedelta(minutes=minutes)
    mid = connect(w, [pick(modbus(w, 1, "א", power_read=read.isoformat(), detail_read=read.isoformat()), "א")])["items"][0]["meter_id"]
    for i in range(minutes + 1):
        tick(w, read + dt.timedelta(minutes=i))
    m = w["c"].get(f"{ENERGY}/meters/{mid}").json()
    assert (m["state"], m["last_report_at"]) == (state, read.isoformat().replace("+00:00", "Z"))
    assert [x["state"] for x in w["c"].get(f"{ENERGY}/meters").json()["items"]] == [state] == [x["state"] for x in measurements(w)]


def test_a_meter_without_a_reading_clock_and_a_paused_one_keep_the_state_they_had(w):
    device(w, "d9", "Plain", {"plain_energy": ("Energy", "5", KWH)})
    now = dt.datetime.now(UTC).replace(second=0, microsecond=0)
    mid = connect(w, [pick("sensor.plain_energy", "ב")])["items"][0]["meter_id"]
    tick(w, now - dt.timedelta(minutes=58))
    m = w["c"].get(f"{ENERGY}/meters/{mid}").json()
    assert (m["state"], m["last_report_at"]) == ("reporting", (now - dt.timedelta(minutes=58)).isoformat().replace("+00:00", "Z")), "counted from the last sample"
    [x] = measurements(w)
    assert (x["state"], [v["state"] for v in x["values"]]) == ("reporting", ["ok"])
    assert w["c"].patch(f"{ENERGY}/meters/{mid}", json={"revision": m["revision"], "status": "paused"}).status_code == 200
    assert measurements(w)[0]["state"] == "paused" == w["c"].get(f"{ENERGY}/meters/{mid}").json()["state"]


def by_hand(w, n: int, name: str, read: dt.datetime | None) -> str:
    """A meter of the gateway that was connected before this version: in the registry, without its measurements and its reading clock."""
    ref = modbus(w, n, name, detail_read=read.isoformat() if read else None, power_read=read.isoformat() if read else None)
    r = w["c"].post(f"{ENERGY}/meters", json={"source_ref": ref, "display_name": name})
    assert r.status_code == 201, r.text
    return r.json()["id"]


def test_the_reading_clock_of_an_existing_meter_is_offered_and_added_only_on_request(w):
    now = dt.datetime.now(UTC).replace(second=0, microsecond=0)
    fresh, old, never = by_hand(w, 1, "א", now - dt.timedelta(minutes=2)), by_hand(w, 2, "ב", now - dt.timedelta(minutes=90)), by_hand(w, 3, "ג", None)
    device(w, "d9", "Plain", {"plain_energy": ("Energy", "5", KWH)})
    plain = w["c"].post(f"{ENERGY}/meters", json={"source_ref": "sensor.plain_energy", "display_name": "ד"}).json()["id"]
    tick(w, now)
    before = (rows(w, "SELECT * FROM energy_meters ORDER BY id"), used_kwh(w, fresh, now - dt.timedelta(minutes=30), now))
    offered = w["c"].get(CONNECT).json()["clocks"]
    assert [(c["meter_id"], c["name"], c["state"], c["state_after"]) for c in offered] == [(fresh, "א", "reporting", "reporting"), (old, "ב", "reporting", "not_reporting")]
    assert offered[1]["read_at"] == (now - dt.timedelta(minutes=90)).isoformat().replace("+00:00", "Z")
    assert rows(w, "SELECT 1 FROM energy_meter_sensors") == [], "looking changes nothing"

    r = w["c"].post(f"{CONNECT}/clocks", json={"meter_ids": [old, never, plain, "nope", old]})
    assert r.status_code == 200, r.text
    assert r.json() == {"items": [{"meter_id": old, "status": "completed"}, {"meter_id": never, "status": "skipped"}, {"meter_id": plain, "status": "skipped"},
                                  {"meter_id": "nope", "status": "skipped"}], "completed": 1}
    assert {x["meter_id"] for x in rows(w, "SELECT meter_id FROM energy_meter_sensors")} == {old}
    states = {m["id"]: m["state"] for m in w["c"].get(f"{ENERGY}/meters").json()["items"]}
    assert (states[old], states[fresh], states[plain]) == ("not_reporting", "reporting", "reporting")
    assert len([m for m in measurements(w, old)][0]["values"]) == 25, "the measurements of its device stay"
    assert [c["meter_id"] for c in w["c"].get(CONNECT).json()["clocks"]] == [fresh]
    assert (rows(w, "SELECT * FROM energy_meters ORDER BY id"), used_kwh(w, fresh, now - dt.timedelta(minutes=30), now)) == before, "the registry and the consumption are not touched"
    logged = rows(w, "SELECT action, decision, resource_id, details_json FROM audit_log WHERE action = 'energy.meter.update'")
    assert [(a["decision"], a["resource_id"], json.loads(a["details_json"])["fields"]) for a in logged] == [("allowed", old, ["reading_clock"])]
    again = w["c"].post(f"{CONNECT}/clocks", json={"meter_ids": [old]}).json()
    assert again["completed"] == 0 and len(rows(w, "SELECT 1 FROM audit_log WHERE action = 'energy.meter.update'")) == 1, "a repeated call does nothing"


def test_the_reading_clock_keeps_the_measurements_a_person_chose(w):
    ref = modbus(w, 1, "א", detail_read=dt.datetime.now(UTC).isoformat())
    mid = connect(w, [pick(ref, "א")])["items"][0]["meter_id"]
    assert w["c"].get(CONNECT).json()["clocks"] == [], "a meter connected by the wizard has its clock"
    with w["db"].connection() as conn:
        conn.execute("DELETE FROM energy_meter_sensors WHERE role <> 'voltage'")
    assert w["c"].post(f"{CONNECT}/clocks", json={"meter_ids": [mid]}).json()["completed"] == 1
    assert {(r["role"]) for r in rows(w, "SELECT role FROM energy_meter_sensors")} == {"voltage", "diagnostics"}


def test_a_returned_energy_that_was_switched_off_is_missing_and_not_zero(w, at_noon):
    connect(w, [pick(modbus(w, 1, "א"), "א")])
    with w["db"].connection() as conn:
        conn.execute("UPDATE ha_entities SET disabled = 1 WHERE unique_id = 'sub1:total:energy_export'")
        conn.execute("UPDATE ha_entities SET attributes_json = json_set(attributes_json, '$.energy_export_enabled', json('false')) WHERE unique_id = 'sub1:modbus_unit'")
    v = values(measurements(w)[0])[("energy_export", None)]
    assert (v["value"], v["state"], v["reason"]) == (None, "missing", "export_off")


def test_a_meter_saved_before_this_version_shows_the_measurements_of_its_device(w, at_noon):
    ref = modbus(w, 1, "א")
    assert w["c"].post(f"{ENERGY}/meters", json={"source_ref": ref, "display_name": "א"}).status_code == 201
    assert rows(w, "SELECT 1 FROM energy_meter_sensors") == [] and len(measurements(w)[0]["values"]) == 25
    device(w, "d9", "Plain", {"plain_energy": ("Energy", "5", KWH)})
    connect(w, [pick("sensor.plain_energy", "ב")])
    [plain] = [m for m in measurements(w) if m["name"] == "ב"]
    assert plain["link"]["state"] == "none" and [v["value"] for v in plain["values"]] == [5.0]


def test_the_measurements_are_for_who_may_see_electricity(w):
    connect(w, [pick(modbus(w, 1, "א"), "א")])
    bind(w["c"], w["settings"], "dana", "viewer", "installation", "*")
    assert w["c"].get(f"{ENERGY}/measurements", headers=as_user("dana")).status_code == 403
    assert w["c"].get(f"{ENERGY}/measurements", params={"meter_ids": "nope"}).json()["items"] == []


def test_five_minute_readings_are_counted_whole_and_never_called_a_fault(w):
    """300 kW read every 300 seconds, a limit of 100 kW: nothing is lost and the meter is reporting all along, with the number it shows.

    By hand: 300 kW x 5 minutes = 25 kWh in each reading, 12 readings in the hour = 300 kWh, and 11 of them = 275 a minute before its end.
    METER-LEVEL-MEMORY-2800: the pace is proven by then, so a reading is counted at once. In 2.79 the reading of minute 55 waited for the next one: 250 in the
    minutes 56 to 59, and 300 at minute 60."""
    t0 = dt.datetime.fromtimestamp(int(dt.datetime.now(UTC).timestamp()) // 900 * 900 - 3600, UTC)  # on a quarter hour: a part of one is shared out by time
    ref = modbus(w, 1, "א", energy="1000.0", detail_read=t0.isoformat())
    mid = connect(w, [pick(ref, "א", sensors=[])])["items"][0]["meter_id"]
    assert rows(w, "SELECT max_kw FROM energy_meters")[0]["max_kw"] == 100
    for i in range(61):
        at = t0 + dt.timedelta(minutes=i)
        if i % 5 == 0:
            modbus(w, 1, "א", energy=str(1000.0 + 25 * (i // 5)), detail_read=at.isoformat())
        tick(w, at)
        assert w["c"].get(f"{ENERGY}/meters/{mid}").json()["value_kwh"] == 1000.0 + 25 * (i // 5)
        if i == 59:
            assert used_kwh(w, mid, t0, t0 + dt.timedelta(minutes=60)) == 275, "the reading of minute 55 does not wait for the next one"
    assert w["c"].get(f"{ENERGY}/meters/{mid}").json()["state"] == "reporting"
    assert used_kwh(w, mid, t0, t0 + dt.timedelta(minutes=60)) == 300
    modbus(w, 1, "א", energy=str(1000.0 + 25 * 13), detail_read=(t0 + dt.timedelta(minutes=65)).isoformat())
    tick(w, t0 + dt.timedelta(minutes=65))
    assert used_kwh(w, mid, t0, t0 + dt.timedelta(minutes=60)) == 300, "what was used after the hour is not in it"


def test_a_meter_that_is_no_longer_read_stops_reporting_although_its_last_value_stays(w):
    t0 = dt.datetime.now(UTC).replace(second=0, microsecond=0) - dt.timedelta(hours=3)
    mid = connect(w, [pick(modbus(w, 1, "א", detail_read=t0.isoformat()), "א")])["items"][0]["meter_id"]
    for i in range(0, 181, 5):
        tick(w, t0 + dt.timedelta(minutes=i))
    m = w["c"].get(f"{ENERGY}/meters/{mid}").json()
    assert m["state"] == "not_reporting" and m["last_report_at"] == t0.isoformat().replace("+00:00", "Z")


# ---------------------------------------------------------------- the names of a mixed building

def test_the_words_of_a_mixed_building_lead_to_its_floors_and_units(w):
    from smplwise.services.meter_places import Floor, Unit, looks_main, suggest

    floors = [Floor("f0", "קומת קרקע", 0, "b", "מבנה א"), Floor("f1", "קומה 1", 1, "b", "מבנה א"), Floor("f12", "קומה 12", 12, "b", "מבנה א"), Floor("p", "מרתף", -1, "b", "מבנה א")]
    units = [Unit("s5", "5", "shop", "f0"), Unit("o7", "7", "office", "f1"), Unit("o70", "משרד 70", "office", "f12"), Unit("a9", "9", "apartment", "f1"), Unit("st", "מחסן 3", "storage", "p")]
    for name, want in {
        "חנות 5": ("f0", "s5"), "קרקע חנות 5": ("f0", "s5"), "משרד 7 קומה 1": ("f1", "o7"), "משרד-70": ("f12", "o70"), "קומה 12": ("f12", None), "קומה12 מסדרון": ("f12", None),
        "דירה 9": ("f1", "a9"), "חנות 9": None, "משרד 7 קומה 12": ("f12", None), "קרקע לובי": ("f0", None), "קומה -1": ("p", None), "מחסן 3": ("p", "st"), "מונה 5": None, "לוח 7": None,
        "קומה 2": None,
    }.items():
        assert suggest([name], floors, units) == want, name
    assert [n for n in ("ראשי שנאי 1", "הזנה 3", "מונה ראשי", "Main incomer", "קומה 1 משרד 7", "חנות ראשית 5", "domain") if looks_main([n])] == [
        "ראשי שנאי 1", "הזנה 3", "מונה ראשי", "Main incomer", "חנות ראשית 5"]


def test_a_main_meter_is_offered_without_a_place_and_kept_as_main(w):
    device(w, "d1", "Meter", {"m1_energy": ("Energy", "5", KWH)}, by_user="הזנה קומה 2")
    m = one(w, "הזנה קומה 2")
    assert (m["main"], m["place"]) == (True, None)
    mid = connect(w, [pick("sensor.m1_energy", "הזנה", main=True)])["items"][0]["meter_id"]
    assert w["c"].get(f"{ENERGY}/meters").json()["items"][0]["main"] is True
    r = w["c"].patch(f"{ENERGY}/meters/{mid}", json={"revision": 1, "main": False})
    assert r.status_code == 200 and r.json()["main"] is False


# ---------------------------------------------------------------- a whole gateway at once

def test_a_gateway_of_107_meters_is_found_checked_and_connected_in_one_action(w):
    import time

    with w["db"].connection(durable=False) as conn:
        for n in range(1, 108):
            modbus(w, n, f"משרד {n}", conn=conn)
    t = time.monotonic()
    items = found(w)["items"]
    find_s = time.monotonic() - t
    assert len(items) == 107 and [i["name"] for i in items[:3]] == ["משרד 1", "משרד 2", "משרד 3"]
    body = [pick(i["counter"]["ref"], i["name"]) for i in items]
    t = time.monotonic()
    assert all(c["ok"] for c in check(w, body))
    check_s = time.monotonic() - t
    t = time.monotonic()
    out = connect(w, body)
    save_s = time.monotonic() - t
    assert out["created"] == 107 and rows(w, "SELECT COUNT(*) AS n FROM energy_meter_sensors")[0]["n"] == 107 * 25
    t = time.monotonic()
    assert sum(len(m["values"]) for m in measurements(w)) == 107 * 25
    read_s = time.monotonic() - t
    print(f"107 meters, 2782 sensors: found {find_s:.2f}s, checked {check_s:.2f}s, connected {save_s:.2f}s, measurements {read_s:.2f}s")
    assert max(find_s, check_s, save_s, read_s) < 20, "a loaded test machine; the real numbers are printed and stand in the change document"
    assert connect(w, body)["existing"] == 107


# ---------------------------------------------------------------- water

def test_a_water_meter_waits_for_its_module_and_its_permission(w):
    device(w, "d1", "Garden", {"garden_water": ("Water", "12.5", M3), "garden_flow": ("Flow", "3", {"unit_of_measurement": "L/min", "device_class": "volume_flow_rate"})})
    m = one(w, "Garden")
    assert (m["medium"], m["blocked"], m["counter"]["value"], m["counter"]["unit"]) == ("water", "water_off", 12.5, "m3")
    item = {**pick("sensor.garden_water", "גינה"), "medium": "water"}
    assert connect(w, [item])["items"][0]["problem"] == "water_off"
    turn_on(w, "water.enabled")
    assert one(w, "Garden")["blocked"] is None
    out = connect(w, [{**item, "floor_id": w["ids"]["floor2"]}])
    assert out["created"] == 1 and rows(w, "SELECT 1 FROM energy_meters") == []
    row = rows(w, "SELECT * FROM water_meters")[0]
    assert (row["display_name"], row["floor_id"]) == ("גינה", w["ids"]["floor2"])
    assert w["c"].get(f"{API}/infra/water/meters").json()["items"][0]["place"]["floor_id"] == w["ids"]["floor2"]
    assert [r["decision"] for r in audits(w, "infra.water.meter.create")] == ["refused", "allowed"]
    assert connect(w, [item])["items"][0]["status"] == "exists"
    assert connect(w, [{**item, "ratio": 5, "ref": "sensor.garden_flow", "name": "x"}])["items"][0]["status"] == "failed"


# ---------------------------------------------------------------- who may

def test_only_the_manager_of_the_meters_and_before_the_body_is_read(w):
    device(w, "d1", "A", {"a_energy": ("Energy", "5", KWH)})
    for user, role in (("dana", "viewer"), ("omer", "operator"), ("sara", "site_admin")):
        bind(w["c"], w["settings"], user, role, "installation", "*")
    for user in ("dana", "omer"):
        assert w["c"].get(CONNECT, headers=as_user(user)).status_code == 403
        for path in (CONNECT, f"{CONNECT}/check", f"{CONNECT}/clocks"):
            r = w["c"].post(path, headers={**as_user(user), "content-type": "text/plain"}, content=b"{{{not json")
            assert r.status_code == 403
    assert rows(w, "SELECT 1 FROM energy_meters") == []
    assert connect(w, [pick("sensor.a_energy", "א")], user="sara")["created"] == 1


def test_the_routes_belong_to_the_meters_page():
    from smplwise.services import page_routes as pr

    for method, path in (("GET", "/energy/connect"), ("POST", "/energy/connect"), ("POST", "/energy/connect/check"), ("POST", "/energy/connect/clocks")):
        assert pr.rule_for(f"{API}{path}", method=method).pages == ("#/infra/electricity/meters",)
    assert "#/infra/electricity/meters" in pr.rule_for(f"{API}/energy/measurements", method="GET").pages  # the page of meter control reads it too


# ---------------------------------------------------------------- the schema

def test_the_migration_keeps_the_existing_meters_as_they_are(tmp_path, monkeypatch):
    import shutil

    real = dbmod.MIGRATIONS_DIR
    [mine] = real.glob("*_meters_easy_connect.sql")
    old = tmp_path / "old"
    old.mkdir()
    for f in real.glob("*.sql"):
        if f.name[:4] < mine.name[:4]:
            shutil.copy(f, old / f.name)
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", old)
    db = Database(tmp_path / "m.db")
    db.migrate()
    with db.connection() as conn:
        conn.execute("""INSERT INTO energy_meters(id, source_ref, display_name, unit, unit_factor, created_at, updated_at)
                        VALUES ('m1', 'sensor.x', 'ישן', 'kWh', 1000, 'x', 'x')""")
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", real)
    db.migrate()
    with db.connection(mode="read") as conn:
        r = conn.execute("SELECT * FROM energy_meters").fetchone()
        assert (r["display_name"], r["ratio"], r["is_main"], r["floor_id"], r["unit_id"]) == ("ישן", 1.0, 0, None, None)
        assert conn.execute("SELECT COUNT(*) FROM energy_meter_sensors").fetchone()[0] == 0


METER_COLUMNS = (("energy_meters", "ratio"), ("energy_meter_epochs", "ratio"), ("energy_meters", "is_main"), ("energy_meters", "floor_id"), ("energy_meters", "unit_id"),
                 ("water_meters", "floor_id"), ("water_meters", "unit_id"))


def _has_the_meter_objects(conn) -> list[bool]:
    return [c in {r[1] for r in conn.execute(f"PRAGMA table_info({t})")} for t, c in METER_COLUMNS] + [
        conn.execute("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'energy_meter_sensors'").fetchone() is not None]


@pytest.mark.parametrize("history", ["ran_as_0262", "261_was_another_file"])
def test_the_migration_is_0261_and_guarded_for_other_numberings(settings, tmp_path, monkeypatch, history):
    """The row's branch numbered it 0262, and another row of the round had 0261: both databases start with the columns and the table."""
    import shutil

    real = dbmod.MIGRATIONS_DIR
    assert [f.name for f in real.glob("*_meters_easy_connect.sql")] == ["0261_meters_easy_connect.sql"] and "0261" in dbmod.GUARDED_MIGRATIONS
    pilot = tmp_path / "pilot"
    pilot.mkdir()
    for f in real.glob("*.sql"):
        if int(f.name[:4]) < 261:
            shutil.copy(f, pilot / f.name)
    if history == "ran_as_0262":
        shutil.copy(real / "0261_meters_easy_connect.sql", pilot / "0262_meters_easy_connect.sql")
    else:
        (pilot / "0261_other_row.sql").write_text("CREATE TABLE IF NOT EXISTS other_row (id TEXT PRIMARY KEY);\n", encoding="utf-8")
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", pilot)
    db = Database(settings.db_path)
    recorded = db.migrate()[-1]
    with db.connection() as conn:
        conn.execute("""INSERT INTO energy_meters(id, source_ref, display_name, unit, unit_factor, created_at, updated_at)
                        VALUES ('m1', 'sensor.x', 'א', 'kWh', 1000, 'x', 'x')""")
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", real)
    applied = db.migrate()
    assert (261 in applied) == (history == "ran_as_0262") and recorded not in applied
    # the tables of the meter control page are of 0262_meter_control.sql
    created = [x for x in db.ensure_migration_objects() if "energy_meter_feeds" not in x and "energy_meter_alerts" not in x]
    assert bool(created) == (history == "261_was_another_file")
    TestClient(create_app(settings)).get(f"{API}/me")  # the start-up: nothing fails
    with db.connection(mode="read") as conn:
        assert all(_has_the_meter_objects(conn))
        r = conn.execute("SELECT * FROM energy_meters").fetchone()
        assert (r["display_name"], r["ratio"], r["is_main"], r["floor_id"], r["unit_id"]) == ("א", 1.0, 0, None, None)
        assert conn.execute("PRAGMA integrity_check").fetchone()[0] == "ok"
    assert db.migrate() == [] and db.ensure_migration_objects() == [], "idempotent"


def test_the_measurements_of_a_meter_travel_in_the_backup():
    from smplwise.services import backup, energy_backup

    assert "energy_meter_sensors" in energy_backup.MAIN_TABLES and "energy_meter_sensors" in backup.PROJECT_TABLES
    assert backup.PROJECT_TABLES.index("energy_meters") < backup.PROJECT_TABLES.index("energy_meter_sensors")


def test_the_sampler_reads_the_store_in_primary_energy(w):
    device(w, "d1", "A", {"a_energy": ("Energy", "2", WH)})
    mid = connect(w, [pick("sensor.a_energy", "א", ratio=1.5)])["items"][0]["meter_id"]
    tick(w, dt.datetime.now(UTC))
    assert st.store_for(w["settings"]).cursor_info([mid])[mid].seen_value_wh == 3
