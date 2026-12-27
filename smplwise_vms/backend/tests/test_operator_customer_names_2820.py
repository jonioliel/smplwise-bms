"""OPERATOR-CUSTOMER-NAMES-2820: an operator sees whose a meter is, on every screen of the electricity and the water alike, and one setting limits it.

Limited, whoever only watches (`energy.view` or `water.view`, without the bills and without managing) gets "customer 1042" instead of the name, everywhere,
and cannot find a customer by his name either. Whoever works with the customers is never limited. All data is made up."""
from __future__ import annotations

import json

import pytest
from conftest import as_user, bind
from meter_control_world import CONTROL
from test_bill_removed_and_back_2800 import energy_app, water_app, world  # noqa: F401 - fixtures
from test_diagram_all_2830 import tower
from test_diagram_all_2830 import world as site  # noqa: F401 - the fixture of the control page
from test_meters_easy_connect_2780 import w  # noqa: F401 - the fixture behind it

from smplwise.services import customer_names
from smplwise.services import energy_settings as es

SETTINGS = "/api/v1/energy/settings"
KEY = customer_names.KEY


@pytest.fixture
def op(world):  # noqa: F811
    bind(world.c, world.c.app.state.settings, "op", "operator", "installation", "*")
    return as_user("op")


def limit(w, how: str = "number") -> None:  # noqa: F811
    r = w.c.patch(SETTINGS, json={KEY: how})
    assert r.status_code == 200 and r.json()["values"][KEY] == how, r.text


def customer(w) -> dict:  # noqa: F811
    """His name is a word that is nowhere else."""
    account = w.ok(w.c.get(f"{w.api}/accounts/{w.aid}"))
    with w.db.connection() as conn:
        conn.execute("UPDATE energy_customers SET name = 'מאפיית השחר' WHERE id = ?", (account["customer"]["id"],))
        conn.execute(f"UPDATE {w.api.rsplit('/', 1)[-1]}_accounts SET name = 'קבוצה 7' WHERE id = ?", (w.aid,))
    return w.ok(w.c.get(f"{w.api}/accounts/{w.aid}"))["customer"]


def screens(w, headers: dict | None) -> list[str]:  # noqa: F811
    """Every answer that says whose an account is, to somebody who only watches."""
    paths = [f"{w.api}/accounts", f"{w.api}/accounts/{w.aid}"]
    if w.q == "kwh":
        cid = w.ok(w.c.get(f"{w.api}/accounts/{w.aid}"))["customer"]["id"]
        paths += [f"{w.api}/customers", f"{w.api}/customers/{cid}"]
    return [json.dumps(w.ok(w.c.get(p, headers=headers)), ensure_ascii=False) for p in paths]


def test_an_operator_sees_the_names_until_somebody_limits_it(world, op):  # noqa: F811
    his = customer(world)
    world.draft()
    assert all(his["name"] in said for said in screens(world, op)), "as before"
    limit(world)
    for said in screens(world, op):
        assert his["name"] not in said, "not in the last bill of the account either"
        assert f"לקוח {his['customer_number']}" in said
        assert not his.get("address") or his["address"] not in said, "where he lives goes with his name"
    limit(world, "name")
    assert all(his["name"] in said for said in screens(world, op))


@pytest.mark.parametrize("role", ["site_admin", "system_admin"])
def test_whoever_works_with_the_customers_is_not_limited(world, role):  # noqa: F811
    his = customer(world)
    limit(world)
    bind(world.c, world.c.app.state.settings, "boss", role, "installation", "*")
    assert all(his["name"] in said for said in screens(world, as_user("boss")))


def test_a_name_that_is_not_shown_is_not_found_either(world, op):  # noqa: F811
    """A search that finds "customer 1042" by his name says his name."""
    his = customer(world)
    path = f"{world.api}/{'customers' if world.q == 'kwh' else 'accounts'}"
    found = lambda q: [i["id"] for i in world.ok(world.c.get(path, params={"q": q}, headers=op))["items"]]  # noqa: E731
    assert len(found("השחר")) == 1
    limit(world)
    assert found("השחר") == []
    assert len(found(his["customer_number"] if world.q == "kwh" else "קבוצה 7")) == 1


def test_the_words_of_the_reader(world, op):  # noqa: F811
    his = customer(world)
    limit(world)
    said = world.ok(world.c.get(f"{world.api}/accounts/{world.aid}", headers={**op, "Accept-Language": "en"}))["customer"]
    assert said["name"] in (f"Customer {his['customer_number']}", f"לקוח {his['customer_number']}") and said["id"] == his["id"]


def test_the_control_page_says_the_same(site):  # noqa: F811
    tower(site)
    site.customer(4, "חנות 3", "מאפיית השחר")
    bind(site.c, site.settings, "op", "operator", "installation", "*")
    mine, full = site.control("op"), site.control()
    assert mine["meters"] == full["meters"] and mine["customers_visible"] is True
    whose = next(m["customer"] for m in full["meters"] if m["customer"])
    assert site.c.patch(SETTINGS, json={KEY: "number"}).status_code == 200
    mine, full = site.control("op"), site.control()
    assert whose["name"] == "מאפיית השחר" == next(m["customer"]["name"] for m in full["meters"] if m["customer"]) and full["customers_visible"] is True
    limited = [m["customer"] for m in mine["meters"] if m["customer"]]
    assert [c["id"] for c in limited] == [whose["id"]] and limited[0]["name"].startswith("לקוח ") and mine["customers_visible"] is False
    # the customers of this world have an id that is made of the name; the product gives them a random one
    assert "מאפיית השחר" not in json.dumps(mine, ensure_ascii=False).replace(json.dumps(whose["id"], ensure_ascii=False), '"id"')
    assert CONTROL.endswith("/control")


def test_the_setting(world, op):  # noqa: F811
    said = world.ok(world.c.get(SETTINGS))
    assert said["values"][KEY] == "name" and said["editable"][KEY] is True
    for bad in ("all", True, None, 1):
        assert world.c.patch(SETTINGS, json={KEY: bad}).status_code == 422
    assert world.c.patch(SETTINGS, json={KEY: "number"}, headers=op).status_code == 403, "an operator does not open it for himself"
    assert es.SPECS[KEY].permission == es.MANAGE
