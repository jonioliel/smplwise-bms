"""TENANTS-PAY-2690: payment tracking - the rules both sides share, and the residents' gate routes of row PAY (design
docs/changes/CR-TENANTS-2690.md sections 5.5, 6, 8.2, 13 "Payments"; docs/security/TENANTS_RESIDENT_GATE.md T10).

Why the shared rules live in this file: a gate module may import only a short list of the tenants package (the import allow-list test of
the gate), so the rules the residents' routes need - the states, the reminders, the audience of a period, the monthly periods and the
"I paid" transition - are here, and the operator side (services/tenants/payments.py) imports them from here. Nothing in this file
reaches the operator's identity, routers or other services.

The rules:
* Money is an integer of minor units (agorot / cents). No card number, bank account or standing order is stored: there is no field.
* A demand has an audience (floors, units, unit kinds of ONE building); each period of the demand has one row per unit of the audience,
  resolved when the period opens and never rewritten. A one-off demand has one period; a monthly demand opens its next period two
  weeks before that period's due date (the longest "remind before" setting), with the due day kept inside a shorter month - at most
  `PERIODS_PER_PASS` periods in one pass, never in a building whose payments tab is off; a period opened after its due date (nobody
  read the site in time, or the tab was off) is marked `opened_late` and gets no delivery reminder.
* Stored states: unpaid / reported / paid / exempt. "late" is never stored: an unpaid row after its due date reads `late`.
* "I paid" (the resident): unpaid -> reported; with the setting "a report is enough" unpaid -> paid (`paid_via = report`); with the
  setting "the treasurer only" there is no report (409 `report_off`). Only the treasurer's approval with a means and a reference moves a
  row to paid otherwise (services/tenants/payments.py).
* Reminders in the app: the resident's page shows `before` (inside the "remind before" days), `due_today`, `late`. The days a reminder
  is DUE for a delivery channel (`reminder_kind`: N days before, on the day, every 7 days after) are offered to row MSG through
  services/tenants/payments.due_reminders - this row sends nothing itself.
* "I paid" is written to the activity log and to the installation's audit log (`tenants.payments.report`; content-free).
* TENANTS-PAY-BY-SIZE-2730: each row owes its own amount (`amount_due_minor`), set when its period opens by the demand's way
  (`split`): `same` - the demand's amount; `kind` - the amount of the unit's kind (the kinds with an amount are the audience unless the
  audience names kinds or units); `area` - the unit's area x the rate per square metre, rounded to a whole currency unit, half up
  (`area_amount`). A unit the way cannot price (no amount for its kind, no area, a rounded zero, above the cap) gets no row: the
  operator side refuses such a demand before it opens, and a later monthly period leaves the unit out (its picture shows "not in the
  demand"). A row made before the column existed reads its demand's amount.
* A resident sees (and reports) the periods of his apartment from the month of his card's "lives from" date (owner decision); every
  open row (unpaid, late, reported) is served, the oldest first, and only the settled rows (paid, exempt) are cut to the newest
  `RESIDENT_ROWS_MAX`. ONE start rule (`first_period`) for the tab, "I paid", the copy of "my data", the management's resident file
  and a reminder's audience: TENANTS-PAY-NO-DATE-START-2730 (review F6 L1, owner question 3a) - a card without the date starts at the
  site's month it was created, an extra unit without one at the month it was added (never "every period": the months before are the
  previous occupant's); the management may set an earlier date by hand. TENANTS-MOVE-START-DATE-2730 (review F6 M3, owner question
  4a) - a card moved to another unit gets the day of the move as its "lives from" when that is later (services/tenants/store.move_card,
  card_units.relink_unit for an extra unit that follows its unit), so it never sees that unit's months before it arrived.
* The site's calendar day decides "today" (the installation's zone, `time.zone`; never a fixed offset).

The residents' routes (GATE's family, paths under the gate prefix): GET /api/charges - my apartments' rows of the open demands, never
which co-resident reported (T10); POST /api/charges/{row_id}/report - "I paid", once per client request id. The session decides whose
rows exist; an id only selects among them; a foreign or unknown id is the uniform 404. A building whose payments tab is off has no rows,
and a resident with no building left answers the uniform 404 (the page drops the tab)."""
from __future__ import annotations

import calendar
import datetime as dt
import json
import re
import time
import unicodedata
from typing import Any
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import APIRouter, Request
from fastapi.responses import Response

