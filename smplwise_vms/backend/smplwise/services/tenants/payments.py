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
* The resident-file part `payments` (CORE's registry): the rows of the card's apartment from the card's move-in month (the tab's own
  rule, gate_payments.first_period), shown to those
  who see the building's payments (`Viewer.sees_payments`: the permission, then the committee setting); whether this card reported a
  row only to a holder of `tenants.payments.manage` (the same as the payments screen).
* Reminders: `due_reminders(conn, day)` lists the unpaid rows whose reminder is due that day with the live cards of each unit whose
  first period there is not after the row's (the tab's own rule) - the interface a delivery channel (row MSG) calls; this row sends
  nothing. A period opened after its due date gets none.
* TENANTS-PAY-BY-SIZE-2730: a demand sets each unit's amount one of three ways (`split`): the same amount for every unit, an amount per
  unit kind (`kind_amounts`), or a rate per square metre with the unit's area rounded to a whole currency unit (`area_rate_minor`); each
  row owes its own amount (`amount_due_minor`, services/tenants/gate_payments.unit_price). `preview` gives every unit of the audience
  with its amount (or why it has none) and writes nothing; `create_charge` refuses a demand while any unit of it cannot be priced
  (`tenants_split_units`). The counts, the export and the resident file sum and show each row's own amount.
