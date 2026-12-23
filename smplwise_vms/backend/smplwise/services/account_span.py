"""CUSTOMER-TURNOVER-2780: the days of a billing account that belong to its customer, when the place passed from one customer to another.

The meter of a unit goes on counting for the next customer, so an account that ended with a turnover, or began with one, must not reach
over that day: not in a bill, not in the history of the account and not in the chart on the paper. An account that was never part of a
turnover has no row here and nothing about it changes.

An account that was opened without a turnover may still be on a meter that counted for somebody else before. `own` finds that day for
whatever only shows the past (the history, the chart). It writes nothing and refuses nothing. The accounts of a meter are known with the
customers on or off (BILL-PAPER-2790); the stay in a place is known only while they are on.

An account with days of its customer does not pass to another one by editing it (`refuse_move`), so a day never changes hands without a
turnover or a new account.

Two active accounts of one customer that count the same meter charge every day of it twice, so `refuse_second` keeps the second one out
while the customers are on.

One settings row per account (`customers.account.<energy|water>.<account id>`): dates only, both ends included. The mark holds also when
the customers' switch is turned off later.

A turnover inside a day (TURNOVER-HOUR-AND-CARD-2800) is a second row, `customers.account_hours.<energy|water>.<account id>`: the instants
(UTC) his first day begins and his last day ends. That day is then in the dates of both accounts, and `edges` gives each of them his own
part of it. Only the instant is kept; what was used before and after it is read from the readings every time."""
from __future__ import annotations

import datetime as dt
import json
import sqlite3
from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from decimal import Decimal
from typing import Any

from ..db import get_setting, set_setting
from ..errors import conflict
from ..i18n import register, t
from . import energy_formula as fx
from . import energy_periods as per

KEY = "customers.account."
HOURS = "customers.account_hours."

register("account_span", {
    "passed_on": ("המקום עבר ללקוח אחר, והחשבון הזה שייך רק לימים של הלקוח שלו.",
                  "The place passed to another customer, and this account covers only the days of its own customer."),
    "other_turnover": ("בחשבון הזה יש ימים של הלקוח הנוכחי, ולכן לא מחליפים בו את הלקוח. כשלקוח אחר נכנס למקום, עושים \"החלפת לקוח\" בכרטיס של הלקוח הנוכחי. "
                       "אם הלקוח נבחר בטעות ועוד לא הופק לו חשבון, מוחקים את החשבון ופותחים חדש ללקוח הנכון.",
                       "This account has days of its current customer, so the customer is not changed here. When somebody else enters the place, use \"Customer turnover\" on the card "
                       "of the current customer. If the customer was chosen by mistake and no bill was issued yet, delete the account and open a new one for the right customer."),
    "other_new_account": ("בחשבון הזה יש ימים של הלקוח הנוכחי, ולכן לא מחליפים בו את הלקוח. כשלקוח אחר נכנס, מפיקים לנוכחי חשבון אחרון עד יום המעבר, משהים את החשבון, "
                          "ופותחים חשבון חדש ללקוח הבא מהיום שאחריו. אם הלקוח נבחר בטעות ועוד לא הופק לו חשבון, מוחקים את החשבון ופותחים חדש ללקוח הנכון.",
                          "This account has days of its current customer, so the customer is not changed here. When somebody else enters, issue the last bill of the current one up to the "
                          "day of the change, pause the account, and open a new account for the next customer from the day after. If the customer was chosen by mistake and no bill was "
                          "issued yet, delete the account and open a new one for the right customer."),
    "exists": ("ללקוח כבר יש חשבון פעיל שסופר את אותו מונה, \"{name}\", ושני חשבונות היו מחייבים כל יום פעמיים. יש להשהות את החשבון הקיים, או לבחור מונה אחר.",
               "The customer already has an active account that counts the same meter, \"{name}\", and two accounts would charge every day twice. Pause the existing account, or choose another meter."),
})


