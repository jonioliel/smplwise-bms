"""TENANT-COUNT-2800: a person is counted once in every total - a floor, the building, the search - however many units he holds.

The units' own counts stay as they were: he is in each of his units. The world is the gate's with A-6 beside Dana's A-5 (test_tenants_multi_unit_2700);
every name is invented."""
from __future__ import annotations

from tenants_gate_world import API
from test_tenants_multi_unit_2700 import g, link, unlink  # noqa: F401 - the fixture


def get(g, path: str) -> dict:  # noqa: F811
    r = g.c.get(f"{API}/tenants/{path}")
    assert r.status_code == 200, r.text
    return r.json()


def totals(g) -> dict:  # noqa: F811
    """What each screen shows: the tree of the residents, the structure editor, the list of the buildings."""
    b = g.ids["building"]
    residents, editor = get(g, f"buildings/{b}/residents"), get(g, f"buildings/{b}/structure/editor")
    return {"tree": ({f["id"]: f["cards"] for f in residents["floors"] if f["cards"]}, residents["counts"]["cards"]),
            "editor": ({f["id"]: f["cards"] for f in editor["floors"] if f["cards"]}, editor["cards"]),
            "buildings": next(x["cards"] for x in get(g, "summary")["buildings"] if x["id"] == b)}


def test_a_person_with_several_units_is_counted_once_on_every_level(g):  # noqa: F811
    """Dana holds two units on one floor and one on Eli's floor: she is one person on each of the two, and one in the building."""
    link(g, "דנה לוי", "a6")
    link(g, "דנה לוי", "a9")
    assert get(g, f"buildings/{g.ids['building']}/structure/editor")["cards"] == 2, "the four units they hold are not four people"
    once = ({g.ids["floor2"]: 1, g.ids["floor3"]: 2}, 2)
    assert totals(g) == {"tree": once, "editor": once, "buildings": 2}
    units = {u["id"]: u["cards"] for u in get(g, f"buildings/{g.ids['building']}/residents")["units"]}
    assert [units[g.ids[x]] for x in ("a5", "a6", "a9")] == [1, 1, 2], "each unit still shows who is in it"
    unlink(g, "דנה לוי", "a9")
    assert totals(g)["tree"] == ({g.ids["floor2"]: 1, g.ids["floor3"]: 1}, 2)


def test_the_search_says_how_many_people_and_pages_by_rows(g):  # noqa: F811
    link(g, "דנה לוי", "a6")
    link(g, "דנה לוי", "a9")

    def found(**body) -> tuple[int, int, int]:
        r = g.c.post(f"{API}/tenants/buildings/{g.ids['building']}/cards/search", json=body)
        assert r.status_code == 200, r.text
        return r.json()["total"], r.json()["people"], len(r.json()["rows"])

    assert found() == (4, 2, 4)
    assert found(floor_id=g.ids["floor2"]) == (2, 1, 2)
    assert found(q="דנה", limit=1) == (3, 1, 1), "the people of all the pages, not of this one"
    assert found(q="אין כזה") == (0, 0, 0)


def test_a_former_resident_with_several_units_is_one_former_resident(g):  # noqa: F811
    """Her last day has passed and nobody has removed her card yet: she is a former resident of each of her units, and one person."""
    link(g, "דנה לוי", "a6")
    link(g, "דנה לוי", "a9")
    card = g.card_now("דנה לוי")
    r = g.c.patch(f"{API}/tenants/cards/{card['id']}", json={"revision": card["revision"], "lives_until": "2020-01-31"})
    assert r.status_code == 200, r.text
    view = get(g, f"buildings/{g.ids['building']}/residents")
    assert view["counts"]["former"] == 1 and view["counts"]["cards"] == 1
    assert {u["id"]: u["former"] for u in view["units"] if u["former"]} == {g.ids[x]: 1 for x in ("a5", "a6", "a9")}
