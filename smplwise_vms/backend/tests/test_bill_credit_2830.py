"""BILL-CREDIT-NEXT-2830 (docs/changes/BILL-CREDIT-NEXT-2830.md): what was paid above a bill comes off the next one.

Every sum is by hand. November is 720 hours: 720 kWh x 0.50 = 360.00 + 64.80 VAT = 424.80, and 36 m3 = 367.20 + 183.60 + 66.10 + 33.05 VAT = 649.95.
The parking space (half a kW) is 360 kWh = 180.00 + 32.40 = 212.40. The first bill is always 100.00, so 110.00 received leaves 10.00."""
from __future__ import annotations

import json
import re
import sys
import threading
from decimal import Decimal
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent))

from resident_bills_world import DANA, ELI, NOV, NOW, OCT, PARKING, WATER, build, close, crid  # noqa: E402
from test_bill_payments_backup_2830 import archive, restore, written  # noqa: E402
from test_bill_paid_amount_2830 import BOTH, TABLES, bill, now, of, pay, resident, take_back  # noqa: E402

NEXT = {"/energy": "424.80", WATER: "649.95"}
LEFT = {"/energy": "414.80", WATER: "639.95"}  # less 10.00


@pytest.fixture()
def w(settings, monkeypatch):
    world = build(settings, monkeypatch)
    world.turn_water_on(monkeypatch)
    yield world
    close()


def draft(w, base: str, name: str = DANA, period=NOV) -> dict:
    return w.bill(name, period, issue=False) if base == "/energy" else w.water_bill(name, period, issue=False)


def issue(w, base: str, name: str = DANA, period=NOV) -> dict:
    return w.issue(draft(w, base, name, period), base)


def over(w, base: str, received: str = "110.00") -> dict:
    """October, 100.00, and what was received for it."""
    return pay(w, base, bill(w, base), received)


def credit(b: dict) -> list[tuple]:
    return [(x["number"], x["amount"]) for x in (b["credit"] or {"items": []})["items"]]


def used(w) -> int:
    with w.g.db.connection(mode="read") as conn:
        return conn.execute("SELECT COALESCE(SUM(amount_agorot), 0) FROM bill_payments WHERE credit_use IS NOT NULL AND direction = 'in' AND cancelled_at IS NULL").fetchone()[0]


def actions(w, base: str, b: dict) -> list[str]:
    return [e["action"] for e in w.api("GET", f"{base}/bills/{b['id']}/events")["items"]]


def show_only(w) -> None:
    w.api("PUT", "/energy/billing-settings", {"overpaid": "show"})


# ---------------------------------------------------------------- the next bill

@BOTH
def test_what_was_paid_above_a_bill_comes_off_the_next_one(w, base):
    first = over(w, base)
    d = draft(w, base)
    assert (d["total"], credit(d), d["credit"]["to_pay"]) == (NEXT[base], [(first["number"], "10.00")], LEFT[base]), "the draft says what is expected"
    assert (used(w), now(w, base, first)["payments"]["over"]) == (0, "10.00"), "and takes nothing"
    second = w.issue(d, base)
    assert (second["state"], second["total"], second["payments"]["left"]) == ("issued", NEXT[base], LEFT[base]), "the bill and its VAT are whole"
    assert (credit(second), second["credit"]["total"], second["credit"]["to_pay"]) == ([(first["number"], "10.00")], "10.00", LEFT[base])
    p = second["payments"]
    assert (p["received"], p["credit_in"], p["over"]) == ("0.00", "10.00", "0.00"), "no money came in"
    p = now(w, base, first)["payments"]
    assert (p["received"], p["credit_out"], p["left"], p["over"]) == ("110.00", "10.00", "0.00", "0.00")
    assert [(x["direction"], x["amount"], x["credit"] and x["credit"]["number"]) for x in p["items"]] == [("in", "110.00", None), ("out", "10.00", second["number"])]
    assert pay(w, base, second, LEFT[base])["state"] == "paid"


@BOTH
def test_a_mark_without_a_sum_makes_no_credit(w, base):
    pay(w, base, bill(w, base), None)
    assert issue(w, base)["credit"] is None


