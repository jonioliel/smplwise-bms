"""ELEC-PART-MEASURED-HOLD-2830 (owner, 2026-12-26): an electricity bill that is issued automatically while a meter was measured for only a part of its period, or did
not report at all, waits for a person as a draft with a notice. The settings can choose to issue it all the same. Water has the same in test_water_part_measured_hold_2830.

By hand: October has 745 hours (the clock goes back), 9 kWh each: 6705 kWh. A meter that was first read at hour 345 has 400 of them, 3600 kWh, and one that stopped at
hour 480 has 4320 kWh. All data is made up."""
from __future__ import annotations

import json
import uuid

import pytest
from bill_ratio_story_2790 import account as energy_account
from conftest import as_user
from test_bill_removed_and_back_2800 import E, energy_app  # noqa: F401 - a fixture
from test_bill_same_days_2800 import _backdate, _notices
from test_elec_climb_hold_2810 import SETTINGS, Auto, _audit
from test_energy_store import add_meter
from test_water_billing_s3 import TZ

from smplwise.services import before_issue, notify_policy
from smplwise.services import energy_billing as eb
from smplwise.services import energy_store as st

ADDED, STOPPED, AFTER = 345, 480, 750  # hours of October: the 15th at 09:00, the 21st at 00:00, and a few hours after the end
HOURLY, DAILY = tuple(range(24)), (6,)


class Part(Auto):
    def read(self, first: int = -24, last: int = AFTER, every: tuple[int, ...] = HOURLY, mid: str | None = None) -> None:
        """A meter that was read from one hour of October to another, at `every` one of these hours of the day."""
        self.store.apply([st.Sample(mid or self.mid, self.start + h * 3600, self.base + h * self.hour, self.limit) for h in range(first, last + 1) if h % 24 in every], TZ)

    def made(self) -> tuple[int, int, dict]:
        """The automatic run after the end of October: how many drafts, how many of them were issued, and the bill."""
        with self.db.connection() as conn:
            conn.execute("UPDATE energy_accounts SET first_period_start = '2026-10-01' WHERE id = ?", (self.aid,))
            _backdate(conn, "energy_accounts", self.aid)
        created, issued = self.run()
        [bill] = self.bills()
        return created, issued, self.now(bill)

    def held(self, bill: dict) -> list[list[str]]:
        return [d["why"] for action, d in self.events(bill) if action in (before_issue.HELD, before_issue.WAITS)]

    def pick(self, hold, **kw):
        return self.c.put(SETTINGS, json={"part_measured": {"hold": hold}}, **kw)


@pytest.fixture()
def part(energy_app, monkeypatch) -> Part:  # noqa: F811
    return Part(energy_app, monkeypatch)


def test_a_meter_that_was_added_inside_the_period_keeps_the_bill_a_draft(part):
    part.read(ADDED)
    created, issued, bill = part.made()
    assert (created, issued, bill["state"], bill["kwh"], bill["waits_for"]) == (1, 0, "draft", "3600.00", "part_measured")
    assert part.held(bill) == [["part_measured"]]
    assert part.bills()[0]["waits_for"] == "part_measured", "in the list too"
    [notice] = _notices(part.db, "energy.bill_draft")
    assert "נמדד רק בחלק מהתקופה" in notice["body"] and "מים" not in notice["body"]
    _title, english = notify_policy.render("energy.bill_draft", json.loads(notice["params_json"]), "en")
    assert "measured for only a part of the period" in english and not any("א" <= ch <= "ת" for ch in english)


def test_a_meter_that_never_reported_keeps_the_bill_a_draft(part):
    created, issued, bill = part.made()
    assert (created, issued, bill["state"], bill["kwh"], bill["waits_for"]) == (1, 0, "draft", "0.00", "part_measured")


@pytest.mark.parametrize("every,last,kwh,state", [
    (HOURLY, STOPPED, "4320.00", "draft"), (HOURLY, 741, "6669.00", "draft"), (HOURLY, AFTER, "6705.00", "issued"),
    (DAILY, 726, "6534.00", "issued"), (DAILY, 702, "6318.00", "draft")],
    ids=["silent since the 21st", "every hour, and the last four are missing", "every hour, to the end", "once a day, to the last day", "once a day, and the last day is missing"])
def test_a_meter_that_stopped_before_the_end(part, every, last, kwh, state):
    """Stopped is by its own pace: a meter that is read once a day did not stop at six in the morning of the last day."""
    part.read(last=last, every=every)
    _created, _issued, bill = part.made()
    assert (bill["state"], bill["kwh"], bill["waits_for"]) == (state, kwh, "part_measured" if state == "draft" else None)


