"""UPGRADE-NOTICE-2850: the two notices to the administrators after an upgrade count from the release that the data comes from - after a start that was
cut, and after a backup of an earlier release was restored - and whoever opens a door by its station counts too."""
from __future__ import annotations

import pytest
from conftest import bind
from test_alarm import _fresh_limits, alarm_app  # noqa: F401 - fixtures
from test_alarm_pages_2830 import house  # noqa: F401 - fixture
from test_area_rule_2830 import API, two  # noqa: F401 - fixture
from test_devices import bulk_app, dev_app  # noqa: F401 - fixtures
from test_place_deny_2830 import _deny, _role
from test_wiskey_door_path import ENTRY

from smplwise import startup_steps
from smplwise.db import now_iso, set_setting
from smplwise.services import area_rule_notice, backup, door_authority, page_access_alarm, place_deny_notice
from smplwise.services.access_grants import principal_of

NOTICES = (place_deny_notice, area_rule_notice)
ALL = (*NOTICES, page_access_alarm)


def _before(w, version: str) -> None:
    """The installation as `version` left it: that version ran last, and nobody was told anything."""
    with w["app"].state.db.connection() as conn:
        conn.executemany("DELETE FROM settings WHERE key = ?", [(n.TOLD,) for n in NOTICES] + [("access.upgraded_from",)])
        conn.executemany("DELETE FROM notifications WHERE source = ?", [(n.SOURCE,) for n in NOTICES])
        set_setting(conn, "app.version", version)


def _said(w) -> dict[str, list[str]]:
    with w["app"].state.db.connection(mode="read") as conn:
        return {n.SOURCE: [r[0] for r in conn.execute("SELECT body FROM notifications WHERE source = ?", (n.SOURCE,))] for n in NOTICES}


def _start(w, applied: list[int], *, until: str | None = None) -> None:
    """The steps after the migrations; `until`: the process was cut before this one."""
    for step in startup_steps.AFTER_MIGRATE:
        if step.__name__ == until:
            return
        step(w["app"], w["s"], applied)


@pytest.mark.parametrize("cut", ["record_version", "settle_update_run", "tell_place_deny"])
def test_a_start_that_was_cut_counts_from_the_release_it_came_from(two, cut):  # noqa: F811
    _before(two, "2.81.2")
    _start(two, [place_deny_notice.FIRST_OF_2820])
    whole = _said(two)
    assert len(whole["access.place_deny"]) == 1 and whole["access.area_rule"] == [], "from before 2.82, the mapping counts: new for one person, and nothing was opened"
    _before(two, "2.81.2")
    _start(two, [place_deny_notice.FIRST_OF_2820], until=cut)
    assert _said(two) == {"access.place_deny": [], "access.area_rule": []}
    _start(two, [])  # the tables were changed by the start that was cut
    assert _said(two) == whole
    _start(two, [])
    assert _said(two) == whole, "once"


def test_a_start_that_was_cut_from_2820_stays_from_2820(two):  # noqa: F811
    _before(two, "2.82.0")
    _start(two, [], until="tell_place_deny")
    _start(two, [])
    said = _said(two)
    assert said["access.place_deny"] == [] and len(said["access.area_rule"]) == 1


def _restored(w, monkeypatch, schema: int, scope: str = "project+access", *, said_here: bool = False) -> dict[str, list[str]]:
    """A backup of data at `schema`, restored on an installation that started without anybody in it (`said_here`: that told its administrators). The
    copy that is made before an upgrade carries the name of the new release too, so the backup keeps the name of this one."""
    app, s = w["app"], w["s"]
    with monkeypatch.context() as m, app.state.db.connection() as conn:
        m.setattr(backup, "schema_version", lambda _conn: schema)
        name = backup.create(s, conn)["name"]
    with app.state.db.connection() as conn:
        conn.execute("DELETE FROM bindings")
        if not said_here:
            conn.executemany("DELETE FROM notifications WHERE source = ?", [(n.SOURCE,) for n in ALL])
        for n in ALL:
            set_setting(conn, n.TOLD, "1")
    with app.state.db.connection() as conn:
        backup.restore(s, conn, backup.backups_dir(s) / name, "replace", scope)
    return _said(w)


@pytest.mark.parametrize(("schema", "place", "area"), [(269, 1, 0), (270, 0, 1), (275, 0, 1), (276, 0, 0)])
def test_a_restored_backup_counts_from_the_release_of_its_data(two, monkeypatch, schema, place, area):  # noqa: F811
    said = _restored(two, monkeypatch, schema)
    assert {k: len(v) for k, v in said.items()} == {"access.place_deny": place, "access.area_rule": area}
    _start(two, [])
    assert _said(two) == said, "once"


def test_a_restore_without_the_people_says_nothing(two, monkeypatch):  # noqa: F811
    assert _restored(two, monkeypatch, 275, "project") == {"access.place_deny": [], "access.area_rule": []}