from ...audit import audit
from ...db import get_setting, new_id, now_iso
from . import activity, gate_card_units
from . import gate_payments_store as pstore
from . import settings_doc as sd
from .gate_app import GateAnswer, resident, write_once
from .gate_unit_names import add_names
from .model import UNIT_KINDS, FieldInvalid, clean_text

MEANS: tuple[str, ...] = ("cash", "cheque", "transfer", "app", "other")
NOTE_MAX = 140  # TENANTS-ANSWERS-B-2690 Q14: the resident's note of "I paid" (migration 0251 holds the same cap; 0250 on the row branch)
CURRENCIES: tuple[str, ...] = ("ILS", "USD", "EUR")
RECURRENCES: tuple[str, ...] = ("once", "monthly")
STORED_STATES: tuple[str, ...] = ("unpaid", "reported", "paid", "exempt")
SHOWN_STATES: tuple[str, ...] = ("unpaid", "late", "reported", "paid", "exempt")
PAID_MARKS: tuple[str, ...] = ("report_then_approve", "treasurer_only", "report_enough")
# no storeroom, no parking space (TENANTS-UNIT-KIND-PARKING-2740) and no vacant unit unless the audience names them
DEFAULT_KINDS: tuple[str, ...] = ("apartment", "shop", "office")
SPLITS: tuple[str, ...] = ("same", "kind", "area")  # TENANTS-PAY-BY-SIZE-2730: how a demand sets each unit's amount
AMOUNT_MAX = 100_000_000  # one row's amount in minor units (migrations 0247 / 0254 hold the same cap)
AREA_MAX = 10_000_000  # a unit's area in hundredths of a square metre: 100,000 m2 (migration 0254)
OPEN_AHEAD_DAYS = 14  # a monthly period opens this many days before its due date (the longest "remind before" setting)
PERIODS_PER_PASS = 3  # at most this many periods of one demand are opened in one pass (security review M1)
RESIDENT_ROWS_MAX = 60  # the settled rows (paid, exempt) a resident is served, the newest first
RESIDENT_OPEN_MAX = 500  # a safety cap only: every open row is served, the oldest first
AUDIENCE_MAX = 500
ZONE_KEY = "time.zone"
DEFAULT_ZONE = "Asia/Jerusalem"
_REQUEST_ID = re.compile(r"^[A-Za-z0-9-]{8,64}$")


# ---------------------------------------------------------------- the card / account rule
# Moved here from services/tenants/payments.py (TENANTS-ANSWERS-B-2690): the resident's "I paid" note is checked on the gate by
# the same rule as the demand's fields, and a gate module may not import the operator's file; payments.py re-exports these.

# the length of an IBAN per country (the IBAN registry); a candidate is checked with mod-97 at exactly that length
IBAN_LENGTHS: dict[str, int] = {
    "AD": 24, "AE": 23, "AL": 28, "AT": 20, "AZ": 28, "BA": 20, "BE": 16, "BG": 22, "BH": 22, "BR": 29, "BY": 28, "CH": 21, "CR": 22,
    "CY": 28, "CZ": 24, "DE": 22, "DK": 18, "DO": 28, "EE": 20, "EG": 29, "ES": 24, "FI": 18, "FO": 18, "FR": 27, "GB": 22, "GE": 22,
    "GI": 23, "GL": 18, "GR": 27, "GT": 28, "HR": 21, "HU": 28, "IE": 22, "IL": 23, "IQ": 23, "IS": 26, "IT": 27, "JO": 30, "KW": 30,
    "KZ": 20, "LB": 28, "LC": 32, "LI": 21, "LT": 20, "LU": 20, "LV": 21, "MC": 27, "MD": 24, "ME": 22, "MK": 19, "MR": 27, "MT": 31,
    "MU": 30, "NL": 18, "NO": 15, "PK": 24, "PL": 28, "PS": 29, "PT": 25, "QA": 29, "RO": 24, "RS": 22, "SA": 24, "SC": 31, "SE": 24,
    "SI": 19, "SK": 24, "SM": 27, "ST": 25, "SV": 28, "TL": 23, "TN": 24, "TR": 26, "UA": 29, "VA": 22, "VG": 24, "XK": 20,
}
# how far digits are joined before the card check, per field: `all` every digit of the text; `words` across everything but a word of
# two letters or more; `separators` across everything but a letter. `iban`: whether an IBAN is refused (else it is allowed and taken
# out before the card check).
FIELD_RULES: dict[str, tuple[str, bool]] = {"title": ("all", True), "reference": ("all", True), "payee": ("words", False),
                                            "pay_link": ("separators", False),
                                            "report_note": ("all", True)}  # TENANTS-ANSWERS-B-2690 Q14: the resident's "I paid" note
