"""Deleting what is past its time while others write (HISTORY-DELETE-2800).

One `DELETE ... WHERE at < ?` holds the write lock for all of its rows and for the end of its commit. A housekeeping pass normally finds a few
rows, but after the add-on was off for hours, or when a person shortens a retention setting, it finds a hundred thousand - and whoever saves
something meanwhile gets "database is locked" after 10 seconds.

So a pass looks up without a lock what is old and deletes a few parts of ROWS rows, each in a transaction of its own, so everybody else gets a
turn in between; the rest waits for the next pass, 30 seconds later. The parts are small because a row changes about one page of its own, and
on a busy disk the kernel slows the write down inside the lock. What a part needs is read right before it, without the lock: most of these
pages were not touched for a month, and on a busy disk reading them took seconds. When one part was slow all the same, the disk has no room:
the pass ends there, because ten slow parts in a row are worse for everybody than one long deletion. The janitor's checkpoint at the end of the pass copies the
pages into the file, outside the lock. No checkpoint between the parts: each one waits for the disk, and so does the next writer, inside the
lock (docs/changes/HISTORY-DELETE-2800.md)."""
from __future__ import annotations

import sqlite3
import time
from typing import Any, Callable, Sequence

from .db import Database

ROWS = 100      # of one write transaction
PARTS = 5       # of one pass over a table, unless it says otherwise
SLOW = 0.25     # seconds: a part that held the write lock for longer ends its pass
LOOK = 10_000   # old rows a pass chooses from when it takes those that lie together


def _read_ahead(conn: sqlite3.Connection, table: str, ids: Sequence[int]) -> None:
    """Read the rows and their places in the table's indexes, so that the deletion finds these pages in memory."""
    indexes = [(name, partial, [c[0] for c in conn.execute("SELECT name FROM pragma_index_info(?)", (name,))])
               for name, partial in conn.execute("SELECT name, partial FROM pragma_index_list(?)", (table,)).fetchall()]
    for k in ids:
        cur = conn.execute(f"SELECT * FROM {table} WHERE rowid = ?", (k,))
        row = cur.fetchone()
        if row is None:
            continue
        value = dict(zip((c[0] for c in cur.description), row))
        for name, partial, columns in indexes:
            if None in columns or (partial and any(value[c] is None for c in columns)):
                continue  # an index on an expression, or a row that is not in it
            where = " AND ".join(f"{c} {'IS' if value[c] is None else '='} ?" for c in columns)
            try:
                conn.execute(f"SELECT 1 FROM {table} INDEXED BY {name} WHERE {where} AND rowid = ?", (*(value[c] for c in columns), k)).fetchone()
            except sqlite3.OperationalError:  # a partial index with another condition: the deletion reads it itself
                continue


def delete_found(db: Database, table: str, find: Callable[[sqlite3.Connection, int], list[int]], *, label: str, still: str = "", args: Sequence[Any] = (), parts: int = PARTS) -> tuple[int, bool]:
    """One pass: delete the rows of `table` that `find(conn, limit)` names (row ids), as long as they are `still` so (an SQL condition with
    its `args`): (how many went, True = nothing is left). Not durable by itself: what a power cut takes back is found again."""
    with db.connection(mode="read", label=f"{label}.look") as conn:
        ids = find(conn, ROWS * parts)
    if ids:
        db.read_wal()
    removed = 0
    for i in range(0, len(ids), ROWS):
        part = ids[i:i + ROWS]
        with db.connection(mode="read", label=f"{label}.look") as conn:
            _read_ahead(conn, table, part)
        with db.connection(durable=False, label=label) as conn:
            started = time.monotonic()
            removed += conn.executemany(f"DELETE FROM {table} WHERE rowid = ?{still and ' AND ' + still}", [(k, *args) for k in part]).rowcount
        if time.monotonic() - started > SLOW and i + ROWS < len(ids):
            return removed, False
    return removed, len(ids) < ROWS * parts


def delete(db: Database, table: str, column: str, before: Any, *, label: str, also: str = "", args: Sequence[Any] = (), near: str = "", parts: int = PARTS) -> tuple[int, bool]:
    """One pass over the rows whose `column` (it needs an index) is less than `before` (and `also`, with its `args`), see `delete_found`.
    `near`: the column by which the rows lie together in the table's largest index; a pass that takes its rows in that order changes fewer
    pages. A row that was given a new time after it was looked up stays."""
    oldest = f"SELECT rowid AS k{near and ', ' + near} FROM {table} WHERE {column} < ?{also and ' AND ' + also} ORDER BY {column} LIMIT ?"

    def find(conn: sqlite3.Connection, limit: int) -> list[int]:
        if not near:
            return [r[0] for r in conn.execute(oldest, (before, *args, limit))]
        return [r[0] for r in conn.execute(f"SELECT k FROM ({oldest}) ORDER BY {near}, k LIMIT ?", (before, *args, max(LOOK, limit), limit))]

    return delete_found(db, table, find, label=label, still=f"{column} < ?", args=(before,), parts=parts)
