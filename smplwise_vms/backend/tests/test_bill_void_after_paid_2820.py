"""BILL-VOID-AFTER-PAID-2820 (docs/changes/BILL-VOID-AFTER-PAID-2820.md): a paid bill was corrected and the correction was voided. No bill in force remembers the payment, and a new
bill for these days asks for its whole sum. It is said before the void and before the new bill is issued, and no sum changes.

By hand: 743.40 were marked as paid on 9 December and the correction is 460.20. While it stands, 743.40 - 460.20 = 283.20 are to refund. Once it is voided nothing says
so any more, and the new bill asks for 460.20 although 743.40 were paid."""
from __future__ import annotations

import json
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent))

from resident_bills_world import DANA, ELI, NOV, NOW, OCT, WATER, build, close, crid  # noqa: E402
from smplwise.services import energy_billing as eb  # noqa: E402
from smplwise.services import notify_policy as pol  # noqa: E402
from smplwise.services import water_billing as wb  # noqa: E402

TABLES = {"/energy": "energy", WATER: "water"}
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


def make(w, base: str, period=OCT, who: str = DANA, *, issue: bool = True) -> dict:
    return w.bill(who, period, issue=issue) if base == "/energy" else w.water_bill(who, period, issue=issue)


def paid(w, base: str, total: str, period=OCT, who: str = DANA) -> dict:
    bill = of(w, base, make(w, base, period, who), total)
    w.paid(bill, base)
    return bill


def said(w, base: str, bill: dict) -> list[dict]:
    return w.api("GET", f"{base}/bills/{bill['id']}/before-issue").get("payments", [])


def void(w, base: str, bill: dict) -> None:
    w.api("POST", f"{base}/bills/{bill['id']}/void", {"reason": "חושב בטעות"})


def lost(w, base: str, before: str = "743.40", now: str = "460.20", period=OCT, who: str = DANA) -> dict:
    """Paid, corrected, and the correction voided. The bill that was marked as paid."""
    first = paid(w, base, before, period, who)
    void(w, base, of(w, base, w.correct(first, base), now))
    return first


def the(first: dict, total: str = "743.40", period=OCT) -> dict:
    return {"number": first["number"], "total": total, "on": "2026-12-09", "from": period[0], "to": period[1]}


# ---------------------------------------------------------------- before the void

@BOTH
def test_before_the_void_the_payment_is_said(w, base):
    first = paid(w, base, "743.40")
    second = of(w, base, w.correct(first, base), "460.20")
    assert said(w, base, second) == [the(first)]


@BOTH
def test_a_bill_that_no_payment_stands_behind_is_voided_without_a_word(w, base):
    assert said(w, base, make(w, base)) == []
    assert said(w, base, make(w, base, NOV)) == []


# ---------------------------------------------------------------- the new bill

@BOTH
def test_the_new_bill_is_issued_only_once_the_payment_was_seen_and_its_sum_does_not_change(w, base):
    first = lost(w, base)
    new = make(w, base, issue=False)
    told = w.api("GET", f"{base}/bills/{new['id']}/before-issue")
    assert (told["payments"], told["reason_required"], bool(told["revision"])) == ([the(first)], False, True)
    path, body = f"{base}/bills/{new['id']}/issue", {"row_version": new["row_version"]}
    no = w.api("POST", path, {**body, "client_request_id": crid()}, 409)
    assert (no["code"], no["details"]["payments"]) == ("issue_needs_confirmation", [the(first)])
    assert "סומן" in no["user_message"]
    done = w.api("POST", path, {**body, "client_request_id": crid(), "seen": told["revision"]})
    assert (done["state"], done["total"], "paid_before" in done["snapshot"]) == ("issued", new["total"], False)
    [event] = [e for e in w.api("GET", f"{base}/bills/{new['id']}/events")["items"] if e["action"] == "issue_confirmed"]
    assert event["details"]["payments"] == [the(first)]


@BOTH
def test_a_part_of_the_days_is_enough_and_the_days_of_the_payment_are_named(w, base):
    first = lost(w, base)
    assert said(w, base, make(w, base, ("2026-10-16", "2026-10-31"), issue=False)) == [the(first)]
    assert said(w, base, make(w, base, NOV, issue=False)) == []


