"""METER-REPLAY-2820 (docs/changes/METER-REPLAY-2820.md, "Each meter for itself"): a bill of several meters waits for a person when one of them showed false numbers and may
have counted more than a hundredth of its own use wrong. In 2.81 such a bill says that the counter fell, and waits; here it knows how much was counted twice, and a small meter
among large ones must not be sent because of that. A meter that only jumped is judged by the whole bill, as before: most jumps are real.

The bill of September: 776.20 kWh of the main panel and 100 of the lobby. A hundredth of all of it is 8.76 kWh, and of the lobby alone 1. Invented meters only."""
from __future__ import annotations

import datetime as dt
from decimal import Decimal
from types import SimpleNamespace

import pytest

from energy_billing_world import utc
from smplwise.services import bill_readings
from smplwise.services.energy_billing_provider import MeterEvent
from test_bill_jump_hold_2800 import WHY, _auto, _bill, _jump, _one
from test_bill_same_days_2800 import MAIN, _days, _draft, _issue
from test_energy_billing_api import w  # noqa: F401 - the fixture

LOBBY = "[מזגן לובי]"
BOTH = f"{MAIN} + {LOBBY}"


def false(wh: int, kind: str = "overcounted", meter: str = "m2") -> tuple:
    return (meter, utc(2026, 9, 10, 8), utc(2026, 9, 10, 9), kind, wh)


@pytest.mark.parametrize(("step", "formula", "waits"), [
    (false(4_000), BOTH, True),                    # 4 of 100 kWh, and less than a hundredth of the bill
    (_jump(4_000, 4_000, meter="m2"), BOTH, False),
    (_jump(4_000, 0, meter="m2"), BOTH, False),    # a load that is ordinary for this meter
    (false(1_100), BOTH, True),
    (false(1_000), BOTH, False),                   # one kWh is worth no question
    (false(4_000, "maybe_reset"), BOTH, True),     # 4 may be missing
    (false(4_000, "uncounted"), BOTH, False),
    (false(4_000, meter="m1"), BOTH, False),       # 4 of 776
    (false(4_000), f"{MAIN} + {LOBBY} * 0.1", False),  # a tenth of the lobby: 0.4 kWh of this bill
    (false(4_000), f"{MAIN} + {LOBBY} * 0.5", True),
], ids=["false numbers", "a jump", "an ordinary jump", "just enough", "one kWh", "what may be missing", "not counted", "the large meter", "a tenth of the meter", "half of the meter"])
def test_each_meter_is_judged_by_its_own_use(w, step, formula, waits):  # noqa: F811
    a = _one(w, step, formula=formula)
    d = _draft(w, a["id"])
    seen = _days(w, d)
    assert (bool(seen["readings"]), bool(seen["small"]), seen["reason_required"]) == (waits, not waits, waits)
    assert _issue(w, d).status_code == (409 if waits else 200)


def test_only_the_meter_in_question_is_asked_about(w):  # noqa: F811
    a = _one(w, false(4_000), false(2_000, meter="m1"), formula=BOTH)
    seen = _days(w, _draft(w, a["id"]))
    assert ([(r["meter"]["id"], r["amount"]) for r in seen["readings"]], [(r["meter"]["id"], r["amount"]) for r in seen["small"]]) == ([("m2", "4.00")], [("m1", "2.00")])


def test_a_jump_beside_false_numbers_waits_with_them(w):  # noqa: F811
    """0.6 and 0.9 kWh: neither is enough alone."""
    a = _one(w, false(600), _jump(900, 900, meter="m2"), formula=BOTH)
    seen = _days(w, _draft(w, a["id"]))
    assert (sorted((r["kind"], r["amount"]) for r in seen["readings"]), seen["small"]) == ([("jump", "0.90"), ("overcounted", "0.60")], [])


def test_a_jump_that_was_not_counted_is_only_told_beside_what_waits(w):  # noqa: F811
    a = _one(w, false(4_000), false(3_000, "uncounted"), formula=BOTH)
    seen = _days(w, _draft(w, a["id"]))
    assert ([(r["kind"], r["amount"]) for r in seen["readings"]], [(r["kind"], r["amount"]) for r in seen["small"]]) == ([("overcounted", "4.00")], [("uncounted", "3.00")])


@pytest.mark.parametrize(("beyond", "waits"), [(0, False), (5_000, False), (60_000, True)], ids=["an ordinary load", "a little faster", "much faster"])
def test_a_jump_to_the_first_reading_after_the_bill_is_judged_as_any_jump(w, beyond, waits):  # noqa: F811
    """The meter is read once an hour, at half past, and 60 kWh came between the last reading of September and the first one of October. Not false numbers: the pace
    of the meter and the hundredth of the bill decide, as in 2.81."""
    before, after = utc(2026, 9, 30, 20, 30), utc(2026, 9, 30, 21, 30)
    a = _one(w, ("m1", before, after, "jump", 60_000, beyond, None, ((before, after, beyond),) if beyond else ()))
    seen = _days(w, _draft(w, a["id"]))
    assert (bool(seen["readings"]), bool(seen["small"])) == (waits, not waits)


