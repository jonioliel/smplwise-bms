"""TURNOVER-RATIO-SAME-DAY-2810: the place passes to another customer on the very day the transformer ratio changes, in every order of the two.

An issued bill stays as it is, nobody pays for what the other used, and the two together pay what was measured. The story is that of
test_ratio_same_day_2810.py: the old meter counts until 14:05, and the ratio of the new one, 20, was forgotten. Every name is invented."""
from __future__ import annotations

import datetime as dt
import random
import uuid
from decimal import Decimal

import pytest
from test_bill_hours_2800 import DAY, SEP1, SEP30, UTC, YEARS_LATER, World
from test_energy_store import env, feed, local, ts  # noqa: F401 - the fixture
from test_meter_and_customer_same_day_2800 import swapped
from test_ratio_same_day_2810 import E, _z, correct, left, ok

from smplwise.services import account_span, backup, energy_sampler

BOTH = "7749.50"  # 350.5 of the old meter, 4 and 369.75 hours of 20 of the new one


def last_bill(w: World, account: str, first: str = "2026-09-01", last: str = "2026-09-15") -> dict:
    return ok(w.c.post(f"{E}/accounts/{account}/bills", json={"period": {"from": first, "to": last}, "client_request_id": uuid.uuid4().hex}), 201)


def issue(w: World, b: dict, code: int = 200) -> dict:
    return ok(w.c.post(f"{E}/bills/{b['id']}/issue", json={"row_version": b["row_version"], "client_request_id": uuid.uuid4().hex}), code)


def kwh(w: World, now: dt.datetime = local(2026, 10, 2)) -> tuple[str, str]:
    return w.month(w.old, SEP1, DAY, now)["kwh"], w.month(w.new, DAY, SEP30, now)["kwh"]


@pytest.mark.parametrize("hour, minute, gone", [(9, 0, "345.00"), (14, 7, "351.30"), (18, 15, "434.50")])
@pytest.mark.parametrize("first", ["the correction", "the turnover"])
def test_before_the_last_bill_is_issued_both_pay_by_the_right_ratio(env, hour, minute, gone, first):  # noqa: F811
    w, at = swapped(env, ratio=1), local(2026, 9, 15, hour, minute)
    if first == "the turnover":
        w.hand_over(at)
    assert correct(w)["preview"]["starts_at"] is None, "from the replacement"
    w.hand_over(at)
    b = issue(w, last_bill(w, w.old))
    assert b["kwh"] == gone and kwh(w)[0] == gone and sum(map(Decimal, kwh(w))) == Decimal(BOTH)
    assert ok(w.c.get(f"{E}/meters/{w.mid}/ratio"))["first_from"] == (_z(at) if hour != 9 else None), "nothing the new meter counted is in a bill that ends at 09:00"


def test_a_draft_from_before_the_correction_is_computed_again(env):  # noqa: F811
    w = swapped(env, ratio=1)
    w.hand_over(local(2026, 9, 15, 18, 15))
    b = last_bill(w, w.old)
    assert b["kwh"] == "354.70" and correct(w, dry_run=True)["preview"]["drafts"] == 1
    correct(w)
    issue(w, b, 409)  # what was on the screen before the correction is not issued
    assert issue(w, ok(w.c.get(f"{E}/bills/{b['id']}")))["kwh"] == "434.50"


@pytest.mark.parametrize("later", ["again", "not again"])
def test_the_last_bill_is_cancelled_after_the_correction(env, later):  # noqa: F811
    """Then the day is free again: the same correction begins at the replacement, and who left pays for the hours he used."""
    w, _at, sealed = left(env, 18, 15)
    correct(w)
    ok(w.c.post(f"{E}/bills/{sealed['id']}/void", json={"reason": "wrong ratio", "row_version": sealed["row_version"]}))
    assert kwh(w) == ("354.70", "7315.00"), "a bill that is cancelled moves no correction"
    if later == "again":
        assert ok(w.c.get(f"{E}/meters/{w.mid}/ratio"))["first_from"] is None
        assert correct(w)["preview"]["starts_at"] is None
        for now in (local(2026, 10, 2), YEARS_LATER):
            if now is YEARS_LATER:
                energy_sampler.retention(w.db, w.settings, ts(now))
            assert kwh(w, now) == ("434.50", "7315.00")
        assert issue(w, last_bill(w, w.old))["kwh"] == "434.50"


