"""WATER-PART-MEASURED-HOLD-2830 (owner, 2026-12-25): a water bill that is issued automatically while a meter was measured for only a part of its period waits
for a person. The settings can choose to issue it all the same.

One meter, 50 litres in every hour of September 2026, and the automatic run on the 1st of October. All data is made up."""
from __future__ import annotations

import json
import uuid

import pytest
from conftest import as_user
from test_bill_same_days_2800 import _backdate, _notices
from test_util_followups_2580 import _water_manager
from test_water_billing_s3 import API, NOW, TZ, account, app, local, meter  # noqa: F401 - `app` is a fixture

from smplwise.db import Database
from smplwise.services import before_issue, bill_part_measured, energy_notify
from smplwise.services import energy_store as st
from smplwise.services import water_billing as wb
from smplwise.services import water_meters as wm
from smplwise.services import water_settings as ws

KEY = "water.auto_bill_hold_part_measured"
ADDED = 14 * 24 + 11  # the hour of the month in which the meter was added: 15 September, 11:00
END = 721


class World:
    def __init__(self, app) -> None:  # noqa: F811
        self.c, self.settings = app
        self.db = Database(self.settings.db_path)
        self.customer = self.c.post(f"{API}/customers", json={"name": "דני כהן", "address": "דירה 12"}).json()
        self.tariff = self.c.post(f"{API}/tariffs", json={"name": "מים", "water_price": "10.00", "sewage_price": "0", "effective_from": "2026-01-01"}).json()

    def month(self, first: int, last: int = END) -> tuple[int, int, dict]:
        """A meter that was read from one hour of September to another, its group, and the automatic run: how many drafts, how many of them were issued, and the bill."""
        self.mid = meter(self.c, "sensor.water_apt", kind="sub")
        with self.db.connection() as conn:
            conn.execute("UPDATE water_meters SET created_at = '2026-08-20T00:00:00Z' WHERE id = ?", (self.mid,))
        wm.store_for(self.settings).apply([st.Sample(self.mid, local(9, 1) + h * 3600, 100_000_000 + h * 50_000, 20000.0) for h in range(first, last)], TZ)
        aid = account(self.c, {"customer": self.customer, "tariff": self.tariff}, "דירה 12", {"m": self.mid})["id"]
        with self.db.connection() as conn:
            _backdate(conn, "water_accounts", aid)
        out = wb.auto_generate(self.db, self.settings, now=NOW)
        [b] = self.c.get(f"{API}/bills", params={"account_id": aid}).json()["items"]
        return out.created, out.issued, self.now(b)

    def now(self, b: dict) -> dict:
        return self.c.get(f"{API}/bills/{b['id']}").json()

    def again(self, b: dict) -> dict:
        assert self.c.post(f"{API}/bills/{b['id']}/recalculate", json={"row_version": self.now(b)["row_version"]}).status_code == 200
        return self.now(b)

    def held(self, b: dict) -> list[list[str]]:
        items = self.c.get(f"{API}/bills/{b['id']}/events").json()["items"]
        return [e["details"]["why"] for e in items if e["action"] in (before_issue.HELD, before_issue.WAITS)]


@pytest.fixture
def w(app):  # noqa: F811
    return World(app)


def test_a_meter_that_was_added_inside_the_period_keeps_the_bill_a_draft(w):
    created, issued, b = w.month(ADDED)
    assert (created, issued, b["state"], b["m3"], b["waits_for"]) == (1, 0, "draft", "18.450", "part_measured")
    assert w.held(b) == [["part_measured"]]
    [row] = w.c.get(f"{API}/bills", params={"state": "draft"}).json()["items"]
    assert row["waits_for"] == "part_measured", "in the list too"
    assert "נמדד רק בחלק מהתקופה" in _notices(w.db, "water.bill_draft")[0]["body"]


