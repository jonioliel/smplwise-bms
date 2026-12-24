"""BILL-JUMP-REMOVE-2800: whoever issues bills takes a false jump of a meter off a draft, with an amount and a reason, or puts it back. The paper has
the amount and the time, the log of the bill has the name and the reason too, and the reading itself stays. Electricity and water.

The numbers of the first tests are counted by hand: the meter uses 0.90 kWh an hour, and one hour of September counted 400.90."""
from __future__ import annotations

import datetime as dt
import json
import re
from zoneinfo import ZoneInfo

import pytest

from conftest import as_user, bind
from energy_billing_world import utc
from smplwise.services import bill_readings, bill_removed
from smplwise.services import energy_billing as eb
from smplwise.services import energy_store as st
from smplwise.services.bill_pdf_html import build_html
from smplwise.services.bill_pdf_model import BillSnapshot
from smplwise.services.energy_provider import odd_events
from test_bill_jump_hold_2800 import WHY, _bill, _events, _more, _water
from test_bill_same_days_2800 import MAIN, WAPI, _backdate, _days, _draft, _issue, _notices, _water_issue
from test_energy_billing_api import API, OCT1, SEP1, W, add_account, setup_billing, w  # noqa: F401 - `w` is the fixture
from test_energy_tou_billing import band_kwh, hourly, loc, setup_tou
from test_energy_tou_billing import bill as tou_bill
from test_water_billing_s3 import TZ as WTZ
from test_water_billing_s3 import app, local  # noqa: F401 - `app` is the fixture

T0, T1 = utc(2026, 9, 10, 8), utc(2026, 9, 10, 9)
FALSE = "תקלה בתקשורת, המונה במקום מראה פחות"
OCT = {"from": "2026-10-01", "to": "2026-10-31"}
HOUR = dt.timedelta(hours=1)
MIDNIGHT = {"jump": (OCT1 - HOUR, OCT1 + HOUR, 401_800), "end": utc(2026, 11, 1, 22), "total": 401_800 + 1487 * 900}


def _odd(wh: int, *parts: tuple, meter: str = "m1") -> tuple:
    """A jump, all of it beyond the pace, counted in these parts."""
    return (meter, parts[0][0], parts[-1][1], "jump", wh, sum(p[2] for p in parts), None, parts)


def _meter(w: W, jump: tuple[dt.datetime, dt.datetime, int] = (T0, T1, 400_900), end: dt.datetime = OCT1, total: int = 1_050_000, start: int = 1_000_000) -> None:
    """m1 counts `total` from September 1st until `end`: `jump`, and the rest of the time evenly."""
    a, b, wh = jump
    rate = (total - wh) / ((end - SEP1) - (b - a)).total_seconds()
    before = start + round(rate * (a - SEP1).total_seconds())
    for at, value in ((SEP1, start), (a, before), (b, before + wh), (end, start + total)):
        w.r.read("m1", at, value)
    w.r.read("m2", SEP1, 0)
    w.r.read("m2", end, 100_000)
    w.r.odd = [_odd(wh, (a, b, wh))]


def _account(w: W, price: str = "0.6000", formula: str = MAIN, **kw) -> dict:
    s = setup_billing(w, auto_mode="off")
    t = w.c.post(f"{API}/tariffs", json={"name": "תעריף הבדיקה", "price": price, "price_mode": "ex_vat", "effective_from": "2026-01-01"})
    return add_account(w, s["customer"]["id"], t.json()["id"], formula, **kw)


def _change(w: W, d: dict, amount: str | None, reason: str = FALSE, meter: str = "m1", at: str | None = None, preview: bool = False, **kw):
    at = at or _days(w, d)["readings"][0]["at"]
    return w.c.post(f"{API}/bills/{d['id']}/jumps{'/preview' if preview else ''}", json={"row_version": d["row_version"], "meter_id": meter, "at": at, "amount": amount, "reason": reason}, **kw)


def _off(w: W, d: dict, amount: str | None = "400.00", **kw) -> dict:
    r = _change(w, d, amount, **kw)
    assert r.status_code == 200, r.text
    return r.json()


def _codes(b: dict) -> list[str]:
    return [n["code"] for n in b["snapshot"]["notes"]]


# ---------------------------------------------------------------- one bill

