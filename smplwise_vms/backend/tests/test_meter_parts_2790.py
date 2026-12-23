"""METER-TOTALS-2790 (docs/changes/METER-TOTALS-2790.md): the rule of a sum of meters (services/meter_parts.py), without a database."""
from __future__ import annotations

import random

import pytest

from smplwise.services import meter_parts
from smplwise.services.meter_tree import Tree


def meters(*ids: str, status: dict[str, str] | None = None, began: dict[str, str] | None = None) -> list[dict]:
    """Meters by their names; a name that begins with M is marked as main. `began`: the day a meter was connected."""
    return [{"id": i, "is_main": int(i.startswith("M")), "status": (status or {}).get(i, "active"), "created_at": (began or {}).get(i, "2026-01-01")} for i in ids]


def out(*ids: str) -> dict[str, str]:
    return dict.fromkeys(ids, "retired")


def tree(**parent: str | None) -> Tree:
    t = Tree(1, dict(parent))
    for m, p in parent.items():
        if p:
            t.children.setdefault(p, []).append(m)
    return t


def said(rows: list[dict], values: dict[str, float | None], feeds: Tree | None = None, homes: dict[str, str] | None = None, stopped: tuple[str, ...] = (), since: str | None = None) -> tuple:
    t = meter_parts.total(meter_parts.parts(rows, feeds or Tree(), homes or {}, since), values, stopped)
    return tuple(t[k] for k in ("total", "of", "main", "units", "gap", "missing", "units_missing", "behind"))


def test_the_main_meter_the_units_and_the_difference():
    assert said(meters("M", "a", "b"), {"M": 300, "a": 180, "b": 110}) == (300, "main", 300, 290, 10, 0, 0, 0)


def test_without_a_main_meter_the_units_alone():
    assert said(meters("a", "b"), {"a": 180, "b": 110}) == (290, "units", None, 290, None, 0, 0, 0)


def test_a_building_without_a_main_beside_one_that_has_one():
    homes = {"M": "b1", "a": "b1", "b": "b1", "shop": "b2"}
    assert said(meters("M", "a", "b", "shop"), {"M": 300, "a": 180, "b": 110, "shop": 50}, homes=homes) == (350, "main", 300, 340, 10, 0, 0, 0)


def test_a_board_that_feeds_flats_is_a_main_at_the_top_and_never_a_unit():
    values = {"board": 300, "a": 180, "b": 110}
    assert said(meters("board", "a", "b"), values, tree(a="board", b="board")) == (300, "main", 300, 290, 10, 0, 0, 0)
    assert said(meters("M", "board", "a", "b"), {**values, "M": 400}, tree(M=None, board="M", a="board", b="board")) == (400, "main", 400, 290, 110, 0, 0, 0)


def test_a_meter_at_the_top_of_the_tree_beside_the_main_is_in_both():
    assert said(meters("M", "a", "roof"), {"M": 300, "a": 290, "roof": 20}, tree(M=None, a="M", roof=None)) == (320, "main", 300, 310, 10, 0, 0, 0)


@pytest.mark.parametrize(("values", "answer"), [
    ({"M": 300, "a": 180, "b": None}, (300, "main", 300, 180, 120, 0, 1, 0)),
    ({"M": 300, "a": None, "b": None}, (300, "main", 300, None, None, 0, 2, 0)),
    ({"M": 0, "a": 0, "b": 0}, (0, "main", 0, 0, 0, 0, 0, 0)),
    ({"M": 100, "a": 180, "b": 110}, (100, "main", 100, 290, -190, 0, 0, 0)),
    ({"M": None, "a": 180, "b": 110}, (290, "units", None, 290, None, 1, 0, 0)),
    ({"M": None, "a": 180, "b": None}, (180, "units", None, 180, None, 2, 1, 0)),
    ({}, (None, None, None, None, None, 3, 2, 0)),
])
def test_a_sum_says_how_many_meters_are_missing_from_it(values, answer):
    assert said(meters("M", "a", "b"), values) == answer