def test_what_was_said_here_is_not_said_again_after_a_restore(two, monkeypatch):  # noqa: F811
    _before(two, "2.82.0")
    _start(two, [])
    said = _said(two)
    assert len(said["access.area_rule"]) == 1
    assert _restored(two, monkeypatch, 275, said_here=True) == said


def test_a_restore_before_the_devices_were_read_is_told_at_the_next_start(two, monkeypatch):  # noqa: F811
    with two["app"].state.db.connection() as conn:
        conn.execute("UPDATE ha_entities SET removed_at = ?", (now_iso(),))
    assert _restored(two, monkeypatch, 275) == {"access.place_deny": [], "access.area_rule": []}
    with two["app"].state.db.connection() as conn:
        conn.execute("UPDATE ha_entities SET removed_at = NULL")
    _start(two, [])
    said = _said(two)
    assert said["access.place_deny"] == [] and len(said["access.area_rule"]) == 1


def _alarm_said(w) -> int:
    with w["app"].state.db.connection(mode="read") as conn:
        return conn.execute("SELECT COUNT(*) FROM notifications WHERE source = ?", (page_access_alarm.SOURCE,)).fetchone()[0]


@pytest.mark.parametrize(("schema", "times"), [(269, 1), (275, 1), (276, 0)])
def test_the_notice_about_the_alarm_pages_comes_with_a_restored_backup_too(house, monkeypatch, schema, times):  # noqa: F811
    with house["app"].state.db.connection() as conn:
        conn.execute("UPDATE ha_entities SET removed_at = ?", (now_iso(),))  # it counts people and pages, no devices
    _restored(house, monkeypatch, schema)
    assert _alarm_said(house) == times
    _start(house, [])
    assert _alarm_said(house) == times, "once"


def test_the_notice_about_the_alarm_pages_is_not_said_again(house, monkeypatch):  # noqa: F811
    with house["app"].state.db.connection() as conn:
        conn.execute("DELETE FROM settings WHERE key = ?", (page_access_alarm.TOLD,))
    _start(house, [])
    assert _alarm_said(house) == 1
    _restored(house, monkeypatch, 275, said_here=True)
    assert _alarm_said(house) == 1


def _keys(w, scope: tuple[str, str]) -> None:
    """The front lock is the door of a station; "opener" opens it by the station's permission alone, and the keys of building A are denied to him."""
    c, s, ids = w["c"], w["s"], w["ids"]
    with w["app"].state.db.connection() as conn:
        conn.execute("DELETE FROM bindings WHERE subject_id IN ('dev-whole', 'dev-site', 'dev-floor', 'dev-both')")
        conn.execute("UPDATE ha_entities SET platform = 'hikvision_intercom', config_entry_id = ? WHERE entity_id = 'lock.front'", (ENTRY,))
        conn.execute("INSERT INTO intercom_door_map(entity_id, config_entry_id, physical_index, source, mapped_at) VALUES ('lock.front', ?, 1, 'manual', ?)",
                     (ENTRY, now_iso()))
        conn.execute("INSERT INTO intercom_station_placement(config_entry_id, building_id, assigned_at) VALUES (?, ?, ?)", (ENTRY, ids["B"], now_iso()))
    bind(c, s, "opener", "door_opener", *scope)
    _deny(w["app"], "opener", _role(c, "פתיחה", "devices.read", sensitive=("door.unlock",)), ("building", ids["A"]))


def _counted(w) -> list[str]:
    """What the first start after 2.82 says."""
    _before(w, "2.82.0")
    _start(w, [])
    return _said(w)["access.place_deny"]


@pytest.mark.parametrize("by", ["installation", "site"])
def test_whoever_opens_a_door_by_its_station_counts(two, by):  # noqa: F811
    _keys(two, ("installation", "*") if by == "installation" else ("site", two["site"]))
    assert _counted(two) == [], "the mapping counted: the area kept the door from him before too"
    assert two["c"].put(f"{API}/home/multi-building", json={"enabled": False}).status_code == 200
    with two["app"].state.db.connection(mode="read") as conn:
        assert not door_authority.check(conn, principal_of("dev-opener"), ENTRY, 1, entity_id="lock.front", dev_mode=True).allowed
    (body,) = _counted(two)
    assert ": 1." in body
    with two["app"].state.db.connection() as conn:
        conn.execute("UPDATE ha_entities SET area_id = NULL WHERE entity_id = 'lock.front'")
    assert _counted(two) == [], "the door belongs to no denied place any more"


def test_whoever_could_not_open_it_before_does_not_count(two):  # noqa: F811
    _keys(two, ("installation", "*"))
    assert two["c"].put(f"{API}/home/multi-building", json={"enabled": False}).status_code == 200
    _deny(two["app"], "opener", "door_opener", ("installation", "*"))
    assert _counted(two) == [], "the station itself is denied to him"
