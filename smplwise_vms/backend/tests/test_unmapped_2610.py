"""UNMAPPED-2610 (owner plan 2026-12-07 item 10): "found but not yet mapped" - one list merged from the modules' candidate lists, with
"ignore" kept per item, and the open count the getting-started list shows. Fakes only: rows in the registry mirror, no device."""
from __future__ import annotations

import json

from conftest import as_user, bind, seed_tree
from fastapi.testclient import TestClient

from smplwise.db import now_iso
from smplwise.main import create_app
from smplwise.services import unmapped

URL = "/api/v1/setup/unmapped"
IGN = "/api/v1/setup/unmapped/ignored"


def _ent(conn, entity_id: str, *, name: str, device_id: str | None = None, area_id: str | None = None, area_name: str | None = None,
         device_class: str | None = None, unit: str | None = None, platform: str | None = None, attrs: dict | None = None,
         config_entry_id: str | None = None, state: str = "1") -> None:
    now = now_iso()
    conn.execute("INSERT INTO ha_entities(entity_id, platform, device_id, area_id, area_name, name, domain, device_class, unit, state, attributes_json, "
                 "config_entry_id, first_seen_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                 (entity_id, platform, device_id, area_id, area_name, name, entity_id.split(".", 1)[0], device_class, unit, state,
                  json.dumps(attrs or {}), config_entry_id, now, now))


def _dev(conn, device_id: str, name: str, *, manufacturer: str | None = None, model: str | None = None, area_id: str | None = None) -> None:
    conn.execute("INSERT INTO ha_devices(device_id, name, manufacturer, model, area_id, updated_at) VALUES (?,?,?,?,?,?)",
                 (device_id, name, manufacturer, model, area_id, now_iso()))


def _seed(app) -> None:
    with app.state.db.connection() as conn:
        # electricity: a kWh counter (found) and a plain number (not a meter)
        _ent(conn, "sensor.main_board_energy", name="Main board energy", device_class="energy", unit="kWh", attrs={"state_class": "total_increasing"},
             area_name="Basement")
        _ent(conn, "sensor.boiler_hours", name="Boiler hours", unit="h")
        # a generator by its maker, with entities, not registered
        _dev(conn, "dev-gen", "Backup genset", manufacturer="Deep Sea", model="DSE 8620")
        _ent(conn, "sensor.gen_state", name="Engine state", device_id="dev-gen")
        # a home device without an area (a light), and one that has an area (not listed)
        _dev(conn, "dev-lamp", "Hall lamp")
        _ent(conn, "light.hall_lamp", name="Hall lamp", device_id="dev-lamp", state="off")
        _dev(conn, "dev-kitchen", "Kitchen lamp", area_id="kitchen")
        _ent(conn, "light.kitchen", name="Kitchen lamp", device_id="dev-kitchen", area_id="kitchen", state="off")
        # an intercom lock with no door mapping
        _ent(conn, "lock.gate_relay_1", name="Gate relay 1", platform="hikvision_intercom", config_entry_id="entry-1", state="locked")
        # a temperature sensor no unit uses
        _ent(conn, "sensor.server_room_temp", name="Server room", device_class="temperature", unit="°C", state="21.5")


def test_one_list_from_every_source(settings):
    app = create_app(settings)
    c = TestClient(app)
    _seed(app)
    r = c.get(URL)
    assert r.status_code == 200, r.text
    doc = r.json()
    keys = {i["key"] for i in doc["items"]}
    assert {"meter:sensor.main_board_energy", "generator:dev-gen", "device:dev-lamp", "door:lock.gate_relay_1", "temperature:sensor.server_room_temp"} <= keys
    assert "meter:sensor.boiler_hours" not in keys and "device:dev-kitchen" not in keys
    by_key = {i["key"]: i for i in doc["items"]}
    assert by_key["meter:sensor.main_board_energy"]["area_name"] == "Basement" and by_key["meter:sensor.main_board_energy"]["detail"] == "kWh"
    assert by_key["generator:dev-gen"]["name"] == "Backup genset"
    counts = {c["kind"]: c["open"] for c in doc["counts"]}
    assert [c["kind"] for c in doc["counts"]] == list(unmapped.KINDS)
    assert doc["open"] == sum(counts.values()) == len(doc["items"]) and doc["ignored"] == 0 and doc["failed"] == []
    assert {x["id"] for x in doc["links"]} == {"cameras", "elevators", "wall"}
    # names, areas and ids only: never a state or an attribute
    assert "total_increasing" not in r.text and "21.5" not in r.text


