"""METER-REPLAY-2820 (docs/changes/METER-REPLAY-2820.md): a gateway that was cut off sends its newest reading, and then all the old ones once more. The
time without readings is counted once, and a counter that really fell loses nothing in silence.

Invented meters only. 12 kW, 1 kWh each five minutes; and water, 600 litres an hour, 50 litres each five minutes. What is right is computed by hand from
that. Every case goes through the store, minute by minute, and the pure rules that carry their memory along say the same."""
from __future__ import annotations

import datetime as dt
import uuid
from collections.abc import Callable

import pytest
from meter_control_world import ENERGY
from test_meter_clock_jump_2810 import days, new
from test_meter_false_reading_2790 import BASE, MEDIA, T0, TZ, Field, codes
from test_meters_easy_connect_2780 import w  # noqa: F401 - the fixture

from smplwise.services import energy_counter as ec
from smplwise.services import energy_sampler, energy_store, meter_clock
from smplwise.services.energy_store import EnergyStore, Sample

CUT = 500  # the minute of the last reading before the cable was out; it stood at 100 steps then
Shows = Callable[[int], "int | None"]


def steps(medium: str, n: int) -> int:
    _p, _limit, base, step = MEDIA[medium]
    return base + step * n


def replay(medium: str, gap: int, pace: float = 1, *, order: int = 1, newest_first: bool = True, sent_before: int = 0) -> Shows:
    """Cut off for `gap` minutes. Then the newest reading, and the old ones once more: `pace` in a minute."""
    back = CUT + gap
    old = [steps(medium, m // 5) for m in range(CUT - sent_before, back, 5)][::order]
    seq = [steps(medium, back // 5)] * newest_first + old

    def shows(m: int) -> int | None:
        if CUT < m < back:
            return None
        i = int((m - back) * pace)
        return seq[i] if 0 <= i < len(seq) else steps(medium, m // 5)

    return shows


def feed(store: EnergyStore, medium: str, shows: Shows, minutes: range) -> None:
    """A look every minute; an hour of looks in one write, to be quick."""
    for hour in (minutes[i:i + 60] for i in range(0, len(minutes), 60)):
        store.apply([Sample("m", T0 + 60 * m, shows(m), MEDIA[medium][1]) for m in hour], TZ)


def counted(store: EnergyStore) -> int:
    return sum(days(store).values())


def pure(medium: str, shows: Shows, minutes: int) -> int:
    """The rules alone over what the store kept a row of, with the memory that they carry along."""
    profile, limit = MEDIA[medium][:2]
    state, wh, kept = ec.CounterState(), 0, None
    for m in range(minutes):
        v = shows(m)
        if v is None or (kept is not None and v == kept[1] and m - kept[0] < 15):
            continue
        o = ec.process(state, T0 + 60 * m, v, limit, profile=profile)
        state, wh, kept = o.state, wh + sum(x.wh for x in o.spans), (m, v)
    return wh


def told(store: EnergyStore, minutes: int) -> list[tuple[str, int | None]]:
    """What the office is told about before a bill of these minutes is issued."""
    return [(k, d) for _t, k, d in store.odd_steps("m", T0, T0 + 60 * minutes)]


# ------------------------------------------------------------------ the old readings, once more

@pytest.mark.parametrize("medium", MEDIA)
@pytest.mark.parametrize("gap", [60, 120, 240, 600])
@pytest.mark.parametrize("pace", [0.5, 1, 2, 12])
def test_the_time_without_readings_is_counted_once(tmp_path, medium, gap, pace):
    """By hand: at minute 1435 the counter stands 287 steps above where it began, whatever was sent in between."""
    store, shows = new(tmp_path, medium, "m"), replay(medium, gap, pace)
    feed(store, medium, shows, range(1440))
    assert counted(store) == 287 * MEDIA[medium][3] == pure(medium, shows, 1440)
    said = told(store, 1440)
    assert said == [] or (pace > 1 and gap < 240 and [k for k, _d in said] == ["maybe_fell"]), "a short one that is sent fast looks like a counter that fell too"


@pytest.mark.parametrize("medium", MEDIA)
@pytest.mark.parametrize("more", [{"order": -1}, {"newest_first": False}, {"pace": 60}])
def test_what_was_right_already_still_is(tmp_path, medium, more):
    store, shows = new(tmp_path, medium, "m"), replay(medium, 120, **more)
    feed(store, medium, shows, range(1440))
    assert counted(store) == 287 * MEDIA[medium][3]


@pytest.mark.parametrize("medium", MEDIA)
def test_two_times_without_readings_that_are_sent_again_one_after_the_other(tmp_path, medium):
    """Cut off 08:20 to 10:20 and again 10:30 to 12:30, before the old readings of the first were through."""
    first, second = steps(medium, 124), steps(medium, 150)
    old = [steps(medium, n) for n in range(100, 124)] + [steps(medium, n) for n in range(126, 150)]

    def shows(m: int) -> int | None:
        if 500 < m < 620 or 630 < m < 750:
            return None
        return first if m == 620 else second if m == 750 else old[m - 751] if 0 <= m - 751 < len(old) else steps(medium, m // 5)

    store = new(tmp_path, medium, "m")
    feed(store, medium, shows, range(1440))
    assert counted(store) == 287 * MEDIA[medium][3] == pure(medium, shows, 1440)


@pytest.mark.parametrize("medium", MEDIA)
def test_a_night_in_which_the_old_readings_are_sent_again(tmp_path, medium):
    """Cut off 20:00 to 23:50, and the old readings come after midnight too: each day has its own, half a step more or less at midnight."""
    store = new(tmp_path, medium, "m")
    late = replay(medium, 230)
    feed(store, medium, lambda m: None if (v := late(m - 700)) is None else v + steps(medium, 140) - steps(medium, 0) if m >= 700 else steps(medium, m // 5), range(2880))
    step, got = MEDIA[medium][3], days(store)
    assert sum(got.values()) == 575 * step and all(abs(x - 288 * step) <= step for x in got.values()), got


# ------------------------------------------------------------------ a counter that really is lower: nothing is lost in silence

def fell(medium: str, at: int, by: int, speed: float = 1, back: int = 620, start: int = CUT) -> Shows:
    """Cut off for two hours, and at minute `at` the counter goes `by` steps down for good; `speed`: how much faster it counts from then on."""
    return lambda m: None if start < m < back else steps(medium, m // 5) if m < at else steps(medium, at // 5 - by + int((m - at) * speed) // 5)


def really(medium: str, at: int, speed: float, end: int) -> int:
    """What the meter measured, by hand."""
    return (at // 5 + int((end - at) * speed) // 5) * MEDIA[medium][3]


@pytest.mark.parametrize("medium", MEDIA)
@pytest.mark.parametrize("by", [21, 23, 60])
@pytest.mark.parametrize("at", [625, 640, 700])
@pytest.mark.parametrize("speed", [0.25, 1, 1.9])
def test_a_counter_that_fell_and_counts_on_is_counted_as_ever(tmp_path, medium, by, at, speed):
    """Into the numbers of the time without readings, and then it goes on at its own pace: a fall, that is told, and all that it measures is counted."""
    store, shows = new(tmp_path, medium, "m"), fell(medium, at, by, speed, start=200 if by == 60 else CUT)
    feed(store, medium, shows, range(1440))
    step = MEDIA[medium][3]
    assert really(medium, at, speed, 1439) - step <= counted(store) <= really(medium, at, speed, 1439)
    assert [k for k, _d in told(store, 1440)] == ["level_down"], told(store, 1440)


@pytest.mark.parametrize("medium", MEDIA)
@pytest.mark.parametrize("by", [21, 23, 60])
@pytest.mark.parametrize("at", [625, 640])
@pytest.mark.parametrize("speed", [0.25, 1, 3, 6])
def test_whatever_is_missing_after_a_fall_is_told_with_its_amount(tmp_path, medium, by, at, speed):
    """Even when it counts faster than twice as fast as it did, and is above its old level before anything shows that it fell."""
    store, shows = new(tmp_path, medium, "m"), fell(medium, at, by, speed, start=200 if by == 60 else CUT)
    feed(store, medium, shows, range(1440))
    step, said = MEDIA[medium][3], told(store, 1440)
    missing = really(medium, at, speed, 1439) - counted(store)
    assert said, "the office is asked"
    assert missing <= step or missing <= step + sum(d or 0 for k, d in said if k == "maybe_fell"), (missing / step, said)


@pytest.mark.parametrize("medium", MEDIA)
def test_a_counter_that_waits_is_counted_once_the_old_readings_would_have_been_through(tmp_path, medium):
    """It fell, rose fast for ten minutes and then stood: after two hours more nothing old can still come, and it is counted from where it fell to."""
    step = MEDIA[medium][3]
    low = steps(medium, 104)
    shows = lambda m: None if 500 < m < 620 else steps(medium, m // 5) if m < 630 else low + step * (min(m - 630, 10) + max(0, m - 800) // 5)  # noqa: E731
    store = new(tmp_path, medium, "m")
    feed(store, medium, shows, range(1440))
    assert counted(store) == step * (125 + 10 + 127) and [k for k, _d in told(store, 1440)] == ["level_down"]


@pytest.mark.parametrize("medium", MEDIA)
@pytest.mark.parametrize("still", [0, 200])
def test_a_counter_that_began_again_is_counted_as_ever(tmp_path, medium, still):
    """From 0, right after a time without readings; and one whose old numbers were as low as that."""
    step = MEDIA[medium][3]
    shows = lambda m: None if 500 < m < 620 else steps(medium, m // 5) if m < 640 else step * (max(0, m - 640 - still) // 5)  # noqa: E731
    store = new(tmp_path, medium, "m")
    feed(store, medium, shows, range(1440))
    assert counted(store) == step * (127 + (799 - still) // 5) and [k for k, _d in told(store, 1440)] == ["reset"]


@pytest.mark.parametrize("medium", MEDIA)
def test_a_young_counter_that_began_again_is_no_old_report(tmp_path, medium):
    """It stood at 40 steps after the cable was out, and began again: numbers that a restart shows too are judged as a restart."""
    step = MEDIA[medium][3]
    shows = lambda m: None if 50 < m < 200 else step * (m // 5) if m < 210 else step * ((m - 210) // 5)  # noqa: E731
    store = new(tmp_path, medium, "m")
    feed(store, medium, shows, range(600))
    assert counted(store) >= step * (41 + 389 // 5) - step and told(store, 600)


@pytest.mark.parametrize("medium", MEDIA)
@pytest.mark.parametrize("typed", [True, False])
def test_a_meter_that_was_replaced_is_another_counter(tmp_path, medium, typed):
    """The new meter shows a number out of the time without readings of the old one. Registered with its first reading, or without one."""
    step, at = MEDIA[medium][3], T0 + 60 * 630
    store = new(tmp_path, medium, "m")
    feed(store, medium, lambda m: None if 500 < m < 620 else steps(medium, m // 5), range(630))
    start = steps(medium, 104)
    store.start_epoch("m", at=at, epoch_id="second", tz=TZ, final_wh=steps(medium, 126), start_wh=start if typed else None, max_kw=MEDIA[medium][1])
    feed(store, medium, lambda m: start + step * 3 * ((m - 630) // 5), range(630, 1440))
    assert counted(store) == step * (126 + 3 * 161) and told(store, 1440) == []


@pytest.mark.parametrize("medium", MEDIA)
def test_a_replacement_during_the_time_without_readings(tmp_path, medium):
    """The new meter is put in while nothing is read. What the gateway kept of the old one and sends again is no number of the new one."""
    step = MEDIA[medium][3]
    store = new(tmp_path, medium, "m")
    feed(store, medium, lambda m: None if m > 500 else steps(medium, m // 5), range(560))
    store.start_epoch("m", at=T0 + 60 * 560, epoch_id="second", tz=TZ, final_wh=steps(medium, 112), start_wh=0, max_kw=MEDIA[medium][1])
    old = [steps(medium, n) for n in range(100, 112)]
    feed(store, medium, lambda m: None if m < 620 else old[m - 621] if 0 <= m - 621 < 12 else step * ((m - 560) // 5), range(560, 1440))
    assert counted(store) == step * (112 + 879 // 5), told(store, 1440)


# ------------------------------------------------------------------ the memory, the clock and the speed

@pytest.mark.parametrize("medium", MEDIA)
def test_the_clock_that_is_set_right_counts_the_same_once_more(tmp_path, medium):
    """METER-CLOCK-JUMP-2810 counts the kept readings again. With old reports among them it comes to the same energy."""
    store, shows = new(tmp_path, medium, "m"), replay(medium, 240)
    feed(store, medium, shows, range(1440))
    with store.db.connection(mode="read") as conn:
        rows = [tuple(r) for r in conn.execute("SELECT ts, value_wh, flags FROM readings ORDER BY ts")]
    assert any(f & ec.F_OLD for _t, _v, f in rows)
    spans, again, _state = meter_clock._again(rows[1:], rows[0][:2], MEDIA[medium][1], MEDIA[medium][0])
    assert sum(x.wh for x in spans) == counted(store) and again == rows[1:]


def test_a_reading_that_is_held_when_the_bill_ends_is_told(tmp_path):
    store, shows = new(tmp_path, "electricity", "m"), replay("electricity", 240)
    feed(store, "electricity", shows, range(760))
    assert told(store, 760) == [("held", None)]


# ------------------------------------------------------------------ up to the bill

class Replay(Field):
    """`lost`: by how many numbers the counter that comes back is lower for good; None: the old readings are sent again."""

    def day(self, lost: int | None = None) -> dict:
        account = self.account()
        old = [BASE + k for k in range(100, 124)]
        for m in range(24 * 60 + 5):
            i = m - 621
            if m == 501:
                self.put(1, energy="unavailable")
            elif lost is None and 0 <= i < len(old):
                self.put(1, energy=f"{old[i]:.1f}")
            elif not 501 <= m < 620 and (m % 5 == 0 or i == len(old)):
                self.put(1, energy=f"{self.true() - (lost if lost and m >= 640 else 0):.1f}")
            if m % 5 < 2 or 500 <= m < 670:
                energy_sampler.tick(self.db, self.settings, self.at.timestamp())
            self.at += dt.timedelta(minutes=1)
        return self.bill(account, 1)


@pytest.fixture()
def field(w, monkeypatch):  # noqa: F811
    return Replay(w, monkeypatch)


def test_the_bill_has_what_the_meter_measured_and_asks_nothing(field):
    """288 kWh a day. It was 306 in 2.80 and 2.81, and 312 in 2.79."""
    bill = field.day()
    said = field.c.get(f"{ENERGY}/bills/{bill['id']}/before-issue").json()
    assert (float(bill["kwh"]), codes(bill), said["readings"], said["reason_required"]) == (288.0, [], [], False)


@pytest.mark.parametrize(("last", "told_of"), [(1, 1), (3, 1), (4, 0)])
def test_a_doubt_is_told_only_when_it_matters_to_the_bill(field, last, told_of):
    """Cut off for an hour, and the old readings came within six minutes: the sum is right, and it can be a counter that fell by 11 kWh and rose fast.
    A hundredth of a bill of one day is 2.88 kWh, of three days 8.64, and of four days 11.52: there 11 kWh are not worth a question."""
    account, shows = field.account(), replay("electricity", 60, 2)
    store = energy_store.store_for(field.settings)
    for start in range(0, 4 * 1440 + 6, 60):
        store.apply([Sample(field.meter[1], T0 + 60 * m, shows(m), 100.0) for m in range(start, min(start + 60, 4 * 1440 + 6))], TZ)
    field.at += dt.timedelta(days=5)
    r = field.c.post(f"{ENERGY}/accounts/{account}/bills", json={"period": {"from": "2026-12-01", "to": f"2026-12-{last:02d}"}, "client_request_id": uuid.uuid4().hex})
    assert r.status_code == 201, r.text
    said = field.c.get(f"{ENERGY}/bills/{r.json()['id']}/before-issue").json()
    assert (float(r.json()["kwh"]), codes(r.json())) == (288.0 * last, ["reset_in_doubt"] * told_of)
    assert [(x["kind"], x["amount"]) for x in said["readings"] + said["small"]] == [("maybe_reset", "11.00")] * told_of


def test_the_bill_of_a_counter_that_fell_has_all_of_it_and_asks(field):
    """22 kWh lower for good after 10:40, and it goes on: 128 kWh until then and 160 after it, all but the one in which it fell."""
    bill = field.day(lost=22)
    said = field.c.get(f"{ENERGY}/bills/{bill['id']}/before-issue").json()
    assert float(bill["kwh"]) == 287.0 and said["reason_required"] and [r["kind"] for r in said["readings"]] == ["level_down"]
