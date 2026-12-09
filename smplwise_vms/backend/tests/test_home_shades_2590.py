"""SHADES-HOME-2590: the shades of the home interface (owner-approved mockup 2026-12-08).

* The overview's shade rows carry the drawing (`kind`), the slider (`has_position`) and the tilt (`has_tilt`, `tilt`) from what the cover
  itself reports (attributes / supported_features), and the shade's favourite positions.
* PUT /home/shades/{entity_id}/favourites: up to 4 positions (percent + optional name), shared by everyone who sees the shade; only a
  person who can move the shade in their own home interface may change them (the overview's own `can_control`); audited; 404 for a
  shade that is not in the caller's home interface.
"""
from __future__ import annotations

import json
from dataclasses import replace

import pytest
from conftest import as_user, bind
from fastapi.testclient import TestClient

from smplwise.services import ha_client, ha_sync
from smplwise.services import home_interface as hi
from smplwise.services import home_shades

T = "2026-12-08T10:00:00+00:00"


def _st(eid: str, state: str, name: str, **attrs) -> dict:
    return {"entity_id": eid, "state": state, "attributes": {"friendly_name": name, **attrs}, "last_changed": T, "last_updated": T}


STATES = [
    # a roller shade with a position and slats that tilt (OPEN|CLOSE|SET_POSITION|STOP|OPEN_TILT|CLOSE_TILT|STOP_TILT|SET_TILT_POSITION)
    _st("cover.living_big", "open", "Living big shade", current_position=70, current_tilt_position=40, device_class="shutter", supported_features=255),
    # a window that reports no position yet but supports SET_POSITION
    _st("cover.kitchen_window", "closed", "Kitchen window", device_class="window", supported_features=15),
    # no device class, named like a gate, open / close / stop only
    _st("cover.driveway", "closed", "Driveway gate", supported_features=11),
    # a curtain: the shade drawing (owner decision 8), position, no tilt
    _st("cover.bed_curtain", "open", "Bed curtain", current_position=100, device_class="curtain", supported_features=15),
    # a garage door is a passage: not a shade of the home interface (CR-007 slice 4)
    _st("cover.garage", "closed", "Garage", device_class="garage", supported_features=3),
]
FLOORS = [{"floor_id": "ground", "name": "Ground", "level": 0, "icon": None}]
AREAS = [{"area_id": "living", "name": "Living", "floor_id": "ground", "icon": None}, {"area_id": "bed", "name": "Bed", "floor_id": "ground", "icon": None}]
REGISTRY = [{"entity_id": s["entity_id"], "id": f"reg-{s['entity_id']}", "area_id": "bed" if s["entity_id"] == "cover.bed_curtain" else "living",
             "device_id": None, "entity_category": None} for s in STATES]


@pytest.fixture()
def app(settings, monkeypatch):
    hi.reset_state_for_tests()
    s = replace(settings, ha_url="http://ha.local:8123", ha_token="secret-token-value")
    monkeypatch.setattr(ha_client, "get_states", lambda _s: STATES)
    from smplwise.main import create_app

    a = create_app(s)
    ha_sync.STATE.connected = True
    ha_sync.snapshot(a.state.db, s)
    with a.state.db.connection() as conn:
        ha_sync.apply_registry(conn, ha_client.registry_maps(REGISTRY, [], AREAS, FLOORS))
        ha_sync.apply_structure(conn, AREAS, FLOORS)
    yield a, s
    hi.reset_state_for_tests()


def _client(app) -> TestClient:
    c = TestClient(app[0])
    assert c.get("/api/v1/me").status_code == 200  # joni: the bootstrap system administrator
    return c


def _shades(c: TestClient, headers: dict | None = None) -> dict[str, dict]:
    ov = c.get("/api/v1/home/overview", headers=headers or {}).json()
    return {s["entity_id"]: s for r in ov["rooms"] for s in r["shades"]}


def _put(c: TestClient, eid: str, favs: list, headers: dict | None = None):
    return c.put(f"/api/v1/home/shades/{eid}/favourites", headers=headers or {}, json={"favourites": favs})


def _audit(app, action: str) -> list[tuple]:
    with app[0].state.db.connection() as conn:
        return conn.execute("SELECT decision, reason, actor_user_id, resource_id, details_json FROM audit_log WHERE action = ? ORDER BY rowid", (action,)).fetchall()