def test_a_person_issues_it_and_needs_no_reason(w):
    b = w.month(ADDED)[2]
    said = w.c.get(f"{API}/bills/{b['id']}/before-issue").json()
    assert (said["readings"], said["revision"], said["reason_required"]) == ([], None, False)
    r = w.c.post(f"{API}/bills/{b['id']}/issue", json={"row_version": b["row_version"], "client_request_id": uuid.uuid4().hex})
    assert (r.status_code, r.json()["state"], r.json()["m3"], r.json()["waits_for"]) == (200, "issued", "18.450", None), r.text


def test_when_the_missing_reading_was_typed_it_waits_no_longer(w):
    b = w.month(ADDED)[2]
    assert w.again(b)["waits_for"] == "part_measured", "nothing changed yet"
    r = w.c.post(f"{API}/meters/{w.mid}/manual-readings", json={"read_at": "2026-08-31T21:00:00Z", "value": "100", "unit": "m3"})
    assert r.status_code == 200, r.text
    b = w.again(b)
    assert (b["m3"], b["state"], b["waits_for"], w.held(b)) == ("36.000", "draft", None, [["part_measured"], []])


@pytest.mark.parametrize("last, state", [(20 * 24, "draft"), (END, "issued")], ids=["silent since the 21st", "to the end"])
def test_a_meter_that_stopped_before_the_end(w, last, state):
    b = w.month(0, last)[2]
    assert (b["state"], b["waits_for"]) == (state, "part_measured" if state == "draft" else None)


def test_the_other_choice_issues_it_with_the_note_it_had(w):
    assert w.c.put(f"{API}/settings", json={KEY: False}).status_code == 200
    created, issued, b = w.month(ADDED)
    assert (created, issued, b["state"], b["m3"], b["waits_for"], w.held(b)) == (1, 1, "issued", "18.450", None, [])
    assert "opening_first_reading" in [n["code"] for n in b["snapshot"]["notes"]]


def test_who_may_choose_and_what_is_kept(w):
    url = f"{API}/settings"
    got = w.c.get(url).json()
    assert (got["values"][KEY], got["editable"][KEY], got["ranges"][KEY]["permission"]) == (True, True, "water.manage") and ws.HOLD_PART == KEY
    assert w.c.put(url, json={KEY: "no"}).status_code == 422
    assert w.c.put(url, json={KEY: False}, headers=as_user("nobody")).status_code == 403
    r = w.c.put(url, json={KEY: False}, headers=_water_manager(w.c, w.settings))
    assert (r.status_code, r.json()["values"][KEY]) == (200, False)
    with w.db.connection(mode="read") as conn:
        row = conn.execute("SELECT details_json FROM audit_log WHERE action = 'infra.water.settings.update' ORDER BY id DESC LIMIT 1").fetchone()
    assert json.loads(row[0]) == {"keys": [KEY], "hold_part_measured": False}


def _said(code: str, at: str | None) -> dict:
    return {"period": {"from": "2026-09-01", "to": "2026-09-30", "timezone": TZ}, "notes": [{"code": code, "meter_id": "m", "at": at}]}


@pytest.mark.parametrize("code, at, part", [
    ("opening_first_reading", "2026-08-31T21:00:00Z", False), ("opening_first_reading", "2026-09-01T20:59:00Z", False), ("opening_first_reading", "2026-09-01T21:00:00Z", True),
    ("meter_not_reporting", "2026-09-29T21:00:00Z", False), ("meter_not_reporting", "2026-09-29T20:59:00Z", True), ("meter_not_reporting", None, True),
    ("carried_in", "2026-09-10T00:00:00Z", False)])
def test_a_whole_day_is_missing_or_it_is_not_said(code, at, part):
    """The first day and the last one count as measured from any hour of them, in the time of the place."""
    assert bill_part_measured.meters(_said(code, at)) == (["m"] if part else [])


def test_the_notice_says_it_in_water_alone():
    assert "part_measured" in energy_notify.WATER_WAITS_HE
