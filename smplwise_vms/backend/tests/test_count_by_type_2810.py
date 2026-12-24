"""COUNT-BY-TYPE-2810: a list of people says residents or businesses by the type of their unit, or one word for everybody (a setting).

The world is the gate's (test_tenants_people_count_2800): Dana lives in A-5, Eli in A-9; every name is invented."""
from __future__ import annotations

import pytest

from tenants_gate_world import API
from test_tenants_multi_unit_2700 import g, link  # noqa: F401 - the fixture


def ok(r) -> dict:
    assert r.status_code < 300, r.text
    return r.json()


def settings(g, **values) -> dict:  # noqa: F811
    doc = ok(g.c.get(f"{API}/tenants/settings"))
    return ok(g.c.put(f"{API}/tenants/settings", json={"revision": doc["revision"], "values": values})) if values else doc


def is_a(g, unit: str, kind: str, type_key: str | None = None) -> None:  # noqa: F811
    with g.db.transaction() as conn:
        conn.execute("UPDATE tenant_units SET kind = ?, type_key = ? WHERE id = ?", (kind, type_key, g.ids[unit]))


def found(g, **body) -> tuple[int, int]:  # noqa: F811
    r = ok(g.c.post(f"{API}/tenants/buildings/{g.ids['building']}/cards/search", json=body))
    return r["people"], r["businesses"]


def test_the_search_says_how_many_of_the_people_are_businesses(g):  # noqa: F811
    assert found(g) == (2, 0)
    is_a(g, "a9", "shop")
    assert found(g) == (2, 1)
    is_a(g, "a5", "office", "floor")
    assert found(g) == (2, 2), "a whole floor behaves like an office"
    assert found(g, q="אין כזה") == (0, 0)
    assert found(g, limit=1) == (2, 2), "of all the pages, not of this one"


def test_a_person_counts_by_his_home_unit_and_by_the_other_one_where_only_it_was_asked(g):  # noqa: F811
    is_a(g, "a9", "shop")
    link(g, "דנה לוי", "a9")
    assert found(g) == (2, 1), "Dana lives in the building and holds the shop too: a resident, once"
    assert found(g, unit_id=g.ids["a9"]) == (2, 2)


@pytest.mark.parametrize("kind, type_key, by_site", [
    ("apartment", None, {"residential": 0, "mixed": 0, "commercial": 0}),
    ("apartment", "room", {"residential": 0, "mixed": 0, "commercial": 0}),
    ("office", None, {"residential": 1, "mixed": 1, "commercial": 1}),
    ("apartment", "unit", {"residential": 0, "mixed": 0, "commercial": 1}),
    ("storage", None, {"residential": 0, "mixed": 0, "commercial": 1}),
    ("parking", None, {"residential": 0, "mixed": 0, "commercial": 1}),
])
def test_a_unit_that_does_not_tell_follows_the_site(g, kind, type_key, by_site):  # noqa: F811
    is_a(g, "a9", kind, type_key)
    for site, businesses in by_site.items():
        settings(g, **{"site.kind": site})
        assert found(g, unit_id=g.ids["a9"]) == (1, businesses), site


def test_the_words_are_a_setting_of_the_management_and_the_session_carries_it(g):  # noqa: F811
    doc = settings(g)
    spec = next(s for s in doc["schema"] if s["key"] == "count.words")
    assert (spec["default"], spec["choices"], spec["who"], spec["per_building"]) == ("by_type", ["by_type", "one_word"], "mgmt", False)
    assert ok(g.c.get(f"{API}/me"))["modules"]["tenants_count"] == "by_type"
    assert settings(g, **{"count.words": "one_word"})["values"]["count.words"] == "one_word"
    assert ok(g.c.get(f"{API}/me"))["modules"]["tenants_count"] == "one_word"
    r = g.c.put(f"{API}/tenants/settings", json={"revision": settings(g)["revision"], "values": {"count.words": "two"}})
    assert r.status_code == 422
