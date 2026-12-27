"""ELEC-CLIMB-WARN-2810 (owner, 24.12): an automatic electricity bill whose doubtful climbs are more than a tenth of it stays a draft that says why, as with water
(test_water_climb_hold_2810). The billing settings can choose to issue it all the same, and then the bill itself says so. The choice of water is another one.

By hand: October has 745 hours (the clock goes back), 9 kWh each: 6705 kWh. The counter climbs by some Wh at hour 700 and falls by the same at hour 750, after the end. With 745 kWh
the bill has 7450 kWh and the climb is exactly a tenth of it. With 10 Wh more, the least that a bill can show, it is above that: 745.01 of 7450.01."""
from __future__ import annotations

import datetime as dt
import json
import uuid
from fractions import Fraction

import pytest
from bill_ratio_story_2790 import account as energy_account
from conftest import as_user
from test_bill_removed_and_back_2800 import E, Energy, energy_app  # noqa: F401 - a fixture
from test_bill_same_days_2800 import _backdate, _notices, bind
from test_energy_store import add_meter
from test_water_billing_s3 import TZ

from smplwise.services import before_issue, notify_policy
from smplwise.services import energy_billing as eb
from smplwise.services import energy_store as st
from smplwise.services import water_settings as ws

NOW = dt.datetime(2026, 11, 1, 9, tzinfo=dt.timezone.utc)
TENTH = 745_000
UP_AT, DOWN_AT = 700, 750  # October 30th at 03:00, and two days later: a week is the most that a climb and a fall belong together
SETTINGS = f"{E}/billing-settings"


class Auto(Energy):
    hour, limit = 9_000, 2_000.0  # kW: the climb is below the limit of the meter, so it is no jump

    def __init__(self, app, monkeypatch) -> None:
        super().__init__(app)
        self.settings = app[2]
        ids = {x["name"]: x["id"] for x in self.ok(self.c.get(f"{E}/tariffs"))["items"]}
        self.tariffs = ids["fixed"], ids["hours"]
        monkeypatch.setattr(eb, "now_utc", lambda: NOW)

    def run(self, now: dt.datetime = NOW) -> tuple[int, int]:
        out = eb.auto_generate(self.db, now=now)
        assert out.failed == 0
        return out.created, out.issued

    def bills(self) -> list[dict]:
        return self.ok(self.c.get(f"{E}/bills", params={"account_id": self.aid}))["items"]

    def climb(self, wh: int) -> None:
        self.shown = lambda h: self.base + int(h * self.hour) + wh * (UP_AT <= h < DOWN_AT)
        self.until(DOWN_AT + 5)

    def month(self, wh: int) -> tuple[int, int, dict]:
        """The automatic run after the end of October: how many drafts, how many of them were issued, and the bill."""
        self.climb(wh)
        with self.db.connection() as conn:
            conn.execute("UPDATE energy_accounts SET first_period_start = '2026-10-01' WHERE id = ?", (self.aid,))
            _backdate(conn, "energy_accounts", self.aid)
        created, issued = self.run()
        [bill] = self.bills()
        return created, issued, self.now(bill)

    def events(self, bill: dict) -> list[tuple]:
        items = self.ok(self.c.get(f"{E}/bills/{bill['id']}/events"))["items"]
        return [(e["action"], e["details"]) for e in items if e["action"] in (before_issue.HELD, before_issue.WAITS, before_issue.CLIMB_TOLD)]

    def who(self, name: str, permissions: list[str], sensitive: list[str]) -> dict:
        role = self.ok(self.c.post("/api/v1/access/roles", json={"name": f"role {name}", "permissions": permissions, "sensitive": sensitive}), 201)
        bind(self.c, self.settings, name, role["id"], "installation", "*")
        return as_user(name)

    def choose(self, hold, **kw):
        return self.c.put(SETTINGS, json={"auto": {"hold_climb": hold}}, **kw)


@pytest.fixture()
def auto(energy_app, monkeypatch) -> Auto:  # noqa: F811
    return Auto(energy_app, monkeypatch)


def _told(bill: dict, amount: str) -> list[tuple]:
    return [("climb_told", {"meter": bill["snapshot"]["meters"][0]["name"], "kwh": amount, "day": "2026-10-30", "last_day": "2026-10-30"})]


