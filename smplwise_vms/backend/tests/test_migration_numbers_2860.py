"""RELEASE-2860-TRAIN: the two migrations of 2.86 follow the last one of 2.85 (0283) without a gap. On their branches ARX-SYSTEM-ADMIN-2860 numbered
its file 0285 and RENAME-PLACES-2860 numbered its file 0287, and other branches used 0284 for files of their own: a database that ran one of them still
gets the tables and the columns, keeps what it has, and starts."""

from __future__ import annotations

import shutil

import pytest

from smplwise import db as dbmod

REAL_MIGRATIONS = dbmod.MIGRATIONS_DIR
LAST_2850 = 283
ADMINS = REAL_MIGRATIONS / "0284_arx_system_admins.sql"
NAMES = REAL_MIGRATIONS / "0285_place_names.sql"
OTHER = "CREATE TABLE other_branch (a TEXT);\n"
# what the database ran: the number and the text of the file there; which of the two numbers are recorded for something else and come from the guard
CASES = {
    "2.85": ({}, set()),
    "the administrators as 0285": ({"0285_arx_system_admins.sql": ADMINS}, {285}),
    "the names as 0287": ({"0287_place_names.sql": NAMES}, set()),
    "both branches": ({"0285_arx_system_admins.sql": ADMINS, "0287_place_names.sql": NAMES}, set()),
    "0284 of another branch": ({"0284_other.sql": OTHER}, {284}),
}


def _has(database) -> dict[str, bool]:
    with database.connection(mode="read") as conn:
        tables = {r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type = 'table'")}
        columns = {t: {r[1] for r in conn.execute(f"PRAGMA table_info({t})")} for t in ("ha_floors", "ha_areas")}
    return {"admins": "arx_system_admins" in tables, "names": "place_names" in tables, "floors": "source_name" in columns["ha_floors"], "areas": "source_name" in columns["ha_areas"]}


def test_the_numbers_follow_2_85_and_are_guarded():
    assert [f.name for n in ("arx_system_admins", "place_names") for f in REAL_MIGRATIONS.glob(f"*_{n}.sql")] == [ADMINS.name, NAMES.name]
    numbers = sorted(int(f.name[:4]) for f in REAL_MIGRATIONS.glob("*.sql"))
    at = numbers.index(LAST_2850)
    assert numbers[at + 1:at + 3] == [LAST_2850 + 1, LAST_2850 + 2] and {ADMINS.name[:4], NAMES.name[:4]} <= set(dbmod.GUARDED_MIGRATIONS)


@pytest.mark.parametrize("case", CASES)
def test_a_database_gets_everything_once(settings, tmp_path, monkeypatch, case):
    files, guarded = CASES[case]
    older = tmp_path / "older"
    older.mkdir()
    for f in REAL_MIGRATIONS.glob("*.sql"):
        if int(f.name[:4]) <= LAST_2850:
            shutil.copy(f, older / f.name)
    for name, text in files.items():  # a branch may have written its table without IF NOT EXISTS
        (older / name).write_text(text if isinstance(text, str) else text.read_text(encoding="utf-8").replace("IF NOT EXISTS ", ""), encoding="utf-8")
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", older)
    database = dbmod.Database(settings.db_path)
    database.migrate()
    had = {"admins": "0285_arx_system_admins.sql" in files, "names": "0287_place_names.sql" in files}
    before = _has(database)
    assert before == {"admins": had["admins"], "names": had["names"], "floors": had["names"], "areas": had["names"]}
    with database.connection() as conn:
        if had["admins"]:
            conn.execute("INSERT INTO arx_system_admins(user_id, state, binding_id, at) VALUES('u', 'appointed', 'b', '2026-12-30T00:00:00Z')")
        if had["names"]:
            conn.execute("INSERT INTO place_names(kind, place_id, name, source_name, updated_at) VALUES('floor', 'f1', 'ours', 'theirs', '2026-12-30T00:00:00Z')")

    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", REAL_MIGRATIONS)
    applied = set(database.migrate())
    added = database.ensure_migration_objects()

    recorded = {int(n[:4]) for n in files}
    assert {284, 285} & applied == {284, 285} - recorded
    # a number that a later release gave to a file of its own is recorded here for another one, so that file comes from the guard too
    later = (recorded - {284, 285}) & {int(f.name[:4]) for f in REAL_MIGRATIONS.glob("*.sql")}
    assert bool(added) == bool(guarded | later)
    assert all(_has(database).values())
    with database.connection(mode="read") as conn:
        assert conn.execute("SELECT COUNT(*) FROM arx_system_admins").fetchone()[0] == int(had["admins"])
        assert conn.execute("SELECT COUNT(*) FROM place_names").fetchone()[0] == int(had["names"])
    assert database.migrate() == [] and database.ensure_migration_objects() == []
