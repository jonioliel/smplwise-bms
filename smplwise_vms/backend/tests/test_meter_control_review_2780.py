"""METER-CONTROL-SERVER-2780, the independent review of 22.12: a damaged history file stops nothing, and a number that would count a meter twice is
never shown - on the page of meter control and in the monthly report of the building. Every name is invented."""
from __future__ import annotations

import datetime as dt
import io
import logging
import sqlite3
import zipfile
from zoneinfo import ZoneInfo

import pytest
from fastapi.testclient import TestClient
from meter_control_world import CONTROL, ENERGY, TREE, World
from test_energy_store import add_meter
from test_meters_easy_connect_2780 import w  # noqa: F401 - the fixture

from smplwise.db import Database
from smplwise.services import building_report, building_report_layout, energy_backup, energy_sampler, meter_watch
from smplwise.services import meter_alerts as ma
from smplwise.services import meter_history as mh

UTC = dt.timezone.utc
TZ = ZoneInfo("Asia/Jerusalem")


@pytest.fixture
def world(w, monkeypatch) -> World:  # noqa: F811
    return World(w, monkeypatch)


# ---------------------------------------------------------------- a damaged measure.db

def spoil(world: World, how: str = "not_a_database") -> bytes:
    """The file of the history as a full disk or a power cut may leave it."""
    path = world.settings.data_dir / mh.FILE_NAME
    world.store().db.close_pool()
    with sqlite3.connect(path) as conn:
        conn.execute("PRAGMA wal_checkpoint(TRUNCATE)")
        conn.execute("PRAGMA journal_mode=DELETE")
    conn.close()
    good = path.read_bytes()
    if how == "not_a_database":
        mh._reset_for_tests()
        text = b"this is not a database, " * 400
    else:  # the first page is right, so the file opens; what is behind it is not
        text = good[:4096] + b"\xff" * (len(good) - 4096)
    path.write_bytes(text)
    return text


@pytest.mark.parametrize("how", ["not_a_database", "pages"])
def test_a_damaged_history_file_stops_no_page(world, how):
    world.put(1, "ראשי", main=True)
    world.step(3)
    spoil(world, how)
    c = TestClient(world.c.app, raise_server_exceptions=False)
    mid = world.meter[1]
    for path in (f"{ENERGY}/settings", CONTROL, f"{CONTROL}/lines", f"{CONTROL}/history?meter_ids={mid}&range=hour", f"{CONTROL}/history?meter_ids={mid}&range=month", f"{ENERGY}/meters", f"{CONTROL}/alerts"):
        r = c.get(path)
        assert r.status_code == 200, (path, r.text[:300])
    assert world.control()["summary"]["power_kw"] == 24.0  # what the meters show now does not come from the history


@pytest.mark.parametrize("how", ["not_a_database", "pages"])
def test_a_damaged_history_file_is_put_aside_and_a_new_one_begins(world, how, caplog):
    world.put(1, "ראשי", main=True)
    world.step(3)
    text = spoil(world, how)
    with caplog.at_level(logging.WARNING, logger="smplwise.energy"):
        world.get(f"{CONTROL}/lines")
        world.get(f"{CONTROL}/lines")
        world.control()
    aside = [p for p in world.settings.data_dir.iterdir() if ".damaged-" in p.name and not p.name.endswith(("-wal", "-shm"))]
    assert [p.name.split(".damaged-")[0] for p in aside] == [mh.FILE_NAME]
    assert aside[0].read_bytes()[100:] == text[100:], "kept as it is, never deleted (opening a file may change its first 100 bytes)"
    assert len([r for r in caplog.records if "history" in r.getMessage() and r.levelno >= logging.WARNING]) == 1, "said once"
    world.step()
    assert world.store().counts()["detail"] == 1


def test_no_more_than_three_damaged_files_are_kept_and_then_the_history_waits(world):
    world.put(1, "א")
    for _ in range(5):
        world.step()
        if (world.settings.data_dir / mh.FILE_NAME).exists() and mh.existing(world.settings) is not None:
            spoil(world)
        assert world.get(f"{CONTROL}/lines")["items"] == []
    aside = [p for p in world.settings.data_dir.iterdir() if ".damaged-" in p.name and not p.name.endswith(("-wal", "-shm"))]
    assert len(aside) == mh.ASIDE_MAX == 3
    assert mh.existing(world.settings) is None and world.control()["summary"]["power_kw"] is not None


