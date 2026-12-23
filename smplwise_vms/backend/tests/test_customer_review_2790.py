"""CUSTOMER-REVIEW-2790 (docs/changes/CUSTOMER-REVIEW-2790.md): a customer lets go of a place when the thing his stay stands on goes.

His billing customer is removed; his unit is removed or merged into another one; he left the building. And the name of a unit stays what it
was after a backup from before the unit types is restored. Every name and number is invented."""
from __future__ import annotations

import json
import re
import zipfile
from pathlib import Path

import pytest
from conftest import as_user
from tenants_gate_world import API, set_switch
from test_customer_corrections_2790 import kept, matched, separate  # noqa: F401 (matched: one customer of two sides that wrote him differently)
from test_customer_doors_2780 import FIRST, WATER, at, bill, g, look, meter, person, role, saved, tariff  # noqa: F401 (g: the world of the two doors)

URL, ENERGY, UNITS = f"{API}/customers", f"{API}/energy", f"{API}/tenants/units"
TODAY, YESTERDAY = "2026-12-22", "2026-12-21"
SINCE = "2025-03-01"


def ask(g, method: str, url: str, body: dict | None = None, user: str | None = None, expect: int = 200) -> dict:  # noqa: F811
    r = g.c.request(method, url, json=body, headers=as_user(user) if user else {})
    assert r.status_code == expect, f"{method} {url}: {r.status_code} {r.text}"
    return r.json() if r.content else {}


def card(g, customer: str, user: str | None = None) -> dict:  # noqa: F811
    return ask(g, "GET", f"{URL}/{customer}", user=user)


def listed(g, user: str | None = None) -> dict[str, dict]:  # noqa: F811
    return {r["name"]: r for r in ask(g, "GET", f"{URL}/overview", user=user)["items"]}


def of_unit(g, unit: str) -> dict:  # noqa: F811
    return ask(g, "GET", f"{URL}/units/{g.ids[unit]}")


def days(g, customer: str) -> list[tuple]:  # noqa: F811
    """(the unit, the first and the last day) of every stay, the older first."""
    return sorted(((h["label"], h["starts_on"], h["ends_on"]) for h in card(g, customer)["holdings"]), key=lambda d: (d[2] is None, d[2] or "", d[0]))


# ================================================================ the billing customer is removed

def remove(g, billing: str, url: str = f"{ENERGY}/customers", expect: int = 204) -> dict:  # noqa: F811
    now = ask(g, "GET", f"{url}/{billing}")
    return ask(g, "DELETE", f"{url}/{billing}?base_revision={now['revision']}", expect=expect)


@pytest.mark.parametrize("url", [f"{ENERGY}/customers", WATER])
def test_whoever_is_removed_leaves_the_list_and_the_unit(g, url):  # noqa: F811
    made = bill(g, "Ofek Studio", place=at(g, "a6", starts_on=SINCE))
    own = made["customer"]["id"]
    remove(g, made["id"], url)
    assert "Ofek Studio" not in listed(g) and "Ofek Studio" not in [c["name"] for c in ask(g, "GET", URL)["items"]]
    here = of_unit(g, "a6")
    assert here["customer"] is None and here["before"] == {"id": own, "name": "Ofek Studio", "starts_on": SINCE, "ends_on": YESTERDAY}
    assert card(g, own)["billing"] == {"id": made["id"], "customer_number": made["customer_number"], "closed": True}, "his old card still opens"


def test_whoever_comes_after_a_removed_customer_is_not_tied_to_him(g):  # noqa: F811
    for unit in ("a6", "a7"):
        remove(g, bill(g, "Ofek Studio", place=at(g, unit, starts_on=SINCE))["id"])
    noam = person(g, "a6", "Noam Tal")["customer"]
    assert (noam["did"], noam["name"]) == ("created", "Noam Tal")
    assert look(g, "electricity", name="Ofek Studio", customer={"place": at(g, "a7")})["same"] == []
    again = bill(g, "Ofek Studio", place=at(g, "a7", starts_on=TODAY))
    assert again["customer"]["did"] == "created" and of_unit(g, "a7")["customer"]["name"] == "Ofek Studio"
    assert ask(g, "POST", URL, {"name": "Ofek Studio", "holdings": [{"unit_id": g.ids["a8"], "starts_on": TODAY}]}, expect=409)["details"]["same"][0]["id"] == again["customer"]["id"]


