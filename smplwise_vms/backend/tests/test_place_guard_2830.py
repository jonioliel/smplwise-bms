"""PLACE-GUARD-2830: nobody moves a device, an area or a floor out of a place that is denied to him into his own reach, whichever screen he
does it on; whoever has no such deny does all of it as before. Every write route is pressed twice: by the person, and by a manager without a
deny. Fakes only: nothing leaves the process."""
from __future__ import annotations

import ast
import itertools
import json
from pathlib import Path

import pytest
from conftest import as_user, bind
from insight215_fixtures import entity
from test_building_scope_control_2351 import _site
from test_building_scope_single_2351 import _multi_on
from test_devices import _now_z, _publish_plan, bulk_app, dev_app  # noqa: F401 - fixtures
from test_plan_geometry_binding import OBJ

from smplwise.services import building_scope, ha_client, revocation

API = "/api/v1"
ROOM = [{"x": 0.1, "y": 0.1}, {"x": 0.6, "y": 0.1}, {"x": 0.6, "y": 0.6}, {"x": 0.1, "y": 0.6}]
_n = itertools.count(1)


@pytest.fixture()
def w(bulk_app, monkeypatch):
    """Buildings A (floors a, a2) and B (b, b2) of one site. The lobby is of floor a and the office of floor b by their areas, the garden of
    building A. `near` manages the site and may not operate on floor a, `wall` may not in building A, `lead` manages it all; `half` edits the
    maps of B and operates on b2 alone, never in A. `root` is a system administrator who may not operate in building A."""
    app, s, c, _fake = bulk_app
    ids = _site(c, app)
    a2 = c.post(f"{API}/buildings/{ids['A']}/floors", json={"name": "קומה 1", "level": 1}).json()["id"]
    b2 = c.post(f"{API}/buildings/{ids['B']}/floors", json={"name": "קומה 3", "level": 3}).json()["id"]
    f = {"a": ids["fA"], "a2": a2, "b": ids["fB"], "b2": b2}
    _multi_on(c)
    with app.state.db.connection() as conn:
        site = conn.execute("SELECT site_id FROM buildings WHERE id = ?", (ids["A"],)).fetchone()[0]
        entity(conn, "switch.hall", "switch.hall", state="on", area="office")

    def role(name: str, *permissions: str, sensitive: tuple[str, ...] = ()) -> str:
        r = c.post(f"{API}/access/roles", json={"name": name, "permissions": list(permissions), "sensitive": list(sensitive)})
        assert r.status_code in (200, 201), r.text
        return r.json()["id"]

    operate = role("הפעלה", "devices.control", "media.control", sensitive=("ha.entity.control",))
    maps = role("מפות", "map.read", "map.edit", "placement.edit", "entity.state.read", "devices.read")
    for user in ("near", "wall", "lead"):
        bind(c, s, user, "site_admin", "site", site)
    bind(c, s, "root", "system_admin", "installation", "*")
    bind(c, s, "half", maps, "building", ids["B"])
    bind(c, s, "half", operate, "floor", b2)
    with app.state.db.connection() as conn:
        for user, scope in (("near", ("floor", f["a"])), ("wall", ("building", ids["A"])), ("root", ("building", ids["A"])), ("half", ("building", ids["A"]))):
            conn.execute("INSERT INTO bindings(id, subject_kind, subject_id, role_id, scope_type, scope_id, effect, permission_revision, assigned_by, created_at) "
                         "VALUES (?, 'user', ?, ?, ?, ?, 'deny', 1, 'test', '2026-01-01T00:00:00Z')", (f"deny-{user}", f"dev-{user}", operate, *scope))
    for floor in f.values():
        _publish_plan(c, floor)
    monkeypatch.setattr(ha_client, "call_bridge_set_area", lambda *_a, **_k: {"ok": True})
    return {"app": app, "c": c, "settings": s, "A": ids["A"], "B": ids["B"], **f}


