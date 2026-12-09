"""The database and storage card of the storage screen (RECDB-CARD-2600; HA 2026.12 capabilities plan, item 6).

What the card shows, and what each number costs:
- the database file and its write-ahead log on the add-on's disk, the page size, the page count and the free-list pages (space the
  database holds but does not use; VACUUM would give it back) - PRAGMAs and two stat() calls, read on every request;
- the breakdown by table (an index counts towards its table) and the sizes of the add-on's data folders (plans, event pictures,
  backups, exports, imported evidence) - this reads every database page (`dbstat`) and walks the folders, so it is computed once,
  kept in memory and recomputed only when an administrator presses "recompute" (`recompute`). Review fixes (Fable 09.12, finding 10):
  one run at a time (`_run_lock`); a caller that arrives while a run is in progress - a second "recompute", or the first GETs after a
  start - waits for that run and answers its result instead of starting another;
- "what takes the most": the largest tables and folders in one list.

`dbstat` is an optional SQLite module. A build without it (the Windows CPython of a developer PC, for one) answers the breakdown
with row counts instead (`method: "rows"`, `bytes` null per table) - never a made-up size. Nothing here writes to the database:
no VACUUM, no ANALYZE, no delete."""
from __future__ import annotations

import datetime as dt
import sqlite3
import threading
from pathlib import Path
from typing import Any

from ..config import Settings
from ..test_reset import register_reset
from .timeutil import UTC, iso_utc

TOP_TABLES = 8  # the card's breakdown rows; the rest is one "other" figure
TOP_CONSUMERS = 5

_state: dict[str, Any] = {"tables": None, "method": None, "computed_at": None, "folders": None, "computations": 0}
_lock = threading.Lock()
_run_lock = threading.Lock()  # one breakdown run at a time (review fixes, Fable 09.12, finding 10)


def _folders(settings: Settings) -> dict[str, Path]:
    """The add-on's data folders the health report already measures (services/health_report._storage_check), by key."""
    return {"plans": settings.plans_dir, "thumbs": settings.data_dir / "thumbs", "backups": settings.data_dir / "backups",
            "exports": settings.data_dir / "exports", "imported": settings.data_dir / "imported"}


def _size(p: Path) -> int:
    try:
        return p.stat().st_size if p.exists() else 0
    except OSError:
        return 0


def _owner_of(conn: sqlite3.Connection) -> dict[str, str]:
    """object name -> the table it belongs to (an index -> its table; a table -> itself; the schema table -> sqlite_master)."""
    out = {"sqlite_master": "sqlite_master", "sqlite_schema": "sqlite_master"}
    for r in conn.execute("SELECT name, tbl_name FROM sqlite_master WHERE type IN ('table', 'index')").fetchall():
        out[r[0]] = r[1]
    return out


def table_bytes(conn: sqlite3.Connection) -> list[dict[str, Any]]:
    """Bytes per table from `dbstat` (indexes folded into their table), largest first. Raises sqlite3.OperationalError when the
    SQLite build has no dbstat module."""
    owner = _owner_of(conn)
    try:  # SQLite >= 3.31: one row per object, no per-page rows
        rows = conn.execute("SELECT name, pgsize FROM dbstat WHERE aggregate = TRUE").fetchall()
    except sqlite3.OperationalError as exc:
        if "no such table" in str(exc).lower():
            raise
        rows = conn.execute("SELECT name, SUM(pgsize) FROM dbstat GROUP BY name").fetchall()
    sizes: dict[str, int] = {}
    for name, pgsize in rows:
        table = owner.get(name, name)
        sizes[table] = sizes.get(table, 0) + int(pgsize or 0)
    return [{"table": t, "bytes": b, "rows": None} for t, b in sorted(sizes.items(), key=lambda kv: (-kv[1], kv[0]))]


def table_rows(conn: sqlite3.Connection) -> list[dict[str, Any]]:
    """The fallback without dbstat: rows per table, most rows first; `bytes` stays null (no size is guessed)."""
    out = []
    for (name,) in conn.execute("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").fetchall():
        try:
            n = conn.execute(f'SELECT COUNT(*) FROM "{name.replace(chr(34), chr(34) * 2)}"').fetchone()[0]
        except sqlite3.Error:
            continue  # a virtual table whose module is not loaded here
        out.append({"table": name, "bytes": None, "rows": int(n)})
    out.sort(key=lambda r: (-r["rows"], r["table"]))
    return out


