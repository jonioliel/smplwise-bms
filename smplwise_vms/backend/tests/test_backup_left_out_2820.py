"""BACKUP-NOT-INCLUDED-2820: every table is carried by a backup or named in services/backup_left_out.py; what is left out is said in the archive, in the
list and in the answer of a restore; the pictures of cases, residents' inquiries, sites and buildings travel with their rows."""
from __future__ import annotations

import json
import re
import sqlite3
import zipfile
from collections import Counter
from dataclasses import replace
from pathlib import Path

from conftest import seed_tree
from fastapi.testclient import TestClient

from smplwise.db import Database, now_iso
from smplwise.main import create_app
from smplwise.services import backup as svc
from smplwise.services import backup_left_out as left_out

JPEG = b"\xff\xd8\xff\xe0"
FRONTEND = Path(__file__).resolve().parents[3] / "frontend" / "src" / "i18n"


def _tables(conn: sqlite3.Connection) -> set[str]:
    return {r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite\\_%' ESCAPE '\\'").fetchall()}


# ---------------------------------------------------------------- every table is accounted for

def _what_to_add(new: list[str]) -> str:
    return "\n".join([
        f"{len(new)} new table(s) that a backup neither carries nor names: {', '.join(new)}. For each, ONE of these lines:",
        "  a. it has to come back after a restore: smplwise/services/backup.py, PROJECT_TABLES (after the tables it points at); a column that",
        "     holds a file: FILE_COLUMNS there and COLUMN_ROOTS in smplwise/services/safe_paths.py",
        "  b. it does not, and a person would look for it: smplwise/services/backup_left_out.py, LOST, in the topic it belongs to",
        f"     (one of: {', '.join(left_out.LOST)})",
        f"  c. it is set up again by hand: the same file, AGAIN (one of: {', '.join(left_out.AGAIN)})",
        "  d. a queue, a cache, a counter, a link that ends by itself: the same file, INNER",
        "  Ready to paste, for b or d: " + " ".join(f'"{t}",' for t in new),
        "  Rows from the start (a migration inserts them)? Add the table to NO_SIGN too."])


def test_every_table_is_carried_or_named_once(settings):
    app = create_app(settings)
    with TestClient(app), app.state.db.connection() as conn:
        there = _tables(conn)
    carried = set(svc.PROJECT_TABLES + svc.ACCESS_TABLES)
    named = [t for group in (*left_out.LOST.values(), *left_out.AGAIN.values(), left_out.INNER) for t in group]
    assert [t for t, n in Counter(named).items() if n > 1] == [], "a table is named once"
    assert not (new := sorted(there - carried - set(named))), _what_to_add(new)
    assert sorted(set(named) - there) == [], "a table that no longer exists"
    assert sorted(set(named) & carried) == [], "carried, and named as left out"


def test_an_empty_installation_misses_nothing(tmp_path):
    db = Database(tmp_path / "empty.db")
    db.migrate()
    with db.connection() as conn:
        assert left_out.topics(conn) == list(left_out.ALWAYS), "a table with rows from the start says nothing of use: NO_SIGN"


def test_every_stored_file_of_a_carried_table_travels(settings):
    """A row that is carried and names a file whose file is not: it comes back pointing at nothing."""
    app = create_app(settings)
    with TestClient(app), app.state.db.connection() as conn:
        columns = {(t, r[1]) for t in svc.PROJECT_TABLES + svc.ACCESS_TABLES for r in conn.execute(f"PRAGMA table_info({t})").fetchall()
                   if r[1] == "path" or r[1].endswith("_path")}
    travels = {(t, c) for t, cols in svc.FILE_COLUMNS.items() for c in cols} | {(t, c) for t, c, *_rest in svc.PICTURES}
    assert columns == travels, (
        f"not carried: {sorted(columns - travels)} - add the column to FILE_COLUMNS in smplwise/services/backup.py and to COLUMN_ROOTS in "
        "smplwise/services/safe_paths.py, and its folder to RESTORABLE_ROOTS (a picture that may be empty: PICTURES and RESTORE_SHAPES instead); "
        f"no such column any more: {sorted(travels - columns)}")


def test_every_code_has_its_words():
    assert set(left_out.WORDS) == set(left_out.CODES) and len(set(left_out.CODES)) == len(left_out.CODES)
    screen = (FRONTEND / "backup-left-out.ts").read_text(encoding="utf-8").split("LEFT_OUT_TEXT")[0]
    assert set(re.findall(r"^  ([a-z_]+): tr\(", screen, flags=re.M)) == set(left_out.CODES), "the screen has a sentence for each"


# ---------------------------------------------------------------- what is said

def test_a_backup_says_what_it_leaves_out(settings):
    app = create_app(settings)
    with TestClient(app) as c:
        seed_tree(c)
        with app.state.db.connection() as conn:
            conn.execute("DELETE FROM audit_log")
            before = left_out.topics(conn)
            conn.execute("INSERT INTO emergency_contacts(id, display_name, role_title, phone, email, priority, created_by, created_at, updated_at) "
                         "VALUES ('e1', 'x', '', '', '', 1, 'u', ?, ?)", (now_iso(), now_iso()))
            assert set(left_out.topics(conn)) - set(before) == {"emergency_contacts"}, "only what has something in it"
        assert "emergency_contacts" in c.get("/api/v1/backups").json()["not_included"]
        e = c.post("/api/v1/backups", json={"include_audit": True}).json()
        assert "emergency_contacts" in e["not_included"] and "connections" in e["not_included"]
        with zipfile.ZipFile(svc.backups_dir(settings) / e["name"]) as z:
            assert json.loads(z.read("manifest.json"))["not_included"] == e["not_included"]
            words = z.read(left_out.TEXT_MEMBER).decode("utf-8")
        assert "אנשי קשר לחירום" in words and "Emergency contacts" in words
        r = c.post(f"/api/v1/backups/{e['name']}/restore", json={"mode": "replace", "confirm": "RESTORE"})
        assert r.status_code == 200, r.text
        assert r.json()["not_included"] == e["not_included"]


def test_the_audit_log_is_not_missing_from_a_backup_that_was_asked_to_have_it(settings):
    app = create_app(settings)
    with TestClient(app), app.state.db.connection() as conn:
        for t in left_out.LOST["audit"]:
            conn.execute(f"DELETE FROM {t}")
        conn.execute("INSERT INTO audit_log(at, action, decision) VALUES (?, 'x', 'allowed')", (now_iso(),))
        assert "audit" in svc.prepare(conn)["not_included"]
        assert "audit" not in svc.prepare(conn, include_audit=True)["not_included"]


def test_what_arx_writes_by_itself_does_not_say_that_something_is_missing(settings):
    app = create_app(settings)
    with TestClient(app), app.state.db.connection() as conn:
        for t in left_out.LOST["event_history"] + left_out.LOST["audit"] + left_out.LOST["alerts"]:
            conn.execute(f"DELETE FROM {t}")
        assert left_out.topics(conn) == list(left_out.ALWAYS), "a new installation that was started"
        conn.execute("INSERT INTO readiness_attestations(check_id, done, note, payload_json, user_id, updated_at) VALUES ('x', 1, '', '{}', 'u', ?)", (now_iso(),))
        assert set(left_out.topics(conn)) == {"event_history", *left_out.ALWAYS}, "a check that was made is history, not an emergency contact"


def test_an_older_or_a_foreign_archive_says_nothing():
    assert left_out.said({}) is None and left_out.said({"not_included": "tickets"}) is None
    assert left_out.said({"not_included": ["audit", "tickets", "<b>", 5, None]}) == ["tickets", "audit"], "known codes, in the usual order"


# ---------------------------------------------------------------- the pictures

def _pictures(c: TestClient, app, settings) -> dict[str, str]:
    ids = seed_tree(c)
    case = c.post("/api/v1/cases", json={"title": "case"}).json()["id"]
    item = c.post(f"/api/v1/cases/{case}/items", json={"kind": "note", "note": "x"}).json()["id"]
    rels = {"case": f"cases/{case}/{item}.jpg", "site": f"catalog_images/site-{ids['site']}.jpg", "building": f"catalog_images/building-{ids['building']}.jpg",
            "inquiry": "tenants/inquiries/photo1/0123456789abcdef.jpg"}
    for name, rel in rels.items():
        (settings.data_dir / rel).parent.mkdir(parents=True, exist_ok=True)
        (settings.data_dir / rel).write_bytes(JPEG + name.encode())
    with app.state.db.connection() as conn:
        conn.execute("UPDATE case_items SET kind = 'snapshot', file_path = ? WHERE id = ?", (rels["case"], item))
        conn.execute("UPDATE sites SET image_path = ? WHERE id = ?", (Path(rels["site"]).name, ids["site"]))
        conn.execute("UPDATE buildings SET image_path = ? WHERE id = ?", (Path(rels["building"]).name, ids["building"]))
        conn.execute("INSERT INTO tenant_inquiry_files(id, path, sha256, bytes, width, height, created_at) VALUES ('photo1', ?, 'x', 11, 1, 1, ?)", (rels["inquiry"], now_iso()))
    return rels


def test_the_pictures_come_back_on_a_new_computer(settings, tmp_path):
    app = create_app(settings)
    with TestClient(app) as c:
        rels = _pictures(c, app, settings)
        name = c.post("/api/v1/backups", json={}).json()["name"]
        archive = (svc.backups_dir(settings) / name).read_bytes()
        with zipfile.ZipFile(svc.backups_dir(settings) / name) as z:
            assert {f"files/{r}" for r in rels.values()} <= set(z.namelist())
            assert json.loads(z.read("manifest.json"))["missing_files"] == []
    other = replace(settings, data_dir=tmp_path / "new")
    app2 = create_app(other)
    with TestClient(app2) as c2:
        up = c2.post("/api/v1/backups/upload", files={"file": ("copy.zip", archive, "application/zip")}).json()["name"]
        r = c2.post(f"/api/v1/backups/{up}/restore", json={"mode": "replace", "confirm": "RESTORE"})
        assert r.status_code == 200 and r.json()["files_skipped"] == 0, r.text
        for what, rel in rels.items():
            assert (other.data_dir / rel).read_bytes() == JPEG + what.encode(), what


def test_a_picture_that_is_gone_is_told_and_one_that_is_no_picture_is_not_written(settings):
    app = create_app(settings)
    with TestClient(app) as c:
        rels = _pictures(c, app, settings)
        (settings.data_dir / rels["site"]).unlink()
        (settings.data_dir / rels["building"]).write_bytes(b"<html>")
        name = c.post("/api/v1/backups", json={}).json()["name"]
        with zipfile.ZipFile(svc.backups_dir(settings) / name) as z:
            assert json.loads(z.read("manifest.json"))["missing_files"] == [rels["site"]]
        (settings.data_dir / rels["building"]).unlink()
        r = c.post(f"/api/v1/backups/{name}/restore", json={"mode": "replace", "confirm": "RESTORE"})
        assert r.status_code == 200 and r.json()["files_skipped"] == 1, r.text
        assert not (settings.data_dir / rels["building"]).exists()


def test_a_merge_leaves_the_picture_of_a_site_that_is_here(settings):
    app = create_app(settings)
    with TestClient(app) as c:
        rels = _pictures(c, app, settings)
        name = c.post("/api/v1/backups", json={}).json()["name"]
        for what in ("site", "inquiry"):
            (settings.data_dir / rels[what]).write_bytes(JPEG + b"today")
        (settings.data_dir / rels["case"]).unlink()
        r = c.post(f"/api/v1/backups/{name}/restore", json={"mode": "merge", "confirm": "RESTORE"})
        assert r.status_code == 200, r.text
        for what in ("site", "inquiry"):
            assert (settings.data_dir / rels[what]).read_bytes() == JPEG + b"today", what
        assert (settings.data_dir / rels["case"]).read_bytes() == JPEG + b"case", "a picture whose file is gone comes back"
        (settings.data_dir / rels["case"]).write_bytes(JPEG + b"as it is now")
        assert c.post(f"/api/v1/backups/{name}/restore", json={"mode": "merge", "confirm": "RESTORE"}).status_code == 200
        assert (settings.data_dir / rels["case"]).read_bytes() == JPEG + b"as it is now", "the row of a case item says the fingerprint of its file"
        with app.state.db.connection(mode="read") as conn:
            new = lambda path: {"sites": [{"id": "a-new-row", "image_path": path}]}
            assert svc._pictures_here(settings, conn, new(Path(rels["site"]).name)) == {rels["site"]}, "a new row does not write over the picture of another one"
            assert svc._pictures_here(settings, conn, new("site-a-new-row.jpg")) == set()
