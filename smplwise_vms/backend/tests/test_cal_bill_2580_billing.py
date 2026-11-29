"""CAL-BILL-2580 - the billing, transit and WhatsApp findings of the fourth deep review of 2.57 (docs/review/DEEP-REVIEW-2572-COMMS-UTILITIES.md):

* CU4-04 a bill computed or corrected after the raw readings of its start were pruned said "the opening reading is the first reading
  captured ... consumption before it was not measured and not billed" although the amount includes it (owner decision a: a note of its
  own - the period's raw readings are no longer kept, the consumption is the quarter-hour data);
* CU4-09 a fixed-price (or water) bill of a very old window with a non-midnight edge ended in an unhandled ValueError (HTTP 500);
* CU4-15 bus times around local midnight asked only one service day's stop ids;
* CU4-16 no WhatsApp sender reserved its pacing slot before sending (two senders could pass the same gap / hourly cap);
* CU4-17 small display items: the water "amount so far" rounding, the VAT rate printed without decimals (frontend), the formula
  multiplier rounded to 6 decimals (frontend - unit-cal-bill-2580.spec.ts).
Fakes and the real stores only; no device, no network."""
from __future__ import annotations

import datetime as dt
import threading
from decimal import Decimal
from types import SimpleNamespace
from zoneinfo import ZoneInfo

import pytest

from energy_billing_world import FakeReadings, utc
from smplwise.services import energy_billing as eb
from smplwise.services import energy_pricing as px
from smplwise.services import messaging_accounts as ma
from smplwise.services import messaging_runtime as mr
from smplwise.services import water_billing as wb
from smplwise.services.energy_consumption import meter_window
from smplwise.services.transit import provider as tp
from test_energy_bill_opening_reading import _draft, _meter, iso
from test_energy_store import add_meter, feed, local, ts
from test_water_billing_s3 import API as WAPI, account as w_account, app, setup_billing  # noqa: F401 - fixtures

API = "/api/v1/energy"
UTC = dt.timezone.utc
TZ = ZoneInfo("Asia/Jerusalem")


# ---------------------------------------------------------------- CU4-04: a pruned opening is not a first reading

class PrunedReadings(FakeReadings):
    """The store after `raw_retention_days`: the raw readings before `pruned_before` are gone (reading_at no longer sees them) while
    the quarter-hour buckets (consumption) still hold the whole period."""

    def __init__(self, pruned_before: dt.datetime) -> None:
        super().__init__()
        self.pruned_before = pruned_before

    def reading_at(self, meter_id, at):
        keep = self.m[meter_id].readings
        self.m[meter_id].readings = [r for r in keep if r[0] >= self.pruned_before]
        try:
            return super().reading_at(meter_id, at)
        finally:
            self.m[meter_id].readings = keep


def test_an_opening_whose_raw_readings_were_pruned_is_not_called_a_first_reading():
    r = PrunedReadings(pruned_before=utc(2026, 9, 16))
    r.add_meter("m", "מזגן")
    r.linear("m", utc(2026, 7, 1), utc(2026, 10, 5), 100_000, 1_000)  # 1 kWh an hour, all summer
    w = meter_window(r, "m", [utc(2026, 7, 31, 21), utc(2026, 9, 30, 21)])  # 1.8 - 1.10 local, corrected on 15.12
    assert w.start.kind == "pruned" and w.start.reading_wh is None, w.start  # 2.57: "first_reading" at 16.9
    assert w.wh == 61 * 24 * 1_000  # the money: the whole period, from the quarter-hour data
    notes = eb._opening_notes("m", "מזגן", w, w.start.kind, Decimal(w.wh) / 1000, "Asia/Jerusalem")
    assert [n["code"] for n in notes] == ["readings_pruned"]  # never opening_first_reading / reading_difference / opening_unknown
    assert "לא נשמרות" in notes[0]["text_he"] and "no longer kept" in notes[0]["text_en"]


