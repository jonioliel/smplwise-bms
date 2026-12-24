"""BILL-JUMP-HOLD-2800, BILL-JUMP-REMOVE-2800 beside METERS-RATIO-2790: after a correction of the transformer ratio the counter stays on the scale it
began with. A jump, what is taken off and the limit of the meter are energy, on the scale of the bill."""
from __future__ import annotations

import datetime as dt
import json
import uuid

import pytest
from bill_ratio_story_2790 import E, account, draft, issue, ok, set_ratio, tariffs
from test_energy_store import add_meter, feed, local, ts
from test_meters_ratio_2790 import app, fix  # noqa: F401 - `app` is the fixture

from smplwise.services import energy_store as st
from smplwise.services.energy_provider import EnergyProvider

UTC = dt.timezone.utc


def _connected_with_60(app, load: int, jump: int = 0, *, ratio: int = 60, since: tuple[int, int] = (9, 25), at: tuple[int, ...] = (10, 20, 12), silent: tuple = ()) -> dict:  # noqa: F811
    """The transformer is 80 and the meter was connected with 60, or `ratio`. `load`: the energy of an hour, in Wh; `jump`: a false one in the hour that
    ends `at`. `silent`: hours without a reading."""
    c, db, settings = app
    mid = add_meter(db, "feeder")
    set_ratio(db, mid, ratio)
    after, gone = ts(local(2026, *at)), {ts(local(2026, *x)) for x in silent}
    hours = range(ts(local(2026, *since)), ts(local(2026, 11, 2)) + 1, 3600)
    feed(st.store_for(settings), mid, [(t, (1_000_000_000 + i * load + (jump if t >= after else 0)) * ratio // 80) for i, t in enumerate(hours) if t not in gone])
    return {"c": c, "db": db, "settings": settings, "mid": mid}


def _bill(f: dict, bill: dict) -> dict:
    return ok(f["c"].get(f"{E}/bills/{bill['id']}"))


def _asked(f: dict, bill: dict) -> list[dict]:
    return ok(f["c"].get(f"{E}/bills/{bill['id']}/before-issue"))["readings"]


def _take_off(f: dict, bill: dict) -> tuple[str, dict]:
    """(what was proposed, the bill without it)"""
    [line] = _asked(f, bill)
    body = {"row_version": _bill(f, bill)["row_version"], "meter_id": line["meter"]["id"], "at": line["at"], "amount": line["take_off"], "reason": "wrong reading"}
    return line["take_off"], ok(f["c"].post(f"{E}/bills/{bill['id']}/jumps", json=body))


def _log(f: dict, bill: dict) -> list[tuple]:
    """What the log says about jumps: (the action, how much, whether it is because of the scale, the bill it came from)"""
    with f["db"].connection(mode="read") as conn:
        rows = conn.execute("SELECT action, details_json, actor_id FROM energy_bill_events WHERE bill_id = ? AND action LIKE 'jump_%' ORDER BY rowid", (bill["id"],)).fetchall()
    assert all(r["actor_id"] is None for r in rows if json.loads(r["details_json"]).get("rescaled")), "nobody did that"
    return [(r["action"], d["kwh"], d.get("rescaled", False), d.get("from_bill")) for r in rows for d in [json.loads(r["details_json"])]]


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


@pytest.mark.parametrize("deleted", [False, True])
@pytest.mark.parametrize("ratio,first", [(60, ("9705.00", "3000.00", "6705.00")), (100, ("16175.00", "5000.00", "11175.00"))])
def test_what_was_taken_off_follows_a_corrected_ratio(app, ratio, first, deleted):  # noqa: F811
    """3,000 or 5,000 of the counter, and with 80 the same false part is 4,000. Also when the readings that showed it were deleted."""
    f = _connected_with_60(app, 12_000, 4_000_000, ratio=ratio)
    c = f["c"]
    d = draft(c, account(c, "shop", "[feeder]", tariffs(c)[0]), "2026-10-01", "2026-10-31")
    off, after = _take_off(f, d)
    assert (d["kwh"], off, after["kwh"], after["waits_for"]) == (*first, None)
    if deleted:
        ok(c.patch(f"{E}/settings", json={"energy.raw_retention_days": 7}))
        st.store_for(f["settings"]).prune(raw_before=ts(local(2026, 10, 26)), intervals_before=0, daily_before=dt.date(2000, 1, 1))
    fix(f, "2026-10-01", 80)
    for n in (1, 2):
        d = _bill(f, d)
        assert (d["kwh"], d["waits_for"], _asked(f, d)) == ("8940.00", None, []), "745 hours of 12 kWh"
        [gone] = d["snapshot"]["meters"][0]["removed"]
        assert (gone["kwh"], gone["jump"]) == ("4000.00", "4012.00")
        assert _log(f, d) == [("jump_removed", first[1], False, None), ("jump_removed", "4000.00", True, None)], f"computed {n} times, told once"
        ok(c.post(f"{E}/bills/{d['id']}/recalculate", json={"row_version": d["row_version"]}))
    fix(f, "2026-10-01", ratio)
    d = _bill(f, d)
    assert (d["kwh"], d["snapshot"]["meters"][0]["removed"][0]["kwh"]) == first[:0:-1], "and back"


def test_what_was_taken_off_follows_a_calibration(app):  # noqa: F811
    """A calibration does not compute the drafts again. The next computation, and so the issue, has both."""
    f = _connected_with_60(app, 12_000, 4_000_000, ratio=80)
    c = f["c"]
    d = draft(c, account(c, "shop", "[feeder]", tariffs(c)[0]), "2026-10-01", "2026-10-31")
    assert _take_off(f, d)[1]["kwh"] == "8940.00"
    ok(c.post(f"{E}/meters/{f['mid']}/calibrations", json={"effective_date": "2026-10-01", "factor": "1.1"}))
    d = _bill(f, d)
    r = c.post(f"{E}/bills/{d['id']}/issue", json={"row_version": d["row_version"], "client_request_id": uuid.uuid4().hex})
    assert (r.status_code, r.json()["code"]) == (409, "draft_stale")
    d = _bill(f, d)
    assert (d["kwh"], d["waits_for"]) == ("9834.00", None), "8,940 x 1.1"
    assert _log(f, d) == [("jump_removed", "4000.00", False, None), ("jump_removed", "4400.00", True, None)]
    assert issue(c, d)["kwh"] == "9834.00"


def test_a_calibration_from_a_later_day_changes_nothing_that_was_taken_off(app):  # noqa: F811
    f = _connected_with_60(app, 12_000, 4_000_000, ratio=80)
    c = f["c"]
    d = draft(c, account(c, "shop", "[feeder]", tariffs(c)[0]), "2026-10-01", "2026-10-31")
    _take_off(f, d)
    ok(c.post(f"{E}/meters/{f['mid']}/calibrations", json={"effective_date": "2026-10-25", "factor": "1.1"}))
    d = ok(c.post(f"{E}/bills/{d['id']}/recalculate", json={"row_version": _bill(f, d)["row_version"]}))
    assert (d["kwh"], d["waits_for"], len(_log(f, d))) == ("9142.80", None, 1), "169 hours of 1.2 kWh more"


def test_a_corrected_ratio_from_the_midnight_a_jump_passes_over(app):  # noqa: F811
    """September was issued without its half of the jump, with 60. October has 80, and its half is taken off as 2,000."""
    f = _connected_with_60(app, 12_000, 4_000_000, since=(9, 1), at=(10, 1, 1), silent=((10, 1),))
    c = f["c"]
    aid = account(c, "shop", "[feeder]", tariffs(c)[0])
    one = draft(c, aid, "2026-09-01", "2026-09-30")
    off, one = _take_off(f, one)
    assert (off, one["kwh"]) == ("3000.00", "6480.00"), "720 hours of 9 kWh"
    two = draft(c, aid, "2026-10-01", "2026-10-31")
    assert (two["kwh"], two["waits_for"]) == ("8205.00", "previous_bill"), "745 hours of 9 kWh, and half of the jump until September is issued"
    issue(c, one)
    fix(f, "2026-10-01", 80)
    two = _bill(f, two)
    assert (two["kwh"], two["waits_for"], _asked(f, two)) == ("8940.00", None, []), "745 hours of 12 kWh"
    assert two["snapshot"]["meters"][0]["removed"][0]["kwh"] == "2000.00"


def test_a_jump_over_the_midnight_of_a_corrected_ratio_is_counted_on_two_scales(app):  # noqa: F811
    f = _connected_with_60(app, 12_000, 4_000_000, at=(10, 11, 1), silent=((10, 11),))
    c = f["c"]
    fix(f, "2026-10-11", 80)
    d = draft(c, account(c, "shop", "[feeder]", tariffs(c)[0]), "2026-10-01", "2026-10-31")
    assert (d["kwh"], d["waits_for"]) == ("11720.00", "meter_reading"), "240 hours of 9 kWh, 505 of 12, and 1,500 and 2,000 of the jump"
    off, d = _take_off(f, d)
    assert (off, d["kwh"], d["waits_for"]) == ("3498.93", "8221.07", None), "3,521 in two hours, less twice the 11.035 of an hour of the rest of the bill"


def test_a_correction_of_a_bill_takes_over_what_was_taken_off_on_the_scale_of_today(app):  # noqa: F811
    """An issued bill closes the days of its meter to corrections, so a scale that changed under it comes from outside, such as a restored copy."""
    f = _connected_with_60(app, 12_000, 4_000_000, ratio=80)
    c = f["c"]
    d = draft(c, account(c, "shop", "[feeder]", tariffs(c)[0]), "2026-10-01", "2026-10-31")
    sealed = issue(c, _take_off(f, d)[1])

    def correct() -> dict:
        return ok(c.post(f"{E}/bills/{sealed['id']}/correct", json={"client_request_id": uuid.uuid4().hex}), 201)

    same = correct()
    assert (same["kwh"], same["waits_for"], _log(f, same)) == ("8940.00", None, [("jump_removed", "4000.00", False, sealed["number"])])
    assert c.delete(f"{E}/bills/{same['id']}", params={"row_version": same["row_version"]}).status_code == 204
    with f["db"].connection() as conn:
        conn.execute("""INSERT INTO energy_meter_calibrations(id, meter_id, epoch_id, effective_date, effective_from, factor, created_at)
                        SELECT 'cal', meter_id, id, '2026-10-01', '2026-09-30T21:00:00Z', '1.1', '2026-11-02T00:00:00Z' FROM energy_meter_epochs WHERE meter_id = ?""", (f["mid"],))
    new = correct()
    assert (new["kwh"], new["waits_for"]) == ("9834.00", None)
    assert _log(f, new) == [("jump_removed", "4000.00", False, sealed["number"]), ("jump_removed", "4400.00", True, None)]
    assert _bill(f, sealed)["kwh"] == "8940.00", "the issued bill stays as it was printed"


@pytest.mark.parametrize("load,asked", [(13_000_000, False), (15_000_000, True)])
def test_the_limit_is_compared_with_the_real_pace(app, load, asked):  # noqa: F811
    """The correction sets the limit to 276 kW, and above fifty times that a person is asked: 13,800 kW, which the counter shows as 10,350."""
    f = _connected_with_60(app, load)
    fix(f, "2026-10-01", 80)
    with f["db"].connection(mode="read") as conn:
        found = EnergyProvider(conn, st.store_for(f["settings"])).steps(f["mid"], dt.datetime(2026, 10, 1, tzinfo=UTC), dt.datetime(2026, 11, 1, tzinfo=UTC))
    assert found and {s.over_limit for s in found} == {load if asked else None}
