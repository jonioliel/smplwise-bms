"""UPGRADE-PROOF-2790: a start that ends between two migrations, or inside one, and the start after it. Whatever was in is in once, whatever was
not is not there at all, and the database ends as the one of an upgrade that was not cut. The whole proof, on two releases and with the process
killed, is scripts/upgrade_proof.py; this is the part that needs one release only. Every name is invented."""
from __future__ import annotations

import shutil
import sqlite3

import pytest

from smplwise import db as dbmod
from test_energy_store import add_meter

BEFORE = 262  # what 2.78.0 has
NEWER = sorted(int(f.name[:4]) for f in dbmod.MIGRATIONS_DIR.glob("*.sql") if int(f.name[:4]) > BEFORE)


def _schema(database: dbmod.Database) -> dict[str, list]:
    with database.connection(mode="read") as conn:
        return {"objects": [tuple(r) for r in conn.execute("SELECT type, name, sql FROM sqlite_master ORDER BY type, name")],
                "versions": [r[0] for r in conn.execute("SELECT version FROM schema_migrations ORDER BY version")],
                "epochs": [tuple(r) for r in conn.execute("SELECT id, meter_id, ratio FROM energy_meter_epochs ORDER BY id")]}


@pytest.fixture(scope="module")
def older(tmp_path_factory):
    """A 2.78 database with a meter that was replaced before there were ratios, and the folder of its migrations."""
    root = tmp_path_factory.mktemp("at-278")
    folder = root / "migrations"
    folder.mkdir()
    for f in dbmod.MIGRATIONS_DIR.glob("*.sql"):
        if int(f.name[:4]) <= BEFORE:
            shutil.copy(f, folder / f.name)
    keep = dbmod.MIGRATIONS_DIR
    dbmod.MIGRATIONS_DIR = folder
    try:
        database = dbmod.Database(root / "old.db")
        assert database.migrate()[-1] == BEFORE
        meter = add_meter(database, "Meter 1")
        with database.connection() as conn:
            conn.execute("UPDATE energy_meter_epochs SET ended_at = '2025-01-01T00:00:00Z' WHERE meter_id = ?", (meter,))
            conn.execute("INSERT INTO energy_meter_epochs(id, meter_id, started_at, reason, source_ref, created_at) VALUES ('second', ?, '2025-01-01T00:00:00Z', 'replaced', 'sensor.second', '2025-01-01T00:00:00Z')", (meter,))
        with sqlite3.connect(database.path) as conn:
            conn.execute("PRAGMA wal_checkpoint(TRUNCATE)")
    finally:
        dbmod.MIGRATIONS_DIR = keep
    return root / "old.db"


@pytest.fixture(scope="module")
def whole(older, tmp_path_factory):
    path = tmp_path_factory.mktemp("whole") / "db.db"
    shutil.copy(older, path)
    database = dbmod.Database(path)
    assert database.migrate() == NEWER
    assert database.ensure_migration_objects() == [] and database.migrate() == []
    return _schema(database)



@pytest.mark.parametrize("number", NEWER)
@pytest.mark.parametrize("where", ["before", "inside"])
def test_a_cut_upgrade_goes_on_where_it_stopped(older, whole, tmp_path, monkeypatch, number, where):
    path = tmp_path / "db.db"
    shutil.copy(older, path)
    database = dbmod.Database(path)
    folder = tmp_path / "migrations"  # the same files, and the one that is cut ends in a statement that fails: its COMMIT is never reached
    shutil.copytree(dbmod.MIGRATIONS_DIR, folder)
    file = next(folder.glob(f"{number:04d}_*.sql"))
    text = file.read_text(encoding="utf-8")
    file.write_text(("SELECT the_power_went();\n" + text) if where == "before" else text + "\nSELECT the_power_went();\n", encoding="utf-8")
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", folder)
    with pytest.raises(sqlite3.OperationalError, match="the_power_went"):
        database.migrate()
    left = _schema(database)
    assert [v for v in left["versions"] if v > BEFORE] == [v for v in NEWER if v < number]
    with database.connection(mode="read") as conn:
        assert conn.execute("PRAGMA integrity_check").fetchone()[0] == "ok"

    monkeypatch.undo()
    assert dbmod.Database(path).migrate() == [v for v in NEWER if v >= number]
    again = dbmod.Database(path)
    assert again.ensure_migration_objects() == [] and again.migrate() == []
    assert _schema(again) == whole
