"""METER-TREE-MEASURED-2810 (docs/changes/METER-TREE-MEASURED-2810.md): which meter feeds which, by what the meters measured. A wrong proposal is
worse than none, so every test of a whole building asks first that nothing wrong was proposed.

The buildings are invented and are read as the product reads: one value every 5 minutes, each meter at its own minute of the round."""
from __future__ import annotations

import functools

import numpy as np
import pytest

from smplwise.services import meter_tree_measured as mm

DAY = 288
STEPS = 7 * DAY


class Building:
    """The top, three boards, eight units under each, one more board under the first, and what nobody measures."""

    def __init__(self, seed: int, days: int = 7) -> None:
        self.r, self.minutes = np.random.default_rng(seed), days * 1440
        day = np.arange(self.minutes) % 1440
        self.busy = np.clip(np.sin((day - 420) / 900 * np.pi), 0, 1)  # everybody works at the same hours
        self.parent: dict[str, str | None] = {"top": None}
        self.own: dict[str, np.ndarray] = {"top": self.unit()}
        self.module: dict[str, str] = {"top": "top"}
        for b in "abc":
            self.add(b, "top", self.unit())
            for n in range(8):
                self.add(f"{b}{n}", b, self.unit() if n < 7 else np.zeros((3, self.minutes)))  # the last one stands empty
                self.module[f"{b}{n}"] = f"module {b}"
        self.add("a-sub", "a", self.unit() * 0.2)
        for n in range(3):
            self.parent[f"a{n}"], self.module[f"a{n}"] = "a-sub", "module a-sub"

    def add(self, name: str, under: str, load: np.ndarray) -> None:
        self.parent[name], self.own[name] = under, load

    def switched(self, kw: float, on: int, off: int) -> np.ndarray:
        x, t = np.zeros(self.minutes), int(self.r.exponential(off))
        while t < self.minutes:
            d = 1 + int(self.r.exponential(on))
            x[t:t + d] = kw * self.r.uniform(0.9, 1.1)
            t += d + 1 + int(self.r.exponential(off))
        return x * (self.busy > 0.2)

    def unit(self) -> np.ndarray:
        x = np.zeros((3, self.minutes)) + self.r.uniform(0.02, 0.1)
        for _ in range(4):
            x[self.r.integers(3)] += self.switched(self.r.uniform(0.4, 3), 40, 200)
        return x

    def read(self) -> dict[str, np.ndarray]:
        full = {m: x.copy() for m, x in self.own.items()}
        for m in sorted(full, key=lambda m: -len(self.above(m))):
            if (up := self.parent[m]) is not None:
                full[up] += full[m]
        out = {}
        for m, x in full.items():
            at = np.arange(self.minutes // 5) * 5 + self.r.integers(0, 2)
            out[m] = np.round(x[:, at] * self.r.normal(1, 0.005), 3)
            out[m][:, self.r.random(len(at)) < 0.01] = np.nan
        return out

    def above(self, m: str) -> list[str]:
        out, at = [], self.parent[m]
        while at is not None:
            out.append(at)
            at = self.parent[at]
        return out


@functools.cache
def building(seed: int) -> tuple[Building, dict[str, np.ndarray]]:
    b = Building(seed)
    return b, b.read()


def judged(b: Building, got: dict[str, mm.Answer]) -> tuple[list[str], list[str]]:
    """(the meters whose feeder was found, the wrong ones)"""
    said = {m: a.parent_id for m, a in got.items() if a.parent_id is not None}
    return [m for m, p in said.items() if p == b.parent[m]], [f"{m} -> {p}" for m, p in said.items() if p != b.parent[m]]


# ---------------------------------------------------------------- a whole building

@pytest.mark.parametrize("seed", [1, 2, 3])
def test_a_building_nobody_placed(seed):
    b, power = building(seed)
    got = mm.propose({}, power)
    right, wrong = judged(b, got)
    assert set(got) == set(b.parent) and wrong == []
    assert len(right) >= 14, "about half of the 28 at least, with nothing but the measurements"
    assert (got["top"].parent_id, got["top"].level) == (None, mm.UNKNOWN), "the top is never put under anything"
    assert all(got[f"{x}7"].reason == "still" for x in "abc"), "an empty unit cannot be told by its load"


@pytest.mark.parametrize("seed", [1, 2, 3])
def test_a_building_whose_boards_were_placed_and_whose_modules_are_known(seed):
    b, power = building(seed)
    tree = {m: b.parent[m] for m in ("top", "a", "b", "c", "a-sub")}
    before = dict(tree)
    got = mm.propose(tree, power, b.module)
    right, wrong = judged(b, got)
    assert wrong == [] and len(right) >= 20 and tree == before
    assert not set(got) & set(tree), "a meter that was placed gets no answer"
    assert (got["b7"].parent_id, got["b7"].level, got["b7"].reason) == ("b", mm.LIKELY, "module"), "the empty unit, by the module, and never sure"


def test_the_order_the_meters_come_in_changes_nothing():
    b, power = building(1)
    assert mm.propose({}, dict(reversed(power.items())), b.module) == mm.propose({}, power, b.module)


# ---------------------------------------------------------------- when nothing may be said

def test_less_than_three_days_say_nothing_and_less_than_a_week_is_never_sure():
    b, power = building(1)
    short = mm.propose({}, {m: x[:, :2 * DAY] for m, x in power.items()})
    assert {(a.parent_id, a.reason) for a in short.values()} == {(None, "no_data")}
    some = mm.propose({}, {m: x[:, :4 * DAY] for m, x in power.items()})
    right, wrong = judged(b, some)
    assert right and wrong == [] and {a.level for a in some.values()} == {mm.LIKELY, mm.UNKNOWN}


def walk(seed: int, kw: float) -> np.ndarray:
    r = np.random.default_rng(seed)
    return np.repeat(r.uniform(0, kw, STEPS // 4), 4)


def small(**more: np.ndarray) -> dict[str, np.ndarray]:
    """A board that feeds two meters and lights nobody measures."""
    x, y = walk(1, 5), walk(2, 3)
    return {"x": x, "y": y, "board": x + y + walk(3, 1) + 1, **more}


def test_two_meters_that_measure_the_same_are_told_apart_by_nobody():
    got = mm.propose({}, small(double=walk(1, 5) * 1.01), mains=["board"])
    assert [got[m].parent_id for m in ("x", "double")] == [None, None]
    assert got["y"].parent_id == "board"


def test_a_machine_that_is_switched_together_with_a_measured_one_does_not_move_it():
    both = walk(9, 6)
    power = {**small(), "machine": both, "other": walk(4, 4) + both + 2, "z": walk(4, 4)}
    power["board"] = power["board"] + both
    got = mm.propose({"board": None, "other": None}, power, mains=["board", "other"])
    assert (got["machine"].parent_id, got["machine"].reason) == (None, "several_fit"), "two boards show it, and one of them feeds a machine like it that nobody measures"
    assert (got["x"].parent_id, got["z"].parent_id) == ("board", "other")


def test_one_meter_that_moves_with_another_is_not_enough_for_a_new_feeder():
    x = walk(1, 5)
    power = {"x": x, "bigger": x + walk(2, 3) + 1}
    assert mm.propose({}, power)["x"].reason == "lone_feeder"
    assert mm.propose({}, power, mains=["bigger"])["x"].parent_id == "bigger"


def test_a_meter_that_was_hardly_read_is_not_judged():
    power = small()
    power["x"][np.random.default_rng(0).random(STEPS) < 0.3] = np.nan
    got = mm.propose({}, power, mains=["board"])
    assert (got["x"].parent_id, got["x"].reason) == (None, "no_data")


def test_two_meters_that_name_their_wires_differently_are_still_found():
    x, y = (np.stack([walk(s, 2), walk(s + 1, 1), walk(s + 2, 3)]) for s in (10, 20))
    got = mm.propose({}, {"x": x, "y": y, "board": np.roll(x, 1, axis=0) + y + 1}, mains=["board"])
    assert (got["x"].parent_id, got["y"].parent_id) == ("board", "board")


def test_one_phase_that_fits_is_not_enough_when_the_whole_load_does_not():
    x = np.stack([walk(1, 5), np.zeros(STEPS) + 1, np.zeros(STEPS) + 1])
    y = np.stack([walk(s, 2) for s in (20, 21, 22)])
    against = np.stack([np.zeros(STEPS), 6 - x[0], np.zeros(STEPS)])  # a machine nobody measures that stops when x starts
    power = {"x": x, "y": y, "board": x + y + against}
    got = mm.propose({}, power, mains=["board"])
    assert (got["x"].parent_id, got["y"].parent_id) == (None, "board")


def test_a_meter_is_never_put_under_one_that_it_feeds():
    double = walk(1, 5) * 1.01 + 0.2  # hardly more than the meter it feeds, so by the load alone each could be above the other
    got = mm.propose({"double": "x"}, {**small(), "double": double}, mains=["board", "double"])
    assert got["x"].parent_id in (None, "board") and got["board"].parent_id is None


def test_a_machine_nobody_measures_that_is_switched_with_a_meter_does_not_draw_it_to_another_board():
    x = walk(1, 5)
    power = {"x": x, "y": walk(2, 3), "z": walk(5, 2), "other": walk(2, 3) + 1.6 * x + 2, "board": x + walk(5, 2) + walk(3, 1) + 4}
    got = mm.propose({"y": "other", "z": "board", "other": None, "board": None}, power)
    assert got["x"].parent_id != "other", "it goes up by more than all of the load of the meter: that is something else"


# ---------------------------------------------------------------- the module

def still(**feeders: str | None) -> tuple[dict[str, str | None], dict[str, np.ndarray]]:
    """Meters that measure nothing, under the feeders that are given."""
    return dict(feeders), {m: np.zeros(STEPS) + (9 if m.startswith("board") else 0.001) for m in [*feeders, "new"]}


def test_the_module_speaks_when_its_other_meters_have_one_feeder():
    on = dict.fromkeys(("m1", "m2", "m3", "new"), "one module")
    tree, power = still(board=None, board2=None, m1="board", m2="board", m3="board")
    a = mm.propose(tree, power, on)["new"]
    assert (a.parent_id, a.level, a.reason, a.siblings) == ("board", mm.LIKELY, "module", 3)
    tree["m3"] = "board2"
    assert mm.propose(tree, power, on)["new"].parent_id is None, "two feeders on one module"
    assert mm.propose({m: p for m, p in tree.items() if m in ("board", "board2", "m1")}, {m: power[m] for m in ("board", "board2", "m1", "new")}, on)["new"].parent_id is None, "one meter is not enough"


def test_the_module_works_from_the_first_minute():
    tree, power = still(board=None, m1="board", m2="board")
    first = {m: x[:1] for m, x in power.items()}
    assert mm.propose(tree, first, dict.fromkeys(("m1", "m2", "new"), "one"))["new"].parent_id == "board"


def test_the_module_does_not_put_a_board_under_itself():
    tree, power = still(board=None, m1="new", m2="new")
    power["new"] = np.zeros(STEPS) + 5
    assert mm.propose(tree, power, dict.fromkeys(("m1", "m2", "new"), "one"))["new"].parent_id is None


# ---------------------------------------------------------------- the words

def test_every_reason_is_said_in_two_languages_and_names_what_it_rests_on():
    with_one, without = mm.REASONS
    for reason in (*with_one, *without):
        he, en = (mm.in_words(mm.Answer(reason=reason, siblings=4), "Board 7", lang) for lang in ("he", "en"))
        assert he != en and "{" not in he + en
        assert ("Board 7" in he and "Board 7" in en) == (reason in with_one)


def test_nothing_in_nothing_out():
    assert mm.propose({}, {}) == {} and mm.propose({"a": None}, {}) == {}
