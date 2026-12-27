"""CUSTOMER-ROLE-2800 (docs/changes/CUSTOMER-ROLE-2800.md): the built-in role "customer management".

What it gives is one table over the application's own list of routes: a route that is added to the electricity, the water or the customers
and is not decided here fails the first test. Then: nobody else gets more or less than before, the role is given for the whole
installation, a site or a building and for nothing smaller, nobody holds it by itself, and the work of a day done from beginning to end by somebody who holds nothing else.
Every name, number and reading is invented."""
from __future__ import annotations

import re
import uuid
from pathlib import Path

import pytest
from conftest import as_user
from customer_role_world import API, FAMILIES, NOTHING, PEOPLE, answers, ask, before, enter, routes
from test_customer_turnover_2780 import AUGUST, NEW, OLD, URL, WATER, codes, silent_since, utc, w, water  # noqa: F401 (the world: Dana holds A-5, electricity and water)

import smplwise
from smplwise.rbac import ROLES
from smplwise.services import rbac_admin

ROLE = "customers_manager"
MANAGE, BILLS = "customers.manage", "customers.bills"
BOTH = {MANAGE, BILLS}
PACKAGE = Path(smplwise.__file__).parent

# what opens each route: the permissions of which any one is enough. Empty: closed to the role.
SHUT: set[str] = set()
ANY = {"signed in"}  # tells what the caller may do, to everybody
OPENS: dict[str, set[str]] = {
    # ---------------------------------------------------------------- the customers
    "GET /customers": BOTH, "POST /customers": {MANAGE}, "GET /customers/{customer_id}": BOTH, "PATCH /customers/{customer_id}": {MANAGE},
    "GET /customers/overview": BOTH, "GET /customers/units/{unit_id}": BOTH, "GET /customers/{customer_id}/parts": BOTH,
    "GET /customers/{customer_id}/resident-view": {BILLS}, "GET /customers/{customer_id}/resident-view/{card_id}": {BILLS},
    "GET /customers/account-choices": {MANAGE}, "POST /customers/preview": {MANAGE},
    "GET /customers/suggestions": {MANAGE}, "POST /customers/suggestions": {MANAGE},
    "POST /customers/{customer_id}/billing": {MANAGE}, "POST /customers/{customer_id}/separate": {MANAGE},
    "POST /customers/{customer_id}/holdings": {MANAGE}, "PATCH /customers/{customer_id}/holdings/{holding_id}": {MANAGE},
    "POST /customers/{customer_id}/contacts": {MANAGE}, "DELETE /customers/{customer_id}/contacts/{card_id}": {MANAGE},
    "GET /customers/{customer_id}/turnovers": BOTH, "POST /customers/{customer_id}/turnovers/preview": {MANAGE},
    "POST /customers/{customer_id}/turnovers": {MANAGE}, "POST /customers/{customer_id}/turnovers/{turnover_id}/undo": {MANAGE},
    # ---------------------------------------------------------------- the electricity
    "GET /energy/customers": BOTH, "GET /energy/customers/{cid}": BOTH, "GET /energy/customers/next-number": {MANAGE},
    "POST /energy/customers": {MANAGE}, "PATCH /energy/customers/{cid}": {MANAGE}, "DELETE /energy/customers/{cid}": SHUT,
    "GET /energy/accounts": BOTH, "GET /energy/accounts/{aid}": BOTH, "GET /energy/accounts/{aid}/periods": BOTH,
    "GET /energy/accounts/{aid}/history": BOTH, "GET /energy/accounts/{aid}/status": BOTH,
    "POST /energy/accounts": {MANAGE}, "PATCH /energy/accounts/{aid}": {MANAGE}, "DELETE /energy/accounts/{aid}": SHUT,
    "POST /energy/formula/check": {MANAGE}, "POST /energy/formula/preset": {MANAGE},
    "GET /energy/accounts/{aid}/bills": {BILLS}, "POST /energy/accounts/{aid}/bills": {BILLS},
    "GET /energy/bills": {BILLS}, "GET /energy/bills/state": {BILLS}, "GET /energy/bills/not-made": {BILLS}, "GET /energy/bills/{bid}": {BILLS}, "GET /energy/bills/{bid}/events": {BILLS},
    "GET /energy/bills/{bid}/pdf": {BILLS}, "POST /energy/bills/{bid}/recalculate": {BILLS}, "DELETE /energy/bills/{bid}": {BILLS},
    "POST /energy/bills/{bid}/issue": {BILLS}, "POST /energy/bills/{bid}/sent": {BILLS},
    # BILL-JUMP-REMOVE-2800: what stands in the way of a bill is asked, and a false jump is taken off, by whoever issues it
    "GET /energy/bills/{bid}/before-issue": {BILLS}, "POST /energy/bills/{bid}/jumps": {BILLS}, "POST /energy/bills/{bid}/jumps/preview": {BILLS},
    "POST /energy/bills/{bid}/paid": SHUT, "POST /energy/bills/{bid}/paid/cancel": SHUT, "POST /energy/bills/{bid}/payments/{pid}/cancel": SHUT,
    "POST /energy/bills/{bid}/void": SHUT, "POST /energy/bills/{bid}/correct": SHUT, "GET /energy/auto-runs": SHUT,
    "GET /energy/billing-settings/logo": {BILLS},  # the picture at the head of a bill
    **{r: SHUT for r in (
        "GET /energy/tariffs", "POST /energy/tariffs", "PATCH /energy/tariffs/{tid}", "DELETE /energy/tariffs/{tid}", "POST /energy/tariffs/{tid}/versions",
        "DELETE /energy/tariffs/{tid}/versions/{vid}", "GET /energy/tou/templates", "POST /energy/tou/check", "GET /energy/vat-rates", "POST /energy/vat-rates",
        "DELETE /energy/vat-rates/{vid}", "GET /energy/billing-settings", "PUT /energy/billing-settings",
        "PUT /energy/billing-settings/logo", "DELETE /energy/billing-settings/logo", "GET /energy/calendar", "PUT /energy/calendar/days/{day}",
        "DELETE /energy/calendar/days/{day}", "PUT /energy/calendar/settings", "GET /energy/settings", "PATCH /energy/settings",
        "GET /energy/candidates", "GET /energy/meters", "GET /energy/meters/{meter_id}", "POST /energy/meters", "PATCH /energy/meters/{meter_id}",
        "DELETE /energy/meters/{meter_id}", "POST /energy/meters/{meter_id}/replace/preview", "POST /energy/meters/{meter_id}/replace",
        "GET /energy/meters/{meter_id}/manual-readings", "POST /energy/meters/{meter_id}/manual-readings",
        "POST /energy/meters/{meter_id}/manual-readings/{reading_id}/undo", "POST /energy/meters/{meter_id}/calibrations",
        "POST /energy/meters/{meter_id}/calibrations/{calibration_id}/undo", "GET /energy/meters/{meter_id}/series", "GET /energy/meters/{meter_id}/readings",
        "GET /energy/consumption", "GET /energy/connect", "GET /energy/connect/places", "POST /energy/connect/check", "POST /energy/connect",
        "POST /energy/connect/clocks", "GET /energy/measurements", "GET /energy/meter-tree", "PUT /energy/meter-tree", "GET /energy/control",
        "GET /energy/totals", "GET /energy/control/lines", "GET /energy/control/history", "GET /energy/control/alerts",
        "GET /energy/meters/{meter_id}/ratio", "POST /energy/meters/{meter_id}/ratio",
        "POST /energy/accounts/{aid}/days-without-bill", "DELETE /energy/accounts/{aid}/days-without-bill",
        # VIRTUAL-METER-2810: a sum of meters tells of every meter in it
        "GET /energy/virtual-meters", "POST /energy/virtual-meters", "GET /energy/virtual-meters/offers", "POST /energy/virtual-meters/check", "GET /energy/virtual-meters/lines",
        "GET /energy/virtual-meters/{virtual_id}", "PATCH /energy/virtual-meters/{virtual_id}", "DELETE /energy/virtual-meters/{virtual_id}",
        "GET /energy/virtual-meters/{virtual_id}/history")},
    # ---------------------------------------------------------------- the water
    "GET /infra/water/status": ANY,
    "GET /infra/water/customers": BOTH, "GET /infra/water/customers/{cid}": BOTH, "GET /infra/water/customers/next-number": {MANAGE},
    "POST /infra/water/customers": {MANAGE}, "PATCH /infra/water/customers/{cid}": {MANAGE}, "DELETE /infra/water/customers/{cid}": SHUT,
    "GET /infra/water/accounts": BOTH, "GET /infra/water/accounts/{aid}": BOTH, "GET /infra/water/accounts/{aid}/status": BOTH,
    "GET /infra/water/accounts/{aid}/history": BOTH, "POST /infra/water/accounts": {MANAGE}, "PATCH /infra/water/accounts/{aid}": {MANAGE},
    "DELETE /infra/water/accounts/{aid}": SHUT, "POST /infra/water/formula/preset": {MANAGE},
    "GET /infra/water/accounts/{aid}/bills": {BILLS}, "POST /infra/water/accounts/{aid}/bills": {BILLS}, "GET /infra/water/bills": {BILLS}, "GET /infra/water/bills/not-made": {BILLS},
    "GET /infra/water/bills/{bid}": {BILLS}, "GET /infra/water/bills/{bid}/events": {BILLS}, "GET /infra/water/bills/{bid}/pdf": {BILLS},
    "POST /infra/water/bills/{bid}/recalculate": {BILLS}, "DELETE /infra/water/bills/{bid}": {BILLS}, "POST /infra/water/bills/{bid}/issue": {BILLS},
    "POST /infra/water/bills/{bid}/sent": {BILLS}, "GET /infra/water/bills/{bid}/before-issue": {BILLS},
    "POST /infra/water/bills/{bid}/jumps": {BILLS}, "POST /infra/water/bills/{bid}/jumps/preview": {BILLS},
    "POST /infra/water/bills/{bid}/paid": SHUT, "POST /infra/water/bills/{bid}/paid/cancel": SHUT, "POST /infra/water/bills/{bid}/payments/{pid}/cancel": SHUT,
    "POST /infra/water/bills/{bid}/void": SHUT, "POST /infra/water/bills/{bid}/correct": SHUT,
    **{r: SHUT for r in (
        "POST /infra/water/accounts/{aid}/days-without-bill", "DELETE /infra/water/accounts/{aid}/days-without-bill",
        "GET /infra/water/billing/shared", "GET /infra/water/tariffs", "POST /infra/water/tariffs", "PATCH /infra/water/tariffs/{tid}",
        "DELETE /infra/water/tariffs/{tid}", "POST /infra/water/tariffs/{tid}/versions", "PATCH /infra/water/tariffs/{tid}/versions/{vid}",
        "DELETE /infra/water/tariffs/{tid}/versions/{vid}", "GET /infra/water/candidates", "GET /infra/water/places", "GET /infra/water/meters", "GET /infra/water/meters/{meter_id}",
        "POST /infra/water/meters", "PATCH /infra/water/meters/{meter_id}", "DELETE /infra/water/meters/{meter_id}",
        "POST /infra/water/meters/{meter_id}/replace/preview", "POST /infra/water/meters/{meter_id}/replace", "GET /infra/water/meters/{meter_id}/series",
        "GET /infra/water/meters/{meter_id}/readings", "GET /infra/water/consumption", "GET /infra/water/consumption.csv",
        "GET /infra/water/meters/{meter_id}/manual-readings", "POST /infra/water/meters/{meter_id}/manual-readings",
        "POST /infra/water/meters/{meter_id}/manual-readings/{reading_id}/undo", "GET /infra/water/settings", "PUT /infra/water/settings",
        "GET /infra/water/events", "GET /infra/water/events.csv", "GET /infra/water/events/summary", "POST /infra/water/events/{event_id}/ack", "POST /infra/water/meters/{meter_id}/mute",
        "DELETE /infra/water/meters/{meter_id}/mute", "POST /infra/water/events/{event_id}/snooze", "DELETE /infra/water/events/{event_id}/snooze",
        "GET /infra/water/alerts", "PUT /infra/water/alerts")},
}


