"""TENANTS-PAY-2690: payment tracking - the operator side (design docs/changes/CR-TENANTS-2690.md sections 5.5, 6, 7, 8.1, 13 "Payments").

* A demand (`tenant_charges`) of ONE building: a title, an amount as an INTEGER of minor units and a currency, a due date (the site's
  calendar day), once or monthly, an audience (services/tenants/gate_payments.clean_audience), the payee text the committee wrote and an
  optional payment-link text (shown as text only in phase 1A). Creating it opens its first period: one row per unit of the audience.
* A row (`tenant_charge_units`) moves by the treasurer's marks: `paid` needs a means (a closed word) and a reference (a short text, never
  something that looks like a card number); `exempt`; back to `unpaid` (a report that turned out wrong, a mistake). "late" is derived.
* No card number, bank account or standing order is stored: there is no field for one, and a text that looks like a card number is
  refused in every text field (`refused_text`, security review 2026-12-15): the separators of the digits are dropped, every window of
  13-19 digits with a card's first digits and a valid checksum counts, in the title and the reference over every digit of the text, in
  the payee across everything but a word (the committee's phone and account stay writable), in the link across everything but a letter.
  An IBAN (country, check digits, the country's length, mod-97) is refused in the title and the reference; in the payee and the link it
  is the committee's own account (owner decision) and allowed. A best-effort net: a number split over two fields, or written in words,
  cannot be caught - the real control is that no field exists and the form's line.
* A demand that nobody paid, reported or was exempted from can be deleted (a mistake); otherwise it can only be closed - its rows are
  the records.
* Every write is an activity row (services/tenants/activity.record: `charge.created`, `charge.closed`, `charge.deleted`,
  `payment.approved`, `payment.exempt`, `payment.reset`; the resident's `payment.reported` is written by gate_payments) - content-free:
  ids, closed words, periods; never the reference text. The router writes the audit rows.
* The resident-file part `payments` (CORE's registry): the rows of the card's apartment from the card's move-in month, shown to those
  who see the building's payments (`Viewer.sees_payments`: the permission, then the committee setting); whether this card reported a
  row only to a holder of `tenants.payments.manage` (the same as the payments screen).
* Reminders: `due_reminders(conn, day)` lists the unpaid rows whose reminder is due that day with the live cards of each unit - the
  interface a delivery channel (row MSG) calls; this row sends nothing. A period opened after its due date gets none.
Who may do what is decided by routers/tenants_payments.py (the building of the demand, `Viewer`)."""
from __future__ import annotations

import json
import re
import sqlite3
import unicodedata
from typing import Any
from urllib.parse import urlsplit

from ...db import new_id, now_iso
from ...i18n import Msg, register, t
from . import activity, card_units, registry
from . import gate_payments as gp
from . import settings_doc as sd
from .model import FieldInvalid, clean_text

MANAGE = "tenants.payments.manage"
TITLE_MAX = 80
PAYEE_MAX = 120
LINK_MAX = 200
REFERENCE_MAX = 40
AMOUNT_MAX = 100_000_000
ACTIONS: tuple[str, ...] = ("paid", "exempt", "unpaid")
_DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
_PERIOD = re.compile(r"^\d{4}-\d{2}$")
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
                                            "pay_link": ("separators", False)}
_ASCII_DIGITS = frozenset("0123456789")
_ASCII_ALNUM = frozenset("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ")
_HOST = re.compile(r"^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$")

TEXTS: dict[str, tuple[str, str]] = {
    "charge_moved": ("הדרישה השתנתה בינתיים. יש לרענן ולנסות שוב.", "The demand changed in the meantime. Refresh and try again."),
    "charge_closed": ("הדרישה כבר סגורה.", "The demand is already closed."),
    "means_reference": ("אישור תשלום צריך אמצעי תשלום ואסמכתה.", "Approving a payment needs a means of payment and a reference."),
    "card_like": ("אין לרשום מספר כרטיס אשראי או חשבון בנק.", "Do not write a card number or a bank account."),
    "charge_has_payments": ("לדרישה יש כבר תשלום, פטור או דיווח, ולכן אפשר רק לסגור אותה.",
                            "The demand already has a payment, an exemption or a report, so it can only be closed."),
}
register("tenants_payments", TEXTS)


