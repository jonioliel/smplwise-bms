"""METER-UNIT-FLIP-2810 (docs/changes/METER-UNIT-FLIP-2810.md): a reading that comes in another unit than the meter was registered with never stops the
meter, never invents energy, and what the meter measured meanwhile is counted when it is known.

Invented meters only. The electricity meter counts 12 kW from 150,000 kWh: 1 kWh every five minutes, 288 kWh a day."""
from __future__ import annotations

import datetime as dt
import time
from collections.abc import Callable
from decimal import Decimal

import pytest
import test_water_meters_s1 as s1
from meter_control_world import ENERGY, rows
from test_meter_false_reading_2790 import T0, TZ, Field, codes
from test_meters_easy_connect_2780 import state, w  # noqa: F401 - the fixture
from test_water_meters_s1 import app  # noqa: F401 - the fixture

from smplwise.db import Database
from smplwise.services import energy_store, water_runtime

DAY = 24 * 60
Shown = Callable[[int, float], "tuple[str, str] | None"]


class Flip(Field):
    """`shows(k, kWh)`: (the number, the unit) the counter shows at reading `k`; None = as it always does."""

    shows: Shown = staticmethod(lambda k, kwh: None)

    def put(self, n, name=None, **show):  # noqa: ANN001, ANN003, ANN201
        mid = super().put(n, name, **show)
        ref = rows(self.w, "SELECT source_ref FROM energy_meters WHERE id = ?", mid)[0]["source_ref"]
        now = self.shows(self.reading(), self.true())
        number, unit = now or (f"{self.true():.1f}", "kWh")
        state(self.w, ref, number, unit_of_measurement=unit)
        return mid

    def meter_now(self) -> dict:
        return self.get(f"{ENERGY}/meters/{self.meter[1]}")

    def day(self, account: str, day: int = 1) -> float:
        return float(self.bill(account, day)["kwh"])


@pytest.fixture()
def flip(w, monkeypatch):  # noqa: F811
    return Flip(w, monkeypatch)


def mwh(kwh: float, digits: int = 6) -> tuple[str, str]:
    return f"{Decimal(str(kwh)) / 1000:.{digits}f}", "MWh"


ONE = {
    "MWh": lambda kwh: mwh(kwh), "MWh of two digits": lambda kwh: mwh(kwh, 2), "MWh, whole": lambda kwh: mwh(kwh, 0), "Wh": lambda kwh: (f"{kwh * 1000:.0f}", "Wh"),
    "the unit only": lambda kwh: (f"{kwh:.1f}", "MWh"), "the unit only, Wh": lambda kwh: (f"{kwh:.1f}", "Wh"), "power": lambda kwh: ("3100", "W"),
    "milliwatt hours": lambda kwh: (f"{kwh:.1f}", "mWh"), "no unit": lambda kwh: (f"{kwh:.1f}", ""),
}


@pytest.mark.parametrize("name", ONE)
def test_one_reading_in_another_unit_does_not_stop_the_meter(flip, name):
    """Reading 20 of 288. The day has its 288 kWh, and the bill has nothing to say."""
    flip.shows = lambda k, kwh: ONE[name](kwh) if k == 20 else None
    account = flip.account()
    flip.minutes(103)
    assert flip.meter_now()["status"] == "active" and flip.meter_now()["state"] == "reporting"
    flip.minutes(DAY - 103 + 5)
    bill = flip.bill(account, 1)
    assert float(bill["kwh"]) == 288.0 and not {"meter_reset", "meter_not_reporting", "reading_difference", "jump_counted", "jump_not_counted"} & set(codes(bill)), codes(bill)


@pytest.mark.parametrize(("name", "short"), [("MWh", 0), ("Wh", 0), ("MWh of two digits", 20)])
def test_a_meter_that_changed_its_unit_for_good_goes_on(flip, name, short):
    """From reading 20 on. A number that says the energy exactly is counted exactly; one that is rounded to 10 kWh is counted up to what is certain, never
    more, and the rest comes with the next exact number, in the bill after an issued one.

    The meter has all of the 576 kWh of two days. The two bills have less when the last reading of the first one is inside a quarter of an hour, here
    23:50: 1/3 of that quarter hour was billed, and the 2.22 kWh that were counted in it later are carried for the other 2/3 only. That is so for every
    meter that is silent when its bill is issued, and not of this row (docs/changes/METER-UNIT-FLIP-2810.md, section 4)."""
    flip.shows = lambda k, kwh: ONE[name](kwh) if 20 <= k < 300 else None
    account = flip.account()
    flip.minutes(DAY + 5)
    m = flip.meter_now()
    assert (m["status"], m["state"], m["unit"]) == ("active", "reporting", "kWh")
    first = flip.issue(flip.bill(account, 1))
    assert 288.0 - short <= float(first["kwh"]) <= 288.0 and not flip.alerts()
    flip.minutes(DAY)
    second = flip.bill(account, 2)  # with what became known of the first day after its bill
    counted = energy_store.store_for(flip.settings).consumption(flip.meter[1], T0, T0 + 2 * DAY * 60, tz=TZ, interval_floor=None)["wh"]
    assert counted == pytest.approx(576_000, abs=2)
    split = 2.22 / 3 if short else 0
    assert float(first["kwh"]) + float(second["kwh"]) == pytest.approx(2 * 288.0 - split, abs=0.02) and ("carried_in" in codes(second)) == bool(short)


