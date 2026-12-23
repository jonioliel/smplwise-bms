"""TURNOVER-HOUR-AND-CARD-2800, the hour of a turnover (services/customer_turnover.py): when exactly who leaves is gone and who enters is
there, and what a person read on a meter then (docs/changes/TURNOVER-HOUR-AND-CARD-2800.md).

Only the instants are kept, in UTC; an hour the person typed is of the installation's clock. Without an hour everything is a whole day.
The bill follows the measurement. A typed reading is compared with it, and one that is far from it needs a reason, which stays with the
turnover: more than 1% of what the meter counted on that day, or more than 5 kWh / 0.5 m3, whichever is more."""
from __future__ import annotations

import datetime as dt
from collections.abc import Mapping
from dataclasses import dataclass
from decimal import Decimal
from typing import Any

from ..errors import ApiError
from ..i18n import register, t
from . import customers
from . import energy_periods as per
from . import energy_pricing as px
from .energy_consumption import QUARTER_S

LEAST = {"energy": Decimal("5"), "water": Decimal("0.5")}  # in the unit of the bill
SHARE = Decimal("0.01")  # of the day that is split, not of the number on the meter
GAP = dt.timedelta(minutes=30)  # from here on a typed reading can split what was used between two reports (energy_store.MANUAL_MIN_GAP_S)

register("turnover_hour", {
    "no_such_hour": ("השעה {time} לא קיימת ב־{day}: השעון עבר קדימה באותו לילה.", "There is no {time} on {day}: the clock was moved forward that night."),
    "hour_not_over": ("השעה {day} עוד לא הגיעה, ולכן אין קריאה אחרונה.", "{day} is still to come, so there is no last reading."),
    "no_closing_reading": ("אין קריאה של \"{name}\" ל־{day}.", "There is no reading of \"{name}\" for {day}."),
    "no_opening_reading": ("אין קריאה של \"{name}\" ל־{day}.", "There is no reading of \"{name}\" for {day}."),
    "not_reported": ("\"{name}\" לא דיווח עד {day}. החשבון הסופי יסתיים בדיווח האחרון של המונה.", "\"{name}\" did not report until {day}. The final bill will end at its last report."),
    "hour_not_kept": ("המדידות של {day} כבר נשמרות רק לפי יום, ולכן אי אפשר לחלק אותו בין שני הלקוחות. אפשר לרשום את ההחלפה בלי שעה, לפי חצות.",
                      "The measurements of {day} are kept only by day by now, so it cannot be split between the two customers. The turnover can be registered without an hour, by midnight."),
    "billed_whole_day": ("חשבון {number} של הלקוח שעוזב כבר הופק, והוא כולל את כל {last}. יש לבטל אותו במסך החשבונות ולבדוק שוב: החלק של הלקוח שעוזב מהיום הזה ייכנס לחשבון הסופי. "
                         "אפשר גם לרשום את ההחלפה בלי שעה.",
                         "Bill {number} of the leaving customer was issued, and it covers all of {last}. Cancel it on the bills screen and check again: the part of that day until the hour "
                         "goes into the final bill. The turnover can also be registered without an hour."),
    "paid_whole_day": ("חשבון {number} של הלקוח שעוזב כבר שולם, והוא כולל את כל {last}. אפשר לרשום את ההחלפה בלי שעה, והמקום יעבור ללקוח הבא מ־{next}. התשלום על שאר היום מוסדר בין הלקוחות.",
                       "Bill {number} of the leaving customer is already paid, and it covers all of {last}. The turnover can be registered without an hour, and the place passes to the next customer "
                       "from {next}. The payment for the rest of that day is settled between the customers."),
    "correction_whole_day": ("טיוטת התיקון לחשבון {number} כוללת את כל {last}. יש למחוק אותה במסך החשבונות ולבדוק שוב. אפשר גם לרשום את ההחלפה בלי שעה.",
                             "The correction draft of bill {number} covers all of {last}. Delete it on the bills screen and check again. The turnover can also be registered without an hour."),
    "reading_compared": ("על המונה \"{name}\" הוקלד {typed}, והמדידה ל־{day} היא {measured}. ההפרש הוא {difference} {unit}, והחשבון הוא לפי המדידה.",
                         "{typed} was typed for the meter \"{name}\", and the measurement for {day} is {measured}. The difference is {difference} {unit}, and the bill follows the measurement."),
    "reading_differs": ("על המונה \"{name}\" הוקלד {typed}, והמדידה ל־{day} היא {measured}. ההפרש הוא {difference} {unit}, יותר מהמותר ({limit}). החשבון הוא לפי המדידה. "
                        "אפשר לתקן את מה שהוקלד, או לכתוב סיבה ולהמשיך.",
                        "{typed} was typed for the meter \"{name}\", and the measurement for {day} is {measured}. The difference is {difference} {unit}, more than allowed ({limit}). The bill "
                        "follows the measurement. Correct what was typed, or write a reason and go on."),
    "reason_needed": ("יש הפרש גדול בין מה שהוקלד למדידה. כדי לשמור צריך לכתוב סיבה.", "What was typed is far from the measurement. Write a reason to save."),
    "unit_kWh": ("קוט״ש", "kWh"),
    "unit_m3": ("מ״ק", "m3"),
})


