"""METER-LEVEL-MEMORY-2800 beside BILL-JUMP-REMOVE-2800: a false jump that somebody took off a bill, and a meter that is back at its own level afterwards.

A meter shows the numbers of another one for a while. When it is back, its own number says what it measured in between, and only what was not counted yet is
added. The jump inside the false numbers was counted, so it is in that sum, and taking it off as well would take it twice. What stays off is what the
false numbers added beyond what the meter measured, and no more.

Everything here is counted in hours of use, by hand: the meter uses 1 an hour (10 kWh, or 50 L), and the jump is 20 of them. The first bill has the hours
0 to 240, October 1st to 10th, and the second 240 to 480. The first hour of the false numbers and the last one are not counted while they last."""
from __future__ import annotations

import datetime as dt
import json
import re
import uuid
from decimal import Decimal

import pytest
from bill_ratio_story_2790 import E, set_ratio, tariffs
from bill_ratio_story_2790 import account as energy_account
from test_bill_same_days_2800 import WAPI
from test_energy_store import add_meter
from test_energy_store import local as day_of
from test_energy_store import ts as ts_of
from test_meters_ratio_2790 import app as energy_app  # noqa: F401 - a fixture
from test_meters_ratio_2790 import fix
from test_water_billing_s3 import TZ, local
from test_water_billing_s3 import account as water_account
from test_water_billing_s3 import app as water_app  # noqa: F401 - a fixture
from test_water_billing_s3 import setup_billing as water_world

from smplwise.db import Database
from smplwise.services import energy_store as st
from smplwise.services import water_meters as wm

JUMP, NEVER = 20, 10**6
CAUSES = ("jump_removed", "overcounted", "reading_difference", "reading_false", "meter_calibrated", "manual_reading")
FIRST, SECOND = {"from": "2026-10-01", "to": "2026-10-10"}, {"from": "2026-10-11", "to": "2026-10-20"}
WHY = "checked at the meter"


def paper(bill: dict) -> list[str]:
    """Why the consumption is not the difference of the readings, as the bill says it."""
    return [n["code"] for n in bill["snapshot"]["notes"] if n["code"] in CAUSES]


