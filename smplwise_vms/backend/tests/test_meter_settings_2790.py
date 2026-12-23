"""METER-SETTINGS-2790 (docs/changes/METER-SETTINGS-2790.md): one time after which a meter is not reporting, the time of one meter, and what the settings
say about the volume - the oldest of each kind, the free space and the state history. Without a change everything is judged as before."""
from __future__ import annotations

import datetime as dt
import json
import zipfile
from pathlib import Path

import pytest
import test_meter_restore_keep_2790 as keep
import test_meter_totals_2790 as sums
from conftest import as_user, bind
from meter_control_world import ENERGY, World, iso, rows
from test_energy_integration import _draft, rid, world as billing  # noqa: F401 - the fixture
from test_meters_easy_connect_2780 import w  # noqa: F401 - the fixture

from smplwise import db as dbmod
from smplwise.services import energy_billing as eb
from smplwise.services import energy_sampler, exports

DAY = 24 * 60


@pytest.fixture()
def world(w, monkeypatch):  # noqa: F811
    return World(w, monkeypatch)


def quiet(world: World, n: int, name: str = "א") -> None:
    """A meter that was read now, and is not read any more."""
    world.put(n, name)
    world.put(n, read=False)


def own(world: World, n: int, minutes: int | None, expect: int = 200, user: str | None = None) -> dict:
    mid = world.meter[n]
    revision = world.get(f"{ENERGY}/meters/{mid}")["revision"]
    r = world.c.patch(f"{ENERGY}/meters/{mid}", json={"revision": revision, "stale_after_minutes": minutes}, headers=as_user(user) if user else {})
    assert r.status_code == expect, r.text
    return r.json()


def said(world: World) -> dict[int, tuple[str, str, str, bool]]:
    """What every place says of each meter: the list, its own page, the measurements and the control page; and whether it has an alert."""
    listed = {m["id"]: m for m in world.get(f"{ENERGY}/meters")["items"]}
    measured = {m["meter_id"]: m for m in world.get(f"{ENERGY}/measurements")["items"]}
    alerted = {a["meter_id"] for a in world.alerts() if a["kind"] == "silent"}
    out = {}
    for n, mid in world.meter.items():
        control = world.of(n)
        out[n] = (listed[mid]["state"], world.get(f"{ENERGY}/meters/{mid}")["state"], measured[mid]["state"], mid in alerted)
        assert ("silent" in control["alerts"]) == (mid in alerted)
    return out


# ---------------------------------------------------------------- the time

def test_without_a_change_every_meter_is_judged_by_the_hour_as_before(world):
    quiet(world, 1)
    world.look()
    m = world.get(f"{ENERGY}/meters")
    assert (m["stale_after_minutes"], m["items"][0]["stale_after_minutes"]) == (60, None)
    assert world.get(f"{ENERGY}/measurements")["items"][0]["not_reporting_after_seconds"] == 3600 == world.get(f"{ENERGY}/measurements")["not_reporting_after_seconds"]
    world.step(12)
    assert said(world)[1] == ("reporting",) * 3 + (False,), "exactly an hour is still in time"
    world.step(1)
    assert said(world)[1] == ("not_reporting",) * 3 + (True,)


def test_the_time_of_all_the_meters_is_one_number_everywhere(world):
    quiet(world, 1)
    world.look()
    world.patch(stale_after_minutes=120)
    world.step(24)
    assert said(world)[1] == ("reporting",) * 3 + (False,)
    assert world.control()["limits"]["silent_after_minutes"] == 120 == world.get(f"{ENERGY}/meters")["stale_after_minutes"]
    world.step(1)
    assert said(world)[1] == ("not_reporting",) * 3 + (True,)