@pytest.fixture()
def rona(w) -> str:  # noqa: F811
    """She holds the role over the whole installation, and nothing else."""
    w.c.get(f"{API}/me", headers=as_user("rona"))
    w.g.bind("rona", ROLE)
    return "rona"


def holder_of(w, name: str, *sensitive: str, permissions: tuple[str, ...] = ()) -> str:  # noqa: F811
    w.c.get(f"{API}/me", headers=as_user(name))
    made = w.ask("POST", f"{API}/access/roles", {"name": f"role {name}", "permissions": list(permissions), "sensitive": list(sensitive)}, expect=201)
    w.g.bind(name, made["id"])
    return name


# ================================================================ every route

def test_every_route_is_decided_here(w):  # noqa: F811
    here = {f"{m} {p}" for m, p in routes(w.c.app)}
    assert here - set(OPENS) == set(), f"a new route of {FAMILIES}: say here whether the role 'customer management' opens it"
    assert set(OPENS) - here == set(), "a route that is no longer there"


RETIRE = ("/energy/meters/none", "/infra/water/meters/none")  # these two judge the revision before the permission


def told(w, user: str | None) -> dict[str, int]:  # noqa: F811
    return {**answers(w, user), **{f"DELETE {u.replace('none', '{meter_id}')}": w.c.delete(f"{API}{u}?revision=1", headers=as_user(user) if user else {}).status_code for u in RETIRE}}


