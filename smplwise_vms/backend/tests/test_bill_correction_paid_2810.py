"""BILL-CORRECTION-PAID-2810 (docs/changes/BILL-CORRECTION-PAID-2810.md): a bill that corrects one that was marked as paid says which bill that was, its
sum, and the difference to the corrected one. The electricity and the water bill, the printed file in both layouts and the residents' page say
the same. Nothing is offset and no payment is made: no other bill changes. The sum is the one of the bill that was marked, because the mark holds
a day and a reference only. The world is tests/resident_bills_world.py, and everything here is invented."""
from __future__ import annotations

import copy
import json
import sys
from decimal import Decimal
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent))

import bill_pdf_samples as S  # noqa: E402
from resident_bills_world import DANA, NOV, OCT, PHONE_A, WATER, build, close  # noqa: E402
from tenants_gate_world import crid  # noqa: E402
from test_bill_pdf import HAVE_POPPLER, flat, needs_render, pdf_info  # noqa: E402
from test_bill_pdf_water_2790 import water  # noqa: E402

from smplwise.services import bill_ledger  # noqa: E402
from smplwise.services.bill_pdf import render_bill_pdf  # noqa: E402
from smplwise.services.bill_pdf_html import build_html  # noqa: E402
from smplwise.services.bill_pdf_model import BillSnapshot  # noqa: E402

PAY = {"payee": "ניהול מבנים לדוגמה", "account": "000123456"}
LATER = "2030-01-01T00:00:00Z"
TABLES = {"/energy": "energy_bills", WATER: "water_bills"}
BOTH = pytest.mark.parametrize("base", ["/energy", WATER], ids=["electricity", "water"])


@pytest.fixture()
def w(settings, monkeypatch):
    world = build(settings, monkeypatch)
    world.turn_water_on(monkeypatch)
    yield world
    close()


def make(w, base: str, period=OCT) -> dict:
    return w.bill(DANA, period) if base == "/energy" else w.water_bill(DANA, period)


def was(w, base: str, bill: dict, more: str) -> str:
    """The bill was of another sum: `more` than what it is computed to now."""
    total = str(Decimal(bill["total"]) + Decimal(more))
    w.sql(f"UPDATE {TABLES[base]} SET total = ? WHERE id = ?", total, bill["id"])
    return total


def sealed(w, base: str, bill: dict) -> dict | None:
    return w.api("GET", f"{base}/bills/{bill['id']}")["snapshot"].get("paid_before")


def told(w, base: str, bill: dict) -> dict | None:
    """As the resident's page is told of it."""
    return w.get(DANA, f"/{'electricity' if base == '/energy' else 'water'}/{bill['id']}")["bill"]["corrected"]


def rows(w) -> list:
    return [w.g.rows(f"SELECT * FROM {t} ORDER BY id") for t in ("energy_bills", "water_bills")]


# ---------------------------------------------------------------- what is sealed, and what the resident is told

@BOTH
@pytest.mark.parametrize("more", ["283.20", "-283.20", "0.00"], ids=["to refund", "to add", "no difference"])
def test_a_correction_says_what_was_marked_and_the_difference(w, base, more):
    bill = make(w, base)
    total = was(w, base, bill, more)
    w.paid(bill, base)
    new = w.correct(bill, base)
    difference = str(Decimal(new["total"]) - Decimal(total))
    assert sealed(w, base, new) == {"number": bill["number"], "total": total, "on": "2026-12-09", "difference": difference}
    assert Decimal(difference) == -Decimal(more) and new["snapshot"]["totals"]["total"] == new["total"], "the sum of the bill itself is its own"
    w.sign_in(DANA, PHONE_A)
    assert told(w, base, new) == {"number": bill["number"], "paid_total": total, "paid_on": "2026-12-09", "difference": difference}