def test_a_sum_of_units_with_one_missing_is_shown_and_says_so():
    assert said(meters("a", "b", "c"), {"a": 180, "b": 110}) == (290, "units", None, 290, None, 1, 1, 0)


TWO = {"M1": "b1", "a": "b1", "M2": "b2", "b": "b2"}


def test_a_silent_main_of_one_building_takes_nothing_from_another():
    rows = meters("M1", "a", "M2", "b")
    assert said(rows, {"M1": 300, "a": 290, "b": 180}, homes=TWO) == (480, "main", None, 470, 10, 1, 0, 0), "what each building shows alone: 300 and 180"
    assert said(meters("M1", "M2", "b"), {"M1": 300, "b": 50}, homes=TWO) == (350, "main", None, 50, 300, 1, 0, 0)
    assert said(meters("M1", "M2"), {"M1": 300}, homes=TWO) == (300, "main", None, None, None, 1, 0, 0), "no units to add: what is known, and what is missing"
    assert said(rows, {"a": 290, "b": 180}, homes=TWO) == (470, "units", None, 470, None, 2, 0, 0)
    side = tree(M1=None, a="M1", M2=None, b="M2")
    assert said(rows, {"M1": 300, "a": 290, "b": 180}, side) == (480, "main", None, 470, 10, 1, 0, 0), "two mains of one building that the tree puts side by side"


def test_a_unit_of_an_unknown_building_is_never_added_twice():
    rows, homes = meters("M1", "a", "M2", "b", "x"), TWO
    values = {"M1": 300, "a": 290, "b": 180, "x": 7}
    assert said(rows, {**values, "M2": 200}, homes=homes) == (500, "main", 500, 477, 23, 0, 0, 0)
    assert said(rows, values, homes=homes)[:2] == (480, "main"), "it may be behind the main that is read"
    assert said(rows, {**values, "M1": None}, homes=homes)[:2] == (477, "units")


def test_two_unplaced_mains_of_one_building_leave_the_other_buildings_whole():
    homes = {"M1": "b1", "M2": "b1", "a": "b1", "M3": "b3"}
    rows, values = meters("M1", "M2", "a", "M3"), {"M1": 300, "M2": 100, "a": 50, "M3": 500}
    assert said(rows, values, homes=homes) == (550, "main", None, 50, None, 0, 0, 0)
    assert meter_parts.parts(rows, Tree(), homes).reason == "several_mains"
    assert said(rows, {**values, "a": None}, homes=homes)[:2] == (None, None), "nothing is known of the first building, so there is no sum of the site"
    placed = tree(M1=None, a="M1", M2=None)  # the tree says how the first building stands, and the third one has one main
    assert said(rows, values, placed, homes) == (900, "main", 900, 50, 850, 0, 0, 0)


def test_a_main_nobody_placed_does_not_hold_the_tree_of_another_building():
    homes = {"M": "b1", "u": "b1", "board": "b2", "a": "b2"}
    assert said(meters("M", "u", "board", "a"), {"M": 300, "u": 290, "board": 100, "a": 90}, tree(a="board"), homes) == (400, "main", 400, 380, 20, 0, 0, 0)
    assert said(meters("M", "u", "board", "a"), {"M": 300, "u": 90, "board": 100, "a": 90}, tree(a="board")) == (300, "main", 300, 180, 120, 0, 0, 0), "it may be behind it"


def test_a_board_whose_own_place_nobody_saved_is_not_added_beside_the_main():
    values = {"M": 53, "Mboard": 46, "a": 46, "b": 6}
    assert said(meters(*values), values, tree(M=None, b="M", a="Mboard")) == (52, "units", None, 52, None, 0, 0, 0), "it may be behind the main or beside it"
    values = {"M": 53, "board": 46, "a": 46, "b": 6}
    assert said(meters(*values), values, tree(M=None, b="M", a="board")) == (53, "main", 53, 52, 1, 0, 0, 0)
    assert said(meters(*values), values, tree(M=None, b="M", board=None, a="board")) == (99, "main", 99, 52, 47, 0, 0, 0), "the tree puts it beside the main"


