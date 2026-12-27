"""BILL-REMOVED-TAKER-2810: false numbers of a meter over a turnover. Whoever left had a jump among them taken off his last bill, and it was read only after the
turnover. The meter is back at its level later, so what is still too much is known: it is without what is off the last bill already. Until now that was not counted when
the jump was read after the turnover, and too much could be taken off the first bill of whoever entered. That is lost to the building.

Everything is counted in hours of use, by hand: the meter uses 1 an hour (10 kWh, or 50 L)."""
from __future__ import annotations

import datetime as dt
from decimal import Decimal

import pytest
from test_bill_removed_and_back_2800 import FIRST, JUMP, TZ, World, energy_app, water_app, world  # noqa: F401 - fixtures
from test_customer_turnover_2780 import w  # noqa: F401 - a fixture
from test_turnover_hour_2800 import NOON

from smplwise.services import account_span, customer_turnover
from smplwise.services import energy_store as st

SHORT, REST = {"from": "2026-10-11", "to": "2026-10-14"}, {"from": "2026-10-15", "to": "2026-10-20"}  # the hours 240 to 336, and 336 to 480


def _hand_over(world: World, day: dt.date, at: dt.datetime | None = None) -> str:  # noqa: F811
    """`day`: the first of whoever enters; `at`: inside it, and then it is the last of who left too."""
    kind, new = {"kwh": "energy", "m3": "water"}[world.q], world.account("next one")
    with world.db.connection() as conn:
        account_span.write(conn, kind, world.aid, account_span.Span(None, day, None, at))
        account_span.write(conn, kind, new, account_span.Span(day, None, at, None))
    return new


def _turned_over(world: World, *accounts: str) -> None:  # noqa: F811
    """The turnovers that somebody recorded: each of these accounts had the place after the one before it."""
    kind = {"kwh": "energy", "m3": "water"}[world.q]
    with world.db.connection() as conn:
        for n, (a, b) in enumerate(zip(accounts, accounts[1:])):
            customer_turnover._keep(conn, {"id": f"t{n}", "n": n, "from": f"c{n}", "to": f"c{n + 1}", "holding": f"h{n}", "accounts": [{"m": kind, "id": a, "new": b, "into": None}]})


def _second_jump(world: World, bill: dict) -> dict:  # noqa: F811
    """The jump that was read last, as the bill asks about it."""
    said = world.said(bill)
    asked = [r for r in said["readings"] if r["kind"] in ("jump", "offset")]
    assert asked, said
    return max(asked, key=lambda r: r["at"])


def test_a_jump_over_the_midnight_of_the_turnover(world):  # noqa: F811
    """False numbers from 225, 40 hours too many between the readings of 239 and 241, 20 at 300, and they stand still from 320 until the meter is back at 350.
    320 - 225 + 60 = 155 were counted and 350 - 224 = 126 measured: 29 are too much. The last bill has 224 + 14 + 42 / 2 = 259, and 239 without its half of the
    40. So 9 are still too much and not 29. The first bill of whoever entered has 21 + 79 + 20 = 120, and the one after it 130: 239 + 120 + 130 = 489 of 480."""
    world.false, world.jumps = [(225, 350, 320)], [240, 240, 300]
    world.until(239)
    world.at = 240  # nothing was read then
    world.until(349)
    new = _hand_over(world, dt.date(2026, 10, 11))
    last = world.draft(FIRST)
    assert last[world.q] == world.text(259)
    last = world.issue(world.ok(world.off(last, 2 * JUMP)))
    assert last[world.q] == world.text(239)
    world.until(504)
    first = world.draft(SHORT, new)
    assert first[world.q] == world.text(120)
    line = _second_jump(world, first)
    assert line["take_off"] == world.text(9)
    r = world.off(first, JUMP, line["at"])
    assert (r.status_code, r.json().get("code"), r.json().get("details", {}).get("most")) == (422, "jump_amount", world.text(9))
    first = world.issue(world.ok(world.off(first, 9, line["at"])))
    rest = world.draft(REST, new)
    assert sum(Decimal(b[world.q]) for b in (last, first, rest)) == Decimal(world.text(480)), "all that was used, and no more"