def text(name: str) -> Msg:
    return t(f"tenants_payments.{name}")


class PaymentsError(Exception):
    """A refusal: status (404 / 409 / 422), a code and details for the answer."""

    def __init__(self, status: int, code: str, **details: Any) -> None:
        super().__init__(code)
        self.status, self.code, self.details = status, code, details


# ---------------------------------------------------------------- field rules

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


def _free_text(value: Any, field: str, max_len: int, *, required: bool = False) -> str:
    out = clean_text(value if value is not None else "", field, max_len=max_len, required=required)
    if refused_text(field, out):
        raise FieldInvalid(field, "card_like")
    return out


def _link_field(value: Any) -> str:
    """The payment link: empty, or one https address of a named host (it is shown to residents, who copy it into a browser): ASCII
    only (a foreign-script host in its punycode form), no spaces, quotes or backslash, no user-info before the host (a look-alike such
    as https://bank.example@other.example), a host name with a dot, an optional port."""
    out = _free_text(value, "pay_link", LINK_MAX)
    if not out:
        return out
    if not out.startswith("https://") or not out.isascii() or re.search(r"[\s<>\"'`\\]", out):
        raise FieldInvalid("pay_link", "https_link")
    try:
        parts = urlsplit(out)
        port = parts.port
    except ValueError as exc:
        raise FieldInvalid("pay_link", "https_link") from exc
    host = parts.hostname or ""
    if parts.scheme != "https" or "@" in parts.netloc or not _HOST.match(host) or parts.netloc.lower() not in (host, f"{host}:{port}"):
        raise FieldInvalid("pay_link", "https_link")
    return out


def _date_field(value: Any, field: str) -> str:
    if not isinstance(value, str) or not _DATE.match(value):
        raise FieldInvalid(field, "date")
    try:
        gp._date(value)
    except ValueError as exc:
        raise FieldInvalid(field, "date") from exc
    return value


def due_window(recurrence: str, on: str) -> tuple[str, str]:
    """The due dates a new demand may have on day `on`: a monthly demand from one month back (it opens its periods from its first due
    date: a typo such as 2016 would open years of late periods and a burst of reminders) to one year ahead; a one-off demand a year
    either way."""
    back = 1 if recurrence == "monthly" else 12
    return gp.add_months(on, -back), gp.add_months(on, 12)


def clean_charge(conn: sqlite3.Connection, building_id: str, fields: dict[str, Any], on: str) -> dict[str, Any]:
    amount = fields.get("amount_minor")
    if isinstance(amount, bool) or not isinstance(amount, int) or not 1 <= amount <= AMOUNT_MAX:
        raise FieldInvalid("amount_minor", "integer_minor_units")
    currency = fields.get("currency", "ILS")
    if currency not in gp.CURRENCIES:
        raise FieldInvalid("currency", "choice")
    recurrence = fields.get("recurrence", "once")
    if recurrence not in gp.RECURRENCES:
        raise FieldInvalid("recurrence", "choice")
    due = _date_field(fields.get("due_date"), "due_date")
    low, high = due_window(recurrence, on)
    if not low <= due <= high:
        raise FieldInvalid("due_date", "date_window")
    return {"title": _free_text(fields.get("title"), "title", TITLE_MAX, required=True), "amount_minor": amount, "currency": currency,
            "due_date": due, "recurrence": recurrence,
            "payee": _free_text(fields.get("payee"), "payee", PAYEE_MAX), "pay_link": _link_field(fields.get("pay_link")),
            "audience": gp.clean_audience(conn, building_id, fields.get("audience"))}


