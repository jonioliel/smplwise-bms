"""The rows of the bills of 2.82 where they meet (TRIAL-2820). Each of them is tested by itself; here two or three of them are in one bill:

* a payment that was marked, and a correction that takes a false jump off (BILL-PAID-DIFFERENCE-2820, BILL-JUMP-REMOVE-2800, METER-LEVEL-MEMORY-2800)
* the hours that nobody pays for, and what a correction gives back (UNBILLED-CHANGE-2820, BILL-CORRECTED-LIST-2820)
* two customers with a part of one jump each, and a payment of one of them (BILL-REMOVED-CHAIN-2820)
* the settings of both (ELEC-CLIMB-WARN-2810)

The hours of use are counted by hand, as in test_bill_removed_and_back_2800.py: 1 an hour, and a jump is 20 of them. A sum is never written here: the
difference is the sum of the new bill less the sum of the paid one, whatever the tariff is."""
from __future__ import annotations

import uuid
from decimal import Decimal

import pytest
from test_bill_jump_hour_turnover_2810 import _correct, _issue, _jump
from test_bill_removed_and_back_2800 import FIRST, JUMP, NEVER, WHY, World, energy_app, water_app, world  # noqa: F401 - fixtures
from test_customer_turnover_2780 import API, utc, w  # noqa: F401 - the world is a fixture
from test_turnover_hour_2800 import NOON
from test_turnover_hour_beside_2800 import FIRST as DAYS
from test_turnover_hour_beside_2800 import last_draft, told
from test_unbilled_change_2820 import OUT, QUIET, rest, show  # noqa: F401 - a fixture

SETTINGS = f"{API}/energy/billing-settings"
BY_SETTING = pytest.mark.parametrize("to_pay", [False, True], ids=["only the difference", "an ordinary bill to pay"])


def _choose(client, **change) -> dict:
    r = client.put(SETTINGS, json=change)
    assert r.status_code == 200, r.text
    return r.json()


def _paid(world: World, bill: dict) -> dict:  # noqa: F811
    world.ok(world.c.post(f"{world.api}/bills/{bill['id']}/paid", json={}))
    return world.now(bill)


def _put_back(world: World, bill: dict) -> dict:  # noqa: F811
    [line] = [r for r in world.said(bill)["removed"] if not r["bill"]]
    world.ok(world.c.post(f"{world.api}/bills/{bill['id']}/jumps", json={"row_version": world.now(bill)["row_version"], "meter_id": world.mid, "at": line["at"], "amount": None, "reason": WHY}))
    return world.now(bill)


def _refused(world: World, bill: dict) -> dict:  # noqa: F811
    """The issue says that the draft is not the one that was looked at; the draft that is there now."""
    r = world.c.post(f"{world.api}/bills/{bill['id']}/issue", json={"row_version": world.now(bill)["row_version"], "client_request_id": uuid.uuid4().hex})
    assert (r.status_code, r.json()["code"]) == (409, "draft_stale"), r.text
    return world.now(bill)


def _said(bill: dict, paid: dict, to_pay: bool) -> None:
    """The bill says the payment, the difference of its own sum from it, and asks for the whole only by the setting and only when there is a difference."""
    before, difference = bill["snapshot"]["paid_before"], Decimal(bill["total"]) - Decimal(paid["total"])
    assert (before["number"], before["total"], Decimal(before["difference"])) == (paid["number"], paid["total"], difference)
    assert before.get("to_pay", False) is (to_pay and difference != 0)


# ---------------------------------------------------------------- a paid bill, and a correction without its false jump

@BY_SETTING
def test_the_difference_follows_the_jump_that_is_taken_off_and_put_back(world, to_pay):  # noqa: F811
    """240 hours and a jump of 20 were paid. Its correction is the same bill, then 240, then the same again, and 240 when it is issued."""
    _choose(world.c, paid_correction_to_pay=to_pay)
    world.jumps = [100]
    world.until(264)
    paid = _paid(world, world.issue(world.draft(FIRST)))
    assert (paid[world.q], paid["state"]) == (world.text(240 + JUMP), "paid")
    d = world.correct(paid)
    _said(d, paid, to_pay)
    assert Decimal(d["snapshot"]["paid_before"]["difference"]) == 0
    world.ok(world.off(d))
    d = world.now(d)
    assert d[world.q] == world.text(240) and Decimal(d["total"]) < Decimal(paid["total"])
    _said(d, paid, to_pay)
    d = _put_back(world, d)
    assert d[world.q] == world.text(240 + JUMP)
    _said(d, paid, to_pay)
    world.ok(world.off(d))
    new = world.issue(d)
    assert new[world.q] == world.text(240)
    _said(new, paid, to_pay)
    # the list of the account says that it settles a payment, unless it is an ordinary bill
    rows = {b["id"]: b for b in world.ok(world.c.get(f"{world.api}/accounts/{world.aid}/bills"))["items"]}
    assert rows[new["id"]].get("after_payment", False) is not to_pay and "after_payment" not in rows[paid["id"]]