def test_the_role_opens_these_routes_and_no_other(w, water, rona):  # noqa: F811
    """An open route gives the holder the administrator's answer; a closed one 403."""
    chief, hers = told(w, None), told(w, rona)
    wrong = {r: (hers[r], chief[r]) for r, opens in OPENS.items() if hers[r] != (chief[r] if opens else 403)}
    assert wrong == {}
    assert {r for r, opens in OPENS.items() if opens and chief[r] == 403} == set(), "the question itself was refused"


def changes(w) -> dict[str, tuple[str, dict | None]]:  # noqa: F811
    """Every change of a customer, asked as the screens ask it: route -> (address, body). The bodies are judged before the permissions there."""
    old, holding = w.ask("GET", f"{URL}/{w.old['id']}"), w.old["holdings"][0]["id"]
    revision, plan = {"revision": old["revision"]}, w.preview()["plan"]
    done = w.save(plan=plan)
    at = f"{URL}/{old['id']}"
    return {
        "POST /customers": (URL, {"name": "Tamar Niv"}), "PATCH /customers/{customer_id}": (at, {**revision, "email": "a@example.test"}),
        "POST /customers/preview": (f"{URL}/preview", {"door": "electricity", "name": "Tamar Niv"}),
        "POST /customers/suggestions": (f"{URL}/suggestions", {"items": [{"energy_customer_id": old["billing"]["id"], "unit_id": w.ids["a9"], "same": False}]}),
        "POST /customers/{customer_id}/billing": (f"{at}/billing", revision), "POST /customers/{customer_id}/separate": (f"{at}/separate", {**revision, "name": OLD}),
        "POST /customers/{customer_id}/holdings": (f"{at}/holdings", {"unit_id": w.ids["a9"], "starts_on": "2026-01-01"}),
        "PATCH /customers/{customer_id}/holdings/{holding_id}": (f"{at}/holdings/{holding}", {**revision, "starts_on": "2026-01-02"}),
        "POST /customers/{customer_id}/contacts": (f"{at}/contacts", {"card_id": w.g.cards[NEW]["id"]}),
        "DELETE /customers/{customer_id}/contacts/{card_id}": (f"{at}/contacts/{old['contacts'][0]['card_id']}", None),
        "POST /customers/{customer_id}/turnovers/preview": (w.url("/preview"), w.body()),
        "POST /customers/{customer_id}/turnovers": (w.url(), {**w.body(), "plan": plan, "accept_missing": False, "client_request_id": uuid.uuid4().hex}),
        "POST /customers/{customer_id}/turnovers/{turnover_id}/undo": (w.url(f"/{done['id']}/undo"), None),
    }


@pytest.mark.parametrize("one", sorted(BOTH))
def test_each_of_the_two_permissions_opens_its_own_part(w, water, one):  # noqa: F811
    chief, hers = told(w, None), told(w, holder_of(w, "ori", one, permissions=("tenants.view",)))
    apart = {r for r, opens in OPENS.items() if r.split()[0] != "GET" and r.split()[1].startswith("/customers") and opens == {MANAGE}}  # the next test
    wrong = {r: (hers[r], chief[r]) for r, opens in OPENS.items() if opens != ANY and hers[r] != (chief[r] if one in opens else 403) and not (r in apart and one == BILLS)}
    assert wrong == {}


