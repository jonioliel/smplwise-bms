"""METER-LEVEL-MEMORY-2800 (docs/changes/METER-LEVEL-MEMORY-2800.md): a false number that goes on by itself is believed, and when the meter is back at its own
level only what is missing is added; a load above the limit proves its own pace; and the files of the server give the rules the same memory.

Invented meters only, with the helpers of METER-FALSE-READING-2790."""
from __future__ import annotations

import datetime as dt

import meter_oracle as mo
import pytest
import test_water_billing_s3 as s3
from meter_control_world import ENERGY
from test_meter_false_reading_2790 import BASE, LOADS, LOOKS, MEDIA, READ, T0, TZ, between, counted, field, loaded, run, true_at, water  # noqa: F401 - two are fixtures
from test_meters_easy_connect_2780 import state, tick, w  # noqa: F401 - one is the fixture
from test_meters_ratio_2780 import forty, now  # noqa: F401 - one is a fixture
from test_water_billing_s3 import app  # noqa: F401 - the fixture

from smplwise import db as dbmod
from smplwise.db import Database
from smplwise.services import energy_counter as ec
from smplwise.services import energy_store, meter_limits, water_meters
from smplwise.services.energy_store import local_date

GOES_ON = {  # a false number that goes on for an hour, at its own pace
    "a phase is missing": lambda v, base: v - v // 3, "a phase twice": lambda v, base: v + v // 3, "a thousandth": lambda v, base: v // 1000, "a tenth": lambda v, base: v // 10,
    "another meter, lower": lambda v, base: base // 7 + (v - base) * 2, "another meter, higher": lambda v, base: 3 * base + (v - base) * 2,
}


@pytest.mark.parametrize("medium", MEDIA)
@pytest.mark.parametrize("name", GOES_ON)
def test_a_false_number_that_goes_on_for_an_hour_adds_nothing(medium, name):
    """It is believed after two readings; when the counter is back at its own level, only what is missing up to there is added."""
    base, step = MEDIA[medium][2:]
    wh, state, events = run(medium, lambda m: GOES_ON[name](true_at(medium, m), base) if 100 <= m < 160 else true_at(medium, m))
    true = true_at(medium, LOOKS - 1) - true_at(medium, 0)
    # a number that rises faster than the meter: what it rose in that hour is counted, and no more than that
    assert true <= wh <= true + 12 * step, (wh - true, events)
    kinds = [k for k, _d in events if k != "overcounted"]
    assert kinds[-1] == "spike_dropped" and "jump_accepted" not in kinds and state.levels == ()
    assert [d for k, d in events if k == "overcounted"] == ([wh - true] if wh > true else []), "and it is told"