# ---------------------------------------------------------------- the overview's shade rows

def test_overview_shade_rows_carry_kind_slider_and_tilt(app):
    sh = _shades(_client(app))
    assert set(sh) == {"cover.living_big", "cover.kitchen_window", "cover.driveway", "cover.bed_curtain"}  # the garage door is a passage
    big = sh["cover.living_big"]
    assert (big["kind"], big["has_position"], big["has_tilt"], big["position"], big["tilt"]) == ("roller", True, True, 70, 40)
    win = sh["cover.kitchen_window"]
    assert (win["kind"], win["has_position"], win["has_tilt"], win["position"]) == ("window", True, False, None)  # SET_POSITION, no report yet
    gate = sh["cover.driveway"]
    assert (gate["kind"], gate["has_position"], gate["has_tilt"]) == ("gate", False, False)  # open / stop / close only: no slider
    cur = sh["cover.bed_curtain"]
    assert (cur["kind"], cur["has_position"], cur["has_tilt"]) == ("roller", True, False)  # owner decision 8: a curtain uses the shade drawing
    assert all(s["favourites"] == [] for s in sh.values())


def test_kind_and_tilt_rules():
    assert home_shades.shade_kind("window", "x") == "window"
    assert home_shades.shade_kind("gate", "x") == "gate"
    assert home_shades.shade_kind(None, "שער חניה") == "gate" and home_shades.shade_kind(None, "Back Gate") == "gate"
    assert home_shades.shade_kind("shutter", "Gate-side shutter") == "roller"  # a device class wins over the name
    for dc in ("shade", "blind", "awning", "curtain", "garage", "damper", None):
        assert home_shades.shade_kind(dc, "Living") == "roller"
    info = home_shades.shade_info({"attributes": {}, "supported_features": 128}, {"position": None, "tilt": None, "device_class": None, "name": "x"})
    assert info == {"kind": "roller", "has_position": False, "has_tilt": True}
    # OPEN_TILT / CLOSE_TILT alone is no tilt slider; a garbage mask reads as none
    assert home_shades.shade_info({"attributes": {"supported_features": "junk"}}, {"position": None, "tilt": None})["has_tilt"] is False
    assert home_shades.shade_info({"attributes": {}, "supported_features": 16 | 32}, {"position": None, "tilt": None})["has_tilt"] is False


# ---------------------------------------------------------------- favourite positions

def test_favourites_saved_sorted_shared_and_audited(app):
    c = _client(app)
    bind(c, app[1], "dana", "operator", "installation", "*")
    bind(c, app[1], "eli", "operator", "installation", "*")
    r = _put(c, "cover.living_big", [{"v": 85, "n": "  בוקר  "}, {"v": 20}, {"v": 50, "n": "Half"}], as_user("dana"))
    assert r.status_code == 200, r.text
    assert r.json() == {"entity_id": "cover.living_big", "favourites": [{"v": 20}, {"v": 50, "n": "Half"}, {"v": 85, "n": "בוקר"}]}
    # the shade's favourites, not one person's: another person sees them in the overview
    assert _shades(c, as_user("eli"))["cover.living_big"]["favourites"] == [{"v": 20}, {"v": 50, "n": "Half"}, {"v": 85, "n": "בוקר"}]
    assert _shades(c, as_user("eli"))["cover.bed_curtain"]["favourites"] == []
    # an edit replaces the list; an empty list removes the shade's row
    assert _put(c, "cover.living_big", [{"v": 20, "n": "אוורור"}], as_user("eli")).json()["favourites"] == [{"v": 20, "n": "אוורור"}]
    assert _put(c, "cover.living_big", [], as_user("eli")).json()["favourites"] == []
    with app[0].state.db.connection() as conn:
        assert json.loads(conn.execute("SELECT value FROM settings WHERE key = ?", (home_shades.POSITIONS_KEY,)).fetchone()[0]) == {}
    rows = _audit(app, "home_interface.shade_positions.set")
    assert [(d, a, rid) for d, _r, a, rid, _x in rows] == [("allowed", "dev-dana", "cover.living_big"), ("allowed", "dev-eli", "cover.living_big"), ("allowed", "dev-eli", "cover.living_big")]
    first = json.loads(rows[0][4])
    assert first["before"] == [] and [x["v"] for x in first["after"]] == [20, 50, 85]