_ASCII_DIGITS = frozenset("0123456789")
_ASCII_ALNUM = frozenset("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ")


def _luhn(digits: str) -> bool:
    total = 0
    for i, ch in enumerate(reversed(digits)):
        d = int(ch)
        if i % 2:
            d = d * 2 - 9 if d > 4 else d * 2
        total += d
    return total % 10 == 0


def _folded(value: str) -> list[tuple[str, int]]:
    """The text as (character, index in the original) after NFKC, with every decimal digit of any script written as an ASCII digit."""
    out: list[tuple[str, int]] = []
    for i, ch in enumerate(value):
        for c in unicodedata.normalize("NFKC", ch):
            d = unicodedata.decimal(c, None)
            out.append((str(d) if d is not None else c, i))
    return out


def _card_prefix(window: str) -> bool:
    """A card's first digits: 3, 4, 5, 6, or 2221-2720 (fewer false alarms on bank and app reference numbers)."""
    return window[0] in "3456" or (window[0] == "2" and 2221 <= int(window[:4]) <= 2720)


def _digit_runs(value: str, join: str) -> list[str]:
    chars = [c for c, _ in _folded(value)]
    if join == "all":
        return ["".join(c for c in chars if c in _ASCII_DIGITS)]
    runs: list[str] = []
    cur: list[str] = []
    letters = 0
    for c in chars:
        if c in _ASCII_DIGITS:
            cur.append(c)
            letters = 0
            continue
        kind = unicodedata.category(c)[0]
        if kind == "M":
            continue  # a mark belongs to the letter before it
        if kind == "L":
            letters += 1
            if join == "separators" or letters >= 2:
                if cur:
                    runs.append("".join(cur))
                cur = []
            continue
        letters = 0  # a space, a dash, a dot, a slash, an underscore, any other sign: the digits around it are joined
    if cur:
        runs.append("".join(cur))
    return runs


def looks_like_card(value: str, join: str = "all") -> bool:
    """Every window of 13-19 joined digits with a card's first digits and a valid checksum (a neighbouring number cannot hide one)."""
    for run in _digit_runs(value, join):
        for size in range(13, min(19, len(run)) + 1):
            for at in range(len(run) - size + 1):
                window = run[at:at + size]
                if _card_prefix(window) and _luhn(window):
                    return True
    return False


def _iban_ok(candidate: str) -> bool:
    moved = candidate[4:] + candidate[:4]
    return int("".join(str(int(c, 36)) for c in moved)) % 97 == 1


def iban_spans(value: str) -> list[tuple[int, int]]:
    """The IBANs in a text, as (first, last) indexes of the original text: separators of any kind dropped, no word boundary needed,
    the country's length and a valid mod-97."""
    compact = [(c.upper(), i) for c, i in _folded(value) if c.upper() in _ASCII_ALNUM]
    letters = "".join(c for c, _ in compact)
    out: list[tuple[int, int]] = []
    at = 0
    while at <= len(letters) - 15:
        size = IBAN_LENGTHS.get(letters[at:at + 2])
        if size and letters[at + 2:at + 4].isdigit() and at + size <= len(letters) and _iban_ok(letters[at:at + size]):
            out.append((compact[at][1], compact[at + size - 1][1]))
            at += size
            continue
        at += 1
    return out


def looks_like_iban(value: str) -> bool:
    return bool(iban_spans(value))


def looks_like_card_or_account(value: str) -> bool:
    """A card number (every digit joined) or an IBAN - the strictest rule (the title and the reference)."""
    return looks_like_card(value, "all") or looks_like_iban(value)


def refused_text(field: str, value: str) -> bool:
    """Whether a free text of this field is refused as card-like (FIELD_RULES; the client's src/tenants/payments-logic.ts `refusedText`
    keeps the same rule, both checked against contracts/fixtures/tenants_payments_card_vectors.json)."""
    join, iban = FIELD_RULES[field]
    spans = iban_spans(value)
    if spans and iban:
        return True
    for first, last in reversed(spans):  # the committee's own account: taken out before the card check
        value = f"{value[:first]} IBAN {value[last + 1:]}"
    return looks_like_card(value, join)


