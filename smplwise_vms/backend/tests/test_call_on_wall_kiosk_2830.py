"""CALL-ON-WALL-KIOSK-2830: a call from a door station on a wall display and on the kiosk - a setting of each screen (an account), off for
all of them at first; what the screen's own read answers, to whom and for which stations; and that a screen account never acts.

    py -3.12 -m pytest smplwise_vms/backend/tests/test_call_on_wall_kiosk_2830.py -q"""
from __future__ import annotations

import copy
from typing import Any

import pytest
from conftest import as_user, bind
from fake_trusted_bridge import FakeWisKeyFeed, station
from fastapi.testclient import TestClient

from smplwise.main import create_app
from smplwise.routers import access_control_stills
from smplwise.services import intercom_calls, intercom_sync
from smplwise.services import notify_settings as nsettings

API = "/api/v1"
GATE, SIDE = "st-gate", "st-side"
CALL_FIELDS = {"call_id", "station_name", "elapsed_s", "picture", "act"}


@pytest.fixture()
def world(settings, monkeypatch):
    intercom_calls.BOOK.reset()
    monkeypatch.setattr(nsettings, "in_quiet_hours", lambda *a, **k: False)
    fake = FakeWisKeyFeed([station(GATE, "שער ראשי"), station(SIDE, "דלת צד")]).install(monkeypatch)
    app = create_app(settings)
    c = TestClient(app)
    c.get(f"{API}/me")
    cam = c.post(f"{API}/cameras", json={"channel": 1, "alias": "cam1"}).json()["id"]
    c.get(f"{API}/me", headers=as_user("wall"))
    assert c.post(f"{API}/wall/profiles", json={"user_id": "dev-wall", "title": "לובי", "cameras": [cam]}).status_code == 201
    bind(c, settings, "kiosk", "kiosk", "installation", "*")
    bind(c, settings, "desk", "operator", "installation", "*")
    yield {"c": c, "db": app.state.db, "feed": fake, "settings": settings}
    intercom_calls.BOOK.reset()


def _ring(world: dict[str, Any], sid: str = GATE, state: str = "ringing") -> None:
    raw = copy.deepcopy(world["feed"].raw)
    for s in raw["stations"]:
        if s["id"] == sid:
            s["call_state"] = state
    world["feed"].raw = raw
    intercom_sync.SYNC._store(raw)


def _row(user: str, **kw: Any) -> dict[str, Any]:
    return {"user_id": f"dev-{user}", "show": True, "stations": [], "picture": False, "sound": False, "actions": False, **kw}


def _set(world: dict[str, Any], *rows: dict[str, Any], user: str | None = None):
    return world["c"].put(f"{API}/intercom/calls/screens", json={"screens": list(rows)}, headers=as_user(user) if user else {})


def _put(world: dict[str, Any], *rows: dict[str, Any]) -> None:
    r = _set(world, *rows)
    assert r.status_code == 200, r.text


def _screen(world: dict[str, Any], user: str) -> dict[str, Any]:
    r = world["c"].get(f"{API}/intercom/calls/screen", headers=as_user(user))
    assert r.status_code == 200, r.text
    return r.json()


def _picture(world: dict[str, Any], user: str, call_id: str):
    return world["c"].get(f"{API}/intercom/calls/screen/{call_id}/picture.jpg", headers=as_user(user))


def test_every_screen_is_off_at_first_and_the_settings_list_them(world):
    _ring(world)
    for user in ("wall", "kiosk", "desk"):
        body = _screen(world, user)
        assert body["shown"] is False and body["calls"] == [] and body["sound"] == "silent", user
    r = world["c"].get(f"{API}/intercom/calls/screens")
    assert r.status_code == 200, r.text
    rows = {s["user_id"]: s for s in r.json()["screens"]}
    assert rows["dev-wall"]["kind"] == "wall" and rows["dev-wall"]["name"] == "לובי" and rows["dev-kiosk"]["kind"] == "kiosk"
    assert "dev-desk" not in rows, "a person is not a screen until somebody adds the account"
    assert all(s[k] is False for s in rows.values() for k in ("show", "picture", "sound", "actions"))
    assert "dev-desk" in {p["id"] for p in r.json()["people"]} and {s["id"] for s in r.json()["stations"]} == {GATE, SIDE}


