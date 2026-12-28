"""TURNOVER-WAITS-WHY-2830: a customer left before, and his last bill waits because its days are on a bill of somebody else, or because a payment was marked for them
already. Who enters the next customer later is told that it waits and why, until that is not so any more."""
from __future__ import annotations

import json
import uuid
from typing import get_args

import pytest
from test_customer_turnover_2780 import w  # noqa: F401 - `w` is the fixture
from test_turnover_seal_2790 import ENERGY

from smplwise.services import before_issue
from smplwise.services import bill_ledger as bl
from smplwise.services import bill_same_days as same_days
from smplwise.services import energy_billing as eb
from smplwise.wire.energy_billing import EnergyBillSummary

LAST = {"from": "2026-09-01", "to": "2026-09-05"}


def _left(w) -> str:  # noqa: F811
    """He left on 5 September, and nobody entered. Returns his last bill, a draft that nothing holds."""
    return w.save(next=None, starts_on=None, ends_on=LAST["to"], accept=True)["finals"][0]["bill_id"]


def _automatic(w, bill_id: str, *more: str) -> str | None:  # noqa: F811
    """The automatic run looks at the draft as it does before every issue, and holds it for what it finds. Returns what the list of bills says."""
    with w.db.connection() as conn:
        bill = bl.get_bill(eb.KIND, conn, bill_id)
        billed, parts = same_days.billed(eb.KIND, conn, bill, json.loads(bill["snapshot_json"]))
        found = before_issue.Found(billed, parts=parts, payments=bl.payments_left(eb.KIND, conn, bill))
        assert found.why, "it finds nothing"
        if more:
            bl.event(eb.KIND, conn, bill_id, before_issue.HELD, None, {"why": [*found.why, *more]})
        else:
            before_issue.hold(eb.KIND, conn, bill_id, found)
    return w.ask("GET", f"{ENERGY}/bills/{bill_id}")["waits_for"]


def _of_a_neighbour(w) -> dict:  # noqa: F811
    """The same meter, all of it, on an issued bill of another customer for the same days."""
    other = w.account(w.customer("שכן לדוגמה"), "[מונה 5]", name="חשמל שכן", first=LAST["from"])
    return w.issue(w.draft(other["id"], LAST))


def _void(w, bill: dict) -> None:  # noqa: F811
    w.ask("POST", f"{ENERGY}/bills/{bill['id']}/void", {"row_version": bill["row_version"], "reason": "טעות"})


def _paid_and_voided(w, final: str) -> str:  # noqa: F811
    """The last bill was paid, corrected, and the correction was cancelled. Returns the draft that the automatic run made again for the same days."""
    bill = w.issue(w.ask("GET", f"{ENERGY}/bills/{final}"))
    w.ask("POST", f"{ENERGY}/bills/{bill['id']}/paid", {"row_version": bill["row_version"]})
    fix = w.ask("POST", f"{ENERGY}/bills/{bill['id']}/correct", {"client_request_id": uuid.uuid4().hex}, expect=201)
    _void(w, w.issue(fix))
    again = w.draft(w.acc["id"], LAST)["id"]
    with w.db.connection() as conn:
        conn.execute("UPDATE energy_bills SET origin = 'auto' WHERE id = ?", (again,))
    return again


def _told(w) -> list[tuple[str, str | None]]:  # noqa: F811
    p = w.preview()
    assert p["blockers"] == [], "the turnover does not wait for it"
    return [(i["code"], i.get("bill_id")) for i in p["missing"]]


def test_the_days_are_on_a_bill_of_somebody_else(w):  # noqa: F811
    final = _left(w)
    other = _of_a_neighbour(w)
    assert _told(w) == [], "nothing was tried yet"
    assert _automatic(w, final) == "billed_days"
    assert _told(w) == [("final_billed_days", final)]
    text = w.preview()["missing"][0]["text"]
    assert "מחכה לאישור: המונה כבר חויב בימים האלה בחשבון אחר" in text and "קריאה חריגה" not in text
    assert "שכן" not in text and other["number"] not in text, "whoever is on the other bill is not named"
    _void(w, other)
    assert _told(w) == [], "it was cancelled, so nothing waits for it"


def test_a_payment_was_marked_for_the_days(w):  # noqa: F811
    again = _paid_and_voided(w, _left(w))
    assert _automatic(w, again) == "payment_marked"
    assert _told(w) == [("final_payment_marked", again)]
    text = w.preview()["missing"][0]["text"]
    assert "מחכה לאישור: על הימים האלה כבר סומן תשלום" in text and "קריאה חריגה" not in text


def test_it_is_confirmed_as_every_line_there_and_the_next_customer_enters(w):  # noqa: F811
    final = _left(w)
    _of_a_neighbour(w)
    _automatic(w, final)
    w.save(expect=409)  # it is said first
    w.save(accept=True)
    assert w.accounts(w.next_card())[0]["status"] == "active"
    assert w.ask("GET", f"{ENERGY}/bills/{final}")["state"] == "draft"


@pytest.mark.parametrize("more", [before_issue.CLIMB, before_issue.AUTO_FAILED])
def test_one_sentence_the_one_of_the_list_of_bills(w, more):  # noqa: F811
    """When something else holds it too, the list of bills says the days first (before_issue.waiting), and so does the turnover."""
    final = _left(w)
    _of_a_neighbour(w)
    assert _automatic(w, final, more) == "billed_days"
    assert _told(w) == [("final_billed_days", final)]


def test_every_reason_that_a_bill_waits_for_has_a_sentence(w, monkeypatch):  # noqa: F811
    """A reason that is added later may not be silent here again."""
    reasons = get_args(get_args(EnergyBillSummary.model_fields["waits_for"].annotation)[0])
    assert {"billed_days", "payment_marked", "auto_failed"} <= set(reasons)
    final = _left(w)
    silent = []
    for why in reasons:
        monkeypatch.setattr(before_issue, "waits_for", lambda *_a, why=why: why)
        if [bill for _code, bill in _told(w)] != [final]:
            silent.append(why)
    assert silent == []