def _h(user: str | None) -> dict:
    return as_user(user) if user else {}


def _mark(w, user: str | None, floor: str, eid: str):
    return w["c"].post(f"{API}/floors/{w[floor]}/anchors", json={"resource_type": "ha_entity", "resource_id": eid, "x": 0.3, "y": 0.3}, headers=_h(user))


def _placed(w, floor: str, eid: str) -> str:
    r = _mark(w, None, floor, eid)
    assert r.status_code == 201, r.text
    return r.json()["id"]


def _off(w, user: str, eid: str) -> int:
    return w["c"].post(f"{API}/ha/entities/{eid}/actions", headers=as_user(user),
                       json={"allowed_action_id": f"{eid.split('.')[0]}.turn_off", "arguments": {}, "expected_state_version": None, "confirmation_grant": "confirmed",
                             "client_request_id": f"pg-{next(_n)}", "expires_at": _now_z()}).status_code


def _kept(w, user: str, eid: str, press, *, free: str | None = "lead") -> None:
    """`user` does not operate the device, and `press` by him changes nothing; by a manager without a deny the same press works."""
    assert _off(w, user, eid) == 403, "kept from him before"
    r = press(user)
    assert (r.status_code, _off(w, user, eid)) == (403, 403), r.text
    assert eid not in r.text, "the answer names no device"
    r = press(free)
    assert r.status_code in (200, 201, 204), r.text


def _zone(w, floor: str, name: str = "חדר") -> dict:
    r = w["c"].post(f"{API}/floors/{w[floor]}/zones", json={"name": name, "polygon": ROOM})
    assert r.status_code == 201, r.text
    return r.json()


def _link(w, zone: dict, area: str):
    return lambda user: w["c"].post(f"{API}/plan/area-links", json={"links": [{"zone_id": zone["id"], "area_id": area}]}, headers=as_user(user))


# ---------------------------------------------------------------- marks and circuits

def test_a_mark_on_another_floor(w):
    _placed(w, "a", "light.lobby")
    _kept(w, "near", "light.lobby", lambda user: _mark(w, user, "b", "light.lobby"))
    assert _off(w, "near", "light.lobby") == 202, "marked by who operates it: it stands on a floor of his too"


def test_taking_a_mark_off_the_denied_floor(w):
    mark = _placed(w, "a", "light.office")
    _kept(w, "near", "light.office", lambda user: w["c"].delete(f"{API}/map-anchors/{mark}", headers=as_user(user)))


LAMP = OBJ("o-lamp", item="light.ceiling", z_m=2.5, size={"w_m": 0.4, "d_m": 0.4, "h_m": 0.1})  # a structure of circuits alone is not published


def _save(w, floor: str, user: str | None, circuits: list[dict], vid: str | None = None):
    c = w["c"]
    vid = vid or c.get(f"{API}/floors/{w[floor]}/map").json()["plan"]["id"]
    g = c.get(f"{API}/plan-versions/{vid}/geometry?draft=true").json()
    r = c.put(f"{API}/plan-versions/{vid}/geometry", json={"doc": dict(g["doc"], objects=[LAMP], circuits=circuits), "base_revision": g["geometry"]["revision"]}, headers=_h(user))
    return vid, r


CIRCUIT = {"id": "k1", "name": "אולם", "switch_entity_id": "switch.hall", "member_ids": [], "color_token": "circuit-1", "power_w": 0}


def _wired(w, floor: str) -> str:
    vid, r = _save(w, floor, None, [CIRCUIT])
    assert r.status_code == 200, r.text
    r = w["c"].post(f"{API}/plan-versions/{vid}/geometry/publish")
    assert r.status_code == 200 and not r.json()["unchanged"], r.text
    return vid


