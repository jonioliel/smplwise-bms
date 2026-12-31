"""PLACES-TREE-READER-2870: the tree of places, the platform links of floors and the places of the event search follow one reader.

The rule is the one of every floor route: a place is listed when the person may read it, whatever role he holds and wherever the role was
given. Whoever has no narrowing reads the whole tree, and an administrator loses nothing."""
from __future__ import annotations

from typing import Any

import pytest
from conftest import as_user, bind

API = "/api/v1"
ROLES = ("viewer", "operator", "site_admin")


def _world(client, settings) -> dict[str, str]:
    """One site; building A with floors A1 and A2, building B with floor B1; a platform floor, an area, a room and a camera on each floor."""
    from smplwise.db import Database, now_iso

    w = {"site": client.post(f"{API}/sites", json={"name": "Site"}).json()["id"]}
    for b in ("A", "B"):
        w[b] = client.post(f"{API}/sites/{w['site']}/buildings", json={"name": f"Building {b}"}).json()["id"]
    for f, level in (("A1", 1), ("A2", 2), ("B1", 1)):
        w[f] = client.post(f"{API}/buildings/{w[f[0]]}/floors", json={"name": f"Floor {f}", "level": level}).json()["id"]
    now = now_iso()
    with Database(settings.db_path).connection() as conn:
        conn.execute("INSERT INTO recorders(id, name, last_seen_at, created_at) VALUES ('rec', 'Recorder', ?, ?)", (now, now))
        for i, f in enumerate(("A1", "A2", "B1")):
            conn.execute("INSERT INTO cameras(id, recorder_id, channel, name_source, created_at, updated_at) VALUES (?, 'rec', ?, 'Camera', ?, ?)", (f"cam-{f}", 40 + i, now, now))
            conn.execute("INSERT INTO plan_assets(id, floor_id, original_name, mime, sha256, bytes, page_count, storage_path, created_at) VALUES (?, ?, 'p.png', 'image/png', 'x', 1, 1, 'x', ?)",
                         (f"asset-{f}", w[f], now))
            conn.execute("INSERT INTO plan_versions(id, floor_id, asset_id, width_px, height_px, image_path, status, created_at, published_at) VALUES (?, ?, ?, 100, 100, 'x', 'published', ?, ?)",
                         (f"plan-{f}", w[f], f"asset-{f}", now, now))
            conn.execute("INSERT INTO map_anchors(id, floor_id, plan_version_id, resource_type, resource_id, x, y, layer_id, effective_from, updated_at) "
                         "VALUES (?, ?, ?, 'camera', ?, 0.3, 0.2, 'cameras', ?, ?)", (f"at-{f}", w[f], f"plan-{f}", f"cam-{f}", now, now))
            conn.execute("INSERT INTO home_floor_links(ha_floor_id, floor_id, updated_at) VALUES (?, ?, ?)", (f"p-{f}", w[f], now))
            conn.execute("INSERT INTO home_area_links(area_id, floor_id, updated_at) VALUES (?, ?, ?)", (f"area-{f}", w[f], now))
            conn.execute("INSERT INTO spatial_zones(id, floor_id, name, kind, polygon_json, revision, created_at, updated_at) VALUES (?, ?, ?, 'room', ?, 1, ?, ?)",
                         (f"z-{f}", w[f], f"Room {f}", '[{"x":0.1,"y":0.1},{"x":0.4,"y":0.1},{"x":0.4,"y":0.4}]', now, now))
        conn.execute("INSERT INTO home_area_links(area_id, floor_id, updated_at) VALUES ('area-none', NULL, ?)", (now,))
        for b in ("A", "B"):
            conn.execute("INSERT INTO home_area_buildings(area_id, building_id, updated_at) VALUES (?, ?, ?)", (f"yard-{b}", w[b], now))
    return w


