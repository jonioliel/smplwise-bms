"""EL6: manual readings of the physical electricity meter and calibration of the system counter against it.

Design and the reasons: docs/changes/EL6-MANUAL-READING-CALIBRATION.md. In short:

- A **calibration** says: physical reading = factor x system counter + offset, from local midnight of a date until the next
  calibration of the same counter life (a meter replacement starts uncalibrated). Consumption is factor x the system's
  consumption; the offset only moves the printed readings. It is applied in ONE place - the readings provider
  (services/energy_provider.py) - so the meters screen, the bill computation, the time-of-use split, the history chart and the
  bill PDF (which prints the sealed snapshot) all see the same numbers. Stored readings are never rewritten: the factor is applied
  when energy is read. A calibration may not start before the end of the last issued bill that contains the meter, and each one
  starts after the previous one: issued bills stay reproducible.
- A **manual reading** is what the physical meter showed at an instant. It is always kept (audit trail, deviation from the
  system). It changes the series only inside a reporting gap (services/energy_store.EnergyStore.manual_reading): it closes an
  open gap (the meter has not reported since) or re-splits a closed gap at its instant - never more energy than the counter
  itself recorded in a closed gap, and never inside a billed range.
- Undo: within UNDO_WINDOW_S of saving, by a holder of energy.manage, and only while no issued bill depends on it. An undone
  item stays in the list (voided, with who and when).

Main-DB tables: migration 0058_energy_manual_readings.sql. Permissions: reads energy.view, writes energy.manage."""
from __future__ import annotations

import datetime as dt
import sqlite3
from dataclasses import dataclass, replace
from decimal import ROUND_HALF_UP, Decimal, InvalidOperation
from typing import Any, Sequence
from zoneinfo import ZoneInfo

from ..db import has_table, new_id
from ..errors import ApiError, conflict
from . import energy_counter as ec
from . import energy_store as st
from . import final_reading
from . import meter_ratio as mr
from . import opening_reading
from .timeutil import iso_from_epoch_or_none, parse_utc
from ..error_text import tpl

UTC = dt.timezone.utc
UNDO_WINDOW_S = 24 * 3600
FUTURE_SLACK_S = 300
HEAD_BACKDATE_S = 62 * 86400  # BILL-start-reading: an opening reading may precede the meter's creation by up to two monthly periods
FACTOR_MIN, FACTOR_MAX = Decimal("0.5"), Decimal("2")
FACTOR_PLACES = 6
MAX_VALUE_WH = 10**15          # 1e12 kWh: beyond any real meter
MAX_OFFSET_WH = 10**15
UNIT_WH = {"kWh": 1000, "Wh": 1, "MWh": 1_000_000}
ONE = Decimal(1)
SAME = Decimal("1e-12")  # two scales written as decimals of a float

EFFECT_TEXT = {
    "open_gap": "הקריאה השלימה את הפער מאז הדיווח האחרון. הצריכה עד הקריאה חולקה לפי זמן.",
    "closed_gap": "הקריאה חילקה מחדש את הצריכה בפער הדיווח. הסכום הכולל לא השתנה.",
    "head_gap": "הקריאה נקבעה כקריאת פתיחה לפני הקריאה הראשונה של המונה. הצריכה עד הקריאה הראשונה חולקה לפי זמן.",
    "reported": "המונה דיווח בזמן הזה. הקריאה נשמרה להשוואה בלבד.",
    "outside_counter": "הקריאה שונה מערך המונה במערכת. היא נשמרה להשוואה; לתיקון קבוע אפשר להגדיר כיול.",
    "no_counter_data": "אין במערכת קריאות סביב הזמן הזה. הקריאה נשמרה להשוואה בלבד.",
    "counter_events": "בזמן הזה היה איפוס או קפיצה במונה. הקריאה נשמרה להשוואה בלבד.",
    "implausible": "הקריאה גבוהה מהסביר להספק המרבי של המונה. היא נשמרה להשוואה בלבד.",
    "billed": "התקופה הזו כבר חויבה. הקריאה נשמרה להשוואה בלבד.",
    # FIX-UTIL3-2571 (CU3-03): the final reading typed at a meter replacement is kept here too, so it can be undone like a manual reading
    "replacement_final": "הקריאה הסופית של המונה שהוחלף. הצריכה מהדיווח האחרון עד ההחלפה נוספה לפי זמן.",
    "replacement_kept": "הקריאה הסופית של המונה שהוחלף נשמרה להשוואה בלבד. לא נוספה צריכה.",
    "replacement_above_limit": "הקריאה הסופית של המונה שהוחלף הייתה מעל מה שהמונה יכול למדוד. ההפרש לא נספר.",
    # FIX-CU5-2573 (CU5-01): a reading older than the raw readings still kept, while the measured energy of that time is kept
    "already_measured": "הצריכה של הזמן הזה כבר נמדדה ונשמרה במערכת (הקריאות הגולמיות שלו כבר לא נשמרות). הקריאה נשמרת להשוואה בלבד ולא מוסיפה צריכה.",
}
UNDO_REFUSED = {
    "counter_events": "אחרי הקריאה היה איפוס או קפיצה במונה, ולכן אי אפשר לבטל אותה.",
    "counter_changed": "המונה השתנה מאז הקריאה, ולכן אי אפשר לבטל אותה.",
    "missing": "הקריאה כבר לא נמצאת בנתוני המונה, ולכן אי אפשר לבטל אותה.",
}


# ---------------------------------------------------------------- numbers

def to_decimal(value: Any, field: str) -> Decimal:
    if isinstance(value, bool) or value is None:
        raise ApiError(422, "validation", "הערך חסר או אינו מספר.", details={"fields": [field]})
    try:
        d = Decimal(str(value).strip())
    except (InvalidOperation, ValueError):
        raise ApiError(422, "validation", "הערך אינו מספר.", details={"fields": [field]}) from None
    if not d.is_finite():
        raise ApiError(422, "validation", "הערך אינו מספר.", details={"fields": [field]})
    return d


def round_int(value: Decimal) -> int:
    return int(value.to_integral_value(rounding=ROUND_HALF_UP))


def reading_wh(value: Any, unit: str) -> tuple[int, str]:
    """A typed meter reading -> (Wh, the decimal text as typed). Non-negative, at most 1e12 kWh, rounded half up to whole Wh."""
    if unit not in UNIT_WH:
        raise ApiError(422, "validation", "יחידת המידה חייבת להיות קוט״ש, וואט־שעה או מגוואט־שעה.", details={"fields": ["unit"]})
    d = to_decimal(value, "value")
    if d < 0:
        raise ApiError(422, "validation", "קריאת מונה אינה יכולה להיות שלילית.", details={"fields": ["value"]})
    wh = round_int(d * UNIT_WH[unit])
    if wh > MAX_VALUE_WH:
        raise ApiError(422, "validation", "הקריאה גדולה מדי.", details={"fields": ["value"]})
    return wh, format(d.normalize(), "f")


def primary_wh(face_wh: int, ratio: float, field: str = "value") -> int:
    """METERS-EASY-CONNECT-2780: a number a person reads off the face of a meter -> the energy it stands for. A meter behind a current
    transformer counts on the secondary side, so its face is multiplied by the ratio here, as energy_sampler does with every reading it
    takes: value_wh, the counter, the calibrations and the consumption are all primary energy. Ratio 1: the number itself."""
    if ratio == 1:
        return face_wh
    wh = round_int(Decimal(face_wh) * Decimal(str(ratio)))
    if wh > MAX_VALUE_WH:
        raise ApiError(422, "validation", "הקריאה גדולה מדי.", details={"fields": [field]})
    return wh