def test_a_false_jump_is_taken_off_and_the_bill_is_issued_without_it(w):
    _meter(w)
    d = _draft(w, _account(w)["id"])
    assert (d["kwh"], d["total"], d["waits_for"]) == ("1050.00", "743.40", "meter_reading")
    [line] = _days(w, d)["readings"]
    assert (line["amount"], line["take_off"], line["partly"]) == ("400.90", "400.00", False)
    assert _change(w, d, line["take_off"], reason="", preview=True).json() == {"amount": "650.00", "total": "460.20"}
    assert _bill(w, d["account_id"])["total"] == "743.40"  # nothing was written
    after = _off(w, d, line["take_off"])
    assert (after["kwh"], after["total"], after["waits_for"], after["row_version"]) == ("650.00", "460.20", None, d["row_version"] + 1)
    seen = _days(w, after)
    assert seen["readings"] == [] and seen["revision"] is None and not seen["reason_required"]
    assert [(r["amount"], r["jump"], r["day"], r["bill"]) for r in seen["removed"]] == [("400.00", "400.90", "2026-09-10", None)]
    issued = _issue(w, after).json()
    assert (issued["state"], issued["kwh"], issued["total"]) == ("issued", "650.00", "460.20")


def test_the_paper_says_how_much_and_when_and_the_log_who_and_why(w):
    _meter(w)
    d = _off(w, _draft(w, _account(w)["id"]))
    assert "jump_removed" in _codes(d) and "jump_counted" not in _codes(d)
    [said] = [n for n in d["snapshot"]["notes"] if n["code"] == "jump_removed"]
    assert "400.00" in said["text_he"] and "400.90" in said["text_he"] and "10.09.2026" in said["text_he"]
    assert FALSE not in json.dumps(d["snapshot"], ensure_ascii=False)
    [event] = [e for e in _events(w, d) if e["action"] == "jump_removed"]
    assert event["actor"]["display_name"] and {k: event["details"][k] for k in ("meter", "kwh", "jump", "reason")} == {"meter": "לוח ראשי", "kwh": "400.00", "jump": "400.90", "reason": FALSE}
    with w.db.connection(mode="read") as conn:
        rows = [json.loads(r[0]) for r in conn.execute("SELECT details_json FROM audit_log WHERE action = 'energy.bill.jump_removed'").fetchall()]
    assert [(r["kwh"], r["reason_written"]) for r in rows] == [("400.00", True)] and FALSE not in json.dumps(rows, ensure_ascii=False)


def test_it_is_put_back_with_a_reason_and_waits_again(w):
    _meter(w)
    first = _draft(w, _account(w)["id"])
    d = _off(w, first)
    [gone] = _days(w, d)["removed"]
    assert _change(w, d, None, reason=" ", at=gone["at"]).json()["code"] == "reason_required"
    back = _off(w, d, None, reason="העומס היה אמיתי", at=gone["at"])
    assert (back["kwh"], back["total"], back["waits_for"]) == (first["kwh"], first["total"], "meter_reading")
    assert [e["action"] for e in _events(w, back)][-3:] == ["reading_waits", "jump_restored", "reading_waits"]
    assert _change(w, back, None, at=gone["at"]).json()["code"] == "jump_not_removed"
    assert _off(w, back)["total"] == "460.20"


@pytest.mark.parametrize("amount,status", [("400.90", 200), ("0.01", 200), ("400.91", 422), ("0", 422), ("0.00", 422), ("-5", 422), ("400.001", 422), ("NaN", 422), ("Infinity", 422), ("1e9", 422), ("", 422), ("x", 422)])
def test_the_amount_is_never_more_than_the_jump(w, amount, status):
    _meter(w)
    d = _draft(w, _account(w)["id"])
    r = _change(w, d, amount)
    assert r.status_code == status, r.text
    if status == 422:
        assert r.json()["code"] == "jump_amount" and r.json()["details"]["most"] == "400.90" and _bill(w, d["account_id"])["kwh"] == "1050.00"


