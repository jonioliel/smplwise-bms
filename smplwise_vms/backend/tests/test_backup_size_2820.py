"""BACKUP-SIZE-2820: a file that is too large is called so; a disk without space is seen before a copy is written, nothing good is lost for it,
and the administrators hear about it. docs/changes/BACKUP-SIZE-2820.md"""
from __future__ import annotations

import hashlib
import io
import os
import shutil
import time
import zipfile
from collections import namedtuple

import pytest
from conftest import seed_tree
from fastapi.testclient import TestClient
from test_backup import _seed

from smplwise.db import Database, set_setting
from smplwise.main import create_app
from smplwise.services import backup as svc

API = "/api/v1/backups"
MIB = 1024 * 1024
Usage = namedtuple("Usage", "total used free")


@pytest.fixture()
def disk(monkeypatch):
    """The free space of every disk, as the test says: disk(bytes), or disk([first answer, second, ... the last one stays])."""
    def say(free):
        left = list(free) if isinstance(free, (list, tuple)) else [free]
        monkeypatch.setattr(shutil, "disk_usage", lambda _p: Usage(10**12, 0, left.pop(0) if len(left) > 1 else left[0]))

    return say


def files_of(settings) -> dict[str, int]:
    return {p.name: p.stat().st_size for p in svc.backups_dir(settings).iterdir()}


def make_big(settings, mib: int) -> tuple[str, str]:
    """One stored plan file of `mib` MiB that does not compress. Returns its path under the data directory and its hash."""
    path = next(p for p in sorted((settings.data_dir / "plans").rglob("*")) if p.is_file())
    h = hashlib.sha256()
    with open(path, "wb") as f:
        for _ in range(mib):
            part = os.urandom(MIB)
            h.update(part)
            f.write(part)
    return path.relative_to(settings.data_dir).as_posix(), h.hexdigest()


# ---------------------------------------------------------------- too large, no space

def test_a_file_that_is_too_large_is_called_so(client, monkeypatch):
    monkeypatch.setattr(svc, "MAX_UPLOAD", 2 * MIB)
    for size, known in ((2 * MIB + 10, 2 * MIB + 10), (3 * MIB, None)):  # the second one is refused before it is read, with the size of the whole request
        r = client.post(f"{API}/upload", files={"file": ("copy.zip", b"0" * size, "application/zip")})
        assert r.status_code == 413 and r.json()["code"] == "backup_too_large", r.text
        d = r.json()["details"]
        assert d["max_bytes"] == 2 * MIB and (d["bytes"] == known if known else d["bytes"] >= size)
        assert "גדול מדי" in r.json()["user_message"] and "2 MB" in r.json()["user_message"] and "3 MB" in r.json()["user_message"] or known
        assert "אינו גיבוי" not in r.json()["user_message"]
    assert client.get(API).json()["max_upload_bytes"] == 2 * MIB


def test_without_space_no_copy_is_written_and_none_is_lost(client, settings, disk):
    seed_tree(client)
    good = client.post(API, json={}).json()["name"]
    before = files_of(settings)
    disk(5 * MIB)
    r = client.post(API, json={})
    assert r.status_code == 507 and r.json()["code"] == "backup_no_space", r.text
    assert r.json()["details"]["free_bytes"] == 5 * MIB and r.json()["details"]["needed_bytes"] >= 100 * MIB
    raw = (svc.backups_dir(settings) / good).read_bytes()
    up = client.post(f"{API}/upload", files={"file": ("copy.zip", raw, "application/zip")})
    assert up.status_code == 507 and up.json()["details"] == {"needed_bytes": len(raw) + 100 * MIB, "free_bytes": 5 * MIB}
    assert files_of(settings) == before and good in before
    listed = client.get(API).json()
    assert listed["free_bytes"] == 5 * MIB and listed["failed"]["kind"] == "manual" and listed["failed"]["reason"] == "no_space"
    assert listed["failed"]["free_bytes"] == 5 * MIB and listed["failed"]["needed_bytes"] == r.json()["details"]["needed_bytes"]
    disk(10**12)
    assert client.post(API, json={}).status_code == 201 and client.get(API).json()["failed"] is None


def test_a_disk_that_fills_up_during_the_copy_leaves_no_part(client, settings, disk):
    _seed(client)
    make_big(settings, 3)
    disk([10**12, 5 * MIB])
    assert client.post(API, json={}).status_code == 507
    assert files_of(settings) == {}


def test_the_daily_copy_without_space_keeps_the_good_ones_and_tells(client, settings, disk):
    seed_tree(client)
    db, now = Database(settings.db_path), time.time()
    first = svc.daily_tick(db, settings, now)["backup"]
    disk(5 * MIB)
    for hour in range(svc.KEEP["auto-daily"] + 2):
        assert svc.daily_tick(db, settings, now + 90000 + hour * 3600)["failed"] is True
    assert set(files_of(settings)) == {first}
    with db.connection(mode="read") as conn:
        rows = conn.execute("SELECT title, place, state FROM notifications WHERE source = 'backup.failed'").fetchall()
    assert len(rows) == 1 and rows[0]["state"] == "open" and "אין מספיק מקום" in rows[0]["place"]
    failed = client.get(API).json()["failed"]
    assert failed["kind"] == "auto-daily" and failed["reason"] == "no_space" and failed["free_bytes"] == 5 * MIB
    disk(10**12)
    assert svc.daily_tick(db, settings, now + 200000)["backup"] and client.get(API).json()["failed"] is None


