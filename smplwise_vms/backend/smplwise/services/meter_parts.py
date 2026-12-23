"""METER-TOTALS-2790: the rule of a sum of electricity meters, without a database (services/meter_totals.py reads the meters and asks here).

A meter is never added to the meter that feeds it. So the meters of a sum are sorted into the main meters at the top, the units (the meters that
feed no other) behind each of them, and the meters no main meter covers. What a main meter measured stands for the units behind it. When it
cannot, those units stand for it, and the rest of the sum is not touched: a silent main meter of one building takes nothing from another."""
from __future__ import annotations

from collections.abc import Collection, Iterable, Mapping, Sequence
from dataclasses import dataclass, field
from typing import Any

from .meter_tree import SEVERAL, Tree

# What a sum is when the main meter cannot give it. False = no sum at all, as it was in 2.78.
SILENT_MAIN_SHOWS_UNITS = True    # a main meter has no number: the units behind it, and the main counted as missing
UNKNOWN_MAINS_SHOW_UNITS = True   # several main meters of a building that nobody placed in the tree: its units


@dataclass(frozen=True)
class Group:
    """Main meters and the units behind them. Not `sure`: nobody knows which of the mains feeds which, so only the units can be added."""
    mains: tuple[str, ...]
    units: tuple[str, ...]
    sure: bool = True


@dataclass(frozen=True)
class Parts:
    """What each of some meters is in their sum."""
    mains: tuple[str, ...] = ()                # at the top, marked as main or feeding others, and known to stand side by side
    beside: tuple[str, ...] = ()               # units no main meter covers
    units: tuple[str, ...] = ()                # feed no other meter
    quiet: frozenset[str] = frozenset()        # not in use now: counted when they have a number, never missing
    reason: str | None = None
    groups: tuple[Group, ...] = ()
    adrift: tuple[str, ...] = ()               # units of an unknown building, with main meters in several: behind one of them
    late: frozenset[str] = frozenset()         # main meters that were connected after the time began
    left: frozenset[str] = frozenset()         # main meters that were taken out
    fixed: bool = False                        # the meters were chosen by another time (`same`)


