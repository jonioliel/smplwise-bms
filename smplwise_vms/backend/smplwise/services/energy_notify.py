"""ELECBILL77: the electricity bills' side of the notification pipeline (CR-018) and the cheap live-state read for the bills screen.

1. `draft_ready` - the automatic generation (services/energy_billing.auto_generate) computed a draft: one `energy.bill_draft` notification per
   draft, to the holders of energy.bills (recipient rule `energy_bills`, subject kind `energy_bills`, re-checked by services/notify_visibility
   at every delivery). It is emitted in the SAME transaction as the draft and its run row, so a retried or concurrent pass (which the run row
   already refuses) can never emit it twice, and the dedupe key carries the bill id. A recalculation, an edit, a correction or a draft a person
   made by hand emits nothing (the person knows). The text is the period only - never an amount, a customer or an account name. Channels,
   quiet hours, the phone app / WhatsApp rules and the per-user push rate are the pipeline's own (services/notify_channels, mobile_push).
   Nothing here can fail the billing: an error is logged and the draft stays.
1b. `water_draft_ready` (DATA-RULES-2540, review D-05) - the same for an automatic WATER draft: `water.bill_draft`, subject kind `water_bills`
   (holders of water.bills while the water module is on).
1b2. `bills_failed` (BILL-FAIL-SHOWN-2820) - automatic bills that failed a second time: one `energy.bill_failed` / `water.bill_failed` per pass, however
   many there are, to the same people as a draft. How many groups of meters; never which, whose or why (that is at the head of the bills page).
   Which bills were told is kept in the notification's origin, so a bill is told once, and one that a pass had no time for is told by the next.
1b3. `days_not_billed` (DAYS-NOT-BILLED-ALERT-2830) - days that no bill will have by itself (services/bills_not_made.days_left): once a day, one notice for
   all the groups of meters, to the same people. Which days were told is kept in the same way.
1c. `pay_details_changed` (PAY-DETAILS-CONFIRM-2800) - somebody changed where the customers pay (services/how_to_pay.py), while the setting says
   that the main administrator is told: `billing.pay_details_changed`, to the owner contacts and the system administrators. Who, and which
   details; never a number, a link or the free words. `pay_details_saved` writes the audit rows of such a change, of a save and of a restored
   backup alike.
2. `listed` - the source is listed in the policy matrix (and so reachable) only while the installation has billing accounts; with none, the
   module is not in use and the source does not exist for the administrator.
3. `state` / `revision` - what the bills screen polls: counts by state, the automatic runs and a revision (a hash of those numbers and the newest
   change). One indexed read on the read connection; the router answers 304 on a matching If-None-Match."""
from __future__ import annotations

import datetime as dt
import hashlib
import json
import logging
import sqlite3
import uuid
from collections.abc import Callable, Mapping
from typing import TYPE_CHECKING, Any

from ..audit import audit
from ..sysnote import note, notes_join
from ..test_reset import register_reset
from . import bills_not_made, how_to_pay, notify
from . import energy_periods as per
from .customer_span import among
from .settings_store import setting_value

if TYPE_CHECKING:
    from .bill_ledger import BillKind

log = logging.getLogger("smplwise.energy.notify")

SOURCE = "energy.bill_draft"
BILL_STATES = ("draft", "issued", "sent", "paid", "void")
RUN_STATUSES = ("created", "issued", "skipped", "failed")


def listed(conn: sqlite3.Connection) -> bool:
    """Whether the installation uses electricity billing at all (at least one account that is not deleted)."""
    try:
        return conn.execute("SELECT 1 FROM energy_accounts WHERE deleted_at IS NULL LIMIT 1").fetchone() is not None
    except sqlite3.Error:  # a database without the billing tables (a unit fixture) has no module
        return False


def period_label(start: dt.date, end_exclusive: dt.date) -> str:
    """`09/2026` for a whole calendar month, else `01.09.2026-14.09.2026` (the period's last day, inclusive)."""
    if start.day == 1 and end_exclusive == (start.replace(day=28) + dt.timedelta(days=4)).replace(day=1):
        return f"{start.month:02d}/{start.year}"
    last = end_exclusive - dt.timedelta(days=1)
    return f"{start:%d.%m.%Y}-{last:%d.%m.%Y}"


