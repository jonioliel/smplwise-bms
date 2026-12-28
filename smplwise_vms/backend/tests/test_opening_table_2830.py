"""AREA-RULE-DOORS-2830: the table of opening. Every way to open - a lock, a gate, the door of a station from its tile and from its page, the rule as a
remote sign-in and as Home Assistant ask it - for everybody who holds the permission in another way, against the answers that were recorded on 2.82.0
(ca6a901159, by this very file). An upgrade changes no answer here; whoever changes one on purpose changes the table with it.
Fakes only: nothing leaves the process."""
from __future__ import annotations

import pytest
from conftest import as_user, bind
from insight215_fixtures import entity
from test_building_scope_control_2351 import _site
from test_building_scope_single_2351 import _multi_on
from test_devices import bulk_app, dev_app  # noqa: F401 - fixtures
from test_place_deny_2830 import _deny, _do, _place, _role
from test_wiskey_door_path import ENTRY, _clean, custom_role, env, map_all, tile, world  # noqa: F401 - fixtures

from smplwise.db import now_iso
from smplwise.rbac import Principal
from smplwise.services import door_authority

API = "/api/v1"
MODES = {"mapping": (), "no mapping": (("multi-building", {"enabled": False}),), "map only": (("building-reach", {"mode": "map"}),)}
# the keys on the whole installation, on the site, on the building and on the floor of the mark; the ready-made role of doors, alone and beside the
# keys; a wall display with the keys. `wall` has no denied place; everybody else has the place of the area denied
PEOPLE = ("installation", "site", "building", "floor", "opener", "opener with keys", "wall")
DEVICES, STATION = ("lock", "gate"), ("tile", "page", "ingress", "remote")


def _of(ways: tuple[str, ...], *who: str) -> dict[str, dict[str, bool]]:
    return {p: dict.fromkeys(ways, p in who) for p in PEOPLE}


KEYS = ("installation", "site", "building", "floor", "opener with keys")
DEVICES_2820 = {"mapping": _of(DEVICES, "site", "building", "floor", "wall"), "no mapping": _of(DEVICES, *KEYS, "wall"), "map only": _of(DEVICES, *KEYS, "wall")}
STATION_2820 = {"mapping": _of(STATION, "opener"), "no mapping": _of(STATION, *KEYS, "opener"), "map only": _of(STATION, *KEYS, "opener")}


def _people(app, c, s, keys: str, site: str, ids: dict[str, str], deny: str) -> None:
    where = ("building", ids["A"]) if deny == "building" else ("floor", ids["fA"])
    for user, scope in (("installation", ("installation", "*")), ("site", ("site", site)), ("building", ("building", ids["B"])), ("floor", ("floor", ids["fB"])),
                        ("opener with keys", ("installation", "*"))):
        bind(c, s, user, keys, *scope)
        _deny(app, user, keys, where)
    for user in ("opener", "opener with keys"):
        bind(c, s, user, "door_opener", "installation", "*")
    _deny(app, "opener", "door_opener", where)
    for role in (keys, "kiosk"):
        bind(c, s, "wall", role, "installation", "*")


def _set(c, mode: str) -> None:
    for path, body in MODES[mode]:
        r = c.put(f"{API}/home/{path}", json=body)
        assert r.status_code == 200, r.text


def _opened(r, sent: int, yes: int = 202) -> bool:
    """The answer, and that something was sent exactly when it says yes."""
    assert r.status_code in (yes, 403) and sent == (1 if r.status_code == yes else 0), (r.status_code, sent, r.text)
    return r.status_code == yes


@pytest.mark.parametrize("deny", ["building", "floor"])
@pytest.mark.parametrize("mode", MODES)
def test_a_lock_and_a_gate_open_for_whom_they_did(bulk_app, mode, deny):  # noqa: F811
    app, s, c, fake = bulk_app
    ids = _site(c, app)
    _multi_on(c)
    with app.state.db.connection() as conn:
        site = conn.execute("SELECT site_id FROM buildings WHERE id = ?", (ids["A"],)).fetchone()[0]
        entity(conn, "cover.gate", "cover.gate", area="lobby", state="closed")
        conn.execute("UPDATE ha_entities SET device_class = 'gate' WHERE entity_id = 'cover.gate'")
    _place(c, ids["fB"], "lock.front", "cover.gate")  # of A by the area, marked on the floor of B
    _people(app, c, s, _role(c, "keys", "devices.read", sensitive=("door.unlock", "ha.entity.control")), site, ids, deny)
    _set(c, mode)
    got: dict[str, dict[str, bool]] = {}
    for user in PEOPLE:
        got[user] = {}
        for way, eid, action in (("lock", "lock.front", "lock.unlock"), ("gate", "cover.gate", "cover.open_cover")):
            n = len(fake.calls)
            r = _do(c, user, eid, action)
            got[user][way] = _opened(r, len(fake.calls) - n)
    assert got == DEVICES_2820[mode]


@pytest.mark.parametrize("deny", ["building", "floor"])
@pytest.mark.parametrize("mode", MODES)
def test_the_door_of_a_station_opens_for_whom_it_did(world, mode, deny):  # noqa: F811
    app, c, db, s, sent = world["app"], world["c"], world["db"], world["settings"], world["feed"].sent
    map_all(c)
    site = c.post(f"{API}/sites", json={"name": "s"}).json()["id"]
    ids = {}
    for k in "AB":
        ids[k] = c.post(f"{API}/sites/{site}/buildings", json={"name": k}).json()["id"]
        ids["f" + k] = c.post(f"{API}/buildings/{ids[k]}/floors", json={"name": "0", "level": 0}).json()["id"]
    with db.connection() as conn:
        conn.execute("INSERT INTO ha_areas(area_id, name, updated_at) VALUES ('hall', 'hall', ?)", (now_iso(),))
        conn.execute("UPDATE ha_entities SET area_id = 'hall', area_name = 'hall' WHERE entity_id = 'lock.entrance'")
    r = c.put(f"{API}/floors/{ids['fA']}/home-link", json={"areas": {"hall": "include"}})
    assert r.status_code == 200, r.text
    _place(c, ids["fB"], "lock.entrance")
    assert c.put(f"{API}/home/multi-building/review", json={"mode": "skip"}).status_code == 200
    r = c.put(f"{API}/home/multi-building", json={"enabled": True})
    assert r.status_code == 200, r.text
    _people(app, c, s, custom_role(c, "keys", ["door.unlock"], ["devices.read", "entity.state.read"]), site, ids, deny)
    _set(c, mode)
    got: dict[str, dict[str, bool]] = {}
    for user in PEOPLE:
        n = len(sent)
        r = tile(c, "lock.entrance", user)
        by_tile, n = _opened(r, len(sent) - n), len(sent)
        r = c.post(f"{API}/intercom/stations/{ENTRY}/release", json=env(confirmed=True), headers=as_user(user))
        got[user] = {"tile": by_tile, "page": _opened(r, len(sent) - n, 200)}
        with db.connection(mode="read") as conn:
            for source in ("ingress", "remote"):
                got[user][source] = door_authority.check(conn, Principal(f"dev-{user}", user, user, source), ENTRY, 1, dev_mode=True).allowed
    assert got == STATION_2820[mode]