@dataclass(frozen=True)
class Span:
    first: dt.date | None = None
    last: dt.date | None = None
    starts_at: dt.datetime | None = None  # inside the first day; None: its midnight
    ends_at: dt.datetime | None = None  # inside the last day; None: the midnight after it

    def ends_with(self, p: per.Period) -> bool:
        """The bill of `p` is the last one of the account."""
        return self.last == p.last_day

    def over(self, now: dt.datetime, tz: str) -> bool:
        """The meters count for somebody else by now."""
        return now >= self.ends_at if self.ends_at else self.last is not None and per.local_date(now, tz) > self.last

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
    return Span(dt.date.fromisoformat(first) if first else None, dt.date.fromisoformat(last) if last else None, *_hours(conn, medium, account_id))


def _hours(conn: sqlite3.Connection, medium: str, account_id: str) -> tuple[dt.datetime | None, dt.datetime | None]:
    raw = get_setting(conn, f"{HOURS}{medium}.{account_id}")
    starts, ends = json.loads(raw) if raw else (None, None)
    return dt.datetime.fromisoformat(starts) if starts else None, dt.datetime.fromisoformat(ends) if ends else None


def edges(conn: sqlite3.Connection, medium: str, account: Mapping[str, Any], p: per.Period) -> tuple[dt.datetime, dt.datetime]:
    """The instants a period of the account begins and ends: local midnights, but for the hour of a turnover on its first or its last day."""
    tz = account["timezone"]
    start, end = per.utc_window(p, tz)
    span = of(conn, medium, account["id"])
    return (span.starts_at or start) if span.first == p.start else start, (span.ends_at or end) if span.last == p.last_day else end


_ENTERED = """SELECT
  EXISTS (SELECT 1 FROM {0}_account_meters l JOIN {0}_account_meters k ON k.meter_id = l.meter_id JOIN {0}_accounts o ON o.id = k.account_id
          WHERE l.account_id = :id AND o.customer_id != :customer_id AND o.deleted_at IS NULL AND o.first_period_start < :first_period_start) AS taken_over,
  (SELECT MAX(h.starts_on) FROM customers c JOIN customer_holdings h ON h.customer_id = c.id WHERE c.energy_customer_id = :customer_id
          AND h.starts_on <= :first_period_start AND (h.ends_on IS NULL OR h.ends_on >= :first_period_start)
          AND EXISTS (SELECT 1 FROM settings WHERE key = 'customers.enabled' AND value = 'true')) AS stay"""


def entered(conn: sqlite3.Connection, medium: str, account: Mapping[str, Any]) -> str | None:
    """The first day the meters of an account are its customer's: the account's own first day when a meter was on an earlier account of
    somebody else, or the start of the stay the account was opened in. None: nothing says that somebody else was there before."""
    said = {k: account[k] for k in ("id", "customer_id", "first_period_start")}
    row = conn.execute(_ENTERED.format(medium), said).fetchone()
    return account["first_period_start"] if row["taken_over"] else row["stay"]


def own(conn: sqlite3.Connection, medium: str, account: Mapping[str, Any]) -> Span:
    """The days that may be shown to the account's customer."""
    span = of(conn, medium, account["id"])
    first = None if span.first else entered(conn, medium, account)
    return Span(dt.date.fromisoformat(first), span.last, None, span.ends_at) if first else span


def said(at: dt.date | None) -> str | None:
    """A day, or an instant in UTC, as it is stored."""
    if isinstance(at, dt.datetime):
        return at.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    return at.isoformat() if at else None


def write(conn: sqlite3.Connection, medium: str, account_id: str, span: Span) -> None:
    for prefix, pair in ((KEY, (span.first, span.last)), (HOURS, (span.starts_at, span.ends_at))):
        key = f"{prefix}{medium}.{account_id}"
        if pair == (None, None):
            conn.execute("DELETE FROM settings WHERE key = ?", (key,))
        else:
            set_setting(conn, key, json.dumps([said(d) for d in pair]))


