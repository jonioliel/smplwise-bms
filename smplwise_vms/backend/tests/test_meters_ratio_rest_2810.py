"""METERS-RATIO-REST-2810: what was left of the correction of a transformer ratio. A meter whose ratio was forgotten and corrected later is told beside
its twin, whose ratio was right from the first day: whatever the first one answers from then on, the twin answers too."""
from __future__ import annotations

import datetime as dt
import json
import random
import uuid

import pytest
from bill_ratio_story_2790 import E, _z, account, draft, ok, tariffs
from meter_face_2790 import Meter
from ratio_story_2780 import story
from test_energy_store import local
from test_meters_easy_connect_2780 import w  # noqa: F401
from test_meters_ratio_2780 import GOLDEN, as_before_2_80
from test_meters_ratio_swap_2790 import OCT, app  # noqa: F401
from test_util3_replace_2571 import _server_clock

from smplwise.services import energy_meters, ha_sync

SECOND = local(2026, 10, 21, 9, 7)  # the day the second meter was put in


def twins(app, typed: tuple[float, float], right: tuple[float, float], per_day: tuple[float, float], days: int = 4) -> tuple[Meter, Meter]:  # noqa: F811
    """(the meter whose two ratios were `typed` and then corrected to `right`, its twin that had them from the start), read until 09:07 of 21.10 + `days`.
    `per_day`: what is added to the face of each of the two meters in a day."""
    out = []
    for name, ratios in (("forgotten", typed), ("twin", right)):
        m = Meter(app, name, ratios[0], OCT, 1000)
        m.walk(OCT, 20 * 48 + 18, per_day[0])
        if ratios is typed and typed[0] != right[0]:
            m.fix("2026-10-01", right[0])
        m.replace(SECOND, round(m.face[1] + 0.01, 3), 0, ratios[1])
        if ratios is typed and typed[1] != right[1]:
            m.fix("2026-10-21", right[1])
        m.walk(SECOND, days * 48, per_day[1])
        out.append(m)
    return out[0], out[1]


def asked(m: Meter, at: dt.datetime, final: float, start: float = 0) -> dict:
    """What the screen says before the next replacement is saved."""
    return ok(m.c.post(f"{E}/meters/{m.id}/replace/preview", json={"revision": m.revision(), "at": _z(at), "old_final_reading_kwh": round(final, 3),
                                                                   "new_start_reading_kwh": start}))


def shows(m: Meter, value: float) -> None:
    """The source of the meter shows this number now."""
    with m.db.connection() as conn:
        ref = conn.execute("SELECT source_ref FROM energy_meters WHERE id = ?", (m.id,)).fetchone()[0]
        ha_sync.upsert_state(conn, {"entity_id": ref, "state": str(value), "attributes": {"unit_of_measurement": "kWh", "device_class": "energy"}})


# ---------------------------------------------------------------- the warning of an unusual last reading

@pytest.mark.parametrize("typed,used,said", [
    ((1, 40), 3, []),              # a day like every other one: there was a warning
    ((40, 1), 30, ["outlier"]),    # ten days in one: there was none
    ((1, 40), 30, ["outlier"]),
    ((40, 1), 3, []),
    ((80, 1), 3, []),              # forgotten once: the days of the first meter are on another scale
    ((80, 1), 30, ["outlier"]),
    ((1, 80), 3, []),
])
def test_the_last_reading_is_judged_by_the_energy_of_the_days_before_it(app, typed, used, said):  # noqa: F811
    """80 is right for both meters, and they use 240 kWh a day."""
    m, twin = twins(app, typed, (80, 80), (3, 3))
    at = m.face[0] + dt.timedelta(days=1)
    mine, his = (asked(x, at, x.face[1] + used) for x in (m, twin))
    assert [w["code"] for w in his["warnings"]] == said
    assert [w["code"] for w in mine["warnings"]] == said
    assert mine["final"]["typical_daily_kwh"] == pytest.approx(240, abs=0.5) == his["final"]["typical_daily_kwh"]
    assert {k: v for k, v in mine["final"].items() if isinstance(v, float)} == pytest.approx({k: v for k, v in his["final"].items() if isinstance(v, float)}, abs=0.5)


@pytest.mark.parametrize("typed", [(80, 1), (1, 80), (1, 40), (40, 1)])
@pytest.mark.parametrize("showing,said", [(3.5, []), (30, ["start_jump"])])
def test_the_first_reading_of_the_new_meter_is_judged_by_the_same_days(app, monkeypatch, typed, showing, said):  # noqa: F811
    """The new meter began at 0 just now and shows 3.5: 280 kWh, about a day. 30 is ten days."""
    m, twin = twins(app, typed, (80, 80), (3, 3))
    at = m.face[0] + dt.timedelta(hours=1)
    _server_clock(monkeypatch, int(at.timestamp()))
    for x in (m, twin):
        shows(x, showing)
        assert [w["code"] for w in asked(x, at, x.face[1] + 0.125)["warnings"]] == said, x is twin