# ---------------------------------------------------------------- reads

_CHARGE_SQL = ("SELECT c.*, b.name AS building_name FROM tenant_charges c JOIN buildings b ON b.id = c.building_id "
               "JOIN sites s ON s.id = b.site_id WHERE b.deleted_at IS NULL AND s.deleted_at IS NULL")


def get_charge(conn: sqlite3.Connection, charge_id: str) -> dict[str, Any] | None:
    row = conn.execute(f"{_CHARGE_SQL} AND c.id = ?", (charge_id,)).fetchone()
    return dict(row) if row else None


def periods(conn: sqlite3.Connection, charge_id: str) -> list[str]:
    """The periods that have rows, the newest first."""
    return [r[0] for r in conn.execute("SELECT DISTINCT period FROM tenant_charge_units WHERE charge_id = ? ORDER BY period DESC", (charge_id,))]


def latest_period(conn: sqlite3.Connection, charge: dict[str, Any]) -> str:
    found = periods(conn, charge["id"])
    return found[0] if found else gp.period_of(charge["due_date"])


_UNIT_ROW_SQL = ("SELECT cu.*, u.label AS unit_label, u.kind AS unit_kind, f.id AS floor_id, f.name AS floor_name, f.level AS floor_level "
                 "FROM tenant_charge_units cu JOIN tenant_units u ON u.id = cu.unit_id JOIN floors f ON f.id = u.floor_id")
_ORDER = " ORDER BY f.level DESC, f.sort_order, u.sort_order, u.label, cu.id"


def unit_rows(conn: sqlite3.Connection, charge_id: str, period: str) -> list[dict[str, Any]]:
    """The rows of one period, in the screen's order (from the roof down, then the unit's order)."""
    return [dict(r) for r in conn.execute(f"{_UNIT_ROW_SQL} WHERE cu.charge_id = ? AND cu.period = ?{_ORDER}", (charge_id, period))]


def counts(rows: list[dict[str, Any]], amount_minor: int, on: str) -> dict[str, int]:
    out = {s: 0 for s in gp.SHOWN_STATES}
    for r in rows:
        out[gp.shown_state(r["state"], r["due_date"], on)] += 1
    out["total"] = len(rows)
    out["expected_minor"] = (len(rows) - out["exempt"]) * int(amount_minor)
    out["collected_minor"] = out["paid"] * int(amount_minor)
    return out


def reporters(conn: sqlite3.Connection, row_ids: list[str]) -> dict[str, list[dict[str, Any]]]:
    """Who reported each row (for the management only - never served to the gate): [{card_id, name, at}]."""
    out: dict[str, list[dict[str, Any]]] = {}
    for i in range(0, len(row_ids), 400):
        chunk = row_ids[i:i + 400]
        marks = ",".join("?" * len(chunk))
        for r in conn.execute(f"SELECT p.charge_unit_id, p.card_id, c.name, c.purged_at, p.reported_at FROM tenant_payment_reports p "
                              f"JOIN tenant_cards c ON c.id = p.card_id WHERE p.charge_unit_id IN ({marks}) ORDER BY p.reported_at", chunk):
            out.setdefault(r["charge_unit_id"], []).append({"card_id": r["card_id"], "name": "" if r["purged_at"] else r["name"], "at": r["reported_at"]})
    return out


def list_charges(conn: sqlite3.Connection, building_ids: list[str], state: str, on: str, offset: int, limit: int) -> tuple[int, list[dict[str, Any]]]:
    if not building_ids:
        return 0, []
    marks = ",".join("?" * len(building_ids))
    where = f" AND c.building_id IN ({marks})" + ("" if state == "all" else " AND c.state = ?")
    args: tuple[Any, ...] = (*building_ids, *(() if state == "all" else (state,)))
    total = conn.execute(f"SELECT COUNT(*) FROM ({_CHARGE_SQL}{where})", args).fetchone()[0]
    rows = [dict(r) for r in conn.execute(f"{_CHARGE_SQL}{where} ORDER BY c.state, c.due_date DESC, c.created_at DESC, c.id LIMIT ? OFFSET ?",
                                          (*args, limit, offset))]
    return int(total), rows


