"""CUSTOMER-ROLE-2800 with BILLS-PAGE-ACCESS-2800: the role "customer management" of somebody whose pages were limited (PAGE-ACCESS-2770).
The role opens a part of the bills and never more than the pages of the bills do, in the customer's card as on the bills' own screens.
It has no page of the meters: on the card their names and what the last bill counted go by the pages of the bills. Every name and number
is invented."""
from __future__ import annotations

import json
import uuid

import pytest
from conftest import as_user
from tenants_gate_world import API
from test_customer_page_access_2800 import HOME, POWER, RESIDENTS, SIDE, WATERS
from test_customer_role_2800 import ANY, OPENS, bill_of, rona, told  # noqa: F401 (she holds the role, and nothing else)
from test_customer_turnover_2780 import OLD_TAX, URL, w, water, with_permissions  # noqa: F401 (the turnover's world)
from test_page_access_2770 import _choose

ALL_BUT_THE_BILLS = {"mode": "except", "closed": POWER + WATERS}
ONLY_THE_RESIDENTS = {"mode": "only", "open": [RESIDENTS, HOME]}  # the home page asks for the accounts too, so there the permission decides


def limit(w, name: str, **choice) -> None:  # noqa: F811
    _choose(w.g.settings, "user", f"dev-{name}", **choice)


@pytest.mark.parametrize("choice", [ALL_BUT_THE_BILLS, ONLY_THE_RESIDENTS], ids=["the bills closed", "only the residents"])
def test_with_the_pages_of_the_bills_closed_she_sees_no_amount(w, water, rona, choice):  # noqa: F811
    w.save(accept=True)
    number, cid = w.ask("GET", f"{API}/energy/bills/{w.august['id']}")["number"], w.old["id"]
    paths = ["", f"?q={w.old['name']}", "/overview", f"/{cid}", f"/{cid}/parts", f"/{cid}/turnovers", f"/units/{w.ids['a5']}"]
    open_to_her = json.dumps([w.ask("GET", URL + p, user=rona) for p in paths], ensure_ascii=False)
    assert number in open_to_her and w.august["total"] in open_to_her
    limit(w, rona, **choice)
    answers = {p: w.ask("GET", URL + p, user=rona) for p in paths}
    parts = answers[f"/{cid}/parts"]
    assert parts["bills"] is None and parts["use"] == {"power": None, "water": None} and parts["meters"] == []
    told = json.dumps(answers, ensure_ascii=False)
    for secret in (w.old["billing"]["id"], f'"{w.old["billing"]["customer_number"]}"', w.august["id"], number, w.august["total"], OLD_TAX):
        assert secret not in told, secret
    for path in ("/energy/bills", "/infra/water/bills", f"/energy/bills/{w.august['id']}"):
        assert w.ask("GET", API + path, user=rona, expect=403)["code"] == "page_closed"
    w.ask("GET", f"{API}/energy/accounts", user=rona, expect=403)


@pytest.mark.parametrize("closed", [POWER, POWER + WATERS], ids=["the electricity", "all of them"])
def test_with_the_pages_of_the_bills_closed_she_writes_none(w, water, rona, closed):  # noqa: F811
    """With all of them closed the two permissions are withdrawn with their pages (services/page_access.py `withdrawn`), and nothing is changed
    by her. With the water open the places and the people of a customer are still hers, and what belongs to the electricity is refused."""
    cid, hid, free = w.old["id"], w.old["holdings"][0]["id"], w.ask("POST", f"{API}/energy/customers", {"name": "רות אלמוג"}, expect=201)["id"]
    new = w.customer("ענבר דפוס", billing=False, holdings=[{"unit_id": w.ids["a9"]}])
    plan = w.preview()["plan"]
    limit(w, rona, mode="except", closed=closed)
    now, before = w.ask("GET", f"{URL}/{cid}", user=rona), w.dump()
    for method, path, body in (
            ("PATCH", f"{URL}/{cid}", {"revision": now["revision"], "name": "שם אחר"}), ("POST", f"{URL}/{new['id']}/billing", {"revision": new["revision"]}),
            ("POST", URL, {"name": "חדש", "energy_customer_id": free}), ("POST", f"{URL}/{cid}/separate", {"revision": now["revision"], "name": "x"}),
            ("POST", f"{URL}/{cid}/contacts", {"card_id": w.g.cards[w.old["name"]]["id"], "sees_bills": True}),
            ("PATCH", f"{URL}/{cid}/holdings/{hid}", {"revision": now["revision"], "starts_on": "2026-02-01"}), ("GET", f"{URL}/suggestions", None),
            ("POST", f"{URL}/{cid}/turnovers/preview", w.body()), ("GET", f"{URL}/account-choices?medium=electricity", None),
            ("POST", f"{URL}/{cid}/turnovers", {**w.body(), "plan": plan, "accept_missing": True, "client_request_id": uuid.uuid4().hex}),
            ("POST", f"{API}/energy/accounts/{w.acc['id']}/bills", {"period": {"from": "2026-09-01", "to": "2026-09-14"}, "client_request_id": uuid.uuid4().hex})):
        r = w.c.request(method, path, json=body, headers=as_user(rona))
        assert r.status_code == 403 and r.json()["code"] in (("page_closed",) if closed == POWER else ("page_closed", "forbidden")), (method, path, r.status_code, r.text[:200])
    assert w.dump() == before
    assert now["may"]["separate"] is False and now["may"]["gives_bills"] is False
    w.ask("POST", URL, {"name": "נועם ברק", "holdings": [{"unit_id": w.ids["a9"], "together": True}]}, user=rona, expect=201 if closed == POWER else 403)


