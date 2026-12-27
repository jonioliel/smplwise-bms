"""METER-CONTROL-SERVER-2780: the alerts of the electricity meters (`energy_meter_alerts`, migration 0262).

Every five minutes services/meter_watch.py hands over what every meter shows (services/meter_measurements.of_meters) and the tree
(services/meter_tree.py). Six kinds: the meter is silent; a phase voltage is out of its limits; the phases carry very different currents;
the power factor is low; the load of a meter is not the sum of the meters it feeds; the counter never moved. A seventh kind is not judged here and
not stored: `limit`, the meter measured more than its limit allows (METER-LEVEL-MEMORY-2800). It is read from the meter itself (services/meter_limits.py)
and stands until a person sets the limit; it has no message of its own.

A kind begins only after it has lasted `energy.alert_start_minutes`, counted between READINGS, and ends only after it was good again for
`energy.alert_end_minutes`; `started_at` and `ended_at` are the first reading of each. A value that is missing, late or old decides nothing.
A small load is not judged. When a meter stops reporting its other alerts end, because nobody knows any more.

Messages go through the notification pipeline, one source for each kind (`meters.<kind>`), off until somebody turns it on. Only an alert that
begins while its kind is on is sent. When many meters begin the same kind in one look (a gateway that lost its network), one message names
them together. Nothing here writes to a meter or to the infrastructure."""
from __future__ import annotations

import datetime as dt
import logging
import sqlite3
import time
from collections.abc import Callable, Collection, Iterable, Iterator, Mapping, Sequence
from dataclasses import dataclass
from typing import Any, NamedTuple

from .. import sysnote
from ..db import Database, new_id
from ..errors import ApiError
from ..test_reset import register_reset
from . import meter_limits, meter_measurements, notify
from .background_jobs import JOBS
from .meter_tree import Tree
from .timeutil import parse_utc

log = logging.getLogger("smplwise.energy")
JOB = "meter alerts"  # its name in services/background_jobs.py

KINDS = ("silent", "voltage", "spread", "pf", "gap", "never")
JUDGED = KINDS[1:]
SHOWN = (*KINDS, "limit")
PHASES = ("1", "2", "3")
TOGETHER = 3  # more meters than this that begin one kind in the same look are one message
NAMES_SHOWN = 3
LINK = "#/infra/electricity/control"


@dataclass(frozen=True)
class Limits:
    voltage_nominal: int
    voltage_pct: int
    spread_pct: int
    spread_min_a: int
    pf_min_pct: int
    pf_min_kva: int
    gap_pct: int
    gap_min_kw: int
    start_minutes: int
    end_minutes: int
    silent_after: int

    @classmethod
    def of(cls, values: Mapping[str, Any]) -> Limits:
        return cls(**{k: int(values[f"energy.alert_{k}"]) for k in cls.__dataclass_fields__ if k != "silent_after"}, silent_after=int(values["energy.stale_after_minutes"]))

    @property
    def low(self) -> float:
        return round(self.voltage_nominal * (100 - self.voltage_pct) / 100, 1)

    @property
    def high(self) -> float:
        return round(self.voltage_nominal * (100 + self.voltage_pct) / 100, 1)

    def out(self) -> dict[str, Any]:
        return {"voltage_nominal": self.voltage_nominal, "voltage_pct": self.voltage_pct, "voltage_low": self.low, "voltage_high": self.high, "spread_pct": self.spread_pct,
                "spread_min_a": self.spread_min_a, "pf_min": self.pf_min_pct / 100, "pf_min_kva": self.pf_min_kva, "gap_pct": self.gap_pct, "gap_min_kw": self.gap_min_kw,
                "start_after_minutes": self.start_minutes, "end_after_minutes": self.end_minutes, "silent_after_minutes": self.silent_after}


# ---------------------------------------------------------------- what the values say

@dataclass(frozen=True)
class Verdict:
    """bad = None: nobody can tell now."""
    bad: bool | None
    at: float = 0
    slot: str | None = None
    value: float | None = None
    limit: float | None = None
    missing: int = 0


UNKNOWN = Verdict(None)


