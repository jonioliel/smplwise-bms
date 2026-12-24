"""METERS-RATIO-REST-2810: a transformer ratio that was forgotten on a new meter, on the day the place passed to another customer, after the bill of who left
was issued. The correction begins where that bill ends, and the bill stays. Every number is counted by hand; every name is invented.

The old meter counts 1 kWh an hour until 14:00 and half a kWh until 14:05. The new one shows 0.2 at 14:15 and one more every hour, and each of them is 20 kWh."""
from __future__ import annotations

import datetime as dt
import uuid

import pytest
from test_bill_hours_2800 import DAY, SEP1, SEP30, UTC, YEARS_LATER, World
from test_energy_store import env, local, ts  # noqa: F401 - the fixture
from test_meter_and_customer_same_day_2800 import swapped

from smplwise.services import energy_billing as eb
from smplwise.services import energy_sampler

E = "/api/v1/energy"


def _z(at: dt.datetime) -> str:
    return eb._iso(at.astimezone(UTC))


def ok(r, code: int = 200) -> dict:
    assert r.status_code == code, r.text
    return r.json()


def correct(w: World, day: str = "2026-09-15", ratio: float = 20, code: int = 200, **more) -> dict:
    revision = ok(w.c.get(f"{E}/meters/{w.mid}"))["revision"]
    return ok(w.c.post(f"{E}/meters/{w.mid}/ratio", json={"revision": revision, "effective_date": day, "ratio": ratio, **more}), code)


def left(env, hour: int, minute: int) -> tuple[World, dt.datetime, dict]:  # noqa: F811
    """The ratio was forgotten, the place passed on at that hour, and the final bill was issued."""
    w, at = swapped(env, ratio=1), local(2026, 9, 15, hour, minute)
    w.hand_over(at)
    b = ok(w.c.post(f"{E}/accounts/{w.old}/bills", json={"period": {"from": "2026-09-01", "to": "2026-09-15"}, "client_request_id": uuid.uuid4().hex}), 201)
    b = ok(w.c.post(f"{E}/bills/{b['id']}/issue", json={"row_version": b["row_version"], "client_request_id": uuid.uuid4().hex}))
    assert b["snapshot"]["period"]["end_utc"] == _z(at)
    return w, at, b


@pytest.mark.parametrize("hour, minute, inside, billed, entered", [
    (18, 15, True, "354.70", "7315.00"),   # 365.75 hours of 20 are left
    (18, 20, True, "354.78", "7313.34"),   # 83 of the 250 Wh of the quarter hour are in the bill, and the rest is multiplied
    (14, 7, True, "350.33", "7398.20"),    # 8 of the 10 minutes of the new meter in that quarter hour, 3.2 kWh, and 369.75 hours
    (14, 5, False, "350.23", "7399.00"),   # nothing the new meter counted is in the bill: all of it is multiplied
    (14, 3, False, "350.14", "7399.20"),   # and 0.2 of the old meter
])
def test_the_correction_begins_where_the_bill_of_who_left_ends(env, hour, minute, inside, billed, entered):  # noqa: F811
    w, at, sealed = left(env, hour, minute)
    assert sealed["kwh"] == billed
    log = ok(w.c.get(f"{E}/meters/{w.mid}/ratio"))
    assert (log["first_date"], log["first_from"]) == ("2026-09-15", _z(at) if inside else None)
    assert [b["number"] for b in log["bills"]] == ([sealed["number"]] if inside else [])
    refused = correct(w, "2026-09-14", code=422)
    assert refused["code"] == "ratio_before_counter"
    shown = correct(w, dry_run=True)["preview"]
    assert (shown["effective_date"], shown["starts_at"]) == ("2026-09-15", _z(at) if inside else None)
    assert correct(w)["preview"] == shown
    assert ok(w.c.get(f"{E}/bills/{sealed['id']}")) == sealed
    [change] = ok(w.c.get(f"{E}/meters/{w.mid}/ratio"))["changes"]
    assert (change["effective_date"], change["starts_at"]) == ("2026-09-15", _z(at) if inside else None)
    for now in (local(2026, 10, 2), YEARS_LATER):
        if now is YEARS_LATER:
            assert energy_sampler.retention(w.db, w.settings, ts(now))["removed"]["intervals"] > 0
        assert w.month(w.new, DAY, SEP30, now)["kwh"] == entered
        if hour == 18:  # in the quarter hour of the two meters, what each of them counted is known now, and the bill was split by the time
            assert w.month(w.old, SEP1, DAY, now)["kwh"] == billed