def test_a_meter_added_during_the_period_still_opens_with_its_first_reading():
    r = PrunedReadings(pruned_before=utc(2000, 1, 1))  # nothing pruned
    r.add_meter("m", "מזגן")
    r.linear("m", utc(2026, 9, 10, 11), utc(2026, 10, 5), 500_000, 1_000)
    w = meter_window(r, "m", [utc(2026, 7, 31, 21), utc(2026, 9, 30, 21)])
    assert w.start.kind == "first_reading" and w.start.at == utc(2026, 9, 10, 11)


@pytest.fixture()
def pruned_world(settings, monkeypatch):
    from fastapi.testclient import TestClient

    from smplwise.db import Database
    from smplwise.main import create_app
    from smplwise.services import energy_billing_pdf as pdfseam
    from smplwise.services import energy_store as st
    from smplwise.services.energy_billing_provider import set_provider

    set_provider(None)
    pdfseam.set_renderer(None)
    monkeypatch.setattr(eb, "now_utc", lambda: dt.datetime(2026, 9, 11, 9, 0, tzinfo=UTC))
    monkeypatch.setattr(eb, "AUTO_EVERY_S", 10**9)
    c = TestClient(create_app(settings))
    assert c.get("/api/v1/me").status_code == 200
    db = Database(settings.db_path)
    store = st.store_for(settings)
    ac = add_meter(db, "מזגן סטודיו", created="2026-07-01T00:00:00Z")  # an old meter: it reported long before the period
    points, t, v = [], local(2026, 8, 25), 500_000
    while t <= local(2026, 9, 11, 6):
        points.append((t, v))
        t += dt.timedelta(hours=3)
        v += 3_000
    feed(store, ac, points)
    tar = c.post(f"{API}/tariffs", json={"name": "כללי", "price": "0.5000", "price_mode": "ex_vat", "effective_from": "2025-01-01"})
    assert c.post(f"{API}/vat-rates", json={"effective_from": "2025-01-01", "rate_percent": "18"}).status_code == 201
    cust = c.post(f"{API}/customers", json={"name": "לקוח בדיקה"})
    acc = c.post(f"{API}/accounts", json={"name": "יחידה", "customer_id": cust.json()["id"], "formula": {"text": "[מזגן סטודיו]"}, "tariff_id": tar.json()["id"],
                                          "period_months": 1, "period_anchor_day": 1, "first_period_start": "2026-09-04", "auto_mode": "off"})
    assert acc.status_code == 201, acc.text
    yield c, store, ac, acc.json()
    pdfseam.set_renderer(None)


def test_a_bill_recomputed_after_the_raw_readings_were_pruned_says_so_and_bills_the_same(pruned_world):
    c, store, ac, acc = pruned_world
    b = _draft(c, acc["id"])
    before = _meter(b, ac)
    assert before["start"]["kind"] in ("reading", "interpolated") and before["start"]["at"] == iso(local(2026, 9, 4))
    store.prune(raw_before=ts(local(2026, 9, 7)), intervals_before=0, daily_before=dt.date(2000, 1, 1))  # raw_retention_days passed
    r = c.post(f"{API}/bills/{b['id']}/recalculate", json={"row_version": b["row_version"]})
    assert r.status_code == 200, r.text
    after = _meter(r.json(), ac)
    assert after["consumption_kwh"] == before["consumption_kwh"]  # the money never changed
    assert after["start"] == {"at": iso(local(2026, 9, 4)), "reading_kwh": None, "kind": "pruned"}  # 2.57: first_reading at 07.09 00:00
    codes = [n["code"] for n in r.json()["snapshot"]["notes"]]
    assert "readings_pruned" in codes
    assert not {"opening_first_reading", "reading_difference", "opening_unknown"} & set(codes), codes


# ---------------------------------------------------------------- CU4-09: an old window with a non-midnight edge

