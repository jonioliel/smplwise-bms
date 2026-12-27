"""BILL-REMOVED-TWICE-2820: two jumps among the same false numbers, taken off two bills before the meter was back at its level.

Hours of use, by hand: the meter uses 1 an hour. It shows false numbers from hour 225 with a jump of 20 at 230 and one at 300, and is back at 350. So
349 - 225 + 40 = 164 were counted and 350 - 224 = 126 measured, and 38 of the 40 are too much. The first bill has the hours 0 to 240: 224 + 15 + 20 = 259. The
second has 240 to 336: 96 + 20 = 116. The hours 336 to 349 are 13 more, and the hour in which the meter is back adds nothing. 259 + 116 + 13 = 388, and less 38
that is the 350 that the meter measured. With both whole jumps off it was 348."""
from __future__ import annotations

import datetime as dt
import uuid
from decimal import Decimal
from types import SimpleNamespace

import pytest
from test_bill_removed_and_back_2800 import FIRST, JUMP, NEVER, WHY, World, energy_app, water_app, world  # noqa: F401 - fixtures

from smplwise.services import energy_billing as eb
from smplwise.services.bill_readings import Jump
from smplwise.services.bill_removed import Removal, settled

SECOND = {"from": "2026-10-11", "to": "2026-10-14"}  # the hours 240 to 336
REST = 13


def _two(world: World, account: str | None = None) -> tuple[dict, dict]:  # noqa: F811
    first, second = world.draft(FIRST, account), world.draft(SECOND, account)
    assert (first[world.q], second[world.q]) == (world.text(259), world.text(116))
    return first, second


def _false(world: World, jumps: tuple[int, ...] = (230, 300)) -> None:  # noqa: F811
    world.false, world.jumps = [(225, 350, NEVER)], list(jumps)


def _sum(world: World, *bills: dict) -> Decimal:  # noqa: F811
    return sum((Decimal(b[world.q]) for b in bills), Decimal(world.text(REST)))


@pytest.mark.parametrize("which", [0, 1], ids=["the first is issued", "the second is issued"])
@pytest.mark.parametrize("before", [True, False], ids=["before the meter is back", "after it"])
def test_the_draft_takes_off_what_the_issued_bill_left(world, which, before):  # noqa: F811
    _false(world)
    world.until(349)
    bills = _two(world)
    for b in bills:
        world.ok(world.off(b, JUMP))
    one, other = bills[which], bills[1 - which]
    if before:
        one = world.issue(one)
        world.until(504)
    else:
        world.until(504)
        one = world.issue(world.again(one))
    assert one[world.q] == world.text((239, 96)[which]), "it was the first to be issued: all of its jump"
    has = world.text((241, 98)[1 - which])
    r = world.c.post(f"{world.api}/bills/{other['id']}/issue", json={"row_version": world.now(other)["row_version"], "client_request_id": uuid.uuid4().hex})
    assert (r.status_code, r.json()["code"], world.now(other)[world.q]) == (409, "draft_stale", has), "also when nobody computed it again"
    other = world.again(other)
    assert (other[world.q], world.log(other)) == (has, [("jump_removed", world.text(JUMP), False), ("jump_removed", world.text(18), True)]), "told once"
    assert _sum(world, one, world.issue(other)) == Decimal(world.text(350)), "what the meter measured"


def test_a_correction_that_takes_off_more_than_the_bill_did(world):  # noqa: F811
    """10 were off the first bill and 20 off the second, both issued. The correction of the first one makes it 20, and then the meter is back: 18."""
    _false(world)
    world.until(349)
    first, second = _two(world)
    world.ok(world.off(first, 10))
    first = world.issue(first)
    world.ok(world.off(second, JUMP))
    second = world.issue(second)
    assert (first[world.q], second[world.q]) == (world.text(249), world.text(96))
    d = world.correct(first)
    [line] = world.said(d)["removed"]
    world.ok(world.c.post(f"{world.api}/bills/{d['id']}/jumps", json={"row_version": world.now(d)["row_version"], "meter_id": world.mid, "at": line["at"], "amount": None, "reason": WHY}))
    assert world.ok(world.off(d, JUMP))[world.q] == world.text(239)
    world.until(504)
    d = world.again(d)
    assert d[world.q] == world.text(241)
    assert _sum(world, world.issue(d), second) == Decimal(world.text(350))


def test_a_jump_that_both_bills_have_comes_first(world):  # noqa: F811
    """Nothing is read at 240, and 40 hours too many come between 239 and 241: 21 of the 42 in each bill. So 60 were added, and 58 are too much.
    224 + 14 + 21 = 259, and 21 + 95 + 20 = 136. The first bill took off its 20 of the 40. The second takes off the other 20, and 18 of its own jump: 98."""
    _false(world, (240, 240, 300))
    world.until(239)
    world.at = 240
    world.until(349)
    first, second = world.draft(FIRST), world.draft(SECOND)
    assert (first[world.q], second[world.q]) == (world.text(259), world.text(136))
    world.ok(world.off(first, 2 * JUMP))
    first = world.issue(first)
    second = world.again(second)
    assert second[world.q] == world.text(116)
    world.ok(world.off(second, JUMP))
    world.until(504)
    second = world.again(second)
    assert (first[world.q], second[world.q]) == (world.text(239), world.text(98))
    assert _sum(world, first, world.issue(second)) == Decimal(world.text(350))


def test_the_bills_of_a_neighbour_are_not_ours(world):  # noqa: F811
    """He shares the meter, and has both of his bills already, without the 40. Each of the two pays the whole meter, so ours are the same as without him."""
    _false(world)
    world.until(349)
    for b in _two(world, world.account("neighbour")):
        world.ok(world.off(b, JUMP))
        world.issue(b)
    first, second = _two(world)
    for b in (first, second):
        world.ok(world.off(b, JUMP))
    world.until(504)
    first = world.again(first)
    assert first[world.q] == world.text(239)
    first = world.issue(first)
    assert _sum(world, first, world.issue(world.again(second))) == Decimal(world.text(350))


@pytest.mark.parametrize("over,stays", [(1998, 1003), (1997, 997)], ids=["rounded", "a real difference"])
def test_what_a_bill_rounds_is_no_difference(over, stays):
    """1003 Wh are off a jump, and an issued bill took off 1.00 kWh of another one: that is rounded, by up to 5 Wh. 1998 - 1000 = 998 are left, 5 less than the
    1003, which stay. 1997 - 1000 = 997 are 6 less, and that is a difference."""
    at = dt.datetime(2026, 10, 1, tzinfo=dt.timezone.utc)
    hour = dt.timedelta(hours=1)
    back = SimpleNamespace(then=at - hour, at=at + 9 * hour, over=over, has=lambda x: at - hour <= x < at + 9 * hour)
    provider = SimpleNamespace(returns=lambda _mid, _since: [back])
    off = Removal("m", 1003, Jump("x", ("x",), ((at, at + hour, 1003),)))
    [now] = settled(eb.KIND, [off], provider, SimpleNamespace(took=lambda *_a: [Decimal(1000)]))
    assert now.amount == stays
