"""METER-REPLAY-2820: while a water meter sends numbers that are probably old, nothing is counted and no leak can be looked for. An alert says so at once, and the
screen says until when.

Invented meters only. A reading each five minutes, and cut off from 08:00 to 23:55, 955 minutes, when nothing else is said."""
from __future__ import annotations

import datetime as dt
import json
from collections.abc import Callable

import pytest
from test_water_alerts_s2 import API, TZ, age, app, create, local, notes, rows, run  # noqa: F401 - the fixture

from smplwise.services import energy_store as st
from smplwise.services import water_meters as wm
from smplwise.services import water_runtime as wr
from smplwise.services.notify_policy_en import PARAM_VALUES_EN

BASE, LIMIT = 900_000_000, 20_000.0
MORNING, CUT, BACK = local(5, 6), local(5, 8), local(5, 23, 55)
FELL = local(6, 0, 5)


def used(lph: float) -> Callable[[int], int]:
    """What a meter shows that uses this much, and is read each five minutes."""
    return lambda at: BASE + int((at - MORNING) // 300 * 300 * lph * 1000 / 3600)


class Meter:
    def __init__(self, app) -> None:  # noqa: F811
        self.c, self.settings = app
        self.id = create(self.c, "sensor.water_a", max_flow_lph=LIMIT)
        age(self.settings, self.id)
        self.store = wm.store_for(self.settings)

    def shows(self, first: int, last: int, value: Callable[[int], int], every: int = 300) -> None:
        for at in range(first, last, every):
            self.store.apply([st.Sample(self.id, at, value(at), LIMIT)], TZ)

    def was_cut_off(self, live: Callable[[int], int]) -> None:
        self.shows(MORNING, CUT + 1, live)
        self.shows(BACK, FELL, live)
        run(self.settings, local(6, 0, 4))

    def event(self, at: int) -> dict:
        run(self.settings, at)
        [ev] = rows(self.settings, self.id, "offline")
        return {**ev, "value": json.loads(ev["value_json"])}

    def told(self) -> dict:
        [n] = notes(self.settings, "water.offline")
        return n


@pytest.fixture()
def meter(app) -> Meter:  # noqa: F811
    return Meter(app)


@pytest.fixture()
def ended(monkeypatch) -> list[str]:
    """What is said when an alert ends."""
    said: list[str] = []
    emit = wr._emit

    def heard(conn, signal):
        if signal.resolve:
            said.append(signal.params["resolve_text"])
        return emit(conn, signal)

    monkeypatch.setattr(wr, "_emit", heard)
    return said


def test_it_is_said_at_once_that_a_leak_is_not_looked_for(meter, ended):
    """30 litres an hour all the time, read each minute. Cut off from 23:00 to 01:00, and then the newest number and the 120 old ones, one a minute, until 03:00.
    They tell of the evening, so nothing says what flows now: the first check, at 01:15, says that, and the one after the last old number ends it."""
    live = lambda at: BASE + (at - MORNING) // 60 * 500  # noqa: E731
    evening, one = local(5, 23), local(6, 1)
    meter.shows(MORNING, evening + 1, live, 60)
    meter.shows(one, one + 1, live)
    meter.shows(one + 60, local(6, 1, 17), lambda at: live(evening + at - one - 60), 60)
    ev = meter.event(local(6, 1, 17))
    assert (ev["severity"], ev["closed_at"], ev["value"]["old_numbers"]) == ("warning", None, True)
    assert wr.OLD_NUMBERS in meter.told()["body"] and "sensor." not in meter.told()["body"]
    assert wr.OLD_NUMBERS in PARAM_VALUES_EN["water.offline"]["detail"], "and in English"
    meter.shows(local(6, 1, 17), local(6, 2, 47), lambda at: live(evening + at - one - 60), 60)
    assert (meter.event(local(6, 2, 47))["closed_at"], meter.told()["state"]) == (None, "open")
    meter.shows(local(6, 2, 47), local(6, 3, 1), lambda at: live(evening + at - one - 60), 60)
    meter.shows(local(6, 3, 1), local(6, 3, 17), live, 60)
    assert meter.event(local(6, 3, 17))["closed_at"] is not None and meter.told()["state"] == "resolved"
    assert ended == [wr.OLD_NUMBERS_END]
    days = meter.store.daily(meter.id, dt.date(2026, 10, 5), dt.date(2026, 10, 7))
    assert sum(r[0] for r in days.values()) == live(local(6, 3, 16)) - BASE, "and it is counted once"


def test_a_gateway_that_is_gone_while_the_numbers_wait_is_a_meter_that_does_not_report(meter, ended):
    """The last old number came at 00:55, and the numbers can wait until 16:06. After the 120 minutes of the rule the alert says what it says of every silent meter,
    and nobody is told that leaks are checked again."""
    meter.was_cut_off(used(12))
    meter.shows(FELL, local(6, 1), lambda at: used(12)(CUT) + (at - FELL) * 30_000 // 3600)
    assert meter.event(local(6, 1, 2))["value"]["old_numbers"]
    assert meter.event(local(6, 2, 47))["closed_at"] is None
    run(meter.settings, local(6, 3, 2))
    first, second = rows(meter.settings, meter.id, "offline")
    value = json.loads(second["value_json"])
    assert (bool(first["closed_at"]), second["closed_at"], value["silent_min"], "old_numbers" in value) == (True, None, 127, False)
    assert ended == [wr.OLD_NUMBERS_GONE]


@pytest.mark.parametrize(("off", "says"), [(("night_rule", "burst_rule", "offline_rule"), wr.OLD_NUMBERS_OFF), (("night_rule", "burst_rule"), None)])
def test_rules_that_are_switched_off_meanwhile(meter, ended, off, says):
    """With no rule left the warning ends, and it does not say that leaks are checked. With the one of a silent meter left it stays: the meter does send old numbers."""
    meter.was_cut_off(used(12))
    meter.shows(FELL, local(6, 1), lambda at: used(12)(CUT) + (at - FELL) * 30_000 // 3600)
    assert meter.event(local(6, 1, 2))["closed_at"] is None
    path = f"{API}/meters/{meter.id}"
    r = meter.c.patch(path, json={"revision": meter.c.get(path).json()["revision"], "rules": dict.fromkeys(off, False)})
    assert r.status_code == 200, r.text
    assert (meter.event(local(6, 1, 17))["closed_at"] is None, ended) == (says is None, [says] if says else [])
    if says is None:  # the counter goes on from its old level: the old numbers are over, and nobody looks for leaks
        meter.shows(local(6, 1, 20), local(6, 1, 40), used(12))
        assert meter.event(local(6, 1, 47))["closed_at"] is not None and ended == [wr.OLD_NUMBERS_OVER]


def test_the_meter_says_until_when_it_waits_and_that_it_reports(meter, monkeypatch):
    """From the start of the cut and faster than twice: as long as it lasted, 955 minutes and 16 more after 23:55, until 16:06. Like the meter itself: four hours and 16 minutes."""
    meter.was_cut_off(used(12))
    low = used(12)(CUT)
    monkeypatch.setattr("time.time", lambda: float(local(6, 3, 46)))
    get = lambda: meter.c.get(f"{API}/meters/{meter.id}").json()  # noqa: E731
    assert get()["held"] is None
    meter.shows(FELL, FELL + 1, lambda at: low)
    assert get()["held"]["until"] is None, "one low number waits for the next one"
    meter.shows(FELL + 300, local(6, 3, 46), lambda at: low + (at - FELL) * 30_000 // 3600)
    m = get()
    until = lambda h, mi: dt.datetime.fromtimestamp(local(6, h, mi), dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%S")  # noqa: E731
    assert (m["state"], m["held"]["until"][:19]) == ("reporting", until(16, 6))
    assert meter.event(local(6, 3, 46))["value"]["until"] == m["held"]["until"], "nothing was accepted for four hours, and that is no silent meter"


def test_a_counter_that_goes_on_at_its_own_pace_waits_four_hours(meter):
    meter.was_cut_off(used(12))
    low = used(12)(CUT)
    meter.shows(FELL, local(6, 1), lambda at: low + (at - FELL) * 12_000 // 3600)
    assert meter.store.cursor_info([meter.id])[meter.id].waits_until == local(6, 4, 11)
