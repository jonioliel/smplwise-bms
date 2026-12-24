"""TURNOVER-SEAL-2790: no day is billed to two customers, whatever was open when the place passed on.

A draft of the leaving customer that covers days after the last one (a correction too) stands in the way and is named before the save;
a draft that is there anyway is refused when it is issued, in the transaction of the issue; the days no bill covers are said. All data
is made up."""
from __future__ import annotations

import datetime as dt
import uuid

import pytest
from test_customer_turnover_2780 import API, AUGUST, NEW, WATER, codes, w, water  # noqa: F401 - the fixtures

ENERGY = f"{API}/energy"
TO_19 = {"starts_on": "2026-08-20"}


def correction(w, bill: dict, base: str = ENERGY) -> dict:  # noqa: F811
    return w.ask("POST", f"{base}/bills/{bill['id']}/correct", {"client_request_id": uuid.uuid4().hex}, expect=201)


def void(w, bill: dict, base: str = ENERGY) -> dict:  # noqa: F811
    return w.ask("POST", f"{base}/bills/{bill['id']}/void", {"row_version": bill["row_version"], "reason": "טעות בקריאה"})


def remove(w, draft: dict, base: str = ENERGY) -> None:  # noqa: F811
    w.ask("DELETE", f"{base}/bills/{draft['id']}?row_version={draft['row_version']}", expect=204)


def said(issues: list[dict]) -> list[tuple]:
    return [(i["code"], i.get("bill_id"), i["days"]["from"], i["days"]["to"]) for i in issues]


def refused_issue(w, bill: dict, base: str = ENERGY) -> dict:  # noqa: F811
    body = {"row_version": bill["row_version"], "client_request_id": uuid.uuid4().hex}
    before = w.dump()
    r = w.ask("POST", f"{base}/bills/{bill['id']}/issue", body, expect=409)
    assert w.dump() == before, "a refusal changes nothing: no number, no new total"
    return r


# ================================================================ before the save

def test_a_correction_that_was_left_open_never_bills_the_days_of_the_next_customer(w):  # noqa: F811
    """August was billed, a correction of it was opened, and then the bill was cancelled. The place passed on 20 August."""
    fix = correction(w, w.august)
    void(w, w.august)
    p = w.preview(**TO_19)
    assert said(p["blockers"]) == [("correction_after", fix["id"], "2026-08-01", "2026-08-31")]
    text = p["blockers"][0]["text"]
    assert w.august["number"] in text and "31.08.2026" in text and "19.08.2026" in text and "טיוטת התיקון" in text
    before = w.dump()
    blocked = w.save(accept=True, expect=409, **TO_19)
    assert blocked["code"] == "turnover_blocked" and said(blocked["details"]["blockers"]) == said(p["blockers"]) and w.dump() == before
    w.ask("PUT", f"{API}/me/prefs", {"ui.lang": "en"})
    english = w.preview(**TO_19)["blockers"][0]["text"]
    assert w.august["number"] in english and "correction" in english and "19.08.2026" in english

    remove(w, fix)
    final = w.save(accept=True, **TO_19)["finals"][0]
    his = w.next_card()
    first = w.draft(w.accounts(his)[0]["id"], {"from": "2026-08-20", "to": "2026-08-31"})
    kwh = [w.ask("GET", f"{ENERGY}/bills/{b}")["snapshot"]["totals"]["kwh"] for b in (final["bill_id"], first["id"])]
    assert kwh == ["456.00", "288.00"], "19 and 12 days: together the 744 of August, once"


def test_the_bill_and_its_correction_are_both_named(w):  # noqa: F811
    fix = correction(w, w.august)
    assert sorted(said(w.preview(**TO_19)["blockers"])) == [("billed_after", w.august["id"], "2026-08-01", "2026-08-31"),
                                                            ("correction_after", fix["id"], "2026-08-01", "2026-08-31")]


@pytest.mark.parametrize("origin", ["manual", "auto"])
@pytest.mark.parametrize("days", [{"from": "2026-09-01", "to": "2026-09-16"}, {"from": "2026-09-15", "to": "2026-09-16"}])
def test_every_draft_over_the_last_day_stands_in_the_way(w, origin, days):  # noqa: F811
    draft = w.draft(w.acc["id"], days)
    with w.db.connection() as conn:
        conn.execute("UPDATE energy_bills SET origin = ? WHERE id = ?", (origin, draft["id"]))
    p = w.preview()
    assert said(p["blockers"]) == [("draft_after", draft["id"], days["from"], days["to"])] and p["accounts"][0]["replaces"] == []
    assert all(x in p["blockers"][0]["text"] for x in ("חשמל 5", "16.09.2026", "14.09.2026"))
    remove(w, draft)
    assert w.preview()["blockers"] == [] and w.save()["finals"][0]["total"] == "198.24"


