"""METER-TREE-MEASURED-2810 (prototype, called by nothing yet): which meter probably feeds which, by what the meters measured.

When a load behind a meter goes up by 3 kW, the meter that feeds it goes up by 3 kW too. So the changes of a feeder are the changes of the meters
right under it plus what nobody measures, and a regression of its changes on those of the smaller meters gives 1 for a meter right under it and 0
for every other one, also for a meter that stands deeper: the meter between them holds it already. Meters on one measuring module sit in one
board, so what is known of the others says something of a meter that hardly moves.

A pure function: the tree, the load of every meter on one grid of 5 minutes and the module go in; an answer for every meter nobody placed comes
out. A wrong proposal is worse than none, so an answer is `sure`, `likely` or `unknown`, and `unknown` names no meter. Nothing here reads a
database, and nothing is saved by it."""
from __future__ import annotations

from collections import Counter
from collections.abc import Collection, Mapping, Sequence
from dataclasses import dataclass, field, replace
from typing import NamedTuple

import numpy as np

SURE, LIKELY, UNKNOWN = "sure", "likely", "unknown"
# What the changes are looked at in: the whole load, or phase by phase (three times the evidence, but only where both meters call the same wire L1)
WHOLE, PHASES = "whole", "phases"
View = tuple[str, int]                  # (WHOLE | PHASES, the lag)


@dataclass(frozen=True)
class Rules:
    """What is enough. `gap`: how far from 1 a slope may be. `error`: its greatest standard error. `spread`: in how many of the blocks of time the
    load of the meter has to move; one switching that fell on another one's is chance."""
    min_steps: int = 3 * 288            # three days of 5 minutes: on one day too many meters begin and end together
    sure_steps: int = 7 * 288           # a week: with a day nobody works
    blocks: int = 10                    # the time is cut into these, and the answer has to hold without any one of them
    lags: tuple[int, ...] = (1, 3, 12)  # changes over 5, 15 and 60 minutes: meters are not read at one moment, and a longer change hides it
    sure_gap: float = 0.15
    sure_error: float = 0.05
    sure_spread: float = 5.0
    likely_gap: float = 0.25
    likely_error: float = 0.10
    likely_spread: float = 3.0
    whole_least: float = 0.6            # the slope of the whole load, however rough: below this one good view of three phases is chance
    out_of_reach: float = 0.5           # the module names a feeder: a slope that is surely below this speaks against it
    seen_in: float = 0.5                # more than this of the load of the meter is surely seen in a smaller one than its feeder: it may stand between them
    still_kw: float = 0.02              # a load whose changes are smaller than this does not move
    present: float = 0.8                # a meter that was read less than this part of the time is not judged
    same: float = 0.05                  # two meters that measure the same up to this part, or up to `same_kw`: which of them feeds the other cannot be measured
    same_kw: float = 0.05
    siblings: int = 2                   # meters of the module whose feeder is known, before the module says anything


@dataclass(frozen=True)
class Answer:
    parent_id: str | None = None
    level: str = UNKNOWN
    reason: str = "no_data"             # REASONS
    slope: float | None = None          # how much of its change the feeder changed by: 1 = all of it
    error: float | None = None
    siblings: int = 0                   # the other meters of its module, all fed by one meter


# With a proposal, and without one
REASONS = ("moves", "moves_module", "module"), ("no_data", "still", "same_line", "several_fit", "none_fits", "lone_feeder", "against_module")
_WORDS = {
    "moves": ("כשהעומס שלו משתנה, העומס של {feeder} משתנה באותה מידה", "When its load changes, the load of {feeder} changes by as much"),
    "moves_module": ("העומסים משתנים יחד, וגם {n} מונים אחרים באותו מודול מוזנים מ־{feeder}", "Their loads change together, and {n} other meters on the same module are fed by {feeder}"),
    "module": ("{n} מונים אחרים באותו מודול מדידה מוזנים מ־{feeder}", "{n} other meters on the same measuring module are fed by {feeder}"),
    "no_data": ("אין עדיין מספיק מדידות", "Not enough measurements yet"),
    "still": ("העומס שלו כמעט לא משתנה, ולכן אי אפשר לדעת", "Its load hardly changes, so there is no way to tell"),
    "same_line": ("הוא ומונה אחר מודדים אותו דבר. אי אפשר לדעת מי מהם מזין את השני", "It measures the same as another meter. Which of them feeds the other cannot be told"),
    "several_fit": ("כמה מונים מתאימים באותה מידה", "Several meters fit equally"),
    "none_fits": ("העומס שלו לא נראה בבירור באף מונה אחר", "Its load is not clearly seen in any other meter"),
    "lone_feeder": ("מונה אחד מתאים, אבל עוד לא ידוע שהוא מזין מונים", "One meter fits, but it is not known to feed any meter"),
    "against_module": ("המודול והמדידות לא מסכימים", "The module and the measurements do not agree"),
}


