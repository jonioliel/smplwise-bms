"""OPERATOR-CUSTOMER-NAMES-2820: the limit holds on every read of the electricity, the water and the customers, by the application's own list of routes.

The world is that of the role "customer management": Dana holds A-5 with electricity and water, the company "Shanaim" is in two buildings, and Oren is
placed nowhere. Every name is invented."""
from __future__ import annotations

import pytest
from conftest import as_user
from customer_role_world import API, ask, enter, routes
from test_customer_role_2800 import holder_of
from test_customer_role_building_2800 import BINA, BOTH, OREN, two  # noqa: F401
from test_customer_turnover_2780 import OLD, URL, WATER, w, water  # noqa: F401

from smplwise.services import customer_names, customers
from smplwise.services.tenants import store
from smplwise.services.tenants.activity import SYSTEM

NAMES = (OLD, BINA, BOTH, OREN)
# the reads that say the name of a customer to whoever holds `energy.view` and `water.view`
SAY = {"GET /customers", "GET /customers/overview", "GET /customers/{customer_id}", "GET /customers/{customer_id}/turnovers", "GET /energy/customers",
       "GET /energy/customers/{cid}", "GET /energy/accounts", "GET /energy/accounts/{aid}", "GET /energy/accounts/{aid}/periods", "GET /energy/accounts/{aid}/history",
       "GET /energy/control", "GET /infra/water/accounts", "GET /infra/water/accounts/{aid}", "GET /infra/water/accounts/{aid}/history"}


def limit(w, how: str = "number") -> None:  # noqa: F811
    w.ask("PATCH", f"{API}/energy/settings", {customer_names.KEY: how})


def said(w, user: str | None, *names: str) -> set[str]:  # noqa: F811
    """The reads whose answer holds one of the names."""
    out = set()
    for method, path in routes(w.c.app):
        if method == "GET" and any(n in ask(w, user, method, path).text for n in names):
            out.add(f"{method} {path}")
    return out


@pytest.fixture()
def everything(two, water):  # noqa: F811
    """A water bill, and a turnover on the card of who left."""
    two.issue(two.draft(two.water["id"], {"from": "2026-09-01", "to": "2026-09-14"}, base=WATER), base=WATER)
    two.save(accept=True)
    enter(two, "operator")
    return two


def test_no_read_says_a_name_that_is_limited(everything):
    w = everything  # noqa: F811
    assert said(w, "operator", *NAMES) == SAY, "a new read that says whose something is: pass it through services/customer_names.py and add it here"
    limit(w)
    assert said(w, "operator", *NAMES) == set()
    refused = {r: code for r in SAY for code in [ask(w, "operator", *r.split(" ", 1)).status_code] if code != 200}
    assert refused == {}, "an answer that failed says no name either"
    assert SAY <= said(w, None, *NAMES), "whoever manages is not limited"
    number = f"לקוח {w.old['billing']['customer_number']}"
    assert number in ask(w, "operator", "GET", "/customers/{customer_id}").text and number in ask(w, "operator", "GET", "/energy/accounts/{aid}/periods").text


def test_a_limited_name_finds_no_customer(two):  # noqa: F811
    w = two  # noqa: F811
    enter(w, "operator")
    found = lambda q, user="operator": [c["id"] for c in w.ask("GET", f"{URL}?q={q}", user=user)["items"]]  # noqa: E731
    assert found("בינה") == [w.bina["id"]]
    limit(w)
    assert found("בינה") == [] and found("בינה", None) == [w.bina["id"]]
    assert found(w.bina["billing"]["customer_number"]) == [w.bina["id"]], "by the name he is told"


def test_the_order_of_the_list_is_that_of_what_is_told(two):  # noqa: F811
    w = two  # noqa: F811
    enter(w, "operator")
    limit(w)
    for url in (URL, f"{URL}/overview"):
        told = [c["name"] for c in w.ask("GET", url, user="operator")["items"]]
        assert told == sorted(told) and len(told) == 4


def test_whoever_keeps_one_building_has_the_names_of_that_building(two):  # noqa: F811
    """Rona keeps the customers of building A, and watches the electricity of the installation as every operator does."""
    w = two  # noqa: F811
    w.g.bind("rona", "operator")
    limit(w)
    for url in (URL, f"{URL}/overview", f"{API}/energy/customers", f"{API}/energy/accounts"):
        told = w.c.get(url, headers=as_user("rona")).text
        assert OLD in told and BOTH in told, url
        assert BINA not in told and OREN not in told and f"לקוח {w.bina['billing']['customer_number']}" in told, url


