"""METER-TREE-MEASURED-2810, by the names (docs/changes/METER-TREE-MEASURED-2810.md): a proposal that rests on the name of a board looks at the
building of both meters. The buildings here are invented; the helpers are those of the row before it."""
from __future__ import annotations

from meter_control_world import API, TREE, World
from test_meter_tree_only_main_2800 import at, meter, offered, world  # noqa: F401 - the fixture
from test_meters_easy_connect_2780 import w  # noqa: F401 - the fixture

MAIN = meter("main", "ראשי", main=True)


def board(mid: str, name: str = "לוח חנויות") -> dict:
    return meter(mid, name, main=True)


def up(building: str | None) -> dict:
    """The second floor, where no board stands: the floor says nothing."""
    return {"floor_id": f"{building}-2", "building_id": building, "unit_id": None, "unit_kind": None}


def shop(building: str | None) -> dict:
    return {**up(building), "unit_id": "u", "unit_kind": "shop"}


def of(rows, places) -> dict[str, tuple[str, str]]:
    """The proposals of the meters that are not marked as main."""
    return {m: p for m, p in offered(rows, {}, places).items() if m.startswith("m ")}


def test_a_board_of_another_building_is_not_proposed_by_its_name():
    rows = [MAIN, board("shops"), meter("m 1"), meter("m 2")]
    assert of(rows, {"shops": at("a"), "m 1": shop("a"), "m 2": shop("b")}) == {"m 1": ("shops", "unit_kind")}
    assert of(rows, {"m 1": shop("a"), "m 2": shop("b")}) == {m: ("shops", "unit_kind") for m in ("m 1", "m 2")}, "nobody said where the board is"
    rows = [MAIN, board("shops"), board("lifts", "לוח ציבורי"), meter("m 1"), meter("m 2")]
    assert of(rows, {"lifts": at("a"), "m 1": up("a"), "m 2": up("b")}) == {"m 1": ("lifts", "shared")}


def test_with_the_same_board_in_two_buildings_each_meter_gets_its_own():
    rows = [MAIN, board("shops a"), board("shops b"), meter("m 1"), meter("m 2"), meter("m 3")]
    places = {"shops a": at("a"), "shops b": at("b"), "m 1": shop("a"), "m 2": shop("b"), "m 3": shop(None)}
    assert of(rows, places) == {"m 1": ("shops a", "unit_kind"), "m 2": ("shops b", "unit_kind")}
    del places["shops b"]
    assert of(rows, places) == {"m 2": ("shops b", "unit_kind")}, "two boards may be in the first building, only one in the second"


def test_the_page_says_in_which_building_a_main_meter_stands_and_still_proposes_it(world):  # noqa: F811
    """Whether to ask before it is taken is decided on the screen, by the two places of this answer."""
    other = world.c.post(f"{API}/sites/{world.ids['site']}/buildings", json={"name": "מבנה ב"}).json()["id"]
    floor = world.c.post(f"{API}/buildings/{other}/floors", json={"name": "קומה 1", "level": 1}).json()["id"]
    world.put(1, "ראשי", main=True, place={"floor_id": world.ids["floor2"]})
    world.put(2, "מונה מבנה ב", main=True, place={"floor_id": floor})
    items = {i["meter_id"]: i for i in world.get(TREE)["items"]}
    one, two = items[world.meter[1]], items[world.meter[2]]
    assert (two["suggested_parent_id"], two["suggestion"]) == (world.meter[1], "main_name")
    assert two["place"]["building_id"] == other != one["place"]["building_id"]