def _edge(*_a, **_k):
    raise ValueError("edge_not_day_aligned")  # what EnergyStore.consumption raises for such a window (daily totals only)


def test_a_fixed_price_bill_whose_window_the_daily_totals_cannot_answer_is_a_clear_422(pruned_world, monkeypatch):
    c, _store, _ac, acc = pruned_world
    monkeypatch.setattr(eb, "meter_window", _edge)
    r = c.post(f"{API}/accounts/{acc['id']}/bills", json={"period": {"from": "2026-09-04", "to": "2026-09-30"}, "client_request_id": "y" * 32})
    assert r.status_code == 422, r.text  # 2.57: an unhandled ValueError (500; the automatic pass stored `internal` for ever)
    assert r.json()["code"] == "needs_interval_data"


def test_a_water_bill_whose_window_the_daily_totals_cannot_answer_is_a_clear_422(app, monkeypatch):  # noqa: F811
    c, settings = app
    ids = setup_billing(c, settings)
    acc = w_account(c, ids, "דירה 12", {"m": ids["apt"]})
    monkeypatch.setattr(wb, "meter_window", _edge)
    r = c.post(f"{WAPI}/accounts/{acc['id']}/bills", json={"period": {"from": "2026-09-01", "to": "2026-09-30"}, "client_request_id": "req-000009"})
    assert r.status_code == 422, r.text
    assert r.json()["code"] == "needs_interval_data"


def test_the_existing_store_rule_behind_it_still_holds(settings):
    from smplwise.db import Database
    from smplwise.services import energy_provider as ep
    from smplwise.services import energy_store as st

    db = Database(settings.db_path)
    db.migrate()
    store = st.store_for(settings)
    mid = add_meter(db)
    feed(store, mid, [(local(2026, 1, 1), 1_000), (local(2026, 1, 2), 2_000)])
    with db.connection(mode="read") as conn:
        p = ep.EnergyProvider(conn, store, now=dt.datetime(2029, 1, 1, tzinfo=UTC).timestamp())  # the quarter-hour data long gone
        with pytest.raises(ValueError):
            p.consumption(mid, local(2026, 1, 1, 6), local(2026, 1, 2))


# ---------------------------------------------------------------- CU4-17: the water "amount so far" rounds like the bill

def _piece(price: Decimal, mode: str, rate: Decimal):
    return SimpleNamespace(vat=SimpleNamespace(rate=rate, id="v"), price=SimpleNamespace(mode=mode, id="p"), start=dt.date(2026, 9, 1), end=dt.date(2026, 10, 1))


@pytest.mark.parametrize("water,sewage,mode", [("1.0033", "0", "ex_vat"), ("10.2033", "5.1077", "ex_vat"), ("7.4999", "2.0001", "inc_vat")])
def test_the_water_amount_so_far_is_the_bill_total_of_the_same_volume(water, sewage, mode):
    m3, rate = Decimal("100.000"), Decimal("18")
    price = wb.WaterPrice("v1", dt.date(2026, 1, 1), Decimal(water), Decimal(sewage), mode)
    lines = [wb._line(_piece(price.water, mode, rate), "water", m3, price.water)]
    if price.sewage > 0:
        lines.append(wb._line(_piece(price.sewage, mode, rate), "sewage", m3, price.sewage))
    bill_total = wb._totals(lines)["total"]
    assert wb._amount_like_bill(m3, price, rate) == bill_total
    old = str(px.r2(m3 * Decimal(wb._inc_vat(price.water, price.sewage, mode, rate))))
    if (water, mode) == ("1.0033", "ex_vat"):
        assert old != bill_total  # 2.57: 118.00 against the bill's 118.39


# ---------------------------------------------------------------- CU4-15: bus times around local midnight

