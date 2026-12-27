"""UNBILLED-CHANGE-2820: the hours of a meter that nobody pays for, and what a correction really does to the bill that has them missing.

The message said what the meter counted, and that a correction would add it. A formula may subtract the meter, multiply it, or have two that cancel out, so
`change` is what the correction itself comes to. Every number is counted by hand."""
from __future__ import annotations

import datetime as dt
import uuid
from decimal import Decimal

import pytest
from bill_ratio_story_2790 import account as energy_account
from test_bill_hours_2800 import DAY as TURNOVER_DAY
from test_bill_hours_2800 import World
from test_bill_removed_and_back_2800 import TZ, Energy, energy_app, water_app, world  # noqa: F401 - fixtures
from test_energy_store import add_meter, env, feed, local, provider  # noqa: F401 - the fixture
from test_ratio_same_day_2810 import E, ok
from test_turnover_ratio_same_day_2810 import last_bill
from test_unbilled_quarter_2810 import SILENT, _told
from test_water_billing_s3 import account as water_account

from smplwise.services import account_span, bill_unbilled
from smplwise.services import energy_billing as eb
from smplwise.services import energy_store as st
from smplwise.services import water_billing as wb

UTC = dt.timezone.utc
HOUR = dt.timedelta(hours=1)
QUIET, OUT = 228, 230  # hours of October: the 10th at 12:00, and the turnover at 14:00


# ---------------------------------------------------------------- the main meter less a meter of a unit, electricity and water

@pytest.fixture
def rest(world, monkeypatch):  # noqa: F811
    """`world` with a second meter, the main one. Two accounts of the main meter less the meter of the unit: who left on October 10th at 14:00, who entered then."""
    now = dt.datetime(2026, 11, 10, tzinfo=UTC)
    for module in (eb, wb):
        monkeypatch.setattr(module, "now_utc", lambda: now)
    wb.set_now(now.timestamp())  # the fixture resets it
    kind = "energy" if isinstance(world, Energy) else "water"
    if kind == "energy":
        world.main, world.main_base = add_meter(world.db, "whole"), 5_000_000_000
        world.out, world.new = (energy_account(world.c, n, "[whole] - [feeder]", world.tariff) for n in ("out", "in"))
    else:
        world.main, world.main_base = world.ids["main"], 1_000_000 + 720 * 80_000
        ast = {"op": "-", "args": [{"m": world.main}, {"m": world.mid}]}
        world.out, world.new = (water_account(world.c, world.ids, n, ast)["id"] for n in ("out", "in"))
    day, at = dt.date(2026, 10, 10), dt.datetime.fromtimestamp(world.start + OUT * 3600, UTC)
    with world.db.connection() as conn:
        account_span.write(conn, kind, world.out, account_span.Span(None, day, None, at))
        account_span.write(conn, kind, world.new, account_span.Span(day, None, at, None))
    return world


def show(w, meter: str, hour: int, used: int, times: int = 100) -> None:
    base = w.main_base if meter == w.main else w.base
    w.store.apply([st.Sample(meter, w.start + hour * 3600, base + used * w.hour, times * w.limit)], TZ)


@pytest.mark.parametrize("silent, rate, billed, fixed, told", [
    # the main meter 460 by 14:00, the unit 228 on the bill and 230 in the end: 232, and 230
    ("unit", 2, 232, 230, {"unit": 2}),
    # 456 less 228 on the bill. One hour of use an hour in both from then on: 458 less 230, and the bill stays as it is
    ("both", 1, 228, 228, {"main": 2, "unit": 2}),
    # the same, with two an hour in the main meter: 460 less 230
    ("both", 2, 228, 230, {"main": 4, "unit": 2}),
    # 456 less 230 on the bill, and 460 less 230
    ("main", 2, 226, 230, {"main": 4}),
], ids=["the meter that is taken off", "both, and they cancel out", "both, and one had more", "the meter that is added"])
def test_the_change_is_that_of_the_correction(rest, silent, rate, billed, fixed, told):
    """The unit uses 1 an hour (10 kWh, or 50 L) and the whole 2, until noon; `silent` do not report from noon until after the bill was issued."""
    used = {rest.main: lambda h: 2 * h if h <= QUIET else 2 * QUIET + rate * (h - QUIET), rest.mid: lambda h: h}
    name = {rest.main: "main", rest.mid: "unit"}
    for meter, of in used.items():
        for h in range(0 if rest.q == "m3" else -1, (QUIET if silent in ("both", name[meter]) else OUT) + 1):
            show(rest, meter, h, of(h))
    last = rest.issue(rest.draft({"from": "2026-10-01", "to": "2026-10-10"}, rest.out))
    assert last[rest.q] == rest.text(billed)
    for meter, of in used.items():
        for h in range(QUIET + 1, OUT + 120):
            show(rest, meter, h, of(h))
    first = rest.draft({"from": "2026-10-10", "to": "2026-10-14"}, rest.new)
    said = rest.said(first)["unbilled_hours"]
    again = rest.correct(last)
    assert {h["correction_id"] for h in said} == {None} and {h["correction_id"] for h in rest.said(first)["unbilled_hours"]} == {again["id"]}, "the draft that is there"
    assert again[rest.q] == rest.text(fixed)
    assert {name[h["meter"]["id"]]: h["amount"] for h in said} == {k: rest.text(v) for k, v in told.items()}, "what each meter counted itself"
    assert {h["change"] for h in said} == {rest.text(fixed - billed)} == {str(Decimal(again[rest.q]) - Decimal(last[rest.q]))}


