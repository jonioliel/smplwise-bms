"""WATER-CLIMB-WARN-2810 (owner, 24.12): nobody sees the warning of a bill that is issued automatically. A water bill whose doubtful climbs are more than a tenth of it stays a
draft that says why; the settings of the water can choose to issue it all the same, and then the bill itself says so.

By hand: October has 745 hours (the clock goes back), 45 L each: 33.525 m3. The counter climbs by some litres at hour 700 and falls by the same after the end. With 3,725 L the bill
has 37.250 m3 and the climb is exactly a tenth of it. With one litre more it is above that: 3.726 of 37.251."""
from __future__ import annotations

import datetime as dt
import json
import uuid

import pytest
from conftest import as_user
from test_bill_removed_and_back_2800 import WAPI, Water, water_app  # noqa: F401 - a fixture
from test_bill_same_days_2800 import _backdate, _notices
from test_util_followups_2580 import _water_manager

from smplwise.db import Database
from smplwise.services import before_issue, energy_notify, notify_policy_en
from smplwise.services import energy_billing as eb
from smplwise.services import water_billing as wb
from smplwise.services import water_settings as ws

NOW = dt.datetime(2026, 11, 1, 9, tzinfo=dt.timezone.utc)
TENTH = 3_725
UP_AT = 700  # 03:00 on October 30th, two days before the counter falls: a week is the most that a climb and a fall belong together
SETTINGS = "/api/v1/infra/water/settings"


class Auto(Water):
    hour = 45_000

    def __init__(self, app, monkeypatch) -> None:
        super().__init__(app)
        self.settings = app[1]
        for module in (eb, wb):
            monkeypatch.setattr(module, "now_utc", lambda: NOW)
        wb.set_now(NOW.timestamp())
        self.limit = 20_000.0
        with self.db.connection() as conn:
            conn.execute("UPDATE water_meters SET max_flow_lph = ? WHERE id = ?", (self.limit, self.mid))
        self.aid = self.account("automatic", first_period_start="2026-10-01")

    def month(self, litres: int) -> tuple[int, int, dict]:
        """The automatic run after the end of October: how many drafts, how many of them were issued, and the bill."""
        self.shown = lambda h: self.base + h * self.hour + 1000 * litres * ((h >= UP_AT) - (h >= 750))
        self.until(755)
        with self.db.connection() as conn:
            _backdate(conn, "water_accounts", self.aid)
        out = wb.auto_generate(self.db, self.settings, now=NOW)
        [bill] = self.ok(self.c.get(f"{WAPI}/bills", params={"account_id": self.aid}))["items"]
        return out.created, out.issued, self.now(bill)

    def events(self, bill: dict) -> list[tuple]:
        items = self.ok(self.c.get(f"{WAPI}/bills/{bill['id']}/events"))["items"]
        return [(e["action"], e["details"]) for e in items if e["action"] in (before_issue.HELD, before_issue.WAITS, before_issue.CLIMB_TOLD)]


@pytest.fixture()
def auto(water_app, monkeypatch) -> Auto:  # noqa: F811
    return Auto(water_app, monkeypatch)


def _told(bill: dict, amount: str) -> list[tuple]:
    return [("climb_told", {"meter": bill["snapshot"]["meters"][0]["name"], "m3": amount, "day": "2026-10-30", "last_day": "2026-10-30"})]


def test_more_than_a_tenth_stays_a_draft_and_says_why(auto):
    created, issued, bill = auto.month(TENTH + 1)
    assert (created, issued, bill["state"], bill["m3"], bill["waits_for"]) == (1, 0, "draft", "37.251", "meter_climb")
    assert auto.events(bill) == [("auto_held", {"why": ["meter_climb"]})]
    assert "עלייה פתאומית של מונה" in _notices(auto.db, "water.bill_draft")[0]["body"]
    [row] = auto.ok(auto.c.get(f"{WAPI}/bills", params={"state": "draft"}))["items"]
    assert row["waits_for"] == "meter_climb", "in the list too"
    # computed again it waits for the same, and a person needs no reason, as with a bill that he made himself
    again = auto.again(bill)
    assert (again["m3"], again["total"], again["waits_for"], len(auto.events(bill))) == ("37.251", bill["total"], "meter_climb", 1)
    said = auto.said(bill)
    assert ([(r["kind"], r["amount"]) for r in said["small"]], said["revision"], said["reason_required"]) == ([("climbed", "3.726")], None, False)
    done = auto.ok(auto.c.post(f"{WAPI}/bills/{bill['id']}/issue", json={"row_version": again["row_version"], "client_request_id": uuid.uuid4().hex}))
    assert (done["state"], done["m3"], done["total"], done["waits_for"]) == ("issued", "37.251", bill["total"], None)