@pytest.mark.parametrize(("name", "unit"), [("power", "W"), ("the unit only", "MWh"), ("milliwatt hours", "mWh")])
def test_readings_that_cannot_be_counted_are_said_and_then_nothing_is_missing(flip, name, unit):
    """From 01:40 to 05:00. After the time a meter may be silent (an hour) the alert says it, with the unit; the meter goes on by itself at 05:00."""
    flip.shows = lambda k, kwh: ONE[name](kwh) if 20 <= k < 60 else None
    account = flip.account()
    flip.minutes(95)
    flip.minutes(204, watch=True)
    m = flip.meter_now()
    assert (m["status"], m["state"], m["today_kwh"]) == ("active", "not_reporting", 19.0)
    [a] = flip.alerts()
    assert (a["kind"], a["other_unit"]) == ("silent", unit)
    flip.minutes(21, watch=True)
    assert flip.meter_now()["state"] == "reporting" and flip.meter_now()["today_kwh"] == 63.0 and not flip.alerts()
    assert [a["other_unit"] for a in flip.alerts(state="ended")] == [None]
    flip.minutes(DAY - 320 + 5)
    assert flip.day(account) == 288.0


def test_the_message_of_a_meter_that_reports_in_another_unit_names_it(flip):
    policy = next(p for p in flip.get("/api/v1/notify/policies")["policies"] if p["source"] == "meters.silent")
    assert flip.c.put("/api/v1/notify/policies/meters.silent", json={"enabled": True, "revision": policy["revision"]}).status_code == 200
    flip.shows = lambda k, kwh: ("3100", "W") if k >= 20 else None
    flip.minutes(200, watch=True)
    [n] = rows(flip.w, "SELECT title, body FROM notifications WHERE source = 'meters.silent'")
    assert "הקריאות מגיעות ביחידה W" in n["body"], dict(n)


def test_a_silent_meter_is_not_said_to_have_another_unit(flip):
    """The meter counts in MWh for good and is then not read at all: that is why it is silent."""
    flip.shows = lambda k, kwh: ("unavailable" if k >= 40 else mwh(kwh)[0], "MWh") if k >= 20 else None
    flip.minutes(290, watch=True)
    [a] = flip.alerts()
    assert (a["kind"], a["other_unit"]) == ("silent", None)


def test_an_issued_bill_does_not_change(flip):
    """The unit changes in the second day; the bill of the first day was issued."""
    account = flip.account()
    flip.minutes(DAY + 5)
    issued = flip.issue(flip.bill(account, 1))
    flip.shows = lambda k, kwh: ONE["the unit only"](kwh) if 300 <= k < 400 else mwh(kwh) if k < 500 else None
    flip.minutes(DAY)
    again = flip.get(f"{ENERGY}/bills/{issued['id']}")
    assert again["snapshot"] == issued["snapshot"] and float(again["kwh"]) == 288.0
    assert flip.day(account, 2) == 288.0


def test_a_meter_that_an_older_version_stopped_goes_on_and_nothing_is_missing(flip):
    """2.79 stopped the meter at 01:40 for one reading; the new version starts at 04:10."""
    account = flip.account()
    flip.minutes(100)
    with flip.db.connection() as conn:
        conn.execute("UPDATE energy_meters SET status = 'paused', status_reason = 'unit_changed' WHERE id = ?", (flip.meter[1],))
    flip.at += dt.timedelta(minutes=150)
    flip.minutes(DAY - 250 + 5)
    m = flip.meter_now()
    assert (m["status"], m["status_reason"], m["state"]) == ("active", None, "reporting")
    assert [r["reason"] for r in rows(flip.w, "SELECT reason FROM audit_log WHERE action = 'energy.meter.resume'")] == ["unit_changed"]
    assert flip.day(account) == 288.0


def test_a_meter_that_a_person_paused_stays_paused(flip):
    flip.minutes(10)
    m = flip.meter_now()
    assert flip.c.patch(f"{ENERGY}/meters/{flip.meter[1]}", json={"revision": m["revision"], "status": "paused"}).status_code == 200
    flip.minutes(20)
    assert flip.meter_now()["status"] == "paused"


