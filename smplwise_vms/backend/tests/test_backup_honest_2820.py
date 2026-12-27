"""BACKUP-HONEST-2820: nobody is told that there is a good backup when there is none - an uploaded file, a copy of the tables alone and a copy that
was made without the measurements are each called what they are."""
from __future__ import annotations

import datetime as dt
import os
import time

import pytest
from conftest import seed_tree
from test_backup_size_2820 import API, GOOD, crafted, said

from smplwise.db import Database, set_setting
from smplwise.services import backup as svc
from smplwise.services import backup_offbox as ob
from smplwise.services import backup_drill, notify_sources, offbox_runtime, readiness
from smplwise.services import energy_store as est
from smplwise.services import meter_history as mh
from smplwise.services import water_meters as wm
from smplwise.services.emergency import engine


def at(**ago: float) -> str:
    return (dt.datetime.now(dt.timezone.utc) - dt.timedelta(**ago)).strftime("%Y-%m-%dT%H:%M:%SZ")


def put(settings, name: str, **fields) -> None:
    (svc.backups_dir(settings) / name).write_bytes(crafted({**GOOD, "created_at": at(), "app_version": "2.82.0", "schema_version": 1, **fields}))


def alarm(db, settings) -> dict | None:
    """The open alarm "the backup failed", after a round of the monitor."""
    with db.connection() as conn:
        notify_sources.backup_resolution(conn, notify_sources._backup_facts(settings))
        r = conn.execute("SELECT * FROM notifications WHERE source = 'backup.failed' AND state != 'resolved'").fetchone()
        return dict(r) if r else None


@pytest.fixture()
def db(client, settings):
    seed_tree(client)
    return Database(settings.db_path)


def summary_label(client) -> str:
    return next((i["label"] for i in client.get("/api/v1/health/summary").json()["items"] if i["id"] == "backups"), "")


# ---------------------------------------------------------------- a file somebody uploaded

@pytest.mark.parametrize("ahead_h", [0, 24])
def test_an_uploaded_file_ends_neither_the_failure_nor_the_age(client, settings, db, ahead_h):
    put(settings, "auto-daily-20200101-000000.zip", kind="auto-daily", created_at=at(days=5))
    notify_sources.backup_failed(db)
    time.sleep(1.1)
    raw = crafted({**GOOD, "created_at": at(hours=-ahead_h)})
    assert client.post(f"{API}/upload", files={"file": ("copy.zip", raw, "application/zip")}).status_code == 201
    assert alarm(db, settings) is not None
    facts = notify_sources._backup_facts(settings)
    assert facts["none"] is False and facts["age_s"] > 4 * 86400
    assert "ישן" in summary_label(client)
    with db.connection(mode="read") as conn:
        assert readiness.check_backup(readiness.Ctx(conn, settings, dt.datetime.now(dt.timezone.utc)))["facts"][0]["ok"] is (_max_age(conn) >= 5)
        assert next(f["value"] for f in engine.e16(engine.Ctx(conn, settings))["facts"] if f["key"] == "backup_days") >= 4.9
    # the drill and the off-box copy take the installation's own archive, not the newer file of somebody
    assert backup_drill.latest_archive(settings).name == offbox_runtime.latest_archive(settings).name == "auto-daily-20200101-000000.zip"
    assert client.post(API, json={}).status_code == 201
    assert alarm(db, settings) is None and summary_label(client) == ""


def _max_age(conn) -> float:
    return readiness._num(conn, "readiness.backup_max_age_days")


def test_only_an_uploaded_file_is_no_backup_and_can_still_be_tried(client, settings, db):
    name = client.post(f"{API}/upload", files={"file": ("copy.zip", crafted(GOOD), "application/zip")}).json()["name"]
    assert notify_sources._backup_facts(settings)["none"] is True and "אין עדיין גיבוי" in summary_label(client)
    assert backup_drill.latest_archive(settings).name == name  # a new computer: the file that was brought is what there is to try


def test_an_own_copy_from_before_the_clock_went_back_does_not_end_a_failure(settings, db):
    put(settings, "manual-20990101-000000.zip", created_at=at(hours=-20))
    notify_sources.backup_failed(db)
    assert alarm(db, settings) is not None