@pytest.mark.parametrize("switch", ["switch.hall", "light.lobby"])
def test_the_switch_of_a_circuit_on_another_floor(w, switch):
    """The switch stands on the denied floor by a circuit there, or by its mark."""
    if switch == "switch.hall":
        _wired(w, "a")
    else:
        _placed(w, "a", switch)
    assert _off(w, "near", switch) == 403

    def press(user: str):
        vid, r = _save(w, "b", user, [dict(CIRCUIT, switch_entity_id=switch)])
        return r if r.status_code != 200 else w["c"].post(f"{API}/plan-versions/{vid}/geometry/publish", headers=as_user(user))

    r = press("near")
    assert (r.status_code, _off(w, "near", switch)) == (403, 403), r.text
    assert [x["circuit_id"] for x in r.json()["details"]["circuits"]] == ["k1"]
    r = press("lead")
    assert r.status_code == 200 and _off(w, "near", switch) == 202, r.text


def test_publishing_a_structure_without_the_circuit(w):
    _wired(w, "a")
    vid, r = _save(w, "a", None, [])
    assert r.status_code == 200, r.text
    _kept(w, "near", "switch.hall", lambda user: w["c"].post(f"{API}/plan-versions/{vid}/geometry/publish", headers=as_user(user)))


def test_an_earlier_structure_without_the_circuit(w):
    c = w["c"]
    _placed(w, "a", "light.lobby")
    vid, r = _save(w, "a", None, [dict(CIRCUIT, switch_entity_id="light.lobby")])
    assert r.status_code == 200, r.text
    first = c.post(f"{API}/plan-versions/{vid}/geometry/publish").json()["published"]["id"]
    _wired(w, "a")
    _kept(w, "near", "switch.hall", lambda user: c.post(f"{API}/plan-versions/{vid}/geometry/rollback", json={"geometry_id": first, "discard_draft": True}, headers=as_user(user)))


def test_another_plan_version_and_an_earlier_one_without_the_circuit(w):
    c = w["c"]
    old = c.get(f"{API}/floors/{w['a']}/map").json()["plan"]["id"]
    asset = c.get(f"{API}/floors/{w['a']}/plan-assets").json()
    asset_id = (asset.get("assets") or asset.get("items"))[0]["id"]
    new = c.post(f"{API}/floors/{w['a']}/plan-versions", json={"asset_id": asset_id}).json()["id"]
    assert c.post(f"{API}/plan-versions/{new}/publish").status_code == 200
    _wired(w, "a")
    rev = next(v["revision"] for v in c.get(f"{API}/floors/{w['a']}/plan-versions").json()["versions"] if v["id"] == old)
    _kept(w, "near", "switch.hall", lambda user: c.post(f"{API}/plan-versions/{old}/rollback", json={"revision": rev}, headers=as_user(user)))
    _wired(w, "a")
    third = c.post(f"{API}/floors/{w['a']}/plan-versions", json={"asset_id": asset_id}).json()["id"]
    assert _save(w, "a", None, [], third)[1].status_code == 200  # its own structure, or the published one is carried along
    _kept(w, "near", "switch.hall", lambda user: c.post(f"{API}/plan-versions/{third}/publish", headers=as_user(user)))


# ---------------------------------------------------------------- areas

def test_an_area_moved_to_another_floor_of_the_same_building(w):
    _kept(w, "near", "light.lobby", _link(w, _zone(w, "a2"), "lobby"))


def test_an_area_moved_to_another_building(w):
    _kept(w, "wall", "light.lobby", _link(w, _zone(w, "b"), "lobby"))


def test_the_link_of_a_room_on_the_plan(w):
    zone = _zone(w, "a2")
    _kept(w, "near", "light.lobby", lambda user: w["c"].patch(f"{API}/zones/{zone['id']}", json={"revision": zone["revision"], "area_id": "lobby"}, headers=as_user(user)))


def test_deleting_the_room_that_holds_the_area_on_the_denied_floor(w):
    zone = _zone(w, "a")
    assert _link(w, zone, "office")("lead").status_code == 200
    _kept(w, "near", "light.office", lambda user: w["c"].delete(f"{API}/zones/{zone['id']}", headers=as_user(user)))


