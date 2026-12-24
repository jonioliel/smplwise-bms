"""BILLS-TOGETHER-2810: a meter fell silent in the middle of a quarter of an hour, and its customer left while it was. Every number is counted by hand.

The meter counts 1 kWh an hour until 14:00 of the day, so 350 since the first of the month, and 3 an hour from then on: 0.250 by 14:05, its last reading. The
last bill ends there and takes 5 of the 15 minutes of the quarter hour that has only these 0.250: 0.083. By the hour of the turnover, 18:15, the meter had
counted 12.750 since 14:00, or 15.750, so 12.667 or 15.667 are on no bill. That is what whoever issues the first bill of who entered has to be told, and what a
correction of the last bill adds."""
from __future__ import annotations

import datetime as dt
import uuid
from decimal import Decimal

import pytest
from test_bill_hours_2800 import World
from test_energy_store import env, feed, local  # noqa: F401 - the fixture
from test_ratio_same_day_2810 import E, _z, ok
from test_turnover_ratio_same_day_2810 import issue, last_bill

HOUR = dt.timedelta(hours=1)
SILENT, DAY = local(2026, 9, 15, 14, 5), dt.date(2026, 9, 15)


def _story(env, at: dt.datetime, points: list, then: int) -> tuple[World, dict, dict]:  # noqa: F811
    """The last bill, issued while the meter was silent, and the first one after it came back. `then`: what it showed at 18:15, 24 of them from the day before the month."""
    w, back = World(env, until=local(2026, 9, 15, 14)), local(2026, 9, 15, 18, 15)
    feed(w.store, w.mid, [(SILENT, 374_250)])
    w.hand_over(at)
    last = issue(w, last_bill(w, w.old))
    assert last["kwh"] == "350.08"
    feed(w.store, w.mid, [*points, (back, then)] + [(back + HOUR * h, then + 1_000 * h) for h in range(1, 380)])
    return w, last, last_bill(w, w.new, "2026-09-15", "2026-09-30")


def _corrected(w: World, bill: dict) -> dict:
    return ok(w.c.post(f"{E}/bills/{bill['id']}/correct", json={"client_request_id": uuid.uuid4().hex}), 201)


def _told(w: World, bill: dict) -> list[dict]:
    return ok(w.c.get(f"{E}/bills/{bill['id']}/before-issue"))["unbilled_hours"]


@pytest.mark.parametrize("points, then, missing", [
    ([], 386_750, "12.67"),
    ([(local(2026, 9, 15, 14, 10), 377_500)], 389_750, "15.67"),
], ids=["a steady load", "3 kWh more after the last reading"])
def test_what_is_on_no_bill_is_what_the_correction_adds(env, points, then, missing):  # noqa: F811
    at = local(2026, 9, 15, 18, 15)
    w, last, first = _story(env, at, points, then)
    [told] = _told(w, first)
    assert (told["from"], told["to"]) == (_z(SILENT), _z(at))
    fixed = _corrected(w, last)
    assert fixed["kwh"] == f"{(then - 24_000) / 1000:.2f}"
    assert told["amount"] == missing == str(Decimal(fixed["kwh"]) - Decimal(last["kwh"]))


@pytest.mark.parametrize("points, then, missing", [
    ([], 386_750, "0.17"),  # the quarter hour has 0.750 in the end, and a third of it is 0.250
    ([(local(2026, 9, 15, 14, 10), 377_500)], 389_750, "1.17"),  # 3.750, and 1.250
], ids=["a steady load", "3 kWh more after the last reading"])
def test_a_customer_who_left_at_the_minute_of_the_last_reading(env, points, then, missing):  # noqa: F811
    """No hour is missing then, and until now nothing was said. The two bills had less than the meter counted."""
    w, last, first = _story(env, SILENT, points, then)
    [told] = _told(w, first)
    assert (told["from"], told["to"]) == (_z(local(2026, 9, 15, 14)), _z(SILENT))
    fixed = _corrected(w, last)
    assert told["amount"] == missing == str(Decimal(fixed["kwh"]) - Decimal(last["kwh"]))
    counted = Decimal(first["snapshot"]["meters"][0]["end"]["reading_kwh"]) - 24
    assert Decimal(fixed["kwh"]) + Decimal(first["kwh"]) == counted, "together all that the meter counted since the first of the month"


def test_a_meter_that_goes_on_reporting_is_not_told(env):  # noqa: F811
    """The quarter hour was full when the last bill was issued: nothing came into it later."""
    w = World(env)
    w.hand_over(SILENT)
    issue(w, last_bill(w, w.old))
    assert _told(w, last_bill(w, w.new, "2026-09-15", "2026-09-30")) == []
