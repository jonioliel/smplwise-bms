"""RELEASE-2740-TRAIN: TENANTS-COMMITTEE-SCREEN-2740 numbered its migration 0254 on its branch (cut from 2.71, before 2.73 took 0254 for
the amount by size and 0255 for the number watch). The train gives it 0256 (0256_tenants_committee.sql).

A database that ran a pilot build of the row recorded 254 for the committee tables. On the train its 0254 is skipped (254 is recorded) and
the start-up guard of 0254 adds the amount-by-size columns (RELEASE-2730-TRAIN's guard); 0255 runs; 0256 runs again over tables that are
already there (every statement of the file is IF NOT EXISTS). 0256 is guarded as well (db.GUARDED_MIGRATIONS): a database that recorded
256 for another file - a later row's pilot numbered the same way - still gets the committee tables, their indexes and their two triggers
from the start-up guard instead of a module that fails on its first read."""

from __future__ import annotations

import shutil

from fastapi.testclient import TestClient

from smplwise import db as dbmod
from smplwise.main import create_app

REAL_MIGRATIONS = dbmod.MIGRATIONS_DIR
PAY = "0254_tenants_pay_by_size.sql"
WATCH = "0255_tenants_number_watch.sql"
COMMITTEE = "0256_tenants_committee.sql"
PAY_COLUMNS = (("tenant_units", "area_centi"), ("tenant_charges", "split"), ("tenant_charges", "kind_amounts_json"),
               ("tenant_charges", "area_rate_minor"), ("tenant_charge_units", "amount_due_minor"), ("tenant_charge_units", "area_centi"))
WATCH_COLUMNS = tuple(("tenant_cards", c) for c in ("phone_changed_at", "phone_changed_by", "same_person_at", "same_person_by"))
TABLES = ("tenant_committee_devices", "tenant_committee_members")
TRIGGERS = ("tenant_committee_card_purged", "tenant_committee_device_ends")
INDEXES = ("idx_tenant_committee_devices_device", "idx_tenant_committee_members_building", "uq_tenant_committee_devices_live",
           "uq_tenant_committee_members_live")
# the real migrations numbered after this train's one (a later train adds more; these tests must not assume 0256 is the last one)
LATER = sorted(n for n in (int(f.name.split("_", 1)[0]) for f in REAL_MIGRATIONS.glob("*.sql")) if n > 256)


def _columns(conn, table: str) -> set[str]:
    return {r[1] for r in conn.execute(f"PRAGMA table_info({table})")}


def _has(conn, pairs) -> list[bool]:
    return [col in _columns(conn, table) for table, col in pairs]


