"""BILL-PAID-AMOUNT-2830 (docs/changes/BILL-PAID-AMOUNT-2830.md): how much was paid, and taking a payment back.

Every sum here is by hand, in whole agorot. A payment is never deleted and never moved to another bill; a bill that was marked as paid before
there was a sum says that the sum was not written, and no sum is made up for it."""
from __future__ import annotations

import json
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent))

from resident_bills_world import DANA, NOV, OCT, WATER, build, close, crid  # noqa: E402

TABLES = {"/energy": "energy", WATER: "water"}
KINDS = {"/energy": "electricity", WATER: "water"}
BOTH = pytest.mark.parametrize("base", ["/energy", WATER], ids=["electricity", "water"])


@pytest.fixture()
def w(settings, monkeypatch):
    world = build(settings, monkeypatch)
    world.turn_water_on(monkeypatch)
    yield world
    close()


def of(w, base: str, bill: dict, total: str) -> dict:
    w.sql(f"UPDATE {TABLES[base]}_bills SET total = ? WHERE id = ?", total, bill["id"])
    return bill


def bill(w, base: str, total: str = "100.00", period=OCT) -> dict:
    return of(w, base, w.bill(DANA, period) if base == "/energy" else w.water_bill(DANA, period), total)


def now(w, base: str, b: dict) -> dict:
    return w.api("GET", f"{base}/bills/{b['id']}")


def pay(w, base: str, b: dict, amount: str | None, expect: int = 200, **more) -> dict:
    body = {"at": "2026-12-09", "before_issue": True, "client_request_id": crid(), **({"amount": amount} if amount is not None else {}), **more}
    return w.api("POST", f"{base}/bills/{b['id']}/paid", body, expect)


def take_back(w, base: str, b: dict, payment: str, expect: int = 200, **body) -> dict:
    return w.api("POST", f"{base}/bills/{b['id']}/payments/{payment}/cancel", {"reason": "נרשם בחשבון הלא נכון", **body}, expect)


def sums(b: dict) -> tuple:
    p = b["payments"]
    return b["state"], p["received"], p["left"], p["over"]


def resident(w, base: str, b: dict) -> dict:
    if DANA not in w.phones:
        from resident_bills_world import PHONE_A
        w.sign_in(DANA, PHONE_A)
    [seen] = [x for x in w.get(DANA)["items"] if x["id"] == b["id"] and x["kind"] == KINDS[base]]
    return seen


# ---------------------------------------------------------------- how much

@BOTH
def test_the_whole_sum_marks_the_bill_as_paid(w, base):
    b = pay(w, base, bill(w, base), "100.00", reference="העברה 7")
    assert sums(b) == ("paid", "100.00", "0.00", "0.00")
    [p] = b["payments"]["items"]
    assert (p["direction"], p["amount"], p["on"], p["reference"], p["cancelled"]) == ("in", "100.00", "2026-12-09", "העברה 7", None)
    assert p["by"] and p["at"]


@BOTH
def test_a_part_leaves_the_bill_open_for_the_rest(w, base):
    """100.00 - 40.00 = 60.00, then 60.00 - 60.00 = 0."""
    b = bill(w, base)
    due = now(w, base, b)["due_date"]
    part = pay(w, base, b, "40.00")
    assert (sums(part), part["due_date"]) == (("issued", "40.00", "60.00", "0.00"), due)
    assert sums(pay(w, base, b, "60.00")) == ("paid", "100.00", "0.00", "0.00")


@BOTH
def test_more_than_the_sum_is_a_credit_and_goes_to_no_other_bill(w, base):
    other = bill(w, base, "80.00", NOV)
    assert sums(pay(w, base, bill(w, base), "110.00")) == ("paid", "110.00", "0.00", "10.00")
    assert sums(now(w, base, other)) == ("issued", "0.00", "80.00", "0.00")


