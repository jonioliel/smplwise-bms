"""RELEASE-2730-TRAIN: two 2.73 rows numbered their migration 0254 on their branches. The train kept 0254 for TENANTS-PAY-BY-SIZE-2730
(0254_tenants_pay_by_size.sql) and gave TENANTS-PRIVACY-PHONE-SWAP-2730 0255 (0255_tenants_number_watch.sql). A database that ran a pilot
build of either row recorded 254 for that row's own file. Without a guard, one that ran the PHONE-SWAP pilot skips the train's 0254 (254 is
recorded) and fails on 0255's first ALTER (duplicate column): the add-on does not start. Both numbers are guarded (db.GUARDED_MIGRATIONS):
0255 skips a column that is already there, and the start-up guard adds the columns of a 0254 that was recorded for the other file."""

from __future__ import annotations

import shutil

from fastapi.testclient import TestClient

from smplwise import db as dbmod
from smplwise.main import create_app

REAL_MIGRATIONS = dbmod.MIGRATIONS_DIR
PAY = "0254_tenants_pay_by_size.sql"
WATCH = "0255_tenants_number_watch.sql"
PAY_COLUMNS = (("tenant_units", "area_centi"), ("tenant_charges", "split"), ("tenant_charges", "kind_amounts_json"),
               ("tenant_charges", "area_rate_minor"), ("tenant_charge_units", "amount_due_minor"), ("tenant_charge_units", "area_centi"))
WATCH_COLUMNS = tuple(("tenant_cards", c) for c in ("phone_changed_at", "phone_changed_by", "same_person_at", "same_person_by"))
# the real migrations numbered after this train's two (a later train adds more; these tests must not assume 0255 is the last one)
LATER = sorted(n for n in (int(f.name.split("_", 1)[0]) for f in REAL_MIGRATIONS.glob("*.sql")) if n > 255)


def _columns(conn, table: str) -> set[str]:
    return {r[1] for r in conn.execute(f"PRAGMA table_info({table})")}


def _has(conn, pairs) -> list[bool]:
    return [col in _columns(conn, table) for table, col in pairs]


def _pilot(tmp_path, source: str):
    """The migrations folder of a pilot build: every real file below 0254, and `source`'s content as that row's provisional 0254."""
    folder = tmp_path / "pilot"
    folder.mkdir()
    for f in REAL_MIGRATIONS.glob("*.sql"):
        if int(f.name.split("_", 1)[0]) < 254:
            shutil.copy(f, folder / f.name)
    shutil.copy(REAL_MIGRATIONS / source, folder / ("0254_" + source.split("_", 1)[1]))
    return folder


def test_the_train_numbers_are_the_files_real_numbers_and_both_are_guarded():
    names = sorted(f.name for f in REAL_MIGRATIONS.glob("025[45]_*.sql"))
    assert names == [PAY, WATCH], names
    assert {"0254", "0255"} <= set(dbmod.GUARDED_MIGRATIONS)


def test_a_database_that_ran_the_phone_swap_pilot_as_0254_starts_and_gets_both_rows_columns(settings, tmp_path, monkeypatch):
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", _pilot(tmp_path, WATCH))
    database = dbmod.Database(settings.db_path)
    assert database.migrate()[-1] == 254
    with database.connection() as conn:
        assert all(_has(conn, WATCH_COLUMNS)) and not any(_has(conn, PAY_COLUMNS)), "the pilot: the watch columns under 254"
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", REAL_MIGRATIONS)
    TestClient(create_app(settings))  # the start-up: the migrations, then the schema guard - no duplicate column, no SchemaIncomplete
    with database.connection() as conn:
        assert all(_has(conn, WATCH_COLUMNS)), "0255 ran without adding its columns again"
        assert all(_has(conn, PAY_COLUMNS)), "the start-up guard added the columns of the train's 0254"
        assert {v for (v,) in conn.execute("SELECT version FROM schema_migrations")} >= {254, 255, *LATER}
    assert database.ensure_migration_objects() == [], "idempotent"


def test_the_guard_alone_names_the_six_columns_it_adds(settings, tmp_path, monkeypatch):
    """The same history, step by step: the runner first (0255 and later, nothing fails), then the guard adds exactly 0254's columns that
    are still missing. TENANTS-UNIT-KIND-PARKING-2740: a later migration that rebuilds tenant_units (the wider kind check) writes the
    table with all its columns, area_centi included, so the guard may find that one there already; the other five are always its own."""
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", _pilot(tmp_path, WATCH))
    database = dbmod.Database(settings.db_path)
    database.migrate()
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", REAL_MIGRATIONS)
    assert database.migrate() == [255, *LATER]
    with database.connection(mode="read") as conn:
        missing = [f"{t}.{c}" for (t, c), there in zip(PAY_COLUMNS, _has(conn, PAY_COLUMNS), strict=True) if not there]
    assert set(missing) >= {f"{t}.{c}" for t, c in PAY_COLUMNS if t != "tenant_units"}, missing
    assert sorted(database.ensure_migration_objects()) == sorted(missing)
    with database.connection(mode="read") as conn:
        assert all(_has(conn, PAY_COLUMNS))
    assert database.ensure_migration_objects() == []


def test_a_database_that_ran_the_pay_by_size_pilot_as_0254_starts_unchanged(settings, tmp_path, monkeypatch):
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", _pilot(tmp_path, PAY))
    database = dbmod.Database(settings.db_path)
    assert database.migrate()[-1] == 254
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", REAL_MIGRATIONS)
    assert database.migrate() == [255, *LATER]
    assert database.ensure_migration_objects() == []
    with database.connection() as conn:
        assert all(_has(conn, PAY_COLUMNS)) and all(_has(conn, WATCH_COLUMNS))


def test_the_normal_history_is_unchanged(settings):
    database = dbmod.Database(settings.db_path)
    applied = database.migrate()
    assert 254 in applied and 255 in applied
    assert database.ensure_migration_objects() == []
    with database.connection() as conn:
        assert all(_has(conn, PAY_COLUMNS)) and all(_has(conn, WATCH_COLUMNS))
