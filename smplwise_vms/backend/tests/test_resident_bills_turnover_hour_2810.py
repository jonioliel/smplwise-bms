"""RESIDENT-BILLS-TURNOVER-HOUR-2810 (docs/changes/RESIDENT-BILLS-TURNOVER-HOUR-2810.md): the hour of a turnover in the residents' app. Whoever
lived in a home until an hour, or from an hour, sees in his bills and in his consumption exactly his own hours of that day: nothing of who was
there before him or after him, not one hour, and nothing of his own is missing.

The world is tests/resident_bills_world.py: A-5 is דנה's since 1 October 2026 and its meter counts by the hour; it is 10 December 2026, noon.
Everybody uses another quantity an hour, so an hour of somebody else is seen at once in the sum. Every expected number is worked out by hand
beside it; every name and number is invented."""
from __future__ import annotations

import datetime as dt
import uuid
from typing import Any
from zoneinfo import ZoneInfo

import pytest
import resident_bills_world as world
from energy_billing_world import utc
from resident_bills_world import DANA, NOV, NOW, OCT, PHONE_A, WATER, build, close

ZONE = ZoneInfo("Asia/Jerusalem")
NOAM, RIVKA = "נועם בדוי", "רבקה בדויה"
PHONES = {DANA: PHONE_A, NOAM: "050-000-0111", RIVKA: "050-000-0112"}
METER_START = utc(2026, 6, 30, 21)


def local(month: int, day: int, hour: int = 0, minute: int = 0, *, year: int = 2026, fold: int = 0) -> dt.datetime:
    return dt.datetime(year, month, day, hour, minute, tzinfo=ZONE, fold=fold).astimezone(dt.timezone.utc)


def uses(w, *rates: tuple[dt.datetime, int], meter: str = "m1", until: dt.datetime = NOW) -> None:
    """What the meter counts: `rates` is (from this instant, Wh an hour), after 1000 an hour until the first of them. A reading every half hour."""
    w.readings.m[meter].readings.clear()
    at, wh = METER_START, 1_000_000
    while at <= until:
        w.readings.read(meter, at, wh)
        wh += next((rate for since, rate in reversed(rates) if at >= since), 1000) // 2
        at += dt.timedelta(minutes=30)


@pytest.fixture()
def w(settings, monkeypatch):
    found = build(settings, monkeypatch)
    found.after_leaving(30)
    yield found
    close()


def residents(w, *names: str) -> None:
    """More residents of A-5, registered there long before, so that only the turnover says whose the days are."""
    for name in names:
        w.g.card("a5", name, PHONES[name])
        w.since(name, "2026-10-01")


def sign_in(w, *names: str) -> None:
    for name in names:
        w.sign_in(name, PHONES[name])


def when(day: str, out: str | None = None, into: str | None = None, **more: Any) -> dict[str, Any]:
    return {"ends_on": day, "starts_on": day, **({"ends_time": out} if out else {}), **({"starts_time": into or out} if out else {}), **more}


def turn(w, leaving: str, entering: str, days: dict[str, Any], *, holding: int = -1) -> dict[str, Any]:
    """The place of `leaving` passes on, as the office saves it. `entering`: a customer that is there already, or a new one with the resident of
    the same name. Whoever leaves goes on seeing the bills of his own days."""
    old = w.api("GET", f"/customers/{w.customers[leaving]['id']}")
    known = w.customers.get(entering)
    nxt = {"customer_id": known["id"]} if known else {"name": entering, "phone": PHONES[entering], "contacts": [w.g.cards[entering]["id"]]}
    url, body = f"/customers/{old['id']}/turnovers", {"holding_id": old["holdings"][holding]["id"], "leaving": [], "next": nxt, **days}
    p = w.api("POST", f"{url}/preview", body)
    assert p["blockers"] == []
    done = w.api("POST", url, {**body, "plan": p["plan"], "accept_missing": True, "client_request_id": uuid.uuid4().hex}, 201)
    if not known:
        [new] = [c for c in w.api("GET", "/customers")["items"] if c["name"] == entering]
        w.customers[entering] = w.api("GET", f"/customers/{new['id']}")
        w.mark(entering, entering)
    return done


