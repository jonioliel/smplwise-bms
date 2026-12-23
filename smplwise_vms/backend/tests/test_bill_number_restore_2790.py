"""BILL-NUMBER-RESTORE-2790: a bill number that was used is never used again, also after a restore to a new installation.

The list of the numbers ever used (`energy_bill_numbers`) is not part of a backup, on purpose. On a new installation it is therefore empty, and
what is left of the used numbers is the restored bills themselves. Electricity and water share one number space, so each of them has to look at the
bills of both. The archives here are written and restored by the product; the readings are invented."""
from __future__ import annotations

import dataclasses
import random
import uuid
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

import test_water_billing_s3 as wt
from energy_billing_world import Clock, FakeReadings, fake_pdf, utc
from smplwise.db import Database
from smplwise.main import create_app
from smplwise.services import backup, ha_sync, water_sampler
from smplwise.services import energy_billing as eb
from smplwise.services import energy_billing_pdf as pdfseam
from smplwise.services import water_billing as wb
from smplwise.services import water_runtime as wr
from smplwise.services.energy_billing_provider import set_provider
from test_bill_ledger_cross_kind import conn, draft, migrated, seal  # noqa: F401 - the fixtures

E, WA = "/api/v1/energy", wt.API
BASE = "2026-09-0001"
KINDS = {"energy": E, "water": WA}
OTHER = {"energy": "water", "water": "energy"}


class Site:
    """One installation with both kinds of bills for one customer."""

    def __init__(self, settings) -> None:
        wr.reset()
        wb.reset()
        self.settings, self.db = settings, Database(settings.db_path)
        self.c = TestClient(create_app(settings))
        assert self.c.get("/api/v1/me").status_code == 200

    def ok(self, method: str, path: str, **body):
        r = self.c.request(method, path, json=body or None)
        assert r.status_code in (200, 201), f"{method} {path}: {r.text}"
        return r.json()

    def build(self) -> "Site":
        with self.db.connection(durable=False) as conn:
            for eid, (name, state, attrs) in wt.SENSORS.items():
                ha_sync.upsert_state(conn, {"entity_id": eid, "state": state, "attributes": {"friendly_name": name, **attrs}})
        self.ok("PUT", f"{WA}/settings", **{"water.enabled": True})
        self.ok("POST", f"{E}/vat-rates", effective_from="2025-01-01", rate_percent="18")
        ids = wt.setup_billing(self.c, self.settings)
        wt.account(self.c, ids, "מים", {"m": ids["apt"]})
        wt.account(self.c, ids, "מים, גינה", {"m": ids["garden"]})
        tariff = self.ok("POST", f"{E}/tariffs", name="כללי", price="0.5430", price_mode="ex_vat", effective_from="2026-01-01")
        for name, formula in (("חשמל", "[לוח ראשי]"), ("חשמל, לובי", "[מזגן לובי]")):
            self.ok("POST", f"{E}/accounts", name=name, customer_id=ids["customer"]["id"], formula={"text": formula}, tariff_id=tariff["id"], period_months=1,
                    period_anchor_day=1, first_period_start="2026-09-01", auto_mode="off")
        return self

    def account(self, kind: str, second: bool = False) -> str:
        names = {"energy": ("חשמל", "חשמל, לובי"), "water": ("מים", "מים, גינה")}[kind]
        with self.db.connection(mode="read") as conn:
            return conn.execute(f"SELECT id FROM {kind}_accounts WHERE name = ?", (names[second],)).fetchone()[0]

    def issue(self, kind: str, second: bool = False) -> dict:
        return self.seal(kind, self.ok("POST", f"{KINDS[kind]}/accounts/{self.account(kind, second)}/bills", period=wt.SEPT, client_request_id=uuid.uuid4().hex))

    def seal(self, kind: str, bill: dict) -> dict:
        return self.ok("POST", f"{KINDS[kind]}/bills/{bill['id']}/issue", row_version=bill["row_version"], client_request_id=uuid.uuid4().hex)

    def void(self, kind: str, bill: dict) -> dict:
        return self.ok("POST", f"{KINDS[kind]}/bills/{bill['id']}/void", row_version=bill["row_version"], reason="טעות")

    def correct(self, kind: str, bill: dict) -> dict:
        return self.seal(kind, self.ok("POST", f"{KINDS[kind]}/bills/{bill['id']}/correct", client_request_id=uuid.uuid4().hex))

    def moved(self, mode: str = "replace") -> "Site":
        """A backup of this installation, restored to a new one."""
        with self.db.connection() as conn:
            name = backup.create(self.settings, conn)["name"]
        new = Site(dataclasses.replace(self.settings, data_dir=self.settings.data_dir.parent / "new"))
        with new.db.connection() as conn:
            backup.restore(new.settings, conn, backup.backups_dir(self.settings) / name, mode=mode)
            assert conn.execute("SELECT COUNT(*) FROM energy_bill_numbers").fetchone()[0] == 0, "the list of used numbers is not in a backup"
            meters = [r["id"] for r in conn.execute("SELECT id FROM water_meters")]
        # the hourly readings of water are not in a backup either; the new installation measured the month again
        wt.feed_hourly(new.settings, dict.fromkeys(meters, 50), wt.local(9, 1), wt.local(10, 1))
        return new

    def numbers(self) -> list[str]:
        with self.db.connection(mode="read") as conn:
            return sorted(r[0] for r in conn.execute("SELECT number FROM energy_bills WHERE number IS NOT NULL UNION ALL SELECT number FROM water_bills WHERE number IS NOT NULL"))


