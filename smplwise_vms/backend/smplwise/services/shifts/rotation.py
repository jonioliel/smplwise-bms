"""SHIFT-ROSTER-2820: who stands where on a day (contract, section 5). Pure: the same pattern and day always give the same people.

A pattern is {parts: [{key, start, end, need}], order: [user id | None], rotate_days, days, anchor_day}. The places of all parts, in the order of the
parts, and the free places between them make a ring. Every `rotate_days` days everybody moves one place forward: morning, evening, night, free. The
next person in `order` follows the one before, so a single long duty simply runs down the list. Free places stand after the last part first: a night is
followed by a free turn whenever there is one."""
from __future__ import annotations

import datetime as dt
from typing import Any

from .clock import weekday

Pattern = dict[str, Any]


def ring(parts: list[dict[str, Any]], size: int) -> list[str | None]:
    """The places: a part's key, or None for a free one. Never fewer than the parts need."""
    gaps = [0] * len(parts)
    for i in range(max(0, size - sum(p["need"] for p in parts))):
        gaps[-1 - i % len(parts)] += 1
    return [k for p, gap in zip(parts, gaps) for k in [p["key"]] * p["need"] + [None] * gap]


def _turn(p: Pattern, day: dt.date) -> int:
    return (day - dt.date.fromisoformat(p["anchor_day"])).days // p["rotate_days"]


def seats(p: Pattern, day: dt.date) -> list[tuple[str | None, str | None]]:
    """Every place of the ring with the person who stands there on `day`: (part key or None, user id or None)."""
    r = ring(p["parts"], len(p["order"]))
    order = [*p["order"], *[None] * (len(r) - len(p["order"]))]
    turn = _turn(p, day)
    return [(key, order[(turn - i) % len(r)]) for i, key in enumerate(r)]


def people_on(p: Pattern, day: dt.date) -> dict[str, list[str]]:
    """part key -> the people of the rotation on `day`; empty on a weekday the pattern leaves out."""
    if weekday(day) not in p["days"]:
        return {}
    out: dict[str, list[str]] = {part["key"]: [] for part in p["parts"]}
    for key, who in seats(p, day):
        if key is not None and who is not None:
            out[key].append(who)
    return out


def _seated(p: Pattern, day: dt.date, parts: list[dict[str, Any]], size: int, fixed: dict[str, list[str]], gone: set[str]) -> Pattern:
    """A new version whose people stand on `day` as before, except for the parts in `fixed`. Who loses a place gets a free one while there is one."""
    old = [(k, w) for k, w in seats(p, day) if w is not None and w not in gone]
    r = ring(parts, size)
    taken: list[str | None] = [None] * len(r)
    placed: set[str] = {w for v in fixed.values() for w in v}

    def put(key: str | None, people: list[str]) -> list[str]:
        spots = [i for i, k in enumerate(r) if k == key and taken[i] is None]
        for i, w in zip(spots, people):
            taken[i] = w
            placed.add(w)
        return people[len(spots):]

    for key, people in fixed.items():
        put(key, people)
    for key in dict.fromkeys(r):
        if key not in fixed:
            put(key, [w for k, w in old if k == key and w not in placed])
    rest = [w for _k, w in old if w not in placed]
    rest = put(None, rest)
    for key in dict.fromkeys(k for k in r if k is not None and k not in fixed):
        rest = put(key, rest)
    turn = _turn(p, day)
    order: list[str | None] = [None] * len(r)
    for i, w in enumerate(taken):
        order[-i % len(r)] = w
    anchor = dt.date.fromisoformat(p["anchor_day"]) + dt.timedelta(days=turn * p["rotate_days"])
    return {**p, "parts": parts, "order": order, "anchor_day": anchor.isoformat()}


def onward(p: Pattern, day: dt.date, part: str, people: list[str], need: int) -> Pattern:
    """The version from `day` on in which `part` has `people` and the number `need`; the other parts keep their people of that day. More people than
    the number stay outside the version: the caller adds them to the one slot."""
    parts = [{**x, "need": need} if x["key"] == part else dict(x) for x in p["parts"]]
    now = seats(p, day)
    there = {w for k, w in now if k == part and w is not None}
    known = {w for _k, w in now if w is not None}
    people = people[:need]
    new = [w for w in people if w not in known]
    open_places = sum(1 for _k, w in now if w is None)
    grow = max(0, len(new) - len(there - set(people)) - open_places)
    # one who replaces another gives them the place they had
    leaving, coming = [w for k, w in now if k == part and w is not None and w not in people], [w for w in people if w not in there]
    fixed = {part: people}
    exchange = {**dict(zip(coming, leaving)), **dict(zip(leaving, coming))}
    q = {**p, "order": [exchange.get(w, w) for w in p["order"]]}
    return _seated(q, day, parts, max(len(p["order"]) + grow, sum(x["need"] for x in parts)), fixed, set())


def without(p: Pattern, day: dt.date, user_id: str) -> Pattern:
    """The version from `day` on without the person and without their place."""
    return _seated(p, day, [dict(x) for x in p["parts"]], max(1, len(p["order"]) - 1), {}, {user_id})


def exchanged(p: Pattern, user_id: str, other: str | None) -> Pattern:
    """`other` (or an open place) stands where the person stood; when `other` already has a place it is left open."""
    return {**p, "order": [other if w == user_id else None if other is not None and w == other else w for w in p["order"]]}


def joined(p: Pattern, day: dt.date, people: list[str]) -> Pattern:
    """The version from `day` on with more people: in the open places first, then in new places. The others stand on that day as before."""
    order, more = list(p["order"]), list(people)
    for i, w in enumerate(order):
        if w is None and more:
            order[i] = more.pop(0)
    q = {**p, "order": order}
    return _seated({**q, "order": [*order]}, day, [dict(x) for x in p["parts"]], len(order) + len(more), {None: more} if more else {}, set())  # type: ignore[dict-item]
