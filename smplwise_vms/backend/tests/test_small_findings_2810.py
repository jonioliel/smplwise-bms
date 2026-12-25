"""SMALL-FINDINGS-2810: one rule of who lives in a building in every total, the count a unit write answers, and every door a guest may get.

The world of the residents is the gate's with A-6 beside Dana's A-5 (test_tenants_multi_unit_2700); every name is invented. The doors are a served
copy with invented stations: no WisKey, no device."""
from __future__ import annotations

import datetime as dt

import pytest
from tenants_gate_world import API
from test_guest_doors_2800 import _station, doors_of  # noqa: F401 - the fixture
from test_tenants_multi_unit_2700 import g, link  # noqa: F401 - the fixture
from test_tenants_people_count_2800 import get, totals


def leaves(g, name: str, day: str) -> None:  # noqa: F811
    """The last day of a person, as an import or an earlier edit left it. The nightly pass of the retention did not run yet."""
    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_cards SET lives_until = ? WHERE id = ?", (day, g.cards[name]["id"]))


def day(g, days: int) -> str:  # noqa: F811
    from smplwise.services.tenants import residents

    with g.db.connection(mode="read") as conn:
        return (dt.date.fromisoformat(residents.today(conn)) + dt.timedelta(days=days)).isoformat()


def editor(g) -> dict:  # noqa: F811
    return get(g, f"buildings/{g.ids['building']}/structure/editor")


def unit_of(view: dict, unit_id: str) -> dict:
    return next(u for f in view["floors"] for u in f["units"] if u["id"] == unit_id)


def test_who_left_yesterday_is_in_no_total(g):  # noqa: F811
    link(g, "דנה לוי", "a9")
    both = ({g.ids["floor2"]: 1, g.ids["floor3"]: 2}, 2)
    assert totals(g) == {"tree": both, "editor": both, "buildings": 2}
    leaves(g, "דנה לוי", day(g, 0))
    assert totals(g) == {"tree": both, "editor": both, "buildings": 2}, "the last day is a day of living there"
    leaves(g, "דנה לוי", day(g, -1))
    one = ({g.ids["floor3"]: 1}, 1)
    assert totals(g) == {"tree": one, "editor": one, "buildings": 1}
    units = {u["id"]: u["cards"] for u in get(g, f"buildings/{g.ids['building']}/residents")["units"]}
    view = editor(g)
    for name in ("a5", "a6", "a9"):
        assert unit_of(view, g.ids[name])["cards"] == units[g.ids[name]], name


def test_a_unit_of_who_left_is_still_removed_only_with_a_target(g):  # noqa: F811
    """The number is of who lives there; what a removal asks about is every card that stands in the unit, as before."""
    leaves(g, "דנה לוי", day(g, -1))
    a5 = unit_of(editor(g), g.ids["a5"])
    assert (a5["cards"], a5["state"]) == (0, "occupied")
    r = g.c.delete(f"{API}/tenants/units/{a5['id']}?revision={a5['revision']}")
    assert r.status_code == 409 and r.json()["code"] == "tenants_unit_has_cards" and r.json()["details"]["cards"] == 1, r.text


def test_a_unit_write_answers_the_count_of_the_editor(g):  # noqa: F811
    """A-6 is held only as an extra unit, A-9 by Eli at home and by Dana too: a rename and a merge say so, as the editor does."""
    link(g, "דנה לוי", "a6")
    link(g, "דנה לוי", "a9")
    a6 = unit_of(editor(g), g.ids["a6"])
    r = g.c.patch(f"{API}/tenants/units/{a6['id']}", json={"revision": a6["revision"], "label": "6א"})
    assert r.status_code == 200, r.text
    said = r.json()
    assert (said["unit"]["cards"], said["unit"]["state"]) == (1, "occupied") and said["unit"] == unit_of(said["structure"], a6["id"])
    a6, a9 = unit_of(said["structure"], g.ids["a6"]), unit_of(said["structure"], g.ids["a9"])
    r = g.c.post(f"{API}/tenants/units/{a6['id']}/merge", json={"revision": a6["revision"], "into": a9["id"], "into_revision": a9["revision"]})
    assert r.status_code == 200, r.text
    assert r.json()["unit"]["cards"] == 2 and r.json()["unit"] == unit_of(r.json()["structure"], a9["id"])


def test_a_resident_file_counts_who_lives_in_the_unit(g):  # noqa: F811
    link(g, "דנה לוי", "a9")

    def residents() -> int:
        return get(g, f"cards/{g.cards['אלי מזרחי']['id']}/file")["unit"]["residents"]

    assert residents() == 2
    leaves(g, "דנה לוי", day(g, -1))
    assert residents() == 1


# ---------------------------------------------------------------- the doors of a guest invitation

@pytest.mark.parametrize("stations", [30, 120])
def test_every_door_a_guest_may_get_is_listed(doors_of, stations):  # noqa: F811
    out = doors_of([_station(f"s{i:03d}", f"עמדה {i}", [(1, None), (2, None)]) for i in range(stations)])
    assert len(out) == 2 * stations and len({(d["station_id"], d["relay"]) for d in out}) == 2 * stations
