"""SHIFT-ROSTER-2820: the local hours of a part as real instants (contract, section 4). Pure.

A day is a local date; the arithmetic is on UTC, so the night the clock moves has 7 or 9 hours. The end of a part and the start of the next one go
through the same function, so no gap and no overlap can appear between them."""
from __future__ import annotations

import datetime as dt
from zoneinfo import ZoneInfo

UTC = dt.timezone.utc


def instant(day: dt.date, hhmm: str, tz: ZoneInfo) -> dt.datetime:
    """A local time as an instant. One that does not exist reads as the clock jumped over it (02:30 -> 03:30), one that exists twice is the first."""
    h, m = hhmm.split(":")
    return dt.datetime(day.year, day.month, day.day, int(h), int(m), tzinfo=tz, fold=0).astimezone(UTC)


def span(day: dt.date, start: str, end: str, tz: ZoneInfo) -> tuple[dt.datetime, dt.datetime]:
    """[from, to) of a part that starts on `day`; an end that is not after the start is on the next day."""
    a = instant(day, start, tz)
    b = instant(day if end > start else day + dt.timedelta(days=1), end, tz)
    return a, max(b, a + dt.timedelta(minutes=1))  # 02:30-03:15 on the night of the jump would end before it starts


def local_day(at: dt.datetime, tz: ZoneInfo) -> dt.date:
    return at.astimezone(tz).date()


def weekday(day: dt.date) -> int:
    """0 is Sunday."""
    return day.isoweekday() % 7


def now_utc() -> dt.datetime:
    """The clock of the shift area (tests replace it)."""
    return dt.datetime.now(UTC)
