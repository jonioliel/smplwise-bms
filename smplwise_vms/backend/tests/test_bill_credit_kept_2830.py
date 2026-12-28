"""BILL-CREDIT-KEPT-2830 (docs/changes/BILL-CREDIT-NEXT-2830.md): the retention years do not take money that is still the customer's.

The years are one here. On 5.12.2027 whatever ended before 1.12.2026 is over: October goes and November stays. Sums as in test_bill_credit_2830: the
bill of October is 100.00, and 110.00 received leaves 10.00. Every name and number is invented."""
from __future__ import annotations

import datetime as dt
from decimal import Decimal

import pytest
from resident_bills_world import WATER, build, close
from test_bill_credit_2830 import LEFT, NEXT, issue, over
from test_bill_paid_amount_2830 import BOTH, TABLES, bill, now, of, pay

from smplwise.services import bill_credit
from smplwise.services import energy_billing as eb
from smplwise.services import water_billing as wb

LATER = dt.datetime(2027, 12, 5, 3, tzinfo=dt.timezone.utc)
BOTH_OVER = dt.datetime(2028, 1, 5, 3, tzinfo=dt.timezone.utc)  # November is over too
KINDS = {"/energy": eb.KIND, WATER: wb.KIND}
HALVES = [("2026-10-01", "2026-10-15"), ("2026-10-16", "2026-10-31"), ("2026-11-01", "2026-11-15"), ("2026-11-16", "2026-11-30")]


@pytest.fixture()
def w(settings, monkeypatch):
    world = build(settings, monkeypatch)
    world.turn_water_on(monkeypatch)
    world.sql("INSERT INTO settings(key, value) VALUES ('energy.bill_retention_years', '1') ON CONFLICT(key) DO UPDATE SET value = excluded.value")
    sweep(world, "/energy")  # the world has a bill of September, of somebody who left
    yield world
    close()


def sweep(w, base: str, at: dt.datetime = LATER) -> int:
    db = w.g.db
    return (eb.retention(db, None, now=at) if base == "/energy" else wb.retention(db, now=at))["bills"]


def there(w, base: str) -> set[str]:
    with w.g.db.connection(mode="read") as conn:
        return {r[0] for r in conn.execute(f"SELECT id FROM {TABLES[base]}_bills")}


def money(w, base: str, b: dict) -> list[tuple]:
    with w.g.db.connection(mode="read") as conn:
        return [tuple(r) for r in conn.execute("SELECT direction, amount_agorot FROM bill_payments WHERE bill_id = ? AND cancelled_at IS NULL ORDER BY rowid", (b["id"],))]


@BOTH
def test_a_bill_with_an_open_credit_stays_until_it_is_used(w, base):
    first = over(w, base)
    assert sweep(w, base) == 0
    assert there(w, base) == {first["id"]} and money(w, base, first) == [("in", 11000)]
    assert now(w, base, first)["payments"]["over"] == "10.00"
    second = issue(w, base)
    assert (second["credit"]["total"], second["payments"]["left"]) == ("10.00", LEFT[base]), "and it comes off the next bill"
    before = now(w, base, second)
    assert sweep(w, base) == 0, "the next bill is inside the years: voided, it gives the credit back"
    assert sweep(w, base, BOTH_OVER) == 2 and there(w, base) == set()
    assert before["payments"]["credit_in"] == "10.00"


@BOTH
def test_a_bill_that_a_credit_came_off_is_as_it_was_after_the_first_is_gone(w, base):
    """Both are over, and the second stays for a credit of its own: 5.00 above what it asked for."""
    first, second = over(w, base), issue(w, base)
    assert pay(w, base, second, f"{Decimal(LEFT[base]) + 5}")["payments"]["over"] == "5.00"
    before = now(w, base, second)
    assert sweep(w, base, BOTH_OVER) == 1 and there(w, base) == {second["id"]} and money(w, base, first) == []
    after = now(w, base, second)
    assert after == before and (after["total"], after["payments"]["credit_in"], after["payments"]["over"]) == (NEXT[base], "10.00", "5.00")
    paid = Decimal(LEFT[base]) + 5
    third = of(w, base, w.correct(after, base), f"{paid + 4}")  # it needs 4.00 of the credit, and the bill that the other 6.00 came from is not there
    with w.g.db.connection() as conn:
        bill_credit.fit(KINDS[base], conn, third["id"], None, None)
    assert money(w, base, second) == [("in", int(paid * 100)), ("in", 400)] and money(w, base, first) == []
    p = now(w, base, third)["payments"]
    assert (p["credit_in"], p["left"], p["to_refund"]) == ("4.00", "0.00", None)