@BOTH
def test_the_last_payment_of_the_line_is_the_one(w, base):
    """743.40 paid, 460.20 paid after it, 500.00 now and voided: the bill that was paid last."""
    second = of(w, base, w.correct(paid(w, base, "743.40"), base), "460.20")
    w.paid(second, base)
    void(w, base, of(w, base, w.correct(second, base), "500.00"))
    assert said(w, base, make(w, base, issue=False)) == [the(second, "460.20")]


@BOTH
def test_a_correction_of_the_new_bill_does_not_ask_again(w, base):
    lost(w, base)
    new = make(w, base, issue=False)
    new = w.issue(new, base)
    again = w.api("POST", f"{base}/bills/{new['id']}/correct", {"client_request_id": crid()}, 201)
    assert (said(w, base, new), said(w, base, again)) == ([], [])


@BOTH
def test_while_a_correction_stands_nothing_is_lost(w, base):
    w.correct(paid(w, base, "743.40"), base)
    assert said(w, base, make(w, base, NOV, issue=False)) == []


@BOTH
def test_a_payment_of_somebody_else_is_not_said(w, base):
    """The account passed to another customer: what the one before him paid is not his."""
    first = lost(w, base)
    assert said(w, base, make(w, base, who=ELI, issue=False)) == []
    w.sql(f"UPDATE {TABLES[base]}_bills SET customer_id = ? WHERE account_id = ?", w.customers[ELI]["billing"]["id"], first["account_id"])
    assert said(w, base, make(w, base, issue=False)) == []


# ---------------------------------------------------------------- the money after the void

SAID = ("to_pay", "open_balance", "to_refund", "to_add", "refund_marked", "paid_voided")


def money(w, base: str) -> list[dict]:
    """The card of the customer, the list of customers and his unit; with water also the tile and the list of its own."""
    [row] = [c for c in w.api("GET", "/customers/overview")["items"] if c["name"] == DANA]
    out = [w.api("GET", f"/customers/{w.customers[DANA]['id']}/parts")["bills"], row["bills"], w.api("GET", f"/customers/units/{w.g.ids['a5']}")["bills"]]
    if base == WATER:
        out += [c for c in w.api("GET", f"{WATER}/customers")["items"] if c["name"] == DANA]
    return [{k: x[k] for k in SAID if k in x} for x in out]


@BOTH
def test_the_money_that_was_paid_does_not_disappear_with_the_void(w, base):
    """743.40 were marked as paid. No bill in force remembers them, so they are no part of "paid", and they are said on a line of their own."""
    lost(w, base)
    assert all((x.get("to_pay", x.get("open_balance")), x["paid_voided"]) == ("0.00", "743.40") and "to_refund" not in x for x in money(w, base))
    if base == WATER:
        assert w.api("GET", f"{WATER}/bills")["sums"] == {"open": "0.00", "paid": "0.00", "paid_voided": "743.40"}


def test_the_new_bill_is_counted_whole_beside_it(w):
    lost(w, WATER)
    new = of(w, WATER, w.issue(make(w, WATER, issue=False), WATER), "460.20")
    assert w.api("GET", f"{WATER}/bills")["sums"] == {"open": "460.20", "paid": "0.00", "paid_voided": "743.40"}
    w.paid(new, WATER)
    assert w.api("GET", f"{WATER}/bills")["sums"] == {"open": "0.00", "paid": "460.20", "paid_voided": "743.40"}


@BOTH
def test_a_refund_that_was_marked_stays_after_the_void_too(w, base):
    """743.40 paid, 460.20 marked, 500.00 voided. By hand: 460.20 were marked last, and 743.40 - 460.20 = 283.20 were to refund then."""
    second = of(w, base, w.correct(paid(w, base, "743.40"), base), "460.20")
    w.paid(second, base)
    void(w, base, of(w, base, w.correct(second, base), "500.00"))
    assert all((x["paid_voided"], x["refund_marked"]) == ("460.20", "283.20") for x in money(w, base))
    if base == WATER:
        assert w.api("GET", f"{WATER}/bills")["sums"] == {"open": "0.00", "paid": "0.00", "refund_marked": "283.20", "paid_voided": "460.20"}