class Shown:
    """What one meter shows: current values, and which measurements it has at all."""

    def __init__(self, item: Mapping[str, Any], now: float) -> None:
        own_clock = item["link"]["state"] != "none"
        self.paused = item.get("status") == "paused"
        self.value: dict[tuple[str, str | None], float] = {}
        self.at: dict[tuple[str, str | None], float] = {}
        self.has: set[tuple[str, str | None]] = set()
        for v in item["values"]:
            k = (v["key"], v["slot"])
            if v["reason"] not in ("sensor_removed", "sensor_disabled", "export_off"):
                self.has.add(k)
            if v["state"] == "ok" and v["value"] is not None:
                self.value[k] = v["value"]
                self.at[k] = parse_utc(v["read_at"]).timestamp() if own_clock and v["read_at"] else now

    @property
    def power(self) -> float | None:
        return self.value.get(("power", None))

    def slots(self, key: str) -> list[tuple[str, str | None]]:
        """The phases that are measured, or the one voltage of a single-phase meter."""
        return [k for k in ((key, p) for p in PHASES) if k in self.has] or [k for k in [(key, None)] if k in self.has]


def _voltage(s: Shown, lim: Limits) -> Verdict | None:
    phases = s.slots("voltage")
    if not phases:
        return None
    known = [k for k in phases if k in s.value]
    out = sorted((k for k in known if not lim.low <= s.value[k] <= lim.high), key=lambda k: -abs(s.value[k] - lim.voltage_nominal))
    if out:
        v = s.value[out[0]]
        return Verdict(True, s.at[out[0]], out[0][1], v, lim.low if v < lim.low else lim.high)
    return Verdict(False, max(s.at[k] for k in known)) if len(known) == len(phases) else UNKNOWN


def _spread(s: Shown, lim: Limits) -> Verdict | None:
    phases = [("current", p) for p in PHASES]
    if not all(k in s.has for k in phases):
        return None
    if not all(k in s.value for k in phases):
        return UNKNOWN
    at, amps = s.at[phases[0]], [abs(s.value[k]) for k in phases]
    mean = sum(amps) / 3
    if mean <= 0 or max(amps) < lim.spread_min_a:
        return Verdict(False, at)
    far = max(range(3), key=lambda i: abs(amps[i] - mean))
    pct = round(abs(amps[far] - mean) / mean * 100, 1)
    return Verdict(True, at, PHASES[far], pct, float(lim.spread_pct)) if pct > lim.spread_pct else Verdict(False, at)


def _pf(s: Shown, lim: Limits) -> Verdict | None:
    k = ("power_factor", None)
    if k not in s.has:
        return None
    if k not in s.value:
        return UNKNOWN
    size, kva = round(abs(s.value[k]), 3), s.value.get(("apparent_power", None))
    if kva is None:
        if s.power is None:
            return UNKNOWN
        kva = abs(s.power) / size if size else 0.0
    if kva < lim.pf_min_kva or size >= lim.pf_min_pct / 100:
        return Verdict(False, s.at[k])
    return Verdict(True, s.at[k], None, size, lim.pf_min_pct / 100)


def _never(s: Shown) -> Verdict | None:
    k, p = ("energy_import", None), ("power", None)
    if k not in s.has:
        return None
    if k not in s.value or (p in s.has and p not in s.value):
        return UNKNOWN
    return Verdict(True, s.at[k], None, 0.0) if s.value[k] == 0 and not s.power else Verdict(False, s.at[k])


class Load(NamedTuple):
    """What passes through a meter now (kW). `whole` false = part of it is not known."""
    kw: float | None
    whole: bool


