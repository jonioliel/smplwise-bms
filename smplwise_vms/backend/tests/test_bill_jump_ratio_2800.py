"""BILL-JUMP-HOLD-2800, BILL-JUMP-REMOVE-2800 beside METERS-RATIO-2790: after a correction of the transformer ratio the counter stays on the scale it
began with. A jump, what is taken off and the limit of the meter are energy, on the scale of the bill."""
from __future__ import annotations

import datetime as dt

import pytest
from bill_ratio_story_2790 import E, account, draft, ok, set_ratio, tariffs
from test_energy_store import add_meter, feed, local, ts
from test_meters_ratio_2790 import app, fix  # noqa: F401 - `app` is the fixture

from smplwise.services import energy_store as st
from smplwise.services.energy_provider import EnergyProvider

UTC = dt.timezone.utc


def _connected_with_60(app, load: int, jump: int = 0) -> dict:  # noqa: F811
    """The transformer is 80 and the meter was connected with 60, on 1.9. `load`: the energy of an hour, in Wh; `jump`: a false one on 20.10 at noon."""
    c, db, settings = app
    mid = add_meter(db, "feeder")
    set_ratio(db, mid, 60)
    at = ts(local(2026, 10, 20, 12))
    hours = range(ts(local(2026, 9, 25)), ts(local(2026, 11, 2)) + 1, 3600)
    feed(st.store_for(settings), mid, [(t, (1_000_000_000 + i * load + (jump if t >= at else 0)) * 60 // 80) for i, t in enumerate(hours)])
    return {"c": c, "db": db, "settings": settings, "mid": mid}


def test_a_false_jump_is_told_and_taken_off_on_the_scale_of_the_bill(app):  # noqa: F811
    f = _connected_with_60(app, 12_000, 4_000_000)
    c = f["c"]
    d = draft(c, account(c, "shop", "[feeder]", tariffs(c)[0]), "2026-10-01", "2026-10-31")
    assert (d["waits_for"], d["kwh"]) == ("meter_reading", "9705.00"), "745 hours of 9 kWh and a jump of 3,000, with 60"
    fix(f, "2026-10-01", 80)
    d = ok(c.get(f"{E}/bills/{d['id']}"))
    assert (d["waits_for"], d["kwh"]) == ("meter_reading", "12940.00"), "745 hours of 12 kWh and the jump of 4,000"
    [line] = ok(c.get(f"{E}/bills/{d['id']}/before-issue"))["readings"]
    assert (line["kind"], line["amount"], line["take_off"]) == ("jump", "4012.00", "4000.00")
    body = {"row_version": d["row_version"], "meter_id": line["meter"]["id"], "at": line["at"], "amount": line["take_off"], "reason": "wrong reading"}
    d = ok(c.post(f"{E}/bills/{d['id']}/jumps", json=body))
    assert (d["waits_for"], d["kwh"]) == (None, "8940.00")


@pytest.mark.parametrize("load,asked", [(13_000_000, False), (15_000_000, True)])
def test_the_limit_is_compared_with_the_real_pace(app, load, asked):  # noqa: F811
    """The correction sets the limit to 276 kW, and above fifty times that a person is asked: 13,800 kW, which the counter shows as 10,350."""
    f = _connected_with_60(app, load)
    fix(f, "2026-10-01", 80)
    with f["db"].connection(mode="read") as conn:
        found = EnergyProvider(conn, st.store_for(f["settings"])).steps(f["mid"], dt.datetime(2026, 10, 1, tzinfo=UTC), dt.datetime(2026, 11, 1, tzinfo=UTC))
    assert found and {s.over_limit for s in found} == {load if asked else None}
