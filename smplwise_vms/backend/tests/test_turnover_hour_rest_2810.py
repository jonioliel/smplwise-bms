"""TURNOVER-HOUR-REST-2810: what was left open around a turnover inside a day (docs/changes/TURNOVER-HOUR-REST-2810.md).

A corrected price reaches the hours of whoever entered that day; the last bill can be issued on the day itself; hours that are on nobody's bill
are said to whoever issues one; and the night the clock is moved back asks about no day twice. The world is of test_customer_turnover_2780
(17 September 2026, noon; 1 kWh and 20 litres an hour since 1 August); every name and number is invented."""
from __future__ import annotations

import datetime as dt
import uuid

import pytest
from energy_billing_world import utc
from tenants_gate_world import API
from test_customer_turnover_2780 import WATER, w, water  # noqa: F401 - the world is a fixture
from test_energy_tou_billing import definition

ENERGY = f"{API}/energy"
NOON = {"starts_on": "2026-09-12", "starts_time": "14:00"}  # 11:00 UTC
TODAY = {"starts_on": "2026-09-17", "starts_time": "10:00"}  # 07:00 UTC; the clock says 12:00
KINDS = pytest.mark.parametrize("base", [ENERGY, WATER], ids=["energy", "water"])


def last_of(w, base: str = ENERGY) -> dict:  # noqa: F811
    """The draft of the last bill of who left."""
    [bill] = [b for b in w.bills(w.old, base) if b["state"] == "draft"]
    return bill


def first_of(w, days: dict, base: str = ENERGY) -> dict:  # noqa: F811
    return w.draft(w.accounts(w.next_card(), base)[0]["id"], days, base=base)


def try_to_issue(w, bill: dict, base: str = ENERGY, **more):  # noqa: F811
    return w.c.post(f"{base}/bills/{bill['id']}/issue", json={"row_version": bill["row_version"], "client_request_id": uuid.uuid4().hex, **more})


def lines(bill: dict) -> list[tuple]:
    return [(x["from"], x["to"], x["price_entered"]) for x in bill["snapshot"]["lines"]]


def correction(w, bill: dict, base: str = ENERGY) -> dict:  # noqa: F811
    return w.ask("POST", f"{base}/bills/{bill['id']}/correct", {"client_request_id": uuid.uuid4().hex}, expect=201)


def cheaper(w, day: str = "2026-01-01", price: str = "0.6000", **more) -> dict:  # noqa: F811
    return w.ask("POST", f"{ENERGY}/tariffs/{w.tariff}/versions", {"price": price, "price_mode": "ex_vat", "effective_from": day, "confirm": True, **more})


# ================================================================ a price that is corrected after the turnover

def test_a_corrected_price_is_of_the_hours_of_who_entered_too(w):  # noqa: F811
    """106 kWh from the 12th at 14:00 until the 16th: 106 x 0.6 = 63.60, VAT 11.45."""
    w.save(**NOON)
    sealed = w.issue(last_of(w))
    done = cheaper(w)
    assert (done["plan"]["kind"], done["plan"]["applies_from"]) == ("later_only", "2026-09-12")
    first = first_of(w, {"from": "2026-09-12", "to": "2026-09-16"})
    assert lines(first) == [("2026-09-12", "2026-09-16", "0.6000")] and first["total"] == "75.05"
    again = correction(w, sealed)
    assert lines(again) == [("2026-09-01", "2026-09-12", "0.5000")] and again["total"] == sealed["total"], "the hours before it keep their price"
    second = correction(w, w.issue(again))
    assert lines(second) == lines(again), "and so does a correction of the correction"


def test_a_draft_of_who_entered_is_computed_again(w):  # noqa: F811
    w.save(**NOON)
    w.issue(last_of(w))
    before = first_of(w, {"from": "2026-09-12", "to": "2026-09-16"})
    done = cheaper(w)
    assert before["total"] == "62.54" and done["drafts"] == {"recomputed": 1, "failed": []}
    assert w.ask("GET", f"{ENERGY}/bills/{before['id']}")["total"] == "75.05"


def test_a_cancelled_last_bill_is_made_again_with_its_price(w):  # noqa: F811
    w.save(**NOON)
    sealed = w.issue(last_of(w))
    w.ask("POST", f"{ENERGY}/bills/{sealed['id']}/void", {"reason": "טעות"})
    cheaper(w)
    assert lines(w.draft(w.acc["id"], {"from": "2026-09-01", "to": "2026-09-12"})) == [("2026-09-01", "2026-09-12", "0.5000")]