# ---------------------------------------------------------------- the calendar

def _now() -> float:
    return time.time()


def zone(conn: Any) -> ZoneInfo:
    name = get_setting(conn, ZONE_KEY, DEFAULT_ZONE) or DEFAULT_ZONE
    try:
        return ZoneInfo(name)
    except (ZoneInfoNotFoundError, ValueError, OSError):
        return ZoneInfo(DEFAULT_ZONE)


def today(conn: Any) -> str:
    """The site's calendar day, YYYY-MM-DD (the installation's zone)."""
    return dt.datetime.fromtimestamp(_now(), zone(conn)).date().isoformat()


def local_date(conn: Any, instant: str | None, tz: ZoneInfo | None = None) -> str:
    """The site's calendar day of a stored UTC instant ('' for none). `tz`: the site's zone, for whoever read it already."""
    if not instant:
        return ""
    try:
        at = dt.datetime.fromisoformat(instant.replace("Z", "+00:00"))
    except ValueError:
        return ""
    if at.tzinfo is None:
        at = at.replace(tzinfo=dt.timezone.utc)
    return at.astimezone(tz or zone(conn)).date().isoformat()


def _date(text: str) -> dt.date:
    return dt.date.fromisoformat(text)


def add_months(first_due: str, k: int) -> str:
    """The due date of period k of a monthly demand: the first due date k months on, its day kept inside a shorter month (31 -> 28)."""
    d = _date(first_due)
    m = d.month - 1 + k
    y, m = d.year + m // 12, m % 12 + 1
    return dt.date(y, m, min(d.day, calendar.monthrange(y, m)[1])).isoformat()


def period_of(due: str) -> str:
    return due[:7]


def shown_state(stored: str, due: str, on: str) -> str:
    """The state as shown: an unpaid row after its due date is `late`."""
    return "late" if stored == "unpaid" and on > due else stored


def remind_cfg(conn: Any, doc: dict[str, Any] | None = None) -> dict[str, Any]:
    doc = doc or sd.read(conn)
    v = doc["values"]
    return {"before": int(v["payments.remind_before_days"]), "on_day": bool(v["payments.remind_on_day"]),
            "weekly_after": bool(v["payments.remind_weekly_after"])}


def reminder_kind(on: str, due: str, cfg: dict[str, Any]) -> str | None:
    """The reminder that is due on day `on` for an unpaid row (for a delivery channel): `before` exactly N days before, `due_today` on
    the day, `overdue` every 7 days after - each per the settings; None on any other day."""
    days = (_date(due) - _date(on)).days
    if days > 0:
        return "before" if cfg["before"] and days == cfg["before"] else None
    if days == 0:
        return "due_today" if cfg["on_day"] else None
    return "overdue" if cfg["weekly_after"] and (-days) % 7 == 0 else None


def notice(shown: str, due: str, on: str, cfg: dict[str, Any]) -> str | None:
    """What the resident's page says beside a row now: `before` inside the "remind before" days, `due_today`, `late` (a state)."""
    if shown == "late":
        return "late"
    if shown != "unpaid":
        return None
    days = (_date(due) - _date(on)).days
    if days == 0:
        return "due_today" if cfg["on_day"] else None
    return "before" if 0 < days <= cfg["before"] else None


def payments_on(conn: Any, building_id: str, doc: dict[str, Any] | None = None) -> bool:
    """The payments tab of the building (setting `payments.enabled`, per building)."""
    return bool(sd.effective(conn, "payments.enabled", building_id, doc=doc))


def paid_mark(conn: Any, doc: dict[str, Any] | None = None) -> str:
    return str(sd.effective(conn, "payments.paid_mark", None, doc=doc))


# ---------------------------------------------------------------- the audience of a demand

def _ids(raw: Any, field: str) -> list[str]:
    if raw is None:
        return []
    if not isinstance(raw, list) or len(raw) > AUDIENCE_MAX or not all(isinstance(x, str) and 0 < len(x) <= 64 for x in raw):
        raise FieldInvalid(field, "invalid")
    return sorted(set(raw))


