"""METER-CATCH-UP-HOLD-2820: before a bill is issued, a jump after days in which the number of the meter did not move says how many days these were and what
the meter ordinarily uses in them. When it is no more than that it is their use, and nothing is proposed to be taken off.

The lead, 2026-12-25: the bill goes on waiting for a person, and whoever wants to take it off all the same can, with a reason. In doubt it is a jump like any
other, with the proposal it always had.

As in test_meter_gap_caught_up_2820: one hour of use is 10 kWh, or 50 L; October 1st at 00:00 is hour 0, and the bill has the hours 0 to 240."""
from __future__ import annotations

from decimal import Decimal

import pytest
from test_bill_removed_and_back_2800 import SECOND, Energy, energy_app, water_app, world  # noqa: F401 - fixtures
from test_meter_gap_caught_up_2820 import STUCK, feed, home, of_a_home

from smplwise.services import customer_turnover

DAYS = {"first_day": "2026-10-05", "last_day": "2026-10-08", "days": 3}


def choose(w, **what) -> None:
    """The two settings of a completion: `hold`, it waits for a person; `tell`, the note is on the customer's bill."""
    if isinstance(w, Energy):
        w.ok(w.c.put("/api/v1/energy/billing-settings", json={"catch_up": what}))
    else:
        w.ok(w.c.put("/api/v1/infra/water/settings", json={{"hold": "water.auto_bill_hold_catch_up", "tell": "water.bill_tell_catch_up"}[k]: v for k, v in what.items()}))


@pytest.fixture(autouse=True)
def _it_waits(request) -> None:
    """The dialog of a bill that waits: the choice `hold`. What happens without it: test_meter_catch_up_setting_2820."""
    if "world" in request.fixturenames:
        choose(request.getfixturevalue("world"), hold=True)


def stuck(w, extra: int = 0, last: float = 264, back: float = 172, since: float = 100) -> None:
    """The number of the hour `since` is shown until the hour `back`; `extra` hours of use come with it."""
    feed(w, w.at + 1, since, **STUCK)
    feed(w, since + 0.25, back - 0.25, stuck=since, **STUCK)
    feed(w, back, last, extra=extra, **STUCK)


def test_a_completion_is_told_as_one_and_nothing_is_proposed(world):  # noqa: F811
    stuck(world)
    bill = world.draft()
    [row] = world.said(bill)["readings"]
    assert (row["kind"], row["day"], row["amount"], row["take_off"]) == ("jump", "2026-10-08", world.text(72), None)
    assert row["stood"] == {**DAYS, "usual": world.text(72), "fits": True, "can_take_off": True, "before": None}
    r = world.c.post(f"{world.api}/bills/{bill['id']}/issue", json={"row_version": bill["row_version"], "client_request_id": "hold-0001-0001"})
    assert (r.status_code, r.json()["code"]) == (409, "issue_needs_confirmation"), "it waits for a person, as before"
    assert r.json()["details"]["readings"][0]["stood"] == row["stood"]
    assert world.issue(bill)[world.q] == world.text(240)


def test_whoever_wants_to_take_it_off_all_the_same_can(world):  # noqa: F811
    stuck(world)
    bill = world.draft()
    world.ok(world.off(bill, 30))
    assert world.now(bill)[world.q] == world.text(210) and world.said(bill)["removed"][0]["amount"] == world.text(30)
    assert world.log(bill) == [("jump_removed", world.text(30), False)]


@pytest.mark.parametrize("use,fits", [(None, True), (3, True), (10, False), (29, False), (72, False)], ids=["what it used", "30", "100", "290", "720"])
def test_a_home_with_a_boiler_and_weekends(world, use, fits):  # noqa: F811
    """8.26 kWh a day, less at the weekend, and an hour of a boiler in each. A wrong number of 100, 290 or 720 is not what it used in three days: taking it off is proposed, and what is ordinary is told."""
    home(world, use)
    [row] = world.said(world.draft(SECOND))["readings"]
    much = of_a_home(416) - of_a_home(344) if use is None else use
    unit = Decimal(world.text(1))
    assert abs(Decimal(row["amount"]) / unit - Decimal(much)) < Decimal("0.05")
    assert [row["stood"][k] for k in DAYS] == ["2026-10-15", "2026-10-18", 3] and row["stood"]["fits"] is fits and row["stood"]["can_take_off"] is True
    assert abs(Decimal(row["stood"]["usual"]) / unit - Decimal("2.478")) < Decimal("0.02"), "three ordinary days, and not three days of the boiler"
    assert row["take_off"] is None if fits else Decimal(row["take_off"]) / unit > Decimal(much) * Decimal("0.9")


def test_a_meter_with_nothing_to_compare_with(energy_app):  # noqa: F811
    """It stood still on its first evening. Nobody knows what it ordinarily uses, so it is not said that this fits, and the proposal is as ever."""
    world = Energy(energy_app)
    stuck(world, since=1, back=73)
    [row] = world.said(world.draft())["readings"]
    assert (row["amount"], row["stood"]["usual"], row["stood"]["fits"], row["stood"]["days"]) == (world.text(72), None, False, 3) and row["take_off"] is not None