def parse_factor(value: Any) -> Decimal:
    f = to_decimal(value, "factor")
    exp = f.as_tuple().exponent
    if isinstance(exp, int) and exp < -FACTOR_PLACES:
        raise ApiError(422, "validation", tpl("המקדם יכול לכלול עד {factor_places} ספרות אחרי הנקודה.", factor_places=FACTOR_PLACES), details={"fields": ["factor"]})
    if not FACTOR_MIN <= f <= FACTOR_MAX:
        raise ApiError(422, "validation", "המקדם חייב להיות בין 0.5 ל-2.", details={"fields": ["factor"]})
    return f


def factor_text(f: Decimal) -> str:
    text = format(f.normalize(), "f")
    return text if "." in text else text + ".0"


# ---------------------------------------------------------------- calibration segments (used by the provider)

@dataclass(frozen=True)
class Segment:
    """[start, end) on the UTC epoch-second line with one calibration (end None = open). Identity: factor 1, offset 0."""

    start: int
    end: int | None
    factor: Decimal
    offset_wh: int
    calibration_id: str | None
    effective_date: str | None
    # METERS-RATIO-2790: a corrected transformer ratio - what the ratio is, and what the counter is counted with (both 1: no correction here)
    ratio: Decimal = ONE
    counted: Decimal = ONE
    before: mr.Before | None = None  # the segment begins with a new meter: what the quarter hour and the day held until then

    @property
    def calibrated(self) -> bool:
        return self.factor != ONE or self.offset_wh != 0

    @property
    def identity(self) -> bool:
        return not self.calibrated and self.ratio == self.counted

    def goes_on(self, after: Segment) -> bool:
        """Does the counter mean the same in both? A meter that was replaced is counted on the scale of the one before it (meter_ratio.next_life)."""
        a, b = self.ratio * after.counted, after.ratio * self.counted
        return (self.factor, self.offset_wh, self.calibration_id) == (after.factor, after.offset_wh, after.calibration_id) and abs(a - b) <= a * SAME

    def physical(self, raw_wh: int | None) -> int | None:
        if raw_wh is None:
            return None
        if self.identity:
            return raw_wh
        return round_int(self.energy(raw_wh)) + self.offset_wh

    def counter(self, physical_wh: int) -> int:
        if self.identity:
            return physical_wh
        exact = (Decimal(physical_wh) - self.offset_wh) / self.factor
        return round_int(exact if self.ratio == self.counted else exact * self.counted / self.ratio)

    def energy(self, raw_wh: int | Decimal) -> Decimal:
        exact = Decimal(raw_wh) if self.factor == ONE else self.factor * raw_wh
        return exact if self.ratio == self.counted else exact * self.ratio / self.counted


IDENTITY = Segment(0, None, ONE, 0, None, None)


def _ts(text: str | None) -> int | None:
    return None if not text else int(parse_utc(text).timestamp())


def has_tables(conn: sqlite3.Connection) -> bool:
    try:
        return has_table(conn, "energy_meter_calibrations")  # CR-SCHEMA-PROBES-2440 (review 05:P2-10): the cached schema answer
    except sqlite3.Error:
        return False


def active_calibrations(conn: sqlite3.Connection, meter_id: str) -> list[sqlite3.Row]:
    return conn.execute("SELECT * FROM energy_meter_calibrations WHERE meter_id = ? AND voided_at IS NULL ORDER BY effective_from, created_at",
                        (meter_id,)).fetchall()


def segments(conn: sqlite3.Connection, meter_id: str, line: mr.Line | None = None) -> list[Segment]:
    """The line every reader of energy goes through: the calibrations of one meter and, where its transformer ratio was corrected, the
    corrections (METERS-RATIO-2790). Covers all time. `line`: the ratios to read with instead of the saved ones (a correction that is only shown)."""
    cals = active_calibrations(conn, meter_id) if has_tables(conn) else []
    out = _calibration_line(conn, meter_id, cals)
    line = mr.corrected(conn, meter_id) if line is None else line
    if line is None:
        return out
    made = {c["id"]: c["ratio"] for c in cals}
    cut: list[Segment] = []
    for s in out:
        for sp in line.spans:
            lo, ends = max(s.start, sp.start), [x for x in (s.end, sp.end) if x is not None]
            hi = min(ends) if ends else None
            if hi is not None and hi <= lo:
                continue
            ratio, counted = Decimal(str(sp.ratio)), Decimal(str(sp.counted))
            # a calibration compares the counter with the face of the meter: its offset is a number on that face, at the ratio of that time
            offset = round_int(s.offset_wh * ratio / Decimal(str(made.get(s.calibration_id) or sp.began))) if s.offset_wh else 0
            new = Segment(lo, hi, s.factor, offset, s.calibration_id, s.effective_date, ratio, counted, line.before.get(lo))
            if cut and cut[-1].goes_on(new):
                cut[-1] = replace(cut[-1], end=hi)
            else:
                cut.append(new)
    return cut


def read_segments(conn: sqlite3.Connection, store: st.EnergyStore, tz: ZoneInfo, meter_id: str, line: mr.Line | None = None) -> list[Segment]:
    """`segments`, with what the quarter hour and the day held where a correction of the ratio begins inside a day (METERS-RATIO-REST-2810). It is
    worked out from the quarter hours of that day, which are kept (account_span.split_at), so a reading that is corrected later is in it."""
    segs = segments(conn, meter_id, line)
    if len(segs) == 1 or not (inside := {at for _meter, at in mr.cuts(conn, meter_id)} | {s.start for s in (line.spans if line is not None else ()) if s.change_id == "new"}):
        return segs
    put_in = (line or mr.line(conn, meter_id)).before  # also of a meter that is read as the one before it, whose segment goes on
    out: list[Segment] = []
    for s in segs:
        if s.start in inside and s.before is None:
            q = s.start - s.start % st.BUCKET_S
            swap = max(((x, b.quarter_wh) for x, b in put_in.items() if q < x < s.start), default=None)
            held = store.cut_before(meter_id, s.start, tz, swap)
            s = s if held is None else replace(s, before=mr.Before(*held))
        out.append(s)
    return out


def _calibration_line(conn: sqlite3.Connection, meter_id: str, cals: Sequence[sqlite3.Row]) -> list[Segment]:
    """The calibrations alone, adjacent equal ones merged. Without any: one identity segment (and nothing else is read)."""
    if not cals:
        return [IDENTITY]
    epochs = conn.execute("SELECT * FROM energy_meter_epochs WHERE meter_id = ? ORDER BY started_at, created_at", (meter_id,)).fetchall()
    out: list[Segment] = []
    for i, e in enumerate(epochs):
        lo = 0 if i == 0 else int(_ts(e["started_at"]) or 0)
        held = mr.before_of(e) if i else None
        hi = _ts(e["ended_at"])
        if i + 1 < len(epochs):
            hi = _ts(epochs[i + 1]["started_at"]) if hi is None else hi
        mine = [c for c in cals if c["epoch_id"] == e["id"]]
        cur_start, cur = lo, IDENTITY
        for c in mine:
            at = max(int(_ts(c["effective_from"]) or 0), lo)
            if hi is not None and at >= hi:
                continue
            if at > cur_start:
                out.append(Segment(cur_start, at, cur.factor, cur.offset_wh, cur.calibration_id, cur.effective_date, before=held if cur_start == lo else None))
            cur_start = at
            cur = Segment(at, None, Decimal(c["factor"]), int(c["offset_wh"]), c["id"], c["effective_date"])
        out.append(Segment(cur_start, hi, cur.factor, cur.offset_wh, cur.calibration_id, cur.effective_date, before=held if cur_start == lo else None))
    if not out:
        return [IDENTITY]
    merged: list[Segment] = [out[0]]
    for s in out[1:]:
        last = merged[-1]
        if s.factor == last.factor and s.offset_wh == last.offset_wh and s.calibration_id == last.calibration_id:
            merged[-1] = replace(last, end=s.end)
        else:
            merged.append(s)
    first = merged[0]
    if first.start > 0:
        merged.insert(0, Segment(0, first.start, ONE, 0, None, None))
    last = merged[-1]
    if last.end is not None:
        merged.append(Segment(last.end, None, ONE, 0, None, None))
    return merged


