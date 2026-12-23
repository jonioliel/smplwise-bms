"""RESIDENT-BILLS-2790: a water bill is drawn by the electricity bill's renderer (services/bill_pdf*.py), from its own sealed snapshot
(services/water_billing.py): cubic metres to three places, the lines as they were sealed, no chart (a water bill carries no history). An
electricity bill prints as before (tests/test_bill_pdf.py). Everything here is invented."""
from __future__ import annotations

import copy
import re
import sys
from pathlib import Path
from typing import Any

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent))

import bill_pdf_samples as S  # noqa: E402
from test_bill_pdf import HAVE_POPPLER, flat, needs_render, pdf_info  # noqa: E402

from smplwise.services.bill_pdf import render_bill_pdf  # noqa: E402
from smplwise.services.bill_pdf_html import build_html  # noqa: E402
from smplwise.services.bill_pdf_model import BillSnapshot, BillSnapshotError  # noqa: E402

# the readings print by the rule of every bill: no trailing zero beyond the second place
FACTS = ("חשבון צריכת מים ודרישת תשלום", "2026-10-0007", "צריכת מים", "דמי ביוב", "1,036.00", "1,072.50", "36.500", "10.2000", "5.1000", "372.30",
         "186.15", "558.45", "100.52", "658.97")


def water() -> dict[str, Any]:
    doc = copy.deepcopy(S.base())
    del doc["history"]
    line = {"from": "2026-09-01", "to": "2026-09-30", "m3": "36.500", "price_mode": "ex_vat", "vat_rate_percent": "18"}
    doc.update(
        schema="arx.water.bill_snapshot/1", medium="water",
        doc={"title_he": "חשבון צריכת מים ודרישת תשלום", "subtitle_he": "אינו חשבונית מס", "is_tax_invoice": False},
        bill={**doc["bill"], "number": "2026-10-0007"},
        account={"id": "ac1", "name": "מים - קומה 1", "tariff": {"id": "t1", "name": "מים וביוב"}, "formula": {"text": "[מד מים 1]", "sentence_he": "מד מים 1"}},
        meters=[{"meter_id": "m1", "name": "מד מים 1", "coefficient": "1", "start": {"reading_m3": "1036.000", "kind": "reading"},
                 "end": {"reading_m3": "1072.500", "kind": "reading"}, "consumption_m3": "36.500", "contribution_m3": "36.500", "reported_to_end": True}],
        lines=[{**line, "component": "water", "label_he": "צריכת מים", "unit_price_ex_vat": "10.2000", "amount_ex_vat": "372.30", "vat_amount": "67.01",
                "total": "439.31"},
               {**line, "component": "sewage", "label_he": "דמי ביוב", "unit_price_ex_vat": "5.1000", "amount_ex_vat": "186.15", "vat_amount": "33.51",
                "total": "219.66"}],
        totals={"currency": "ILS", "m3": "36.500", "amount_ex_vat": "558.45", "vat_amount": "100.52", "total": "658.97", "price_mode_note_he": None})
    return doc


def test_the_page_of_a_water_bill():
    html = build_html(BillSnapshot.from_billing_snapshot(water()), False)
    for fact in FACTS:
        assert fact in html, fact
    assert html.count("מ״ק") == 4 and "קוט״ש" not in html and "חשמל" not in html
    assert "צריכה בתקופות קודמות" not in html, "no chart of nothing"
    assert "צריכת מים <span" not in html, "one price for the whole period: the lines do not repeat its dates"


def test_a_price_that_changed_in_the_middle_prints_the_dates_of_each_line():
    doc = water()
    doc["lines"][0]["to"], doc["lines"][1]["from"] = "2026-09-15", "2026-09-16"
    html = build_html(BillSnapshot.from_billing_snapshot(doc), False)
    assert "15.09.2026" in html and "16.09.2026" in html


def test_an_electricity_bill_has_no_word_of_water():
    html = re.sub(r"<[^>]+>", "", build_html(BillSnapshot.from_billing_snapshot(S.base()), False))
    assert "מ״ק" not in html and "776.20 קוט״ש" in html and "צריכה בתקופות קודמות (קוט״ש)" in html


def test_a_water_bill_without_its_quantities_is_refused():
    doc = water()
    doc["totals"]["kwh"] = doc["totals"].pop("m3")
    with pytest.raises(BillSnapshotError, match="totals.m3"):
        BillSnapshot.from_billing_snapshot(doc)


@needs_render
def test_the_file_of_a_water_bill():
    pdf = render_bill_pdf(water())
    text = flat(pdf)
    for fact in FACTS:
        assert fact in text, fact
    assert pdf_info(pdf)["Pages"].strip() == "1"


@pytest.mark.skipif(not HAVE_POPPLER, reason="poppler-utils not installed")
def test_the_simple_engine_prints_the_same_facts():
    pytest.importorskip("fpdf")
    text = flat(render_bill_pdf(water(), engine="fpdf2"))
    for fact in FACTS:
        assert fact in text, fact
    assert "קוט״ש" not in text
