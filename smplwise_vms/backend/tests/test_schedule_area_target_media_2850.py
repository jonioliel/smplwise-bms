"""SCHEDULE-AREA-TARGET-2850, the owner's answer of 29.12: a schedule that turns a place off turns its televisions, players and amplifiers off too, also a
public screen; it never turns them on. Only an approved device that can be switched off; the rest is listed with its reason. "Turn everything off"
of the devices area stays as it was. The worlds are the multimedia tests' (media_seed.py, media_seed_audio.py)."""
from __future__ import annotations

from typing import Any

import media_seed as seed
import media_seed_audio as audio
import pytest
from fastapi.testclient import TestClient

from smplwise.main import create_app
from smplwise.rbac import Principal
from smplwise.services import device_bulk, devices, ha_actions
from smplwise.services import schedule_targets as targets

ASK = "/api/v1/schedules/targets/preview"
TV, AMPLIFIER = "media_player.tv_living", "media_player.receiver_living"


@pytest.fixture()
def world(settings, monkeypatch):
    app = create_app(settings)
    c = TestClient(app)
    monkeypatch.setattr(ha_actions, "CONFIRM_WINDOW_S", 0.5)
    monkeypatch.setattr(device_bulk, "POLL_S", 0.1)
    device_bulk.RUNNER.clear()
    yield app, c, settings
    device_bulk.RUNNER.clear()


def on(c: TestClient) -> None:
    assert c.patch("/api/v1/settings", json={"schedules.enabled": "true"}).status_code == 200


def spec(*places: tuple[str, str], excluded: tuple[str, ...] = (), slots: tuple[str, ...] = ("off",), kinds: tuple[str, ...] = ("screens",)) -> dict[str, Any]:
    return {"places": [{"kind": k, "id": i} for k, i in places], "kinds": list(kinds), "excluded": list(excluded), "slots": list(slots)}


def ask(c: TestClient, target: dict[str, Any]) -> dict[str, Any]:
    r = c.post(ASK, json={"target": target})
    assert r.status_code == 200, r.text
    return r.json()


def test_the_amplifier_of_a_room_goes_off_with_its_television(world, monkeypatch):
    app, c, s = world
    seed.install(c)
    seed.approve_all(c)
    audio.approve_players(c)
    on(c)
    calls = seed.pair(c, monkeypatch)
    assert {m["entity_id"]: m["kind"] for m in ask(c, spec(("area", "living")))["members"]} == {TV: "screens", AMPLIFIER: "screens"}
    with app.state.db.connection() as conn:
        me = Principal(user_id="dev-joni", username="joni", display_name="joni", source="dev")
        tid = targets.save_target(conn, me, "s-1", spec(("area", "living")))
    bulk = targets.run_target(app.state.db, s, tid, 0, "2026-12-29T18:00:00Z")
    assert bulk and device_bulk.RUNNER.wait(bulk, 20)
    assert sorted((p["service"], p["data"]["entity_id"]) for p in calls) == [("turn_off", AMPLIFIER), ("turn_off", TV)], "one command for each, at its power control only"


def test_whoever_saves_can_take_the_amplifier_out(world):
    _app, c, _s = world
    seed.install(c)
    seed.approve_all(c)
    audio.approve_players(c)
    on(c)
    reg = next(m["registry_id"] for m in ask(c, spec(("area", "living")))["members"] if m["entity_id"] == AMPLIFIER)
    body = ask(c, spec(("area", "living"), excluded=(reg,)))
    assert {m["entity_id"]: m["excluded"] for m in body["members"]} == {TV: False, AMPLIFIER: True} and body["slots"][0]["count"] == 1


def test_the_group_action_of_the_devices_area_still_leaves_the_amplifier_alone(world):
    app, c, _s = world
    seed.install(c)
    seed.approve_all(c)
    audio.approve_players(c)
    with app.state.db.connection(mode="read") as conn:
        me = Principal(user_id="dev-joni", username="joni", display_name="joni", source="dev")
        plan = device_bulk.resolve(conn, me, "area", "living", "all_off")
    ids = {t["entity_id"] for t in plan["targets"]}
    assert AMPLIFIER not in ids and TV in ids


def test_one_that_is_not_approved_is_listed_with_its_reason_and_not_switched(world):
    _app, c, _s = world
    seed.install(c)
    on(c)
    body = ask(c, spec(("floor", "ground")))
    assert body["state"] == "empty" and body["members"] == []
    assert {x["entity_id"]: x["reason"] for x in body["left_out"]}.get(AMPLIFIER) == "screen_not_approved"
    assert all("מסך" not in x["reason_label"] for x in body["left_out"]), "the reason speaks of any player, not of a screen"


def test_a_speaker_that_cannot_be_switched_off_is_listed_with_its_reason(world):
    app, c, _s = world
    audio.install(c, "sonos")
    audio.approve_players(c)
    on(c)
    rooms = [p["id"] for p in c.get("/api/v1/schedules/targets/places").json()["places"] if p["kind"] == "area"]
    body = ask(c, spec(*(("area", r) for r in rooms)))
    why = {x["entity_id"]: x["reason"] for x in body["left_out"]}
    members = {m["entity_id"] for m in body["members"]}
    with app.state.db.connection(mode="read") as conn:
        speakers = {r["device_key"]: r["anchor_entity_id"] for r in conn.execute("SELECT device_key, anchor_entity_id FROM media_devices WHERE kind = 'speaker' AND approved = 1 AND removed_at IS NULL").fetchall()}
        endpoints = {k: {r[0] for r in conn.execute("SELECT ref FROM media_device_endpoints WHERE device_key = ?", (k,)).fetchall()} for k in speakers}
        placed = {e["entity_id"] for e in devices.load_entities(conn) if e.get("area_id")}
    assert placed & set(speakers.values())
    for key, anchor in speakers.items():
        if anchor not in placed:
            continue
        assert endpoints[key] & members or why.get(anchor) == "no_power", anchor


def test_they_are_never_turned_on(world):
    _app, c, _s = world
    seed.install(c)
    seed.approve_all(c)
    audio.approve_players(c)
    on(c)
    r = c.post(ASK, json={"target": spec(("area", "living"), slots=("on",))})
    assert r.status_code == 422, r.text
    body = ask(c, spec(("area", "living"), slots=("on", "off"), kinds=("lighting", "screens")))
    assert body["slots"][0]["count"] == body["slots"][1]["count"] - 2


def test_a_screen_that_did_not_report_since_its_last_command_is_not_called_off(world, monkeypatch):
    from smplwise.services import media_store

    _app, c, _s = world
    seed.install(c)
    seed.approve_all(c)
    on(c)
    before = ask(c, spec(("area", "living")))["slots"][0]
    assert (before["send"], before["no_answer"]) == (before["count"], 0)
    was = media_store.live_of
    monkeypatch.setattr(media_store, "live_of", lambda *a, **kw: {**was(*a, **kw), "confirmed": False})
    after = ask(c, spec(("area", "living")))["slots"][0]
    assert (after["count"], after["send"], after["no_answer"]) == (before["count"], 0, before["count"])