def test_it_is_taken_once_also_by_another_group_of_meters(w):
    """10.00 come off November of the flat, and nothing is left for November of the parking space."""
    over(w, "/energy")
    w.parking()
    flat, parking = issue(w, "/energy"), issue(w, "/energy", PARKING)
    assert (flat["payments"]["left"], parking["credit"], parking["payments"]["left"]) == ("414.80", None, "212.40")


def test_another_group_of_meters_of_the_customer_gets_it_when_it_is_next(w):
    over(w, "/energy")
    w.parking()
    assert issue(w, "/energy", PARKING)["payments"]["left"] == "202.40"
    assert issue(w, "/energy")["credit"] is None


def test_a_bill_is_not_below_zero_and_the_rest_goes_on(w):
    """556.80 received for 100.00: 456.80 over. November 424.80 comes to 0.00, 32.00 are left, and 212.40 - 32.00 = 180.40."""
    first = over(w, "/energy", "556.80")
    second = issue(w, "/energy")
    assert (second["state"], second["credit"]["total"], second["credit"]["to_pay"], second["payments"]["left"]) == ("paid", "424.80", "0.00", "0.00")
    assert "credit_covered" in actions(w, "/energy", second)
    assert now(w, "/energy", first)["payments"]["over"] == "32.00"
    w.parking()
    third = issue(w, "/energy", PARKING)
    assert (credit(third), third["payments"]["left"]) == ([(first["number"], "32.00")], "180.40")


def test_the_oldest_goes_first(w):
    """400.00 since 1.12 and 50.00 since 5.12: 424.80 = 400.00 + 24.80, and 25.20 are left of the second. Both bills were issued before either was paid."""
    w.parking()
    flat, parking = bill(w, "/energy"), of(w, "/energy", w.bill(PARKING, OCT), "100.00")
    a = pay(w, "/energy", flat, "500.00", at="2026-12-01")
    b = pay(w, "/energy", parking, "150.00", at="2026-12-05")
    second = issue(w, "/energy")
    assert credit(second) == [(a["number"], "400.00"), (b["number"], "24.80")]
    assert now(w, "/energy", b)["payments"]["over"] == "25.20"


@BOTH
def test_electricity_never_pays_for_water(w, base):
    over(w, base)
    assert issue(w, WATER if base == "/energy" else "/energy")["credit"] is None


@BOTH
def test_the_next_customer_gets_nothing_of_the_one_before(w, base):
    first = over(w, base)
    w.hand((w.accounts if base == "/energy" else w.waters)[DANA], ELI, base)
    assert (issue(w, base)["credit"], now(w, base, first)["payments"]["over"]) == (None, "10.00")


# ---------------------------------------------------------------- the moment of the issue

@BOTH
def test_a_credit_that_came_after_the_draft_is_shown_before_the_issue(w, base):
    first, d = bill(w, base), draft(w, base)
    pay(w, base, first, "110.00")
    no = w.api("POST", f"{base}/bills/{d['id']}/issue", {"row_version": d["row_version"], "client_request_id": crid()}, 409)
    assert (no["code"], used(w)) == ("draft_stale", 0)
    d = now(w, base, d)
    assert d["credit"]["to_pay"] == LEFT[base]
    assert w.issue(d, base)["payments"]["left"] == LEFT[base]


@BOTH
def test_a_credit_that_is_gone_since_the_draft_too(w, base):
    first = over(w, base)
    d = draft(w, base)
    take_back(w, base, first, first["payments"]["items"][0]["id"])
    w.api("POST", f"{base}/bills/{d['id']}/issue", {"row_version": d["row_version"], "client_request_id": crid()}, 409)
    assert w.issue(now(w, base, d), base)["payments"]["left"] == NEXT[base]


@BOTH
def test_the_automatic_issue_takes_what_there_is_at_that_moment(w, base):
    from smplwise.services import energy_billing as eb
    from smplwise.services import water_billing as wb

    over(w, base)
    account = (w.accounts if base == "/energy" else w.waters)[DANA]["id"]
    w.sql(f"UPDATE {TABLES[base]}_accounts SET created_at = '2026-09-20T00:00:00Z', auto_mode = 'issue' WHERE id = ?", account)
    eb.auto_generate(w.g.db, now=NOW) if base == "/energy" else wb.auto_generate(w.g.db, w.g.settings, now=NOW)
    [second] = [b for b in w.api("GET", f"{base}/bills?account_id={account}")["items"] if b["period"]["from"] == NOV[0]]
    second = now(w, base, second)
    assert (second["state"], second["payments"]["left"], second["credit"]["total"]) == ("issued", LEFT[base], "10.00")