class Loads:
    """METERS-DIAGRAM-ALL-2830: what passes through every meter of the tree. A meter that has a value is its value; one that has none stands for the
    meters under it, so a board that does not report leaves no hole in the board above it. `power`: the value of a meter now. A paused meter that is still read keeps
    its load in the sums, so pausing it opens no difference, but it is not said to be `measured`. Every meter is worked out once."""

    def __init__(self, tree: Tree, power: Callable[[str], float | None], paused: Collection[str] = ()) -> None:
        self.tree, self.power, self.paused = tree, power, paused
        self._load: dict[str, Load] = {}
        self._count: dict[str, tuple[int, int]] = {}

    def _down(self, meter_id: str, done: Mapping[str, Any]) -> Iterator[str]:
        """The meters from this one down that are not worked out yet, the lowest first. Not by recursion: a tree may be hundreds of levels deep."""
        way, ask = [], [meter_id]
        while ask:
            at = ask.pop()
            if at not in done:
                way.append(at)
                ask += self.tree.children.get(at, ())
        return reversed(way)

    def of(self, meter_id: str) -> Load:
        for m in self._down(meter_id, self._load):
            own = self.power(m)
            self._load[m] = Load(own, True) if own is not None else self._sum(m)
        return self._load[meter_id]

    def _sum(self, meter_id: str) -> Load:
        below = [self._load[c] for c in self.tree.children.get(meter_id, ())]
        known = [b.kw for b in below if b.kw is not None]
        return Load(sum(known) if known else None, bool(known) and all(b.whole for b in below))

    def right_under(self, meter_id: str) -> list[Load]:
        return [self.of(c) for c in self.tree.children.get(meter_id, ())]

    def under(self, meter_id: str) -> dict[str, Any] | None:
        """What a meter carries and how much under it is measured, as `MeterBelow` answers it; None when it feeds none."""
        if not self.tree.children.get(meter_id):
            return None
        kw = self.of(meter_id).kw
        for m in self._down(meter_id, self._count):
            children = self.tree.children.get(m, ())
            self._count[m] = (sum(self._count[c][0] + (self.power(c) is not None and c not in self.paused) for c in children), sum(self._count[c][1] + 1 for c in children))
        measured, count = self._count[meter_id]
        return {"load_kw": None if kw is None else round(kw, 3), "worked": self.power(meter_id) is None, "measured": measured, "count": count}


def gap_of(own: float | None, below: Sequence[Load]) -> dict[str, Any] | None:
    """The load of a meter against the meters it feeds, as `MeterGap` answers it; None when there is nothing to compare."""
    known = [b.kw for b in below if b.kw is not None]
    if own is None or not known:
        return None
    total = sum(known)
    return {"own_kw": round(own, 3), "sum_kw": round(total, 3), "gap_kw": round(own - total, 3), "gap_pct": round((own - total) / own * 100, 1) if own > 0 else None,
            "missing": sum(1 for b in below if not b.whole), "count": len(below)}


def _gap(s: Shown, below: Sequence[Load], lim: Limits) -> Verdict | None:
    if not below or ("power", None) not in s.has:
        return None
    g = gap_of(s.power, below)
    if g is None:
        return UNKNOWN
    at = s.at["power", None]
    if g["own_kw"] < lim.gap_min_kw or g["gap_pct"] is None or abs(g["gap_pct"]) <= lim.gap_pct:
        return Verdict(False, at)
    return Verdict(True, at, None, g["gap_pct"], float(lim.gap_pct), g["missing"])


def loads_of(shown: Mapping[str, Shown], tree: Tree) -> Loads:
    return Loads(tree, lambda m: s.power if (s := shown.get(m)) else None, {m for m, s in shown.items() if s.paused})


def judge(shown: Mapping[str, Shown], meter_id: str, loads: Loads, lim: Limits) -> dict[str, Verdict | None]:
    """{kind: the verdict, or None when this meter does not measure what it takes}. `loads`: of the same meters (`loads_of`)."""
    s = shown[meter_id]
    return {"voltage": _voltage(s, lim), "spread": _spread(s, lim), "pf": _pf(s, lim), "never": _never(s),
            "gap": _gap(s, loads.right_under(meter_id), lim)}


# ---------------------------------------------------------------- beginning and end

# (database, meter, kind) -> the first reading of what may become a beginning (bad) or an end (good)
_HOLD: dict[tuple[str, str, str], Verdict] = {}


@dataclass(frozen=True)
class Begin:
    meter_id: str
    kind: str
    since: float
    verdict: Verdict


@dataclass(frozen=True)
class End:
    row: sqlite3.Row
    at: float
    reason: str


