"""PRE-UPGRADE-COPY-2800 (docs/changes/PRE-UPGRADE-COPY-2800.md): the copy a new version writes before it touches the data.

When it could not be written the start goes on as before, and the health page says so, with the reason, until there is a good backup again.
A write that failed leaves no part of a file, and the cleaning does not take the copy that was just made. Every name here is invented."""
from __future__ import annotations

import errno
import json
import os
import sqlite3
import time
import zipfile

import pytest
from fastapi.testclient import TestClient

from smplwise import __version__
from smplwise.db import Database, get_setting, set_setting
from smplwise.main import create_app
from smplwise.services import backup as svc
from smplwise.services import energy_backup

FULL = OSError(errno.ENOSPC, "No space left on device", "/data/backups/somewhere.zip.tmp")


def folder(settings) -> list[str]:
    return sorted(p.name for p in svc.backups_dir(settings).iterdir())


def came_from(settings, version: str) -> None:
    """The database as an older version left it."""
    with Database(settings.db_path).connection() as conn:
        set_setting(conn, "app.version", version)


def stored(settings, key: str) -> str | None:
    with Database(settings.db_path).connection() as conn:
        return get_setting(conn, key)


def fails(monkeypatch, exc: BaseException) -> None:
    """The write stops in the middle: the tables are in the file, what comes after them is not."""
    def stop(*_a, **_k):
        raise exc
    monkeypatch.setattr(energy_backup, "add_to_zip", stop)


@pytest.fixture()
def failed(settings, monkeypatch):
    """The first start of this version on the data of an older one, with no room for the copy."""
    create_app(settings)
    came_from(settings, "0.0.1")
    with monkeypatch.context() as m:
        fails(m, FULL)
        app = create_app(settings)
    return TestClient(app)


def said(c: TestClient, lang: str = "he") -> tuple[dict, dict | None]:
    """The line of the backups on the health page, and the one of the summary."""
    assert c.put("/api/v1/me/prefs", json={"ui.lang": lang}).status_code == 200
    report, summary = c.get("/api/v1/health/report").json(), c.get("/api/v1/health/summary").json()
    return next(x for x in report["checks"] if x["id"] == "backups"), next((x for x in summary["items"] if x["id"] == "backups"), None)


# ================================================================ a copy that could not be written

def test_the_start_goes_on_and_the_health_page_says_that_there_is_no_copy(failed, settings):
    assert stored(settings, "app.version") == __version__, "the start went on"
    check, item = said(failed)
    assert check["status"] == "warn" and check["level"] == "warning", "orange, never red: nothing stopped working"
    words = f"לא נוצר עותק לפני השדרוג ל־{__version__}: אין מספיק מקום בדיסק"
    assert words in check["detail"] and item == {**item, "status": "warn"} and words in item["label"]
    check, item = said(failed, "en")
    words = f"No copy was made before the upgrade to {__version__}: there is not enough space on the disk"
    assert words in check["detail"] and words in item["label"]


def test_no_part_of_the_copy_is_left(failed, settings):
    assert folder(settings) == []


@pytest.mark.parametrize(("exc", "he"), [
    (OSError(errno.EDQUOT, "Quota exceeded"), "אין מספיק מקום בדיסק"),
    (PermissionError(errno.EACCES, "Permission denied", "/data/backups"), "אין אפשרות לכתוב לתיקיית הגיבויים"),
    (OSError(errno.EROFS, "Read-only file system"), "אין אפשרות לכתוב לתיקיית הגיבויים"),
    (sqlite3.DatabaseError("database disk image is malformed"), "קריאת הנתונים נכשלה"),
    (OSError(errno.EIO, "Input/output error"), "הכתיבה נכשלה"),
    (ValueError("anything"), "הכתיבה נכשלה"),
    (RuntimeError("nobody thought of it"), "הכתיבה נכשלה"),
])
def test_the_reason_is_said_in_words_and_never_stops_the_start(settings, monkeypatch, exc, he):
    create_app(settings)
    came_from(settings, "0.0.1")
    with monkeypatch.context() as m:
        fails(m, exc)
        c = TestClient(create_app(settings))
    check, item = said(c)
    assert he in check["detail"] and he in item["label"]
    assert str(exc) not in json.dumps([check, item], ensure_ascii=False) and "/data" not in json.dumps([check, item])


def test_a_copy_that_was_made_counts_also_when_the_cleaning_after_it_fails(settings, monkeypatch):
    create_app(settings)
    came_from(settings, "0.0.1")

    def stop(*_a):
        raise PermissionError(errno.EACCES, "Permission denied")
    monkeypatch.setattr(svc, "prune", stop)
    assert svc.pre_upgrade_copy(settings)[0].is_file() and svc.pre_upgrade_copy(settings)[1] is None


@pytest.mark.parametrize("record", ["{", "[]", "{}", '{"to": "9.9.9"}', '{"to": "9.9.9", "at": "2099-01-01T00:00:00Z", "reason": "of a later version"}'])
def test_a_record_that_is_not_understood_does_not_break_the_page(settings, record):
    c = TestClient(create_app(settings))
    with Database(settings.db_path).connection() as conn:
        set_setting(conn, svc.PRE_UPGRADE_KEY, record)
    check, item = said(c)
    assert check["status"] == item["status"] == "warn", "there is no backup yet"
    assert ("ל־9.9.9: הכתיבה נכשלה" in item["label"]) == ("reason" in record)