def picture(conn: sqlite3.Connection, building_id: str, rows: list[dict[str, Any]], on: str) -> list[dict[str, Any]]:
    """The building picture of one period: every live floor from the roof down, every live unit with its row's state (`none` = not in
    the demand's audience)."""
    by_unit = {r["unit_id"]: r for r in rows}
    floors = conn.execute("SELECT id, name, level FROM floors WHERE building_id = ? AND deleted_at IS NULL ORDER BY level DESC, sort_order, name",
                          (building_id,)).fetchall()
    units = conn.execute("SELECT u.id, u.label, u.kind, u.floor_id FROM tenant_units u JOIN floors f ON f.id = u.floor_id WHERE f.building_id = ? "
                         "AND u.deleted_at IS NULL AND f.deleted_at IS NULL ORDER BY u.sort_order, u.label", (building_id,)).fetchall()
    per_floor: dict[str, list[dict[str, Any]]] = {}
    for u in units:
        r = by_unit.get(u["id"])
        per_floor.setdefault(u["floor_id"], []).append({"id": u["id"], "label": u["label"], "kind": u["kind"], "row_id": r["id"] if r else None,
                                                        "state": gp.shown_state(r["state"], r["due_date"], on) if r else "none"})
    return [{"id": f["id"], "name": f["name"], "level": int(f["level"] or 0), "units": per_floor.get(f["id"], [])} for f in floors]


# ---------------------------------------------------------------- writes

def create_charge(conn: sqlite3.Connection, building_id: str, fields: dict[str, Any], actor: activity.Actor, on: str) -> dict[str, Any]:
    f = clean_charge(conn, building_id, fields, on)
    cid, stamp = new_id(), now_iso()
    conn.execute("INSERT INTO tenant_charges(id, building_id, title, amount_minor, currency, due_date, recurrence, audience_json, payee, pay_link, "
                 "created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                 (cid, building_id, f["title"], f["amount_minor"], f["currency"], f["due_date"], f["recurrence"],
                  json.dumps(f["audience"], ensure_ascii=False, separators=(",", ":"), sort_keys=True), f["payee"], f["pay_link"], actor.ref, stamp, stamp))
    charge = get_charge(conn, cid)
    assert charge is not None
    n = gp.open_period(conn, charge, f["due_date"], stamp)
    gp.ensure_periods(conn, on, cid)
    activity.record(conn, action="charge.created", actor=actor, building_id=building_id,
                    detail={"charge": cid, "recurrence": f["recurrence"], "units": n})
    return get_charge(conn, cid) or charge


