"""WATER-METER-MID-MONTH-2820: a water meter that was added on the 15th gave a bill of the whole month with half of its water, and nobody could type what it
showed on the first: a reading from before the meter was added was refused. One meter, 50 litres in every hour of September 2026. All data is made up."""
from __future__ import annotations

import uuid

import pytest
from test_water_billing_s3 import API, SEPT, TZ, account, app, bill, local, meter  # noqa: F401 - `app` is a fixture

from smplwise.db import Database
from smplwise.services import energy_store as st
from smplwise.services import water_meters as wm

FIRST = "2026-08-31T21:00:00Z"  # midnight of 1 September in Israel
SINCE = 14 * 24 + 11  # the hour of the month in which it was added: 15 September, 11:00


@pytest.fixture
def late(app):  # noqa: F811
    """(the client, the meter, its group): the counter stood on 100 m3 at the beginning of the month."""
    c, settings = app
    mid = meter(c, "sensor.water_apt", kind="sub")
    with Database(settings.db_path).connection() as conn:
        conn.execute("UPDATE water_meters SET created_at = '2026-09-15T07:50:00Z' WHERE id = ?", (mid,))
        conn.execute("UPDATE water_meter_epochs SET started_at = '2026-09-15T07:50:00Z' WHERE meter_id = ?", (mid,))
    wm.store_for(settings).apply([st.Sample(mid, local(9, 1) + h * 3600, 100_000_000 + h * 50_000, 20000.0) for h in range(SINCE, 721)], TZ)
    customer = c.post(f"{API}/customers", json={"name": "דני כהן", "address": "דירה 12"}).json()
    tariff = c.post(f"{API}/tariffs", json={"name": "מים", "water_price": "10.00", "sewage_price": "0", "effective_from": "2026-01-01"}).json()
    return c, mid, account(c, {"customer": customer, "tariff": tariff}, "דירה 12", {"m": mid})["id"]


def start(b: dict) -> tuple:
    [m] = b["snapshot"]["meters"]
    return m["start"]["kind"], m["start"]["at"], b["m3"]


def codes(b: dict) -> list[str]:
    return [n["code"] for n in b["snapshot"]["notes"]]


def again(c, b: dict) -> dict:
    now = c.get(f"{API}/bills/{b['id']}").json()
    assert c.post(f"{API}/bills/{b['id']}/recalculate", json={"row_version": now["row_version"]}).status_code == 200
    return c.get(f"{API}/bills/{b['id']}").json()


def typed(c, mid: str, at: str, m3: str) -> dict:
    r = c.post(f"{API}/meters/{mid}/manual-readings", json={"read_at": at, "value": m3, "unit": "m3"})
    assert r.status_code == 200, r.text
    return r.json()


def test_the_bill_says_from_when_the_meter_was_measured_and_its_sum_is_what_was_measured(late):
    c, _mid, aid = late
    b = bill(c, aid)
    assert start(b) == ("first_reading", "2026-09-15T08:00:00Z", "18.650"), "the screen says it from this; 36 were used in the month"
    assert "opening_first_reading" in codes(b) and b["period"] == SEPT


def test_such_a_bill_can_be_issued(late):
    c, _mid, aid = late
    b = bill(c, aid)
    seen = c.get(f"{API}/bills/{b['id']}/before-issue").json()["revision"]
    r = c.post(f"{API}/bills/{b['id']}/issue", json={"row_version": b["row_version"], "client_request_id": uuid.uuid4().hex, "seen": seen, "reason": "נבדק"})
    assert r.status_code == 200 and r.json()["m3"] == "18.650", r.text


def test_what_the_meter_showed_on_the_first_makes_the_bill_whole(late):
    c, mid, aid = late
    b = bill(c, aid)
    assert typed(c, mid, FIRST, "100")["effect"] == "allocation"
    assert c.get(f"{API}/bills/{b['id']}").json()["m3"] == "18.650", "nothing changes by itself"
    b = again(c, b)
    assert start(b) == ("reading", FIRST, "36.000") and "opening_first_reading" not in codes(b)


def test_a_reading_of_the_tenth_moves_the_beginning_to_the_tenth(late):
    c, mid, aid = late
    typed(c, mid, "2026-09-09T21:00:00Z", "110.8")
    assert start(bill(c, aid)) == ("first_reading", "2026-09-09T21:00:00Z", "25.200")
