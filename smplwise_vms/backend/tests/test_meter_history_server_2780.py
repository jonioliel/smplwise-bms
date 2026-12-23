"""METER-CONTROL-SERVER-2780: the history of power, voltage, current and power factor (docs/changes/METER-CONTROL-SERVER-2780.md) - what is
stored and what never is, the hours, the answers of the page, how long it is kept, the backup, and the bills that do not know about it."""
from __future__ import annotations

import datetime as dt
import sqlite3
import zipfile

import pytest
from meter_control_world import CONTROL, ENERGY, NOON, World, iso
from test_meters_easy_connect_2780 import AMP, KWH, connect, device, pick, w  # noqa: F401 - the fixture

from smplwise.services import backup, energy_backup, ha_sync, meter_history as mh, meter_watch

HOUR = 3600


@pytest.fixture()
def world(w, monkeypatch):  # noqa: F811
    return World(w, monkeypatch)


def history(world: World, *n: int, **params) -> list[dict]:
    q = {"meter_ids": ",".join(world.meter[i] for i in n), **params}
    return world.get(f"{CONTROL}/history", **q)["items"]


def stored(world: World) -> list[tuple]:
    if not (world.settings.data_dir / mh.FILE_NAME).exists():
        return []
    with sqlite3.connect(world.settings.data_dir / mh.FILE_NAME) as conn:
        return conn.execute("SELECT ts, p, u1, i1, f FROM detail ORDER BY ts, m").fetchall()


# ---------------------------------------------------------------- what is stored

def test_a_reading_is_stored_once_with_the_time_it_was_read(world):
    world.put(1, "ראשי")
    world.look()
    world.at += dt.timedelta(minutes=5)
    world.look()  # the same reading again
    assert stored(world) == [(int(NOON.timestamp()), 24000, 2305, 3710, 936)], "W, tenths of a volt, hundredths of an ampere, thousandths; the size of the power factor"
    world.step()
    assert len(stored(world)) == 2


def test_a_fresh_zero_is_stored_and_a_missing_value_is_not_a_zero(world):
    world.put(1, "ריק", total_power="0.0", l1_current="0.0", total_power_factor="unavailable")
    world.look()
    assert stored(world) == [(int(NOON.timestamp()), 0, 2305, 0, None)]


@pytest.mark.parametrize("minutes", [21, 59, 200])
def test_a_late_or_an_old_reading_is_never_stored(world, minutes):
    world.put(1, "א", read=False)
    world.at += dt.timedelta(minutes=minutes)
    world.look()
    assert stored(world) == []


def test_nothing_is_stored_while_the_infrastructure_is_disconnected(world):
    world.put(1, "א")
    ha_sync.STATE.connected = False
    assert world.look()["skipped"] == "disconnected" and stored(world) == []


def test_a_paused_meter_is_not_read(world):
    mid = world.put(1, "א")
    m = world.get(f"{ENERGY}/meters/{mid}")
    assert world.c.patch(f"{ENERGY}/meters/{mid}", json={"revision": m["revision"], "status": "paused"}).status_code == 200
    world.look()
    assert stored(world) == []


def test_the_server_looks_every_five_minutes_and_not_every_minute(world):
    world.put(1, "א")
    ran = []
    for _ in range(11):
        ran.append("skipped" not in meter_watch.tick(world.db, world.settings, world.at.timestamp()))
        world.at += dt.timedelta(minutes=1)
    assert ran.count(True) == 3


# ---------------------------------------------------------------- the hours

def test_an_hour_keeps_its_least_its_mean_and_its_greatest(world):
    world.at = dt.datetime(2026, 12, 22, 9, 0, tzinfo=dt.timezone.utc)
    for kw in [10, 20, 30, 0, 40, 20, 10, 20, 30, 0, 40, 20]:
        world.put(1, "א", total_power=f"{kw * 1000}.0")
        world.look()
        world.at += dt.timedelta(minutes=5)
    world.at = dt.datetime(2026, 12, 22, 11, 0, tzinfo=dt.timezone.utc)
    world.put(1)
    world.look()
    [row] = world.store().hours(world.meter[1], "p", 0, 2**40)
    assert row == (int(dt.datetime(2026, 12, 22, 9, tzinfo=dt.timezone.utc).timestamp()), 0, 20000, 40000)


def test_the_hours_are_caught_up_after_the_server_was_off(world):
    world.put(1, "א")
    world.look()
    world.step(6)
    world.at += dt.timedelta(hours=30)
    world.put(1)
    world.look()
    first = int(NOON.timestamp()) // HOUR * HOUR
    assert [r[0] for r in world.store().hours(world.meter[1], "p", 0, 2**40)] == [first, first + HOUR]


