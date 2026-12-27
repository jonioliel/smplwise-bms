"""BILL-SUBTRACTED-SILENT-2820, the second part: a formula takes a meter off, the meter was silent for a while, and what it measured then is divided by time. One band of a price
by the hour can come out negative then although the whole of the bill is not. The bill is refused, as it was: no energy is moved between the bands. But it says which meter
and which days, and does not send anybody to look for a fault in the formula.

By hand, December in Israel: 31 days, the peak from 17:00 to 22:00, 155 hours of 744. The main meter uses 0.25 kWh in each of these and 1.6 in each of the others: 38.75 and
942.4. The other meter used 372 at night, and reported only on the first and on the last midnight: half a kWh an hour, 77.5 of it in the peak. 38.75 less 77.5 is -38.75."""
from __future__ import annotations

import datetime as dt

import pytest
from energy_billing_world import utc
from test_energy_billing_api import API, draft, w  # noqa: F401 - the fixture
from test_energy_tou_billing import bill, hourly, loc, setup_tou

from smplwise.services import energy_billing as eb

DECEMBER = ("2026-12-01", "2026-12-31")
LESS = "[לוח ראשי] - [מזגן לובי]"


@pytest.fixture()
def quiet(w):  # noqa: F811
    hourly(w, "m1", loc(2026, 12, 1), loc(2027, 1, 2), load=lambda t: 250 if 17 <= t.hour < 22 else 1600)
    w.r.read("m2", loc(2026, 12, 1), 50_000)
    hourly(w, "m2", loc(2027, 1, 1), loc(2027, 1, 2), load=lambda t: 100, wh=422_000)
    w.clock.at = utc(2027, 1, 2, 9)
    return w


def test_a_band_below_zero_says_which_meter_was_silent_and_when(quiet):
    acc = setup_tou(quiet, formula=LESS)["account"]["id"]
    r = draft(quiet, acc, {"from": DECEMBER[0], "to": DECEMBER[1]})
    assert (r.status_code, r.json()["code"]) == (422, "formula_negative_gap")
    d, said = r.json()["details"], r.json()["user_message"]
    assert (d["kwh"], d["band"], d["period"]) == ("-38.75", "peak", {"from": DECEMBER[0], "to": DECEMBER[1]}), "the numbers are as they were"
    assert d["meter"] == {"id": "m2", "name": "מזגן לובי", "from": "2026-11-30T22:00:00Z", "to": "2026-12-31T22:00:00Z"}
    assert "המונה מזגן לובי לא דיווח מ-01.12.2026 00:00 עד 01.01.2027 00:00" in said and "חולק לפי זמן" in said and "יש לתקן את הנוסחה" not in said
    assert quiet.c.put("/api/v1/me/prefs", json={"ui.lang": "en"}).status_code == 200
    english = quiet.c.post(f"{API}/accounts/{acc}/bills", json={"period": {"from": DECEMBER[0], "to": DECEMBER[1]}, "client_request_id": "gap-en-0001"}).json()["user_message"]
    assert "Meter מזגן לובי did not report from 01.12.2026 00:00 to 01.01.2027 00:00" in english


def test_the_automatic_run_keeps_the_reason(quiet):
    acc = setup_tou(quiet, formula=LESS, first="2026-12-01")["account"]["id"]
    with quiet.db.connection() as conn:
        conn.execute("UPDATE energy_accounts SET auto_mode = 'issue', created_at = '2026-11-20T00:00:00Z' WHERE id = ?", (acc,))
    out = eb.auto_generate(quiet.db, now=quiet.clock.at)
    assert (out.created, out.failed) == (0, 1)
    with quiet.db.connection(mode="read") as conn:
        assert [tuple(r) for r in conn.execute("SELECT status, error_code FROM energy_auto_runs WHERE account_id = ?", (acc,))] == [("failed", "formula_negative_gap")]


def test_a_formula_that_is_wrong_is_told_as_one(quiet):
    """The same silence, and the whole of the bill is below zero: that is no matter of hours."""
    acc = setup_tou(quiet, formula="[מזגן לובי] - [לוח ראשי]")["account"]["id"]
    r = draft(quiet, acc, {"from": DECEMBER[0], "to": DECEMBER[1]})
    assert (r.status_code, r.json()["code"]) == (422, "formula_negative") and "יש לתקן את הנוסחה או את המונים" in r.json()["user_message"]


def test_no_silence_and_a_band_below_zero(w):  # noqa: F811
    """The other meter really used more in the peak than the main one: the meters or the formula are wrong."""
    hourly(w, "m1", loc(2026, 12, 1), loc(2027, 1, 2), load=lambda t: 250 if 17 <= t.hour < 22 else 1600)
    hourly(w, "m2", loc(2026, 12, 1), loc(2027, 1, 2), load=lambda t: 500, wh=50_000)
    w.clock.at = utc(2027, 1, 2, 9)
    r = draft(w, setup_tou(w, formula=LESS)["account"]["id"], {"from": DECEMBER[0], "to": DECEMBER[1]})
    assert (r.status_code, r.json()["code"], r.json()["details"]["band"]) == (422, "formula_negative", "peak")


def test_a_short_silence_does_not_explain_a_large_minus(w):  # noqa: F811
    """The meters are wrong as above, 0.25 less 0.5 in each hour of the peak, and the other meter was silent for three hours of it: 1.5 kWh. That is not what makes the peak -38.75."""
    hourly(w, "m1", loc(2026, 12, 1), loc(2027, 1, 2), load=lambda t: 250 if 17 <= t.hour < 22 else 1600)
    first, wh = loc(2026, 12, 1), 50_000
    for h in range(32 * 24 + 1):
        if h not in (10 * 24 + 18, 10 * 24 + 19):  # the 11th, from 17:00 to 20:00
            w.r.read("m2", first + dt.timedelta(hours=h), wh + 500 * h)
    w.clock.at = utc(2027, 1, 2, 9)
    r = draft(w, setup_tou(w, formula=LESS)["account"]["id"], {"from": DECEMBER[0], "to": DECEMBER[1]})
    assert (r.status_code, r.json()["code"], r.json()["details"]["kwh"]) == (422, "formula_negative", "-38.75")


def test_a_silence_that_leaves_every_band_above_zero_is_billed_as_it_was(w):  # noqa: F811
    hourly(w, "m1", loc(2026, 12, 1), loc(2027, 1, 2), load=lambda t: 1000)
    w.r.read("m2", loc(2026, 12, 1), 50_000)
    hourly(w, "m2", loc(2027, 1, 1), loc(2027, 1, 2), load=lambda t: 100, wh=422_000)
    w.clock.at = utc(2027, 1, 2, 9)
    assert bill(w, setup_tou(w, formula=LESS)["account"]["id"], *DECEMBER)["kwh"] == "372.00"