def mark(conn: sqlite3.Connection, charge: dict[str, Any], unit_id: str, period: str, action: str, *, revision: int, means: str | None,
         reference: str | None, actor: activity.Actor, on: str) -> dict[str, Any]:
    """The treasurer's mark of one row. 404: no such row; 409: a stale revision; 422: a paid mark without a means and a reference."""
    if action not in ACTIONS or not isinstance(period, str) or not _PERIOD.match(period):
        raise PaymentsError(422, "invalid", fields=["action" if action not in ACTIONS else "period"])
    row = conn.execute(f"{_UNIT_ROW_SQL} WHERE cu.charge_id = ? AND cu.unit_id = ? AND cu.period = ?", (charge["id"], unit_id, period)).fetchone()
    if row is None:
        raise PaymentsError(404, "not_found")
    row = dict(row)
    if row["revision"] != revision:
        raise PaymentsError(409, "tenants_charge_moved")
    stamp = now_iso()
    before = gp.shown_state(row["state"], row["due_date"], on)
    detail: dict[str, Any] = {"charge": charge["id"], "period": period, "from": before}
    if action == "paid":
        missing = [k for k, v in (("means", means), ("reference", reference)) if not v]
        if missing:
            raise PaymentsError(422, "tenants_means_reference", fields=missing)
        if means not in gp.MEANS:
            raise FieldInvalid("means", "choice")
        ref = _free_text(reference, "reference", REFERENCE_MAX, required=True)
        conn.execute("UPDATE tenant_charge_units SET state = 'paid', paid_via = 'approval', means = ?, reference = ?, decided_by = ?, decided_at = ?, "
                     "updated_at = ?, revision = revision + 1 WHERE id = ?", (means, ref, actor.ref, stamp, stamp, row["id"]))
        name = "payment.approved"
        detail["means"] = means
    elif action == "exempt":
        conn.execute("UPDATE tenant_charge_units SET state = 'exempt', paid_via = NULL, means = NULL, reference = '', decided_by = ?, decided_at = ?, "
                     "updated_at = ?, revision = revision + 1 WHERE id = ?", (actor.ref, stamp, stamp, row["id"]))
        name = "payment.exempt"
    else:
        conn.execute("UPDATE tenant_charge_units SET state = 'unpaid', paid_via = NULL, means = NULL, reference = '', reported_at = NULL, "
                     "decided_by = ?, decided_at = ?, updated_at = ?, revision = revision + 1 WHERE id = ?", (actor.ref, stamp, stamp, row["id"]))
        name = "payment.reset"
    activity.record(conn, action=name, actor=actor, unit_id=unit_id, building_id=charge["building_id"], detail=detail)
    return dict(conn.execute(f"{_UNIT_ROW_SQL} WHERE cu.id = ?", (row["id"],)).fetchone())


def deletable(conn: sqlite3.Connection, charge_id: str) -> bool:
    """No row of the demand was paid, reported or exempted, and no resident ever reported one (a report sent back stays a record)."""
    return conn.execute("SELECT NOT EXISTS (SELECT 1 FROM tenant_charge_units WHERE charge_id = ? AND state != 'unpaid') AND NOT EXISTS "
                        "(SELECT 1 FROM tenant_payment_reports p JOIN tenant_charge_units cu ON cu.id = p.charge_unit_id WHERE cu.charge_id = ?)",
                        (charge_id, charge_id)).fetchone()[0] == 1


def delete_charge(conn: sqlite3.Connection, charge: dict[str, Any], revision: int, actor: activity.Actor) -> int:
    """Delete a demand made by mistake: only while `deletable` (409 otherwise) and at the given revision (409); the number of rows."""
    if charge["revision"] != revision:
        raise PaymentsError(409, "tenants_charge_moved")
    if not deletable(conn, charge["id"]):
        raise PaymentsError(409, "tenants_charge_has_payments")
    n = conn.execute("DELETE FROM tenant_charge_units WHERE charge_id = ?", (charge["id"],)).rowcount
    conn.execute("DELETE FROM tenant_charges WHERE id = ?", (charge["id"],))
    activity.record(conn, action="charge.deleted", actor=actor, building_id=charge["building_id"], detail={"charge": charge["id"], "units": n})
    return n


def close_charge(conn: sqlite3.Connection, charge: dict[str, Any], revision: int, actor: activity.Actor) -> dict[str, Any]:
    if charge["state"] == "closed":
        raise PaymentsError(409, "tenants_charge_closed")
    if charge["revision"] != revision:
        raise PaymentsError(409, "tenants_charge_moved")
    stamp = now_iso()
    conn.execute("UPDATE tenant_charges SET state = 'closed', closed_at = ?, closed_by = ?, updated_at = ?, revision = revision + 1 WHERE id = ?",
                 (stamp, actor.ref, stamp, charge["id"]))
    activity.record(conn, action="charge.closed", actor=actor, building_id=charge["building_id"], detail={"charge": charge["id"]})
    return get_charge(conn, charge["id"]) or charge


