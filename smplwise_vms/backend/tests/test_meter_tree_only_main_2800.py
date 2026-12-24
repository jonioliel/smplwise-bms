"""METER-TREE-ONLY-MAIN-2800 (docs/changes/METER-TREE-ONLY-MAIN-2800.md): "the only main meter of the building" is proposed only where it can be
true. A board that was marked as main by mistake is not proposed as the meter that feeds the whole building.

The buildings here are invented."""
from __future__ import annotations

import sqlite3

import pytest
from meter_control_world import API, TREE, World
from test_meters_easy_connect_2780 import w  # noqa: F401 - the fixture

from smplwise.services import energy_store
from smplwise.services import meter_tree as mt

HOURS = range(0, 24)


def meter(mid: str, name: str | None = None, main: bool = False) -> dict:
    return {"id": mid, "display_name": name or mid, "is_main": int(main)}


def tree(feeds: dict[str, str | None]) -> mt.Tree:
    out = mt.Tree(1, dict(feeds))
    for m, p in feeds.items():
        if p is not None:
            out.children.setdefault(p, []).append(m)
    return out


def at(building: str) -> dict:
    return {"floor_id": f"{building}-1", "building_id": building, "unit_id": None, "unit_kind": None}


def flat(kwh_by_meter: dict[str, float], hours=HOURS) -> dict[str, dict[int, int]]:
    """Every meter measured the same in each hour."""
    return {m: {h * 3600: round(v * 1000) for h in hours} for m, v in kwh_by_meter.items()}


def offered(rows, feeds=None, places=None, wh=None) -> dict[str, tuple[str, str]]:
    asked = (lambda ids: {i: (wh or {}).get(i, {}) for i in ids}) if wh is not None else None
    return mt.suggest(rows, places or {}, tree(feeds or {}), asked)


FLOOR = [meter(f"floor {n}") for n in range(1, 7)]
CHILLER = meter("chiller", "לוח מיזוג גג", main=True)
SUPPLY = [meter("supply a", "הזנה א"), meter("supply b", "הזנה ב")]


# ---------------------------------------------------------------- the tree a person already began

def test_a_board_marked_as_main_is_not_proposed_when_other_meters_stand_at_the_top():
    assert offered([CHILLER, *SUPPLY, *FLOOR], {"supply a": None, "supply b": None}) == {}


def test_one_other_meter_at_the_top_is_enough_and_so_is_one_that_only_feeds():
    assert offered([CHILLER, *SUPPLY, *FLOOR], {"supply a": None}) == {}
    # nobody said what feeds `supply a`, but it feeds another meter
    assert offered([CHILLER, *SUPPLY, *FLOOR], {"floor 1": "supply a"}) == {}


def test_a_main_meter_that_another_meter_feeds_is_not_the_top_of_the_building():
    assert offered([CHILLER, *SUPPLY, *FLOOR], {"chiller": "supply a"}) == {}


def test_an_ordinary_building_keeps_its_proposal():
    everyone = {m["id"]: ("chiller", "only_main") for m in FLOOR}
    assert offered([CHILLER, *FLOOR]) == everyone
    assert offered([CHILLER, *FLOOR], {"chiller": None}) == everyone, "the main meter itself at the top is no other meter"
    placed = {"chiller": None, "floor 1": "chiller", "floor 2": "floor 1"}
    assert offered([CHILLER, *FLOOR], placed) == {m["id"]: ("chiller", "only_main") for m in FLOOR[2:]}, "a board under it is not at the top"


def test_the_top_of_another_building_says_nothing_about_this_one():
    places = {"chiller": at("a"), "supply a": at("b"), "floor 1": at("a"), "floor 2": at("b"), "floor 3": None}
    got = offered([CHILLER, *SUPPLY[:1], *FLOOR[:3]], {"supply a": None}, places)
    assert got == {"floor 1": ("chiller", "only_main")}, "in the other building, and where the building is not known, nothing is proposed"


def test_the_main_meter_of_one_building_is_not_proposed_in_another():
    places = {"chiller": at("a"), "floor 1": at("a"), "floor 2": at("b"), "floor 3": None}
    assert offered([CHILLER, *FLOOR[:3]], {}, places) == {"floor 1": ("chiller", "only_main"), "floor 3": ("chiller", "only_main")}
    del places["chiller"]
    everyone = {m["id"]: ("chiller", "only_main") for m in FLOOR[:3]}
    assert offered([CHILLER, *FLOOR[:3]], {}, places) == everyone, "nobody said where the main meter is"


# ---------------------------------------------------------------- what the meters measured

def test_a_main_meter_that_measures_clearly_less_than_the_others_is_not_proposed():
    assert offered([CHILLER, *FLOOR], wh=flat({"chiller": 20, **{m["id"]: 10 for m in FLOOR}})) == {}


