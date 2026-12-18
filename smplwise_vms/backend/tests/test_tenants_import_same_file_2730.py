"""TENANTS-IMPORT-SAME-FILE-UNITS-2730 (docs/changes/TENANTS-IMPORT-SAME-FILE-UNITS-2730.md): in a resident import an "extra units" cell may
name an apartment that another row of the same file creates, so the file need not be imported twice.

Negative first: a reference to an apartment that is neither in the building nor in the file is an error of that row only; two rows that
each name the other's new apartment are refused as a cycle (per row, nothing written); a reference to the apartment of a row that is
itself refused is an error; the number rules and the vacant rule hold for a new apartment too. Then: a reference before or after the
row that creates the apartment gives the same plan; the preview names the rows a row waits for; two rows that create the same
apartment and a repeated reference give one apartment and one link; the apply writes the apartments first in one transaction and a
refusal half-way leaves nothing. Fakes only: no device, phone or network."""
from __future__ import annotations

import pytest
from conftest import as_user  # noqa: F401 - the fixtures of the gate world come with it
from tenants_gate_world import API, PHONE_A, PHONE_B

import test_tenants_multi_unit_2700 as mu
from test_tenants_multi_unit_2700 import g  # noqa: F401 - the world of the multi-unit rows

P1, P2, P3, P4 = "050-000-0201", "050-000-0202", "050-000-0203", "050-000-0204"  # invented
HEAD = "קומה,דירה,שם,טלפון,סוג,יחידות נוספות"


def _preview(g, lines: list[str]) -> dict:
    data = "\r\n".join([HEAD, *lines]).encode("utf-8")
    r = g.c.post(f"{API}/tenants/import/preview", params={"building_id": g.ids["building"]}, content=data,
                 headers={"Content-Type": "application/octet-stream"})
    assert r.status_code == 200, r.text
    return r.json()


def _apply(g, plan_id: str, expect: int = 200):
    r = g.c.post(f"{API}/tenants/import/apply", json={"plan_id": plan_id})
    assert r.status_code == expect, r.text
    return r


def _state(g) -> tuple[int, int, int]:
    one = lambda sql: g.rows(sql)[0]["n"]  # noqa: E731
    return (one("SELECT COUNT(*) AS n FROM tenant_units"), one("SELECT COUNT(*) AS n FROM tenant_cards"),
            one("SELECT COUNT(*) AS n FROM tenant_card_units"))


def _row(p: dict, name: str) -> dict:
    return next(r for r in p["rows"] if r["name"] == name)


def _links_of(g, name: str) -> list[str]:
    return [x["label"] for x in g.rows("SELECT u.label FROM tenant_card_units l JOIN tenant_cards c ON c.id = l.card_id JOIN tenant_units u ON u.id = l.unit_id "
                                       "WHERE c.name = ? ORDER BY u.label", name)]


# ---------------------------------------------------------------- negative first

def test_a_reference_to_no_apartment_anywhere_is_an_error_of_that_row_only(g):
    lv = mu._level(g, "floor2")
    p = _preview(g, [f"{lv},20,דנה חדשה,{P1},,99", f"{lv},21,רון חדש,{P2},,"])
    assert _row(p, "דנה חדשה")["errors"] == ["extra_unit_unknown"] and _row(p, "רון חדש")["errors"] == []
    before = _state(g)
    _apply(g, p["plan_id"])
    assert _state(g) == (before[0] + 1, before[1] + 1, before[2])  # only the good row was written


def test_two_rows_that_name_each_others_new_apartment_are_a_cycle_per_row(g):
    lv = mu._level(g, "floor2")
    p = _preview(g, [f"{lv},20,דנה חדשה,{P1},,21", f"{lv},21,רון חדש,{P2},,20", f"{lv},22,נועה חדשה,{P3},,"])
    assert _row(p, "דנה חדשה")["errors"] == ["extra_unit_cycle"] and _row(p, "רון חדש")["errors"] == ["extra_unit_cycle"]
    assert _row(p, "נועה חדשה")["errors"] == []
    before = _state(g)
    _apply(g, p["plan_id"])
    assert _state(g) == (before[0] + 1, before[1] + 1, before[2])


def test_a_reference_to_the_apartment_of_a_refused_row_is_an_error(g):
    lv = mu._level(g, "floor2")
    p = _preview(g, [f"{lv},20,דנה חדשה,{P1},,21", f"{lv},21,רון חדש,not-a-phone,,"])
    assert _row(p, "רון חדש")["errors"] == ["phone_invalid"]
    assert _row(p, "דנה חדשה")["errors"] == ["extra_unit_unknown"]