def account(w, name: str, base: str = "/energy") -> dict[str, Any]:
    """The newest account of a customer."""
    found = w.api("GET", f"{base}/accounts?customer_id={w.api('GET', '/customers/' + w.customers[name]['id'])['billing']['id']}")["items"]
    return max(found, key=lambda a: (a["first_period_start"], a["status"] == "active"))


def billing(w, name: str) -> str:
    """The billing customer of a card. A turnover that no account goes with opens none, so the office opens it."""
    card = w.api("GET", f"/customers/{w.customers[name]['id']}")
    return (card["billing"] or w.api("POST", f"/customers/{card['id']}/billing", {"revision": card["revision"]})["billing"])["id"]


def issue_last(w, name: str, base: str = "/energy") -> dict[str, Any]:
    """The final bill that the turnover drafted for whoever left."""
    [draft] = [b for b in w.api("GET", f"{base}/bills?customer_id={w.customers[name]['billing']['id']}")["items"] if b["state"] == "draft"]
    return w.api("POST", f"{base}/bills/{draft['id']}/issue", {"row_version": draft["row_version"], "client_request_id": uuid.uuid4().hex})


def months(w, card: str, kind: str = "electricity") -> dict[str, dict[str, Any]]:
    return {m["month"]: m for item in w.get(card, "/usage")["items"] if item["kind"] == kind for m in item["months"]}


def used(w, card: str, month: str = "2026-12", kind: str = "electricity") -> tuple[str | None, dict[str, str]]:
    m = months(w, card, kind)[month]
    return m["quantity"], m["period"]


# ================================================================ one turnover inside a day

def test_the_hour_is_told_on_the_bill_and_on_the_month(w):
    """5 December at 14:00. דנה: 4 days and 14 hours at 1 kWh = 110. נועם: 10 hours, 4 days and the 12 hours of today, at 10 kWh = 1180."""
    residents(w, NOAM)
    uses(w, (local(12, 5, 14), 10_000))
    for days in (OCT, NOV):
        w.bill(DANA, days)
    turn(w, DANA, NOAM, when("2026-12-05", "14:00"))
    last = issue_last(w, DANA)
    sign_in(w, DANA, NOAM)
    assert used(w, DANA) == ("110.00", {"start": "2026-12-01", "end": "2026-12-05", "end_time": "14:00"})
    assert used(w, NOAM) == ("1180.00", {"start": "2026-12-05", "end": "2026-12-10", "start_time": "14:00"})
    seen = {b["id"]: b for b in w.get(DANA)["items"]}[last["id"]]
    assert (seen["quantity"], seen["period"]) == ("110.00", {"start": "2026-12-01", "end": "2026-12-05", "end_time": "14:00"})
    opened = w.get(DANA, f"/electricity/{last['id']}")
    assert opened["bill"]["period"] == seen["period"] and [ln["period"] for ln in opened["lines"]] == [seen["period"]]
    first = w.api("POST", f"/energy/accounts/{account(w, NOAM)['id']}/bills", {"client_request_id": uuid.uuid4().hex, "period": {"from": "2026-12-05", "to": "2026-12-09"}}, 201)
    first = w.api("POST", f"/energy/bills/{first['id']}/issue", {"row_version": first["row_version"], "client_request_id": uuid.uuid4().hex})
    [his] = w.get(NOAM)["items"]
    assert (his["id"], his["quantity"], his["period"]) == (first["id"], "1060.00", {"start": "2026-12-05", "end": "2026-12-09", "start_time": "14:00"})
    w.get(NOAM, f"/electricity/{last['id']}", 404)
    w.get(DANA, f"/electricity/{first['id']}", 404)


def test_a_minute_inside_a_quarter_of_an_hour_is_split_once(w):
    """14:07, 1 kWh an hour all the time. The quarter from 14:00 has 250 Wh, and 7 of its 15 minutes are 116.67, rounded 117: דנה has 110.117 and נועם
    the other 133 with 9 hours and 45 minutes, 4 days and 12 hours: 117.883. Together 228.00, as the meter counted."""
    residents(w, NOAM)
    uses(w)
    turn(w, DANA, NOAM, when("2026-12-05", "14:07"))
    sign_in(w, DANA, NOAM)
    assert used(w, DANA) == ("110.12", {"start": "2026-12-01", "end": "2026-12-05", "end_time": "14:07"})
    assert used(w, NOAM) == ("117.88", {"start": "2026-12-05", "end": "2026-12-10", "start_time": "14:07"})


