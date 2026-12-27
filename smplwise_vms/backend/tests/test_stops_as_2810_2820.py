"""METER-REPLAY-2820 (docs/changes/METER-REPLAY-2820.md, "What waited in 2.81 waits"): a bill that waits for a person in 2.81.0 waits here too, whatever the
rules of the counter say now. What 2.81.0 said is frozen in fixtures/stops_2810.json: `said(seed)` with the services of v2.81.0.

Each case is a meter of four days with one or two things that go wrong, and bills that begin or end just before, in and just after them: of 30 and 50 kWh (3 and
5 m3) and of the whole time, of this meter alone and beside others, looked at two hours after the end and when everything has come. From 1000 on: a meter that was
silent, and then sent lower numbers that fell more than once (`Falls`). From 2000 on: one that uses nothing for hours (`Rests`). From 3000 on: one that is
never silent, so no number is taken for an old one (`Never`). Invented meters only."""
from __future__ import annotations

import datetime as dt
import json
import random
from decimal import Decimal
from pathlib import Path
from types import SimpleNamespace
from zoneinfo import ZoneInfo

import pytest

from smplwise.services import bill_readings, energy_counter as ec, energy_provider as ep, water_meters as wm
from smplwise.services.energy_store import EnergyStore, Sample, _As2810

FROZEN = Path(__file__).parent / "fixtures" / "stops_2810.json"
TZ, T0, LONG = ZoneInfo("Asia/Jerusalem"), 1_790_000_100 // 900 * 900, 4 * 1440
WAITS, CLIMBED, GOES = "w", "c", "."  # waits for a person; an automatic one waits, by the setting; is issued