@BOTH
def test_a_void_that_no_payment_stands_behind_says_nothing(w, base):
    void(w, base, make(w, base))
    assert all("paid_voided" not in x for x in money(w, base))
    if base == WATER:
        assert w.api("GET", f"{WATER}/bills")["sums"] == {"open": "0.00", "paid": "0.00"}


# ---------------------------------------------------------------- the log, and a check that fails

@BOTH
def test_the_log_says_that_the_voided_bill_corrected_a_paid_one(w, base):
    first = paid(w, base, "743.40")
    second = of(w, base, w.correct(first, base), "460.20")
    void(w, base, second)
    [event] = [e for e in w.api("GET", f"{base}/bills/{second['id']}/events")["items"] if e["action"] == "void"]
    assert event["details"] == {"reason": "חושב בטעות", "payments": [the(first)]}
    with w.g.db.connection(mode="read") as conn:
        [told] = [json.loads(r[0]) for r in conn.execute("SELECT details_json FROM audit_log WHERE action LIKE '%bill.void' AND resource_id = ? AND details_json LIKE '%payments%'", (second["id"],))]
    assert told["payments"] == [the(first)]
    other = make(w, base, NOV)
    void(w, base, other)
    [event] = [e for e in w.api("GET", f"{base}/bills/{other['id']}/events")["items"] if e["action"] == "void"]
    assert event["details"] == {"reason": "חושב בטעות"}


@BOTH
def test_the_payment_is_said_also_when_the_other_bills_cannot_be_checked(w, base, monkeypatch):
    from smplwise.services import bill_neighbours

    first = paid(w, base, "743.40")
    second = w.correct(first, base)

    def broken(*_a, **_k):
        raise RuntimeError("the readings cannot be read")

    monkeypatch.setattr(bill_neighbours, "also", broken)
    told = w.api("GET", f"{base}/bills/{second['id']}/before-issue")
    assert (told["payments"], told["also"], told["also_unchecked"]) == ([the(first)], [], True)


@BOTH
def test_no_payment_and_the_other_bills_cannot_be_checked(w, base, monkeypatch):
    """The payment was checked and there is none, so the answer is not a failure: only the other bills are unknown."""
    from smplwise.services import bill_neighbours

    second = w.correct(make(w, base), base)
    path = f"{base}/bills/{second['id']}/before-issue"
    assert "also_unchecked" not in w.api("GET", path)

    def broken(*_a, **_k):
        raise RuntimeError("the readings cannot be read")

    monkeypatch.setattr(bill_neighbours, "also", broken)
    told = w.api("GET", path)
    assert (told["also"], told["also_unchecked"]) == ([], True) and "payments" not in told


# ---------------------------------------------------------------- the automatic run

@BOTH
def test_the_automatic_run_leaves_it_to_a_person(w, base):
    lost(w, base)
    account = (w.accounts if base == "/energy" else w.waters)[DANA]["id"]
    w.sql(f"UPDATE {TABLES[base]}_accounts SET created_at = '2026-09-20T00:00:00Z', auto_mode = 'issue' WHERE id = ?", account)
    eb.auto_generate(w.g.db, now=NOW) if base == "/energy" else wb.auto_generate(w.g.db, w.g.settings, now=NOW)
    bills = {b["period"]["from"]: b for b in w.api("GET", f"{base}/bills?account_id={account}")["items"] if b["state"] != "void"}
    assert (bills[OCT[0]]["state"], bills[OCT[0]]["waits_for"]) == ("draft", "payment_marked")
    assert bills[NOV[0]]["state"] == "issued"
    with w.g.db.connection(mode="read") as conn:
        [params] = [r[0] for r in conn.execute("SELECT params_json FROM notifications WHERE source = ?", (f"{TABLES[base]}.bill_draft",)).fetchall()]
    said_he, said_en = (pol.render(f"{TABLES[base]}.bill_draft", json.loads(params), lang)[1] for lang in ("he", "en"))
    assert "סומן תשלום" in said_he and "743" not in said_he
    assert "payment was already marked" in said_en and not any("א" <= ch <= "ת" for ch in said_en)
