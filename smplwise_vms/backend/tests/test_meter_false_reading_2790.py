"""METER-FALSE-READING-2790 (docs/changes/METER-FALSE-READING-2790.md): one false reading of a meter never becomes energy, and nothing the meter
really measured is lost. The rules alone, for electricity and for water; the state on the disk; and the server up to the bill.

Invented meters only. A gateway reads its meters every five minutes and the server looks every minute, so one reading is seen five times."""
from __future__ import annotations

import datetime as dt
import uuid
from collections.abc import Callable
from typing import Any
from zoneinfo import ZoneInfo

import pytest
from meter_control_world import ENERGY, World, rows
from test_meters_easy_connect_2780 import w  # noqa: F401 - the fixture

from smplwise.services import energy_billing as eb
from smplwise.services import energy_counter as ec
from smplwise.services import energy_sampler, energy_store
from smplwise.services.water_meters import WATER_PROFILE

TZ = ZoneInfo("Asia/Jerusalem")
T0 = 1_796_076_000                 # 1.12.2026 00:00 there
READ, LOOKS = 5, 480               # a reading every five minutes, eight hours of looks

# medium: (profile, limit, what the counter stands at, what it adds between two readings) - 12 kW, and 600 litres an hour
MEDIA = {"electricity": (ec.ENERGY, 100.0, 150_000_000, 1_000), "water": (WATER_PROFILE, 20_000.0, 900_000_000, 50_000)}


