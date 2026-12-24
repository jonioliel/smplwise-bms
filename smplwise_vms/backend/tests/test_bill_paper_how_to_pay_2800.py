"""BILL-PAPER-HOW-TO-PAY-2800 (docs/changes/BILL-PAPER-HOW-TO-PAY-2800.md): how to pay is printed on an electricity and a water bill, as it was
on the day the bill was issued, unless the billing settings say that it is not. Two parts: what is sealed into a bill (the world of
tests/resident_bills_world.py), and how the paper draws it (services/bill_pdf_html.py, bill_pdf_engine.py). Everything here is invented."""
from __future__ import annotations

import copy
import json
import re
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent))

import bill_pdf_samples as S  # noqa: E402
from resident_bills_world import DANA, NOV, OCT, PHONE_A, WATER, build, close  # noqa: E402
from tenants_gate_world import crid  # noqa: E402
from test_bill_pdf import HAVE_POPPLER, bbox_words, flat, needs_render, pdf_info  # noqa: E402
from test_bill_pdf_water_2790 import water  # noqa: E402

from smplwise.services.bill_pdf import render_bill_pdf  # noqa: E402
from smplwise.services.bill_pdf_html import build_html  # noqa: E402
from smplwise.services.bill_pdf_model import BillSnapshot  # noqa: E402

SETTINGS = "/energy/billing-settings"
PAY = {"text": "אפשר גם במזומן במשרד.\nקומה 1, בימי חול.", "payee": "ניהול מבנים לדוגמה", "bank": "בנק לדוגמה", "branch": "012", "account": "000123456",
       "link": "https://pay.example.com/bills?site=7", "phone": "03-0000000"}


@pytest.fixture()
def w(settings, monkeypatch):
    world = build(settings, monkeypatch)
    yield world
    close()


def printed(w, bill: dict, base: str = "/energy"):
    return w.api("GET", f"{base}/bills/{bill['id']}")["snapshot"].get("how_to_pay")


# ---------------------------------------------------------------- what is sealed

def test_a_bill_carries_how_to_pay_as_it_was_on_the_day_it_was_issued(w):
    before = w.bill(DANA, OCT)
    w.put_pay(PAY)
    assert printed(w, before) is None, "issued before anybody wrote it: nothing is added to it"
    bill = w.bill(DANA, NOV)
    seal = w.g.rows("SELECT snapshot_json, snapshot_sha256 FROM energy_bills WHERE id = ?", bill["id"])
    assert printed(w, bill) == PAY
    w.put_pay({"account": "000999888"})
    w.api("PUT", SETTINGS, {"pay_on_paper": False})
    assert w.g.rows("SELECT snapshot_json, snapshot_sha256 FROM energy_bills WHERE id = ?", bill["id"]) == seal


def test_a_draft_gets_what_there_is_on_the_day_it_is_issued(w):
    w.put_pay(PAY)
    draft = w.bill(DANA, OCT, issue=False)
    assert printed(w, draft) == PAY
    w.put_pay({"account": "000999888"})
    bill = w.api("POST", f"/energy/bills/{draft['id']}/issue", {"row_version": draft["row_version"], "client_request_id": crid()})
    assert printed(w, bill) == {**PAY, "account": "000999888"}


def test_by_the_setting_it_is_not_printed(w):
    assert w.api("GET", SETTINGS)["pay_on_paper"] is True
    w.put_pay(PAY)
    assert w.api("PUT", SETTINGS, {"pay_on_paper": False})["pay_on_paper"] is False
    assert printed(w, w.bill(DANA, OCT)) is None
    assert w.api("PUT", SETTINGS, {"pay_on_paper": True})["pay_on_paper"] is True
    assert printed(w, w.bill(DANA, NOV)) == PAY


def test_where_nobody_wrote_how_to_pay_a_bill_is_as_it_was(w):
    assert "how_to_pay" not in w.api("GET", f"/energy/bills/{w.bill(DANA, OCT)['id']}")["snapshot"]


def test_a_correction_of_a_paid_bill_does_not_ask_for_the_money_again(w):
    w.put_pay(PAY)
    bill, other = w.bill(DANA, OCT), w.bill(DANA, NOV)
    w.paid(bill)
    assert printed(w, w.correct(bill)) is None, "as the residents' page"
    assert printed(w, w.correct(other)) == PAY


def test_a_water_bill_carries_it_too_and_the_resident_gets_it_in_his_file(w, monkeypatch):
    w.turn_water_on(monkeypatch)
    w.put_pay(PAY)
    bill = w.water_bill(DANA, OCT)
    assert printed(w, bill, WATER) == PAY
    w.sign_in(DANA, PHONE_A)
    assert w.get(DANA, f"/water/{bill['id']}/file").content.startswith(b"%PDF")
    assert w.drawn[-1]["how_to_pay"] == PAY


