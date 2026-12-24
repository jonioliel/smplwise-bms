"""BILLS-PAGE-ACCESS-2800: a customer is reached from the residents' page and from the pages of the bills, so a page of the bills that is closed
to somebody (PAGE-ACCESS-2770) is closed in the customer's card too. For him the card, the list, the unit, the search and the forms answer as
for whoever has no permission of the bills, and a write that belongs to the bills is refused. The rule is the one of the bills' own route: it
is open while one of the pages it serves is. Every name and number is invented."""
from __future__ import annotations

import json
import uuid

import pytest
from conftest import as_user
from tenants_gate_world import API
from test_customer_turnover_2780 import OLD_TAX, URL, w, water, with_permissions  # noqa: F401 - the turnover's world
from test_page_access_2770 import _choose

RESIDENTS, HOME = "#/tenants/residents", "#/home"
POWER = [f"#/infra/electricity/{p}" for p in ("accounts", "bills", "customers")]
WATERS = [f"#/infra/water/{p}" for p in ("accounts", "bills", "customers")]
SIDE = ["tenants.view", "tenants.manage"]
BILLS = ["energy.view", "energy.manage", "water.view", "water.manage"], ["energy.bills", "water.bills"]


def closed(w, name: str, pages: list[str] | None = None, *, only: list[str] | None = None) -> str:  # noqa: F811
    """Who holds everything of the residents and of the bills, with some of the pages closed to him."""
    with_permissions(w, name, SIDE + BILLS[0], BILLS[1])
    if pages is not None or only is not None:
        _choose(w.g.settings, "user", f"dev-{name}", mode="only" if only else "except", open=only or [], closed=pages or [])
    return name


def reads(w, user: str) -> dict[str, object]:  # noqa: F811
    """Every read that knows the customers, as the residents' page and the card ask them."""
    cid, a5, building = w.old["id"], w.ids["a5"], w.ids["building"]
    typed = {"door": "residents", "name": w.old["name"], "phone": "", "tax_id": OLD_TAX, "unit_id": a5, "customer": {}}
    out = {}
    for key, method, path, body in (
            ("list", "GET", "/customers", None), ("search", "GET", f"/customers?q={w.old['name']}", None), ("overview", "GET", "/customers/overview", None),
            ("card", "GET", f"/customers/{cid}", None), ("parts", "GET", f"/customers/{cid}/parts", None), ("turnovers", "GET", f"/customers/{cid}/turnovers", None),
            ("unit", "GET", f"/customers/units/{a5}", None), ("form", "POST", "/customers/preview", typed),
            ("cards", "GET", f"/tenants/units/{a5}/cards", None), ("card search", "POST", f"/tenants/buildings/{building}/cards/search", {"q": w.old["name"]})):
        r = w.c.request(method, API + path, json=body, headers=as_user(user))
        assert r.status_code == 200, (key, r.text)
        out[key] = r.json()
    return out


@pytest.fixture()
def billed(w, water):  # noqa: F811
    """After a turnover: a final bill and an account of each side, and a bill of August that was issued."""
    w.save(accept=True)
    w.number = w.ask("GET", f"{API}/energy/bills/{w.august['id']}")["number"]
    return w


@pytest.mark.parametrize("how", ["these pages", "only the residents", "by his role"])
def test_the_card_is_the_one_of_whoever_has_no_bills(billed, how):
    w = billed  # noqa: F811
    plain = with_permissions(w, "rina", SIDE)
    if how == "by his role":
        who = with_permissions(w, "tom", SIDE + BILLS[0], BILLS[1])
        [role] = w.g.rows("SELECT role_id FROM bindings WHERE subject_id = 'dev-tom' AND revoked_at IS NULL")
        _choose(w.g.settings, "role", role["role_id"], mode="except", closed=POWER + WATERS)
    else:
        who = closed(w, "tom", POWER + WATERS) if how == "these pages" else closed(w, "tom", only=[RESIDENTS, HOME])
    for path in ("/energy/bills", "/infra/water/bills", f"/energy/bills/{w.august['id']}"):
        assert w.ask("GET", API + path, user=who, expect=403)["code"] == "page_closed", "the bills' own screens"
    mine, his = reads(w, plain), reads(w, who)
    assert his["parts"]["meters"] and his["parts"]["use"]["power"] == {"ends_on": "2026-08-31", "amount": "744.00"}, "the meters and the consumption have pages of their own"
    for answers in (mine, his):
        for place in ("parts", "unit"):
            answers[place] = {k: v for k, v in answers[place].items() if k not in ("meters", "use")}
    assert his["parts"]["bills"] is None and {k: v for k, v in his.items() if v != mine[k]} == {}
    told = json.dumps(his, ensure_ascii=False)
    for secret in (w.old["billing"]["id"], f'"{w.old["billing"]["customer_number"]}"', w.august["id"], w.number, w.august["total"], OLD_TAX):
        assert secret not in told, secret