@BY_SETTING
def test_the_meter_is_back_while_the_correction_of_a_paid_bill_waits(world, to_pay):  # noqa: F811
    """False numbers from 49 with a jump at 60, and the meter is back at 65: 48 + 15 + 20 = 83 were paid. The correction takes the 20 off. Then the meter is back,
    18 of the 20 stay off, and the bill has its 240. Nobody computed it again, so the issue refuses once, and the difference is the new one."""
    _choose(world.c, paid_correction_to_pay=to_pay)
    world.false, world.jumps = [(49, 65, NEVER)], [60]
    world.until(64)
    paid = _paid(world, world.issue(world.draft(FIRST)))
    assert paid[world.q] == world.text(83)
    d = world.correct(paid)
    world.ok(world.off(d))
    d = world.now(d)
    assert d[world.q] == world.text(63)
    _said(d, paid, to_pay)
    world.until(264)
    d = _refused(world, d)
    assert d[world.q] == world.text(240)
    _said(d, paid, to_pay)
    new = world.issue(d)
    assert new[world.q] == world.text(240)
    _said(new, paid, to_pay)


def test_a_payment_that_is_marked_while_the_correction_without_the_jump_waits(world):  # noqa: F811
    """The sum of the draft does not change, and still it is not the draft that was looked at: it says now that somebody paid."""
    world.jumps = [100]
    world.until(264)
    bill = world.issue(world.draft(FIRST))
    d = world.correct(bill)
    world.ok(world.off(d))
    d = world.now(d)
    assert d["snapshot"].get("paid_before") is None
    paid = _paid(world, bill)
    fresh = _refused(world, d)
    assert (fresh[world.q], fresh["total"]) == (d[world.q], d["total"])
    _said(fresh, paid, False)
    _said(world.issue(fresh), paid, False)


# ---------------------------------------------------------------- the hours that nobody pays for, and what is given back

def test_a_correction_that_gives_back_is_of_who_left_alone(rest):  # noqa: F811
    """The main meter less the meter of the unit, which was quiet for the last two hours: 460 - 228 = 232 were paid, and 460 - 230 = 230 are right. It is told before
    the first bill of who entered as 2 that the meter counted and 2 less for the other bill, and nothing of it is in his own."""
    for h in range(0 if rest.q == "m3" else -1, OUT + 1):
        show(rest, rest.main, h, 2 * h)
        if h <= QUIET:
            show(rest, rest.mid, h, h)
    last = _paid(rest, rest.issue(rest.draft({"from": "2026-10-01", "to": "2026-10-10"}, rest.out)))
    assert last[rest.q] == rest.text(232)
    for h in range(QUIET + 1, OUT + 120):
        show(rest, rest.main, h, 2 * h)
        show(rest, rest.mid, h, h)
    first = rest.draft({"from": "2026-10-10", "to": "2026-10-14"}, rest.new)
    [hours] = rest.said(first)["unbilled_hours"]
    assert (hours["meter"]["id"], hours["amount"], hours["change"], hours["subtracted"]) == (rest.mid, rest.text(2), "-" + rest.text(2), True)
    new = rest.issue(rest.correct(last))
    assert Decimal(new[rest.q]) - Decimal(last[rest.q]) == Decimal(hours["change"])
    _said(new, last, False)
    assert Decimal(new["snapshot"]["paid_before"]["difference"]) < 0, "to refund"
    whole = first[rest.q], first["total"]
    first = rest.issue(rest.again(first))
    assert (first[rest.q], first["total"]) == whole and first["snapshot"].get("paid_before") is None
    assert rest.said(first)["unbilled_hours"] == [], "the correction has them"
    lists = [{b["id"]: b for b in rest.ok(rest.c.get(f"{rest.api}/accounts/{aid}/bills"))["items"]} for aid in (rest.out, rest.new)]
    assert lists[0][new["id"]]["after_payment"] is True and "after_payment" not in lists[1][first["id"]]


# ---------------------------------------------------------------- one jump of two customers, electricity

def _quiet_over_the_turnover(w) -> tuple[dict, dict, str]:  # noqa: F811
    """As test_bills_together_2810: quiet from the 12th at 08:00, out at 14:00, and on the 13th at 09:00 it shows 25 kWh of 25 hours and 400 more. The last bill of
    who left is issued without any of it. Returns it, the draft of who entered, and where the jump is."""
    a, b = utc(2026, 9, 12, 5), utc(2026, 9, 13, 6)
    meter = w.r.m["m5"]
    later = [(at, wh + (400_000 if at >= b else 0), reset) for at, wh, reset in meter.readings if not a < at < b]
    meter.readings = [r for r in later if r[0] <= a]
    w.save(accept=True, **NOON)
    last = _issue(w, last_draft(w))
    meter.readings, w.r.odd = later, [("m5", a, b, "jump", 425_000, 425_000, None, ((a, b, 425_000),))]
    first = w.draft(w.accounts(w.next_card())[0]["id"], DAYS)
    [line] = told(w, first)["readings"]
    return last, first, line["at"]