def test_the_links_of_a_floor(w):
    _kept(w, "near", "light.lobby", lambda user: w["c"].put(f"{API}/floors/{w['a2']}/home-link", json={"areas": {"lobby": "include"}}, headers=as_user(user)))


def test_the_area_of_the_device_itself(w):
    gen = revocation.generation("dev-near")
    _kept(w, "root", "light.lobby", lambda user: w["c"].put(f"{API}/devices/entities/light.lobby/area", json={"area_id": "office"}, headers=_h(user)), free=None)
    assert revocation.generation("dev-near") > gen, "the open screens follow"


def test_the_area_of_a_player(w):
    gen = revocation.generation("dev-near")
    with w["app"].state.db.connection() as conn:
        key = conn.execute("SELECT device_key FROM media_devices WHERE anchor_entity_id = 'media_player.lobby_tv'").fetchone()[0]
    _kept(w, "root", "media_player.lobby_tv", lambda user: w["c"].put(f"{API}/multimedia/admin/devices/{key}", json={"area_id": "office"}, headers=_h(user)), free=None)
    assert revocation.generation("dev-near") > gen, "the open screens follow"


@pytest.mark.parametrize("enabled", [True, False])
def test_a_device_that_the_home_system_moved_to_another_floor_of_the_building(w, enabled):
    c = w["c"]
    assert c.put(f"{API}/floors/{w['a2']}/home-link", json={"areas": {"garden": "include"}}).status_code == 200
    if not enabled:
        assert c.put(f"{API}/home/multi-building", json={"enabled": False}).status_code == 200
    with w["app"].state.db.connection() as conn:
        before, gen = building_scope.reach_snapshot(conn), revocation.generation("dev-near")
        conn.execute("UPDATE ha_entities SET area_id = 'lobby' WHERE entity_id = 'light.garden'")
        assert building_scope.registry_moved(conn, before) == ["light.garden"]
        row = conn.execute("SELECT details_json FROM audit_log WHERE action = 'home.mapping.area_moved' ORDER BY rowid DESC LIMIT 1").fetchone()
        assert json.loads(row[0])["buildings"] == [w["A"]]
    assert revocation.generation("dev-near") > gen
    assert _off(w, "near", "light.garden") == 403


# ---------------------------------------------------------------- floors

def _move(w, user: str):
    c = w["c"]
    pv = c.get(f"{API}/floors/{w['a']}/move-preview", params={"building": w["B"]}, headers=as_user(user)).json()
    return c.post(f"{API}/floors/{w['a']}/move", json={"building_id": w["B"], "preview_digest": pv["digest"]}, headers=as_user(user))


def test_a_floor_moved_to_another_building(w):
    _placed(w, "a", "light.lobby")
    _kept(w, "wall", "light.lobby", lambda user: _move(w, user))


def test_a_floor_without_devices_carries_what_else_is_denied_on_it(w):
    """The deny is on the building; the empty floor would leave it."""
    with w["app"].state.db.connection() as conn:
        conn.execute("DELETE FROM home_floor_links")
    assert _move(w, "wall").status_code == 403
    assert _move(w, "lead").status_code == 200


def test_deleting_the_denied_floor(w):
    _placed(w, "a", "light.office")
    _kept(w, "near", "light.office", lambda user: w["c"].delete(f"{API}/floors/{w['a']}", params={"force": "true"}, headers=as_user(user)))