def test_a_second_main_that_is_not_in_the_tree_leaves_the_units_of_the_building():
    values = {"M1": 20, "M2": 12, "a": 8}
    assert said(meters(*values), values, tree(M1=None, a="M1")) == (8, "units", None, 8, None, 0, 0, 0)
    assert said(meters(*values), values, tree(M1=None, a="M1", M2=None)) == (32, "main", 32, 8, 24, 0, 0, 0)


def test_a_main_that_was_connected_after_the_tree_was_saved_holds_it():
    values = {"M": 300, "board": 180, "a": 170, "roof": 110}
    assert said(meters(*values), values, tree(board=None, a="board", roof=None)) == (300, "main", 300, 280, 20, 0, 0, 0)


def test_a_board_marked_as_main_that_feeds_no_meter_is_a_unit():
    values = {"M": 300, "Mflats": 192, "a": 100, "b": 90, "Mair": 100}
    feeds = tree(M=None, Mflats="M", a="Mflats", b="Mflats", Mair="M")
    assert said(meters(*values), values, feeds) == (300, "main", 300, 290, 10, 0, 0, 0)
    assert said(meters(*values), {**values, "M": None}, feeds) == (290, "units", None, 290, None, 1, 0, 0)
    more = {**values, "x": 60}
    assert said(meters(*more), more, feeds) == (300, "main", 300, 250, 50, 0, 0, 0), "nobody said where x hangs: it may be behind the board"
    alone = {"M": 300, "Mflats": 192, "Mair": 100}
    assert said(meters(*alone), alone, feeds) == (300, "main", 300, None, None, 0, 0, 0)


# ---------------------------------------------------------------- a meter that was taken out, or connected in the middle

def test_a_board_that_was_taken_out_is_not_added_to_the_main_above_it():
    assert said(meters("M", "Mboard", "a", status=out("Mboard")), {"M": 6500, "Mboard": 1200, "a": 6300}, tree(M=None, Mboard="M", a="Mboard")) == (6500, "main", 6500, 6300, 200, 0, 0, 0)
    flats = {"M": 6500, "board": 1200, "a": 3300, "b": 3000}
    feeds = tree(M=None, board="M", a="board", b="board")
    assert said(meters(*flats, status=out("board")), flats, feeds) == (6500, "main", 6500, 6300, 200, 0, 0, 0), "the board is no unit"
    del flats["M"]
    assert said(meters(*flats, status=out("board")), flats, tree(board=None, a="board", b="board")) == (6300, "units", None, 6300, None, 0, 0, 0)


def test_a_main_that_was_taken_out_while_its_boards_stay():
    values = {"M": 3000, "M1": 3300, "M2": 3200}
    assert said(meters(*values, status=out("M")), values, tree(M=None, M1="M", M2="M"))[:3] == (6500, "main", 6500), "the boards measured all the time"


def test_a_main_that_another_one_replaced_is_counted_with_it():
    rows = meters("M1", "M2", "a", status=out("M1"), began={"M2": "2026-12-10"})
    values = {"M1": 3000, "M2": 3500, "a": 6300}
    assert said(rows, values, since="2026-12-01") == (6500, "main", 6500, 6300, 200, 0, 0, 0)
    assert said(rows, values, tree(M1=None, M2=None, a="M2"), since="2026-12-01") == (6500, "main", 6500, 6300, 200, 0, 0, 0)
    assert said(rows, {**values, "M2": None}, since="2026-12-01")[:2] == (6300, "units")
    assert said(rows, values, tree(M1=None, a="M1"), since="2026-12-01")[:2] == (6300, "units"), "the tree was not changed yet: the new main measured a part of the month"