def test_exactly_a_tenth_is_issued_and_says_it(auto):
    created, issued, bill = auto.month(TENTH)
    assert (created, issued, bill["state"], bill["m3"], bill["waits_for"]) == (1, 1, "issued", "37.250", None)
    assert auto.events(bill) == _told(bill, "3.725")


def test_without_a_climb_nothing_is_said(auto):
    created, issued, bill = auto.month(0)
    assert (created, issued, bill["m3"], auto.events(bill)) == (1, 1, "33.525", [])


def test_the_other_choice_issues_it_and_the_bill_says_it(auto):
    auto.ok(auto.c.put(SETTINGS, json={ws.HOLD_CLIMB: False}))
    created, issued, bill = auto.month(TENTH + 1)
    assert (created, issued, bill["state"], bill["m3"], bill["waits_for"]) == (1, 1, "issued", "37.251", None)
    assert auto.events(bill) == _told(bill, "3.726")


def test_a_draft_whose_climb_is_not_doubtful_any_more_waits_no_longer(auto):
    bill = auto.month(TENTH + 1)[2]
    waits = lambda: auto.now(bill)["waits_for"]  # noqa: E731
    for doubtful, says in ((False, None), (False, None), (True, "meter_climb")):
        with auto.db.connection() as conn:
            before_issue.note(wb.KIND, conn, bill["id"], before_issue.Readings(doubtful=doubtful))
        assert waits() == says
    assert [d["why"] for _a, d in auto.events(bill)] == [["meter_climb"], [], ["meter_climb"]], "said once each time"


def test_a_bill_that_a_person_made_waits_for_nothing(auto):
    auto.shown = lambda h: auto.base + h * auto.hour + 1000 * (TENTH + 1) * ((h >= UP_AT) - (h >= 750))
    auto.until(755)
    bill = auto.draft({"from": "2026-10-01", "to": "2026-10-31"})
    assert (bill["m3"], bill["waits_for"], auto.events(bill), [r["kind"] for r in auto.said(bill)["small"]]) == ("37.251", None, [], ["climbed"])


def test_who_may_choose_and_what_is_kept(water_app):  # noqa: F811
    c, settings = water_app
    got = c.get(SETTINGS).json()
    assert (got["values"][ws.HOLD_CLIMB], got["editable"][ws.HOLD_CLIMB], got["ranges"][ws.HOLD_CLIMB]["permission"]) == (True, True, "water.manage")
    assert c.put(SETTINGS, json={ws.HOLD_CLIMB: "no"}).status_code == 422
    assert c.put(SETTINGS, json={ws.HOLD_CLIMB: False}, headers=as_user("nobody")).status_code == 403
    assert c.get(SETTINGS).json()["values"][ws.HOLD_CLIMB] is True
    r = c.put(SETTINGS, json={ws.HOLD_CLIMB: False}, headers=_water_manager(c, settings))
    assert (r.status_code, r.json()["values"][ws.HOLD_CLIMB]) == (200, False), "whoever manages the prices of the water"
    with Database(settings.db_path).connection(mode="read") as conn:
        row = conn.execute("SELECT details_json FROM audit_log WHERE action = 'infra.water.settings.update' ORDER BY id DESC LIMIT 1").fetchone()
    assert json.loads(row[0]) == {"keys": [ws.HOLD_CLIMB], "hold_climb": False}


def test_the_notice_has_its_english():
    said = {*energy_notify.WAITS_HE.values(), *energy_notify.WATER_WAITS_HE.values()}
    assert said == set(notify_policy_en.PARAM_VALUES_EN["water.bill_draft"]["why"]) == set(notify_policy_en.PARAM_VALUES_EN["energy.bill_draft"]["why"])