def segment_at(segs: Sequence[Segment], ts: int) -> Segment:
    for s in segs:
        if s.start <= ts and (s.end is None or ts < s.end):
            return s
    return IDENTITY


def pieces(segs: Sequence[Segment], a: int, b: int) -> list[tuple[int, int, Segment]]:
    """[a, b) cut at the segment edges: [(x, y, segment)]."""
    out: list[tuple[int, int, Segment]] = []
    for s in segs:
        x, y = max(a, s.start), min(b, s.end if s.end is not None else b)
        if y > x:
            out.append((x, y, s))
    return out or [(a, b, IDENTITY)]


def spread(segs: Sequence[Segment], a: int, b: int, raw_wh: int | Decimal) -> list[tuple[int, int, int]]:
    """What the counter rose evenly in [a, b), as energy: [(x, y, Wh)], each piece in its own segment."""
    return [(x, y, round_int(s.energy(Decimal(raw_wh) * (y - x) / (b - a)))) for x, y, s in pieces(segs, a, b)]


def scale(segs: Sequence[Segment], a: int, b: int) -> str:
    """The energy that one unit of the counter stands for in [a, b), as text to compare with: every value it has there."""
    return "/".join(dict.fromkeys(f"{float(s.energy(ONE)):.12g}" for _x, _y, s in pieces(segs, a, b)))


def shared(segs: Sequence[Segment], a: int, b: int, wh: int, *, day: bool = False) -> list[tuple[int, int, Segment, int]]:
    """METERS-RATIO-2790: the `wh` of one quarter hour [a, b) - or of one local day - by the segments it was counted in: [(x, y, segment, its Wh)], which
    add up to `wh`. Two meters that were swapped inside it have the part each of them counted (Segment.before). Where that is not known, all of it
    belongs to the meter it began with, as before there was anything to know."""
    mine = pieces(segs, a, b)
    if len(mine) == 1:
        return [(a, b, mine[0][2], wh)]
    ends = [wh]  # what was counted until the end of each piece, from the last one back
    for _x, _y, s in reversed(mine[1:]):
        ends.append(ends[-1] if s.before is None else max(0, min(ends[-1], s.before.day_wh if day else s.before.quarter_wh)))
    ends.reverse()
    return [(x, y, s, till - (ends[i - 1] if i else 0)) for i, ((x, y, s), till) in enumerate(zip(mine, ends))]


def quarter_energy(segs: Sequence[Segment], bucket: int, wh: int) -> Decimal:
    """The energy of one quarter hour that the store holds with `wh`."""
    return sum((s.energy(part) for _x, _y, s, part in shared(segs, bucket, bucket + st.BUCKET_S, wh)), Decimal(0))


def day_energy(segs: Sequence[Segment], a: int, b: int, wh: int) -> Decimal:
    """The energy of one local day [a, b) that the store holds with `wh`."""
    return sum((s.energy(part) for _x, _y, s, part in shared(segs, a, b, wh, day=True)), Decimal(0))


def swaps(segs: Sequence[Segment], a: int, b: int, tz: ZoneInfo, floor: int | None) -> list[tuple[int, int]]:
    """The days and the quarter hours in [a, b) that are read whole and divided by `shared`, in order: a meter was replaced in them, and the two are not
    read in one way. A day where all of it is asked for (that is what is kept the longest), else its quarter hour. `floor`: older quarter hours are gone."""
    out: set[tuple[int, int]] = set()
    for s in segs[1:]:
        lo, hi = st.day_bounds(st.local_date(s.start, tz), tz)
        if s.start != lo and a <= lo and hi <= b and (s.before is not None or (floor is not None and lo < floor)):
            out.add((lo, hi))
        elif s.before is not None and s.start % st.BUCKET_S:
            q = s.start - s.start % st.BUCKET_S
            if q < b and q + st.BUCKET_S > a:
                out.add((q, q + st.BUCKET_S))
    return sorted(out)


def all_identity(segs: Sequence[Segment], a: int, b: int) -> bool:
    """The store answers [a, b) as it is. The quarter hours at its two ends are looked at whole: the store divides them by time, and two meters that share
    one are not divided so (`shared`)."""
    return all(s.identity for _x, _y, s in pieces(segs, a - a % st.BUCKET_S, b + -b % st.BUCKET_S))


# ---------------------------------------------------------------- billed guard

def billed_until(conn: sqlite3.Connection, meter_id: str) -> int | None:
    """The end (UTC epoch seconds) of the last issued / sent / paid bill whose sealed snapshot contains the meter; None = never billed.
    A calibration may not start before it, a manual reading may not re-split energy before it, and an undo that would change
    energy before it is refused: issued bills stay reproducible."""
    try:
        row = conn.execute(
            """SELECT MAX(json_extract(b.snapshot_json, '$.period.end_utc')) FROM energy_bills b
               WHERE b.state IN ('issued', 'sent', 'paid')
                 AND EXISTS (SELECT 1 FROM json_each(b.snapshot_json, '$.meters') j WHERE json_extract(j.value, '$.meter_id') = ?)""",
            (meter_id,),
        ).fetchone()
    except sqlite3.Error:
        return None
    return _ts(row[0]) if row and row[0] else None


def first_free_day(billed: int, tz: ZoneInfo) -> dt.date:
    """TURNOVER-RATIO-SAME-DAY-2810: the first day whose midnight is not in a bill that ends at `billed`. A final bill can end at an hour (2.80), and
    then it is the day after: a calibration begins at a midnight."""
    day = st.local_date(billed, tz)
    return day if local_midnight(day, tz) >= billed else day + dt.timedelta(days=1)


def billed_through(conn: sqlite3.Connection, meter_id: str) -> int | None:
    """FIX-UTIL3-2571 (review CU4-10): the point up to which the issued / sent / paid bills billed THIS meter - the latest `meters[].end.at`
    of the meter in their sealed snapshots (what `carried_from` uses); None = never billed. A meter that stopped reporting before a period
    end was billed only to its last report; the rest is carried by the next bill."""
    try:
        row = conn.execute(
            """SELECT MAX(json_extract(j.value, '$.end.at')) FROM energy_bills b, json_each(b.snapshot_json, '$.meters') j
               WHERE b.state IN ('issued', 'sent', 'paid') AND json_extract(j.value, '$.meter_id') = ?""", (meter_id,)).fetchone()
    except sqlite3.Error:
        return None
    return _ts(row[0]) if row and row[0] else None


# ---------------------------------------------------------------- reading side helpers