def test_a_mapped_item_leaves_the_list(settings):
    app = create_app(settings)
    c = TestClient(app)
    _seed(app)
    r = c.post("/api/v1/energy/meters", json={"source_ref": "sensor.main_board_energy", "display_name": "Main board"})
    assert r.status_code == 201, r.text
    assert "meter:sensor.main_board_energy" not in {i["key"] for i in c.get(URL).json()["items"]}


def test_ignore_and_restore_are_kept_and_audited(settings):
    app = create_app(settings)
    c = TestClient(app)
    _seed(app)
    r = c.put(IGN, json={"keys": ["temperature:sensor.server_room_temp", "device:dev-lamp"]})
    assert r.status_code == 200, r.text
    assert r.json() == {"changed": 2, "kept": 2}
    doc = c.get(URL).json()
    by_key = {i["key"]: i for i in doc["items"]}
    assert by_key["device:dev-lamp"]["ignored"] and by_key["temperature:sensor.server_room_temp"]["ignored"]
    assert doc["ignored"] == 2 and doc["open"] == len(doc["items"]) - 2
    assert {c["kind"]: c["ignored"] for c in doc["counts"]}["device"] == 1
    assert c.put(IGN, json={"keys": ["device:dev-lamp"], "ignored": False}).json() == {"changed": 1, "kept": 1}
    assert not {i["key"]: i for i in c.get(URL).json()["items"]}["device:dev-lamp"]["ignored"]
    with app.state.db.connection(mode="read") as conn:
        rows = conn.execute("SELECT decision, details_json FROM audit_log WHERE action = 'setup.unmapped.ignore' ORDER BY id").fetchall()
    assert [json.loads(x["details_json"]) for x in rows] == [{"ignored": True, "count": 2, "kinds": ["device", "temperature"]},
                                                             {"ignored": False, "count": 1, "kinds": ["device"]}]
    for bad in ({"keys": []}, {"keys": ["nokind"]}, {"keys": ["camera:x"]}, {"keys": ["device:"]}, {"keys": ["device:x"], "extra": 1}):
        assert c.put(IGN, json=bad).status_code == 422, bad


def test_an_ignored_item_that_disappeared_is_dropped(settings):
    app = create_app(settings)
    c = TestClient(app)
    _seed(app)
    c.put(IGN, json={"keys": ["device:dev-lamp", "device:dev-gone"]})
    with app.state.db.connection(mode="read") as conn:
        assert unmapped.read_ignored(conn) == ["device:dev-lamp"]


def test_one_failing_source_never_hides_the_others(settings, monkeypatch):
    app = create_app(settings)
    c = TestClient(app)
    _seed(app)

    def boom(conn):
        raise RuntimeError("source down")

    monkeypatch.setitem(unmapped.SOURCES, "generator", boom)
    doc = c.get(URL).json()
    assert doc["failed"] == ["generator"] and "device:dev-lamp" in {i["key"] for i in doc["items"]}
    # with a source down, the ignore list is not pruned (its items may come back)
    c.put(IGN, json={"keys": ["generator:dev-gen"]})
    with app.state.db.connection(mode="read") as conn:
        assert unmapped.read_ignored(conn) == ["generator:dev-gen"]


def test_system_configure_at_the_installation_only(settings):
    app = create_app(settings)
    c = TestClient(app)
    ids = seed_tree(c)
    bind(c, settings, "ron", "viewer", "floor", ids["floor2"])
    assert c.get(URL, headers=as_user("ron")).status_code == 403
    bind(c, settings, "sara", "site_admin", "site", ids["site"])
    assert c.get(URL, headers=as_user("sara")).status_code == 403
    assert c.put(IGN, json={"keys": ["device:x"]}, headers=as_user("sara")).status_code == 403
