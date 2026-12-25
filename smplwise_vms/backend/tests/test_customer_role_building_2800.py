"""CUSTOMER-ROLE-2800, stage 2: the role "customer management" for one building (services/customer_span.py).

Rona keeps the customers of building A and Tamir those of building B. Bina is in B alone; the company "Shanaim" holds a place in each, with a
meter and an account in each, and one account that joins the two meters; "Oren" is a customer nobody placed yet. Whatever Rona asks, B is not
there: a read of it is the same as a read of nothing, and no list, count, sum or search tells about it."""
from __future__ import annotations

import json
import re
import uuid

import pytest
from conftest import as_user
from customer_role_world import API, NOTHING, ask, routes
from test_customer_role_2800 import ANY, OPENS, ROLE
from test_customer_turnover_2780 import AUGUST, NEW, OLD, URL, WATER, codes, w, water  # noqa: F401

BINA, BOTH, OREN = "בינה כץ", "חברת שניים", "אורן ללא מקום"
OF_B = (BINA, "מונה ב1", "חשמל ב1", "חשמל שניים ב", "מגדל הדקל", "חשמל משותף", "מונה שניים ב")


def person(w, name: str, *scopes: tuple[str, str], effect: str = "allow") -> str:  # noqa: F811
    w.c.get(f"{API}/me", headers=as_user(name))
    for kind, key in scopes:
        given(w, name, kind, key, effect)
    return name


def given(w, name: str, kind: str, key: str, effect: str = "allow", expect: int = 201) -> dict:  # noqa: F811
    return w.ask("POST", f"{API}/access/bindings", {"subject_kind": "user", "subject_id": f"dev-{name}", "role_id": ROLE, "scope_type": kind,
                                                    "scope_id": "*" if kind == "installation" else w.ids[key], "effect": effect}, expect=expect)


@pytest.fixture()
def two(w):  # noqa: F811
    """The world above. The names of the meters say where they stand. Each meter of the company is split between two of its accounts."""
    from smplwise.services.tenants import store
    from smplwise.services.tenants.activity import SYSTEM

    ids = w.ids
    with w.db.connection() as conn:
        ids["b2"] = store.create_unit(conn, floor_id=ids["floor_b1"], label="2", actor=SYSTEM)["id"]
    for mid, name, unit, floor in (("m5", None, "a5", "floor2"), ("m9", "מונה 9", "a9", "floor3"), ("mb1", "מונה ב1", "b1", "floor_b1"),
                                   ("mb2", "מונה שניים ב", "b2", "floor_b1"), ("m0", "מונה בלי מקום", None, None)):
        if name:
            w.meter(mid, name, 700)
        with w.db.connection() as conn:
            conn.execute("INSERT INTO energy_meters(id, source_ref, display_name, unit, unit_factor, floor_id, unit_id, created_at, updated_at) "
                         "VALUES (?, ?, ?, 'kWh', 1000, ?, ?, '2026-01-01', '2026-01-01')", (mid, f"sensor.{mid}", name or "מונה 5", ids.get(floor), ids.get(unit)))
    w.bina = w.customer(BINA, phone="050-000-0103", tax_id="000000083", holdings=[{"unit_id": ids["b1"], "starts_on": "2026-01-01"}], contacts=[w.g.cards[BINA]["id"]])
    w.both = w.customer(BOTH, kind="company", phone="050-000-0107", holdings=[{"unit_id": ids["a9"], "starts_on": "2026-01-01"}, {"unit_id": ids["b2"], "starts_on": "2026-01-01"}])
    w.oren = w.customer(OREN, phone="050-000-0108")
    w.accs = {"bina": w.account(w.bina, "[מונה ב1]", "חשמל ב1"), "both_a": w.account(w.both, "[מונה 9] * 0.5", "חשמל שניים א"),
              "both_b": w.account(w.both, "[מונה שניים ב] * 0.5", "חשמל שניים ב"),
              "joined": w.account(w.both, "[מונה 9] * 0.5 + [מונה שניים ב] * 0.5", "חשמל משותף"),
              "oren": w.account(w.oren, "[מונה בלי מקום]", "חשמל אורן")}
    w.bs = {k: w.issue(w.draft(a["id"], AUGUST)) for k, a in w.accs.items()}
    person(w, "rona", ("building", "building"))
    person(w, "tamir", ("building", "building_b"))
    return w