@pytest.mark.parametrize("seed", range(6))
def test_random_twins_are_told_the_same(app, seed):  # noqa: F811
    rnd = random.Random(seed)
    right = (rnd.choice([1, 40, 80]), rnd.choice([1, 40, 80, 100]))
    typed = (rnd.choice([1, 40, 60, 400]), rnd.choice([1, 5, 40, 160]))
    day = rnd.choice([48, 240, 960])  # kWh
    m, twin = twins(app, typed, right, (day / right[0], day / right[1]), rnd.randint(1, 8))
    for hours, times in ((1, 1), (12, 0.5), (24, 1), (24, 2), (24, 6), (72, 3), (72, 20)):
        if times * day > 90 * hours:
            continue  # more than the meter can count at all: refused
        at = m.face[0] + dt.timedelta(hours=hours)
        mine, his = (asked(x, at, x.face[1] + times * day / right[1]) for x in (m, twin))
        assert [w["code"] for w in mine["warnings"]] == [w["code"] for w in his["warnings"]], (typed, right, day, hours, times)
        assert mine["final"]["expected_kwh"] == pytest.approx(his["final"]["expected_kwh"], abs=1 + day * 0.01)


# ---------------------------------------------------------------- the record of a replacement

@pytest.mark.parametrize("old,new", [(60, 80), (1, 40)])
def test_the_record_of_a_replacement_that_is_written_down_late_says_the_ratio_of_that_moment(app, old, new):  # noqa: F811
    """The ratio was corrected from 1.11. The replacement was on 31.10 and is written down after it."""
    m, at = Meter(app, "feeder", old, OCT, 100), local(2026, 10, 31, 18, 7)
    m.walk(OCT, 30 * 48 + 24, 1)
    m.fix("2026-11-01", new)
    m.replace(at, m.face[1] + 0.25, 0, new)
    with m.db.connection(mode="read") as conn:
        said = json.loads(conn.execute("SELECT details_json FROM audit_log WHERE action = 'energy.meter.replace'").fetchone()[0])
    assert (said["ratio_before"], said["ratio"]) == (old, new)


# ---------------------------------------------------------------- a calibration that begins where a period ends

def calibrate(m: Meter, day: str, factor: str, offset: float) -> None:
    m.flush()
    ok(m.c.post(f"{E}/meters/{m.id}/calibrations", json={"effective_date": day, "factor": factor, "offset_kwh": offset}))


def of_bill(m: Meter, tariff: str, frm: str, to: str) -> dict:
    """What a bill of these days says about the meter."""
    m.flush()
    [entry] = draft(m.c, account(m.c, uuid.uuid4().hex[:8], "[feeder]", tariff), frm, to)["snapshot"]["meters"]
    return entry


@pytest.mark.parametrize("ratio,right", [(1, None), (40, None), (60, 80)])
def test_a_calibration_that_begins_at_the_midnight_that_ends_a_period_is_counted_once(app, ratio, right):  # noqa: F811
    """It is in the first reading of the next period, and not in the last one of this period too: what is used is the difference of the two readings."""
    m, price = Meter(app, "feeder", ratio, local(2026, 9, 1), 1000), tariffs(app[0])[0]
    m.walk(local(2026, 9, 1), 62 * 48, 10)
    if right:
        m.fix("2026-10-15", right)
    was = of_bill(m, price, "2026-09-01", "2026-09-30")
    calibrate(m, "2026-10-01", "1.02", 5)
    assert of_bill(m, price, "2026-09-01", "2026-09-30") == was, "the calibration begins after the last day of the bill"
    first = of_bill(m, price, "2026-10-01", "2026-10-14")
    assert float(first["end"]["reading_kwh"]) - float(first["start"]["reading_kwh"]) == pytest.approx(float(first["consumption_kwh"]), abs=0.011)
    assert float(first["start"]["reading_kwh"]) == pytest.approx(float(was["end"]["reading_kwh"]) * 1.02 + 5, abs=0.002)
    calibrate(m, "2026-10-15", "1.05", 12.5)
    assert of_bill(m, price, "2026-10-01", "2026-10-14") == first
    calibrate(m, "2026-10-20", "0.98", 0)
    second = of_bill(m, price, "2026-10-15", "2026-10-19")
    assert float(second["end"]["reading_kwh"]) - float(second["start"]["reading_kwh"]) == pytest.approx(float(second["consumption_kwh"]), abs=0.011)
    assert [c["factor"] for c in second["calibrations"]] == ["1.05"]


# ---------------------------------------------------------------- what was replaced before 2.80

def test_a_calibrated_meter_that_was_replaced_before_2_80_keeps_its_numbers(w, monkeypatch):  # noqa: F811
    """What each of the two meters counted on that day was not written down then, and it is not worked out now: to the letter what 2.77 answered."""
    monkeypatch.setattr(energy_meters, "set_before", lambda *_a: None)  # as 2.79 leaves it
    assert as_before_2_80(story(w["c"], w["db"], w["settings"])) == json.loads(GOLDEN.read_text(encoding="utf-8"))
    with w["db"].connection(mode="read") as conn:
        assert [tuple(r) for r in conn.execute("SELECT before_quarter_wh, before_day_wh FROM energy_meter_epochs")] == [(None, None)] * 2