def test_a_file_that_is_busy_is_not_damaged(world, monkeypatch):
    world.put(1, "א")
    world.step()
    mh._reset_for_tests()

    def busy(*_a, **_k):
        raise sqlite3.OperationalError("database is locked")

    monkeypatch.setattr(mh.MeasureStore, "__init__", busy)
    assert mh.existing(world.settings) is None
    assert not [p for p in world.settings.data_dir.iterdir() if ".damaged-" in p.name]


@pytest.mark.parametrize("how", ["not_a_database", "pages"])
def test_a_damaged_history_file_does_not_cost_the_backup(world, how):
    world.put(1, "א")
    world.step(2)
    spoil(world, how)
    with zipfile.ZipFile(io.BytesIO(), "w") as z:
        info = energy_backup.add_to_zip(world.settings, z, with_history=True)
        assert info["history"] is True and {energy_backup.DAILY_MEMBER, energy_backup.DB_MEMBER} <= set(z.namelist()), "the counters of the bills are in the archive"


def test_a_backup_is_made_also_when_the_history_cannot_be_opened(world, monkeypatch):
    world.put(1, "א")
    world.step()

    def fail(_settings):
        raise sqlite3.DatabaseError("file is not a database")

    monkeypatch.setattr(mh, "existing", fail)
    with zipfile.ZipFile(io.BytesIO(), "w") as z:
        assert "measurements" not in energy_backup.add_to_zip(world.settings, z, with_history=True)


def test_an_archive_with_a_damaged_history_does_not_touch_the_sound_file(world, tmp_path):
    world.put(1, "א")
    world.step(3)
    copy = tmp_path / "archived.db"
    world.store().copy_to(copy)
    copy.write_bytes(copy.read_bytes()[:4096] + b"\xff" * (copy.stat().st_size - 4096))
    before = world.store().counts()
    with pytest.raises(ValueError):
        world.store().import_file(copy, set(world.meter.values()), True)
    assert world.store().counts() == before and not [p for p in world.settings.data_dir.iterdir() if ".damaged-" in p.name]


def test_alerts_and_the_hourly_cleaning_go_on_without_the_history(world, monkeypatch):
    world.put(1, "א", l3_voltage="204.6")

    def broken(*_a, **_k):
        raise sqlite3.DatabaseError("database disk image is malformed")

    monkeypatch.setattr(mh, "store_for", broken)
    for _ in range(4):
        world.at += dt.timedelta(minutes=5)
        world._write(1)
        energy_sampler.beat(world.db, world.settings, world.at.timestamp())
    assert [a["kind"] for a in world.control()["alerts"]] == ["voltage"]
    monkeypatch.setattr(mh, "existing", broken)
    energy_sampler._reset_for_tests()
    out = energy_sampler.janitor(world.db, world.settings, world.at.timestamp())
    assert out is not None and "alerts" in out["measurements"]


def test_an_alert_that_could_not_be_written_begins_at_its_first_reading_the_next_time(world, monkeypatch):
    world.put(1, "א", l3_voltage="204.6")
    real, first = ma.write, world.at + dt.timedelta(minutes=5)

    def locked(*_a, **_k):
        raise sqlite3.OperationalError("database is locked")

    world.step(2)
    monkeypatch.setattr(ma, "write", locked)
    world.at += dt.timedelta(minutes=5)
    world._write(1)
    with pytest.raises(sqlite3.OperationalError):
        meter_watch.run(world.db, world.settings, world.at.timestamp())
    monkeypatch.setattr(ma, "write", real)
    world.step()
    [alert] = world.control()["alerts"]
    assert (alert["kind"], alert["started_at"]) == ("voltage", first.strftime("%Y-%m-%dT%H:%M:%SZ"))


# ---------------------------------------------------------------- the load of the building

def summary(world: World, **params: str) -> dict:
    return world.control(**params)["summary"]


def test_a_main_that_feeds_meters_and_was_not_placed_itself_is_the_top_of_the_tree(world):
    world.put(1, "ראשי", main=True, total_power="20000")
    a, b = world.put(2, "דירה 1", total_power="12000"), world.put(3, "דירה 2", total_power="8000")
    for i in range(1, 5):
        world.put(1, energy=f"{1500 + i}.0")
        world.step(minutes=15)
    r = world.c.put(TREE, json={"revision": 0, "items": [{"meter_id": a, "parent_id": world.meter[1]}, {"meter_id": b, "parent_id": world.meter[1]}]})
    assert r.status_code == 200, r.text
    c = world.control()
    s = c["summary"]
    assert (s["source"], s["meter_ids"], s["power_kw"], s["power_reason"]) == ("main", [world.meter[1]], 20.0, None)
    assert s["today_kwh"] is not None and c["tree"]["not_placed"] == 1