def test_a_day_that_somebody_else_was_billed_whole_keeps_its_price(w):  # noqa: F811
    w.meter("m6", "מונה 6")
    other = w.account(w.customer("אורי לדוגמה"), "[מונה 6]", name="חשמל 6")
    w.save(**NOON)
    w.issue(last_of(w))
    w.issue(w.draft(other["id"], {"from": "2026-09-01", "to": "2026-09-12"}))
    assert cheaper(w)["plan"]["applies_from"] == "2026-09-13"


def test_a_price_that_began_on_that_day_is_not_taken_back(w):  # noqa: F811
    """0.55 from the 12th was there when the last bill was issued, so that bill has it, and so does its correction."""
    w.ask("POST", f"{ENERGY}/tariffs/{w.tariff}/versions", {"price": "0.5500", "price_mode": "ex_vat", "effective_from": "2026-09-12"}, expect=201)
    w.save(**NOON)
    sealed = w.issue(last_of(w))
    assert lines(sealed) == [("2026-09-01", "2026-09-11", "0.5000"), ("2026-09-12", "2026-09-12", "0.5500")]
    assert cheaper(w, "2026-09-12")["plan"]["applies_from"] == "2026-09-13", "as before: another price has that day already"
    assert lines(correction(w, sealed)) == lines(sealed)


def test_a_price_that_is_corrected_twice_reaches_that_day_twice(w):  # noqa: F811
    """6.00 was typed for 0.60, and then put right: the first correction is on nobody's bill yet, so it is replaced and not followed by another."""
    w.save(**NOON)
    sealed = w.issue(last_of(w))
    assert cheaper(w, price="6.0000")["plan"]["applies_from"] == "2026-09-12"
    first = first_of(w, {"from": "2026-09-12", "to": "2026-09-16"})
    assert lines(first) == [("2026-09-12", "2026-09-16", "6.0000")]
    done = cheaper(w, "2026-09-12")
    assert (done["plan"]["kind"], done["plan"]["applies_from"], done["drafts"]) == ("in_place", "2026-09-12", {"recomputed": 1, "failed": []})
    first = w.ask("GET", f"{ENERGY}/bills/{first['id']}")
    assert lines(first) == [("2026-09-12", "2026-09-16", "0.6000")] and first["total"] == "75.05"
    again = correction(w, sealed)
    assert lines(again) == [("2026-09-01", "2026-09-12", "0.5000")] and again["total"] == sealed["total"], "who left keeps the price of the bill"


@pytest.mark.parametrize("day, kind, applies, expected", [
    ("2026-09-10", "later_only", "2026-09-12", [("2026-09-12", "2026-09-16", "0.6000")]),
    ("2026-09-13", "in_place", "2026-09-13", [("2026-09-12", "2026-09-12", "0.5000"), ("2026-09-13", "2026-09-16", "0.6000")]),
], ids=["to an earlier day", "to a later day"])
def test_a_corrected_price_that_is_moved(w, day, kind, applies, expected):  # noqa: F811
    """The day that the person asks for, but never the hours that were billed; the wrong price is left on no hour."""
    w.save(**NOON)
    w.issue(last_of(w))
    [wrong] = [v for v in cheaper(w, price="6.0000")["versions"] if v["effective_from"] == "2026-09-12"]
    done = cheaper(w, day, replace_version_id=wrong["id"])
    assert (done["plan"]["kind"], done["plan"]["applies_from"]) == (kind, applies)
    assert sorted(v["price"] for v in done["versions"]) == ["0.5000", "0.6000"]
    assert lines(first_of(w, {"from": "2026-09-12", "to": "2026-09-16"})) == expected


def test_a_corrected_price_that_was_billed_is_not_replaced(w):  # noqa: F811
    """Who entered was billed with it until the 13th: the next correction begins after that bill, as with every bill."""
    w.save(**NOON)
    w.issue(last_of(w))
    cheaper(w, price="0.5500")
    w.issue(first_of(w, {"from": "2026-09-12", "to": "2026-09-13"}))
    done = cheaper(w, "2026-09-12")
    assert (done["plan"]["kind"], done["plan"]["applies_from"]) == ("later_only", "2026-09-14")


def test_the_same_with_a_price_by_the_hours_of_the_day(w):  # noqa: F811
    tariff = w.ask("POST", f"{ENERGY}/tariffs", {"name": "לפי שעות", "kind": "tou", "definition": definition(), "price_mode": "ex_vat", "effective_from": "2026-01-01"}, expect=201)
    w.ask("PATCH", f"{ENERGY}/accounts/{w.acc['id']}", {"tariff_id": tariff["id"], "base_revision": w.acc["revision"]})
    w.save(**NOON)
    sealed = w.issue(last_of(w))
    dear = {season: {"offpeak": "2.0000", "peak": "3.0000"} for season in ("summer", "winter", "transition")}
    done = w.ask("POST", f"{ENERGY}/tariffs/{tariff['id']}/versions", {"definition": definition(dear), "price_mode": "ex_vat", "effective_from": "2026-01-01", "confirm": True})
    assert (done["plan"]["kind"], done["plan"]["applies_from"]) == ("later_only", "2026-09-12")
    again = correction(w, sealed)
    assert lines(again) == lines(sealed) and again["total"] == sealed["total"]
    assert {price for _, _, price in lines(first_of(w, {"from": "2026-09-12", "to": "2026-09-16"}))} <= {"2.0000", "3.0000"}