def test_an_empty_floor_of_the_structure_screen_is_removed_as_before(w):
    """The structure screen removes only a floor that nothing names, so there is nothing on it to hand over: the person with the deny does it
    too, and a floor that an area belongs to is refused before anything is written."""
    c = w["c"]
    with w["app"].state.db.connection() as conn:
        conn.execute("INSERT INTO settings(key, value) VALUES ('tenants.enabled', 'true') ON CONFLICT(key) DO UPDATE SET value = excluded.value")
    made = []
    for level in (8, 9):
        r = c.post(f"{API}/tenants/buildings/{w['A']}/floors", json={"name": f"קומה {level}", "level": level})
        assert r.status_code == 201, r.text
        made.append(r.json()["floor"]["id"])
    assert c.put(f"{API}/floors/{made[1]}/home-link", json={"areas": {"garden": "include"}}).status_code == 200
    r = c.delete(f"{API}/tenants/floors/{made[0]}", headers=as_user("root"))
    assert r.status_code == 200, r.text
    r = c.delete(f"{API}/tenants/floors/{made[1]}", headers=as_user("root"))
    assert (r.status_code, r.json()["code"]) == (409, "tenants_floor_in_use"), r.text
    assert _off(w, "root", "light.garden") == 403


# ---------------------------------------------------------------- shared rooms

def _shared(w, one: str, other: str, *, member: str | None = None) -> str:
    c = w["c"]
    if member:
        _placed(w, one, member)
    zone = _zone(w, one)["id"]
    r = c.post(f"{API}/zones/{zone}/share", json={"floor_id": w[other]})
    assert r.status_code == 200, r.text
    return zone


def test_a_device_added_to_a_shared_room(w):
    zone = _shared(w, "b", "b2")
    _placed(w, "b", "light.garden")
    _kept(w, "half", "light.garden", lambda user: w["c"].post(f"{API}/zones/{zone}/share/members", json={"resource_type": "ha_entity", "resource_id": "light.garden"},
                                                             headers=as_user(user)))


def test_a_room_with_the_device_becomes_shared(w):
    _placed(w, "b", "light.garden")
    zone = _zone(w, "b")["id"]
    _kept(w, "half", "light.garden", lambda user: w["c"].post(f"{API}/zones/{zone}/share", json={"floor_id": w["b2"]}, headers=as_user(user)))


@pytest.mark.parametrize("what", ["member", "share"])
def test_leaving_a_room_that_is_shared_with_the_denied_floor(w, what):
    zone = _shared(w, "a2", "a", member="light.office")
    path = f"{API}/zones/{zone}/share" + ("/members/ha_entity/light.office" if what == "member" else f"/{w['a']}")
    _kept(w, "near", "light.office", lambda user: w["c"].delete(path, headers=as_user(user)))


# ---------------------------------------------------------------- the rest

def test_the_map_offers_no_operation_that_the_server_refuses(w):
    """A group with a member on the denied floor: the group itself stands on a floor of his."""
    c = w["c"]
    _placed(w, "b", "light.office")
    r = c.post(f"{API}/ha/dev/states", json={"states": [{"entity_id": "light.office", "state": "on", "attributes": {"entity_id": ["light.lobby"]}}]})
    assert r.status_code == 200, r.text

    def offered(user: str) -> bool:
        marks = c.get(f"{API}/floors/{w['b']}/map", headers=as_user(user)).json()["anchors"]
        return bool(next(a for a in marks if a["resource_id"] == "light.office")["entity"]["actions"])

    assert {user: offered(user) for user in ("near", "lead")} == {"near": False, "lead": True}
    assert _off(w, "near", "light.office") == 403
    assert _off(w, "lead", "light.office") == 202


def test_a_change_that_frees_nothing_goes_on(w):
    _placed(w, "b", "light.office")
    assert _mark(w, "near", "b2", "light.office").status_code == 201
    zone = _zone(w, "b2")
    assert _link(w, zone, "office")("near").status_code == 200
    assert w["c"].put(f"{API}/floors/{w['a2']}/home-link", json={"areas": {"garden": "include"}}, headers=as_user("near")).status_code == 200


def test_the_setting_of_the_mark_or_the_area(w):
    c = w["c"]
    assert c.put(f"{API}/home/area-rule", json={"mode": "area"}).status_code == 200
    _placed(w, "b", "light.lobby")  # its area is the one of A
    assert _off(w, "root", "light.lobby") == 403
    r = c.put(f"{API}/home/area-rule", json={"mode": "map"}, headers=as_user("root"))
    assert (r.status_code, r.json()["details"]["reason"], _off(w, "root", "light.lobby")) == (403, "place_kept", 403), r.text
    assert c.put(f"{API}/home/area-rule", json={"mode": "map"}).status_code == 200, "a manager without a deny"
    assert _off(w, "root", "light.lobby") == 202


