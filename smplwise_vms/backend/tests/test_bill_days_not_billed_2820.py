"""BILL-DAYS-NOT-BILLED-2820: the days that no bill will ever have are said at once, on the page of the group and over the list of the bills.

Three ways to lose days for good, none of which was said before the next bill was issued: a bill of a part of a period (the automatic run passes over the
whole period), a period that ended before the group was made, and a draft that somebody deleted (the run settled the period). Electricity and water, on the
world of test_bill_removed_and_back_2800: one hour of use in every hour from 1 October 2026. All data is made up."""
from __future__ import annotations

import datetime as dt

import pytest
from test_bill_removed_and_back_2800 import Water, energy_app, water_app, world  # noqa: F401 - fixtures
from test_customer_turnover_2780 import w  # noqa: F401 - a fixture
from test_energy_store import add_meter
from test_meter_gap_caught_up_2820 import feed

from smplwise.services import account_span
from smplwise.services import bill_ledger as bl
from smplwise.services import energy_billing as eb
from smplwise.services import energy_periods as per
from smplwise.services import energy_store as st
from smplwise.services import water_billing as wb

OCT, NOV = {"from": "2026-10-01", "to": "2026-10-31"}, {"from": "2026-11-01", "to": "2026-11-30"}
HALF, REST = {"from": "2026-10-01", "to": "2026-10-15"}, {"from": "2026-10-16", "to": "2026-10-31"}


@pytest.fixture
def clock(monkeypatch):
    def at(*when: int) -> dt.datetime:
        now = dt.datetime(2026, *when, 9, tzinfo=dt.timezone.utc)
        monkeypatch.setattr(eb, "now_utc", lambda: now)
        monkeypatch.setattr(wb, "now_utc", lambda: now)
        wb.set_now(now.timestamp())
        return now
    yield at
    wb.set_now(None)


def kind(w):
    return wb.KIND if isinstance(w, Water) else eb.KIND


def group(w, made: str = "2026-09-20", mode: str = "draft", first: str = "2026-10-01", aid: str | None = None) -> None:
    """The group of meters was made on `made`, and its first bill begins on `first`."""
    with w.db.connection() as conn:
        conn.execute(f"UPDATE {kind(w).accounts_table} SET created_at = ?, auto_mode = ?, first_period_start = ? WHERE id = ?",
                     (f"{made}T08:00:00Z", mode, first, aid or w.aid))


def no_readings(w) -> None:
    """The world of water comes with the readings of September."""
    with w.store.db.connection() as conn:
        for table in ("readings", "intervals", "daily", "cursor"):
            conn.execute(f"DELETE FROM {table}")


def gaps(w) -> list[tuple]:
    got = w.ok(w.c.get(f"{w.api}/accounts/{w.aid}/status"))["billing_gaps"]
    return [(g["from"], g["to"], g.get("why") or ("cancelled" if g["cancelled"] else "between")) for g in got]


def office(w) -> list[tuple]:
    """What stands over the list of the bills."""
    got = w.ok(w.c.get(f"{w.api}/bills/not-made"))["unbilled"]
    return [(i["account_id"] == w.aid, i["period"]["from"], i["period"]["to"], i["periods"], i["why"]) for i in got]


def run(w, now: dt.datetime):
    return eb.auto_generate(w.db, now=now) if w.q == "kwh" else wb.auto_generate(w.db, w.c.app.state.settings, now=now)


def delete(w, bill: dict) -> None:
    r = w.c.delete(f"{w.api}/bills/{bill['id']}", params={"row_version": w.now(bill)["row_version"]})
    assert r.status_code == 204, r.text


# ---------------------------------------------------------------- a bill of a part of the period

def test_the_rest_of_a_period_is_said_at_once_and_can_be_billed(world, clock):  # noqa: F811
    group(world)
    feed(world, 1, 31 * 24 + 40)
    clock(10, 16)
    world.issue(world.draft(HALF))
    assert gaps(world) == [("2026-10-16", "2026-10-31", "ahead")], "the automatic bill will not have them; nothing can be billed yet"
    assert office(world) == [], "nobody has anything to do about it today"
    now = clock(11, 2)
    assert gaps(world) == [("2026-10-16", "2026-10-31", "part")], "also before the automatic run passed over the period"
    out = run(world, now)
    assert (out.created, out.skipped) == (0, 1) and gaps(world) == [("2026-10-16", "2026-10-31", "part")]
    assert office(world) == [(True, "2026-10-16", "2026-10-31", 1, "part")]
    rest = world.draft(REST)
    assert (gaps(world), office(world)) == ([], []), "they are being billed"
    assert float(rest[world.q]) == pytest.approx(float(world.text(16 * 24 + 1)), rel=1e-6), "sixteen days, and the hour of the end of the summer time"


