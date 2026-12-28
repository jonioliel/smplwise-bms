"""PEOPLE-WRITES-OPEN-2830: how many writes to people were sent to WisKey and still have no clear answer, and since when.

READ ONLY. Nothing here sends, settles, retries or closes a write: it counts what the two records already hold.

- `intercom_write_ops` (services/intercom_write_journal.py): every person write of the regular channel. A write that went out over the
  direct connection passes the same per-person gate, so it has a row here too; such a pair is one write and is counted as direct.
- the lineage of the direct join (services/wiskey_write_lineage.py): the signed writes of the direct connection. The third record of the
  code, `wiskey_service_write_journal`, is not wired in the product (tests/test_fix_wiskey2_2570.py, WA2-05), so it is not read.

A write that went out less than GRACE_S ago is on its way, not open. Counts and one time only: no person, id, name or value leaves here."""
from __future__ import annotations

import sqlite3
import time
from typing import Any

from .intercom_write_journal import HOLD_S
from .timeutil import epoch_or_none

GRACE_S = HOLD_S  # as long as the journal itself allows a call to be out
PAIR_S = 90.0  # the two records of one direct write are made seconds apart

Row = tuple[str | None, float]  # (the person, None for one that has no id yet; when it went out)


def _regular(conn: sqlite3.Connection, before: float) -> list[Row]:
    rows = conn.execute("SELECT target, started_ts FROM intercom_write_ops WHERE state IN ('dispatched', 'unknown') AND started_ts <= ?",
                        (before,)).fetchall()
    return [(r[0][len("person:"):] if r[0].startswith("person:") else None, float(r[1])) for r in rows]


def _signed(before: float) -> list[Row] | None:
    """None: the join is installed and its lineage could not be read. No join: nothing was ever signed by it in this process."""
    from . import wiskey_direct_join

    join = wiskey_direct_join.installed()
    if join is None:
        return []
    if join.lineage is None:
        return None
    try:
        out = [(i.target_ref, epoch_or_none(i.created_at) or 0.0) for i in join.lineage.open_intents()]
    except Exception:  # noqa: BLE001 - closed or being replaced: "not read" is said, never a zero
        return None
    return [r for r in out if r[1] <= before]


def _without(rows: list[Row], direct: list[Row]) -> list[Row]:
    """`rows` less the ones that are the second record of a write in `direct`; each direct write takes one row at most."""
    left = list(rows)
    for person, at in direct:
        twin = min((r for r in left if r[0] == person and abs(r[1] - at) <= PAIR_S), key=lambda r: abs(r[1] - at), default=None)
        if twin is not None:
            left.remove(twin)
    return left


def view(conn: sqlite3.Connection, now: float | None = None) -> dict[str, Any]:
    """`{regular, direct, since_ts}`: `direct` is None when its record could not be read; `since_ts` is the oldest open write, None when
    there is none."""
    before = (time.time() if now is None else now) - GRACE_S
    direct = _signed(before)
    regular = _without(_regular(conn, before), direct or [])
    times = [at for _p, at in regular + (direct or []) if at > 0]
    return {"regular": len(regular), "direct": None if direct is None else len(direct), "since_ts": min(times) if times else None}