def test_a_main_that_was_taken_out_for_good_is_not_counted_beside_another_building():
    homes = {"M1": "b1", "a": "b1", "M2": "b2"}
    assert said(meters("M1", "a", "M2", status=out("M1")), {"M1": 3000, "a": 6500, "M2": 5000}, homes=homes) == (11500, "main", 5000, 6500, 5000, 0, 0, 0)
    assert said(meters("M1", status=out("M1")), {"M1": 3000})[:2] == (3000, "main"), "nothing else is there"


def test_a_meter_at_the_top_of_the_tree_that_was_taken_out_keeps_its_place():
    values = {"board": 500, "a": 480, "roof": 100}
    assert said(meters(*values, status=out("roof")), values, tree(board=None, a="board", roof=None)) == (600, "main", 500, 580, 20, 0, 0, 0)


def test_a_main_that_was_connected_in_the_middle_does_not_stand_for_the_whole_time():
    rows, values = meters("M", "a", began={"M": "2026-12-20"}), {"M": 900, "a": 6500}
    assert said(rows, values, since="2026-12-01") == (6500, "units", None, 6500, None, 0, 0, 0)
    assert meter_parts.total(meter_parts.parts(rows, Tree(), {}, "2026-12-01"), values)["late"] is True
    assert said(rows, {"M": 100, "a": 95}, since="2026-12-20T22:00:00Z") == (100, "main", 100, 95, 5, 0, 0, 0)
    assert said(rows, {"M": 6600, "a": 6500}, since="2026-12-01")[:2] == (6600, "main"), "its history came with it"


def test_a_paused_meter_is_not_missing():
    rows = meters("M", "a", "b", status={"b": "paused"})
    assert said(rows, {"M": 300, "a": 180}) == (300, "main", 300, 180, 120, 0, 0, 0)
    assert said(rows, {"M": 300, "a": 180, "b": 40}) == (300, "main", 300, 220, 80, 0, 0, 0), "what it measured before it was paused counts"
    assert said(meters("M", "a", status={"M": "paused"}), {"a": 180}) == (180, "units", None, 180, None, 0, 0, 0)


def test_a_meter_that_stopped_reporting_is_in_the_sum_and_said():
    assert said(meters("M", "a", "b"), {"M": 300, "a": 180, "b": 110}, stopped=("M", "a"))[-1] == 1, "only the meters `total` is made of"
    assert said(meters("a", "b"), {"a": 180}, stopped=("a", "b"))[-3:] == (1, 1, 1), "a meter without a number is missing, and not counted twice"


def test_several_mains_nobody_placed():
    values = {"M1": 300, "M2": 100, "a": 180, "b": 110}
    assert said(meters("M1", "M2", "a", "b"), values) == (290, "units", None, 290, None, 0, 0, 0)
    assert said(meters("M1", "M2"), values) == (None, None, None, None, None, 0, 0, 0)
    assert meter_parts.parts(meters("M1", "M2", "a"), Tree(), {}).reason == "several_mains"
    assert said(meters("M1", "M2", "a", "b"), values, tree(M1=None, M2="M1")) == (300, "main", 300, 290, 10, 0, 0, 0)


def test_two_lines_bring_the_empty_answers_back(monkeypatch):
    monkeypatch.setattr(meter_parts, "SILENT_MAIN_SHOWS_UNITS", False)
    monkeypatch.setattr(meter_parts, "UNKNOWN_MAINS_SHOW_UNITS", False)
    assert said(meters("M", "a"), {"a": 180}) == (None, None, None, 180, None, 1, 0, 0)
    assert said(meters("M1", "M2", "a"), {"M1": 300, "M2": 100, "a": 180}) == (None, None, None, 180, None, 0, 0, 0)


def test_a_meter_under_a_board_that_is_not_here_is_still_inside_the_main():
    feeds = tree(M=None, board="M", a="board")
    assert said(meters("M", "a"), {"M": 300, "a": 290}, feeds) == (300, "main", 300, 290, 10, 0, 0, 0)