def test_a_group_whose_bills_are_made_by_hand(world, clock):  # noqa: F811
    group(world, mode="off")
    feed(world, 1, 61 * 24)
    clock(10, 16)
    world.issue(world.draft(HALF))
    assert gaps(world) == [], "whoever makes the bills goes on from there"
    clock(12, 5)
    assert gaps(world) == [("2026-10-16", "2026-10-31", "part")], "and November, a whole period after the group was made, is the ordinary work of the office"


def test_a_bill_from_the_middle_leaves_days_on_both_sides(world, clock):  # noqa: F811
    group(world)
    feed(world, 1, 21 * 24)
    clock(10, 21)
    world.issue(world.draft({"from": "2026-10-10", "to": "2026-10-20"}))
    assert gaps(world) == [("2026-10-01", "2026-10-09", "part"), ("2026-10-21", "2026-10-31", "ahead")]
    assert office(world) == [(True, "2026-10-01", "2026-10-09", 1, "part")]


def test_a_draft_of_a_part_counts_as_the_bill_does(world, clock):  # noqa: F811
    group(world)
    feed(world, 1, 17 * 24)
    clock(10, 16)
    part = world.draft(HALF)
    assert gaps(world) == [("2026-10-16", "2026-10-31", "ahead")]
    delete(world, part)
    assert gaps(world) == [], "the automatic run makes the whole month now"


# ---------------------------------------------------------------- periods that ended before the group was made

def test_periods_from_before_the_group_each_with_a_bill_of_its_own(world, clock):  # noqa: F811
    group(world, made="2026-12-02")
    feed(world, 1, 65 * 24)
    now = clock(12, 5)
    both = [("2026-10-01", "2026-10-31", "before"), ("2026-11-01", "2026-11-30", "before")]
    assert gaps(world) == both and office(world) == [(True, "2026-10-01", "2026-10-31", 2, "before")]
    assert run(world, now).created == 0 and gaps(world) == both, "nothing makes them by itself"
    world.draft(OCT)
    assert gaps(world) == both[1:]


def test_only_from_the_first_day_with_readings(world, clock):  # noqa: F811
    """A new site has no list of years."""
    no_readings(world)
    group(world, made="2026-12-02", first="2020-01-01")
    clock(12, 5)
    assert (gaps(world), office(world)) == ([], []), "no reading at all"
    feed(world, 9 * 24 + 1, 65 * 24)
    assert gaps(world) == [("2026-10-10", "2026-10-31", "before"), ("2026-11-01", "2026-11-30", "before")]


@pytest.mark.parametrize("on", [True, False], ids=["the customers are on", "they are off"])
def test_only_from_the_day_the_customer_came(world, clock, on):  # noqa: F811
    group(world, made="2026-12-02")
    feed(world, 1, 65 * 24)
    with world.db.connection() as conn:
        person = conn.execute(f"SELECT customer_id FROM {kind(world).accounts_table} WHERE id = ?", (world.aid,)).fetchone()[0]
        conn.execute("INSERT OR REPLACE INTO settings(key, value) VALUES ('customers.enabled', ?)", ("true" if on else "false",))
        conn.execute("INSERT INTO customers(id, name, energy_customer_id, created_at, updated_at) VALUES ('c1', 'dana', ?, '2026-12-01T00:00:00Z', '2026-12-01T00:00:00Z')", (person,))
        conn.execute("INSERT INTO customer_holdings(id, customer_id, unit_id, starts_on, created_at, updated_at) VALUES ('h1', 'c1', 'u1', '2026-10-20', '2026-12-01T00:00:00Z', '2026-12-01T00:00:00Z')")
    clock(12, 5)
    assert gaps(world)[0] == ("2026-10-20" if on else "2026-10-01", "2026-10-31", "before")


def test_days_before_the_first_reading_of_a_period_that_was_billed(world, clock):  # noqa: F811
    """A group of water begins on the first of the month, and its meter was added on the tenth."""
    no_readings(world)
    group(world)
    feed(world, 9 * 24 + 1, 33 * 24)
    clock(11, 2)
    world.issue(world.draft({"from": "2026-10-10", "to": "2026-10-31"}))
    assert (gaps(world), office(world)) == ([], [])