def test_a_bill_of_whole_days_looks_as_before(w):
    """Not one new word in the answers of a home that never passed on inside a day."""
    october = w.bill(DANA, OCT)
    sign_in(w, DANA)
    listed, opened, usage = w.get(DANA), w.get(DANA, f"/electricity/{october['id']}"), w.get(DANA, "/usage")
    assert [set(b["period"]) for b in listed["items"]] == [{"start", "end"}] == [set(ln["period"]) for ln in opened["lines"]]
    assert {tuple(m["period"]) for item in usage["items"] for m in item["months"]} == {("start", "end")}


def test_a_turnover_by_whole_days_has_no_hour(w):
    residents(w, NOAM)
    uses(w, (local(12, 6), 10_000))
    turn(w, DANA, NOAM, {"ends_on": "2026-12-05", "starts_on": "2026-12-06"})
    sign_in(w, DANA, NOAM)
    assert used(w, DANA) == ("120.00", {"start": "2026-12-01", "end": "2026-12-05"}), "5 days"
    assert used(w, NOAM) == ("1080.00", {"start": "2026-12-06", "end": "2026-12-10"}), "4 days and 12 hours at 10 kWh"


# ================================================================ two turnovers on one day

def test_two_turnovers_on_one_day(w):
    """5 December: דנה until 10:00, נועם until 16:00, then רבקה. דנה: 4 days and 10 hours at 1 = 106. נועם: 6 hours at 10 = 60. רבקה: 8 hours, 4 days
    and 12 hours at 100 = 11600."""
    residents(w, NOAM, RIVKA)
    uses(w, (local(12, 5, 10), 10_000), (local(12, 5, 16), 100_000))
    turn(w, DANA, NOAM, when("2026-12-05", "10:00"))
    turn(w, NOAM, RIVKA, when("2026-12-05", "16:00"))
    his = issue_last(w, NOAM)
    sign_in(w, DANA, NOAM, RIVKA)
    assert used(w, DANA) == ("106.00", {"start": "2026-12-01", "end": "2026-12-05", "end_time": "10:00"})
    assert used(w, NOAM) == ("60.00", {"start": "2026-12-05", "end": "2026-12-05", "start_time": "10:00", "end_time": "16:00"})
    assert used(w, RIVKA) == ("11600.00", {"start": "2026-12-05", "end": "2026-12-10", "start_time": "16:00"})
    [seen] = w.get(NOAM)["items"]
    assert (seen["id"], seen["quantity"], seen["period"]) == (his["id"], "60.00", {"start": "2026-12-05", "end": "2026-12-05", "start_time": "10:00", "end_time": "16:00"})
    assert w.ids(DANA) == w.ids(RIVKA) == []
    for other in (DANA, RIVKA):
        w.get(other, f"/electricity/{his['id']}", 404)


# ================================================================ a home that was empty for some hours

def test_the_hours_of_an_empty_home_are_nobodys(w):
    """5 December: דנה until 10:00, nobody until 16:00 while the meter counts 50 kWh an hour, then נועם: 8 hours, 4 days and 12 hours at 10 = 1160."""
    residents(w, NOAM)
    uses(w, (local(12, 5, 10), 50_000), (local(12, 5, 16), 10_000))
    turn(w, DANA, NOAM, when("2026-12-05", "10:00", "16:00"))
    sign_in(w, DANA, NOAM)
    assert used(w, DANA) == ("106.00", {"start": "2026-12-01", "end": "2026-12-05", "end_time": "10:00"})
    assert used(w, NOAM) == ("1160.00", {"start": "2026-12-05", "end": "2026-12-10", "start_time": "16:00"})


# ================================================================ the same resident comes back

def comes_back(w, out: dict[str, Any], back: dict[str, Any]) -> None:
    residents(w, NOAM)
    turn(w, DANA, NOAM, out)
    turn(w, NOAM, DANA, back)
    w.mark(DANA, DANA)  # her mark ended with the first stay, and the office gives it again
    sign_in(w, DANA, NOAM)