def test_a_new_price_of_water_leaves_the_last_bill_as_it_is(w, water):  # noqa: F811
    """20 litres an hour, 106 hours: 2.120 m3 x 12."""
    w.save(**NOON)
    sealed = w.issue(last_of(w, WATER), WATER)
    tariff = w.ask("GET", f"{WATER}/tariffs")["items"][0]["id"]
    w.ask("POST", f"{WATER}/tariffs/{tariff}/versions", {"water_price": "12.00", "sewage_price": "5.00", "price_mode": "ex_vat", "effective_from": "2026-09-12"}, expect=201)
    first = first_of(w, {"from": "2026-09-12", "to": "2026-09-16"}, WATER)
    assert [(x["component"], x["amount_ex_vat"]) for x in first["snapshot"]["lines"]] == [("water", "25.44"), ("sewage", "10.60")]
    again = correction(w, sealed, WATER)
    assert again["total"] == sealed["total"] and lines(again) == lines(sealed)


# ================================================================ the last bill on the day itself

@KINDS
def test_the_last_bill_is_issued_on_the_day_itself(w, water, base):  # noqa: F811
    w.save(**TODAY)
    r = try_to_issue(w, last_of(w, base), base)
    assert r.status_code == 200, r.text
    assert r.json()["issue_date"] == "2026-09-17" and r.json()["snapshot"]["period"]["to_time"] == "10:00"


@KINDS
def test_a_quarter_of_an_hour_that_still_runs_is_waited_for(w, water, base):  # noqa: F811
    """12:05 is inside the quarter from 12:00, and what is counted until 12:15 is split between the two."""
    w.clock.at = utc(2026, 9, 17, 9, 10)
    w.save(starts_on="2026-09-17", starts_time="12:05", accept=True)
    r = try_to_issue(w, last_of(w, base), base)
    assert (r.status_code, r.json()["code"]) == (422, "period_invalid") and "12:15" in r.json()["user_message"]


def test_a_meter_that_did_not_report_since_is_waited_for_until_the_day_is_over(w):  # noqa: F811
    w.r.m["m5"].readings = [r for r in w.r.m["m5"].readings if r[0] <= utc(2026, 9, 17, 5)]
    w.save(**TODAY, accept=True)
    r = try_to_issue(w, last_of(w))
    assert (r.status_code, r.json()["code"]) == (409, "meter_not_reported") and "מונה 5" in r.json()["user_message"]
    w.clock.at = utc(2026, 9, 17, 21, 30)
    assert try_to_issue(w, last_of(w)).status_code == 200, "from the next day on a person decides, as before"


@KINDS
def test_a_bill_of_whole_days_waits_for_its_last_day(w, water, base):  # noqa: F811
    account = w.acc if base == ENERGY else w.water
    bill = w.draft(account["id"], {"from": "2026-09-01", "to": "2026-09-17"}, base=base)
    assert try_to_issue(w, bill, base).json()["code"] == "period_invalid"


def test_the_issue_date_is_not_before_the_last_day(w):  # noqa: F811
    w.save(**NOON)
    bill = last_of(w)
    assert try_to_issue(w, bill, issue_date="2026-09-11").status_code == 422
    assert try_to_issue(w, bill, issue_date="2026-09-12").json()["issue_date"] == "2026-09-12"


# ================================================================ hours that are on nobody's bill

def quiet(w, since: dt.datetime, until: dt.datetime | None = None) -> None:  # noqa: F811
    """The meter says nothing between the two."""
    w.r.m["m5"].readings = [r for r in w.r.m["m5"].readings if r[0] <= since or (until is not None and r[0] >= until)]


def before_issue(w, bill: dict, base: str = ENERGY) -> dict:  # noqa: F811
    return w.ask("GET", f"{base}/bills/{bill['id']}/before-issue")


