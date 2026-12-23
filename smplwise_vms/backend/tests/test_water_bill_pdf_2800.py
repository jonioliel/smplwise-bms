"""BILL-PAPER-WATER-2800: the office opens a water bill as a file. It is the paper of the electricity bill, drawn from the sealed snapshot at every
request; the page itself is of tests/test_bill_pdf_water_2790.py. Every name and number is invented."""
from __future__ import annotations

import pytest
from test_water_billing_s3 import API, account, app, as_user, bill, bind, setup_billing  # noqa: F401 - the fixture

from smplwise.services import energy_billing_pdf as pdfseam
from smplwise.services import energy_limits
from smplwise.services.bill_pdf_html import build_html
from smplwise.services.bill_pdf_model import BillSnapshot


@pytest.fixture()
def paper(app):  # noqa: F811
    """(the client, a draft of September, what the renderer was given)"""
    c, settings = app
    drawn: list[dict] = []

    def draw(snapshot, *, logo=None, watermark=None) -> bytes:
        drawn.append({"snapshot": snapshot, "watermark": watermark})
        return b"%PDF-1.7 a water bill"

    pdfseam.set_renderer(draw)
    ids = setup_billing(c, settings)
    yield c, bill(c, account(c, ids, "דירה 12", {"m": ids["apt"]})["id"]), drawn
    pdfseam.set_renderer(None)


def pdf(c, bid: str, expect: int = 200, **query):
    r = c.get(f"{API}/bills/{bid}/pdf", params=query)
    assert r.status_code == expect, r.text
    return r


def issued(c, b: dict) -> dict:
    r = c.post(f"{API}/bills/{b['id']}/issue", json={"row_version": b["row_version"], "client_request_id": "issue-00001"})
    assert r.status_code == 200, r.text
    return r.json()


def test_a_draft_an_issued_bill_and_a_cancelled_one(paper):
    c, draft, drawn = paper
    assert draft["pdf"] == {"state": "ready", "error_code": None}
    r = pdf(c, draft["id"])
    assert (r.headers["content-type"], r.headers["cache-control"]) == ("application/pdf", "private, no-store")
    assert f'draft-{draft["id"]}.pdf' in r.headers["content-disposition"]
    b = issued(c, draft)
    assert f'{b["number"]}.pdf' in pdf(c, b["id"]).headers["content-disposition"]
    pdf(c, b["id"], copy=True)
    assert c.post(f"{API}/bills/{b['id']}/void", json={"row_version": b["row_version"], "reason": "בדיקה"}).status_code == 200
    pdf(c, b["id"], copy=True)
    assert [d["watermark"] for d in drawn] == ["draft", None, "copy", "void"]
    assert drawn[1]["snapshot"] == b["snapshot"], "the sealed bill, as it is"


def test_the_paper_prints_what_the_bill_says(paper):
    c, draft, drawn = paper
    b = issued(c, draft)
    pdf(c, b["id"])
    html = build_html(BillSnapshot.from_billing_snapshot(drawn[-1]["snapshot"]), False)
    for fact in (b["number"], "צריכת מים", "דמי ביוב", "מ״ק", f"{float(b['total']):,.2f}"):
        assert fact in html, fact
    assert "קוט״ש" not in html


def test_nothing_is_kept_and_the_opening_is_logged(paper, app):  # noqa: F811
    c, draft, _drawn = paper
    b = issued(c, draft)
    pdf(c, b["id"])
    assert not list(app[1].data_dir.rglob("*.pdf"))
    entries = c.get("/api/v1/audit", params={"prefix": "water.bill.pdf"}).json()["rows"]
    assert [e["resource_id"] for e in entries] == [b["id"]]


@pytest.mark.parametrize("code, status, again", [("pdf_render_failed", 503, True), ("pdf_page_limit", 422, False)])
def test_a_file_that_cannot_be_drawn_says_why(paper, code, status, again):
    c, draft, _drawn = paper

    def refuse(snapshot, **_kw):
        raise pdfseam.PdfFailed(code, again)

    pdfseam.set_renderer(refuse)
    body = pdf(c, draft["id"], status).json()
    assert (body["code"], body["retryable"]) == (code, again) and body["user_message"]
    assert c.get(f"{API}/bills/{draft['id']}").json()["state"] == "draft"


def test_without_an_engine_the_bill_says_so(paper):
    c, draft, _drawn = paper
    pdfseam.set_renderer(pdfseam.UNAVAILABLE)
    assert c.get(f"{API}/bills/{draft['id']}").json()["pdf"] == {"state": "unavailable", "error_code": "pdf_unavailable"}
    assert pdf(c, draft["id"], 503).json()["code"] == "pdf_unavailable"


def test_only_so_many_files_in_a_minute(paper, monkeypatch):
    c, draft, drawn = paper
    for _ in range(energy_limits.PDF_PER_USER):
        pdf(c, draft["id"])
    r = pdf(c, draft["id"], 429)
    assert r.json()["code"] == "rate_limited" and len(drawn) == energy_limits.PDF_PER_USER


def test_who_may_not_see_the_bills_gets_no_file(paper, app):  # noqa: F811
    c, draft, drawn = paper
    bind(c, app[1], "omer", "operator", "installation", "*")
    assert c.get(f"{API}/bills/{draft['id']}/pdf", headers=as_user("omer")).status_code == 403
    pdf(c, "nobody", 404)
    assert drawn == []