def clean_audience(conn: Any, building_id: str, raw: Any, default_kinds: tuple[str, ...] = DEFAULT_KINDS) -> dict[str, list[str]]:
    """The audience rule of one building: `units` (exactly those), else `floors` (default: every floor) x `kinds` (default: apartments,
    shops and offices; by kind, the kinds with an amount - `default_kinds`). Every floor and unit must be live in the building; an
    audience with no unit is refused."""
    if raw is None:
        raw = {}
    if not isinstance(raw, dict) or set(raw) - {"floors", "units", "kinds"}:
        raise FieldInvalid("audience", "invalid")
    rule = {k: v for k, v in (("floors", _ids(raw.get("floors"), "audience.floors")), ("units", _ids(raw.get("units"), "audience.units")),
                              ("kinds", _ids(raw.get("kinds"), "audience.kinds"))) if v}
    if set(rule.get("kinds", ())) - set(UNIT_KINDS):
        raise FieldInvalid("audience.kinds", "choice")
    if rule.get("floors"):
        n = pstore.live_floor_count(conn, building_id, rule["floors"])
        if n != len(rule["floors"]):
            raise FieldInvalid("audience.floors", "not_in_building")
    if rule.get("units"):
        n = pstore.live_unit_count(conn, building_id, rule["units"])
        if n != len(rule["units"]):
            raise FieldInvalid("audience.units", "not_in_building")
    if not audience_units(conn, building_id, rule, default_kinds):
        raise FieldInvalid("audience", "empty")
    return rule


def audience_units(conn: Any, building_id: str, rule: dict[str, Any], default_kinds: tuple[str, ...] = DEFAULT_KINDS) -> list[str]:
    """The live units of the rule now, from the roof down."""
    return pstore.audience_unit_ids(conn, building_id, rule, default_kinds)


# ---------------------------------------------------------------- the amount of each unit (TENANTS-PAY-BY-SIZE-2730)

def area_amount(area_centi: int, rate_minor: int) -> int:
    """The amount of an area (hundredths of a square metre) at a rate per square metre (minor units), rounded to a whole currency unit,
    half up, in minor units: 85.50 m2 x 12.50 = 1068.75 -> 1069.00. Integers only (no float on money)."""
    return (int(area_centi) * int(rate_minor) + 5000) // 10000 * 100


def kind_amounts_of(charge: dict[str, Any]) -> dict[str, int]:
    """{kind: amount in minor units} of a demand by kind ({} for another way or a damaged value)."""
    try:
        raw = json.loads(charge.get("kind_amounts_json") or "{}")
    except ValueError:
        return {}
    return {k: v for k, v in raw.items() if k in UNIT_KINDS and isinstance(v, int) and not isinstance(v, bool)} if isinstance(raw, dict) else {}


def default_kinds_of(split: str, kind_amounts: dict[str, int]) -> tuple[str, ...]:
    """The kinds of an audience that names none: by kind, the kinds with an amount (in the vocabulary's order); else the default."""
    if split == "kind":
        return tuple(k for k in UNIT_KINDS if k in kind_amounts)
    return DEFAULT_KINDS


def unit_price(split: str, *, amount_minor: int | None, kind_amounts: dict[str, int], area_rate_minor: int | None, kind: str,
               area_centi: int | None) -> tuple[int | None, str | None]:
    """(the unit's amount in minor units, None) or (None, why not): `no_amount` - no amount for its kind; `no_area` - the unit has no
    area; `zero` - the area at the rate rounds to nothing; `too_high` - above one row's cap."""
    if split == "kind":
        amount = kind_amounts.get(kind)
        if amount is None:
            return None, "no_amount"
    elif split == "area":
        if not area_centi or not area_rate_minor:
            return None, "no_area"
        amount = area_amount(area_centi, area_rate_minor)
        if amount < 1:
            return None, "zero"
    else:
        amount = amount_minor
        if amount is None:
            return None, "no_amount"
    if amount > AMOUNT_MAX:
        return None, "too_high"
    return int(amount), None


def priced_units(conn: Any, building_id: str, rule: dict[str, Any], split: str, *, amount_minor: int | None, kind_amounts: dict[str, int],
                 area_rate_minor: int | None) -> list[dict[str, Any]]:
    """The live units of the audience now, from the roof down, each with `amount_minor` and `problem` (unit_price) and the area it is
    priced by (`area` only)."""
    out: list[dict[str, Any]] = []
    for u in pstore.audience_unit_rows(conn, building_id, rule, default_kinds_of(split, kind_amounts)):
        amount, problem = unit_price(split, amount_minor=amount_minor, kind_amounts=kind_amounts, area_rate_minor=area_rate_minor, kind=u["kind"],
                                     area_centi=u["area_centi"])
        out.append({**dict(u), "amount_minor": amount, "problem": problem, "priced_area": u["area_centi"] if split == "area" else None})
    return out


