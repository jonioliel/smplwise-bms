"""METER-UNIT-FLIP-2810: the rule alone (services/meter_unit.py), and invented meters whose unit changes at random, against what they really measured.

What must hold for every one of them: at no moment is more counted than was measured, and with the first exact reading in the meter's own unit nothing is
missing."""
from __future__ import annotations

import random
from decimal import Decimal
from zoneinfo import ZoneInfo

import pytest

from smplwise.services import energy_counter as ec
from smplwise.services import energy_store as st
from smplwise.services import meter_unit as mu
from smplwise.services.water_meters import UNITS as WATER_UNITS
from smplwise.services.water_meters import WATER_PROFILE

TZ = ZoneInfo("Asia/Jerusalem")
T0 = 1_796_076_000  # 1.12.2026 00:00 there
KWH, MWH, WH = 1000, 1_000_000, 1


def at(p: int, minutes: int = 5, **more) -> dict:  # noqa: ANN003
    return {"last_ts": T0 - 60 * minutes, "last_value_wh": p, "held_value_wh": None, **more}


@pytest.mark.parametrize(("text", "factor", "minutes", "p", "want", "why"), [
    ("150.020", MWH, 5, 150_019_000, 150_019_000, "one kWh each way: it can be the last reading itself"),
    ("150.0200", MWH, 5, 150_019_000, 150_019_900, "certain up to 0.1 kWh"),
    ("150.020000", MWH, 5, 150_019_000, 150_020_000, "exact"),
    ("150020000", WH, 5, 150_019_000, 150_020_000, "exact"),
    ("150.02", MWH, 5, 150_019_000, None, "anything between 150,010 and 150,030 kWh"),
    ("150.05", MWH, 5, 150_019_000, None, "at least 21,000 Wh in five minutes: more than the meter can measure (12,550)"),
    ("150.05", MWH, 60, 150_019_000, 150_040_000, "in an hour it can: what is certain"),
    ("150", MWH, 600, 150_019_000, None, "a whole MWh says nothing"),
    ("152", MWH, 5760, 150_019_000, 151_000_000, "until it is past the last reading"),
    ("150020.0", MWH, 5, 150_019_000, None, "only the word is wrong"),
    ("5.0", MWH, 60 * 24 * 30, 4_900, None, "only the word is wrong, and after a month 5,000 kWh would be possible"),
    ("0.005", MWH, 60 * 24 * 30, 4_900, 4_900, "the same meter, and the word is right"),
    ("150020.0", WH, 5, 150_019_000, None, "a thousandth"),
    ("149.000000", MWH, 5, 150_019_000, None, "less than before"),
    ("155.000000", MWH, 5, 150_019_000, 155_000_000, "a jump of an exact number waits by the rules of the counter"),
    ("301.000000", MWH, 5, 150_019_000, None, "twice as much is no reading of this meter"),
])
def test_the_rule(text, factor, minutes, p, want, why):
    r = mu.reading(text, Decimal(factor), Decimal(KWH))
    assert r is not None and mu.settled(at(p, minutes), T0, r, 100.0) == want, why


@pytest.mark.parametrize("text", [None, "", "unavailable", "abc", "-4", "NaN", "inf", "1e999999"])
def test_what_is_no_number_is_no_reading(text):
    assert mu.reading(text, Decimal(MWH), Decimal(KWH)) is None


def test_the_first_reading_of_a_counter_waits_for_its_own_unit():
    r = mu.reading("150.020000", Decimal(MWH), Decimal(KWH))
    assert mu.settled({"last_ts": None, "last_value_wh": None, "held_value_wh": None}, T0, r, 100.0) is None


def test_a_reading_that_can_be_the_one_that_waits_decides_nothing():
    """The meter jumped to 150,220 kWh and waits; 150.22 MWh can be that number, 150.2200000 is it."""
    cur = at(150_019_000, held_value_wh=150_220_000)
    assert mu.settled(cur, T0, mu.reading("150.22", Decimal(MWH), Decimal(KWH)), 100.0) is None
    assert mu.settled(cur, T0, mu.reading("150.2200000", Decimal(MWH), Decimal(KWH)), 100.0) == 150_220_000


def _units(medium: str) -> tuple[Decimal, dict[str, Decimal]]:
    """(the meter's own unit, the others), in Wh and in mL."""
    if medium == "electricity":
        return Decimal(KWH), {"MWh": Decimal(MWH), "Wh": Decimal(WH)}
    return Decimal(1000), {k: Decimal(v[1]) / 1000 for k, v in WATER_UNITS.items() if k in ("m3", "gal", "ft3")}


@pytest.mark.parametrize("medium", ["electricity", "water"])
@pytest.mark.parametrize("seed", range(15))
def test_an_invented_meter_whose_unit_changes(tmp_path, medium, seed):
    """Four days, a reading every five minutes. At random moments the readings come for a while in another unit, with any number of digits, or only
    the word changes; between them the meter's own unit, whole Wh and mL."""
    rnd = random.Random(f"{medium} {seed}")
    own, others = _units(medium)
    profile, limit, most = (ec.ENERGY, 100.0, 4_000) if medium == "electricity" else (WATER_PROFILE, 20_000.0, 800_000)
    store = st.EnergyStore(tmp_path / "m.db", profile)
    first = true = rnd.choice([0, 700, 90_000, 5_000_000, 150_000_000, 9_000_000_000])
    load, mode, until = 0, None, 0

    def counted() -> int:
        with store.db.connection(mode="read") as conn:
            return conn.execute("SELECT COALESCE(SUM(wh), 0) FROM intervals").fetchone()[0]

    def show(i: int) -> None:
        ts, factor = T0 + 300 * i, others.get(mode[0]) if mode else None
        if factor is None:
            store.apply([st.Sample("m", ts, true, limit)], TZ)
            return
        number = Decimal(true) / (own if mode[1] == "word" else factor)
        text = f"{number:.{rnd.randint(1, 3) if mode[1] == 'word' else mode[1]}f}"
        store.apply([st.Sample("m", ts, None, limit, other_unit=mu.reading(text, factor, own))], TZ)

    for i in range(4 * 288):
        if i % 12 == 0:
            load = rnd.choice([0, 0, most // 50, most // 5, most])
        true += round(load * rnd.random())
        first = true if i == 0 else first  # the count begins with the first reading
        if i >= until and i > 0:
            mode = None if mode or rnd.random() < 0.9 else (rnd.choice(sorted(others)), rnd.choice(["word", 0, 1, 2, 3, 4, 6]))
            until = i + (rnd.choice([1, 1, 2, 12, 100, 400]) if mode else 1)
        show(i)
        if i % 36 == 0:
            assert counted() <= true - first, (i, mode)
    mode = None
    true += 10
    show(4 * 288)
    true += 10
    show(4 * 288 + 1)
    assert counted() == true - first, mode
