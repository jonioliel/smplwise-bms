"""CUSTOMER-TURNOVER-2780: one action when a unit or a floor passes from one customer to the next (docs/changes/CUSTOMER-TURNOVER-2780.md).

The preview and the save build the same plan (`_plan`); the save refuses when its plan is not the one the person saw, and then writes all
of it or nothing. No quantity and no amount is computed here: the final bill is `compute` of energy_billing / water_billing, and the
account's own days are kept by account_span.

* Whoever turns a unit over keeps both sides: `tenants.manage` of the building, `energy.manage` and `energy.bills`, and for a water
  account `water.manage` and `water.bills` (`_allow`). One side alone changes nothing and is told nothing.
* The final bill is a draft of the closed (paused) account. It is stored as an automatic draft, so that the clean-up of forgotten drafts
  leaves it: nobody else would ever bill those days.
* What an undo needs is one settings row (`customers.turnover.<id>`): ids, dates and instants, never a name; and what a person wrote about a
  typed reading that was far from the measured one.
* A turnover may be inside a day (turnover_hour.py): then that day is the last one of who leaves and the first one of who enters, and
  account_span and the stays keep the instant."""
from __future__ import annotations

import datetime as dt
import json
import sqlite3
from collections.abc import Callable, Iterable, Iterator, Mapping
from contextlib import contextmanager
from dataclasses import dataclass, field
from decimal import Decimal
from types import ModuleType
from typing import Any

from ..audit import audit
from ..db import get_setting, new_id, now_iso, set_setting
from ..errors import ApiError, conflict, not_found
from ..i18n import lang_of, localize, register, t
from ..rbac import INSTALLATION, require
from . import account_span, before_issue, bill_gaps, customers, turnover_card, turnover_hour
from . import customer_rights as rights
from . import energy_billing as eb
from . import energy_billing_provider as readings
from . import energy_formula as fx
from . import energy_periods as per
from . import water_billing as wb
from . import water_settings
from .account_span import Span
from .customers import Reach
from .energy_consumption import Anchor, reading_on
from .meter_places import placed_meters
from .natural_name import by_name
from .tenants import activity, card_units, store
from .tenants.gate_unit_names import add_names, pick
from .turnover_hour import When

KEY = "customers.turnover."

register("customer_turnover", {
    "changed": ("משהו השתנה מאז שהתצוגה המקדימה הוצגה. יש לעיין שוב לפני השמירה.", "Something changed since the preview was shown. Look at it again before saving."),
    "blocked": ("אי אפשר להחליף עכשיו לקוח במקום הזה.", "The place cannot pass to another customer now."),
    "missing": ("חסרים נתונים. אפשר להזין קריאה ידנית, או לאשר שממשיכים בלעדיהם.", "Data is missing. Enter a manual reading, or confirm to go on without it."),
    "kept": ("אי אפשר לבטל את ההחלפה.", "The turnover cannot be undone."),
    "request_reused": ("מזהה הבקשה כבר שימש להחלפה אחרת.", "The request id was already used for another turnover."),
    "no_such_meter": ("המונה הזה לא נמצא באף אחת מקבוצות המונים שעוברות.", "This meter is on none of the accounts that pass on."),
    "not_his": ("הכרטיס הזה אינו של הלקוח במקום הזה, או שהוא מופיע בשני הצדדים.", "This card is not of the customer in this place, or it is on both sides."),
    "day_not_over": ("היום האחרון, {day}, עוד לא הסתיים, ולכן אין קריאה אחרונה. כדי לרשום החלפה של היום כותבים גם שעה.",
                     "The last day, {day}, is not over yet, so there is no last reading. To register a turnover of today, write the hour too."),
    "already_left": ("הלקוח כבר עזב את המקום ב־{day}.", "The customer already left this place on {day}."),
    "billed_after": ("חשבון {number} של הלקוח שעוזב כבר הופק עד {last}, וכולל ימים אחרי {day}. יש לבטל אותו במסך החשבונות ולבדוק שוב: הימים עד {day} ייכנסו לחשבון הסופי. אפשר גם לבחור יום אחר.",
                     "Bill {number} of the leaving customer was issued until {last}, and covers days after {day}. Cancel it on the bills screen and check again: the days until {day} go into the final bill. Or choose another day."),
    "paid_after": ("חשבון {number} של הלקוח שעוזב כבר שולם, והוא כולל את הימים עד {last}. המקום יכול לעבור ללקוח הבא מ־{next}. התשלום על הימים שאחרי {day} מוסדר בין הלקוחות, מחוץ למערכת.",
                   "Bill {number} of the leaving customer is already paid, and it covers the days until {last}. The place can pass to the next customer from {next}. The payment for the days after {day} is settled between the customers outside the system."),
    "draft_after": ("הטיוטה של \"{name}\" לימים {first} עד {last} כוללת ימים אחרי {day}. יש למחוק אותה במסך החשבונות ולבדוק שוב: הימים עד {day} ייכנסו לחשבון הסופי. אפשר גם לבחור יום אחר.",
                    "There are days after {day} in the draft of \"{name}\" for {first} to {last}. Delete it on the bills screen and check again: the days until {day} go into the final bill. Or choose another day."),
    "correction_after": ("טיוטת התיקון לחשבון {number}, לימים {first} עד {last}, כוללת ימים אחרי {day}. יש למחוק אותה במסך החשבונות ולבדוק שוב. אפשר גם לבחור יום אחר.",
                         "There are days after {day} in the correction draft of bill {number}, for {first} to {last}. Delete it on the bills screen and check again. Or choose another day."),
    "place_gone": ("המקום הזה הוסר, ולכן אף לקוח לא יכול להיכנס אליו.", "This place was removed, so no customer can enter it."),
    "place_held": ("המקום רשום על לקוח נוסף בתקופה הזו.", "Another customer holds this place in this period."),
    "customer_same": ("יש כבר לקוח עם אותם פרטים. זה אותו לקוח?", "There is already a customer with the same details. Is it the same customer?"),
    "customer_closed": ("כרטיס החשבונות של הלקוח שנכנס סגור, ואי אפשר לפתוח בו קבוצת מונים.", "The billing card of the entering customer is closed, so no account can be opened on it."),
    "choose_accounts": ("ללקוח יש עוד מקומות. יש לבחור אילו קבוצות מונים שייכות למקום הזה.", "The customer holds more places. Choose the accounts that belong to this one."),
    "account_taken": ("קבוצת מונים שנבחרה אינה קבוצה פתוחה של הלקוח שעוזב.", "A chosen account is not an open account of the leaving customer."),
    "bill_failed": ("אי אפשר לחשב את החשבון הסופי של \"{name}\": {why}", "The final bill of \"{name}\" cannot be computed: {why}"),
    "account_failed": ("אי אפשר לפתוח קבוצת מונים כמו \"{name}\": {why}", "An account like \"{name}\" cannot be opened: {why}"),
    "no_closing_reading": ("אין קריאה של \"{name}\" לסוף היום האחרון, {day}.", "There is no reading of \"{name}\" for the end of the last day, {day}."),
    "no_opening_reading": ("אין קריאה של \"{name}\" ליום הכניסה, {day}.", "There is no reading of \"{name}\" for the first day, {day}."),
    "not_reported": ("\"{name}\" לא דיווח עד סוף {day}. החשבון הסופי יסתיים בדיווח האחרון שלו.",
                     "\"{name}\" did not report until the end of {day}. The final bill will end at its last report."),
    "unbilled_before": ("הימים מ־{first} עד {last} של \"{name}\" לא נמצאים באף חשבון, וגם החשבון הסופי לא יכלול אותם. יש לחייב אותם בנפרד.",
                        "The days from {first} to {last} of \"{name}\" are on no bill, and the final bill does not cover them either. Bill them separately."),
    "first_bill_by_hand": ("הימים מ־{first} עד {last} של הלקוח שנכנס כבר הסתיימו, ולכן ההרצה האוטומטית לא תכין להם חשבון. אחרי השמירה צריך להכין אותו ידנית, ב\"{name}\" שבכרטיס של הלקוח שנכנס.",
                           "The days from {first} to {last} of the entering customer are already over, so the automatic run makes no bill for them. After saving, make it by hand, on \"{name}\" of the entering customer's card."),
    "account_continues": ("ללקוח שנכנס כבר יש קבוצת מונים שסופרת את אותו מונה, \"{name}\". הקבוצה הזו תמשיך מ־{day}, ולא תיפתח קבוצה שנייה. אם לא איתה ממשיכים, אין לשמור: יש להשהות אותה ולבדוק שוב.",
                          "The entering customer already has an account that counts the same meter, \"{name}\". This account goes on from {day}, and no second one is opened. If it is not the one to go on with, do not save: pause it and check again."),
    "account_in_the_way": ("ללקוח שנכנס כבר יש קבוצת מונים שסופרת את אותו מונה, \"{name}\", ואי אפשר להמשיך איתה מ־{day}. יש להשהות אותה, לבטל או למחוק את החשבונות שלה מהיום הזה והלאה, ולבדוק שוב: תיפתח קבוצת מונים חדשה.",
                           "The entering customer already has an account that counts the same meter, \"{name}\", and it cannot go on from {day}. Pause it, cancel or delete its bills from that day on, and check again: a new account is opened."),
    "counted_twice": ("\"{name}\" ו\"{other}\" סופרים את אותו מונה, והלקוח שנכנס היה מחויב פעמיים. יש להשהות את קבוצת המונים המיותרת ולבדוק שוב.",
                      "\"{name}\" and \"{other}\" count the same meter, and the entering customer would be charged twice. Pause the one that is not needed and check again."),
    "account_paused": ("קבוצת המונים \"{name}\" מושהית. היא תיסגר ב־{day}: הימים שעוד לא חויבו בה יישארו בלי חשבון, ולא תיפתח קבוצה כזו ללקוח הבא. כדי לחייב, יש להפעיל אותה ולבדוק שוב.",
                       "The account \"{name}\" is paused. It is closed on {day}: the days it did not bill yet stay without a bill, and no such account is opened for the next customer. To bill, activate it and check again."),
    "account_unplaced": ("ללקוח יש עוד קבוצת מונים, ולא רשום איפה המונה שלה נמצא. הקבוצה הזאת תישאר פתוחה גם אחרי ההחלפה. כדאי לבדוק אותה עם מי שמנהל את כל הלקוחות.",
                         "The customer has one more account, and it is not written where its meter is. That account stays open after the turnover too. Check it with whoever manages all the customers."),
    "draft_waits": ("הטיוטה של \"{name}\" לימים {first} עד {last} עוד לא הופקה. היא נשמרת גם אחרי ההחלפה, אבל רק אדם יכול להפיק אותה, וכדאי לעשות זאת עכשיו.",
                    "The draft of \"{name}\" for {first} to {last} was not issued yet. It is kept after the turnover too, but only a person can issue it, and now is a good time."),
    "final_waits": ("בחשבון הסופי של \"{name}\" יש קריאה חריגה של מונה. ההחלפה לא מחכה לזה. החשבון יישאר טיוטה עד שמי שמנהל את החשבונות יאשר אותו ויכתוב סיבה.",
                    "The final bill of \"{name}\" has an unusual reading of a meter. The turnover does not wait for it. The bill stays a draft until whoever manages the bills approves it with a reason."),
    "final_silent": ("בחשבון הסופי של \"{name}\" יש מונה שמוחסר בו ולא דיווח בחלק מהתקופה, וייתכן שהסכום גבוה מדי. ההחלפה לא מחכה לזה. החשבון יישאר טיוטה עד שמי שמנהל את החשבונות יאשר אותו ויכתוב סיבה.",
                     "The final bill of \"{name}\" subtracts a meter that did not report in a part of the period, so its sum may be too high. The turnover does not wait for it. The bill stays a draft until whoever manages the bills approves it with a reason."),
    "final_failed": ("החשבון הסופי של \"{name}\" מחכה לאישור: בהפקה האוטומטית הייתה תקלה. ההחלפה לא מחכה לו.",
                     "The final bill of \"{name}\" is waiting for approval: something went wrong in the automatic issue. The turnover does not wait for it."),
    "final_billed_days": ("החשבון הסופי של \"{name}\" מחכה לאישור: המונה כבר חויב בימים האלה בחשבון אחר. ההחלפה לא מחכה לו.",
                          "The final bill of \"{name}\" is waiting for approval: the meter was already billed for these days in another bill. The turnover does not wait for it."),
    "final_payment_marked": ("החשבון הסופי של \"{name}\" מחכה לאישור: על הימים האלה כבר סומן תשלום. ההחלפה לא מחכה לו.",
                             "The final bill of \"{name}\" is waiting for approval: a payment was already marked for these days. The turnover does not wait for it."),
    "final_part_measured": ("החשבון הסופי של \"{name}\" מחכה לאישור: מונה אחד או יותר נמדד רק בחלק מהתקופה. ההחלפה לא מחכה לו.",
                            "The final bill of \"{name}\" is waiting for approval: one or more meters were measured for only a part of the period. The turnover does not wait for it."),
    "contact_moves": ("הכרטיס של {name} רשום היום אצל {leaving}, ויעבור אל {next}.", "The card of {name} is with {leaving} today and moves to {next}."),
    "bills_until": ("הכרטיס של {name} לא עובר עם {leaving}, ולכן החשבונות של {leaving} יישארו פתוחים לו רק עד {day}.",
                    "The card of {name} does not go with {leaving}, so the bills of {leaving} stay open to it only up to {day}."),
    "resident_unlinked": ("הטלפון של {name} יישאר מחובר למקום הזה, כי הכרטיס לא שייך לאף לקוח. אפשר לשייך את הכרטיס ללקוח שעוזב או ללקוח שנכנס לפני השמירה, או לאשר שהוא נשאר.",
                          "The phone of {name} will stay connected to this place, because the card belongs to no customer. Link the card to the customer who leaves or to the one who enters before saving, or confirm that it stays."),
    "phones_disconnected": ("הטלפונים של {name} ינותקו מהאפליקציה, וביטול לא יחבר אותם מחדש.", "The phones of {name} are signed out of the app, and an undo does not sign them in again."),
    "unit_left": ("הכרטיס של {name} יעבור ליחידה האחרת שלו, וביטול לא יחזיר אותו.", "The card of {name} will move to its other unit, and an undo does not move it back."),
    "link_lost": ("הכרטיס של {name} לא צורף מחדש ליחידה. אפשר לצרף אותו בכרטיס הדייר.", "The card of {name} was not added to the unit again. It can be added on the resident's card."),
    "card_refused": ("אי אפשר לעדכן את אחד מכרטיסי הדיירים במקום הזה, ולכן שום דבר לא נשמר.", "One of the resident cards in this place cannot be updated, so nothing was saved."),
    "customer_number": ("מספר לקוח שניתן לא חוזר אחורה.", "A customer number that was given is not taken back."),
    "draft_lost": ("הטיוטה של {days} לא נוצרה מחדש: {why}", "The draft of {days} was not made again: {why}"),
    "bill_issued": ("חשבון מההחלפה הזו כבר הופק.", "A bill of this turnover was already issued."),
    "changed_since": ("המקום או אחת מקבוצות המונים השתנו מאז ההחלפה.", "The place or one of the accounts changed since the turnover."),
    "other_card": ("הביטול נעשה מהכרטיס של הלקוח שעזב.", "The undo is on the card of the customer who left."),
    "not_allowed": ("אין הרשאה לבטל את ההחלפה.", "There is no permission to undo the turnover."),
    "account_energy": ("חשמל - {place}", "Electricity - {place}"),
    "account_water": ("מים - {place}", "Water - {place}"),
})