def test_two_turnovers_in_one_day(env):  # noqa: F811
    """Who came at 15:15 left at 18:15. The correction begins where the last bill that was issued ends."""
    w, at, sealed = left(env, 15, 15)
    third, until = w._account("אחרון", DAY.isoformat()), local(2026, 9, 15, 18, 15).astimezone(UTC)
    with w.db.connection() as conn:
        account_span.write(conn, "energy", w.new, account_span.Span(DAY, DAY, at.astimezone(UTC), until))
        account_span.write(conn, "energy", third, account_span.Span(DAY, None, until, None))
    assert ok(w.c.get(f"{E}/meters/{w.mid}/ratio"))["first_from"] == _z(at)
    second = issue(w, last_bill(w, w.new, "2026-09-15"))
    assert (sealed["kwh"], second["kwh"]) == ("351.70", "3.00")
    assert ok(w.c.get(f"{E}/meters/{w.mid}/ratio"))["first_from"] == _z(until)
    assert correct(w)["preview"]["starts_at"] == _z(until)
    assert w.month(third, DAY, SEP30)["kwh"] == "7315.00"
    assert [ok(w.c.get(f"{E}/bills/{b['id']}")) for b in (sealed, second)] == [sealed, second]


@pytest.mark.parametrize("face, billed", [(4.2, "354.70"), (6, "356.50")])
def test_a_reading_that_was_typed_at_the_turnover_of_a_silent_meter(env, face, billed):  # noqa: F811
    """The new meter says nothing from 14:15 until the next morning. What was read on it at 18:15 divides that night between the two, and only the part of
    who entered is multiplied."""
    w, at = World(env, until=local(2026, 9, 15, 14)), local(2026, 9, 15, 18, 15)
    ok(w.c.post(f"{E}/meters/{w.mid}/replace", json={"revision": ok(w.c.get(f"{E}/meters/{w.mid}"))["revision"], "at": local(2026, 9, 15, 14, 5).isoformat(), "confirm": True,
                                                      "old_final_reading_kwh": 15 * 24 + 14.5, "new_start_reading_kwh": 0, "ratio": 1}))
    feed(w.store, w.mid, [(local(2026, 9, 15, 14, 15), 200)] + [(local(2026, 9, 16, 8, 15) + dt.timedelta(hours=h), 18_200 + 1_000 * h) for h in range(384)])
    w.hand_over(at)
    ok(w.c.post(f"{E}/meters/{w.mid}/manual-readings", json={"read_at": _z(at), "value": face, "unit": "kWh"}))
    sealed = issue(w, last_bill(w, w.old))
    assert sealed["kwh"] == billed
    assert correct(w)["preview"]["starts_at"] == _z(at)
    assert w.bill(w.new, DAY, SEP30)["meters"][0]["start"]["face_kwh"] == f"{face:.3f}"  # before the old readings are removed: the amounts stay, the readings do not
    came = Decimal(20) * (Decimal("369.95") - Decimal(str(face)))  # 0.2 and 369.75 hours on the new meter by the end of the month
    for now in (local(2026, 10, 2), YEARS_LATER):
        if now is YEARS_LATER:
            energy_sampler.retention(w.db, w.settings, ts(now))
        assert w.month(w.new, DAY, SEP30, now)["kwh"] == f"{came:.2f}"
    assert ok(w.c.get(f"{E}/bills/{sealed['id']}")) == sealed


def test_a_meter_that_was_never_replaced(env):  # noqa: F811
    """The ratio of the only meter was wrong. Whoever leaves at 18:15 paid by it, and whoever enters pays by the right one."""
    w, at = World(env), local(2026, 9, 15, 18, 15)
    w.hand_over(at)
    sealed = issue(w, last_bill(w, w.old))
    assert sealed["kwh"] == "358.25", "14 days, 18 hours and a quarter, and 4 more of the hour from 17:00"
    assert correct(w, ratio=3)["preview"]["starts_at"] == _z(at)
    for now in (local(2026, 10, 2), YEARS_LATER):
        if now is YEARS_LATER:
            assert energy_sampler.retention(w.db, w.settings, ts(now))["removed"]["intervals"] > 0
        assert kwh(w, now) == ("358.25", "1097.25"), "365.75 hours, three times"
    assert ok(w.c.get(f"{E}/bills/{sealed['id']}")) == sealed


def test_the_prices_of_the_hours_are_those_of_the_right_ratio(env):  # noqa: F811
    """By a tariff of the hours of the day: the parts add up to the whole, and each part is the consumption of its own hours."""
    w, at = World(env, tou=True), local(2026, 9, 15, 17, 20)  # inside the quarter hour of 1,250 Wh
    w.hand_over(at)
    before = w.bill(w.new, DAY, SEP30)
    issue(w, last_bill(w, w.old))
    correct(w, ratio=3)
    after = w.bill(w.new, DAY, SEP30)
    assert abs(Decimal(after["totals"]["kwh"]) - 3 * Decimal(before["totals"]["kwh"])) <= Decimal("0.02"), "two digits after the point"
    was, now = ([((x["from"], x["season"]["id"], x["band"]["id"]), Decimal(x["kwh"])) for x in b["lines"] if x.get("kwh")] for b in (before, after))
    assert [code for code, _k in now] == [code for code, _k in was] and len(now) > 1
    assert all(abs(k - 3 * b) <= Decimal("0.02") for (_c, k), (_d, b) in zip(now, was))


