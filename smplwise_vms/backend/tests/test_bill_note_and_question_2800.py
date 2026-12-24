"""BILL-SAME-DAYS-WARN-2800 beside METER-FALSE-READING-2790: a jump of a meter is said in a note on the bill and in the question before it is issued.
Both name the same meter, the same moment, the same quantity, and whether it was counted."""
from __future__ import annotations

from typing import Any

import pytest
import test_water_billing_s3 as s3
from test_meter_false_reading_2790 import ENERGY, WATER_FALSE, app, field, pour, w, water  # noqa: F401 - the fixtures

KIND = {"jump_counted": "jump", "jump_not_counted": "uncounted"}


def both(bill: dict[str, Any], told: dict[str, Any]) -> list[tuple[str, str]]:
    """The jumps of the question as (kind, quantity), after each was found in the notes too, and no other."""
    notes = sorted((n["at"], n["meter_id"], KIND[n["code"]], n["text_he"]) for n in bill["snapshot"]["notes"] if n["code"] in KIND)
    asked = sorted((r["at"], r["meter"]["id"], r["kind"], r["amount"]) for r in told["readings"] if r["kind"] in KIND.values())
    assert [n[:3] for n in notes] == [r[:3] for r in asked], (notes, asked)
    assert all(amount in text for (*_same, text), (*_same_too, amount) in zip(notes, asked, strict=True)), (notes, asked)
    return [(kind, amount) for _at, _meter, kind, amount in asked]


@pytest.mark.parametrize(("wrong", "said"), [
    (lambda f, k: f.true() + 40 if k >= 100 else None, [("jump", "41.00")]),
    (lambda f, k: 0.0 if k < 2 else None, [("uncounted", "150002.00")]),
], ids=["counted", "not-counted"])
def test_an_electricity_bill_and_its_question_say_the_same_jump(field, wrong, said):  # noqa: F811
    field.wrong = lambda k: wrong(field, k)
    if wrong(field, 0) is not None:
        field.put(1, energy="0.0")
    account = field.account()
    field.minutes(24 * 60 + 15)
    bill = field.bill(account, 1)
    assert both(bill, field.get(f"{ENERGY}/bills/{bill['id']}/before-issue")) == said


def test_a_water_bill_and_its_question_say_the_same_jump(water, monkeypatch):  # noqa: F811
    """A number that rises by 510 m3 in one hour and stays there. Two hours of half of it, as here before METER-LEVEL-MEMORY-2800, are no jump any more: the
    way back to its own level is not counted."""
    c, settings, mid, account = water
    monkeypatch.setitem(WATER_FALSE, "more", lambda v: v + 510_000_000)
    pour(settings, mid, s3.local(9, 1), s3.local(10, 1), dict.fromkeys(range(400, 721), "more"))
    bill = s3.bill(c, account)
    [(kind, amount)] = both(bill, c.get(f"{s3.API}/bills/{bill['id']}/before-issue").json())
    assert kind == "jump" and float(amount) == pytest.approx(510.0, abs=0.2)
