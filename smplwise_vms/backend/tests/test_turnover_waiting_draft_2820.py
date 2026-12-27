"""TURNOVER-WAITING-DRAFT-2820: a customer left before, and his last bill is still a draft because the automatic issue went wrong. Who enters the next
customer later is told that it waits, and why."""
from __future__ import annotations

from test_customer_turnover_2780 import w  # noqa: F401 - `w` is the fixture

from smplwise.services import before_issue
from smplwise.services import bill_ledger as bl
from smplwise.services import energy_billing as eb


def _left(w) -> str:  # noqa: F811
    """He left, and nobody entered. Returns his last bill, a draft that nothing holds."""
    final = w.save(next=None, starts_on=None, ends_on="2026-09-05", accept=True)["finals"][0]["bill_id"]
    assert w.preview()["missing"] == []
    return final


def _held(w, final: str, *why: str) -> None:  # noqa: F811
    with w.db.connection() as conn:
        bl.event(eb.KIND, conn, final, before_issue.HELD, None, {"why": list(why)})


def test_a_last_bill_whose_automatic_issue_went_wrong_is_told(w):  # noqa: F811
    final = _left(w)
    with w.db.connection() as conn:
        assert before_issue.failed(eb.KIND, conn, final) == before_issue.AUTO_FAILED
    p = w.preview()
    assert p["blockers"] == [] and [(i["code"], i["bill_id"]) for i in p["missing"]] == [("final_failed", final)]
    text = p["missing"][0]["text"]
    assert "מחכה לאישור: בהפקה האוטומטית הייתה תקלה" in text and "קריאה חריגה" not in text


def test_a_reading_to_approve_is_told_before_the_failure(w):  # noqa: F811
    """As on the bill itself (before_issue.waiting): one sentence, about what a person has to decide."""
    final = _left(w)
    _held(w, final, before_issue.CLIMB, before_issue.AUTO_FAILED)
    assert [i["code"] for i in w.preview()["missing"]] == ["final_waits"]
