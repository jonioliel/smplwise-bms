"""METERS-CONNECT-MIXED-2800: one device with an electricity counter and a water counter is two meters, and one device that cannot be understood
leaves the list of the others whole."""
from __future__ import annotations

import logging

import pytest
from test_meters_easy_connect_2780 import API, KW, KWH, M3, connect, device, found, modbus, pick, rows, turn_on, w  # noqa: F401 - `w` is a fixture

from smplwise.services import ha_sync
from smplwise.services import meter_discovery as md

LPM = {"unit_of_measurement": "L/min", "device_class": "volume_flow_rate"}
BOTH = {"flat5_energy": ("Flat 5 energy", "120", KWH), "flat5_power": ("Flat 5 power", "0.4", KW), "flat5_water": ("Flat 5 water", "5", M3),
        "flat5_flow": ("Flat 5 flow", "3", LPM)}


@pytest.mark.parametrize("did", ["d1", ""], ids=["one device", "no device"])
def test_a_device_with_electricity_and_water_is_two_meters(w, did):  # noqa: F811
    turn_on(w, "water.enabled")
    device(w, did, "Flat 5", BOTH)
    device(w, "d2", "Lobby", {"lobby_energy": ("Energy", "7", KWH)})
    items = found(w)["items"]
    of = {i["medium"]: i for i in items if i["counter"]["ref"].startswith("sensor.flat5")}
    assert len(items) == 3 and set(of) == {"electricity", "water"}
    assert (of["electricity"]["counter"]["ref"], of["electricity"]["counter"]["value"], of["electricity"]["counter"]["unit"]) == ("sensor.flat5_energy", 120.0, "kWh")
    assert (of["water"]["counter"]["ref"], of["water"]["counter"]["value"], of["water"]["counter"]["unit"]) == ("sensor.flat5_water", 5.0, "m3")
    assert [s["ref"] for s in of["electricity"]["sensors"]] == ["sensor.flat5_power"] and of["water"]["sensors"] == []

    out = connect(w, [{**pick("sensor.flat5_energy", "חשמל 5"), "sensors": [{"role": "power", "slot": None, "ref": "sensor.flat5_power"}]},
                      {**pick("sensor.flat5_water", "מים 5"), "medium": "water"}])
    assert (out["created"], [i["status"] for i in out["items"]]) == (2, ["created", "created"])
    assert [r["source_ref"] for r in rows(w, "SELECT source_ref FROM energy_meters")] == ["sensor.flat5_energy"]
    assert [r["source_ref"] for r in rows(w, "SELECT source_ref FROM water_meters")] == ["sensor.flat5_water"]
    assert {i["medium"]: i["already_name"] for i in found(w)["items"] if i["already_name"]} == {"electricity": "חשמל 5", "water": "מים 5"}


def test_the_measurements_of_a_meter_on_such_a_device(w):  # noqa: F811
    """Connected with its counter alone, its measurements are looked for on its device."""
    device(w, "d1", "Flat 5", BOTH)
    connect(w, [pick("sensor.flat5_energy", "חשמל 5")])
    r = w["c"].get(f"{API}/energy/measurements")
    assert r.status_code == 200, r.text
    [meter] = r.json()["items"]
    assert [v["key"] for v in meter["values"]] == ["power", "energy_import"]


@pytest.mark.parametrize("part", ["_electric_meters", "_own_name"])
def test_a_device_that_is_not_understood_leaves_the_others_in_the_list(w, monkeypatch, caplog, part):  # noqa: F811
    turn_on(w, "water.enabled")
    device(w, "d1", "Odd", {"odd_energy": ("Energy", "120", KWH)})
    device(w, "", "", {"loose_energy": ("Loose energy", "3", KWH)})
    device(w, "d2", "Flat 5", {"flat5_energy": ("Energy", "120", KWH)})
    device(w, "d3", "Garden", {"garden_water": ("Water", "5", M3)})
    real = getattr(md, part)

    def odd(first, *more):
        row = first[0].row if isinstance(first, list) else first
        if row["entity_id"] in ("sensor.odd_energy", "sensor.loose_energy"):
            raise KeyError("something new")
        return real(first, *more)

    monkeypatch.setattr(md, part, odd)
    monkeypatch.setattr(md, "_left_out", set(), raising=False)
    with caplog.at_level(logging.WARNING, logger="smplwise.energy"):
        for _ in range(3):
            assert [i["name"] for i in found(w)["items"]] == ["Flat 5", "Garden"]
    assert sorted(r.args[0] for r in caplog.records if "was not understood" in r.getMessage()) == ["d1", "sensor.loose_energy"], "each of them once"
    # a sensor is still a counter: whoever knows it can connect it, and what is beside it in the request too
    assert connect(w, [pick("sensor.odd_energy", "מוזר"), pick("sensor.flat5_energy", "חשמל 5")])["created"] == 2


@pytest.mark.parametrize("own, state, attrs", [("Daily energy", "3", KWH), ("Average power", "1", KW)], ids=["energy", "power"])
def test_a_helper_on_the_device_of_a_known_layout_does_not_hide_the_meter(w, own, state, attrs):  # noqa: F811
    """The layout is of the device, whichever of its sensors comes first; the ratio is in its readings, and is not typed over them."""
    ref = modbus(w, 3, "Board")
    with w["db"].connection(durable=False) as conn:
        ha_sync.upsert_state(conn, {"entity_id": "sensor.a_helper", "state": state, "attributes": {"friendly_name": own, **attrs}})
        conn.execute("UPDATE ha_entities SET device_id = 'mb3', original_name = ?, platform = 'utility_meter' WHERE entity_id = 'sensor.a_helper'", (own,))
    [item] = found(w)["items"]
    assert (item["counter"]["ref"], item["ratio_included"], item["counter"]["value"]) == (ref, True, 1500.0)
    assert connect(w, [pick(ref, "לוח", ratio=80)])["items"][0]["problem"] == "ratio_included"
    assert connect(w, [pick(ref, "לוח")])["created"] == 1


def test_a_ratio_is_not_typed_over_readings_that_carry_it_also_when_the_device_was_left_out(w, monkeypatch):  # noqa: F811
    ref = modbus(w, 3, "Board")

    def odd(*_a):
        raise KeyError("something new")

    monkeypatch.setattr(md, "_layout_meters", odd)
    assert found(w)["items"] == []
    assert connect(w, [pick(ref, "לוח", ratio=80)])["items"][0]["problem"] == "ratio_included"
    [made] = connect(w, [pick(ref, "לוח")])["items"]
    path = f"{API}/energy/meters/{made['meter_id']}"
    meter = w["c"].get(path).json()
    r = w["c"].post(f"{path}/ratio", json={"revision": meter["revision"], "effective_date": meter["created_at"][:10], "ratio": 80})
    assert (r.status_code, r.json()["code"]) == (422, "ratio_included"), r.text