def test_the_first_day_that_is_offered_for_a_calibration_is_one_that_is_accepted(env):  # noqa: F811
    """A calibration begins at a midnight, and the one of that day is in the final bill."""
    w, _at, _sealed = left(env, 18, 15)
    assert ok(w.c.get(f"{E}/meters/{w.mid}/manual-readings"))["first_calibration_date"] == "2026-09-16"
    path, body = f"{E}/meters/{w.mid}/calibrations", {"factor": "1.02"}
    refused = ok(w.c.post(path, json={**body, "effective_date": "2026-09-15"}), 409)
    assert (refused["code"], refused["details"]["first_date"]) == ("calibration_billed", "2026-09-16")
    assert w.c.post(path, json={**body, "effective_date": "2026-09-16"}).status_code in (200, 201)


@pytest.mark.parametrize("mode", ["merge", "replace"])
def test_the_hour_of_the_correction_comes_back_from_a_backup(env, mode):  # noqa: F811
    w, at, sealed = left(env, 18, 15)
    correct(w)
    with w.db.connection() as conn:
        path = backup.backups_dir(w.settings) / backup.create(w.settings, conn)["name"]
    before = kwh(w), ok(w.c.get(f"{E}/meters/{w.mid}/ratio"))["changes"]
    if mode == "replace":
        ok(w.c.post(f"{E}/bills/{sealed['id']}/void", json={"reason": "wrong ratio", "row_version": sealed["row_version"]}))
        correct(w)
        assert kwh(w)[0] == "434.50"
    with w.db.connection() as conn:
        backup.restore(w.settings, conn, path, mode=mode)
        assert account_span.split_at(conn, "energy", w.mid) == [ts(at)]
    assert (kwh(w), ok(w.c.get(f"{E}/meters/{w.mid}/ratio"))["changes"]) == before
    assert ok(w.c.get(f"{E}/bills/{sealed['id']}"))["kwh"] == "354.70"


@pytest.mark.parametrize("seed", range(12))
def test_whatever_the_hours_are_nothing_is_lost_or_paid_twice(env, seed):  # noqa: F811
    """A meter, perhaps replaced that day by one whose ratio was forgotten, and a turnover at any minute. Counted here a second time, from the readings alone."""
    rnd = random.Random(seed)
    right, at = rnd.choice([1.5, 20, 40]), local(2026, 9, 15) + dt.timedelta(minutes=rnd.randint(1, 1439))
    swap = local(2026, 9, 15) + dt.timedelta(minutes=15 * rnd.randint(1, 95)) if rnd.random() < 0.7 else None  # a minute after that reading: not at or before one
    w = World(env, until=local(2026, 9, 14, 0))
    q, wh, used = local(2026, 9, 14, 0), 14 * 24_000, []  # used: (quarter hour, Wh the counter moved, by the meter with the wrong ratio)
    while q < local(2026, 9, 18):
        if q == swap:
            revision = ok(w.c.get(f"{E}/meters/{w.mid}"))["revision"]
            ok(w.c.post(f"{E}/meters/{w.mid}/replace", json={"revision": revision, "at": (q + dt.timedelta(minutes=1)).isoformat(), "confirm": True, "old_final_reading_kwh": wh / 1000,
                                                              "new_start_reading_kwh": 0, "ratio": 1}))
            wh = 0
        step = rnd.randint(0, 900)
        used.append((q, step, swap is None or q >= swap))
        wh, q = wh + step, q + dt.timedelta(minutes=15)
        feed(w.store, w.mid, [(q, wh)])
    w.hand_over(at)
    sealed = issue(w, last_bill(w, w.old))
    first = correct(w, ratio=right)["preview"]["starts_at"]
    assert (first is None) == (swap is not None and at <= swap)
    gone, came = 13 * 24_000, Decimal(0)  # the account begins on 1 September, the meter a day before
    for q, step, wrong in used:
        part = step if q + dt.timedelta(minutes=15) <= at else 0 if q >= at else (2 * step * int((at - q).total_seconds()) + 900) // 1800
        gone += part
        came += (step - part) * (Decimal(str(right)) if wrong else 1)
    assert kwh(w)[0] == sealed["kwh"] and abs(Decimal(sealed["kwh"]) * 1000 - gone) <= 5
    assert abs(Decimal(kwh(w)[1]) * 1000 - came) <= 5, "the bill has two digits after the point"
    assert ok(w.c.get(f"{E}/bills/{sealed['id']}")) == sealed
