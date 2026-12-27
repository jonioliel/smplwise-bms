"""BILL-DRAFT-CLEANUP-2800: the days of an account that should be on a bill and are on none, and the days somebody decided to leave so.

The days from the first bill of an account to its last one should all be billed (DATA-RULES-2-2550), also when one of these bills was cancelled.
Any bill that was not cancelled covers its days, a draft too: they are being billed. Read for the account page only, never written into a bill.

BILL-DAYS-NOT-BILLED-2820: and the days that no bill will ever have, said at once and not after the next bill (services/bill_never.py). Days that were billed in
another group with the same meters are not without a bill (bill_same_days.charged).

Who does not want a bill for such days gives them up with a reason, and they are not named again until the decision is taken back. One
settings row per account that has such days (`billing.given_up.<energy|water>.<account id>`): a list, both ends included."""
from __future__ import annotations

import datetime as dt
import json
import sqlite3
from collections.abc import Collection, Iterable, Mapping
from dataclasses import dataclass
from decimal import Decimal
from itertools import pairwise
from typing import TYPE_CHECKING, Any

from ..audit import audit
from ..db import get_setting, now_iso, set_setting
from ..errors import ApiError, conflict
from ..i18n import register, t
from . import account_span, bill_never, bill_same_days
from . import energy_periods as per

if TYPE_CHECKING:
    from .bill_ledger import BillKind

KEY = "billing.given_up."

register("bill_gaps", {
    "reason": ("צריך לכתוב למה אין צורך בחשבון לימים האלה.", "Write why there will be no bill for these days."),
    "changed": ("הימים האלה כבר לא חסרים, או שהשתנו בינתיים. יש לרענן את הדף.", "These days are no longer missing, or they changed meanwhile. Refresh the page."),
})


@dataclass(frozen=True)
class Gap:
    days: per.Period
    cancelled: bool  # a bill of these days, or of some of them, was cancelled
    why: str | None = None  # of bill_never; None: between the bills of the account, or cancelled

    def as_api(self) -> dict[str, Any]:
        return {**self.days.as_api(), "cancelled": self.cancelled, **({"why": self.why} if self.why else {})}


def _period(first: str, end: str) -> per.Period:
    return per.Period(dt.date.fromisoformat(first), dt.date.fromisoformat(end))


def _on(day: dt.date, periods: Iterable[per.Period]) -> bool:
    return any(p.start <= day < p.end for p in periods)


def _left(wanted: list[per.Period], taken: list[per.Period], cuts: Collection[dt.date] = ()) -> list[per.Period]:
    """The days of `wanted` that are not in `taken`, oldest first. Neighbours are one period, except at a day of `cuts`."""
    out: list[per.Period] = []
    for a, b in pairwise(sorted({*cuts, *(d for p in (*wanted, *taken) for d in (p.start, p.end))})):
        if not _on(a, wanted) or _on(a, taken):
            continue
        if out and out[-1].end == a and a not in cuts:
            out[-1] = per.Period(out[-1].start, b)
        else:
            out.append(per.Period(a, b))
    return out


def _bills(kind: BillKind, conn: sqlite3.Connection, account_id: str) -> list[tuple[per.Period, str]]:
    return [(_period(r["period_start"], r["period_end"]), r["state"])
            for r in conn.execute(f"SELECT period_start, period_end, state FROM {kind.table} WHERE account_id = ?", (account_id,)).fetchall()]


