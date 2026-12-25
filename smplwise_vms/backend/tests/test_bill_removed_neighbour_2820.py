"""BILL-REMOVED-NEIGHBOUR-2820: what is left of false numbers, when more than one account has bills of the same meter.

Hours of use, by hand: the meter uses 1 an hour. The first bill has the hours 0 to 240, from October 1st. A neighbour who shares the meter pays the same hours a
second time, so what was taken off his bill is not off ours. Whoever had the meter before paid other hours, so what was taken off his bill is."""
from __future__ import annotations

import pytest
from test_bill_removed_and_back_2800 import FIRST, JUMP, NEVER, SECOND, World, energy_app, water_app, world  # noqa: F401 - fixtures

SHORT, THIRD = {"from": "2026-10-11", "to": "2026-10-14"}, {"from": "2026-10-15", "to": "2026-10-20"}  # the hours 240 to 336, and 336 to 480


def _told(world: World, hours: float) -> list[tuple]:  # noqa: F811
    return [("overcounted", world.text(hours), None)] if hours else []


def _off(world: World, hours: float, period: dict = FIRST, account: str | None = None, issue: bool = False) -> dict:  # noqa: F811
    bill = world.draft(period, account)
    if hours:
        bill = world.ok(world.off(bill, hours))
    return world.issue(bill) if issue else bill


@pytest.mark.parametrize("his,mine,left", [(10, 8, 10), (18, 0, 18), (0, 8, 10)], ids=["both", "only his", "only mine"])
def test_a_neighbours_issued_bill_is_not_beside_my_draft(world, his, mine, left):  # noqa: F811
    """False numbers from 225, a jump of 20 at 236, back at 243: 242 - 225 + 20 = 37 were counted and 243 - 224 = 19 measured, so 18 are too much."""
    world.false, world.jumps = [(225, 243, NEVER)], [236]
    world.until(241)
    _off(world, his, account=world.account("neighbour"), issue=True)
    first = _off(world, mine)
    world.until(504)
    second = world.draft(SECOND)
    assert (second[world.q], world.asked(second), world.asked(second, "small")) == (world.text(239), _told(world, left), [])
    assert world.again(first)[world.q] == world.text(224 + 15 + JUMP - mine)


@pytest.mark.parametrize("issued", [False, True], ids=["my draft", "my issued bill"])
def test_who_had_the_meter_before_is_beside_my_bills(world, issued):  # noqa: F811
    """False numbers from 225, 20 too many at 230 and at 300, back at 350: 164 were counted, 126 measured, 38 too much. Whoever left on the 10th took off 20, and I
    took 10 off my first bill: 8 are left for the next one to tell."""
    world.false, world.jumps = [(225, 350, NEVER)], [230, 300]
    world.until(349)
    _off(world, JUMP, issue=True)
    me = world.account("next", first_period_start="2026-10-11")
    _off(world, 10, SHORT, me, issue=issued)
    world.until(504)
    assert world.asked(world.draft(THIRD, me)) == _told(world, 8)


def test_what_he_took_off_stays_off_beside_my_bills(world):  # noqa: F811
    """The same 38, of jumps at 230 and at 340. He took off the first one. My first bill has none, and the next one 20 of the second: 18 of them stay.
    336 to 349 are 13 and the jump, and 350 to 480 are 130: 163, and 145 without the 18."""
    world.false, world.jumps = [(225, 350, NEVER)], [230, 340]
    world.until(349)
    _off(world, JUMP, issue=True)
    me = world.account("next", first_period_start="2026-10-11")
    _off(world, 0, SHORT, me, issue=True)
    third = _off(world, JUMP, THIRD, me)
    world.until(504)
    third = world.again(third)
    assert (third[world.q], world.asked(third)) == (world.text(145), [])


def test_the_bills_of_two_others_are_not_put_together(world):  # noqa: F811
    """Two others share the meter until the 10th, and I have it from the 11th. One paid his bill without 10 of the 18, and the draft of the other is without all of them."""
    world.false, world.jumps = [(225, 243, NEVER)], [236]
    world.until(241)
    _off(world, 10, issue=True)
    _off(world, 18, account=world.account("other"))
    me = world.account("next", first_period_start="2026-10-11")
    world.until(504)
    assert world.asked(world.draft(SECOND, me)) == _told(world, 8)