@pytest.mark.parametrize("page", [POWER[2], WATERS[2]], ids=["the electricity", "the water"])
def test_the_names_of_the_meters_and_the_usage_go_by_the_pages_of_the_bills(w, water, rona, page):  # noqa: F811
    """With a page of the bills open and none of the meters' (the page of the customers is none): hers as before, of that utility alone. Whoever
    sees the meters by a permission of his own goes by their pages."""
    w.save(accept=True)
    cid, some, utility = w.old["id"], {"mode": "only", "open": [RESIDENTS, page]}, "power" if page in POWER else "water"
    whole = w.ask("GET", f"{URL}/{cid}/parts", user=rona)
    assert [m["utility"] for m in whole["meters"]] == ["water"] and whole["use"]["power"] == {"ends_on": "2026-08-31", "amount": "744.00"}
    limit(w, rona, **some)
    hers = w.ask("GET", f"{URL}/{cid}/parts", user=rona)
    assert hers["use"] == {**dict.fromkeys(whole["use"]), utility: whole["use"][utility]} and hers["meters"] == [m for m in whole["meters"] if m["utility"] == utility]
    assert hers["bills"]["items"] == [b for b in whole["bills"]["items"] if b["utility"] == utility]
    reader = with_permissions(w, "tom", [*SIDE, "energy.view", "water.view"], ["energy.bills", "water.bills"])
    limit(w, reader, **some)
    his = w.ask("GET", f"{URL}/{cid}/parts", user=reader)
    assert his["bills"]["items"] == hers["bills"]["items"] and his["meters"] == [] and his["use"] == {"power": None, "water": None}


def test_an_open_page_opens_no_more_than_the_role(w, water, rona):  # noqa: F811
    """The pages only narrow: with all of them chosen for her she does what the role does, and the rest stays closed by permission."""
    limit(w, rona, mode="only", open=[RESIDENTS, *POWER, *WATERS, "#/infra/electricity/meters", "#/infra/electricity/settings"])
    draft = bill_of(w, rona, w.acc["id"], {"from": "2026-09-01", "to": "2026-09-14"})
    assert w.ask("GET", f"{API}/energy/bills/{draft['id']}", user=rona)["state"] == "draft"
    for path in ("/energy/meters", "/energy/tariffs"):
        assert w.ask("GET", API + path, user=rona, expect=403)["code"] == "forbidden"


@pytest.mark.parametrize(("closed", "family"), [(POWER, "/energy"), (WATERS, "/infra/water")], ids=["the electricity", "the water"])
def test_a_closed_utility_is_closed_on_every_route_of_it(w, water, rona, closed, family):  # noqa: F811
    """Over the application's own list of routes: with the pages of one utility closed the role opens nothing of it, wherever else a route is
    served, and the other utility and the customers answer as before."""
    before = told(w, rona)
    limit(w, rona, mode="except", closed=closed)
    now = told(w, rona)
    of_it = {r for r, opens in OPENS.items() if r.split()[1].startswith(family + "/") and opens and opens != ANY}
    assert len(of_it) > 10 and {r: now[r] for r in of_it if now[r] != 403} == {}
    kept = {r for r in OPENS if not r.split()[1].startswith((family + "/", "/customers"))}
    assert {r: (before[r], now[r]) for r in kept if now[r] != before[r]} == {}
