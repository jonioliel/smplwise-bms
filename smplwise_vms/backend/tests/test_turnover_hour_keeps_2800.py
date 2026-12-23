"""TURNOVER-HOUR-AND-CARD-2800: the quarter hours of a day that two customers share outlive the time the owner keeps them for, and every backup.

The part of each customer is read from them every time, so without them nobody could say it again. The real readings stores, of electricity and of
water. Every name and number is invented."""
from __future__ import annotations

import datetime as dt
import json
import zipfile

import pytest
from fastapi.testclient import TestClient
from tenants_gate_world import API
from test_bill_hours_2800 import DAY, SEP1, SEP30, YEARS_LATER, World
from test_customer_turnover_2780 import WATER, w, water  # noqa: F401 - fixtures
from test_energy_store import env, local, ts  # noqa: F401 - the fixture
from test_turnover_hour_2800 import NOON

from smplwise.config import Settings
from smplwise.db import Database
from smplwise.services import backup, energy_backup, energy_sampler, water_backup, water_sampler
from smplwise.services import energy_store as st
from smplwise.services import water_billing as wb
from smplwise.services import water_meters as wm

DAY_QUARTERS = set(range(ts(local(2026, 9, 15)), ts(local(2026, 9, 16)), 900))
THE_12TH = set(range(ts(local(2026, 9, 12)), ts(local(2026, 9, 13)), 900))


def left(store, meter: str) -> set[int]:
    return {q[0] for q in store.intervals(meter, 0, ts(YEARS_LATER))}


def parts(w: World, now: dt.datetime = YEARS_LATER) -> tuple[str | None, str | None]:  # noqa: F811
    return w.month(w.old, SEP1, DAY, now)["kwh"], w.month(w.new, DAY, SEP30, now)["kwh"]


# ================================================================ the time the owner chose

def test_a_shorter_time_leaves_the_day_and_the_page_can_say_so(env):  # noqa: F811
    w = World(env)
    url, spring = f"{API}/energy/settings", local(2027, 3, 1)
    storage = lambda: w.c.get(url).json()["storage"]  # noqa: E731
    assert storage()["split_days"] == 0
    w.hand_over(local(2026, 9, 15, 14, 7))
    assert storage()["split_days"] == 1
    assert w.c.patch(url, json={"energy.interval_retention_months": 3, "energy.raw_retention_days": 7}).status_code == 200
    assert energy_sampler.retention(w.db, w.settings, ts(spring))["removed"]["intervals"] > 2_000
    assert left(w.store, w.mid) == DAY_QUARTERS
    assert parts(w, spring) == ("350.12", "373.88")
    assert (storage()["split_days"], storage()["classes"]["intervals"]["rows"]) == (1, 96)


def test_a_shorter_time_leaves_the_day_of_the_water_too(w, water):  # noqa: F811
    w.save(**NOON)
    w.issue(w.bills(w.old, WATER)[0], WATER)  # an open draft keeps its quarter hours by itself
    w.ask("PUT", f"{WATER}/settings", {"water.interval_retention_months": 3, "water.raw_retention_days": 7})
    spring = local(2027, 3, 1)
    assert water_sampler.retention(w.db, w.g.settings, ts(spring))["removed"]["intervals"] > 1_000
    assert left(wm.store_for(w.g.settings), w.water_meter) == THE_12TH
    w.clock.at = spring.astimezone(dt.timezone.utc)
    wb.set_now(ts(spring))
    first = w.draft(w.accounts(w.next_card(), WATER)[0]["id"], {"from": "2026-09-12", "to": "2026-09-16"}, base=WATER)
    assert first["m3"] == "2.120"


# ================================================================ a backup, without the history file

def archive(db, settings):
    with db.connection() as conn:
        assert energy_backup.include_history(conn) is water_backup.include_history(conn) is False, "as it is unless somebody asks for the history"
        path = backup.backups_dir(settings) / backup.create(settings, conn)["name"]
    with zipfile.ZipFile(path) as z:
        assert energy_backup.DB_MEMBER not in z.namelist() and water_backup.DB_MEMBER not in z.namelist()
    return path


def restore(db, settings, path, mode: str) -> dict:
    with db.connection() as conn:
        return backup.restore(settings, conn, path, mode=mode)