class Case:
    """A meter, and what it shows at each minute; None when nothing came."""

    long = LONG

    def __init__(self, seed: int) -> None:
        r = random.Random(seed)
        self.medium = r.choice(("energy", "energy", "water"))
        self.unit, self.quantity = (1_000, "kwh") if self.medium == "energy" else (1_000_000, "m3")
        self.load = r.choice((0.2, 0.5, 2, 10) if self.medium == "energy" else (0.02, 0.05, 0.2, 1)) * self.unit  # an hour
        self.limit = r.choice((100.0, 20.0)) if self.medium == "energy" else r.choice((float(wm.DEFAULT_MAX_FLOW_LPH), 2_000.0))
        self.every, self.day = r.choice((5, 10, 60)), r.choice((1, 1, 4))  # minutes between two readings; how much more by day than by night
        self.things = [self._thing(r, at) for at in ([r.randrange(1_000, 3_000)] if r.random() < 0.6 else [r.randrange(1_000, 2_000), r.randrange(2_600, 3_600)])]
        self.sizes = [n * self.unit for n in ((30, 50) if self.medium == "energy" else (3, 5))]

    def _thing(self, r: random.Random, at: int) -> dict:
        kind = r.choice(("again", "again", "again", "part", "fell", "low", "low", "high", "high", "stays", "zero", "restart", "silent"))
        cut = r.choice((60, 180, 420, 720))
        return {"kind": kind, "at": at, "cut": cut, "fast": r.choice((2, 6, 20, 60)), "live": r.random() < 0.3, "from": r.random() if kind == "part" else 0.0,
                "by": round(self.load * r.choice((0.5, 2, 8, 40))), "for": r.choice((1, 3, 30, 200)) * self.every}

    def true(self, m: float) -> int:
        nights, rest = divmod(m, 1440)
        used = nights * 720 * (1 + self.day) + min(rest, 720) + max(0, rest - 720) * self.day
        return round(300 * self.load + used * self.load / 60 * 2 / (1 + self.day))

    def ends(self, t: dict) -> int:
        if t["kind"] in ("again", "part"):
            return t["at"] + int(t["cut"] * (1 - t["from"]) / t["fast"] * (2 if t["live"] else 1)) + self.every
        return t["at"] + (t["for"] if t["kind"] in ("low", "high", "zero") else 0)

    def shows(self, m: int) -> int | None:
        value: int = self.true(m)
        for t in self.things:
            kind, at = t["kind"], t["at"]
            if kind in ("again", "part", "silent") and at - t["cut"] < m < at:
                return None
            if m < at:
                continue
            if kind in ("again", "part") and at + self.every <= m < self.ends(t) and not (t["live"] and (m // self.every) % 2):
                return self.true(min(at, at - t["cut"] * (1 - t["from"]) + (m - at - self.every) * t["fast"] / (2 if t["live"] else 1)))
            if kind == "fell" or (kind == "low" and m < self.ends(t)):
                value = max(0, value - t["by"])
            elif kind == "stays" or (kind == "high" and m < self.ends(t)):
                value += t["by"]
            elif kind == "zero" and m < self.ends(t):
                return 0
            elif kind == "restart":
                value = self.true(m) - self.true(at)
        return value

    def bills(self) -> list[tuple[int, int, bool]]:
        """(from, to, looked at when everything has come), in minutes and whole quarters of an hour."""
        out = set()
        for t in self.things:
            for mark in {t["at"], (t["at"] + self.ends(t)) // 2, self.ends(t)}:
                for cut in {(mark + d) // 15 * 15 for d in (-self.every, 15, self.every + 15)}:
                    for size in self.sizes:
                        long = min(30 * 1440, max(60, round(size / self.load * 60 / 15) * 15))
                        out |= {(cut - long, cut, False), (cut - long, cut, True), (cut, cut + long, True)}
        return sorted(out | {(0, self.long, True)}, key=lambda b: (b[2], b[1], b[0]))


class Falls(Case):
    """Read once in ten minutes, silent for hours, and then lower numbers that climb and fall again, two to four times, before it is right."""

    long = 2_100

    def __init__(self, seed: int) -> None:
        r = random.Random(seed - 1_000)
        self.medium = r.choice(("energy", "water"))
        self.unit, self.quantity = (1_000, "kwh") if self.medium == "energy" else (1_000_000, "m3")
        self.load = r.choice((0.2, 0.5, 1, 2, 10) if self.medium == "energy" else (0.02, 0.05, 0.1, 0.2, 1)) * self.unit
        self.limit = r.choice((100.0, 20.0, 5.0)) if self.medium == "energy" else r.choice((float(wm.DEFAULT_MAX_FLOW_LPH), 2_000.0, 300.0))
        self.every, cut, at = r.choice((1, 5, 5, 10)), r.choice((60, 180, 420, 720)), r.randrange(900, 1_500) // 15 * 15
        used, self.before, self.low = self.load * cut / 60, r.choice((0, 0, 300)), []
        for _ in range(r.choice((2, 2, 2, 3, 4))):
            low = max(self.low[-1] if self.low else 0.0, 0) + r.uniform(0.05, 0.6) * used * (r.uniform(0.1, 1) if self.low else 1)
            n = r.choice((2, 3, 5, 9))
            up = r.uniform(0, 1) * low
            self.low += [low - up * k / n for k in range(n)]
        self.low = [max(0, min(x, 0.98 * used)) for x in self.low]
        self.things = [{"kind": "falls", "at": at, "cut": cut}]
        self.sizes = [n * self.unit for n in ((30, 50) if self.medium == "energy" else (3, 5))]

    def true(self, m: float) -> int:
        return round(self.before * self.load + self.load * (m + 300) / 60)

    def ends(self, t: dict) -> int:
        return t["at"] + (len(self.low) + 1) * self.every

    def shows(self, m: int) -> int | None:
        (t,) = self.things
        if t["at"] - t["cut"] < m < t["at"] or (m % 10 and not t["at"] <= m <= self.ends(t) + 3 * self.every):
            return None
        i = (m - t["at"]) // self.every - 1
        return max(0, self.true(t["at"]) - round(self.low[i])) if m > t["at"] and 0 <= i < len(self.low) else self.true(m)


class Rests(Falls):
    """It uses nothing at night, or on two days of a week, or in most hours. After the silence come its newest number and then a part of the old ones, which can
    end where it rested, and stay there."""

    def __init__(self, seed: int) -> None:
        super().__init__(seed - 1_000)
        r = random.Random(seed)
        night, most, days = r.randrange(24), r.random() < 0.5, r.random() < 0.3
        self.hours = [(r.random() < 0.3 if most else (h + night) % 24 < 14) and not (days and h // 24 in (0, 1)) for h in range(60)]
        cut, at, self.fast = r.choice((180, 420, 720)), r.randrange(900, 1_500) // 15 * 15, r.choice((1, 2, 6, 20))
        self.old = (at - round(cut * r.uniform(0.5, 1)), at - round(cut * r.uniform(0, 0.4)))
        self.stays = r.choice((0, 0, 3, 16)) * self.every
        self.things = [{"kind": "rests", "at": at, "cut": cut}]

    def true(self, m: float) -> int:
        whole, rest = divmod(max(0.0, m + 300), 60)
        used = sum(self.hours[h % 60] for h in range(int(whole))) + self.hours[int(whole) % 60] * rest / 60
        return round((self.before + 5 + used * 2.5) * self.load)

    def ends(self, t: dict) -> int:
        return t["at"] + (int((self.old[1] - self.old[0]) / self.every / self.fast) + 2) * self.every + self.stays

    def shows(self, m: int) -> int | None:
        (t,) = self.things
        if t["at"] - t["cut"] < m < t["at"] or (m % 10 and not t["at"] <= m <= self.ends(t) + 3 * self.every):
            return None
        return self.true(min(self.old[1], self.old[0] + (m - t["at"] - self.every) * self.fast)) if t["at"] < m < self.ends(t) else self.true(m)


class Never(Case):
    """Always read, with hours of no use: three to five times it falls, jumps, shows 0, begins again, or stands still."""

    def __init__(self, seed: int) -> None:
        super().__init__(seed)
        r = random.Random(seed)
        self.every, self.hours = r.choice((1, 5, 10)), [r.random() < r.choice((0.3, 0.7, 1)) for _ in range(24)]
        self.things = [{**self._thing(r, at), "kind": r.choice(("fell", "low", "low", "high", "high", "stays", "zero", "restart", "still"))}
                       for at in sorted(r.sample(range(900, 3_600, 60), r.choice((3, 4, 5))))]

    def true(self, m: float) -> int:
        days, rest = divmod(max(0.0, m), 1440)
        used = days * sum(self.hours) + sum(self.hours[:int(rest // 60)]) + self.hours[int(rest // 60)] * (rest % 60) / 60
        return round(self.load * (300 + used * 24 / max(1, sum(self.hours))))

    def ends(self, t: dict) -> int:
        return t["at"] + min(t["for"], 1_000) if t["kind"] == "still" else super().ends(t)

    def shows(self, m: int) -> int | None:
        still = next((t["at"] for t in self.things if t["kind"] == "still" and t["at"] <= m < self.ends(t)), m)
        return super().shows(still)


def case(seed: int) -> Case:
    return Never(seed) if seed >= 3_000 else Rests(seed) if seed >= 2_000 else Falls(seed) if seed >= 1_000 else Case(seed)


class _Provider:
    segments = None

    def __init__(self, store: EnergyStore, limit: float) -> None:
        self.store, self.limit = store, limit * 1000 / 3600

    def steps(self, mid: str, a: dt.datetime, b: dt.datetime) -> list:
        return ep.odd_events(self.store, mid, int(a.timestamp()), int(b.timestamp()), self.limit) if mid == "m" else []

    def returns(self, mid: str, since: dt.datetime) -> list:
        return ep.backs(self.store, mid, int(since.timestamp())) if mid == "m" else []

    def climbs(self, mid: str, a: dt.datetime, b: dt.datetime) -> list:
        return ep.climbed(self.store, mid, int(a.timestamp()), int(b.timestamp()), limit=self.limit) if mid == "m" else []

    def as_2810(self, mid: str, a: dt.datetime, b: dt.datetime) -> _Provider | None:
        return ep.as_2810(self, mid, a, b, self.limit) if mid == "m" else None


def _when(minute: int) -> str:
    return dt.datetime.fromtimestamp(T0 + 60 * minute, dt.timezone.utc).isoformat()


def said(seed: int, folder: Path) -> tuple[str, list[str]]:
    """What is said of each bill of the case, alone and beside others that use nine times as much: one letter each. And the kinds of what waits."""
    c = case(seed)
    store = EnergyStore(folder / f"{seed}.db", ec.ENERGY if c.medium == "energy" else wm.WATER_PROFILE)
    minutes, fed, out, kinds = [m for m in range(0, c.long + 400, c.every) if c.shows(m) is not None], 0, "", []
    for a, b, late in c.bills():
        until = c.long + 400 if late else b + 120
        while fed < len(minutes) and minutes[fed] < until:
            few = [m for m in minutes[fed:fed + 48] if m < until]
            store.apply([Sample("m", T0 + 60 * m, c.shows(m), c.limit) for m in few], TZ)
            fed += len(few)
        with store.db.connection(mode="read") as conn:
            have = conn.execute("SELECT COALESCE(SUM(wh), 0) FROM intervals WHERE bucket >= ? AND bucket < ?", (T0 + 60 * a, T0 + 60 * b)).fetchone()[0]
        own = have + c.load / 60 * (max(0, -a) + max(0, b - c.long - 400))  # the days before the first reading and after the last one were ordinary
        ends = {"start": {"kind": "measured", "at": _when(a)}, "end": {"kind": "measured", "at": _when(b)}}
        for others in (0, 9 * c.load * (b - a) / 60):
            used = {"m": Decimal(round(own)) / c.unit, "x": Decimal(round(others)) / c.unit}
            r = bill_readings.read(SimpleNamespace(quantity=c.quantity), _Provider(store, c.limit), {
                "period": {"start_utc": _when(a), "end_utc": _when(b), "timezone": TZ.key}, "totals": {c.quantity: str(sum(used.values()))},
                "meters": [{"meter_id": i, "name": i, "coefficient": "1", f"consumption_{c.quantity}": str(q), **ends} for i, q in used.items() if i == "m" or q]})
            out += WAITS if r.odd else CLIMBED if r.doubtful else GOES
            kinds.append("+".join(sorted({x["kind"] for x in (*r.odd, *r.small)})))
    return out, kinds


def less(before: str, now: str) -> list[int]:
    """The bills that waited before, and do not now."""
    assert len(before) == len(now)
    return [i for i, (a, b) in enumerate(zip(before, now, strict=True)) if (a == WAITS and b != WAITS) or (a == CLIMBED and b == GOES)]


@pytest.mark.parametrize("seed", [int(k) for k in json.loads(FROZEN.read_text(encoding="utf-8"))])
def test_what_waited_in_2810_waits(seed, tmp_path):
    before, (now, kinds) = json.loads(FROZEN.read_text(encoding="utf-8"))[str(seed)], said(seed, tmp_path)
    c = case(seed)
    assert [(c.bills()[i // 2], "beside others" if i % 2 else "alone", kinds[i]) for i in less(before, now)] == [], c.things


@pytest.mark.parametrize("seed", range(3_000, 3_012))
def test_without_old_numbers_the_counter_is_the_one_of_2810(seed, tmp_path):
    """No number is taken for an old one, and then a bill does not ask the rules of 2.81.0 once more: they come to the same marks on every reading."""
    c = case(seed)
    profile = ec.ENERGY if c.medium == "energy" else wm.WATER_PROFILE
    store = EnergyStore(tmp_path / "e.db", profile)
    store.apply([Sample("m", T0 + 60 * m, c.shows(m), c.limit) for m in range(0, c.long + 400, c.every)], TZ)
    with store.db.connection(mode="read") as conn:
        rows = [tuple(r) for r in conn.execute("SELECT ts, value_wh, flags FROM readings ORDER BY ts")]
    assert not [r for r in rows if r[2] & ec.F_OLD] and store.as_2810("m", T0, T0 + 60 * c.long, c.limit) is None
    with _As2810(store, "m", rows, c.limit, None).db.connection() as conn:
        assert [tuple(r) for r in conn.execute("SELECT ts, value_wh, flags FROM readings ORDER BY ts")] == rows, c.things
    assert len({f for _ts, _v, f in rows}) > 2, "something happened to it"


def test_the_rules_of_2810_know_the_meter_from_before_and_what_was_counted(tmp_path):
    """A load of 40 kWh within an hour every four days, above the limit of 5 kW, is ordinary for this meter. The readings that are gone through once more begin
    after most of these; its pace is looked for in 60 days all the same. And what each quarter of an hour counted is what the store has."""
    store, day = EnergyStore(tmp_path / "e.db", ec.ENERGY), 1440
    use = lambda m: 1_000 * m // 60 + 40_000 * sum(m >= d * day + 600 for d in range(2, 48, 4))  # noqa: E731
    cut = 35 * day
    minutes = [m for m in range(0, 48 * day, 60) if not cut < m < cut + 720] + [cut + 720 + 5 * k for k in range(1, 12)]
    shows = lambda m: use(cut + 6 * (m - cut - 720)) if m % 60 and m > cut else use(m)  # noqa: E731
    store.apply([Sample("m", T0 + 60 * m, shows(m), 5.0) for m in sorted(minutes)], TZ)
    start, end = T0 + 60 * 33 * day, T0 + 60 * 40 * day
    then = store.as_2810("m", start, end, 5.0)
    assert then is not None, "old numbers came"
    jumps = [ts for ts, kind, _wh in then.odd_steps("m", start, end) if kind == "jump"]
    assert len(jumps) == 2
    assert [e.beyond_wh for e in ep.odd_events(then, "m", start, end, 5_000 / 3600) if e.kind == "jump"] == [0, 0]
    assert then.intervals("m", start, end) == store.intervals("m", start, end) != []


@pytest.mark.parametrize(("kwh", "waits"), [("101.5", True), ("102.5", False)])
def test_a_meter_that_is_subtracted_took_off_too_much_in_2810(kwh, waits):
    """1 kWh too much on a meter that is subtracted. The bill of 2.81.0 was 1 kWh lower for that, so its hundredth was too: it stopped a bill that is 101.5 kWh here."""
    at = dt.datetime(2026, 10, 9, tzinfo=dt.timezone.utc)
    none: dict = {"segments": None, "climbs": None, "steps": lambda *_a: [], "returns": lambda *_a: []}
    then = SimpleNamespace(steps=lambda *_a: [ep.MeterEvent(at, "overcounted", 1_000)], returns=lambda *_a: [ep.Back(at - dt.timedelta(hours=2), at, 1_000)])
    ends = {"start": {"kind": "measured", "at": "2026-10-01T00:00:00Z", "reading_kwh": "0.000"}, "end": {"kind": "measured", "at": "2026-11-01T00:00:00Z"}}
    r = bill_readings.read(SimpleNamespace(quantity="kwh"), SimpleNamespace(**none, as_2810=lambda mid, *_a: then if mid == "m" else None), {
        "period": {"start_utc": ends["start"]["at"], "end_utc": ends["end"]["at"], "timezone": TZ.key}, "totals": {"kwh": kwh},
        "meters": [{"meter_id": "m", "name": "m", "coefficient": "-1", "consumption_kwh": "500", **ends}, {"meter_id": "x", "name": "x", "coefficient": "1", "consumption_kwh": "600", **ends}]})
    assert [(x["meter"]["id"], x["kind"]) for x in r.odd] == ([("m", bill_readings.OLD_NUMBERS)] if waits else [])