def breakdown(conn: sqlite3.Connection) -> tuple[list[dict[str, Any]], str]:
    try:
        return table_bytes(conn), "dbstat"
    except sqlite3.OperationalError:
        return table_rows(conn), "rows"


def folder_sizes(settings: Settings) -> list[dict[str, Any]]:
    from .health_report import _dir_size

    out = [{"name": k, "bytes": _dir_size(p)} for k, p in _folders(settings).items()]
    out.sort(key=lambda f: (-f["bytes"], f["name"]))
    return out


def _generation() -> int:
    """How many runs have ended (read when a caller arrives: a different number once it holds the run lock = a run ended meanwhile)."""
    with _lock:
        return int(_state["computations"])


def recompute(settings: Settings, conn: sqlite3.Connection, now: dt.datetime | None = None) -> dict[str, Any]:
    """Read every page (or count every row) and walk the data folders again, then answer the summary. One run at a time: a caller
    that arrives while a run is in progress answers that run's result (single flight) instead of reading every page again."""
    seen = _generation()
    with _run_lock:
        if _generation() == seen:
            tables, method = breakdown(conn)
            folders = folder_sizes(settings)
            with _lock:
                _state.update({"tables": tables, "method": method, "folders": folders, "computed_at": iso_utc(now or dt.datetime.now(UTC))})
                _state["computations"] += 1
    return summary(settings, conn, now=now)


def summary(settings: Settings, conn: sqlite3.Connection, now: dt.datetime | None = None) -> dict[str, Any]:
    """The card: live file / page figures plus the kept breakdown (computed once on the first call)."""
    with _lock:
        have = _state["computed_at"] is not None
    if not have:
        return recompute(settings, conn, now=now)
    page_size = int(conn.execute("PRAGMA page_size").fetchone()[0])
    page_count = int(conn.execute("PRAGMA page_count").fetchone()[0])
    free_pages = int(conn.execute("PRAGMA freelist_count").fetchone()[0])
    db_path = Path(settings.db_path)
    with _lock:
        tables = list(_state["tables"] or [])
        folders = list(_state["folders"] or [])
        method = _state["method"]
        computed_at = _state["computed_at"]
    unused = free_pages * page_size
    total = page_count * page_size
    shown, rest = tables[:TOP_TABLES], tables[TOP_TABLES:]
    other = {"tables": len(rest), "bytes": sum(r["bytes"] or 0 for r in rest) if method == "dbstat" else None,
             "rows": sum(r["rows"] or 0 for r in rest) if method == "rows" else None}
    return {
        "generated_at": iso_utc(now or dt.datetime.now(UTC)),
        "db_bytes": _size(db_path), "wal_bytes": _size(Path(f"{db_path}-wal")),
        "page_size": page_size, "page_count": page_count, "free_pages": free_pages,
        "unused_bytes": unused, "unused_pct": round(100 * unused / total, 1) if total else 0.0,
        "method": method, "computed_at": computed_at,
        "tables": shown, "tables_total": len(tables), "other": other,
        "folders": folders, "top": top_consumers(tables, folders, method, _size(db_path)),
    }


def top_consumers(tables: list[dict[str, Any]], folders: list[dict[str, Any]], method: str | None, db_bytes: int) -> list[dict[str, Any]]:
    """The largest tables and folders in one list. Without table sizes (method "rows") the database counts as one item."""
    items = [{"kind": "table", "name": t["table"], "bytes": int(t["bytes"])} for t in tables if method == "dbstat" and t["bytes"]]
    if method != "dbstat" and db_bytes:
        items.append({"kind": "database", "name": "database", "bytes": db_bytes})
    items += [{"kind": "folder", "name": f["name"], "bytes": int(f["bytes"])} for f in folders if f["bytes"]]
    items.sort(key=lambda i: (-i["bytes"], i["kind"], i["name"]))
    return items[:TOP_CONSUMERS]


def _reset_for_tests() -> None:
    """Test seam: a fresh process has computed nothing (smplwise.test_reset; product code never calls it)."""
    with _lock:
        _state.clear()
        _state.update({"tables": None, "method": None, "computed_at": None, "folders": None, "computations": 0})


register_reset(__name__, ("_state",), _reset_for_tests)  # CR-SINGLETON-RESETS-2460 (tests/test_singletons_registered.py)