@pytest.mark.parametrize(("path", "body"), [("multi-building", {"enabled": False}), ("building-reach", {"mode": "map"})])
def test_a_setting_that_says_what_an_area_gives(w, path, body):
    """It is his to change, and it frees nothing: neither what is denied to him now, nor an area that he moves afterwards."""
    c = w["c"]
    zone = _zone(w, "b")
    assert c.put(f"{API}/home/{path}", json=body, headers=as_user("root")).status_code == 200
    assert _off(w, "root", "light.lobby") == 403
    r = _link(w, zone, "lobby")("root")
    assert (r.status_code, r.json()["details"].get("reason")) == (403, "place_kept"), r.text
    assert _off(w, "root", "light.lobby") == 403


def _denied_only(w, user: str, *permissions: str, sensitive: tuple[str, ...] = ()) -> None:
    """A manager of everything who may not do this one thing in building A."""
    c = w["c"]
    r = c.post(f"{API}/access/roles", json={"name": f"איסור {user}", "permissions": list(permissions), "sensitive": list(sensitive)})
    assert r.status_code in (200, 201), r.text
    bind(c, w["settings"], user, "site_admin", "installation", "*")
    with w["app"].state.db.connection() as conn:
        conn.execute("INSERT INTO bindings(id, subject_kind, subject_id, role_id, scope_type, scope_id, effect, permission_revision, assigned_by, created_at) "
                     "VALUES (?, 'user', ?, ?, 'building', ?, 'deny', 1, 'test', '2026-01-01T00:00:00Z')", (f"deny-{user}", f"dev-{user}", r.json()["id"], w["A"]))


@pytest.mark.parametrize("permission", ["alarm.disarm", "media.control", "water.view", "door.unlock"])
def test_a_deny_that_is_not_about_the_device_holds_nothing_back(w, permission):
    sensitive = permission in ("alarm.disarm", "door.unlock")
    _denied_only(w, "guard", *(() if sensitive else (permission,)), sensitive=(permission,) if sensitive else ())
    mark = _placed(w, "a", "light.office")
    assert _mark(w, "guard", "b2", "light.office").status_code == 201
    r = w["c"].delete(f"{API}/map-anchors/{mark}", headers=as_user("guard"))
    assert r.status_code == 204, r.text
    zone = _zone(w, "b")
    r = _link(w, zone, "garden")("guard")
    assert r.status_code == 200, r.text


def test_the_same_deny_holds_the_device_it_is_about(w):
    """The lobby has an alarm panel: its area does not leave the building by who may not disarm there."""
    _denied_only(w, "guard", sensitive=("alarm.disarm",))
    r = _link(w, _zone(w, "b"), "lobby")("guard")
    assert r.status_code == 403 and r.json()["details"]["reason"] == "place_kept", r.text


@pytest.mark.parametrize("mode", ["map", "area"])
def test_one_more_mark_where_he_has_one_already(w, mode):
    r = w["c"].put(f"{API}/home/area-rule", json={"mode": mode})
    assert r.status_code == 200, r.text
    _placed(w, "b", "light.lobby")
    r = _mark(w, "near", "b2", "light.lobby")
    assert r.status_code == 201, r.text


