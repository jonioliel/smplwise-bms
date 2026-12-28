"""AREA-RULE-NOTICE-2830: the one notice to the administrators after the upgrade, about devices that the mark on the map opens although their area is denied."""
from __future__ import annotations

import json

import pytest
from conftest import bind
from test_area_rule_2830 import API, two  # noqa: F401 - fixture
from test_devices import bulk_app, dev_app  # noqa: F401 - fixtures
from test_place_deny_2830 import _deny, _group, _place, _role
from test_wiskey_door_path import ENTRY

from smplwise import startup_steps
from smplwise.db import now_iso
from smplwise.services import area_rule_notice, notify_policy, notify_visibility, place_deny_notice
from smplwise.services.access_grants import principal_of
from smplwise.services.notify_policy_en import TEMPLATES_EN


def _again(w) -> None:
    with w["app"].state.db.connection() as conn:
        conn.execute("DELETE FROM settings WHERE key = ?", (area_rule_notice.TOLD,))


def _opened(w, older: bool = False) -> tuple[set[str], set[str]]:
    with w["app"].state.db.connection(mode="read") as conn:
        return area_rule_notice.opened(conn, older, dev_mode=True)


def _started(w, applied: tuple[int, ...] = ()) -> list[dict]:
    startup_steps.tell_area_rule(w["app"], w["s"], list(applied))
    with w["app"].state.db.connection(mode="read") as conn:
        return [dict(r) for r in conn.execute("SELECT * FROM notifications WHERE source = ?", (area_rule_notice.SOURCE,)).fetchall()]


def _door(w) -> None:
    """The front lock is the door of an intercom station; everybody holds the keys the way he holds the rest, with building A denied."""
    c, s, ids = w["c"], w["s"], w["ids"]
    with w["app"].state.db.connection() as conn:
        conn.execute("UPDATE ha_entities SET platform = 'hikvision_intercom', config_entry_id = ? WHERE entity_id = 'lock.front'", (ENTRY,))
        conn.execute("INSERT INTO intercom_door_map(entity_id, config_entry_id, physical_index, source, mapped_at) VALUES ('lock.front', ?, 1, 'manual', ?)",
                     (ENTRY, now_iso()))
    keys = _role(c, "פתיחה", "devices.read", sensitive=("door.unlock",))
    for user, scope in (("whole", ("installation", "*")), ("site", ("site", w["site"])), ("floor", ("floor", ids["fB"])), ("both", ("building", ids["B"]))):
        bind(c, s, user, keys, *scope)
        _deny(w["app"], user, keys, ("building", ids["A"]))


def test_the_administrators_are_told_once_how_many_people_and_devices(two):  # noqa: F811
    _again(two)
    assert _opened(two) == ({"dev-whole"}, {"light.lobby", "lock.front"}), "whoever holds single places had them by the mark before"
    (row,) = _started(two)
    assert "מספר המשתמשים: 1." in row["body"] and "מספר ההתקנים: 2." in row["body"]
    assert (row["severity"], row["link"]) == ("info", "#/system/diagnostics?tab=buildings")
    said = json.dumps(row, ensure_ascii=False)
    assert "whole" not in said and "lobby" not in said and "lock.front" not in said, "numbers, never who or which"
    assert len(_started(two)) == 1, "once"


def test_an_intercom_door_counts_for_every_kind_of_holder(two):  # noqa: F811
    _door(two)
    everybody = {"dev-whole", "dev-site", "dev-floor", "dev-both"}
    assert _opened(two) == (everybody, {"light.lobby", "lock.front"})
    assert _opened(two, older=True) == (everybody, {"lock.front"}), "an earlier release judged the doors alone by the area"
    _again(two)
    (row,) = _started(two, (place_deny_notice.FIRST_OF_2820,))
    assert "מספר המשתמשים: 4." in row["body"] and "מספר ההתקנים: 1." in row["body"]


@pytest.mark.parametrize(("path", "body"), [("multi-building", {"enabled": False}), ("building-reach", {"mode": "map"}), ("area-rule", {"mode": "area"})])
def test_nobody_is_told_when_nothing_was_opened(two, path, body):  # noqa: F811
    _door(two)
    assert two["c"].put(f"{API}/home/{path}", json=body).status_code == 200
    _again(two)
    assert _opened(two) == (set(), set()) and _started(two) == []
    with two["app"].state.db.connection(mode="read") as conn:
        assert conn.execute("SELECT 1 FROM settings WHERE key = ?", (area_rule_notice.TOLD,)).fetchone()


def test_only_a_marked_device_that_still_exists_counts(two):  # noqa: F811
    with two["app"].state.db.connection() as conn:
        conn.execute("UPDATE ha_entities SET disabled = 1 WHERE entity_id = 'lock.front'")
    assert _opened(two) == ({"dev-whole"}, {"light.lobby"})
    _place(two["c"], two["ids"]["fA"], "light.lobby")
    assert _opened(two) == (set(), set()), "a second mark, in the denied building"


def test_a_group_counts_when_the_mark_of_its_member_opens_it(two):  # noqa: F811
    _group(two["app"], "light.office", "light.lobby")
    assert _opened(two) == ({"dev-whole"}, {"light.lobby", "lock.front", "light.office"})
    _group(two["app"], "light.office", "light.lobby", "light.garden")
    assert _opened(two) == ({"dev-whole"}, {"light.lobby", "lock.front"}), "another member stands in the denied building by its area alone"


def test_who_sees_the_notice(two):  # noqa: F811
    c, s = two["c"], two["s"]
    for user, role in (("chief", "system_admin"), ("site-wide", "site_admin")):
        bind(c, s, user, role, "installation", "*")
    _again(two)
    (row,) = _started(two)
    with two["app"].state.db.connection(mode="read") as conn:
        assert {u: notify_visibility.Reach(conn, principal_of(f"dev-{u}")).can_see(row) for u in ("chief", "site-wide")} == {"chief": True, "site-wide": False}


def test_the_english_carries_both_numbers_and_the_mark_stays_out_of_a_backup():
    from smplwise.services import backup

    assert "{number}" in TEMPLATES_EN[area_rule_notice.SOURCE][1] and "{devices}" in TEMPLATES_EN[area_rule_notice.SOURCE][1]
    assert area_rule_notice.TOLD in backup.SETTINGS_KEEP


@pytest.mark.parametrize("lang", ["he", "en"])
def test_the_whole_text_fits_in_a_notice(lang):
    _title, body = notify_policy.render(area_rule_notice.SOURCE, {"number": 123, "devices": 456}, lang)
    assert body.endswith("456."), "a longer body is cut"