def test_one_bill_until_after_the_meter_was_back_says_what_is_left(world):  # noqa: F811
    """The same, and the first bill of whoever entered has the hour in which the meter was back: it says 9 and not 29."""
    world.false, world.jumps = [(225, 350, 320)], [240, 240, 300]
    world.until(239)
    world.at = 240
    world.until(349)
    new = _hand_over(world, dt.date(2026, 10, 11))
    world.issue(world.ok(world.off(world.draft(FIRST), 2 * JUMP)))
    world.until(504)
    assert world.asked(world.draft({"from": "2026-10-11", "to": "2026-10-20"}, new)) == [("overcounted", world.text(9), None)]


def test_false_numbers_that_began_after_the_turnover_in_the_same_quarter_hour(world):  # noqa: F811
    """He left at 239:35. The last true number was read at 239:36, the false ones began at 239:37, and 24 hours too many came at 239:40. All of the quarter hour is
    divided by time, so a third of the 24 is on his last bill, and he had it taken off. The false numbers stand still from 344. By hand: 344 - 239:37 + 24 = 128.383 were counted
    and 350 - 239:36 = 110.4 measured. 17.983 were too much, and without his 8 it is 9.983."""
    def show(minute: int, extra: float | None = None, hour: float | None = None) -> None:
        """At 239 and `minute`. `extra`: a false number, this many hours of use above the first of them."""
        h = 239 + minute / 60 if hour is None else hour
        value = world.base + round(h * world.hour) if extra is None else world.base // 2 + round(extra * world.hour)
        world.store.apply([st.Sample(world.mid, world.start + round(h * 3600), world.raw(value), world.limit)], TZ)

    since = 239 + 37 / 60
    world.until(239)
    for minute in (15, 30, 35, 36):
        show(minute)
    for minute in (37, 38, 40, 41, 45, 50):
        show(minute, (minute - 37) / 60 + (24 if minute >= 40 else 0))
    for h in range(240, 350):
        show(0, min(h, 344) - since + 24, hour=h)
    at = dt.datetime.fromtimestamp(world.start + 239 * 3600 + 35 * 60, dt.timezone.utc)
    new = _hand_over(world, dt.date(2026, 10, 10), at)
    last = world.draft(FIRST)
    [line] = [r for r in world.said(last)["readings"] if r["kind"] == "jump"]
    before = Decimal(last[world.q])
    last = world.issue(world.ok(world.off(last, 24, line["at"])))
    assert before - Decimal(last[world.q]) == Decimal(world.text(8))
    world.at = 349
    world.until(504)
    assert world.asked(world.draft({"from": "2026-10-10", "to": "2026-10-20"}, new)) == [("overcounted", world.text(9 + 59 / 60), None)]


@pytest.mark.parametrize("taken", [0, JUMP])
def test_a_jump_that_was_read_before_the_turnover_is_as_it_was(world, taken):  # noqa: F811
    """20 too many at 230 and 20 at 300: 330 - 225 + 40 = 145 were counted and 126 measured, 19 too much. All of the first jump is of whoever left."""
    world.false, world.jumps = [(225, 350, 330)], [230, 300]
    world.until(349)
    new = _hand_over(world, dt.date(2026, 10, 11))
    last = world.draft(FIRST)
    if taken:
        last = world.ok(world.off(last, 10))
    world.issue(last)
    world.until(504)
    assert _second_jump(world, world.draft(SHORT, new))["take_off"] == world.text(9 if taken else 19)


A, B, C = {"from": "2026-10-01", "to": "2026-10-10"}, {"from": "2026-10-11", "to": "2026-10-12"}, {"from": "2026-10-13", "to": "2026-10-14"}  # until 240, 288 and 336


def _bill(world: World, account: str, period: dict, hours: float = 0, issue: bool = True) -> dict:  # noqa: F811
    bill = world.draft(period, account)
    if hours:
        bill = world.ok(world.off(bill, hours, _second_jump(world, bill)["at"]))
    return world.issue(bill) if issue else bill