def charge_priced_units(conn: Any, charge: dict[str, Any]) -> list[dict[str, Any]]:
    """priced_units of a stored demand (its audience rule and way; a demand made before 0254 is `same`)."""
    split = charge.get("split") or "same"
    return priced_units(conn, charge["building_id"], json.loads(charge["audience_json"] or "{}"), split, amount_minor=int(charge["amount_minor"]),
                        kind_amounts=kind_amounts_of(charge), area_rate_minor=charge.get("area_rate_minor"))


# ---------------------------------------------------------------- periods

def open_period(conn: Any, charge: dict[str, Any], due: str, stamp: str, *, late: bool = False) -> int:
    """One row per unit of the demand's audience for the period of `due` (idempotent); the number of rows written. `late`: the period
    is opened after its due date (a back-filled month) - shown as late, never reminded. TENANTS-PAY-BY-SIZE-2730: each row owes the
    amount the demand's way gives its unit on this day; a unit it cannot price gets no row."""
    n = 0
    for u in charge_priced_units(conn, charge):
        if u["problem"] is not None:
            continue
        n += pstore.insert_period_row(conn, new_id(), charge["id"], u["id"], period_of(due), due, 1 if late else 0, stamp,
                                      amount_due_minor=u["amount_minor"], area_centi=u["priced_area"])
    return n


def missing_periods(conn: Any, on: str, charge_id: str | None = None) -> list[tuple[dict[str, Any], int, str]]:
    """The periods of open monthly demands that should be open on day `on` and are not: (demand, period index, due date) - at most
    `PERIODS_PER_PASS` per demand, none for a building whose payments tab is off, none past the calendar's end."""
    out: list[tuple[dict[str, Any], int, str]] = []
    horizon = (_date(on) + dt.timedelta(days=OPEN_AHEAD_DAYS)).isoformat()
    rows = pstore.open_monthly_charges(conn, charge_id)
    if not rows:
        return out
    doc = sd.read(conn)
    tab: dict[str, bool] = {}
    for row in rows:
        charge = dict(row)
        b = charge["building_id"]
        if b not in tab:
            tab[b] = payments_on(conn, b, doc)
        if not tab[b]:
            continue
        first = int(charge["opened_periods"])
        for k in range(first, first + PERIODS_PER_PASS):
            try:
                due = add_months(charge["due_date"], k)
            except ValueError:  # past the calendar's end (an old archive; a new demand is held to a year ahead)
                break
            if due > horizon:
                break
            out.append((charge, k, due))
    return out


def ensure_periods(conn: Any, on: str, charge_id: str | None = None) -> int:
    """Open the missing periods (write connection); the number of periods opened. Idempotent."""
    stamp = now_iso()
    opened = 0
    for charge, k, due in missing_periods(conn, on, charge_id):
        open_period(conn, charge, due, stamp, late=k > 0 and due < on)
        pstore.advance_opened_periods(conn, charge["id"], k)
        opened += 1
    return opened


# ---------------------------------------------------------------- the resident's rows and "I paid"

def _resident_units(conn: Any, cards: list[dict[str, Any]], doc: dict[str, Any]) -> dict[str, dict[str, Any]] | None:
    """{unit id: the session's card in it} over the buildings whose payments tab is on; None when no building is left."""
    on_buildings = {c["building_id"] for c in cards if payments_on(conn, c["building_id"], doc)}
    if not on_buildings:
        return None
    units: dict[str, dict[str, Any]] = {}
    for u in gate_card_units.units_of_cards(conn, cards):  # TENANTS-MULTI-UNIT: the home unit and every extra unit, once per unit
        if u["building_id"] in on_buildings and u["unit_id"] not in units:
            units[u["unit_id"]] = {**u["card"], "since_date": u["lives_from"], "since_added": u["added_at"]} if u["extra"] else u["card"]
    return units