# ================================================================ the two kinds of accounts

@dataclass(frozen=True)
class _Medium:
    """The electricity or the water side of the same bill life cycle (bill_ledger)."""
    name: str
    bills: ModuleType
    provider: Any
    unit: str
    reading: str  # the snapshot's key of a meter reading
    meter_path: str
    consumption: Callable[..., dict[str, Any]]

    @property
    def kind(self) -> Any:
        return self.bills.KIND

    @property
    def permissions(self) -> tuple[str, str]:
        return f"{self.name}.manage", f"{self.name}.bills"

    def quantity(self, comp: Any) -> str:
        return str(getattr(comp, self.kind.quantity))

    def account(self, conn: sqlite3.Connection, account_id: str) -> sqlite3.Row | None:
        return conn.execute(f"SELECT * FROM {self.kind.accounts_table} WHERE id = ? AND deleted_at IS NULL", (account_id,)).fetchone()

    def accounts(self, conn: sqlite3.Connection, billing_id: str) -> list[sqlite3.Row]:
        return by_name(conn.execute(f"SELECT * FROM {self.kind.accounts_table} WHERE customer_id = ? AND deleted_at IS NULL", (billing_id,)).fetchall(), "name")

    def rows(self, conn: sqlite3.Connection, account_id: str) -> list[sqlite3.Row]:
        """The bills of an account that count: every one but a cancelled one."""
        return conn.execute(f"SELECT * FROM {self.kind.table} WHERE account_id = ? AND state != 'void' ORDER BY period_start, period_end", (account_id,)).fetchall()

    def bill(self, conn: sqlite3.Connection, bill_id: str | None) -> sqlite3.Row | None:
        return conn.execute(f"SELECT * FROM {self.kind.table} WHERE id = ?", (bill_id,)).fetchone()

    def set_status(self, conn: sqlite3.Connection, account_id: str, status: str, tz: str) -> None:
        row = self.bills.get_account(conn, account_id)
        self.bills.update_account(conn, self.provider, account_id, {"base_revision": row["revision"], "status": status}, tz)

    def wake(self, conn: sqlite3.Connection, account_id: str) -> None:
        """An undo gives back what was there, also what the rules of a new account refuse (account_span.refuse_second)."""
        conn.execute(f"UPDATE {self.kind.accounts_table} SET status = 'active', revision = revision + 1, updated_at = ? WHERE id = ?", (now_iso(), account_id))


def _media(conn: sqlite3.Connection, settings: Any) -> dict[str, _Medium]:
    out = {"energy": _Medium("energy", eb, readings.get_provider(conn, settings), "kWh", "reading_kwh", "/energy/meters/{}/manual-readings", eb.period_kwh)}
    if water_settings.enabled(conn):
        out["water"] = _Medium("water", wb, wb.provider_for(conn, settings), "m3", "reading_m3", "/infra/water/meters/{}/manual-readings", wb.period_m3)
    return out


# ================================================================ who may

def _allow(reach: Reach, building_id: str | None, media: set[str]) -> None:
    """Both sides, always. 404 for a place this caller may not see at all, then the audited 403."""
    if building_id is None or not (reach.edits_at(building_id) or reach.building(building_id)):
        raise not_found(customers.msg("not_found"))
    reach.needs_keeper(building_id)
    for medium in ("energy", *sorted(media - {"energy"})):
        for action in ("manage", "bills"):
            reach.needs_at(building_id, f"{medium}.{action}")


def _may(reach: Reach, building_id: str | None, media: set[str]) -> bool:
    """As `_allow`, only asked."""
    return (building_id is not None and reach.keeps(building_id)
            and all(reach.holds(p) and reach.span.at(building_id, p) for m in media | {"energy"} for p in (f"{m}.manage", f"{m}.bills")))


def _hers(reach: Reach, medium: str, row: Mapping[str, Any]) -> bool:
    """Whether an account is in the part this caller keeps: all of its meters stand in buildings whose customers he keeps (services/customer_span.py).
    Whether he may close it is asked of the accounts that pass on (`_closes`), so that a water account is never left out without a word."""
    return reach.span.account(medium, row["id"], "energy.manage")


def _closes(reach: Reach, medium: str, row: Mapping[str, Any]) -> bool:
    return reach.span.account(medium, row["id"], f"{medium}.manage")


def _all_hers(reach: Reach, record: Mapping[str, Any]) -> bool:
    """The accounts of a turnover, with the ones the next customer got: an undo removes them, and since then one may count a meter of another building."""
    return all(reach.span.account(a["m"], i, f"{a['m']}.manage") for a in record["accounts"] for i in (a["id"], a["new"], (a["into"] or {}).get("id")) if i)


def _split(reach: Reach, rows: Iterable[tuple[str, sqlite3.Row]], h: Mapping[str, Any], passing: Callable[[], set[tuple[str, str]]]) -> str | None:
    """The medium of an account that counts a meter of this place together with one of another building: it passes on as one, so only whoever
    keeps both of them turns the place over."""
    others = [(medium, row) for medium, row in rows if not _hers(reach, medium, row)]
    if not others:
        return None
    there = {({"electricity": "energy"}.get(m.medium, m.medium), m.id) for m in placed_meters(reach.conn, unit_id=h["unit_id"], floor_id=h["floor_id"])} | passing()
    return next((medium for medium, row in others if any((medium, meter) in there for meter in account_span.counts(row))), None)


def _not_split(reach: Reach, media: Mapping[str, _Medium], eid: str | None, h: Mapping[str, Any], meters: set[tuple[str, str]]) -> None:
    """As `_split`, with the audited 403, which does not name the account."""
    medium = _split(reach, [(m.name, row) for m in media.values() for row in m.accounts(reach.conn, eid)] if eid else [], h, lambda: meters)
    if medium is not None:
        require(reach.conn, reach.principal, f"{medium}.manage", INSTALLATION)


def _stays_on(o: Mapping[str, Any], today: dt.date) -> bool:
    """Whether he holds the place now or later. Whoever left at an hour of today is gone, though his day goes on."""
    return (o["ends_on"] is None or _day(o["ends_on"]) >= today) and not customers.left(o)


def _rested(conn: sqlite3.Connection, h: Mapping[str, Any]) -> set[str]:
    """The accounts that were paused already when this stay was closed: whoever enters later does not go on with them."""
    return {a["id"] for r in _records(conn) if r["holding"] == h["id"] for a in r["accounts"] if a["was"] == "paused"}


def _passes(conn: sqlite3.Connection, medium: str, row: Mapping[str, Any], left: dt.date | None, rested: set[str]) -> bool:
    """Whether an account of who leaves passes on: an open one, and for who left before (`left`: his last day) one that was closed on that day."""
    closed = account_span.of(conn, medium, row["id"]).last
    return closed is None or (left is not None and closed == left and row["id"] not in rested)


