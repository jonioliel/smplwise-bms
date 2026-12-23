"""BILL-DRAFT-CLEANUP-2800: the 30 days of a draft (`bill_ledger.retention`) and the days that only this draft covers.

A bill was cancelled and its days wait in a draft: a correction, or a new draft a person made. When the draft is removed after 30 days, no
bill covers its days, and the automatic run settled them already with the cancelled bill. Electricity and water, on the worlds of
test_energy_billing_api and test_water_billing_s3. All data is made up."""
from __future__ import annotations

import datetime as dt
import uuid
from collections.abc import Callable
from dataclasses import dataclass

import pytest
import test_energy_billing_api as power
import test_water_billing_s3 as tap
from test_energy_billing_api import w  # noqa: F401 - the fixture
from test_water_billing_s3 import app  # noqa: F401 - the fixture

from smplwise.db import Database
from smplwise.services import energy_billing as eb
from smplwise.services import water_billing as wb

SEPT = {"from": "2026-09-01", "to": "2026-09-30"}


@dataclass
class Bills:
    """One account of one kind, that begins on 1 September."""
    c: object
    db: Database
    base: str
    kind: str
    aid: str
    october: dt.datetime
    clean: Callable
    auto: Callable

    def post(self, path: str, body: dict, expect: int = 200) -> dict:
        r = self.c.post(f"{self.base}{path}", json=body)
        assert r.status_code == expect, r.text
        return r.json()

    def drafted(self) -> dict:
        return self.post(f"/accounts/{self.aid}/bills", {"period": SEPT, "client_request_id": uuid.uuid4().hex}, 201)

    def issue(self, bill: dict) -> dict:
        return self.post(f"/bills/{bill['id']}/issue", {"row_version": bill["row_version"], "client_request_id": uuid.uuid4().hex})

    def correction(self, bill: dict) -> dict:
        return self.post(f"/bills/{bill['id']}/correct", {"client_request_id": uuid.uuid4().hex}, 201)

    def cancel(self, bill: dict) -> None:
        self.post(f"/bills/{bill['id']}/void", {"reason": "טעות"})

    def september(self) -> list[tuple[str, str]]:
        """What covers September: (origin, state) of every bill that is not cancelled."""
        with self.db.connection(mode="read") as conn:
            return [tuple(r) for r in conn.execute(f"SELECT origin, state FROM {self.kind}_bills WHERE account_id = ? AND state != 'void' "
                                                   "AND period_start <= '2026-09-01' AND period_end >= '2026-10-01'", (self.aid,)).fetchall()]

    def a_month_later(self) -> dict:
        """31 days without a touch: the clean-up, and then the automatic run. Returns what the clean-up removed."""
        with self.db.connection(mode="read") as conn:
            written = conn.execute(f"SELECT MAX(updated_at) FROM {self.kind}_bills").fetchone()[0]
        later = dt.datetime.fromisoformat(written.replace("Z", "+00:00")) + dt.timedelta(days=31)
        removed = self.clean(later)
        self.auto(later)
        return removed

    def status(self) -> dict:
        return self.c.get(f"{self.base}/accounts/{self.aid}/status").json()

    def gaps(self) -> list[dict]:
        return self.status()["billing_gaps"]

    def days(self, first: str, last: str) -> dict:
        """An issued bill of these days."""
        return self.issue(self.post(f"/accounts/{self.aid}/bills", {"period": {"from": first, "to": last}, "client_request_id": uuid.uuid4().hex}, 201))


@pytest.fixture(params=["energy", "water"])
def bills(request) -> Callable[[str], Bills]:
    if request.param == "energy":
        world = request.getfixturevalue("w")
        power.golden_readings(world)

        def make(mode: str) -> Bills:
            aid = power.setup_billing(world, auto_mode=mode)["account"]["id"]
            return _aged(Bills(world.c, world.db, power.API, "energy", aid, power.utc(2026, 10, 2, 9),
                               lambda now: eb.retention(world.db, world.settings.data_dir, now=now), lambda now: eb.auto_generate(world.db, now=now)))
    else:
        c, settings = request.getfixturevalue("app")
        db, ids = Database(settings.db_path), tap.setup_billing(c, settings)

        def make(mode: str) -> Bills:
            aid = tap.account(c, ids, "דירה 12", {"m": ids["apt"]}, auto_mode=mode)["id"]
            return _aged(Bills(c, db, tap.API, "water", aid, tap.NOW, lambda now: wb.retention(db, now=now), lambda now: wb.auto_generate(db, settings, now=now)))
    return make


def _aged(b: Bills) -> Bills:
    with b.db.connection() as conn:
        conn.execute(f"UPDATE {b.kind}_accounts SET created_at = '2026-08-15T00:00:00Z' WHERE id = ?", (b.aid,))
    return b


def first_bill(b: Bills, mode: str) -> dict:
    """September, issued: made by the automatic run, or by a person where the run is off."""
    if mode == "off":
        return b.issue(b.drafted())
    assert b.auto(b.october).created == 1
    [made] = b.c.get(f"{b.base}/bills", params={"account_id": b.aid}).json()["items"]
    return b.issue(b.c.get(f"{b.base}/bills/{made['id']}").json())