def test_the_consumption_that_is_shown_is_only_of_the_time_after_the_bill(env):  # noqa: F811
    w, at, _sealed = left(env, 18, 15)
    p = correct(w, dry_run=True)["preview"]
    assert p["after_kwh"] == pytest.approx(20 * p["before_kwh"], abs=0.02) and p["months"][0]["before_kwh"] == 365.75
    correct(w)
    day = {"from": _z(local(2026, 9, 15)), "to": _z(local(2026, 9, 16))}
    for step in ("1d", "1h", "15m"):
        items = ok(w.c.get(f"{E}/meters/{w.mid}/series", params={**day, "step": step}))["items"]
        assert sum(i["kwh"] or 0 for i in items) == pytest.approx(14.5 + 0.2 + 4 + 5.75 * 20, abs=0.01), step


def test_the_bill_of_who_entered_says_from_which_hour(env):  # noqa: F811
    w, _at, sealed = left(env, 18, 15)
    correct(w)
    new = w.bill(w.new, DAY, SEP30)
    [n] = [n for n in new["notes"] if n["code"] == "ratio_changed"]
    assert "15.09.2026 18:15" in n["text_he"] and "20" in n["text_he"]
    start, end = new["meters"][0]["start"], sealed["snapshot"]["meters"][0]["end"]
    assert (end["reading_kwh"], start["reading_kwh"], start["face_kwh"], start["ratio"]) == ("4.200", "84.000", "4.200", "20")


def test_the_day_stays_divided_when_the_turnover_is_undone(env):  # noqa: F811
    """The correction needs the quarter hours of that day as the turnover did, and in every archive."""
    from smplwise.services import account_span

    w, at, _sealed = left(env, 18, 15)
    correct(w)
    with w.db.connection() as conn:
        conn.execute("DELETE FROM settings WHERE key LIKE 'customers.account%'")
        assert account_span.split_at(conn, "energy", w.mid) == [ts(at)]
    energy_sampler.retention(w.db, w.settings, ts(YEARS_LATER))
    whole = {"meter_ids": w.mid, "from": _z(local(2026, 9, 1)), "to": _z(local(2026, 10, 1))}
    assert ok(w.c.get(f"{E}/consumption", params=whole))["items"][0]["kwh"] == pytest.approx(354.7 + 7315, abs=0.01)


def test_the_same_day_can_be_corrected_again(env):  # noqa: F811
    w, at, sealed = left(env, 18, 15)
    correct(w, ratio=200)
    correct(w)
    log = ok(w.c.get(f"{E}/meters/{w.mid}/ratio"))
    assert [(c["ratio"], c["ratio_before"], c["starts_at"], c["voided_at"] is None) for c in log["changes"]] == [(20, 200, _z(at), True), (200, 1, _z(at), False)]
    assert w.month(w.new, DAY, SEP30)["kwh"] == "7315.00" and ok(w.c.get(f"{E}/bills/{sealed['id']}")) == sealed


def test_a_bill_of_whole_days_still_holds_its_last_day(env):  # noqa: F811
    """Without an hour the bill ends at a midnight, and the correction begins there, as before."""
    w = swapped(env, ratio=1)
    b = ok(w.c.post(f"{E}/accounts/{w.old}/bills", json={"period": {"from": "2026-09-01", "to": "2026-09-15"}, "client_request_id": uuid.uuid4().hex}), 201)
    ok(w.c.post(f"{E}/bills/{b['id']}/issue", json={"row_version": b["row_version"], "client_request_id": uuid.uuid4().hex}))
    log = ok(w.c.get(f"{E}/meters/{w.mid}/ratio"))
    assert (log["first_date"], log["first_from"]) == ("2026-09-16", None)
    assert correct(w, code=409)["code"] == "ratio_billed"
    assert correct(w, "2026-09-16")["preview"]["starts_at"] is None