Who may do what is decided by routers/tenants_payments.py (the building of the demand, `Viewer`)."""
from __future__ import annotations

import hashlib
import json
import re
import sqlite3
from typing import Any

from ...db import new_id, now_iso
from ...i18n import Msg, register, t
from . import activity, card_units, registry
from . import gate_payments as gp
# the card / account rule lives with the gate's shared rules (a gate module may not import this file); re-exported here for the
# operator side and its tests (TENANTS-ANSWERS-B-2690: the resident's "I paid" note is checked by the same rule on the gate)
from .gate_payments import (FIELD_RULES, IBAN_LENGTHS, iban_spans, looks_like_card, looks_like_card_or_account,  # noqa: F401
                            looks_like_iban, refused_text)
from . import settings_doc as sd
from .gate_unit_names import face, names, pick, unit_names
from .model import UNIT_KINDS, FieldInvalid, clean_text, https_link

MANAGE = "tenants.payments.manage"
TITLE_MAX = 80
PAYEE_MAX = 120
LINK_MAX = 200
REFERENCE_MAX = 40
AMOUNT_MAX = 100_000_000
ACTIONS: tuple[str, ...] = ("paid", "exempt", "unpaid")
_DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
_PERIOD = re.compile(r"^\d{4}-\d{2}$")

TEXTS: dict[str, tuple[str, str]] = {
    "charge_moved": ("הדרישה השתנתה בינתיים. יש לרענן ולנסות שוב.", "The demand changed in the meantime. Refresh and try again."),
    "charge_already_opened": ("הדרישה כבר נפתחה בניסיון הקודם, עם הפרטים שנשלחו אז. היא נמצאת ברשימה. לדרישה נוספת יש לפתוח טופס חדש.",
                              "The demand was already opened by the previous try, with the details sent then. It is in the list. For another demand, open a new form."),
    "charge_same_now": ("בינתיים נפתחה בבניין דרישה עם אותה כותרת ואותו סכום. יש לראות אותה בתצוגה המקדימה לפני שפותחים עוד אחת.",
                        "Meanwhile a demand with the same title and amount was opened in this building. See it in the preview before you open another."),
    "charge_closed": ("הדרישה כבר סגורה.", "The demand is already closed."),
    "means_reference": ("אישור תשלום צריך אמצעי תשלום ואסמכתה.", "Approving a payment needs a means of payment and a reference."),
    "card_like": ("אין לרשום מספר כרטיס אשראי או חשבון בנק.", "Do not write a card number or a bank account."),
    "charge_has_payments": ("לדרישה יש כבר תשלום, פטור או דיווח, ולכן אפשר רק לסגור אותה.",
                            "The demand already has a payment, an exemption or a report, so it can only be closed."),
    "split_units": ("יש יחידות שאי אפשר לחשב להן סכום: בלי סכום לסוג שלהן, בלי שטח, או בסכום אפס אחרי העיגול. אפשר לראות אותן בתצוגה המקדימה.",
                    "Some units cannot be priced: no amount for their kind, no area, or zero after rounding. The preview shows them."),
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

def _free_text(value: Any, field: str, max_len: int, *, required: bool = False) -> str:
    out = clean_text(value if value is not None else "", field, max_len=max_len, required=required)
    if refused_text(field, out):
        raise FieldInvalid(field, "card_like")
    return out


def _link_field(value: Any) -> str:
    """The payment link: empty, or one https address of a named host (it is shown to residents, who copy it into a browser): model.https_link."""
    out = _free_text(value, "pay_link", LINK_MAX)
    if not out:
        return out
    if not https_link(out):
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


def _minor(value: Any, field: str) -> int:
    if isinstance(value, bool) or not isinstance(value, int) or not 1 <= value <= AMOUNT_MAX:
        raise FieldInvalid(field, "integer_minor_units")
    return value


def clean_split(fields: dict[str, Any]) -> dict[str, Any]:
    """TENANTS-PAY-BY-SIZE-2730: the demand's way and its fields - `same`: `amount_minor`; `kind`: `kind_amounts` ({unit kind: minor
    units}, at least one); `area`: `area_rate_minor` (minor units per square metre). A field of another way is refused (`not_in_split`):
    an amount that would not be used is never silently dropped."""
    split = fields.get("split") or "same"
    if split not in gp.SPLITS:
        raise FieldInvalid("split", "choice")
    amount, kinds, rate = fields.get("amount_minor"), fields.get("kind_amounts"), fields.get("area_rate_minor")
    for name, value, way in (("amount_minor", amount, "same"), ("kind_amounts", kinds or None, "kind"), ("area_rate_minor", rate, "area")):
        if value is not None and split != way:
            raise FieldInvalid(name, "not_in_split")
    out: dict[str, Any] = {"split": split, "amount_minor": None, "kind_amounts": {}, "area_rate_minor": None}
    if split == "same":
        out["amount_minor"] = _minor(amount, "amount_minor")
    elif split == "kind":
        if not isinstance(kinds, dict) or not kinds:
            raise FieldInvalid("kind_amounts", "required")
        if set(kinds) - set(UNIT_KINDS):
            raise FieldInvalid("kind_amounts", "choice")
        out["kind_amounts"] = {k: _minor(kinds[k], "kind_amounts") for k in UNIT_KINDS if k in kinds}
    else:
        out["area_rate_minor"] = _minor(rate, "area_rate_minor")
    return out


def clean_charge(conn: sqlite3.Connection, building_id: str, fields: dict[str, Any], on: str) -> dict[str, Any]:
    way = clean_split(fields)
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
    return {"title": _free_text(fields.get("title"), "title", TITLE_MAX, required=True), **way, "currency": currency,
            "due_date": due, "recurrence": recurrence,
            "payee": _free_text(fields.get("payee"), "payee", PAYEE_MAX), "pay_link": _link_field(fields.get("pay_link")),
            "audience": gp.clean_audience(conn, building_id, fields.get("audience"), gp.default_kinds_of(way["split"], way["kind_amounts"]))}


def _priced(conn: sqlite3.Connection, building_id: str, f: dict[str, Any]) -> list[dict[str, Any]]:
    return gp.priced_units(conn, building_id, f["audience"], f["split"], amount_minor=f["amount_minor"], kind_amounts=f["kind_amounts"],
                           area_rate_minor=f["area_rate_minor"])


def preview(conn: sqlite3.Connection, building_id: str, fields: dict[str, Any], on: str, request_id: str | None = None) -> dict[str, Any]:
    """TENANTS-PAY-BY-SIZE-2730: what a new demand would open, before it is sent - every unit of its audience in the screen's order
    with its amount (or why it has none), how many units it charges and the total. The same checks as `create_charge`; writes nothing."""
    f = clean_charge(conn, building_id, fields, on)
    units, namer = _priced(conn, building_id, f), names(conn)
    priced = [u for u in units if u["problem"] is None]
    return {"split": f["split"], "currency": f["currency"], "count": len(priced), "total_minor": sum(u["amount_minor"] for u in priced),
            "problems": len(units) - len(priced), "same": same_charges(conn, building_id, f, priced, request_id),
            "units": [{"unit_id": u["id"], "unit_label": u["label"], "unit_kind": u["kind"], "unit_type": namer.type_of(u), "unit_name": namer.of(u), "floor_id": u["floor_id"], "floor_name": u["floor_name"],
                       "area_centi": u["area_centi"], "amount_minor": u["amount_minor"], "problem": u["problem"]} for u in units]}


SAME_MAX = 5  # the same demands that are said, the newest
SPLIT_UNITS_MAX = 50  # the units a refusal names (the preview names them all)


def row_amount(row: dict[str, Any], charge_amount: int) -> int:
    """What a row owes: its own amount, or - a row made before migration 0254 - its demand's amount."""
    own = row.get("amount_due_minor")
    return int(own) if own is not None else int(charge_amount)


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