def _narrow(client, user: str, role: str, scope: str, scope_id: str) -> str:
    r = client.post(f"{API}/access/bindings", json={"subject_kind": "user", "subject_id": f"dev-{user}", "role_id": role, "scope_type": scope, "scope_id": scope_id, "effect": "deny"})
    assert r.status_code == 201, r.text
    return r.json()["id"]


def _get(client, path: str, user: str | None = None) -> Any:
    r = client.get(f"{API}{path}", headers=as_user(user) if user else {})
    assert r.status_code == 200, r.text
    return r.json()


def _without(sites: list[dict], *ids: str) -> list[dict]:
    """The whole tree less the named buildings and floors."""
    return [{**s, "buildings": [{**b, "floors": [f for f in b["floors"] if f["id"] not in ids]} for b in s["buildings"] if b["id"] not in ids]} for s in sites]


def _place_names(facets: dict) -> set[str]:
    out: set[str] = set()

    def walk(v: Any) -> None:
        if isinstance(v, dict):
            for x in v.values():
                walk(x)
        elif isinstance(v, list):
            for x in v:
                walk(x)
        elif isinstance(v, str) and v.startswith(("Building ", "Floor ", "Room ")):
            out.add(v)

    walk(facets)
    return out


NAMES = {f"{k} {f}" for k in ("Floor", "Room") for f in ("A1", "A2", "B1")}


@pytest.mark.parametrize("held", ["installation", "site"])
@pytest.mark.parametrize("role", ROLES)
def test_the_whole_tree_for_whoever_reads_every_floor(client, settings, role, held):
    w = _world(client, settings)
    bind(client, settings, "whole", role, held, "*" if held == "installation" else w["site"])
    everything = _get(client, "/sites")["sites"]
    assert [(b["id"], [f["id"] for f in b["floors"]]) for b in everything[0]["buildings"]] == [(w["A"], [w["A2"], w["A1"]]), (w["B"], [w["B1"]])]
    assert _get(client, "/sites", "whole")["sites"] == everything
    assert _get(client, "/home-links", "whole") == _get(client, "/home-links")
    if role != "viewer":  # a viewer has no event search
        assert NAMES <= _place_names(_get(client, "/events/facets", "whole"))


def _part(client, settings, role: str, held: str, place: str) -> tuple[dict[str, str], str]:
    """A person who holds `role` on everything (or on the site) but on `place`; the world and the floor he does not read."""
    w = _world(client, settings)
    bind(client, settings, "part", role, held, "*" if held == "installation" else w["site"])
    _narrow(client, "part", role, "floor" if place == "A2" else "building", w[place])
    return w, "A2" if place == "A2" else "B1"


part_of_the_place = pytest.mark.parametrize(("role", "held", "place"), [(r, h, p) for r in ROLES for h in ("installation", "site") for p in ("A2", "B")])


@part_of_the_place
def test_the_places_listed_are_the_places_that_open(client, settings, role, held, place):
    w, _floor = _part(client, settings, role, held, place)
    mine = _get(client, "/sites", "part")["sites"]
    assert mine == _without(_get(client, "/sites")["sites"], w[place])
    listed = {f["id"] for s in mine for b in s["buildings"] for f in b["floors"]}
    for f in ("A1", "A2", "B1"):  # the tree says what the floor itself says
        assert (client.get(f"{API}/floors/{w[f]}", headers=as_user("part")).status_code == 200) == (w[f] in listed), f


@part_of_the_place
def test_the_platform_links_are_of_the_places_listed(client, settings, role, held, place):
    w, floor = _part(client, settings, role, held, place)
    links, everything = _get(client, "/home-links", "part"), _get(client, "/home-links")
    assert len(everything["floors"]) == 3 and len(everything["areas"]) == 4 and len(everything["buildings"]) == 2
    assert links["floors"] == [x for x in everything["floors"] if x["floor_id"] != w[floor]]
    assert links["areas"] == [x for x in everything["areas"] if x["floor_id"] != w[floor]]  # an area of no floor stays
    assert links["buildings"] == [x for x in everything["buildings"] if x["building_id"] != w[place]]