@pytest.mark.parametrize("extra", [50, 150, 2000])
def test_a_wrong_number_after_days_without_a_new_one_is_a_jump(world, extra):  # noqa: F811
    stuck(world, extra=extra)
    [row] = world.said(world.draft())["readings"]
    assert row["kind"] == "jump" and row["stood"]["fits"] is False and row["take_off"] is not None


def test_a_jump_after_less_than_a_day_or_without_any_stop_is_as_it_was(world):  # noqa: F811
    stuck(world, back=120)
    feed(world, 264.25, 300, extra=20, **STUCK)
    rows = world.said(world.draft({"from": "2026-10-01", "to": "2026-10-12"}))["readings"]
    assert [(r["day"], r["amount"], "stood" in r, r["take_off"] is not None) for r in rows] == [
        ("2026-10-05", world.text(20), False, True), ("2026-10-12", world.text(20.25), False, True)]


def test_a_false_jump_on_the_day_of_the_completion_is_a_line_of_its_own(world):  # noqa: F811
    stuck(world, last=179.75)
    feed(world, 180, 264, extra=20, **STUCK)
    first, second = world.said(world.draft())["readings"]
    assert (first["amount"], first["stood"]["fits"], first["take_off"]) == (world.text(72), True, None)
    assert (second["day"], second["amount"], "stood" in second) == ("2026-10-08", world.text(20.25), False) and second["take_off"] is not None


@pytest.mark.parametrize("customer", [True, False], ids=["another customer before", "nobody before"])
def test_whoever_came_in_the_middle_is_told_what_is_not_his(world, monkeypatch, customer):  # noqa: F811
    """The number stood from the 5th, and the account begins on the 7th: 44 of the 72 hours are not his. The bill waits, and says so."""
    stuck(world)
    if customer:
        monkeypatch.setattr(customer_turnover, "in_line", lambda _conn, _medium, _account: ({"earlier"}, set()))
    bill = world.draft({"from": "2026-10-07", "to": "2026-10-10"})
    [row] = world.said(bill)["readings"]
    assert row["stood"]["before"] == {"first_day": "2026-10-05", "last_day": "2026-10-06", "days": 2, "amount": world.text(44), "customer": customer}
    assert (row["stood"]["fits"], row["take_off"], row["stood"]["can_take_off"]) == (True, None, True)
    choose(world, hold=False)
    assert len(world.said(bill)["readings"]) == 1, "it waits, whatever was chosen for the others"


def test_the_days_of_his_own_bill_before_are_not_another_ones(world):  # noqa: F811
    feed(world, world.at + 1, 100, **STUCK)
    feed(world, 100.25, 145, stuck=100, **STUCK)
    world.issue(world.draft({"from": "2026-10-01", "to": "2026-10-06"}))
    feed(world, 145.25, 171.75, stuck=100, **STUCK)
    feed(world, 172, 264, **STUCK)
    [row] = world.said(world.draft({"from": "2026-10-07", "to": "2026-10-10"}))["readings"]
    assert row["stood"]["before"] is None and row["stood"]["days"] == 3


def test_it_is_told_when_it_does_not_wait(world):  # noqa: F811
    choose(world, hold=False)
    stuck(world)
    said = world.said(world.draft())
    assert said["readings"] == [] and said["revision"] is None and [(r["amount"], r["stood"]["fits"]) for r in said["small"]] == [(world.text(72), True)]


@pytest.mark.parametrize("waits", [True, False], ids=["it waits", "it does not"])
def test_a_small_jump_beside_a_completion(world, waits):  # noqa: F811
    """A jump of less than a percent holds no bill of its own. The completion beside it is not an odd reading once it does not wait, so it does not make the small one hold the bill."""
    choose(world, hold=waits)
    world.limit /= 2  # so two hours of use in a quarter of an hour are a jump
    stuck(world, last=199.75)
    feed(world, 200, 264, extra=1.75, **STUCK)
    said = world.said(world.draft())
    both = [(world.text(72), True), (world.text(2), False)]
    assert [(r["amount"], "stood" in r) for r in said["readings"]] == (both if waits else [])
    assert sorted((r["amount"], "stood" in r) for r in said["small"]) == ([] if waits else sorted(both))


def test_a_large_jump_beside_a_completion_that_does_not_wait(world):  # noqa: F811
    choose(world, hold=False)
    stuck(world, last=199.75)
    feed(world, 200, 264, extra=20, **STUCK)
    said = world.said(world.draft())
    assert [(r["amount"], "stood" in r) for r in said["readings"]] == [(world.text(20.25), False)]
    assert [(r["amount"], r["stood"]["fits"]) for r in said["small"]] == [(world.text(72), True)]