def test_a_meter_that_reports_once_a_day_has_a_time_of_its_own(world):
    quiet(world, 1, "אחת ליום")
    quiet(world, 2, "כמו כולם")
    world.look()
    out = own(world, 1, 26 * 60)
    assert out["stale_after_minutes"] == 26 * 60
    world.step(1, minutes=90)
    assert said(world) == {1: ("reporting",) * 3 + (False,), 2: ("not_reporting",) * 3 + (True,)}
    items = {i["meter_id"]: i for i in world.get(f"{ENERGY}/measurements")["items"]}
    assert [items[world.meter[n]]["not_reporting_after_seconds"] for n in (1, 2)] == [26 * 3600, 3600]
    power = {n: next(v for v in items[world.meter[n]]["values"] if v["key"] == "energy_import") for n in (1, 2)}
    assert (power[1]["state"], power[2]["state"]) == ("late", "stale") and power[1]["value"] is None, "an old reading is never shown as the value of now"
    world.step(1, minutes=25 * 60)
    assert said(world)[1] == ("not_reporting",) * 3 + (True,)


def test_the_sums_judge_a_meter_by_its_own_time(world):
    """METER-TOTALS-2790 says of a sum how many meters are missing from it, and how many ceased to report before the time was over."""
    world.put(1, "אחת לשבוע", total_power="4000")
    world.put(2, "כמו כולם", total_power="2000")
    own(world, 1, 7 * DAY)
    sums.run(world, 3, {1: 2.0, 2: 1.0})
    for n in (1, 2):
        world.put(n, read=False)
    world.step(1, minutes=90)

    def said_of_sums() -> set[tuple[float, int, int]]:
        t, page = world.get(f"{ENERGY}/totals"), world.control()["summary"]["totals"]
        assert t["now"]["missing"] == 2 == page["now"]["missing"], "an old reading is in no load of now, and the sum of the load says so"
        return {(x["total"], x["missing"], x["behind"]) for x in (t["today"], t["month"], page["today"], page["month"], sums.report(world)["totals"])}

    assert said_of_sums() == {(9.0, 0, 1)}, "only the meter that is judged by the hour"
    own(world, 1, None)
    assert said_of_sums() == {(9.0, 0, 2)}


def test_a_main_meter_that_reports_once_a_week_does_not_make_its_sum_a_part(world):
    world.put(1, "ראשי", main=True, total_power="4000")
    world.put(2, "דירה", total_power="2000")
    own(world, 1, 7 * DAY)
    sums.run(world, 3, {1: 3.0, 2: 1.0})
    world.put(1, read=False)
    sums.run(world, 2, {2: 1.0})
    of = lambda: [(t["of"], t["main"], t["missing"], t["behind"]) for t in (world.get(f"{ENERGY}/totals")["month"], sums.report(world)["totals"])]  # noqa: E731
    assert of() == [("main", 9.0, 0, 0)] * 2
    own(world, 1, None)
    assert of() == [("main", 9.0, 0, 1)] * 2


def test_a_meter_may_also_be_watched_more_closely(world):
    quiet(world, 1)
    world.look()
    own(world, 1, 30)
    world.step(1, minutes=35)
    assert said(world)[1] == ("not_reporting",) * 3 + (True,)


def test_giving_a_silent_meter_a_longer_time_ends_its_alert(world):
    quiet(world, 1)
    world.look()
    world.step(1, minutes=70)
    assert said(world)[1][3]
    own(world, 1, 26 * 60)
    world.step(1)
    assert said(world)[1] == ("reporting",) * 3 + (False,)


def test_null_gives_the_meter_back_to_the_time_of_all(world):
    world.put(1, "א")
    own(world, 1, DAY)
    [first] = rows(world.w, "SELECT * FROM audit_log WHERE action = 'energy.meter.update'")
    assert json.loads(first["details_json"])["fields"] == ["stale_after_minutes"]
    before = world.get(f"{ENERGY}/meters/{world.meter[1]}")["revision"]
    assert own(world, 1, DAY)["revision"] == before, "the same time again changes nothing"
    assert own(world, 1, None)["stale_after_minutes"] is None
    r = world.c.patch(f"{ENERGY}/meters/{world.meter[1]}", json={"revision": before + 1, "display_name": "ב"})
    assert (r.status_code, r.json()["stale_after_minutes"]) == (200, None)


