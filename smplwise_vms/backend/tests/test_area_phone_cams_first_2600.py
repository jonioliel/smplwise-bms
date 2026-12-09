"""AREA-PHONE-CAMS-FIRST-2600 (owner 09.12): on a phone an area's generated layout puts the camera cards before the lighting card and
the other cards, so more cameras fit a page; Settings > Electricity and devices has a switch for it. The key `devices.phone_cameras_first`:
default "true" (an installation without the row gets the new order), "true" / "false" only, audited, written only with
system.configure, read by any user (the area screen needs it), carried by the project backup (export) and taken back by a restore
(import) with the same checks as a settings write - an invalid archive value is skipped and the installation keeps its own. Documented
in the add-on docs and the Hebrew settings chapter with its default.

A scratch data directory with the real migrations and one app instance; no network."""
from __future__ import annotations

import json
import zipfile
from pathlib import Path

import pytest
from conftest import as_user, bind
from fastapi.testclient import TestClient

from smplwise.db import Database, get_setting, set_setting
from smplwise.main import create_app
from smplwise.services import backup as svc
from smplwise.services.settings_store import DEFAULTS

KEY = "devices.phone_cameras_first"
REPO = Path(__file__).resolve().parents[3]


def _db(settings) -> Database:
    db = Database(settings.db_path)
    db.migrate()
    db.ensure_migration_objects()
    return db


def _value(db: Database) -> str | None:
    with db.connection(mode="read") as conn:
        return get_setting(conn, KEY)


def _archive_with(settings, db: Database, rows: dict[str, str], name: str) -> Path:
    """A real project archive of this installation, its settings rows replaced by `rows` for the named keys."""
    with db.connection() as conn:
        entry = svc.create(settings, conn, "manual")
    src = svc.backups_dir(settings) / entry["name"]
    out = svc.backups_dir(settings) / name
    with zipfile.ZipFile(src) as zin, zipfile.ZipFile(out, "w") as zout:
        for info in zin.infolist():
            body = zin.read(info.filename)
            if info.filename == "data/settings.json":
                have = [r for r in json.loads(body) if r.get("key") not in rows]
                body = json.dumps(have + [{"key": k, "value": v} for k, v in rows.items()]).encode("utf-8")
            zout.writestr(info.filename, body)
    return out


def test_default_is_on_and_only_true_or_false_is_accepted(settings):
    assert DEFAULTS[KEY] == "true"
    app = create_app(settings)
    with TestClient(app) as c:
        assert c.get("/api/v1/settings").json()["settings"][KEY] == "true"
        r = c.patch("/api/v1/settings", json={KEY: "false"})
        assert r.status_code == 200, r.text
        assert r.json()["settings"][KEY] == "false"
        assert c.get("/api/v1/settings").json()["settings"][KEY] == "false"
        for bad in ("yes", "no", "1", "0", "TRUE", "", "on"):
            assert c.patch("/api/v1/settings", json={KEY: bad}).status_code == 422, bad
        for bad in (True, 1, ["true"]):  # the stored value is text: a JSON boolean or number is refused
            assert c.patch("/api/v1/settings", json={KEY: bad}).status_code == 422, bad
        assert c.get("/api/v1/settings").json()["settings"][KEY] == "false"  # a refused value changes nothing
        assert c.patch("/api/v1/settings", json={KEY: "true"}).status_code == 200
        with app.state.db.connection() as conn:
            rows = [json.loads(r[0] or "{}") for r in conn.execute(
                "SELECT details_json FROM audit_log WHERE action = 'settings.update' AND decision = 'allowed' ORDER BY rowid").fetchall()]
        assert {KEY: "false"} in rows and {KEY: "true"} in rows


def test_any_user_reads_it_only_system_configure_writes_it(settings):
    app = create_app(settings)
    with TestClient(app) as c:
        bind(c, settings, "dana", "viewer", "installation", "*")
        seen = c.get("/api/v1/settings", headers=as_user("dana"))
        assert seen.status_code == 200 and seen.json()["settings"][KEY] == "true"
        assert c.patch("/api/v1/settings", json={KEY: "false"}, headers=as_user("dana")).status_code == 403
        assert c.get("/api/v1/settings").json()["settings"][KEY] == "true"


def test_the_backup_carries_it_and_a_restore_takes_it_back(settings):
    """Export: the project archive holds the row; import: a restore puts the archive's value back."""
    app = create_app(settings)
    c = TestClient(app)
    assert c.patch("/api/v1/settings", json={KEY: "false"}).status_code == 200
    r = c.post("/api/v1/backups", json={})
    assert r.status_code == 201, r.text
    name = r.json()["name"]
    with zipfile.ZipFile(svc.backups_dir(settings) / name) as z:
        rows = {row["key"]: row["value"] for row in json.loads(z.read("data/settings.json"))}
    assert rows.get(KEY) == "false"
    assert not svc._kept_setting(KEY)  # a presentation setting: it travels with the project
    assert c.patch("/api/v1/settings", json={KEY: "true"}).status_code == 200
    res = c.post(f"/api/v1/backups/{name}/restore", json={"mode": "replace", "scope": "project", "confirm": "RESTORE"})
    assert res.status_code == 200, res.text
    assert KEY not in res.json()["settings_invalid"]
    assert c.get("/api/v1/settings").json()["settings"][KEY] == "false"


@pytest.mark.parametrize("mode", ["replace", "merge"])
def test_an_invalid_archive_value_is_skipped(settings, mode):
    db = _db(settings)
    archive = _archive_with(settings, db, {KEY: "maybe"}, f"bad-{mode}.zip")
    with db.connection() as conn:
        set_setting(conn, KEY, "false")
    with db.connection() as conn:
        out = svc.restore(settings, conn, archive, mode=mode, scope="project", process_hooks=False)
    assert KEY in out["settings_invalid"]
    assert _value(db) == "false"  # the installation keeps its own value


def test_a_valid_archive_value_is_restored(settings):
    db = _db(settings)
    archive = _archive_with(settings, db, {KEY: "false"}, "good.zip")
    with db.connection() as conn:
        set_setting(conn, KEY, "true")
    with db.connection() as conn:
        out = svc.restore(settings, conn, archive, mode="replace", scope="project", process_hooks=False)
    assert KEY not in out["settings_invalid"]
    assert _value(db) == "false"


@pytest.mark.parametrize("doc", ["smplwise_vms/DOCS.md", "smplwise_vms/DOCS_HE.md", "docs/user-guide/he/80-settings_HE.md"])
def test_documented_with_its_default(doc):
    text = (REPO / doc).read_text(encoding="utf-8")
    line = next((ln for ln in text.splitlines() if f"`{KEY}`" in ln), "")
    assert line, f"{doc} does not name `{KEY}`"
    assert "`true`" in line or "פועל" in line or "מופעל" in line, line
