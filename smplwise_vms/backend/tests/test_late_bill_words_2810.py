"""LATE-BILL-WORDS-2810: a later bill that is issued before an earlier draft, and what was already taken off that draft.

A meter showed the numbers of another one from hour 225, with a jump at 236, and was back at its own level at 243. The first bill has the hours 0 to 240 and the
second 240 to 480. By hand, in hours of use: 242 - 225 + 20 = 37 were counted and 243 - 224 = 19 measured, so 18 are too much, all of them in the first bill.
Somebody took them off its draft. The second bill has 239 whatever becomes of the first one: only what it says changes.

What was taken off is also the limit of what can still be taken off, so there it is an amount: the last two tests."""
from __future__ import annotations

from decimal import Decimal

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
    said = ["reading_false"] + ["overcounted"] * bool(left)  # it begins with a false number (METER-LEVEL-SPEED-2810)
    assert paper(second) == said
    issued = world.issue(second)
    assert (issued[world.q], paper(issued)) == (world.text(239), said)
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


SHORT, TWICE, MOST = {"from": "2026-10-11", "to": "2026-10-14"}, 2 * JUMP, 2 * JUMP - 2  # the hours 240 to 336


def _take_off(world: World, bill: dict) -> list[str]:  # noqa: F811
    return [r["take_off"] for r in world.said(bill)["readings"] if r["kind"] == "jump"]


@pytest.mark.parametrize("issued", [False, True], ids=["a draft", "issued"])
def test_a_jump_over_the_end_of_a_bill_can_be_taken_off_both(world, issued):  # noqa: F811
    """False numbers from 225, nothing read at 240, and 40 hours too many between 239 and 241: 21 of the 42 on each side. The meter is back at 350: 349 - 225 + 40 = 164
    were counted and 350 - 224 = 126 measured, so 38 are too much. One bill took off the 40, so 20 of its own. The other can take off the same 38: beside a draft
    19 of its own. Beside an issued bill, whose 20 stay as they are, 38 - 20 = 18 (BILL-REMOVED-CHAIN-2820): 259 - 18 = 241, and with the 96 of the issued one 337, which is
    the 350 that were used less the 13 after both. The first bill has 224 + 14 + 21 = 259 before that, and the second 21 + 95 = 116."""
    world.false, world.jumps = [(225, 350, NEVER)], [240, 240]
    world.until(239)
    world.at = 240
    world.until(349)
    first, second = world.draft(), world.draft(SHORT)
    assert (first[world.q], second[world.q]) == (world.text(259), world.text(116))
    one, other, has = (second, first, 259) if issued else (first, second, 116)
    world.ok(world.off(one, TWICE))
    if issued:
        world.issue(world.now(one))
    world.until(504)
    assert _take_off(world, other) == [world.text(MOST)]
    assert world.ok(world.off(other, MOST))[world.q] == world.text(has - (MOST - JUMP if issued else MOST / 2))
    if not issued:
        assert world.issue(world.now(other))[world.q] == world.text(97)
        assert world.again(one)[world.q] == world.text(240), "and the draft takes off 38 too, once it is computed again"


def test_two_jumps_share_what_was_too_much(world):  # noqa: F811
    """The same 38, of a jump at 230 and one at 300. 20 are off the draft of the first bill, so no more than 18 of the other jump: both whole ones would be 40."""
    world.false, world.jumps = [(225, 350, NEVER)], [230, 300]
    world.until(349)
    first, second = world.draft(), world.draft(SHORT)
    world.ok(world.off(first, JUMP))
    world.until(504)
    assert _take_off(world, second) == [world.text(18)]
    r = world.off(second, JUMP)
    assert (r.status_code, r.json()["code"], r.json()["details"]["most"]) == (422, "jump_amount", world.text(18))
    has = Decimal(second[world.q])
    assert has - Decimal(world.ok(world.off(second, 18))[world.q]) == Decimal(world.text(18))
    assert world.again(first)[world.q] == world.text(239), "nothing of the 20 comes back"
