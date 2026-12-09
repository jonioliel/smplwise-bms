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


# ---------------------------------------------------------------- review fixes (Fable 09.12): finding 15


def test_finding15_registered_items_are_left_out_before_the_cut(settings, monkeypatch):
    """The first candidates (by name) are already meters: the open ones behind them still appear, and the count is not understated."""
    monkeypatch.setattr(unmapped, "MAX_PER_KIND", 3)
    app = create_app(settings)
    c = TestClient(app)
    with app.state.db.connection() as conn:
        for i in range(6):
            _ent(conn, f"sensor.board_{i}_energy", name=f"Board {i} energy", device_class="energy", unit="kWh", attrs={"state_class": "total_increasing"})
    for i in range(3):
        r = c.post("/api/v1/energy/meters", json={"source_ref": f"sensor.board_{i}_energy", "display_name": f"Board {i}"})
        assert r.status_code == 201, r.text
    doc = c.get(URL).json()
    meters = [i["key"] for i in doc["items"] if i["kind"] == "meter"]
    assert meters == ["meter:sensor.board_3_energy", "meter:sensor.board_4_energy", "meter:sensor.board_5_energy"]
    count = {x["kind"]: x for x in doc["counts"]}["meter"]
    assert count["open"] == 3 and count["truncated"] is False


def test_finding15_ignored_items_are_left_out_before_the_cut_and_truncated_is_said(settings, monkeypatch):
    monkeypatch.setattr(unmapped, "MAX_PER_KIND", 3)
    app = create_app(settings)
    c = TestClient(app)
    with app.state.db.connection() as conn:
        for i in range(5):
            _dev(conn, f"dev-{i}", f"Lamp {i}")
            _ent(conn, f"light.lamp_{i}", name=f"Lamp {i}", device_id=f"dev-{i}", state="off")
    doc = c.get(URL).json()
    count = {x["kind"]: x for x in doc["counts"]}["device"]
    shown = [i["key"] for i in doc["items"] if i["kind"] == "device"]
    assert count == {"kind": "device", "open": 5, "ignored": 0, "truncated": True} and shown == ["device:dev-0", "device:dev-1", "device:dev-2"]
    assert doc["open"] == 5, "the open count is every open item read, not the cut list"
    # ignoring the first two brings the next ones into view: nothing is unreachable any more
    assert c.put(IGN, json={"keys": ["device:dev-0", "device:dev-1"]}).status_code == 200
    doc = c.get(URL).json()
    count = {x["kind"]: x for x in doc["counts"]}["device"]
    by = {i["key"]: i["ignored"] for i in doc["items"] if i["kind"] == "device"}
    assert count == {"kind": "device", "open": 3, "ignored": 2, "truncated": False}
    assert by == {"device:dev-2": False, "device:dev-3": False, "device:dev-4": False, "device:dev-0": True, "device:dev-1": True}
    # an ignored key beyond the cut is not pruned as "gone"
    assert c.put(IGN, json={"keys": ["device:dev-4"]}).json() == {"changed": 1, "kept": 3}


def test_finding15_set_ignored_reads_the_sources_on_a_read_connection_before_the_write(settings, monkeypatch):
    app = create_app(settings)
    c = TestClient(app)
    _seed(app)
    seen: list[tuple[int, bool]] = []
    real = unmapped.SOURCES["device"]

    def spy(conn):
        # query_only = 1 is the request's read connection (db.connection(mode="read")); 0 would be the write transaction (its lock held)
        seen.append((conn.execute("PRAGMA query_only").fetchone()[0], conn.in_transaction))
        return real(conn)

    monkeypatch.setitem(unmapped.SOURCES, "device", spy)
    r = c.put(IGN, json={"keys": ["device:dev-lamp", "device:dev-gone"]})
    assert r.status_code == 200, r.text
    assert seen and all(q == 1 for q, _ in seen), f"the sources were read on a write connection: {seen}"
    with app.state.db.connection(mode="read") as conn:
        assert unmapped.read_ignored(conn) == ["device:dev-lamp"], "pruning still works from the keys read before the write"
    # set_ignored itself reads no source
    seen.clear()
    with app.state.db.connection() as conn:
        unmapped.set_ignored(conn, ["device:dev-lamp"], False, alive=None)
    assert seen == []


def test_finding15_a_source_cut_at_scan_max_skips_pruning(settings, monkeypatch):
    app = create_app(settings)
    c = TestClient(app)
    _seed(app)
    monkeypatch.setitem(unmapped.SOURCES, "generator", lambda conn: ([], True))
    c.put(IGN, json={"keys": ["generator:dev-far-away"]})
    with app.state.db.connection(mode="read") as conn:
        assert unmapped.read_ignored(conn) == ["generator:dev-far-away"], "its item may lie beyond SCAN_MAX: never pruned"
    assert {x["kind"]: x["truncated"] for x in c.get(URL).json()["counts"]}["generator"] is True