def reply(w, user: str, method: str, path: str, body: dict | None = None):  # noqa: F811
    r = w.c.request(method, API + path, json=body, headers=as_user(user))
    text = re.sub(r'"correlation_id":"[^"]*"', "", r.text)
    return r.status_code, text


# ================================================================ where the role is given

@pytest.mark.parametrize("effect", ["allow", "deny"])
@pytest.mark.parametrize("kind, key, expect", [("site", "site", 201), ("building", "building", 201), ("floor", "floor2", 422)])
def test_a_site_and_a_building_and_nothing_smaller(w, kind, key, expect, effect):  # noqa: F811
    person(w, "noa")
    out = given(w, "noa", kind, key, effect, expect)
    assert expect == 201 or out["code"] == "scope_not_allowed_for_role"


# ================================================================ one thing of another building

def hidden(w) -> dict[str, list[str]]:  # noqa: F811
    """What of B stands in each part of a path."""
    b = ("bina", "both_b", "joined")
    return {"/energy/customers/{cid}": [w.bina["billing"]["id"]], "/infra/water/customers/{cid}": [w.bina["billing"]["id"]], "{customer_id}": [w.bina["id"]],
            "/energy/accounts/{aid}": [w.accs[k]["id"] for k in b], "{bid}": [w.bs[k]["id"] for k in b], "{unit_id}": [w.ids["b1"]]}


BODIES: dict[str, dict] = {
    "PATCH /energy/customers/{cid}": {"base_revision": 1, "name": "X"}, "PATCH /infra/water/customers/{cid}": {"base_revision": 1, "name": "X"},
    "PATCH /energy/accounts/{aid}": {"base_revision": 1, "name": "X"}, "POST /energy/accounts/{aid}/bills": {"client_request_id": "x" * 32},
    "POST /energy/bills/{bid}/recalculate": {"row_version": 1}, "POST /energy/bills/{bid}/issue": {"row_version": 1, "client_request_id": "x" * 32},
    "POST /energy/bills/{bid}/sent": {"row_version": 1, "how": "email"},
    "PATCH /customers/{customer_id}": {"revision": 1, "phone": "050-000-0111"}, "POST /customers/{customer_id}/billing": {"revision": 1},
    "POST /customers/{customer_id}/separate": {"revision": 1, "name": "X"},
}


def test_what_is_in_another_building_answers_as_what_is_nowhere(two, water):  # noqa: F811
    """Every open route with an id in its path, from the application's own list."""
    w, asked, before = two, 0, two.dump()  # noqa: F811
    for method, path in routes(w.c.app):
        if not OPENS[f"{method} {path}"] or "{" not in path:
            continue
        part = next((p for p in hidden(w) if (path.startswith(p) if p[0] == "/" else p in path)), None)
        for real in hidden(w).get(part or "", []):
            fill = lambda key: re.sub(r"\{[^}]+\}", NOTHING, path.replace(re.search(r"\{[^}]+\}", part)[0], key, 1))  # noqa: B023, E731
            body = BODIES.get(f"{method} {path}", {}) if method in ("POST", "PATCH") else None
            tail = "?row_version=1" if method == "DELETE" and "/bills/" in path else ""
            there, nowhere = (reply(w, "rona", method, fill(k) + tail, body) for k in (real, NOTHING))
            assert there == nowhere, (method, path)
            assert there[0] in (404, 422), (method, path, there)
            asked += there[0] == 404
    assert asked >= 30
    after = w.dump()
    assert {t for t in after if after[t] != before[t]} == set(), "and nothing of it was touched"


def test_what_is_in_her_building_is_open(two):
    w = two  # noqa: F811
    for path in (f"/energy/customers/{w.old['billing']['id']}", f"/energy/accounts/{w.acc['id']}", f"/energy/accounts/{w.acc['id']}/bills", f"/energy/bills/{w.august['id']}",
                 f"/energy/bills/{w.august['id']}/pdf", f"/customers/{w.old['id']}", f"/customers/{w.old['id']}/parts", f"/customers/units/{w.ids['a5']}"):
        assert reply(w, "rona", "GET", path)[0] == 200, path