def test_the_bills_alone_change_no_customer(w, water):  # noqa: F811
    asked = changes(w)
    assert set(asked) == {r for r, opens in OPENS.items() if r.split()[0] != "GET" and r.split()[1].startswith("/customers") and opens == {MANAGE}}
    ori, was = holder_of(w, "ori", BILLS, permissions=("tenants.view",)), w.dump()
    got = {r: w.c.request(r.split()[0], url, json=body, headers=as_user(ori)).status_code for r, (url, body) in asked.items()}
    assert {r: n for r, n in got.items() if n != 403} == {}
    assert w.dump() == was


def test_nobody_else_gets_more_or_less_than_before(w, water):  # noqa: F811
    was = before()
    assert set(was) == set(PEOPLE)
    for name in PEOPLE:
        now = answers(w, enter(w, name))
        assert {r: (now[r], was[name][r]) for r in was[name] if now.get(r) != was[name][r]} == {}, name


def test_a_refusal_is_the_same_for_what_is_there_and_for_what_is_not(w, water, rona):  # noqa: F811
    """Without a permission nobody learns that a customer, an account or a bill exists; nor does the holder from a closed route."""
    w.c.get(f"{API}/me", headers=as_user("stranger"))

    def said(r) -> tuple[int, dict]:
        return r.status_code, {k: v for k, v in r.json().items() if k not in ("request_id", "correlation_id")}

    seen = 0
    for m, p in routes(w.c.app):
        if m == "GET" and "{" in p:
            for user in ("stranger", *(() if OPENS[f"{m} {p}"] else (rona,))):
                assert said(ask(w, user, m, p)) == said(ask(w, user, m, p, known=False)), (user, m, p)
                seen += 1
    assert seen > 30


def test_a_refusal_is_in_the_log(w, rona):  # noqa: F811
    assert ask(w, rona, "POST", "/energy/bills/{bid}/void").status_code == 403
    assert [r["action"] for r in w.g.rows("SELECT action FROM audit_log WHERE decision = 'denied' AND actor_username = 'rona'")] == ["energy.bills"]


# ================================================================ the role itself

def test_what_the_role_holds():
    assert set(ROLES[ROLE]) == {MANAGE, BILLS, "tenants.view"}
    assert BOTH <= set(rbac_admin.SENSITIVE), "an own role carries them only when they are named"
    assert not BOTH & rbac_admin.SYSTEM_PERMISSIONS
    assert [r for r, held in ROLES.items() if BOTH & set(held)] == [ROLE], "no other built-in role changed, the administrator's included"


def test_only_these_files_know_the_two_permissions():
    """Everything else in the server - settings, roles, cameras, doors - cannot be opened by them, because it does not ask for them."""
    word = re.compile(r"[\"']customers\.(manage|bills)[\"']|customer_rights")
    knows = {p.relative_to(PACKAGE).as_posix() for p in PACKAGE.rglob("*.py") if word.search(p.read_text(encoding="utf-8"))}
    assert knows == {"services/customer_rights.py", "services/customer_span.py", "services/rbac_admin.py", "services/rbac_admin_text.py", "services/demo_mode.py", "services/customers.py",
                     "services/customer_turnover.py", "routers/energy_billing.py", "routers/water_billing.py", "routers/access_custom_roles.py"}


def test_nobody_holds_it_until_somebody_gives_it(w):  # noqa: F811
    assert w.g.rows("SELECT id FROM bindings WHERE role_id = ?", ROLE) == []
    delegation = w.ask("GET", f"{API}/access/delegation")
    assert ROLE not in delegation["delegable_roles"]


def test_its_name_and_what_it_says_in_both_languages(w):  # noqa: F811
    """Two sentences: what it opens, and what is left of it for somebody to whom the pages of the bills are closed."""
    def shown(lang: str) -> dict:
        w.ask("PUT", f"{API}/me/prefs", {"ui.lang": lang})
        cat = w.ask("GET", f"{API}/access/roles")
        role = next(r for r in cat["roles"] if r["id"] == ROLE)
        assert {r["description"] for r in cat["roles"] if not r["custom"] and r["id"] != ROLE} == {""}, "the others say what they said"
        return {**role, "labels": [cat["labels"][p] for p in (MANAGE, BILLS)]}

    he = shown("he")
    assert he["name"] == "ניהול לקוחות" and he["description"].count(".") == 2 and "רואה דיירים בלבד" in he["description"]
    assert set(he["sensitive_included"]) == BOTH and he["system_role"] is False and he["delegable"] is False
    en = shown("en")
    assert en["name"] == "Customer management" and en["description"].count(".") == 2 and "only sees the residents" in en["description"]
    assert not re.search("[א-ת]", en["name"] + en["description"] + "".join(en["labels"]))


# ================================================================ the whole installation, or nothing

@pytest.mark.parametrize("effect", ["allow", "deny"])
def test_it_is_not_given_for_less_than_a_building(w, effect):  # noqa: F811
    """The bills are told apart by building and by nothing smaller. A quiet "yes" would either open the whole building or nothing."""
    w.c.get(f"{API}/me", headers=as_user("rona"))
    scope, sid = "floor", w.ids["floor2"]
    own = w.ask("POST", f"{API}/access/roles", {"name": "own", "permissions": ["tenants.view"], "sensitive": [BILLS]}, expect=201)["id"]
    for role in (ROLE, own):
        body = {"subject_kind": "user", "subject_id": "dev-rona", "role_id": role, "scope_type": scope, "scope_id": sid, "effect": effect}
        r = w.ask("POST", f"{API}/access/bindings", body, expect=422)
        assert (r["code"], r["details"]["role_id"]) == ("scope_not_allowed_for_role", role)
        assert "בניין" in r["user_message"]
    assert w.g.rows("SELECT id FROM bindings WHERE subject_id = 'dev-rona'") == []


