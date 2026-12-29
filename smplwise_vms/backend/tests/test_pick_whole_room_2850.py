"""PICK-WHOLE-ROOM-2850: both catalogues say which devices a press on a whole room or floor leaves for a press of their own (`one_by_one`),
and the schedules' catalogue holds a large building."""
from __future__ import annotations

import json
import time

from automations_fixture import *  # noqa: F401,F403
from automations_fixture import autos_app  # noqa: F401
from schedules_fixture import act, draft_of, rid, sched_app, slot  # noqa: F401
from test_schedules_followup import _media
from test_schedules_more_actions import more  # noqa: F401

API = "/api/v1"


def _rows(c, path):
    r = c.get(f"{API}/{path}/catalog")
    assert r.status_code == 200, r.text
    return {e["entity_id"]: e for e in r.json()["entities"]}


def _sql(c, sql, args=()):
    with c.app.state.db.connection() as conn:
        conn.execute(sql, args)


def test_the_schedules_catalogue_marks_what_a_whole_room_leaves_out(sched_app):
    app, s, c, fake, tr = sched_app
    by = _rows(c, "schedules")
    assert by["light.office"]["one_by_one"] is False and by["switch.garden_pump"]["one_by_one"] is False and by["cover.gym_shutter"]["one_by_one"] is False
    assert all(e["one_by_one"] is True for e in by.values() if e["sensitive"])
    assert {"cover.driveway_gate", "alarm_control_panel.home_panel", "lock.side_door"} <= {k for k, e in by.items() if e["one_by_one"]}


def test_a_protected_switch_is_still_offered_alone(sched_app):
    app, s, c, fake, tr = sched_app
    _sql(c, "INSERT INTO device_bulk_protected(entity_id, source, marked_at, reviewed) VALUES ('switch.garden_pump', 'manual', '2026-12-28T10:00:00Z', 1)")
    row = _rows(c, "schedules")["switch.garden_pump"]
    assert row["one_by_one"] is True and row["selectable"] is True and row["sensitive"] is False


def test_the_automations_catalogue_says_the_same(autos_app):
    app, s, c, fake, tr = autos_app
    _sql(c, "INSERT INTO device_bulk_protected(entity_id, source, marked_at, reviewed) VALUES ('switch.garden_pump', 'manual', '2026-12-28T10:00:00Z', 1)")
    by = _rows(c, "automations")
    assert by["light.office"]["one_by_one"] is False
    assert by["switch.garden_pump"]["one_by_one"] is True and by["switch.garden_pump"]["actions"]
    assert all(e["one_by_one"] is True for e in by.values() if e["class"])


def test_the_schedules_catalogue_holds_a_large_building(sched_app):
    app, s, c, fake, tr = sched_app
    with c.app.state.db.connection() as conn:
        cols = [r[1] for r in conn.execute("PRAGMA table_info(ha_entities)").fetchall()]
        rest = ", ".join(x for x in cols if x not in ("entity_id", "name"))
        for i in range(1200):
            conn.execute(f"INSERT INTO ha_entities(entity_id, name, {rest}) SELECT ?, ?, {rest} FROM ha_entities WHERE entity_id = 'light.office'", (f"light.room_{i:04d}", f"Room {i:04d}"))
    t = time.perf_counter()
    r = c.get(f"{API}/schedules/catalog").json()
    print(f"catalogue of {len(r['entities'])} in {time.perf_counter() - t:.2f}s")
    assert r["truncated"] is False and sum(e["entity_id"].startswith("light.room_") for e in r["entities"]) == 1200


def test_what_no_group_action_reaches_is_chosen_by_itself(more):
    app, s, c, fake, tr = more
    by = _rows(c, "schedules")
    alone = {"scene.movie", "script.morning_routine", "input_boolean.guests", "input_number.boiler_minutes", "input_select.house_mode", "vacuum.robot"}
    assert {k: by[k]["one_by_one"] for k in alone} == dict.fromkeys(alone, True)
    assert all(by[k]["selectable"] and not by[k]["sensitive"] for k in alone), "each of them can still be chosen"
    assert [by[k]["one_by_one"] for k in ("light.office", "cover.blind", "climate.swing_ac", "switch.hall_lights")] == [False] * 4
    draft = draft_of("Movie night", [slot("20:00:00", None, act("scene.turn_on", "scene.movie"))])
    assert c.post(f"{API}/schedules", json={"draft": draft, "enabled": True, "client_request_id": rid()}).status_code == 201


