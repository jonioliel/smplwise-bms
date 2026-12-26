"""BILL-PUT-BACK-LIMIT-2830: two jumps among the same false numbers were taken off a draft. When the meter was back, one of them gave way to the other. When a
person puts the other one back, what gave way to it is taken off again, up to what is still too much. Until now it stayed on the bill, and the customer paid it.

Everything is counted in hours of use, by hand: the meter uses 1 an hour (10 kWh, or 50 L). False numbers from 225, 40 hours too many between the readings of 239 and
241, a half of them in each bill, and 20 at 300. The meter is back at 350, so 126 were measured meanwhile. It passed on at the midnight between the two bills: whoever left had
his half of the 40 off, 239."""
from __future__ import annotations

import datetime as dt

import pytest
from test_bill_removed_and_back_2800 import FIRST, JUMP, WHY, World, energy_app, water_app, world  # noqa: F401 - fixtures
from test_bill_removed_taker_2810 import SHORT, _hand_over, _turned_over

OVER, OWN = 2 * JUMP, JUMP  # the jump over the midnight, and the one at 300


def _start(world: World, still: int) -> tuple[dict, str, str]:  # noqa: F811
    """The draft of whoever entered, before the meter is back, and when its two jumps were. `still`: from then on the false number stands still."""
    world.false, world.jumps = [(225, 350, still)], [240, 240, 300]
    world.until(239)
    world.at = 240  # nothing was read then
    world.until(349)
    me = _hand_over(world, dt.date(2026, 10, 11))
    _turned_over(world, world.aid, me)
    assert world.issue(world.ok(world.off(world.draft(FIRST), OVER)))[world.q] == world.text(239)
    mine = world.draft(SHORT, me)
    midnight, own = sorted(r["at"] for r in world.said(mine)["readings"] if r["kind"] == "jump")
    return mine, midnight, own


def _put_back(world: World, bill: dict, at: str) -> dict:  # noqa: F811
    return world.ok(world.c.post(f"{world.api}/bills/{bill['id']}/jumps", json={"row_version": world.now(bill)["row_version"], "meter_id": world.mid, "at": at, "amount": None, "reason": WHY}))


def _both(world: World, still: int) -> tuple[dict, str, str]:  # noqa: F811
    """Both are off, and then the meter is back."""
    mine, midnight, own = _start(world, still)
    for at, hours in ((midnight, OVER), (own, OWN)):
        mine = world.ok(world.off(mine, hours, at))
    world.until(504)
    return world.again(mine), midnight, own


def test_what_gave_way_altogether_is_taken_off_again(world):  # noqa: F811
    """Still from 320: 320 - 225 + 60 = 155 counted, 29 too much, and 20 of them are off the first bill. The draft has 21 + 79 + 20 = 120. The 9 that are left are taken
    off the jump over the midnight: 111, and nothing is left for the other one. When the first is put back they are taken off the other: 111 again, and not 120."""
    mine, midnight, own = _both(world, 320)
    assert mine[world.q] == world.text(111)
    mine = _put_back(world, mine, midnight)
    assert mine[world.q] == world.text(111)
    assert world.log(mine)[-2:] == [("jump_restored", world.text(18), False), ("jump_removed", world.text(9), True)]
    told = len(world.log(mine))
    assert (world.again(mine)[world.q], len(world.log(mine))) == (world.text(111), told), "the next computation says the same, and tells it once"
    assert world.issue(mine)[world.q] == world.text(111)


def test_a_part_that_gave_way_is_taken_off_again(world):  # noqa: F811
    """Still from 340: 340 - 225 + 60 = 175 counted, 49 too much. The draft has 21 + 95 + 20 = 136. 20 are off the first bill, 20 are the half here, and 9 stay of the other
    jump: 107. When the half here is put back, 29 are left, so all the 20 of the other one: 116, and not 127."""
    mine, midnight, own = _both(world, 340)
    assert mine[world.q] == world.text(107)
    mine = _put_back(world, mine, midnight)
    assert mine[world.q] == world.text(116)
    assert world.again(mine)[world.q] == world.text(116)


def test_then_the_other_one_is_put_back_too(world):  # noqa: F811
    """A person puts back both, so nothing is off: the 120 of the first case. And the first one again is no reason to take off what he put back."""
    mine, midnight, own = _both(world, 320)
    mine = _put_back(world, _put_back(world, mine, midnight), own)
    assert mine[world.q] == world.text(120)
    assert world.again(mine)[world.q] == world.text(120)


def test_what_a_person_put_back_before_stays_so(world):  # noqa: F811
    """The jump at 300 was put back before the meter was back. The one over the midnight is put back later, and 120 is what is left."""
    mine, midnight, own = _start(world, 320)
    for at, hours in ((midnight, OVER), (own, OWN)):
        mine = world.ok(world.off(mine, hours, at))
    _put_back(world, mine, own)
    world.until(504)
    mine = world.again(mine)
    assert mine[world.q] == world.text(111)
    assert _put_back(world, mine, midnight)[world.q] == world.text(120)


def test_the_preview_says_what_will_be(world):  # noqa: F811
    mine, midnight, _own = _both(world, 320)
    log = world.log(mine)
    r = world.ok(world.c.post(f"{world.api}/bills/{mine['id']}/jumps/preview", json={"row_version": mine["row_version"], "meter_id": world.mid, "at": midnight, "amount": None}))
    assert r["amount"] == world.text(111)
    assert (world.now(mine)[world.q], world.log(mine)) == (world.text(111), log), "nothing was written"


@pytest.mark.parametrize("still,stays", [(320, 120), (340, 127)], ids=["altogether", "a part"])
def test_without_the_readings_what_was_decided_stays(world, still, stays):  # noqa: F811
    """Nobody can see any more that the meter was back, so nobody can tell how much was too much."""
    mine, midnight, _own = _both(world, still)
    world.store.prune(raw_before=world.start + 500 * 3600, intervals_before=0, daily_before=dt.date(2000, 1, 1))
    assert _put_back(world, mine, midnight)[world.q] == world.text(stays)
