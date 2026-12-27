"""CALL-ON-WALL-KIOSK-2830: a call from a door station on a wall display and on the kiosk - a setting of each screen (an account), off for
all of them at first; what the screen's own read answers, to whom and for which stations; and that a screen account never acts.

    py -3.12 -m pytest smplwise_vms/backend/tests/test_call_on_wall_kiosk_2830.py -q"""
from __future__ import annotations

import copy
import os
import time
from typing import Any

import httpx
import pytest
from conftest import as_user, bind
from fake_trusted_bridge import FakeWisKeyFeed, station
from fastapi.testclient import TestClient
from test_intercom import CAM_OVERVIEW, JPEG, SNAP, camera_feed, fake_go2rtc, feed  # noqa: F401 - fixtures
from test_page_access_sweep_2770 import _limit_other

from smplwise.db import Database, now_iso
from smplwise.main import create_app
from smplwise.routers import access_control_stills
from smplwise.services import intercom_calls, intercom_sync
from smplwise.services import notify_settings as nsettings

API = "/api/v1"
GATE, SIDE = "st-gate", "st-side"
CALL_FIELDS = {"call_id", "station_name", "elapsed_s", "picture"}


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
    return {"user_id": f"dev-{user}", "show": True, "stations": [], "picture": False, "sound": False, **kw}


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
    assert all(s[k] is False for s in rows.values() for k in ("show", "picture", "sound"))
    assert "dev-desk" in {p["id"] for p in r.json()["people"]} and {s["id"] for s in r.json()["stations"]} == {GATE, SIDE}


def test_a_wall_display_that_was_switched_on_gets_the_place_and_the_time_and_nothing_more(world):
    assert _set(world, _row("wall")).status_code == 200
    assert _screen(world, "wall")["shown"] is True and _screen(world, "wall")["calls"] == []
    _ring(world)
    body = _screen(world, "wall")
    (call,) = body["calls"]
    assert set(call) == CALL_FIELDS and call["station_name"] == "שער ראשי" and call["picture"] is False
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


def test_a_screen_only_shows_whoever_is_signed_in_on_it(world):
    """A person's account with the right to answer and to open gets the same four fields; there is no setting that adds a control."""
    for extra in ("actions", "act"):
        assert _set(world, _row("desk", **{extra: True})).status_code == 422, extra
    _put(world, _row("wall"), _row("kiosk"), _row("desk"))
    _ring(world)
    assert world["c"].get(f"{API}/intercom/calls/active", headers=as_user("desk")).status_code == 200, "the desk does hold the right"
    for user in ("wall", "kiosk", "desk"):
        (call,) = _screen(world, user)["calls"]
        assert set(call) == CALL_FIELDS and GATE not in str(_screen(world, user)), user
    for user in ("wall", "kiosk"):
        assert world["c"].get(f"{API}/intercom/calls/active", headers=as_user(user)).status_code == 403


def test_a_row_that_was_stored_with_more_than_that_still_only_shows(world):
    from smplwise.db import set_setting

    with world["db"].connection() as conn:
        set_setting(conn, "intercom.call_screens", '{"screens": {"dev-desk": {"show": true, "actions": true, "stations": []}}}')
    _ring(world)
    (call,) = _screen(world, "desk")["calls"]
    assert set(call) == CALL_FIELDS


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


