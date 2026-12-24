"""METER-CLOCK-JUMP-2810 (docs/changes/METER-CLOCK-JUMP-2810.md): the clock of the server runs ahead or behind for a while and is set right. The count of a
meter goes on with the next reading, nothing is lost or counted twice, and the energy is in the days in which it was measured.

Invented meters only. What is right is what the same meter shows on a server whose clock was never wrong (`right`)."""
from __future__ import annotations

import datetime as dt
import random
from collections.abc import Callable
from typing import Any
from zoneinfo import ZoneInfo

import pytest
import test_water_meters_s1 as s1
from meter_control_world import ENERGY, rows
from test_meter_false_reading_2790 import MEDIA, READ, T0, Field
from test_meters_easy_connect_2780 import w  # noqa: F401 - the fixture
from test_water_meters_s1 import app  # noqa: F401 - the fixture

from smplwise.db import Database
from smplwise.services import energy_sampler, energy_store, water_sampler
from smplwise.services import energy_billing as eb
from smplwise.services import water_meters as wm
from smplwise.services.energy_store import EnergyStore, Sample

TZ = ZoneInfo("Asia/Jerusalem")
HOUR, DAY = 60, 24 * 60            # minutes
Shows = Callable[[int], "int | None"]
Wrong = Callable[[int], int]       # minute -> by how many minutes the clock is wrong


def uses(medium: str, minute: int) -> int:
    """More by day than by night: 6 or 18 kW; 300 or 900 litres an hour."""
    _p, _limit, base, step = MEDIA[medium]
    slot = minute // READ
    whole, part = divmod(slot, 288)
    return base + step // 2 * (whole * 576 + part + 2 * min(max(part - 84, 0), 144))


def ahead(start: int, by: int, during: int) -> Wrong:
    return lambda m: by if start <= m < start + during else 0


def look(store: EnergyStore, medium: str, minutes: range, wrong: Wrong, shows: dict[str, Shows], begins: int = T0, **more: Any) -> dict[str, int]:
    """The server looks every minute at every meter (an hour of looks in one write, to be quick); what was moved: {meter: seconds}."""
    moved: dict[str, int] = {}
    for hour in (minutes[i:i + HOUR] for i in range(0, len(minutes), HOUR)):
        out = store.apply([Sample(ext, begins + 60 * (m + wrong(m)), show(m), MEDIA[medium][1]) for m in hour for ext, show in shows.items()], TZ, **more)
        moved.update({k: v["moved_s"] for k, v in out.items() if "moved_s" in v})
    return moved


def new(path, medium: str, name: str) -> EnergyStore:  # noqa: ANN001
    return EnergyStore(path / f"{name}.db", MEDIA[medium][0])


def days(store: EnergyStore, ext: str = "m") -> dict[str, int]:
    """What each day has, and the quarter hours say the same."""
    with store.db.connection(mode="read") as conn:
        mid = conn.execute("SELECT meter_id FROM meter_map WHERE ext_id = ?", (ext,)).fetchone()[0]
        daily = {r[0]: r[1] for r in conn.execute("SELECT date, wh FROM daily WHERE meter_id = ? ORDER BY date", (mid,)) if r[1]}
        quarters: dict[str, int] = {}
        for bucket, wh in conn.execute("SELECT bucket, wh FROM intervals WHERE meter_id = ? AND wh != 0", (mid,)):
            d = energy_store.local_date(bucket, TZ).isoformat()
            quarters[d] = quarters.get(d, 0) + wh
    assert quarters == daily
    return daily


def quarters(store: EnergyStore, ext: str = "m") -> list[tuple[int, int, int]]:
    with store.db.connection(mode="read") as conn:
        return [tuple(r) for r in conn.execute("""SELECT bucket, wh, covered_s FROM intervals i JOIN meter_map m ON m.meter_id = i.meter_id WHERE ext_id = ?
                                                  AND wh + covered_s > 0 ORDER BY bucket""", (ext,))]


def last(store: EnergyStore, ext: str = "m") -> tuple[int, int]:
    c = store.cursor_info([ext])[ext]
    return c.last_ts, c.last_value_wh


# ------------------------------------------------------------------ the clock was ahead

