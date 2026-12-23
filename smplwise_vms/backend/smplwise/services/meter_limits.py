"""METER-LEVEL-MEMORY-2800: a meter whose limit is probably too low.

The limit of a meter (`max_kw`, `max_flow_lph`) says what it can measure, and a reading above it waits for the next one. A meter that really measures
more proves its own pace (services/energy_counter.py); that pace is kept here until a person sets the limit, replaces the meter or corrects its ratio. One alert for each meter, and not one
for each reading. Electricity and water, the same way."""
from __future__ import annotations

import sqlite3
from collections.abc import Mapping
from typing import Any

from ..db import Database
from .timeutil import iso_from_epoch

# medium -> (table, the limit, the pace that was measured above it)
TABLES = {"electricity": ("energy_meters", "max_kw", "measured_kw"), "water": ("water_meters", "max_flow_lph", "measured_lph")}


def proven(result: Mapping[str, Mapping[str, Any]]) -> dict[str, tuple[int, float]]:
    """{meter: (when, the pace)} of the meters that proved one in this look, from `EnergyStore.apply`."""
    return {ext: r["proven"] for ext, r in result.items() if r.get("proven")}


def record(db: Database, medium: str, paces: Mapping[str, tuple[int, float]]) -> None:
    """Keep the highest pace, since the first one that was above the limit."""
    if not paces:
        return
    table, limit, measured = TABLES[medium]
    with db.connection(label=f"{medium}.meter.pace") as conn:
        conn.executemany(f"""UPDATE {table} SET measured_at = CASE WHEN {measured} > {limit} THEN measured_at ELSE ? END, {measured} = MAX(COALESCE({measured}, 0), ?)
                             WHERE id = ? AND {limit} < ?""", [(iso_from_epoch(ts), round(pace, 1), ext, pace) for ext, (ts, pace) in paces.items()])


def too_low(conn: sqlite3.Connection) -> list[sqlite3.Row]:
    """The electricity meters in use that measured more than their limit."""
    return conn.execute("SELECT id, display_name, max_kw, measured_kw, measured_at FROM energy_meters WHERE status = 'active' AND measured_kw > max_kw ORDER BY measured_at DESC, id DESC").fetchall()