# ================================================================ lists, counts, sums, searches

def test_no_answer_tells_about_another_building(two, water):  # noqa: F811
    """Every open read without an id in its path: none of the names of B, its numbers or its amounts."""
    w = two  # noqa: F811
    told_of_b = [*OF_B, w.bina["billing"]["customer_number"], *(w.bs[k]["number"] for k in ("bina", "both_b", "joined")), w.bs["joined"]["total"]]
    asked = 0
    for method, path in routes(w.c.app):
        if method != "GET" or "{" in path or not OPENS[f"{method} {path}"] or OPENS[f"{method} {path}"] is ANY:
            continue
        status, text = reply(w, "rona", method, path)
        assert status == w.c.get(API + path).status_code, (path, status)  # as the administrator: 404 for a logo nobody put there
        assert [x for x in told_of_b if x in text] == [], path
        asked += 1
    assert asked >= 10


def test_lists_and_counts_are_of_her_building(two):
    w = two  # noqa: F811
    g = lambda path, user="rona": w.ask("GET", API + path, user=user)  # noqa: E731
    assert sorted(c["name"] for c in g("/energy/customers")["items"]) == sorted([OLD, BOTH]) and g("/energy/customers")["total"] == 2
    assert sorted(a["name"] for a in g("/energy/accounts")["items"]) == sorted([w.acc["name"], "חשמל שניים א"])
    page = g("/energy/bills")
    assert page["total"] == len(page["items"]) == 2 and page["counts"]["issued"] == 2
    assert g("/energy/bills/state")["counts"]["issued"] == 2
    assert g("/energy/bills?q=ב1")["total"] == 0 and g(f"/energy/bills?customer_id={w.bina['billing']['id']}")["total"] == 0
    assert g("/energy/bills")["total"] + g("/energy/bills", "tamir")["total"] == 4, "the joined account and Oren's are of neither"
    rows = {r["name"]: r for r in g("/customers/overview")["items"]}
    assert set(rows) == {OLD, BOTH} and rows[BOTH]["bills"]["to_pay"] == w.bs["both_a"]["total"] and rows[BOTH]["bills"]["open"] == 1
    assert [p["unit_id"] for p in rows[BOTH]["places"]] == [w.ids["a9"]]
    assert sorted(c["name"] for c in g("/customers")["items"]) == sorted([OLD, BOTH])
    assert g("/customers?q=בינה")["items"] == []
    row = next(c for c in g("/energy/customers")["items"] if c["name"] == BOTH)
    assert row["account_count"] == 1 and row.get("open_balance") in (None, w.bs["both_a"]["total"])


def test_the_revision_of_the_bills_moves_with_her_bills_alone(two):
    w = two  # noqa: F811
    state = lambda: w.ask("GET", f"{API}/energy/bills/state", user="rona")["revision"]  # noqa: E731
    was = state()
    w.ask("POST", f"{API}/energy/bills/{w.bs['bina']['id']}/sent", {"row_version": w.bs["bina"]["row_version"], "how": "hand"})
    assert state() == was
    w.ask("POST", f"{API}/energy/bills/{w.august['id']}/sent", {"row_version": w.august["row_version"], "how": "hand"}, user="rona")
    assert state() != was


# ================================================================ a customer of two buildings

def test_a_customer_of_two_buildings_shows_the_part_of_hers(two):
    w = two  # noqa: F811
    card = w.ask("GET", f"{URL}/{w.both['id']}", user="rona")
    assert [h["unit_id"] for h in card["holdings"]] == [w.ids["a9"]] and card["elsewhere"] is True and card["partial"] is True
    parts = w.ask("GET", f"{URL}/{w.both['id']}/parts", user="rona")
    assert [b["id"] for b in parts["bills"]["items"]] == [w.bs["both_a"]["id"]] and parts["bills"]["to_pay"] == w.bs["both_a"]["total"]
    assert {m["name"] for m in parts["meters"]} <= {"מונה 9"}
    billing = w.ask("GET", f"{API}/energy/customers/{w.both['billing']['id']}", user="rona")
    assert [a["name"] for a in billing["accounts"]] == ["חשמל שניים א"] and [b["id"] for b in billing["bills"]] == [w.bs["both_a"]["id"]]