def parts(rows: Sequence[Mapping[str, Any]], tree: Tree, homes: Mapping[str, str], since: str | None = None) -> Parts:
    """`rows`: id, is_main, status, and created_at when `since` (when the time began) is given. `tree` holds the retired meters of `rows` too, where they
    stood. `homes`: {meter: its building}; a meter whose building is unknown can stand anywhere.

    A meter that was taken out and fed meters that are still in use is left out: they measured the same all along. A main meter that was taken out
    is counted with the main that took its place, and not at all without one."""
    using = {r["id"] for r in rows if r["status"] != "retired"}
    rows = [r for r in rows if r["id"] in using or not using & tree.below(r["id"])]
    at = {r["id"]: {homes[i] for i in (r["id"], *tree.below(r["id"])) if i in homes} for r in rows}

    def near(a: str, b: str) -> bool:
        return not at[a] or not at[b] or bool(at[a] & at[b])

    settled = {r["id"] for r in rows if tree.configured and r["id"] in tree.parent}         # somebody said what feeds it, or that nothing does
    placed = settled | {r["id"] for r in rows if tree.children.get(r["id"])}                 # or only what it feeds
    feeds = {r["id"] for r in rows if r["is_main"] or tree.children.get(r["id"])}
    loose = [r["id"] for r in rows if r["id"] not in feeds and r["id"] not in placed]
    if len(feeds) < len(rows):  # a meter marked as main that stands under another and feeds nobody is one more unit, unless a meter near it was not placed yet
        feeds -= {i for i in feeds if tree.above(i) and not tree.children.get(i) and not any(near(i, u) for u in loose)}

    def tops() -> tuple[list[str], list[str]]:
        here = {r["id"] for r in rows}
        top = [r for r in rows if not here.intersection(tree.over(r["id"]))]  # also through a meter that is not in `rows`
        return [r["id"] for r in top], [r["id"] for r in top if r["is_main"] and r["id"] in feeds]

    top, marked = tops()
    mains = [i for i in marked if i in using]
    took = {i: next((m for m in mains if near(i, m)), None) for i in marked if i not in using}
    if len(took) == len(rows):
        mains, took = marked, {}
    elif gone := {i for i, m in took.items() if m is None}:
        rows = [r for r in rows if r["id"] not in gone]
        top, marked = tops()
        mains = [i for i in marked if i in using]
        took = {i: m for i in marked if i not in using and (m := next((m for m in mains if near(i, m)), None))}
    pairs = [(a, b) for a in mains for b in mains if a != b and not {a, b} <= settled and near(a, b)]
    unsure = {a for a, _b in pairs}
    believed = bool(settled.intersection(mains))

    def over(i: str) -> list[str]:
        """The main meters that may feed a meter at the top. The tree is believed about a meter it puts there, but not against a main meter that is
        not in it: that one was connected later, or was forgotten."""
        if i not in settled:
            return [m for m in mains if near(i, m)]
        return [m for m in mains if m not in placed and near(i, m) and not (believed and not at[i])]

    boards = {i: over(i) for i in top if i in feeds and i not in marked}
    heads = [i for i in top if i in mains or boards.get(i) == []]
    here = {r["id"] for r in rows}

    def behind(u: str) -> list[str]:
        """The top main meters a unit may stand behind."""
        root = next((i for i in reversed(tree.over(u)) if i in here), u)
        if root in heads:
            return [root]
        if root != u:
            return boards[root] if root in boards else [took[root]] if took.get(root) else []
        return over(u) if u in settled else [h for h in heads if h in using and near(u, h)]

    units, beside, adrift = [r["id"] for r in rows if r["id"] not in feeds], [], []
    groups: list[tuple[set[str], list[str]]] = [({h}, []) for h in heads]

    def join(by: Collection[str], unit: Sequence[str] = ()) -> None:
        """The groups of these main meters become one, with the unit that stands behind them."""
        nonlocal groups
        joined = [g for g in groups if g[0].intersection(by)]
        groups = [g for g in groups if g not in joined] + [(set().union(*(g[0] for g in joined)), [*(x for g in joined for x in g[1]), *unit])]

    for pair in pairs:
        join(pair)
    for u in units:
        by = behind(u)
        if not by:
            beside.append(u)
        elif len(by) > 1 and all(at[m] for m in by) and not set.intersection(*(at[m] for m in by)):
            adrift.append(u)
        else:
            join(by, (u,))
    for i, m in took.items():
        next(g for g in groups if m in g[0])[0].add(i)
    order = [r["id"] for r in rows]
    made = tuple(Group(tuple(i for i in order if i in g), tuple(us), not g & unsure) for g, us in groups)
    sure = {i for g in made if g.sure for i in g.mains}
    return Parts(tuple(i for i in order if i in sure), tuple(beside), tuple(units), frozenset(r["id"] for r in rows if r["status"] != "active"), SEVERAL if unsure else None,
                 made, tuple(adrift), frozenset(r["id"] for r in rows if since is not None and r["id"] in sure and r["created_at"] > since),
                 frozenset(sure - using))


def made_of(p: Parts, value: Mapping[str, float | None], stopped: Collection[str] = (), away: Collection[str] = ()) -> tuple[str | None, tuple[str, ...]]:
    """(`main` when a main meter is in the sum, or `units`, or None without a sum; the meters whose sum is the total).

    A main meter that measured a part of the time (`stopped`: it ceased to report; connected later; taken out) stands for the units behind it only
    as long as they did not measure more. `away`: the meters that were not there in that time. When the meters were chosen by another time and
    one of its mains has no number, there is no sum: the units are never set against a main meter."""
    def known(ids: Iterable[str]) -> list[str]:
        return [i for i in ids if value.get(i) is not None]

    whole = p.mains + p.beside
    if p.fixed:
        lost = [i for i in p.mains if value.get(i) is None]
        if any(i not in away for i in lost) or (p.late.intersection(lost) and len(lost) == len(p.mains)):
            return None, whole  # also before the first main meter was connected
        return ("main" if known(p.mains) else "units") if known(whole) else None, whole
    silent = set(p.mains).difference(known(p.mains))
    if (silent and not SILENT_MAIN_SHOWS_UNITS) or (p.reason and not UNKNOWN_MAINS_SHOW_UNITS):
        return None, whole
    ids = list(p.beside)
    for g in p.groups:
        units = known(g.units)
        part = any(i in p.late or i in p.left or i in stopped for i in g.mains)
        more = part and sum(value[i] or 0 for i in units) > sum(value[i] or 0 for i in known(g.mains))
        if g.sure and not silent.intersection(g.mains) and not more:
            ids += g.mains
        elif units:
            ids += g.units
        elif g.sure:
            ids += known(g.mains) or [*g.mains, *g.units]
        else:
            return None, whole  # nothing is known of a building: the rest is not the sum
    of_main = any(i in p.mains for i in known(ids))
    ids += () if of_main else p.adrift
    return ("main" if of_main else "units") if known(ids) else None, tuple(ids)


