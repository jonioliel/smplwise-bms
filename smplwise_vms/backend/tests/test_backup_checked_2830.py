"""BACKUP-CHECKED-2830: an archive is read back before it counts as a backup, and an off-box copy that failed is tried again the same day."""
from __future__ import annotations

import json
import zipfile

import pytest

from smplwise.db import Database, get_setting
from smplwise.services import backup as svc
from smplwise.services import offbox_runtime, offbox_store
from smplwise.services.backup_offbox import LocalPathDestination, RetentionPolicy

T0 = 1_790_000_000.0
HOUR = 3600


@pytest.fixture()
def db(settings):
    settings.data_dir.mkdir(parents=True, exist_ok=True)
    db = Database(settings.db_path)
    db.migrate()
    db.ensure_migration_objects()
    return db


def alerts(db, source: str) -> list[str]:
    with db.connection(mode="read") as conn:
        return [r[0] for r in conn.execute("SELECT state FROM notifications WHERE source = ? ORDER BY rowid", (source,)).fetchall()]


# ---------------------------------------------------------------- the archive itself

@pytest.fixture()
def disk(monkeypatch):
    """A disk that changes one byte of the tables inside an archive while it is written; the list of contents stays readable."""
    bad = {"on": False}
    close = zipfile.ZipFile.close

    def closing(self) -> None:
        writing, path = self.mode == "w" and self.fp is not None, self.filename
        where = next((i for i in self.infolist() if i.filename == "data/settings.json"), None) if writing else None
        close(self)
        if bad["on"] and where is not None:
            with open(path, "r+b") as f:
                f.seek(where.header_offset + 30 + len(where.filename) + where.compress_size // 2)
                byte = f.read(1)
                f.seek(-1, 1)
                f.write(bytes([byte[0] ^ 0xFF]))

    monkeypatch.setattr(zipfile.ZipFile, "close", closing)
    return bad


def test_a_damaged_archive_is_a_failed_backup_and_not_a_file_in_the_list(settings, db, disk):
    good = svc.daily_tick(db, settings, T0)["backup"]
    disk["on"] = True
    did = svc.daily_tick(db, settings, T0 + 25 * HOUR)
    assert did["failed"] is True and did["backup"] is None
    assert [p.name for p in svc.backups_dir(settings).iterdir()] == [good], "neither the archive nor a part of it"
    assert alerts(db, "backup.failed") == ["open"]
    disk["on"] = False
    assert svc.daily_tick(db, settings, T0 + 26 * HOUR)["backup"]


def test_a_manual_backup_says_that_it_was_written_damaged(client, disk):
    disk["on"] = True
    r = client.post("/api/v1/backups", json={})
    assert r.status_code == 500 and r.json()["code"] == "backup_damaged", r.text
    listed = client.get("/api/v1/backups").json()
    assert listed["backups"] == [] and listed["failed"]["kind"] == "manual"
    disk["on"] = False
    assert client.post("/api/v1/backups", json={}).status_code == 201


def test_the_copy_before_an_upgrade_is_read_back_too(settings, db, disk):
    with db.connection() as conn:
        conn.execute("INSERT OR REPLACE INTO settings(key, value) VALUES ('app.version', '1.0.0')")
    disk["on"] = True
    made, failed = svc.pre_upgrade_copy(settings)
    assert made is None and failed["reason"] == "failed" and list(svc.backups_dir(settings).iterdir()) == []


# ---------------------------------------------------------------- the copy outside the computer

@pytest.fixture()
def targets(db, tmp_path):
    """Two folders on other disks; one that is not mounted fails."""
    ids = {}
    with db.connection() as conn:
        for name in ("near", "far"):
            ids[name] = offbox_store.insert_target(conn, name=name, kind="local", enabled=True, config={"path": str(tmp_path / name)}, retention=RetentionPolicy(), actor=None)
    (tmp_path / "near").mkdir()
    return ids


def pushes(db, target: str) -> list[bool]:
    with db.connection(mode="read") as conn:
        return [r["ok"] for r in reversed(offbox_store.runs(conn, target, 50, "push"))]


def looks(db, settings, hours) -> None:
    for h in hours:
        svc.daily_tick(db, settings, T0 + h * HOUR)


def test_a_copy_that_failed_is_sent_again_the_same_day_to_that_target_alone(settings, db, targets, tmp_path):
    svc.daily_tick(db, settings, T0)
    assert (pushes(db, targets["near"]), pushes(db, targets["far"])) == ([True], [False]) and alerts(db, "backup.offbox_failed") == ["open"]
    (tmp_path / "far").mkdir()
    looks(db, settings, [0.5])
    assert pushes(db, targets["far"]) == [False], "not before the hour"
    looks(db, settings, [1, 2, 3, 4, 9, 20])
    assert (pushes(db, targets["near"]), pushes(db, targets["far"])) == ([True], [False, True])
    assert alerts(db, "backup.offbox_failed") == ["resolved"]
    assert {p.name for p in (tmp_path / "far").iterdir()} == {p.name for p in (tmp_path / "near").iterdir()}, "the same archive"


def test_it_is_tried_a_few_times_and_then_waits_for_the_next_copy(settings, db, targets, tmp_path):
    svc.daily_tick(db, settings, T0)
    looks(db, settings, range(1, 24))
    assert pushes(db, targets["far"]) == [False] * 4 and alerts(db, "backup.offbox_failed") == ["open"], "one alert, whatever the number of attempts"
    looks(db, settings, [24.1])
    assert pushes(db, targets["far"]) == [False] * 5 and pushes(db, targets["near"]) == [True, True]
    (tmp_path / "far").mkdir()
    looks(db, settings, [25.2])
    assert pushes(db, targets["far"])[-1] is True, "the new copy has attempts of its own"


def test_a_restart_goes_on_from_where_it_was(settings, db, targets):
    svc.daily_tick(db, settings, T0)
    looks(db, settings, [1])
    with db.connection(mode="read") as conn:
        assert json.loads(get_setting(conn, svc.DAILY_STATE_KEY))["offbox_retry"]["tries"] == 1
    again = Database(settings.db_path)
    looks(again, settings, [1.2, 2])
    assert pushes(db, targets["far"]) == [False, False], "a start is not another attempt"
    looks(again, settings, [3])
    assert pushes(db, targets["far"]) == [False] * 3


def test_what_an_administrator_sent_or_switched_off_meanwhile_is_not_sent_again(settings, db, targets, tmp_path):
    svc.daily_tick(db, settings, T0)
    (tmp_path / "far").mkdir()
    assert offbox_runtime.run_push(db, settings, targets["far"], trigger="manual")["ok"]
    looks(db, settings, range(1, 24))
    assert pushes(db, targets["far"]) == [False, True]


def test_a_newer_copy_that_was_sent_by_hand_is_enough(settings, db, targets, tmp_path, monkeypatch):
    svc.daily_tick(db, settings, T0)
    (tmp_path / "far").mkdir()
    newer = svc.backups_dir(settings) / "manual-20991231-000000.zip"
    newer.write_bytes(next(svc.backups_dir(settings).glob("auto-daily-*.zip")).read_bytes())
    assert offbox_runtime.run_push(db, settings, targets["far"], trigger="manual", archive=newer)["ok"]
    looks(db, settings, range(1, 24))
    assert pushes(db, targets["far"]) == [False, True]


def test_a_newer_copy_without_a_part_is_not_instead_of_the_whole_one(settings, db, targets, tmp_path, monkeypatch):
    svc.daily_tick(db, settings, T0)
    (tmp_path / "far").mkdir()
    newer = svc.backups_dir(settings) / "manual-20991231-000000.zip"
    newer.write_bytes(next(svc.backups_dir(settings).glob("auto-daily-*.zip")).read_bytes())
    entry = svc.entry
    monkeypatch.setattr(svc, "entry", lambda p, *a, **k: {**entry(p, *a, **k), **({"missing_parts": ["energy"]} if p.name == newer.name else {})})
    sent = offbox_runtime.run_push(db, settings, targets["far"], trigger="manual", archive=newer)
    assert sent["ok"] and "-without-energy" in sent["object"]
    looks(db, settings, range(1, 24))
    assert pushes(db, targets["far"]) == [False, True, True]


def test_a_copy_that_arrived_before_a_failure_is_not_counted(settings, db, targets, tmp_path, monkeypatch):
    """The same archive arrived, and a later transfer of it came back damaged: the bad copy is removed, and the good one was under the same name."""
    (tmp_path / "far").mkdir()
    svc.daily_tick(db, settings, T0)
    get = LocalPathDestination.get
    with monkeypatch.context() as m:
        m.setattr(LocalPathDestination, "get", lambda self, name, dst: (get(self, name, dst), dst.write_bytes(b"damaged"))[0])
        assert not offbox_runtime.run_push(db, settings, targets["far"], trigger="manual")["ok"]
    assert list((tmp_path / "far").iterdir()) == []
    name = next(svc.backups_dir(settings).glob("auto-daily-*.zip")).name
    offbox_runtime.after_backup(db, settings, name, only=[targets["far"]])
    assert pushes(db, targets["far"]) == [True, False, True] and len(list((tmp_path / "far").iterdir())) == 1


def test_a_copy_that_arrived_is_not_sent_again_because_the_old_ones_stay(settings, db, targets, tmp_path, monkeypatch):
    (tmp_path / "far").mkdir()
    plan = RetentionPolicy.plan
    monkeypatch.setattr(RetentionPolicy, "plan", lambda *a, **k: {**plan(*a, **k), "delete": ["auto-daily-20200101-000000.zip.swxb"]})
    monkeypatch.setattr(LocalPathDestination, "delete", lambda *_a: (_ for _ in ()).throw(PermissionError("read only")))
    svc.daily_tick(db, settings, T0)
    looks(db, settings, range(1, 24))
    assert pushes(db, targets["far"]) == [False] and alerts(db, "backup.offbox_failed") == ["open", "open"], "said, and sent once"


def test_a_target_that_was_switched_off_is_left_alone(settings, db, targets):
    svc.daily_tick(db, settings, T0)
    with db.connection() as conn:
        conn.execute("UPDATE backup_offbox_targets SET enabled = 0 WHERE id = ?", (targets["far"],))
    looks(db, settings, range(1, 24))
    assert pushes(db, targets["far"]) == [False]


def test_a_transfer_that_was_running_at_that_moment_is_a_reason_to_try_again(settings, db, targets):
    with offbox_runtime._LOCK:
        svc.daily_tick(db, settings, T0)
    assert pushes(db, targets["near"]) == []
    looks(db, settings, [1])
    assert pushes(db, targets["near"]) == [True]


def test_targets_that_could_not_be_read_are_all_tried_again(settings, db, targets, monkeypatch):
    with monkeypatch.context() as m:
        m.setattr(offbox_store, "list_targets", lambda *_a, **_k: (_ for _ in ()).throw(RuntimeError("locked")))
        svc.daily_tick(db, settings, T0)
    looks(db, settings, [1])
    assert pushes(db, targets["near"]) == [True] and pushes(db, targets["far"]) == [False]