def test_a_water_draft_over_the_last_day_stands_in_the_way(w, water):  # noqa: F811
    draft = w.draft(water["id"], {"from": "2026-09-01", "to": "2026-09-16"}, base=WATER)
    blocked = w.preview()["blockers"]
    assert said(blocked) == [("draft_after", draft["id"], "2026-09-01", "2026-09-16")] and blocked[0]["medium"] == "water"


# ================================================================ when a bill is issued

def passed(w, medium: str, account: str, first: str | None, last: str | None) -> None:  # noqa: F811
    """The days of the account's customer, as a turnover writes them: whatever was drafted before is still there."""
    from smplwise.services import account_span as sp

    with w.db.connection() as conn:
        sp.write(conn, medium, account, sp.Span(*(dt.date.fromisoformat(d) if d else None for d in (first, last))))


def of(w, water: dict, medium: str) -> tuple[str, str]:  # noqa: F811
    return (WATER, water["id"]) if medium == "water" else (ENERGY, w.acc["id"])


@pytest.mark.parametrize("medium", ["energy", "water"])
@pytest.mark.parametrize("what", ["regular", "correction", "correction of a cancelled one"])
@pytest.mark.parametrize("first, last", [(None, "2026-09-08"), ("2026-09-02", None)])
def test_a_draft_over_days_of_the_other_customer_is_never_issued(w, water, medium, what, first, last):  # noqa: F811
    base, account = of(w, water, medium)
    draft = w.draft(account, {"from": "2026-09-01", "to": "2026-09-10"}, base=base)
    if what != "regular":
        bill = w.issue(draft, base=base)
        draft = correction(w, bill, base=base)
        if what != "correction":
            void(w, bill, base=base)
    passed(w, medium, account, first, last)
    r = refused_issue(w, draft, base=base)
    assert (r["code"], r["details"]["first_day"], r["details"]["last_day"]) == ("account_passed_on", first, last)
    assert [x for x in (NEW, "336.00", "198.24") if x in str(r)] == [], "nothing of anybody else"


@pytest.mark.parametrize("medium", ["energy", "water"])
def test_the_refusal_comes_before_a_new_total(w, water, medium):  # noqa: F811
    """The data changed since the draft was shown: the answer is still that it cannot be issued, and not to look at the new total first."""
    base, account = of(w, water, medium)
    draft = w.draft(account, {"from": "2026-09-01", "to": "2026-09-10"}, base=base)
    passed(w, medium, account, None, "2026-09-08")
    with w.db.connection() as conn:
        conn.execute(f"UPDATE {medium}_bills SET total = '1.00' WHERE id = ?", (draft["id"],))
    assert refused_issue(w, draft, base=base)["code"] == "account_passed_on"
    before = w.dump()
    r = w.ask("POST", f"{base}/bills/{draft['id']}/recalculate", {"row_version": draft["row_version"]}, expect=409)
    assert r["code"] == "account_passed_on" and w.dump() == before


@pytest.mark.parametrize("medium", ["energy", "water"])
@pytest.mark.parametrize("cancelled", [False, True])
def test_a_lawful_correction_goes_on_after_the_turnover(w, water, medium, cancelled):  # noqa: F811
    """All of its days are the leaving customer's: it takes the place of the bill, or of the one that was cancelled."""
    base, account = of(w, water, medium)
    bill = w.issue(w.draft(account, {"from": "2026-09-01", "to": "2026-09-10"}, base=base), base=base)
    w.save(accept=True)
    fix = correction(w, bill, base=base)
    if cancelled:
        void(w, bill, base=base)
    done = w.issue(fix, base=base)
    assert (done["state"], done["number"]) == ("issued", f"{bill['number']}-2")
    assert w.ask("GET", f"{base}/bills/{bill['id']}")["state"] == "void"


def test_the_last_bill_and_the_first_one_are_issued(w):  # noqa: F811
    """The day itself: the last bill ends on it, and the first one of the next customer begins after it."""
    final = w.save()["finals"][0]["bill_id"]
    assert w.issue(w.ask("GET", f"{ENERGY}/bills/{final}"))["state"] == "issued"
    first = w.draft(w.accounts(w.next_card())[0]["id"], {"from": "2026-09-15", "to": "2026-09-16"})
    assert w.issue(first)["state"] == "issued"


# ================================================================ days nobody bills