class Days:
    """A Stride fake: each service day has its own stop ids (the daily snapshot); rides are listed per stop id."""

    def __init__(self, ids_by_day: dict[str, list[int]], rides: dict[int, list[str]]) -> None:
        self.ids_by_day, self.rides, self.calls = ids_by_day, rides, []

    def __call__(self, path, params):
        self.calls.append((path, dict(params)))
        if path == "/gtfs_stops/list":
            return [{"id": i, "code": params["code"], "date": params["date_from"]} for i in self.ids_by_day.get(params["date_from"], [])]
        if path == "/gtfs_ride_stops/list":
            out = []
            for sid in str(params["gtfs_stop_ids"]).split(","):
                for n, at in enumerate(self.rides.get(int(sid), [])):
                    if params["arrival_time_from"] <= at <= params["arrival_time_to"]:
                        out.append({"gtfs_ride_id": int(sid) * 100 + n, "arrival_time": at.replace("Z", "+00:00"), "pickup_type": 0, "gtfs_route__route_short_name": "18",
                                    "gtfs_route__agency_name": "דן", "gtfs_route__route_long_name": "א<->ב-תל אביב-1#", "gtfs_route__line_ref": 1})
            return out
        raise AssertionError(path)


def _at(day, hh, mm):
    return dt.datetime(2026, 11, day, hh, mm, tzinfo=TZ).astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def test_a_window_across_midnight_asks_both_service_days():
    fake = Days({"2026-11-29": [101], "2026-11-30": [201]}, {101: [_at(29, 23, 40)], 201: [_at(30, 0, 15)]})
    prov = tp.ScheduledProvider(fake, TZ)
    start = dt.datetime(2026, 11, 29, 23, 30, tzinfo=TZ)
    rows = prov.arrivals(33323, start, start + dt.timedelta(minutes=75))
    assert [r["at"] for r in rows] == [_at(29, 23, 40), _at(30, 0, 15)]  # 2.57: the 00:15 ride of the next service day was missing


def test_just_after_midnight_the_late_rides_of_the_previous_day_stay():
    fake = Days({"2026-11-29": [101], "2026-11-30": [201]}, {101: [_at(30, 0, 40)], 201: [_at(30, 6, 0)]})
    prov = tp.ScheduledProvider(fake, TZ)
    start = dt.datetime(2026, 11, 30, 0, 20, tzinfo=TZ)
    rows = prov.arrivals(33323, start, start + dt.timedelta(minutes=60))
    assert [r["at"] for r in rows] == [_at(30, 0, 40)]  # 2.57: dropped at 00:00 (only the new day's ids were asked)


def test_a_day_time_window_still_asks_one_day_once(monkeypatch):
    fake = Days({"2026-11-29": [101]}, {101: [_at(29, 10, 0)]})
    prov = tp.ScheduledProvider(fake, TZ)
    start = dt.datetime(2026, 11, 29, 9, 30, tzinfo=TZ)
    prov.arrivals(33323, start, start + dt.timedelta(minutes=75))
    prov.arrivals(33323, start + dt.timedelta(minutes=1), start + dt.timedelta(minutes=76))
    assert sum(1 for p, _ in fake.calls if p == "/gtfs_stops/list") == 1
    with pytest.raises(tp.UnknownStop):
        tp.ScheduledProvider(Days({}, {}), TZ).arrivals(99999, start, start + dt.timedelta(minutes=60))


def test_a_missing_next_day_snapshot_is_not_asked_on_every_pass(monkeypatch):
    clock = {"t": 1000.0}
    monkeypatch.setattr(tp, "MONO", lambda: clock["t"])
    fake = Days({"2026-11-29": [101]}, {101: [_at(29, 23, 40)]})
    prov = tp.ScheduledProvider(fake, TZ)
    start = dt.datetime(2026, 11, 29, 23, 30, tzinfo=TZ)
    for k in range(3):
        prov.arrivals(33323, start, start + dt.timedelta(minutes=75))
        clock["t"] += 30
    asked = [a["date_from"] for p, a in fake.calls if p == "/gtfs_stops/list"]
    assert asked == ["2026-11-29", "2026-11-30"]  # the next day once, not every 30 s
    clock["t"] += tp.EMPTY_RETRY_S
    prov.arrivals(33323, start, start + dt.timedelta(minutes=75))
    assert [a["date_from"] for p, a in fake.calls if p == "/gtfs_stops/list"][-1] == "2026-11-30"


