"""METER-REPLAY-2820 with METER-CATCH-UP-HOLD-2820: a bill is read by the rules of this version, and when that asks nothing, by those of 2.81.0 too. What the site chose about a
meter that caught up holds for both. Invented meters only."""
from __future__ import annotations

import datetime as dt
from collections.abc import Callable
from pathlib import Path
from types import SimpleNamespace
from typing import Any
from zoneinfo import ZoneInfo

import pytest

from smplwise.services import bill_readings, energy_counter as ec, energy_provider as ep, water_meters as wm
from smplwise.services.energy_billing_provider import MeterEvent, Stood
from smplwise.services.energy_store import EnergyStore, Sample

START, END = dt.datetime(2026, 12, 1, tzinfo=dt.timezone.utc), dt.datetime(2026, 12, 11, tzinfo=dt.timezone.utc)
at = lambda hours: START + dt.timedelta(hours=hours)  # noqa: E731
media = pytest.mark.parametrize("quantity", ["kwh", "m3"])


def bill(quantity: str, provider: object, used: str, **choice: object) -> bill_readings.Readings:
    ends = {k: {"kind": "measured", "at": bill_readings.iso(v)} for k, v in (("start", START), ("end", END))}
    return bill_readings.read(SimpleNamespace(quantity=quantity), provider, {
        "period": {"start_utc": bill_readings.iso(START), "end_utc": bill_readings.iso(END), "timezone": "Asia/Jerusalem"}, "totals": {quantity: used},
        "meters": [{"meter_id": "m", "name": "m", "coefficient": "1", f"consumption_{quantity}": used, **ends}]}, **choice)


class Meter:
    """A unit an hour, 5 at most, read every five minutes. Two hours without readings before 102:00, and then `old`: what comes at 102:00 and after it, (minute, hours after 100:00)."""
    segments = None

    def __init__(self, quantity: str, folder: Path, own: Callable[[int], float], old: list[tuple[int, float]]) -> None:
        unit, profile, self.a_second = (1_000, ec.ENERGY, 5_000 / 3600) if quantity == "kwh" else (100_000, wm.WATER_PROFILE, 500_000 / 3600)
        shows = {m: own(m) for m in range(-26 * 60, 244 * 60, 5) if not 100 * 60 < m <= 102 * 60 + old[-1][0]}
        shows |= {102 * 60 + m: own(100 * 60) + hours for m, hours in old}
        self.store, first = EnergyStore(folder / "m.db", profile), int(START.timestamp())
        rows = [Sample("m", first + 60 * m, round((500 + v) * unit), self.a_second * 3.6) for m, v in sorted(shows.items())]
        for k in range(0, len(rows), 200):
            self.store.apply(rows[k:k + 200], ZoneInfo("Asia/Jerusalem"))

    def steps(self, mid: str, a: dt.datetime, b: dt.datetime) -> list:
        return ep.odd_events(self.store, mid, int(a.timestamp()), int(b.timestamp()), self.a_second)

    def returns(self, mid: str, since: dt.datetime) -> list:
        return ep.backs(self.store, mid, int(since.timestamp()))

    def as_2810(self, mid: str, a: dt.datetime, b: dt.datetime) -> Any:
        return ep.as_2810(self, mid, a, b, self.a_second)


RESTED = [(0, 2), (5, 0), (10, 0.25), *((m, 0.5) for m in range(15, 100, 5)), (100, 2 + 100 / 60)]  # they stop where the meter rested: for 2.81.0 it fell


@media
def test_a_jump_in_a_bill_that_2810_is_asked_about(quantity, tmp_path):
    """A jump of an hour's use, and two days later the old readings of two hours: less than a hundredth of the bill, so the rules of this version ask nothing. To tell of
    the jump, what 2.81.0 made of the readings needs the quarter hours of the meter as well."""
    meter = Meter(quantity, tmp_path, lambda m: m / 60 + (1 if m >= 50 * 60 else 0), RESTED)
    assert "jump" in [s.kind for s in meter.as_2810("m", START, END).steps("m", START, END)], "the case is what it is meant to be"
    said = bill(quantity, meter, "400.000" if quantity == "kwh" else "40.000")
    assert [r["kind"] for r in said.odd] == ["old_numbers"]
    assert "jump" in [r["kind"] for r in said.small]


@media
@pytest.mark.parametrize("hold", [False, True])
def test_old_numbers_and_an_ordinary_completion_in_one_bill(quantity, hold, tmp_path):
    """The number stood still for two days and then had all of their use. Alone, that goes. Here a person was asked about the old numbers in 2.81.0, so the bill waits,
    whatever the site chose about the days."""
    meter = Meter(quantity, tmp_path, lambda m: 140 if 140 * 60 <= m < 188 * 60 else m / 60, RESTED)
    said = bill(quantity, meter, "240.000" if quantity == "kwh" else "24.000", hold_catch_up=hold)
    assert {r["kind"]: "stood" in r for r in said.odd} == {"old_numbers": False, "jump": True}


def completion(hours: float) -> MeterEvent:
    return MeterEvent(at(hours), "jump", 50_000, 50_000, stood=Stood(at(hours - 48), at(hours), 48_000, True))


nothing = lambda _m, _since: []  # noqa: E731


def provider(now: list[MeterEvent], then: list[MeterEvent]) -> SimpleNamespace:
    return SimpleNamespace(steps=lambda _m, _a, _b: now, returns=nothing, as_2810=lambda _m, _a, _b: SimpleNamespace(steps=lambda _m, _a, _b: then, returns=nothing))


@media
def test_only_what_this_version_calls_a_completion_goes_alone(quantity):
    """The owner chose that days which were really used go alone. A jump that only the rules of 2.81.0 see is not one of them: the bill waited, and it waits."""
    said = bill(quantity, provider([], [completion(100)]), "200000.000" if quantity == "kwh" else "200.000")
    assert said.odd == [], "far below a hundredth"
    said = bill(quantity, provider([], [completion(100)]), "200.000" if quantity == "kwh" else "0.200")
    assert [(r["kind"], "stood" in r) for r in said.odd] == [("old_numbers", False)]


@media
def test_a_completion_that_both_see_goes_alone_unless_the_site_chose_otherwise(quantity):
    both, used = provider([completion(100)], [completion(100)]), "200.000" if quantity == "kwh" else "0.200"
    said = bill(quantity, both, used)
    assert (said.odd, [(r["kind"], "stood" in r) for r in said.small]) == ([], [("jump", True)])
    assert [(r["kind"], "stood" in r) for r in bill(quantity, both, used, hold_catch_up=True).odd] == [("jump", True)]
