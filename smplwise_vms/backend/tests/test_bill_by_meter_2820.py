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


def test_an_automatic_bill_with_such_a_meter_waits(w):  # noqa: F811
    a = _one(w, false(4_000), formula=BOTH)
    assert _auto(w, a["id"]).issued == 0
    held = _bill(w, a["id"])
    assert (held["state"], held["waits_for"]) == ("draft", "meter_reading")
    assert _issue(w, held, _days(w, held)["revision"], reason=WHY).json()["state"] == "issued"


@pytest.mark.parametrize(("ml", "waits"), [(1_331_000, True), (110_000, True), (100_000, False)])
def test_water_from_a_hundred_litres(ml, waits):
    """A meter of 3 m3 among 200."""
    start, end = dt.datetime(2026, 12, 1, tzinfo=dt.timezone.utc), dt.datetime(2027, 1, 1, tzinfo=dt.timezone.utc)
    at = lambda t: {"kind": "measured", "at": bill_readings.iso(t)}  # noqa: E731
    provider = SimpleNamespace(steps=lambda m, _a, _b: [MeterEvent(start + dt.timedelta(days=9), "overcounted", ml)] if m == "small" else [])
    snapshot = {"period": {"start_utc": bill_readings.iso(start), "end_utc": bill_readings.iso(end), "timezone": "Asia/Jerusalem"}, "totals": {"m3": "203.000"},
                "meters": [{"meter_id": m, "name": m, "coefficient": "1", "consumption_m3": used, "start": at(start), "end": at(end)} for m, used in (("large", "200.000"), ("small", "3.000"))]}
    said = bill_readings.read(SimpleNamespace(quantity="m3"), provider, snapshot)
    assert ([r["meter"]["id"] for r in said.odd], [Decimal(r["amount"]) for r in said.odd or said.small]) == (["small"] * waits, [Decimal(ml) / 1_000_000])