# ---------------------------------------------------------------- CU4-16: the pacing slot is reserved before the send

T0 = dt.datetime(2026, 11, 29, 9, 0, tzinfo=UTC)
PACE = ma.Pacing(min_gap_s=15, jitter_s=0, per_hour=30, per_day=150)


def test_two_senders_at_the_same_instant_cannot_both_pass_the_gap():
    ledger = ma.MemorySendLedger()
    a, b = ma.PacingGate(ledger), ma.PacingGate(ledger)  # two senders, each with its own gate (tickets, notifications ...)
    d1, r1 = a.reserve(account_key="entry:a", pacing=PACE, use_key="tickets.messages", recipient_key="r1", kind="message", now=T0)
    d2, r2 = b.reserve(account_key="entry:a", pacing=PACE, use_key="notify.whatsapp", recipient_key="r2", kind="message", now=T0)
    assert d1.allowed and r1 is not None
    assert not d2.allowed and d2.reason == "gap" and r2 is None  # 2.57: check / send / record - both passed in the same second
    a.release(r1)  # the first send provably did not leave
    d3, r3 = b.reserve(account_key="entry:a", pacing=PACE, use_key="notify.whatsapp", recipient_key="r2", kind="message", now=T0)
    assert d3.allowed and len(ledger.rows) == 1


def test_reservations_on_the_shared_table_are_atomic_across_threads(settings):
    from smplwise.db import Database

    db = Database(settings.db_path)
    db.migrate()
    pace = ma.Pacing(min_gap_s=1, jitter_s=0, per_hour=1, per_day=150)
    ok: list[bool] = []
    start = threading.Barrier(6)

    def sender(i: int) -> None:
        gate = ma.PacingGate(mr.DbSendLedger(db))
        start.wait()
        d, _r = gate.reserve(account_key="entry:a", pacing=pace, use_key=f"use{i}", recipient_key=f"r{i}", kind="message", now=T0 + dt.timedelta(seconds=i * 5))
        ok.append(d.allowed)

    threads = [threading.Thread(target=sender, args=(i,)) for i in range(6)]
    for t in threads:
        t.start()
    for t in threads:
        t.join(30)
    assert sorted(ok) == [False] * 5 + [True]  # the hourly cap of one: exactly one of six concurrent senders leaves
    with db.connection(mode="read") as conn:
        assert conn.execute("SELECT COUNT(*) FROM messaging_send_ledger WHERE account_key = 'entry:a'").fetchone()[0] == 1


def test_a_send_that_did_not_leave_gives_its_slot_back_on_the_shared_table(settings):
    from smplwise.db import Database

    db = Database(settings.db_path)
    db.migrate()
    gate = ma.PacingGate(mr.DbSendLedger(db))
    d, r = gate.reserve(account_key="entry:b", pacing=PACE, use_key="u", recipient_key="r", kind="message", now=T0)
    assert d.allowed and r is not None and r.ledger_id is not None
    gate.release(r)
    with db.connection(mode="read") as conn:
        assert conn.execute("SELECT COUNT(*) FROM messaging_send_ledger WHERE account_key = 'entry:b'").fetchone()[0] == 0
    held = gate.hold(account_key="entry:b", use_key="u", recipient_key="r", kind="message", now=T0)
    assert not gate.check(account_key="entry:b", pacing=PACE, recipient_key="r2", kind="message", now=T0 + dt.timedelta(seconds=5)).allowed
    assert held.ledger_id is not None