@pytest.mark.parametrize("starts_on", [TODAY, FIRST])
def test_a_stay_that_did_not_begin_before_the_removal_is_no_stay(g, starts_on):  # noqa: F811
    made = bill(g, "Ofek Studio", place=at(g, "a6", starts_on=starts_on))
    remove(g, made["id"])
    assert days(g, made["customer"]["id"]) == [] and of_unit(g, "a6")["before"] is None
    assert bill(g, "Inbar Print", place=at(g, "a6", starts_on=starts_on))["customer"]["did"] == "created"


def test_a_stay_that_was_over_keeps_its_days(g):  # noqa: F811
    own = bill(g, "Ofek Studio", place=at(g, "a6", starts_on=SINCE))
    now = card(g, own["customer"]["id"])
    ask(g, "PATCH", f"{URL}/{now['id']}/holdings/{now['holdings'][0]['id']}", {"revision": now["revision"], "ends_on": "2026-05-31"})
    remove(g, own["id"])
    assert days(g, now["id"]) == [("6", SINCE, "2026-05-31")]


def test_a_customer_with_an_account_is_not_removed_and_keeps_the_unit(g):  # noqa: F811
    made = bill(g, "Ofek Studio", place=at(g, "a7", starts_on=SINCE), accounts=[{"medium": "electricity", "meter_ids": [meter(g, "Office 7", "a7")], "tariff_id": tariff(g)}])
    base = card(g, made["customer"]["id"])
    assert remove(g, made["id"], expect=409)["code"] == "customer_has_accounts"
    assert card(g, made["customer"]["id"]) == base


@pytest.fixture()
def niv(g):  # noqa: F811
    """Tamar lives in A-6 and got a number of the electricity, which was removed."""
    made = bill(g, "Tamar Niv", details={"phone": "050-555-0183", "email": "t@niv.example", "tax_id": "000000067", "address": "4 Example St"},
                place=at(g, "a6", starts_on=SINCE), contact={})
    remove(g, made["id"])
    return made


def test_a_removed_customer_whose_people_live_there_stays_theirs(g, niv):  # noqa: F811
    row = listed(g)["Tamar Niv"]
    assert [p["label"] for p in row["places"]] == ["6"] and of_unit(g, "a6")["customer"]["name"] == "Tamar Niv"
    now = card(g, niv["customer"]["id"])
    assert (now["phone"], now["email"], now["tax_id"], now["address"]) == ("050-555-0183", "t@niv.example", "", ""), "the residents' side keeps the telephone and the mail"
    assert person(g, "a6", "Gil Niv")["customer"]["did"] == "joined"


def test_whoever_stayed_gets_the_same_number_again(g, niv):  # noqa: F811
    own = niv["customer"]["id"]
    asked = bill(g, "Tamar Niv", place=at(g, "a6"), expect=409)
    assert asked["code"] == "customer_same" and [(s["id"], s["can_link"]) for s in asked["details"]["same"]] == [(own, True)]
    again = bill(g, "Tamar Niv", place=at(g, "a6"), same_as=own, details={"tax_id": "000000067"},
                 accounts=[{"medium": "electricity", "meter_ids": [meter(g, "Flat 6", "a6")], "tariff_id": tariff(g)}])
    assert (again["id"], again["customer_number"], again["customer"]["id"]) == (niv["id"], niv["customer_number"], own)
    now = card(g, own)
    assert now["billing"]["closed"] is False and (now["phone"], now["tax_id"]) == ("050-555-0183", "000000067")
    assert days(g, own) == [("6", SINCE, None)] and len(g.rows("SELECT id FROM energy_customers WHERE name = 'Tamar Niv'")) == 1