def test_the_bill_never_goes_below_zero(w):
    """The other meter is taken off this bill: without the jump, more than there is."""
    _meter(w, jump=(T0, T1, 90_000), total=120_000)
    d = _draft(w, _account(w, formula=f"{MAIN} - [מזגן לובי]")["id"])
    assert d["kwh"] == "20.00"
    r = _change(w, d, "20.01")
    assert (r.status_code, r.json()["code"]) == (422, "jump_amount") and _bill(w, d["account_id"])["kwh"] == "20.00"
    assert _off(w, d, "20.00")["kwh"] == "0.00"


def test_a_jump_that_does_not_wait_cannot_be_taken_off(w):
    _meter(w)
    d = _draft(w, _account(w)["id"])
    at = _days(w, d)["readings"][0]["at"]
    for meter, when in (("m2", at), ("m1", "2026-09-11T09:00:00Z"), ("m1", "x")):
        assert _change(w, d, "1.00", meter=meter, at=when).json()["code"] == "jump_gone"
    assert _change(w, d, "1.00", reason="  ").json()["code"] == "reason_required"
    assert _change(w, {**d, "row_version": 9}, "1.00").json()["code"] == "revision_conflict"


def test_only_a_draft_and_only_whoever_issues_bills(w):
    _meter(w)
    d = _draft(w, _account(w)["id"])
    at = _days(w, d)["readings"][0]["at"]
    bind(w.c, w.settings, "op", "operator", "installation", "*")
    for preview in (True, False):
        assert _change(w, d, "400.00", at=at, preview=preview, headers=as_user("op")).status_code == 403
    sealed = _issue(w, _off(w, d)).json()
    for amount in ("1.00", None):
        for preview in (True, False):
            assert _change(w, sealed, amount, at=at, preview=preview).json()["code"] == "bill_not_draft"


def test_two_jumps_are_decided_one_by_one(w):
    _meter(w)
    later = utc(2026, 9, 20, 9)
    w.r.odd.append(_odd(50_000, (later - HOUR, later, 50_000)))
    d = _draft(w, _account(w)["id"])
    assert len(_days(w, d)["readings"]) == 2
    d = _off(w, d)
    assert d["waits_for"] == "meter_reading" and [r["day"] for r in _days(w, d)["readings"]] == ["2026-09-20"]
    assert _issue(w, d, _days(w, d)["revision"], reason=WHY).json()["kwh"] == "650.00"  # the other one is real


def test_a_new_computation_keeps_it_also_when_a_late_reading_moved_the_bill(w):
    _meter(w)
    d = _off(w, _draft(w, _account(w)["id"]))
    r = w.c.post(f"{API}/bills/{d['id']}/recalculate", json={"row_version": d["row_version"]})
    assert (r.json()["kwh"], r.json()["waits_for"]) == ("650.00", None)
    w.r.m["m1"].readings[-1] = (OCT1, 2_060_000, False)
    r = w.c.post(f"{API}/bills/{d['id']}/recalculate", json={"row_version": r.json()["row_version"]})
    assert r.json()["kwh"] == "660.00"


def test_a_correction_begins_with_what_was_taken_off_and_may_put_it_back(w):
    _meter(w)
    sealed = _issue(w, _off(w, _draft(w, _account(w)["id"]))).json()
    d = w.c.post(f"{API}/bills/{sealed['id']}/correct", json={"client_request_id": "correct-000001"}).json()
    assert (d["kwh"], d["waits_for"]) == ("650.00", None)
    [event] = [e for e in _events(w, d) if e["action"] == "jump_removed"]
    assert event["details"]["from_bill"] == sealed["number"]
    [gone] = _days(w, d)["removed"]
    back = _off(w, d, None, reason="נבדק שוב", at=gone["at"])
    assert back["kwh"] == "1050.00"
    fixed = _issue(w, back, _days(w, back)["revision"], reason=WHY).json()
    assert fixed["state"] == "issued" and w.c.get(f"{API}/bills/{sealed['id']}").json()["state"] == "void"


def test_a_correction_stays_of_its_customer_when_a_jump_is_put_back(w):
    """BILL-CORRECT-CUSTOMER-2800: also when another customer has the account by now."""
    _meter(w)
    account = _account(w)
    sealed = _issue(w, _off(w, _draft(w, account["id"]))).json()
    other = w.c.post(f"{API}/customers", json={"name": "לקוח אחר"}).json()["id"]
    with w.db.connection() as conn:
        conn.execute("UPDATE energy_accounts SET customer_id = ? WHERE id = ?", (other, account["id"]))
    d = w.c.post(f"{API}/bills/{sealed['id']}/correct", json={"client_request_id": "correct-000002"}).json()
    [gone] = _days(w, d)["removed"]
    back = _off(w, d, None, reason="נבדק שוב", at=gone["at"])
    assert back["kwh"] == "1050.00"
    assert back["snapshot"]["customer"] == sealed["snapshot"]["customer"] and other not in json.dumps(back["snapshot"])


