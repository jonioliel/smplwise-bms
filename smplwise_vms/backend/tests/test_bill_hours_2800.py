"""TURNOVER-HOUR-AND-CARD-2800, the bill: a day that is split between two accounts of one meter (docs/changes/TURNOVER-HOUR-AND-CARD-2800.md).

On the real readings store: the two parts add up to the day to the watt-hour, also in the middle of a quarter hour and on the days the clock
changes; each side pays the prices of its own hours; an account without an hour is as it was, to the letter. The expected numbers are
counted by hand; every name is invented."""
from __future__ import annotations

import datetime as dt
import json
import re
from decimal import Decimal

import pytest
from test_energy_store import TZ, add_meter, env, feed, local, provider, ts  # noqa: F401 - `env` is the shared fixture

from smplwise.services import account_span, bill_pdf_html, energy_sampler
from smplwise.services import energy_billing as eb
from smplwise.services import energy_meters as meters
from smplwise.services import energy_periods as per
from smplwise.services.bill_pdf_model import BillSnapshot
from smplwise.services.energy_consumption import between, meter_window

UTC = dt.timezone.utc
DAY = dt.date(2026, 9, 15)
SPRING, AUTUMN = dt.date(2026, 3, 27), dt.date(2026, 10, 25)


def uneven(store, mid: str, day: dt.date) -> None:
    """A reading every quarter hour from the day before to the day after, and no two of them alike."""
    at, wh = ts(local(day.year, day.month, day.day)) - 86400, 1_000_000
    end = at + 3 * 86400
    points = []
    while at <= end:
        points.append((at, wh))
        wh += 101 + (at // 900 * 7919) % 613
        at += 900
    feed(store, mid, points)


@pytest.mark.parametrize("day", [DAY, SPRING, AUTUMN])
def test_the_two_parts_add_up_to_the_day_to_the_watt_hour(env, day):  # noqa: F811
    db, store, settings = env
    mid = add_meter(db)
    uneven(store, mid, day)
    p, cm = provider(db, settings, local(2026, 12, 1))
    try:
        a, b = (x.astimezone(UTC) for x in per.utc_window(per.Period(day, day + dt.timedelta(days=1)), "Asia/Jerusalem"))
        first = a - dt.timedelta(days=1)
        whole, both = p.consumption(mid, a, b).wh, p.consumption(mid, first, b).wh
        for minute in range(1, int((b - a).total_seconds()) // 60, 43):
            at = a + dt.timedelta(minutes=minute)
            assert between(p, mid, a, at).wh + between(p, mid, at, b).wh == whole, at
            assert between(p, mid, first, at).wh + between(p, mid, at, b).wh == both, at
            left, right = meter_window(p, mid, [first, a, at]), meter_window(p, mid, [at, b])
            assert left.wh + right.wh == both, at
            assert left.end.at == right.start.at == at and left.end.reading_wh == right.start.reading_wh
    finally:
        cm.__exit__(None, None, None)


def test_a_quarter_hour_that_is_cut_is_split_by_time(env):  # noqa: F811
    db, store, settings = env
    mid = add_meter(db)
    feed(store, mid, [(local(2026, 9, 15, 13, 45), 0), (local(2026, 9, 15, 14), 700), (local(2026, 9, 15, 14, 15), 1_600), (local(2026, 9, 15, 14, 30), 1_900)])
    p, cm = provider(db, settings, local(2026, 9, 16))
    try:
        # 14:05 is a third of the quarter hour: 700 + 300 for who leaves, 600 + 300 for who enters
        cut = local(2026, 9, 15, 14, 5)
        assert (between(p, mid, local(2026, 9, 15, 13, 45), cut).wh, between(p, mid, cut, local(2026, 9, 15, 14, 30)).wh) == (1_000, 900)
    finally:
        cm.__exit__(None, None, None)


# ================================================================ the bills of the two

class World:
    """One meter that uses 1 kWh in every hour, but 5 in the hour from 17:00 of the day; an account of who left and one of who entered."""

    def __init__(self, env, tou: bool = False, until: dt.datetime = local(2026, 10, 1, 1)) -> None:  # noqa: F811
        from fastapi.testclient import TestClient

        from smplwise.main import create_app
        from test_energy_tou_billing import definition

        self.db, self.store, self.settings = env
        self.c = TestClient(create_app(self.settings))
        assert self.c.get("/api/v1/me").status_code == 200
        self.mid = add_meter(self.db, "מונה")
        at, wh, points = local(2026, 8, 31, 0).astimezone(UTC), 0, []
        while at <= until:
            points.append((at, wh))
            here = at.astimezone(TZ)
            wh += 1_250 if here.date() == DAY and here.hour == 17 else 250
            at += dt.timedelta(minutes=15)
        feed(self.store, self.mid, points)
        api = "/api/v1/energy"
        price = {"kind": "tou", "definition": definition()} if tou else {"price": "0.5000"}
        self.tariff = self._ok(self.c.post(f"{api}/tariffs", json={"name": "תעריף", **price, "price_mode": "ex_vat", "effective_from": "2026-01-01"}))
        self._ok(self.c.post(f"{api}/vat-rates", json={"effective_from": "2025-01-01", "rate_percent": "18"}))
        self.old, self.new = (self._account(n, d) for n, d in (("עוזב", "2026-09-01"), ("נכנס", DAY.isoformat())))

    @staticmethod
    def _ok(r) -> dict:
        assert r.status_code == 201, r.text
        return r.json()

    def _account(self, name: str, first: str) -> str:
        who = self._ok(self.c.post("/api/v1/energy/customers", json={"name": name}))
        return self._ok(self.c.post("/api/v1/energy/accounts", json={"name": name, "customer_id": who["id"], "formula": {"text": "[מונה]"}, "tariff_id": self.tariff["id"], "period_months": 1,
                                                                    "period_anchor_day": 1, "first_period_start": first, "auto_mode": "off"}))["id"]

    def hand_over(self, at: dt.datetime) -> None:
        at = at.astimezone(UTC)
        with self.db.connection() as conn:
            account_span.write(conn, "energy", self.old, account_span.Span(None, DAY, None, at))
            account_span.write(conn, "energy", self.new, account_span.Span(DAY, None, at, None))

    def bill(self, account: str, first: dt.date, last: dt.date, **more) -> dict:
        p, cm = provider(self.db, self.settings, local(2026, 10, 2))
        try:
            with self.db.connection(mode="read") as conn:
                return eb.compute(conn, p, eb.get_account(conn, account), per.Period(first, last + dt.timedelta(days=1)), now=local(2026, 10, 2).astimezone(UTC), **more).snapshot
        finally:
            cm.__exit__(None, None, None)

    def month(self, account: str, first: dt.date, last: dt.date, now: dt.datetime = local(2026, 10, 2)) -> dict:
        p, cm = provider(self.db, self.settings, now)
        try:
            with self.db.connection(mode="read") as conn:
                from smplwise.services import energy_formula as fx

                row = eb.get_account(conn, account)
                return eb.period_kwh(conn, p, row, per.Period(first, last + dt.timedelta(days=1)), fx.compile_formula(json.loads(row["formula_json"]), known=[self.mid]))
        finally:
            cm.__exit__(None, None, None)


SEP1, SEP30 = dt.date(2026, 9, 1), dt.date(2026, 9, 30)


@pytest.mark.parametrize("hour, minute, left, entered", [
    (14, 0, "350.00", "374.00"),  # 14 days of 24, and 14 hours; the rest of the month is 15 days, and 10 hours with 4 more in one of them
    (14, 7, "350.12", "373.88"),  # 7 minutes of 60: 0.11666...
    (17, 30, "355.50", "368.50"),  # half of the hour of 5
])
def test_a_day_is_split_between_the_two_bills(env, hour, minute, left, entered):  # noqa: F811
    w = World(env)
    at = local(2026, 9, 15, hour, minute)
    w.hand_over(at)
    old, new = w.bill(w.old, SEP1, DAY), w.bill(w.new, DAY, SEP30)
    assert (old["totals"]["kwh"], new["totals"]["kwh"]) == (left, entered)
    assert Decimal(left) + Decimal(entered) == Decimal("724.00")
    instant = eb._iso(at.astimezone(UTC))
    assert old["period"]["end_utc"] == new["period"]["start_utc"] == instant
    assert old["meters"][0]["end"]["at"] == new["meters"][0]["start"]["at"] == instant
    assert old["meters"][0]["end"]["reading_kwh"] == new["meters"][0]["start"]["reading_kwh"]
    said = f"15.09.2026 {hour:02d}:{minute:02d}"
    assert (old["period"]["to_time"], new["period"]["from_time"]) == (said[-5:], said[-5:]) and not {"from_time"} & set(old["period"]) and not {"to_time"} & set(new["period"])
    assert said in old["notes"][0]["text_he"] and old["notes"][0]["code"] == "final_bill"
    assert said in new["notes"][0]["text_he"] and new["notes"][0]["code"] == "begins_at"
    for b in (old, new):  # an estimate is said to be one, and of which quarter hour, on the paper too
        texts = [n["text_he"] for n in b["notes"] if n["code"] == "split_by_time"]
        assert texts == ([f"הערכה: {said} היא באמצע רבע שעה של מדידה, מ-14:00 עד 14:15. הצריכה של רבע השעה הזה חולקה לפי הזמן."] if minute % 15 else [])
        paper = re.sub("<[^>]+>", "", bill_pdf_html.build_html(BillSnapshot.from_billing_snapshot(b), False))
        assert ("הערכה: " + said in paper and "מ-14:00 עד 14:15" in paper) is bool(minute % 15)
    for b, line in ((old, f"01.09.2026</span> - <span class=\"n\">15.09.2026</span> בשעה <span class=\"n\">{said[-5:]}"), (new, f"15.09.2026</span> בשעה <span class=\"n\">{said[-5:]}</span> - <span class=\"n\">30.09.2026")):
        assert line in bill_pdf_html.build_html(BillSnapshot.from_billing_snapshot(b), False)
    # what is shown without a bill is the same part
    assert (w.month(w.old, SEP1, DAY)["kwh"], w.month(w.new, DAY, SEP30)["kwh"]) == (left, entered)


def test_a_meter_that_was_replaced_at_the_same_minute(env):  # noqa: F811
    """Each of the two has the reading of the meter that was there for him, and the two bills together have what was measured."""
    w = World(env, until=local(2026, 9, 15, 14))
    showed = 15 * 24 + 14.5  # half a kWh in the last five minutes; the meter began on 31 August
    r = w.c.post(f"/api/v1/energy/meters/{w.mid}/replace", json={
        "revision": w.c.get(f"/api/v1/energy/meters/{w.mid}").json()["revision"], "at": local(2026, 9, 15, 14, 5).isoformat(), "confirm": True,
        "old_final_reading_kwh": showed, "new_start_reading_kwh": 7})
    assert r.status_code == 200, r.text
    feed(w.store, w.mid, [(local(2026, 9, 15, 14, 15) + dt.timedelta(hours=h), 7_400 + 1_000 * h) for h in range(400)])
    whole = w.month(w.old, SEP1, SEP30)["kwh"]
    w.hand_over(local(2026, 9, 15, 14, 5))
    old, new = w.bill(w.old, SEP1, DAY), w.bill(w.new, DAY, SEP30)
    assert (old["meters"][0]["end"]["reading_kwh"], new["meters"][0]["start"]["reading_kwh"]) == ("374.500", "7.000")
    assert (old["meters"][0]["end"]["kind"], new["meters"][0]["start"]["kind"]) == ("reading", "reading")
    assert Decimal(old["totals"]["kwh"]) + Decimal(new["totals"]["kwh"]) == Decimal(whole)
    assert old["totals"]["kwh"] == "350.30", "that quarter hour has 0.5 and 0.4: a third of it, by the time"


@pytest.mark.parametrize("last, kind", [(local(2026, 9, 15, 14), "reading"), (local(2026, 9, 15, 11), "interpolated")])
@pytest.mark.parametrize("began", [90_000_000, 0])
def test_the_final_reading_that_nobody_typed_is_the_last_one_of_the_old_meter(env, began, last, kind):  # noqa: F811
    """No line is drawn from the old meter to the first number of the new one, whichever of the two is higher."""
    w = World(env, until=last)
    r = w.c.post(f"/api/v1/energy/meters/{w.mid}/replace", json={
        "revision": w.c.get(f"/api/v1/energy/meters/{w.mid}").json()["revision"], "at": local(2026, 9, 15, 14, 5).isoformat(), "confirm": True,
        "new_start_reading_kwh": began / 1000})
    assert r.status_code == 200, r.text
    feed(w.store, w.mid, [(local(2026, 9, 15, 14, 15) + dt.timedelta(hours=h), began + 400 + 1_000 * h) for h in range(400)])
    whole = w.month(w.old, SEP1, SEP30)["kwh"]
    w.hand_over(local(2026, 9, 15, 14, 5))
    old, new = w.bill(w.old, SEP1, DAY), w.bill(w.new, DAY, SEP30)
    end, start = old["meters"][0]["end"], new["meters"][0]["start"]
    assert (end["reading_kwh"], end["kind"]) == (f"{15 * 24 + last.hour}.000", kind)
    assert (start["reading_kwh"], start["kind"]) == (f"{began // 1000}.000", "reading")
    assert Decimal(old["totals"]["kwh"]) + Decimal(new["totals"]["kwh"]) == Decimal(whole)
    assert "allocated_by_time" not in {n["code"] for n in old["notes"]}, "nothing was measured from the last number of the old meter to the replacement"


def replaced_without_a_start(w: World, at: dt.datetime) -> None:
    """A replacement as 2.79 wrote it, without the first number of the new meter. Since METER-REPLACE-START-2800 the server asks for that number; the
    replacements that were written without it are still there, and a bill is still made of them."""
    with w.db.connection() as conn:
        epoch, _reason = meters.replace(conn, w.mid, meters.require(conn, w.mid)["revision"], at=at.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ"), final_wh=None,
                                        start_wh=None, new_ref=None, note=None, actor=None)
        meters.set_before(conn, epoch, *w.store.start_epoch(w.mid, at=ts(at), epoch_id=epoch, tz=TZ)["before"])


@pytest.mark.parametrize("last, kind", [(local(2026, 9, 15, 13, 45), "reading"), (local(2026, 9, 15, 11), "interpolated")])
@pytest.mark.parametrize("began", [90_000_000, 0])
@pytest.mark.parametrize("typed", [True, False])
def test_a_meter_that_is_replaced_soon_after_the_customer_leaves(env, began, typed, last, kind):  # noqa: F811
    """He left at 14:00, and the meter was replaced at 14:05 without its final reading. Both bills say the last number that was read on the old meter:
    no line is drawn to the first number of the new one, whether or not that was typed."""
    w = World(env, until=last)
    if typed:
        r = w.c.post(f"/api/v1/energy/meters/{w.mid}/replace", json={
            "revision": w.c.get(f"/api/v1/energy/meters/{w.mid}").json()["revision"], "at": local(2026, 9, 15, 14, 5).isoformat(), "confirm": True,
            "new_start_reading_kwh": began / 1000})
        assert r.status_code == 200, r.text
    else:
        replaced_without_a_start(w, local(2026, 9, 15, 14, 5))
    feed(w.store, w.mid, [(local(2026, 9, 15, 14, 15) + dt.timedelta(hours=h), began + 400 + 1_000 * h) for h in range(400)])
    whole = w.month(w.old, SEP1, SEP30)["kwh"]
    w.hand_over(local(2026, 9, 15, 14))
    old, new = w.bill(w.old, SEP1, DAY), w.bill(w.new, DAY, SEP30)
    end, start = old["meters"][0]["end"], new["meters"][0]["start"]
    shown = "373.750" if last.hour == 13 else "371.000"
    assert [(x["reading_kwh"], x["kind"]) for x in (end, start)] == [(shown, kind)] * 2
    assert Decimal(old["totals"]["kwh"]) + Decimal(new["totals"]["kwh"]) == Decimal(whole)
    assert old["totals"]["kwh"] == str(Decimal(shown).quantize(Decimal("0.01")) - 24), "the reading and the consumption are of one meter; it began on 31 August"
    assert not {"allocated_by_time", "reading_difference"} & {n["code"] for n in old["notes"]}


def test_a_meter_without_a_first_reading_that_is_replaced_at_the_same_minute(env):  # noqa: F811
    """Neither the final reading of the old meter nor the first one of the new meter was typed: each bill has the number that was read on its own meter."""
    w = World(env, until=local(2026, 9, 15, 14))
    replaced_without_a_start(w, local(2026, 9, 15, 14, 5))
    feed(w.store, w.mid, [(local(2026, 9, 15, 14, 15) + dt.timedelta(hours=h), 90_000_400 + 1_000 * h) for h in range(400)])
    w.hand_over(local(2026, 9, 15, 14, 5))
    old, new = w.bill(w.old, SEP1, DAY), w.bill(w.new, DAY, SEP30)
    assert (old["meters"][0]["end"]["reading_kwh"], new["meters"][0]["start"]["reading_kwh"]) == ("374.000", "90000.400")


def test_the_last_bill_can_be_asked_for_before_the_turnover_is_saved(env):  # noqa: F811
    w = World(env)
    at = local(2026, 9, 15, 14).astimezone(UTC)
    asked = w.bill(w.old, SEP1, DAY, final=True, until=at)
    w.hand_over(at)
    saved = w.bill(w.old, SEP1, DAY)
    assert asked["totals"] == saved["totals"] and asked["period"] == saved["period"] and asked["meters"] == saved["meters"]


def test_each_side_pays_the_prices_of_its_own_hours(env):  # noqa: F811
    """A turnover inside the peak hours: 15 September 2026 is a summer weekday, and the peak is 17:00 to 23:00."""
    w = World(env, tou=True)
    w.hand_over(local(2026, 9, 15, 17, 30))
    old, new = w.bill(w.old, DAY, DAY), w.bill(w.new, DAY, DAY)
    band = {k: {x["band"]["id"]: x["kwh"] for x in b["tou"]["by_band"]} for k, b in (("old", old), ("new", new))}
    assert band == {"old": {"offpeak": "17.00", "peak": "2.50"}, "new": {"offpeak": "1.00", "peak": "7.50"}}
    whole = sum(Decimal(b["totals"]["kwh"]) for b in (old, new))
    assert whole == Decimal("28.00")


def test_an_account_without_an_hour_is_as_it_was(env):  # noqa: F811
    w = World(env)
    before = w.bill(w.new, DAY, SEP30)
    with w.db.connection() as conn:
        account_span.write(conn, "energy", w.new, account_span.Span(DAY, None))
        assert [r[0] for r in conn.execute("SELECT key FROM settings WHERE key LIKE 'customers.account%'")] == [f"customers.account.energy.{w.new}"]
    after = w.bill(w.new, DAY, SEP30)
    assert after == before and before["period"]["start_utc"] == eb._iso(local(2026, 9, 15).astimezone(UTC))
    assert before["totals"]["kwh"] == "388.00"


def test_the_hour_is_said_only_on_the_first_and_the_last_day(env):  # noqa: F811
    """A period of the same account that does not touch the day begins and ends at midnight."""
    w = World(env)
    w.hand_over(local(2026, 9, 15, 14))
    aug = per.Period(dt.date(2026, 9, 1), dt.date(2026, 9, 10))
    with w.db.connection(mode="read") as conn:
        row = eb.get_account(conn, w.old)
        assert account_span.edges(conn, "energy", row, aug) == per.utc_window(aug, "Asia/Jerusalem")
        span = account_span.of(conn, "energy", w.old)
        noon, late = (local(2026, 9, 15, h).astimezone(UTC) for h in (12, 15))
        assert (span.over(noon, "Asia/Jerusalem"), span.over(late, "Asia/Jerusalem")) == (False, True)


def test_undoing_takes_the_hour_too(env):  # noqa: F811
    w = World(env)
    w.hand_over(local(2026, 9, 15, 14))
    with w.db.connection() as conn:
        for account in (w.old, w.new):
            account_span.write(conn, "energy", account, account_span.Span())
        assert conn.execute("SELECT COUNT(*) FROM settings WHERE key LIKE 'customers.account%'").fetchone()[0] == 0


# ================================================================ after the quarter hours are deleted

YEARS_LATER = local(2028, 12, 20)


def test_the_meter_is_replaced_in_the_quarter_hour_of_the_turnover(env):  # noqa: F811
    """14:05 the meter, 14:07 the customer. The quarter hour is 0.5 kWh of the old meter and 0.2 of the new one; 7 of its 15 minutes are of who
    leaves. Nothing of either meter is lost or counted twice, whichever of the two happened first."""
    w = World(env, until=local(2026, 9, 15, 14))
    noon = 1_000 * (15 * 24 + 14)  # the meter began on 31 August
    m = w.c.get(f"/api/v1/energy/meters/{w.mid}").json()
    r = w.c.post(f"/api/v1/energy/meters/{w.mid}/replace", json={"revision": m["revision"], "at": local(2026, 9, 15, 14, 5).isoformat(), "confirm": True,
                                                                "old_final_reading_kwh": (noon + 500) / 1000, "new_start_reading_kwh": 0})
    assert r.status_code == 200, r.text
    feed(w.store, w.mid, [(local(2026, 9, 15, 14, 15) + dt.timedelta(hours=h), 200 + 1_000 * h) for h in range(400)])
    whole = Decimal(w.month(w.old, SEP1, SEP30)["kwh"])
    for minute, left in ((3, "350.14"), (7, "350.33")):
        w.hand_over(local(2026, 9, 15, 14, minute))
        old, new = w.bill(w.old, SEP1, DAY), w.bill(w.new, DAY, SEP30)
        assert old["totals"]["kwh"] == w.month(w.old, SEP1, DAY)["kwh"] == left
        assert Decimal(old["totals"]["kwh"]) + Decimal(new["totals"]["kwh"]) == whole
        assert w.month(w.new, DAY, SEP30)["kwh"] == new["totals"]["kwh"]


def test_the_day_stays_split_when_the_quarter_hours_around_it_are_deleted(env):  # noqa: F811
    """After 26 months a day has only its total. The one that two customers share keeps its quarter hours, so each still has only his part, and
    a reading that is corrected then is in the parts too. After an undo it is a day like any other."""
    w = World(env)
    w.hand_over(local(2026, 9, 15, 14, 7))
    parts = [(w.old, SEP1, DAY, "350.12"), (w.new, DAY, SEP30, "373.88")]
    with w.db.connection(mode="read") as conn:
        a, b = ts(local(2026, 9, 15)), ts(local(2026, 9, 16))
        assert account_span.split_days(conn, "energy", TZ) == [(w.mid, a, b)], "one day, though it is written on both accounts"
    for again in (False, True):
        gone = energy_sampler.retention(w.db, w.settings, ts(YEARS_LATER))["removed"]["intervals"]
        assert (gone == 0) is again
        assert {x[0] for x in w.store.intervals(w.mid, 0, ts(YEARS_LATER))} == set(range(a, b, 900))
        for account, first, last, kwh in parts:
            assert w.month(account, first, last, YEARS_LATER)["kwh"] == kwh
    with w.db.connection() as conn:
        for account in (w.old, w.new):
            account_span.write(conn, "energy", account, account_span.Span())
    assert energy_sampler.retention(w.db, w.settings, ts(YEARS_LATER))["removed"]["intervals"] == 96
    assert w.month(w.old, SEP1, SEP30, YEARS_LATER)["kwh"] == "724.00", "the total of every day stays"


def test_a_day_without_its_quarter_hours_is_not_known_and_never_nothing(env):  # noqa: F811
    """They are not in a backup without the history file."""
    w = World(env)
    w.hand_over(local(2026, 9, 15, 14))
    with w.store.db.connection() as conn:
        conn.execute("DELETE FROM intervals")
    assert w.month(w.old, SEP1, DAY, YEARS_LATER)["kwh"] is None
    assert w.month(w.old, SEP1, dt.date(2026, 9, 14), YEARS_LATER)["kwh"] == "336.00"


def test_only_a_day_that_passed_on_can_be_cut(env):  # noqa: F811
    """Any other old day answers as before, also while its quarter hours are still there."""
    db, store, _settings = env
    mid = add_meter(db)
    uneven(store, mid, DAY)
    start, noon, end = ts(local(2026, 9, 14)), ts(local(2026, 9, 15, 12)), ts(local(2026, 9, 16))
    ask = lambda a, b, at: store.consumption(mid, a, b, tz=TZ, interval_floor=end + 86400, split=lambda m: [at] if m == mid else [])["wh"]  # noqa: E731
    for a, b in ((start, noon), (noon, end)):
        with pytest.raises(ValueError):
            ask(a, b, start)
        assert ask(a, b, noon) == store.consumption(mid, a, b, tz=TZ, interval_floor=None)["wh"] > 0
    assert ask(noon, noon + 3600, noon) == store.consumption(mid, noon, noon + 3600, tz=TZ, interval_floor=None)["wh"]
    assert ask(start, noon, noon) + ask(noon, end, noon) == ask(start, end, start)


def test_a_building_with_many_turnovers_is_still_cleaned(env):  # noqa: F811
    db, store, _settings = env
    mid, other = add_meter(db), add_meter(db)
    days = range(0, 3000 * 86400, 2 * 86400)
    with store.db.connection() as conn:
        for m in (mid, other):
            store._mid(conn, m, create=True)
        ids = {m: store._mid(conn, m, create=False) for m in (mid, other)}
        conn.executemany("INSERT INTO intervals(meter_id, bucket, wh, covered_s, quality) VALUES (?, ?, 1, 900, 0)", [(i, d) for i in ids.values() for d in range(0, 3000 * 86400, 86400)])
    gone = store.prune(raw_before=0, intervals_before=2000 * 86400, daily_before=dt.date(1970, 1, 1), keep_intervals=[(mid, d, d + 86400) for d in days])["intervals"]
    assert gone == 2000 + 1000, "all of one meter, and every second day of the other"
    assert [b for b, *_ in store.intervals(mid, 0, 2000 * 86400)] == list(range(0, 2000 * 86400, 2 * 86400))
