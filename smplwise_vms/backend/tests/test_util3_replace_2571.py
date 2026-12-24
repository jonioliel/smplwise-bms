"""FIX-UTIL3-2571 (third deep review, CU3-03 and CU3-16): a meter replacement's typed final reading, electricity and water.

Before the fix the typed final reading became billable consumption with no plausibility check, no preview and no undo, and an explicit
replacement instant before the latest reading (or inside a billed span) was accepted silently. Now: above the meter's power / flow cap since
the last report it is refused (422 `implausible`); far above the recent daily use - or typed after a counter reset of the last 7 days - it
needs an explicit `confirm` (409 `replacement_needs_confirm` with the preview); `replace/preview` answers what it would add without saving;
the final reading is kept in the manual readings and can be undone within 24 hours while nothing billed depends on it.
Fake readings only (the store fed directly, the real clock); no device."""
from __future__ import annotations

import datetime as dt
import time
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from smplwise.db import Database
from smplwise.services import energy_calibration as ecal
from smplwise.services import energy_store as st
from smplwise.services import ha_sync
from smplwise.services import water_meters as wm
from smplwise.services import water_sampler
from test_energy_store import TZ, add_meter, feed

UTC = dt.timezone.utc
API = "/api/v1/energy"
WAPI = "/api/v1/infra/water"
NOW = int(time.time())
Q = NOW - NOW % 900
START = Q - 6 * 86400          # six days of 15-minute readings ...
LAST = Q - 12 * 3600           # ... up to twelve hours ago (the gap the final reading closes)


@pytest.fixture(autouse=True)
def _clock_at_test_start(request: pytest.FixtureRequest) -> None:
    """The anchors above are taken again when each test starts, not once at import. Gate 2620r1: the module was collected 1 h 37 min
    before these tests ran in a long shard, so the gap the final reading closes was ~13.6 h instead of 12 h (expected 57.5 kWh, not
    <= 51) and "25 hours later" was only 23.4 h after the reading (the undo went through instead of `undo_window_passed`). The
    server reads the real clock, so the test's clock must be read at the same time. A parameter is how many seconds ago the test
    began, as on a machine that needed that long to get from here to the request."""
    global NOW, Q, START, LAST
    NOW = int(time.time()) - getattr(request, "param", 0)
    Q = NOW - NOW % 900
    START = Q - 6 * 86400
    LAST = Q - 12 * 3600


def iso(t: int) -> str:
    return dt.datetime.fromtimestamp(t, UTC).isoformat().replace("+00:00", "Z")


def steady(per_day: int, *, base: int, start: int | None = None, end: int | None = None) -> list[tuple[int, int]]:
    """One reading every 15 minutes, `per_day` base units (Wh / mL) a day; from START to LAST unless given (read at call time)."""
    start = START if start is None else start
    end = LAST if end is None else end
    step = per_day * 900 // 86400
    return [(t, base + i * step) for i, t in enumerate(range(start, end + 1, 900))]


# ---------------------------------------------------------------- electricity

@pytest.fixture()
def el(settings):
    from smplwise.main import create_app

    c = TestClient(create_app(settings))
    assert c.get("/api/v1/me").status_code == 200  # joni: system_admin (bootstrap)
    db = Database(settings.db_path)
    store = st.store_for(settings)
    mid = add_meter(db, "לוח ראשי")  # max 100 kW, created 2020
    pts = steady(100_000, base=1_000_000)  # 100 kWh a day
    feed(store, mid, pts)
    return c, db, store, mid, pts[-1][1]


def _body(c, mid, final_kwh, **kw):
    return {"revision": c.get(f"{API}/meters/{mid}").json()["revision"], "old_final_reading_kwh": final_kwh, "new_start_reading_kwh": 0, **kw}


def _server_clock(monkeypatch, at: int) -> None:
    """The energy router's clock stands still at `at` (GATE-FLAKY-2760). A replacement without `at` is dated by it, so on the real clock
    the gap since LAST was 12 h plus the position in the quarter hour plus the time the test had run: 12 h 14 min 57 s in gate
    b23a74c6c, 51.006 kWh expected instead of about 50."""
    from smplwise.routers import energy_meters as em

    class Fixed(dt.datetime):
        @classmethod
        def now(cls, tz=None):
            return cls.fromtimestamp(at, tz)

    monkeypatch.setattr(em, "dt", SimpleNamespace(**{**vars(dt), "datetime": Fixed}))


def _gap_wh(store, mid) -> int:
    return int(store.consumption(mid, LAST, int(time.time()) + 3600, tz=TZ, interval_floor=None)["wh"] or 0)