def turns(reach: Reach, c: Mapping[str, Any], held: Iterable[Mapping[str, Any]]) -> list[str]:
    """CUSTOMER-ROLE-MIXED-RIGHTS-2810: the stays of `held` that this caller may turn over, for whoever draws a button. The plan asks the same of its
    own answer: both sides in the building of the place, and the medium of each account that passes on when nobody chose other ones. What stands
    in the way beside the permissions (a day, a bill, a reading) is said in the dialog."""
    conn, held = reach.conn, list(held)
    allowed = [h for h in held if _may(reach, h["building_id"], set())]
    if not allowed:
        return []
    media, today = {"energy": eb.KIND, **({"water": wb.KIND} if reach.water_on else {})}, _day(customers._today(conn))
    rows = [(name, row) for name, kind in media.items() for row in conn.execute(
        f"SELECT * FROM {kind.accounts_table} WHERE customer_id = ? AND deleted_at IS NULL", (c["energy_customer_id"],)).fetchall()] if c["energy_customer_id"] else []
    mine = [(name, row) for name, row in rows if _hers(reach, name, row)]
    every, out = customers.holdings(conn, c["id"]), []
    for h in allowed:
        left = None if _stays_on(h, today) else _day(h["ends_on"])
        rested = _rested(conn, h) if left else set()
        passes = [] if any(o["id"] != h["id"] and _stays_on(o, today) for o in every) else [(name, row) for name, row in mine if _passes(conn, name, row, left, rested)]
        if (_may(reach, h["building_id"], {name for name, _ in passes}) and all(_closes(reach, name, row) for name, row in passes)
                and _split(reach, rows, h, lambda: {(name, meter) for name, row in passes for meter in account_span.counts(row)}) is None):  # noqa: B023 (called at once)
            out.append(h["id"])
    return out


# ================================================================ the plan

@dataclass(eq=False)
class _Account:
    medium: _Medium
    row: sqlite3.Row
    period: per.Period | None = None  # the days of the final bill (None: everything was billed)
    comp: Any = None  # its computation, stored as it is
    bill_id: str | None = None  # a final draft that is there already
    drafts: list[sqlite3.Row] = field(default_factory=list)  # drafts past the last day: replaced
    opens: dict[str, Any] | None = None  # the body of the next customer's account
    into: sqlite3.Row | None = None  # or the account the next customer has already, which goes on
    paused: bool = False  # a person stopped it before: it is closed, and nothing is billed or opened from it
    counts: dict[str, Any] = field(init=False)  # the meters it charges

    def __post_init__(self) -> None:
        self.counts = account_span.counts(self.row)


@dataclass
class _Plan:
    customer: dict[str, Any]
    holding: dict[str, Any]
    when: When
    typed: list[dict[str, Any]]  # what a person read on the meters
    accounts: list[_Account]
    people: list[dict[str, Any]]
    card: turnover_card.Card | None  # the resident card of who enters, when somebody asked about one
    view: dict[str, Any]


def _day(value: str) -> dt.date:
    return dt.date.fromisoformat(value)


def _he(value: dt.date | str) -> str:
    return eb._fmt_date(_day(value) if isinstance(value, str) else value)


def _days(p: per.Period) -> dict[str, Any]:
    return {**p.as_api(), "days": p.days}


def _issue(code: str, about: Mapping[str, Any] | None = None, **words: Any) -> dict[str, Any]:
    return {"code": code, "text": t(f"customer_turnover.{code}", **words), **(about or {})}


def _said(text: str | None, code: str, about: Mapping[str, Any] | None = None, **words: Any) -> dict[str, Any]:
    """An issue in the words of a turnover inside a day (`text` of turnover_hour)."""
    return {"code": code, "text": t(f"turnover_hour.{text}", **words), **(about or {})} if text else _issue(code, about, **words)


def _silent(about: Mapping[str, Any], name: str) -> dict[str, Any]:
    """The last bill waits because of a meter that it takes off (BILL-SUBTRACTED-SILENT-2820): `final_waits` as every reading, in words of its own."""
    return {**_issue("final_silent", about, name=name), "code": "final_waits"}


def _place(conn: sqlite3.Connection, h: Mapping[str, Any]) -> dict[str, Any]:
    named = add_names(conn, [dict(h)])[0]
    return {"holding_id": h["id"], **{k: named[k] for k in ("unit_id", "floor_id", "label", "kind", "unit_name", "floor_name", "building_id", "building_name")}}


def _bad(message: Any, *fields: str) -> ApiError:
    return ApiError(422, "validation", message, details={"fields": list(fields)})


def _plan(reach: Reach, settings: Any, customer_id: str, body: Mapping[str, Any]) -> _Plan:
    conn = reach.conn
    c = reach.customer(customer_id)
    held = customers.holdings(conn, customer_id)
    h = next((h for h in held if h["id"] == body["holding_id"]), None)
    if h is None:
        raise not_found(customers.msg("not_found"))
    _allow(reach, h["building_id"], set())
    today = _day(customers._today(conn))
    blockers: list[dict[str, Any]] = []
    when = turnover_hour.read(conn, body, h)
    last, first, ended = when.last, when.first, when.ended
    left = not _stays_on(h, today)
    if (left and not ended) or (ended and any(r["holding"] == h["id"] and r["to"] for r in _records(conn))):
        blockers.append(_issue("already_left", day=_he(h["ends_on"])))
    over = when.until <= eb.now_utc() if when.until else last < today
    if when.until and not over:
        blockers.append(_said("hour_not_over", "day_not_over", day=when.said(last)))
    elif not over:
        blockers.append(_issue("day_not_over", day=_he(last)))

    media = _media(conn, settings)
    accounts, chosen, found = _choose(reach, c, h, held, media, body["accounts"], last, ended, today)
    blockers += found
    _allow(reach, h["building_id"], {a.medium.name for a in chosen})
    for a in chosen:
        if not _closes(reach, a.medium.name, a.row):
            require(conn, reach.principal, f"{a.medium.name}.manage", INSTALLATION)
    counted = {(a.medium.name, meter) for a in chosen for meter in a.counts}
    _not_split(reach, media, c["energy_customer_id"], h, counted)
    _not_split(reach, media, _billing(reach, body["next"]), h, counted)
    nxt, about_next, same, found = _next(reach, c, h, body["next"], when, any(not a.paused for a in chosen))
    blockers += found
    missing: list[dict[str, Any]] = []
    views = []
    for a in accounts:
        view = {"medium": a.medium.name, "id": a.row["id"], "name": a.row["name"], "chosen": a in chosen, "paused": a.paused, "final": None, "meters": [],
                "replaces": [], "empty": None, "opens": None, "continues": None}
        if a in chosen:
            _fill(conn, a, view, c, h, when, today, _billing(reach, body["next"]), blockers, missing,
                  manages=rights.itself(conn, reach.principal, f"{a.medium.name}.manage"))
        views.append(view)
    typed, notes = _typed(chosen, views, body.get("typed") or [], when, missing)
    blockers += _twice([a for a in chosen if a.opens])
    missing += _resting(chosen, last) + _unplaced(reach, media, c["energy_customer_id"])
    people = _people(reach, customer_id, h, body, first, last)
    missing += _unlinked(conn, h, {p["card_id"] for p in people})
    card = turnover_card.plan(reach, h, body["next"], first.isoformat(), {p["card_id"] for p in people if p["action"] in ("disconnect", "leave_unit")}) if first else None
    if card:
        missing += card.missing
        for p in people:
            if p["card_id"] == card.link and card.homes:
                p |= {"action": "add_unit", "unit_id": card.homes[0]["id"], "unit_label": card.homes[0]["label"]}
    empty = _empty(when) if over else None
    view = {"customer": {"id": c["id"], "name": c["name"]}, "next": nxt, "place": _place(conn, h), "ends_on": last.isoformat(),
            "starts_on": first.isoformat() if first else None, **turnover_hour.times(when), **({"twice": list(when.twice)} if when.twice else {}),
            "empty": empty, "accounts": views,
            "people": [{k: p[k] for k in ("card_id", "name", "unit_id", "unit_label", "unit_name", "side", "action", "passes")} for p in add_names(conn, people)], "same": same,
            "notes": notes + _passing(people, c["name"], nxt["name"] if nxt else "", last) + (card.notes if card else []),
            **({"resident": card.view} if card else {}),
            "blockers": blockers, "missing": missing, "permanent": _permanent(people, bool(nxt and nxt["opens_billing"]))}
    state = {"view": view, "customer": c["revision"], "holding": [h["starts_on"], h["ends_on"], h["together"]], "next": about_next,
             "hours": [account_span.said(at) for at in (when.until, when.since)],
             "accounts": [[a.row["id"], a.row["revision"], [[d["id"], d["row_version"]] for d in a.drafts], str(a.opens),
                           [a.into["id"], a.into["revision"]] if a.into else None] for a in accounts],
             "cards": [[p["card_id"], p["revision"]] for p in people], "card": [card.make, [u["id"] for u in card.homes]] if card else None}
    return _Plan(c, h, when, typed, chosen, people, card, {"plan": eb.sha256_of(state), "ready": not blockers and not missing, **view})


def _choose(reach: Reach, c: Mapping[str, Any], h: Mapping[str, Any], held: list[dict[str, Any]], media: dict[str, _Medium], asked: list[dict[str, str]] | None,
            last: dt.date, ended: bool, today: dt.date) -> tuple[list[_Account], list[_Account], list[dict[str, Any]]]:
    """(the open accounts of who leaves that this caller may see, the ones that pass on, what stands in the way). A paused one is open too:
    it could be activated later and bill the days of the next customer. Who left earlier has his accounts closed on his last day: those are
    the ones the next customer continues, but for the ones that were paused already then."""
    conn, accounts = reach.conn, []
    left, rested = (last, _rested(conn, h)) if ended else (None, set())
    for m in media.values() if c["energy_customer_id"] else ():
        for row in m.accounts(conn, c["energy_customer_id"]):
            if not _hers(reach, m.name, row):
                continue
            if _passes(conn, m.name, row, left, rested):
                accounts.append(_Account(m, row, paused=row["status"] == "paused" and account_span.of(conn, m.name, row["id"]).last is None))
    if asked is None:
        elsewhere = [o for o in held if o["id"] != h["id"] and _stays_on(o, today)]
        if accounts and elsewhere:
            return _seen(reach, accounts), [], [_issue("choose_accounts")]
        return accounts, list(accounts), []
    want = {(a["medium"], a["id"]) for a in asked}
    meters = {(a.medium.name, meter) for a in accounts if (a.medium.name, a.row["id"]) in want for meter in a.counts}
    chosen = [a for a in accounts if (a.medium.name, a.row["id"]) in want or any((a.medium.name, meter) in meters for meter in a.counts)]  # a meter passes on whole
    unknown = want - {(a.medium.name, a.row["id"]) for a in accounts}
    return ([a for a in accounts if a in chosen or a in _seen(reach, accounts)], chosen,
            [_issue("account_taken", {"medium": m, "account_id": i}) for m, i in sorted(unknown)])


def _seen(reach: Reach, accounts: list[_Account]) -> list[_Account]:
    return [a for a in accounts if a.medium.name == "energy" or _sees_medium(reach, a.medium.name)]


def _sees_medium(reach: Reach, medium: str) -> bool:
    return any(reach.holds(f"{medium}.{a}") for a in ("view", "manage", "bills"))


def _billing(reach: Reach, nxt: Mapping[str, Any] | None) -> str | None:
    """The billing customer of who enters, when there is one already. 404 for one this caller does not keep, before anything is asked about him."""
    if nxt is None:
        return None
    if nxt["customer_id"]:
        found: str | None = reach.customer(nxt["customer_id"])["energy_customer_id"]
        return found
    return str(customers.billing_customer(reach, nxt["energy_customer_id"])["id"]) if nxt["energy_customer_id"] else None


