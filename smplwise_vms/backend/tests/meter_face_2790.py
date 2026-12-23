"""METERS-RATIO-2790: a meter told by what is written on its face, the energy it stood for worked out by hand, and every screen that shows it.

The hand calculation knows nothing of the store or of the segments: each step of the face is spread evenly between its two readings and multiplied by
the ratio that was right at the time. First written by the independent review of the row."""
from __future__ import annotations

import datetime as dt
import uuid

from bill_ratio_story_2790 import E, _z, account, draft, ok, set_ratio
from test_energy_store import TZ, add_meter, local

from smplwise.services import building_report
from smplwise.services import energy_store as st
from smplwise.services.energy_store import Sample

END = local(2031, 1, 1)


class Meter:
    """`sample` stores what the sampler stores (energy_sampler.tick). `lives`: [(start, [(from, ratio)])], the ratios as they were corrected at last."""

    def __init__(self, app, name: str, ratio: float, start: dt.datetime, face: float) -> None:
        self.c, self.db, self.settings = app
        self.id, self.face = add_meter(self.db, name), None
        self.steps: list[tuple[dt.datetime, dt.datetime, float]] = []  # (from, to, what the face added)
        self.lives = [(start, [(start, ratio)])]
        self.waiting: list[Sample] = []
        self.known: tuple[float, float] | None = None
        set_ratio(self.db, self.id, ratio)
        self.sample(start, face)

    def _scale(self) -> tuple[float, float]:
        with self.db.connection(mode="read") as conn:
            r = conn.execute("""SELECT m.ratio, m.max_kw, (SELECT COALESCE(p.counted, p.ratio) FROM energy_meter_epochs p WHERE p.meter_id = m.id AND p.ended_at IS NULL
                                ORDER BY p.started_at DESC LIMIT 1) AS counted FROM energy_meters m WHERE m.id = ?""", (self.id,)).fetchone()
        counted = float(r["counted"] or r["ratio"])
        return counted, float(r["max_kw"]) * counted / float(r["ratio"])

    def flush(self) -> None:
        """What waits, in one transaction: the scale changes only by an operation, and each of them flushes first."""
        rows, self.waiting, self.known = self.waiting, [], None
        st.store_for(self.settings).apply(rows, TZ)

    def sample(self, at: dt.datetime, face: float) -> None:
        self.known = self.known or self._scale()
        self.waiting.append(Sample(self.id, int(at.timestamp()), int(round(face * 1000 * self.known[0])), self.known[1]))
        if self.face is not None:
            self.steps.append((self.face[0], at, face - self.face[1]))
        self.face = (at, face)

    def walk(self, start: dt.datetime, half_hours: int, per_day: float) -> None:
        """A reading every half hour from `start` on, `per_day` on the face each day."""
        face = self.face[1]
        for i in range(1, half_hours + 1):
            self.sample(start + dt.timedelta(minutes=30 * i), round(face + per_day * i / 48, 6))
        self.flush()

    def revision(self) -> int:
        self.flush()
        return ok(self.c.get(f"{E}/meters/{self.id}"))["revision"]

    def replace(self, at: dt.datetime, final: float | None, start: float, ratio: float) -> dict:
        typed = {} if final is None else {"old_final_reading_kwh": final}
        out = ok(self.c.post(f"{E}/meters/{self.id}/replace", json={"revision": self.revision(), "at": _z(at), "new_start_reading_kwh": start, "ratio": ratio,
                                                                    "confirm": True, **typed}))
        if final is not None:
            self.steps.append((self.face[0], at, final - self.face[1]))
        self.face = (at, start)
        self.lives.append((at, [(at, ratio)]))
        return out

    def fix(self, day: str, ratio: float, expect: int = 200, **kw) -> dict:
        out = ok(self.c.post(f"{E}/meters/{self.id}/ratio", json={"revision": self.revision(), "effective_date": day, "ratio": ratio, **kw}), expect)
        if expect == 200 and not kw.get("dry_run"):
            start, line = self.lives[-1]
            at = max(local(*map(int, day.split("-"))), start)
            self.lives[-1] = (start, [*[x for x in line if x[0] < at], (at, ratio)])
        return out

    def by_hand(self, a: dt.datetime, b: dt.datetime) -> float:
        total = 0.0
        ends = [s for s, _line in self.lives[1:]] + [END]
        for x, y, face in self.steps:
            for (_start, line), till in zip(self.lives, ends):
                for i, (frm, ratio) in enumerate(line):
                    lo, hi = max(x, frm, a), min(y, line[i + 1][0] if i + 1 < len(line) else till, b)
                    if hi > lo:
                        total += face * ((hi - lo) / (y - x)) * ratio
        return total

    def epoch(self) -> dict:
        with self.db.connection(mode="read") as conn:
            return dict(conn.execute("SELECT * FROM energy_meter_epochs WHERE meter_id = ? ORDER BY started_at DESC LIMIT 1", (self.id,)).fetchone())

    def forget_the_share(self) -> None:
        """As a replacement that was made before it was written down."""
        with self.db.connection() as conn:
            conn.execute("UPDATE energy_meter_epochs SET before_quarter_wh = NULL, before_day_wh = NULL WHERE meter_id = ?", (self.id,))

    def rows(self, table: str, where: str, *args) -> list[tuple]:
        with st.store_for(self.settings).db.connection(mode="read") as conn:
            return [tuple(r) for r in conn.execute(f"SELECT * FROM {table} WHERE meter_id = (SELECT meter_id FROM meter_map WHERE ext_id = ?) AND {where}", (self.id, *args))]