# ---------------------------------------------------------------- how it is drawn

def paper(doc: dict, pay: dict | None) -> dict:
    doc = copy.deepcopy(doc)
    if pay is not None:
        doc["how_to_pay"] = {**dict.fromkeys(PAY, ""), **pay}
    return doc


def html(doc: dict, pay: dict | None) -> str:
    return build_html(BillSnapshot.from_billing_snapshot(paper(doc, pay)), False)


@pytest.mark.parametrize("doc", [S.base, water], ids=["electricity", "water"])
def test_the_paper_says_how_to_pay_right_after_the_sum(doc):
    page = html(doc(), PAY)
    block = page[page.index('<div class="big">'):page.index("<table>")]
    assert "איך משלמים" in block
    for value in ("ניהול מבנים לדוגמה", "בנק לדוגמה", "012", "000123456", "https://pay.example.com/bills?site=7", "03-0000000", "אפשר גם במזומן במשרד.\nקומה 1, בימי חול."):
        assert value in block, value
    said = dict(re.findall(r'<span class="it">([^:<]+): <b>(.*?)</b></span>', block))
    assert list(said) == ["למי משלמים", "בנק", "סניף", "חשבון בנק", "קישור לתשלום", "טלפון לבירורים"], "the names of the settings and of the app"
    for name, value in (("סניף", "012"), ("חשבון בנק", "000123456"), ("טלפון לבירורים", "03-0000000")):
        assert said[name] == f'<span class="n">{value}</span>', "a number is read from left to right"


def test_a_bill_without_it_is_drawn_as_before():
    assert "איך משלמים" not in html(S.base(), None) and "איך משלמים" not in html(S.base(), {})
    assert html(S.base(), {}) == html(S.base(), None).replace(BillSnapshot.from_billing_snapshot(S.base()).snapshot_hash, BillSnapshot.from_billing_snapshot(paper(S.base(), {})).snapshot_hash)


def test_only_what_was_written_is_named():
    page = html(S.base(), {"account": "000123456"})
    assert "000123456" in page
    for name in ("סניף", "קישור לתשלום", "לבירורים"):
        assert name not in page, name


def test_what_a_person_typed_there_is_text():
    page = html(S.base(), {"text": "<script>x</script> \u202eabc", "payee": "<b>מוטב</b>", "link": 'https://pay.example.com/"><img src=x>'})
    assert "<script>" not in page and "<img" not in page and "<b>מוטב" not in page and "\u202e" not in page and "&lt;b&gt;מוטב" in page


@pytest.mark.parametrize("value", [None, [], "x", {"account": 5}, {"account": None}])
def test_a_sealed_section_of_another_shape_does_not_stop_the_bill(value):
    doc = S.base()
    doc["how_to_pay"] = value
    BillSnapshot.from_billing_snapshot(doc)


@needs_render
@pytest.mark.parametrize("doc", [S.base, water], ids=["electricity", "water"])
def test_the_usual_bill_stays_on_one_page(doc):
    pdf = render_bill_pdf(paper(doc(), PAY), engine="weasyprint")
    assert pdf_info(pdf)["Pages"].strip() == "1"
    text = flat(pdf)
    for value in ("איך משלמים", "000123456", "https://pay.example.com/bills?site=7", "אפשר גם במזומן במשרד."):
        assert value in text, value


@needs_render
def test_the_longest_details_stay_inside_the_page():
    pay = {"payee": "ח" * 100, "bank": "בנק " * 15, "branch": "0" * 20, "account": "0" * 40, "phone": "0" * 40, "link": "https://pay.example.com/" + "a" * 176, "text": "מילה " * 100}
    pdf = render_bill_pdf(paper(S.base(), pay), engine="weasyprint")
    assert int(pdf_info(pdf)["Pages"]) <= 2
    assert all(x0 >= 38 and x1 <= 557 for x0, _, x1, _ in bbox_words(pdf))


@pytest.mark.skipif(not HAVE_POPPLER, reason="poppler-utils not installed")
@pytest.mark.parametrize("doc", [S.base, water], ids=["electricity", "water"])
def test_the_plain_layout_says_it_too(doc):
    pytest.importorskip("fpdf")
    pdf, without = render_bill_pdf(paper(doc(), PAY), engine="fpdf2"), render_bill_pdf(doc(), engine="fpdf2")
    text = flat(pdf)
    for value in ("איך משלמים", "ניהול מבנים לדוגמה", "000123456", "https://pay.example.com/bills?site=7", "03-0000000", "בימי חול"):
        assert value in text, value
    assert pdf_info(pdf)["Pages"] == pdf_info(without)["Pages"]