def split_at(conn: sqlite3.Connection, medium: str, meter_id: str | None = None) -> list[Any]:
    """The instants inside a day at which a meter passed on to another customer (epoch seconds); without a meter, (meter id, instant) of all."""
    out = set()
    for r in conn.execute(f"SELECT m.meter_id, s.value FROM {medium}_account_meters m JOIN settings s ON s.key = '{HOURS}{medium}.' || m.account_id "
                          "WHERE ? IS NULL OR m.meter_id = ?", (meter_id, meter_id)).fetchall():
        out |= {(r["meter_id"], int(dt.datetime.fromisoformat(at.replace("Z", "+00:00")).timestamp())) for at in json.loads(r["value"]) if at}
    return sorted(out) if meter_id is None else sorted(at for _meter, at in out)


def split_days(conn: sqlite3.Connection, medium: str, tz: dt.tzinfo) -> list[tuple[str, int, int]]:
    """(meter id, start, end) of every day that is split between two customers. Its quarter hours are kept when those around it are deleted:
    the part of each is always computed from them, so a reading that is corrected later is in both, and no second number has to follow it."""
    out = set()
    for meter, at in split_at(conn, medium):
        day = dt.datetime.fromtimestamp(at, tz).date()
        a, b = (int(dt.datetime.combine(d, dt.time(), tz).timestamp()) for d in (day, day + dt.timedelta(days=1)))
        out.add((meter, a, b))
    return sorted(out)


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
    if moves:
        refuse_move(conn, medium, account, str(fields["customer_id"]))


def refuse_move(conn: sqlite3.Connection, medium: str, account: Mapping[str, Any], to: str) -> None:
    """The account under another customer (`to`), while it has a bill of somebody else or days in a stay of its own customer: those days
    would be billed and shown to `to`. An account without either was opened for the wrong customer and is corrected. `by` is the way that
    works: the turnover when there is a place to turn over, else a last bill, a rest and a new account."""
    if get_setting(conn, "customers.enabled") != "true":
        return
    stays = conn.execute("SELECT h.id FROM customers c JOIN customer_holdings h ON h.customer_id = c.id WHERE c.energy_customer_id = ? AND (h.ends_on IS NULL OR h.ends_on >= ?)",
                         (account["customer_id"], account["first_period_start"])).fetchall()
    if not stays and conn.execute(f"SELECT 1 FROM {medium}_bills WHERE account_id = ? AND customer_id != ? AND state != 'void' LIMIT 1", (account["id"], to)).fetchone() is None:
        return
    from .customer_turnover import turned_over

    passed = turned_over(conn)
    by = "turnover" if any(h["id"] not in passed for h in stays) else "new_account"
    raise conflict("account_other_customer", t(f"account_span.other_{by}"), by=by)


def counts(account: Mapping[str, Any]) -> dict[str, Decimal]:
    """How many times an account charges each of its meters. A meter its formula takes off is not here."""
    return {meter: times for meter, times in fx.linear(json.loads(account["formula_json"])).coef.items() if times > 0}


def refuse_second(conn: sqlite3.Connection, medium: str, account: Mapping[str, Any] | None, fields: Mapping[str, Any]) -> None:
    """A second active account of a customer on a meter. Asked when an account is made (`account` None), wakes, moves to another customer or
    gets another formula, so whoever has two from before can still change the rest of them. A meter that is split between accounts, or
    taken off in one of them, is charged once and is fine."""
    now = {"id": "", "status": "active", **(dict(account) if account else {}), **fields}
    asked = account is None or any(k in fields and fields[k] != account[k] for k in ("status", "customer_id", "formula_json"))
    if not asked or now["status"] != "active" or get_setting(conn, "customers.enabled") != "true":
        return
    mine = counts(now)
    others = conn.execute(f"SELECT id, name, formula_json FROM {medium}_accounts WHERE customer_id = ? AND id != ? AND status = 'active' AND deleted_at IS NULL "
                          "ORDER BY created_at, id", (now["customer_id"], now["id"])).fetchall()
    for meter, times in mine.items():
        on = [(o, c[meter]) for o in others if meter in (c := counts(o))]
        if on and times + sum(c for _o, c in on) > 1:
            raise conflict("account_exists", t("account_span.exists", name=on[0][0]["name"]), account_id=on[0][0]["id"], meter_id=meter)


def _days(span: Span) -> dict[str, str | None]:
    return {"first_day": span.first.isoformat() if span.first else None, "last_day": span.last.isoformat() if span.last else None}
