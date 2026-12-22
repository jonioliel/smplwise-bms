"""ACCESS-NAMES-AUTOMATIONS-2780: no GET route of the API answers 500 on an installation that was just installed.

GET /automations declared the time of the last sync a required string, and on an installation that never synced it is null. In
production the drift is logged and the answer goes out unchanged (smplwise/wire/__init__.py); under `SW_WIRE_STRICT=1` (these tests, a
developer's backend) the route answered 500. The models were written from recorded answers, and every recorded installation had synced.

1. The sweep: an empty database, the bootstrap administrator, no cameras, no entities, nothing synced, no network. Every GET route of
   every router is called once - as installed, and again with every optional module switched on (a module that is off answers 404
   before it reaches its model). A 4xx or a domain 502 / 503 (`ha_not_configured`) is an answer; a 500 is not.
2. The cases a sweep of an empty installation cannot reach, because their list is empty: a door station that was added and never
   answered, a presence sensor whose entity has no state yet. The real projections, on invented data."""
from __future__ import annotations

import socket
import typing

import pytest
from fastapi.testclient import TestClient
from test_get_routes_read_conn import _concrete, _get_routes

from smplwise.db import set_setting
from smplwise.main import create_app
from smplwise.services import (
    access_grants, access_station_permissions, access_visitors, building_presence, bulk_people, compliance_export, door_emergency, door_windows, ha_client, ha_sync,
    intercom_sync, local_identity, settings_store, wiskey_people_csv, wiskey_schedule_execution, wiskey_visits, zone_counts,
)
from smplwise.services import intercom_authority as ia
from smplwise.wire import access_control_reads as W

API = "/api/v1"
# a required query parameter by its name; anything else gets the first value of its Literal, 1 for a number, `zz-test` for a text
QUERY = {"date": "2026-12-01", "month": "2026-12", "at": "2026-12-01T10:00:00Z", "start": "2026-12-01T10:00:00Z", "end": "2026-12-01T10:05:00Z",
         "from": "2026-12-01", "to": "2026-12-02", "scope": "building", "left": "zz-test:1", "right": "zz-test:2"}


@pytest.fixture(autouse=True)
def _strict_and_offline(monkeypatch):
    """Drift raises (conftest sets it too; explicit here because the test is about it), and no route reaches the network: every name
    lookup but the machine's own fails at once, as on an installation without Internet access."""
    monkeypatch.setenv("SW_WIRE_STRICT", "1")
    real = socket.getaddrinfo

    def lookup(host, *args, **kwargs):
        if host in (None, "", "localhost", "127.0.0.1", "::1", b"localhost", b"127.0.0.1"):
            return real(host, *args, **kwargs)
        raise socket.gaierror(socket.EAI_NONAME, "no network in this test")

    monkeypatch.setattr(socket, "getaddrinfo", lookup)


def _value(name: str, annotation: object) -> object:
    if name in QUERY:
        return QUERY[name]
    if typing.get_origin(annotation) is typing.Literal:
        return typing.get_args(annotation)[0]
    return 1 if annotation in (int, float) else "zz-test"


def _required_query(route) -> dict[str, object]:
    return {p.alias: _value(p.alias, p.field_info.annotation) for p in route.dependant.query_params if p.field_info.is_required()}


# the switches a service keeps under its own key (off | on)
SERVICE_SWITCHES = (access_grants.FLAG_KEY, access_station_permissions.FLAG_KEY, access_visitors.FLAG_KEY, bulk_people.FLAG_KEY, compliance_export.FLAG_KEY,
                    door_emergency.ENABLED, door_windows.ENABLED, local_identity.FEATURE_KEY, wiskey_people_csv.FLAG_KEY, wiskey_schedule_execution.SWITCH_KEY,
                    wiskey_visits.SWITCH_KEY, zone_counts.ENABLED)


def _switch_every_module_on(app) -> None:
    """Every on / off switch of an optional module: the settings store's own (`*.enabled`, `*_enabled`) and those a service keeps itself."""
    on = {k: "on" if v in ("on", "off") else "true" for k, v in settings_store.DEFAULTS.items() if k.endswith((".enabled", "_enabled"))}
    assert len(on) > 10, on
    on |= {"notices.enabled": "true", "presence.enabled": "true", "scenarios.enabled": "true", "ui.global_search": "all"} | dict.fromkeys(SERVICE_SWITCHES, "on")
    with app.state.db.connection() as conn:
        for key, value in on.items():
            set_setting(conn, key, value)
        building_presence.set_config(conn, {"enabled": True})