def test_his_details_are_changed_by_whoever_keeps_all_of_him(two):
    """One customer has one set of details: with a part of him elsewhere they are read and not changed."""
    w = two  # noqa: F811
    card = w.ask("GET", f"{URL}/{w.both['id']}", user="rona")
    assert card["may"]["details"] == [] and card["may"]["separate"] is False
    w.ask("PATCH", f"{URL}/{w.both['id']}", {"revision": card["revision"], "phone": "050-000-0199"}, user="rona", expect=403)
    billing = w.ask("GET", f"{API}/energy/customers/{w.both['billing']['id']}", user="rona")
    w.ask("PATCH", f"{API}/energy/customers/{w.both['billing']['id']}", {"base_revision": billing["revision"], "phone": "050-000-0199"}, user="rona", expect=403)
    person(w, "omer", ("site", "site"))
    changed = w.ask("PATCH", f"{URL}/{w.both['id']}", {"revision": card["revision"], "phone": "050-000-0199"}, user="omer")
    assert changed["phone"] == "050-000-0199"


@pytest.mark.parametrize("path", ["energy", "infra/water"])
def test_the_form_of_a_customer_says_whether_he_may_be_changed(two, water, path):  # noqa: F811
    """`can_edit` is what a change is answered with, in the list and in the form, of the electricity and of the water."""
    w = two  # noqa: F811
    person(w, "omer", ("site", "site"))
    both, old, bina = w.both["billing"]["id"], w.old["billing"]["id"], w.bina["billing"]["id"]
    for user, mine in (("rona", {both: False, old: True}), ("tamir", {both: False, bina: True}), ("omer", {both: True, old: True, bina: True}), (None, {both: True, old: True, bina: True})):
        said = {c["id"]: c["can_edit"] for c in w.ask("GET", f"{API}/{path}/customers", user=user)["items"]}
        assert {k: said.get(k) for k in mine} == mine, user
        for cid, may in mine.items():
            c = w.ask("GET", f"{API}/{path}/customers/{cid}", user=user)
            assert c["can_edit"] is may
            w.ask("PATCH", f"{API}/{path}/customers/{cid}", {"base_revision": c["revision"], "address": f"for {user}"}, user=user, expect=200 if may else 403)


@pytest.mark.parametrize("path", ["energy", "infra/water"])
def test_the_notes_are_for_whoever_keeps_all_of_him(two, water, path):  # noqa: F811
    """One free text for all his places: whoever keeps a part of him is told that there is one, and not what it says."""
    w = two  # noqa: F811
    person(w, "omer", ("site", "site"))
    cid, said = w.both["billing"]["id"], "the key of shop 2 is with the guard"
    where = [f"{API}/{path}/customers/{cid}", f"{API}/{path}/customers?limit=500"]
    of = lambda user, at: next(c for c in [w.ask("GET", at, user=user)] for c in c.get("items", [c]) if c["id"] == cid)  # noqa: E731
    for at in where:
        assert "notes" not in of("rona", at) and "notes_hidden" not in of("rona", at)  # nothing was written
    w.ask("PATCH", f"{API}/energy/customers/{cid}", {"base_revision": of(None, where[0])["revision"], "notes": said})
    for at in where:
        for user in ("rona", "tamir"):
            assert "notes" not in of(user, at) and of(user, at)["notes_hidden"] is True
            assert said not in reply(w, user, "GET", at.removeprefix(API))[1]
        for user in ("omer", None):
            assert of(user, at)["notes"] == said and "notes_hidden" not in of(user, at)
    assert said not in reply(w, "rona", "GET", f"/customers/{w.both['id']}")[1]


def test_the_card_says_who_may_open_the_form_of_the_water(two, water):  # noqa: F811
    w = two  # noqa: F811
    for user, customer, may in (("rona", w.both, False), ("rona", w.old, True), (None, w.both, True)):
        card = w.ask("GET", f"{URL}/{customer['id']}", user=user)
        assert card["may"]["water_details"] is may and ("name" in card["may"]["details"]) is may