def test_the_picture_through_the_real_path(feed, fake_go2rtc, monkeypatch):  # noqa: F811
    """No stand-in here: the served copy, the account's cameras, the kept file and go2rtc's own request (its transport is the only fake)."""
    seen, state = fake_go2rtc
    intercom_calls.BOOK.reset()
    c, s = camera_feed(feed)
    earlier, visitor = JPEG[:-2] + b"\x01\xff\xd9", JPEG[:-2] + b"\x02\xff\xd9"
    state["answer"] = lambda req: httpx.Response(200, content=earlier, headers={"Content-Type": "image/jpeg"})
    assert c.get(SNAP.format("entry-a")).content == earlier
    [kept] = (s.data_dir / "snapshots" / "intercom").glob("*.jpg")
    os.utime(kept, (time.time() - 30, time.time() - 30))  # the visitor before this one, and still young enough for the staff's card
    with Database(s.db_path).connection() as conn:  # both may watch a recorder, so both may open a screen
        conn.execute("INSERT INTO recorders(id, name, created_at) VALUES ('nvr-1', 'N', ?)", (now_iso(),))
    yes, no = _limit_other(c, s, "olga", "operator", open_=True), _limit_other(c, s, "noah", "operator", open_=False)
    ids = {u["name"]: u["id"] for u in c.get(f"{API}/intercom/calls/screens").json()["people"]}
    rows = [{"user_id": i, "show": True, "stations": [], "picture": True, "sound": False} for n, i in ids.items() if n in ("olga", "noah") or i in ("dev-olga", "dev-noah")]
    assert len(rows) == 2, ids
    assert c.put(f"{API}/intercom/calls/screens", json={"screens": rows}).status_code == 200
    raw = copy.deepcopy(CAM_OVERVIEW)
    raw["stations"][0]["call_state"] = "ringing"
    intercom_sync.SYNC._store(raw)

    def screen(who):
        (call,) = c.get(f"{API}/intercom/calls/screen", headers=who).json()["calls"]
        return call["picture"], c.get(f"{API}/intercom/calls/screen/{call['call_id']}/picture.jpg", headers=who)

    state["answer"] = lambda req: httpx.Response(500)
    offered, r = screen(yes)
    assert offered is True and r.status_code == 404, "no new picture: not the one from before the ring, and no other word about why"
    before = len(seen)
    offered, r = screen(no)
    assert (offered, r.status_code, len(seen)) == (False, 404, before), "the address answers as the list does"
    state["answer"] = lambda req: httpx.Response(200, content=visitor, headers={"Content-Type": "image/jpeg"})
    offered, r = screen(yes)
    assert offered is True and r.status_code == 200 and r.content == visitor and r.headers["cache-control"] == "private, no-store"
    offered, r = screen(no)
    assert (offered, r.status_code) == (False, 404), "a kept copy of this ring changes nothing"

    def ends_meanwhile(_req):
        over = copy.deepcopy(raw)
        over["stations"][0]["call_state"] = "idle"
        intercom_sync.SYNC._store(over)
        return httpx.Response(200, content=visitor, headers={"Content-Type": "image/jpeg"})

    kept.unlink()
    state["answer"] = ends_meanwhile
    before = len(seen)
    offered, r = screen(yes)
    assert (offered, r.status_code, len(seen)) == (True, 404, before + 1), "the call ended while the camera was asked"
    intercom_calls.BOOK.reset()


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


@pytest.mark.parametrize("mode", ["replace", "merge"])
@pytest.mark.parametrize("here", ['{"screens": {"dev-wall": {"show": false, "stations": []}}}', '{"screens": {}}', None])
def test_a_restore_keeps_the_choice_made_here_and_brings_it_only_where_there_is_none(settings, mode, here):
    from smplwise.db import Database, get_setting, set_setting
    from smplwise.services import backup

    key = "intercom.call_screens"
    old = '{"screens": {"dev-wall": {"show": true, "picture": true, "stations": []}}}'
    db = Database(settings.db_path)
    db.migrate()
    db.ensure_migration_objects()
    with db.connection() as conn:
        set_setting(conn, key, old)
        set_setting(conn, "remote.wall_profile", "main")
        archive = backup.backups_dir(settings) / backup.create(settings, conn, "manual")["name"]
        conn.execute("DELETE FROM settings WHERE key IN (?, 'remote.wall_profile')", (key,))  # a new computer has neither
        if here is not None:
            set_setting(conn, key, here)
    with db.connection() as conn:
        backup.restore(settings, conn, archive, mode=mode, scope="project", process_hooks=False)
    with db.connection(mode="read") as conn:
        assert get_setting(conn, key) == (old if here is None else here)
        assert get_setting(conn, "remote.wall_profile") == "main", "the other settings come back as before"


def test_a_restore_of_an_archive_without_the_choice_leaves_it(settings):
    from smplwise.db import Database, get_setting, set_setting
    from smplwise.services import backup

    db = Database(settings.db_path)
    db.migrate()
    db.ensure_migration_objects()
    here = '{"screens": {"dev-wall": {"show": true, "stations": []}}}'
    with db.connection() as conn:
        archive = backup.backups_dir(settings) / backup.create(settings, conn, "manual")["name"]
        set_setting(conn, "intercom.call_screens", here)
    with db.connection() as conn:
        backup.restore(settings, conn, archive, mode="replace", scope="project", process_hooks=False)
    with db.connection(mode="read") as conn:
        assert get_setting(conn, "intercom.call_screens") == here