def test_it_is_said_after_the_next_start_too(failed, settings):
    check, item = said(TestClient(create_app(settings)))
    assert check["status"] == "warn" and "לא נוצר עותק לפני השדרוג" in check["detail"] and "לא נוצר עותק" in item["label"]


def test_a_good_backup_ends_it(failed):
    assert failed.post("/api/v1/backups", json={}).status_code == 201
    check, item = said(failed)
    assert check["status"] == "ok" and "לא נוצר עותק" not in check["detail"] and item is None


def test_a_backup_from_before_the_upgrade_does_not_end_it(settings, monkeypatch):
    c = TestClient(create_app(settings))
    name = c.post("/api/v1/backups", json={}).json()["name"]
    came_from(settings, "0.0.1")
    real = svc.entry
    monkeypatch.setattr(svc, "entry", lambda p: {**real(p), **({"created_at": "2026-01-01T00:00:00Z"} if p.name == name else {})})
    with monkeypatch.context() as m:
        fails(m, FULL)
        c = TestClient(create_app(settings))
    check, _item = said(c)
    assert check["status"] == "warn" and "לא נוצר עותק לפני השדרוג" in check["detail"] and check["meta"]["count"] == 1


def test_an_uploaded_archive_and_a_damaged_one_do_not_end_it(failed, settings):
    made = failed.post("/api/v1/backups", json={}).json()["name"]
    d = svc.backups_dir(settings)
    (d / made).rename(d / "upload-20990101-000000.zip")  # a file somebody brought says nothing about the data here
    (d / "manual-20990101-000000.zip").write_bytes(b"not an archive")
    check, _item = said(failed)
    assert check["status"] == "warn" and "לא נוצר עותק לפני השדרוג" in check["detail"]


def test_the_next_upgrade_that_has_its_copy_ends_it(failed, settings):
    came_from(settings, "0.0.2")
    c = TestClient(create_app(settings))
    assert [n for n in folder(settings) if n.startswith("auto-pre-upgrade-")]
    assert stored(settings, svc.PRE_UPGRADE_KEY) is None
    check, item = said(c)
    assert check["status"] == "ok" and item is None


def test_the_record_belongs_to_this_installation(failed, settings):
    record = json.loads(stored(settings, svc.PRE_UPGRADE_KEY))
    assert record["to"] == __version__ and record["reason"] == "no_space"
    assert svc._kept_setting(svc.PRE_UPGRADE_KEY), "never exported, never restored"
    name = failed.post("/api/v1/backups", json={}).json()["name"]
    with zipfile.ZipFile(svc.backups_dir(settings) / name) as z:
        assert svc.PRE_UPGRADE_KEY not in z.read("data/settings.json").decode()


# ================================================================ no part of a file is left

def test_a_backup_by_hand_that_fails_leaves_nothing_either(settings, monkeypatch):
    db = create_app(settings).state.db
    fails(monkeypatch, FULL)
    with pytest.raises(OSError):
        svc.create_standalone(settings, db, "manual", "by hand")
    assert folder(settings) == []


def test_what_a_cut_left_is_removed_at_the_next_start(settings):
    """The power went while an archive was being written: nobody was there to remove its part."""
    c = TestClient(create_app(settings))
    whole = c.post("/api/v1/backups", json={}).json()["name"]
    d = svc.backups_dir(settings)
    (d / "auto-pre-upgrade-20260101-000000.zip.tmp").write_bytes(b"half")
    (d / "something else.txt").write_text("not ours to remove")
    create_app(settings)
    assert folder(settings) == sorted([whole, "something else.txt"])


# ================================================================ the cleaning

def test_the_copy_that_was_just_made_stays_also_when_the_others_are_dated_ahead_of_the_clock(settings):
    """The clock went back since they were written. It stays after the cleaning of the next daily backup too."""
    db = create_app(settings).state.db
    ahead = time.time() + 400 * 86400
    for i in range(svc.KEEP["auto-pre-upgrade"]):
        p = svc.backups_dir(settings) / f"auto-pre-upgrade-2027010{i}-000000.zip"
        p.write_bytes(b"x")
        os.utime(p, (ahead + i, ahead + i))
    came_from(settings, "0.0.1")
    made = svc.pre_upgrade(settings)
    left = folder(settings)
    assert made is not None and made.name in left and len(left) == svc.KEEP["auto-pre-upgrade"]
    assert "auto-pre-upgrade-20270100-000000.zip" not in left, "the oldest of the others went"
    svc.create_standalone(settings, db, "auto-daily", "the next day")
    svc.prune(settings)
    assert made.name in folder(settings)


def test_with_ordinary_dates_the_oldest_go_as_before(settings):
    create_app(settings)
    now = time.time()
    for i in range(8):
        p = svc.backups_dir(settings) / f"auto-pre-upgrade-2026010{i}-000000.zip"
        p.write_bytes(b"x")
        os.utime(p, (now - (8 - i) * 86400,) * 2)
    assert sorted(svc.prune(settings)) == [f"auto-pre-upgrade-2026010{i}-000000.zip" for i in range(3)]