def test_who_comes_back_later_sees_both_stays_once(w):
    """דנה until 5 December 10:00, נועם until the 7th 16:00, then דנה again. דנה: 4 days and 10 hours, then 8 hours, 2 days and 12 hours, at 1:
    106 + 68 = 174. נועם: 14 hours, one day and 16 hours at 10 = 540."""
    uses(w, (local(12, 5, 10), 10_000), (local(12, 7, 16), 1000))
    comes_back(w, when("2026-12-05", "10:00"), when("2026-12-07", "16:00"))
    assert used(w, DANA)[0] == "174.00"
    assert used(w, NOAM) == ("540.00", {"start": "2026-12-05", "end": "2026-12-07", "start_time": "10:00", "end_time": "16:00"})
    assert used(w, DANA, "2026-11")[0] == "720.00", "the stay before is still hers: 30 days at 1"
    seen = months(w, DANA)
    assert (seen["2026-11"]["complete"], seen["2026-12"]["complete"]) == (True, False), "a month with days of somebody else in it is not a whole one"


def test_who_comes_back_by_whole_days_is_counted_once(w):
    """The same without an hour: until the 5th, נועם on the 6th and the 7th, again from the 8th. 5 days, then 2 days and 12 hours: 120 + 60 = 180."""
    uses(w, (local(12, 6), 10_000), (local(12, 8), 1000))
    comes_back(w, {"ends_on": "2026-12-05", "starts_on": "2026-12-06"}, {"ends_on": "2026-12-07", "starts_on": "2026-12-08"})
    assert used(w, DANA) == ("180.00", {"start": "2026-12-01", "end": "2026-12-10"})
    assert used(w, NOAM) == ("480.00", {"start": "2026-12-06", "end": "2026-12-07"})


def test_who_comes_back_on_the_same_day(w):
    """דנה until 10:00, נועם until 16:00 of the same day, then דנה again: 106 + 8 hours, 4 days and 12 hours at 1 = 222. נועם: 6 hours at 10 = 60."""
    uses(w, (local(12, 5, 10), 10_000), (local(12, 5, 16), 1000))
    comes_back(w, when("2026-12-05", "10:00"), when("2026-12-05", "16:00"))
    assert used(w, DANA) == ("222.00", {"start": "2026-12-01", "end": "2026-12-10"})
    assert used(w, NOAM)[0] == "60.00"
    last = issue_last(w, DANA)
    w.accounts[DANA] = account(w, DANA)
    again = w.bill(DANA, ("2026-12-05", "2026-12-09"))
    his = issue_last(w, NOAM)
    seen = {b["id"]: (b["quantity"], b["period"].get("start_time"), b["period"].get("end_time")) for b in w.get(DANA)["items"]}
    assert seen == {last["id"]: ("1571.00", None, "10:00"), again["id"]: ("104.00", "16:00", None)}, "745 + 720 + 106, and 8 hours and 4 days"
    assert w.ids(NOAM) == [his["id"]]


# ================================================================ the clock is moved that night

@pytest.mark.parametrize(("later", "hers", "his"), [(False, "577.50", "1675.00"), (True, "578.50", "1665.00")])
def test_the_hour_that_came_twice(w, later, hers, his):
    """25 October 2026: at 02:00 it is 01:00 again, so the day has 25 hours and 01:30 comes twice. דנה: 24 days of 24 hours and an hour and a half,
    or two and a half when it was the second 01:30. October has 745 hours, and נועם has the rest of them at 10 kWh: 167.5, or 166.5."""
    residents(w, NOAM)
    w.after_leaving(60)
    uses(w, (local(10, 25, 1, 30, fold=int(later)), 10_000))
    turn(w, DANA, NOAM, when("2026-10-25", "01:30", ends_later=later, starts_later=later))
    last = issue_last(w, DANA)
    sign_in(w, DANA, NOAM)
    assert used(w, DANA, "2026-10") == (hers, {"start": "2026-10-01", "end": "2026-10-25", "end_time": "01:30"})
    assert used(w, NOAM, "2026-10") == (his, {"start": "2026-10-25", "end": "2026-10-31", "start_time": "01:30"})
    assert [(b["id"], b["quantity"]) for b in w.get(DANA)["items"]] == [(last["id"], hers)], "the bill is hers, whichever 01:30 it was"
    assert set(months(w, DANA)) == {"2026-10"}, "and nothing of November"


