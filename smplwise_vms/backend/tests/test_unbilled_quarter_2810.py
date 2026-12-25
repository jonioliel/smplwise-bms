"""BILLS-TOGETHER-2810: a meter fell silent in the middle of a quarter of an hour, and its customer left while it was. Every number is counted by hand.

The meter counts 1 kWh an hour until 14:00 of the day, so 350 since the first of the month, and 3 an hour from then on: 0.250 by 14:05, its last reading. The
last bill ends there and takes 5 of the 15 minutes of the quarter hour that has only these 0.250: 0.083. By the hour of the turnover, 18:15, the meter had
counted 12.750 since 14:00, or 15.750, so 12.667 or 15.667 are on no bill. That is what whoever issues the first bill of who entered has to be told, and what a
correction of the last bill adds."""
from __future__ import annotations

import datetime as dt
import uuid
from decimal import Decimal

import pytest
from test_bill_hours_2800 import DAY as TURNOVER_DAY
from test_bill_hours_2800 import YEARS_LATER, World
from test_bill_removed_and_back_2800 import TZ, energy_account, energy_app, water_app, world  # noqa: F401 - fixtures
from test_energy_store import add_meter, env, feed, local, provider, ts  # noqa: F401 - the fixture
from test_ratio_same_day_2810 import E, _z, ok
from test_turnover_ratio_same_day_2810 import issue, last_bill

from smplwise.services import account_span, bill_unbilled, energy_sampler
from smplwise.services import energy_billing as eb
from smplwise.services import energy_store as st
from smplwise.services import water_billing as wb

HOUR = dt.timedelta(hours=1)
SILENT = local(2026, 9, 15, 14, 5)


def _story(env, at: dt.datetime, points: list, then: int) -> tuple[World, dict, dict]:  # noqa: F811
    """The last bill, issued while the meter was silent, and the first one after it came back. `then`: what it showed at 18:15, 24 of them from the day before the month."""
    w, back = World(env, until=local(2026, 9, 15, 14)), local(2026, 9, 15, 18, 15)
    feed(w.store, w.mid, [(SILENT, 374_250)])
    w.hand_over(at)
    last = issue(w, last_bill(w, w.old))
    assert last["kwh"] == "350.08"
    feed(w.store, w.mid, [*points, (back, then)] + [(back + HOUR * h, then + 1_000 * h) for h in range(1, 380)])
    return w, last, last_bill(w, w.new, "2026-09-15", "2026-09-30")


def _corrected(w: World, bill: dict) -> dict:
    return ok(w.c.post(f"{E}/bills/{bill['id']}/correct", json={"client_request_id": uuid.uuid4().hex}), 201)


def _told(w: World, bill: dict) -> list[dict]:
    return ok(w.c.get(f"{E}/bills/{bill['id']}/before-issue"))["unbilled_hours"]


@pytest.mark.parametrize("points, then, missing", [
    ([], 386_750, "12.67"),
    ([(local(2026, 9, 15, 14, 10), 377_500)], 389_750, "15.67"),
], ids=["a steady load", "3 kWh more after the last reading"])
def test_what_is_on_no_bill_is_what_the_correction_adds(env, points, then, missing):  # noqa: F811
    at = local(2026, 9, 15, 18, 15)
    w, last, first = _story(env, at, points, then)
    [told] = _told(w, first)
    assert (told["from"], told["to"]) == (_z(SILENT), _z(at))
    fixed = _corrected(w, last)
    assert fixed["kwh"] == f"{(then - 24_000) / 1000:.2f}"
    assert told["amount"] == missing == str(Decimal(fixed["kwh"]) - Decimal(last["kwh"]))


@pytest.mark.parametrize("points, then, missing", [
    ([], 386_750, "0.17"),  # the quarter hour has 0.750 in the end, and a third of it is 0.250
    ([(local(2026, 9, 15, 14, 10), 377_500)], 389_750, "1.17"),  # 3.750, and 1.250
], ids=["a steady load", "3 kWh more after the last reading"])
def test_a_customer_who_left_at_the_minute_of_the_last_reading(env, points, then, missing):  # noqa: F811
    """No hour is missing then, and until now nothing was said. The two bills had less than the meter counted."""
    w, last, first = _story(env, SILENT, points, then)
    [told] = _told(w, first)
    assert (told["from"], told["to"]) == (_z(local(2026, 9, 15, 14)), _z(SILENT))
    fixed = _corrected(w, last)
    assert told["amount"] == missing == str(Decimal(fixed["kwh"]) - Decimal(last["kwh"]))
    counted = Decimal(first["snapshot"]["meters"][0]["end"]["reading_kwh"]) - 24
    assert Decimal(fixed["kwh"]) + Decimal(first["kwh"]) == counted, "together all that the meter counted since the first of the month"