def test_a_role_of_one_floor_does_not_take_the_permissions_in_later(w):  # noqa: F811
    """The other way to the same place: the binding is there already, and the role is changed under it."""
    own = w.ask("POST", f"{API}/access/roles", {"name": "own", "permissions": ["tenants.view"], "sensitive": []}, expect=201)
    w.c.get(f"{API}/me", headers=as_user("ori"))
    w.g.bind("ori", own["id"], "floor", w.ids["floor2"])
    change = {"name": "own", "permissions": ["tenants.view"], "sensitive": [MANAGE], "revision": own["revision"]}
    r = w.ask("PATCH", f"{API}/access/roles/{own['id']}", change, expect=422)
    assert r["code"] == "scope_not_allowed_for_role" and "בניין" in r["user_message"]
    assert w.g.rows("SELECT sensitive_json FROM custom_roles WHERE id = ?", own["id"])[0]["sensitive_json"] == "[]"


# ================================================================ a day's work, by somebody who holds nothing else

def bill_of(w, user: str, account: str, days: dict = AUGUST, base: str = f"{API}/energy") -> dict:  # noqa: F811
    return w.ask("POST", f"{base}/accounts/{account}/bills", {"period": days, "client_request_id": uuid.uuid4().hex}, user=user, expect=201)


def test_a_customer_enters_leaves_and_is_billed(w, water, rona):  # noqa: F811
    asks = lambda method, url, body=None, expect=200: w.ask(method, url, body, user=rona, expect=expect)  # noqa: E731
    draft = bill_of(w, rona, w.acc["id"], {"from": "2026-09-01", "to": "2026-09-14"})
    assert asks("DELETE", f"{API}/energy/bills/{draft['id']}?row_version={draft['row_version']}", expect=204) is None
    turned = w.save(user=rona)
    assert w.next_card()["billing"], "the next customer has a number and an account"
    finals = [b for b in asks("GET", f"{API}/energy/bills")["items"] if b["state"] == "draft"]
    final = asks("GET", f"{API}/energy/bills/{finals[0]['id']}")
    issued = asks("POST", f"{API}/energy/bills/{final['id']}/issue", {"row_version": final["row_version"], "client_request_id": uuid.uuid4().hex})
    sent = asks("POST", f"{API}/energy/bills/{final['id']}/sent", {"row_version": issued["row_version"], "how": "email"})
    assert sent["state"] == "sent" and sent["total"]
    for action in ("paid", "void", "correct"):
        asks("POST", f"{API}/energy/bills/{final['id']}/{action}", {"row_version": sent["row_version"], "client_request_id": uuid.uuid4().hex}, 403)
    assert w.ask("GET", f"{API}/energy/bills/{final['id']}")["state"] == "sent"
    assert turned["id"]


def test_her_own_turnover_is_taken_back(w, rona):  # noqa: F811
    was = w.state()
    back = w.undo(w.save(user=rona), user=rona)
    now = w.state()
    assert {t: rows for t, rows in now.items() if t != "tenant_cards"} == {t: rows for t, rows in was.items() if t != "tenant_cards"}
    assert codes(back["not_restored"]) == ["customer_number", "phones_disconnected"], "as for everybody: the number the next one got, and a telephone is invited again"


def test_a_customer_is_opened_matched_and_put_right(w, rona):  # noqa: F811
    asks = lambda method, url, body=None, expect=200: w.ask(method, url, body, user=rona, expect=expect)  # noqa: E731
    made = asks("POST", f"{API}/energy/customers", {"name": "Tamar Niv", "phone": "050-000-0109", "customer": {}}, 201)
    card = asks("GET", f"{URL}/{made['customer']['id']}")
    assert card["phone"] == "050-000-0109", "the customer's own number"
    card = asks("PATCH", f"{URL}/{card['id']}", {"revision": card["revision"], "email": "tamar@example.test", "address": "Example 1"})
    assert (card["email"], card["address"]) == ("tamar@example.test", "Example 1")
    assert asks("GET", f"{URL}/suggestions")["items"] == []
    apart = asks("POST", f"{URL}/{w.old['id']}/separate", {"revision": asks("GET", f"{URL}/{w.old['id']}")["revision"], "name": OLD})
    answer = {"energy_customer_id": apart["billing"]["id"], "unit_id": w.ids["a5"], "card_ids": [w.g.cards[OLD]["id"]]}
    assert asks("POST", f"{URL}/suggestions", {"items": [{**answer, "same": True}]}) == {"linked": 1, "refused": 0}


# ---------------------------------------------------------------- what an account asks for, and no more

