"""METERS-DIRTY-DATA-2820 (docs/changes/METERS-DIRTY-DATA-2820.md): the bill of a meter does not depend on the order, the pace or the repetition of its
reports. Each case goes from the report to the bill, and what is right is computed by hand.

Invented meters only: no infrastructure, device or network. In the first part the meter counts 12 kW, 1 kWh each five minutes, 288 kWh in a day of 24
hours; the gateway reads it every five minutes and the server looks every minute. In the second part it counts 1 kWh in every hour."""
from __future__ import annotations

import datetime as dt
from collections.abc import Callable
from typing import Any

import pytest
from meter_control_world import ENERGY
from test_bill_hours_2800 import DAY, SEP1, SEP30
from test_bill_hours_2800 import World as Month
from test_energy_store import TZ, add_meter, env, local, provider, ts  # noqa: F401 - the fixture
from test_meter_false_reading_2790 import BASE, Field, codes
from test_meters_easy_connect_2780 import state, w  # noqa: F401 - the fixture

from smplwise.services import energy_billing as eb
from smplwise.services import energy_periods as per
from smplwise.services import energy_sampler
from smplwise.services.energy_store import Sample

UTC = dt.timezone.utc
CUT, BACK = 501, 620  # the minutes in which nothing comes: after 08:20, until 10:20
OLD = [BASE + k for k in range(101, 124)]  # what the gateway read meanwhile
SAME = object()  # the gateway sends nothing: the mirror stays as it is


class Reports(Field):
    """`say(m)`: what arrives at that minute: a number, a text, a number with its unit, or nothing (SAME)."""

    def play(self, minutes: int, say: Callable[[int], Any], clock: Callable[[int], int] = lambda m: 0, digits: int = 7) -> None:
        """`digits`: of a number in MWh; 7 are the four of the same number in kWh."""
        for m in range(minutes):
            said = say(m)
            if said is not SAME:
                number, unit = said if isinstance(said, tuple) else (said, "kWh")
                self.put(1, energy=number if isinstance(number, str) else f"{number:.{digits if unit == 'MWh' else 4}f}")
                state(self.w, self.ref(), self.shown[1]["energy"], unit_of_measurement=unit)
            if said is not SAME or m % 5 < 2:
                energy_sampler.tick(self.db, self.settings, self.at.timestamp() + clock(m))
            self.at += dt.timedelta(minutes=1)

    def ref(self) -> str:
        with self.db.connection(mode="read") as conn:
            return conn.execute("SELECT source_ref FROM energy_meters WHERE id = ?", (self.meter[1],)).fetchone()[0]

    def live(self, m: int) -> Any:
        """What an ordinary gateway sends: the number, every five minutes."""
        return self.true() if m % 5 == 0 else SAME

    def kwh(self, account: str, day: int = 1) -> float:
        return float(self.bill(account, day)["kwh"])


@pytest.fixture()
def meter(w, monkeypatch):  # noqa: F811
    return Reports(w, monkeypatch)


A_DAY = 24 * 60 + 5


# ------------------------------------------------------------------ the order, the pace and the repetition

def test_every_report_comes_twice_or_every_minute(meter):
    account = meter.account()
    meter.play(A_DAY, lambda m: meter.true() if m % 5 < (2 if m < 720 else 5) else SAME)
    bill = meter.bill(account, 1)
    assert (float(bill["kwh"]), codes(bill)) == (288.0, [])


def after_the_cut(name: str) -> list[float]:
    """What comes, one each minute, from 10:20 on. The newest number is 150,124."""
    newest = BASE + 124
    return {"in order": [*OLD, newest], "the newest first, then in order": [newest, *OLD], "from the newest to the oldest": [newest, *OLD[::-1]],
            "each of them twice": [newest, *[v for v in OLD for _ in range(2)]], "all of them, two times over": [newest, *OLD, *OLD],
            "shuffled": [newest, *[OLD[(7 * i) % len(OLD)] for i in range(len(OLD))]], "only the newest": [newest]}[name]


@pytest.mark.parametrize("name", ["in order", "the newest first, then in order", "from the newest to the oldest", "each of them twice", "all of them, two times over", "shuffled", "only the newest"])
def test_what_the_gateway_kept_comes_late(meter, name):
    """Cut off for two hours. The day has its 288 kWh whatever is sent again, and in whatever order (METER-REPLAY-2820)."""
    account, sent = meter.account(), after_the_cut(name)
    meter.play(A_DAY, lambda m: "unavailable" if m == CUT else SAME if CUT < m < BACK else sent[m - BACK] if 0 <= m - BACK < len(sent)
               else meter.true() if m == BACK + len(sent) else meter.live(m))
    assert meter.kwh(account) == 288.0