def test_a_final_reading_above_the_power_cap_is_not_saved_without_a_yes(el):
    c, db, store, mid, last = el
    before = c.get(f"{API}/meters/{mid}").json()
    r = c.post(f"{API}/meters/{mid}/replace", json=_body(c, mid, (last + 5_000_000) / 1000))  # 5,000 kWh in 12 h on a 100 kW meter
    assert r.status_code == 409 and r.json()["code"] == "replacement_needs_confirm", r.text
    assert r.json()["details"]["preview"]["final"]["reason"] == "implausible"  # METER-REPLACE-REFUSED-READING-2810: it was refused for good
    after = c.get(f"{API}/meters/{mid}").json()
    assert after["revision"] == before["revision"] and len(after["epochs"]) == len(before["epochs"]) == 1
    assert _gap_wh(store, mid) == 0


@pytest.mark.parametrize("_clock_at_test_start", [0, 1200], indirect=True, ids=["began-now", "began-20-minutes-ago"])
def test_an_outlier_needs_a_confirmation_and_the_preview_says_what_it_adds(el, monkeypatch):
    c, db, store, mid, last = el
    _server_clock(monkeypatch, Q)  # twelve hours after the last reading, whatever the time is: `expected_kwh` below follows this gap
    final = (last + 400_000) / 1000  # 400 kWh in 12 h where a day is ~100 kWh
    p = c.post(f"{API}/meters/{mid}/replace/preview", json=_body(c, mid, final))
    assert p.status_code == 200, p.text
    pv = p.json()
    assert pv["needs_confirm"] is True and [w["code"] for w in pv["warnings"]] == ["outlier"]
    assert pv["final"]["effect"] == "allocation" and pv["final"]["added_kwh"] == 400.0 and pv["final"]["from"] == iso(LAST)
    assert 95 <= pv["final"]["typical_daily_kwh"] <= 101 and 45 <= pv["final"]["expected_kwh"] <= 51
    assert _gap_wh(store, mid) == 0 and len(c.get(f"{API}/meters/{mid}").json()["epochs"]) == 1  # the preview saved nothing
    r = c.post(f"{API}/meters/{mid}/replace", json=_body(c, mid, final))
    assert r.status_code == 409 and r.json()["code"] == "replacement_needs_confirm", r.text
    assert r.json()["details"]["preview"]["final"]["added_kwh"] == 400.0
    assert len(c.get(f"{API}/meters/{mid}").json()["epochs"]) == 1
    r = c.post(f"{API}/meters/{mid}/replace", json=_body(c, mid, final, confirm=True))
    assert r.status_code == 200, r.text
    assert _gap_wh(store, mid) == 400_000


def test_a_normal_final_reading_goes_through_without_a_confirmation(el):
    c, db, store, mid, last = el
    r = c.post(f"{API}/meters/{mid}/replace", json=_body(c, mid, (last + 40_000) / 1000))  # 40 kWh in 12 h: an ordinary half day
    assert r.status_code == 200, r.text
    assert _gap_wh(store, mid) == 40_000


def test_the_final_reading_is_undone_within_24_hours_and_the_energy_goes_back(el, monkeypatch):
    c, db, store, mid, last = el
    assert c.post(f"{API}/meters/{mid}/replace", json=_body(c, mid, (last + 400_000) / 1000, confirm=True)).status_code == 200
    log = c.get(f"{API}/meters/{mid}/manual-readings").json()
    final = [i for i in log["items"] if i["effect_reason"] == "replacement_final"]
    assert len(final) == 1 and final[0]["can_undo"] is True and final[0]["read_at"] == iso(NOW_AT(c, mid) - 1)
    rid = final[0]["id"]
    # refused while a bill depends on it, and after 24 hours
    monkeypatch.setattr(ecal, "billed_until", lambda conn, meter_id: NOW)
    monkeypatch.setattr(ecal, "billed_through", lambda conn, meter_id: NOW, raising=False)  # CU4-10: the meter's own billed point
    r = c.post(f"{API}/meters/{mid}/manual-readings/{rid}/undo", json={})
    assert r.status_code == 409 and r.json()["code"] == "reading_billed", r.text
    monkeypatch.undo()
    from smplwise.routers import energy_meters as em

    monkeypatch.setattr(em, "_now_s", lambda: NOW + 25 * 3600)
    r = c.post(f"{API}/meters/{mid}/manual-readings/{rid}/undo", json={})
    assert r.status_code == 409 and r.json()["code"] == "undo_window_passed", r.text
    monkeypatch.undo()
    r = c.post(f"{API}/meters/{mid}/manual-readings/{rid}/undo", json={"reason": "הקלדה שגויה"})
    assert r.status_code == 200, r.text
    assert _gap_wh(store, mid) == 0
    m = c.get(f"{API}/meters/{mid}").json()
    closed = [e for e in m["epochs"] if e["ended_at"] is not None]
    assert len(closed) == 1 and closed[0]["end_reading_kwh"] is None  # the closed counter life no longer shows the undone reading
    assert c.post(f"{API}/meters/{mid}/manual-readings/{rid}/undo", json={}).json()["code"] == "already_undone"