@pytest.mark.parametrize("modules", ["as_installed", "every_module_on"])
def test_no_get_route_answers_500_on_a_fresh_installation(settings, modules):
    app = create_app(settings)
    c = TestClient(app, raise_server_exceptions=False)
    assert c.get(f"{API}/me").status_code == 200  # the bootstrap administrator exists before the sweep
    if modules == "every_module_on":
        _switch_every_module_on(app)
    routes = _get_routes()
    failed: list[str] = []
    answered = 0
    for key, route in routes:
        r = c.get(_concrete(route), params=_required_query(route))
        answered += r.status_code == 200
        if r.status_code == 500:
            failed.append(f"{key}: {r.text[:160]}")
    assert not failed, f"{len(failed)} of {len(routes)} GET routes answer 500 on an installation that was just installed:\n  " + "\n  ".join(failed)
    # the sweep is worth something only while it reaches the answers: a lost sign-in would turn every route into a 401 and still pass
    assert answered > 300, f"only {answered} of {len(routes)} routes answered 200"


# ---------------------------------------------------------------- the automations before the first sync


def test_the_automations_answer_before_the_first_sync(client):
    r = client.get(f"{API}/automations")
    assert r.status_code == 200, r.text
    assert r.json()["items"] == [] and r.json()["status"]["last_sync_at"] is None


def test_the_automations_status_answers_before_the_first_sync(client):
    r = client.get(f"{API}/automations/status")
    assert r.status_code == 200, r.text
    st = r.json()
    assert st["last_sync_at"] is None
    assert st["admin"]["bridge_version"] is None and st["admin"]["delegation_changed_at"] is None  # no bridge paired, the switch never touched


def test_the_automations_catalogue_answers_without_a_shabbat_sensor(client):
    r = client.get(f"{API}/automations/catalog")
    assert r.status_code == 200, r.text
    assert r.json()["shabbat_sensor"] is None


# ---------------------------------------------------------------- a door station that never answered


class _Admin:
    """An authority that sees every station at the technical level (the view's field rules; no database)."""

    def station_level(self, station_id: object) -> str:
        return ia.TECHNICAL

    def sync_errors(self, station_id: object) -> bool:
        return True


# what WisKey lists for a station that was just added: known by its name, never reached - no last contact, no clock, no camera yet
NEW_STATION = {"id": "entry-new", "name": "New gate", "online": False, "call_state": "unknown", "sync_state": "pending", "lock_enabled": False,
               "last_seen": None, "integrated_locks": [], "entities": {}, "clock": {}}


@pytest.mark.parametrize("model", [W.AccessControlReadsStationsStation, W.AccessControlReadsStationStation, W.AccessControlReadsStatusStationsStation],
                         ids=["list", "one station", "status page"])
def test_a_station_that_never_answered_fits_every_station_answer(model):
    """The list declared the last contact, the clock zone and the camera nullable; one station and the status page did not, though the
    three answers are built by the same `view_station`."""
    view = ia.view_station(_Admin(), {**intercom_sync._station(NEW_STATION), "technical": None})
    assert view is not None and view["last_seen"] is None and view["zone"] is None and view["technical"] is None
    assert model.model_validate(view).model_dump(exclude_unset=True) == view


# ---------------------------------------------------------------- the visits of an entry system that has not answered yet


@pytest.mark.parametrize("path,key", [("visits", "visits"), ("templates", "templates")])
def test_the_visits_answer_before_the_entry_system_did(client, monkeypatch, path, key):
    """The switch is on and the feature is known, but no read came back yet: the page is null and so is the time it was read."""
    _switch_every_module_on(client.app)
    monkeypatch.setattr(wiskey_visits, "feature_state", lambda api, feature: (True, None))
    r = client.get(f"{API}/access/wiskey-visits/{path}")
    assert r.status_code == 200, r.text
    assert r.json()[key] is None and r.json()["fetched_at"] is None


# ---------------------------------------------------------------- a presence sensor before its first state


def test_the_building_presence_answers_for_a_sensor_without_a_state(client):
    """A sensor the platform lists before any state arrived, in no room: since when is unknown, and so is the room."""
    entity = "binary_sensor.spare_presence"
    row = {"entity_id": entity, "id": "reg-spare", "unique_id": "spare-1", "platform": "demo", "name": None, "original_name": "Spare", "icon": None,
           "entity_category": None, "device_id": None, "area_id": None, "disabled_by": None, "hidden_by": None}
    with client.app.state.db.connection() as conn:
        ha_sync.apply_registry(conn, ha_client.registry_maps([row], [], [], []))
        building_presence.set_config(conn, {"enabled": True})
    assert client.get(f"{API}/me").status_code == 200  # the bootstrap administrator
    tagged = client.put(f"{API}/presence/building/sensors", json={"entity_ids": [entity]})
    listed = client.get(f"{API}/presence/building/sensors")
    for r in (tagged, listed):
        assert r.status_code == 200, r.text
        assert [(s["entity_id"], s["state"], s["area_id"], s["tagged"]) for s in r.json()["sensors"]] == [(entity, None, None, True)]
    r = client.get(f"{API}/presence/building")
    assert r.status_code == 200, r.text
    assert [(s["entity_id"], s["status"], s["since"], s["area_id"]) for s in r.json()["sensors"]] == [(entity, "unknown", None, None)]
