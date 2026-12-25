"""RESIDENT-BANK-AS-PRINTED-2810 (docs/changes/RESIDENT-BANK-AS-PRINTED-2810.md): a resident sees beside a bill that is to pay the payment
details that were printed on that very bill, also after the management changed them; a bill that has none sealed (issued before 2.80, or while the
printing was off) shows today's, as before. The world is tests/resident_bills_world.py; everything here is invented."""
from __future__ import annotations

import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent))

from resident_bills_world import DANA, NOV, OCT, PHONE_A, WATER, build, close  # noqa: E402

from smplwise.services import how_to_pay  # noqa: E402
from smplwise.wire import tenants_resident as TW  # noqa: E402

SETTINGS = "/energy/billing-settings"
PAY = {"text": "אפשר גם במזומן במשרד.", "payee": "ניהול מבנים לדוגמה", "bank": "בנק לדוגמה", "branch": "012", "account": "000123456",
       "link": "https://pay.example.com/bills?site=7", "phone": "03-0000000"}
MOVED = {**PAY, "bank": "בנק אחר לדוגמה", "branch": "045", "account": "000999888"}


@pytest.fixture()
def w(settings, monkeypatch):
    world = build(settings, monkeypatch)
    yield world
    close()


def shown(w, bill: dict, kind: str = "electricity"):
    got = w.get(DANA, f"/{kind}/{bill['id']}")
    assert TW.ResidentBill.model_validate(got).model_dump(mode="json", exclude_unset=True) == got
    return got["how_to_pay"]


def test_a_bill_keeps_the_details_it_was_printed_with(w):
    w.put_pay(PAY)
    old = w.bill(DANA, OCT)
    w.put_pay(MOVED)
    new = w.bill(DANA, NOV)
    w.sign_in(DANA, PHONE_A)
    assert (shown(w, old), shown(w, new)) == (PAY, MOVED)
    w.get(DANA, f"/electricity/{old['id']}/file")
    assert w.drawn[-1]["how_to_pay"] == shown(w, old), "the page and the file say the same"
    w.report(DANA, old["id"])
    assert shown(w, old) == PAY, "a report is not a payment"
    w.paid(old)
    assert shown(w, old) is None


def test_a_water_bill_does_the_same(w, monkeypatch):
    w.turn_water_on(monkeypatch)
    w.put_pay(PAY)
    old = w.water_bill(DANA, OCT)
    w.put_pay(MOVED)
    new = w.water_bill(DANA, NOV)
    w.sign_in(DANA, PHONE_A)
    assert w.api("GET", f"{WATER}/bills/{old['id']}")["snapshot"]["how_to_pay"] == PAY
    assert (shown(w, old, "water"), shown(w, new, "water")) == (PAY, MOVED)


def test_a_bill_without_printed_details_shows_the_ones_of_today(w):
    before = w.bill(DANA, OCT)
    w.put_pay(PAY)
    w.api("PUT", SETTINGS, {"pay_on_paper": False})
    off = w.bill(DANA, NOV)
    w.sign_in(DANA, PHONE_A)
    assert (shown(w, before), shown(w, off)) == (PAY, PAY)
    w.put_pay(MOVED)
    assert (shown(w, before), shown(w, off)) == (MOVED, MOVED)


def test_what_was_printed_stays_when_the_printing_is_turned_off_or_the_details_are_erased(w):
    w.put_pay(PAY)
    bill = w.bill(DANA, OCT)
    w.api("PUT", SETTINGS, {"pay_on_paper": False})
    w.put_pay(dict.fromkeys(PAY, ""))
    w.sign_in(DANA, PHONE_A)
    assert shown(w, bill) == PAY


def test_a_correction_has_the_details_of_the_day_it_was_issued(w):
    w.put_pay(PAY)
    bill = w.bill(DANA, OCT)
    w.put_pay(MOVED)
    again = w.correct(bill)
    w.sign_in(DANA, PHONE_A)
    assert shown(w, again) == MOVED


@pytest.mark.parametrize("sealed", [None, [], "000123456", {}, dict.fromkeys(PAY, ""), {"account": 5}])
def test_a_sealed_section_that_says_nothing_is_no_details(sealed):
    settings = {"how_to_pay": how_to_pay.stored(MOVED)}
    assert how_to_pay.on_bill({"how_to_pay": sealed}, settings) == MOVED
    assert how_to_pay.on_bill({}, {"how_to_pay": how_to_pay.stored(None)}) is None


def test_details_of_two_days_are_not_mixed():
    """What was left empty on the paper stays empty beside the bill."""
    some = {**dict.fromkeys(PAY, ""), "account": "000123456"}
    assert how_to_pay.on_bill({"how_to_pay": some}, {"how_to_pay": how_to_pay.stored(MOVED)}) == some
