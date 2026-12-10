"""FOLLOWUPS-2610 (docs/changes/FOLLOWUPS-2610.md): the Akuvox read-only open questions 2 and 3 (docs/changes/AKUVOX-READONLY-2610.md
sections 7-8).

- Question 2: a stored automation / scene that unlocks or opens a WisKey lock of a station Arx connects read only carries the list warning
  `station_read_only` ("פותח מנעול של עמדה בקריאה בלבד – לא יופעל"), and Arx refuses to run / apply it (409 `intercom_station_read_only`,
  nothing sent to Home Assistant). Locking stays allowed; a site with no read-only station is unchanged.
- Question 3: the acceptance page's station row carries `read_only` (why the pulse is hidden).

Fakes only; synthetic station ids; nothing reaches a real WisKey, station or Home Assistant. Run with SW_WIRE_STRICT=1.
"""
from __future__ import annotations

from typing import Any

import pytest

from automations_fixture import *  # noqa: F401,F403
from automations_fixture import autos_app  # noqa: F401 - a fixture
from automations_fixture import API, item_by_name, rid, seed_mirror
from smplwise.services import akuvox_readonly as ro
from smplwise.services import automations
from smplwise.services import wiskey_station_caps as sc
from test_akuvox_readonly_round2_2610 import _akuvox, clean  # noqa: F401 - clean is a fixture
from test_wiskey_live_validation_2390 import env as lv_env  # noqa: F401 - lv_env is a fixture

LOCK = "lock.front_door"
TEXT = "פותח מנעול של עמדה בקריאה בלבד – לא יופעל"


def _wiskey_lock(app: Any, fake: Any, station: str = "st-k") -> None:
    """Make LOCK a WisKey lock of `station` (its registry row's platform and config entry), as the entity sync would write it."""
    row = next(r for r in fake.registry if r["entity_id"] == LOCK)
    row["platform"] = "hikvision_intercom"
    row["config_entry_id"] = station
    seed_mirror(app.state.db, fake)
    with app.state.db.connection() as conn:  # registry_maps may not carry the config entry: write what the sync writes
        conn.execute("UPDATE ha_entities SET platform = 'hikvision_intercom', config_entry_id = ? WHERE entity_id = ?", (station, LOCK))
    automations.MIRROR.pull(None, "test")


def _automation(app: Any, fake: Any, eid: str, cid: str, actions: list[dict[str, Any]], alias: str) -> str:
    cfg = {"id": cid, "alias": alias, "description": "", "triggers": [{"trigger": "state", "entity_id": ["binary_sensor.motion_hall"], "to": "on"}],
           "conditions": [], "actions": actions, "mode": "single"}
    fake._seed_automation(eid, cid, cfg, True)
    seed_mirror(app.state.db, fake)
    automations.MIRROR.pull(None, "test")
    return cid


def _scene(app: Any, fake: Any, name: str, entities: dict[str, Any], cid: str) -> str:
    cfg = {"id": cid, "name": name, "entities": entities}
    fake.scenes.append(cfg)
    eid = fake._unique_entity("scene", name.lower().replace(" ", "_"))
    fake._seed_scene_entity(eid, cid, cfg)
    seed_mirror(app.state.db, fake)
    automations.MIRROR.pull(None, "test")
    return eid


def _call(action: str, eid: str) -> dict[str, Any]:
    return {"action": action, "target": {"entity_id": [eid]}}


def _codes(item: dict[str, Any]) -> list[str]:
    return [w["code"] for w in item["warnings"]]


def _world(autos_app: Any, monkeypatch: pytest.MonkeyPatch, provider: str) -> tuple[Any, Any, Any, Any]:  # noqa: F811
    app, s, c, fake, tr = autos_app
    _wiskey_lock(app, fake)
    _akuvox(monkeypatch, **{"st-k": provider})
    _automation(app, fake, "automation.unlock_on_arrival", "1790000000611", [_call("lock.unlock", LOCK)], "Unlock on arrival")
    _automation(app, fake, "automation.lock_at_night", "1790000000612", [_call("lock.lock", LOCK)], "Lock at night")
    _scene(app, fake, "Open house", {LOCK: {"state": "unlocked"}}, "1790000000613")
    return app, c, fake, tr


