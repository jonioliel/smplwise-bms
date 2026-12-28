"""AREA-RULE-DOORS-2830: opening a door or a lock that is marked on an allowed floor while its area is denied: as in 2.82, until a setting says otherwise.
Fakes only: nothing leaves the process."""
from __future__ import annotations

import json

import pytest
from conftest import as_user, bind
from insight215_fixtures import entity
from test_area_rule_2830 import API, two  # noqa: F401 - fixture
from test_devices import bulk_app, dev_app  # noqa: F401 - fixtures
from test_place_deny_2830 import _deny, _do, _place, _role
from test_wiskey_door_path import ENTRY

from smplwise.db import now_iso
from smplwise.rbac import Principal
from smplwise.services import area_rule_notice, backup, building_scope, door_authority, ha_scope, revocation

EVERY = ("whole", "site", "both", "floor")


@pytest.fixture()
def doors(two):  # noqa: F811
    """`two`, where everybody also holds the keys the way he holds the rest: an ordinary lock, a gate that is a cover, and the door of an intercom
    station, all of them of building A by their area and marked on the floor of building B."""
    c, s, ids = two["c"], two["s"], two["ids"]
    with two["app"].state.db.connection() as conn:
        entity(conn, "cover.gate", "cover.gate", area="lobby", state="closed")
        entity(conn, "lock.gatehouse", "lock.gatehouse", area="lobby", state="locked")
        conn.execute("UPDATE ha_entities SET device_class = 'gate' WHERE entity_id = 'cover.gate'")
        conn.execute("UPDATE ha_entities SET platform = 'hikvision_intercom', config_entry_id = ? WHERE entity_id = 'lock.gatehouse'", (ENTRY,))
        conn.execute("INSERT INTO intercom_door_map(entity_id, config_entry_id, physical_index, source, mapped_at) VALUES ('lock.gatehouse', ?, 1, 'manual', ?)",
                     (ENTRY, now_iso()))
    _place(c, ids["fB"], "cover.gate", "lock.gatehouse")
    keys = _role(c, "פתיחה", "devices.read", sensitive=("door.unlock",))
    for user, scope in (("whole", ("installation", "*")), ("site", ("site", two["site"])), ("both", ("building", ids["B"])), ("floor", ("floor", ids["fB"]))):
        bind(c, s, user, keys, *scope)
        _deny(two["app"], user, keys, ("building", ids["A"]))
    return two


def _set(c, mode: str, headers: dict | None = None):
    return c.put(f"{API}/home/area-rule-doors", json={"mode": mode}, headers=headers or {})


def _station(w, user: str, source: str = "dev", **how) -> bool:
    """The rule behind every way to an intercom door: the station's page, the tile (`entity_id`), a call, the app."""
    with w["app"].state.db.connection() as conn:
        return door_authority.check(conn, Principal(f"dev-{user}", user, user, source), ENTRY, 1, dev_mode=True, **how).allowed


def _opens(w, user: str) -> dict[str, bool]:
    c = w["c"]
    lock, gate = _do(c, user, "lock.front", "lock.unlock"), _do(c, user, "cover.gate", "cover.open_cover")
    assert {lock.status_code, gate.status_code} <= {202, 403}, (lock.text, gate.text)
    station = {_station(w, user), _station(w, user, entity_id="lock.gatehouse"), _station(w, user, "remote"), _station(w, user, "ingress")}
    assert len(station) == 1, "every way gives one answer"
    return {"lock": lock.status_code == 202, "gate": gate.status_code == 202, "station": station.pop()}


ALL, NONE = dict.fromkeys(("lock", "gate", "station"), True), dict.fromkeys(("lock", "gate", "station"), False)
AS_2820 = {"whole": NONE, **dict.fromkeys(("site", "both", "floor"), {"lock": True, "gate": True, "station": False})}


def test_a_door_opens_as_in_2820_until_the_setting_says_otherwise(doors):
    c = doors["c"]
    assert {u: _opens(doors, u) for u in EVERY} == AS_2820
    assert _set(c, "map").json() == {"mode": "map"}
    assert {u: _opens(doors, u) for u in EVERY} == dict.fromkeys(EVERY, ALL)
    assert _set(c, "area").status_code == 200
    assert {u: _opens(doors, u) for u in EVERY} == AS_2820


@pytest.mark.parametrize(("path", "body"), [("multi-building", {"enabled": False}), ("building-reach", {"mode": "map"})])
def test_nothing_is_closed_that_the_mapping_did_not_close(doors, path, body):
    assert doors["c"].put(f"{API}/home/{path}", json=body).status_code == 200
    assert {u: _opens(doors, u) for u in EVERY} == dict.fromkeys(EVERY, ALL)


def test_with_the_area_rule_the_area_decides_about_doors_too(doors):
    c = doors["c"]
    assert _set(c, "map").status_code == 200 and c.put(f"{API}/home/area-rule", json={"mode": "area"}).status_code == 200
    assert {u: _opens(doors, u) for u in EVERY} == dict.fromkeys(EVERY, NONE)


