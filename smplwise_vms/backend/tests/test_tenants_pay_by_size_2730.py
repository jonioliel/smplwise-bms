"""TENANTS-PAY-BY-SIZE-2730 (docs/changes/TENANTS-PAY-BY-SIZE-2730.md; builds on TENANTS-PAY-2690): a payment demand picks one of three
ways to set each unit's amount - the same amount for every unit (as before), an amount per unit kind, or a rate per square metre with
the unit's area, rounded to a whole currency unit - and the management sees every unit's amount before the demand is opened.

Negative first: the new columns are additive and none of them is a payment detail; a way's fields are refused under another way; a
unit the way cannot price (no amount for its kind, no area, a rounded zero) stops the demand and nothing is stored; the preview writes
nothing and needs the right to open demands. Then the flow: each row carries its own amount, the counts and the export sum the rows,
the resident and the resident file see their own unit's amount, a monthly demand by area prices every new period with the area of that
day, the unit's area field on the structure route. Fakes only: no device, phone, network or site."""
from __future__ import annotations

import csv
import io
import json
import re
import sqlite3
from pathlib import Path

import pytest
from tenants_gate_world import API, set_switch
from test_tenants_payments_2690 import (FORBIDDEN_COLUMN_WORDS, acts, audits, charge_body, create, detail, g, my_charges,  # noqa: F401
                                        resident, row_of, set_today)

ROOT = Path(__file__).resolve().parents[3]
PKG = ROOT / "smplwise_vms" / "backend" / "smplwise"
MIGRATION = "0254_tenants_pay_by_size.sql"


# ---------------------------------------------------------------- helpers

def more_units(g) -> None:
    """A shop on floor 2 and an office on floor 3, next to the world's apartments A-5, A-6, A-9, storeroom S-1 and vacant unit 10."""
    from smplwise.services.tenants import store
    from smplwise.services.tenants.activity import SYSTEM

    with g.db.connection() as conn:
        g.ids["shop"] = store.create_unit(conn, floor_id=g.ids["floor2"], label="חנות 1", kind="shop", actor=SYSTEM)["id"]
        g.ids["office"] = store.create_unit(conn, floor_id=g.ids["floor3"], label="משרד 2", kind="office", actor=SYSTEM)["id"]


def revision_of(g, unit_id: str) -> int:
    return int(g.rows("SELECT revision FROM tenant_units WHERE id = ?", unit_id)[0]["revision"])


def set_area(g, unit_id: str, centi, expect: int = 200, user: str | None = None):
    from conftest import as_user

    r = g.c.patch(f"{API}/tenants/units/{unit_id}", json={"revision": revision_of(g, unit_id), "area_centi": centi},
                  headers=as_user(user) if user else {})
    assert r.status_code == expect, r.text
    return r.json()


def preview(g, expect: int = 200, user: str | None = None, **over) -> dict:
    from conftest import as_user

    r = g.c.post(f"{API}/tenants/charges/preview", json=charge_body(g, **over), headers=as_user(user) if user else {})
    assert r.status_code == expect, r.text
    return r.json()


def amounts(d: dict) -> dict[str, int]:
    return {r["unit_id"]: r["amount_minor"] for r in d["rows"]}


KIND = {"split": "kind", "amount_minor": None, "kind_amounts": {"apartment": 30000, "shop": 55000, "office": 42050}}


def by_area(rate: int = 1250) -> dict:
    return {"split": "area", "amount_minor": None, "area_rate_minor": rate}


# ================================================================ the schema: additive, no payment detail

