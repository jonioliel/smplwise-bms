"""TURNOVER-HOUR-AND-CARD-2800 with RESIDENT-BILLS-2790: a home that passed on inside a day, as each of the two residents sees it on the gate.

A-5 passes from דנה to נועם on 5 December 2026 at 14:00; its meter counts 1 kWh an hour. Each sees his own part of that day, in the bill and in
the consumption, and nothing of the other's. Every name and number is invented. Skipped only while that row is not in the tree."""
from __future__ import annotations

import uuid

import pytest
from energy_billing_world import utc

pytest.importorskip("resident_bills_world", reason="RESIDENT-BILLS-2790 is not in this tree")
from resident_bills_world import DANA, NOW, PARTNER, PHONE_A, PHONE_PARTNER, build, close  # noqa: E402

NOAM = "נועם בדוי"
HOUR = {"ends_on": "2026-12-05", "ends_time": "14:00", "starts_on": "2026-12-05", "starts_time": "14:00"}


@pytest.fixture()
def w(settings, monkeypatch):
    world = build(settings, monkeypatch)
    world.readings.m["m1"].readings.clear()  # by the hour: a day that is split needs what the meter showed at that hour
    world.readings.linear("m1", utc(2026, 6, 30, 21), NOW, 1_000_000, 1000)
    world.after_leaving(30)
    yield world
    close()


def turn(w, **when) -> dict:
    """דנה leaves, and her partner stays as the resident of the next customer."""
    url, dana = f"/customers/{w.customers[DANA]['id']}/turnovers", w.g.cards[DANA]["id"]
    body = {"holding_id": w.customers[DANA]["holdings"][0]["id"], "leaving": [], "next": {"name": NOAM, "phone": PHONE_PARTNER, "contacts": [w.g.cards[PARTNER]["id"]]}, **when}
    p = w.api("POST", f"{url}/preview", body)
    assert p["blockers"] == []
    done = w.api("POST", url, {**body, "plan": p["plan"], "accept_missing": True, "client_request_id": uuid.uuid4().hex}, 201)
    [noam] = [c for c in w.api("GET", "/customers")["items"] if c["name"] == NOAM]
    w.customers[NOAM] = w.api("GET", f"/customers/{noam['id']}")
    [w.accounts[NOAM]] = w.api("GET", f"/energy/accounts?customer_id={w.customers[NOAM]['billing']['id']}")["items"]
    w.mark(NOAM, PARTNER)
    assert dana in [c["card_id"] for c in w.api("GET", f"/customers/{w.customers[DANA]['id']}")["contacts"]]
    return done


def month(w, card: str, which: str = "2026-12") -> dict:
    [item] = w.get(card, "/usage")["items"]
    return next(m for m in item["months"] if m["month"] == which)


def test_each_sees_only_his_part_of_the_day(w):
    turn(w, **HOUR)
    w.sign_in(DANA, PHONE_A)
    w.sign_in(PARTNER, PHONE_PARTNER)
    dana, noam = month(w, DANA), month(w, PARTNER)
    assert (dana["period"], dana["quantity"], dana["complete"]) == ({"start": "2026-12-01", "end": "2026-12-05", "end_time": "14:00"}, "110.00", True)
    assert noam["period"] == {"start": "2026-12-05", "end": "2026-12-10", "start_time": "14:00"} and float(noam["quantity"]) == pytest.approx(118, abs=1)
    assert [m["month"] for m in w.get(PARTNER, "/usage")["items"][0]["months"]] == ["2026-12"], "nothing from before he entered"


def test_the_last_bill_is_of_who_left_only(w):
    turn(w, **HOUR)
    [last] = [b for b in w.api("GET", f"/energy/bills?customer_id={w.customers[DANA]['billing']['id']}")["items"] if b["state"] == "draft"]
    last = w.api("POST", f"/energy/bills/{last['id']}/issue", {"row_version": last["row_version"], "client_request_id": uuid.uuid4().hex})
    w.sign_in(DANA, PHONE_A)
    w.sign_in(PARTNER, PHONE_PARTNER)
    [seen] = w.get(DANA)["items"]
    assert (seen["id"], seen["quantity"]) == (last["id"], "1575.00"), "October with the hour that came twice, November, and 110 hours of December"
    assert w.ids(PARTNER) == []
    w.get(PARTNER, f"/electricity/{last['id']}", 404)
    assert month(w, DANA)["quantity"] == "110.00"
    w.get(DANA, f"/electricity/{last['id']}/file")
    assert w.drawn[-1]["period"]["to_time"] == "14:00"


def test_the_first_bill_of_who_entered_has_nothing_of_the_morning(w):
    turn(w, **HOUR)
    bill = w.bill(NOAM, ("2026-12-05", "2026-12-09"))
    assert bill["kwh"] == "106.00", "ten hours and four days"
    w.sign_in(DANA, PHONE_A)
    w.sign_in(PARTNER, PHONE_PARTNER)
    assert w.ids(PARTNER) == [bill["id"]] and w.ids(DANA) == []
    w.get(DANA, f"/electricity/{bill['id']}", 404)


def test_by_whole_days_it_is_as_it_was(w):
    turn(w, ends_on="2026-12-05", starts_on="2026-12-06")
    w.sign_in(DANA, PHONE_A)
    w.sign_in(PARTNER, PHONE_PARTNER)
    assert (month(w, DANA)["quantity"], month(w, PARTNER)["period"]["start"]) == ("120.00", "2026-12-06")
