"""BILL-ASK-ONCE-2820: what a meter did in the quarter hour where a bill stopped is asked in one bill, the one that has that moment. A reading that is still held is in
no bill, and is always asked.

The meter uses 1 hour of use an hour (10 kWh, or 50 L). The first bill has the hours 0 to 240. Its meter reads each hour, at 239:32 and at 239:35, and then nothing
until the bill is issued. So the bill stops at 239:30, where the quarter hour of the last reading begins, and 239:32 belongs to the next one."""
from __future__ import annotations

import datetime as dt
import json

import pytest
from test_bill_removed_and_back_2800 import SECOND, TZ, World, energy_app, water_app, world  # noqa: F401 - fixtures

from smplwise.services import energy_store as st

STEP, LAST = 239 + 32 / 60, 239 + 35 / 60
UP = 1000


class Meter:
    """1 an hour, and from 239:32 other numbers: 1000 hours of use higher (more than any meter measures, so not counted), begun again at 6 minutes of use, or
    half of the number it had when it was new."""

    def __init__(self, world: World, kind: str) -> None:  # noqa: F811
        self.world, self.kind = world, kind
        self.at(*range(world.at + 1, 240))

    def number(self, h: float) -> int:
        w = self.world
        own = w.base + round(h * w.hour)
        if h < STEP:
            return own
        return {"uncounted": own + UP * w.hour, "reset": round((h - STEP + 0.1) * w.hour), "level_down": own - w.base // 2}[self.kind]

    def at(self, *hours: float) -> None:
        w = self.world
        for h in hours:
            w.store.apply([st.Sample(w.mid, w.start + round(h * 3600), w.raw(self.number(h)), w.limit)], TZ)

    def amount(self) -> str:
        """Not counted: 1000 hours and the 32 minutes since the reading before. Counted since it began again: 6 minutes. Lower by half, less those 32 minutes."""
        w = self.world
        return w.text({"uncounted": UP + 32 / 60, "reset": 0.1, "level_down": w.base // 2 / w.hour - 32 / 60}[self.kind])


KINDS = pytest.mark.parametrize("kind", ["uncounted", "reset", "level_down"])


@KINDS
def test_it_is_asked_in_the_bill_that_has_it(world, kind):  # noqa: F811
    meter = Meter(world, kind)
    meter.at(STEP, LAST)
    first = world.draft()
    assert first["snapshot"]["meters"][0]["end"]["at"] == "2026-10-10T20:30:00Z"
    assert (world.asked(first), world.asked(first, "small"), first["waits_for"]) == ([], [], None)
    world.issue(first)
    meter.at(*range(240, 505))
    second = world.draft(SECOND)
    assert world.asked(second) == [(kind, meter.amount(), None)]
    assert second["waits_for"] == "meter_reading"


@KINDS
def test_a_bill_that_has_it_leaves_nothing_to_ask(world, kind):  # noqa: F811
    """A bill of an earlier version is sealed with its end at 239:35, in the middle of the quarter hour, and was asked about 239:32. The next one begins at 239:35."""
    meter = Meter(world, kind)
    meter.at(STEP, LAST)
    first = world.issue(world.draft())
    table = "energy_bills" if world.q == "kwh" else "water_bills"
    with world.db.connection() as conn:
        sealed = json.loads(conn.execute(f"SELECT snapshot_json FROM {table} WHERE id = ?", (first["id"],)).fetchone()[0])
        sealed["meters"][0]["end"]["at"] = dt.datetime.fromtimestamp(world.start + 239 * 3600 + 2100, dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        conn.execute(f"UPDATE {table} SET snapshot_json = ? WHERE id = ?", (json.dumps(sealed, ensure_ascii=False), first["id"]))
    meter.at(*range(240, 505))
    assert world.asked(world.draft(SECOND)) == []


@KINDS
def test_a_reading_that_is_held_is_asked_in_the_first_bill_and_what_it_was_in_the_next(world, kind):  # noqa: F811
    meter = Meter(world, kind)
    meter.at(STEP)
    first = world.draft()
    assert [k for k, _n, _t in world.asked(first)] == ["held"] and first["waits_for"] == "meter_reading"
    world.issue(first)
    meter.at(LAST, *range(240, 505))
    assert world.asked(world.draft(SECOND)) == [(kind, meter.amount(), None)]


@KINDS
def test_a_draft_that_nobody_computed_again_goes_on_asking(world, kind):  # noqa: F811
    """The draft stopped before the reading that was held. That one is settled now, and the meter goes on: the draft has these hours as soon as it is computed again."""
    meter = Meter(world, kind)
    meter.at(STEP)
    first = world.draft()
    meter.at(LAST, *range(240, 505))
    line = [(kind, meter.amount(), None)]
    assert world.asked(first) == line
    first = world.again(first)
    assert (world.asked(first), first["waits_for"]) == (line, "meter_reading")
    world.issue(first)
    assert world.asked(world.draft(SECOND)) == []