# ---------------------------------------------------------------- the copies of the tables alone

def test_copies_of_the_tables_alone_never_push_out_one_with_its_files(settings, db):
    keep, now = svc.KEEP["auto-pre-upgrade"], time.time()

    def make(name: str, n: int, **fields) -> None:
        put(settings, f"auto-pre-upgrade-{name}.zip", kind="auto-pre-upgrade", **fields)
        os.utime(svc.backups_dir(settings) / f"auto-pre-upgrade-{name}.zip", (now - n, now - n))

    for n in range(keep + 1):
        make(f"whole{n}", 1000 + n)
        make(f"tables{n}", n, without_files=True)
    svc.prune(settings)
    left = {p.name for p in svc.backups_dir(settings).iterdir()}
    assert left == {f"auto-pre-upgrade-{w}{n}.zip" for w in ("whole", "tables") for n in range(keep)}


def test_the_last_copy_with_the_measurements_stays_until_there_is_a_newer_one(settings, db):
    keep, now = svc.KEEP["auto-daily"], time.time()

    def make(name: str, ago: float, **fields) -> None:
        put(settings, f"auto-daily-{name}.zip", kind="auto-daily", **fields)
        os.utime(svc.backups_dir(settings) / f"auto-daily-{name}.zip", (now - ago, now - ago))

    make("older", 10**6)
    make("whole", 10**5)
    for n in range(keep + 1):
        make(f"part{n}", 1000 - n, energy={"daily": 0, "history": False, "error": True})
    svc.prune(settings)
    left = {p.name for p in svc.backups_dir(settings).iterdir()}
    assert left == {"auto-daily-whole.zip"} | {f"auto-daily-part{n}.zip" for n in range(1, keep + 1)}
    make("new", 1)
    svc.prune(settings)
    assert {p.name for p in svc.backups_dir(settings).iterdir()} == {"auto-daily-new.zip"} | {f"auto-daily-part{n}.zip" for n in range(2, keep + 1)}


@pytest.mark.parametrize("policy", [ob.RetentionPolicy(), ob.RetentionPolicy(3, 0, 0, 0), ob.RetentionPolicy(1, 7, 0, 0)])
def test_the_last_off_box_copy_with_the_measurements_stays_until_there_is_a_newer_one(policy):
    """The same rule outside the computer, whatever is kept there: a year of copies without the measurements removes the last good one never."""
    day, there = dt.date(2026, 3, 1), set()

    def push(without: tuple[str, ...] = ()) -> str:
        nonlocal day
        name = ob.object_name(f"auto-daily-{day:%Y%m%d}-030000.zip", without)
        there.add(name)
        there.difference_update(policy.plan(there)["delete"])
        day += dt.timedelta(days=1)
        return name

    for _ in range(30):
        good = push()
    for n in range(365):
        push(("energy", "water") if n % 2 else ("water",))
        assert good in there
    new = push()
    assert new in there and good not in there


def test_an_off_box_copy_without_the_measurements_says_so_in_its_name(settings, db, monkeypatch):
    sent = {}

    class Dest:
        def close(self) -> None:
            pass

    monkeypatch.setattr(offbox_runtime, "_load", lambda *_a: ({"id": "t", "name": "t", "retention": None}, None))
    monkeypatch.setattr(offbox_runtime, "_build", lambda *_a: Dest())
    monkeypatch.setattr(offbox_runtime, "push", lambda archive, dest, key, *, left_out, **k: sent.update(name=ob.object_name(archive, left_out)) or {"ok": True})
    put(settings, "auto-daily-20261101-030000.zip", kind="auto-daily", water={"error": True})
    offbox_runtime.run_push(db, settings, "t", trigger="manual")
    assert sent["name"] == "auto-daily-20261101-030000-without-water.zip.swxb"
    put(settings, "auto-daily-20261101-030000.zip", kind="auto-daily")
    offbox_runtime.run_push(db, settings, "t", trigger="manual")
    assert sent["name"] == "auto-daily-20261101-030000.zip.swxb"


# ---------------------------------------------------------------- the measurements that could not be read

