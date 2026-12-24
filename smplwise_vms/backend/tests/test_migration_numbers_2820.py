"""TRIAL-2820: the migrations of 2.82 were numbered 0271 to 0275 on their branches (SHIFT-ROSTER, SHIFT-ALERT,
SHIFT-MAINTENANCE, TENANT-DOCUMENTS). In the merged
tree they follow the last number of 2.81 without a gap. A database of 2.80 or of 2.81 gets all of them in one start; a database that ran a branch
recorded the same numbers for other files, so all of them are guarded."""

from __future__ import annotations

import re
import shutil

import pytest
from fastapi.testclient import TestClient

from smplwise import db as dbmod
from smplwise.main import create_app

REAL_MIGRATIONS = dbmod.MIGRATIONS_DIR
BRANCH = {"shift_roster": 271, "shift_alerts": 272, "tenant_documents": 275, "maintenance_shift": 273, "maintenance_finished_by": 274}
FILES = {name: next(REAL_MIGRATIONS.glob(f"*_{name}.sql")) for name in BRANCH}
NUMBERS = sorted(int(f.name[:4]) for f in REAL_MIGRATIONS.glob("*.sql"))
TABLES = {t for f in FILES.values() for t in re.findall(r"^CREATE TABLE (?:IF NOT EXISTS )?(\w+)", f.read_text(encoding="utf-8"), flags=re.M)}
INDEXES = {t for f in FILES.values() for t in re.findall(r"^CREATE (?:UNIQUE )?INDEX (?:IF NOT EXISTS )?(\w+)", f.read_text(encoding="utf-8"), flags=re.M)}


def _folder(tmp_path, last: int, extra: dict[str, str]):
    folder = tmp_path / "older"
    folder.mkdir()
    for f in REAL_MIGRATIONS.glob("*.sql"):
        if int(f.name[:4]) <= last:
            shutil.copy(f, folder / f.name)
    for name, text in extra.items():
        (folder / name).write_text(text, encoding="utf-8")
    return folder


def _has_columns(database) -> bool:
    with database.connection(mode="read") as conn:
        have = {r[1] for table in ("maint_tasks", "maint_records") for r in conn.execute(f"PRAGMA table_info({table})")}
    return {"due_time", "owner_team_id", "finished_by", "finished_by_name"} <= have


def _objects(database, kind: str) -> set[str]:
    with database.connection(mode="read") as conn:
        return {r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type = ?", (kind,))}


def test_the_sequence_has_no_gap_and_the_files_of_2_82_are_guarded():
    assert NUMBERS == list(range(1, NUMBERS[-1] + 1))
    assert {f.name[:4] for f in FILES.values()} <= set(dbmod.GUARDED_MIGRATIONS)
    assert len(TABLES) > 10 and INDEXES


@pytest.mark.parametrize("last", [268, 269], ids=["2.80", "2.81"])
def test_a_database_of_the_versions_before_gets_every_table_in_one_start(settings, tmp_path, monkeypatch, last):
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", _folder(tmp_path, last, {}))
    database = dbmod.Database(settings.db_path)
    assert database.migrate()[-1] == last
    assert not TABLES & _objects(database, "table")
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", REAL_MIGRATIONS)
    assert database.migrate() == [n for n in NUMBERS if n > last]
    TestClient(create_app(settings))
    assert TABLES <= _objects(database, "table") and INDEXES <= _objects(database, "index") and _has_columns(database)
    assert database.migrate() == [] and database.ensure_migration_objects() == []


@pytest.mark.parametrize("rows", [("shift_roster",), ("shift_roster", "shift_alerts"), ("shift_roster", "shift_alerts", "maintenance_shift", "maintenance_finished_by"), ("tenant_documents",)], ids="+".join)
def test_a_database_that_ran_a_branch_starts_with_every_table(settings, tmp_path, monkeypatch, rows):
    extra = {f"{BRANCH[r]:04d}_{r}.sql": FILES[r].read_text(encoding="utf-8") for r in rows}
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", _folder(tmp_path, 268, extra))
    database = dbmod.Database(settings.db_path)
    database.migrate()
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", REAL_MIGRATIONS)
    TestClient(create_app(settings))
    assert TABLES <= _objects(database, "table") and INDEXES <= _objects(database, "index") and _has_columns(database)
    assert database.migrate() == [] and database.ensure_migration_objects() == []
