"""The rows of the bills of 2.81 where they meet each other and METER-LEVEL-MEMORY-2800, which none of them had before (BILLS-TOGETHER-2810).

* A jump over the end of a bill, among false numbers, and the meter is back at its level after both bills were issued: no more of it can be taken off than the
  false numbers added too much. The correction that is foretold (BILL-JUMP-MIDNIGHT-2810) and the preview of putting one back say what the computation then does.
* A quiet meter at a turnover inside a day, and a jump in the hours that nobody pays for (TURNOVER-HOUR-REST-2810): what whoever entered takes off is not told as used."""
from __future__ import annotations

import logging

import pytest
from smplwise.services import before_issue
from smplwise.services import energy_billing as eb
from smplwise.services import water_billing as wb
from test_bill_jump_hour_turnover_2810 import _correct, _issue, _jump
from test_bill_removed_and_back_2800 import SECOND as SECOND_WHOLE
from test_bill_removed_and_back_2800 import FIRST, JUMP, NEVER, WHY, World, _over_the_end, energy_app, water_app, world  # noqa: F401 - fixtures
from test_customer_turnover_2780 import utc, w  # noqa: F401 - the world is a fixture
from test_turnover_hour_2800 import NOON
from test_turnover_hour_beside_2800 import FIRST as DAYS
from test_turnover_hour_beside_2800 import last_draft, told

SECOND = {"from": "2026-10-11", "to": "2026-10-14"}  # the hours 240 to 336
TWICE, MOST = 2 * JUMP, 2 * JUMP - 2


def _before_it_is_back(world: World) -> None:  # noqa: F811
    """False numbers from hour 225, and 40 hours of use too many between the readings of 239 and 241: 42 in two hours, 21 on each side of the end of the
    first bill. The meter is back at 350. By hand: 349 - 225 + 40 = 164 were counted and 350 - 224 = 126 measured, so 38 are too much and not 40.
    The first bill counts 224 + 14 + 21 = 259 hours, and the second 21 + 95 = 116."""
    world.false, world.jumps = [(225, 350, NEVER)], [240, 240]
    world.until(239)
    world.at = 240  # nothing was read then
    world.until(349)


def _also(world: World, bill: dict) -> list[tuple]:  # noqa: F811
    return [(x["bill"]["id"], x["needs"], x["change"], x["new_total"]) for x in world.said(bill)["also"]]


def test_the_correction_that_is_foretold_takes_off_no_more_than_still_stands(world):  # noqa: F811
    """The second bill was issued without its 20, and that stays (BILL-REMOVED-CHAIN-2820). So 38 - 20 = 18 are off here: 259 - 18 = 241, and 241 + 96 = 337 are
    the 350 that were used less the 13 hours after both bills."""
    _before_it_is_back(world)
    first = world.issue(world.draft(FIRST))
    second = world.draft(SECOND)
    assert (first[world.q], second[world.q]) == (world.text(259), world.text(116))
    second = world.issue(world.ok(world.off(second, TWICE)))
    assert second[world.q] == world.text(96)
    [(other, needs, change, _total)] = _also(world, first)
    assert (other, needs, change) == (second["id"], "this", "-" + world.text(TWICE / 2))
    world.until(504)
    [(other, needs, change, total)] = _also(world, first)
    assert (other, needs, change) == (second["id"], "this", "-" + world.text(MOST - JUMP)), "38 of the 40, and 20 of them are off the other bill"
    d = world.correct(first)
    [line] = [r for r in world.said(d)["readings"] if r["kind"] == "jump"]
    assert line["take_off"] == world.text(MOST)
    d = world.ok(world.off(d, MOST))
    assert (d[world.q], d["total"]) == (world.text(241), total), "exactly what was foretold"