def test_a_day_that_lost_an_hour(settings, monkeypatch):
    """26 March 2027: at 02:00 it is 03:00, so the day has 23 hours. דנה until 14:00: 25 days and 13 hours at 1 = 613. נועם: 10 hours and 5 days
    at 10 = 1300. Together 743 hours, which is all of that March."""
    monkeypatch.setattr(world, "NOW", utc(2027, 4, 10, 9))
    w = build(settings, monkeypatch)
    try:
        w.after_leaving(30)
        residents(w, NOAM)
        uses(w, (local(3, 26, 14, year=2027), 10_000), until=world.NOW)
        turn(w, DANA, NOAM, when("2027-03-26", "14:00"))
        sign_in(w, DANA, NOAM)
        assert used(w, DANA, "2027-03") == ("613.00", {"start": "2027-03-01", "end": "2027-03-26", "end_time": "14:00"})
        assert used(w, NOAM, "2027-03") == ("1300.00", {"start": "2027-03-26", "end": "2027-03-31", "start_time": "14:00"})
    finally:
        close()


# ================================================================ who was registered by mistake never lived there

def test_a_turnover_that_was_taken_back_leaves_nothing(w):
    """נועם was registered on 5 December from 14:00 by mistake, and it was taken back. The day is whole again, and he sees nothing. רבקה enters at
    16:00: דנה has 4 days and 16 hours at 1 = 112, and רבקה 8 hours, 4 days and 12 hours at 100 = 11600."""
    residents(w, NOAM, RIVKA)
    uses(w, (local(12, 5, 16), 100_000))
    mistake = turn(w, DANA, NOAM, when("2026-12-05", "14:00"))
    sign_in(w, DANA, NOAM, RIVKA)
    w.api("POST", f"/customers/{w.customers[DANA]['id']}/turnovers/{mistake['id']}/undo")
    assert used(w, DANA)[1] == {"start": "2026-12-01", "end": "2026-12-10"}
    for path in ("", "/usage"):
        w.get(NOAM, path, 404)
    turn(w, DANA, RIVKA, when("2026-12-05", "16:00"))
    assert used(w, DANA) == ("112.00", {"start": "2026-12-01", "end": "2026-12-05", "end_time": "16:00"})
    assert used(w, RIVKA) == ("11600.00", {"start": "2026-12-05", "end": "2026-12-10", "start_time": "16:00"})
    w.get(NOAM, "/usage", 404)


def test_a_resident_card_that_was_removed_changes_nobodys_hours(w):
    """נועם, who entered at 14:00, was removed from the residents. דנה still has her 110 and not one hour of his, and his phone opens nothing."""
    residents(w, NOAM)
    uses(w, (local(12, 5, 14), 10_000))
    turn(w, DANA, NOAM, when("2026-12-05", "14:00"))
    sign_in(w, DANA, NOAM)
    card = w.g.card_now(NOAM)
    w.api("DELETE", f"/tenants/cards/{card['id']}?revision={card['revision']}")
    assert used(w, DANA) == ("110.00", {"start": "2026-12-01", "end": "2026-12-05", "end_time": "14:00"})
    assert w.g.get(w.phones[NOAM], "/api/bills/usage").status_code in (401, 404)


# ================================================================ a bill that was issued stays as it is

def test_an_issued_bill_is_not_touched(w):
    """October and November were issued before the turnover: the rows, the answers and the files are the same, letter by letter."""
    residents(w, NOAM)
    uses(w, (local(12, 5, 14), 10_000))
    old = [w.bill(DANA, days)["id"] for days in (OCT, NOV)]
    w.after_leaving(60)
    sign_in(w, DANA)

    def all_of_them() -> Any:
        rows = [tuple(r) for r in w.g.rows("SELECT * FROM energy_bills WHERE number IS NOT NULL ORDER BY id")]
        listed = {b["id"]: b for b in w.get(DANA)["items"]}
        return rows, [listed[i] for i in old], [w.get(DANA, f"/electricity/{i}") for i in old], [w.get(DANA, f"/electricity/{i}/file").content for i in old]

    before = all_of_them()
    turn(w, DANA, NOAM, when("2026-12-05", "14:00"))
    assert all_of_them() == before


