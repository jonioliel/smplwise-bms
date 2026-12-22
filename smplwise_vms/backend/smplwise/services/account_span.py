"""CUSTOMER-TURNOVER-2780: the days of a billing account that belong to its customer, when the place passed from one customer to another.

The meter of a unit goes on counting for the next customer, so an account that ended with a turnover, or began with one, must not reach
over that day: not in a bill, not in the history of the account and not in the chart on the paper. An account that was never part of a
turnover has no row here and nothing about it changes.

One settings row per account (`customers.account.<energy|water>.<account id>`): dates only, both ends included. The mark holds also when
the customers' switch is turned off later."""
from __future__ import annotations

import datetime as dt
import json
import sqlite3
from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from typing import Any

from ..db import get_setting, set_setting
from ..errors import conflict
from ..i18n import register, t
from . import energy_periods as per

KEY = "customers.account."

register("account_span", {
    "passed_on": ("המקום עבר ללקוח אחר, והחשבון הזה שייך רק לימים של הלקוח שלו.",
                  "The place passed to another customer, and this account covers only the days of its own customer."),
})


@dataclass(frozen=True)
class Span:
    first: dt.date | None = None
    last: dt.date | None = None

    def ends_with(self, p: per.Period) -> bool:
        """The bill of `p` is the last one of the account."""
        return self.last == p.last_day

    def covers(self, p: per.Period) -> bool:
        return (self.first is None or p.start >= self.first) and (self.last is None or p.last_day <= self.last)

    def clip(self, periods: Iterable[per.Period]) -> list[per.Period]:
        """The part of each period that is the customer's own; a period without one is left out."""
        out = []
        for p in periods:
            start = max(p.start, self.first) if self.first else p.start
            end = min(p.end, self.last + dt.timedelta(days=1)) if self.last else p.end
            if start < end:
                out.append(per.Period(start, end))
        return out


def of(conn: sqlite3.Connection, medium: str, account_id: str) -> Span:
    raw = get_setting(conn, f"{KEY}{medium}.{account_id}")
    if not raw:
        return Span()
    first, last = json.loads(raw)
    return Span(dt.date.fromisoformat(first) if first else None, dt.date.fromisoformat(last) if last else None)


def write(conn: sqlite3.Connection, medium: str, account_id: str, span: Span) -> None:
    key = f"{KEY}{medium}.{account_id}"
    if span == Span():
        conn.execute("DELETE FROM settings WHERE key = ?", (key,))
    else:
        set_setting(conn, key, json.dumps([d.isoformat() if d else None for d in (span.first, span.last)]))


def refuse_bill(conn: sqlite3.Connection, medium: str, account_id: str, p: per.Period) -> None:
    """A bill over days of the other customer."""
    span = of(conn, medium, account_id)
    if not span.covers(p):
        raise conflict("account_passed_on", t("account_span.passed_on"), **_days(span))


def refuse_change(conn: sqlite3.Connection, medium: str, account: Mapping[str, Any], fields: Mapping[str, Any]) -> None:
    """Opening the closed account again or starting the new one earlier would bill the same days twice; the closed account under another
    customer would show him the days of this one."""
    span = of(conn, medium, account["id"])
    start = fields.get("first_period_start")
    opens = fields.get("status") == "active" and account["status"] != "active"
    moves = fields.get("customer_id") not in (None, account["customer_id"])
    if (span.last and (opens or moves)) or (span.first and start and str(start) < span.first.isoformat()):
        raise conflict("account_passed_on", t("account_span.passed_on"), **_days(span))


def _days(span: Span) -> dict[str, str | None]:
    return {"first_day": span.first.isoformat() if span.first else None, "last_day": span.last.isoformat() if span.last else None}