# ---------------------------------------------------------------- the answers

def test_an_hour_shows_the_readings_themselves(world):
    world.put(1, "א")
    world.look()
    world.step(3)
    [s] = history(world, 1, range="hour")
    assert (s["v"], s["lo"], s["hi"], s["reason"]) == ([24.0] * 4, None, None, None)
    assert s["t"] == [int(NOON.timestamp()) + 300 * i for i in range(4)] and s["min"]["v"] == s["max"]["v"] == s["mean"] == 24.0


def test_a_gap_is_a_gap_and_is_not_in_the_mean(world):
    world.put(1, "א", total_power="10000.0")
    world.look()
    world.step(2)
    world.put(1, read=False)
    world.step(6)
    world.put(1, read=True, total_power="20000.0")
    world.look()
    world.step(2)
    [s] = history(world, 1, range="hour")
    assert s["v"] == [10.0, 10.0, 10.0, None, 20.0, 20.0, 20.0] and s["mean"] == 15.0 and s["min"]["v"] == 10.0
    [day] = history(world, 1, range="day")
    assert None in day["v"] and 0 not in day["v"] and day["mean"] == 15.0


def test_a_day_is_quarter_hours_with_their_least_and_greatest(world):
    for kw in (10, 20, 30):
        world.put(1, "א", total_power=f"{kw}000.0")
        world.look()
        world.at += dt.timedelta(minutes=5)
    body = world.get(f"{CONTROL}/history", meter_ids=world.meter[1], range="day")
    [s] = body["items"]
    i = s["t"].index(int(NOON.timestamp()))
    assert (body["step_seconds"], body["unit"], s["v"][i], s["lo"][i], s["hi"][i]) == (900, "kW", 20.0, 10.0, 30.0)
    assert body["end"] - body["start"] == 86400 and (s["min"], s["max"]) == ({"t": s["t"][i], "v": 10.0}, {"t": s["t"][i], "v": 30.0})


@pytest.mark.parametrize("span, step", [("week", 3600), ("month", 21600)])
def test_a_week_and_a_month_are_read_from_the_hours_and_from_the_last_minutes(world, span, step):
    world.put(1, "א")
    world.look()
    world.step(40)
    body = world.get(f"{CONTROL}/history", meter_ids=world.meter[1], range=span)
    [s] = body["items"]
    assert body["step_seconds"] == step and [v for v in s["v"] if v is not None] and all(v in (None, 24.0) for v in s["v"])
    assert s["t"][-1] <= world.at.timestamp() < s["t"][-1] + step and s["v"][-1] == 24.0, "the hour that is not over is there too"
    assert len(s["v"]) <= 200


def test_the_phases_of_the_voltage_and_the_size_of_the_power_factor(world):
    world.put(1, "א", l2_voltage="231.7")
    world.look()
    got = history(world, 1, key="voltage", slots="1,2,3", range="hour")
    assert [(s["slot"], s["v"]) for s in got] == [("1", [230.5]), ("2", [231.7]), ("3", [230.5])]
    assert history(world, 1, key="power_factor", range="hour")[0]["v"] == [0.936]


def test_four_meters_side_by_side_and_not_five(world):
    for n in range(1, 6):
        world.put(n, f"M{n}", total_power=f"{n}000.0")
    world.look()
    assert [(s["meter_id"], s["v"]) for s in history(world, 4, 2, 3, 1, range="hour")] == [(world.meter[n], [float(n)]) for n in (4, 2, 3, 1)]
    five = ",".join(world.meter.values())
    assert world.get(f"{CONTROL}/history", expect=422, meter_ids=five)["code"] == "validation"
    assert world.get(f"{CONTROL}/history", expect=404, meter_ids="nope")["code"]


def test_why_there_is_no_line(world):
    device(world.w, "d9", "Plain", {"plain_energy": ("Energy", "5", KWH), "plain_current": ("Current", "3", AMP)})
    world.meter[9] = connect(world.w, [pick("sensor.plain_energy", "ב")])["items"][0]["meter_id"]
    world.put(1, "א")
    assert [(s["t"], s["reason"]) for s in history(world, 9, 1, range="day")] == [([], "not_measured"), ([], "no_history")]
    world.look()
    assert history(world, 9, key="current", range="hour")[0]["v"] == [3.0], "a meter without a reading clock is read when it is looked at"