def test_a_main_that_stopped_is_the_sum_only_while_the_units_did_not_measure_more():
    rows = meters("M", "a", "b")
    assert said(rows, {"M": 300, "a": 180, "b": 110}, stopped=("M",)) == (300, "main", 300, 290, 10, 0, 0, 1)
    assert said(rows, {"M": 300, "a": 250, "b": 140}, stopped=("M",)) == (390, "units", None, 390, None, 1, 0, 0)
    assert said(meters("M", "a", status={"M": "paused"}), {"M": 300, "a": 390}, stopped=("M",)) == (390, "units", None, 390, None, 0, 0, 0)
    assert said(rows, {"M": 300, "a": 250, "b": 140}) == (300, "main", 300, 390, -90, 0, 0, 0), "a main that is read all along and measures less: a mark or a ratio is wrong, and it shows"


def test_the_same_meters_in_another_time():
    p = meter_parts.parts(meters("M", "a", "b"), Tree(), {})
    main_is_silent = meter_parts.same(p, {"a": 180, "b": None})
    assert meter_parts.total(main_is_silent, {"M": 285, "a": 170, "b": 100})["total"] == 170, "yesterday of the meters that made today"
    whole = meter_parts.same(p, {"M": 300, "a": 180, "b": 110})
    t = meter_parts.total(whole, {"a": 170, "b": 100})
    assert (t["total"], t["of"], t["units"], t["missing"]) == (None, None, 270, 1), "never the units against a main meter"


def test_the_days_of_a_month_in_which_the_main_was_replaced():
    p = meter_parts.parts(meters("M1", "M2", "a", status=out("M1")), Tree(), {})
    month = meter_parts.same(p, {"M1": 3000, "M2": 3500, "a": 6300})

    def day(values: dict[str, float], away: tuple[str, ...]) -> tuple:
        t = meter_parts.total(month, values, away=away)
        return t["total"], t["main"], t["gap"], t["missing"]

    assert day({"M1": 300, "a": 290}, ("M2",)) == (300, 300, 10, 0) and day({"M2": 320, "a": 290}, ("M1",)) == (320, 320, 30, 0)
    assert day({"M1": 100, "M2": 200, "a": 290}, ()) == (300, 300, 10, 0)
    assert day({"a": 290}, ("M1",)) == (None, None, None, 1), "the new main was there and has no number"
    assert day({"a": 290}, ("M1", "M2")) == (None, None, None, 0), "between the two nothing was measured"


def test_the_days_after_a_board_and_its_flats_left_are_of_the_others():
    p = meter_parts.parts(meters("board", "a", "shop", status=out("board", "a")), tree(board=None, a="board", shop=None), {})
    month = meter_parts.same(p, {"board": 100, "a": 95, "shop": 600})
    t = meter_parts.total(month, {"shop": 20}, away=("board", "a"))
    assert (t["total"], t["of"], t["missing"]) == (20, "units", 0)


def test_the_days_before_the_main_was_connected_are_unknown():
    p = meter_parts.parts(meters("M", "a", "roof", began={"M": "2026-12-10"}), tree(M=None, a="M", roof=None), {}, "2026-12-01")
    month = meter_parts.same(p, {"M": 900, "a": 850, "roof": 60})
    assert meter_parts.total(month, {"a": 30, "roof": 2}, away=("M",))["total"] is None, "the meter beside the main is not the building"
    assert meter_parts.total(month, {"M": 31, "a": 30, "roof": 2})["total"] == 33


def test_a_board_that_left_before_the_flats_it_fed():
    values = {"board": 63, "a": 162, "shop": 300}
    assert said(meters(*values, status=out("board", "a")), values, tree(board=None, a="board", shop=None))[:2] == (462, "units"), "both left, the board first"


# ---------------------------------------------------------------- a chosen place

