"""FIX-UTIL3-2571 (third deep review, COMMS-UTILITIES): CU3-06 - the monthly report says how much of the month the state history covers; CU3-24 - a meter retired after the month still counts. Fakes only; no device."""
from __future__ import annotations

import datetime as dt

from smplwise.db import Database
from smplwise.services import building_report as br

# ---------------------------------------------------------------- CU3-06: the report's history coverage

def _hist(db: Database, eid: str, at: str) -> None:
    with db.connection() as conn:
        conn.execute("INSERT INTO ha_state_history (entity_id, state, changed_at, recorded_at) VALUES (?, 'off', ?, ?)", (eid, at, at))


def _model(db: Database, month: str, lang: str = "he") -> dict:
    now = dt.datetime(2026, 11, 29, 10, 0, tzinfo=dt.timezone.utc).timestamp()
    with db.connection(mode="read") as conn:
        return br.build(conn, None, ["summary", "doors", "waste"], month, lang, now, allowed=lambda s: None, store=None)


def _watched(db: Database) -> None:
    """MONTHLY-REPORT-EMAIL-2650: a section with nothing watched is left out (`no_data`); a door pair and a light make both sections real."""
    from insight215_fixtures import entity, save_settings

    with db.connection() as conn:
        entity(conn, "binary_sensor.door_a", "דלת א", device_class="door")
        entity(conn, "light.hall", "תאורת לובי")
    save_settings(db, {"doors": {"pairs": [{"sensor_entity_id": "binary_sensor.door_a"}]}})


def test_the_report_states_the_covered_span_of_the_state_history(settings):
    db = Database(settings.db_path)
    db.migrate()
    empty = _model(db, "2026-10")  # nothing watched yet: both sections are left out as `no_data`, never "0 minutes" - and so is the summary
    assert {o["section"]: o["reason"] for o in empty["omitted"]} == {"summary": "no_data", "doors": "no_data", "waste": "no_data"} and empty["sections"] == []
    _watched(db)
    _hist(db, "binary_sensor.door_a", "2026-10-20T08:00:00Z")  # the kept history starts on 20.10
    m = _model(db, "2026-10")
    for s in ("doors", "waste"):
        assert m["data"][s]["has_history"] is True and m["data"][s]["history_from"] == "2026-10-20T08:00:00Z", s
    assert "חלקי" in br.section_html("waste", m["data"]["waste"], "he") and "20.10.2026" in br.section_html("waste", m["data"]["waste"], "he")
    waste_line = next(x["text"] for x in m["data"]["summary"] if x["section"] == "waste")
    assert "20.10.2026" in waste_line
    old = _model(db, "2026-09", "en")  # nothing of September is kept: never "0 minutes" as if nothing happened
    assert old["data"]["waste"]["has_history"] is False and old["data"]["doors"]["has_history"] is False
    assert "No state history" in br.section_html("waste", old["data"]["waste"], "en")
    assert "No state history" in next(x["text"] for x in old["data"]["summary"] if x["section"] == "waste")
    full = _model(db, "2026-11")  # November is covered from its first day: no note
    assert full["data"]["waste"]["history_from"] is None and full["data"]["waste"]["has_history"] is True


def test_a_meter_retired_after_the_month_still_counts_in_its_energy_total(settings):
    from smplwise.services import energy_store as st
    from test_energy_store import add_meter, feed, local

    db = Database(settings.db_path)
    db.migrate()
    store = st.store_for(settings)
    mid = add_meter(db, "מונה שהוצא")
    feed(store, mid, [(local(2026, 10, 1), 1_000_000), (local(2026, 10, 1, 0, 15), 1_000_250), (local(2026, 11, 1), 1_500_000)])
    with db.connection() as conn:
        conn.execute("UPDATE energy_meters SET status = 'retired', retired_at = '2026-11-10T00:00:00Z' WHERE id = ?", (mid,))
        tz = br.ic.site_zone(conn)
    with db.connection(mode="read") as conn:
        _mo, lo, hi = br.month_bounds("2026-10", tz, dt.datetime(2026, 11, 29, tzinfo=dt.timezone.utc).timestamp())
        e = br.energy(conn, store, tz, lo, hi)
    assert [m["name"] for m in e["meters"]] == ["מונה שהוצא"] and e["total_kwh"] == 500.0


def test_cu3_24_a_running_month_is_compared_with_the_same_number_of_days(settings):
    from smplwise.services import energy_store as st
    from test_energy_store import add_meter, feed, local

    db = Database(settings.db_path)
    db.migrate()
    store = st.store_for(settings)
    mid = add_meter(db, "לוח ראשי")
    # 10 kWh a day through October and November
    feed(store, mid, [(local(2026, 10, 1), 1_000_000), (local(2026, 10, 1, 0, 15), 1_000_104), (local(2026, 11, 1), 1_310_000),
                      (local(2026, 11, 29), 1_590_000)])
    with db.connection(mode="read") as conn:
        tz = br.ic.site_zone(conn)
        now = dt.datetime(2026, 11, 28, 22, 0, tzinfo=dt.timezone.utc).timestamp()  # 29.11 00:00 local: 28 whole days of November
        _mo, lo, hi = br.month_bounds("2026-11", tz, now)
        e = br.energy(conn, store, tz, lo, hi)
    m = e["meters"][0]
    assert m["kwh"] == 280.0, m
    assert abs(m["prev_kwh"] - 280.0) < 3, m  # 1-28.10 (about 10 kWh a day), not the whole of October (about 310)


def test_cu3_24_fahrenheit_units_are_converted():
    from smplwise.services import temperature as t

    for unit in ("°F", "F", "℉", " f "):
        assert t.temp_of("77", unit=unit) == 25.0, unit
    assert t.temp_of("25", unit="°C") == 25.0