def test_the_meters_that_are_under_it_already_are_counted():
    wh = flat({"chiller": 20, "floor 1": 18, "floor 2": 9})
    assert offered([CHILLER, *FLOOR[1:2]], {}, wh=wh) == {"floor 2": ("chiller", "only_main")}
    assert offered([CHILLER, *FLOOR[:2]], {"chiller": None, "floor 1": "chiller"}, wh=wh) == {}


@pytest.mark.parametrize("name, wh", [
    ("it measures all of them and the lights", flat({"chiller": 66, **{m["id"]: 10 for m in FLOOR}})),
    ("the meters are not read at one moment", flat({"chiller": 57, **{m["id"]: 10 for m in FLOOR}})),
    ("an empty building, hardly anything is measured", flat({"chiller": 0.01, **{m["id"]: 0.005 for m in FLOOR}})),
    ("nobody measured the main meter yet", flat({m["id"]: 10 for m in FLOOR})),
    ("nothing was measured at all", {}),
    ("two hours are not enough to tell", flat({"chiller": 20, **{m["id"]: 10 for m in FLOOR}}, range(0, 2))),
    ("it was connected later: only the hours it was read are compared", {**flat({m["id"]: 10 for m in FLOOR}), **flat({"chiller": 61}, range(18, 24))}),
], ids=lambda x: x if isinstance(x, str) else "")
def test_what_is_not_clear_changes_nothing(name, wh):
    assert offered([CHILLER, *FLOOR], wh=wh) == {m["id"]: ("chiller", "only_main") for m in FLOOR}


def test_what_was_measured_is_not_read_when_nothing_rests_on_it():
    def never(ids):
        raise AssertionError("read for nothing")
    assert mt.suggest([CHILLER, *SUPPLY, *FLOOR], {}, tree({"supply a": None}), never) == {}
    assert mt.suggest(FLOOR, {}, tree({}), never) == {}


# ---------------------------------------------------------------- the page

@pytest.fixture()
def world(w, monkeypatch):  # noqa: F811
    return World(w, monkeypatch)


def says(world: World) -> dict[int, str | None]:
    items = {i["meter_id"]: i["suggestion"] for i in world.get(TREE)["items"]}
    return {n: items[m] for n, m in world.meter.items()}


def test_the_page_stops_proposing_when_the_top_of_the_tree_is_saved(world):
    world.put(1, "לוח מיזוג גג", main=True)
    for n in (2, 3, 4, 5):
        world.put(n)
    assert says(world) == {1: None, 2: "only_main", 3: "only_main", 4: "only_main", 5: "only_main"}
    out = world.tree({2: None, 3: None})
    assert not any(i["suggested_parent_id"] for i in out["items"]), "the answer of the save says so too"
    assert says(world) == dict.fromkeys(range(1, 6))


def test_the_page_proposes_nothing_in_the_other_building(world):
    other = world.c.post(f"{API}/sites/{world.ids['site']}/buildings", json={"name": "מבנה ב"}).json()["id"]
    floor = world.c.post(f"{API}/buildings/{other}/floors", json={"name": "קומה 1", "level": 1}).json()["id"]
    world.put(1, main=True, place={"floor_id": world.ids["floor2"]})
    world.put(2, place={"floor_id": world.ids["floor2"]})
    world.put(3, place={"floor_id": floor})
    assert says(world) == {1: None, 2: "only_main", 3: None}


def test_the_page_stops_proposing_when_the_main_meter_measures_less(world):
    world.put(1, "לוח מיזוג גג", main=True, energy="100.0")
    for n in (2, 3):
        world.put(n, energy="100.0")
    for i in range(1, 6 * 12 + 1):  # six hours, a reading every five minutes: 12 kWh an hour for the main meter, 24 for each of the others
        world.put(1, energy=f"{100 + i:.1f}")
        for n in (2, 3):
            world.put(n, energy=f"{100 + 2 * i:.1f}")
        world.step()
        if i == 1:
            assert set(says(world).values()) == {None, "only_main"}
    assert set(says(world).values()) == {None}


@pytest.mark.parametrize("broken", ["the read fails", "the file cannot be opened"])
def test_the_tree_opens_and_is_saved_when_the_measurements_cannot_be_read(world, monkeypatch, caplog, broken):
    world.put(1, main=True)
    for n in (2, 3):
        world.put(n)

    def fails(*_a, **_k):
        raise sqlite3.OperationalError("database is locked")
    if broken == "the read fails":
        monkeypatch.setattr(energy_store.EnergyStore, "hours", fails)
    else:
        monkeypatch.setattr(energy_store, "store_for", fails)
    assert says(world) == {1: None, 2: "only_main", 3: "only_main"}, "as when nothing was measured"
    assert "the proposals of the meter tree" in caplog.text
    out = world.tree({2: 1})
    assert {i["meter_id"]: i["parent_id"] for i in out["items"]}[world.meter[2]] == world.meter[1]
    assert {i["meter_id"]: i["placed"] for i in world.get(TREE)["items"]} == {world.meter[1]: False, world.meter[2]: True, world.meter[3]: False}