# ---------------------------------------------------------------- the export (the same rows and words as the screen)

STATE_WORDS: dict[str, dict[str, str]] = {
    "he": {"unpaid": "לא שולם", "late": "באיחור", "reported": "דווח", "paid": "שולם", "exempt": "פטור"},
    "en": {"unpaid": "Unpaid", "late": "Late", "reported": "Reported", "paid": "Paid", "exempt": "Exempt"},
}
MEANS_WORDS: dict[str, dict[str, str]] = {
    "he": {"cash": "מזומן", "cheque": "צ'ק", "transfer": "העברה בנקאית", "app": "אפליקציית תשלום", "other": "אחר"},
    "en": {"cash": "Cash", "cheque": "Cheque", "transfer": "Bank transfer", "app": "Payment app", "other": "Other"},
}
EXPORT_HEADER: dict[str, list[str]] = {
    "he": ["בניין", "קומה", "יחידה", "מצב", "סכום", "מטבע", "אמצעי", "אסמכתה", "תאריך החלטה"],
    "en": ["building", "floor", "unit", "state", "amount", "currency", "means", "reference", "decided"],
}


def money(amount_minor: int) -> str:
    """250.00 from 25000 (two decimals: every supported currency has them)."""
    return f"{int(amount_minor) // 100}.{int(amount_minor) % 100:02d}"


def export_table(conn: sqlite3.Connection, charge: dict[str, Any], rows: list[dict[str, Any]], on: str, lang: str) -> list[list[Any]]:
    """The header and one line per row, in the screen's order and with the screen's words."""
    lang = lang if lang in EXPORT_HEADER else "he"
    out: list[list[Any]] = [list(EXPORT_HEADER[lang])]
    for r in rows:
        out.append([charge["building_name"], r["floor_name"], r["unit_label"], STATE_WORDS[lang][gp.shown_state(r["state"], r["due_date"], on)],
                    money(charge["amount_minor"]), charge["currency"], MEANS_WORDS[lang].get(r["means"] or "", ""), r["reference"] or "",
                    gp.local_date(conn, r["decided_at"]) if r["state"] in ("paid", "exempt") else ""])
    return out


# ---------------------------------------------------------------- reminders (the interface for a delivery channel, row MSG)

def due_reminders(conn: sqlite3.Connection, on: str) -> list[dict[str, Any]]:
    """The unpaid rows of open demands whose reminder is due on day `on` (per the settings), in buildings with the tab on, each with
    the live cards of its unit: [{row_id, charge_id, building_id, unit_id, period, due_date, kind, card_ids}]. Sends nothing."""
    doc = sd.read(conn)
    cfg = gp.remind_cfg(conn, doc)
    out: list[dict[str, Any]] = []
    rows = conn.execute("SELECT cu.id, cu.charge_id, cu.unit_id, cu.period, cu.due_date, c.building_id FROM tenant_charge_units cu "
                        "JOIN tenant_charges c ON c.id = cu.charge_id WHERE c.state = 'open' AND cu.state = 'unpaid' AND cu.opened_late = 0 "
                        "ORDER BY cu.due_date, cu.id").fetchall()
    for r in rows:
        if not gp.payments_on(conn, r["building_id"], doc):
            continue
        kind = gp.reminder_kind(on, r["due_date"], cfg)
        if kind is None:
            continue
        cards = [c[0] for c in conn.execute("SELECT id FROM tenant_cards WHERE unit_id = ? AND removed_at IS NULL ORDER BY created_at, id", (r["unit_id"],))]
        cards += [c["id"] for c in card_units.linked_cards(conn, r["unit_id"]) if c["id"] not in cards]  # TENANTS-MULTI-UNIT
        out.append({"row_id": r["id"], "charge_id": r["charge_id"], "building_id": r["building_id"], "unit_id": r["unit_id"], "period": r["period"],
                    "due_date": r["due_date"], "kind": kind, "card_ids": cards})
    return out