def first_period(conn: Any, lives_from: str | None, arrived_at: str | None) -> str:
    """The first period a person sees in a unit: the month of the "lives from" date; without it, the site's month of the instant the
    card was created (or the extra unit was added) - TENANTS-PAY-NO-DATE-START-2730. '' only for a row with neither (none exists: both
    columns are NOT NULL or set at the write)."""
    return (lives_from or "")[:7] or local_date(conn, arrived_at)[:7]


def move_in_periods(conn: Any, units: dict[str, dict[str, Any]]) -> dict[str, str]:
    """{unit id: the first period the session's card there sees} by `first_period`: the card's own date (else its creation month) in
    its home unit; an extra unit's own date (else the month it was added), never the home unit's (TENANTS-MULTI-UNIT)."""
    ids = [c["id"] for c in units.values()]
    if not ids:
        return {}
    found = {r["id"]: first_period(conn, r["lives_from"], r["created_at"]) for r in pstore.cards_start(conn, ids)}
    return {unit_id: (first_period(conn, card["since_date"], card.get("since_added")) if "since_date" in card else found.get(card["id"], ""))
            for unit_id, card in units.items()}


def resident_rows(conn: Any, cards: list[dict[str, Any]], doc: dict[str, Any]) -> list[dict[str, Any]] | None:
    """The rows of the open demands of the session's apartments (buildings with the tab on), from each card's move-in month: every
    open row (unpaid / late / reported), the oldest first, then the newest settled rows (paid / exempt); None = no tab for them."""
    units = _resident_units(conn, cards, doc)
    if units is None:
        return None
    if not units:
        return []
    since = move_in_periods(conn, units)
    todo, done = pstore.resident_rows(conn, since, RESIDENT_OPEN_MAX, RESIDENT_ROWS_MAX)
    return add_names(conn, [dict(r) for r in todo] + [dict(r) for r in done])


def resident_view(row: dict[str, Any], on: str, cfg: dict[str, Any], mode: str) -> dict[str, Any]:
    """One row as the resident sees it: the apartment's state - never who reported, never the treasurer's means or reference."""
    shown = shown_state(row["state"], row["due_date"], on)
    return {"id": row["id"], "title": row["title"], "amount_minor": int(row["amount_minor"]), "currency": row["currency"], "due_date": row["due_date"],
            "period": row["period"], "state": shown, "notice": notice(shown, row["due_date"], on, cfg), "unit": row["unit_label"], "unit_name": row.get("unit_name"),
            "building": row["building_name"], "payee": row["payee"], "pay_link": row["pay_link"],
            "can_report": mode != "treasurer_only" and shown in ("unpaid", "late")}