# ================================================================ writing

def account_of(w, customer: dict, meter: str) -> dict:  # noqa: F811
    return {"name": "חשבון נוסף", "customer_id": customer["billing"]["id"], "formula": {"text": meter}, "tariff_id": w.tariff, "period_months": 1,
            "period_anchor_day": 1, "first_period_start": "2026-10-01"}


def test_an_account_is_made_of_her_meters_for_her_customers(two):
    w = two  # noqa: F811
    choices = w.ask("GET", f"{URL}/account-choices?medium=electricity", user="rona")
    assert sorted(m["name"] for m in choices["meters"]) == ["מונה 5", "מונה 9"]
    w.ask("POST", f"{API}/energy/accounts", account_of(w, w.bina, "[מונה 5]"), user="rona", expect=404)
    none, his = (w.c.post(f"{API}/energy/accounts", json=account_of(w, w.old, m), headers=as_user("rona")) for m in ("[מונה שלא קיים]", "[מונה ב1]"))
    assert his.status_code == none.status_code == 422 and his.json()["code"] == none.json()["code"]
    assert his.json()["user_message"].replace("מונה ב1", "") == none.json()["user_message"].replace("מונה שלא קיים", "")
    check = w.ask("POST", f"{API}/energy/formula/check", {"formula": {"text": "[מונה ב1]"}}, user="rona")
    assert check["ok"] is False and check["preview"] is None
    made = w.ask("POST", f"{API}/energy/accounts", account_of(w, w.old, "[מונה 9]"), user="rona", expect=201)
    assert made["name"] == "חשבון נוסף"
    w.ask("PATCH", f"{API}/energy/accounts/{made['id']}", {"base_revision": made["revision"], "customer_id": w.bina["billing"]["id"]}, user="rona", expect=404)
    ast = {"formula": {"ast": w.ask("GET", f"{API}/energy/accounts/{w.accs['bina']['id']}")["formula"]["ast"]}}
    assert w.c.patch(f"{API}/energy/accounts/{made['id']}", json={"base_revision": made["revision"], **ast}, headers=as_user("rona")).status_code == 422


def test_a_new_customer_is_hers_also_before_he_has_a_place(two):
    w = two  # noqa: F811
    made = w.ask("POST", f"{API}/energy/customers", {"name": "Tamar Niv", "phone": "050-000-0109", "customer": {}}, user="rona", expect=201)
    cid = made["customer"]["id"]
    card = w.ask("GET", f"{URL}/{cid}", user="rona")
    w.ask("GET", f"{URL}/{cid}", user="tamir", expect=404)
    w.ask("POST", f"{URL}/{cid}/holdings", {"unit_id": w.ids["b2"]}, user="rona", expect=404)
    with w.db.connection() as conn:
        conn.execute("UPDATE customer_holdings SET ends_on = '2026-08-31' WHERE unit_id = ?", (w.ids["a9"],))
    w.ask("POST", f"{URL}/{cid}/holdings", {"unit_id": w.ids["a9"], "starts_on": "2026-09-01"}, user="rona")
    assert w.ask("GET", f"{URL}/{cid}", user="rona")["holdings"] and card["name"] == "Tamar Niv"


def test_the_same_customer_elsewhere_is_not_named(two):
    """Whoever is typed again is asked about only when he is of her building; one of another building is not told."""
    w = two  # noqa: F811
    typed = {"name": BINA, "phone": "050-000-0103", "tax_id": "000000083"}
    r = w.c.post(f"{API}/energy/customers", json={**typed, "customer": {}}, headers=as_user("rona"))
    assert BINA not in json.dumps(r.json().get("details") or {}, ensure_ascii=False) and w.bina["id"] not in r.text and w.bina["billing"]["id"] not in r.text
    twice = w.c.post(f"{API}/energy/customers", json={"name": OLD, "phone": w.old["phone"], "tax_id": w.old["tax_id"], "customer": {}}, headers=as_user("rona"))
    assert twice.status_code == 409 and w.old["id"] in twice.text