def _hours(w, bill: dict) -> tuple:  # noqa: F811
    [said] = told(w, bill)["unbilled_hours"]
    return said["amount"], said["change"]


def test_what_a_correction_would_add_is_told_without_the_false_jump(w):  # noqa: F811
    """102 kWh with their part of the jump. Once whoever enters took it off as a false one, 6 were used and 6 are missing on the other bill."""
    _last, first, at = _quiet_over_the_turnover(w)
    assert _hours(w, first) == ("102.00", "102.00")
    first = _jump(w, first, at, "400.00")
    assert _hours(w, first) == ("6.00", "6.00")
    first = _jump(w, first, at, None)
    assert _hours(w, first) == ("102.00", "102.00")


def test_a_payment_of_who_left_and_a_jump_of_both(w):  # noqa: F811
    """Whoever left paid. His correction has 102 more, and 6 more without his part of the jump. Whoever entered took off his own part, 304: his bill stays as it was
    issued, and says nothing of a payment."""
    last, first, at = _quiet_over_the_turnover(w)
    first = _issue(w, _jump(w, first, at, "400.00"))
    sealed = first["kwh"], first["total"]
    w.ask("POST", f"{API}/energy/bills/{last['id']}/paid", {})
    d = _correct(w, last)
    assert Decimal(d["kwh"]) - Decimal(last["kwh"]) == 102
    _said(d, last, False)
    assert [(x["bill"]["id"], x["needs"]) for x in told(w, d)["also"]] == [(first["id"], "other")], "a draft is the later decision, and it does not have it off yet"
    d = _jump(w, d, at, "400.00")
    assert Decimal(d["kwh"]) - Decimal(last["kwh"]) == 6 and told(w, d)["also"] == []
    new = _issue(w, d)
    _said(new, last, False)
    assert Decimal(new["snapshot"]["paid_before"]["difference"]) > 0, "to add"
    now = w.ask("GET", f"{API}/energy/bills/{first['id']}")
    assert (now["kwh"], now["total"]) == sealed and now["snapshot"].get("paid_before") is None and told(w, now)["also"] == []


def test_a_payment_of_who_entered_and_a_jump_of_both(w):  # noqa: F811
    """The other way round: whoever entered paid with his 304 of the jump, and it is taken off his correction. The two of them together never take off more than
    the 400 of the jump, and the bill of who left stays."""
    last, first, at = _quiet_over_the_turnover(w)
    paid = _issue(w, first)
    w.ask("POST", f"{API}/energy/bills/{paid['id']}/paid", {})
    fixed = _correct(w, last)
    fixed = _issue(w, _jump(w, fixed, at, "400.00"))
    assert Decimal(fixed["kwh"]) - Decimal(last["kwh"]) == 6 and fixed["snapshot"].get("paid_before") is None
    d = _correct(w, paid)
    assert (d["kwh"], d["total"]) == (paid["kwh"], paid["total"]), "his own part is his to decide"
    d = _jump(w, d, at, "400.00")
    assert Decimal(paid["kwh"]) - Decimal(d["kwh"]) == 304
    new = _issue(w, d)
    _said(new, paid, False)
    assert Decimal(new["snapshot"]["paid_before"]["difference"]) < 0, "to refund"
    assert sum(Decimal(r["kwh"]) for b in (fixed, new) for m in b["snapshot"]["meters"] for r in m.get("removed") or ()) == 400
    assert w.ask("GET", f"{API}/energy/bills/{fixed['id']}")["kwh"] == fixed["kwh"] and told(w, new)["also"] == []


# ---------------------------------------------------------------- the settings of both

def test_each_setting_is_saved_without_touching_the_other(energy_app):  # noqa: F811
    client = energy_app[0]
    start = _choose(client, auto={"delay_hours": 7})
    read = lambda s: (s["auto"]["delay_hours"], s["auto"]["hold_climb"], s["paid_correction_to_pay"])  # noqa: E731
    assert read(start) == (7, True, False)
    assert read(_choose(client, paid_correction_to_pay=True)) == (7, True, True)
    assert read(_choose(client, auto={"hold_climb": False})) == (7, False, True)
    assert read(_choose(client, auto={"hold_climb": True, "delay_hours": 8}, paid_correction_to_pay=False)) == (8, True, False)


def test_a_part_with_nothing_in_it_refuses_the_whole_request(energy_app):  # noqa: F811
    """METERS-DIRTY-DATA-2820 refuses an empty `auto`. What was sent beside it is not saved either."""
    client = energy_app[0]
    before = client.get(SETTINGS).json()
    r = client.put(SETTINGS, json={"auto": {}, "paid_correction_to_pay": True})
    assert r.status_code == 422, r.text
    assert client.get(SETTINGS).json() == before