def epoch_of(conn: sqlite3.Connection, meter_id: str, ts: int) -> tuple[sqlite3.Row | None, int, int | None]:
    """(the counter life that contains ts, its start, its end or None). The first life also covers anything before its start."""
    rows = conn.execute("SELECT * FROM energy_meter_epochs WHERE meter_id = ? ORDER BY started_at, created_at", (meter_id,)).fetchall()
    for i, e in enumerate(rows):
        lo = 0 if i == 0 else int(_ts(e["started_at"]) or 0)
        hi = _ts(e["ended_at"])
        if i + 1 < len(rows):
            nxt = int(_ts(rows[i + 1]["started_at"]) or 0)
            hi = nxt if hi is None else min(hi, nxt)
        if ts >= lo and (hi is None or ts < hi):
            return e, lo, hi
    return None, 0, None


def raw_reading_at(conn: sqlite3.Connection, store: st.EnergyStore, meter_id: str, ts: int) -> tuple[int | None, bool]:
    """The system counter (its own scale) at ts and whether a reading lies within 15 minutes, by the rule of every bill (energy_counter.reading_between)."""
    lives = [int(_ts(e["started_at"]) or 0) for e in conn.execute("SELECT started_at FROM energy_meter_epochs WHERE meter_id = ? ORDER BY started_at, created_at", (meter_id,)).fetchall()]
    return ec.reading_between(*store.reading_around(meter_id, ts), ts, lives[1:])[:2]


_iso = iso_from_epoch_or_none  # CR-TIMEUTIL-2436 (04:F14): the shared helper under this module's name, same text


def _kwh(wh: int | None) -> float | None:
    return None if wh is None else round(wh / 1000.0, 3)


def _user_names(conn: sqlite3.Connection, ids: set[str]) -> dict[str, str]:
    out: dict[str, str] = {}
    for uid in ids:
        r = conn.execute("SELECT display_name, username FROM users WHERE id = ?", (uid,)).fetchone()
        if r is not None:
            out[uid] = (r["display_name"] or "").strip() or r["username"]
    return out


def _can_undo(created_at: str, voided_at: str | None, now: int) -> tuple[bool, str | None]:
    until = int(parse_utc(created_at).timestamp()) + UNDO_WINDOW_S
    return (voided_at is None and now <= until), _iso(until)


# ---------------------------------------------------------------- manual readings

def typed_wh(r: Any) -> int:
    """What a kept reading says on the face of the meter."""
    return reading_wh(r["typed_value"], r["typed_unit"])[0]


def valued(r: Any, line: mr.Line | None) -> Any:
    """A kept reading with the energy it stands for now: a reading that was typed before the ratio was corrected follows the correction."""
    if line is None:
        return r
    return dict(r) | {"value_wh": primary_wh(typed_wh(r), line.at(int(parse_utc(r["read_at"]).timestamp())).ratio)}


def _monotonic(conn: sqlite3.Connection, meter_id: str, epoch_id: str, ts: int, face_wh: int, but: Sequence[str] = ()) -> None:
    """Readings of the same physical meter (counter life) never go down in time; one reading per instant. Compared as they are written on
    the meter (`face_wh`): its ratio may have been corrected between two of them. `but`: the readings this one takes the place of."""
    at, left = _iso(ts), f"AND id NOT IN ({','.join('?' * len(but))}) "
    same = conn.execute("SELECT 1 FROM energy_meter_manual_readings WHERE meter_id = ? AND read_at = ? AND voided_at IS NULL " + left, (meter_id, at, *but)).fetchone()
    if same:
        raise conflict("reading_exists", "כבר נשמרה קריאה למונה הזה באותו זמן.", fields=["read_at"])
    prev = conn.execute("SELECT read_at, value_wh, typed_value, typed_unit FROM energy_meter_manual_readings WHERE meter_id = ? AND epoch_id = ? AND voided_at IS NULL AND read_at < ? "
                        f"{left}ORDER BY read_at DESC LIMIT 1", (meter_id, epoch_id, at, *but)).fetchone()
    nxt = conn.execute("SELECT read_at, value_wh, typed_value, typed_unit FROM energy_meter_manual_readings WHERE meter_id = ? AND epoch_id = ? AND voided_at IS NULL AND read_at > ? "
                       f"{left}ORDER BY read_at LIMIT 1", (meter_id, epoch_id, at, *but)).fetchone()
    line = mr.corrected(conn, meter_id)
    if prev is not None and face_wh < typed_wh(prev):
        raise ApiError(422, "reading_not_monotonic", "הקריאה נמוכה מקריאה ידנית קודמת של אותו מונה.",
                       details={"fields": ["value"], "neighbour": {"read_at": prev["read_at"], "value_kwh": _kwh(valued(prev, line)["value_wh"])}})
    if nxt is not None and face_wh > typed_wh(nxt):
        raise ApiError(422, "reading_not_monotonic", "הקריאה גבוהה מקריאה ידנית מאוחרת יותר של אותו מונה.",
                       details={"fields": ["value"], "neighbour": {"read_at": nxt["read_at"], "value_kwh": _kwh(valued(nxt, line)["value_wh"])}})


ANCHORED = "כיול מבוסס על הקריאה הזו. בטלו קודם את הכיול."


def anchors_calibration(conn: sqlite3.Connection, reading_id: str) -> bool:
    return conn.execute("SELECT 1 FROM energy_meter_calibrations WHERE anchor_reading_id = ? AND voided_at IS NULL", (reading_id,)).fetchone() is not None


