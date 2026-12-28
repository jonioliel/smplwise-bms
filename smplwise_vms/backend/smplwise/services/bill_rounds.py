"""BILLS-TIME-BUDGET-2830: the automatic bills in the housekeeping pass, a part of them at a time.

A round of a kind (bill_ledger.auto_round) reads the waiting drafts again and makes the bills that are due. One draft over a meter that is read every
minute is about a second of work, so a round over fifty of them took more than a minute, in the one thread of the housekeeping: leak alerts, the
schedules of the committee and the end of a manual recording waited for it. A pass now gives a round `TURN_S` seconds and goes on with everything
else; the next pass goes on with the same round from the bill it stopped at. A round is the same work in the same order as before, only with
pauses, and a pause is always between two bills: never inside a transaction, a connection or the computation of one bill, so one very large bill
can still take longer than a turn.

The round is kept in memory only. After a restart, or a long pause (a demo ran, the module was off), a new one begins: every bill is checked again when
it is made, and what is written of it is written with its run row, so that nothing is made twice."""
from __future__ import annotations

import time
from collections.abc import Generator
from dataclasses import dataclass
from typing import TypeVar

from ..test_reset import register_reset

T = TypeVar("T")

TURN_S = 10.0    # of one kind, in one pass
PAUSE_S = 600.0  # a round nobody went on with for longer is dropped: what it found when it began is old


@dataclass
class _Round:
    steps: Generator[None, None, object]
    seen: float


_ROUNDS: dict[tuple[str, str], _Round] = {}  # (kind, path of the database) -> the round that is not finished


def whole(steps: Generator[None, None, T]) -> T:
    """All of it now."""
    while True:
        try:
            next(steps)
        except StopIteration as end:
            return end.value


def running(kind: str, path: str) -> bool:
    """A round of this kind stopped in the middle. The next one begins only after it."""
    r = _ROUNDS.get((kind, path))
    if r is not None and time.monotonic() - r.seen > PAUSE_S:
        del _ROUNDS[(kind, path)]
        r.steps.close()
        return False
    return r is not None


def begin(kind: str, path: str, steps: Generator[None, None, object]) -> None:
    _ROUNDS[(kind, path)] = _Round(steps, time.monotonic())


def turn(kind: str, path: str) -> object | None:
    """Goes on with the round until `TURN_S` passed, one bill at least. What the round returns when it ended, None when there is more to do: for the
    list of the jobs (services/background_jobs.py) that is no success yet. A failure of the round is raised here, and ends it."""
    r = _ROUNDS.pop((kind, path))  # an error, or the end: it is not there any more
    until = time.monotonic() + TURN_S
    while True:
        try:
            next(r.steps)
        except StopIteration as end:
            return end.value
        if time.monotonic() >= until:
            r.seen = time.monotonic()
            _ROUNDS[(kind, path)] = r
            return None


register_reset(__name__, ("_ROUNDS",), _ROUNDS.clear)
