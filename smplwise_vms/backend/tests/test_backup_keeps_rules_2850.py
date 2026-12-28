"""BACKUP-KEEPS-RULES-2850: the choices about the rule of the map, about doors, about the alarm pages and about how far a building reaches are part of a backup,
and a new installation that restores the users too takes them. A choice that was made here stays, and an archive that does not say leaves the defaults."""
from __future__ import annotations

import json
import zipfile
from pathlib import Path

import pytest
from test_area_rule_2830 import API, _do, _seen, two  # noqa: F401 - fixture
from test_devices import bulk_app, dev_app  # noqa: F401 - fixtures

from smplwise.db import get_setting, set_setting
from smplwise.services import backup, backup_drill, building_scope, page_access

DEFAULTS = {building_scope.AREA_RULE_KEY: "map", building_scope.DOORS_RULE_KEY: "area", page_access.ALARM_KEY: "everywhere",
            building_scope.REACH_KEY: "map_and_mapping"}
CHOSEN = {building_scope.AREA_RULE_KEY: "area", building_scope.DOORS_RULE_KEY: "map", page_access.ALARM_KEY: "pages", building_scope.REACH_KEY: "map"}


def _set(w, values: dict[str, str]) -> None:
    """The choices of this installation; without any it is as new."""
    with w["app"].state.db.connection() as conn:
        conn.executemany("DELETE FROM settings WHERE key = ?", [(k,) for k in DEFAULTS])
        for k, v in values.items():
            set_setting(conn, k, v)


def _here(w) -> dict[str, str]:
    with w["app"].state.db.connection(mode="read") as conn:
        return {k: v for k in DEFAULTS if (v := get_setting(conn, k)) is not None}


def _backup(w, **more) -> Path:
    with w["app"].state.db.connection() as conn:
        return backup.backups_dir(w["s"]) / backup.create(w["s"], conn, **more)["name"]


def _restore(w, archive: Path, mode: str = "replace", scope: str = "project+access", **more) -> None:
    with w["app"].state.db.connection() as conn:
        backup.restore(w["s"], conn, archive, mode, scope, **more)


def _opened(w) -> bool:
    status = _do(w["c"], "whole", "lock.front", "lock.unlock").status_code
    assert status in (202, 403)
    return status == 202


def _changed(archive: Path, **manifest) -> Path:
    """The same archive with other fields in its manifest; None takes one out."""
    out = archive.with_name("changed.zip")
    with zipfile.ZipFile(archive) as zin, zipfile.ZipFile(out, "w") as zout:
        for info in zin.infolist():
            body = zin.read(info.filename)
            if info.filename == "manifest.json":
                body = json.dumps({k: v for k, v in {**json.loads(body), **manifest}.items() if v is not None}).encode("utf-8")
            zout.writestr(info.filename, body)
    return out


@pytest.mark.parametrize("chosen", [CHOSEN, *({k: v} for k, v in CHOSEN.items()), DEFAULTS, {}])
def test_a_new_installation_takes_the_choices_of_its_backup(two, chosen):  # noqa: F811
    _set(two, chosen)
    archive = _backup(two)
    _set(two, {})
    _restore(two, archive)
    assert _here(two) == chosen


@pytest.mark.parametrize(("choice", "user", "device"), [({building_scope.AREA_RULE_KEY: "area"}, "whole", "light.lobby"),
                                                        ({building_scope.REACH_KEY: "map"}, "both", "light.office")])
def test_what_a_person_sees_is_as_it_was(two, choice, user, device):  # noqa: F811
    _set(two, choice)
    before = _seen(two, user, device)
    assert not any(before.values())
    archive = _backup(two)
    _set(two, {})
    _restore(two, archive)
    assert _seen(two, user, device) == before


def test_a_choice_made_here_stays(two):  # noqa: F811
    _set(two, CHOSEN)
    archive = _backup(two)
    _set(two, DEFAULTS)
    _restore(two, archive)
    assert _here(two) == DEFAULTS


@pytest.mark.parametrize(("mode", "scope"), [("replace", "project"), ("merge", "project+access")])
def test_the_people_of_this_installation_keep_its_rules(two, mode, scope):  # noqa: F811
    _set(two, CHOSEN)
    archive = _backup(two)
    _set(two, {})
    _restore(two, archive, mode, scope)
    assert _here(two) == {}


@pytest.mark.parametrize("here", [{}, {building_scope.AREA_RULE_KEY: "area"}])
def test_an_archive_that_does_not_say_leaves_the_defaults(two, here):  # noqa: F811
    _set(two, {building_scope.DOORS_RULE_KEY: "map"})
    archive = _changed(_backup(two), access_rules=None)
    _set(two, here)
    _restore(two, archive)
    assert _here(two) == here
    assert not _opened(two), "the door stays with its area"
    assert _seen(two, "whole", "light.lobby")["action"] is not bool(here)


def test_a_value_that_is_none_of_the_choices_is_left_out(two):  # noqa: F811
    _set(two, {})
    _restore(two, _changed(_backup(two), access_rules={building_scope.DOORS_RULE_KEY: "all", page_access.ALARM_KEY: 1, "doors.automation_open": "on"}))
    with two["app"].state.db.connection(mode="read") as conn:
        assert _here(two) == {} and get_setting(conn, "doors.automation_open") != "on"
    odd = _changed(_backup(two), access_rules=["map"])
    with pytest.raises(ValueError, match="access_rules"):
        backup.check_upload(odd)
    _restore(two, odd)
    assert _here(two) == {}


def test_the_archive_says_it_beside_the_settings_and_the_drill_passes(two):  # noqa: F811
    _set(two, CHOSEN)
    archive = _backup(two)
    assert backup.read_manifest(archive)["access_rules"] == CHOSEN == two["c"].get(f"{API}/backups/{archive.name}").json()["manifest"]["access_rules"]
    with zipfile.ZipFile(archive) as z:
        assert not set(CHOSEN) & {r["key"] for r in json.loads(z.read("data/settings.json"))}, "an earlier release finds nothing that it must not take"
    assert "access_rules" not in backup.read_manifest(_backup(two, include_access=False))
    result = backup_drill.run_drill(two["s"], archive, write_result=False)
    assert result["result"] == "PASS", [c for c in result["checks"] if not c["ok"]]


def test_the_copy_before_an_upgrade_says_it_too(two):  # noqa: F811
    _set(two, CHOSEN)
    with two["app"].state.db.connection() as conn:
        set_setting(conn, "app.version", "2.82.0")
    copy = backup.pre_upgrade(two["s"])
    assert copy is not None and backup.read_manifest(copy)["access_rules"] == CHOSEN