def test_a_removed_number_leaves_no_copy_of_what_was_erased(g, matched):  # noqa: F811
    """The match kept what the residents had written: of it only what that side still keeps is left, the telephone and the mail."""
    remove(g, matched.billing)
    assert "000000067" not in kept(g, matched.id) and "t@niv.example" in kept(g, matched.id)
    now = card(g, matched.id)
    assert (now["phone"], now["email"], now["tax_id"]) == ("050-555-0183", "bills@niv.example", "")
    got = ask(g, "POST", f"{URL}/{matched.id}/billing", {"revision": now["revision"]})
    assert (got["phone"], got["email"], got["tax_id"]) == ("050-555-0183", "bills@niv.example", "")
    out = separate(g, customer=matched.id, name="Tamar Niv")["customer"]
    assert (out["phone"], out["email"], out["tax_id"]) == ("050-555-0183", "t@niv.example", "")


def test_whoever_is_gone_leaves_nothing_behind_the_match(g, matched):  # noqa: F811
    [k] = card(g, matched.id)["contacts"]
    ask(g, "DELETE", f"{URL}/{matched.id}/contacts/{k['card_id']}")
    remove(g, matched.billing)
    assert kept(g, matched.id) == "None"


def test_from_a_removed_number_there_is_nothing_to_separate(g, matched):  # noqa: F811
    assert card(g, matched.id)["may"]["separate"] is True
    remove(g, matched.billing)
    assert card(g, matched.id)["may"]["separate"] is False
    assert separate(g, customer=matched.id, name="Tamar Niv", expect=409)["code"] == "customer_nothing_to_separate"
    assert card(g, matched.id)["email"] == "bills@niv.example"


def test_the_same_number_again_from_his_card(g, niv):  # noqa: F811
    now = card(g, niv["customer"]["id"])
    role(g, "vera", ["energy.view", "tenants.view"])
    ask(g, "POST", f"{URL}/{now['id']}/billing", {"revision": now["revision"]}, "vera", 403)
    ask(g, "POST", f"{URL}/{now['id']}/billing", {"revision": now["revision"] + 1}, expect=409)
    got = ask(g, "POST", f"{URL}/{now['id']}/billing", {"revision": now["revision"]})
    assert got["billing"] == {"id": niv["id"], "customer_number": niv["customer_number"], "closed": False}
    assert ask(g, "POST", f"{URL}/{now['id']}/billing", {"revision": got["revision"]}, expect=409)["code"] == "customer_has_billing"
    assert ask(g, "GET", f"{ENERGY}/customers/{niv['id']}")["phone"] == "050-555-0183"


def test_without_the_residents_nobody_else_keeps_him(g):  # noqa: F811
    made = bill(g, "Tamar Niv", place=at(g, "a6", starts_on=SINCE), contact={})
    set_switch(g.db, "tenants.enabled", False)
    remove(g, made["id"])
    assert "Tamar Niv" not in listed(g)
    set_switch(g.db, "tenants.enabled", True)
    assert days(g, made["customer"]["id"]) == [("6", SINCE, YESTERDAY)]


# ================================================================ two units become one

def revision(g, unit: str) -> int:  # noqa: F811
    return g.rows("SELECT revision FROM tenant_units WHERE id = ?", g.ids[unit])[0]["revision"]


def merge(g, unit: str, into: str, user: str | None = None, expect: int = 200) -> dict:  # noqa: F811
    return ask(g, "POST", f"{UNITS}/{g.ids[unit]}/merge", {"revision": revision(g, unit), "into": g.ids[into], "into_revision": revision(g, into)}, user, expect)


def drop(g, unit: str, user: str | None = None, expect: int = 200, **query) -> dict:  # noqa: F811
    more = "".join(f"&{k}={v}" for k, v in query.items())
    return ask(g, "DELETE", f"{UNITS}/{g.ids[unit]}?revision={revision(g, unit)}{more}", user=user, expect=expect)