@pytest.mark.parametrize("medium", MEDIA)
@pytest.mark.parametrize("by", [HOUR, 3 * HOUR, DAY, 40 * DAY], ids=["an hour", "three hours", "a day", "forty days"])
@pytest.mark.parametrize("during", [1, 30, 200])
def test_the_clock_was_ahead_and_is_set_right(tmp_path, medium, by, during):
    """Ten hours after midnight. The first look after the correction is counted, and every quarter of an hour has what it has on a server with a right clock."""
    show = {"m": lambda m: uses(medium, m)}
    store, right = new(tmp_path, medium, "m"), new(tmp_path, medium, "right")
    wrong = ahead(10 * HOUR, by, during)
    look(store, medium, range(10 * HOUR + during), wrong, show)
    look(store, medium, range(10 * HOUR + during, 10 * HOUR + during + READ), wrong, show)
    now = 10 * HOUR + during + READ - 1
    assert last(store)[0] >= T0 + 60 * (now - READ) and sum(days(store).values()) == last(store)[1] - uses(medium, 0) >= uses(medium, now - READ) - uses(medium, 0)
    look(store, medium, range(now + 1, 2 * DAY), wrong, show)
    look(right, medium, range(2 * DAY), lambda m: 0, show)
    assert quarters(store) == quarters(right) and last(store) == last(right)


@pytest.mark.parametrize("medium", MEDIA)
@pytest.mark.parametrize("start", [DAY - 30, DAY - 1, DAY])
def test_the_right_day_has_the_consumption_when_midnight_was_in_between(tmp_path, medium, start):
    """23:30, 23:59 and 00:00, a day ahead for an hour."""
    store = new(tmp_path, medium, "m")
    look(store, medium, range(2 * DAY + 1), ahead(start, DAY, HOUR), {"m": lambda m: uses(medium, m)})
    one = uses(medium, DAY) - uses(medium, 0)
    assert days(store) == {"2026-12-01": one, "2026-12-02": one}


@pytest.mark.parametrize("medium", MEDIA)
def test_the_clock_was_ahead_for_longer_than_it_was_ahead(tmp_path, medium):
    """Two hours ahead for two days: after the correction the time is one that was read already, and the correction is as long as the hole."""
    store, right = new(tmp_path, medium, "m"), new(tmp_path, medium, "right")
    show = {"m": lambda m: uses(medium, m)}
    look(store, medium, range(5 * DAY), ahead(DAY + 600, 2 * HOUR, 2 * DAY), show)
    look(right, medium, range(5 * DAY), lambda m: 0, show)
    assert quarters(store) == quarters(right)


def test_every_meter_of_a_poll_goes_on(tmp_path):
    """One that stands still, one that counts whole tens of kWh, one that cannot be read when the clock is corrected, one that was not read since before."""
    use = lambda m: uses("electricity", m)  # noqa: E731
    wrong = ahead(DAY + 600, 7 * DAY, 90)
    show: dict[str, Shows] = {
        "m": use, "still": lambda m: 7_000_000, "tens": lambda m: use(m) // 10_000 * 10_000, "away": lambda m: None if DAY + 680 <= m < DAY + 800 else use(m),
        "gone": lambda m: use(m) if m < DAY else None}
    store = new(tmp_path, "electricity", "m")
    moved = look(store, "electricity", range(3 * DAY), wrong, show)
    assert set(moved) == {"m", "still", "tens", "away"} and set(moved.values()) == {7 * DAY * 60}
    end = 3 * DAY - 1
    for ext in ("m", "away"):
        assert sum(days(store, ext).values()) == use(end) - use(0) and set(days(store, ext)) == {"2026-12-01", "2026-12-02", "2026-12-03"}
    assert days(store)["2026-12-02"] == use(2 * DAY) - use(DAY)
    assert days(store, "still") == {} and last(store, "still")[0] > T0 + 60 * (end - 16)
    assert sum(days(store, "tens").values()) == use(end) // 10_000 * 10_000 - use(0) and set(days(store, "tens")) == {"2026-12-01", "2026-12-02", "2026-12-03"}
    assert last(store, "gone")[0] <= T0 + 60 * DAY


def test_the_server_was_restarted_to_correct_the_clock(tmp_path):
    """Half an hour without readings, and what the server knew is only on the disk."""
    use = lambda m: uses("electricity", m)  # noqa: E731
    wrong, show = ahead(600, DAY, 60), {"m": use}
    look(new(tmp_path, "electricity", "m"), "electricity", range(660), wrong, show)
    store = new(tmp_path, "electricity", "m")
    [by] = look(store, "electricity", range(690, 691), wrong, show).values()
    assert DAY * 60 <= by <= (DAY + 15) * 60, "how long the server was down is not known, so the time is right to a quarter of an hour"
    assert last(store) == (T0 + 60 * 690, use(690)) and days(store) == {"2026-12-01": use(690) - use(0)}


