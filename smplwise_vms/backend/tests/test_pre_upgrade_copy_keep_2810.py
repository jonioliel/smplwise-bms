"""PRE-UPGRADE-COPY-KEEP-2810 (docs/changes/PRE-UPGRADE-COPY-KEEP-2810.md): the copy a new version writes before it touches the data is not
pushed out by the copies of its own failed starts, nor by the start that goes back. Every version and file here is invented."""
from __future__ import annotations

import os
import time

import pytest

from smplwise import __version__
from smplwise.db import Database, get_setting, set_setting
from smplwise.main import create_app
from smplwise.services import backup as svc

KEEP = svc.KEEP["auto-pre-upgrade"]
OLD = "0.0.1"


class Stopped(Exception):
    pass


def came_from(settings, version: str) -> None:
    with Database(settings.db_path).connection() as conn:
        set_setting(conn, "app.version", version)


def copies(settings) -> dict[str, tuple[str, int]]:
    """The copies that are there, the oldest first: name -> note, schema."""
    files = sorted(svc.backups_dir(settings).glob("auto-pre-upgrade-*.zip"), key=lambda p: p.stat().st_mtime)
    return {p.name: (svc.read_manifest(p)["note"], svc.read_manifest(p)["schema_version"]) for p in files}


def older(settings, note: str, schema: int, days: float) -> str:
    """A copy that an earlier start wrote, `days` ago."""
    p = svc.write_zip(settings, {}, "auto-pre-upgrade", schema, note=note)
    at = time.time() - days * 86400
    os.utime(p, (at, at))
    return p.name


@pytest.fixture()
def site(settings):
    """The data as the older version left it, and its schema."""
    db = create_app(settings).state.db
    came_from(settings, OLD)
    with db.connection(mode="read") as conn:
        return svc.schema_version(conn)


def stops(settings, monkeypatch, *, before_schema: int | None = None) -> None:
    """A start of this version that writes its copy, migrates and falls before it is recorded. `before_schema`: what the copy read."""
    def stop(*_a, **_k):
        raise Stopped
    with monkeypatch.context() as m:
        m.setattr(svc, "record_version", stop)
        if before_schema is not None:
            m.setattr(svc, "schema_version", lambda _conn: before_schema)
        with pytest.raises(Stopped):
            create_app(settings)


@pytest.mark.parametrize("migrated", [True, False])
def test_the_copy_from_before_the_upgrade_stays_however_many_starts_fail(settings, site, monkeypatch, migrated):
    stops(settings, monkeypatch, before_schema=site - 3 if migrated else None)
    (first,) = copies(settings)
    for _ in range(KEEP + 2):
        stops(settings, monkeypatch)
        assert first in copies(settings)
    left = copies(settings)
    assert len(left) == KEEP and next(iter(left)) == first
    assert left[first] == (f"before upgrade {OLD} -> {__version__}", site - 3 if migrated else site)
    create_app(settings)  # the start that succeeds writes one more, and is recorded
    with Database(settings.db_path).connection(mode="read") as conn:
        assert get_setting(conn, "app.version") == __version__
    svc.prune(settings)  # the daily cleaning
    assert first in copies(settings) and len(copies(settings)) == KEEP


def test_after_people_worked_with_the_older_version_again_its_last_copy_stays_too(settings, site, monkeypatch):
    """The upgrade stopped before it changed the tables, the older version went on for a week, and the upgrade is tried again."""
    note = f"before upgrade {OLD} -> {__version__}"
    first = older(settings, note, site - 3, 7)
    stops(settings, monkeypatch, before_schema=site - 3)
    second = list(copies(settings))[-1]
    for _ in range(KEEP + 1):
        stops(settings, monkeypatch)
    left = copies(settings)
    assert {first, second} <= set(left) and len(left) == KEEP


def test_going_back_does_not_push_out_the_copy_to_go_back_with(settings, site):
    """This is the older version now: the data was last run by a newer one, whose upgrade left as many copies as are kept."""
    came_from(settings, "99.0.0")
    first = older(settings, f"before upgrade {__version__} -> 99.0.0", site - 3, 9)
    for i in range(KEEP - 1):
        older(settings, f"before upgrade {__version__} -> 99.0.0", site, 8 - i)
    made = svc.pre_upgrade(settings)
    left = copies(settings)
    assert made is not None and {first, made.name} <= set(left) and len(left) == KEEP
    assert left[made.name][0] == f"before upgrade 99.0.0 -> {__version__}"


def test_the_correction_of_a_version_that_did_not_start_keeps_the_copy_from_before_it(settings, site, monkeypatch):
    """0.0.2 migrated the tables and never started to its end, as many times as copies are kept. This version is its correction: every copy it makes is of
    migrated data, and only the first copy of 0.0.2 is one to go back with."""
    first = older(settings, f"before upgrade {OLD} -> 0.0.2", site - 3, 9)
    for i in range(KEEP - 1):
        older(settings, f"before upgrade {OLD} -> 0.0.2", site, 8 - i)
    for _ in range(KEEP + 1):
        stops(settings, monkeypatch)
        assert first in copies(settings) and len(copies(settings)) == KEEP
    create_app(settings)
    assert first in copies(settings)


def test_going_back_from_the_correction_keeps_it_too(settings, site):
    came_from(settings, "99.0.1")
    first = older(settings, f"before upgrade {__version__} -> 99.0.0", site - 3, 9)
    for i in range(KEEP - 1):
        older(settings, f"before upgrade {__version__} -> 99.0.1", site, 8 - i)
    made = svc.pre_upgrade(settings)
    assert made is not None and {first, made.name} <= set(copies(settings)) and len(copies(settings)) == KEEP


def test_the_copies_of_other_upgrades_go_by_their_age_as_before(settings, site):
    names = [older(settings, f"before upgrade 0.0.0.{i} -> 0.0.0.{i + 1}", 1, 20 - i) for i in range(KEEP + 1)]
    made = svc.pre_upgrade(settings)
    assert made is not None and list(copies(settings)) == [*names[2:], made.name]


def test_a_damaged_file_neither_stops_the_copy_nor_is_held(settings, site):
    first = older(settings, f"before upgrade {OLD} -> {__version__}", site, 9)
    for i in range(KEEP):
        p = svc.backups_dir(settings) / f"auto-pre-upgrade-2026010{i}-000000.zip"
        p.write_bytes(b"x")
        os.utime(p, (time.time() - (8 - i) * 86400,) * 2)
    made, failed = svc.pre_upgrade_copy(settings)
    left = {p.name for p in svc.backups_dir(settings).glob("*.zip")}
    assert failed is None and made is not None and {first, made.name} <= left and len(left) == KEEP


def test_a_copy_dated_ahead_of_the_clock_is_held_and_the_one_just_made_stays(settings, site):
    ahead = [older(settings, f"before upgrade {OLD} -> {__version__}", site - 3, -400 - i) for i in range(KEEP + 2)]
    made = svc.pre_upgrade(settings)
    left = copies(settings)
    assert made is not None and {ahead[0], ahead[-1], made.name} <= set(left) and len(left) == KEEP