def test_whoever_issues_sees_the_hours_that_nobody_pays_for(w, monkeypatch):  # noqa: F811
    """Quiet from the 12th at 08:00, out at 14:00, and it counts again on the 13th at 09:00: 25 kWh in 25 hours, six of them his."""
    kept = list(w.r.m["m5"].readings)
    quiet(w, utc(2026, 9, 12, 5))
    w.save(**NOON, accept=True)
    said = before_issue(w, last_of(w))
    assert said["unbilled_hours"] == [{"meter": {"id": "m5", "name": "מונה 5"}, "from": "2026-09-12T05:00:00Z", "to": "2026-09-12T11:00:00Z", "amount": None, "bill": None,
                                       "change": None, "correction_id": None, "subtracted": False}]
    assert (said["revision"], said["reason_required"]) == (None, False), "it is said, and stops nothing"
    sealed = w.issue(last_of(w))
    first = first_of(w, {"from": "2026-09-12", "to": "2026-09-16"})
    assert before_issue(w, first)["unbilled_hours"] == [], "the meter is still quiet: nobody knows how much"
    w.r.m["m5"].readings = kept
    quiet(w, utc(2026, 9, 12, 5), utc(2026, 9, 13, 6))
    first = w.ask("POST", f"{ENERGY}/bills/{first['id']}/recalculate", {"row_version": first["row_version"]})
    assert before_issue(w, first)["unbilled_hours"] == [{"meter": {"id": "m5", "name": "מונה 5"}, "from": "2026-09-12T05:00:00Z", "to": "2026-09-12T11:00:00Z", "amount": "6.00",
                                                         "bill": {"id": sealed["id"], "number": sealed["number"]}, "change": "6.00", "correction_id": None, "subtracted": False}]
    with monkeypatch.context() as m:  # CUSTOMER-ROLE-BUILDING-2810: the last bill is of an account outside her building
        m.setattr("smplwise.routers.energy_billing._named", lambda _conn, _principal: frozenset({first["account_id"]}))
        [hours] = before_issue(w, first)["unbilled_hours"]
        assert (hours["amount"], hours["bill"], hours["change"]) == ("6.00", {"id": "other", "number": ""}, None)
    again = correction(w, sealed)
    assert float(again["kwh"]) - float(sealed["kwh"]) == 6 and before_issue(w, again)["unbilled_hours"] == []
    w.issue(again)
    assert before_issue(w, first)["unbilled_hours"] == [], "the correction has them"


def test_the_same_at_midnight(w):  # noqa: F811
    quiet(w, utc(2026, 9, 14, 11), utc(2026, 9, 15, 5))
    kept, w.r.m["m5"].readings = w.r.m["m5"].readings, [r for r in w.r.m["m5"].readings if r[0] <= utc(2026, 9, 14, 11)]
    w.save(accept=True)
    [said] = before_issue(w, last_of(w))["unbilled_hours"]
    assert (said["from"], said["to"], said["amount"]) == ("2026-09-14T11:00:00Z", "2026-09-14T21:00:00Z", None)
    w.issue(last_of(w))
    w.r.m["m5"].readings = kept
    [said] = before_issue(w, first_of(w, {"from": "2026-09-15", "to": "2026-09-16"}))["unbilled_hours"]
    assert said["amount"] == "10.00"


def test_a_bill_that_is_not_beside_a_turnover_says_nothing(w):  # noqa: F811
    """Its own next bill has what a quiet meter counted meanwhile."""
    quiet(w, utc(2026, 9, 12, 5))
    assert before_issue(w, w.draft(w.acc["id"], {"from": "2026-09-01", "to": "2026-09-14"}))["unbilled_hours"] == []


@KINDS
def test_a_turnover_with_all_its_readings_says_nothing(w, water, base):  # noqa: F811
    w.save(**NOON)
    assert before_issue(w, last_of(w, base), base)["unbilled_hours"] == []
    w.issue(last_of(w, base), base)
    assert before_issue(w, first_of(w, {"from": "2026-09-12", "to": "2026-09-16"}, base), base)["unbilled_hours"] == []


# ================================================================ the night the clock is moved back

def test_the_night_the_clock_is_moved_back_has_no_day_twice(w):  # noqa: F811
    """25 October 2026: out at the first 01:50 (22:50 UTC) and in at the second 01:10 (23:10 UTC), twenty minutes later."""
    w.meter("m7", "מונה 7", start=utc(2026, 10, 1), until=utc(2026, 10, 28))
    w.r.m["m5"].readings += [(at, wh + 5_000_000, False) for at, wh, _ in w.r.m["m7"].readings]
    w.clock.at = utc(2026, 10, 28, 9)
    days = {"ends_on": "2026-10-25", "ends_time": "01:50", "starts_on": "2026-10-25", "starts_time": "01:10", "starts_later": True}
    w.save(**days, accept=True)
    w.issue(last_of(w))
    first = first_of(w, {"from": "2026-10-25", "to": "2026-10-27"})
    assert first["snapshot"]["period"]["start_utc"] == "2026-10-24T23:10:00Z"
    assert before_issue(w, first)["billed"] == []