_UNIT_ROW_SQL = ("SELECT cu.*, u.label AS unit_label, u.kind AS unit_kind, u.type_key, f.id AS floor_id, f.name AS floor_name, f.level AS floor_level "
                 "FROM tenant_charge_units cu JOIN tenant_units u ON u.id = cu.unit_id JOIN floors f ON f.id = u.floor_id")
_ORDER = " ORDER BY f.level DESC, f.sort_order, u.sort_order, u.label, cu.id"


def unit_rows(conn: sqlite3.Connection, charge_id: str, period: str) -> list[dict[str, Any]]:
    """The rows of one period, in the screen's order (from the roof down, then the unit's order)."""
    return [dict(r) for r in conn.execute(f"{_UNIT_ROW_SQL} WHERE cu.charge_id = ? AND cu.period = ?{_ORDER}", (charge_id, period))]


def with_names(conn: sqlite3.Connection, rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """UNIT-TYPES-2780: `unit_type` and `unit_name` on rows of `unit_rows` that are shown or exported (the counts need neither)."""
    namer = names(conn)
    for r in rows:
        unit = {"label": r["unit_label"], "kind": r["unit_kind"], "type_key": r["type_key"]}
        r["unit_type"], r["unit_name"] = namer.type_of(unit), namer.of(unit)
    return rows


def counts(rows: list[dict[str, Any]], amount_minor: int, on: str) -> dict[str, int]:
    """The rows by shown state, their total, the money expected (every row but the exempt ones) and the money marked paid - each row's
    own amount (TENANTS-PAY-BY-SIZE-2730; `amount_minor` is the demand's, for a row made before 0254)."""
    out = {s: 0 for s in gp.SHOWN_STATES}
    expected = collected = 0
    for r in rows:
        shown = gp.shown_state(r["state"], r["due_date"], on)
        out[shown] += 1
        owed = row_amount(r, amount_minor)
        expected += 0 if shown == "exempt" else owed
        collected += owed if shown == "paid" else 0
    out["total"] = len(rows)
    out["expected_minor"] = expected
    out["collected_minor"] = collected
    return out


def reporters(conn: sqlite3.Connection, row_ids: list[str]) -> dict[str, list[dict[str, Any]]]:
    """Who reported each row (for the management only - never served to the gate): [{card_id, name, at, note}]. The note is the resident's
    short text of "I paid" (TENANTS-ANSWERS-B-2690 Q14): shown to a holder of `tenants.payments.manage` only, like the reporter."""
    out: dict[str, list[dict[str, Any]]] = {}
    for i in range(0, len(row_ids), 400):
        chunk = row_ids[i:i + 400]
        marks = ",".join("?" * len(chunk))
        for r in conn.execute(f"SELECT p.charge_unit_id, p.card_id, c.name, c.purged_at, p.reported_at, p.note FROM tenant_payment_reports p "
                              f"JOIN tenant_cards c ON c.id = p.card_id WHERE p.charge_unit_id IN ({marks}) ORDER BY p.reported_at", chunk):
            out.setdefault(r["charge_unit_id"], []).append({"card_id": r["card_id"], "name": "" if r["purged_at"] else r["name"], "at": r["reported_at"],
                                                                  "note": "" if r["purged_at"] else (r["note"] or "")})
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
    units = conn.execute("SELECT u.id, u.label, u.kind, u.type_key, u.floor_id FROM tenant_units u JOIN floors f ON f.id = u.floor_id WHERE f.building_id = ? "
                         "AND u.deleted_at IS NULL AND f.deleted_at IS NULL ORDER BY u.sort_order, u.label", (building_id,)).fetchall()
    per_floor: dict[str, list[dict[str, Any]]] = {}
    namer = names(conn)
    for u in units:
        r = by_unit.get(u["id"])
        per_floor.setdefault(u["floor_id"], []).append({"id": u["id"], "label": u["label"], "kind": u["kind"], **face(namer, u), "row_id": r["id"] if r else None,
                                                        "state": gp.shown_state(r["state"], r["due_date"], on) if r else "none"})
    return [{"id": f["id"], "name": f["name"], "level": int(f["level"] or 0), "units": per_floor.get(f["id"], [])} for f in floors]


# ---------------------------------------------------------------- writes

def request_hash(fields: dict[str, Any]) -> str:
    """What a new demand asks for, as one value: two requests of one id are the same request only when this is the same."""
    return hashlib.sha256(json.dumps(fields, ensure_ascii=False, sort_keys=True).encode()).hexdigest()


def opened_by(conn: sqlite3.Connection, request_id: str, fields: dict[str, Any]) -> dict[str, Any] | None:
    """PAYMENT-ASK-ONCE-2820: the demand this request opened already, as it stands now; None: it opened none. 409: it was sent with something else in it.
    Asked before the fields are checked: a day that could be asked for then may be too far now."""
    row = conn.execute("SELECT id, request_hash FROM tenant_charges WHERE client_request_id = ?", (request_id,)).fetchone()
    if row is None:
        return None
    if row["request_hash"] != request_hash(fields):
        raise PaymentsError(409, "tenants_charge_already_opened")
    return get_charge(conn, row["id"])


def same_charges(conn: sqlite3.Connection, building_id: str, f: dict[str, Any], units: list[dict[str, Any]], request_id: str | None) -> list[dict[str, Any]]:
    """The demands of this building that ask one of these `units` for the same: the title, the prices and the day of this one (`f`: `clean_charge`), or a monthly
    one that is open, whatever its first day was. The newest first. It is said and nothing more: two alike may be meant. The one that this very request opened is not told to whoever sends it again."""
    rows = conn.execute(
        "SELECT id, title, state, recurrence, created_at FROM tenant_charges c WHERE building_id = ? AND title = ? AND currency = ? AND split = ? "
        "AND (due_date = ? OR (recurrence = 'monthly' AND state = 'open')) "
        "AND EXISTS (SELECT 1 FROM tenant_charge_units u WHERE u.charge_id = c.id AND u.unit_id IN (SELECT value FROM json_each(?))) "
        "AND (split != 'same' OR amount_minor = ?) AND kind_amounts_json = ? AND area_rate_minor IS ? AND client_request_id IS NOT ? ORDER BY created_at DESC, id LIMIT ?",
        (building_id, f["title"], f["currency"], f["split"], f["due_date"], json.dumps([u["id"] for u in units]), f["amount_minor"], _kinds_json(f), f["area_rate_minor"], request_id or "", SAME_MAX))
    return [dict(r) for r in rows]


def _kinds_json(f: dict[str, Any]) -> str:
    return json.dumps(f["kind_amounts"], separators=(",", ":"), sort_keys=True)


def create_charge(conn: sqlite3.Connection, building_id: str, fields: dict[str, Any], actor: activity.Actor, on: str,
                  request_id: str | None = None, same_seen: list[str] | None = None) -> dict[str, Any]:
    f = clean_charge(conn, building_id, fields, on)
    units = _priced(conn, building_id, f)
    stuck = [u for u in units if u["problem"] is not None]
    if stuck:  # TENANTS-PAY-BY-SIZE-2730: never a demand that leaves out a unit of its audience without saying so
        namer = names(conn)
        raise PaymentsError(422, "tenants_split_units", codes=sorted({u["problem"] for u in stuck}),
                            units=[{"unit_id": u["id"], "unit_label": u["label"], "unit_name": namer.of(u), "code": u["problem"]} for u in stuck[:SPLIT_UNITS_MAX]])
    if same_seen is not None and any(c["id"] not in same_seen for c in same_charges(conn, building_id, f, units, request_id)):
        raise PaymentsError(409, "tenants_charge_same_now")
    # for `kind` / `area` the demand's own amount is its lowest unit amount: a "from" amount for a reader that knows no other way
    amount = f["amount_minor"] if f["split"] == "same" else min(u["amount_minor"] for u in units)
    cid, stamp = new_id(), now_iso()
    conn.execute("INSERT INTO tenant_charges(id, building_id, title, amount_minor, currency, due_date, recurrence, audience_json, payee, pay_link, "
                 "split, kind_amounts_json, area_rate_minor, client_request_id, request_hash, created_by, created_at, updated_at) "
                 "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                 (cid, building_id, f["title"], amount, f["currency"], f["due_date"], f["recurrence"],
                  json.dumps(f["audience"], ensure_ascii=False, separators=(",", ":"), sort_keys=True), f["payee"], f["pay_link"],
                  f["split"], _kinds_json(f), f["area_rate_minor"], request_id, request_hash(fields) if request_id else None, actor.ref, stamp, stamp))
    charge = get_charge(conn, cid)
    assert charge is not None
    n = gp.open_period(conn, charge, f["due_date"], stamp)
    gp.ensure_periods(conn, on, cid)
    activity.record(conn, action="charge.created", actor=actor, building_id=building_id,
                    detail={"charge": cid, "recurrence": f["recurrence"], "units": n, "split": f["split"]})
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
    for r in with_names(conn, rows):
        out.append([charge["building_name"], r["floor_name"], pick(r["unit_name"], lang), STATE_WORDS[lang][gp.shown_state(r["state"], r["due_date"], on)],
                    money(row_amount(r, charge["amount_minor"])), charge["currency"], MEANS_WORDS[lang].get(r["means"] or "", ""), r["reference"] or "",
                    gp.local_date(conn, r["decided_at"]) if r["state"] in ("paid", "exempt") else ""])
    return out