def test_the_customer_goes_on_in_the_unit_that_stays(g):  # noqa: F811
    own = bill(g, "Ofek Studio", place=at(g, "a7", starts_on=SINCE))["customer"]["id"]
    merge(g, "a7", "a6")
    assert of_unit(g, "a6")["customer"]["name"] == "Ofek Studio"
    assert days(g, own) == [("7", SINCE, YESTERDAY), ("6", TODAY, None)], "until yesterday he held the unit that is no more"
    assert [p["label"] for p in listed(g)["Ofek Studio"]["places"]] == ["6"]
    assert person(g, "a6", "Noam Tal")["customer"]["name"] == "Ofek Studio"


def test_a_stay_that_begins_later_goes_over_whole(g):  # noqa: F811
    own = bill(g, "Ofek Studio", place=at(g, "a7", starts_on=FIRST))["customer"]["id"]
    merge(g, "a7", "a6")
    assert days(g, own) == [("6", FIRST, None)]


def test_a_customer_of_both_units_holds_the_one_that_stays(g):  # noqa: F811
    own = bill(g, "Ofek Studio", place=at(g, "a6", "a7", starts_on=SINCE))["customer"]["id"]
    merge(g, "a7", "a6")
    assert days(g, own) == [("7", SINCE, YESTERDAY), ("6", SINCE, None)]


def test_whoever_was_there_before_stays_where_he_was(g):  # noqa: F811
    """The former customer of each unit is not mixed with the other's: what belonged to a unit on a day belongs to whoever held it then."""
    ids = {}
    for name, unit in (("Ofek Studio", "a6"), ("Inbar Print", "a7")):
        ids[name] = ask(g, "POST", URL, {"name": name, "holdings": [{"unit_id": g.ids[unit], "starts_on": SINCE, "ends_on": "2026-05-31"}]}, expect=201)["id"]
    now = bill(g, "Tamar Niv", place=at(g, "a7", starts_on="2026-06-01"))["customer"]["id"]
    merge(g, "a7", "a6")
    assert days(g, ids["Ofek Studio"]) == [("6", SINCE, "2026-05-31")] and days(g, ids["Inbar Print"]) == [("7", SINCE, "2026-05-31")]
    assert days(g, now) == [("7", "2026-06-01", YESTERDAY), ("6", TODAY, None)]


def test_two_units_of_two_customers_are_not_merged(g):  # noqa: F811
    bill(g, "Ofek Studio", place=at(g, "a6", starts_on=SINCE))
    inbar = bill(g, "Inbar Print", place=at(g, "a7", starts_on=SINCE))["customer"]["id"]
    base = saved(g), g.rows("SELECT * FROM customer_holdings"), g.rows("SELECT * FROM tenant_units")
    r = merge(g, "a7", "a6", expect=409)
    assert r["code"] == "tenants_merge_customers" and "Ofek Studio" in r["user_message"] and "Inbar Print" in r["user_message"]
    assert (saved(g), g.rows("SELECT * FROM customer_holdings"), g.rows("SELECT * FROM tenant_units")) == base
    now = card(g, inbar)
    ask(g, "PATCH", f"{URL}/{inbar}/holdings/{now['holdings'][0]['id']}", {"revision": now["revision"], "ends_on": YESTERDAY})
    merge(g, "a7", "a6")
    assert of_unit(g, "a6")["customer"]["name"] == "Ofek Studio"


def test_a_customer_of_the_whole_floor_stays_as_he_is(g):  # noqa: F811
    own = bill(g, "Ofek Studio", place=at(g, floor="floor2", starts_on=SINCE))["customer"]["id"]
    base = card(g, own)
    merge(g, "a7", "a6")
    assert card(g, own) == base and of_unit(g, "a6")["customer"]["name"] == "Ofek Studio"


def test_a_part_of_a_whole_floor_that_joins_another_floor_stays_his(g):  # noqa: F811
    own = bill(g, "Ofek Studio", place=at(g, floor="floor2", starts_on=SINCE))["customer"]["id"]
    merge(g, "a7", "a10")
    assert of_unit(g, "a10")["customer"]["name"] == "Ofek Studio" and of_unit(g, "a6")["customer"]["name"] == "Ofek Studio"
    assert [(h["unit_id"], h["floor_id"], h["starts_on"], h["ends_on"]) for h in card(g, own)["holdings"]] == [
        (None, g.ids["floor2"], SINCE, None), (g.ids["a10"], None, TODAY, None)]