def total(p: Parts, value: Mapping[str, float | None], stopped: Collection[str] = (), *, away: Collection[str] = (), digits: int = 3, scale: float = 1) -> dict[str, Any]:
    """`EnergyTotal` of one period. `value`: {meter: what it measured}, `stopped`: the meters that ceased to report before it was over, `away`: the meters
    that were not there, `scale`: the values in one unit of the answer (1000 for Wh -> kWh)."""
    def added(ids: Iterable[str]) -> float | None:
        known = [v for i in ids if (v := value.get(i)) is not None]
        return sum(known) if known else None

    def lacking(ids: Iterable[str]) -> int:
        return sum(1 for i in ids if value.get(i) is None and i not in p.quiet and i not in away)

    def ceased(ids: Iterable[str]) -> int:
        """How many of them have a number that ends before the time does."""
        return sum(1 for i in ids if of and i in stopped and value.get(i) is not None)

    def out(v: float | None) -> float | None:
        return None if v is None else round(v / scale, digits)

    of, ids = made_of(p, value, stopped, away)
    whole, units = added(ids) if of else None, added(p.units)
    each = of == "main" and p.reason is None and (p.fixed or all(i in ids and value.get(i) is not None for i in p.mains))
    return {"total": out(whole), "of": of, "main": out(added(p.mains)) if each else None, "units": out(units),
            "gap": out(whole - units) if of == "main" and p.reason is None and whole is not None and units is not None else None,
            "missing": lacking({*p.mains, *ids}) + ceased(i for i in p.mains if i not in ids and i not in p.quiet), "units_missing": lacking(p.units), "behind": ceased(ids),
            "late": of is not None and not p.fixed and any(value.get(i) is not None and i not in ids for i in p.late)}


def same(p: Parts, value: Mapping[str, float | None], stopped: Collection[str] = ()) -> Parts:
    """The parts another time is asked by, so that the two can be compared: the meters that made the total of `value`, and its known units."""
    of, ids = made_of(p, value, stopped)
    known = {i for i in (*ids, *p.units) if of and value.get(i) is not None}
    return Parts(tuple(i for i in ids if i in known and i in p.mains), tuple(i for i in ids if i in known and i not in p.mains), tuple(i for i in p.units if i in known),
                 p.quiet, p.reason, late=p.late.intersection(ids), fixed=True)


def within(rows: Sequence[Mapping[str, Any]], here: Collection[str], tree: Tree, homes: Mapping[str, str]) -> list[Mapping[str, Any]]:
    """The meters of `rows` that measure a chosen place, where the meters `here` stand. A meter that feeds others does only when all of them stand
    there too. Where nothing else stands, it is what the place has."""
    chosen = [r for r in rows if r["id"] in here]
    p = parts(rows, tree, homes)
    units = set(p.units)
    if not any(not r["is_main"] and not tree.children.get(r["id"]) for r in chosen):
        return chosen

    def feeds_only_here(r: Mapping[str, Any]) -> bool:
        i = r["id"]
        below = units & tree.below(i)
        for g in p.groups:
            if i in g.mains:
                below = below.union(g.units, p.adrift)
        if not below:  # nobody said what it feeds: every meter of its building
            below = {u for u in units if i not in homes or homes.get(u, homes[i]) == homes[i]}
        return bool(below) and below <= set(here)

    return [r for r in chosen if r["id"] in units or feeds_only_here(r)] or chosen


__all__ = ["Group", "Parts", "made_of", "parts", "same", "total", "within"]
