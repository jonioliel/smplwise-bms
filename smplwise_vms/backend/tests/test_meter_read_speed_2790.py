"""METER-READ-SPEED-2790: the consumption of all the meters is read in one go, and every number stays what it was.

`Before` below is the computation of 2.78, copied as it was: one connection and one read for each meter and window, every quarter hour
added in Python. The product must answer exactly what it answers, for meters that were reset, replaced, silent for days, calibrated, behind a
current transformer, restored from a backup, or that never reported; on the days the clock changes; at midnight and a second beside it; and
for a bill, a draft and an issued one. One difference is a failure. Fake readings only; no device."""
from __future__ import annotations

import datetime as dt
import random
import sqlite3
from decimal import Decimal
from typing import Any

import pytest
from fastapi.testclient import TestClient
from test_energy_integration import API as ENERGY, _draft, rid, world  # noqa: F401  (the real-store billing world)
from test_energy_manual_readings import _calibrate, iso
from test_energy_store import TZ, add_meter, local, ts

from smplwise.db import Database, new_id
from smplwise.services import energy_calibration as cal
from smplwise.services import energy_meters as em
from smplwise.services import energy_provider as ep
from smplwise.services import energy_store as st
from smplwise.services.energy_store import BUCKET_S, Sample, day_bounds, local_date

UTC = dt.timezone.utc
STEP = dt.timedelta(minutes=47)  # never on a quarter hour for long: every reading splits a bucket


# ---------------------------------------------------------------- the computation of 2.78

class Before:
    """What `EnergyStore.consumption` and `EnergyProvider` did up to 2.78 (here on one connection of its own: only the time differs)."""

    def __init__(self, store: st.EnergyStore, tz: Any = TZ) -> None:
        self.conn, self.tz = sqlite3.connect(store.path, isolation_level=None, check_same_thread=False), tz
        self.conn.row_factory = sqlite3.Row

    def store(self, ext: str, start: int, end: int, floor: int | None) -> dict[str, Any]:
        total = max(0, end - start)
        got = self.conn.execute("SELECT meter_id FROM meter_map WHERE ext_id = ?", (ext,)).fetchone()
        if got is None or total == 0:
            return {"wh": None, "covered_s": 0, "total_s": total, "source": "intervals"}
        mid = got[0]
        if floor is None or start >= floor:
            first = start - (start % BUCKET_S)
            rows = self.conn.execute("SELECT bucket, wh, covered_s FROM intervals WHERE meter_id = ? AND bucket >= ? AND bucket < ? ORDER BY bucket", (mid, first, end)).fetchall()
            return self._restored(mid, start, end, rows, self._sum(rows, start, end))
        return self._daily(mid, start, end)

    @staticmethod
    def _sum(rows: list[sqlite3.Row], start: int, end: int) -> dict[str, Any]:
        wh_num = cov = 0
        for r in rows:
            b = r["bucket"]
            ov = min(end, b + BUCKET_S) - max(start, b)
            if ov <= 0:
                continue
            wh_num += r["wh"] * ov
            cov += r["covered_s"] if ov == BUCKET_S else round(r["covered_s"] * ov / BUCKET_S)
        total = end - start
        if cov == 0:
            return {"wh": None, "covered_s": 0, "total_s": total, "source": "intervals"}
        return {"wh": int(round(wh_num / BUCKET_S)), "covered_s": min(cov, total), "total_s": total, "source": "intervals"}

    def _restored(self, mid: int, start: int, end: int, rows: list[sqlite3.Row], res: dict[str, Any]) -> dict[str, Any]:
        if res["covered_s"] >= res["total_s"]:
            return res
        d = local_date(start, self.tz)
        if day_bounds(d, self.tz)[0] != start:
            d += dt.timedelta(days=1)
        last = local_date(end, self.tz)
        if d >= last:
            return res
        daily = self.conn.execute("SELECT date, wh, covered_s FROM daily WHERE meter_id = ? AND date >= ? AND date < ? AND covered_s > 0", (mid, d.isoformat(), last.isoformat())).fetchall()
        if not daily:
            return res
        with_buckets = {local_date(int(r["bucket"]), self.tz) for r in rows}
        add_wh = add_cov = n = 0
        for r in daily:
            day = dt.date.fromisoformat(r["date"])
            a, b = day_bounds(day, self.tz)
            if a < start or b > end or day in with_buckets:
                continue
            add_wh += int(r["wh"])
            add_cov += int(r["covered_s"])
            n += 1
        if not n:
            return res
        return {**res, "wh": (res["wh"] or 0) + add_wh, "covered_s": min(res["covered_s"] + add_cov, res["total_s"]), "restored_days": n}

    def _daily(self, mid: int, start: int, end: int) -> dict[str, Any]:
        d0, d1 = local_date(start, self.tz), local_date(end, self.tz)
        if day_bounds(d0, self.tz)[0] != start or day_bounds(d1, self.tz)[0] != end:
            raise ValueError("edge_not_day_aligned")
        rows = self.conn.execute("SELECT wh, covered_s FROM daily WHERE meter_id = ? AND date >= ? AND date < ?", (mid, d0.isoformat(), d1.isoformat())).fetchall()
        cov = sum(r["covered_s"] for r in rows)
        wh = sum(r["wh"] for r in rows)
        return {"wh": wh if rows and cov else None, "covered_s": cov, "total_s": end - start, "source": "daily"}

    def calibrated(self, segs: list[cal.Segment], ext: str, a: int, b: int, floor: int | None) -> dict[str, Any]:
        if cal.all_identity(segs, a, b):
            return self.store(ext, a, b, floor)
        exact, cov, known, source = Decimal(0), 0, False, "intervals"
        for x, y, s in cal.pieces(segs, a, b):
            r = self.store(ext, x, y, floor)
            if r["source"] == "daily":
                source = "daily"
            if r["wh"] is not None:
                known = True
                exact += s.energy(int(r["wh"]))
                cov += int(r["covered_s"])
        return {"wh": cal.round_int(exact) if known else None, "covered_s": min(cov, max(0, b - a)), "total_s": max(0, b - a), "source": source}