# ================================================================ a unit is removed

def test_a_unit_with_a_customer_is_removed_only_after_a_yes_that_names_him(g):  # noqa: F811
    own = bill(g, "Ofek Studio", place=at(g, "a7", starts_on=SINCE))["customer"]["id"]
    base = card(g, own), g.rows("SELECT * FROM tenant_units")
    r = drop(g, "a7", expect=409)
    assert r["code"] == "tenants_unit_held" and r["details"]["customers"] == ["Ofek Studio"] and "Ofek Studio" in r["user_message"]
    assert (card(g, own), g.rows("SELECT * FROM tenant_units")) == base
    drop(g, "a7", customer_leaves="true")
    assert days(g, own) == [("7", SINCE, YESTERDAY)] and listed(g)["Ofek Studio"]["places"] == []
    ask(g, "GET", f"{URL}/units/{g.ids['a7']}", expect=404)


def test_a_unit_whose_residents_move_asks_about_the_customer_too(g):  # noqa: F811
    own = bill(g, "Tamar Niv", place=at(g, "a6", starts_on=SINCE), contact={})["customer"]["id"]
    assert drop(g, "a6", expect=409)["code"] == "tenants_unit_has_cards", "his people first"
    assert drop(g, "a6", expect=409, move_to=g.ids["a7"])["code"] == "tenants_unit_held"
    assert g.rows("SELECT unit_id FROM tenant_cards WHERE name = 'Tamar Niv'") == [{"unit_id": g.ids["a6"]}]
    assert drop(g, "a6", move_to=g.ids["a7"], customer_leaves="true")["moved"] == 1
    assert days(g, own) == [("6", SINCE, YESTERDAY)]


def test_a_unit_that_was_left_is_removed_without_a_question(g):  # noqa: F811
    ask(g, "POST", URL, {"name": "Ofek Studio", "holdings": [{"unit_id": g.ids["a7"], "starts_on": SINCE, "ends_on": YESTERDAY}]}, expect=201)
    assert drop(g, "a7")["ok"] is True


def test_with_a_meter_the_last_day_is_the_turnovers(g):  # noqa: F811
    """A yes does not end a stay whose usage is still counted: that asks for the last reading, as on his card."""
    own = bill(g, "Ofek Studio", place=at(g, "a7", starts_on=SINCE), accounts=[{"medium": "electricity", "meter_ids": [meter(g, "Office 7", "a7")], "tariff_id": tariff(g)}])["customer"]["id"]
    base = card(g, own)
    for query in ({}, {"customer_leaves": "true"}):
        r = drop(g, "a7", expect=409, **query)
        assert r["code"] == "customer_turnover_needed" and r["details"]["customer_id"] == own
    assert card(g, own) == base and g.rows("SELECT 1 FROM tenant_units WHERE id = ? AND deleted_at IS NULL", g.ids["a7"])


def test_whoever_keeps_the_structure_alone_does_not_move_or_end_a_customer(g):  # noqa: F811
    own = bill(g, "Ofek Studio", place=at(g, "a7", starts_on=SINCE))["customer"]["id"]
    role(g, "vera", ["tenants.view", "tenants.structure"], scope=("building", g.ids["building"]))
    base = card(g, own)
    merge(g, "a7", "a6", "vera", 403)
    drop(g, "a7", "vera", 403, customer_leaves="true")
    assert card(g, own) == base
    merge(g, "a8", "a6", "vera")


def test_the_wizard_leaves_a_unit_with_a_customer(g):  # noqa: F811
    bill(g, "Ofek Studio", place=at(g, "a8", starts_on=SINCE))
    url = f"{API}/tenants/buildings/{g.ids['building']}/structure/wizard"
    body = {"per_floor": 1, "numbering": "keep"}
    dry = ask(g, "POST", url, {**body, "apply": False})
    done = {u["label"]: u["action"] for f in dry["floors"] for u in f["units"] if u["id"] in (g.ids["a6"], g.ids["a7"], g.ids["a8"])}
    assert done == {"6": "remove", "7": "remove", "8": "blocked"}
    ask(g, "POST", url, {**body, "apply": True, "revision": dry["revision"], "plan": dry["plan"]})
    assert of_unit(g, "a8")["customer"]["name"] == "Ofek Studio"