AFTER = (utc(2026, 9, 30, 20, 30), utc(2026, 9, 30, 21, 30))  # the last reading of September, and the first one of October


@pytest.mark.parametrize("kind", ["overcounted", "maybe_reset", "uncounted", "jump"])
@pytest.mark.parametrize(("formula", "waits"), [(f"{LOBBY} * 0.5", True), (f"{MAIN} + {LOBBY} * 0.5", False)], ids=["a small bill", "a large bill"])
def test_what_is_known_only_after_a_small_bill_is_judged_by_that_bill(w, kind, formula, waits):  # noqa: F811
    """0.9 kWh, which is worth no question by itself, is more than a hundredth of a bill of 50 kWh, and such a bill waited in 2.81 too."""
    a = _one(w, ("m2", *AFTER, kind, 1_800, *((1_800, None, ((*AFTER, 1_800),)) if kind == "jump" else ())), formula=formula)
    seen = _days(w, _draft(w, a["id"]))
    assert (bool(seen["readings"]), bool(seen["small"])) == (waits, not waits)


def test_an_automatic_bill_with_such_a_meter_waits(w):  # noqa: F811
    a = _one(w, false(4_000), formula=BOTH)
    assert _auto(w, a["id"]).issued == 0
    held = _bill(w, a["id"])
    assert (held["state"], held["waits_for"]) == ("draft", "meter_reading")
    assert _issue(w, held, _days(w, held)["revision"], reason=WHY).json()["state"] == "issued"


def _water(kind: str, ml: int | None, climb: tuple[str, int] | None = None) -> bill_readings.Readings:
    """What is said of a bill of December: a meter of 3 m3 that showed this among 200 m3 of another one."""
    start, end = dt.datetime(2026, 12, 1, tzinfo=dt.timezone.utc), dt.datetime(2027, 1, 1, tzinfo=dt.timezone.utc)
    at = lambda t: {"kind": "measured", "at": bill_readings.iso(t)}  # noqa: E731
    provider = SimpleNamespace(steps=lambda m, _a, _b: [MeterEvent(start + dt.timedelta(days=9), kind, ml)] if m == "small" else [],
                               climbs=lambda m, _a, _b: [MeterEvent(start + dt.timedelta(days=9, hours=5), *climb)] if m == "small" and climb else [])
    snapshot = {"period": {"start_utc": bill_readings.iso(start), "end_utc": bill_readings.iso(end), "timezone": "Asia/Jerusalem"}, "totals": {"m3": "203.000"},
                "meters": [{"meter_id": m, "name": m, "coefficient": "1", "consumption_m3": used, "start": at(start), "end": at(end)} for m, used in (("large", "200.000"), ("small", "3.000"))]}
    return bill_readings.read(SimpleNamespace(quantity="m3"), provider, snapshot)


@pytest.mark.parametrize(("ml", "waits"), [(1_331_000, True), (110_000, True), (100_000, False)])
def test_water_from_a_hundred_litres(ml, waits):
    said = _water("overcounted", ml)
    assert ([r["meter"]["id"] for r in said.odd], [Decimal(r["amount"]) for r in said.odd or said.small]) == (["small"] * waits, [Decimal(ml) / 1_000_000])


@pytest.mark.parametrize(("ml", "waits"), [(None, True), (3_000_000, True), (1_000_000, False), (0, False)],
                         ids=["the counter fell, in 2.81", "counted twice in 2.81", "a little of it", "the bill begins among them"])
def test_old_numbers_wait_where_2810_waited_and_never_have_an_amount(ml, waits):
    """Nothing of them was counted, so no amount is said; what 2.81 counted twice is what the bill is judged by."""
    said = _water("old_numbers", ml)
    lines = [(r["kind"], r["amount"]) for r in (said.odd if waits else said.small)]
    assert (bool(said.odd), bool(said.small), lines) == (waits, not waits, [("old_numbers", None)])


@pytest.mark.parametrize(("ml", "waits"), [(30_000_000, True), (1_000_000, False)])
def test_a_rise_of_old_numbers_holds_an_automatic_bill_and_is_told_with_them(ml, waits):
    """2.81 said of it that the meter rose beside a fall (WATER-CLIMB-WARN-2810). It was not counted: one line, without an amount."""
    said = _water("old_numbers", 0, climb=("old_climb", ml))
    assert (said.odd, [(r["kind"], r["amount"], r["count"]) for r in said.small], said.doubtful) == ([], [("old_numbers", None, 2)], waits)