def in_words(a: Answer, feeder: str = "", lang: str = "he") -> str:
    """The reason as a person reads it. The screen has its own texts (i18n); these are for the report of the prototype."""
    return _WORDS[a.reason][0 if lang == "he" else 1].format(feeder=feeder, n=a.siblings)


@dataclass
class _World:
    """The meters by their mean load, the smallest first: what may be under a meter always stands before it."""
    ids: list[str]
    parent: dict[int, int | None]       # the meters that have their place
    fits: np.ndarray                    # [p, c]: p measures at least what c does, nearly always
    level: np.ndarray                   # the mean load
    moves: np.ndarray                   # its load changes, and it was read enough
    judged: np.ndarray                  # it was read enough
    gram: dict[View, np.ndarray]        # {view: [block, meter, meter]}, the products of the changes
    spread: dict[View, np.ndarray]      # {view: [meter]}, over how many blocks its changes are spread
    kids: dict[int, set[int]] = field(default_factory=dict)

    def place(self, c: int, p: int | None) -> None:
        self.parent[c] = p
        if p is not None:
            self.kids.setdefault(p, set()).add(c)

    def may_feed(self, p: int, c: int) -> bool:
        """No circle, and `p` is big enough for this one beside those it feeds already."""
        at: int | None = p
        for _ in self.ids:
            if at is None or at == c:
                break
            at = self.parent.get(at)
        under = sum(self.level[k] for k in self.kids.get(p, ()))
        return at is None and bool(self.fits[p, c]) and under + self.level[c] <= 1.05 * self.level[p] + 0.05


def _world(tree: Mapping[str, str | None], power: Mapping[str, np.ndarray], rules: Rules) -> _World:
    whole = {m: x.sum(0) if (x := np.atleast_2d(np.asarray(v, dtype=np.float32))).shape[0] == 3 else x[0] for m, v in power.items()}
    mean = {m: float(np.nanmean(x)) if not np.isnan(x).all() else 0.0 for m, x in whole.items()}
    ids = sorted(power, key=lambda m: (mean[m], m))
    n, total = len(ids), np.stack([whole[m] for m in ids])
    level, seen = np.array([mean[m] for m in ids]), ~np.isnan(total)
    fits = np.zeros((n, n), bool)
    for p in range(n):
        both = seen & seen[p]
        ok = (both & (total[p] >= 0.97 * total - 0.03)).sum(1) >= 0.9 * both.sum(1)  # without a common moment nothing speaks against it
        fits[p] = ok & (level[p] >= 0.98 * level)
        fits[p, p] = False
    judged = seen.mean(1) >= rules.present if total.shape[1] >= rules.min_steps else np.zeros(n, bool)
    three = all(np.ndim(power[m]) == 2 and np.shape(power[m])[0] == 3 for m in ids)
    gram: dict[View, np.ndarray] = {}
    for kind, data in ((WHOLE, total[:, None, :]), *(((PHASES, np.stack([np.asarray(power[m], dtype=np.float32) for m in ids])),) if three else ())):
        for lag in rules.lags if judged.any() else ():
            d = np.nan_to_num(data[:, :, lag:] - data[:, :, :-lag]).astype(np.float64)  # two meters that measure the same leave nothing for rounding
            cut = np.linspace(0, d.shape[2], rules.blocks + 1).astype(int)
            gram[kind, lag] = np.stack([(z := d[:, :, a:b].reshape(n, -1)) @ z.T for a, b in zip(cut, cut[1:])])
    moves, spread = judged.copy(), {}
    for (kind, lag), g in gram.items():
        own = np.einsum("bii->bi", g)
        spread[kind, lag] = own.sum(0) ** 2 / np.maximum((own * own).sum(0), 1e-12)
        if (kind, lag) == (WHOLE, rules.lags[0]):
            moves &= np.sqrt(own.sum(0) / total.shape[1]) > rules.still_kw
    w, at = _World(ids, {}, fits, level, moves, judged, gram, spread), {m: i for i, m in enumerate(ids)}
    for m, up in tree.items():
        if m in at:
            w.place(at[m], at.get(up) if up is not None else None)
    return w