@pytest.mark.parametrize("name", ["energy", "water"])
def test_the_automatic_issue_goes_by_the_state_then_and_not_by_the_computation(w, name):
    """The bill was computed with 10.00 to take off, and they were taken by another one before it was written."""
    from smplwise.services import bill_credit
    from smplwise.services import energy_billing as eb
    from smplwise.services import water_billing as wb

    base, kind = ("/energy", eb.KIND) if name == "energy" else (WATER, wb.KIND)
    first, d = over(w, base), draft(w, base)
    pay(w, base, first, "10.00")  # it went back to the customer
    with w.g.db.connection() as conn:
        row = conn.execute(f"SELECT * FROM {name}_bills WHERE id = ?", (d["id"],)).fetchone()
        snap = json.loads(row["snapshot_json"])
        assert snap["credit"]["total"] == "10.00"
        bill_credit.refresh(kind, conn, row, snap)
        assert "credit" not in snap


def test_two_bills_at_once_never_take_the_same_credit(w):
    """The flat and the parking space are issued by two people at the same moment. One takes the 10.00, and the other is asked to look again."""
    over(w, "/energy")
    w.parking()
    drafts = [draft(w, "/energy"), draft(w, "/energy", PARKING)]
    assert [d["credit"]["total"] for d in drafts] == ["10.00", "10.00"], "both expected it"
    gate, codes = threading.Barrier(2), {}

    def press(d: dict) -> None:
        gate.wait()
        codes[d["id"]] = w.g.c.post(f"/api/v1/energy/bills/{d['id']}/issue", json={"row_version": d["row_version"], "client_request_id": crid()}).status_code

    threads = [threading.Thread(target=press, args=(d,)) for d in drafts]
    [t.start() for t in threads]
    [t.join() for t in threads]
    assert (sorted(codes.values()), used(w)) == ([200, 409], 1000)
    [again] = [d for d in drafts if codes[d["id"]] == 409]
    assert (w.issue(now(w, "/energy", again))["credit"], used(w)) == (None, 1000)


# ---------------------------------------------------------------- the setting

@BOTH
def test_the_setting_shows_it_only(w, base):
    assert w.api("GET", "/energy/billing-settings")["overpaid"] == "next_bill", "the default"
    first = over(w, base)
    show_only(w)
    second = issue(w, base)
    assert (second["credit"], second["payments"]["left"], now(w, base, first)["payments"]["over"]) == (None, NEXT[base], "10.00")
    w.api("PUT", "/energy/billing-settings", {"overpaid": "next_bill"})
    assert now(w, base, second)["payments"]["left"] == NEXT[base], "a bill that was issued does not change"


def test_the_setting_has_two_values(w):
    w.api("PUT", "/energy/billing-settings", {"overpaid": "maybe"}, 422)


@BOTH
def test_a_credit_of_a_correction_is_only_shown(w, base):
    """110.00 received for 100.00, corrected to 90.00: 20.00 to refund, by a person."""
    second = of(w, base, w.correct(over(w, base), base), "90.00")
    assert now(w, base, second)["payments"]["to_refund"] == "20.00"
    assert issue(w, base)["credit"] is None


# ---------------------------------------------------------------- the bill that took it is voided or corrected

@BOTH
def test_a_void_gives_it_back_and_the_next_bill_takes_it(w, base):
    first = over(w, base)
    second = issue(w, base)
    assert "payments" not in w.api("GET", f"{base}/bills/{second['id']}/before-issue"), "no payment is lost by the void"
    w.api("POST", f"{base}/bills/{second['id']}/void", {"reason": "טעות"})
    assert (used(w), now(w, base, first)["payments"]["over"]) == (0, "10.00")
    assert (issue(w, base)["payments"]["left"], used(w)) == (LEFT[base], 1000)


@BOTH
def test_a_correction_keeps_it_and_takes_no_other(w, base):
    first = over(w, base)
    second = w.correct(issue(w, base), base)
    assert (second["payments"]["left"], second["payments"]["credit_in"], used(w)) == (LEFT[base], "10.00", 1000)
    assert now(w, base, first)["payments"]["over"] == "0.00"


