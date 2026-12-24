"""BILL-JUMP-MIDNIGHT-2810 with a turnover inside a day: a jump over the hour of the turnover is on the last bill of whoever left and on the first bill
of whoever entered, each with its own part of the same day. The world is of test_customer_turnover_2780; every name and number is invented."""
from __future__ import annotations

from test_customer_turnover_2780 import API, utc, w  # noqa: F401 - the world is a fixture
from test_turnover_hour_2800 import NOON
from test_turnover_hour_beside_2800 import FIRST, last_draft, told

E = f"{API}/energy/bills"


def _jump(w, bill: dict, at: str, amount: str | None) -> dict:  # noqa: F811
    return w.ask("POST", f"{E}/{bill['id']}/jumps", {"row_version": bill["row_version"], "meter_id": "m5", "at": at, "amount": amount, "reason": "בדיקה"})


def _issue(w, bill: dict) -> dict:  # noqa: F811
    body = {"row_version": bill["row_version"], "client_request_id": f"req-{bill['id']}", "seen": told(w, bill)["revision"], "reason": "נבדק"}
    return w.ask("POST", f"{E}/{bill['id']}/issue", body)


def _correct(w, bill: dict) -> dict:  # noqa: F811
    return w.ask("POST", f"{E}/{bill['id']}/correct", {"client_request_id": f"cor-{bill['id']}"}, expect=201)


def test_a_jump_over_the_hour_of_a_turnover_names_the_bill_of_the_other_customer(w):  # noqa: F811
    """400 kWh between 13:00 and 15:00, and the place passed on at 14:00."""
    a, b = utc(2026, 9, 12, 10), utc(2026, 9, 12, 12)
    meter = w.r.m["m5"]
    meter.readings = [(at, wh + (400_000 if at >= b else 0), reset) for at, wh, reset in meter.readings if not a < at < b]
    w.r.odd = [("m5", a, b, "jump", 402_000, 402_000, None, ((a, b, 402_000),))]
    w.save(accept=True, **NOON)
    last, first = last_draft(w), w.draft(w.accounts(w.next_card())[0]["id"], FIRST)
    [line] = told(w, last)["readings"]
    last, first = (_issue(w, _jump(w, d, line["at"], "400.00")) for d in (last, first))
    assert (last["kwh"], first["kwh"]) == ("278.00", "106.00") and told(w, last)["also"] == told(w, first)["also"] == []
    # the jump was real after all: it is put back in the bill of whoever left
    d = _jump(w, _correct(w, last), line["at"], None)
    [other] = told(w, d)["also"]
    assert (other["bill"]["number"], other["needs"], other["change"]) == (first["number"], "other", "200.00")
    assert [(j["day"], j["here"], j["there"]) for j in other["jumps"]] == [("2026-09-12", "0.00", "400.00")]
    last = _issue(w, d)
    assert last["kwh"] == "478.00" and w.ask("GET", f"{E}/{first['id']}")["kwh"] == "106.00", "a bill that was issued stays as it is"
    assert [(x["needs"], x["change"]) for x in told(w, first)["also"]] == [("this", "200.00")]
    d = _jump(w, _correct(w, first), line["at"], None)
    assert (d["kwh"], d["total"], told(w, d)["also"]) == ("306.00", other["new_total"], [])
    first = _issue(w, d)
    assert told(w, last)["also"] == told(w, first)["also"] == []