def test_migration_0254_adds_columns_only_and_none_is_a_payment_detail(g):
    sql = (PKG / "migrations" / MIGRATION).read_text(encoding="utf-8")
    statements = [s.strip() for s in re.split(r";\s*\n", re.sub(r"--[^\n]*", "", sql)) if s.strip()]
    assert statements and all(re.match(r"^ALTER TABLE \w+ ADD COLUMN ", s) for s in statements), "additive only: new columns, no rewrite"
    added = {re.match(r"^ALTER TABLE (\w+) ADD COLUMN (\w+)", s).groups() for s in statements}
    assert added == {("tenant_units", "area_centi"), ("tenant_charges", "split"), ("tenant_charges", "kind_amounts_json"),
                     ("tenant_charges", "area_rate_minor"), ("tenant_charge_units", "amount_due_minor"), ("tenant_charge_units", "area_centi")}
    for _table, column in added:
        assert not any(w in column.lower() for w in FORBIDDEN_COLUMN_WORDS), column
    with g.db.connection() as conn:
        uid = g.ids["a5"]
        for bad in (0, -5, 10_000_001, 85.5, "85 m2"):  # (a digit text such as "8550" becomes an integer by the column affinity)
            with pytest.raises(sqlite3.IntegrityError):
                conn.execute("UPDATE tenant_units SET area_centi = ? WHERE id = ?", (bad, uid))


# ================================================================ one way per demand: the same amount for everyone (as before)

def test_the_same_amount_for_every_unit_is_the_default_and_unchanged(g):
    c = create(g)["charge"]
    assert (c["split"], c["kind_amounts"], c["area_rate_minor"], c["amount_minor"]) == ("same", {}, None, 25000)
    d = detail(g, c["id"])
    assert set(amounts(d).values()) == {25000} and len(d["rows"]) == 3
    assert d["counts"]["expected_minor"] == 3 * 25000
    stored = g.rows("SELECT amount_due_minor FROM tenant_charge_units WHERE charge_id = ?", c["id"])
    assert [r["amount_due_minor"] for r in stored] == [25000] * 3, "every row keeps its own amount"
    explicit = create(g, split="same")["charge"]
    assert explicit["split"] == "same"


def test_the_fields_of_another_way_are_refused(g):
    more_units(g)
    for over in ({"split": "size"}, {"split": "same", "kind_amounts": {"apartment": 100}}, {"split": "same", "area_rate_minor": 100},
                 {"split": "kind", "amount_minor": None, "kind_amounts": {"apartment": 100}, "area_rate_minor": 100},
                 {"split": "kind", "amount_minor": 25000, "kind_amounts": {"apartment": 100}},
                 {"split": "area", "amount_minor": 25000, "area_rate_minor": 100},
                 {"split": "kind", "amount_minor": None}, {"split": "kind", "amount_minor": None, "kind_amounts": {}},
                 {"split": "kind", "amount_minor": None, "kind_amounts": {"castle": 100}},
                 {"split": "kind", "amount_minor": None, "kind_amounts": {"apartment": 0}},
                 {"split": "kind", "amount_minor": None, "kind_amounts": {"apartment": 250.5}},
                 {"split": "kind", "amount_minor": None, "kind_amounts": {"apartment": True}},
                 {"split": "kind", "amount_minor": None, "kind_amounts": {"apartment": 100_000_001}},
                 {"split": "area", "amount_minor": None}, {"split": "area", "amount_minor": None, "area_rate_minor": 0},
                 {"split": "area", "amount_minor": None, "area_rate_minor": 12.5}, {"split": "area", "amount_minor": None, "area_rate_minor": -1},
                 {"split": "same", "amount_minor": None}):
        r = g.c.post(f"{API}/tenants/charges", json={**charge_body(g), **over})
        assert r.status_code == 422, (over, r.text)
    assert g.rows("SELECT id FROM tenant_charges") == []


# ================================================================ an amount per unit kind