def test_the_readings_of_the_meter_stay(w):
    _meter(w)
    a = _account(w)
    values = list(w.r.m["m1"].readings)
    d = _off(w, _draft(w, a["id"]))
    [m] = d["snapshot"]["meters"]
    assert w.r.m["m1"].readings == values and (m["start"]["reading_kwh"], m["end"]["reading_kwh"]) == ("1000.000", "2050.000") and m["consumption_kwh"] == "650.00"
    assert _draft(w, _more(w, a, MAIN)["id"])["kwh"] == "1050.00"  # and so does another bill of the same meter


# ---------------------------------------------------------------- a meter that several accounts share

def test_a_divided_meter_offers_the_same_amount_and_together_no_more_than_the_jump(w):
    _meter(w)
    a = _account(w, formula=f"30% * {MAIN}")
    b = add_account(w, a["customer"]["id"], a["tariff"]["id"], f"70% * {MAIN}", name="חשבון 70")
    one, two = _draft(w, a["id"]), _draft(w, b["id"])
    assert (one["kwh"], two["kwh"]) == ("315.00", "735.00")
    one = _off(w, one, "390.00")
    [line] = _days(w, two)["readings"]
    assert line["take_off"] == "390.00"  # what was decided there, not a new guess
    two = _off(w, two, line["take_off"])
    assert (one["kwh"], two["kwh"]) == ("198.00", "462.00")  # 660 = 1,050 - 390
    assert _off(w, one, None, at=_days(w, one)["removed"][0]["at"])["kwh"] == "315.00" and _bill(w, b["id"])["kwh"] == "462.00"


# ---------------------------------------------------------------- hours, and two periods

def test_with_a_time_of_use_tariff_it_leaves_the_hours_that_had_it(w):
    peak = loc(2026, 7, 14, 18)  # a Tuesday
    hourly(w, "m1", loc(2026, 7, 1), loc(2026, 8, 2), load=lambda t: 301_000 if t.astimezone(dt.timezone.utc) == peak else 1000)
    w.r.odd = [_odd(301_000, (peak, peak + HOUR, 301_000))]
    d = tou_bill(w, setup_tou(w)["account"]["id"], "2026-07-01", "2026-07-31")
    assert band_kwh(d) == {"offpeak": "612.00", "peak": "432.00"}
    [line] = _days(w, d)["readings"]
    assert line["take_off"] == "300.00"
    d = _off(w, d, line["take_off"])
    assert band_kwh(d) == {"offpeak": "612.00", "peak": "132.00"} and d["total"] == "624.23"  # the golden month


def _over_midnight(w: W) -> tuple[dict, dict]:
    """Two hours over the last midnight of September counted 401.80, half in each month; the other hours 0.90."""
    _meter(w, **MIDNIGHT)
    w.clock.at = utc(2026, 11, 2, 9)
    a = _account(w)
    return _draft(w, a["id"]), _draft(w, a["id"], OCT)