def test_everything_but_opening_follows_the_mark(doors):
    c, h = doors["c"], as_user("whole")
    for eid in ("lock.front", "cover.gate", "lock.gatehouse"):
        assert c.get(f"{API}/ha/entities/{eid}", headers=h).status_code == 200, eid
    seen = c.get(f"{API}/ha/entities/lock.front", headers=h).json()
    assert seen["unlock_reason"] == "no_permission" and not next(a for a in seen["actions"] if a["id"] == "lock.unlock")["granted"]
    assert _do(c, "whole", "light.lobby").status_code == 202 and _do(c, "whole", "lock.front", "lock.lock").status_code == 202, "locking opens nothing"
    with doors["app"].state.db.connection() as conn:
        entity(conn, "cover.shade", "cover.shade", area="lobby", state="closed")
        conn.execute("UPDATE ha_entities SET device_class = 'shade' WHERE entity_id = 'cover.shade'")
    _place(c, doors["ids"]["fB"], "cover.shade")
    assert _do(c, "whole", "cover.shade", "cover.open_cover").status_code == 202, "a shade is no door"


PASSAGES = {"cover.barrier": "cover.open_cover", "switch.gate": "switch.turn_on", "button.gate": "button.press"}


def test_what_is_marked_as_a_door_is_a_door_whatever_it_says_it_is(doors):
    """A gate that does not say so, a relay and a button on the door layer of the map: as in 2.82 until the setting says otherwise. A cover goes to
    that layer by itself; the same relay on another layer is an ordinary switch."""
    c, app, floor = doors["c"], doors["app"], doors["ids"]["fB"]
    with app.state.db.connection() as conn:
        for eid in (*PASSAGES, "switch.pump"):
            entity(conn, eid, eid, area="lobby", state="closed" if eid.startswith("cover") else "off")
    _place(c, floor, "cover.barrier", "switch.pump")
    for eid in ("switch.gate", "button.gate"):
        r = c.post(f"{API}/floors/{floor}/anchors", json={"resource_type": "ha_entity", "resource_id": eid, "x": 0.3, "y": 0.3, "layer_id": "doors"})
        assert r.status_code == 201, r.text
    with app.state.db.connection(mode="read") as conn:
        layer = dict(conn.execute("SELECT resource_id, layer_id FROM map_anchors WHERE effective_to IS NULL").fetchall())
    assert {layer[e] for e in PASSAGES} == {"doors"} and layer["switch.pump"] != "doors"

    def opened(user: str) -> dict[str, int]:
        return {e: _do(c, user, e, action).status_code for e, action in PASSAGES.items()}

    assert opened("whole") == dict.fromkeys(PASSAGES, 403)
    assert opened("site") == opened("floor") == dict.fromkeys(PASSAGES, 202)
    assert _do(c, "whole", "switch.pump", "switch.turn_on").status_code == 202
    assert c.get(f"{API}/ha/entities/cover.barrier", headers=as_user("whole")).status_code == 200, "seeing it follows the mark"
    with app.state.db.connection() as conn:
        now = area_rule_notice.opened(conn, dev_mode=True)
        mine = {(p, e) for _who, p, e in now if _who == "dev-whole"}
        assert ("ha.entity.control", "switch.pump") in mine and not {e for p, e in mine if p == "ha.entity.control"} & {*PASSAGES}
        assert {e for _w, _p, e in area_rule_notice.kept(conn, now, dev_mode=True)} >= {*PASSAGES}
    assert _set(c, "map").status_code == 200
    assert opened("whole") == dict.fromkeys(PASSAGES, 202)


def test_a_wall_account_opens_nothing_and_a_person_without_a_deny_everything(doors):
    c, s = doors["c"], doors["s"]
    keys = _role(c, "פתיחה 2", "devices.read", sensitive=("door.unlock",))
    for role in ("site_admin", keys):
        bind(c, s, "easy", role, "installation", "*")
    bind(c, s, "wall", keys, "installation", "*")
    bind(c, s, "wall", "kiosk", "installation", "*")
    for mode in ("area", "map"):
        assert _set(c, mode).status_code == 200
        assert _opens(doors, "easy") == ALL and not _station(doors, "wall"), mode


def test_the_setting_is_an_administrators_and_audited_and_open_screens_follow(doors):
    app, c = doors["app"], doors["c"]
    assert _set(c, "map", as_user("whole")).status_code == 403 and _set(c, "anything").status_code == 422
    assert c.get(f"{API}/sites/{doors['site']}/mapping").json()["area_rule_doors"] == "area"
    gen = revocation.generation("dev-whole")
    assert _set(c, "map").status_code == 200
    assert revocation.generation("dev-whole") > gen
    assert c.get(f"{API}/sites/{doors['site']}/mapping").json()["area_rule_doors"] == "map"
    with app.state.db.connection() as conn:
        row = conn.execute("SELECT details_json FROM audit_log WHERE action = 'security.area_rule_doors' ORDER BY rowid DESC LIMIT 1").fetchone()
        assert json.loads(row[0]) == {"mode": "map", "was": "area", "multi_building": True}
    assert building_scope.DOORS_RULE_KEY in backup.SETTINGS_KEEP


def test_an_administrator_with_a_denied_place_does_not_open_it_to_himself(doors):
    c, s = doors["c"], doors["s"]
    bind(c, s, "root", "system_admin", "installation", "*")
    _deny(doors["app"], "root", "system_admin", ("building", doors["ids"]["A"]))
    r = _set(c, "map", as_user("root"))
    assert (r.status_code, building_scope.DOORS_RULES[0]) == (403, "area"), r.text
    with doors["app"].state.db.connection(mode="read") as conn:
        assert building_scope.doors_rule(conn) == "area" and not ha_scope.entity_allowed(conn, Principal("dev-root", "root", "root", "dev"), "lock.front", "door.unlock")
