"""Migration files: unique numbers (two branches must never both ship an NNNN), and the T082 groups migration applied
to a database that already holds groups keeps them (revision 1) and the API works on them at once."""
from __future__ import annotations

import json
import shutil
from collections import Counter

from fastapi.testclient import TestClient

from smplwise import db as dbmod
from smplwise.main import create_app


def test_migration_numbers_are_unique():
    numbers = [int(f.name.split("_", 1)[0]) for f in dbmod.MIGRATIONS_DIR.glob("*.sql")]
    dup = sorted(n for n, k in Counter(numbers).items() if k > 1)
    assert not dup, f"duplicate migration numbers: {dup}"


def test_review_m2_the_start_up_guard_creates_the_objects_of_0036_and_0037_whatever_schema_migrations_says(settings, caplog):
    """A database that recorded 36 and 37 from ANOTHER numbering (another branch shipped those numbers first) never runs ours:
    the alarm tables, ha_entities.config_entry_id and user_prefs are missing while schema_migrations says done. Start-up
    verifies the objects themselves, creates what is missing, warns, and is idempotent."""
    import logging

    database = dbmod.Database(settings.db_path)
    applied = database.migrate()
    assert 36 in applied and 37 in applied
    assert database.ensure_migration_objects() == [], "a healthy database: nothing to do, nothing logged"
    with database.connection() as conn:
        conn.execute("INSERT INTO ha_entities(entity_id, domain, state_seen_at, first_seen_at, updated_at) VALUES ('switch.x', 'switch', 't', 't', 't')")
        for t in ("alarm_zone_overrides", "alarm_panel_codes", "alarm_user_policy", "alarm_lockouts", "user_prefs"):
            conn.execute(f"DROP TABLE {t}")
        conn.execute("ALTER TABLE ha_entities DROP COLUMN config_entry_id")
        assert {v for (v,) in conn.execute("SELECT version FROM schema_migrations")} >= {36, 37}
    assert database.migrate() == [], "recorded as applied: the migrations do not run again"
    with caplog.at_level(logging.WARNING, logger="smplwise"):
        c = TestClient(create_app(settings))
    assert any("schema guard created" in r.getMessage() and "user_prefs" in r.getMessage() for r in caplog.records)
    with database.connection() as conn:
        tables = {r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type = 'table'")}
        assert {"alarm_zone_overrides", "alarm_panel_codes", "alarm_user_policy", "alarm_lockouts", "user_prefs"} <= tables
        assert "config_entry_id" in {r[1] for r in conn.execute("PRAGMA table_info(ha_entities)")}
        assert conn.execute("SELECT entity_id FROM ha_entities").fetchone()[0] == "switch.x", "existing rows are untouched"
        conn.execute("INSERT INTO user_prefs(user_id, key, value_json, updated_at) VALUES ('u', 'nav.order', '[]', 't')")  # and they work
        conn.execute("INSERT INTO alarm_lockouts(key, until_epoch) VALUES ('user:u', 1.0)")
    assert database.ensure_migration_objects() == [], "idempotent"
    assert c.get("/api/v1/alarm/panels").status_code in (200, 403) and c.get("/api/v1/me/prefs").status_code == 200


def test_group_revision_migration_on_existing_groups(settings, tmp_path, monkeypatch):
    real = dbmod.MIGRATIONS_DIR
    target = next(f for f in real.glob("*.sql") if f.name.endswith("_group_revision.sql"))
    number = int(target.name.split("_", 1)[0])
    older = tmp_path / "older"
    older.mkdir()
    for f in real.glob("*.sql"):
        if int(f.name.split("_", 1)[0]) < number:
            shutil.copy(f, older / f.name)
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", older)
    database = dbmod.Database(settings.db_path)
    database.migrate()
    with database.connection() as conn:
        conn.execute("INSERT INTO groups(id, name, created_at, created_by) VALUES ('g-old', 'קבוצה ותיקה', '2026-01-01T00:00:00Z', 'x')")
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", real)
    assert number in dbmod.Database(settings.db_path).migrate()
    with database.connection() as conn:
        row = conn.execute("SELECT revision, updated_at FROM groups WHERE id = 'g-old'").fetchone()
    assert row["revision"] == 1 and row["updated_at"] is None
    c = TestClient(create_app(settings))
    g = c.get("/api/v1/access/groups").json()["groups"]
    assert [(x["id"], x["revision"]) for x in g] == [("g-old", 1)]
    assert c.patch("/api/v1/access/groups/g-old", json={"name": "שם חדש", "revision": 1}).json()["revision"] == 2


def test_0050_nvr_stream_changes_on_a_0049_database(settings, tmp_path, monkeypatch):
    """CR-020 S2: 0050 adds the stream columns to an nvr_changes log that already has rows (defaults, no data lost), enforces
    one pending change per recorder + stream, and strips the removed permission nvr.config.stream from stored custom roles
    (their revision and the permission revision move; an untouched role stays as it was)."""
    import sqlite3

    import pytest

    real = dbmod.MIGRATIONS_DIR
    older = tmp_path / "older"
    older.mkdir()
    for f in real.glob("*.sql"):
        if int(f.name.split("_", 1)[0]) < 50:
            shutil.copy(f, older / f.name)
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", older)
    database = dbmod.Database(settings.db_path)
    database.migrate()
    with database.connection() as conn:
        conn.execute("INSERT INTO nvr_changes(id, kind, permission, target, path, before_xml, after_xml, status, note, created_at) "
                     "VALUES ('old', 'osd', 'nvr.config.osd', 'osd-1', '/ISAPI/x', '<a/>', '<b/>', 'applied', '', '2026-09-01T00:00:00Z')")
        for rid, perms, sens in (("r-stream", ["map.read"], ["nvr.config.stream", "nvr.config.osd"]), ("r-both", ["map.read", "nvr.config.stream"], ["nvr.config.stream"]),
                                 ("r-plain", ["map.read"], ["nvr.config.osd"])):
            conn.execute("INSERT INTO custom_roles(id, name_he, permissions_json, sensitive_json, created_at, updated_at) VALUES (?, ?, ?, ?, 't', 't')",
                         (rid, rid, json.dumps(perms), json.dumps(sens)))
        rev = dbmod.permission_revision(conn)
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", real)
    applied = dbmod.Database(settings.db_path).migrate()
    # integ/263 (2.6.3): the property, not a literal list - every migration from 0050 up to the newest file runs once, in order,
    # with no gap (0088 detail, 0089 RFQ + the single ticket_outbox rebuild, 0090 map element, 0091 number verification,
    # 0092 quick-reply template data migration, 0093 app secrets, ... follow the CR-038 and earlier numbers)
    assert applied == sorted(n for n in (int(f.name[:4]) for f in dbmod.MIGRATIONS_DIR.glob('*.sql')) if n >= 50) and applied[-1] >= 93, applied  # USR1-263: every file, in order (0094 is reserved for TKWISECRYPT; contiguity is release_check's job)
    with database.connection() as conn:
        old = dict(conn.execute("SELECT * FROM nvr_changes WHERE id = 'old'").fetchone())
        assert (old["recorder_id"], old["camera_id"], old["stream_ref"], old["reboot_required"], old["batch_id"], old["status"], old["before_xml"]) == ("nvr-1", None, None, 0, None, "applied", "<a/>")
        roles = {r["id"]: (json.loads(r["permissions_json"]), json.loads(r["sensitive_json"]), r["revision"]) for r in conn.execute("SELECT * FROM custom_roles")}
        assert roles["r-stream"] == (["map.read"], ["nvr.config.osd"], 2)
        assert roles["r-both"] == (["map.read"], [], 2)
        assert roles["r-plain"] == (["map.read"], ["nvr.config.osd"], 1), "a role without it is untouched"
        assert dbmod.permission_revision(conn) == rev + 1
        # review L3: one audit row per stripped role (no actor: the upgrade did it), naming what was removed
        trail = {r["resource_id"]: r for r in conn.execute("SELECT * FROM audit_log WHERE action = 'rbac.role.update' AND reason = 'migration_0050'")}
        assert set(trail) == {"r-stream", "r-both"}
        for r in trail.values():
            assert (r["decision"], r["resource_type"], r["actor_user_id"], r["permission_revision"]) == ("allowed", "role", None, rev + 1)
            assert json.loads(r["details_json"]) == {"migration": "0050", "removed": ["nvr.config.stream"], "revision": 2}
        ins =("INSERT INTO nvr_changes(id, kind, permission, target, path, status, note, created_at, recorder_id, stream_ref) "
               "VALUES (?, 'stream_encoding', 'nvr.configure', 't', 'p', ?, '', 't', ?, ?)")
        conn.execute(ins, ("p1", "pending", "nvr-1", "101"))
        conn.execute(ins, ("p2", "pending", "nvr-1", "102"))  # another stream
        conn.execute(ins, ("p3", "pending", "nvr-2", "101"))  # another recorder
        conn.execute(ins, ("a1", "applied", "nvr-1", "101"))  # a pending + applied pair
        with pytest.raises(sqlite3.IntegrityError):
            conn.execute(ins, ("p4", "pending", "nvr-1", "101"))
    c = TestClient(create_app(settings))
    assert c.get("/api/v1/access/roles").status_code == 200


REAL_MIGRATIONS = dbmod.MIGRATIONS_DIR
# the real migrations numbered after the note keys (RECORDING-PROOF-2640: these history tests must not assume 0233 is the last one)
LATER = sorted(n for n in (int(f.name.split("_", 1)[0]) for f in REAL_MIGRATIONS.glob("*.sql")) if n > 233)


def _history(tmp_path, name: str, below: int, extra: dict[str, str]):
    """A migrations folder of another numbering: every file below `below`, plus `extra` ({file name: the real file whose content it has})."""
    folder = tmp_path / name
    folder.mkdir()
    for f in dbmod.MIGRATIONS_DIR.glob("*.sql"):
        if int(f.name.split("_", 1)[0]) < below:
            shutil.copy(f, folder / f.name)
    for target, source in extra.items():
        shutil.copy(dbmod.MIGRATIONS_DIR / source, folder / target)
    return folder


NOTE_COLUMNS = (("nvr_changes", "note_i18n"), ("plan_versions", "notes_i18n"), ("case_items", "note_i18n"))


def _columns(conn, table: str) -> set[str]:
    return {r[1] for r in conn.execute(f"PRAGMA table_info({table})")}


def test_review_2630_m4_a_database_that_ran_the_pilot_numbering_of_the_note_keys_still_migrates(settings, tmp_path, monkeypatch, caplog):
    """Review 2630 M4: the system note keys were 0232 on their pilot branch and became 0233 at integration (0232 is the camera rooms). A
    database that ran the pilot records 232 with the note columns and has no camera_rooms. Before: 0232_camera_rooms was skipped (232
    recorded) and 0233 failed on its first ALTER (duplicate column) - the add-on did not start. Now 0232 / 0233 are guarded: a column that
    is already there is not added again, and the start-up guard creates the missing table."""
    import logging

    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", _history(tmp_path, "pilot", 232, {"0232_system_note_keys.sql": "0233_system_note_keys.sql"}))
    database = dbmod.Database(settings.db_path)
    assert database.migrate()[-1] == 232
    with database.connection() as conn:
        assert all(col in _columns(conn, table) for table, col in NOTE_COLUMNS)
        assert not conn.execute("SELECT 1 FROM sqlite_master WHERE name = 'camera_rooms'").fetchone()
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", REAL_MIGRATIONS)
    assert database.migrate() == [233, *LATER], "the note keys again under their final number: their columns are there, nothing fails"
    with caplog.at_level(logging.WARNING, logger="smplwise"):
        c = TestClient(create_app(settings))
    assert any("schema guard created" in r.getMessage() and "camera_rooms" in r.getMessage() for r in caplog.records)
    with database.connection() as conn:
        assert conn.execute("SELECT 1 FROM sqlite_master WHERE name = 'camera_rooms'").fetchone()
        assert all(col in _columns(conn, table) for table, col in NOTE_COLUMNS)
        assert {v for (v,) in conn.execute("SELECT version FROM schema_migrations")} >= {232, 233}
    assert database.ensure_migration_objects() == [], "idempotent"
    cam = c.post("/api/v1/cameras", json={"channel": 3, "alias": "ch3"}).json()["id"]
    assert c.put(f"/api/v1/cameras/{cam}/room", json={"area_id": None}).status_code == 200, "and the rooms work"


def test_review_2630_m4_a_database_that_recorded_0233_for_something_else_gets_the_note_columns(settings, tmp_path, monkeypatch):
    """The other order: a branch where the camera rooms took 0233. 233 is recorded without the note columns; 0232 (the rooms, IF NOT
    EXISTS) runs harmlessly; the start-up guard adds the three columns 0233 would have added."""
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", _history(tmp_path, "other", 232, {"0233_camera_rooms.sql": "0232_camera_rooms.sql"}))
    database = dbmod.Database(settings.db_path)
    assert database.migrate()[-1] == 233
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", REAL_MIGRATIONS)
    assert database.migrate() == [232, *LATER]
    with database.connection() as conn:
        assert not any(col in _columns(conn, table) for table, col in NOTE_COLUMNS)
    assert sorted(database.ensure_migration_objects()) == sorted(f"{t}.{c}" for t, c in NOTE_COLUMNS)
    with database.connection() as conn:
        assert all(col in _columns(conn, table) for table, col in NOTE_COLUMNS)
    assert database.ensure_migration_objects() == [], "idempotent"


def test_review_2630_m4_the_normal_history_is_unchanged(settings):
    database = dbmod.Database(settings.db_path)
    applied = database.migrate()
    assert 232 in applied and 233 in applied
    assert database.ensure_migration_objects() == []
    with database.connection() as conn:
        assert conn.execute("SELECT 1 FROM sqlite_master WHERE name = 'camera_rooms'").fetchone()
        assert all(col in _columns(conn, table) for table, col in NOTE_COLUMNS)
    assert {"0232", "0233"} <= set(dbmod.GUARDED_MIGRATIONS)