def said(f, *a: Any) -> Any:
    """The answer, or that the question is refused."""
    try:
        return f(*a)
    except ValueError as exc:
        return ("refused", str(exc))


# ---------------------------------------------------------------- the meters

def feed(store: st.EnergyStore, mid: str, start: dt.datetime, end: dt.datetime, value: int, rnd: random.Random, *, silent: tuple[dt.datetime, dt.datetime] | None = None,
         to_wh=lambda v: v) -> int:
    """Readings every 47 minutes of elapsed time, with a different step each; the last counter value."""
    at, out = start.astimezone(UTC), []
    while at <= end:
        if silent is None or not silent[0] <= at <= silent[1]:
            out.append(Sample(mid, ts(at), to_wh(value)))
        at += STEP
        value += rnd.randrange(0, 9_000)
    store.apply(out, TZ)
    return value


def swap(db: Database, store: st.EnergyStore, mid: str, at: dt.datetime, *, final: int | None, start: int) -> None:
    """The physical meter is replaced: a counter life ends and another begins."""
    second = new_id()
    with db.connection() as conn:
        conn.execute("UPDATE energy_meter_epochs SET ended_at = ?, end_reading_wh = ? WHERE meter_id = ? AND ended_at IS NULL", (iso(at), final, mid))
        conn.execute("INSERT INTO energy_meter_epochs(id, meter_id, started_at, start_reading_wh, reason, source_ref, created_at) VALUES (?,?,?,?,'replaced','sensor.x',?)",
                     (second, mid, iso(at), start, iso(at)))
    store.start_epoch(mid, at=ts(at), epoch_id=second, tz=TZ, final_wh=final, start_wh=start)