@BOTH
def test_a_correction_of_a_bill_that_was_not_paid_says_nothing(w, base):
    bill = make(w, base)
    was(w, base, bill, "283.20")
    new = w.correct(bill, base)
    assert "paid_before" not in w.api("GET", f"{base}/bills/{new['id']}")["snapshot"]
    assert "paid_before" not in bill["snapshot"], "and neither does an ordinary bill"


@BOTH
def test_a_correction_of_a_correction_counts_from_the_last_mark(w, base):
    """The first bill was marked, the second was not: the money that is known of is the one of the first. Once the second is marked, it is."""
    first = make(w, base)
    total = was(w, base, first, "283.20")
    w.paid(first, base)
    second = w.correct(first, base)
    third = w.correct(second, base)
    assert sealed(w, base, third) == {"number": first["number"], "total": total, "on": "2026-12-09", "difference": "-283.20"}
    w.paid(third, base)
    fourth = w.correct(third, base)
    assert sealed(w, base, fourth) == {"number": third["number"], "total": third["total"], "on": "2026-12-09", "difference": "0.00"}
    assert sealed(w, base, third)["number"] == first["number"], "an issued bill stays as it was"


@BOTH
def test_a_bill_that_was_marked_while_its_correction_was_a_draft(w, base):
    bill = make(w, base)
    draft = w.api("POST", f"{base}/bills/{bill['id']}/correct", {"client_request_id": crid()}, 201)
    assert "paid_before" not in draft["snapshot"]
    w.paid(bill, base)
    new = w.issue(draft, base)
    assert sealed(w, base, new) == {"number": bill["number"], "total": bill["total"], "on": "2026-12-09", "difference": "0.00"}


@BOTH
def test_nothing_else_changes(w, base, monkeypatch):
    """No offset and no payment: the other bills are as they were, and so is the money of the bill that was marked."""
    bill, other = make(w, base), make(w, base, NOV)
    total = was(w, base, bill, "283.20")
    w.paid(bill, base)
    before = {r["id"]: dict(r) for t in rows(w) for r in t}
    monkeypatch.setattr(bill_ledger, "now_iso", lambda: LATER)  # the times hold whole seconds, so the correction is a while after the mark
    new = w.correct(bill, base)
    after = {r["id"]: dict(r) for t in rows(w) for r in t}
    assert set(after) - set(before) == {new["id"]} and after[other["id"]] == before[other["id"]]
    changed = {k for k in before[bill["id"]] if before[bill["id"]][k] != after[bill["id"]][k]}
    assert changed == {"state", "void_reason", "voided_at", "replaced_by_bill_id", "row_version", "updated_at"} and after[bill["id"]]["total"] == total
    assert after[bill["id"]]["updated_at"] == after[bill["id"]]["voided_at"] == LATER
    assert after[new["id"]]["state"] == "issued" and after[new["id"]]["paid_at"] is None


def test_what_another_customer_paid_is_not_told(w):
    """A line of before BILL-CORRECT-CUSTOMER-2800: its first bill was of somebody else."""
    bill = make(w, "/energy")
    w.paid(bill)
    second = w.correct(bill)
    assert sealed(w, "/energy", second)["number"] == bill["number"], "while it is his own bill it is told"
    [mine] = w.g.rows("SELECT customer_id AS id FROM energy_bills WHERE id = ?", bill["id"])
    other = next(c["id"] for c in w.g.rows("SELECT id FROM energy_customers") if c["id"] != mine["id"])
    of = "UPDATE energy_bills SET customer_id = ? WHERE id = ?"
    w.sql(of, other, bill["id"])
    third = w.correct(second)
    assert sealed(w, "/energy", third) is None
    w.sign_in(DANA, PHONE_A)
    assert told(w, "/energy", third) is None
    w.sql(of, mine["id"], bill["id"])  # the customer is the only reason: the same line with his own bill at its start is told again
    assert sealed(w, "/energy", w.correct(third))["number"] == bill["number"]


