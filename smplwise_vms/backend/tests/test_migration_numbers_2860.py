"""RELEASE-2860-TRAIN: the migration of 2.86 follows the last one of 2.85 (0283) without a gap. ARX-SYSTEM-ADMIN-2860 numbered it 0285 on its
branch, and other branches used 0284 for files of their own: a database that ran one of them still gets the table, and starts."""

from __future__ import annotations

import shutil

import pytest

from smplwise import db as dbmod

REAL_MIGRATIONS = dbmod.MIGRATIONS_DIR
LAST_2850 = 283
FILE = REAL_MIGRATIONS / "0284_arx_system_admins.sql"
TABLE = "arx_system_admins"


def _old(tmp_path, monkeypatch, settings):
    older = tmp_path / "older"
    older.mkdir()
    for f in REAL_MIGRATIONS.glob("*.sql"):
        if int(f.name[:4]) <= LAST_2850:
            shutil.copy(f, older / f.name)
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", older)
    return older, dbmod.Database(settings.db_path)


def _tables(database) -> set[str]:
    with database.connection(mode="read") as conn:
        return {r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type = 'table'")}


def test_the_number_follows_2_85_and_is_guarded():
    assert [f.name for f in REAL_MIGRATIONS.glob("*_arx_system_admins.sql")] == [FILE.name]
    numbers = sorted(int(f.name[:4]) for f in REAL_MIGRATIONS.glob("*.sql"))
    assert numbers[numbers.index(LAST_2850) + 1] == LAST_2850 + 1 and FILE.name[:4] in dbmod.GUARDED_MIGRATIONS


@pytest.mark.parametrize("case", ["2.85", "its branch, 0285", "0284 of another branch"])
def test_a_database_gets_the_table_once(settings, tmp_path, monkeypatch, case):
    older, database = _old(tmp_path, monkeypatch, settings)
    if case == "its branch, 0285":  # as the branch wrote it: without IF NOT EXISTS
        (older / "0285_arx_system_admins.sql").write_text(FILE.read_text(encoding="utf-8").replace("IF NOT EXISTS ", ""), encoding="utf-8")
    elif case == "0284 of another branch":
        (older / "0284_other.sql").write_text("CREATE TABLE other_branch (a TEXT);\n", encoding="utf-8")
    database.migrate()
    assert (TABLE in _tables(database)) == (case == "its branch, 0285")
    if TABLE in _tables(database):
        with database.connection() as conn:
            conn.execute(f"INSERT INTO {TABLE}(user_id, state, binding_id, at) VALUES('u', 'appointed', 'b', '2026-12-30T00:00:00Z')")
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", REAL_MIGRATIONS)
    applied = database.migrate()
    added = database.ensure_migration_objects()
    assert (LAST_2850 + 1 in applied) == (case != "0284 of another branch") and bool(added) == (case == "0284 of another branch")
    assert TABLE in _tables(database)
    with database.connection(mode="read") as conn:
        assert conn.execute(f"SELECT COUNT(*) FROM {TABLE}").fetchone()[0] == (1 if case == "its branch, 0285" else 0)
    assert database.migrate() == [] and database.ensure_migration_objects() == []