def town(db: Database, store: st.EnergyStore, a: dt.datetime, z: dt.datetime) -> dict[str, str]:
    """One meter of every kind, with readings from `a` to `z`."""
    rnd = random.Random(2790)
    day = lambda n, h=0, mi=0: (a.replace(tzinfo=None) + dt.timedelta(days=n, hours=h, minutes=mi)).replace(tzinfo=TZ)  # noqa: E731
    m = {k: add_meter(db, k) for k in ("plain", "reset", "gap", "replaced", "calibrated", "calibrated_replaced", "ratio", "late", "restored", "silent", "manual", "still", "never", "retired")}
    feed(store, m["plain"], a, z, 1_000_000, rnd)
    feed(store, m["reset"], a, day(9, 11, 5), 5_000_000, rnd)
    feed(store, m["reset"], day(9, 12), z, 0, rnd)
    feed(store, m["gap"], a, z, 2_000_000, rnd, silent=(day(6, 8, 13), day(9, 21, 40)))
    v = feed(store, m["replaced"], a, day(8, 9), 3_000_000, rnd)
    swap(db, store, m["replaced"], day(8, 10, 7), final=v + 700, start=120)
    feed(store, m["replaced"], day(8, 10, 30), z, 400, rnd)
    v = feed(store, m["calibrated_replaced"], a, day(8, 9), 3_000_000, rnd)
    _calibrate(db, m["calibrated_replaced"], day(3).date(), "1.0371", -41_000)
    swap(db, store, m["calibrated_replaced"], day(8, 10, 7), final=None, start=0)
    feed(store, m["calibrated_replaced"], day(8, 10, 30), z, 0, rnd)
    feed(store, m["calibrated"], a, z, 1_000_000, rnd)
    _calibrate(db, m["calibrated"], day(4).date(), "1.0371", -250)
    _calibrate(db, m["calibrated"], day(10).date(), "0.98")
    with db.connection() as conn:
        conn.execute("UPDATE energy_meters SET ratio = 40 WHERE id = ?", (m["ratio"],))
        conn.execute("UPDATE energy_meters SET status = 'retired' WHERE id = ?", (m["retired"],))
    feed(store, m["ratio"], a, z, 90_000, rnd, to_wh=lambda x: em.numeric_wh(f"{x / 1000:.3f}", 1000, 40.0))
    feed(store, m["late"], day(7, 15, 11), z, 10, rnd)
    feed(store, m["restored"], day(8, 0, 20), z, 8_000_000, rnd)
    feed(store, m["silent"], a, day(4, 3), 700_000, rnd)
    v = feed(store, m["manual"], a, day(9, 3), 600_000, rnd)
    store.manual_reading(m["manual"], ts=ts(day(11, 7, 20)), raw_wh=v + 31_000, max_kw=100.0, epoch_lo=0, epoch_hi=None, billed_until=None, tz=TZ)
    store.apply([Sample(m["still"], t, 55_000) for t in range(ts(a), ts(z), 900)], TZ)
    feed(store, m["retired"], a, day(9), 50_000, rnd)
    # an archive without the history file carries the daily totals only (FIX-CU5-2573): eight days, one of them partial, one empty
    old = [(day(n).date(), 10_000 + n, 0 if n == 5 else 40_000 if n == 6 else 86_400) for n in range(-3, 8)]
    store.import_daily([{"meter": m["restored"], "date": d.isoformat(), "wh": wh, "covered_s": cov} for d, wh, cov in old], set(m.values()), True)
    return m


SEASONS = {  # the clock goes back on 25.10.2026 at 02:00 and forward on 27.3.2026 at 02:00
    "autumn": (local(2026, 10, 14), local(2026, 10, 28, 12, 50), [
        local(2026, 10, 28, 12, 50), local(2026, 10, 25), local(2026, 10, 25, 1, 30), local(2026, 10, 25, 1, 30).replace(fold=1), local(2026, 10, 25, 23, 59),
        local(2026, 10, 26), local(2026, 10, 26, 0, 7), local(2026, 10, 21, 10, 3), local(2026, 10, 1), local(2026, 11, 1), local(2026, 11, 1, 0, 7)]),
    "spring": (local(2026, 3, 16), local(2026, 3, 30, 9, 20), [
        local(2026, 3, 30, 9, 20), local(2026, 3, 27), local(2026, 3, 27, 1, 59), local(2026, 3, 27, 3, 0), local(2026, 3, 27, 3, 31), local(2026, 3, 28), local(2026, 3, 28, 0, 7),
        local(2026, 4, 1), local(2026, 4, 1, 0, 7)]),
}


def asked(now: int) -> list[tuple[int, int]]:
    """The windows of the meters page and of the control page: today, the month, yesterday until this hour."""
    day = local_date(now, TZ)
    t0, y0 = day_bounds(day, TZ)[0], day_bounds(day - dt.timedelta(days=1), TZ)[0]
    return [(t0, now), (day_bounds(day.replace(day=1), TZ)[0], now), (y0, y0 + now - t0)]


@pytest.fixture(params=sorted(SEASONS))
def season(request, settings):
    db = Database(settings.db_path)
    db.migrate()
    store = st.store_for(settings)
    a, z, nows = SEASONS[request.param]
    return db, store, town(db, store, a, z), a, z, [ts(n) + s for n in nows for s in (-1, 0, 1)]


# ---------------------------------------------------------------- the same numbers