def upgrade(settings, old: str = "0.0.1") -> TestClient:
    """The first start of this version on data of another one."""
    with Database(settings.db_path).connection() as conn:
        set_setting(conn, "app.version", old)
    return TestClient(create_app(settings))


def said(c: TestClient) -> str:
    return next(x["detail"] for x in c.get("/api/v1/health/report").json()["checks"] if x["id"] == "backups")


def test_an_upgrade_without_space_for_the_files_still_has_its_way_back(client, settings, disk):
    """The tables alone: no migration touches a stored file. The upgrade goes on, and the missing part is said on the page and in the health."""
    ids = _seed(client)
    rel, want = make_big(settings, 3)
    for _ in range(svc.KEEP["auto-pre-upgrade"]):  # the older copies have their files: none of them is given up for one that has not
        svc.create_standalone(settings, Database(settings.db_path), "auto-pre-upgrade")
    older = set(files_of(settings))
    disk(60 * MIB)
    c = upgrade(settings)
    listed = c.get(API).json()
    made = [b for b in listed["backups"] if b["name"] not in older]
    assert len(made) == 1 and made[0]["kind"] == "auto-pre-upgrade" and made[0]["without_files"] is True and made[0]["files"] == 0 and made[0]["valid"]
    assert older < set(files_of(settings)) and all(b["without_files"] is False for b in listed["backups"] if b["name"] in older)
    f = listed["failed"]
    assert (f["kind"], f["reason"], f["without_files"], f["free_bytes"]) == ("auto-pre-upgrade", "no_space", True, 60 * MIB) and f["needed_bytes"] > 100 * MIB
    assert "נוצר בלי הקבצים" in said(c)
    disk(10**12)
    assert c.patch(f"/api/v1/floors/{ids['floor2']}", json={"name": "אחרי השדרוג"}).status_code == 200
    back = c.post(f"{API}/{made[0]['name']}/restore", json={"mode": "replace", "scope": "project", "confirm": "RESTORE"})
    assert back.status_code == 200, back.text
    m = c.get(f"/api/v1/floors/{ids['floor2']}/map").json()
    assert m["plan"]["id"] == ids["version"] and c.get(f"/api/v1/floors/{ids['floor2']}").json()["name"] != "אחרי השדרוג"
    assert hashlib.sha256((settings.data_dir / rel).read_bytes()).hexdigest() == want, "the files stayed where they were"
    c.post(API, json={})
    assert c.get(API).json()["failed"] is None and "נוצר בלי הקבצים" not in said(c)


def test_an_upgrade_without_space_even_for_that_goes_on_and_says_so(client, settings, disk):
    seed_tree(client)
    disk(5 * MIB)
    c = upgrade(settings)
    assert c.get("/api/v1/sites?tree=true").status_code == 200 and files_of(settings) == {}
    f = c.get(API).json()["failed"]
    assert (f["kind"], f["reason"], f["without_files"], f["free_bytes"]) == ("auto-pre-upgrade", "no_space", False, 5 * MIB)
    assert "לא נוצר עותק לפני השדרוג" in said(c) and "אין מספיק מקום" in said(c)


def test_a_restore_without_space_changes_nothing(client, settings, disk):
    ids = _seed(client)
    rel, _ = make_big(settings, 3)
    name = client.post(API, json={}).json()["name"]
    (settings.data_dir / rel).unlink()
    assert client.patch(f"/api/v1/floors/{ids['floor2']}", json={"name": "אחרי הגיבוי"}).status_code == 200
    ask = {"mode": "replace", "scope": "project", "confirm": "RESTORE"}
    disk(5 * MIB)
    r = client.post(f"{API}/{name}/restore", json=ask)
    assert r.status_code == 409 and r.json()["code"] == "safety_failed" and r.json()["details"]["reason"] == "no_space", r.text
    assert r.json()["details"]["free_bytes"] == 5 * MIB and r.json()["details"]["needed_bytes"] >= 100 * MIB
    with Database(settings.db_path).connection() as conn:
        set_setting(conn, "backup.safety_before_local_restore", "off")
    r = client.post(f"{API}/{name}/restore", json=ask)
    assert r.status_code == 507 and r.json()["code"] == "backup_no_space" and r.json()["details"]["needed_bytes"] > 102 * MIB, r.text
    floors = [f["name"] for s in client.get("/api/v1/sites?tree=true").json()["sites"] for b in s["buildings"] for f in b["floors"]]
    assert "אחרי הגיבוי" in floors and list(files_of(settings)) == [name]


def test_the_record_of_a_failure_is_not_carried_to_another_computer(client, settings, disk):
    seed_tree(client)
    disk(5 * MIB)
    client.post(API, json={})
    disk(10**12)
    name = client.post(API, json={}).json()["name"]
    with zipfile.ZipFile(io.BytesIO((svc.backups_dir(settings) / name).read_bytes())) as z:
        assert b"backup.last_failed" not in z.read("data/settings.json")