def break_parts(monkeypatch, settings, parts) -> None:
    def fails(_settings):
        raise RuntimeError("damaged")

    for part, module in (("energy", est), ("water", wm)):
        if part in parts:
            (settings.data_dir / module.FILE_NAME).write_bytes(b"no database")
            monkeypatch.setattr(module, "store_for", fails)


@pytest.mark.parametrize(("parts", "words"), [(["energy"], "חסרות מדידות חשמל"), (["water"], "חסרות מדידות מים"), (["energy", "water"], "חסרות מדידות חשמל ומים")])
def test_a_daily_copy_without_the_measurements_is_marked_and_told(client, settings, db, monkeypatch, parts, words):
    now = time.time()
    with monkeypatch.context() as m:
        break_parts(m, settings, parts)
        did = svc.daily_tick(db, settings, now)
        assert did["backup"] and did["failed"] is False, "there is a copy, and it is not made again every hour"
        assert svc.daily_tick(db, settings, now + 3600)["backup"] is None
    listed = client.get(API).json()["backups"]
    assert [(b["missing_parts"], b["valid"], b["without_files"]) for b in listed] == [(parts, True, False)]
    a = alarm(db, settings)
    assert a is not None and words in a["place"]
    assert words in said(client) and words in summary_label(client)
    for part, module in (("energy", est), ("water", wm)):
        (settings.data_dir / module.FILE_NAME).unlink(missing_ok=True)
    time.sleep(1.1)
    assert svc.daily_tick(db, settings, now + 90000)["backup"]
    assert alarm(db, settings) is None and summary_label(client) == "" and client.get(API).json()["backups"][0]["missing_parts"] == []


def test_the_history_of_the_measurements_that_could_not_be_read_is_marked_too(client, settings, db, monkeypatch):
    def fails(_settings):
        raise RuntimeError("damaged")

    monkeypatch.setattr(mh, "existing", fails)
    assert client.post(API, json={}).json()["missing_parts"] == []  # the setting does not ask for it
    with db.connection() as conn:
        set_setting(conn, "energy.include_history_in_backup", "true")
    assert client.post(API, json={}).json()["missing_parts"] == ["energy"]


def test_the_number_of_backups_in_the_health_report_leaves_the_tables_alone_out(client, settings, db):
    client.post(API, json={})
    put(settings, "auto-pre-upgrade-20200101-000000.zip", kind="auto-pre-upgrade", without_files=True, created_at=at(days=1))
    assert said(client).startswith("גיבוי אחד")


# ---------------------------------------------------------------- a measurement file that is gone, or was replaced by an empty one

STORES = {"energy": est, "water": wm}


def days(n: int, start: str) -> list[str]:
    return [(dt.date.fromisoformat(start) + dt.timedelta(days=i)).isoformat() for i in range(n)]


def measure(settings, part: str, meters: list[str], dates: list[str]) -> None:
    rows = [{"meter": m, "date": d, "wh": 100, "covered_s": 86400, "day_s": 86400, "quality_max": 0} for m in meters for d in dates]
    STORES[part].store_for(settings).import_daily(rows, set(meters), False)


def lose(settings, part: str, monkeypatch) -> None:
    """The file is another one from now on (an open file cannot be deleted on every system)."""
    monkeypatch.setattr(STORES[part], "FILE_NAME", f"other-{STORES[part].FILE_NAME}")


def archive(settings, part: str, meters: list[str], kind: str = "auto-daily"):
    return svc.write_zip(settings, {f"{part}_meters": [{"id": m} for m in meters]}, kind, 1)


@pytest.mark.parametrize("since", [0, 1])
@pytest.mark.parametrize("part", list(STORES))
def test_measurements_that_are_gone_are_missing_and_the_last_good_copy_stays(settings, monkeypatch, part, since):
    never = archive(settings, part, ["a", "b"])
    assert svc.entry(never)["missing_parts"] == [], "an installation that never had measurements misses nothing"
    measure(settings, part, ["a", "b"], days(60, "2026-06-01"))
    good = archive(settings, part, ["a", "b"])
    lose(settings, part, monkeypatch)
    if since:  # an empty file took its place, and it is counting again
        measure(settings, part, ["a", "b"], days(since, "2026-08-01"))
    for n, p in enumerate((never, good)):
        os.utime(p, (time.time() - 9000 + n,) * 2)
    for n in range(10):
        later = archive(settings, part, ["a", "b"])
        os.utime(later, (time.time() - 5000 + n,) * 2)
        svc.prune(settings)
        assert svc.entry(later)["missing_parts"] == [part] and good.is_file(), n
    assert svc.read_manifest(later)[part]["lost_days"] == 120
    # the days are brought back: the next copy is whole, and the old one is one of many again
    measure(settings, part, ["a", "b"], days(60, "2026-06-01"))
    assert svc.entry(archive(settings, part, ["a", "b"]))["missing_parts"] == []
    svc.prune(settings)
    assert not good.is_file()