def test_a_jump_over_midnight_of_the_period_leaves_both_bills_each_its_own_part(w):
    sept, octo = _over_midnight(w)
    s0, o0 = float(sept["kwh"]), float(octo["kwh"])
    assert sept["waits_for"] == octo["waits_for"] == "meter_reading"
    [line] = _days(w, sept)["readings"]
    assert line["take_off"] == "400.00" and line["partly"]
    sept = _off(w, sept, line["take_off"])
    assert float(sept["kwh"]) == pytest.approx(s0 - 200) and [n["text_he"] for n in sept["snapshot"]["notes"] if n["code"] == "jump_removed" and "200.00" in n["text_he"] and "401.80" in n["text_he"]]
    # October waits for September, and says so
    waits = w.c.get(f"{API}/bills/{octo['id']}").json()
    assert (waits["waits_for"], waits["waits_for_period"]) == ("previous_bill", {"from": "2026-09-01", "to": "2026-09-30"})
    assert _bill_of(w, octo)["waits_for"] == "previous_bill"
    # put back there: October has its own reason again
    back = _off(w, sept, None, at=_days(w, sept)["removed"][0]["at"])
    assert w.c.get(f"{API}/bills/{octo['id']}").json()["waits_for"] == "meter_reading"
    sealed = _issue(w, _off(w, back, "400.00")).json()
    # issued: October takes its part off by itself, and its paper says of which bill
    now = w.c.get(f"{API}/bills/{octo['id']}").json()
    assert now["waits_for"] is None and [(r["amount"], r["bill"]) for r in _days(w, now)["removed"]] == [("200.00", sealed["number"])]
    r = _issue(w, now)
    assert r.json()["code"] == "draft_stale" and float(r.json()["details"]["new_kwh"]) == pytest.approx(o0 - 200)
    done = _issue(w, w.c.get(f"{API}/bills/{octo['id']}").json())
    assert done.status_code == 200 and float(done.json()["kwh"]) == pytest.approx(o0 - 200) and "jump_removed" in _codes(done.json())


def _bill_of(w: W, b: dict) -> dict:
    return next(x for x in w.c.get(f"{API}/bills", params={"account_id": b["account_id"]}).json()["items"] if x["id"] == b["id"])


def test_a_part_taken_off_in_both_bills_by_hand_is_taken_once(w):
    sept, octo = _over_midnight(w)
    o0 = float(octo["kwh"])
    octo = _off(w, octo, "400.00")
    assert float(octo["kwh"]) == pytest.approx(o0 - 200)
    assert _issue(w, _off(w, sept, "400.00")).status_code == 200
    r = w.c.post(f"{API}/bills/{octo['id']}/recalculate", json={"row_version": octo["row_version"]}).json()
    assert float(r["kwh"]) == pytest.approx(o0 - 200) and [x["bill"] for x in _days(w, r)["removed"]] == [None]


def test_the_part_that_came_from_the_bill_before_is_put_back_only_there(w):
    sept, _octo = _over_midnight(w)
    assert _issue(w, _off(w, sept, "400.00")).status_code == 200
    d = w.c.post(f"{API}/bills/{_octo['id']}/recalculate", json={"row_version": _octo["row_version"]}).json()
    [gone] = _days(w, d)["removed"]
    assert gone["bill"] and _change(w, d, None, at=gone["at"]).json()["code"] == "jump_not_removed"


def test_the_automatic_bill_after_it_says_what_it_waits_for(w):
    _meter(w, **MIDNIGHT)
    a = _account(w)
    _off(w, _draft(w, a["id"]))
    with w.db.connection() as conn:
        _backdate(conn, "energy_accounts", a["id"])
    out = eb.auto_generate(w.db, now=utc(2026, 11, 2, 9))
    waits = [b["waits_for"] for b in w.c.get(f"{API}/bills", params={"account_id": a["id"]}).json()["items"] if b["period"]["from"] == "2026-10-01"]
    assert (out.issued, waits) == (0, ["previous_bill"]) and "החשבון הקודם" in _notices(w.db, "energy.bill_draft")[-1]["body"]


# ---------------------------------------------------------------- the real store