def test_a_tariff_by_the_hours_of_the_day_is_the_same(part):
    part.aid = energy_account(part.c, "by the hours", "[feeder]", part.tariffs[1])
    part.read(last=STOPPED)
    _created, issued, bill = part.made()
    assert (issued, bill["state"], bill["kwh"], bill["waits_for"]) == (0, "draft", "4320.00", "part_measured") and bill["snapshot"]["tou"]


@pytest.mark.parametrize("main_from,why", [(-24, ["meter_silent"]), (ADDED, ["meter_silent", "part_measured"])], ids=["it alone", "and another one that is added"])
def test_a_meter_that_is_taken_off_waits_for_the_reason_of_its_own(part, main_from, why):
    """One meter never has two reasons: the sum may be too high for it, and that is what is said. The draft says so when it is made, and the automatic run says all it held it for."""
    main = add_meter(part.db, "main")
    part.aid = energy_account(part.c, "the rest", "3 * [main] - [feeder]", part.tariffs[0])
    part.read(main_from, mid=main)
    part.read(last=STOPPED)
    _created, issued, bill = part.made()
    assert (issued, bill["state"], bill["waits_for"], part.held(bill)) == (0, "draft", "meter_silent", [["meter_silent"], why])


def test_a_person_issues_it_and_needs_no_reason(part):
    part.read(ADDED)
    bill = part.made()[2]
    said = part.said(bill)
    assert (said["readings"], said["revision"], said["reason_required"]) == ([], None, False)
    out = part.ok(part.c.post(f"{E}/bills/{bill['id']}/issue", json={"row_version": bill["row_version"], "client_request_id": uuid.uuid4().hex}))
    assert (out["state"], out["kwh"], out["waits_for"]) == ("issued", "3600.00", None)


def test_when_the_missing_readings_came_it_waits_no_longer(part):
    part.read(last=STOPPED)
    bill = part.made()[2]
    assert part.again(bill)["waits_for"] == "part_measured", "nothing changed yet"
    part.read(STOPPED + 1)
    bill = part.again(bill)
    assert (bill["kwh"], bill["state"], bill["waits_for"], part.held(bill)) == ("6705.00", "draft", None, [["part_measured"], []])


def test_a_bill_that_a_person_made_waits_for_nothing(part):
    part.read(ADDED)
    bill = part.draft({"from": "2026-10-01", "to": "2026-10-31"})
    assert (bill["kwh"], bill["waits_for"], part.events(bill)) == ("3600.00", None, [])


def test_the_other_choice_issues_it_with_the_note_it_had(part):
    part.ok(part.pick(False))
    part.read(ADDED)
    created, issued, bill = part.made()
    assert (created, issued, bill["state"], bill["kwh"], bill["waits_for"], part.held(bill)) == (1, 1, "issued", "3600.00", None, [])
    assert "opening_first_reading" in [n["code"] for n in bill["snapshot"]["notes"]]


@pytest.mark.parametrize("stored,holds", [({}, True), ({"part_measured": {"hold": False}}, False), ({"part_measured": {"hold": None}}, True)],
                         ids=["saved by the version before", "chosen", "not a choice"])
def test_what_an_upgrade_finds(part, stored, holds):
    with part.db.connection() as conn:
        eb.set_setting(conn, eb.SETTINGS_KEY, json.dumps({"revision": 4, **stored}))
    assert part.ok(part.c.get(SETTINGS))["part_measured"] == {"hold": holds}


def test_who_may_choose_and_what_is_kept(part):
    settings = lambda: part.ok(part.c.get(SETTINGS))  # noqa: E731
    before = settings()
    assert before["part_measured"] == {"hold": True}
    assert part.pick("no").status_code == 422 and part.c.put(SETTINGS, json={"part_measured": {}}).status_code == 422
    for headers in (part.who("bills", ["energy.view"], ["energy.bills"]), part.who("water", ["water.view", "water.manage"], ["water.bills"]), as_user("nobody")):
        assert part.pick(False, headers=headers).status_code == 403
    assert settings() == before and _audit(part) == []
    part.ok(part.pick(False, headers=part.who("prices", ["energy.view", "energy.manage"], [])))
    assert settings()["part_measured"] == {"hold": False} and settings()["auto"] == before["auto"]
    assert _audit(part) == [{"sections": ["part_measured"], "values": {"part_measured": {"hold": False}}}]