# ---------------------------------------------------------------- reminders (the interface for a delivery channel, row MSG)

def _starts_by(conn: sqlite3.Connection, unit_id: str, period: str) -> list[str]:
    """The live cards of the unit (home cards first, then the linked people) whose first period there is not after `period` - the
    tab's own rule (gp.first_period; TENANTS-PAY-NO-DATE-START-2730 / TENANTS-MOVE-START-DATE-2730): a row of the people who lived
    there before is never theirs to be reminded of."""
    out = [c["id"] for c in conn.execute("SELECT id, lives_from, created_at FROM tenant_cards WHERE unit_id = ? AND removed_at IS NULL "
                                         "ORDER BY created_at, id", (unit_id,)) if gp.first_period(conn, c["lives_from"], c["created_at"]) <= period]
    links = {r["card_id"]: r for r in conn.execute("SELECT card_id, lives_from, created_at FROM tenant_card_units WHERE unit_id = ?", (unit_id,))}
    for c in card_units.linked_cards(conn, unit_id):  # TENANTS-MULTI-UNIT
        link = links.get(c["id"])
        if c["id"] not in out and link is not None and gp.first_period(conn, link["lives_from"], link["created_at"]) <= period:
            out.append(c["id"])
    return out


def due_reminders(conn: sqlite3.Connection, on: str) -> list[dict[str, Any]]:
    """The unpaid rows of open demands whose reminder is due on day `on` (per the settings), in buildings with the tab on, each with
    the live cards of its unit whose first period there is not after the row's (`_starts_by`): [{row_id, charge_id, building_id,
    unit_id, period, due_date, kind, card_ids}]. Sends nothing."""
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
        out.append({"row_id": r["id"], "charge_id": r["charge_id"], "building_id": r["building_id"], "unit_id": r["unit_id"], "period": r["period"],
                    "due_date": r["due_date"], "kind": kind, "card_ids": _starts_by(conn, r["unit_id"], r["period"])})
    return out