def test_a_board_in_the_tree_does_not_replace_the_main_nobody_placed(world):
    world.put(1, "ראשי", main=True, total_power="20000")
    world.put(2, "לוח", total_power="12000")
    world.put(3, "דירה", total_power="8000")
    world.tree({3: 2})
    assert (summary(world)["source"], summary(world)["meter_ids"], summary(world)["power_kw"]) == ("main", [world.meter[1]], 20.0)


EMPTY = ("power_kw", "power_read_at", "yesterday_kw", "peak_kw", "peak_at", "today_kwh", "yesterday_kwh")


@pytest.mark.parametrize("with_a_flat", [False, True])
def test_several_mains_without_a_tree_have_no_sum(world, with_a_flat):
    for n, watts in ((1, "20000"), (2, "12000"), (3, "8000")):
        world.put(n, f"ראשי {n}", main=True, total_power=watts)
    if with_a_flat:
        world.put(4, "דירה", total_power="5000")
    world.step(3)
    s = summary(world)
    if with_a_flat:  # METER-TOTALS-2790: what the units measured, and why it is not the main
        assert (s["source"], s["meter_ids"], s["power_kw"], s["missing"], s["totals"]["reason"]) == ("meters", [world.meter[4]], 5.0, 0, "several_mains")
    else:
        assert (s["source"], s["meter_ids"], s["missing"], s["power_reason"]) == (None, [], 0, "several_mains")
        assert {s[k] for k in EMPTY} == {None}
    world.tree({1: None, 2: 1, 3: 1})
    s = summary(world)
    assert (s["source"], s["power_kw"], s["power_reason"]) == ("main", 20.0, None)


def test_a_second_main_beside_the_tree_is_not_added_until_it_is_placed(world):
    world.put(1, "ראשי א", main=True, total_power="20000")
    world.put(2, "ראשי ב", main=True, total_power="12000")
    world.put(3, "דירה", total_power="8000")
    world.tree({1: None, 3: 1})
    assert (summary(world)["power_kw"], summary(world)["totals"]["reason"]) == (8.0, "several_mains")
    world.tree({2: None})
    assert (summary(world)["power_kw"], summary(world)["power_reason"]) == (32.0, None)


def second_building(db: Database) -> None:
    """A building `b2` with the floor `b2f`, beside the first one of the site."""
    with db.connection() as conn:
        conn.execute("INSERT OR IGNORE INTO sites(id, name, created_at, updated_at) VALUES ('s0', 'אתר', 'x', 'x')")
        site_id = (conn.execute("SELECT site_id FROM buildings").fetchone() or ["s0"])[0]
        conn.execute("INSERT INTO buildings(id, site_id, name, sort_order, created_at, updated_at) VALUES ('b2', ?, 'בניין ב', 2, 'x', 'x')", (site_id,))
        conn.execute("INSERT INTO floors(id, building_id, name, level, sort_order, created_at, updated_at) VALUES ('b2f', 'b2', 'קרקע', 0, 1, 'x', 'x')")
        conn.execute("INSERT INTO settings(key, value) VALUES ('home.multi_building.enabled', 'on') ON CONFLICT(key) DO UPDATE SET value = 'on'")


@pytest.mark.parametrize("tree", [None, {1: None, 2: 1, 3: 1}, {1: None, 2: 1, 3: 1, 4: None}, {2: 1, 3: 1}])
def test_the_meters_of_a_building_without_a_main_are_in_the_sum_of_the_site(world, tree):
    second_building(world.db)
    here = {"floor_id": world.ids["floor2"]}
    world.put(1, "ראשי א", main=True, total_power="20000", place=here)
    world.put(2, "דירה 1", total_power="12000", place=here)
    world.put(3, "דירה 2", total_power="8000", place=here)
    world.put(4, "חנות", total_power="5000", place={"floor_id": "b2f"})
    if tree:
        world.tree(tree)
    for i in range(1, 5):
        world.put(1, energy=f"{1500 + 2 * i}.0")
        world.put(4, energy=f"{1500 + i}.0")
        world.step(minutes=15)
    s = summary(world)
    assert (s["source"], sorted(s["meter_ids"]), s["missing"]) == ("meters", sorted([world.meter[1], world.meter[4]]), 0)
    assert s["power_kw"] == s["peak_kw"] == 25.0 == 12.0 + 8.0 + 5.0, "what the meters page adds up when the main measures what its meters do"
    whole = s["today_kwh"]
    assert summary(world, building=world.ids["building"])["power_kw"] == 20.0 and summary(world, building="b2")["power_kw"] == 5.0
    assert whole == pytest.approx(summary(world, building=world.ids["building"])["today_kwh"] + summary(world, building="b2")["today_kwh"])
    world.put(5, "לא ידוע איפה", total_power="1000")
    assert (summary(world)["power_kw"]) == 25.0, "a meter with no building counts as behind the main"
    world.put(4, read=False)
    world.put(1, total_power="unavailable")
    s = summary(world)
    assert (s["power_kw"], s["missing"], s["totals"]["now"]["of"]) == (26.0, 1, "units"), "a main that is not read is never left out in silence"