def test_water_from_the_reading_to_the_bill(app):
    """50 L an hour for ten days, and 1 m3 that was never there.

    By hand: the meter measured 240 h x 50 L = 12.000 m3 and showed 1 m3 more from 8:00 on 5.10, so 13.000 m3 are counted. The step of that hour is
    1.000 + 0.050 = 1.050 m3; what can be taken off is what is above its ordinary hour, 1.000, and 12.000 are left. 3 m3 until 2.79 (15.000 counted):
    since METER-LEVEL-MEMORY-2800 a step above fifty times the limit is not counted, and that is 50 x (20 x 1.5 + 20) L = 2.5 m3."""
    c, d = _water(app, 20.0, {local(10, 5, 8): 1_000_000})
    assert d["m3"] == "13.000"
    [line] = c.get(f"{WAPI}/bills/{d['id']}/before-issue").json()["readings"]
    assert (line["amount"], line["take_off"]) == ("1.050", "1.000")
    body = {"row_version": d["row_version"], "meter_id": line["meter"]["id"], "at": line["at"], "amount": line["take_off"], "reason": FALSE}
    assert c.post(f"{WAPI}/bills/{d['id']}/jumps/preview", json=body).json()["amount"] == "12.000"
    assert c.post(f"{WAPI}/bills/{d['id']}/jumps", json={**body, "amount": "1.051"}).json()["code"] == "jump_amount"
    after = c.post(f"{WAPI}/bills/{d['id']}/jumps", json=body)
    assert after.status_code == 200, after.text
    after = after.json()
    assert (after["m3"], after["waits_for"]) == ("12.000", None) and [n["text_he"] for n in after["snapshot"]["notes"] if n["code"] == "jump_removed" and "1.000" in n["text_he"]]
    [gone] = c.get(f"{WAPI}/bills/{d['id']}/before-issue").json()["removed"]
    back = c.post(f"{WAPI}/bills/{d['id']}/jumps", json={**body, "row_version": after["row_version"], "at": gone["at"], "amount": None}).json()
    assert (back["m3"], back["waits_for"]) == ("13.000", "meter_reading")
    after = c.post(f"{WAPI}/bills/{d['id']}/jumps", json={**body, "row_version": back["row_version"]}).json()
    sealed = _water_issue(c, after).json()
    assert sealed["m3"] == "12.000"
    # BILL-PAPER-WATER-2800: the page of a water bill says it too
    [said] = [n["text_he"] for n in sealed["snapshot"]["notes"] if n["code"] == "jump_removed"]
    html = build_html(BillSnapshot.from_billing_snapshot(sealed["snapshot"]), False)
    assert said in re.sub(r"<[^>]+>", "", html) and FALSE not in html, "every number of the page has a tag of its own"


@pytest.mark.parametrize("lost,late", [(0, 0), (1, 0), (2, 0), (3, 0), (0, 5), (2, 5), (0, 30), (1, 30)])
def test_what_is_taken_off_is_what_the_counter_counted_hour_by_hour(app, lost, late):
    """`lost`: quarters of an hour in which the false value stood still before it went on; `late`: hours without a reading before it.
    The false energy is more than a limit of 10 kW allows in all of these hours, and below fifty times that: a larger jump is not counted at all
    (METER-LEVEL-MEMORY-2800).

    By hand: a quarter of an hour at 10 kW allows 10 x 0.25 x 1.5 + 0.05 = 3.8 kWh, and fifty times that is 190 kWh, so 1,000 kWh (all the cases until 2.79)
    became 150. After 5 hours without a reading it is 50 x (10 x 5 x 1.5 + 0.05) = 3,752 kWh, and after 30 hours 22,502: there 1,000 kWh stay.
    The meter measures 25 Wh in each quarter, so what is counted and not true is exactly the false energy: 150 or 1,000 kWh."""
    _c, settings = app
    store, jump, extra = st.store_for(settings), local(10, 6, 12), 1_000_000 if late else 150_000
    for name, more in (("true", 0), ("false", extra)):
        for ts in range(local(10, 1), local(10, 12) + 1, 900):
            if jump - late * 3600 < ts < jump:
                continue
            used = (min(ts, jump) if name == "false" and jump <= ts < jump + lost * 900 else ts) - local(10, 1)
            store.apply([st.Sample(name, ts, 1_000_000 + used // 900 * 25 + (more if ts >= jump else 0), 10.0)], WTZ)
    a, b = local(10, 1), local(10, 11)
    [step] = [s for s in odd_events(store, "false", a, b, 10.0 / 3.6) if s.beyond_wh]
    removal = bill_removed.Removal("false", extra, bill_readings.Jump("", (), step.parts))
    assert extra <= removal.jump.counted <= extra + 25 * (4 * late + lost + 2)
    zone = ZoneInfo("UTC")
    for h in range(a, b, 3600):
        counted, true = (store.consumption(name, h, h + 3600, tz=zone, interval_floor=None)["wh"] for name in ("false", "true"))
        off = removal.inside(dt.datetime.fromtimestamp(h, dt.timezone.utc), dt.datetime.fromtimestamp(h + 3600, dt.timezone.utc))
        assert counted - float(off) == pytest.approx(true, abs=60), h  # half an hour of its ordinary use
