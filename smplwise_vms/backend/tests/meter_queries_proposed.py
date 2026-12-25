"""METER-QUERIES-2830: the reads this row proposes, as they would be. The product does not have them: `as_proposed` puts them in for the
length of a measurement and of a comparison (tests/test_meter_queries_2830.py).

Nothing is worked out in another way. The same rows are asked for all the meters at once, and the same functions add them:

- which meters have a calibration or a corrected ratio is one question each. Every other meter is read as it is counted (`cal.IDENTITY`), which is what
  the two questions about it end with today; a meter that has one goes through the product's own reading;
- the state of the counters is one question;
- the sums of a window are one question for the whole quarter hours, one for the edges and one for the days that only a daily total is left of."""
from __future__ import annotations

import datetime as dt
from collections.abc import Iterable, Iterator
from contextlib import contextmanager
from typing import Any

import pytest

from smplwise.services import energy_calibration as cal
from smplwise.services import energy_counter as ec
from smplwise.services import energy_store as st
from smplwise.services.energy_provider import EnergyProvider
from smplwise.services.energy_store import BUCKET_S, CursorInfo, EnergyStore, day_bounds, local_date

MANY = 4  # for a meter or two the product's own reads are the shorter ones
_segments, _cursor_info, _live = EnergyProvider.segments, EnergyStore.cursor_info, EnergyProvider.consumption_live_many


def segments(self: EnergyProvider, meter_id: str) -> list[cal.Segment]:
    if meter_id not in self._segs:
        special = getattr(self, "_special", None)
        if special is None:
            special = self._special = {r[0] for t in ("energy_meter_calibrations", "energy_meter_ratio_changes")  # type: ignore[attr-defined]
                                       for r in self.conn.execute(f"SELECT DISTINCT meter_id FROM {t} WHERE voided_at IS NULL").fetchall()}
        if meter_id not in special:
            self._segs[meter_id] = [cal.IDENTITY]
    return _segments(self, meter_id)


def cursor_info(self: EnergyStore, ext_ids: Iterable[str]) -> dict[str, CursorInfo]:
    ids = list(ext_ids)
    if len(ids) <= MANY:
        return _cursor_info(self, ids)
    with self.db.connection(mode="read", label="energy.cursor") as conn:
        rows = {r["ext_id"]: r for r in conn.execute(
            """SELECT m.ext_id, c.*, EXISTS (SELECT 1 FROM readings r WHERE r.meter_id = c.meter_id AND r.ts = c.last_ts AND r.flags & ?) AS typed
               FROM meter_map m JOIN cursor c ON c.meter_id = m.meter_id""", (ec.F_MANUAL,)).fetchall()}
    out: dict[str, CursorInfo] = {}
    for ext in ids:
        if (row := rows.get(ext)) is None:
            continue
        held = row["held_ts"] is not None
        seen = ec.reported(ec.CounterState(row["last_ts"], row["last_value_wh"], row["held_ts"], row["held_value_wh"])) if held else (row["seen_ts"], row["seen_value_wh"])
        typed = (held or row["seen_ts"] != row["last_ts"]) and bool(row["typed"])
        out[ext] = CursorInfo(*seen, row["last_ts"], row["last_value_wh"], bool(row["unavailable"]), row["epoch_id"], held, row["held_ts"], row["held_value_wh"], typed=typed)
    return out


def _window(conn: Any, tz: Any, start: int, end: int, asked: set[str]) -> dict[str, int | None]:
    """{meter: Wh} of one window, for the meters that are read as they are counted."""
    first, last, total = start - (start % BUCKET_S), end - BUCKET_S, max(0, end - start)
    number = {r["ext_id"]: r["meter_id"] for r in conn.execute("SELECT ext_id, meter_id FROM meter_map").fetchall()}
    whole = {r[0]: (r[1], r[2]) for r in conn.execute("""SELECT m.meter_id, SUM(i.wh), SUM(i.covered_s) FROM meter_map m CROSS JOIN intervals i
        ON i.meter_id = m.meter_id AND i.bucket >= ? AND i.bucket <= ? GROUP BY m.meter_id""", (start, last)).fetchall()}
    edges: dict[int, list[Any]] = {}
    for r in conn.execute("""SELECT i.meter_id, i.bucket, i.wh, i.covered_s FROM meter_map m CROSS JOIN intervals i ON i.meter_id = m.meter_id AND i.bucket >= ? AND i.bucket < ?
                             UNION ALL SELECT i.meter_id, i.bucket, i.wh, i.covered_s FROM meter_map m CROSS JOIN intervals i
                             ON i.meter_id = m.meter_id AND i.bucket >= ? AND i.bucket > ? AND i.bucket < ?""", (first, start, start, last, end)).fetchall():
        edges.setdefault(r["meter_id"], []).append(r)
    said = {ext: EnergyStore._sum_rows(edges.get(n, []), 0, start, end, *(whole.get(n) or (0, 0))) for ext, n in number.items() if ext in asked}
    out: dict[str, int | None] = {ext: said[ext]["wh"] if ext in said and total else None for ext in asked}
    short = {number[ext]: ext for ext, r in said.items() if r["covered_s"] < r["total_s"]}
    d, until = local_date(start, tz), local_date(end, tz)
    if day_bounds(d, tz)[0] != start:
        d += dt.timedelta(days=1)
    days = []
    while d < until:
        days.append((d.isoformat(), *day_bounds(d, tz)))
        d += dt.timedelta(days=1)
    if days and short:
        rows = conn.execute(f"""WITH days(date, a, b) AS (VALUES {', '.join(['(?, ?, ?)'] * len(days))})
            SELECT x.meter_id, x.wh FROM meter_map m CROSS JOIN daily x ON x.meter_id = m.meter_id AND x.date >= ? AND x.date < ? AND x.covered_s > 0 JOIN days ON days.date = x.date
            WHERE NOT EXISTS (SELECT 1 FROM intervals i WHERE i.meter_id = x.meter_id AND i.bucket >= days.a AND i.bucket < days.b)""",
                            (*(v for day in days for v in day), days[0][0], until.isoformat())).fetchall()
        for r in rows:
            if (ext := short.get(r["meter_id"])) is not None:
                out[ext] = (out[ext] or 0) + int(r["wh"])
    return out


def consumption_live_many(self: EnergyProvider, asks: Iterable[tuple[str, int, int]]) -> list[int | None]:
    asks = list(asks)
    together: dict[tuple[int, int], set[str]] = {}
    for m, a, b in asks:
        if cal.all_identity(self.segments(m), a, b):
            together.setdefault((a, b), set()).add(m)
    known: dict[tuple[str, int, int], int | None] = {}
    with self.store.db.connection(mode="read", label="energy.consumption") as conn:
        for (a, b), meters in together.items():
            if len(meters) > MANY:
                known.update({(m, a, b): wh for m, wh in _window(conn, self.tz, a, b, meters).items()})
    rest = [x for x in asks if x not in known]
    known.update(zip(rest, _live(self, rest) if rest else [], strict=True))
    return [known[x] for x in asks]


@contextmanager
def as_proposed() -> Iterator[None]:
    with pytest.MonkeyPatch.context() as m:
        m.setattr(EnergyProvider, "segments", segments)
        m.setattr(EnergyProvider, "consumption_live_many", consumption_live_many)
        m.setattr(st.EnergyStore, "cursor_info", cursor_info)
        yield
