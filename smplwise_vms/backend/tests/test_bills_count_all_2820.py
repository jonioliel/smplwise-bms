"""WATER-BILLS-200-2820 (docs/changes/WATER-BILLS-200-2820.md): the page of the bills read the first 200 water bills (500 of electricity) and counted
them itself, so with more bills its numbers were wrong and the older bills could not be reached. The server counts every bill, and gives the
list page by page. The world is tests/resident_bills_world.py; the many bills are copies of one bill of it, with invented numbers and days."""
from __future__ import annotations

import datetime as dt
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent))

from resident_bills_world import DANA, OCT, WATER, build, close  # noqa: E402

TABLES = {"/energy": "energy_bills", WATER: "water_bills"}
BOTH = pytest.mark.parametrize("base", ["/energy", WATER], ids=["electricity", "water"])
MADE = "2026-12-01T00:00:00Z"  # the same second for all of them, as the automatic run makes them
PAST, FUTURE = "2020-01-31", "2099-01-31"


@pytest.fixture()
def w(settings, monkeypatch):
    world = build(settings, monkeypatch)
    world.turn_water_on(monkeypatch)
    yield world
    close()


def make(w, base: str) -> dict:
    return w.bill(DANA, OCT) if base == "/energy" else w.water_bill(DANA, OCT)


def copies(w, base: str, like: dict, rows: list[dict]) -> None:
    """Bills like this one, each with its own id, number and month, and with what `rows` says."""
    with w.g.db.connection(mode="read") as conn:
        one = dict(conn.execute(f"SELECT * FROM {TABLES[base]} WHERE id = ?", (like["id"],)).fetchone())
    for i, more in enumerate(rows):
        year, month = 1950 + i // 12, i % 12 + 1
        start = dt.date(year, month, 1)
        row = {**one, "id": f"copy{i:05d}", "number": f"T-{i:05d}", "period_start": start.isoformat(), "period_end": (start + dt.timedelta(days=32)).replace(day=1).isoformat(),
               "replaces_bill_id": None, "created_at": MADE, **{k: None for k in one if k.endswith("request_id")}, **more}
        w.sql(f"INSERT INTO {TABLES[base]} ({', '.join(row)}) VALUES ({', '.join('?' * len(row))})", *row.values())


def page(w, base: str, **query) -> dict:
    return w.api("GET", f"{base}/bills" + ("?" + "&".join(f"{k}={v}" for k, v in query.items()) if query else ""))


@BOTH
def test_every_bill_is_counted_and_every_bill_is_reached_once(w, base):
    first = make(w, base)
    copies(w, base, first, [{"state": s} for s in ["draft"] * 210 + ["issued"] * 30 + ["sent"] * 20 + ["paid"] * 40 + ["void"] * 5])
    seen, offset = [], 0
    while True:
        got = page(w, base, limit=50, offset=offset)
        assert got["total"] == 306 and got["counts"] == {"draft": 210, "issued": 31, "sent": 20, "paid": 40, "void": 5}
        if not got["items"]:
            break
        seen += [b["id"] for b in got["items"]]
        offset += 50
    assert len(seen) == len(set(seen)) == 306


@BOTH
def test_bills_of_the_same_days_and_the_same_second_have_one_order(w, base):
    """The automatic run makes the drafts of a month together. Without a last word on the order a bill could be on two pages and another on none."""
    first = make(w, base)
    with w.g.db.connection(mode="read") as conn:
        accounts = [r[0] for r in conn.execute(f"SELECT id FROM {TABLES[base].replace('_bills', '_accounts')} ORDER BY id").fetchall()]
    copies(w, base, first, [{"account_id": a, "period_start": "1990-01-01", "period_end": "1990-02-01", "revision": n + 1, "state": "void"} for a in accounts for n in range(12)])
    ids = [page(w, base, limit=1, offset=i, state="void")["items"][0]["id"] for i in range(12 * len(accounts))]
    assert ids == sorted(ids, reverse=True)


