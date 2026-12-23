"""BILL-PAPER-2790: what was seen on the printed bill. A heading stands over its numbers, a quantity reads "336.00 kWh" from the right, an
address in Latin letters keeps its house number in front, and every past quantity stands with its own period. All data is invented."""
from __future__ import annotations

import re

import bill_pdf_samples as S
import pytest

from smplwise.services.bill_pdf_html import build_html, typed
from smplwise.services.bill_pdf_model import BillSnapshot


def page(data: dict) -> str:
    return build_html(BillSnapshot.from_billing_snapshot(data), False)


def test_the_heading_of_a_number_is_on_the_side_of_the_number():
    html = page(S.base())
    for heading in ("קריאה בתחילת התקופה", "קריאה בסוף התקופה", "צריכה (קוט״ש)", "חלק", "לחיוב (קוט״ש)", "כמות", "מחיר ליחידה", "סכום (₪)"):
        assert f"<th class='r'>{heading}</th>" in html, heading
    assert "<th>מונה</th>" in html and "<th>פירוט</th>" in html


def test_a_quantity_is_the_number_and_then_its_unit():
    assert "<td class='r'><span class=\"n\">776.20</span> קוט״ש</td>" in page(S.base())


@pytest.mark.parametrize("text, left", [("12 Example Street, Floor 1", True), ("Studio panel (A-01)", True), ("улица Примерная 12", True), ("רחוב הדוגמה 12", False),
                                        ("לוח Studio A-01", False), ("A-01 לוח", False), ("شارع 12", False), ("12-34", False), ("", False)])
def test_only_a_text_without_hebrew_or_arabic_is_laid_out_from_the_left(text, left):
    assert (typed(text) == f'<span class="l">{text}</span>') is left and text in typed(text)


def test_the_names_and_the_addresses_go_through_it_and_are_escaped_once():
    data = S.base()
    data["customer"].update(name="Example & Sons Ltd", address="12 Example Street")
    data["business"].update(name="Example <Properties>", address="7 Example Road", footer_note="Payment by transfer, as in the lease 0.50.")
    data["account"].update(name="Floor 1", tariff={"id": "t", "name": "Fixed price"}, formula={"text": "x", "sentence_he": "Studio + 30% of Lobby"})
    data["meters"][0]["name"] = "Studio (A-01)"
    html = page(data)
    found = re.findall(r'<span class="l">(.*?)</span>(?!\.)', html)
    for text in ("Example &amp; Sons Ltd", "12 Example Street", "Example &lt;Properties&gt;", "7 Example Road", "Floor 1", "Fixed price", "Studio + 30% of Lobby", "Studio (A-01)"):
        assert text in found, text
    assert '<b>הערות:</b> <span class="l">Payment by transfer, as in the lease <span class="n">0.50</span>.</span>' in html


def test_a_bill_in_hebrew_gets_no_such_mark():
    assert 'class="l"' not in page(S.base())