def test_a_false_jump_that_this_draft_took_off_is_not_in_the_change(rest):
    """The unit is quiet from noon and comes back 25 hours later with 25 hours of use and 400 false ones. Two of the 25 are of who left: 34 with their part of the
    jump, so 1380 less 262 and 34 off the bill. The main meter uses 6 an hour.

    Without the 400: the jump is believed only when the next reading comes, an hour later. After a day of silence that hour belongs to it too (meter_pace), so it has
    426, and the 400 leave all of them evenly: 34 * 400 / 426 of these two hours, and 2.08 stay. All of the 400 are off the two bills together."""
    back = QUIET + 25
    left = 34 - Decimal(34 * 400) / 426
    for h in range(0 if rest.q == "m3" else -1, OUT + 120):
        show(rest, rest.main, h, 6 * h)
        if h <= QUIET:
            show(rest, rest.mid, h, h)
    last = rest.issue(rest.draft({"from": "2026-10-01", "to": "2026-10-10"}, rest.out))
    for h in range(back, OUT + 120):
        show(rest, rest.mid, h, h + 400, 1)
    first = rest.draft({"from": "2026-10-10", "to": "2026-10-14"}, rest.new)
    hours = lambda: [(h["amount"], h["change"]) for h in rest.said(first)["unbilled_hours"]]  # noqa: E731
    assert (last[rest.q], hours()) == (rest.text(1152), [(rest.text(34), rest.text(-34))])
    rest.ok(rest.off(first, 400))
    assert hours() == [(rest.text(left), rest.text(-left))]
    again = rest.correct(last)
    assert again[rest.q] == rest.text(1118)
    assert rest.ok(rest.off(again, 400))[rest.q] == rest.text(1152 - left)


def test_a_quiet_meter_that_is_taken_off_is_told_as_one(rest):
    """Before the last bill is issued nobody knows how much, but which way it is wrong is known: the bill is too high, not too low."""
    for h in range(0 if rest.q == "m3" else -1, OUT + 1):
        show(rest, rest.main, h, 2 * h)
        if h <= QUIET:
            show(rest, rest.mid, h, h)
    [told] = rest.said(rest.draft({"from": "2026-10-01", "to": "2026-10-10"}, rest.out))["unbilled_hours"]
    assert (told["meter"]["id"], told["amount"], told["bill"], told["change"], told["subtracted"]) == (rest.mid, None, None, None, True)


def test_a_correction_that_fails_does_not_stop_the_bill_that_is_issued(rest, monkeypatch, caplog):
    """The last bill of who left cannot be worked out again. The hours are told without the change, and who entered gets the bill."""
    for h in range(0 if rest.q == "m3" else -1, OUT + 1):
        show(rest, rest.main, h, 2 * h)
        if h <= QUIET:
            show(rest, rest.mid, h, h)
    rest.issue(rest.draft({"from": "2026-10-01", "to": "2026-10-10"}, rest.out))
    for h in range(QUIET + 1, OUT + 120):
        show(rest, rest.main, h, 2 * h)
        show(rest, rest.mid, h, h)
    first = rest.draft({"from": "2026-10-10", "to": "2026-10-14"}, rest.new)
    module = wb if rest.q == "m3" else eb
    real = module.compute

    def broken(*a, replaces=None, **k):
        if replaces is not None:
            raise ValueError("no such day")
        return real(*a, replaces=replaces, **k)

    monkeypatch.setattr(module, "compute", broken)
    [told] = rest.said(first)["unbilled_hours"]
    assert (told["amount"], told["change"]) == (rest.text(2), None)
    assert rest.issue(first)["state"] == "issued"
    assert "could not be worked out" in caplog.text


# ---------------------------------------------------------------- a real virtual meter, whose formula an account took

def _account_of(w: World, name: str, formula: dict) -> str:
    """An account that took the formula of a virtual meter, as the formula editor does it."""
    made = ok(w.c.post(f"{E}/virtual-meters", json={"name": f"virtual {name}", **formula}), 201)
    assert made["formula"]["refused"] is None
    aid = energy_account(w.c, name, "[מונה]", w.tariff["id"])
    ok(w.c.patch(f"{E}/accounts/{aid}", json={"formula": {"ast": made["formula"]["ast"]}, "base_revision": ok(w.c.get(f"{E}/accounts/{aid}"))["revision"]}))
    return aid


