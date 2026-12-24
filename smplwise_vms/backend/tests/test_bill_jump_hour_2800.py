"""BILL-JUMP-REMOVE-2800 where a quarter of an hour is cut: by a turnover at an hour (TURNOVER-HOUR-AND-CARD-2800), and by a meter that stopped
reporting. The energy of the quarter is split by time between the two bills, and so are the jump that was counted in it, the question about it and
what is taken off. On the real store; the numbers are counted by hand."""
from __future__ import annotations

import datetime as dt
from decimal import Decimal

import pytest
from bill_ratio_story_2790 import E, account, draft, ok, tariffs
from test_energy_store import add_meter, feed, local, ts
from test_meters_ratio_2790 import app  # noqa: F401 - the fixture

from smplwise.services import account_span
from smplwise.services import energy_store as st
from smplwise.services.bill_readings import Jump

UTC = dt.timezone.utc
# METER-LEVEL-MEMORY-2800: a step above fifty times the limit is not counted at all. 100 kW allow 100 x 1/60 x 1.5 + 0.05 = 2.55 kWh in a minute, so up to
# 127.5 kWh a jump is on the bill; this one, with the 0.02 of its minute, is.
DAY, JUMP = dt.date(2026, 9, 15), 120_000


def points(first: dt.datetime, last: dt.datetime, near: dt.datetime) -> list[tuple[int, int]]:
    """1.2 kWh in every hour, read every hour, and every minute from an hour before `near`; 120 kWh that nobody used in the minute that begins at `near`."""
    a, b, n = ts(first), ts(last), ts(near)
    times = sorted({*range(a, b + 1, 3600), *range(n - 3600, min(b, n + 3600) + 1, 60)})
    return [(t, 1_000_000 + (t - a) // 3 + (JUMP if t > n else 0)) for t in times]


def before_issue(c, bill: dict) -> dict:
    return ok(c.get(f"{E}/bills/{bill['id']}/before-issue"))


def take_off(c, bill: dict, line: dict, amount: str) -> dict:
    return ok(c.post(f"{E}/bills/{bill['id']}/jumps", json={"row_version": bill["row_version"], "meter_id": line["meter"]["id"], "at": line["at"], "amount": amount, "reason": "wrong reading"}))


@pytest.mark.parametrize("minute,left,entered", [
    (0, ("420.00", "420.00"), ("564.00", "444.00")),    # the whole of the jump is after him
    (6, ("468.12", "420.12"), ("515.88", "443.88")),    # two fifths of the quarter are his: 48 of the 120
    (14, ("532.28", "420.28"), ("451.72", "443.72")),
    (15, ("540.30", "420.30"), ("443.70", "443.70")),
])
def test_a_jump_in_the_quarter_of_the_turnover_is_on_both_bills_and_leaves_both(app, minute, left, entered):  # noqa: F811
    c, db, settings = app
    mid, at = add_meter(db, "shared"), local(2026, 9, 15, 14, minute)
    feed(st.store_for(settings), mid, points(local(2026, 8, 31), local(2026, 10, 2), local(2026, 9, 15, 14)))
    tariff = tariffs(c)[0]
    old, new = account(c, "leaves", "[shared]", tariff), account(c, "enters", "[shared]", tariff)
    with db.connection() as conn:
        account_span.write(conn, "energy", old, account_span.Span(None, DAY, None, at.astimezone(UTC)))
        account_span.write(conn, "energy", new, account_span.Span(DAY, None, at.astimezone(UTC), None))
    for aid, days, (counted, real) in ((old, ("2026-09-01", "2026-09-15"), left), (new, ("2026-09-15", "2026-09-30"), entered)):
        d = draft(c, aid, *days)
        assert d["kwh"] == counted
        told = before_issue(c, d)["readings"]
        if counted == real:
            assert told == [] and d["waits_for"] is None
            continue
        [line] = told
        assert (d["waits_for"], line["take_off"], line["partly"]) == ("meter_reading", "120.00", minute in (6, 14))
        d = take_off(c, d, line, line["take_off"])
        assert (d["kwh"], d["waits_for"]) == (real, None)
        assert d["snapshot"]["meters"][0]["removed"][0]["kwh"] == str(Decimal(counted) - Decimal(real))


def test_a_jump_just_before_the_meter_stopped_leaves_the_next_bill_too(app):  # noqa: F811
    """The last report of September is at 14:06, and the rest of that quarter is counted in October."""
    c, db, settings = app
    mid, store = add_meter(db, "stops"), st.store_for(settings)
    every = points(local(2026, 8, 31), local(2026, 11, 1), local(2026, 9, 30, 14))
    silent, back = ts(local(2026, 9, 30, 14, 6)), ts(local(2026, 10, 1, 8))
    feed(store, mid, [p for p in every if p[0] <= silent])
    aid = account(c, "shop", "[stops]", tariffs(c)[0])
    d = draft(c, aid, "2026-09-01", "2026-09-30")
    [line] = before_issue(c, d)["readings"]
    assert (d["kwh"], line["take_off"], line["partly"]) == ("900.05", "120.00", True), "710 hours of 1.2 kWh, and two fifths of a quarter with 120.12"
    d = take_off(c, d, line, "120.00")
    assert d["kwh"] == "852.05"
    seen = before_issue(c, d)["revision"]
    d = ok(c.post(f"{E}/bills/{d['id']}/issue", json={"row_version": d["row_version"], "client_request_id": "0" * 32, "seen": seen}))
    feed(store, mid, [p for p in every if p[0] >= back])
    october = draft(c, aid, "2026-10-01", "2026-10-31")
    told = before_issue(c, october)
    assert (told["readings"], [(r["amount"], r["bill"]) for r in told["removed"]]) == ([], [("72.00", d["number"])])
    assert october["kwh"] == "905.88", "745 hours of October, and the 9.9 of September since 14:06"


def test_what_is_inside_a_bill_is_split_as_the_energy_is():
    """The parts of the two bills are the whole of it, wherever the time is cut, and a cut between two quarters is the time itself."""
    at = lambda minute, second=0: dt.datetime(2026, 9, 15, 11, minute, second, tzinfo=UTC)  # noqa: E731
    jump = Jump("x", ("x",), ((at(1), at(2), 900), (at(10), at(40), 3_000)))
    first, last = at(0), at(59)
    assert jump.inside(first, last) == jump.counted == 3_900
    assert (jump.inside(first, at(15)), jump.inside(at(15), at(30)), jump.inside(at(30), last)) == (1_400, 1_500, 1_000)
    assert (jump.inside(first, at(3)), jump.inside(at(3), at(15))) == (280, 1_120)
    assert jump.inside(at(16), at(20)) == 400 and jump.inside(at(20), at(16)) == 0
    for minute in range(1, 59, 7):
        assert jump.inside(first, at(minute, 13)) + jump.inside(at(minute, 13), last) == pytest.approx(Decimal(3_900), abs=Decimal("1e-20"))
    assert jump.goes_on(at(44)) and not jump.goes_on(at(45)) and jump.goes_on(first)