def test_a_refused_version_leaves_no_picture(w):
    c = w["c"]
    old = c.get(f"{API}/floors/{w['a']}/map").json()["plan"]["id"]
    assets = c.get(f"{API}/floors/{w['a']}/plan-assets").json()
    new = c.post(f"{API}/floors/{w['a']}/plan-versions", json={"asset_id": (assets.get("assets") or assets.get("items"))[0]["id"]}).json()["id"]
    assert c.post(f"{API}/plan-versions/{new}/publish").status_code == 200
    _wired(w, "a")
    rev = next(v["revision"] for v in c.get(f"{API}/floors/{w['a']}/plan-versions").json()["versions"] if v["id"] == old)
    files = lambda: sorted(p.name for p in Path(w["settings"].data_dir).rglob("version-*.png"))  # noqa: E731
    before = files()
    assert before and c.post(f"{API}/plan-versions/{old}/rollback", json={"revision": rev}, headers=as_user("near")).status_code == 403
    assert files() == before


def test_a_refusal_is_audited_with_the_device_and_leaves_nothing_else(w):
    zone = _zone(w, "a2")
    assert _link(w, zone, "lobby")("near").status_code == 403
    with w["app"].state.db.connection() as conn:
        assert conn.execute("SELECT ha_area_id FROM spatial_zones WHERE id = ?", (zone["id"],)).fetchone()[0] is None
        row = conn.execute("SELECT decision, reason, details_json FROM audit_log ORDER BY rowid DESC LIMIT 1").fetchone()
        assert (row["decision"], row["reason"]) == ("denied", "place_kept")
        named = json.loads(row["details_json"])["entity_id"]
        assert conn.execute("SELECT area_id FROM ha_entities WHERE entity_id = ?", (named,)).fetchone()[0] == "lobby"
        assert conn.execute("SELECT COUNT(*) FROM audit_log WHERE action = 'zone.area_links' AND decision = 'allowed'").fetchone()[0] == 0


# the writes that change where a device, an area or a floor stands: each is made between a guard and its check. "file:name" = in this router only
WRITERS = frozenset({"insert_anchor", "end_anchor", "end_floor_anchors", "soft_delete_floor", "soft_delete_building", "set_zone_area", "put_floor_link", "delete_floor_link",
                     "include_area", "exclude_area", "delete_area_link", "put_area_building", "delete_area_building", "zones_store.delete_zone", "delete_auto_zones_except",
                     "apply_conversion", "unshare", "shared_spaces.add_member", "shared_spaces.remove_member", "set_entity_area", "copy_published", "publish_version",
                     "commit_shared_publish", "structure.remove_floor", "fm.apply", "zones_store.patch_zone", "archive_version", "geometry_store.publish",
                     "plan_geometry.py:store.publish", "plan_geometry.py:store.rollback"})
GUARDS = {"PlaceGuard", "RemapGuard", "_remap_guard"}


def test_every_route_that_moves_something_asks():
    bare, met = [], set()
    root = Path(ha_client.__file__).parents[1] / "routers"
    for path in sorted(root.rglob("*.py")):
        for fn in ast.walk(ast.parse(path.read_text(encoding="utf-8"))):
            if not isinstance(fn, (ast.FunctionDef, ast.AsyncFunctionDef)) or fn.name == "_write_rows":  # its caller holds the guard (home_mapping.apply_mapping)
                continue
            lines: dict[str, list[int]] = {}
            for n in ast.walk(fn):
                if isinstance(n, ast.Call):
                    full = ast.unparse(n.func)
                    for name in {full, full.rsplit(".", 1)[-1], f"{path.name}:{full}"}:
                        lines.setdefault(name, []).append(n.lineno)
            writes = {name: at for name, at in lines.items() if name in WRITERS}
            met |= writes.keys()
            if not writes:
                continue
            first, last = min(min(at) for at in writes.values()), max(max(at) for at in writes.values())
            opened = [at for name in GUARDS for at in lines.get(name, [])]
            held = opened and min(opened) < first and max(lines.get("check", [0])) > last
            asked = min(lines.get("would_free", [10**9])) <= first  # the write itself is made elsewhere
            if not held and not asked:
                bare.append(f"{path.name}: {fn.name} ({', '.join(sorted(writes))})")
    assert bare == []
    assert WRITERS - met == set(), "a write of the list that no route makes: rename it here too"