def test_an_amount_per_unit_kind(g):
    more_units(g)
    c = create(g, **KIND)["charge"]
    assert c["split"] == "kind" and c["kind_amounts"] == KIND["kind_amounts"] and c["area_rate_minor"] is None
    assert c["amount_minor"] == 30000, "the demand's own amount is its lowest unit amount (a 'from' amount for older readers)"
    d = detail(g, c["id"])
    ids = g.ids
    assert amounts(d) == {ids["a5"]: 30000, ids["a6"]: 30000, ids["a9"]: 30000, ids["shop"]: 55000, ids["office"]: 42050}, \
        "the kinds with an amount are the audience: no storeroom, no vacant unit"
    assert d["counts"]["expected_minor"] == 3 * 30000 + 55000 + 42050
    mark_body = {"period": d["period"], "action": "exempt", "revision": row_of(d, ids["a6"])["revision"]}
    assert g.c.post(f"{API}/tenants/charges/{c['id']}/units/{ids['a6']}/mark", json=mark_body).status_code == 200
    shop = row_of(detail(g, c["id"]), ids["shop"])
    paid = {"period": d["period"], "action": "paid", "revision": shop["revision"], "means": "transfer", "reference": "אסמכתה 4410"}
    assert g.c.post(f"{API}/tenants/charges/{c['id']}/units/{ids['shop']}/mark", json=paid).status_code == 200
    counts = detail(g, c["id"])["counts"]
    assert (counts["expected_minor"], counts["collected_minor"]) == (2 * 30000 + 55000 + 42050, 55000), "the money sums each row's own amount"
    listed = g.c.get(f"{API}/tenants/charges").json()["charges"][0]
    assert listed["counts"]["collected_minor"] == 55000
    a = audits(g, "tenants.payments.create")
    assert a and json.loads(a[-1]["details_json"])["split"] == "kind"


def test_a_chosen_unit_of_a_kind_without_an_amount_stops_the_demand(g):
    more_units(g)
    body = {**KIND, "audience": {"units": [g.ids["a5"], g.ids["s1"]]}}
    r = g.c.post(f"{API}/tenants/charges", json={**charge_body(g), **body})
    assert r.status_code == 422 and r.json()["code"] == "tenants_split_units", r.text
    details = r.json()["details"]
    assert details["fields"] == ["split"] and {"field": "split", "code": "no_amount"} in details["problems"]
    assert [u["unit_id"] for u in details["units"]] == [g.ids["s1"]]
    assert g.rows("SELECT id FROM tenant_charges") == [] and g.rows("SELECT id FROM tenant_charge_units") == []
    named = create(g, **{**KIND, "kind_amounts": {**KIND["kind_amounts"], "storage": 9000}}, audience={"units": [g.ids["a5"], g.ids["s1"]]})["charge"]
    assert amounts(detail(g, named["id"])) == {g.ids["a5"]: 30000, g.ids["s1"]: 9000}
    floors = create(g, **KIND, audience={"floors": [g.ids["floor2"]], "kinds": ["shop"]})["charge"]
    assert amounts(detail(g, floors["id"])) == {g.ids["shop"]: 55000}, "kinds named in the audience narrow it"


# ================================================================ a rate per square metre, rounded to a whole currency unit

def test_a_rate_per_square_metre_rounded_to_a_whole_shekel(g):
    set_area(g, g.ids["a5"], 8550)    # 85.50 m2 x 12.50 = 1068.75 -> 1069
    set_area(g, g.ids["a6"], 6200)    # 62.00 m2 x 12.50 = 775.00 -> 775
    set_area(g, g.ids["a9"], 12037)   # 120.37 m2 x 12.50 = 1504.625 -> 1505
    c = create(g, **by_area(1250))["charge"]
    assert c["split"] == "area" and c["area_rate_minor"] == 1250 and c["kind_amounts"] == {}
    d = detail(g, c["id"])
    assert amounts(d) == {g.ids["a5"]: 106900, g.ids["a6"]: 77500, g.ids["a9"]: 150500}
    assert {r["unit_id"]: r["area_centi"] for r in d["rows"]} == {g.ids["a5"]: 8550, g.ids["a6"]: 6200, g.ids["a9"]: 12037}, \
        "each row keeps the area it was priced by"
    assert c["amount_minor"] == 77500 and d["counts"]["expected_minor"] == 106900 + 77500 + 150500
    from smplwise.services.tenants import gate_payments as gp

    assert gp.area_amount(4, 1250) == 100, "half a shekel rounds up"
    assert gp.area_amount(3, 1250) == 0
    assert gp.area_amount(10_000, 3333) == 333300, "100 m2 x 33.33 = 3333.00"


