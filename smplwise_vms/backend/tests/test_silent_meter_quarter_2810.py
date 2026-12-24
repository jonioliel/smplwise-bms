"""SILENT-METER-QUARTER-2810: a bill that ends at the last reading of a silent meter, in the middle of a quarter of an hour, and the bill after it.

Everything is counted in hours of use, by hand: the meter uses 1 an hour (10 kWh, or 50 L). The first bill has the hours 0 to 240, October 1st to 10th, and
the second 240 to 480. The last reading before the first bill is at 239:35, so the quarter hour 239:30 to 239:45 has only its first five minutes then.
A bill is rounded to a litre: these hours are whole litres, so the sums are compared as they are."""
from __future__ import annotations

import datetime as dt
import json
from decimal import Decimal

import pytest
from bill_ratio_story_2790 import E, account, ok
from test_bill_removed_and_back_2800 import SECOND, TZ, Energy, World, energy_app, water_app, world  # noqa: F401 - fixtures
from test_energy_tou_billing import definition

from smplwise.services import energy_store as st

LAST = 239 + 35 / 60
THIRD = {"from": "2026-10-21", "to": "2026-10-24"}  # before the clock changes


class Feed:
    """Readings at the minute they are asked for: 1 an hour, and `extra` hours of use that came at a moment."""

    def __init__(self, world: World) -> None:  # noqa: F811
        self.world, self.extra = world, []

    def at(self, *hours: float) -> None:
        w = self.world
        for h in hours:
            used = Decimal(str(h)) + sum((Decimal(str(n)) for at, n in self.extra if at <= h), Decimal(0))
            w.store.apply([st.Sample(w.mid, w.start + round(h * 3600), w.raw(w.base + round(used * w.hour)), 100 * w.limit)], TZ)

    def hourly(self, first: int, last: int) -> None:
        self.at(*range(first, last + 1))


@pytest.fixture()
def feed(world) -> Feed:  # noqa: F811
    f = Feed(world)
    f.hourly(world.at + 1, 239)
    f.at(LAST)
    return f


def _sum(world: World, *bills: dict) -> Decimal:  # noqa: F811
    return sum((Decimal(b[world.q]) for b in bills), Decimal(0))


@pytest.mark.parametrize("burst", [0, 3], ids=["steady", "most of it after the last reading"])
def test_two_bills_have_all_of_it_and_nothing_twice(feed, world, burst):  # noqa: F811
    """By hand: 480 hours. Until now the first bill took 5 of the 15 minutes of what the quarter hour had then (1/12 of an hour: 1/36), and the second one 10 of the 15
    of what it had in the end (1/4: 1/6). 1/4 - 1/36 - 1/6 = 1/18 of an hour was on no bill, 0.56 kWh; and with a load of 3 hours after the last reading more."""
    first = world.issue(world.draft())
    assert first["snapshot"]["meters"][0]["end"]["kind"] == "last_report"
    assert first[world.q] == world.text(239.5)
    feed.extra = [(239.7, burst)] if burst else []
    feed.at(239.7)
    feed.hourly(240, 504)
    second = world.draft(SECOND)
    assert second[world.q] == world.text(240.5 + burst)
    assert _sum(world, first, world.issue(second)) == Decimal(world.text(480 + burst))
    assert "reading_difference" not in [n["code"] for b in (first, second) for n in b["snapshot"]["notes"]]


def test_a_quarter_hour_that_fills_after_the_bill(world):  # noqa: F811
    """A meter with a coarse number says only now and then how much it counted. By hand: of the quarter hour from 239:30, 0.08 of an hour of use was known at 239:40, when the bill
    was made, and 0.33 in the end. Divided by time, the first bill took two thirds of 0.08 and the second a third of 0.33: 0.163 of 0.33, and the rest was on no bill."""
    f = Feed(world)
    f.hourly(world.at + 1, 239)
    f.at(239.5)
    world.store.apply([st.Sample(world.mid, world.start + 239 * 3600 + 2400, world.raw(world.base + round(239.58 * world.hour)), 100 * world.limit)], TZ)
    first = world.issue(world.draft())
    f.extra = [(239.75, 0.08)]
    f.at(239.75)
    f.hourly(240, 504)
    second = world.issue(world.draft(SECOND))
    assert (first[world.q], second[world.q]) == (world.text(239.5), world.text(240.58)), "480.08 hours of use together"