def test_what_the_gateway_kept_comes_late_in_mwh(meter):
    """The same, and from 05:00 on the gateway sends MWh: 150.124 of them are the 150,124 kWh. Nothing was counted twice, so nothing is said."""
    account, sent = meter.account(), after_the_cut("the newest first, then in order")

    def mwh(m: int) -> Any:
        said = "unavailable" if m == CUT else SAME if CUT < m < BACK else sent[m - BACK] if 0 <= m - BACK < len(sent) else meter.true() if m == BACK + len(sent) else meter.live(m)
        return said if m < 300 or said is SAME or isinstance(said, str) else (said / 1000, "MWh")

    meter.play(A_DAY, mwh)
    bill = meter.bill(account, 1)
    assert (float(bill["kwh"]), codes(bill)) == (288.0, [])


def test_a_day_without_readings_is_in_the_day_in_which_it_was_used(meter):
    """Cut off from 08:20 of one day until 10:20 of the next: 26 hours, 312 kWh, all of it in one number. Both days have what was used in them; a third
    has nothing of it."""
    account, cut, back = meter.account(), CUT, BACK + 24 * 60
    meter.play(3 * 24 * 60 + 5, lambda m: "unavailable" if m == cut else SAME if cut < m < back else meter.live(m))
    got = [meter.kwh(account, day) for day in (1, 2, 3)]
    assert sum(got) == 864.0 and all(abs(x - 288) <= 1 for x in got), got


# ------------------------------------------------------------------ the 35 cases of METERS-DIRTY-DATA-2800, as a table that stays

def own(k: int) -> float:
    return BASE + k


# what the gateway shows at its reading k, instead of the truth. By hand: the day has 288
RIGHT: dict[str, Callable[[int], Any]] = {
    "zero, one reading": lambda k: 0.0 if k == 100 else None,
    "zero, an hour": lambda k: 0.0 if 100 <= k < 112 else None,
    "x1000, one reading": lambda k: own(k) * 1000 if k == 100 else None,
    "x1000, an hour": lambda k: own(k) * 1000 if 100 <= k < 112 else None,
    "half, one reading": lambda k: own(k) / 2 if k == 100 else None,
    "half, an hour": lambda k: own(k) / 2 if 100 <= k < 112 else None,
    "less by 0.5, one reading": lambda k: own(k) - .5 if k == 100 else None,
    "less by 5, one reading": lambda k: own(k) - 5 if k == 100 else None,
    "more by 40, one reading": lambda k: own(k) + 40 if k == 100 else None,
    "stuck for five hours": lambda k: own(100) if 100 <= k < 160 else None,
    "empty, an hour": lambda k: "" if 100 <= k < 112 else None,
    "unavailable, five hours": lambda k: "unavailable" if 100 <= k < 160 else None,
    "a word": lambda k: "error" if k == 100 else None,
    "not a number": lambda k: "nan" if k == 100 else None,
    "endless": lambda k: "inf" if k == 100 else None,
    "less than nothing": lambda k: -5.0 if k == 100 else None,
    "MWh in the number only, one reading": lambda k: own(k) / 1000 if k == 100 else None,
    "the unit is MWh for one reading": lambda k: (own(k) / 1000, "MWh") if k == 100 else None,
    "the unit is MWh from now on": lambda k: (own(k) / 1000, "MWh") if k >= 100 else None,
    "the unit is Wh from now on": lambda k: (own(k) * 1000, "Wh") if k >= 100 else None,
}
# (what is shown, what is billed, why). Nobody can know the use of the reading in which a counter changes: 287. Every one of them is told
TOLD: dict[str, tuple[Callable[[int], Any], float, str]] = {
    "the counter begins again": (lambda k: float(k - 100) if k >= 100 else None, 287, "one reading is not known"),
    "less by 5, and stays": (lambda k: own(k) - 5 if k >= 100 else None, 287, "one reading is not known"),
    "another meter, 9,000 on it": (lambda k: 9_000.0 + k - 100 if k >= 100 else None, 287, "one reading is not known"),
    "another meter, 190,000 on it": (lambda k: 190_000.0 + k - 100 if k >= 100 else None, 287, "one reading is not known"),
    "another meter, 12 on it": (lambda k: 12.0 + k - 100 if k >= 100 else None, 299, "it can have begun again: the 12 are counted"),
    "more by 40, and stays": (lambda k: own(k) + 40 if k >= 100 else None, 328, "nobody can know: the meter can have measured it"),
}