def _iso(ts: float) -> str:
    return dt.datetime.fromtimestamp(int(ts), dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _lasted(key: tuple[str, str, str], v: Verdict, minutes: int) -> Verdict | None:
    """The first reading of a state that has lasted long enough, or None while it has not. It is remembered until the alert is stored
    (`changes` forgets it when the row says so): what could not be written is tried again with the same beginning."""
    first = _HOLD.get(key)
    if first is None or first.bad != v.bad:
        first = _HOLD[key] = v
    return first if v.at - first.at >= minutes * 60 else None


def standing(conn: sqlite3.Connection) -> list[sqlite3.Row]:
    return conn.execute("SELECT * FROM energy_meter_alerts WHERE ended_at IS NULL").fetchall()


def changes(where: str, open_rows: Iterable[sqlite3.Row], rows: Sequence[sqlite3.Row], states: Mapping[str, Any], verdicts: Mapping[str, Mapping[str, Verdict | None]],
            lim: Limits, now: float) -> tuple[list[Begin], list[End]]:
    """What begins and what ends in this look. `rows`: the meters in use; `states`: energy_provider.statuses."""
    stand: dict[str, dict[str, sqlite3.Row]] = {}
    for r in open_rows:
        stand.setdefault(r["meter_id"], {})[r["kind"]] = r
    begins: list[Begin] = []
    ends: list[End] = []

    def end_all(meter_id: str, reason: str, *, but: str | None = None) -> None:
        for kind in KINDS:
            _HOLD.pop((where, meter_id, kind), None)
        ends.extend(End(r, now, reason) for k, r in stand.get(meter_id, {}).items() if k != but)

    alive = {r["id"] for r in rows}
    for meter_id in stand.keys() - alive:
        end_all(meter_id, "removed")

    def one(r: sqlite3.Row) -> None:
        mid, mine = r["id"], stand.get(r["id"], {})
        if r["status"] != "active":
            end_all(mid, "paused")
            return
        if states[mid].state == "not_reporting":
            end_all(mid, "silent", but="silent")
            if "silent" not in mine:
                last = states[mid].last_report_at
                begins.append(Begin(mid, "silent", last.timestamp() if last else now, Verdict(True)))
            return
        if "silent" in mine:
            ends.append(End(mine["silent"], now, "back_to_normal"))
        for kind, v in verdicts[mid].items():
            key = (where, mid, kind)
            if v is None:
                _HOLD.pop(key, None)
                if kind in mine:
                    ends.append(End(mine[kind], now, "not_measured"))
            elif v.bad is None:
                continue
            elif v.bad == (kind in mine):  # it goes on as it was
                _HOLD.pop(key, None)
            elif (first := _lasted(key, v, lim.start_minutes if v.bad else lim.end_minutes)) is not None:
                if v.bad:
                    begins.append(Begin(mid, kind, first.at, v))
                else:
                    ends.append(End(mine[kind], first.at, "back_to_normal"))

    for r in rows:  # JOBS-FAIL-SILENT-2820: a meter that fails begins and ends nothing in this look, and the others go on
        had = len(begins), len(ends)
        try:
            one(r)
        except Exception:  # noqa: BLE001
            del begins[had[0]:], ends[had[1]:]
            JOBS.failed(JOB, r["id"])
            log.warning("the alerts of the electricity meter %s could not be judged", r["id"], exc_info=True)
        else:
            JOBS.done(JOB, r["id"])
    JOBS.only(JOB, alive)
    return begins, ends


def verdicts_of(shown: Mapping[str, Shown], meters: Iterable[str], loads: Loads, lim: Limits) -> dict[str, dict[str, Verdict | None]]:
    """`judge` of each of `meters` (those in use; a paused one is in the sums of `loads` only). One that fails has none, and `changes` says so."""
    out: dict[str, dict[str, Verdict | None]] = {}
    for m in meters:
        try:
            out[m] = judge(shown, m, loads, lim)
        except Exception:  # noqa: BLE001 - one meter never stops the alerts of the others
            log.warning("the electricity meter %s could not be judged", m, exc_info=True)
    return out


# ---------------------------------------------------------------- the messages

def _detail(b: Begin, now: float, other_unit: str | None = None) -> Any:
    v = b.verdict
    if b.kind == "silent":
        minutes = max(0, round((now - b.since) / 60))
        return sysnote.note("meters.silent_unit", unit=other_unit, minutes=minutes) if other_unit else sysnote.note("meters.silent", minutes=minutes)
    if b.kind == "voltage":
        name = "meters.voltage_phase" if v.slot else "meters.voltage"
        return sysnote.note(name, value=f"{v.value:.1f}", limit=f"{v.limit:.1f}", **({"slot": v.slot} if v.slot else {}))
    if b.kind == "pf":
        return sysnote.note("meters.pf", value=f"{v.value:.2f}", limit=f"{v.limit:.2f}")
    if b.kind == "never":
        return sysnote.note("meters.never")
    if b.kind == "spread":
        return sysnote.note("meters.spread", value=f"{v.value:.0f}", limit=f"{v.limit:.0f}")
    name = "meters.gap_missing" if v.missing else "meters.gap"
    return sysnote.note(name, value=f"{abs(v.value or 0):.0f}", limit=f"{v.limit:.0f}", **({"n": v.missing} if v.missing else {}))


def _message(kind: str, group: Sequence[tuple[str, Begin]], names: Mapping[str, str], now: float, units: Mapping[str, str]) -> notify.Signal:
    """`group`: (alert id, what began). One meter, or the meters that began together."""
    first_id, first = group[0]
    params: dict[str, Any] = {"name": names[first.meter_id], "detail": _detail(first, now, units.get(first.meter_id))}
    if len(group) > 1:
        shown = ", ".join(names[b.meter_id] for _i, b in group[:NAMES_SHOWN])
        more = len(group) - NAMES_SHOWN
        params = {"name": sysnote.note("meters.many", n=len(group)), "detail": sysnote.note("meters.names_more", names=shown, more=more) if more > 0 else shown}
    source = f"meters.{kind}"
    return notify.Signal(source, "meter", first.meter_id, dedupe_key=f"{source}:{first_id}", params=params,
                         origin={"meter_id": first.meter_id, "alert_id": first_id}, link=f"{LINK}?view=alerts&meter={first.meter_id}" if len(group) == 1 else f"{LINK}?view=alerts")


def _emit(conn: sqlite3.Connection, signal: notify.Signal) -> notify.EmitResult | None:
    try:
        return notify.emit_full(conn, signal)
    except Exception:  # noqa: BLE001 - the alert itself is stored, whatever happens to its message
        log.warning("meter alert could not reach the notification centre", exc_info=True)
        return None


def _end_message(conn: sqlite3.Connection, notification_id: str) -> None:
    """Resolve the message when the last alert it was about has ended."""
    if conn.execute("SELECT 1 FROM energy_meter_alerts WHERE notification_id = ? AND ended_at IS NULL LIMIT 1", (notification_id,)).fetchone():
        return
    n = conn.execute("SELECT source, subject_id, dedupe_key FROM notifications WHERE id = ? AND state <> 'resolved'", (notification_id,)).fetchone()
    if n is not None:
        _emit(conn, notify.Signal(n["source"], "meter", n["subject_id"], dedupe_key=n["dedupe_key"], resolve=True, params={"resolution": "condition_ended"}))


def write(db: Database, begins: Sequence[Begin], ends: Sequence[End], names: Mapping[str, str], now: float) -> None:
    """Store what began and what ended, and tell whoever asked for it. One short transaction, only when something changed."""
    if not begins and not ends:
        return
    with db.connection(label="energy.alerts") as conn:
        for e in ends:
            conn.execute("UPDATE energy_meter_alerts SET ended_at = ?, end_reason = ? WHERE id = ? AND ended_at IS NULL", (_iso(e.at), e.reason, e.row["id"]))
        for told in {e.row["notification_id"] for e in ends if e.row["notification_id"]}:
            _end_message(conn, told)
        made: dict[str, list[tuple[str, Begin]]] = {}
        for b in begins:
            aid, v = new_id(), b.verdict
            cur = conn.execute("""INSERT OR IGNORE INTO energy_meter_alerts(id, meter_id, kind, slot, value_num, limit_num, missing, started_at)
                                  SELECT ?, id, ?, ?, ?, ?, ?, ? FROM energy_meters WHERE id = ? AND status = 'active'""",
                               (aid, b.kind, v.slot, v.value, v.limit, v.missing, _iso(b.since), b.meter_id))
            if cur.rowcount == 1:
                made.setdefault(b.kind, []).append((aid, b))
        units = meter_measurements.other_units(conn, now) if "silent" in made else {}
        for kind, all_of in made.items():
            groups = [all_of] if len(all_of) > TOGETHER else [[one] for one in all_of]
            for group in groups:
                res = _emit(conn, _message(kind, group, names, now, units))
                if res is not None and res.id and res.action != "resolved":
                    conn.executemany("UPDATE energy_meter_alerts SET notification_id = ? WHERE id = ?", [(res.id, aid) for aid, _b in group])


def prune(db: Database, before: float) -> int:
    """Delete the alerts that ended before a moment."""
    with db.connection(mode="read", label="energy.alerts.prune.look") as conn:
        if conn.execute("SELECT 1 FROM energy_meter_alerts WHERE ended_at < ? LIMIT 1", (_iso(before),)).fetchone() is None:
            return 0
    with db.connection(label="energy.alerts.prune", durable=False) as conn:
        return conn.execute("DELETE FROM energy_meter_alerts WHERE ended_at < ?", (_iso(before),)).rowcount


# ---------------------------------------------------------------- the API

def _units(conn: sqlite3.Connection, rows: Iterable[sqlite3.Row]) -> dict[str, str]:
    """{alert: the unit} for the meters among these that are silent because their readings come in another unit (METER-UNIT-FLIP-2810)."""
    silent = [r for r in rows if r["kind"] == "silent" and r["ended_at"] is None]
    units = meter_measurements.other_units(conn, time.time()) if silent else {}
    return {r["id"]: units[r["meter_id"]] for r in silent if r["meter_id"] in units}


def out(r: sqlite3.Row, other_unit: str | None = None) -> dict[str, Any]:
    return {"id": r["id"], "meter_id": r["meter_id"], "meter_name": r["display_name"], "kind": r["kind"], "slot": r["slot"], "value": r["value_num"], "limit": r["limit_num"],
            "missing": r["missing"], "started_at": r["started_at"], "ended_at": r["ended_at"], "end_reason": r["end_reason"], "other_unit": other_unit}


_LIST = "SELECT a.*, m.display_name FROM energy_meter_alerts a JOIN energy_meters m ON m.id = a.meter_id WHERE m.status <> 'retired'"


def open_alerts(conn: sqlite3.Connection, only: set[str] | None = None) -> list[dict[str, Any]]:
    """The alerts that stand, the newest first; `only`: of these meters."""
    rows = conn.execute(f"{_LIST} AND a.ended_at IS NULL ORDER BY a.started_at DESC, a.id DESC").fetchall()
    units = _units(conn, rows)
    return _by_time([out(r, units.get(r["id"])) for r in rows if only is None or r["meter_id"] in only] + limits_too_low(conn, only))


def limits_too_low(conn: sqlite3.Connection, only: set[str] | None = None) -> list[dict[str, Any]]:
    """One alert for each meter that measured more than its limit: `value` and `limit` in kW, since the first time."""
    return [{"id": f"limit:{r['id']}", "meter_id": r["id"], "meter_name": r["display_name"], "kind": "limit", "slot": None, "value": r["measured_kw"], "limit": r["max_kw"],
             "missing": 0, "started_at": r["measured_at"], "ended_at": None, "end_reason": None, "other_unit": None} for r in meter_limits.too_low(conn) if only is None or r["id"] in only]


def _by_time(alerts: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return sorted(alerts, key=lambda a: (a["started_at"], a["id"]), reverse=True)


def counts(alerts: Iterable[Mapping[str, Any]]) -> dict[str, int]:
    n = dict.fromkeys(SHOWN, 0)
    for a in alerts:
        n[a["kind"]] += 1
    return n


def page(conn: sqlite3.Connection, *, state: str, kind: str | None, only: set[str] | None, limit: int, before: str | None) -> dict[str, Any]:
    """The alerts, the newest first, a page at a time."""
    sql, args = _LIST, []
    more_of = limits_too_low(conn, only) if state != "ended" and kind in (None, "limit") else []
    if state != "all":
        sql += " AND a.ended_at IS " + ("NULL" if state == "open" else "NOT NULL")
    if kind:
        sql += " AND a.kind = ?"
        args.append(kind)
    if before is not None:
        at, _, last = before.partition("|")
        if not last:
            raise ApiError(422, "validation", "הבקשה אינה תקינה: before", details={"fields": ["before"], "message_en": "The request is not valid: before"})
        sql += " AND (a.started_at, a.id) < (?, ?)"
        args += [at, last]
        more_of = [a for a in more_of if (a["started_at"], a["id"]) < (at, last)]
    found: list[sqlite3.Row] = []
    for r in conn.execute(f"{sql} ORDER BY a.started_at DESC, a.id DESC", args):
        if only is None or r["meter_id"] in only:
            found.append(r)
            if len(found) > limit:
                break
    units = _units(conn, found)
    items = _by_time([out(r, units.get(r["id"])) for r in found] + more_of)
    more = len(items) > limit
    items = items[:limit]
    return {"items": items, "counts": counts(open_alerts(conn, only)), "next_before": f"{items[-1]['started_at']}|{items[-1]['id']}" if more else None}


def _reset_for_tests() -> None:
    """Test seam: the module as a freshly started process has it (smplwise.test_reset; product code never calls it)."""
    _HOLD.clear()


register_reset(__name__, ("_HOLD",), _reset_for_tests)