class World:
    """One meter with an hourly reading, its bills, and the store that keeps the readings."""
    hour: int
    limit: float

    def __init__(self) -> None:
        self.at, self.false, self.jumps = -25, [], []

    def shown(self, h: int) -> int:
        """`false`: (the first false hour, the hour the meter is back, the hour from which the false number stands still). A jump belongs to the numbers it is in."""
        whose = lambda x: next((f for f in self.false if f[0] <= x < f[1]), None)  # noqa: E731
        f = whose(h)
        since, k = (0, h) if f is None else (f[0], min(h, f[2]))
        return self.base // (1 if f is None else 2) + (k - since + sum(JUMP for j in self.jumps if j <= k and whose(j) == f)) * self.hour

    def until(self, h: int) -> None:
        """The readings up to this hour."""
        for x in range(self.at + 1, h + 1):
            self.store.apply([st.Sample(self.mid, self.start + x * 3600, self.raw(self.shown(x)), self.limit)], TZ)
        self.at = h

    def raw(self, value: int) -> int:
        return value

    def text(self, hours: float) -> str:
        whole, places = (1000, "0.01") if self.q == "kwh" else (1_000_000, "0.001")
        return str((Decimal(str(hours)) * self.hour / whole).quantize(Decimal(places)))

    def ok(self, r, code: int = 200):
        assert r.status_code == code, r.text
        return r.json()

    def draft(self, period: dict = FIRST, account: str | None = None) -> dict:
        return self.ok(self.c.post(f"{self.api}/accounts/{account or self.aid}/bills", json={"period": period, "client_request_id": uuid.uuid4().hex}), 201)

    def now(self, bill: dict) -> dict:
        return self.ok(self.c.get(f"{self.api}/bills/{bill['id']}"))

    def again(self, bill: dict) -> dict:
        self.ok(self.c.post(f"{self.api}/bills/{bill['id']}/recalculate", json={"row_version": self.now(bill)["row_version"]}))
        return self.now(bill)

    def said(self, bill: dict) -> dict:
        return self.ok(self.c.get(f"{self.api}/bills/{bill['id']}/before-issue"))

    def asked(self, bill: dict, part: str = "readings") -> list[tuple]:
        return [(r["kind"], r["amount"], r["take_off"]) for r in self.said(bill)[part]]

    def off(self, bill: dict, hours: float = JUMP, at: str | None = None):
        line = next(({"meter": r["meter"], "at": r["at"]} for r in self.said(bill)["readings"] if r["kind"] in ("jump", "offset") and at in (None, r["at"])), {"meter": {"id": self.mid}, "at": at})
        return self.c.post(f"{self.api}/bills/{bill['id']}/jumps", json={"row_version": self.now(bill)["row_version"], "meter_id": line["meter"]["id"], "at": line["at"],
                                                                          "amount": self.text(hours), "reason": WHY})

    def issue(self, bill: dict) -> dict:
        said = self.said(bill)
        return self.ok(self.c.post(f"{self.api}/bills/{bill['id']}/issue", json={"row_version": self.now(bill)["row_version"], "client_request_id": uuid.uuid4().hex,
                                                                                 "seen": said["revision"], "reason": WHY}))

    def correct(self, bill: dict) -> dict:
        r = self.c.post(f"{self.api}/bills/{bill['id']}/correct", json={"client_request_id": uuid.uuid4().hex})
        assert r.status_code in (200, 201), r.text
        return r.json()

    def log(self, bill: dict) -> list[tuple]:
        """(the action, how much, whether the meter being back did it); whoever did not take part is not named."""
        table = "energy_bill_events" if self.q == "kwh" else "water_bill_events"
        with self.db.connection(mode="read") as conn:
            rows = conn.execute(f"SELECT action, details_json, actor_id FROM {table} WHERE bill_id = ? AND action LIKE 'jump_%' ORDER BY rowid", (bill["id"],)).fetchall()
        assert all(r["actor_id"] is None for r in rows if json.loads(r["details_json"]).get("returned")), "nobody did that"
        return [(r["action"], d[self.q], d.get("returned", False)) for r in rows for d in [json.loads(r["details_json"])] if not d.get("rescaled")]


class Energy(World):
    q, api, hour, limit, base = "kwh", E, 10_000, 100.0, 1_000_000_000

    def __init__(self, app, ratio: tuple[int, int] = (1, 1)) -> None:  # noqa: F811
        super().__init__()
        self.c, self.db, settings = app
        self.mid, self.ratio, self.start = add_meter(self.db, "feeder"), ratio, ts_of(day_of(2026, 10, 1))
        set_ratio(self.db, self.mid, ratio[0])
        self.store = st.store_for(settings)
        self.tariff = tariffs(self.c)[0]
        self.aid = self.account("shop")

    def raw(self, value: int) -> int:
        return value * self.ratio[0] // self.ratio[1]

    def account(self, name: str, **_kw) -> str:
        return energy_account(self.c, name, "[feeder]", self.tariff)


class Water(World):
    q, api, hour, limit, base = "m3", WAPI, 50_000, 200.0, 1_000_000 + 720 * 50_000

    def __init__(self, app) -> None:  # noqa: F811
        super().__init__()
        self.c, settings = app
        self.ids = water_world(self.c, settings)
        self.mid, self.start, self.db, self.store, self.at = self.ids["apt"], local(10, 1), Database(settings.db_path), wm.store_for(settings), 0
        with self.db.connection() as conn:
            conn.execute("UPDATE water_meters SET max_flow_lph = ? WHERE id = ?", (self.limit, self.mid))
        self.aid = self.account("apartment")

    def account(self, name: str, **kw) -> str:
        return water_account(self.c, self.ids, name, {"m": self.mid}, **kw)["id"]


@pytest.fixture(params=[Energy, Water], ids=["electricity", "water"])
def world(request) -> World:
    return request.param(request.getfixturevalue("energy_app" if request.param is Energy else "water_app"))


# ---------------------------------------------------------------- in the bill itself