def test_the_form_of_an_account_gets_names_and_no_prices(w, water, rona):  # noqa: F811
    for medium, tariff, meter in (("electricity", "תעריף לדוגמה", "מונה 5"), ("water", "מים וביוב לדוגמה", None)):
        r = w.c.get(f"{URL}/account-choices", params={"medium": medium}, headers=as_user(rona))
        assert r.status_code == 200, r.text
        out = r.json()
        assert [set(t) for t in out["tariffs"]] == [{"id", "name"}] and out["tariffs"][0]["name"] == tariff
        assert out["meters"] and all(set(m) == {"id", "name", *(() if medium == "electricity" else ("measured_from",))} for m in out["meters"])
        assert meter is None or [m["name"] for m in out["meters"]] == [meter]
        for hidden in ("0.5", "10.00", "5.00", "price", "sensor.", "rate"):
            assert hidden not in r.text
    for path, acc in (("/energy/accounts", w.acc), ("/infra/water/accounts", water)):  # an account names its tariff too
        shown = [a for a in w.ask("GET", API + path, user=rona)["items"] if a["id"] == acc["id"]] + [w.ask("GET", f"{API}{path}/{acc['id']}", user=rona)]
        assert len(shown) == 2 and all(a["tariff"]["name"] and not {k for k, v in a["tariff"].items() if v and k not in ("id", "name", "kind")} for a in shown)
        assert "price" in str({k for k, v in w.ask("GET", f"{API}{path}/{acc['id']}")["tariff"].items() if v}), "whoever sets the prices sees them there"
    typed = {"formula": {"text": "[מונה 5]"}, "period": {"from": "2026-08-01", "to": "2026-08-31"}}
    checked = w.ask("POST", f"{API}/energy/formula/check", typed, user=rona)
    assert checked["ok"] is True and checked["preview"] is None, "what a meter counted is not in the form"
    assert w.ask("POST", f"{API}/energy/formula/check", typed)["preview"]


def new_account(w, **more) -> dict:  # noqa: F811
    return {"name": "חשמל נוסף", "customer_id": w.old["billing"]["id"], "formula": {"text": "[מונה 5]"}, "tariff_id": w.tariff, "period_months": 1,
            "period_anchor_day": 1, "first_period_start": "2026-10-01", **more}


def test_automatic_issue_stays_with_the_administrator(w, rona):  # noqa: F811
    """She issues a bill herself; that bills go out with nobody looking is another decision."""
    before_ = w.dump()
    w.ask("POST", f"{API}/energy/accounts", new_account(w, auto_mode="issue"), user=rona, expect=403)
    now = w.ask("GET", f"{API}/energy/accounts/{w.acc['id']}", user=rona)
    w.ask("PATCH", f"{API}/energy/accounts/{w.acc['id']}", {"base_revision": now["revision"], "auto_mode": "issue"}, user=rona, expect=403)
    after = w.dump()
    assert after["energy_accounts"] == before_["energy_accounts"]
    changed = w.ask("PATCH", f"{API}/energy/accounts/{w.acc['id']}", {"base_revision": now["revision"], "name": "חשמל דירה 5", "auto_mode": now["auto_mode"]}, user=rona)
    assert (changed["name"], changed["auto_mode"]) == ("חשמל דירה 5", now["auto_mode"])


def test_an_account_that_issues_by_itself_is_still_edited_and_can_be_stopped(w, rona):  # noqa: F811
    now = w.ask("PATCH", f"{API}/energy/accounts/{w.acc['id']}", {"base_revision": w.acc["revision"], "auto_mode": "issue"})
    now = w.ask("PATCH", f"{API}/energy/accounts/{w.acc['id']}", {"base_revision": now["revision"], "name": "חשמל 5א", "auto_mode": "issue"}, user=rona)
    assert now["auto_mode"] == "issue"
    assert w.ask("PATCH", f"{API}/energy/accounts/{w.acc['id']}", {"base_revision": now["revision"], "auto_mode": "draft"}, user=rona)["auto_mode"] == "draft"


def test_after_her_turnover_the_next_account_starts_with_drafts(w, rona):  # noqa: F811
    w.ask("PATCH", f"{API}/energy/accounts/{w.acc['id']}", {"base_revision": w.acc["revision"], "auto_mode": "issue"})
    shown = w.preview(user=rona)
    assert [a["opens"]["auto_mode"] for a in shown["accounts"] if a.get("opens")] == ["draft"], "the preview says what the save does"
    w.save(user=rona, plan=shown["plan"])
    assert [a["auto_mode"] for a in w.accounts(w.next_card())] == ["draft"]


def test_a_missing_reading_is_said_and_typing_one_is_not_offered(w, rona):  # noqa: F811
    """Whoever keeps the meters types it. She sees what is missing, and may go on without it as anybody may."""
    silent_since(w, utc(2026, 9, 12, 9))
    theirs, hers = w.preview(), w.preview(user=rona)
    assert [m["manual"] is None for a in theirs["accounts"] for m in a["meters"]] == [False]
    assert [m["manual"] for a in hers["accounts"] for m in a["meters"]] == [None]
    assert hers["missing"] == theirs["missing"] != []
    w.save(user=rona, plan=hers["plan"], accept=True)


# ---------------------------------------------------------------- the residents' side

def test_of_the_residents_she_has_the_list_and_not_their_telephones(w, rona):  # noqa: F811
    """The customers' own telephones are hers. What the residents' module keeps apart - telephones, files, payments, the application on
    their phones - stays with the residents' manager."""
    assert w.c.get(f"{API}/tenants/buildings/{w.ids['building']}/residents", headers=as_user(rona)).json()["sees_phones"] is False
    listed = w.c.get(f"{API}/tenants/units/{w.ids['a5']}/cards", headers=as_user(rona))
    assert listed.status_code == 200 and OLD in listed.text and NEW in listed.text
    assert not re.search(r"(050|97250)-?\d{3}-?\d{4}", listed.text), "nobody's telephone"
    dana = w.g.cards[OLD]["id"]
    for method, path, body in (("POST", "/tenants/cards", {"unit_id": w.ids["a5"], "name": "X", "role": "tenant"}), ("DELETE", f"/tenants/cards/{dana}", None),
                               ("PATCH", f"/tenants/cards/{dana}", {"name": "X"}), ("GET", f"/tenants/cards/{dana}/phone", None),
                               ("GET", f"/tenants/units/{w.ids['a5']}/file", None), ("DELETE", f"/tenants/units/{w.ids['a5']}", None)):
        r = w.c.request(method, API + path, json=body, headers=as_user(rona))
        assert r.status_code in (403, 404, 405, 422) and "050-000" not in r.text, (method, path, r.status_code)
        assert r.status_code != 422 or w.c.request(method, API + path, json=body).status_code == 422
    assert w.g.rows("SELECT name FROM tenant_cards WHERE id = ?", dana)[0]["name"] == OLD