def NOW_AT(c, mid) -> int:  # noqa: N802 - the replacement instant as the server stored it
    closed = [e for e in c.get(f"{API}/meters/{mid}").json()["epochs"] if e["ended_at"] is not None]
    return int(dt.datetime.fromisoformat(closed[0]["ended_at"].replace("Z", "+00:00")).timestamp())


def test_a_final_reading_after_a_recent_counter_reset_needs_a_confirmation(el):
    c, db, store, mid, last = el
    # the new meter already reports (the store saw a reset; METER-FALSE-READING-2790: with its second reading, +0.1 kWh)
    feed(store, mid, [(LAST + 900, 30_000), (LAST + 1800, 30_100)])
    r = c.post(f"{API}/meters/{mid}/replace", json=_body(c, mid, 230.0))  # +200 kWh over the new meter's 30: would count twice
    assert r.status_code == 409 and r.json()["code"] == "replacement_needs_confirm", r.text
    assert "reset_seen" in [w["code"] for w in r.json()["details"]["preview"]["warnings"]]


def test_an_explicit_instant_before_the_latest_reading_or_inside_a_billed_span_is_refused(el, monkeypatch):
    c, db, store, mid, last = el
    r = c.post(f"{API}/meters/{mid}/replace", json=_body(c, mid, None, at=iso(LAST - 3600)))
    assert r.status_code == 422 and r.json()["code"] == "replace_before_last_reading", r.text
    monkeypatch.setattr(ecal, "billed_until", lambda conn, meter_id: NOW - 6 * 3600)
    r = c.post(f"{API}/meters/{mid}/replace", json=_body(c, mid, None, at=iso(NOW - 8 * 3600)))
    assert r.status_code == 409 and r.json()["code"] == "replace_billed", r.text
    assert len(c.get(f"{API}/meters/{mid}").json()["epochs"]) == 1


# ---------------------------------------------------------------- water (the same store and rules, on litres)

@pytest.fixture()
def water(settings):
    from smplwise.main import create_app

    water_sampler.SAMPLER.shutdown()
    c = TestClient(create_app(settings))
    c.get("/api/v1/me")
    db = Database(settings.db_path)
    with db.connection(durable=False) as conn:
        ha_sync.upsert_state(conn, {"entity_id": "sensor.water_main", "state": "1000",
                                    "attributes": {"friendly_name": "מים ראשי", "unit_of_measurement": "L", "device_class": "water", "state_class": "total_increasing"}})
    assert c.put(f"{WAPI}/settings", json={"water.enabled": True}).status_code == 200
    water_sampler.SAMPLER.shutdown()  # the store is fed by hand below
    r = c.post(f"{WAPI}/meters", json={"source_ref": "sensor.water_main"})
    assert r.status_code == 201, r.text
    mid = r.json()["id"]
    with db.connection() as conn:  # an older counter life and a 100 L/h flow cap
        conn.execute("UPDATE water_meter_epochs SET started_at = '2020-01-01T00:00:00Z' WHERE meter_id = ?", (mid,))
        conn.execute("UPDATE water_meters SET max_flow_lph = 100 WHERE id = ?", (mid,))
    store = wm.store_for(settings)
    pts = steady(200_000, base=5_000_000)  # 200 L a day
    for t, v in pts:
        store.apply([st.Sample(mid, t, v, 100.0)], TZ)
    yield c, store, mid, pts[-1][1]
    water_sampler.SAMPLER.shutdown()


def _wbody(c, mid, final_l, **kw):
    return {"revision": c.get(f"{WAPI}/meters/{mid}").json()["revision"], "old_final_reading_l": final_l, "new_start_reading_l": 0, **kw}


def _wgap(store, mid) -> int:
    return int(store.consumption(mid, LAST, int(time.time()) + 3600, tz=TZ, interval_floor=None)["wh"] or 0)