def surfaces(m: Meter, a: dt.datetime, b: dt.datetime, *, hours: bool = True) -> dict[str, float | None]:
    """{screen: kWh} of [a, b), local midnights, with the meter alone in its building: the usage, the charts, the sums of every page and the report."""
    m.flush()
    c, q = m.c, {"from": _z(a), "to": _z(b)}
    out = {"usage": ok(c.get(f"{E}/consumption", params={"meter_ids": m.id, **q}))["items"][0]["kwh"]}
    for step in ("1d", *(("1h", "15m") if hours else ())):
        out[f"chart {step}"] = round(sum(i["kwh"] or 0 for i in ok(c.get(f"{E}/meters/{m.id}/series", params={**q, "step": step}))["items"]), 3)
    for by in (None, "day", *(("hour",) if hours and b - a <= dt.timedelta(days=9) else ())):
        p = ok(c.get(f"{E}/totals", params={**q, **({"by": by} if by else {})}))
        out[f"sum by {by}"] = p["range"]["total"]
        if by:
            out[f"sum by {by}, its points"] = round(sum(x["total"] or 0 for x in p["points"]), 3)
    with m.db.connection(mode="read") as conn:
        r = building_report.energy(conn, st.store_for(m.settings), a.tzinfo, int(a.timestamp()), int(b.timestamp()))
    [mine] = r["meters"]
    return out | {"report, the meter": mine["kwh"], "report, all": r["total_kwh"], "report, its days": round(sum(x["kwh"] or 0 for x in r["daily"]), 1)}


def bills(m: Meter, tariffs: tuple[str, str], frm: str, to: str) -> dict[str, dict]:
    """Two drafts of the same days: one price, and prices by the hour."""
    m.flush()
    return {f"bill, {kind}": draft(m.c, account(m.c, f"{kind} {uuid.uuid4().hex[:6]}", f"[{m.c.get(f'{E}/meters/{m.id}').json()['display_name']}]", t), frm, to)
            for kind, t in zip(("one price", "by the hour"), tariffs)}


def drafts_now(m: Meter) -> dict[str, float]:
    """The open drafts as they are, after whatever worked them out again."""
    with m.db.connection(mode="read") as conn:
        return {f"open draft, {r['name']}": float(r["kwh"]) for r in conn.execute(
            "SELECT a.name, b.kwh FROM energy_bills b JOIN energy_accounts a ON a.id = b.account_id WHERE b.state = 'draft'")}


def wrong(true: float, got: dict[str, float | None]) -> dict[str, float | None]:
    """The screens that do not show `true`. The days of the report are rounded to a tenth each, and the points of a chart to a Wh."""
    slack = {"report, its days": 1.6, "report, the meter": 0.06, "report, all": 0.06}
    return {k: v for k, v in got.items() if v is None or abs(float(v) - true) > slack.get(k, 0.05)}