@pytest.mark.parametrize("minutes", [0, 14, 14 * DAY + 1, -60, "abc"])
def test_a_time_out_of_the_range_is_refused(world, minutes):
    world.put(1, "א")
    own(world, 1, minutes, expect=422)
    assert world.get(f"{ENERGY}/meters/{world.meter[1]}")["stale_after_minutes"] is None


def test_the_time_of_a_meter_needs_the_permission_to_manage(world):
    world.put(1, "א")
    bind(world.c, world.settings, "dana", "viewer", "installation", "*")
    own(world, 1, DAY, expect=403, user="dana")


def test_the_clock_that_is_offered_says_the_state_by_the_time_of_the_meter(world):
    quiet(world, 1)
    with world.db.connection() as conn:
        conn.execute("DELETE FROM energy_meter_sensors WHERE role = 'diagnostics'")
    world.at += dt.timedelta(minutes=90)
    after = lambda: [c["state_after"] for c in world.get(f"{ENERGY}/connect")["clocks"]]  # noqa: E731
    world.look()
    assert after() == ["not_reporting"]
    own(world, 1, DAY)
    assert after() == ["reporting"]


def test_the_bill_and_the_account_use_the_time_of_the_meter(billing):  # noqa: F811
    c, _settings, db, _store, mid, acc = billing
    with db.connection(mode="read") as conn:
        assert eb.stale_after(conn, mid) == eb.stale_after(conn) == dt.timedelta(minutes=60)
    # the last report is of 2.10 00:00 and the period ends on 3.10 00:00 (a day later)
    quiet = _draft(c, acc["id"], "2026-10-01", "2026-10-02")
    assert quiet["snapshot"]["meters"][0]["reported_to_end"] is False and "meter_not_reporting" in [n["code"] for n in quiet["snapshot"]["notes"]]
    assert c.delete(f"{ENERGY}/bills/{quiet['id']}", params={"row_version": quiet["row_version"]}).status_code in (200, 204)
    check = {"formula": {"text": "[לוח ראשי]"}}
    warned = lambda: [x["code"] for x in c.post(f"{ENERGY}/formula/check", json=check).json()["warnings"]]  # noqa: E731
    assert warned() == ["meter_not_reporting"]
    assert c.patch(f"{ENERGY}/meters/{mid}", json={"revision": c.get(f"{ENERGY}/meters/{mid}").json()["revision"], "stale_after_minutes": 26 * 60}).status_code == 200
    again = _draft(c, acc["id"], "2026-10-01", "2026-10-02")
    assert again["snapshot"]["meters"][0]["reported_to_end"] is True and "meter_not_reporting" not in [n["code"] for n in again["snapshot"]["notes"]]
    assert warned() == [] and again["kwh"] == quiet["kwh"], "only what is said of the meter changes, never the sum"


# ---------------------------------------------------------------- the volume

def storage(world: World) -> dict:
    return world.get(f"{ENERGY}/settings")["storage"]


def test_the_settings_say_what_is_the_oldest_of_each_kind(world, monkeypatch):
    s = storage(world)
    assert {k: c["oldest_at"] for k, c in s["classes"].items()} == dict.fromkeys(("raw", "intervals", "daily", "drafts", "measure_detail", "measure_summary"))
    monkeypatch.setattr(exports.shutil, "disk_usage", lambda _p: (_ for _ in ()).throw(OSError("gone")))
    assert storage(world)["disk_free_bytes"] is None, "a disk that cannot be read is not an empty one"
    monkeypatch.undo()


def test_the_oldest_moves_when_a_shorter_time_deletes(world):
    first = world.at
    world.put(1, "א", total_power="4000.0")
    world.look()
    for _ in range(4):
        world.put(1, energy=str(1500 + (world.at - first).days * 10))
        world.step(1, minutes=DAY)
        world.step(3)
    old = storage(world)["classes"]
    assert old["raw"]["oldest_at"] == old["measure_detail"]["oldest_at"] == iso(first)
    assert old["measure_summary"]["oldest_at"] == iso(first.replace(minute=0)) and old["daily"]["oldest_at"] < iso(first)
    world.patch(measure_detail_days=2)
    energy_sampler._LAST["retention"] = 0.0
    energy_sampler.janitor(world.db, world.settings, world.at.timestamp())
    cut = iso(world.at - dt.timedelta(days=2, hours=1))
    new = storage(world)["classes"]
    assert new["measure_detail"]["oldest_at"] >= cut > old["measure_detail"]["oldest_at"]
    assert {k: new[k]["oldest_at"] for k in new if k != "measure_detail"} == {k: old[k]["oldest_at"] for k in old if k != "measure_detail"}