def test_a_correction_whose_bill_was_cancelled_waits_for_a_person(w):  # noqa: F811
    """Its days are on no other bill, so it is said before the save, and it is not cleaned away afterwards."""
    from smplwise.services import energy_billing as eb

    fix = correction(w, w.august)
    void(w, w.august)
    p = w.preview()
    assert p["blockers"] == [] and said(p["missing"]) == [("draft_waits", fix["id"], "2026-08-01", "2026-08-31")]
    w.save(accept=True)
    eb.retention(w.db, None, now=dt.datetime(2027, 1, 25, 9, tzinfo=dt.timezone.utc))
    kept = w.ask("GET", f"{ENERGY}/bills/{fix['id']}")
    assert kept["state"] == "draft" and w.issue(kept)["state"] == "issued"


def test_a_draft_over_days_of_an_issued_bill_waits_for_nobody(w):  # noqa: F811
    """It cannot be issued. August was billed again beside a correction of the cancelled bill, and the days after a short bill of September
    were on a longer draft only: they go into the final bill."""
    from smplwise.services import energy_billing as eb

    old = correction(w, w.august)
    void(w, w.august)
    for days in ({"from": "2026-08-01", "to": "2026-08-20"}, {"from": "2026-08-21", "to": "2026-08-31"}):
        w.issue(w.draft(w.acc["id"], days))
    long, short = (w.draft(w.acc["id"], {"from": "2026-09-01", "to": to}) for to in ("2026-09-12", "2026-09-05"))
    w.issue(short)
    p = w.preview()
    assert p["ready"] is True and p["accounts"][0]["final"]["period"] == {"from": "2026-09-06", "to": "2026-09-14", "days": 9}
    w.save()
    for draft in (old, long):
        assert refused_issue(w, draft)["code"] == "period_overlap"
    eb.retention(w.db, None, now=dt.datetime(2027, 1, 25, 9, tzinfo=dt.timezone.utc))
    assert {old["id"], long["id"]} & {b["id"] for b in w.bills(w.old)} == set(), "cleaned away: their days are billed"


def test_days_between_two_bills_that_no_bill_covers_are_said(w):  # noqa: F811
    """August was cancelled and the beginning of September was billed: the final bill begins after the last one, so August would be lost."""
    void(w, w.august)
    w.issue(w.draft(w.acc["id"], {"from": "2026-09-01", "to": "2026-09-05"}))
    w.issue(w.draft(w.acc["id"], {"from": "2026-09-08", "to": "2026-09-10"}))
    p = w.preview()
    assert p["blockers"] == [] and p["accounts"][0]["final"]["period"]["from"] == "2026-09-11"
    assert said(p["missing"]) == [("unbilled_before", None, "2026-08-01", "2026-08-31"), ("unbilled_before", None, "2026-09-06", "2026-09-07")]
    assert all(x in p["missing"][0]["text"] for x in ("חשמל 5", "01.08.2026", "31.08.2026"))
    assert w.save(expect=409)["code"] == "turnover_missing"
    w.save(accept=True)
    assert w.issue(w.draft(w.acc["id"], AUGUST))["state"] == "issued", "a bill of their own, also after the turnover"


def test_a_late_correction_of_an_early_month_covers_its_days(w):  # noqa: F811
    """The correction of August is the last one that was made, after a bill of September: August is not said to be on no bill."""
    w.issue(w.draft(w.acc["id"], {"from": "2026-09-01", "to": "2026-09-05"}))
    fix = correction(w, w.august)
    void(w, w.august)
    p = w.preview()
    assert said(p["missing"]) == [("draft_waits", fix["id"], "2026-08-01", "2026-08-31")]
    assert p["accounts"][0]["final"]["period"]["from"] == "2026-09-06"
    w.issue(fix)
    assert w.preview()["ready"] is True


def test_the_days_on_no_bill_do_not_depend_on_the_order_of_the_bills():
    from itertools import permutations

    from smplwise.services import energy_periods as per
    from smplwise.services.customer_turnover import _holes

    day = dt.date.fromisoformat
    bills = [per.Period(day(a), day(b)) for a, b in (("2026-08-01", "2026-08-11"), ("2026-08-05", "2026-08-08"), ("2026-08-13", "2026-09-01"),
                                                               ("2026-09-01", "2026-09-06"))]
    for some in permutations(bills):
        assert [(str(p.start), str(p.end)) for p in _holes(some, day("2026-08-01"), day("2026-09-08"))] == [("2026-08-11", "2026-08-13"), ("2026-09-06", "2026-09-08")]


def test_days_that_the_final_bill_covers_are_not_said(w):  # noqa: F811
    void(w, w.august)
    p = w.preview()
    assert p["ready"] is True and p["accounts"][0]["final"]["period"]["from"] == "2026-08-01", codes(p["missing"])