def test_putting_a_jump_back_leaves_what_the_bill_before_still_takes_off(world):  # noqa: F811
    """The first bill was issued without its 20, and that stays (BILL-REMOVED-CHAIN-2820). 18 are off the second: 116 - 18 = 98, and 239 + 98 = 337."""
    _before_it_is_back(world)
    first, second = world.issue(world.draft(FIRST)), world.issue(world.draft(SECOND))
    second = world.issue(world.ok(world.off(world.correct(second), TWICE)))
    first = world.issue(world.ok(world.off(world.correct(first), TWICE)))
    assert (first[world.q], second[world.q]) == (world.text(239), world.text(96))
    world.until(504)
    d = world.correct(second)
    assert d[world.q] == world.text(98)
    [line] = [r for r in world.said(d)["removed"] if not r["bill"]]
    d = world.ok(world.c.post(f"{world.api}/bills/{d['id']}/jumps", json={"row_version": world.now(d)["row_version"], "meter_id": world.mid, "at": line["at"], "amount": None, "reason": WHY}))
    assert d[world.q] == world.text(98), "the first bill took it off too, and it stays off as far as it still stands"
    assert world.again(d)[world.q] == world.text(98)


def test_a_draft_goes_on_waiting_for_what_the_bill_before_took_twice(world, caplog):  # noqa: F811
    """The meters of the drafts that wait are read again by the automatic pass (BILL-SAME-DAYS-REST-2810), and what other bills took off counts there too."""
    world.issue(_over_the_end(world))
    world.until(504)
    second = world.draft(SECOND_WHOLE)
    assert second["waits_for"] == "meter_reading" and world.asked(second) == [("taken_twice", world.text(JUMP), None)]
    settings = world.c.app.state.settings
    kind, provider = (eb.KIND, eb.get_provider) if world.q == "kwh" else (wb.KIND, wb.provider_for)
    before_issue.settle(kind, world.db, lambda conn: provider(conn, settings), logging.getLogger("smplwise"))
    assert "could not be read again" not in caplog.text
    assert world.now(second)["waits_for"] == "meter_reading"


def test_a_false_jump_is_not_told_as_hours_that_nobody_pays_for(w):  # noqa: F811
    """Quiet from the 12th at 08:00, out at 14:00, and on the 13th at 09:00 it shows 25 kWh of 25 hours and 400 more. Six of the 25 hours are of whoever left:
    102 kWh with their part of the jump, and 6 once it was taken off as a false one."""
    a, b = utc(2026, 9, 12, 5), utc(2026, 9, 13, 6)
    meter = w.r.m["m5"]
    later = [(at, wh + (400_000 if at >= b else 0), reset) for at, wh, reset in meter.readings if not a < at < b]
    meter.readings = [r for r in later if r[0] <= a]
    w.save(accept=True, **NOON)
    last = _issue(w, last_draft(w))
    meter.readings, w.r.odd = later, [("m5", a, b, "jump", 425_000, 425_000, None, ((a, b, 425_000),))]
    first = w.draft(w.accounts(w.next_card())[0]["id"], DAYS)
    hours = lambda bill: [(x["amount"], (x["bill"] or {}).get("number"), x["change"]) for x in told(w, bill)["unbilled_hours"]]  # noqa: E731
    assert hours(first) == [("102.00", last["number"], "102.00")]
    whole = float(first["kwh"])
    [line] = told(w, first)["readings"]
    first = _jump(w, first, line["at"], "400.00")
    assert whole - float(first["kwh"]) == pytest.approx(304), "19 of the 25 hours"
    assert hours(first) == [("6.00", last["number"], "6.00")], "the change is with what this draft took off as well"
    first = _issue(w, first)
    # the correction of the last bill asks about its part of the jump, and adds the six hours
    d = _correct(w, last)
    assert float(d["kwh"]) - float(last["kwh"]) == pytest.approx(102)
    [line] = told(w, d)["readings"]
    assert line["take_off"] == "400.00"
    d = _jump(w, d, line["at"], line["take_off"])
    assert float(d["kwh"]) - float(last["kwh"]) == pytest.approx(6) and told(w, d)["also"] == []