class Slopes(NamedTuple):
    """[p, c]: how much of the change of `c` is seen in what `p` measures beyond the meters known to be under it. NaN where nothing can be said."""
    slope: np.ndarray       # beside the changes of all the smaller meters nobody placed
    error: np.ndarray       # its standard error, by leaving out one block of the time after the other
    alone: np.ndarray       # surely at least this much, when no other meter is asked


def _slopes(w: _World, view: View) -> Slopes:
    """The meters are sorted by size, so the meters that may be under `p` are the first ones of the list: one factor L of the whole system holds the
    factor of every such beginning, and all the regressions are three products."""
    n = len(w.ids)
    xs = np.array([c for c in range(n) if w.moves[c] and c not in w.parent], dtype=int)
    out = Slopes(*(np.full((n, n), np.nan) for _ in range(3)))
    if not len(xs):
        return out
    g = w.gram[view]
    rest = np.eye(n)
    for p, kids in w.kids.items():
        rest[p, list(kids)] = -1.0
    xx, xy = g[:, xs][:, :, xs], g[:, xs] @ rest.T
    smaller = np.arange(len(xs))[:, None] < np.searchsorted(xs, np.arange(n))[None, :]
    own = np.maximum(np.einsum("bii->bi", xx), 1e-12)
    scale, k = 1 / np.sqrt(own.sum(0)), len(g)

    def solve(a: np.ndarray, b: np.ndarray) -> np.ndarray:
        low = np.linalg.inv(np.linalg.cholesky(a * scale[:, None] * scale + 1e-6 * np.eye(len(xs))))
        return (low.T @ (low @ (b * scale[:, None]) * smaller)) * scale[:, None]

    def error(left: np.ndarray) -> np.ndarray:
        return np.sqrt((k - 1) / k * ((left - left.mean(0)) ** 2).sum(0))

    all_xx, all_xy, all_own = xx.sum(0), xy.sum(0), own.sum(0)
    alone = all_xy / all_own[:, None] - 3 * error((all_xy - xy) / np.maximum(all_own - own, 1e-12)[:, :, None])
    for to, got in zip(out, (solve(all_xx, all_xy), error(np.stack([solve(all_xx - a, all_xy - b) for a, b in zip(xx, xy)])), alone)):
        to[:, xs] = np.where(smaller, got, np.nan).T
        to[~w.moves] = np.nan
    return out


Seen = dict[View, Slopes]


def _fitting(w: _World, seen: Seen, rules: Rules) -> dict[int, dict[int, tuple[str, float, float]]]:
    """{meter: {a meter that may feed it: (level, slope, error) in the most exact view that says "all of it"}}, unless the whole load says otherwise:
    less of it over the same time or a longer one. A shorter time may say less: two meters that are read a minute apart do not show a short change
    at once, and a phase may say less: the two may call the wires differently. No view may say more than all of it: that is another machine, one
    that is switched together with the meter."""
    out: dict[int, dict[int, tuple[str, float, float]]] = {}
    whole = {lag: s for (kind, lag), s in seen.items() if kind == WHOLE}
    more = np.any([s.slope - 3 * s.error > 1 + rules.likely_gap for s in seen.values()], axis=0)
    denied = {lag: more | np.any([(s.slope + 3 * s.error < 1 - rules.likely_gap) | (s.slope < rules.whole_least) for x, s in whole.items() if x >= lag], axis=0)
              for lag in whole}
    for level, gap, limit, wide in ((SURE, rules.sure_gap, rules.sure_error, rules.sure_spread),
                                    (LIKELY, rules.likely_gap, rules.likely_error, rules.likely_spread)):
        found: dict[tuple[int, int], tuple[float, float]] = {}
        for view, (b, e, _) in seen.items():
            good = (np.abs(b - 1) <= gap) & (e <= limit) & (w.spread[view] >= wide) & ~denied[view[1]] & w.fits
            for p, c in np.argwhere(good):
                if (key := (int(c), int(p))) not in found or e[p, c] < found[key][0]:
                    found[key] = float(e[p, c]), float(b[p, c])
        for (c, p), (e1, b1) in found.items():
            if p not in out.get(c, {}) and w.may_feed(p, c):
                out.setdefault(c, {})[p] = level, b1, e1
    return out


def _seen_in(w: _World, seen: Seen, rules: Rules) -> dict[int, set[int]]:
    """{meter: the meters its load is surely seen in}. A board between a meter and a bigger board shows the meter as well, and so does another
    machine that is switched together with it: which of them feeds the meter is then not known."""
    out: dict[int, set[int]] = {}
    for (kind, lag), (_, _, alone) in seen.items():
        for p, c in np.argwhere((alone > rules.seen_in) & w.fits) if kind == WHOLE and lag < rules.lags[-1] else ():
            out.setdefault(int(c), set()).add(int(p))
    return out