@dataclass(frozen=True)
class When:
    last: dt.date  # of who leaves; the day that is split is also the first one of who enters
    first: dt.date | None
    until: dt.datetime | None  # inside the last day; None: the midnight after it
    since: dt.datetime | None  # inside the first day; None: its midnight
    ended: bool  # he left before; now the next one enters
    zone: str
    twice: tuple[str, ...]  # the hours that came twice that night, when the clock was moved back

    def closing(self, zone: str | None = None) -> dt.datetime:
        return self.until or per.local_midnight_utc(self.last + dt.timedelta(days=1), zone or self.zone)

    def opening(self, zone: str | None = None) -> dt.datetime | None:
        return self.since or (per.local_midnight_utc(self.first, zone or self.zone) if self.first else None)

    def said(self, day: dt.date) -> str:
        """The day, and the hour inside it when there is one."""
        at = self.until if day == self.last and self.until else self.since if day == self.first and self.since else None
        return moment(at, self.zone) if at else day.strftime("%d.%m.%Y")


def moment(at: dt.datetime, zone: str) -> str:
    return at.astimezone(per.zone(zone)).strftime("%d.%m.%Y %H:%M")


def clock(at: dt.datetime, zone: str) -> str:
    return at.astimezone(per.zone(zone)).strftime("%H:%M")


def times(when: When) -> dict[str, str]:
    """`ends_time` and `starts_time` of an answer: only of a turnover inside a day."""
    return {name: clock(at, when.zone) for name, at in (("ends_time", when.until), ("starts_time", when.since)) if at}


def _bad(message: Any, *fields: str) -> ApiError:
    return ApiError(422, "validation", message, details={"fields": list(fields)})


def _instant(day: dt.date, time: str, later: bool, zone: str, field: str) -> tuple[dt.datetime, bool]:
    """(the instant, whether that hour came twice). `later`: the second time."""
    said = dt.datetime.combine(day, dt.time.fromisoformat(time))
    one, two = (said.replace(tzinfo=per.zone(zone), fold=fold).astimezone(dt.timezone.utc) for fold in (0, 1))
    if one.astimezone(per.zone(zone)).replace(tzinfo=None) != said:
        raise _bad(t("turnover_hour.no_such_hour", time=time, day=day.strftime("%d.%m.%Y")), field)
    return (two if later else one), one != two


def read(conn: Any, body: Mapping[str, Any], h: Mapping[str, Any]) -> When:
    """The days and the hours of the request, over the stay `h` of who leaves. Without `ends_on` he leaves when the next one enters: in the
    same instant when it has an hour, else on the day before."""
    zone, day = customers._zone(conn), dt.date.fromisoformat
    first = day(body["starts_on"]) if body["starts_on"] else None
    last = day(body["ends_on"]) if body["ends_on"] else None
    since = until = None
    twice = []
    if first and body.get("starts_time") not in (None, "00:00"):
        since, again = _instant(first, body["starts_time"], bool(body.get("starts_later")), zone, "starts_time")
        twice += ["starts_time"] if again else []
    if last and body.get("ends_time") == "00:00":  # he had nothing of that day
        last -= dt.timedelta(days=1)
    elif last and body.get("ends_time"):
        until, again = _instant(last, body["ends_time"], bool(body.get("ends_later")), zone, "ends_time")
        twice += ["ends_time"] if again else []
    left = h["ends_on"] is not None and (h["ends_on"] < customers._today(conn) or customers.left(h))
    his = dt.datetime.fromisoformat(h["ends_at"]) if h["ends_at"] else None
    ended = left and first is not None and (last is None or (last.isoformat() == h["ends_on"] and until in (None, his)))
    if ended:
        last, until = day(h["ends_on"]), his
    elif last is None:
        assert first is not None  # the body has one of the two days
        last, until = (first, since) if since else (first - dt.timedelta(days=1), None)
    when = When(last, first, until, since, ended, zone, tuple(twice))
    opening = when.opening()
    if h["starts_on"] and (last < day(h["starts_on"]) or (h["starts_at"] and when.closing() <= dt.datetime.fromisoformat(h["starts_at"]))) or (opening and when.closing() > opening):
        raise _bad(customers.msg("period"), "ends_on")
    return when


# ---------------------------------------------------------------- the measurements

def splits(provider: Any, meter_id: str, at: dt.datetime | None, zone: str) -> bool:
    """Whether the day of `at` can still be split: its quarter hours are deleted one day, and only its total stays."""
    if at is None:
        return True
    quarter = at - dt.timedelta(seconds=at.timestamp() % QUARTER_S)
    midnight = per.local_midnight_utc(per.local_date(at, zone), zone)
    try:
        if midnight < quarter:
            provider.consumption(meter_id, midnight, quarter)
    except ValueError:
        return False
    return True


def reported_around(provider: Any, meter_id: str, at: dt.datetime) -> bool:
    """The meter was quiet at `at`, between two reports: a typed reading decides how what was used in between is split."""
    r = provider.reading_at(meter_id, at)
    return not r.exact and r.before_at is not None and r.after_at is not None and r.after_at - r.before_at >= GAP


def plain(value: str) -> str:
    """A quantity inside a sentence: "84210.000" is "84,210" (three zeros after a point read as thousands)."""
    return f"{Decimal(value):,f}".rstrip("0").rstrip(".") if "." in value else f"{Decimal(value):,f}"


def compare(medium: str, unit: str, typed: Decimal, measured: str | None, used: Decimal | None) -> dict[str, Any]:
    """A typed reading beside the measured one. `used`: what the meter counted on that day, None when nobody knows."""
    if measured is None:
        return {"value": str(px.r3(typed)), "difference": None, "limit": None, "large": False}
    difference, limit = typed - Decimal(measured), max(LEAST[medium], (used or Decimal(0)) * SHARE)
    return {"value": str(px.r3(typed)), "difference": str(px.r3(difference)), "limit": str(px.r3(limit)), "large": abs(difference) > limit}