def test_a_paused_meter_is_started_again_in_a_unit_that_can_be_converted_only(flip):
    flip.minutes(10)
    for unit, expect in (("W", 422), ("MWh", 200)):
        m = flip.meter_now()
        if m["status"] == "active":
            assert flip.c.patch(f"{ENERGY}/meters/{flip.meter[1]}", json={"revision": m["revision"], "status": "paused"}).status_code == 200
            m = flip.meter_now()
        flip.shows = lambda k, kwh, u=unit: ("3100", "W") if u == "W" else mwh(kwh)
        flip.put(1)
        r = flip.c.patch(f"{ENERGY}/meters/{flip.meter[1]}", json={"revision": m["revision"], "status": "active"})
        assert r.status_code == expect, r.text


def test_a_meter_behind_a_transformer(flip):
    """1 kWh on the face stands for 80. 12 kW on the face for a day: 23,040 kWh, also with a day of MWh in the middle."""
    with flip.db.connection() as conn:
        conn.execute("UPDATE energy_meters SET ratio = 80, max_kw = 5000 WHERE id = ?", (flip.meter[1],))
    flip.shows = lambda k, kwh: mwh(kwh) if 20 <= k < 200 else ONE["the unit only"](kwh) if k < 210 and k >= 200 else None
    account = flip.account()
    flip.minutes(DAY + 5)
    assert flip.day(account) == 23_040.0


# ---------------------------------------------------------------- water: the same rule

WATER = {"L": lambda m3: (f"{m3 * 1000:.0f}", "L"), "cubic feet of one digit": lambda m3: (f"{m3 / 0.028316847:.1f}", "ft³"), "gallons": lambda m3: (f"{m3 * 1000 / 3.785412:.4f}", "gal"),
         "the unit only": lambda m3: (f"{m3:.3f}", "L"), "a flow": lambda m3: ("4.2", "L/min")}


def _water(app, shows, minutes: int = 180) -> tuple:  # noqa: ANN001, F811
    """A meter of 10 litres a minute, from 12.345 m³, three hours up to now."""
    c, settings = app
    s1.turn_on(c)
    mid = s1.create(c, "sensor.water_main").json()["id"]
    t = int(time.time()) // 900 * 900 - 60 * minutes
    with Database(settings.db_path).connection() as conn:
        conn.execute("UPDATE water_meter_epochs SET started_at = ? WHERE meter_id = ?", (s1.iso(t - 3600), mid))
    for k in range(minutes + 1):
        m3 = 12.345 + k * 0.010
        number, unit = shows(k, m3) or (f"{m3:.3f}", "m³")
        s1.set_state(settings, "sensor.water_main", number, {"unit_of_measurement": unit})
        s1.tick(settings, t + 60 * k)
    r = c.get(f"{s1.API}/consumption", params={"meter_ids": mid, "from": s1.iso(t), "to": s1.iso(t + 60 * minutes)}).json()["items"][0]
    return c, settings, mid, t, r["litres"]


@pytest.mark.parametrize("name", WATER)
@pytest.mark.parametrize("looks", [1, 100])
def test_water_in_another_unit_is_counted_whole_when_the_unit_is_back(app, name, looks):  # noqa: F811
    c, _s, mid, _t, litres = _water(app, lambda k, m3: WATER[name](m3) if 30 <= k < 30 + looks else None)
    assert litres == 1800.0 and c.get(f"{s1.API}/meters/{mid}").json()["status"] == "active"


def test_a_water_meter_whose_readings_cannot_be_counted_is_said_not_to_report(app):  # noqa: F811
    c, settings, mid, t, _l = _water(app, lambda k, m3: WATER["a flow"](m3) if k >= 30 else None)
    out = water_runtime.tick(Database(settings.db_path), settings, now=t + 60 * 180)
    with Database(settings.db_path).connection(mode="read") as conn:
        assert [r["kind"] for r in conn.execute("SELECT kind FROM water_alert_events WHERE meter_id = ? AND closed_at IS NULL", (mid,))] == ["offline"], out


def test_a_water_meter_that_an_older_version_stopped_goes_on(app):  # noqa: F811
    c, settings, mid, t, _l = _water(app, lambda k, m3: None, 60)
    with Database(settings.db_path).connection() as conn:
        conn.execute("UPDATE water_meters SET status = 'paused', status_reason = 'unit_changed' WHERE id = ?", (mid,))
    s1.set_state(settings, "sensor.water_main", "13.445")
    s1.tick(settings, t + 60 * 110)
    m = c.get(f"{s1.API}/meters/{mid}").json()
    assert (m["status"], m["status_reason"]) == ("active", None)
    r = c.get(f"{s1.API}/consumption", params={"meter_ids": mid, "from": s1.iso(t), "to": s1.iso(t + 60 * 120)}).json()["items"][0]  # whole quarter hours
    assert r["litres"] == 1100.0