def test_nothing_of_the_system_is_hers(w, rona):  # noqa: F811
    held = set(w.ask("GET", f"{API}/me", user=rona)["permissions_any"])
    assert held == {MANAGE, BILLS, "tenants.view"}
    for path in ("/access/roles", "/access/bindings", "/audit", "/cameras", "/recorders", "/doors"):
        hers, nobodys = (w.c.get(API + path, headers=as_user(who)) for who in (rona, "nobody"))
        told = [re.sub(r'"correlation_id":"[^"]*"', "", r.text) for r in (hers, nobodys)]
        assert (hers.status_code, told[0]) == (nobodys.status_code, told[1]), path
    assert w.c.get(f"{API}/cameras", headers=as_user(rona)).json()["cameras"] == []
    assert w.ask("GET", f"{API}/settings", user=rona)["can_edit"] is False
    w.ask("PATCH", f"{API}/settings", {"media.wall_fit": "contain"}, user=rona, expect=403)


def test_the_water_is_off(w, rona):  # noqa: F811
    """No water: its routes are not there for her either, and the electricity's bills are enough to give somebody the bills."""
    assert {ask(w, rona, m, p).status_code for m, p in routes(w.c.app) if p.startswith("/infra/water/") and p != "/infra/water/status"} <= {403, 404, 422}
    assert ask(w, rona, "GET", "/infra/water/bills").status_code == 404
    path = f"{URL}/{w.old['id']}/contacts"
    assert w.ask("POST", path, {"card_id": w.g.cards[OLD]["id"], "sees_bills": True}, user=rona)["contacts"][0]["sees_bills"] is True


def test_with_the_residents_off_only_the_bills_side_is_left(w, rona):  # noqa: F811
    from tenants_gate_world import set_switch

    set_switch(w.db, "tenants.enabled", False)
    assert w.ask("GET", f"{URL}/{w.old['id']}", user=rona)["contacts"] == []
    assert w.ask("GET", f"{API}/energy/bills", user=rona)["items"]
    assert NOTHING and NEW and WATER


# ================================================================ where the bills office and the residents' manager go on alone

@pytest.mark.parametrize("act", ["issue", "recalculate", "delete"])
@pytest.mark.parametrize("medium", ["energy", "water"])
def test_a_correction_belongs_to_the_bills_permission(w, water, rona, medium, act):  # noqa: F811
    """Whatever is done to its draft. She reads it, without a button that changes it."""
    base = f"{API}/energy" if medium == "energy" else WATER
    issued = w.august if medium == "energy" else w.issue(w.draft(water["id"], {"from": "2026-09-01", "to": "2026-09-14"}, WATER), WATER)
    fix = w.ask("POST", f"{base}/bills/{issued['id']}/correct", {"client_request_id": uuid.uuid4().hex}, expect=201)
    assert set(w.ask("GET", f"{base}/bills/{fix['id']}", user=rona)["actions"]) <= {"pdf"}
    row = {"row_version": fix["row_version"], "client_request_id": uuid.uuid4().hex}
    for path in ("jumps", "jumps/preview"):
        jump = {"row_version": fix["row_version"], "meter_id": "none", "at": "2026-09-10T08:00:00Z", "amount": "1.000", "reason": "-"}
        assert w.ask("POST", f"{base}/bills/{fix['id']}/{path}", jump, user=rona, expect=403)["details"]["permission"] == f"{medium}.bills"
    method, url, body = {"issue": ("POST", f"/{fix['id']}/issue", row), "recalculate": ("POST", f"/{fix['id']}/recalculate", {"row_version": fix["row_version"]}),
                         "delete": ("DELETE", f"/{fix['id']}?row_version={fix['row_version']}", None)}[act]
    assert w.ask(method, f"{base}/bills{url}", body, user=rona, expect=403)["details"]["permission"] == f"{medium}.bills"
    assert [w.ask("GET", f"{base}/bills/{i}")["state"] for i in (issued["id"], fix["id"])] == ["issued", "draft"]
    w.ask(method, f"{base}/bills{url}", body, expect=204 if act == "delete" else 200)


@pytest.mark.parametrize("state", ["issued", "sent", "paid", "void"])
@pytest.mark.parametrize("medium", ["energy", "water"])
def test_a_bill_that_went_out_is_not_changed_by_the_role(w, water, rona, medium, state):  # noqa: F811
    """RELEASE-2800-TRAIN: every action of a bill, on one that is not a draft any more. The only step that is hers is that it was sent."""
    base, table = (f"{API}/energy", "energy_bills") if medium == "energy" else (WATER, "water_bills")
    bill = w.august if medium == "energy" else w.issue(w.draft(water["id"], {"from": "2026-09-01", "to": "2026-09-14"}, WATER), WATER)
    if state != "issued":
        body = {"sent": {"how": "email"}, "paid": {"reference": "7"}, "void": {"reason": "-"}}[state]
        bill = w.ask("POST", f"{base}/bills/{bill['id']}/{state}", {"row_version": bill["row_version"], **body})
    was = w.g.rows(f"SELECT * FROM {table} ORDER BY id")
    row = {"row_version": bill["row_version"]}
    for act, body in (("recalculate", row), ("issue", {**row, "client_request_id": uuid.uuid4().hex})):
        assert w.ask("POST", f"{base}/bills/{bill['id']}/{act}", body, user=rona, expect=409)["code"] == "bill_not_draft"
    w.ask("DELETE", f"{base}/bills/{bill['id']}?row_version={bill['row_version']}", None, user=rona, expect=409)
    for act, body in (("paid", {**row, "reference": "8"}), ("void", {**row, "reason": "-"}), ("correct", {"client_request_id": uuid.uuid4().hex})):
        w.ask("POST", f"{base}/bills/{bill['id']}/{act}", body, user=rona, expect=403)
    assert w.g.rows(f"SELECT * FROM {table} ORDER BY id") == was