def test_the_late_water_bills_are_counted_by_the_server(w):
    first = make(w, WATER)
    w.sql("UPDATE water_bills SET due_date = ? WHERE id = ?", FUTURE, first["id"])
    late = [{"state": s, "due_date": PAST} for s in ["issued"] * 150 + ["sent"] * 100]
    not_late = [{"state": "issued", "due_date": FUTURE}, {"state": "issued", "due_date": None}, *({"state": s, "due_date": PAST} for s in ("draft", "paid", "void"))]
    copies(w, WATER, first, late + not_late)
    assert page(w, WATER)["late"] == page(w, WATER, limit=1)["late"] == page(w, WATER, state="paid")["late"] == 250


def test_a_corrected_bill_without_a_day_to_pay_by_is_never_late(w):
    """Also by the setting: a correction that was issued as a bill to pay has its day, and is late after it."""
    for on, late in ((False, 0), (True, 1)):
        revision = w.api("GET", "/energy/billing-settings")["revision"]
        w.api("PUT", "/energy/billing-settings", {"base_revision": revision, "paid_correction_to_pay": on})
        bill = w.water_bill(DANA, OCT)
        w.sql("UPDATE water_bills SET total = '900.00' WHERE id = ?", bill["id"])
        w.paid(bill, WATER)
        new = w.correct(bill, WATER)
        w.sql("UPDATE water_bills SET due_date = ? WHERE id = ?", PAST, new["id"])
        assert page(w, WATER)["late"] == late, on
        w.sql("UPDATE water_bills SET state = 'void' WHERE account_id = ?", new["account_id"])


def test_the_months_of_the_electricity_bills_are_of_all_of_them(w):
    first = make(w, "/energy")
    copies(w, "/energy", first, [{} for _ in range(30)])
    got = page(w, "/energy", limit=1, state="paid")
    assert got["months"][0] == "2026-10" and got["months"] == sorted(got["months"], reverse=True) and len(got["months"]) == 31
    january = page(w, "/energy", month="1951-01")
    assert [b["number"] for b in january["items"]] == ["T-00012"] and january["total"] == 1, "the month a bill ends in"
    assert page(w, "/energy", month="1951-03")["counts"]["issued"] == 1
    w.api("GET", "/energy/bills?month=1951", expect=422)


@BOTH
@pytest.mark.parametrize(("typed", "found"), [("T-0000", 5), ("t-00003", 1), ("%25", 0), ("T_00003", 0), ("%5C", 0)])
def test_what_is_typed_in_the_search_is_only_text(w, base, typed, found):
    copies(w, base, make(w, base), [{} for _ in range(5)])
    assert page(w, base, q=typed)["total"] == found


@BOTH
def test_a_bill_is_found_by_the_name_that_is_written_on_it(w, base):
    """The list shows the name that the bill was made with. The customer may be called otherwise since, and is found by both names."""
    bill = make(w, base)
    written = bill["customer"]["name"]
    w.sql("UPDATE energy_customers SET name = 'שם אחר' WHERE id = ?", bill["customer"]["id"])
    for typed in (written, "שם אחר"):
        assert bill["id"] in [b["id"] for b in page(w, base, q=typed.replace(" ", "%20"))["items"]], typed


def test_the_card_says_how_many_bills_there_are_when_it_does_not_list_them_all(w):
    """60 of a utility are listed, the unpaid ones first. Drafts and voided bills are not on the card, so they are not counted there either."""
    parts = lambda: w.api("GET", f"/customers/{w.customers[DANA]['id']}/parts")["bills"]  # noqa: E731
    power, water = make(w, "/energy"), make(w, WATER)
    copies(w, "/energy", power, [{"state": "paid"}] * 65 + [{"state": "void"}, {"state": "draft", "number": None}])
    copies(w, WATER, water, [{"state": "paid"}] * 59)
    got = parts()
    assert [sum(b["utility"] == u for b in got["items"]) for u in ("power", "water")] == [60, 60]
    assert got["of_all"] == {"power": 66}, "all 60 water bills are listed"
    assert w.api("GET", f"/energy/bills?customer_id={w.customers[DANA]['billing']['id']}")["counts"]["paid"] == 65, "the list that the card leads to"
    w.sql("DELETE FROM energy_bills WHERE id = 'copy00000'")
    w.sql("UPDATE energy_bills SET state = 'void' WHERE id IN ('copy00001', 'copy00002', 'copy00003', 'copy00004', 'copy00005')")
    assert "of_all" not in parts()