@BOTH
def test_agorot_are_whole(w, base):
    """0.10 + 0.20 is 0.30 exactly."""
    b = bill(w, base, "0.30")
    assert sums(pay(w, base, b, "0.10")) == ("issued", "0.10", "0.20", "0.00")
    assert sums(pay(w, base, b, "0.20")) == ("paid", "0.30", "0.00", "0.00")


@BOTH
@pytest.mark.parametrize("amount", ["0", "0.00", "-5", "1.234", "", " ", "1e3", "NaN", "Infinity", "אלף"])
def test_what_is_no_sum_of_money_is_refused_and_nothing_is_written(w, base, amount):
    b = bill(w, base)
    assert pay(w, base, b, amount, 422)["code"] == "validation"
    assert (now(w, base, b)["state"], now(w, base, b)["payments"]["items"]) == ("issued", [])


@BOTH
def test_pressed_twice_it_is_written_once(w, base):
    b, one = bill(w, base), crid()
    pay(w, base, b, "40.00", client_request_id=one)
    assert sums(pay(w, base, b, "40.00", client_request_id=one)) == ("issued", "40.00", "60.00", "0.00")
    assert len(now(w, base, b)["payments"]["items"]) == 1
    pay(w, base, b, "50.00", 409, client_request_id=one)
    assert now(w, base, b)["payments"]["received"] == "40.00"


@BOTH
def test_the_press_that_paid_the_bill_is_answered_again_too(w, base):
    b, one = bill(w, base), crid()
    pay(w, base, b, "100.00", client_request_id=one)
    assert sums(pay(w, base, b, "100.00", client_request_id=one)) == ("paid", "100.00", "0.00", "0.00")


@BOTH
def test_two_people_at_once_are_not_two_payments(w, base):
    b = bill(w, base)
    version = now(w, base, b)["row_version"]
    pay(w, base, b, "100.00", row_version=version)
    assert pay(w, base, b, "100.00", 409, row_version=version)["code"] == "revision_conflict"


# ---------------------------------------------------------------- without a sum

@BOTH
def test_a_mark_without_a_sum_makes_none_up(w, base):
    b = bill(w, base)
    w.paid(b, base)  # as every bill was marked until now
    p = now(w, base, b)["payments"]
    assert (now(w, base, b)["state"], p["items"], p["received"], p["left"], p["over"], p["recorded"]) == ("paid", [], None, None, None, False)


@BOTH
def test_a_mark_without_a_sum_can_be_taken_back(w, base):
    b = bill(w, base)
    w.paid(b, base)
    assert w.api("POST", f"{base}/bills/{b['id']}/paid/cancel", {"reason": " "}, 422)["code"] == "reason_required"
    back = w.api("POST", f"{base}/bills/{b['id']}/paid/cancel", {"reason": "נלחץ בטעות"})
    assert (sums(back), back["paid"]) == (("issued", "0.00", "100.00", "0.00"), None)
    [e] = [e for e in w.api("GET", f"{base}/bills/{b['id']}/events")["items"] if e["action"] == "payment_cancelled"]
    assert (e["details"]["reason"], e["details"]["on"], e["actor"]["kind"]) == ("נלחץ בטעות", "2026-12-09", "user")


# ---------------------------------------------------------------- taking a payment back

@BOTH
def test_a_payment_is_taken_back_with_a_reason_and_stays_written(w, base):
    b = bill(w, base)
    [p] = pay(w, base, b, "100.00")["payments"]["items"]
    assert take_back(w, base, b, p["id"], 422, reason="")["code"] == "reason_required"
    back = take_back(w, base, b, p["id"])
    assert sums(back) == ("issued", "0.00", "100.00", "0.00")
    [was] = back["payments"]["items"]
    assert (was["id"], was["amount"], was["cancelled"]["reason"]) == (p["id"], "100.00", "נרשם בחשבון הלא נכון")
    assert was["cancelled"]["by"] and was["cancelled"]["at"]
    take_back(w, base, b, p["id"], 409)
    assert sums(pay(w, base, b, "100.00")) == ("paid", "100.00", "0.00", "0.00")