def test_what_the_counter_did_while_the_clock_was_ahead_is_kept(tmp_path):
    """A false number, a counter that began again and one minute without an answer, all of them while the clock was ahead."""
    def show(m: int) -> int | None:
        return 0 if m == 640 else None if 650 <= m < 652 else uses("electricity", m) if m < 700 else 1_000 * ((m - 700) // READ)

    store, right = new(tmp_path, "electricity", "m"), new(tmp_path, "electricity", "right")
    look(store, "electricity", range(DAY), ahead(610, 3 * DAY, 200), {"m": show})
    look(right, "electricity", range(DAY), lambda m: 0, {"m": show})
    assert quarters(store) == quarters(right)
    assert [(v, f) for _t, v, f in store.events("m", T0, T0 + DAY * 60)] == [(v, f) for _t, v, f in right.events("m", T0, T0 + DAY * 60)] != []


@pytest.mark.parametrize("medium", MEDIA)
@pytest.mark.parametrize("seed", range(20))
def test_whatever_the_clock_does_nothing_is_lost_and_nothing_is_counted_twice(tmp_path, medium, seed):
    """Three times ahead, each at another moment, by another time and for another while; three meters. At the end every meter has exactly what it counted,
    and each day has its own to within a quarter of an hour."""
    rnd = random.Random(seed)
    jumps = [(rnd.randrange(d * DAY + 300, d * DAY + 900), rnd.choice([rnd.randrange(25, 300), rnd.randrange(300, 5_000), 60 * DAY]), rnd.randrange(1, 400)) for d in (1, 2, 3)]
    wrong = lambda m: sum(by for a, by, n in jumps if a <= m < a + n)  # noqa: E731
    base = MEDIA[medium][2]
    show = {"m": lambda m: uses(medium, m), "half": lambda m: base + (uses(medium, m) - base) // 2, "still": lambda m: base}
    store = new(tmp_path, medium, "m")
    end = 5 * DAY
    look(store, medium, range(end + 1), wrong, show)
    for ext, use in show.items():
        got = days(store, ext)
        assert sum(got.values()) == use(end) - use(0), (ext, jumps)
        for d in range(5):
            want = use((d + 1) * DAY) - use(d * DAY)
            assert abs(got.get(f"2026-12-{d + 1:02d}", 0) - want) <= MEDIA[medium][3] * 5, (ext, d, jumps)


# ------------------------------------------------------------------ the clock was behind, or nothing says that it was ahead

@pytest.mark.parametrize("medium", MEDIA)
@pytest.mark.parametrize("by", [-HOUR, -3 * HOUR, -DAY - 77, -400 * DAY, -20_000 * DAY], ids=["an hour", "three hours", "a day", "a year", "1972"])
@pytest.mark.parametrize("during", [1, 90])
def test_a_clock_that_is_behind_moves_nothing(tmp_path, medium, by, during):
    """A server that starts with an old clock shows a time that was already read, or one from before it had meters. The next right reading closes the gap."""
    store = new(tmp_path, medium, "m")
    before = 2 * DAY + 600
    show = {"m": lambda m: uses(medium, m)}
    assert look(store, medium, range(3 * DAY + 1), ahead(before, by, during), show) == {}
    assert days(store) == {f"2026-12-0{d}": uses(medium, d * DAY) - uses(medium, (d - 1) * DAY) for d in (1, 2, 3)}


@pytest.mark.parametrize("off", [150, 700])
def test_a_time_in_which_the_server_was_off_is_not_a_clock_that_was_ahead(tmp_path, off):
    """The server was off, the meter counted, and later the clock goes back into that time for ten minutes."""
    use = lambda m: uses("electricity", m)  # noqa: E731
    store = new(tmp_path, "electricity", "m")
    begin, on = DAY + 480, DAY + 480 + off
    wrong = lambda m: -(m - begin - 60) if on + 60 <= m < on + 70 else 0  # noqa: E731
    look(store, "electricity", range(begin), wrong, {"m": use})
    before = look(store, "electricity", range(on, on + 60), wrong, {"m": use})
    then = quarters(store)
    assert look(store, "electricity", range(on + 60, on + 70), wrong, {"m": use}) == before == {} and quarters(store) == then
    look(store, "electricity", range(on + 70, 3 * DAY), wrong, {"m": use})
    assert sum(days(store).values()) == use(3 * DAY - 1) - use(0)


@pytest.mark.parametrize(("day", "hours"), [(dt.date(2026, 10, 25), 25), (dt.date(2027, 3, 26), 23)])
def test_the_hour_of_summer_and_winter_changes_nothing(tmp_path, day, hours):
    """The times that are kept have no summer hour. A day of 25 or 23 hours has what the meter counted in it."""
    begins = int(dt.datetime(day.year, day.month, day.day, tzinfo=TZ).timestamp())
    use = lambda m: 150_000_000 + 1_000 * (m // READ)  # noqa: E731
    store = new(tmp_path, "electricity", "m")
    assert look(store, "electricity", range(2 * DAY), lambda m: 0, {"m": use}, begins) == {}
    assert days(store)[day.isoformat()] == hours * 12_000


# ------------------------------------------------------------------ what is never moved

def test_what_was_billed_is_not_moved_and_nothing_is_lost(tmp_path):
    """A bill was issued while the clock was a day ahead, for time that the readings after the hole are in: its meter waits for that time, the other goes on."""
    use = lambda m: uses("electricity", m)  # noqa: E731
    store = new(tmp_path, "electricity", "m")
    until = {"billed": T0 + 60 * DAY, "m": T0}
    moved = look(store, "electricity", range(4 * DAY), ahead(600, DAY, 60), {"billed": use, "m": use}, billed=until.get)
    assert moved == {"m": DAY * 60}
    for ext in until:
        assert sum(days(store, ext).values()) == use(4 * DAY - 1) - use(0)


def test_a_meter_that_was_replaced_meanwhile_is_not_moved(tmp_path):
    use = lambda m: uses("electricity", m)  # noqa: E731
    store, wrong = new(tmp_path, "electricity", "m"), ahead(600, DAY, 60)
    look(store, "electricity", range(630), wrong, {"m": use})
    store.start_epoch("m", at=T0 + 60 * (629 + DAY) + 30, epoch_id="e2", tz=TZ, start_wh=5_000_000)
    show = {"m": lambda m: 5_000_000 + use(m) - use(629)}
    assert look(store, "electricity", range(630, 3 * DAY), wrong, show) == {}
    assert sum(days(store).values()) == use(3 * DAY - 1) - use(0)


def test_energy_that_is_not_what_the_readings_say_is_not_moved(tmp_path):
    use = lambda m: uses("electricity", m)  # noqa: E731
    store, wrong = new(tmp_path, "electricity", "m"), ahead(600, DAY, 60)
    look(store, "electricity", range(660), wrong, {"m": use})
    with store.db.connection() as conn:
        conn.execute("UPDATE intervals SET wh = wh + 1 WHERE bucket = (SELECT MAX(bucket) FROM intervals)")
    then = quarters(store)
    assert look(store, "electricity", range(660, 700), wrong, {"m": use}) == {} and quarters(store) == then


# ------------------------------------------------------------------ what is old while the clock is ahead

@pytest.mark.parametrize("by", [200 * DAY, 3_650 * DAY], ids=["200 days", "ten years"])
def test_nothing_is_deleted_for_its_age_while_the_clock_is_ahead(tmp_path, by):
    use = lambda m: uses("electricity", m)  # noqa: E731
    store = new(tmp_path, "electricity", "m")
    look(store, "electricity", range(630), ahead(600, by, 60), {"m": use})
    assert store.clock_ahead(T0 + 60 * (630 + by)) and not new(tmp_path, "electricity", "none").clock_ahead(T0)
    look(store, "electricity", range(630, 700), ahead(600, by, 60), {"m": use})
    assert not store.clock_ahead(T0 + 60 * 700) and days(store) == {"2026-12-01": use(699) - use(0)}


# ------------------------------------------------------------------ the server, up to the bill

class Clock(Field):
    """`off(minute)`: by how many minutes the clock of the server is wrong. `same`: the times of the gateway that reads the meter are from that clock too."""

    off: Wrong = staticmethod(lambda m: 0)
    same = True

    def __init__(self, w: dict[str, Any], monkeypatch) -> None:  # noqa: ANN001, F811
        super().__init__(w, monkeypatch)
        monkeypatch.setattr("time.time", lambda: self.clock().timestamp())
        monkeypatch.setattr(eb, "now_utc", self.clock)

    def clock(self) -> dt.datetime:
        return self.at + dt.timedelta(minutes=self.off(int(self.at.timestamp() - T0) // 60))

    def _write(self, n: int) -> str:
        right, self.at = self.at, self.clock() if self.same else self.at
        try:
            return super()._write(n)
        finally:
            self.at = right

    def minutes(self, n: int, watch: bool = False) -> None:
        """`watch`: a look every minute, as the server does; without it two of five, to be quick."""
        for _ in range(n):
            if self.at.minute % READ == 0:
                self.put(1, energy=f"{self.true():.1f}")
            if watch or self.at.minute % READ < 2:
                energy_sampler.tick(self.db, self.settings, self.clock().timestamp())
            self.at += dt.timedelta(minutes=1)


@pytest.fixture()
def field(w, monkeypatch):  # noqa: F811
    return Clock(w, monkeypatch)


@pytest.mark.parametrize("same", [True, False], ids=["one clock", "the gateway has a clock of its own"])
def test_the_bills_of_the_days_have_what_was_measured_in_them(field, same):
    """12 kW, 288 kWh a day. At 10:00 of the first day the clock is two days ahead for an hour and a half. A gateway whose own clock is right is, for the
    server, one that did not read for two days: nothing is kept at the wrong time, so there is nothing to move."""
    field.same = same
    field.off = ahead(600, 2 * DAY, 90)
    account = field.account()
    field.minutes(691, watch=True)
    m = field.get(f"{ENERGY}/meters/{field.meter[1]}")
    assert (m["state"], m["today_kwh"]) == ("reporting", 138.0), "11:30: 138 readings of 1 kWh"
    told = rows(field.w, "SELECT decision, reason FROM audit_log WHERE action = 'energy.clock.corrected'")
    assert [(t["decision"], t["reason"]) for t in told] == ([("allowed", "1 meters, 172800 seconds")] if same else [])
    field.minutes(3 * DAY - 691 + 5)
    bills = [field.bill(account, d) for d in (1, 2, 3)]
    assert [float(b["kwh"]) for b in bills] == [288.0, 288.0, 288.0]


def test_a_bill_that_was_issued_stays_as_it_is(field):
    account = field.account()
    field.minutes(DAY + 5)
    issued = field.issue(field.bill(account, 1))
    field.off = ahead(DAY + 600, 2 * DAY, 90)
    field.minutes(DAY)
    assert field.get(f"{ENERGY}/bills/{issued['id']}")["snapshot"] == issued["snapshot"]
    assert float(field.bill(account, 2)["kwh"]) == 288.0


def test_the_retention_job_waits_for_the_clock(field):
    field.off = ahead(600, 200 * DAY, 90)
    field.minutes(630)
    assert energy_sampler.retention(field.db, field.settings, field.clock().timestamp()) == {"skipped": "clock"}
    field.minutes(90)
    assert "removed" in energy_sampler.retention(field.db, field.settings, field.clock().timestamp())


def test_water_goes_on_the_same_way(app):  # noqa: F811
    """10 litres a minute for five hours; from the second hour the clock is a day ahead for an hour."""
    c, settings = app
    s1.turn_on(c)
    m = s1.create(c, "sensor.water_main").json()
    t = s1.t0()
    with Database(settings.db_path).connection() as conn:
        conn.execute("UPDATE water_meter_epochs SET started_at = ? WHERE meter_id = ?", (s1.iso(t - 3600), m["id"]))
    for k in range(300):
        s1.set_state(settings, "sensor.water_main", f"{12.345 + k * 0.010:.3f}")
        s1.tick(settings, t + 60 * k + (86_400 if 60 <= k < 120 else 0))
    store = wm.store_for(settings)
    assert sum(days(store, m["id"]).values()) == 2_990_000 and last(store, m["id"]) == (t + 60 * 299, 15_335_000)
    assert max(b for b, _wh, _cov in quarters(store, m["id"])) <= t + 60 * 299
    [told] = s1.audit_rows(settings, "infra.water.clock.corrected")
    assert told["reason"] == "1 meters, 86400 seconds"
    assert water_sampler.retention(Database(settings.db_path), settings, t + 60 * 300).get("skipped") is None