@pytest.mark.parametrize("medium", MEDIA)
def test_the_level_before_is_forgotten_after_a_week(medium):
    profile, limit, base, step = MEDIA[medium]
    s = ec.CounterState(T0, base // 2 + step, moved=T0, levels=((T0 - ec.REMEMBER_S, base, step),))
    assert ec.process(s, T0 + 60, base + step, limit, profile=profile).state.held_kind == "up"
    s = ec.CounterState(T0, base // 2 + step, moved=T0, levels=((T0 - ec.REMEMBER_S + 60, base, step),))
    out = ec.process(s, T0 + 60, base + 3 * step, limit, profile=profile)
    assert out.flags == ec.F_SPIKE_DROPPED | ec.F_RETURNED and [x.wh for x in out.spans] == [2 * step]


PROFILE = {"electricity": ec.ENERGY, "water": water_meters.WATER_PROFILE}


def seen(path, medium: str, shown, looks: int, limit: float | None = None, again: int = 0) -> energy_store.EnergyStore:
    """The store after `looks` looks, one a minute as the server does it. `again`: the server starts again after so many of them."""
    store = energy_store.EnergyStore(path, PROFILE[medium])
    for m in range(0, looks, again or 60):
        if again:
            store = energy_store.EnergyStore(path, PROFILE[medium])
        store.apply([energy_store.Sample("m", T0 + 60 * k, shown(k), limit or MEDIA[medium][1]) for k in range(m, min(looks, m + (again or 60)))], TZ)
    return store


def told(store: energy_store.EnergyStore, looks: int = LOOKS) -> list[tuple[str, int | None]]:
    """What the bill is told of the jumps."""
    return [ec.step_event(flags, p, held) for _ts, flags, p, held in store.steps("m", T0, T0 + 60 * looks)]


@pytest.mark.parametrize("medium", MEDIA)
@pytest.mark.parametrize("load", LOADS)
@pytest.mark.parametrize("times", [3, 20, 50])
@pytest.mark.parametrize("again", [0, 7], ids=["one server", "the server starts again and again"])
def test_a_load_above_the_limit_proves_its_pace(tmp_path, medium, load, times, again):
    """After the first confirmation the pace of the meter is its limit: it does not wait again, and the bill tells one jump and not one at every reading."""
    shown = loaded(medium, load, times, MEDIA[medium][2], 60)
    store = seen(tmp_path / "m.db", medium, lambda m: shown[m // READ], READ * len(shown), again=again)
    assert counted(store) == shown[-1] - shown[0] and len(told(store)) <= 2


# the independent check (25,200 invented faults, case by case): counted right by 2.79 and wrong by the first version of this row
RIGHT_IN_2790 = [("water", "unit_up", 295), ("water", "x1000_hour", 134), ("water", "x1000_hour", 184), ("water", "x1000_hour", 52), ("electricity", "unit_up", 276),
                 ("electricity", "unit_up", 71), ("electricity", "gap_week+x1000_hour", 1516), ("electricity", "zero_hour", 225),
                 ("water", "x1000_hour", 299), ("electricity", "unit_up", 226), ("water", "replaced+stuck", 2317)]  # and these by the second


@pytest.mark.parametrize("medium,kinds,index", RIGHT_IN_2790)
def test_what_2_79_counted_right_is_counted_right(medium, kinds, index):
    """A thousand times too much on a counter that has only just begun rises like a load. It is not enough that three readings rise at one pace."""
    m = {"electricity": mo.ELECTRICITY, "water": mo.WATER}[medium]
    r = mo.run(mo.make(20261223, index, m, tuple(kinds.split("+"))), lambda c: mo.Counter(ec, PROFILE[medium], c.max_rate))
    assert (r.verdict, r.counted) == ("right", r.truth), r.events


DOUBT = {  # what the counter shows at each reading, and what the bill is told: near zero a false number and a restart look alike
    "a zero, and then above where it was": ([100, 0, 2_700, 2_800], ("maybe_reset", 100)),
    "stuck at zero, one number, and a restart": ([0, 0, 0, 41_000, 2_000, 4_000], ("rebase", 41_000)),
}


@pytest.mark.parametrize("name", DOUBT)
@pytest.mark.parametrize("medium", MEDIA)
def test_a_number_that_was_dropped_and_may_have_been_true_is_told(tmp_path, medium, name):
    """Nothing is added for it, because it may have been false. The bill says how much is missing if it was not."""
    shown, said = DOUBT[name]
    k, limit = {"electricity": (1, 100.0), "water": (20, 2_000.0)}[medium]  # the slack of water is twenty litres
    store = seen(tmp_path / "m.db", medium, lambda m: k * shown[m // READ], READ * len(shown), limit)
    assert told(store) == [(said[0], k * said[1])] and counted(store) == k * (shown[-1] - shown[0])


@pytest.mark.parametrize("name", GOES_ON)
@pytest.mark.parametrize("medium", MEDIA)
def test_a_false_hour_is_told_only_by_what_it_added(tmp_path, medium, name):
    """The steps to the false number and back are not told once the counter is at its level again: they changed nothing. What was counted too much is."""
    base = MEDIA[medium][2]
    store = seen(tmp_path / "m.db", medium, lambda m: GOES_ON[name](true_at(medium, m), base) if 100 <= m < 160 else true_at(medium, m), 300)
    more = counted(store) - (true_at(medium, 299) - true_at(medium, 0))
    assert told(store) == ([("overcounted", more)] if more else []) and more >= 0
    assert not [f for _ts, _v, f in store.events("m", T0, T0 + 60 * 300) if f & (ec.F_RESET | ec.F_REBASE | ec.F_JUMP_ACCEPTED)]


@pytest.mark.parametrize("medium", MEDIA)
def test_a_level_that_went_down_and_stayed_is_told_with_its_size(tmp_path, medium):
    base = MEDIA[medium][2]
    store = seen(tmp_path / "m.db", medium, lambda m: true_at(medium, m) - (base // 2 if m >= 100 else 0), 300)
    assert told(store) == [("level_down", base // 2 - (true_at(medium, 100) - true_at(medium, 99)))]
    assert counted(store) == true_at(medium, 299) - true_at(medium, 0) - (true_at(medium, 100) - true_at(medium, 99))


@pytest.mark.parametrize("medium", MEDIA)
def test_a_young_meter_that_began_again_and_passed_its_old_level_is_in_doubt(tmp_path, medium):
    """Nobody can tell a false hour from a restart when the counter could have come that far since. The bill says what is missing if it was one."""
    k, limit = {"electricity": (1, 100.0), "water": (20, 2_000.0)}[medium]
    shown = [40_000, 46_000, 100, 200, 300, 47_000, 53_000]
    store = seen(tmp_path / "m.db", medium, lambda m: k * shown[m // READ], READ * len(shown), limit)
    assert told(store) == [("maybe_reset", 46_000 * k)] and counted(store) == 13_000 * k


@pytest.mark.parametrize("medium", MEDIA)
def test_a_false_zero_of_an_old_meter_is_not_in_doubt(tmp_path, medium):
    """No meter measures all that is on it in one reading: a zero there was false, and there is nothing to tell."""
    store = seen(tmp_path / "m.db", medium, lambda m: 0 if 100 <= m < 105 else true_at(medium, m), 200)
    assert told(store) == [] and counted(store) == true_at(medium, 199) - true_at(medium, 0)


@pytest.mark.parametrize("medium", MEDIA)
@pytest.mark.parametrize("minute", range(100, 110))
@pytest.mark.parametrize("times", [2, 12, 50])
def test_a_restart_under_a_load_above_the_limit_loses_no_reading(tmp_path, medium, minute, times):
    """Wherever the restart falls: all that the counter showed before it, and all that it showed after it. What it measured between the last reading
    and the restart is not known to anyone, and the bill says that the counter began again."""
    one = between(medium, times)
    use = lambda m: one * m // READ  # noqa: E731
    shown = lambda m: MEDIA[medium][2] + use(m - m % READ) if m < minute or m - m % READ < minute else use(m - m % READ) - use(minute)  # noqa: E731
    store = seen(tmp_path / "m.db", medium, shown, 300)
    last = minute - 1 - (minute - 1) % READ
    assert counted(store) + sum(wh or 0 for kind, wh in told(store) if kind == "rebase") == shown(last) - shown(0) + shown(299)


@pytest.mark.parametrize("medium", MEDIA)
@pytest.mark.parametrize("later", [0.25, 4.0])
def test_a_load_that_changed_while_nothing_came_does_not_wait_for_days(medium, later):
    """A week without a reading at twenty times the limit, and after it another load: three readings are enough."""
    profile, limit, base = MEDIA[medium][:3]
    s, wh, back = ec.CounterState(T0, base), 0, 7 * 288
    for i in range(3):
        o = ec.process(s, T0 + 300 * (back + i), base + between(medium, 20) * back + between(medium, 20 * later) * i, limit, profile=profile)
        s, wh = o.state, wh + sum(x.wh for x in o.spans)
    assert s.held_ts is None and wh == between(medium, 20) * back + 2 * between(medium, 20 * later)


@pytest.mark.parametrize("name", GOES_ON)
def test_the_file_remembers_the_level_when_the_server_starts_again(tmp_path, name):
    """The levels are found in the readings: a server that starts after the hour began counts what one that ran all along does."""
    base = MEDIA["electricity"][2]
    shown = lambda m: GOES_ON[name](true_at("electricity", m), base) if 100 <= m < 160 else true_at("electricity", m)  # noqa: E731
    for m in range(0, 300, 30):
        energy_store.EnergyStore(tmp_path / "energy.db").apply([energy_store.Sample("m", T0 + 60 * k, shown(k), 100.0) for k in range(m, m + 30)], TZ)
    assert counted(energy_store.EnergyStore(tmp_path / "energy.db")) == run("electricity", shown, 300)[0]


@pytest.mark.parametrize("load", LOADS)
def test_the_file_remembers_the_pace_when_the_server_starts_again(tmp_path, load):
    shown = loaded("electricity", load, 20, MEDIA["electricity"][2], 60)
    for i, v in enumerate(shown):
        energy_store.EnergyStore(tmp_path / "energy.db").apply([energy_store.Sample("m", T0 + 300 * i, v, 100.0)], TZ)
    store = energy_store.EnergyStore(tmp_path / "energy.db")
    assert counted(store) == shown[-1] - shown[0] and len(store.steps("m", T0, T0 + 300 * len(shown))) <= 4


@pytest.mark.parametrize("back", [600, 3600])
def test_the_time_the_clock_of_the_server_took_back_is_counted(tmp_path, back):
    """The clock runs ahead for a while and is set right: the readings in between are not judged by the minute the clock says has passed."""
    store = energy_store.EnergyStore(tmp_path / "energy.db")
    use = lambda m: 150_000_000 + 7_000 * (m // READ)  # noqa: E731 - 84 kW of 100
    store.apply([energy_store.Sample("m", T0 + 60 * m + (back if 60 <= m < 90 else 0), use(m), 100.0) for m in range(400)], TZ)
    assert counted(store) == use(399) - use(0)


def test_a_restart_belongs_to_the_day_it_was_in(tmp_path):
    """The counter begins again at 23:50, stands, and is confirmed after midnight: the event is of the reading that showed it, as the energy is."""
    shown = lambda m: true_at("electricity", m) if m < 1430 else 1_000 + 1_000 * max(0, (m - 1450) // READ)  # noqa: E731
    store = seen(tmp_path / "m.db", "electricity", shown, 1500)
    [(ts, value, flags)] = store.events("m", T0, T0 + 86_400)
    assert (ts, value) == (T0 + 1430 * 60 - 1, 1_000) and flags & ec.F_RESET
    assert store.events("m", T0 + 86_400, T0 + 2 * 86_400) == [] and store.events_many(["m", "nobody"], T0, T0 + 86_400)["nobody"] == []


@pytest.mark.parametrize("medium", MEDIA)
def test_what_waited_is_counted_when_a_person_raises_the_limit(tmp_path, medium):
    """A load forty times the limit that began after the last accepted reading, and a new limit before the second one came."""
    limit, base = MEDIA[medium][1:3]
    one = between(medium, 40)
    store = energy_store.EnergyStore(tmp_path / "m.db", PROFILE[medium])
    for i, cap in enumerate([limit, limit, 50 * limit, 50 * limit]):
        store.apply([energy_store.Sample("m", T0 + 300 * i, base + one * i, cap)], TZ)
        assert counted(store) == (0 if i < 2 else one * i)
    assert told(store) in ([], [("jump_accepted", one)])


@pytest.mark.parametrize("medium", MEDIA)
@pytest.mark.parametrize("announced", [False, True])
def test_a_jump_that_waited_when_the_counter_began_again_is_told(tmp_path, medium, announced):
    """The answer whether it was true goes with the counter, so it is not counted. 2.79 said so on the bill, also when the meter announces the restart.
    By hand (electricity): 100 kW allow 12.5 kWh in five minutes; the reading before the restart is 300 kWh above the one before it, and waits."""
    _p, limit, base, step = MEDIA[medium]
    jump = int(3 * limit * 1000)
    old, new = "2026-01-01T00:00:00Z", "2026-12-01T00:55:00Z"
    rows = [(5 * i, base + step * i, old) for i in range(10)] + [(50, base + 9 * step + jump, old), (55, step // 2, new), (60, step, new)]
    store = energy_store.EnergyStore(tmp_path / "m.db", PROFILE[medium])
    for m, v, at in rows:
        store.apply([energy_store.Sample("m", T0 + 60 * m, v, limit, at if announced else None)], TZ)
    assert [(p, held) for _ts, _f, p, held in store.steps("m", T0, T0 + 86_400) if held is not None and held > p] == [(base + 9 * step, base + 9 * step + jump)]


# ---------------------------------------------------------------- the server

def test_a_drop_and_a_restart_are_told_on_the_bill_with_the_amount(field):
    """Until 2.79 the bill said only that the counter began again, also when it only went down.

    By hand: the reading 99 is 150,099 kWh and the reading 100 shows 150,100 - 50,000 = 100,100, so the meter fell by 49,999. The reading 199 is 100,199
    and the reading 200 shows 3, so it began again and 3 kWh are counted since."""
    field.wrong = lambda k: field.true() - 50_000 if 100 <= k < 200 else float(k - 197) if k >= 200 else None
    account = field.account()
    field.minutes(24 * 60 + 5)
    [down, again] = [n for n in field.bill(account, 1)["snapshot"]["notes"] if n["code"] == "meter_reset"]
    assert (down["text_i18n"]["k"], float(down["text_i18n"]["p"]["amount"])) == ("note.bill.level_down_kwh", 49_999.0), down
    assert (again["text_i18n"]["k"], float(again["text_i18n"]["p"]["amount"])) == ("note.bill.meter_reset_counted_kwh", 3.0), again


def test_a_meter_that_measures_above_its_limit_is_one_alert_until_a_person_sets_the_limit(field):
    """240 kW on a meter of 100 kW, for four hours: one alert and not one for each reading. It says how much was measured, and since when."""
    field.wrong = lambda k: BASE + 20 * k
    field.minutes(240, watch=True)
    mid = field.meter[1]
    page = field.get(f"{ENERGY}/control/alerts")
    [alert] = [a for a in page["items"] if a["kind"] == "limit"]
    assert page["counts"]["limit"] == 1 and alert["meter_id"] == mid and alert["limit"] == 100.0 and alert["value"] == pytest.approx(240, rel=0.45) and alert["ended_at"] is None
    assert field.get(f"{ENERGY}/control/alerts?kind=limit")["items"] == [alert] and field.get(f"{ENERGY}/control/alerts?kind=limit&state=ended")["items"] == []
    control = field.get(f"{ENERGY}/control")
    assert control["summary"]["alerts"]["limit"] == 1 and [m["alerts"] for m in control["meters"] if m["meter_id"] == mid] == [["limit"]]
    m = field.get(f"{ENERGY}/meters/{mid}")
    assert (m["max_kw"], m["measured_kw"], m["measured_at"], m["held"]) == (100.0, alert["value"], alert["started_at"], None)
    r = field.c.patch(f"{ENERGY}/meters/{mid}", json={"revision": m["revision"], "max_kw": 300})
    assert r.status_code == 200 and (r.json()["max_kw"], r.json()["measured_kw"], r.json()["measured_at"]) == (300.0, None, None), r.text
    field.minutes(120, watch=True)
    assert field.get(f"{ENERGY}/control/alerts")["counts"]["limit"] == 0, "the new limit is enough"


def test_a_meter_that_was_replaced_proved_nothing_yet(field):
    """What the old meter measured above the limit is not of the new one: no alert, and a jump of it waits as it does on any meter."""
    field.wrong = lambda k: BASE + 20 * k
    field.minutes(60, watch=True)
    mid, at = field.meter[1], field.at.strftime("%Y-%m-%dT%H:%M:%SZ")
    with field.db.connection() as conn:
        conn.execute("UPDATE energy_meter_epochs SET started_at = '2026-11-01T00:00:00Z' WHERE meter_id = ?", (mid,))  # the world was made today
    m = field.get(f"{ENERGY}/meters/{mid}")
    r = field.c.post(f"{ENERGY}/meters/{mid}/replace", json={"revision": m["revision"], "at": at, "new_start_reading_kwh": 50, "confirm": True})
    assert m["measured_kw"] and r.status_code == 200, r.text
    field.wrong = lambda k: 50.0 + k - 12 + (15 if k >= 24 else 0)
    field.minutes(61, watch=True)
    m = field.get(f"{ENERGY}/meters/{mid}")
    assert (m["measured_kw"], m["value_kwh"], m["held"] and m["held"]["value_kwh"]) == (None, 61.0, 77.0) and field.get(f"{ENERGY}/control/alerts")["counts"]["limit"] == 0


def corrected(w, mid: str, ratio: float) -> dict:  # noqa: F811
    """The ratio is corrected from today on (METERS-RATIO-2790). The meter of `forty` goes on being counted with 40."""
    m = w["c"].get(f"{ENERGY}/meters/{mid}").json()
    r = w["c"].post(f"{ENERGY}/meters/{mid}/ratio", json={"revision": m["revision"], "effective_date": local_date(int(now().timestamp()), TZ).isoformat(), "ratio": ratio})
    assert r.status_code == 200, r.text
    return w["c"].get(f"{ENERGY}/meters/{mid}").json()


def measures(w, mid: str, t0: dt.datetime, face: float, kw: float, ratio: float, minutes: range) -> dict:  # noqa: F811
    """A reading each five minutes of a load of `kw`, on a face that shows it divided by `ratio`."""
    for i, m in enumerate(minutes):
        state(w, "sensor.r_energy", f"{face + kw / ratio / 12 * i:.4f}")
        tick(w, t0 + dt.timedelta(minutes=m))
    return w["c"].get(f"{ENERGY}/meters/{mid}").json()


@pytest.mark.parametrize("ratio", [4, 80])
def test_the_pace_of_a_meter_whose_ratio_was_corrected_is_on_the_scale_of_its_limit(w, forty, ratio):  # noqa: F811
    """Until the two rows met, it was kept as the counter counts it: ten times too high with 4, and with 80 half of it, which is under the limit."""
    mid, t0 = forty
    limit = corrected(w, mid, ratio)["max_kw"]
    m = measures(w, mid, t0, 1000, 1.7 * limit, ratio, range(10, 60, 5))
    assert m["measured_kw"] == pytest.approx(1.7 * limit, rel=0.01)
    [alert] = [a for a in w["c"].get(f"{ENERGY}/control/alerts").json()["items"] if a["kind"] == "limit"]
    assert (alert["value"], alert["limit"]) == (m["measured_kw"], limit)


def test_a_corrected_ratio_asks_again_what_the_meter_measures(w, forty):  # noqa: F811
    """What was measured with the ratio before is not on the scale of the limit any more."""
    mid, t0 = forty
    limit = w["c"].get(f"{ENERGY}/meters/{mid}").json()["max_kw"]
    assert measures(w, mid, t0, 1000, 1.7 * limit, 40, range(10, 60, 5))["measured_kw"] > limit
    m = corrected(w, mid, 4)
    assert (m["max_kw"], m["measured_kw"], m["measured_at"]) == (limit, None, None) and w["c"].get(f"{ENERGY}/control/alerts").json()["counts"]["limit"] == 0


def test_a_reading_that_waits_is_shown_with_the_ratio_of_the_meter(w, forty):  # noqa: F811
    mid, t0 = forty
    state(w, "sensor.r_energy", "5000")
    tick(w, t0 + dt.timedelta(minutes=10))
    m = corrected(w, mid, 4)
    assert (m["value_kwh"], m["held"]["value_kwh"]) == (4_000.0, 20_000.0)


def test_a_page_of_alerts_goes_on_from_the_one_before(field):
    """The alert of the limit stands among the others by its time, and is on one page only."""
    field.wrong = lambda k: BASE + 20 * k
    field.minutes(60, watch=True)
    with field.db.connection() as conn:
        conn.executemany("INSERT INTO energy_meter_alerts(id, meter_id, kind, started_at, ended_at, end_reason) VALUES (?, ?, 'gap', ?, ?, 'back_to_normal')",
                         [(f"a{i}", field.meter[1], f"2026-1{1 if i < 2 else 2}-0{i + 1}T12:00:00Z", "2026-12-09T00:00:00Z") for i in range(4)])
    seen_ids, before = [], ""
    for _ in range(6):
        page = field.get(f"{ENERGY}/control/alerts?state=all&limit=1{before}")
        seen_ids += [a["id"] for a in page["items"]]
        if page["next_before"] is None:
            break
        before = "&before=" + page["next_before"].replace("|", "%7C")
    assert seen_ids == ["a3", "a2", f"limit:{field.meter[1]}", "a1", "a0"]


def test_a_reading_that_waits_is_told_apart_from_the_last_one(field):
    field.wrong = lambda k: 150_020_000.0 if k >= 20 else None
    field.minutes(120)
    m = field.get(f"{ENERGY}/meters/{field.meter[1]}")
    assert m["value_kwh"] == BASE + 19 and m["held"] == {"at": "2026-11-30T23:40:00Z", "value_kwh": 150_020_000.0, "until": None}


def test_a_jump_that_no_meter_measures_is_told_on_the_bill_and_not_billed(field):
    """490 kWh between two looks, and the counter goes on from there. Until 2.79 it was billed."""
    field.wrong = lambda k: field.true() + 40_000 if k >= 100 else None
    account = field.account()
    field.minutes(24 * 60 + 5)
    bill = field.bill(account, 1)
    [note] = [n for n in bill["snapshot"]["notes"] if n["code"] in ("jump_counted", "jump_not_counted")]
    assert note["code"] == "jump_not_counted" and "40001.00" in note["text_he"] and float(bill["kwh"]) == 287.0, (bill["kwh"], note)


def test_a_low_number_that_may_have_been_a_restart_is_told_on_the_bill(field):
    """A new meter with 3 kWh on it shows a zero, and then 4: nobody can tell whether it began again."""
    field.wrong = lambda k: 0.0 if k == 40 else float(k) / 10
    field.put(1, energy="0.0")
    account = field.account()
    field.minutes(24 * 60 + 5)
    bill = field.bill(account, 1)
    [note] = [n for n in bill["snapshot"]["notes"] if n["code"] == "reset_in_doubt"]
    assert float(bill["kwh"]) == 28.8 and "3.90" in note["text_he"] and "03:19" in note["text_he"] and note["text_i18n"], (bill["kwh"], note)


def test_what_a_false_hour_added_is_told_on_the_bill(field):
    """Another meter's number for an hour, rising three times as fast: the bill says how much of it stayed in the usage, and not that the counter began again."""
    field.wrong = lambda k: BASE * 3 + 3 * k if 100 <= k < 112 else None
    account = field.account()
    field.minutes(24 * 60 + 5)
    bill = field.bill(account, 1)
    [note] = [n for n in bill["snapshot"]["notes"] if n["code"] in ("overcounted", "meter_reset", "jump_counted", "jump_not_counted", "reset_in_doubt")]
    more = float(bill["kwh"]) - 288.0
    assert note["code"] == "overcounted" and more > 0 and float(note["text_i18n"]["p"]["amount"]) == pytest.approx(more, abs=0.01), (bill["kwh"], note)


def test_a_water_meter_that_measures_above_its_flow_says_so(water):
    """60,000 litres an hour on a meter of 20,000."""
    c, settings, mid, _account = water
    store = water_meters.store_for(settings)
    for m in range(120):
        result = store.apply([energy_store.Sample(mid, T0 + 60 * m, 1_000_000_000 + 5_000_000 * (m // READ), 20_000.0)], TZ)
        meter_limits.record(Database(settings.db_path), "water", meter_limits.proven(result))
    got = c.get(f"{s3.API}/meters/{mid}").json()
    assert got["measured_lph"] == pytest.approx(60_000, rel=0.45) and got["measured_at"] and got["held"] is None
    got = c.patch(f"{s3.API}/meters/{mid}", json={"revision": got["revision"], "max_flow_lph": 80_000}).json()
    assert (got["max_flow_lph"], got["measured_lph"], got["measured_at"]) == (80_000.0, None, None)


def test_the_upgrade_from_2_79_and_a_second_start(tmp_path):
    """The columns are added to a database of 2.79 once, whatever number it recorded, and its meters have none of it."""
    db = Database(tmp_path / "arx.db")
    db.migrate()
    columns = lambda: {t: {r[1] for r in rows_of(db, f"PRAGMA table_info({t})")} for t in ("energy_meters", "water_meters")}  # noqa: E731
    new = {"energy_meters": {"measured_kw", "measured_at"}, "water_meters": {"measured_lph", "measured_at"}}
    assert all(new[t] <= columns()[t] for t in new) and db.migrate() == [] and db.ensure_migration_objects() == []
    number = next(int(f.name[:4]) for f in dbmod.MIGRATIONS_DIR.glob("*_meter_measured_pace.sql"))
    assert f"{number:04d}" in dbmod.GUARDED_MIGRATIONS
    for recorded in (False, True):  # a database of 2.79; and one that recorded the number for another script
        with db.connection() as conn:
            for t, names in new.items():
                for name in names:
                    conn.execute(f"ALTER TABLE {t} DROP COLUMN {name}")
            if not recorded:
                conn.execute("DELETE FROM schema_migrations WHERE version = ?", (number,))
        db.invalidate_pool()
        assert db.migrate() == ([] if recorded else [number])
        assert sorted(db.ensure_migration_objects()) == (sorted(f"{t}.{n}" for t in new for n in new[t]) if recorded else [])
        assert all(new[t] <= columns()[t] for t in new)
    with db.connection() as conn:  # the script again, over columns that are there
        conn.execute("DELETE FROM schema_migrations WHERE version = ?", (number,))
    assert db.migrate() == [number] and db.ensure_migration_objects() == []


def rows_of(db: Database, sql: str) -> list:
    with db.connection(mode="read") as conn:
        return conn.execute(sql).fetchall()