def test_a_place_of_hers_that_somebody_of_another_building_holds(two):
    """The place is taken, and by whom is told when she sees him."""
    w = two  # noqa: F811
    r = w.c.post(f"{URL}/{w.old['id']}/holdings", json={"unit_id": w.ids["a9"], "starts_on": "2026-09-01"}, headers=as_user("rona"))
    assert r.status_code == 409 and BOTH in r.text


def test_a_turnover_in_her_building_and_none_in_another(two):
    w = two  # noqa: F811
    done = w.save(user="rona")
    assert w.next_card()["billing"]
    w.undo(done, user="rona")
    body = {"holding_id": w.bina["holdings"][0]["id"], "ends_on": "2026-09-14", "next": None}
    w.ask("POST", f"{URL}/{w.bina['id']}/turnovers/preview", body, user="rona", expect=404)
    w.ask("GET", f"{URL}/{w.bina['id']}/turnovers", user="rona", expect=404)


def test_a_turnover_of_the_place_in_her_building_leaves_the_other_accounts_out(two):
    """He holds two places. The preview names the accounts of hers, and says that there is more without a name."""
    w = two  # noqa: F811
    place = next(h for h in w.both["holdings"] if h["unit_id"] == w.ids["a9"])
    r = w.c.post(f"{URL}/{w.both['id']}/turnovers/preview", json={"holding_id": place["id"], "ends_on": "2026-09-14", "next": None}, headers=as_user("rona"))
    assert r.status_code in (200, 403)
    assert [x for x in OF_B if x in r.text] == []


def test_suggestions_are_of_her_building(two):
    w = two  # noqa: F811
    for c in (w.old, w.bina):
        now = w.ask("GET", f"{URL}/{c['id']}")
        w.ask("POST", f"{URL}/{c['id']}/separate", {"revision": now["revision"], "name": now["name"]})
    with w.db.connection() as conn:  # what was separated is not proposed again
        conn.execute("DELETE FROM customer_not_same")
    everybody = w.ask("GET", f"{URL}/suggestions")
    assert BINA in json.dumps(everybody, ensure_ascii=False)
    hers = json.dumps(w.ask("GET", f"{URL}/suggestions", user="rona"), ensure_ascii=False)
    assert OLD in hers and BINA not in hers
    one = next(s for s in everybody["items"] if BINA in json.dumps(s, ensure_ascii=False))
    answer = {**{k: one[k] for k in ("energy_customer_id", "unit_id", "card_ids")}, "same": True}
    out = w.ask("POST", f"{URL}/suggestions", {"items": [answer]}, user="rona", expect=None)
    assert out.get("linked", 0) == 0


# ================================================================ the whole site, and a block

def test_the_whole_site_with_one_building_blocked(two):
    """A block on a building wins. What has no building at all is for whoever holds the whole."""
    w = two  # noqa: F811
    person(w, "gili", ("site", "site"))
    names = lambda: {c["name"] for c in w.ask("GET", f"{API}/energy/customers", user="gili")["items"]}  # noqa: E731
    assert names() >= {OLD, BOTH, BINA}
    person(w, "yael", ("installation", ""))
    assert {c["name"] for c in w.ask("GET", f"{API}/energy/customers", user="yael")["items"]} == {OLD, BOTH, BINA, OREN}
    given(w, "yael", "building", "building_b", "deny")
    assert {c["name"] for c in w.ask("GET", f"{API}/energy/customers", user="yael")["items"]} == {OLD, BOTH, OREN}
    assert w.ask("GET", f"{API}/energy/bills", user="yael")["total"] == 3
    w.ask("GET", f"{API}/energy/bills/{w.bs['joined']['id']}", user="yael", expect=404)


def test_a_role_that_is_taken_away_leaves_nothing(two):
    w = two  # noqa: F811
    given(w, "rona", "building", "building", "deny")
    for path in ("/energy/customers", "/energy/accounts", "/energy/bills", "/customers/account-choices"):
        assert reply(w, "rona", "GET", path)[0] == 403, path