def _twice(accounts: list[_Account]) -> list[dict[str, Any]]:
    """Two accounts of who leaves on one meter: the next customer would get both."""
    return [_issue("counted_twice", {"medium": a.medium.name, "account_id": b.row["id"]}, name=a.row["name"], other=b.row["name"])
            for i, a in enumerate(accounts) for b in accounts[i + 1:] if a.medium.name == b.medium.name and _shared(a.counts, b.row)]


def _resting(chosen: list[_Account], last: dt.date) -> list[dict[str, Any]]:
    """The paused accounts with a meter that no other account bills."""
    billed = {(a.medium.name, meter) for a in chosen if not a.paused for meter in a.counts}
    return [_issue("account_paused", {"medium": a.medium.name, "account_id": a.row["id"]}, name=a.row["name"], day=_he(last))
            for a in chosen if a.paused and any((a.medium.name, meter) not in billed for meter in a.counts)]


def _unplaced(reach: Reach, media: Mapping[str, _Medium], eid: str | None) -> list[dict[str, Any]]:
    """He has places in more than one building, and an open account of his counts a meter nobody placed: it is not this caller's, so it is not in
    the plan, and it may be of this place all the same."""
    for m in media.values() if eid else ():
        for row in m.accounts(reach.conn, eid):
            if not _hers(reach, m.name, row) and account_span.of(reach.conn, m.name, row["id"]).last is None and not reach.span.placed(m.name, row["id"]):
                return [_issue("account_unplaced")]
    return []


def _shared(counts: Mapping[str, Any], other: Mapping[str, Any]) -> bool:
    """Whether the two together charge a meter more than once."""
    theirs = account_span.counts(other)
    return any(meter in theirs and times + theirs[meter] > 1 for meter, times in counts.items())


def _goes_on(conn: sqlite3.Connection, a: _Account, billing: str | None, when: When, about: dict[str, Any], blockers: list[dict[str, Any]]) -> bool:
    """Whether the next customer has an account on these meters already, so that none is opened: the one that goes on (`a.into`), or one
    that cannot, because it billed other days, counts other meters or is not the only one."""
    m, first = a.medium, when.first
    assert first is not None  # asked only when somebody enters
    day = first.isoformat()
    there = [b for b in m.accounts(conn, billing) if _shared(a.counts, b)] if billing else []
    active = [b for b in there if b["status"] == "active"]
    billed = {b["id"]: max((r["period_end"] for r in m.rows(conn, b["id"])), default="") for b in there}
    if len(active) == 1 and account_span.counts(active[0]).items() >= a.counts.items() and (
            (active[0]["first_period_start"] == day and not when.since) or not billed[active[0]["id"]]):
        a.into = active.pop()
    in_the_way = active + [b for b in there if b["status"] != "active" and billed[b["id"]] > day and not _left_earlier(conn, m, b, when, billed[b["id"]])]
    blockers += [_issue("account_in_the_way", {**about, "account_id": b["id"]}, name=b["name"], day=_he(first)) for b in in_the_way]
    return a.into is not None or bool(in_the_way)


def _left_earlier(conn: sqlite3.Connection, m: _Medium, b: sqlite3.Row, when: When, billed: str) -> bool:
    """RESIDENT-BILLS-TURNOVER-HOUR-2810: the account of somebody who left this place at an hour of the day he now comes back on. Its bills end
    with that day and say the hour, so none of them is of the hours that begin now."""
    span, first = account_span.of(conn, m.name, b["id"]), when.first
    return (first is not None and span.last == first and span.ends_at is not None and when.since is not None and span.ends_at <= when.since
            and _day(billed) == first + dt.timedelta(days=1))


def _next(reach: Reach, c: Mapping[str, Any], h: Mapping[str, Any], nxt: Mapping[str, Any] | None, when: When, accounts: bool
          ) -> tuple[dict[str, Any] | None, Any, list[dict[str, Any]], list[dict[str, Any]]]:
    """(who enters, what the plan depends on, customers who look the same, what stands in the way)."""
    if nxt is None or when.first is None:
        return None, None, [], []
    blockers, same = [], []
    if nxt["customer_id"]:
        if nxt["customer_id"] == c["id"]:
            raise _bad(customers.msg("not_found"), "next")
        n = reach.customer(nxt["customer_id"])
        who, billing, about = {"id": n["id"], "name": reach.named(n)["name"]}, n["energy_customer_id"], n["revision"]
        if accounts and n["billing_closed"]:
            blockers.append(_issue("customer_closed"))
        elif accounts and not billing:
            reach.needs_whole(n)  # he gets a number, and that is one for all his places
    else:
        billing, about = nxt["energy_customer_id"], dict(nxt)
        name = customers.billing_customer(reach, billing)["name"] if billing else nxt["name"]
        if billing and not reach.span.all_of(None, billing, *reach.EDITS):  # as customers._link_billing, which matches him to a new customer when it is saved
            require(reach.conn, reach.principal, "energy.manage", INSTALLATION)
        who = {"id": None, "name": name}
        same = [] if billing else customers.same_as(reach, nxt, nxt["not_same"])
        if same:
            blockers.append(_issue("customer_same"))
    try:
        customers._held(reach, {**h, "starts_on": when.first.isoformat(), "ends_on": None, "starts_at": account_span.said(when.since), "ends_at": None}, h["id"])
    except ApiError as e:
        blockers.append(_issue("place_gone" if e.code == "customer_place_gone" else "place_held"))
    return {**who, "opens_billing": accounts and not billing}, about, same, blockers


def _fill(conn: sqlite3.Connection, a: _Account, view: dict[str, Any], c: Mapping[str, Any], h: Mapping[str, Any], when: When, today: dt.date,
          billing: str | None, blockers: list[dict[str, Any]], missing: list[dict[str, Any]], *, manages: bool = True) -> None:
    """The final bill of one account, its readings, and the account the next customer gets or goes on with. Without `manages`
    (customer_rights.itself) a new account does not issue by itself, also when the one before it did, and no manual reading is offered."""
    m, row, last, first = a.medium, a.row, when.last, when.first
    about = {"medium": m.name, "account_id": row["id"]}
    whole = next((at for at in (when.until, when.since) if any(not turnover_hour.splits(m.provider, mid, at, row["timezone"]) for mid in fx.meter_ids(json.loads(row["formula_json"])))), None)
    if whole is not None:
        blockers.append(_said("hour_not_kept", "hour_not_kept", about, day=_he(per.local_date(whole, when.zone))))
        return
    snapshot = _final(conn, a, view, when, about, blockers, missing)
    if a.paused:
        first = None
        if snapshot is None:
            return
    meters = {x["meter_id"]: x for x in snapshot["meters"]} if snapshot else {}
    names = eb.meter_names(m.provider)
    ast = json.loads(row["formula_json"])
    for mid in fx.meter_ids(ast):
        name = names.get(mid, mid)
        at = [when.closing(row["timezone"]), (when.opening(row["timezone"]) if first else None) or when.closing(row["timezone"])]
        shown = meters.get(mid)
        closing = {"at": shown["end"]["at"], "value": shown["end"][m.reading], "kind": shown["end"]["kind"]} if shown else None
        opening = _reading(m, reading_on(m.provider, mid, at[1])) if first and (first <= today if when.since is None else at[1] <= eb.now_utc()) else None  # a later day has none yet
        gaps = []
        if closing and closing["value"] is None:
            gaps.append(("no_closing_reading", last, at[0]))
        elif closing and closing["kind"] == "last_report":
            gaps.append(("not_reported", last, at[0]))
        if first and opening and opening["value"] is None:
            gaps.append(("no_opening_reading", first, at[1]))
        missing += [_said(code, code, {**about, "meter_id": mid}, name=name, day=when.said(day)) if (when.until if code != "no_opening_reading" else when.since)
                    else _issue(code, {**about, "meter_id": mid}, name=name, day=_he(day)) for code, day, _at in gaps]
        quiet = [x for x, hour in zip(at, (when.until, when.since), strict=True) if hour and hour <= eb.now_utc() and turnover_hour.reported_around(m.provider, mid, x)]
        fills = gaps[0][2] if gaps else quiet[0] if quiet else None
        view["meters"].append({"meter_id": mid, "name": name, "closing": closing, "opening": opening,
                               "manual": {"path": m.meter_path.format(mid), "read_at": eb._iso(fills), "unit": m.unit} if fills and manages else None})
    if first is None:
        return
    empty = _empty(when)
    if empty:
        got: dict[str, Any] = {}
        try:
            between_them = (when.closing(row["timezone"]), when.opening(row["timezone"]))
            got = m.consumption(conn, m.provider, row, per.Period(_day(empty["from"]), _day(empty["to"]) + dt.timedelta(days=1)), fx.compile_formula(ast, known=names.keys()),
                                **({"window": between_them} if when.until or when.since else {}))
        except fx.FormulaError:
            pass  # said below, where the next account is opened
        view["empty"] = {"period": empty, "quantity": got[m.kind.quantity] if got.get("status") == "measured" else None, "unit": m.unit}
    if _goes_on(conn, a, billing, when, about, blockers):
        if a.into is not None:
            b = {**dict(a.into), "first_period_start": first.isoformat()}
            view["continues"] = {"account_id": b["id"], "name": b["name"], "first_period_start": b["first_period_start"], "auto_mode": b["auto_mode"]}
            his = {**about, "account_id": b["id"]}
            missing.append(_issue("account_continues", his, name=b["name"], day=_he(first)))
            days = _by_hand(conn, m.kind, b)
            if days:
                missing.append(_issue("first_bill_by_hand", {**his, "days": days}, first=_he(days["from"]), last=_he(days["to"]), name=b["name"]))
        return
    try:
        try:
            eb.formula_from_input(m.provider, {"ast": ast})
        except fx.FormulaError as e:
            raise eb.formula_error(e) from None
        tariff = m.bills.get_tariff(conn, row["tariff_id"])
    except ApiError as e:
        blockers.append(_issue("account_failed", about, name=row["name"], why=e.user_message))
        return
    auto = row["auto_mode"] if manages or row["auto_mode"] != "issue" else "draft"
    a.opens = {"name": _account_name(conn, m, row["name"], c["name"], h), "formula": {"ast": ast}, "tariff_id": row["tariff_id"], "first_period_start": first,
               "auto_mode": auto, **{k: row[k] for k in ("period_months", "period_anchor_day", "period_anchor_month", "timezone")}}
    over = per.regular_periods(eb.cycle_of({**dict(row), "first_period_start": first.isoformat()}), today)
    if over and row["auto_mode"] != "off":  # bill_ledger.due_periods: never a period that ended before the account was there
        missing.append(_issue("first_bill_by_hand", {**about, "days": _days(per.Period(first, over[-1].end))}, first=_he(first), last=_he(over[-1].last_day), name=a.opens["name"]))
    view["opens"] = {"name": a.opens["name"], "first_period_start": first.isoformat(), "tariff_name": tariff["name"], "auto_mode": auto}


# TURNOVER-WAITS-WHY-2830: the words of the list of bills
WAITS_WHY = {before_issue.AUTO_FAILED: "final_failed", before_issue.BILLED_DAYS: "final_billed_days", before_issue.PAYMENT_MARKED: "final_payment_marked", before_issue.PART: "final_part_measured"}


