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

    def gaps(self) -> list[dict]:
        return self.c.get(f"{self.base}/accounts/{self.aid}/status").json()["billing_gaps"]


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