def test_a_wall_display_that_was_switched_on_gets_the_place_and_the_time_and_nothing_more(world):
    assert _set(world, _row("wall")).status_code == 200
    assert _screen(world, "wall")["shown"] is True and _screen(world, "wall")["calls"] == []
    _ring(world)
    body = _screen(world, "wall")
    (call,) = body["calls"]
    assert set(call) == CALL_FIELDS and call["station_name"] == "שער ראשי" and call["picture"] is False and call["act"] is None
    assert set(body) == {"shown", "sound", "sound_reason", "feed", "server_time_ms", "calls"} and body["sound"] == "silent"
    assert GATE not in str(body), "not even the station's id"
    assert _screen(world, "kiosk")["calls"] == [], "only the account it was switched on for"


def test_only_the_stations_that_were_chosen(world):
    assert _set(world, _row("wall", stations=[SIDE]), _row("kiosk")).status_code == 200
    _ring(world)
    assert _screen(world, "wall")["calls"] == [] and len(_screen(world, "kiosk")["calls"]) == 1
    _ring(world, SIDE)
    assert [x["station_name"] for x in _screen(world, "wall")["calls"]] == ["דלת צד"]


@pytest.mark.parametrize("state", ["in_call", "idle"])
def test_a_call_that_was_answered_or_ended_leaves_the_screen(world, state):
    _put(world, _row("wall"))
    _ring(world)
    assert len(_screen(world, "wall")["calls"]) == 1
    _ring(world, GATE, state)
    assert _screen(world, "wall")["calls"] == []


def test_a_last_known_copy_shows_no_call(world, monkeypatch):
    _put(world, _row("wall"))
    _ring(world)
    monkeypatch.setattr(intercom_sync.SYNC, "served", lambda settings: ("ha_unavailable", intercom_sync.SYNC._cache))
    assert _screen(world, "wall")["calls"] == []


def test_a_screen_account_never_acts(world):
    """Actions cannot be switched on for it, and an account that became a screen later loses them at the next read."""
    for user in ("wall", "kiosk"):
        assert _set(world, _row(user, actions=True)).status_code == 422, user
    _put(world, _row("wall"), _row("kiosk"), _row("desk", actions=True))
    _ring(world)
    assert _screen(world, "desk")["calls"][0]["act"] is not None
    bind(world["c"], world["settings"], "desk", "kiosk", "installation", "*")
    assert _screen(world, "desk")["calls"][0]["act"] is None
    for user in ("wall", "kiosk"):
        assert world["c"].get(f"{API}/intercom/calls/active", headers=as_user(user)).status_code == 403


def test_a_person_at_the_kiosk_acts_by_the_rights_of_the_account_only(world):
    c, settings = world["c"], world["settings"]
    bind(c, settings, "gateop", "viewer", "installation", "*")  # the cameras of the kiosk page
    bind(c, settings, "gateop", "operator", "access_control_station", GATE)
    bind(c, settings, "vera", "viewer", "installation", "*")
    _put(world, _row("desk"), _row("gateop", actions=True), _row("vera", actions=True))
    _ring(world)
    _ring(world, SIDE)
    assert [x["act"] for x in _screen(world, "desk")["calls"]] == [None, None], "to show only is the default"
    acts = {x["station_name"]: x["act"] for x in _screen(world, "gateop")["calls"]}
    assert acts["דלת צד"] is None and acts["שער ראשי"]["station_id"] == GATE and acts["שער ראשי"]["can_open_door"] is False
    assert [x["act"] for x in _screen(world, "vera")["calls"]] == [None, None], "no right to calls"


def test_the_call_answered_at_the_kiosk_keeps_its_controls_there(world):
    _put(world, _row("desk", actions=True), _row("wall"))
    _ring(world)
    from test_intercom_calls_2382 import _env

    assert world["c"].post(f"{API}/intercom/stations/{GATE}/call", json=_env(command="answer"), headers=as_user("desk")).status_code == 200
    _ring(world, GATE, "in_call")
    (mine,) = _screen(world, "desk")["calls"]
    assert mine["act"]["answered_by_me"] is True and mine["act"]["state"] == "in_call"
    assert _screen(world, "wall")["calls"] == []


