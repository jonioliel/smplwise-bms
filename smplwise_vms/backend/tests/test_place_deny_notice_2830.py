"""PLACE-DENY-NOTICE-2830: the one notice to the administrators after the upgrade, about people whose denied place counts by the area of a device too."""
from __future__ import annotations

import json

import pytest
from conftest import bind
from test_area_rule_2830 import API, two  # noqa: F401 - fixture
from test_devices import bulk_app, dev_app  # noqa: F401 - fixtures
from test_place_deny_2830 import _deny, _group, _place, _role

from smplwise import startup_steps
from smplwise.rbac import ROLES
from smplwise.services import notify_visibility, place_deny_notice
from smplwise.services.access_grants import principal_of


def _again(w) -> None:
    with w["app"].state.db.connection() as conn:
        conn.execute("DELETE FROM settings WHERE key = ?", (place_deny_notice.TOLD,))


def _people(w, older: bool = False) -> set[str]:
    with w["app"].state.db.connection(mode="read") as conn:
        return place_deny_notice.people(conn, older)


def _started(w, applied: tuple[int, ...] = ()) -> list[dict]:
    startup_steps.tell_place_deny(w["app"], w["s"], list(applied))
    with w["app"].state.db.connection(mode="read") as conn:
        return [dict(r) for r in conn.execute("SELECT * FROM notifications WHERE source = ?", (place_deny_notice.SOURCE,)).fetchall()]


@pytest.mark.parametrize(("path", "body"), [("multi-building", {"enabled": False}), ("building-reach", {"mode": "map"})])
def test_the_administrators_are_told_once_how_many(two, path, body):  # noqa: F811
    assert two["c"].put(f"{API}/home/{path}", json=body).status_code == 200
    _again(two)
    assert _people(two) == {"dev-whole"}, "whoever holds single places had nothing by an area before"
    (row,) = _started(two)
    assert ": 1." in row["body"] and row["severity"] == "info" and row["link"] == "#/system/access"
    assert "whole" not in json.dumps(row, ensure_ascii=False), "a number, never who"
    assert len(_started(two)) == 1, "once"


def test_nobody_is_told_when_nothing_changes(two):  # noqa: F811
    _again(two)
    assert _people(two) == set() and _started(two) == [], "the mapping counted before the upgrade too"
    with two["app"].state.db.connection(mode="read") as conn:
        assert conn.execute("SELECT 1 FROM settings WHERE key = ?", (place_deny_notice.TOLD,)).fetchone()
    assert two["c"].put(f"{API}/home/multi-building", json={"enabled": False}).status_code == 200
    assert _started(two) == [], "a later change of the setting is no upgrade"


def test_from_a_release_before_2820_it_is_new_with_the_mapping_on_too(two):  # noqa: F811
    _again(two)
    (row,) = _started(two, (place_deny_notice.FIRST_OF_2820,))
    assert ": 1." in row["body"], "the holders of single places lose nothing"
    with two["app"].state.db.connection() as conn:
        conn.execute("UPDATE ha_entities SET area_id = NULL")
    assert _people(two, older=True) == set()
    _place(two["c"], two["ids"]["fA"], "light.garden")
    assert _people(two, older=True) == {"dev-whole"}, "what is marked there counts as well"


def test_a_person_is_counted_only_for_a_device_that_the_deny_is_about(two):  # noqa: F811
    app, c, s, a = two["app"], two["c"], two["s"], ("building", two["ids"]["A"])
    assert c.put(f"{API}/home/multi-building", json={"enabled": False}).status_code == 200
    water = _role(c, "מים", "water.view")
    bind(c, s, "drop", "site_admin", "installation", "*")
    _deny(app, "drop", water, a)
    assert _people(two) == {"dev-whole"}, "no water meter stands there"
    with app.state.db.connection() as conn:
        conn.execute("UPDATE ha_entities SET area_id = NULL WHERE entity_id NOT IN ('light.lobby', 'lock.front')")
    assert _people(two) == set(), "what is left there by its area is marked on a floor of his"
    _place(c, two["ids"]["fA"], "light.garden")
    assert _people(two) == set(), "a mark was denied to him before too"


def test_a_group_with_a_member_there_counts_for_every_kind_of_holder(two):  # noqa: F811
    """light.lobby is marked on a floor of theirs, and it drives light.garden, which belongs to the denied building by its area alone."""
    assert two["c"].put(f"{API}/home/multi-building", json={"enabled": False}).status_code == 200
    _group(two["app"], "light.lobby", "light.garden")
    everybody = {"dev-whole", "dev-site", "dev-floor", "dev-both"}
    assert _people(two) == everybody and _people(two, older=True) == everybody
    _place(two["c"], two["ids"]["fA"], "light.garden")
    assert _people(two) == {"dev-whole"}, "the mark kept the group from them before too; he loses other devices of the building"
    assert _people(two, older=True) == everybody


def test_who_sees_the_notice(two):  # noqa: F811
    """Whoever may see the users: a system administrator, who alone holds both permissions."""
    app, c, s = two["app"], two["c"], two["s"]
    assert [r for r, held in ROLES.items() if {"system.configure", "identity.directory.read"} & set(held)] == ["system_admin"]
    for user, role in (("chief", "system_admin"), ("site-wide", "site_admin")):
        bind(c, s, user, role, "installation", "*")
    assert c.put(f"{API}/home/multi-building", json={"enabled": False}).status_code == 200
    _again(two)
    (row,) = _started(two)
    with app.state.db.connection(mode="read") as conn:
        assert {u: notify_visibility.Reach(conn, principal_of(f"dev-{u}")).can_see(row) for u in ("chief", "site-wide")} == {"chief": True, "site-wide": False}
