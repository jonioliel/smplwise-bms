"""WATER-CLIMB-WARN-2810: a counter that climbed below the limit of its meter and came down again, or that fell and climbed back. The bill that has the climb says so
before it is issued; its sum is not touched, and nothing waits because of it.

In hours of use, by hand: the meter uses 1 an hour (10 kWh, or 50 L) and may measure 15 (6) of them in an hour, so a climb of 4 is a reading like any other. The first bill
has the hours 0 to 240, October 1st to 10th, and the second 240 to 480."""
from __future__ import annotations

import uuid

import pytest
from test_bill_removed_and_back_2800 import SECOND, World, energy_app, water_app, world  # noqa: F401 - fixtures

from smplwise.services import energy_counter as ec
from smplwise.services.meter_climb import climbs

UP = 4


def _number(world: World, *moves: tuple[int, float]) -> None:  # noqa: F811
    """From each of these hours on, the counter shows this many hours of use more (or less) than it did."""
    world.shown = lambda h: world.base + h * world.hour + sum(round(n * world.hour) for at, n in moves if at <= h)


def _said(world: World, bill: dict) -> tuple[list, list, str | None]:  # noqa: F811
    return world.asked(bill), world.asked(bill, "small"), world.now(bill)["waits_for"]


def _climbed(world: World, hours: float) -> list[tuple]:  # noqa: F811
    return [("climbed", world.text(hours), None)]


def test_it_climbed_and_came_down_after_the_bill(world):  # noqa: F811
    """244 hours are billed and 240 were used. While the counter is still up nobody can know; once it fell, the draft says it, and can be issued without a reason."""
    _number(world, (200, UP), (260, -UP))
    world.until(255)
    bill = world.draft()
    assert (bill[world.q], _said(world, bill)) == (world.text(240 + UP), ([], [], None))
    world.until(504)
    assert _said(world, bill) == ([], _climbed(world, UP), None)
    said = world.said(bill)
    assert (said["revision"], said["reason_required"], said["small"][0]["day"]) == (None, False, "2026-10-09")
    r = world.ok(world.c.post(f"{world.api}/bills/{bill['id']}/issue", json={"row_version": bill["row_version"], "client_request_id": uuid.uuid4().hex}))
    assert (r["state"], r[world.q]) == ("issued", world.text(240 + UP)), "the sum is what it was"
    second = world.draft(SECOND)
    assert [k for k, _n, _t in world.asked(second)] == ["level_down"] and world.asked(second, "small") == [], "the fall is told where it is, as before"


def test_it_fell_before_the_bill_and_climbed_back_in_it(world):  # noqa: F811
    _number(world, (230, -UP), (250, UP))
    world.until(504)
    first, second = world.draft(), world.draft(SECOND)
    assert [k for k, _n, _t in world.asked(first)] == ["level_down"] and world.asked(first, "small") == []
    assert (second[world.q], _said(world, second)) == (world.text(240 + UP), ([], _climbed(world, UP), None))


def test_two_climbs_are_one_line(world):  # noqa: F811
    _number(world, (200, UP), (220, UP), (260, -2 * UP))
    world.until(504)
    bill = world.draft()
    assert world.asked(bill, "small") == _climbed(world, 2 * UP)
    [line] = world.said(bill)["small"]
    assert (line["count"], line["day"], line["last_day"], line["subtracted"]) == (2, "2026-10-09", "2026-10-10", False)


@pytest.mark.parametrize("moves", [[(200, UP)], [(200, UP), (450, -UP)], [(200, UP), (260, -40)], [(230, -40), (250, UP)], [(260, -UP)], [(100, UP), (200, -UP)]],
                         ids=["it stayed up", "it fell ten days later", "it fell far lower", "it stayed low", "no climb", "both in the bill"])
def test_a_climb_that_nothing_makes_doubtful_is_not_told(world, moves):  # noqa: F811
    """The last one is told already, by the fall."""
    _number(world, *moves)
    world.until(504)
    assert [world.asked(world.draft(*p), "small") for p in ((), (SECOND,))] == [[], []]


def test_a_climb_after_the_bill_stopped_is_told_in_the_next_one_only(world):  # noqa: F811
    """The meter was silent from hour 230, and the next bill goes on from there with the climb of 235. A correction of the first bill ends at 230 too."""
    _number(world, (235, UP), (300, -UP))
    world.until(230)
    first = world.issue(world.draft())
    world.until(400)
    second = world.draft({"from": "2026-10-11", "to": "2026-10-12"})
    assert world.asked(second, "small") == _climbed(world, UP)
    world.issue(second)
    fixed = world.correct(first)
    assert (fixed[world.q], world.asked(fixed, "small")) == (world.text(230), [])


def test_the_bill_of_the_walk(water_app):  # noqa: F811
    """The numbers of the random walk that found it (seed 15). The counter falls by 111.992 m3 and jumps by 90.060 in the first bill, climbs back by 21.932 in the second,
    falls by 117.680, comes back 62.440 too high, and falls by that in the third. The second bill has 96.372 m3 and 12.000 were used: 21.932 + 62.440 = 84.372."""
    from test_bill_removed_and_back_2800 import Water

    world = Water(water_app)  # noqa: F811
    world.limit, world.base = 20_000.0, 220_000_000
    with world.db.connection() as conn:
        conn.execute("UPDATE water_meters SET max_flow_lph = ? WHERE id = ?", (world.limit, world.mid))
    litres = ((208, -111_992), (221, 90_060), (273, 21_932), (436, -117_680), (462, 180_120), (543, -62_440))
    world.shown = lambda h: world.base + h * world.hour + sum(n * 1000 for at, n in litres if at <= h)
    world.until(600)
    bill = world.draft(SECOND)
    assert (bill["m3"], _said(world, bill)) == ("96.372", ([], [("climbed", "84.372", None)], None))


def test_the_rule_itself():
    """Readings once an hour, one unit an hour. A reading that is held, a counter that was replaced, and false numbers that the counter took into account itself."""
    H = 3600
    plain = lambda a, b, up=0: [(h * H, 1000 + h + up, 0) for h in range(a, b)]  # noqa: E731
    fall = lambda h, up: [(h * H, 1000 + h, ec.F_GLITCH), ((h + 1) * H, 1001 + h, ec.F_REBASE)]  # noqa: E731
    rows = [*plain(0, 20), *plain(20, 60, 8), *fall(60, 8), *plain(62, 80)]
    assert climbs(rows, [], 0, 50 * H) == [(20 * H - 1, 8)]
    assert climbs(rows, [], 0, 70 * H) == [], "the fall is inside"
    assert climbs(rows, [], 21 * H, 50 * H) == [], "the climb is before"
    assert climbs(rows, [(59 * H, 65 * H)], 0, 50 * H) == [], "it was no fall"
    swapped = [r if r[0] != 40 * H else (r[0], r[1], ec.F_MANUAL) for r in rows]
    assert climbs(swapped, [], 0, 50 * H) == [], "another counter"
    assert climbs([], [], 0, H) == [] and climbs(rows[-1:], [], 0, H) == []
