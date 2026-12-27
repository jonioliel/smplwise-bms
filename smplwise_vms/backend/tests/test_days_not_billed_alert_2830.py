"""DAYS-NOT-BILLED-ALERT-2830 (docs/changes/DAYS-NOT-BILLED-ALERT-2830.md): days that no bill will have by themselves are told to whoever keeps the bills,
once, in one notice for all the groups of meters. Electricity and water, on the world of test_bill_days_not_billed_2820. All data is made up."""
from __future__ import annotations

import datetime as dt
import json

import pytest
from test_bill_days_not_billed_2820 import HALF, clock, energy_app, group, office, run, water_app, world  # noqa: F401 - fixtures
from test_meter_gap_caught_up_2820 import feed

from smplwise.services import bills_not_made as nm
from smplwise.services import energy_notify
from smplwise.services import energy_periods as per
from smplwise.services import notify_policy as pol

MEASURED = 31 * 24 + 100  # hours from 1 October, to the first days of November: days of a meter that never reported are no days without a bill


@pytest.fixture(autouse=True)
def _a_new_day():
    energy_notify.days_reset()
    yield
    energy_notify.days_reset()


def notices(w) -> list:
    with w.db.connection(mode="read") as conn:
        return conn.execute("SELECT * FROM notifications WHERE source = ? ORDER BY first_at, id", ("energy.days_not_billed" if w.q == "kwh" else "water.days_not_billed",)).fetchall()


def test_the_rest_of_a_month_is_told_once_after_it_ended(world, clock):  # noqa: F811
    w = world
    group(w)
    feed(w, 1, MEASURED)
    clock(10, 16)
    w.draft(HALF)
    run(w, clock(10, 20))
    assert notices(w) == [], "the days are not over"
    run(w, clock(11, 2))
    [n] = notices(w)
    assert office(w)[0][1:3] == ("2026-10-16", "2026-10-31")
    assert n["title"] == ("חשמל: ימים בלי חשבון" if w.q == "kwh" else "מים: ימים בלי חשבון")
    assert n["body"] == "בקבוצת מונים אחת יש ימים בלי חשבון, והמערכת לא תפיק להם חשבון לבד. בדף החשבונות אפשר להכין חשבון, או לסמן שאין צורך."
    assert n["link"] == f"#/infra/{'electricity' if w.q == 'kwh' else 'water'}/bills"
    title, body = pol.render(n["source"], json.loads(n["params_json"]), "en")
    assert body.startswith("One meter group has days without a bill") and not any("א" <= ch <= "ת" for ch in title + body)
    for day in (3, 4):
        energy_notify.days_reset()  # the add-on was started again
        run(w, clock(11, day))
    assert len(notices(w)) == 1


def test_old_periods_are_one_notice(world, clock):  # noqa: F811
    """The group was made on 2 December and begins on 1 October: October and November will have no bill by themselves."""
    group(world, made="2026-12-02")
    feed(world, 1, 65 * 24)
    run(world, clock(12, 5))
    assert office(world)[0][3] == 2
    [n] = notices(world)
    assert [d[1:] for d in json.loads(n["origin_json"])["days"]] == [["2026-10-01", "2026-11-01"], ["2026-11-01", "2026-12-01"]]


def test_a_period_that_joined_is_told_too(world, clock):  # noqa: F811
    group(world, made="2026-11-05")
    feed(world, 1, 65 * 24)
    run(world, clock(11, 6))
    assert len(notices(world)) == 1, "October"
    clock(11, 16)
    world.draft({"from": "2026-11-01", "to": "2026-11-15"})
    run(world, clock(12, 2))
    said = [[d[1:] for d in json.loads(n["origin_json"])["days"]] for n in notices(world)]
    assert sorted(said) == [[["2026-10-01", "2026-11-01"]], [["2026-11-16", "2026-12-01"]]], "each once; both notices are written in the same second here"


def test_it_is_looked_for_once_a_day_from_the_morning(world, clock, monkeypatch):  # noqa: F811
    w, asked = world, []
    real = energy_notify.bills_not_made.days_left
    monkeypatch.setattr(energy_notify.bills_not_made, "days_left", lambda *a: asked.append(1) or real(*a))
    group(w)
    night = clock(11, 2).replace(hour=4)  # 06:00 in Israel
    run(w, night)
    assert asked == []
    for hour in (7, 8, 15):
        run(w, night.replace(hour=hour))
    assert asked == [1]
    run(w, clock(11, 3))
    assert asked == [1, 1]


@pytest.mark.parametrize("how", ["billed", "given up"])
def test_days_that_were_settled_are_not_told(world, clock, how):  # noqa: F811
    w = world
    group(w)
    feed(w, 1, MEASURED)
    clock(10, 16)
    w.draft(HALF)
    clock(11, 1)
    rest = {"from": "2026-10-16", "to": "2026-10-31"}
    if how == "billed":
        w.draft(rest)
    else:
        w.ok(w.c.post(f"{w.api}/accounts/{w.aid}/days-without-bill", json={**rest, "reason": "הדירה ריקה"}))
    run(w, clock(11, 2))
    assert notices(w) == []


def test_a_notice_that_nobody_could_get_is_told_when_somebody_can(world, clock, monkeypatch):  # noqa: F811
    w = world
    group(w)
    feed(w, 1, MEASURED)
    clock(10, 16)
    w.draft(HALF)
    emit = energy_notify.notify.emit
    monkeypatch.setattr(energy_notify.notify, "emit", lambda *a, **k: None)
    run(w, clock(11, 2))
    monkeypatch.setattr(energy_notify.notify, "emit", emit)
    run(w, clock(11, 3))
    assert len(notices(w)) == 1


def test_a_fault_costs_no_bill_and_is_tried_again(world, clock, monkeypatch):  # noqa: F811
    w = world
    group(w)
    feed(w, 1, MEASURED)
    clock(10, 16)
    w.draft(HALF)
    real = energy_notify.bills_not_made.days_left

    def broken(*_a):
        raise RuntimeError("made up")

    monkeypatch.setattr(energy_notify.bills_not_made, "days_left", broken)
    run(w, clock(11, 2))
    monkeypatch.setattr(energy_notify.bills_not_made, "days_left", real)
    run(w, clock(11, 2))
    assert len(notices(w)) == 1


def test_what_was_told_is_told_again_only_when_it_grew():
    """Days that were told and got smaller are the same days; days beside them are new."""
    def p(a, b):
        return per.Period(*(dt.date(2026, 10, d) for d in (a, b)))

    told = {"a": [p(10, 20)]}
    assert nm.untold({"a": [p(12, 20)]}, told) == {}
    assert nm.untold({"a": [p(10, 25)]}, told) == {"a": [p(10, 25)]}
    assert nm.untold({"b": [p(10, 20)]}, told) == {"b": [p(10, 20)]}
