"""SENSOR-PICK-FAST-2810, second part: the lists of accounts and of customers that are in the order of the names count the numbers in them, as the lists of
meters do (METER-NAME-ORDER-2800): "Shop 2" before "Shop 10". What is found and what is in another order stay as they were. Invented names only."""
from __future__ import annotations

import json

import pytest
from tenants_gate_world import set_switch
from test_customer_parts_2780 import NOW, account, put
from test_customers_2780 import API, ask, create, energy_customer, g, unit  # noqa: F401 - `g` is the fixture

from smplwise.services import customer_doors, meter_control, water_billing
from smplwise.services import energy_meters as em

MIXED = ("10", "2", "1", "11", "20")
COUNTED = ["1", "2", "10", "11", "20"]
PATHS = {"energy": "energy", "water": "infra/water"}


def names(items: list[dict]) -> list[str]:
    return [i["name"].split()[-1] for i in items]


def get(g, path: str, **params):  # noqa: F811
    r = g.c.get(f"{API}/{path}", params=params)
    assert r.status_code == 200, r.text
    return r.json()


@pytest.fixture()
def shops(g):  # noqa: F811
    """One billing customer with five accounts of electricity and five of water, all of one meter of each kind."""
    set_switch(g.db, "water.enabled", True)
    e = energy_customer(g, "0042", "דנה לוי")
    for utility, unit_of in (("energy", {"unit": "kWh", "unit_factor": 1000}), ("water", {"unit": "m3", "unit_factor": 1_000_000_000})):
        put(g, f"{utility}_meters", id=f"{utility}-m", source_ref=f"sensor.{utility}", display_name="מונה", status="active", created_at=NOW, updated_at=NOW, **unit_of)
        for n in MIXED:
            account(g, e["id"], n, utility)
            put(g, f"{utility}_account_meters", account_id=n, meter_id=f"{utility}-m")
        with g.db.connection() as conn:
            conn.execute(f"UPDATE {utility}_accounts SET formula_json = ?", (json.dumps({"m": f"{utility}-m"}),))
    return e["id"]


@pytest.mark.parametrize("utility", ["energy", "water"])
def test_the_accounts_are_in_counting_order_and_the_search_finds_the_same(g, shops, utility):  # noqa: F811
    path = f"{PATHS[utility]}/accounts"
    assert names(get(g, path)["items"]) == COUNTED
    assert names(get(g, path, customer_id=shops)["items"]) == COUNTED
    assert names(get(g, path, q="1")["items"]) == ["1", "10", "11"]
    assert get(g, path, q="nobody")["items"] == []
    with g.db.connection() as conn:
        conn.execute(f"UPDATE {utility}_accounts SET status = 'paused' WHERE id IN ('10', '2')")
    assert names(get(g, path, status="paused")["items"]) == ["2", "10"]
    assert names(get(g, f"{PATHS[utility]}/customers/{shops}")["accounts"]) == COUNTED


def test_the_accounts_of_a_meter_are_in_counting_order(g, shops):  # noqa: F811
    with g.db.connection(mode="read") as conn:
        assert names(em.accounts_using(conn, "energy-m")) == COUNTED
        assert [n.split()[-1] for n in water_billing.meters_in_use(conn, "water-m")] == COUNTED
        assert names(meter_control._accounts(conn, True)[0]["energy-m"]) == COUNTED
        for medium, meter in (("electricity", "energy-m"), ("water", "water-m")):
            assert names(customer_doors._accounts_counting(conn, medium, meter, None)) == COUNTED


def test_the_customers_by_name_are_in_counting_order_and_the_numbered_list_by_number(g):  # noqa: F811
    for i, n in enumerate(MIXED):
        create(g, f"חנות {n}")
        energy_customer(g, f"{900 - i:04d}", f"דוכן {n}")
    listed = [c["name"] for c in ask(g, "GET")["items"]]
    assert [n for n in listed if n.startswith("חנות")] == [f"חנות {n}" for n in COUNTED]
    assert [c["name"] for c in ask(g, "GET", "?q=חנות 1")["items"]] == ["חנות 1", "חנות 10", "חנות 11"]
    rows = [c["name"] for c in ask(g, "GET", "/overview")["items"]]
    assert rows == [f"{kind} {n}" for kind in ("דוכן", "חנות") for n in COUNTED], "with the billing customers nobody matched yet"
    numbers = [c["customer_number"] for c in get(g, "energy/customers", limit=3, offset=1)["items"]]
    assert numbers == sorted(numbers) and len(numbers) == 3, "this list is in the order of the customer numbers, and is cut into pages by the server"


def test_two_customers_of_one_name_keep_one_order(g):  # noqa: F811
    made: list[str] = []
    for _ in range(4):
        made.append(create(g, "חנות 7", not_same=made)["id"])
    assert [c["id"] for c in ask(g, "GET")["items"]] == sorted(made)
