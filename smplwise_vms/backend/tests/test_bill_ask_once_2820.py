"""BILL-ASK-ONCE-2820, taken back in 2.82: what a meter did in the quarter hour where a bill stopped is asked in both bills that touch it, as in 2.81.0. Whatever waited for
a person there waits here, and that comes before "asked once". The second part is why: false numbers from which the meter came back after the end of the bill.

The meter uses 1 hour of use an hour (10 kWh, or 50 L). The first bill has the hours 0 to 240. Its meter reads each hour, at 239:32 and at 239:35, and then nothing
until the bill is issued. So the bill stops at 239:30, where the quarter hour of the last reading begins, and 239:32 belongs to the next one."""
from __future__ import annotations

import datetime as dt
import json
from types import SimpleNamespace

import pytest
from test_bill_removed_and_back_2800 import SECOND, TZ, World, energy_app, water_app, world  # noqa: F401 - fixtures
from test_bill_same_days_2800 import _notices
from test_bill_subtracted_silent_2820 import auto
from test_meter_replay_2820 import slowly

from smplwise.services import bill_readings, energy_store as st
from smplwise.services.energy_billing_provider import MeterEvent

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
def test_it_is_asked_in_both_bills(world, kind):  # noqa: F811
    meter = Meter(world, kind)
    meter.at(STEP, LAST)
    first = world.draft()
    assert first["snapshot"]["meters"][0]["end"]["at"] == "2026-10-10T20:30:00Z"
    assert (world.asked(first), first["waits_for"]) == ([(kind, meter.amount(), None)], "meter_reading")
    world.issue(first)
    meter.at(*range(240, 505))
    second = world.draft(SECOND)
    assert world.asked(second) == [(kind, meter.amount(), None)]
    assert second["waits_for"] == "meter_reading"


@KINDS
def test_a_bill_that_has_it_does_not_silence_the_next_one(world, kind):  # noqa: F811
    """A bill of an earlier version is sealed with its end at 239:35, in the middle of the quarter hour, and was asked about 239:32. The next one begins at 239:35, and is asked as well."""
    meter = Meter(world, kind)
    meter.at(STEP, LAST)
    first = world.issue(world.draft())
    table = "energy_bills" if world.q == "kwh" else "water_bills"
    with world.db.connection() as conn:
        sealed = json.loads(conn.execute(f"SELECT snapshot_json FROM {table} WHERE id = ?", (first["id"],)).fetchone()[0])
        sealed["meters"][0]["end"]["at"] = dt.datetime.fromtimestamp(world.start + 239 * 3600 + 2100, dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        conn.execute(f"UPDATE {table} SET snapshot_json = ? WHERE id = ?", (json.dumps(sealed, ensure_ascii=False), first["id"]))
    meter.at(*range(240, 505))
    assert world.asked(world.draft(SECOND)) == [(kind, meter.amount(), None)]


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


# ---------------------------------------------------------------- false numbers from which the meter came back after the end of the bill

class Again:
    """12 kWh or 60 L an hour. From the fourth day before `end` (an hour of the world) the old readings of two times without any are sent again, and the meter is back at its
    level 79 minutes after it: about 366 kWh, or 1.8 m3, are counted twice, and nearly all of it before `end`."""

    def __init__(self, world: World, end: int) -> None:  # noqa: F811
        self.world, load = world, {"kwh": 12_000, "m3": 60_000}[world.q]
        shows, live = slowly(load, 90)
        at, zero = end * 60 - 4 * 1440, shows(0)
        self.values = [(h * 60, world.base + h * load) for h in range(-24, at // 60)]
        self.values += [(at + m, None if shows(m) is None else world.base + at // 60 * load + shows(m) - zero) for m in range(live + 60)]
        self.fed = 0

    def until(self, minute: float) -> None:
        w = self.world
        few = [x for x in self.values[self.fed:] if x[0] <= minute]
        self.fed += len(few)
        for k in range(0, len(few), 60):
            w.store.apply([st.Sample(w.mid, w.start + 60 * m, None if v is None else w.raw(v), w.limit) for m, v in few[k:k + 60]], TZ)


def test_an_automatic_bill_that_ends_among_them_waits(world, monkeypatch):  # noqa: F811
    """October ends after 745 hours. The bill has too much, and nobody would have looked at it."""
    Again(world, 745).until(10**9)
    created, issued, failed, [bill] = auto(world, monkeypatch)
    assert (created, issued, failed, bill["state"], bill["waits_for"]) == (1, 0, 0, "draft", "meter_reading")
    assert "overcounted" in [r["kind"] for r in world.said(bill)["readings"]]
    assert len(_notices(world.db, "energy.bill_draft" if world.q == "kwh" else "water.bill_draft")) == 1


def test_a_meter_that_was_silent_at_the_end_and_came_back_from_them(world):  # noqa: F811
    """The draft was made at 239:35, among them, and has nothing from the last number that was sure. Once the meter is back at its level it is known, and the draft asks."""
    meter = Again(world, 240)
    meter.until(239 * 60 + 35)
    first = world.draft()
    assert first["snapshot"]["meters"][0]["reported_to_end"] is False
    meter.until(10**9)
    said = world.said(first)
    assert "overcounted" in [r["kind"] for r in said["readings"]] and said["reason_required"]


@pytest.mark.parametrize("quantity", ["kwh", "m3"])
def test_old_numbers_that_began_before_the_bill_are_asked(quantity):
    """The store tells of them at the moment in which the bill begins."""
    start, end = dt.datetime(2026, 12, 1, tzinfo=dt.timezone.utc), dt.datetime(2027, 1, 1, tzinfo=dt.timezone.utc)
    at = lambda t: {"kind": "measured", "at": bill_readings.iso(t)}  # noqa: E731
    provider = SimpleNamespace(steps=lambda _m, _a, _b: [MeterEvent(start, "old_numbers", None)])
    said = bill_readings.read(SimpleNamespace(quantity=quantity), provider, {
        "period": {"start_utc": bill_readings.iso(start), "end_utc": bill_readings.iso(end), "timezone": "Asia/Jerusalem"}, "totals": {quantity: "200.000"},
        "meters": [{"meter_id": "m", "name": "m", "coefficient": "1", f"consumption_{quantity}": "200.000", "start": at(start), "end": at(end)}]})
    assert [(r["kind"], r["amount"]) for r in said.odd] == [("old_numbers", None)]
