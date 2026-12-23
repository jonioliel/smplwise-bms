"""BILL-CORRECT-CUSTOMER-2800: an account that passed to another customer by an edit. The chart on a bill, the comparison on the account's page
and the residents' file tell the same past: the days since the account is this customer's, and before them only what was billed to him.
Every name, number and reading is invented."""
from __future__ import annotations

import json
import uuid

import pytest
from tenants_gate_world import set_switch
from test_bill_correct_customer_2800 import ENERGY, passes_on
from test_customer_turnover_2780 import AUG1, NOW, WATER, printed, utc, w, water  # noqa: F401 - fixtures
from test_water_billing_s3 import feed_hourly

SEPTEMBER, OCTOBER = {"from": "2026-09-01", "to": "2026-09-30"}, {"from": "2026-10-01", "to": "2026-10-31"}
AUGUST = ("2026-08-01", "2026-08-31")


@pytest.fixture()
def autumn(w):  # noqa: F811
    """5 November; the meter counts on, 1 kWh an hour, until then."""
    readings = w.r.m["m5"].readings
    w.r.linear("m5", NOW, utc(2026, 11, 5, 9), readings[-1][1], 1000)
    return w


def later(w, *at: int) -> None:  # noqa: F811
    w.clock.at = utc(*at)


def past(bill: dict) -> list[tuple[str, str]]:
    return [(p["from"], p["to"]) for p in bill["snapshot"]["history"]["previous"]]


def back(w, account: dict, customer: str, base: str = ENERGY) -> None:  # noqa: F811
    set_switch(w.db, "customers.enabled", False)
    now = w.ask("GET", f"{base}/accounts/{account['id']}")
    w.ask("PATCH", f"{base}/accounts/{account['id']}", {"base_revision": now["revision"], "customer_id": customer})


def test_the_paper_of_who_got_the_account_tells_nothing_of_who_had_it(autumn):
    """17 September the account becomes Ruth's. August was billed to Dana, and nobody was billed yet for September."""
    w = autumn  # noqa: F811
    assert w.august["state"] == "issued"
    passes_on(w, w.acc, ENERGY)
    later(w, 2026, 10, 3, 9)
    first = w.draft(w.acc["id"], SEPTEMBER)
    assert past(first) == [] and first["snapshot"]["history"]["same_period_last_year"] is None and "chartbox\"" not in printed(first)
    later(w, 2026, 11, 3, 9)
    second = w.draft(w.acc["id"], OCTOBER)
    assert past(second) == [("2026-09-18", "2026-09-30")], "a period she had a part of is told from her first day"
    assert w.ask("GET", f"{ENERGY}/accounts/{w.acc['id']}/history")["comparison"]["previous"] == second["snapshot"]["history"]["previous"]
    w.issue(first)
    later(w, 2026, 11, 4, 9)
    again = w.ask("POST", f"{ENERGY}/bills/{second['id']}/recalculate", {"row_version": second["row_version"]})
    assert past(again) == [("2026-09-01", "2026-09-30")], "what was billed to her is hers, whole"


def test_the_paper_of_who_has_it_again_keeps_the_bills_in_his_own_name(autumn):
    w = autumn  # noqa: F811
    dana = w.old["billing"]["id"]
    passes_on(w, w.acc, ENERGY)
    later(w, 2026, 10, 3, 9)
    w.issue(w.draft(w.acc["id"], SEPTEMBER))
    back(w, w.acc, dana)
    later(w, 2026, 11, 3, 9)
    assert past(w.draft(w.acc["id"], OCTOBER)) == [AUGUST]


def test_a_corrected_bill_does_not_repeat_what_the_first_one_told_of_somebody_else(autumn):
    """A bill from before this rule has the days of who had the account. It stays as it was sealed; the one made in its place leaves them out."""
    w = autumn  # noqa: F811
    passes_on(w, w.acc, ENERGY)
    later(w, 2026, 10, 3, 9)
    bill = w.issue(w.draft(w.acc["id"], SEPTEMBER))
    snap = bill["snapshot"]
    point = {"from": AUGUST[0], "to": AUGUST[1], "kwh": "744.00", "status": "measured", "source": "bill"}
    snap["history"] = {**snap["history"], "previous": [point], "same_period_last_year": {**point, "from": "2025-09-01", "to": "2025-09-30", "source": "readings"}}
    with w.db.connection() as conn:
        conn.execute("UPDATE energy_bills SET snapshot_json = ? WHERE id = ?", (json.dumps(snap, ensure_ascii=False), bill["id"]))
    draft = w.ask("POST", f"{ENERGY}/bills/{bill['id']}/correct", {"client_request_id": uuid.uuid4().hex}, expect=201)
    assert past(draft) == [] and draft["snapshot"]["history"]["same_period_last_year"] is None
    assert draft["snapshot"]["history"]["current"]["kwh"] == draft["snapshot"]["totals"]["kwh"]
    assert past(w.ask("GET", f"{ENERGY}/bills/{bill['id']}")) == [AUGUST]


