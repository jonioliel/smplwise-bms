"""METERS-RATIO-REST-2810: what the system says a meter showed, beside a reading that a person typed close to a replacement: of one meter, never a number
between the one that was taken out and the one that was put in."""
from __future__ import annotations

import datetime as dt

import pytest
from bill_ratio_story_2790 import E, _z, ok
from meter_face_2790 import Meter
from test_meters_ratio_swap_2790 import OCT, app  # noqa: F401 - the fixture

AT = OCT + dt.timedelta(days=3, hours=10, minutes=5)


def around(app, final: float | None) -> Meter:  # noqa: F811
    """1000 on the old meter at 10:00, replaced at 10:05; the new one began at 5000 and shows 5000.4 at 10:20."""
    m = Meter(app, "feeder", 1, OCT, 0)
    m.walk(OCT, 3 * 48, 100)
    m.sample(AT - dt.timedelta(minutes=5), 1000)
    m.replace(AT, final, 5000, 1)
    m.sample(AT + dt.timedelta(minutes=15), 5000.4)
    m.flush()
    return m


@pytest.mark.parametrize("final", [None, 1000.2])
@pytest.mark.parametrize("minutes, value, shown", [(-3, 1000.0, (1000.0, 1000.2)), (5, 5000.1, (5000.0, 5000.4))])
def test_the_system_number_beside_a_typed_reading_is_of_the_same_meter(app, final, minutes, value, shown):  # noqa: F811
    m = around(app, final)
    r = ok(m.c.post(f"{E}/meters/{m.id}/manual-readings", json={"read_at": _z(AT + dt.timedelta(minutes=minutes)), "value": value, "unit": "kWh", "dry_run": True}))["reading"]
    assert r["system_kwh"] is None or shown[0] <= r["system_kwh"] <= shown[1], r["system_kwh"]