def save_reading(conn: sqlite3.Connection, store: st.EnergyStore, tz: ZoneInfo, meter: sqlite3.Row, *, read_at: int, value: Any, unit: str,
                 note: str | None, actor: str | None, now: int, dry_run: bool, correct: bool = False, named: bool = False) -> tuple[dict[str, Any], opening_reading.Look]:
    """Validate a typed reading, work out what it does, and - unless dry_run - store it (energy.db first, then the row). `typed_value`
    keeps what the person read off the meter, `value_wh` is the energy it stands for (primary_wh). `correct`: it is typed in the draft of a
    corrected bill, and takes the place of the opening reading that is there (services/opening_reading.py); `named`: whoever types may see the bills."""
    if meter["status"] == "retired":
        raise conflict("meter_retired", "המונה הוצא משימוש.")
    face_wh, typed = reading_wh(value, unit)
    if read_at > now + FUTURE_SLACK_S:
        raise ApiError(422, "validation", "זמן הקריאה בעתיד.", details={"fields": ["read_at"]})
    created = int(parse_utc(meter["created_at"]).timestamp())
    epoch, lo, hi = epoch_of(conn, meter["id"], read_at)
    before_meter = read_at < created - FUTURE_SLACK_S
    if epoch is None or (before_meter and read_at < created - HEAD_BACKDATE_S):
        raise ApiError(422, "validation", "זמן הקריאה לפני הוספת המונה למערכת.", details={"fields": ["read_at"]})
    line = mr.line(conn, meter["id"])
    ratio = line.at(read_at).ratio
    max_kw = line.counted_max_kw(float(meter["max_kw"]))
    value_wh = primary_wh(face_wh, ratio)
    segs = segments(conn, meter["id"])
    seg = segment_at(segs, read_at)
    counter_wh = seg.counter(value_wh)
    tail = None if hi is None else st.Tail(hi)
    look = opening_reading.look(conn, opening_reading.ELECTRICITY, store, meter["id"], epoch["id"], at=str(_iso(read_at)), ts=read_at, raw_wh=counter_wh,
                                billed_until=billed_until(conn, meter["id"]), correct=correct, max_kw=max_kw, epoch_lo=lo, epoch_hi=hi, tz=tz, tail=tail)
    _monotonic(conn, meter["id"], epoch["id"], read_at, face_wh, [r["id"] for r in look.old])
    if before_meter:
        # BILL-start-reading: before the meter was added only an opening reading (before the counter's first reading) is accepted
        if look.plan.reason != "head_gap":
            raise ApiError(422, "validation", "זמן הקריאה לפני הוספת המונה למערכת.", details={"fields": ["read_at"], "reason": look.plan.reason, "other_bill": look.other(named)})
    if any(anchors_calibration(conn, rid) for rid in look.gone):
        raise conflict("reading_anchors_calibration", ANCHORED)
    if not dry_run and look.plan.effect == "record" and any(r["read_at"] == _iso(read_at) for r in look.old):
        raise conflict("reading_exists", "כבר נשמרה קריאה למונה הזה באותו זמן.", fields=["read_at"])
    # what the system had then: never the typed number that is replaced
    sys_raw, exact = (None, False) if look.gone else raw_reading_at(conn, store, meter["id"], read_at)
    plan = look.plan if dry_run else look.write()
    system_wh = seg.physical(sys_raw)
    span_from = None
    if plan.effect == "allocation":
        span_from = _iso(read_at) if plan.reason == "head_gap" else (_iso(plan.prev[0]) if plan.prev else None)
    row = {
        "id": None, "meter_id": meter["id"], "epoch_id": epoch["id"], "read_at": _iso(read_at), "value_wh": value_wh, "typed_value": typed, "typed_unit": unit,
        "counter_wh": counter_wh, "system_raw_wh": sys_raw, "system_exact": 1 if exact else 0, "effect": plan.effect, "effect_reason": plan.reason,
        "span_from": span_from,
        "span_to": _iso(plan.next[0]) if plan.effect == "allocation" and plan.next else None,
        "note": (note or "").strip()[:500] or None, "created_by": actor, "created_at": _iso(now), "voided_at": None, "voided_by": None, "void_reason": None,
    }
    if dry_run:
        use = store.manual_use(meter["id"], plan, ts=read_at, raw_wh=counter_wh, tz=tz, energy=_energy_of(segs, seg))
        out = reading_out(row, seg_physical=system_wh, now=now, names={}) | ({} if ratio == 1 else {"ratio": ratio}) | {"use": None if use is None else {
            "from": _iso(use.start), "to": _iso(use.end), "kwh": _kwh(use.wh), "typical_daily_kwh": _kwh(use.typical_daily_wh), "expected_kwh": _kwh(use.expected_wh),
            "unusual": use.unusual, "divided": use.divided}}
        return out, look
    rid = new_id()
    row["id"] = rid
    try:
        conn.execute(
            """INSERT INTO energy_meter_manual_readings(id, meter_id, epoch_id, read_at, value_wh, typed_value, typed_unit, counter_wh, system_raw_wh,
               system_exact, effect, effect_reason, span_from, span_to, note, created_by, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
            (rid, row["meter_id"], row["epoch_id"], row["read_at"], value_wh, typed, unit, counter_wh, sys_raw, row["system_exact"], plan.effect, plan.reason,
             row["span_from"], row["span_to"], row["note"], actor, row["created_at"]))
        if plan.effect == "allocation":
            opening_reading.mark_gone(conn, opening_reading.ELECTRICITY, look, row["created_at"], actor)
        _follow_tail(conn, meter["id"], tail, tz)
    except sqlite3.Error:
        if plan.effect == "allocation":  # keep energy.db and the main database in step
            look.back()
        raise
    return reading_out(row, seg_physical=system_wh, now=now, names=_user_names(conn, {actor} if actor else set())), look


def _energy_of(segs: Sequence[Segment], seg: Segment) -> st.Energy | None:
    """How the counter of `seg` is read as energy; None where a stored Wh is one."""
    return None if all(s.identity for s in segs) else st.Energy(seg.energy, lambda a, b, wh: day_energy(segs, a, b, wh))


def _follow_tail(conn: sqlite3.Connection, meter_id: str, tail: st.Tail | None, tz: ZoneInfo) -> None:
    """METERS-RATIO-2790: a counter life that is over was changed, and the meters after it began in a quarter hour and a day that hold that much more. What
    is not known stays not known."""
    if tail is None or not (tail.quarter_wh or tail.day_wh):
        return
    for e in conn.execute("SELECT id, started_at FROM energy_meter_epochs WHERE meter_id = ? AND before_day_wh IS NOT NULL", (meter_id,)).fetchall():
        at = int(_ts(e["started_at"]) or 0)
        if at < tail.at or st.local_date(at, tz) != st.local_date(tail.at, tz):
            continue
        same = at // st.BUCKET_S == tail.at // st.BUCKET_S
        conn.execute("UPDATE energy_meter_epochs SET before_quarter_wh = before_quarter_wh + ?, before_day_wh = before_day_wh + ? WHERE id = ?",
                     (tail.quarter_wh if same else 0, tail.day_wh, e["id"]))


def reading_out(r: Any, *, seg_physical: int | None, now: int, names: dict[str, str]) -> dict[str, Any]:
    can, until = _can_undo(r["created_at"], r["voided_at"], now)
    deviation = None if seg_physical is None else r["value_wh"] - seg_physical
    return {
        "id": r["id"], "read_at": r["read_at"], "value_wh": r["value_wh"], "value_kwh": _kwh(r["value_wh"]), "typed_value": r["typed_value"], "typed_unit": r["typed_unit"],
        "counter_kwh": _kwh(r["counter_wh"]), "system_kwh": _kwh(seg_physical), "system_exact": bool(r["system_exact"]), "deviation_kwh": _kwh(deviation),
        "effect": r["effect"], "effect_reason": r["effect_reason"], "message": EFFECT_TEXT.get(r["effect_reason"], ""),
        "span_from": r["span_from"], "span_to": r["span_to"], "note": r["note"],
        "created_at": r["created_at"], "created_by": r["created_by"], "created_by_name": names.get(r["created_by"] or "", None),
        "voided_at": r["voided_at"], "voided_by": r["voided_by"], "voided_by_name": names.get(r["voided_by"] or "", None), "void_reason": r["void_reason"],
        "can_undo": can, "undo_until": until,
    }


def undo_reading(conn: sqlite3.Connection, store: st.EnergyStore, tz: ZoneInfo, meter: sqlite3.Row, reading_id: str, *, reason: str | None,
                 actor: str | None, now: int) -> sqlite3.Row:
    r = conn.execute("SELECT * FROM energy_meter_manual_readings WHERE id = ? AND meter_id = ?", (reading_id, meter["id"])).fetchone()
    if r is None:
        raise ApiError(404, "not_found", "הקריאה לא נמצאה.")
    if r["voided_at"] is not None:
        raise conflict("already_undone", "הקריאה כבר בוטלה.")
    if now > int(parse_utc(r["created_at"]).timestamp()) + UNDO_WINDOW_S:
        raise conflict("undo_window_passed", "עבר הזמן שבו אפשר לבטל את הקריאה (24 שעות).")
    if anchors_calibration(conn, reading_id):
        raise conflict("reading_anchors_calibration", ANCHORED)
    if r["effect"] == "allocation":
        # FIX-UTIL3-2571 (review CU4-10): a replaced meter's final reading is judged by what the sealed bills billed of THIS meter (its own
        # end point), not by their period end - a meter silent since before the last period end was billed only up to its last report
        billed = billed_through(conn, meter["id"]) if r["effect_reason"] == "replacement_final" else billed_until(conn, meter["id"])
        start = _ts(r["span_from"]) or 0
        if billed is not None and billed > start:
            raise conflict("reading_billed", "הצריכה שהקריאה שינתה כבר חויבה, ולכן אי אפשר לבטל אותה.")
        _e, lo, hi = epoch_of(conn, meter["id"], int(parse_utc(r["read_at"]).timestamp()))
        tail = None if hi is None else st.Tail(hi)
        if r["effect_reason"] == "replacement_final":  # FIX-UTIL3-2571 (CU3-03): the energy the replaced meter's final reading added
            hint = (start, int(r["system_raw_wh"])) if r["span_from"] and r["system_raw_wh"] is not None else None
            refused = store.undo_epoch_final(meter["id"], ts=int(parse_utc(r["read_at"]).timestamp()), raw_wh=int(r["counter_wh"]), epoch_lo=lo, tz=tz,
                                             prev_hint=hint, tail=tail)
        else:
            refused = store.undo_manual_reading(meter["id"], ts=int(parse_utc(r["read_at"]).timestamp()), raw_wh=int(r["counter_wh"]), epoch_lo=lo, epoch_hi=hi, tz=tz,
                                                tail=tail)
        if refused:
            raise conflict("undo_refused", UNDO_REFUSED.get(refused, UNDO_REFUSED["counter_changed"]), reason=refused)
        _follow_tail(conn, meter["id"], tail, tz)
    conn.execute("UPDATE energy_meter_manual_readings SET voided_at = ?, voided_by = ?, void_reason = ? WHERE id = ?",
                 (_iso(now), actor, (reason or "").strip()[:300] or None, reading_id))
    if r["effect_reason"] in final_reading.REASONS:  # the closed counter life no longer shows the undone final reading
        conn.execute("UPDATE energy_meter_epochs SET end_reading_wh = NULL WHERE id = ? AND meter_id = ?", (r["epoch_id"], meter["id"]))
    return conn.execute("SELECT * FROM energy_meter_manual_readings WHERE id = ?", (reading_id,)).fetchone()


# ---------------------------------------------------------------- FIX-UTIL3-2571 (review CU3-03 / CU3-16): a meter replacement's final reading

def replacement_checks(conn: sqlite3.Connection, store: st.EnergyStore, tz: ZoneInfo, meter: sqlite3.Row, *, at: int, final_wh: int | None,
                       face_final: int | None, explicit_at: bool) -> dict[str, Any]:
    """The checks a replacement and its preview share (raises the refusals) and what the typed final reading does.
    - CU3-16: never inside a billed span, and an explicit `at` never at or before the counter's latest reading (the screens never send it);
    - CU3-03: the final reading is never lower than an earlier manual reading of the same counter life, and is judged against the recent daily use.
      METER-REPLACE-REFUSED-READING-2810: one that is not counted - above the meter's power cap over the gap since the last report, lower than the
      last reading, or after an unclear one - is said with its amount and needs a confirmation (`plan.warnings`).
    `final_wh` is the energy, `face_final` what is written on the meter; `max_kw` the power limit on the scale of its counter.
    Returns {epoch, lo, seg, counter_final, max_kw, plan} (plan None without a typed final reading)."""
    if meter["status"] == "retired":
        raise conflict("meter_retired", "המונה הוצא משימוש.")
    epoch, lo, hi = epoch_of(conn, meter["id"], at)
    if epoch is None or hi is not None or int(_ts(epoch["started_at"]) or 0) >= at:
        raise ApiError(422, "validation", "מועד ההחלפה חייב להיות אחרי תחילת המונה הנוכחי.", details={"fields": ["at"]})
    billed = billed_until(conn, meter["id"])
    if billed is not None and at < billed:
        raise conflict("replace_billed", "מועד ההחלפה בתוך תקופה שכבר חויבה. אפשר להחליף רק אחרי סוף החשבון האחרון.", fields=["at"], billed_until=_iso(billed))
    last = store.last_reading_ts(meter["id"])
    if explicit_at and last is not None and at <= last:
        raise ApiError(422, "replace_before_last_reading", "מועד ההחלפה לפני הקריאה האחרונה של המונה במערכת.",
                       details={"fields": ["at"], "last_reading_at": _iso(last)})
    segs = segments(conn, meter["id"])
    seg = segment_at(segs, at - 1)
    max_kw = mr.line(conn, meter["id"]).counted_max_kw(float(meter["max_kw"]))
    if final_wh is None or face_final is None:
        return {"epoch": epoch, "lo": lo, "seg": seg, "counter_final": None, "max_kw": max_kw, "plan": None}
    _monotonic(conn, meter["id"], epoch["id"], at - 1, face_final)
    counter_final = seg.counter(final_wh)
    plan = store.plan_final(meter["id"], at=at, final_wh=counter_final, max_kw=max_kw, epoch_lo=lo, tz=tz, energy=_energy_of(segs, seg))
    return {"epoch": epoch, "lo": lo, "seg": seg, "counter_final": counter_final, "max_kw": max_kw, "plan": plan}


SAME_NUMBER = 1000   # thousandths of a kWh or a litre: two readings this close are the same number
CATCH_UP_S = 900     # a source may be this far ahead of the last reading the counter took


def shown_primary(face_wh: int | None, ratio: float) -> int | None:
    """`primary_wh` of what a source shows; a number no meter can show is nothing to compare with, not a refusal."""
    if face_wh is None or face_wh * ratio > MAX_VALUE_WH:
        return None
    return primary_wh(face_wh, ratio)


def shows_old_meter(shown: int | None, info: st.CursorInfo | None, *, final: int | None, max_rate: float, now: int) -> bool:
    """METER-REPLACE-START-2800: the source still shows the number of the meter that was taken out - its final reading, or what it may have
    reached since the last reading the counter took (`max_rate`: kW, or litres an hour). Such a number is no start reading of the new meter."""
    if shown is None:
        return False
    if final is not None and abs(shown - final) <= SAME_NUMBER:
        return True
    return _may_be_old(shown, info, max_rate, CATCH_UP_S, now) is True


def shows_new_meter(shown: int | None, info: st.CursorInfo | None, *, max_rate: float, now: int) -> bool:
    """The source shows a number the registered meter cannot have reached, however long nothing was taken from it: the new meter's own. Until this
    meter has reported once, such a number is as likely still the one of the meter before it, and nothing is said."""
    return shown is not None and not (info is not None and info.typed) and _may_be_old(shown, info, max_rate, None, now) is False


def _may_be_old(shown: int, info: st.CursorInfo | None, max_rate: float, within: int | None, now: int) -> bool | None:
    """None: the counter has taken no reading yet, so there is nothing to tell by."""
    if info is None or info.last_value_wh is None or info.last_ts is None:
        return None
    gap = max(0, now - info.last_ts)
    ahead = max_rate * (gap if within is None else min(gap, within)) / 3.6
    return -SAME_NUMBER <= shown - info.last_value_wh <= ahead + SAME_NUMBER


def start_check(*, start_wh: int, shown_wh: int | None, slack: int, plan: st.FinalPlan | None, at: int, now: int) -> dict[str, Any]:
    """METERS-EASY-CONNECT-2780, METER-REPLACE-START-2800: the start reading of the new meter against what the source shows now: the first
    sample after the replacement adds the difference. More than a normal day's use since the replacement - or, with no history to judge
    by, more than `slack` - needs an explicit yes, and so does a start reading above what the meter shows. `shown_wh` None: nothing to
    compare with. Wh, or millilitres of a water meter."""
    added = None if shown_wh is None else shown_wh - start_wh
    day = (plan.typical_daily_wh if plan is not None else None) or 0
    jump = added is not None and (added < -slack or added > max(day, st.REPLACE_OUTLIER_FACTOR * day * max(0, now - at) // 86400) + slack)
    return {"jump": jump, "start": start_wh, "shown": shown_wh, "added": added}


def confirmed(body: Any, preview: dict[str, Any]) -> bool:
    """METER-REPLACE-REFUSED-READING-2810: the confirmation of a replacement is for the warnings that the dialog showed (`seen`), and not for one that came
    up since, while the meter went on. None: a client that does not say what it showed. Electricity and water."""
    return bool(body.confirm) and (body.seen is None or {w["code"] for w in preview["warnings"]} <= set(body.seen))


def replacement_preview(chk: dict[str, Any], *, at: int) -> dict[str, Any]:
    """The preview's answer: what the final reading adds (physical kWh, through the calibration in force before the replacement), the
    recent daily use it was judged against, and the warnings that need an explicit confirmation."""
    plan: st.FinalPlan | None = chk["plan"]
    seg: Segment = chk["seg"]
    final = None
    if plan is not None:
        alloc = plan.effect == "allocation"
        final = {
            "effect": plan.effect, "reason": plan.reason, "from": _iso(plan.t0), "to": _iso(at),
            "last_reading_kwh": _kwh(seg.physical(plan.v0)), "added_kwh": _kwh(round_int(seg.energy(plan.wh)) if alloc else 0),
            "typical_daily_kwh": _kwh(plan.typical_daily_wh), "expected_kwh": _kwh(plan.expected_wh),
            "not_counted_kwh": None if plan.left_out is None else _kwh(round_int(seg.energy(plan.left_out))),
            "possible_kwh": None if plan.cap_wh is None else _kwh(round_int(seg.energy(plan.cap_wh))),
        }
    warnings = [{"code": c, "at": _iso(t)} for c, t in (plan.warnings if plan is not None else ())]
    start = chk["start"]
    if start["jump"]:
        warnings.append({"code": "start_jump", "at": None})
    return {"at": _iso(at), "final": final, "warnings": warnings, "needs_confirm": bool(warnings), "undo_window_hours": UNDO_WINDOW_S // 3600,
            "start": {"ratio": chk["ratio"], "reading_kwh": _kwh(start["start"]), "shown_kwh": _kwh(start["shown"]), "added_kwh": _kwh(start["added"]),
                      "old_meter_shown": start["old"]}}


def record_replacement_final(conn: sqlite3.Connection, meter: sqlite3.Row, chk: dict[str, Any], plan: st.FinalPlan | None, *, at: int, final_wh: int,
                             typed: str, actor: str | None, now: int) -> str | None:
    """Keep the typed final reading as a manual reading of the closed counter life (read_at = the replacement - 1 s, where the store holds
    it), so the log shows it and `undo_reading` can take its energy back within UNDO_WINDOW_S while nothing billed depends on it."""
    if plan is None:
        return None
    alloc = plan.effect == "allocation"
    rid = new_id()
    conn.execute(
        """INSERT INTO energy_meter_manual_readings(id, meter_id, epoch_id, read_at, value_wh, typed_value, typed_unit, counter_wh, system_raw_wh,
           system_exact, effect, effect_reason, span_from, span_to, note, created_by, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
        (rid, meter["id"], chk["epoch"]["id"], _iso(at - 1), final_wh, typed, "kWh", chk["counter_final"], plan.v0, 0,
         "allocation" if alloc else "record", final_reading.reason(plan.effect, plan.reason),
         _iso(plan.t0) if alloc else None, _iso(at) if alloc else None, None, actor, _iso(now)))
    return rid


# ---------------------------------------------------------------- calibrations

def local_midnight(day: dt.date, tz: ZoneInfo) -> int:
    return st.day_bounds(day, tz)[0]


def save_calibration(conn: sqlite3.Connection, store: st.EnergyStore, tz: ZoneInfo, meter: sqlite3.Row, *, effective_date: dt.date, factor: Any,
                     offset_kwh: Any | None, anchor_reading_id: str | None, note: str | None, actor: str | None, now: int, dry_run: bool) -> dict[str, Any]:
    if meter["status"] == "retired":
        raise conflict("meter_retired", "המונה הוצא משימוש.")
    f = parse_factor(factor)
    at = local_midnight(effective_date, tz)
    epoch = conn.execute("SELECT * FROM energy_meter_epochs WHERE meter_id = ? AND ended_at IS NULL ORDER BY started_at DESC LIMIT 1", (meter["id"],)).fetchone()
    if epoch is None:
        raise conflict("meter_retired", "למונה אין תקופת מונה פעילה.")
    epoch_start = int(parse_utc(epoch["started_at"]).timestamp())
    if at < local_midnight(st.local_date(epoch_start, tz), tz):
        raise ApiError(422, "calibration_before_counter", "התאריך מוקדם מתחילת המונה הנוכחי.", details={"fields": ["effective_date"]})
    if at > now + 366 * 86400:
        raise ApiError(422, "validation", "אפשר לקבוע כיול עד שנה קדימה.", details={"fields": ["effective_date"]})
    last = conn.execute("SELECT effective_date, effective_from FROM energy_meter_calibrations WHERE meter_id = ? AND epoch_id = ? AND voided_at IS NULL "
                        "ORDER BY effective_from DESC LIMIT 1", (meter["id"], epoch["id"])).fetchone()
    if last is not None and at <= int(parse_utc(last["effective_from"]).timestamp()):
        raise conflict("calibration_not_after_last", "כיול חדש חייב להתחיל אחרי הכיול האחרון (" + _fmt_date(last["effective_date"]) + ").",
                       fields=["effective_date"], last_date=last["effective_date"])
    billed = billed_until(conn, meter["id"])
    if billed is not None and at < billed:
        day = first_free_day(billed, tz)
        raise conflict("calibration_billed", "התקופה עד " + _fmt_date(day.isoformat()) + " כבר חויבה. אפשר לכייל רק מהתאריך הזה והלאה.",
                       fields=["effective_date"], first_date=day.isoformat())
    line = mr.corrected(conn, meter["id"])
    here = None if line is None else line.at(at)
    if anchor_reading_id:
        a = conn.execute("SELECT * FROM energy_meter_manual_readings WHERE id = ? AND meter_id = ? AND voided_at IS NULL", (anchor_reading_id, meter["id"])).fetchone()
        if a is None:
            raise ApiError(422, "validation", "הקריאה שנבחרה לא נמצאה.", details={"fields": ["anchor_reading_id"]})
        if a["epoch_id"] != epoch["id"]:
            raise ApiError(422, "validation", "הקריאה שנבחרה שייכת למונה קודם.", details={"fields": ["anchor_reading_id"]})
        raw = a["counter_wh"] if a["effect"] == "allocation" else a["system_raw_wh"]
        if raw is None:
            raise ApiError(422, "anchor_without_counter", "אין ערך מונה במערכת לזמן הקריאה הזו, ולכן אי אפשר לכייל לפיה.", details={"fields": ["anchor_reading_id"]})
        if here is None:
            offset_wh = int(a["value_wh"]) - round_int(f * int(raw))
        else:
            offset_wh = primary_wh(typed_wh(a), here.ratio) - round_int(f * int(raw) * Decimal(str(here.ratio)) / Decimal(str(here.counted)))
    else:
        offset_wh = 0 if offset_kwh is None else round_int(to_decimal(offset_kwh, "offset_kwh") * 1000)
    if abs(offset_wh) > MAX_OFFSET_WH:
        raise ApiError(422, "validation", "ההפרש גדול מדי.", details={"fields": ["offset_kwh"]})
    row = {"id": None, "meter_id": meter["id"], "epoch_id": epoch["id"], "effective_date": effective_date.isoformat(), "effective_from": _iso(at),
           "factor": factor_text(f), "offset_wh": offset_wh, "anchor_reading_id": anchor_reading_id or None, "note": (note or "").strip()[:500] or None,
           "created_by": actor, "created_at": _iso(now), "voided_at": None, "voided_by": None, "void_reason": None}
    if dry_run:
        return calibration_out(row, now=now, names={}, in_force=False)
    row["id"] = new_id()
    conn.execute("""INSERT INTO energy_meter_calibrations(id, meter_id, epoch_id, effective_date, effective_from, factor, offset_wh, anchor_reading_id, note,
                    created_by, created_at, ratio) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)""",
                 (row["id"], row["meter_id"], row["epoch_id"], row["effective_date"], row["effective_from"], row["factor"], offset_wh, row["anchor_reading_id"],
                  row["note"], actor, row["created_at"], None if here is None else here.ratio))
    return calibration_out(row, now=now, names=_user_names(conn, {actor} if actor else set()), in_force=False)


def _fmt_date(iso_date: str) -> str:
    d = dt.date.fromisoformat(iso_date)
    return f"{d.day:02d}.{d.month:02d}.{d.year}"


def calibration_out(c: Any, *, now: int, names: dict[str, str], in_force: bool) -> dict[str, Any]:
    can, until = _can_undo(c["created_at"], c["voided_at"], now)
    return {
        "id": c["id"], "effective_date": c["effective_date"], "effective_from": c["effective_from"], "factor": c["factor"], "offset_wh": c["offset_wh"],
        "offset_kwh": _kwh(c["offset_wh"]), "anchor_reading_id": c["anchor_reading_id"], "note": c["note"], "in_force": in_force,
        "created_at": c["created_at"], "created_by": c["created_by"], "created_by_name": names.get(c["created_by"] or "", None),
        "voided_at": c["voided_at"], "voided_by": c["voided_by"], "voided_by_name": names.get(c["voided_by"] or "", None), "void_reason": c["void_reason"],
        "can_undo": can, "undo_until": until,
    }


def undo_calibration(conn: sqlite3.Connection, meter: sqlite3.Row, calibration_id: str, *, reason: str | None, actor: str | None, now: int) -> None:
    c = conn.execute("SELECT * FROM energy_meter_calibrations WHERE id = ? AND meter_id = ?", (calibration_id, meter["id"])).fetchone()
    if c is None:
        raise ApiError(404, "not_found", "הכיול לא נמצא.")
    if c["voided_at"] is not None:
        raise conflict("already_undone", "הכיול כבר בוטל.")
    if now > int(parse_utc(c["created_at"]).timestamp()) + UNDO_WINDOW_S:
        raise conflict("undo_window_passed", "עבר הזמן שבו אפשר לבטל את הכיול (24 שעות). אפשר להגדיר כיול חדש.")
    billed = billed_until(conn, meter["id"])
    if billed is not None and billed > int(parse_utc(c["effective_from"]).timestamp()):
        raise conflict("calibration_billed", "חשבון שהופק כבר משתמש בכיול הזה, ולכן אי אפשר לבטל אותו. אפשר להגדיר כיול חדש.")
    conn.execute("UPDATE energy_meter_calibrations SET voided_at = ?, voided_by = ?, void_reason = ? WHERE id = ?",
                 (_iso(now), actor, (reason or "").strip()[:300] or None, calibration_id))


# ---------------------------------------------------------------- the log of one meter

def suggestion(rows: Sequence[Any], current_epoch_id: str | None) -> dict[str, Any] | None:
    """A factor from the two latest readings of the current counter life that the system measured itself (a system reading within
    15 minutes, saved for comparison), at least a day apart: factor = physical change / system change. Only a hint - nothing applies
    it unless a person saves a calibration."""
    usable = [r for r in rows if r["voided_at"] is None and r["epoch_id"] == current_epoch_id and r["system_exact"] and r["system_raw_wh"] is not None
              and r["effect"] == "record"]
    usable.sort(key=lambda r: r["read_at"])
    for i in range(len(usable) - 1, 0, -1):
        b = usable[i]
        for a in reversed(usable[:i]):
            if int(parse_utc(b["read_at"]).timestamp()) - int(parse_utc(a["read_at"]).timestamp()) < 86400:
                continue
            d_sys = int(b["system_raw_wh"]) - int(a["system_raw_wh"])
            d_phys = int(b["value_wh"]) - int(a["value_wh"])
            if d_sys <= 0 or d_phys <= 0:
                return None
            f = (Decimal(d_phys) / Decimal(d_sys)).quantize(Decimal("0.0001"), rounding=ROUND_HALF_UP)
            if not FACTOR_MIN <= f <= FACTOR_MAX:
                return None
            return {"factor": factor_text(f), "from_reading_id": a["id"], "to_reading_id": b["id"], "anchor_reading_id": b["id"]}
    return None


def meter_log(conn: sqlite3.Connection, store: st.EnergyStore, tz: ZoneInfo, meter: sqlite3.Row, *, now: int) -> dict[str, Any]:
    readings = conn.execute("SELECT * FROM energy_meter_manual_readings WHERE meter_id = ? ORDER BY read_at DESC, created_at DESC", (meter["id"],)).fetchall()
    cals = conn.execute("SELECT * FROM energy_meter_calibrations WHERE meter_id = ? ORDER BY effective_from DESC, created_at DESC", (meter["id"],)).fetchall()
    ids = {x for r in [*readings, *cals] for x in (r["created_by"], r["voided_by"]) if x}
    names = _user_names(conn, ids)
    segs = segments(conn, meter["id"])
    current = segment_at(segs, now)
    epoch = conn.execute("SELECT id FROM energy_meter_epochs WHERE meter_id = ? AND ended_at IS NULL ORDER BY started_at DESC LIMIT 1", (meter["id"],)).fetchone()
    items = []
    line = mr.corrected(conn, meter["id"])
    for r in readings:
        seg = segment_at(segs, int(parse_utc(r["read_at"]).timestamp()))
        items.append(reading_out(valued(r, line), seg_physical=seg.physical(r["system_raw_wh"]), now=now, names=names))
    billed = billed_until(conn, meter["id"])
    return {
        "meter_id": meter["id"],
        "items": items,
        "calibrations": [calibration_out(c, now=now, names=names, in_force=c["id"] == current.calibration_id) for c in cals],
        "calibration": {"factor": factor_text(current.factor), "offset_kwh": _kwh(current.offset_wh), "calibration_id": current.calibration_id,
                        "effective_date": current.effective_date, "identity": not current.calibrated},
        # both readings of a suggestion on the scale of the counter: what the face of the meter shows, as it is counted
        "suggestion": suggestion(readings if line is None else [dict(r) | {"value_wh": primary_wh(typed_wh(r), line.spans[-1].counted)} for r in readings],
                                 epoch["id"] if epoch else None),
        "billed_until": _iso(billed),
        "first_calibration_date": (first_free_day(billed, tz).isoformat() if billed else None),
        "undo_window_hours": UNDO_WINDOW_S // 3600,
        "units": list(UNIT_WH),
    }


def readings_between(conn: sqlite3.Connection, meter_id: str, start: int, end: int) -> list[sqlite3.Row]:
    """Non-voided manual readings with start <= read_at < end (bill notes)."""
    if not has_tables(conn):
        return []
    return conn.execute("SELECT * FROM energy_meter_manual_readings WHERE meter_id = ? AND voided_at IS NULL AND read_at >= ? AND read_at < ? ORDER BY read_at",
                        (meter_id, _iso(start), _iso(end))).fetchall()