@pytest.mark.parametrize("mode", ["draft", "off"])
def test_a_correction_is_not_removed_when_nothing_else_covers_its_days(bills, mode):
    b = bills(mode)
    bill = first_bill(b, mode)
    b.correction(bill)
    b.cancel(bill)
    assert b.september() == [("manual", "draft")], "the correction alone"
    removed = b.a_month_later()
    assert b.september() != [], f"September is on no bill and no draft; removed {removed}, and the account says {b.gaps()}"


def test_a_new_draft_after_a_cancelled_bill_does_not_leave_its_days_to_nobody(bills):
    """The automatic run made September once and does not make it again. A person made it after the cancelling."""
    b = bills("draft")
    b.cancel(first_bill(b, "draft"))
    b.drafted()
    removed = b.a_month_later()
    assert b.september() != [], f"September is on no bill and no draft; removed {removed}, and the account says {b.gaps()}"


@pytest.mark.parametrize("mode", ["draft", "off"])
def test_a_correction_of_a_bill_that_stands_is_removed_as_before(bills, mode):
    b = bills(mode)
    b.correction(first_bill(b, mode))
    assert b.a_month_later()["drafts"] == 1
    assert [state for _origin, state in b.september()] == ["issued"], "its bill covers the days"


def test_a_draft_of_a_person_goes_and_the_automatic_run_makes_the_days_again(bills):
    b = bills("draft")
    b.drafted()
    assert b.auto(b.october).skipped == 1
    assert b.a_month_later()["drafts"] == 1
    assert b.september() == [("auto", "draft")]


# ================================================================ the days are named, and somebody answers

def test_the_days_of_a_cancelled_bill_are_named_until_they_are_billed_again(bills):
    b = bills("off")
    b.cancel(first_bill(b, "off"))
    assert b.gaps() == [{**SEPT, "cancelled": True}], "the only bill of the account: nothing stands on both sides of the days"
    draft = b.drafted()
    assert b.gaps() == [], "they are being billed"
    b.issue(draft)
    assert b.gaps() == []


def test_a_bill_that_was_replaced_by_its_correction_leaves_no_gap(bills):
    b = bills("off")
    b.issue(b.correction(first_bill(b, "off")))
    assert b.gaps() == []


def test_two_cancelled_bills_are_two_gaps_and_days_beside_one_are_a_part_of_it(bills):
    b = bills("off")
    first, second, _last = b.days("2026-09-01", "2026-09-08"), b.days("2026-09-09", "2026-09-15"), b.days("2026-09-21", "2026-09-30")
    assert b.gaps() == [{"from": "2026-09-16", "to": "2026-09-20", "cancelled": False}]
    b.cancel(second)
    assert b.gaps() == [{"from": "2026-09-09", "to": "2026-09-20", "cancelled": True}]
    b.cancel(first)
    assert b.gaps() == [{"from": "2026-09-01", "to": "2026-09-08", "cancelled": True}, {"from": "2026-09-09", "to": "2026-09-20", "cancelled": True}]
    b.days("2026-09-05", "2026-09-12")
    assert [(g["from"], g["to"]) for g in b.gaps()] == [("2026-09-01", "2026-09-04"), ("2026-09-13", "2026-09-20")]


def test_giving_the_days_up_needs_a_reason_and_can_be_taken_back(bills):
    b = bills("off")
    b.cancel(first_bill(b, "off"))
    url, days = f"/accounts/{b.aid}/days-without-bill", {"from": "2026-09-01", "to": "2026-09-30"}
    assert b.post(url, {**days, "reason": "  "}, 422)["code"] == "reason_required"
    assert b.post(url, {**days, "to": "2026-09-29", "reason": "ויתור"}, 409)["code"] == "gap_changed", "only the days the page names"
    assert b.gaps() == [{**days, "cancelled": True}]

    said = b.post(url, {**days, "reason": " הדירה הייתה ריקה "})
    assert said["billing_gaps"] == [] and [(g["from"], g["to"], g["reason"]) for g in said["days_given_up"]] == [("2026-09-01", "2026-09-30", "הדירה הייתה ריקה")]
    assert said["days_given_up"][0]["by"] and b.status()["days_given_up"] == said["days_given_up"]
    assert b.post(url, {**days, "reason": "שוב"}, 409)["code"] == "gap_changed"
    with b.db.connection(mode="read") as conn:
        logged = conn.execute("SELECT action, details_json FROM audit_log WHERE action LIKE '%days_given_up'").fetchall()
    assert len(logged) == 1 and "ריקה" not in logged[0]["details_json"], "the reason stays with the account"

    back = b.c.delete(f"{b.base}{url}", params=days)
    assert back.status_code == 200 and back.json() == {"billing_gaps": [{**days, "cancelled": True}], "days_given_up": []}
    assert b.c.delete(f"{b.base}{url}", params=days).status_code == 409


def test_a_draft_of_days_that_were_given_up_is_removed_as_before(bills):
    b = bills("off")
    b.cancel(first_bill(b, "off"))
    b.post(f"/accounts/{b.aid}/days-without-bill", {**SEPT, "reason": "הדירה הייתה ריקה"})
    b.drafted()
    assert b.a_month_later()["drafts"] == 1 and b.gaps() == []