def test_a_unit_without_an_area_or_priced_at_zero_stops_the_demand(g):
    set_area(g, g.ids["a5"], 8550)
    set_area(g, g.ids["a6"], 3)        # 0.03 m2: rounds to nothing
    r = g.c.post(f"{API}/tenants/charges", json={**charge_body(g), **by_area(1250)})
    assert r.status_code == 422 and r.json()["code"] == "tenants_split_units", r.text
    units = {u["unit_id"]: u["code"] for u in r.json()["details"]["units"]}
    assert units == {g.ids["a6"]: "zero", g.ids["a9"]: "no_area"}
    assert g.rows("SELECT id FROM tenant_charges") == []


# ================================================================ the preview: every unit's amount, nothing written

def test_the_preview_shows_every_unit_and_its_amount_and_writes_nothing(g):
    more_units(g)
    p = preview(g, **KIND)
    assert (p["split"], p["currency"], p["count"], p["problems"]) == ("kind", "ILS", 5, 0)
    assert p["total_minor"] == 3 * 30000 + 55000 + 42050
    assert len(p["units"]) == 5 and all(u["problem"] is None for u in p["units"])
    assert g.rows("SELECT id FROM tenant_charges") == [] and not audits(g, "tenants.payments.create") and not acts(g, "charge.created")
    c = create(g, **KIND)["charge"]
    d = detail(g, c["id"])
    assert [(u["unit_id"], u["amount_minor"]) for u in p["units"]] == [(r["unit_id"], r["amount_minor"]) for r in d["rows"]], \
        "the preview is exactly what the demand opens, in the screen's order"


def test_the_preview_names_the_units_it_cannot_price(g):
    set_area(g, g.ids["a5"], 8550)
    p = preview(g, **by_area(1250))
    assert p["problems"] == 2 and p["count"] == 1 and p["total_minor"] == 106900
    flagged = {u["unit_id"]: (u["amount_minor"], u["problem"]) for u in p["units"] if u["problem"]}
    assert flagged == {g.ids["a6"]: (None, "no_area"), g.ids["a9"]: (None, "no_area")}
    bad = preview(g, expect=422, title="")
    assert "title" in bad["details"]["fields"], "the preview checks the form like the demand itself"


def test_the_preview_needs_the_right_to_open_demands(g):
    bid = g.ids["building"]
    kobi = g.bind("kobi", "tenants_committee", "building", bid)
    g.put_settings(buildings={bid: {"committee.payments": "committee"}})
    r = g.c.post(f"{API}/tenants/charges/preview", json=charge_body(g), headers=kobi)
    assert r.status_code == 403, "the committee sees payments but does not open demands"
    mara = g.bind("mara", "tenants_manager", "building", g.ids["building_b"])
    assert g.c.post(f"{API}/tenants/charges/preview", json=charge_body(g), headers=mara).status_code == 404
    set_switch(g.db, "tenants.enabled", False)
    assert g.c.post(f"{API}/tenants/charges/preview", json=charge_body(g)).status_code == 404


# ================================================================ the unit's area field

