"""BACKUP-SIZE-2820: a file that is too large is called so; a disk without space is seen before a copy is written, nothing good is lost for it,
and the administrators hear about it. docs/changes/BACKUP-SIZE-2820.md"""
from __future__ import annotations

import datetime as dt
import hashlib
import io
import json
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
    """The stored image of a plan, made `mib` MiB that do not compress. Returns its path under the data directory and its hash."""
    with Database(settings.db_path).connection(mode="read") as conn:  # not any file of the folder: a backup carries the ones the tables name
        path = settings.data_dir / conn.execute("SELECT image_path FROM plan_versions WHERE image_path IS NOT NULL").fetchone()[0]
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
    assert client.get(API).json()["max_upload_bytes"] > 2 * MIB, "a larger file has a way of its own: test_backup_uploads_2820.py"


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
    time.sleep(1.1)  # the times are whole seconds, and a good copy of the same second counts as one made after the failure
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
    assert m["plan"]["id"] == ids["version"] and c.get(f"/api/v1/floors/{ids['floor2']}").json()["floor"]["name"] != "אחרי השדרוג"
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


# ---------------------------------------------------------------- what an uploaded file says about itself (security review of 25.12)

def crafted(manifest, members: int = 0, compression: int = zipfile.ZIP_DEFLATED) -> bytes:
    b = io.BytesIO()
    with zipfile.ZipFile(b, "w", compression) as z:
        z.writestr("manifest.json", manifest if isinstance(manifest, str) else json.dumps(manifest))
        for n in range(members):
            z.writestr(f"files/{n}", b"")
    return b.getvalue()


GOOD = {"format": 1, "kind": "manual", "created_at": "2026-12-01T00:00:00Z", "tables": {"sites": 1}, "files": 0}
BAD = {
    "a list": [1], "format true": {**GOOD, "format": True}, "date a number": {**GOOD, "created_at": 5}, "date no date": {**GOOD, "created_at": "soon"},
    "date far ahead": {**GOOD, "created_at": "2999-01-01T00:00:00Z"}, "kind": {**GOOD, "kind": 7}, "note": {**GOOD, "note": ["x"]},
    "tables": {**GOOD, "tables": [1]}, "table count": {**GOOD, "tables": {"sites": "many"}}, "files": {**GOOD, "files": "x"},
    "version": {**GOOD, "app_version": {}}, "schema": {**GOOD, "schema_version": "x"}, "nested": '{"format":' + "[" * 200_000 + "]" * 200_000 + "}",
    "date without a zone": {**GOOD, "created_at": "2025-12-24T10:00:00"}, "date before all": {**GOOD, "created_at": "0001-01-01T00:00:00"},
    # half a pair of characters: JSON reads it, and no answer can be written with it
    "note half a pair": {**GOOD, "note": "\ud800"}, "kind half a pair": {**GOOD, "kind": "\ud800"}, "version half a pair": {**GOOD, "app_version": "\ud800"},
    "table half a pair": {**GOOD, "tables": {"\ud800": 1}},
}


@pytest.mark.parametrize("which", list(BAD))
def test_a_file_whose_manifest_is_wrong_is_refused_and_leaves_nothing(client, settings, which):
    r = client.post(f"{API}/upload", files={"file": ("copy.zip", crafted(BAD[which]), "application/zip")})
    assert r.status_code == 422 and r.json()["code"] == "invalid_backup", r.text
    assert files_of(settings) == {}


@pytest.mark.parametrize("method", [zipfile.ZIP_BZIP2, zipfile.ZIP_LZMA])
def test_only_the_two_ways_of_packing_that_arx_writes_are_read(client, settings, method):
    r = client.post(f"{API}/upload", files={"file": ("copy.zip", crafted(GOOD, compression=method), "application/zip")})
    assert r.status_code == 422 and r.json()["code"] == "invalid_backup" and files_of(settings) == {}