@dataclass(frozen=True)
class Missing:
    """The days of an account that no bill of its own has. `gaps` takes off what other groups were billed for, which is read only when days are missing."""
    coefficients: Mapping[str, Decimal]
    wanted: list[per.Period]
    taken: list[per.Period]
    cuts: set[dt.date]
    left: list[per.Period]
    between: list[per.Period]
    cancelled: list[per.Period]
    ended: list[tuple[per.Period, str]]
    ahead: list[per.Period]

    def gaps(self, elsewhere: list[per.Period]) -> list[Gap]:
        """Oldest first. Two cancelled bills that follow each other are two gaps, and so are two periods outside the days from the first bill to the last one:
        each has a bill of its own."""
        left = _left(self.wanted, self.taken + elsewhere, self.cuts) if elsewhere else self.left
        return sorted([*map(self._gap, left), *(Gap(p, False, bill_never.AHEAD) for p in self.ahead)], key=lambda g: g.days.start)

    def _gap(self, p: per.Period) -> Gap:
        void = any(p.start < c.end and c.start < p.end for c in self.cancelled)
        inside = void or any(b.start <= p.start and p.end <= b.end for b in self.between)
        return Gap(p, void, None if inside else next((why for q, why in self.ended if q.start < p.end and p.start < q.end), bill_never.PART))


def missing(kind: BillKind, conn: sqlite3.Connection, account: Mapping[str, Any], provider: Any, now: dt.datetime) -> Missing:
    bills = _bills(kind, conn, account["id"])
    issued = [p for p, state in bills if state in kind.issued_states]
    begins = dt.date.fromisoformat(account["first_period_start"])
    span = account_span.of(conn, kind.name, account["id"])  # a bill can be made only for the days of the customer
    cancelled = [per.Period(max(p.start, begins), p.end) for p in span.clip(p for p, state in bills if state == "void") if p.end > begins]
    made = issued + cancelled
    between = [per.Period(min(p.start for p in made), max(p.end for p in made))] if made else []
    covered = [p for p, state in bills if state != "void"]
    lost = bill_never.of(kind, conn, account, provider, now, covered, span.last)
    ended = [(q, why) for p, why in lost.ended for q in span.clip([p])]
    running = span.clip(lost.running)
    today = per.local_date(now, account["timezone"])
    taken = covered + given_up_days(kind, conn, account["id"])
    wanted = [*between, *(p for p, _why in ended), *(p for p in _left(running, taken) if p.end <= today)]
    cuts = ({p.start for p in cancelled} & {p.end for p in cancelled}) | {d for p, _why in ended for d in (p.start, p.end) if not any(b.start < d < b.end for b in between)}
    goes_on = account["auto_mode"] != "off" and account["status"] == "active"
    ahead = [p for p in _left(running, [*taken, *cancelled]) if p.end > today] if goes_on else []
    return Missing(bill_never.coefficients(account), wanted, taken, cuts, _left(wanted, taken, cuts), between, cancelled, ended, ahead)


def of_all(kind: BillKind, conn: sqlite3.Connection, accounts: Iterable[Mapping[str, Any]], provider: Any, now: dt.datetime) -> list[tuple[Mapping[str, Any], list[Gap]]]:
    """Each account with the days that wait for a bill or for a decision. The bills of other groups are read once for all of them."""
    found = [(a, missing(kind, conn, a, provider, now)) for a in accounts]
    days = [p for _a, m in found for p in m.left]
    meters = {mid for _a, m in found if m.left for mid in m.coefficients}
    others = bill_same_days.charges(kind, conn, meters, per.Period(min(p.start for p in days), max(p.end for p in days))) if days else {}
    return [(a, m.gaps(bill_same_days.charged(others, a["id"], m.coefficients, m.left) if m.left else [])) for a, m in found]


def of(kind: BillKind, conn: sqlite3.Connection, account: Mapping[str, Any], provider: Any, now: dt.datetime) -> list[Gap]:
    return of_all(kind, conn, [account], provider, now)[0][1]


def status(kind: BillKind, conn: sqlite3.Connection, account: Mapping[str, Any], reasons: bool, provider: Any, now: dt.datetime) -> dict[str, Any]:
    """What the account page says. A reason is free text about a customer, so it is for whoever may see his bills."""
    out: dict[str, Any] = {"billing_gaps": [g.as_api() for g in of(kind, conn, account, provider, now)]}
    return {**out, "days_given_up": given_up(kind, conn, account["id"])} if reasons else out