def test_how_to_pay_is_still_left_out_and_the_resident_gets_it_in_his_file(w):
    w.put_pay(PAY)
    bill = make(w, "/energy")
    was(w, "/energy", bill, "-283.20")
    w.paid(bill)
    new = w.correct(bill)
    assert "how_to_pay" not in w.api("GET", f"/energy/bills/{new['id']}")["snapshot"]
    w.sign_in(DANA, PHONE_A)
    assert w.get(DANA, f"/electricity/{new['id']}/file").content.startswith(b"%PDF")
    assert w.drawn[-1]["paid_before"] == sealed(w, "/energy", new)


# ---------------------------------------------------------------- how it is drawn

REFUND = {"number": "2026-11-0007", "total": "743.40", "on": "2026-12-09", "difference": "-283.20"}
ADD = {**REFUND, "difference": "283.20"}
NONE = {**REFUND, "difference": "0.00"}
KINDS = pytest.mark.parametrize("doc", [S.base, water], ids=["electricity", "water"])


def paper(doc: dict, before) -> dict:
    return {**copy.deepcopy(doc), "paid_before": before}


def html(doc: dict) -> str:
    return build_html(BillSnapshot.from_billing_snapshot(doc), False)


def words(page: str) -> str:
    import re

    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", page.split("<body>")[1])).replace("\u2066", "").replace("\u2069", "")


@KINDS
@pytest.mark.parametrize(("before", "says", "not_said"), [(REFUND, "להחזר", ("להשלמה", "אין הפרש")), (ADD, "להשלמה", ("להחזר", "אין הפרש")), (NONE, "אין הפרש", ("להחזר", "להשלמה"))],
                         ids=["to refund", "to add", "no difference"])
def test_the_paper_says_it_right_after_the_sum(doc, before, says, not_said):
    text = words(html(paper(doc(), before)))
    assert "החשבון הקודם" in text and "2026-11-0007" in text and "סומן כשולם" in text and "743.40" in text and says in text
    assert ("283.20" in text) == (says != "אין הפרש") and not [x for x in not_said if x in text]
    assert text.index("סומן כשולם") < text.index("מונה") and "שילמת" not in text
    assert "לתשלום עד" not in text and "סה״כ לתשלום" not in text and "סה״כ החשבון" in text, "it does not ask for the whole sum again"


@KINDS
def test_a_bill_without_it_is_drawn_to_the_letter_as_before(doc):
    page = html(doc())
    assert "סומן כשולם" not in page and "סה״כ לתשלום" in page and "paidb" not in page


@pytest.mark.parametrize("value", [None, [], "x", {"total": 5}, {"total": "743.40"}, {"number": "1", "total": "x", "difference": "1.00"}])
def test_a_sealed_section_of_another_shape_does_not_stop_the_bill(value):
    assert "סומן כשולם" not in html(paper(S.base(), value))


@needs_render
@KINDS
def test_the_usual_bill_stays_on_one_page(doc):
    pdf = render_bill_pdf(paper(doc(), REFUND), engine="weasyprint")
    text = flat(pdf)
    assert pdf_info(pdf)["Pages"].strip() == "1" and "743.40" in text and "283.20" in text and "להחזר" in text


@pytest.mark.skipif(not HAVE_POPPLER, reason="poppler-utils not installed")
@KINDS
def test_the_plain_layout_says_it_too(doc):
    pytest.importorskip("fpdf")
    text = flat(render_bill_pdf(paper(doc(), REFUND), engine="fpdf2"))
    for value in ("סומן כשולם", "743.40", "להחזר", "283.20", "2026-11-0007"):
        assert value in text, value
    assert "לתשלום עד" not in text and "סה״כ לתשלום" not in text


def test_the_sealed_section_is_only_what_is_said(w):
    bill = make(w, "/energy")
    w.paid(bill)
    new = w.correct(bill)
    row = w.g.rows("SELECT snapshot_json FROM energy_bills WHERE id = ?", new["id"])[0]["snapshot_json"]
    assert set(json.loads(row)["paid_before"]) == {"number", "total", "on", "difference"}