@part_of_the_place
def test_the_places_of_the_event_search_are_the_places_listed(client, settings, role, held, place):
    _w, floor = _part(client, settings, role, held, place)
    if role == "viewer":  # no event search at all
        assert client.get(f"{API}/events/facets", headers=as_user("part")).status_code == 403
        return
    names = _place_names(_get(client, "/events/facets", "part"))
    assert names & NAMES == {n for n in NAMES if not n.endswith(floor)}
    assert "Building A" in names and ("Building B" in names) == (place != "B")


def test_a_floor_given_inside_a_building_brings_its_building(client, settings):
    """The parents of one floor are named, their other floors are not."""
    w = _world(client, settings)
    bind(client, settings, "one", "operator", "floor", w["A2"])
    assert _get(client, "/sites", "one")["sites"] == _without(_get(client, "/sites")["sites"], w["A1"], w["B"])
    assert [x["floor_id"] for x in _get(client, "/home-links", "one")["floors"]] == [w["A2"]]


def test_an_administrator_and_a_narrowed_administrator(client, settings):
    """The first loses nothing. The second reads the rest of the tree, works on, and is whole again when the other one ends it."""
    w = _world(client, settings)
    bind(client, settings, "second", "system_admin", "installation", "*")
    whole = {p: _get(client, p) for p in ("/sites", "/home-links")}
    assert whole["/sites"]["can_create_site"] is True
    assert {p: _get(client, p, "second") for p in whole} == whole

    bid = _narrow(client, "second", "system_admin", "floor", w["A2"])
    mine = _get(client, "/sites", "second")
    assert mine["sites"] == _without(whole["/sites"]["sites"], w["A2"]) and mine["can_create_site"] is True
    assert [x["floor_id"] for x in _get(client, "/home-links", "second")["floors"]] == [w["A1"], w["B1"]]
    for path in ("/identity/users", "/access/roles", "/access/groups", "/access/bindings", "/settings"):  # what his screens open with
        assert client.get(f"{API}{path}", headers=as_user("second")).status_code == 200, path
    assert client.post(f"{API}/sites", headers=as_user("second"), json={"name": "Another"}).status_code == 201

    assert _get(client, "/home-links") == whole["/home-links"] and whole["/sites"]["sites"][0] in _get(client, "/sites")["sites"]  # nothing changed for the first
    assert client.delete(f"{API}/access/bindings/{bid}").status_code == 200
    assert _get(client, "/sites", "second") == _get(client, "/sites")
    assert _get(client, "/home-links", "second") == whole["/home-links"]


def test_the_rights_are_read_once_however_many_floors(client, settings, monkeypatch):
    """The cost of the answer: one reading of the person's roles, not one for each place."""
    from smplwise import rbac

    w = _world(client, settings)
    bind(client, settings, "whole", "viewer", "installation", "*")
    bind(client, settings, "part", "viewer", "site", w["site"])
    real, reads = rbac._active_bindings, []
    monkeypatch.setattr(rbac, "_active_bindings", lambda *a, **k: reads.append(1) or real(*a, **k))

    def cost(path: str, user: str) -> int:
        reads.clear()
        _get(client, path, user)
        return len(reads)

    before = {(p, u): cost(p, u) for p in ("/sites", "/home-links") for u in ("whole", "part")}
    from smplwise.db import Database, now_iso

    for i in range(12):
        fid = client.post(f"{API}/buildings/{w['B']}/floors", json={"name": f"More {i}", "level": 10 + i}).json()["id"]
        with Database(settings.db_path).connection() as conn:
            conn.execute("INSERT INTO home_floor_links(ha_floor_id, floor_id, updated_at) VALUES (?, ?, ?)", (f"p-more-{i}", fid, now_iso()))
    assert {(p, u): cost(p, u) for p, u in before} == before