def test_a_correction_after_the_next_bill_stays_where_the_two_met(feed, world):  # noqa: F811
    first = world.issue(world.draft())
    feed.hourly(240, 504)
    second = world.issue(world.draft(SECOND))
    fixed = world.issue(world.correct(first))
    assert (fixed[world.q], _sum(world, fixed, second)) == (world.text(239.5), Decimal(world.text(480)))


def test_a_correction_before_the_next_bill_has_all_of_its_days(feed, world):  # noqa: F811
    first = world.issue(world.draft())
    feed.hourly(240, 504)
    fixed = world.issue(world.correct(first))
    assert (fixed[world.q], _sum(world, fixed, world.issue(world.draft(SECOND)))) == (world.text(240), Decimal(world.text(480)))


def test_a_bill_in_which_the_meter_said_nothing_moves_nothing(feed, world, monkeypatch):  # noqa: F811
    from smplwise.services import energy_billing, water_billing

    later = dt.datetime(2026, 11, 2, 9, tzinfo=dt.timezone.utc)
    for module in (energy_billing, water_billing):
        monkeypatch.setattr(module, "now_utc", lambda: later)
    water_billing.set_now(later.timestamp())
    bills = [world.issue(world.draft()), world.issue(world.draft(SECOND))]
    assert bills[1][world.q] == world.text(0)
    feed.hourly(500, 600)
    bills.append(world.issue(world.draft(THIRD)))
    assert _sum(world, *bills) == Decimal(world.text(576))


