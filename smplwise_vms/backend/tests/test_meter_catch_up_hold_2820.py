"""METER-CATCH-UP-HOLD-2820: before a bill is issued, a jump that is the use of days without a new reading is told as that, and nothing is proposed to be taken off.

The lead, 2026-12-25: the bill goes on waiting for a person, and whoever wants to take it off all the same can, with a reason. A number that is not what the
meter ordinarily uses in that time stays a jump like any other, also after days in which the number did not move.

As in test_meter_gap_caught_up_2820: one hour of use is 10 kWh, or 50 L; October 1st at 00:00 is hour 0, and the bill has the hours 0 to 240."""
from __future__ import annotations

import pytest
from test_bill_removed_and_back_2800 import energy_app, water_app, world  # noqa: F401 - fixtures
from test_meter_gap_caught_up_2820 import STUCK, feed

from smplwise.services import bill_readings

DAYS = {"first_day": "2026-10-05", "last_day": "2026-10-08", "days": 3}


def stuck(w, extra: int = 0, last: float = 264, back: float = 172) -> None:
    """The number of hour 100 is shown until the hour `back`; `extra` hours of use come with it."""
    feed(w, w.at + 1, 100, **STUCK)
    feed(w, 100.25, back - 0.25, stuck=100, **STUCK)
    feed(w, back, last, extra=extra, **STUCK)


def test_a_completion_is_told_as_one_and_nothing_is_proposed(world):  # noqa: F811
    stuck(world)
    bill = world.draft()
    [row] = world.said(bill)["readings"]
    assert (row["kind"], row["day"], row["amount"], row["take_off"], row["caught_up"]) == ("jump", "2026-10-08", world.text(72), None, DAYS)
    r = world.c.post(f"{world.api}/bills/{bill['id']}/issue", json={"row_version": bill["row_version"], "client_request_id": "hold-0001-0001"})
    assert (r.status_code, r.json()["code"]) == (409, "issue_needs_confirmation"), "it waits for a person, as before"
    assert r.json()["details"]["readings"][0]["caught_up"] == DAYS
    assert world.issue(bill)[world.q] == world.text(240)


def test_whoever_wants_to_take_it_off_all_the_same_can(world):  # noqa: F811
    stuck(world)
    bill = world.draft()
    world.ok(world.off(bill, 30))
    assert world.now(bill)[world.q] == world.text(210) and world.said(bill)["removed"][0]["amount"] == world.text(30)
    assert world.log(bill) == [("jump_removed", world.text(30), False)]


@pytest.mark.parametrize("extra", [150, 2000], ids=["three times the use", "far more"])
def test_a_wrong_number_after_days_without_a_new_one_is_a_jump(world, extra):  # noqa: F811
    """What the meter ordinarily uses in these days does not explain it. So it is no completion, and taking it off is proposed."""
    stuck(world, extra=extra)
    [row] = world.said(world.draft())["readings"]
    assert row["kind"] == "jump" and "caught_up" not in row and row["take_off"] is not None


def test_a_jump_after_less_than_a_day_or_without_any_stop_is_as_it_was(world):  # noqa: F811
    stuck(world, back=120)
    feed(world, 264.25, 300, extra=20, **STUCK)
    rows = world.said(world.draft({"from": "2026-10-01", "to": "2026-10-12"}))["readings"]
    assert [(r["day"], r["amount"], "caught_up" in r, r["take_off"] is not None) for r in rows] == [
        ("2026-10-05", world.text(20), False, True), ("2026-10-12", world.text(20.25), False, True)]


def test_a_false_jump_on_the_day_of_the_completion_is_a_line_of_its_own(world):  # noqa: F811
    stuck(world, last=179.75)
    feed(world, 180, 264, extra=20, **STUCK)
    bill = world.draft()
    first, second = world.said(bill)["readings"]
    assert (first["amount"], first["caught_up"], first["take_off"]) == (world.text(72), DAYS, None)
    assert (second["day"], second["amount"], "caught_up" in second) == ("2026-10-08", world.text(20.25), False) and second["take_off"] is not None


def test_whether_it_waits_is_decided_in_one_place(world, monkeypatch):  # noqa: F811
    """Asked of the owner, and closed until then: a completion that does not hold the bill. It is still told."""
    assert bill_readings.CATCH_UP_WAITS is True
    monkeypatch.setattr(bill_readings, "CATCH_UP_WAITS", False)
    stuck(world)
    said = world.said(world.draft())
    assert said["readings"] == [] and said["revision"] is None and [(r["amount"], r["caught_up"]) for r in said["small"]] == [(world.text(72), DAYS)]