@pytest.fixture()
def site(settings, monkeypatch):
    water_sampler.SAMPLER.shutdown()
    readings = FakeReadings()
    for mid, name in (("m1", "לוח ראשי"), ("m2", "מזגן לובי")):
        readings.add_meter(mid, name)
        for at, wh in ((utc(2026, 8, 31, 21), 1_000_000), (utc(2026, 9, 30, 21), 1_776_200), (utc(2026, 10, 1, 21), 1_800_000)):
            readings.read(mid, at, wh)
    set_provider(readings)
    pdfseam.set_renderer(fake_pdf)
    clock = Clock(wt.NOW)
    monkeypatch.setattr(eb, "now_utc", clock)
    monkeypatch.setattr(wb, "now_utc", clock)
    wb.set_now(wt.NOW.timestamp())
    yield Site(settings).build()
    set_provider(None)
    pdfseam.set_renderer(None)
    water_sampler.SAMPLER.shutdown()
    wr.reset()
    wb.reset()


@pytest.mark.parametrize("mode", ["replace", "merge"])
@pytest.mark.parametrize("first", ["water", "energy"])
def test_after_a_restore_to_a_new_installation_the_other_kind_does_not_repeat_a_number(site, first, mode):
    assert site.issue(first)["number"] == BASE
    new = site.moved(mode)
    assert new.issue(OTHER[first])["number"] == f"{BASE}/2"
    assert new.issue(first, second=True)["number"] == f"{BASE}/3"
    assert new.numbers() == [BASE, f"{BASE}/2", f"{BASE}/3"]


@pytest.mark.parametrize("first", ["water", "energy"])
def test_the_number_of_a_void_bill_is_not_used_again_after_a_restore(site, first):
    site.void(first, site.issue(first))
    new = site.moved()
    assert new.issue(OTHER[first])["number"] == f"{BASE}/2"
    assert new.issue(first)["number"] == f"{BASE}/3"


@pytest.mark.parametrize("first", ["water", "energy"])
def test_a_correction_after_a_restore_keeps_the_number_of_its_own_bill(site, first):
    one, two = site.issue(first), site.issue(OTHER[first])
    fixed = site.correct(first, one)
    assert (one["number"], two["number"], fixed["number"]) == (BASE, f"{BASE}/2", f"{BASE}-2")
    new = site.moved()
    assert new.correct(OTHER[first], two)["number"] == f"{BASE}/2-2"
    assert new.correct(first, fixed)["number"] == f"{BASE}-3"
    assert len(set(new.numbers())) == 5


@pytest.mark.parametrize("water_bill", [True, False])
def test_with_the_water_switched_off_electricity_bills_as_always(site, water_bill):
    if water_bill:
        site.issue("water")
    site.ok("PUT", f"{WA}/settings", **{"water.enabled": False})
    new = site.moved()
    assert new.issue("energy")["number"] == (f"{BASE}/2" if water_bill else BASE), "a number that a water bill has is used, whether water is shown or not"


def test_every_kind_looks_at_the_list_and_at_the_bills_of_every_kind():
    tables = {"energy_bill_numbers", *(m.KIND.table for m in (eb, wb))}
    assert all(set(m.KIND.number_tables) == tables and m.KIND.number_tables[0] == "energy_bill_numbers" for m in (eb, wb))


def test_a_deleted_draft_had_no_number_and_a_bill_past_the_kept_years_is_the_known_limit(site):
    """What a new installation cannot know, written in the backup guide: the number of a bill that was not in the backup any more."""
    draft_ = site.ok("POST", f"{E}/accounts/{site.account('energy')}/bills", period=wt.SEPT, client_request_id=uuid.uuid4().hex)
    assert draft_["number"] is None
    assert site.c.request("DELETE", f"{E}/bills/{draft_['id']}", params={"row_version": draft_["row_version"]}).status_code == 204
    site.issue("water")
    wb.bl.retention(wb.KIND, site.db, utc(2034, 1, 1))
    assert site.numbers() == []
    assert site.issue("energy")["number"] == f"{BASE}/2", "here the list still knows it"
    with site.db.connection() as conn:
        conn.execute("DELETE FROM energy_bills")
    assert site.moved().issue("energy")["number"] == BASE


def test_ordinary_numbering_gives_the_same_numbers_as_before(conn, monkeypatch):  # noqa: F811
    """Without a restore every used number is in the list, so looking at the water bills too changes nothing: 120 random steps, twice."""
    def run() -> list[str]:
        rng, out, bills = random.Random(2790), [], []
        for i in range(120):
            kind, month = rng.choice(("energy", "water")), rng.choice((7, 8, 9))
            what = rng.random()
            if what < 0.6 or not bills:
                bid, revision, replaces = f"b{i}", 1, None
            else:
                kind, old, month, was = bills.pop(rng.randrange(len(bills)))
                if what < 0.75:
                    (eb if kind == "energy" else wb).void_bill(conn, old, "טעות", SimpleNamespace(user_id="u", username="u", display_name="u"), None)
                    continue
                bid, revision, replaces = f"b{i}", was + 1, old
            row = draft(conn, kind, bid, period_start=f"2026-{month:02d}-01", period_end=f"2026-{month + 1:02d}-01", account=f"acc-{i}", revision=revision, replaces=replaces)
            out.append(seal(conn, kind, row))
            bills.append((kind, bid, month, revision))
        return out

    conn.execute("BEGIN")
    now = run()
    conn.execute("ROLLBACK")
    monkeypatch.setattr(eb, "KIND", dataclasses.replace(eb.KIND, number_tables=("energy_bill_numbers", "energy_bills")))
    assert run() == now and len(set(now)) == len(now) > 80
