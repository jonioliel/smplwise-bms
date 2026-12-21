"""TENANTS-IMPORT-AREA-COLUMN-2730 (docs/changes/TENANTS-IMPORT-AREA-COLUMN-2730.md): the resident import takes an optional area column
(square metres, one decimal at most). The value is the unit's area, the one a payment demand by area prices the unit by
(TENANTS-PAY-BY-SIZE-2730).

Negative first: a value that is not a positive number, has more than one decimal or is above the cap is an error of that row only (the
rest of the file imports); a second row of one apartment with another area is a conflict; an empty cell changes nothing; a caller
without the structure right cannot apply an area. Then: a new apartment is created with its area, an existing one gets it (one
`unit.updated` line), the same value is no change, the header names are read in Hebrew and English, and a demand by area prices the
imported area. Fakes only: no device, phone or network."""
from __future__ import annotations

import pytest
from conftest import as_user  # noqa: F401 - the fixtures of the gate world come with it
from tenants_gate_world import API

import test_tenants_multi_unit_2700 as mu
from test_tenants_multi_unit_2700 import g  # noqa: F401 - the world of the multi-unit rows

HEAD = "קומה,דירה,שם,שטח"


def _preview(g, lines: list[str], head: str = HEAD, expect: int = 200) -> dict:
    data = "\r\n".join([head, *lines]).encode("utf-8")
    r = g.c.post(f"{API}/tenants/import/preview", params={"building_id": g.ids["building"]}, content=data,
                 headers={"Content-Type": "application/octet-stream"})
    assert r.status_code == expect, r.text
    return r.json()


def _apply(g, plan_id: str, expect: int = 200, user: str | None = None):
    r = g.c.post(f"{API}/tenants/import/apply", json={"plan_id": plan_id}, headers=as_user(user) if user else {})
    assert r.status_code == expect, r.text
    return r


def _row(p: dict, unit: str) -> dict:
    return next(r for r in p["rows"] if r["unit"] == unit)


def _set(g, label: str, centi: int) -> None:
    from test_tenants_pay_by_size_2730 import set_area

    set_area(g, g.rows("SELECT id FROM tenant_units WHERE label = ?", label)[0]["id"], centi)


def _areas(g) -> dict[str, int | None]:
    return {r["label"]: r["area_centi"] for r in g.rows("SELECT label, area_centi FROM tenant_units")}


# ---------------------------------------------------------------- negative first

@pytest.mark.parametrize("cell", ["abc", "0", "0.0", "-5", "85.55", "85.5.1", "100000.1", "1e3", "12 m", "1,000", "٨٥"])
def test_a_bad_area_is_an_error_of_that_row_and_the_rest_of_the_file_imports(g, cell):
    lv = mu._level(g, "floor2")
    p = _preview(g, [f'{lv},20,,"{cell}"', f"{lv},21,,40.5"])
    assert _row(p, "20")["errors"] == ["area_invalid"] and _row(p, "21")["errors"] == []
    _apply(g, p["plan_id"])
    areas = _areas(g)
    assert "20" not in areas and areas["21"] == 4050, "the refused row wrote nothing, the good row did"


def test_a_bad_area_on_an_existing_apartment_leaves_its_area(g):
    lv = mu._level(g, "floor2")
    _set(g, "6", 7000)
    p = _preview(g, [f"{lv},6,,x"])
    assert _row(p, "6")["errors"] == ["area_invalid"] and p["totals"]["errors"] == 1
    assert _areas(g)["6"] == 7000


def test_two_rows_of_one_apartment_with_another_area_conflict_and_the_same_area_does_not(g):
    lv = mu._level(g, "floor2")
    p = _preview(g, [f"{lv},20,דנה חדשה,80", f"{lv},20,רון חדש,90", f"{lv},21,גל חדש,60", f"{lv},21,נועה חדשה,60.0"])
    assert _row(p, "20")["errors"] == [] and p["rows"][1]["errors"] == ["area_conflict"]
    assert p["rows"][2]["errors"] == [] and p["rows"][3]["errors"] == []
    _apply(g, p["plan_id"])
    assert _areas(g)["20"] == 8000 and _areas(g)["21"] == 6000


def test_an_empty_cell_changes_nothing(g):
    lv = mu._level(g, "floor2")
    _set(g, "6", 7000)
    p = _preview(g, [f"{lv},6,,", f"{lv},22,,"])
    assert _row(p, "6")["action"] == "unchanged" and p["totals"].get("areas", 0) == 0
    _apply(g, p["plan_id"])
    assert _areas(g)["6"] == 7000 and _areas(g)["22"] is None


