"""RELEASE-2750-TRAIN: TENANTS-NUMBER-CHANGE-CLOCK-2750 numbered its migration 0271 on its branch (provisional; the branch was cut from
2.73, which ended at 0255). The train gives it the next free number after 2.74's 0258: 0259 (0259_tenants_number_clock.sql, four nullable
INTEGER columns, `ADD COLUMN` only).

A database that ran a pilot build of the row recorded 271 for the four columns. On the train 259 is not recorded, so the runner runs
0259 over columns that are already there: unguarded, its first `ALTER TABLE` fails ("duplicate column name") and the add-on does not
start. 0259 is guarded (db.GUARDED_MIGRATIONS): the runner leaves out the columns that are present, and the start-up guard adds the
columns to a database that recorded 259 for another file (a later row's pilot numbered the same way).

Such a pilot database keeps 271 recorded: a real migration numbered 0271 later is skipped there unless it is guarded too (the train's
change note says so); the tests leave a later real 0271 out of what they expect the runner to apply."""

from __future__ import annotations

import shutil

from fastapi.testclient import TestClient

from smplwise import db as dbmod
from smplwise.main import create_app

REAL_MIGRATIONS = dbmod.MIGRATIONS_DIR
CLOCK = "0259_tenants_number_clock.sql"
PILOT = "0271_tenants_number_clock.sql"
CLOCK_COLUMNS = (("tenant_cards", "phone_changed_us"), ("tenant_privacy_requests", "created_us"), ("tenant_inquiries", "created_us"),
                 ("tenant_payment_reports", "reported_us"))
# the real migrations numbered after this train's one (a later train adds more; these tests must not assume 0259 is the last one)
LATER = sorted(n for n in (int(f.name.split("_", 1)[0]) for f in REAL_MIGRATIONS.glob("*.sql")) if n > 259)


def _columns(conn, table: str) -> set[str]:
    return {r[1] for r in conn.execute(f"PRAGMA table_info({table})")}


def _has(conn, pairs) -> list[bool]:
    return [col in _columns(conn, table) for table, col in pairs]


def _recorded(database) -> set[int]:
    with database.connection(mode="read") as conn:
        return {v for (v,) in conn.execute("SELECT version FROM schema_migrations")}


def _folder(tmp_path, below: int, extra: dict[str, str]):
    """A migrations folder: every real file numbered below `below`, plus `extra` (file name -> its text)."""
    folder = tmp_path / "pilot"
    folder.mkdir()
    for f in REAL_MIGRATIONS.glob("*.sql"):
        if int(f.name.split("_", 1)[0]) < below:
            shutil.copy(f, folder / f.name)
    for name, text in extra.items():
        (folder / name).write_text(text, encoding="utf-8")
    return folder


def _clock_pilot(tmp_path):
    """The row's pilot build: the real files of its base (2.73: up to 0255) and the clock file as its provisional 0271."""
    return _folder(tmp_path, 256, {PILOT: (REAL_MIGRATIONS / CLOCK).read_text(encoding="utf-8")})


def test_the_number_clock_migration_is_0259_guarded_and_the_sequence_has_no_gap():
    assert sorted(f.name for f in REAL_MIGRATIONS.glob("*_tenants_number_clock.sql")) == [CLOCK]
    assert "0259" in dbmod.GUARDED_MIGRATIONS
    numbers = sorted(int(f.name[:4]) for f in REAL_MIGRATIONS.glob("*.sql"))
    assert numbers == list(range(1, numbers[-1] + 1)), "0001 to the last, no gap and no two files on one number"


def test_a_database_that_ran_the_clock_pilot_as_0271_starts_with_the_four_columns(settings, tmp_path, monkeypatch):
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", _clock_pilot(tmp_path))
    database = dbmod.Database(settings.db_path)
    assert database.migrate()[-1] == 271
    with database.connection(mode="read") as conn:
        assert all(_has(conn, CLOCK_COLUMNS)), "the pilot: the four columns under 271"
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", REAL_MIGRATIONS)
    assert database.migrate() == [256, 257, 258, 259, *(n for n in LATER if n != 271)], "0259 runs over the present columns"
    TestClient(create_app(settings))  # the start-up: the migrations, then the schema guard - nothing fails, no SchemaIncomplete
    with database.connection(mode="read") as conn:
        assert all(_has(conn, CLOCK_COLUMNS))
    assert {256, 257, 258, 259, 271} <= _recorded(database)
    assert database.ensure_migration_objects() == [], "idempotent"


def test_a_database_that_recorded_259_for_another_file_gets_the_columns_from_the_guard(settings, tmp_path, monkeypatch):
    """Another row's pilot numbered its file 0259: the train's 0259 is skipped (259 is recorded) and the start-up guard adds the four
    columns. Red before 0259 joined db.GUARDED_MIGRATIONS (nothing added them)."""
    other = "-- a pilot of another row, numbered 0259 on its branch\nCREATE TABLE IF NOT EXISTS other_row_pilot (id TEXT PRIMARY KEY);\n"
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", _folder(tmp_path, 259, {"0259_other_row_pilot.sql": other}))
    database = dbmod.Database(settings.db_path)
    assert database.migrate()[-1] == 259
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", REAL_MIGRATIONS)
    assert database.migrate() == LATER
    with database.connection(mode="read") as conn:
        assert not any(_has(conn, CLOCK_COLUMNS)), "the train's 0259 did not run"
    assert sorted(database.ensure_migration_objects()) == sorted(f"{t}.{c}" for t, c in CLOCK_COLUMNS)
    with database.connection(mode="read") as conn:
        assert all(_has(conn, CLOCK_COLUMNS))
    assert database.ensure_migration_objects() == [], "idempotent"


def test_the_normal_history_is_unchanged(settings):
    database = dbmod.Database(settings.db_path)
    assert {256, 257, 258, 259} <= set(database.migrate())
    assert database.ensure_migration_objects() == []
    with database.connection(mode="read") as conn:
        assert all(_has(conn, CLOCK_COLUMNS))