@pytest.mark.parametrize("way", ["remove", "wizard", "merge", "merge of two"])
def test_while_the_customers_are_off_nobody_is_asked_and_nobody_stays_behind(g, way):  # noqa: F811
    own = bill(g, "Ofek Studio", place=at(g, "a7", starts_on=SINCE))["customer"]["id"]
    if way == "merge of two":
        bill(g, "Inbar Print", place=at(g, "a6", starts_on=SINCE))
    set_switch(g.db, "customers.enabled", False)
    if way == "remove":
        drop(g, "a7")
    elif way == "wizard":
        url = f"{API}/tenants/buildings/{g.ids['building']}/structure/wizard"
        dry = ask(g, "POST", url, {"per_floor": 1, "numbering": "keep", "apply": False})
        ask(g, "POST", url, {"per_floor": 1, "numbering": "keep", "apply": True, "revision": dry["revision"], "plan": dry["plan"]})
    else:
        merge(g, "a7", "a6")
    set_switch(g.db, "customers.enabled", True)
    assert days(g, own) == [("7", SINCE, YESTERDAY), *([("6", TODAY, None)] if way == "merge" else [])]


# ================================================================ an account from a day in the past

@pytest.mark.parametrize("starts_on, over", [("2026-09-10", {"from": "2026-09-10", "to": "2026-11-30"}), ("2026-12-05", None), (FIRST, None), (None, None)])
def test_the_form_says_which_days_no_automatic_run_will_bill(g, starts_on, over):  # noqa: F811
    """The same days that the account itself then waits for."""
    from smplwise.services import customer_turnover as turnover
    from smplwise.services import energy_billing as eb

    mid, low = meter(g, "Office 7", "a7"), tariff(g)
    place = at(g, "a7", starts_on=starts_on)
    [offer] = look(g, "electricity", name="Ofek Studio", customer={"place": place})["accounts"]
    assert offer["by_hand"] == over
    bill(g, "Ofek Studio", place=place, accounts=[{"medium": "electricity", "meter_ids": [mid], "tariff_id": low}])
    with g.db.connection(mode="read") as conn:
        waits = turnover._by_hand(conn, eb.KIND, conn.execute("SELECT * FROM energy_accounts").fetchone())
    assert (waits and {k: waits[k] for k in ("from", "to")}) == over


# ================================================================ whose managers keep his details

def test_the_details_are_kept_where_he_holds_a_place(g):  # noqa: F811
    """The building he left keeps his name and the days he was there."""
    own = ask(g, "POST", URL, {"name": "Tamar Niv", "phone": "050-555-0183", "holdings": [
        {"unit_id": g.ids["a6"], "starts_on": SINCE, "ends_on": "2026-05-31"}, {"unit_id": g.ids["b1"], "starts_on": "2026-06-01"}]}, expect=201)["id"]
    g.bind("alona", "tenants_manager", "building", g.ids["building"])
    g.bind("nira", "tenants_manager", "building", g.ids["building_b"])
    was, now = card(g, own, "alona"), card(g, own, "nira")
    assert "phone" not in was and was["may"]["details"] == [] and was["name"] == "Tamar Niv" and [h["label"] for h in was["holdings"]] == ["6"]
    assert now["phone"] == "050-555-0183" and "phone" in now["may"]["details"]
    ask(g, "PATCH", f"{URL}/{own}", {"revision": was["revision"], "phone": "050-555-0100"}, "alona", 403)
    assert ask(g, "PATCH", f"{URL}/{own}", {"revision": now["revision"], "phone": "050-555-0199"}, "nira")["phone"] == "050-555-0199"