def here(rows: list[dict], place: set[str], feeds: Tree | None = None, homes: dict[str, str] | None = None) -> set[str]:
    return {r["id"] for r in meter_parts.within(rows, place, feeds or Tree(), homes or {})}


def test_a_main_measures_a_place_only_when_everything_behind_it_stands_there():
    rows = meters("M", "board", "a", "b", "lobby")
    whole = tree(M=None, board="M", a="board", b="board", lobby="M")
    part = tree(board=None, a="board", b="board")  # the main and the lobby were not placed
    for feeds in (whole, part):
        assert here(rows, {"M", "lobby"}, feeds) == {"lobby"}, "the main measures the flats upstairs too"
        assert here(rows, {"board", "a", "b"}, feeds) == {"board", "a", "b"}
        assert here(rows, {"M", "board"}, feeds) == {"M", "board"}, "nothing but boards stands there"
        assert here(rows, {"M", "board", "a", "b", "lobby"}, feeds) == {"M", "board", "a", "b", "lobby"}
    homes = {"M": "b1", "a": "b1", "b": "b2"}
    assert here(meters("M", "a", "b"), {"M", "a"}, homes=homes) == {"M", "a"}, "the other building is not behind it"
    assert here(meters("M", "a", "b"), {"M", "a"}) == {"a"}, "nobody knows where b stands"


# ---------------------------------------------------------------- sites made at random, whose sum is known

def site(rnd: random.Random) -> tuple[dict[str, str | None], dict[str, str], dict[str, int]]:
    """(who feeds whom, the building of each meter, what it measured): one to three buildings, most with a main meter, boards and units. A meter that feeds
    others measures them and a little more, and is marked as main."""
    feeds: dict[str, str | None] = {}
    values: dict[str, int] = {}
    for b in range(rnd.randint(1, 3)):
        top = f"M{b}" if rnd.random() < 0.7 else None
        inside = {f"{b}u{n}": top for n in range(rnd.randint(0 if top else 1, 3))}
        for k in range(rnd.randint(0, 2)):
            inside[f"M{b}{k}"] = top
            inside.update({f"{b}{k}f{n}": f"M{b}{k}" for n in range(rnd.randint(1, 3))})
        feeds.update({top: None} if top else {})
        feeds.update(inside)
    for m in sorted(feeds, key=len, reverse=True):
        under = [c for c, p in feeds.items() if p == m]
        values[m] = sum(values[c] for c in under) + rnd.randint(0, 3) if under else rnd.randint(1, 50)
    return feeds, {m: f"b{m.lstrip('M')[0]}" for m in feeds}, values


@pytest.mark.parametrize("saved", [1.0, 0.6, 0.0])
def test_a_site_is_the_sum_of_its_buildings_and_no_meter_counts_twice(saved):
    rnd = random.Random(2790)
    for _ in range(150):
        feeds, homes, values = site(rnd)
        stored = tree(**{m: p for m, p in feeds.items() if rnd.random() < saved})
        rows = meters(*feeds)
        rnd.shuffle(rows)
        whole = sum(values[m] for m, p in feeds.items() if p is None)
        read = {m: v for m, v in values.items() if rnd.random() > 0.15}
        parts = meter_parts.parts(rows, stored, homes)
        t, some = meter_parts.total(parts, values), meter_parts.total(parts, read)
        case = (feeds, stored.parent, values, read)
        assert max(t["total"] or 0, some["total"] or 0) <= whole, case
        if saved == 1.0:
            assert (t["total"], t["missing"], t["units"] or 0) == (whole, 0, sum(v for m, v in values.items() if not m.startswith("M"))), case
        if parts.reason is None:
            each = [meter_parts.total(meter_parts.parts([r for r in rows if homes[r["id"]] == b], stored, homes), read) for b in sorted(set(homes.values()))]
            assert (some["total"] or 0, some["missing"]) == (sum(x["total"] or 0 for x in each), sum(x["missing"] for x in each)), case