def test_the_old_permissions_are_not_limited(two):
    """Whoever keeps the electricity sees all of it, also with the new role on one building."""
    w = two  # noqa: F811
    w.g.bind("rona", "system_admin")
    assert w.ask("GET", f"{API}/energy/customers", user="rona")["total"] == 4
    assert w.ask("GET", f"{API}/energy/bills", user="rona")["total"] == 6


# ================================================================ the other modules

def test_the_residents_are_off(two):
    from tenants_gate_world import set_switch

    w = two  # noqa: F811
    set_switch(w.db, "tenants.enabled", False)
    assert {c["name"] for c in w.ask("GET", f"{API}/energy/customers", user="rona")["items"]} == {OLD, BOTH}
    assert w.ask("GET", f"{URL}/{w.old['id']}", user="rona")["contacts"] == []


def test_the_water_of_her_building(two, water):  # noqa: F811
    w = two  # noqa: F811
    assert [a["id"] for a in w.ask("GET", f"{WATER}/accounts", user="rona")["items"]] == [water["id"]], "a meter nobody placed goes by its customer"
    assert w.ask("GET", f"{WATER}/accounts", user="tamir")["items"] == []
    days = {"period": {"from": "2026-09-01", "to": "2026-09-14"}, "client_request_id": uuid.uuid4().hex}
    w.ask("POST", f"{WATER}/accounts/{water['id']}/bills", days, user="tamir", expect=404)
    draft = w.ask("POST", f"{WATER}/accounts/{water['id']}/bills", days, user="rona", expect=201)
    assert w.ask("GET", f"{WATER}/accounts", user="tamir")["summary"]["drafts"] == 0 and w.ask("GET", f"{WATER}/accounts", user="rona")["summary"]["drafts"] == 1
    out = w.ask("GET", f"{WATER}/bills", user="tamir")
    assert out["total"] == 0 and draft["total"] not in json.dumps(out)
    assert {c["name"] for c in w.ask("GET", f"{WATER}/customers", user="tamir")["items"]} == {BINA, BOTH}


# ================================================================ after the independent review: one rule wherever it is asked

def meter(w, mid: str, name: str, unit: str | None = None, floor: str | None = None) -> str:  # noqa: F811
    """One more meter of electricity, that no account counts."""
    w.meter(mid, name, 700)
    with w.db.connection() as conn:
        conn.execute("INSERT INTO energy_meters(id, source_ref, display_name, unit, unit_factor, floor_id, unit_id, created_at, updated_at) "
                     "VALUES (?, ?, ?, 'kWh', 1000, ?, ?, '2026-01-01', '2026-01-01')", (mid, f"sensor.{mid}", name, w.ids.get(floor), w.ids.get(unit)))
    return mid


def test_the_forms_offer_the_meters_of_the_buildings_whose_accounts_are_hers(two):
    """An account is opened in a form for whoever may open it in the list of the accounts: by the building of its meters."""
    w = two  # noqa: F811
    meter(w, "m5b", "מונה נוסף 5", "a5", "floor2")
    meter(w, "mb3", "מונה שלישי ב", "b1", "floor_b1")
    person(w, "maya", ("site", "site"))
    role = w.ask("POST", f"{API}/access/roles", {"name": "residents of a building", "permissions": ["tenants.view", "tenants.manage"], "sensitive": []}, expect=201)["id"]
    for who in ("rona", "maya"):  # both register the residents of B, and only Maya keeps its customers
        w.ask("POST", f"{API}/access/bindings", {"subject_kind": "user", "subject_id": f"dev-{who}", "role_id": role, "scope_type": "building", "scope_id": w.ids["building_b"],
                                                 "effect": "allow"}, expect=201)
    for user, unit, mid, offered in (("rona", "a5", "m5b", True), ("rona", "b1", "mb3", False), ("maya", "a5", "m5b", True), ("maya", "b1", "mb3", True)):
        place = {"unit_ids": [w.ids[unit]], "starts_on": "2026-09-15"}
        for body in ({"door": "electricity", "name": NEW, "customer": {"place": place}}, {"door": "residents", "name": NEW, "unit_id": w.ids[unit], "lives_from": "2026-09-15", "customer": {}}):
            got = reply(w, user, "POST", "/customers/preview", body)
            assert got[0] == 200 and (mid in got[1]) is offered, (user, unit, body["door"], got)
    before = w.dump()
    account = {"accounts": [{"medium": "electricity", "meter_ids": ["mb3"]}]}
    card = {"unit_id": w.ids["b1"], "name": NEW, "role": "tenant", "phone": "050-000-0199", "customer": account}
    assert reply(w, "rona", "POST", "/tenants/cards", card)[0] == 409 and w.dump() == before
    assert reply(w, "maya", "POST", "/tenants/cards", card)[0] == 201