# BILL-SAME-DAYS-WARN-2800: a draft that was to be issued and waits for a person says why (never which bill, whose, or how much). The keys
# are before_issue.BILLED_DAYS / METER_READING / METER_LIMIT / METER_SILENT; the English is in notify_policy_en.PARAM_VALUES_EN
WAITS_HE = {"billed_days": " היא מחכה לאישור: המונה כבר חויב בימים האלה בחשבון אחר.",
            "payment_marked": " היא מחכה לאישור: על הימים האלה כבר סומן תשלום.",
            "meter_reading": " היא מחכה לאישור: בתקופה יש קריאה חריגה של מונה.",
            "meter_limit": " היא מחכה לאישור: המגבלה של אחד המונים כנראה נמוכה מדי.",
            "meter_silent": " היא מחכה לאישור: מונה שמוחסר בחשבון לא דיווח, וייתכן שהסכום גבוה מדי.",
            "meter_climb": " היא מחכה לאישור: ייתכן שנספר יותר מדי חשמל, בגלל עלייה פתאומית של מונה.",
            "part_measured": " היא מחכה לאישור: מונה אחד או יותר נמדד רק בחלק מהתקופה.",
            "previous_bill": " היא מחכה להנפקת החשבון הקודם, שקפיצה של מונה הורדה ממנו.",
            "auto_failed": " היא מחכה לאישור: בהפקה האוטומטית הייתה תקלה."}
WATER_WAITS_HE = {**WAITS_HE, "meter_climb": " היא מחכה לאישור: ייתכן שנספרו יותר מדי מים, בגלל עלייה פתאומית של מונה."}


def _params(start: dt.date, end_exclusive: dt.date, waits: str | None, said: Mapping[str, str] = WAITS_HE) -> dict[str, str]:
    return {"period": period_label(start, end_exclusive), **({"why": said[waits]} if waits else {})}


def draft_ready(conn: sqlite3.Connection, bill_id: str, start: dt.date, end_exclusive: dt.date, waits: str | None = None) -> str | None:
    """Emit `energy.bill_draft` for one new automatic draft (inside the caller's write transaction). The notification id when a row was
    created, else None (the policy is off, nobody holds energy.bills, billing is not in use, or an error - logged, never raised)."""
    try:
        if not listed(conn):
            return None
        return notify.emit(conn, notify.Signal(
            SOURCE, "energy_bills", bill_id, dedupe_key=f"{SOURCE}:{bill_id}", params=_params(start, end_exclusive, waits),
            origin={"kind": "energy_bill_draft"}, link=f"#/infra/electricity/bills/{bill_id}"))
    except Exception:  # noqa: BLE001 - a notification problem never costs a bill
        log.warning("electricity draft notification failed", exc_info=True)
        return None


WATER_SOURCE = "water.bill_draft"


def water_draft_ready(conn: sqlite3.Connection, bill_id: str, start: dt.date, end_exclusive: dt.date, waits: str | None = None) -> str | None:
    """DATA-RULES-2540 (review D-05): the water twin of `draft_ready` - `water.bill_draft` for one new automatic water draft, inside the
    caller's write transaction, to the holders of water.bills (subject kind `water_bills`). Period only. Never raises."""
    try:
        return notify.emit(conn, notify.Signal(
            WATER_SOURCE, "water_bills", bill_id, dedupe_key=f"{WATER_SOURCE}:{bill_id}", params=_params(start, end_exclusive, waits, WATER_WAITS_HE),
            origin={"kind": "water_bill_draft"}, link=f"#/infra/water/bills/{bill_id}"))
    except Exception:  # noqa: BLE001 - a notification problem never costs a bill
        log.warning("water draft notification failed", exc_info=True)
        return None


FAILED_SOURCE, WATER_FAILED_SOURCE = "energy.bill_failed", "water.bill_failed"
_FAILED_AT = {FAILED_SOURCE: ("energy_bills", "#/infra/electricity/bills"), WATER_FAILED_SOURCE: ("water_bills", "#/infra/water/bills")}


def _failed_untold(conn: sqlite3.Connection, kind: BillKind, source: str) -> dict[str, str]:
    """{the missing bill: its account} of the bills that failed twice or more and that no notification of this `source` counted yet. A notification keeps
    which bills it counted, so nothing is lost when a pass ends in the middle, and nothing is told twice. It says so to nobody: ids, in its origin."""
    told = {run for r in conn.execute("SELECT origin_json FROM notifications WHERE source = ?", (source,)) for run in json.loads(r["origin_json"] or "{}").get("runs", [])}
    waiting = {f"{r['account_id']}/{r['period_start']}": r["account_id"] for r in bills_not_made.runs(kind, conn) if int(r["attempts"] or 0) >= 2}
    return {run: account for run, account in waiting.items() if run not in told}


