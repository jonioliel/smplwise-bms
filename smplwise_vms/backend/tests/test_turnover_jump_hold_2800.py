"""BILL-JUMP-HOLD-2800: the final bill of a customer who leaves may wait for an approval. The turnover does not: it is saved, the next customer has his
account, and the window said before it what is still to be done."""
from __future__ import annotations

import datetime as dt

from test_customer_turnover_2780 import NEW, w  # noqa: F401 - `w` is the fixture
from test_turnover_seal_2790 import ENERGY

AT = dt.datetime(2026, 9, 10, 9, tzinfo=dt.timezone.utc)


def _odd(w) -> None:  # noqa: F811
    w.r.odd = [(meter, AT - dt.timedelta(hours=1), AT, "jump", 900_000, 900_000) for meter in w.r.m]


def test_the_turnover_says_that_the_final_bill_waits_and_is_saved(w):  # noqa: F811
    _odd(w)
    p = w.preview()
    assert p["blockers"] == [] and [i["code"] for i in p["missing"]] == ["final_waits"] and "קריאה חריגה" in p["missing"][0]["text"]
    w.save(expect=409)  # it is said first
    final = w.save(accept=True)["finals"][0]["bill_id"]
    bill = w.ask("GET", f"{ENERGY}/bills/{final}")
    assert (bill["state"], bill["waits_for"]) == ("draft", "meter_reading")
    assert w.accounts(w.next_card(NEW))[0]["status"] == "active"


def test_the_final_bill_is_approved_later_with_a_reason(w):  # noqa: F811
    _odd(w)
    bill = w.ask("GET", f"{ENERGY}/bills/{w.save(accept=True)['finals'][0]['bill_id']}")
    seen = w.ask("GET", f"{ENERGY}/bills/{bill['id']}/before-issue")
    body = {"row_version": bill["row_version"], "client_request_id": "req-final-000001", "seen": seen["revision"]}
    assert w.ask("POST", f"{ENERGY}/bills/{bill['id']}/issue", body, expect=422)["code"] == "issue_reason_required"
    assert w.ask("POST", f"{ENERGY}/bills/{bill['id']}/issue", {**body, "reason": "נבדק"})["state"] == "issued"


def test_a_turnover_without_an_unusual_reading_is_as_before(w):  # noqa: F811
    assert w.preview()["missing"] == []