def shows(meter: Reports, case: Callable[[int], Any]) -> Callable[[int], Any]:
    def say(m: int) -> Any:
        if m % 5:
            return SAME
        v = case(m // 5)
        return meter.true() if v is None else v
    return say


@pytest.mark.parametrize("name", RIGHT)
def test_a_wrong_report_does_not_change_the_bill(meter, name):
    account = meter.account()
    meter.play(A_DAY, shows(meter, RIGHT[name]))
    assert meter.kwh(account) == 288.0


def test_fewer_digits_are_never_above_what_was_used_and_the_rest_comes_with_the_next_ones(meter):
    """Four digits of a MWh are 0.1 kWh: the last one is not certain (METER-UNIT-FLIP-2810), so it is not billed yet. In two days it is still one, not two."""
    account = meter.account()
    meter.play(24 * 60 + A_DAY, shows(meter, lambda k: (own(k) / 1000, "MWh") if k >= 100 else None), digits=4)
    assert (meter.kwh(account), meter.kwh(account, 2)) == (287.9, 288.0)


@pytest.mark.parametrize("name", TOLD)
def test_what_nobody_can_know_is_told_on_the_bill_and_before_it_is_issued(meter, name):
    case, billed, _why = TOLD[name]
    account = meter.account()
    meter.play(A_DAY, shows(meter, case))
    bill = meter.bill(account, 1)
    said = meter.c.get(f"{ENERGY}/bills/{bill['id']}/before-issue").json()
    assert float(bill["kwh"]) == billed and codes(bill) and said["readings"] + said["small"], (bill["kwh"], codes(bill), said)


@pytest.mark.parametrize("clock", [lambda m: 3600 if 500 <= m < 560 else 0, lambda m: 86_400 if 500 <= m < 560 else 0], ids=["an hour ahead", "a day ahead"])
def test_the_clock_of_the_server_is_wrong_for_an_hour(meter, clock):
    account = meter.account()
    meter.play(A_DAY, meter.live, clock)
    assert meter.kwh(account) == 288.0


# ------------------------------------------------------------------ a month of 1 kWh in every hour: summer and winter, a new meter, a new customer

class Hours(Month):
    """The meter began on 31 August at midnight. `feed(...)`: a reading each quarter of an hour."""

    def __init__(self, env) -> None:  # noqa: F811
        super().__init__(env, until=local(2026, 8, 31))
        self.zero = ts(local(2026, 8, 31))

    def used(self, at: int) -> int:
        return (at - self.zero) * 1000 // 3600

    def send(self, first: dt.datetime, last: dt.datetime, shows: Callable[[int], int | None] | None = None, every: int = 900) -> None:
        """What the server sees at each look from `first` until before `last`."""
        looks = [Sample(self.mid, at, (shows or self.used)(at), 100.0) for at in range(ts(first), ts(last), every)]
        for i in range(0, len(looks), 96):
            self.store.apply(looks[i:i + 96], TZ)

    def paid(self, account: str, first: dt.date, last: dt.date, now: dt.datetime) -> tuple[float, dict]:
        p, cm = provider(self.db, self.settings, now)
        try:
            with self.db.connection(mode="read") as conn:
                got = eb.compute(conn, p, eb.get_account(conn, account), per.Period(first, last + dt.timedelta(days=1)), now=now.astimezone(UTC)).snapshot
        finally:
            cm.__exit__(None, None, None)
        return float(got["totals"]["kwh"]), got


@pytest.fixture()
def month(env):  # noqa: F811
    return Hours(env)


@pytest.mark.parametrize(("day", "hours"), [(dt.date(2026, 10, 25), 25), (dt.date(2027, 3, 26), 23)], ids=["to winter", "to summer"])
@pytest.mark.parametrize("cut", [False, True], ids=["read all night", "cut off over the change"])
def test_the_night_in_which_the_clock_is_moved(month, day, hours, cut):
    """The day has 25 or 23 hours, and the days beside it have 24. Cut off from 22:00 to 10:00, and sent again after it: the same."""
    at = lambda d, h: dt.datetime.combine(day + dt.timedelta(days=d), dt.time(h), tzinfo=TZ)  # noqa: E731
    month.send(at(-3, 0), at(-1, 22) if cut else at(2, 1))
    if cut:
        back = ts(at(0, 10))
        old = [month.used(t) for t in range(ts(at(-1, 22)), back, 900)]
        month.send(at(0, 10), at(0, 12), lambda t: old[i] if 0 <= (i := (t - back) // 60 - 1) < len(old) else month.used(t - t % 900), every=60)
        month.send(at(0, 12), at(2, 1))
    now = at(5, 0)
    got = [month.paid(month.old, day + dt.timedelta(days=d), day + dt.timedelta(days=d), now)[0] for d in (-1, 0, 1)]
    assert got == [24.0, hours, 24.0]


def after(month: Hours, sent: list[int], live: Callable[[int], int]) -> None:
    """Back at 20:00 of the 15th: the newest number, then `sent`, one each minute, and then as ever."""
    back = ts(local(2026, 9, 15, 20))
    month.send(local(2026, 9, 15, 20), local(2026, 9, 15, 22), lambda t: sent[i] if 0 <= (i := (t - back) // 60 - 1) < len(sent) else live(t - t % 900), every=60)
    month.send(local(2026, 9, 15, 22), local(2026, 10, 1, 1), live)


@pytest.mark.parametrize("again", [False, True], ids=["back", "back, and the old ones once more"])
def test_the_customer_changes_while_nothing_is_read(month, again):
    """Cut off from 08:00 to 20:00 of 15 September, and the place passes on at 14:00. Before: 14 days and 14 hours, 350 kWh. After: 370. Together 720."""
    month.send(local(2026, 8, 31, 0, 15), local(2026, 9, 15, 8))
    old = [month.used(t) for t in range(ts(local(2026, 9, 15, 8)), ts(local(2026, 9, 15, 20)), 900)]
    after(month, old if again else [], month.used)
    month.hand_over(local(2026, 9, 15, 14))
    now = local(2026, 10, 2)
    assert (month.paid(month.old, SEP1, DAY, now)[0], month.paid(month.new, DAY, SEP30, now)[0]) == (350.0, 370.0)


@pytest.mark.parametrize("again", [False, True], ids=["back", "back, and the old ones once more"])
def test_the_meter_is_replaced_while_nothing_is_read(month, again):
    """Cut off from 08:00 to 20:00 of 15 September; at 14:00 a new meter is put in, at 0. The old one had 374 on it. The month has its 720 kWh."""
    month.send(local(2026, 8, 31, 0, 15), local(2026, 9, 15, 8))
    path = f"/api/v1/energy/meters/{month.mid}"
    r = month.c.post(f"{path}/replace", json={"revision": month.c.get(path).json()["revision"], "at": local(2026, 9, 15, 14).isoformat(), "confirm": True,
                                              "old_final_reading_kwh": 374, "new_start_reading_kwh": 0})
    assert r.status_code == 200, r.text
    begun = ts(local(2026, 9, 15, 14))
    old = [month.used(t) for t in range(ts(local(2026, 9, 15, 8)), begun, 900)]
    after(month, old if again else [], lambda t: (t - begun) * 1000 // 3600)
    kwh, got = month.paid(month.old, SEP1, SEP30, local(2026, 10, 2))
    assert kwh == 720.0 or (again and abs(kwh - 720) <= 6 and got["notes"]), (kwh, got["notes"])


def test_a_building_of_three_hundred_meters_that_was_cut_off(env):  # noqa: F811
    """One gateway with 300 meters, meter i with i more kWh on it, 1 kWh in every hour each. Cut off from 08:00 to 20:00, and then all of them send the old
    readings once more. Each has the 24 kWh of the day, and the bill of ten of them has 240."""
    month = Hours(env)
    ids = [add_meter(month.db, f"M{i}") for i in range(300)]
    midnight, off, back = (ts(local(2026, 9, 15, h)) for h in (0, 8, 20))
    old = list(range(off, back, 900))
    looks = [*range(midnight, off, 900), back, *range(back + 60, back + 60 * (len(old) + 1), 60), *range(back + 3600, midnight + 86400 + 1800, 900)]
    for at in looks:
        read = old[(at - back) // 60 - 1] if back < at <= back + 60 * len(old) else at
        month.store.apply([Sample(m, at, 1_000_000 * (i + 1) + (read - midnight) * 1000 // 3600, 100.0) for i, m in enumerate(ids)], TZ)
    with month.store.db.connection(mode="read") as conn:
        got = dict(tuple(r) for r in conn.execute("SELECT ext_id, wh FROM daily JOIN meter_map USING(meter_id) WHERE date = '2026-09-15'"))
    assert {got[m] for m in ids} == {24_000}
    who = month._ok(month.c.post("/api/v1/energy/customers", json={"name": "ten"}))
    account = month._ok(month.c.post("/api/v1/energy/accounts", json={
        "name": "ten", "customer_id": who["id"], "formula": {"text": " + ".join(f"[M{i}]" for i in range(0, 300, 30))}, "tariff_id": month.tariff["id"], "period_months": 1,
        "period_anchor_day": 1, "first_period_start": "2026-09-01", "auto_mode": "off"}))["id"]
    kwh, bill = month.paid(account, DAY, DAY, local(2026, 9, 17))
    assert (kwh, [n["code"] for n in bill["notes"]]) == (240.0, [])