def test_a_corrected_bill_of_who_had_the_account_keeps_his_own_past(autumn):
    w = autumn  # noqa: F811
    later(w, 2026, 10, 3, 9)
    bill = w.issue(w.draft(w.acc["id"], SEPTEMBER))
    assert past(bill) == [AUGUST]
    passes_on(w, w.acc, ENERGY)
    draft = w.ask("POST", f"{ENERGY}/bills/{bill['id']}/correct", {"client_request_id": uuid.uuid4().hex}, expect=201)
    assert draft["snapshot"]["customer"]["id"] == w.old["billing"]["id"] and past(draft) == [AUGUST]


def test_an_account_that_was_saved_with_nothing_new_keeps_its_past(autumn):
    """A form sends all of its fields, whose the account is among them."""
    w = autumn  # noqa: F811
    now = w.ask("GET", f"{ENERGY}/accounts/{w.acc['id']}")
    w.ask("PATCH", f"{ENERGY}/accounts/{w.acc['id']}", {"base_revision": now["revision"], "name": "שם אחר", "customer_id": w.old["billing"]["id"], "formula": {"ast": now["formula"]["ast"]}})
    later(w, 2026, 10, 3, 9)
    assert past(w.draft(w.acc["id"], SEPTEMBER)) == [AUGUST]


@pytest.mark.parametrize("base", [ENERGY, WATER])
def test_the_page_of_the_account_tells_the_days_of_who_has_it(autumn, water, base):  # noqa: F811
    """The office may know everything, so nothing is hidden there: the bills of who had the account are in the list of its bills, in his name. Its
    history is of the customer whose name is on the page."""
    w, account = autumn, autumn.acc if base == ENERGY else water  # noqa: F811
    until = int(NOW.timestamp())
    feed_hourly(w.g.settings, {w.water_meter: 20}, until, int(utc(2026, 11, 3, 9).timestamp()), 1_000_000 + (until - int(AUG1.timestamp())) // 3600 * 20_000)
    later(w, 2026, 10, 3, 9)
    dana = w.issue(w.draft(account["id"], SEPTEMBER, base), base)
    page = lambda: [(p["from"], p["to"]) for p in w.ask("GET", f"{base}/accounts/{account['id']}/history")["periods"]]  # noqa: E731
    before = page()
    assert ("2026-09-01", "2026-09-30") in before
    passes_on(w, account, base)
    later(w, 2026, 11, 3, 9)
    assert page()[0] == ("2026-10-04", "2026-10-31"), "from the day after the account passed on"
    assert dana["id"] in [b["id"] for b in w.ask("GET", f"{base}/accounts/{account['id']}/bills")["items"]]
    back(w, account, w.old["billing"]["id"], base)
    assert ("2026-09-01", "2026-09-30") in page()


def test_the_page_keeps_the_past_of_an_account_that_counts_something_else(autumn):
    """Whose the account is did not change, so the office goes on seeing the periods that have no bill."""
    w = autumn  # noqa: F811
    w.r.add_meter("m9", "מונה 9")
    w.r.linear("m9", utc(2026, 7, 31, 21), utc(2026, 11, 5, 9), 1000, 1000)
    now = w.ask("GET", f"{ENERGY}/accounts/{w.acc['id']}")
    w.ask("PATCH", f"{ENERGY}/accounts/{w.acc['id']}", {"base_revision": now["revision"], "formula": {"text": "[מונה 5] + [מונה 9]"}})
    later(w, 2026, 11, 3, 9)
    got = w.ask("GET", f"{ENERGY}/accounts/{w.acc['id']}/history")
    assert [p["from"] for p in got["periods"]] == ["2026-08-01", "2026-09-01", "2026-10-01"]
    assert [p["from"] for p in got["comparison"]["previous"]] == ["2026-08-01", "2026-09-01"]


@pytest.mark.parametrize("base, medium", [(ENERGY, "energy"), (WATER, "water")])
def test_one_rule_says_what_may_be_told_for_both(w, water, base, medium):  # noqa: F811
    """The office's paper and the residents' file ask the same function. A water bill has no chart, so it has nothing to leave out."""
    from smplwise.services import account_span

    account, dana = w.acc if base == ENERGY else water, w.old["billing"]["id"]
    later(w, 2026, 10, 3, 9)
    w.issue(w.draft(account["id"], SEPTEMBER, base), base)
    ruth = passes_on(w, account, base)
    with w.db.connection(mode="read") as conn:
        row = dict(conn.execute(f"SELECT * FROM {medium}_accounts WHERE id = ?", (account["id"],)).fetchone())
        hers, his = account_span.told(conn, medium, row, ruth), account_span.told(conn, medium, row, dana)
    september = (SEPTEMBER["from"], SEPTEMBER["to"])
    assert hers.since == "2026-10-04" and september not in hers.own
    assert (hers.shows(*september), hers.shows("2026-10-04", "2026-10-31", False), hers.shows("2026-10-01", "2026-10-31")) == (False, True, False)
    assert september in his.own and his.shows(*september) and not his.shows(*september, False), "a period that was only measured is in nobody's name"
    if base == WATER:
        later(w, 2026, 11, 3, 9)
        assert "history" not in w.draft(water["id"], {"from": "2026-10-04", "to": "2026-10-31"}, base)["snapshot"]