def test_a_bill_of_a_whole_day_that_two_shared_is_nobodys_to_see(w):
    """The office kept the account of the home out of the turnover, and made one bill of the whole 5 December in the name of דנה by hand. Ten hours of
    it are of נועם, so nobody is shown it; her consumption is her own hours all the same: 110, and not 110 + 10 hours at 10."""
    residents(w, NOAM)
    uses(w, (local(12, 5, 14), 10_000))
    turn(w, DANA, NOAM, when("2026-12-05", "14:00", accounts=[]))
    bill = w.bill(DANA, ("2026-12-01", "2026-12-05"))
    assert bill["kwh"] == "210.00"
    sign_in(w, DANA, NOAM)
    assert used(w, DANA) == ("110.00", {"start": "2026-12-01", "end": "2026-12-05", "end_time": "14:00"})
    assert w.ids(DANA) == []
    for name in (DANA, NOAM):
        w.get(name, f"/electricity/{bill['id']}", 404)
        w.get(name, f"/electricity/{bill['id']}/file", 404)


@pytest.mark.parametrize("period", [("2026-12-01", "2026-12-05"), ("2026-12-05", "2026-12-05"), ("2026-11-05", "2026-12-08")],
                         ids=["until the day", "the day alone", "over the day"])
@pytest.mark.parametrize("kind", ["electricity", "water"])
def test_a_bill_with_the_whole_day_opens_to_neither(w, monkeypatch, kind, period):
    """The accounts of the home stayed out of the turnover, so they know no hour, and a bill of them has all of 5 December in it: 14 hours of דנה
    and 10 of נועם. It is not listed, and neither its lines, nor its file, nor the "I paid" of it answer."""
    residents(w, NOAM)
    uses(w, (local(12, 5, 14), 10_000))
    w.turn_water_on(monkeypatch)
    turn(w, DANA, NOAM, when("2026-12-05", "14:00", accounts=[]))
    billing(w, NOAM)  # his page of bills is open, and has nothing on it
    before = ("2026-11-01", "2026-11-04")
    make = w.water_bill if kind == "water" else w.bill
    hers, bill = make(DANA, before)["id"], make(DANA, period)["id"]
    sign_in(w, DANA, NOAM)
    assert (w.ids(DANA), w.ids(NOAM)) == ([hers], [])
    for name in (DANA, NOAM):
        w.get(name, f"/{kind}/{bill}", 404)
        w.get(name, f"/{kind}/{bill}/file", 404)
        assert w.report(name, bill, kind).status_code == 404
    w.get(DANA, f"/{kind}/{hers}")


def test_an_account_opened_by_hand_from_the_day_shows_only_whole_days_of_its_own(w):
    """The other side: the office opened an account for נועם from 5 December by itself. The bill that begins with that day has 14 hours of דנה in
    it and opens to neither; the next one, from 6 December, is his."""
    residents(w, NOAM)
    uses(w, (local(12, 5, 14), 10_000))
    turn(w, DANA, NOAM, when("2026-12-05", "14:00", accounts=[]))
    w.account(NOAM, "מונה 5", "2026-12-05", billing(w, NOAM))
    shared, his = w.bill(NOAM, ("2026-12-05", "2026-12-06"))["id"], w.bill(NOAM, ("2026-12-07", "2026-12-08"))["id"]
    sign_in(w, DANA, NOAM)
    assert (w.ids(DANA), w.ids(NOAM)) == ([], [his])
    for name in (DANA, NOAM):
        w.get(name, f"/electricity/{shared}", 404)
        w.get(name, f"/electricity/{shared}/file", 404)


# ================================================================ two homes, and the days around it

def test_a_move_inside_a_day_keeps_the_last_bill(w):
    """דנה moves on 5 December at 14:00 from A-5 to another home of the same customer, and nobody wrote where the meter of A-5 stands. Until 14:00 she
    had one place, so the last bill of A-5 is hers to see."""
    from smplwise.services.tenants import store
    from smplwise.services.tenants.activity import SYSTEM

    uses(w)
    old = w.api("GET", f"/customers/{w.customers[DANA]['id']}")
    body = {"holding_id": old["holdings"][0]["id"], "leaving": [], "next": None, "starts_on": None, "ends_on": "2026-12-05", "ends_time": "14:00"}
    plan = w.api("POST", f"/customers/{old['id']}/turnovers/preview", body)
    w.api("POST", f"/customers/{old['id']}/turnovers", {**body, "plan": plan["plan"], "accept_missing": True, "client_request_id": uuid.uuid4().hex}, 201)
    last = issue_last(w, DANA)
    with w.g.db.connection() as conn:
        unit = store.create_unit(conn, floor_id=w.g.ids["floor2"], label="22", kind="apartment", actor=SYSTEM)["id"]
    w.holds(DANA, unit, "2026-12-05")
    w.sql("UPDATE customer_holdings SET starts_at = '2026-12-05T12:00:00Z' WHERE unit_id = ?", unit)
    w.also_on_card(DANA, unit, "2026-12-05")
    sign_in(w, DANA)
    [seen] = w.get(DANA)["items"]
    assert (seen["id"], seen["places"][0]["id"], seen["period"]["end_time"]) == (last["id"], w.g.ids["a5"], "14:00")


