"""SCHEDULE-AREA-TARGET-2850: the number of its migration changed with the order of the releases (0284 on the first branch, then 0286, now 0287). A database that ran the file under
another number, or a file of another branch under this one, starts, has every table once and keeps the schedules that it has."""
from __future__ import annotations

import shutil

import pytest

from smplwise import db as dbmod

REAL = dbmod.MIGRATIONS_DIR
[OURS] = REAL.glob("*_schedule_targets.sql")
NUMBER = int(OURS.name[:4])
TABLES = {"schedule_targets", "schedule_target_places", "schedule_target_kinds", "schedule_target_excluded", "schedule_target_members", "schedule_target_runs"}
OTHER = "CREATE TABLE other_branch (a TEXT);\n"


def tables(database) -> set[str]:
    with database.connection(mode="read") as conn:
        return {r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type = 'table'")}


def test_the_number_follows_the_one_before_it_and_is_guarded():
    numbers = sorted(int(f.name[:4]) for f in REAL.glob("*.sql"))
    assert numbers.count(NUMBER) == 1 and NUMBER - 1 in numbers and OURS.name[:4] in dbmod.GUARDED_MIGRATIONS


# (the last number of the release that the branch stood on, the number there, its file): None is ours
@pytest.mark.parametrize("upto,at,text", [(283, 284, None), (283, 286, None), (285, 286, None), (285, 286, OTHER), (NUMBER - 1, NUMBER, OTHER)])
def test_a_database_that_ran_a_branch_starts_and_keeps_its_schedules(settings, tmp_path, monkeypatch, upto, at, text):
    older = tmp_path / "older"
    older.mkdir()
    for f in REAL.glob("*.sql"):
        if int(f.name[:4]) <= upto and f != OURS:
            shutil.copy(f, older / f.name)
    # the file as the branches had it, without IF NOT EXISTS
    (older / f"{at:04d}_of_a_branch.sql").write_text(text or OURS.read_text(encoding="utf-8").replace("IF NOT EXISTS ", ""), encoding="utf-8")
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", older)
    database = dbmod.Database(settings.db_path)
    database.migrate()
    assert (TABLES <= tables(database)) is (text is None)
    if text is None:
        with database.connection() as conn:
            conn.execute("INSERT INTO schedule_targets(id, schedule_id, slots_json, saved_by, saved_at) VALUES ('t', 's', '[\"off\"]', 'u', '2026-12-30T00:00:00Z')")
            conn.execute("INSERT INTO schedule_target_places(target_id, kind, place_id) VALUES ('t', 'floor', 'f2')")

    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", REAL)
    database.migrate()
    database.ensure_migration_objects()
    assert TABLES | {"arx_system_admins", "place_names"} <= tables(database)
    with database.connection(mode="read") as conn:
        assert conn.execute("SELECT COUNT(*) FROM schedule_target_places p JOIN schedule_targets t ON t.id = p.target_id").fetchone()[0] == int(text is None)
        assert {r[0] for r in conn.execute("SELECT version FROM schema_migrations")} >= {int(f.name[:4]) for f in REAL.glob("*.sql")}
    assert database.migrate() == [] and database.ensure_migration_objects() == []