def _final(conn: sqlite3.Connection, a: _Account, view: dict[str, Any], when: When, about: dict[str, Any], blockers: list[dict[str, Any]],
           missing: list[dict[str, Any]]) -> dict[str, Any] | None:
    """The last bill: from where the account was billed until now to the last day. Returns its snapshot."""
    m, row, last, end = a.medium, a.row, when.last, when.last + dt.timedelta(days=1)
    bills = m.rows(conn, row["id"])
    closed = account_span.of(conn, m.name, row["id"]).last is not None
    # a bill until the end of a day that is split now has hours of the next customer; a draft of it is made again below
    whole = [b for b in bills if when.until and not closed and _day(b["period_end"]) == end and (b["state"] != "draft" or b["replaces_bill_id"])]
    over = [b for b in bills if _day(b["period_end"]) > end] or whole
    if over:  # nobody pays for the days of the next customer: only an issued bill that was not paid can be cancelled, and a draft is deleted
        paid_to = max((_day(b["period_end"]) for b in over if b["state"] == "paid"), default=end)
        for b in over:
            code = ("correction_after" if b["replaces_bill_id"] else "draft_after") if b["state"] == "draft" else "paid_after" if b["state"] == "paid" else "billed_after"
            named = m.bill(conn, b["replaces_bill_id"]) if code == "correction_after" else b
            said = {"paid_after": "paid_whole_day", "correction_after": "correction_whole_day"}.get(code, "billed_whole_day") if b in whole else None
            blockers.append(_said(said, code, {**about, "bill_id": b["id"], "days": _days(_period(b))}, name=row["name"], number=named["number"] if named else "",
                                   day=_he(last), first=_he(b["period_start"]), last=_he(_period(b).last_day), next=_he(paid_to)))
        return None
    # a draft a person made of exactly these days is made again too: the monthly clean-up would take it, and nobody bills them later
    a.drafts = [] if closed else [b for b in bills if b["state"] == "draft" and b["replaces_bill_id"] is None and _day(b["period_end"]) == end]
    view["replaces"] = [{"bill_id": d["id"], "period": _days(_period(d)), "total": d["total"]} for d in a.drafts]
    # a draft over days of an issued bill cannot be issued, so it bills nothing: a correction whose bill was not cancelled is one of these
    issued = [b for b in bills if b["state"] != "draft"]
    kept = [b for b in bills if b["state"] != "draft" or (b not in a.drafts and not any(
        b["period_start"] < i["period_end"] and i["period_start"] < b["period_end"] for i in issued))]
    if not closed:  # an automatic draft was announced when it was made
        missing += [_issue("draft_waits", {**about, "bill_id": b["id"], "days": _days(_period(b))}, name=row["name"], first=_he(b["period_start"]), last=_he(_period(b).last_day))
                    for b in kept if b["state"] == "draft" and b["origin"] != "auto"]
    if a.paused and not a.drafts:
        return None
    cycle = eb.cycle_of(row)
    start = max([cycle.first_start, *(_day(b["period_end"]) for b in kept)])
    if (end - start).days > per.MAX_PERIOD_DAYS:
        start = per.period_containing(cycle, last).start  # type: ignore[union-attr] - first_start <= start < end
    missing += [_issue("unbilled_before", {**about, "days": _days(p)}, name=row["name"], first=_he(p.start), last=_he(p.last_day))
                for p in _holes([*(_period(b) for b in kept), *bill_gaps.given_up_days(m.kind, conn, row["id"])], cycle.first_start, start)]
    waiting = next((b for b in kept if closed and b["state"] == "draft" and _day(b["period_end"]) == end), None)
    if waiting is not None:  # he left before, and his last draft still waits
        a.bill_id = waiting["id"]
        view["final"] = {"period": _billed(_period(waiting), json.loads(waiting["snapshot_json"])), "quantity": waiting[m.kind.quantity], "unit": m.unit, "total": waiting["total"], "bill_id": waiting["id"]}
        why = before_issue.waits_for(m.kind, conn, waiting)
        if why in WAITS_WHY:
            missing.append(_issue(WAITS_WHY[why], {**about, "bill_id": waiting["id"]}, name=row["name"]))
        elif why == before_issue.METER_SILENT:
            missing.append(_silent({**about, "bill_id": waiting["id"]}, row["name"]))
        elif why in (before_issue.METER_READING, before_issue.METER_LIMIT, before_issue.PREVIOUS_BILL, before_issue.CLIMB):
            missing.append(_issue("final_waits", {**about, "bill_id": waiting["id"]}, name=row["name"]))
        return json.loads(waiting["snapshot_json"])
    if start >= end:
        return None  # billed until his last day, or an account that would have started later
    a.period = per.Period(start, end)
    try:
        a.comp = m.bills.compute(conn, m.provider, row, a.period, origin="auto", final=True, until=when.until)
    except ApiError as e:
        blockers.append(_issue("bill_failed", about, name=row["name"], why=e.user_message))
        a.period = None
        return None
    view["final"] = {"period": _billed(a.period, a.comp.snapshot), "quantity": m.quantity(a.comp), "unit": m.unit, "total": a.comp.total, "bill_id": None}
    waits = before_issue.drafted(m.kind, conn, a.comp.readings)
    if waits:  # BILL-JUMP-HOLD-2800: only the bill waits, never the turnover
        missing.append(_silent(about, row["name"]) if waits[0] == before_issue.METER_SILENT else _issue("final_waits", about, name=row["name"]))
    return a.comp.snapshot


def _billed(p: per.Period, snapshot: Mapping[str, Any]) -> dict[str, Any]:
    """The days of a bill, and its hours when it begins or ends inside a day."""
    return {**_days(p), **{k: snapshot["period"][k] for k in ("from_time", "to_time") if k in snapshot["period"]}}


def _empty(when: When) -> dict[str, Any] | None:
    """The time between the two customers, that is on nobody's bill."""
    if when.first is None or when.opening() == when.closing():
        return None
    first = when.last if when.until else when.last + dt.timedelta(days=1)
    last = when.first if when.since else when.first - dt.timedelta(days=1)
    return {**_days(per.Period(first, last + dt.timedelta(days=1))), **({"from_time": turnover_hour.clock(when.until, when.zone)} if when.until else {}),
            **({"to_time": turnover_hour.clock(when.since, when.zone)} if when.since else {})}


def _typed(chosen: list[_Account], views: list[dict[str, Any]], said: list[dict[str, Any]], when: When, missing: list[dict[str, Any]]) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """What a person read on the meters, beside the measurement: (what stays with the turnover, what is only told). A meter is asked once, also
    when two accounts count it."""
    kept, notes = [], []
    for x in said:
        a = next((a for a in chosen if a.medium.name == x["medium"] and any(v["id"] == a.row["id"] and any(k["meter_id"] == x["meter_id"] for k in v["meters"]) for v in views)), None)
        if a is None:
            raise _bad(t("customer_turnover.no_such_meter"), "typed")
        m, tz = a.medium, a.row["timezone"]
        views_of = [k for v in views if v["medium"] == m.name for k in v["meters"] if k["meter_id"] == x["meter_id"]]
        shown, day = views_of[0][x["side"]], when.last if x["side"] == "closing" else when.first
        measured = shown["value"] if shown and shown["kind"] in ("reading", "interpolated") else None
        got = turnover_hour.compare(m.name, m.unit, Decimal(x["value"]), measured, _used(m, x["meter_id"], day, tz) if day else None)
        for k in views_of:
            k.setdefault("typed", {})[x["side"]] = got
        kept.append({"m": m.name, "id": x["meter_id"], "side": x["side"], "value": got["value"], "measured": measured, "large": got["large"]})
        if got["difference"] in (None, "0.000"):
            continue
        words = {"name": views_of[0]["name"], **{k: turnover_hour.plain(v) for k, v in (("typed", got["value"]), ("measured", measured), ("difference", got["difference"].lstrip("-")), ("limit", got["limit"]))},
                 "day": when.said(day), "unit": t(f"turnover_hour.unit_{m.unit}")}
        about = {"medium": m.name, "account_id": a.row["id"], "meter_id": x["meter_id"]}
        (missing if got["large"] else notes).append(_said("reading_differs", "reading_differs", about, **words) if got["large"] else _said("reading_compared", "reading_compared", about, **words))
    return kept, notes


def _used(m: _Medium, meter_id: str, day: dt.date, tz: str) -> Decimal | None:
    """What a meter counted on a day, so far; None when nobody knows."""
    a, b = per.utc_window(per.Period(day, day + dt.timedelta(days=1)), tz)
    now = eb.now_utc()
    try:
        wh = m.provider.consumption(meter_id, a, b if b <= now else now - dt.timedelta(seconds=now.timestamp() % 900)).wh
    except ValueError:
        return None
    return None if wh is None else wb.m3(int(wh)) if m.name == "water" else eb._kwh(Decimal(int(wh)))


def _holes(covered_days: Iterable[per.Period], first: dt.date, until: dt.date) -> list[per.Period]:
    """The days from `first` until `until` that none of the periods covers. They may come in any order."""
    out, covered = [], first
    for start, stop in [*sorted((p.start, p.end) for p in covered_days), (until, until)]:
        if start > covered:
            out.append(per.Period(covered, start))
        covered = max(covered, stop)
    return out


def _period(bill: Mapping[str, Any]) -> per.Period:
    return per.Period(_day(bill["period_start"]), _day(bill["period_end"]))


def _reading(m: _Medium, r: Anchor) -> dict[str, Any]:
    if r.reading_wh is None:
        return {"at": None, "value": None, "kind": r.kind}
    value = wb._reading(r.reading_wh) if m.name == "water" else str(eb.px.r3(eb._kwh(r.reading_wh)))
    return {"at": eb._iso(r.at), "value": value, "kind": r.kind}


def _account_name(conn: sqlite3.Connection, m: _Medium, name: str, customer: str, h: Mapping[str, Any]) -> str:
    """The account's name goes on the bills of the next customer: one that carries the name of who left is written anew, by the place."""
    if set(customers.plain_name(name).split()) & {w for w in customers.plain_name(customer).split() if len(w) > 1}:
        return str(t(f"customer_turnover.account_{m.name}", place=pick(_place(conn, h)["unit_name"]) or h["floor_name"] or ""))
    return name


# ---------------------------------------------------------------- the residents

def _people(reach: Reach, customer_id: str, h: Mapping[str, Any], body: Mapping[str, Any], first: dt.date | None, last: dt.date) -> list[dict[str, Any]]:
    """The cards of the two customers in this place, and what happens to each."""
    conn = reach.conn
    units = {r["id"]: r["label"] for r in conn.execute("SELECT id, label FROM tenant_units WHERE (id = ? OR floor_id = ?) AND deleted_at IS NULL",
                                                       (h["unit_id"], h["floor_id"])).fetchall()}
    entering = turnover_card.contacts_of(body["next"]) if body["next"] else []
    his = {p["card_id"]: p for p in customers.contacts(conn, customer_id) if p["removed_at"] is None}
    after = {i for i, p in his.items() if p["sees_bills"] and (p["bills_until"] is None or p["bills_until"] > last.isoformat())}  # who would see his next bills
    leaving = body["leaving"]
    if leaving is not None and (set(leaving) - set(his) or set(leaving) & set(entering)):
        raise _bad(t("customer_turnover.not_his"), "leaving")
    out = []
    for card_id in [i for i in his if i not in entering] + entering:
        if card_id in entering:
            reach.edits(customers._card_building(reach, card_id))
        card = store.get_card(conn, card_id)
        if card is None:
            continue
        links = {u["unit_id"]: u for u in card_units.extra_units(conn, [card_id]).get(card_id, [])}
        here = [u for u in (card["unit_id"], *links) if u in units]
        base = {"card_id": card_id, "name": card["name"], "revision": card["revision"], "links": [], "home_to": None, "passes": None, "bills_stop": False}
        if card_id in entering:
            starts = bool(here) and card_id not in his and card["lives_from"] is None and card["unit_id"] in units
            if card_id in his:
                base |= {"passes": "both" if his[card_id]["sees_bills"] else "moves", "bills_stop": card_id in after}
            out.append({**base, "unit_id": here[0] if here else card["unit_id"], "unit_label": units[here[0]] if here else _label(conn, card["unit_id"]),
                        "side": "entering", "action": "start" if starts else "stay"})
            continue
        if not here:
            continue
        action = "stay"
        if leaving is None or card_id in leaving:
            away = [u for u in links if u not in units]
            home = card["unit_id"] in units
            action = "disconnect" if home and not away else "leave_unit"
            base |= {"links": [{"unit": u, "since": links[u]["lives_from"]} for u in here if u in links], "home_to": away[0] if home and away else None}
        out.append({**base, "unit_id": here[0], "unit_label": units[here[0]], "side": "leaving", "action": action, "bills_stop": action == "stay" and card_id in after})
    return out