def test_a_main_whose_building_is_unknown_may_hold_every_meter(world):
    second_building(world.db)
    world.put(1, "ראשי", main=True, total_power="20000")
    world.put(2, "דירה", total_power="12000", place={"floor_id": world.ids["floor2"]})
    world.put(3, "חנות", total_power="5000", place={"floor_id": "b2f"})
    assert (summary(world)["source"], summary(world)["power_kw"]) == ("main", 20.0)
    world.tree({1: None, 2: 1})  # now the tree says where it is
    assert summary(world)["power_kw"] == 25.0


def test_the_mains_of_two_buildings_are_added(world):
    second_building(world.db)
    world.put(1, "ראשי א", main=True, total_power="20000", place={"floor_id": world.ids["floor2"]})
    world.put(2, "ראשי ב", main=True, total_power="12000", place={"floor_id": "b2f"})
    assert (summary(world)["source"], summary(world)["power_kw"]) == ("main", 32.0)
    world.put(3, "ראשי ג", main=True, total_power="3000", place={"floor_id": world.ids["floor3"]})  # a second one in the first building
    assert (summary(world)["power_kw"], summary(world)["power_reason"]) == (None, "several_mains")


# ---------------------------------------------------------------- the monthly report of the building

class Days:
    """The daily consumption of a month: `wh` on its first day, the month before `before` on its first day."""

    def __init__(self, now: dict[str, int], before: dict[str, int] | None = None) -> None:
        self.now, self.before = now, before or {}

    def daily(self, meter_id: str, a: dt.date, b: dt.date) -> dict:
        wh = (self.now if a == dt.date(2026, 12, 1) else self.before if a == dt.date(2026, 11, 1) else {}).get(meter_id)
        return {} if wh is None else {a: (wh, 86400, 86400)}

    def cursor_info(self, meter_ids: list[str]) -> dict:
        return {}


def report(db: Database, days: Days) -> dict:
    lo, hi = (int(dt.datetime(*d, tzinfo=TZ).timestamp()) for d in ((2026, 12, 1), (2027, 1, 1)))
    with db.connection(mode="read") as conn:
        return building_report.energy(conn, days, TZ, lo, hi)


@pytest.fixture
def site(settings) -> Database:
    db = Database(settings.db_path)
    db.migrate()
    return db


def mark(db: Database, *mains: str) -> None:
    with db.connection() as conn:
        conn.executemany("UPDATE energy_meters SET is_main = 1 WHERE id = ?", [(m,) for m in mains])


def feed(db: Database, tree: dict[str, str | None]) -> None:
    with db.connection() as conn:
        conn.executemany("INSERT INTO energy_meter_feeds(meter_id, parent_id, revision) VALUES (?, ?, 1)", list(tree.items()))


def test_the_report_without_marks_and_without_a_tree_is_as_it_was(site):
    a, b, c, gone = (add_meter(site, n) for n in ("א", "ב", "ג", "ד"))
    with site.connection() as conn:
        conn.execute("UPDATE energy_meters SET status = 'paused' WHERE id = ?", (c,))
        conn.execute("UPDATE energy_meters SET status = 'retired', retired_at = '2026-12-20T00:00:00Z' WHERE id = ?", (gone,))
    e = report(site, Days({a: 100_000, b: 50_000, c: 25_000, gone: 10_000}, {a: 80_000, b: 20_000}))
    assert e["daily"][0] == {"date": "2026-12-01", "kwh": 185.0}
    assert e["totals"]["total"] == e["totals"]["units"] == 185.0 and e["totals"]["main"] is None  # METER-TOTALS-2790: beside what was there
    assert {k: v for k, v in e.items() if k not in ("daily", "totals", "prev_totals")} == {  # to the last field what 2.77 answers
        "available": True, "total_kwh": 185.0, "prev_total_kwh": 100.0, "change_pct": 85.0, "meters": [
            {"name": n, "kwh": k, "prev_kwh": p, "last_year_kwh": None, "coverage": 3} for n, k, p in (("א", 100.0, 80.0), ("ב", 50.0, 20.0), ("ג", 25.0, None), ("ד", 10.0, None))]}