@pytest.mark.parametrize("params", [{"from": "2026-12-22T10:00:00Z"}, {"from": "2026-12-22T10:00:00Z", "to": "2026-12-22T09:00:00Z"}, {"from": "x", "to": "y"},
                                    {"from": "2010-01-01T00:00:00Z", "to": "2026-12-22T09:00:00Z"}, {"slots": "9"}, {"key": "tariff"}])
def test_a_question_that_makes_no_sense_is_refused(world, params):
    world.put(1, "א")
    assert world.c.get(f"{CONTROL}/history", params={"meter_ids": world.meter[1], **params}).status_code == 422


def test_between_two_instants(world):
    world.put(1, "א")
    world.look()
    world.step(3)
    body = world.get(f"{CONTROL}/history", meter_ids=world.meter[1], **{"from": iso(NOON), "to": iso(NOON + dt.timedelta(minutes=10))})
    assert (body["start"], body["end"], len(body["items"][0]["v"])) == (int(NOON.timestamp()), int(NOON.timestamp()) + 600, 2)


def test_the_last_day_of_every_meter(world):
    world.put(1, "א", total_power="6000.0")
    world.put(2, "ב", total_power="0.0")
    world.put(3, "ג", total_power="unavailable")
    world.look()
    world.step(2)
    body = world.get(f"{CONTROL}/lines")
    got = {i["meter_id"]: i["values"] for i in body["items"]}
    at = (int(NOON.timestamp()) - body["start"]) // 900
    assert {len(v) for v in got.values()} == {96} and (body["step_seconds"], body["unit"], body["reason"]) == (900, "kW", None)
    assert (got[world.meter[1]][at], got[world.meter[2]][at], got[world.meter[1]][at - 1]) == (6.0, 0.0, None)
    assert set(got.get(world.meter[3], [None])) == {None}
    two = world.get(f"{CONTROL}/lines", hours=48)
    assert two["start"] == body["start"] - 86400 and {len(i["values"]) for i in two["items"]} == {192}
    assert [world.c.get(f"{CONTROL}/lines", params={"hours": h}).status_code for h in (24, 48, 0, 36, 72, "x")] == [200, 200, 422, 422, 422, 422]


def test_the_peak_of_the_day_and_the_same_hour_yesterday(world):
    world.at = NOON - dt.timedelta(days=1)
    world.put(1, "ראשי", main=True, total_power="50000.0")
    world.look()
    world.at = NOON - dt.timedelta(hours=3)
    world.put(1, total_power="90000.0")
    world.look()
    world.at = NOON
    world.put(1, total_power="60000.0")
    world.look()
    s = world.control()["summary"]
    assert (s["power_kw"], s["yesterday_kw"], s["peak_kw"], s["peak_at"]) == (60.0, 50.0, 90.0, iso(NOON - dt.timedelta(hours=3)))


# ---------------------------------------------------------------- how long it is kept, how much it takes

def test_the_detail_and_the_hours_are_kept_for_their_own_time(world):
    world.put(1, "א")
    world.look()
    world.step(30)
    world.patch(measure_detail_days=1, measure_summary_months=1)
    world.at += dt.timedelta(days=2)
    meter_watch.retention(world.db, world.settings, world.at.timestamp())
    kept = world.store().counts()
    assert kept["detail"] == 0 and kept["hours"] in (3, 4)
    world.at += dt.timedelta(days=31)
    meter_watch.retention(world.db, world.settings, world.at.timestamp())
    assert world.store().counts() == {"detail": 0, "hours": 0}


def test_an_hour_that_was_not_summed_up_yet_is_not_lost(world):
    world.put(1, "א")
    world.look()
    world.patch(measure_detail_days=1)
    world.at += dt.timedelta(days=3)  # the server was off
    meter_watch.retention(world.db, world.settings, world.at.timestamp())
    assert world.store().counts() == {"detail": 0, "hours": 1}


def test_the_settings_show_what_the_history_takes(world):
    world.put(1, "א")
    world.look()
    s = world.get(f"{ENERGY}/settings")
    assert s["values"]["energy.measure_detail_days"] == 90 and s["values"]["energy.measure_summary_months"] == 26
    assert s["storage"]["measure_db_bytes"] > 0 and s["storage"]["estimate"]["measure_detail_bytes"] > 0
    e = s["storage"]["estimate"]
    assert e["total_bytes"] == sum(e[k] for k in ("raw_bytes", "intervals_bytes", "daily_bytes", "measure_detail_bytes", "measure_summary_bytes"))


