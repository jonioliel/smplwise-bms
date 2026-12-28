"""BACKUP-HONEST-REST-2830: "it is meant, start from here", the hourly history that is gone, the files that are gone from the disk, and what the
readiness page says. docs/changes/BACKUP-HONEST-REST-2830.md"""
from __future__ import annotations

import datetime as dt
import json
import os
import time
import types

import pytest
from conftest import as_user, bind
from test_backup_honest_2820 import STORES, alarm, archive, at, days, db, lose, measure, put, said, summary_label  # noqa: F401 - db is a fixture
from test_backup_size_2820 import API

from smplwise.services import backup as svc
from smplwise.services import backup_measured as bm
from smplwise.services import backup_offbox as ob
from smplwise.services import readiness


def zipped(settings, part: str = "energy", **kw):
    return svc.write_zip(settings, {f"{part}_meters": [{"id": "a"}]}, "auto-daily", 1, **kw)


def aged(path, seconds: float) -> None:
    os.utime(path, (time.time() - seconds,) * 2)


@pytest.mark.parametrize("since", [0, 1])
@pytest.mark.parametrize("part", list(STORES))
def test_from_here_on_the_older_measurements_are_not_missed(settings, monkeypatch, part, since):
    measure(settings, part, ["a"], days(60, "2026-06-01"))
    good = zipped(settings, part)
    aged(good, 9000)
    lose(settings, part, monkeypatch)
    if since:
        measure(settings, part, ["a"], days(since, "2026-08-01"))
    assert svc.entry(zipped(settings, part))["missing_parts"] == [part]
    time.sleep(1.1)
    here = zipped(settings, part, start_here=True)
    assert svc.entry(here)["missing_parts"] == [] and svc.read_manifest(here)["measured_from"] == [svc.entry(here)["created_at"]]
    for n in range(10):
        time.sleep(1.1 if n < 2 else 0)
        later = zipped(settings, part)
        here.unlink(missing_ok=True)  # the later copies carry the date on: the one that said it is not needed
        aged(later, 5000 - n)
        svc.prune(settings)
        assert svc.entry(later)["missing_parts"] == [] and good.is_file(), "the good one does not go at once"
    month = time.time() + (bm.HOLD_DAYS + 1) * 86400
    monkeypatch.setattr(bm.time, "time", lambda: month)
    svc.prune(settings)
    assert good.is_file() is (since == 0), "after the time to regret it goes by the count, unless no newer one has any measurements"


@pytest.mark.parametrize("part", list(STORES))
def test_a_file_that_cannot_be_read_is_no_new_start(settings, monkeypatch, part):
    """The older measurements are still what the next backup is compared with, and the good one is not let go. The other kind, which is gone, stays missed."""
    other = next(p for p in STORES if p != part)
    meters = {f"{p}_meters": [{"id": "a"}] for p in STORES}
    for p in STORES:
        measure(settings, p, ["a"], days(60, "2026-06-01"))
    good = svc.write_zip(settings, meters, "auto-daily", 1)
    aged(good, 9000)
    for p in STORES:
        lose(settings, p, monkeypatch)
    (settings.data_dir / STORES[part].FILE_NAME).write_bytes(b"not a database" * 999)
    time.sleep(1.1)
    here = svc.write_zip(settings, meters, "manual", 1, start_here=True)
    said = svc.read_manifest(here)
    assert svc.entry(here)["missing_parts"] == ["energy", "water"] and not bm.begun(here) and "measured_from" not in said
    assert said[other]["lost_days"] == 60 and not {"unread"} & (set(said[part]) | set(said[other]))
    lose(settings, part, monkeypatch)
    measure(settings, part, ["a"], days(1, "2026-08-01"))  # the file was replaced, and it is counting again
    for n in range(10):
        later = svc.write_zip(settings, meters, "auto-daily", 1)
        aged(later, 5000 - n)
        svc.prune(settings)
        assert svc.entry(later)["missing_parts"] == ["energy", "water"] and good.is_file()
    time.sleep(1.1)
    assert svc.entry(now := svc.write_zip(settings, meters, "manual", 1, start_here=True))["missing_parts"] == [] and bm.begun(now)