def test_a_scene_does_not_bring_in_a_protected_switch(more):
    app, s, c, fake, tr = more
    _sql(c, "INSERT INTO device_bulk_protected(entity_id, source, marked_at, reviewed) VALUES ('switch.garden_pump', 'manual', '2026-12-28T10:00:00Z', 1)")
    _sql(c, "INSERT INTO ha_config_items(kind, item_id, config_id, entity_id, source, revision, config_json, masked, reason, seen_at, changed_at) VALUES ('scene', 'movie', 'movie', 'scene.movie', 'ui', 'r1', ?, 0, NULL, ?, ?)",
         (json.dumps({"name": "Movie", "entities": {"switch.garden_pump": {"state": "on"}}}), "2026-09-30T10:00:00Z", "2026-09-30T10:00:00Z"))
    by = _rows(c, "schedules")
    assert (by["switch.garden_pump"]["one_by_one"], by["scene.movie"]["one_by_one"]) == (True, True)


def test_an_automation_leaves_out_what_a_group_action_does_not_start_from(autos_app):
    """The automations' catalogue lists more than the devices area: settings of a device, hidden and disabled entities, the scheduler's switches, and what an approved
    screen is operated by. A press on the room takes none of them; each can still be chosen by itself."""
    app, s, c, fake, tr = autos_app
    with c.app.state.db.connection() as conn:
        cols = [r[1] for r in conn.execute("PRAGMA table_info(ha_entities)").fetchall()]
        rest = ", ".join(x for x in cols if x not in ("entity_id", "name"))

        def copy(new: str, like: str, **more_cols) -> None:
            conn.execute(f"INSERT INTO ha_entities(entity_id, name, {rest}) SELECT ?, ?, {rest} FROM ha_entities WHERE entity_id = ?", (new, new, like))
            for k, v in more_cols.items():
                conn.execute(f"UPDATE ha_entities SET {k} = ? WHERE entity_id = ?", (v, new))

        pump = "switch.garden_pump"
        copy("switch.x_plain", pump)
        copy("switch.x_child_lock", pump, entity_category="config")
        copy("switch.x_hidden", pump, hidden=1)
        copy("switch.x_disabled", pump, disabled=1)
        copy("switch.x_timer", pump, platform="scheduler")
        for name, kind in (("tv", "screen"), ("speaker", "speaker")):
            copy(f"media_player.x_{name}", pump, domain="media_player", device_id=f"dev-{name}", state="on", supported_features=384)
            _media(conn, f"k-{name}", f"media_player.x_{name}", kind=kind)
        copy("switch.x_tv_power", pump, device_id="dev-tv")
    by = _rows(c, "automations")
    out = ("switch.x_child_lock", "switch.x_hidden", "switch.x_disabled", "switch.x_timer", "switch.x_tv_power", "media_player.x_speaker")
    assert {k: by[k]["one_by_one"] for k in out} == dict.fromkeys(out, True)
    assert all(by[k]["actions"] and by[k]["class"] is None for k in out), "each of them is chosen as before"
    assert (by["switch.x_plain"]["one_by_one"], by["media_player.x_tv"]["one_by_one"]) == (False, False)


def test_the_catalogue_of_the_automations_tells_the_modes_of_a_climate_device(autos_app):
    app, s, c, fake, tr = autos_app
    with c.app.state.db.connection() as conn:
        cols = ", ".join(r[1] for r in conn.execute("PRAGMA table_info(ha_entities)").fetchall() if r[1] not in ("entity_id", "name", "domain", "attributes_json"))
        for eid, attrs in (("climate.x_heat", '{"hvac_modes": ["off", "heat"]}'), ("climate.x_quiet", "{}")):
            conn.execute(f"INSERT INTO ha_entities(entity_id, name, domain, attributes_json, {cols}) SELECT ?, ?, 'climate', ?, {cols} FROM ha_entities WHERE entity_id = 'switch.garden_pump'", (eid, eid, attrs))
    by = _rows(c, "automations")
    assert by["climate.x_heat"]["hvac_modes"] == ["off", "heat"]
    assert "hvac_modes" not in by["climate.x_quiet"] and "hvac_modes" not in by["switch.garden_pump"]