def test_the_unit_area_is_set_on_the_structure_route(g):
    out = set_area(g, g.ids["a5"], 8550)
    assert out["unit"]["area_centi"] == 8550
    editor = g.c.get(f"{API}/tenants/buildings/{g.ids['building']}/structure/editor").json()
    seen = {u["id"]: u.get("area_centi") for f in editor["floors"] for u in f["units"]}
    assert seen[g.ids["a5"]] == 8550 and seen[g.ids["a6"]] is None
    plain = g.c.get(f"{API}/tenants/buildings/{g.ids['building']}/structure").json()
    assert {u["id"]: u.get("area_centi") for f in plain["floors"] for u in f["units"]}[g.ids["a5"]] == 8550
    for bad in (0, -1, 10_000_001, 85.5, "8550", True):
        set_area(g, g.ids["a5"], bad, expect=422)
    changed = [a for a in acts(g, "unit.updated") if '"area_centi"' in a["detail_json"]]
    assert len(changed) == 1
    set_area(g, g.ids["a5"], None)
    assert g.rows("SELECT area_centi FROM tenant_units WHERE id = ?", g.ids["a5"])[0]["area_centi"] is None, "null clears the area"
    kobi = g.bind("kobi", "tenants_committee", "building", g.ids["building"])
    r = g.c.patch(f"{API}/tenants/units/{g.ids['a5']}", json={"revision": revision_of(g, g.ids["a5"]), "area_centi": 9000}, headers=kobi)
    assert r.status_code in (403, 404) and g.rows("SELECT area_centi FROM tenant_units WHERE id = ?", g.ids["a5"])[0]["area_centi"] is None


# ================================================================ what the resident, the export and the file see

def test_the_resident_sees_the_amount_of_their_own_unit(g):
    set_area(g, g.ids["a5"], 8550)
    set_area(g, g.ids["a6"], 6200)
    set_area(g, g.ids["a9"], 12037)
    p = resident(g)
    create(g, **by_area(1250))
    mine = my_charges(g, p)["charges"]
    assert [m["amount_minor"] for m in mine] == [106900], "Dana's apartment A-5, not the demand's lowest amount"


def test_the_export_and_the_resident_file_carry_each_unit_amount(g):
    from smplwise.rbac import Principal
    from smplwise.services.tenants import access, registry

    more_units(g)
    c = create(g, **KIND)["charge"]
    d = detail(g, c["id"])
    r = g.c.get(f"{API}/tenants/charges/{c['id']}/export?lang=en")
    lines = list(csv.reader(io.StringIO(r.content.decode("utf-8-sig"))))
    header, body = lines[0], lines[1:]
    unit_col, amount_col = header.index("unit"), header.index("amount")
    assert {b[unit_col]: b[amount_col] for b in body} == {x["unit_name"]["en"]: f"{x['amount_minor'] // 100}.{x['amount_minor'] % 100:02d}" for x in d["rows"]}
    assert "420.50" in [b[amount_col] for b in body]
    parts = {part.id: part for part in registry.file_parts()}
    dana = g.cards["דנה לוי"]["id"]
    with g.db.connection(mode="read") as conn:
        v = access.Viewer(conn, Principal("dev-joni", "joni", "joni", "dev"))
        rows, _ = parts["payments"].page(conn, v, dana, None, 10)
    assert [x["amount_minor"] for x in rows] == [30000]


# ================================================================ a monthly demand by area: each period priced on its day

def test_a_monthly_demand_by_area_prices_each_new_period_with_the_area_of_that_day(g, monkeypatch):
    for unit, area in (("a5", 8000), ("a6", 6000), ("a9", 10000)):
        set_area(g, g.ids[unit], area)
    set_today(monkeypatch, "2027-01-20")
    c = create(g, **by_area(1000), recurrence="monthly", due_date="2027-01-31", title="ועד בית לפי שטח")["charge"]
    assert amounts(detail(g, c["id"])) == {g.ids["a5"]: 80000, g.ids["a6"]: 60000, g.ids["a9"]: 100000}
    set_area(g, g.ids["a5"], 9000)
    set_area(g, g.ids["a9"], None)
    set_today(monkeypatch, "2027-02-14")
    d = detail(g, c["id"])
    assert d["period"] == "2027-02"
    assert amounts(d) == {g.ids["a5"]: 90000, g.ids["a6"]: 60000}, "the new area prices the new period; a unit with no area left is not in it"
    assert amounts(detail(g, c["id"], "2027-01"))[g.ids["a5"]] == 80000, "an opened period never changes"
