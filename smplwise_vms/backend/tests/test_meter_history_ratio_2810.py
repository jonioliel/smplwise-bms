"""METERS-RATIO-REST-2810: the power and the current that were stored between the day a corrected ratio begins on and the moment the correction was saved.
A meter whose ratio was forgotten is read beside its twin, whose ratio was right from the start: both show the same numbers on their faces, and after the
correction every chart and the page of the building show the same for both. Nothing that is stored changes."""
from __future__ import annotations

import datetime as dt
import random

import pytest
from meter_control_world import CONTROL, ENERGY, NOON, World, iso
from test_meters_easy_connect_2780 import device, three_phase, w  # noqa: F401 - the fixture
from test_meter_history_server_2780 import history, stored

from smplwise.services import energy_meters, meter_history as mh, meter_ratio as mr, meter_ratio_fix

MIDNIGHT = dt.datetime(2026, 12, 22, 22, 0, tzinfo=dt.timezone.utc)  # of 23.12 in the building
LINE = ("t", "v", "lo", "hi", "min", "max", "mean", "reason")


class Behind(World):
    """Meters behind transformers: what they show is multiplied by the ratio that is known when they are read."""

    def __init__(self, w, monkeypatch) -> None:  # noqa: F811
        super().__init__(w, monkeypatch)
        for part in (energy_meters, meter_ratio_fix):
            monkeypatch.setattr(part, "now_iso", lambda: iso(self.at))
        self.rnd = random.Random(2810)

    def _write(self, n: int) -> str:
        s = self.shown[n]
        device(self.w, f"p{n}", s["name"], three_phase(f"p{n}", s["energy"], str(s.get("power", 0.2))))
        return f"sensor.p{n}_energy"

    def walk(self, hours: float) -> None:
        """Both meters show the same, another number every ten minutes."""
        for _ in range(round(hours * 6)):
            power = self.rnd.randint(5, 40) / 100
            for n in self.shown:
                self.shown[n]["power"] = power
            self.step(minutes=10)

    def send(self, n: int, what: str, **body) -> None:
        self.at += dt.timedelta(seconds=30)  # a person saves between two readings
        rev = self.get(f"{ENERGY}/meters/{self.meter[n]}")["revision"]
        r = self.c.post(f"{ENERGY}/meters/{self.meter[n]}/{what}", json={"revision": rev, **body})
        assert r.status_code == 200, r.text


@pytest.fixture()
def pair(w, monkeypatch) -> Behind:  # noqa: F811
    return Behind(w, monkeypatch)


def connected(pair: Behind, typed: float, right: float = 80) -> None:
    pair.put(1, "forgotten", main=True, place={"ratio": typed})
    pair.put(2, "twin", place={"ratio": right})
    pair.look()


def questions(pair: Behind) -> list[dict]:
    """Every length of time a chart has a rule of its own for: the readings, the quarter hours, the hours and longer."""
    a, b = NOON - dt.timedelta(hours=1), pair.at + dt.timedelta(minutes=1)
    return [{"range": r} for r in ("hour", "day", "week", "month")] + [{"from": iso(a), "to": iso(a + dt.timedelta(days=d))} for d in (1, 3, 60)] + [
        {"from": iso(b - dt.timedelta(hours=h)), "to": iso(b)} for h in (2, 47)]


def same(a: dict, b: dict, by: float = 2, key: str = "power") -> None:
    """The mean of an hour is kept in whole W or hundredths of an ampere, so half of one is multiplied too (`by`)."""
    slack = 0.011 + by * {"power": 0.0005, "current": 0.005}.get(key, 0)
    for k in LINE:
        x, y = a[k], b[k]
        if isinstance(x, dict):
            assert x["t"] == y["t"] and x["v"] == pytest.approx(y["v"], abs=slack), k
        elif isinstance(x, list) and k != "t":
            assert [v is None for v in x] == [v is None for v in y], k
            assert [v for v in x if v is not None] == pytest.approx([v for v in y if v is not None], abs=slack), k
        else:
            assert x == (pytest.approx(y, abs=slack) if isinstance(y, float) else y), k


def all_the_same(pair: Behind, by: float) -> None:
    for key, slots in (("power", ""), ("current", "1,2,3"), ("voltage", "1"), ("power_factor", "")):
        for q in questions(pair):
            got = history(pair, 1, 2, key=key, **({"slots": slots} if slots else {}), **q)
            half = len(got) // 2
            for mine, his in zip(got[:half], got[half:]):
                assert his["v"], (key, q)
                same(mine, his, by, key)
    for hours in (24, 48):
        lines = {i["meter_id"]: i["values"] for i in pair.get(f"{CONTROL}/lines", hours=hours)["items"]}
        same_line(lines[pair.meter[1]], lines[pair.meter[2]])


