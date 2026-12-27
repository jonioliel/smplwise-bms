"""BILL-CORRECTED-LIST-2820: whoever keeps the customers of one building is told what is to refund and what is to add of that building alone.

By hand, of the company that has a place in each building: in A 743.40 were paid and the bill is 460.20 now, 283.20 to refund. In B 100.00 were paid and the bill is
150.00 now, 50.00 to add. The bill that joins the two buildings, 300.00, is of neither. Whoever keeps both is told all of it."""
from __future__ import annotations

import uuid

import pytest
from customer_role_world import API
from test_customer_role_building_2800 import person, two  # noqa: F401
from test_customer_turnover_2780 import OLD, URL, WATER, w, water  # noqa: F401

ENERGY = f"{API}/energy"
DAYS = {"from": "2026-09-01", "to": "2026-09-14"}  # the water of the building begins in September
SIDES = ("to_pay", "to_refund", "to_add", "refund_marked")


def corrected(w, base: str, bill: dict, before: str, now: str) -> dict:  # noqa: F811
    """The bill was marked as paid with one sum and is corrected to the other."""
    table = "energy_bills" if base == ENERGY else "water_bills"

    def of(bid: str, total: str) -> None:
        with w.db.connection() as conn:
            conn.execute(f"UPDATE {table} SET total = ? WHERE id = ?", (total, bid))

    of(bill["id"], before)
    w.ask("POST", f"{base}/bills/{bill['id']}/paid", {"at": "2026-09-10", "before_issue": True})
    new = w.issue(w.ask("POST", f"{base}/bills/{bill['id']}/correct", {"client_request_id": uuid.uuid4().hex}, expect=201), base)
    of(new["id"], now)
    return new


def said(w, user: str | None) -> tuple[dict, dict]:  # noqa: F811
    """The head of the company's card and its line in the list, as this user reads them."""
    card = w.ask("GET", f"{URL}/{w.both['id']}/parts", user=user)["bills"]
    [row] = [c["bills"] for c in w.ask("GET", f"{URL}/overview", user=user)["items"] if c["id"] == w.both["id"]]
    return tuple({k: x[k] for k in SIDES if k in x} for x in (card, row))


def test_each_building_is_told_its_own_difference(two):  # noqa: F811
    w = two  # noqa: F811
    first = corrected(w, ENERGY, w.bs["both_a"], "743.40", "460.20")
    corrected(w, ENERGY, w.bs["both_b"], "100.00", "150.00")
    with w.db.connection() as conn:
        conn.execute("UPDATE energy_bills SET total = '300.00' WHERE id = ?", (w.bs["joined"]["id"],))
    assert said(w, "rona") == ({"to_pay": "0.00", "to_refund": "283.20"},) * 2
    assert said(w, "tamir") == ({"to_pay": "50.00", "to_add": "50.00"},) * 2
    assert said(w, None) == ({"to_pay": "350.00", "to_refund": "283.20", "to_add": "50.00"},) * 2
    w.ask("POST", f"{ENERGY}/bills/{first['id']}/paid", {"at": "2026-09-12", "before_issue": True})
    assert said(w, "rona") == ({"to_pay": "0.00", "refund_marked": "283.20"},) * 2
    assert said(w, "tamir") == ({"to_pay": "50.00", "to_add": "50.00"},) * 2, "nothing of the refund of the other building"


@pytest.mark.parametrize("marked", [False, True], ids=["waits", "marked"])
def test_the_tile_and_the_customers_of_the_water(two, water, marked):  # noqa: F811
    """Dana has her water in A. By hand 743.40 - 460.20 = 283.20."""
    w = two  # noqa: F811
    new = corrected(w, WATER, w.issue(w.draft(water["id"], DAYS, WATER), WATER), "743.40", "460.20")
    if marked:
        w.ask("POST", f"{WATER}/bills/{new['id']}/paid", {"at": "2026-09-12", "before_issue": True})
    mine = {"open": "0.00", "paid": "460.20", "refund_marked": "283.20"} if marked else {"open": "0.00", "paid": "743.40", "corrected": {"paid": "460.20", "to_refund": "283.20"}}
    assert w.ask("GET", f"{WATER}/bills", user="rona")["sums"] == mine
    assert w.ask("GET", f"{WATER}/bills", user="tamir")["sums"] == {"open": "0.00", "paid": "0.00"}
    [row] = [c for c in w.ask("GET", f"{WATER}/customers", user="rona")["items"] if c["name"] == OLD]
    assert {k: row[k] for k in SIDES[1:] if k in row} == ({"refund_marked": "283.20"} if marked else {"to_refund": "283.20"})
    assert OLD not in {c["name"] for c in w.ask("GET", f"{WATER}/customers", user="tamir")["items"]}


def test_money_that_a_void_left_behind_is_told_in_its_own_building(two, water):  # noqa: F811
    """BILL-VOID-AFTER-PAID-2820. 743.40 were paid in A and the correction was voided."""
    w = two  # noqa: F811
    for base, bill in ((ENERGY, w.bs["both_a"]), (WATER, w.issue(w.draft(water["id"], DAYS, WATER), WATER))):
        w.ask("POST", f"{base}/bills/{corrected(w, base, bill, '743.40', '460.20')['id']}/void", {"reason": "חושב בטעות"})
    for who, sums in (("rona", {"open": "0.00", "paid": "0.00", "paid_voided": "743.40"}), ("tamir", {"open": "0.00", "paid": "0.00"})):
        assert w.ask("GET", f"{WATER}/bills", user=who)["sums"] == sums
        assert [x.get("paid_voided") for x in (w.ask("GET", f"{URL}/{w.both['id']}/parts", user=who)["bills"],
                                               *(c["bills"] for c in w.ask("GET", f"{URL}/overview", user=who)["items"] if c["id"] == w.both["id"]))] == [sums.get("paid_voided")] * 2