def test_an_account_that_lost_its_access_or_was_denied_gets_nothing(world):
    c, settings = world["c"], world["settings"]
    c.get(f"{API}/me", headers=as_user("nobody"))
    _put(world, _row("wall"), _row("nobody"), _row("desk"))
    _ring(world)
    assert _screen(world, "nobody")["shown"] is False
    assert c.patch(f"{API}/wall/profiles/dev-wall", json={"enabled": False}).status_code == 200
    with world["db"].connection() as conn:
        conn.execute("UPDATE bindings SET revoked_at = '2026-12-25T00:00:00Z' WHERE subject_id = 'dev-wall'")
    assert _screen(world, "wall")["shown"] is False
    bind(c, settings, "desk", "operator", "access_control_station", GATE)
    with world["db"].connection() as conn:
        conn.execute("UPDATE bindings SET effect = 'deny' WHERE subject_id = 'dev-desk' AND scope_id = ?", (GATE,))
    assert _screen(world, "desk")["calls"] == []


def test_the_picture_is_served_only_where_it_was_switched_on_and_only_while_it_rings(world, monkeypatch):
    from fastapi import Response

    stale = {"X-Snapshot-Stale": "false"}
    monkeypatch.setattr(access_control_stills, "station_still", lambda *a, **k: Response(b"jpg", media_type="image/jpeg", headers=dict(stale)))
    from smplwise.services import wiskey_camera

    monkeypatch.setattr(wiskey_camera, "camera_access", lambda *a, **k: {GATE: "ready", SIDE: "ready"})
    _put(world, _row("wall"), _row("kiosk", picture=True, stations=[GATE]))
    _ring(world)
    _ring(world, SIDE)
    (call,) = _screen(world, "kiosk")["calls"]
    side = intercom_calls.BOOK.open_call(SIDE).id
    assert call["picture"] is True
    r = _picture(world, "kiosk", call["call_id"])
    assert r.status_code == 200 and r.content == b"jpg" and "no-store" in r.headers["cache-control"]
    assert _picture(world, "wall", call["call_id"]).status_code == 404, "the picture is off for this screen"
    assert _picture(world, "desk", call["call_id"]).status_code == 404, "not a screen"
    assert _picture(world, "kiosk", side).status_code == 404, "a station that was not chosen"
    assert _picture(world, "kiosk", "no-such-call").status_code == 404
    stale["X-Snapshot-Stale"] = "true"
    assert _picture(world, "kiosk", call["call_id"]).status_code == 404, "never the face of an earlier visitor"
    stale["X-Snapshot-Stale"] = "false"
    _ring(world, GATE, "idle")
    assert _picture(world, "kiosk", call["call_id"]).status_code == 404


def test_the_ring_is_a_choice_of_the_screen_and_the_quiet_hours_hold_it(world, monkeypatch):
    _put(world, _row("wall", sound=True), _row("kiosk"))
    _ring(world)
    assert _screen(world, "wall")["sound"] == "ring" and _screen(world, "kiosk")["sound"] == "silent"
    monkeypatch.setattr(nsettings, "in_quiet_hours", lambda *a, **k: True)
    assert _screen(world, "wall")["sound"] == "silent" and _screen(world, "wall")["sound_reason"] == "quiet_hours"


def test_only_an_administrator_sets_it_and_it_is_audited(world):
    c = world["c"]
    assert _set(world, _row("wall"), user="desk").status_code == 403
    assert c.get(f"{API}/intercom/calls/screens", headers=as_user("desk")).status_code == 403
    for bad in (_row("ghost"), _row("wall", stations="all"), _row("wall", extra=1), _row("wall", show="yes")):
        assert _set(world, bad).status_code == 422, bad
    assert _set(world, _row("wall"), _row("wall")).status_code == 422, "one row for each screen"
    assert _set(world, _row("wall")).status_code == 200
    with world["db"].connection(mode="read") as conn:
        assert conn.execute("SELECT COUNT(*) FROM audit_log WHERE action = 'intercom.call_screens.settings'").fetchone()[0] == 1
        assert conn.execute("SELECT value FROM settings WHERE key = 'intercom.call_banner'").fetchone() is None, "the staff card's setting is not touched"


def test_an_unreadable_setting_shows_nothing(world):
    from smplwise.db import set_setting

    for raw in ("{", "[]", '{"screens": 3}', '{"screens": {"dev-wall": 1}}', '{"screens": {"dev-wall": {"show": "yes"}}}'):
        with world["db"].connection() as conn:
            set_setting(conn, "intercom.call_screens", raw)
        assert _screen(world, "wall")["shown"] is False, raw