def _approved(w: World, b: dict, silent: bool) -> dict:
    """The bill, issued. The meter said nothing in its last hours: when it is taken off, a person approves that first (BILL-SUBTRACTED-SILENT-2820), and otherwise nothing is asked."""
    asked = ok(w.c.get(f"{E}/bills/{b['id']}/before-issue"))
    assert (asked["billed"], [(r["meter"]["id"], r["kind"]) for r in asked["readings"]]) == ([], [(w.mid, "subtracted_silent")] if silent else [])
    seen = {"seen": asked["revision"], "reason": "the hours are looked at below"} if silent else {}
    return ok(w.c.post(f"{E}/bills/{b['id']}/issue", json={"row_version": b["row_version"], "client_request_id": uuid.uuid4().hex, **seen}))


def _virtual_story(env, formula, quarter_wh: int = 500) -> tuple[World, dict, dict, str]:  # noqa: F811
    """`מונה` counts 1 kWh an hour: 350.083 by 14:05 of the 15th, its last reading, and 362.750 by the turnover at 18:15, which is known afterwards. The main
    meter counts `quarter_wh` in every quarter hour and is never quiet: 708.500 by 18:15 with 500."""
    at = local(2026, 9, 15, 18, 15)
    w = World(env, until=local(2026, 9, 15, 14))
    main = add_meter(w.db, "whole")
    feed(w.store, main, [(local(2026, 8, 31) + dt.timedelta(minutes=15 * n), quarter_wh * n) for n in range(15 * 96 + 74)])
    feed(w.store, w.mid, [(SILENT, 374_250)])
    out, new = (_account_of(w, n, formula(main, w.mid)) for n in ("out", "in"))
    with w.db.connection() as conn:
        account_span.write(conn, "energy", out, account_span.Span(None, TURNOVER_DAY, None, at.astimezone(UTC)))
        account_span.write(conn, "energy", new, account_span.Span(TURNOVER_DAY, None, at.astimezone(UTC), None))
    last = _approved(w, last_bill(w, out), "subtract" in formula(main, w.mid))
    feed(w.store, main, [(at + HOUR * h, quarter_wh * (15 * 96 + 73 + 4 * h)) for h in range(1, 380)])
    feed(w.store, w.mid, [(at + HOUR * h, 386_750 + 1_000 * h) for h in range(380)])
    return w, last, last_bill(w, new, "2026-09-15", "2026-09-30"), new


@pytest.mark.parametrize("formula, billed, fixed, change", [
    (lambda main, unit: {"add": [main], "subtract": [unit]}, "358.42", "345.75", "-12.67"),  # 708.5 - 350.083, and 708.5 - 362.75
    (lambda main, unit: {"add": [main, unit]}, "1058.58", "1071.25", "12.67"),
    (lambda main, unit: {"formula": {"text": "[מונה] * 50%"}}, "175.04", "181.38", "6.34"),  # 175.0417, and 181.375
], ids=["the main meter less a unit", "a sum", "half of a meter"])
def test_an_account_that_took_the_formula_of_a_virtual_meter(env, formula, billed, fixed, change):  # noqa: F811
    w, last, first, _new = _virtual_story(env, formula)
    [told] = _told(w, first)
    again = ok(w.c.post(f"{E}/bills/{last['id']}/correct", json={"client_request_id": uuid.uuid4().hex}), 201)
    assert (last["kwh"], again["kwh"]) == (billed, fixed)
    assert (told["meter"]["name"], told["amount"], told["change"]) == ("מונה", "12.67", change)


def test_a_correction_that_would_be_below_zero_is_not_foretold(env):  # noqa: F811
    """The other meter counts 1 kWh an hour as well: 354.250 less 350.083 is on the bill, and 354.250 less 362.750 is no bill. The correction refuses that."""
    w, last, first, _new = _virtual_story(env, lambda main, unit: {"add": [main], "subtract": [unit]}, 250)
    assert last["kwh"] == "4.17"
    [told] = _told(w, first)
    assert (told["amount"], told["change"]) == ("12.67", None)
    r = w.c.post(f"{E}/bills/{last['id']}/correct", json={"client_request_id": uuid.uuid4().hex})
    assert (r.status_code, r.json()["code"]) == (422, "formula_negative")


def test_who_may_not_read_the_other_bill_is_not_told_how_it_changes(env):  # noqa: F811
    w, _last, first, new = _virtual_story(env, lambda main, unit: {"add": [main], "subtract": [unit]})
    p, cm = provider(w.db, w.settings, local(2026, 10, 2))
    asked = []
    try:
        with w.db.connection(mode="read") as conn:
            bill = conn.execute("SELECT * FROM energy_bills WHERE id = ?", (first["id"],)).fetchone()
            [told] = bill_unbilled.read(eb.KIND, conn, p, bill, first["snapshot"], named=frozenset([new]), compute=lambda *a: asked.append(a))
    finally:
        cm.__exit__(None, None, None)
    assert (told["amount"], told["bill"], told["change"], asked) == ("12.67", {"id": "other", "number": ""}, None, [])