def test_water_final_reading_cap_outlier_confirm_and_undo(water):
    c, store, mid, last = water
    r = c.post(f"{WAPI}/meters/{mid}/replace", json=_wbody(c, mid, (last + 3_000_000) / 1000))  # 3,000 L in 12 h at 100 L/h
    assert r.status_code == 409 and r.json()["details"]["preview"]["final"]["reason"] == "implausible", r.text
    final = (last + 500_000) / 1000  # 500 L in 12 h where a day is 200 L
    p = c.post(f"{WAPI}/meters/{mid}/replace/preview", json=_wbody(c, mid, final))
    assert p.status_code == 200, p.text
    assert p.json()["needs_confirm"] is True and p.json()["final"]["added_l"] == 500.0
    r = c.post(f"{WAPI}/meters/{mid}/replace", json=_wbody(c, mid, final))
    assert r.status_code == 409 and r.json()["code"] == "replacement_needs_confirm", r.text
    assert r.json()["details"]["message_en"]
    assert _wgap(store, mid) == 0
    r = c.post(f"{WAPI}/meters/{mid}/replace", json=_wbody(c, mid, final, confirm=True))
    assert r.status_code == 200, r.text
    assert _wgap(store, mid) == 500_000
    items = c.get(f"{WAPI}/meters/{mid}/manual-readings").json()["items"]
    fin = [i for i in items if i["effect_reason"] == "replacement_final"]
    assert len(fin) == 1
    r = c.post(f"{WAPI}/meters/{mid}/manual-readings/{fin[0]['id']}/undo", json={})
    assert r.status_code == 200, r.text
    assert _wgap(store, mid) == 0


def test_water_explicit_instant_before_the_latest_reading_is_refused(water):
    c, store, mid, last = water
    r = c.post(f"{WAPI}/meters/{mid}/replace", json=_wbody(c, mid, None, at=iso(LAST - 3600)))
    assert r.status_code == 422 and r.json()["code"] == "replace_before_last_reading", r.text


# ---------------------------------------------------------------- fourth review (CU4-10, CU4-11)

def test_cu4_10_undo_is_accepted_when_the_last_bill_billed_the_meter_only_to_its_last_report(el, monkeypatch):
    """The usual replacement: the meter went silent (here 12 h ago), a bill was sealed after that with a period end LATER than the
    silence; it billed the meter only up to its last report (its own end point), so the final reading's energy is in no bill."""
    c, db, store, mid, last = el
    assert c.post(f"{API}/meters/{mid}/replace", json=_body(c, mid, (last + 40_000) / 1000)).status_code == 200
    monkeypatch.setattr(ecal, "billed_until", lambda conn, meter_id: NOW - 3600)  # the sealed period ended an hour ago ...
    monkeypatch.setattr(ecal, "billed_through", lambda conn, meter_id: LAST, raising=False)  # ... and billed the meter to its last report
    rid = next(i["id"] for i in c.get(f"{API}/meters/{mid}/manual-readings").json()["items"] if i["effect_reason"] == "replacement_final")
    r = c.post(f"{API}/meters/{mid}/manual-readings/{rid}/undo", json={})
    assert r.status_code == 200, r.text
    assert _gap_wh(store, mid) == 0


def test_cu4_10_undo_is_still_refused_when_a_bill_billed_the_stretch(el, monkeypatch):
    c, db, store, mid, last = el
    assert c.post(f"{API}/meters/{mid}/replace", json=_body(c, mid, (last + 40_000) / 1000)).status_code == 200
    monkeypatch.setattr(ecal, "billed_until", lambda conn, meter_id: NOW - 3600)
    monkeypatch.setattr(ecal, "billed_through", lambda conn, meter_id: NOW - 3600, raising=False)  # the meter's own end point is after the span start
    rid = next(i["id"] for i in c.get(f"{API}/meters/{mid}/manual-readings").json()["items"] if i["effect_reason"] == "replacement_final")
    r = c.post(f"{API}/meters/{mid}/manual-readings/{rid}/undo", json={})
    assert r.status_code == 409 and r.json()["code"] == "reading_billed", r.text


def test_cu4_11_a_meter_silent_past_the_raw_retention_still_counts_its_last_gap_and_can_be_undone(el):
    c, db, store, mid, last = el
    with store.db.connection() as conn:  # the retention pass pruned every raw row of the old counter life
        conn.execute("DELETE FROM readings WHERE meter_id = (SELECT meter_id FROM meter_map WHERE ext_id = ?)", (mid,))
    p = c.post(f"{API}/meters/{mid}/replace/preview", json=_body(c, mid, (last + 40_000) / 1000)).json()
    assert p["final"]["effect"] == "allocation" and p["final"]["added_kwh"] == 40.0, p
    assert c.post(f"{API}/meters/{mid}/replace", json=_body(c, mid, (last + 40_000) / 1000)).status_code == 200
    assert _gap_wh(store, mid) == 40_000
    rid = next(i["id"] for i in c.get(f"{API}/meters/{mid}/manual-readings").json()["items"] if i["effect_reason"] == "replacement_final")
    assert c.post(f"{API}/meters/{mid}/manual-readings/{rid}/undo", json={}).status_code == 200
    assert _gap_wh(store, mid) == 0