def test_several_are_given_up_together(world, clock):  # noqa: F811
    group(world, made="2026-12-02")
    feed(world, 1, 65 * 24)
    clock(12, 5)
    path = f"{world.api}/accounts/{world.aid}/days-without-bill"
    r = world.c.post(path, json={"from": "2026-10-05", "to": "2026-11-30", "reason": "x"})
    assert (r.status_code, r.json()["code"]) == (409, "gap_changed"), "only days that are shown, from the first day of one to the last day of one"
    said = world.ok(world.c.post(path, json={"from": "2026-10-01", "to": "2026-11-30", "reason": "לפני הכניסה"}))
    assert said["billing_gaps"] == [] and [(g["from"], g["to"]) for g in said["days_given_up"]] == [("2026-10-01", "2026-11-30")]
    assert office(world) == []
    back = world.ok(world.c.delete(path, params={"from": "2026-10-01", "to": "2026-11-30"}))
    assert [(g["from"], g["why"]) for g in back["billing_gaps"]] == [("2026-10-01", "before"), ("2026-11-01", "before")]


# ---------------------------------------------------------------- a draft that was deleted

@pytest.mark.parametrize("whose", ["the run", "a person"])
def test_a_deleted_draft_is_not_made_again_and_it_is_said(world, clock, whose):  # noqa: F811
    group(world)
    feed(world, 1, 33 * 24)
    now = clock(11, 2)
    assert gaps(world) == [], "the run has not come yet, and it will make October"
    mine = world.draft(OCT) if whose == "a person" else None
    out = run(world, now)
    assert (out.created, out.skipped) == ((0, 1) if mine else (1, 0)) and gaps(world) == []
    [bill] = world.ok(world.c.get(f"{world.api}/bills", params={"account_id": world.aid}))["items"]
    delete(world, bill)
    assert run(world, now).created == 0
    assert gaps(world) == [("2026-10-01", "2026-10-31", "deleted")] and office(world) == [(True, "2026-10-01", "2026-10-31", 1, "deleted")]
    world.draft(OCT)
    assert gaps(world) == []


@pytest.mark.parametrize("mode", ["draft", "off"])
def test_the_last_bill_of_who_left_was_deleted(world, clock, mode):  # noqa: F811
    """The turnover made it over all that was not billed, and closed the group. The run has no row of it, and does not come to a closed group."""
    group(world, mode=mode)
    feed(world, 1, 25 * 24)
    clock(10, 25)
    last = world.draft({"from": "2026-10-01", "to": "2026-10-20"})
    with world.db.connection() as conn:
        account_span.write(conn, kind(world).name, world.aid, account_span.Span(last=dt.date(2026, 10, 20)))
        conn.execute(f"UPDATE {kind(world).accounts_table} SET status = 'paused' WHERE id = ?", (world.aid,))
    assert (gaps(world), office(world)) == ([], [])
    delete(world, last)
    for when in ((10, 25), (12, 5)):
        clock(*when)
        assert gaps(world) == [("2026-10-01", "2026-10-20", "deleted")] and office(world) == [(True, "2026-10-01", "2026-10-20", 1, "deleted")], "and nothing after his last day"
    world.draft({"from": "2026-10-01", "to": "2026-10-20"})
    assert (gaps(world), office(world)) == ([], [])


def test_a_turnover_whose_last_draft_was_deleted(w):  # noqa: F811
    """The same, by the turnover itself. The group was there before its first day: the row is written with the clock of the machine, and the test is in September."""
    with w.db.connection() as conn:
        conn.execute("UPDATE energy_accounts SET created_at = '2026-07-20T08:00:00Z'")
    final = w.save(next=None, starts_on=None, ends_on="2026-09-05", accept=True)["finals"][0]["bill_id"]
    bill = w.c.get(f"/api/v1/energy/bills/{final}").json()
    said = lambda: w.c.get(f"/api/v1/energy/accounts/{bill['account_id']}/status").json()["billing_gaps"]  # noqa: E731
    before = said()
    assert w.c.delete(f"/api/v1/energy/bills/{final}", params={"row_version": bill["row_version"]}).status_code == 204
    assert before == []
    assert [(g["from"], g["to"], g["why"]) for g in said()] == [("2026-08-01", "2026-08-31", "deleted"), ("2026-09-01", "2026-09-05", "deleted")]