@pytest.mark.parametrize("still,back,over", [(66, 121, 0), (NEVER, 65, 18), (61, 78, 2)], ids=["nothing is too much", "nearly all of it is", "a little of it is"])
def test_a_jump_that_was_taken_off_is_not_taken_off_again_when_the_meter_is_back(world, still, back, over):
    """The false numbers begin at hour 49 and jump at 60.

    By hand, the first case: they stand still from 66, so they added 66 - 49 = 17 and the jump, 37. The meter is back at 121 and measured 73 since hour 48: all
    of the 37 are in it, 36 more are added, and the bill has its 240 hours. Until now the jump was taken off that as well: 220, and nothing said so. The
    second: 64 - 49 + 20 = 35 were counted, and 65 - 48 = 17 measured. 18 of the 20 stay off. The third: 61 - 49 + 20 = 32, and 78 - 48 = 30: 2."""
    world.false, world.jumps = [(49, back, still)], [60]
    world.until(back - 1)
    bill = world.draft()
    counted = 48 + min(back - 1, still) - 49 + JUMP
    assert bill[world.q] == world.text(counted) and "jump" in [k for k, _n, _t in world.asked(bill)]
    assert world.ok(world.off(bill))[world.q] == world.text(counted - JUMP)
    world.until(264)
    bill = world.again(bill)
    assert bill[world.q] == world.text(240), "what the meter measured"
    assert (bill["waits_for"], world.asked(bill), world.asked(bill, "small")) == (None, [], [])
    kept = [("jump_removed", world.text(over), True)] if over else [("jump_restored", world.text(JUMP), True)]
    assert world.log(bill) == [("jump_removed", world.text(JUMP), False), *kept]
    assert paper(bill) == ["jump_removed"] * bool(over), "the paper has what is taken off, and does not say that it was counted too much or because of a calibration"
    assert (world.again(bill)[world.q], len(world.log(bill))) == (world.text(240), 2), "told once"
    assert world.issue(bill)[world.q] == world.text(240)


def test_two_jumps_of_a_day_and_one_of_them_among_false_numbers(world):
    """One line, and both are taken off. The meter jumps by itself at 49. The false numbers are from 52, with a jump at 60, and the meter is back at 68.

    By hand: 51 + 20, then 67 - 52 + 20 = 35, less 40. The meter measured 68 - 51 = 17 in the false hours, so 18 of the 35 are too much: 20 + 18 stay off."""
    world.false, world.jumps = [(52, 68, NEVER)], [49, 60]
    world.until(67)
    bill = world.draft()
    assert bill[world.q] == world.text(51 + JUMP + 15 + JUMP)
    assert world.ok(world.off(bill, 2 * JUMP))[world.q] == world.text(66)
    world.until(264)
    for _n in (1, 2):
        bill = world.again(bill)
        assert (bill[world.q], bill["waits_for"], world.asked(bill), world.asked(bill, "small")) == (world.text(240), None, [], [])
        assert world.log(bill) == [("jump_removed", world.text(2 * JUMP), False), ("jump_removed", world.text(JUMP + 18), True)]


@pytest.mark.parametrize("still,back", [(66, 121), (NEVER, 65)], ids=["cancelled", "smaller"])
def test_it_holds_when_the_readings_are_not_kept_any_more(world, still, back):
    """The first two cases above. Without the readings nobody can see that the meter was back, and what was decided then stays."""
    world.false, world.jumps = [(49, back, still)], [60]
    world.until(back - 1)
    bill = world.draft()
    world.ok(world.off(bill))
    world.until(264)
    log = world.log(world.again(bill))
    world.store.prune(raw_before=world.start + 250 * 3600, intervals_before=0, daily_before=dt.date(2000, 1, 1))
    bill = world.again(bill)
    assert (bill[world.q], world.log(bill), len(log)) == (world.text(240), log, 2)
    assert world.issue(bill)[world.q] == world.text(240)


def test_the_issue_does_not_pass_by_it(world):
    """Nobody computed the draft again before it is issued."""
    world.false, world.jumps = [(49, 121, 66)], [60]
    world.until(120)
    bill = world.draft()
    world.ok(world.off(bill))
    world.until(264)
    r = world.c.post(f"{world.api}/bills/{bill['id']}/issue", json={"row_version": world.now(bill)["row_version"], "client_request_id": uuid.uuid4().hex})
    assert (r.status_code, r.json()["code"], world.now(bill)[world.q]) == (409, "draft_stale", world.text(240))