def test_the_report_does_not_count_the_main_meter_and_what_it_feeds(site):
    main, a, b = (add_meter(site, n) for n in ("ראשי", "דירה 1", "דירה 2"))
    mark(site, main)
    days = Days({main: 300_000, a: 180_000, b: 110_000}, {main: 200_000, a: 120_000, b: 70_000})
    e = report(site, days)
    assert (e["total_kwh"], e["prev_total_kwh"], e["change_pct"], e["daily"][0]["kwh"], len(e["meters"])) == (300.0, 200.0, 50.0, 300.0, 3)
    feed(site, {a: main, b: main})
    assert report(site, days)["total_kwh"] == 300.0


def test_the_report_of_a_tree_without_marks_counts_its_top(site):
    board, a, b = (add_meter(site, n) for n in ("לוח", "דירה 1", "דירה 2"))
    feed(site, {board: None, a: board, b: board})
    assert report(site, Days({board: 300_000, a: 180_000, b: 110_000}))["total_kwh"] == 300.0


def test_the_report_of_several_mains_without_a_tree_adds_the_units_and_says_why(site):
    m1, m2, a = (add_meter(site, n) for n in ("ראשי 1", "ראשי 2", "דירה"))
    mark(site, m1, m2)
    days = Days({m1: 300_000, m2: 100_000, a: 50_000}, {m1: 200_000})
    e = report(site, days)
    assert (e["total_kwh"], e["change_pct"], e["total_reason"], len(e["meters"])) == (50.0, None, "several_mains", 3)
    assert {d["kwh"] for d in e["daily"]} == {50.0, None}
    for lang, said in (("he", "כמה מונים מסומנים כראשיים"), ("en", "Several meters are marked as main")):
        for page in (building_report.section_html("energy", e, lang), building_report_layout.body_of("energy", e, lang)):
            assert said in page and "None" not in page and "— kWh" not in page
    feed(site, {m1: None, m2: m1, a: m2})
    assert report(site, days)["total_kwh"] == 300.0


def test_a_month_before_the_main_meter_was_there_is_the_sum_of_the_others_and_is_not_compared(site):
    main, a, b = add_meter(site, "ראשי", "2026-12-01T06:00:00Z"), add_meter(site, "דירה 1"), add_meter(site, "דירה 2")
    mark(site, main)
    e = report(site, Days({main: 300_000, a: 180_000, b: 110_000}, {a: 120_000, b: 70_000}))
    assert (e["total_kwh"], e["prev_total_kwh"], e["change_pct"]) == (300.0, 190.0, None)


@pytest.mark.parametrize("tree", [False, True])
def test_the_report_counts_a_building_without_a_main_beside_the_main_of_another(site, tree):
    second_building(site)
    main, a, b, shop, gone = (add_meter(site, n) for n in ("ראשי", "דירה 1", "דירה 2", "חנות", "חנות שעזבה"))
    mark(site, main)
    with site.connection() as conn:
        conn.execute("INSERT INTO buildings(id, site_id, name, sort_order, created_at, updated_at) SELECT 'b1', site_id, 'בניין א', 1, 'x', 'x' FROM buildings WHERE id = 'b2'")
        conn.execute("INSERT INTO floors(id, building_id, name, level, sort_order, created_at, updated_at) VALUES ('b1f', 'b1', 'קרקע', 0, 1, 'x', 'x')")
        conn.executemany("UPDATE energy_meters SET floor_id = ? WHERE id = ?", [("b1f", main), ("b1f", a), ("b1f", b), ("b2f", shop), ("b2f", gone)])
        conn.execute("UPDATE energy_meters SET status = 'retired', retired_at = '2026-12-20T00:00:00Z' WHERE id = ?", (gone,))
    if tree:
        feed(site, {main: None, a: main, b: main})
    e = report(site, Days({main: 300_000, a: 180_000, b: 120_000, shop: 50_000, gone: 10_000}, {main: 200_000, a: 120_000, b: 80_000, shop: 40_000}))
    assert (e["total_kwh"], e["prev_total_kwh"], e["change_pct"], e["daily"][0]["kwh"]) == (360.0, 240.0, 50.0, 360.0)
