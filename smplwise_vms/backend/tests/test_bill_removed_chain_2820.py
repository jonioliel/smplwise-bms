"""BILL-REMOVED-CHAIN-2820: false numbers of a meter that passed through several hands. Each hour is paid once by whoever had the meter then, so what is off the bills
of one after the other adds up, and what is off the bills of two who paid the same hours does not.

Everything is counted in hours of use, by hand: the meter uses 1 an hour (10 kWh, or 50 L). The bills have the hours 0 to 240, 240 to 288 and from 288 on.
The false numbers begin at 225 and the meter is back at 350, so 126 were measured meanwhile. A jump is 20."""
from __future__ import annotations

import datetime as dt
from decimal import Decimal

import pytest
from test_bill_removed_and_back_2800 import FIRST, JUMP, SECOND, World, energy_app, water_app, world  # noqa: F401 - fixtures
from test_bill_removed_taker_2810 import SHORT, A, B, _bill, _hand_over, _second_jump, _turned_over

from smplwise.services import account_span, customer_turnover

LAST = {"from": "2026-10-13", "to": "2026-10-20"}  # the hours 288 to 480


def _told(world: World, hours: float, account: str) -> None:  # noqa: F811
    assert world.asked(world.draft(LAST, account)) == [("overcounted", world.text(hours), None)]


def _show(world: World, still: int, *jumps: int) -> None:  # noqa: F811
    world.false, world.jumps = [(225, 350, still)], list(jumps)
    world.until(349)


def _from(world: World, account: str, day: dt.date) -> None:  # noqa: F811
    with world.db.connection() as conn:
        account_span.write(conn, {"kwh": "energy", "m3": "water"}[world.q], account, account_span.Span(day, None))


def test_two_who_paid_the_same_hours_before_me(world):  # noqa: F811
    """20 too many at 230 and at 300, still from 330: 330 - 225 + 40 = 145 counted, 19 too much. Two accounts counted this meter, each paid the first 240 hours without
    10 of the jump, and both passed on to me. Of what I pay 9 are too much: 10 are off those hours, and not 20."""
    _show(world, 330, 230, 300)
    other, me = world.account("the other one"), _hand_over(world, dt.date(2026, 10, 11))
    kind = {"kwh": "energy", "m3": "water"}[world.q]
    with world.db.connection() as conn:
        customer_turnover._keep(conn, {"id": "t0", "n": 0, "from": "c0", "to": "c1", "holding": "h0", "accounts": [
            {"m": kind, "id": world.aid, "new": me, "into": None}, {"m": kind, "id": other, "new": None, "into": {"id": me}}]})
    _bill(world, world.aid, A, 10)
    _bill(world, other, A, 10)
    world.until(504)
    assert _second_jump(world, world.draft(SHORT, me))["take_off"] == world.text(9)


@pytest.mark.parametrize("recorded", [1, 0], ids=["one turnover recorded", "none recorded"])
def test_three_one_after_the_other_and_not_every_turnover_recorded(world, recorded):  # noqa: F811
    """20 too many at 230, 260 and 300, still from 340: 340 - 225 + 60 = 175 counted, 49 too much. The first two took 20 off each. 9 are left for me, and not 29."""
    _show(world, 340, 230, 260, 300)
    second, me = _hand_over(world, dt.date(2026, 10, 11)), world.account("me")
    _from(world, me, dt.date(2026, 10, 13))
    if recorded:
        _turned_over(world, second, me)
    _bill(world, world.aid, A, JUMP)
    _bill(world, second, B, JUMP)
    world.until(504)
    _told(world, 9, me)


def test_a_neighbour_is_not_one_of_them(world):  # noqa: F811
    """The same 49. Whoever had the meter first took 20 off, and a neighbour who shares it all the time took 10 off his second bill. They paid the first hours both, so
    they did not come one after the other: 29 are left, and not 19."""
    _show(world, 340, 230, 260, 300)
    neighbour, me = world.account("neighbour"), world.account("me")
    _from(world, me, dt.date(2026, 10, 13))
    _bill(world, world.aid, A, JUMP)
    _bill(world, neighbour, A)
    _bill(world, neighbour, B, 10)
    world.until(504)
    _told(world, 29, me)


def test_who_had_the_meter_during_a_recorded_line_is_a_neighbour(world):  # noqa: F811
    """The same 49. The second one entered on the 11th and passed the meter on to me, and took nothing off. Somebody else took 20 off the hours that he paid: 49 are left."""
    _show(world, 340, 230, 260, 300)
    second, me = _hand_over(world, dt.date(2026, 10, 11)), world.account("me")
    _turned_over(world, second, me)
    _from(world, me, dt.date(2026, 10, 13))
    _bill(world, second, B)
    _bill(world, world.account("somebody else"), B, JUMP)
    world.until(504)
    _told(world, 49, me)


