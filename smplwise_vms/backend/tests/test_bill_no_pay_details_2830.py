"""BILL-NO-PAY-DETAILS-2830 (docs/changes/BILL-NO-PAY-DETAILS-2830.md): while nobody wrote how to pay, a bill goes out without it, and the tenant does not
see where to pay. The answer before the issue says so (`pay_missing`), for the electricity and the water bill. It is told and nothing more: it asks
for no confirmation, and the bill is issued as always. The world is tests/resident_bills_world.py, and everything here is invented."""
from __future__ import annotations

import json
import sys
from decimal import Decimal
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent))

from conftest import as_user, bind  # noqa: E402
from resident_bills_world import DANA, ELI, OCT, WATER, build, close  # noqa: E402
from tenants_gate_world import crid  # noqa: E402

SETTINGS = "/energy/billing-settings"
TABLES = {"/energy": "energy_bills", WATER: "water_bills"}
BOTH = pytest.mark.parametrize("base", ["/energy", WATER], ids=["electricity", "water"])


@pytest.fixture()
def w(settings, monkeypatch):
    world = build(settings, monkeypatch)
    world.turn_water_on(monkeypatch)
    yield world
    close()


def make(w, base: str, issue: bool = False) -> dict:
    return w.bill(DANA, OCT, issue=issue) if base == "/energy" else w.water_bill(DANA, OCT, issue=issue)


def said(w, base: str, bill: dict, **kw) -> dict:
    return w.api("GET", f"{base}/bills/{bill['id']}/before-issue", **kw)


def correct(w, base: str, bill: dict) -> dict:
    return w.api("POST", f"{base}/bills/{bill['id']}/correct", {"client_request_id": crid()}, 201)


@BOTH
def test_nobody_wrote_how_to_pay_so_it_is_said_and_the_bill_is_issued_as_always(w, base):
    draft = make(w, base)
    told = said(w, base, draft)
    assert told["pay_missing"] is True
    assert (told["revision"], told["reason_required"]) == (None, False), "told, and not asked about"
    bill = w.api("POST", f"{base}/bills/{draft['id']}/issue", {"row_version": draft["row_version"], "client_request_id": crid()})
    assert bill["state"] == "issued"
    assert said(w, base, bill)["pay_missing"] is False, "nothing can be added to an issued bill"


@BOTH
@pytest.mark.parametrize("field", ["account", "link", "phone", "text"])
def test_one_written_field_is_enough(w, base, field):
    draft = make(w, base)
    w.put_pay({field: "https://pay.example.com/bills" if field == "link" else "03-0000000"})
    assert said(w, base, draft)["pay_missing"] is False
    w.put_pay({field: ""})
    assert said(w, base, draft)["pay_missing"] is True, "taken away again"


@BOTH
def test_details_that_are_not_printed_by_the_setting_are_not_missing(w, base):
    w.put_pay({"account": "000123456"})
    w.api("PUT", SETTINGS, {"pay_on_paper": False})
    assert said(w, base, make(w, base))["pay_missing"] is False


@BOTH
def test_a_bill_with_nothing_to_pay_does_not_say_it(w, base):
    draft = make(w, base)
    w.sql(f"UPDATE {TABLES[base]} SET snapshot_json = json_set(snapshot_json, '$.totals.total', '0.00') WHERE id = ?", draft["id"])
    assert said(w, base, draft)["pay_missing"] is False


@BOTH
@pytest.mark.parametrize("left", ["0.00", "10.00"])
def test_a_bill_that_a_credit_covers_does_not_say_it(w, base, left):
    """BILL-CREDIT-NEXT-2830: the bill is whole, and it asks only for what the credit leaves."""
    draft = make(w, base)
    w.sql(f"UPDATE {TABLES[base]} SET snapshot_json = json_set(snapshot_json, '$.credit', json(?)) WHERE id = ?",
          json.dumps({"items": [], "total": "1.00", "to_pay": left}), draft["id"])
    assert said(w, base, draft)["pay_missing"] is (left != "0.00")


@BOTH
def test_a_correction_of_a_paid_bill_says_it_only_when_it_asks_for_money(w, base):
    bill = make(w, base, issue=True)
    w.sql(f"UPDATE {TABLES[base]} SET total = ? WHERE id = ?", str(Decimal(bill["total"]) - 10), bill["id"])
    w.api("POST", f"{base}/bills/{bill['id']}/paid", {"at": "2026-12-09", "before_issue": True})
    draft = correct(w, base, bill)
    assert said(w, base, draft)["pay_missing"] is False, "only the difference is settled"
    w.api("PUT", SETTINGS, {"paid_correction_to_pay": True})
    fresh = w.api("POST", f"{base}/bills/{draft['id']}/recalculate", {"row_version": draft["row_version"]})
    assert "to_pay" in fresh["snapshot"]["paid_before"]
    assert said(w, base, draft)["pay_missing"] is True


@BOTH
def test_a_correction_of_a_bill_that_was_not_paid_says_it(w, base):
    assert said(w, base, correct(w, base, make(w, base, issue=True)))["pay_missing"] is True


@BOTH
def test_whoever_may_not_open_the_settings_is_told_too(w, base):
    """He cannot read the settings himself, so only the server can say it; the answer holds no word of them."""
    draft = make(w, base)
    maya = {"headers": as_user("maya")}
    w.g.c.get("/api/v1/me", **maya)
    bind(w.g.c, w.g.settings, "maya", "customers_manager", "installation", "*")
    w.api("PUT", SETTINGS, {"pay_on_paper": True}, 403, **maya)
    assert said(w, base, draft, **maya)["pay_missing"] is True


def test_a_refused_issue_asks_only_what_it_asked_before(w):
    """The same meter and days in a bill of another customer: the refusal names them, and the missing details are no part of what is confirmed."""
    w.bill(DANA, OCT)
    w.account("again", "מונה 5", "2026-10-01", w.customers[ELI]["billing"]["id"])
    draft = w.bill("again", OCT, issue=False)
    told = said(w, "/energy", draft)
    assert told["pay_missing"] is True and told["revision"]
    w.put_pay({"account": "000123456"})
    after = said(w, "/energy", draft)
    assert after["pay_missing"] is False and after["revision"] == told["revision"]
    w.api("POST", f"/energy/bills/{draft['id']}/issue", {"row_version": draft["row_version"], "client_request_id": crid()}, 409)
