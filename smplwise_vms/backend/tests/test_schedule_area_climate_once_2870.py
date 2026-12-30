"""SCHEDULE-AREA-CLIMATE with what came beside it: an hour that turns air conditioners on in a schedule that runs once and was missed (SCHEDULE-ONCE-MISSED-2870), a
schedule that a system administrator of Arx saved (ARX-SYSTEM-ADMIN-2860), and a place that has a name of ours (RENAME-PLACES-2860)."""
from __future__ import annotations

from typing import Any

import pytest
from schedules_fixture import *  # noqa: F401,F403
from schedules_fixture import post_json, rid
from test_devices import bulk_app, dev_app  # noqa: F401 - fixtures
from test_schedule_area_climate_api import on
from test_schedule_area_climate_on import COOL, calls, go, rooms  # noqa: F401 - fixture
from test_schedule_area_target_2850 import house, service  # noqa: F401 - fixture
from test_schedule_area_target_events_2850 import late, notices, world  # noqa: F401 - fixture
from test_schedule_area_target_order_2850 import HOUR, away, home, ran, read_again  # noqa: F401 - fixture
from test_schedule_area_target_writes_2850 import info, made, on_place, one

from smplwise.db import now_iso
from smplwise.rbac import LOCAL_ID_PREFIX
from smplwise.services import arx_admins, ha_client, ha_sync, place_names, schedule_target_send, schedule_targets

WISH = {"hvac_mode": "cool", "temperature": 23.0, "fan_mode": None}
UNITS = ("climate.bedroom_1", "climate.bedroom_2", "climate.study")
ALL = sorted((u, s) for u in UNITS for s in ("set_hvac_mode", "set_temperature"))


@pytest.fixture()
def asked(world, home, monkeypatch) -> list[tuple[str, str]]:  # noqa: F811
    """The home platform sets the units as it is asked to. The value: every call, in order."""
    app, got = world[0], []

    def execute(_settings: Any, payload: dict[str, Any], **_kw: Any) -> dict[str, Any]:
        data, now = payload["data"], now_iso()
        got.append((data["entity_id"], payload["service"]))
        with app.state.db.write_aside() as conn:
            r = conn.execute("SELECT state FROM ha_entities WHERE entity_id = ?", (data["entity_id"],)).fetchone()
            ha_sync.upsert_state(conn, {"entity_id": data["entity_id"], "state": data.get("hvac_mode", r["state"]), "last_changed": now, "last_updated": now,
                                        "attributes": {"hvac_modes": ["off", "cool", "heat", "auto"], "min_temp": 16, "max_temp": 30, "supported_features": 1, "temperature": data.get("temperature")}})
        return {"ok": True, "context_id": "ctx"}

    monkeypatch.setattr(ha_client, "call_bridge_execute", execute)
    monkeypatch.setattr(schedule_target_send, "SETTLE_S", 0.5)
    return got


def once_on(c, repeat: str) -> dict[str, Any]:
    target = on(WISH)
    return made(c, on_place("Cool once", {**target, "slots": ["on"], "climate": [WISH]}, ("13:05:00",), repeat=repeat))


@pytest.mark.parametrize("repeat", ["single", "pause"])
@pytest.mark.parametrize("minutes,done", [(3, True), (9, True), (11, False)])
def test_a_missed_hour_that_turns_on_is_made_up_for_within_ten_minutes(world, asked, repeat, minutes, done):  # noqa: F811
    """All of it: the mode and the temperature of every unit, once. Later than that nothing is sent, and it is said."""
    app, s, c, fake, _tr = world
    sid = once_on(c, repeat)["id"]
    away(app, fake, 300 + minutes * 60)
    fake.tick(1)
    assert sid not in fake.items if repeat == "single" else fake.items[sid]["enabled"] is False
    fake.tick(61)
    late(app, s)
    late(app, s)
    assert ran(app) == [(HOUR, "sent" if done else "late")]
    assert sorted(asked) == (ALL if done else [])
    assert len(notices(app, "schedule.not_confirmed")) == (0 if done else 1)


def test_a_person_who_stopped_it_through_arx_is_not_answered_with_cold_air(world, asked):  # noqa: F811
    app, s, c, fake, _tr = world
    schedule = once_on(c, "single")
    seen = one(c, schedule["id"])["revision"]
    away(app, fake, 420)
    fake.tick(1)
    read_again(app, fake)
    assert post_json(c, f"/schedules/{schedule['id']}/delete", {"client_request_id": rid(), "base_revision": seen, "confirm": True}).status_code == 404
    fake.tick(61)
    late(app, s)
    assert asked == [] and ran(app) == [] and notices(app, "schedule.not_confirmed") == []


@pytest.mark.parametrize("appointed", [True, False])
def test_a_schedule_of_an_arx_system_administrator_acts_by_the_role_and_ends_with_it(rooms, appointed):  # noqa: F811
    """At its hour there is no sign-in, so no second factor either: operating devices does not ask for one. A role that nobody gave here operates nothing."""
    uid, spec = f"{LOCAL_ID_PREFIX}maria", {"places": [{"kind": "floor", "id": "f2"}], "kinds": ["climate"], "excluded": [], "slots": ["on"], "climate": [COOL]}
    with rooms.app.state.db.connection() as conn:
        conn.execute("INSERT INTO users(id, username, display_name, source, active, first_seen_at, last_seen_at) VALUES (?, 'maria', 'Maria', 'local', 1, ?, ?)", (uid, now_iso(), now_iso()))
        conn.execute("INSERT INTO bindings(id, subject_kind, subject_id, role_id, scope_type, scope_id, permission_revision, created_at) VALUES ('b-maria', 'user', ?, 'system_admin', 'installation', '*', 1, ?)", (uid, now_iso()))
        arx_admins.record(conn, uid, "system_admin", "b-maria", "dev-joni")
        t = service().save_target(conn, schedule_targets.principal_of(conn, uid), "s-1", spec)
        if not appointed:
            arx_admins.clear(conn, uid)
    assert go(rooms, t) == ("sent" if appointed else "refused")
    assert bool(calls(rooms, "climate.full")) is appointed


def test_the_place_of_a_schedule_is_shown_by_our_name(world):  # noqa: F811
    app, _s, c, _fake, _tr = world
    sid = made(c, on_place("Bedrooms", {**on(WISH, ("area", "sch_bedrooms")), "slots": ["on"], "climate": [WISH]}))["id"]
    with app.state.db.connection() as conn:
        place_names.give(conn, "area", "sch_bedrooms", "Quiet wing", None)
        place_names.give(conn, "floor", "sch_upper", "Second", None)
        place_names.settle(conn)
    place = one(c, sid)["target"]["places"][0]
    assert (place["name"], place["floor_name"]) == ("Quiet wing", "Second")
    assert {(m["area_name"], m["floor_name"]) for m in info(c, sid)["members"]} == {("Quiet wing", "Second")}