# ---------------------------------------------------------------- the resident-file part (CORE's registry, read by row FILE)

def _file_card(conn: sqlite3.Connection, card_id: str) -> dict[str, Any] | None:
    row = conn.execute("SELECT c.id, c.unit_id, c.lives_from, c.created_at, f.building_id FROM tenant_cards c JOIN tenant_units u ON u.id = c.unit_id "
                       "JOIN floors f ON f.id = u.floor_id WHERE c.id = ?", (card_id,)).fetchone()
    if row is None:
        return None
    # the card's rows start at its move-in month (owner decision) by the tab's own rule (gp.first_period: no date = the month the card
    # was created, TENANTS-PAY-NO-DATE-START-2730); TENANTS-MULTI-UNIT: every extra unit from its own date, else the month it was added
    units = [(row["unit_id"], gp.first_period(conn, row["lives_from"], row["created_at"]))]
    units += [(u["unit_id"], gp.first_period(conn, u["lives_from"], u["added_at"])) for u in card_units.extra_units(conn, [card_id]).get(card_id, [])]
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
    rows = conn.execute("SELECT cu.id, cu.charge_id, cu.period, cu.due_date, cu.state, cu.means, c.title, "
                        "COALESCE(cu.amount_due_minor, c.amount_minor) AS amount_minor, c.currency, "
                        "cu.unit_id, u.label AS unit_label, "
                        "EXISTS (SELECT 1 FROM tenant_payment_reports p WHERE p.charge_unit_id = cu.id AND p.card_id = ?) AS by_card "
                        "FROM tenant_charge_units cu JOIN tenant_charges c ON c.id = cu.charge_id JOIN tenant_units u ON u.id = cu.unit_id "
                        f"WHERE ({_file_where(card)[0]}) "
                        "ORDER BY cu.due_date DESC, cu.id LIMIT ? OFFSET ?", (card_id, *_file_where(card)[1], size + 1, offset)).fetchall()
    named = unit_names(conn, [r["unit_id"] for r in rows]) if len(card["units"]) > 1 else {}
    out: list[dict[str, Any]] = []
    for r in rows[:size]:
        item = {"row_id": r["id"], "charge_id": r["charge_id"], "title": r["title"], "period": r["period"], "due_date": r["due_date"],
                "state": gp.shown_state(r["state"], r["due_date"], on), "amount_minor": int(r["amount_minor"]), "currency": r["currency"],
                "means": r["means"]}
        if manager:
            item["reported_by_card"] = bool(r["by_card"])
        if len(card["units"]) > 1:  # TENANTS-MULTI-UNIT: a person with several units sees whose unit each row is
            item["unit_label"], item["unit_name"] = r["unit_label"], named.get(r["unit_id"])
        out.append(item)
    return out, (str(offset + size) if len(rows) > size else None)


FILE_PART = registry.FilePart("payments", _file_count, _file_page)
registry.register_file_part(FILE_PART)