def test_what_is_lost_after_the_new_start_is_missed_again(settings, monkeypatch):
    measure(settings, "energy", ["a"], days(60, "2026-06-01"))
    zipped(settings, start_here=True)
    lose(settings, "energy", monkeypatch)
    assert svc.entry(zipped(settings))["missing_parts"] == ["energy"]


def test_the_good_off_box_copy_stays_for_a_while_too():
    policy = ob.RetentionPolicy(2, 0, 0, 0)
    names = [ob.object_name(f"auto-daily-202611{d:02d}-030000.zip", ("energy",) if 3 <= d < 9 else ()) for d in range(1, 16)]
    assert policy.plan(names, hold_before=["2026-11-09T03:00:00Z"])["keep"] == [names[1], *names[-2:]], "the last whole one from before"
    assert policy.plan(names, hold_before=["2026-11-12T03:00:00Z", "2026-11-09T03:00:00Z"])["keep"] == [names[1], names[10], *names[-2:]], "from before each of them"
    assert policy.plan(names)["keep"] == names[-2:]


def test_saying_it_twice_does_not_let_the_good_one_go(settings, monkeypatch):
    measure(settings, "energy", ["a"], days(60, "2026-06-01"))
    good = zipped(settings)
    aged(good, 9000)
    lose(settings, "energy", monkeypatch)
    measure(settings, "energy", ["a"], days(1, "2026-08-01"))
    said = []
    for n in range(2):
        time.sleep(1.1)
        said.append(zipped(settings, start_here=True))
        aged(said[-1], 8000 - n)
    first, second = (svc.entry(p)["created_at"] for p in said)
    time.sleep(1.1)  # in the second of said[1] a later one takes its name once it was let go, and the file is there again
    for n in range(9):  # both of them go by the count, and the later ones still know of both
        later = zipped(settings)
        aged(later, 5000 - n)
        svc.prune(settings)
    assert svc.read_manifest(later)["measured_from"] == [second, first] and bm.held_before(settings) == (second, first)
    assert good.is_file() and not said[1].is_file()


def test_a_backup_that_was_written_meanwhile_does_not_forget_it(settings, monkeypatch):
    measure(settings, "energy", ["a"], days(60, "2026-06-01"))
    zipped(settings)
    lose(settings, "energy", monkeypatch)
    time.sleep(1.1)
    here = svc.entry(zipped(settings, start_here=True))
    time.sleep(1.1)
    with monkeypatch.context() as m:  # it began before the other one was in its place
        m.setattr(bm, "starts", lambda *_: ())
        zipped(settings)
    time.sleep(1.1)
    last = zipped(settings)
    assert svc.entry(last)["missing_parts"] == [] and svc.read_manifest(last)["measured_from"] == [here["created_at"]]


def test_how_long_the_good_one_stays_is_a_setting(client, settings, monkeypatch):
    key = "backup.measurements_hold_days"
    assert client.get("/api/v1/settings").json()["settings"][key] == 30 == bm.hold_days(settings)
    assert [client.patch("/api/v1/settings", json={key: n}).status_code for n in (6, 366, 7)] == [422, 422, 200]
    assert bm.hold_days(settings) == 7 and key in svc.SETTINGS_KEEP
    zipped(settings, start_here=True)
    assert len(bm.held_before(settings)) == 1
    week = time.time() + 8 * 86400
    monkeypatch.setattr(bm.time, "time", lambda: week)
    assert bm.held_before(settings) == ()