def test_a_contents_list_that_is_too_long_is_refused_before_it_is_loaded(client, settings, monkeypatch):
    good = client.post(f"{API}/upload", files={"file": ("copy.zip", crafted(GOOD, members=9), "application/zip")})
    assert good.status_code == 201, good.text
    client.delete(f"{API}/{good.json()['name']}")
    raw = crafted(GOOD, members=20)
    forged = bytearray(raw)
    forged[-14:-10] = b"\x01\x00\x01\x00"  # the end record says: one member
    monkeypatch.setattr(svc, "MEMBERS_MAX", 10, raising=False)

    def never(*_a, **_k):
        raise AssertionError("the contents list was loaded")

    monkeypatch.setattr(svc.zipfile, "ZipFile", never)
    for data in (raw, bytes(forged)):
        with pytest.raises(ValueError, match="contents list"):
            svc.check_upload(io.BytesIO(data))
    monkeypatch.setattr(svc, "MEMBERS_MAX", 1000, raising=False)
    monkeypatch.setattr(svc, "DIRECTORY_MAX_BYTES", 500, raising=False)
    with pytest.raises(ValueError, match="contents list"):
        svc.check_upload(io.BytesIO(raw))


def test_a_wrong_file_that_is_already_there_does_not_break_the_list(client, settings):
    good = client.post(f"{API}/upload", files={"file": ("copy.zip", crafted(GOOD), "application/zip")}).json()["name"]
    folder = svc.backups_dir(settings)
    for n, which in enumerate(BAD):
        (folder / f"upload-old-{n}.zip").write_bytes(crafted(BAD[which]))
    (folder / "upload-old-lzma.zip").write_bytes(crafted(GOOD, compression=zipfile.ZIP_LZMA)[:-60] + b"x" * 60)
    r = client.get(API)
    assert r.status_code == 200 and len(r.json()["backups"]) == len(BAD) + 2, r.text
    assert all(isinstance(b["created_at"], str) and b["created_at"] < "2900" for b in r.json()["backups"])
    from smplwise.services import backup_drill, offbox_runtime

    for n, which in enumerate(BAD):
        if which != "date far ahead":
            (folder / f"upload-old-{n}.zip").unlink()
    (folder / "upload-old-lzma.zip").unlink()
    long_ago = time.time() - 400 * 86400
    os.utime(folder / f"upload-old-{list(BAD).index('date far ahead')}.zip", (long_ago, long_ago))
    assert backup_drill.latest_archive(settings).name == good and offbox_runtime.latest_archive(settings).name == good


def test_the_round_of_the_notifications_goes_on_whatever_a_backup_says(client, settings, monkeypatch):
    from smplwise.services import notify_sources

    f = svc.backups_dir(settings) / "upload-old.zip"
    want = {"signals", "health", "faults"}
    for date in ("2025-12-24T10:00:00", "20251201T000000Z", "0001-01-01T00:00:00"):
        f.write_bytes(crafted({**GOOD, "created_at": date}))
        assert want <= set(notify_sources.tick(client.app.state.db, settings)), date
        assert client.get("/api/v1/health/report").status_code == 200 and client.get("/api/v1/health/summary").status_code == 200, date

    def fails(_settings):
        raise RuntimeError("unreadable")

    monkeypatch.setattr(svc, "list_backups", fails)
    assert notify_sources._backup_facts(settings) == {"known": False}


def test_dates_are_listed_in_one_form_and_in_their_order(client, settings):
    folder = svc.backups_dir(settings)
    for name, date in (("a", "20251201T000000Z"), ("b", "2025-12-03T01:00:00+02:00"), ("c", "2025-12-02T00:00:00.5Z")):
        (folder / f"upload-{name}.zip").write_bytes(crafted({**GOOD, "created_at": date}))
    assert [b["created_at"] for b in client.get(API).json()["backups"]] == ["2025-12-02T23:00:00Z", "2025-12-02T00:00:00Z", "2025-12-01T00:00:00Z"]