@BOTH
def test_a_correction_that_is_smaller_than_the_credit_gives_the_rest_back(w, base):
    """The whole bill was covered. Corrected to 100.00 it needs 100.00 of it, and the rest is of the first bill again."""
    from smplwise.services import bill_credit
    from smplwise.services import energy_billing as eb
    from smplwise.services import water_billing as wb

    first = over(w, base, str(Decimal("100.00") + Decimal(NEXT[base])))
    second = of(w, base, w.correct(issue(w, base), base), "100.00")
    with w.g.db.connection() as conn:
        bill_credit.fit(eb.KIND if base == "/energy" else wb.KIND, conn, second["id"], None, None)
    second = now(w, base, second)
    assert (second["payments"]["credit_in"], second["payments"]["left"], second["payments"]["to_refund"]) == ("100.00", "0.00", None)
    assert now(w, base, first)["payments"]["over"] == f"{Decimal(NEXT[base]) - 100:.2f}"


# ---------------------------------------------------------------- the overpayment is taken back, or refunded

@BOTH
def test_when_the_overpayment_is_taken_back_the_bill_asks_for_it_again(w, base):
    first, second = over(w, base), issue(w, base)
    [p, _] = now(w, base, first)["payments"]["items"]
    assert p["returns"] == [{"bill_id": second["id"], "number": second["number"], "amount": "10.00", "reopens": False}], "said before"
    take_back(w, base, first, p["id"])
    first, second = now(w, base, first), now(w, base, second)
    assert (first["state"], first["payments"]["left"], first["payments"]["credit_out"]) == ("issued", "100.00", None)
    assert (second["payments"]["left"], second["payments"]["credit_in"], second["due_date"], used(w)) == (NEXT[base], None, second["due_date"], 0)
    assert second["credit"]["total"] == "10.00" and second["credit_moved"], "the paper does not change, and the page says so"
    assert "credit_returned" in actions(w, base, second)


@BOTH
def test_a_bill_that_was_paid_is_opened_again_for_that_part(w, base):
    first, second = over(w, base), issue(w, base)
    pay(w, base, second, LEFT[base])
    [p, _] = now(w, base, first)["payments"]["items"]
    assert p["returns"][0]["reopens"] is True
    take_back(w, base, first, p["id"])
    second = now(w, base, second)
    assert (second["state"], second["payments"]["received"], second["payments"]["left"]) == ("issued", LEFT[base], "10.00")


@BOTH
def test_only_what_has_no_cover_any_more_goes_back(w, base):
    """100.00 + 6.00 + 4.00 received for 100.00. Without the 4.00 there are 6.00 over."""
    first = bill(w, base)
    for amount in ("100.00", "6.00", "4.00"):
        first = pay(w, base, first, amount) if amount == "100.00" else extra(w, base, first, amount)
    second = issue(w, base)
    last = [p for p in now(w, base, first)["payments"]["items"] if p["amount"] == "4.00"][0]
    take_back(w, base, first, last["id"])
    second = now(w, base, second)
    assert (second["payments"]["credit_in"], second["payments"]["left"]) == ("6.00", f"{Decimal(NEXT[base]) - 6:.2f}")
    assert (now(w, base, first)["state"], now(w, base, first)["payments"]["over"]) == ("paid", "0.00")


def extra(w, base: str, b: dict, amount: str) -> dict:
    """One more payment on a bill that is paid already: only written on the database, the screen asks for refunds there."""
    w.sql("INSERT INTO bill_payments(id, kind, bill_id, direction, amount_agorot, paid_on, created_at) VALUES (?, ?, ?, 'in', ?, '2026-12-09', '2026-12-09T09:00:00Z')",
          f"x{amount}", TABLES[base], b["id"], int(Decimal(amount) * 100))
    return now(w, base, b)


@BOTH
def test_a_refund_makes_it_smaller(w, base):
    """10.00 over, 4.00 went back: 6.00 come off."""
    first = over(w, base)
    pay(w, base, first, "4.00")
    assert issue(w, base)["payments"]["credit_in"] == "6.00"


