"""Deleting what is past its time while others write (HISTORY-DELETE-2800).

One `DELETE ... WHERE at < ?` holds the write lock for all of its rows, and its commit holds it longer still: SQLite then copies the changed
pages into the database file (the checkpoint) and waits for the disk. A housekeeping pass normally finds a few rows, but after the add-on was
off for hours, or when a person shortens a retention setting, it finds a hundred thousand - and whoever saves something meanwhile gets
"database is locked" after 10 seconds.

So a pass looks up without a lock what is old and deletes a few parts of at most ROWS rows, each in a transaction of its own; the rest waits for
the next pass, 30 seconds later. The parts of one pass stay under the 1000 changed pages at which a commit starts a checkpoint - the commit of
whoever writes next. More passes in a row, or a checkpoint after every part, are worse than the one long delete on a busy disk: every
checkpoint waits for the disk, and a writer may have to wait with it (docs/changes/HISTORY-DELETE-2800.md)."""
from __future__ import annotations

import sqlite3
from typing import Any, Callable, Sequence

from .db import Database

ROWS = 500      # of one write transaction
LOOK = 10_000   # old rows a pass chooses from when it takes those that lie together


def delete_found(db: Database, table: str, find: Callable[[sqlite3.Connection, int], list[int]], *, label: str, still: str = "", args: Sequence[Any] = (), parts: int = 1) -> tuple[int, bool]:
    """One pass: delete the rows of `table` that `find(conn, limit)` names (row ids), as long as they are `still` so (an SQL condition with
    its `args`): (how many went, True = nothing is left). Not durable by itself: what a power cut takes back is found again."""
    with db.connection(mode="read", label=f"{label}.look") as conn:
        ids = find(conn, ROWS * parts)
    removed = 0
    for i in range(0, len(ids), ROWS):
        with db.connection(durable=False, label=label) as conn:
            conn.execute("PRAGMA wal_autocheckpoint=0")  # else the commit may do the checkpoint, before anybody else may write
            removed += conn.executemany(f"DELETE FROM {table} WHERE rowid = ?{still and ' AND ' + still}", [(k, *args) for k in ids[i:i + ROWS]]).rowcount
    if len(ids) < ROWS * parts:
        return removed, True
    db.checkpoint()  # a full pass: its pages go into the file now, while others may write, and not at the next commit of somebody else
    return removed, False


def delete(db: Database, table: str, column: str, before: Any, *, label: str, also: str = "", args: Sequence[Any] = (), near: str = "", parts: int = 1) -> tuple[int, bool]:
    """One pass over the rows whose `column` (it needs an index) is less than `before` (and `also`, with its `args`), see `delete_found`.
    `near`: the column by which the rows lie together in the table's largest index; a pass that takes its rows in that order changes fewer
    pages. A row that was given a new time after it was looked up stays."""
    oldest = f"SELECT rowid AS k{near and ', ' + near} FROM {table} WHERE {column} < ?{also and ' AND ' + also} ORDER BY {column} LIMIT ?"

    def find(conn: sqlite3.Connection, limit: int) -> list[int]:
        if not near:
            return [r[0] for r in conn.execute(oldest, (before, *args, limit))]
        return [r[0] for r in conn.execute(f"SELECT k FROM ({oldest}) ORDER BY {near}, k LIMIT ?", (before, *args, max(LOOK, limit), limit))]

    return delete_found(db, table, find, label=label, still=f"{column} < ?", args=(before,), parts=parts)