def only_draft(kind: BillKind, conn: sqlite3.Connection, account_id: str, days: per.Period) -> bool:
    """A bill of these days was cancelled, no issued bill has them, and nobody gave them up: a draft of them is the one that bills them."""
    bills = _bills(kind, conn, account_id)
    if any(p.start < days.end and days.start < p.end for p, state in bills if state in kind.issued_states):
        return False
    cancelled = [per.Period(max(p.start, days.start), min(p.end, days.end)) for p, state in bills if state == "void" and p.start < days.end and days.start < p.end]
    return bool(_left(cancelled, given_up_days(kind, conn, account_id)))


# ================================================================ the days that were given up

def given_up(kind: BillKind, conn: sqlite3.Connection, account_id: str) -> list[dict[str, Any]]:
    """`{from, to, reason, at, by}`, oldest first."""
    raw = get_setting(conn, f"{KEY}{kind.name}.{account_id}")
    return json.loads(raw) if raw else []


def given_up_days(kind: BillKind, conn: sqlite3.Connection, account_id: str) -> list[per.Period]:
    return [per.Period(dt.date.fromisoformat(g["from"]), dt.date.fromisoformat(g["to"]) + dt.timedelta(days=1)) for g in given_up(kind, conn, account_id)]


def give_up(kind: BillKind, conn: sqlite3.Connection, account: Mapping[str, Any], first: dt.date, last: dt.date, reason: str, actor: Any, request_id: str | None, provider: Any, now: dt.datetime) -> None:
    """The days of one gap, as the reader saw them, or of several that follow each other. The reason is kept with them; the log names the days only."""
    if not reason.strip():
        raise ApiError(422, "reason_required", t("bill_gaps.reason"), details={"fields": ["reason"]})
    days = {"from": first.isoformat(), "to": last.isoformat()}
    # days that are not over yet are not given up: if the bill of the other part is cancelled, the automatic bill has them after all
    if not _shown([g.days for g in of(kind, conn, account, provider, now) if g.why != bill_never.AHEAD], first, last):
        raise conflict("gap_changed", t("bill_gaps.changed"))
    by = getattr(actor, "display_name", None) or getattr(actor, "username", None)
    _write(kind, conn, account["id"], [*given_up(kind, conn, account["id"]), {**days, "reason": reason.strip(), "at": now_iso(), "by": by}])
    _log(kind, conn, account["id"], "days_given_up", days, actor, request_id)


def _shown(gaps: list[per.Period], first: dt.date, last: dt.date) -> bool:
    """`first` begins one of the gaps, `last` ends one, and nothing is billed between them."""
    asked = [g for g in gaps if g.start <= last and g.end > first]
    return bool(asked) and (asked[0].start, asked[-1].last_day) == (first, last) and all(a.end == b.start for a, b in pairwise(asked))


def take_back(kind: BillKind, conn: sqlite3.Connection, account: Mapping[str, Any], first: dt.date, last: dt.date, actor: Any, request_id: str | None) -> None:
    days, kept = {"from": first.isoformat(), "to": last.isoformat()}, given_up(kind, conn, account["id"])
    left = [g for g in kept if (g["from"], g["to"]) != (days["from"], days["to"])]
    if left == kept:
        raise conflict("gap_changed", t("bill_gaps.changed"))
    _write(kind, conn, account["id"], left)
    _log(kind, conn, account["id"], "days_taken_back", days, actor, request_id)


def _write(kind: BillKind, conn: sqlite3.Connection, account_id: str, days: list[dict[str, Any]]) -> None:
    key = f"{KEY}{kind.name}.{account_id}"
    if days:
        set_setting(conn, key, json.dumps(sorted(days, key=lambda g: g["from"]), ensure_ascii=False))
    else:
        conn.execute("DELETE FROM settings WHERE key = ?", (key,))


def _log(kind: BillKind, conn: sqlite3.Connection, account_id: str, action: str, days: dict[str, str], actor: Any, request_id: str | None) -> None:
    audit(conn, actor=actor, action=f"{kind.audit_prefix}account.{action}", decision="allowed", resource_type=kind.account_resource_type, resource_id=account_id,
          request_id=request_id, details=days)