def test_an_ordinary_removal_stays_as_it_was(world):
    """A false jump of the meter's own numbers at hour 100, with false numbers before it (10 to 30) and after it (150 to 170). Neither has it."""
    world.false, world.jumps = [(10, 30, NEVER), (150, 170, NEVER)], [100]
    world.until(140)
    bill = world.draft()
    assert bill[world.q] == world.text(140 + JUMP)
    assert world.ok(world.off(bill))[world.q] == world.text(140)
    world.until(264)
    bill = world.again(bill)
    assert (bill[world.q], bill["waits_for"], world.log(bill)) == (world.text(240), None, [("jump_removed", world.text(JUMP), False)])
    assert world.issue(bill)[world.q] == world.text(240)


def test_the_scale_of_the_meter_counts_too(energy_app):  # noqa: F811
    """The second case above on a meter that was connected with 60 and has 80. What stays off is energy, not what the counter showed."""
    world = Energy(energy_app, (60, 80))
    world.false, world.jumps = [(49, 65, NEVER)], [60]
    world.until(64)
    bill = world.draft()
    world.ok(world.off(bill, JUMP * 60 / 80))
    world.until(264)
    fix({"c": world.c, "mid": world.mid}, "2026-10-01", 80)
    bill = world.again(bill)
    assert (bill[world.q], bill["snapshot"]["meters"][0]["removed"][0]["kwh"]) == (world.text(240), world.text(18))


# ---------------------------------------------------------------- the paper says no cause that is not so

def test_what_was_counted_too_much_is_no_calibration(world):
    """The second case above, and nobody took the jump off: 18 too much. The readings say 240."""
    world.false, world.jumps = [(49, 65, NEVER)], [60]
    world.until(264)
    bill = world.draft()
    assert (bill[world.q], paper(bill)) == (world.text(258), ["overcounted"])


@pytest.mark.parametrize("false,jumps,hours,said", [
    ([], [], 120 + 132, ["reading_difference", "meter_calibrated"]), ([(49, 65, NEVER)], [60], 120 + 18 + 132, ["meter_calibrated", "overcounted"]),
    ([(205, 265, 222)], [216], 120 + 1.1 * (241 - 120), ["reading_false", "meter_calibrated"])], ids=["the meter's own numbers", "it was back at its level", "it was back after the end"])
def test_a_calibration_is_said_and_no_more_than_that(energy_app, false, jumps, hours, said):  # noqa: F811
    """A factor of 1.1 from October 6th (hour 120). The difference is of the calibration only when the counter showed its own numbers all along."""
    world = Energy(energy_app)
    world.false, world.jumps = false, jumps
    world.until(504)
    world.ok(world.c.post(f"{E}/meters/{world.mid}/calibrations", json={"effective_date": "2026-10-06", "factor": "1.1", "note": WHY}))
    bill = world.draft()
    assert (bill["kwh"], paper(bill)) == (world.text(hours), said)


# ---------------------------------------------------------------- over the end of a bill

def _over_the_end(world: World) -> dict:
    """False numbers from hour 205, a jump at 216, still from 222. The first bill is made before the meter is back at 265.

    By hand: 204 + 17 + 20 = 241, less 20. The meter measured 265 - 204 = 61 in between, and 37 of them were counted, so the second bill has
    61 - 37 = 24 and the 215 hours after it, 239: together 480, and 460 with the 20 that were taken off."""
    world.false, world.jumps = [(205, 265, 222)], [216]
    world.until(264)
    bill = world.draft()
    assert bill[world.q] == world.text(241)
    assert world.ok(world.off(bill))[world.q] == world.text(221)
    return bill