def _objects(conn, kind: str, names) -> list[str]:
    """The ones of `names` that exist as a `kind` (table / index / trigger)."""
    have = {r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type = ?", (kind,))}
    return sorted(n for n in names if n in have)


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


def _committee_pilot(tmp_path):
    """The row's pilot build: the real files below 0254 and the committee file as its provisional 0254."""
    return _folder(tmp_path, 254, {"0254_tenants_committee.sql": (REAL_MIGRATIONS / COMMITTEE).read_text(encoding="utf-8")})


def test_the_committee_migration_is_0256_guarded_and_alone_on_its_number():
    names = sorted(f.name for f in REAL_MIGRATIONS.glob("025[4-6]_*.sql"))
    assert names == [PAY, WATCH, COMMITTEE], names
    assert "0256" in dbmod.GUARDED_MIGRATIONS
    numbers = [f.name[:4] for f in REAL_MIGRATIONS.glob("*.sql")]
    assert sorted(n for n in set(numbers) if numbers.count(n) > 1) == []


def test_a_database_that_ran_the_committee_pilot_as_0254_starts_with_every_rows_objects(settings, tmp_path, monkeypatch):
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", _committee_pilot(tmp_path))
    database = dbmod.Database(settings.db_path)
    assert database.migrate()[-1] == 254
    with database.connection() as conn:
        assert _objects(conn, "table", TABLES) == list(TABLES) and not any(_has(conn, PAY_COLUMNS)), "the pilot: the committee under 254"
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", REAL_MIGRATIONS)
    TestClient(create_app(settings))  # the start-up: the migrations, then the schema guard - nothing fails, no SchemaIncomplete
    with database.connection() as conn:
        assert all(_has(conn, PAY_COLUMNS)), "the start-up guard added the columns of the train's 0254"
        assert all(_has(conn, WATCH_COLUMNS)), "0255 ran"
        assert _objects(conn, "table", TABLES) == list(TABLES)
        assert _objects(conn, "trigger", TRIGGERS) == list(TRIGGERS)
        assert _objects(conn, "index", INDEXES) == list(INDEXES)
        assert {v for (v,) in conn.execute("SELECT version FROM schema_migrations")} >= {254, 255, 256, *LATER}
    assert database.ensure_migration_objects() == [], "idempotent"


def test_after_the_committee_pilot_the_runner_then_the_guard_add_exactly_the_missing_columns(settings, tmp_path, monkeypatch):
    """The same history, step by step: the runner first (0255, 0256 over its own tables, and later - nothing fails), then the guard adds
    exactly 0254's columns that are still missing: five. TENANTS-UNIT-KIND-PARKING-2740's 0257 rebuilds tenant_units with every column,
    area_centi included (its copy takes the column NULL where the table has none, as here), so that one is there before the guard."""
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", _committee_pilot(tmp_path))
    database = dbmod.Database(settings.db_path)
    database.migrate()
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", REAL_MIGRATIONS)
    assert database.migrate() == [255, 256, *LATER]
    assert 257 in LATER, "the parking rebuild is one of the later migrations"
    with database.connection(mode="read") as conn:
        assert _has(conn, (("tenant_units", "area_centi"),)) == [True], "0257 wrote the units table with area_centi"
    assert sorted(database.ensure_migration_objects()) == sorted(f"{t}.{c}" for t, c in PAY_COLUMNS if t != "tenant_units")
    with database.connection(mode="read") as conn:
        assert all(_has(conn, PAY_COLUMNS))
    assert database.ensure_migration_objects() == []


def test_a_database_that_recorded_256_for_another_file_gets_the_committee_tables_from_the_guard(settings, tmp_path, monkeypatch):
    """Another row's pilot numbered its file 0256: the train's 0256 is skipped (256 is recorded) and the start-up guard creates the committee
    tables, then their indexes and triggers. Red before 0256 joined db.GUARDED_MIGRATIONS (nothing created them)."""
    other = "-- a pilot of another row, numbered 0256 on its branch\nCREATE TABLE IF NOT EXISTS other_row_pilot (id TEXT PRIMARY KEY);\n"
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", _folder(tmp_path, 256, {"0256_other_row_pilot.sql": other}))
    database = dbmod.Database(settings.db_path)
    assert database.migrate()[-1] == 256
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", REAL_MIGRATIONS)
    assert database.migrate() == LATER
    with database.connection() as conn:
        assert _objects(conn, "table", TABLES) == [], "the train's 0256 did not run"
    assert sorted(database.ensure_migration_objects()) == list(TABLES)
    with database.connection() as conn:
        assert _objects(conn, "table", TABLES) == list(TABLES)
        assert _objects(conn, "trigger", TRIGGERS) == list(TRIGGERS)
        assert _objects(conn, "index", INDEXES) == list(INDEXES)
    assert database.ensure_migration_objects() == [], "idempotent"


def test_the_normal_history_is_unchanged(settings):
    database = dbmod.Database(settings.db_path)
    applied = database.migrate()
    assert {254, 255, 256} <= set(applied)
    assert database.ensure_migration_objects() == []
    with database.connection() as conn:
        assert all(_has(conn, PAY_COLUMNS)) and all(_has(conn, WATCH_COLUMNS))
        assert _objects(conn, "table", TABLES) == list(TABLES) and _objects(conn, "trigger", TRIGGERS) == list(TRIGGERS)