def true_at(medium: str, minute: int) -> int:
    _p, _limit, base, step = MEDIA[medium]
    return base + step * (minute // READ)


def run(medium: str, shown: Callable[[int], int | None], looks: int = LOOKS, state: ec.CounterState | None = None, limit: float | None = None) -> tuple[int, ec.CounterState, list[tuple]]:
    """What is counted when the mirror shows `shown(minute)`; the server looks every minute."""
    profile, cap, _base, _step = MEDIA[medium]
    s, wh, events = state or ec.CounterState(), 0, []
    for m in range(looks):
        v = shown(m)
        if v is None:
            continue
        o = ec.process(s, T0 + 60 * m, v, limit or cap, profile=profile)
        s, wh = o.state, wh + sum(x.wh for x in o.spans)
        events += [(k, d) for _t, k, d in o.events]
    return wh, s, events


FALSE = {
    "zero": lambda v: 0, "almost zero": lambda v: 700, "a thousandth": lambda v: v // 1000, "a tenth": lambda v: v // 10, "half": lambda v: v // 2,
    "a hundredth less": lambda v: v - v // 100, "a hundredth more": lambda v: v + v // 100, "twice": lambda v: v * 2, "x10": lambda v: v * 10, "x1000": lambda v: v * 1000,
    "all ones": lambda v: 4_294_967_295,
}


@pytest.mark.parametrize("medium", MEDIA)
@pytest.mark.parametrize("name", FALSE)
@pytest.mark.parametrize("looks", [1, READ, 2 * READ, 300])
def test_a_false_number_counts_nothing_however_long_it_stays(medium, name, looks):
    """`looks`: one look, one reading, two readings alike, and a number that is stuck for five hours."""
    if name == "a hundredth more" and looks == 300:
        pytest.skip("test_a_small_jump_that_stays_is_accepted_when_time_explains_it")
    stuck = FALSE[name](true_at(medium, 100))
    wh, state, events = run(medium, lambda m: stuck if 100 <= m < 100 + looks else true_at(medium, m))
    assert wh == true_at(medium, LOOKS - 1) - true_at(medium, 0)
    assert state.held_ts is None and [k for k, _d in events] in (["spike_dropped"], [])


@pytest.mark.parametrize("medium", MEDIA)
def test_two_false_numbers_one_after_the_other_count_nothing(medium):
    odd = {20: 0, 21: true_at(medium, 100) * 1000, 22: 0}
    wh, _s, _e = run(medium, lambda m: odd.get(m // READ, true_at(medium, m)))
    assert wh == true_at(medium, LOOKS - 1) - true_at(medium, 0)


@pytest.mark.parametrize("medium", MEDIA)
@pytest.mark.parametrize("still", [0, 200])
def test_a_real_restart_adds_up_to_what_it_always_did(medium, still):
    """The counter begins again from 0 after minute 100, and may not move for a while. All that it counted since is counted."""
    step = MEDIA[medium][3]

    def shown(m: int) -> int:
        return true_at(medium, m) if m < 100 else step * max(0, (m - 100 - still) // READ)

    wh, state, events = run(medium, shown)
    assert wh == (true_at(medium, 99) - true_at(medium, 0)) + shown(LOOKS - 1)
    assert [k for k, _d in events] == ["reset"] and state.held_ts is None


@pytest.mark.parametrize("medium", MEDIA)
def test_a_restart_waits_for_one_more_reading_and_says_nothing_until_then(medium):
    step = MEDIA[medium][3]
    shown = lambda m: true_at(medium, m) if m < 100 else step * (1 + (m - 100) // READ)  # noqa: E731
    before = true_at(medium, 99) - true_at(medium, 0)
    assert run(medium, shown, 105)[0] == before, "the same reading once more proves nothing"
    wh, state, _e = run(medium, shown, 106)
    assert wh == before + 2 * step and (state.last_value_wh, state.held_ts) == (2 * step, None)


@pytest.mark.parametrize("medium", MEDIA)
def test_another_meter_with_less_on_it_adds_nothing_for_the_step(medium):
    """As before: a drop that stays and is no restart is a new counter; what is on it is not energy."""
    base, step = MEDIA[medium][2:]
    wh, _s, events = run(medium, lambda m: true_at(medium, m) if m < 100 else base // 2 + step * ((m - 100) // READ))
    assert wh == (true_at(medium, 99) - true_at(medium, 0)) + step * ((LOOKS - 1 - 100) // READ) and [k for k, _d in events] == ["rebase"]


@pytest.mark.parametrize("medium", MEDIA)
def test_a_real_jump_is_counted_when_the_meter_goes_on(medium):
    """More than the meter can measure in the time: held while the number stays, whole as soon as it moves."""
    base, step = MEDIA[medium][2:]
    jump = base // 5
    flat = lambda m: true_at(medium, m) if m < 100 else true_at(medium, 99) + jump + step * max(0, (m - 400) // READ)  # noqa: E731
    before = true_at(medium, 99) - true_at(medium, 0)
    wh, state, _e = run(medium, flat, 400)
    assert (wh, state.held_kind, state.held_value_wh) == (before, "up", true_at(medium, 99) + jump)
    wh, state, events = run(medium, flat)
    assert wh == flat(LOOKS - 1) - true_at(medium, 0) and [k for k, _d in events] == ["jump_accepted"] and state.held_ts is None


@pytest.mark.parametrize(("medium", "jump"), [("electricity", 90_000), ("water", 9_000_000)])
def test_a_small_jump_that_stays_is_accepted_when_time_explains_it(medium, jump):
    """A counter with coarse steps, or a load above the limit that then stops: no second reading comes, and none is needed."""
    wh, state, events = run(medium, lambda m: true_at(medium, min(m, 99)) + (jump if m >= 100 else 0))
    assert wh == true_at(medium, 99) - true_at(medium, 0) + jump and state.held_ts is None and [k for k, _d in events] == ["jump_accepted"]


def test_a_load_above_the_limit_of_the_meter_is_counted_whole():
    """400 kW on a meter whose limit was left at 100 kW: every step is more than the limit allows, and all of them are real."""
    big = lambda m: 150_000_000 + 400_000 // 12 * (m // READ)  # noqa: E731
    wh, state, _e = run("electricity", big)
    assert wh == state.last_value_wh - 150_000_000 and big(LOOKS - 1) - state.last_value_wh <= 2 * 400_000 // 12
    odd = lambda m: 0 if 100 <= m < 105 else big(m)  # noqa: E731
    wh, state, _e = run("electricity", odd)
    assert wh == state.last_value_wh - 150_000_000


def test_a_counter_of_coarse_steps_is_counted_whole():
    """A transformer meter whose smallest step is 20 kWh, at 12 kW."""
    coarse = lambda m: 150_000_000 + m * 200 // 20_000 * 20_000  # noqa: E731
    wh, state, _e = run("electricity", coarse)
    assert wh == coarse(LOOKS - 1) - 150_000_000 and state.held_ts is None


@pytest.mark.parametrize("medium", MEDIA)
def test_a_meter_whose_first_number_was_a_false_zero(medium):
    """A counter does not leave 0 at once: nothing is counted for the step, and everything after it is."""
    wh, state, events = run(medium, lambda m: 0 if m < 5 else true_at(medium, m))
    assert wh == true_at(medium, LOOKS - 1) - true_at(medium, 5) and state.held_ts is None
    assert events == [("rebase", true_at(medium, 5))], "what was not counted is said"


@pytest.mark.parametrize("medium", MEDIA)
def test_a_new_meter_counts_from_its_zero(medium):
    base = MEDIA[medium][2]
    wh, _s, _e = run(medium, lambda m: true_at(medium, m) - base)
    assert wh == true_at(medium, LOOKS - 1) - base


# ---------------------------------------------------------------- the state on the disk

COLUMNS = ("last_ts", "last_value_wh", "held_ts", "held_value_wh", "held_kind")


def cursor_of(store: energy_store.EnergyStore, ext: str = "m") -> dict[str, Any]:
    with store.db.connection(mode="read") as conn:
        return dict(conn.execute("SELECT c.* FROM cursor c JOIN meter_map USING(meter_id) WHERE ext_id = ?", (ext,)).fetchone())


def counted(store: energy_store.EnergyStore, ext: str = "m") -> int:
    with store.db.connection(mode="read") as conn:
        a, b = (conn.execute(f"SELECT COALESCE(SUM(wh), 0) FROM {t} JOIN meter_map USING(meter_id) WHERE ext_id = ?", (ext,)).fetchone()[0] for t in ("intervals", "daily"))
    assert a == b
    return a


def feed(store: energy_store.EnergyStore, shown: Callable[[int], int], frm: int, to: int) -> None:
    for m in range(frm, to):
        store.apply([energy_store.Sample("m", T0 + 60 * m, shown(m), MEDIA["electricity"][1])], TZ)


@pytest.mark.parametrize("name", ["zero", "x1000", "half"])
def test_the_server_starts_again_while_a_reading_is_held(tmp_path, name):
    shown = lambda m: FALSE[name](true_at("electricity", 100)) if 100 <= m < 110 else true_at("electricity", m)  # noqa: E731
    feed(energy_store.EnergyStore(tmp_path / "energy.db"), shown, 0, 103)
    again = energy_store.EnergyStore(tmp_path / "energy.db")
    held = cursor_of(again)
    assert held["held_value_wh"] == shown(100) and held["held_kind"] in ("up", "down"), "only what 2.78 knows is written"
    info = again.cursor_info(["m"])["m"]
    assert (info.held, info.seen_ts, info.seen_value_wh) == (True, held["last_ts"], held["last_value_wh"]), "its last report is the last one that is believed"
    feed(again, shown, 103, 200)
    assert counted(again) == true_at("electricity", 199) - true_at("electricity", 0) and not again.cursor_info(["m"])["m"].held


@pytest.mark.parametrize(("state", "shown", "want"), [
    # 2.78 held a jump or a drop when it was replaced: judged by the new rules, with the same meaning
    ((99, 150_019_000, 100, 150_020_000_000, "up"), lambda m: 150_020_000_000 if m < 105 else true_at("electricity", m), 150_095_000 - 150_019_000),
    ((99, 150_019_000, 100, 75_000_000, "down"), lambda m: 75_000_000 + 1_000 * ((m - 100) // READ), 75_000),
    # 2.78 had taken the false 0 for a restart already: the way back is not energy, whether it was held or not
    ((100, 0, None, None, None), lambda m: 0 if m < 105 else true_at("electricity", m), 150_095_000 - 150_021_000),
    ((104, 0, 105, 150_021_000, "up"), lambda m: true_at("electricity", m), 150_095_000 - 150_021_000),
])
def test_an_upgrade_while_2_78_held_a_reading(tmp_path, state, shown, want):
    store = energy_store.EnergyStore(tmp_path / "energy.db")
    feed(store, lambda m: 0, 0, 1)
    values = [None if v is None else T0 + 60 * v if c.endswith("_ts") else v for c, v in zip(COLUMNS, state, strict=True)]
    with store.db.connection() as conn:
        conn.execute(f"UPDATE cursor SET {', '.join(f'{c} = ?' for c in COLUMNS)}, stored_ts = ?, stored_value_wh = ?", (*values, T0 + 60 * 100, state[3] or state[1]))
    feed(store, shown, 101, LOOKS)
    assert counted(store) == want


def test_the_file_tells_what_was_accepted_and_what_was_not_counted(tmp_path):
    """The events of the meter, as the bill and the meter's page ask for them."""
    store = energy_store.EnergyStore(tmp_path / "energy.db")
    # a false 0 first; a jump of 90 kWh at minute 100, that stays; a drop to half at 300
    shown = lambda m: 0 if m < 5 else true_at("electricity", m) if m < 100 else true_at("electricity", 99) + 90_000 if m < 300 else 75_000_000 + 1_000 * ((m - 300) // READ)  # noqa: E731
    feed(store, shown, 0, 400)
    rows_ = [(ts, f & (ec.F_REBASE | ec.F_JUMP_ACCEPTED)) for ts, _v, f in store.events("m", T0, T0 + 400 * 60)]
    assert [f for _ts, f in rows_] == [ec.F_REBASE, ec.F_JUMP_ACCEPTED, ec.F_REBASE]
    assert [store.uncounted("m", ts) for ts, f in rows_ if f == ec.F_REBASE] == [true_at("electricity", 5), None]


def test_a_number_that_is_stuck_is_not_written_every_minute(tmp_path):
    store = energy_store.EnergyStore(tmp_path / "energy.db")
    feed(store, lambda m: 0 if m >= 100 else true_at("electricity", m), 0, 100 + 24 * 60)
    with store.db.connection(mode="read") as conn:
        assert conn.execute("SELECT COUNT(*) FROM readings WHERE ts >= ?", (T0 + 6000,)).fetchone()[0] <= 24 * 4 + 1
    assert cursor_of(store)["held_ts"] == T0 + 6000


# ---------------------------------------------------------------- the server: the meter, the alert and the bill

BASE = 150_000.0


class Field(World):
    """Days of one meter with a customer: the meter counts 12 kW, the gateway reads it, the server looks."""

    def __init__(self, w: dict[str, Any], monkeypatch) -> None:  # noqa: F811
        super().__init__(w, monkeypatch)
        self.at = dt.datetime.fromtimestamp(T0, dt.timezone.utc)
        self.wrong: Callable[[int], float | None] = lambda k: None
        monkeypatch.setattr(eb, "now_utc", lambda: self.at)
        monkeypatch.setattr(eb, "AUTO_EVERY_S", 10**9)
        self.put(1, "M", energy=f"{BASE:.1f}")

    def reading(self) -> int:
        return int(self.at.timestamp() - T0) // 300

    def true(self) -> float:
        return BASE + self.reading()

    def minutes(self, n: int) -> None:
        for _ in range(n):
            if self.at.minute % READ == 0:
                bad = self.wrong(self.reading())
                self.put(1, energy=f"{self.true() if bad is None else bad:.1f}")
            energy_sampler.beat(self.db, self.settings, self.at.timestamp())
            self.at += dt.timedelta(minutes=1)

    def account(self) -> str:
        post = lambda path, **body: self.c.post(f"{ENERGY}/{path}", json=body)  # noqa: E731
        tariff = post("tariffs", name="T", price="0.5000", price_mode="ex_vat", effective_from="2025-01-01").json()["id"]
        post("vat-rates", effective_from="2025-01-01", rate_percent="18")
        who = post("customers", name="C").json()["id"]
        r = post("accounts", name="A", customer_id=who, formula={"text": "[M]"}, tariff_id=tariff, period_months=1, period_anchor_day=1, first_period_start="2026-12-01", auto_mode="off")
        assert r.status_code == 201, r.text
        return r.json()["id"]

    def bill(self, account: str, day: int) -> dict[str, Any]:
        d = f"2026-12-{day:02d}"
        r = self.c.post(f"{ENERGY}/accounts/{account}/bills", json={"period": {"from": d, "to": d}, "client_request_id": uuid.uuid4().hex})
        assert r.status_code == 201, r.text
        return r.json()

    def issue(self, bill: dict[str, Any]) -> dict[str, Any]:
        r = self.c.post(f"{ENERGY}/bills/{bill['id']}/issue", json={"row_version": bill["row_version"], "client_request_id": uuid.uuid4().hex})
        assert r.status_code == 200, r.text
        return r.json()


@pytest.fixture()
def field(w, monkeypatch):  # noqa: F811
    return Field(w, monkeypatch)


def codes(bill: dict[str, Any]) -> list[str]:
    return [n["code"] for n in bill["snapshot"]["notes"]]


@pytest.mark.parametrize("wrong", [0.0, 150_020_000.0, 75_010.0], ids=["zero", "x1000", "half"])
def test_one_false_reading_does_not_reach_the_bill(field, wrong):
    field.wrong = lambda k: wrong if k == 20 else None
    account = field.account()
    field.minutes(103)
    m = field.get(f"{ENERGY}/meters/{field.meter[1]}")
    assert m["state"] == "reporting" and m["today_kwh"] == 19.0, "for a few minutes nothing is said of it"
    field.minutes(24 * 60 - 103 + 5)
    bill = field.bill(account, 1)
    assert float(bill["kwh"]) == 288.0 and not {"meter_reset", "meter_not_reporting", "reading_difference"} & set(codes(bill))
    assert not [a for a in field.alerts(state="all") if a["kind"] == "silent"]


def test_a_jump_from_zero_is_told_on_the_bill(field):
    """A new meter that began at 0, was cut off, and came back far above it: the difference is not billed, and not in silence."""
    field.wrong = lambda k: 0.0 if k < 2 else None
    field.put(1, energy="0.0")
    account = field.account()
    field.minutes(24 * 60 + 5)
    bill = field.bill(account, 1)
    told = [n for n in bill["snapshot"]["notes"] if n["code"] == "jump_not_counted"]
    assert float(bill["kwh"]) == 286.0 and len(told) == 1 and told[0]["text_i18n"], told
    assert "150002.00" in told[0]["text_he"] and "00:1" in told[0]["text_he"]
    field.minutes(24 * 60)
    assert "jump_not_counted" not in codes(field.bill(account, 2)), "told once"


@pytest.mark.parametrize("wrong", [0.0, 150_020_000.0], ids=["zero", "x1000"])
def test_a_number_that_is_stuck_is_told_after_the_time_of_the_meter(field, wrong):
    field.wrong = lambda k: wrong if 20 <= k < 60 else None
    field.minutes(300)
    m = field.get(f"{ENERGY}/meters/{field.meter[1]}")
    assert m["state"] == "not_reporting" and [a["kind"] for a in field.alerts()] == ["silent"]
    assert [r["state"] for r in rows(field.w, "SELECT state FROM notifications WHERE source = 'meters.silent'")] == ["open"]
    field.minutes(20)
    m = field.get(f"{ENERGY}/meters/{field.meter[1]}")
    assert m["state"] == "reporting" and m["today_kwh"] == 63.0 and not field.alerts()


@pytest.mark.parametrize("wrong", [0.0, 150_020_000.0], ids=["zero", "x1000"])
def test_a_period_that_ends_while_a_reading_is_held(field, wrong):
    """The bill has what was measured for certain, and says that the last reading is not; the rest is in the next bill, once."""
    field.wrong = lambda k: wrong if 280 <= k < 290 else None  # 23:20 to 00:10
    account = field.account()
    field.minutes(24 * 60 + 3)
    first = field.bill(account, 1)
    assert float(first["kwh"]) == 279.0 and "meter_not_reporting" in codes(first)
    assert first["snapshot"]["meters"][0]["reported_to_end"] is False
    first = field.issue(first)
    field.minutes(24 * 60 + 2)
    second = field.bill(account, 2)
    assert float(first["kwh"]) + float(second["kwh"]) == pytest.approx(2 * 288.0, abs=0.02) and "carried_in" in codes(second)