def test_today_the_month_and_yesterday_are_the_same_for_every_meter(season):
    db, store, m, _a, _z, nows = season
    before, known, restored = Before(store), 0, 0
    with db.connection(mode="read") as conn:
        for now in nows:
            p = ep.EnergyProvider(conn, store, now=now)
            asks = [(mid, *w) for mid in m.values() for w in asked(now)]
            old = [before.calibrated(p.segments(mid), mid, a, b, None) for mid, a, b in asks]
            assert p.consumption_live_many(asks) == [r["wh"] for r in old], now
            assert [p.consumption_live_many([x])[0] for x in asks[::7]] == [r["wh"] for r in old[::7]], now
            known += sum(r["wh"] is not None for r in old)
            restored += sum("restored_days" in r for r in old)
            assert p.consumption_live_many([(m["never"], *asked(now)[1])]) == [None]
        assert p.consumption_live_many([]) == []
    assert known > 500 and restored > 10, "the meters above must have something to compare"


def test_any_window_is_the_same_with_its_coverage_and_its_source(season):
    """What a bill asks: whole answers, not only the energy; also past the time the quarter hours are kept."""
    db, store, m, a, z, _nows = season
    before, rnd = Before(store), random.Random(5)
    lo, hi = ts(a) - 5 * 86400, ts(z) + 3 * 86400
    days = [day_bounds(local_date(lo + n * 86400, TZ), TZ)[0] for n in range((hi - lo) // 86400)]
    spans = [tuple(sorted(rnd.sample(days, 2))) for _ in range(40)]
    spans += [tuple(sorted((rnd.randrange(lo, hi), rnd.randrange(lo, hi)))) for _ in range(40)]
    spans += [(x, x + rnd.choice((0, 1, 59, 899, 900, 901))) for x in (rnd.randrange(lo, hi) for _ in range(30))]
    spans += [(x - x % 900, x - x % 900 + 900 * rnd.randrange(1, 200)) for x in (rnd.randrange(lo, hi) for _ in range(30))]
    floors = (None, ts(a) + 6 * 86400 - ts(a) % 900)
    seen = set()
    with db.connection(mode="read") as conn:
        p = ep.EnergyProvider(conn, store, now=hi)
        for floor in floors:
            for mid in m.values():
                segs = p.segments(mid)
                for x, y in spans:
                    old = said(before.store, mid, x, y, floor)
                    assert said(lambda: store.consumption(mid, x, y, tz=TZ, interval_floor=floor)) == old, (mid, x, y, floor)  # noqa: B023
                    full = said(before.calibrated, segs, mid, x, y, floor)
                    new = said(p._calibrated, mid, x, y, floor)
                    assert new == full, (mid, x, y, floor)
                    seen.add((old[0] if isinstance(old, tuple) else old["source"], isinstance(old, dict) and "restored_days" in old))
    assert seen == {("refused", False), ("intervals", False), ("intervals", True), ("daily", False)}


def test_the_counter_before_the_first_kept_reading_is_the_same(season):
    """What an opening reading is measured against when the raw readings are gone (R6MT-02): the same sum, asked from inside the store."""
    _db, store, m, a, z, _nows = season
    before, rnd, some = Before(store), random.Random(9), 0
    with store.db.connection(mode="read") as conn:
        for ext in m.values():
            mid = store._mid(conn, ext, create=False)
            for _ in range(25 if mid is not None else 0):
                x, y = sorted((rnd.randrange(ts(a) - 5 * 86400, ts(z)), rnd.randrange(ts(a), ts(z))))
                wh = before.store(ext, x, y, None)["wh"]
                assert store._counter_at(conn, mid, x, (y, 9_000_000), TZ) == 9_000_000 - (wh or 0), (ext, x, y)
                some += bool(wh)
    assert some > 100


@pytest.mark.parametrize("zone_name", ["Asia/Beirut", "America/Havana", "Asia/Kathmandu", "Australia/Lord_Howe"])
def test_a_zone_whose_clock_changes_at_midnight_or_by_half_an_hour(settings, zone_name):
    """The days of a restored meter are told by their quarter hours: the edge of a day must be the same edge."""
    tz = st.ZoneInfo(zone_name)
    store, before = st.store_for(settings), Before(st.store_for(settings), tz)
    rnd = random.Random(1)
    first, last = dt.date(2026, 1, 1), dt.date(2026, 12, 31)
    days = [first + dt.timedelta(days=n) for n in range((last - first).days)]
    store.import_daily([{"meter": "m", "date": d.isoformat(), "wh": 1000 + i, "covered_s": 80_000} for i, d in enumerate(days)], {"m"}, True)
    with store.db.connection() as conn:  # one quarter hour here and there, also the first and the last of a day
        mid = store._mid(conn, "m", create=False)
        for d in rnd.sample(days, 200):
            a, b = day_bounds(d, tz)
            bucket = rnd.choice((a, b - 900, b - 900, a, rnd.randrange(a, b)))
            conn.execute("INSERT OR IGNORE INTO intervals(meter_id, bucket, wh, covered_s) VALUES (?, ?, 77, 900)", (mid, bucket - bucket % 900))
    for d in days[::5]:
        for span in (1, 9, 31):
            a, b = day_bounds(d, tz)[0], day_bounds(d + dt.timedelta(days=span), tz)[0]
            for x, y in ((a, b), (a - 1, b + 1), (a + 1, b - 1), (a, b - 40)):
                assert store.consumption("m", x, y, tz=tz, interval_floor=None) == before.store("m", x, y, None), (d, x, y)


# ---------------------------------------------------------------- the routes

@pytest.fixture()
def page(settings, monkeypatch):
    from smplwise.main import create_app

    monkeypatch.setattr("time.time", lambda: ts(local(2026, 10, 28, 12, 51)) + 7.5)
    c = TestClient(create_app(settings))
    assert c.get("/api/v1/me").status_code == 200  # joni: system_admin (bootstrap)
    return c, Database(settings.db_path), st.store_for(settings)


def test_the_pages_say_the_same(page, monkeypatch):
    c, db, store = page
    m = town(db, store, *SEASONS["autumn"][:2])

    def look() -> list[Any]:
        return [c.get(f"{ENERGY}/{x}").json() for x in ("meters", "meters?include_retired=true", "control", *(f"meters/{i}" for i in m.values()))]

    new = look()
    before = Before(store)
    monkeypatch.setattr(ep.EnergyProvider, "consumption_live_many", lambda p, asks: [before.calibrated(p.segments(i), i, a, b, None)["wh"] for i, a, b in asks])
    assert look() == new
    shown = {x["display_name"]: x for x in new[0]["items"]}
    assert shown["plain"]["today_kwh"] and shown["plain"]["month_kwh"] and shown["never"]["month_kwh"] is None and "retired" not in shown
    assert {x["display_name"]: x["month_kwh"] for x in new[1]["items"]}["retired"] is None


@pytest.mark.parametrize("path", ["meters", "control"])
def test_more_meters_do_not_open_more_connections(page, monkeypatch, path):
    c, db, store = page
    opened: list[str] = []
    real = Database.connection

    def counted(self, *a: Any, **k: Any):
        if self is store.db:
            opened.append(str(k.get("label")))
        return real(self, *a, **k)

    monkeypatch.setattr(Database, "connection", counted)

    def of(count: int) -> int:
        while len(ids) < count:
            ids.append(add_meter(db, f"M{len(ids)}"))
            store.apply([Sample(ids[-1], ts(local(2026, 10, 28, h)), 1000 * h) for h in range(1, 12)], TZ)
        opened.clear()
        r = c.get(f"{ENERGY}/{path}")
        assert r.status_code == 200 and len(r.json()["items" if path == "meters" else "meters"]) == count
        return len(opened)

    ids: list[str] = []
    assert of(2) == of(9), opened


# ---------------------------------------------------------------- the bills

def test_a_draft_and_an_issued_bill_are_the_same(world, monkeypatch):  # noqa: F811
    c, _settings, db, store, mid, acc = world
    _calibrate(db, mid, dt.date(2026, 9, 11), "1.0371", -250)
    issued = _draft(c, acc["id"])
    r = c.post(f"{ENERGY}/bills/{issued['id']}/issue", json={"row_version": issued["row_version"], "client_request_id": rid()})
    assert r.status_code == 200, r.text
    sealed = r.json()

    def bills() -> list[Any]:
        b = _draft(c, acc["id"], "2026-10-01", "2026-10-02")
        assert c.delete(f"{ENERGY}/bills/{b['id']}", params={"row_version": b["row_version"]}).status_code == 204
        b["snapshot"]["bill"].pop("id")  # every new draft gets another one
        again = c.get(f"{ENERGY}/bills/{sealed['id']}").json()
        return [{k: b[k] for k in ("kwh", "total", "snapshot")}, again["snapshot"], again["snapshot_sha256"], c.get(f"{ENERGY}/accounts/{acc['id']}/history", params={"past": 12}).json()]

    new = bills()
    before = Before(store)
    monkeypatch.setattr(st.EnergyStore, "consumption", lambda self, i, a, b, *, tz, interval_floor: before.store(i, a, b, interval_floor))
    monkeypatch.setattr(ep.EnergyProvider, "_calibrated", lambda p, i, a, b, floor: before.calibrated(p.segments(i), i, a, b, floor))
    old = bills()
    assert old == new
    assert new[1] == sealed["snapshot"] and new[2] == sealed["snapshot_sha256"] and Decimal(sealed["kwh"]) > 776