def test_days_that_are_not_over_are_not_given_up(world, clock):  # noqa: F811
    """When the bill of the first half is cancelled, the automatic bill has the whole month: a decision about the other half would be lost."""
    group(world)
    feed(world, 1, 17 * 24)
    clock(10, 16)
    world.issue(world.draft(HALF))
    r = world.c.post(f"{world.api}/accounts/{world.aid}/days-without-bill", json={**REST, "reason": "x"})
    assert (r.status_code, r.json()["code"]) == (409, "gap_changed")


# ---------------------------------------------------------------- what is not lost

def test_a_bill_that_failed_is_tried_again_and_stands_in_the_other_list(world, clock):  # noqa: F811
    group(world)
    feed(world, 1, 33 * 24)
    now = clock(11, 2)
    with world.db.connection() as conn:
        bl.record_run(kind(world), conn, world.aid, per.Period(dt.date(2026, 10, 1), dt.date(2026, 11, 1)), "failed", None, "tariff_missing", now, dt.timedelta(hours=6))
    assert (gaps(world), office(world)) == ([], [])
    assert len(world.ok(world.c.get(f"{world.api}/bills/not-made"))["items"]) == 1


def test_a_cancelled_bill_is_said_as_before(world, clock):  # noqa: F811
    group(world, mode="off")
    feed(world, 1, 33 * 24)
    clock(11, 2)
    bill = world.issue(world.draft(HALF))
    world.ok(world.c.post(f"{world.api}/bills/{bill['id']}/void", json={"reason": "טעות"}))
    assert gaps(world) == [("2026-10-01", "2026-10-15", "cancelled")] and office(world) == [(True, "2026-10-01", "2026-10-15", 1, "cancelled")]


@pytest.mark.parametrize("own,share,state,left", [("1", "1", "issued", False), ("1", "1", "draft", True), ("0.5", "0.5", "issued", True), ("1", "0.5", "issued", True), ("0.5", "1", "issued", False)],
                         ids=["billed", "a draft", "a half beside a half", "a half was billed and this one takes the whole", "the whole was billed"])
def test_days_that_were_billed_in_another_group_are_not_without_a_bill(world, clock, own, share, state, left):  # noqa: F811
    group(world, made="2026-12-02", mode="off")
    feed(world, 1, 40 * 24)
    clock(12, 5)
    other = world.account("before")
    group(world, mode="off", aid=other)
    with world.db.connection() as conn:
        for t, aid, part in ((kind(world).accounts_table, other, share), (kind(world).accounts_table, world.aid, own)):
            if part != "1":
                whole = conn.execute(f"SELECT formula_json FROM {t} WHERE id = ?", (aid,)).fetchone()[0]
                conn.execute(f"UPDATE {t} SET formula_json = ? WHERE id = ?", ('{"op": "*", "args": [%s, {"n": "%s"}]}' % (whole, part), aid))
    bill = world.draft(OCT, account=other)
    if state == "issued":
        world.issue(bill)
    assert ("2026-10-01", "2026-10-31", "before") in gaps(world) if left else [g for g in gaps(world) if g[0] < "2026-11-01"] == []


def test_a_group_with_another_meter_beside_the_billed_one(world, clock):  # noqa: F811
    """The other group billed one of its two meters. The use of the second is on no bill."""
    if isinstance(world, Water):
        pytest.skip("the rule is one; the formula of electricity is written here")
    group(world, made="2026-12-02", mode="off")
    feed(world, 1, 40 * 24)
    second = add_meter(world.db, "second")
    clock(12, 5)
    other = world.account("before")
    group(world, mode="off", aid=other)
    world.issue(world.draft(OCT, account=other))
    with world.db.connection() as conn:
        conn.execute("UPDATE energy_accounts SET formula_json = ? WHERE id = ?", ('{"op": "+", "args": [{"m": "%s"}, {"m": "%s"}]}' % (world.mid, second), world.aid))
    assert ("2026-10-01", "2026-10-31", "before") in gaps(world)


def test_a_period_older_than_the_bills_that_are_kept(world, clock, monkeypatch):  # noqa: F811
    """The bill was deleted with age, and its run row stayed. Nobody bills that any more."""
    group(world, made="2010-01-01", first="2010-01-01")
    now = clock(11, 2)
    monkeypatch.setattr(st.EnergyStore, "first_daily", lambda *_a: dt.date(2010, 1, 1))
    with world.db.connection() as conn:
        for p in per.regular_periods(per.Cycle(1, 1, 1, dt.date(2010, 1, 1)), now.date()):
            bl.record_run(kind(world), conn, world.aid, p, "issued", None, None, now, dt.timedelta(hours=6))
    assert gaps(world)[0][0] == "2019-10-01", "seven years, as the bills are kept"