def test_the_bill_after_an_issued_one_asks_about_what_is_missing(world):
    first = world.issue(_over_the_end(world))
    world.until(504)
    second = world.draft(SECOND)
    assert (first[world.q], second[world.q], second["waits_for"]) == (world.text(221), world.text(239), "meter_reading")
    assert world.asked(second) == [("taken_twice", world.text(JUMP), None)]
    r = world.c.post(f"{world.api}/bills/{second['id']}/issue", json={"row_version": second["row_version"], "client_request_id": uuid.uuid4().hex})
    assert r.json()["code"] == "issue_needs_confirmation"
    fixed = world.correct(first)
    assert (fixed[world.q], world.log(fixed)) == (world.text(241), [("jump_removed", world.text(JUMP), False), ("jump_restored", world.text(JUMP), True)])
    assert ("offset", world.text(JUMP + 1), None) in world.asked(fixed), "the jump is there, and the counter took it back later"
    assert world.off(fixed).json()["code"] == "jump_gone"
    fixed = world.issue(fixed)
    second = world.again(second)
    assert (world.asked(second), second["waits_for"]) == ([], None)
    assert Decimal(fixed[world.q]) + Decimal(world.issue(second)[world.q]) == Decimal(world.text(480)), "all of the two bills"


def test_a_draft_that_is_computed_after_the_meter_was_back(world):
    bill = _over_the_end(world)
    world.until(504)
    bill = world.again(bill)
    assert (bill[world.q], bill["waits_for"], world.said(bill)["removed"]) == (world.text(241), "meter_reading", [])
    assert ("offset", world.text(JUMP + 1), None) in world.asked(bill)
    world.issue(bill)
    assert world.asked(world.draft(SECOND)) == []


@pytest.mark.parametrize("taken,readings,small", [(0, [("overcounted", 18)], []), (JUMP, [], [("taken_twice", 2)]), (18, [], []), (10, [("overcounted", 8)], [])])
def test_what_the_bill_before_took_off_is_not_told_as_counted_too_much(world, taken, readings, small):
    """False numbers from 225, a jump at 236, and the meter is back at 243, in the second bill.

    By hand: 242 - 225 + 20 = 37 were counted and 243 - 224 = 19 measured, so 18 are too much. The bill before took off none of it, all of it, or some."""
    world.false, world.jumps = [(225, 243, NEVER)], [236]
    world.until(241)
    first = world.draft()
    assert first[world.q] == world.text(224 + 15 + JUMP)
    if taken:
        world.ok(world.off(first, taken))
    world.issue(first)
    world.until(504)
    second = world.draft(SECOND)
    line = lambda rows: [(kind, world.text(n), None) for kind, n in rows]  # noqa: E731
    assert (second[world.q], world.asked(second), world.asked(second, "small")) == (world.text(239), line(readings), line(small))
    assert paper(second) == ["reading_false", *(kind for kind, _n in readings)], "it begins with a false number, and that is no calibration"
    told = [n["text_he"] for n in second["snapshot"]["notes"] if n["code"] == "overcounted"]
    assert [bool(re.search(rf"\b{re.escape(world.text(n))}\b", t)) for t, (_k, n) in zip(told, readings, strict=True)] == [True] * len(readings)


def test_no_more_than_that_can_be_taken_off_once_it_is_known(world):
    """The same meter, and the first bill is still a draft: 18 of the 20 can be taken off it."""
    world.false, world.jumps = [(225, 243, NEVER)], [236]
    world.until(504)
    bill = world.draft()
    [line] = [r for r in world.said(bill)["readings"] if r["kind"] == "jump"]
    assert (line["amount"], line["take_off"]) == (world.text(JUMP + 1), world.text(18))
    r = world.off(bill)
    assert (r.status_code, r.json()["code"], r.json()["details"]["most"]) == (422, "jump_amount", world.text(18))
    assert world.ok(world.off(bill, 18))[world.q] == world.text(241)
    world.issue(bill)
    second = world.draft(SECOND)
    assert (second[world.q], world.asked(second), world.asked(second, "small")) == (world.text(239), [], [])


@pytest.mark.parametrize("next_one", ["a new customer", "a neighbour with the same meter"])
def test_whose_bill_asks(world, next_one):
    """The first bill of whoever comes after an account asks as well. Somebody who shares the meter paid the jump, and gets it back: nothing to ask."""
    first = _over_the_end(world)
    if next_one == "a new customer":
        other = world.account("next", first_period_start="2026-10-11")
    else:
        other = world.account("neighbour")
        own = world.draft(account=other)
        assert world.issue(own)[world.q] == world.text(241)
    world.issue(first)
    world.until(504)
    bill = world.draft(SECOND, other)
    assert world.asked(bill) == ([("taken_twice", world.text(JUMP), None)] if next_one == "a new customer" else [])