def test_a_meter_that_goes_on_reporting_is_not_told(env):  # noqa: F811
    """The quarter hour was full when the last bill was issued: nothing came into it later."""
    w = World(env)
    w.hand_over(SILENT)
    issue(w, last_bill(w, w.old))
    assert _told(w, last_bill(w, w.new, "2026-09-15", "2026-09-30")) == []


@pytest.mark.parametrize("over", [4, -4], ids=["the last bill was rounded down", "the last bill was rounded up"])
def test_the_rounding_of_the_last_bill_hides_nothing(env, over):  # noqa: F811
    """350.004 or 349.996 by 14:00, and 350.00 on the bill either way. Nothing by 14:05, and 3.750 in the quarter hour in the end: 1.250 of them are of whoever left."""
    w, noon = World(env, until=local(2026, 9, 15, 13, 45)), 374_000 + over
    feed(w.store, w.mid, [(local(2026, 9, 15, 14), noon), (SILENT, noon)])
    w.hand_over(SILENT)
    last = issue(w, last_bill(w, w.old))
    assert last["kwh"] == "350.00"
    feed(w.store, w.mid, [(local(2026, 9, 15, 14, 10), noon + 3_749), (local(2026, 9, 15, 14, 15), noon + 3_750), (local(2026, 9, 15, 15), noon + 4_500)])
    [told] = _told(w, last_bill(w, w.new, "2026-09-15", "2026-09-30"))
    fixed = _corrected(w, last)
    assert (told["amount"], fixed["kwh"]) == ("1.25", "351.25")


def test_days_that_were_deleted_do_not_hide_the_hours_after_them(env):  # noqa: F811
    """The last bill began where the meter had stopped before it, on the 10th at 14:05. Years later the quarter hours of that day are gone, so nobody can say what
    came into the last quarter hour; those of the day of the turnover are kept, and from 14:05 to 18:15 there are 12.500."""
    w, stop, at = World(env, until=local(2026, 9, 10, 14)), local(2026, 9, 10, 14, 5), local(2026, 9, 15, 18, 15)
    feed(w.store, w.mid, [(stop, 254_083)])
    issue(w, last_bill(w, w.old, "2026-09-01", "2026-09-10"))
    feed(w.store, w.mid, [(local(2026, 9, 10, 15) + HOUR * h, 255_000 + 1_000 * h) for h in range(120)] + [(SILENT, 374_250)])
    w.hand_over(at)
    last = issue(w, last_bill(w, w.old, "2026-09-11", "2026-09-15"))
    assert last["snapshot"]["meters"][0]["start"]["kind"] == "carried"
    feed(w.store, w.mid, [(at + HOUR * h, 386_750 + 1_000 * h) for h in range(380)])
    first = last_bill(w, w.new, "2026-09-15", "2026-09-30")

    def amounts(now: dt.datetime) -> list[str]:
        p, cm = provider(w.db, w.settings, now)
        try:
            with w.db.connection(mode="read") as conn:
                bill = conn.execute("SELECT * FROM energy_bills WHERE id = ?", (first["id"],)).fetchone()
                return [x["amount"] for x in bill_unbilled.read(eb.KIND, conn, p, bill, first["snapshot"]) if x["bill"]]
        finally:
            cm.__exit__(None, None, None)

    assert amounts(local(2026, 10, 2)) == ["12.67"]
    assert energy_sampler.retention(w.db, w.settings, ts(YEARS_LATER))["removed"]["intervals"] > 0
    assert amounts(YEARS_LATER) == ["12.50"]


def _show(world, hour: float, used: float) -> None:  # noqa: F811
    """`used` hours of use by this hour of the month."""
    world.store.apply([st.Sample(world.mid, world.start + round(hour * 3600), world.raw(world.base + round(used * world.hour)), 100 * world.limit)], TZ)


