"""METER-LEVEL-SPEED-2810: a bill whose consumption is not the difference of its readings says so also when nobody knows why, and says when one of the two
readings is a false number that the meter showed. The worlds, the meters and the hours are the ones of the tests of 2.80; every number is counted by hand."""
from __future__ import annotations

import dataclasses
import datetime as dt
from decimal import Decimal
from types import SimpleNamespace

import pytest
from test_bill_jump_remove_2800 import _account, _meter, _off
from test_bill_removed_and_back_2800 import NEVER, SECOND, Energy, energy_app, water_app, world  # noqa: F401 - the last three are fixtures
from test_bill_review_fixes_2800 import _papers
from test_bill_same_days_2800 import _draft
from test_energy_billing_api import W, w  # noqa: F401 - `w` is the fixture

from smplwise.services import bill_readings
from smplwise.services import energy_billing as eb

FALSE = {"opening": ("קריאת הפתיחה של המונה", "The opening reading of meter"), "closing": ("קריאת הסוף של המונה", "The closing reading of meter"),
         "both": ("קריאות הפתיחה והסוף של המונה", "The opening and closing readings of meter")}


def _says(bill: dict) -> list[tuple[str, str]]:
    """What the bill says of a consumption that is not the difference of its readings, in Hebrew and in English."""
    notes = [n for n in bill["snapshot"]["notes"] if n["code"] in ("reading_difference", "reading_false")]
    return [(n["text_he"], n["text"]) for n in eb.note_texts(notes, "en")]


@pytest.mark.parametrize("false,period,hours,end", [
    ((49, 65, NEVER), None, 240, None),                                            # both readings of the bill are the meter's own
    ((225, 243, NEVER), SECOND, 241, "opening"),                                   # 2 counted by the false numbers, 243 - 224 - 17 = 2 when it is back, and 237
    ((225, 243, NEVER), None, 239, "closing"),                                     # 224, and 15 by the false numbers: together 480
    ((230, 330, NEVER), {"from": "2026-10-11", "to": "2026-10-13"}, 72, "both"),   # three days inside of the false numbers
])
def test_a_false_reading_on_the_paper_is_said_to_be_one(world, monkeypatch, false, period, hours, end):  # noqa: F811
    world.false, world.jumps = [false], []
    world.until(504)
    bill = world.draft(period) if period else world.draft()
    assert bill[world.q] == world.text(hours)
    if end is None:
        assert _says(bill) == []
        return
    [(he, en)] = _says(bill)
    assert he.startswith(FALSE[end][0]) and "שגוי" in he and "כיול" not in he and "הפרש הקריאות" in he
    assert en.startswith(FALSE[end][1]) and "false number" in en and "calibration" not in en
    assert all(FALSE[end][0] in text for text in _papers(bill["snapshot"], monkeypatch)), "the paper and the PDF print it"


def test_it_is_not_said_before_the_meter_is_back(world):  # noqa: F811
    """Until then nobody knows which of the numbers are false."""
    world.false, world.jumps = [(225, 265, NEVER)], []
    world.until(262)
    bill = world.draft()
    assert "reading_false" not in [n["code"] for n in bill["snapshot"]["notes"]]
    world.until(504)
    [(he, _en)] = _says(world.again(bill))
    assert he.startswith(FALSE["closing"][0])


def test_a_calibration_does_not_explain_a_false_reading(energy_app):  # noqa: F811
    one = Energy(energy_app)
    one.false = [(225, 243, NEVER)]
    one.until(504)
    one.ok(one.c.post(f"{one.api}/meters/{one.mid}/calibrations", json={"effective_date": "2026-10-01", "factor": "1.1", "note": "checked"}))
    [(he, _en)] = _says(one.draft())
    assert he.startswith(FALSE["closing"][0]) and "כיול" not in he


# ---------------------------------------------------------------- nobody knows why

def _differs(w: W, monkeypatch, factor: str) -> None:  # noqa: F811
    counted = w.r.consumption

    def consumption(mid: str, a: dt.datetime, b: dt.datetime):
        c = counted(mid, a, b)
        return dataclasses.replace(c, wh=int(c.wh * Decimal(factor))) if mid == "m1" and c.wh is not None else c

    monkeypatch.setattr(w.r, "consumption", consumption)


def test_a_difference_without_a_cause_is_said_without_a_cause(w, monkeypatch):  # noqa: F811
    """1,050 kWh between the readings, and two hundredths more in the bill, with no calibration, no manual reading and no false number."""
    _differs(w, monkeypatch, "1.02")
    _meter(w)
    d = _draft(w, _account(w)["id"])
    [(he, en)] = _says(d)
    assert d["kwh"] == "1071.00" and "(1071.00 קוט״ש) שונה מהפרש הקריאות (1050.00 קוט״ש). החיוב לפי הצריכה שנמדדה." in he and "בגלל" not in he
    assert "(1071.00 kWh) differs from the difference of its readings (1050.00 kWh). The bill" in en and "because" not in en
    [(he, en)] = _says(_off(w, d))
    assert "שונה ב-21.00 קוט״ש מהפרש הקריאות. החיוב" in he and "differs by 21.00 kWh from the difference of its readings. The bill" in en
    assert he.startswith("מלבד מה שהורד בגלל קפיצה שגויה") and "כיול" not in he and "calibration" not in en
    # `_papers` takes every patch back, so it is the last
    assert all("שונה מהפרש הקריאות" in text and "כיול" not in text for text in _papers(d["snapshot"], monkeypatch))


def test_an_ordinary_bill_does_not_look_for_false_numbers(monkeypatch):
    """Nearly every bill: the consumption is the end less the beginning, and there is nothing to explain."""
    asked: list[str] = []
    monkeypatch.setattr(bill_readings, "returns", lambda _p, mid, _since: asked.append(mid) or [])
    end = lambda value: SimpleNamespace(reading_wh=Decimal(value), at=dt.datetime(2026, 10, 1, tzinfo=dt.UTC))  # noqa: E731
    for wh, looks in ((240, []), (239, ["m1"])):
        window = SimpleNamespace(start=end(1_000), end=end(1_240), wh=Decimal(wh))
        assert (eb.false_numbers(None, "m1", window), asked) == ([], looks)
