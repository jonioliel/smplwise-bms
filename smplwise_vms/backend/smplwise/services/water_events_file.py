"""EXPORTS-CUT-SILENT-2820: the water alerts as the lines of a file, in the words of their screen (frontend/src/water/ui.ts `eventValue`,
`eventKindLabel`, frontend/src/electricity/unit-name.ts `spotOf`). The times are the site's, with the year: the file holds years."""
from __future__ import annotations

import datetime as dt
import re
import sqlite3
from typing import Any

from . import water_meters as wm
from .tenants import gate_unit_names as gu
from .tickets.text_hygiene import csv_cell
from .timeutil import parse_utc

WORDS: dict[str, dict[str, str]] = {
    "he": {"head": "מונה|אזור|סוג|מאז|עד|ערך|מצב", "shared": "משותף",
           "night_flow": "דליפה · ספיקה רציפה בלילה", "burst": "פריצה", "abnormal": "צריכה חריגה", "offline": "לא מדווח", "health": "תקלה במונה",
           "rate": "{v} ליטר לשעה", "rate_over": "{v} ליטר לשעה (סף {t})", "usual": "{v} מ״ק, רגיל {m}", "old": "שולח קריאות ישנות, נזילה לא נבדקת כרגע",
           "open": "פתוחה", "acked": "אושרה · {who}", "closed": "נסגרה", "snoozed": "מנודנדת עד {t}"},
    "en": {"head": "Meter|Area|Kind|Since|Until|Value|State", "shared": "Shared",
           "night_flow": "Leak · continuous night flow", "burst": "Burst", "abnormal": "Abnormal use", "offline": "Not reporting", "health": "Meter fault",
           "rate": "{v} L/h", "rate_over": "{v} L/h (threshold {t})", "usual": "{v} m³, usual {m}", "old": "Sends old readings, leaks are not checked now",
           "open": "Open", "acked": "Acknowledged · {who}", "closed": "Closed", "snoozed": "Snoozed until {t}"},
}
_A_WORD = re.compile(r"[^\W\d_]{2,}")


def _number(v: Any) -> float | None:
    return float(v) if isinstance(v, (int, float)) and not isinstance(v, bool) else None


def _short(v: float) -> str:
    """At most one digit after the point, as the screen writes a flow."""
    return f"{v:,.1f}".removesuffix(".0")


class Lines:
    """The words, the zone and the kinds of units, read once for one file."""

    def __init__(self, conn: sqlite3.Connection, lang: str, now: int) -> None:
        self.w, self.lang = WORDS[lang], lang
        self.tz = wm.tz_of(conn)
        self.units = gu.names(conn)
        self.head = self.w["head"].split("|")
        self.stamp = dt.datetime.fromtimestamp(now, self.tz).strftime("%Y%m%d-%H%M")

    def row(self, e: dict[str, Any]) -> list[Any]:
        """One line of an alert as the API answers it."""
        return [csv_cell(x) for x in (e["meter_name"], self._where(e), self.w.get(e["kind"], e["kind"]), self._at(e["opened_at"]), self._at(e["closed_at"]),
                                      self._value(e), self._state(e))]

    def _at(self, iso: str | None) -> str:
        return parse_utc(iso).astimezone(self.tz).strftime("%Y-%m-%d %H:%M") if iso else ""

    def _where(self, e: dict[str, Any]) -> str:
        at = e.get("place")
        if not at:
            return " · ".join(x for x in (e["area_name"], e["floor_name"]) if x)
        label = at["unit_label"] or self.w["shared"]
        if at["unit_label"] and not _A_WORD.search(label):
            label = f"{self.units.forms(at['unit_kind'])[self.lang][0]} {label}"
        return f"{label} · {at['floor_name']}"

    def _value(self, e: dict[str, Any]) -> str:
        v = e["value"]
        if e["kind"] in ("night_flow", "burst"):
            rate, over = _number(v.get("floor_lph", v.get("rate_lph"))), _number(v.get("threshold_lph"))
            if rate is None:
                return ""
            return self.w["rate"].format(v=_short(rate)) if over is None else self.w["rate_over"].format(v=_short(rate), t=_short(over))
        if e["kind"] == "abnormal" and (today := _number(v.get("today_l"))) is not None:
            usual = _number(v.get("median_l"))
            return self.w["usual"].format(v=f"{today / 1000:,.3f}", m="-" if usual is None else f"{usual / 1000:,.3f}")
        return self.w["old"] if e["kind"] == "offline" and v.get("old_numbers") else ""

    def _state(self, e: dict[str, Any]) -> str:
        if e["closed_at"]:
            return self.w["closed"]
        if e["snoozed_until"]:
            return self.w["snoozed"].format(t=self._at(e["snoozed_until"]))
        return self.w["acked"].format(who=e["ack_by_display"] or "").rstrip(" ·") if e["ack_at"] else self.w["open"]
