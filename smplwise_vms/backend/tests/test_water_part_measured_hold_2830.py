"""WATER-PART-MEASURED-HOLD-2830 (owner, 2026-12-25): a water bill that is issued automatically while a meter was measured for only a part of its period waits
for a person. The settings can choose to issue it all the same.

One meter, 50 litres in every hour of September 2026, and the automatic run on the 1st of October. All data is made up."""
from __future__ import annotations

import datetime as dt
import json
import uuid

import pytest
from conftest import as_user
from test_bill_same_days_2800 import _backdate, _notices
from test_bill_subtracted_silent_2820 import WAITS, auto, energy_app, pair, silent, water_app, world  # noqa: F401 - fixtures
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

    def month(self, first: int, last: int = END, every: tuple[int, ...] = tuple(range(24))) -> tuple[int, int, dict]:
        """A meter that was read from one hour of September to another, at `every` one of these hours of the day, its group, and the automatic run: how many drafts, how many of them were issued, and the bill."""
        self.mid = meter(self.c, "sensor.water_apt", kind="sub")
        added = dt.datetime.fromtimestamp(local(9, 1) + first * 3600, dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ") if first else "2026-08-20T00:00:00Z"
        with self.db.connection() as conn:
            conn.execute("UPDATE water_meters SET created_at = ? WHERE id = ?", (added, self.mid))
            conn.execute("UPDATE water_meter_epochs SET started_at = ? WHERE meter_id = ?", (added, self.mid))
        wm.store_for(self.settings).apply([st.Sample(self.mid, local(9, 1) + h * 3600, 100_000_000 + h * 50_000, 20000.0) for h in range(first, last) if h % 24 in every], TZ)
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
    assert (created, issued, b["state"], b["m3"], b["waits_for"]) == (1, 0, "draft", "18.650", "part_measured")
    assert w.held(b) == [["part_measured"]]
    [row] = w.c.get(f"{API}/bills", params={"state": "draft"}).json()["items"]
    assert row["waits_for"] == "part_measured", "in the list too"
    assert "נמדד רק בחלק מהתקופה" in _notices(w.db, "water.bill_draft")[0]["body"]


def test_a_person_issues_it_and_needs_no_reason(w):
    b = w.month(ADDED)[2]
    said = w.c.get(f"{API}/bills/{b['id']}/before-issue").json()
    assert (said["readings"], said["revision"], said["reason_required"]) == ([], None, False)
    r = w.c.post(f"{API}/bills/{b['id']}/issue", json={"row_version": b["row_version"], "client_request_id": uuid.uuid4().hex})
    assert (r.status_code, r.json()["state"], r.json()["m3"], r.json()["waits_for"]) == (200, "issued", "18.650", None), r.text


def test_when_the_missing_reading_was_typed_it_waits_no_longer(w):
    b = w.month(ADDED)[2]
    assert w.again(b)["waits_for"] == "part_measured", "nothing changed yet"
    r = w.c.post(f"{API}/meters/{w.mid}/manual-readings", json={"read_at": "2026-08-31T21:00:00Z", "value": "100", "unit": "m3"})
    assert r.status_code == 200, r.text
    b = w.again(b)
    assert (b["m3"], b["state"], b["waits_for"], w.held(b)) == ("36.000", "draft", None, [["part_measured"], []])


HOURLY, DAILY, BY_DAY = tuple(range(24)), (6,), tuple(range(6, 22))


@pytest.mark.parametrize("every, last, state", [
    (HOURLY, 20 * 24, "draft"), (HOURLY, END - 4, "draft"), (HOURLY, END, "issued"),
    (DAILY, END, "issued"), (DAILY, 29 * 24, "draft"), (BY_DAY, END, "issued"), (BY_DAY, 29 * 24, "draft")],
    ids=["silent since the 21st", "every hour, and the last four are missing", "every hour, to the end", "once a day, to the last day", "once a day, and the last day is missing",
         "quiet every night", "quiet every night, and the last day is missing"])
def test_a_meter_that_stopped_before_the_end(w, every, last, state):
    """Stopped is by its own pace: a meter that is read once a day is no meter that stopped at six in the morning of the last day."""
    b = w.month(0, last, every)[2]
    assert (b["state"], b["waits_for"]) == (state, "part_measured" if state == "draft" else None)
    assert any(m.get("stopped") for m in b["snapshot"]["meters"]) is (state == "draft")


def test_the_other_choice_issues_it_with_the_note_it_had(w):
    assert w.c.put(f"{API}/settings", json={KEY: False}).status_code == 200
    created, issued, b = w.month(ADDED)
    assert (created, issued, b["state"], b["m3"], b["waits_for"], w.held(b)) == (1, 1, "issued", "18.650", None, [])
    assert "opening_first_reading" in [n["code"] for n in b["snapshot"]["notes"]]


def test_a_meter_that_is_taken_off_waits_for_the_reason_of_its_own(pair, monkeypatch):  # noqa: F811
    """BILL-SUBTRACTED-SILENT-2820 holds it, whatever is chosen here: the bill does not wait for two reasons that are one."""
    if pair.q == "kwh":
        pytest.skip("this row is of the water")
    silent(pair, last=755)
    _created, issued, _failed, [bill] = auto(pair, monkeypatch)
    assert (issued, bill["state"], bill["waits_for"]) == (0, "draft", WAITS)
    items = pair.ok(pair.c.get(f"{pair.api}/bills/{bill['id']}/events"))["items"]
    assert {x for e in items if e["action"] in (before_issue.HELD, before_issue.WAITS) for x in e["details"]["why"]} == {WAITS}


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


@pytest.mark.parametrize("at, part", [("2026-08-31T21:00:00Z", False), ("2026-09-01T20:59:00Z", False), ("2026-09-01T21:00:00Z", True)])
def test_the_first_day_counts_as_measured_from_any_hour_of_it(at, part):
    """In the time of the place."""
    said = {"period": {"from": "2026-09-01", "to": "2026-09-30", "timezone": "Asia/Jerusalem"}, "meters": [{"meter_id": "m"}],
            "notes": [{"code": "opening_first_reading", "meter_id": "m", "at": at}, {"code": "carried_in", "meter_id": "m", "at": "2026-09-10T00:00:00Z"}]}
    assert bill_part_measured.meters(said) == (["m"] if part else [])


HOUR, DAY = 3600, 86400


@pytest.mark.parametrize("usual, silent, stopped", [(None, DAY, False), (None, DAY + 1, True), (HOUR, 90 * 60, False), (HOUR, 90 * 60 + 1, True), (DAY, 36 * HOUR, False), (DAY, 36 * HOUR + 1, True)])
def test_a_meter_stopped_when_it_is_silent_for_half_as_long_again_as_it_ever_is(usual, silent, stopped):
    assert bill_part_measured.stopped(usual, silent) is stopped


def test_the_notice_says_it_in_water_alone():
    assert "part_measured" in energy_notify.WATER_WAITS_HE