def test_a_big_file_is_not_counted_row_by_row(tmp_path, monkeypatch):
    store, start = mh.MeasureStore(tmp_path / mh.FILE_NAME), int(NOON.timestamp()) // HOUR * HOUR
    full = {"p": 24000, "f": 936} | {f"{k}{n}": v for n in (1, 2, 3) for k, v in {"p": 8000, "u": 2305, "i": 3710, "f": 936}.items()}  # what a three-phase meter gives
    store.add([(f"m{m}", start + 300 * i, full) for i in range(5 * 288) for m in range(6)])
    store.roll(start + 6 * 86400)
    exact = store.held()
    assert exact == store.counts() == {"detail": 8640, "hours": 720}
    monkeypatch.setattr(mh, "COUNT_UP_TO", 0)
    near = store.held()
    assert near["hours"] == 720 and near["detail"] == pytest.approx(8640, rel=0.25)


def test_the_estimate_for_a_building_of_107_meters_stays_under_a_gigabyte():
    e = mh.estimate(107, 90, 26)
    assert 0.3e9 < e["measure_detail_bytes"] + e["measure_summary_bytes"] < 1e9


# ---------------------------------------------------------------- the backup

def archive(world: World, tmp_path, with_history: bool):
    path = tmp_path / f"b{with_history}.zip"
    with zipfile.ZipFile(path, "w") as z:
        info = energy_backup.add_to_zip(world.settings, z, with_history=with_history)
    return path, info


def test_the_history_is_in_the_backup_only_when_it_is_asked_for(world, tmp_path):
    world.put(1, "א")
    world.look()
    world.step(30)
    plain, _ = archive(world, tmp_path, False)
    full, info = archive(world, tmp_path, True)
    assert mh.DB_MEMBER not in zipfile.ZipFile(plain).namelist() and mh.DB_MEMBER in zipfile.ZipFile(full).namelist() and info["measurements"] is True
    before = world.store().counts()
    with sqlite3.connect(world.settings.data_dir / mh.FILE_NAME) as conn:
        conn.execute("DELETE FROM detail")
        conn.execute("DELETE FROM hours")
    with zipfile.ZipFile(full) as z:
        energy_backup.restore_from_zip(world.settings, z, set(z.namelist()), allowed_meters=set(world.meter.values()), replace=True)
    assert world.store().counts() == before and before["hours"] > 0
    with zipfile.ZipFile(full) as z:
        energy_backup.restore_from_zip(world.settings, z, set(z.namelist()), allowed_meters={"another"}, replace=True)
    assert world.store().counts() == before, "a meter the restored project does not have brings nothing"


def test_a_history_file_that_is_not_one_is_refused_and_the_rest_is_restored(world, tmp_path):
    world.put(1, "א")
    world.look()
    path = tmp_path / "bad.zip"
    with zipfile.ZipFile(path, "w") as z:
        z.writestr(mh.DB_MEMBER, b"not a database")
    with zipfile.ZipFile(path) as z:
        out = energy_backup.restore_from_zip(world.settings, z, {mh.DB_MEMBER}, allowed_meters=set(world.meter.values()), replace=True)
    assert out["measurements_refused"] and world.store().counts()["detail"] == 1


def test_the_tree_and_the_alerts_travel_with_the_project():
    assert {"energy_meter_feeds", "energy_meter_alerts"} <= set(backup.PROJECT_TABLES)
    assert {"energy_meter_feeds", "energy_meter_alerts"} <= set(backup.KEEP_WHEN_ABSENT)


# ---------------------------------------------------------------- what exists does not change

def test_the_counter_and_its_file_do_not_know_the_history(world):
    """The same readings with the history and without it leave the same energy.db."""
    from smplwise.services import energy_sampler, energy_store as st

    world.put(1, "א")

    def tables() -> dict[str, list]:
        with sqlite3.connect(world.settings.data_dir / st.FILE_NAME) as conn:
            return {t: conn.execute(f"SELECT * FROM {t}").fetchall() for t in st.BACKUP_TABLES}

    for i in range(6):
        world.at += dt.timedelta(minutes=5)
        world.put(1, energy=f"{1500 + i}.0")
        energy_sampler.tick(world.db, world.settings, world.at.timestamp())
        only_counter = tables()
        meter_watch.run(world.db, world.settings, world.at.timestamp())
        assert tables() == only_counter


def test_a_history_that_cannot_be_written_does_not_stop_the_counter(world, monkeypatch):
    from smplwise.services import energy_sampler

    world.put(1, "א")

    def full(*_a, **_k):
        raise sqlite3.OperationalError("database or disk is full")

    monkeypatch.setattr(mh.MeasureStore, "add", full)
    out = energy_sampler.beat(world.db, world.settings, world.at.timestamp())
    assert out["samples"] == 1 and stored(world) == []