@pytest.mark.parametrize("recorded", [False, True], ids=["nothing recorded", "a turnover"])
def test_whoever_entered_has_a_bill_without_a_removal_already(world, recorded):  # noqa: F811
    """20 too many at 230 and at 300, still from 340: 340 - 225 + 40 = 155 counted, 126 measured, 29 too much. 20 are off the last bill of who left. The first bill
    of who entered was issued as it was, so 9 are left for his second one, and not 20."""
    world.false, world.jumps = [(225, 350, 340)], [230, 300]
    world.until(349)
    new = _hand_over(world, dt.date(2026, 10, 11))
    if recorded:
        _turned_over(world, world.aid, new)
    _bill(world, world.aid, A, JUMP)
    _bill(world, new, B)
    world.until(504)
    assert _second_jump(world, world.draft(C, new))["take_off"] == world.text(9)


def test_three_customers_one_after_the_other(world):  # noqa: F811
    """20 too many at 230, 260 and 300, still from 340: 340 - 225 + 60 = 175 counted, 126 measured, 49 too much. The first two took 20 off each, so the third one, who has the
    hour in which the meter was back, is told of 9 and not of 29."""
    world.false, world.jumps = [(225, 350, 340)], [230, 260, 300]
    world.until(349)
    second = _hand_over(world, dt.date(2026, 10, 11))
    third = world.account("the third")
    _turned_over(world, world.aid, second, third)
    _bill(world, world.aid, A, JUMP)
    _bill(world, second, B, JUMP)
    world.until(504)
    assert world.asked(world.draft({"from": "2026-10-13", "to": "2026-10-20"}, third)) == [("overcounted", world.text(9), None)]


def test_what_a_neighbour_took_off_is_not_of_who_had_the_meter_before(world):  # noqa: F811
    """20 too many at 230 and at 300, still from 330: 19 too much. A neighbour pays the same meter and took 20 off; whoever left took nothing. All 19 are left."""
    world.false, world.jumps = [(225, 350, 330)], [230, 300]
    world.until(349)
    neighbour, new = world.account("neighbour"), _hand_over(world, dt.date(2026, 10, 11))
    _turned_over(world, world.aid, new)
    _bill(world, neighbour, A, JUMP)
    _bill(world, world.aid, A)
    world.until(504)
    assert _second_jump(world, world.draft(SHORT, new))["take_off"] == world.text(19)


def test_who_entered_took_it_off_first(world):  # noqa: F811
    """The last bill of who left was issued as it was, and who entered took off 19, all that was too much. A correction of the last bill has nothing left to take off.
    METER-REPLAY-2820: it says as well what it has of the false numbers itself. The two bills together are right, and this one is not."""
    world.false, world.jumps = [(225, 350, 330)], [230, 300]
    world.until(349)
    new = _hand_over(world, dt.date(2026, 10, 11))
    _turned_over(world, world.aid, new)
    last = _bill(world, world.aid, A)
    world.until(504)
    _bill(world, new, SHORT, 19)
    said = [(r["kind"], r["amount"], r["take_off"]) for r in world.said(world.correct(last))["readings"] if r["kind"] != "level_down"]
    assert [(kind, off) for kind, _amount, off in said] == [("offset", None), ("overcounted", None)]
    assert said[1][1] == world.text(19), "its own part, also when another bill took all of it off"


def test_a_turnover_that_was_done_says_who_was_before_and_after(w):  # noqa: F811
    [old] = [a["id"] for a in w.accounts(w.old)]
    done = w.save(accept=True, **NOON)
    [new] = [a["id"] for a in w.accounts(w.next_card())]
    for sides in (({new}, {old}), (set(), set())):  # and after it was undone
        with w.db.connection(mode="read") as conn:
            assert (customer_turnover.in_line(conn, "energy", old), customer_turnover.in_line(conn, "energy", new)) == ((set(), sides[0]), (sides[1], set()))
        if sides[0]:
            w.undo(done)