@pytest.mark.parametrize("date", ["1969-01-01T00:00:00", "0001-01-01T00:00:00+14:00", "9999-12-31T23:59:59"])
def test_a_date_the_computer_cannot_count_breaks_neither_the_upload_nor_the_list(client, settings, date):
    """A date without a zone goes through the computer's own calendar, and Windows has none before 1970."""
    raw = crafted({**GOOD, "created_at": date})
    assert client.post(f"{API}/upload", files={"file": ("copy.zip", raw, "application/zip")}).status_code in (201, 422)
    (svc.backups_dir(settings) / "upload-old.zip").write_bytes(raw)
    r = client.get(API)
    assert r.status_code == 200 and "upload-old.zip" in {b["name"] for b in r.json()["backups"]}


def test_long_texts_of_a_manifest_are_cut_in_the_list(client, settings):
    (svc.backups_dir(settings) / "upload-old.zip").write_bytes(crafted({**GOOD, "kind": "k" * 5000, "note": "n" * 5000, "app_version": "v" * 5000}))
    b = client.get(API).json()["backups"][0]
    assert b["kind"] == "upload" and b["note"] == "n" * svc.NOTE_MAX and len(b["app_version"]) == svc.WORD_MAX


def test_a_water_part_that_fails_is_left_out_of_the_backup(settings, monkeypatch):
    """Any fault but a full disk: the backup is made without the water part, as it always was."""
    from smplwise.services import water_backup
    from smplwise.services import water_meters as wm

    settings.data_dir.mkdir(parents=True, exist_ok=True)
    (settings.data_dir / wm.FILE_NAME).write_bytes(b"no database")

    def fails(exc: Exception):
        def store_for(_settings):
            raise exc

        monkeypatch.setattr(wm, "store_for", store_for)
        with zipfile.ZipFile(io.BytesIO(), "w") as z:
            return water_backup.add_to_zip(settings, z, with_history=False)

    assert fails(RuntimeError("damaged")) == {"daily": 0, "history": False, "error": True, "unread": True}  # `unread` is for backup_measured.new_start, which takes it off before the manifest
    with pytest.raises(OSError):
        fails(OSError(28, "No space left on device"))


def test_a_copy_of_the_tables_alone_is_never_taken_for_a_backup(client, settings, disk):
    """The daily copy failed for lack of space, and then an upgrade made its way back from the tables: there is still no backup."""
    from smplwise.services import backup_drill, notify_sources, offbox_runtime, readiness
    from smplwise.services.emergency import engine

    _seed(client)
    make_big(settings, 3)
    db = Database(settings.db_path)

    def open_alarm() -> bool:
        with db.connection() as conn:
            notify_sources.backup_resolution(conn, notify_sources._backup_facts(settings))
            return conn.execute("SELECT 1 FROM notifications WHERE source = 'backup.failed' AND state != 'resolved'").fetchone() is not None

    def local_backup() -> tuple[bool, object]:
        with db.connection(mode="read") as conn:
            facts = readiness.check_backup(readiness.Ctx(conn, settings, dt.datetime.now(dt.timezone.utc)))["facts"]
            return facts[0]["ok"], next(f["value"] for f in engine.e16(engine.Ctx(conn, settings))["facts"] if f["key"] == "backup_days")

    disk(5 * MIB)
    assert svc.daily_tick(db, settings, time.time())["failed"] is True and open_alarm()
    time.sleep(1.1)  # the copy is newer than the alarm
    disk(60 * MIB)
    c = upgrade(settings)
    disk(10**12)
    made = c.get(API).json()["backups"]
    assert [b["without_files"] for b in made] == [True]
    assert open_alarm(), "the alarm of the missing backup stays"
    assert notify_sources._backup_facts(settings)["none"] is True
    assert backup_drill.latest_archive(settings) is None and offbox_runtime.latest_archive(settings) is None
    assert local_backup() == (False, None)
    with db.connection() as conn:  # the upgrade's own warning is over: what is left to say is that there is no backup
        conn.execute("DELETE FROM settings WHERE key = ?", (svc.PRE_UPGRADE_KEY,))
    assert "backups" in {i["id"] for i in c.get("/api/v1/health/summary").json()["items"]}
    assert c.post(API, json={}).status_code == 201
    assert not open_alarm() and backup_drill.latest_archive(settings) is not None and local_backup()[0] is True
