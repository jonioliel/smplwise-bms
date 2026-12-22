"""CUSTOMER-TURNOVER-2780: the days of a billing account that belong to its customer, when the place passed from one customer to another.

The meter of a unit goes on counting for the next customer, so an account that ended with a turnover, or began with one, must not reach
over that day: not in a bill, not in the history of the account and not in the chart on the paper. An account that was never part of a
turnover has no row here and nothing about it changes.

An account that was opened without a turnover may still be on a meter that counted for somebody else before. `own` finds that day for
whatever only shows the past (the history, the chart). It writes nothing and refuses nothing, and it is not used while the customers are off.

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


_ENTERED = """SELECT
  EXISTS (SELECT 1 FROM {0}_account_meters l JOIN {0}_account_meters k ON k.meter_id = l.meter_id JOIN {0}_accounts o ON o.id = k.account_id
          WHERE l.account_id = :id AND o.customer_id != :customer_id AND o.deleted_at IS NULL AND o.first_period_start < :first_period_start) AS taken_over,
  (SELECT MAX(h.starts_on) FROM customers c JOIN customer_holdings h ON h.customer_id = c.id WHERE c.energy_customer_id = :customer_id
          AND h.starts_on <= :first_period_start AND (h.ends_on IS NULL OR h.ends_on >= :first_period_start)) AS stay
  WHERE EXISTS (SELECT 1 FROM settings WHERE key = 'customers.enabled' AND value = 'true')"""


def entered(conn: sqlite3.Connection, medium: str, account: Mapping[str, Any]) -> str | None:
    """The first day the meters of an account are its customer's: the account's own first day when a meter was on an earlier account of
    somebody else, or the start of the stay the account was opened in. None: nothing says that somebody else was there before."""
    said = {k: account[k] for k in ("id", "customer_id", "first_period_start")}
    row = conn.execute(_ENTERED.format(medium), said).fetchone()
    if row is None:
        return None
    return account["first_period_start"] if row["taken_over"] else row["stay"]


def own(conn: sqlite3.Connection, medium: str, account: Mapping[str, Any]) -> Span:
    """The days that may be shown to the account's customer."""
    span = of(conn, medium, account["id"])
    first = None if span.first else entered(conn, medium, account)
    return Span(dt.date.fromisoformat(first), span.last) if first else span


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