def test_who_left_and_came_back_is_counted_once(world):  # noqa: F811
    """The same 49. He took 20 off, somebody had the place for two days and took 20 off, and he went on with his own account: his next bill is told of 9."""
    _show(world, 340, 230, 260, 300)
    between = world.account("somebody else")
    _turned_over(world, world.aid, between, world.aid)
    _bill(world, world.aid, A, JUMP)
    _bill(world, between, B, JUMP)
    world.until(504)
    _told(world, 9, world.aid)


# ---------------------------------------------------------------- what was decided before the meter was back

def test_a_removal_from_before_the_meter_was_back_gives_way_to_who_left(world):  # noqa: F811
    """20 too many at 230 and at 300, still from 340: 29 too much. He who left took 20 off, and I 20 off 96 + 20 = 116 before the meter was back. Then 9 of mine stay."""
    _show(world, 340, 230, 300)
    me = _hand_over(world, dt.date(2026, 10, 11))
    _turned_over(world, world.aid, me)
    _bill(world, world.aid, A, JUMP)
    mine = _bill(world, me, SHORT, JUMP, issue=False)
    assert mine[world.q] == world.text(96)
    world.until(504)
    assert world.again(mine)[world.q] == world.text(107)


def _over_the_end(world: World) -> None:  # noqa: F811
    """Nothing is read at 240, and 40 too many come between 239 and 241, half in each bill, and 20 at 300. Still from 320: 320 - 225 + 60 = 155 counted, 29 too much."""
    world.false, world.jumps = [(225, 350, 320)], [240, 240, 300]
    world.until(239)
    world.at = 240
    world.until(349)


def test_a_jump_that_is_more_than_what_was_too_much(world):  # noqa: F811
    """The first bill has 224 + 14 + 21 = 259, and 239 without its half of the 40. The second has 21 + 79 + 20 = 120, and 130 after the meter is back: 250.
    9 of the 29 are left for it: 241, and together the 480 that were used. A half of the 29 is not what is left."""
    _over_the_end(world)
    first = world.issue(world.ok(world.off(world.draft(FIRST), 2 * JUMP)))
    second = world.draft(SECOND)
    second = world.ok(world.off(second, JUMP, _second_jump(world, second)["at"]))
    world.until(504)
    second = world.again(second)
    assert (first[world.q], second[world.q], world.asked(second)) == (world.text(239), world.text(241), [])
    assert Decimal(first[world.q]) + Decimal(world.issue(second)[world.q]) == Decimal(world.text(480))


def test_a_correction_of_the_first_bill_beside_the_second_one(world):  # noqa: F811
    """The same meter. The first bill was issued as it was, 259. Before the meter was back its correction took off the 40, and the second bill its own 20. Then all of
    these 20 stay, 250 - 20 = 230, and 9 of the 40 are left, a half of them in each bill: 259 - 4.5 = 254.5. The correction of the second one has the other half,
    225.5, and together they are the 480 that were used."""
    _over_the_end(world)
    first = world.issue(world.draft(FIRST))
    assert first[world.q] == world.text(259)
    second = world.draft(SECOND)
    second = world.ok(world.off(second, JUMP, _second_jump(world, second)["at"]))
    again = world.correct(first)
    again = world.ok(world.off(again, 2 * JUMP))
    world.until(504)
    second = world.issue(world.again(second))
    again = world.issue(world.again(again))
    assert (second[world.q], again[world.q]) == (world.text(230), world.text(254.5))
    last = world.issue(world.again(world.correct(second)))
    assert last[world.q] == world.text(225.5)
    assert Decimal(again[world.q]) + Decimal(last[world.q]) == Decimal(world.text(480))


def test_a_jump_over_the_midnight_of_the_turnover_that_both_took_off(world):  # noqa: F811
    """The same meter, and it passed on at that midnight. He took off his half. I took off mine and the other jump, 120 - 40 = 80, before the meter was back.
    9 of mine stay: 111."""
    _over_the_end(world)
    me = _hand_over(world, dt.date(2026, 10, 11))
    _turned_over(world, world.aid, me)
    world.issue(world.ok(world.off(world.draft(FIRST), 2 * JUMP)))
    mine = world.draft(SHORT, me)
    lines = sorted(r["at"] for r in world.said(mine)["readings"] if r["kind"] == "jump")
    assert len(lines) == 2
    for at, hours in zip(lines, (2 * JUMP, JUMP), strict=True):
        mine = world.ok(world.off(mine, hours, at))
    assert mine[world.q] == world.text(80)
    world.until(504)
    assert world.again(mine)[world.q] == world.text(111)