def same_line(x: list, y: list) -> None:
    assert any(v for v in y) and [v is None for v in x] == [v is None for v in y]
    assert [v for v in x if v is not None] == pytest.approx([v for v in y if v is not None], abs=0.0011)


@pytest.mark.parametrize("story", ["once", "twice", "larger", "another meter"])
def test_what_was_measured_before_a_correction_was_saved_is_shown_with_the_right_ratio(pair, story):
    connected(pair, {"larger": 400, "another meter": 80}.get(story, 40))
    pair.walk(16.4)
    if story == "another meter":  # its ratio was not typed
        at = iso(pair.at + dt.timedelta(seconds=30))
        pair.at += dt.timedelta(minutes=1)
        for n, ratio in ((1, 1), (2, 80)):
            pair.send(n, "replace", at=at, ratio=ratio, new_start_reading_kwh=1500, confirm=True)
    pair.walk(8.3)
    day = "2026-12-23" if story == "another meter" else "2026-12-22"
    before = stored(pair)
    if story == "twice":
        pair.send(1, "ratio", effective_date=day, ratio=60)
        pair.walk(3.2)
        before = stored(pair)
    pair.send(1, "ratio", effective_date=day, ratio=80)
    assert stored(pair) == before, "nothing that is stored changes"
    by = 80 if story == "another meter" else 2
    all_the_same(pair, by)
    pair.walk(3.5)
    all_the_same(pair, by)
    s = pair.control()["summary"]  # of meter 1, the main one
    lines = {i["meter_id"]: i["values"] for i in pair.get(f"{CONTROL}/lines", hours=48)["items"]}
    assert (s["peak_kw"], s["yesterday_kw"]) == (pytest.approx(max(v for v in lines[pair.meter[2]][96:] if v is not None), abs=0.0011), pytest.approx(lines[pair.meter[2]][95], abs=0.0011))


def test_before_the_day_of_the_correction_nothing_changes(pair):
    connected(pair, 40)
    pair.walk(17.2)
    asked = {"from": iso(NOON), "to": iso(MIDNIGHT)}
    was = {key: history(pair, 1, key=key, **asked) for key in ("power", "current")}
    pair.send(1, "ratio", effective_date="2026-12-23", ratio=80)
    pair.walk(1)
    assert {key: history(pair, 1, key=key, **asked) for key in was} == was
    for q in questions(pair):
        mine, his = history(pair, 1, 2, **q)
        assert mine["t"] == his["t"]
        for t, x, y in zip(mine["t"], mine["v"], his["v"]):
            assert (x is None) == (y is None) and (x is None or x == pytest.approx(y if t >= MIDNIGHT.timestamp() else y / 2, abs=0.011)), (q, t)


def test_when_the_readings_were_deleted_only_the_hour_of_the_correction_is_missing(pair):
    """The least, the mean and the greatest of that hour were made of both ratios, and nobody can tell them apart any more."""
    connected(pair, 40)
    pair.walk(5.5)
    pair.send(1, "ratio", effective_date="2026-12-22", ratio=80)
    saved = int(pair.at.timestamp())
    pair.walk(30)
    q = {"range": "week"}  # by the hour
    mine, his = history(pair, 1, 2, **q)
    same(mine, his)
    pair.store().prune(detail_before=int(pair.at.timestamp()) - 6 * 3600, hours_before=0)
    mine, his = history(pair, 1, 2, **q)
    hole = saved - saved % 3600
    assert [t for t, x, y in zip(mine["t"], mine["v"], his["v"]) if x is None and y is not None] == [hole]
    assert all(x == pytest.approx(y, abs=0.011) for t, x, y in zip(mine["t"], mine["v"], his["v"]) if t != hole and y is not None)
    volts = history(pair, 1, 2, key="voltage", slots="1", **q)
    same(*volts)


def test_a_meter_that_was_never_corrected_is_read_as_it_is_stored(pair):
    connected(pair, 40)
    pair.walk(3)
    with pair.db.connection(mode="read") as conn:
        assert mr.measured_by(conn) == {}
    assert mh._as_read(mh.COLS, {}, {1: "a"}, 0, 10) == list(mh.COLS) == mh._as_read(mh.COLS, None, {1: "a"}, 0, 10)
    pair.send(1, "ratio", effective_date="2026-12-22", ratio=80)
    with pair.db.connection(mode="read") as conn:
        by = mr.measured_by(conn)
    assert by == {pair.meter[1]: [(int(MIDNIGHT.timestamp()) - 86400, int(pair.at.timestamp()), 2.0)]}, "from the day of the correction until it was saved, and the twin is not there"
    assert mh._as_read(["p", "u1"], by, {1: pair.meter[1], 2: pair.meter[2]}, int(pair.at.timestamp()), 2**40) == ["p", "u1"], "nor a time after it was saved"