@BOTH
def test_a_bill_that_was_sent_goes_back_to_sent(w, base):
    b = bill(w, base)
    w.api("POST", f"{base}/bills/{b['id']}/sent", {"how": "email"})
    [p] = pay(w, base, b, "100.00")["payments"]["items"]
    assert take_back(w, base, b, p["id"])["state"] == "sent"


@BOTH
def test_a_payment_of_another_bill_is_not_found(w, base):
    b, other = bill(w, base), bill(w, base, "80.00", NOV)
    [p] = pay(w, base, b, "100.00")["payments"]["items"]
    take_back(w, base, other, p["id"], 404)
    assert sums(now(w, base, b))[0] == "paid"


# ---------------------------------------------------------------- the bill is corrected or voided

@BOTH
def test_a_correction_counts_what_was_received_and_not_the_sum_of_the_bill(w, base):
    """100.00, 110.00 received, 90.00 now: 90 - 110 = -20.00, to refund."""
    b = bill(w, base)
    pay(w, base, b, "110.00")
    second = of(w, base, w.correct(b, base), "90.00")
    assert resident(w, base, second)["corrected"]["difference"] == "-20.00"


@BOTH
def test_a_part_that_was_paid_is_not_lost_when_the_bill_is_corrected(w, base):
    """100.00, 40.00 received, 120.00 now: 120 - 40 = 80.00 are left, by the day of the bill."""
    b = bill(w, base)
    pay(w, base, b, "40.00")
    second = of(w, base, w.correct(b, base), "120.00")
    assert (sums(now(w, base, second)), bool(now(w, base, second)["due_date"])) == (("issued", "40.00", "80.00", "0.00"), True)


@BOTH
def test_a_refund_is_written_as_money_that_went_back(w, base):
    """100.00 paid, 70.00 now: 30.00 went back, and nothing is left on either side."""
    b = bill(w, base)
    pay(w, base, b, "100.00")
    second = of(w, base, w.correct(b, base), "70.00")
    done = pay(w, base, second, "30.00")
    assert (sums(done), [(p["direction"], p["amount"]) for p in done["payments"]["items"]]) == (("paid", "70.00", "0.00", "0.00"), [("in", "100.00"), ("out", "30.00")])


@BOTH
def test_before_a_partly_paid_bill_is_voided_the_part_is_said(w, base):
    b = bill(w, base)
    pay(w, base, b, "40.00")
    [said] = w.api("GET", f"{base}/bills/{b['id']}/before-issue")["payments"]
    assert (said["number"], said["total"], said["received"]) == (b["number"], "40.00", True)


# ---------------------------------------------------------------- the lists and the resident

def test_the_tiles_count_the_money_and_not_the_bills(w):
    """100.00 with 40.00 received and 80.00 with nothing: 60 + 80 = 140.00 open, 40.00 received."""
    pay(w, WATER, bill(w, WATER), "40.00")
    bill(w, WATER, "80.00", NOV)
    tiles = w.api("GET", f"{WATER}/bills")["sums"]
    assert (tiles["open"], tiles["paid"]) == ("140.00", "40.00")


@BOTH
def test_the_resident_sees_what_arrived_and_what_is_left(w, base):
    b = bill(w, base)
    [p] = pay(w, base, b, "40.00", reference="פנימי 12")["payments"]["items"]
    seen = resident(w, base, b)
    assert (seen["state"], seen["received"], seen["left"], seen["can_report"]) == ("to_pay", "40.00", "60.00", True)
    take_back(w, base, b, p["id"])
    after = resident(w, base, b)
    assert (after["received"], after["left"], after["payment_cancelled"]) == ("0.00", "100.00", True)
    said = json.dumps(after, ensure_ascii=False)
    assert "נרשם בחשבון הלא נכון" not in said and "פנימי 12" not in said and p["by"] not in said
