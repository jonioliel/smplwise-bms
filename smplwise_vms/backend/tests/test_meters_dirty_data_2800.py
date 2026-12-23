"""METERS-DIRTY-DATA-2800 (docs/changes/METERS-DIRTY-DATA-2800.md): what a meter in the field sends when something goes wrong, and what becomes of it -
stored, shown, billed, told. Each case is a day of one invented meter, up to the bill of that day.

Invented meters only (the gateway of tests/test_meters_easy_connect_2780.py): no infrastructure, device or network. The gateway reads its meters every
five minutes and the server looks at the mirror every minute."""
from __future__ import annotations

import datetime as dt
import json
import os
import time
from collections.abc import Callable
from typing import Any
from zoneinfo import ZoneInfo

import pytest
from meter_control_world import ENERGY, rows
from test_meter_false_reading_2790 import BASE, T0, Field
from test_meters_easy_connect_2780 import w  # noqa: F401 - the fixture

from smplwise.services import energy_counter as ec
from smplwise.services import energy_sampler, energy_store


def flags_of(field: Field, n: int = 1) -> list[str]:
    s = energy_store.store_for(field.settings)
    with s.db.connection(mode="read") as conn:
        found = conn.execute("SELECT r.ts, r.value_wh, r.flags FROM readings r JOIN meter_map m USING(meter_id) WHERE m.ext_id = ? ORDER BY ts", (field.meter[n],)).fetchall()
    return [f"{dt.datetime.fromtimestamp(r[0], dt.timezone.utc) + dt.timedelta(hours=2):%d %H:%M} {r[1] / 1000:g} {'+'.join(ec.flag_names(r[2]))}" for r in found if r[2]]