def test_after_he_left_everything_the_last_building_keeps_them(g):  # noqa: F811
    own = ask(g, "POST", URL, {"name": "Tamar Niv", "phone": "050-555-0183", "holdings": [
        {"unit_id": g.ids["b1"], "starts_on": SINCE, "ends_on": "2026-05-31"}, {"unit_id": g.ids["a6"], "starts_on": "2026-06-01", "ends_on": YESTERDAY}]}, expect=201)["id"]
    g.bind("alona", "tenants_manager", "building", g.ids["building"])
    g.bind("nira", "tenants_manager", "building", g.ids["building_b"])
    assert "phone" not in card(g, own, "nira") and card(g, own, "alona")["phone"] == "050-555-0183"


# ================================================================ a backup from before the unit types

def archive(g, older: bool) -> Path:  # noqa: F811
    """A backup of what there is now; `older`: as a version that did not know the types wrote it."""
    from smplwise.services import backup

    with g.db.connection() as conn:
        made = backup.backups_dir(g.settings) / backup.create(g.settings, conn)["name"]
    if not older:
        return made
    path = made.with_name("older.zip")
    with zipfile.ZipFile(made) as src, zipfile.ZipFile(path, "w") as dst:
        for n in src.namelist():
            if n in ("data/tenant_unit_types.json", "data/tenant_unit_type_defaults.json"):
                continue
            text = src.read(n)
            if n == "data/tenant_units.json":
                text = json.dumps([{k: v for k, v in r.items() if k != "type_key"} for r in json.loads(text)]).encode()
            if n == "manifest.json":
                text = json.dumps({**json.loads(text), "schema_version": 262}).encode()
            dst.writestr(n, text)
    return path


def restore(g, path: Path, mode: str = "replace") -> None:  # noqa: F811
    from smplwise.services import backup

    with g.db.connection() as conn:
        backup.restore(g.settings, conn, path, mode=mode)


def named(g) -> dict[str, str]:  # noqa: F811
    from smplwise.services.tenants import unit_types

    with g.db.connection(mode="read") as conn:
        types = unit_types.names(conn)
        return {r["label"]: types.of(dict(r))["he"] for r in conn.execute("SELECT * FROM tenant_units WHERE deleted_at IS NULL ORDER BY rowid").fetchall()}


@pytest.fixture()
def shops(g):  # noqa: F811
    """A commercial building as migration 0264 leaves it: "unit 6", and A-10 is called an apartment, because somebody chose it."""
    g.put_settings(buildings={g.ids["building"]: {"site.kind": "commercial"}})
    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_units SET type_key = 'unit' WHERE kind = 'apartment' AND id IN (?, ?, ?)", (g.ids["a5"], g.ids["a6"], g.ids["a9"]))
    return g


def test_an_older_backup_keeps_the_word_of_a_commercial_building(shops):
    before = named(shops)
    restore(shops, archive(shops, older=True))
    after = named(shops)
    assert before["6"].startswith("יחידה") and after == {**before, "10": after["6"].replace("6", "10")}, "in the version of the backup they were all units"
    assert after["1"] == before["1"] and after["7"] == before["7"], "another building, and another kind"


def test_a_backup_that_knows_the_types_is_taken_as_it_is(shops):
    before = named(shops)
    restore(shops, archive(shops, older=False))
    assert named(shops) == before and before["10"].startswith("דירה")


def test_only_the_units_an_older_backup_brings_are_named_again(shops):
    """Added to what there is: a unit that stayed keeps the type somebody chose, one that comes from the backup is what it was."""
    path = archive(shops, older=True)
    with shops.db.connection() as conn:
        conn.execute("DELETE FROM tenant_units WHERE id = ?", (shops.ids["a6"],))
    restore(shops, path, "merge")
    assert (named(shops)["10"][:4], named(shops)["6"][:5]) == ("דירה", "יחידה")


def test_the_restore_says_what_the_migration_said():
    from smplwise.services.tenants import unit_types

    text = (Path(unit_types.__file__).resolve().parents[2] / "migrations" / "0264_tenants_unit_types.sql").read_text(encoding="utf-8")
    said = re.search(r"^UPDATE tenant_units SET type_key = 'unit' WHERE (.*?);", text, re.S | re.M)
    assert said and " ".join(said[1].split()) == " ".join(unit_types.WAS_A_UNIT.split())