@pytest.mark.parametrize("quiet, start, day, billed", [
    (239.5, "2026-10-01", dt.date(2026, 10, 10), 239.5),
    (578.5, "2026-10-15", dt.date(2026, 10, 25), 242.5),
], ids=["an ordinary day", "the hour that comes twice when the clock changes"])
def test_electricity_and_water(world, monkeypatch, quiet, start, day, billed):  # noqa: F811
    """1 hour of use in every hour (10 kWh, or 50 L) until the half hour, nothing by five minutes after it, and 3 in the quarter hour in the end. The customer
    left at that minute, so 1 of the 3 is on no bill. The clock goes back at the hour 578 of October: 01:35 is then for the second time,
    10 days and 2.5 hours after the beginning of the 15th."""
    k, now = {"kwh": "energy", "m3": "water"}[world.q], dt.datetime(2026, 11, 10, tzinfo=dt.timezone.utc)
    for module in (eb, wb):
        monkeypatch.setattr(module, "now_utc", lambda: now)
    wb.set_now(now.timestamp())  # the fixture resets it
    for h in range(world.at + 1, int(quiet) + 1):
        _show(world, h, h)
    _show(world, quiet, quiet)
    _show(world, quiet + 1 / 12, quiet)
    new, at = world.account("next one"), dt.datetime.fromtimestamp(world.start + round((quiet + 1 / 12) * 3600), dt.timezone.utc)
    with world.db.connection() as conn:
        account_span.write(conn, k, world.aid, account_span.Span(None, day, None, at))
        account_span.write(conn, k, new, account_span.Span(day, None, at, None))
    last = world.issue(world.draft({"from": start, "to": day.isoformat()}))
    assert last[world.q] == world.text(billed)
    _show(world, quiet + 0.25, quiet + 3)
    for h in range(int(quiet) + 1, int(quiet) + 200):
        _show(world, h, h + 2.75)
    first = world.draft({"from": day.isoformat(), "to": (day + dt.timedelta(days=4)).isoformat()}, new)
    [told] = world.said(first)["unbilled_hours"]
    fixed = world.correct(last)
    assert (told["amount"], fixed[world.q]) == (world.text(1), world.text(billed + 1))


def test_a_meter_that_was_replaced_in_the_same_quarter_hour(env):  # noqa: F811
    """The old meter showed 3 kWh more when it was taken down at 14:10, and the new one counted 0.500 by 14:15. 0.250, 3 and 0.500 in the quarter hour: 1.250
    of the 3.750 are of whoever left at 14:05, and 0.083 were on the bill."""
    w = World(env, until=local(2026, 9, 15, 14))
    feed(w.store, w.mid, [(SILENT, 374_250)])
    w.hand_over(SILENT)
    last = issue(w, last_bill(w, w.old))
    ok(w.c.post(f"{E}/meters/{w.mid}/replace", json={"revision": ok(w.c.get(f"{E}/meters/{w.mid}"))["revision"], "at": local(2026, 9, 15, 14, 10).isoformat(), "confirm": True,
                                                      "old_final_reading_kwh": 377.25, "new_start_reading_kwh": 0, "ratio": 1}))
    feed(w.store, w.mid, [(local(2026, 9, 15, 14, 15) + HOUR * h, 500 + 1_000 * h) for h in range(380)])
    [told] = _told(w, last_bill(w, w.new, "2026-09-15", "2026-09-30"))
    fixed = _corrected(w, last)
    assert (last["kwh"], told["amount"], fixed["kwh"]) == ("350.08", "1.17", "351.25")


@pytest.mark.parametrize("sign, billed, fixed", [("+", "700.17", "702.50"), ("-", "0.00", "0.00")])
def test_a_sum_of_meters(env, sign, billed, fixed):  # noqa: F811
    """An account of several meters, as a virtual meter is billed: each of its meters is told by its own name, with what it counted itself."""
    w = World(env, until=local(2026, 9, 15, 14))
    other = add_meter(w.db, "second")
    feed(w.store, other, [(local(2026, 8, 31) + dt.timedelta(minutes=15 * n), 250 * n) for n in range(15 * 96 + 57)])
    for mid in (w.mid, other):
        feed(w.store, mid, [(SILENT, 374_250)])
    names = {n: energy_account(w.c, n, f"[מונה] {sign} [second]", w.tariff["id"]) for n in ("out", "in")}
    with w.db.connection() as conn:
        account_span.write(conn, "energy", names["out"], account_span.Span(None, TURNOVER_DAY, None, SILENT.astimezone(dt.timezone.utc)))
        account_span.write(conn, "energy", names["in"], account_span.Span(TURNOVER_DAY, None, SILENT.astimezone(dt.timezone.utc), None))
    last = issue(w, last_bill(w, names["out"]))
    for mid in (w.mid, other):
        feed(w.store, mid, [(local(2026, 9, 15, 14, 10), 377_500)] + [(local(2026, 9, 15, 18, 15) + HOUR * h, 389_750 + 1_000 * h) for h in range(380)])
    told = _told(w, last_bill(w, names["in"], "2026-09-15", "2026-09-30"))
    assert {t["meter"]["name"]: t["amount"] for t in told} == {"מונה": "1.17", "second": "1.17"}
    assert (last["kwh"], _corrected(w, last)["kwh"]) == (billed, fixed)