def bills_failed(db: Any, kind: BillKind, source: str) -> str | None:
    """Tell of the automatic bills that failed a second time: the first failure may pass by itself and is only shown (services/bills_not_made.py). Never raises."""
    try:
        with db.connection(mode="read", label=f"{kind.name}.auto.untold") as conn:
            if not _failed_untold(conn, kind, source):
                return None
        with db.connection(label=f"{kind.name}.auto.told") as conn:
            untold = _failed_untold(conn, kind, source)  # another pass may have told meanwhile
            if not untold:
                return None
            subject, link = _FAILED_AT[source]
            return notify.emit(conn, notify.Signal(source, subject, uuid.uuid4().hex, params={"count": str(len(set(untold.values())))},
                                                   origin={"kind": "bills_failed", "runs": sorted(untold)}, link=link))
    except Exception:  # noqa: BLE001 - a notification problem never costs a bill
        log.warning("notification of bills that were not made failed", exc_info=True)
        return None


DAYS_SOURCE, WATER_DAYS_SOURCE = "energy.days_not_billed", "water.days_not_billed"
_DAYS_AT = {DAYS_SOURCE: ("energy_bills", "#/infra/electricity/bills"), WATER_DAYS_SOURCE: ("water_bills", "#/infra/water/bills")}
DAYS_HOUR = 8  # of the site: a month ends at midnight, and a phone that is quiet at night does not ring for it in the morning
_days_looked: dict[tuple[str, str], dt.date] = {}  # (the database, the source): the last day it was looked for. Every group is read, so not at every pass


def days_reset() -> None:
    _days_looked.clear()


register_reset(__name__, ("_days_looked",), days_reset)  # a module-level table (tests/test_singletons_registered.py)


def days_not_billed(db: Any, kind: BillKind, source: str, provider: Callable[[sqlite3.Connection], Any], now: dt.datetime) -> str | None:
    """Tell of the days that no bill will have unless a person makes one. The first time it tells of all the old ones together. Never raises."""
    try:
        key = (str(db.path), source)
        with db.connection(mode="read", label=f"{kind.name}.days.untold") as conn:
            local = now.astimezone(per.zone(setting_value(conn, "time.zone")))
            if local.hour < DAYS_HOUR or _days_looked.get(key) == local.date():
                return None
            found = bills_not_made.days_left(kind, conn, provider(conn), now)
            new = bills_not_made.untold(found, _days_told(conn, source))
        said = None
        if new:
            with db.connection(label=f"{kind.name}.days.told") as conn:
                new = bills_not_made.untold(found, _days_told(conn, source))  # another pass may have told meanwhile
                if new:
                    subject, link = _DAYS_AT[source]
                    said = notify.emit(conn, notify.Signal(
                        source, subject, uuid.uuid4().hex, params={"where": note("bill.in_one_group") if len(new) == 1 else note("bill.in_groups", count=len(new))},
                        origin={"kind": "days_not_billed", "days": [[a, p.start.isoformat(), p.end.isoformat()] for a, days in sorted(new.items()) for p in days]}, link=link))
        _days_looked[key] = local.date()
        return said
    except Exception:  # noqa: BLE001 - a notification problem never costs a bill
        log.warning("notification of days without a bill failed", exc_info=True)
        return None


def _days_told(conn: sqlite3.Connection, source: str) -> dict[str, list[per.Period]]:
    told: dict[str, list[per.Period]] = {}
    for r in conn.execute("SELECT origin_json FROM notifications WHERE source = ?", (source,)):
        for account, start, end in json.loads(r["origin_json"] or "{}").get("days", []):
            told.setdefault(account, []).append(per.Period(dt.date.fromisoformat(start), dt.date.fromisoformat(end)))
    return told


PAY_SOURCE = "billing.pay_details_changed"