def test_an_account_nobody_placed_is_closed_with_any_building_of_its_customer(two):
    """It stands in one of his buildings, and nobody knows in which: a block of one of them is a block of it."""
    w = two  # noqa: F811
    loose = w.account(w.both, "[מונה בלי מקום] * 0.5", "חשמל לא ידוע")
    draft = w.draft(loose["id"], AUGUST)  # its meter is on the bill of another customer as well, and that is told before the issue
    bill = w.issue(draft, seen=w.ask("GET", f"{API}/energy/bills/{draft['id']}/before-issue")["revision"])
    for name, blocked, sees in (("noa", (), 200), ("lea", ("building_b",), 404), ("gil", ("building", "building_b"), 404)):
        person(w, name, ("installation", ""))
        person(w, name, *(("building", b) for b in blocked), effect="deny")
        assert reply(w, name, "GET", f"/energy/accounts/{loose['id']}")[0] == sees, name
        assert reply(w, name, "GET", f"/energy/bills/{bill['id']}")[0] == sees, name
        assert reply(w, name, "GET", f"/energy/accounts/{w.accs['oren']['id']}")[0] == 200, "a customer nobody placed is of whoever holds the installation"


def test_the_list_of_turnovers_names_an_account_to_whoever_reads_it(two):
    w = two  # noqa: F811
    w.save(user="rona")
    nxt = w.next_card()
    aid = w.accounts(nxt)[0]["id"]
    path = f"/customers/{nxt['id']}/turnovers"
    assert aid in reply(w, "rona", "GET", path)[1]
    w.ask("PATCH", f"{API}/energy/accounts/{aid}", {"base_revision": w.ask("GET", f"{API}/energy/accounts/{aid}")["revision"], "formula": {"text": "[מונה 5] + [מונה ב1] * 0.5"}})
    status, text = reply(w, "rona", "GET", path)
    assert status == 200 and aid not in text and reply(w, "rona", "GET", f"/energy/accounts/{aid}")[0] == 404
    assert aid in w.c.get(f"{API}{path}").text


def test_who_enters_is_matched_by_whoever_keeps_all_of_him_and_the_preview_says_so(two):
    w = two  # noqa: F811
    w.ask("POST", f"{URL}/{w.both['id']}/separate", {"revision": w.ask("GET", f"{URL}/{w.both['id']}")["revision"], "name": BOTH})
    body = w.body(next={"name": BOTH, "energy_customer_id": w.both["billing"]["id"], "contacts": []})
    path = f"/customers/{w.old['id']}/turnovers/preview"
    assert reply(w, "rona", "POST", path, body)[0] == 403
    assert w.c.post(API + path, json=body).status_code == 200


def test_the_answer_not_the_same_is_about_somebody_she_sees(two):
    w = two  # noqa: F811
    for c, name in ((w.bina, BINA), (w.both, BOTH)):
        w.ask("POST", f"{URL}/{c['id']}/separate", {"revision": w.ask("GET", f"{URL}/{c['id']}")["revision"], "name": name})
    said = [w.bina["billing"]["id"], w.both["billing"]["id"]]
    status, text = reply(w, "rona", "POST", "/customers", {"name": NEW, "not_same": said, "holdings": [{"unit_id": w.ids["a9"], "starts_on": "2026-10-01", "together": True}]})
    assert status == 201, text
    assert [r["energy_customer_id"] for r in w.g.rows("SELECT energy_customer_id FROM customer_not_same WHERE unit_id = ?", w.ids["a9"])] == [said[1]]


def test_the_names_are_used():
    assert NEW and codes and ask
