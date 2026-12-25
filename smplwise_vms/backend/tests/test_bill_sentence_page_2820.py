"""BILL-CORRECTION-PAID-2820 (docs/changes/BILL-CORRECTION-PAID-2820.md): the sentence "only the difference is settled" takes a line on the file.
It must not push the usage graph of an electricity bill to a second page: the page gives the line back from the gaps between its parts. No
text gets smaller, nothing is left out, and a file without the sentence is the same to the letter."""
from __future__ import annotations

import copy
import re
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent))

import bill_pdf_samples as S  # noqa: E402
from test_bill_correction_paid_2810 import ADD, NONE, PAY, REFUND, html, paper  # noqa: E402
from test_bill_pdf import needs_render, pdf_info, pdf_pages_text  # noqa: E402
from test_bill_pdf_water_2790 import water  # noqa: E402

from smplwise.services import bill_ledger  # noqa: E402
from smplwise.services.bill_pdf import render_bill_pdf  # noqa: E402
from smplwise.services.energy_billing import bill_note  # noqa: E402

GRAPH = "צריכה בתקופות קודמות"


def asks(doc: dict, before: dict, pay: bool = True, says: bool = True) -> dict:
    """A corrected bill to pay as the server seals it; `says`: with its sentence."""
    full = {**paper(doc, {**before, "to_pay": True}), **({"how_to_pay": PAY} if pay else {})}
    if says:
        full["notes"] = [bill_note("paid_before", bill_ledger.settles(before["difference"])), *full["notes"]]
    return full


def longer(rows: int) -> dict:
    """The sample with this many more meters, so that the end of the page falls at another place."""
    doc = S.base()
    doc["meters"] += [{**copy.deepcopy(doc["meters"][1]), "meter_id": f"x{i}", "name": f"מונה {i + 3}"} for i in range(rows)]
    return doc


def css(page: str) -> str:
    return page[page.index("<style>"):page.index("</style>")]


def sizes(page: str) -> list[str]:
    return re.findall(r"font-size: *[\d.]+pt", css(page))


@needs_render
@pytest.mark.parametrize("before", [REFUND, ADD], ids=["refund", "add"])
@pytest.mark.parametrize("pay", [True, False], ids=["how to pay", "no how to pay"])
def test_the_hebrew_electricity_bill_with_the_sentence_stays_on_one_page(before, pay):
    pdf = render_bill_pdf(asks(S.base(), before, pay), engine="weasyprint")
    [page] = pdf_pages_text(pdf)
    assert GRAPH in page and "מסדירים רק את ההפרש" in page and "התשלום בהעברה בנקאית" in page


@needs_render
@pytest.mark.parametrize("pay", [True, False], ids=["how to pay", "no how to pay"])
@pytest.mark.parametrize("rows", range(4))
def test_the_sentence_never_adds_a_page(rows, pay):
    """Wherever the page ends, the bill takes the pages that it takes without the sentence."""
    with_it, without = (int(pdf_info(render_bill_pdf(asks(longer(rows), REFUND, pay, says), engine="weasyprint"))["Pages"]) for says in (True, False))
    assert with_it <= without


@needs_render
def test_the_water_bill_with_the_sentence_stays_on_one_page():
    assert len(pdf_pages_text(render_bill_pdf(asks(water(), REFUND), engine="weasyprint"))) == 1


def test_only_the_gaps_are_smaller():
    """Every letter is of the size it was, and what is written is the same and in the same order."""
    with_it, without = html(asks(S.base(), REFUND)), html(asks(S.base(), REFUND, says=False))
    own = ".settles { margin-top: 1.5mm; font-size: 11pt;"
    assert own in with_it and ".settles" not in css(without), "the sentence itself is of the size it was"
    assert sizes(with_it.replace(own, "")) == sizes(without)
    body = [re.sub(r'<div class="settles">.*?</div>|[0-9a-f]{12}', "", page[page.index("</head>"):]) for page in (with_it, without)]  # the id is of the document
    assert body[0] == body[1]
    assert css(with_it) != css(without), "the gaps give the line back"


@pytest.mark.parametrize("doc", [S.base, water], ids=["electricity", "water"])
def test_a_file_without_the_sentence_keeps_its_gaps(doc):
    was = css(html(paper(doc(), REFUND)))
    assert was == css(html(asks(doc(), REFUND, pay=False, says=False))) == css(html(paper(doc(), NONE)))
    assert css(html(doc())).replace("</style>", "") in was, "a usual bill has the same gaps"
