"""METER-QUERIES-2830: what the page of the meters, the control page (with the tree of all the meters) and the bills ask the databases about every
meter, and whether the reads this row proposes (tests/meter_queries_proposed.py) answer the same.

`SW_METERS=300 pytest -s` prints the measurement. Without it the building is small, and only the numbers are compared."""
from __future__ import annotations

import datetime as dt
import json
import os
from typing import Any

import pytest
from meter_control_world import CONTROL, ENERGY, NOON, World
from meter_queries_proposed import as_proposed
from meter_queries_world import TZ, accounts, building, questions, timed, ts
from test_meter_read_speed_2790 import asked
from test_meters_easy_connect_2780 import w  # noqa: F401 - `w` is the fixture

from smplwise.services import energy_billing as eb
from smplwise.services import energy_periods as per
from smplwise.services import energy_provider as ep
from smplwise.services import energy_store as st

MANY = int(os.environ.get("SW_METERS", "0"))
NOVEMBER = per.Period(dt.date(2026, 11, 1), dt.date(2026, 12, 1))
PAGES = {"control": CONTROL, "meters": f"{ENERGY}/meters", "retired too": f"{ENERGY}/meters?include_retired=true"}


@pytest.fixture()
def world(w, monkeypatch):  # noqa: F811
    out = World(w, monkeypatch)
    out.ids_ = building(out, MANY or 60)
    accounts(out, out.ids_)
    return out


def body(world: World, path: str) -> bytes:
    r = world.c.get(path)
    assert r.status_code == 200, r.text
    return r.content


def bills(world: World) -> dict[str, Any]:
    """The whole paper of November of every account, or why there is none; nothing is written."""
    out: dict[str, Any] = {}
    with world.db.connection(mode="read") as conn:
        for a in conn.execute("SELECT * FROM energy_accounts ORDER BY id").fetchall():
            try:
                got = eb.compute(conn, eb.get_provider(conn, world.settings), a, NOVEMBER, origin="auto", now=NOON)
                out[a["id"]] = (json.dumps(got.snapshot, sort_keys=True, default=str), got.kwh, got.total, got.end_caps, repr(got.readings))
            except eb.ApiError as e:
                out[a["id"]] = e.code
    return out


# ---------------------------------------------------------------- the same numbers

def test_the_pages_say_the_same_with_the_proposed_reads(world):
    for name, path in PAGES.items():
        before = body(world, path)
        with as_proposed():
            assert body(world, path) == before, name
    items = json.loads(body(world, PAGES["meters"]))["items"]
    assert sum(i["month_kwh"] is not None for i in items) > 40 and any(i["calibration"] for i in items) and any(i["month_kwh"] is None for i in items)


def test_every_bill_is_the_same_paper_with_the_proposed_reads(world):
    before = bills(world)
    with as_proposed():
        after = bills(world)
    assert after == before
    papers = [v for v in before.values() if isinstance(v, tuple)]
    assert len(papers) > 40, {k: v for k, v in before.items() if not isinstance(v, tuple)}
    codes = {n["code"] for p in papers for n in json.loads(p[0])["notes"]}
    assert {"meter_calibrated", "period_split"} <= codes, codes


def test_any_window_is_the_same_sum_for_every_meter(world):
    """Now, a second beside it, midnight, the first of a month, and the days the kinds of meters differ in."""
    store = st.store_for(world.settings)
    nows = [ts(NOON) + s for s in (-1, 0, 1)] + [ts(dt.datetime(2026, m, d, h, 7, tzinfo=TZ)) for m, d, h in ((11, 3, 0), (11, 5, 9), (11, 9, 13), (11, 12, 10), (12, 1, 0))]
    known = 0
    with world.db.connection(mode="read") as conn:
        everyone = [r[0] for r in conn.execute("SELECT id FROM energy_meters ORDER BY id").fetchall()]
        for now in nows:
            asks = [(m, *x) for m in everyone for x in asked(now)] + [("nobody", *asked(now)[0])]
            old = ep.EnergyProvider(conn, store, now=now).consumption_live_many(asks)
            states = ep.EnergyProvider(conn, store, now=now).statuses(everyone)
            with as_proposed():
                assert ep.EnergyProvider(conn, store, now=now).consumption_live_many(asks) == old, now
                assert ep.EnergyProvider(conn, store, now=now).statuses(everyone) == states, now
            known += sum(x is not None for x in old)
    assert known > 600


# ---------------------------------------------------------------- what it costs

@pytest.mark.skipif(not MANY, reason="a measurement: SW_METERS=300")
def test_measure(world, monkeypatch):
    def show(what: str, ask: Any, rounds: int, per_: int) -> None:
        ask()
        with questions(monkeypatch) as said:
            ask()
        wall, least, cpu = timed(ask, rounds)
        top = ", ".join(f"{k} {n}" for k, n in said.most_common(9))
        print(f"\nQUERIES {what}: {said.total()} statements ({said.total() / per_:.1f} each), wall {wall:.0f} ms (least {least:.0f}), CPU {cpu:.0f} ms\n    {top}", flush=True)

    many = len(world.ids_)
    for name, path in PAGES.items():
        if "retired" in name:
            continue
        show(f"{name}, {many} meters, today", lambda: body(world, path), 7, many)  # noqa: B023
        with as_proposed():
            show(f"{name}, {many} meters, proposed", lambda: body(world, path), 7, many)  # noqa: B023
    fifty = f"{ENERGY}/consumption?meter_ids={','.join(world.ids_[:50])}&from=2026-11-30T22:00:00Z&to=2026-12-22T12:45:00Z"  # the route takes 50 at most
    show("the month of 50 meters, today", lambda: body(world, fifty), 7, 50)
    show(f"{many} bills worked out, today", lambda: bills(world), 3, many)
    with as_proposed():
        show(f"{many} bills worked out, proposed", lambda: bills(world), 3, many)
    with questions(monkeypatch) as said:
        wall, _least, cpu = timed(lambda: print(eb.auto_generate(world.db, now=NOON, settings=world.settings)), 1)
    print(f"QUERIES the automatic pass, {many} accounts: {said.total()} statements, wall {wall:.0f} ms, CPU {cpu:.0f} ms\n    {said.most_common(14)}", flush=True)