def _label(conn: sqlite3.Connection, unit_id: str) -> str:
    return str(conn.execute("SELECT label FROM tenant_units WHERE id = ?", (unit_id,)).fetchone()["label"])


def _unlinked(conn: sqlite3.Connection, h: Mapping[str, Any], known: set[str]) -> list[dict[str, Any]]:
    """Residents registered in the place who are nobody's: the action does not touch them, so whoever saves must know that they stay."""
    rows = conn.execute(
        "SELECT DISTINCT t.id, t.name FROM tenant_units u JOIN tenant_cards t ON t.unit_id = u.id OR t.id IN (SELECT card_id FROM tenant_card_units WHERE unit_id = u.id) "
        "WHERE (u.id = ? OR u.floor_id = ?) AND u.deleted_at IS NULL AND t.removed_at IS NULL AND t.purged_at IS NULL "
        "AND t.id NOT IN (SELECT card_id FROM customer_contacts) ORDER BY t.name, t.id", (h["unit_id"], h["floor_id"])).fetchall()
    return [_issue("resident_unlinked", {"card_id": r["id"]}, name=r["name"]) for r in rows if r["id"] not in known]


def _passing(people: list[dict[str, Any]], leaving: str, entering: str, last: dt.date) -> list[dict[str, Any]]:
    """Who is on the card of who leaves and does not go with him: he moves to the next customer's, or sees these bills up to the last day."""
    out = [_issue("contact_moves", {"card_id": p["card_id"]}, name=p["name"], leaving=leaving, next=entering) for p in people if p["passes"] == "moves"]
    return out + [_issue("bills_until", {"card_id": p["card_id"]}, name=p["name"], leaving=leaving, day=_he(last)) for p in people if p["bills_stop"]]


def _permanent(people: list[dict[str, Any]], number: bool) -> list[dict[str, Any]]:
    out = [_issue("phones_disconnected", {"card_id": p["card_id"]}, name=p["name"]) for p in people if p["action"] == "disconnect"]
    out += [_issue("unit_left", {"card_id": p["card_id"]}, name=p["name"]) for p in people if p["home_to"]]
    return out + ([_issue("customer_number")] if number else [])


# ================================================================ the preview and the save

def preview(reach: Reach, settings: Any, customer_id: str, body: Mapping[str, Any]) -> dict[str, Any]:
    return _plan(reach, settings, customer_id, body).view


def _refusal(reach: Reach, code: str, text: str, **details: Any) -> ApiError:
    lang = lang_of(reach.conn, reach.principal)
    return conflict(code, t(f"customer_turnover.{text}"), **{k: localize(v, lang) for k, v in details.items()})


def save(reach: Reach, settings: Any, customer_id: str, body: Mapping[str, Any], request_id: str | None) -> dict[str, Any]:
    conn = reach.conn
    reach.customer(customer_id)
    done = next((r for r in _records(conn) if r["request"] == body["client_request_id"]), None)
    if done is not None:
        if done["from"] != customer_id:
            raise _refusal(reach, "request_reused", "request_reused")
        _allow(reach, _building(conn, done), {a["m"] for a in done["accounts"]})
        return _view(reach, done, customer_id)
    p = _plan(reach, settings, customer_id, body)
    if p.view["plan"] != body["plan"]:
        raise _refusal(reach, "turnover_changed", "changed")
    if p.view["blockers"]:
        if p.view["same"] and len(p.view["blockers"]) == 1:
            raise conflict("customer_same", customers.msg("same"), same=p.view["same"])
        raise _refusal(reach, "turnover_blocked", "blocked", blockers=p.view["blockers"])
    if p.view["missing"] and not body["accept_missing"]:
        raise _refusal(reach, "turnover_missing", "missing", missing=p.view["missing"])
    if any(x["large"] for x in p.typed) and not (body.get("reason") or "").strip():
        raise conflict("turnover_reason", t("turnover_hour.reason_needed"), missing=localize([i for i in p.view["missing"] if i["code"] == "reading_differs"], lang_of(conn, reach.principal)))
    with _whole(conn):
        record = _write(reach, p, body, request_id)
    _log(reach, "customers.turnover", record, request_id, accounts=len(p.accounts), accepted_missing=sorted({i["code"] for i in p.view["missing"]}),
         **({"card": p.view["resident"]["action"]} if p.card else {}))
    return _view(reach, record, customer_id)


@contextmanager
def _whole(conn: sqlite3.Connection) -> Iterator[None]:
    """All of it or nothing, also when a rule of the residents' cards refuses one step."""
    try:
        with customers._whole(conn):
            yield
    except store.TenantsError as e:
        raise conflict(e.code, t("customer_turnover.card_refused")) from None


def _log(reach: Reach, action: str, record: Mapping[str, Any], request_id: str | None, **more: Any) -> None:
    """One row for each customer. Neither names the other: only the id of the turnover joins them, and it opens nothing by itself."""
    for side, customer_id, holding, day in (("leaving", record["from"], record["holding"], record["ends_on"]),
                                            ("entering", record["to"], record["new_holding"], record["starts_on"])):
        if customer_id:
            audit(reach.conn, actor=reach.principal, action=action, decision="allowed", resource_type="customer", resource_id=customer_id, request_id=request_id,
                  details={"turnover": record["id"], "side": side, "holding": holding, "day": day, **more})


def _write(reach: Reach, p: _Plan, body: Mapping[str, Any], request_id: str | None) -> dict[str, Any]:
    conn, h, actor = reach.conn, p.holding, activity.user(reach.principal, request_id)
    tz = _zone(conn)
    record: dict[str, Any] = {"id": new_id(), "n": 1 + max((r["n"] for r in _records(conn)), default=0), "at": now_iso(), "request": body["client_request_id"],
                              "from": p.customer["id"], "to": None, "holding": h["id"], "new_holding": None, "ends_on": p.when.last.isoformat(),
                              "starts_on": p.when.first.isoformat() if p.when.first else None, "ended_before": h["ends_on"], **_hours(p, h, body), "next_made": False, "number_made": False,
                              "accounts": [], "contacts": [], "started": [], "gone": [], "links": [], "moved": [], "stopped": [],
                              "card": None, "added": []}
    for a in p.accounts:
        record["accounts"].append(_close(conn, a, p, reach, request_id, tz))
    if not p.when.ended:
        now = reach.customer(p.customer["id"])
        customers.change_holding(reach, now, h["id"], now["revision"], {"ends_on": p.when.last.isoformat(), "ends_at": account_span.said(p.when.until)})
    for person in p.people:
        _leave(conn, person, record, actor)
        if person["bills_stop"]:
            _stop_bills(conn, person["card_id"], record)
    if p.when.first:
        _enter(reach, p, body["next"], record, tz)
        for person in p.people:
            if person["action"] == "start":
                store.update_card(conn, person["card_id"], person["revision"], {"lives_from": p.when.first.isoformat()}, actor=actor)
                record["started"].append(person["card_id"])
            if person["side"] == "entering":
                _move_contact(conn, person["card_id"], record)
        if p.card:
            turnover_card.save(reach, p.card, record, actor)
    _keep(conn, record)
    return record


def _zone(conn: sqlite3.Connection) -> str:
    from .settings_store import setting_value

    return setting_value(conn, "time.zone")


def _hours(p: _Plan, h: Mapping[str, Any], body: Mapping[str, Any]) -> dict[str, Any]:
    """What a turnover inside a day, or one with typed readings, keeps besides; the record of any other is as it was."""
    kept = {"ends_at": account_span.said(p.when.until), "starts_at": account_span.said(p.when.since), "ended_before_at": h["ends_at"], "typed": p.typed,
            "reason": (body.get("reason") or "").strip() if any(x["large"] for x in p.typed) else ""}
    return {k: v for k, v in kept.items() if v}


def _close(conn: sqlite3.Connection, a: _Account, p: _Plan, reach: Reach, request_id: str | None, tz: str) -> dict[str, Any]:
    m, aid = a.medium, a.row["id"]
    before = account_span.of(conn, m.name, aid)
    out: dict[str, Any] = {"m": m.name, "id": aid, "was": a.row["status"], "span": _dates(before), "bill": None, "days": None, "new": None, "into": None,
                           "drafts": [{"from": d["period_start"], "to": d["period_end"], "origin": d["origin"]} for d in a.drafts]}
    for d in a.drafts:
        m.bills.delete_draft(conn, d["id"], d["row_version"], reach.principal, request_id)
    account_span.write(conn, m.name, aid, Span(before.first, p.when.last, before.starts_at, p.when.until))
    if a.period is not None:
        out["bill"] = m.bills.insert_draft(conn, a.row, a.period, a.comp, actor=reach.principal, origin="auto", request_id=request_id, client_request_id=None)
        out["days"] = [a.period.start.isoformat(), a.period.end.isoformat()]
    if a.row["status"] != "paused":
        m.set_status(conn, aid, "paused", tz)
    return out


def _dates(s: Span) -> list[str | None]:
    """The two days, and the two instants behind them when there is one."""
    return [account_span.said(at) for at in (s.first, s.last, *((s.starts_at, s.ends_at) if s.starts_at or s.ends_at else ()))]


def _span(kept: list[str | None]) -> Span:
    return Span(*(_day(d) if d else None for d in kept[:2]), *(dt.datetime.fromisoformat(at) if at else None for at in kept[2:]))


def _leave(conn: sqlite3.Connection, person: dict[str, Any], record: dict[str, Any], actor: activity.Actor) -> None:
    card_id = person["card_id"]
    if person["action"] == "disconnect":
        store.remove_card(conn, card_id, person["revision"], actor=actor)
        record["gone"].append(card_id)
    elif person["action"] == "leave_unit":
        for link in person["links"]:
            card_units.remove(conn, card_id, store.get_card(conn, card_id)["revision"], link["unit"], actor=actor)  # type: ignore[index]
            if not person["home_to"]:
                record["links"].append({"card": card_id, **link})
        if person["home_to"]:
            store.move_card(conn, card_id, store.get_card(conn, card_id)["revision"], person["home_to"], actor=actor)  # type: ignore[index]
            record["gone"].append(card_id)