@BOTH
def test_a_bill_can_be_voided_when_the_one_its_credit_came_off_is_gone(w, base, monkeypatch):
    """The clean-up holds the first as long as this one is inside the years, so here it is told to hold nothing: a void does not count on the first being there."""
    first, second = over(w, base), issue(w, base)
    with monkeypatch.context() as m:
        m.setattr(bill_credit, "held", lambda *_: set(), raising=False)
        assert sweep(w, base) == 1 and there(w, base) == {second["id"]}
    assert money(w, base, second) == [("in", 1000)]
    w.api("POST", f"{base}/bills/{second['id']}/void", {"reason": "טעות"})
    assert now(w, base, second)["state"] == "void" and money(w, base, second) == [] and money(w, base, first) == []
    assert issue(w, base)["payments"]["left"] == NEXT[base], "there is no credit to come off the bill that is made instead"


@BOTH
def test_a_bill_inside_the_years_gives_its_credit_back(w, base):
    first, second = over(w, base), issue(w, base)
    assert sweep(w, base) == 0
    w.api("POST", f"{base}/bills/{second['id']}/void", {"reason": "טעות"})
    assert now(w, base, first)["payments"]["over"] == "10.00"
    assert sweep(w, base) == 0 and first["id"] in there(w, base)
    assert issue(w, base)["payments"]["left"] == LEFT[base], "the next bill has it"


@BOTH
def test_a_credit_that_was_given_back_holds_nothing(w, base):
    first = over(w, base)
    assert pay(w, base, first, "10.00")["payments"]["over"] == "0.00"
    assert sweep(w, base) == 1 and there(w, base) == set() and money(w, base, first) == []


@BOTH
def test_a_correction_with_money_to_give_back_stays_with_the_bill_that_was_paid(w, base):
    """110.00 received for 100.00, corrected to 90.00: 20.00 are the customer's, and the payment is written on the first of the two."""
    first = over(w, base)
    second = of(w, base, w.correct(now(w, base, first), base), "90.00")
    assert now(w, base, second)["payments"]["to_refund"] == "20.00"
    assert sweep(w, base) == 0 and there(w, base) == {first["id"], second["id"]}
    assert now(w, base, second)["payments"]["to_refund"] == "20.00"
    pay(w, base, now(w, base, second), "20.00")
    assert sweep(w, base) == 2 and there(w, base) == set()


@BOTH
@pytest.mark.parametrize("received", ["100.00", "40.00", None], ids=["paid", "in part", "a mark without a sum"])
def test_a_bill_without_a_credit_goes_as_before(w, base, received):
    pay(w, base, bill(w, base), received)
    assert sweep(w, base) == 1 and there(w, base) == set()


@BOTH
def test_a_row_of_credits_ends(w, base):
    """Each half of a month pays 10.00 above what it is asked for, and the next one has it: the first to the second, the second to the third, the third to the fourth. Only
    the last ends inside the years, so it holds the one before it and no more, and once it is over too all of them are gone."""
    a = pay(w, base, bill(w, base, period=HALVES[0]), "110.00")
    row = [a]
    for half in HALVES[1:]:
        b = issue(w, base, period=half)
        assert b["credit"]["total"] == "10.00"
        row.append(pay(w, base, b, f"{Decimal(b['payments']['left']) + (10 if half != HALVES[-1] else 0)}"))
    assert [now(w, base, b)["payments"]["over"] for b in row] == ["0.00"] * 4, "all of it was used"
    assert sweep(w, base) == 2 and there(w, base) == {b["id"] for b in row[2:]}
    assert sweep(w, base, BOTH_OVER) == 2 and there(w, base) == set()


@BOTH
def test_the_choice_does_not_ask_about_each_bill(w, base):
    def asked() -> tuple[int, int]:
        said: list[str] = []
        with w.g.db.connection(mode="read") as conn:
            conn.set_trace_callback(said.append)
            got = bill_credit.held(KINDS[base], conn, "2026-12-01")
            conn.set_trace_callback(None)
        return len(got), len(said)

    first = over(w, base)
    one = asked()
    second = of(w, base, w.correct(now(w, base, first), base), "90.00")
    of(w, base, w.correct(now(w, base, second), base), "80.00")
    three = asked()
    assert (one[0], three[0]) == (1, 3) and one[1] == three[1]