class Day(Field):
    """The day of a meter that counts 1 kWh every five minutes. `shown(k)`: what the gateway shows at its reading `k`: a number, a text, or None for the truth."""

    def shows(self, text: str, unit: str = "kWh") -> None:
        self.put(1, energy=text)
        with self.db.connection() as conn:
            ref = conn.execute("SELECT source_ref FROM energy_meters WHERE id = ?", (self.meter[1],)).fetchone()[0]
            conn.execute("UPDATE ha_entities SET unit = ? WHERE entity_id = ?", (unit, ref))

    def pass_day(self, shown: Callable[[int], Any], minutes: int = 24 * 60 + 5, clock: Callable[[int], int] = lambda m: 0) -> None:
        """`clock(m)`: how many seconds the clock of the server is ahead at that minute."""
        for m in range(minutes):
            if m % 5 == 0:
                v = shown(m // 5)
                text, unit = v if isinstance(v, tuple) else (v, "kWh")
                self.shows(f"{self.true():.1f}" if text is None else text if isinstance(text, str) else f"{text:.4f}", unit)
            at = self.at.timestamp() + clock(m)
            if m % 5 == 0:
                energy_sampler.beat(self.db, self.settings, at)
            elif m % 5 == 1:
                energy_sampler.tick(self.db, self.settings, at)
            self.at += dt.timedelta(minutes=1)


@pytest.fixture()
def day(w, monkeypatch):  # noqa: F811
    return Day(w, monkeypatch)


def own(k: int) -> float:
    return BASE + k


# name: what the gateway shows at reading k; the clock of the server
CASES: dict[str, Any] = {
    "clean": lambda k: None,
    "zero, one reading": lambda k: 0.0 if k == 100 else None,
    "zero, an hour": lambda k: 0.0 if 100 <= k < 112 else None,
    "x1000, one reading": lambda k: own(k) * 1000 if k == 100 else None,
    "x1000, an hour, going on": lambda k: own(k) * 1000 if 100 <= k < 112 else None,
    "half, one reading": lambda k: own(k) / 2 if k == 100 else None,
    "half, an hour, going on": lambda k: own(k) / 2 if 100 <= k < 112 else None,
    "less by 0.5, one reading": lambda k: own(k) - .5 if k == 100 else None,
    "less by 5, one reading": lambda k: own(k) - 5 if k == 100 else None,
    "less by 5, and stays so": lambda k: own(k) - 5 if k >= 100 else None,
    "more by 5, one reading": lambda k: own(k) + 5 if k == 100 else None,
    "more by 40, one reading": lambda k: own(k) + 40 if k == 100 else None,
    "more by 40, and stays so": lambda k: own(k) + 40 if k >= 100 else None,
    "stuck for five hours": lambda k: own(100) if 100 <= k < 160 else None,
    "empty, an hour": lambda k: "" if 100 <= k < 112 else None,
    "unavailable, an hour": lambda k: "unavailable" if 100 <= k < 112 else None,
    "unavailable, five hours": lambda k: "unavailable" if 100 <= k < 160 else None,
    "text": lambda k: "error" if k == 100 else None,
    "not a number": lambda k: "nan" if k == 100 else None,
    "endless": lambda k: "inf" if k == 100 else None,
    "less than nothing": lambda k: -5.0 if k == 100 else None,
    "MWh in the number, kWh in the unit, one reading": lambda k: own(k) / 1000 if k == 100 else None,
    "MWh in the number, kWh in the unit, from now on": lambda k: own(k) / 1000 if k >= 100 else None,
    "the unit becomes MWh, with its number": lambda k: (own(k) / 1000, "MWh") if k >= 100 else None,
    "the unit becomes MWh, one reading": lambda k: (own(k) / 1000, "MWh") if k == 100 else None,
    "the counter begins again": lambda k: float(k - 100) if k >= 100 else None,
    "another meter, 12 kWh on it": lambda k: 12.0 + k - 100 if k >= 100 else None,
    "another meter, 9000 kWh on it": lambda k: 9_000.0 + k - 100 if k >= 100 else None,
    "another meter, 60000 kWh on it": lambda k: 60_000.0 + k - 100 if k >= 100 else None,
    "another meter, 150300 kWh on it": lambda k: 150_300.0 + k - 100 if k >= 100 else None,
    "another meter, 190000 kWh on it": lambda k: 190_000.0 + k - 100 if k >= 100 else None,
}
CLOCKS = {"an hour ahead, for an hour": lambda m: 3600 if 500 <= m < 560 else 0, "ten minutes back, and stays": lambda m: -600 if m >= 500 else 0,
          "a day ahead, for an hour": lambda m: 86_400 if 500 <= m < 560 else 0, "two looks in one second": lambda m: -59 if m % 5 == 1 else 0}


def look(day: Day, account: str) -> dict[str, Any]:
    m, b = day.get(f"{ENERGY}/meters/{day.meter[1]}"), day.bill(account, 1)
    return {"flags": flags_of(day), "state": m["state"], "status": [m["status"], m["status_reason"]], "value": m["value_kwh"], "held": m.get("held"), "bill": float(b["kwh"]),
            "notes": [(n["code"], n["text_he"]) for n in b["snapshot"]["notes"]], "alerts": [(a["kind"], a["started_at"][11:16], (a["ended_at"] or "")[11:16]) for a in day.alerts(state="all")],
            "told": [(r["source"], r["state"]) for r in rows(day.w, "SELECT source, state FROM notifications")]}


@pytest.mark.parametrize("name", [*CASES, *CLOCKS][int(os.environ.get("DIRTY_PART", "0"))::int(os.environ.get("DIRTY_OF", "1"))])
def test_probe(day, name):
    account = day.account()
    if name in CLOCKS:
        day.pass_day(lambda k: None, clock=CLOCKS[name])
    else:
        day.pass_day(CASES[name])
    with open(os.environ.get("DIRTY_OUT", "dirty.jsonl"), "a", encoding="utf-8") as f:
        f.write(json.dumps({"case": name, **look(day, account)}, ensure_ascii=False, default=str) + "\n")


def test_three_hundred_meters_go_wrong_at_once(tmp_path):
    """The gateway of 300 meters, with a week of readings behind them, answers a thousand times too much for ten minutes, then zeros, then nothing. A look
    takes no longer than the server has for it, and nothing is counted."""
    store = energy_store.EnergyStore(tmp_path / "energy.db")
    tz, took, week = ZoneInfo("Asia/Jerusalem"), {}, 2016
    base = [3_000_000 * (i + 1) for i in range(300)]
    store.apply([energy_store.Sample(f"m{i}", T0 - 300 * week, b - 1_000 * week, 100.0) for i, b in enumerate(base)], tz)
    with store.db.connection() as conn:
        ids = {ext: mid for mid, ext in conn.execute("SELECT meter_id, ext_id FROM meter_map")}
        conn.executemany("INSERT INTO readings(meter_id, ts, value_wh, flags) VALUES (?, ?, ?, 0)",
                         ((ids[f"m{i}"], T0 - 300 * k, b - 1_000 * k) for k in range(week - 1, 0, -1) for i, b in enumerate(base)))
        conn.execute("UPDATE cursor SET last_ts = ?, last_value_wh = last_value_wh + ?", (T0 - 300, 1_000 * (week - 1)))
    for m in range(240):
        what = "x1000" if 100 <= m < 110 else "zero" if 120 <= m < 130 else "none" if 140 <= m < 150 else "true"
        own_wh = [b + 1_000 * (m // 5) for b in base]
        shown = [v * 1000 if what == "x1000" else 0 if what == "zero" else None if what == "none" else v for v in own_wh]
        at = time.perf_counter()
        store.apply([energy_store.Sample(f"m{i}", T0 + 60 * m, v, 100.0) for i, v in enumerate(shown)], tz)
        took.setdefault(what if m >= 100 else "before", []).append((time.perf_counter() - at) * 1000)
    with store.db.connection(mode="read") as conn:
        got = dict(tuple(r) for r in conn.execute("SELECT ext_id, SUM(wh) FROM daily JOIN meter_map USING(meter_id) GROUP BY ext_id"))
    print({k: (round(sorted(v)[len(v) // 2]), round(max(v))) for k, v in took.items()}, "ms for a look: the middle, the longest")
    assert set(got.values()) == {48_000} and len(got) == 300
    assert max(max(v) for v in took.values()) < 20_000


def test_a_person_starts_a_meter_again_after_its_unit_was_wrong_for_one_reading(day):
    """The meter stops for good at 08:20. At 20:00 a person starts it again, and what it used since is counted at the next reading."""
    account = day.account()
    day.pass_day(lambda k: (own(k) / 1000, "MWh") if k == 100 else None, minutes=20 * 60)
    m = day.get(f"{ENERGY}/meters/{day.meter[1]}")
    assert (m["status"], m["status_reason"], m["value_kwh"]) == ("paused", "unit_changed", BASE + 99)
    r = day.c.patch(f"{ENERGY}/meters/{day.meter[1]}", json={"revision": m["revision"], "status": "active"})
    assert r.status_code == 200, r.text
    day.minutes(4 * 60 + 5)
    b = day.bill(account, 1)
    print("\nAGAIN", b["kwh"], [n["text_he"] for n in b["snapshot"]["notes"]])
    assert float(b["kwh"]) == 288
