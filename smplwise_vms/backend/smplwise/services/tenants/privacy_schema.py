"""TENANTS-PRIVACY-BEHALF-HARDEN-2720 (R3 review L3): a database that ran an earlier text of migration 0253 - a pilot build of row
TENANTS-PRIVACY-ON-BEHALF, round 2 - recorded the number 253, so the released file never runs there again (Database.migrate goes by the
number only). Its `tenant_privacy_requests` has no `whatsapp_at`, its `notice` CHECK knows only the earlier words, and its open erasures
recorded on a resident's behalf before 0253 never got the legacy wait: every record on a resident's behalf would fail there.

The start-up step `startup_steps.ensure_tenants_privacy_schema` (after the migrations) finds such a table and rebuilds it - SQLite cannot
change a CHECK - all or nothing, in the caller's transaction:

* the table, its columns, CHECKs and indexes are made again from the migration files themselves (`*_tenants_privacy.sql` and
  `*_tenants_privacy_behalf.sql`, found by name whatever their number), so they are exactly what a fresh installation has;
* the rows are copied; the earlier notice words become the current ones - `app` -> `page`, `whatsapp` -> `whatsapp_queued` (its sending
  was never confirmed), `app_whatsapp` -> `page_whatsapp_queued`, `failed` -> `whatsapp_failed`; a row that names a WhatsApp notice
  gets `whatsapp_at` = its `created_at` (the 24-hour limit reads it);
* an open erasure recorded on the resident's behalf without a wait and without a notice (from before 0253) gets the legacy wait, as the
  released 0253 gives it (`privacy.hold_legacy`).

A database whose table is current (every installation of a released version) is only read. No table refers to this one and it has no
trigger or view, so the rebuild moves nothing else."""
from __future__ import annotations

import re
import sqlite3

TABLE = "tenant_privacy_requests"
_ASIDE = "tenant_privacy_requests_before_0253"
_CURRENT_WORD = "'page_whatsapp_limited'"  # a notice word only the released 0253 allows
_EARLIER_WORDS = ("CASE notice WHEN 'app' THEN 'page' WHEN 'whatsapp' THEN 'whatsapp_queued' WHEN 'app_whatsapp' THEN 'page_whatsapp_queued' "
                  "WHEN 'failed' THEN 'whatsapp_failed' ELSE notice END")
_EARLIER_WHATSAPP = "CASE WHEN notice IN ('whatsapp', 'app_whatsapp', 'failed') THEN created_at END"


def needs_rebuild(conn: sqlite3.Connection) -> bool:
    """True when the table ran an earlier 0253: it has 0253's columns, but not `whatsapp_at` or not the current notice words. A table
    before 0253 (the migration itself makes it right) or without the module is left alone."""
    cols = {r[1] for r in conn.execute(f"PRAGMA table_info({TABLE})")}
    if "hold_until" not in cols:
        return False
    row = conn.execute("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = ?", (TABLE,)).fetchone()
    return "whatsapp_at" not in cols or _CURRENT_WORD not in ((row[0] if row else "") or "")


def ensure_schema(conn: sqlite3.Connection) -> list[str]:
    """Rebuild the table when it ran an earlier 0253 (on `conn`'s write transaction; a failure raises and the caller's transaction rolls
    everything back). Returns what was done, for the start-up log ([] when nothing was needed)."""
    if not needs_rebuild(conn):
        return []
    held = _rebuild(conn)
    return [f"{TABLE} rebuilt after an earlier 0253 ({held} open erasure(s) recorded on a resident's behalf given the legacy wait)"]


def _migration(pattern: str) -> str:
    from ... import db

    files = sorted(db.MIGRATIONS_DIR.glob(pattern))
    if len(files) != 1:
        raise RuntimeError(f"expected one migration {pattern}, found {len(files)}")
    return files[0].read_text(encoding="utf-8")


def _rebuild(conn: sqlite3.Connection) -> int:
    from . import privacy

    base, behalf = _migration("*_tenants_privacy.sql"), _migration("*_tenants_privacy_behalf.sql")
    create = re.search(rf"^CREATE TABLE IF NOT EXISTS {TABLE} \(.*?^\);", base, re.M | re.S)
    indexes = [m.group(0) for m in re.finditer(rf"^CREATE (?:UNIQUE )?INDEX [^;]* ON {TABLE} [^;]*;", base, re.M)]
    columns = [m.group(0) for m in re.finditer(rf"^ALTER TABLE {TABLE} ADD COLUMN [^;]*;", behalf, re.M)]
    if create is None or not indexes or not columns:
        raise RuntimeError("the privacy migrations do not read as expected; the table was left as it is")
    old = {r[1] for r in conn.execute(f"PRAGMA table_info({TABLE})")}
    for (name,) in conn.execute("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = ? AND sql IS NOT NULL", (TABLE,)).fetchall():
        conn.execute(f'DROP INDEX "{name}"')  # an index keeps its name when its table is renamed: made again on the new table below
    conn.execute(f"ALTER TABLE {TABLE} RENAME TO {_ASIDE}")
    conn.execute(create.group(0).rstrip(";"))
    for statement in (*columns, *indexes):
        conn.execute(statement.rstrip(";"))
    new = [r[1] for r in conn.execute(f"PRAGMA table_info({TABLE})")]
    kept = ", ".join(c for c in new if c in old and c not in ("notice", "whatsapp_at"))
    notice = _EARLIER_WORDS if "notice" in old else "''"
    whatsapp_at = "whatsapp_at" if "whatsapp_at" in old else _EARLIER_WHATSAPP if "notice" in old else "NULL"
    conn.execute(f"INSERT INTO {TABLE} ({kept}, notice, whatsapp_at) SELECT {kept}, {notice}, {whatsapp_at} FROM {_ASIDE}")
    conn.execute(f"DROP TABLE {_ASIDE}")
    return privacy.hold_legacy(conn)