# ---------------------------------------------------------------- the resident-file part (CORE's registry, read by row FILE)

def _file_card(conn: sqlite3.Connection, card_id: str) -> dict[str, Any] | None:
    row = conn.execute("SELECT c.id, c.unit_id, c.lives_from, f.building_id FROM tenant_cards c JOIN tenant_units u ON u.id = c.unit_id "
                       "JOIN floors f ON f.id = u.floor_id WHERE c.id = ?", (card_id,)).fetchone()
    if row is None:
        return None
    # the card's rows start at its move-in month (owner decision); TENANTS-MULTI-UNIT: every extra unit from its own date
    units = [(row["unit_id"], (row["lives_from"] or "")[:7])]
    units += [(u["unit_id"], (u["lives_from"] or "")[:7]) for u in card_units.extra_units(conn, [card_id]).get(card_id, [])]
    return {**dict(row), "since": units[0][1], "units": units}


def _file_where(card: dict[str, Any]) -> tuple[str, tuple[Any, ...]]:
    """`(cu.unit_id = ? AND cu.period >= ?) OR ...` over every unit of the card (TENANTS-MULTI-UNIT)."""
    return " OR ".join("(cu.unit_id = ? AND cu.period >= ?)" for _ in card["units"]), tuple(x for pair in card["units"] for x in pair)


def _file_visible(conn: sqlite3.Connection, viewer: Any, card_id: str) -> dict[str, Any] | None:
    card = _file_card(conn, card_id)
    if card is None or not gp.payments_on(conn, card["building_id"], viewer.doc) or not viewer.sees_payments(card["building_id"]):
        return None
    return card


def _file_count(conn: sqlite3.Connection, viewer: Any, card_id: str) -> int:
    card = _file_visible(conn, viewer, card_id)
    if card is None:
        return 0
    where, args = _file_where(card)
    return int(conn.execute(f"SELECT COUNT(*) FROM tenant_charge_units cu WHERE {where}", args).fetchone()[0])


def _file_page(conn: sqlite3.Connection, viewer: Any, card_id: str, cursor: str | None, size: int) -> tuple[list[dict[str, Any]], str | None]:
    card = _file_visible(conn, viewer, card_id)
    if card is None:
        return [], None
    offset = int(cursor) if cursor and cursor.isdigit() else 0
    size = max(1, min(int(size), 100))
    on = gp.today(conn)
    manager = bool(viewer.holds(MANAGE, card["building_id"]))  # who reported: the same rule as the payments screen (security review M2)
    rows = conn.execute("SELECT cu.id, cu.charge_id, cu.period, cu.due_date, cu.state, cu.means, c.title, c.amount_minor, c.currency, "
                        "EXISTS (SELECT 1 FROM tenant_payment_reports p WHERE p.charge_unit_id = cu.id AND p.card_id = ?) AS by_card "
                        f"FROM tenant_charge_units cu JOIN tenant_charges c ON c.id = cu.charge_id WHERE ({_file_where(card)[0]}) "
                        "ORDER BY cu.due_date DESC, cu.id LIMIT ? OFFSET ?", (card_id, *_file_where(card)[1], size + 1, offset)).fetchall()
    out: list[dict[str, Any]] = []
    for r in rows[:size]:
        item = {"row_id": r["id"], "charge_id": r["charge_id"], "title": r["title"], "period": r["period"], "due_date": r["due_date"],
                "state": gp.shown_state(r["state"], r["due_date"], on), "amount_minor": int(r["amount_minor"]), "currency": r["currency"],
                "means": r["means"]}
        if manager:
            item["reported_by_card"] = bool(r["by_card"])
        out.append(item)
    return out, (str(offset + size) if len(rows) > size else None)


FILE_PART = registry.FilePart("payments", _file_count, _file_page)
registry.register_file_part(FILE_PART)