def test_after_a_bill_of_an_earlier_version_nothing_is_billed_twice(feed, world):  # noqa: F811
    """Such a bill is sealed with its end at 239:35 and has a part of that quarter hour. The next one goes on from there, as it did."""
    first = world.issue(world.draft())
    table = "energy_bills" if world.q == "kwh" else "water_bills"
    old = world.start + 239 * 3600 + 2100
    with world.db.connection() as conn:
        sealed = json.loads(conn.execute(f"SELECT snapshot_json FROM {table} WHERE id = ?", (first["id"],)).fetchone()[0])
        sealed["meters"][0]["end"]["at"] = dt.datetime.fromtimestamp(old, dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        conn.execute(f"UPDATE {table} SET snapshot_json = ? WHERE id = ?", (json.dumps(sealed, ensure_ascii=False), first["id"]))
    feed.hourly(240, 504)
    second = world.draft(SECOND)
    assert second["snapshot"]["meters"][0]["start"]["at"] == sealed["meters"][0]["end"]["at"]
    by_hand = Decimal(world.text(240.25 + 1 / 6))
    assert abs(Decimal(second[world.q]) - by_hand) <= Decimal(1).scaleb(by_hand.as_tuple().exponent), "one of the last digit: a quarter hour that is divided is rounded"


def test_a_meter_that_reports_ends_at_midnight(feed, world):  # noqa: F811
    feed.hourly(240, 264)
    bill = world.draft()
    assert (bill[world.q], bill["snapshot"]["meters"][0]["end"]["kind"]) == (world.text(240), "reading")


def test_prices_by_the_hour_too(energy_app):  # noqa: F811
    world = Energy(energy_app)  # noqa: F811
    tou = ok(world.c.post(f"{E}/tariffs", json={"name": "hours", "kind": "tou", "definition": definition(), "price_mode": "ex_vat", "effective_from": "2026-01-01"}), 201)["id"]
    world.aid = account(world.c, "hours", "[feeder]", tou)
    f = Feed(world)
    f.hourly(world.at + 1, 239)
    f.at(LAST)
    first = world.issue(world.draft())
    f.hourly(240, 504)
    second = world.issue(world.draft(SECOND))
    assert [b["kwh"] for b in (first, second)] == [world.text(239.5), world.text(240.5)]


def _computed(world: World, settings, period, final: bool):  # noqa: F811
    from smplwise.services import energy_billing as eb
    from smplwise.services import water_billing as wb
    from smplwise.services.energy_billing_provider import get_provider

    with world.db.connection(mode="read") as conn:
        if world.q == "kwh":
            acc = conn.execute("SELECT * FROM energy_accounts WHERE id = ?", (world.aid,)).fetchone()
            return eb.compute(conn, get_provider(conn, settings), acc, period, final=final)
        acc = conn.execute("SELECT * FROM water_accounts WHERE id = ?", (world.aid,)).fetchone()
        return wb.compute(conn, wb.provider_for(conn, settings), acc, period, final=final)


def test_the_last_bill_of_an_account_stays_as_it_was(feed, world, settings):  # noqa: F811
    """Nothing goes on from it, so it does not leave a quarter of an hour behind."""
    from smplwise.services import energy_periods as per

    comp = _computed(world, settings, per.Period(dt.date(2026, 10, 1), dt.date(2026, 10, 11)), True)
    assert comp.snapshot["meters"][0]["end"]["at"] == "2026-10-10T20:35:00Z"


def _holds(world: World, h: float) -> None:  # noqa: F811
    """A reading 20 hours of use too high at this hour: it waits for the next one, and is in no bill."""
    world.store.apply([st.Sample(world.mid, world.start + round(h * 3600), world.raw(world.base + round((h + 20) * world.hour)), world.limit)], TZ)


def test_a_reading_that_is_held_after_the_last_one_is_asked_about(feed, world):  # noqa: F811
    _holds(world, 239.8)
    bill = world.draft()
    assert (bill[world.q], bill["waits_for"], [k for k, _n, _t in world.asked(bill)]) == (world.text(239.5), "meter_reading", ["held"])


def test_the_final_bill_asks_about_it_too(feed, world, settings):  # noqa: F811
    from smplwise.services import energy_periods as per

    _holds(world, 239.8)
    comp = _computed(world, settings, per.Period(dt.date(2026, 10, 1), dt.date(2026, 10, 11)), True)
    assert (comp.snapshot["meters"][0]["end"]["at"], [r["kind"] for r in comp.readings.odd]) == ("2026-10-10T20:35:00Z", ["held"])


def test_an_automatic_bill_is_not_issued_while_a_reading_is_held(world, settings, monkeypatch):  # noqa: F811
    """October has 745 hours. The last reading is at 743:35 and the one at 743:48 is held; the bill of the month stays a draft."""
    from smplwise.services import energy_billing, water_billing

    now = dt.datetime(2026, 11, 2, 9, tzinfo=dt.timezone.utc)
    for module in (energy_billing, water_billing):
        monkeypatch.setattr(module, "now_utc", lambda: now)
    water_billing.set_now(now.timestamp())
    f = Feed(world)
    f.hourly(world.at + 1, 743)
    f.at(743 + 35 / 60)
    _holds(world, 743.8)
    with world.db.connection() as conn:
        table = "energy_accounts" if world.q == "kwh" else "water_accounts"
        conn.execute(f"UPDATE {table} SET created_at = '2026-08-20T00:00:00Z', first_period_start = '2026-10-01', auto_mode = 'issue' WHERE id = ?", (world.aid,))
    out = energy_billing.auto_generate(world.db, now=now) if world.q == "kwh" else water_billing.auto_generate(world.db, settings, now=now)
    [bill] = world.ok(world.c.get(f"{world.api}/bills", params={"account_id": world.aid}))["items"]
    assert (out.created, out.issued, bill["state"], bill["waits_for"], bill[world.q]) == (1, 0, "draft", "meter_reading", world.text(743.5))