@BOTH
def test_the_use_itself_is_not_cancelled_as_a_payment(w, base):
    over(w, base)
    second = issue(w, base)
    [p] = second["payments"]["items"]
    assert take_back(w, base, second, p["id"], 409)["code"] == "payment_is_credit"
    assert used(w) == 1000


# ---------------------------------------------------------------- the lists and the resident

def test_the_tiles_count_the_money_once(w):
    """110.00 received. 649.95 - 10.00 = 639.95 open."""
    over(w, WATER)
    issue(w, WATER)
    tiles = w.api("GET", f"{WATER}/bills")["sums"]
    assert (tiles["paid"], tiles["open"]) == ("110.00", "639.95")


@BOTH
def test_the_resident_is_asked_for_the_rest_and_is_told_why(w, base):
    first, second = over(w, base), issue(w, base)
    seen = resident(w, base, second)
    assert (seen["total"], seen["credit"], seen["received"], seen["left"]) == (NEXT[base], "10.00", "0.00", LEFT[base])
    take_back(w, base, first, now(w, base, first)["payments"]["items"][0]["id"])
    seen = resident(w, base, second)
    assert (seen["credit"], seen["left"], seen["payment_cancelled"]) == (None, NEXT[base], False)
    assert "נרשם בחשבון הלא נכון" not in json.dumps(seen, ensure_ascii=False)


@BOTH
def test_the_resident_gets_no_confirmation_of_a_payment_that_did_not_arrive(w, base):
    over(w, base, "900.00")
    seen = resident(w, base, issue(w, base))
    assert (seen["state"], seen["credit"], seen["receipt"], seen["received_on"]) == ("paid", NEXT[base], None, None)


# ---------------------------------------------------------------- the paper

def test_the_paper_says_the_bill_then_the_credit_then_what_to_pay(w):
    from smplwise.services import bill_pdf_html, bill_pdf_model

    first = over(w, "/energy")
    snapshot = issue(w, "/energy")["snapshot"]
    he, en = (re.sub(r"\s+", " ", re.sub(r"<[^>]+>|[\u2066-\u2069]", "", bill_pdf_html.build_html(bill_pdf_model.BillSnapshot.from_billing_snapshot(snapshot, lang=lang), False))) for lang in ("he", "en"))
    where = [he.index(x) for x in ("סה״כ החשבון", "424.80", f"זכות מתשלום עודף בחשבון {first['number']}", "-10.00", "414.80")]
    assert where == sorted(where) and "סה״כ לתשלום" not in he and "לתשלום עד" in he
    assert f"Credit from the overpayment of bill {first['number']}" in en and "To pay" in en and "-₪10.00" in en


def test_a_bill_that_was_covered_asks_for_nothing(w):
    from smplwise.services import bill_pdf_html, bill_pdf_model

    w.put_pay({"payee": "ועד הבית", "text": "בהעברה"})
    over(w, "/energy", "600.00")
    snapshot = issue(w, "/energy")["snapshot"]
    assert "how_to_pay" not in snapshot
    assert "לתשלום עד" not in bill_pdf_html.build_html(bill_pdf_model.BillSnapshot.from_billing_snapshot(snapshot), False)


# ---------------------------------------------------------------- a backup and a restore

@BOTH
def test_a_use_of_a_credit_comes_back_whole(w, base):
    over(w, base)
    b = issue(w, base)
    before, made = written(w), archive(w)
    assert len([r for r in before if r["credit_use"]]) == 2
    pay(w, base, b, LEFT[base])
    restore(w, made)
    assert written(w) == before
    back = now(w, base, b)
    assert (credit(back), back["payments"]["credit_in"], back["payments"]["left"]) == (credit(b), "10.00", LEFT[base])


@BOTH
def test_a_bill_that_did_not_come_back_leaves_the_credit_for_the_next(w, base):
    """The archive is from before the credit was used, and from a version that did not know the payments: November is a draft in it."""
    a = over(w, base)
    d = draft(w, base)
    made = archive(w, older=True)
    w.issue(d, base)
    assert used(w) == 1000
    restore(w, made)
    assert used(w) == 0
    assert (now(w, base, a)["payments"]["over"], now(w, base, d)["state"]) == ("10.00", "draft")
    b = w.issue(now(w, base, d), base)
    assert (used(w), b["payments"]["left"]) == (1000, LEFT[base])