def test_more_than_a_tenth_stays_a_draft_and_says_why(auto):
    created, issued, bill = auto.month(TENTH + 10)
    assert (created, issued, bill["state"], bill["kwh"], bill["waits_for"]) == (1, 0, "draft", "7450.01", "meter_climb")
    assert auto.events(bill) == [("auto_held", {"why": ["meter_climb"]})]
    [notice] = _notices(auto.db, "energy.bill_draft")
    assert "יותר מדי חשמל, בגלל עלייה פתאומית של מונה" in notice["body"] and "מים" not in notice["body"]
    _title, english = notify_policy.render("energy.bill_draft", json.loads(notice["params_json"]), "en")
    assert "too much electricity may have been counted" in english and not any("א" <= ch <= "ת" for ch in english)
    # computed again it waits for the same, and a person needs no reason, as with a bill that he made himself
    again = auto.again(bill)
    assert (again["kwh"], again["total"], again["waits_for"], len(auto.events(bill))) == ("7450.01", bill["total"], "meter_climb", 1)
    said = auto.said(bill)
    assert ([(r["kind"], r["amount"]) for r in said["small"]], said["revision"], said["reason_required"]) == ([("climbed", "745.01")], None, False)
    done = auto.ok(auto.c.post(f"{E}/bills/{bill['id']}/issue", json={"row_version": again["row_version"], "client_request_id": uuid.uuid4().hex}))
    assert (done["state"], done["kwh"], done["total"], done["waits_for"]) == ("issued", "7450.01", bill["total"], None)


def test_it_is_not_issued_later_by_itself_and_not_made_twice(auto):
    bill = auto.month(TENTH + 10)[2]
    assert [auto.run(NOW + dt.timedelta(hours=h)) for h in (1, 7, 24 * 20)] == [(0, 0)] * 3
    auto.ok(auto.choose(False))  # another choice is for the bills after it
    assert auto.run(NOW + dt.timedelta(days=21)) == (0, 0)
    assert [(b["id"], b["state"], b["waits_for"]) for b in auto.bills()] == [(bill["id"], "draft", "meter_climb")]
    assert len(_notices(auto.db, "energy.bill_draft")) == 1


def test_exactly_a_tenth_is_issued_and_says_it(auto):
    created, issued, bill = auto.month(TENTH)
    assert (created, issued, bill["state"], bill["kwh"], bill["waits_for"]) == (1, 1, "issued", "7450.00", None)
    assert auto.events(bill) == _told(bill, "745.00")


def test_without_a_climb_nothing_is_said(auto):
    created, issued, bill = auto.month(0)
    assert (created, issued, bill["kwh"], auto.events(bill)) == (1, 1, "6705.00", [])