def pay_details_saved(conn: sqlite3.Connection, before: Mapping[str, Any], after: Mapping[str, Any], by: str, actor: Any, request_id: str | None = None,
                      restored: bool = False) -> None:
    """What a save of the billing settings, or a backup that was restored over them, leaves of a change of where to pay: the notice, by the setting
    that was there before, and always the audit rows - one for the details (where customers are told to send money) and one for the setting."""
    told = pay_details_changed(conn, before, after, by, restored)
    via = {"via": "restore"} if restored else {}
    if after["pay_confirm"] != before["pay_confirm"]:
        audit(conn, actor=actor, action="energy.billing_settings.pay_confirm", decision="allowed", resource_type="energy_settings", resource_id="pay_confirm",
              request_id=request_id, details={"from": before["pay_confirm"], "to": after["pay_confirm"], **told, **via})
    said = how_to_pay.logged(how_to_pay.words(before), how_to_pay.words(after))
    if said:
        audit(conn, actor=actor, action="energy.billing_settings.how_to_pay", decision="allowed", resource_type="energy_settings", resource_id="how_to_pay",
              request_id=request_id, details={**said, **told, **via})


def pay_details_changed(conn: sqlite3.Connection, before: Mapping[str, Any], after: Mapping[str, Any], by: str, restored: bool = False) -> dict[str, str]:
    """Tell of a save of the billing settings (`before`, `after`: all of them) by the setting that was there before it: a change of where to pay,
    and that such changes are not told any more. For the audit rows of the save: what became of the notice; empty when there was nothing to
    tell. Never raises: the save stays."""
    if before["pay_confirm"] != "ask_and_tell":
        return {}
    fields = [c["field"] for c in how_to_pay.moved(how_to_pay.words(before), how_to_pay.words(after))]
    what = [note("pay.changed", what=notes_join(", ", [note(f"pay.{k}") for k in fields]))] if fields else []
    if after["pay_confirm"] != "ask_and_tell":
        what.append(note("pay.not_told_any_more"))
    if not what:
        return {}
    if restored:
        what.append(note("pay.restored"))
    try:
        return {"told": notify.emit_full(conn, notify.Signal(
            PAY_SOURCE, "system", "billing", dedupe_key=f"{PAY_SOURCE}:{uuid.uuid4().hex}", params={"detail": notes_join(". ", what), "name": by},
            origin={"kind": "billing_settings"}, link="#/system/infra/business")).action}
    except Exception:  # noqa: BLE001 - a notification problem never costs a save
        log.warning("payment details notification failed", exc_info=True)
        return {"told": "failed"}


def state(conn: sqlite3.Connection, only: frozenset[str] | None = None) -> dict[str, Any]:
    """The live state of the bills screen: counts by state, the automatic generation's runs and a `revision` that changes when any of it
    (or any bill's version / stored PDF) changes. Money-free: counts and timestamps only. `only`: of these accounts alone, for whoever keeps some of the buildings
    (services/customer_span.py)."""
    mine, args = among("account_id", only)
    counts = {s: 0 for s in BILL_STATES}
    for r in conn.execute(f"SELECT state, COUNT(*) FROM energy_bills WHERE 1=1{mine} GROUP BY state", args).fetchall():
        counts[r[0]] = r[1]
    agg = conn.execute(f"SELECT COALESCE(SUM(row_version), 0), MAX(updated_at), COUNT(pdf_path) FROM energy_bills WHERE 1=1{mine}", args).fetchone()
    runs = {s: 0 for s in RUN_STATUSES}
    for r in conn.execute(f"SELECT status, COUNT(*) FROM energy_auto_runs WHERE 1=1{mine} GROUP BY status", args).fetchall():
        runs[r[0]] = r[1]
    run_agg = conn.execute(f"SELECT MAX(updated_at), COALESCE(SUM(attempts), 0) FROM energy_auto_runs WHERE 1=1{mine}", args).fetchone()
    retrying = conn.execute(f"SELECT COUNT(*) FROM energy_auto_runs WHERE status = 'failed'{mine}", args).fetchone()[0]
    body = {
        "counts": counts,
        "bills_changed_at": agg[1],
        "auto": {"runs": runs, "last_run_at": run_agg[0], "failed_waiting_retry": retrying},
    }
    token = json.dumps({**body, "v": int(agg[0]), "p": int(agg[2]), "a": int(run_agg[1])}, sort_keys=True, separators=(",", ":"))
    body["revision"] = hashlib.sha256(token.encode("utf-8")).hexdigest()[:16]
    return body