def test_the_oldest_bill_is_of_the_electricity_or_the_water(billing):  # noqa: F811
    c, _settings, db, _store, _mid, acc = billing
    b = _draft(c, acc["id"])
    assert b["origin"] == "manual"
    s = c.get(f"{ENERGY}/settings").json()["storage"]["classes"]
    with db.connection(mode="read") as conn:
        changed = conn.execute("SELECT updated_at FROM energy_bills").fetchone()[0]
    assert s["drafts"]["oldest_at"] == changed and s["daily"]["oldest_at"].startswith("2025-08-31T2"), "the first day that has a total"
    assert c.post(f"{ENERGY}/bills/{b['id']}/issue", json={"row_version": b["row_version"], "client_request_id": rid()}).status_code == 200
    with db.connection() as conn:
        conn.execute("UPDATE energy_bills SET period_end = '2021-05-01'")
    s = c.get(f"{ENERGY}/settings").json()["storage"]["classes"]
    assert s["drafts"]["oldest_at"] is None and s["daily"]["oldest_at"] == "2021-04-30T21:00:00Z"


def test_the_state_history_is_beside_the_files(world):
    assert storage(world)["state_history"] == {"days": 30, "sensors": 0, "rows": 0, "bytes": 0}
    world.put(1, "א")
    h = storage(world)["state_history"]
    assert h["days"] == 30 and h["sensors"] > 1 and h["bytes"] > 0


# ---------------------------------------------------------------- the database

def as_2_78_wrote_it(made: Path) -> Path:
    """The same archive without the time of a meter."""
    path, member = made.with_name("of-2-78.zip"), "data/energy_meters.json"
    with zipfile.ZipFile(made) as src, zipfile.ZipFile(path, "w") as dst:
        for n in src.namelist():
            text = src.read(n)
            if n == member:
                old = [{k: v for k, v in r.items() if k != "stale_after_minutes"} for r in json.loads(text)]
                assert old and "is_main" in old[0]
                text = json.dumps(old).encode()
            dst.writestr(n, text)
    return path


def test_a_backup_of_2_78_does_not_take_the_time_of_a_meter_away(world):
    """The archive does not know the column. As the place and the main mark, the time stays; an archive that knows it brings its own."""
    quiet(world, 1, "אחת ליום")
    quiet(world, 2, "כמו כולם")
    own(world, 1, 26 * 60)
    made = keep.archive(world, old=False)
    keep.restore(world, as_2_78_wrote_it(made))
    assert dict(keep.table(world, "energy_meters", "id, stale_after_minutes")) == {world.meter[1]: 26 * 60, world.meter[2]: None}
    own(world, 1, None)
    keep.restore(world, made)
    assert dict(keep.table(world, "energy_meters", "id, stale_after_minutes"))[world.meter[1]] == 26 * 60


def test_the_migration_is_guarded_and_leaves_every_meter_as_it_was(world):
    [file] = dbmod.MIGRATIONS_DIR.glob("*_meter_own_time.sql")  # its number is set by the order of release, so it is read from the file
    number = file.name[:4]
    assert number in dbmod.GUARDED_MIGRATIONS
    world.put(1, "א")
    assert [r["stale_after_minutes"] for r in rows(world.w, "SELECT stale_after_minutes FROM energy_meters")] == [None]
    with world.db.connection() as conn:
        conn.execute("DELETE FROM schema_migrations WHERE version = ?", (int(number),))
    assert world.db.migrate() == [int(number)], "a database that has the column already is numbered, not broken"