def propose(tree: Mapping[str, str | None], power: Mapping[str, np.ndarray], modules: Mapping[str, str] | None = None, mains: Collection[str] = (),
            rules: Rules = Rules()) -> dict[str, Answer]:
    """An answer for every meter that is in `power` and not in `tree`. `tree`: {meter: the meter that feeds it, None = fed from outside}, only the
    meters somebody placed. `power`: {meter: its load in kW on one grid of 5 minutes, [steps] or [3 phases, steps], NaN where nothing was read}.
    `modules`: {meter: the measuring module it is wired to}. `mains`: the meters somebody marked as main."""
    if not power:
        return {}
    w = _world(tree, power, rules)
    out: dict[int, Answer] = {}
    while True:  # what is sure is taken out of its feeder, so the smaller meters beside it are seen better
        left = [c for c in range(len(w.ids)) if c not in w.parent]
        seen: Seen = {view: _slopes(w, view) for view in w.gram}
        fitting, elsewhere = _fitting(w, seen, rules) if seen else {}, _seen_in(w, seen, rules)
        for c in left:
            out[c] = _one(w, c, fitting.get(c, {}), elsewhere.get(c, set()), rules)
        # nobody said that this meter feeds anything: one meter that moves with it may be a coincidence, two are not
        fed = Counter(out[c].parent_id for c in left)
        boards = {w.ids[p] for p, kids in w.kids.items() if kids} | set(mains)
        for c in left:
            if (up := out[c].parent_id) is not None and up not in boards and fed[up] < 2:
                out[c] = replace(out[c], parent_id=None, level=UNKNOWN, reason="lone_feeder")
        took = False
        for c in sorted((c for c in left if out[c].level == SURE), key=lambda c: (out[c].error, c)):
            p = w.ids.index(out[c].parent_id or "")
            if w.may_feed(p, c):  # again: another one may have been put under it a moment ago
                w.place(c, p)
                took = True
        if not took:
            break
    if modules:
        _by_module(w, modules, seen.get((WHOLE, rules.lags[-1])), elsewhere, out, rules)
    if next(iter(power.values())).shape[-1] < rules.sure_steps:
        out = {c: replace(a, level=LIKELY) if a.level == SURE else a for c, a in out.items()}
    return {w.ids[c]: a for c, a in out.items()}


def _one(w: _World, c: int, fit: Mapping[int, tuple[str, float, float]], elsewhere: set[int], rules: Rules) -> Answer:
    if len(fit) != 1 or any(q < p for p in fit for q in elsewhere):  # sorted by size: a smaller one that shows it too may stand between them
        return Answer(reason="several_fit" if fit else "none_fits" if w.moves[c] else "still" if w.judged[c] else "no_data")
    [(p, (level, b, e))] = fit.items()
    if w.level[p] - w.level[c] <= max(rules.same * w.level[p], rules.same_kw):
        return Answer(reason="same_line", slope=b, error=e)
    return Answer(w.ids[p], level, "moves", b, e)


def _by_module(w: _World, modules: Mapping[str, str], hour: Slopes | None, elsewhere: Mapping[int, set[int]], out: dict[int, Answer],
               rules: Rules) -> None:
    """What the module says, where the other meters on it are all fed by one meter: a place somebody gave them, or one the measurements gave. A
    place the module gave counts for no other meter."""
    known = {**w.parent, **{c: w.ids.index(a.parent_id) for c, a in out.items() if a.parent_id is not None}}
    of: dict[str, list[int]] = {}
    for i, m in enumerate(w.ids):
        if m in modules:
            of.setdefault(modules[m], []).append(i)
    for c, a in list(out.items()):
        fed: Sequence[int] = [p for s in of.get(modules.get(w.ids[c], ""), ()) if s != c and (p := known.get(s)) is not None]
        if len(fed) < rules.siblings or len(set(fed)) != 1:
            continue
        q = fed[0]
        against = hour is not None and hour.slope[q, c] + 3 * hour.error[q, c] < rules.out_of_reach
        if a.parent_id == w.ids[q]:
            out[c] = replace(a, level=SURE, reason="moves_module", siblings=len(fed))
        elif a.parent_id is None and w.may_feed(q, c) and not against and not any(x < q for x in elsewhere.get(c, ())):
            out[c] = Answer(w.ids[q], LIKELY, "module", siblings=len(fed))
        elif a.level != SURE:
            out[c] = Answer(reason="against_module", slope=a.slope, error=a.error, siblings=len(fed))