def test_an_area_needs_the_structure_right_even_for_an_existing_unit(g):
    lv = mu._level(g, "floor2")
    p = _preview(g, [f"{lv},6,,55"])
    assert p["needs"]["structure"] is True and p["needs"]["manage"] is False
    g.bind("kobi", "tenants_committee", "building", g.ids["building"])  # the committee never edits the structure
    r = g.c.post(f"{API}/tenants/import/preview", params={"building_id": g.ids["building"]}, content=f"{HEAD}\r\n{lv},6,,55".encode("utf-8"),
                 headers={**as_user("kobi"), "Content-Type": "application/octet-stream"})
    assert r.status_code in (200, 403), r.text
    if r.status_code == 200 and r.json().get("plan_id"):
        assert r.json()["can_apply"] is False
        g.c.post(f"{API}/tenants/import/apply", json={"plan_id": r.json()["plan_id"]}, headers=as_user("kobi"))
    assert _areas(g)["6"] is None, "the committee's import wrote no area"


# ---------------------------------------------------------------- the positive cases

def test_a_new_apartment_is_created_with_its_area(g):
    lv = mu._level(g, "floor2")
    p = _preview(g, [f"{lv},20,דנה חדשה,85.5", f"{lv},21,,100", f'{lv},22,,"62,5"', f"{lv},23,,0.1", f"{lv},24,,100000"])
    assert all(not r["errors"] for r in p["rows"]), p["rows"]
    assert p["totals"]["units_new"] == 5 and p["totals"]["areas"] == 5
    assert all("area" in r["sets"] for r in p["rows"])
    _apply(g, p["plan_id"])
    assert {k: v for k, v in _areas(g).items() if k in {"20", "21", "22", "23", "24"}} == {
        "20": 8550, "21": 10000, "22": 6250, "23": 10, "24": 10_000_000}


def test_an_existing_apartment_gets_the_area_with_one_activity_line(g):
    lv = mu._level(g, "floor2")
    before = g.rows("SELECT revision FROM tenant_units WHERE label = '6'")[0]["revision"]
    p = _preview(g, [f"{lv},6,,73.5"])
    row = _row(p, "6")
    assert row["errors"] == [] and row["action"] == "update" and row["creates"] == [] and row["sets"] == ["area"]
    assert p["totals"]["areas"] == 1 and p["totals"]["units_new"] == 0
    _apply(g, p["plan_id"])
    assert _areas(g)["6"] == 7350
    assert g.rows("SELECT revision FROM tenant_units WHERE label = '6'")[0]["revision"] == before + 1
    assert len(mu.acts(g, "unit.updated")) == 1


def test_the_same_area_is_no_change_and_a_new_value_replaces_the_old(g):
    lv = mu._level(g, "floor2")
    _set(g, "6", 7350)
    p = _preview(g, [f"{lv},6,,73.5"])
    assert _row(p, "6")["action"] == "unchanged" and p["totals"].get("areas", 0) == 0
    p = _preview(g, [f"{lv},6,,80"])
    assert _row(p, "6")["action"] == "update"
    _apply(g, p["plan_id"])
    assert _areas(g)["6"] == 8000


def test_an_area_beside_a_card_and_a_later_row_of_a_new_apartment_gives_the_area_to_the_apartment(g):
    lv = mu._level(g, "floor2")
    p = _preview(g, [f"{lv},20,דנה חדשה,", f"{lv},20,רון חדש,66"])
    assert all(not r["errors"] for r in p["rows"]), p["rows"]
    _apply(g, p["plan_id"])
    assert _areas(g)["20"] == 6600
    assert g.rows("SELECT COUNT(*) AS n FROM tenant_cards WHERE name IN ('דנה חדשה', 'רון חדש')")[0]["n"] == 2


@pytest.mark.parametrize("header", ["שטח", 'שטח במ"ר', "שטח (מ״ר)", 'מ"ר', "area", "Area (m2)", "sqm", "Size"])
def test_the_header_names_are_read_in_hebrew_and_english(g, header):
    lv = mu._level(g, "floor2")
    p = _preview(g, [f"{lv},20,,50"], head=f"קומה,דירה,שם,{header}" if "," not in header else f'קומה,דירה,שם,"{header}"')
    assert [c["field"] for c in p["columns"]] == ["floor", "unit", "name", "area"]


def test_the_area_column_twice_is_a_header_error(g):
    p = _preview(g, [], head="קומה,דירה,שטח,area", expect=422)
    assert p["code"] == "tenants_import_header"


def test_a_file_without_the_column_reads_as_before(g):
    lv = mu._level(g, "floor2")
    p = _preview(g, [f"{lv},20,דנה חדשה"], head="קומה,דירה,שם")
    assert p["totals"].get("areas", 0) == 0 and _row(p, "20")["sets"] == []


def test_an_imported_area_prices_a_demand_by_area(g):
    lv = mu._level(g, "floor2")
    p = _preview(g, [f"{lv},6,,85.5"])
    _apply(g, p["plan_id"])
    from test_tenants_payments_2690 import charge_body

    r = g.c.post(f"{API}/tenants/charges/preview", json={**charge_body(g), "split": "area", "amount_minor": None, "area_rate_minor": 1250,
                                                          "audience": {"units": [g.ids["a6"]]}})
    assert r.status_code == 200, r.text
    assert [(x["unit_id"], x["amount_minor"]) for x in r.json()["units"]] == [(g.ids["a6"], 106900)]  # 85.50 x 12.50 = 1068.75 -> 1069
