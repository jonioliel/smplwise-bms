"""BILL-CORRECTION-PAID-2810 met BILL-PDF-ENGLISH-2810: the lines of a marked bill are on the English file too, with the same numbers, in both layouts."""
from __future__ import annotations

import pytest
from bill_pdf_samples import base
from test_bill_correction_paid_2810 import ADD, NONE, REFUND, paper
from test_bill_pdf_english_2810 import HEBREW, P, numbers, said, words_of
from test_bill_pdf_water_2790 import water

from smplwise.services import bill_ledger, bill_pdf_engine, bill_pdf_html
from smplwise.services.bill_pdf_model import BillSnapshot
from smplwise.services.energy_billing import bill_note


@pytest.mark.parametrize("doc", [base, water], ids=["electricity", "water"])
@pytest.mark.parametrize(("before", "says"), [(REFUND, "Refund due: ₪283.20"), (ADD, "Balance due: ₪283.20"), (NONE, "No difference")], ids=["refund", "add", "none"])
def test_the_marked_bill_is_said_in_english_with_the_same_numbers(doc, before, says, monkeypatch):
    he, en = (BillSnapshot.from_billing_snapshot(paper(doc(), before), lang=lang) for lang in ("he", "en"))
    pages = [" ".join(words_of(bill_pdf_html.build_html(s, False)).split()) for s in (he, en)]
    plain = [" ".join("\n".join(said(P.drawn_plain(bill_pdf_engine.render_fpdf2, s, monkeypatch))).split()) for s in (he, en)]
    for hebrew, english in (pages, plain):
        for text in ("The previous bill was marked as paid: ₪743.40", "No. 2026-11-0007", says, "Bill total"):
            assert text in english, text
        assert "Total to pay" not in english and "Due: " not in english
        number = numbers(he.number or "")
        assert numbers(english) == numbers(hebrew) + number
    box = bill_pdf_html.build_html(en, False).split('class="paidb"')[1].split("</div>")[0]
    assert not HEBREW.search(box)


@pytest.mark.parametrize("doc", [base, water], ids=["electricity", "water"])
def test_by_the_setting_both_languages_ask_for_the_sum_by_its_day_and_keep_the_difference(doc, monkeypatch):
    full = paper(doc(), {**REFUND, "to_pay": True})
    full["notes"] = [bill_note("paid_before", bill_ledger.settles("-283.20")), *full["notes"]]
    he, en = (BillSnapshot.from_billing_snapshot(full, lang=lang) for lang in ("he", "en"))
    for draw in (lambda s: words_of(bill_pdf_html.build_html(s, False)), lambda s: "\n".join(said(P.drawn_plain(bill_pdf_engine.render_fpdf2, s, monkeypatch)))):
        hebrew, english = (" ".join(draw(s).split()) for s in (he, en))
        for text in ("Total to pay", "Due: ", "The previous bill was marked as paid: ₪743.40", "Refund due: ₪283.20"):
            assert text in english, text
        # in a sentence the page holds the number apart, so its sign and the full stop are read with a space
        assert "so only the difference is settled: refund ₪283.20" in english.replace("₪ ", "₪")
        for text in ("מסדירים רק את ההפרש: להחזר", "סה״כ לתשלום", "לתשלום עד: ", "החשבון הקודם סומן כשולם: ", "להחזר"):
            assert text in hebrew, text
        assert "Bill total" not in english and "סה״כ החשבון" not in hebrew and numbers(english) == numbers(hebrew) + numbers(he.number or "")