def test_while_one_of_the_pages_of_the_bills_is_open_the_bills_are_there(billed):
    """As the bills' own route, which serves all of them."""
    w = billed  # noqa: F811
    free, some = closed(w, "free"), closed(w, "tom", [POWER[0], POWER[1], *WATERS])
    all_of_it, his = reads(w, free), reads(w, some)
    assert w.ask("GET", f"{API}/energy/bills/{w.august['id']}", user=some)["number"] == w.number
    assert [b["number"] for b in his["parts"]["bills"]["items"]] == [w.number] == [b["number"] for b in all_of_it["parts"]["bills"]["items"]]
    assert his["card"]["billing"] == all_of_it["card"]["billing"] != None  # noqa: E711
    assert {b["medium"] for t in all_of_it["turnovers"]["items"] for b in t["finals"]} == {"energy", "water"}
    assert {b["medium"] for t in his["turnovers"]["items"] for b in t["finals"]} == {"energy"}, "the pages of the water are closed"


def test_without_the_page_of_the_meters_there_is_no_consumption_either(w):  # noqa: F811
    who = closed(w, "tom", only=[RESIDENTS, "#/tickets/reports/building"])  # the report keeps `energy.view` with him
    seen = w.ask("GET", f"{URL}/{w.old['id']}/parts", user=who)
    assert seen["bills"] is None and seen["use"] == {"power": None, "water": None} and seen["meters"] == []


def test_what_belongs_to_the_bills_is_not_written_from_the_card(w):  # noqa: F811
    who, cid, hid = closed(w, "tom", POWER + WATERS), w.old["id"], w.old["holdings"][0]["id"]
    card = w.g.cards[w.old["name"]]["id"]
    new = w.customer("ענבר דפוס", billing=False, holdings=[{"unit_id": w.ids["a9"]}])
    free = w.ask("POST", f"{API}/energy/customers", {"name": "רות אלמוג"}, expect=201)
    eid = free["id"]
    now, before = w.ask("GET", f"{URL}/{cid}", user=who), w.dump()
    for method, path, body in (
            ("PATCH", f"/{cid}", {"revision": now["revision"], "name": "שם אחר"}), ("PATCH", f"/{cid}", {"revision": now["revision"], "tax_id": "1"}),
            ("POST", f"/{new['id']}/billing", {"revision": new["revision"]}), ("POST", "", {"name": "חדש", "energy_customer_id": eid}),
            ("POST", f"/{cid}/contacts", {"card_id": card, "sees_bills": True}), ("POST", f"/{cid}/separate", {"revision": now["revision"], "name": "x"}),
            ("PATCH", f"/{cid}/holdings/{hid}", {"revision": now["revision"], "starts_on": "2026-02-01"}),
            ("POST", f"/{cid}/turnovers/preview", w.body()), ("POST", f"/{cid}/turnovers", {**w.body(), "plan": "x" * 64, "client_request_id": uuid.uuid4().hex}),
            ("GET", "/suggestions", None), ("POST", "/suggestions", {"items": [{"energy_customer_id": eid, "unit_id": w.ids["a5"], "card_ids": [], "same": False}]})):
        r = w.c.request(method, URL + path, json=body, headers=as_user(who))
        assert (r.status_code, r.json()["code"]) == (403, "page_closed"), (method, path, r.status_code, r.text[:200])
    assert w.dump() == before
    said = w.g.rows("SELECT reason, resource_type FROM audit_log WHERE action = 'page_access.refused'")
    assert said and {(r["reason"], r["resource_type"]) for r in said} == {("page_closed", "route")}
    assert now["may"]["separate"] is False and now["may"]["gives_bills"] is False and now["may"]["details"] == ["email", "phone"]


def test_the_places_and_the_people_are_still_kept_by_the_residents_manager(w):  # noqa: F811
    who, card = closed(w, "tom", POWER + WATERS), w.g.cards[w.old["name"]]["id"]
    made = w.ask("POST", URL, {"name": "ענבר דפוס", "holdings": [{"unit_id": w.ids["a9"]}]}, user=who, expect=201)
    w.ask("POST", f"{URL}/{made['id']}/contacts", {"card_id": card}, user=who)
    assert [p["card_id"] for p in w.ask("GET", f"{URL}/{made['id']}", user=who)["contacts"]] == [card]