def another_computer(settings, tmp_path) -> tuple[Database, Settings]:
    from smplwise.main import create_app

    there = Settings(**{**settings.__dict__, "data_dir": tmp_path / "there"})
    assert TestClient(create_app(there)).get("/api/v1/me").status_code == 200
    return Database(there.db_path), there


@pytest.mark.parametrize("mode", ["merge", "replace"])
def test_the_day_comes_back_on_another_computer(env, tmp_path, mode):  # noqa: F811
    w = World(env)
    w.hand_over(local(2026, 9, 15, 14, 7))
    path = archive(w.db, w.settings)
    w.db, w.settings = another_computer(w.settings, tmp_path)
    w.store = st.store_for(w.settings)
    said = restore(w.db, w.settings, path, mode)["energy"]
    assert said["split_quarters"] == 96 and not said["history"]
    assert left(w.store, w.mid) == DAY_QUARTERS, "only that day; the others have their totals"
    for now in (local(2026, 10, 2), YEARS_LATER):
        assert parts(w, now) == ("350.12", "373.88")


@pytest.mark.parametrize("mode", ["merge", "replace"])
def test_the_day_of_the_water_comes_back_on_another_computer(w, water, tmp_path, mode):  # noqa: F811
    w.save(**NOON)
    path = archive(w.db, w.g.settings)
    want = [q for q in wm.store_for(w.g.settings).intervals(w.water_meter, 0, ts(YEARS_LATER)) if q[0] in THE_12TH]
    db, there = another_computer(w.g.settings, tmp_path)
    assert restore(db, there, path, mode)["water"]["split_quarters"] == 96
    assert wm.store_for(there).intervals(w.water_meter, 0, ts(YEARS_LATER)) == want


def test_a_merge_keeps_what_is_here_and_a_replacement_takes_the_backup(env):  # noqa: F811
    """A reading was corrected after the backup, and one quarter hour was lost."""
    w = World(env)
    w.hand_over(local(2026, 9, 15, 14))
    path = archive(w.db, w.settings)
    ten = ts(local(2026, 9, 15, 10))
    with w.store.db.connection() as conn:
        conn.execute("UPDATE intervals SET wh = 1250 WHERE bucket = ?", (ten,))
        conn.execute("DELETE FROM intervals WHERE bucket = ?", (ten + 900,))
    assert parts(w)[0] == "350.75"
    restore(w.db, w.settings, path, "merge")
    assert parts(w)[0] == "351.00", "the lost one is back, the corrected one stays"
    restore(w.db, w.settings, path, "replace")
    assert parts(w)[0] == "350.00"


def test_a_backup_without_such_days_is_as_it_was(env):  # noqa: F811
    w = World(env)
    with zipfile.ZipFile(archive(w.db, w.settings)) as z:
        assert not {energy_backup.SPLIT_MEMBER, water_backup.SPLIT_MEMBER} & set(z.namelist())
        assert set(json.loads(z.read("manifest.json"))["energy"]) == {"daily", "history"}


@pytest.mark.parametrize("bad", [
    "not json", "{}", '[7, {"meter": 5, "quarters": []}, {"meter": "M"}, {"meter": "M", "quarters": 3}]',
    '[{"meter": "M", "quarters": [[7, 1, 900, 0], [900, "1", 900, 0], [900, 1, 901, 0], [900, 1, true, 0], [900, 1, 900], 4]}]',
    '[{"meter": "another", "quarters": [[900, 1, 900, 0]]}]'])
def test_a_backup_that_was_tampered_with_adds_nothing(env, tmp_path, bad):  # noqa: F811
    _db, store, settings = env
    path = tmp_path / "b.zip"
    with zipfile.ZipFile(path, "w") as z:
        z.writestr(energy_backup.DAILY_MEMBER, "[]")
        z.writestr(energy_backup.SPLIT_MEMBER, bad)
    with zipfile.ZipFile(path) as z:
        out = energy_backup.restore_from_zip(settings, z, set(z.namelist()), allowed_meters={"M"}, replace=True)
    assert out.get("split_quarters", 0) == 0 and store.counts()["intervals"] == 0