def test_the_residents_side_of_a_building_knows_who_lives_there(two):  # noqa: F811
    """`tenants.view` of building A opens the card of its customers by itself; the limit is of the electricity's view."""
    w = two  # noqa: F811
    enter(w, "tenants_of_one_building")
    w.g.bind("tenants_of_one_building", "operator")
    with w.db.connection() as conn:  # nobody is asked about in a unit that somebody holds: whoever comes there joins him
        empty = store.create_unit(conn, floor_id=w.ids["floor3"], label="10", actor=SYSTEM)["id"]
    body = {"door": "residents", "name": BINA, "unit_id": empty, "lives_from": "2026-09-10", "customer": {}}
    alike = lambda: [c["id"] for c in w.ask("POST", f"{URL}/preview", body, user="tenants_of_one_building")["same"]]  # noqa: E731
    assert w.bina["id"] in alike()
    limit(w)
    told = w.c.get(URL, headers=as_user("tenants_of_one_building")).text
    assert OLD in told and BINA not in told
    assert w.bina["id"] not in alike(), "typing a name does not tell that somebody has it"


def test_the_card_of_a_unit_is_of_the_residents_side_alone(two):  # noqa: F811
    """It names who lives there and who lived there before him, so whoever only watches the electricity does not open it, limited or not."""
    w = two  # noqa: F811
    enter(w, "operator")
    enter(w, "tenants_of_one_building")
    url = f"{URL}/units/{w.ids['a5']}"
    for how in ("name", "number"):
        limit(w, how)
        assert w.c.get(url, headers=as_user("operator")).status_code == 404
        assert OLD in w.c.get(url, headers=as_user("tenants_of_one_building")).text


def test_who_held_the_unit_before_is_said_as_the_limit_says(two, monkeypatch):  # noqa: F811
    """One rule names a customer, also in the line of a unit about who left it."""
    w = two  # noqa: F811
    w.save(next=None, starts_on=None, ends_on="2026-09-14", accept=True)
    url = f"{URL}/units/{w.ids['a5']}"
    assert w.ask("GET", url)["before"]["name"] == OLD
    monkeypatch.setattr(customers.Reach, "named", lambda self, c: {**c, "name": "לקוח 7"})
    assert w.ask("GET", url)["before"]["name"] == "לקוח 7"


@pytest.mark.parametrize("how, name", [("name", "רות אלמוג"), ("number", "יחידה 5")])
def test_an_account_that_was_opened_without_a_name(two, how, name):  # noqa: F811
    w = two  # noqa: F811
    w.save(next=None, starts_on=None, ends_on="2026-09-14", accept=True)
    limit(w, how)
    made = w.c.post(f"{API}/energy/customers", headers={"Accept-Language": "he"}, json={"name": "רות אלמוג", "customer": {
        "place": {"unit_ids": [w.ids["a5"]], "starts_on": "2026-09-15"}, "accounts": [{"medium": "electricity", "meter_ids": ["m5"], "tariff_id": w.tariff}]}})
    assert made.status_code == 201, made.text
    assert [a["name"] for a in w.ask("GET", f"{API}/energy/accounts")["items"] if a["customer"]["name"] == "רות אלמוג"] == [name]


def test_a_customer_without_a_number(two):  # noqa: F811
    """A customer of the residents alone, and a bill that kept no number."""
    w = two  # noqa: F811
    made = w.customer("גילה ללא חשבון", billing=False)
    enter(w, "operator")
    limit(w)
    r = w.c.get(f"{URL}/{made['id']}", headers={**as_user("operator"), "Accept-Language": "he"})
    assert r.status_code == 200 and r.json()["name"] == "לקוח"
    assert customer_names.instead(None) == "לקוח"


def test_a_floor_that_is_held_is_refused_with_what_is_told(two):  # noqa: F811
    """A refusal is an answer too: a role of the site that edits the floors and watches the electricity."""
    w = two  # noqa: F811
    holder_of(w, "noga", permissions=("site.content.configure", "energy.view"))
    refused = lambda: w.c.delete(f"{API}/floors/{w.ids['floor_b1']}", headers=as_user("noga"))  # noqa: E731
    r = refused()
    assert (r.status_code, r.json()["code"]) == (409, "floor_held") and BINA in r.text
    limit(w)
    r = refused()
    assert (r.status_code, r.json()["code"]) == (409, "floor_held") and BINA not in r.text and BOTH not in r.text
    assert len(r.json()["details"]["customers"]) == 2 and w.bina["billing"]["customer_number"] in r.text