def _the_rest(auto: Auto, main_wh: int) -> None:
    """The bill is of a main meter, which has this much in the month, without the feeder."""
    main = add_meter(auto.db, "main")
    auto.store.apply([st.Sample(main, auto.start + h * 3600, 10**9 + h * main_wh // 745, auto.limit) for h in range(-24, DOWN_AT + 6)], TZ)
    auto.aid = energy_account(auto.c, "the rest", "[main] - [feeder]", auto.tariffs[0])


@pytest.mark.parametrize("wh,kwh,state,waits", [(TENTH, "7450.00", "issued", None), (TENTH + 10, "7449.99", "draft", "meter_climb")], ids=["a tenth", "above it"])
def test_a_meter_that_is_subtracted_counts_by_its_size(auto, wh, kwh, state, waits):
    """The main meter has 14900 kWh, less the 6705 of the feeder and its climb: 8195 - 745 = 7450, and the climb is again exactly a tenth."""
    _the_rest(auto, 14_900_000)
    created, _issued, bill = auto.month(wh)
    assert (created, bill["kwh"], bill["state"], bill["waits_for"]) == (1, kwh, state, waits)


def test_a_bill_that_a_false_climb_makes_too_small_waits(auto):
    """7000 kWh less the 1650 of the feeder, of which 650 are the climb: 5350, and 650 is more than 535."""
    _the_rest(auto, 7_000_000)
    auto.hour = Fraction(1_000_000, 745)
    created, issued, bill = auto.month(650_000)
    assert (created, issued, bill["kwh"], bill["state"], bill["waits_for"]) == (1, 0, "5350.00", "draft", "meter_climb")
    assert [(r["kind"], r["amount"], r["subtracted"]) for r in auto.said(bill)["small"]] == [("climbed", "650.00", True)]


@pytest.mark.parametrize("wh,kwh,state,waits", [(TENTH, "7450.00", "issued", None), (TENTH + 10, "7450.01", "draft", "meter_climb")], ids=["a tenth", "above it"])
def test_a_tariff_by_the_hours_of_the_day_is_the_same(auto, wh, kwh, state, waits):
    """The climb is in one band and is measured against the whole bill, not against its band."""
    auto.aid = energy_account(auto.c, "by the hours", "[feeder]", auto.tariffs[1])
    created, _issued, bill = auto.month(wh)
    assert (created, bill["kwh"], bill["state"], bill["waits_for"]) == (1, kwh, state, waits)
    assert bill["snapshot"]["tou"]


def test_the_other_choice_issues_it_and_the_bill_says_it(auto):
    auto.ok(auto.choose(False))
    created, issued, bill = auto.month(TENTH + 10)
    assert (created, issued, bill["state"], bill["kwh"], bill["waits_for"]) == (1, 1, "issued", "7450.01", None)
    assert auto.events(bill) == _told(bill, "745.01")


def test_a_bill_that_a_person_made_waits_for_nothing(auto):
    auto.climb(TENTH + 10)
    bill = auto.draft({"from": "2026-10-01", "to": "2026-10-31"})
    assert (bill["kwh"], bill["waits_for"], auto.events(bill), [r["kind"] for r in auto.said(bill)["small"]]) == ("7450.01", None, [], ["climbed"])


@pytest.mark.parametrize("stored,holds", [({"delay_hours": 8}, True), ({"delay_hours": 8, "hold_climb": False}, False), ({"delay_hours": 8, "hold_climb": None}, True)],
                         ids=["saved by the version before", "chosen", "not a choice"])
def test_what_an_upgrade_finds(auto, stored, holds):
    with auto.db.connection() as conn:
        eb.set_setting(conn, eb.SETTINGS_KEY, json.dumps({"revision": 4, "auto": stored}))
    assert auto.ok(auto.c.get(SETTINGS))["auto"] == {"delay_hours": 8, "hold_climb": holds}
    assert auto.month(TENTH + 10)[:2] == (1, 0 if holds else 1)


def _audit(auto: Auto) -> list[dict]:
    with auto.db.connection(mode="read") as conn:
        return [json.loads(r[0]) for r in conn.execute("SELECT details_json FROM audit_log WHERE action = 'energy.billing_settings.update' ORDER BY id").fetchall()]


def test_who_may_choose_and_what_is_kept(auto):
    settings = lambda: auto.ok(auto.c.get(SETTINGS))["auto"]  # noqa: E731
    assert settings() == {"delay_hours": 6, "hold_climb": True}
    assert auto.choose("no").status_code == 422
    for name, permissions, sensitive in (("bills", ["energy.view"], ["energy.bills"]), ("water", ["water.view", "water.manage"], ["water.bills"])):
        assert auto.choose(False, headers=auto.who(name, permissions, sensitive)).status_code == 403
    assert auto.choose(False, headers=as_user("nobody")).status_code == 403
    assert settings()["hold_climb"] is True and _audit(auto) == []
    auto.ok(auto.choose(False, headers=auto.who("prices", ["energy.view", "energy.manage"], [])))
    assert settings() == {"delay_hours": 6, "hold_climb": False}
    # the delay is saved from another page, which does not know the choice
    auto.ok(auto.c.put(SETTINGS, json={"auto": {"delay_hours": 7}}))
    assert settings() == {"delay_hours": 7, "hold_climb": False}
    assert _audit(auto) == [{"sections": ["auto"], "values": {"auto": {"delay_hours": h, "hold_climb": False}}} for h in (6, 7)]


@pytest.mark.parametrize("body", [{}, {"hold_climb": None}, {"delay_hours": None, "hold_climb": None}])
def test_a_request_that_changes_nothing_is_refused_and_leaves_no_trace(auto, body):
    """METERS-DIRTY-DATA-2820: it was accepted, with a new revision and a line in the audit log."""
    before = auto.ok(auto.c.get(SETTINGS))
    assert auto.c.put(SETTINGS, json={"auto": body}).status_code == 422
    assert auto.ok(auto.c.get(SETTINGS)) == before and _audit(auto) == []


def test_water_and_electricity_have_each_its_own_choice(auto):
    auto.ok(auto.choose(False))
    with auto.db.connection() as conn:
        assert ws.value(conn, ws.HOLD_CLIMB) is True
        ws.store(conn, {ws.HOLD_CLIMB: ws.validate(ws.HOLD_CLIMB, False)})
    auto.ok(auto.choose(True))
    with auto.db.connection(mode="read") as conn:
        assert (ws.value(conn, ws.HOLD_CLIMB), eb.read_settings(conn)["auto"]["hold_climb"]) == (False, True)