def test_favourites_validation(app):
    c = _client(app)
    eid = "cover.living_big"
    assert _put(c, eid, [{"v": v} for v in (10, 20, 30, 40, 50)]).status_code == 422  # up to 4 per shade
    for bad in ([{"v": 101}], [{"v": -1}], [{"v": 50.5}], [{"v": True}], [{"v": "50"}], [{"v": 50}, {"v": 50}], [{"v": 50, "n": "x" * 25}],
                [{"v": 50, "n": "<b>"}], [{"v": 50, "x": 1}], [{"n": "no position"}], [{"v": 50, "n": 7}]):
        r = _put(c, eid, bad)
        assert r.status_code == 422, (bad, r.text)
    assert _shades(c)[eid]["favourites"] == []  # nothing was stored by a refused request
    assert c.put(f"/api/v1/home/shades/{eid}/favourites", json={"favourites": [], "extra": 1}).status_code == 422
    # the limits at their edges
    assert _put(c, eid, [{"v": 0}, {"v": 100, "n": "x" * 24}, {"v": 33}, {"v": 66}]).status_code == 200


def test_favourites_need_control_of_the_shade(app):
    """Only a person who can move the shade in their own home interface may save positions for it - the same can_control the screen
    reads; a viewer is refused (audited), a shade outside the person's rooms or categories is not found."""
    c = _client(app)
    bind(c, app[1], "vera", "viewer", "installation", "*")
    bind(c, app[1], "dana", "operator", "installation", "*")
    assert _shades(c, as_user("vera"))["cover.living_big"]["can_control"] is False
    r = _put(c, "cover.living_big", [{"v": 50}], as_user("vera"))
    assert r.status_code == 403 and r.json()["code"] == "forbidden"
    assert [(d, reason, a) for d, reason, a, _rid, _x in _audit(app, "home_interface.shade_positions.set")] == [("denied", "no_control", "dev-vera")]
    assert _shades(c)["cover.living_big"]["favourites"] == []
    # the person's rooms: the bedroom only -> the living-room shade is not in their home interface
    assert c.put("/api/v1/home/policies/dev-dana", json={"rooms": ["bed"]}).status_code == 200
    assert _put(c, "cover.living_big", [{"v": 50}], as_user("dana")).status_code == 404
    assert _put(c, "cover.bed_curtain", [{"v": 50}], as_user("dana")).status_code == 200
    # the shades category off -> no shade of theirs
    assert c.put("/api/v1/home/policies/dev-dana", json={"modules": ["lights"]}).status_code == 200
    assert _put(c, "cover.bed_curtain", [{"v": 40}], as_user("dana")).status_code == 404
    # a passage (garage) and an unknown or malformed entity are not found either
    for eid in ("cover.garage", "cover.nothing_here", "light.x", "cover.Bad"):
        assert _put(c, eid, [{"v": 50}]).status_code == 404, eid
    # nobody signed in with no binding at all
    c.get("/api/v1/me", headers=as_user("nobody"))
    assert _put(c, "cover.living_big", [{"v": 50}], as_user("nobody")).status_code in (403, 404)


def test_damaged_stored_row_reads_as_none(app):
    c = _client(app)
    with app[0].state.db.connection() as conn:
        conn.execute("INSERT INTO settings(key, value) VALUES(?, ?)", (home_shades.POSITIONS_KEY, json.dumps({"cover.living_big": [{"v": 900}], "cover.bed_curtain": [{"v": 30}], "../x": [{"v": 1}]})))
    sh = _shades(c)
    assert sh["cover.living_big"]["favourites"] == [] and sh["cover.bed_curtain"]["favourites"] == [{"v": 30}]
    with app[0].state.db.connection() as conn:
        conn.execute("UPDATE settings SET value = 'not json' WHERE key = ?", (home_shades.POSITIONS_KEY,))
    assert all(s["favourites"] == [] for s in _shades(c).values())
    assert _put(c, "cover.living_big", [{"v": 25}]).status_code == 200  # a save starts a clean row