def test_q2_a_stored_unlock_of_a_read_only_stations_lock_is_flagged_on_the_list(autos_app, monkeypatch, clean):  # noqa: F811
    app, c, fake, tr = _world(autos_app, monkeypatch, "akuvox")
    unlock = item_by_name(c, "Unlock on arrival", "automation")
    assert "station_read_only" in _codes(unlock), unlock["warnings"]
    assert next(w for w in unlock["warnings"] if w["code"] == "station_read_only")["message"] == TEXT
    assert "station_read_only" not in _codes(item_by_name(c, "Lock at night", "automation")), "locking stays allowed and unflagged"
    scene = item_by_name(c, "Open house", "scene")
    assert "station_read_only" in _codes(scene), scene["warnings"]


# Arx's run paths refuse such an item twice over: the door run guard (services/door_run_guard.py, CR-033 D9) refuses ANY WisKey door step
# of an Arx-started run (`door_steps_unresolvable` / `door_step_not_converted`) before anything reaches the bridge, and behind it the
# rights check (`run_reasons` -> `grant_reasons` -> `read_only_lock`, AKUVOX-READONLY-2610 M7) answers `station_read_only` (409
# `intercom_station_read_only`) - the layer that still holds once door steps are converted (slice D10a).
REFUSED = {ro.READ_ONLY_CODE, "door_steps_unresolvable", "door_step_not_converted"}


def test_q2_the_run_path_refuses_it_and_sends_nothing(autos_app, monkeypatch, clean):  # noqa: F811
    app, c, fake, tr = _world(autos_app, monkeypatch, "akuvox")
    unlock = item_by_name(c, "Unlock on arrival", "automation")
    scene = item_by_name(c, "Open house", "scene")
    before = len(tr.bridge_calls)
    for path in (f"automation/{unlock['id']}/run", f"automation/{unlock['id']}/enable", f"scene/{scene['id']}/apply"):
        r = c.post(f"{API}/automations/{path}", json={"client_request_id": rid(), "confirm": True})
        assert r.status_code == 409 and r.json()["code"] in REFUSED, (path, r.text)
    assert tr.bridge_calls[before:] == [], "nothing reached Home Assistant"


def test_q2_behind_the_door_guard_the_rights_check_refuses_it_read_only(autos_app, monkeypatch, clean):  # noqa: F811
    """`run_reasons` (automations, scripts, scenes) ends in `grant_reasons` over the item's steps; those steps carry `station_read_only`."""
    from smplwise.services import automation_scope as scope
    from smplwise.services import automation_view as view

    app, c, fake, tr = _world(autos_app, monkeypatch, "akuvox")
    names = {"Unlock on arrival": "station_read_only", "Open house": "station_read_only", "Lock at night": None}
    with app.state.db.connection(mode="read") as conn:
        ctx = scope.Ctx(conn, None)
        rows = {(r.kind, r.item_id): r for r in view.load_rows(ctx)}
        for name, want in names.items():
            item = item_by_name(c, name)
            _, facts = view.analyse_row(ctx, rows[(item["kind"], item["id"])])
            codes = [r["code"] for r in scope.grant_reasons(ctx, facts["steps"])]
            assert (want in codes) if want else ("station_read_only" not in codes), (name, codes)


def test_q2_a_site_without_a_read_only_station_is_unchanged(autos_app, monkeypatch, clean):  # noqa: F811
    app, c, fake, tr = _world(autos_app, monkeypatch, "hikvision")
    for name, kind in (("Unlock on arrival", "automation"), ("Lock at night", "automation"), ("Open house", "scene")):
        assert "station_read_only" not in _codes(item_by_name(c, name, kind)), name


def test_q3_the_acceptance_page_says_which_station_is_read_only(lv_env, monkeypatch, clean):  # noqa: F811
    _akuvox(monkeypatch, **{"st-a": "akuvox", "st-b": "hikvision"})
    body = lv_env.c.get(f"{API}/wiskey-validation").json()
    st = {s["id"]: s for s in body["stations"]}
    assert st["st-a"]["read_only"] is True and st["st-a"]["can_pulse"] is False
    assert st["st-b"]["read_only"] is False
    assert all(isinstance(s["read_only"], bool) for s in body["stations"])


def test_q3_without_a_read_only_station_every_row_says_false(lv_env, clean):  # noqa: F811
    sc._reset_for_tests()
    body = lv_env.c.get(f"{API}/wiskey-validation").json()
    assert body["stations"] and not any(s["read_only"] for s in body["stations"])
    assert {s["id"]: s["can_pulse"] for s in body["stations"]}["st-a"] is True