@pytest.mark.parametrize("medium", ["energy", "water"])
def test_she_reads_why_days_stay_without_a_bill_and_does_not_decide_it(w, water, rona, medium):  # noqa: F811
    """RELEASE-2800-TRAIN: the reason belongs to the bills, which she sees. Whoever only looks at the usage reads neither."""
    base, aid, days = f"{API}/energy" if medium == "energy" else WATER, w.acc["id"] if medium == "energy" else water["id"], {"from": "2026-09-01", "to": "2026-09-10"}
    status, url = f"{base}/accounts/{aid}/status", f"{base}/accounts/{aid}/days-without-bill"
    bill = w.issue(w.draft(aid, days, base), base)
    w.ask("POST", f"{base}/bills/{bill['id']}/void", {"row_version": bill["row_version"], "reason": "-"})
    w.ask("POST", url, {**days, "reason": "empty"}, user=rona, expect=403)
    w.ask("POST", url, {**days, "reason": "empty"})
    assert [g["reason"] for g in w.ask("GET", status, user=rona)["days_given_up"]] == ["empty"]
    assert "days_given_up" not in w.ask("GET", status, user=holder_of(w, "noa", permissions=(f"{medium}.view",)))
    assert w.c.delete(url, params=days, headers=as_user(rona)).status_code == 403


@pytest.mark.parametrize("door", ["electricity", "water"])
def test_a_new_resident_is_registered_by_the_residents_manager(w, water, rona, door):  # noqa: F811
    """At both doors. A resident who is registered already is linked to the customer by her, as before."""
    base, cards = f"{API}/energy" if door == "electricity" else WATER, "SELECT id FROM tenant_cards ORDER BY id"
    was = w.g.rows(cards)
    place = {"unit_ids": [w.ids["a9"]], "starts_on": "2026-10-01"}
    asked = w.ask("POST", f"{URL}/preview", {"door": door, "name": "Tamar Niv", "customer": {"place": place}}, user=rona)
    assert asked["can_contact"] is False and "contact" not in asked["makes"]
    r = w.ask("POST", f"{base}/customers", {"name": "Tamar Niv", "customer": {"place": place, "contact": {"name": "Tamar Niv", "phone": "050-000-0177"}}}, user=rona, expect=403)
    assert r["details"]["permission"] == "tenants.manage" and w.g.rows(cards) == was
    w.ask("POST", f"{base}/customers", {"name": "Tamar Niv", "customer": {"place": place, "contacts": [w.g.cards[NEW]["id"]]}}, user=rona, expect=201)
    assert w.g.rows(cards) == was


@pytest.mark.parametrize("medium", ["energy", "water"])
def test_an_account_that_was_stopped_goes_on_with_drafts(w, water, rona, medium):  # noqa: F811
    """Whoever holds the administration of the accounts gives it the automatic issue back."""
    url = f"{API}/energy/accounts/{w.acc['id']}" if medium == "energy" else f"{WATER}/accounts/{water['id']}"

    def change(user: str | None = None, **body) -> dict:
        return w.ask("PATCH", url, {"base_revision": w.ask("GET", url)["revision"], **body}, **({"user": user} if user else {}))

    for sent in ({}, {"auto_mode": "issue"}):
        assert change(auto_mode="issue", status="paused")["auto_mode"] == "issue"
        after = change(rona, status="active", **sent)
        assert (after["status"], after["auto_mode"]) == ("active", "draft")
    change(auto_mode="issue", status="paused")
    assert change(status="active")["auto_mode"] == "issue"


def test_with_the_customers_off_the_role_opens_nothing(w, water, rona):  # noqa: F811
    from tenants_gate_world import set_switch

    set_switch(w.db, "customers.enabled", False)
    got = {f"{m} {p}": ask(w, rona, m, p).status_code for m, p in routes(w.c.app) if OPENS[f"{m} {p}"] and OPENS[f"{m} {p}"] is not ANY}
    assert {r: n for r, n in got.items() if n not in (403, 404)} == {}


def test_a_block_wins_over_what_stands_instead(w, rona):  # noqa: F811
    """She holds the role and was blocked from the administration of the electricity: the accounts are read, and changed by others."""
    office = w.ask("POST", f"{API}/access/roles", {"name": "office", "permissions": ["energy.manage"], "sensitive": []}, expect=201)["id"]
    now = {"base_revision": w.ask("GET", f"{API}/energy/accounts/{w.acc['id']}")["revision"], "name": "X"}
    w.ask("POST", f"{API}/access/bindings", {"subject_kind": "user", "subject_id": f"dev-{rona}", "role_id": office, "scope_type": "installation", "scope_id": "*",
                                             "effect": "deny"}, expect=201)
    w.ask("PATCH", f"{API}/energy/accounts/{w.acc['id']}", now, user=rona, expect=403)
    assert w.ask("GET", f"{API}/energy/bills", user=rona)["items"], "the bills are another permission"