def test_on_the_day_itself(w):
    """דנה left today, 10 December, at 10:00: 9 days and 10 hours = 226. For the rest of the day she still opens her page, and it says that the stay is
    over; נועם has the two hours since, at 10."""
    residents(w, NOAM)
    uses(w, (local(12, 10, 10), 10_000))
    w.after_leaving(0)
    turn(w, DANA, NOAM, when("2026-12-10", "10:00"))
    sign_in(w, DANA, NOAM)
    assert w.get(DANA)["until"] == "2026-12-10" and w.get(NOAM)["until"] is None
    assert used(w, DANA) == ("226.00", {"start": "2026-12-01", "end": "2026-12-10", "end_time": "10:00"})
    assert used(w, NOAM) == ("20.00", {"start": "2026-12-10", "end": "2026-12-10", "start_time": "10:00"})


def test_the_first_days_that_wait_for_a_bill_say_the_hour(w):
    """נועם entered on 20 November at 14:00 and the office wrote it on 10 December: November is over, and a person makes the bill of its days."""
    residents(w, NOAM)
    uses(w, (local(11, 20, 14), 10_000))
    turn(w, DANA, NOAM, when("2026-11-20", "14:00"))
    sign_in(w, NOAM)
    [waits] = w.get(NOAM)["unbilled"]
    assert waits["period"] == {"start": "2026-11-20", "end": "2026-11-30", "start_time": "14:00"}
    assert used(w, NOAM, "2026-11")[0] == "2500.00", "10 hours and 10 days at 10"


def test_the_chart_of_the_next_bill_keeps_the_first_days(settings, monkeypatch):
    """The file of his second bill draws his first one, that began at 14:00: it is his. Nothing of דנה is in it."""
    monkeypatch.setattr(world, "NOW", utc(2027, 2, 10, 10))
    w = build(settings, monkeypatch)
    try:
        residents(w, NOAM)
        uses(w, (local(12, 5, 14), 10_000), until=world.NOW)
        turn(w, DANA, NOAM, when("2026-12-05", "14:00"))
        w.accounts[NOAM] = account(w, NOAM)
        january = w.bill(NOAM, ("2027-01-01", "2027-01-31"))
        sign_in(w, NOAM)
        w.get(NOAM, f"/electricity/{january['id']}/file")
        assert [(p["from"], p["to"], p["kwh"]) for p in w.drawn[-1]["history"]["previous"]] == [("2026-12-05", "2026-12-31", "6340.00")], "10 hours and 26 days at 10"
    finally:
        close()


# ================================================================ water

def test_water_by_the_hour(w, monkeypatch):
    """50 litres an hour. דנה: 110 hours = 5.5 m3. נועם: 10 hours, 4 days and 12 hours = 5.9 m3."""
    residents(w, NOAM)
    uses(w)
    w.turn_water_on(monkeypatch)
    turn(w, DANA, NOAM, when("2026-12-05", "14:00"))
    last = issue_last(w, DANA, WATER)
    sign_in(w, DANA, NOAM)
    assert used(w, DANA, kind="water") == ("5.500", {"start": "2026-12-01", "end": "2026-12-05", "end_time": "14:00"})
    assert used(w, NOAM, kind="water") == ("5.900", {"start": "2026-12-05", "end": "2026-12-10", "start_time": "14:00"})
    [seen] = [b for b in w.get(DANA)["items"] if b["kind"] == "water"]
    assert (seen["id"], seen["period"]["end_time"], [ln["period"].get("end_time") for ln in w.get(DANA, f"/water/{last['id']}")["lines"]]) == (last["id"], "14:00", ["14:00", "14:00"])
    w.get(NOAM, f"/water/{last['id']}", 404)