def _stop_bills(conn: sqlite3.Connection, card_id: str, record: dict[str, Any]) -> None:
    """Somebody gave him the bills of who leaves, and he does not go with him: the mark stays for the days of the stay and ends with it."""
    row = conn.execute("SELECT bills_until FROM customer_contacts WHERE customer_id = ? AND card_id = ?", (record["from"], card_id)).fetchone()
    conn.execute("UPDATE customer_contacts SET bills_until = ? WHERE customer_id = ? AND card_id = ?", (record["ends_on"], record["from"], card_id))
    record["stopped"].append({"card": card_id, "was": row["bills_until"]})
    _say_until(conn, record["from"], card_id, record["ends_on"])


def _go_on_with_bills(conn: sqlite3.Connection, record: Mapping[str, Any]) -> None:
    """The undo of `_stop_bills`: only the day, and only when nobody marked him again since; the mark itself is not this action's."""
    for s in record["stopped"]:
        if conn.execute("UPDATE customer_contacts SET bills_until = ? WHERE customer_id = ? AND card_id = ? AND bills_until = ?",
                        (s["was"], record["from"], s["card"], record["ends_on"])).rowcount:
            _say_until(conn, record["from"], s["card"], s["was"])


def _say_until(conn: sqlite3.Connection, customer_id: str, card_id: str, day: str | None) -> None:
    """In the log, so that the day holds through every restore (customer_restore._people_said)."""
    audit(conn, actor=None, action="customers.contact.set", decision="allowed", resource_type="customer", resource_id=customer_id,
          details={"card": card_id, "bills_until": day, "why": "turnover"})


def _move_contact(conn: sqlite3.Connection, card_id: str, record: dict[str, Any]) -> None:
    """A card made in a held unit joins the unit's customer (customer_doors), so whoever was registered before the turnover is on the card of
    who leaves. He goes with the next customer - unless somebody gave him these bills: then he stays on both (_stop_bills)."""
    row = conn.execute("SELECT created_at FROM customer_contacts WHERE customer_id = ? AND card_id = ? AND sees_bills = 0", (record["from"], card_id)).fetchone()
    if row is not None:
        conn.execute("DELETE FROM customer_contacts WHERE customer_id = ? AND card_id = ?", (record["from"], card_id))
        record["moved"].append({"card": card_id, "since": row["created_at"]})


def _enter(reach: Reach, p: _Plan, nxt: Mapping[str, Any], record: dict[str, Any], tz: str) -> None:
    conn, h = reach.conn, p.holding
    first, since = p.when.first.isoformat(), account_span.said(p.when.since)  # type: ignore[union-attr]
    others = [o for o in customers.overlapping(conn, {**h, "starts_on": first, "ends_on": None, "starts_at": since, "ends_at": None}, h["id"]) if o["customer_id"] != nxt["customer_id"]]
    stay = {"unit_id": h["unit_id"], "floor_id": h["floor_id"], "starts_on": first, "ends_on": None, "together": bool(others),  # of who is there with him, not of who left
            **({"starts_at": since} if since else {})}
    if nxt["customer_id"]:
        cid = nxt["customer_id"]
        there = {k["card_id"] for k in customers.contacts(conn, cid)}
        record["new_holding"] = customers.add_holding(reach, cid, **stay)
        for card_id in turnover_card.contacts_of(nxt):
            if card_id not in there:
                customers.set_contact(reach, cid, card_id)
                record["contacts"].append(card_id)
    else:
        details, contacts = {k: v for k, v in nxt.items() if k not in ("customer_id", "resident")}, turnover_card.contacts_of(nxt)
        cid = customers.create(reach, {**details, "contacts": contacts, "holdings": [stay]})
        record |= {"next_made": True, "contacts": contacts, "new_holding": customers.holdings(conn, cid)[0]["id"]}
    record["to"] = cid
    if not any(a.opens or a.into for a in p.accounts):
        return
    c = reach.customer(cid)
    if not c["energy_customer_id"]:
        customers.open_billing(reach, c, c["revision"])
        record["number_made"] = True
        c = reach.customer(cid)
    for a, kept in zip(p.accounts, record["accounts"], strict=True):
        if a.into:
            kept["into"] = _go_on(conn, a.medium, a.into["id"], p.when, tz)  # type: ignore[arg-type]
        elif a.opens:
            kept["new"] = a.medium.bills.create_account(conn, a.medium.provider, reach.principal.user_id, {**a.opens, "customer_id": c["energy_customer_id"]}, tz)
            account_span.write(conn, a.medium.name, kept["new"], Span(p.when.first, None, p.when.since))


def _go_on(conn: sqlite3.Connection, m: _Medium, account_id: str, when: When, tz: str) -> dict[str, Any]:
    """The account the next customer had already is his from his first day on, like a new one. Returns what an undo needs."""
    b, first = m.bills.get_account(conn, account_id), when.first
    assert first is not None  # somebody enters
    out = {"id": account_id, "start": None, "span": _dates(account_span.of(conn, m.name, account_id)),
           "issued": [r["id"] for r in m.rows(conn, account_id) if r["state"] != "draft"]}
    account_span.write(conn, m.name, account_id, Span(first, None, when.since))
    if b["first_period_start"] != first.isoformat():
        out["start"] = b["first_period_start"]
        m.bills.update_account(conn, m.provider, account_id, {"base_revision": b["revision"], "first_period_start": first}, tz)
    return out


def _go_back(conn: sqlite3.Connection, m: _Medium, into: Mapping[str, Any], reach: Reach, request_id: str | None, tz: str) -> None:
    b = m.account(conn, into["id"])
    if b is None:
        return
    account_span.write(conn, m.name, into["id"], _span(into["span"]))
    if into["start"]:
        for r in m.rows(conn, into["id"]):  # it had no bill before the turnover, so these drafts are of the days it gives back
            m.bills.delete_draft(conn, r["id"], r["row_version"], reach.principal, request_id)
        m.bills.update_account(conn, m.provider, into["id"], {"base_revision": b["revision"], "first_period_start": _day(into["start"])}, tz)


# ================================================================ what was done

def _records(conn: sqlite3.Connection) -> list[dict[str, Any]]:
    """Every turnover that was not undone, the newest first."""
    rows = conn.execute("SELECT value FROM settings WHERE key >= ? AND key < ?", (KEY, KEY[:-1] + "/")).fetchall()  # '/' follows '.'
    return sorted((json.loads(r[0]) for r in rows), key=lambda r: -r["n"])


def moved_from(conn: sqlite3.Connection, card_id: str) -> set[str]:
    """The customers this resident left when he went on with the next one (`_move_contact`)."""
    return {r["from"] for r in _records(conn) if any(m["card"] == card_id for m in r.get("moved") or ())}


def turned_over(conn: sqlite3.Connection) -> set[str]:
    """The stays that somebody else entered after: none of them is turned over again."""
    return {r["holding"] for r in _records(conn) if r["to"]}


def beside(conn: sqlite3.Connection, medium: str, account_id: str) -> list[str]:
    """The accounts that had the place just before this one, and just after it."""
    out = []
    for a in (a for r in _records(conn) for a in r["accounts"] if a["m"] == medium):
        after = a["new"] or (a["into"] or {}).get("id")
        if after and account_id in (a["id"], after):
            out.append(after if a["id"] == account_id else a["id"])
    return out


def in_line(conn: sqlite3.Connection, medium: str, account_id: str) -> tuple[set[str], set[str]]:
    """All the accounts that had the place before this one, and all that had it after it, one turnover after the other."""
    steps = [(a["id"], after) for r in _records(conn) for a in r["accounts"] if a["m"] == medium and (after := a["new"] or (a["into"] or {}).get("id"))]

    def walk(pairs: list[tuple[str, str]]) -> set[str]:
        seen, todo = {account_id}, [account_id]
        while todo:
            here = todo.pop()
            new = {b for a, b in pairs if a == here} - seen
            seen |= new
            todo += new
        return seen - {account_id}
    return walk([(b, a) for a, b in steps]), walk(steps)


def _keep(conn: sqlite3.Connection, record: Mapping[str, Any]) -> None:
    set_setting(conn, KEY + record["id"], json.dumps(record))


def _holding(conn: sqlite3.Connection, record: Mapping[str, Any]) -> dict[str, Any] | None:
    return next((h for h in customers.holdings(conn, record["from"]) if h["id"] == record["holding"]), None)


def _building(conn: sqlite3.Connection, record: Mapping[str, Any]) -> str | None:
    h = _holding(conn, record)
    return h["building_id"] if h else None


def listing(reach: Reach, customer_id: str) -> list[dict[str, Any]]:
    reach.customer(customer_id)
    return [_view(reach, r, customer_id) for r in _records(reach.conn) if customer_id in (r["from"], r["to"]) and _of_hers(reach, r)]


def _of_hers(reach: Reach, record: Mapping[str, Any]) -> bool:
    """Whoever keeps the customers of some buildings sees the turnovers of these."""
    building = _building(reach.conn, record)
    return not reach.bills_view or reach.span.at(building, *reach.READS) or reach.building(building)


def _view(reach: Reach, record: Mapping[str, Any], customer_id: str) -> dict[str, Any]:
    """One turnover on the card of one of its two customers: his own part, and of that what this caller may see."""
    conn, side = reach.conn, "leaving" if customer_id == record["from"] else "entering"
    c, h = reach.customer(customer_id), _holding(conn, record)
    building = h["building_id"] if h else None
    who = {"id": c["id"], "name": reach.named(c)["name"]}
    place = _place(reach.conn, {**h, "id": record["holding" if side == "leaving" else "new_holding"]}) if h and (reach.edits_at(building) or reach.building(building)) else None
    zone = _zone(conn)
    ends, starts = ({f"{k}_time": turnover_hour.clock(dt.datetime.fromisoformat(record[f"{k}_at"]), zone)} if record.get(f"{k}_at") else {} for k in ("ends", "starts"))
    finals, opened = [], []
    for a in record["accounts"]:
        m = {"energy": eb, "water": wb}[a["m"]]
        if not reach.bills_view or not reach.span.account(a["m"], a["id"], *(f"{a['m']}.{p}" for p in ("view", "manage", "bills"))) or (
                a["m"] != "energy" and not _sees_medium(reach, a["m"])):
            continue
        if side == "leaving" and a["bill"]:
            row = conn.execute(f"SELECT state, total FROM {m.KIND.table} WHERE id = ?", (a["bill"],)).fetchone()
            out = {"medium": a["m"], "account_id": a["id"], "bill_id": a["bill"], "period": {**_days(per.Period(*(_day(d) for d in a["days"]))), **({"to_time": ends["ends_time"]} if ends else {})},
                   "state": row["state"] if row else None}
            finals.append({**out, "total": row["total"]} if row and reach.holds(f"{a['m']}.bills") and reach.span.account(a["m"], a["id"], f"{a['m']}.bills") else out)
        mine = a["new"] or (a["into"] or {}).get("id")
        if side == "entering" and mine and mine not in [o["account_id"] for o in opened] and reach.span.account(a["m"], mine, *(f"{a['m']}.{p}" for p in ("view", "manage", "bills"))):
            row = m.get_account_any(conn, mine)
            opened.append({"medium": a["m"], "account_id": mine, "name": row["name"], "first_period_start": row["first_period_start"],
                           "existing": a["new"] is None, "by_hand": _by_hand(conn, m.KIND, row)})
    may = _may(reach, building, {a["m"] for a in record["accounts"]}) and _all_hers(reach, record)
    if side == "entering":  # his card says nothing of the other side, so the undo is not here either
        why = [_issue("other_card")]
    else:
        why = _in_the_way(reach, record) if may else [_issue("not_allowed")]
    return {"id": record["id"], "created_at": record["at"], "side": side, "customer": who if side == "leaving" else None,
            "next": who if side == "entering" else None, "place": place,
            "ends_on": record["ends_on"], "starts_on": record["starts_on"], **ends, **starts, "finals": finals, "opened": opened,
            **({"reason": record["reason"]} if side == "leaving" and may and record.get("reason") else {}),
            "undo": {"possible": not why, "why": why, "permanent": _stays(reach, record) if side == "leaving" and may else []}}


