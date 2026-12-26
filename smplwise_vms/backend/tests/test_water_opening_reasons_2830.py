"""WATER-OPENING-READING-2830: a reading of a water meter that counts nothing says why, with the reasons electricity has, so the page can say that nothing
changed. Before the meter was added it is refused, and the refusal carries the reason too. Invented meters and readings only."""
from __future__ import annotations

import datetime as dt
import json

import pytest
from bill_ratio_story_2790 import E

from smplwise.db import Database, set_setting
from smplwise.services import energy_billing as eb
from smplwise.services import energy_store as st
from smplwise.services import water_meters as wm
from smplwise.services.energy_store import store_for
from test_energy_store import TZ, add_meter, local, ts
from test_meters_ratio_2790 import app as energy_app  # noqa: F401 - a fixture
from test_water_billing_s3 import account, bill, setup_billing
from test_water_opening_reading_2830 import ADDED, OPENS, WATER, _late, app, late, water  # noqa: F401 - `app` and `late` are fixtures

HOUR = dt.timedelta(hours=1)


def why(r) -> str:
    """The reason, wherever the answer has it: nothing is counted in any of these."""
    if r.status_code == 200:
        assert r.json()["effect"] == "record" and r.json()["use"] is None
        return r.json()["reason"]
    assert r.status_code == 422 and r.json()["details"]["fields"] == ["read_at"], r.text
    return r.json()["details"]["reason"]


def feed(settings, mid: str, *points: tuple[dt.datetime, float]) -> None:
    store = wm.store_for(settings)
    for at, m3 in points:
        store.apply([st.Sample(mid, ts(at), int(m3 * 1_000_000), 20000.0)], TZ)


def limit(settings, mid: str, lph: int) -> None:
    with Database(settings.db_path).connection() as conn:
        conn.execute("UPDATE water_meters SET max_flow_lph = ? WHERE id = ?", (lph, mid))


def reported(c, settings, ids, mid):
    return water(c, mid, ADDED + 2 * HOUR, 100.1)


def outside_counter(c, settings, ids, mid):
    return water(c, mid, OPENS, 101)


def implausible(c, settings, ids, mid):
    limit(settings, mid, 100)
    return water(c, mid, OPENS, 0)


def billed(c, settings, ids, mid):
    b = bill(c, account(c, ids, "Late", {"m": mid})["id"])
    r = c.post(f"{WATER}/bills/{b['id']}/issue", json={"row_version": b["row_version"], "client_request_id": "issue-late"})
    assert r.status_code == 200, r.text
    return water(c, mid, OPENS, 83)


def already_measured(c, settings, ids, mid):
    wm.store_for(settings).prune(raw_before=ts(local(2026, 9, 25)), intervals_before=0, daily_before=dt.date(2000, 1, 1))
    return water(c, mid, ADDED + dt.timedelta(days=3), 103)


def counter_events(c, settings, ids, mid):
    feed(settings, mid, (local(2026, 10, 3), 120), (local(2026, 10, 5), 0.05))  # a gap that ends with a reset
    return water(c, mid, local(2026, 10, 4), 120.5)


@pytest.mark.parametrize("case", [reported, outside_counter, implausible, billed, already_measured, counter_events], ids=lambda f: f.__name__)
def test_a_reading_that_counts_nothing_says_why(late, case):  # noqa: F811
    c, settings, ids, mid = late
    assert why(case(c, settings, ids, mid)) == case.__name__


def test_a_meter_that_never_reported(app):  # noqa: F811
    c, settings = app
    setup_billing(c, settings)
    mid = _late(c, settings)
    assert why(water(c, mid, OPENS, 83)) == "no_counter_data"
    assert why(water(c, mid, ADDED + 2 * HOUR, 83)) == "no_counter_data"


def test_a_reading_that_is_only_recorded_does_not_change_the_draft(late):  # noqa: F811
    """What the form says of it: the consumption and the bills did not change. And one that counts does change them."""
    c, settings, ids, mid = late
    draft = bill(c, account(c, ids, "Late", {"m": mid})["id"])
    r = water(c, mid, ADDED + 2 * HOUR, 90, dry=False)
    assert r.status_code == 200 and r.json()["effect"] == "record" and r.json()["reason"] == "reported"
    again = c.post(f"{WATER}/bills/{draft['id']}/recalculate", json={"row_version": draft["row_version"]}).json()
    assert (again["m3"], again["total"]) == (draft["m3"], draft["total"])
    assert water(c, mid, OPENS, 83, dry=False).json()["effect"] == "allocation"
    more = c.post(f"{WATER}/bills/{draft['id']}/recalculate", json={"row_version": again["row_version"]}).json()
    assert float(more["m3"]) == pytest.approx(float(draft["m3"]) + 17)


# ---------------------------------------------------------------- the setting (the owner, 2026-12-26): whether the page says why; electricity and water share it

SETTINGS = f"{E}/billing-settings"


def explained(r) -> bool:
    return r.json()["explain"] if r.status_code == 200 else r.json()["details"]["explain"]


def test_why_is_said_until_somebody_turns_it_off(late):  # noqa: F811
    c, settings, _ids, mid = late
    refused, recorded = (OPENS, 101), (ADDED + 2 * HOUR, 100.1)
    assert c.get(SETTINGS).json()["explain_unused_reading"] is True
    assert [explained(water(c, mid, *x)) for x in (refused, recorded)] == [True, True]
    assert c.put(SETTINGS, json={"explain_unused_reading": False}).json()["explain_unused_reading"] is False
    assert [explained(water(c, mid, *x)) for x in (refused, recorded)] == [False, False]
    assert why(water(c, mid, *refused)) == "outside_counter", "the reason is still in the answer"
    assert c.put(SETTINGS, json={"explain_unused_reading": True}).status_code == 200
    assert explained(water(c, mid, *refused)) is True


@pytest.mark.parametrize("stored", [None, "no", 0])
def test_a_value_that_is_no_answer_leaves_it_on(late, stored):  # noqa: F811
    _c, settings, _ids, _mid = late
    with Database(settings.db_path).connection() as conn:
        set_setting(conn, eb.SETTINGS_KEY, json.dumps({"explain_unused_reading": stored}))
        assert eb.read_settings(conn)["explain_unused_reading"] is True


@pytest.mark.parametrize("wrong", ["yes", 1])
def test_only_yes_or_no_is_taken(late, wrong):  # noqa: F811
    assert late[0].put(SETTINGS, json={"explain_unused_reading": wrong}).status_code == 422


def test_the_answer_of_electricity_has_it_too(energy_app):  # noqa: F811
    c, db, settings = energy_app
    mid = add_meter(db, "shop")
    store_for(settings).apply([st.Sample(mid, ts(local(2026, 10, 2)), 1_000_000, 100.0)], TZ)
    for on in (True, False):
        assert c.put(SETTINGS, json={"explain_unused_reading": on}).status_code == 200
        for dry in (True, False):
            at = local(2026, 10, 2) - dt.timedelta(minutes=5 + on + 2 * dry)
            r = c.post(f"{E}/meters/{mid}/manual-readings", json={"read_at": at.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), "value": "999", "unit": "kWh", "dry_run": dry})
            assert r.status_code == 200 and (r.json()["reading"]["effect"], r.json()["explain"]) == ("record", on), r.text