def test_fewer_days_are_missed_only_when_more_than_half_are_gone(settings, monkeypatch):
    measure(settings, "energy", ["a", "b"], days(60, "2026-06-01"))
    first = archive(settings, "energy", ["a", "b"])
    lose(settings, "energy", monkeypatch)
    measure(settings, "energy", ["a"], days(60, "2026-06-01"))
    assert svc.entry(archive(settings, "energy", ["a"]))["missing_parts"] == [], "the days of a meter somebody removed are not missed"
    for p in svc.backups_dir(settings).glob("*.zip"):
        if p != first:
            p.unlink()
    lose(settings, "energy", monkeypatch)
    measure(settings, "energy", ["a", "b"], days(29, "2026-06-01"))
    assert svc.entry(archive(settings, "energy", ["a", "b"]))["missing_parts"] == ["energy"]
    measure(settings, "energy", ["a", "b"], days(30, "2026-06-01"))
    assert svc.entry(archive(settings, "energy", ["a", "b"]))["missing_parts"] == []


def test_what_the_retention_removed_is_not_missed(settings, monkeypatch):
    measure(settings, "energy", ["a"], days(1500, "2022-06-01"))
    archive(settings, "energy", ["a"])
    lose(settings, "energy", monkeypatch)
    measure(settings, "energy", ["a"], days(1500, "2022-06-01")[-365:])
    assert svc.entry(archive(settings, "energy", ["a"]))["missing_parts"] == []


def test_an_older_copy_that_cannot_be_compared_never_stops_a_backup_and_the_one_before_it_is_compared(settings, monkeypatch):
    put(settings, "auto-daily-20260601-000000.zip", kind="auto-daily", energy={"daily": 3})  # it says so, and has no such member
    assert svc.entry(archive(settings, "energy", ["a"]))["missing_parts"] == []
    measure(settings, "energy", ["a"], days(3, "2026-06-01"))
    archive(settings, "energy", ["a"])
    put(settings, "auto-daily-20260602-000000.zip", kind="auto-daily", created_at=at(seconds=-60), energy={"daily": 3})  # newer than the good one
    lose(settings, "energy", monkeypatch)
    assert svc.entry(archive(settings, "energy", ["a"]))["missing_parts"] == ["energy"]


def test_the_way_back_of_an_upgrade_and_the_last_good_copy_both_stay(settings):
    """PRE-UPGRADE-COPY-KEEP-2810 and this row in one rule: the held files count first, each among its own, and the newest whole copy stays beyond them."""
    def copy(n: int, **fields) -> str:
        name = f"auto-pre-upgrade-202611{n:02d}-000000.zip"
        put(settings, name, kind="auto-pre-upgrade", created_at=at(hours=40 - n), **fields)
        os.utime(svc.backups_dir(settings) / name, (time.time() - (40 - n) * 3600,) * 2)
        return name

    def left() -> set[str]:
        return {p.name for p in svc.backups_dir(settings).glob("*.zip")}

    keep = svc.KEEP["auto-pre-upgrade"]
    oldest, light_old, good = copy(1), copy(2, without_files=True), copy(3)
    partial = [copy(n, energy={"error": True}) for n in range(4, 6 + keep)]
    light = [copy(n, without_files=True) for n in range(20, 21 + keep)]
    svc.prune(settings, {oldest, light_old})
    assert left() == {oldest, good, *partial[1 - keep:], light_old, *light[1 - keep:]}
    svc.prune(settings)
    assert good in left() and oldest not in left(), "a file nobody holds goes by its age"