def _by_hand(conn: sqlite3.Connection, kind: Any, account: Mapping[str, Any]) -> dict[str, Any] | None:
    """The first days that were over when the account was opened, and that are on no bill yet: the automatic run never makes them
    (bill_ledger.due_periods), so a person does, as one bill of these days."""
    if account["auto_mode"] == "off" or account["status"] != "active" or account["deleted_at"]:
        return None
    opened = per.local_date(eb._parse_iso(account["created_at"]) or eb.now_utc(), account["timezone"])
    bills = [_period(b) for b in conn.execute(f"SELECT period_start, period_end FROM {kind.table} WHERE account_id = ? AND state != 'void'", (account["id"],)).fetchall()]
    bills += bill_gaps.given_up_days(kind, conn, account["id"])
    out: per.Period | None = None
    for p in per.regular_periods(eb.cycle_of(account), min(opened, _day(customers._today(conn)))):
        free = not any(b.start < p.end and b.end > p.start for b in bills)
        if out is None:
            out = p if free else None
        elif free and out.end == p.start and (p.end - out.start).days <= per.MAX_PERIOD_DAYS:
            out = per.Period(out.start, p.end)
        else:
            break
    return _days(out) if out else None


def _stays(reach: Reach, record: Mapping[str, Any]) -> list[dict[str, Any]]:
    """What an undo of this turnover does not bring back."""
    out = []
    for card_id in record["gone"]:
        card = store.card_row(reach.conn, card_id)
        if card is not None and card["purged_at"] is None:
            out.append(_issue("phones_disconnected" if card["removed_at"] else "unit_left", {"card_id": card_id}, name=card["name"]))
    return out + turnover_card.kept(reach.conn, record) + ([_issue("customer_number")] if record["number_made"] else [])


# ================================================================ the undo

def _in_the_way(reach: Reach, record: Mapping[str, Any]) -> list[dict[str, Any]]:
    """Why this turnover can no longer be undone: a bill of it that was issued and not cancelled, or something somebody changed by hand since."""
    conn, issued, changed = reach.conn, [], False
    entered = conn.execute("SELECT energy_customer_id FROM customers WHERE id = ?", (record["to"],)).fetchone()
    for a in record["accounts"]:
        kind = {"energy": eb, "water": wb}[a["m"]].KIND
        about = {"medium": a["m"], "account_id": a["id"]}
        into = a["into"] or {"id": None, "issued": []}
        mine = a["new"] or into["id"]
        rows = conn.execute(f"SELECT id FROM {kind.table} WHERE state NOT IN ('draft', 'void') AND (account_id = ? OR (account_id = ? AND period_start < ? AND period_end > ?))",
                            (mine, a["id"], *(reversed(a["days"]) if a["days"] else ("", "")))).fetchall()
        issued += [_issue("bill_issued", {**about, "bill_id": r["id"]}) for r in rows if r["id"] not in into["issued"]]
        new = conn.execute(f"SELECT customer_id, first_period_start FROM {kind.accounts_table} WHERE id = ? AND deleted_at IS NULL", (mine,)).fetchone()
        changed |= new is not None and (entered is None or new["customer_id"] != entered["energy_customer_id"])
        changed |= new is not None and into["id"] is not None and new["first_period_start"] != record["starts_on"]
        now = conn.execute(f"SELECT status, deleted_at FROM {kind.accounts_table} WHERE id = ?", (a["id"],)).fetchone()
        changed |= now is None or now["deleted_at"] is not None or now["status"] != "paused" or _dates(account_span.of(conn, a["m"], a["id"]))[1] != record["ends_on"]
    h = _holding(conn, record)
    changed |= h is None or h["ends_on"] != record["ends_on"]
    changed |= any(r["n"] > record["n"] and r["holding"] in (record["holding"], record["new_holding"]) for r in _records(conn))
    if record["new_holding"]:
        new = conn.execute("SELECT starts_on, ends_on FROM customer_holdings WHERE id = ?", (record["new_holding"],)).fetchone()
        changed |= new is None or (new["starts_on"], new["ends_on"]) != (record["starts_on"], None)
        changed |= h is not None and _joined(conn, h, record)
    elif h is not None:
        try:
            customers._held(reach, {**h, "ends_on": record["ended_before"], "ends_at": record.get("ended_before_at")}, h["id"])
        except ApiError:
            changed = True
    return issued + ([_issue("changed_since")] if changed else [])


def _joined(conn: sqlite3.Connection, h: Mapping[str, Any], record: Mapping[str, Any]) -> bool:
    """Somebody else came to the place after the last day, and was never there together with who left."""
    before = {o["id"] for o in customers.overlapping(conn, h, h["id"])}
    return any(o["id"] not in before and o["customer_id"] not in (record["from"], record["to"])
               for o in customers.overlapping(conn, {**h, "ends_on": record["ended_before"], "ends_at": record.get("ended_before_at")}, h["id"]))


def undo(reach: Reach, settings: Any, customer_id: str, turnover_id: str, request_id: str | None) -> dict[str, Any]:
    conn = reach.conn
    reach.customer(customer_id)
    raw = get_setting(conn, KEY + turnover_id)
    record = json.loads(raw) if raw else None
    if record is None or record["from"] != customer_id:
        raise not_found(customers.msg("not_found"))
    _allow(reach, _building(conn, record), {a["m"] for a in record["accounts"]})
    if not _all_hers(reach, record):
        require(conn, reach.principal, "energy.manage", INSTALLATION)
    why = _in_the_way(reach, record)
    if why:
        raise _refusal(reach, "turnover_kept", "kept", why=why)
    left = _stays(reach, record)
    with _whole(conn):
        left += _take_back(reach, settings, record, request_id)
    _log(reach, "customers.turnover.undo", record, request_id)
    return {"id": record["id"], "not_restored": left}


def _take_back(reach: Reach, settings: Any, record: Mapping[str, Any], request_id: str | None) -> list[dict[str, Any]]:
    conn, tz, actor, media, lost = reach.conn, _zone(conn=reach.conn), activity.user(reach.principal, request_id), _media(reach.conn, settings), []
    if {a["m"] for a in record["accounts"]} - set(media):  # water was switched off since: its half would be left behind
        raise _refusal(reach, "turnover_kept", "kept", why=[_issue("changed_since")])
    for a in record["accounts"]:
        m = media[a["m"]]
        new = m.account(conn, a["new"]) if a["new"] else None
        if new is not None:
            m.bills.delete_account(conn, new["id"], new["revision"])
        if a["new"]:
            account_span.write(conn, m.name, a["new"], Span())
        final = m.bill(conn, a["bill"])
        if final is not None and final["state"] == "draft":  # a cancelled one stays, with its number
            m.bills.delete_draft(conn, final["id"], final["row_version"], reach.principal, request_id)
        account_span.write(conn, m.name, a["id"], _span(a["span"]))
        if a["was"] != "paused":
            m.wake(conn, a["id"])
        lost += _drafts_again(conn, m, a, reach, request_id)
    for a in reversed(record["accounts"]):  # two accounts may have gone on in the same one
        if a["into"]:
            _go_back(conn, media[a["m"]], a["into"], reach, request_id, tz)
    if record["to"]:
        _take_back_next(reach, record, actor)
    for moved in record["moved"]:
        conn.execute("INSERT OR IGNORE INTO customer_contacts(customer_id, card_id, sees_bills, created_at) SELECT ?, id, 0, ? FROM tenant_cards WHERE id = ?",
                     (record["from"], moved["since"], moved["card"]))
    _go_on_with_bills(conn, record)
    for link in record["links"]:
        card = store.get_card(conn, link["card"])
        if card is None:
            continue
        try:
            card_units.add(conn, link["card"], card["revision"], link["unit"], lives_from=link["since"], actor=actor)
        except store.TenantsError:  # the unit is full now, or its rules changed: the rest is taken back all the same
            lost.append(_issue("link_lost", {"card_id": link["card"]}, name=card["name"]))
    c = reach.customer(record["from"])
    if (record["ended_before"], record.get("ended_before_at")) != (record["ends_on"], record.get("ends_at")):
        customers.change_holding(reach, c, record["holding"], c["revision"], {"ends_on": record["ended_before"], "ends_at": record.get("ended_before_at")})
    conn.execute("DELETE FROM settings WHERE key = ?", (KEY + record["id"],))
    return lost


def _drafts_again(conn: sqlite3.Connection, m: _Medium, a: Mapping[str, Any], reach: Reach, request_id: str | None) -> list[dict[str, Any]]:
    """The drafts the final one replaced, computed again for the same days."""
    lost = []
    for d in a["drafts"]:
        p, row = per.Period(_day(d["from"]), _day(d["to"])), m.bills.get_account(conn, a["id"])
        try:
            m.bills.insert_draft(conn, row, p, m.bills.compute(conn, m.provider, row, p, origin=d["origin"]), actor=reach.principal, origin=d["origin"],
                                 request_id=request_id, client_request_id=None)
        except ApiError as e:
            lost.append(_issue("draft_lost", {"medium": a["m"], "account_id": a["id"], "days": _days(p)}, days=f"{_he(p.start)} - {_he(p.last_day)}", why=e.user_message))
    return lost


def _take_back_next(reach: Reach, record: Mapping[str, Any], actor: activity.Actor) -> None:
    """Who entered loses this place and what came with it. A customer the action made, and who got nothing else since, is gone again."""
    conn, cid = reach.conn, record["to"]
    for card_id in record["started"]:
        card = store.get_card(conn, card_id)
        if card is not None and card["lives_from"] == record["starts_on"]:
            store.update_card(conn, card_id, card["revision"], {"lives_from": None}, actor=actor)
    conn.execute("DELETE FROM customer_holdings WHERE id = ?", (record["new_holding"],))
    conn.executemany("DELETE FROM customer_contacts WHERE customer_id = ? AND card_id = ?", [(cid, card_id) for card_id in record["contacts"]])
    turnover_card.take_back(conn, record, actor)
    row = conn.execute("SELECT * FROM customers WHERE id = ?", (cid,)).fetchone()
    if row is None:
        return
    eid = row["energy_customer_id"]
    busy = customers.holdings(conn, cid) or conn.execute("SELECT 1 FROM customer_contacts WHERE customer_id = ?", (cid,)).fetchone()
    busy = busy or (eid and record["number_made"] and _has_accounts(conn, eid))
    if record["next_made"] and not busy:
        if record["number_made"]:  # a billing customer that was there before the turnover stays as it was
            eb.delete_customer(conn, eid, eb.get_customer(conn, eid)["revision"])
        conn.execute("DELETE FROM customers WHERE id = ?", (cid,))
    else:
        customers._touch(conn, cid)


def _has_accounts(conn: sqlite3.Connection, eid: str) -> bool:
    return any(conn.execute(f"SELECT 1 FROM {k.accounts_table} WHERE customer_id = ? AND deleted_at IS NULL LIMIT 1", (eid,)).fetchone() for k in (eb.KIND, wb.KIND))
