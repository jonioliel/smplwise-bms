"""Deleting what is past its time while others write (HISTORY-DELETE-2800).

One `DELETE ... WHERE at < ?` holds the write lock for all of its rows and for the end of its commit. A housekeeping pass normally finds a few
rows, but after the add-on was off for hours, or when a person shortens a retention setting, it finds a hundred thousand - and whoever saves
something meanwhile gets "database is locked" after 10 seconds.

So a pass looks up without a lock what is old and deletes one or two parts of at most ROWS rows, each in a transaction of its own; the rest
waits for the next pass, 30 seconds later. The janitor's checkpoint at the end of the pass copies the pages into the file, outside the lock. No
checkpoint between the parts: each one waits for the disk, and the next writer waits for the disk again, inside the lock. What all the tables
change in one pass has to stay well under db.WAL_COPY_PAGES, where a commit would start to copy by itself; `rows` and `parts` of each table
come from the pages that were measured (docs/changes/HISTORY-DELETE-2800.md)."""
from __future__ import annotations

import sqlite3
from typing import Any, Callable, Sequence

from .db import Database

ROWS = 500      # of one write transaction, at most
LOOK = 10_000   # old rows a pass chooses from when it takes those that lie together


def delete_found(db: Database, table: str, find: Callable[[sqlite3.Connection, int], list[int]], *, label: str, still: str = "", args: Sequence[Any] = (), rows: int = ROWS, parts: int = 1) -> tuple[int, bool]:
    """One pass: delete the rows of `table` that `find(conn, limit)` names (row ids), as long as they are `still` so (an SQL condition with
    its `args`): (how many went, True = nothing is left). Not durable by itself: what a power cut takes back is found again."""
    with db.connection(mode="read", label=f"{label}.look") as conn:
        ids = find(conn, rows * parts)
    removed = 0
    for i in range(0, len(ids), rows):
        with db.connection(durable=False, label=label) as conn:
            removed += conn.executemany(f"DELETE FROM {table} WHERE rowid = ?{still and ' AND ' + still}", [(k, *args) for k in ids[i:i + rows]]).rowcount
    return removed, len(ids) < rows * parts


def delete(db: Database, table: str, column: str, before: Any, *, label: str, also: str = "", args: Sequence[Any] = (), near: str = "", rows: int = ROWS, parts: int = 1) -> tuple[int, bool]:
    """One pass over the rows whose `column` (it needs an index) is less than `before` (and `also`, with its `args`), see `delete_found`.
    `near`: the column by which the rows lie together in the table's largest index; a pass that takes its rows in that order changes fewer
    pages. A row that was given a new time after it was looked up stays."""
    oldest = f"SELECT rowid AS k{near and ', ' + near} FROM {table} WHERE {column} < ?{also and ' AND ' + also} ORDER BY {column} LIMIT ?"

    def find(conn: sqlite3.Connection, limit: int) -> list[int]:
        if not near:
            return [r[0] for r in conn.execute(oldest, (before, *args, limit))]
        return [r[0] for r in conn.execute(f"SELECT k FROM ({oldest}) ORDER BY {near}, k LIMIT ?", (before, *args, max(LOOK, limit), limit))]

    return delete_found(db, table, find, label=label, still=f"{column} < ?", args=(before,), rows=rows, parts=parts)