def resident_order(views: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """What needs the resident first (unpaid / late, the nearest due date first), then the rest (the newest first)."""
    todo = sorted((v for v in views if v["state"] in ("unpaid", "late")), key=lambda v: (v["due_date"], v["title"]))
    rest = sorted((v for v in views if v["state"] not in ("unpaid", "late")), key=lambda v: v["due_date"], reverse=True)
    return todo + rest


def report_effect(mode: str, stored: str) -> str | None:
    """The new stored state after "I paid", or None when nothing changes (already reported, paid or exempt)."""
    if stored != "unpaid":
        return None
    return "paid" if mode == "report_enough" else "reported"


def clean_note(value: Any) -> str:
    """TENANTS-ANSWERS-B-2690 Q14: the resident's short note of "I paid" - plain text (controls and direction marks removed, one line),
    at most NOTE_MAX characters, refused when it looks like a card or an account number (the payments' own rule, `refused_text`).
    GateAnswer 422 otherwise."""
    if value is None:
        return ""
    if not isinstance(value, str):
        raise GateAnswer(422, "invalid", fields=["note"])
    try:
        out = clean_text(value, "note", max_len=NOTE_MAX)
    except FieldInvalid as exc:
        raise GateAnswer(422, "invalid", fields=["note"]) from exc
    if out and refused_text("report_note", out):
        raise GateAnswer(422, "invalid", fields=["note"])
    return out


def record_report(conn: Any, row: dict[str, Any], card: dict[str, Any], actor: activity.Actor, means: str | None, mode: str,
                  note: str = "") -> dict[str, Any]:
    """"I paid" for one row by one of the session's cards (write connection). Returns the row as it is now. The note (Q14) is stored on
    the report row only - the activity and audit rows never carry it."""
    new = report_effect(mode, row["state"])
    if new is None:
        return row
    stamp = now_iso()
    paid = new == "paid"
    if pstore.mark_reported(conn, row["id"], new, "report" if paid else None, means if paid else None, stamp) != 1:
        return row
    pstore.insert_report(conn, new_id(), row["id"], card["id"], means, stamp, note)
    activity.record(conn, action="payment.reported", actor=actor, card_id=card["id"], unit_id=row["unit_id"], building_id=row["building_id"],
                    detail={"charge": row["charge_id"], "period": row["period"], "to": new, **({"means": means} if means else {})})
    # the installation's audit log too (security review M3): with "a report is enough" this press marks the row paid
    audit(conn, actor=None, action="tenants.payments.report", decision="allowed", resource_type="tenant_charge", resource_id=row["charge_id"],
          details={"building": row["building_id"], "unit": row["unit_id"], "period": row["period"], "to": new, "card": card["id"],
                   "device": actor.ref, "actor_kind": "resident", **({"means": means} if means else {})})
    return {**row, "state": new, "paid_via": "report" if paid else None, "reported_at": stamp}


# ---------------------------------------------------------------- the gate routes

router = APIRouter()
router.gate_rules = {("POST", "/api/charges/{row_id}/report"): {"kind": "write", "body": "json", "max_body": 1024}}  # type: ignore[attr-defined]


def _json(status: int, obj: Any, headers: dict[str, str] | None = None) -> Response:
    return Response(json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode("utf-8"), status_code=status, media_type="application/json",
                    headers=headers)


def _body(request: Request, allowed: set[str]) -> dict[str, Any]:
    raw: bytes = request.scope["gate"].body
    try:
        obj = json.loads(raw.decode("utf-8")) if raw else {}
    except (UnicodeDecodeError, ValueError) as exc:
        raise GateAnswer(422, "invalid_body") from exc
    if not isinstance(obj, dict) or set(obj) - allowed or not _REQUEST_ID.match(str(obj.get("client_request_id") or "")):
        raise GateAnswer(422, "invalid_body")
    return obj


def _answer(conn: Any, who: Any, on: str) -> Response:
    doc = sd.read(conn)
    rows = resident_rows(conn, who.cards, doc)
    if rows is None:
        raise GateAnswer(404, "not_found")
    mode, cfg = paid_mark(conn, doc), remind_cfg(conn, doc)
    return _json(200, {"charges": resident_order([resident_view(r, on, cfg, mode) for r in rows]), "can_report": mode != "treasurer_only"})


@router.get("/api/charges")
def my_charges(request: Request) -> Response:
    """My apartments' rows of the open demands (the session decides whose); the newest periods open on the way when they are due."""
    fam = request.app.state.family
    with fam.db.connection(mode="read", label="tenants.gate.payments") as conn:
        who = resident(request, conn)
        on = today(conn)
        if not missing_periods(conn, on):
            return _answer(conn, who, on)
    with fam.db.connection(label="tenants.gate.payments.periods") as conn:
        ensure_periods(conn, on)
        return _answer(conn, who, on)


@router.post("/api/charges/{row_id}/report")
def report_paid(request: Request, row_id: str) -> Response:
    """"I paid" for one of my apartment's rows (once per client request id)."""
    fam = request.app.state.family
    obj = _body(request, {"client_request_id", "means", "note"})
    means = obj.get("means")
    if means is not None and means not in MEANS:
        raise GateAnswer(422, "invalid", fields=["means"])
    note = clean_note(obj.get("note"))
    with fam.db.connection(label="tenants.gate.payments.report") as conn:
        who = resident(request, conn)
        on = today(conn)
        doc = sd.read(conn)

        def do() -> tuple[int, dict[str, Any]]:
            units = _resident_units(conn, who.cards, doc) or {}
            row = pstore.open_row(conn, row_id)
            if row is None or row["unit_id"] not in units or row["period"] < move_in_periods(conn, units).get(row["unit_id"], ""):
                raise GateAnswer(404, "not_found")  # another apartment's row, or a period before the move-in: exactly like no row (T10)
            mode = paid_mark(conn, doc)
            if mode == "treasurer_only":
                raise GateAnswer(409, "report_off")
            now = record_report(conn, dict(row), units[row["unit_id"]], who.actor(), means, mode, note)
            return 200, {"charge": resident_view(now, on, remind_cfg(conn, doc), mode)}

        return write_once(request, f"payments.report:{row_id}", obj, conn, who, do)