def test_a_manager_says_it_and_it_is_written_down(client, settings, db, monkeypatch):  # noqa: F811
    with db.connection() as conn:
        conn.execute("""INSERT INTO energy_meters(id, source_kind, source_ref, display_name, unit, unit_factor, status, max_kw, revision, created_at, updated_at)
                        VALUES ('a', 'ha_entity', 'sensor.a', 'a', 'kWh', 1000, 'active', 100, 1, '2020-01-01T00:00:00Z', '2020-01-01T00:00:00Z')""")
    measure(settings, "energy", ["a"], days(60, "2026-06-01"))
    good = client.post(API, json={}).json()
    assert good["missing_parts"] == []
    lose(settings, "energy", monkeypatch)
    time.sleep(1.1)
    assert svc.daily_tick(db, settings, time.time())["backup"]
    assert alarm(db, settings) is not None and "חסרות מדידות חשמל" in summary_label(client)
    bind(client, settings, "operator-1", "operator", "installation", "*")
    assert client.post(API, json={"start_here": True}, headers=as_user("operator-1")).status_code == 403
    time.sleep(1.1)
    made = client.post(API, json={"start_here": True})
    assert made.status_code == 201 and made.json()["missing_parts"] == []
    shown = client.get(f"{API}/{made.json()['name']}")
    assert shown.status_code == 200 and shown.json()["manifest"]["measured_from"] == [made.json()["created_at"]]
    assert alarm(db, settings) is None and summary_label(client) == ""
    with db.connection(mode="read") as conn:
        rows = conn.execute("SELECT resource_id, details_json FROM audit_log WHERE action = 'backup.measurements.start_here'").fetchall()
    assert [(r[0], json.loads(r[1])) for r in rows] == [
        (made.json()["name"], {"missing_before": ["energy"], "missing_parts": [], "started": True, "held": [good["name"]], "hold_days": 30})], "what was given up, and what is kept"


class Hours:
    def __init__(self, first: int, last: int) -> None:
        self.h = range(first, last + 1)

    def last_hour(self):
        return self.h[-1] if self.h else None

    def hours_in(self, after, until):
        return sum(1 for h in self.h if after < h <= until)


def test_the_hourly_history_that_is_gone_is_missed():
    full = bm.history(None, Hours(0, 5000))
    assert full == {"measurements": True, "hours": bm.HOURS_BACK, "last_hour": 5000}
    was = bm._hours(full)
    assert bm.history(None, None) == {} and "error" not in bm.history(was, Hours(4000, 5100)), "what the retention removed is not missed"
    assert bm.history(was, None) == {"error": True, "lost_hours": bm.HOURS_BACK}
    assert bm.history(was, Hours(5001, 5010))["error"] is True and bm.history(was, Hours(0, -1))["error"] is True
    assert "error" not in bm.history(was, Hours(5001, 5010), first=5000 - bm.HOURS_BACK + 1), "a short retention may have removed them by now"
    assert bm.history(was, Hours(5001, 5010), first=5000 - bm.HOURS_BACK)["error"] is True
    assert bm._hours(bm.history(was, None)) is None, "a copy without them is not what the next one is compared with"


def test_files_that_are_gone_from_the_disk_are_a_number_and_no_alert(client, settings, db):  # noqa: F811
    refs = {"floor_images": [{"path": f"plans/gone-{n}.png"} for n in range(60)]}
    p = svc.write_zip(settings, refs, "auto-daily", 1)
    assert svc.entry(p)["missing_files"] == 60 and len(svc.read_manifest(p)["missing_files"]) == 50
    assert "לא נמצאו בדיסק: 60" in said(client) and summary_label(client) == ""
    put(settings, "auto-daily-20260601-000000.zip", kind="auto-daily", created_at=at(days=1), missing_files=["x", "y"])
    assert svc.entry(svc.backups_dir(settings) / "auto-daily-20260601-000000.zip")["missing_files"] == 2, "an archive from before 2.83"


@pytest.mark.parametrize(("parts", "words"), [((), "כן"), (("energy",), "כן, וחסרות בו מדידות חשמל"), (("energy", "water"), "כן, וחסרות בו מדידות חשמל ומים")])
def test_the_readiness_page_says_that_measurements_are_missing(client, settings, db, parts, words):  # noqa: F811
    put(settings, "auto-daily-20261101-000000.zip", kind="auto-daily", **{p: {"error": True} for p in parts})
    with db.connection(mode="read") as conn:
        fact = readiness.check_backup(readiness.Ctx(conn, settings, dt.datetime.now(dt.timezone.utc)))["facts"][0]
    assert (str(fact["value"]), fact["ok"]) == (words, not parts)
