"""LATE-BILL-WORDS-2810: a later bill that is issued before an earlier draft, and what was already taken off that draft.

A meter showed the numbers of another one from hour 225, with a jump at 236, and was back at its own level at 243. The first bill has the hours 0 to 240 and the
second 240 to 480. By hand, in hours of use: 242 - 225 + 20 = 37 were counted and 243 - 224 = 19 measured, so 18 are too much, all of them in the first bill.
Somebody took them off its draft. The second bill has 239 whatever becomes of the first one: only what it says changes."""
from __future__ import annotations

import pytest
from test_bill_removed_and_back_2800 import FIRST, JUMP, NEVER, SECOND, World, energy_app, paper, water_app, world  # noqa: F401 - fixtures


def _early(world: World, taken: float) -> dict:  # noqa: F811
    """The draft of the first bill, with this much taken off before the meter was back."""
    world.false, world.jumps = [(225, 243, NEVER)], [236]
    world.until(241)
    first = world.draft()
    if taken:
        world.ok(world.off(first, taken))
    world.until(504)
    return first


def _lines(world: World, hours: float) -> list[tuple]:  # noqa: F811
    return [("overcounted", world.text(hours), None)] if hours else []


@pytest.mark.parametrize("taken,left", [(0, 18), (10, 8), (18, 0), (JUMP, 0)], ids=["nothing", "a part", "all", "more, before it was known"])
def test_what_the_draft_before_took_off_is_not_told_as_counted_too_much(world, taken, left):  # noqa: F811
    first = _early(world, taken)
    second = world.draft(SECOND)
    assert second[world.q] == world.text(239)
    assert (world.asked(second), world.asked(second, "small")) == (_lines(world, left), []), "and nothing is missing: the draft takes off no more than was too much"
    assert paper(second) == ["overcounted"] * bool(left)
    issued = world.issue(second)
    assert (issued[world.q], paper(issued)) == (world.text(239), ["overcounted"] * bool(left))
    assert world.again(first)[world.q] == world.text(224 + 15 + JUMP - min(taken, 18)), "and the first bill has what it had"


def test_when_it_is_put_back_or_the_draft_is_deleted_it_is_told_again(world):  # noqa: F811
    first = _early(world, 18)
    second = world.draft(SECOND)
    assert world.asked(second) == []
    [gone] = world.said(first)["removed"]
    world.ok(world.c.post(f"{world.api}/bills/{first['id']}/jumps", json={"row_version": world.now(first)["row_version"], "meter_id": world.mid, "at": gone["at"],
                                                                          "amount": None, "reason": "it was real"}))
    assert world.asked(second) == _lines(world, 18)
    world.ok(world.off(first, 18))
    assert world.asked(second) == []
    r = world.c.delete(f"{world.api}/bills/{first['id']}?row_version={world.now(first)['row_version']}")
    assert r.status_code == 204, r.text
    assert world.asked(second) == _lines(world, 18)


def test_a_correction_that_is_not_issued_yet_counts_once(world):  # noqa: F811
    """10 were taken off the first bill, and it was issued. Its correction begins with the same 10: 8 are still too much, and not less."""
    first = world.issue(world.again(_early(world, 10)))
    world.correct(first)
    assert world.asked(world.draft(SECOND)) == _lines(world, 8)


def test_a_neighbours_draft_says_nothing_of_a_bill_that_has_them(world):  # noqa: F811
    """Two accounts share the meter. One paid the 18, and the draft of the other is without them: the next bill of the first one still says it."""
    world.issue(world.again(_early(world, 0)))
    other = world.draft(FIRST, world.account("neighbour"))
    world.ok(world.off(other, 18))
    assert world.asked(world.draft(SECOND)) == _lines(world, 18)
