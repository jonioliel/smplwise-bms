"""JOBS-FAIL-SILENT-2820: which work in the background keeps failing. Until now a step that failed left a line in the server's log and nothing else:
leak alerts, automatic bills and reminders could be off for weeks with every screen green.

Kept in memory only, since the start of the process: when a job last did its work, and how many times it has failed in a row. After `MANY` failures the
health page says in plain words what does not happen (services/health_report.background_jobs_check): an orange warning there, never the top banner.

A job that looks at its own clock (once in a quarter of an hour, once a day) answers None while it is not due. That is no success: it says nothing about
the work. Such a job is registered with `idle` (services/janitors.Step), and only an answer that is not None ends its failures.

`alone` is the guard of one item in such a job (a meter, a generator): what it wrote is taken back, and the items after it go on."""
from __future__ import annotations

import contextlib
import logging
import sqlite3
import threading
import time
from collections.abc import Callable, Iterable, Iterator
from dataclasses import dataclass
from typing import TypeVar

from ..test_reset import register_reset

T = TypeVar("T")

MANY = 3  # failures in a row, before anybody is told


@dataclass(frozen=True)
class Record:
    done_at: float | None = None  # the last time the work was done
    failures: int = 0             # in a row, since then
    since: float | None = None    # the first of them


class Jobs:
    """(job, item) -> Record. An item is one meter of a job that goes over the meters; "" is the job itself."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._all: dict[tuple[str, str], Record] = {}

    def done(self, job: str, item: str = "", at: float | None = None) -> None:
        with self._lock:
            self._all[(job, item)] = Record(time.time() if at is None else at)

    def failed(self, job: str, item: str = "", at: float | None = None) -> None:
        now = time.time() if at is None else at
        with self._lock:
            was = self._all.get((job, item), Record())
            self._all[(job, item)] = Record(was.done_at, was.failures + 1, now if was.since is None else was.since)

    def only(self, job: str, items: Iterable[str]) -> None:
        """The items the job has now: one that was deleted is not told for ever."""
        keep = set(items)
        with self._lock:
            for key in [k for k in self._all if k[0] == job and k[1] and k[1] not in keep]:
                del self._all[key]

    def get(self, job: str, item: str = "") -> Record:
        with self._lock:
            return self._all.get((job, item), Record())

    def failing(self) -> dict[tuple[str, str], Record]:
        with self._lock:
            return {k: r for k, r in self._all.items() if r.failures >= MANY}

    def reset(self) -> None:
        with self._lock:
            self._all.clear()


JOBS = Jobs()


def everybody(exc: BaseException) -> bool:
    """An error that is not of one item: the database is held by another. The next item would wait for it as long again, so the pass ends."""
    return isinstance(exc, sqlite3.OperationalError) and any(w in str(exc) for w in ("locked", "busy"))


@contextlib.contextmanager
def alone(conn: sqlite3.Connection, job: str, item: str, out: dict[str, int], log: logging.Logger) -> Iterator[list[str]]:
    """What is done for one item. When it fails nothing of it is kept, neither in the database nor in the numbers of `out`; it is in the log, it is
    counted (`out["failed"]`, `JOBS`), and the items after it go on. It gives a list: the parts of the work that failed on their own (`tried`). With one
    in it what was written is kept, and the item is counted as one that failed."""
    part: list[str] = []
    before = dict(out)
    conn.execute("SAVEPOINT one_item")
    try:
        yield part
    except Exception as exc:  # noqa: BLE001 - one item never stops the others
        conn.execute("ROLLBACK TO one_item")
        conn.execute("RELEASE one_item")
        if everybody(exc):
            raise
        out.clear()
        out.update(before)
        out["failed"] = out.get("failed", 0) + 1
        JOBS.failed(job, item)
        log.warning("%s: %s failed and was skipped", job, item, exc_info=True)
        return
    conn.execute("RELEASE one_item")
    if part:
        out["failed"] = out.get("failed", 0) + 1
        JOBS.failed(job, item)
    else:
        JOBS.done(job, item)


def tried(part: list[str], name: str, item: str, log: logging.Logger, read: Callable[[], T]) -> T | None:
    """What one part of the work reads, or None when that failed: `name` is then in `part`, and the other parts of the same item go on without it.
    Only for a read: what is written is under `alone`."""
    try:
        return read()
    except Exception as exc:  # noqa: BLE001 - one part never stops the others
        if everybody(exc):
            raise
        part.append(name)
        log.warning("%s: %s failed and was skipped", name, item, exc_info=True)
        return None


register_reset(__name__, ("JOBS",), JOBS.reset)