def test_a_new_vacant_apartment_cannot_be_an_extra_unit_and_a_number_cannot_repeat(g):
    lv = mu._level(g, "floor2")
    p = _preview(g, [f"{lv},20,דנה חדשה,{P1},,21", f"{lv},21,,,ריקה,",
                     f"{lv},22,רון חדש,{P2},,23", f"{lv},23,גל חדש,{P2},,"])
    assert _row(p, "דנה חדשה")["errors"] == ["extra_unit_vacant"]
    assert _row(p, "רון חדש")["errors"] == ["extra_unit_phone_taken"]
    assert _row(p, "גל חדש")["errors"] == []


# ---------------------------------------------------------------- the positive cases

@pytest.mark.parametrize("reverse", [False, True])
def test_the_order_of_the_rows_does_not_matter(g, reverse):
    lv = mu._level(g, "floor2")
    lines = [f"{lv},20,דנה חדשה,{P1},,21", f"{lv},21,רון חדש,{P2},,"]
    p = _preview(g, lines[::-1] if reverse else lines)
    assert all(not r["errors"] for r in p["rows"]), p["rows"]
    assert p["totals"]["units_new"] == 2 and p["totals"]["links"] == 1
    dana = _row(p, "דנה חדשה")
    waits = [d["row"] for d in dana["depends_on"]]
    assert [d["unit"] for d in dana["depends_on"]] == ["21"] and waits == [_row(p, "רון חדש")["row"]]
    assert _row(p, "רון חדש")["depends_on"] == [] and p["totals"]["same_file_links"] == 1
    _apply(g, p["plan_id"])
    assert _links_of(g, "דנה חדשה") == ["21"]
    assert g.rows("SELECT COUNT(*) AS n FROM tenant_units WHERE label = '21'")[0]["n"] == 1


def test_a_link_to_an_existing_apartment_has_no_dependency(g):
    lv = mu._level(g, "floor2")
    p = _preview(g, [f"{lv},20,דנה חדשה,{P1},,6"])
    assert _row(p, "דנה חדשה")["depends_on"] == [] and p["totals"].get("same_file_links", 0) == 0


def test_two_rows_of_one_new_apartment_and_a_repeated_reference_give_one_link(g):
    lv = mu._level(g, "floor2")
    p = _preview(g, [f"{lv},20,דנה חדשה,{P1},,\"21, 21\"", f"{lv},21,רון חדש,{P2},,", f"{lv},21,גל חדש,{P3},,", f"{lv},22,נועה חדשה,{P4},,21"])
    assert all(not r["errors"] for r in p["rows"]), p["rows"]
    assert p["totals"]["units_new"] == 3 and p["totals"]["links"] == 2
    assert [d["row"] for d in _row(p, "דנה חדשה")["depends_on"]] == [_row(p, "רון חדש")["row"]]  # the row that creates it, not the second row of it
    _apply(g, p["plan_id"])
    assert _links_of(g, "דנה חדשה") == ["21"] and _links_of(g, "נועה חדשה") == ["21"]
    assert g.rows("SELECT COUNT(*) AS n FROM tenant_units WHERE label = '21'")[0]["n"] == 1


def test_the_second_row_of_an_apartment_stands_in_when_the_first_is_refused(g):
    lv = mu._level(g, "floor2")
    p = _preview(g, [f"{lv},20,דנה חדשה,{P1},,21", f"{lv},21,רון חדש,not-a-phone,,", f"{lv},21,גל חדש,{P3},,"])
    assert _row(p, "רון חדש")["errors"] == ["phone_invalid"] and _row(p, "דנה חדשה")["errors"] == []
    assert [d["row"] for d in _row(p, "דנה חדשה")["depends_on"]] == [_row(p, "גל חדש")["row"]]
    _apply(g, p["plan_id"])
    assert _links_of(g, "דנה חדשה") == ["21"]


def test_the_import_is_one_transaction_a_refusal_half_way_leaves_nothing(g, monkeypatch):
    from smplwise.services.tenants import card_units
    lv = mu._level(g, "floor2")
    p = _preview(g, [f"{lv},20,דנה חדשה,{P1},,21", f"{lv},21,רון חדש,{P2},,", f"{lv},22,גל חדש,{P3},,21"])
    before = _state(g)
    real, calls = card_units.add_current, []

    def boom(*a, **k):
        calls.append(1)
        if len(calls) == 2:
            raise RuntimeError("half way")
        return real(*a, **k)

    monkeypatch.setattr(card_units, "add_current", boom)
    with pytest.raises(RuntimeError):
        g.c.post(f"{API}/tenants/import/apply", json={"plan_id": p["plan_id"]})
    assert len(calls) == 2 and _state(g) == before
